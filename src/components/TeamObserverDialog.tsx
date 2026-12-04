import { useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, X } from 'lucide-react';
import { getTeamRoleLabel } from '../constants/teamRoles';
import { useContentSwitchMotion } from '../hooks/useContentSwitchMotion';
import { useNativeDialogMotion } from '../hooks/useNativeDialogMotion';
import type { AppLanguage, TeamObserverParticipant, TeamObserverSnapshot } from '../types';

type View = 'members' | 'projects' | 'setlists' | 'invites';
type Props = {
  language: AppLanguage;
  teamName: string;
  snapshot: TeamObserverSnapshot | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
  onRetry: () => void;
};

export default function TeamObserverDialog({ language, teamName, snapshot, loading, error, onClose, onRetry }: Props) {
  const zh = language === 'zh';
  const [requested, setRequested] = useState<View>('members');
  const [query, setQuery] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const heading = useId();
  useNativeDialogMotion(dialog, 'modal');
  const data = !loading && !error ? snapshot : null;
  const detailed = data?.access === 'management';
  const view = detailed ? requested : 'members';
  useContentSwitchMotion(content, view, true);
  const labels = zh
    ? { members:'成員', projects:'專案', setlists:'歌單', invites:'邀請' }
    : { members:'Members', projects:'Projects', setlists:'Setlists', invites:'Invites' };
  const title = zh ? '團隊唯讀檢視' : 'Read-only team view';
  const anonymous = zh ? '姓名未公開' : 'Name not shared';
  const text = query.trim().toLocaleLowerCase();
  const matches = (...fields: string[]) => fields.some(field => field.toLocaleLowerCase().includes(text));
  const displayName = (name: string) => name.trim() || anonymous;
  const memberRole = (participant: TeamObserverParticipant) => {
    if (participant.role === 'viewer') return zh ? '唯讀' : 'Viewer';
    if (participant.source === 'project') return zh ? '專案管理員' : 'Project manager';
    return zh ? '歌單管理員' : 'Setlist manager';
  };
  const members = view === 'members' ? data?.members.filter(m => matches(displayName(m.name), getTeamRoleLabel(m.role, language))) ?? [] : [];
  const invites = detailed && view === 'invites' ? data.invites.filter(i => matches(displayName(i.name), getTeamRoleLabel(i.role, language))) : [];
  const sourceResources = detailed && view === 'projects' ? data.projects : detailed && view === 'setlists' ? data.setlists : [];
  const projectNames = new Map(detailed && view === 'setlists' ? data.projects.map(project => [project.id, project.name]) : []);
  const resources = sourceResources.filter(resource =>
    matches(resource.name) || resource.members.some(member => matches(displayName(member.name), memberRole(member)))
  );
  const empty = text ? (zh ? '沒有符合搜尋的結果。' : 'No matching results.')
    : view === 'invites' ? (zh ? '沒有待接受的邀請。' : 'No pending invitations.')
    : (zh ? '目前沒有可顯示的資料。' : 'No records to display.');
  const rowClass = 'flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border py-2.5 last:border-0';

  return createPortal(<dialog ref={dialog} aria-labelledby={heading} aria-modal="true" onKeyDown={event => event.stopPropagation()} onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}
    className="m-auto max-h-[90dvh] w-[calc(100%_-_1rem)] max-w-2xl overflow-hidden rounded-2xl border border-border bg-surface p-0 text-text shadow-xl backdrop:bg-stone-950/35">
    <div className="flex max-h-[90dvh] min-h-0 flex-col">
      <header className="flex shrink-0 items-start justify-between gap-3 px-4 pt-4 sm:px-6">
        <div className="min-w-0"><h2 id={heading} className="break-words text-lg font-bold">{title}</h2><p className="break-words text-sm text-text-muted">{teamName}</p></div>
        <button type="button" aria-label={zh ? '關閉團隊唯讀檢視' : 'Close read-only team view'} className="ui-press flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-surface-sunken focus-visible:outline-indigo-600" onClick={onClose}><X size={19} aria-hidden="true"/></button>
      </header>
      {data && <>
        {detailed && <nav className="mx-4 mt-3 flex flex-wrap gap-1 rounded-lg bg-surface-sunken p-1 sm:mx-6" aria-label={zh ? '檢視內容' : 'View categories'}>
          {(Object.keys(labels) as View[]).map(key => <button type="button" key={key} aria-pressed={view === key}
            className={'ui-press min-h-11 min-w-0 flex-1 rounded-md px-2 text-sm font-semibold focus-visible:outline-indigo-600 ' + (view === key ? 'bg-surface text-indigo-800 shadow-sm dark:text-indigo-300' : 'text-text-muted hover:bg-surface-muted')}
            onClick={() => { setRequested(key); setQuery(''); }}>{labels[key]}</button>)}
        </nav>}
        <label className="mx-4 my-3 flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-border-strong px-3 focus-within:ring-2 focus-within:ring-indigo-600 sm:mx-6">
          <Search size={17} aria-hidden="true" className="shrink-0 text-text-muted"/>
          <input type="search" name="observerSearch" autoComplete="off" aria-label={zh ? '搜尋' + labels[view] : 'Search ' + labels[view].toLowerCase()}
            placeholder={(zh ? '搜尋' + labels[view] : 'Search ' + labels[view].toLowerCase()) + '…'} value={query} onChange={event => setQuery(event.target.value)}
            className="min-w-0 flex-1 bg-transparent py-2 text-base focus:outline-none"/>
        </label>
      </>}
      <div ref={content} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 sm:px-6" aria-busy={loading}>
        {loading ? <p role="status">{zh ? '讀取中…' : 'Loading…'}</p> : error ? <><p role="alert" className="break-words text-danger">{error}</p>
          <button type="button" onClick={onRetry} className="ui-press min-h-11 text-sm font-semibold text-indigo-800 focus-visible:outline-indigo-600 dark:text-indigo-300">{zh ? '重新讀取' : 'Retry'}</button></> : data && <>
          {view === 'members' && <><p className="text-xs text-text-muted">{detailed
            ? (zh ? '團隊擁有者與總管理員可管理全部專案及歌單。' : 'Team owners and admins manage all projects and setlists.')
            : (zh ? '團隊擁有者開放管理資料後，你就能查看各專案與歌單的成員權限及邀請狀態。' : 'Your team owner can grant read-only access to project and setlist permissions and invitation status.')}</p>
            <ul>{members.map(m => <li key={m.id} className={rowClass}><span className="break-words">{displayName(m.name)}</span><span className="text-sm text-text-muted">{getTeamRoleLabel(m.role,language)}</span></li>)}</ul>
            {!members.length && <p>{empty}</p>}</>}
          {detailed && (view === 'projects' || view === 'setlists') && <>{resources.map(r => <details key={r.id} className="ui-details border-b border-border py-1">
            <summary className="min-h-11 cursor-pointer py-2.5 font-semibold hover:text-indigo-700 focus-visible:outline-indigo-600 dark:hover:text-indigo-300"><span className="break-words">{r.name || (zh ? '未命名' : 'Untitled')}</span>
              {r.archived && <span className="ml-2 text-xs font-normal text-text-muted">{zh ? '已封存' : 'Archived'}</span>}</summary>
            {'projectId' in r && typeof r.projectId === 'string' && <p className="break-words text-xs text-text-muted">{projectNames.get(r.projectId)}</p>}
            {r.members.length ? <ul className="pb-2 pl-3">{r.members.map(m => <li key={m.id} className={rowClass}><span className="break-words">{displayName(m.name)}</span>
              <span className="text-sm text-text-muted">{memberRole(m)}{view === 'setlists' && m.source === 'project' && (zh ? ' · 專案繼承' : ' · Via project')}</span></li>)}</ul>
              : <p className="pb-2 pl-3 text-sm text-text-muted">{zh ? '沒有個別授權的成員。' : 'No individually assigned members.'}</p>}
          </details>)}{!resources.length && <p>{empty}</p>}</>}
          {detailed && view === 'invites' && <><ul>{invites.map(i => <li key={i.id} className={rowClass}><span className="break-words">{displayName(i.name)}</span>
            <span className="text-sm text-text-muted">{getTeamRoleLabel(i.role,language)} · {zh ? '待接受' : 'Pending'}</span></li>)}</ul>{!invites.length && <p>{empty}</p>}</>}
        </>}
      </div>
    </div>
  </dialog>, document.body);
}
