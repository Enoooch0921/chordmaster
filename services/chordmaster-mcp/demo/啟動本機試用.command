#!/bin/zsh -l
set -eu
cd -- "${0:A:h}/../../.."
demo_url='http://127.0.0.1:3417/try'
metadata='http://localhost:3109/.well-known/oauth-protected-resource/mcp'
if curl -fsS --max-time 2 "$demo_url" >/dev/null 2>&1 && curl -fsS --max-time 2 "$metadata" >/dev/null 2>&1; then
  open "$demo_url"
  exit 0
fi
command -v node >/dev/null || { print '請先安裝 Node.js，再重新開啟此檔案。'; read -r; exit 1; }
if [[ ! -x services/chordmaster-mcp/.venv/bin/python ]]; then
  (cd services/chordmaster-mcp && uv sync --locked)
fi
[[ -d node_modules/vite ]] || npm ci
demo_pid=''
web_pid=''
cleanup() {
  [[ -z "$web_pid" ]] || kill "$web_pid" 2>/dev/null || true
  [[ -z "$demo_pid" ]] || kill "$demo_pid" 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 0' INT TERM HUP
if ! curl -fsS --max-time 2 "$metadata" >/dev/null 2>&1; then
  services/chordmaster-mcp/.venv/bin/python services/chordmaster-mcp/demo/run.py &
  demo_pid=$!
fi
if ! curl -fsS --max-time 2 "$demo_url" >/dev/null 2>&1; then
  node scripts/rehearse-ai.mjs &
  web_pid=$!
fi
for i in {1..120}; do
  [[ -z "$demo_pid" ]] || kill -0 "$demo_pid" || { print '試用服務未能啟動。'; exit 1; }
  [[ -z "$web_pid" ]] || kill -0 "$web_pid" || { print '試用網頁未能啟動。'; exit 1; }
  if curl -fsS --max-time 2 "$demo_url" >/dev/null 2>&1 && curl -fsS --max-time 2 http://localhost:54329/demo/examples 2>/dev/null | grep -q '"score"'; then
    open "$demo_url"
    print '保留這個視窗就能繼續試用，按 Control-C 可停止本次啟動的服務。'
    wait
    exit 0
  fi
  sleep 1
done
print '試用未能在兩分鐘內啟動，請查看上方訊息。'
exit 1
