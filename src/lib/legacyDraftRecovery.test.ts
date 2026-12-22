import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Setlist, StoredSong, WorkspaceSnapshot } from '../types';
import { recoverLegacyDraft, type RecoveryInserts } from './legacyDraftRecovery';
import { clearPendingSync, hasPendingSync, loadPendingSync, parsePendingSync, PENDING_SYNC_STORAGE_KEY,
  readPendingSyncRaw, savePendingSync } from './workspace';
import { readWorkspaceCache } from './workspaceDatabase';
import { mergeWorkspaceByUpdatedAt } from './workspaceMerge';

const scope = { userId: 'u', libraryId: 'p' };
const scopedKey = 'chordmaster.pending-sync.v2.u.p';
const song = (id: string, updatedAt = 100): StoredSong => ({
  id, updatedAt, title: id, originalKey: 'C', currentKey: 'C', timeSignature: '4/4',
  sections: [{ title: 'Verse', bars: [{ chords: ['C'] }] }]
});
const project = { id: 'project', name: 'Project', createdAt: 1, updatedAt: 100 };
const list: Setlist = { id: 'list', name: 'Service', createdAt: 1, updatedAt: 100, projectId: 'project',
  displayMode: 'chord-fixed-key', songs: [{ id: 'entry', songId: 'song', setlistId: 'list', order: 0, sectionOrder: [] }] };
const backup = { savedAt: 999, songs: [song('song')], projects: [project], setlists: [list] };
const empty = (): WorkspaceSnapshot => ({ songs: [], setlists: [], projects: [], joinedProjects: [], joinedSetlists: [], lastSavedAt: null });
const seed = (data: unknown = backup) => {
  const raw = JSON.stringify(data);
  localStorage.setItem(PENDING_SYNC_STORAGE_KEY, raw);
  return raw;
};
function repository(remote = empty()) {
  const loadLibraryWorkspace = vi.fn(async () => structuredClone(remote));
  const insertRecoveryRows = vi.fn(async (_libraryId: string, rows: RecoveryInserts, check: () => void) => {
    check();
    remote.songs.push(...rows.songs);
    remote.projects.push(...rows.projects);
    remote.setlists.push(...rows.setlists.map(item => ({ ...item, songs: [] })));
    for (const item of rows.entries) remote.setlists.find(row => row.id === item.id)!.songs.push(...item.songs);
  });
  return { loadLibraryWorkspace, insertRecoveryRows, remote };
}
const quota = () => { throw new DOMException('Full', 'QuotaExceededError'); };
beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('indexedDB', new IDBFactory());
});
afterEach(() => vi.unstubAllGlobals());

describe('personal IndexedDB queue', () => {
  it('stores large drafts with exhausted Web Storage and compares the exact version before clearing', async () => {
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(quota);
    const payload = { ...backup, ...scope, songs: [{ ...song('song'), title: 'x'.repeat(5_500_000) }] };
    await savePendingSync(payload);
    const first = (await readPendingSyncRaw(scope))!;
    expect(first.length).toBeGreaterThan(5 * 1024 * 1024);
    expect(await hasPendingSync(scope)).toBe(true);
    await savePendingSync({ ...backup, ...scope, savedAt: 1000 });
    expect(await clearPendingSync(scope, first)).toBe(false);
    expect((await loadPendingSync(scope))?.savedAt).toBe(1000);
    expect(set).not.toHaveBeenCalled();
  });

  it('keeps a scoped Web Storage queue until an exact migration commits', async () => {
    const raw = JSON.stringify({ ...scope, ...backup, setlistRevisions: { list: 4 } });
    localStorage.setItem(scopedKey, raw);
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(quota);
    await expect(loadPendingSync(scope)).rejects.toThrow('Full');
    expect(localStorage.getItem(scopedKey)).toBe(raw);
    put.mockRestore();
    expect((await loadPendingSync(scope))?.setlistRevisions).toEqual({ list: 4 });
    expect(await readWorkspaceCache(scopedKey)).toBe(raw);
    expect(localStorage.getItem(scopedKey)).toBeNull();
  });

  it('keeps the cloud version on identical or unknown edit times', () => {
    const pending = parsePendingSync(JSON.stringify({ ...backup, songs: [{ ...song('song'), updatedAt: undefined }] }));
    const remote = { songs: [{ ...song('song'), title: 'Cloud' }], projects: [{ ...project, name: 'Cloud' }],
      setlists: [{ ...list, name: 'Cloud' }] };
    expect(mergeWorkspaceByUpdatedAt(pending, remote)).toEqual(remote);
  });
});

describe('confirmed legacy recovery', () => {
  it('keeps newer cloud data, ignores old deletes and retains the original in IndexedDB even at Web Storage quota', async () => {
    const raw = seed({ ...backup, deletions: { songs: { unseen: 999 }, projects: {}, setlists: {} } });
    const repo = repository({ ...empty(), songs: [song('song', 200), song('unseen')], projects: [project], setlists: [list] });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(quota);
    await recoverLegacyDraft(raw, scope, repo, vi.fn());
    expect(repo.insertRecoveryRows).not.toHaveBeenCalled();
    expect(JSON.parse(String(await readWorkspaceCache('legacy-recovery:["u","p",999]'))).raw).toBe(raw);
    expect(localStorage.getItem(PENDING_SYNC_STORAGE_KEY)).toBeNull();
  });

  it('inserts missing rows and remaps newer edits to independent copies with fresh entry IDs', async () => {
    const raw = seed({ ...backup, songs: [song('song'), song('missing')] });
    const repo = repository({ ...empty(), songs: [{ ...song('song', 80), title: 'Keep' }],
      projects: [{ ...project, name: 'Keep', updatedAt: 80 }], setlists: [{ ...list, name: 'Keep', updatedAt: 80 }] });
    const plan = await recoverLegacyDraft(raw, scope, repo, vi.fn());
    expect(plan.songs[0].title).toContain('恢復副本');
    expect(plan.songs[0].id).not.toBe('song');
    expect(plan.songs[1].id).toBe('missing');
    expect(plan.projects[0].id).not.toBe(project.id);
    expect(plan.setlists[0].projectId).toBe(plan.projects[0].id);
    expect(plan.setlists[0].id).not.toBe(list.id);
    expect(plan.setlists[0].songs[0].songId).toBe(plan.songs[0].id);
    expect(plan.setlists[0].songs[0].id).not.toBe('entry');
    expect(repo.loadLibraryWorkspace).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem(PENDING_SYNC_STORAGE_KEY)).toBeNull();
  });

  it('resumes partial inserts without duplicating copies or discarding the original early', async () => {
    const raw = seed();
    const repo = repository();
    repo.insertRecoveryRows.mockImplementationOnce(async (_, rows) => {
      repo.remote.songs.push(...rows.songs);
      repo.remote.setlists.push({ ...rows.setlists[0], songs: [] });
      throw new Error('Network interrupted');
    });
    await expect(recoverLegacyDraft(raw, scope, repo, vi.fn())).rejects.toThrow('Network');
    expect(localStorage.getItem(PENDING_SYNC_STORAGE_KEY)).toBe(raw);
    await recoverLegacyDraft(raw, scope, repo, vi.fn());
    expect(repo.remote.setlists).toHaveLength(1);
    expect(repo.remote.setlists[0].songs).toHaveLength(1);
    expect(repo.remote.songs).toHaveLength(1);
    expect(localStorage.getItem(PENDING_SYNC_STORAGE_KEY)).toBeNull();
  });

  it('blocks a mismatched owner, an outstanding queue and an aborted IndexedDB transaction', async () => {
    const raw = seed({ ...backup, ...scope });
    const repo = repository();
    await expect(recoverLegacyDraft(raw, { ...scope, userId: 'other' }, repo, vi.fn())).rejects.toThrow();
    await savePendingSync({ ...backup, ...scope });
    await expect(recoverLegacyDraft(raw, scope, repo, vi.fn())).rejects.toThrow('待同步');
    expect(repo.loadLibraryWorkspace).not.toHaveBeenCalled();
    await clearPendingSync(scope, (await readPendingSyncRaw(scope))!);
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(quota);
    await expect(recoverLegacyDraft(raw, scope, repo, vi.fn())).rejects.toThrow('Full');
    expect(repo.insertRecoveryRows).not.toHaveBeenCalled();
    expect(localStorage.getItem(PENDING_SYNC_STORAGE_KEY)).toBe(raw);
  });

  it('does not mistake a concurrent insert with the same ID for a verified song', async () => {
    const raw = seed({ ...backup, projects: [], setlists: [] });
    const repo = repository();
    repo.insertRecoveryRows.mockImplementationOnce(async () => {
      repo.remote.songs.push({ ...song('song', 300), title: 'Concurrent edit' });
      throw new Error('Duplicate ID');
    });
    await expect(recoverLegacyDraft(raw, scope, repo, vi.fn())).rejects.toThrow('Duplicate ID');
    await expect(recoverLegacyDraft(raw, scope, repo, vi.fn())).rejects.toThrow('其他修改');
    expect(repo.insertRecoveryRows).toHaveBeenCalledOnce();
    expect(repo.remote.songs[0].title).toBe('Concurrent edit');
    expect(localStorage.getItem(PENDING_SYNC_STORAGE_KEY)).toBe(raw);
  });

  it('stops if the original changes and does not clear a backup on incomplete readback', async () => {
    const raw = seed();
    const repo = repository();
    repo.insertRecoveryRows.mockResolvedValueOnce(undefined);
    await expect(recoverLegacyDraft(raw, scope, repo, vi.fn())).rejects.toThrow('not yet confirmed');
    expect(localStorage.getItem(PENDING_SYNC_STORAGE_KEY)).toBe(raw);
    const replacement = seed({ ...backup, savedAt: 1001 });
    await expect(recoverLegacyDraft(raw, scope, repo, vi.fn())).rejects.toThrow('已變更');
    expect(localStorage.getItem(PENDING_SYNC_STORAGE_KEY)).toBe(replacement);
  });
});
