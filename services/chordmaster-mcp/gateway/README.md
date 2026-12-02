# ChordMaster MCP 對外入口

部署 `wrangler.toml` 所定義的 Worker 後，以 `https://chordmaster-mcp.<帳號子網域>.workers.dev/mcp` 連線。OAuth 探索、同意頁與審閱頁都使用同一個公開網址。NAS 上的 MCP、專用 GoTrue 和既有 PostgREST 經受保護的反向代理接收請求。[Cloudflare workers.dev 說明](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)

| Worker 綁定 | 值 |
| --- | --- |
| `PUBLIC_ORIGIN` | Worker 的完整 HTTPS origin，與 MCP 服務的 `MCP_ORIGIN`、`AUTH_PUBLIC_ORIGIN`、`APP_PUBLIC_BASE_URL` 相同。 |
| `MCP_UPSTREAM_ORIGIN`、`AUTH_UPSTREAM_ORIGIN` | 受保護的 NAS HTTPS 入口。使用內附 ingress 設定時，兩者填同一個 origin。 |
| `ORIGIN_VERIFICATION_KEY` | Worker 到 NAS ingress 專用密鑰，與 NAS `.worker-origin-key` 相同。 |
| `SUPABASE_PUBLISHABLE_KEY` | NAS 的 publishable 或 anon key。Worker 轉送 Auth 和審閱 API 時使用。 |
| `REST_UPSTREAM_ORIGIN` | 選用。省略時，審閱 API 也走 `MCP_UPSTREAM_ORIGIN`。 |
| `PRIVATE_ORIGIN_HOSTS` | 以逗號分隔需要過濾的其他內部主機名稱，包括現有 Supabase 原始主機名稱。 |

以 Worker secret 設定綁定值，並在 NAS 入口驗證 `X-ChordMaster-Origin-Key`。NAS 入口將此標頭移除後，依路徑轉到對應容器。反向代理把 FastMCP 的 `Host` 設為 `PUBLIC_ORIGIN` 的主機名稱。NAS 的 MCP 對專用 GoTrue 交換與刷新 token，經內部 PostgREST 讀寫現有資料庫。[Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/) · [NAS 部署](../deploy/README.md)

Google OAuth 用戶端新增 `PUBLIC_ORIGIN/auth/v1/callback`。專用 GoTrue 的外部 URL 設為 `PUBLIC_ORIGIN/auth/v1`，Google 回呼使用同一個公開路徑，允許返回 `PUBLIC_ORIGIN/auth/callback` 與 `PUBLIC_ORIGIN/ai/callback`（含 PKCE 流程的查詢參數）。Codex 等原生 MCP 用戶端仍可用已註冊的 localhost callback。[Supabase 自架 OAuth 說明](https://supabase.com/docs/guides/self-hosting/self-hosted-oauth)

## 建置與驗證

從儲存庫根目錄執行。

```sh
npm run build:mcp-review
node --test services/chordmaster-mcp/gateway/worker.test.mjs
npx wrangler@4.170.0 deploy --config services/chordmaster-mcp/gateway/wrangler.toml --dry-run
```

`dist` 只放 Vite 的審閱頁面輸出。部署後驗證無 token 的 `/mcp` 回傳 `401`，OAuth 探索的資源和發行者指向 Worker。用測試帳號各走一次 AI 授權與審閱登入，測試新增提案、確認、撤銷連線及團員權限。部分自動化用戶端的 HTTP User-Agent 可能在 Worker 執行前被 workers.dev 攔截。[Cloudflare workers.dev 用戶端說明](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/#browser-integrity-check-on-workersdev)
