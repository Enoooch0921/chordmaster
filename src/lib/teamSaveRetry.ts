import type { LibraryRole, Setlist } from '../types';
import { getDefaultSectionOrder } from '../utils/setlistUtils';
import { sameScoreContent } from './chartRevision';
import { historySignature, type HistoryValue, type WorkspaceHistoryChange } from './workspaceHistory';
import type { TeamDraft } from './teamDrafts';
import type { WorkspaceData } from './workspaceMerge';

export class TeamSaveConflict extends Error {
  readonly code = '40001';
  constructor() { super('雲端內容已有其他修改，請檢查本機草稿。'); }
}

const fields = { songs: 'song', setlists: 'setlist', projects: 'project' } as const;
const collections = Object.keys(fields) as Array<keyof WorkspaceData>;

// Ignore timestamps, per-device preferences and provenance when recognizing an
// acknowledged write. Keep every shared musical value and the entry order.
const signature = (value: HistoryValue | undefined) => {
  if (!value) return 'null';
  if ('songs' in value) return historySignature({ ...value, archived: value.archived ?? false,
    projectId: value.projectId ?? null, songs: value.songs.map(({ scoreUpdatedAt, capo, copySourceId, ...entry }, order) => ({ ...entry, order })) });
  return historySignature('sections' in value ? { ...value, archivedAt: value.archivedAt ?? null } : { ...value, archived: value.archived ?? false });
};

// A manager selects a song ID. The database inserts its canonical score and
// section IDs. Recognize that representation only for a newly selected entry.
function withCanonicalManagerSelections(draft: TeamDraft, remote: WorkspaceData, role?: LibraryRole): TeamDraft {
  if (role !== 'setlist_manager' || !draft.workspace.setlists.length) return draft;
  const sources = new Map(remote.songs.map(song => [song.id, song]));
  const remoteLists = new Map(remote.setlists.map(list => [list.id, list]));
  const originals = new Map(draft.baseline.setlists.map(list => [list.id, list]));
  const setlists = draft.workspace.setlists.map(list => {
    const existingIds = new Set(originals.get(list.id)?.songs.map(entry => entry.id));
    const actual = new Map(remoteLists.get(list.id)?.songs.map(entry => [entry.id, entry]));
    return { ...list, songs: list.songs.map(entry => {
      if (existingIds.has(entry.id) || entry.songData || entry.copySourceId) return entry;
      const cloud = actual.get(entry.id);
      const source = sources.get(entry.songId);
      if (!cloud?.songData || cloud.songId !== entry.songId || !source || source.archivedAt || !sameScoreContent(source, cloud.songData)) return entry;
      const canonicalSections = source.sections.flatMap(section => section.id ? [section.id] : []);
      if (historySignature(entry.sectionOrder) !== historySignature(getDefaultSectionOrder(source))
          || historySignature(cloud.sectionOrder) !== historySignature(canonicalSections)) return entry;
      return { ...entry, songData: cloud.songData, sectionOrder: cloud.sectionOrder };
    }) };
  });
  return { ...draft, workspace: { ...draft.workspace, setlists } };
}

export function isTeamDraftApplied(snapshot: TeamDraft, remote: WorkspaceData, role?: LibraryRole) {
  const draft = withCanonicalManagerSelections(snapshot, remote, role);
  return collections.every(key => {
    const expected = new Map(draft.workspace[key].map(row => [row.id, row] as const));
    const actual = new Map(remote[key].map(row => [row.id, row] as const));
    const ids = new Set([...draft.baseline[key].map(row => row.id), ...expected.keys()]);
    return [...ids].every(id => signature(actual.get(id)) === signature(expected.get(id)));
  });
}

// Reconcile the durable intent against a fresh read, including an earlier
// request that may already have committed despite losing its HTTP response.
export function planTeamSaveRetry(snapshot: TeamDraft, remote: WorkspaceData, previousAttempt?: TeamDraft, role?: LibraryRole) {
  const draft = withCanonicalManagerSelections(snapshot, remote, role);
  const previous = previousAttempt && withCanonicalManagerSelections(previousAttempt, remote, role);
  const workspace = { songs: [...remote.songs], setlists: [...remote.setlists], projects: [...remote.projects] };
  const changes: WorkspaceHistoryChange[] = [];
  for (const key of collections) {
    const rows: HistoryValue[] = workspace[key];
    const original = new Map<string, HistoryValue>(draft.baseline[key].map(row => [row.id, row] as const));
    const desired = new Map<string, HistoryValue>(draft.workspace[key].map(row => [row.id, row] as const));
    const intermediate = new Map<string, HistoryValue>(previous?.workspace[key].map(row => [row.id, row] as const) ?? []);
    const previousIds = new Set(previous?.baseline[key].map(row => row.id));
    for (const id of new Set([...original.keys(), ...desired.keys(), ...intermediate.keys(), ...previousIds])) {
      const before = original.get(id) ?? previous?.baseline[key].find(row => row.id === id);
      const after = desired.get(id) ?? (original.has(id) ? undefined : before);
      const index = rows.findIndex(row => row.id === id);
      const cloud = rows[index];
      const cloudValue = signature(cloud);
      const unchanged = cloudValue === signature(before);
      const isIntermediate = (intermediate.has(id) || previousIds.has(id)) && cloudValue === signature(intermediate.get(id));
      if (cloudValue === signature(after)) continue;
      if (!unchanged && !isIntermediate) throw new TeamSaveConflict();
      if (!cloud || !after || (key === 'setlists' && ((cloud as Setlist).aiRevision ?? 0) !== ((before as Setlist)?.aiRevision ?? 0))) throw new TeamSaveConflict();
      // Only data fields belong to the draft. Authorization uses the live row.
      const next = { ...after, createdBy: cloud.createdBy,
        ...('songs' in cloud ? { assignedToCurrentUser: cloud.assignedToCurrentUser, aiRevision: cloud.aiRevision } : {}) };
      rows[index] = next;
      changes.push({ resource: fields[key], id, before: cloud, after: next });
    }
  }
  return { workspace, changes };
}
