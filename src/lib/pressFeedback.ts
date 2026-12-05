/**
 * App-wide press feedback: every button-like control shrinks slightly while the
 * pointer is down and springs back on release.
 *
 * It is driven from a capturing pointerdown listener (so it still runs when a
 * control handles its own pointerdown and stops propagation, as several touch
 * controls do) and animates the independent `scale` property through WAAPI,
 * so it composes with — never overrides — a control's own `transform`.
 */
const PRESSABLE = 'button, [role="button"], [role="menuitem"], [role="tab"], [role="option"], a[href], summary, label:has(> select), [data-press]';
// The score surface, live-performance tap zones and drum pads give their own
// feedback (or must stay geometrically still).
const EXCLUDED = '[data-print-preview], [data-no-press], [data-performance-turn-area], .drummer-mode button, .reference-tap, .ui-segmented-control > button';

const PRESS_MS = 90;
const RELEASE_MS = 220;
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
const RELEASE_EASE = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

function pressScale(element: HTMLElement) {
  const { width, height } = element.getBoundingClientRect();
  const size = Math.max(width, height);
  // Larger surfaces need a smaller relative change to read as the same press.
  if (size <= 52) return 0.92;
  if (size <= 160) return 0.96;
  return 0.985;
}

export function installPressFeedback(doc: Document = document) {
  const view = doc.defaultView;
  if (!view || typeof Element === 'undefined' || !('animate' in Element.prototype)) return () => {};
  const reduced = view.matchMedia?.('(prefers-reduced-motion: reduce)');
  let pressed: HTMLElement | null = null;
  let pressAnimation: Animation | null = null;
  let pressedAt = 0;
  const settling = new WeakMap<HTMLElement, Animation>();
  let depth = '1';

  /**
   * `completeTap`: a finished click always plays a whole dip-and-return, even
   * for a quick tap that lifts before the press dip had time to show — that is
   * what makes rapid repeated taps animate every time. Cancelled gestures
   * (scroll, drag, blur) only settle back.
   */
  const release = (completeTap: boolean) => {
    const element = pressed;
    if (!element) return;
    pressed = null;
    delete element.dataset.pressed;
    const property = reduced?.matches ? 'opacity' : 'scale';
    const from = pressAnimation ? getComputedStyle(element).getPropertyValue(property) || '1' : '1';
    pressAnimation?.cancel();
    pressAnimation = null;
    const progress = Math.min(1, (performance.now() - pressedAt) / PRESS_MS);
    // Small controls get a little spring; wide rows (song list, menus) settle
    // quickly so the feedback never reads as something to wait for.
    const springy = !reduced?.matches && depth !== '1' && Number(depth) < 0.95;
    const settle = springy ? RELEASE_MS : 140;
    if (completeTap && progress < 1) {
      const dip = PRESS_MS * (1 - progress);
      settling.set(element, element.animate([
        { [property]: from === 'none' ? '1' : from, easing: EASE_OUT },
        { [property]: depth, offset: dip / (dip + settle), easing: springy ? RELEASE_EASE : EASE_OUT },
        { [property]: '1' }
      ], { duration: dip + settle }));
      return;
    }
    if (from === 'none' || from === '1') return;
    settling.set(element, element.animate([{ [property]: from }, { [property]: '1' }], { duration: settle, easing: springy ? RELEASE_EASE : EASE_OUT }));
  };
  const releaseTap = () => release(true);
  const releaseCancel = () => release(false);

  const press = (event: PointerEvent) => {
    if (event.button !== 0 || event.isPrimary === false) return;
    const target = (event.target as Element | null)?.closest?.<HTMLElement>(PRESSABLE);
    if (!target || target.closest(EXCLUDED)) return;
    if (target.matches(':disabled, [aria-disabled="true"]')) return;
    releaseCancel();
    // Restart cleanly when the same control is tapped again mid-animation
    // (only our own animations; Motion may animate the same element).
    settling.get(target)?.cancel();
    pressed = target;
    pressedAt = performance.now();
    target.dataset.pressed = '';
    depth = reduced?.matches ? '0.72' : String(pressScale(target));
    pressAnimation = reduced?.matches
      ? target.animate([{ opacity: '1' }, { opacity: depth }], { duration: PRESS_MS, easing: EASE_OUT, fill: 'forwards' })
      : target.animate([{ scale: '1' }, { scale: depth }], { duration: PRESS_MS, easing: EASE_OUT, fill: 'forwards' });
  };

  const options = { capture: true, passive: true } as const;
  doc.addEventListener('pointerdown', press, options);
  doc.addEventListener('pointerup', releaseTap, options);
  const cancelEvents = ['pointercancel', 'dragstart', 'contextmenu'] as const;
  cancelEvents.forEach(type => doc.addEventListener(type, releaseCancel, options));
  view.addEventListener('blur', releaseCancel);
  doc.addEventListener('visibilitychange', releaseCancel);
  return () => {
    releaseCancel();
    doc.removeEventListener('pointerdown', press, options);
    doc.removeEventListener('pointerup', releaseTap, options);
    cancelEvents.forEach(type => doc.removeEventListener(type, releaseCancel, options));
    view.removeEventListener('blur', releaseCancel);
    doc.removeEventListener('visibilitychange', releaseCancel);
  };
}
