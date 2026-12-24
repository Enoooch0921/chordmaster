import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { AlertTriangle, ArrowRightLeft, Check, ChevronDown, ChevronLeft, ChevronRight, KeyRound, PenLine, Trash2 } from 'lucide-react';
import './TeamManagementDialog.css';
import './TeamOwnerSettings.css';
import type { AppLanguage, TeamMember } from '../types';
import { isRevisionConflictCode } from '../lib/workspaceSaveError';
import type { TeamDeletionPreview, TeamTestingAccess } from '../lib/teamOwnership';

type Action = 'rename' | 'transfer' | 'delete' | 'access';
type AccessConfirmation =
  | { kind: 'revoke'; userId: string; grantedAt: string }
  | { kind: 'promote' | 'adminPrivacy'; userId: string; grantedAt: string; hidden: boolean }
  | { kind: 'visibility'; userId: string; grantedAt: string; enabled: boolean };
type Props = {
  language: AppLanguage; teamName: string; members: TeamMember[];
  rename: (previous: string, name: string) => Promise<void>;
  transfer: (userId: string) => Promise<void>;
  previewDeletion: () => Promise<TeamDeletionPreview>;
  remove: (name: string, revision: string) => Promise<void>;
  loadAccess: () => Promise<TeamTestingAccess[]>;
  revokeAccess: (userId: string) => Promise<void>;
  promoteTester?: (userId: string, grantedAt: string, hiddenInDirectory?: boolean) => Promise<void>;
  setAdminDirectoryPrivacy?: (userId: string, hidden: boolean, grantedAt: string) => Promise<void>;
  setObserverVisibility?: (userId: string, enabled: boolean, grantedAt: string) => Promise<void>;
  onBusyChange: (busy: boolean) => void;
};
const initial = (text: string) => Array.from(text.trim())[0]?.toUpperCase() ?? '?';

const deletionReasons: Record<string, [string, string]> = {
  test_workspace: ['這是使用中的開發測試區，請先解除測試區連結。', 'Unlink this active test workspace first.'],
  external_setlist: ['其他曲庫的歌單仍引用此團隊的歌曲，請先處理這些引用。', 'Setlists in another library still use songs from this team.'],
  external_bundle: ['其他曲庫的分享組合仍引用此團隊的歌曲。', 'A shared bundle in another library still uses team songs.'],
  external_import: ['其他曲庫的匯入項目仍直接使用這個團隊的原譜。', 'An import in another library still uses the original team score.'],
  external_project: ['其他曲庫的歌單仍連結到此團隊的專案。', 'A setlist in another library still links to a team project.'],
  external_reference: ['其他曲庫仍有相關資料，請先解除連結。', 'Another library still has linked data. Remove those links first.'],
};

export default function TeamOwnerSettings(props: Props) {
  const zh = props.language === 'zh';
  const id = useId();
  const [action, setAction] = useState<Action | null>(null);
  const [name, setName] = useState('');
  const [original, setOriginal] = useState('');
  const [person, setPerson] = useState('');
  const [confirmTransfer, setConfirmTransfer] = useState(false);
  const [access, setAccess] = useState<TeamTestingAccess[]>([]);
  const [accessConfirmation, setAccessConfirmation] = useState<AccessConfirmation | null>(null);
  const confirmationTrigger = useRef<HTMLElement | null>(null);
  const refocusPrivacyControl = useRef(false);
  const cancelConfirmation = useRef<HTMLButtonElement>(null);
  const successMessage = useRef<HTMLParagraphElement>(null);
  const [justPromoted, setJustPromoted] = useState('');
  const confirmDirectoryChange = accessConfirmation?.kind === 'promote' || accessConfirmation?.kind === 'adminPrivacy';
  const [preview, setPreview] = useState<TeamDeletionPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const generation = useRef(0);
  const locked = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const lastAction = useRef<Action | null>(null);
  const labels = zh
    ? { rename: '更改團隊名稱', transfer: '轉讓團隊所有權', delete: '刪除團隊', access: '特殊存取紀錄' }
    : { rename: 'Rename team', transfer: 'Transfer ownership', delete: 'Delete team', access: 'Special access records' };
  const icons: Record<Action, [typeof PenLine, string | undefined]> = {
    rename: [PenLine, undefined], transfer: [ArrowRightLeft, 'amber'], access: [KeyRound, 'emerald'], delete: [Trash2, 'danger'],
  };
  const privacyLabel = zh ? '在其他成員的團隊名單中隱藏' : 'Hide from other members’ team directories';
  const privacyDetails = zh
    ? '團隊擁有者仍可查看及移除這位總管理員。系統會保留其操作紀錄。'
    : 'The owner can still see and remove this administrator. Their actions remain in the audit history.';
  const candidates = props.members.filter(member => member.role === 'admin');
  const chosen = candidates.find(member => member.userId === person);
  // The overview remounts on return, so focus its entry by key rather than by a stale element.
  useEffect(() => {
    if (action) back.current?.focus();
    else if (lastAction.current) root.current?.querySelector<HTMLElement>(`[data-owner-action="${lastAction.current}"]`)?.focus();
  }, [action]);
  useEffect(() => () => { generation.current++; }, []);
  useEffect(() => { if (confirmDirectoryChange) cancelConfirmation.current?.focus(); }, [confirmDirectoryChange, accessConfirmation?.userId]);
  useEffect(() => { if (justPromoted) successMessage.current?.focus(); }, [justPromoted]);

  useEffect(() => {
    if (!busy && refocusPrivacyControl.current) {
      refocusPrivacyControl.current = false;
      confirmationTrigger.current?.focus();
    }
  }, [busy]);

  const readableError = (cause: unknown) => {
    const code = typeof cause === 'object' && cause ? (cause as { code?: string }).code : undefined;
    if (isRevisionConflictCode(code) && accessConfirmation?.kind === 'adminPrivacy') return zh ? '這位成員的存取紀錄已變更，請重新讀取最新紀錄。' : 'This member’s access changed. Reload the current record.';
    if (isRevisionConflictCode(code) && action === 'access') return zh ? '這筆測試身分已變更，請重新讀取最新紀錄。' : 'This tester designation changed. Reload the current access record.';
    if (isRevisionConflictCode(code)) return zh ? '團隊資料剛有變動。請返回並重新開啟，確認最新資料。' : 'The team changed. Go back and reopen to review the latest information.';
    if (code === '42501') return zh ? '目前帳號沒有執行這項操作的權限。' : 'Your account cannot perform this action.';
    if (code === '22023' && action === 'access') return zh ? '請重新讀取這筆存取紀錄後再試。' : 'Reload this access record and try again.';
    if (code === '22023' && action === 'transfer') return zh ? '請選擇一位現任總管理員。' : 'Choose a current team administrator.';
    if (code === '22023') return zh ? '請確認輸入的團隊名稱。' : 'Check the team name and try again.';
    if (code === 'P0001') return zh ? '團隊仍有關聯資料，請重新讀取後檢查。' : 'The team still has linked data. Reload to see the details.';
    if (cause instanceof Error) return cause.message;
    return zh ? '未能完成操作，請重新載入後再試。' : 'Could not complete the action. Reload and try again.';
  };
  const open = async (next: Action) => {
    const current = ++generation.current;
    setAction(next); setError(''); setSuccess(''); setPerson(''); setAccessConfirmation(null); setJustPromoted(''); setConfirmTransfer(false);
    setOriginal(props.teamName); setName(next === 'rename' ? props.teamName : '');
    setPreview(null); setAccess([]); setLoading(next === 'delete' || next === 'access');
    try {
      if (next === 'delete') { const data = await props.previewDeletion(); if (current === generation.current) setPreview(data); }
      if (next === 'access') { const rows = await props.loadAccess(); if (current === generation.current) setAccess(rows); }
    } catch (e) { if (current === generation.current) setError(readableError(e)); }
    finally { if (current === generation.current) setLoading(false); }
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (locked.current || loading) return;
    if (action === 'transfer' && !confirmTransfer) { if (chosen) setConfirmTransfer(true); return; }
    locked.current = true; setBusy(true); props.onBusyChange(true); setError('');
    try {
      if (action === 'rename' && name.trim() && name.trim() !== original) {
        await props.rename(original, name.trim());
        setSuccess(zh ? '已更新團隊名稱。' : 'Team name updated.'); setAction(null);
      } else if (action === 'transfer' && chosen) await props.transfer(chosen.userId);
      else if (action === 'delete' && preview && name === preview.name && !preview.blockers.length) await props.remove(name, preview.revision);
      else if (action === 'access' && accessConfirmation) {
        const {userId, grantedAt} = accessConfirmation;
        const row = access.find(record => record.userId === userId && record.grantedAt === grantedAt);
        if (!row || (accessConfirmation.kind !== 'adminPrivacy' && !row.canRead)) return;
        switch (accessConfirmation.kind) {
          case 'promote': {
            if (!props.promoteTester) return;
            if (accessConfirmation.hidden) await props.promoteTester(userId, grantedAt, true);
            else await props.promoteTester(userId, grantedAt);
            setAccess(rows => rows.map(record => record.userId === userId ? {...record, canRead: false, canViewManagementDirectory: false} : record));
            setAccessConfirmation(null);
            setSuccess(zh ? `已任命「${row.name || row.email}」為總管理員。` : `${row.name || row.email} is now a team administrator.`);
            setJustPromoted(userId);
            try {
              setAccess(await props.loadAccess());
            } catch {
              setError(zh ? '任命已完成。請重新讀取特殊存取紀錄。' : 'The appointment was saved. Reload the special access records.');
            }
            break;
          }
          case 'adminPrivacy': {
            if (!props.setAdminDirectoryPrivacy || !row.canSetDirectoryPrivacy) return;
            const {hidden} = accessConfirmation;
            await props.setAdminDirectoryPrivacy(userId, hidden, grantedAt);
            refocusPrivacyControl.current = true;
            setAccess(rows => rows.map(record => record.userId === userId ? {...record, hiddenInDirectory:hidden} : record));
            setAccessConfirmation(null);
            setSuccess(hidden
              ? (zh ? `已從其他成員的團隊名單隱藏「${row.name || row.email}」。` : `${row.name || row.email} is hidden from other members’ directories.`)
              : (zh ? `已在團隊名單恢復顯示「${row.name || row.email}」。` : `${row.name || row.email} is visible in the team directory again.`));
            break;
          }
          case 'visibility': {
            if (!props.setObserverVisibility) return;
            const {enabled} = accessConfirmation;
            await props.setObserverVisibility(userId, enabled, grantedAt);
            setAccess(rows => rows.map(record => record.userId === userId ? {...record, canViewManagementDirectory: enabled} : record));
            setAccessConfirmation(null);
            setSuccess(zh ? '已更新管理資料的可見範圍。' : 'Management directory access updated.');
            break;
          }
          case 'revoke':
            await props.revokeAccess(userId);
            setAccess(rows => rows.map(record => record.userId === userId ? {...record, canRead: false, canViewManagementDirectory: false} : record));
            setAccessConfirmation(null);
            setSuccess(zh ? '已撤銷正式團隊的讀取權。' : 'Team read access revoked.');
            break;
        }
      }
    } catch (e) { setError(readableError(e)); }
    finally { locked.current = false; setBusy(false); props.onBusyChange(false); }
  };
  const entry = (key: Action, index: number) => {
    const [Icon, tone] = icons[key];
    return <li key={key} style={{ '--i': index } as CSSProperties}>
      <button type="button" data-owner-action={key} data-tone={tone} className="os-entry"
        onClick={() => { lastAction.current = key; void open(key); }}>
        <span className="os-icon" data-tone={tone} aria-hidden="true"><Icon size={17}/></span>
        <span className="os-entry-text"><span className="os-entry-title">{labels[key]}</span></span>
        <ChevronRight size={16} aria-hidden="true"/>
      </button>
    </li>;
  };
  const head = (key: Action) => {
    const [Icon, tone] = icons[key];
    return <div className="os-head">
      <span className="os-icon" data-tone={tone} aria-hidden="true"><Icon size={17}/></span>
      <h3>{labels[key]}</h3>
    </div>;
  };
  const avatar = (text: string) => <span className="tm-avatar" aria-hidden="true">{initial(text)}</span>;

  return <div ref={root} className="os-root">
    {success && <p ref={successMessage} tabIndex={-1} role="status" className="os-success tm-notice"><Check size={15} aria-hidden="true"/>{success}</p>}
    {!action ? <div key="overview" className="tm-panel os-root" data-direction="back">
      <ul className="os-card">{(['rename', 'transfer', 'access'] as Action[]).map(entry)}</ul>
      <ul className="os-card" data-tone="danger">{entry('delete', 3)}</ul>
    </div> : <form key={action} onSubmit={submit} className="tm-panel os-form" data-direction="forward">
      <button ref={back} type="button" className="os-back" disabled={busy} aria-label={zh ? '返回擁有者設定' : 'Back to owner settings'}
        onClick={() => { generation.current++; setAction(null); setError(''); setSuccess(''); }}><ChevronLeft size={16} aria-hidden="true"/>{zh ? '擁有者設定' : 'Owner settings'}</button>
      {head(action)}
      {loading && <div className="flex flex-col gap-2"><span role="status" className="sr-only">{zh ? '讀取中…' : 'Loading…'}</span>
        <div className="os-skeleton"/><div className="os-skeleton" style={{ opacity: .6 }}/></div>}

      {action === 'rename' && <>
        <div className="os-field"><label htmlFor={id}>{zh ? '團隊名稱' : 'Team name'}</label>
          <div className="os-input"><input id={id} maxLength={100} value={name} onChange={e => setName(e.target.value)} disabled={busy}/></div></div>
        <div className="os-actions"><button className="os-btn" data-tone="primary" disabled={busy || !name.trim() || name.trim() === original}>{zh ? '儲存名稱' : 'Save name'}</button></div>
      </>}

      {action === 'transfer' && <>
        <div className="os-field"><label htmlFor={id}>{zh ? '新的擁有者' : 'New owner'}</label>
          <div className="os-input"><select id={id} value={person} disabled={busy || candidates.length === 0} onChange={e => { setPerson(e.target.value); setConfirmTransfer(false); }}>
            <option value="">{zh ? '選擇一位總管理員' : 'Choose a team administrator'}</option>
            {candidates.map(m => <option key={m.userId} value={m.userId}>{m.name || m.email}{m.name && m.email ? ' · ' + m.email : ''}</option>)}
          </select><ChevronDown size={16} aria-hidden="true"/></div>
          {candidates.length === 0 && <p className="os-hint">{zh ? '請先在成員名單任命一位總管理員。' : 'Appoint a team administrator in the member directory first.'}</p>}
        </div>
        {confirmTransfer && chosen && <div className="os-confirm" data-tone="danger">
          <div className="os-person">{avatar(chosen.name || chosen.email)}
            <p role="status" className="m-0">{zh ? `交接後，${chosen.name || chosen.email} 將成為「${props.teamName}」的擁有者，你會成為一般成員。` : `${chosen.name || chosen.email} will own ${props.teamName}. You will become a regular member.`}</p></div>
        </div>}
        <div className="os-actions">
          {confirmTransfer && <button type="button" className="os-btn" disabled={busy} onClick={() => setConfirmTransfer(false)}>{zh ? '取消' : 'Cancel'}</button>}
          <button disabled={!chosen || busy} className="os-btn" data-tone={confirmTransfer ? 'danger' : 'primary'}>{confirmTransfer ? (zh ? '確認轉讓所有權' : 'Confirm transfer') : (zh ? '檢查交接資料' : 'Review transfer')}</button>
        </div>
      </>}

      {action === 'delete' && preview && <>
        <div className="os-stats" aria-hidden="true">
          {([[preview.songCount, zh ? '首歌曲' : 'songs'], [preview.projectCount, zh ? '個專案' : 'projects'], [preview.setlistCount, zh ? '份歌單' : 'setlists']] as const)
            .map(([count, unit], index) => <div key={unit} className="os-stat" style={{ '--i': index } as CSSProperties}><strong>{count}</strong><span>{unit}</span></div>)}
        </div>
        <p className="sr-only">{zh ? `「${preview.name}」有 ${preview.songCount} 首歌曲、${preview.projectCount} 個專案和 ${preview.setlistCount} 份歌單。`
          : `${preview.name} has ${preview.songCount} songs, ${preview.projectCount} projects and ${preview.setlistCount} setlists.`}</p>
        <p className="os-hint">{zh ? '分享連結會一併失效。' : 'Shared links will stop working.'}</p>
        {preview.blockers.length ? <ul className="os-blockers">{preview.blockers.map(reason => <li key={reason}><AlertTriangle size={14} aria-hidden="true"/>{(deletionReasons[reason] ?? deletionReasons.external_reference)[zh ? 0 : 1]}</li>)}</ul> : <>
          <div className="os-field"><label htmlFor={id}>{zh ? `輸入「${preview.name}」以確認刪除` : `Type “${preview.name}” to confirm`}</label>
            <div className="os-input" data-tone="danger"><input id={id} autoComplete="off" placeholder={preview.name} value={name} disabled={busy} onChange={e => setName(e.target.value)}/></div></div>
          <div className="os-actions"><button disabled={busy || name !== preview.name} className="os-btn" data-tone="danger"><Trash2 size={14} aria-hidden="true"/>{zh ? '確認刪除團隊' : 'Confirm team deletion'}</button></div>
        </>}
      </>}

      {action === 'access' && !loading && !error && <>
        {!access.length && <p className="os-hint py-6 text-center">{zh ? '沒有特殊存取紀錄。' : 'No special access records.'}</p>}
        {access.length > 0 && <ul className="os-records">{access.map((row, index) => {
          const name = row.name || row.email;
          const currentRole = props.members.find(member => member.userId === row.userId)?.role;
          const isAdmin = currentRole === 'admin' || (!currentRole && row.canSetDirectoryPrivacy === true) || (justPromoted === row.userId && !currentRole && !row.canRead);
          const isTester = row.canRead && (!currentRole || currentRole === 'viewer');
          const confirmation = accessConfirmation?.userId === row.userId ? accessConfirmation : null;
          const cancel = <button ref={cancelConfirmation} type="button" className="os-btn" data-size="sm" disabled={busy} onClick={() => {
            setAccessConfirmation(null); confirmationTrigger.current?.focus();
          }}>{zh ? '取消' : 'Cancel'}</button>;
          return <li key={row.userId} className="os-record" data-state={isAdmin ? 'admin' : isTester ? 'tester' : 'revoked'} style={{ '--i': index } as CSSProperties}>
            <div className="os-record-head">{avatar(name)}
              <div className="min-w-0 flex-1"><p className="os-record-name m-0">{name}</p>
                <div className="os-record-meta">
                  <span className="os-status" data-tone={isAdmin ? 'admin' : isTester ? 'tester' : undefined}>{isAdmin ? (zh ? '測試身分已結束 · 現任總管理員' : 'Tester access ended · Team administrator') : isTester ? (zh ? '開發測試人員 · 正式團隊唯讀' : 'Developer tester · Team read-only') : (zh ? '已撤銷' : 'Revoked')}</span>
                  {!row.canRead && row.revokedAt && <time dateTime={row.revokedAt}>{new Date(row.revokedAt).toLocaleDateString(zh ? 'zh-TW' : 'en')}</time>}
                </div></div>
            </div>

            {isTester && <div className="os-record-actions">
              {props.promoteTester && <button type="button" className="os-btn" data-tone="soft" data-size="sm" disabled={busy}
                aria-expanded={confirmation?.kind === 'promote'} aria-controls={confirmation?.kind === 'promote' ? id + '-promotion' : undefined}
                onClick={event => {
                  confirmationTrigger.current = event.currentTarget;
                  setSuccess(''); setAccessConfirmation({kind:'promote',userId:row.userId,grantedAt:row.grantedAt,hidden:false});
                }}>{zh ? '任命為總管理員' : 'Appoint as team administrator'}</button>}
              {confirmation?.kind !== 'revoke' && <button type="button" disabled={busy} className="os-btn" data-tone="quiet-danger" data-size="sm"
                onClick={() => { setSuccess(''); setAccessConfirmation({kind:'revoke',userId:row.userId,grantedAt:row.grantedAt}); }}>{zh ? '撤銷讀取權' : 'Revoke access'}</button>}
            </div>}

            {isTester && confirmation?.kind === 'revoke' && <div className="os-confirm" data-tone="danger">
              <p>{zh ? `撤銷「${name}」對正式團隊的讀取權？` : `Revoke ${name}’s read access to the team?`}</p>
              <div className="os-actions"><button type="button" className="os-btn" data-size="sm" disabled={busy} onClick={() => setAccessConfirmation(null)}>{zh ? '取消' : 'Cancel'}</button>
                <button type="submit" className="os-btn" data-tone="danger" data-size="sm" disabled={busy}>{zh ? '確認撤銷' : 'Confirm revocation'}</button></div>
            </div>}

            {isTester && confirmation?.kind === 'promote' && <div id={id + '-promotion'} className="os-confirm">
              <p role="status">{zh
                ? `「${name}」將成為總管理員。只有團隊擁有者可以刪除團隊或轉讓所有權。`
                : `${name} will become a team administrator. Only the owner can delete the team or transfer ownership.`}</p>
              {props.setAdminDirectoryPrivacy && typeof row.hiddenInDirectory === 'boolean' && <>
                <label className="os-toggle" style={{ paddingLeft: 0 }}>
                  <span className="os-toggle-text">{privacyLabel}</span>
                  <input type="checkbox" name="privateAppointment" className="os-switch"
                    checked={confirmation.hidden} disabled={busy} aria-describedby={id + '-promotion-privacy'}
                    onChange={event => setAccessConfirmation({...confirmation, hidden: event.target.checked})}/>
                </label>
                <p id={id + '-promotion-privacy'} className="sr-only">{privacyDetails}</p>
              </>}
              <div className="os-actions">{cancel}
                <button type="submit" className="os-btn" data-tone="primary" data-size="sm" disabled={busy}>{zh ? '確認任命總管理員' : 'Confirm administrator appointment'}</button></div>
            </div>}

            {isAdmin && row.canSetDirectoryPrivacy && props.setAdminDirectoryPrivacy && <>
              <label className="os-toggle">
                <span className="os-toggle-text">{privacyLabel}</span>
                <input type="checkbox" name="adminDirectoryPrivacy" className="os-switch"
                  checked={row.hiddenInDirectory === true} disabled={busy} onChange={event => {
                    confirmationTrigger.current = event.currentTarget;
                    setSuccess(''); setAccessConfirmation({kind:'adminPrivacy',userId:row.userId,grantedAt:row.grantedAt,hidden:event.target.checked});
                  }}/>
              </label>
              {confirmation?.kind === 'adminPrivacy' && <div className="os-confirm">
                <p role="status">{confirmation.hidden
                  ? (zh ? `要從其他成員的團隊名單隱藏「${name}」嗎？` : `Hide ${name} from other members’ team directories?`)
                  : (zh ? `要讓其他成員在團隊名單中再次看到「${name}」嗎？` : `Show ${name} in other members’ team directories again?`)}</p>
                <p className="os-hint">{zh ? '此人保有總管理員權限。' : 'This person retains administrator access. '}<span className="sr-only">{privacyDetails}</span></p>
                <div className="os-actions">{cancel}
                  <button type="submit" className="os-btn" data-tone="primary" data-size="sm" disabled={busy}>{confirmation.hidden
                    ? (zh ? '確認隱藏身分' : 'Confirm hiding from directories') : (zh ? '確認恢復顯示' : 'Confirm showing in directories')}</button></div>
              </div>}
            </>}

            {isTester && props.setObserverVisibility && <>
              <label className="os-toggle">
                <span className="os-toggle-text">{zh ? '可查看管理資料' : 'Can view management records'}</span>
                <input type="checkbox" name="managementDirectory" className="os-switch"
                  aria-label={zh ? `允許${name}查看管理資料` : `Allow ${name} to view management records`}
                  checked={row.canViewManagementDirectory} disabled={busy}
                  onChange={event => { setSuccess(''); setAccessConfirmation({kind:'visibility', userId: row.userId, enabled: event.target.checked, grantedAt: row.grantedAt}); }}/>
              </label>
              {confirmation?.kind === 'visibility' && <div className="os-confirm">
                <p role="status">{confirmation.enabled
                  ? (zh ? `允許「${name}」查看各專案與歌單的成員權限，以及團隊邀請狀態？` : `Allow ${name} to view project and setlist permissions and team invitation status?`)
                  : (zh ? `收回「${name}」的管理資料檢視權？之後只能查看成員名單。` : `Limit ${name} to the member directory again?`)}</p>
                <div className="os-actions"><button type="button" className="os-btn" data-size="sm" disabled={busy} onClick={() => setAccessConfirmation(null)}>{zh ? '取消' : 'Cancel'}</button>
                  <button type="submit" className="os-btn" data-tone="primary" data-size="sm" disabled={busy}>{confirmation.enabled
                    ? (zh ? '確認開放管理資料' : 'Confirm directory access') : (zh ? '確認收回管理資料' : 'Confirm restricted access')}</button></div>
              </div>}
            </>}
          </li>;
        })}</ul>}
      </>}

      {error && <p role="alert" className="os-error tm-notice"><AlertTriangle size={15} aria-hidden="true"/><span>{error}</span></p>}
      {error && (action === 'delete' || action === 'access') && <div className="os-actions" style={{ justifyContent: 'flex-start' }}>
        <button className="os-btn" data-tone="soft" data-size="sm" type="button" disabled={busy || loading} onClick={() => void open(action)}>{zh ? '重新讀取' : 'Reload'}</button></div>}
      {busy && <p role="status" className="sr-only">{zh ? '儲存中…' : 'Saving…'}</p>}
    </form>}
  </div>;
}
