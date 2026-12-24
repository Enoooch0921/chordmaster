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
import AiSetupGuide from '../components/AiSetupGuide';
import { aiMcpEndpoint as endpoint, isAiReviewGateway } from '../lib/aiNavigation';
import '../styles/ai-connections.css';

interface Connection {
  id: string;
  name: string;
  scopes: string[];
  last_used_at: string;
}

type LibraryKind = 'personal' | 'team';
interface UsageTarget {
  id: string;
  name: string;
  kind: LibraryKind;
  can_create_project?: boolean;
  can_create_setlist?: boolean;
  can_import_score?: boolean;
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
  const [activity, setActivity] = useState<{ connections: Connection[]; proposals: AiProposalSummary[]; usage?: UsageTarget[] }>();
  const [chosenLibraryId, setChosenLibraryId] = useState<string | null>();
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
      setActivity(value => value?.usage ? { ...value, usage: undefined } : value);
      try {
        const [result, proposals] = await Promise.all([supabase.rpc('mcp_list_connections'), listAiProposals()]);
        if (result.error) throw result.error;
        if (request !== generation.current) return;
        let usage: UsageTarget[] | undefined;
        if (endpoint && result.data.write_enabled === true) {
          const targets = await supabase.rpc('mcp_list_targets').then(response => response.error ? null : response.data, () => null);
          if (Array.isArray(targets?.libraries)) {
            const libraries: UsageTarget[] = targets.libraries;
            usage = libraries.filter(library => (library?.kind === 'personal' || library?.kind === 'team')
              && typeof library.id === 'string' && Boolean(library.id.trim()) && typeof library.name === 'string'
              && (library.can_create_project === true || library.can_create_setlist === true || library.can_import_score === true));
          }
        } else usage = [];
        if (request === generation.current) {
          setChosenLibraryId(id => id && usage && !usage.some(library => library.id === id) ? null : id);
          setActivity({ connections: result.data.connections, proposals, usage });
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
        setActivity(value => value && { ...value, usage: undefined, connections: value.connections.filter(row => row.id !== item.id) });
        setDisconnected(item.name);
        setAttempt(n => n + 1);
        heading.current?.focus();
      }
    } catch { if (mounted.current) setActionError(true); }
    finally { revokeLock.current = false; if (mounted.current) setRevoking(''); }
  }

  const libraries = activity?.usage ?? [];
  const selected = chosenLibraryId !== undefined
    ? libraries.find(library => library.id === chosenLibraryId)
    : libraries.length === 1 ? libraries[0] : undefined;
  const chooseDestination = libraries.length > 1 || (libraries.length === 1 && !selected);
  const multipleTeams = libraries.filter(library => library.kind === 'team').length > 1;
  const multiplePersonal = libraries.filter(library => library.kind === 'personal').length > 1;
  const hasDefaultChartLibrary = libraries.filter(library => library.kind === 'personal' && library.can_import_score === true).length === 1;

  function libraryName(library: UsageTarget) {
    if (library.name) return library.name;
    if (library.kind === 'team') return zh ? '未命名團隊' : 'Unnamed team';
    return zh ? '個人歌曲庫' : 'Personal library';
  }

  function hasDuplicateName(library: UsageTarget) {
    return libraries.some(other => other.id !== library.id && other.kind === library.kind && other.name === library.name);
  }

  const destinationId = selected && hasDuplicateName(selected) ? (zh ? `（曲庫 ID ${selected.id}）` : ` (library ID ${selected.id})`) : '';
  const destination = selected?.kind === 'team'
    ? (zh ? `『${libraryName(selected)}』團隊曲庫` : `the team library ‘${libraryName(selected)}’`) + destinationId
    : selected && multiplePersonal
      ? (zh ? `『${libraryName(selected)}』個人曲庫` : `my personal library ‘${libraryName(selected)}’`) + destinationId
      : (zh ? '我的個人曲庫' : 'my personal library');

  return <>
    {readFailed && <div className="ai-hub-error" role="alert"><p>{zh ? '無法讀取 AI 連線與草稿。請確認網路後重試。' : 'Could not load your connections and drafts. Check your connection and try again.'}</p>
      <button type="button" onClick={() => setAttempt(n => n + 1)}>{zh ? '重新讀取' : 'Reload'}</button></div>}
    {!activity && !readFailed && <p role="status">{zh ? '正在讀取帳號資料…' : 'Loading your account…'}</p>}
    <section className="ai-usage" aria-labelledby="ai-usage-title">
      <h2 id="ai-usage-title">{zh ? '在 AI 裡可以這樣問' : 'What to Ask Your AI'}</h2>
      <ul className="ai-usage-list">
        <li><h3>{zh ? '查詢專案與歌單' : 'Look Up Projects and Setlists'}</h3>
          <p>{zh ? '「請把我能查看的專案與歌單，按我的個人歌曲庫和各個團隊歌曲庫分開列出。」' : '“Which setlists can I see? List them and my projects by personal library and by team.”'}</p></li>
      </ul>
      {chooseDestination && <div className="ai-usage-destination">
        <label htmlFor="ai-example-library">{zh ? '選擇範例曲庫' : 'Library for Examples'}</label>
        <select id="ai-example-library" name="example-library" autoComplete="off" value={selected?.id ?? ''}
          onChange={event => setChosenLibraryId(event.target.value)} aria-describedby={multipleTeams ? 'ai-team-destination-note' : undefined}>
          <option value="" disabled>{zh ? '選擇曲庫…' : 'Choose a library…'}</option>
          {libraries.map(library => <option key={library.id} value={library.id}>
            {library.kind === 'personal' ? (zh ? '個人｜' : 'Personal • ') : (zh ? '團隊｜' : 'Team • ')}{libraryName(library)}{hasDuplicateName(library) && ` (${library.id})`}
          </option>)}
        </select>
      </div>}
      {multipleTeams && <p className="ai-usage-note" id="ai-team-destination-note">{zh ? '有多個團隊時，請在指令中指定完整團隊名稱。同名時也加上曲庫 ID。' : 'With multiple teams, specify the exact team name. If names match, include the library ID.'}</p>}
      {selected && <ul className="ai-usage-list">
        {selected.can_create_project === true && <li><h3>{zh ? '管理專案' : 'Manage Projects'}</h3>
          <p>{zh ? `「在${destination}建立『聖誕排練』專案。」` : `“Create a Christmas Rehearsal project in ${destination}.”`}</p></li>}
        {selected.can_create_setlist === true && <li><h3>{zh ? '編排歌單' : 'Arrange Setlists'}</h3>
          <p>{zh ? `「在${destination}的排練歌單裡，〈恩典〉第二次出現時改用 G 調、96 BPM。」` : `“In the rehearsal setlist in ${destination}, set the second appearance of Grace to G and 96 BPM.”`}</p></li>}
        {selected.can_import_score === true && <li><h3>{zh ? '把譜存進歌曲庫' : 'Save a Chart to a Library'}</h3>
          <p>{zh ? `「把這張歌譜照片轉成可編輯的和弦譜草稿，存到${destination}。」` : `“Turn this photo into an editable chord chart for ${destination}.”`}</p>
          <p className="ai-usage-note">{zh ? '把照片、PDF 或錄音交給能讀取它的 AI，也可使用它能分析的 YouTube 片段。' : 'Give your AI a photo, PDF, recording, or YouTube excerpt it can read or listen to.'}</p>
          <p className="ai-usage-note">{hasDefaultChartLibrary
            ? (zh ? '未指定歌曲庫時，草稿會送到你唯一可匯入的個人歌曲庫。' : 'If you omit the destination, the draft goes to your only personal library that accepts imports.')
            : (zh ? '請在指令中指定要匯入的歌曲庫。' : 'Name the library you want to import into.')}</p></li>}
      </ul>}
      {libraries.length > 0 && <p className="ai-usage-note">{zh ? '連線時勾選需要的權限。打開 AI 給你的連結，在 ChordMaster 核對曲庫與變更，確認後儲存。' : 'Allow the permissions you need when you connect. Open the link from your AI, check the destination, then review and confirm the changes in ChordMaster.'}</p>}
    </section>
    {activity && <>
      <section aria-labelledby="ai-requests">
        <h2 id="ai-requests">{zh ? '草稿與變更' : 'Drafts and changes'}</h2>
        {activity.proposals.length ? <ul>{activity.proposals.map(item => <li key={item.id}>
          <Link className="ai-hub-row" to={`/ai/review/${encodeURIComponent(item.id)}`}>
            {['import_score', 'edit_score', 'import_batch'].includes(item.kind) ? <Music2 aria-hidden /> : <ListMusic aria-hidden />}
            <span><strong>{item.title}</strong><small>{item.kind === 'edit_score' ? (zh ? '原譜修訂' : 'Chart edits') :
              item.kind === 'import_batch' ? (zh ? '批次匯入' : 'Batch import') : item.kind === 'import_score' ? (zh ? '轉譜草稿' : 'Chart draft') :
              item.kind === 'create_project' ? (zh ? '建立專案' : 'New project') : item.kind === 'edit_project' ? (zh ? '專案變更' : 'Project changes') :
              item.kind === 'create_setlist' ? (zh ? '建立歌單' : 'New setlist') : (zh ? '歌單變更' : 'Setlist changes')}</small></span>
            <span className="ai-hub-status">{statusNames[language][item.status]}</span><ArrowRight aria-hidden />
          </Link>
        </li>)}</ul> : <p>{zh ? '目前沒有草稿或變更。' : 'No drafts or changes yet.'}</p>}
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
      <p>{zh ? '在你常用的 AI 裡查歌單、看演出調和 BPM。有曲庫管理權限時，也能請 AI 準備草稿。' :
        'Look up setlists, performance keys and tempos in your AI. If you manage a library, you can also ask it to prepare changes for review.'}</p>
      {endpoint ? <div className="ai-hub-field"><label htmlFor="ai-mcp-url">{zh ? '連線網址' : 'Connection URL'}</label>
        <div><input ref={field} id="ai-mcp-url" name="endpoint" type="url" autoComplete="off" readOnly value={endpoint} dir="ltr" spellCheck={false} />
          <button type="button" onClick={() => void copy()}>{feedback === 'copied' ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}{zh ? '複製' : 'Copy'}</button></div>
      </div> : <p className="ai-hub-note">{zh ? '這個站點尚未設定公開連線網址。' : 'This site has not set a public connection URL yet.'}</p>}
      <span className="ai-hub-feedback" role="status">{feedback === 'copied' ? (zh ? '已複製連線網址。' : 'Connection URL copied.') :
        feedback === 'selected' ? (zh ? '已選取網址，請複製後貼到你的 AI。' : 'URL selected. Copy it and paste it in your AI assistant.') :
        feedback === 'signInFailed' ? (zh ? '無法開始登入，請重試。' : 'Could not start sign-in. Please try again.') : ''}</span>
      {endpoint && <AiSetupGuide zh={zh} />}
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
