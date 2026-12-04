import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useContentSwitchMotion } from '../hooks/useContentSwitchMotion';
import type { AppLanguage, TeamMember } from '../types';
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
const inputClass = 'min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-base text-stone-800 focus-visible:outline-indigo-600';
const button = 'ui-press min-h-11 rounded-lg px-3 text-sm font-semibold focus-visible:outline-indigo-600 disabled:opacity-45';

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
  const confirmationPanel = useRef<HTMLDivElement>(null);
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
  const content = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const lastAction = useRef<HTMLButtonElement | null>(null);
  const labels = zh
    ? { rename: '更改團隊名稱', transfer: '轉讓團隊所有權', delete: '刪除團隊', access: '特殊存取紀錄' }
    : { rename: 'Rename team', transfer: 'Transfer ownership', delete: 'Delete team', access: 'Special access records' };
  const privacyLabel = zh ? '在其他成員的團隊名單中隱藏' : 'Hide from other members’ team directories';
  const privacyDetails = zh
    ? '團隊擁有者仍可查看及移除這位總管理員。系統會保留其操作紀錄。'
    : 'The owner can still see and remove this administrator. Their actions remain in the audit history.';
  const candidates = props.members.filter(member => member.role === 'admin');
  const chosen = candidates.find(member => member.userId === person);
  useContentSwitchMotion(confirmationPanel, confirmDirectoryChange ? accessConfirmation.kind + accessConfirmation.userId : '', true);
  useContentSwitchMotion(content, action ?? 'overview', true);
  useEffect(() => { if (action) back.current?.focus(); else lastAction.current?.focus(); }, [action]);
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
    if (code === '40001' && accessConfirmation?.kind === 'adminPrivacy') return zh ? '這位成員的存取紀錄已變更，請重新讀取最新紀錄。' : 'This member’s access changed. Reload the current record.';
    if (code === '40001' && action === 'access') return zh ? '這筆測試身分已變更，請重新讀取最新紀錄。' : 'This tester designation changed. Reload the current access record.';
    if (code === '40001') return zh ? '團隊資料剛有變動。請返回並重新開啟，確認最新資料。' : 'The team changed. Go back and reopen to review the latest information.';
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
  return <div ref={content} className="space-y-3 text-sm text-stone-700">
    {action && <button ref={back} type="button" className={button + ' -ml-3 inline-flex items-center'} disabled={busy}
      onClick={() => { generation.current++; setAction(null); setError(''); setSuccess(''); }}><ChevronLeft size={16}/>{zh ? '返回擁有者設定' : 'Back to owner settings'}</button>}
    {!action ? <div className="divide-y divide-stone-100">
      {(['rename', 'transfer', 'access', 'delete'] as Action[]).map(key =>
        <button key={key} type="button" className={button + ' flex w-full items-center justify-between text-left ' + (key === 'delete' ? 'text-rose-700' : '')}
          onClick={event => { lastAction.current = event.currentTarget; void open(key); }}>{labels[key]}<ChevronRight size={16}/></button>)}
    </div> : <form onSubmit={submit} className="space-y-3">
      <h3 className="text-base font-semibold text-stone-900">{labels[action]}</h3>
      {loading && <p role="status">{zh ? '讀取中…' : 'Loading…'}</p>}
      {action === 'rename' && <><label className="block" htmlFor={id}>{zh ? '團隊名稱' : 'Team name'}</label>
        <input id={id} className={inputClass} maxLength={100} value={name} onChange={e=>setName(e.target.value)} disabled={busy}/>
        <button className={button + ' bg-indigo-700 text-white'} disabled={busy || !name.trim() || name.trim() === original}>{zh ? '儲存名稱' : 'Save name'}</button></>}
      {action === 'transfer' && <><label className="block" htmlFor={id}>{zh ? '新的擁有者' : 'New owner'}</label>
        <select id={id} value={person} className={inputClass} disabled={busy} onChange={e=>{setPerson(e.target.value); setConfirmTransfer(false);}}>
          <option value="">{zh ? '選擇一位總管理員' : 'Choose a team administrator'}</option>
          {candidates.map(m=><option key={m.userId} value={m.userId}>{m.name || m.email}{m.name && m.email ? ' · ' + m.email : ''}</option>)}
        </select>
        {candidates.length === 0 && <p>{zh ? '請先在成員名單任命一位總管理員。' : 'Appoint a team administrator in the member directory first.'}</p>}
        {confirmTransfer && chosen && <p role="status">{zh ? `交接後，${chosen.name || chosen.email} 將成為「${props.teamName}」的擁有者，你會成為一般成員。` : `${chosen.name || chosen.email} will own ${props.teamName}. You will become a regular member.`}</p>}
        <button disabled={!chosen || busy} className={button + ' bg-indigo-700 text-white'}>{confirmTransfer ? (zh ? '確認轉讓所有權' : 'Confirm transfer') : (zh ? '檢查交接資料' : 'Review transfer')}</button></>}
      {action === 'delete' && preview && <><p>{zh ? `「${preview.name}」有 ${preview.songCount} 首歌曲、${preview.projectCount} 個專案和 ${preview.setlistCount} 份歌單。刪除後，原有的分享連結會失效。其他曲庫已匯入的獨立副本會保留。`
          : `${preview.name} has ${preview.songCount} songs, ${preview.projectCount} projects and ${preview.setlistCount} setlists. Shared links will stop working. Independent copies imported into other libraries will be kept.`}</p>
        {preview.blockers.length ? <ul className="list-disc pl-5">{preview.blockers.map(reason => <li key={reason}>{(deletionReasons[reason] ?? deletionReasons.external_reference)[zh ? 0 : 1]}</li>)}</ul> :
          <><label className="block" htmlFor={id}>{zh ? '輸入完整團隊名稱以確認刪除' : 'Enter the full team name to confirm deletion'}</label>
            <input id={id} className={inputClass} autoComplete="off" value={name} disabled={busy} onChange={e=>setName(e.target.value)}/>
            <button disabled={busy || name !== preview.name} className={button + ' bg-rose-700 text-white'}>{zh ? '確認刪除團隊' : 'Confirm team deletion'}</button></>}
      </>}
      {action === 'access' && !loading && !error && <>{!access.length && <p>{zh ? '沒有特殊存取紀錄。' : 'No special access records.'}</p>}
        {access.map(row=>{
          const name = row.name || row.email;
          const currentRole = props.members.find(member => member.userId === row.userId)?.role;
          const isAdmin = currentRole === 'admin' || (!currentRole && row.canSetDirectoryPrivacy === true) || (justPromoted === row.userId && !currentRole && !row.canRead);
          const isTester = row.canRead && (!currentRole || currentRole === 'viewer');
          const confirmation = accessConfirmation?.userId === row.userId ? accessConfirmation : null;
          return <div key={row.userId} className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 py-2">
          <div className="min-w-0"><p className="break-words font-semibold">{row.name || row.email}</p>
            <span>{isAdmin ? (zh ? '測試身分已結束 · 現任總管理員' : 'Tester access ended · Team administrator') : isTester ? (zh ? '開發測試人員 · 正式團隊唯讀' : 'Developer tester · Team read-only') : (zh ? '已撤銷' : 'Revoked')}</span>
            {!row.canRead && row.revokedAt && <time dateTime={row.revokedAt} className="ml-2 text-xs">{new Date(row.revokedAt).toLocaleDateString(zh ? 'zh-TW' : 'en')}</time>}</div>
          {isTester && <div className="flex flex-wrap gap-1">
            {props.promoteTester && <button type="button" className={button + ' text-indigo-700'} disabled={busy}
              aria-expanded={confirmation?.kind === 'promote'} aria-controls={confirmation?.kind === 'promote' ? id + '-promotion' : undefined}
              onClick={event => {
                confirmationTrigger.current = event.currentTarget;
                setSuccess(''); setAccessConfirmation({kind:'promote',userId:row.userId,grantedAt:row.grantedAt,hidden:false});
              }}>{zh ? '任命為總管理員' : 'Appoint as team administrator'}</button>}
            {confirmation?.kind === 'revoke' ? <div><button type="button" className={button} disabled={busy} onClick={()=>setAccessConfirmation(null)}>{zh ? '取消' : 'Cancel'}</button><button type="submit" className={button + ' text-rose-700'} disabled={busy}>{zh ? '確認撤銷' : 'Confirm revocation'}</button></div>
              : <button type="button" disabled={busy} className={button} onClick={()=>{setSuccess(''); setAccessConfirmation({kind:'revoke',userId:row.userId,grantedAt:row.grantedAt});}}>{zh ? '撤銷讀取權' : 'Revoke access'}</button>}
          </div>}
          {isTester && confirmation?.kind === 'promote' && <div ref={confirmationPanel} id={id + '-promotion'} className="basis-full space-y-2 rounded-lg bg-stone-100 p-3 dark:bg-surface-sunken">
            <p role="status">{zh
              ? `「${name}」將成為正式團隊的總管理員，可管理歌曲、專案、歌單及成員。只有團隊擁有者可以刪除團隊或轉讓所有權。專屬測試區的資料會保留。`
              : `${name} will become a team administrator and can manage songs, projects, setlists and members. Only the owner can delete the team or transfer ownership. Their test workspace data will be preserved.`}</p>
            {props.setAdminDirectoryPrivacy && typeof row.hiddenInDirectory === 'boolean' && <>
              <label className="flex min-h-11 cursor-pointer items-center gap-2 font-medium">
                <input type="checkbox" name="privateAppointment" className="size-4 accent-indigo-700 focus-visible:outline-indigo-600"
                  checked={confirmation.hidden} disabled={busy} aria-describedby={id+'-promotion-privacy'}
                  onChange={event => setAccessConfirmation({...confirmation,hidden:event.target.checked})}/>
                {privacyLabel}
              </label>
              <p id={id+'-promotion-privacy'} className="text-xs text-text-muted">{privacyDetails}</p>
            </>}
            <div className="flex flex-wrap gap-1">
              <button ref={cancelConfirmation} type="button" className={button} disabled={busy} onClick={() => {
                setAccessConfirmation(null); confirmationTrigger.current?.focus();
              }}>{zh ? '取消' : 'Cancel'}</button>
              <button type="submit" className={button + ' bg-indigo-700 text-white'} disabled={busy}>{zh ? '確認任命總管理員' : 'Confirm administrator appointment'}</button>
            </div>
          </div>}
          {isAdmin && row.canSetDirectoryPrivacy && props.setAdminDirectoryPrivacy && <div className="basis-full">
            <label className="flex min-h-11 cursor-pointer items-center gap-2 font-medium">
              <input type="checkbox" name="adminDirectoryPrivacy" className="size-4 accent-indigo-700 focus-visible:outline-indigo-600"
                checked={row.hiddenInDirectory === true} disabled={busy} onChange={event => {
                  confirmationTrigger.current = event.currentTarget;
                  setSuccess(''); setAccessConfirmation({kind:'adminPrivacy',userId:row.userId,grantedAt:row.grantedAt,hidden:event.target.checked});
                }}/>
              {privacyLabel}
            </label>
            {confirmation?.kind === 'adminPrivacy' && <div ref={confirmationPanel} className="space-y-2 rounded-lg bg-stone-100 p-3 dark:bg-surface-sunken">
              <p role="status">{confirmation.hidden
                ? (zh ? `要從其他成員的團隊名單隱藏「${name}」嗎？` : `Hide ${name} from other members’ team directories?`)
                : (zh ? `要讓其他成員在團隊名單中再次看到「${name}」嗎？` : `Show ${name} in other members’ team directories again?`)}</p>
              <p className="text-xs text-text-muted">{zh ? '此人保有總管理員權限。' : 'This person retains administrator access. '}{privacyDetails}</p>
              <div className="flex flex-wrap gap-1">
                <button ref={cancelConfirmation} type="button" className={button} disabled={busy} onClick={() => {
                  setAccessConfirmation(null); confirmationTrigger.current?.focus();
                }}>{zh ? '取消' : 'Cancel'}</button>
                <button type="submit" className={button + ' bg-indigo-700 text-white'} disabled={busy}>{confirmation.hidden
                  ? (zh ? '確認隱藏身分' : 'Confirm hiding from directories') : (zh ? '確認恢復顯示' : 'Confirm showing in directories')}</button>
              </div>
            </div>}
          </div>}
          {isTester && props.setObserverVisibility && <div className="basis-full">
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-medium">
              <input type="checkbox" name="managementDirectory" className="size-4 accent-indigo-700 focus-visible:outline-indigo-600"
                aria-label={zh ? `允許${row.name || row.email}查看管理資料` : `Allow ${row.name || row.email} to view management records`}
                checked={row.canViewManagementDirectory} disabled={busy}
                onChange={event => { setSuccess(''); setAccessConfirmation({kind:'visibility', userId: row.userId, enabled: event.target.checked, grantedAt: row.grantedAt}); }}/>
              {zh ? '查看專案與歌單成員權限、邀請狀態' : 'View project and setlist access and invitation status'}
            </label>
            {confirmation?.kind === 'visibility' && <div className="space-y-1 rounded-lg bg-stone-100 p-3">
              <p role="status">{confirmation.enabled
                ? (zh ? `允許「${row.name || row.email}」查看各專案與歌單的成員權限，以及團隊邀請狀態？` : `Allow ${row.name || row.email} to view project and setlist permissions and team invitation status?`)
                : (zh ? `收回「${row.name || row.email}」的管理資料檢視權？之後只能查看成員名單。` : `Limit ${row.name || row.email} to the member directory again?`)}</p>
              <button type="button" className={button} disabled={busy} onClick={() => setAccessConfirmation(null)}>{zh ? '取消' : 'Cancel'}</button>
              <button type="submit" className={button + ' text-indigo-800'} disabled={busy}>{confirmation.enabled
                ? (zh ? '確認開放管理資料' : 'Confirm directory access') : (zh ? '確認收回管理資料' : 'Confirm restricted access')}</button>
            </div>}
          </div>}
        </div>;})}</>}
      {error && <p role="alert" className="text-rose-700">{error}</p>}
      {error && (action==='delete' || action==='access') && <button className={button} type="button" disabled={busy || loading} onClick={()=>void open(action)}>{zh ? '重新讀取' : 'Reload'}</button>}
      {busy && <p role="status">{zh ? '儲存中…' : 'Saving…'}</p>}
    </form>}
    {success && <p ref={successMessage} tabIndex={-1} role="status">{success}</p>}
  </div>;
}
