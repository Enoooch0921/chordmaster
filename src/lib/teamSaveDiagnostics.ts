import type { AppLanguage } from '../types';
import { isWorkspaceFailureReason, workspaceFailureCode, workspaceFailureReason, workspaceFailureStatus, workspaceFailureText, type WorkspaceFailureReason } from './workspaceSaveError';

const stageText = {
  'backup-draft': ['備份本機草稿', 'Back up local draft'],
  workspace: ['儲存工作區', 'Save workspace'],
  'save-setlist': ['儲存歌單', 'Save setlist'],
  'save-song': ['儲存歌曲', 'Save song'],
  'save-project': ['儲存專案', 'Save project'],
  'delete-setlist': ['刪除歌單', 'Delete setlist'],
  'delete-song': ['刪除歌曲', 'Delete song'],
  'delete-project': ['刪除專案', 'Delete project'],
  'retry-setlist': ['重試儲存歌單', 'Retry setlist save']
} as const;
export type TeamSaveOperation = keyof typeof stageText;
export interface TeamSaveDiagnostic {
  at: number;
  operation: TeamSaveOperation;
  reason: WorkspaceFailureReason;
  code?: string;
  status?: number;
}

const operations = new WeakMap<object, TeamSaveOperation>();
export function markTeamSaveOperation<T>(error: T, stage: TeamSaveOperation): T {
  if (error && typeof error === 'object') operations.set(error, stage);
  return error;
}

const prefix = 'chordmaster:team-save-diagnostic:v1:';
const updateEvent = 'chordmaster-team-save-diagnostic';
const scopeLimit = 6;
const deviceLimit = 36;
let sequence = 0;
const volatile = new Map<string, string>();
const scopeSuffix = (userId: string, libraryId: string) => ':' + encodeURIComponent(JSON.stringify([userId, libraryId]));

function keys(storage?: Storage): string[] {
  const result = new Set(volatile.keys());
  if (storage) {
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (key?.startsWith(prefix)) result.add(key);
    }
  }
  return [...result].sort().reverse();
}

function localStorageIfAvailable(): Storage | undefined {
  try { return window.localStorage; } catch { return undefined; }
}

// Each failure has its own key so two browser tabs cannot replace one another's entries.
export function recordTeamSaveDiagnostic(userId: string, libraryId: string, error: unknown, operation?: TeamSaveOperation): TeamSaveDiagnostic {
  const stage = operation ?? (error && typeof error === 'object' ? operations.get(error) : undefined) ?? 'workspace';
  const entry: TeamSaveDiagnostic = {
    at: Date.now(), operation: Object.hasOwn(stageText, stage) ? stage : 'workspace',
    reason: workspaceFailureReason(error)
  };
  if (stage === 'backup-draft') {
    const name = error && typeof error === 'object' && 'name' in error ? error.name : undefined;
    entry.reason = name === 'QuotaExceededError' || entry.reason === 'storage' ? 'device-full' : 'device-unavailable';
  } else {
    entry.code = workspaceFailureCode(error);
    entry.status = workspaceFailureStatus(error);
  }
  if (!userId || !libraryId) return entry;
  const suffix = scopeSuffix(userId, libraryId);
  const key = prefix + String(entry.at).padStart(14, '0') + '.' + String(++sequence).padStart(8, '0') + '.' + Math.random().toString(36).slice(2) + suffix;
  const value = JSON.stringify(entry);
  const storage = localStorageIfAvailable();
  let retainedKeys: string[];
  try {
    storage?.setItem(key, value);
    if (!storage) volatile.set(key, value);
    retainedKeys = keys(storage);
  } catch {
    // Diagnostics are best-effort and must never prevent a real save or draft recovery.
    volatile.set(key, value);
    try { retainedKeys = keys(storage); } catch { retainedKeys = keys(); }
  }
  const removed = new Set([...retainedKeys.slice(deviceLimit), ...retainedKeys.filter(id => id.endsWith(suffix)).slice(scopeLimit)]);
  for (const id of removed) {
    volatile.delete(id);
    try { storage?.removeItem(id); } catch { /* Storage became unavailable. */ }
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(updateEvent, { detail: [key, ...removed] }));
  return entry;
}

function parseDiagnostic(value: string): TeamSaveDiagnostic | undefined {
  try {
    const item: unknown = JSON.parse(value);
    if (!item || typeof item !== 'object') return;
    const { at, operation, reason } = item as Partial<TeamSaveDiagnostic>;
    if (typeof at !== 'number' || !Number.isSafeInteger(at) || at <= 0 || !Number.isFinite(new Date(at).getTime())
        || typeof operation !== 'string' || !Object.hasOwn(stageText, operation) || !isWorkspaceFailureReason(reason)) return;
    return { at, operation, reason, code: workspaceFailureCode(item), status: workspaceFailureStatus(item) };
  } catch { return; }
}

export function readTeamSaveDiagnostics(userId: string, libraryId: string): TeamSaveDiagnostic[] {
  if (!userId || !libraryId) return [];
  const suffix = scopeSuffix(userId, libraryId);
  const read = (storage?: Storage) => keys(storage).filter(key => key.endsWith(suffix)).flatMap(key => {
    const value = volatile.get(key) ?? storage?.getItem(key);
    const entry = value && parseDiagnostic(value);
    return entry ? [entry] : [];
  }).slice(0, scopeLimit);
  try { return read(localStorageIfAvailable()); } catch { return read(); }
}

export function subscribeTeamSaveDiagnostics(userId: string, libraryId: string, listener: () => void): () => void {
  const suffix = scopeSuffix(userId, libraryId);
  const matches = (key: string) => key.startsWith(prefix) && key.endsWith(suffix);
  const sameTab = (event: CustomEvent<string[]>) => { if (event.detail?.some(matches)) listener(); };
  const otherTab = (event: StorageEvent) => { if (event.key === null || matches(event.key)) listener(); };
  window.addEventListener(updateEvent, sameTab);
  window.addEventListener('storage', otherTab);
  return () => {
    window.removeEventListener(updateEvent, sameTab);
    window.removeEventListener('storage', otherTab);
  };
}

export function formatTeamSaveDiagnostic(entry: TeamSaveDiagnostic, language: AppLanguage): string {
  const stage = stageText[entry.operation][language === 'zh' ? 0 : 1];
  const reason = workspaceFailureText(entry.reason, language);
  const technical = [entry.code, entry.status ? `HTTP ${entry.status}` : ''].filter(Boolean).join(' / ');
  return `${stage} · ${reason}${technical ? ` (${technical})` : ''}`;
}
