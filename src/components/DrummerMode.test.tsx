import React from 'react';
import { act, createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DrummerMode, { type DrummerSession } from './DrummerMode';
import type { Song } from '../types';
import type { MidiEvents } from '../lib/midiInput';
import { MIDI_PROFILE_KEY } from '../lib/drummerMidi';
const audio = vi.hoisted(() => ({ start: vi.fn(), prepare: vi.fn(async () => {}), stop: vi.fn(), update: vi.fn(), playing: false, starting: false, beat: -1, notice: null }));
const fullscreen = vi.hoisted(() => ({ requestFullscreen: vi.fn(), exitFullscreen: vi.fn(), canRequestFullscreen: false, isFullscreen: false }));
vi.mock('../hooks/useMetronome', () => ({ useMetronome: () => audio }));
vi.mock('../hooks/usePerformanceFullscreen', () => ({ usePerformanceFullscreen: () => fullscreen }));
vi.mock('./ChordSheet', () => ({ default: ({ song, setlistSongNumber }: { song: Song; setlistSongNumber?: number }) => <div data-testid="chart" data-song-number={setlistSongNumber}>{song.title}{song.title === "雙頁" && <><div data-print-page>第一頁內容</div><div data-print-page>第二頁內容</div></>}</div> }));
const song = (title: string, tempo?: number, timeSignature = '4/4'): Song => ({ title, tempo, timeSignature, originalKey: 'C', currentKey: 'C', sections: [] });
const session: DrummerSession = { name: '測試歌單', initialId: 'a', entries: [{ id: 'a', song: song('第一首', 72) }, { id: 'b', song: song('第二首', 110) }, { id: 'c', song: song('未定速度') }, { id: 'd', song: song('第一首', 72) }] };
const tempo = () => screen.getByRole('slider', { name: '節拍器速度 BPM' });
const tempoInput = () => screen.getByRole('textbox', { name: '速度（BPM）' });
function openSoundSettings() { fireEvent.click(screen.getByRole('button', { name: '節拍器設定' })); }
function closeSoundSettings() { fireEvent.click(screen.getByRole('button', { name: '關閉節拍器設定' })); }
function controlPointer(button: HTMLElement, type: 'pointerDown' | 'pointerUp' | 'pointerCancel' | 'lostPointerCapture', overrides: Record<string, unknown> = {}) {
  const event = createEvent[type](button, { bubbles: true, cancelable: true });
  Object.defineProperties(event, Object.fromEntries(Object.entries({ pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0, ...overrides }).map(([key, value]) => [key, { value }])));
  fireEvent(button, event);
}
const songs = () => within(screen.getByRole('region', { name: '鼓手歌單' }));
function mount(value = session) { return render(<DrummerMode {...value} language="zh" onClose={vi.fn()}/>); }
beforeEach(() => {
  localStorage.clear(); vi.clearAllMocks(); audio.start.mockResolvedValue(true); fullscreen.isFullscreen = false; audio.playing = false; audio.starting = false;
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
});
afterEach(() => vi.unstubAllGlobals());
describe('drummer session controls', () => {
  it.each(['{Enter}', '[Space]'])('saves the adjusted BPM with %s while the current song keeps playing', async key => {
    const user = userEvent.setup();
    saveKeyboardControls({ ...keyboardControls, playPause: 'Space' });
    let finishSave!: () => void;
    const onSaveTempo = vi.fn(() => new Promise<void>(resolve => { finishSave = resolve; }));
    const onClose = vi.fn();
    const view = (entries = session.entries) => <DrummerMode {...session} entries={entries} language="zh" onClose={onClose} onSaveTempo={onSaveTempo}/>;
    const mounted = render(view());
    expect(screen.queryByRole('button', { name: '儲存速度' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '播放' }));
    audio.playing = true;
    mounted.rerender(view());
    fireEvent.click(screen.getByRole('button', { name: '增加 1 BPM' }));
    expect(tempo()).toHaveAttribute('aria-valuenow', '73');
    const savesBefore = audio.update.mock.calls.length;
    const save = screen.getByRole('button', { name: '儲存速度' });
    save.focus();
    await user.keyboard(key);
    expect(onSaveTempo).toHaveBeenCalledExactlyOnceWith('a', 73);
    expect(screen.getByRole('button', { name: '儲存中…' })).toHaveFocus();
    await user.keyboard(key);
    expect(onSaveTempo).toHaveBeenCalledOnce();
    mounted.rerender(view(session.entries.map(entry => entry.id === 'a'
      ? { ...entry, song: { ...entry.song, tempo: 73 }, savedTempo: 72 } : entry)));
    await act(async () => { finishSave(); });
    expect(screen.queryByRole('button', { name: '已儲存' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '儲存速度' })).not.toBeInTheDocument();
    await waitFor(() => expect(tempo()).toHaveFocus());
    expect(screen.getByText('已儲存 73 BPM 到歌單樂譜')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '停止' })).toBeVisible();
    expect(tempo()).toHaveAttribute('aria-valuenow', '73');
    expect(audio.start).toHaveBeenCalledOnce();
    expect(audio.stop).not.toHaveBeenCalled();
    expect(audio.update).toHaveBeenCalledTimes(savesBefore);
  });

  it('only offers to save after a BPM adjustment and hides the action on reset', async () => {
    const user = userEvent.setup();
    const onSaveTempo = vi.fn().mockResolvedValue(undefined);
    render(<DrummerMode {...session} language="zh" onClose={vi.fn()} onSaveTempo={onSaveTempo}/>);
    expect(screen.queryByRole('button', { name: '儲存速度' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '增加 1 BPM' }));
    expect(screen.getByRole('button', { name: '儲存速度' })).toBeVisible();
    screen.getByRole('button', { name: '還原速度' }).focus();
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('button', { name: '儲存速度' })).not.toBeInTheDocument();
    expect(tempo()).toHaveFocus();
    expect(tempo()).toHaveAttribute('aria-valuenow', '72');
    expect(onSaveTempo).not.toHaveBeenCalled();
  });

  it('keeps a new BPM eligible when an earlier BPM saves for the same song', async () => {
    let finishSave!: () => void;
    const onSaveTempo = vi.fn(() => new Promise<void>(resolve => { finishSave = resolve; }));
    const view = (entries = session.entries) => <DrummerMode {...session} entries={entries} language="zh" onClose={vi.fn()} onSaveTempo={onSaveTempo}/>;
    const mounted = render(view());
    const increase = screen.getByRole('button', { name: '增加 1 BPM' });
    fireEvent.click(increase);
    fireEvent.click(screen.getByRole('button', { name: '儲存速度' }));
    fireEvent.click(increase);
    expect(screen.getByRole('button', { name: '儲存中…' })).toHaveAttribute('aria-disabled', 'true');
    mounted.rerender(view(session.entries.map(entry => entry.id === 'a'
      ? { ...entry, song: { ...entry.song, tempo: 73 }, savedTempo: 73 } : entry)));
    await act(async () => { finishSave(); });
    expect(tempo()).toHaveAttribute('aria-valuenow', '74');
    fireEvent.click(screen.getByRole('button', { name: '儲存速度' }));
    expect(onSaveTempo.mock.calls).toEqual([['a', 73], ['a', 74]]);
    await act(async () => { finishSave(); });
  });

  it('keeps retry available after a failed save even when the chart already reflects the draft BPM', async () => {
    const onSaveTempo = vi.fn().mockRejectedValueOnce(new Error('無法同步歌單。')).mockResolvedValueOnce(undefined);
    const onClose = vi.fn();
    const view = (entries = session.entries) => <DrummerMode {...session} entries={entries} language="zh" onClose={onClose} onSaveTempo={onSaveTempo}/>;
    const mounted = render(view());
    fireEvent.click(screen.getByRole('button', { name: '增加 1 BPM' }));
    fireEvent.click(screen.getByRole('button', { name: '儲存速度' }));
    mounted.rerender(view(session.entries.map(entry => entry.id === 'a'
      ? { ...entry, song: { ...entry.song, tempo: 73 } } : entry)));
    const retry = await screen.findByRole('button', { name: '重試儲存' });
    expect(retry).toHaveAttribute('aria-disabled', 'false');
    expect(screen.getByText('無法同步歌單。')).toBeVisible();
    fireEvent.click(retry);
    expect(await screen.findByText('已儲存 73 BPM 到歌單樂譜')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '重試儲存' })).not.toBeInTheDocument();
    expect(onSaveTempo.mock.calls).toEqual([['a', 73], ['a', 73]]);
  });

  it('keeps a pending save bound to its original entry after changing songs', async () => {
    let finishSave!: () => void;
    const onSaveTempo = vi.fn(() => new Promise<void>(resolve => { finishSave = resolve; }));
    render(<DrummerMode {...session} language="zh" onClose={vi.fn()} onSaveTempo={onSaveTempo}/>);
    fireEvent.click(screen.getByRole('button', { name: '增加 1 BPM' }));
    fireEvent.click(screen.getByRole('button', { name: '儲存速度' }));
    fireEvent.click(songs().getByRole('button', { name: /^2 第二首/ }));
    fireEvent.click(screen.getByRole('button', { name: '增加 1 BPM' }));
    expect(tempo()).toHaveAttribute('aria-valuenow', '111');
    expect(screen.getByRole('button', { name: '儲存速度' })).toHaveAttribute('aria-disabled', 'true');
    await act(async () => { finishSave(); });
    expect(screen.getByRole('button', { name: '儲存速度' })).toHaveAttribute('aria-disabled', 'false');
    expect(screen.queryByRole('button', { name: '已儲存' })).not.toBeInTheDocument();
    expect(onSaveTempo).toHaveBeenCalledExactlyOnceWith('a', 73);
  });

  it('numbers list, active title and chart by entry position even for repeated songs', () => {
    const mounted = mount({ ...session, initialId: 'd' });
    expect(screen.getByRole('heading', { name: '4. 第一首' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '儲存速度' })).not.toBeInTheDocument();
    expect(songs().getByRole('button', { name: /^4 第一首/ })).toHaveTextContent('4. 第一首');
    expect(screen.getByTestId('chart')).toHaveAttribute('data-song-number', '4');
    mounted.rerender(<DrummerMode {...session} entries={[session.entries[3], ...session.entries.slice(0, 3)]} language="zh" onClose={vi.fn()}/>);
    expect(screen.getByRole('heading', { name: '1. 第一首' })).toBeInTheDocument();
    expect(screen.getByTestId('chart')).toHaveAttribute('data-song-number', '1');
    expect(session.entries[3].song.title).toBe('第一首');
  });

  const touch = (element: HTMLElement, kind: 'pointerDown' | 'pointerUp' | 'pointerCancel', x: number, y: number) => {
    const event = createEvent[kind](element, { bubbles: true, cancelable: true });
    Object.defineProperties(event, { pointerType: { value: 'touch' }, pointerId: { value: 4 }, isPrimary: { value: true }, clientX: { value: x }, clientY: { value: y } });
    fireEvent(element, event);
  };
  it.each(['mouse', 'touch'])('toggles the current song off and on with %s without losing its selection or tempo', input => {
    const view = mount();
    const activate = () => {
      const target = songs().getByRole('button', { name: /^1 第一首/ });
      if (input === 'touch') { touch(target, 'pointerDown', 40, 80); touch(target, 'pointerUp', 40, 80); }
      fireEvent.click(target, { detail: 1 });
    };
    const refresh = () => view.rerender(<DrummerMode {...session} language="zh" onClose={vi.fn()}/>);
    activate();
    expect(audio.start).toHaveBeenCalledOnce();
    audio.playing = true; refresh();
    audio.stop.mockClear(); audio.start.mockClear();
    activate();
    expect(audio.stop).toHaveBeenCalledOnce();
    expect(audio.start).not.toHaveBeenCalled();
    expect(songs().getByRole('button', { name: /^1 第一首/ })).toHaveAttribute('aria-current', 'true');
    expect(tempo()).toHaveTextContent('72');
    audio.playing = false; refresh();
    activate();
    expect(audio.start).toHaveBeenCalledOnce();
    expect(audio.start).toHaveBeenCalledWith(expect.objectContaining({ bpm: 72 }));
  });
  it.each(['playing', 'starting'] as const)('stops the current song when it is %s', state => {
    audio[state] = true;
    mount();
    fireEvent.click(songs().getByRole('button', { name: /^1 第一首/ }));
    expect(audio.stop).toHaveBeenCalledOnce();
    expect(audio.start).not.toHaveBeenCalled();
  });
  it('selects a touch-released song without a following click and ignores its duplicate click', () => {
    mount(session);
    const target = songs().getByRole('button', { name: /^2 第二首/ });
    touch(target, 'pointerDown', 40, 80); touch(target, 'pointerUp', 40, 80);
    expect(target).toHaveAttribute('aria-current', 'true');
    expect(audio.start).toHaveBeenCalledTimes(1);
    fireEvent.click(target, { detail: 1 });
    expect(audio.start).toHaveBeenCalledTimes(1);
    fireEvent.click(target, { detail: 0 }); // Keyboard and assistive activation still work.
    expect(audio.start).toHaveBeenCalledTimes(2);
  });
  it('does not select while swiping, scrolling or cancelling a song touch', () => {
    mount(session);
    const target = songs().getByRole('button', { name: /^2 第二首/ });
    touch(target, 'pointerDown', 40, 80); touch(target, 'pointerUp', 40, 120);
    fireEvent.click(target, { detail: 1 });
    touch(target, 'pointerDown', 40, 80);
    document.querySelector('.drummer-list-scroll')!.scrollTop = 30;
    touch(target, 'pointerUp', 40, 80);
    touch(target, 'pointerDown', 40, 80); touch(target, 'pointerCancel', 40, 80); touch(target, 'pointerUp', 40, 80);
    expect(audio.start).not.toHaveBeenCalled();
    expect(target).not.toHaveAttribute('aria-current', 'true');
  });
  it('continues selecting songs while an earlier audio start is pending', () => {
    audio.starting = true;
    mount(session);
    fireEvent.click(songs().getByRole('button', { name: /^2 第二首/ }));
    expect(songs().getByRole('button', { name: /^2 第二首/ })).toHaveAttribute('aria-current', 'true');
    expect(audio.start).toHaveBeenCalled();
  });

  it.each([1, 2])('reveals the previous visual row when moving back in a %s-column phone list', columns => {
    mount({ ...session, initialId: 'c' });
    const list = document.querySelector<HTMLElement>('.drummer-list-scroll')!;
    list.style.display = 'grid';
    list.scrollTop = 110;
    vi.spyOn(list, 'getBoundingClientRect').mockReturnValue({ top: 0, bottom: 230, height: 230 } as DOMRect);
    Array.from(list.querySelectorAll<HTMLElement>('.drummer-song-entry')).forEach((entry, index) => {
      const rect = () => {
        const top = Math.floor(index / columns) * 110 - list.scrollTop;
        return { top, bottom: top + 100, height: 100 } as DOMRect;
      };
      vi.spyOn(entry, 'getBoundingClientRect').mockImplementation(rect);
      vi.spyOn(entry.querySelector('.drummer-song-row')!, 'getBoundingClientRect').mockImplementation(rect);
    });
    fireEvent.click(screen.getByRole('button', { name: '上一首' }));
    expect(list.scrollTop).toBe(0);
    expect(songs().getByRole('button', { name: /^2 第二首/ })).toHaveAttribute('aria-current', 'true');
  });
  it.each([['grid', 90], ['block', 0]] as const)('reveals the following row only in the phone %s list', (display, expectedScroll) => {
    mount({ ...session, entries: [...session.entries, { id: 'e', song: song('第五首', 90) }, { id: 'f', song: song('第六首', 100) }] });
    const list = document.querySelector<HTMLElement>('.drummer-list-scroll')!;
    list.style.display = display;
    vi.spyOn(list, 'getBoundingClientRect').mockReturnValue({ top: 0, bottom: 230, height: 230 } as DOMRect);
    Array.from(list.querySelectorAll<HTMLElement>('.drummer-song-entry')).forEach((entry, index) => {
      const top = Math.floor(index / 2) * 110;
      const bounds = { top, bottom: top + 100, height: 100 } as DOMRect;
      vi.spyOn(entry, 'getBoundingClientRect').mockReturnValue(bounds);
      vi.spyOn(entry.querySelector('.drummer-song-row')!, 'getBoundingClientRect').mockReturnValue(bounds);
    });
    fireEvent.click(songs().getByRole('button', { name: /^4 第一首/ }));
    expect(list.scrollTop).toBe(expectedScroll);
    expect(songs().getByRole('button', { name: /^4 第一首/ })).toHaveAttribute('aria-current', 'true');
  });
  it.each(['multitracks', 'drive'])('defaults to Ableton Live Classic and remembers %s across songs and reopening', soundId => {
    const first = mount();
    fireEvent.click(screen.getByRole('button', { name: '播放' }));
    openSoundSettings();
    const sound = screen.getByLabelText('音色');
    expect(sound).toHaveValue('ableton-classic');
    expect(audio.start.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({ sound: 'ableton-classic' }));
    fireEvent.change(sound, { target: { value: soundId } });
    closeSoundSettings();
    fireEvent.click(songs().getByRole('button', { name: /2 第二首/ }));
    expect(audio.start.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({ sound: soundId, bpm: 110 }));
    first.unmount();
    mount();
    openSoundSettings();
    expect(screen.getByLabelText('音色')).toHaveValue(soundId);
    closeSoundSettings();
    fireEvent.click(screen.getByRole('button', { name: '播放' }));
    expect(audio.start.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({ sound: soundId }));
  });
  it('ignores and clears a retired mixing preference while retaining sound and volume', () => {
    localStorage.setItem('chordmaster.drummer-preferences.v1', JSON.stringify({ mixWithOtherAudio: true, sound: 'drive', volume: 0.4 }));
    mount();
    expect(audio.update).toHaveBeenLastCalledWith(expect.objectContaining({ sound: 'drive', volume: 0.4 }));
    expect(audio.update.mock.lastCall?.[0]).not.toHaveProperty('mixWithOtherAudio');
    fireEvent.click(screen.getByRole('button', { name: '節拍器設定' }));
    expect(screen.queryByRole('combobox', { name: '音訊播放' })).toBeNull();
    expect(screen.queryByText('與其他 App 音樂混音')).toBeNull();
    expect(JSON.parse(localStorage.getItem('chordmaster.drummer-preferences.v1')!)).toEqual({ sound: 'drive', volume: 0.4, accent: 1, regular: 0.75, subdivisions: 0.4 });
  });
  it('enters live mode without interrupting the click and keeps chart/song selection linked', () => {
    audio.playing = true;
    mount();
    fireEvent.click(screen.getByRole('button', { name: '增加 1 BPM' }));
    fireEvent.click(screen.getByRole('button', { name: '演出模式' }));
    expect(fullscreen.requestFullscreen).toHaveBeenCalledOnce();
    expect(screen.getByRole('dialog', { name: '鼓手模式' })).toHaveAttribute('data-stage', 'true');
    expect(audio.stop).not.toHaveBeenCalled();
    expect(audio.start).not.toHaveBeenCalled();
    fireEvent.click(songs().getByRole('button', { name: /2 第二首/ }));
    expect(screen.getByTestId('chart')).toHaveTextContent('第二首');
    expect(audio.start.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({ bpm: 110 }));
    fireEvent.click(screen.getByRole('button', { name: '一般模式' }));
    expect(fullscreen.exitFullscreen).toHaveBeenCalledOnce();
    expect(screen.getByRole('dialog', { name: '鼓手模式' })).toHaveAttribute('data-stage', 'false');
    fireEvent.click(songs().getByRole('button', { name: /1 第一首/ }));
    expect(tempo()).toHaveTextContent('73');
  });
  it('closes the note picker before leaving live mode, and leaves the drummer session open', () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: '演出模式' }));
    fireEvent.click(screen.getByRole('button', { name: '本曲節拍細分：四分' }));
    fireEvent.keyDown(screen.getByRole('menuitemradio', { name: '四分' }), { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: '鼓手模式' })).toBeInTheDocument();
    expect(fullscreen.exitFullscreen).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(fullscreen.exitFullscreen).toHaveBeenCalledOnce();
    expect(screen.getByRole('dialog', { name: '鼓手模式' })).toBeInTheDocument();
  });
  it('fits the entire A4 on entering live mode, resizing and changing songs', () => {
    type ResizeCallback = (entries: { target: Element; contentRect: { width: number; height: number } }[]) => void;
    const observers = new Map<Element, ResizeCallback>();
    vi.stubGlobal('ResizeObserver', class {
      constructor(private callback: ResizeCallback) {}
      observe(target: Element) { observers.set(target, this.callback); }
      disconnect() { for (const [target, callback] of observers) if (callback === this.callback) observers.delete(target); }
    });
    mount();
    const resize = (width: number, height: number) => act(() => {
      const target = screen.getByLabelText(/捲動樂譜|翻頁樂譜/);
      observers.get(target)!([{ target, contentRect: { width, height } }]);
    });
    const paperSize = () => {
      const paper = document.querySelector<HTMLElement>('.drummer-scaled-paper')!;
      return { width: parseFloat(paper.style.width), height: parseFloat(paper.style.height) };
    };
    resize(900, 600);
    fireEvent.click(screen.getByRole('button', { name: '放大樂譜' }));
    fireEvent.click(screen.getByRole('button', { name: '演出模式' }));
    expect(paperSize().height).toBeCloseTo(600);
    expect(paperSize().width).toBeLessThan(900);
    resize(400, 900);
    expect(paperSize().width).toBeCloseTo(400);
    expect(paperSize().height).toBeLessThan(900);
    expect(screen.queryByRole('button', { name: '適合寬度' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '放大樂譜' })).not.toBeInTheDocument();
    fireEvent.click(songs().getByRole('button', { name: /2 第二首/ }));
    resize(900, 600);
    expect(paperSize().height).toBeCloseTo(600);
    expect(document.querySelector('.drummer-score-tools')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '一般模式' }));
    expect(screen.getByRole('button', { name: '適合寬度' })).toBeInTheDocument();
  });
  it.each(['playing', 'starting'] as const)('restarts with the selected samples while %s', state => {
    audio[state] = true;
    mount();
    fireEvent.click(screen.getByRole('button', { name: '節拍器設定' }));
    const sound = screen.getByLabelText('音色');
    expect(sound).toBeEnabled();
    fireEvent.change(sound, { target: { value: 'drive' } });
    expect(audio.start.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({ sound: 'drive', bpm: 72, beats: 4, subdivision: 1 }));
    fireEvent.change(sound, { target: { value: 'ableton-classic' } });
    expect(audio.start.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({ sound: 'ableton-classic', bpm: 72 }));
    expect(JSON.parse(localStorage.getItem('chordmaster.drummer-preferences.v1')!)).toMatchObject({ sound: 'ableton-classic' });
  });
  it('resumes the new sound after a native picker interrupts playback', () => {
    audio.playing = true;
    const mounted = mount();
    openSoundSettings();
    const sound = screen.getByLabelText('音色');
    fireEvent.focus(sound);
    audio.playing = false;
    mounted.rerender(<DrummerMode {...session} language="zh" onClose={vi.fn()}/>);
    fireEvent.change(sound, { target: { value: 'drive' } });
    expect(audio.start.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({ sound: 'drive' }));
  });
  it('shows preparation progress while loading sound and uses quiet recovery', async () => {
    audio.playing = true;
    let resolve!: (result: boolean) => void;
    audio.start.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
    mount();
    fireEvent.click(screen.getByRole('button', { name: '節拍器設定' }));
    fireEvent.change(screen.getByLabelText('音色'), { target: { value: 'drive' } });
    expect(screen.getByRole('progressbar', { name: '準備音色' })).toBeInTheDocument();
    expect(audio.start.mock.calls.at(-1)?.[1]).toEqual({ quiet: true, fallbackSound: 'ableton-classic' });
    await act(async () => resolve(true));
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.getByLabelText('音色')).toHaveValue('drive');
  });
  it('restores the previous sound selection after a failed live switch', async () => {
    audio.playing = true; audio.start.mockResolvedValue(false);
    mount();
    openSoundSettings();
    fireEvent.change(screen.getByLabelText('音色'), { target: { value: 'drive' } });
    await waitFor(() => {
      expect(screen.getByLabelText('音色')).toHaveValue('ableton-classic');
      // The selection commits before the persistence effect runs.
      expect(JSON.parse(localStorage.getItem('chordmaster.drummer-preferences.v1')!).sound).toBe('ableton-classic');
    });
  });
  it('changes sound silently while stopped and marks selection without status words', () => {
    mount();
    expect(songs().getByRole('button', { name: /1 第一首/ })).toHaveAttribute('aria-current', 'true');
    expect(screen.queryByText('目前')).not.toBeInTheDocument();
    expect(screen.queryByText('播放中')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '節拍器設定' }));
    fireEvent.change(screen.getByLabelText('音色'), { target: { value: 'drive' } });
    expect(audio.start).not.toHaveBeenCalled();
  });
  it('opens one symbol picker and remembers each entry subdivision separately on this device', () => {
    const first = mount();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    fireEvent.click(songs().getByRole('button', { name: /2 第二首/ }));
    fireEvent.click(screen.getByRole('button', { name: '本曲節拍細分：四分' }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: '八分' }));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '本曲節拍細分：八分' })).toHaveFocus();
    fireEvent.click(songs().getByRole('button', { name: /1 第一首/ }));
    expect(audio.start.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({ subdivision: 1 }));
    fireEvent.click(songs().getByRole('button', { name: /2 第二首/ }));
    expect(audio.start.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({ subdivision: 2 }));
    first.unmount();
    const reopened = mount({ ...session, initialId: 'b' });
    expect(screen.getByRole('button', { name: '本曲節拍細分：八分' })).toBeInTheDocument();
    reopened.unmount();
    mount({ ...session, id: 'different-setlist', initialId: 'b' });
    expect(screen.getByRole('button', { name: '本曲節拍細分：四分' })).toBeInTheDocument();
  });
  it('supports picker arrow navigation and Escape closes only the picker', () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: '本曲節拍細分：四分' }));
    const quarter = screen.getByRole('menuitemradio', { name: '四分' });
    expect(quarter).toHaveFocus();
    fireEvent.keyDown(quarter, { key: 'ArrowRight' });
    expect(screen.getByRole('menuitemradio', { name: '八分' })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('menuitemradio', { name: '八分' }), { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: '鼓手模式' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '本曲節拍細分：四分' })).toHaveFocus();
  });
  it('changes subdivisions and cycles through the three per-beat levels for each entry', async () => {
    const user = userEvent.setup();
    mount();
    fireEvent.click(screen.getByRole('button', { name: '本曲節拍細分：四分' }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: '三連音' }));
    expect(audio.update).toHaveBeenLastCalledWith(expect.objectContaining({ subdivision: 3 }));
    const beat = screen.getByRole('button', { name: '第 1 拍：重音，點按切換' });
    expect(beat.querySelectorAll('[data-filled]')).toHaveLength(2);
    expect(beat.querySelectorAll('[data-filled="true"]')).toHaveLength(2);
    fireEvent.click(beat);
    expect(beat).toHaveAccessibleName('第 1 拍：靜音，點按切換');
    expect(beat.querySelectorAll('[data-filled="true"]')).toHaveLength(0);
    expect(audio.update).toHaveBeenLastCalledWith(expect.objectContaining({ beatLevels: [0, 2, 2, 2] }));
    fireEvent.click(songs().getByRole('button', { name: /2 第二首/ }));
    expect(audio.start.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({ beatLevels: [3, 2, 2, 2], subdivision: 1 }));
    fireEvent.click(songs().getByRole('button', { name: /1 第一首/ }));
    expect(audio.start.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({ beatLevels: [0, 2, 2, 2] }));

    beat.focus();
    await user.keyboard('{Enter}');
    expect(beat).toHaveAccessibleName('第 1 拍：一般，點按切換');
    expect(beat.querySelectorAll('[data-filled="true"]')).toHaveLength(1);
    expect(audio.update).toHaveBeenLastCalledWith(expect.objectContaining({ beatLevels: [2, 2, 2, 2] }));
    await user.keyboard(' ');
    expect(beat).toHaveFocus();
    expect(beat).toHaveAccessibleName('第 1 拍：重音，點按切換');
    expect(audio.update).toHaveBeenLastCalledWith(expect.objectContaining({ beatLevels: [3, 2, 2, 2] }));
  });
  it('uses setlist metadata, keeps tempo overrides per entry and never mutates shared songs', () => {
    const original = JSON.stringify(session);
    mount();
    fireEvent.click(screen.getByRole('button', { name: '增加 1 BPM' }));
    expect(tempo()).toHaveTextContent('73');
    fireEvent.click(songs().getByRole('button', { name: /4 第一首/ }));
    expect(tempo()).toHaveTextContent('72');
    expect(audio.start).toHaveBeenCalledWith(expect.objectContaining({ bpm: 72, beats: 4 }));
    fireEvent.click(songs().getByRole('button', { name: /1 第一首/ }));
    expect(tempo()).toHaveTextContent('73');
    expect(JSON.stringify(session)).toBe(original);
    expect(localStorage.getItem('chordmaster.drummer-preferences.v1')).not.toContain('73');
  });
  it('starts the selected song immediately, including while another song is playing', () => {
    audio.playing = true;
    mount();
    fireEvent.click(songs().getByRole('button', { name: /2 第二首/ }));
    expect(screen.getByTestId('chart')).toHaveTextContent('第二首');
    expect(screen.queryByRole('button', { name: /切換下一首/ })).not.toBeInTheDocument();
    expect(audio.stop).not.toHaveBeenCalled();
    expect(audio.start).toHaveBeenCalledWith(expect.objectContaining({ bpm: 110, beats: 4 }));
    expect(tempo()).toHaveTextContent('110');
  });
  it('stops at a song without BPM rather than carrying over the previous song tempo', () => {
    audio.playing = true;
    mount();
    fireEvent.click(songs().getByRole('button', { name: /3 未定速度/ }));
    expect(audio.stop).toHaveBeenCalledOnce(); expect(audio.start).not.toHaveBeenCalled();
    expect(screen.getByRole('status', { name: '節拍器速度 BPM' })).toHaveTextContent('—');
  });
  it('requires a valid BPM and confirmed meter, accepts manual entry and TAP', () => {
    mount({ ...session, initialId: 'c' });
    expect(screen.getByRole('button', { name: '播放' })).toBeDisabled();
    openSoundSettings();
    fireEvent.change(tempoInput(), { target: { value: '999' } }); fireEvent.blur(tempoInput());
    expect(tempoInput()).toHaveAttribute('aria-invalid', 'true');
    closeSoundSettings();
    expect(screen.getByRole('button', { name: '播放' })).toBeDisabled();
    const tap = screen.getByRole('button', { name: 'TAP 點按測速' });
    for (let i = 0; i < 4; i++) { const event = createEvent.click(tap); Object.defineProperty(event, 'timeStamp', { value: (i + 1) * 500 }); fireEvent(tap, event); }
    expect(tempo()).toHaveTextContent('120');
    fireEvent.click(screen.getByRole('button', { name: '播放' }));
    expect(audio.start).toHaveBeenCalledWith(expect.objectContaining({ bpm: 120 }));
  });
  it('keeps 6/8 beat units explicit and changes grouping only while stopped', () => {
    mount({ name: '6/8', initialId: 'six', entries: [{ id: 'six', song: song('六八拍', 80, '6/8') }] });
    expect(tempo()).toHaveAccessibleDescription('BPM 計拍單位：八分音符');
    openSoundSettings();
    fireEvent.change(screen.getByLabelText('BPM 計拍單位'), { target: { value: 'group' } });
    closeSoundSettings();
    fireEvent.click(screen.getByRole('button', { name: '播放' }));
    expect(audio.start).toHaveBeenCalledWith(expect.objectContaining({ bpm: 80, beats: 2 }));
  });
  it('restores only validated personal preferences without a mute transport', () => {
    localStorage.setItem('chordmaster.drummer-preferences.v1', JSON.stringify({ volume: 1000, accent: -1, tone: 'soft', sound: 'missing', regular: .6, subdivision: 99 }));
    mount();
    expect(screen.queryByRole('button', { name: '靜音，保持計拍' })).not.toBeInTheDocument();
    expect(audio.stop).not.toHaveBeenCalled();
    expect(audio.update).toHaveBeenLastCalledWith(expect.objectContaining({ muted: false, volume: .7, accent: 1, regular: .6, subdivision: 1, sound: 'ableton-classic' }));
    expect(audio.update.mock.lastCall?.[0]).not.toHaveProperty('tone');
    openSoundSettings();
    expect(screen.getByLabelText('音色')).toHaveValue('ableton-classic');
  });
  it('does not pass editor shortcuts through the overlay, but supports Enter in the tempo field', () => {
    mount();
    const keydown = vi.fn(); window.addEventListener('keydown', keydown);
    openSoundSettings();
    fireEvent.change(tempoInput(), { target: { value: '98' } }); fireEvent.keyDown(tempoInput(), { key: 'Enter' });
    closeSoundSettings();
    fireEvent.click(screen.getByRole('button', { name: '播放' }));
    expect(audio.start).toHaveBeenCalledWith(expect.objectContaining({ bpm: 98 }));
    expect(keydown).not.toHaveBeenCalled();
    window.removeEventListener('keydown', keydown);
  });
  it('retains native decimal precision without truncating pasted values or showing a custom keypad', () => {
    mount();
    openSoundSettings();
    fireEvent.focus(tempoInput());
    fireEvent.change(tempoInput(), { target: { value: '128.56' } });
    expect(tempoInput()).toHaveValue('128.56');
    fireEvent.blur(tempoInput());
    expect(audio.update.mock.lastCall?.[0]).toEqual(expect.objectContaining({ bpm: 128.56 }));
    expect(screen.queryByRole('dialog', { name: '設定速度' })).not.toBeInTheDocument();
  });
});

it('uses previous/next to start songs directly and disables setlist boundaries', () => {
  mount();
  expect(screen.getByRole('button', { name: '上一首' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: '下一首' }));
  expect(tempo()).toHaveTextContent('110'); expect(audio.start.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({ bpm: 110 }));
  expect(songs().getByRole('button', { name: /2 第二首/ })).toHaveAttribute('aria-current', 'true');
  fireEvent.click(screen.getByRole('button', { name: '上一首' })); expect(tempo()).toHaveTextContent('72');
  fireEvent.click(songs().getByRole('button', { name: /4 第一首/ })); expect(screen.getByRole('button', { name: '下一首' })).toBeDisabled();
});
it('closes sound settings before leaving live mode and restores trigger focus', async () => {
  mount(); fireEvent.click(screen.getByRole('button', { name: '演出模式' }));
  const trigger = screen.getByRole('button', { name: '節拍器設定' }); fireEvent.click(trigger);
  await waitFor(() => expect(screen.getByRole('dialog', { name: '節拍器設定' })).toBeVisible());
  expect(screen.queryByRole('button', { name: '下一首' })).not.toBeInTheDocument();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(trigger).toHaveFocus(); expect(fullscreen.exitFullscreen).not.toHaveBeenCalled();
});
it('captures TAP on press without a duplicate on release/click', () => {
  mount(); const tap = screen.getByRole('button', { name: 'TAP 點按測速' });
  for (const time of [1000, 1500, 2000]) {
    const down = createEvent.pointerDown(tap, { button: 0, isPrimary: true });
    Object.defineProperty(down, 'button', { value: 0 }); Object.defineProperty(down, 'timeStamp', { value: time });
    fireEvent(tap, down);
    expect(tap).toHaveAttribute('data-control-pressed', 'true');
    fireEvent.pointerUp(tap);
    expect(tap).not.toHaveAttribute('data-control-pressed');
    fireEvent.click(tap, { detail: 1 });
  }
  expect(tempo()).toHaveTextContent('120'); expect(tap).toHaveTextContent('3 次');
  expect(audio.start).not.toHaveBeenCalled();
  expect(audio.prepare).not.toHaveBeenCalled();
});

it('starts, stops and immediately restarts on touch-down while consuming compatibility clicks', () => {
  vi.useFakeTimers();
  try {
    const view = mount(), play = screen.getByRole('button', { name: '播放' });
    controlPointer(play, 'pointerDown');
    expect(audio.start).toHaveBeenCalledOnce(); expect(play).toHaveAttribute('data-control-pressed', 'true');
    audio.starting = true; view.rerender(<DrummerMode {...session} language="zh" onClose={vi.fn()}/>);
    act(() => vi.advanceTimersByTime(700)); expect(play).toHaveAttribute('data-control-pressed', 'true');
    controlPointer(play, 'pointerUp'); controlPointer(play, 'lostPointerCapture');
    expect(play).not.toHaveAttribute('data-control-pressed');
    fireEvent.click(play, { detail: 1 }); expect(audio.start).toHaveBeenCalledOnce(); expect(audio.stop).not.toHaveBeenCalled();
    controlPointer(play, 'pointerDown'); expect(audio.stop).toHaveBeenCalledOnce();
    controlPointer(play, 'pointerUp'); fireEvent.click(play, { detail: 0 });
    expect(audio.start).toHaveBeenCalledOnce(); expect(audio.stop).toHaveBeenCalledOnce();
    audio.starting = false; view.rerender(<DrummerMode {...session} language="zh" onClose={vi.fn()}/>);
    controlPointer(play, 'pointerDown');
    expect(audio.start).toHaveBeenCalledTimes(2);
    controlPointer(play, 'pointerUp'); fireEvent.click(play, { detail: 1 });
    expect(audio.start).toHaveBeenCalledTimes(2); expect(audio.stop).toHaveBeenCalledOnce();
  } finally { vi.useRealTimers(); }
});

it('keeps one TAP throughout a long hold and suppresses its context menu without starting audio', () => {
  vi.useFakeTimers();
  try {
    mount(); const tap = screen.getByRole('button', { name: 'TAP 點按測速' });
    controlPointer(tap, 'pointerDown'); act(() => vi.advanceTimersByTime(800));
    expect(tap).toHaveAttribute('data-control-pressed', 'true'); expect(tap).toHaveTextContent('1 次');
    expect(fireEvent.contextMenu(tap)).toBe(false);
    controlPointer(tap, 'pointerUp'); fireEvent.click(tap, { detail: 1 });
    expect(tap).not.toHaveAttribute('data-control-pressed'); expect(tap).toHaveTextContent('1 次');
    expect(audio.start).not.toHaveBeenCalled(); expect(audio.prepare).not.toHaveBeenCalled();
  } finally { vi.useRealTimers(); }
});

it('ignores secondary pointers and disabled play, and releases cancelled or blurred holds', () => {
  mount({ ...session, initialId: 'c' });
  const play = screen.getByRole('button', { name: '播放' }), tap = screen.getByRole('button', { name: 'TAP 點按測速' });
  controlPointer(play, 'pointerDown'); expect(audio.start).not.toHaveBeenCalled(); expect(play).not.toHaveAttribute('data-control-pressed');
  controlPointer(tap, 'pointerDown', { isPrimary: false }); controlPointer(tap, 'pointerDown', { button: 2 }); expect(tap).not.toHaveAttribute('data-control-pressed');
  controlPointer(tap, 'pointerDown'); controlPointer(tap, 'pointerUp', { pointerId: 2 }); expect(tap).toHaveAttribute('data-control-pressed', 'true');
  controlPointer(tap, 'pointerCancel'); expect(tap).not.toHaveAttribute('data-control-pressed');
  controlPointer(tap, 'pointerDown'); fireEvent.blur(window); expect(tap).not.toHaveAttribute('data-control-pressed');
  fireEvent.click(tap); expect(tap).toHaveAttribute('data-control-pressed', 'true'); // Assistive activation still works after cancellation/blur.
});

it('handles focused transport keys on keydown, ignores repeats and releases on keyup', () => {
  mount(); const play = screen.getByRole('button', { name: '播放' });
  fireEvent.keyDown(play, { key: ' ', code: 'Space' }); expect(audio.start).toHaveBeenCalledOnce(); expect(play).toHaveAttribute('data-control-pressed', 'true');
  fireEvent.keyDown(play, { key: ' ', code: 'Space', repeat: true }); expect(audio.start).toHaveBeenCalledOnce();
  fireEvent.keyUp(play, { key: ' ', code: 'Space' }); expect(play).not.toHaveAttribute('data-control-pressed');
});

it('applies rapid MIDI tempo ticks cumulatively and routes song presses through direct playback', async () => {
  localStorage.setItem(MIDI_PROFILE_KEY, JSON.stringify({version:1,activeId:'test',profiles:[{id:'test',name:'Live',device:{id:'one',name:'Test',manufacturer:''},bindings:{tempo:{type:'cc',channel:0,number:16,mode:'twos-complement',step:1},next:{type:'note',channel:0,number:39},tempoUp:{type:'note',channel:0,number:40},tempoDown:{type:'note',channel:0,number:41}}}]}));
  let events!: MidiEvents;
  render(<DrummerMode {...session} language="zh" onClose={vi.fn()} midiConnector={async callbacks => { events=callbacks; callbacks.devices([{id:'one',name:'Test',manufacturer:''}]);return {select:async()=>{},dispose:async()=>{}}; }}/>);
  fireEvent.click(screen.getByRole('button',{name:'設定 MIDI 控制器'}));
  await act(async()=>fireEvent.click(screen.getByRole('button',{name:'連接控制器'})));
  act(()=>events.message({deviceId:'one',data:[0xb0,16,1],timestamp:1000}));
  fireEvent.click(screen.getByRole('button',{name:'關閉 MIDI 設定'}));
  expect(tempo()).toHaveTextContent('72');
  act(()=>{for(let i=0;i<3;i++)events.message({deviceId:'one',data:[0xb0,16,1],timestamp:1100+i});});
  expect(tempo()).toHaveTextContent('75');
  act(()=>{ events.message({deviceId:'one',data:[0x90,40,100],timestamp:1150}); events.message({deviceId:'one',data:[0x90,40,100],timestamp:1160}); });
  expect(tempo()).toHaveTextContent('76');
  act(()=>events.message({deviceId:'one',data:[0x90,41,100],timestamp:1170}));
  expect(tempo()).toHaveTextContent('75');
  act(()=>events.message({deviceId:'one',data:[0x90,39,100],timestamp:1200}));
  expect(tempo()).toHaveTextContent('110');expect(audio.start.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({bpm:110}));
  act(()=>{events.message({deviceId:'one',data:[0x80,39,0],timestamp:1300});events.message({deviceId:'one',data:[0x90,39,100],timestamp:1400});events.message({deviceId:'one',data:[0x80,39,0],timestamp:1450});events.message({deviceId:'one',data:[0x90,39,100],timestamp:1500});});
  expect(songs().getByRole('button',{name:/4 第一首/})).toHaveAttribute('aria-current','true');
});

it('turns live chart pages without changing the song or click and returns to page one on re-entry', () => {
  mount({...session,entries:[{id:'a',song:song('雙頁',72)}]});
  fireEvent.click(screen.getByRole('button',{name:'演出模式'}));
  expect(screen.queryByRole('button',{name:'上一頁樂譜'})).not.toBeInTheDocument();
  expect(screen.getByText('第二頁內容')).toHaveAttribute('aria-hidden','true');
  const area = screen.getByLabelText('翻頁樂譜');
  vi.spyOn(area,'getBoundingClientRect').mockReturnValue({left:0,width:200} as DOMRect);
  fireEvent(area,new MouseEvent('pointerdown',{clientX:150,clientY:100,bubbles:true}));
  fireEvent(area,new MouseEvent('pointerup',{clientX:150,clientY:100,bubbles:true}));
  expect(screen.getByText('第一頁內容')).toHaveAttribute('aria-hidden','true');
  expect(screen.queryByRole('button',{name:'下一頁樂譜'})).not.toBeInTheDocument();
  expect(screen.getByText('第二頁內容')).not.toHaveAttribute('aria-hidden');
  expect(audio.start).not.toHaveBeenCalled(); expect(tempo()).toHaveTextContent('72');
  fireEvent.click(screen.getByRole('button',{name:'一般模式'}));
  expect(screen.getByText('第一頁內容')).not.toHaveAttribute('aria-hidden');
  fireEvent.click(screen.getByRole('button',{name:'演出模式'}));
  expect(screen.queryByRole('button',{name:'上一頁樂譜'})).not.toBeInTheDocument();
});

it('sets an inactive song subdivision from the list without playback or changing selection', () => {
  mount();
  const control = screen.getByRole('button',{name:'第二首 · 節拍細分'});
  fireEvent.click(control);
  expect(screen.getByRole('menuitemradio',{name:'四分'})).toHaveAttribute('aria-checked','true');
  expect(screen.getByRole('menu')).not.toHaveTextContent('八分');
  fireEvent.keyDown(screen.getByRole('menuitemradio',{name:'四分'}),{key:'ArrowRight'});
  expect(screen.getByRole('menuitemradio',{name:'八分'})).toHaveFocus();
  fireEvent.keyDown(window,{key:'Escape'});
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  expect(control).toHaveFocus();
  fireEvent.click(control);
  fireEvent.click(screen.getByRole('menuitemradio',{name:'八分'}));
  expect(audio.start).not.toHaveBeenCalled(); expect(tempo()).toHaveTextContent('72');
  fireEvent.click(songs().getByRole('button',{name:/2 第二首/}));
  expect(audio.start.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({subdivision:2,bpm:110}));
});

it('keeps direct BPM typing in settings and restores the original tempo there', () => {
  mount();
  fireEvent.click(tempo());
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('音色')).not.toBeInTheDocument();
  openSoundSettings();
  expect(screen.getByRole('button', { name: '還原速度' })).toBeDisabled();
  closeSoundSettings();
  fireEvent.click(screen.getByRole('button', { name: '增加 1 BPM' }));
  openSoundSettings();
  fireEvent.click(screen.getByRole('button', { name: '還原速度' }));
  expect(tempoInput()).toHaveValue('72');
  closeSoundSettings();
  fireEvent.click(songs().getByRole('button', { name: /3 未定速度/ }));
  openSoundSettings();
  expect(screen.getByRole('button', { name: '還原速度' })).toBeDisabled();
});


const keyboardControls = {tempoUp:'KeyU',tempoDown:'KeyD',tap:'KeyT',playPause:'KeyP',previous:'KeyL',next:'KeyR'};
function saveKeyboardControls(keyboard = keyboardControls) {
  localStorage.setItem(MIDI_PROFILE_KEY, JSON.stringify({version:1,activeId:'keys',profiles:[{id:'keys',name:'Keys',device:{id:'keyboard',name:'Computer keyboard',manufacturer:''},bindings:{},keyboard}]}));
}
it('advertises current keyboard mappings only where the controls can act', () => {
  saveKeyboardControls({
    tempoUp: 'Equal', tempoDown: 'Minus', tap: 'Digit7', playPause: 'Space',
    previous: 'ArrowLeft', next: 'Period',
  });
  mount();
  const up = screen.getByRole('button', { name: '增加 1 BPM' });
  const down = screen.getByRole('button', { name: '減少 1 BPM' });
  const previous = screen.getByRole('button', { name: '上一首' });
  const next = screen.getByRole('button', { name: '下一首' });
  expect(up).toHaveAttribute('aria-keyshortcuts', '=');
  expect(up).toHaveAttribute('aria-description', expect.stringContaining('長按'));
  expect(up).not.toHaveAttribute('title');
  expect(down).toHaveAttribute('aria-keyshortcuts', '-');
  expect(screen.getByRole('button', { name: 'TAP 點按測速' })).toHaveAttribute('aria-keyshortcuts', '7');
  expect(screen.getByRole('button', { name: '播放' })).toHaveAttribute('aria-keyshortcuts', 'Space');
  expect(previous).not.toHaveAttribute('aria-keyshortcuts');
  expect(next).toHaveAttribute('aria-keyshortcuts', '.');
  expect(next).not.toHaveAttribute('title');

  openSoundSettings();
  expect(up).not.toHaveAttribute('aria-keyshortcuts');
  closeSoundSettings();
  expect(up).toHaveAttribute('aria-keyshortcuts', '=');
  fireEvent.click(screen.getByRole('button', { name: '設定 MIDI 控制器' }));
  fireEvent.click(screen.getByRole('button', { name: '設定鍵盤加速 +1 BPM' }));
  fireEvent.keyDown(window, { code: 'ArrowUp', key: 'ArrowUp' });
  fireEvent.keyUp(window, { code: 'ArrowUp', key: 'ArrowUp' });
  fireEvent.click(screen.getByRole('button', { name: '關閉 MIDI 設定' }));
  expect(up).toHaveAttribute('aria-keyshortcuts', 'ArrowUp');

  fireEvent.click(songs().getByRole('button', { name: /^3 未定速度/ }));
  expect(screen.getByRole('button', { name: '增加 1 BPM' })).not.toHaveAttribute('aria-keyshortcuts');
  expect(screen.getByRole('button', { name: '播放' })).not.toHaveAttribute('aria-keyshortcuts');
  expect(previous).toHaveAttribute('aria-keyshortcuts', 'ArrowLeft');
  fireEvent.click(screen.getByRole('button', { name: '設定 MIDI 控制器' }));
  fireEvent.click(screen.getByRole('button', { name: 'MIDI 控制器' }));
  fireEvent.click(screen.getByRole('button', { name: '關閉 MIDI 設定' }));
  expect(previous).not.toHaveAttribute('aria-keyshortcuts');
  expect(next).toHaveAttribute('title', '下一首');
});
it('shows Escape on the control it activates in standard and performance modes', () => {
  const rendered = mount();
  const exit = screen.getByRole('button', { name: '退出鼓手模式' });
  const stage = screen.getByRole('button', { name: '演出模式' });
  expect(exit).toHaveAttribute('aria-keyshortcuts', 'Escape');
  expect(stage).not.toHaveAttribute('aria-keyshortcuts');
  fireEvent.click(stage);
  expect(exit).not.toHaveAttribute('aria-keyshortcuts');
  expect(screen.getByRole('button', { name: '一般模式' })).toHaveAttribute('aria-keyshortcuts', 'Escape');
  fullscreen.isFullscreen = true;
  rendered.rerender(<DrummerMode {...session} language="zh" onClose={vi.fn()}/>);
  expect(stage).not.toHaveAttribute('aria-keyshortcuts');
  fullscreen.isFullscreen = false;
  rendered.rerender(<DrummerMode {...session} language="zh" onClose={vi.fn()}/>);
  expect(stage).toHaveAttribute('aria-keyshortcuts', 'Escape');
  fireEvent.click(screen.getByRole('button', { name: /^本曲節拍細分/ }));
  expect(stage).not.toHaveAttribute('aria-keyshortcuts');
});
it('shows and uses Escape to close only the open metronome or MIDI settings', () => {
  const close = vi.fn();
  render(<DrummerMode {...session} language="zh" onClose={close}/>);
  for (const [openSettings, closeSettings] of [
    ['節拍器設定', '關閉節拍器設定'],
    ['設定 MIDI 控制器', '關閉 MIDI 設定'],
  ]) {
    fireEvent.click(screen.getByRole('button', { name: openSettings }));
    const button = screen.getByRole('button', { name: closeSettings });
    expect(button).toHaveAttribute('aria-keyshortcuts', 'Escape');
    fireEvent.keyDown(button, { key: 'Escape', code: 'Escape' });
    expect(screen.queryByRole('button', { name: closeSettings })).toBeNull();
    expect(close).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '退出鼓手模式' })).toHaveAttribute('aria-keyshortcuts', 'Escape');
  }
});
it('shows immediate press feedback for all mapped keys without delaying their actions', () => {
  vi.useFakeTimers();
  try {
    saveKeyboardControls(); mount();
    const up = screen.getByRole('button',{name:'增加 1 BPM'});
    fireEvent.keyDown(window,{code:'KeyU'});
    expect(tempo()).toHaveTextContent('73'); expect(up).toHaveAttribute('data-control-pressed','true');
    act(()=>vi.advanceTimersByTime(60));
    fireEvent.keyDown(window,{code:'KeyU',repeat:true});
    expect(tempo()).toHaveTextContent('74');
    act(()=>vi.advanceTimersByTime(60));
    expect(up).toHaveAttribute('data-control-pressed','true');
    act(()=>vi.advanceTimersByTime(40));
    expect(up).not.toHaveAttribute('data-control-pressed');
    for (const action of ['tempoDown','tap','playPause','next','previous'] as const) {
      fireEvent.keyDown(window,{code:keyboardControls[action]});
      expect(document.querySelector(`[data-drummer-action="${action}"]`)).toHaveAttribute('data-control-pressed','true');
      fireEvent.keyUp(window,{code:keyboardControls[action]});
    }
    expect(audio.start).toHaveBeenCalled();
    fireEvent.blur(window);
    expect(document.querySelector('[data-control-pressed]')).toBeNull();
  } finally { vi.useRealTimers(); }
});
it('keeps feedback off for protected input/settings and disabled controls, and supports focused TAP', () => {
  saveKeyboardControls(); const rendered = mount();
  openSoundSettings();
  fireEvent.keyDown(tempoInput(),{code:'KeyU'});
  closeSoundSettings();
  expect(tempo()).toHaveTextContent('72'); expect(document.querySelector('[data-control-pressed]')).toBeNull();
  fireEvent.keyDown(window,{code:'KeyL'});
  expect(screen.getByRole('button',{name:'上一首'})).not.toHaveAttribute('data-control-pressed');
  fireEvent.click(screen.getByRole('button',{name:'設定 MIDI 控制器'}));
  fireEvent.keyDown(window,{code:'KeyU'});
  expect(document.querySelector('[data-control-pressed]')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'關閉 MIDI 設定'}));
  const tap = screen.getByRole('button',{name:'TAP 點按測速'});
  fireEvent.keyDown(tap,{code:'Enter',key:'Enter'});
  expect(tap).toHaveAttribute('data-control-pressed','true');
  rendered.unmount();
  expect(tap).not.toHaveAttribute('data-control-pressed');
});
it('keeps the stage and playback after browser fullscreen ends and offers re-entry', () => {
  fullscreen.isFullscreen = true; fullscreen.canRequestFullscreen = true;
  audio.playing = true;
  const view = mount();
  fireEvent.click(screen.getByRole('button', {name:'演出模式'}));
  fullscreen.isFullscreen = false;
  view.rerender(<DrummerMode {...session} language="zh" onClose={vi.fn()}/>);
  expect(screen.getByRole('dialog', {name:'鼓手模式'})).toHaveAttribute('data-stage', 'true');
  expect(audio.stop).not.toHaveBeenCalled();
  expect(fullscreen.exitFullscreen).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', {name:'進入全螢幕'}));
  expect(fullscreen.requestFullscreen).toHaveBeenCalledTimes(2);
  fullscreen.canRequestFullscreen = false;
});

it('contains horizontal navigation in the stage and turns one chart page per trackpad swipe', () => {
  mount({...session, entries:[{id:'a', song:song('雙頁',72)}]});
  fireEvent.click(screen.getByRole('button', {name:'演出模式'}));
  const chart = screen.getByLabelText('翻頁樂譜');
  fireEvent.touchStart(chart, { touches: [{clientX:100,clientY:20}] });
  expect(fireEvent.touchMove(chart, { touches: [{clientX:50,clientY:22}] })).toBe(false);
  expect(fireEvent.touchMove(chart, { touches: [{clientX:96,clientY:80}] })).toBe(true);
  expect(fireEvent.touchMove(chart, { touches: [{clientX:50,clientY:22}, {clientX:130,clientY:24}] })).toBe(true);
  expect(fireEvent.wheel(chart, {deltaX:60,deltaY:2})).toBe(false);
  expect(screen.getByText('第二頁內容')).toHaveAttribute('data-drummer-page-active','true');
  fireEvent.wheel(chart, {deltaX:-80,deltaY:0});
  expect(screen.getByText('第二頁內容')).toHaveAttribute('data-drummer-page-active','true');
  expect(fireEvent.wheel(chart, {deltaX:0,deltaY:40})).toBe(true);
  expect(fireEvent.wheel(chart, {deltaX:80,deltaY:0,ctrlKey:true})).toBe(true);
  expect(fullscreen.exitFullscreen).not.toHaveBeenCalled();
});

it('leaves the stage on a completed tap, while a drag starting on its toggle stays in performance', () => {
  mount();
  fireEvent.click(screen.getByRole('button', {name:'演出模式'}));
  const toggle = screen.getByRole('button', {name:'一般模式'});
  controlPointer(toggle, 'pointerDown', {clientX:80,clientY:20});
  fireEvent(toggle, new MouseEvent('pointermove', {clientX:35,clientY:22,bubbles:true}));
  controlPointer(toggle, 'pointerUp', {clientX:35,clientY:22});
  fireEvent.click(toggle, { detail: 1 });
  expect(fullscreen.exitFullscreen).not.toHaveBeenCalled();
  controlPointer(toggle, 'pointerDown', {clientX:80,clientY:20});
  controlPointer(toggle, 'pointerUp', {clientX:80,clientY:20});
  fireEvent.click(toggle, { detail: 1 });
  expect(fullscreen.exitFullscreen).toHaveBeenCalledWith(true);
});

it('maps chart pages independently from songs and clamps page boundaries without disturbing playback', () => {
  localStorage.setItem(MIDI_PROFILE_KEY, JSON.stringify({version:1,activeId:'pages',profiles:[{id:'pages',name:'Pages',device:{id:'keyboard',name:'Computer keyboard',manufacturer:''},bindings:{},keyboard:{previousPage:'PageUp',nextPage:'PageDown'}}]}));
  mount({...session,entries:[{id:'a',song:song('雙頁',72)},session.entries[1]]});
  fireEvent.click(screen.getByRole('button', { name: '演出模式' }));
  const pageKey = (code: string) => {
    fireEvent.keyDown(screen.getByLabelText('翻頁樂譜'), { code, key: code });
    fireEvent.keyUp(window, { code });
  };
  pageKey('PageDown');
  expect(screen.getByText('第二頁內容')).not.toHaveAttribute('aria-hidden');
  pageKey('PageDown');
  expect(screen.getByText('第二頁內容')).not.toHaveAttribute('aria-hidden');
  pageKey('PageUp'); pageKey('PageUp');
  expect(screen.getByText('第一頁內容')).not.toHaveAttribute('aria-hidden');
  expect(tempo()).toHaveTextContent('72');
  expect(audio.start).not.toHaveBeenCalled(); expect(audio.stop).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '設定 MIDI 控制器' }));
  expect(screen.getByRole('button', { name: '設定鍵盤樂譜上一頁' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '設定鍵盤樂譜下一頁' })).toBeInTheDocument();
});

it('receives live song/key/order changes without retiming the active click, then uses remote timing after stop', () => {
  const view = mount();
  fireEvent.click(screen.getByRole('button', { name: '播放' }));
  audio.playing = true;
  const remote = { ...session, name: '已更新歌單', entries: [
    { ...session.entries[1], song: { ...session.entries[1].song, title: '第二首更新' } },
    { ...session.entries[0], song: { ...session.entries[0].song, title: '第一首更新', currentKey: 'D' as const, tempo: 140, timeSignature: '3/4' } },
    { id: 'new', song: song('手機新加入', 88) }
  ] };
  audio.update.mockClear(); audio.start.mockClear(); audio.stop.mockClear();
  view.rerender(<DrummerMode {...remote} language="zh" onClose={vi.fn()}/>);
  expect(songs().getByRole('button', { name: /^2 第一首更新/ })).toHaveAttribute('aria-current', 'true');
  expect(songs().getByRole('button', { name: /^3 手機新加入/ })).toBeInTheDocument();
  expect(screen.getByTestId('chart')).toHaveTextContent('第一首更新');
  expect(tempo()).toHaveTextContent('72');
  expect(audio.update.mock.calls.every(([value]) => value.bpm === 72 && value.beats === 4)).toBe(true);
  expect(audio.start).not.toHaveBeenCalled(); expect(audio.stop).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '增加 1 BPM' }));
  expect(tempo()).toHaveTextContent('73');
  // A local tempo adjustment remains a session preference across remote edits.
  fireEvent.click(screen.getByRole('button', { name: '停止' }));
  audio.playing = false;
  view.rerender(<DrummerMode {...remote} language="zh" onClose={vi.fn()}/>);
  expect(tempo()).toHaveTextContent('73');
  expect(audio.update).toHaveBeenLastCalledWith(expect.objectContaining({ bpm: 73, beats: 3 }));
  fireEvent.click(songs().getByRole('button', { name: /^3 手機新加入/ }));
  expect(audio.start).toHaveBeenLastCalledWith(expect.objectContaining({ bpm: 88, beats: 4 }));
});

it('keeps a remotely removed playing song until stop, then selects a surviving entry without auto-playing', () => {
  const view = mount();
  fireEvent.click(screen.getByRole('button', { name: '播放' }));
  audio.playing = true;
  const remote = { ...session, entries: [session.entries[1]] };
  view.rerender(<DrummerMode {...remote} language="zh" onClose={vi.fn()}/>);
  expect(tempo()).toHaveTextContent('72');
  expect(screen.getByTestId('chart')).toHaveTextContent('第一首');
  expect(songs().queryByRole('button', { name: /第一首/ })).toBeNull();
  audio.start.mockClear();
  fireEvent.click(screen.getByRole('button', { name: '停止' }));
  audio.playing = false;
  view.rerender(<DrummerMode {...remote} language="zh" onClose={vi.fn()}/>);
  expect(tempo()).toHaveTextContent('110');
  expect(audio.start).not.toHaveBeenCalled();
  view.rerender(<DrummerMode {...remote} entries={[]} language="zh" onClose={vi.fn()}/>);
  expect(screen.getByText('這份歌單還沒有可播放的歌曲。')).toBeInTheDocument();
});

it('applies an incoming tempo after stopping when the drummer has not overridden it', () => {
  const view = mount();
  fireEvent.click(screen.getByRole('button', { name: '播放' }));
  audio.playing = true;
  const remote = { ...session, entries: session.entries.map(entry => entry.id === 'a'
    ? { ...entry, song: { ...entry.song, tempo: 140 } } : entry) };
  view.rerender(<DrummerMode {...remote} language="zh" onClose={vi.fn()}/>);
  expect(tempo()).toHaveTextContent('72');
  fireEvent.click(screen.getByRole('button', { name: '停止' }));
  audio.playing = false;
  view.rerender(<DrummerMode {...remote} language="zh" onClose={vi.fn()}/>);
  expect(tempo()).toHaveTextContent('140');
});


it('keeps the same chart page and DOM when the same song receives a remote key edit', () => {
  const initial = { ...session, entries: [{ id: 'a', song: song('雙頁', 72) }] };
  const view = mount(initial);
  fireEvent.click(screen.getByRole('button', { name: '演出模式' }));
  const area = screen.getByLabelText('翻頁樂譜');
  vi.spyOn(area, 'getBoundingClientRect').mockReturnValue({ left: 0, width: 200 } as DOMRect);
  fireEvent(area, new MouseEvent('pointerdown', { clientX: 150, clientY: 100, bubbles: true }));
  fireEvent(area, new MouseEvent('pointerup', { clientX: 150, clientY: 100, bubbles: true }));
  const page = screen.getByText('第二頁內容');
  expect(page).not.toHaveAttribute('aria-hidden');
  view.rerender(<DrummerMode {...initial} entries={[{ ...initial.entries[0], song: { ...initial.entries[0].song, currentKey: 'D' } }]} language="zh" onClose={vi.fn()}/>);
  expect(screen.getByLabelText('翻頁樂譜')).toBe(area);
  expect(screen.getByText('第二頁內容')).toBe(page);
  expect(page).not.toHaveAttribute('aria-hidden');
  expect(screen.getByText('第一頁內容')).toHaveAttribute('aria-hidden', 'true');
  // If a page is removed remotely, clamp before paint instead of hiding all pages.
  view.rerender(<DrummerMode {...initial} entries={[{ ...initial.entries[0], song: song('單頁更新', 72) }]} language="zh" onClose={vi.fn()}/>);
  expect(screen.getByLabelText('翻頁樂譜')).toBe(area);
  expect(screen.getByTestId('chart')).toHaveTextContent('單頁更新');
});


it('leaves a manually scrolled song list in place when remote entries update', () => {
  const view = mount();
  const list = document.querySelector<HTMLElement>('.drummer-list-scroll')!;
  list.scrollTop = 240;
  vi.spyOn(list, 'getBoundingClientRect').mockReturnValue({ top: 0, bottom: 200, height: 200 } as DOMRect);
  const selected = songs().getByRole('button', { name: /^1 第一首/ });
  vi.spyOn(selected, 'getBoundingClientRect').mockReturnValue({ top: -240, bottom: -140 } as DOMRect);
  view.rerender(<DrummerMode {...session} entries={[...session.entries, { id: 'new', song: song('手機新增', 88) }]} language="zh" onClose={vi.fn()}/>);
  expect(list.scrollTop).toBe(240);
  expect(songs().getByRole('button', { name: /^1 第一首/ })).toBe(selected);
  expect(selected).toHaveAttribute('aria-current', 'true');
});

function viewportMedia(narrow = true, portrait = true, phoneLandscape = false) {
  const matches = new Map([
    ['(max-width: 599px)', narrow],
    ['(orientation: portrait)', portrait],
    ['(orientation: landscape) and (max-width: 1000px) and (max-height: 500px)', phoneLandscape]
  ]);
  const listeners = new Set<() => void>();
  vi.stubGlobal('matchMedia', vi.fn((query: string) => ({
    get matches() { return Boolean(matches.get(query)); },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener)
  })));
  return (next: boolean[]) => act(() => {
    [...matches.keys()].forEach((query, index) => matches.set(query, next[index]));
    listeners.forEach(notify => notify());
  });
}
it('does not paginate hidden phone charts when selecting songs; opens only the selected chart on demand', () => {
  viewportMedia();
  mount();
  expect(screen.queryByTestId('chart')).not.toBeInTheDocument();
  fireEvent.click(songs().getByRole('button', { name: /^2 第二首/ }));
  expect(tempo()).toHaveTextContent('110');
  expect(screen.queryByTestId('chart')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '樂譜' }));
  expect(screen.getByTestId('chart')).toHaveTextContent('第二首');
  fireEvent.click(screen.getByRole('button', { name: '歌單' }));
  expect(screen.queryByTestId('chart')).not.toBeInTheDocument();
});
it('mounts the current chart when rotating from phone landscape to a desktop chart layout', () => {
  const resize = viewportMedia(false, false, true);
  mount();
  fireEvent.click(songs().getByRole('button', { name: /^2 第二首/ }));
  expect(screen.queryByTestId('chart')).not.toBeInTheDocument();
  resize([false, false, false]);
  expect(screen.getByTestId('chart')).toHaveTextContent('第二首');
  expect(audio.stop).not.toHaveBeenCalled();
});
it('omits portrait performance charts and restores the normal tablet chart without stopping Click', () => {
  viewportMedia(false, true);
  audio.playing = true;
  mount();
  expect(screen.getByTestId('chart')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '演出模式' }));
  expect(screen.queryByTestId('chart')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '一般模式' }));
  expect(screen.getByTestId('chart')).toBeInTheDocument();
  expect(audio.stop).not.toHaveBeenCalled();
});
it('keeps config effects from replacing a pending song start and applies the latest tempo afterward', () => {
  const result = mount();
  audio.playing = true; audio.starting = true;
  audio.update.mockClear();
  fireEvent.click(songs().getByRole('button', { name: /^2 第二首/ }));
  fireEvent.click(screen.getByRole('button', { name: '增加 1 BPM' }));
  expect(audio.stop).not.toHaveBeenCalled();
  expect(audio.start).toHaveBeenCalledWith(expect.objectContaining({ bpm: 110 }));
  expect(audio.update).not.toHaveBeenCalled();
  audio.starting = false;
  result.rerender(<DrummerMode {...session} language="zh" onClose={vi.fn()}/>);
  expect(audio.update).toHaveBeenCalledWith(expect.objectContaining({ bpm: 111 }));
});
it('rejects a pasted BPM range without modifying the current tempo or truncating the draft', () => {
  mount(); openSoundSettings(); audio.update.mockClear();
  fireEvent.change(tempoInput(), { target: { value: '100–120' } });
  fireEvent.blur(tempoInput());
  expect(tempoInput()).toHaveValue('100–120'); expect(tempoInput()).toHaveAttribute('aria-invalid', 'true');
  expect(audio.update).not.toHaveBeenCalled();
  closeSoundSettings();
  expect(songs().getByRole('button', { name: /^1 第一首/ })).toHaveAccessibleName(/72 BPM/);
});

it('keeps duplicate songs distinguished by order without extra author lines in drummer mode', () => {
  mount({ ...session, entries: [
    { id: 'a', song: { ...song('Same God', 72), composer: 'Writer One' } },
    { id: 'b', song: { ...song('Same God', 72), composer: 'Writer Two' } },
    { id: 'c', song: { ...song('Unique', 72), composer: 'Writer Three' } },
  ] });
  expect(songs().getByRole('button', { name: /^1 Same God/ })).not.toHaveTextContent('Writer One');
  expect(songs().getByRole('button', { name: /^2 Same God/ })).not.toHaveTextContent('Writer Two');
  expect(songs().getByRole('button', { name: /^3 Unique/ })).not.toHaveTextContent('Writer Three');
});

it('keeps version and bilingual labels out of setlist rows while preserving the chart title', () => {
  const title = 'Same God（中英雙語／現場版本）';
  mount({ ...session, entries: [{ id: 'a', song: { ...song(title, 72), composer: 'Writer' } }] });
  const row = songs().getByRole('button', { name: /^1 Same God/ });
  expect(row).toHaveTextContent('Same God');
  expect(row).not.toHaveTextContent('中英雙語');
  expect(row).not.toHaveTextContent('Writer');
  expect(screen.getByTestId('chart')).toHaveTextContent(title);
});

it('keeps the drummer score inside the light paper scope in night mode', () => {
  document.documentElement.classList.add('dark');
  try {
    render(<DrummerMode {...session} language="zh" onClose={() => {}}/>);
    const paper = screen.getByTestId('chart').closest('[data-print-preview]');
    expect(paper).not.toBeNull();
    expect(paper).toHaveStyle({ colorScheme: 'light' });
  } finally { document.documentElement.classList.remove('dark'); }
});

it('disables typed BPM only on stage and restores manual input on return', () => {
  mount();
  fireEvent.click(screen.getByRole('button', { name:'演出模式' }));
  openSoundSettings(); expect(tempoInput()).toBeDisabled(); closeSoundSettings();
  fireEvent.click(screen.getByRole('button', { name:'增加 1 BPM' }));
  expect(tempo()).toHaveTextContent('73');
  fireEvent.click(screen.getByRole('button', { name:'一般模式' }));
  openSoundSettings(); expect(tempoInput()).toBeEnabled(); expect(tempoInput()).toHaveValue('73');
});

it.each([[1, '增加 1 BPM'], [-1, '減少 1 BPM']] as const)('repeats steps of ten while held (%i) without adding a single on release', (direction,label) => {
  vi.useFakeTimers();
  try {
    mount({...session,entries:[{id:'a',song:song('整十',77)}]});
    const button=screen.getByRole('button',{name:label});
    controlPointer(button,'pointerDown');
    act(()=>vi.advanceTimersByTime(449));
    expect(tempo()).toHaveTextContent('77');
    act(()=>vi.advanceTimersByTime(1));
    const first = direction === 1 ? 80 : 70;
    expect(tempo()).toHaveAttribute('aria-valuenow', String(first));
    act(()=>vi.advanceTimersByTime(500));
    expect(tempo()).toHaveTextContent(String(first+20*direction));
    controlPointer(button,'pointerUp');
    fireEvent.click(button,{detail:1}); act(()=>vi.advanceTimersByTime(1000));
    expect(tempo()).toHaveTextContent(String(first+20*direction));
    controlPointer(button,'pointerDown'); controlPointer(button,'pointerUp'); fireEvent.click(button,{detail:1});
    expect(tempo()).toHaveTextContent(String(first+21*direction));
  } finally {vi.useRealTimers();}
});

it('cancels a pending tempo hold on a lost touch or song change and clamps at the tempo limit', () => {
  vi.useFakeTimers();
  try {
    mount({...session,entries:[{id:'a',song:song('快速',395.25)},session.entries[1]]});
    const up=screen.getByRole('button',{name:'增加 1 BPM'});
    controlPointer(up,'pointerDown'); controlPointer(up,'pointerCancel'); act(()=>vi.advanceTimersByTime(800));
    expect(tempo()).toHaveTextContent('395.25');
    controlPointer(up,'pointerDown'); act(()=>vi.advanceTimersByTime(450)); expect(up).toBeDisabled();
    expect(tempo()).toHaveTextContent('400');
    controlPointer(screen.getByRole('button',{name:'減少 1 BPM'}),'pointerDown');
    fireEvent.click(screen.getByRole('button',{name:'下一首'})); act(()=>vi.advanceTimersByTime(900));
    expect(tempo()).toHaveTextContent('110');
  } finally {vi.useRealTimers();}
});

it('restores each account’s accents per arrangement on opening and when starting a different entry', () => {
  const open = (userId?: string) => render(<DrummerMode {...session} id="sunday" userId={userId} language="zh" onClose={vi.fn()}/>);
  localStorage.setItem('chordmaster.drummer-accents.v1:["drummer-a","sunday","a","4/4",false]', '[3,1,0,2]');
  localStorage.setItem('chordmaster.drummer-accents.v1:["drummer-a","sunday","b","4/4",false]', '[2,0,1,3]');

  const first = open('drummer-a');
  expect(audio.update).toHaveBeenLastCalledWith(expect.objectContaining({ beatLevels: [3, 2, 0, 2] }));
  fireEvent.click(screen.getByRole('button', { name:'第 1 拍：重音，點按切換' }));
  fireEvent.click(screen.getByRole('button', { name:'第 4 拍：一般，點按切換' }));
  fireEvent.click(songs().getByRole('button', { name:/2 第二首/ }));
  expect(audio.start).toHaveBeenLastCalledWith(expect.objectContaining({ beatLevels: [2, 0, 2, 3] }));
  fireEvent.click(screen.getByRole('button', { name:'第 3 拍：一般，點按切換' }));
  first.unmount();

  for (const user of ['drummer-b', undefined]) {
    const other = open(user);
    expect(audio.update).toHaveBeenLastCalledWith(expect.objectContaining({ beatLevels: [3, 2, 2, 2] }));
    other.unmount();
  }
  open('drummer-a');
  expect(audio.update).toHaveBeenLastCalledWith(expect.objectContaining({ beatLevels: [0, 2, 0, 3] }));
  fireEvent.click(songs().getByRole('button', { name:/2 第二首/ }));
  expect(audio.start).toHaveBeenLastCalledWith(expect.objectContaining({ beatLevels: [2, 0, 3, 3] }));
  fireEvent.click(songs().getByRole('button', { name:/4 第一首/ }));
  expect(audio.start).toHaveBeenLastCalledWith(expect.objectContaining({ beatLevels: [3, 2, 2, 2] }));
});

it('scrubs the BPM relative to the press, ignores vertical drags, and restores the arrangement tempo on stage', () => {
  mount();
  fireEvent.click(screen.getByRole('button',{name:'演出模式'}));
  const slider = tempo();
  const point = (type: string, x: number, y: number) => {
    const event = new MouseEvent(type, {clientX:x,clientY:y,button:0,bubbles:true});
    Object.defineProperty(event,'pointerId',{value:1});
    fireEvent(slider,event);
  };
  point('pointerdown',100,60); point('pointermove',103,61); point('pointerup',103,61);
  expect(slider).toHaveAttribute('aria-valuenow','72');
  point('pointerdown',100,60); point('pointermove',113,95); point('pointerup',148,98);
  expect(slider).toHaveAttribute('aria-valuenow','72');
  point('pointerdown',100,60); point('pointermove',148,61);
  expect(slider).toHaveAttribute('aria-valuenow','84');
  point('pointerup',80,61);
  expect(slider).toHaveAttribute('aria-valuenow','67');
  fireEvent.keyDown(slider,{key:'ArrowRight'}); expect(slider).toHaveAttribute('aria-valuenow','68');
  fireEvent.keyDown(slider,{key:'End'}); expect(slider).toHaveAttribute('aria-valuenow','400');
  fireEvent.click(screen.getByRole('button',{name:'還原速度'})); expect(slider).toHaveAttribute('aria-valuenow','72');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
});
