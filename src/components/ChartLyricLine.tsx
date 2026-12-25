import React from 'react';
import { lyricDelay } from '../utils/chartLyrics';
import './ChartLyricLine.css';

/** The second line is included in pagination. Keep the original first-line
 * anchor even when the bar grows. Neither line participates in chord fitting. */
export const LYRIC_LINE_HEIGHT = 24;

export function ChartLyricLine({ lines, tails, tailDelays, pickup, below, inset, endInset, delays, beats = 4 }: {
  tails?: string[];
  tailDelays?: (number | undefined)[];
  delays?: number[]; beats?: number;
  lines?: string[]; pickup?: boolean; below: boolean; inset?: boolean; endInset?: boolean;
}) {
  if (!lines?.some(Boolean) && !tails?.some(Boolean)) return null;
  const left = pickup ? 1 : inset ? 16 : 10;
  const right = pickup ? 10 : endInset ? 15 : 4;
  return <div className="chart-lyric-box" data-chart-lyrics={pickup ? 'pickup' : 'measure'}
    data-rows={lines.length} data-below={below || undefined}
    style={{ left, right,
      bottom: (lines.length - 1) * LYRIC_LINE_HEIGHT, lineHeight: `${LYRIC_LINE_HEIGHT}px` }}>
    <div>{lines.map((text, i) => {
      const fraction = pickup || !text ? 0 : lyricDelay(delays?.[i], beats) / beats;
      // The spacer yields to the actual text width before any word is clipped.
      const offset = fraction ? `calc(${fraction * 100}% + ${(left + right) * fraction}px)` : undefined;
      const style: React.CSSProperties & { '--vocal-entry'?: string } = { height: LYRIC_LINE_HEIGHT, '--vocal-entry': offset };
      const second = tailDelays?.[i];
      let tailWidth: string | undefined;
      if (second !== undefined) {
        const remaining = (1 - second / beats) / (1 - fraction);
        // The second word starts at its beat, clamped left just enough to
        // keep the complete selection inside the bar. Neither entry shrinks.
        tailWidth = `calc(${remaining * 100}% - ${(1 - remaining) * (left + right)}px)`;
      }
      return <div key={i} className="chart-lyric-lane" style={style}>
        <span style={style} data-advance-beat={second}>{text}{tails?.[i] && <em style={{ width: tailWidth }}>{tails[i]}</em>}</span>
      </div>;
    })}</div>
  </div>;
}