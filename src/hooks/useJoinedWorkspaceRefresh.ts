import { useEffect, useRef, useState } from 'react';
import type { WorkspaceRepository } from '../lib/repository';
import { reconcileJoinedWorkspace, type JoinedWorkspace } from '../lib/joinedWorkspaceRefresh';

export const JOINED_WORKSPACE_REFRESH_MS = 5000;
const EMPTY_WORKSPACE_REFRESH_MS = 5 * 60 * 1000;

interface Options extends JoinedWorkspace {
  repository: WorkspaceRepository | null;
  scope: string;
  enabled: boolean;
  paused: boolean;
  onUpdate: (workspace: JoinedWorkspace) => void;
  onRefreshFailure?: (consecutiveFailures: number) => void;
}

export const useJoinedWorkspaceRefresh = (options: Options) => {
  const latest = useRef(options);
  latest.current = options;
  const [refreshFailed, setRefreshFailed] = useState(false);
  const { repository, scope, enabled } = options;

  useEffect(() => {
    setRefreshFailed(false);
    if (!repository || !enabled) return;
    let cancelled = false;
    let inFlight = false;
    let failures = 0;
    let version: string | null = null;
    let accepted: JoinedWorkspace | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const canRefresh = () => document.visibilityState !== 'hidden' && navigator.onLine !== false;
    const clearTimer = () => { clearTimeout(timer); timer = undefined; };
    const refresh = async () => {
      if (cancelled || inFlight || !canRefresh()) return;
      clearTimer();
      inFlight = true;
      const snapshot = latest.current;
      try {
        if (snapshot.paused) return;
        // Local changes (including leaving a shared collection) invalidate the
        // baseline. An unchanged response is safe only for the accepted view.
        if (!accepted || snapshot.joinedSetlists !== accepted.joinedSetlists
            || snapshot.joinedProjects !== accepted.joinedProjects) version = null;
        const update = repository.loadJoinedWorkspaceUpdate
          ? await repository.loadJoinedWorkspaceUpdate(version)
          : { version: null, payload: await repository.loadJoinedWorkspace() };
        if (cancelled) return;
        failures = 0;
        setRefreshFailed(false);
        const current = latest.current;
        // Ignore a read that raced an optimistic Key/Capo/order edit or leaving
        // a shared collection. The next pass reloads after the mutation settles.
        if (current.paused || current.joinedSetlists !== snapshot.joinedSetlists
            || current.joinedProjects !== snapshot.joinedProjects) {
          version = null;
          accepted = null;
          return;
        }
        if (update.payload) {
          const next = reconcileJoinedWorkspace(current, update.payload);
          current.onUpdate(next);
          accepted = next;
        }
        version = update.version;
      } catch {
        if (!cancelled) {
          failures += 1;
          setRefreshFailed(true);
          latest.current.onRefreshFailure?.(failures);
        }
      } finally {
        inFlight = false;
        if (!cancelled && canRefresh()) {
          const hasSharedContent = latest.current.joinedSetlists.length > 0
            || Boolean(latest.current.joinedProjects?.length);
          const delay = failures > 0
            ? Math.min(30000, 5000 * 2 ** Math.min(failures, 3))
            : hasSharedContent ? JOINED_WORKSPACE_REFRESH_MS : EMPTY_WORKSPACE_REFRESH_MS;
          timer = setTimeout(() => void refresh(), delay);
        }
      }
    };
    const resume = () => { clearTimer(); if (canRefresh()) void refresh(); };
    const offline = () => { clearTimer(); setRefreshFailed(true); };
    if (navigator.onLine === false) setRefreshFailed(true);
    else void refresh();
    window.addEventListener('focus', resume);
    window.addEventListener('online', resume);
    window.addEventListener('offline', offline);
    window.addEventListener('pageshow', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      cancelled = true;
      clearTimer();
      window.removeEventListener('focus', resume);
      window.removeEventListener('online', resume);
      window.removeEventListener('offline', offline);
      window.removeEventListener('pageshow', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [repository, scope, enabled]);

  return refreshFailed;
};
