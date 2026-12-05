import { createRef } from 'react';
import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useAnchoredPortalPanel } from './useAnchoredPortalPanel';

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); document.body.innerHTML = ''; });

it('fits audition and key pickers inside a phone keyboard even when the page has more space above', () => {
  const viewport = Object.assign(new EventTarget(), { width: 375, height: 667, offsetLeft: 0, offsetTop: 0 });
  vi.stubGlobal('visualViewport', viewport);
  const dock = document.createElement('div');
  dock.dataset.phoneNoteDock = 'true';
  const triggerRef = createRef<HTMLButtonElement>(), panelRef = createRef<HTMLDivElement>();
  triggerRef.current = document.createElement('button');
  panelRef.current = document.createElement('div');
  dock.append(triggerRef.current);
  document.body.append(dock, panelRef.current);
  dock.getBoundingClientRect = () => new DOMRect(0, 420, 375, 247);
  triggerRef.current.getBoundingClientRect = () => new DOMRect(50, 425, 44, 44);
  panelRef.current.getBoundingClientRect = () => new DOMRect(0, 0, 220, 350);
  const { result } = renderHook(() => useAnchoredPortalPanel({ isOpen: true, align: 'center', triggerRef, panelRef }));
  // Room below the trigger: shrink there instead of covering the trigger.
  expect(result.current.panelStyle).toMatchObject({ top: 477, maxHeight: 178, visibility: 'visible' });
  vi.useFakeTimers();
  act(() => { viewport.height = 567; viewport.dispatchEvent(new Event('resize')); vi.advanceTimersByTime(20); });
  expect(result.current.panelStyle).toMatchObject({ top: 432, maxHeight: 123, visibility: 'visible' });
});

it('fits a short visual viewport and follows keyboard resize/pan while preserving focused input', () => {
  vi.useFakeTimers();
  const viewport = Object.assign(new EventTarget(), { width: 844, height: 390, offsetLeft: 0, offsetTop: 0 });
  vi.stubGlobal('visualViewport', viewport);
  const triggerRef = createRef<HTMLButtonElement>(), panelRef = createRef<HTMLDivElement>();
  triggerRef.current = document.createElement('button'); panelRef.current = document.createElement('div');
  const input = document.createElement('input'); panelRef.current.append(input);
  document.body.append(triggerRef.current, panelRef.current);
  triggerRef.current.getBoundingClientRect = () => ({ left: 300, top: 300, right: 344, bottom: 344, width: 44, height: 44 }) as DOMRect;
  panelRef.current.getBoundingClientRect = () => ({ width: 216, height: 497 }) as DOMRect;
  const close = vi.fn();
  const { result, unmount } = renderHook(() => useAnchoredPortalPanel({ isOpen: true, align: 'right', triggerRef, panelRef, onRequestClose: close }));
  expect(result.current.panelStyle).toMatchObject({ maxHeight: 280, top: 12 });
  input.focus();
  act(() => { viewport.height = 200; viewport.offsetTop = 40; viewport.dispatchEvent(new Event('resize')); vi.advanceTimersByTime(20); });
  expect(result.current.panelStyle).toMatchObject({ maxHeight: 176, top: 52 });
  expect(close).not.toHaveBeenCalled(); expect(input).toHaveFocus();
  input.blur();
  act(() => { viewport.dispatchEvent(new Event('scroll')); vi.advanceTimersByTime(20); });
  expect(close).toHaveBeenCalledOnce();
  unmount(); close.mockClear();
  act(() => { viewport.dispatchEvent(new Event('resize')); vi.advanceTimersByTime(20); });
  expect(close).not.toHaveBeenCalled();
});
