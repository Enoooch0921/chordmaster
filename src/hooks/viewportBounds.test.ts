import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getVisibleBounds } from './viewportBounds';

let viewport: EventTarget & { width: number; height: number; offsetLeft: number; offsetTop: number };
const setCoarsePhone = (phone: boolean) => {
  vi.stubGlobal('matchMedia', vi.fn((query: string) => ({ matches: phone && query === '(pointer: coarse)' })));
  vi.stubGlobal('screen', { width: phone ? 390 : 1024, height: phone ? 844 : 1366 });
};

beforeEach(() => {
  vi.stubGlobal('innerWidth', 390);
  vi.stubGlobal('innerHeight', 844);
  viewport = Object.assign(new EventTarget(), { width: 390, height: 844, offsetLeft: 0, offsetTop: 0 });
  vi.stubGlobal('visualViewport', viewport);
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('getVisibleBounds', () => {
  it('uses the visual viewport when the keyboard shrinks it', () => {
    setCoarsePhone(true);
    viewport.height = 420;
    expect(getVisibleBounds({ typing: true })).toEqual({ left: 0, top: 0, width: 390, height: 420 });
  });

  it('assumes a keyboard on a phone when a third-party keyboard leaves the viewport full size', () => {
    setCoarsePhone(true);
    const bounds = getVisibleBounds({ typing: true });
    expect(bounds.height).toBeLessThan(844 * 0.6);
    expect(getVisibleBounds({ typing: false }).height).toBe(844);
  });

  it('never guesses a keyboard on a tablet or desktop', () => {
    setCoarsePhone(false);
    expect(getVisibleBounds({ typing: true }).height).toBe(844);
  });
});
