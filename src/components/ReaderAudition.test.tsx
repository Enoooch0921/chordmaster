import { fireEvent, render, screen, within } from '@testing-library/react';
import { useRef, useState } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { AUDITION_SHORTCUT } from '../constants/keyboardShortcuts';
import { DEFAULT_PRACTICE_TUNING } from '../lib/practiceTuning';
import type { Song } from '../types';
import ReaderAudition from './ReaderAudition';

const playback = vi.hoisted(() => ({ play: vi.fn(), stop: vi.fn() }));
vi.mock('../lib/auditionPiano', () => ({
  AuditionPiano: class {
    play = playback.play;
    stop = playback.stop;
    dispose = vi.fn();
    setPracticeTuning = vi.fn();
    setMetronomeEnabled = vi.fn();
    setMelodyEnabled = vi.fn();
  }
}));

const song: Song = {
  title: '鍵盤測試',
  originalKey: 'C',
  currentKey: 'C',
  timeSignature: '4/4',
  sections: [{ id: 'verse', title: 'Verse', bars: [{ id: 'bar', chords: ['C'] }, { id: 'next', chords: ['G', 'Am'] }] }],
};
const tuning = { tuning: DEFAULT_PRACTICE_TUNING, setTuning: vi.fn() };
const onPlaybackChange = vi.fn();
const optionP = { altKey: true, code: 'KeyP', key: 'π' };

function ReaderFixture({ chartVisible = true, hidePanel = false, modal = false, editable = false,
  selectedBar = null, onEdit = vi.fn() }: {
  chartVisible?: boolean; hidePanel?: boolean; modal?: boolean; editable?: boolean;
  selectedBar?: { sectionIndex: number; barIndex: number } | null; onEdit?: () => void;
}) {
  const chart = useRef<HTMLDivElement>(null);
  const [host, setHost] = useState<HTMLSpanElement | null>(null);
  return <>
    <span ref={setHost} />
    <div ref={chart} role="region" aria-label="樂譜" tabIndex={0}>
      {song.sections[0].bars.map((bar, i) => <div key={bar.id} data-testid={bar.id} data-audition-chart="score"
        data-audition-section-index={0} data-audition-bar-index={i}>
        <span data-audition-edit-target data-audition-beat={1} onClick={editable ? onEdit : undefined}>{bar.chords.at(-1)}</span>
        {editable && <div data-preview-hover-field="chords" onClick={onEdit}>空和弦拍</div>}
      </div>)}
    </div>
    <input aria-label="搜尋" />
    {modal && <div role="dialog" aria-modal="true" aria-label="設定" />}
    <ReaderAudition chartRef={chart} chartVisible={chartVisible} hidePanel={hidePanel} identity="score"
      language="zh" canEditChart={editable} selectedBar={selectedBar} onPlaybackChange={onPlaybackChange} playbackTuning={tuning} song={song} triggerHost={host} />
  </>;
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  playback.play.mockResolvedValue(undefined);
});

it('plays the first measure on the first click and stops on the next click', async () => {
  render(<ReaderFixture />);
  const play = screen.getByRole('button', { name: '播放' });
  expect(play).toHaveAttribute('aria-keyshortcuts', AUDITION_SHORTCUT);
  fireEvent.click(play);
  await screen.findByRole('button', { name: '停止播放' });
  expect(playback.play).toHaveBeenCalledTimes(1);
  expect(playback.play.mock.lastCall?.[0].bars[0].barId).toBe('bar');
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(play);
  expect(playback.stop).toHaveBeenCalledTimes(1);
  expect(play).toHaveAccessibleName('播放');
});

it('starts from the chosen blank measure and lets a chord or an empty chord slot reopen editing', () => {
  const edit = vi.fn();
  render(<ReaderFixture editable onEdit={edit} />);
  const bar = screen.getByTestId('next');
  fireEvent.click(bar);
  expect(bar).toHaveAttribute('data-audition-start');
  expect(edit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '播放' }));
  expect(playback.play.mock.lastCall?.[0].bars[0]).toMatchObject({ barId: 'next', firstBeat: 0 });
  fireEvent.click(within(bar).getByText('Am'));
  expect(edit).toHaveBeenCalledTimes(1);
  expect(playback.stop).toHaveBeenCalledTimes(1);
  fireEvent.click(within(bar).getByText('空和弦拍'));
  expect(edit).toHaveBeenCalledTimes(2);
});

it('uses the physical touch location when the browser directs a gap tap onto an editing control', () => {
  const edit = vi.fn();
  render(<ReaderFixture editable onEdit={edit} />);
  const bar = screen.getByTestId('next');
  const chord = within(bar).getByText('Am');
  const hit = vi.fn().mockReturnValue(bar);
  Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: hit });
  const touch = { pointerType: 'touch', pointerId: 2, isPrimary: true, clientX: 182, clientY: 247 };
  try {
    fireEvent.pointerDown(chord, touch);
    fireEvent.pointerUp(chord, touch);
    fireEvent.click(chord, { detail: 1, clientX: 182, clientY: 241 });
    expect(bar).toHaveAttribute('data-audition-start');
    expect(edit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '播放' }));
    expect(playback.play.mock.lastCall?.[0].bars[0]).toMatchObject({ barId: 'next', firstBeat: 0 });

    hit.mockReturnValue(chord);
    fireEvent.pointerDown(chord, touch);
    fireEvent.pointerUp(chord, touch);
    fireEvent.click(chord, { detail: 1 });
    expect(edit).toHaveBeenCalledTimes(1);
    expect(playback.stop).toHaveBeenCalledTimes(1);

    hit.mockReturnValue(bar);
    fireEvent.pointerDown(chord, touch);
    fireEvent.pointerCancel(chord, touch);
    fireEvent.click(chord, { detail: 0 });
    expect(edit).toHaveBeenCalledTimes(2);
  } finally {
    Reflect.deleteProperty(document, 'elementFromPoint');
  }
});

it('takes an explicit read-only start even when whole-map playback was previously saved', () => {
  localStorage.setItem('chordmaster.audition.v1.guest.scope', 'map');
  render(<ReaderFixture />);
  fireEvent.click(screen.getByText('Am'));
  fireEvent.click(screen.getByRole('button', { name: '播放' }));
  expect(playback.play.mock.lastCall?.[0].bars[0]).toMatchObject({ barId: 'next', firstBeat: 1 });
  expect(localStorage.getItem('chordmaster.audition.v1.guest.scope')).toBe('map');
});

it('uses the last edited bar and keeps modified clicks out of start selection', () => {
  render(<ReaderFixture selectedBar={{ sectionIndex: 0, barIndex: 1 }} />);
  fireEvent.click(screen.getByTestId('bar'), { shiftKey: true });
  fireEvent.click(screen.getByRole('button', { name: '播放' }));
  expect(playback.play.mock.lastCall?.[0].bars[0].barId).toBe('next');
});

it('opens settings independently and keeps playback running when settings close', () => {
  const geometry = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 100, 180, 50));
  try {
    render(<ReaderFixture />);
    const settings = screen.getByRole('button', { name: '試聽設定' });
    fireEvent.click(settings);
    const dialog = screen.getByRole('dialog', { name: '試聽設定' });
    expect(playback.play).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: '下一小節' }));
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(settings).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: '播放' }));
    expect(playback.play.mock.lastCall?.[0].bars[0].barId).toBe('next');
    fireEvent.click(settings);
    fireEvent.click(screen.getByRole('button', { name: '關閉試聽設定' }));
    expect(settings).toHaveAttribute('aria-expanded', 'false');
    expect(settings).toHaveFocus();
    expect(screen.getByRole('button', { name: '停止播放' })).toBeEnabled();
    expect(playback.stop).not.toHaveBeenCalled();
  } finally {
    geometry.mockRestore();
  }
});

it('uses Option+P on the score without reopening on key repeat', () => {
  render(<ReaderFixture />);
  fireEvent.keyDown(document.body, optionP);
  expect(playback.play).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(document.body, { ...optionP, repeat: true });
  expect(playback.stop).not.toHaveBeenCalled();
  fireEvent.keyDown(screen.getByRole('region', { name: '樂譜' }), optionP);
  expect(playback.stop).toHaveBeenCalledTimes(1);
});

it('leaves keyboard input alone in other fields and while the reader is covered or hidden', () => {
  const view = render(<ReaderFixture />);
  fireEvent.keyDown(screen.getByRole('textbox', { name: '搜尋' }), optionP);
  fireEvent.keyDown(document.body, { ...optionP, isComposing: true });
  view.rerender(<ReaderFixture modal />);
  fireEvent.keyDown(document.body, optionP);
  view.rerender(<ReaderFixture chartVisible={false} hidePanel />);
  fireEvent.keyDown(document.body, optionP);
  expect(playback.play).not.toHaveBeenCalled();
});
