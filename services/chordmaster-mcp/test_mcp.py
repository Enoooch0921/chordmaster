"""Real MCP HTTP and OAuth with isolated GoTrue/PostgREST boundaries."""
import base64
import hashlib
import hmac
import json
import re
import secrets
import time
import unittest
from functools import wraps
from urllib.parse import parse_qs, urlsplit
from unittest.mock import patch
from uuid import uuid4

import httpx
from key_value.aio.stores.memory import MemoryStore

from auth import ARRANGE, PROJECT, SCORE, SCOPES, SCOPE, ChordMasterAuth
from drafts import BarChange, Score, ScoreV2, import_format
from server import build_server, chart_seconds


def challenge(value):
    return base64.urlsafe_b64encode(hashlib.sha256(value.encode()).digest()).rstrip(b"=").decode()


def params(url):
    return {k: v[0] for k, v in parse_qs(urlsplit(url).query).items()}


def running_server(fn):
    @wraps(fn)
    async def run(self):
        async with self.lifespan:
            await fn(self)
    return run


class ConnectionTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.origin = "http://localhost:3000"
        self.cid_redirect = "http://localhost:9234/callback"
        self.read_rows = []
        self.connection_requests = []
        self.proposals = []
        self.proposal_requests = []
        self.proposal_error = None
        self.score_targets = [
            {"id": "team", "name": "第一團隊", "kind": "team", "can_import_score": True},
            {"id": "other-personal", "name": "他人的歌曲庫", "kind": "personal", "can_import_score": False},
            {"id": "personal", "name": "自己的歌曲庫", "kind": "personal", "can_import_score": True},
        ]
        team = {"library_id": "team", "library_name": "第一團隊", "library_kind": "team"}
        other = {"library_id": "team-b", "library_name": "第二團隊", "library_kind": "team"}
        self.catalog = {
            "/rest/v1/mcp_setlists": [
                {"id": "list-a", "name": "主日歌單", "project_id": "project", **team},
                {"id": "list-b", "name": "主日歌單", "project_id": "project-b", **other},
                {"id": "shared", "name": "受邀歌單", "library_id": None, "library_name": None, "library_kind": None},
            ],
            "/rest/v1/mcp_projects": [
                {"id": "project", "name": "主日專案", **team},
                {"id": "project-b", "name": "主日專案", **other},
            ],
        }
        self.pid = str(uuid4())
        self.sid = str(uuid4())
        self.actor = str(uuid4())
        self.connection_key = secrets.token_bytes(32)
        payload = base64.urlsafe_b64encode(json.dumps({"session_id": self.sid}).encode()).rstrip(b"=").decode()
        self.upstream_session = "private-header." + payload + ".signature"
        self.upstream_refresh = "private-refresh-token"
        self.upstream_expiry = 0
        self.upstream_signed_out = False
        self.refresh_count = 0
        self.revoked = False
        self.eligible = True
        self.google_login = None
        self.proposal_kind = "edit_setlist"
        self.auth = ChordMasterAuth(origin=self.origin, backend="https://internal.invalid",
            public_auth="https://account.example", public_key="public-key",
            signing_key=secrets.token_urlsafe(48), connection_key=self.connection_key, client_storage=MemoryStore())
        app = build_server(self.auth, "https://internal.invalid", "public-key",
                           "https://music.example/chordmaster/").http_app(
            path="/mcp", stateless_http=True, json_response=True)
        factory = httpx.AsyncClient
        self.lifespan = app.router.lifespan_context(app)
        self.client = await self.enterAsyncContext(factory(transport=httpx.ASGITransport(app=app),base_url=self.origin))
        self.enterContext(patch("httpx.AsyncClient",side_effect=lambda **kwargs:factory(
            transport=httpx.MockTransport(self.upstream), **kwargs)))

    async def upstream(self, request):
        self.assertEqual(request.headers["apikey"], "public-key")
        path = request.url.path
        if path == "/auth/v1/token":
            args = json.loads(request.content)
            if request.url.params["grant_type"] == "pkce":
                self.assertEqual(args["auth_code"], "upstream-code")
                self.assertEqual(challenge(args["code_verifier"]), self.google_login["code_challenge"])
            else:
                self.assertEqual(args, {"refresh_token": self.upstream_refresh})
                if self.upstream_signed_out:
                    return httpx.Response(400, json={"error": "invalid_grant"})
                self.refresh_count += 1
                self.upstream_refresh = secrets.token_urlsafe()
                self.upstream_session = self.upstream_session.rsplit(".", 1)[0] + "." + secrets.token_urlsafe()
            self.upstream_expiry = time.time() + 3600
            return httpx.Response(200, json={"access_token":self.upstream_session,"refresh_token":self.upstream_refresh,
                "expires_in":3600,"token_type":"bearer","provider_token":"unused-google-token"})
        self.assertEqual(request.headers["Authorization"], "Bearer " + self.upstream_session)
        if path == "/auth/v1/user":
            if time.time() >= self.upstream_expiry:
                return httpx.Response(401)
            return httpx.Response(200,json={"id":self.actor,"role":"authenticated"})
        if path == "/rest/v1/rpc/mcp_check_connection":
            payload = json.loads(request.content)
            self.assertEqual(payload["p_connection_id"], self.sid)
            self.assertEqual(payload["p_client_id"], self.cid)
            self.assertEqual(payload["p_client_name"], "Test AI")
            parts = ["chordmaster-connection-v1", self.actor, self.sid.encode().hex(), self.cid.encode().hex(),
                     "Test AI".encode().hex(), ",".join(sorted(payload["p_scopes"])), str(payload["p_issued_at"])]
            self.assertTrue(hmac.compare_digest(payload["p_mac"],
                hmac.new(self.connection_key, ":".join(parts).encode(), hashlib.sha256).hexdigest()))
            self.connection_requests.append(payload)
            return httpx.Response(200, json={"write_enabled":self.eligible}) if not self.revoked else httpx.Response(200, content=b"null")
        if path in ("/rest/v1/mcp_songs", "/rest/v1/mcp_library_song_refs"):
            self.assertEqual(request.method, "GET")
            self.read_rows.append(request.url.params)
            entry = {"eq.list-a": "entry-a", "eq.list-b": "entry-b"}.get(request.url.params.get("setlist_id"), "copy")
            return httpx.Response(200,json=[{"id":entry,"title":"主日","performance_key":"D"}])
        if path in self.catalog:
            self.assertEqual(request.method, "GET")
            filters = request.url.params
            self.read_rows.append(filters)
            catalog = self.catalog[path]
            if catalog is None:
                return httpx.Response(503, json={"message": "Temporarily unavailable"})
            result = [item for item in catalog
                if all(field not in filters or filters[field] == f"eq.{item[field]}" for field in ("id", "library_id"))
                and (filters.get("archived") != "eq.false" or not item.get("archived"))]
            offset = int(filters.get("offset", 0))
            limit = int(filters.get("limit", len(result)))
            return httpx.Response(200, json=result[offset:offset+limit])
        if path == "/rest/v1/rpc/mcp_list_targets":
            return httpx.Response(200, json={"libraries": self.score_targets})
        if path == "/rest/v1/rpc/mcp_propose":
            payload = json.loads(request.content)
            self.proposal_requests.append(payload)
            if self.proposal_error:
                return httpx.Response(400, json={"message": self.proposal_error})
            if payload["p_kind"] == "import_score":
                existing = next((value for value in self.proposals if value["p_request_id"] == payload["p_request_id"]), None)
                if existing is not None and existing != payload:
                    return httpx.Response(409, json={"message": "Request ID already used"})
                if existing is None:
                    self.proposals.append(payload)
                self.proposal_kind = payload["p_kind"]
                draft = payload["p_payload"]
                target = next(item for item in self.score_targets if item["id"] == draft["library_id"])
                return httpx.Response(200, json={"id": self.pid, "kind": "import_score", "status": "pending", "preview": {
                    "library_id": target["id"], "library_kind": target["kind"], "library_name": target["name"],
                    "score": draft["score"], "questions": draft["questions"], "source": draft.get("source", {"kind": "paper"}),
                }})
            self.proposals.append(payload)
            self.proposal_kind = payload["p_kind"]
        elif path != "/rest/v1/rpc/mcp_get_proposal":
            self.fail(f"Unexpected upstream endpoint: {path}")
        return httpx.Response(200,json={"id":self.pid, "kind":self.proposal_kind, "status":"pending",
                                       "expires_at":"2026-11-14T00:00:00Z","preview":{}, "receipt":None})

    async def rpc(self, method, args, token=None):
        headers = {"accept":"application/json, text/event-stream"}
        if token:
            headers["authorization"] = "Bearer " + token
        return await self.client.post("/mcp", headers=headers, json={
            "jsonrpc":"2.0", "id":1, "method":method, "params":args})

    async def grant(self, requested, selected=()):
        verifier = secrets.token_urlsafe(48)
        registration = await self.client.post("/register", json={"client_name":"Test AI",
            "redirect_uris":[self.cid_redirect], "scope":" ".join(SCOPES),
            "token_endpoint_auth_method":"none","grant_types":["authorization_code","refresh_token"],
            "response_types":["code"]})
        self.cid = registration.json()["client_id"]
        args = {"response_type":"code","client_id":self.cid,"state":"client-state",
            "resource":self.origin+"/mcp","redirect_uri":self.cid_redirect,
            "code_challenge":challenge(verifier),"code_challenge_method":"S256"}
        if requested:
            args["scope"] = " ".join(requested)
        authorize = await self.client.get("/authorize",params=args)
        consent_url = authorize.headers["location"]
        consent = await self.client.get(consent_url)
        self.assertIn('允許此 AI 讀取', consent.text)
        for scope in set(SCOPES) - {SCOPE}:
            matches = re.findall(r'<input[^>]*name="grant_scope"[^>]*value="'+re.escape(scope)+r'"[^>]*>',consent.text)
            self.assertEqual(len(matches), 1 if scope in requested else 0)
            self.assertTrue(all("checked" not in box for box in matches))
        form = dict(re.findall(r'name="(txn_id|csrf_token)" value="([^"]+)"',consent.text))
        approved = await self.client.post(consent_url,data={**form,"action":"approve","grant_scope":list(selected)})
        self.google_login = params(approved.headers["location"])
        self.assertTrue(approved.headers["location"].startswith("https://account.example/auth/v1/authorize?"))
        self.assertEqual(self.google_login["provider"],"google")
        completed = await self.client.get(self.google_login["redirect_to"]+"&code=upstream-code")
        grant = params(completed.headers["location"])
        self.assertEqual(grant["state"],"client-state")
        exchange = {"grant_type":"authorization_code","client_id":self.cid,"code":grant["code"],
            "redirect_uri":self.cid_redirect,"code_verifier":verifier,"resource":self.origin+"/mcp"}
        tokens = await self.client.post("/token",data=exchange)
        self.assertEqual(tokens.status_code,200,tokens.text)
        self.assertNotIn("private-",tokens.text)
        self.assertNotIn("unused-google-token",tokens.text)
        self.assertGreaterEqual((await self.client.post("/token",data=exchange)).status_code,400)
        return tokens.json()

    async def call(self, name, arguments, token):
        return await self.rpc("tools/call", {"name":name,"arguments":arguments},token)

    def assert_denied(self, response):
        if response.status_code in (401,403):
            return
        body = response.json()
        self.assertTrue("error" in body or body.get("result",{}).get("isError"),body)

    @running_server
    async def test_requested_all_unchecked_remains_read_only_and_revokes(self):
        denied = await self.rpc("tools/list",{})
        self.assertEqual(denied.status_code,401)
        self.assertIn("oauth-protected-resource",denied.headers["www-authenticate"])
        resource = (await self.client.get("/.well-known/oauth-protected-resource/mcp")).json()
        self.assertEqual(resource["resource"],self.origin+"/mcp")
        tokens = await self.grant(SCOPES)
        self.assertEqual(tokens["scope"],SCOPE)
        token = tokens["access_token"]
        self.assertEqual((await self.rpc("tools/list",{},self.upstream_session)).status_code,401)
        initialized = await self.rpc("initialize",{"protocolVersion":"2025-11-25","capabilities":{},
            "clientInfo":{"name":"Test AI","version":"1"}},token)
        self.assertIn("serverInfo",initialized.json()["result"])
        self.assertIn("list_workspace_overview", initialized.json()["result"]["instructions"])
        tools = (await self.rpc("tools/list",{},token)).json()["result"]["tools"]
        self.assertTrue({"list_workspace_overview","list_setlists","get_setlist","search_songs","get_song","list_libraries",
                         "get_score_import_format"}.issubset({t["name"] for t in tools}))
        self.assertTrue(all(t["annotations"]["readOnlyHint"] for t in tools))
        self.assert_denied(await self.call("preview_new_setlist", {"request_id":str(uuid4()),
            "library_id":"l","name":"n","songs":[{"song_id":"s"}]},token))
        self.assertEqual(self.proposals, [])
        result = await self.call("search_songs",{"query":"主日","limit":1},token)
        self.assertIn("主日",result.text)
        self.assertEqual(self.read_rows[0]["title"],"ilike.%主日%")
        self.assertEqual(self.read_rows[0]["limit"],"2")
        self.assertEqual(self.connection_requests[-1]["p_scopes"],[SCOPE])
        # SDK rotation cannot add a scope the user left unselected.
        renew = {"grant_type":"refresh_token","client_id":self.cid,"refresh_token":tokens["refresh_token"]}
        widened = await self.client.post("/token",data={**renew,"scope":SCOPE+" "+SCORE})
        self.assertGreaterEqual(widened.status_code,400)
        refreshed = await self.client.post("/token",data=renew)
        self.assertEqual(refreshed.status_code,200)
        self.assertEqual(refreshed.json()["scope"],SCOPE)
        self.revoked = True
        self.assertEqual((await self.call("search_songs",{},refreshed.json()["access_token"])).status_code,401)

    @running_server
    async def test_idle_month_renews_gotrue_but_keeps_client_grant_and_revocation(self):
        tokens = await self.grant(SCOPES, [ARRANGE])
        access = tokens["access_token"]
        day = 86400
        self.assertEqual(tokens["expires_in"], 35 * day)
        now = time.time()
        for elapsed in [3550, 32 * day]:
            with patch("time.time", return_value=now + elapsed):
                previous = self.upstream_session
                tools = (await self.rpc("tools/list", {}, access)).json()["result"]["tools"]
                self.assertNotEqual(previous, self.upstream_session)
                self.assertIn("preview_setlist_changes", {t["name"] for t in tools})
                self.assertNotIn("submit_score_draft", {t["name"] for t in tools})
                self.assertEqual((await self.call("search_songs", {}, access)).status_code, 200)
        self.assertEqual(self.refresh_count, 2)
        with patch("time.time", return_value=now + 33 * day):
            self.revoked = True
            self.assertEqual((await self.rpc("tools/list", {}, access)).status_code, 401)

    @running_server
    async def test_existing_hourly_client_gets_long_lifetime_at_next_refresh(self):
        with patch.object(self.auth, "_fastmcp_access_token_expiry_seconds", None):
            tokens = await self.grant(SCOPES, [PROJECT])
        self.assertEqual(tokens["expires_in"], 3600)
        with patch("time.time", return_value=time.time() + 7200):
            renewed = await self.client.post("/token", data={
                "grant_type": "refresh_token", "client_id": self.cid,
                "refresh_token": tokens["refresh_token"],
            })
            self.assertEqual(renewed.status_code, 200)
            self.assertEqual(renewed.json()["expires_in"], 35 * 86400)
            self.assertEqual(set(renewed.json()["scope"].split()), {SCOPE, PROJECT})
            self.assertEqual((await self.rpc("tools/list", {}, renewed.json()["access_token"])).status_code, 200)

    @running_server
    async def test_long_lived_access_denied_when_upstream_session_is_gone(self):
        tokens = await self.grant(SCOPES, [ARRANGE])
        self.upstream_signed_out = True
        with patch("time.time", return_value=time.time() + 7200):
            self.assertEqual((await self.rpc("tools/list", {}, tokens["access_token"])).status_code, 401)

    @running_server
    async def test_client_can_rotate_past_original_year_without_interactive_login(self):
        tokens = await self.grant(SCOPES, [SCORE])
        start = time.time()
        day = 86400
        for elapsed in [36, 350, 400]:
            with patch("time.time", return_value=start + elapsed * day):
                self.assertEqual((await self.rpc("tools/list", {}, tokens["access_token"])).status_code, 401)
                data = {"grant_type":"refresh_token", "client_id":self.cid, "refresh_token":tokens["refresh_token"]}
                renewed = await self.client.post("/token", data=data)
                self.assertEqual(renewed.status_code, 200)
                tokens = renewed.json()
                self.assertEqual(tokens["expires_in"], 35 * day)
                self.assertEqual(set(tokens["scope"].split()), {SCOPE, SCORE})
                self.assertNotEqual(tokens["refresh_token"], data["refresh_token"])
                self.assertIn((await self.client.post("/token", data=data)).status_code, (400, 401))
                self.assertEqual((await self.rpc("tools/list", {}, tokens["access_token"])).status_code, 200)
        self.assertEqual(self.refresh_count, 3)

    @running_server
    async def test_no_requested_scope_ignores_unrequested_checkbox(self):
        tokens = await self.grant([], [SCORE])
        self.assertEqual(tokens["scope"], SCOPE)

    @running_server
    async def test_role_downgrade_hides_writes_for_the_existing_token(self):
        tokens = await self.grant(SCOPES, [SCORE, ARRANGE])
        token = tokens["access_token"]
        initial = (await self.rpc("tools/list", {}, token)).json()["result"]["tools"]
        self.assertIn("preview_setlist_changes", {tool["name"] for tool in initial})
        self.eligible = False
        after = (await self.rpc("tools/list", {}, token)).json()["result"]["tools"]
        self.assertIn("get_setlist", {tool["name"] for tool in after})
        self.assertTrue(all(tool["annotations"]["readOnlyHint"] for tool in after))
        self.assert_denied(await self.call("preview_setlist_changes", {"request_id":str(uuid4()),
            "setlist_id":"a","operations":[{"op":"set_key","entry_id":"one","key":"C"}]},token))
        self.assertEqual(self.proposals, [])

    @running_server
    async def test_refresh_can_narrow_the_original_grant(self):
        tokens = await self.grant(SCOPES, [ARRANGE])
        renewed = await self.client.post("/token", data={"grant_type":"refresh_token","client_id":self.cid,
            "refresh_token":tokens["refresh_token"],"scope":SCOPE})
        self.assertEqual(renewed.status_code, 200, renewed.text)
        self.assertEqual(renewed.json()["scope"], SCOPE)
        tools = (await self.rpc("tools/list", {}, renewed.json()["access_token"])).json()["result"]["tools"]
        self.assertTrue(all(tool["annotations"]["readOnlyHint"] for tool in tools))

    @running_server
    async def test_score_only_and_validation(self):
        tokens = await self.grant(SCOPES, [SCORE])
        token = tokens["access_token"]
        self.assertEqual(set(tokens["scope"].split()), {SCOPE,SCORE})
        tools = (await self.rpc("tools/list",{},token)).json()["result"]["tools"]
        names = {t["name"] for t in tools}
        self.assertIn("submit_score_draft",names)
        self.assertTrue({"get_score", "get_score_section", "compare_scores", "estimate_setlist_duration",
                         "preview_score_changes", "submit_score_batch"} <= names)
        self.assertFalse({"preview_add_imported_songs", "preview_copy_setlist"} & names)
        self.assertNotIn("preview_setlist_changes",names)
        schema = next(tool["inputSchema"] for tool in tools if tool["name"] == "submit_score_draft")
        self.assertTrue({"library_id", "library_name"}.issubset(schema["properties"]))
        self.assertFalse({"library_id", "library_name"}.intersection(schema["required"]))
        score = import_format()["example"]
        args = {"request_id":str(uuid4()),"format_version":1,"library_id":"personal","score":score,
                "questions":["第 2 頁副歌第 3 小節的低音是 F# 嗎？"]}
        bad = await self.call("submit_score_draft", {**args, "score":{**score, "id":"existing-song"}},token)
        self.assert_denied(bad)
        self.assertEqual(self.proposals, [])
        result = await self.call("submit_score_draft", args, token)
        self.assertIn(f"https://music.example/chordmaster/ai/review/{self.pid}",result.text)
        self.assertEqual(self.proposals[0], {"p_request_id":args["request_id"],"p_kind":"import_score",
            "p_payload":{"library_id":"personal","score":score,"questions":args["questions"]}})
        self.assertIn("pending",(await self.call("get_proposal_status",{"proposal_id":self.pid},token)).text)
        self.proposal_kind = "edit_setlist"
        self.assert_denied(await self.call("get_proposal_status",{"proposal_id":self.pid},token))

    @running_server
    async def test_photo_score_draft_defaults_to_owned_personal_and_replays(self):
        token = (await self.grant(SCOPES, [SCORE]))["access_token"]
        score = {**import_format()["example"], "title": "合成紙本譜樣本"}
        questions = ["第 1 頁主歌第 2 小節的低音是 F# 嗎？"]
        args = {"request_id": str(uuid4()), "format_version": 1, "score": score, "questions": questions,
                "source": {"kind": "paper"}}
        for _ in range(2):
            result = (await self.call("submit_score_draft", args, token)).json()["result"]
            self.assertFalse(result.get("isError"), result)
            draft = result["structuredContent"]
            self.assertEqual(draft["status"], "pending")
            self.assertEqual(draft["review_url"], f"https://music.example/chordmaster/ai/review/{self.pid}")
            self.assertEqual(draft["preview"], {
                "library_id": "personal", "library_kind": "personal", "library_name": "自己的歌曲庫",
                "score": score, "questions": questions, "source": {"kind": "paper"},
            })
        self.assertEqual(len(self.proposals), 1)
        self.assertEqual(self.proposal_requests[0], self.proposal_requests[1])
        self.score_targets[-1] = {**self.score_targets[-1], "id": "replacement-personal"}
        self.assert_denied(await self.call("submit_score_draft", args, token))
        self.assertEqual(len(self.proposals), 1)
        self.assertEqual(self.proposals[0]["p_payload"]["library_id"], "personal")

    @running_server
    async def test_explicit_score_library_never_falls_back(self):
        token = (await self.grant(SCOPES, [SCORE]))["access_token"]
        score = import_format()["example"]
        self.score_targets.append({"id": "other-team", "name": "第一團隊", "kind": "team", "can_import_score": False})
        for destination in (
            {"library_id": "unknown"}, {"library_id": "other-team"}, {"library_name": "第一團隊"},
            {"library_name": "不存在"}, {"library_id": "personal", "library_name": "第一團隊"},
        ):
            with self.subTest(destination=destination):
                args = {"request_id": str(uuid4()), "format_version": 1, "score": score, **destination}
                self.assert_denied(await self.call("submit_score_draft", args, token))
        self.assertEqual(self.proposal_requests, [])
        self.score_targets.pop()
        for name, target in (("自己的歌曲庫", "personal"), ("第一團隊", "team")):
            args = {"request_id": str(uuid4()), "format_version": 1, "score": score, "library_name": name}
            result = (await self.call("submit_score_draft", args, token)).json()["result"]
            self.assertEqual(result["structuredContent"]["preview"]["library_id"], target)
        self.assertEqual([item["p_payload"]["library_id"] for item in self.proposals], ["personal", "team"])

    @running_server
    async def test_score_default_requires_exactly_one_writable_personal_library(self):
        token = (await self.grant(SCOPES, [SCORE]))["access_token"]
        args = {"request_id": str(uuid4()), "format_version": 1, "score": import_format()["example"]}
        personal = self.score_targets.pop()
        unavailable = await self.call("submit_score_draft", args, token)
        self.assert_denied(unavailable)
        self.assertIn("list_libraries", unavailable.text)
        self.score_targets.extend([personal, {**personal, "id": "second-personal"}])
        ambiguous = await self.call("submit_score_draft", args, token)
        self.assert_denied(ambiguous)
        self.assertIn("library_id", ambiguous.text)
        self.assertEqual(self.proposal_requests, [])
        explicit = await self.call("submit_score_draft", {**args, "library_id": "second-personal"}, token)
        self.assertEqual(explicit.json()["result"]["structuredContent"]["preview"]["library_id"], "second-personal")

    @running_server
    async def test_audio_and_youtube_draft_sources(self):
        token = (await self.grant(SCOPES, [SCORE]))["access_token"]
        score = import_format()["example"]
        params = {"request_id": str(uuid4()), "format_version": 1, "library_id": "team", "score": score,
                  "questions": ["01:35 副歌的低音是 F# 嗎？"]}
        for source in (
            {"kind": "paper", "start_seconds": 20},
            {"kind": "audio", "start_seconds": 90, "end_seconds": 30},
            {"kind": "youtube", "youtube_video_id": "https://youtu.be/A1B2C3D4E5F"},
        ):
            self.assert_denied(await self.call("submit_score_draft", {**params, "source": source}, token))
        self.assertEqual(self.proposals, [])
        for source in (
            {"kind": "audio", "start_seconds": 12, "end_seconds": 203},
            {"kind": "youtube", "youtube_video_id": "A1B2C3D4E5F", "start_seconds": 90},
        ):
            args = {**params, "request_id": str(uuid4()), "source": source}
            result = await self.call("submit_score_draft", args, token)
            self.assertIn("pending", result.text)
            self.assertEqual(self.proposals[-1]["p_payload"], {
                "library_id": "team", "score": score, "questions": params["questions"], "source": source,
            })

    @running_server
    async def test_arrange_add_create_and_lookups(self):
        token = (await self.grant(SCOPES, [ARRANGE]))["access_token"]
        tools = (await self.rpc("tools/list",{},token)).json()["result"]["tools"]
        names = {t["name"] for t in tools}
        self.assertNotIn("submit_score_draft",names)
        self.assertFalse({"preview_add_imported_songs", "preview_score_changes", "submit_score_batch"} & names)
        self.assertIn("preview_copy_setlist", names)
        self.assertNotIn("preview_project_changes",names)
        self.assertNotIn("preview_new_project",names)
        self.assertFalse({"mcp_confirm","mcp_cancel","apply_changes"} & names)
        targets = await self.call("list_libraries",{}, token)
        self.assertIn("can_import_score",targets.text)
        await self.call("search_songs",{"library_id":"personal","query":"主日"},token)
        self.assertEqual(self.read_rows[0]["library_id"], "eq.personal")
        ops = [{"op":"move","entry_id":"one","before_entry_id":None},
               {"op":"set_key","entry_id":"two","key":None},
               {"op":"add","song_id":"source","before_entry_id":"one"}]
        edit = await self.call("preview_setlist_changes", {"request_id":str(uuid4()),"setlist_id":"a",
            "operations":ops},token)
        self.assertIn("pending",edit.text)
        self.assertEqual(self.proposals[0]["p_payload"]["operations"],ops)
        result = await self.call("preview_new_setlist", {"request_id":str(uuid4()),"library_id":"a",
            "name":"早堂","songs":[{"song_id":"s","key":"G"}]}, token)
        self.assertIn("pending",result.text)
        self.assertEqual(self.proposals[1]["p_kind"],"create_setlist")

    @running_server
    async def test_project_and_performance_settings(self):
        token = (await self.grant(SCOPES, [ARRANGE, PROJECT]))["access_token"]
        projects = await self.call("list_projects", {"query":"主日", "library_id":"team"}, token)
        self.assertIn("主日專案", projects.text)
        self.assertEqual(self.read_rows[-1]["library_id"], "eq.team")
        self.assertEqual(self.read_rows[-1]["archived"], "eq.false")
        actions = [
            ("preview_new_project", "create_project", {"library_id":"team", "name":"新專案"}),
            ("preview_project_changes", "edit_project", {"project_id":"project", "settings":{"archived":False}}),
            ("preview_new_setlist", "create_setlist", {"library_id":"team", "name":"新歌單", "project_id":"project"}),
            ("preview_setlist_changes", "edit_setlist", {"setlist_id":"list", "settings":{"project_id":None},
             "operations":[{"op":"set_bpm", "entry_id":"two", "bpm":108},
                           {"op":"remove", "entry_id":"one"}]}),
        ]
        for tool, kind, arguments in actions:
            result = await self.call(tool, {**arguments, "request_id":str(uuid4())}, token)
            self.assertIn("pending", result.text)
            self.assertEqual(self.proposals[-1]["p_kind"], kind)
            self.assertEqual(self.proposals[-1]["p_payload"],
                             {**arguments, **({"songs":[]} if kind == "create_setlist" else {})})
        for invalid in (401, "100", 98.5):
            response = await self.call("preview_setlist_changes", {"request_id":str(uuid4()), "setlist_id":"list",
                "operations":[{"op":"set_bpm", "entry_id":"two", "bpm":invalid}]}, token)
            self.assert_denied(response)
        self.assertEqual(len(self.proposals), len(actions))

    @running_server
    async def test_team_library_disambiguates_same_named_setlists_and_projects(self):
        token = (await self.grant(SCOPES))["access_token"]
        both = await self.call("list_setlists", {"query": "主日歌單"}, token)
        matches = [item for item in both.json()["result"]["structuredContent"]["items"] if item["name"] == "主日歌單"]
        self.assertEqual([(row["id"], row["library_id"], row["library_name"], row["library_kind"]) for row in matches],
                         [("list-a", "team", "第一團隊", "team"), ("list-b", "team-b", "第二團隊", "team")])
        scoped = await self.call("list_setlists", {"query": "主日歌單", "library_id": "team-b"}, token)
        self.assertEqual(scoped.json()["result"]["structuredContent"]["items"], [matches[1]])
        self.assertEqual(self.read_rows[-1]["library_id"], "eq.team-b")
        detail = await self.call("get_setlist", {"setlist_id": "list-b", "library_id": "team-b"}, token)
        self.assertEqual(detail.json()["result"]["structuredContent"]["setlist"], matches[1])
        self.assertEqual(detail.json()["result"]["structuredContent"]["songs"]["items"][0]["id"], "entry-b")
        self.assert_denied(await self.call("get_setlist", {"setlist_id": "list-b", "library_id": "team"}, token))
        projects = await self.call("list_projects", {"query": "主日專案", "library_id": "team-b"}, token)
        self.assertEqual([(row["id"], row["library_name"], row["library_kind"])
                          for row in projects.json()["result"]["structuredContent"]["items"]],
                         [("project-b", "第二團隊", "team")])
        shared = await self.call("get_setlist", {"setlist_id": "shared"}, token)
        self.assertEqual(shared.json()["result"]["structuredContent"]["setlist"]["id"], "shared")
        self.assertIsNone(shared.json()["result"]["structuredContent"]["setlist"]["library_id"])

    @running_server
    async def test_workspace_overview_groups_sessions_and_follows_pages(self):
        token = (await self.grant(SCOPES))["access_token"]
        personal = {"library_id": "personal", "library_name": "個人曲庫", "library_kind": "personal"}
        team = {"library_id": "team", "library_name": "團隊曲庫", "library_kind": "team"}
        shared = {"library_id": None, "library_name": None, "library_kind": None}
        conference = {"project_id": "project", "project_name": "研習會", "project_archived": False}
        earlier = {"project_id": "earlier", "project_name": "往年研習會", "project_archived": True}
        hidden = {"project_id": None, "project_name": None, "project_archived": None}

        def row(library, project, id, name, kind="setlist", archived=False, project_state="assigned"):
            return {**library, **project, "id": id, "name": name, "kind": kind, "archived": archived,
                    "project_state": project_state}

        self.catalog["/rest/v1/mcp_workspace_overview"] = [
            row(personal, hidden, "private", "個人聚會", project_state="unassigned"),
            row(team, conference, "project", "研習會", kind="project"),
            row(team, conference, "session-a", "聚會一"),
            row(team, conference, "session-b", "聚會三、四、五"),
            row(team, conference, "old-session", "封存場次", archived=True),
            row(team, earlier, "earlier", "往年研習會", kind="project", archived=True),
            row(team, earlier, "retained", "仍使用的場次"),
            row(team, {**conference, "project_id": "empty", "project_name": "未有場次"}, "empty", "未有場次", kind="project"),
            row(shared, hidden, "hidden-project", "共享場次", project_state="unavailable"),
            row(shared, hidden, "shared-unassigned", "另一份共享歌單", project_state="unassigned"),
        ]

        async def overview(**arguments):
            response = await self.call("list_workspace_overview", arguments, token)
            return response.json()["result"]["structuredContent"]

        complete = await overview()
        self.assertEqual(len(self.read_rows), 1)
        self.assertIsNone(complete["next_offset"])
        personal_group, team_group, shared_group = complete["libraries"]
        self.assertEqual([item["name"] for item in personal_group["unassigned_setlists"]], ["個人聚會"])
        self.assertNotIn("projects", personal_group)
        active, empty = team_group["projects"]
        self.assertEqual([item["name"] for item in active["setlists"]], ["聚會一", "聚會三、四、五"])
        self.assertIn("    • 聚會三、四、五", complete["reply_lines"])
        self.assertIn("  未分類歌單", complete["reply_lines"])
        self.assertIn("  已封存專案下的使用中歌單", complete["reply_lines"])
        self.assertIn("  共享歌單（無法查看所屬專案）", complete["reply_lines"])
        self.assertIn("即使使用者未特別提到歌單", complete["reply_guidance"])
        self.assertEqual(complete["counts"], {"scope": "complete", "active_project_count": 2,
            "active_setlists": {"setlists_in_active_projects": 2, "archived_project_setlists": 1,
                                "unassigned": 2, "with_hidden_project": 1, "total": 6},
            "archived_setlist_count": 0, "setlist_total": 6})
        self.assertIn("共 2 個使用中專案、6 份使用中歌單。", complete["reply_lines"][-1])
        self.assertEqual(empty["setlists"], [])
        self.assertEqual(team_group["archived_projects"][0]["setlists"][0]["id"], "retained")
        self.assertNotIn("unassigned_setlists", team_group)
        self.assertIsNone(shared_group["library_id"])
        self.assertNotIn("projects", shared_group)
        self.assertEqual([item["id"] for item in shared_group["setlists_with_hidden_project"]], ["hidden-project"])
        self.assertEqual([item["id"] for item in shared_group["unassigned_setlists"]], ["shared-unassigned"])

        first = await overview(library_id="team", limit=2)
        second = await overview(library_id="team", limit=2, offset=first["next_offset"])
        third = await overview(library_id="team", limit=2, offset=second["next_offset"])
        self.assertEqual(len(self.read_rows), 4)
        self.assertEqual([first["next_offset"], second["next_offset"], third["next_offset"]], [2, 4, None])
        self.assertIn("overview_offset=2", first["reply_guidance"])
        self.assertTrue(all(page["counts"]["scope"] == "page" for page in (first, second, third)))
        self.assertEqual(sum(page["counts"]["active_project_count"] for page in (first, second, third)), 2)
        self.assertEqual(sum(page["counts"]["active_setlists"]["total"] for page in (first, second, third)), 3)
        self.assertNotIn("共", first["reply_lines"][-1])
        self.assertTrue(all(page["libraries"][0]["library_id"] == "team" for page in (first, second, third)))
        first_project = first["libraries"][0]["projects"][0]
        second_project = second["libraries"][0]["projects"][0]
        self.assertEqual(first_project["id"], second_project["id"])
        self.assertEqual([item["id"] for item in first_project["setlists"] + second_project["setlists"]], ["session-a", "session-b"])
        self.assertEqual(self.read_rows[-1]["library_id"], "eq.team")
        self.assertEqual(self.read_rows[-1]["limit"], "3")

        all_statuses = await overview(library_id="team", include_archived=True)
        older = all_statuses["libraries"][0]["projects"][0]["setlists"][-1]
        self.assertEqual(older["id"], "old-session")
        self.assertTrue(older["archived"])
        self.assertNotIn("archived", self.read_rows[-1])
        self.assertEqual(all_statuses["counts"]["active_setlists"]["total"], 3)
        self.assertEqual(all_statuses["counts"]["archived_setlist_count"], 1)
        self.assertEqual(all_statuses["counts"]["setlist_total"], 4)
        self.assertEqual(all_statuses["reply_lines"][-1], "另有 1 份已封存歌單。")

    @running_server
    async def test_general_project_list_includes_overview_with_independent_pagination(self):
        token = (await self.grant(SCOPES))["access_token"]
        personal = {"library_id": "personal", "library_name": "我的曲庫", "library_kind": "personal"}
        team = {"library_id": "team", "library_name": "第一團隊", "library_kind": "team"}
        conference = {"project_id": "project", "project_name": "主日專案", "project_archived": False, "project_state": "assigned"}
        unassigned = {"project_id": None, "project_name": None, "project_archived": None, "project_state": "unassigned"}
        overview_path = "/rest/v1/mcp_workspace_overview"
        self.catalog[overview_path] = [
            {**personal, **unassigned, "kind": "setlist", "id": "personal-list", "name": "我的獨立歌單", "archived": False},
            {**team, **conference, "kind": "project", "id": "project", "name": "主日專案", "archived": False},
            {**team, **conference, "kind": "setlist", "id": "archived", "name": "舊場次", "archived": True},
            *({**team, **conference, "kind": "setlist", "id": f"list-{index}", "name": f"場次 {index}", "archived": False}
              for index in range(51)),
        ]

        async def list_projects(**arguments):
            response = await self.call("list_projects", arguments, token)
            return response.json()["result"]["structuredContent"]

        first = await list_projects(limit=1)
        self.assertEqual([item["id"] for item in first["items"]], ["project"])
        self.assertEqual(first["next_offset"], 1)
        self.assertEqual(first["overview"]["next_offset"], 50)
        self.assertEqual(first["overview"]["counts"]["scope"], "page")
        self.assertEqual(first["overview"]["counts"]["active_setlists"]["total"], 49)
        self.assertIn("個人歌曲庫｜我的曲庫", first["overview"]["reply_lines"])
        self.assertIn("    • 我的獨立歌單", first["overview"]["reply_lines"])
        self.assertIn("    • 場次 0", first["overview"]["reply_lines"])
        self.assertNotIn("    • 舊場次（已封存）", first["overview"]["reply_lines"])

        scoped = await list_projects(library_id="team", offset=1, limit=1, overview_offset=50)
        self.assertEqual(scoped["items"], [])
        self.assertIsNone(scoped["next_offset"])
        self.assertIsNone(scoped["overview"]["next_offset"])
        self.assertEqual(scoped["overview"]["reply_lines"], ["團隊歌曲庫｜第一團隊", "  主日專案", "    • 場次 49", "    • 場次 50"])
        self.assertEqual(scoped["overview"]["counts"]["scope"], "page")
        self.assertEqual(scoped["overview"]["counts"]["active_setlists"]["total"], 2)
        self.assertTrue(all(row["library_id"] == "eq.team" for row in self.read_rows[-2:]))
        self.assertEqual({row["offset"]: row["limit"] for row in self.read_rows[-2:]}, {"1": "2", "50": "51"})

        archived = await list_projects(include_archived=True, library_id="team")
        self.assertIn("    • 舊場次（已封存）", archived["overview"]["reply_lines"])
        self.assertTrue(all("archived" not in row for row in self.read_rows[-2:]))
        total_requests = len(self.read_rows)
        filtered = await list_projects(query="主日", library_id="team")
        self.assertEqual(len(self.read_rows), total_requests+1)
        self.assertEqual(set(filtered), {"items", "next_offset"})

        self.catalog[overview_path] = self.catalog[overview_path][:5]
        combined = await list_projects()
        self.assertEqual(combined["overview"]["counts"]["scope"], "complete")
        self.assertEqual(combined["overview"]["counts"]["active_setlists"]["total"], 3)
        self.assertIn("使用中專案下 2 份、未分類 1 份", combined["overview"]["reply_lines"][-1])

        self.catalog[overview_path] = None
        partial = await list_projects(library_id="team")
        self.assertEqual([item["id"] for item in partial["items"]], ["project"])
        self.assertIsNone(partial["overview"])
        self.assertIn("場次與未分類歌單暫時無法讀取", partial["reply_guidance"])

    @running_server
    async def test_edit_preserves_exact_library_assertion_and_rejects_mismatches(self):
        token = (await self.grant(SCOPES, [ARRANGE, PROJECT]))["access_token"]
        edit = {"request_id": str(uuid4()), "setlist_id": "list-a",
                "operations": [{"op": "set_bpm", "entry_id": "entry-a", "bpm": 104}]}
        project = {"request_id": str(uuid4()), "project_id": "project-b", "settings": {"name": "新名稱"}}
        for tool, args in (("preview_setlist_changes", {**edit, "library_id": "team-b"}),
                           ("preview_project_changes", {**project, "library_id": "team"})):
            denied = await self.call(tool, args, token)
            self.assert_denied(denied)
            self.assertIn("不屬於指定的可查看曲庫", denied.text)
        self.assertEqual(self.proposal_requests, [])

        self.proposal_error = "Proposal library required"
        missing = await self.call("preview_setlist_changes", edit, token)
        self.assert_denied(missing)
        self.assertIn("請讓使用者指定團隊", missing.text)
        self.assertNotIn("library_id", self.proposal_requests[-1]["p_payload"])
        self.proposal_error = "Setlist entry not found"
        wrong_ops = {**edit, "library_id": "team",
                     "operations": [{"op": "set_bpm", "entry_id": "entry-b", "bpm": 104}]}
        self.assert_denied(await self.call("preview_setlist_changes", wrong_ops, token))
        self.assertEqual(self.proposal_requests[-1]["p_payload"]["operations"], wrong_ops["operations"])
        self.assertEqual(self.proposals, [])

        self.proposal_error = None
        scoped = {**edit, "library_id": "team"}
        initial = await self.call("preview_setlist_changes", scoped, token)
        replay = await self.call("preview_setlist_changes", scoped, token)
        self.assertIn("pending", initial.text)
        self.assertEqual(initial.json(), replay.json())
        self.assertEqual(self.proposals[-2], self.proposals[-1])
        self.assertEqual(self.proposals[-1]["p_payload"]["library_id"], "team")
        result = await self.call("preview_project_changes", {**project, "library_id": "team-b"}, token)
        self.assertIn("pending", result.text)
        self.assertEqual(self.proposals[-1]["p_payload"]["library_id"], "team-b")

    @running_server
    async def test_project_consent_is_independent_of_setlist_consent(self):
        tokens = await self.grant(SCOPES, [PROJECT])
        self.assertEqual(set(tokens["scope"].split()), {SCOPE, PROJECT})
        token = tokens["access_token"]
        tools = (await self.rpc("tools/list", {}, token)).json()["result"]["tools"]
        names = {tool["name"] for tool in tools}
        self.assertIn("preview_new_project", names)
        self.assertNotIn("preview_setlist_changes", names)
        self.assert_denied(await self.call("preview_new_setlist", {"request_id": str(uuid4()), "library_id": "team",
            "name": "新歌單"}, token))
        self.assertIn("pending", (await self.call("preview_new_project", {"request_id": str(uuid4()), "library_id": "team",
            "name": "新專案"}, token)).text)
        self.assertIn("pending", (await self.call("get_proposal_status", {"proposal_id": self.pid}, token)).text)
        self.proposal_kind = "create_setlist"
        self.assert_denied(await self.call("get_proposal_status", {"proposal_id": self.pid}, token))


class DraftTest(unittest.TestCase):
    def test_v2_voices_and_localized_changes(self):
        score = import_format(2)["example"]
        bar = {"chords": [], "rhythmVoices": [{"id": "rest", "label": "Dr", "rhythm": "qr"}]}
        score["sections"][0]["bars"] = [bar]
        self.assertEqual(ScoreV2.model_validate(score).payload(), score)
        with self.assertRaises(ValueError):
            Score.model_validate(score)
        for fields in ({"partialMeasure": True}, {"timeSignature": "3/0"}, {"riff": ""},
                       {"tempo": 88, "resetTempo": True}, {"rhythmVoices": bar["rhythmVoices"] * 2}):
            with self.assertRaises(ValueError):
                ScoreV2.model_validate({**score, "sections": [{"title": "A", "bars": [{**bar, **fields}]}]})
        for fields in ({"id": "external"}, {"chords": None}, {"tempo": 0}, {}):
            with self.assertRaises(ValueError):
                BarChange(section_index=0, bar_index=0, fields=fields)

    def test_estimate_uses_performance_map_partial_bars_and_tempo(self):
        score = {"tempo": 60, "timeSignature": "4/4", "pickup": {"timeSignature": "1/4"},
                 "sections": [{"id": "v", "title": "V", "bars": [{"timeSignature": "1/4", "partialMeasure": True},
                               {"tempo": 120}, {"resetTempo": True}]}]}
        doc = {"score": score, "section_order": ["v", "v"]}
        self.assertEqual(chart_seconds(doc), 15)
        score["setlistSongMap"] = [{"label": "V", "repeats": 3}]
        self.assertEqual(chart_seconds(doc), 22)
        for field in ("repeatEnd", "chordTimingUnspecified", "rightMarker"):
            with self.assertRaises(ValueError):
                chart_seconds({"score": {**score, "sections": [{"title": "V", "bars": [{field: True}]}]}})
        del score["tempo"]
        with self.assertRaises(ValueError):
            chart_seconds(doc)


    def test_cross_page_unknown_timing_and_missing_measure_boundaries(self):
        score = {"title":"合唱","originalKey":"C","currentKey":"C","originalKeyUnspecified":True,
                 "timeSignature":"4/4","timeSignatureUnspecified":True,"sections":[
                    {"title":"主歌","bars":[{"chords":["C", "G/B"], "chordTimingUnspecified":True}]},
                    {"title":"副歌","bars":[{"chords":[],"unmeteredChordLines":[["C","Am"],["F","G"]]}]}]}
        self.assertEqual(Score.model_validate(score).payload(),score)
