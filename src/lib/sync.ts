import { LibraryRole, Project, Setlist, StoredSong } from '../types';
import { PendingSyncPayload, savePendingSync, serializeProjects, serializeSetlists, serializeSongLibrary } from './workspace';
import type { WorkspaceRepository } from './repository';
import { isLocalOnlySymbolTestSong } from './symbolTestSongs';

export { mergeWorkspaceByUpdatedAt } from './workspaceMerge';

export const isWorkspaceAccessDenied = (error: unknown): boolean => {
  if (!error || typeof error !== 'object') return false;
  const { status, code } = error as { status?: number; code?: string };
  return status === 401 || status === 403 || code === '42501' || code === 'PGRST301' || code === 'PGRST303';
};

export const isTemporaryWorkspaceFailure = (error: unknown): boolean => {
  if (!error || typeof error !== 'object' || isWorkspaceAccessDenied(error)) return false;
  const { code, status, message } = error as { code?: string; status?: number; message?: string };
  return code === '53100' || code === 'ENOSPC' || /no space left on device|disk (?:is )?full/i.test(message ?? '')
    || status === 408 || status === 429 || (typeof status === 'number' && status >= 500)
    || code === 'request_timeout' || code === 'PGRST003' || code === '57014'
    || /timed?\s*out|timeout|failed to fetch|fetch failed|load failed|network(error| request failed)|bad gateway|service unavailable/i.test(message ?? '');
};

const diffSongs = (currentSongs: StoredSong[], savedSongs: StoredSong[]) => {
  const savedById = new Map(savedSongs.map((song) => [song.id, song] as const));
  const currentById = new Map(currentSongs.map((song) => [song.id, song] as const));

  const changed = currentSongs.filter((song) => {
    const previous = savedById.get(song.id);
    return !previous || serializeSongLibrary([song]) !== serializeSongLibrary([previous]) || song.updatedAt !== previous.updatedAt;
  });

  const deleted = savedSongs
    .filter((song) => !currentById.has(song.id))
    .map((song) => song.id);

  return {
    changed,
    deleted
  };
};

const diffSetlists = (currentSetlists: Setlist[], savedSetlists: Setlist[]) => {
  const savedById = new Map(savedSetlists.map((setlist) => [setlist.id, setlist] as const));
  const currentById = new Map(currentSetlists.map((setlist) => [setlist.id, setlist] as const));

  const changed = currentSetlists.filter((setlist) => {
    const previous = savedById.get(setlist.id);
    return !previous || serializeSetlists([setlist]) !== serializeSetlists([previous]) || setlist.updatedAt !== previous.updatedAt;
  });

  const deleted = savedSetlists
    .filter((setlist) => !currentById.has(setlist.id))
    .map((setlist) => setlist.id);

  return {
    changed,
    deleted
  };
};

const collectEmbeddedSetlistSongs = (setlists: Setlist[], songs: StoredSong[]) => {
  const songIds = new Set(songs.map((song) => song.id));
  const embeddedSongs = new Map<string, StoredSong>();

  for (const setlist of setlists) {
    for (const setlistSong of setlist.songs) {
      if (songIds.has(setlistSong.songId) || !setlistSong.songData) {
        continue;
      }

      embeddedSongs.set(setlistSong.songId, {
        ...setlistSong.songData,
        id: setlistSong.songId,
        updatedAt: setlist.updatedAt
      });
      songIds.add(setlistSong.songId);
    }
  }

  return Array.from(embeddedSongs.values());
};

const diffProjects = (currentProjects: Project[], savedProjects: Project[]) => {
  const savedById = new Map(savedProjects.map((project) => [project.id, project] as const));
  const currentById = new Map(currentProjects.map((project) => [project.id, project] as const));

  const changed = currentProjects.filter((project) => {
    const previous = savedById.get(project.id);
    return !previous || serializeProjects([project]) !== serializeProjects([previous]) || project.updatedAt !== previous.updatedAt;
  });

  const deleted = savedProjects
    .filter((project) => !currentById.has(project.id))
    .map((project) => project.id);

  return {
    changed,
    deleted
  };
};

export const syncWorkspaceDiff = async (params: {
  repository: WorkspaceRepository;
  songs: StoredSong[];
  setlists: Setlist[];
  projects: Project[];
  savedSongs: StoredSong[];
  savedSetlists: Setlist[];
  savedProjects: Project[];
  teamRole?: LibraryRole;
  beforeWrite?: () => void;
}) => {
  const { beforeWrite, repository } = params;
  const write = async <T,>(operation: () => Promise<T>) => {
    beforeWrite?.();
    return operation();
  };
  const cloudSongs = params.songs.filter((song) => !isLocalOnlySymbolTestSong(song));
  const cloudSavedSongs = params.savedSongs.filter((song) => !isLocalOnlySymbolTestSong(song));
  const localOnlySongIds = new Set(
    params.songs
      .filter(isLocalOnlySymbolTestSong)
      .map((song) => song.id)
  );
  const sanitizeSetlistForCloud = (setlist: Setlist): Setlist => ({
    ...setlist,
    songs: setlist.songs.filter((setlistSong) => (
      !localOnlySongIds.has(setlistSong.songId)
      && !(setlistSong.songData && isLocalOnlySymbolTestSong(setlistSong.songData))
    ))
  });
  const cloudSetlists = params.setlists.map(sanitizeSetlistForCloud);
  const cloudSavedSetlists = params.savedSetlists.map(sanitizeSetlistForCloud);
  const songDiff = diffSongs(cloudSongs, cloudSavedSongs);
  const setlistDiff = diffSetlists(cloudSetlists, cloudSavedSetlists);
  const projectDiff = diffProjects(params.projects, params.savedProjects);
  const savedSetlistById = new Map(cloudSavedSetlists.map((item) => [item.id, item] as const));

  // Phase 1: deletes (parallel; songs and setlists deletes are independent).
  await Promise.all([
    ...songDiff.deleted.map((songId) => write(() => beforeWrite ? repository.deleteSong(songId, beforeWrite) : repository.deleteSong(songId))),
    ...setlistDiff.deleted.map((setlistId) => write(() => {
      const revision = savedSetlistById.get(setlistId)?.aiRevision;
      return revision === undefined && !beforeWrite
        ? repository.deleteSetlist(setlistId)
        : repository.deleteSetlist(setlistId, beforeWrite, revision);
    }))
  ]);

  // Phase 2: project upserts must complete before setlist upserts so the
  // setlist.project_id FK target exists.
  if (projectDiff.changed.length > 0) {
    await Promise.all(projectDiff.changed.map((project) => write(() => beforeWrite ? repository.saveProject(project, beforeWrite) : repository.saveProject(project))));
  }

  // Phase 3: song upserts must complete before setlist upserts so each
  // setlist_song.song_id FK target exists.
  const embeddedSongs = collectEmbeddedSetlistSongs(cloudSetlists, cloudSongs)
    .filter((song) => !isLocalOnlySymbolTestSong(song));
  await Promise.all([
    ...[...songDiff.changed, ...embeddedSongs].map(song =>
      write(() => beforeWrite ? repository.saveSong(song, { beforeWrite }) : repository.saveSong(song)))
  ]);

  // Phase 4: setlist upserts (parallel). Pass the saved previous setlist so
  // saveSetlist can skip rewriting setlist_songs when only metadata changed.
  if (setlistDiff.changed.length > 0) {
    await Promise.all(setlistDiff.changed.map((setlist) => {
      const previous = savedSetlistById.get(setlist.id);
      const sourceEditBases = Object.fromEntries(setlist.songs.flatMap(entry => {
        const before = previous?.songs.find(item => item.id === entry.id);
        const source = cloudSongs.find(song => song.id === entry.songId);
        return entry.songData && !before?.songData && !entry.copySourceId && source ? [[entry.id, source]] : [];
      }));
      if (!params.teamRole && !params.beforeWrite && !Object.keys(sourceEditBases).length) return write(() => params.repository.saveSetlist(setlist, previous));
      return write(() => params.repository.saveSetlist(setlist, previous, { ...(params.teamRole ? { teamRole: params.teamRole } : {}),
        ...(params.beforeWrite ? { beforeWrite: params.beforeWrite } : {}),
        ...(Object.keys(sourceEditBases).length ? { sourceEditBases } : {}) }));
    }));
  }

  // Phase 5: project deletes (after any setlists that used to reference them
  // have been saved with their new project_id, so the FK on-delete behavior
  // doesn't surprise us).
  if (projectDiff.deleted.length > 0) {
    await Promise.all(projectDiff.deleted.map((projectId) => write(() => beforeWrite ? repository.deleteProject(projectId, beforeWrite) : repository.deleteProject(projectId))));
  }

  return {
    savedAt: Date.now()
  };
};

export const queuePendingWorkspace = (payload: PendingSyncPayload | null) => {
  savePendingSync(payload);
};
