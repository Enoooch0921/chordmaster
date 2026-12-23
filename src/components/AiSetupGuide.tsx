import { useEffect, useRef, useState } from 'react';
import MuseSetup from './MuseSetup';
import AiConsumerConnectors from './AiConsumerConnectors';
import SlidingSelection from './ui/SlidingSelection';
import { useUiMotion } from '../hooks/useUiMotion';
import { aiMcpEndpoint } from '../lib/aiNavigation';

const plugins = 'https://chatgpt.com/plugins';
const chatgptHelp = 'https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt';
const claudeHelp = 'https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp';
const claudeCodeHelp = 'https://code.claude.com/docs/en/mcp#restrict-oauth-scopes';
const codexHelp = 'https://developers.openai.com/codex/mcp';
const vsCodeHelp = 'https://code.visualstudio.com/docs/agent-customization/mcp-servers';
const cursorHelp = 'https://cursor.com/guides/coding-agent-mcp';
const proposalLogin = 'codex mcp login chordmaster --scopes chordmaster.read,chordmaster.score.draft,chordmaster.setlist.propose,chordmaster.project.propose';
const setlistGuideId = 'setlist-edit-guide';
const clients = ['claude', 'chatgpt', 'codex', 'muse', 'other'] as const;

function ClaudeSetup({ zh }: { zh: boolean }) {
  const codeConfig = JSON.stringify({ type: 'http', url: aiMcpEndpoint ?? 'https://mcp.example.invalid/mcp', oauth: {
    scopes: 'chordmaster.read chordmaster.setlist.propose chordmaster.project.propose chordmaster.score.draft',
  } });
  return <>
    <ol>
      <li>{zh ? <>在 <a href="https://claude.ai/">Claude 網頁版</a>或桌面版開啟「Customize」→「Connectors」，按「＋ Add」→「Add custom connector」。</> :
        <>In <a href="https://claude.ai/">Claude on the web</a> or Claude Desktop, open Customize → Connectors, then choose + Add → Add custom connector.</>}</li>
      <li>{zh ? '名稱填 ChordMaster，貼上上方網址並按「Continue」。確認登入方式是 OAuth，選「Sign in now」。若 Claude 的預設身分無法連線，可選「Register automatically」。' :
        'Name the connector ChordMaster, paste the URL above, and select Continue. Check the detected OAuth settings and choose Sign in now. If Claude’s default identity cannot connect, select Register automatically.'}</li>
      <li>{zh ? '授權後，在 Claude 對話的「＋」→「Connectors」啟用 ChordMaster。用同一個 Claude 帳號登入手機版，也可在對話中啟用；可用工具依版本與帳號權限而定。' :
        'After connecting, enable ChordMaster in your chat under + → Connectors. With the same Claude account, you can enable it in mobile chats too. Available tools depend on the app and your permissions.'}</li>
    </ol>
    <p className="ai-client-note">{zh ? 'Claude 免費方案可加入一個自訂連接器。Claude Team 或 Enterprise 由組織擁有者在 Organization settings → Connectors → Add → Custom → Web 加入，再由成員各自連線。' :
      'Claude Free allows one custom connector. On Team or Enterprise, an organization owner adds it under Organization settings → Connectors → Add → Custom → Web. Members then connect their own accounts.'} <a href={claudeHelp}>{zh ? '查看 Claude 官方連線說明' : 'See the official Claude connector guide'}</a></p>
    <details><summary>{zh ? '使用 Claude Code' : 'Use Claude Code'}</summary>
      <p>{zh ? '在終端機註冊遠端連線。以下指令會要求提案權限，授權頁再勾選需要的項目。若改用其他連線名稱，登入指令也要用同一個名稱。' :
        'Register the remote server in a terminal. This command requests proposal scopes, and you can select which ones to approve. Use the same server name in the login command.'}</p>
      <code dir="ltr" translate="no">{`claude mcp add-json --scope user chordmaster '${codeConfig.replaceAll("'", "'\\''")}'`}</code>
      <code dir="ltr" translate="no">claude mcp login chordmaster</code>
      <p>{zh ? '也可以在 Claude Code 裡執行 /mcp，選 ChordMaster 完成授權。' : 'You can also run /mcp in Claude Code and select ChordMaster to sign in.'} <a href={claudeCodeHelp}>{zh ? '查看 Claude Code 的 MCP 說明' : 'See the Claude Code MCP guide'}</a></p>
    </details>
  </>;
}

function OtherAiSetup({ zh }: { zh: boolean }) {
  return <>
    <ol>
      <li>{zh ? '在 AI 的工具或 MCP 設定，新增遠端 MCP 伺服器。名稱填 ChordMaster，網址貼上方完整連線網址。' :
        'In your AI’s tools or MCP settings, add a remote MCP server. Name it ChordMaster and paste the full URL above.'}</li>
      <li>{zh ? '傳輸選 Streamable HTTP，登入方式選 OAuth，再依畫面連線。若只能輸入本機指令，請改用支援遠端 OAuth 的客戶端。' :
        'Choose Streamable HTTP and OAuth, then follow the sign-in prompts. If the client accepts only a local command, use a client that supports remote OAuth.'}</li>
    </ol>
    <p className="ai-client-note">{zh ? '也可以展開下方 Gemini、Perplexity 或編輯器的專用步驟。' :
      'See the steps below for Gemini, Perplexity, or your editor.'}</p>
    <AiConsumerConnectors zh={zh} />
    <details><summary>VS Code / Cursor</summary>
      <p>{zh ? 'VS Code 搭配 Copilot 時，在命令選擇區開啟 MCP: Add Server，選 HTTP，貼上連線網址並將伺服器命名為 chordmaster。啟動後依提示授權，再於 Copilot 對話中啟用此伺服器的工具。' :
        'In VS Code with Copilot, open MCP: Add Server from the Command Palette, choose HTTP, paste the URL and name the server chordmaster. Start it, follow the sign-in prompts, then enable its tools in Copilot Chat.'} <a href={vsCodeHelp}>{zh ? 'VS Code MCP 說明' : 'VS Code MCP guide'}</a></p>
      <p>{zh ? <>Cursor 可在 <code dir="ltr" translate="no">~/.cursor/mcp.json</code> 的 <code dir="ltr" translate="no">mcpServers</code> 加入名為 <code translate="no">chordmaster</code> 的項目，將 <code translate="no">url</code> 設成上方連線網址，再依提示連接。</> :
        <>In Cursor, add a <code translate="no">chordmaster</code> entry under <code translate="no">mcpServers</code> in <code dir="ltr" translate="no">~/.cursor/mcp.json</code>, set its <code translate="no">url</code> to the URL above, then follow the sign-in prompts.</>} <a href={cursorHelp}>{zh ? 'Cursor MCP 說明' : 'Cursor MCP guide'}</a></p>
    </details>
    <p className="ai-client-note">{zh ? 'AI 沒有 MCP 工具設定時，可以在 ChordMaster 網頁直接查看和編排歌單。' :
      'If your AI has no MCP tools setting, you can look up and arrange setlists directly in ChordMaster.'} <a href="#setlist-edit-guide">{zh ? '看網頁編排教學' : 'See how to arrange setlists on the web'}</a></p>
  </>;
}

function SetlistEditingGuide({ zh }: { zh: boolean }) {
  const summary = useRef<HTMLElement>(null);
  useEffect(() => {
    // The guide can mount after the browser has already processed the fragment.
    if (window.location.hash === `#${setlistGuideId}`) summary.current?.scrollIntoView?.({ block: 'start' });
  }, []);
  return <details className="ai-setlist-guide">
    <summary id={setlistGuideId} ref={summary}>{zh ? '怎麼改 Key、BPM 或調整歌單？' : 'How Do I Change Key, BPM, or Song Order?'}</summary>
    <div className="ai-setlist-guide-content">
      <h3>{zh ? '確認 AI 有歌單提案權限' : 'Check Permissions for Setlist Proposals'}</h3>
      <p>{zh ? '用平常登入 ChordMaster 的帳號連接 AI，在授權頁勾選「提出歌單編排及演出調與速度的變更」。登入後，可在本頁的「已連接的 AI」確認這條連線是否列出「提議編排歌單」。完整編排請使用自己的個人歌曲庫，或由團隊擁有者、總管理員操作該團隊的歌單。' :
        'Connect the account you use for ChordMaster and allow setlist arrangement, performance key and tempo changes on the consent page. After signing in, look for “Suggest setlist changes” under Connected AI assistants. Full arrangement is available in your own library or in a team where you’re the owner or an administrator.'}</p>
      <p>{zh ? <>如果 AI 只顯示查詢工具，這條連線只能讀取歌單，即使你是 ChordMaster 管理員。請確認客戶端允許 <code translate="no">preview_setlist_changes</code>，並依上方該 AI 的步驟重新授權。你也可以直接在 ChordMaster 編排。</> :
        <>If your AI shows only lookup tools, that connection can only read setlists, even if you’re a ChordMaster admin. Check whether the client allows <code translate="no">preview_setlist_changes</code> and follow its instructions above to authorize proposals. You can also arrange songs directly in ChordMaster.</>}</p>
      <h3>{zh ? '在 AI 對話提出變更' : 'Ask for Changes in Your AI Chat'}</h3>
      <p>{zh ? '在已啟用 ChordMaster 的對話中，寫明個人區或團隊名稱、專案與歌單。名稱相同時，讓 AI 按曲庫列出選項再選定。同名曲庫可用曲庫 ID 辨認。歌曲重複出現時，指定是第幾次，或說明它在歌單上的位置。' :
        'In a chat with ChordMaster enabled, name the personal or team library, project, and setlist. If names match, ask AI to show the choices by library before you pick one. Use the library ID to tell same-named libraries apart. When a song appears more than once, specify which occurrence or its position.'}</p>
      <blockquote>{zh ? '「在晨光團隊的聖誕排練專案，把早堂歌單第二次出現的〈恩典〉改成 G 調、96 BPM。」' :
        '“In the Morning Light team’s Christmas Rehearsal project, set the second appearance of Grace in the Morning Service setlist to G and 96 BPM.”'}</blockquote>
      <blockquote>{zh ? '「在我的個人排練歌單，把〈等候〉移到第一首，從個人歌曲庫加入〈晨光〉到最後，並移出第二次出現的〈安靜〉。」' :
        '“In my personal Rehearsal setlist, move Waiting to the first spot, add Morning Light from my personal library at the end, and remove the second appearance of Stillness.”'}</blockquote>
      <p>{zh ? '演出 Key 和 BPM 套用到你指定的那一次演出。加入歌曲時，從該歌單所屬曲庫選原曲。移出歌單只移除該次歌曲項目。' :
        'Performance key and BPM apply to the selected occurrence. Add songs from the setlist’s own library. Removing a song from a setlist removes only that occurrence.'}</p>
      <p>{zh ? 'AI 會先提供審閱連結。用同一帳號開啟，核對曲庫、歌單、歌曲順序及 Key／BPM，再按「套用歌單變更」儲存。' :
        'Your AI returns a review link first. Open it with the same account, check the library, setlist, song order, key and BPM, then choose “Apply setlist changes” to save.'}</p>
      <h3>{zh ? '直接在 ChordMaster 編排' : 'Arrange Songs Directly in ChordMaster'}</h3>
      <p>{zh ? '切換到正確的個人或團隊曲庫，從「歌單」打開要修改的歌單。能編輯時，可用以下控制項。' :
        'Switch to the correct personal or team library, then open the setlist under Setlists. If you have edit access, use these controls.'}</p>
      <ul>
        <li>{zh ? '在歌曲列點「Key」或「BPM」，設定這份歌單的演出調或速度。' : 'Select “Key” or “BPM” on the song row to set its performance key or tempo.'}</li>
        <li>{zh ? '拖動歌曲編號改順序，或從該歌曲的「⋯」選「上移一首」或「下移一首」。' : 'Drag the song number to reorder, or open the song’s “…” menu and choose “Move up” or “Move down.”'}</li>
        <li>{zh ? '按「加入歌曲」選曲庫原曲。要移出時，從歌曲列的「⋯」選「移出歌單」。' : 'Choose “Add songs” to pick a library song. To remove one, open its “…” menu and choose “Remove from setlist.”'}</li>
      </ul>
    </div>
  </details>;
}

export default function AiSetupGuide({ zh }: { zh: boolean }) {
  useUiMotion();
  const [client, setClient] = useState<(typeof clients)[number]>(() => {
    const requested = new URLSearchParams(window.location.search).get('client');
    return clients.find(value => value === requested) ?? 'claude';
  });
  function selectClient(value: (typeof clients)[number]) {
    setClient(value);
    const url = new URL(window.location.href);
    url.searchParams.set('client', value);
    window.history.replaceState(window.history.state, '', url);
  }
  const labels = { claude: 'Claude', chatgpt: 'ChatGPT', codex: 'Codex', muse: 'Muse', other: zh ? '其他 AI' : 'Other AI' };
  return <section className="ai-setup" aria-labelledby="ai-setup-title">
    <h2 id="ai-setup-title">{zh ? '選擇你的 AI' : 'Choose your AI'}</h2>
    <div className="ai-client-picker" role="radiogroup" aria-labelledby="ai-setup-title">
      <SlidingSelection index={clients.indexOf(client)} count={clients.length} inset={3} />
      {clients.map(value => <label key={value}>
        <input type="radio" name="ai-client" value={value} checked={client === value}
          aria-label={value === 'chatgpt' ? (zh ? 'ChatGPT 網頁版' : 'ChatGPT web') : undefined}
          onChange={() => selectClient(value)} aria-controls="ai-setup-steps" />
        <span translate={value === 'other' ? undefined : 'no'}>{labels[value]}</span>
      </label>)}
    </div>
    <div id="ai-setup-steps" key={client} role="region" aria-label={zh ? `${labels[client]} 連線步驟` : `${labels[client]} connection steps`}>
      {client === 'claude' && <ClaudeSetup zh={zh} />}
      {client === 'chatgpt' && <>
        <ol>
          <li>{zh ? <>登入 <a href={plugins}>ChatGPT 外掛程式</a>。團隊已發布 ChordMaster 的話，選它並按「安裝」。</> :
            <>Sign in to <a href={plugins}>ChatGPT Plugins</a>. If your workspace has published ChordMaster, select it and choose Install.</>}</li>
          <li>{zh ? <>有新增權限時，按「＋」→「Add custom MCP server」。名稱填 <strong>ChordMaster</strong>，貼上上方網址，驗證選 <strong>OAuth</strong>，建立後安裝。</> :
            <>If you can add servers, choose + → Add custom MCP server. Enter <strong>ChordMaster</strong>, paste the URL above, select <strong>OAuth</strong>, then create and install the plugin.</>}</li>
          <li>{zh ? '連線後開一個新的一般對話，輸入 @ 並選取 ChordMaster，再試下方的查詢範例。' :
            'Once connected, open a new regular chat, type @, select ChordMaster, and try the lookup below.'}</li>
        </ol>
        <details><summary>{zh ? '已選 ChordMaster，卻看不到歌單？' : 'Selected ChordMaster but can’t see your setlists?'}</summary>
          <p>{zh ? '在外掛詳情點「應用程式」底下的 ChordMaster，找 list_setlists（列出歌單）和 get_setlist（讀取歌序）。若清單是空的，從右上角「設定」查看已連結的帳號。外掛擁有者可在「管理應用程式」按「重新整理工具」。團隊成員也可請 ChatGPT 工作區管理員檢查這兩項工具是否啟用。' :
            'In plugin details, open ChordMaster under Apps and look for list_setlists and get_setlist. If the list is empty, open Settings and check the connected account. Plugin owners can select Refresh tools under Manage app. Workspace members can ask their ChatGPT admin to check that both tools are enabled.'}</p>
          <p>{zh ? '回到一般對話，在同一則訊息選取 @ChordMaster 並提問。如果查詢結果是零份，請確認連接的是平常看歌單的 Google 帳號。' :
            'In a regular chat, select @ChordMaster in the same message as your question. If the lookup returns zero setlists, check that you connected the Google account you normally use to view them.'}</p>
        </details>
        <details><summary>{zh ? '我的 ChatGPT 方案能做什麼？' : 'What does my ChatGPT plan support?'}</summary>
          <p>{zh ? 'Pro 支援查詢。提交變更提案需要允許寫入的 Business、Enterprise 或 Edu 工作區，以及 ChordMaster 對該曲庫的權限。' :
            'Pro supports lookups. Change proposals require a Business, Enterprise or Edu workspace with write tools enabled and permission for that ChordMaster library.'} <a href={chatgptHelp}>{zh ? '查看 OpenAI 的方案與權限說明' : 'See OpenAI’s plan and permission guide'}</a></p>
        </details>
      </>}
      {client === 'codex' && <>
        <ol>
          <li>{zh ? <>在 Codex 開啟「設定」→「MCP servers」→「Add server」。</> :
            <>Open Settings → MCP servers → Add server in Codex.</>}</li>
          <li>{zh ? <>名稱填 <strong>chordmaster</strong>，連線方式選 <strong>Streamable HTTP</strong>，貼上上方網址並儲存。</> :
            <>Enter <strong>chordmaster</strong> as the name, select <strong>Streamable HTTP</strong>, paste the URL above, and save.</>}</li>
          <li>{zh ? '重新啟動 Codex，回到伺服器設定，按「Authenticate」授權。在新對話試下方的查詢範例。' :
            'Restart Codex, return to the server settings, and choose Authenticate. In a new chat, try the lookup below.'}</li>
        </ol>
        <details><summary>{zh ? 'Codex 裡只有查詢權限？' : 'Only seeing read permissions in Codex?'}</summary>
          <p>{zh ? '若你可以管理曲庫，但登入時只看到查詢，請在已安裝 Codex CLI 的終端機執行下方指令。登入頁會讓你勾選需要的權限。' :
            'If you manage a library and sign-in only offered read access, run this command in a terminal with the Codex CLI installed. Select the permissions you need on the consent page.'}</p>
          <code dir="ltr">{proposalLogin}</code>
        </details>
        <p className="ai-client-note"><a href={codexHelp}>{zh ? '查看 Codex 官方連線說明' : 'See the official Codex MCP guide'}</a></p>
      </>}
      {client === 'muse' && <MuseSetup key={zh ? 'zh' : 'en'} zh={zh} />}
      {client === 'other' && <OtherAiSetup zh={zh} />}
    </div>
    <div className="ai-client-check">
      <h3>{zh ? '先查詢，再確認變更' : 'Look Up and Confirm Changes'}</h3>
      <p>{zh ? '用平常登入 ChordMaster 的 Google 帳號授權。查詢權限可以讀取你有權查看的歌單與專案。' :
        'Authorize with the Google account you use for ChordMaster. Read access lets AI look up the setlists and projects you can view.'}</p>
      <blockquote>{zh ? '「用 ChordMaster 列出我最近的三份歌單。」' : '“Use ChordMaster to list my three most recent setlists.”'}</blockquote>
      <p>{zh ? '要提交歌單、專案或轉譜提案，AI 客戶端必須支援這些工具，你也要有目的曲庫的編輯權。若授權頁列出提案權限，勾選要使用的項目。AI 會提供審閱連結，由本人在 ChordMaster 確認一次後儲存。' :
        'To propose setlist, project, or chart changes, the AI client must support those tools and your account needs edit access to the destination library. If the consent page offers proposal permissions, select the ones you need. Open the review link from AI and confirm once in ChordMaster to save.'}</p>
    </div>
    <SetlistEditingGuide zh={zh} />
    <details><summary>{zh ? '怎麼把紙本歌譜存進歌曲庫？' : 'How do I add a printed chart to my library?'}</summary>
        <p>{zh ? '把清楚的譜面照片或 PDF 附在 AI 對話，說「請把這份譜整理成 ChordMaster 草稿」。預設目的地是你自己的個人歌曲庫。要放到團隊時，在同一則訊息寫明團隊名稱。' :
          'Attach a clear photo or PDF in your AI chat and ask it to prepare a ChordMaster chart draft. Your personal library is the default. To use a team library, name the team in the same message.'}</p>
        <p>{zh ? '如果你的 AI 能分析錄音或 YouTube 影音，也可提供來源和時間範圍。AI 無法讀取來源時，可改附清楚的譜面或手邊的和弦。' :
          'If your AI can analyze a recording or YouTube video, include the source and time range. If it cannot access the source, attach a legible chart or share the chords you have.'}</p>
        <p>{zh ? '使用已授權提交轉譜草稿的連線。打開 AI 回傳的審閱連結，核對目的曲庫、段落與和弦，再按新增。' :
          'Use a connection with permission to submit chart drafts. Open the review link, check the destination, sections and chords, then add the song.'}</p>
    </details>
  </section>;
}
