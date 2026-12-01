import { useCallback, useLayoutEffect, useRef } from 'react';

/** Stable UI callback identity, always invoking the latest committed implementation. */
export function useStableEvent<Args extends unknown[], Result>(callback: (...args: Args) => Result) {
  const latest = useRef(callback);
  useLayoutEffect(() => { latest.current = callback; });
  return useCallback((...args: Args) => latest.current(...args), []);
}

/** Keep read-only notation free of click targets while an editable bar reuses its glyph tree. */
export function useStableNotationEvent<Args extends unknown[]>(callback: ((...args: Args) => void) | undefined) {
  const stable = useStableEvent((...args: Args) => callback?.(...args));
  return callback ? stable : undefined;
}
