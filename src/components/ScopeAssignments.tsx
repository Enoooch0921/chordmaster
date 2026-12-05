import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Check, Folder, ListMusic, LoaderCircle, Plus, Search, X } from 'lucide-react';
import type { AppLanguage, TeamMember } from '../types';
import type { ResourceKind, TeamPermissionDashboardData } from './TeamPermissionDashboard';
import './TeamManagementDialog.css';

type Key = `${ResourceKind}:${string}`;
const keyOf = (kind: ResourceKind, id: string): Key => `${kind}:${id}`;

/**
 * One person can hold several scoped roles at once (manager of a project,
 * manager of individual setlists) on top of their team role. This shows each
 * of those as a chip and lets an administrator tick more on or off in place.
 */
export default function ScopeAssignments({ language, member, data, disabled, defaultOpen = false, onOpenResource }: {
  language: AppLanguage; member: TeamMember; data: TeamPermissionDashboardData; disabled?: boolean; defaultOpen?: boolean;
  onOpenResource?: (kind: ResourceKind, id: string) => void;
}) {
  const zh = language === 'zh';
  const name = member.name || member.email;
  const [open, setOpen] = useState(defaultOpen);
  const [query, setQuery] = useState('');
  const [pending, setPending] = useState<ReadonlySet<Key>>(() => new Set());
  const [error, setError] = useState('');
  const panelId = useId();
  const search = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => { if (open) search.current?.focus({ preventScroll: true }); }, [open]);

  const scope = member.scope;
  const managedProjects = new Set(scope?.projects.map(project => project.id));
  const assignedSetlists = new Set(scope?.setlists.filter(list => list.access === 'assigned').map(list => list.id));
  const projectName = new Map(data.projects.map(project => [project.id, project.name || (zh ? '未命名專案' : 'Untitled project')]));
  const chips = [
    ...(scope?.projects ?? []).map(project => ({ kind: 'project' as const, id: project.id, name: project.name || (zh ? '未命名專案' : 'Untitled project') })),
    ...(scope?.setlists ?? []).filter(list => list.access === 'assigned').map(list => ({ kind: 'setlist' as const, id: list.id, name: list.name || (zh ? '未命名歌單' : 'Untitled setlist'),
      // Many projects reuse names like 聚會一, so a setlist chip carries its project.
      parent: list.projectId ? projectName.get(list.projectId) ?? (zh ? '未知專案' : 'Unknown project') : (zh ? '未分類' : 'Unfiled') })),
  ] as Array<{ kind: ResourceKind; id: string; name: string; parent?: string }>;

  const toggle = async (kind: ResourceKind, id: string, label: string, on: boolean) => {
    const key = keyOf(kind, id);
    if (pending.has(key) || disabled) return;
    setError('');
    setPending(current => new Set(current).add(key));
    try {
      if (on) await data.onAppointManager(kind, id, member.userId);
      else await data.onRevokeManager(kind, id, member.userId);
    } catch {
      setError(zh ? `無法更新「${label}」。對方可能不符合資格，請重新整理後再試。` : `Could not update “${label}”. They may not be eligible; refresh and try again.`);
    } finally {
      setPending(current => { const next = new Set(current); next.delete(key); return next; });
    }
  };

  const needle = query.trim().toLocaleLowerCase();
  const matches = (text: string) => !needle || text.toLocaleLowerCase().includes(needle);
  // A tree: each project, then its own setlists underneath; unfiled setlists last.
  const groups = [
    ...data.projects.filter(project => !project.archived).map(project => ({ project, lists: data.setlists.filter(list => list.projectId === project.id && !list.archived) })),
    { project: null, lists: data.setlists.filter(list => !list.archived && (!list.projectId || !projectName.has(list.projectId))) },
  ].map(group => {
    const projectHit = group.project ? matches(group.project.name) : false;
    return { ...group, projectHit, lists: projectHit ? group.lists : group.lists.filter(list => matches(list.name)) };
  }).filter(group => group.projectHit || group.lists.length > 0);

  const option = (kind: ResourceKind, id: string, label: string, detail: string, checked: boolean, inherited = false) => {
    const busy = pending.has(keyOf(kind, id));
    return <li key={kind + id}>
      <label className="tm-option" data-checked={checked || inherited || undefined} data-inherited={inherited || undefined}>
        <input type="checkbox" checked={checked || inherited} disabled={disabled || inherited || busy}
          onChange={event => void toggle(kind, id, label, event.target.checked)}/>
        <span className="tm-option-box" aria-hidden="true">{busy ? <LoaderCircle size={13} className="animate-spin"/> : <Check size={13}/>}</span>
        <span className="tm-tile" data-kind={kind} aria-hidden="true">{kind === 'project' ? <Folder size={14}/> : <ListMusic size={14}/>}</span>
        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-stone-800">{label}</span>
          {detail && <span className="block truncate text-xs text-stone-500">{detail}</span>}</span>
      </label>
    </li>;
  };

  return <div className="tm-assign">
    <div className="tm-chips">
      {chips.map(chip => <span key={chip.kind + chip.id} className="tm-chip" data-kind={chip.kind}>
        {onOpenResource
          ? <button type="button" className="tm-chip-label" onClick={() => onOpenResource(chip.kind, chip.id)}>{chip.kind === 'project' ? <Folder size={12} aria-hidden="true"/> : <ListMusic size={12} aria-hidden="true"/>}{chip.parent && <span className="tm-chip-parent">{chip.parent} ›</span>}{chip.name}</button>
          : <span className="tm-chip-label">{chip.kind === 'project' ? <Folder size={12} aria-hidden="true"/> : <ListMusic size={12} aria-hidden="true"/>}{chip.parent && <span className="tm-chip-parent">{chip.parent} ›</span>}{chip.name}</span>}
        <button type="button" className="tm-chip-remove" disabled={disabled || pending.has(keyOf(chip.kind, chip.id))}
          aria-label={zh ? `移除${name}對「${chip.parent ? chip.parent + ' › ' : ''}${chip.name}」的管理權` : `Remove ${name} as manager of “${chip.parent ? chip.parent + ' › ' : ''}${chip.name}”`}
          onClick={() => void toggle(chip.kind, chip.id, chip.name, false)}>
          {pending.has(keyOf(chip.kind, chip.id)) ? <LoaderCircle size={11} className="animate-spin"/> : <X size={11}/>}
        </button>
      </span>)}
      <button type="button" className="tm-chip-add ui-press" aria-expanded={open} aria-controls={panelId} disabled={disabled}
        aria-label={zh ? `指派${name}管理的專案或歌單` : `Choose what ${name} manages`}
        onClick={() => setOpen(value => !value)}>
        <Plus size={13} aria-hidden="true"/>{chips.length ? (zh ? '指派' : 'Assign') : member.role === 'setlist_manager' ? (zh ? '指派歌單' : 'Assign setlists') : (zh ? '指派管理範圍' : 'Assign scope')}
      </button>
    </div>
    {error && <p role="alert" className="mt-1 text-xs text-rose-700">{error}</p>}
    <div id={panelId} hidden={!open} className="tm-assign-panel">
      {open && <>
        <label className="tm-search mb-2">
          <Search size={15} aria-hidden="true" className="shrink-0 text-stone-400"/>
          <span className="sr-only">{zh ? '搜尋專案或歌單' : 'Search projects or setlists'}</span>
          <input ref={search} value={query} onChange={event => setQuery(event.target.value)} placeholder={zh ? '搜尋專案或歌單' : 'Search projects or setlists'}/>
        </label>
        <p className="tm-assign-heading">{zh ? '勾選專案＝管理整個專案；只勾歌單＝只管那幾份。' : 'Tick a project to manage all of it, or just the setlists you need.'}</p>
        <div className="max-h-80 overflow-y-auto overscroll-contain">
          {groups.map(group => <section key={group.project?.id ?? 'unfiled'} className="tm-tree">
            {group.project
              ? <ul className="tm-options">{option('project', group.project.id, group.project.name || (zh ? '未命名專案' : 'Untitled project'),
                  zh ? `專案管理員 · ${group.lists.length} 份歌單` : `Project manager · ${group.lists.length} setlists`, managedProjects.has(group.project.id))}</ul>
              : <p className="tm-tree-label">{zh ? '未分類歌單' : 'Unfiled setlists'}</p>}
            {group.lists.length > 0 && <ul className="tm-options tm-tree-children">{group.lists.map(list => {
              const viaProject = Boolean(group.project && managedProjects.has(group.project.id));
              return option('setlist', list.id, list.name || (zh ? '未命名歌單' : 'Untitled setlist'),
                viaProject && !assignedSetlists.has(list.id) ? (zh ? '已由專案涵蓋' : 'Covered by the project') : '',
                assignedSetlists.has(list.id), viaProject && !assignedSetlists.has(list.id));
            })}</ul>}
          </section>)}
          {!groups.length && <p className="py-4 text-center text-sm text-stone-500">{zh ? '找不到符合的項目。' : 'Nothing matches.'}</p>}
        </div>
        <div className="mt-2 flex justify-end"><button type="button" className="ui-press min-h-10 rounded-full px-4 text-sm font-semibold text-indigo-700 hover:bg-indigo-50" onClick={() => setOpen(false)}>{zh ? '完成' : 'Done'}</button></div>
      </>}
    </div>
  </div>;
}
