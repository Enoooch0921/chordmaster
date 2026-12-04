import type { Song } from '../types';
import type { WorkspaceData } from './workspaceMerge';

export interface TeamDraft {
  // v1 contains complete snapshots; v2 contains only changed records and their
  // baselines. Missing edited records represent deletions in both formats.
  version: 1 | 2;
  retryOnReconnect?: true;
  writerId?: string;
  previousAttempt?: Pick<TeamDraft, 'workspace' | 'baseline'>;
  retrySources?: Record<string, Song>;
  userId: string;
  libraryId: string;
  savedAt: number;
  workspace: WorkspaceData;
  baseline: WorkspaceData;
}

const draftKey = (userId: string, libraryId: string) =>
  `chordmaster.team-draft.v1.${encodeURIComponent(userId)}.${encodeURIComponent(libraryId)}`;
const DATABASE = 'chordmaster-team-drafts';
const STORE = 'drafts';
let tabWriterId: string | undefined;
const collections = ['songs', 'setlists', 'projects'] as const;

// Only changed records need a local copy. The baseline is retained for conflict
// detection, including deletions; untouched cloud records need no backup.
export const compactTeamDraft = (draft: TeamDraft): TeamDraft => {
  const workspace: WorkspaceData = { songs: [], setlists: [], projects: [] };
  const baseline: WorkspaceData = { songs: [], setlists: [], projects: [] };
  for (const key of collections) {
    const before = new Map(draft.baseline[key].map(item => [item.id, item] as const));
    const after = new Map(draft.workspace[key].map(item => [item.id, item] as const));
    for (const id of new Set([...before.keys(), ...after.keys()])) {
      if (before.get(id) === after.get(id)) continue;
      const original = JSON.stringify(before.get(id));
      const desired = JSON.stringify(after.get(id));
      if (original === desired) continue;
      if (original) baseline[key].push(JSON.parse(original));
      if (desired) workspace[key].push(JSON.parse(desired));
    }
  }
  const sources = { ...draft.retrySources };
  const originalLists = new Map(baseline.setlists.map(list => [list.id, list]));
  for (const list of workspace.setlists) {
    const original = originalLists.get(list.id);
    for (const entry of list.songs) {
      if (!entry.songData || original?.songs.find(item => item.id === entry.id)?.songData || sources[entry.id]) continue;
      const source = draft.baseline.songs.find(song => song.id === entry.songId);
      if (source) sources[entry.id] = source;
    }
  }
  return { ...draft, version: 2, workspace, baseline, ...(Object.keys(sources).length ? { retrySources: sources } : {}) };
};

const isWorkspaceData = (value: unknown): value is WorkspaceData => {
  if (!value || typeof value !== 'object') return false;
  return (['songs', 'setlists', 'projects'] as const).every((key) => {
    const items = (value as WorkspaceData)[key];
    return Array.isArray(items) && items.every((item) => item && typeof item.id === 'string'
      && Number.isFinite(item.updatedAt))
      && new Set(items.map((item) => item.id)).size === items.length;
  }) && (value as WorkspaceData).songs.every((song) => typeof song.title === 'string' && Array.isArray(song.sections))
    && (value as WorkspaceData).setlists.every((setlist) => typeof setlist.name === 'string' && Array.isArray(setlist.songs))
    && (value as WorkspaceData).projects.every((project) => typeof project.name === 'string');
};

const validateDraft = (value: unknown, userId: string, libraryId: string): TeamDraft => {
  const draft = value as TeamDraft | null;
  if (!draft || (draft.version !== 1 && draft.version !== 2)
    || draft.userId !== userId || draft.libraryId !== libraryId
    || !Number.isFinite(draft.savedAt) || !isWorkspaceData(draft.workspace) || !isWorkspaceData(draft.baseline)) {
    throw new Error('無法讀取草稿，原始備份仍保留在本機');
  }
  return draft;
};

const openDatabase = (): Promise<IDBDatabase> => new Promise((resolve, reject) => {
  const request = window.indexedDB.open(DATABASE, 1);
  // A blocked upgrade must not indefinitely prevent an available cloud save.
  let expired = false;
  const timeout = window.setTimeout(() => {
    expired = true;
    reject(new Error('本機草稿儲存暫時無法使用'));
  }, 3000);
  request.onupgradeneeded = () => request.result.createObjectStore(STORE);
  request.onerror = () => { clearTimeout(timeout); reject(request.error); };
  request.onsuccess = () => {
    clearTimeout(timeout);
    if (expired) { request.result.close(); return; }
    request.result.onversionchange = () => request.result.close();
    resolve(request.result);
  };
});

// Serialize operations in this tab, including legacy migration. Conditional
// deletion also runs inside one transaction so other tabs cannot race it.
const operations = new Map<string, Promise<unknown>>();
const enqueue = <T>(key: string, operation: () => Promise<T>): Promise<T> => {
  const pending = (operations.get(key) ?? Promise.resolve()).catch(() => undefined).then(operation);
  operations.set(key, pending);
  const cleanup = () => { if (operations.get(key) === pending) operations.delete(key); };
  void pending.then(cleanup, cleanup);
  return pending;
};

const transact = async <T>(key: string, update: (value: unknown, store: IDBObjectStore) => T, mode: IDBTransactionMode = 'readwrite'): Promise<T> => {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const store = transaction.objectStore(STORE);
      let result: T;
      let failure: unknown;
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(failure ?? transaction.error ?? new Error('本機草稿寫入失敗'));
      const request = store.get(key);
      request.onsuccess = () => {
        try { result = update(request.result, store); }
        catch (cause) { failure = cause; transaction.abort(); }
      };
    });
  } finally { db.close(); }
};

const legacyRaw = (key: string) => {
  try { return window.localStorage.getItem(key); }
  catch { return null; } // IndexedDB can remain available when Web Storage is blocked.
};
const clearLegacy = (key: string, raw: string | null) => {
  try {
    if (raw !== null && window.localStorage.getItem(key) === raw) window.localStorage.removeItem(key);
  } catch { /* The IndexedDB transaction already committed. */ }
};

export const writeTeamDraft = async (userId: string, libraryId: string, workspace: WorkspaceData, baseline: WorkspaceData): Promise<TeamDraft> => {
  const key = draftKey(userId, libraryId);
  // Capture the edit at invocation time, before awaiting any queued operations.
  const draft = compactTeamDraft({ version: 2, userId, libraryId, savedAt: Date.now(), workspace, baseline });
  return enqueue(key, async () => {
    const raw = legacyRaw(key);
    await transact(key, (value, store) => {
      tabWriterId ??= crypto.randomUUID();
      draft.writerId = tabWriterId;
      const current = value as TeamDraft | undefined;
      if (current?.retryOnReconnect && current.writerId === tabWriterId) {
        draft.retryOnReconnect = true;
        draft.previousAttempt = current.previousAttempt ?? { workspace: current.workspace, baseline: current.baseline };
      }
      store.put(draft, key);
    });
    clearLegacy(key, raw);
    return draft;
  });
};

export const readTeamDraft = (userId: string, libraryId: string): Promise<TeamDraft | null> => {
  const key = draftKey(userId, libraryId);
  return enqueue(key, async () => {
    const raw = legacyRaw(key);
    const currentDraft = (value: unknown) => value === undefined ? null : validateDraft(value, userId, libraryId);
    if (raw === null) return transact(key, currentDraft, 'readonly');
    const legacy = validateDraft(JSON.parse(raw), userId, libraryId);
    const newest = (value: unknown) => {
      const current = currentDraft(value);
      return current && current.savedAt >= legacy.savedAt ? current : legacy;
    };
    try {
      const draft = await transact(key, (value, store) => {
        const selected = newest(value);
        if (selected !== legacy) return selected;
        const migrated = compactTeamDraft(legacy);
        store.put(migrated, key);
        return migrated;
      });
      clearLegacy(key, raw);
      return draft;
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'QuotaExceededError')) throw error;
      // The original is still durable. Compare both copies without a migration.
      return transact(key, newest, 'readonly');
    }
  });
};

const matchesSavedWorkspace = (draft: TeamDraft, expected: WorkspaceData) => {
  const changes = draft.version === 1 ? compactTeamDraft(draft) : draft;
  return collections.every((key) => {
    const saved = new Map(expected[key].map((item) => [item.id, JSON.stringify(item)] as const));
    const edited = new Map(changes.workspace[key].map((item) => [item.id, JSON.stringify(item)] as const));
    const changedIds = new Set([...changes.baseline[key].map((item) => item.id), ...edited.keys()]);
    return [...changedIds].every((id) => saved.get(id) === edited.get(id));
  });
};

// Compact snapshots need an exact comparison. An absent, unrelated record must
// never look like an acknowledged deletion from a newer tab's draft.
const sameDraftContents = (current: TeamDraft, expected: TeamDraft) =>
  JSON.stringify(current.workspace) === JSON.stringify(expected.workspace)
    && JSON.stringify(current.baseline) === JSON.stringify(expected.baseline);

// Change the retry intent only on the snapshot that actually experienced the failure.
export const setTeamDraftRetry = (expected: TeamDraft, enabled: boolean, attempted?: TeamDraft) => {
  const { userId, libraryId } = expected;
  const key = draftKey(userId, libraryId);
  return enqueue(key, () => transact(key, (value, store) => {
    if (!value) return;
    const draft = validateDraft(value, userId, libraryId);
    const matches = sameDraftContents(draft, expected);
    // A second edit may have completed its backup before the first request
    // failed. Preserve the actual attempted values so a lost acknowledgement
    // can still be recognized after closing and reopening this tab.
    if (!matches && (!enabled || !attempted || !draft.writerId || draft.writerId !== attempted.writerId || draft.writerId !== tabWriterId)) return;
    if (enabled) {
      draft.retryOnReconnect = true;
      if (attempted && !sameDraftContents(draft, attempted)) draft.previousAttempt = { workspace: attempted.workspace, baseline: attempted.baseline };
    } else {
      delete draft.retryOnReconnect;
      delete draft.previousAttempt;
    }
    store.put(draft, key);
  }));
};

export const removeTeamDraft = (userId: string, libraryId: string, expected?: WorkspaceData | TeamDraft): Promise<void> => {
  const key = draftKey(userId, libraryId);
  return enqueue(key, async () => {
    const raw = legacyRaw(key);
    const removed = await transact(key, (value, store) => {
      if (expected) {
        const draft = value === undefined && raw !== null ? JSON.parse(raw) : value;
        if (!draft) return false;
        const current = validateDraft(draft, userId, libraryId);
        if ('version' in expected ? !sameDraftContents(current, expected) : !matchesSavedWorkspace(current, expected)) return false;
      }
      store.delete(key);
      return true;
    });
    if (removed) clearLegacy(key, raw);
  });
};

// Apply only draft edits relative to its baseline. Remote-only items and remote
// edits to untouched records survive. Conflicts require an explicit UI choice.
export const restoreTeamDraft = (draft: TeamDraft, remote: WorkspaceData) => {
  let conflicts = 0;
  const merge = <T extends { id: string }>(local: T[], baseline: T[], current: T[]) => {
    const base = new Map(baseline.map((item) => [item.id, item]));
    const edited = new Map(local.map((item) => [item.id, item]));
    const result = new Map(current.map((item) => [item.id, item]));
    for (const id of new Set([...base.keys(), ...edited.keys()])) {
      const before = JSON.stringify(base.get(id));
      const after = JSON.stringify(edited.get(id));
      if (before === after) continue;
      const cloud = JSON.stringify(result.get(id));
      if (cloud !== before && cloud !== after) conflicts += 1;
      const value = edited.get(id);
      if (value) result.set(id, value);
      else result.delete(id);
    }
    return [...result.values()];
  };
  const workspace: WorkspaceData = {
    songs: merge(draft.workspace.songs, draft.baseline.songs, remote.songs),
    setlists: merge(draft.workspace.setlists, draft.baseline.setlists, remote.setlists),
    projects: merge(draft.workspace.projects, draft.baseline.projects, remote.projects)
  };
  return { workspace, conflicts };
};
