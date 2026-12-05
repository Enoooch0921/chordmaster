import { useLayoutEffect, useRef, type RefObject } from 'react';

/**
 * Glides one indicator element under whichever child of `container` matches
 * `activeSelector` (by default the pressed tab), so switching tabs reads as a
 * single object moving rather than two buttons swapping colours.
 */
export function useSlidingIndicator(container: RefObject<HTMLElement | null>, activeKey: string, activeSelector = '[aria-pressed="true"]') {
  const indicator = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);
  useLayoutEffect(() => {
    const host = container.current, mark = indicator.current;
    if (!host || !mark) return;
    const place = () => {
      const active = host.querySelector<HTMLElement>(activeSelector);
      if (!active) { mark.style.opacity = '0'; return; }
      // The first placement must not animate in from the corner.
      if (!placed.current) mark.style.transition = 'none';
      mark.style.opacity = '1';
      mark.style.width = active.offsetWidth + 'px';
      mark.style.height = active.offsetHeight + 'px';
      mark.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
      if (!placed.current) { void mark.offsetWidth; mark.style.transition = ''; placed.current = true; }
    };
    place();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(place);
    observer.observe(host);
    return () => observer.disconnect();
  }, [container, activeKey, activeSelector]);
  return indicator;
}
