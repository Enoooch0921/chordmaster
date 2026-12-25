import React from 'react';
import { lyricDelay, type LyricAnchor } from '../utils/chartLyrics';
import './ChartLyricLine.css';

/** The second line is included in pagination. Keep the original first-line
 * anchor even when the bar grows. Neither line participates in chord fitting. */
export const LYRIC_LINE_HEIGHT = 24;

function AlignedLyrics({ text, anchors, delay, beats, tail, tailDelay }: {
  text: string; anchors: LyricAnchor[]; delay: number; beats: number; tail?: string; tailDelay?: number;
}) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const parts = anchors.map((a, i) => ({ position: a.position, beat: a.beat, text: text.slice(a.offset, anchors[i+1]?.offset) }));
  if (anchors[0].offset) parts.unshift({ position: '', beat: delay, text: text.slice(0, anchors[0].offset) });
  if (tail) parts.push({ position: '', beat: tailDelay ?? beats, text: tail });
  React.useLayoutEffect(() => {
    const line = ref.current;
    const bar = line?.closest<HTMLElement>('.sheet-bar');
    if (!bar || !line) return;
    const fit = () => {
      const bounds = line.getBoundingClientRect();
      const scale = bounds.width / line.offsetWidth;
      if (!scale) return;
      const children = Array.from(line.children) as HTMLElement[];
      const widths = children.map(child => child.getBoundingClientRect().width);
      let free = bounds.width - widths.reduce((sum, width) => sum + width, 0);
      let cursor = 0;
      children.forEach((child, i) => {
        const { position, beat } = parts[i];
        const glyph = position && bar.querySelector<HTMLElement>(`[data-chord-event-position="${position}"], [data-preview-owner-slot="${Math.floor(beat)}"]:not([data-chord-event-position])`);
        const target = glyph ? glyph.getBoundingClientRect().left - bounds.left : bar.getBoundingClientRect().width * beat / beats;
        const gap = Math.max(0, Math.min(free, target - cursor));
        const margin = `${gap / scale}px`;
        if (child.style.marginLeft !== margin) child.style.marginLeft = margin;
        free -= gap;
        cursor += gap + widths[i];
      });
    };
    fit();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
    observer?.observe(line);
    const changes = new MutationObserver(records => {
      if (records.some(record => !(record.target as Element).closest('[data-chart-lyrics]'))) fit();
    });
    changes.observe(bar, { attributes: true, attributeFilter: ['style'], childList: true, subtree: true });
    window.addEventListener('beforeprint', fit);
    return () => { changes.disconnect(); observer?.disconnect(); window.removeEventListener('beforeprint', fit); };
  });
  return <span className="chart-aligned-lyrics" ref={ref} style={{ height: LYRIC_LINE_HEIGHT }}>
    {parts.map((part, i) => <i key={i} data-lyric-chord={part.position || undefined}>{part.text}</i>)}
  </span>;
}

export function ChartLyricLine({ lines, anchors, tails, tailDelays, pickup, below, inset, endInset, delays, beats = 4 }: {
  anchors?: LyricAnchor[][];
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
      if (anchors?.[i]?.length) return <AlignedLyrics key={i} text={text} anchors={anchors[i]} beats={beats}
        delay={lyricDelay(delays?.[i], beats)} tail={tails?.[i]} tailDelay={tailDelays?.[i]} />;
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