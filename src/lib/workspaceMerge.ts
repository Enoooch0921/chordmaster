import type { Project, Setlist, StoredSong } from '../types';
import { isLocalOnlySymbolTestSong } from './symbolTestSongs';
import { historySignature } from './workspaceHistory';

export interface WorkspaceData {
  songs: StoredSong[];
  setlists: Setlist[];
  projects: Project[];
}

// Values are the last observed remote revision, not the device's deletion time.
// A remote edit newer than that revision must survive an offline deletion.
export type WorkspaceDeletions = Record<keyof WorkspaceData, Record<string, number>>;

export function editedSetlistRevisions(current: Setlist[], baseline: Setlist[]): Record<string, number> {
  const originals = new Map(baseline.map(setlist => [setlist.id, setlist]));
  const changed: [string, number][] = [];
  for (const setlist of current) {
    const original = originals.get(setlist.id);
    originals.delete(setlist.id);
    if (!original || historySignature(setlist) !== historySignature(original)) {
      changed.push([setlist.id, setlist.aiRevision ?? original?.aiRevision ?? 0]);
    }
  }
  for (const removed of originals.values()) changed.push([removed.id, removed.aiRevision ?? 0]);
  return Object.fromEntries(changed);
}

export function conflictingAiSetlist(local: WorkspaceData & {
  setlistRevisions?: Record<string, number>; deletions?: WorkspaceDeletions;
}, remote: WorkspaceData) {
  // Old queues did not distinguish edited rows from the full local snapshot.
  const observed = local.setlistRevisions ?? Object.fromEntries([
    ...local.setlists.map(setlist => [setlist.id, setlist.aiRevision ?? 0]),
    ...Object.keys(local.deletions?.setlists ?? {}).map(id => [id, 0])
  ]);
  return remote.setlists.find(setlist => Object.hasOwn(observed, setlist.id)
    && (setlist.aiRevision ?? 0) !== observed[setlist.id]);
}

export const collectWorkspaceDeletions = (
  current: WorkspaceData,
  baseline: WorkspaceData,
  previous?: WorkspaceDeletions
): WorkspaceDeletions => {
  const collect = (key: keyof WorkspaceData) => {
    const present = new Set(current[key].map((item) => item.id));
    const deleted = { ...previous?.[key] };
    for (const item of baseline[key]) {
      if (!present.has(item.id)) deleted[item.id] ??= item.updatedAt;
    }
    for (const id of present) delete deleted[id];
    return deleted;
  };
  return { songs: collect('songs'), setlists: collect('setlists'), projects: collect('projects') };
};

const mergeItems = <T extends { id: string; updatedAt: number }>(
  local: T[], remote: T[], deletions: Record<string, number> = {}
) => {
  const merged = new Map(local.map((item) => [item.id, item]));
  for (const item of remote) {
    const localItem = merged.get(item.id);
    const deletedRevision = Object.hasOwn(deletions, item.id) ? deletions[item.id] : undefined;
    if (!localItem && deletedRevision !== undefined && item.updatedAt <= deletedRevision) continue;
    if (!localItem || !(localItem.updatedAt > item.updatedAt)) merged.set(item.id, item);
  }
  return [...merged.values()];
};

export const mergeWorkspaceByUpdatedAt = (
  local: WorkspaceData & { savedAt?: number; deletions?: WorkspaceDeletions; setlistRevisions?: Record<string, number> },
  remote: WorkspaceData
): WorkspaceData => ({
  songs: mergeItems(local.songs, remote.songs.filter((song) => !isLocalOnlySymbolTestSong(song)), local.deletions?.songs),
  setlists: mergeItems(local.setlistRevisions
    ? local.setlists.filter(setlist => Object.hasOwn(local.setlistRevisions!, setlist.id))
    : local.setlists, remote.setlists, local.deletions?.setlists),
  projects: mergeItems(local.projects, remote.projects, local.deletions?.projects)
});

export const parseWorkspaceDeletions = (value: unknown): WorkspaceDeletions | undefined => {
  if (!value || typeof value !== 'object') return undefined;
  const result = { songs: {}, setlists: {}, projects: {} } as WorkspaceDeletions;
  for (const key of ['songs', 'setlists', 'projects'] as const) {
    const entries = (value as Record<string, unknown>)[key];
    if (!entries || typeof entries !== 'object' || Array.isArray(entries)) return undefined;
    for (const [id, revision] of Object.entries(entries)) {
      if (typeof revision !== 'number' || !Number.isFinite(revision) || revision < 0) return undefined;
      Object.defineProperty(result[key], id, { value: revision, enumerable: true, configurable: true, writable: true });
    }
  }
  return result;
};
