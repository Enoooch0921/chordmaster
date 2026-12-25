import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import SongMetadataPanel from './SongMetadataPanel';
import type { Song } from '../types';

const initial: Song = { title: 'Demo', originalKey: 'C', currentKey: 'C', timeSignature: '4/4', sections: [], tempo: 93.5,
  references: { band: { bpm: 399, key: 'D' } } };
const saved = vi.fn();
const preference = 'chordmaster.song-info-section.v1';
function Form({ allow = true, focus = false }: { allow?: boolean; focus?: boolean }) {
  const [song, setSong] = React.useState(initial);
  return <SongMetadataPanel song={song} onChange={value => { saved(value); setSong(value); }} language="zh"
    deviceLayout="phone" presentation="popover" showReferenceFields={allow} initialFocusField={focus ? 'tempo' : undefined} />;
}
const tab = (name: string) => screen.getByRole('tab', { name });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
beforeEach(() => {
  saved.mockClear();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  localStorage.removeItem(preference);
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); localStorage.removeItem(preference); });

it.each(['step', 'type', 'clear', 'wait'])('handles %s after a live TAP estimate without overwriting the next edit', action => {
  vi.useFakeTimers();
  render(<Form />);
  fireEvent.click(tab('參考音源'));
  const band = within(screen.getByRole('group', { name: '樂團版本' }));
  const bpm = band.getByLabelText('BPM');
  fireEvent.change(bpm, { target: { value: '76' } });
  fireEvent.blur(bpm);
  const tap = band.getByRole('button', { name: 'TAP' });
  for (let i = 0; i < 4; i++) {
    act(() => vi.advanceTimersByTime(432));
    fireEvent.keyDown(tap, { key: 'Enter' });
    fireEvent.keyUp(tap, { key: 'Enter' });
  }
  act(() => vi.advanceTimersByTime(410));
  expect(tap).toHaveTextContent('139');
  if (action === 'step') {
    press('樂團版本增加 1 BPM');
    expect(bpm).toHaveValue('140');
  } else if (action !== 'wait') {
    fireEvent.change(bpm, { target: { value: action === 'clear' ? '' : '93' } });
    fireEvent.blur(bpm);
  }
  act(() => vi.advanceTimersByTime(3100));
  const expected = action === 'step' ? 140 : action === 'wait' ? 139 : action === 'clear' ? undefined : 93;
  expect(saved.mock.lastCall?.[0].references.band.bpm).toBe(expected);
  expect(saved.mock.lastCall?.[0].references.vocal).toBeUndefined();
  expect(bpm).toHaveValue(String(expected ?? ''));
});

it('remembers only available sections, with priority for direct entry and no song writes', () => {
  const first = render(<Form />);
  fireEvent.click(tab('參考音源'));
  first.unmount();
  const next = render(<Form />);
  expect(tab('參考音源')).toHaveAttribute('aria-selected', 'true');
  next.rerender(<Form allow={false} />);
  expect(tab('歌曲資料')).toHaveAttribute('aria-selected', 'true');
  expect(screen.queryByRole('group', { name: '樂團版本' })).toBeNull();
  next.unmount();
  const direct = render(<Form focus />);
  expect(tab('歌曲資料')).toHaveAttribute('aria-selected', 'true');
  direct.unmount();
  expect(localStorage.getItem(preference)).toBe('references');
  localStorage.setItem(preference, 'unknown');
  render(<Form />);
  expect(tab('歌曲資料')).toHaveAttribute('aria-selected', 'true');
  expect(saved).not.toHaveBeenCalled();
});

it('still switches sections when storage is blocked', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
  render(<Form />);
  expect(tab('歌曲資料')).toHaveAttribute('aria-selected', 'true');
  fireEvent.click(tab('譜面設定'));
  expect(tab('譜面設定')).toHaveAttribute('aria-selected', 'true');
  expect(saved).not.toHaveBeenCalled();
});

it('steps by one per click, retains decimals, caps both ends and keeps blank version values independent', () => {
  render(<Form />);
  press('歌曲速度增加 1 BPM');
  press('歌曲速度增加 1 BPM');
  expect(saved.mock.lastCall?.[0]).toEqual({ ...initial, tempo: 95.5 });
  fireEvent.click(tab('參考音源'));
  const band = within(screen.getByRole('group', { name: '樂團版本' })).getByLabelText('BPM');
  const vocal = within(screen.getByRole('group', { name: '歌手版本' })).getByLabelText('BPM');
  expect(vocal).toHaveValue('');
  press('樂團版本增加 1 BPM');
  expect(band).toHaveValue('400');
  expect(screen.getByRole('button', { name: '樂團版本增加 1 BPM' })).toBeDisabled();
  press('歌手版本減少 1 BPM');
  press('歌手版本減少 1 BPM');
  expect(vocal).toHaveValue('93.5');
  fireEvent.change(vocal, { target: { value: '20' } });
  fireEvent.blur(vocal);
  expect(screen.getByRole('button', { name: '歌手版本減少 1 BPM' })).toBeDisabled();
  fireEvent.change(vocal, { target: { value: '' } });
  fireEvent.blur(vocal);
  expect(saved.mock.lastCall?.[0]).toEqual({ ...initial, tempo: 95.5, references: { band: { bpm: 400, key: 'D' } } });
});