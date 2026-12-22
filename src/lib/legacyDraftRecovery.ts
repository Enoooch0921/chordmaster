import type { WorkspaceRepository } from './repository';
import { isLocalOnlySymbolTestSong } from './symbolTestSongs';
import { hasPendingSync, parsePendingSync, PENDING_SYNC_STORAGE_KEY, type PendingSyncScope } from './workspace';
import { updateWorkspaceRecord } from './workspaceDatabase';
import { historySignature } from './workspaceHistory';
import type { WorkspaceData } from './workspaceMerge';
import type { Setlist, StoredSong } from '../types';

export class RecoveryBlocked extends Error {}

const byId = <T extends { id: string }>(items: T[]) => new Map(items.map(item => [item.id, item]));
const score = (song: StoredSong) => historySignature({ ...song, archivedAt: song.archivedAt ?? null });
const arrangement = (list: Setlist) => historySignature({
  name: list.name, displayMode: list.displayMode, archived: !!list.archived, projectId: list.projectId ?? null,
  songs: list.songs.map(({ songId, overrideKey, sectionOrder, songData }) => ({ songId, overrideKey, sectionOrder, songData }))
});

// Legacy snapshots have no reliable deletion baseline. Only INSERT new rows,
// including independent copies of divergent newer edits. Never replay deletes.
export function planLegacyRecovery(backup: WorkspaceData, remote: WorkspaceData): WorkspaceData {
  const songs = byId(remote.songs), projects = byId(remote.projects), lists = byId(remote.setlists);
  const songIds = new Map<string, string>(), projectIds = new Map<string, string>();
  const additions: WorkspaceData = { songs: [], projects: [], setlists: [] };
  for (const song of backup.songs) {
    if (isLocalOnlySymbolTestSong(song)) continue;
    const current = songs.get(song.id);
    if (current && (!(song.updatedAt > current.updatedAt) || score(song) === score(current))) continue;
    const id = current ? crypto.randomUUID() : song.id;
    songIds.set(song.id, id);
    additions.songs.push({ ...song, id, title: current ? `${song.title}（恢復副本）` : song.title });
  }
  for (const project of backup.projects) {
    const current = projects.get(project.id);
    if (current && (!(project.updatedAt > current.updatedAt) || historySignature(project) === historySignature(current))) continue;
    const id = current ? crypto.randomUUID() : project.id;
    projectIds.set(project.id, id);
    additions.projects.push({ ...project, id, name: current ? `${project.name}（恢復副本）` : project.name });
  }
  for (const list of backup.setlists) {
    const current = lists.get(list.id);
    if (current && (!(list.updatedAt > current.updatedAt) || arrangement(list) === arrangement(current))) continue;
    // New parent and entry IDs also isolate retries from pre-existing setlists.
    const id = crypto.randomUUID();
    const projectId = list.projectId ? projectIds.get(list.projectId) ?? projects.get(list.projectId)?.id ?? null : null;
    additions.setlists.push({
      ...list, id, projectId, name: current ? `${list.name}（恢復副本）` : list.name,
      songs: list.songs.filter(entry => songIds.has(entry.songId) || songs.has(entry.songId)).map(entry => ({
        ...entry, id: crypto.randomUUID(), setlistId: id, songId: songIds.get(entry.songId) ?? entry.songId,
        copySourceId: undefined, sourceBaseline: undefined
      }))
    });
  }
  return additions;
}

export interface RecoveryInserts extends WorkspaceData {
  entries: Setlist[];
}

// A request may have committed before a disconnect. Reuse the persisted IDs,
// and resume only missing batches, including an empty newly-created header.
function remaining(plan: WorkspaceData, remote: WorkspaceData): RecoveryInserts {
  const songs = byId(remote.songs), projects = byId(remote.projects), lists = byId(remote.setlists);
  // An ID alone is not proof of a successful insert. Another device could
  // have created that same ID between the first read and our request.
  for (const item of plan.songs) {
    const current = songs.get(item.id);
    if (current && score(current) !== score(item)) {
      throw new RecoveryBlocked('同一首歌曲已有其他修改。請下載備份並檢查個人區的歌曲。');
    }
  }
  for (const item of plan.projects) {
    const current = projects.get(item.id);
    if (current && (current.name !== item.name || !!current.archived !== !!item.archived)) {
      throw new RecoveryBlocked('同一個專案已有其他修改。請下載備份並檢查個人區的專案。');
    }
  }
  const entries = plan.setlists.filter(list => {
    const existing = lists.get(list.id);
    if (!existing) return list.songs.length > 0;
    if (existing.songs.length === 0 && arrangement(existing) === arrangement({ ...list, songs: [] })) return list.songs.length > 0;
    if (arrangement(existing) !== arrangement(list) || list.songs.some((entry, i) => existing.songs[i]?.id !== entry.id)) {
      throw new RecoveryBlocked('恢復中的歌單已變更。請下載備份並檢查個人區的歌單。');
    }
    return false;
  });
  return {
    songs: plan.songs.filter(item => !songs.has(item.id)),
    projects: plan.projects.filter(item => !projects.has(item.id)),
    setlists: plan.setlists.filter(item => !lists.has(item.id)),
    entries
  };
}

export async function recoverLegacyDraft(
  raw: string, scope: PendingSyncScope,
  repository: Pick<WorkspaceRepository, 'loadLibraryWorkspace' | 'insertRecoveryRows'>,
  guard: () => void
) {
  const check = () => {
    guard();
    if (localStorage.getItem(PENDING_SYNC_STORAGE_KEY) !== raw) throw new RecoveryBlocked('舊備份已變更，請重新載入後再確認。');
  };
  check();
  let backup: ReturnType<typeof parsePendingSync>;
  try { backup = parsePendingSync(raw); }
  catch { throw new RecoveryBlocked('備份內容不完整，無法安全恢復。請先下載備份並保留網站資料。'); }
  if ((backup.userId != null && backup.userId !== scope.userId) ||
      (backup.libraryId != null && backup.libraryId !== scope.libraryId)) {
    throw new RecoveryBlocked('這份備份不屬於目前的個人區。請切換到原帳號再恢復。');
  }
  if (await hasPendingSync(scope)) throw new RecoveryBlocked('個人區還有待同步的修改。請等同步完成後再恢復。');
  const remote = await repository.loadLibraryWorkspace(scope.libraryId);
  check();
  const key = `legacy-recovery:${JSON.stringify([scope.userId, scope.libraryId, backup.savedAt])}`;
  const stored = await updateWorkspaceRecord(key, previous => {
    check();
    if (previous !== null) return previous;
    return JSON.stringify({ raw, plan: planLegacyRecovery(backup, remote) });
  });
  const record = JSON.parse(stored!) as { raw: string; plan: WorkspaceData };
  if (record.raw !== raw) throw new RecoveryBlocked('這個時間已有不同的備份，請先下載備份。');
  const missing = remaining(record.plan, remote);
  if (Object.values(missing).some(rows => rows.length)) {
    check();
    await repository.insertRecoveryRows(scope.libraryId, missing, check);
    check();
    const verified = await repository.loadLibraryWorkspace(scope.libraryId);
    if (Object.values(remaining(record.plan, verified)).some(rows => rows.length)) {
      throw new Error('Recovery not yet confirmed.');
    }
  }
  check();
  // Keep the exact original in IndexedDB even when the cloud won a conflict.
  localStorage.removeItem(PENDING_SYNC_STORAGE_KEY);
  return record.plan;
}
