import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Check, ListMusic } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useAiLanguage } from '../hooks/useAiLanguage';
import { useThemeMode } from '../hooks/useThemeMode';
import { signInWithGoogleRedirect, useSupabaseAuth } from '../lib/auth';
import { cancelAiProposal, confirmAiProposal, getAiProposal, reviseAiScore, type AiProposal, type AiResourcePreview, type AiSetlistProposal } from '../lib/aiProposals';
import { BarChanges, BatchCharts, FieldChanges } from '../components/AiChartChanges';
import { AiScoreReview } from '../components/AiScoreReview';
import { AiAccountControls, AiWorkspaceLink } from '../components/AiAccountControls';
import { AppDialogProvider, useAppDialog } from '../components/ui/AppDialogProvider';
import { isAiReviewGateway } from '../lib/aiNavigation';
import type { AppLanguage, Song } from '../types';
import './AiReviewPage.css';

function Shell({ zh, switchLanguage, children }: { zh: boolean; switchLanguage: () => void; children: ReactNode }) {
  return <AppDialogProvider><main className="ai-review" lang={zh ? 'zh-Hant' : 'en'}>
    <div className="ai-review-wrap">
      <a className="ai-review-skip" href="#ai-review-content">{zh ? '跳到提案' : 'Skip to proposal'}</a>
      <nav aria-label={zh ? '導覽' : 'Navigation'}><Link to="/ai"><ArrowLeft size={16} aria-hidden />{zh ? '我的 AI' : 'My AI'}</Link><div className="ai-review-nav-actions"><button type="button" lang={zh ? 'en' : 'zh-Hant'} onClick={switchLanguage}>{zh ? 'English' : '繁體中文'}</button><AiWorkspaceLink translate="no">ChordMaster</AiWorkspaceLink></div></nav>
      <article id="ai-review-content" tabIndex={-1}>{children}</article>
    </div>
  </main></AppDialogProvider>;
}

function ChangedValue({ from, to, zh }: { from?: string | number; to: string | number; zh: boolean }) {
  if (from === undefined || from === to) return <>{to}</>;
  return <><span className="sr-only">{zh ? '原本 ' : 'From '}</span><s>{from}</s><span aria-hidden> → </span>
    <span className="sr-only">{zh ? '改為 ' : ' to '}</span><strong className="ai-review-change">{to}</strong></>;
}

function ResourceChanges({ preview, zh }: { preview: AiResourcePreview; zh: boolean }) {
  const archiveLabel = (value: boolean) => value ? (zh ? '已歸檔' : 'Archived') : (zh ? '使用中' : 'Active');
  return <dl className="ai-review-properties">
    {preview.library_name && !preview.library_id && <><dt>{zh ? '歌曲庫' : 'Library'}</dt><dd>{preview.library_name}</dd></>}
    {preview.before_name != null && preview.before_name !== preview.name && <><dt>{zh ? '名稱' : 'Name'}</dt>
      <dd><ChangedValue from={preview.before_name} to={preview.name} zh={zh} /></dd></>}
    {preview.archived !== undefined && preview.before_archived !== preview.archived && <><dt>{zh ? '狀態' : 'Status'}</dt>
      <dd><ChangedValue from={preview.before_archived == null ? undefined : archiveLabel(preview.before_archived)} to={archiveLabel(preview.archived)} zh={zh} /></dd></>}
  </dl>;
}

function SetlistChanges({ proposal, zh }: { proposal: AiSetlistProposal; zh: boolean }) {
  const { before, after, project, before_project } = proposal.preview;
  const original = new Map(before.map((entry, index) => [entry.entry_id, { ...entry, position: index + 1 }]));
  const kept = new Set(after.map(entry => entry.entry_id));
  const removed = before.filter(entry => !kept.has(entry.entry_id));
  const unset = zh ? '未標' : 'Unset';
  const ungrouped = zh ? '未分類' : 'Ungrouped';
  return <><ResourceChanges preview={proposal.preview} zh={zh} />
    {proposal.preview.copied_from && <p>{zh ? '複製自' : 'Copied from'}　<strong>{proposal.preview.copied_from}</strong></p>}
    {project !== undefined && <p>{zh ? '所屬專案' : 'Project'}　<ChangedValue zh={zh}
      from={proposal.kind === 'create_setlist' ? undefined : before_project ?? ungrouped} to={project ?? ungrouped} /></p>}
    <section><h2><ListMusic size={19} aria-hidden />{zh ? '套用後的曲序' : 'Proposed running order'}</h2>
    {after.length ? <table className="ai-review-setlist">
      <caption className="sr-only">{zh ? '對照曲序、演出調與速度' : 'Compare positions, keys and tempos'}</caption>
      <thead><tr><th scope="col">{zh ? '曲序' : 'Position'}</th><th scope="col">{zh ? '歌曲' : 'Song'}</th>
        <th scope="col">{zh ? '演出調' : 'Key'}</th><th scope="col">BPM</th></tr></thead>
      <tbody>{after.map((entry, index) => {
        const prior = original.get(entry.entry_id);
        return <tr key={entry.entry_id}>
          <td><ChangedValue zh={zh} from={prior?.position} to={index + 1} /></td>
          <th scope="row">{entry.title}{!prior && <small>{zh ? '新增' : 'Added'}</small>}</th>
          <td><ChangedValue zh={zh} from={prior && (prior.key ?? unset)} to={entry.key ?? unset} /></td>
          <td><ChangedValue zh={zh} from={prior && (prior.bpm ?? unset)} to={entry.bpm ?? unset} /></td>
        </tr>;
      })}</tbody>
    </table> : <p>{zh ? '歌單中沒有歌曲。' : 'This setlist has no songs.'}</p>}
    {after.map((entry, i) => entry.performance && <section key={entry.entry_id} className="ai-review-edit">
      <h2>{i+1}. {entry.title} · {zh ? '本次演出' : 'This performance'}</h2>
      <FieldChanges {...entry.performance} zh={zh} />
      <BarChanges details={entry.performance.details} zh={zh} />
    </section>)}
    {removed.length > 0 && <section><h2>{zh ? '移出歌單' : 'Removed from setlist'}</h2><ul>
      {removed.map(entry => <li key={entry.entry_id}>{original.get(entry.entry_id)?.position}. {entry.title}</li>)}</ul></section>}
  </section></>;
}

function getErrorText(error: unknown, zh: boolean) {
  const message = typeof error === 'object' && error !== null && 'message' in error ? String(error.message) : '';
  if (/conflict|stale|changed|no longer match/i.test(message)) return zh ? '內容已變更。請重新載入核對；若歌單已被其他人調整，請回到 AI 對話重新產生提案。' : 'The content changed. Reload to review it. If the setlist was edited elsewhere, ask your AI for a new proposal.';
  if (/expir/i.test(message)) return zh ? '這份提案已到期。請回到 AI 對話重新產生。' : 'This proposal expired. Ask your AI for a new one.';
  if (/denied|forbidden|not found|permission|unauthori|unavailable/i.test(message)) return zh ? '無法存取這份提案。請確認登入帳號，以及你在這份歌單或曲庫的權限。' : 'This proposal is unavailable. Check your account and your access to the setlist or library.';
  if (/invalid|limit|score|unsupported|missing|required|too long/i.test(message)) return zh ? '無法儲存這份草稿。請核對歌名、段落、和弦與拍號是否完整並符合掃譜格式。' : 'Could not save this draft. Check the title, sections, chords and meter against the import format.';
  return zh ? '無法完成要求。請檢查連線，重新載入後再試。' : 'Could not complete the request. Check your connection, then reload and try again.';
}

function ProposalReview({ id, language }: { id: string; language: AppLanguage }) {
  const appDialog = useAppDialog();
  const zh = language === 'zh';
  const [proposal, setProposal] = useState<AiProposal | null>(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<number[]>([]);
  const selectionInitialized = useRef(false);
  const [revision, setRevision] = useState(0);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [expired, setExpired] = useState(false);
  const [saved, setSaved] = useState(false);
  const running = useRef(false);
  const mounted = useRef(true);

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    let current = true;
    getAiProposal(id).then(value => {
      if (!value) throw new Error('Not found');
      if (!current) return;
      if (value.status === 'pending' && value.kind === 'import_batch' && !selectionInitialized.current) {
        selectionInitialized.current = true;
        setSelected(value.preview.items.flatMap((item, i) => item.batch_duplicate || item.duplicates.length ? [] : [i]));
      }
      setProposal(value);
    }).catch(reason => { if (current) setError(getErrorText(reason, zh)); });
    return () => { current = false; };
  }, [id, revision, zh]);
  const expires = proposal?.expires_at;
  useEffect(() => {
    if (!expires) return;
    const time = new Date(expires).getTime() - Date.now();
    setExpired(time <= 0);
    if (time <= 0 || !Number.isFinite(time)) return;
    const timer = window.setTimeout(() => setExpired(true), time);
    return () => clearTimeout(timer);
  }, [expires]);

  const reload = () => {
    if (running.current) return;
    setProposal(null); setError(''); setEditing(false); setSaved(false);
    setRevision(value => value + 1);
  };

  async function act(action: 'confirm' | 'cancel' | 'revise', score?: Song) {
    if (!proposal || running.current || proposal.status !== 'pending' || expired) return;
    running.current = true;
    setBusy(true); setError('');
    try {
      let result: AiProposal;
      if (action === 'confirm') result = await confirmAiProposal(proposal, selected);
      else if (action === 'cancel') result = await cancelAiProposal(id);
      else if (proposal.kind === 'import_score' && score) result = await reviseAiScore(id, score, proposal.preview.score);
      else return;
      if (mounted.current) { setProposal(result); setEditing(false); setSaved(action === 'revise'); }
    } catch (reason) {
      if (mounted.current) setError(getErrorText(reason, zh));
    } finally {
      if (mounted.current) { setBusy(false); running.current = false; }
    }
  }

  const errorBlock = error && <div role="alert" className="ai-review-error"><p>{error}</p>
    <button type="button" className="ai-review-secondary" onClick={reload} disabled={busy}>{zh ? '重新載入' : 'Reload'}</button></div>;
  if (!proposal) return <><h1>{zh ? '核對 AI 提案' : 'Review AI proposal'}</h1>
    {errorBlock || <p role="status">{zh ? '正在載入提案…' : 'Loading proposal…'}</p>}</>;
  const status = proposal.status === 'pending' && expired ? 'expired' : proposal.status;
  const pending = status === 'pending', isScore = proposal.kind === 'import_score', isNew = proposal.kind === 'create_setlist';
  const isProject = proposal.kind === 'create_project' || proposal.kind === 'edit_project';
  const receipt = proposal.status === 'confirmed' && proposal.receipt && proposal.receipt.resource_type !== 'song' ? proposal.receipt : null;
  const destination = new URLSearchParams();
  if (receipt) {
    destination.set(receipt.resource_type, receipt.resource_id);
    if (receipt.library_id) destination.set('team', receipt.library_id);
  }
  const active = proposal.status === 'pending' && !expired ? proposal : null;
  const teamImport = active?.kind === 'import_score' && active.preview.library_kind === 'team';
  const target = active?.preview;
  const namedTeam = target?.library_kind === 'team' && target.library_id ? target.library_name : undefined;
  const isBatch = proposal.kind === 'import_batch', isEdit = proposal.kind === 'edit_score';
  const actionLabel = isBatch ? (zh ? '新增選取的 ' + selected.length + ' 首' : 'Import ' + selected.length + ' selected') :
    isEdit ? (zh ? '套用原譜修訂' : 'Apply chart edits') : isProject ? (proposal.kind === 'create_project' ? (zh ? '建立專案' : 'Create project') : (zh ? '套用專案變更' : 'Apply project changes')) : teamImport ? (zh ? '新增至團隊曲庫' : 'Add to team library') : isScore ? (zh ? '新增至個人曲庫' : 'Add to personal library') : isNew ? (zh ? '建立歌單' : 'Create setlist') : (zh ? '套用歌單變更' : 'Apply setlist changes');
  return <>
    <header className="ai-review-title"><p>{isBatch ? (zh ? '批次匯入' : 'Batch import') :
      isEdit ? (zh ? '原譜修訂' : 'Chart edits') : isProject ? (zh ? '專案提案' : 'Project proposal') : isScore ? (zh ? '轉譜草稿' : 'Chart draft') : isNew ? (zh ? '新歌單' : 'New setlist') : (zh ? '歌單變更' : 'Setlist changes')}</p>
      <h1>{active?.kind === 'import_batch'
        ? (zh ? `核對 ${active.preview.items.length} 首歌譜` : `Review ${active.preview.items.length} charts`)
        : proposal.title}</h1></header>
    {target?.library_id && target.library_name && <div className="ai-review-target">
      <p>{target.library_kind === 'team' ? (zh ? '團隊歌曲庫' : 'Team library') : (zh ? '個人歌曲庫' : 'Personal library')}</p>
      <strong>{target.library_name}</strong>
      {namedTeam && <details><summary>{zh ? '查看曲庫識別碼' : 'Show library ID'}</summary><code dir="ltr">{target.library_id}</code></details>}
    </div>}
    {!pending && <p role="status" className="ai-review-status">{status === 'confirmed'
      ? (isBatch ? (zh ? '已新增 ' + (proposal.receipt?.song_ids?.length ?? 0) + ' 首。回到 AI 對話可接著加入歌單。' :
        'Imported ' + (proposal.receipt?.song_ids?.length ?? 0) + ' songs. Return to your AI to add them to a setlist.') :
        isEdit ? (zh ? '原譜已更新。' : 'Library chart updated.') : isProject ? (zh ? '專案已儲存。' : 'Project saved.') : isScore ? (zh ? '已新增至曲庫。' : 'Added to the library.') : (zh ? '歌單已儲存。' : 'Setlist saved.'))
      : status === 'cancelled' ? (zh ? '這份提案已捨棄。' : 'This proposal was discarded.') : (zh ? '這份提案已到期。請回到 AI 對話重新產生。' : 'This proposal expired. Ask your AI for a new one.')}</p>}
    {saved && pending && <p role="status" className="ai-review-status">{zh ? '草稿已更新。請核對修訂後的譜面。' : 'Draft updated. Check the revised chart below.'}</p>}
    {active && (active.kind === 'import_batch' ? <BatchCharts proposal={active} selected={selected} onSelect={setSelected} zh={zh} busy={busy} />
      : active.kind === 'edit_score' ? <section><h2>{zh ? '曲庫原譜變更' : 'Library chart changes'}</h2>
        <details><summary>{zh ? '查看原曲識別碼' : 'Show song ID'}</summary><code dir="ltr">{active.preview.song_id}</code></details>
        <BarChanges zh={zh} details={active.preview.details} /></section>
      : active.kind === 'import_score' ? <AiScoreReview proposal={active} language={language} editable={pending} busy={busy}
      editing={editing && pending} setEditing={value => { setEditing(value); setSaved(false); }} onSave={score => void act('revise', score)} />
      : active.kind === 'edit_setlist' || active.kind === 'create_setlist' ? <SetlistChanges proposal={active} zh={zh} /> : <ResourceChanges preview={active.preview} zh={zh} />)}
    {errorBlock}
    {busy && <p role="status">{zh ? '正在儲存…' : 'Saving…'}</p>}
    {pending && !editing && <footer>
      <p>{zh ? '有效至 ' : 'Available until '}<time dateTime={expires}>{new Intl.DateTimeFormat(zh ? 'zh-TW' : 'en',
        { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(expires))}</time></p>
      <div className="ai-review-action-row">
        <button type="button" className="ai-review-secondary" onClick={() => void (async () => {
          const confirmed = await appDialog.confirm({
            title: zh ? '捨棄提案' : 'Discard proposal',
            message: zh ? '確定捨棄這份提案？' : 'Discard this proposal?',
            confirmLabel: zh ? '捨棄提案' : 'Discard',
            cancelLabel: zh ? '取消' : 'Cancel',
            tone: 'danger',
          });
          if (confirmed) void act('cancel');
        })()} disabled={busy}>{zh ? '捨棄提案' : 'Discard proposal'}</button>
        <button type="button" className="ai-review-primary" onClick={() => void act('confirm')} disabled={busy || (isBatch && !selected.length)}><Check size={17} aria-hidden />
          <span>{actionLabel}{namedTeam && <> · {namedTeam}</>}</span></button>
      </div>
    </footer>}
    {!pending && <footer><AiWorkspaceLink className="ai-review-secondary" to={receipt ? '/?' + destination.toString() : '/'}>
      {receipt?.resource_type === 'project' ? (zh ? '開啟專案' : 'Open project') : receipt ? (zh ? '開啟歌單' : 'Open setlist') : (zh ? '返回工作區' : 'Back to workspace')}</AiWorkspaceLink></footer>}
  </>;
}

export default function AiReviewPage() {
  const { id } = useParams();
  const auth = useSupabaseAuth();
  useThemeMode();
  const { language, switchLanguage } = useAiLanguage();
  const zh = language === 'zh';
  const [loginError, setLoginError] = useState(''), [loggingIn, setLoggingIn] = useState(false);
  const signIn = async () => {
    if (loggingIn || !id) return;
    setLoggingIn(true); setLoginError('');
    try { await signInWithGoogleRedirect('/ai/review/' + encodeURIComponent(id)); }
    catch (error) { setLoginError(getErrorText(error, zh)); setLoggingIn(false); }
  };
  let content: ReactNode;
  const pageTitle = <h1>{zh ? '核對 AI 提案' : 'Review AI proposal'}</h1>;
  if (!id) content = <>{pageTitle}<p>{zh ? '連結不完整。請從 AI 對話或「我的 AI」開啟提案。' : 'This link is incomplete. Open a proposal from your AI or My AI.'}</p></>;
  else if (auth.status === 'loading') content = <>{pageTitle}<p role="status">{zh ? '正在確認帳號…' : 'Checking your account…'}</p></>;
  else if (auth.status === 'unconfigured' || auth.status === 'offline') content = <>{pageTitle}<p role="status">{auth.status === 'offline' ?
    (zh ? '裝置目前離線。連線後即可核對提案。' : 'You are offline. Reconnect to review this proposal.') :
    (zh ? '此版本尚未連接帳號服務。請從團隊提供的 ChordMaster 網站開啟。' : 'This version is not connected to accounts. Open the ChordMaster website provided by your team.')}</p>
    {auth.status === 'offline' && <button type="button" className="ai-review-secondary" onClick={auth.retry}>{zh ? '重試連線' : 'Retry connection'}</button>}</>;
  else if (!auth.user) content = <>{pageTitle}<p>{zh ? '請登入連接這個 AI 的 ChordMaster 帳號。' : 'Sign in with the ChordMaster account connected to this AI.'}</p>
    {loginError && <p role="alert">{loginError}</p>}
    <button type="button" className="ai-review-primary" onClick={() => void signIn()} disabled={loggingIn}>{zh ? '使用 Google 登入' : 'Sign in with Google'}</button></>;
  else content = <ProposalReview key={auth.user.id + ':' + id} id={id} language={language} />;
  return <Shell zh={zh} switchLanguage={switchLanguage}>
    {isAiReviewGateway && auth.user && <AiAccountControls key={auth.user.id} email={auth.user.email} zh={zh} signOut={auth.signOut} />}
    {content}
  </Shell>;
}
