import type { CloudLibrarySummary, WorkspaceSnapshot } from '../types';
import type { SetlistNavigationLocation } from './setlistNavigationMemory';
import { canArrangeTeamSetlist, canManageTeamProject, isTeamAdministrator } from './teamPermissions';

export type SharedResourceTarget = { kind: 'setlist' | 'project'; id: string; songId?: string | null };

export function rememberedResource(location: SetlistNavigationLocation | null): SharedResourceTarget | null {
  if (location?.workspaceMode !== 'setlists') return null;
  if (location.view === 'detail' && location.setlistId) return { kind: 'setlist', id: location.setlistId, songId: location.songId };
  return location.filter.kind === 'shared-project' || location.filter.kind === 'owned-project' ? { kind: 'project', id: location.filter.projectId } : null;
}

export async function findAdminResourceTeam(
  repository: {
    getAdminResourceLibrary?: (kind: SharedResourceTarget['kind'], id: string) => Promise<string | null>;
    listLibraries: () => Promise<CloudLibrarySummary[]>;
  },
  libraries: CloudLibrarySummary[],
  target: SharedResourceTarget,
) {
  const id = await repository.getAdminResourceLibrary?.(target.kind, target.id);
  if (!id) return null;
  const matches = (library: CloudLibrarySummary) => library.id === id && library.kind === 'team' && isTeamAdministrator(library.role);
  const known = libraries.find(matches);
  if (known) return { team: known, libraries };
  // An administrator may have just been promoted while the personal workspace was open.
  const refreshed = await repository.listLibraries();
  const team = refreshed.find(matches);
  return team ? { team, libraries: refreshed } : null;
}

export async function findDelegatedWorkspace(
  repository: { getSharedManagerScope?: (kind: SharedResourceTarget['kind'], id: string) => Promise<'project' | 'setlist' | null> },
  libraries: CloudLibrarySummary[], library: CloudLibrarySummary, userId: string, workspace: WorkspaceSnapshot, target: SharedResourceTarget,
) {
  if (library.kind !== 'team' || isTeamAdministrator(library.role) || !repository.getSharedManagerScope) return null;
  const list = workspace.setlists.find(item => item.id === target.id);
  const project = workspace.projects.find(item => item.id === target.id);
  const needsSharing = target.kind === 'project' ? project && !canManageTeamProject(library.role, userId, project)
    : list && !list.archived && !canArrangeTeamSetlist(library.role, userId, list);
  const personal = libraries.find(item => item.kind === 'personal');
  return needsSharing && personal && await repository.getSharedManagerScope(target.kind, target.id) ? personal : null;
}

export function resourceLocation(
  target: SharedResourceTarget, workspace: WorkspaceSnapshot, shared: boolean,
): SetlistNavigationLocation | null {
  const joinedProjects = workspace.joinedProjects ?? [];
  const projects = shared ? joinedProjects : workspace.projects;
  const parent = shared && target.kind === 'setlist' ? joinedProjects.find(project => project.setlists.some(list => list.id === target.id)) : null;
  const lists = shared ? workspace.joinedSetlists : workspace.setlists;
  const setlist = target.kind === 'setlist'
    ? lists.find(list => list.id === target.id) ?? parent?.setlists.find(list => list.id === target.id) : null;
  if (target.kind === 'setlist' ? !setlist : !projects.some(project => project.id === target.id)) return null;
  const projectId = target.kind === 'project' ? target.id : shared ? parent?.id : setlist?.projectId;
  const filter = projectId ? { kind: shared ? 'shared-project' as const : 'owned-project' as const, projectId } : { kind: 'all' as const };
  return {
    version: 1, workspaceMode: 'setlists', filter, parentFilter: filter, view: setlist ? 'detail' : 'list',
    setlistId: setlist?.id ?? null, songId: setlist?.songs.find(song => song.id === target.songId)?.id ?? setlist?.songs[0]?.id ?? null,
  };
}
