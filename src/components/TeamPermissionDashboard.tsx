import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowLeft, ChevronRight, Folder, ListMusic, Search, X } from 'lucide-react';
import { getTeamRoleLabel } from '../constants/teamRoles';
import { useSlidingIndicator } from '../hooks/useSlidingIndicator';
import { directShareRole, managerAppointmentAccess } from '../lib/sharedMemberAccess';
import { isTeamAdministrator } from '../lib/teamPermissions';
import type { AppLanguage, Project, ProjectShareStatus, Setlist, ShareParticipant } from '../types';
import './ProjectManagementPanel.css';
import './TeamManagementDialog.css';
import { type ScopedManagerAppointmentActions } from './ScopedManagerAppointment';
import { MemberRoster } from './ProjectManagementPanel';
import { compareNaturalNames } from '../utils/naturalNameCompare';

export type ResourceKind = 'project' | 'setlist';
export type ResourceSelection = { kind: ResourceKind; id: string };

export interface TeamPermissionDashboardData extends Required<ScopedManagerAppointmentActions> {
  projects: ReadonlyArray<Pick<Project, 'id' | 'name' | 'archived'>>;
  setlists: ReadonlyArray<Pick<Setlist, 'id' | 'name' | 'projectId' | 'archived'>>;
  loadRoster: (kind: ResourceKind, id: string) => Promise<ProjectShareStatus>;
  onRevokeManager: (kind: ResourceKind, id: string, userId: string) => Promise<void>;
}

type Resource = ResourceSelection & { name: string; archived?: boolean; parent?: string; unfiled?: boolean };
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
  const [notice, setNotice] = useState('');
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const load = useEffectEvent(() => data.loadRoster(kind, id));

  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    let active = true;
    void load().then(status => { if (active) { setRoster(status); setLoadFailed(false); } }, () => { if (active) setLoadFailed(true); });
    return () => { active = false; };
  }, [id, kind, revision]);

  // After a change the current list stays up until the fresh one arrives.
  const reload = () => setRevision(value => value + 1);
  const retry = () => { setLoadFailed(false); setRoster(null); reload(); };
  const label = (member: ShareParticipant) => member.name || member.email || (zh ? '這位成員' : 'this member');

  const participants = roster?.participants ?? [];
  return <section aria-labelledby={headingId}>
    <button type="button" className={actionStyle + ' -ml-2 inline-flex items-center'} onClick={onBack}>
      <ArrowLeft size={15} aria-hidden="true" className="mr-1 inline"/>{zh ? '返回專案與歌單' : 'Back to projects and setlists'}
    </button>
    <div className="tm-roster-head">
      <span className="tm-tile" data-kind={kind} aria-hidden="true">{kind === 'project' ? <Folder size={17}/> : <ListMusic size={17}/>}</span>
      <div className="min-w-0">
        <h3 id={headingId} ref={heading} tabIndex={-1} className="break-words text-lg font-semibold leading-snug text-stone-900 focus-visible:outline-2">{resource.name}</h3>
        <p className="text-xs leading-5 text-stone-500">{scope}{resource.parent ? ' · ' + resource.parent : ''}{resource.archived ? (zh ? ' · 已歸檔' : ' · Archived') : ''}{roster ? ' · ' + participants.length + (zh ? ' 位成員' : ' members') : ''}</p>
      </div>
    </div>
    {notice && <p key={notice} role="status" className="tm-notice mb-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>}
    {loadFailed && !roster ? <div role="alert" className="text-sm text-rose-700">{zh ? '無法載入這份名單。' : 'The roster could not be loaded.'}<button type="button" className={actionStyle} onClick={retry}>{zh ? '重新載入' : 'Retry'}</button></div>
      : !roster ? <div role="status" aria-label={zh ? '正在載入成員…' : 'Loading members…'} className="space-y-3 py-3">{[0, 1, 2].map(row => <div key={row} className="flex animate-pulse items-center gap-3"><span className="size-9 rounded-full bg-stone-100"/><span className="h-3 flex-1 rounded-full bg-stone-100" style={{ maxWidth: 180 - row * 30 }}/></div>)}</div>
      : <>
        {/* The same roster as the project/setlist member pages: tap a role to change it. */}
        <MemberRoster language={language} kind={kind} id={id} participants={participants} canManage={false}
          appointmentAccess={managerAppointmentAccess(roster, kind)} busy={false}
          onRoleChange={async () => {}} onRemove={() => {}}
          onRevokeManager={async member => {
            await data.onRevokeManager(kind, id, member.userId);
            setNotice(zh ? `已解除${label(member)}在「${resource.name}」的管理職務。` : `${label(member)} no longer manages “${resource.name}”.`);
            reload();
          }}
          loadManagerCandidates={data.loadManagerCandidates}
          onAppointManager={async (targetKind, targetId, userId) => {
            await data.onAppointManager(targetKind, targetId, userId);
            setNotice(zh ? `已更新「${resource.name}」的管理員。` : `Managers for “${resource.name}” have been updated.`);
            reload();
          }}/>
        {!participants.length && <p className="py-3 text-sm text-stone-500">{zh ? '目前沒有成員。' : 'No members yet.'}</p>}
      </>}
  </section>;
}

function groupByParent(items: Resource[]) {
  const groups = new Map<string, Resource[]>();
  for (const item of items) {
    const key = item.parent ?? '';
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.entries()];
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
  const kindGroup = useRef<HTMLDivElement>(null);
  const kindThumb = useSlidingIndicator(kindGroup, kind);
  const search = useRef<HTMLInputElement>(null);
  const previous = useRef<ResourceSelection | null>(null);
  const projects = new Map(data.projects.map(project => [project.id,project.name]));
  const resources: Resource[] = [
    ...data.projects.map(project => ({...project,kind:'project' as const,name:project.name || (zh ? '未命名專案' : 'Untitled project')})),
    ...data.setlists.map(setlist => ({...setlist,kind:'setlist' as const,name:setlist.name || (zh ? '未命名歌單' : 'Untitled setlist'),
      parent:setlist.projectId ? projects.get(setlist.projectId) : (zh ? '未分類歌單' : 'Unfiled setlist'), unfiled:!setlist.projectId})),
  ];
  const selectedResource = selection && resources.find(resource => resource.kind === selection.kind && resource.id === selection.id);
  // Drilling into a roster slides forward; returning slides back.
  const panelKey = selection ? selection.kind + selection.id : 'index';
  useLayoutEffect(() => {
    if (previous.current && !selection) {
      (resultRows.current.get(previous.current.kind + previous.current.id) ?? search.current)?.focus({preventScroll:true});
    }
    previous.current = selection;
  }, [selection]);

  const needle = query.trim().toLocaleLowerCase();
  const results = resources.filter(resource => resource.kind === kind && (resource.name + ' ' + (resource.parent ?? '')).toLocaleLowerCase().includes(needle))
    // 「聚會二」 before 「聚會十」: names compare by their numbers, Chinese numerals included.
    .sort((a, b) => Number(Boolean(a.unfiled)) - Number(Boolean(b.unfiled))
      || compareNaturalNames(a.parent ?? '', b.parent ?? '') || compareNaturalNames(a.name, b.name));
  return <div ref={sweep} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 sm:px-6">
    {selectedResource ? <div key={panelKey} className="tm-panel pt-1"><ResourceRoster key={selectedResource.kind + selectedResource.id} resource={selectedResource} onBack={() => onSelect(null)} data={data} language={language}/></div>
      : <section key="index" className="tm-panel" data-direction="back" aria-label={zh ? '專案與歌單權限' : 'Project and setlist permissions'}>
        <div ref={kindGroup} className="tm-segmented my-3" role="group" aria-label={zh ? '資源類型' : 'Resource type'}>
          <span ref={kindThumb} className="tm-thumb" aria-hidden="true"/>
          {(['project','setlist'] as const).map(type =>
            <button type="button" key={type} aria-pressed={kind === type} onClick={() => {setKind(type);setQuery('');}}
              className="inline-flex items-center justify-center gap-2">
              {type === 'project' ? <Folder size={16} aria-hidden="true"/> : <ListMusic size={16} aria-hidden="true"/>}
              {type === 'project' ? (zh ? '專案' : 'Projects') : (zh ? '歌單' : 'Setlists')}
              <span className="tm-badge tabular-nums">{type === 'project' ? data.projects.length : data.setlists.length}</span>
            </button>)}
        </div>
        <label htmlFor={searchId} className="tm-search mb-3">
          <Search size={16} aria-hidden="true" className="shrink-0 text-stone-500"/>
          <span className="sr-only">{kind === 'project' ? (zh ? '搜尋專案' : 'Search projects') : (zh ? '搜尋歌單或所屬專案' : 'Search setlists or projects')}</span>
          <input id={searchId} ref={search} value={query} onChange={event => setQuery(event.target.value)} aria-controls={resultsId}
            placeholder={kind === 'project' ? (zh ? '搜尋專案名稱' : 'Search projects') : (zh ? '搜尋歌單或所屬專案' : 'Search setlists or projects')}
/>
        </label>
        <p role="status" className="sr-only">{zh ? `找到 ${results.length} 筆` : `${results.length} results`}</p>
        {query && !results.length ? <button type="button" className={actionStyle} onClick={() => {setQuery('');search.current?.focus();}}><X size={14} aria-hidden="true" className="mr-1 inline"/>{zh ? '清除搜尋' : 'Clear search'}</button> : null}
        {/* Setlists are grouped under their project: 聚會一 can exist in every project. */}
        <div id={resultsId} key={kind}>
          {kind === 'setlist'
            ? groupByParent(results).map(([parent, items], groupIndex) => <section key={parent} aria-label={parent}>
                <p className="tm-group-label"><span className="truncate">{parent}</span><span className="tm-badge tabular-nums">{items.length}</span></p>
                <ul className="tm-card-list">{items.map((resource, index) => <li key={resource.id} style={{ '--i': groupIndex * 3 + index } as CSSProperties}>
          <button type="button" aria-label={[resource.name,resource.parent,resource.archived && (zh ? '已歸檔' : 'Archived')].filter(Boolean).join(' · ')}
            ref={node => { const key=resource.kind+resource.id; if(node) resultRows.current.set(key,node); else resultRows.current.delete(key); }}
            onClick={() => onSelect({kind:resource.kind,id:resource.id})} className="tm-resource">
            <span className="tm-tile" data-kind={resource.kind} aria-hidden="true">{resource.kind === 'project' ? <Folder size={16}/> : <ListMusic size={16}/>}</span>
            <span className="min-w-0 flex-1 break-words"><span className="block text-sm font-semibold text-stone-800">{resource.name}</span>
              {resource.archived && <span className="mt-0.5 block text-xs leading-5 text-stone-500">{zh ? '已歸檔' : 'Archived'}</span>}
            </span><ChevronRight size={17} aria-hidden="true"/>
          </button>
        </li>)}</ul>
              </section>)
            : <ul className={results.length ? 'tm-card-list' : 'hidden'}>{results.map((resource, index) => <li key={resource.id} style={{ '--i': index } as CSSProperties}>
          <button type="button" aria-label={[resource.name,resource.parent,resource.archived && (zh ? '已歸檔' : 'Archived')].filter(Boolean).join(' · ')}
            ref={node => { const key=resource.kind+resource.id; if(node) resultRows.current.set(key,node); else resultRows.current.delete(key); }}
            onClick={() => onSelect({kind:resource.kind,id:resource.id})} className="tm-resource">
            <span className="tm-tile" data-kind={resource.kind} aria-hidden="true">{resource.kind === 'project' ? <Folder size={16}/> : <ListMusic size={16}/>}</span>
            <span className="min-w-0 flex-1 break-words"><span className="block text-sm font-semibold text-stone-800">{resource.name}</span>
              {(resource.parent || resource.archived) && <span className="mt-0.5 block text-xs leading-5 text-stone-500">{[resource.parent,resource.archived && (zh ? '已歸檔' : 'Archived')].filter(Boolean).join(' · ')}</span>}
            </span><ChevronRight size={17} aria-hidden="true"/>
          </button>
        </li>)}</ul>}
        </div>
        {!results.length && <p className="py-6 text-center text-sm text-stone-500">{query ? (zh ? '找不到符合的項目。' : 'No matching resources.') : (kind === 'project' ? (zh ? '團隊還沒有專案。' : 'This team has no projects.') : (zh ? '團隊還沒有歌單。' : 'This team has no setlists.'))}</p>}
      </section>}
  </div>;
}
