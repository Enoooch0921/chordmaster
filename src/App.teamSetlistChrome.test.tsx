import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { AuditionPiano } from './lib/auditionPiano';
import { ToastProvider } from './components/Toast';
import type { LibraryRole, WorkspaceSnapshot } from './types';
import { getNavigationStorageKey, saveNavigationLocation } from './lib/setlistNavigationMemory';
const state = vi.hoisted(() => ({ refresh: vi.fn(() => false), saveSetlist: vi.fn(), retryVersions: vi.fn(async () => ({ set: "fixture-version" })), saveSong: vi.fn(), deleteSong: vi.fn(), role: 'viewer' as LibraryRole, presenceFailed: false, editors: [] as import('./lib/songEditingPresence').SongEditorPresence[] }));
let fixture: WorkspaceSnapshot;
vi.mock('./lib/auth', () => ({ useSupabaseAuth: () => ({ user: { id: 'review-user', email: 'review@example.invalid', name: 'Review', picture: '' }, session: { access_token: 'test-session' }, status: 'signed-in', isConfigured: true, signInWithGoogle: vi.fn(), signOut: vi.fn() }) }));
vi.mock('./lib/workspace', async original => ({ ...await original<typeof import('./lib/workspace')>(), loadPersistentWorkspaceSnapshot: async () => fixture }));
vi.mock('./lib/repository', () => ({ createCloudRepository: () => ({ listLibraries: async () => [{ id: 'team', name: '測試團隊', kind: 'team', role: state.role, ownerUserId: 'owner', createdAt: '', updatedAt: '' }], setActiveLibrary: vi.fn(), saveSetlist: state.saveSetlist, getSetlistRetryVersions: state.retryVersions, saveSong: state.saveSong, deleteSong: state.deleteSong, loadLibraryWorkspace: async () => fixture, getSetlistShareStatus: async () => ({ activeToken: null, activeCreatedAt: null, participantCount: 0, participants: [] }), getSetlistEditorAssignments: async () => ({ members: [], assignments: [] }), getNotifications: async () => [], getShareContacts: async () => [], getPendingTeamInvites: async () => [], subscribeToLibraryChanges: () => () => {} }) }));
vi.mock('./hooks/useLibraryWorkspaceRefresh', () => ({ useLibraryWorkspaceRefresh: state.refresh }));
vi.mock('./hooks/useJoinedWorkspaceRefresh', () => ({ useJoinedWorkspaceRefresh: () => false }));
vi.mock('./hooks/useSongEditingPresence', () => ({ useSongEditingPresence: () => ({ editors: state.editors, failed: state.presenceFailed }) }));
vi.mock('./hooks/useTeamWorkspaceDraft', () => ({ useTeamWorkspaceDraft: () => ({ ready: true, pending: null, error: null, dismiss: vi.fn(), review: vi.fn(), restored: vi.fn(), backupForCloudSave: vi.fn(async () => null) }) }));
beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  window.matchMedia = vi.fn().mockImplementation(() => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  HTMLElement.prototype.scrollIntoView = vi.fn(); HTMLElement.prototype.scrollTo = vi.fn();
});
beforeEach(() => {
  localStorage.clear(); vi.clearAllMocks(); state.refresh.mockReturnValue(false); state.presenceFailed = false; state.editors = [];
  const song = { id: 'song', updatedAt: 1, title: '團隊顯示檢查', originalKey: 'C' as const, currentKey: 'C' as const, timeSignature: '4/4', sections: [{ id: 'verse', title: 'Verse', bars: [{ id: 'bar', chords: ['C'] }] }] };
  fixture = { songs: [song], setlists: [{ id: 'set', name: '團隊歌單', displayMode: 'chord-movable-key', createdBy: 'owner', createdAt: 1, updatedAt: 1, songs: [{ id: 'entry', setlistId: 'set', songId: song.id, order: 0, sectionOrder: [], songData: song }] }], projects: [], joinedProjects: [], joinedSetlists: [], lastSavedAt: 1 };
  localStorage.setItem('chordmaster.workspace-mode.v1', 'setlists');
  localStorage.setItem('chordmaster.selected-setlist-id.v1', 'set');
  localStorage.setItem('chordmaster.active-library.review-user.v1', 'team');
});
afterEach(() => { localStorage.clear(); vi.restoreAllMocks(); });
it.each(['owner', 'viewer'] as const)('removes empty team-setlist chrome and permits a personal view for %s', async role => {
  state.role = role;
  const play = vi.spyOn(AuditionPiano.prototype, 'play').mockResolvedValue({ metronomeUnavailable: false });
  render(<MemoryRouter><ToastProvider><App /></ToastProvider></MemoryRouter>);
  const latest = () => (state.refresh.mock.calls.at(-1) as unknown as [Parameters<typeof import('./hooks/useLibraryWorkspaceRefresh').useLibraryWorkspaceRefresh>[0]])[0];
  await waitFor(() => expect(latest().enabled && latest().libraryId === 'team').toBe(true), { timeout: 5000 });
  expect(document.querySelector('[data-library-live-status]')).toBeNull();
  expect(document.querySelector('[data-main-panel]')?.firstElementChild).toBe(document.querySelector('[data-topbar]'));
  const before = JSON.stringify(latest().workspace.setlists);
  const listen = await screen.findByRole('button', { name: '播放' });
  expect(screen.queryByRole('combobox', { name: '拍位' })).toBeNull();
  fireEvent.click(listen);
  expect(play).toHaveBeenCalledTimes(1);
  expect(play.mock.calls[0][0].bars[0].barId).toBe('bar');
  expect(document.querySelector('[data-preview-bar-editor]')).toBeNull();
  fireEvent.click(await screen.findByRole('button', { name: '停止播放' }));
  const settings = screen.getByRole('button', { name: '試聽設定' });
  vi.spyOn(settings,'getBoundingClientRect').mockReturnValue(new DOMRect(120,60,44,44));
  fireEvent.click(settings);
  const beat = await screen.findByRole('combobox', { name: '拍位' });
  fireEvent.change(beat, { target: { value: '2' } });
  fireEvent.keyDown(beat, { key: 'Escape' });
  expect(settings).toHaveFocus();
  fireEvent.click(settings);
  expect(screen.getByRole('combobox', { name: '拍位' })).toHaveValue('2');
  fireEvent.keyDown(screen.getByRole('combobox', { name: '拍位' }), { key: 'Escape' });
  const controls = screen.getByRole('group', { name: '個人顯示模式' });
  expect(within(controls).getByRole('button', { name: '級數' })).toBeEnabled();
  fireEvent.click(within(controls).getByRole('button', { name: '級數' }));
  await waitFor(() => expect(document.querySelector('[data-setlist-preview-song-id="entry"] [data-preview-owner-slot="0"]')?.textContent).toBe('1'));
  expect(JSON.stringify(latest().workspace.setlists)).toBe(before);
  fireEvent.click(screen.getByRole('button', { name: '歌曲' }));
  await waitFor(() => expect(document.querySelector('[data-main-panel]')?.firstElementChild).toBe(document.querySelector('[data-topbar]')));
  expect(document.querySelector('[data-library-live-status]')).toBeNull();
  expect(screen.queryByText('歌曲庫自動同步')).toBeNull();
  fireEvent.click(await screen.findByRole('button', { name: '播放' }));
  expect(play).toHaveBeenCalledTimes(2);
  fireEvent.click(await screen.findByRole('button', { name: '停止播放' }));
  expect(screen.queryByRole('combobox', { name: '起始小節' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /同步狀態: .*歌曲庫自動同步/ }));
  expect(screen.getByText(/歌曲庫自動同步/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '專案與歌單' }));
  expect(document.querySelector('[data-main-panel]')?.firstElementChild).toBe(document.querySelector('[data-topbar]'));
  expect(localStorage.getItem('chordmaster.personal-setlist-display-modes.v1:user:review-user')).toContain('nashville-number-system');
}, 15000);

it.each(['presence', 'editor'])('keeps meaningful %s notices and removes the row after recovery', async issue => {
  state.role = 'owner';
  localStorage.setItem('chordmaster.workspace-mode.v1', 'songs');
  if (issue === 'presence') state.presenceFailed = true;
  if (issue === 'editor') state.editors = [{ sessionId: 'session', userId: 'other', name: '測試團員', songId: 'song', updatedAt: Date.now() }];
  const content = () => <MemoryRouter><ToastProvider><App /></ToastProvider></MemoryRouter>;
  const { rerender } = render(content());
  await waitFor(() => expect((state.refresh.mock.calls.at(-1) as unknown as [{ libraryId: string; enabled: boolean }])[0]).toMatchObject({ libraryId: 'team', enabled: true }));
  const notice = document.querySelector('[data-library-live-status]');
  expect(notice).toHaveTextContent(issue === 'presence' ? '編輯狀態暫時中斷' : '測試團員 正在編輯這首歌');
  state.presenceFailed = false; state.editors = [];
  rerender(content());
  await waitFor(() => expect(document.querySelector('[data-library-live-status]')).toBeNull());
  expect(document.querySelector('[data-main-panel]')?.firstElementChild).toBe(document.querySelector('[data-topbar]'));
}, 15000);

it('shows one quiet toast on the third consecutive cloud read failure without adding a banner', async () => {
  state.role = 'owner';
  state.refresh.mockReturnValue(true);
  localStorage.setItem('chordmaster.workspace-mode.v1', 'songs');
  render(<MemoryRouter><ToastProvider><App /></ToastProvider></MemoryRouter>);
  type RefreshOptions = Parameters<typeof import('./hooks/useLibraryWorkspaceRefresh').useLibraryWorkspaceRefresh>[0];
  const currentRefresh = () => (state.refresh.mock.calls.at(-1) as unknown as [RefreshOptions] | undefined)?.[0];
  await waitFor(() => expect(currentRefresh()).toMatchObject({ libraryId: 'team', enabled: true }));
  const fail = (count: number) => act(() => currentRefresh()!.onRefreshFailure!(count));
  const message = '稍後會再檢查雲端內容。';
  fail(1);
  fail(2);
  expect(screen.queryByText(message)).toBeNull();
  expect(document.querySelector('[data-library-live-status]')).toBeNull();
  expect(document.querySelector('[data-connection-mode="offline"]')).toBeNull();

  fail(3);
  const notice = screen.getByText(message).closest('[data-ui-toast]');
  expect(notice).toHaveAttribute('role', 'status');
  expect(notice?.closest('[aria-live]')).toHaveAttribute('aria-live', 'polite');
  expect(document.querySelector('[data-main-panel]')?.firstElementChild).toBe(document.querySelector('[data-topbar]'));
  fireEvent.click(within(notice as HTMLElement).getByRole('button', { name: 'Dismiss notification' }));
  await waitFor(() => expect(screen.queryByText(message)).toBeNull());
  fail(4);
  expect(screen.queryByText(message)).toBeNull();
}, 15000);

it('keeps score-version notices inside the preview overlay instead of resizing the content area', async () => {
  state.role = 'owner';
  fixture.setlists[0].songs[0].songData = structuredClone(fixture.songs[0]);
  fixture.setlists[0].songs[0].songData!.sections[0].bars[0].annotation = '歌單修改';
  render(<MemoryRouter><ToastProvider><App /></ToastProvider></MemoryRouter>);
  const notice = await waitFor(() => {
    const item=document.querySelector('[data-source-sync-overlay]'); expect(item).not.toBeNull(); return item!;
  }, {timeout:5000});
  expect(notice.closest('[data-setlist-preview-pane]')).toBe(document.querySelector('[data-setlist-preview-pane]'));
  expect(notice).toHaveClass('absolute');
  expect(within(notice as HTMLElement).getByRole('button',{name:'比對差異與方向'})).toBeVisible();
  expect(document.querySelector('[data-content-area]')?.previousElementSibling).toBe(document.querySelector('[data-topbar]'));
});

it('marks each differing song in the sidebar and clears the marker when the scores converge', async () => {
  state.role = 'owner';
  const original = structuredClone(fixture.songs[0]);
  const baseline = { songId: original.id, sourceContent: original, entryContent: original,
    sourceRevision: '2026-10-26T00:00:00Z', capturedAt: '2026-10-26T00:00:00Z' };
  const cases = [
    ['source', 'G', 'C', '歌曲庫有新版'], ['setlist', 'C', 'G', '歌單有修改'],
    ['both', 'G', 'F', '兩邊都有修改'], ['unknown', 'C', 'F', '版本不同，待比對'],
    ['same', 'C', 'C', ''], ['key-only', 'C', 'C', '']
  ];
  fixture.songs = cases.map(([id, chord]) => ({ ...structuredClone(original), id,
    sections: [{ ...original.sections[0], bars: [{ ...original.sections[0].bars[0], chords: [chord] }] }] }));
  fixture.setlists[0].songs = cases.map(([id, , chord], order) => ({ id, songId: id, setlistId: 'set', order, sectionOrder: [],
    overrideKey: id === 'key-only' ? 'D' : undefined,
    songData: { ...structuredClone(original), sections: [{ ...original.sections[0], bars: [{ ...original.sections[0].bars[0], chords: [chord] }] }] },
    sourceBaseline: id === 'unknown' ? null : { ...baseline, songId: id }
  }));
  saveNavigationLocation(getNavigationStorageKey('review-user', 'team'), {
    version: 1, workspaceMode: 'setlists', filter: { kind: 'all' }, parentFilter: { kind: 'all' },
    view: 'detail', setlistId: 'set', songId: 'source'
  });
  render(<MemoryRouter><ToastProvider><App /></ToastProvider></MemoryRouter>);
  await waitFor(() => expect(document.querySelector('[data-setlist-song-id="source"] [data-source-status]')).toHaveTextContent('歌曲庫有新版'));
  for (const [id, , , label] of cases) {
    const badge = document.querySelector(`[data-setlist-song-id="${id}"] [data-source-status]`);
    if (label) expect(badge).toHaveTextContent(label);
    else expect(badge).toBeNull();
  }
  const latest = () => (state.refresh.mock.calls.at(-1) as unknown as [Parameters<typeof import('./hooks/useLibraryWorkspaceRefresh').useLibraryWorkspaceRefresh>[0]])[0];
  const current = latest().workspace;
  await act(async () => latest().onUpdate({ ...current, lastSavedAt: 2, setlists: current.setlists.map(list => ({ ...list,
    songs: list.songs.map(entry => entry.id === 'source' ? { ...entry, songData: fixture.songs[0] } : entry)
  })) }));
  await waitFor(() => expect(document.querySelector('[data-setlist-song-id="source"] [data-source-status]')).toBeNull());
  expect(document.querySelector('[data-setlist-song-id="both"] [data-source-status]')).toHaveTextContent('兩邊都有修改');
}, 15000);


it('keeps team content refresh enabled while full-screen performance mode is open', async () => {
  state.role = 'owner';
  render(<MemoryRouter><ToastProvider><App /></ToastProvider></MemoryRouter>);
  const latest = () => (state.refresh.mock.calls.at(-1) as unknown as [Parameters<typeof import('./hooks/useLibraryWorkspaceRefresh').useLibraryWorkspaceRefresh>[0]])[0];
  await waitFor(() => expect(latest()).toMatchObject({ enabled: true, libraryId: 'team' }));
  fireEvent.click(screen.getAllByRole('button', { name: /^演出模式$/ })[0]);
  const overlay = document.querySelector<HTMLElement>('[data-performance-overlay]')!;
  expect(overlay).not.toBeNull();
  expect(latest().paused).toBe(false); expect(latest().canApply()).toBe(true);
  const remote = { ...fixture, setlists: fixture.setlists.map(list => ({ ...list,
    songs: list.songs.map(row => ({ ...row, overrideKey: 'D' as const })) })) };
  act(() => latest().onUpdate(remote));
  expect(document.querySelector('[data-performance-overlay]')).toBe(overlay);
  expect(overlay).toHaveTextContent('D');
});

it('hides notation-only source updates, then shows a real remote chord change without remounting the preview', async () => {
 state.role='owner';const source=fixture.songs[0];source.originalKey='A';source.currentKey='A';source.sections[0].bars[0].chords=['5','','',''];
 const entry=fixture.setlists[0].songs[0];entry.songData=structuredClone(source);entry.songData.sections[0].bars[0].chords=['E'];
 saveNavigationLocation(getNavigationStorageKey('review-user','team'),{version:1,workspaceMode:'setlists',filter:{kind:'all'},parentFilter:{kind:'all'},view:'detail',setlistId:'set',songId:'entry'});
 render(<MemoryRouter><ToastProvider><App/></ToastProvider></MemoryRouter>);
 const latest=()=>(state.refresh.mock.calls.at(-1) as unknown as [Parameters<typeof import('./hooks/useLibraryWorkspaceRefresh').useLibraryWorkspaceRefresh>[0]])[0];
 await waitFor(()=>expect(latest()).toMatchObject({libraryId:'team',enabled:true}));
 await waitFor(()=>expect(document.querySelector('[data-setlist-song-id="entry"]')).not.toBeNull());
 expect(document.querySelector('[data-setlist-song-id="entry"] [data-source-status]')).toBeNull();
 expect(document.querySelector('[data-source-sync-overlay]')).toBeNull();
 const preview=document.querySelector('[data-setlist-preview-song-id="entry"]');
 const current=latest().workspace;const changed={...structuredClone(current),lastSavedAt:2};changed.songs[0].sections[0].bars[0].chords=['4'];
 await act(async()=>latest().onUpdate(changed));
 await waitFor(()=>expect(document.querySelector('[data-setlist-song-id="entry"] [data-source-status]')).not.toBeNull());
 expect(document.querySelector('[data-setlist-preview-song-id="entry"]')).toBe(preview);
},15000);

it.each(['created', 'assigned', 'unassigned'])('never uses the legacy team role or creator identity to authorize list editing (%s)', async access => {
  state.role = 'setlist_manager';
  fixture.setlists[0].createdBy = access === 'created' ? 'review-user' : 'owner';
  fixture.setlists[0].assignedToCurrentUser = access === 'assigned';
  const librarySong = { ...fixture.songs[0], id: 'other-song', title: '平安的歌' };
  fixture.songs.push(librarySong);
  saveNavigationLocation(getNavigationStorageKey('review-user', 'team'), { version: 1, workspaceMode: 'setlists',
    filter: { kind: 'all' }, parentFilter: { kind: 'all' }, view: 'detail', setlistId: 'set', songId: 'entry' });
  render(<MemoryRouter><ToastProvider><App /></ToastProvider></MemoryRouter>);
  await waitFor(() => expect(document.querySelector('[data-setlist-song-id="entry"]')).toBeInTheDocument());
  expect(screen.queryByRole('button', { name: '加入歌曲' })).not.toBeInTheDocument();
  expect(state.saveSetlist).not.toHaveBeenCalled();
  expect(state.saveSong).not.toHaveBeenCalled();
  expect(state.deleteSong).not.toHaveBeenCalled();
}, 15000);

it('team setlist manager browses source songs without source creation, row management, or score edit controls', async () => {
  state.role = 'setlist_manager';
  localStorage.setItem('chordmaster.workspace-mode.v1', 'songs');
  render(<MemoryRouter><ToastProvider><App /></ToastProvider></MemoryRouter>);
  const source = await screen.findByRole('button', { name: '開啟歌曲：團隊顯示檢查' });
  fireEvent.click(source);
  expect(screen.queryByRole('button', { name: /^歌曲操作：/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '新歌' })).not.toBeInTheDocument();
  expect(screen.queryByRole('textbox', { name: '和弦直接輸入' })).not.toBeInTheDocument();
  expect(state.saveSong).not.toHaveBeenCalled();
  expect(state.deleteSong).not.toHaveBeenCalled();
}, 15000);

it('recognizes the saved selection after a team administrator loses the cloud acknowledgement', async () => {
  state.role = 'admin';
  fixture.setlists[0].createdBy = 'review-user';
  saveNavigationLocation(getNavigationStorageKey('review-user', 'team'), { version: 1, workspaceMode: 'setlists',
    filter: { kind: 'all' }, parentFilter: { kind: 'all' }, view: 'detail', setlistId: 'set', songId: 'entry' });
  state.saveSetlist.mockImplementationOnce(async (saved: WorkspaceSnapshot['setlists'][number]) => {
    fixture = { ...fixture, setlists: [structuredClone(saved)] };
    throw new TypeError('Failed to fetch');
  });
  render(<MemoryRouter><ToastProvider><App /></ToastProvider></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: '加入歌曲' }));
  fireEvent.click(await screen.findByRole('button', { name: /團隊顯示檢查.*已加入/ }));
  fireEvent.click(await screen.findByRole('button', { name: '加入 1 首' }));
  await waitFor(() => expect(state.retryVersions).toHaveBeenCalledWith('team', ['set']), { timeout: 7000 });
  await waitFor(() => expect(document.querySelector('[data-team-save-status]')).toHaveTextContent('雲端同步已同步'));
  expect(state.saveSetlist).toHaveBeenCalledTimes(1);
  expect(fixture.setlists[0].songs).toHaveLength(2);
  expect(state.saveSong).not.toHaveBeenCalled();
}, 15000);

it('lets a team administrator without shared memberships create a source song and edit another author’s source', async () => {
  state.role = 'admin';
  fixture.songs[0].createdBy = 'owner';
  localStorage.setItem('chordmaster.workspace-mode.v1', 'songs');
  render(<MemoryRouter><ToastProvider><App /></ToastProvider></MemoryRouter>);
  await screen.findByRole('button', { name: '開啟歌曲：團隊顯示檢查' });
  fireEvent.click(screen.getAllByRole('button', { name: '新歌' })[0]);
  await waitFor(() => expect(state.saveSong.mock.calls.some(([song]) => song.title === '新歌')).toBe(true), { timeout: 6000 });
  fireEvent.click(screen.getByRole('button', { name: '歌曲庫操作' }));
  fireEvent.click(await screen.findByText('管理歌曲'));
  const title = await screen.findByRole('textbox', { name: '歌曲名稱：團隊顯示檢查' });
  fireEvent.change(title, { target: { value: '總管理員修訂' } });
  fireEvent.blur(title);
  await waitFor(() => expect(state.saveSong.mock.calls.some(([song]) => song.id === 'song' && song.title === '總管理員修訂')).toBe(true), { timeout: 6000 });
  expect(fixture.joinedProjects).toEqual([]);
  expect(fixture.joinedSetlists).toEqual([]);
}, 15000);


it.each(['songs','setlists'] as const)('starts at a selected blank measure and stops on the first chord edit in %s', async mode => {
  state.role = 'owner';
  const song = fixture.songs[0];
  song.sections[0].bars.push({ id:'blank-bar', chords:[] }, { id:'following-bar', chords:['G'] });
  if (mode === 'songs') {
    localStorage.setItem('chordmaster.workspace-mode.v1','songs');
    saveNavigationLocation(getNavigationStorageKey('review-user','team'), {
      version:1, workspaceMode:'songs', filter:{kind:'all'}, parentFilter:{kind:'all'}, view:'list', setlistId:null, songId:null,
    });
  }
  const play = vi.spyOn(AuditionPiano.prototype,'play').mockResolvedValue({metronomeUnavailable:false});
  const stop = vi.spyOn(AuditionPiano.prototype,'stop');
  const { container } = render(<MemoryRouter><ToastProvider><App /></ToastProvider></MemoryRouter>);
  const chartBar = (id: string) => container.querySelector<HTMLElement>(`[data-audition-bar="${id}"]`);
  await waitFor(() => expect(chartBar('blank-bar')).not.toBeNull());
  fireEvent.click(chartBar('blank-bar')!);
  expect(play).not.toHaveBeenCalled();
  expect(container.querySelector('[data-preview-bar-editor]')).toBeNull();
  fireEvent.click(await screen.findByRole('button',{name:'播放'}));
  await screen.findByRole('button',{name:'停止播放'});
  expect(play.mock.calls[0][0].bars[0].barId).toBe('blank-bar');
  const stopsBeforeEdit = stop.mock.calls.length;
  const chord = chartBar('following-bar')!.querySelector<HTMLElement>('[data-chord-root]')!;
  expect(chord).toHaveTextContent('G');
  fireEvent.click(chord);
  await waitFor(() => expect(document.querySelector('[data-preview-bar-editor]')).toBeInTheDocument());
  expect(screen.queryByRole('button',{name:'停止播放'})).toBeNull();
  expect(stop.mock.calls.length).toBeGreaterThan(stopsBeforeEdit);
  expect(play).toHaveBeenCalledTimes(1);
  expect(state.saveSong).not.toHaveBeenCalled();
  expect(state.saveSetlist).not.toHaveBeenCalled();
},15000);
