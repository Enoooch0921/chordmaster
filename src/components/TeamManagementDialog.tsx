import { useNativeDialogMotion } from '../hooks/useNativeDialogMotion';
import { useSlidingIndicator } from '../hooks/useSlidingIndicator';
import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Check, ChevronDown, Copy, LoaderCircle, Mail, Search, UserMinus, UserPlus, X } from 'lucide-react';
import { EDITABLE_TEAM_ROLES, TEAM_ROLES, canManageTeamMember, getAssignableTeamRoles, getTeamRoleDescription, getTeamRoleLabel } from '../constants/teamRoles';
import type { AppLanguage, LibraryRole, TeamInvite, TeamManagementSnapshot, TeamMember } from '../types';
import TeamScopeDetails from './TeamScopeDetails';
import ScopeAssignments from './ScopeAssignments';
import TeamPermissionDashboard, { type ResourceSelection, type TeamPermissionDashboardData } from './TeamPermissionDashboard';
import './TeamManagementDialog.css';

type DashboardSection = 'people' | 'permissions' | 'invites' | 'owner';

interface TeamManagementDialogProps {
  language: AppLanguage;
  teamName: string;
  dashboard?: TeamPermissionDashboardData;
  ownerSettings?: ReactNode;
  ownerActionBusy?: boolean;
  initialView?: DashboardSection;
  currentUserRole: LibraryRole;
  snapshot: TeamManagementSnapshot | null;
  loading: boolean;
  error: string | null;
  inviteEmail: string;
  inviteRole: Exclude<LibraryRole, 'owner'>;
  inviteShareUrl: string | null;
  creatingInvite: boolean;
  updatingUserId: string | null;
  onClose: () => void;
  onRetry: () => void;
  onEmailChange: (email: string) => void;
  onRoleChange: (role: Exclude<LibraryRole, 'owner'>) => void;
  onCreateInvite: () => Promise<void>;
  onCopyUrl: (url: string) => Promise<boolean>;
  onCopyInvite: (invite: TeamInvite) => Promise<boolean>;
  onRevokeInvite: (inviteId: string) => Promise<void>;
  onUpdateRole: (userId: string, role: Exclude<LibraryRole, 'owner'>) => Promise<void>;
  onRemoveMember: (userId: string) => Promise<void>;
}

type DirectoryRole = LibraryRole | 'project_manager';
const memberDirectoryRoles = (member: TeamMember): DirectoryRole[] => {
  if (member.role === 'owner' || member.role === 'admin') return [member.role];
  const roles: DirectoryRole[] = [];
  if (member.role === 'editor') roles.push('editor');
  if (member.scope?.projects.length) roles.push('project_manager');
  if (member.scope?.setlists.some(list => list.access === 'assigned')) roles.push('setlist_manager');
  return roles.length ? roles : [member.role];
};

function TeamRoleGuide({ language }: { language: AppLanguage }) {
  const zh = language === 'zh';
  return (
    <details className="ui-details group border-t border-stone-100">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-[11px] text-stone-500 hover:text-stone-800 [&::-webkit-details-marker]:hidden">
        <ChevronDown size={12} className="ui-motion-chevron group-open:rotate-180" />{zh ? '權限說明' : 'About roles'}
      </summary>
      <dl className="space-y-3 pb-4 text-xs leading-5">{TEAM_ROLES.map((role) => <div key={role} className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3"><dt className="font-medium text-stone-700">{getTeamRoleLabel(role, language)}</dt><dd className="text-stone-500">{getTeamRoleDescription(role, language)}</dd></div>)}</dl>
      <dl className="space-y-3 pb-4 text-xs leading-5">
        <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3"><dt className="font-medium text-stone-700">{zh ? '專案管理員' : 'Project Manager'}</dt><dd className="text-stone-500">{zh ? '可建立、編輯及刪除該專案下的歌單，並任免歌單管理員。' : 'Manages setlists in the project and appoints or removes their managers.'}</dd></div>
        <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3"><dt className="font-medium text-stone-700">{getTeamRoleLabel('setlist_manager', language)}</dt><dd className="text-stone-500">{getTeamRoleDescription('setlist_manager', language)}</dd></div>
      </dl>
    </details>
  );
}

export default function TeamManagementDialog(props: TeamManagementDialogProps) {
  const {
    language, teamName, currentUserRole, snapshot, loading, error, inviteEmail, inviteRole,
    inviteShareUrl, creatingInvite, updatingUserId, onClose, onRetry,
    onEmailChange, onRoleChange, onCreateInvite, onCopyUrl, onCopyInvite,
    onRevokeInvite, onUpdateRole, onRemoveMember,
  } = props;
  const zh = language === 'zh';
  const dialogRef = useRef<HTMLDialogElement>(null);
  const actionInFlight = useRef(false);
  const titleId = useId();
  const emailId = useId();
  const roleId = useId();
  const [requestedView, setView] = useState<'members' | 'invites' | 'invite' | 'permissions' | 'owner'>(
    props.initialView === 'people' || !props.initialView ? 'members' : props.initialView
  );
  const [selectedResource, setSelectedResource] = useState<ResourceSelection | null>(null);
  // Whose scope picker opens on its own (just made a setlist manager).
  const [assigningUserId, setAssigningUserId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<DirectoryRole | 'all'>('all');
  const [pendingActionId, setPendingActionId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const canManage = currentUserRole === 'owner' || currentUserRole === 'admin';
  const dashboardAvailable = Boolean(canManage && props.dashboard);
  const ownerAvailable = currentUserRole === 'owner' && Boolean(props.ownerSettings);
  const view = (requestedView === 'permissions' && !dashboardAvailable) || (requestedView === 'owner' && !ownerAvailable) ? 'members' : requestedView;
  const showingPermissions = dashboardAvailable && view === 'permissions';
  const showingOwner = ownerAvailable && view === 'owner';
  const showingDirectory = !showingPermissions && !showingOwner;
  const members = snapshot?.members ?? [];
  const invites = snapshot?.invites ?? [];
  const busy = Boolean(props.ownerActionBusy) || creatingInvite || Boolean(updatingUserId) || pendingActionId !== null;
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const matchesQuery = (name: string, email: string) => `${name} ${email}`.toLocaleLowerCase().includes(normalizedQuery);
  const visibleMembers = members.filter((member) => (roleFilter === 'all' || memberDirectoryRoles(member).includes(roleFilter)) && matchesQuery(member.name, member.email));
  const visibleInvites = invites.filter((invite) => (roleFilter === 'all' || invite.role === roleFilter) && matchesQuery('', invite.email));
  const directoryEntries = view === 'invites' ? invites : members;
  const directoryRoles: readonly DirectoryRole[] = view === 'invites' ? EDITABLE_TEAM_ROLES
    : ['owner', 'admin', 'project_manager', 'setlist_manager', 'editor', 'viewer'];
  const directoryLabel = (role: DirectoryRole) => role === 'project_manager'
    ? (zh ? '專案管理員' : 'Project Manager') : getTeamRoleLabel(role, language);
  const hasDirectoryFilter = Boolean(query.trim()) || roleFilter !== 'all';
  const assignableRoles = getAssignableTeamRoles(currentUserRole);
  const creating = creatingInvite || pendingActionId === 'create-invite';

  useNativeDialogMotion(dialogRef, 'modal');
  const viewRef = useRef<HTMLDivElement>(null);
  const sectionNav = useRef<HTMLElement>(null);
  const directoryTabs = useRef<HTMLElement>(null);
  const section = showingPermissions ? 'permissions' : showingOwner ? 'owner' : 'directory';
  const sectionThumb = useSlidingIndicator(sectionNav, section);
  const tabBar = useSlidingIndicator(directoryTabs, view);
  // Panels slide in from the side of the tab you moved toward.
  const sectionOrder = ['directory', 'permissions', 'owner'];
  const lastSection = useRef(section);
  const sectionDirection = sectionOrder.indexOf(section) < sectionOrder.indexOf(lastSection.current) ? 'back' : 'forward';
  useLayoutEffect(() => { lastSection.current = section; }, [section]);

  const runAction = async (id: string, action: () => Promise<void>) => {
    if (actionInFlight.current || busy || loading) return;
    actionInFlight.current = true;
    setActionError(null);
    setPendingActionId(id);
    try { await action(); } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : (zh ? '無法儲存變更，請再試一次。' : 'Unable to save changes. Please try again.'));
    } finally {
      actionInFlight.current = false;
      setPendingActionId(null);
    }
  };

  const copyLink = async (id: string, action: () => Promise<boolean>) => {
    setCopyError(null);
    setCopiedId(null);
    try {
      if (await action()) setCopiedId(id);
      else setCopyError(zh ? '無法複製連結，請再試一次。' : 'Unable to copy the link. Please try again.');
    } catch {
      setCopyError(zh ? '無法複製連結，請再試一次。' : 'Unable to copy the link. Please try again.');
    }
  };

  return createPortal(
    <dialog ref={dialogRef} aria-labelledby={titleId} aria-modal="true" aria-busy={busy || loading}
      onKeyDown={(event) => event.stopPropagation()}
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
      className="fixed inset-0 m-auto h-[100dvh] max-h-[100dvh] w-full max-w-none overflow-hidden border-0 bg-white p-0 text-stone-900 shadow-2xl backdrop:bg-stone-950/38 sm:h-[min(680px,90dvh)] sm:max-h-[90dvh] sm:w-[calc(100%-1.5rem)] sm:max-w-[640px] sm:rounded-3xl sm:border sm:border-stone-200"
    >
      <div ref={viewRef} className="flex h-full min-h-0 flex-col pt-[env(safe-area-inset-top)]">
        <header className="flex shrink-0 items-center gap-3 px-4 pb-2 pt-4 sm:px-6">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="truncate text-xl font-semibold tracking-tight" title={teamName}>{teamName}</h2>
            <p className="mt-1 text-xs text-stone-500">{zh ? '你的身份：' : 'Your role: '}<span className="font-medium text-stone-700">{getTeamRoleLabel(currentUserRole, language)}</span>{canManage ? (zh ? ' · 可管理全團隊' : ' · Manages the whole team') : ''}</p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} autoFocus aria-label={zh ? '關閉團隊管理' : 'Close team management'} className="ui-press flex size-11 shrink-0 items-center justify-center rounded-full text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700 disabled:opacity-40"><X size={19} /></button>
        </header>

        {(dashboardAvailable || ownerAvailable) && <nav ref={sectionNav} aria-label={zh ? '權限儀表板導覽' : 'Permissions dashboard navigation'} className="tm-segmented mx-4 mb-2 shrink-0 sm:mx-6">
          <span ref={sectionThumb} className="tm-thumb" aria-hidden="true"/>
          {([
            ['members', zh ? '人員與邀請' : 'People and invites', showingDirectory],
            ...(dashboardAvailable ? [['permissions', zh ? '專案與歌單' : 'Projects and setlists', showingPermissions] as const] : []),
            ...(ownerAvailable ? [['owner', zh ? '擁有者設定' : 'Owner settings', showingOwner] as const] : []),
          ] as const).map(([target, label, active]) => <button type="button" key={target} aria-pressed={active} disabled={busy}
            onClick={() => setView(target)}>{label}</button>)}
        </nav>}

        {error || actionError || copyError ? <div role="alert" className="mx-4 mb-2 max-h-28 shrink-0 overflow-y-auto rounded-md bg-rose-50 px-3 py-2 text-xs leading-5 text-rose-700 sm:mx-6">
          <p className="whitespace-pre-line break-words">{error || actionError || copyError}</p>
          {error ? <button type="button" onClick={onRetry} disabled={loading || busy} className="min-h-11 font-medium underline">{zh ? '重新載入' : 'Try again'}</button> : null}
        </div> : null}

        <div key={section} className="tm-panel flex min-h-0 flex-1 flex-col" data-direction={sectionDirection}>
        {showingPermissions && props.dashboard && <TeamPermissionDashboard language={language} data={props.dashboard} selection={selectedResource} onSelect={setSelectedResource}/>}
        {showingOwner && <section aria-label={zh ? '擁有者設定' : 'Owner settings'} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 sm:px-6">{props.ownerSettings}</section>}
        {showingDirectory && <><section aria-label={zh ? '團隊名單' : 'Team directory'} className={`${view === 'invite' ? 'hidden' : 'flex'} min-h-0 flex-auto flex-col`}>
          <div className="flex shrink-0 items-center justify-between gap-2 px-4 sm:px-6">
            <nav ref={directoryTabs} aria-label={zh ? '名單分類' : 'Directory views'} className="tm-tabs">
              <span ref={tabBar} className="tm-tab-bar" aria-hidden="true"/>
              {(['members', 'invites'] as const).map((tab) => <button key={tab} type="button" aria-pressed={view === tab}
                onClick={() => { setView(tab); if (tab === 'invites' && roleFilter !== 'viewer' && roleFilter !== 'editor') setRoleFilter('all'); }}
                className="ui-press">
                {tab === 'members' ? (zh ? '成員' : 'Members') : (zh ? '待接受' : 'Pending')}<span>{tab === 'members' ? members.length : invites.length}</span>
              </button>)}
            </nav>
            <button type="button" onClick={() => setView('invite')} disabled={busy || loading || !canManage} className="ui-press inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full bg-indigo-600 px-3.5 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:opacity-40"><UserPlus size={15} />{zh ? '邀請' : 'Invite'}</button>
          </div>

          <div className="shrink-0 px-4 pb-1 pt-2 sm:px-6"><div className="tm-search">
              <Search size={16} className="shrink-0 text-stone-400" />
              <input aria-label={zh ? '搜尋成員或邀請' : 'Search members or invitations'} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={zh ? '搜尋姓名、信箱' : 'Search name or email'} />
              {query ? <button type="button" aria-label={zh ? '清除搜尋' : 'Clear search'} onClick={() => setQuery('')} className="flex size-8 shrink-0 items-center justify-center rounded-full text-stone-400 hover:bg-stone-200/60 hover:text-stone-700"><X size={14} /></button> : null}
            <div className="tm-filter">
              <select aria-label={zh ? '權限篩選' : 'Filter by role'} value={roleFilter} onChange={(event) => setRoleFilter(event.target.value as DirectoryRole | 'all')}>
                <option value="all">{zh ? '全部權限' : 'All roles'} ({directoryEntries.length})</option>
                {directoryRoles.map((role) => <option key={role} value={role}>{directoryLabel(role)} ({view === 'invites' ? invites.filter(entry => entry.role === role).length : members.filter(entry => memberDirectoryRoles(entry).includes(role)).length})</option>)}
              </select>
              <ChevronDown size={12} />
            </div>
          </div></div>

          <div className="min-h-0 flex-auto overflow-y-auto overscroll-contain px-4 sm:px-6">
            {loading && !snapshot ? <div role="status" className="flex items-center justify-center gap-2 py-10 text-sm text-stone-500"><LoaderCircle size={16} className="animate-spin" />{zh ? '載入成員…' : 'Loading members…'}</div> : null}
            {snapshot && ((view === 'invites' && invites.length > 0 && visibleInvites.length === 0) || (view === 'members' && visibleMembers.length === 0)) ? <div className="py-8 text-center text-xs text-stone-500"><p>{zh ? '沒有符合的成員或邀請' : 'No matching members or invitations'}</p>{hasDirectoryFilter ? <button type="button" onClick={() => { setQuery(''); setRoleFilter('all'); }} className="mt-1 min-h-11 px-3 text-stone-800 underline underline-offset-4">{zh ? '清除篩選' : 'Clear filters'}</button> : null}</div> : null}
            {snapshot && view === 'members' ? <ul className="tm-list">
              {visibleMembers.map((member, index) => {
                const editable = canManageTeamMember(currentUserRole, member.role);
                const updating = updatingUserId === member.userId || pendingActionId === member.userId;
                const scopedRoles = memberDirectoryRoles(member).filter(role => role === 'project_manager' || role === 'setlist_manager');
                const name = member.name || member.email;
                return <li key={member.userId} className="tm-row" style={{ '--i': index } as CSSProperties}>
                  <div className="flex min-w-0 items-center gap-3">
                    {member.picture ? <img src={member.picture} alt="" className="tm-avatar object-cover" loading="lazy"/> : <span aria-hidden="true" className="tm-avatar">{name.slice(0, 1).toLocaleUpperCase()}</span>}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-stone-800" title={name}>{name}</p>
                      {member.name ? <p className="mt-0.5 truncate text-xs text-stone-500" title={member.email}>{member.email}</p> : null}
                    </div>
                    <div className="flex shrink-0 items-center">
                      {editable ? <div className="tm-role">
                        <select value={member.role} aria-label={zh ? `調整 ${name} 的權限` : `Change role for ${name}`} disabled={busy || loading}
                          onChange={(event) => {
                            const nextRole = event.target.value as Exclude<LibraryRole, 'owner'>;
                            if (nextRole !== member.role && canManageTeamMember(currentUserRole, member.role) && assignableRoles.includes(nextRole)) {
                              // A setlist manager is only useful once you pick their setlists.
                              if (nextRole === 'setlist_manager' && dashboardAvailable) setAssigningUserId(member.userId);
                              void runAction(member.userId, () => onUpdateRole(member.userId, nextRole));
                            }
                          }}
                          >
                          {assignableRoles.map((role) => <option key={role} value={role}>{getTeamRoleLabel(role, language)}</option>)}
                        </select>
                        <ChevronDown size={13} />
                      </div> : <span className="tm-role" title={member.role === 'owner' ? (zh ? '擁有者權限受到保護。' : 'The owner is protected.') : (zh ? '只有團隊擁有者可以調整總管理員。' : 'Only the owner can change administrators.')}><span>{getTeamRoleLabel(member.role, language)}</span></span>}
                      {editable ? <button type="button" disabled={busy || loading} aria-label={zh ? `移除 ${name}` : `Remove ${name}`} title={zh ? '移除成員' : 'Remove member'} onClick={() => void runAction(member.userId, () => onRemoveMember(member.userId))} className="ui-press tm-icon-action">{updating ? <LoaderCircle size={15} className="animate-spin text-stone-500" /> : <UserMinus size={15} />}</button> : <span className="w-10" aria-hidden="true" />}
                    </div>
                  </div>
                  <div className="pl-12 pr-1 pt-0.5">
                    {scopedRoles.length > 0 && <p className="mb-0.5 text-xs font-semibold text-indigo-700">{scopedRoles.map(directoryLabel).join(' · ')}</p>}
                    {dashboardAvailable && props.dashboard && editable && member.scope && member.role !== 'admin'
                      ? <ScopeAssignments key={member.userId + (assigningUserId === member.userId ? ':open' : '')} language={language} member={member} data={props.dashboard} disabled={busy || loading}
                          defaultOpen={assigningUserId === member.userId}
                          onOpenResource={(kind, id) => { setSelectedResource({kind,id}); setView('permissions'); }}/>
                      : <TeamScopeDetails language={language} role={member.role} scope={member.scope}
                          onOpenResource={dashboardAvailable ? (kind, id) => { setSelectedResource({kind,id}); setView('permissions'); } : undefined}/>}</div>
                </li>;
              })}
            </ul> : null}
            {snapshot && view === 'invites' ? invites.length === 0 ? <p className="py-10 text-center text-xs text-stone-500">{zh ? '沒有待接受的邀請' : 'No pending invitations'}</p> : <ul className="tm-list">
              {visibleInvites.map((invite, index) => <li key={invite.id} className="tm-row flex min-w-0 flex-wrap items-center gap-x-3" style={{ '--i': index } as CSSProperties}>
                <span aria-hidden="true" className="tm-avatar" data-tone="invite"><Mail size={16}/></span>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-stone-800" title={invite.email}>{invite.email}</p><p className="mt-0.5 text-xs text-stone-500">{getTeamRoleLabel(invite.role, language)} · {zh ? '等待接受' : 'Waiting to accept'}</p></div>
                <div className="flex shrink-0 items-center gap-1">
                  <button type="button" onClick={() => void copyLink(invite.id, () => onCopyInvite(invite))} className="ui-press inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-indigo-700 hover:bg-indigo-50">{copiedId === invite.id ? <Check size={14} /> : <Copy size={14} />}{copiedId === invite.id ? (zh ? '已複製' : 'Copied') : (zh ? '複製連結' : 'Copy link')}</button>
                  <button type="button" onClick={() => void runAction(invite.id, () => onRevokeInvite(invite.id))} disabled={busy || loading || !canManage} className="ui-press inline-flex min-h-11 items-center rounded-full px-3 text-xs text-stone-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40">{pendingActionId === invite.id ? <LoaderCircle size={14} className="animate-spin" /> : (zh ? '取消邀請' : 'Cancel invite')}</button>
                </div>
              </li>)}
            </ul> : null}
            <TeamRoleGuide language={language} />
          </div>
        </section>

        <aside aria-label={zh ? '邀請新成員' : 'Invite a member'} className={`${view === 'invite' ? 'flex' : 'hidden'} min-h-0 flex-auto flex-col overflow-y-auto overscroll-contain px-4 pb-3 sm:px-6`}>
          <button type="button" onClick={() => setView('members')} className="inline-flex min-h-11 w-fit items-center gap-1.5 text-xs text-stone-500 hover:text-stone-800"><ArrowLeft size={14} />{zh ? '返回成員名單' : 'Back to members'}</button>
          <h3 className="mt-1 text-sm font-semibold">{zh ? '邀請新成員' : 'Invite a member'}</h3>
          <p className="mt-1 text-xs leading-5 text-stone-500">{zh ? '填寫對方的登入信箱，再分享邀請連結。' : 'Enter their sign-in email, then share the invitation link.'}</p>
          <form onSubmit={(event) => { event.preventDefault(); if (canManage && inviteEmail.trim() && EDITABLE_TEAM_ROLES.includes(inviteRole)) void runAction('create-invite', onCreateInvite); }} className="mb-4 mt-4 space-y-3">
            <div><label htmlFor={emailId} className="block text-xs font-medium text-stone-600">{zh ? '電子郵件' : 'Email address'}</label><input id={emailId} type="email" required autoComplete="off" autoCapitalize="none" spellCheck={false} value={inviteEmail} onChange={(event) => onEmailChange(event.target.value)} placeholder="name@gmail.com" disabled={busy || loading} className="mt-1.5 h-11 w-full rounded-lg border border-stone-200 bg-white px-3 text-base outline-none placeholder:text-stone-300 focus:border-stone-500 disabled:opacity-50" /></div>
            <div><label htmlFor={roleId} className="block text-xs font-medium text-stone-600">{zh ? '成員權限' : 'Member role'}</label><select id={roleId} value={inviteRole} onChange={(event) => onRoleChange(event.target.value as Exclude<LibraryRole, 'owner'>)} disabled={busy || loading} className="mt-1.5 h-11 w-full rounded-lg border border-stone-200 bg-white px-3 text-sm text-stone-700 outline-none focus:border-stone-500 disabled:opacity-50">{EDITABLE_TEAM_ROLES.map((role) => <option key={role} value={role}>{getTeamRoleLabel(role, language)}</option>)}</select><p className="mt-2 text-xs leading-5 text-stone-500">{getTeamRoleDescription(inviteRole, language)}</p></div>
            <button type="submit" disabled={busy || loading || !canManage || !inviteEmail.trim() || !EDITABLE_TEAM_ROLES.includes(inviteRole)} className="ui-press inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-35">{creating ? <LoaderCircle size={15} className="animate-spin" /> : <UserPlus size={15} />}{creating ? (zh ? '建立邀請中…' : 'Creating invite…') : (zh ? '建立邀請連結' : 'Create invite link')}</button>
          </form>
          {inviteShareUrl ? <div role="status" className="mb-4 border-l-2 border-stone-300 pl-3 text-xs text-stone-600"><p className="flex items-center gap-1.5 font-medium"><Check size={14} />{zh ? '邀請連結已準備好' : 'Your invitation link is ready'}</p><button type="button" onClick={() => void copyLink(inviteShareUrl, () => onCopyUrl(inviteShareUrl))} className="inline-flex min-h-11 items-center gap-1.5 text-stone-800 underline underline-offset-4"><Copy size={13} />{copiedId === inviteShareUrl ? (zh ? '已複製' : 'Copied') : (zh ? '複製邀請連結' : 'Copy invite link')}</button></div> : null}
          <TeamRoleGuide language={language} />
        </aside></>}
        </div>
      </div>
    </dialog>, document.body,
  );
}
