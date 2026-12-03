import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { ToastProvider } from './components/Toast';
import { saveNavigationLocation, getNavigationStorageKey } from './lib/setlistNavigationMemory';
import type { Setlist, StoredSong, WorkspaceSnapshot } from './types';
let fixture: WorkspaceSnapshot;
const saveWorkspace = vi.hoisted(() => vi.fn(async (_songs: StoredSong[], _setlists: Setlist[]) => Date.now()));
vi.mock('./lib/auth', () => ({ useSupabaseAuth: () => ({ user: null, session: null, status: 'signed-out', isConfigured: false, signInWithGoogle: vi.fn(), signOut: vi.fn() }) }));
vi.mock('./lib/workspace', async original => ({ ...await original<typeof import('./lib/workspace')>(), loadPersistentWorkspaceSnapshot: async () => fixture,
  persistPersistentWorkspaceSnapshot: saveWorkspace }));
vi.mock('./hooks/useLibraryWorkspaceRefresh', () => ({ useLibraryWorkspaceRefresh: () => false }));
vi.mock('./hooks/useJoinedWorkspaceRefresh', () => ({ useJoinedWorkspaceRefresh: () => false }));
beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  window.matchMedia = vi.fn().mockImplementation(() => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  HTMLElement.prototype.scrollIntoView = vi.fn(); HTMLElement.prototype.scrollTo = vi.fn();
});
beforeEach(() => {
  localStorage.clear();
  saveWorkspace.mockClear();
  const original: StoredSong = { id: 'original', title: '歌曲庫原曲', tempo: 60, currentKey: 'C', originalKey: 'C', timeSignature: '4/4', updatedAt: 1, sections: [{ id: 'verse', title: 'Verse', bars: [{ id: 'bar', chords: ['C'] }] }] };
  const entry = { id: 'entry', setlistId: 'meeting', songId: original.id, songData: { ...original, title: '本次歌單版本', tempo: 92 }, order: 0, sectionOrder: ['verse'] };
  const setlist = { id: 'meeting', name: '共享歌單測試', displayMode: 'chord-movable-key' as const, createdAt: 1, updatedAt: 1, songs: [entry] };
  fixture = { songs: [original], setlists: [setlist], joinedSetlists: [], projects: [], joinedProjects: [], lastSavedAt: 1 };
  saveNavigationLocation(getNavigationStorageKey(null, null), { version: 1, workspaceMode: 'setlists', filter: { kind: 'all' }, parentFilter: { kind: 'all' }, view: 'detail', setlistId: 'meeting', songId: 'entry' });
});
it('opens from the setlist using the arrangement tempo, then exits without changing the chart', async () => {
  render(<MemoryRouter><ToastProvider><App/></ToastProvider></MemoryRouter>);
  const entry = (await screen.findAllByRole('button', { name: '鼓手模式' }))[0];
  fireEvent.click(entry);
  const dialog = await screen.findByRole('dialog', { name: '鼓手模式' });
  expect(within(dialog).getByRole('slider', { name: '節拍器速度 BPM' })).toHaveTextContent('92');
  fireEvent.click(within(dialog).getByRole('button', { name: '增加 1 BPM' }));
  expect(within(dialog).getByRole('slider', { name: '節拍器速度 BPM' })).toHaveTextContent('93');
  fireEvent.click(within(dialog).getByRole('button', { name: '退出鼓手模式' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: '鼓手模式' })).toBeNull());
  expect(document.querySelector<HTMLElement>('[data-app-root]')?.inert).toBe(false);
  fireEvent.click(entry);
  expect(within(await screen.findByRole('dialog', { name: '鼓手模式' })).getByRole('slider', { name: '節拍器速度 BPM' })).toHaveTextContent('92');
  expect(fixture.setlists[0].songs[0].songData?.tempo).toBe(92);
}, 15000);
it('persists the drummer tempo to this setlist chart and reads it back on reopening', async () => {
  const [entry] = fixture.setlists[0].songs;
  fixture.setlists[0].songs.push({ ...entry, id: 'encore', order: 1 });
  render(<MemoryRouter><ToastProvider><App/></ToastProvider></MemoryRouter>);
  const trigger = (await screen.findAllByRole('button', { name: '鼓手模式' }))[0];
  fireEvent.click(trigger);
  const dialog = await screen.findByRole('dialog', { name: '鼓手模式' });
  fireEvent.click(within(dialog).getByRole('button', { name: '增加 1 BPM' }));
  fireEvent.click(within(dialog).getByRole('button', { name: '儲存速度' }));

  await within(dialog).findByText('已儲存 93 BPM 到歌單樂譜');
  expect(within(dialog).queryByRole('button', { name: '儲存速度' })).not.toBeInTheDocument();
  expect(saveWorkspace).toHaveBeenCalled();
  const [sources, lists] = saveWorkspace.mock.lastCall!;
  expect(sources[0].tempo).toBe(60);
  expect(lists[0].songs.map(item => [item.id, item.songData?.tempo])).toEqual([['entry', 93], ['encore', 92]]);
  expect(lists[0].songs[0].songData?.sections).toEqual(lists[0].songs[1].songData?.sections);

  fireEvent.click(within(dialog).getByRole('button', { name: '退出鼓手模式' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: '鼓手模式' })).toBeNull());
  fireEvent.click(trigger);
  const reopened = await screen.findByRole('dialog', { name: '鼓手模式' });
  expect(within(reopened).getByRole('slider', { name: '節拍器速度 BPM' })).toHaveAttribute('aria-valuenow', '93');
  expect(within(reopened).queryByRole('button', { name: '儲存速度' })).not.toBeInTheDocument();
}, 15000);
it('allows a joined read-only setlist to use the metronome without edit permissions', async () => {
  const setlist = fixture.setlists[0];
  fixture = { ...fixture, setlists: [], joinedSetlists: [{ ...setlist, isJoined: true }] };
  render(<MemoryRouter><ToastProvider><App/></ToastProvider></MemoryRouter>);
  fireEvent.click((await screen.findAllByRole('button', { name: '鼓手模式' }))[0]);
  const dialog = within(await screen.findByRole('dialog', { name: '鼓手模式' }));
  expect(dialog.getByRole('button', { name: '播放' })).toBeEnabled();
  expect(dialog.queryByRole('button', { name: '儲存速度' })).toBeNull();
}, 15000);
it('keeps drummer entry and Google sign-in while removing guitarist mode and its saved overlay', async () => {
  localStorage.setItem('chordmaster.guitarist-mode.v1', 'true');
  fixture.setlists[0].songs[0].overrideKey = 'Eb';
  const view = render(<MemoryRouter><ToastProvider><App/></ToastProvider></MemoryRouter>);
  expect((await screen.findAllByRole('button', { name: '鼓手模式' })).length).toBeGreaterThan(0);
  const topbar = within(document.querySelector<HTMLElement>('[data-topbar]')!);
  expect(topbar.getByRole('button', { name: '0' })).toBeInTheDocument();
  expect(document.querySelector('[data-guitarist-mode-toggle]')).toBeNull();
  expect(localStorage.getItem('chordmaster.guitarist-mode.v1')).toBeNull();
  fireEvent.click(screen.getAllByRole('button', { name: /^更多$/ })[0]);
  expect(await screen.findByRole('button', { name: '使用 Google 登入' })).toBeInTheDocument();
  expect(screen.queryByRole('menuitemcheckbox', { name: '吉他手模式' })).toBeNull();
  expect(screen.queryByText('吉他手模式')).toBeNull();
  expect(fixture.setlists[0].songs[0].capo).toBeUndefined();
  view.unmount();
}, 15000);

it.each([true, false])('preserves sidebar expanded=%s across drummer mode and ignores synthetic hover on return', async expanded => {
  render(<MemoryRouter><ToastProvider><App/></ToastProvider></MemoryRouter>);
  const entry = (await screen.findAllByRole('button', { name: '鼓手模式' }))[0];
  const sidebar = document.querySelector<HTMLElement>('[data-sidebar]')!;
  const hoverSurface = sidebar.firstElementChild as HTMLElement;
  vi.spyOn(hoverSurface, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 80, 900));
  if (expanded) fireEvent.mouseEnter(hoverSurface, { clientY: 10 });
  expect(sidebar.dataset.sidebarExpanded).toBe(String(expanded));
  fireEvent.click(entry);
  const dialog = await screen.findByRole('dialog', { name: '鼓手模式' });
  fireEvent.mouseLeave(hoverSurface);
  expect(sidebar.dataset.sidebarExpanded).toBe(String(expanded));
  fireEvent.click(within(dialog).getByRole('button', { name: '退出鼓手模式' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: '鼓手模式' })).toBeNull());
  fireEvent.mouseEnter(hoverSurface, { clientY: 10 });
  expect(sidebar.dataset.sidebarExpanded).toBe(String(expanded));
  fireEvent.mouseMove(hoverSurface, { clientY: 10 });
  expect(sidebar.dataset.sidebarExpanded).toBe('true');
  fireEvent.mouseLeave(hoverSurface);
  expect(sidebar.dataset.sidebarExpanded).toBe('false');
}, 15000);
