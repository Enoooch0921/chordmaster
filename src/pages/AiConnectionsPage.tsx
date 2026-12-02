import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Cable, Check, Copy, ListMusic, Music2 } from 'lucide-react';
import { listAiProposals, type AiProposalSummary } from '../lib/aiProposals';
import { signInWithGoogleRedirect, useSupabaseAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { useThemeMode } from '../hooks/useThemeMode';
import { useAiLanguage } from '../hooks/useAiLanguage';
import { AppDialogProvider, useAppDialog } from '../components/ui/AppDialogProvider';
import { AiAccountControls, AiWorkspaceLink } from '../components/AiAccountControls';
import { aiMcpEndpoint as endpoint, isAiReviewGateway } from '../lib/aiNavigation';
import '../styles/ai-connections.css';

interface Connection {
  id: string;
  name: string;
  scopes: string[];
  last_used_at: string;
}

const statusNames = {
  zh: { pending: '待確認', confirmed: '已完成', expired: '已到期', cancelled: '已捨棄' },
  en: { pending: 'Awaiting review', confirmed: 'Completed', expired: 'Expired', cancelled: 'Discarded' },
};
const scopes: Record<string, [string, string]> = {
  'chordmaster.read': ['查詢歌曲與歌單', 'Read songs and setlists'],
  'chordmaster.project.propose': ['提議管理專案', 'Suggest project changes'],
  'chordmaster.score.draft': ['提交轉譜草稿', 'Submit chart drafts'],
  'chordmaster.setlist.propose': ['提議編排歌單', 'Suggest setlist changes'],
};

function AccountActivity({ zh }: { zh: boolean }) {
  const appDialog = useAppDialog();
  const [activity, setActivity] = useState<{ connections: Connection[]; proposals: AiProposalSummary[]; writeEnabled: boolean }>();
  const [attempt, setAttempt] = useState(0), [readFailed, setReadFailed] = useState(false);
  const [actionError, setActionError] = useState(false);
  const [revoking, setRevoking] = useState(''), [disconnected, setDisconnected] = useState('');
  const generation = useRef(0);
  const revokeLock = useRef(false);
  const mounted = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const language = zh ? 'zh' : 'en';
  const dateFormat = new Intl.DateTimeFormat(zh ? 'zh-TW' : 'en', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    async function refresh() {
      if (!supabase || revokeLock.current) return;
      const request = ++generation.current;
      setReadFailed(false);
      try {
        const [result, proposals] = await Promise.all([supabase.rpc('mcp_list_connections'), listAiProposals()]);
        if (result.error) throw result.error;
        if (request === generation.current) {
          setActivity({ connections: result.data.connections, writeEnabled: result.data.write_enabled, proposals });
        }
      } catch { if (request === generation.current) setReadFailed(true); }
    }
    void refresh();
    window.addEventListener('focus', refresh);
    return () => { generation.current++; window.removeEventListener('focus', refresh); };
  }, [attempt]);

  async function revoke(item: Connection) {
    if (!supabase || revokeLock.current) return;
    const confirmed = await appDialog.confirm({
      title: zh ? '中斷 AI 連線' : 'Disconnect AI',
      message: zh ? `中斷「${item.name}」與 ChordMaster 的連線？` : `Disconnect “${item.name}” from ChordMaster?`,
      confirmLabel: zh ? '中斷連線' : 'Disconnect',
      cancelLabel: zh ? '取消' : 'Cancel',
      tone: 'danger',
    });
    if (!confirmed || revokeLock.current) return;
    revokeLock.current = true;
    generation.current++;
    setRevoking(item.id); setDisconnected(''); setActionError(false);
    try {
      const { error } = await supabase.rpc('mcp_revoke_connection', { p_id: item.id });
      if (error) throw error;
      if (mounted.current) {
        setActivity(value => value && { ...value, connections: value.connections.filter(row => row.id !== item.id) });
        setDisconnected(item.name);
        setAttempt(n => n + 1);
        heading.current?.focus();
      }
    } catch { if (mounted.current) setActionError(true); }
    finally { revokeLock.current = false; if (mounted.current) setRevoking(''); }
  }

  return <>
    {readFailed && <div className="ai-hub-error" role="alert"><p>{zh ? '無法讀取 AI 連線與草稿。請確認網路後重試。' : 'Could not load your connections and drafts. Check your connection and try again.'}</p>
      <button type="button" onClick={() => setAttempt(n => n + 1)}>{zh ? '重新讀取' : 'Reload'}</button></div>}
    {!activity && !readFailed && <p role="status">{zh ? '正在讀取帳號資料…' : 'Loading your account…'}</p>}
    {activity && <>
      <section aria-labelledby="ai-requests">
        <h2 id="ai-requests">{zh ? '草稿與變更' : 'Drafts and changes'}</h2>
        {activity.proposals.length ? <ul>{activity.proposals.map(item => <li key={item.id}>
          <Link className="ai-hub-row" to={`/ai/review/${encodeURIComponent(item.id)}`}>
            {item.kind === 'import_score' ? <Music2 aria-hidden /> : <ListMusic aria-hidden />}
            <span><strong>{item.title}</strong><small>{item.kind === 'import_score' ? (zh ? '轉譜草稿' : 'Chart draft') :
              item.kind === 'create_project' ? (zh ? '建立專案' : 'New project') : item.kind === 'edit_project' ? (zh ? '專案變更' : 'Project changes') :
              item.kind === 'create_setlist' ? (zh ? '建立歌單' : 'New setlist') : (zh ? '歌單變更' : 'Setlist changes')}</small></span>
            <span className="ai-hub-status">{statusNames[language][item.status]}</span><ArrowRight aria-hidden />
          </Link>
        </li>)}</ul> : <p>{activity.writeEnabled ? (zh ? '請已連線的 AI 轉譜、管理專案或調整歌單，再到這裡核對變更。' : 'Send a chart to your connected AI or ask it to rearrange a setlist. Review its suggestions here.') :
          (zh ? '你可以查詢獲授權的歌單。團隊擁有者與總管理員可在自己管理的團隊提交變更。' : 'You can use AI to look up setlists. Team owners and administrators can propose changes in the teams they manage.')} </p>}
      </section>
      <section aria-labelledby="ai-clients"><h2 id="ai-clients" tabIndex={-1} ref={heading}>{zh ? '已連接的 AI' : 'Connected AI assistants'}</h2>
        <span role="status" className="ai-hub-feedback">{disconnected ? (zh ? `已中斷「${disconnected}」的連線。` : `Disconnected “${disconnected}”.`) : ''}</span>
        {actionError && <p className="ai-hub-error" role="alert">{zh ? '中斷連線失敗。請檢查網路後再次點選「中斷連線」。' : 'Could not disconnect. Check your network, then choose Disconnect again.'}</p>}
        {activity.connections.length ? <ul>{activity.connections.map(item => <li key={item.id} className="ai-hub-row">
          <Cable aria-hidden /><span><strong>{item.name}</strong>
            <small>{item.scopes.map(scope => scopes[scope]?.[zh ? 0 : 1] ?? scope).join(zh ? '、' : ' · ')}</small>
            <small>{zh ? '上次使用' : 'Last used'} <time className="tabular-nums" dateTime={item.last_used_at}>{dateFormat.format(new Date(item.last_used_at))}</time></small></span>
          <button type="button" className="ai-hub-end" disabled={Boolean(revoking)} onClick={() => void revoke(item)}
            aria-label={zh ? `中斷 ${item.name} 的連線` : `Disconnect ${item.name}`}>{revoking === item.id ? (zh ? '正在中斷…' : 'Disconnecting…') : (zh ? '中斷連線' : 'Disconnect')}</button>
        </li>)}</ul> : <p>{zh ? '在 AI 裡連線並查詢一次，這裡就會顯示該連線及授權範圍。' : 'Connect your AI and ask it a question. Its name and permissions will appear here.'}</p>}
      </section>
    </>}
  </>;
}

export default function AiConnectionsPage() {
  useThemeMode();
  const { language, switchLanguage } = useAiLanguage(), zh = language === 'zh';
  const { status, user, retry, signOut } = useSupabaseAuth();
  const field = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState<'copied' | 'selected' | 'signInFailed' | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  async function copy() {
    if (!endpoint) return;
    try { await navigator.clipboard.writeText(endpoint); setFeedback('copied'); }
    catch { field.current?.focus(); field.current?.select(); setFeedback('selected'); }
  }
  async function signIn() {
    if (signingIn) return;
    setSigningIn(true); setFeedback(null);
    try { await signInWithGoogleRedirect('/ai'); }
    catch { setSigningIn(false); setFeedback('signInFailed'); }
  }
  return <AppDialogProvider><main className="ai-hub" lang={zh ? 'zh-Hant' : 'en'}>
    <div className="ai-hub-wrap">
      <a className="ai-hub-skip" href="#ai-hub-title">{zh ? '跳到 AI 連線設定' : 'Skip to AI connections'}</a>
      <nav aria-label={zh ? '導覽' : 'Navigation'}>
        <AiWorkspaceLink className="ai-hub-back"><ArrowLeft size={16} aria-hidden />{zh ? '回到 ChordMaster' : 'Back to ChordMaster'}</AiWorkspaceLink>
        <button type="button" className="ai-hub-language" lang={zh ? 'en' : 'zh-Hant'} onClick={switchLanguage}>{zh ? 'English' : '繁體中文'}</button>
      </nav>
      <h1 id="ai-hub-title" tabIndex={-1}>{zh ? '連接自己的 AI' : 'Connect your AI'}</h1>
      <p>{zh ? '把連線網址貼到 AI 助手的自訂 MCP 連線，以平常的 ChordMaster 帳號登入，再問它「主日歌單第三首是什麼調？」' :
        'Add the URL below as a custom MCP connection in your AI assistant. Sign in with your ChordMaster account, then ask “What key is the third song in Sunday’s setlist?”'}</p>
      {endpoint ? <div className="ai-hub-field"><label htmlFor="ai-mcp-url">{zh ? '連線網址' : 'Connection URL'}</label>
        <div><input ref={field} id="ai-mcp-url" name="endpoint" type="url" autoComplete="off" readOnly value={endpoint} dir="ltr" spellCheck={false} />
          <button type="button" onClick={() => void copy()}>{feedback === 'copied' ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}{zh ? '複製' : 'Copy'}</button></div>
      </div> : <p className="ai-hub-note">{zh ? '這個站點尚未設定公開連線網址。' : 'This site has not set a public connection URL yet.'}</p>}
      <span className="ai-hub-feedback" role="status">{feedback === 'copied' ? (zh ? '已複製連線網址。' : 'Connection URL copied.') :
        feedback === 'selected' ? (zh ? '已選取網址，請複製後貼到你的 AI。' : 'URL selected. Copy it and paste it in your AI assistant.') :
        feedback === 'signInFailed' ? (zh ? '無法開始登入，請重試。' : 'Could not start sign-in. Please try again.') : ''}</span>
      {status === 'authenticated' && user ? <>
        {isAiReviewGateway && <AiAccountControls key={'account:' + user.id} email={user.email} zh={zh} signOut={signOut} />}
        <AccountActivity key={user.id} zh={zh} />
      </> :
        status === 'loading' ? <p role="status">{zh ? '正在確認帳號…' : 'Checking your account…'}</p> :
        status === 'unconfigured' ? <p>{zh ? '此工作區使用本機資料。請開啟已連線到帳號的 ChordMaster 站點查看草稿。' : 'This workspace uses local data. Open a ChordMaster site connected to your account to see drafts.'}</p> :
        <button type="button" className="ai-hub-auth" disabled={signingIn} onClick={() => status === 'offline' ? retry() : void signIn()}>
          {status === 'offline' ? (zh ? '重新連線' : 'Reconnect') : (zh ? '登入以查看我的草稿與連線' : 'Sign in to see my drafts and connections')}</button>}
    </div>
  </main></AppDialogProvider>;
}
