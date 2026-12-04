import { useEffect, useState } from 'react';
import { isTeamAdministrator } from '../lib/teamPermissions';
import { Check, Plus, Users } from 'lucide-react';
import { getTeamRoleLabel } from '../constants/teamRoles';
import { buildTeamManagementScope, type TeamWorkspaceScopeSource } from '../lib/teamScope';
import type { AppLanguage, CloudLibrarySummary, LibraryRole, TeamManagementScope } from '../types';
import TeamScopeDetails from './TeamScopeDetails';

interface WorkspaceOptionsProps {
  language: AppLanguage;
  libraries: CloudLibrarySummary[];
  activeId?: string;
  activeScope?: TeamWorkspaceScopeSource;
  loadTestWorkspace?: (id: string) => Promise<string | null>;
  loadMyScope?: (id: string, role: LibraryRole) => Promise<TeamManagementScope | undefined>;
  disabled: boolean;
  canManage: boolean;
  createOpen: boolean;
  onSelect: (id: string) => void;
  onManage: () => void;
  onObserve?: (libraryId: string) => void;
  onCreate: () => void;
}

export default function WorkspaceOptions({ language, libraries, activeId, activeScope, loadMyScope, loadTestWorkspace, disabled, canManage, createOpen, onSelect, onManage, onObserve, onCreate }: WorkspaceOptionsProps) {
  const zh = language === 'zh';
  const activeLibrary = libraries.find((library) => library.id === activeId);
  const [scopeOpen, setScopeOpen] = useState(false);
  const [remoteScope, setRemoteScope] = useState<{ id: string; role: LibraryRole; scope?: TeamManagementScope }>();
  const teamId = activeLibrary?.kind === 'team' ? activeLibrary.id : undefined;
  const role = activeLibrary?.role;
  const [testing, setTesting] = useState<{ team: string; workspace: string }>();
  useEffect(() => {
    let current = true;
    setTesting(undefined);
    if (role === 'viewer' && teamId && loadTestWorkspace) {
      loadTestWorkspace(teamId).then(workspace => {
        if (current && workspace) setTesting({ team: teamId, workspace });
      }).catch(() => { /* Ordinary viewer controls remain available offline. */ });
    }
    return () => { current = false; };
  }, [teamId, role, loadTestWorkspace]);
  const testWorkspace = testing?.team === teamId && role === 'viewer' ? testing?.workspace : undefined;
  useEffect(() => {
    if (!scopeOpen || !teamId || !role || isTeamAdministrator(role) || !loadMyScope) return;
    let active = true;
    setRemoteScope(undefined);
    loadMyScope(teamId, role).then(scope => {
      if (active) setRemoteScope({ id: teamId, role, scope });
    }, () => { if (active) setRemoteScope({ id: teamId, role }); });
    return () => { active = false; };
  }, [scopeOpen, teamId, role, loadMyScope]);
  const resolved = remoteScope?.id === teamId && remoteScope?.role === role ? remoteScope : undefined;
  const localScope = role && activeScope ? buildTeamManagementScope(role, activeScope) : undefined;
  return (
    <div>
      <div aria-label={zh ? '切換工作區' : 'Switch workspace'} className="max-h-52 overflow-y-auto">
        {libraries.map((library) => (
          <button key={library.id} type="button" aria-current={library.id === activeId ? 'true' : undefined} disabled={disabled || library.id === activeId} onClick={() => onSelect(library.id)} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-xs text-gray-700 hover:bg-gray-50 aria-current:bg-indigo-50/60 aria-current:text-indigo-700 disabled:cursor-default">
            <span className="min-w-0 flex-1 break-words font-medium">{library.kind === 'personal' ? (zh ? '個人區' : 'Personal') : library.name}</span>
            {library.kind === 'team' ? <span className="shrink-0 text-[10px] text-gray-500">{testWorkspace && library.id === teamId ? (zh ? '開發測試人員' : 'Developer tester') : getTeamRoleLabel(library.role, language)}</span> : null}
            <span className="w-3.5 shrink-0">{library.id === activeId ? <Check size={14} /> : null}</span>
          </button>
        ))}
      </div>
      {activeLibrary?.kind === 'team' ? <p className="px-2 py-2 text-xs leading-5 text-gray-500">{zh ? '團隊成員都能查看此工作區的歌譜與歌單。專案用來整理歌單；大家開啟同一份歌單，就能使用同一份編排。' : 'Team members can view the charts and setlists in this workspace. Projects organize setlists; open the same setlist to use the same arrangement.'}</p> : null}
      {activeLibrary?.kind === 'team' ? <TeamScopeDetails
        key={activeLibrary.id}
        language={language}
        role={activeLibrary.role}
        scope={localScope ?? resolved?.scope}
        onOpenChange={setScopeOpen}
        scopeStatus={scopeOpen && loadMyScope && !isTeamAdministrator(activeLibrary.role) && !resolved?.scope
          ? resolved ? (zh ? '目前無法讀取管理範圍，收合後再展開即可重試。' : 'Could not load. Close and reopen to retry.')
            : (zh ? '讀取管理範圍中…' : 'Loading scope…') : undefined}
        summaryLabel={zh ? '我的管理範圍' : 'My scope'}
        className="px-2"
      /> : null}
      {testWorkspace && <div className="border-t border-gray-100 px-2 py-2 text-xs text-gray-600">
        <p>{zh ? '正式團隊為唯讀。請在專屬測試區編輯。' : 'This team is read-only. Make changes in your test workspace.'}</p>
        {teamId && onObserve && <button type="button" aria-haspopup="dialog" className="ui-press mr-3 min-h-11 font-semibold text-indigo-700" disabled={disabled} onClick={() => onObserve(teamId)}>
          {zh ? '查看權限儀表板（唯讀）' : 'View permissions dashboard (read-only)'}
        </button>}
        <button type="button" className="ui-press min-h-11 font-semibold text-indigo-700" onClick={() => onSelect(testWorkspace)} disabled={disabled}>{zh ? '開啟測試區' : 'Open test workspace'}</button>
      </div>}
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 border-t border-gray-100">
        {canManage ? <button type="button" disabled={disabled} onClick={onManage} aria-haspopup="dialog" className="ui-press inline-flex min-h-11 items-center gap-1.5 px-2 text-xs font-medium text-gray-600 hover:text-indigo-700 disabled:opacity-40"><Users size={14} />{zh ? '權限儀表板' : 'Permissions dashboard'}</button> : null}
        <button type="button" disabled={disabled} onClick={onCreate} aria-expanded={createOpen} className="ui-press inline-flex min-h-11 items-center gap-1 px-2 text-xs text-gray-500 hover:text-indigo-700 disabled:opacity-40"><Plus size={14} />{zh ? '建立團隊' : 'Create team'}</button>
      </div>
    </div>
  );
}
