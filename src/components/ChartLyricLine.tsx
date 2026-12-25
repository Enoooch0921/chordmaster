import React from 'react';
import './ChartLyricLine.css';

/** The second line is included in pagination. Keep the original first-line
 * anchor even when the bar grows. Neither line participates in chord fitting. */
export const LYRIC_LINE_HEIGHT = 24;

export function ChartLyricLine({ lines, pickup, below, inset, endInset }: {
  lines?: string[]; pickup?: boolean; below: boolean; inset?: boolean; endInset?: boolean;
}) {
  if (!lines?.some(Boolean)) return null;
  return <div className="chart-lyric-box" data-chart-lyrics={pickup ? 'pickup' : 'measure'}
    data-rows={lines.length} data-below={below || undefined}
    style={{ left: pickup ? 1 : inset ? 16 : 10, right: pickup ? 10 : endInset ? 15 : 4,
      bottom: (lines.length - 1) * LYRIC_LINE_HEIGHT, lineHeight: `${LYRIC_LINE_HEIGHT}px` }}>
    <div>{lines.map((text, i) => <span key={i} style={{ height: LYRIC_LINE_HEIGHT }}>{text}</span>)}</div>
  </div>;
}