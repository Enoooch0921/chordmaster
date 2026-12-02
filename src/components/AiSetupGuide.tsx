import { useState } from 'react';
import SlidingSelection from './ui/SlidingSelection';
import { useUiMotion } from '../hooks/useUiMotion';

const plugins = 'https://chatgpt.com/plugins';
const chatgptHelp = 'https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt';
const proposalLogin = 'codex mcp login chordmaster --scopes chordmaster.read,chordmaster.score.draft,chordmaster.setlist.propose,chordmaster.project.propose';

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
      <details><summary>{zh ? '怎麼把紙本歌譜存進歌曲庫？' : 'How do I add a printed chart to my library?'}</summary>
        <p>{zh ? '把清楚的譜面照片或 PDF 附在 AI 對話，說「請把這份譜整理成 ChordMaster 草稿」。預設目的地是你自己的個人歌曲庫。要放到團隊時，在同一則訊息寫明團隊名稱。' :
          'Attach a clear photo or PDF in your AI chat and ask it to prepare a ChordMaster chart draft. Your personal library is the default. To use a team library, name the team in the same message.'}</p>
        <p>{zh ? '使用已授權提交轉譜草稿的連線。打開 AI 回傳的審閱連結，核對目的曲庫、段落與和弦，再按新增。' :
          'Use a connection with permission to submit chart drafts. Open the review link, check the destination, sections and chords, then add the song.'}</p>
      </details>
    </div>
  </section>;
}
