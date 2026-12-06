import { useEffect, useState } from 'react';
import { getVisibleBounds, subscribeVisibleBounds, type VisibleBounds } from './viewportBounds';

const same = (a: VisibleBounds, b: VisibleBounds) => a.left === b.left && a.top === b.top
  && a.width === b.width && a.height === b.height;

/** Visible screen area for fixed popovers, kept current while a software keyboard opens or closes. */
export function useVisibleBounds(options: { typing?: boolean } = {}) {
  const { typing } = options;
  const [bounds, setBounds] = useState(() => getVisibleBounds({ typing }));
  useEffect(() => {
    let frame: number | null = null;
    const update = () => {
      if (frame !== null) return;
      frame = window.requestAnimationFrame(() => {
        frame = null;
        setBounds(current => { const next = getVisibleBounds({ typing }); return same(current, next) ? current : next; });
      });
    };
    setBounds(current => { const next = getVisibleBounds({ typing }); return same(current, next) ? current : next; });
    // Keyboards often finish animating after the last resize event.
    const timers = [150, 400].map(delay => window.setTimeout(update, delay));
    const unsubscribe = subscribeVisibleBounds(update);
    return () => {
      unsubscribe();
      timers.forEach(timer => window.clearTimeout(timer));
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, [typing]);
  return bounds;
}
