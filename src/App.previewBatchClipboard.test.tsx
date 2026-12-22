import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { ToastProvider } from './components/Toast';
import type { WorkspaceSnapshot } from './types';

let fixture: WorkspaceSnapshot;
vi.mock('./lib/auth', () => ({ useSupabaseAuth: () => ({
  user: null, session: null, status: 'signed-out', isConfigured: false,
  signInWithGoogle: vi.fn(), signOut: vi.fn()
}) }));
vi.mock('./lib/workspace', async original => ({
  ...await original<typeof import('./lib/workspace')>(), loadPersistentWorkspaceSnapshot: async () => fixture
}));

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  window.matchMedia = vi.fn().mockImplementation(() => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  HTMLElement.prototype.scrollIntoView = vi.fn();
  HTMLElement.prototype.scrollTo = vi.fn();
});
beforeEach(() => {
  localStorage.clear();
  const song = { id: 'gesture-song', updatedAt: 1, title: '手勢測試', originalKey: 'C' as const, currentKey: 'C' as const,
    timeSignature: '4/4', sections: [{ id: 'verse', title: 'Verse', bars: Array.from({ length: 8 }, (_, i) => ({ id: `bar-${i}`, chords: [['C', 'Dm', 'F', 'G'][i % 4]], rhythm: i % 2 ? 'h h' : 'q q q q', riff: `${i % 7 + 1} 2 3 4` })) }] };
  fixture = { songs: [song], setlists: [{ id: 'set', name: '測試歌單', displayMode: 'chord-movable-key', createdAt: 1, updatedAt: 1,
    songs: [{ id: 'entry', setlistId: 'set', songId: song.id, order: 0, sectionOrder: ['verse'], songData: song }] }],
    projects: [], joinedSetlists: [], joinedProjects: [], lastSavedAt: 1 };
  localStorage.setItem('chordmaster.selected-setlist-id.v1', 'set');
});
afterEach(() => localStorage.clear());


const bar = (i: number) => document.querySelector<HTMLElement>(`[data-preview-hoverable][data-preview-clipboard-bar="bar-${i}"]`)!;
const selection = () => [...document.querySelectorAll<HTMLElement>('[data-preview-selected-bar]')].map(node => node.dataset.previewClipboardBar);
async function start(mode = 'songs') {
  localStorage.setItem('chordmaster.workspace-mode.v1', mode);
  render(<MemoryRouter><ToastProvider><App /></ToastProvider></MemoryRouter>);
  await screen.findAllByRole('heading', { name: /^(?:1\. )?手勢測試$/ });
  await waitFor(() => expect(bar(0)).not.toBeNull());
}

it.each(['songs', 'setlists'])('extends, shrinks and adds ranges in %s', async mode => {
  await start(mode);
  fireEvent.click(bar(0), { metaKey: true });
  fireEvent.click(bar(4), { shiftKey: true });
  expect(selection()).toEqual(['bar-0', 'bar-1', 'bar-2', 'bar-3', 'bar-4']);
  fireEvent.click(bar(2), { shiftKey: true });
  expect(selection()).toEqual(['bar-0', 'bar-1', 'bar-2']);
  fireEvent.click(bar(6), { ctrlKey: true });
  fireEvent.click(bar(7), { ctrlKey: true, shiftKey: true });
  expect(selection()).toEqual(['bar-0', 'bar-1', 'bar-2', 'bar-6', 'bar-7']);
}, 15000);

it.each(['songs', 'setlists'])('duplicates discontinuous bars in score order with one undo in %s', async mode => {
  await start(mode);
  const orderedBars = () => Array.from(document.querySelectorAll<HTMLElement>('[data-preview-hoverable][data-preview-clipboard-bar]'));
  const ids = () => orderedBars().map(node => node.dataset.previewClipboardBar);
  const originals = ids();
  fireEvent.click(bar(3), { metaKey: true });
  fireEvent.click(bar(0), { metaKey: true });
  const modifier = mode === 'songs' ? { metaKey: true } : { ctrlKey: true };
  const input = document.createElement('input');
  document.body.appendChild(input);
  expect(fireEvent.keyDown(input, { key: 'd', ...modifier })).toBe(true);
  input.remove();
  expect(ids()).toEqual(originals);
  fireEvent.keyDown(document.body, { key: 'd', ...modifier });
  const copies = selection();
  expect(copies).toHaveLength(2);
  expect(new Set([...originals, ...copies]).size).toBe(originals.length + 2);
  expect(ids()).toEqual([...originals.slice(0, 4), ...copies, ...originals.slice(4)]);
  for (const [index, sourceIndex] of [0, 3].entries()) {
    const copy = orderedBars()[4 + index];
    const source = bar(sourceIndex);
    expect(copy.querySelector('[data-chord-root]')?.textContent).toBe(source.querySelector('[data-chord-root]')?.textContent);
    expect(copy.querySelector('[data-jianpu-onset="0"]')?.textContent).toBe(source.querySelector('[data-jianpu-onset="0"]')?.textContent);
    expect(within(copy).getAllByRole('button', { name: /Select rhythm note/ })).toHaveLength(
      within(source).getAllByRole('button', { name: /Select rhythm note/ }).length
    );
  }
  fireEvent.click(document.querySelector<HTMLButtonElement>('[data-preview-undo]')!);
  await waitFor(() => expect(ids()).toEqual(originals));
}, 15000);

it('nudges a last offbeat into the next bar and back using that bar’s meter', async () => {
  fixture.songs[0].sections[0].bars[0] = { id: 'bar-0', timeSignature: '3/4', chords: ['C', '', 'G'], chordMarks: { 2: { beatOffset: 0.5 } } };
  fixture.songs[0].sections[0].bars[1] = { id: 'bar-1', timeSignature: '4/4', chords: ['', 'A'] };
  await start();
  const original = () => bar(0).querySelector('[data-move-chord="G"][data-move-beat="2"][data-move-offset="0.5"]');
  const moved = () => bar(1).querySelector('[data-move-chord="G"][data-move-beat="0"][data-move-offset="0"]');
  const capture = () => screen.getByRole('textbox', { name: '和弦直接輸入' });
  fireEvent.click(original()!);
  fireEvent.keyDown(capture(), { key: 'ArrowRight', altKey: true });
  expect(moved()).toBeInTheDocument();
  expect(original()).toBeNull();
  expect(capture()).toHaveValue('G');
  fireEvent.keyDown(capture(), { key: 'ArrowLeft', altKey: true });
  expect(original()).toBeInTheDocument();
  expect(moved()).toBeNull();
  expect(screen.getByRole('button', { name: '第 3 拍反拍', pressed: true })).toBeInTheDocument();
}, 15000);

it('leaves both chords in place when nudging onto an occupied downbeat', async () => {
  fixture.songs[0].sections[0].bars[0] = { id: 'bar-0', chords: ['', '', '', 'G'], chordMarks: { 3: { beatOffset: 0.5 } } };
  await start();
  const original = bar(0).querySelector('[data-move-chord="G"][data-move-offset="0.5"]')!;
  fireEvent.click(original);
  fireEvent.keyDown(screen.getByRole('textbox', { name: '和弦直接輸入' }), { key: 'ArrowRight', altKey: true });
  expect(original).toBeInTheDocument();
  expect(bar(1).querySelector('[data-move-chord="Dm"]')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '第 4 拍反拍', pressed: true })).toBeInTheDocument();
});

it('starts an empty rhythm lane at the chosen written beat in 6/8', async () => {
  fixture.songs[0].sections[0].bars[0] = { id: 'bar-0', timeSignature: '6/8', chords: ['C', '', '', '', 'G', ''] };
  await start();
  fireEvent.click(bar(0).querySelector('[data-move-chord="G"]')!);
  fireEvent.keyDown(screen.getByRole('textbox', { name: '和弦直接輸入' }), { key: 'r', code: 'KeyR', altKey: true });
  fireEvent.keyDown(document.body, { key: '8' });
  expect(bar(0).querySelector('[data-rhythm-cursor-unit="10"]')).toBeInTheDocument();
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1.67');
});

it.each(['小節', '和弦', '節奏', '簡譜'])('copies complete bars once and chooses %s when pasting', async label => {
  fixture.songs[0].sections[0].bars[4] = { id: 'bar-4', chords: ['B7'], rhythm: 'w', riff: '7 7 7 7' };
  await start();
  fireEvent.click(bar(0), { metaKey: true });
  fireEvent.click(bar(1), { shiftKey: true });
  fireEvent.contextMenu(bar(1), { clientX: 150, clientY: 150 });
  expect(screen.queryByRole('menuitem', { name: '複製和弦' })).toBeNull();
  fireEvent.click(screen.getByRole('menuitem', { name: '複製小節' }));
  fireEvent.contextMenu(bar(4), { clientX: 150, clientY: 150 });
  fireEvent.click(screen.getByRole('menuitem', { name: '貼上…' }));
  const group = screen.getByRole('group', { name: '貼上' });
  expect(within(group).getAllByRole('menuitem').map(item => item.textContent)).toEqual(['小節', '和弦', '節奏', '簡譜']);
  expect(screen.getByRole('menuitem', { name: '貼到前方' })).not.toBeDisabled();
  const first = within(group).getByRole('menuitem', { name: '貼上小節' });
  first.focus(); fireEvent.keyDown(first, { key: 'ArrowRight' });
  expect(document.activeElement).toBe(within(group).getByRole('menuitem', { name: '貼上和弦' }));
  fireEvent.click(within(group).getByRole('menuitem', { name: `貼上${label}` }));
  await waitFor(() => expect(selection()).toEqual(['bar-4', 'bar-5']));
  const kind = label === '小節' ? '完整小節' : label;
  expect(await screen.findByText(`已貼上${kind}（2 小節）`)).toBeTruthy();
  expect(bar(4).querySelector('[data-chord-root]')?.textContent).toBe(['小節', '和弦'].includes(label) ? 'C' : 'B');
  expect(within(bar(4)).getAllByRole('button', { name: /Select rhythm note/ })).toHaveLength(['小節', '節奏'].includes(label) ? 4 : 1);
  expect(bar(4).querySelector('[data-jianpu-onset="0"]')?.textContent).toBe(['小節', '簡譜'].includes(label) ? '1' : '7');
}, 15000);

function nativeClipboardEvent(type: 'copy' | 'paste', values: Map<string, string>) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: { getData: (key: string) => values.get(key) ?? '', setData: (key: string, value: string) => values.set(key, value) } });
  fireEvent(window, event);
}

it.each(['songs', 'setlists'])('pastes jianpu into a newly selected range and undoes the whole paste in %s', async mode => {
  const user = userEvent.setup();
  await start(mode);
  await user.keyboard('{Meta>}');
  await user.click(within(bar(0)).getByRole('button', { name: 'Select jianpu note 1 in beat 1' }));
  await user.keyboard('{/Meta}{Shift>}');
  await user.click(within(bar(1)).getByRole('button', { name: 'Select jianpu note 1 in beat 1' }));
  await user.keyboard('{/Shift}');
  expect(selection()).toEqual(['bar-0', 'bar-1']);
  await user.pointer({ target: within(bar(1)).getByRole('button', { name: 'Select jianpu note 1 in beat 1' }), keys: '[MouseRight]' });
  await user.click(screen.getByRole('menuitem', { name: '複製小節' }));

  await user.keyboard('{Meta>}');
  await user.click(within(bar(4)).getByRole('button', { name: 'Select jianpu note 1 in beat 1' }));
  await user.keyboard('{/Meta}{Shift>}');
  await user.click(within(bar(5)).getByRole('button', { name: 'Select jianpu note 1 in beat 1' }));
  await user.keyboard('{/Shift}');
  expect(selection()).toEqual(['bar-4', 'bar-5']);
  await user.pointer({ target: within(bar(5)).getByRole('button', { name: 'Select jianpu note 1 in beat 1' }), keys: '[MouseRight]' });
  await user.click(screen.getByRole('menuitem', { name: '貼上…' }));
  await user.click(screen.getByRole('menuitem', { name: '貼上簡譜' }));

  await waitFor(() => {
    expect(bar(4).querySelector('[data-jianpu-onset="0"]')).toHaveTextContent('1');
    expect(bar(5).querySelector('[data-jianpu-onset="0"]')).toHaveTextContent('2');
  });
  expect(selection()).toEqual(['bar-4', 'bar-5']);
  expect(bar(4).querySelector('[data-chord-root]')).toHaveTextContent('C');
  expect(within(bar(5)).getAllByRole('button', { name: /Select rhythm note/ })).toHaveLength(2);
  fireEvent.click(document.querySelector<HTMLButtonElement>('[data-preview-undo]')!);
  await waitFor(() => {
    expect(bar(4).querySelector('[data-jianpu-onset="0"]')).toHaveTextContent('5');
    expect(bar(5).querySelector('[data-jianpu-onset="0"]')).toHaveTextContent('6');
  });
}, 15000);

it('reports the actual copied and selected counts without changing any jianpu when they differ', async () => {
  await start();
  fireEvent.click(bar(1), { metaKey: true });
  fireEvent.click(bar(3), { shiftKey: true });
  fireEvent.contextMenu(bar(3));
  fireEvent.click(screen.getByRole('menuitem', { name: '複製小節' }));
  fireEvent.click(bar(4), { metaKey: true });
  fireEvent.click(bar(7), { shiftKey: true });
  fireEvent.contextMenu(bar(7));
  fireEvent.click(screen.getByRole('menuitem', { name: '貼上…' }));
  fireEvent.click(screen.getByRole('menuitem', { name: '貼上簡譜' }));
  expect(await screen.findByText('已複製 3 小節，目前選取 4 小節，尚未貼上。請選取相同數量，或只選起始小節。')).toBeInTheDocument();
  expect(screen.queryByText(/已貼上簡譜/)).not.toBeInTheDocument();
  for (const i of [4, 5, 6]) expect(bar(i).querySelector('[data-jianpu-onset="0"]')).toHaveTextContent(String(i + 1));
  expect(bar(7).querySelector('[data-jianpu-onset="0"]')).toHaveTextContent('1');
});

it('reports unchanged jianpu instead of a successful paste when pasting onto the copied range', async () => {
  await start();
  fireEvent.click(bar(0), { metaKey: true });
  fireEvent.click(bar(1), { shiftKey: true });
  fireEvent.contextMenu(bar(1));
  fireEvent.click(screen.getByRole('menuitem', { name: '複製小節' }));
  fireEvent.contextMenu(bar(1));
  fireEvent.click(screen.getByRole('menuitem', { name: '貼上…' }));
  fireEvent.click(screen.getByRole('menuitem', { name: '貼上簡譜' }));
  expect(await screen.findByText('所選小節的簡譜與複製內容相同，未變更。')).toBeInTheDocument();
  expect(screen.queryByText(/已貼上簡譜/)).not.toBeInTheDocument();
  expect(document.querySelector('[data-preview-undo]')).toBeDisabled();
});

it.each(['songs', 'setlists'])('deletes the right-clicked bar outside the selection and restores it with undo in %s', async mode => {
  await start(mode);
  fireEvent.click(bar(0), { metaKey: true });
  fireEvent.click(bar(1), { shiftKey: true });
  fireEvent.contextMenu(bar(4), { clientX: 150, clientY: 150 });
  fireEvent.click(screen.getByRole('menuitem', { name: '刪除小節' }));
  await waitFor(() => expect(bar(4)).toBeNull());
  expect(bar(0)).not.toBeNull();
  expect(bar(1)).not.toBeNull();
  expect(bar(5)).not.toBeNull();
  expect(selection()).toEqual([]);
  expect(screen.queryByRole('menu')).toBeNull();
  fireEvent.click(document.querySelector<HTMLButtonElement>('[data-preview-undo]')!);
  await waitFor(() => expect(bar(4)).not.toBeNull());
  expect(bar(4).querySelector('[data-chord-root]')?.textContent).toBe('C');
}, 15000);

it('deletes a selected range as one undoable action from the context menu', async () => {
  await start();
  fireEvent.click(bar(1), { metaKey: true });
  fireEvent.click(bar(3), { shiftKey: true });
  fireEvent.contextMenu(bar(2), { clientX: 150, clientY: 150 });
  fireEvent.click(screen.getByRole('menuitem', { name: '刪除選取小節' }));
  await waitFor(() => expect([bar(1), bar(2), bar(3)]).toEqual([null, null, null]));
  expect(bar(0)).not.toBeNull();
  expect(bar(4)).not.toBeNull();
  fireEvent.click(document.querySelector<HTMLButtonElement>('[data-preview-undo]')!);
  await waitFor(() => expect([bar(1), bar(2), bar(3)].every(Boolean)).toBe(true));
}, 15000);

it('fits the fifth bar on the previous line and advances to the next section', async () => {
  const sections = fixture.songs[0].sections;
  sections.push({ id: 'chorus', title: 'Chorus', bars: sections[0].bars.splice(5) });
  await start();
  const row = (index: number) => bar(index).closest('[data-rhythm-measure-row]');
  const chord = (index: number) => bar(index).querySelector('[data-chord-root]');
  expect(row(4)).not.toBe(row(3));
  fireEvent.contextMenu(bar(4), { clientX: 150, clientY: 150 });
  fireEvent.click(screen.getByRole('menuitem', { name: '併入上一行' }));
  expect(row(4)).toBe(row(3));
  expect(row(5)).not.toBe(row(4));
  expect(chord(4)).toHaveTextContent('C');

  fireEvent.click(bar(4).querySelector('[data-move-chord="C"]')!);
  fireEvent.keyDown(screen.getByRole('textbox', { name: '和弦直接輸入' }), { key: 'Enter' });
  expect(bar(5)).toHaveAttribute('data-preview-active-bar');
  expect(row(4)).toBe(row(3));
}, 15000);

it('opens paste choices before modifying data, supports Escape, and reuses the full copy for different lanes', async () => {
  await start();
  fireEvent.click(bar(0), { metaKey: true });
  const clipboard = new Map<string, string>();
  nativeClipboardEvent('copy', clipboard);
  expect(clipboard.get('text/plain')).toContain('q q q q');
  expect(clipboard.get('text/plain')).toContain('1 2 3 4');
  fireEvent.contextMenu(bar(5), { clientX: 150, clientY: 150 });
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
  nativeClipboardEvent('paste', clipboard);
  const menu = screen.getByRole('menu', { name: '選擇貼上內容' });
  expect(within(bar(5)).getAllByRole('button', { name: /Select rhythm note/ })).toHaveLength(2);
  const cancel = within(menu).getByRole('button', { name: '取消貼上' });
  expect(cancel).toHaveAttribute('aria-keyshortcuts', 'Escape');
  fireEvent.keyDown(cancel, { key: 'Escape' });
  expect(screen.queryByRole('menu', { name: '選擇貼上內容' })).toBeNull();
  nativeClipboardEvent('paste', clipboard);
  fireEvent.click(screen.getByRole('menuitem', { name: '貼上節奏' }));
  expect(within(bar(5)).getAllByRole('button', { name: /Select rhythm note/ })).toHaveLength(4);
  expect(bar(5).querySelector('[data-chord-root]')?.textContent).toBe('D');
  expect(bar(5).querySelector('[data-jianpu-onset="0"]')?.textContent).toBe('6');
  nativeClipboardEvent('paste', clipboard);
  fireEvent.click(screen.getByRole('menuitem', { name: '貼上簡譜' }));
  expect(bar(5).querySelector('[data-jianpu-onset="0"]')?.textContent).toBe('1');
  expect(bar(5).querySelector('[data-chord-root]')?.textContent).toBe('D');
}, 15000);

it('uses a normally clicked bar as the Shift anchor and keeps that anchor on repeated range changes', async () => {
  await start();
  fireEvent.click(bar(2).querySelector<HTMLElement>('[data-preview-hover-field="jianpu"]')!);
  await waitFor(() => expect(document.querySelector('[data-preview-bar-editor]')).not.toBeNull());
  fireEvent.click(bar(5), { shiftKey: true });
  expect(selection()).toEqual(['bar-2', 'bar-3', 'bar-4', 'bar-5']);
  fireEvent.click(bar(0), { shiftKey: true });
  expect(selection()).toEqual(['bar-0', 'bar-1', 'bar-2']);
}, 15000);

it.each(['songs', 'setlists'])('moves a chart-selected additional 3& onto beat 3 with one undo in %s', async mode => {
  fixture.songs[0].sections[0].bars[0] = {id: 'bar-0', chords: [],
    chordSubdivisions: [{beat: 2, offset: 0.5, chord: 'G/B'}]};
  await start(mode);
  const chartChord = (offset: number) => bar(0).querySelector<HTMLElement>(
    `[data-move-chord="G/B"][data-move-beat="2"][data-move-offset="${offset}"]`);
  fireEvent.click(chartChord(0.5)!);
  expect(screen.getByRole('button', {name: '第 3 拍反拍', pressed: true})).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', {name: '移到第 3 拍'}));
  expect(chartChord(0)).toBeInTheDocument();
  expect(chartChord(0.5)).toBeNull();
  expect(screen.getByRole('button', {name: '第 3 拍正拍', pressed: true})).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', {name: 'Undo'}));
  expect(chartChord(0.5)).toBeInTheDocument();
  expect(chartChord(0)).toBeNull();
}, 15000);

it('retains chord and rhythm selection across the subdivision editor and mode switches', async () => {
  fixture.songs[0].sections[0].bars[0] = { id: 'bar-0', chords: ['Gmaj7', '/', 'G', 'G/B'], rhythm: 'e3r e q e e q', chordSubdivisions: [{ beat: 2, offset: .5, chord: 'Am' }] };
  await start();
  fireEvent.click(bar(0).querySelector('[data-chord-event-position="3"]')!);
  const selected = () => bar(0).querySelector('.preview-section-active-chord');
  expect(selected()).toHaveAttribute('data-preview-slot-index', '2');
  const toggle = screen.getByRole('button', { name: '拍內和弦與休止' });
  fireEvent.click(toggle);
  fireEvent.click(toggle);
  expect(selected()).toHaveAttribute('data-preview-slot-index', '2');
  fireEvent.click(screen.getByRole('button', { name: '切換到節奏' }));
  fireEvent.click(within(bar(0)).getByRole('button', { name: 'Select rhythm note 4' }));
  const cursor = bar(0).querySelector('[data-rhythm-cursor-unit]')?.getAttribute('data-rhythm-cursor-unit');
  fireEvent.click(screen.getByRole('button', { name: '切換到和弦' }));
  fireEvent.click(screen.getByRole('button', { name: '拍內和弦與休止' }));
  fireEvent.click(screen.getByRole('button', { name: '拍內和弦與休止' }));
  expect(selected()).toHaveAttribute('data-preview-slot-index', '2');
  fireEvent.click(screen.getByRole('button', { name: '切換到節奏' }));
  expect(bar(0).querySelector('[data-rhythm-cursor-unit]')).toHaveAttribute('data-rhythm-cursor-unit', cursor);
  expect(within(bar(0)).getByRole('button', { name: 'Select rhythm note 4' })).toHaveAttribute('aria-pressed', 'true');
}, 15000);

it('keeps the rhythm triangle and selection on the edited note when stepping its duration', async () => {
  fixture.songs[0].sections[0].bars[0].rhythm = 'q e ex q';
  await start();
  const selectedNote = () => within(bar(0)).getByRole('button', { name: 'Select rhythm note 2' });
  const triangle = () => bar(0).querySelector('[data-preview-notation-cursor-caret]');
  fireEvent.click(selectedNote());

  fireEvent.keyDown(document.body, { key: 'ArrowUp' });
  expect(selectedNote()).toHaveAttribute('aria-pressed', 'true');
  expect(triangle()).toHaveAttribute('data-rhythm-cursor-unit', '4');
  expect(triangle()).toHaveStyle({ left: '37.5%' });

  fireEvent.keyDown(document.body, { key: 'ArrowDown' });
  expect(selectedNote()).toHaveAttribute('aria-pressed', 'true');
  expect(triangle()).toHaveAttribute('data-rhythm-cursor-unit', '4');
  expect(triangle()).toHaveStyle({ left: '31.25%' });
}, 15000);

it.each([
  ['h h', 2, '8', ['50%', '25%', '12.5%']],
  ['w', 1, '0', ['100%', '50%', '25%']],
  ['q q', 2, '4', ['25%', '12.5%', '6.25%']]
] as const)('selects the last written rhythm after returning to a bar with %s', async (rhythm, noteNumber, onset, [startWidth, ...shorterWidths]) => {
  fixture.songs[0].sections[0].bars[0].rhythm = rhythm;
  await start();
  const note = () => within(bar(0)).getByRole('button', { name: `Select rhythm note ${noteNumber}` });
  const caret = (barIndex: number) => bar(barIndex).querySelector('[data-rhythm-cursor-unit]');

  fireEvent.click(note());
  fireEvent.keyDown(document.body, { key: 'Enter' });
  expect(caret(1)).toHaveAttribute('data-rhythm-cursor-unit', '0');

  fireEvent.keyDown(document.body, { key: 'ArrowLeft' });
  expect(caret(1)).not.toBeInTheDocument();
  expect(caret(0)).toHaveAttribute('data-rhythm-cursor-unit', onset);
  expect(note()).toHaveAttribute('aria-pressed', 'true');
  expect(note()).toHaveStyle({ width: startWidth });

  for (const width of shorterWidths) {
    fireEvent.keyDown(document.body, { key: 'ArrowDown' });
    expect(caret(0)).toHaveAttribute('data-rhythm-cursor-unit', onset);
    expect(note()).toHaveAttribute('aria-pressed', 'true');
    expect(note()).toHaveStyle({ width });
  }
}, 15000);

it('returns to the last written rhythm in the same auxiliary voice across measures', async () => {
  const bars = fixture.songs[0].sections[0].bars;
  bars[0].rhythmVoices = [{ id: 'first-kick', label: 'Kick', rhythm: 'qx q qx' }];
  bars[1].rhythmVoices = [{ id: 'next-kick', label: 'Kick', rhythm: 'q' }];
  await start();
  const firstVoice = () => bar(0).querySelector<HTMLElement>('[data-rhythm-voice="first-kick"]')!;
  const lastNote = () => within(firstVoice()).getByRole('button', { name: 'Select rhythm note 2' });
  fireEvent.click(lastNote());
  fireEvent.keyDown(document.body, { key: 'Enter' });
  expect(bar(1).querySelector('[data-rhythm-voice="next-kick"] [data-rhythm-cursor-unit]'))
    .toHaveAttribute('data-rhythm-cursor-unit', '0');

  fireEvent.keyDown(document.body, { key: 'ArrowLeft' });
  expect(firstVoice().querySelector('[data-rhythm-cursor-unit]')).toHaveAttribute('data-rhythm-cursor-unit', '4');
  expect(lastNote()).toHaveAttribute('aria-pressed', 'true');
  fireEvent.keyDown(document.body, { key: 'ArrowDown' });
  expect(lastNote()).toHaveStyle({ width: '12.5%' });
  expect(bar(0).querySelector('[data-rhythm-voice="primary"] [data-rhythm-cursor-unit]')).toBeNull();
}, 15000);

it.each(['songs', 'setlists'])('inserts multiple blank bars with a single undo in %s', async mode => {
  await start(mode);
  const order = () => [...document.querySelectorAll<HTMLElement>('[data-preview-clipboard-bar]')].map(node => node.dataset.previewClipboardBar);
  const original = order();
  fireEvent.contextMenu(bar(0), { clientX: 150, clientY: 150 });
  fireEvent.click(screen.getByRole('menuitem', { name: '插入多小節…' }));
  const input = screen.getByRole('textbox', { name: '小節數量' });
  expect(input).toHaveValue('4');
  fireEvent.change(input, { target: { value: '0' } });
  expect(screen.getByRole('menuitem', { name: '在後面插入小節' })).toBeDisabled();
  fireEvent.click(screen.getByRole('menuitemradio', { name: '8' }));
  expect(input).toHaveValue('8');
  fireEvent.change(input, { target: { value: '3' } });
  const before = mode === 'songs';
  fireEvent.click(screen.getByRole('menuitem', { name: before ? '在前面插入 3 小節' : '在後面插入 3 小節' }));
  const updated = order();
  const inserted = updated.splice(before ? 0 : 1, 3);
  expect(new Set(inserted).size).toBe(3);
  expect(updated).toEqual(original);
  expect(document.querySelectorAll('[data-preview-selected-bar]')).toHaveLength(3);
  fireEvent.click(document.querySelector<HTMLButtonElement>('[data-preview-undo]')!);
  await waitFor(() => expect(order()).toEqual(original));
}, 20000);

it.each(['songs', 'setlists'])('inserts one blank bar before the right-clicked bar and restores it with undo in %s', async mode => {
  await start(mode);
  const originalOrder = [...document.querySelectorAll<HTMLElement>('[data-preview-clipboard-bar]')].map(node => node.dataset.previewClipboardBar);
  fireEvent.contextMenu(bar(0), { clientX: 150, clientY: 150 });
  expect(screen.queryByRole('group', { name: '貼上' })).toBeNull();
  expect(screen.queryByRole('menuitem', { name: '清除房子' })).toBeNull();
  fireEvent.click(screen.getByRole('menuitem', { name: '在前面插入一小節' }));
  const inserted = document.querySelector<HTMLElement>('[data-preview-selected-bar]')!;
  expect(inserted).not.toBeNull();
  expect(inserted.querySelector('[data-chord-root]')).toBeNull();
  expect([...document.querySelectorAll<HTMLElement>('[data-preview-clipboard-bar]')].slice(1).map(node => node.dataset.previewClipboardBar)).toEqual(originalOrder);
  expect(bar(0).querySelector('[data-chord-root]')?.textContent).toBe('C');
  fireEvent.click(document.querySelector<HTMLButtonElement>('[data-preview-undo]')!);
  await waitFor(() => expect([...document.querySelectorAll<HTMLElement>('[data-preview-clipboard-bar]')].map(node => node.dataset.previewClipboardBar)).toEqual(originalOrder));
}, 15000);

it.each(['songs', 'setlists'])('inserts a section before the first label, opens naming, and preserves the original score in %s', async mode => {
  await start(mode);
  fireEvent.click(screen.getByRole('button', { name: '開啟段落操作 Verse' }));
  fireEvent.click(await screen.findByRole('button', { name: '在前面插入段落' }));
  const input = await screen.findByRole('textbox', { name: '段落名稱' });
  fireEvent.change(input, { target: { value: 'Intro' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  await waitFor(() => expect(screen.getByRole('button', { name: '開啟段落操作 Intro' })).toBeInTheDocument());
  const labels = screen.getAllByRole('button', { name: /^開啟段落操作 / }).map(node => node.getAttribute('aria-label'));
  expect(labels).toEqual(['開啟段落操作 Intro', '開啟段落操作 Verse']);
  expect(bar(0).querySelector('[data-chord-root]')?.textContent).toBe('C');
  expect(fixture.songs[0].sections).toHaveLength(1);
}, 15000);

it('inserts a section before its displayed target in a reordered setlist', async () => {
  const song = fixture.setlists[0].songs[0].songData!;
  song.sections.push({ id: 'chorus', title: 'Chorus', bars: [{ id: 'chorus-bar', chords: ['G'] }] });
  fixture.setlists[0].songs[0].sectionOrder = ['chorus', 'verse'];
  await start('setlists');
  fireEvent.click(screen.getByRole('button', { name: '開啟段落操作 Verse' }));
  fireEvent.click(await screen.findByRole('button', { name: '在前面插入段落' }));
  const input = await screen.findByRole('textbox', { name: '段落名稱' });
  fireEvent.change(input, { target: { value: 'Intro' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  await waitFor(() => expect(screen.getAllByRole('button', { name: /^開啟段落操作 / }).map(node => node.getAttribute('aria-label'))).toEqual(['開啟段落操作 Chorus', '開啟段落操作 Intro', '開啟段落操作 Verse']));
}, 15000);

it('opens ending options only on request and returns keyboard focus to the parent action', async () => {
  await start();
  fireEvent.contextMenu(bar(0), { clientX: 150, clientY: 150 });
  fireEvent.click(screen.getByRole('menuitem', { name: '房子…' }));
  expect(screen.getByRole('menuitem', { name: '返回小節操作' })).toHaveAttribute('aria-keyshortcuts', 'Escape ArrowLeft');
  expect(screen.getByRole('menuitem', { name: '清除房子' })).toBeInTheDocument();
  fireEvent.keyDown(screen.getByRole('menuitem', { name: '1' }), { key: 'Escape' });
  expect(screen.getByRole('menuitem', { name: '房子…' })).toHaveFocus();
  fireEvent.click(screen.getByRole('menuitem', { name: '房子…' }));
  fireEvent.click(screen.getByRole('menuitem', { name: '1' }));
  expect(screen.queryByRole('menu')).toBeNull();
  expect(bar(0)).toHaveTextContent('1');
}, 15000);

it.each(['songs', 'setlists'])('keeps an inserted section when naming is cancelled and removes it with one undo in %s', async mode => {
  await start(mode);
  fireEvent.click(screen.getByRole('button', { name: '開啟段落操作 Verse' }));
  fireEvent.click(await screen.findByRole('button', { name: '在前面插入段落' }));
  fireEvent.click(await screen.findByRole('button', { name: '取消段落名稱編輯' }));
  expect(screen.getAllByRole('button', { name: /^開啟段落操作 / }).map(node => node.getAttribute('aria-label'))).toEqual(['開啟段落操作 新段落', '開啟段落操作 Verse']);
  fireEvent.click(document.querySelector<HTMLButtonElement>('[data-preview-undo]')!);
  await waitFor(() => expect(screen.queryByRole('button', { name: '開啟段落操作 新段落' })).toBeNull());
  expect(bar(0).querySelector('[data-chord-root]')?.textContent).toBe('C');
}, 15000);

it('inserts before a bar inside a draft without losing input and supports draft undo and cancel', async () => {
  await start();
  fireEvent.click(bar(0).querySelector<HTMLElement>('[data-preview-slot-index="0"]')!);
  fireEvent.change(await screen.findByRole('textbox', { name: '和弦直接輸入' }), { target: { value: 'Em7' } });
  fireEvent.contextMenu(bar(0));
  fireEvent.click(screen.getByRole('menuitem', { name: '在前面插入一小節' }));
  expect(document.querySelectorAll('[data-preview-clipboard-bar]')).toHaveLength(9);
  expect(bar(0)).toHaveTextContent('Em7');
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(document.querySelectorAll('[data-preview-clipboard-bar]')).toHaveLength(8);
  expect(bar(0)).toHaveTextContent('Em7');
  fireEvent.click(screen.getByRole('button', { name: '取消編輯' }));
  expect(bar(0).querySelector('[data-chord-root]')?.textContent).toBe('C');
}, 15000);

it.each(['songs', 'setlists'])('moves into the next measure, deletes only the chord, and undoes both steps in %s', async mode => {
  const bars = fixture.songs[0].sections[0].bars;
  bars[0].chords = ['C', '', '', 'Am'];
  bars[1].chords = [];
  await start(mode);
  const chord = (i: number) => bar(i).querySelector<HTMLElement>('[data-move-chord="Am"]');
  fireEvent.keyDown(chord(0)!, { key: 'ArrowRight' });
  await waitFor(() => expect(chord(1)).toHaveAttribute('data-move-beat', '0'));
  expect(chord(0)).toBeNull();
  fireEvent.keyDown(chord(1)!, { key: 'Delete' });
  await waitFor(() => expect(chord(1)).toBeNull());
  fireEvent.click(await screen.findByRole('button', { name: '撤銷' }));
  await waitFor(() => expect(chord(1)).toBeTruthy());
  fireEvent.click(document.querySelector<HTMLButtonElement>('[data-preview-undo]')!);
  await waitFor(() => expect(chord(0)).toHaveAttribute('data-move-beat', '3'));
  expect(chord(1)).toBeNull();
}, 15000);

it.each(['songs', 'setlists'])('moves a suggested chord in all matching pending bars with a single undo in %s', async mode => {
  const bars = fixture.songs[0].sections[0].bars;
  bars[0] = { id: 'bar-0', chords: ['D/F#', '/', 'G', '/'] };
  for (const i of [1, 2]) bars[i] = { id: `bar-${i}`, chords: ['D/F#', 'G'], chordTimingUnspecified: true };
  bars[3] = { id: 'bar-3', chords: ['G', 'D/F#'], chordTimingUnspecified: true };
  bars[4] = { id: 'bar-4', chords: ['C', 'Am', 'G'], chordTimingUnspecified: true };
  await start(mode);
  for (const i of [1, 2, 3]) {
    expect(bar(i)).not.toHaveTextContent('建議拍位');
    expect(bar(i).querySelector('.timing-review-action')).toBeNull();
  }
  expect(within(bar(4)).getByRole('button', { name: /核對拍位/ })).toBeInTheDocument();
  const chord = bar(1).querySelector<HTMLElement>('[data-move-chord="G"][data-move-beat="2"]')!;
  fireEvent.keyDown(chord, { key: 'ArrowRight' });
  await waitFor(() => expect(bar(2).querySelector('[data-move-chord="G"][data-move-beat="3"]')).toBeInTheDocument());
  expect(bar(0).querySelector('[data-move-chord="G"][data-move-beat="2"]')).toBeInTheDocument();
  expect(bar(3).querySelector('[data-timing-review]')).toBeInTheDocument();
  fireEvent.click(document.querySelector<HTMLButtonElement>('[data-preview-undo]')!);
  await waitFor(() => expect(bar(1).querySelector('[data-timing-review]')).toBeInTheDocument());
  expect(bar(2).querySelector('[data-timing-review]')).toBeInTheDocument();
}, 15000);

it('nudges a focused 3& chord onto beat 3 downbeat and 4& across into bar 2 beat 1 with Alt+Arrow keys', async () => {
  const bars = fixture.songs[0].sections[0].bars;
  bars[0] = { id: 'bar-0', chords: ['C', '', '', ''], chordSubdivisions: [{ beat: 2, offset: 0.5, chord: 'G' }, { beat: 3, offset: 0.5, chord: 'F' }] };
  bars[1] = { id: 'bar-1', chords: [], chordSubdivisions: [{ beat: 0, offset: 0.5, chord: 'Am' }] };
  await start('songs');

  const gOff = bar(0).querySelector<HTMLElement>('[data-move-chord="G"][data-move-beat="2"][data-move-offset="0.5"]')!;
  fireEvent.keyDown(gOff, { key: 'ArrowLeft', altKey: true });
  await waitFor(() => expect(bar(0).querySelector('[data-move-chord="G"][data-move-beat="2"][data-move-offset="0"]')).toBeInTheDocument());

  const fOff = bar(0).querySelector<HTMLElement>('[data-move-chord="F"][data-move-beat="3"][data-move-offset="0.5"]')!;
  fireEvent.keyDown(fOff, { key: 'ArrowRight', altKey: true });
  await waitFor(() => expect(bar(1).querySelector('[data-move-chord="F"][data-move-beat="0"][data-move-offset="0"]')).toBeInTheDocument());
  expect(bar(0).querySelector('[data-move-chord="F"]')).toBeNull();
  const movedF = bar(1).querySelector<HTMLElement>('[data-move-chord="F"]')!;
  fireEvent.keyDown(movedF, { key: 'ArrowRight', altKey: true });
  expect(movedF).toHaveAttribute('data-move-offset', '0');
  expect(bar(1).querySelector('[data-move-chord="Am"]')).toHaveAttribute('data-move-offset', '0.5');
}, 15000);

it.each(['songs', 'setlists'])('resolves the title and a single review note independently in %s', async mode => {
  const song = fixture.songs[0];
  song.title = '手勢測試（手寫版）（待人工）';
  song.sections[0].bars[0].annotation = '樂隊進。待檢查：何時進副歌？';
  song.sections[0].bars[1].annotation = '待確認：末拍要延長嗎？';
  localStorage.setItem('chordmaster.workspace-mode.v1', mode);
  render(<MemoryRouter><ToastProvider><App /></ToastProvider></MemoryRouter>);
  const checkbox = await screen.findByRole('checkbox', { name: /完成人工覆核/ });
  const note = await within(bar(0)).findByRole('button', { name: '待檢查：何時進副歌？' });
  expect(note.getAttribute('aria-keyshortcuts')?.split(' ')).toContain('Delete');
  expect(note).not.toHaveAttribute('title');
  fireEvent.keyDown(note, { key: 'Delete' });
  await waitFor(() => expect(bar(0).querySelector('[data-score-field="annotation"]')).toHaveTextContent(/^樂隊進。$/));
  expect(checkbox).toBeInTheDocument();
  expect(bar(1)).toHaveTextContent('待確認：末拍要延長嗎？');
  fireEvent.click(await screen.findByRole('button', { name: '撤銷' }));
  expect(await within(bar(0)).findByRole('button', { name: '待檢查：何時進副歌？' })).toBeInTheDocument();
  fireEvent.click(checkbox);
  await waitFor(() => expect(screen.queryByRole('checkbox', { name: /完成人工覆核/ })).toBeNull());
  expect(screen.getByRole('heading', { level: 1, name: /手勢測試（手寫版）$/ })).toBeInTheDocument();
  expect(bar(0)).toHaveTextContent('待檢查：何時進副歌？');
}, 15000);

it.each(['songs', 'setlists'])('removes only the right-clicked question and restores it with undo in %s', async mode => {
  const first = '待確認：速度有變嗎？';
  const second = '待檢查：何時進副歌？';
  fixture.songs[0].sections[0].bars[0].annotation = `樂隊進。
${first}
${second}`;
  await start(mode);
  const note = within(bar(0)).getByRole('button', { name: second });
  fireEvent.keyDown(note, { key: 'F10', shiftKey: true });
  const item = screen.getByRole('menuitem', { name: '刪除標註' });
  expect(item).toHaveFocus();
  fireEvent.keyDown(item, { key: 'Escape' });
  expect(note).toHaveFocus();
  expect(screen.queryByRole('menu')).toBeNull();
  fireEvent.contextMenu(note, { clientX: 100, clientY: 160 });
  expect(screen.getAllByRole('menuitem')).toHaveLength(1);
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole('menu')).toBeNull();
  fireEvent.contextMenu(note, { clientX: 100, clientY: 160 });
  fireEvent.click(screen.getByRole('menuitem', { name: '刪除標註' }));
  await waitFor(() => expect(within(bar(0)).queryByRole('button', { name: second })).toBeNull());
  expect(bar(0)).toHaveTextContent('樂隊進。');
  expect(within(bar(0)).getByRole('button', { name: first })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '撤銷' }));
  expect(await within(bar(0)).findByRole('button', { name: second })).toBeInTheDocument();
}, 15000);
