import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import type { Setlist } from '../types';
import { collectWorkspaceDeletions, conflictingAiSetlist, editedSetlistRevisions, mergeWorkspaceByUpdatedAt, type WorkspaceData } from './workspaceMerge';
import { syncWorkspaceDiff } from './sync';
import type { WorkspaceRepository } from './repository';
import { clearPendingSync, readPendingSyncRaw, loadPendingSync, savePendingSync } from './workspace';

const empty = (): WorkspaceData => ({ songs: [], setlists: [], projects: [] });
const project = (id: string, updatedAt: number) => ({ id, name: id, updatedAt, createdAt: 1 });

describe('offline workspace reconciliation', () => {
  it('never treats an unseen remote item as deleted, including legacy queues', async () => {
    const remote = { ...empty(), projects: [project('other-device', 200)] };
    const merged = mergeWorkspaceByUpdatedAt({ ...empty(), savedAt: 300 }, remote);
    const deleteProject = vi.fn();
    await syncWorkspaceDiff({ repository: { deleteProject } as unknown as WorkspaceRepository,
      ...merged, savedSongs: [], savedSetlists: [], savedProjects: remote.projects });
    expect(merged.projects).toEqual(remote.projects);
    expect(deleteProject).not.toHaveBeenCalled();
  });

  it('deletes only explicitly removed baseline records', () => {
    const baseline = { ...empty(), projects: [project('deleted', 100)] };
    const local = { ...empty(), deletions: collectWorkspaceDeletions(empty(), baseline) };
    const merged = mergeWorkspaceByUpdatedAt(local, { ...baseline, projects: [...baseline.projects, project('unseen', 50)] });
    expect(merged.projects.map((item) => item.id)).toEqual(['unseen']);
  });

  it('preserves remote edits made after the deleted version was last seen', () => {
    const baseline = { ...empty(), projects: [project('updated', 100)] };
    const merged = mergeWorkspaceByUpdatedAt({ ...empty(), savedAt: 9999,
      deletions: collectWorkspaceDeletions(empty(), baseline) }, { ...empty(), projects: [project('updated', 101)] });
    expect(merged.projects).toHaveLength(1);
  });

  it('blocks stale offline changes and deletions when an AI arrangement has been confirmed', () => {
    const original: Setlist = { id: 'sunday', name: 'Sunday', aiRevision: 2, displayMode: 'chord-fixed-key',
      songs: [], createdAt: 1, updatedAt: 200 };
    const localOnly: Setlist = { ...original, id: 'other', aiRevision: 0, updatedAt: 400 };
    const remote = { ...empty(), setlists: [{ ...original, name: 'Sunday service', aiRevision: 3, updatedAt: 300 },
      { ...localOnly, name: 'Fresh arrangement', aiRevision: 1, updatedAt: 390 }] };
    const edited = [{ ...original, name: 'Offline rename', updatedAt: 500 }, localOnly];
    const pending = { ...empty(), setlists: edited, setlistRevisions: editedSetlistRevisions(edited, [original, localOnly]) };
    expect(pending.setlistRevisions).toEqual({ sunday: 2 });
    expect(conflictingAiSetlist(pending, remote)?.id).toBe('sunday');
    const noChanges = { ...pending, setlists: [original, localOnly], setlistRevisions: {} };
    expect(conflictingAiSetlist(noChanges, remote)).toBeUndefined();
    expect(mergeWorkspaceByUpdatedAt(noChanges, remote).setlists).toEqual(remote.setlists);
    const deletion = { ...pending, setlists: [localOnly], setlistRevisions: editedSetlistRevisions([localOnly], [original, localOnly]) };
    expect(conflictingAiSetlist(deletion, remote)?.id).toBe('sunday');
    expect(conflictingAiSetlist({ ...deletion, setlistRevisions: undefined,
      deletions: { setlists: { sunday: 200 }, songs: {}, projects: {} } }, remote)?.id).toBe('sunday');
  });

  it('clears deletion evidence when the user restores an item', () => {
    const baseline = { ...empty(), projects: [project('restored', 100)] };
    const deletions = collectWorkspaceDeletions(empty(), baseline);
    expect(collectWorkspaceDeletions(baseline, baseline, deletions).projects).toEqual({});
  });

  it('round-trips deletion evidence without clearing another account queue', async () => {
    vi.stubGlobal('indexedDB', new IDBFactory());
    localStorage.clear();
    const baseline = { ...empty(), projects: [project('deleted', 100)] };
    const deletions = collectWorkspaceDeletions(empty(), baseline);
    const a = { userId: 'a', libraryId: 'personal-a' };
    const b = { userId: 'b', libraryId: 'personal-b' };
    await savePendingSync({ ...empty(), ...a, savedAt: 300, deletions });
    await savePendingSync({ ...empty(), ...b, savedAt: 400 });
    await clearPendingSync(b, (await readPendingSyncRaw(b))!);
    expect(await loadPendingSync(b)).toBeNull();
    expect((await loadPendingSync(a))?.deletions).toEqual(deletions);
    expect(mergeWorkspaceByUpdatedAt((await loadPendingSync(a))!, baseline).projects).toEqual([]);
  });
});
