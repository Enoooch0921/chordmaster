"""Typed score imports, localized edits and performance proposals."""
import json
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Identifier = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=256)]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
Token = Annotated[str, StringConstraints(max_length=32)]
Note = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=320)]
LyricsText = Annotated[str, StringConstraints(max_length=24000)]
ChordLine = Annotated[list[Token], Field(max_length=32)]
NonemptyChordLine = Annotated[list[Token], Field(min_length=1, max_length=32)]
Key = Literal["C", "C#", "Db", "D", "Eb", "E", "F", "F#", "Gb", "G", "G#", "Ab", "A", "Bb", "B"]
Mode = Literal["major", "minor"]
MediaSeconds = Annotated[int, Field(ge=0, le=604800)]


class DraftFields(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    def payload(self):
        return self.model_dump(mode="json", exclude_none=True)


class PaperSource(DraftFields):
    kind: Literal["paper"]


class MediaSource(DraftFields):
    start_seconds: MediaSeconds | None = None
    end_seconds: MediaSeconds | None = None

    @model_validator(mode="after")
    def validate_range(self):
        if self.end_seconds is not None and self.end_seconds <= (self.start_seconds or 0):
            raise ValueError("來源結束時間必須晚於開始時間。")
        return self


class AudioSource(MediaSource):
    kind: Literal["audio"]


class YouTubeSource(MediaSource):
    kind: Literal["youtube"]
    youtube_video_id: Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9_-]{11}$")]


ScoreSource = Annotated[PaperSource | AudioSource | YouTubeSource, Field(discriminator="kind")]


class Bar(DraftFields):
    chords: ChordLine
    chordTimingUnspecified: bool | None = None
    chordKeyUnspecified: bool | None = None
    unmeteredChordLines: Annotated[list[NonemptyChordLine], Field(min_length=1, max_length=64)] | None = None
    annotation: Note | None = None
    repeatStart: bool | None = None
    repeatEnd: bool | None = None
    ending: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=32)] | None = None


class Section(DraftFields):
    title: Title
    bars: Annotated[list[Bar], Field(max_length=512)]


class Lyrics(DraftFields):
    chinese: LyricsText
    english: LyricsText | None = None


class Score(DraftFields):
    title: Title
    originalKey: Key
    currentKey: Key
    originalKeyUnspecified: bool | None = None
    timeSignature: Annotated[str, StringConstraints(pattern=r"^([1-9]|[12][0-9]|3[0-2])/(1|2|4|8|16|32)$")]
    timeSignatureUnspecified: bool | None = None
    originalKeyMode: Mode | None = None
    currentKeyMode: Mode | None = None
    tempo: Annotated[int, Field(ge=20, le=400)] | None = None
    sections: Annotated[list[Section], Field(min_length=1, max_length=64)]
    lyricsDoc: Lyrics | None = None

    @model_validator(mode="after")
    def check_content(self):
        bars = [bar for section in self.sections for bar in section.bars]
        if len(bars) > 512:
            raise ValueError("一首最多 512 小節。")
        lyrics = self.lyricsDoc
        has_chords = any(token.strip() for bar in bars for line in [bar.chords, *(bar.unmeteredChordLines or [])]
                         for token in line)
        has_lines = any(getattr(b, field, None) for b in [*bars, getattr(self, "pickup", None)]
                        for field in ("riff", "riffVoices", "rhythm", "rhythmVoices"))
        if not has_chords and not has_lines and not (lyrics and (lyrics.chinese.strip() or (lyrics.english or "").strip())):
            raise ValueError("請提供來源可辨識的和弦、簡譜、節奏或歌詞。")
        if self.currentKey != self.originalKey:
            raise ValueError("新草稿的演出調請設為原調。")
        if self.originalKeyUnspecified and self.originalKey != "C":
            raise ValueError("原調未記載時工作調使用 C。")
        if self.timeSignatureUnspecified and self.timeSignature != "4/4":
            raise ValueError("拍號未記載時工作拍號使用 4/4。")
        return self


Meter = Annotated[str, StringConstraints(pattern=r"^([1-9]|[12][0-9]|3[0-2])/(1|2|4|8|16|32)$")]
Bpm = Annotated[int, Field(ge=20, le=400)]
Line = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2048)]
Marker = Literal["segno", "coda", "ds", "dc", "fine", "ds-al-coda", "ds-al-fine", "dc-al-fine"]
Version = Annotated[str, StringConstraints(pattern="^[a-f0-9]{64}$")]


class MapStep(DraftFields):
    label: Title
    repeats: Annotated[int, Field(ge=1, le=99)]


SongMap = Annotated[list[MapStep], Field(min_length=1, max_length=128)]


class Melody(DraftFields):
    id: Identifier
    label: Title
    riff: Line


class Percussion(DraftFields):
    id: Identifier
    label: Title
    rhythm: Line


class Pickup(DraftFields):
    timeSignature: Meter | None = None
    riffLabel: Title | None = None
    riff: Line | None = None
    riffVoices: Annotated[list[Melody], Field(max_length=8)] | None = None
    rhythm: Line | None = None

    @model_validator(mode="after")
    def check_voices(self):
        for voices in (self.riffVoices, getattr(self, "rhythmVoices", None)):
            if voices and len({v.id for v in voices}) != len(voices):
                raise ValueError("同一聲部列的 ID 不可重複。")
        if type(self) is Pickup and not (self.riff or self.riffVoices or self.rhythm):
            raise ValueError("弱起須有旋律或節奏。")
        return self


class Events(DraftFields):
    tempo: Bpm | None = None
    resetTempo: bool | None = None
    keyChangeTo: Key | None = None

    @model_validator(mode="after")
    def check_tempo(self):
        if self.tempo and self.resetTempo:
            raise ValueError("變速和回原速不可同時設定。")
        return self


class BarV2(Bar, Pickup, Events):
    rhythmVoices: Annotated[list[Percussion], Field(max_length=8)] | None = None
    rhythmLabel: Title | None = None
    partialMeasure: bool | None = None
    leftMarker: Marker | None = None
    rightMarker: Marker | None = None
    doubleBar: bool | None = None
    finalBar: bool | None = None

    @model_validator(mode="after")
    def check_meter(self):
        if self.partialMeasure and not self.timeSignature:
            raise ValueError("不完整小節須標示該小節的拍長。")
        return self


class SectionV2(Section, Events):
    bars: Annotated[list[BarV2], Field(max_length=512)]


class ScoreV2(Score):
    composer: Title | None = None
    lyricist: Title | None = None
    translator: Title | None = None
    songMap: SongMap | None = None
    pickup: Pickup | None = None
    sections: Annotated[list[SectionV2], Field(min_length=1, max_length=64)]


class BarChange(DraftFields):
    # Indices refer to a specific version, including legacy bars without IDs.
    section_index: Annotated[int, Field(ge=0)]
    bar_index: Annotated[int, Field(ge=0)]
    fields: dict[str, object]

    @model_validator(mode="after")
    def check_fields(self):
        if not self.fields or not self.fields.keys() <= BarV2.model_fields.keys():
            raise ValueError("請只指定要修改的 v2 小節欄位。")
        if self.fields.get("chords", []) is None:
            raise ValueError("清空和弦請使用空陣列。")
        BarV2.model_validate({"chords": [], "timeSignature": "4/4", **self.fields})
        return self


BarChanges = Annotated[list[BarChange], Field(min_length=1, max_length=100)]


class Performance(DraftFields):
    op: Literal["set_performance"]
    entry_id: Identifier
    version: Version
    section_order: Annotated[list[Identifier], Field(max_length=256)] | None = None
    song_map: SongMap | None = None
    capo: Annotated[int, Field(ge=0, le=12)] | None = None
    youtube_video_id: Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9_-]{11}$")] | None = None
    changes: BarChanges | None = None

    @model_validator(mode="after")
    def check_update(self):
        if not self.model_fields_set - {"op", "entry_id", "version"}:
            raise ValueError("請提供演出設定。")
        for field in ("section_order", "changes"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError("請提供陣列。")
        return self


class BatchItem(DraftFields):
    score: ScoreV2
    questions: Annotated[list[Note], Field(max_length=64)] | None = None
    source: ScoreSource | None = None


class Move(DraftFields):
    op: Literal["move"]
    entry_id: Identifier
    before_entry_id: Identifier | None


class SetKey(DraftFields):
    op: Literal["set_key"]
    entry_id: Identifier
    key: Key | None


class SetBpm(DraftFields):
    op: Literal["set_bpm"]
    entry_id: Identifier
    bpm: Annotated[int, Field(ge=20, le=400)] | None


class RemoveEntry(DraftFields):
    op: Literal["remove"]
    entry_id: Identifier


class AddSong(DraftFields):
    op: Literal["add"]
    song_id: Identifier
    before_entry_id: Identifier | None
    key: Key | None = None
    bpm: Bpm | None = None


class NewEntry(DraftFields):
    song_id: Identifier
    key: Key | None = None
    bpm: Bpm | None = None


Operation = Annotated[Move | SetKey | SetBpm | RemoveEntry | AddSong | Performance, Field(discriminator="op")]


class ProjectSettings(DraftFields):
    name: Title | None = None
    archived: bool | None = None

    @model_validator(mode="after")
    def check_settings(self):
        if not self.model_fields_set or any(getattr(self, field) is None for field in self.model_fields_set - {"project_id"}):
            raise ValueError("請指定要修改的設定。")
        return self


class SetlistSettings(ProjectSettings):
    project_id: Identifier | None = None


def import_format(version=1):
    return {
        "format_version": version,
        "schema": (ScoreV2 if version == 2 else Score).model_json_schema(),
        "example": {"title": "練習曲", "originalKey": "G", "currentKey": "G", "timeSignature": "4/4",
                    "sections": [{"title": "Verse", "bars": [{"chords": ["G"]},
                                  {"chords": ["C", "D/F#"], "chordTimingUnspecified": True}]}]},
        "source_examples": {
            "paper": PaperSource(kind="paper").payload(),
            "audio": AudioSource(kind="audio", start_seconds=15, end_seconds=175).payload(),
            "youtube": YouTubeSource(kind="youtube", youtube_video_id="A1B2C3D4E5F", start_seconds=92).payload(),
        },
        "instructions": [
            "v2 另支援 pickup、songMap、詞曲與譯者、段落與小節變調變速、變拍、簡譜 riff、節奏 rhythm、多聲部與導引記號。"
            "多聲部每列提供本小節內唯一的 id 和 label。段落與小節 ID 由系統產生。多首用 submit_score_batch。",
            "使用者未指定曲庫時，略過 library_id 和 library_name，由工具選擇唯一可匯入的個人曲庫。指定曲庫時傳確切名稱，或用 list_libraries 核對 can_import_score 與 ID。同名時請使用者選定 ID。",
            "PDF／照片逐頁轉錄。音訊或 YouTube 只使用實際能聽取的錄音或已取得的來源內容；不確定的和弦、落拍與歌詞留空。",
            "如果無法讀取附件或聽取影片，請說明並請使用者提供可讀的照片、PDF、授權音檔或已有的歌詞／和弦資料。僅有影片網址時，不能據此提交一份轉譜草稿。",
            "可在 source 指定同一場錄音的歌曲起訖（從原錄音開頭算起的整數秒）。YouTube 只傳 11 字元影片 ID，確認匯入後會保留為歌曲參考。",
            "原調或錄音調性無法確認時用 C 作工作調並設 originalKeyUnspecified=true。拍號不明用 4/4 並設 timeSignatureUnspecified=true。BPM 不明省略 tempo。",
            "小節線已知但拍位未定時保留和弦順序並設 chordTimingUnspecified=true；沒有小節線用 chords=[] 配 unmeteredChordLines 保留逐行原貌。",
            "原稿為 Nashville 級數且該處調性未標時，保留原級數與低音轉位並設 chordKeyUnspecified=true。",
            "譜面 annotation 只放簡短演奏提示或有定位、以「待檢查：」起頭的音樂問題。questions 附頁碼或錄音時間碼（例如 01:23）、段／小節與具體疑問；歌詞疑點留在 questions。",
            "回覆中交給使用者預覽連結，由本人登入校對與儲存。重試同一份內容請沿用 request_id。",
        ],
    }


def payload_bytes(payload):
    return len(json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode())
