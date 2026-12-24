# ChordMaster 個人 AI 連線

在支援遠端 MCP 與 OAuth 的 AI 助手中，新增自訂連線，填入管理員提供的 HTTPS `/mcp` 網址。授權頁會列出 AI 名稱與回呼網址，接著可用平常的 ChordMaster Google 帳號登入。若只需要問「早堂第三首的演出調是什麼？」，保留預設唯讀即可。AI 會收到使用者查到的歌曲資料；瀏覽器內尚未同步到帳號的歌單只有本機能讀取。

選擇自己使用的 Claude、ChatGPT、Codex 或其他 AI，依畫面步驟連線，再用自己的帳號確認可用功能。[開啟分平台連線教學](https://chordmaster-mcp.chordmaster.workers.dev/ai)

## 登入後可以用多久？

完成授權後，AI 取得的 MCP 存取權杖有效 35 天。這段時間內，即使整個月沒使用，回來時伺服器也會按需更新後端的短期登入憑證。已連線的 AI 會在下次成功換發權杖時採用新期限。

只要 AI 能保存更新權杖並自動續期，通常就能持續使用。每次成功續期後，更新權杖的有效期會重新起算，最長 365 天。若後端設定較短的期限，以後端為準。撤銷連線、登入工作階段失效、AI 清除憑證或超過換發期限，都可能需要重新登入。新增歌單、專案或轉譜權限仍須另外同意。

若在登入過程中看到 `Invalid or expired consent token`，請關閉舊的同意頁，從 AI 重新發起連線。登入同意頁有獨立的短期時限，與完成授權後的 35 天不同。

## 在自己的 AI 對話中使用

- **排歌。** 說「把早堂最後一次出現的〈恩典〉移到第二首，改成 G 調、76 BPM」。在審閱頁核對曲序、演出調和速度，一次確認。
- **專案。** 說「建立復活節專案，把早堂歌單移進去」。確認建立專案後，AI 會用專案和歌單 ID 提出移動歌單的變更。也可改名、歸檔或取消歸檔。
- **專案一覽。** 問「我目前有哪些專案？也列出每個專案的歌單和未分類歌單」。AI 會依個人和團隊曲庫列出會議專案與場次，另外顯示已封存專案下仍使用中的歌單。
- **歌曲庫。** 把譜面拍照或上傳 PDF，交給能讀取附件的 AI。錄音和 YouTube 片段也可以轉譜，只要 AI 能聽取或分析該段內容。如果 AI 從影片連結讀不到該段內容，改提供可聽取的錄音。未指定目的地時，使用你唯一可匯入的個人歌曲庫。要匯入特定個人或團隊曲庫時，說出確切名稱。若有同名曲庫，選定後提供曲庫 ID。打開審閱連結，按頁碼或時間碼核對疑點，確認後儲存。
- **連線。** 在 ChordMaster 的「我的 AI」查看審閱提案或撤銷連線。

| 工具 | 授權與用途 |
| --- | --- |
| `list_workspace_overview` | 按曲庫查看專案、場次歌單與未分類歌單，依 `next_offset` 續讀 |
| `list_projects`、`list_setlists`、`get_setlist` | 查詢專案與歌單，讀取演出項目的曲序、Key 和 BPM |
| `list_libraries`、`search_songs`、`get_song` | 選擇可存取的歌曲庫，尋找曲庫原曲或歌單內的演出版本 |
| `get_score`、`get_score_section`、`compare_scores` | 讀取可見原譜或演出副本，依段落與小節位置逐頁比較 |
| `preview_score_changes` | 以 `chordmaster.score.draft` 提出原譜局部修訂，附上原譜版本與目標曲庫 |
| `estimate_setlist_duration` | 按譜面估算時長，標明無法判斷的項目，不計串場 |
| `preview_copy_setlist` | 以歌單提案權限在同曲庫複製歌單，保留演出副本、曲序與流程，個人 Capo 及分享權限各自獨立 |
| `submit_score_batch` | 以轉譜草稿權限送出多首歌，檢查同名歌曲，集中審閱 |
| `preview_add_imported_songs` | 同一連線需有轉譜和歌單提案權限。依已確認的匯入收據提案加入同曲庫歌單 |
| `get_score_import_format`、`submit_score_draft` | 查詢草稿格式，以 `chordmaster.score.draft` 提交一首轉譜結果 |
| `preview_setlist_changes`、`preview_new_setlist` | 以 `chordmaster.setlist.propose` 提出歌單異動 |
| `preview_project_changes`、`preview_new_project` | 以 `chordmaster.project.propose` 提出專案異動 |
| `get_proposal_status` | 取得本次授權範圍內的提案狀態、審閱連結及操作收據 |

每條連線都包含 `chordmaster.read`，依帳號目前可見範圍查詢。歌單、專案和轉譜的提案權限各自勾選。移動歌單所需的是歌單提案授權，確認時會再檢查歌單、來源專案和目標專案的寫入權限。

| 帳號身分 | MCP 操作範圍 |
| --- | --- |
| 個人歌曲庫擁有者 | 可為自己的曲庫提交歌譜草稿，建立或調整個人專案和歌單。 |
| 團隊擁有者、總管理員 | 可在各自管理的團隊提出授權範圍內的操作。 |
| 一般團員、外部受邀者 | 依原本的團隊或共享權限查詢。 |
| 指定試用帳號 | 已有共享歌單管理權的試用帳號可依原試用範圍調整歌序和演出 Key。 |

管理多個團隊時，可以說「把練習團隊的主日早堂歌單，第一首改成 G 調、76 BPM」。AI 會先以 `list_libraries` 找到團隊，再用它的 `id` 當作 `library_id` 查找歌單或專案，並在提案附上該曲庫 ID。名字有多個符合項目時，先選定曲庫和歌單或專案。匯入歌譜時可以指定團隊名稱。省略目的地時使用自己可匯入的個人曲庫。

詢問「我有哪些專案？」時，`list_workspace_overview` 會按個人、團隊及曲庫名稱列出每個專案和底下的場次歌單，各曲庫另列未歸入專案的歌單。已封存專案下的使用中歌單會獨立標示。

搜尋每頁最多 50 筆。每次演出有各自的 `entry` ID，曲庫原曲的類型為 `library`。BPM 或原調未記載時摘要為 `null`。重送相同提案請沿用同一 UUID `request_id`，內容或目標變更時使用新 ID。審閱連結由同一帳號登入並確認。提案狀態 `pending` 表示仍待確認。

## 修譜、編排和批次掃描

- **核對版本**　「請比對曲庫原譜和本週早堂第二首的演出副本，只列出有差異的小節和演出設定。」用 `kind=library` 或 `kind=entry` 選定版本，`compare_scores` 依譜面位置比對，插入段落可能使後續位置整體錯開。
- **局部修訂**　「只修改曲庫原譜第二段第四小節的演奏提示，讓我確認前後內容。」讀取 `version`，在 `changes` 中提供 `section_index`、`bar_index`（都從 0 起算）及 `fields`。只傳要修改的小節欄位，清除可選欄位傳 `null`。陣列以整欄替換，先讀回並保留要沿用的聲部。每份提案最多 100 個不同小節。版本已變動時重新讀取、建立新提案。
- **演出副本**　「複製上週歌單到本週，只在新歌單調整第二首的副歌流程，並估算時間。」確認複製後，從新歌單取得演出 ID 和版本。在 `preview_setlist_changes` 以 `op=set_performance` 指定 `entry_id`、`version`，可傳 `section_order`（可重複的段落 ID）、`song_map`（每步為標籤和次數）、`changes`、`capo`（本人 0～12）或 `youtube_video_id`（樂團參考連結）。複數項目逐一指定，可與其他變更一起送審。加歌和建歌單都可帶 `bpm`。時長估算優先使用演出流程、原譜流程，再用段落順序。若缺速度、拍位或記號有歧義，只加總能確定的部分。
- **批次掃描**　「請依我上傳的 PDF 逐首轉譜，列出可能重複的歌曲，先給我一個集中審閱連結。等我確認後，將實際匯入的歌加入早堂歌單。」由支援該附件的 AI 辨識內容。MCP 不下載或辨識原始附件。查詢 `get_score_import_format(format_version=2)` 取得完整欄位，保留 v1 相容性。v2 支援詞曲與譯者、弱起、簡譜、節奏、多聲部、段落與小節的調速變化、變拍、導航記號及 Song Map。樂譜字串依 ChordMaster 格式輸入，仍須人工核對音樂內容。
- **查重與收據**　每批指定一個可寫入的 `library_id`，最多 12 首，整份提案最多 256 KiB。每首可帶 `source` 和 `questions`。同名比對忽略首尾空格和大小寫，涵蓋曲庫使用中歌曲與本批次。預設不勾選同名曲。確認時一次新增勾選的歌曲，不覆蓋原譜。批次若需修訂，請先捨棄並重新提交。用原提案的 `proposal_id` 及匯入收據提出加歌，另行確認。歌單提案失敗不會刪除已匯入的譜。

## 試用兩個範例帳號

在 Mac 上開啟 [啟動本機試用.command](demo/啟動本機試用.command)，保留終端機視窗。從[試用頁](http://127.0.0.1:3417/try)選主領或樂手，再從支援本機遠端 MCP 的 AI 連到 `http://localhost:3109/mcp` 並選同一個角色。主領可校對三筆待確認範例，樂手可以查詢「主日早堂」。試用頁附一份原創 PDF，方便從自己的 AI 另試一次掃譜。

Codex 試用連線名稱為 `chordmaster-rehearsal`。雙擊連接指令後，選取需要的操作，在模擬帳號頁選主領。回到 Codex 開新對話，說「用 chordmaster-rehearsal 列出我能看的歌單」。[連接我的 Codex](demo/連接我的Codex.command) · [Codex MCP 說明](https://developers.openai.com/codex/mcp)

啟動需要 Node.js、npm、uv 和 Python 3.12 或 3.13，首次會安裝缺少的依賴。範例資料保存在本機記憶體。重新啟動後會重建資料庫與審閱連結，需要重新選擇身分並授權 AI。

本機試用時，可用主領身分將一份草稿直接送到「練習團隊」，確認後用 AI 把同一首歌排進團隊歌單。選擇個人曲庫時，仍可透過 App 把已儲存的版本另行複製到團隊。

## 連到自己的測試後端

在自己的測試用 ChordMaster Supabase 套用專案 migrations，再使用 Python 3.12 或 3.13 和 uv 從服務目錄執行。

```sh
uv sync --locked
uv run --locked python -m unittest -q
uv run --locked --env-file .env python server.py
```

以下假設 ChordMaster 網頁開發伺服器在 3000 埠，MCP 服務在 3109 埠。

```dotenv
MCP_ORIGIN=http://localhost:3109
PORT=3109
APP_PUBLIC_BASE_URL=http://localhost:3000
SUPABASE_URL=https://backend.example.org
AUTH_PUBLIC_ORIGIN=https://backend.example.org
SUPABASE_ANON_KEY=替換成該環境的公開金鑰
MCP_SIGNING_KEY=替換成隨機金鑰
MCP_CONNECTION_KEY=替換成另一把 32 位元組的十六進位金鑰
```

`APP_PUBLIC_BASE_URL` 填入能開啟審閱頁面的網址。如測試網頁部署在子路徑，將子路徑一併填入。工具回傳 `{APP_PUBLIC_BASE_URL}/ai/review/{proposal_id}`。需在測試資料庫指定試用帳號時，使用 `chordmaster_private.mcp_write_users`。

分別執行兩次 `openssl rand -hex 32` 產生兩把金鑰。在受保護的設定環境，使用資料庫管理身分將 `MCP_CONNECTION_KEY` 寫入 `chordmaster_private.mcp_service_config` 的 `connection_key` 欄位（以 `decode(key, 'hex')` 轉為 `bytea`）。寫入單列的 `singleton` 為 `true`。這把金鑰用來驗證 ChordMaster MCP 服務簽發的連線資料，部署與資料庫兩端要使用同一把。正式使用時以保護妥當的 `.env` 或設定工具輸入，避免把金鑰寫入應用程式碼、指令紀錄或映像。

`SUPABASE_URL` 是 MCP 伺服器呼叫資料 API 的來源，`AUTH_PUBLIC_ORIGIN` 是瀏覽器開啟登入的來源。範例使用同一個測試站點。將 `MCP_ORIGIN` 的 `/auth/callback` 加入 GoTrue redirect allow list，並實測含交易 `state` 時的回呼。以上範例的本機 AI 連線網址為 `http://localhost:3109/mcp`。雲端 AI 使用公開的 HTTPS 入口。

## NAS 容器部署

正式服務以獨立 Compose 專案連接 NAS 上既有的 ChordMaster 資料庫。NAS 內的 bootstrap 驗證資料庫版本、私下備份 schema，並產生 MCP、專用 GoTrue 和 ingress 設定。DSM 的內部 HTTPS 入口將經 Worker 驗證的請求送到 NAS 的 `127.0.0.1:16309`。[NAS 部署步驟](deploy/README.md)

## 正式站的中性網址

Cloudflare Worker 提供同一個公開 HTTPS origin，供 MCP 連線、Google 登入和草稿審閱使用。Google 新增此 origin 的 `/auth/v1/callback`，Worker 將登入送到 MCP 專用的 GoTrue。NAS 服務與資料庫地址透過伺服器端綁定傳送。[Worker 建置與部署](gateway/README.md)

外網驗證 OAuth 探索、Google 回呼、審閱衝突與權限撤銷後，在 ChordMaster 前端發布流程設定 `VITE_CHORDMASTER_MCP_URL` 為公開 `/mcp` 網址。MCP 容器保留 `FASTMCP_HOME` 資料卷及穩定的 `MCP_SIGNING_KEY`，供 SDK 保存登入工作階段。

## 驗證

Python 測試在程序內啟動真正的 MCP HTTP、OAuth 註冊、同意、PKCE、token 輪替、勾選個別授權、撤銷連線、格式驗證、分權提案和工具查詢，以測試資料模擬 GoTrue 與 PostgREST。資料可見性另以 PostgreSQL 實際套用 migrations 後驗證：

```sh
node supabase/tests/run-permission-tests.mjs /path/to/@electric-sql/pglite mcp_score_workflows.sql mcp_read.sql mcp_connections.sql mcp_proposals.sql mcp_management.sql mcp_import_sources.sql mcp_personal_permissions.sql guarded_setlist_save.sql shared_setlist_roles.sql
services/chordmaster-mcp/.venv/bin/python services/chordmaster-mcp/demo/check_workflows.py
```

提案有效 24 小時。確認或捨棄後清除草稿內容，保留操作收據 30 天。正式環境若已啟用 pg_cron，migration 會排定每小時清理；其他環境可由 NAS 排程以資料庫擁有者身分每小時執行 `select chordmaster_private.mcp_prune_proposals(5000)`。

公開試用前，以團隊成員與外部受邀測試帳號，在預定支援的 AI 客戶端實測登入、附件、授權選擇、審閱與權限移除。驗證正式 Google 回呼和應用程式審閱網址可從外網開啟。
