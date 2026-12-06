/** Safari can report the previous visual viewport during rotation and fullscreen changes. */
export function fitViewportLayer(element: HTMLElement, keyboardOpen: boolean) {
  const viewport = window.visualViewport;
  const top = keyboardOpen && viewport ? Math.max(0, viewport.offsetTop) : 0;
  const height = keyboardOpen && viewport
    ? `${Math.max(1, Math.min(viewport.height, window.innerHeight - top))}px`
    : typeof CSS !== 'undefined' && CSS.supports && !CSS.supports('height', '100dvh')
      ? `${window.innerHeight}px` : '100dvh';
  if (element.style.height !== height) element.style.height = height;
  if (element.style.top !== `${top}px`) element.style.top = `${top}px`;
}

export function canOpenSoftwareKeyboard(element: Element | null): element is HTMLElement {
  if (!(element instanceof HTMLElement) || element.inputMode === 'none') return false;
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
    return !element.disabled && !element.readOnly
      && (element instanceof HTMLTextAreaElement || /^(text|search|tel|url|email|password|number)$/.test(element.type));
  }
  return element.isContentEditable || element.matches('[contenteditable="true"], [contenteditable=""]');
}

/** The app locks the document. Clear Safari's residual page pan without moving a score or list. */
export function resetLockedDocumentScroll() {
  for (const element of [document.documentElement, document.body]) {
    if (element.scrollTop) element.scrollTop = 0;
    if (element.scrollLeft) element.scrollLeft = 0;
  }
  if (window.scrollX || window.scrollY) window.scrollTo({ left: 0, top: 0, behavior: 'instant' });
}

export type VisibleBounds = { left: number; top: number; width: number; height: number };

const TYPING_KEYBOARD_MIN_INSET = 120;
const ESTIMATED_KEYBOARD_SHARE = 0.45;

const isPhoneTouchScreen = () => typeof window !== 'undefined'
  && Boolean(window.matchMedia?.('(pointer: coarse)').matches)
  && Math.min(window.screen?.width || window.innerWidth, window.screen?.height || window.innerHeight) < 600;

/**
 * The part of the screen popovers can use, in the same coordinates as `position: fixed`.
 * iOS keeps window.innerHeight at full size while the software keyboard is open, so only
 * visualViewport tells where the keyboard starts. Some third-party keyboards (for example
 * Chinese IMEs) pan the page instead of shrinking the visual viewport; while a field is being
 * typed into on a phone, assume such a keyboard covers the lower part of the screen.
 */
export function getVisibleBounds(options: { typing?: boolean } = {}): VisibleBounds {
  const viewport = window.visualViewport;
  const bounds: VisibleBounds = viewport
    ? { left: viewport.offsetLeft, top: viewport.offsetTop, width: viewport.width, height: viewport.height }
    : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
  const typing = options.typing ?? canOpenSoftwareKeyboard(document.activeElement);
  if (!typing || !isPhoneTouchScreen()) return bounds;
  const fullHeight = Math.max(window.innerHeight, bounds.top + bounds.height);
  const reportedInset = fullHeight - (bounds.top + bounds.height);
  if (reportedInset >= TYPING_KEYBOARD_MIN_INSET) return bounds;
  const estimatedInset = Math.round(fullHeight * ESTIMATED_KEYBOARD_SHARE) - reportedInset;
  return { ...bounds, height: Math.max(120, bounds.height - estimatedInset) };
}

/** Re-render on keyboard, rotation and pan changes so fixed popovers follow the visible area. */
export function subscribeVisibleBounds(update: () => void) {
  const viewport = window.visualViewport;
  window.addEventListener('resize', update);
  viewport?.addEventListener('resize', update);
  viewport?.addEventListener('scroll', update);
  document.addEventListener('focusin', update);
  document.addEventListener('focusout', update);
  return () => {
    window.removeEventListener('resize', update);
    viewport?.removeEventListener('resize', update);
    viewport?.removeEventListener('scroll', update);
    document.removeEventListener('focusin', update);
    document.removeEventListener('focusout', update);
  };
}
