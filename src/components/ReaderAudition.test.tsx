import { fireEvent, render, screen } from '@testing-library/react';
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
  sections: [{ id: 'verse', title: 'Verse', bars: [{ id: 'bar', chords: ['C'] }] }],
};
const tuning = { tuning: DEFAULT_PRACTICE_TUNING, setTuning: vi.fn() };
const onPlaybackChange = vi.fn();
const optionP = { altKey: true, code: 'KeyP', key: 'π' };

function ReaderFixture({ chartVisible = true, hidePanel = false, modal = false }) {
  const chart = useRef<HTMLDivElement>(null);
  const [host, setHost] = useState<HTMLSpanElement | null>(null);
  return <>
    <span ref={setHost} />
    <div ref={chart} role="region" aria-label="樂譜" tabIndex={0} />
    <input aria-label="搜尋" />
    {modal && <div role="dialog" aria-modal="true" aria-label="設定" />}
    <ReaderAudition chartRef={chart} chartVisible={chartVisible} hidePanel={hidePanel} identity="score"
      language="zh" onPlaybackChange={onPlaybackChange} playbackTuning={tuning} song={song} triggerHost={host} />
  </>;
}

function openAudition() {
  fireEvent.click(screen.getByRole('button', { name: '試聽', expanded: false }));
  return screen.getByRole('region', { name: '和弦試聽' });
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  playback.play.mockResolvedValue(undefined);
});

it('uses Option+P to start and stop the open audition without replaying on key repeat', async () => {
  render(<ReaderFixture />);
  fireEvent.keyDown(document.body, optionP);
  expect(playback.play).not.toHaveBeenCalled();

  const audition = openAudition();
  expect(screen.getByRole('button', { name: /試聽從這裡/ })).toHaveAttribute('aria-keyshortcuts', AUDITION_SHORTCUT);
  fireEvent.keyDown(audition, optionP);
  await screen.findByRole('button', { name: '停止試聽' });
  expect(playback.play).toHaveBeenCalledTimes(1);
  expect(audition).toHaveFocus();

  fireEvent.keyDown(audition, { ...optionP, repeat: true });
  expect(playback.stop).not.toHaveBeenCalled();
  fireEvent.keyDown(screen.getByRole('region', { name: '樂譜' }), optionP);
  expect(playback.stop).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button', { name: /試聽從這裡/ })).toBeEnabled();

  const collapse = screen.getByRole('button', { name: '收起試聽面板' });
  expect(collapse).toHaveAttribute('aria-keyshortcuts', 'Escape');
  fireEvent.keyDown(collapse, { key: 'Escape' });
  expect(screen.getByRole('button', { name: '試聽', expanded: false })).toHaveFocus();
});

it('leaves keyboard input alone in other fields and while the reader is covered or hidden', () => {
  const view = render(<ReaderFixture />);
  const audition = openAudition();
  fireEvent.keyDown(screen.getByRole('textbox', { name: '搜尋' }), optionP);
  fireEvent.keyDown(audition, { ...optionP, isComposing: true });
  view.rerender(<ReaderFixture modal />);
  fireEvent.keyDown(document.body, optionP);
  view.rerender(<ReaderFixture chartVisible={false} hidePanel />);
  fireEvent.keyDown(document.body, optionP);
  expect(playback.play).not.toHaveBeenCalled();
});
