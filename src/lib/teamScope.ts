import type { AppLanguage, LibraryRole, Project, Setlist, TeamManagementScope } from '../types';
import { isTeamAdministrator } from './teamPermissions';
import { compareNaturalNames } from '../utils/naturalNameCompare';

export interface TeamWorkspaceScopeSource {
  projects: readonly Project[];
  setlists: readonly Setlist[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

const isResource = (value: unknown): value is TeamManagementScope['projects'][number] & Record<string, unknown> =>
  isRecord(value) && typeof value.id === 'string' && value.id.length > 0
  && typeof value.name === 'string' && typeof value.archived === 'boolean';

// Scope arrays are complete. Reject a malformed payload as a whole instead of
// silently dropping entries and presenting an incomplete list as the full scope.
export const normalizeTeamManagementScope = (value: unknown, role: LibraryRole): TeamManagementScope | undefined => {
  if (!isRecord(value) || !Array.isArray(value.projects) || !Array.isArray(value.setlists)) return undefined;
  if (!value.projects.every(isResource) || !value.setlists.every((item): item is TeamManagementScope['setlists'][number] =>
    isResource(item)
    && (item.projectId === null || (typeof item.projectId === 'string' && item.projectId.length > 0))
    && (item.access === 'created' || item.access === 'assigned' || item.access === 'project' || item.access === 'administrator')
    && (isTeamAdministrator(role) || item.access !== 'administrator')
  )) return undefined;
  if (new Set(value.projects.map((item) => item.id)).size !== value.projects.length
    || new Set(value.setlists.map((item) => item.id)).size !== value.setlists.length) return undefined;
  return {
    projects: value.projects.map(({ id, name, archived }) => ({ id, name, archived })),
    setlists: value.setlists.map(({ id, name, archived, projectId, access }) => ({ id, name, archived, projectId, access })),
  };
};

const compareResources = (a: { archived: boolean; name: string; id: string }, b: { archived: boolean; name: string; id: string }) =>
  Number(a.archived) - Number(b.archived) || compareNaturalNames(a.name, b.name) || a.id.localeCompare(b.id);

export const buildTeamManagementScope = (
  role: LibraryRole,
  { projects, setlists }: TeamWorkspaceScopeSource,
): TeamManagementScope | undefined => {
  if (!isTeamAdministrator(role)) return undefined;
  return {
    projects: projects
      .map(({ id, name, archived }) => ({ id, name, archived: Boolean(archived) }))
      .sort(compareResources),
    setlists: setlists
      .map(({ id, name, archived, projectId }) => ({
        id, name, archived: Boolean(archived), projectId: projectId ?? null,
        access: 'administrator' as const,
      }))
      .sort(compareResources),
  };
};

export const getTeamScopeSummary = (role: LibraryRole, scope: TeamManagementScope | undefined, language: AppLanguage) => {
  const zh = language === 'zh';
  if (isTeamAdministrator(role)) return zh ? '全團隊管理' : 'Entire team';
  if (role === 'viewer' && scope && !scope.projects.length && !scope.setlists.length) return zh ? '查看共用內容 · 個人 Capo' : 'View shared content · Personal capo';
  const resources = scope
    ? zh ? `${scope.projects.length} 個專案 · ${scope.setlists.length} 份歌單`
      : `${scope.projects.length} projects · ${scope.setlists.length} setlists`
    : zh ? '依個別任命' : 'Individual appointments';
  return role === 'editor' ? `${zh ? '全部歌曲' : 'All songs'} · ${resources}` : resources;
};
