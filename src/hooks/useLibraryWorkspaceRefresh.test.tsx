import { useState } from 'react';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WorkspaceRepository } from '../lib/repository';
import { syncWorkspaceDiff } from '../lib/sync';
import { useLibraryWorkspaceRefresh, type LibraryContent } from './useLibraryWorkspaceRefresh';

const initial: LibraryContent = {
  songs: [{ id: 'song', title: 'Alpha', originalKey: 'C', currentKey: 'C', timeSignature: '4/4',
    sections: [{ title: 'Verse', bars: [{ chords: ['C'] }] }], updatedAt: 1 }],
  setlists: [{ id: 'setlist', name: 'Sunday', displayMode: 'chord-fixed-key', createdAt: 1, updatedAt: 1,
    songs: [{ id: 'entry', songId: 'song', setlistId: 'setlist', order: 0, overrideKey: 'C', sectionOrder: [] }] }],
  projects: [], lastSavedAt: 1
};
const updated = (): LibraryContent => ({ ...initial,
  setlists: [{ ...initial.setlists[0], updatedAt: 2, songs: [
    { ...initial.setlists[0].songs[0], overrideKey: 'D', personalCapoOverride: 2 },
    { ...initial.setlists[0].songs[0], id: 'added', order: 1, overrideKey: 'F#' }
  ] }], lastSavedAt: 2
});
const flush = () => act(async () => { await Promise.resolve(); });
const tick = (ms = 5 * 60 * 1000) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

const setup = (load = vi.fn().mockResolvedValue(updated()), onRefreshFailure = vi.fn()) => {
  const repository = { loadLibraryContent: load } as unknown as WorkspaceRepository;
  const onUpdate = vi.fn();
  const options: Parameters<typeof useLibraryWorkspaceRefresh>[0] = { repository, scope: 'same-user:personal', libraryId: 'personal', enabled: true,
    paused: false, workspace: initial, canApply: () => true, onUpdate, onRefreshFailure };
  return { ...renderHook((props) => useLibraryWorkspaceRefresh(props), { initialProps: options }), options, load, onUpdate };
};

describe('conditional library updates', () => {
  const deltaSetup = (delta = vi.fn().mockResolvedValue(initial), interval = 5000) => {
    const legacy = vi.fn();
    const repository = { loadLibraryDelta: delta, loadLibraryContent: legacy } as unknown as WorkspaceRepository;
    const options = { repository, scope: 'same-user:personal', libraryId: 'personal', enabled: true,
      paused: false, refreshCollections: true, collectionRefreshMs: interval, refreshVersion: 0,
      workspace: initial, canApply: () => true, onUpdate: vi.fn() };
    return { ...renderHook(props => useLibraryWorkspaceRefresh(props), { initialProps: options }), options, delta, legacy };
  };

  it.each([5000, 15000])('preserves the %i ms interval and catches edits, additions and removals', async interval => {
    let cloud = initial;
    const delta = vi.fn(async () => structuredClone(cloud));
    const { options, legacy } = deltaSetup(delta, interval);
    await flush();
    options.onUpdate.mockClear();
    cloud = updated(); // Another device changes Key/Capo and adds an entry.
    await tick(interval - 1);
    expect(options.onUpdate).not.toHaveBeenCalled();
    await tick(1);
    expect(options.onUpdate).toHaveBeenLastCalledWith(cloud);
    cloud = { ...cloud, songs: [], setlists: [] };
    await tick(interval);
    expect(options.onUpdate).toHaveBeenLastCalledWith(cloud);
    expect(legacy).not.toHaveBeenCalled();
  });

  it('applies the cached snapshot on a later unchanged response after an editing race', async () => {
    let resolve!: (value: LibraryContent) => void;
    const cached = updated();
    const delta = vi.fn().mockImplementationOnce(() => new Promise(done => { resolve = done; }))
      .mockResolvedValue(cached); // Repository retains a complete snapshot for unchanged responses.
    const { rerender, options } = deltaSetup(delta);
    rerender({ ...options, paused: true });
    await act(async () => resolve(cached));
    expect(options.onUpdate).not.toHaveBeenCalled();
    await tick(15000);
    expect(delta).toHaveBeenCalledOnce();
    rerender(options);
    await tick(250);
    expect(options.onUpdate).toHaveBeenCalledExactlyOnceWith(cached);
  });

  it('defers to synchronous mutation guards and catches up after reconnect', async () => {
    let allowed = true;
    const { rerender, options, delta } = deltaSetup(vi.fn().mockResolvedValue(updated()));
    rerender({ ...options, canApply: () => allowed });
    allowed = false;
    await flush();
    expect(options.onUpdate).not.toHaveBeenCalled();
    await tick(5000);
    expect(delta).toHaveBeenCalledOnce();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    act(() => window.dispatchEvent(new Event('offline')));
    allowed = true;
    await tick(15000);
    expect(delta).toHaveBeenCalledOnce();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    act(() => window.dispatchEvent(new Event('online')));
    await flush();
    expect(options.onUpdate).toHaveBeenCalledExactlyOnceWith(updated());
  });

  it('rejects old-account responses and aborts the previous request', async () => {
    let resolve!: (value: LibraryContent) => void;
    const delta = vi.fn().mockImplementationOnce(() => new Promise(done => { resolve = done; }))
      .mockResolvedValue(updated());
    const { rerender, options } = deltaSetup(delta);
    const signal = delta.mock.calls[0][1] as AbortSignal;
    rerender({ ...options, scope: 'other-user:other-library', libraryId: 'other-library' });
    expect(signal.aborted).toBe(true);
    await flush();
    await act(async () => resolve(initial));
    expect(options.onUpdate).toHaveBeenCalledExactlyOnceWith(updated());
  });

  it('retains data on delta errors and uses legacy reads only when the RPC is unavailable', async () => {
    const delta = vi.fn().mockRejectedValueOnce(new Error('Network')).mockResolvedValueOnce(updated()).mockResolvedValue(null);
    const { result, options, legacy } = deltaSetup(delta);
    legacy.mockResolvedValue(initial);
    await flush();
    expect(result.current).toBe(true);
    expect(options.onUpdate).not.toHaveBeenCalled();
    expect(legacy).not.toHaveBeenCalled();
    await tick(10000);
    expect(result.current).toBe(false);
    expect(options.onUpdate).toHaveBeenLastCalledWith(updated());
    await tick(5000);
    expect(legacy).toHaveBeenCalledExactlyOnceWith('personal', expect.any(AbortSignal));
    expect(options.onUpdate).toHaveBeenLastCalledWith(initial);
  });
});

describe('owned library cross-device updates', () => {
  it.each(['personal', 'team'])('updates another device in the same account’s %s library without writing the response back', async (libraryId) => {
    let cloud = initial;
    const load = vi.fn(async () => structuredClone(cloud));
    const repository = { loadLibraryContent: load,
      saveSong: vi.fn(), saveSetlist: vi.fn(), saveProject: vi.fn(),
      deleteSong: vi.fn(), deleteSetlist: vi.fn(), deleteProject: vi.fn()
    } as unknown as WorkspaceRepository;
    const useDevice = () => {
      const [workspace, setWorkspace] = useState(initial);
      const [baseline, setBaseline] = useState(initial);
      const [selectedEntry] = useState('entry');
      useLibraryWorkspaceRefresh({ repository, scope: `same-user:${libraryId}`, libraryId, enabled: true,
        paused: false, workspace, canApply: () => true, onUpdate: (remote) => {
          setWorkspace(remote); setBaseline(remote);
        } });
      return { workspace, baseline, selectedEntry, save: (next: LibraryContent) => {
        cloud = next; setWorkspace(next); setBaseline(next);
      } };
    };
    const desktop = renderHook(useDevice);
    const phone = renderHook(useDevice);
    await flush();
    act(() => desktop.result.current.save(updated()));
    expect(phone.result.current.workspace.setlists[0].songs[0].overrideKey).toBe('C');
    await tick();
    expect(phone.result.current.workspace.setlists[0].songs.map((song) => [song.id, song.overrideKey, song.personalCapoOverride]))
      .toEqual([['entry', 'D', 2], ['added', 'F#', undefined]]);
    expect(phone.result.current.selectedEntry).toBe('entry');
    const { workspace, baseline } = phone.result.current;
    await syncWorkspaceDiff({ repository, ...workspace, savedSongs: baseline.songs,
      savedSetlists: baseline.setlists, savedProjects: baseline.projects });
    expect(repository.saveSetlist).not.toHaveBeenCalled();
    expect(repository.saveSong).not.toHaveBeenCalled();
    expect(repository.deleteSong).not.toHaveBeenCalled();
    act(() => desktop.result.current.save({ ...cloud, setlists: [] }));
    await tick();
    expect(phone.result.current.workspace.setlists).toEqual([]);
  });

  it('pauses for unsaved edits and resumes after saving', async () => {
    const { rerender, options, load, onUpdate } = setup();
    await flush();
    onUpdate.mockClear();
    rerender({ ...options, paused: true });
    await tick(15000);
    expect(load).toHaveBeenCalledTimes(1);
    expect(onUpdate).not.toHaveBeenCalled();
    rerender(options);
    await tick();
    expect(onUpdate).toHaveBeenCalledOnce();
  });

  it('refreshes team setlists every 15 seconds without downloading the song catalogue each time', async () => {
    const load = vi.fn().mockResolvedValue(initial);
    const collections = vi.fn().mockResolvedValue(updated());
    const { rerender, options, onUpdate } = setup(load);
    await flush();
    const repository = { loadLibraryContent: load, loadLibraryCollections: collections, loadLibrarySongVersions: vi.fn().mockResolvedValue([{ id: 'song', updatedAt: 1 }]) } as unknown as WorkspaceRepository;
    rerender({ ...options, repository, refreshCollections: true });
    await flush();
    load.mockClear();
    onUpdate.mockClear();
    await tick(14999);
    expect(collections).not.toHaveBeenCalled();
    await tick(1);
    expect(collections).toHaveBeenCalledExactlyOnceWith('personal', initial.songs, expect.any(AbortSignal));
    expect(onUpdate).toHaveBeenCalledExactlyOnceWith(updated());
    expect(load).not.toHaveBeenCalled();
    await tick(285000);
    expect(load).toHaveBeenCalledOnce();
  });

  it('coalesces realtime notifications and catches up immediately when an edit finishes', async () => {
    const load = vi.fn().mockResolvedValue(initial);
    const collections = vi.fn().mockResolvedValue(updated());
    const repository = { loadLibraryContent: load, loadLibraryCollections: collections, loadLibrarySongVersions: vi.fn().mockResolvedValue([{ id: 'song', updatedAt: 1 }]) } as unknown as WorkspaceRepository;
    const props = { repository, scope: 'team', libraryId: 'team', enabled: true, paused: true,
      refreshCollections: true, refreshVersion: 0, workspace: initial, canApply: () => true, onUpdate: vi.fn() };
    const { rerender } = renderHook((options) => useLibraryWorkspaceRefresh(options), { initialProps: props });
    await flush();
    rerender({ ...props, refreshVersion: 1 });
    await tick(250);
    expect(load).not.toHaveBeenCalled();
    rerender({ ...props, paused: false, refreshVersion: 1 });
    await tick(250);
    expect(load).toHaveBeenCalledOnce();
    rerender({ ...props, paused: false, refreshVersion: 2 });
    await tick(100);
    rerender({ ...props, paused: false, refreshVersion: 3 });
    await tick(250);
    expect(collections).toHaveBeenCalledOnce();
  });

  it('rechecks events that arrive during a read and preserves edits racing a collection response', async () => {
    let resolve!: (value: LibraryContent) => void;
    const load = vi.fn().mockResolvedValue(initial);
    const collections = vi.fn().mockImplementationOnce(() => new Promise((done) => { resolve = done; }))
      .mockResolvedValue(updated());
    const repository = { loadLibraryContent: load, loadLibraryCollections: collections, loadLibrarySongVersions: vi.fn().mockResolvedValue([{ id: 'song', updatedAt: 1 }]) } as unknown as WorkspaceRepository;
    const props = { repository, scope: 'team', libraryId: 'team', enabled: true, paused: false,
      refreshCollections: true, refreshVersion: 0, workspace: initial, canApply: () => true, onUpdate: vi.fn() };
    const { rerender } = renderHook((options) => useLibraryWorkspaceRefresh(options), { initialProps: props });
    await flush();
    props.onUpdate.mockClear();
    await tick(15000);
    rerender({ ...props, workspace: updated(), refreshVersion: 1 });
    await act(async () => resolve(initial));
    expect(props.onUpdate).not.toHaveBeenCalled();
    await tick(250);
    expect(collections).toHaveBeenCalledTimes(2);
    expect(props.onUpdate).toHaveBeenCalledExactlyOnceWith(updated());
  });

  it('keeps a realtime change queued while the startup draft check holds the save guard', async () => {
    let finish!: (pending: boolean) => void;
    const hasPendingSync = vi.fn().mockImplementationOnce(() => new Promise<boolean>(done => { finish = done; }))
      .mockResolvedValue(false);
    let saving = false;
    const loadLibraryContent = vi.fn().mockResolvedValue(updated());
    const options = {
      repository: { loadLibraryContent } as unknown as WorkspaceRepository,
      scope: 'personal', libraryId: 'personal', enabled: true, paused: false, refreshVersion: 0,
      workspace: initial, canApply: () => !saving, hasPendingSync, onUpdate: vi.fn()
    };
    const { rerender } = renderHook(props => useLibraryWorkspaceRefresh(props), { initialProps: options });
    saving = true;
    rerender({ ...options, refreshVersion: 1 });
    await act(async () => finish(false));
    expect(loadLibraryContent).not.toHaveBeenCalled();
    saving = false;
    await tick(250);
    expect(loadLibraryContent).toHaveBeenCalledOnce();
    expect(options.onUpdate).toHaveBeenCalledExactlyOnceWith(updated());
  });

  it('discards a read racing a local edit even when that edit has already been saved', async () => {
    let resolve!: (value: LibraryContent) => void;
    const load = vi.fn().mockReturnValue(new Promise((done) => { resolve = done; }));
    const { rerender, options, onUpdate } = setup(load);
    rerender({ ...options, workspace: updated() });
    await act(async () => resolve(initial));
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it('honors pending offline writes and synchronous mutation guards before and after reading', async () => {
    let allowed = false;
    let resolve!: (value: LibraryContent) => void;
    const load = vi.fn().mockReturnValue(new Promise((done) => { resolve = done; }));
    const { rerender, options, onUpdate } = setup(load);
    rerender({ ...options, canApply: () => allowed });
    await act(async () => resolve(updated()));
    expect(onUpdate).not.toHaveBeenCalled();
    await tick();
    expect(load).toHaveBeenCalledOnce();
    allowed = true;
    await tick();
    expect(onUpdate).toHaveBeenCalledOnce();
  });

  it('does not start overlapping reads on focus, pageshow or online', async () => {
    const { load } = setup(vi.fn().mockReturnValue(new Promise(() => {})));
    act(() => {
      window.dispatchEvent(new Event('focus'));
      window.dispatchEvent(new Event('online'));
      window.dispatchEvent(new Event('pageshow'));
    });
    await tick();
    expect(load).toHaveBeenCalledOnce();
  });

  it('checks on mobile foreground return and reconnect, while pausing in the background', async () => {
    const { load } = setup();
    await flush();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    await tick(30000);
    expect(load).toHaveBeenCalledOnce();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    await flush();
    expect(load).toHaveBeenCalledTimes(2);
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    act(() => window.dispatchEvent(new Event('offline')));
    await tick(30000);
    expect(load).toHaveBeenCalledTimes(2);
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    act(() => window.dispatchEvent(new Event('online')));
    await flush();
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('preserves current data on errors and retries with backoff', async () => {
    const { load, result, onUpdate } = setup(vi.fn().mockRejectedValueOnce(new Error('Network')).mockResolvedValue(updated()));
    await flush();
    expect(result.current).toBe(true);
    expect(onUpdate).not.toHaveBeenCalled();
    await tick(9999);
    expect(load).toHaveBeenCalledOnce();
    await tick(1);
    expect(result.current).toBe(false);
    expect(onUpdate).toHaveBeenCalledOnce();
  });

  it('counts consecutive failed reads and restarts the count after a successful read', async () => {
    const error = new Error('Network');
    const load = vi.fn().mockRejectedValueOnce(error).mockRejectedValueOnce(error)
      .mockResolvedValueOnce(updated()).mockRejectedValue(error);
    const { options, onUpdate } = setup(load);
    await flush();
    await tick(10000);
    await tick(20000);
    expect(options.onRefreshFailure).toHaveBeenCalledTimes(2);
    expect(onUpdate).toHaveBeenCalledOnce();
    await tick();
    await tick(10000);
    await tick(20000);
    expect(vi.mocked(options.onRefreshFailure!).mock.calls).toEqual([[1], [2], [1], [2], [3]]);
    expect(onUpdate).toHaveBeenCalledOnce();
  });

  it('aborts stalled reads after 15 seconds and recovers', async () => {
    const load = vi.fn().mockImplementationOnce((_id, signal: AbortSignal) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(new Error('Aborted')));
    })).mockResolvedValue(updated());
    const { result, onUpdate } = setup(load);
    await tick(15000);
    expect(result.current).toBe(true);
    await tick(10000);
    expect(onUpdate).toHaveBeenCalledOnce();
    expect(result.current).toBe(false);
  });

  it('aborts and ignores old-account responses after switching and stops on unmount', async () => {
    let resolve!: (value: LibraryContent) => void;
    const load = vi.fn().mockReturnValueOnce(new Promise((done) => { resolve = done; })).mockResolvedValue(updated());
    const { rerender, options, onUpdate, unmount } = setup(load);
    const signal = load.mock.calls[0][1] as AbortSignal;
    rerender({ ...options, scope: 'other-user:other-library', libraryId: 'other-library' });
    expect(signal.aborted).toBe(true);
    await flush();
    await act(async () => resolve(initial));
    expect(onUpdate).toHaveBeenCalledExactlyOnceWith(updated());
    unmount();
    await tick(30000);
    expect(load).toHaveBeenCalledTimes(2);
  });
});

it('loads song changes immediately, coalesces notifications, and keeps unchanged rows stable', async () => {
  const other = { ...initial.songs[0], id: 'other', title: 'Unchanged' };
  const workspace = { ...initial, songs: [...initial.songs, other] };
  const remote = { ...workspace, songs: [{ ...initial.songs[0], title: 'New score', updatedAt: 2 }, { ...other }] };
  const load = vi.fn().mockResolvedValueOnce(workspace).mockResolvedValue(remote);
  const collections = vi.fn();
  const repository = { loadLibraryContent: load, loadLibraryCollections: collections } as unknown as WorkspaceRepository;
  const props = { repository, scope: 'team', libraryId: 'team', enabled: true, paused: false,
    refreshCollections: true, songRefreshVersion: 0, workspace, canApply: () => true, onUpdate: vi.fn() };
  const { rerender } = renderHook((options) => useLibraryWorkspaceRefresh(options), { initialProps: props });
  await flush();
  rerender({ ...props, songRefreshVersion: 1 });
  await tick(100);
  rerender({ ...props, songRefreshVersion: 2 });
  await tick(250);
  expect(load).toHaveBeenCalledTimes(2);
  expect(collections).not.toHaveBeenCalled();
  const next = props.onUpdate.mock.calls.at(-1)![0] as LibraryContent;
  expect(next.songs[0].title).toBe('New score');
  expect(next.songs[1]).toBe(other);
  expect(next.setlists).toBe(workspace.setlists);
});

it.each(['edit', 'archive', 'delete', 'add'])('catches missed %s events using lightweight song versions', async (kind) => {
  const remote = { ...initial, songs: kind === 'delete' ? [] : kind === 'add'
    ? [...initial.songs, { ...initial.songs[0], id: 'new' }]
    : [{ ...initial.songs[0], updatedAt: 2, ...(kind === 'archive' ? { archivedAt: 2 } : { title: 'Changed' }) }] };
  const load = vi.fn().mockResolvedValueOnce(initial).mockResolvedValue(remote);
  const versions = vi.fn().mockResolvedValue(remote.songs.map(({ id, updatedAt }) => ({ id, updatedAt })));
  const collections = vi.fn();
  const repository = { loadLibraryContent: load, loadLibrarySongVersions: versions, loadLibraryCollections: collections } as unknown as WorkspaceRepository;
  const onUpdate = vi.fn();
  renderHook(() => useLibraryWorkspaceRefresh({ repository, scope: 'team', libraryId: 'team', enabled: true,
    paused: false, refreshCollections: true, workspace: initial, canApply: () => true, onUpdate }));
  await flush();
  await tick(15000);
  expect(versions).toHaveBeenCalledExactlyOnceWith('team', expect.any(AbortSignal));
  expect(load).toHaveBeenCalledTimes(2);
  expect(collections).not.toHaveBeenCalled();
  expect(onUpdate.mock.calls.at(-1)![0].songs).toEqual(remote.songs);
});

it('defers a full song notification throughout a clean editing session and catches up on exit', async () => {
  const load = vi.fn().mockResolvedValue(initial);
  const repository = { loadLibraryContent: load, loadLibrarySongVersions: vi.fn(), loadLibraryCollections: vi.fn() } as unknown as WorkspaceRepository;
  const props = { repository, scope: 'team', libraryId: 'team', enabled: true, paused: false,
    refreshCollections: true, songRefreshVersion: 0, workspace: initial, canApply: () => true, onUpdate: vi.fn() };
  const { rerender } = renderHook((options) => useLibraryWorkspaceRefresh(options), { initialProps: props });
  await flush();
  props.onUpdate.mockClear();
  rerender({ ...props, paused: true, songRefreshVersion: 1 });
  act(() => window.dispatchEvent(new Event('focus')));
  await tick(30000);
  expect(load).toHaveBeenCalledOnce();
  expect(props.onUpdate).not.toHaveBeenCalled();
  rerender({ ...props, paused: false, songRefreshVersion: 1 });
  await tick(250);
  expect(load).toHaveBeenCalledTimes(2);
});

it('catches same-account personal collection edits within five seconds even without realtime', async () => {
  let cloud = initial;
  const load = vi.fn(async () => structuredClone(cloud));
  const collections = vi.fn(async (_id, knownSongs) => ({ ...structuredClone(cloud), songs: knownSongs }));
  const repository = { loadLibraryContent: load, loadLibraryCollections: collections,
    loadLibrarySongVersions: vi.fn(async () => [{ id: 'song', updatedAt: 1 }]),
    saveSong: vi.fn(), saveSetlist: vi.fn(), saveProject: vi.fn(),
    deleteSong: vi.fn(), deleteSetlist: vi.fn(), deleteProject: vi.fn()
  } as unknown as WorkspaceRepository;
  const device = () => {
    const [workspace, setWorkspace] = useState(initial);
    const [baseline, setBaseline] = useState(initial);
    useLibraryWorkspaceRefresh({ repository, scope: 'same-user:personal', libraryId: 'personal', enabled: true,
      paused: false, refreshCollections: true, collectionRefreshMs: 5000, workspace, canApply: () => true,
      onUpdate: remote => { setWorkspace(remote); setBaseline(remote); } });
    return { workspace, baseline };
  };
  const tablet = renderHook(device);
  await flush();
  cloud = updated(); // Phone saves a key change and appends another entry.
  await tick(4999);
  expect(tablet.result.current.workspace.setlists[0].songs).toHaveLength(1);
  await tick(1);
  expect(tablet.result.current.workspace.setlists[0].songs.map(row => [row.id, row.overrideKey]))
    .toEqual([['entry', 'D'], ['added', 'F#']]);
  expect(load).toHaveBeenCalledOnce();
  const { workspace, baseline } = tablet.result.current;
  await syncWorkspaceDiff({ repository, ...workspace, savedSongs: baseline.songs,
    savedSetlists: baseline.setlists, savedProjects: baseline.projects });
  expect(repository.saveSetlist).not.toHaveBeenCalled();
  cloud = { ...cloud, setlists: [] };
  await tick(5000);
  expect(tablet.result.current.workspace.setlists).toEqual([]);
});
