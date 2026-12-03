import type { Bar } from '../types';
import { isClosedBar } from './closedBar';
import { hasUnmeteredChords } from './unmeteredChords';

const standardMeasures = 4;
interface ScoreRow {
  start: number;
  bars: Bar[];
  splitLastBar: boolean;
}

const isOpenMeasure = (bar: Bar | undefined): boolean => (
  Boolean(bar && !isClosedBar(bar) && !hasUnmeteredChords(bar))
);

const canSplitAt = (bars: readonly Bar[], index: number): boolean => (
  isOpenMeasure(bars[index - 1]) && isOpenMeasure(bars[index])
);

export function getScoreRows(bars: readonly Bar[]): ScoreRow[] {
  const rows: ScoreRow[] = [];
  for (let start = 0; start < bars.length;) {
    let end = start + 1;
    if (!hasUnmeteredChords(bars[start])) {
      while (end < bars.length && end < start + standardMeasures && !hasUnmeteredChords(bars[end])) end++;
    }
    const splitLastBar = end === start + standardMeasures && bars[end]?.sharePreviousBarWidth === true && canSplitAt(bars, end);
    if (splitLastBar) end++;
    rows.push({ start, bars: bars.slice(start, end), splitLastBar });
    start = end;
  }
  return rows;
}

export function canSharePreviousBarWidth(bars: readonly Bar[], index: number): boolean {
  return canSplitAt(bars, index) && getScoreRows(bars).some(row => (
    row.start + standardMeasures === index && row.bars.length >= standardMeasures
  ));
}
