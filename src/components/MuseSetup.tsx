import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { aiMcpEndpoint } from '../lib/aiNavigation';

function MusePrompt({ zh, prompt, label }: { zh: boolean; prompt: string; label: string }) {
  const text = useRef<HTMLQuoteElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const [feedback, setFeedback] = useState<'copied' | 'manual' | null>(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  async function copyPrompt() {
    window.clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(prompt);
      if (!text.current) return;
      setFeedback('copied');
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setFeedback(null), 2500);
    } catch {
      if (!text.current) return;
      window.getSelection()?.selectAllChildren(text.current);
      setFeedback('manual');
    }
  }

  return <>
    <blockquote ref={text} className="ai-muse-prompt" translate="no">{prompt}</blockquote>
    <button type="button" className="ai-muse-copy" onClick={copyPrompt} data-copied={feedback === 'copied'}>
      <span aria-hidden="true"><Copy size={16} /><Check size={16} /></span>
      {label}
    </button>
    <span className="ai-hub-feedback" role="status">{feedback === 'copied'
      ? (zh ? '已複製，請貼到 Muse。' : 'Copied. Paste the prompt into Muse.')
      : feedback === 'manual' ? (zh ? '無法自動複製，請手動複製上方提示詞。' : 'Copy the prompt above manually.') : ''}</span>
  </>;
}

export default function MuseSetup({ zh }: { zh: boolean }) {
  const prompt = zh
    ? `請用 Muse 自訂連接器連接 ChordMaster 的遠端 MCP（Streamable HTTP）。伺服器網址是 ${aiMcpEndpoint} 。請用 OAuth 提供登入連結，只要求唯讀權限 chordmaster.read。授權後請呼叫 list_setlists（limit 設為 1），只回報查詢是否成功。若無法連線，請告訴我卡在哪一步。`
    : `Connect to ChordMaster with a Muse custom connector using remote MCP over Streamable HTTP at ${aiMcpEndpoint} and OAuth. Give me a sign-in link and request only the read-only scope chordmaster.read. Once authorized, call list_setlists with limit 1 and report only whether it worked. If the connection fails, tell me which step failed.`;

  const scopes = 'chordmaster.read chordmaster.setlist.propose chordmaster.project.propose chordmaster.score.draft';
  const proposalPrompt = zh
    ? `請重新授權 ChordMaster 連接器（${aiMcpEndpoint}），用 OAuth 申請以下權限，讓我在授權頁勾選需要的項目。
${scopes}
授權後只列出我能使用的提案工具，先不要建立提案。`
    : `Reauthorize the ChordMaster connector at ${aiMcpEndpoint} with OAuth. Request these scopes so I can choose which ones to approve.
${scopes}
After sign-in, list the available proposal tools without creating any proposals.`;

  return <>
    <ol>
      <li>{zh ? '複製下方提示詞，貼到 Meta Muse 的私人對話並送出。' :
        'Copy this prompt and send it in a private chat with Meta Muse.'}
        <MusePrompt zh={zh} prompt={prompt} label={zh ? '複製 Muse 提示詞' : 'Copy Muse prompt'} />
      </li>
      <li>{zh ? '按 Muse 回覆中 ChordMaster 卡片上的「連結」，用平常登入 ChordMaster 的 Google 帳號登入。第一次測試只需查詢權限。' :
        'Select Connect on the ChordMaster card in Muse and sign in with your usual ChordMaster Google account. Read access is enough for this test.'}</li>
      <li>{zh ? '回到 Muse，確認它能查詢歌單。查詢成功但沒有歌單時，請確認登入的帳號。' :
        'Return to Muse and check whether the lookup succeeded. If it returned no setlists, check which account you connected.'}</li>
    </ol>
    <details>
      <summary>{zh ? '想讓 Muse 編排歌單、管理專案或轉譜？' : 'Want Muse to arrange setlists, manage projects, or draft charts?'}</summary>
      <p>{zh ? '上方提示詞只開放查詢。把下方提示詞貼到同一個對話，按新卡片上的「連結」，只勾選需要的權限。每筆提案都要由你在 ChordMaster 確認才會生效。' :
        'The first prompt grants read access only. Send this in the same chat, select Connect on the new card, and approve only the permissions you need. Changes take effect after you confirm each proposal in ChordMaster.'}</p>
      <MusePrompt zh={zh} prompt={proposalPrompt} label={zh ? '複製提案授權提示詞' : 'Copy proposal prompt'} />
    </details>
    <details>
      <summary>{zh ? '授權連結過期或沒有回到 Muse？' : 'Expired link or unable to return to Muse?'}</summary>
      <p>{zh ? '看到「Invalid or expired consent token」時，關閉舊分頁，請 Muse 重新產生授權連結。在同一個瀏覽器開啟新連結並完成登入。' :
        'If you see “Invalid or expired consent token”, close the old tab and ask Muse for a fresh authorization link. Open it and finish signing in in the same browser.'}</p>
      <p>{zh ? '若跳到 localhost 後無法連線，請在開始連線的同一台電腦重試，並保持連線程式開啟。不要把 localhost 填成伺服器網址，也不要在對話中貼上密碼或權杖。' :
        'If localhost fails to open, retry on the computer that started the connection and keep the client running. Never use localhost as the server URL or paste passwords or tokens into chat.'}</p>
    </details>
    <p className="ai-client-note">{zh ? '若 Muse 無法建立遠端 MCP 連接器，請確認帳號可用的連接器。' :
      'If Muse cannot add a remote MCP server, check which connectors your account supports.'}{' '}
      <a href="https://www.meta.com/help/superintelligence/1687253048996149/">{zh ? '查看 Meta 連接器說明' : 'Meta’s connector guide'}</a>
    </p>
  </>;
}
