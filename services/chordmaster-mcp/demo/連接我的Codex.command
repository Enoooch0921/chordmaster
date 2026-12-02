#!/bin/zsh -l
set -eu
cd -- "${0:A:h}"
if ! curl -fsS --max-time 2 'http://localhost:3109/.well-known/oauth-protected-resource/mcp' >/dev/null; then
  print '請先開啟「啟動本機試用.command」，等試用網頁出現後再連接。'
  read -r; exit 1
fi
command -v codex >/dev/null || { print '請在 AI 助手加入 MCP 網址 http://localhost:3109/mcp'; read -r; exit 1; }
server='chordmaster-rehearsal'
endpoint='http://localhost:3109/mcp'
if config=$(codex mcp get "$server" --json 2>/dev/null); then
  configured_url=$(print -r -- "$config" | /usr/bin/plutil -extract transport.url raw -o - -)
  [[ "$configured_url" == "$endpoint" ]] || { print '同名連線已指向其他服務，請在 Codex 的 MCP 設定確認。'; read -r; exit 1; }
  codex mcp login "$server" --oauth-client-registration dcr --scopes chordmaster.read,chordmaster.score.draft,chordmaster.setlist.propose,chordmaster.project.propose
else
  codex mcp add "$server" --url "$endpoint" --oauth-client-registration dcr
fi
print '回到 Codex，開啟新對話即可試用。'
