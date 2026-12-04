import { IDBFactory } from 'fake-indexeddb';
import { expect, it, vi } from 'vitest';
import { readTeamDraft, removeTeamDraft, setTeamDraftRetry, writeTeamDraft } from './teamDrafts';
import { planTeamSaveRetry, TeamSaveConflict } from './teamSaveRetry';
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
