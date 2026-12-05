import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AppLoadingScreen, { APP_LOADING_SLOW_MS } from './AppLoadingScreen';

describe('AppLoadingScreen', () => {
  afterEach(() => vi.useRealTimers());

  it('shows a slow-connection hint and retry after a long wait', () => {
    vi.useFakeTimers();
    const onRetry = vi.fn();
    render(<AppLoadingScreen onRetry={onRetry} slowHint="slow" />);
    expect(screen.queryByText('slow')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();

    act(() => { vi.advanceTimersByTime(APP_LOADING_SLOW_MS); });
    expect(screen.getByText('slow')).toBeTruthy();
    act(() => { screen.getByRole('button', { name: '重試' }).click(); });
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('prefers the error over the slow hint', () => {
    vi.useFakeTimers();
    render(<AppLoadingScreen error="boom" slowHint="slow" />);
    act(() => { vi.advanceTimersByTime(APP_LOADING_SLOW_MS); });
    expect(screen.getByText('boom')).toBeTruthy();
    expect(screen.queryByText('slow')).toBeNull();
  });
});
