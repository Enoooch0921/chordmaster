import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { ToastProvider } from './components/Toast';
import { getNavigationStorageKey, loadNavigationLocation, saveNavigationLocation } from './lib/setlistNavigationMemory';
import type { JoinedWorkspace } from './lib/joinedWorkspaceRefresh';
import type { AppNotification, LibraryRole, WorkspaceSnapshot } from './types';

const state = vi.hoisted(() => ({ kind: 'personal', role: 'owner' as LibraryRole,
  notices: [] as AppNotification[], teamRole: null as LibraryRole | null, adminLibrary: vi.fn(), sharedManager: vi.fn(), workspaceRead: vi.fn(), active: vi.fn(),
  revoke:vi.fn(), leaveSetlist: vi.fn(), leaveProject: vi.fn(),
  joinedRefreshPaused: false, loadJoined: vi.fn(),
  onSharedUpdate: null as ((workspace: JoinedWorkspace) => void) | null,
  reorder: vi.fn(), setRole: vi.fn(), setKey: vi.fn(), saveSettings: vi.fn(), create: vi.fn(), saveSong: vi.fn(), saveSetlist: vi.fn(), saveProject: vi.fn(), projectStatus:vi.fn(), status: vi.fn() }));
let fixture: WorkspaceSnapshot;
let teamFixture: WorkspaceSnapshot;
vi.mock('./lib/auth', () => ({ useSupabaseAuth: () => ({ user: { id: 'user', email: 'test@example.invalid', name: 'Test' },
  session: { access_token: 'test' }, status: 'authenticated', isConfigured: true, signInWithGoogle: vi.fn(), signOut: vi.fn() }) }));
vi.mock('./lib/workspace', async original => ({ ...await original<typeof import('./lib/workspace')>(), loadPersistentWorkspaceSnapshot: async () => fixture }));
vi.mock('./lib/repository', () => ({ createCloudRepository: () => ({
  listLibraries: async () => [{ id: 'library', name: '測試工作區', kind: state.kind, role: state.role, ownerUserId: 'user', createdAt: '', updatedAt: '' },
    ...(state.teamRole ? [{ id: 'team', kind: 'team', role: state.teamRole, name: '練習團隊', ownerUserId: 'someone-else', createdAt:'', updatedAt:'' }] : [])],
  setActiveLibrary: state.active, loadLibraryWorkspace: state.workspaceRead, getAdminResourceLibrary: state.adminLibrary, getSharedManagerScope: state.sharedManager,
  createShareLink: state.create, saveSong: state.saveSong, saveSetlist: state.saveSetlist, saveProject: state.saveProject,
  loadJoinedWorkspace: state.loadJoined, applyWorkspaceHistory: state.reorder,
  revokeSetlistSharing:state.revoke, leaveSharedSetlist: state.leaveSetlist, leaveSharedProject: state.leaveProject,
  setSetlistMemberRole: state.setRole, setProjectSetlistSongKey: state.setKey,
  saveSharedSetlistSongSettings: state.saveSettings,
  getSetlistShareStatus: state.status, getProjectShareStatus: state.projectStatus,
  getSetlistEditorAssignments: async () => ({ members: [], assignments: [] }),
  getNotifications: async () => state.notices, markNotificationsRead: vi.fn(), getShareContacts: async () => [], getPendingTeamInvites: async () => [], subscribeToLibraryChanges: () => () => {}
}) }));
vi.mock('./hooks/useLibraryWorkspaceRefresh', () => ({ useLibraryWorkspaceRefresh: () => false }));
vi.mock('./hooks/useJoinedWorkspaceRefresh', () => ({
  useJoinedWorkspaceRefresh: ({ onUpdate, paused }: { onUpdate: (workspace: JoinedWorkspace) => void; paused: boolean }) => {
    state.onSharedUpdate = onUpdate;
    state.joinedRefreshPaused = paused;
    return false;
  }
}));
vi.mock('./hooks/useSongEditingPresence', () => ({ useSongEditingPresence: () => ({ editors: [], failed: false }) }));
vi.mock('./hooks/useTeamWorkspaceDraft', () => ({ useTeamWorkspaceDraft: () => ({ ready: true, pending: null, error: null, dismiss: vi.fn(), restored: vi.fn() }) }));
vi.mock('./components/useAnchoredPortalPanel', () => ({ useAnchoredPortalPanel: () => ({
  panelStyle: { position: 'fixed', top: 0, left: 0 }, placement: 'bottom', isPositioned: true, transformOrigin: 'top right'
}) }));
const navigationKey = () => getNavigationStorageKey('user', 'library');
const mount = () => render(<MemoryRouter><ToastProvider><App /></ToastProvider></MemoryRouter>);
beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  window.matchMedia = vi.fn().mockImplementation(() => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  HTMLElement.prototype.scrollIntoView = vi.fn(); HTMLElement.prototype.scrollTo = vi.fn();
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
});
beforeEach(() => {
  localStorage.clear(); vi.clearAllMocks(); state.kind = 'personal'; state.role = 'owner';
  state.notices = []; state.teamRole = null;
  state.adminLibrary.mockResolvedValue(null);
  state.sharedManager.mockResolvedValue(null);
  state.workspaceRead.mockImplementation(async (id: string) => id === 'team' ? teamFixture : fixture);
  state.loadJoined.mockImplementation(async () => fixture);
  state.leaveSetlist.mockResolvedValue(undefined); state.leaveProject.mockResolvedValue(undefined);
  state.create.mockResolvedValue('target-token'); state.saveSong.mockResolvedValue(undefined);
  state.saveSetlist.mockResolvedValue(undefined); state.saveProject.mockResolvedValue(undefined);
  state.projectStatus.mockResolvedValue({ activeToken:null, activeCreatedAt:null, participantCount:0, participants:[] });
  state.status.mockImplementation(async (id: string) => ({ activeToken: id === 'first' ? 'first-token' : null,
    activeCreatedAt: null, participantCount: 0, participants: [] }));
  const song = { id: 'song', title: '測試歌曲', originalKey: 'C' as const, currentKey: 'C' as const,
    timeSignature: '4/4', updatedAt: 1, sections: [{ id: 'verse', title: 'Verse', bars: [{ id: 'bar', chords: ['C'] }] }] };
  fixture = { songs: [song], projects: [{ id: 'project', name: '測試專案', createdAt: 1, updatedAt: 1 }],
    setlists: ['first', 'second'].map((id, i) => ({ id, name: `歌單${i + 1}`, displayMode: 'chord-movable-key',
      createdAt: 1, updatedAt: 1, songs: [{ id: `${id}-entry`, setlistId: id, songId: 'song', songData: song, order: 0, sectionOrder: ['verse'] }] })),
    joinedSetlists: [], joinedProjects: [], lastSavedAt: 1 };
  localStorage.setItem('chordmaster.active-library.user.v1', 'library');
  saveNavigationLocation(navigationKey(), { version: 1, workspaceMode: 'setlists', filter: { kind: 'all' },
    parentFilter: { kind: 'all' }, view: 'list', setlistId: 'first', songId: 'first-entry' });
});
afterEach(() => { localStorage.clear(); window.history.replaceState({}, '', '/'); });

it.each(['personal', 'team'])('shares a different setlist from the %s list without changing selection or reusing the selected link', async kind => {
  state.kind = kind; mount();
  await waitFor(() => expect(state.status).toHaveBeenCalledWith('first'));
  fireEvent.click(await screen.findByRole('button', { name: '歌單2的歌單操作' }));
  fireEvent.click(screen.getByRole('menuitem', { name: '分享／邀請' }));
  expect(await screen.findByRole('textbox', { name: '分享連結' })).toHaveValue(`${window.location.origin}/share/target-token`);
  expect(state.create).toHaveBeenCalledWith('setlist', 'second');
  expect(loadNavigationLocation(navigationKey())).toMatchObject({ view: 'list', setlistId: 'first', songId: 'first-entry' });
  expect(screen.queryByRole('textbox', { name: '歌單名稱' })).toBeNull();
  if (kind === 'personal') expect(state.saveSetlist).toHaveBeenCalledWith(expect.objectContaining({ id: 'second' }));
  expect(state.status).not.toHaveBeenCalledWith('second');
});

it('shows the member count only after the owner enables sharing on an empty setlist', async () => {
  let activeToken: string | null = null;
  state.status.mockImplementation(async () => ({ activeToken, activeCreatedAt: null, participantCount: 0, participants: [] }));
  state.create.mockImplementationOnce(async () => { activeToken = 'new-token'; return activeToken; });
  saveNavigationLocation(navigationKey(), { ...loadNavigationLocation(navigationKey())!, view: 'detail' });
  mount();
  await waitFor(() => expect(state.status).toHaveBeenCalledWith('first'));
  expect(screen.queryByRole('button', { name: /^成員與權限/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '歌單操作' }));
  fireEvent.click(screen.getByRole('menuitem', { name: '分享歌單' }));
  await waitFor(() => expect(state.create).toHaveBeenCalledWith('setlist', 'first'));
  expect(await screen.findByRole('textbox', { name: '分享連結' })).toHaveValue(`${window.location.origin}/share/new-token`);
  await waitFor(() => expect(document.querySelector('[data-members-trigger="setlist"]')).toHaveTextContent('成員0'));
});

it('opens the existing selected-setlist invitation directly and reuses its own link', async () => {
  const location = loadNavigationLocation(navigationKey())!;
  saveNavigationLocation(navigationKey(), { ...location, view: 'detail' }); mount();
  await waitFor(() => expect(state.status).toHaveBeenCalledWith('first'));
  const members = await screen.findByRole('button', { name: /^成員與權限/ });
  expect(members).toHaveTextContent('成員0');
  expect(screen.queryByRole('heading', { name: /^成員與權限/ })).toBeNull();
  fireEvent.click(members);
  await screen.findByText(/尚無共享成員/);
  fireEvent.click(await screen.findByRole('button', { name: '邀請' }));
  expect(await screen.findByRole('textbox', { name: '分享連結' })).toHaveValue(`${window.location.origin}/share/first-token`);
  expect(state.create).not.toHaveBeenCalled();
});

it('shares a project directly from the list and keeps its management invitation', async () => {
  mount();
  fireEvent.click(await screen.findByRole('button', { name: '專案操作：測試專案' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: '分享／邀請' }));
  expect(await screen.findByRole('textbox', { name: '分享連結' })).toHaveValue(`${window.location.origin}/share/target-token`);
  expect(state.create).toHaveBeenCalledWith('project', 'project');
  expect(loadNavigationLocation(navigationKey())?.view).toBe('list');
  fireEvent.click(screen.getByRole('button', { name: '關閉分享' }));
  fireEvent.click(screen.getByRole('button', { name: '專案操作：測試專案' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: '專案管理' }));
  expect(await screen.findByRole('button', { name: '邀請' })).toBeEnabled();
});

it('keeps the first invitation available in an unshared project folder', async () => {
  saveNavigationLocation(navigationKey(), { ...loadNavigationLocation(navigationKey())!,
    filter: { kind: 'owned-project', projectId: 'project' }, view: 'list' });
  mount();
  const actions = await screen.findByRole('button', { name: '專案操作' });
  expect(screen.queryByRole('button', { name: /^成員與權限/ })).toBeNull();
  fireEvent.click(actions);
  fireEvent.click(await screen.findByRole('menuitem', { name: '分享／邀請' }));
  expect(await screen.findByRole('textbox', { name: '分享連結' })).toHaveValue(`${window.location.origin}/share/target-token`);
  expect(state.create).toHaveBeenCalledWith('project', 'project');
});

it('keeps sharing actions unavailable for a team viewer', async () => {
  state.kind = 'team'; state.role = 'viewer'; mount();
  await screen.findByRole('button', { name: '專案操作：測試專案' });
  expect(screen.queryByRole('button', { name: '歌單2的歌單操作' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '專案操作：測試專案' }));
  await screen.findByRole('menuitem', { name: '專案管理' });
  expect(screen.queryByRole('menuitem', { name: '分享／邀請' })).toBeNull();
  expect(state.create).not.toHaveBeenCalled();
});

it('changes a direct member’s role from a standalone setlist and restores the saved value on failure', async () => {
  const member = { userId: 'guest', name: '小安', email: 'guest@example.invalid', role: 'viewer', joinedAt: '' };
  state.status.mockImplementation(async () => ({ activeToken: null, participantCount: 1, participants: [{ ...member }] }));
  state.setRole.mockImplementation(async (_id, _user, role) => { member.role = role; });
  saveNavigationLocation(navigationKey(), { ...loadNavigationLocation(navigationKey())!, view: 'detail' });
  mount();
  const members = await screen.findByRole('button', { name: '成員與權限：小安' });
  expect(members).toHaveTextContent('成員1');
  expect(screen.queryByRole('combobox', { name: '小安的歌單分享權限' })).toBeNull();
  fireEvent.click(members);
  const select = await screen.findByRole('combobox', { name: '小安的歌單分享權限' });
  expect(within(select).getByRole('option', { name: '歌單管理員' })).toHaveValue('manager');
  expect(within(select).getByRole('option', { name: '歌單唯讀' })).toHaveValue('viewer');
  fireEvent.change(select, { target: { value: 'manager' } });
  await waitFor(() => expect(state.setRole).toHaveBeenCalledWith('first', 'guest', 'manager'));
  await waitFor(() => expect(select).toBeEnabled());
  expect(select).toHaveValue('manager');
  state.setRole.mockRejectedValueOnce(new Error('Offline'));
  fireEvent.change(select, { target: { value: 'viewer' } });
  await screen.findByText('更新成員權限失敗，請重試。');
  expect(select).toHaveValue('manager');
  fireEvent.click(screen.getByRole('button', { name: '歌單內容' }));
  await waitFor(() => expect(screen.queryByRole('combobox', { name: '小安的歌單分享權限' })).toBeNull());
  expect(await screen.findByRole('button', { name: '成員與權限：小安' })).toHaveFocus();
  expect(loadNavigationLocation(navigationKey())).toMatchObject({ view: 'detail', setlistId: 'first', songId: 'first-entry' });
});

it.each(['viewer', 'manager'] as const)('uses the direct %s role for the shared Key and order controls', async role => {
  const [list] = fixture.setlists;
  fixture = { ...fixture, setlists: [], projects: [], joinedSetlists: [{ ...list, isJoined: true, role }] };
  saveNavigationLocation(navigationKey(), { ...loadNavigationLocation(navigationKey())!, view: 'detail' });
  mount();
  const key = await screen.findByRole('button', { name: 'Key C' });
  if (role === 'manager') {
    expect(key).toBeEnabled();
    fireEvent.click(key);
    fireEvent.click(await screen.findByRole('button', { name: 'D' }));
    await waitFor(() => expect(state.setKey).toHaveBeenCalledWith('first-entry', 'D', 'C'));
    await screen.findByRole('button', { name: 'Key D' });
  } else expect(key).toBeDisabled();
  expect(Boolean(screen.queryByRole('combobox', { name: '歌曲設定' }))).toBe(role === 'manager');
  fireEvent.click(screen.getByRole('button', { name: '歌單操作' }));
  await screen.findByRole('menuitem', { name: '退出共享歌單' });
  expect(Boolean(screen.queryByRole('menuitem', { name: '調整歌曲順序' }))).toBe(role === 'manager');
  expect(screen.queryByRole('menuitem', { name: '刪除' })).toBeNull();
});

it('saves a joined manager’s song map and metadata through the shared entry only', async () => {
  const [list] = fixture.setlists;
  const source = fixture.songs[0];
  fixture = { ...fixture, setlists: [], projects: [], joinedSetlists: [{ ...list, isJoined: true, role: 'manager' }] };
  state.saveSettings.mockResolvedValueOnce({ ...source, setlistSongMap: [{ label: 'Verse', repeats: 2 }] });
  state.saveSettings.mockRejectedValueOnce(new Error('儲存失敗，請再試一次。'));
  state.saveSettings.mockResolvedValueOnce({ ...source, setlistSongMap: [{ label: 'Verse', repeats: 2 }], title: '本場歌名' });
  saveNavigationLocation(navigationKey(), { ...loadNavigationLocation(navigationKey())!, view: 'detail' });
  const { container } = mount();
  const settings = await screen.findByRole('combobox', { name: '歌曲設定' });
  expect(container.querySelector('[data-preview-edit-hit]')).toBeNull();
  fireEvent.change(settings, { target: { value: 'map' } });
  const map = await screen.findByRole('dialog', { name: '本場曲序' });
  fireEvent.click(within(map).getByRole('button', { name: '增加遍數' }));
  fireEvent.click(within(map).getByRole('button', { name: '儲存曲序' }));
  await waitFor(() => expect(state.saveSettings).toHaveBeenCalledWith('first', 'first-entry', { setlistSongMap: [{ label: 'Verse', repeats: 2 }] }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: '本場曲序' })).toBeNull());
  expect(await screen.findByRole('img', { name: 'Verse，共 2 遍' })).toBeInTheDocument();

  settings.focus();
  fireEvent.change(settings, { target: { value: 'info' } });
  const info = await screen.findByRole('dialog', { name: '歌曲資訊' });
  await waitFor(() => expect(within(info).getByRole('button', { name: '取消' })).toHaveFocus());
  const title = within(info).getByDisplayValue('測試歌曲');
  fireEvent.change(title, { target: { value: '本場歌名' } });
  fireEvent.click(within(info).getByRole('button', { name: '儲存歌曲資訊' }));
  expect(await within(info).findByRole('alert')).toHaveTextContent('儲存失敗，請再試一次。');
  expect(title).toHaveValue('本場歌名');
  fireEvent.click(within(info).getByRole('button', { name: '儲存歌曲資訊' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: '歌曲資訊' })).toBeNull());
  await waitFor(() => expect(settings).toHaveFocus());
  expect(state.saveSettings).toHaveBeenLastCalledWith('first', 'first-entry', { title: '本場歌名' });
  expect(await screen.findAllByText('本場歌名')).not.toHaveLength(0);
  expect(state.saveSong).not.toHaveBeenCalled();
  expect(state.saveSetlist).not.toHaveBeenCalled();
});


it('saves shared BPM from the song row and toolbar while retaining a failed edit for retry', async () => {
  const [list] = fixture.setlists;
  const source = fixture.songs[0];
  fixture = { ...fixture, setlists: [], projects: [], joinedSetlists: [{ ...list, isJoined: true, role: 'manager' }] };
  state.saveSettings.mockReset()
    .mockRejectedValueOnce(new Error('速度儲存失敗'))
    .mockResolvedValueOnce({ ...source, tempo: 108 })
    .mockResolvedValueOnce(source);
  saveNavigationLocation(navigationKey(), { ...loadNavigationLocation(navigationKey())!, view: 'detail' });
  mount();

  const row = await waitFor(() => {
    const element = document.querySelector<HTMLElement>('[data-setlist-song-id="first-entry"]');
    expect(element).toBeInTheDocument();
    return element!;
  });
  fireEvent.click(within(row).getByRole('button', { name: '速度 未設定 BPM' }));
  const panel = await screen.findByRole('dialog', { name: '調整速度' });
  const input = within(panel).getByRole('textbox', { name: '速度 BPM' });
  fireEvent.change(input, { target: { value: '108' } });
  fireEvent.click(within(panel).getByRole('button', { name: '套用' }));
  expect(await within(panel).findByRole('alert')).toHaveTextContent('速度儲存失敗');
  expect(input).toHaveValue('108');
  expect(input).toHaveFocus();
  fireEvent.click(within(panel).getByRole('button', { name: '套用' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: '調整速度' })).toBeNull());
  expect(state.saveSettings).toHaveBeenLastCalledWith('first', 'first-entry', { tempo: 108 }, null);

  const bpmControls = await screen.findAllByRole('button', { name: '速度 108 BPM' });
  expect(bpmControls).toHaveLength(2);
  expect(within(row).getByRole('button', { name: '速度 108 BPM' })).toHaveFocus();
  fireEvent.click(bpmControls.find(control => !row.contains(control))!);
  const toolbarPanel = await screen.findByRole('dialog', { name: '調整速度' });
  expect(within(toolbarPanel).queryByRole('button', { name: /還原歌曲庫速度|設為歌曲原始速度/ })).toBeNull();
  fireEvent.change(within(toolbarPanel).getByRole('textbox', { name: '速度 BPM' }), { target: { value: '' } });
  fireEvent.click(within(toolbarPanel).getByRole('button', { name: '套用' }));
  await waitFor(() => expect(state.saveSettings).toHaveBeenLastCalledWith('first', 'first-entry', { tempo: null }, 108));
  await within(row).findByRole('button', { name: '速度 未設定 BPM' });
  expect(state.saveSong).not.toHaveBeenCalled();
  expect(state.saveSetlist).not.toHaveBeenCalled();
});

it.each(['direct', 'project'] as const)('keeps an archived %s shared setlist readable without arrangement controls', async grant => {
  const archived = { ...fixture.setlists[0], archived: true };
  const project = fixture.projects[0];
  fixture = { ...fixture, setlists: [], projects: [],
    joinedSetlists: grant === 'direct' ? [{ ...archived, isJoined: true, role: 'manager' }] : [],
    joinedProjects: grant === 'project' ? [{ ...project, isJoined: true, role: 'manager', setlists: [{ ...archived, projectId: project.id }] }] : [],
  };
  const filter = grant === 'project' ? { kind: 'shared-project', projectId: project.id } as const : { kind: 'all' } as const;
  saveNavigationLocation(navigationKey(), { ...loadNavigationLocation(navigationKey())!, filter, parentFilter: filter, view: 'list' });
  const { container } = mount();
  fireEvent.click(await screen.findByRole('button', { name: /歌單1.*已歸檔/ }));
  expect(await screen.findByText('已歸檔，僅供檢視')).toBeInTheDocument();
  expect(container.querySelector('[data-setlist-preview-song-id="first-entry"] h1')).toHaveTextContent('測試歌曲');
  expect(screen.queryByRole('combobox', { name: '歌曲設定' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Key C' })).toBeDisabled();
  for (const bpm of screen.getAllByRole('button', { name: '速度 未設定 BPM' })) expect(bpm).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: '歌單操作' }));
  expect(screen.queryByRole('menuitem', { name: '調整歌曲順序' })).toBeNull();
});

it('reorders a directly joined setlist and undoes it without writing to the personal library', async () => {
  const [list] = fixture.setlists;
  const secondEntry = { ...list.songs[0], id: 'other-entry', order: 1 };
  fixture = { ...fixture, setlists: [], projects: [], joinedSetlists: [
    { ...list, songs: [...list.songs, secondEntry], role: 'manager', isJoined: true }
  ] };
  state.reorder.mockImplementation(async entry => {
    const current = fixture.joinedSetlists[0];
    fixture = { ...fixture, joinedSetlists: [{ ...current, songs: [...current.songs].reverse().map((song, order) => ({ ...song, order })) }] };
    return entry;
  });
  saveNavigationLocation(navigationKey(), { ...loadNavigationLocation(navigationKey())!, view: 'detail' });
  mount();
  const order = () => [...document.querySelectorAll('[data-setlist-song-id]')].map(el => el.getAttribute('data-setlist-song-id'));
  await waitFor(() => expect(order()).toEqual(['first-entry', 'other-entry']));
  const second = document.querySelector<HTMLElement>('[data-setlist-song-id="other-entry"]')!;
  const actions = within(second).getByRole('button', { name: /^歌曲操作/ });
  fireEvent.click(actions);
  const menu = await screen.findByRole('menu', { name: /^歌曲操作/ });
  const moveUp = within(menu).getByRole('menuitem', { name: '上移一首' });
  expect(within(menu).getAllByRole('menuitem')).toEqual([moveUp]);
  await waitFor(() => expect(moveUp).toHaveFocus());
  fireEvent.click(moveUp);
  await waitFor(() => expect(order()).toEqual(['other-entry', 'first-entry']));
  expect(actions).toHaveFocus();
  const undo = screen.getByRole('button', { name: '復原 (Cmd/Ctrl+Z)' });
  await waitFor(() => expect(undo).toBeEnabled());
  fireEvent.click(undo);
  await waitFor(() => expect(order()).toEqual(['first-entry', 'other-entry']));
  expect(state.reorder.mock.calls.map(call => call[1])).toEqual(['redo', 'undo']);
  expect(state.saveSetlist).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.getByRole('button', { name: '重做 (Shift+Cmd/Ctrl+Z)' })).toBeEnabled());
  act(() => state.onSharedUpdate?.({
    ...fixture, joinedSetlists: fixture.joinedSetlists.map(list => ({ ...list, role: 'viewer' }))
  }));
  const redo = screen.queryByRole('button', { name: '重做 (Shift+Cmd/Ctrl+Z)' });
  expect(!redo || (redo as HTMLButtonElement).disabled).toBe(true);
  fireEvent.keyDown(window, { key: 'z', ctrlKey: true, shiftKey: true });
  expect(state.reorder).toHaveBeenCalledTimes(2);
});


it('opens a failed count and retries from the setlist member page', async () => {
  state.status.mockRejectedValueOnce(new Error('offline'));
  saveNavigationLocation(navigationKey(), { ...loadNavigationLocation(navigationKey())!, view: 'detail' });
  mount();
  fireEvent.click(await screen.findByRole('button', { name: /成員載入失敗/ }));
  const detail = await screen.findByRole('region', { name: /^成員與權限/ });
  expect(within(detail).getByRole('alert')).toHaveTextContent('無法載入成員');
  fireEvent.click(screen.getByRole('button', { name: '重新整理成員' }));
  await screen.findByText(/尚無共享成員/);
});

const setUpOverlappingSharedGrants = () => {
  const [list, otherList] = fixture.setlists;
  const [project] = fixture.projects;
  fixture = { ...fixture, setlists: [otherList], projects: [],
    joinedSetlists: [{ ...list, isJoined: true, role: 'manager' }],
    joinedProjects: [{ ...project, isJoined: true, role: 'viewer', setlists: [{ ...list, projectId: project.id }] }]
  };
  saveNavigationLocation(navigationKey(), { ...loadNavigationLocation(navigationKey())!, view: 'detail' });
};

it.each(['setlist', 'project'] as const)('leaves only the %s grant and stays on the same song with the remaining grant', async type => {
  setUpOverlappingSharedGrants();
  mount();
  const actions = await screen.findByRole('button', { name: '歌單操作' });
  fireEvent.click(actions);
  const menu = await screen.findByRole('menu', { name: '歌單操作' });
  const leaveLabel = type === 'setlist' ? '退出共享歌單' : '退出共享專案';
  const remainingLabel = type === 'setlist' ? '退出共享專案' : '退出共享歌單';
  await waitFor(() => expect(within(menu).getByRole('menuitem', { name: remainingLabel })).toBeVisible());
  fireEvent.click(within(menu).getByRole('menuitem', { name: leaveLabel }));
  const confirm = await screen.findByRole('alertdialog', { name: type === 'setlist' ? '要退出這個共享歌單嗎？' : '要退出這個共享專案嗎？' });
  fireEvent.click(within(confirm).getByRole('button', { name: leaveLabel }));
  await waitFor(() => expect(type === 'setlist' ? state.leaveSetlist : state.leaveProject)
    .toHaveBeenCalledExactlyOnceWith(type === 'setlist' ? 'first' : 'project'));
  expect(type === 'setlist' ? state.leaveProject : state.leaveSetlist).not.toHaveBeenCalled();
  await waitFor(() => expect(loadNavigationLocation(navigationKey()))
    .toMatchObject({ view: 'detail', setlistId: 'first', songId: 'first-entry',
      filter: type === 'setlist' ? { kind: 'shared-project', projectId: 'project' } : { kind: 'all' } }));
  await waitFor(() => expect(confirm).not.toBeInTheDocument());
  fireEvent.click(await screen.findByRole('button', { name: '歌單操作', expanded: false }));
  await waitFor(() => {
    const updatedMenu = within(screen.getByRole('menu', { name: '歌單操作' }));
    expect(updatedMenu.getByRole('menuitem', { name: remainingLabel })).toBeVisible();
    expect(updatedMenu.queryByRole('menuitem', { name: leaveLabel })).toBeNull();
    expect(Boolean(updatedMenu.queryByRole('menuitem', { name: '調整歌曲順序' }))).toBe(type === 'project');
  });
});

it('returns to the list when a refresh removes all access to the currently open shared setlist', async () => {
  setUpOverlappingSharedGrants();
  mount();
  await screen.findByRole('heading', { name: '歌單1' });
  act(() => state.onSharedUpdate?.({ joinedSetlists: [], joinedProjects: [] }));
  await waitFor(() => expect(loadNavigationLocation(navigationKey()))
    .toMatchObject({ view: 'list', setlistId: null, songId: null, filter: { kind: 'all' } }));
  expect(screen.queryByRole('button', { name: '歌單操作' })).toBeNull();
  expect(screen.queryByRole('heading', { name: '歌單1' })).toBeNull();
  await screen.findByRole('button', { name: '歌單2的歌單操作' });
});

it('continues to check access with song information open and closes the editor after a downgrade', async () => {
  setUpOverlappingSharedGrants();
  mount();
  const settings = await screen.findByRole('combobox', { name: '歌曲設定' });
  fireEvent.change(settings, { target: { value: 'info' } });
  const info = await screen.findByRole('dialog', { name: '歌曲資訊' });
  fireEvent.change(within(info).getByDisplayValue('測試歌曲'), { target: { value: '尚未儲存' } });
  expect(state.joinedRefreshPaused).toBe(false);

  fixture = { ...fixture, joinedSetlists: fixture.joinedSetlists.map(list => ({ ...list, role: 'viewer' })) };
  act(() => state.onSharedUpdate?.(fixture));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: '歌曲資訊' })).toBeNull());
  expect(screen.queryByRole('combobox', { name: '歌曲設定' })).toBeNull();
  expect((await screen.findAllByRole('button', { name: 'Key C' })).every(button => (button as HTMLButtonElement).disabled)).toBe(true);
  expect(state.saveSettings).not.toHaveBeenCalled();
  expect(state.setKey).not.toHaveBeenCalled();
  expect(loadNavigationLocation(navigationKey())).toMatchObject({ view: 'detail', setlistId: 'first', songId: 'first-entry' });
});

it('refreshes access right away when an open BPM editor is denied before the next poll', async () => {
  setUpOverlappingSharedGrants();
  state.saveSettings.mockRejectedValueOnce({ code: '42501', message: 'Access denied' });
  mount();
  const row = await waitFor(() => {
    const element = document.querySelector<HTMLElement>('[data-setlist-song-id="first-entry"]');
    expect(element).toBeInTheDocument();
    return element!;
  });
  fireEvent.click(within(row).getByRole('button', { name: '速度 未設定 BPM' }));
  const panel = await screen.findByRole('dialog', { name: '調整速度' });
  fireEvent.change(within(panel).getByRole('textbox', { name: '速度 BPM' }), { target: { value: '108' } });
  fixture = { ...fixture, joinedSetlists: [], joinedProjects: [] };
  fireEvent.click(within(panel).getByRole('button', { name: '套用' }));
  await waitFor(() => expect(state.loadJoined).toHaveBeenCalled());
  expect(state.saveSettings).toHaveBeenCalledWith('first', 'first-entry', { tempo: 108 }, null);
  await waitFor(() => expect(loadNavigationLocation(navigationKey())).toMatchObject({ view: 'list', setlistId: null }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: '調整速度' })).toBeNull());
  expect(state.saveSetlist).not.toHaveBeenCalled();
});

it('closes the song-map draft on downgrade and does not reopen it if access is restored', async () => {
  setUpOverlappingSharedGrants();
  const original = fixture;
  mount();
  fireEvent.change(await screen.findByRole('combobox', { name: '歌曲設定' }), { target: { value: 'map' } });
  const map = await screen.findByRole('dialog', { name: '本場曲序' });
  fireEvent.click(within(map).getByRole('button', { name: '增加遍數' }));
  act(() => state.onSharedUpdate?.({ ...original, joinedSetlists: [] }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: '本場曲序' })).toBeNull());
  act(() => state.onSharedUpdate?.(original));
  await screen.findByRole('combobox', { name: '歌曲設定' });
  expect(screen.queryByRole('dialog', { name: '本場曲序' })).toBeNull();
  expect(state.saveSettings).not.toHaveBeenCalled();
});

it('does not transmit a queued shared BPM change after a disconnect and reconnect', async () => {
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  try {
    setUpOverlappingSharedGrants();
    let finishKey!: () => void;
    state.setKey.mockImplementationOnce(() => new Promise<void>(resolve => { finishKey = resolve; }));
    mount();
    const row = await waitFor(() => {
      const element = document.querySelector<HTMLElement>('[data-setlist-song-id="first-entry"]');
      expect(element).toBeInTheDocument();
      return element!;
    });
    fireEvent.click(within(row).getByRole('button', { name: 'Key C' }));
    fireEvent.click(await screen.findByRole('button', { name: 'D' }));
    await waitFor(() => expect(state.setKey).toHaveBeenCalledTimes(1));
    fireEvent.click(within(row).getByRole('button', { name: '速度 未設定 BPM' }));
    const panel = await screen.findByRole('dialog', { name: '調整速度' });
    const input = within(panel).getByRole('textbox', { name: '速度 BPM' });
    fireEvent.change(input, { target: { value: '112' } });
    fireEvent.click(within(panel).getByRole('button', { name: '套用' }));
    expect(state.saveSettings).not.toHaveBeenCalled();

    act(() => {
      online.mockReturnValue(false);
      window.dispatchEvent(new Event('offline'));
    });
    fixture = { ...fixture, joinedSetlists: fixture.joinedSetlists.map(list => ({ ...list, role: 'viewer' })) };
    act(() => {
      online.mockReturnValue(true);
      window.dispatchEvent(new Event('online'));
    });
    await act(async () => finishKey());

    expect(await within(panel).findByRole('alert')).toHaveTextContent('這次共享歌單修改未送出');
    expect(input).toHaveValue('112');
    expect(state.saveSettings).not.toHaveBeenCalled();
  } finally {
    online.mockRestore();
  }
});

it('edits the direct setlist grant independently of an inherited manager role', async () => {
  const grants = [
    { kind: 'setlist', id: 'first', name: '歌單1', role: 'viewer' },
    { kind: 'project', id: 'project', name: '聚會專案', role: 'manager' },
  ];
  state.status.mockImplementation(async () => ({ activeToken:null, canManageMembers:true, participantCount:1, participants:[
    { userId:'guest', name:'團員', email:'', joinedAt:'', role:'manager', sources:grants },
  ] }));
  state.setRole.mockImplementation(async (_id, _user, role) => { grants[0].role = role; });
  saveNavigationLocation(navigationKey(), { ...loadNavigationLocation(navigationKey())!, view:'detail' });
  mount();
  const members = await screen.findByRole('button', { name:'成員與權限：團員' });
  const sidebar = document.querySelector<HTMLButtonElement>('[data-sidebar-workspace="setlists"]');
  if (sidebar?.getAttribute('aria-expanded') === 'false') fireEvent.click(sidebar);
  fireEvent.click(members);
  fireEvent.click(await screen.findByText('個別歌單分享設定'));
  const role = await screen.findByRole('combobox', { name:'團員的歌單分享權限' });
  expect(role).toHaveValue('viewer');
  expect(role).toHaveAccessibleDescription('直接加入歌單');
  expect(screen.getByText('繼承自專案 · 聚會專案').parentElement).toHaveTextContent('專案管理員');
  fireEvent.change(role, {target:{value:'manager'}});
  await waitFor(() => expect(state.setRole).toHaveBeenCalledWith('first', 'guest', 'manager'));
  await waitFor(() => expect(role).toBeEnabled());
  expect(role).toHaveValue('manager');
});

it('lets joined project viewers read the roster of their project and its setlist without member controls', async () => {
  const [list] = fixture.setlists;
  const project = { id:'joined', name:'聚會專案', createdAt:1, updatedAt:1, isJoined:true as const, role:'viewer' as const, setlists:[{...list, projectId:'joined'}] };
  fixture = {...fixture, projects:[], setlists:[], joinedProjects:[project]};
  const guest = { userId:'guest', name:'團員', email:'', joinedAt:'', role:'manager', sources:[{kind:'project', id:project.id, name:project.name, role:'manager'}]};
  state.projectStatus.mockResolvedValue({activeToken:null, canManageMembers:false, participantCount:1, participants:[guest]});
  state.status.mockResolvedValue({activeToken:null, canManageMembers:false, participantCount:1, participants:[guest]});
  const filter = {kind:'shared-project' as const, projectId:project.id};
  saveNavigationLocation(navigationKey(), {...loadNavigationLocation(navigationKey())!, filter, parentFilter:filter, view:'list'});
  mount();
  fireEvent.click(await screen.findByRole('button', { name:'成員與權限：團員' }));
  expect((await screen.findByText('直接加入專案')).parentElement).toHaveTextContent('專案管理員');
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(screen.queryByRole('button', {name:'邀請'})).toBeNull();
  fireEvent.click(screen.getByRole('button', {name:'專案歌單'}));
  fireEvent.click(await screen.findByRole('button', {name:/^歌單1/}));
  await waitFor(() => expect(document.querySelector('[data-members-trigger="setlist"]')).toHaveAccessibleName('成員與權限：團員'));
  fireEvent.click(document.querySelector('[data-members-trigger="setlist"]')!);
  await waitFor(() => expect(screen.getByText('繼承自專案 · 聚會專案')).toBeVisible());
  expect(state.status).toHaveBeenCalledWith(list.id);
  expect(screen.queryByRole('combobox', {name:'團員的歌單分享權限'})).toBeNull();
  expect(screen.queryByRole('button', {name:'團員的歌單分享操作'})).toBeNull();
  expect(state.setRole).not.toHaveBeenCalled();
});

it('reloads the remaining team roster after revoking direct setlist sharing, including when the first read fails', async () => {
  const admin = {userId:'admin',name:'總管理測試',email:'',teamRole:'admin',role:'manager',sources:[]};
  const direct = {userId:'direct',name:'直接成員',email:'',sources:[{kind:'setlist',id:'first',name:'歌單1',role:'viewer'}]};
  const directViewerAdmin = {...admin, sources:direct.sources};
  const status = {activeToken:'old-token',activeCreatedAt:null,canManageMembers:true,participants:[directViewerAdmin,direct],participantCount:2};
  state.status.mockResolvedValue(status);
  state.revoke.mockImplementationOnce(async () => {
    state.status.mockRejectedValueOnce(new Error('temporary network failure'))
      .mockResolvedValue({...status,activeToken:null,participants:[admin],participantCount:1});
  });
  saveNavigationLocation(navigationKey(), {...loadNavigationLocation(navigationKey())!, view:'detail'});
  mount();
  const members = await screen.findByRole('button', { name:/^成員與權限：總管理測試/ });
  const sidebar = document.querySelector<HTMLButtonElement>('[data-sidebar-workspace="setlists"]');
  if (sidebar?.getAttribute('aria-expanded') === 'false') fireEvent.click(sidebar);
  fireEvent.click(members);
  const adminRow = (await screen.findByText('總管理測試')).closest('li')!;
  await waitFor(() => expect(within(adminRow).getByText('可管理這份歌單')).toBeVisible());
  expect(within(adminRow).getByText('總管理員').parentElement).toHaveTextContent('可管理這份歌單');
  expect(within(adminRow).queryByText('歌單唯讀')).toBeNull();
  expect(within(adminRow).queryByRole('combobox')).toBeNull();
  fireEvent.click(await screen.findByRole('button', {name:'更多歌單操作'}));
  fireEvent.click(await screen.findByRole('menuitem', {name:'取消共享'}));
  const confirm = await screen.findByRole('alertdialog');
  fireEvent.click(within(confirm).getByRole('button', {name:'取消共享'}));
  expect(await screen.findByText('無法載入成員。請重新整理再試。')).toBeInTheDocument();
  expect(state.revoke).toHaveBeenCalledWith('first');
  expect(screen.queryByRole('button', {name:'更多歌單操作'})).toBeNull();
  fireEvent.click(screen.getByRole('button', {name:'重新整理成員'}));
  await screen.findByText('可管理這份歌單');
  expect(screen.getByText('總管理測試')).toBeInTheDocument();
  expect(screen.queryByText('直接成員')).toBeNull();
  expect(screen.queryByRole('button', {name:'更多歌單操作'})).toBeNull();
});


function setUpTeamSharing(role: LibraryRole) {
  state.teamRole = role;
  const list = { ...fixture.setlists[1], projectId: 'project' };
  teamFixture = { ...fixture, setlists: [fixture.setlists[0], list] };
  fixture = { ...fixture, projects: [], setlists: [], joinedProjects: [], joinedSetlists: [{ ...list, role: 'viewer', isJoined: true }] };
  if (role === 'admin' || role === 'owner') state.adminLibrary.mockImplementation(async (_kind, id) => ['project','second'].includes(id) ? 'team' : null);
  return list;
}

it('opens a directly shared viewer card in its team administrator’s full editor', async () => {
  setUpTeamSharing('admin');
  mount();
  fireEvent.click(await screen.findByRole('button', {name: /^歌單2/}));
  expect(await screen.findByRole('textbox', {name:'歌單名稱'})).toHaveValue('歌單2');
  expect(state.active).toHaveBeenLastCalledWith('team');
  expect(loadNavigationLocation(getNavigationStorageKey('user','team'))).toMatchObject({view:'detail',setlistId:'second',filter:{kind:'owned-project',projectId:'project'}});
  fireEvent.change(screen.getByRole('textbox', {name:'歌單名稱'}), {target:{value:'禱告會團隊排練'}});
  expect(screen.getByRole('textbox', {name:'歌單名稱'})).toHaveValue('禱告會團隊排練');
});

it.each(['setlist','project'] as const)('resolves the %s invitation to the full administrator workspace without a share membership', async kind => {
  setUpTeamSharing('owner');
  fixture.joinedSetlists = [];
  const id = kind === 'setlist' ? 'second' : 'project';
  window.history.replaceState({},'', '/?' + kind + '=' + id);
  mount();
  await waitFor(() => expect(state.active).toHaveBeenLastCalledWith('team'));
  if (kind === 'setlist') expect(await screen.findByRole('textbox',{name:'歌單名稱'})).toHaveValue('歌單2');
  else expect(await screen.findByRole('heading',{name:'測試專案'})).toBeInTheDocument();
  expect(state.adminLibrary).toHaveBeenCalledWith(kind, id);
});

it('restores a formerly shared viewer setlist into its team editor, and cannot use an unrelated team role', async () => {
  setUpTeamSharing('admin');
  const key = navigationKey();
  const location = {...loadNavigationLocation(key)!, view:'detail' as const, setlistId:'second', songId:'second-entry'};
  saveNavigationLocation(key, location);
  const app = mount();
  expect(await screen.findByRole('textbox', {name:'歌單名稱'})).toHaveValue('歌單2');
  expect(state.active).toHaveBeenLastCalledWith('team');
  app.unmount();
  localStorage.setItem('chordmaster.active-library.user.v1','library');
  saveNavigationLocation(key, location);
  state.adminLibrary.mockResolvedValue(null);
  mount();
  await screen.findByRole('heading',{name:'歌單2'});
  expect(screen.queryByRole('textbox',{name:'歌單名稱'})).toBeNull();
  expect(state.active).toHaveBeenLastCalledWith('library');
});

it('opens a team viewer’s project-manager grant in the arrangement editor even with a direct viewer grant', async () => {
  const list = setUpTeamSharing('viewer');
  fixture.joinedProjects = [{ ...teamFixture.projects[0], isJoined: true, role: 'manager', setlists:[list] }];
  state.sharedManager.mockResolvedValue('project');
  localStorage.setItem('chordmaster.active-library.user.v1','team');
  const all = {kind:'all' as const};
  saveNavigationLocation(getNavigationStorageKey('user','team'), {version:1,workspaceMode:'setlists',view:'list',filter:all,parentFilter:all,setlistId:null,songId:null});
  mount();
  await waitFor(() => expect(document.querySelector('.setlist-folder-list')).toHaveTextContent('測試專案'));
  fireEvent.click(screen.getByText('測試專案',{selector:'.setlist-folder-list strong'}));
  await waitFor(() => expect(state.active).toHaveBeenLastCalledWith('library'));
  fireEvent.click(await screen.findByRole('button',{name:/^歌單2/}));
  await screen.findByRole('heading',{name:'歌單2'});
  expect(screen.queryByRole('textbox',{name:'歌單名稱'})).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'歌單操作'}));
  expect(await screen.findByRole('menuitem',{name:'調整歌曲順序'})).toBeInTheDocument();
  expect(state.sharedManager).toHaveBeenCalledWith('project', 'project');
});


it('keeps the personal chart draft on cancel and honors the requested team setlist after explicit discard', async () => {
  const original = fixture.setlists[0];
  const list = setUpTeamSharing('admin');
  fixture.setlists = [original];
  saveNavigationLocation(navigationKey(), {...loadNavigationLocation(navigationKey())!,view:'detail'});
  state.notices = [{ id:'share-notice', type:'resource_shared', resourceType:'setlist', resourceId:list.id, resourceName:'團隊歌單通知',
    actorName:'團員', actorEmail:'', createdAt:'2026-12-04', readAt:'2026-12-04' }];
  mount();
  await screen.findByRole('textbox',{name:'歌單名稱'});
  fireEvent.click(document.querySelector('[data-preview-slot-index="0"]')!);
  const chord = await screen.findByRole('textbox', {name:'和弦直接輸入'});
  fireEvent.change(chord, {target:{value:'Dm'}});
  const openNotice = async () => {
    fireEvent.click(screen.getByRole('button',{name:/^通知/}));
    fireEvent.click(await screen.findByRole('button',{name:/團隊歌單通知/}));
  };
  await openNotice();
  const dialog = await screen.findByRole('alertdialog',{name:'儲存後切換工作區？'});
  fireEvent.click(within(dialog).getByRole('button',{name:'取消'}));
  expect(state.active).toHaveBeenLastCalledWith('library');
  expect(screen.getByRole('textbox',{name:'和弦直接輸入'})).toHaveValue('Dm');
  await openNotice();
  fireEvent.click(within(await screen.findByRole('alertdialog',{name:'儲存後切換工作區？'})).getByRole('button',{name:'捨棄並切換'}));
  await waitFor(() => expect(screen.getByRole('textbox',{name:'歌單名稱'})).toHaveValue('歌單2'));
  expect(state.active).toHaveBeenLastCalledWith('team');
});

it('ignores a delayed administrator lookup after another setlist was opened', async () => {
  const personal = fixture.setlists[0];
  setUpTeamSharing('admin');
  fixture.setlists = [personal];
  let resolveLookup!: (id: string) => void;
  state.adminLibrary.mockImplementation(async (_kind, id) => id === 'second' ? new Promise(resolve => { resolveLookup = resolve; }) : null);
  mount();
  fireEvent.click(await screen.findByRole('button',{name:/^歌單2/}));
  await waitFor(() => expect(resolveLookup).toBeTypeOf('function'));
  fireEvent.click(screen.getByRole('button',{name:/^歌單1(?: |$)/}));
  await screen.findByRole('textbox',{name:'歌單名稱'});
  await act(async () => resolveLookup('team'));
  expect(screen.getByRole('textbox',{name:'歌單名稱'})).toHaveValue('歌單1');
  expect(state.active).not.toHaveBeenCalledWith('team');
});


it('lets an administrator deliberately return to the personal overview instead of reopening a remembered read-only copy', async () => {
  setUpTeamSharing('admin');
  const old = {...loadNavigationLocation(navigationKey())!, view:'detail' as const, setlistId:'second', songId:'second-entry'};
  saveNavigationLocation(navigationKey(), old);
  mount();
  expect(await screen.findByRole('textbox',{name:'歌單名稱'})).toHaveValue('歌單2');
  fireEvent.click(screen.getByRole('button',{name:'顯示工作區選項'}));
  fireEvent.click(await screen.findByRole('button',{name:'個人區'}));
  await waitFor(() => expect(state.active).toHaveBeenLastCalledWith('library'));
  await waitFor(() => expect(loadNavigationLocation(navigationKey())).toMatchObject({workspaceMode:'setlists',view:'list',filter:{kind:'all'}}));
  fireEvent.click(await screen.findByRole('button',{name:/^歌單2/}));
  expect(await screen.findByRole('textbox',{name:'歌單名稱'})).toHaveValue('歌單2');
  expect(state.active).toHaveBeenLastCalledWith('team');
});
