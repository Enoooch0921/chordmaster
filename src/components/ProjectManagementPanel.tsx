import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Users, CloudAlert, Archive, ArchiveRestore, ChevronDown, ChevronLeft, ChevronRight, Edit3, ExternalLink, MoreHorizontal, Pin, PinOff, Plus, RefreshCw, Share2, ShieldCheck, ShieldOff, Trash2 } from 'lucide-react';
import type { AppLanguage, JoinedProject, Project, SharedMemberRole, ProjectShareStatus, Setlist, ShareParticipant } from '../types';
import { getTeamRoleLabel } from '../constants/teamRoles';
import { isTeamAdministrator } from '../lib/teamPermissions';
import { canManageShareMembers, directShareRole, managerAppointmentAccess } from '../lib/sharedMemberAccess';
import { AnimatedPopover } from './ui/InteractionMotion';
import { useAnchoredPortalPanel } from './useAnchoredPortalPanel';
import ScopedManagerAppointment, { type ScopedManagerAppointmentActions } from './ScopedManagerAppointment';
import './ProjectManagementPanel.css';
import { compareNaturalNames } from '../utils/naturalNameCompare';

type Action = { label: string; icon: ReactNode; run: () => void; danger?: boolean; disabled?: boolean };
export function ManagementActions({ label, actions, disabled = false, triggerContent, triggerClassName }: { label: string; actions: Action[]; disabled?: boolean; triggerContent?: ReactNode; triggerClassName?: string }) {
  const [open, setOpen] = useState(false);
  // A large library has hundreds of unused menus. Mount their motion/presence
  // subscribers only on first use, then retain them for the closing animation.
  const [hasOpened, setHasOpened] = useState(false);
  // Inside a modal <dialog> everything outside it is inert, so the menu must
  // render within that dialog rather than on <body>.
  const [portalHost, setPortalHost] = useState<HTMLElement | null>(null);
  const trigger = useRef<HTMLButtonElement>(null), panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const close = useCallback(() => setOpen(false), []);
  const { panelStyle, placement, isPositioned, transformOrigin } = useAnchoredPortalPanel({ isOpen: open, align: 'right', triggerRef: trigger, panelRef: panel, onRequestClose: close });
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!trigger.current?.contains(event.target as Node) && !panel.current?.contains(event.target as Node)) close(); };
    document.addEventListener('pointerdown', outside, true);
    return () => document.removeEventListener('pointerdown', outside, true);
  }, [open, close]);
  useEffect(() => { if (open && isPositioned) panel.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true }); }, [open, isPositioned]);
  if (actions.length === 0) return null;
  const firstDangerIndex = actions.findIndex(action => action.danger);
  return <>
    <button ref={trigger} type='button' className={triggerClassName ?? (triggerContent ? 'pm-new-button ui-press' : 'pm-icon-button ui-press')} disabled={disabled} aria-label={label} aria-haspopup='menu' aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => { setPortalHost(trigger.current?.closest('dialog') ?? document.body); setHasOpened(true); setOpen(value => !value); }}>{triggerContent ?? <MoreHorizontal size={19} />}</button>
    {hasOpened && createPortal(<AnimatedPopover animateOnMount open={open} ready={isPositioned} origin={transformOrigin} panelRef={panel} id={id} role='menu' aria-label={label} data-placement={placement} style={panelStyle} className='pm-actions-menu'
      onKeyDown={event => {
        const buttons = Array.from(panel.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []);
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
          event.preventDefault();
          const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
          buttons[next]?.focus();
        }
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); trigger.current?.focus({ preventScroll: true }); }
        if (event.key === 'Tab') { close(); trigger.current?.focus({ preventScroll: true }); }
      }}>
      {actions.map((action, index) => <span key={action.label} className='contents'>
        {index > 0 && index === firstDangerIndex && <div role='separator' className='pm-menu-separator' />}
        <button type='button' role='menuitem' disabled={action.disabled} className={'pm-menu-item ui-press' + (action.danger ? ' danger' : '')} onClick={() => { close(); trigger.current?.focus({ preventScroll: true }); action.run(); }}>{action.icon}<span>{action.label}</span></button>
      </span>)}
    </AnimatedPopover>, portalHost ?? document.body)}
  </>;
}

const sharingRoleLabels = {
  zh: {
    project: { viewer: '專案唯讀', manager: '專案管理員' },
    setlist: { viewer: '歌單唯讀', manager: '歌單管理員' },
  },
  en: {
    project: { viewer: 'Project viewer', manager: 'Project manager' },
    setlist: { viewer: 'Setlist viewer', manager: 'Setlist manager' },
  },
};

function SharedMemberRow({ language, kind, id, member, canManage, appointmentAccess, busy, onRoleChange, onRevokeManager, onAppointManager, onRemove }: {
  language: AppLanguage;
  kind: 'project' | 'setlist';
  id: string;
  member: ShareParticipant;
  canManage: boolean;
  appointmentAccess?: boolean;
  onRevokeManager?: () => void | Promise<void>;
  onAppointManager?: () => Promise<void>;
  busy: boolean;
  onRoleChange: (role: SharedMemberRole) => Promise<void>;
  onRemove: () => void;
}) {
  const zh = language === 'zh';
  const name = member.name || member.email || (zh ? '共享成員' : 'Shared member');
  const [pendingRole, setPendingRole] = useState<SharedMemberRole | null>(null);
  const [appointError, setAppointError] = useState(false);
  const [confirmingRevoke, setConfirmingRevoke] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [revokeError, setRevokeError] = useState(false);
  const confirmCancel = useRef<HTMLButtonElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const confirmId = useId();
  useLayoutEffect(() => { if (confirmingRevoke) confirmCancel.current?.focus({ preventScroll: true }); }, [confirmingRevoke]);
  const disabled = busy || pendingRole !== null || revoking;
  const roles = sharingRoleLabels[language];
  const directRole = directShareRole(member, kind, id);
  const otherSources = member.sources?.filter(source => source.kind !== kind || source.id !== id) ?? [];
  // Personal shares and older servers use one editable sharing role. In a team,
  // management is a distinct assignment with its own appointment/revocation RPC.
  const teamScope = appointmentAccess !== undefined;
  const canEdit = directRole !== null && canManage && !teamScope;
  const canRemove = directRole !== null && canManage && (!teamScope || directRole === 'viewer');
  const projectManagerSource = kind === 'setlist' ? otherSources.find(source => source.kind === 'project' && source.role === 'manager') : undefined;
  const inheritedManager = Boolean(projectManagerSource || (kind === 'setlist' && !member.sources && member.inheritsProjectManager));
  const wholeTeam = member.teamRole && isTeamAdministrator(member.teamRole);
  const scope = kind === 'project' ? (zh ? '專案' : 'project') : (zh ? '歌單' : 'setlist');
  const directScope = kind === 'project' ? (zh ? '直接加入專案' : 'Joined project directly') : (zh ? '直接加入歌單' : 'Joined setlist directly');
  const canRevoke = appointmentAccess === true && directRole === 'manager' && !inheritedManager && onRevokeManager;
  // Team members without a manager role can be promoted right from their row.
  const canAppoint = appointmentAccess === true && !wholeTeam && !inheritedManager && directRole !== 'manager' && onAppointManager;
  const appoint = async () => {
    if (!canAppoint) return;
    setAppointError(false);
    setPendingRole('manager');
    try { await onAppointManager(); }
    catch { setAppointError(true); }
    finally { setPendingRole(null); }
  };
  const revoke = async () => {
    if (!canRevoke || revoking) return;
    setRevoking(true);
    setRevokeError(false);
    try { await onRevokeManager(); setConfirmingRevoke(false); }
    catch { setRevokeError(true); }
    finally { setRevoking(false); }
  };
  const scopeLabelId = useId();
  const changeRole = async (role: SharedMemberRole) => {
    if (!canEdit || role === directRole) return;
    setPendingRole(role);
    try { await onRoleChange(role); }
    finally { setPendingRole(null); }
  };

  const roleActions: Action[] = [
    ...(canAppoint ? [{ label: zh ? '設為' + scope + '管理員' : 'Make ' + scope + ' manager', icon: <ShieldCheck size={16}/>, run: () => void appoint() }] : []),
    ...(canRevoke ? [{ label: zh ? '解除' + scope + '管理員' : 'Revoke ' + scope + ' manager role', icon: <ShieldOff size={16}/>, danger: true, run: () => { setRevokeError(false); setConfirmingRevoke(true); } }] : []),
    ...(canRemove && !canEdit ? [{ label: zh ? '移除' + scope + '分享權限' : 'Remove direct ' + scope + ' sharing access', icon: <Trash2 size={16}/>, danger: true, run: onRemove }] : []),
  ];
  const menuLabel = canRevoke
    ? (zh ? name + '的' + scope + '管理職務' : scope + ' manager actions for ' + name)
    : (zh ? name + '的' + scope + '分享操作' : 'Direct ' + scope + ' sharing actions for ' + name);
  // The role badge itself opens the role menu: tap who someone is to change it.
  const roleBadge = (text: string, tone: string) => roleActions.length > 0
    ? <span data-swipe-ignore className="pm-role-menu"><ManagementActions label={menuLabel} disabled={disabled} actions={roleActions}
        triggerClassName="pm-role-chip pm-role-trigger ui-press"
        triggerContent={<><span data-tone={tone}>{pendingRole === 'manager' && canAppoint ? (zh ? '任命中…' : 'Appointing…') : text}</span><ChevronDown size={12} aria-hidden="true"/></>}/></span>
    : <span className="pm-role-chip" data-tone={tone}>{text}</span>;
  // Personal shares keep the native role picker; removal sits beside it.
  const removeAction = !wholeTeam && canEdit && canRemove && <span className="pm-member-actions" data-swipe-ignore>
    <ManagementActions label={menuLabel} disabled={disabled}
      actions={[{ label: zh ? '移除' + scope + '分享權限' : 'Remove direct ' + scope + ' sharing access', icon: <Trash2 size={16}/>, danger:true, run:onRemove }]}/>
  </span>;
  const sourceName = (source: NonNullable<ShareParticipant['sources']>[number]) => (source.kind === 'project' ? (zh ? '繼承自專案' : 'From project') : (zh ? '個別歌單' : 'Setlist access'))
    + ' · ' + (source.name || (source.kind === 'project' ? (zh ? '未命名專案' : 'Untitled project') : (zh ? '未命名歌單' : 'Untitled setlist')));

  const directSharingRow = directRole && <div className="pm-member-grant">
      <span id={scopeLabelId}>{teamScope && directRole === 'manager' ? (zh ? '已任命' : 'Appointed') : directScope}</span>
      {canEdit ? <span className="pm-role-control" lang={zh ? 'zh-Hant' : 'en'} data-swipe-ignore>
        <select aria-label={zh ? name + '的' + scope + '分享權限' : 'Direct ' + scope + ' sharing role for ' + name} aria-describedby={scopeLabelId}
          value={pendingRole ?? directRole} disabled={disabled}
          onChange={event => void changeRole(event.target.value as SharedMemberRole)}>
          <option value="viewer">{roles[kind].viewer}</option>
          <option value="manager">{roles[kind].manager}</option>
        </select>
        <ChevronDown size={12} aria-hidden="true"/>
      </span> : roleBadge(roles[kind][directRole], directRole)}
    </div>;
  const remainingSources = otherSources.filter(source => source !== projectManagerSource);
  // Without a grant of its own here, a setlist row leads with the access it inherits.
  const leadSource = !wholeTeam && !inheritedManager && !directRole && kind === 'setlist' ? remainingSources[0] : undefined;
  const otherSharingRows = remainingSources.filter(source => source !== leadSource).map(source => <div key={source.kind + ':' + source.id} className="pm-member-source">
      <span>{sourceName(source)}</span>
      <span className="pm-role-chip" data-tone={source.role}>{roles[source.kind][source.role]}</span>
    </div>);

  // One primary line (label + role badge) on the right; everything else is detail below.
  const primary = wholeTeam
    ? <div className="pm-member-source pm-team-authority">
        <span>{zh ? '全團隊' : 'Whole team'}</span>
        <span className="pm-role-chip" data-tone="team">{getTeamRoleLabel(member.teamRole, language)}</span>
      </div>
    : inheritedManager
      ? <div className="pm-member-source pm-team-authority">
          <span>{projectManagerSource ? (zh ? '繼承自專案 · ' : 'From project · ') + projectManagerSource.name : (zh ? '繼承自專案' : 'From project')}</span>
          <span className="pm-role-chip" data-tone="manager">{roles.project.manager}</span>
        </div>
      : directSharingRow
        ? directSharingRow
        : leadSource
          ? <div className="pm-member-source"><span>{sourceName(leadSource)}</span>{roleBadge(roles[leadSource.kind][leadSource.role], leadSource.role)}</div>
          : kind === 'project' && remainingSources.length > 0
            ? <div className="pm-member-source"><span className="sr-only">{zh ? '專案' : 'Project'}</span>{roleBadge(zh ? '部分歌單' : 'Some setlists', 'viewer')}</div>
            : null;
  const details = wholeTeam ? null : <>
    {member.teamRole && <div className="pm-member-source">
      <span>{zh ? '團隊曲庫' : 'Team library'}</span><span className="pm-role-chip" data-tone="library">{getTeamRoleLabel(member.teamRole, language)}</span>
    </div>}
    {inheritedManager
      ? !teamScope && directRole && <details className="pm-additional-sharing">
          <summary><ChevronRight size={14} aria-hidden="true"/>{zh ? '個別歌單分享設定' : 'Direct setlist sharing settings'}</summary>
          <p>{zh ? '此成員可透過專案管理這份歌單。' : 'This member can manage the setlist through the project.'}</p>
          {directSharingRow}
          {removeAction}
        </details>
      : kind === 'project' && directRole === 'manager' && otherSharingRows.length > 0
        ? <details className="pm-additional-sharing"><summary><ChevronRight size={14} aria-hidden="true"/>{zh ? '個別歌單分享紀錄' : 'Individual setlist sharing records'}</summary>{otherSharingRows}</details>
        : otherSharingRows}
  </>;
  return <div ref={rowRef} className="pm-member" aria-busy={disabled}>
    {member.picture
      ? <img className="pm-avatar" src={member.picture} alt="" width={36} height={36} loading="lazy"/>
      : <span className="pm-avatar" aria-hidden="true">{name.slice(0, 1)}</span>}
    <div className="pm-member-identity">
      <strong>{name}</strong>
      {member.email && member.email !== name && <span className="pm-member-email" title={member.email}>{member.email}</span>}
    </div>
    <div className="pm-member-primary">
      {primary}
      {!inheritedManager && removeAction}
    </div>
    <div className="pm-member-details">
      {details}
      {confirmingRevoke && <div role="group" aria-labelledby={confirmId} className="pm-confirm">
        <p id={confirmId}>{zh ? '解除' + name + '的' + scope + '管理員？' : 'Remove ' + name + ' as ' + scope + ' manager?'}</p>
        {revokeError && <p role="alert" className="pm-member-error">{zh ? '解除失敗，請再試一次。' : 'Could not remove the role. Try again.'}</p>}
        <div>
          <button ref={confirmCancel} type="button" className="pm-text-button ui-press" disabled={revoking} onClick={() => {
            setConfirmingRevoke(false);
            rowRef.current?.querySelector<HTMLButtonElement>('.pm-role-trigger')?.focus({ preventScroll: true });
          }}>{zh ? '取消' : 'Cancel'}</button>
          <button type="button" className="pm-danger-button ui-press" disabled={revoking} onClick={() => void revoke()}>
            {revoking ? (zh ? '解除中…' : 'Removing…') : (zh ? '解除' + scope + '管理員' : 'Revoke ' + scope + ' manager role')}
          </button>
        </div>
      </div>}
      {appointError && <p role="alert" className="pm-member-error">{zh ? '任命失敗，這位成員可能不符合資格。請重新整理後再試。' : 'Appointment failed. This member may not be eligible. Refresh and try again.'}</p>}
    </div>
  </div>;
}

export function MembersButton({ language, kind, status, loading, error, onClick }: {
  language: AppLanguage; kind: 'project' | 'setlist'; status: ProjectShareStatus | null;
  loading: boolean; error: boolean; onClick: () => void;
}) {
  const canAppoint = managerAppointmentAccess(status, kind) === true;
  if (!error && !status?.activeToken && !status?.participants.length && !canAppoint) return null;
  const zh = language === 'zh';
  const label = zh ? '成員與權限' : 'Members and permissions';
  const description = loading ? (zh ? '正在載入…' : 'Loading…')
    : error ? (zh ? '成員載入失敗，點選查看並重試' : 'Members could not load. Open to retry.')
    : status?.participants.length ? status.participants.map(member => member.name || member.email || (zh ? '共享成員' : 'Shared member')).join(zh ? '、' : ', ')
    : zh ? (kind === 'project' ? '邀請團員加入此專案' : '邀請團員加入此歌單') : 'Invite your team';
  return <button type="button" className="setlist-project-members" data-members-trigger={kind}
    aria-label={label + '：' + description} aria-description={status && !loading && !error ? status.participants.length + (zh ? ' 位成員' : ' members') : undefined} title={label + ' · ' + description} aria-busy={loading || undefined} onClick={onClick}>
    <Users size={16} aria-hidden="true"/><span>{zh ? '成員' : 'Members'}</span>
    <span className="setlist-project-member-count">{loading ? '…' : error ? <CloudAlert size={15} aria-hidden="true"/> : status?.participants.length ?? 0}</span>
  </button>;
}

type RosterProps = ScopedManagerAppointmentActions & {
  language: AppLanguage; kind: 'project' | 'setlist'; id: string; participants: ShareParticipant[];
  canManage: boolean; appointmentAccess?: boolean; busy: boolean;
  onRoleChange: (member: ShareParticipant, role: SharedMemberRole) => Promise<void>;
  onRemove: (member: ShareParticipant) => void;
  onRevokeManager?: (member: ShareParticipant) => void | Promise<void>;
};

/**
 * The one member list used everywhere (project/setlist pages and the team
 * permissions dashboard): managers, then members; each person's role badge
 * is where you change it, and “＋ 任命” adds someone not listed yet.
 */
export function MemberRoster({ language, kind, id, participants, canManage, appointmentAccess, busy, onRoleChange, onRemove, onRevokeManager, loadManagerCandidates, onAppointManager }: RosterProps) {
  const zh = language === 'zh';
  const [pendingHere, setPending] = useState(false);
  // A row stays in the group it was in when its role was edited here, so the
  // control under the user's finger never jumps away mid-edit.
  const [pinnedGroups, setPinnedGroups] = useState<ReadonlyMap<string, boolean>>(() => new Map());
  const canAppoint = appointmentAccess === true && Boolean(loadManagerCandidates && onAppointManager);
  // Managers first (team owner, then administrators, then scoped managers), then everyone else.
  function managerRank(member: ShareParticipant) {
    if (member.teamRole === 'owner') return 0;
    if (member.teamRole && isTeamAdministrator(member.teamRole)) return 1;
    if (directShareRole(member, kind, id) === 'manager') return 2;
    const fromProject = kind === 'setlist' && (member.sources
      ? member.sources.some(source => source.kind === 'project' && source.role === 'manager')
      : member.inheritsProjectManager);
    return fromProject ? 2 : 3;
  }
  const ranked = participants.map((member, index) => {
    const pinned = pinnedGroups.get(member.userId);
    const rank = managerRank(member);
    return { member, index, rank: pinned === undefined ? rank : pinned ? Math.min(rank, 2) : 3 };
  }).sort((a, b) => a.rank - b.rank || a.index - b.index);
  const managers = ranked.filter(entry => entry.rank < 3).map(entry => entry.member);
  const members = ranked.filter(entry => entry.rank === 3).map(entry => entry.member);
  // On a project, members reach it through the whole project or through particular
  // setlists; list each kind of access together so the mix is easy to read.
  const memberAccessGroups = (() => {
    if (kind !== 'project') return [{ key: 'all', label: '', members }];
    const groups = new Map<string, { key: string; label: string; members: ShareParticipant[]; order: number }>();
    for (const member of members) {
      const setlists = (member.sources ?? []).filter(source => source.kind === 'setlist')
        .map(source => source.name || (zh ? '未命名歌單' : 'Untitled setlist')).sort(compareNaturalNames);
      const wholeProject = directShareRole(member, 'project', id) !== null;
      const key = wholeProject ? 'project' : setlists.length ? 'setlists:' + setlists.join('\u0000') : 'other';
      const label = wholeProject ? (zh ? '整個專案' : 'Whole project')
        : setlists.length ? setlists.join(zh ? '、' : ', ') : (zh ? '其他' : 'Other');
      const group = groups.get(key) ?? { key, label, members: [], order: wholeProject ? 0 : setlists.length ? 1 : 2 };
      group.members.push(member);
      groups.set(key, group);
    }
    return [...groups.values()].sort((a, b) => a.order - b.order || compareNaturalNames(a.label, b.label));
  })();
  const changeRole = async (member: ShareParticipant, role: SharedMemberRole) => {
    if (!pinnedGroups.has(member.userId)) setPinnedGroups(current => new Map(current).set(member.userId, managerRank(member) < 3));
    setPending(true);
    try { await onRoleChange(member, role); } finally { setPending(false); }
  };
  const renderMembers = (list: ShareParticipant[]) => <ul className='pm-members'>{list.map((member, index) =>
    <li key={member.userId} style={{ '--i': index } as CSSProperties}>
      <SharedMemberRow language={language} kind={kind} id={id} canManage={canManage} appointmentAccess={appointmentAccess} member={member} busy={busy || pendingHere}
        onRevokeManager={onRevokeManager ? () => onRevokeManager(member) : undefined}
        onAppointManager={appointmentAccess === true && onAppointManager ? () => onAppointManager(kind, id, member.userId) : undefined}
        onRoleChange={role => changeRole(member, role)} onRemove={() => onRemove(member)}/>
    </li>
  )}</ul>;
  return <>
    {(participants.length > 0 || canAppoint) && <div className='pm-member-group' data-member-group='managers'>
      <div className='pm-member-group-heading'>
        <h4>{zh ? '管理者' : 'Managers'}<span>{managers.length}</span></h4>
        {canAppoint && <ScopedManagerAppointment key={kind + id} resourceId={id} kind={kind} language={language}
          loadManagerCandidates={loadManagerCandidates!} onAppointManager={onAppointManager!}/>}
      </div>
      <p className='pm-permission-note'>{kind === 'project'
        ? (zh ? '可管理專案內的所有歌單。' : 'Can manage every setlist in this project.')
        : (zh ? '可調整這份歌單的歌曲、順序與調性。' : 'Can change this setlist’s songs, order and keys.')}</p>
      {managers.length > 0 && renderMembers(managers)}
    </div>}
    {members.length > 0 && <div className='pm-member-group' data-member-group='members'>
      <div className='pm-member-group-heading'>
        <h4>{zh ? '成員' : 'Members'}<span>{members.length}</span></h4>
      </div>
      <p className='pm-permission-note'>{zh ? '點身份標籤即可調整。' : 'Tap a role to change it.'}</p>
      {memberAccessGroups.length > 1 || (memberAccessGroups[0] && memberAccessGroups[0].label)
        ? memberAccessGroups.map(group => <section key={group.key} className='pm-member-subgroup' aria-label={group.label}>
            <h5>{group.label}<span>{group.members.length}</span></h5>
            {renderMembers(group.members)}
          </section>)
        : renderMembers(members)}
    </div>}
  </>;
}

export function MembersPanel({ language, kind, id, name, meta, actions, backLabel, onBack, canViewMembers,
  canShare, memberStatus, membersLoading, membersError, sharing, allowLegacyManagement = true, onRefresh, onShare, onRoleChange, onRemove, loadManagerCandidates, onAppointManager, onRevokeManager }: ScopedManagerAppointmentActions & {
  language: AppLanguage; kind: 'project' | 'setlist'; id: string; name: string; meta: string; actions: Action[];
  backLabel: string; onBack: () => void; canViewMembers: boolean; canShare: boolean; memberStatus: ProjectShareStatus | null;
  membersLoading: boolean; membersError: boolean; sharing: boolean; allowLegacyManagement?: boolean; onRefresh: () => void; onShare: () => void;
  onRoleChange: (member: ShareParticipant, role: SharedMemberRole) => Promise<void>; onRemove: (member: ShareParticipant) => void;
  onRevokeManager?: (kind: 'project' | 'setlist', id: string, member: ShareParticipant) => void | Promise<void>;
}) {
  const zh = language === 'zh';
  const heading = useRef<HTMLHeadingElement>(null);
  const headingId = useId();
  const participants = memberStatus?.participants ?? [];
  const appointmentAccess = managerAppointmentAccess(memberStatus, kind);
  const sectionTitle = kind === 'project' ? (zh ? '專案成員與權限' : 'Project members and permissions')
    : (zh ? '歌單成員與權限' : 'Setlist members and permissions');
  const canManage = canManageShareMembers(memberStatus, allowLegacyManagement && canShare);
  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }); }, [id]);
  return <div lang={zh ? 'zh-Hant' : 'en'} className="project-manager" data-project-management={kind === 'project' || undefined}>
    <header className="pm-header" data-compact-header>
      <div className="pm-title-row">
        <button type="button" className="pm-back-icon ui-press" onClick={onBack} aria-label={backLabel} title={backLabel}><ChevronLeft size={22} aria-hidden="true"/></button>
        <h2 ref={heading} tabIndex={-1}>{name}</h2>
        <ManagementActions label={kind === 'project' ? (zh ? '更多專案操作' : 'More project actions') : (zh ? '更多歌單操作' : 'More setlist actions')} actions={actions}/>
      </div>
      <p className="pm-header-note">{meta}</p>
    </header>
    <div className="pm-scroll" data-project-scroll>
      <div data-project-management-detail={kind === 'project' ? id : undefined} data-members-detail={kind}>
        <section className='pm-section' aria-labelledby={headingId} data-project-sharing-id={kind === 'project' ? id : undefined} aria-busy={membersLoading}>
          <div className='pm-section-heading'><h3 id={headingId}>{sectionTitle}{canViewMembers && <span>{membersLoading && !memberStatus ? '…' : participants.length}</span>}</h3>
            <div className='pm-section-actions'>{canViewMembers && <button type='button' className='pm-icon-button' aria-label={zh ? '重新整理成員' : 'Refresh members'} disabled={membersLoading} onClick={onRefresh}><RefreshCw size={16} /></button>}{canShare && <button type='button' className='pm-text-button ui-press' disabled={sharing} onClick={onShare}><Share2 size={15} />{sharing ? (zh ? '準備中…' : 'Preparing…') : (zh ? '邀請' : 'Invite')}</button>}</div>
          </div>
          {!canViewMembers ? <p className='pm-message'>{zh ? '目前無法查看共享成員。' : 'Shared members are unavailable.'}</p>
            : membersError ? <p role='alert' className='pm-message pm-error'>{zh ? '無法載入成員。請重新整理再試。' : 'Members could not be loaded. Refresh to retry.'}</p>
            : membersLoading && !memberStatus ? <div role='status' className='pm-loading'>{zh ? '正在載入成員…' : 'Loading members…'}</div>
            : <>
              <MemberRoster language={language} kind={kind} id={id} participants={participants} canManage={canManage} appointmentAccess={appointmentAccess}
                busy={membersLoading} onRoleChange={onRoleChange} onRemove={onRemove}
                onRevokeManager={onRevokeManager ? member => onRevokeManager(kind, id, member) : undefined}
                loadManagerCandidates={loadManagerCandidates} onAppointManager={onAppointManager}/>
              {participants.length === 0 && <p className='pm-message'>{zh ? (kind === 'project' ? '尚無共享成員。邀請團員加入，一起使用專案歌單。' : '尚無共享成員。邀請團員加入這份歌單。') : (kind === 'project' ? 'No shared members yet. Invite your team to use this project’s setlists.' : 'No shared members yet. Invite your team to this setlist.')}</p>}
            </>}
        </section>
      </div>
    </div>
  </div>;
}

interface Props extends ScopedManagerAppointmentActions {
  language: AppLanguage;
  projects: Project[];
  joinedProjects: JoinedProject[];
  setlists: Setlist[];
  project: Project | null;
  showArchived: boolean;
  archivedOnly?: boolean;
  archivedCount: number;
  canCreate: boolean;
  canManage: (project: Project) => boolean;
  canShare: (project: Project) => boolean;
  canViewMembers: boolean;
  memberStatus: ProjectShareStatus | null;
  allowLegacyManagement?: boolean;
  membersLoading: boolean;
  membersError: boolean;
  sharing: boolean;
  indexBackLabel?: string;
  projectBackLabel?: string;
  onBack: () => void;
  onInspect: (id: string | null) => void;
  onCreate: () => void;
  onToggleArchived: () => void;
  onOpenProject: (id: string) => void;
  onOpenJoinedProject: (id: string) => void;
  onOpenSetlist: (id: string) => void;
  onRename: (project: Project) => void;
  onArchive: (project: Project) => void;
  onDelete: (project: Project) => void;
  onShare: (project: Project) => void;
  onRefreshMembers: (id: string) => void;
  onRoleChange: (project: Project, member: ShareParticipant, role: SharedMemberRole) => Promise<void>;
  onRemoveMember: (project: Project, member: ShareParticipant) => void;
  onRevokeManager?: (kind: 'project' | 'setlist', id: string, member: ShareParticipant) => void;
  pinnedProjectIds?: ReadonlySet<string>;
  onTogglePin?: (projectId: string) => void;
}

export default function ProjectManagementPanel(props: Props) {
  const { language, projects, joinedProjects, setlists, project, memberStatus, membersLoading, membersError, canViewMembers } = props;
  const zh = language === 'zh';
  const scroll = useRef<HTMLDivElement>(null), heading = useRef<HTMLHeadingElement>(null);
  const rows = useRef(new Map<string, HTMLButtonElement>());
  const previousProject = useRef<string | null>(null), indexScrollTop = useRef(0);

  useLayoutEffect(() => {
    const previous = previousProject.current;
    if (project?.id === previous) return;
    if (!project && previous) { if (scroll.current) scroll.current.scrollTop = indexScrollTop.current; (rows.current.get(previous) ?? heading.current)?.focus({ preventScroll: true }); }
    previousProject.current = project?.id ?? null;
  }, [project?.id]);
  const inspect = (id: string) => { indexScrollTop.current = scroll.current?.scrollTop ?? 0; props.onInspect(id); };
  const countSetlists = (id: string) => setlists.filter(item => item.projectId === id && !item.archived).length;
  const projectSetlists = project ? setlists.filter(item => item.projectId === project.id && !item.archived) : [];
  const projectActions: Action[] = project ? [
    { label: zh ? '開啟專案歌單' : 'Open project setlists', icon: <ExternalLink size={16} />, run: () => props.onOpenProject(project.id) },
    ...(props.onTogglePin && !project.archived ? [{ label: props.pinnedProjectIds?.has(project.id) ? (zh ? '取消置頂' : 'Unpin project') : (zh ? '置頂專案' : 'Pin project'), icon: props.pinnedProjectIds?.has(project.id) ? <PinOff size={16}/> : <Pin size={16}/>, run: () => props.onTogglePin?.(project.id) }] : []),
    ...(props.canManage(project) ? [
      { label: zh ? '重新命名' : 'Rename', icon: <Edit3 size={16} />, run: () => props.onRename(project) },
      { label: project.archived ? (zh ? '取消歸檔' : 'Unarchive') : (zh ? '歸檔專案' : 'Archive project'), icon: project.archived ? <ArchiveRestore size={16} /> : <Archive size={16} />, run: () => props.onArchive(project) },
      { label: zh ? '刪除專案' : 'Delete project', icon: <Trash2 size={16} />, run: () => props.onDelete(project), danger: true }
    ] : [])
  ] : [];
  if (project) return <MembersPanel key={project.id} language={language} kind="project" id={project.id} name={project.name}
    meta={String(projectSetlists.length) + (zh ? ' 份歌單' : ' setlists') + (project.archived ? (zh ? ' · 已歸檔' : ' · Archived') : '')}
    actions={projectActions} backLabel={props.projectBackLabel ?? (props.archivedOnly ? (zh ? '返回已歸檔專案' : 'Back to archived projects') : (zh ? '返回專案管理' : 'Back to project management'))} onBack={() => props.onInspect(null)}
    canViewMembers={canViewMembers} allowLegacyManagement={props.allowLegacyManagement} canShare={props.canShare(project)} memberStatus={memberStatus} membersLoading={membersLoading}
    loadManagerCandidates={props.loadManagerCandidates} onAppointManager={props.onAppointManager} onRevokeManager={props.onRevokeManager}
    membersError={membersError} sharing={props.sharing} onRefresh={() => props.onRefreshMembers(project.id)} onShare={() => props.onShare(project)}
    onRoleChange={(member, role) => props.onRoleChange(project, member, role)} onRemove={member => props.onRemoveMember(project, member)}/>;
  return <div lang={zh ? 'zh-Hant' : 'en'} className='project-manager' data-project-management>
    <header className='pm-header' data-compact-header>
      <div className='pm-title-row'>
        <button type='button' className='pm-back-icon ui-press' onClick={props.onBack} aria-label={props.indexBackLabel ?? (zh ? '返回專案與歌單' : 'Back to projects and setlists')}
          title={props.indexBackLabel ?? (zh ? '返回專案與歌單' : 'Back to projects and setlists')}><ChevronLeft size={22} aria-hidden="true"/></button>
        <h2 ref={heading} tabIndex={-1}>{props.archivedOnly ? (zh ? '已歸檔專案' : 'Archived projects') : (zh ? '專案管理' : 'Project management')}</h2>
        {props.canCreate && !props.archivedOnly && <button type='button' className='pm-new-button' onClick={props.onCreate}><Plus size={16}/>{zh ? '新增' : 'New'}</button>}
      </div>
      <p className='pm-header-note'>{props.archivedOnly ? (zh ? '選擇專案以取消歸檔。' : 'Choose a project to restore.') : (zh ? '選擇專案，管理成員與歌單。' : 'Choose a project to manage members and setlists.')}</p>
    </header>
    <div ref={scroll} data-project-scroll className='pm-scroll'>
        <section className='pm-section' aria-label={zh ? '我的專案' : 'My projects'}>
          <div className='pm-section-heading'><h3>{props.archivedOnly ? (zh ? '已歸檔' : 'Archived') : (zh ? '我的專案' : 'My projects')}<span>{projects.length}</span></h3></div>
          <ul className='pm-list'>{projects.map(item => <li key={item.id} data-project-id={item.id}><button type='button' ref={node => { if(node) rows.current.set(item.id,node); else rows.current.delete(item.id); }} className='pm-list-row' onClick={() => inspect(item.id)}><span className='pm-row-copy'><strong>{item.name}</strong><small>{countSetlists(item.id)}{zh ? ' 份歌單' : ' setlists'}{item.archived ? (zh ? ' · 已歸檔' : ' · Archived') : ''}</small></span><ChevronRight size={17}/></button></li>)}</ul>
          {!projects.length && <p className='pm-message'>{zh ? '尚無專案。新增專案，將不同聚會的歌單與成員集中管理。' : 'No projects yet. Create one to organize service setlists and members.'}</p>}
          {props.archivedCount > 0 && !props.archivedOnly && <button type='button' className='pm-archive-toggle' aria-pressed={props.showArchived} onClick={props.onToggleArchived}><Archive size={15}/>{props.showArchived ? (zh ? '隱藏已歸檔專案' : 'Hide archived projects') : (zh ? '顯示已歸檔專案' : 'Show archived projects')}{' (' + props.archivedCount + ')'}</button>}
        </section>
        {joinedProjects.length > 0 && !props.archivedOnly && <section className='pm-section'><div className='pm-section-heading'><h3>{zh ? '與我共享' : 'Shared with me'}<span>{joinedProjects.length}</span></h3></div><ul className='pm-list'>{joinedProjects.map(item=><li key={item.id}><button type='button' className='pm-list-row' onClick={()=>props.onOpenJoinedProject(item.id)}><span className='pm-row-copy'><strong>{item.name}</strong><small>{item.setlists.filter(list=>!list.archived).length}{zh ? ' 份歌單 · 已加入' : ' setlists · Joined'}</small></span><ChevronRight size={17}/></button></li>)}</ul></section>}
    </div>
  </div>;
}
