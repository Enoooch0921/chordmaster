import React from 'react';
import { fitAnchoredChords } from '../utils/chordBeatLayout';

type Fit = { left: number; anchor: number; scale: number; labelCenter: number };

/** Keep harmony on a stable beat grid, with room for labels and collision fitting. */
export default function NotationAlignedChordRow({ anchors, spans, labels, continuations, balanceSpacing = false, alignToRhythm = false, measurementKey, children, className = '' }: {
  anchors: number[];
  spans: number[];
  balanceSpacing?: boolean;
  alignToRhythm?: boolean;
  continuations?: boolean[];
  /** The visible glyphs and their typography. Interaction callbacks can update independently. */
  measurementKey?: string;
  labels: string[];
  children: React.ReactNode;
  className?: string;
}) {
  const rowRef = React.useRef<HTMLDivElement>(null);
  const [fits, setFits] = React.useState<Fit[]>([]);
  const geometry = JSON.stringify([anchors, spans, continuations, balanceSpacing, alignToRhythm, className]);
  const contentGeometry = measurementKey ?? children;
  React.useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const contents = Array.from(row.querySelectorAll<HTMLElement>('[data-aligned-chord-content]'));
    // The notation strip has its own insets and can reserve an instrument-label column.
    const rhythmGrid = alignToRhythm ? row.closest('.sheet-bar')?.querySelector<HTMLElement>('[data-score-rhythm-grid]') : null;
    let cancelled = false;
    const measure = () => {
      if (cancelled || !row.offsetWidth) return;
      const rowBox = row.getBoundingClientRect();
      const style = window.getComputedStyle(row);
      const rowWidth = parseFloat(style.width) || row.offsetWidth;
      const zoom = rowBox.width / rowWidth;
      if (!zoom) return;
      const rhythmBox = rhythmGrid?.getBoundingClientRect();
      const insetLeft = rhythmBox?.width ? (rhythmBox.left - rowBox.left) / zoom : parseFloat(style.paddingLeft) || 0;
      const contentWidth = rhythmBox?.width ? rhythmBox.width / zoom : rowWidth - insetLeft - (parseFloat(style.paddingRight) || 0);
      if (contentWidth <= 0) return;
      const metrics = contents.map((content, index) => {
        const box = content.getBoundingClientRect();
        const currentScale = Number(content.dataset.fitScale) || 1;
        // Absolute arrows and editing carets must not enlarge the chord's width.
        const naturalWidth = box.width / zoom / currentScale;
        const boxes = Array.from(content.querySelectorAll<HTMLElement>('span'))
          .filter(glyph => !glyph.childElementCount && glyph.textContent?.trim()
            && !glyph.closest('[data-chord-fit-decoration], [data-chord-marker], [data-preview-input-caret], .sr-only'))
          .map(glyph => {
            const bounds = glyph.getBoundingClientRect();
            return { left: (bounds.left - box.left) / zoom / currentScale, right: (bounds.right - box.left) / zoom / currentScale,
              top: (bounds.top - box.bottom) / zoom, bottom: (bounds.bottom - box.bottom) / zoom };
          });
        const width = Math.max(naturalWidth, ...boxes.map(glyph => glyph.right));
        return {
          anchor: anchors[index] * contentWidth,
          width,
          ink: { width, boxes },
          span: spans[index],
          continuation: continuations?.[index],
          slashBass: Boolean(content.querySelector('[data-chord-bass]')),
          opticalOffset: content.querySelector('[data-chord-bass]') ? 2 : 0
        };
      });
      const next = fitAnchoredChords(metrics, contentWidth, { edgePadding: 4, balanceSpacing }).map((fit, index) => ({
        ...fit, left: fit.left + insetLeft, anchor: fit.anchor + insetLeft,
        labelCenter: fit.left + metrics[index].width * fit.scale / 2 + insetLeft,
      }));
      setFits(old => old.length === next.length && old.every((fit, i) =>
        Math.abs(fit.left - next[i].left) < 0.05 && Math.abs(fit.anchor - next[i].anchor) < 0.05 && Math.abs(fit.scale - next[i].scale) < 0.001 && Math.abs(fit.labelCenter - next[i].labelCenter) < 0.05
      ) ? old : next);
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (rhythmGrid) observer?.observe(rhythmGrid);
    [row, ...contents].forEach(element => observer?.observe(element));
    // The synchronous pass already used loaded fonts. Only repeat it when
    // pending fonts can still change the glyph metrics.
    if (document.fonts?.status === 'loading') void document.fonts.ready.then(measure);
    window.addEventListener('beforeprint', measure);
    return () => { cancelled = true; observer?.disconnect(); window.removeEventListener('beforeprint', measure); };
  }, [geometry, contentGeometry]);

  return <div ref={rowRef} data-notation-aligned-chords="beats" data-chord-balanced-spacing={balanceSpacing || undefined} className={`relative h-[27px] w-full min-w-0 ${className}`}>
    {React.Children.map(children, (child, index) => {
      const fit = fits[index];
      const anchor = fit ? `${fit.anchor}px` : `${anchors[index] * 100}%`;
      const labelCenter = fit ? `${fit.labelCenter}px` : anchor;
      return <React.Fragment>
        {labels[index] && <span data-chord-beat-labels aria-hidden="true" className="pointer-events-none absolute -top-[5px] text-[8px] font-medium leading-none text-slate-600" style={{ left: labelCenter, transform: 'translateX(-50%)' }}>{labels[index]}</span>}
        <div data-aligned-chord-content data-fit-scale={fit?.scale ?? 1} data-chord-beat-anchor={anchors[index]} className="absolute bottom-0 z-20 w-max" style={{ left: fit ? `${fit.left}px` : anchor, transform: `${fit ? '' : 'translateX(-50%) '}scale(${fit?.scale ?? 1}, ${Math.min(1, (fit?.scale ?? 1) * 2)})`, transformOrigin: 'left bottom' }}>{child}</div>
      </React.Fragment>;
    })}
  </div>;
}
