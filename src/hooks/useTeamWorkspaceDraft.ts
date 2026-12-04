import { useEffect, useRef, useState } from 'react';
import { readTeamDraft, removeTeamDraft, writeTeamDraft, type TeamDraft } from '../lib/teamDrafts';
import type { WorkspaceData } from '../lib/workspaceMerge';
import { recordTeamSaveDiagnostic } from '../lib/teamSaveDiagnostics';

type Options = {
  userId?: string; libraryId: string | null; enabled: boolean; loading: boolean;
  dirty: boolean; workspace: WorkspaceData; baseline: WorkspaceData;
};
const scopeOf = (options: Options) => options.enabled && options.userId && options.libraryId
  ? `${options.userId}/${options.libraryId}` : null;

export type TeamDraftStatus = 'checking' | 'idle' | 'saving' | 'saved' | 'failed' | 'recoverable' | 'unreadable';

const sameWorkspace = (a: WorkspaceData, b: WorkspaceData) =>
  a.songs === b.songs && a.setlists === b.setlists && a.projects === b.projects;

export function useTeamWorkspaceDraft(options: Options) {
  const { userId, libraryId, loading, dirty, workspace, baseline } = options;
  const scope = scopeOf(options);
  const [state, setState] = useState<{
    scope: string | null; ready: boolean; pending: TeamDraft | null; error: string | null;
  }>({ scope: null, ready: false, pending: null, error: null });
  const [receipt, setReceipt] = useState<{
    scope: string; workspace: WorkspaceData; status: 'saved' | 'failed';
  } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const generation = useRef(0);
  const writeVersion = useRef(0);
  const lastBackupFailureScope = useRef<string | null>(null);
  const writableScope = useRef<string | null>(null);
  const latest = useRef(options);
  latest.current = options;
  const ready = !loading && state.scope === scope && state.ready;
  const pending = state.scope === scope ? state.pending : null;
  const error = state.scope === scope ? state.error : null;

  useEffect(() => {
    const token = ++generation.current;
    writableScope.current = null;
    lastBackupFailureScope.current = null;
    setReceipt(null);
    setState({ scope, ready: false, pending: null, error: null });
    if (!scope || loading) return;
    void readTeamDraft(userId!, libraryId!).then((draft) => {
      if (generation.current !== token || scopeOf(latest.current) !== scope) return;
      writableScope.current = draft ? null : scope;
      setState({ scope, ready: true, pending: draft, error: null });
    }).catch(() => {
      if (generation.current !== token || scopeOf(latest.current) !== scope) return;
      setState({ scope, ready: false, pending: null, error: '暫時無法讀取本機草稿，系統會自動重試。' });
    });
    return () => { generation.current += 1; writableScope.current = null; };
  }, [scope, loading, userId, libraryId, loadAttempt]);

  const persistDraft = (snapshot: Options, contents = snapshot.workspace) => {
    const target = scopeOf(snapshot)!;
    const token = generation.current;
    const version = ++writeVersion.current;
    const currentWrite = () => generation.current === token && version === writeVersion.current
      && scopeOf(latest.current) === target && latest.current.dirty
      && sameWorkspace(latest.current.workspace, snapshot.workspace);
    const operation = writeTeamDraft(snapshot.userId!, snapshot.libraryId!, contents, snapshot.baseline);
    void operation.then(() => {
      if (!currentWrite()) return;
      lastBackupFailureScope.current = null;
      setReceipt({ scope: target, workspace: snapshot.workspace, status: 'saved' });
      setState((current) => current.error ? { ...current, error: null } : current);
    }, (error) => {
      if (!currentWrite()) return;
      if (lastBackupFailureScope.current !== target) {
        lastBackupFailureScope.current = target;
        recordTeamSaveDiagnostic(snapshot.userId!, snapshot.libraryId!, error, 'backup-draft');
      }
      setReceipt({ scope: target, workspace: snapshot.workspace, status: 'failed' });
      setState((current) => ({ ...current, error: '暫時無法備份至此裝置，系統會自動重試；連線時仍可儲存至雲端。' }));
    });
    return operation;
  };
  const save = (snapshot: Options) => {
    const target = scopeOf(snapshot);
    if (!target || snapshot.loading || !snapshot.dirty || writableScope.current !== target) return null;
    return persistDraft(snapshot);
  };
  const saveLatest = useRef(save);
  saveLatest.current = save;

  useEffect(() => {
    if (!ready || pending || writableScope.current !== scope) return;
    if (!dirty) {
      // A clean workspace has no edits that still need a recovery copy.
      lastBackupFailureScope.current = null;
      setReceipt(null);
      setState((current) => current.error ? { ...current, error: null } : current);
      return;
    }
    saveLatest.current(latest.current);
  }, [scope, ready, pending, dirty, workspace.songs, workspace.setlists, workspace.projects,
    baseline.songs, baseline.setlists, baseline.projects, attempt]);

  useEffect(() => {
    if (!error || loading) return;
    const timeout = window.setTimeout(() => {
      if (!ready) setLoadAttempt((value) => value + 1);
      else if (!pending) setAttempt((value) => value + 1);
    }, 5000);
    return () => clearTimeout(timeout);
  }, [error, loading, ready, pending, attempt, loadAttempt]);

  const retryLatest = useRef(() => {});
  retryLatest.current = () => {
    if (!ready) setLoadAttempt((value) => value + 1);
    else setAttempt((value) => value + 1);
  };

  useEffect(() => {
    // Edits are persisted as they happen; pagehide is only a best-effort extra
    // flush because browsers need not finish asynchronous work during shutdown.
    const flush = () => saveLatest.current(latest.current);
    const hidden = () => { if (document.visibilityState === 'hidden') flush(); };
    const online = () => retryLatest.current();
    window.addEventListener('pagehide', flush);
    window.addEventListener('online', online);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('online', online);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, []);

  let status: TeamDraftStatus = 'idle';
  if (!ready) status = error ? 'unreadable' : 'checking';
  else if (pending) status = 'recoverable';
  else if (dirty) status = receipt?.scope === scope && sameWorkspace(receipt.workspace, workspace)
    ? receipt.status : 'saving';

  return {
    status,
    ready,
    pending,
    error,
    checkpoint: (expectedUserId: string, expectedLibraryId: string) => {
      const snapshot = latest.current;
      const target = scopeOf(snapshot);
      if (!target || snapshot.loading || !snapshot.dirty || writableScope.current !== target
          || snapshot.userId !== expectedUserId || snapshot.libraryId !== expectedLibraryId) return null;
      return persistDraft(snapshot);
    },
    // A delayed cloud request must not replace a newer edit's recovery copy.
    backupForCloudSave: (expectedUserId: string, expectedLibraryId: string, initial: WorkspaceData, contents: WorkspaceData, queued: boolean) => {
      const snapshot = latest.current;
      if (snapshot.userId !== expectedUserId || snapshot.libraryId !== expectedLibraryId
          || !scope || writableScope.current !== scope) {
        throw new Error('目前無法寫入這個團隊的本機草稿。');
      }
      if (queued && snapshot.dirty && !sameWorkspace(initial, snapshot.workspace)) return persistDraft(snapshot);
      return persistDraft({ ...snapshot, workspace: initial }, contents);
    },
    dismiss: async () => {
      if (!userId || !libraryId) return;
      const token = generation.current;
      try {
        await removeTeamDraft(userId, libraryId);
        if (generation.current !== token || scopeOf(latest.current) !== scope) return;
        writableScope.current = scope;
        setState({ scope, ready: true, pending: null, error: null });
      } catch {
        if (generation.current !== token || scopeOf(latest.current) !== scope) return;
        setState((current) => ({ ...current, error: '暫時無法移除本機草稿，請稍後重試。' }));
      }
    },
    review: async () => {
      if (!userId || !libraryId) return;
      const token = generation.current;
      try {
        const draft = await readTeamDraft(userId, libraryId);
        if (!draft || generation.current !== token || scopeOf(latest.current) !== scope) return;
        writableScope.current = null;
        setState({ scope, ready: true, pending: draft, error: null });
      } catch { /* The current in-memory edit remains available. */ }
    },
    restored: () => {
      writableScope.current = scope;
      setState({ scope, ready: true, pending: null, error: null });
    },
  };
}
