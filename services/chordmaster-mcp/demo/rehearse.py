"""Authorize local sample clients, submit three proposals, verify the viewer boundary."""
import base64
import hashlib
import re
import secrets
import time
from urllib.parse import parse_qs, urlencode, urlsplit
from uuid import uuid4

import httpx

ORIGIN = "http://localhost:3109"
BACKEND = "http://localhost:54329"
PUBLIC = "sb_publishable_chordmaster_local_demo"
READ, SCORE, ARRANGE = "chordmaster.read", "chordmaster.score.draft", "chordmaster.setlist.propose"
PROJECT = "chordmaster.project.propose"
SCOPES = " ".join((READ,SCORE,ARRANGE,PROJECT))
REQUEST_IDS = ["01000000-0000-4000-8000-00000000000" + i for i in "123"]


def checked(response):
    response.raise_for_status()
    return response


def login(http, persona):
    verifier = secrets.token_urlsafe(48)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    callback = "http://127.0.0.1:3417/demo/ai-callback"
    reg = checked(http.post("/register",json={"client_name":"試用 AI · "+("主領" if persona=="leader" else "樂手"),
        "redirect_uris":[callback],"token_endpoint_auth_method":"none","scope":SCOPES,
        "grant_types":["authorization_code","refresh_token"],"response_types":["code"]})).json()
    cid = reg["client_id"]
    res = http.get("/authorize", params={"client_id":cid,"redirect_uri":callback,"state":"rehearsal",
        "response_type":"code","code_challenge":challenge,"code_challenge_method":"S256","scope":SCOPES,
        "resource":ORIGIN+"/mcp"})
    consent_url = res.headers["location"]
    html = checked(http.get(consent_url)).text
    form = dict(re.findall(r'name="(txn_id|csrf_token)" value="([^"]+)"',html))
    approve = http.post(consent_url,data={**form,"action":"approve","grant_scope":[SCORE,ARRANGE,PROJECT]})
    provider = http.get(approve.headers["location"] + "&" + urlencode({"as":persona}))
    returned = http.get(provider.headers["location"])
    grant = parse_qs(urlsplit(returned.headers["location"]).query)
    if grant.get("state") != ["rehearsal"]:
        raise RuntimeError("OAuth state did not match")
    session=checked(http.post("/token",data={"grant_type":"authorization_code","client_id":cid,"code":grant["code"][0],
        "redirect_uri":callback,"code_verifier":verifier,"resource":ORIGIN+"/mcp"})).json()
    return session["access_token"]


def rpc(http,token,method,params):
    for attempt in range(4):
        response=http.post("/mcp",headers={"Authorization":"Bearer "+token,"Accept":"application/json, text/event-stream"},
            json={"jsonrpc":"2.0","id":1,"method":method,"params":params})
        result = response.json()
        message = result.get("error", {}).get("message", "")
        if (response.status_code == 429 or "Rate limit exceeded" in message) and attempt < 3:
            time.sleep(1)
            continue
        checked(response)
        if "error" in result:
            raise RuntimeError(message or "MCP failed")
        return result["result"]


def call(http,token,name,args):
    result = rpc(http,token,"tools/call",{"name":name,"arguments":args})
    if result.get("isError"):
        raise RuntimeError(result["content"][0]["text"])
    return result["structuredContent"]


def verify_scan_to_team(http, token, browser, chart, list_id):
    """Exercise the app's existing personal-to-team import, then stage an MCP add."""
    def web_rpc(name, args):
        return checked(http.post(BACKEND+"/rest/v1/rpc/"+name, headers=browser, json=args)).json()

    title = "主領暖身練習"
    draft = call(http,token,"submit_score_draft",{"request_id":str(uuid4()),"library_id":"demo-personal",
                 "format_version":1,"score":{**chart,"title":title}})
    saved = web_rpc("mcp_confirm",{"p_id":draft["id"],"p_score":draft["preview"]["score"]})
    personal_id = saved["receipt"]["resource_id"]
    probe = {"p_team_library_id":"demo-team","p_source_song_ids":[personal_id]}
    inspection = web_rpc("inspect_team_song_import",probe)["songs"]
    assert len(inspection)==1 and inspection[0]["existingSongId"] is None
    imported = web_rpc("import_personal_songs_to_team",{"p_team_library_id":"demo-team",
        "p_items":[{"sourceSongId":personal_id,"resolution":"create"}]})
    team_id = imported["songs"][0]["songId"]
    assert imported["createdCount"]==1 and personal_id!=team_id
    assert web_rpc("inspect_team_song_import",probe)["songs"][0]["existingSongId"]==team_id
    matches = call(http,token,"search_songs",{"query":title,"library_id":"demo-team"})["items"]
    assert [s["id"] for s in matches]==[team_id]
    addition = call(http,token,"preview_setlist_changes",{"request_id":str(uuid4()),"setlist_id":list_id,
        "operations":[{"op":"add","song_id":team_id,"before_entry_id":None,"key":"G"}]})
    assert web_rpc("mcp_confirm",{"p_id":addition["id"]})["status"]=="confirmed"
    actual = call(http,token,"get_setlist",{"setlist_id":list_id})["songs"]["items"]
    assert [(row["title"],row["performance_key"]) for row in actual]==[("安靜等候","E"),(title,"G")]


def seed():
    with httpx.Client(base_url=ORIGIN,timeout=20,trust_env=False) as http:
        leader=login(http,"leader")
        original=call(http,leader,"get_setlist",{"setlist_id":"sunday"})
        assert [s["id"] for s in original["songs"]["items"]] == ["opening","middle","prayer","closing"]
        edit=call(http,leader,"preview_setlist_changes",{"request_id":REQUEST_IDS[0],"setlist_id":"sunday",
            "operations":[{"op":"move","entry_id":"closing","before_entry_id":"middle"},{"op":"set_key","entry_id":"closing","key":"G"}]})
        format=call(http,leader,"get_score_import_format",{})
        chart={**format["example"],"title":"清晨的練習曲","lyricsDoc":{"chinese":"[主歌]\n讓晨光照進來\n讓歌聲伴你走"}}
        score=call(http,leader,"submit_score_draft",{"request_id":REQUEST_IDS[1],"library_id":"demo-personal","format_version":1,
            "score":chart,"questions":["第 1 頁主歌第 2 小節最後一個和弦是 D/F# 還是 D？"]})
        new=call(http,leader,"preview_new_setlist",{"request_id":REQUEST_IDS[2],"library_id":"demo-team","name":"週六排練",
            "songs":[{"song_id":"dawn","key":"D"},{"song_id":"grace","key":"G"}]})
        assert call(http,leader,"get_proposal_status",{"proposal_id":edit["id"]})["status"]=="pending"
        # Confirm with an independent browser session, check idempotency and
        # verify the exact result through MCP. Keep the three user examples pending.
        probe_args={"request_id":str(uuid4()), "library_id":"demo-team","name":"暖身歌單（已確認範例）",
                    "songs":[{"song_id":"peace","key":"E"}]}
        probe=call(http,leader,"preview_new_setlist",probe_args)
        assert call(http,leader,"preview_new_setlist",probe_args)["id"]==probe["id"]
        web=checked(http.get(BACKEND+"/demo/session",params={"as":"leader"})).json()
        headers={"apikey":PUBLIC,"Authorization":"Bearer "+web["access_token"]}
        commit=lambda:checked(http.post(BACKEND+"/rest/v1/rpc/mcp_confirm",headers=headers,json={"p_id":probe["id"]})).json()
        applied=commit()
        assert applied["status"]=="confirmed" and commit()["receipt"]==applied["receipt"]
        assert call(http,leader,"get_proposal_status",{"proposal_id":probe["id"]})["status"]=="confirmed"
        probe_list=call(http,leader,"list_setlists",{"query":"暖身歌單"})["items"]
        assert len(probe_list)==1 and call(http,leader,"get_setlist",{"setlist_id":probe_list[0]["id"]})["songs"]["items"][0]["performance_key"]=="E"
        verify_scan_to_team(http,leader,headers,chart,probe_list[0]["id"])
        viewer=login(http,"musician")
        assert len(call(http,viewer,"get_setlist",{"setlist_id":"sunday"})["songs"]["items"])==4
        try:
            call(http,viewer,"preview_setlist_changes",{"request_id":str(uuid4()),"setlist_id":"sunday",
                 "operations":[{"op":"set_key","entry_id":"closing","key":"A"}]})
        except RuntimeError:
            pass
        else:
            raise AssertionError("Viewer must not be able to arrange this setlist")
        for name,proposal in [("歌單調序",edit),("掃譜草稿",score),("建立歌單",new)]:
            print(name + "  " + proposal["review_url"],flush=True)
