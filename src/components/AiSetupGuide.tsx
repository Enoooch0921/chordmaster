import { useEffect, useRef, useState } from 'react';
import SlidingSelection from './ui/SlidingSelection';
import { useUiMotion } from '../hooks/useUiMotion';

const plugins = 'https://chatgpt.com/plugins';
const chatgptHelp = 'https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt';
const proposalLogin = 'codex mcp login chordmaster --scopes chordmaster.read,chordmaster.score.draft,chordmaster.setlist.propose,chordmaster.project.propose';
const setlistGuideId = 'setlist-edit-guide';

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
      <p>{zh ? <>如果 ChatGPT 只顯示查詢工具，這條連線只能讀取歌單，即使你是 ChordMaster 管理員。請確認 ChatGPT 工作區是否已開放 <code translate="no">preview_setlist_changes</code>。也可以選上方的 Codex，依「Codex 裡只有查詢權限？」的步驟重新授權，或直接在 ChordMaster 編排。</> :
        <>If ChatGPT shows only lookup tools, that connection can only read setlists, even if you’re a ChordMaster admin. Check whether your ChatGPT workspace has enabled <code translate="no">preview_setlist_changes</code>. You can also select Codex above and follow its read-only troubleshooting steps to authorize proposals, or arrange songs directly in ChordMaster.</>}</p>
      <h3>{zh ? '在 AI 對話提出變更' : 'Ask for Changes in Your AI Chat'}</h3>
      <p>{zh ? '在同一則訊息選用 ChordMaster，寫明個人區或團隊名稱、專案與歌單。名稱相同時，讓 AI 按曲庫列出選項再選定。同名曲庫可用曲庫 ID 辨認。歌曲重複出現時，指定是第幾次，或說明它在歌單上的位置。' :
        'Use ChordMaster in the same message and name the personal or team library, project, and setlist. If names match, ask AI to show the choices by library before you pick one. Use the library ID to tell same-named libraries apart. When a song appears more than once, specify which occurrence or its position.'}</p>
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
  const [client, setClient] = useState<'chatgpt' | 'codex'>('chatgpt');
  return <section className="ai-setup" aria-labelledby="ai-setup-title">
    <h2 id="ai-setup-title">{zh ? '選擇你的 AI' : 'Choose your AI'}</h2>
    <div className="ai-client-picker" role="radiogroup" aria-labelledby="ai-setup-title">
      <SlidingSelection index={client === 'chatgpt' ? 0 : 1} count={2} inset={3} />
      {(['chatgpt', 'codex'] as const).map(value => <label key={value}>
        <input type="radio" name="ai-client" value={value} checked={client === value}
          onChange={() => setClient(value)} aria-controls="ai-setup-steps" />
        <span>{value === 'codex' ? 'Codex' : zh ? 'ChatGPT 網頁版' : 'ChatGPT web'}</span>
      </label>)}
    </div>
    <div id="ai-setup-steps" key={client}>
      {client === 'chatgpt' ? <>
        <ol>
          <li>{zh ? <>登入 <a href={plugins}>ChatGPT 外掛程式</a>。團隊已發布 ChordMaster 的話，選它並按「安裝」。</> :
            <>Sign in to <a href={plugins}>ChatGPT Plugins</a>. If your workspace has published ChordMaster, select it and choose Install.</>}</li>
          <li>{zh ? <>首次新增時，按「＋」→「Add custom MCP server」。名稱填 <strong>ChordMaster</strong>，貼上上方網址，驗證選 <strong>OAuth</strong>，建立後安裝。</> :
            <>To add it for the first time, choose + → Add custom MCP server. Enter <strong>ChordMaster</strong>, paste the URL above, select <strong>OAuth</strong>, then create and install the plugin.</>}</li>
          <li>{zh ? <>連接時用平常登入 ChordMaster 的 Google 帳號授權。開一個新的一般對話，輸入 @ 並選取 ChordMaster，再問「請列出我最近的三份歌單」。</> :
            <>Connect with the Google account you use for ChordMaster. In a new regular chat, type @, select ChordMaster, and ask “List my three most recent setlists.”</>}</li>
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
      </> : <>
        <ol>
          <li>{zh ? <>在 Codex 開啟「設定」→「MCP servers」→「Add server」。</> :
            <>Open Settings → MCP servers → Add server in Codex.</>}</li>
          <li>{zh ? <>名稱填 <strong>chordmaster</strong>，連線方式選 <strong>Streamable HTTP</strong>，貼上上方網址並儲存。</> :
            <>Enter <strong>chordmaster</strong> as the name, select <strong>Streamable HTTP</strong>, paste the URL above, and save.</>}</li>
          <li>{zh ? '重新啟動 Codex，回到伺服器設定，按「Authenticate」，用平常的 ChordMaster 帳號授權。在新對話問「用 ChordMaster 列出我最近的三份歌單」。' :
            'Restart Codex, return to the server settings, and choose Authenticate. Sign in with your ChordMaster account. In a new chat, ask “Use ChordMaster to list my three most recent setlists.”'}</li>
        </ol>
        <details><summary>{zh ? 'Codex 裡只有查詢權限？' : 'Only seeing read permissions in Codex?'}</summary>
          <p>{zh ? '若你可以管理曲庫，但登入時只看到查詢，請在已安裝 Codex CLI 的終端機執行下方指令。登入頁會讓你勾選需要的權限。' :
            'If you manage a library and sign-in only offered read access, run this command in a terminal with the Codex CLI installed. Select the permissions you need on the consent page.'}</p>
          <code dir="ltr">{proposalLogin}</code>
        </details>
      </>}
    </div>
    <SetlistEditingGuide zh={zh} />
    <details><summary>{zh ? '怎麼把紙本歌譜存進歌曲庫？' : 'How do I add a printed chart to my library?'}</summary>
        <p>{zh ? '把清楚的譜面照片或 PDF 附在 AI 對話，說「請把這份譜整理成 ChordMaster 草稿」。預設目的地是你自己的個人歌曲庫。要放到團隊時，在同一則訊息寫明團隊名稱。' :
          'Attach a clear photo or PDF in your AI chat and ask it to prepare a ChordMaster chart draft. Your personal library is the default. To use a team library, name the team in the same message.'}</p>
        <p>{zh ? '使用已授權提交轉譜草稿的連線。打開 AI 回傳的審閱連結，核對目的曲庫、段落與和弦，再按新增。' :
          'Use a connection with permission to submit chart drafts. Open the review link, check the destination, sections and chords, then add the song.'}</p>
    </details>
  </section>;
}
