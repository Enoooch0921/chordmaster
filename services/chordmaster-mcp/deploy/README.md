# 正式部署 ChordMaster MCP

對外 MCP 和 Google 登入使用同一個中性 HTTPS 網址。Worker 透過 HTTPS 連到 NAS 的 MCP 入口。NAS 入口驗證 `X-ChordMaster-Origin-Key`，再將 Auth 路徑交給獨立的 GoTrue。兩套 GoTrue 使用同一個資料庫、JWT 簽署金鑰與 `authenticated` audience。獨立服務以 `auth serve` 啟動，由既有 Auth 服務負責資料庫遷移。

## 升級歌譜與批次審閱

先發布支援 `edit_score`、`import_batch` 與演出變更明細的工作區和 Worker 審閱頁，再套用 `20261224031500_mcp_score_workflows.sql`，最後同步更新 MCP 容器中的 `server.py`、`drafts.py`、`auth.py`。舊版審閱頁無法完整顯示新提案。既有 OAuth 資料卷與簽署金鑰需保留。更新後先在測試曲庫核對原譜與演出副本的差異，並確認批次只新增勾選的歌曲。

## 準備 NAS 容器專案

1. 將 `services/chordmaster-mcp` 的 Dockerfile、鎖檔、服務程式碼，以及本目錄部署檔放入受限的 NAS 專案資料夾。將 `20261113095204_chordmaster_mcp_read.sql`、`20261113154859_mcp_connections.sql`、`20261113154906_guarded_setlist_save.sql`、`20261113155016_mcp_reviewed_changes.sql`、`20261202163453_mcp_personal_library_permissions.sql`、`20261202170242_mcp_workspace_overview.sql`、`20261224031500_mcp_score_workflows.sql`、`20261224100000_setlist_source_sync_after_ai.sql` 放進該資料夾的 `deploy/migrations/`。
2. 在兩份 Compose 檔填入現有 Supabase Docker network。在 `compose.bootstrap.yaml` 填入現有 Supabase `.env` 和新 MCP 資料夾的絕對路徑。Bootstrap 以唯讀方式掛載原 `.env` 與部署檔案，只在新 MCP 資料夾寫入備份和服務設定。資料庫需有 `db` 別名，PostgREST 需有 `rest` 別名。現有 Auth 的 DB 使用者、金鑰設定和映像版本須符合部署前的盤點。
3. 在 DSM Container Manager 建立一次性的驗證專案，選一個與 MCP 服務資料夾並列的工作資料夾，再上傳 `compose.bootstrap.yaml`。先以 `MCP_DB_MODE: preflight` 啟動。確認紀錄出現 `MCP migrations passed the rollback preflight.`。
4. 在 Google OAuth 用戶端保留既有 URI，另外新增 `https://<public-origin>/auth/v1/callback`。在 Worker 設定新產生的入口金鑰，將同一值以 32 位元組 hex 存放在 NAS 專案私有檔 `.worker-origin-key`。入口金鑰只在 Worker 與 NAS 入口使用。
5. 把一次性專案切換成 `MCP_DB_MODE: apply`，填入 `MCP_ORIGIN` 和 `APP_PUBLIC_BASE_URL` 後再執行。Bootstrap 會在 NAS 保留 schema 備份、以單筆交易套用並記錄 migrations、通知 PostgREST，接著在 NAS 產生權限 `0600` 的 `.env`、`.auth.env`、`.ingress.env`。現行 Supabase 憑證留在 NAS 檔案與容器內。
6. 用第一步的 MCP 服務資料夾作為工作目錄，以 `compose.nas.yaml` 建立正式專案。MCP、GoTrue 和 ingress 各自只加入現有的 Supabase 外部 Docker 網路。這讓服務使用同一個網路上的 DNS 別名，避開專案預設 bridge 的連線逾時。
7. DSM HTTPS 反向代理轉送到 `http://127.0.0.1:16309`。這是 Compose 唯一發布的主機埠，綁定在 NAS 的 loopback。Worker 的 MCP、Auth 和 REST 上游皆可指向此 NAS HTTPS 入口。MCP 使用公開 API key 和使用者 token，透過 ingress 呼叫 PostgREST。資料庫連線憑證供 bootstrap 和專用 GoTrue 使用。

## 使用離線建置備份

若正式 NAS 使用離線建置，重建前先保存實際的 Compose 檔與整個 `./offline-build`，其中包含離線 Dockerfile、服務程式碼、`requirements.txt` 和 `wheels/`。保留所有服務的外部 Docker 網路設定。MCP 的建置設定使用以下內容。

```yaml
services:
  chordmaster-mcp:
    build:
      context: ./offline-build
      network: none
```

需更新依賴時，在可連網的 Linux amd64、Python 3.12 環境中，從服務目錄使用 `uv.lock` 產生帶 SHA-256 的需求清單，再下載符合該平台的 wheel。

```sh
mkdir -p ./offline-build/wheels
uv export --locked --no-dev --no-emit-project --format requirements.txt --output-file ./offline-build/requirements.txt
python3.12 -m pip download --require-hashes --only-binary=:all: \
  --dest ./offline-build/wheels -r ./offline-build/requirements.txt
```

將通過雜湊驗證的 wheel、對應需求清單與本次發布的 Python 程式碼放入 NAS 的 `./offline-build`。使用已快取的相同基礎映像。離線 Dockerfile 以 `pip install --no-index --find-links=<容器內的 wheels 路徑> --require-hashes --only-binary=:all:` 安裝 `requirements.txt`，並保留服務原有的使用者 UID 和 `/state` 資料卷。每次重建確認 `build.context` 和 `build.network` 仍為 `./offline-build` 和 `none`。

## 驗證正式網址

- NAS 入口收到未帶 Worker 金鑰的請求時回傳 `404`。Worker MCP 缺少 OAuth token 時回傳 `401`。OAuth discovery 的 resource、issuer 和授權網址使用 Worker 主機。
- Google 顯示中性 `redirect_uri`，回呼完成 PKCE 交換。一般 ChordMaster 使用既有 Google 登入，應同時通過。
- 用現有團隊管理員選擇需要的 MCP 授權，用唯讀團員測試授權工具限制，並確認解除連線後原 token 失效。
- 在現有 Google 登入、管理員操作及審閱功能均通過後，才更新前端的 MCP 連線網址。
