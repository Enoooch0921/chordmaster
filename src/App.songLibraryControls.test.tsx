import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import App from './App';
import { ToastProvider } from './components/Toast';
import type { LibraryRole, WorkspaceSnapshot } from './types';

const state = vi.hoisted(() => ({
  cloud: false,
  libraryKind: 'team' as 'team' | 'personal',
  role: 'owner' as LibraryRole,
  deleteTeamSongs: vi.fn(async (_library: string, ids: string[]) => ({ deletedCount: ids.length, songIds: ids })),
  deletePersonalTrashedSongs: vi.fn(async (_library: string, ids: string[]) => ids),
  saveSong: vi.fn(async () => {}),
  shareBundle: vi.fn(async (_ids: string[]) => 'library-bundle-token'),
  shareSingle: vi.fn(async () => 'library-song-token'),
  refresh: vi.fn(() => false)
}));
let fixture: WorkspaceSnapshot;

vi.mock('./components/useAnchoredPortalPanel', () => ({
  useAnchoredPortalPanel: () => ({
    panelStyle: { position: 'fixed', top: 0, left: 0 },
    placement: 'bottom', isPositioned: true, transformOrigin: 'top right'
  })
}));
vi.mock('./lib/auth', () => ({
  useSupabaseAuth: () => ({
    user: state.cloud ? { id: 'library-user', email: 'library@example.invalid', name: 'Library' } : null,
    session: state.cloud ? { access_token: 'test-session' } : null,
    status: state.cloud ? 'signed-in' : 'unconfigured',
    isConfigured: state.cloud,
    signInWithGoogle: vi.fn(), signOut: vi.fn()
  })
}));
vi.mock('./lib/workspace', async original => ({
  ...await original<typeof import('./lib/workspace')>(),
  loadPersistentWorkspaceSnapshot: async () => fixture
}));
vi.mock('./lib/repository', () => ({
  createCloudRepository: () => ({
    listLibraries: async () => [{
      id: state.libraryKind, name: state.libraryKind === 'team' ? '歌曲庫測試團隊' : '個人區', kind: state.libraryKind, role: state.role,
      ownerUserId: 'owner', createdAt: '', updatedAt: ''
    }],
    setActiveLibrary: vi.fn(),
    loadLibraryWorkspace: async () => fixture,
    getNotifications: async () => [],
    getShareContacts: async () => [],
    getPendingTeamInvites: async () => [],
    getSetlistShareStatus: async () => ({
      activeToken: null, activeCreatedAt: null, participantCount: 0, participants: []
    }),
    getSetlistEditorAssignments: async () => ({ members: [], assignments: [] }),
    subscribeToLibraryChanges: () => () => {},
    deleteTeamSongs: state.deleteTeamSongs, deletePersonalTrashedSongs: state.deletePersonalTrashedSongs,
    saveSong: state.saveSong, createSongBundleShare: state.shareBundle, createShareLink: state.shareSingle
  })
}));
vi.mock('./hooks/useLibraryWorkspaceRefresh', () => ({ useLibraryWorkspaceRefresh: state.refresh }));
vi.mock('./hooks/useJoinedWorkspaceRefresh', () => ({ useJoinedWorkspaceRefresh: () => false }));
vi.mock('./hooks/useSongEditingPresence', () => ({
  useSongEditingPresence: () => ({ editors: [], failed: false })
}));
vi.mock('./hooks/useTeamWorkspaceDraft', () => ({
  useTeamWorkspaceDraft: () => ({ ready: true, pending: null, error: null, dismiss: vi.fn(), restored: vi.fn() })
}));

const row = (id: string) => document.querySelector<HTMLElement>(`[data-library-song-id="${id}"]`)!;
const openSong = (title: string) => screen.getByRole('button', { name: `開啟歌曲：${title}` });
const selectedSongId = () => localStorage.getItem('chordmaster.selected-song-id.v1');
const mount = async () => {
  localStorage.setItem('chordmaster.workspace-mode.v1', 'songs');
  localStorage.setItem('chordmaster.selected-song-id.v1', 'first');
  if (state.cloud) localStorage.setItem('chordmaster.active-library.library-user.v1', state.libraryKind);
  render(<MemoryRouter><ToastProvider><App /></ToastProvider></MemoryRouter>);
  await waitFor(() => expect(document.querySelector('[data-sidebar]')).not.toBeNull());
  fireEvent.mouseEnter(document.querySelector('[data-sidebar]')!.firstElementChild!);
  await waitFor(() => expect(row(fixture.songs[2].id)).not.toBeNull());
  if (state.cloud) {
    await waitFor(() => expect((state.refresh.mock.calls.at(-1) as unknown as [{ libraryId: string; enabled: boolean }])[0])
      .toMatchObject({ libraryId: state.libraryKind, enabled: true }));
  }
  await waitFor(() => expect(within(row(fixture.songs[0].id)).getByRole('button', { name: `開啟歌曲：${fixture.songs[0].title}` })).toHaveAttribute('aria-current', 'true'));
};

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  window.matchMedia = vi.fn().mockImplementation(() => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  HTMLElement.prototype.scrollIntoView = vi.fn();
  HTMLElement.prototype.scrollTo = vi.fn();
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
});
beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  state.cloud = false;
  state.libraryKind = 'team';
  state.role = 'owner';
  state.refresh.mockReturnValue(false);
  fixture = {
    songs: [
      { id: 'first', title: '第一首歌曲', originalKey: 'C', currentKey: 'C', timeSignature: '4/4', updatedAt: 1,
        sections: [{ id: 'verse-first', title: 'Verse', bars: [{ id: 'bar-first', chords: ['C'] }] }] },
      { id: 'second', title: '第二首歌曲', originalKey: 'D', currentKey: 'D', timeSignature: '4/4', updatedAt: 1,
        sections: [{ id: 'verse-second', title: 'Verse', bars: [{ id: 'bar-second', chords: ['D'] }] }] },
      { id: 'third', title: '第三首歌曲', originalKey: 'E', currentKey: 'E', timeSignature: '4/4', updatedAt: 1,
        sections: [{ id: 'verse-third', title: 'Verse', bars: [{ id: 'bar-third', chords: ['E'] }] }] }
    ],
    projects: [], setlists: [], joinedProjects: [], joinedSetlists: [], lastSavedAt: 1
  };
});
afterEach(() => localStorage.clear());

it('lets viewers favorite songs independently and combines collapsible musical filters', async () => {
  state.cloud = true; state.role = 'viewer';
  fixture.songs[1].tempo = 92.5; fixture.songs[1].timeSignature = '6/8'; fixture.songs[2].tempo = 140;
  await mount();
  fireEvent.click(within(row('second')).getByRole('button', { name: '收藏：第二首歌曲' }));
  expect(selectedSongId()).toBe('first');
  fireEvent.click(within(screen.getByRole('group', { name: '歌曲範圍' })).getByRole('button', { name: '收藏' }));
  expect(row('first')).toBeNull(); expect(row('second')).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '篩選' }));
  const filters = within(screen.getByRole('region', { name: '歌曲篩選' }));
  fireEvent.change(filters.getByRole('combobox', { name: 'Key' }), { target: { value: 'D' } });
  fireEvent.change(filters.getByRole('combobox', { name: '拍號' }), { target: { value: '6/8' } });
  fireEvent.change(filters.getByRole('spinbutton', { name: '最低 BPM' }), { target: { value: '92.5' } });
  fireEvent.change(filters.getByRole('spinbutton', { name: '最高 BPM' }), { target: { value: '92.5' } });
  expect(row('second')).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '篩選 (3)' }));
  expect(screen.queryByRole('region', { name: '歌曲篩選' })).toBeNull(); expect(row('second')).not.toBeNull();
  fireEvent.click(within(row('second')).getByRole('button', { name: '取消收藏：第二首歌曲' }));
  expect(row('second')).toBeNull(); expect(screen.getByRole('button', { name: '顯示全部歌曲' })).toBeInTheDocument();
});

it('records real song choices as recently used, without treating initial restoration as a new use', async () => {
  await mount();
  const scope = within(screen.getByRole('group', { name: '歌曲範圍' }));
  fireEvent.click(scope.getByRole('button', { name: '最近使用' }));
  expect(document.querySelectorAll('[data-library-song-id]')).toHaveLength(0);
  fireEvent.click(scope.getByRole('button', { name: '全部' }));
  fireEvent.click(openSong('第二首歌曲')); await waitFor(() => expect(selectedSongId()).toBe('second'));
  fireEvent.click(openSong('第三首歌曲')); await waitFor(() => expect(selectedSongId()).toBe('third'));
  fireEvent.click(scope.getByRole('button', { name: '最近使用' }));
  expect([...document.querySelectorAll<HTMLElement>('[data-library-song-id]')].map(el => el.dataset.librarySongId)).toEqual(['third', 'second']);
});

it('keeps same-title authors and version/language information in separate stable slots', async () => {
  fixture.songs[0] = { ...fixture.songs[0], title: '同名歌曲（原版）', composer: '作者甲', lyricsDoc: { chinese: '歌詞' } };
  fixture.songs[1] = { ...fixture.songs[1], title: '同名歌曲（現場版）', composer: '作者乙', lyricsDoc: { chinese: '', english: 'Lyrics' } };
  await mount();
  expect(row('first').querySelector('.song-library-title')).toHaveTextContent('同名歌曲');
  expect(row('first').querySelector('.song-library-credit-slot')).toHaveTextContent('作者甲');
  expect(row('first').querySelector('.song-library-version-slot')).toHaveTextContent('（原版）中文');
  expect(row('second').querySelector('.song-library-version-slot')).toHaveTextContent('（現場版）英文');
});

it('shows identical version and translation names once in team library rows and tooltips', async () => {
  state.cloud = true;
  state.role = 'viewer';
  fixture.songs[0] = { ...fixture.songs[0], lyricist: '讚美之泉', composer: '作者甲', translator: ' 讚美之泉 ' };
  fixture.songs[1] = { ...fixture.songs[1], lyricist: '讚美之泉', translator: '譯者乙' };
  fixture.songs[2] = { ...fixture.songs[2], lyricist: '讚美之泉', translator: '讚美之泉、Rachel Yang' };
  await mount();

  expect(row('first').querySelector('.song-library-credit-slot')).toHaveTextContent(/^讚美之泉 \/ 作者甲$/);
  expect(row('first').querySelector('.song-library-meta')?.getAttribute('title')?.match(/讚美之泉/g)).toHaveLength(1);
  expect(row('second').querySelector('.song-library-credit-slot')).toHaveTextContent(/^讚美之泉 · 譯者乙$/);
  expect(row('third').querySelector('.song-library-credit-slot')).toHaveTextContent(/^讚美之泉 · Rachel Yang$/);
  expect(state.saveSong).not.toHaveBeenCalled();
});

it('shares the song whose menu was opened, keeping the current chart selected if sharing fails or succeeds', async () => {
  state.cloud = true;
  state.libraryKind = 'personal';
  state.shareSingle.mockRejectedValueOnce(new Error('連線中斷'));
  await mount();
  const user = userEvent.setup();
  const shareSecondSong = async () => {
    within(row('second')).getByRole('button', { name: '歌曲操作：第二首歌曲' }).focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('menuitem', { name: '分享歌曲' })).toHaveFocus();
    await user.keyboard('{Enter}');
  };
  await shareSecondSong();
  expect(await screen.findByText(/連線中斷/)).toBeInTheDocument();
  expect(openSong('第一首歌曲')).toHaveAttribute('aria-current', 'true');
  await shareSecondSong();
  const dialog = await screen.findByRole('dialog', { name: '分享〈第二首歌曲〉' });
  expect(within(dialog).getByRole('textbox', { name: '分享連結' })).toHaveValue(`${window.location.origin}/share/library-song-token`);
  expect(state.shareSingle).toHaveBeenLastCalledWith('song', 'second');
  expect(state.shareBundle).not.toHaveBeenCalled();
  expect(state.saveSong).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole('button', { name: '關閉分享' }));
  expect(openSong('第一首歌曲')).toHaveAttribute('aria-current', 'true');
});

it('keeps oversized share selections editable and clears them when the picker is cancelled', async () => {
  state.cloud = true;
  state.libraryKind = 'personal';
  fixture.songs.push(...Array.from({ length: 98 }, (_, i) => ({
    ...fixture.songs[0], id: `extra-${i}`, title: `測試歌曲 ${i}`, updatedAt: 0
  })));
  await mount();
  const enterPicker = async () => {
    fireEvent.click(screen.getByRole('button', { name: '歌曲庫操作' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '批次分享歌曲…' }));
  };
  await enterPicker();
  fireEvent.click(screen.getByRole('button', { name: '全選目前結果' }));
  fireEvent.click(screen.getByRole('button', { name: '分享 (101)' }));
  expect(await screen.findByText(/每個連結最多可分享 100 首歌曲/)).toBeInTheDocument();
  expect(state.shareBundle).not.toHaveBeenCalled();
  expect(state.saveSong).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '取消' }));
  await waitFor(() => expect(screen.getByRole('button', { name: '歌曲庫操作' })).toHaveFocus());
  await enterPicker();
  expect(screen.getByRole('button', { name: '分享 (0)' })).toBeDisabled();
});

it.each(['personal', 'team'] as const)('shares the complete cross-search selection in the %s library', async kind => {
  state.cloud = true;
  state.libraryKind = kind;
  await mount();
  fireEvent.click(screen.getByRole('button', { name: '歌曲庫操作' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: kind === 'personal' ? '批次分享歌曲…' : '管理歌曲' }));
  if (kind === 'personal') {
    expect(screen.getByRole('heading', { name: '選擇要分享的歌曲' })).toHaveFocus();
    expect(screen.queryByRole('textbox', { name: /歌曲名稱/ })).toBeNull();
    fireEvent.click(within(row('first')).getByText('第一首歌曲'));
    expect(within(row('first')).getByRole('checkbox')).toBeChecked();
  } else {
    fireEvent.click(within(row('first')).getByRole('checkbox'));
  }
  const search = screen.getByRole('textbox', { name: '搜尋歌曲' });
  fireEvent.change(search, { target: { value: '第二首' } }); fireEvent.click(within(row('second')).getByRole('checkbox'));
  fireEvent.change(search, { target: { value: '第三首' } });
  fireEvent.click(screen.getByRole('button', { name: '已選 2 首' }));
  const selection = within(screen.getByRole('region', { name: '已選歌曲' }));
  expect(selection.getByText('第一首歌曲')).toBeInTheDocument(); expect(selection.getByText('第二首歌曲')).toBeInTheDocument();
  if (kind === 'personal') {
    expect(screen.queryByRole('button', { name: /移到垃圾桶/ })).toBeNull();
  } else {
    fireEvent.click(screen.getByRole('button', { name: '移到垃圾桶 (2)' }));
    const archiveDialog = await screen.findByRole('alertdialog');
    expect(archiveDialog).toHaveTextContent('將選取的 2 首歌曲移到垃圾桶？');
    fireEvent.click(within(archiveDialog).getByRole('button', { name: '取消' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  }
  fireEvent.click(selection.getByRole('button', { name: '取消選取：第一首歌曲' }));
  expect(screen.getByRole('button', { name: '分享 (1)' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: '清除全部選取' }));
  expect(screen.getByRole('button', { name: '分享 (0)' })).toBeDisabled();
  fireEvent.change(search, { target: { value: '' } });
  fireEvent.click(within(row('first')).getByRole('checkbox')); fireEvent.click(within(row('second')).getByRole('checkbox'));
  fireEvent.change(search, { target: { value: '第三首' } });
  fireEvent.click(screen.getByRole('button', { name: '分享 (2)' }));
  await waitFor(() => expect(state.shareBundle).toHaveBeenCalledWith(['first', 'second']));
  const shareDialog = await screen.findByRole('dialog', { name: '分享 2 首歌曲' });
  expect(within(shareDialog).getByRole('textbox', { name: '分享連結' })).toHaveValue(`${window.location.origin}/share/library-bundle-token`);
  // Sharing existing selections must retain edits from other devices.
  expect(state.saveSong).not.toHaveBeenCalled();
});

it('creates a public web link when sharing a personal song from the native app', async () => {
  state.cloud = true;
  state.libraryKind = 'personal';
  vi.stubEnv('VITE_PUBLIC_APP_URL', '');
  try {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    await mount();
    fireEvent.click(within(row('second')).getByRole('button', { name: '歌曲操作：第二首歌曲' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '分享歌曲' }));
    const dialog = await screen.findByRole('dialog', { name: '分享〈第二首歌曲〉' });
    expect(within(dialog).getByRole('textbox', { name: '分享連結' })).toHaveValue('https://enoooch0921.github.io/chordmaster/share/library-song-token');
  } finally {
    vi.unstubAllEnvs();
  }
});

it('only deduplicates the selected songs, even when an unselected identical copy exists', async () => {
  fixture.songs = ['first', 'second', 'third'].map(id => ({ ...structuredClone(fixture.songs[0]), id }));
  await mount();
  fireEvent.click(screen.getByRole('button', { name: '歌曲庫操作' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: '管理歌曲' }));
  fireEvent.click(within(row('first')).getByRole('checkbox')); fireEvent.click(within(row('second')).getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: '移除所選重複歌曲' }));
  const dedupeDialog = await screen.findByRole('alertdialog');
  expect(dedupeDialog).toHaveTextContent('要將已選 2 首中的 1 首相同副本移到垃圾桶嗎？');
  fireEvent.click(within(dedupeDialog).getByRole('button', { name: '取消' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
});

it('duplicates a library song into preview editing without opening the retired left editor', async () => {
  await mount();
  fireEvent.click(within(row('first')).getByRole('button', { name: '歌曲操作：第一首歌曲' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: '複製歌曲' }));
  await waitFor(() => expect(document.querySelectorAll('[data-library-song-id]')).toHaveLength(4));
  expect(selectedSongId()).not.toBe('first');
  expect(document.querySelector('[data-editor-pane]')).toBeNull();
  fireEvent.click(document.querySelector('[data-preview-slot-index="0"]')!);
  expect(await screen.findByRole('textbox', { name: '和弦直接輸入' })).toHaveValue('C');
});

it('keeps management actions without a full-editor entry and opens songs for preview editing', async () => {
  await mount();
  const trigger = within(row('second')).getByRole('button', { name: '歌曲操作：第二首歌曲' });
  fireEvent.click(trigger);
  const menu = await screen.findByRole('menu', { name: '歌曲操作：第二首歌曲' });
  expect(selectedSongId()).toBe('first');
  expect(openSong('第一首歌曲')).toHaveAttribute('aria-current', 'true');
  fireEvent.keyDown(menu, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('menu', { name: '歌曲操作：第二首歌曲' })).toBeNull());
  expect(trigger).toHaveFocus();
  expect(selectedSongId()).toBe('first');

  fireEvent.click(trigger);
  expect(screen.queryByRole('menuitem', { name: '編輯歌曲' })).toBeNull();
  expect(screen.getByRole('menuitem', { name: '複製歌曲' })).toBeInTheDocument();
  expect(screen.getByRole('menuitem', { name: '移到垃圾桶' })).toBeInTheDocument();
  fireEvent.keyDown(screen.getByRole('menu', { name: '歌曲操作：第二首歌曲' }), { key: 'Escape' });
  fireEvent.click(openSong('第二首歌曲'));
  await waitFor(() => expect(selectedSongId()).toBe('second'));
  expect(openSong('第二首歌曲')).toHaveAttribute('aria-current', 'true');
  expect(openSong('第一首歌曲')).not.toHaveAttribute('aria-current', 'true');
  expect(document.querySelector('[data-editor-pane]')).toBeNull();
  fireEvent.click(document.querySelector('[data-preview-slot-index="0"]')!);
  expect(await screen.findByRole('textbox', { name: '和弦直接輸入' })).toBeInTheDocument();
});

it('lets a team viewer select songs without exposing management or write actions', async () => {
  state.cloud = true;
  state.role = 'viewer';
  await mount();
  const library = within(document.querySelector<HTMLElement>('[data-song-library]')!);
  expect(library.queryByRole('button', { name: '歌曲庫操作' })).toBeNull();
  expect(library.queryByRole('button', { name: /^歌曲操作：/ })).toBeNull();
  expect(library.queryByRole('button', { name: /管理歌曲|匯出|新增歌曲|編輯歌曲|複製歌曲|移到垃圾桶/ })).toBeNull();
  expect(library.queryByRole('checkbox')).toBeNull();
  fireEvent.click(openSong('第二首歌曲'));
  await waitFor(() => expect(selectedSongId()).toBe('second'));
  expect(openSong('第二首歌曲')).toHaveAttribute('aria-current', 'true');
  expect(screen.queryByRole('menu')).toBeNull();
});

it('preserves bulk selections across search and commits a renamed title only after composition ends', async () => {
  await mount();
  fireEvent.click(screen.getByRole('button', { name: '歌曲庫操作' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: '管理歌曲' }));
  fireEvent.click(within(row('first')).getByRole('checkbox', { name: '選取：第一首歌曲' }));
  const search = screen.getByRole('textbox', { name: '搜尋歌曲' });
  fireEvent.change(search, { target: { value: '第二首' } });
  expect(row('first')).toBeNull();
  fireEvent.click(within(row('second')).getByRole('checkbox', { name: '選取：第二首歌曲' }));
  fireEvent.change(search, { target: { value: '' } });
  expect(within(row('first')).getByRole('checkbox')).toBeChecked();
  expect(within(row('second')).getByRole('checkbox')).toBeChecked();
  expect(within(row('third')).getByRole('checkbox')).not.toBeChecked();

  const title = within(row('first')).getByRole('textbox', { name: '歌曲名稱：第一首歌曲' });
  act(() => title.focus());
  fireEvent.change(title, { target: { value: 'new song name' } });
  fireEvent.keyDown(title, { key: 'Enter', isComposing: true });
  expect(title).toHaveFocus();
  expect(title).toHaveValue('new song name');
  fireEvent.keyDown(title, { key: 'Enter', isComposing: false });
  expect(title).not.toHaveFocus();
  expect(title).toHaveValue('New Song Name');
  expect(within(row('first')).getByRole('checkbox')).toBeChecked();
  expect(within(row('second')).getByRole('checkbox')).toBeChecked();
  expect(selectedSongId()).toBe('first');

  fireEvent.click(screen.getByRole('button', { name: '完成管理' }));
  expect(screen.queryByRole('checkbox')).toBeNull();
  expect(openSong('New Song Name')).toHaveAttribute('aria-current', 'true');
});

it('finds songs through pinyin, Zhuyin and missed input-method switching without changing the selection', async () => {
  fixture.songs[0].title = '我們歡迎君王降臨';
  fixture.songs[1].title = '計算機';
  await mount();
  const search = screen.getByRole('textbox', { name: '搜尋歌曲' });
  for (const value of ['wmhyjwjl', 'womenhuanyingjunwangjianglin', 'ㄨㄇㄏㄧㄐㄨㄐㄌ', 'jacurjrx']) {
    fireEvent.change(search, { target: { value } });
    expect(await screen.findByRole('button', { name: '開啟歌曲：我們歡迎君王降臨' })).toHaveAttribute('aria-current', 'true');
    expect(row('second')).toBeNull();
    expect(row('third')).toBeNull();
  }
  for (const value of ['jsj', 'ㄐㄙㄐ', 'rnr', 'ru4nj04ru']) {
    fireEvent.change(search, { target: { value } });
    expect(await screen.findByRole('button', { name: '開啟歌曲：計算機' })).toBeInTheDocument();
    expect(row('first')).toBeNull();
    expect(selectedSongId()).toBe('first');
  }
  fireEvent.change(search, { target: { value: '' } });
  expect(await screen.findByRole('button', { name: '開啟歌曲：我們歡迎君王降臨' })).toHaveAttribute('aria-current', 'true');
  expect(row('third')).not.toBeNull();
});

it('finds 點燃 in the library with both two-letter and two-symbol initials', async () => {
  fixture.songs[0].title = '點燃（官方版）';
  await mount();
  const search = screen.getByRole('textbox', { name: '搜尋歌曲' });
  for (const value of ['dr', 'ㄉㄖ', '點燃']) {
    fireEvent.change(search, { target: { value } });
    expect(await screen.findByRole('button', { name: '開啟歌曲：點燃（官方版）' })).toHaveAttribute('aria-current', 'true');
    expect(row('second')).toBeNull();
    expect(row('third')).toBeNull();
  }
});

it('puts the complete title initials above literal Drop section matches without selecting another song', async () => {
  fixture.songs[0].title = 'In The River';
  fixture.songs[0].sections[0].title = 'Drop';
  fixture.songs[0].updatedAt = 30;
  fixture.songs[1].title = '主祢真好';
  fixture.songs[1].sections[0].title = 'Drop';
  fixture.songs[1].updatedAt = 20;
  fixture.songs[2].title = '點燃（待人工）';
  fixture.songs[2].updatedAt = 10;
  await mount();
  fireEvent.change(screen.getByRole('textbox', { name: '搜尋歌曲' }), { target: { value: 'dr' } });
  await waitFor(() => expect([...document.querySelectorAll<HTMLElement>('[data-library-song-id]')].map(node => node.dataset.librarySongId))
    .toEqual(['third', 'first', 'second']));
  expect(selectedSongId()).toBe('first');
});

it.each([false, true])('finds saved lyrics in the song library without changing selection (team: %s)', async cloud => {
  state.cloud = cloud; state.role = 'viewer';
  fixture.songs[1].lyricsDoc = { chinese: '已刪除的歌詞', blocks: [
    { id: 'v', marker: 'Verse', chinese: '星光照亮前路，\n我們一起前行', english: 'Hope will light\nour way' }
  ] };
  fixture.songs[2].sections[0].bars[0].annotation = '星光照亮前路';
  await mount();
  const search = screen.getByRole('textbox', { name: '搜尋歌曲' });
  expect(search).toHaveAttribute('placeholder', '搜尋歌名、歌詞或作者');
  for (const value of ['星光照亮前路我們一起前行', '我们一起前行', 'hope will light our way', '星光 D']) {
    fireEvent.change(search, { target: { value } });
    expect(await screen.findByRole('button', { name: '開啟歌曲：第二首歌曲' })).toBeInTheDocument();
    expect(row('first')).toBeNull(); expect(row('third')).toBeNull();
    expect(selectedSongId()).toBe('first');
  }
  expect(row('second').querySelector('.song-library-lyrics-match')).toHaveTextContent('星光照亮前路');
  fireEvent.change(search, { target: { value: '已刪除的歌詞' } });
  expect(row('second')).toBeNull();
  fireEvent.change(search, { target: { value: '' } });
  expect(openSong('第一首歌曲')).toHaveAttribute('aria-current', 'true');
  expect(row('second').querySelector('.song-library-lyrics-match')).toBeNull();
  fireEvent.change(search, { target: { value: '星光照亮前路' } });
  fireEvent.click(await screen.findByRole('button', { name: '開啟歌曲：第二首歌曲' }));
  await waitFor(() => expect(selectedSongId()).toBe('second'));
});


it('long-presses into selection without native selection and exposes recoverable deletion', async () => {
  await mount();
  const target = openSong('第二首歌曲');
  const range = document.createRange();
  range.selectNodeContents(target);
  window.getSelection()!.removeAllRanges();
  window.getSelection()!.addRange(range);
  expect(window.getSelection()!.toString()).not.toBe('');
  expect(fireEvent.contextMenu(target)).toBe(false);
  vi.useFakeTimers();
  try {
    fireEvent.touchStart(target, { touches: [{ clientX: 40, clientY: 100 }] });
    act(() => vi.advanceTimersByTime(451));
    expect(window.getSelection()!.toString()).toBe('');
    expect(within(row('second')).getByRole('checkbox', { name: '選取：第二首歌曲' })).toBeChecked();
    expect(within(row('first')).getByRole('checkbox')).not.toBeChecked();
    expect(within(row('second')).getByRole('textbox', { name: '歌曲名稱：第二首歌曲' })).toBeEnabled();
    const deletion = screen.getByRole('button', { name: '移到垃圾桶 (1)' });
    fireEvent.click(deletion);
    const deleteDialog = screen.getByRole('alertdialog');
    expect(deleteDialog).toHaveTextContent('將選取的 1 首歌曲移到垃圾桶？');
    fireEvent.click(within(deleteDialog).getByRole('button', { name: '取消' }));
    expect(within(row('second')).getByRole('checkbox')).toBeChecked();
  } finally { vi.useRealTimers(); window.getSelection()!.removeAllRanges(); }
});

it.each(['scroll', 'multitouch'])('does not select a song when a long press becomes %s', async gesture => {
  await mount();
  const target = openSong('第二首歌曲');
  vi.useFakeTimers();
  try {
    fireEvent.touchStart(target, { touches: [{ clientX: 40, clientY: 100 }] });
    if (gesture === 'scroll') fireEvent.touchMove(target, { touches: [{ clientX: 40, clientY: 130 }] });
    else fireEvent.touchStart(target, { touches: [{ clientX: 40, clientY: 100 }, { clientX: 80, clientY: 100 }] });
    act(() => vi.advanceTimersByTime(451));
    expect(within(row('second')).queryByRole('checkbox')).toBeNull();
    fireEvent.touchEnd(target, { touches: [] });
  } finally { vi.useRealTimers(); }
});

it('keeps trashed songs out of search, restores from Trash and confirms before emptying', async () => {
  fixture.songs.push({ ...fixture.songs[0], id: 'legacy', title: '先前封存的歌曲', archivedAt: 42 });
  await mount();
  fireEvent.click(within(row('second')).getByRole('button', { name: '歌曲操作：第二首歌曲' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: '移到垃圾桶' }));
  fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: '移到垃圾桶' }));
  await waitFor(() => expect(row('second')).toBeNull());
  fireEvent.change(screen.getByRole('textbox', { name: '搜尋歌曲' }), { target: { value: '第二首歌曲' } });
  expect(row('second')).toBeNull();
  expect(row('legacy')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '歌曲庫操作' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: /垃圾桶/ }));
  const trash = within(await screen.findByRole('region', { name: '垃圾桶' }));
  expect(trash.queryByRole('textbox')).toBeNull();
  fireEvent.click(trash.getByRole('button', { name: '還原：第二首歌曲' }));
  await waitFor(() => expect(trash.queryByText('第二首歌曲')).toBeNull());
  fireEvent.click(trash.getByRole('button', { name: '清空垃圾桶' }));
  fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: '取消' }));
  expect(trash.getByText('先前封存的歌曲')).toBeInTheDocument();
  fireEvent.click(trash.getByRole('button', { name: '清空垃圾桶' }));
  fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: '清空垃圾桶' }));
  expect(await trash.findByText('垃圾桶是空的')).toBeInTheDocument();
  expect(trash.getByRole('button', { name: '清空垃圾桶' })).toBeDisabled();
  fireEvent.click(trash.getByRole('button', { name: '返回歌曲庫' }));
  expect(await screen.findByRole('button', { name: '開啟歌曲：第二首歌曲' })).toBeInTheDocument();
});

it.each(['personal', 'team'] as const)('purges only trashed songs from the chosen %s library', async kind => {
  state.cloud = true;
  state.libraryKind = kind;
  fixture.songs.push({ ...fixture.songs[0], id: 'trashed', title: '舊版歌曲', archivedAt: 42 });
  await mount();
  fireEvent.click(screen.getByRole('button', { name: '歌曲庫操作' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: /垃圾桶/ }));
  const trash = within(screen.getByRole('region', { name: '垃圾桶' }));
  const confirmDeletion = async () => {
    fireEvent.click(trash.getByRole('button', { name: '清空垃圾桶' }));
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: '清空垃圾桶' }));
  };
  if (kind === 'team') {
    state.deleteTeamSongs.mockRejectedValueOnce({ message: 'One or more songs are still referenced by a setlist' });
    await confirmDeletion();
    expect(await screen.findByText(/有歌曲仍用於歌單或分享連結/)).toBeInTheDocument();
    expect(trash.getByText('舊版歌曲')).toBeInTheDocument();
  }
  await confirmDeletion();
  expect(await trash.findByText('垃圾桶是空的')).toBeInTheDocument();
  expect(kind === 'team' ? state.deleteTeamSongs : state.deletePersonalTrashedSongs).toHaveBeenLastCalledWith(kind, ['trashed']);
  expect(kind === 'team' ? state.deletePersonalTrashedSongs : state.deleteTeamSongs).not.toHaveBeenCalled();
});
