import { IDBFactory } from 'fake-indexeddb';
import { expect, it, vi } from 'vitest';
import { readTeamDraft, removeTeamDraft, setTeamDraftRetry, writeTeamDraft } from './teamDrafts';
import { isTeamDraftApplied, planTeamSaveRetry, TeamSaveConflict } from './teamSaveRetry';
import type { WorkspaceData } from './workspaceMerge';

const workspace = (name: string): WorkspaceData => ({
  songs: [], projects: [], setlists: [{ id: 'list', name, displayMode: 'chord-fixed-key', songs: [], createdAt: 1, updatedAt: 10 }]
});

it('recovers the latest draft after a reload when an older write lost its response', async () => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  try {
    const first = await writeTeamDraft('user', 'team', workspace('A'), workspace('Original'));
    await writeTeamDraft('user', 'team', workspace('B'), workspace('Original'));
    await setTeamDraftRetry(first, true, first);
    const draft = (await readTeamDraft('user', 'team'))!;
    expect(draft.retryOnReconnect).toBe(true);
    const previous = { ...draft, ...draft.previousAttempt! };
    for (const name of ['A', 'Original']) {
      const plan = planTeamSaveRetry(draft, workspace(name), previous);
      expect(plan.changes).toHaveLength(1);
      expect(plan.workspace.setlists[0].name).toBe('B');
    }
    expect(planTeamSaveRetry(draft, workspace('B'), previous).changes).toEqual([]);
    expect(() => planTeamSaveRetry(draft, workspace('Another member'), previous)).toThrow(TeamSaveConflict);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('never clears a newer unrelated deletion when cleaning up a compact retry', async () => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  try {
    const stale = await writeTeamDraft('user', 'team', workspace('Published'), workspace('Original'));
    const current = { ...workspace('Original'), projects: [{ id: 'p', name: 'Project', createdAt: 1, updatedAt: 1 }] };
    await writeTeamDraft('user', 'team', workspace('Original'), current);
    await removeTeamDraft('user', 'team', stale);
    const draft = await readTeamDraft('user', 'team');
    expect(draft?.baseline.projects[0].id).toBe('p');
    expect(draft?.workspace.projects).toEqual([]);
  } finally {
    vi.unstubAllGlobals();
  }
});

it.each([true, false])('recognizes only the canonical server copy of a manager selection (section has ID: %s)', hasId => {
  const baseline = workspace('Sunday');
  const song = { id: 'source', title: 'Hymn', originalKey: 'D' as const, currentKey: 'D' as const, updatedAt: 1,
    timeSignature: '4/4', sections: [{ id: hasId ? 'verse' : undefined, title: 'Verse', bars: [] }] };
  baseline.songs.push(song);
  const local = structuredClone(baseline);
  local.setlists[0].songs = [{ id: 'new', setlistId: 'list', songId: song.id, order: 0,
    sectionOrder: [hasId ? 'verse' : 'section-0'], overrideKey: 'D' }];
  const draft = { version: 2 as const, userId: 'user', libraryId: 'team', savedAt: 2, workspace: local, baseline };
  const remote = structuredClone(local);
  remote.setlists[0].songs[0] = { ...remote.setlists[0].songs[0], songData: song, sectionOrder: hasId ? ['verse'] : [] };
  expect(planTeamSaveRetry(draft, remote, undefined, 'setlist_manager').changes).toEqual([]);
  expect(isTeamDraftApplied(draft, remote, 'setlist_manager')).toBe(true);
  expect(() => planTeamSaveRetry(draft, remote, undefined, 'editor')).toThrow(TeamSaveConflict);
  remote.setlists[0].songs[0].songData = { ...song, tempo: 190 };
  expect(() => planTeamSaveRetry(draft, remote, undefined, 'setlist_manager')).toThrow(TeamSaveConflict);
});
