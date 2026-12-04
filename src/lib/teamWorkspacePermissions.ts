import type { LibraryRole, Project, Setlist, StoredSong } from '../types';
import { isTeamAdministrator } from './teamPermissions';
import type { WorkspaceData } from './workspaceMerge';

export type TeamWorkspacePermissionCode =
  | 'team-library-read-only'
  | 'team-setlist-read-only'
  | 'team-project-read-only';

/** The caller must retain the local draft when this preflight fails. */
export class TeamWorkspacePermissionError extends Error {
  constructor(public readonly code: TeamWorkspacePermissionCode, public readonly resourceId: string) {
    const messages: Record<TeamWorkspacePermissionCode, string> = {
      'team-library-read-only': 'Your current role cannot save changes to team library songs.',
      'team-setlist-read-only': 'Your current role cannot save changes to this setlist.',
      'team-project-read-only': 'Your current role cannot save changes to this project.',
    };
    super(messages[code]);
    this.name = 'TeamWorkspacePermissionError';
  }
}

const without = (value: object, fields: readonly string[]) => Object.fromEntries(
  Object.entries(value).filter(([key]) => !fields.includes(key)),
);

// Compare JSON content rather than object insertion order. Undefined fields
// disappear just as they do in the repository's JSON request payloads.
const signature = (value: unknown) => JSON.stringify(value, (_key, item) => {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
  return Object.fromEntries(Object.keys(item).sort().map((key) => [key, item[key]]));
});

const revisionFields = ['updatedAt', 'updatedBy'] as const;
const localEntryFields = ['capo', 'personalCapoOverride', 'sourceArchivedAt', 'copySourceId', 'sourceBaseline'] as const;
const sharedSong = (song: StoredSong) => without(song, revisionFields);
const sharedProject = (project: Project) => without(project, revisionFields);
const sharedSetlist = (setlist: Setlist) => ({
  ...without(setlist, [...revisionFields, 'assignedToCurrentUser']),
  // Array order is authoritative when the repository persists entries.
  songs: setlist.songs.map((entry, order) => ({ ...without(entry, localEntryFields), order })),
});
const firstChange = <T extends { id: string }>(current: T[], baseline: T[], comparable: (item: T) => unknown) => {
  const before = new Map(baseline.map(item => [item.id, item]));
  for (const item of current) {
    const previous = before.get(item.id);
    if (!previous || signature(comparable(previous)) !== signature(comparable(item))) return item.id;
    before.delete(item.id);
  }
  return before.keys().next().value;
};

/** Check the entire draft before a raw workspace save so a role change preserves local edits. */
export const assertTeamWorkspaceSaveAllowed = (
  role: LibraryRole,
  current: WorkspaceData,
  baseline: WorkspaceData,
): void => {
  if (isTeamAdministrator(role)) return;

  if (role !== 'editor') {
    const songId = firstChange(current.songs, baseline.songs, sharedSong);
    if (songId) throw new TeamWorkspacePermissionError('team-library-read-only', songId);
  }

  // Resource managers edit through scoped operations. A team workspace draft may
  // contain unrelated or formerly authorized changes, so reject the whole save.
  const projectChange = firstChange(current.projects, baseline.projects, sharedProject);
  if (projectChange) throw new TeamWorkspacePermissionError('team-project-read-only', projectChange);
  const setlistChange = firstChange(current.setlists, baseline.setlists, sharedSetlist);
  if (setlistChange) throw new TeamWorkspacePermissionError('team-setlist-read-only', setlistChange);
};
