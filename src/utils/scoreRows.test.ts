import { expect, it } from 'vitest';
import type { Bar } from '../types';
import { canSharePreviousBarWidth, getScoreRows } from './scoreRows';

const measures = (count: number): Bar[] => Array.from({ length: count }, (_, index) => (
  { id: `bar-${index + 1}`, chords: ['C'] }
));

it('keeps the existing four-measure groups and the final short row', () => {
  const bars = measures(9);

  expect(getScoreRows([])).toEqual([]);
  expect(getScoreRows(bars)).toEqual([
    { start: 0, bars: bars.slice(0, 4), splitLastBar: false },
    { start: 4, bars: bars.slice(4, 8), splitLastBar: false },
    { start: 8, bars: bars.slice(8), splitLastBar: false }
  ]);
  expect(canSharePreviousBarWidth(bars, 4)).toBe(true);
  expect(canSharePreviousBarWidth(bars, 8)).toBe(true);
  expect(canSharePreviousBarWidth(bars, 3)).toBe(false);
  expect(canSharePreviousBarWidth(bars, 12)).toBe(false);
});

it('shares only the fourth column and starts each following row at the next real measure', () => {
  const bars = measures(11);
  bars[4].sharePreviousBarWidth = true;
  bars[5].sharePreviousBarWidth = true;
  bars[9].sharePreviousBarWidth = true;

  const rows = getScoreRows(bars);
  expect(rows).toEqual([
    { start: 0, bars: bars.slice(0, 5), splitLastBar: true },
    { start: 5, bars: bars.slice(5, 10), splitLastBar: true },
    { start: 10, bars: bars.slice(10), splitLastBar: false }
  ]);
  expect(rows.flatMap(row => row.bars)).toEqual(bars);
  expect(canSharePreviousBarWidth(bars, 4)).toBe(true);
  expect(canSharePreviousBarWidth(bars, 5)).toBe(false);
  expect(canSharePreviousBarWidth(bars, 9)).toBe(true);
});

it('treats an unmetered block as a separate row and restarts grouping after it', () => {
  const bars = measures(9);
  bars[2] = { ...bars[2], unmeteredChordLines: [['C', 'G']], sharePreviousBarWidth: true };
  bars[7].sharePreviousBarWidth = true;

  expect(getScoreRows(bars)).toEqual([
    { start: 0, bars: bars.slice(0, 2), splitLastBar: false },
    { start: 2, bars: bars.slice(2, 3), splitLastBar: false },
    { start: 3, bars: bars.slice(3, 8), splitLastBar: true },
    { start: 8, bars: bars.slice(8), splitLastBar: false }
  ]);
  expect(canSharePreviousBarWidth(bars, 2)).toBe(false);
  expect(canSharePreviousBarWidth(bars, 7)).toBe(true);
});

it.each([3, 4])('ignores a saved share when the measure at index %i is closed', index => {
  const bars = measures(5);
  bars[index] = { ...bars[index], closed: true, chords: [] };
  bars[4].sharePreviousBarWidth = true;

  expect(getScoreRows(bars).map(row => [row.bars.length, row.splitLastBar])).toEqual([[4, false], [1, false]]);
  expect(canSharePreviousBarWidth(bars, 4)).toBe(false);
});
