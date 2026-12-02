import asyncio
import base64
import json
import os
from typing import Annotated, Literal
from urllib.parse import urlsplit
from uuid import UUID

import httpx
import uvicorn
from fastmcp import FastMCP
from fastmcp.exceptions import ToolError
from fastmcp.server.auth import require_scopes
from fastmcp.server.dependencies import get_access_token
from fastmcp.server.middleware.rate_limiting import RateLimitingMiddleware
from pydantic import Field

from auth import ARRANGE, PROJECT, SCORE, ChordMasterAuth
from drafts import (
    AddSong, Identifier, NewEntry, Note, Operation, ProjectSettings, Score, ScoreSource,
    SetlistSettings, Title, import_format, payload_bytes,
)

Query = Annotated[str, Field(max_length=120)]
Offset = Annotated[int, Field(ge=0, le=1_000_000)]
Limit = Annotated[int, Field(ge=1, le=50)]
READ = {"readOnlyHint": True, "destructiveHint": False, "openWorldHint": False}
PROPOSE = {"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True, "openWorldHint": False}
SUMMARY = "kind,id,title,original_key,performance_key,key_mode,bpm,time_signature,setlist_id,setlist_name,order_index"
LIBRARY_FIELDS = "library_id,library_name,library_kind"
LIST = f"id,name,project,project_id,archived,updated_at,{LIBRARY_FIELDS}"
PROJECT_FIELDS = f"id,name,archived,updated_at,{LIBRARY_FIELDS}"
OVERVIEW_FIELDS = f"kind,id,name,archived,{LIBRARY_FIELDS},project_id,project_name,project_archived,project_state"
OVERVIEW_PAGE_SIZE = 50


def pattern(query):
    # PostgREST translates * to SQL %. Escape literal wildcard characters.
    if "*" in query:
        raise ToolError("搜尋字詞不支援星號，請使用歌名或專案名稱。")
    term = query.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"ilike.%{term}%"


def workspace_reply_lines(libraries, include_archived):
    lines = []
    library_labels = {"personal": "個人歌曲庫", "team": "團隊歌曲庫"}
    archived_project_label = "已封存專案" if include_archived else "已封存專案下的使用中歌單"
    for library in libraries:
        if library["library_name"] is None:
            lines.append("共享給我（曲庫未公開）")
        else:
            label = library_labels.get(library["library_kind"], "歌曲庫")
            lines.append(f"{label}｜{library['library_name']}")
        for project in library.get("projects", []):
            lines.append(f"  {project['name']}")
            for setlist in project["setlists"]:
                archived = "（已封存）" if setlist["archived"] else ""
                lines.append(f"    • {setlist['name']}{archived}")
        if library.get("archived_projects"):
            lines.append(f"  {archived_project_label}")
            for project in library["archived_projects"]:
                lines.append(f"    {project['name']}")
                for setlist in project["setlists"]:
                    archived = "（已封存）" if setlist["archived"] else ""
                    lines.append(f"      • {setlist['name']}{archived}")
        for bucket, label in (("unassigned_setlists", "未分類歌單"),
                              ("setlists_with_hidden_project", "共享歌單（無法查看所屬專案）")):
            if library.get(bucket):
                lines.append(f"  {label}")
                for setlist in library[bucket]:
                    archived = "（已封存）" if setlist["archived"] else ""
                    lines.append(f"    • {setlist['name']}{archived}")
    return lines


def workspace_counts(items, complete):
    setlists = [row for row in items if row["kind"] == "setlist"]
    active = [row for row in setlists if not row["archived"]]
    assigned = [row for row in active if row["project_state"] == "assigned"]
    return {
        "scope": "complete" if complete else "page",
        "active_project_count": sum(row["kind"] == "project" and not row["archived"] for row in items),
        "active_setlists": {
            "setlists_in_active_projects": sum(not row["project_archived"] for row in assigned),
            "archived_project_setlists": sum(bool(row["project_archived"]) for row in assigned),
            "unassigned": sum(row["project_state"] == "unassigned" for row in active),
            "with_hidden_project": sum(row["project_state"] == "unavailable" for row in active),
            "total": len(active),
        },
        "archived_setlist_count": len(setlists) - len(active),
        "setlist_total": len(setlists),
    }


def build_server(auth, backend, public_key, app_base_url):
    review_base = app_url(app_base_url)
    mcp = FastMCP("ChordMaster · 歌單與歌譜", auth=auth, mask_error_details=True, instructions=(
        "遇到『我目前有哪些專案？』這類全覽，先用 list_workspace_overview，直到 next_offset 為 null，再依曲庫、專案和未分類歌單整理。"
        "若用了 list_projects，採用回傳的 overview。即使問題只提到專案，也要列出每個專案中的歌單和所有未分類歌單。"
        "若特會已建為專案，依實際歸屬在該專案下列出場次歌單。保留原名，依 ID 合併跨頁的曲庫與專案，每份歌單只列一次。"
        "已封存專案下仍使用的歌單另列。無法查看專案歸屬的共享歌單也另列。"
        "先在 list_libraries 找出使用者指定的個人或團隊曲庫，再用曲庫的 id 作為 library_id 搜尋專案、歌單或原曲。"
        "列出專案或歌單時，依 library_kind 和 library_id 分組，標出個人或團隊與實際曲庫名稱。"
        "同名曲庫顯示各自的 ID；沒有可見曲庫時另列「共享給我（曲庫未公開）」，不要猜測歸屬。"
        "若同名或目的曲庫不明，列出可辨識的選項並請使用者選擇。匯入歌譜未指定曲庫時由工具解析個人目的地。"
        "編輯既有歌單或專案時附上已確認的 library_id。"
        "請從選定的歌單取得指定那次出現的 entry。performance_key 是演出調。"
        "每筆草稿或變更都由本人開啟 review_url 確認，pending 表示待確認。"
    ))
    mcp.add_middleware(RateLimitingMiddleware(max_requests_per_second=2, burst_capacity=12,
                                              get_client_id=lambda _: get_access_token().subject))

    async def request(method, path, **kwargs):
        session = get_access_token()
        if not session or not session.subject:
            raise ToolError("請重新連接 ChordMaster。")
        try:
            async with httpx.AsyncClient(timeout=12) as client:
                result = await client.request(method, f"{backend}/rest/v1/{path}", **kwargs,
                    headers={"apikey": public_key, "Authorization": f"Bearer {session.token}"})
        except httpx.HTTPError:
            raise ToolError("目前無法連上 ChordMaster。重試同一提案時，請沿用 request_id。") from None
        if result.status_code in (401, 403):
            raise ToolError("沒有存取權限，請確認帳號、試用資格及資料範圍。")
        if result.status_code in (400, 404, 409, 422):
            if path == "rpc/mcp_propose":
                try:
                    error = result.json()
                except ValueError:
                    error = None
                if isinstance(error, dict) and error.get("message") == "Proposal library required":
                    raise ToolError("這個帳號可管理多個團隊。請讓使用者指定團隊，再以 list_libraries 找出 library_id。")
            raise ToolError("無法完成請求。請重新查詢目標，核對試用資格、權限、版本和輸入內容。")
        if not result.is_success:
            raise ToolError("ChordMaster 暫時無法處理，請稍後重試並沿用原 request_id。")
        return result.json()

    async def rows(view, select, **filters):
        return await request("GET", view, params={"select": select, **filters})

    async def rpc(name, **args):
        return await request("POST", "rpc/" + name, json=args)

    def review(proposal):
        return {**proposal, "review_url": f"{review_base}/ai/review/{UUID(str(proposal['id']))}"}

    async def propose(kind, payload, request_id):
        if payload_bytes(payload) > 256 * 1024:
            raise ToolError("單筆草稿最多 256 KiB。")
        proposal = await rpc("mcp_propose", p_kind=kind, p_payload=payload, p_request_id=str(request_id))
        return review(proposal)

    async def page(view, select, offset, limit, **filters):
        result = await rows(view, select, offset=offset, limit=limit+1, **filters)
        return {"items": result[:limit], "next_offset": offset+limit if len(result) > limit else None}

    async def verify_target_library(view, target_id, library_id):
        target = await rows(view, "library_id", id=f"eq.{target_id}", limit=1)
        if not target or target[0].get("library_id") != library_id:
            raise ToolError("這個目標不屬於指定的可查看曲庫。請用 library_id 重新查找正確的目標。")

    async def workspace_overview(library_id, include_archived, offset, limit):
        filters = {} if include_archived else {"archived": "eq.false"}
        if library_id is not None:
            filters["library_id"] = f"eq.{library_id}"
        result = await page("mcp_workspace_overview", OVERVIEW_FIELDS, offset, limit,
                            order="library_kind,library_name,library_id,project_name,project_id,kind,updated_at.desc,id",
                            **filters)
        libraries = {}
        projects = {}
        for row in result["items"]:
            group = libraries.setdefault(row["library_id"], {
                "library_id": row["library_id"], "library_name": row["library_name"], "library_kind": row["library_kind"],
            })
            resource = {"id": row["id"], "name": row["name"], "archived": row["archived"]}
            if row["project_state"] == "assigned":
                key = (row["library_id"], row["project_id"])
                if key not in projects:
                    project = {"id": row["project_id"], "name": row["project_name"],
                               "archived": row["project_archived"], "setlists": []}
                    projects[key] = project
                    bucket = "archived_projects" if project["archived"] else "projects"
                    group.setdefault(bucket, []).append(project)
                if row["kind"] == "setlist":
                    projects[key]["setlists"].append(resource)
            else:
                bucket = "unassigned_setlists" if row["project_state"] == "unassigned" else "setlists_with_hidden_project"
                group.setdefault(bucket, []).append(resource)
        groups = list(libraries.values())
        next_offset = result["next_offset"]
        complete = offset == 0 and next_offset is None
        counts = workspace_counts(result["items"], complete)
        reply_lines = workspace_reply_lines(groups, include_archived)
        reply_guidance = "一般專案查詢請按曲庫列出所有專案、專案內每份歌單和未分類歌單，即使使用者未特別提到歌單。依 reply_lines 呈現，保留名稱與歸屬。"
        if complete:
            active = counts["active_setlists"]
            reply_lines.append(
                f"共 {counts['active_project_count']} 個使用中專案、{active['total']} 份使用中歌單。"
                f"使用中專案下 {active['setlists_in_active_projects']} 份、未分類 {active['unassigned']} 份、"
                f"已封存專案下 {active['archived_project_setlists']} 份、所屬專案無法查看 {active['with_hidden_project']} 份。"
            )
            if include_archived and counts["archived_setlist_count"]:
                reply_lines.append(f"另有 {counts['archived_setlist_count']} 份已封存歌單。")
            reply_guidance += "直接引用 reply_lines 的合計數字。"
        else:
            reply_guidance += "counts 只計本頁。讀完所有頁後，按欄位加總各頁 counts；已封存歌單另計。"
        if next_offset is not None:
            reply_guidance += (
                f"用原曲庫和封存選項繼續呼叫 list_workspace_overview，offset={next_offset}。"
                f"若只能用 list_projects，傳 overview_offset={next_offset} 續讀總覽。"
                "讀到 next_offset 為 null，再以曲庫和專案 ID 合併跨頁內容。"
            )
        return {"libraries": groups, "next_offset": next_offset, "counts": counts,
                "reply_guidance": reply_guidance, "reply_lines": reply_lines}

    @mcp.tool(annotations=READ)
    async def list_workspace_overview(library_id: Identifier | None = None, include_archived: bool = False,
                                      offset: Offset = 0, limit: Limit = OVERVIEW_PAGE_SIZE) -> dict:
        """回答『我目前有哪些專案？』或列出某曲庫的專案時，優先使用此工具。即使使用者只問專案，仍須依 reply_lines 顯示各專案的完整場次歌單和未分類歌單。依 next_offset 翻到 null，讀完再按 ID 合併。預設列使用中歌單，保留空專案，並另列已封存專案下的使用中歌單及無法查看專案歸屬的共享歌單。"""
        return await workspace_overview(library_id, include_archived, offset, limit)

    async def overview_for_project_list(library_id, include_archived, offset):
        try:
            return await workspace_overview(library_id, include_archived, offset, OVERVIEW_PAGE_SIZE)
        except ToolError:
            return None

    @mcp.tool(annotations=READ)
    async def list_projects(query: Query = "", include_archived: bool = False, library_id: Identifier | None = None,
                            offset: Offset = 0, limit: Limit = 20, overview_offset: Offset = 0) -> dict:
        """依名稱或曲庫搜尋可查看的專案。一般專案總覽優先用 list_workspace_overview；query 留空時本工具也會回傳 overview。回答時採用 overview.reply_lines，務必包含專案內的所有歌單和未分類歌單，即使問題只問專案。overview.next_offset 用 overview_offset 續讀，與專案清單的 offset 分開。"""
        filters = {} if include_archived else {"archived": "eq.false"}
        searching = bool(query.strip())
        if searching:
            filters["name"] = pattern(query)
        if library_id:
            filters["library_id"] = f"eq.{library_id}"
        projects = page("mcp_projects", PROJECT_FIELDS, offset, limit, order="updated_at.desc,id", **filters)
        if searching:
            return await projects
        result, overview = await asyncio.gather(projects, overview_for_project_list(library_id, include_archived, overview_offset))
        if overview is None:
            return {**result, "overview": None,
                    "reply_guidance": "場次與未分類歌單暫時無法讀取。請重試 list_workspace_overview，並說明是否取得完整資料。"}
        return {**result, "overview": overview}

    @mcp.tool(annotations=READ)
    async def list_setlists(query: Query = "", project: Query = "", include_archived: bool = False,
                           offset: Offset = 0, limit: Limit = 20, project_id: Identifier | None = None,
                           library_id: Identifier | None = None) -> dict:
        """列出可查看的歌單，回傳其專案與可查看的曲庫。已知個人或團隊曲庫時請傳 library_id。歌單同名時，請依曲庫和專案請使用者選擇。"""
        filters = {} if include_archived else {"archived": "eq.false"}
        if query.strip():
            filters["name"] = pattern(query)
        if project.strip():
            filters["project"] = pattern(project)
        if project_id:
            filters["project_id"] = f"eq.{project_id}"
        if library_id:
            filters["library_id"] = f"eq.{library_id}"
        return await page("mcp_setlists", LIST, offset, limit, order="updated_at.desc,id", **filters)

    @mcp.tool(annotations=READ)
    async def get_setlist(setlist_id: Identifier, offset: Offset = 0, limit: Limit = 50,
                          library_id: Identifier | None = None) -> dict:
        """讀取歌單及所屬可查看曲庫、目前歌序、演出 Key 和 BPM。已知曲庫時可傳 library_id 查核歸屬。offset 自 0 起算。"""
        filters = {"library_id": f"eq.{library_id}"} if library_id is not None else {}
        lists = await rows("mcp_setlists", LIST, id=f"eq.{setlist_id}", limit=1, **filters)
        if not lists:
            raise ToolError("找不到可查看的歌單。")
        songs = await page("mcp_songs", SUMMARY, offset, limit, setlist_id=f"eq.{setlist_id}",
                           kind="eq.entry", order="order_index,id")
        return {"setlist": lists[0], "songs": songs}

    @mcp.tool(annotations=READ)
    async def search_songs(query: Query = "", setlist_id: Identifier | None = None,
                           include_archived: bool = False, offset: Offset = 0, limit: Limit = 20,
                           library_id: Identifier | None = None) -> dict:
        """按歌名搜尋。指定 setlist_id 取得演出版本，或以 list_libraries 找出 library_id 搜尋指定曲庫的原曲。同名歌曲請先確認版本。"""
        if library_id and setlist_id:
            raise ToolError("請擇一指定歌單或曲庫。")
        filters = {} if include_archived else {"archived": "eq.false"}
        if query.strip():
            filters["title"] = pattern(query)
        if library_id:
            return await page("mcp_library_song_refs", "id,library_id,title,archived", offset, limit,
                              library_id=f"eq.{library_id}", order="title,id", **filters)
        if setlist_id:
            filters["setlist_id"] = f"eq.{setlist_id}"
        return await page("mcp_songs", SUMMARY, offset, limit, order="title,kind,id", **filters)

    @mcp.tool(annotations=READ)
    async def get_song(kind: Literal["entry", "library"], id: Identifier) -> dict:
        """用查詢結果的 kind 和 id 讀歌曲資料、詞曲作者和段落順序（含重複）。"""
        matches = await rows("mcp_songs", SUMMARY+",composer,lyricist,sections",
                             kind=f"eq.{kind}", id=f"eq.{id}", limit=1)
        if not matches:
            raise ToolError("找不到可查看的歌曲。")
        return matches[0]

    @mcp.tool(annotations=READ)
    async def list_libraries() -> dict:
        """列出可存取的個人及團隊曲庫、名稱、種類及允許的操作。使用選定曲庫的 id 作為 library_id。同名或目的不明時先請使用者選擇。"""
        return await rpc("mcp_list_targets")

    @mcp.tool(annotations=READ)
    async def get_score_import_format() -> dict:
        """取得單首譜面草稿 v1 的 JSON 格式、紙本／音訊／YouTube 來源說明與範例。"""
        return import_format()

    @mcp.tool(annotations=PROPOSE, auth=require_scopes(SCORE))
    async def submit_score_draft(request_id: UUID, format_version: Literal[1], score: Score,
                                 library_id: Identifier | None = None,
                                 questions: Annotated[list[Note], Field(max_length=64)] | None = None,
                                 source: ScoreSource | None = None, library_name: Identifier | None = None) -> dict:
        """提交讀得到的歌譜照片、PDF、錄音或可分析的 YouTube 片段轉出的單首草稿。

        未指定曲庫時使用唯一可匯入的個人曲庫。使用者指定個人或團隊目的地時，傳曲庫的確切 library_name 或從 list_libraries 找到的 library_id。
        同名或未能選定目的地時，請使用者明確選擇。疑問附頁碼或時間碼，由本人開啟 review_url 確認。
        """
        targets = await rpc("mcp_list_targets")
        if not isinstance(targets, dict) or not isinstance(targets.get("libraries"), list):
            raise ToolError("目前無法確認可匯入的歌曲庫，請重試。")
        libraries = [item for item in targets["libraries"] if isinstance(item, dict)
                     and isinstance(item.get("id"), str) and item["id"] and item.get("kind") in ("personal", "team")]
        if library_id is None and library_name is None:
            matches = [item for item in libraries if item["kind"] == "personal" and item.get("can_import_score") is True]
            if len(matches) != 1:
                raise ToolError("找不到唯一可匯入的個人歌曲庫。請用 list_libraries 查看選項，讓使用者選擇後指定 library_id。")
        else:
            matches = [item for item in libraries if (library_id is None or item["id"] == library_id)
                       and (library_name is None or item.get("name") == library_name)]
            if len(matches) > 1:
                raise ToolError("多個歌曲庫符合指定名稱。請用 list_libraries 核對並指定 library_id。")
            if not matches or matches[0].get("can_import_score") is not True:
                raise ToolError("找不到指定的可匯入歌曲庫。請用 list_libraries 核對名稱、library_id 和匯入權限。")
        payload = {"library_id": matches[0]["id"], "score": score.payload(), "questions": questions or []}
        if source is not None:
            payload["source"] = source.payload()
        return await propose("import_score", payload, request_id)

    @mcp.tool(annotations=PROPOSE, auth=require_scopes(ARRANGE))
    async def preview_setlist_changes(request_id: UUID, setlist_id: Identifier,
            operations: Annotated[list[Operation], Field(max_length=100)] | None = None,
            settings: SetlistSettings | None = None, library_id: Identifier | None = None) -> dict:
        """預覽調序、Key／BPM、加歌、移出、改名、歸檔或移動歌單。附上已確認的 library_id，管理多個團隊時必須指定目標團隊。用 get_setlist 取得這份歌單的 entry。before_entry_id=null 指末尾。set_key=null 沿用譜面調，set_bpm=null 清除演出 BPM，project_id=null 移至未分類。"""
        ops = [operation.model_dump(mode="json", exclude={"key"} if isinstance(operation, AddSong) and operation.key is None else set())
               for operation in operations or []]
        if not ops and settings is None:
            raise ToolError("請指定歌單變更。")
        payload = {"setlist_id": setlist_id, "operations": ops}
        if settings is not None:
            payload["settings"] = settings.model_dump(mode="json", exclude_unset=True)
        if library_id is not None:
            await verify_target_library("mcp_setlists", setlist_id, library_id)
            payload["library_id"] = library_id
        return await propose("edit_setlist", payload, request_id)

    @mcp.tool(annotations=PROPOSE, auth=require_scopes(ARRANGE))
    async def preview_new_setlist(request_id: UUID, library_id: Identifier, name: Title,
                                  songs: Annotated[list[NewEntry], Field(max_length=100)] | None = None,
                                  project_id: Identifier | None = None) -> dict:
        """在使用者選定的 library_id 預覽新歌單。新歌單、專案和原曲須屬同一曲庫。依順序傳原曲 ID，或留空建立空白歌單。"""
        payload = {"library_id": library_id, "name": name, "songs": [song.payload() for song in songs or []]}
        if project_id is not None:
            payload["project_id"] = project_id
        return await propose("create_setlist", payload, request_id)

    @mcp.tool(annotations=PROPOSE, auth=require_scopes(PROJECT))
    async def preview_new_project(request_id: UUID, library_id: Identifier, name: Title) -> dict:
        """以 list_libraries 找到使用者選定且可建立專案的 library_id，預覽新專案。請使用者開啟 review_url 確認。"""
        return await propose("create_project", {"library_id": library_id, "name": name}, request_id)

    @mcp.tool(annotations=PROPOSE, auth=require_scopes(PROJECT))
    async def preview_project_changes(request_id: UUID, project_id: Identifier, settings: ProjectSettings,
                                      library_id: Identifier | None = None) -> dict:
        """預覽改名、歸檔或還原專案。使用者選定後傳 project_id 與 library_id。管理多個團隊時必須指定目標團隊。請開啟 review_url 確認。"""
        payload = {"project_id": project_id, "settings": settings.payload()}
        if library_id is not None:
            await verify_target_library("mcp_projects", project_id, library_id)
            payload["library_id"] = library_id
        return await propose("edit_project", payload, request_id)

    @mcp.tool(annotations=READ)
    async def get_proposal_status(proposal_id: UUID) -> dict:
        """查詢本人的草稿是否待確認、已儲存、已捨棄或到期。只回傳相應授權範圍內的收據。"""
        scopes = get_access_token().scopes
        if not {SCORE, ARRANGE, PROJECT}.intersection(scopes):
            raise ToolError("請重新連線並同意對應的操作授權。")
        proposal = await rpc("mcp_get_proposal", p_id=str(proposal_id))
        required = {"edit_setlist": ARRANGE, "create_setlist": ARRANGE,
                    "create_project": PROJECT, "edit_project": PROJECT, "import_score": SCORE}
        if required.get(proposal.get("kind")) not in scopes:
            raise ToolError("無法查看此提案。")
        return review({k: proposal[k] for k in ("id","kind","status","expires_at","receipt") if k in proposal})

    return mcp


def origin_setting(name, default=None, private_origin=None):
    value = (os.environ.get(name) or default or "").rstrip("/")
    parsed = urlsplit(value)
    if not parsed.hostname or parsed.username or parsed.password or parsed.path or parsed.query or parsed.fragment:
        raise ValueError(f"{name} must be an origin.")
    if value != private_origin and parsed.scheme != "https" and not (parsed.scheme == "http" and parsed.hostname in ("localhost","127.0.0.1")):
        raise ValueError(f"{name} requires HTTPS or loopback.")
    return value


def app_url(value):
    value = value.rstrip("/")
    parsed = urlsplit(value)
    if (not parsed.hostname or parsed.username or parsed.password or parsed.query or parsed.fragment
            or parsed.scheme != "https" and (parsed.scheme != "http" or parsed.hostname not in ("localhost", "127.0.0.1"))
            or any(part in (".", "..") for part in parsed.path.split("/"))):
        raise ValueError("APP_PUBLIC_BASE_URL requires an absolute HTTPS app URL or loopback HTTP.")
    return value


def public_api_key():
    key = os.environ["SUPABASE_ANON_KEY"]
    if key.startswith("sb_publishable_"):
        return key
    try:
        _, payload, _ = key.split(".")
        role = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))["role"]
    except (ValueError, KeyError, TypeError):
        role = None
    if role != "anon":
        raise ValueError("Configure a Supabase publishable or legacy anon key.")
    return key


if __name__ == "__main__":
    os.umask(0o077)
    origin = origin_setting("MCP_ORIGIN", "http://localhost:3000")
    backend = origin_setting("SUPABASE_URL", private_origin="http://mcp-ingress:8081")
    auth_backend = origin_setting("MCP_INTERNAL_AUTH_URL", private_origin="http://chordmaster-auth:9999") if os.getenv("MCP_INTERNAL_AUTH_URL") else None
    # Public deployments must explicitly choose the browser-facing Auth URL.
    public_auth = origin_setting("AUTH_PUBLIC_ORIGIN", backend if urlsplit(origin).hostname == "localhost" else None)
    key = public_api_key()
    signing = os.environ["MCP_SIGNING_KEY"]
    if len(signing) < 32:
        raise ValueError("MCP_SIGNING_KEY must contain at least 32 random characters.")
    connection_key = bytes.fromhex(os.environ["MCP_CONNECTION_KEY"])
    auth = ChordMasterAuth(origin=origin, backend=backend, public_auth=public_auth, public_key=key,
                           signing_key=signing, connection_key=connection_key, auth_backend=auth_backend)
    mcp = build_server(auth, backend, key, os.environ["APP_PUBLIC_BASE_URL"])
    app = mcp.http_app(path="/mcp", stateless_http=True, json_response=True,
                       allowed_hosts=[urlsplit(origin).netloc])
    uvicorn.run(app, host=os.getenv("BIND_HOST", "127.0.0.1"), port=int(os.getenv("PORT", "3000")), access_log=False)
