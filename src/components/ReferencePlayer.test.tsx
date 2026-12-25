import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Song } from '../types';
import { loadPractice, savePractice, setLoopEnd, setLoopStart, emptyPractice, markerRange, snapRate, stepRate, formatTime } from '../lib/referencePractice';
import ReferencePlayer from './ReferencePlayer';

const VIDEO = 'abcdefghijk';
const song = {
  id: 'song', title: 'Song', originalKey: 'D', currentKey: 'E', tempo: 60.5, timeSignature: '4/4',
  references: { band: { url: `https://youtu.be/${VIDEO}`, key: 'D', bpm: 60.5 } },
  sections: [{ id: 'v', title: 'Verse', bars: [] }, { id: 'c', title: 'Chorus', bars: [] }]
} as unknown as Song;

let frame: Window;
let post: ReturnType<typeof vi.spyOn>;
const commands = (func: string) => post.mock.calls.map(([message]: unknown[]) => JSON.parse(message as string))
  .filter((message: { func?: string }) => message.func === func).map((message: { args: unknown[] }) => message.args);
const report = (info: object, origin = 'https://www.youtube.com', source: Window = frame) => act(() => {
  window.dispatchEvent(new MessageEvent('message', { origin, source, data: JSON.stringify({ event: 'infoDelivery', info }) }));
});
const open = (chart = song) => {
  const view = render(<ReferencePlayer song={chart} currentKey="E" activeKind="band" language="zh" onKindChange={() => {}} onClose={() => {}} />);
  frame = view.container.querySelector('iframe')!.contentWindow!;
  post = vi.spyOn(frame, 'postMessage').mockImplementation(() => {});
  return view;
};
const pass = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

beforeEach(() => { localStorage.clear(); vi.useFakeTimers(); });
afterEach(() => vi.useRealTimers());

it('honours the saved recording start in the toolbar and external fallback', () => {
  const { container } = open({ ...song, references: { band: { url: `https://youtu.be/${VIDEO}?si=share&t=2m5s` } } });
  expect(container.querySelector('iframe')?.src).toContain('start=125');
  pass(8100);
  expect(screen.getByRole('link', { name: '在 YouTube 開啟' })).toHaveAttribute('href', `https://www.youtube.com/watch?v=${VIDEO}&t=125s`);
});

it('only asks for rates YouTube really plays', () => {
  expect(snapRate(61.5 / 60.5)).toBe(1);
  expect(snapRate(0.1)).toBe(0.25);
  expect(stepRate(0.9, 1)).toBe(0.95);
  expect(formatTime(75.25, true)).toBe('1:15.2');
  expect(formatTime(3661)).toBe('1:01:01');
});

it('keeps loop ranges valid and ends a section at the next mark', () => {
  const range = setLoopEnd(setLoopStart(emptyPractice(), 10), 20);
  expect(range).toMatchObject({ a: 10, b: 20 });
  expect(setLoopStart(range, 25)).toMatchObject({ a: 25, b: null });
  expect(setLoopEnd(setLoopStart(emptyPractice(), 10), 10.5).b).toBeNull();
  const markers = [{ id: '1', label: 'V', time: 5 }, { id: '2', label: 'C', time: 30 }];
  expect(markerRange(markers, '1', 60)).toEqual({ a: 5, b: 30 });
  expect(markerRange(markers, '2', 60)).toEqual({ a: 30, b: 60 });
});

it('ignores damaged saved practice data', () => {
  localStorage.setItem('chordmaster.reference-practice.v1', JSON.stringify({ [VIDEO]: { a: 9, b: 3, markers: [null, { id: 'x', label: 'V', time: -1 }] } }));
  expect(loadPractice(VIDEO)).toEqual({ ...emptyPractice(), a: 9 });
  localStorage.setItem('chordmaster.reference-practice.v1', 'broken');
  expect(loadPractice(VIDEO)).toEqual(emptyPractice());
});

it('greets the embed until it answers, then follows its real state', () => {
  open();
  pass(700);
  expect(post.mock.calls.filter(([m]: unknown[]) => JSON.parse(m as string).event === 'listening')).toHaveLength(2);
  report({ playerState: 1, duration: 200, currentTime: 40 }, 'https://evil-youtube.com');
  report({ playerState: 1, duration: 200, currentTime: 40 }, 'https://www.youtube.com', window);
  expect(screen.getByRole('button', { name: '播放' })).toBeInTheDocument();
  report({ playerState: 1, duration: 200, currentTime: 40 });
  expect(screen.getByRole('button', { name: '暫停' })).toBeInTheDocument();
  expect(screen.getByLabelText('播放位置')).toHaveAttribute('aria-valuetext', '0:40 / 3:20');
  expect(screen.getByText('譜面高 2 個半音')).toBeInTheDocument();
});

it('steps the tempo by what YouTube plays and shows the matching BPM', () => {
  open();
  fireEvent.click(screen.getByRole('button', { name: '放慢 5%' }));
  expect(commands('setPlaybackRate')).toEqual([[0.95]]);
  expect(screen.getByText('57.5 BPM')).toBeInTheDocument();
  report({ playerState: 2, duration: 200, currentTime: 0 });
  expect(commands('setPlaybackRate')).toEqual([[0.95], [0.95]]);
});

it('loops A to B, ignores late position reports, and speeds up with the trainer', () => {
  savePractice(VIDEO, { ...emptyPractice(), a: 10, b: 12 });
  open();
  report({ playerState: 1, duration: 200, currentTime: 11, playbackRate: 1 });
  fireEvent.click(screen.getByRole('button', { name: '更多練習設定' }));
  fireEvent.click(screen.getByRole('button', { name: '50%' }));
  report({ playbackRate: 0.5 });
  fireEvent.change(screen.getByLabelText('漸進加速'), { target: { value: '1' } });
  fireEvent.click(screen.getByRole('button', { name: '循環 A–B' }));
  report({ currentTime: 12.05 });
  pass(40);
  expect(commands('seekTo')).toEqual([[10, true]]);
  expect(commands('setPlaybackRate').at(-1)).toEqual([0.55]);
  report({ currentTime: 12.1 });
  pass(40);
  expect(commands('seekTo')).toHaveLength(1);
  // Leaving the range on purpose turns the loop off.
  fireEvent.change(screen.getByLabelText('播放位置'), { target: { value: '50' } });
  expect(screen.getByRole('button', { name: /^循環/ })).toHaveAttribute('aria-pressed', 'false');
});

it('marks chart sections in order, remembers them, and loops one', () => {
  const view = open();
  report({ playerState: 2, duration: 200, currentTime: 5 });
  fireEvent.click(screen.getByRole('button', { name: 'Verse 開始時按這裡' }));
  report({ currentTime: 30 }); pass(600);
  fireEvent.click(screen.getByRole('button', { name: '標記 Chorus' }));
  expect(loadPractice(VIDEO).markers.map(({ label, time }) => [label, time])).toEqual([['Verse', 5], ['Chorus', 30]]);
  view.unmount();
  open();
  fireEvent.click(screen.getByRole('button', { name: '展開播放器' }));
  report({ playerState: 2, duration: 200, currentTime: 0 });
  fireEvent.click(screen.getByRole('button', { name: 'Verse' }));
  expect(commands('seekTo').at(-1)).toEqual([5, true]);
  fireEvent.click(screen.getByRole('button', { name: '循環這段' }));
  expect(loadPractice(VIDEO)).toMatchObject({ a: 5, b: 30 });
  // Choosing another section while looping moves the loop there; flags trim by 0.1 s.
  fireEvent.click(screen.getByRole('button', { name: 'Chorus' }));
  expect(loadPractice(VIDEO)).toMatchObject({ a: 30, b: 200 });
  fireEvent.keyDown(screen.getByRole('slider', { name: '循環起點 A' }), { key: 'ArrowRight' });
  expect(loadPractice(VIDEO).a).toBe(30.1);
});

it('leaves page-turn keys alone and keeps its letters inside the player', () => {
  open();
  report({ playerState: 2, duration: 200, currentTime: 20 });
  const seen = vi.fn();
  window.addEventListener('keydown', seen);
  const play = screen.getByRole('button', { name: '播放' });
  fireEvent.keyDown(play, { key: 'ArrowRight' });
  fireEvent.keyDown(play, { key: 'PageDown' });
  expect(seen).toHaveBeenCalledTimes(2);
  expect(commands('seekTo')).toHaveLength(0);
  fireEvent.keyDown(play, { key: 'l' });
  expect(commands('seekTo')).toEqual([[25, true]]);
  expect(seen).toHaveBeenCalledTimes(2);
  window.removeEventListener('keydown', seen);
});

it('minimizes without replacing the video and explains an embedding refusal', () => {
  const { container } = open();
  const iframe = container.querySelector('iframe');
  fireEvent.click(screen.getByRole('button', { name: '縮小播放器' }));
  expect(container.querySelector('iframe')).toBe(iframe);
  expect(screen.queryByLabelText('播放位置')).toBeNull();
  act(() => { window.dispatchEvent(new MessageEvent('message', { origin: 'https://www.youtube.com', source: frame, data: JSON.stringify({ event: 'onError', info: 150 }) })); });
  expect(screen.getByRole('status')).toHaveTextContent('不允許在其他網站播放');
});

it('estimates the other sections from one mark and follows a correction', () => {
  // 60 BPM in 4/4: 4 bars = 16 s, 8 bars = 32 s.
  const bars = (count: number) => Array.from({ length: count }, (_, i) => ({ id: `b${i}`, chords: ['1'] }));
  const chart = { ...song, tempo: 60, references: { band: { ...song.references!.band, bpm: 60 } },
    sections: [{ id: 'i', title: 'Intro', bars: bars(4) }, { id: 'v', title: 'Verse', bars: bars(8) }, { id: 'c', title: 'Chorus', bars: bars(8) }] } as unknown as Song;
  const { container } = open(chart);
  const strip = () => Array.from(container.querySelectorAll('.reference-section'), node => [node.getAttribute('title'), node.hasAttribute('data-estimated')]);
  report({ playerState: 2, duration: 200, currentTime: 5 });
  expect(strip()).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: 'Intro 開始時按這裡' }));
  expect(strip()).toEqual([['Intro · 0:05', false], ['Verse · 0:21（預估）', true], ['Chorus · 0:53（預估）', true]]);
  expect(loadPractice(VIDEO).markers).toHaveLength(1);
  // Near the estimated Verse, the button offers to correct Verse; Chorus moves with it.
  report({ currentTime: 24 }); pass(600);
  fireEvent.click(screen.getByRole('button', { name: '校正 Verse 起點' }));
  expect(strip()).toEqual([['Intro · 0:05', false], ['Verse · 0:24', false], ['Chorus · 0:56（預估）', true]]);
  fireEvent.click(screen.getByRole('button', { name: '更多練習設定' }));
  fireEvent.click(screen.getByRole('button', { name: '刪除標記 Chorus' }));
  expect(strip()).toHaveLength(2);
  fireEvent.click(screen.getByLabelText('依譜面自動預估其他段落'));
  fireEvent.click(screen.getByLabelText('依譜面自動預估其他段落'));
  expect(strip()).toHaveLength(3);
});

it('loops the section being heard but keeps a range trimmed inside it', () => {
  savePractice(VIDEO, { ...emptyPractice(), a: 8, b: 20, markers: [{ id: '1', label: 'Verse', time: 5 }, { id: '2', label: 'Chorus', time: 30 }] });
  open();
  report({ playerState: 2, duration: 200, currentTime: 10 }); pass(600);
  // The slim bar has the same loop button.
  fireEvent.click(screen.getByRole('button', { name: '循環 A–B' }));
  expect(loadPractice(VIDEO)).toMatchObject({ a: 8, b: 20 });
  fireEvent.click(screen.getByRole('button', { name: '循環中' }));
  report({ currentTime: 40 }); pass(600);
  fireEvent.click(screen.getByRole('button', { name: '循環這段' }));
  expect(loadPractice(VIDEO)).toMatchObject({ a: 30, b: 200 });
});

it('moves between sections from the minimized bar', () => {
  savePractice(VIDEO, { ...emptyPractice(), markers: [{ id: '1', label: 'Verse', time: 5 }, { id: '2', label: 'Chorus', time: 30 }] });
  open();
  report({ playerState: 2, duration: 200, currentTime: 10 }); pass(600);
  expect(screen.getByText('Verse')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '下一段' }));
  expect(commands('seekTo').at(-1)).toEqual([30, true]);
  expect(screen.getByText('Chorus')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '下一段' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: '上一段' }));
  expect(commands('seekTo').at(-1)).toEqual([5, true]);
});

it('keeps the shortcuts after the first-mark button replaces itself', () => {
  open();
  report({ playerState: 1, duration: 200, currentTime: 5 });
  const first = screen.getByRole('button', { name: 'Verse 開始時按這裡' });
  first.focus();
  fireEvent.click(first);
  pass(50);
  fireEvent.keyDown(document.activeElement!, { key: 'k' });
  expect(commands('pauseVideo')).toHaveLength(1);
});

it('gives the score its space back and starts slim for marked songs and performances', () => {
  const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(210);
  const inset = () => document.documentElement.style.getPropertyValue('--reference-inset');
  const player = (performing: boolean) => <ReferencePlayer song={song} currentKey="E" activeKind="band" language="zh" performing={performing} onKindChange={() => {}} onClose={() => {}} />;
  const view = render(player(false));
  expect(inset()).toBe('210px');
  expect(screen.getByLabelText('播放位置')).toBeInTheDocument();
  // Entering performance mode slims it down; it can still be opened by hand.
  view.rerender(player(true));
  expect(screen.queryByLabelText('播放位置')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '展開播放器' }));
  expect(screen.getByLabelText('播放位置')).toBeInTheDocument();
  view.unmount();
  expect(inset()).toBe('');
  savePractice(VIDEO, { ...emptyPractice(), markers: [{ id: '1', label: 'Verse', time: 5 }] });
  render(player(false));
  expect(screen.queryByLabelText('播放位置')).toBeNull();
  height.mockRestore();
});
