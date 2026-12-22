import { webcrypto } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LibraryRole, Project, Setlist, Song, StoredSong, WorkspaceSnapshot } from '../types';

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn()
}));

vi.mock('./supabase', () => ({
  supabase: {
    from: mocks.from,
    rpc: mocks.rpc
  }
}));

import { createCloudRepository } from './repository';
import { normalizeStoredSetlist } from './workspace';
import { syncWorkspaceDiff } from './sync';

const makeBuilder = (overrides: Record<string, unknown> = {}) => {
  const builder: Record<string, ReturnType<typeof vi.fn>> = {};
  ['select', 'eq', 'in', 'not', 'order', 'limit', 'delete', 'update', 'abortSignal'].forEach((method) => {
    builder[method] = vi.fn(() => builder);
  });
  builder.maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
  builder.returns = vi.fn().mockResolvedValue({ data: [], error: null });
  builder.upsert = vi.fn().mockResolvedValue({ error: null });
  builder.insert = vi.fn().mockResolvedValue({ error: null });
  Object.assign(builder, overrides);
  return builder;
};

const makeSong = (overrides: Partial<StoredSong> = {}): StoredSong => ({
  id: 'song-1',
  title: 'Test Song',
  originalKey: 'C',
  currentKey: 'C',
  timeSignature: '4/4',
  sections: [{ title: 'Verse', bars: [{ chords: ['C'] }] }],
  createdBy: 'copied-user',
  updatedAt: Date.UTC(2026, 7, 1),
  ...overrides
});

const emptyWorkspace = (songs: StoredSong[] = []): WorkspaceSnapshot => ({
  songs,
  setlists: [],
  joinedSetlists: [],
  projects: [],
  joinedProjects: [],
  lastSavedAt: null
});

const createRepository = () => createCloudRepository({
  userId: 'user-1',
  email: 'user@example.com',
  name: 'User One'
});

const installLocalStorageMock = () => {
  const storage = new Map<string, string>();
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      getItem: vi.fn((key: string) => storage.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => storage.set(key, String(value))),
      removeItem: vi.fn((key: string) => storage.delete(key)),
      clear: vi.fn(() => storage.clear())
    }
  });
};

describe('cloud repository personal workspace imports', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('crypto', webcrypto);
    installLocalStorageMock();
    mocks.rpc.mockResolvedValue({ data: [], error: null });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shares concurrent personal library opens and skips unchanged metadata writes', async () => {
    const existing = (data: object) => makeBuilder({ maybeSingle: vi.fn().mockResolvedValue({ data, error: null }) });
    const library = existing({ id: 'personal-1', owner_user_id: 'user-1', kind: 'personal' });
    const profile = existing({ email: 'user@example.com', display_name: 'User One', avatar_url: null });
    const membership = existing({ role: 'owner' });
    const tables: Record<string, typeof library> = { libraries: library, profiles: profile, library_members: membership };
    mocks.from.mockImplementation((table: string) => tables[table]);
    const repo = createRepository();
    expect(await Promise.all([repo.getPersonalLibraryId(), repo.getPersonalLibraryId()])).toEqual(['personal-1', 'personal-1']);
    expect(library.maybeSingle).toHaveBeenCalledOnce();
    expect(library.insert).not.toHaveBeenCalled();
    expect(profile.upsert).not.toHaveBeenCalled();
    expect(membership.insert).not.toHaveBeenCalled();
  });

  it('never updates or upserts on a legacy recovery collision, and pins the destination to personal', async () => {
    const existing = (data: object) => makeBuilder({ maybeSingle: vi.fn().mockResolvedValue({ data, error: null }) });
    const songs = makeBuilder({ insert: vi.fn().mockResolvedValue({ error: { code: '23505' } }) });
    const tables: Record<string, typeof songs> = {
      libraries: existing({ id: 'personal-1', owner_user_id: 'user-1', kind: 'personal' }),
      profiles: existing({ email: 'user@example.com', display_name: 'User One', avatar_url: null }),
      library_members: existing({ role: 'owner' }), songs
    };
    mocks.from.mockImplementation((table: string) => tables[table]);
    const repo = createRepository();
    const rows = { songs: [makeSong()], projects: [], setlists: [], entries: [] };
    await expect(repo.insertRecoveryRows('other', rows, vi.fn())).rejects.toThrow();
    expect(songs.insert).not.toHaveBeenCalled();
    await expect(repo.insertRecoveryRows('personal-1', rows, vi.fn())).rejects.toMatchObject({ code: '23505' });
    expect(songs.insert).toHaveBeenCalledWith([expect.objectContaining({ id: 'song-1', library_id: 'personal-1' })]);
    expect(songs.update).not.toHaveBeenCalled();
    expect(songs.upsert).not.toHaveBeenCalled();
    expect(songs.delete).not.toHaveBeenCalled();
  });

  it('limits permanent deletion to selected songs still in the user’s personal trash', async () => {
    const existing = (data: object) => makeBuilder({ maybeSingle: vi.fn().mockResolvedValue({ data, error: null }) });
    const songs = makeBuilder({ select: vi.fn().mockResolvedValue({ data: [{ id: 'trashed' }], error: null }) });
    const tables: Record<string, typeof songs> = {
      libraries: existing({ id: 'personal-1', owner_user_id: 'user-1', kind: 'personal' }),
      profiles: existing({ email: 'user@example.com', display_name: 'User One', avatar_url: null }),
      library_members: existing({ role: 'owner' }),
      songs
    };
    mocks.from.mockImplementation((table: string) => tables[table]);
    const repo = createRepository();
    await expect(repo.deletePersonalTrashedSongs('other', ['trashed'])).rejects.toThrow();
    expect(songs.delete).not.toHaveBeenCalled();
    const requested = ['trashed', 'restored-elsewhere'];
    expect(await repo.deletePersonalTrashedSongs('personal-1', requested)).toEqual(['trashed']);
    expect(songs.eq).toHaveBeenCalledWith('library_id', 'personal-1');
    expect(songs.in).toHaveBeenCalledWith('id', requested);
    expect(songs.not).toHaveBeenCalledWith('archived_at', 'is', null);
  });

  it('uses the same primary key on concurrent first logins and a distinct key for another account', async () => {
    type PersonalRow = { id: string; kind: string; owner_user_id: string };
    const saved = new Map<string, PersonalRow>();
    const insert = vi.fn(async (row: PersonalRow) => {
      if (saved.has(row.id)) return { error: { code: '23505' } };
      saved.set(row.id, row);
      return { error: null };
    });
    const lookup = vi.fn(async (owner?: string) => ({
      data: [...saved.values()].find(row => row.owner_user_id === owner) ?? null, error: null,
    }));
    const libraryQueries: ReturnType<typeof makeBuilder>[] = [];
    const profile = makeBuilder();
    const savedMemberships = new Set<string>();
    const memberInsert = vi.fn(async (row: { library_id: string; user_id: string; role: string }) => {
      const key = `${row.library_id}:${row.user_id}`;
      if (savedMemberships.has(key)) return { error: { code: '23505' } };
      savedMemberships.add(key);
      return { error: null };
    });
    const confirmedMembership = vi.fn().mockResolvedValue({ data: { role: 'owner' }, error: null });
    const membership = makeBuilder({ insert: memberInsert, maybeSingle: confirmedMembership });
    mocks.from.mockImplementation((table: string) => {
      if (table === 'profiles') return profile;
      if (table === 'library_members') return membership;
      let owner: string | undefined;
      const query = makeBuilder({ insert, maybeSingle: () => lookup(owner) });
      query.eq.mockImplementation((column: string, value: string) => {
        if (column === 'owner_user_id') owner = value;
        return query;
      });
      libraryQueries.push(query);
      return query;
    });

    const ids = await Promise.all([
      createRepository().getPersonalLibraryId(),
      createRepository().getPersonalLibraryId(),
      createCloudRepository({ userId: 'user-2', email: 'other@example.com', name: 'User Two' }).getPersonalLibraryId(),
    ]);

    const [first, second, other] = ids;
    expect(first).toBe('2749a34a-25ad-5d80-933d-308f381dfaa1');
    expect(second).toBe(first);
    expect(other).toBe('45aae2a6-baf9-515c-a153-97312f98daad');
    expect(insert.mock.calls.filter(([row]) => row.owner_user_id === 'user-1').map(([row]) => row.id)).toEqual([first, first]);
    expect(insert.mock.calls.filter(([row]) => row.owner_user_id === 'user-2').map(([row]) => row.id)).toEqual([other]);
    expect(saved.size).toBe(2);
    expect(lookup).toHaveBeenCalledTimes(4);
    expect(libraryQueries[0].order.mock.calls).toEqual([
      ['created_at', { ascending: true }],
      ['id', { ascending: true }],
    ]);
    expect(memberInsert.mock.calls.filter(([row]) => row.user_id === 'user-1')).toEqual([
      [{ library_id: first, user_id: 'user-1', role: 'owner' }],
      [{ library_id: first, user_id: 'user-1', role: 'owner' }],
    ]);
    expect(memberInsert).toHaveBeenCalledWith({ library_id: other, user_id: 'user-2', role: 'owner' });
    expect(savedMemberships.size).toBe(2);
    expect(confirmedMembership).toHaveBeenCalledOnce();
    expect(membership.eq.mock.calls).toEqual([['library_id', first], ['user_id', 'user-1']]);
  });

  it('does not treat a conflicting non-owner membership as successful provisioning', async () => {
    const error = { code: '23505', message: 'Membership already exists' };
    const membership = makeBuilder({ insert: vi.fn().mockResolvedValue({ error }),
      maybeSingle: vi.fn().mockResolvedValue({ data: { role: 'viewer' }, error: null }) });
    const tables = { libraries: makeBuilder(), profiles: makeBuilder(), library_members: membership };
    mocks.from.mockImplementation((table: keyof typeof tables) => tables[table]);

    await expect(createRepository().getPersonalLibraryId()).rejects.toBe(error);
    expect(membership.upsert).not.toHaveBeenCalled();
  });

  it.each([
    { issue: 'an unrelated insert failure', code: '42501', row: null, lookups: 1 },
    { issue: 'a duplicate without an existing row', code: '23505', row: null, lookups: 2 },
    { issue: 'a duplicate whose row belongs to another user', code: '23505',
      row: { id: 'other', kind: 'personal', owner_user_id: 'user-2' }, lookups: 2 },
    { issue: 'a duplicate whose row is a team', code: '23505',
      row: { id: 'team', kind: 'team', owner_user_id: 'user-1' }, lookups: 2 },
  ])('preserves the insert error for $issue', async ({ code, row, lookups }) => {
    const error = { code, message: 'Personal library insert failed' };
    const lookup = vi.fn().mockResolvedValueOnce({ data: null, error: null }).mockResolvedValue({ data: row, error: null });
    const library = makeBuilder({ maybeSingle: lookup, insert: vi.fn().mockResolvedValue({ error }) });
    const membership = makeBuilder();
    const tables: Record<string, typeof library> = { libraries: library, profiles: makeBuilder(), library_members: membership };
    mocks.from.mockImplementation((table: string) => tables[table]);

    await expect(createRepository().getPersonalLibraryId()).rejects.toBe(error);
    expect(lookup).toHaveBeenCalledTimes(lookups);
    expect(membership.insert).not.toHaveBeenCalled();
  });

  it('refreshes joined data without reloading or persisting the owned workspace', async () => {
    const repository = createRepository();
    expect(await repository.loadJoinedWorkspace()).toEqual({ joinedSetlists: [], joinedProjects: [] });
    expect(mocks.rpc).toHaveBeenCalledWith('get_joined_setlists');
    expect(mocks.rpc).toHaveBeenCalledWith('get_joined_projects');
    expect(mocks.from).not.toHaveBeenCalled();
    expect(window.localStorage.setItem).not.toHaveBeenCalled();
  });

  it('reads a conditional workspace in one RPC and preserves the current viewer’s Capo', async () => {
    const version = 'a'.repeat(64);
    const setlist = { id: 'sl', name: 'Sunday', archived: true, songs: [{ id: 'entry', songId: 'song', songData: makeSong() }] };
    mocks.rpc.mockResolvedValue({ error: null, data: { version, unchanged: false, payload: {
      setlists: [{ ...setlist, role: 'manager' }], projects: [{ id: 'p', role: 'manager', setlists: [setlist] }],
      personalCapos: [{ setlist_song_id: 'entry', capo: 0 }]
    } } });
    const repository = createRepository();
    const result = await repository.loadJoinedWorkspaceUpdate!(null);
    expect(result.version).toBe(version);
    expect(result.payload?.joinedSetlists[0]).toMatchObject({ role: 'manager', archived: true });
    expect(result.payload?.joinedProjects?.[0].setlists[0].archived).toBe(true);
    expect(result.payload?.joinedSetlists[0].songs[0].personalCapoOverride).toBe(0);
    expect(result.payload?.joinedProjects?.[0].setlists[0].songs[0].personalCapoOverride).toBe(0);
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith('get_joined_workspace_snapshot', { p_known_version: null });
    expect(mocks.from).not.toHaveBeenCalled();
    mocks.rpc.mockResolvedValue({ error: null, data: { version, unchanged: true } });
    expect(await repository.loadJoinedWorkspaceUpdate!(version)).toEqual({ version, payload: null });
    await expect(repository.loadJoinedWorkspaceUpdate!(null)).rejects.toThrow('baseline');
    mocks.rpc.mockResolvedValue({ error: { code: '42501', message: 'Denied' }, data: null });
    await expect(repository.loadJoinedWorkspaceUpdate!(version)).rejects.toMatchObject({ code: '42501' });
  });

  it('falls back only for a missing conditional RPC on older deployments', async () => {
    mocks.rpc.mockImplementation((name: string) => Promise.resolve(name === 'get_joined_workspace_snapshot'
      ? { error: { code: 'PGRST202' }, data: null } : { data: [], error: null }));
    const repository = createRepository();
    expect(await repository.loadJoinedWorkspaceUpdate!(null)).toEqual({ version: null, payload: { joinedSetlists: [], joinedProjects: [] } });
    expect(await repository.loadJoinedWorkspaceUpdate!(null)).toEqual({ version: null, payload: { joinedSetlists: [], joinedProjects: [] } });
    expect(mocks.rpc.mock.calls.filter(([name]) => name === 'get_joined_workspace_snapshot')).toHaveLength(1);
  });

  it('rejects background refresh when shared projects fail instead of reporting an empty collection', async () => {
    mocks.rpc.mockImplementation((name: string) => Promise.resolve(name === 'get_joined_projects'
      ? { data: null, error: new Error('Connection lost') }
      : { data: [], error: null }));
    await expect(createRepository().loadJoinedWorkspace()).rejects.toThrow('Connection lost');
  });

  it('loads only the current viewer’s Capo preferences for shared songs', async () => {
    const sharedSetlist = {
      id: 'shared-1', name: 'Shared', createdAt: 1, updatedAt: 1,
      songs: [{ id: 'entry-1', songId: 'song-1', songData: makeSong() }]
    };
    mocks.rpc.mockImplementation((name: string) => Promise.resolve({ error: null, data:
      name === 'get_joined_setlists' ? [sharedSetlist] : [{ id: 'project-1', setlists: [sharedSetlist] }]
    }));
    const capoQuery = makeBuilder({ returns: vi.fn().mockResolvedValue({
      data: [{ setlist_song_id: 'entry-1', capo: 0 }], error: null
    }) });
    mocks.from.mockReturnValue(capoQuery);
    const result = await createRepository().loadJoinedWorkspace();
    expect(mocks.from).toHaveBeenCalledExactlyOnceWith('user_setlist_capo_overrides');
    expect(capoQuery.eq).toHaveBeenCalledWith('user_id', 'user-1');
    expect(capoQuery.in).toHaveBeenCalledWith('setlist_song_id', ['entry-1']);
    expect(result.joinedSetlists[0].songs[0].personalCapoOverride).toBe(0);
    expect(result.joinedProjects?.[0].setlists[0].songs[0].personalCapoOverride).toBe(0);
  });

  it('includes the saved personal Capo when opening the personal library', async () => {
    const sharedSetlist = {
      id: 'shared-1', name: 'Shared', createdAt: 1, updatedAt: 1,
      songs: [{ id: 'entry-1', songId: 'song-1', songData: makeSong() }]
    };
    mocks.rpc.mockImplementation((name: string) => Promise.resolve({ error: null, data:
      name === 'get_joined_setlists' ? [sharedSetlist] : [{ id: 'project-1', setlists: [sharedSetlist] }]
    }));
    const library = makeBuilder({ maybeSingle: vi.fn().mockResolvedValue({
      data: { id: 'personal-1', owner_user_id: 'user-1', kind: 'personal' }, error: null
    }) });
    const capoQuery = makeBuilder({ returns: vi.fn().mockResolvedValue({
      data: [{ setlist_song_id: 'entry-1', capo: 0 }], error: null
    }) });
    mocks.from.mockImplementation((table: string) => {
      if (table === 'libraries') return library;
      if (table === 'user_setlist_capo_overrides') return capoQuery;
      return makeBuilder();
    });
    const repository = createRepository();
    const result = await repository.loadLibraryWorkspace('personal-1');
    expect(capoQuery.eq).toHaveBeenCalledWith('user_id', 'user-1');
    expect(result.joinedSetlists[0].songs[0].personalCapoOverride).toBe(0);
    expect(result.joinedProjects?.[0].setlists[0].songs[0].personalCapoOverride).toBe(0);
  });

  it('preserves server timestamps for shared project setlists instead of resetting them on every read', async () => {
    const createdAt = '2026-10-01T08:00:00.000Z';
    const updatedAt = '2026-10-26T08:00:00.000Z';
    mocks.rpc.mockImplementation((name: string) => Promise.resolve({ error: null, data:
      name === 'get_joined_setlists' ? [] : [{
        id: 'project-1', name: 'Sunday', createdAt, updatedAt,
        setlists: [{ id: 'setlist-1', name: 'Morning', createdAt, updatedAt, songs: [] }]
      }]
    }));
    const result = await createRepository().loadJoinedWorkspace();
    expect(result.joinedProjects?.[0]).toMatchObject({
      createdAt: Date.parse(createdAt), updatedAt: Date.parse(updatedAt),
      setlists: [{ createdAt: Date.parse(createdAt), updatedAt: Date.parse(updatedAt) }]
    });
  });

  it('rejects a team destination before any per-record table is touched', async () => {
    const teamLibraryQuery = makeBuilder({
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: 'team-1', kind: 'team' },
        error: null
      })
    });
    mocks.from.mockImplementation((table: string) => {
      if (table === 'libraries') return teamLibraryQuery;
      throw new Error(`Unexpected table access: ${table}`);
    });

    const repository = createRepository();
    repository.setActiveLibrary('team-1');

    await expect(repository.importLocalWorkspace(emptyWorkspace())).rejects.toThrow(
      'Local workspace imports are only allowed in your personal library.'
    );
    expect(mocks.from).toHaveBeenCalledTimes(1);
    expect(mocks.from).toHaveBeenCalledWith('libraries');
  });

  it('keeps every import write pinned to the validated personal library', async () => {
    let repository: ReturnType<typeof createRepository>;
    let libraryReadCount = 0;
    let songReadCount = 0;
    const songUpserts: Array<Record<string, unknown>> = [];

    mocks.from.mockImplementation((table: string) => {
      if (table === 'libraries') {
        libraryReadCount += 1;
        if (libraryReadCount === 1) {
          return makeBuilder({
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: 'personal-1', kind: 'personal' },
              error: null
            })
          });
        }
        return makeBuilder({
          maybeSingle: vi.fn().mockResolvedValue({
            data: {
              id: 'personal-1',
              name: 'Personal',
              kind: 'personal',
              owner_user_id: 'user-1'
            },
            error: null
          })
        });
      }

      if (table === 'profiles' || table === 'library_members') {
        return makeBuilder();
      }

      if (table === 'songs') {
        songReadCount += 1;
        if (songReadCount === 1) {
          return makeBuilder({
            returns: vi.fn(() => {
              // Simulate navigation to a team while the personal import is in
              // flight. Subsequent writes must retain the preflight target.
              repository.setActiveLibrary('team-1');
              return Promise.resolve({ data: [], error: null });
            })
          });
        }
        if (songReadCount === 2) {
          return makeBuilder({
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null })
          });
        }
        if (songReadCount === 3) {
          return makeBuilder({
            insert: vi.fn((payload: Record<string, unknown>) => {
              songUpserts.push(payload);
              return Promise.resolve({ error: null });
            })
          });
        }
        return makeBuilder();
      }

      if (table === 'setlists' || table === 'projects') {
        return makeBuilder();
      }

      throw new Error(`Unexpected table access: ${table}`);
    });

    repository = createRepository();
    repository.setActiveLibrary('personal-1');
    await repository.importLocalWorkspace(emptyWorkspace([makeSong()]));

    expect(songUpserts).toHaveLength(1);
    expect(songUpserts[0]).toMatchObject({
      library_id: 'personal-1',
      created_by: 'user-1',
      updated_by: 'user-1',
      client_legacy_id: 'song-1'
    });
    expect(songUpserts[0].content_json).toMatchObject({
      createdBy: 'user-1',
      updatedBy: 'user-1'
    });
  });
});

describe('cloud repository shared setlist updates', () => {
  const makeSetlist = (ids: string[]): Setlist => ({
    id: 'setlist-1', name: 'Shared', displayMode: 'chord-fixed-key', createdAt: 1, updatedAt: 2,
    songs: ids.map((id, order) => ({ id, order, setlistId: 'setlist-1', songId: 'song-1',
      overrideKey: 'D', sectionOrder: [], songData: makeSong() }))
  });

  beforeEach(() => { vi.clearAllMocks(); mocks.rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202' } }); });

  it.each(['setlist_manager', 'editor', undefined] as Array<LibraryRole | undefined>)('passes the preflight role %s through sync without storing it in the local score', async (teamRole) => {
    const entries = makeBuilder();
    mocks.from.mockImplementation((table: string) => table === 'setlist_songs' ? entries : makeBuilder());
    const repository = createRepository();
    repository.setActiveLibrary(teamRole ? 'team-1' : 'personal-1');
    const saveSetlist = vi.spyOn(repository, 'saveSetlist');
    const previous = makeSetlist(['kept']);
    const current = makeSetlist(['kept', 'added']);
    const localSnapshot = structuredClone(current);
    const librarySong = makeSong();
    await syncWorkspaceDiff({ repository, songs: [librarySong], savedSongs: [librarySong],
      setlists: [current], savedSetlists: [previous], projects: [], savedProjects: [],
      ...(teamRole ? { teamRole } : {}) });
    expect(saveSetlist.mock.calls[0]).toHaveLength(3);
    expect(saveSetlist.mock.calls[0][2]).toEqual({ ...(teamRole ? { teamRole } : {}),
      sourceEditBases: { added: librarySong } });
    for (const row of entries.upsert.mock.calls[0][0]) {
      if (teamRole) expect(row.override_json.expectedTeamRole).toBe(teamRole);
      else expect(row.override_json).not.toHaveProperty('expectedTeamRole');
      expect(row.override_json.songData).not.toHaveProperty('expectedTeamRole');
    }
    expect(current).toEqual(localSnapshot);
  });

  it('sends personal first-edit provenance without claiming a new origin for legacy private copies', async () => {
    const entries = makeBuilder();
    mocks.from.mockImplementation((table: string) => table === 'setlist_songs' ? entries : makeBuilder());
    const repository = createRepository();
    repository.setActiveLibrary('personal-1');
    const previous = makeSetlist(['first-edit', 'legacy']);
    previous.songs[0].songData = undefined;
    const current = makeSetlist(['first-edit', 'legacy']);
    current.songs[0].songData!.title = 'Edited privately';
    current.songs[1].songData!.title = 'Edited legacy copy';
    const librarySong = makeSong();
    await syncWorkspaceDiff({ repository, songs: [librarySong], savedSongs: [librarySong],
      setlists: [current], savedSetlists: [previous], projects: [], savedProjects: [] });
    const rows = entries.upsert.mock.calls[0][0];
    expect(rows[0].override_json.sourceEditBase).toEqual(librarySong);
    expect(rows[1].override_json).not.toHaveProperty('sourceEditBase');
    expect(rows[0].override_json).not.toHaveProperty('expectedTeamRole');
    expect(rows[0].override_json.songData).not.toHaveProperty('sourceEditBase');
  });

  it('rejects sync when the server detects a role change and retains entries that would have been removed', async () => {
    const entries = makeBuilder({ upsert: vi.fn().mockResolvedValue({ error: new Error('Team role changed; reload permissions') }) });
    mocks.rpc.mockResolvedValue({ error: new Error('Team role changed; reload permissions') });
    mocks.from.mockImplementation((table: string) => table === 'setlist_songs' ? entries : makeBuilder());
    const repository = createRepository();
    repository.setActiveLibrary('team-1');
    const librarySong = makeSong();
    await expect(syncWorkspaceDiff({ repository, teamRole: 'editor', songs: [librarySong], savedSongs: [librarySong],
      setlists: [makeSetlist(['kept'])], savedSetlists: [makeSetlist(['kept', 'removed'])], projects: [], savedProjects: [] }))
      .rejects.toThrow('Team role changed');
    expect(entries.upsert).not.toHaveBeenCalled();
    expect(mocks.rpc).toHaveBeenCalledWith('save_setlist_checked', expect.objectContaining({
      p_id: 'setlist-1', p_changes: [], p_removed: ['removed'], p_team_role: 'editor'
    }));
    expect(entries.delete).not.toHaveBeenCalled();
  });

  it('preserves a duplicate source through local recovery and sends it only for copied entries', async () => {
    const entries = makeBuilder();
    mocks.from.mockImplementation((table: string) => table === 'setlist_songs' ? entries : makeBuilder());
    const source = makeSetlist(['original', 'duplicate']);
    source.songs[1].copySourceId = 'original';
    const restored = normalizeStoredSetlist(JSON.parse(JSON.stringify(source)), new Map([['song-1', makeSong()]]), 0);
    expect(restored.songs[1].copySourceId).toBe('original');
    const repository = createRepository();
    repository.setActiveLibrary('team-1');
    await repository.saveSetlist(restored);
    const rows = entries.upsert.mock.calls[0][0];
    expect(rows[0].override_json).not.toHaveProperty('sourceSetlistSongId');
    expect(rows[1].override_json.sourceSetlistSongId).toBe('original');
    expect(rows[1].override_json.songData).not.toHaveProperty('copySourceId');
  });

  it('upserts keys and additions before deleting only removed entries, preserving retained Capo foreign keys', async () => {
    const entries = makeBuilder();
    mocks.from.mockImplementation((table: string) => table === 'setlist_songs' ? entries : makeBuilder());
    const repository = createRepository();
    repository.setActiveLibrary('personal-1');
    const next = makeSetlist(['kept', 'added']); next.songs[0].overrideKey = 'E';
    await repository.saveSetlist(next, makeSetlist(['kept', 'removed']));
    expect(entries.upsert).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'kept', override_json: expect.objectContaining({ overrideKey: 'E' }) }),
      expect.objectContaining({ id: 'added' })
    ], { onConflict: 'id' });
    expect(entries.delete).toHaveBeenCalledTimes(1);
    expect(entries.eq).toHaveBeenCalledWith('setlist_id', 'setlist-1');
    expect(entries.in).toHaveBeenCalledExactlyOnceWith('id', ['removed']);
    expect(entries.upsert.mock.invocationCallOrder[0]).toBeLessThan(entries.delete.mock.invocationCallOrder[0]);
  });

  it('sends only edited entries and removed IDs using the loaded arrangement revision', async () => {
    const existing = makeBuilder({ maybeSingle: vi.fn().mockResolvedValue({
      data: { id: 'setlist-1', library_id: 'team-1', created_by: 'other' }, error: null
    }) });
    mocks.from.mockReturnValue(existing);
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    const repository = createRepository();
    repository.setActiveLibrary('team-1');
    const previous = { ...makeSetlist(['kept', 'edited', 'removed']), aiRevision: 4 };
    const next = { ...makeSetlist(['kept', 'edited']), aiRevision: 4 };
    next.songs[1].overrideKey = 'E';
    const beforeWrite = vi.fn();
    await repository.saveSetlist(next, previous, { teamRole: 'admin', beforeWrite });
    expect(beforeWrite).toHaveBeenCalledOnce();
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith('save_setlist_checked', expect.objectContaining({
      p_id: 'setlist-1', p_library_id: 'team-1', p_revision: 4, p_team_role: 'admin', p_removed: ['removed'],
      p_changes: [expect.objectContaining({ id: 'edited', override_json: expect.objectContaining({ overrideKey: 'E' }) })]
    }));
    expect(mocks.from).not.toHaveBeenCalled();
    expect(existing.update).not.toHaveBeenCalled();
  });

  it.each([{ code: '42501' }, { code: 'PGRST003' }, { code: '', message: 'TypeError: Failed to fetch' }])(
    'returns save errors to the draft retry queue without a second unguarded write (%j)', async error => {
      const previous = { ...makeSetlist(['entry']), aiRevision: 0 };
      mocks.rpc.mockResolvedValue({ data: null, error });
      const repository = createRepository();
      repository.setActiveLibrary('team-1');
      await expect(repository.saveSetlist({ ...previous, name: 'Updated' }, previous, {
        teamRole: 'admin', beforeWrite: vi.fn()
      })).rejects.toBe(error);
      expect(mocks.from).not.toHaveBeenCalled();
      expect(mocks.rpc).toHaveBeenCalledOnce();
    }
  );

  it('uses the version captured before reconciliation and never falls back to an unguarded retry', async () => {
    const version = '1'.repeat(32);
    const repository = createRepository();
    repository.setActiveLibrary('team-1');
    const previous = makeSetlist(['entry']);
    mocks.rpc.mockResolvedValueOnce({ data: [{ id: previous.id, version }], error: null });
    const versions = await repository.getSetlistRetryVersions('team-1', [previous.id]);
    const options = { teamRole: 'admin' as const, retryVersion: versions[previous.id], beforeWrite: vi.fn() };
    mocks.rpc.mockResolvedValueOnce({ data: true, error: null });
    await repository.saveSetlist({ ...previous, name: 'Changed' }, previous, options);
    expect(mocks.rpc).toHaveBeenCalledWith('retry_setlist_save_checked', expect.objectContaining({
      p_library_id: 'team-1', p_expected_version: version, p_team_role: 'admin', p_changes: []
    }));
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { code: 'PGRST202' }, status: 404 });
    await expect(repository.saveSetlist(previous, previous, options)).rejects.toMatchObject({ code: 'PGRST202' });
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.rpc).toHaveBeenCalledTimes(3);
  });

  it('keeps the stale arrangement and its children off the wire when revision validation fails', async () => {
    const queries = makeBuilder();
    const conflict = { code: '40001', message: 'Another arrangement was confirmed' };
    mocks.from.mockReturnValue(queries);
    mocks.rpc.mockResolvedValue({ data: null, error: conflict });
    const repository = createRepository();
    repository.setActiveLibrary('team-1');
    await expect(repository.saveSetlist(makeSetlist(['kept']), makeSetlist(['kept', 'removed']))).rejects.toEqual(conflict);
    await expect(repository.deleteSetlist('setlist-1', undefined, 2)).rejects.toEqual(conflict);
    expect(mocks.rpc).toHaveBeenLastCalledWith('delete_setlist_checked', { p_id: 'setlist-1', p_library_id: 'team-1', p_revision: 2 });
    expect(queries.update).not.toHaveBeenCalled();
    expect(queries.delete).not.toHaveBeenCalled();
    expect(mocks.from).toHaveBeenCalledExactlyOnceWith('setlists');
  });

  it('does not delete entries if writing their replacements fails', async () => {
    const entries = makeBuilder({ upsert: vi.fn().mockResolvedValue({ error: new Error('Write failed') }) });
    mocks.from.mockImplementation((table: string) => table === 'setlist_songs' ? entries : makeBuilder());
    const repository = createRepository();
    repository.setActiveLibrary('personal-1');
    await expect(repository.saveSetlist(makeSetlist(['added']), makeSetlist(['kept'])))
      .rejects.toThrow('Write failed');
    expect(entries.delete).not.toHaveBeenCalled();
  });

  it('writes only the edited song, preserving another collaborator’s untouched entry', async () => {
    const entries = makeBuilder();
    mocks.from.mockImplementation(table => table === 'setlist_songs' ? entries : makeBuilder());
    const repository = createRepository(); repository.setActiveLibrary('personal-1');
    const previous = makeSetlist(['mine', 'someone-else']);
    const next = structuredClone(previous); next.songs[0].songData!.title = 'My edit';
    await repository.saveSetlist(next, previous);
    expect(entries.upsert.mock.calls[0][0].map(row => row.id)).toEqual(['mine']);
    expect(entries.delete).not.toHaveBeenCalled();
  });

  it('writes only positions that moved and ignores personal Capo and provenance bookkeeping', async () => {
    const entries = makeBuilder();
    mocks.from.mockImplementation(table => table === 'setlist_songs' ? entries : makeBuilder());
    const repository = createRepository(); repository.setActiveLibrary('personal-1');
    const previous = makeSetlist(['a', 'b', 'c']);
    const next = { ...previous, songs: [previous.songs[1], previous.songs[0], { ...previous.songs[2], personalCapoOverride: 4 }] };
    await repository.saveSetlist(next, previous);
    expect(entries.upsert.mock.calls[0][0].map(row => [row.id, row.order_index])).toEqual([['b', 0], ['a', 1]]);
  });

  it('does not rewrite scores whose JSON object fields merely changed order', async () => {
    const entries = makeBuilder();
    mocks.from.mockImplementation(table => table === 'setlist_songs' ? entries : makeBuilder());
    const repository = createRepository(); repository.setActiveLibrary('personal-1');
    const previous = makeSetlist(['kept']);
    const next = structuredClone(previous);
    next.songs[0].songData = Object.fromEntries(Object.entries(next.songs[0].songData!).reverse()) as Song;
    await repository.saveSetlist(next, previous);
    expect(entries.upsert).not.toHaveBeenCalled();
    expect(entries.delete).not.toHaveBeenCalled();
  });

  it('stops a setlist save before its first write if the connection changes during the lookup', async () => {
    let finishLookup!: (value: { data: null; error: null }) => void;
    const setlist = makeBuilder({ maybeSingle: vi.fn().mockReturnValue(new Promise(resolve => { finishLookup = resolve; })) });
    mocks.from.mockReturnValue(setlist);
    const repository = createRepository();
    repository.setActiveLibrary('team-1');
    let connected = true;
    const error = new Error('connection changed');
    const save = repository.saveSetlist(makeSetlist(['kept']), undefined, { teamRole: 'admin', beforeWrite: () => {
      if (!connected) throw error;
    } });
    const rejected = expect(save).rejects.toBe(error);
    await vi.waitFor(() => expect(setlist.maybeSingle).toHaveBeenCalled());
    connected = false;
    finishLookup({ data: null, error: null });
    await rejected;
    expect(setlist.insert).not.toHaveBeenCalled();
    expect(setlist.update).not.toHaveBeenCalled();
    expect(setlist.upsert).not.toHaveBeenCalled();
  });

  it('preserves the old-server role guard when checked deletion is not deployed yet', async () => {
    const entries = makeBuilder({ upsert: vi.fn().mockResolvedValue({ error: new Error('Role changed') }) });
    mocks.from.mockImplementation(table => table === 'setlist_songs' ? entries : makeBuilder());
    mocks.rpc.mockResolvedValue({ error: { code: 'PGRST202' } });
    const repository = createRepository(); repository.setActiveLibrary('team-1');
    await expect(repository.saveSetlist(makeSetlist(['kept']), makeSetlist(['kept', 'removed']), { teamRole: 'editor' }))
      .rejects.toThrow('Role changed');
    expect(entries.delete).not.toHaveBeenCalled();
  });

  it('reads existing IDs when no prior snapshot is supplied and preserves retained entries', async () => {
    const entries = makeBuilder({ returns: vi.fn().mockResolvedValue({
      data: [{ id: 'kept' }, { id: 'removed' }], error: null
    }) });
    mocks.from.mockImplementation((table: string) => table === 'setlist_songs' ? entries : makeBuilder());
    const repository = createRepository();
    repository.setActiveLibrary('personal-1');
    await repository.saveSetlist(makeSetlist(['kept']));
    expect(entries.select).toHaveBeenCalledWith('id');
    expect(entries.in).toHaveBeenCalledWith('id', ['removed']);
  });

  it('can remove all songs without issuing a broad delete', async () => {
    const entries = makeBuilder();
    mocks.from.mockImplementation((table: string) => table === 'setlist_songs' ? entries : makeBuilder());
    const repository = createRepository();
    repository.setActiveLibrary('personal-1');
    await repository.saveSetlist(makeSetlist([]), makeSetlist(['removed']));
    expect(entries.upsert).not.toHaveBeenCalled();
    expect(entries.in).toHaveBeenCalledExactlyOnceWith('id', ['removed']);
  });
});

describe('cloud repository song creator integrity', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('inserts a save-as song without an update or upsert', async () => {
    const reader = makeBuilder(), writer = makeBuilder();
    mocks.from.mockReturnValueOnce(reader).mockReturnValue(writer);
    const repository = createRepository();
    repository.setActiveLibrary('team-1');
    await repository.saveSong(makeSong({ id: 'new-song' }), { createOnly: true });
    expect(writer.insert).toHaveBeenCalledWith(expect.objectContaining({ id: 'new-song', library_id: 'team-1', created_by: 'user-1' }));
    expect(writer.update).not.toHaveBeenCalled();
    expect(writer.upsert).not.toHaveBeenCalled();
  });

  it('refuses to overwrite any existing identity during save-as', async () => {
    const query = makeBuilder({ maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'song-1', library_id: 'team-1', created_by: 'user-1' }, error: null }) });
    mocks.from.mockReturnValue(query);
    const repository = createRepository();
    repository.setActiveLibrary('team-1');
    await expect(repository.saveSong(makeSong(), { createOnly: true })).rejects.toThrow('already exists');
    expect(query.insert).not.toHaveBeenCalled();
    expect(query.update).not.toHaveBeenCalled();
    expect(query.upsert).not.toHaveBeenCalled();
  });

  it('never writes bundled symbol test fixtures to a cloud library', async () => {
    const repository = createRepository();
    repository.setActiveLibrary('personal-1');

    await repository.saveSong(makeSong({
      id: 'symbol-test',
      title: '符號測試頁（2行）',
      sections: [
        { id: 'test-bars', title: 'Bars / Marks', bars: [] },
        { id: 'test-meter', title: 'Meter', bars: [] }
      ]
    }));

    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('uses the authenticated user for a newly created song', async () => {
    const songInsert = vi.fn().mockResolvedValue({ error: null });
    let songQueryCount = 0;
    mocks.from.mockImplementation((table: string) => {
      expect(table).toBe('songs');
      songQueryCount += 1;
      return songQueryCount === 1
        ? makeBuilder({ maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) })
        : makeBuilder({ insert: songInsert });
    });

    const repository = createRepository();
    repository.setActiveLibrary('team-1');
    await repository.saveSong(makeSong());

    expect(songInsert).toHaveBeenCalledWith(expect.objectContaining({
      created_by: 'user-1',
      updated_by: 'user-1',
      content_json: expect.objectContaining({ createdBy: 'user-1' })
    }));
  });

  it('preserves the database creator when updating an existing song', async () => {
    const writer = makeBuilder({ maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'song-1' }, error: null }) });
    let songQueryCount = 0;
    mocks.from.mockImplementation((table: string) => {
      expect(table).toBe('songs');
      songQueryCount += 1;
      return songQueryCount === 1
        ? makeBuilder({
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: 'song-1', library_id: 'team-1', created_by: 'original-creator' },
            error: null
          })
        })
        : writer;
    });

    const repository = createRepository();
    repository.setActiveLibrary('team-1');
    await repository.saveSong(makeSong({ createdBy: 'incorrect-copied-user' }));

    expect(writer.update).toHaveBeenCalledWith(expect.objectContaining({
      updated_by: 'user-1',
      content_json: expect.objectContaining({ createdBy: 'original-creator' })
    }));
    expect(writer.update.mock.calls[0][0]).not.toHaveProperty('created_by');
    expect(writer.eq).toHaveBeenCalledWith('id', 'song-1');
    expect(writer.eq).toHaveBeenCalledWith('library_id', 'team-1');
    expect(writer.upsert).not.toHaveBeenCalled();
  });
});

describe.each(['songs', 'setlists', 'projects'] as const)('cloud repository %s collaboration', (table) => {
  const item = { id: 'item-1', name: 'Shared', displayMode: 'chord-fixed-key',
    createdBy: 'stale-creator', createdAt: 1, updatedAt: 2, songs: [] } as Setlist & Project;
  const save = (repository: ReturnType<typeof createRepository>) => table === 'songs'
    ? repository.saveSong(makeSong({ id: item.id }))
    : table === 'setlists' ? repository.saveSetlist(item, item) : repository.saveProject(item);

  beforeEach(() => { vi.clearAllMocks(); mocks.rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202' } }); });

  const install = (existingLibrary: string | null, writeResult: { data: { id: string } | null; error: unknown }) => {
    const reader = makeBuilder({ maybeSingle: vi.fn().mockResolvedValue({ data: existingLibrary
      ? { id: item.id, library_id: existingLibrary, created_by: 'original-creator' } : null, error: null }) });
    const writer = makeBuilder({
      maybeSingle: vi.fn().mockResolvedValue(writeResult),
      upsert: vi.fn().mockResolvedValue({ error: new Error('INSERT RLS: creator must be the current user') })
    });
    let reads = 0;
    mocks.from.mockImplementation((name: string) => {
      expect(name).toBe(table);
      return reads++ === 0 ? reader : writer;
    });
    const repository = createRepository();
    repository.setActiveLibrary('team-1');
    return { repository, writer };
  };

  it('lets an authorized collaborator save an existing item without changing its creator', async () => {
    const { repository, writer } = install('team-1', { data: { id: item.id }, error: null });
    await save(repository);
    expect(writer.update).toHaveBeenCalledWith(expect.objectContaining({ updated_by: 'user-1' }));
    expect(writer.update.mock.calls[0][0]).not.toHaveProperty('created_by');
    expect(writer.eq).toHaveBeenCalledWith('id', item.id);
    expect(writer.eq).toHaveBeenCalledWith('library_id', 'team-1');
    expect(writer.insert).not.toHaveBeenCalled();
    expect(writer.upsert).not.toHaveBeenCalled();
  });

  it('creates a new item under the authenticated user even when copied metadata has another creator', async () => {
    const { repository, writer } = install(null, { data: null, error: null });
    await save(repository);
    expect(writer.insert).toHaveBeenCalledWith(expect.objectContaining({ created_by: 'user-1', updated_by: 'user-1' }));
    expect(writer.update).not.toHaveBeenCalled();
  });

  it('rejects an item from another library before writing', async () => {
    const { repository, writer } = install('team-other', { data: { id: item.id }, error: null });
    await expect(save(repository)).rejects.toThrow('another workspace');
    expect(writer.update).not.toHaveBeenCalled();
    expect(writer.insert).not.toHaveBeenCalled();
  });

  it('does not report success or recreate an item when RLS hides the update or it was concurrently deleted', async () => {
    const { repository, writer } = install('team-1', { data: null, error: null });
    await expect(save(repository)).rejects.toThrow('could not be saved');
    expect(writer.insert).not.toHaveBeenCalled();
  });

  it('preserves a database permission failure', async () => {
    const { repository } = install('team-1', { data: null, error: new Error('Permission denied') });
    await expect(save(repository)).rejects.toThrow('Permission denied');
  });
});

describe('cloud repository background library reads', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('reads owned setlist keys and personal Capo with scoped, cancellable queries and no writes', async () => {
    const rows: Record<string, unknown[]> = {
      songs: [{ id: 'song-1', library_id: 'personal-1', title: 'Alpha', content_json: makeSong(),
        created_at: '2026-09-01', updated_at: '2026-09-09' }],
      projects: [], setlist_editor_assignments: [],
      setlists: [{ id: 'setlist-1', name: 'Sunday', library_id: 'personal-1',
        display_mode: 'chord-fixed-key', created_at: '2026-09-01', updated_at: '2026-09-09' }],
      setlist_songs: [{ id: 'entry-1', setlist_id: 'setlist-1', song_id: 'song-1', order_index: 0,
        override_json: { overrideKey: 'D', songData: makeSong() } }],
      user_setlist_capo_overrides: [{ setlist_song_id: 'entry-1', capo: 3 }]
    };
    const queries = new Map<string, ReturnType<typeof makeBuilder>>();
    mocks.from.mockImplementation((table: string) => {
      expect(table in rows).toBe(true);
      const query = makeBuilder({ returns: vi.fn().mockResolvedValue({ data: rows[table], error: null }) });
      queries.set(table, query);
      return query;
    });
    const signal = new AbortController().signal;
    const result = await createRepository().loadLibraryContent('personal-1', signal);
    expect(result.setlists[0].songs[0]).toMatchObject({ overrideKey: 'D', personalCapoOverride: 3 });
    for (const table of ['songs', 'setlists', 'projects']) {
      expect(queries.get(table)?.eq).toHaveBeenCalledWith('library_id', 'personal-1');
    }
    expect(queries.get('user_setlist_capo_overrides')?.eq).toHaveBeenCalledWith('user_id', 'user-1');
    expect(queries.get('setlist_songs')?.in).toHaveBeenCalledWith('setlist_id', ['setlist-1']);
    for (const query of queries.values()) {
      expect(query.abortSignal).toHaveBeenCalledWith(signal);
      expect(query.upsert).not.toHaveBeenCalled();
      expect(query.delete).not.toHaveBeenCalled();
    }
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('rejects an incomplete background snapshot instead of clearing setlists on read failure', async () => {
    mocks.from.mockImplementation((table: string) => makeBuilder({ returns: vi.fn().mockResolvedValue({
      data: [], error: table === 'setlists' ? new Error('Connection lost') : null
    }) }));
    await expect(createRepository().loadLibraryContent('personal-1')).rejects.toThrow('Connection lost');
  });

  it('batches large personal Capo reads so PostgREST URLs stay below reverse-proxy limits', async () => {
    const setlistSongRows = Array.from({ length: 160 }, (_, index) => ({
      id: `entry-${index}`,
      setlist_id: 'setlist-1',
      song_id: 'song-1',
      order_index: index,
      override_json: null
    }));
    const capoBatches: string[][] = [];
    mocks.from.mockImplementation((table: string) => {
      if (table === 'user_setlist_capo_overrides') {
        const query = makeBuilder();
        query.returns.mockImplementation(() => {
          const ids = query.in.mock.calls.at(-1)?.[1] as string[];
          capoBatches.push(ids);
          return Promise.resolve({
            data: [{ setlist_song_id: ids[0], capo: 2 }],
            error: null
          });
        });
        return query;
      }

      const rows: Record<string, unknown[]> = {
        songs: [{ id: 'song-1', library_id: 'personal-1', title: 'Alpha', content_json: makeSong(),
          created_at: '2026-09-01', updated_at: '2026-09-09' }],
        setlists: [{ id: 'setlist-1', name: 'Sunday', library_id: 'personal-1',
          display_mode: 'chord-fixed-key', created_at: '2026-09-01', updated_at: '2026-09-09' }],
        projects: [],
        setlist_songs: setlistSongRows,
        setlist_editor_assignments: []
      };
      return makeBuilder({ returns: vi.fn().mockResolvedValue({ data: rows[table], error: null }) });
    });

    const result = await createRepository().loadLibraryContent('personal-1');
    expect(capoBatches.map((batch) => batch.length)).toEqual([75, 75, 10]);
    expect(capoBatches.flat()).toEqual(setlistSongRows.map((row) => row.id));
    expect(result.setlists[0].songs.filter((song) => song.personalCapoOverride === 2)).toHaveLength(3);
  });

  it('does not redirect later writes when another library is only loaded for refresh', async () => {
    const songInsert = vi.fn().mockResolvedValue({ error: null });
    let songQueryCount = 0;
    mocks.from.mockImplementation((table: string) => {
      if (table === 'songs') {
        songQueryCount += 1;
        if (songQueryCount === 1) return makeBuilder();
        if (songQueryCount === 2) {
          return makeBuilder({ maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) });
        }
        return makeBuilder({ insert: songInsert });
      }
      if (table === 'setlists' || table === 'projects') return makeBuilder();
      if (table === 'libraries') {
        return makeBuilder({
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: 'personal-1', name: 'Personal', kind: 'personal', owner_user_id: 'user-1' },
            error: null
          })
        });
      }
      if (table === 'profiles' || table === 'library_members') return makeBuilder();
      throw new Error(`Unexpected table access: ${table}`);
    });

    const repository = createRepository();
    repository.setActiveLibrary('team-1');
    await repository.loadLibraryWorkspace('team-2');
    await repository.saveSong(makeSong());

    expect(songInsert).toHaveBeenCalledWith(expect.objectContaining({
      library_id: 'team-1'
    }));
  });
});

describe('cloud repository project deletion', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses one project DELETE and lets the foreign key detach setlists', async () => {
    const projectQuery = makeBuilder({
      maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'project-1' }, error: null })
    });
    mocks.from.mockImplementation((table: string) => {
      expect(table).toBe('projects');
      return projectQuery;
    });

    const repository = createRepository();
    repository.setActiveLibrary('team-1');
    await repository.deleteProject('project-1');

    expect(mocks.from).toHaveBeenCalledTimes(1);
    expect(projectQuery.delete).toHaveBeenCalledTimes(1);
    expect(projectQuery.update).not.toHaveBeenCalled();
    expect(projectQuery.eq).toHaveBeenNthCalledWith(1, 'id', 'project-1');
    expect(projectQuery.eq).toHaveBeenNthCalledWith(2, 'library_id', 'team-1');
    expect(projectQuery.select).toHaveBeenCalledWith('id');
  });

  it('rejects a silent zero-row DELETE caused by RLS or a stale project id', async () => {
    const projectQuery = makeBuilder({
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null })
    });
    mocks.from.mockReturnValue(projectQuery);

    const repository = createRepository();
    repository.setActiveLibrary('team-1');

    await expect(repository.deleteProject('project-1')).rejects.toThrow(
      'Project deletion was not authorized, or the project no longer exists.'
    );
  });
});

describe('guarded global workspace history',()=>{
 beforeEach(()=>{vi.clearAllMocks();mocks.rpc.mockResolvedValue({data:null,error:null});});
 it.each([false,true])('guards the current saved date without permitting concurrent score edits (conflict=%s)',async conflict=>{
  const {createWorkspaceHistoryEntry}=await import('./workspaceHistory');
  const before=makeSong({lastEditedAt:100,sections:[{id:'verse',title:'Verse',bars:[{id:'bar',chords:['C']}]}]});const after={...before,title:'Edited'};
  const entry={id:'entry',setlistId:'list',songId:before.id,order:0,sectionOrder:[],songData:before};
  const list:Setlist={id:'list',name:'Meeting',displayMode:'chord-movable-key',createdAt:1,updatedAt:1,songs:[entry]};
  const history=createWorkspaceHistoryEntry({zh:'編輯',en:'edit'},[{resource:'setlist',id:'list',before:list,after:{...list,songs:[{...entry,songData:after}]}}])!;
  const server={...after,lastEditedAt:500,...(conflict?{tempo:99}:{})};
  mocks.from.mockReturnValue(makeBuilder({maybeSingle:vi.fn().mockResolvedValue({data:{song_id:before.id,setlist_id:'list',override_json:{songData:server}},error:null})}));
  const repository=createRepository();repository.setActiveLibrary('library');
  if(conflict){await expect(repository.applyWorkspaceHistory(history,'undo')).rejects.toThrow('History conflict');expect(mocks.rpc).not.toHaveBeenCalled();}
  else {await repository.applyWorkspaceHistory(history,'undo');expect(mocks.rpc).toHaveBeenCalledWith('patch_workspace_history',expect.objectContaining({p_patches:[expect.objectContaining({resource:'entry',before:expect.objectContaining({songData:server}),after:expect.objectContaining({songData:expect.objectContaining({title:before.title,lastEditedAt:expect.any(Number)})})})]}));}
 });
 it('removes a legacy score using its exact server JSON after comparing normalized content',async()=>{
  const rawScore=makeSong({sections:[{id:'verse',title:'Verse',bars:[{id:'bar',chords:['C']}]}]});
  const overrides={overrideKey:'C' as const,sectionOrder:[],songData:rawScore};
  const entries=makeBuilder({maybeSingle:vi.fn().mockResolvedValue({data:{song_id:'song-1',setlist_id:'list',override_json:overrides},error:null})});
  mocks.from.mockReturnValue(entries);
  mocks.rpc.mockImplementation(async (_name,args)=>JSON.stringify(args.p_expected.songData)===JSON.stringify(rawScore)
   ? {data:'receipt',error:null} : {data:null,error:{message:'History conflict: entry content changed'}});
  const expected=normalizeStoredSetlist({id:'list',songs:[{id:'only',setlistId:'list',songId:'song-1',order:0,...overrides}]},new Map([['song-1',rawScore]]),0).songs[0];
  const repository=createRepository();repository.setActiveLibrary('library');
  await expect(repository.trashWorkspaceResource('entry','only',{...expected})).resolves.toBe('receipt');
  expect(entries.eq).toHaveBeenCalledWith('id','only');
  expect(entries.eq).toHaveBeenCalledWith('setlists.library_id','library');
  expect(mocks.rpc).toHaveBeenCalledWith('trash_workspace_resource',expect.objectContaining({p_expected:expect.objectContaining({songData:rawScore})}));
 });
 it('rejects a concurrent score edit before requesting deletion',async()=>{
  const score=makeSong({sections:[{id:'verse',title:'Verse',bars:[{id:'bar',chords:['C']}]}]});
  mocks.from.mockReturnValue(makeBuilder({maybeSingle:vi.fn().mockResolvedValue({data:{song_id:'song-1',setlist_id:'list',override_json:{songData:{...score,title:'Changed by another editor'}}},error:null})}));
  const repository=createRepository();repository.setActiveLibrary('library');
  await expect(repository.trashWorkspaceResource('entry','only',{songId:'song-1',setlistId:'list',songData:score})).rejects.toThrow('History conflict');
  expect(mocks.rpc).not.toHaveBeenCalled();
 });
 it('keeps the atomic server guard when a score changes after the preflight read',async()=>{
  const score=makeSong({sections:[{id:'verse',title:'Verse',bars:[{id:'bar',chords:['C']}]}]});
  mocks.from.mockReturnValue(makeBuilder({maybeSingle:vi.fn().mockResolvedValue({data:{song_id:'song-1',setlist_id:'list',override_json:{songData:score}},error:null})}));
  const conflict={message:'History conflict: entry content changed'};
  mocks.rpc.mockResolvedValueOnce({data:null,error:conflict});
  const repository=createRepository();repository.setActiveLibrary('library');
  await expect(repository.trashWorkspaceResource('entry','only',{songId:'song-1',setlistId:'list',songData:score})).rejects.toEqual(conflict);
  expect(mocks.rpc).toHaveBeenCalledTimes(1);
 });
 it('uses exact legacy score guards again when redoing a removal',async()=>{
  const {createWorkspaceHistoryEntry}=await import('./workspaceHistory');
  const score=makeSong({sections:[{id:'verse',title:'Verse',bars:[{id:'bar',chords:['C']}]}]});
  const overrides={overrideKey:'C' as const,sectionOrder:['verse'],songData:score};
  const before=normalizeStoredSetlist({id:'list',songs:[{id:'only',setlistId:'list',songId:'song-1',order:0,...overrides}]},new Map([['song-1',score]]),0);
  const entry={...createWorkspaceHistoryEntry({zh:'移出歌曲',en:'song removal'},[{resource:'setlist',id:'list',before,after:{...before,songs:[]}}])!,trashResource:{type:'entry' as const,id:'only'},trashId:'old-receipt'};
  mocks.from.mockReturnValue(makeBuilder({maybeSingle:vi.fn().mockResolvedValue({data:{song_id:'song-1',setlist_id:'list',override_json:overrides},error:null})}));
  mocks.rpc.mockResolvedValueOnce({data:[{type:'entry',id:'only',trashId:'new-receipt'}],error:null});
  const repository=createRepository();repository.setActiveLibrary('library');
  await repository.applyWorkspaceHistory(entry,'redo','captured-library');
  expect(mocks.rpc).toHaveBeenCalledWith('trash_workspace_resources',expect.objectContaining({p_library_id:'captured-library',p_resources:[expect.objectContaining({expected:expect.objectContaining({songData:score})})]}));
 });
 it('submits sparse metadata and order together against the captured library',async()=>{
  const {createWorkspaceHistoryEntry}=await import('./workspaceHistory');
  const list: Setlist={id:'list',name:'Before',createdAt:1,updatedAt:1,displayMode:'chord-movable-key',songs:[{id:'a',setlistId:'list',songId:'song-1',order:0,sectionOrder:[]},{id:'b',setlistId:'list',songId:'song-1',order:1,sectionOrder:[]}]};
  const entry=createWorkspaceHistoryEntry({zh:'調整',en:'edit'},[{resource:'setlist',id:'list',before:list,after:{...list,name:'After',songs:[{...list.songs[1],order:0},{...list.songs[0],order:1}]}}])!;
  const repository=createRepository();repository.setActiveLibrary('new-library');
  await repository.applyWorkspaceHistory(entry,'undo','captured-library');
  expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith('patch_workspace_history',{p_library_id:'captured-library',p_patches:[
   {resource:'setlist',id:'list',before:{name:'After'},after:{name:'Before'}},
   {resource:'order',id:'list',before:{ids:['b','a']},after:{ids:['a','b']}}
  ]});expect(mocks.from).not.toHaveBeenCalled();
 });
 it('restores by private receipt, then replaces receipts when redoing deletion',async()=>{
  const {createWorkspaceHistoryEntry}=await import('./workspaceHistory');
  const project:Project={id:'project',name:'Project',createdAt:1,updatedAt:1};
  const entry={...createWorkspaceHistoryEntry({zh:'刪除',en:'delete'},[{resource:'project',id:'project',before:project,after:null}])!,trashResources:[{type:'project' as const,id:'project',trashId:'receipt-one'}]};
  const repository=createRepository();repository.setActiveLibrary('library');
  await repository.applyWorkspaceHistory(entry,'undo');
  expect(mocks.rpc).toHaveBeenLastCalledWith('restore_workspace_resources',{p_trash_ids:['receipt-one']});
  mocks.rpc.mockResolvedValueOnce({data:[{type:'project',id:'project',trashId:'receipt-two'}],error:null});
  const redone=await repository.applyWorkspaceHistory(entry,'redo');
  expect(redone.trashResources?.[0].trashId).toBe('receipt-two');
  expect(mocks.rpc).toHaveBeenLastCalledWith('trash_workspace_resources',expect.objectContaining({p_library_id:'library'}));
 });
 it('never falls back to an irreversible delete when the server migration is missing',async()=>{
  const repository=createRepository();repository.setActiveLibrary('library');
  mocks.rpc.mockResolvedValueOnce({data:null,error:{message:'function does not exist',code:'PGRST202'}});
  await expect(repository.trashWorkspaceResource('project','project',{name:'Project'})).rejects.toMatchObject({code:'PGRST202'});
  expect(mocks.from).not.toHaveBeenCalled();
 });
});

it.each([false,true])('copies a team song with its original title and no team link (existing=%s)', async duplicate => {
  vi.clearAllMocks();installLocalStorageMock();mocks.rpc.mockResolvedValue({data:[],error:null});
  const source=makeSong({title:'Washed',teamSource:{libraryId:'team-1',songId:'old-source',updatedAt:1,copiedAt:1,libraryName:'Team'}});
  const before=JSON.stringify(source);const writes:Record<string,unknown>[]=[];
  mocks.from.mockImplementation((table:string)=>{
    if(table==='libraries')return makeBuilder({maybeSingle:vi.fn().mockResolvedValue({data:{id:'personal-1',kind:'personal',owner_user_id:'user-1'},error:null})});
    if(table==='songs')return makeBuilder({
      returns:vi.fn().mockResolvedValue({data:duplicate?[{id:'existing',library_id:'personal-1',title:'Washed',content_json:makeSong({id:'existing',title:'Washed'}),updated_at:'2026-10-30T00:00:00Z'}]:[],error:null}),
      upsert:vi.fn(async(payload:Record<string,unknown>)=>{writes.push(payload);return{error:null};})
    });
    return makeBuilder();
  });
  const copy=await createRepository().copySongToPersonal(source);
  expect(copy.title).toBe(duplicate?'Washed 2':'Washed');expect(copy.teamSource).toBeUndefined();
  expect(writes).toHaveLength(1);expect(writes[0].library_id).toBe('personal-1');
  expect((writes[0].content_json as StoredSong).teamSource).toBeUndefined();expect(JSON.stringify(source)).toBe(before);
});
