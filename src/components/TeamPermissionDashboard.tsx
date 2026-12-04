import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronRight, Folder, ListMusic, Search, X } from 'lucide-react';
import { getTeamRoleLabel } from '../constants/teamRoles';
import { useContentSwitchMotion } from '../hooks/useContentSwitchMotion';
import { directShareRole, managerAppointmentAccess } from '../lib/sharedMemberAccess';
import { isTeamAdministrator } from '../lib/teamPermissions';
import type { AppLanguage, Project, ProjectShareStatus, Setlist, ShareParticipant } from '../types';
import './ProjectManagementPanel.css';
import ScopedManagerAppointment, { type ScopedManagerAppointmentActions } from './ScopedManagerAppointment';

export type ResourceKind = 'project' | 'setlist';
export type ResourceSelection = { kind: ResourceKind; id: string };

export interface TeamPermissionDashboardData extends Required<ScopedManagerAppointmentActions> {
  projects: ReadonlyArray<Pick<Project, 'id' | 'name' | 'archived'>>;
  setlists: ReadonlyArray<Pick<Setlist, 'id' | 'name' | 'projectId' | 'archived'>>;
  loadRoster: (kind: ResourceKind, id: string) => Promise<ProjectShareStatus>;
  onRevokeManager: (kind: ResourceKind, id: string, userId: string) => Promise<void>;
}

type Resource = ResourceSelection & { name: string; archived?: boolean; parent?: string };
const actionStyle = 'ui-press min-h-11 rounded-md px-2 text-sm font-medium text-indigo-800 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600 disabled:opacity-45';

function ResourceRoster({ resource, data, language, onBack }: {
  resource: Resource; data: TeamPermissionDashboardData; language: AppLanguage; onBack: () => void;
}) {
  const zh = language === 'zh';
  const { id, kind } = resource;
  const scope = kind === 'project' ? (zh ? '專案' : 'Project') : (zh ? '歌單' : 'Setlist');
  const [roster, setRoster] = useState<ProjectShareStatus | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [revoking, setRevoking] = useState<ShareParticipant | null>(null);
  const [saving, setSaving] = useState(false);
  const [mutationError, setMutationError] = useState(false);
  const [notice, setNotice] = useState('');
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const revokeTrigger = useRef<HTMLButtonElement | null>(null);
  const pending = useRef(false);
  const load = useEffectEvent(() => data.loadRoster(kind, id));

  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  useLayoutEffect(() => { if (revoking) cancel.current?.focus({ preventScroll: true }); }, [revoking]);
  useEffect(() => {
    let active = true;
    void load().then(status => { if (active) setRoster(status); }, () => { if (active) setLoadFailed(true); });
    return () => { active = false; };
  }, [id, kind, revision]);

  function refresh() {
    setLoadFailed(false);
    setRoster(null);
    setRevision(value => value + 1);
  }

  async function revoke() {
    if (!revoking || pending.current) return;
    pending.current = true;
    setSaving(true);
    setMutationError(false);
    try {
      await data.onRevokeManager(kind, id, revoking.userId);
      const name = revoking.name || revoking.email;
      setNotice(zh ? `已解除${name}在「${resource.name}」的管理職務。` : `${name} no longer manages “${resource.name}”.`);
      setRevoking(null);
      refresh();
      heading.current?.focus({ preventScroll: true });
    } catch {
      setMutationError(true);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  const canAppoint = managerAppointmentAccess(roster, kind) === true;
  const participants = roster?.participants ?? [];
  return <section aria-labelledby={headingId}>
    <button type="button" className={actionStyle} onClick={onBack} disabled={saving}>
      <ArrowLeft size={15} aria-hidden="true" className="mr-1 inline"/>{zh ? '返回專案與歌單' : 'Back to projects and setlists'}
    </button>
    <div className="mb-3 border-b border-stone-200 pb-3">
      <p className="text-xs leading-5 text-stone-500">{scope}{resource.parent ? ' · ' + resource.parent : ''}{resource.archived ? (zh ? ' · 已歸檔' : ' · Archived') : ''}</p>
      <h3 id={headingId} ref={heading} tabIndex={-1} className="mt-1 break-words text-lg font-semibold text-stone-900 focus-visible:outline-2">{resource.name}</h3>
    </div>
    {notice && <p role="status" className="my-2 text-sm text-emerald-800">{notice}</p>}
    {canAppoint && !revoking && <ScopedManagerAppointment language={language} kind={kind} resourceId={id}
      loadManagerCandidates={data.loadManagerCandidates} onAppointManager={async (targetKind, targetId, userId) => {
        await data.onAppointManager(targetKind, targetId, userId);
        setNotice(zh ? `已更新「${resource.name}」的管理員。` : `Managers for “${resource.name}” have been updated.`);
        refresh();
        heading.current?.focus({ preventScroll: true });
      }}/>}
    <h4 className="mb-1 mt-4 text-sm font-semibold">{zh ? '成員與權限' : 'Members and permissions'}{roster && <span className="ml-2 font-normal tabular-nums text-stone-500">{participants.length}</span>}</h4>
    {loadFailed ? <div role="alert" className="text-sm text-rose-700">{zh ? '無法載入這份名單。' : 'The roster could not be loaded.'}<button type="button" className={actionStyle} onClick={refresh}>{zh ? '重新載入' : 'Retry'}</button></div>
      : !roster ? <p role="status" className="py-3 text-sm text-stone-500">{zh ? '正在載入成員…' : 'Loading members…'}</p>
      : !participants.length ? <p className="py-3 text-sm text-stone-500">{zh ? '目前沒有成員。' : 'No members yet.'}</p>
      : <ul className="divide-y divide-stone-100">{participants.map(member => {
        const name = member.name || member.email || (zh ? '共享成員' : 'Shared member');
        const global = member.teamRole && isTeamAdministrator(member.teamRole);
        const sources = member.sources ?? [];
        const inherited = kind === 'setlist' && sources.find(source => source.kind === 'project' && source.role === 'manager');
        const direct = directShareRole(member, kind, id);
        const label = (sourceKind: ResourceKind, manager: boolean) => sourceKind === 'project'
          ? (manager ? (zh ? '專案管理員' : 'Project manager') : (zh ? '專案唯讀' : 'Project viewer'))
          : (manager ? (zh ? '歌單管理員' : 'Setlist manager') : (zh ? '歌單唯讀' : 'Setlist viewer'));
        const other = sources.filter(source => source !== inherited && (source.kind !== kind || source.id !== id));
        return <li key={member.userId} className="py-2">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1 break-words">
              <p className="text-sm font-semibold text-stone-800">{name}</p>
              <div className="mt-1 space-y-0.5 text-xs leading-5 text-stone-600">
                {member.teamRole && member.teamRole !== 'viewer' && <p>{getTeamRoleLabel(member.teamRole,language)}{global && (zh ? ' · 全團隊' : ' · Entire team')}</p>}
                {!global && (inherited ? <p>{label('project',true)} · {zh ? '繼承自' : 'Via '}{inherited.name}</p> : direct && <p>{label(kind,direct === 'manager')}</p>)}
                {!global && other.map(source => <p key={source.kind + source.id}>{label(source.kind,source.role === 'manager')} · {source.name}</p>)}
              </div>
            </div>
            {canAppoint && !global && !inherited && direct === 'manager' &&
              <button type="button" className={actionStyle} disabled={Boolean(revoking)} aria-label={zh ? '解除' + name + '的管理職務' : 'Revoke manager role for ' + name}
                onClick={event => { revokeTrigger.current = event.currentTarget; setMutationError(false); setNotice(''); setRevoking(member); }}>{zh ? '解除職務' : 'Revoke role'}</button>}
          </div>
          {revoking?.userId === member.userId && <div role="group" aria-label={zh ? '確認解除管理職務' : 'Confirm role removal'} className="my-2 rounded-lg bg-rose-50 p-3 text-sm">
            <p className="break-words">{zh ? `解除${name}在「${resource.name}」的管理職務？` : `Remove ${name} as a manager of “${resource.name}”?`}</p>
            {mutationError && <p role="alert" className="mt-1 text-rose-700">{zh ? '解除失敗，請再試一次。' : 'Could not remove the role. Try again.'}</p>}
            <div className="mt-1 flex flex-wrap justify-end gap-2">
              <button ref={cancel} type="button" className={actionStyle} disabled={saving} onClick={() => {
                setRevoking(null); setMutationError(false);
                requestAnimationFrame(() => revokeTrigger.current?.focus());
              }}>{zh ? '取消' : 'Cancel'}</button>
              <button type="button" className="ui-press min-h-11 rounded-md px-3 text-sm font-semibold text-rose-800 hover:bg-rose-100" disabled={saving} onClick={() => void revoke()}>
                {saving ? (zh ? '解除中…' : 'Removing…') : (zh ? '確認解除' : 'Confirm removal')}
              </button>
            </div>
          </div>}
        </li>;
      })}</ul>}
  </section>;
}

export default function TeamPermissionDashboard({ language, data, selection, onSelect }: {
  language: AppLanguage; data: TeamPermissionDashboardData; selection: ResourceSelection | null;
  onSelect: (selection: ResourceSelection | null) => void;
}) {
  const zh = language === 'zh';
  const searchId = useId();
  const resultsId = useId();
  const [kind, setKind] = useState<ResourceKind>(selection?.kind ?? 'project');
  const [query, setQuery] = useState('');
  const resultRows = useRef(new Map<string,HTMLButtonElement>());
  const sweep = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const previous = useRef<ResourceSelection | null>(null);
  const projects = new Map(data.projects.map(project => [project.id,project.name]));
  const resources: Resource[] = [
    ...data.projects.map(project => ({...project,kind:'project' as const,name:project.name || (zh ? '未命名專案' : 'Untitled project')})),
    ...data.setlists.map(setlist => ({...setlist,kind:'setlist' as const,name:setlist.name || (zh ? '未命名歌單' : 'Untitled setlist'),
      parent:setlist.projectId ? projects.get(setlist.projectId) : (zh ? '未分類歌單' : 'Unfiled setlist')})),
  ];
  const selectedResource = selection && resources.find(resource => resource.kind === selection.kind && resource.id === selection.id);
  useContentSwitchMotion(sweep, selection ? selection.kind + selection.id : 'index', true);
  useLayoutEffect(() => {
    if (previous.current && !selection) {
      (resultRows.current.get(previous.current.kind + previous.current.id) ?? search.current)?.focus({preventScroll:true});
    }
    previous.current = selection;
  }, [selection]);

  const needle = query.trim().toLocaleLowerCase();
  const results = resources.filter(resource => resource.kind === kind && (resource.name + ' ' + (resource.parent ?? '')).toLocaleLowerCase().includes(needle));
  return <div ref={sweep} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 sm:px-6">
    {selectedResource ? <ResourceRoster key={selectedResource.kind + selectedResource.id} resource={selectedResource} onBack={() => onSelect(null)} data={data} language={language}/>
      : <section aria-label={zh ? '專案與歌單權限' : 'Project and setlist permissions'}>
        <div className="my-3 flex flex-wrap gap-2" role="group" aria-label={zh ? '資源類型' : 'Resource type'}>
          {(['project','setlist'] as const).map(type =>
            <button type="button" key={type} aria-pressed={kind === type} onClick={() => {setKind(type);setQuery('');}}
              className={'ui-press inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-medium ' + (kind === type ? 'border-indigo-200 bg-indigo-50 text-indigo-900' : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50')}>
              {type === 'project' ? <Folder size={16} aria-hidden="true"/> : <ListMusic size={16} aria-hidden="true"/>}
              {type === 'project' ? (zh ? '專案' : 'Projects') : (zh ? '歌單' : 'Setlists')}
              <span className="tabular-nums">{type === 'project' ? data.projects.length : data.setlists.length}</span>
            </button>)}
        </div>
        <label htmlFor={searchId} className="flex min-h-11 items-center gap-2 border-b border-stone-300 focus-within:border-indigo-600">
          <Search size={16} aria-hidden="true" className="shrink-0 text-stone-500"/>
          <span className="sr-only">{kind === 'project' ? (zh ? '搜尋專案' : 'Search projects') : (zh ? '搜尋歌單或所屬專案' : 'Search setlists or projects')}</span>
          <input id={searchId} ref={search} value={query} onChange={event => setQuery(event.target.value)} aria-controls={resultsId}
            placeholder={kind === 'project' ? (zh ? '搜尋專案名稱' : 'Search projects') : (zh ? '搜尋歌單或所屬專案' : 'Search setlists or projects')}
            className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none"/>
        </label>
        <p role="status" className="sr-only">{zh ? `找到 ${results.length} 筆` : `${results.length} results`}</p>
        {query && !results.length ? <button type="button" className={actionStyle} onClick={() => {setQuery('');search.current?.focus();}}><X size={14} aria-hidden="true" className="mr-1 inline"/>{zh ? '清除搜尋' : 'Clear search'}</button> : null}
        <ul id={resultsId} className="divide-y divide-stone-100">{results.map(resource => <li key={resource.id}>
          <button type="button" aria-label={[resource.name,resource.parent,resource.archived && (zh ? '已歸檔' : 'Archived')].filter(Boolean).join(' · ')}
            ref={node => { const key=resource.kind+resource.id; if(node) resultRows.current.set(key,node); else resultRows.current.delete(key); }}
            onClick={() => onSelect({kind:resource.kind,id:resource.id})} className="ui-press flex min-h-12 w-full items-center gap-3 rounded-md py-2 text-left hover:bg-stone-50 focus-visible:outline-indigo-600">
            <span className="min-w-0 flex-1 break-words"><span className="block text-sm font-semibold text-stone-800">{resource.name}</span>
              {(resource.parent || resource.archived) && <span className="block text-xs leading-5 text-stone-500">{[resource.parent,resource.archived && (zh ? '已歸檔' : 'Archived')].filter(Boolean).join(' · ')}</span>}
            </span><ChevronRight size={16} aria-hidden="true" className="shrink-0 text-stone-400"/>
          </button>
        </li>)}</ul>
        {!results.length && <p className="py-4 text-sm text-stone-500">{query ? (zh ? '找不到符合的項目。' : 'No matching resources.') : (kind === 'project' ? (zh ? '團隊還沒有專案。' : 'This team has no projects.') : (zh ? '團隊還沒有歌單。' : 'This team has no setlists.'))}</p>}
      </section>}
  </div>;
}
