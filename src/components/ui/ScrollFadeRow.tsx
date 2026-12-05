import React from 'react';

type ScrollFadeRowProps = React.HTMLAttributes<HTMLDivElement> & {
  /** Width of the edge fade in px. */
  fade?: number;
};

/**
 * Horizontal scroller with a hidden scrollbar that fades the edge(s) where more
 * controls are hidden, so off-screen buttons stay discoverable on phones.
 */
export function ScrollFadeRow({ fade = 28, className = '', style, children, ...rest }: ScrollFadeRowProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [edges, setEdges] = React.useState({ start: false, end: false });

  const update = React.useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const next = { start: el.scrollLeft > 1, end: max - el.scrollLeft > 1 };
    setEdges(prev => (prev.start === next.start && prev.end === next.end ? prev : next));
  }, []);

  React.useLayoutEffect(() => {
    update();
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    Array.from(el.children).forEach(child => observer.observe(child));
    return () => observer.disconnect();
  }, [update, children]);

  const mask = edges.start || edges.end
    ? `linear-gradient(to right, ${edges.start ? `transparent, #000 ${fade}px` : '#000'}, ${edges.end ? `#000 calc(100% - ${fade}px), transparent` : '#000'})`
    : undefined;

  return (
    <div
      {...rest}
      ref={ref}
      data-scroll-fade-start={edges.start || undefined}
      data-scroll-fade-end={edges.end || undefined}
      onScroll={event => { update(); rest.onScroll?.(event); }}
      className={`overflow-x-auto no-scrollbar ${className}`}
      style={mask ? { ...style, WebkitMaskImage: mask, maskImage: mask } : style}
    >
      {children}
    </div>
  );
}
