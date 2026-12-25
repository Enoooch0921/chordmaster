import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { Song } from '../types';
import ChartLyricsSettings from './ChartLyricsSettings';
import ChordSheet from './ChordSheet';
import lyricStyles from './ChartLyricLine.css?raw';
import { chartLyricBlocks, chartPairing, lyricPlan } from '../utils/chartLyrics';

vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

const sample: Song = {
  title: '練習', originalKey: 'C', currentKey: 'C', timeSignature: '4/4',
  sections: [{ id: 's1', title: 'Verse', bars: Array.from({ length: 8 }, (_, i) => ({ id: `b${i}`, chords: ['C'] })) }],
  lyricsDoc: { chinese: '', blocks: [
    { id: 'l1', marker: 'V1', chinese: '雨停了 你推開窗 晨光落在 琴上\n我輕輕 撥動琴弦 你跟著我 唱', english: '' },
    { id: 'l2', marker: '主歌二', chinese: '風吹來 你笑著說 街角開了 花朵', english: '' }
  ] }
};

it('keeps the original section badges when the lyrics and chords share a row', () => {
  const song = structuredClone(sample);
  song.sections.push({ ...structuredClone(song.sections[0]), id: 's2', title: 'Chorus' });
  song.lyricsDoc!.blocks![1].marker = 'Chorus';
  const { container, rerender } = render(<ChordSheet song={song} language="zh" currentKey="C" />);
  const badges = () => Array.from(container.querySelectorAll<HTMLElement>('[data-preview-section-title]'), node =>
    [node.style.color, node.style.backgroundColor, node.style.borderColor]);
  const original = badges();
  expect(original).toHaveLength(2);
  expect(original[0]).not.toEqual(original[1]);
  rerender(<ChordSheet song={{ ...song, chartLyrics: { enabled: true } }} language="zh" currentKey="C" />);
  expect(container.querySelectorAll('[data-chart-lyric-row] [data-preview-section-title]')).toHaveLength(2);
  expect(badges()).toEqual(original);
  // jsdom does not apply nested CSS selectors over the inline badge palette.
  expect(lyricStyles).not.toContain('[data-preview-section-title]');
});

it('omits punctuation from tap targets, silent cells and the printed chart', () => {
  const song = structuredClone(sample);
  song.lyricsDoc!.blocks![0].chinese = '雨停了，你推開窗。（晨光）！…琴上。\n我輕輕、撥動琴弦；你跟著我，唱！';
  song.chartLyrics = { enabled: true };
  function Form() {
    const [value, setValue] = React.useState(song);
    return <><ChartLyricsSettings direct song={value} zh={false} onChange={chartLyrics => setValue({ ...value, chartLyrics })} />
      <ChordSheet song={value} language="en" currentKey="C" /></>;
  }
  const { container } = render(<Form />);
  for (const node of container.querySelectorAll('.chart-pair-chars, .chart-pair-measures, [data-print-page] [data-chart-lyrics]')) {
    expect(node.textContent).not.toMatch(/[、，。（）！…；]/);
  }
  fireEvent.click(screen.getByRole('button', { name: 'Leave bar empty' }));
  expect(screen.getByRole('button', { name: 'Bar 1' })).not.toHaveTextContent('·');
  fireEvent.click(screen.getByRole('button', { name: 'Restore vocals' }));
  expect(screen.getByRole('button', { name: 'Bar 1' })).toHaveTextContent('雨停了');
});

function Editor() {
  const [song, setSong] = React.useState(sample);
  return <><ChartLyricsSettings song={song} zh onChange={chartLyrics => setSong({ ...song, chartLyrics })} />
    <ChordSheet song={song} currentKey="C" language="zh" /></>;
}

it('transfers a later initial on the first tap and preserves the next beat', () => {
  const { container } = render(<Editor />);
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  press('歌詞配對');
  const chars = within(screen.getByRole('group', { name: '點選小節首字' }));
  press('第 3 小節');
  press('第 4 拍');
  press('第 2 小節');
  const tapStart = () => fireEvent.click(chars.getByRole('button', { name: '晨' }));
  expect(screen.getByRole('button', { name: '第 3 小節' })).toHaveTextContent('晨光落在');
  tapStart();
  expect(screen.getByRole('button', { name: '第 2 小節' })).toHaveTextContent('晨');
  expect(screen.getByRole('button', { name: '第 3 小節' })).toHaveTextContent('光落在');
  expect(chars.getByRole('button', { name: '晨' })).toHaveAttribute('aria-pressed', 'true');
  press('第 3 小節');
  expect(screen.getByText('第 4 拍')).toBeVisible();
  press('復原');
  press('第 2 小節');
  expect(container.querySelector('.chart-pair-chars [aria-pressed=true]')).toHaveTextContent('你');
});

it('uses one extra fixed line only on the row where both verses sing and restores it on undo', () => {
  const { container } = render(<Editor />);
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  const double = () => container.querySelectorAll('[data-chart-double-lyrics]');
  expect(container.querySelector('[data-chart-lyrics]')).toBeNull();
  press('顯示歌詞');
  expect(double()).toHaveLength(1);
  expect(double()[0]).toHaveStyle({ flexBasis: '24px' });
  expect(double()[0].querySelectorAll('[data-chart-lyrics=measure][data-rows="2"]')).toHaveLength(4);
  press('歌詞配對');
  const chars = screen.getByRole('group', { name: '點選小節首字' });
  fireEvent.click(within(chars).getByRole('button', { name: '停' }));
  expect(container.querySelector('[data-chart-lyrics=pickup]')).toHaveTextContent('雨');
  expect(container.querySelector('.chart-pair-editor input[type=text]')).toBeNull();
  expect(screen.queryByRole('checkbox')).toBeNull();
  press('配對設定');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Verse 2' }));
  expect(double()).toHaveLength(0);
  press('復原');
  expect(double()).toHaveLength(1);
  fireEvent.change(screen.getByLabelText('譜上顯示'), { target: { value: 'l1' } });
  expect(double()).toHaveLength(0);
  expect(container.querySelector('[data-chart-lyrics=pickup]')).toHaveTextContent('雨');
  press('重設此段切分');
  expect(container.querySelector('[data-chart-lyrics=pickup]')).toBeNull();
  press('顯示歌詞');
  expect(container.querySelector('[data-chart-lyrics]')).toBeNull();
});

it('automatically splits the sixth bar and preserves a manual empty beat until reset', () => {
  const song = structuredClone(sample);
  song.sections[0].bars[5].chords = ['C','','G/B',''];
  song.lyricsDoc!.blocks![0].chinese = '雨停了 你推開窗 晨光落在 琴上\n遠山 小木船 河流 晚風';
  song.chartLyrics = { enabled: true };
  function Form() {
    const [value, setValue] = React.useState(song);
    return <><ChartLyricsSettings direct song={value} zh onChange={chartLyrics => setValue({ ...value, chartLyrics })} />
      <ChordSheet song={value} language="zh" currentKey="C" /></>;
  }
  const { container } = render(<Form />);
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  const parts = () => Array.from(container.querySelectorAll('[data-lyric-chord]'), e => e.textContent);
  expect(parts()).toEqual(['小木','船']);
  press('第 6 小節'); press('對齊和弦'); press('3 · G/B'); press('清除此對齊');
  expect(parts()).toEqual(['小木船']);
  press('連寫');
  expect(parts()).toEqual([]);
  expect(container.querySelectorAll('.sheet-bar')[5]).toHaveTextContent('小木船');
  press('自動分配');
  expect(parts()).toEqual(['小木','船']);
  press('復原');
  expect(parts()).toEqual([]);
});

it('pairs unequal and repeated chords, prevents crossed links, clears a link and undoes it', () => {
  const song = structuredClone(sample);
  song.sections[0].bars[2].chords = ['F','F','','G/B'];
  song.chartLyrics = { enabled: true };
  function Form() {
    const [value, setValue] = React.useState(song);
    return <><ChartLyricsSettings direct song={value} zh onChange={chartLyrics => setValue({ ...value, chartLyrics })} />
      <ChordSheet song={value} language="zh" currentKey="C" /></>;
  }
  const { container } = render(<Form />);
  const button = (name: string) => screen.getByRole('button', { name });
  const press = (name: string) => fireEvent.click(button(name));
  press('第 3 小節'); press('對齊和弦'); press('2 · F'); press('光'); press('4 · G/B');
  expect(button('晨')).toBeDisabled();
  press('在');
  expect(container.querySelector('[data-lyric-chord="2"]')).toHaveTextContent('光落');
  expect(container.querySelector('[data-lyric-chord="4"]')).toHaveTextContent('在');
  press('清除此對齊');
  const lanes = container.querySelectorAll('.chart-aligned-lyrics');
  expect(lanes[0].querySelector('[data-lyric-chord="4"]')).toBeNull();
  expect(lanes[1].querySelector('[data-lyric-chord="4"]')).toHaveTextContent('了');
  press('復原'); press('收合');
  expect(container.querySelector('[data-lyric-chord="4"]')).toHaveTextContent('在');
  expect(container.querySelector('.chart-aligned-lyrics')).toHaveTextContent('晨光落在');
});

it('keeps a cue above the chord and edits an independent previous-bar entry in the same lane', () => {
  const song = structuredClone(sample);
  song.sections[0].bars[3].label = 'MD CUE';
  song.chartLyrics = { enabled: true };
  function Form() {
    const [value, setValue] = React.useState(song);
    return <><ChartLyricsSettings direct song={value} zh onChange={chartLyrics => setValue({ ...value, chartLyrics })} />
      <ChordSheet song={value} language="zh" currentKey="C" onElementClick={vi.fn()} /></>;
  }
  const { container } = render(<Form />);
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  expect(container.querySelector('[data-preview-bar-label]')?.className).toContain('-top-');
  expect(container.querySelector('[data-chart-lyrics][data-below]')).toBeNull();
  press('第 3 小節'); press('第 2 拍'); press('第 4 小節'); press('第 3 拍'); press('提前到上小節');
  const moved = () => container.querySelector('[data-advance-beat]');
  expect(moved()).toHaveTextContent('晨光落在琴');
  expect(moved()).toHaveAttribute('data-advance-beat', '3');
  press('全部'); press('後半拍');
  expect(moved()).toHaveTextContent('晨光落在琴上');
  expect(moved()).toHaveAttribute('data-advance-beat', '3.5');
  press('取消提前');
  expect(moved()).toBeNull();
  expect(screen.getByRole('button', { name: '第 3 拍' })).toHaveAttribute('aria-pressed','true');
  press('復原');
  expect(moved()).toHaveTextContent('晨光落在琴上');
});

it('previews the same tail as the score and lets a singer choose and undo a line pickup', () => {
  const song = structuredClone(sample);
  const pair = chartPairing(song, 0, chartLyricBlocks(song));
  const { cuts } = lyricPlan(pair, pair.matches[0]);
  cuts.starts[4] += 2;
  cuts.delays = [0,0,0,0,3];
  song.chartLyrics = { enabled: true, sections: [{ sectionId: pair.id, cuts: [cuts] }] };
  function Form() {
    const [value, setValue] = React.useState(song);
    return <><ChartLyricsSettings direct song={value} zh onChange={chartLyrics => setValue({ ...value, chartLyrics })} />
      <ChordSheet song={value} language="zh" currentKey="C" /></>;
  }
  const { container } = render(<Form />);
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  const tails = () => Array.from(container.querySelectorAll('.chart-pair-measures em, [data-chart-lyrics=measure] em'), e => e.textContent);
  press('第 5 小節');
  expect(tails()).toEqual(['我輕', '我輕']);
  press('前面的詞移回行首');
  expect(tails()).toEqual([]);
  expect(container.querySelector('[data-chart-lyrics=pickup]')).toHaveTextContent('我輕');
  press('前面的詞移到上行末');
  expect(tails()).toEqual(['我輕', '我輕']);
  press('復原');
  expect(tails()).toEqual([]);
  expect(container.querySelector('[data-chart-lyrics=measure] span[style*="75%"]')).toHaveTextContent('輕');
});

it('allows a page break for a full page of paired verses without dropping any words', () => {
  const song: Song = { ...sample, chartLyrics: { enabled: true },
    sections: [{ ...sample.sections[0], bars: Array.from({ length: 40 }, (_, i) => ({ id: `b${i}`, chords: ['C'] })) }],
    lyricsDoc: { chinese: '', blocks: sample.lyricsDoc!.blocks!.map(b => ({ ...b, chinese: Array(10).fill('白帆船 落 天 青').join('\n') })) } };
  const pair = chartPairing(song, 0, chartLyricBlocks(song));
  const { cuts } = lyricPlan(pair, pair.matches[0]);
  cuts.starts = cuts.starts.map((value, i) => i % 4 === 0 ? value + 2 : value);
  cuts.delays = cuts.starts.map((_, i) => i % 4 === 0 ? 3.5 : 0);
  song.chartLyrics!.sections = [{ sectionId: pair.id, cuts: [cuts] }];
  const { container } = render(<ChordSheet song={song} currentKey="C" language="zh" />);
  expect(container.querySelectorAll('[data-print-page]')).toHaveLength(2);
  expect(container.querySelectorAll('[data-chart-double-lyrics]')).toHaveLength(10);
  expect(container.querySelectorAll('[data-chart-lyrics=measure] span')).toHaveLength(80);
  expect(container.querySelectorAll('[data-chart-lyrics=pickup]')).toHaveLength(1);
  expect(container.querySelectorAll('[data-chart-lyrics=measure] em')).toHaveLength(9);
  const pages = container.querySelectorAll('[data-print-page]');
  expect(Array.from(pages[0].querySelectorAll('[data-chart-lyrics=measure]')).at(-1)?.textContent).toBe('青白帆青');
  expect(pages[1].querySelector('[data-chart-lyrics=measure]')?.textContent).toBe('船白帆船');
});

it('allows direct pairing with the display off and does not turn it on when editing or undoing', () => {
  const update = vi.fn();
  function Direct() {
    const [song, setSong] = React.useState(sample);
    return <ChartLyricsSettings song={song} zh direct onChange={chartLyrics => { update(chartLyrics); setSong({ ...song, chartLyrics }); }} />;
  }
  render(<Direct />);
  const toggle = screen.getByRole('button', { name: '顯示歌詞' });
  expect(screen.getByRole('button', { name: 'Verse 2' })).toBeVisible();
  expect(screen.getByText('第 1 小節')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: '配對設定' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Verse 2' }));
  expect(update).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: false }));
  expect(toggle).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(toggle);
  fireEvent.click(screen.getByRole('button', { name: '復原' }));
  expect(toggle).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('checkbox', { name: 'Verse 2' })).toBeChecked();
});

it('offers pairing when hidden, including an empty-lyrics hint, without writing to the song', () => {
  const update = vi.fn();
  render(<ChartLyricsSettings song={{ ...sample, lyricsDoc: undefined }} zh onChange={update} />);
  const button = screen.getByRole('button', { name: '歌詞配對' });
  fireEvent.click(button);
  expect(screen.getByText(/請先在「歌詞」/)).toBeVisible();
  fireEvent.click(button);
  expect(update).not.toHaveBeenCalled();
});

it('delays a single verse in half beats and supports undo, reset and silence', () => {
  const { container } = render(<Editor />);
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  press('歌詞配對');
  press('顯示歌詞');
  fireEvent.click(within(screen.getByRole('group', { name: '點選小節首字' })).getByRole('button', { name: '停' }));
  press('第 2 拍');
  const offset = () => Array.from(container.querySelectorAll<HTMLElement>('[data-chart-lyrics=measure] span')).map(span => span.style.getPropertyValue('--vocal-entry'));
  expect(screen.getByText('第 2 拍')).toBeVisible();
  expect(offset()[0]).toContain('25%');
  expect(offset().slice(1).every(value => !value)).toBe(true);
  expect(container.querySelector('[data-chart-lyrics=pickup]')).toHaveTextContent('雨');
  expect(container.querySelector('[data-chart-lyrics=pickup] span')).not.toHaveAttribute('style', expect.stringContaining('margin-left'));
  press('Verse 2');
  expect(screen.getByText('第 1 拍')).toBeVisible();
  press('Verse 1');
  press('第 1 拍');
  expect(offset()[0]).toBe('');
  press('復原');
  expect(offset()[0]).toContain('25%');
  press('後半拍');
  expect(screen.getByText('第 2 拍後半')).toBeVisible();
  press('此小節不唱');
  expect(screen.getByRole('button', { name: '後半拍' })).toBeDisabled();
  press('恢復演唱');
  expect(screen.getByText('第 2 拍後半')).toBeVisible();
  press('復原');
  expect(screen.getByRole('button', { name: '恢復演唱' })).toBeVisible();
  press('復原');
  press('配對設定');
  press('重設此段切分');
  expect(screen.getByText('第 1 拍')).toBeVisible();
});

it('follows a meter change in the preceding bar and bounds the last entry to half a beat before the end', () => {
  const updated = structuredClone(sample);
  updated.sections[0].bars[1].timeSignature = '3/4';
  function Form() {
    const [song, setSong] = React.useState(updated);
    return <ChartLyricsSettings direct song={song} zh onChange={chartLyrics => setSong({ ...song, chartLyrics })} />;
  }
  render(<Form />);
  fireEvent.click(screen.getByRole('button', { name: '第 3 小節' }));
  expect(screen.queryByRole('button', { name: '第 4 拍' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '第 3 拍' }));
  fireEvent.click(screen.getByRole('button', { name: '後半拍' }));
  expect(screen.getByText('第 3 拍後半')).toBeVisible();
  // Late starts now borrow the unused space on their left before clipping.
  expect(screen.queryByText(/超出欄寬/)).toBeNull();
  expect(screen.getByRole('button', { name: '第 3 小節' })).toHaveTextContent('晨光落在');
});