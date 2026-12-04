import { describe, expect, it } from 'vitest';
import type { LibraryRole, SetlistSong, StoredSong } from '../types';
import type { WorkspaceData } from './workspaceMerge';
import { assertTeamWorkspaceSaveAllowed, TeamWorkspacePermissionError } from './teamWorkspacePermissions';

const song: StoredSong = {
  id: 'song', title: 'Shared chart', originalKey: 'C', currentKey: 'C', timeSignature: '4/4',
  sections: [{ id: 'verse', title: 'Verse', bars: [{ id: 'bar', chords: ['C'] }] }, { id: 'chorus', title: 'Chorus', bars: [] }],
  updatedAt: 1,
};
const entry: SetlistSong = {
  id: 'entry', setlistId: 'list', songId: song.id, order: 0, overrideKey: 'C',
  sectionOrder: ['verse', 'chorus'], songData: { ...structuredClone(song), title: 'Arranged chart' },
};
const workspace = (): WorkspaceData => structuredClone({
  songs: [song],
  setlists: [{ id: 'list', name: 'Sunday', createdBy: 'me', displayMode: 'chord-fixed-key', createdAt: 1, updatedAt: 1, songs: [entry] }],
  projects: [{ id: 'project', name: 'Services', createdBy: 'me', createdAt: 1, updatedAt: 1 }],
});

const expectDenied = (role: LibraryRole, next: WorkspaceData, before: WorkspaceData, code: TeamWorkspacePermissionError['code']) => {
  try {
    assertTeamWorkspaceSaveAllowed(role, next, before);
    throw new Error('Expected the save to be rejected');
  } catch (error) {
    expect(error).toBeInstanceOf(TeamWorkspacePermissionError);
    expect((error as TeamWorkspacePermissionError).code).toBe(code);
  }
};

describe('team workspace save preflight', () => {
  it.each(['owner', 'admin'] as LibraryRole[])('allows %s to save the complete workspace', (role) => {
    const before = workspace();
    const next = workspace();
    next.songs[0].title = 'Edited song';
    next.setlists[0].songs[0].songData!.sections = [];
    next.projects = [];
    expect(() => assertTeamWorkspaceSaveAllowed(role, next, before)).not.toThrow();
  });

  it('preserves a former editor’s draft when the role no longer permits library changes', () => {
    const before = workspace();
    const next = workspace();
    next.songs[0].sections[0].bars[0].chords = ['Dm'];
    const draft = structuredClone(next);
    expectDenied('setlist_manager', next, before, 'team-library-read-only');
    expect(next).toEqual(draft);
  });

  it.each(['editor', 'viewer', 'setlist_manager'] as const)('requires scoped saves even for lists formerly created by or assigned to %s', role => {
    const before = workspace();
    before.setlists[0].assignedToCurrentUser = true;
    const next = structuredClone(before);
    next.setlists[0].songs[0].overrideKey = 'D';
    expectDenied(role, next, before, 'team-setlist-read-only');
    next.projects[0].name = 'Renamed';
    expectDenied(role, next, before, 'team-project-read-only');
  });

  it('does not treat timestamp, object-key order or personal Capo changes as shared editing', () => {
    const before = workspace();
    const next = workspace();
    next.songs[0] = { updatedBy: 'remote', ...next.songs[0], updatedAt: 20 };
    next.projects[0].updatedAt = 20;
    next.setlists[0].updatedAt = 20;
    next.setlists[0].assignedToCurrentUser = false;
    next.setlists[0].songs[0].capo = 4;
    next.setlists[0].songs[0].personalCapoOverride = 4;
    next.setlists[0].songs[0].sourceArchivedAt = 20;
    next.setlists[0].songs[0].copySourceId = 'discarded-provenance';
    expect(() => assertTeamWorkspaceSaveAllowed('viewer', next, before)).not.toThrow();
  });

  it.each(['songs', 'setlists', 'projects'] as const)('rejects viewer %s deletion as a shared change', (collection) => {
    const before = workspace();
    const next = workspace();
    next[collection] = [];
    const code = collection === 'songs' ? 'team-library-read-only' : collection === 'setlists' ? 'team-setlist-read-only' : 'team-project-read-only';
    expectDenied('viewer', next, before, code);
  });

  it('lets library managers save source changes, including when a former list grant is present', () => {
    const before = workspace();
    before.setlists[0].createdBy = 'other';
    before.setlists[0].assignedToCurrentUser = true;
    const next = structuredClone(before);
    next.songs[0].title = 'Edited source';
    expect(() => assertTeamWorkspaceSaveAllowed('editor', next, before)).not.toThrow();
    next.setlists[0].songs[0].songData!.title = 'Edited arrangement';
    expectDenied('editor', next, before, 'team-setlist-read-only');
    before.setlists[0].assignedToCurrentUser = false;
    expectDenied('editor', next, before, 'team-setlist-read-only');

    const foreignProject = workspace();
    foreignProject.projects[0].createdBy = 'other';
    const changed = structuredClone(foreignProject);
    changed.projects[0].createdBy = 'me';
    changed.projects[0].name = 'Changed';
    expectDenied('editor', changed, foreignProject, 'team-project-read-only');
  });
});
