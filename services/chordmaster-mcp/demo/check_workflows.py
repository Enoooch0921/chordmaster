"""Check local OAuth, MCP, database and human-only confirmations together."""
import httpx
from uuid import uuid4

import run as demo
from rehearse import BACKEND, ORIGIN, PUBLIC, call, checked, login


def verify():
    with httpx.Client(base_url=ORIGIN, timeout=30, trust_env=False) as http:
        leader = login(http, "leader")
        web = checked(http.get(BACKEND + "/demo/session", params={"as": "leader"})).json()
        headers = {"apikey": PUBLIC, "Authorization": "Bearer " + web["access_token"]}

        def tool(tool_name, **args):
            return call(http, leader, tool_name, args)

        def propose(tool_name, **args):
            values = dict(request_id=str(uuid4()), library_id="demo-team", **args)
            draft = tool(tool_name, **values)
            assert draft["status"] == "pending"
            return draft

        def confirm(draft, **args):
            result = checked(http.post(BACKEND + "/rest/v1/rpc/mcp_confirm", headers=headers,
                                       json={"p_id": draft["id"], **args})).json()
            assert result["status"] == "confirmed"
            return result["receipt"]

        chart = tool("get_score_import_format", format_version=2)["example"]
        chart.update(title="掃描測試", composer="測試", songMap=[{"label": "Verse", "repeats": 2}])
        bar = chart["sections"][0]["bars"][0]
        bar.update(timeSignature="3/4", keyChangeTo="D", riff="0", rhythm="qr")
        single = propose("submit_score_draft", format_version=2, score=chart)
        song = confirm(single, p_score=chart)["resource_id"]
        section = tool("get_score_section", kind="library", id=song, section_index=0)
        assert section["section"]["bars"][0]["riff"] == "0"
        edit = propose("preview_score_changes", song_id=song, version=section["version"],
                       changes=[{"section_index": 0, "bar_index": 0, "fields": {"annotation": "A"}}])
        confirm(edit)
        assert tool("get_score", kind="library", id=song)["score"]["sections"][0]["bars"][0]["annotation"] == "A"
        print("PASS v2 import and reviewed library edit")

        batch = propose("submit_score_batch", items=[{"score": chart}, {"score": {**chart, "title": "測試二"}}])
        assert batch["preview"]["items"][0]["duplicates"][0]["id"] == song
        saved = confirm(batch, p_score=[1])
        assert len(saved["song_ids"]) == 1
        playlist = confirm(propose("preview_new_setlist", name="檢查", songs=[{"song_id": song, "bpm": 86}]))["resource_id"]
        join = propose("preview_add_imported_songs", setlist_id=playlist, proposal_id=batch["id"])
        confirm(join)
        songs = tool("get_setlist", setlist_id=playlist)["songs"]["items"]
        assert [s["title"] for s in songs] == [chart["title"], "測試二"] and songs[0]["bpm"] == 86
        estimate = tool("estimate_setlist_duration", setlist_id=playlist)
        assert len(estimate["items"]) == 2 and estimate["total_seconds"] is None
        assert all(row["reason"] for row in estimate["items"])
        print("PASS batch selection, receipt, setlist addition and explicit unknown durations")

        entry = tool("get_score", kind="entry", id=songs[0]["id"])
        ref = entry["score"]["sections"][0]["id"]
        op = dict(op="set_performance", entry_id=entry["id"], version=entry["version"], section_order=[ref, ref],
                  song_map=[{"label": "Verse", "repeats": 2}], capo=2,
                  changes=[{"section_index": 0, "bar_index": 0, "fields": {"annotation": None}}])
        performance = propose("preview_setlist_changes", setlist_id=playlist, operations=[op])
        order = performance["preview"]["after"][0]["performance"]["after"]["section_order"]
        assert [section["title"] for section in order] == ["Verse", "Verse"]
        confirm(performance)
        diff = tool("compare_scores", left_kind="library", left_id=song, right_kind="entry", right_id=entry["id"])
        assert any(row["path"] == "sections[0].bars[0]" for row in diff["items"])
        copy = confirm(propose("preview_copy_setlist", source_setlist_id=playlist, name="副本"))
        copied = tool("get_setlist", setlist_id=copy["resource_id"])["songs"]["items"]
        clone = tool("get_score", kind="entry", id=copied[0]["id"])
        assert clone["capo"] is None and clone["section_order"] == [ref, ref]
        assert "annotation" not in clone["score"]["sections"][0]["bars"][0]
        print("PASS entry-only edit, comparison, personal capo and copy")


if __name__ == "__main__":
    demo.run(check=verify)
