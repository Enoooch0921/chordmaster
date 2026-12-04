import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import App from './App';
import { ToastProvider } from './components/Toast';
import { saveActiveLibraryPreference } from './lib/activeLibraryPreference';
import { getNavigationStorageKey, saveNavigationLocation } from './lib/setlistNavigationMemory';
import { readTeamDraft } from './lib/teamDrafts';
import { applyWorkspaceHistory, type WorkspaceHistoryEntry } from './lib/workspaceHistory';
import type { WorkspaceSnapshot } from './types';

const updateMocks = vi.hoisted(() => ({
  auth: 'unconfigured',
  reloaded: vi.fn(),
  persisted: vi.fn(async (..._args: unknown[]) => 1),
  apply: vi.fn(),
  listLibraries: vi.fn(),
  loadLibraryWorkspace: vi.fn(),
  saveSong: vi.fn(),
  saveSetlist: vi.fn(),
  applyHistory: vi.fn(),
  getRetryVersions: vi.fn(),
}));
const originalIndexedDB = window.indexedDB;
const userId = 'update-user';
const teamLibraryId = 'update-team';
let fixture: WorkspaceSnapshot;
vi.mock('./lib/appUpdates', () => ({ appUpdates: {
  getSnapshot: () => true, subscribe: () => () => {},
  apply: async (prepare: () => Promise<void>) => { updateMocks.apply(); await prepare(); updateMocks.reloaded(); }
} }));
vi.mock('./lib/auth', () => ({ useSupabaseAuth: () => ({
  user: updateMocks.auth === 'authenticated' ? { id: userId, email: 'test@example.invalid', name: 'Test' } : null,
  session: updateMocks.auth === 'authenticated' ? { access_token: 'test' } : null,
  status: updateMocks.auth,
  isConfigured: updateMocks.auth !== 'unconfigured',
  signInWithGoogle: vi.fn(),
  signOut: vi.fn(),
}) }));
vi.mock('./lib/workspace', async original => ({ ...await original<typeof import('./lib/workspace')>(),
  loadPersistentWorkspaceSnapshot: async () => fixture,
  persistPersistentWorkspaceSnapshot: updateMocks.persisted,
}));
vi.mock('./lib/cloudWorkspaceCache', async original => ({ ...await original<typeof import('./lib/cloudWorkspaceCache')>(),
  loadCloudStartupCache: async () => null, saveCloudWorkspaceCache: async () => undefined,
}));
vi.mock('./lib/repository', () => ({ createCloudRepository: () => ({
  listLibraries: updateMocks.listLibraries,
  loadLibraryWorkspace: updateMocks.loadLibraryWorkspace,
  saveSong: updateMocks.saveSong,
  saveSetlist: updateMocks.saveSetlist,
  applyWorkspaceHistory: updateMocks.applyHistory,
  getSetlistRetryVersions: updateMocks.getRetryVersions,
  setActiveLibrary: async () => undefined,
  getNotifications: async () => [],
  getShareContacts: async () => [],
  getPendingTeamInvites: async () => [],
  getSetlistShareStatus: async () => ({ activeToken: null, activeCreatedAt: null, participantCount: 0, participants: [] }),
  getSetlistEditorAssignments: async () => ({ members: [], assignments: [] }),
  subscribeToLibraryChanges: () => () => {},
}) }));
// JSDOM has no layout boxes for the song-row key picker.
vi.mock('./components/useAnchoredPortalPanel', () => ({ useAnchoredPortalPanel: () => ({
  panelStyle: { position: 'fixed', top: 0, left: 0 }, placement: 'bottom', isPositioned: true, transformOrigin: 'top right',
}) }));
vi.mock('./hooks/useSongEditingPresence', () => ({ useSongEditingPresence: () => ({ editors: [], failed: false }) }));
beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  window.matchMedia = vi.fn().mockImplementation(() => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  HTMLElement.prototype.scrollIntoView = vi.fn(); HTMLElement.prototype.scrollTo = vi.fn();
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
});
beforeEach(() => {
  updateMocks.auth = 'unconfigured';
  localStorage.clear(); updateMocks.persisted.mockReset().mockResolvedValue(1); updateMocks.reloaded.mockClear(); updateMocks.apply.mockClear();
  updateMocks.listLibraries.mockReset();
  updateMocks.loadLibraryWorkspace.mockReset();
  updateMocks.saveSong.mockReset().mockResolvedValue(undefined);
  updateMocks.getRetryVersions.mockReset().mockImplementation(async (_libraryId: string, ids: string[]) =>
    Object.fromEntries(ids.map(id => [id, '0123456789abcdef0123456789abcdef'])));
  updateMocks.saveSetlist.mockReset().mockImplementation(async (changed: WorkspaceSnapshot['setlists'][number]) => {
    fixture = { ...fixture, setlists: fixture.setlists.map(list => list.id === changed.id ? structuredClone(changed) : list) };
  });
  updateMocks.applyHistory.mockReset().mockImplementation(async (entry: WorkspaceHistoryEntry, direction: 'undo' | 'redo') => {
    fixture = { ...fixture, ...applyWorkspaceHistory(fixture, entry, direction) };
    return entry;
  });
  const song = { id: 'update-song', updatedAt: 1, title: '更新前草稿', originalKey: 'C' as const, currentKey: 'C' as const,
    timeSignature: '4/4', sections: [{ id: 'verse', title: 'Verse', bars: [{ id: 'first', chords: ['C'] }] }] };
  fixture = { songs: [song], setlists: [{ id: 'set', name: '測試歌單', displayMode: 'chord-movable-key', createdAt: 1, updatedAt: 1,
    songs: [{ id: 'entry', setlistId: 'set', songId: song.id, order: 0, sectionOrder: ['verse'], songData: song }] }], projects: [], joinedSetlists: [], joinedProjects: [], lastSavedAt: 1 };
  localStorage.setItem('chordmaster.selected-setlist-id.v1', 'set');
});
afterEach(async () => {
  cleanup();
  // Let queued writes finish against this test's database before replacing it.
  if (window.indexedDB instanceof IDBFactory) await readTeamDraft(userId, teamLibraryId);
  vi.stubGlobal('indexedDB', originalIndexedDB);
  localStorage.clear();
});

const renderApp = () => render(<MemoryRouter><ToastProvider><App /></ToastProvider></MemoryRouter>);

async function editChord() {
  await screen.findAllByRole('heading', { name: /^(?:1\. )?更新前草稿$/ });
  await waitFor(() => expect(document.querySelector('[data-preview-slot-index="0"]')).not.toBeNull());
  fireEvent.click(document.querySelector('[data-preview-slot-index="0"]')!);
  fireEvent.change(await screen.findByRole('textbox', { name: '和弦直接輸入' }), { target: { value: 'Em7' } });
}

async function start(mode: string) {
  localStorage.setItem('chordmaster.workspace-mode.v1', mode);
  renderApp();
  await editChord();
}

async function startTeam(mode: 'songs' | 'setlists' = 'songs', role: 'owner' | 'admin' = 'owner') {
  updateMocks.auth = 'authenticated';
  vi.stubGlobal('indexedDB', new IDBFactory());
  const personal = { id: 'update-personal', name: '個人區', kind: 'personal', role: 'owner', ownerUserId: userId, createdAt: '', updatedAt: '' };
  updateMocks.listLibraries.mockResolvedValue([personal, { ...personal, id: teamLibraryId, name: '更新測試團隊', kind: 'team', role, ownerUserId: role === 'owner' ? userId : 'team-owner' }]);
  updateMocks.loadLibraryWorkspace.mockImplementation(async () => structuredClone({ ...fixture, setlists: mode === 'setlists' ? fixture.setlists : [] }));
  saveActiveLibraryPreference(userId, teamLibraryId);
  localStorage.setItem('chordmaster.workspace-mode.v1', mode);
  if (mode === 'setlists') saveNavigationLocation(getNavigationStorageKey(userId, teamLibraryId), {
    version: 1, workspaceMode: 'setlists', filter: { kind: 'all' }, parentFilter: { kind: 'all' },
    view: 'detail', setlistId: 'set', songId: 'entry',
  });
  const view = renderApp();
  if (mode === 'setlists') {
    await screen.findByRole('textbox', { name: '歌單名稱' }, { timeout: 5000 });
    await waitFor(() => expect(teamSaveStatus()).toHaveTextContent('本機草稿無待存修改'), { timeout: 5000 });
  } else {
    await screen.findByRole('button', { name: '開啟歌曲：更新前草稿' }, { timeout: 5000 });
  }
  await waitFor(() => expect(screen.getByRole('button', { name: '顯示工作區選項' })).toHaveAttribute('title', expect.stringContaining('更新測試團隊')), { timeout: 5000 });
  return view;
}
it.each(['songs', 'setlists'])('persists the active %s draft before allowing a reload', async mode => {
  await start(mode);
  fireEvent.click(screen.getByRole('button', { name: '立即更新' }));
  await waitFor(() => expect(updateMocks.reloaded).toHaveBeenCalledOnce());
  const calls = updateMocks.persisted.mock.calls as unknown as [WorkspaceSnapshot['songs'], WorkspaceSnapshot['setlists']][];
  const saved = calls.at(-1)!;
  expect(mode === 'songs' ? saved[0][0].sections[0].bars[0].chords : saved[1][0].songs[0].songData?.sections[0].bars[0].chords).toContain('Em7');
  expect(fixture.songs[0].sections[0].bars[0].chords).toEqual(['C']);
}, 15000);
it('keeps the page and edited score when saving fails', async () => {
  await start('songs'); updateMocks.persisted.mockRejectedValue(new Error('disk full'));
  fireEvent.click(screen.getByRole('button', { name: '立即更新' }));
  await waitFor(() => expect(within(screen.getByRole('complementary', { name: '版本更新' })).getByRole('alert')).toHaveTextContent('disk full'));
  expect(updateMocks.reloaded).not.toHaveBeenCalled();
  expect(document.querySelector('[data-preview-clipboard-bar="first"]')).toHaveTextContent('Em7');
  expect(document.querySelector('[data-app-root]')).not.toHaveAttribute('inert');
}, 15000);

it('reopens an unsynced team update as a recoverable draft and waits for an explicit cloud save', async () => {
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  try {
    const firstPage = await startTeam();
    await editChord();
    act(() => {
      online.mockReturnValue(false);
      window.dispatchEvent(new Event('offline'));
    });
    act(() => {
      online.mockReturnValue(true);
      window.dispatchEvent(new Event('online'));
    });
    await act(async () => { await readTeamDraft(userId, teamLibraryId); });
    const update = screen.getByRole('button', { name: '立即更新' });
    await waitFor(() => expect(update).toBeEnabled());
    expect(within(screen.getByRole('complementary', { name: '版本更新' }))
      .getByText('先將團隊修改保留為本機草稿，更新後可恢復並儲存。')).toBeInTheDocument();
    fireEvent.click(update);
    await waitFor(() => expect(updateMocks.reloaded).toHaveBeenCalledOnce(), { timeout: 5000 });

    const draft = await readTeamDraft(userId, teamLibraryId);
    expect(draft?.workspace.songs[0].sections[0].bars[0].chords).toEqual(['Em7', '', '', '']);
    expect(draft?.baseline.songs[0].sections[0].bars[0].chords).toEqual(['C']);
    expect(await readTeamDraft(userId, 'update-personal')).toBeNull();
    expect(updateMocks.saveSong).not.toHaveBeenCalled();

    firstPage.unmount();
    renderApp();
    const recovery = await screen.findByRole('dialog', { name: '找到尚未同步的團隊草稿' });
    fireEvent.click(within(recovery).getByRole('button', { name: '恢復草稿' }));
    await waitFor(() => expect(document.querySelector('[data-preview-clipboard-bar="first"]')).toHaveTextContent('Em7'));
    expect(await readTeamDraft(userId, teamLibraryId)).not.toBeNull();
    expect(updateMocks.saveSong).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    await waitFor(() => expect(updateMocks.saveSong).toHaveBeenCalledOnce());
    const savedSong = updateMocks.saveSong.mock.lastCall?.[0] as WorkspaceSnapshot['songs'][number];
    expect(savedSong.sections[0].bars[0].chords).toEqual(['Em7', '', '', '']);
    await waitFor(async () => expect(await readTeamDraft(userId, teamLibraryId)).toBeNull());
  } finally {
    online.mockRestore();
  }
}, 15000);

it('holds an update open when the edited team draft cannot be saved on this device', async () => {
  await startTeam();
  await editChord();
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
    throw new DOMException('Disk full', 'QuotaExceededError');
  });
  fireEvent.click(screen.getByRole('button', { name: '立即更新' }));
  const notice = screen.getByRole('complementary', { name: '版本更新' });
  expect(await within(notice).findByRole('alert')).toHaveTextContent(/本機草稿/);
  expect(updateMocks.reloaded).not.toHaveBeenCalled();
  expect(updateMocks.saveSong).not.toHaveBeenCalled();
  expect(await readTeamDraft(userId, teamLibraryId)).toBeNull();
  expect(document.querySelector('[data-preview-clipboard-bar="first"]')).toHaveTextContent('Em7');
  expect(document.querySelector('[data-app-root]')).not.toHaveAttribute('inert');
}, 15000);

it('keeps a dirty team setlist score on its own draft during an online update', async () => {
  await startTeam('setlists');
  await editChord();
  fireEvent.click(screen.getByRole('button', { name: '立即更新' }));
  await waitFor(() => expect(updateMocks.reloaded).toHaveBeenCalledOnce());
  const draft = await readTeamDraft(userId, teamLibraryId);
  expect(draft?.workspace.setlists[0].songs[0].songData?.sections[0].bars[0].chords).toContain('Em7');
  expect(draft?.baseline.setlists[0].songs[0].songData?.sections[0].bars[0].chords).toEqual(['C']);
  expect(draft?.workspace.songs).toEqual([]);
  expect(updateMocks.saveSong).not.toHaveBeenCalled();
  expect(updateMocks.saveSetlist).not.toHaveBeenCalled();
}, 15000);

it('updates a clean connected team workspace without creating a draft', async () => {
  await startTeam();
  fireEvent.click(screen.getByRole('button', { name: '立即更新' }));
  await waitFor(() => expect(updateMocks.reloaded).toHaveBeenCalledOnce());
  expect(await readTeamDraft(userId, teamLibraryId)).toBeNull();
  expect(updateMocks.saveSong).not.toHaveBeenCalled();
}, 15000);

it('checkpoints the team draft when an autosave already in progress fails', async () => {
  let rejectSave!: (error: Error) => void;
  updateMocks.saveSong.mockImplementationOnce(() => new Promise<void>((_resolve, reject) => {
    rejectSave = reject;
  }));
  await startTeam();
  await editChord();
  fireEvent.click(screen.getByRole('button', { name: '完成' }));
  await waitFor(() => expect(updateMocks.saveSong).toHaveBeenCalledOnce(), { timeout: 5000 });

  const update = screen.getByRole('button', { name: '立即更新' });
  expect(update).toBeEnabled();
  fireEvent.click(update);
  await act(async () => {
    await new Promise<void>(resolve => {
      window.requestAnimationFrame(() => { window.requestAnimationFrame(() => resolve()); });
    });
  });
  expect(updateMocks.apply).toHaveBeenCalledOnce();
  expect(updateMocks.reloaded).not.toHaveBeenCalled();
  await act(async () => rejectSave(new Error('Failed to fetch')));
  await waitFor(() => expect(updateMocks.reloaded).toHaveBeenCalledOnce());
  expect(updateMocks.saveSong).toHaveBeenCalledOnce();
  const draft = await readTeamDraft(userId, teamLibraryId);
  expect(draft?.workspace.songs[0].sections[0].bars[0].chords).toEqual(['Em7', '', '', '']);
}, 15000);

it.each(['loading', 'offline'])('can apply an installed web update while authentication is %s', async status => {
  updateMocks.auth = status;
  render(<MemoryRouter><ToastProvider><App /></ToastProvider></MemoryRouter>);
  const update = await screen.findByRole('button', { name: '立即更新' });
  expect(document.querySelector('.app-loading')).toBeInTheDocument();
  expect(document.querySelector('[data-app-root]')).toHaveAttribute('inert');
  update.focus();
  expect(update).toHaveFocus();
  fireEvent.click(update);
  await waitFor(() => expect(updateMocks.reloaded).toHaveBeenCalledOnce());
  expect(updateMocks.persisted).not.toHaveBeenCalled();
});

it('shows a committed local team draft and the cloud refusal separately, then clears the failure after retry', async () => {
  updateMocks.saveSetlist.mockRejectedValueOnce({ code: '42501', message: 'raw server detail about a record' });
  await startTeam('setlists');
  const name = screen.getByRole('textbox', { name: '歌單名稱' });
  fireEvent.change(name, { target: { value: '主日歌單測試' } });
  const status = () => document.querySelector('[data-team-save-status]')!;
  await waitFor(() => expect(status()).toHaveTextContent('本機草稿已備份'));
  await waitFor(() => expect(status()).toHaveTextContent('雲端同步同步失敗'), { timeout: 5000 });
  expect(status()).toHaveTextContent('42501');
  expect(status()).not.toHaveTextContent('raw server detail');
  expect((await readTeamDraft(userId, teamLibraryId))?.workspace.setlists[0].name).toBe('主日歌單測試');
  expect(screen.getByRole('status', { name: '連線狀態: Online' })).toBeInTheDocument();
  fireEvent.click(within(status() as HTMLElement).getByRole('button', { name: '重試同步' }));
  await waitFor(() => expect(status()).toHaveTextContent('雲端同步已同步'));
  expect(status()).toHaveTextContent('本機草稿無待存修改');
  expect(status()).not.toHaveTextContent('42501');
  expect(await readTeamDraft(userId, teamLibraryId)).toBeNull();
}, 15000);

const teamSaveStatus = () => document.querySelector('[data-team-save-status]') as HTMLElement;
const changeSetlistName = (value: string) => fireEvent.change(screen.getByRole('textbox', { name: '歌單名稱' }), { target: { value } });

it('backs up an ordinary setlist edit before cloud autosave acknowledges it', async () => {
  let confirmSave!: () => void;
  updateMocks.saveSetlist.mockImplementationOnce(() => new Promise<void>(resolve => { confirmSave = resolve; }));
  await startTeam('setlists');
  changeSetlistName('一般儲存');
  await waitFor(() => expect(updateMocks.saveSetlist).toHaveBeenCalledOnce(), { timeout: 5000 });
  expect((await readTeamDraft(userId, teamLibraryId))?.workspace.setlists[0].name).toBe('一般儲存');
  expect(teamSaveStatus()).toHaveTextContent('本機草稿已備份');
  expect(teamSaveStatus()).not.toHaveTextContent('雲端同步已同步');
  await act(async () => confirmSave());
  await waitFor(() => expect(teamSaveStatus()).toHaveTextContent('雲端同步已同步'));
  expect(await readTeamDraft(userId, teamLibraryId)).toBeNull();
  expect(updateMocks.saveSong).not.toHaveBeenCalled();
}, 15000);

it.each(['online event', 'backoff timer'])('resumes a failed team autosave without another edit or manual save (%s)', async trigger => {
  updateMocks.saveSetlist.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  await startTeam('setlists', 'admin');
  const row = document.querySelector<HTMLElement>('[data-setlist-song-id="entry"]')!;
  fireEvent.click(within(row).getByRole('button', { name: 'Key C' }));
  fireEvent.click(await screen.findByRole('button', { name: 'G' }));
  await waitFor(() => expect(updateMocks.saveSetlist).toHaveBeenCalledOnce(), { timeout: 5000 });
  await waitFor(async () => expect(await readTeamDraft(userId, teamLibraryId)).toMatchObject({
    retryOnReconnect: true, workspace: { setlists: [{ songs: [{ overrideKey: 'G' }] }] },
  }));
  if (trigger === 'online event') act(() => { window.dispatchEvent(new Event('online')); });
  await waitFor(() => expect(teamSaveStatus()).toHaveTextContent('雲端同步已同步'), { timeout: 10000 });
  expect(updateMocks.getRetryVersions).toHaveBeenCalledWith(teamLibraryId, ['set']);
  expect(updateMocks.saveSetlist).toHaveBeenCalledTimes(2);
  expect(updateMocks.saveSetlist.mock.lastCall).toMatchObject([
    { id: 'set', songs: [{ overrideKey: 'G' }] },
    { id: 'set', name: '測試歌單' },
    { retryVersion: '0123456789abcdef0123456789abcdef', teamRole: 'admin', beforeWrite: expect.any(Function) },
  ]);
  expect(fixture.setlists[0].songs[0].overrideKey).toBe('G');
  expect(fixture.songs[0].currentKey).toBe('C');
  expect(await readTeamDraft(userId, teamLibraryId)).toBeNull();
}, 20000);

it.each(['40001','42501'])('keeps a refused team edit on device without replaying it on reconnect (%s)', async code => {
  updateMocks.saveSetlist.mockRejectedValue({ code });
  await startTeam('setlists');
  changeSetlistName('保留在本機');
  await waitFor(() => expect(teamSaveStatus()).toHaveTextContent(code), { timeout: 5000 });
  await act(async () => {
    window.dispatchEvent(new Event('online'));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect((await readTeamDraft(userId, teamLibraryId))?.workspace.setlists[0].name).toBe('保留在本機');
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 2000)); });
  expect(updateMocks.saveSetlist).toHaveBeenCalledOnce();
  expect(updateMocks.applyHistory).not.toHaveBeenCalled();
  expect(fixture.setlists[0].name).toBe('測試歌單');
  expect(teamSaveStatus()).not.toHaveTextContent('雲端同步已同步');
}, 15000);

it('recognizes an already-committed edit after a lost reply and a page reload', async () => {
  const firstPage = await startTeam('setlists');
  updateMocks.saveSetlist.mockImplementationOnce(async (setlist: WorkspaceSnapshot['setlists'][number]) => {
    fixture = { ...fixture, setlists: [structuredClone(setlist)] };
    throw new TypeError('Failed to fetch');
  });
  changeSetlistName('伺服器已收到');
  await waitFor(() => expect(updateMocks.saveSetlist).toHaveBeenCalledOnce(), { timeout: 5000 });
  await waitFor(async () => expect(await readTeamDraft(userId, teamLibraryId)).toMatchObject({
    retryOnReconnect: true, workspace: { setlists: [{ name: '伺服器已收到' }] },
  }));
  firstPage.unmount();
  renderApp();
  await screen.findByRole('textbox', { name: '歌單名稱' }, { timeout: 5000 });
  await waitFor(async () => expect(await readTeamDraft(userId, teamLibraryId)).toBeNull(), { timeout: 10000 });
  await waitFor(() => expect(teamSaveStatus()).toHaveTextContent('雲端同步已同步'));
  expect(screen.queryByRole('dialog', { name: '找到尚未同步的團隊草稿' })).toBeNull();
  expect(updateMocks.applyHistory).not.toHaveBeenCalled();
  expect(updateMocks.saveSetlist).toHaveBeenCalledOnce();
}, 20000);

it('retains the local draft and a conflicting cloud edit made after a lost response', async () => {
  await startTeam('setlists');
  updateMocks.saveSetlist.mockImplementationOnce(async () => {
    fixture = { ...fixture, setlists: [{ ...fixture.setlists[0], name: '另一位成員的名稱', updatedAt: Date.now() }] };
    throw new TypeError('Failed to fetch');
  });
  changeSetlistName('我想保留的名稱');
  await waitFor(() => expect(updateMocks.saveSetlist).toHaveBeenCalledOnce(), { timeout: 5000 });
  const initialReads = updateMocks.loadLibraryWorkspace.mock.calls.length;
  await act(async () => { window.dispatchEvent(new Event('online')); });
  await waitFor(() => expect(updateMocks.loadLibraryWorkspace.mock.calls.length).toBeGreaterThan(initialReads), { timeout: 10000 });
  expect(updateMocks.applyHistory).not.toHaveBeenCalled();
  expect(updateMocks.saveSetlist).toHaveBeenCalledOnce();
  expect(fixture.setlists[0].name).toBe('另一位成員的名稱');
  expect((await readTeamDraft(userId, teamLibraryId))?.workspace.setlists[0].name).toBe('我想保留的名稱');
  expect(teamSaveStatus()).not.toHaveTextContent('雲端同步已同步');
}, 20000);

it('keeps the newest on-device edit when an older in-flight save loses its response', async () => {
  await startTeam('setlists');
  let rejectFirst!: (error: Error) => void;
  const committedNames: string[] = [];
  updateMocks.saveSetlist
    .mockImplementation(async (setlist: WorkspaceSnapshot['setlists'][number]) => {
      fixture = { ...fixture, setlists: [structuredClone(setlist)] };
      committedNames.push(setlist.name);
    })
    .mockImplementationOnce(() => new Promise<void>((_resolve, reject) => { rejectFirst = reject; }));
  updateMocks.applyHistory.mockImplementation(async (entry: WorkspaceHistoryEntry, direction: 'undo' | 'redo') => {
    fixture = { ...fixture, ...applyWorkspaceHistory(fixture, entry, direction) };
    committedNames.push(fixture.setlists[0].name);
    return entry;
  });

  changeSetlistName('第一個名稱');
  await waitFor(() => expect(updateMocks.saveSetlist).toHaveBeenCalledOnce(), { timeout: 5000 });
  changeSetlistName('最後一個名稱');
  await waitFor(async () => expect((await readTeamDraft(userId, teamLibraryId))?.workspace.setlists[0].name).toBe('最後一個名稱'));
  await act(async () => rejectFirst(new TypeError('Failed to fetch')));
  await act(async () => { window.dispatchEvent(new Event('online')); });
  await waitFor(() => expect(teamSaveStatus()).toHaveTextContent('雲端同步已同步'), { timeout: 10000 });
  expect(committedNames).toEqual(['最後一個名稱']);
  expect((screen.getByRole('textbox', { name: '歌單名稱' }) as HTMLInputElement).value).toBe('最後一個名稱');
  expect(await readTeamDraft(userId, teamLibraryId)).toBeNull();
}, 20000);

it('stops automatic retries if the checked cloud save detects a newer revision', async () => {
  await startTeam('setlists');
  updateMocks.saveSetlist
    .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    .mockRejectedValueOnce({ code: '40001' });
  changeSetlistName('修改後的歌單');
  await waitFor(() => expect(updateMocks.saveSetlist).toHaveBeenCalledTimes(2), { timeout: 10000 });
  expect(updateMocks.saveSetlist.mock.lastCall?.[2]).toMatchObject({ retryVersion: expect.any(String) });
  await waitFor(() => expect(teamSaveStatus()).toHaveTextContent('40001'));
  await act(async () => {
    window.dispatchEvent(new Event('online'));
    await new Promise(resolve => setTimeout(resolve, 2000));
  });
  expect(updateMocks.saveSetlist).toHaveBeenCalledTimes(2);
  expect((await readTeamDraft(userId, teamLibraryId))?.workspace.setlists[0].name).toBe('修改後的歌單');
  expect(fixture.setlists[0].name).toBe('測試歌單');
}, 20000);
