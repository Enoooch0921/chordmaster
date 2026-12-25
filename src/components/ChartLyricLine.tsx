import React from 'react';
import { lyricDelay } from '../utils/chartLyrics';
import './ChartLyricLine.css';

/** The second line is included in pagination. Keep the original first-line
 * anchor even when the bar grows. Neither line participates in chord fitting. */
export const LYRIC_LINE_HEIGHT = 24;

export function ChartLyricLine({ lines, tails, pickup, below, inset, endInset, delays, beats = 4 }: {
  tails?: string[];
  delays?: number[]; beats?: number;
  lines?: string[]; pickup?: boolean; below: boolean; inset?: boolean; endInset?: boolean;
}) {
  if (!lines?.some(Boolean)) return null;
  const left = pickup ? 1 : inset ? 16 : 10;
  const right = pickup ? 10 : endInset ? 15 : 4;
  return <div className="chart-lyric-box" data-chart-lyrics={pickup ? 'pickup' : 'measure'}
    data-rows={lines.length} data-below={below || undefined}
    style={{ left, right,
      bottom: (lines.length - 1) * LYRIC_LINE_HEIGHT, lineHeight: `${LYRIC_LINE_HEIGHT}px` }}>
    <div>{lines.map((text, i) => {
      const fraction = pickup ? 0 : lyricDelay(delays?.[i], beats) / beats;
      // Measure against the full bar. Leave room for an ellipsis even in a split measure.
      const offset = fraction ? `calc(${fraction * 100}% + ${(left + right) * fraction}px)` : undefined;
      const style: React.CSSProperties & { '--vocal-entry'?: string } = { height: LYRIC_LINE_HEIGHT, '--vocal-entry': offset };
      return <span key={i} style={style}>{text}{tails?.[i] && <em>{tails[i]}</em>}</span>;
    })}</div>
  </div>;
}