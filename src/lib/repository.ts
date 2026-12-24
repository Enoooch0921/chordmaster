import type { RecoveryInserts } from './legacyDraftRecovery';
import { teamOwnership } from './teamOwnership';
import { scopedSetlistContent } from './scopedSetlistContent';
import { getAdminResourceLibrary } from './adminResourceLibrary';
import {
  AppNotification,
  CloudLibrarySummary,
  JoinedProject,
  JoinedSetlist,
  LibraryChangeKind,
  LibraryRole,
  ShareContactResourceType,
  Project,
  SharedMemberRole,
  ProjectShareStatus,
  ScopedManagerCandidate,
  ShareContact,
  Setlist,
  SetlistAssignableMember,
  SetlistEditorAssignmentSnapshot,
  SetlistShareStatus,
  SetlistSong,
  SharedSetlistSongSettings,
  SharedResourcePayload,
  SharedSongImportInspection,
  SharedSongImportResult,
  ShareResourceType,
  SongImportResolution,
  Song,
  StoredSong,
  TeamInvite,
  TeamManagementSnapshot,
  TeamManagementScope,
  PendingTeamInvite,
  TeamSongArchiveResult,
  TeamSongDeleteResult,
  TeamSongImportCandidate,
  TeamSongImportInspection,
  TeamSongImportRequestItem,
  TeamSongImportResolution,
  TeamSongImportResult,
  WorkspaceSnapshot
} from '../types';
import {
  availableSongTitle,
  cloneValue,
  loadPersistentWorkspaceSnapshot,
  normalizeMatchingTitle,
  normalizeSongBars,
  normalizeStoredProject,
  normalizeStoredSetlist,
  persistPersistentWorkspaceSnapshot,
  reindexSetlistSongs
} from './workspace';
import {
  createShareLink as createEdgeShareLink,
  createSongBundleShare as createEdgeSongBundleShare,
  importSharedSongs as importEdgeSharedSongs,
  inspectSharedSongImport as inspectEdgeSharedSongImport,
  resolveShareLink as resolveEdgeShareLink
} from './sharing';
import { isTemporaryWorkspaceFailure } from './sync';
import { isRevisionConflictCode, withWorkspaceResponseStatus } from './workspaceSaveError';
import { checkSupabaseConnection, supabase } from './supabase';
import { parseConditionalSnapshot, type ConditionalSnapshot } from './conditionalSnapshot';
import type { JoinedWorkspace } from './joinedWorkspaceRefresh';
import { applyLibraryDelta, type LibraryDeltaCache } from './libraryDelta';
import { stableJson } from './chartRevision';
import { compactHistoryChange, historyFieldPatch, historySignature, type WorkspaceHistoryEntry, type HistoryRpcPatch, type HistoryTrashResource } from './workspaceHistory';
import { isLocalOnlySymbolTestSong } from './symbolTestSongs';
import { normalizeTeamManagementScope } from './teamScope';
import { MAX_TEMPO_BPM, MIN_TEMPO_BPM, normalizeTempoBpm } from '../utils/tempoUtils';

interface SongRow {
  id: string;
  library_id: string;
  title: string;
  content_json: Song;
  client_legacy_id: string | null;
  archived_at: string | null;
  archived_by: string | null;
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
}

const SONG_SELECT = 'id, library_id, title, content_json, client_legacy_id, archived_at, archived_by, created_by, updated_by, created_at, updated_at';

interface LibraryRowIdentity {
  ai_revision?: number | null;
  updated_at?: string;
  id: string;
  library_id: string;
  created_by: string;
}

interface SetlistRow {
  ai_revision?: number | null;
  id: string;
  library_id: string;
  name: string;
  display_mode: Setlist['displayMode'];
  show_lyrics: boolean;
  archived: boolean | null;
  project_id: string | null;
  client_legacy_id: string | null;
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
}

interface ProjectRow {
  id: string;
  library_id: string;
  name: string;
  archived: boolean | null;
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
}

interface SetlistSongRow {
  id: string;
  setlist_id: string;
  song_id: string;
  order_index: number;
  source_baseline?: SetlistSong['sourceBaseline'];
  override_json: {
    overrideKey?: SetlistSong['overrideKey'];
    sectionOrder?: string[];
    songData?: Song;
  } | null;
}

interface UserSetlistCapoOverrideRow {
  setlist_song_id: string;
  capo: number;
  updated_at?: string;
}

const TRANSIENT_FETCH_RETRY_DELAYS_MS = [400, 1200] as const;
const POSTGREST_IN_FILTER_BATCH_SIZE = 75;

const isTransientFetchFailure = (error: unknown) => (
  error instanceof TypeError
  && /fetch|network|load/i.test(error.message)
);

const retryTransientFetch = async <T>(operation: () => Promise<T>): Promise<T> => {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      const delay = TRANSIENT_FETCH_RETRY_DELAYS_MS[attempt];
      if (delay === undefined || !isTransientFetchFailure(error)) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
};

const getUserSetlistCapoOverrides = async (
  setlistSongIds: string[],
  userId: string,
  signal?: AbortSignal
): Promise<UserSetlistCapoOverrideRow[]> => {
  if (!supabase || setlistSongIds.length === 0) return [];

  const rows: UserSetlistCapoOverrideRow[] = [];
  for (let start = 0; start < setlistSongIds.length; start += POSTGREST_IN_FILTER_BATCH_SIZE) {
    const batch = setlistSongIds.slice(start, start + POSTGREST_IN_FILTER_BATCH_SIZE);
    const query = supabase
      .from('user_setlist_capo_overrides')
      .select('setlist_song_id, capo, updated_at')
      .in('setlist_song_id', batch)
      .eq('user_id', userId)
      .limit(batch.length);
    const { data, error } = await (signal ? query.abortSignal(signal) : query)
      .returns<UserSetlistCapoOverrideRow[]>();
    if (error) throw error;
    rows.push(...(data ?? []));
  }
  return rows;
};

interface CurrentUserSetlistAssignmentRow {
  setlist_id: string;
  user_id: string;
}

interface LibraryRow {
  id: string;
  name: string;
  kind: 'personal' | 'team';
  owner_user_id: string;
  created_at?: string;
  updated_at?: string;
}

interface JoinedSetlistRpcSong {
  id?: unknown;
  setlistId?: unknown;
  songId?: unknown;
  order?: unknown;
  overrideKey?: unknown;
  sourceArchivedAt?: unknown;
  sectionOrder?: unknown;
  songData?: unknown;
}

interface JoinedSetlistRpcRow {
  directRole?: unknown;
  role?: unknown;
  archived?: unknown;
  id?: unknown;
  name?: unknown;
  displayMode?: unknown;
  showLyrics?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
  songs?: unknown;
}

const getLibraryMembershipRole = async (libraryId: string, userId: string) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const { data, error } = await supabase.from('library_members')
    .select('role').eq('library_id', libraryId).eq('user_id', userId).maybeSingle();
  if (error) throw error;
  return data?.role;
};

const ensureLibraryMembership = async (libraryId: string, userId: string) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  // A new owner can insert their membership before it is visible to SELECT.
  const { error: membershipError } = await supabase
    .from('library_members')
    .insert({
      library_id: libraryId,
      user_id: userId,
      role: 'owner'
    });

  if (!membershipError) return;
  if (membershipError.code === '23505' && await getLibraryMembershipRole(libraryId, userId) === 'owner') return;
  throw membershipError;
};

const getExistingPersonalLibrary = async (userId: string) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const { data: existingLibrary, error: libraryError } = await supabase
    .from('libraries')
    .select('id, name, kind, owner_user_id')
    .eq('owner_user_id', userId)
    .eq('kind', 'personal')
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })
    .limit(1)
    .maybeSingle<LibraryRow>();

  if (libraryError) {
    throw libraryError;
  }

  return existingLibrary;
};

// Stable namespace f5a31f72-a640-4444-9b75-5b3abd5a44e2 for new personal libraries.
const personalLibraryNamespace = new Uint8Array([
  0xf5, 0xa3, 0x1f, 0x72, 0xa6, 0x40, 0x44, 0x44, 0x9b, 0x75, 0x5b, 0x3a, 0xbd, 0x5a, 0x44, 0xe2,
]);

const getNewPersonalLibraryId = async (userId: string): Promise<string> => {
  const name = new TextEncoder().encode(userId.toLowerCase());
  const input = new Uint8Array(personalLibraryNamespace.length + name.length);
  input.set(personalLibraryNamespace);
  input.set(name, personalLibraryNamespace.length);

  // RFC 9562 UUIDv5. The ID lets concurrent inserts collide on the primary key.
  const uuid = new Uint8Array(await crypto.subtle.digest('SHA-1', input), 0, 16);
  uuid[6] = (uuid[6] & 0x0f) | 0x50;
  uuid[8] = (uuid[8] & 0x3f) | 0x80;
  const hex = Array.from(uuid, byte => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

const upsertProfile = async (userId: string, email: string, name: string, picture?: string) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const profilePayload = {
    id: userId,
    email,
    display_name: name,
    avatar_url: picture ?? null,
    updated_at: new Date().toISOString()
  };

  const { error: profileError } = await supabase
    .from('profiles')
    .upsert(profilePayload, { onConflict: 'id' });

  if (profileError) {
    throw profileError;
  }
};

export interface SetlistSaveOptions {
  beforeWrite?: () => void;
  /** Database fingerprint taken before reading the workspace for a retry. */
  retryVersion?: string;
  // Captured at the caller's permission preflight, not re-read mid-save.
  teamRole?: LibraryRole;
  // Origin of a live reference's first private edit. The server validates it
  // against the actual source, then removes this transient request field.
  sourceEditBases?: Record<string, Song>;
}

export interface WorkspaceRepository {
  /** Optional for local adapters; confirms service reachability, not saved content. */
  checkConnection?(signal: AbortSignal): Promise<void>;
  loadWorkspace(): Promise<WorkspaceSnapshot>;
  loadLibraryWorkspace(libraryId: string): Promise<WorkspaceSnapshot>;
  insertRecoveryRows(libraryId: string, rows: RecoveryInserts, check: () => void): Promise<void>;
  loadLibraryContent(libraryId: string, signal?: AbortSignal): Promise<Pick<WorkspaceSnapshot, 'songs' | 'setlists' | 'projects' | 'lastSavedAt'>>;
  /** null means an older server; callers retain the legacy refresh path. */
  loadLibraryDelta?(libraryId: string, signal?: AbortSignal): Promise<Pick<WorkspaceSnapshot, 'songs' | 'setlists' | 'projects' | 'lastSavedAt'> | null>;
  loadLibraryCollections(libraryId: string, knownSongs: StoredSong[], signal?: AbortSignal): Promise<Pick<WorkspaceSnapshot, 'songs' | 'setlists' | 'projects' | 'lastSavedAt'>>;
  loadLibrarySongs(libraryId: string): Promise<StoredSong[]>;
  loadLibrarySongVersions(libraryId: string, signal?: AbortSignal): Promise<{ id: string; updatedAt: number }[]>;
  getSetlistRetryVersions(libraryId: string, ids: string[]): Promise<Record<string, string>>;
  loadPersonalWorkspace(): Promise<WorkspaceSnapshot>;
  loadJoinedWorkspace(): Promise<Pick<WorkspaceSnapshot, 'joinedSetlists' | 'joinedProjects'>>;
  loadJoinedWorkspaceUpdate?(knownVersion: string | null): Promise<ConditionalSnapshot<JoinedWorkspace>>;
  listProjectManagerCandidates(projectId: string): Promise<ScopedManagerCandidate[]>;
  appointProjectManager(projectId: string, userId: string): Promise<void>;
  listSetlistManagerCandidates(setlistId: string): Promise<ScopedManagerCandidate[]>;
  appointSetlistManager(setlistId: string, userId: string): Promise<void>;
  revokeScopedManager(kind: 'project' | 'setlist', resourceId: string, userId: string): Promise<void>;
  getSharedManagerScope(kind: 'setlist' | 'project', id: string): Promise<'project' | 'setlist' | null>;
  teamOwnership?: typeof teamOwnership;
  scopedSetlists?: typeof scopedSetlistContent;
  getAdminResourceLibrary(kind: 'setlist' | 'project', id: string): Promise<string | null>;
  listLibraries(): Promise<CloudLibrarySummary[]>;
  setActiveLibrary(libraryId: string | null): void;
  getPersonalLibraryId(): Promise<string>;
  createTeam(name: string): Promise<CloudLibrarySummary>;
  getMyTeamManagementScope(libraryId: string, role: LibraryRole): Promise<TeamManagementScope | undefined>;
  getTeamManagement(libraryId: string): Promise<TeamManagementSnapshot>;
  createTeamInvite(libraryId: string, email: string, role: Exclude<LibraryRole, 'owner'>): Promise<TeamInvite>;
  getPendingTeamInvites(): Promise<PendingTeamInvite[]>;
  revokeTeamInvite(inviteId: string): Promise<void>;
  updateTeamMemberRole(libraryId: string, userId: string, role: Exclude<LibraryRole, 'owner'>): Promise<void>;
  removeTeamMember(libraryId: string, userId: string): Promise<void>;
  acceptTeamInvite(token: string): Promise<string>;
  acceptPendingTeamInvite(inviteId: string): Promise<string>;
  declinePendingTeamInvite(inviteId: string): Promise<void>;
  getSetlistEditorAssignments(setlistId: string): Promise<SetlistEditorAssignmentSnapshot>;
  setSetlistEditorAssignment(setlistId: string, userId: string, enabled: boolean): Promise<SetlistEditorAssignmentSnapshot>;
  inspectTeamSongImport(teamLibraryId: string, sourceSongIds: string[]): Promise<TeamSongImportInspection>;
  importPersonalSongsToTeam(teamLibraryId: string, items: TeamSongImportRequestItem[]): Promise<TeamSongImportResult>;
  archiveTeamSongs(libraryId: string, songIds: string[], archived: boolean): Promise<TeamSongArchiveResult>;
  deletePersonalTrashedSongs(libraryId: string, songIds: string[]): Promise<string[]>;
  deleteTeamSongs(libraryId: string, songIds: string[]): Promise<TeamSongDeleteResult>;
  subscribeToLibraryChanges(libraryId: string, onChange: (kind: LibraryChangeKind) => void): () => void;
  copySongToPersonal(song: StoredSong): Promise<StoredSong>;
  loadTeamSourceSong(song: StoredSong): Promise<StoredSong | null>;
  syncPersonalSongFromTeam(song: StoredSong): Promise<StoredSong>;
  savePersonalSong(song: StoredSong): Promise<void>;
  saveSong(song: StoredSong, options?: { createOnly?: boolean; beforeWrite?: () => void }): Promise<void>;
  setOriginalTempoIfUnset(songId: string, tempo: number, libraryId: string): Promise<{ before: StoredSong; after: StoredSong }>;
  saveSetlist(setlist: Setlist, previousSetlist?: Setlist, options?: SetlistSaveOptions): Promise<void>;
  saveProject(project: Project, beforeWrite?: () => void): Promise<void>;
  deleteSong(id: string, beforeWrite?: () => void): Promise<void>;
  deleteSetlist(id: string, beforeWrite?: () => void, revision?: number): Promise<void>;
  deleteProject(id: string, beforeWrite?: () => void): Promise<void>;
  trashWorkspaceResource(type: 'project' | 'setlist' | 'entry', id: string, expected: Record<string, unknown>): Promise<string>;
  trashWorkspaceResources(resources: Array<{ type: HistoryTrashResource['type']; id: string; expected: Record<string, unknown> }>): Promise<HistoryTrashResource[]>;
  applyWorkspaceHistory(entry: WorkspaceHistoryEntry, direction: 'undo' | 'redo', libraryId?: string): Promise<WorkspaceHistoryEntry>;
  importLocalWorkspace(localWorkspace: WorkspaceSnapshot): Promise<WorkspaceSnapshot>;
  createShareLink(resourceType: ShareResourceType, resourceId: string): Promise<string>;
  createSongBundleShare(songIds: string[]): Promise<string>;
  resolveShareLink(token: string): Promise<SharedResourcePayload>;
  inspectSharedSongImport(token: string): Promise<SharedSongImportInspection>;
  importSharedSongs(token: string, defaultResolution: SongImportResolution, perSongResolutions?: Record<string, SongImportResolution>): Promise<SharedSongImportResult>;
  joinSharedSetlist(token: string): Promise<string>;
  leaveSharedSetlist(setlistId: string): Promise<void>;
  getSetlistShareStatus(setlistId: string): Promise<SetlistShareStatus>;
  revokeSetlistSharing(setlistId: string): Promise<void>;
  joinSharedProject(token: string): Promise<string>;
  leaveSharedProject(projectId: string): Promise<void>;
  getProjectShareStatus(projectId: string): Promise<ProjectShareStatus>;
  revokeProjectSharing(projectId: string): Promise<void>;
  setSetlistMemberRole(setlistId: string, userId: string, role: SharedMemberRole): Promise<void>;
  setProjectMemberRole(projectId: string, userId: string, role: SharedMemberRole): Promise<void>;
  removeSharedMember(resourceType: ShareResourceType, resourceId: string, userId: string): Promise<void>;
  setProjectSetlistSongKey(setlistSongId: string, key: string | null, expectedKey?: string | null): Promise<void>;
  saveSharedSetlistSongSettings(setlistId: string, entryId: string, settings: SharedSetlistSongSettings, expectedTempo?: number | null): Promise<Song>;
  reorderProjectSetlist(setlistId: string, songIds: string[]): Promise<void>;
  saveCapoOverride(setlistSongId: string, capo: number | null): Promise<void>;
  getShareContacts(teamId?: string): Promise<ShareContact[]>;
  shareToContacts(resourceType: ShareContactResourceType, resourceId: string, userIds: string[]): Promise<number>;
  getNotifications(): Promise<AppNotification[]>;
  markNotificationsRead(ids: string[]): Promise<void>;
}

const mapSongRow = (row: SongRow): StoredSong => ({
  ...cloneValue(normalizeSongBars(row.content_json)),
  id: row.id,
  archivedAt: row.archived_at ? new Date(row.archived_at).getTime() : null,
  archivedBy: row.archived_by,
  createdBy: row.created_by,
  updatedBy: row.updated_by,
  createdAt: new Date(row.created_at).getTime(),
  updatedAt: new Date(row.updated_at).getTime()
});

const getLibrarySongs = async (libraryId: string): Promise<StoredSong[]> => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const { data, error } = await supabase
    .from('songs')
    .select(SONG_SELECT)
    .eq('library_id', libraryId)
    .limit(1000)
    .returns<SongRow[]>();

  if (error) {
    throw error;
  }

  return (data ?? []).map(mapSongRow);
};

type WritableLibraryTable = 'songs' | 'setlists' | 'projects';

const getWritableLibraryRow = async (table: WritableLibraryTable, id: string, libraryId: string) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const { data, error, status } = await supabase
    .from(table)
    .select(table === 'setlists' ? '*' : 'id, library_id, created_by')
    .eq('id', id)
    .maybeSingle<LibraryRowIdentity>();

  if (error) {
    throw withWorkspaceResponseStatus(error, status);
  }

  if (data && data.library_id !== libraryId) {
    throw new Error('This item belongs to another workspace. Import it as a copy before saving.');
  }

  return data;
};

const persistLibraryRow = async (
  table: WritableLibraryTable,
  payload: { id: string; library_id: string; created_by: string } & Record<string, unknown>,
  existingRow: LibraryRowIdentity | null
) => {
  if (!supabase) throw new Error('Supabase is not configured.');

  // An upsert checks INSERT RLS even for an existing row. Collaborators must
  // UPDATE existing items without proposing a new item in someone else's name.
  if (existingRow) {
    const { id, library_id, created_by: _creator, ...changes } = payload;
    const { data, error, status } = await supabase.from(table)
      .update(changes).eq('id', id).eq('library_id', library_id)
      .select('id').maybeSingle<{ id: string }>();
    if (error) throw withWorkspaceResponseStatus(error, status);
    if (!data) throw new Error('The item could not be saved. Its permissions may have changed, or it may have been removed.');
  } else {
    const { error, status } = await supabase.from(table).insert(payload);
    if (error) throw withWorkspaceResponseStatus(error, status);
  }
};

const mapSetlistRows = (
  rows: SetlistRow[],
  setlistSongs: SetlistSongRow[],
  songsById: Map<string, StoredSong>,
  personalCapoBySetlistSongId = new Map<string, number>(),
  assignedSetlistIds = new Set<string>()
) => (
  rows.map((row, index) => {
    const songs = reindexSetlistSongs(
      setlistSongs
        .filter((item) => item.setlist_id === row.id)
        .sort((a, b) => a.order_index - b.order_index)
        .map((item, orderIndex) => ({
          id: item.id,
          setlistId: row.id,
          songId: item.song_id,
          order: orderIndex,
          overrideKey: item.override_json?.overrideKey,
          personalCapoOverride: personalCapoBySetlistSongId.get(item.id),
          sourceArchivedAt: songsById.get(item.song_id)?.archivedAt ?? null,
          sectionOrder: Array.isArray(item.override_json?.sectionOrder) ? item.override_json.sectionOrder : [],
          songData: item.override_json?.songData ? normalizeSongBars(item.override_json.songData) : undefined,
          sourceBaseline: item.source_baseline
        }))
        .filter((item) => songsById.has(item.songId) || Boolean(item.songData))
    );

    const normalizedSetlist = normalizeStoredSetlist({
      id: row.id,
      aiRevision: row.ai_revision ?? undefined,
      name: row.name,
      displayMode: row.display_mode,
      archived: row.archived ?? false,
      projectId: row.project_id,
      createdBy: row.created_by,
      updatedBy: row.updated_by,
      createdAt: new Date(row.created_at).getTime(),
      updatedAt: new Date(row.updated_at).getTime(),
      songs
    }, songsById, index);

    return {
      ...normalizedSetlist,
      assignedToCurrentUser: assignedSetlistIds.has(row.id)
    };
  })
);

const mapProjectRows = (rows: ProjectRow[]): Project[] => (
  rows.map((row, index) => normalizeStoredProject({
    id: row.id,
    name: row.name,
    archived: row.archived ?? false,
    createdBy: row.created_by,
    updatedBy: row.updated_by,
    createdAt: new Date(row.created_at).getTime(),
    updatedAt: new Date(row.updated_at).getTime()
  }, index))
);

const VALID_SETLIST_DISPLAY_MODES = new Set<Setlist['displayMode']>([
  'nashville-number-system',
  'chord-fixed-key',
  'chord-movable-key'
]);

const normalizeSetlistDisplayMode = (value: unknown): Setlist['displayMode'] => (
  typeof value === 'string' && VALID_SETLIST_DISPLAY_MODES.has(value as Setlist['displayMode'])
    ? value as Setlist['displayMode']
    : 'chord-fixed-key'
);

const parseRemoteTimestamp = (value: unknown, fallback = Date.now()) => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = new Date(value).getTime();
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
};

const parseNullableRemoteTimestamp = (value: unknown): number | null => {
  if (value === null || typeof value === 'undefined' || value === '') return null;
  const parsed = parseRemoteTimestamp(value, Number.NaN);
  return Number.isFinite(parsed) ? parsed : null;
};

const normalizeJoinedSetlistRpcPayload = (payload: unknown): JoinedSetlist[] => {
  if (!Array.isArray(payload)) return [];

  return payload
    .map((row, index): JoinedSetlist | null => {
      const setlistRow = row as JoinedSetlistRpcRow;
      const id = typeof setlistRow.id === 'string' ? setlistRow.id : '';
      if (!id) return null;

      const rawSongs = Array.isArray(setlistRow.songs) ? setlistRow.songs as JoinedSetlistRpcSong[] : [];
      const songs = reindexSetlistSongs(rawSongs
        .map((song, songIndex): SetlistSong | null => {
          const setlistSongId = typeof song.id === 'string' ? song.id : '';
          const songId = typeof song.songId === 'string' ? song.songId : '';
          const rawSongData = song.songData && typeof song.songData === 'object'
            ? normalizeSongBars(cloneValue(song.songData as Song))
            : undefined;

          if (!setlistSongId || !songId || !rawSongData) {
            return null;
          }

          return {
            id: setlistSongId,
            setlistId: typeof song.setlistId === 'string' ? song.setlistId : id,
            songId,
            order: typeof song.order === 'number' && Number.isFinite(song.order) ? song.order : songIndex,
            overrideKey: typeof song.overrideKey === 'string' ? song.overrideKey as SetlistSong['overrideKey'] : undefined,
            sourceArchivedAt: parseNullableRemoteTimestamp(song.sourceArchivedAt),
            sectionOrder: Array.isArray(song.sectionOrder)
              ? song.sectionOrder.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
              : [],
            songData: rawSongData
          };
        })
        .filter((song): song is SetlistSong => Boolean(song)));

      return {
        id,
        name: typeof setlistRow.name === 'string' && setlistRow.name.trim() ? setlistRow.name : `Shared Setlist ${index + 1}`,
        directRole: setlistRow.directRole === 'manager' || setlistRow.directRole === 'viewer' ? setlistRow.directRole : undefined,
        role: setlistRow.role === 'manager' ? 'manager' : 'viewer',
        archived: setlistRow.archived === true,
        displayMode: normalizeSetlistDisplayMode(setlistRow.displayMode),
        createdAt: parseRemoteTimestamp(setlistRow.createdAt),
        updatedAt: parseRemoteTimestamp(setlistRow.updatedAt),
        songs,
        isJoined: true
      };
    })
    .filter((setlist): setlist is JoinedSetlist => Boolean(setlist));
};

const VALID_LIBRARY_ROLES = new Set<LibraryRole>(['owner', 'admin', 'editor', 'setlist_manager', 'viewer']);
const VALID_LIBRARY_KINDS = new Set(['personal', 'team']);

const normalizeLibrarySummary = (value: unknown): CloudLibrarySummary | null => {
  const row = value as Partial<CloudLibrarySummary> & Record<string, unknown>;
  if (!row || typeof row.id !== 'string' || typeof row.name !== 'string') return null;
  const kind = typeof row.kind === 'string' && VALID_LIBRARY_KINDS.has(row.kind) ? row.kind as CloudLibrarySummary['kind'] : 'personal';
  const role = typeof row.role === 'string' && VALID_LIBRARY_ROLES.has(row.role as LibraryRole) ? row.role as LibraryRole : 'viewer';
  return {
    id: row.id,
    name: row.name,
    kind,
    ownerUserId: typeof row.ownerUserId === 'string' ? row.ownerUserId : '',
    role,
    createdAt: typeof row.createdAt === 'string' ? row.createdAt : new Date().toISOString(),
    updatedAt: typeof row.updatedAt === 'string' ? row.updatedAt : new Date().toISOString()
  };
};

const normalizeLibrarySummaries = (payload: unknown): CloudLibrarySummary[] => {
  if (!Array.isArray(payload)) {
    return [];
  }

  const summaries = payload
    .map(normalizeLibrarySummary)
    .filter((item): item is CloudLibrarySummary => Boolean(item));
  const seenIds = new Set<string>();
  let hasPersonalLibrary = false;

  return summaries.filter((library) => {
    if (seenIds.has(library.id)) {
      return false;
    }
    seenIds.add(library.id);

    if (library.kind !== 'personal') {
      return true;
    }

    if (hasPersonalLibrary) {
      return false;
    }

    hasPersonalLibrary = true;
    return true;
  });
};

const normalizeTeamInvite = (value: unknown): TeamInvite | null => {
  const row = value as Partial<TeamInvite> & Record<string, unknown>;
  if (!row || typeof row.id !== 'string' || typeof row.email !== 'string') return null;
  const role = typeof row.role === 'string' && VALID_LIBRARY_ROLES.has(row.role as LibraryRole) && row.role !== 'owner'
    ? row.role as Exclude<LibraryRole, 'owner'>
    : 'viewer';
  return {
    id: row.id,
    email: row.email,
    role,
    token: typeof row.token === 'string' ? row.token : '',
    invitedBy: typeof row.invitedBy === 'string' ? row.invitedBy : '',
    invitedAt: typeof row.invitedAt === 'string' ? row.invitedAt : new Date().toISOString(),
    expiresAt: typeof row.expiresAt === 'string' ? row.expiresAt : null,
    acceptedAt: typeof row.acceptedAt === 'string' ? row.acceptedAt : null,
    revokedAt: typeof row.revokedAt === 'string' ? row.revokedAt : null,
    notificationSent: row.notificationSent === true
  };
};

const normalizeTeamManagementSnapshot = (payload: unknown): TeamManagementSnapshot => {
  const row = payload as Partial<TeamManagementSnapshot> & Record<string, unknown>;
  const rawMembers = Array.isArray(row?.members) ? row.members : [];
  const rawInvites = Array.isArray(row?.invites) ? row.invites : [];
  return {
    members: rawMembers.map((member) => {
      const item = member as Partial<TeamManagementSnapshot['members'][number]> & Record<string, unknown>;
      const role = typeof item.role === 'string' && VALID_LIBRARY_ROLES.has(item.role as LibraryRole) ? item.role as LibraryRole : 'viewer';
      return {
        userId: typeof item.userId === 'string' ? item.userId : '',
        email: typeof item.email === 'string' ? item.email : '',
        name: typeof item.name === 'string' ? item.name : '',
        picture: typeof item.picture === 'string' ? item.picture : undefined,
        role,
        joinedAt: typeof item.joinedAt === 'string' ? item.joinedAt : new Date().toISOString(),
        scope: normalizeTeamManagementScope(item.scope, role),
      };
    }).filter((member) => member.userId),
    invites: rawInvites.map(normalizeTeamInvite).filter((invite): invite is TeamInvite => Boolean(invite))
  };
};

const normalizePendingTeamInvite = (value: unknown): PendingTeamInvite | null => {
  const row = value as Partial<PendingTeamInvite> & Record<string, unknown>;
  const invite = normalizeTeamInvite(value);
  if (!invite || typeof row.libraryId !== 'string' || !row.libraryId) return null;
  return {
    ...invite,
    libraryId: row.libraryId,
    libraryName: typeof row.libraryName === 'string' ? row.libraryName : '',
    inviterName: typeof row.inviterName === 'string' ? row.inviterName : '',
    inviterEmail: typeof row.inviterEmail === 'string' ? row.inviterEmail : '',
    inviterPicture: typeof row.inviterPicture === 'string' ? row.inviterPicture : undefined
  };
};

const asRecord = (value: unknown): Record<string, unknown> => (
  value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {}
);

const readString = (value: unknown, fallback = '') => (
  typeof value === 'string' ? value : fallback
);

const readNullableString = (value: unknown) => (
  typeof value === 'string' ? value : null
);

const readNonNegativeInteger = (value: unknown, fallback = 0) => (
  typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : fallback
);

const normalizeSetlistEditorAssignmentSnapshot = (
  payload: unknown,
  setlistId: string
): SetlistEditorAssignmentSnapshot => {
  const row = asRecord(payload);
  const assignableMembers = Array.isArray(row.assignableMembers)
    ? row.assignableMembers.flatMap((value) => {
      const member = asRecord(value);
      const userId = readString(member.userId);
      if (!userId) return [];
      const role: SetlistAssignableMember['role'] | null = member.role === 'editor' || member.role === 'setlist_manager'
        ? member.role
        : null;
      if (!role) return [];
      return [{
        userId,
        email: readString(member.email),
        name: readString(member.name),
        picture: typeof member.picture === 'string' ? member.picture : undefined,
        role
      }];
    })
    : [];
  const assignments = Array.isArray(row.assignments)
    ? row.assignments.flatMap((value) => {
      const assignment = asRecord(value);
      const userId = readString(assignment.userId);
      if (!userId) return [];
      return [{
        userId,
        assignedBy: readString(assignment.assignedBy),
        assignedAt: readString(assignment.assignedAt)
      }];
    })
    : [];

  return {
    setlistId: readString(row.setlistId, setlistId),
    assignableMembers,
    assignments
  };
};

const TEAM_SONG_IMPORT_RESOLUTIONS = new Set<TeamSongImportResolution>([
  'create',
  'overwrite',
  'duplicate'
]);

const normalizeTeamSongImportResolution = (value: unknown): TeamSongImportResolution => (
  typeof value === 'string' && TEAM_SONG_IMPORT_RESOLUTIONS.has(value as TeamSongImportResolution)
    ? value as TeamSongImportResolution
    : 'create'
);

const normalizeTeamSongImportInspection = (payload: unknown): TeamSongImportInspection => {
  const row = asRecord(payload);
  const normalizeCandidate = (value: unknown): TeamSongImportCandidate | null => {
    const candidate = asRecord(value);
    const songId = readString(candidate.songId);
    if (!songId) return null;
    return {
      songId,
      title: readString(candidate.title),
      currentKey: typeof candidate.currentKey === 'string' ? candidate.currentKey : undefined,
      originalKey: typeof candidate.originalKey === 'string' ? candidate.originalKey : undefined,
      version: typeof candidate.version === 'string' ? candidate.version : undefined,
      lyricist: typeof candidate.lyricist === 'string' ? candidate.lyricist : undefined,
      composer: typeof candidate.composer === 'string' ? candidate.composer : undefined
    };
  };
  const songs = Array.isArray(row.songs)
    ? row.songs.flatMap((value) => {
      const item = asRecord(value);
      const sourceSongId = readString(item.sourceSongId);
      if (!sourceSongId) return [];
      const possibleMatches = Array.isArray(item.possibleMatches)
        ? item.possibleMatches.flatMap((matchValue) => {
          const candidate = normalizeCandidate(matchValue);
          return candidate ? [candidate] : [];
        })
        : [];
      const existingSong = normalizeCandidate(item.existingSong);
      return [{
        sourceSongId,
        title: readString(item.title),
        existingSongId: existingSong?.songId ?? readNullableString(item.existingSongId),
        existingTitle: existingSong?.title ?? readNullableString(item.existingTitle),
        existingSong,
        possibleMatches
      }];
    })
    : [];

  return { songs };
};

const normalizeTeamSongImportResult = (payload: unknown): TeamSongImportResult => {
  const row = asRecord(payload);
  const songs = Array.isArray(row.songs)
    ? row.songs.flatMap((value) => {
      const item = asRecord(value);
      const sourceSongId = readString(item.sourceSongId);
      const songId = readString(item.songId);
      if (!sourceSongId || !songId) return [];
      return [{
        sourceSongId,
        songId,
        title: readString(item.title),
        resolution: normalizeTeamSongImportResolution(item.resolution),
        isPrimary: item.isPrimary === true
      }];
    })
    : [];

  return {
    createdCount: readNonNegativeInteger(row.createdCount),
    overwrittenCount: readNonNegativeInteger(row.overwrittenCount),
    duplicateCount: readNonNegativeInteger(row.duplicateCount),
    songs
  };
};

const normalizeTeamSongArchiveResult = (payload: unknown, archived: boolean): TeamSongArchiveResult => {
  const row = asRecord(payload);
  const archivedCount = readNonNegativeInteger(row.archivedCount);
  return {
    archivedCount,
    changedCount: readNonNegativeInteger(row.changedCount, archivedCount),
    songIds: Array.isArray(row.songIds)
      ? row.songIds.filter((songId): songId is string => typeof songId === 'string')
      : [],
    archived: typeof row.archived === 'boolean' ? row.archived : archived
  };
};

const normalizeTeamSongDeleteResult = (payload: unknown): TeamSongDeleteResult => {
  const row = asRecord(payload);
  return {
    deletedCount: readNonNegativeInteger(row.deletedCount),
    songIds: Array.isArray(row.songIds)
      ? row.songIds.filter((songId): songId is string => typeof songId === 'string')
      : []
  };
};

export const createLocalRepository = (): WorkspaceRepository => ({
  async loadWorkspace() {
    return loadPersistentWorkspaceSnapshot();
  },
  async insertRecoveryRows() { throw new Error('Personal cloud library required.'); },
  async loadLibraryWorkspace() {
    return loadPersistentWorkspaceSnapshot();
  },
  async loadLibraryContent() {
    return loadPersistentWorkspaceSnapshot();
  },
  async loadLibraryCollections() {
    return loadPersistentWorkspaceSnapshot();
  },
  async loadLibrarySongs() {
    return (await loadPersistentWorkspaceSnapshot()).songs;
  },
  async loadLibrarySongVersions() {
    return (await loadPersistentWorkspaceSnapshot()).songs.map(({ id, updatedAt }) => ({ id, updatedAt: updatedAt ?? 0 }));
  },
  async getSetlistRetryVersions() { return {}; },
  async loadPersonalWorkspace() {
    return loadPersistentWorkspaceSnapshot();
  },
  async loadJoinedWorkspace() {
    return { joinedSetlists: [], joinedProjects: [] };
  },
  async listProjectManagerCandidates() { return []; },
  async appointProjectManager() { throw new Error('Cloud workspace required.'); },
  async listSetlistManagerCandidates() { return []; },
  async appointSetlistManager() { throw new Error('Cloud workspace required.'); },
  async revokeScopedManager() { throw new Error('Cloud workspace required.'); },
  async getSharedManagerScope() { return null; },
  async getAdminResourceLibrary() { return null; },
  async listLibraries() {
    return [];
  },
  setActiveLibrary() {
    // Local mode only has one browser-local workspace.
  },
  async getPersonalLibraryId() {
    throw new Error('Please sign in before using cloud libraries.');
  },
  async createTeam() {
    throw new Error('Please sign in before creating a team.');
  },
  async getMyTeamManagementScope() { return undefined; },
  async getTeamManagement() {
    throw new Error('Please sign in before managing a team.');
  },
  async createTeamInvite() {
    throw new Error('Please sign in before inviting team members.');
  },
  async getPendingTeamInvites() {
    return [];
  },
  async revokeTeamInvite() {
    throw new Error('Please sign in before managing team invites.');
  },
  async updateTeamMemberRole() {
    throw new Error('Please sign in before managing team members.');
  },
  async removeTeamMember() {
    throw new Error('Please sign in before managing team members.');
  },
  async acceptTeamInvite() {
    throw new Error('Please sign in before accepting a team invite.');
  },
  async acceptPendingTeamInvite() {
    throw new Error('Please sign in before accepting a team invite.');
  },
  async declinePendingTeamInvite() {
    throw new Error('Please sign in before declining a team invite.');
  },
  async getSetlistEditorAssignments(setlistId) {
    return { setlistId, assignableMembers: [], assignments: [] };
  },
  async setSetlistEditorAssignment(setlistId) {
    return { setlistId, assignableMembers: [], assignments: [] };
  },
  async inspectTeamSongImport() {
    return { songs: [] };
  },
  async importPersonalSongsToTeam() {
    return { createdCount: 0, overwrittenCount: 0, duplicateCount: 0, songs: [] };
  },
  async archiveTeamSongs(_libraryId, _songIds, archived) {
    return { archivedCount: 0, changedCount: 0, songIds: [], archived };
  },
  async deletePersonalTrashedSongs() { throw new Error('Local trash is managed on device.'); },
  async deleteTeamSongs() {
    return { deletedCount: 0, songIds: [] };
  },
  subscribeToLibraryChanges() {
    return () => undefined;
  },
  async copySongToPersonal(song) {
    return song;
  },
  async loadTeamSourceSong() {
    return null;
  },
  async syncPersonalSongFromTeam(song) {
    return song;
  },
  async savePersonalSong() {
    throw new Error('Local repository savePersonalSong is not used directly.');
  },
  async saveSong() {
    throw new Error('Local repository saveSong is not used directly.');
  },
  async setOriginalTempoIfUnset() {
    throw new Error('Local original tempo changes use the workspace directly.');
  },
  async saveProject() {
    throw new Error('Local repository saveProject is not used directly.');
  },
  async deleteProject() {
    throw new Error('Local repository deleteProject is not used directly.');
  },
  async trashWorkspaceResource() { throw new Error('Local history uses the local workspace.'); },
  async trashWorkspaceResources() { throw new Error('Local history uses the local workspace.'); },
  async applyWorkspaceHistory() { throw new Error('Local history uses the local workspace.'); },
  async saveSetlist() {
    throw new Error('Local repository saveSetlist is not used directly.');
  },
  async deleteSong() {
    throw new Error('Local repository deleteSong is not used directly.');
  },
  async deleteSetlist() {
    throw new Error('Local repository deleteSetlist is not used directly.');
  },
  async importLocalWorkspace(localWorkspace) {
    return localWorkspace;
  },
  async createShareLink() {
    throw new Error('Please sign in before creating a share link.');
  },
  async createSongBundleShare() {
    throw new Error('Please sign in before creating a song bundle share.');
  },
  async resolveShareLink(token) {
    return resolveEdgeShareLink(token);
  },
  async inspectSharedSongImport() {
    throw new Error('Please sign in before importing shared songs.');
  },
  async importSharedSongs() {
    throw new Error('Please sign in before importing shared songs.');
  },
  async joinSharedSetlist() {
    throw new Error('Please sign in to join a shared setlist.');
  },
  async leaveSharedSetlist() {
    throw new Error('Please sign in to leave a setlist.');
  },
  async getSetlistShareStatus() {
    throw new Error('Please sign in to view sharing status.');
  },
  async revokeSetlistSharing() {
    throw new Error('Please sign in to manage sharing.');
  },
  async joinSharedProject() {
    throw new Error('Please sign in to join a shared project.');
  },
  async leaveSharedProject() {
    throw new Error('Please sign in to leave a project.');
  },
  async getProjectShareStatus() {
    throw new Error('Please sign in to view sharing status.');
  },
  async revokeProjectSharing() {
    throw new Error('Please sign in to manage sharing.');
  },
  async setSetlistMemberRole() {
    throw new Error('Please sign in to manage setlist members.');
  },
  async setProjectMemberRole() {
    throw new Error('Please sign in to manage project members.');
  },
  async removeSharedMember() {
    throw new Error('Please sign in to manage project members.');
  },
  async setProjectSetlistSongKey() {
    throw new Error('Please sign in to edit a shared project.');
  },
  async saveSharedSetlistSongSettings() {
    throw new Error('Please sign in to edit a shared setlist.');
  },
  async reorderProjectSetlist() {
    throw new Error('Please sign in to edit a shared project.');
  },
  async saveCapoOverride() {
    throw new Error('Please sign in to save capo overrides.');
  },
  async getShareContacts() {
    return [];
  },
  async shareToContacts() {
    throw new Error('Please sign in to share.');
  },
  async getNotifications() {
    return [];
  },
  async markNotificationsRead() {
    // No notifications exist for anonymous users.
  }
});

const ensureProfileAndLibrary = async (userId: string, email: string, name: string, picture?: string) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const existingLibrary = await getExistingPersonalLibrary(userId);

  if (existingLibrary?.id) {
    const client = supabase;
    const refreshProfile = async () => {
      const { data, error } = await client.from('profiles')
        .select('email, display_name, avatar_url').eq('id', userId).maybeSingle();
      if (error) throw error;
      if (!data || data.email !== email || data.display_name !== name || data.avatar_url !== (picture ?? null)) {
        await upsertProfile(userId, email, name, picture);
      }
    };
    const restoreMembership = async () => {
      const role = await getLibraryMembershipRole(existingLibrary.id, userId);
      if (role !== 'owner') await ensureLibraryMembership(existingLibrary.id, userId);
    };
    const maintenanceResults = await Promise.allSettled([refreshProfile(), restoreMembership()]);
    maintenanceResults.forEach((result) => {
      if (result.status === 'rejected') {
        console.warn('Unable to refresh account metadata while opening an existing library.', result.reason);
      }
    });
    return existingLibrary;
  }

  await upsertProfile(userId, email, name, picture);

  const libraryId = await getNewPersonalLibraryId(userId);
  const now = new Date().toISOString();
  const libraryPayload = {
    id: libraryId,
    name: `${name || email}'s Library`,
    kind: 'personal',
    owner_user_id: userId,
    created_at: now,
    updated_at: now
  };

  const { error: insertLibraryError } = await supabase
    .from('libraries')
    .insert(libraryPayload);

  if (insertLibraryError) {
    if (insertLibraryError.code !== '23505') throw insertLibraryError;
    // Another tab may have created this account's personal library after our first lookup.
    const winner = await getExistingPersonalLibrary(userId);
    if (!winner?.id || winner.kind !== 'personal' || winner.owner_user_id !== userId) throw insertLibraryError;
    await ensureLibraryMembership(winner.id, userId);
    return winner;
  }

  await ensureLibraryMembership(libraryId, userId);

  return {
    id: libraryId,
    name: libraryPayload.name,
    kind: 'personal' as const,
    owner_user_id: userId
  };
};

const getLibraryWorkspace = async (
  libraryId: string,
  userId?: string,
  signal?: AbortSignal,
  knownSongs?: StoredSong[]
): Promise<WorkspaceSnapshot> => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const requestSignal = signal ?? new AbortController().signal;
  const [
    { data: songRows, error: songError },
    { data: setlistRows, error: setlistError },
    { data: projectRows, error: projectError }
  ] = await Promise.all([
    knownSongs ? Promise.resolve({ data: [] as SongRow[], error: null }) : supabase
      .from('songs')
      .select(SONG_SELECT)
      .eq('library_id', libraryId)
      .limit(1000)
      .abortSignal(requestSignal)
      .returns<SongRow[]>(),
    supabase
      .from('setlists')
      .select('*')
      .eq('library_id', libraryId)
      .limit(250)
      .abortSignal(requestSignal)
      .returns<SetlistRow[]>(),
    supabase
      .from('projects')
      .select('id, library_id, name, archived, created_by, updated_by, created_at, updated_at')
      .eq('library_id', libraryId)
      .limit(250)
      .abortSignal(requestSignal)
      .returns<ProjectRow[]>()
  ]);

  if (songError) {
    throw songError;
  }
  if (setlistError) {
    throw setlistError;
  }
  if (projectError) {
    throw projectError;
  }

  const setlistIds = (setlistRows ?? []).map((row) => row.id);
  const { data: setlistSongRows, error: setlistSongError } = setlistIds.length > 0
    ? await supabase
      .from('setlist_songs')
      .select('id, setlist_id, song_id, order_index, override_json, source_baseline')
      .in('setlist_id', setlistIds)
      .limit(1000)
      .abortSignal(requestSignal)
      .returns<SetlistSongRow[]>()
    : { data: [] as SetlistSongRow[], error: null };

  if (setlistSongError) {
    throw setlistSongError;
  }

  // A new source can arrive before its library notification. Always resolve it,
  // even if the setlist embeds a score: sync must not mistake a missing local
  // source for an imported song and try to re-create it with the viewer's role.
  if (knownSongs) {
    const knownIds = new Set(knownSongs.map((song) => song.id));
    if ((setlistSongRows ?? []).some((entry) => !knownIds.has(entry.song_id))) {
      return getLibraryWorkspace(libraryId, userId, requestSignal);
    }
  }

  const { data: assignmentRows, error: assignmentError } = userId && setlistIds.length > 0
    ? await supabase
      .from('setlist_editor_assignments')
      .select('setlist_id, user_id')
      .in('setlist_id', setlistIds)
      .eq('user_id', userId)
      .limit(1000)
      .abortSignal(requestSignal)
      .returns<CurrentUserSetlistAssignmentRow[]>()
    : { data: [] as CurrentUserSetlistAssignmentRow[], error: null };

  if (assignmentError) {
    throw assignmentError;
  }

  const setlistSongIds = (setlistSongRows ?? []).map((row) => row.id);
  const personalCapoRows = userId
    ? await getUserSetlistCapoOverrides(setlistSongIds, userId, requestSignal)
    : [];

  const personalCapoBySetlistSongId = new Map((personalCapoRows ?? []).map((row) => [row.setlist_song_id, row.capo] as const));
  const assignedSetlistIds = new Set((assignmentRows ?? []).map((row) => row.setlist_id));
  const songs = knownSongs ?? (songRows ?? []).map(mapSongRow);
  const songsById = new Map(songs.map((song) => [song.id, song] as const));
  const setlists = mapSetlistRows(
    setlistRows ?? [],
    setlistSongRows ?? [],
    songsById,
    personalCapoBySetlistSongId,
    assignedSetlistIds
  );
  const projects = mapProjectRows(projectRows ?? []);
  const lastSavedAt = Math.max(
    0,
    ...songs.map((song) => song.updatedAt),
    ...setlists.map((setlist) => setlist.updatedAt),
    ...projects.map((project) => project.updatedAt),
    ...(personalCapoRows ?? []).map((row) => row.updated_at ? new Date(row.updated_at).getTime() : 0)
  ) || null;

  return {
    songs,
    setlists,
    joinedSetlists: [],
    projects,
    joinedProjects: [],
    lastSavedAt
  };
};

const mapLibraryDeltaSnapshot = (cache: LibraryDeltaCache): WorkspaceSnapshot => {
  const songs = (cache.rows.songs as SongRow[]).map(mapSongRow);
  const setlists = mapSetlistRows(cache.rows.setlists as SetlistRow[], cache.rows.entries as SetlistSongRow[],
    new Map(songs.map(song => [song.id, song])),
    new Map(cache.rows.capos.map(row => [row.setlist_song_id, row.capo])),
    new Set(cache.rows.assignments.map(row => row.setlist_id)));
  const projects = mapProjectRows(cache.rows.projects as ProjectRow[]);
  return { songs, setlists, projects, joinedSetlists: [], joinedProjects: [],
    lastSavedAt: Math.max(0, ...songs.map(song => song.updatedAt), ...setlists.map(list => list.updatedAt),
      ...projects.map(project => project.updatedAt), ...cache.rows.capos.map(row => Date.parse(row.updated_at) || 0)) || null };
};

const normalizeJoinedProjects = (data: unknown): JoinedProject[] => {
  if (!Array.isArray(data)) return [];

  return (data as Array<Record<string, unknown>>)
    .map((row, index): JoinedProject | null => {
      const id = typeof row.id === 'string' ? row.id : '';
      if (!id) return null;
      const rawSetlists = Array.isArray(row.setlists)
        ? row.setlists as Array<Partial<Setlist> & Record<string, unknown>>
        : [];
      // Build an embedded songsById from each setlist's songs so the joined
      // setlists normalize cleanly without needing a separate songs fetch.
      const embeddedSongsById = new Map<string, StoredSong>();
      for (const sl of rawSetlists) {
        const songsArr = Array.isArray(sl.songs) ? sl.songs : [];
        for (const ss of songsArr as unknown as Array<Record<string, unknown>>) {
          const songId = typeof ss.songId === 'string' ? ss.songId : '';
          if (!songId || embeddedSongsById.has(songId)) continue;
          const songData = ss.songData && typeof ss.songData === 'object' ? ss.songData as Song : null;
          if (!songData) continue;
          embeddedSongsById.set(songId, {
            ...cloneValue(normalizeSongBars(songData)),
            id: songId,
            archivedAt: parseNullableRemoteTimestamp(ss.sourceArchivedAt),
            updatedAt: Date.now()
          });
        }
      }
      const setlists = rawSetlists.map((sl, slIndex) =>
        normalizeStoredSetlist({
          ...sl,
          createdAt: parseRemoteTimestamp(sl.createdAt),
          updatedAt: parseRemoteTimestamp(sl.updatedAt)
        }, embeddedSongsById, slIndex)
      );
      return {
        id,
        name: typeof row.name === 'string' && row.name.trim() ? row.name : `Shared Project ${index + 1}`,
        archived: Boolean(row.archived),
        directRole: row.directRole === 'manager' || row.directRole === 'viewer' ? row.directRole : undefined,
        role: row.role === 'manager' ? 'manager' : 'viewer',
        createdAt: parseRemoteTimestamp(row.createdAt),
        updatedAt: parseRemoteTimestamp(row.updatedAt),
        isJoined: true,
        setlists
      };
    })
    .filter((project): project is JoinedProject => Boolean(project));
};

const getJoinedProjects = async (throwOnError = false): Promise<JoinedProject[]> => {
  if (!supabase) return [];
  try {
    const { data, error } = await supabase.rpc('get_joined_projects');
    if (error) throw error;
    return normalizeJoinedProjects(data);
  } catch (error) {
    if (throwOnError) throw error;
    console.warn('Unable to load joined projects.', error);
    return [];
  }
};

interface JoinedSnapshotPayload {
  setlists: unknown[];
  projects: unknown[];
  personalCapos: { setlist_song_id: string; capo: number }[];
}

const isJoinedSnapshotPayload = (data: unknown): data is JoinedSnapshotPayload => {
  if (!data || typeof data !== 'object') return false;
  const value = data as JoinedSnapshotPayload;
  return Array.isArray(value.setlists) && Array.isArray(value.projects) && Array.isArray(value.personalCapos);
};

const applyJoinedPersonalCapos = (
  workspace: JoinedWorkspace,
  personalCapos: JoinedSnapshotPayload['personalCapos']
): JoinedWorkspace => {
  const capoById = new Map(personalCapos.map(row => [row.setlist_song_id, row.capo]));
  const withCapo = <T extends Setlist>(setlist: T): T => ({
    ...setlist, songs: setlist.songs.map(song => ({ ...song, personalCapoOverride: capoById.get(song.id) }))
  });
  return {
    joinedSetlists: workspace.joinedSetlists.map(withCapo),
    joinedProjects: workspace.joinedProjects?.map(project => ({
      ...project, setlists: project.setlists.map(withCapo)
    }))
  };
};

const normalizeJoinedSnapshot = (data: JoinedSnapshotPayload): JoinedWorkspace =>
  applyJoinedPersonalCapos({
    joinedSetlists: normalizeJoinedSetlistRpcPayload(data.setlists),
    joinedProjects: normalizeJoinedProjects(data.projects)
  }, data.personalCapos);

const getJoinedSetlists = async (userId: string): Promise<JoinedSetlist[]> => {
  if (!supabase) return [];

  try {
    const { data, error } = await supabase.rpc('get_joined_setlists');
    if (error) throw error;
    return normalizeJoinedSetlistRpcPayload(data);
  } catch (error) {
    console.warn('Unable to load joined setlists via RPC; falling back to direct reads.', error);
    try {
      return await getJoinedSetlistsUnsafe(userId);
    } catch (fallbackError) {
      console.error('Unable to load joined setlists.', fallbackError);
      throw fallbackError;
    }
  }
};

const getJoinedSetlistsUnsafe = async (userId: string): Promise<JoinedSetlist[]> => {
  if (!supabase) return [];

  const { data: memberships, error: membershipError } = await supabase
    .from('user_setlist_memberships')
    .select('*')
    .eq('user_id', userId);

  if (membershipError) throw membershipError;

  const roles = new Map<string, SharedMemberRole>((memberships ?? []).map(m => [
    m.setlist_id, m.role === 'manager' ? 'manager' : 'viewer'
  ]));
  const joinedSetlistIds = [...roles.keys()];
  if (joinedSetlistIds.length === 0) return [];

  const [
    { data: setlistRows, error: slError },
    { data: ssRows, error: ssError }
  ] = await Promise.all([
    supabase
      .from('setlists')
      .select('*')
      .in('id', joinedSetlistIds)
      .returns<SetlistRow[]>(),
    supabase
      .from('setlist_songs')
      .select('id, setlist_id, song_id, order_index, override_json, source_baseline')
      .in('setlist_id', joinedSetlistIds)
      .returns<SetlistSongRow[]>()
  ]);

  if (slError) throw slError;
  if (ssError) throw ssError;

  const songIds = [...new Set((ssRows ?? []).map((r) => r.song_id))];
  const { data: songRows, error: songError } = songIds.length > 0
    ? await supabase
      .from('songs')
      .select('id, title, content_json, archived_at, updated_at')
      .in('id', songIds)
    : { data: [] as { id: string; title: string; content_json: Song; archived_at: string | null; updated_at: string }[], error: null };

  if (songError) throw songError;

  const songItemIds = (ssRows ?? []).map((r) => r.id);
  const capoRows = await getUserSetlistCapoOverrides(songItemIds, userId);

  const capoByItemId = new Map((capoRows ?? []).map((r) => [r.setlist_song_id, r.capo]));
  const songRowById = new Map((songRows ?? []).map((r) => [r.id, r]));

  return (setlistRows ?? []).map((row): JoinedSetlist => {
    const songs = (ssRows ?? [])
      .filter((s) => s.setlist_id === row.id)
      .sort((a, b) => a.order_index - b.order_index)
      .map((s, i): SetlistSong => {
        const songRow = songRowById.get(s.song_id);
        const overrideSongData = s.override_json?.songData
          ? normalizeSongBars(cloneValue(s.override_json.songData))
          : undefined;
        const userCapo = capoByItemId.get(s.id);
        return {
          id: s.id,
          setlistId: row.id,
          songId: s.song_id,
          order: i,
          overrideKey: s.override_json?.overrideKey,
          personalCapoOverride: userCapo,
          sourceArchivedAt: songRow?.archived_at ? new Date(songRow.archived_at).getTime() : null,
          sectionOrder: Array.isArray(s.override_json?.sectionOrder) ? s.override_json.sectionOrder : [],
          songData: overrideSongData ?? (songRow ? normalizeSongBars(cloneValue(songRow.content_json)) : undefined),
          sourceBaseline: s.source_baseline
        };
      });

    return {
      id: row.id,
      name: row.name,
      displayMode: row.display_mode,
      createdBy: row.created_by,
      updatedBy: row.updated_by,
      createdAt: new Date(row.created_at).getTime(),
      updatedAt: new Date(row.updated_at).getTime(),
      songs,
      directRole: roles.get(row.id),
      role: roles.get(row.id),
      archived: row.archived === true,
      isJoined: true
    };
  });
};

// Stable signature used to decide whether to re-upload setlist_songs. Capo is
// per-user, so both local personal overrides and legacy shared capos are ignored.
const setlistSongsSignature = (songs: SetlistSong[]) => JSON.stringify(
  reindexSetlistSongs(songs).map(({ capo: _sharedCapo, personalCapoOverride: _personalCapo, sourceBaseline: _baseline, ...rest }) => rest)
);

// Compare score JSON independently of key order, excluding only its saved edit date.
const entryScoreSignature = (score: Song) => JSON.stringify(normalizeSongBars(score), (_key, value) => (
  _key === 'lastEditedAt' ? undefined :
  value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)))
    : value
));

const prepareEntryTrashExpected = async (libraryId: string, id: string, expected: Record<string, unknown>) => {
  if (!supabase) throw new Error('Supabase is not configured.');
  const guarded = { ...expected, overrideKey: expected.overrideKey ?? null, sectionOrder: expected.sectionOrder ?? null, songData: expected.songData ?? null };
  if (!expected.songData) return guarded;

  // Loading a legacy score fills defaults such as doubleBar:false. Verify that
  // the displayed score still matches, then let the RPC guard the exact raw JSON.
  // A change after this read is still rejected atomically by the server.
  const { data: row, error, status } = await supabase.from('setlist_songs')
    .select('song_id, setlist_id, override_json, setlists!inner(library_id)')
    .eq('id', id).eq('setlists.library_id', libraryId).maybeSingle();
  if (error) throw withWorkspaceResponseStatus(error, status);
  const score = row?.override_json?.songData;
  if (!row || (expected.songId !== undefined && row.song_id !== expected.songId)
    || (expected.setlistId !== undefined && row.setlist_id !== expected.setlistId)
    || !score || entryScoreSignature(score) !== entryScoreSignature(expected.songData as Song)) {
    throw new Error('History conflict: entry content changed');
  }
  return { ...guarded, songData: score };
};

const readSetlistEntryIds = async (setlistId: string): Promise<string[]> => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  const { data, error, status } = await supabase.from('setlist_songs')
    .select('id').eq('setlist_id', setlistId).returns<Array<{ id: string }>>();
  if (error) throw withWorkspaceResponseStatus(error, status);
  return (data ?? []).map(entry => entry.id);
};

const setlistEntryChanges = (setlist: Setlist, previousSetlist?: Setlist, options?: SetlistSaveOptions) => {
  const normalized = reindexSetlistSongs(setlist.songs);
  const rows = normalized.map((song, index) => ({
    id: song.id,
    setlist_id: setlist.id,
    song_id: song.songId,
    order_index: index,
    override_json: {
      ...(song.copySourceId ? { sourceSetlistSongId: song.copySourceId } : {}),
      ...(options?.teamRole ? { expectedTeamRole: options.teamRole } : {}),
      ...(options?.sourceEditBases?.[song.id] ? { sourceEditBase: options.sourceEditBases[song.id] } : {}),
      overrideKey: song.overrideKey,
      sectionOrder: song.sectionOrder,
      songData: song.songData
    }
  }));

  const comparable = (song: SetlistSong, index: number) => stableJson({
    song_id: song.songId, order_index: index, override_json: {
      overrideKey: song.overrideKey, sectionOrder: song.sectionOrder, songData: song.songData
    }
  });
  const previousRows = new Map(reindexSetlistSongs(previousSetlist?.songs ?? [])
    .map((song, index) => [song.id, comparable(song, index)]));
  const changedRows = rows.filter((row, index) => previousRows.get(row.id) !== comparable(normalized[index], index));
  return { rows, changedRows };
};

const persistSetlistSongs = async (setlist: Setlist, previousSetlist?: Setlist, options?: SetlistSaveOptions) => {
  if (!supabase) throw new Error('Supabase is not configured.');
  // Keep existing row IDs to preserve viewers' personal Capo settings.
  const previousIds = previousSetlist?.songs.map(entry => entry.id) ?? await readSetlistEntryIds(setlist.id);
  const { rows, changedRows } = setlistEntryChanges(setlist, previousSetlist, options);
  if (changedRows.length > 0) {
    options?.beforeWrite?.();
    const { error, status } = await supabase.from('setlist_songs').upsert(changedRows, { onConflict: 'id' });
    if (error) throw withWorkspaceResponseStatus(error, status);
  }

  const retainedIds = new Set(rows.map((row) => row.id));
  const removedIds = previousIds.filter((id) => !retainedIds.has(id));
  if (removedIds.length > 0) {
    if (options?.teamRole) {
      options.beforeWrite?.();
      const { error, status } = await supabase.rpc('delete_setlist_entries_checked', {
        p_setlist_id: setlist.id, p_entry_ids: removedIds, p_expected_role: options.teamRole
      });
      if (!error) return;
      if (error.code !== 'PGRST202' && error.code !== '42883') throw withWorkspaceResponseStatus(error, status);
      // An older NAS has only the original trigger preflight. Preserve that
      // behavior until its migration is deployed, including removal-only saves.
      if (rows.length) {
        options.beforeWrite?.();
        const { error: guardError, status: guardStatus } = await supabase.from('setlist_songs').upsert(rows, { onConflict: 'id' });
        if (guardError) throw withWorkspaceResponseStatus(guardError, guardStatus);
      }
    }
    options?.beforeWrite?.();
    const { error, status } = await supabase.from('setlist_songs')
      .delete().eq('setlist_id', setlist.id).in('id', removedIds);
    if (error) throw withWorkspaceResponseStatus(error, status);
  }
};

export const createCloudRepository = (params: {
  userId: string;
  email: string;
  name: string;
  picture?: string;
}): WorkspaceRepository => {
  let cachedLibraryId: string | null = null;
  let activeLibraryId: string | null = null;

  let knownTeamIds = new Set<string>();
  let openingPersonalLibrary: Promise<string> | undefined;
  const ensurePersonalLibraryId = async () => {
    if (cachedLibraryId) return cachedLibraryId;
    openingPersonalLibrary ??= ensureProfileAndLibrary(params.userId, params.email, params.name, params.picture)
      .then(library => {
        cachedLibraryId = library.id;
        return library.id;
      })
      .finally(() => { openingPersonalLibrary = undefined; });
    return openingPersonalLibrary;
  };

  const ensureLibraryId = async () => activeLibraryId ?? await ensurePersonalLibraryId();

  const ensurePersonalImportLibraryId = async () => {
    if (!supabase) {
      throw new Error('Supabase is not configured.');
    }

    const selectedLibraryId = activeLibraryId;
    if (selectedLibraryId) {
      const { data: selectedLibrary, error } = await supabase
        .from('libraries')
        .select('id, kind')
        .eq('id', selectedLibraryId)
        .maybeSingle<Pick<LibraryRow, 'id' | 'kind'>>();

      if (error) {
        throw error;
      }

      if (!selectedLibrary || selectedLibrary.kind !== 'personal') {
        throw new Error('Local workspace imports are only allowed in your personal library. Switch to your personal library before importing.');
      }
    }

    const personalLibraryId = await ensurePersonalLibraryId();
    if (selectedLibraryId && selectedLibraryId !== personalLibraryId) {
      throw new Error('Local workspace imports are only allowed in your personal library. Switch to your personal library before importing.');
    }

    return personalLibraryId;
  };

  const saveSongToLibrary = async (
    song: StoredSong,
    libraryId: string,
    clientLegacyId?: string,
    createOnly = false,
    beforeWrite?: () => void
  ) => {
    if (!supabase) {
      throw new Error('Supabase is not configured.');
    }

    // Bundled symbol fixtures stay on-device even when a caller bypasses the
    // normal workspace diff and asks the repository to save one directly.
    if (isLocalOnlySymbolTestSong(song)) {
      return;
    }

    const existingSong = await getWritableLibraryRow('songs', song.id, libraryId);
    if (createOnly && existingSong) throw new Error('This new song already exists. Reload the library to check it.');
    const createdBy = existingSong?.created_by ?? params.userId;
    const now = new Date(song.updatedAt || Date.now()).toISOString();
    const contentJson = {
      ...normalizeSongBars(cloneValue(song)),
      createdBy,
      updatedBy: params.userId
    };
    const payload = {
      id: song.id,
      library_id: libraryId,
      title: song.title,
      content_json: contentJson,
      ...(clientLegacyId ? { client_legacy_id: clientLegacyId } : {}),
      created_by: createdBy,
      updated_by: params.userId,
      updated_at: now
    };

    beforeWrite?.();
    await persistLibraryRow('songs', payload, existingSong);
  };

  const saveSetlistToLibrary = async (
    setlist: Setlist,
    libraryId: string,
    previousSetlist?: Setlist,
    options?: SetlistSaveOptions
  ) => {
    if (!supabase) {
      throw new Error('Supabase is not configured.');
    }

    // A loaded revision (including zero) identifies the guarded save path.
    // The RPC locks the parent and checks its library, role and revision.
    const guardedBaseline = previousSetlist?.id === setlist.id && previousSetlist.aiRevision !== undefined
      ? previousSetlist : undefined;
    const retrying = options?.retryVersion !== undefined;
    if (retrying && (previousSetlist?.id !== setlist.id || !options.teamRole || !options.retryVersion)) {
      throw Object.assign(new Error('Missing setlist retry baseline.'), { code: '40001' });
    }
    const existingSetlist = guardedBaseline || retrying ? null : await getWritableLibraryRow('setlists', setlist.id, libraryId);
    const updatedAtIso = new Date(setlist.updatedAt || Date.now()).toISOString();
    const payload = {
      id: setlist.id,
      library_id: libraryId,
      name: setlist.name,
      display_mode: setlist.displayMode,
      archived: setlist.archived ?? false,
      project_id: setlist.projectId ?? null,
      created_by: existingSetlist?.created_by ?? guardedBaseline?.createdBy ?? params.userId,
      updated_by: params.userId,
      updated_at: updatedAtIso
    };

    // Skip rewriting setlist_songs when the songs
    // haven't actually changed — this turns pure metadata edits (rename,
    // archive, move-to-project) into a single round-trip instead of three.
    const songsUnchanged = previousSetlist
      && setlistSongsSignature(setlist.songs) === setlistSongsSignature(previousSetlist.songs);

    if (previousSetlist || existingSetlist) {
      const { rows, changedRows } = setlistEntryChanges(setlist, previousSetlist, options);
      const retained = new Set(rows.map(row => row.id));
      const previousIds = previousSetlist?.songs.map(entry => entry.id) ?? await readSetlistEntryIds(setlist.id);
      const args = {
        p_library_id: libraryId,
        p_id: setlist.id,
        p_revision: setlist.aiRevision ?? previousSetlist?.aiRevision ?? 0,
        p_header: payload,
        p_changes: changedRows,
        p_removed: previousIds.filter(id => !retained.has(id)),
        p_team_role: options?.teamRole ?? null
      };
      options?.beforeWrite?.();
      const result = retrying
        ? await supabase.rpc('retry_setlist_save_checked', { ...args, p_expected_version: options.retryVersion })
        : await supabase.rpc('save_setlist_checked', args);
      const { data, error } = result;
      if (!error) {
        if (data === true) return;
        throw new Error('The setlist save was not confirmed.');
      }
      if (isRevisionConflictCode(error.code) && error.message?.includes('新的 AI 編排')) {
        throw withWorkspaceResponseStatus({ ...error, message: '雲端歌單已有新的編排，請重新載入後再套用草稿。' }, result.status);
      }
      if (retrying || existingSetlist?.ai_revision !== undefined || setlist.aiRevision !== undefined || previousSetlist?.aiRevision !== undefined
        || (error.code !== 'PGRST202' && error.code !== '42883')) throw withWorkspaceResponseStatus(error, result.status);
    }

    options?.beforeWrite?.();
    await persistLibraryRow('setlists', payload, existingSetlist);

    if (!songsUnchanged) {
      await persistSetlistSongs(setlist, previousSetlist, options);
    }
  };

  const saveProjectToLibrary = async (project: Project, libraryId: string, beforeWrite?: () => void) => {
    if (!supabase) {
      throw new Error('Supabase is not configured.');
    }

    const existingProject = await getWritableLibraryRow('projects', project.id, libraryId);
    const updatedAtIso = new Date(project.updatedAt || Date.now()).toISOString();
    const payload = {
      id: project.id,
      library_id: libraryId,
      name: project.name,
      archived: project.archived ?? false,
      created_by: existingProject?.created_by ?? params.userId,
      updated_by: params.userId,
      updated_at: updatedAtIso
    };

    beforeWrite?.();
    await persistLibraryRow('projects', payload, existingProject);
  };

  const loadJoinedWorkspace = async (strict = true): Promise<JoinedWorkspace> => {
    // Background reads must not reload or persist the user's own workspace.
    // A failed project read must not look like revoked membership.
    const [joinedSetlists, joinedProjects] = await Promise.all([
      getJoinedSetlists(params.userId),
      getJoinedProjects(strict)
    ]);
    const songIds = [...new Set([
      ...joinedSetlists.flatMap((setlist) => setlist.songs.map((song) => song.id)),
      ...joinedProjects.flatMap((project) => project.setlists.flatMap((setlist) => setlist.songs.map((song) => song.id)))
    ])];
    if (!supabase || songIds.length === 0) return { joinedSetlists, joinedProjects };
    try {
      return applyJoinedPersonalCapos({ joinedSetlists, joinedProjects }, await getUserSetlistCapoOverrides(songIds, params.userId));
    } catch (error) {
      // The initial workspace can remain readable before personal preferences
      // arrive. A background refresh still reports any failure to its caller.
      if (strict) throw error;
      return { joinedSetlists, joinedProjects };
    }
  };
  // Transport cache is separate from accepted React state. A response ignored
  // during editing remains available for the next poll, even if the server then
  // answers "unchanged". It never becomes a write baseline until the hook accepts it.
  const librarySnapshots = new Map<string, { cache: LibraryDeltaCache; workspace: WorkspaceSnapshot }>();
  let deltaAvailable = true;
  let libraryReads: Promise<unknown> = Promise.resolve();
  const loadLibraryDelta = (libraryId: string, signal?: AbortSignal) => {
    const read = libraryReads.then(async () => {
      signal?.throwIfAborted();
      if (!deltaAvailable) return null;
      if (!supabase) throw new Error('Supabase is not configured.');
      const previous = librarySnapshots.get(libraryId);
      const request = supabase.rpc('get_library_workspace_delta', {
        p_library_id: libraryId, p_known_versions: previous?.cache.versions ?? null
      });
      const { data, error } = await (signal ? request.abortSignal(signal) : request);
      signal?.throwIfAborted();
      if (error) {
        if (error.code === 'PGRST202' || error.code === '42883') { deltaAvailable = false; return null; }
        throw error;
      }
      const cache = applyLibraryDelta(previous?.cache, data, `${params.userId}:${libraryId}`);
      if (previous?.cache === cache) return previous.workspace;
      const workspace = mapLibraryDeltaSnapshot(cache);
      librarySnapshots.delete(libraryId);
      librarySnapshots.set(libraryId, { cache, workspace });
      if (librarySnapshots.size > 3) librarySnapshots.delete(librarySnapshots.keys().next().value!);
      return workspace;
    });
    libraryReads = read.then(() => undefined, () => undefined);
    return read;
  };
  let conditionalJoinedAvailable = true;

  return {
    checkConnection(signal) { return checkSupabaseConnection(signal); },
    loadLibraryDelta,
    teamOwnership,
    scopedSetlists: scopedSetlistContent,
    getAdminResourceLibrary,
    async getSharedManagerScope(kind, id) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { data, error } = await supabase.rpc('get_shared_manager_scope', { p_resource_type: kind, p_resource_id: id });
      if (error) throw error;
      return data === 'project' || data === 'setlist' ? data : null;
    },
    async listProjectManagerCandidates(projectId) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { data, error } = await supabase.rpc('list_project_manager_candidates', { p_project_id: projectId });
      if (error) throw error;
      return (data ?? []) as ScopedManagerCandidate[];
    },
    async appointProjectManager(projectId, userId) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { error } = await supabase.rpc('appoint_project_manager', { p_project_id: projectId, p_user_id: userId });
      if (error) throw error;
    },
    async listSetlistManagerCandidates(setlistId) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const {data, error} = await supabase.rpc('list_setlist_manager_candidates', {p_setlist_id: setlistId});
      if (error) throw error;
      return (data ?? []) as ScopedManagerCandidate[];
    },
    async appointSetlistManager(setlistId, userId) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const {error} = await supabase.rpc('appoint_setlist_manager', {p_setlist_id: setlistId, p_user_id: userId});
      if (error) throw error;
    },
    async revokeScopedManager(kind, resourceId, userId) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const {error} = await supabase.rpc('revoke_scoped_manager', {p_resource_type: kind, p_resource_id: resourceId, p_user_id: userId});
      if (error) throw error;
    },
    loadJoinedWorkspace,
    async loadJoinedWorkspaceUpdate(knownVersion) {
      if (!supabase) throw new Error('Supabase is not configured.');
      if (!conditionalJoinedAvailable) return { version: null, payload: await loadJoinedWorkspace() };
      const { data, error } = await supabase.rpc('get_joined_workspace_snapshot', { p_known_version: knownVersion });
      if (error) {
        // Only a missing RPC permits legacy fallback; a failed read must never
        // look like membership revocation or an unchanged snapshot.
        if (error.code === 'PGRST202' || error.code === '42883') {
          conditionalJoinedAvailable = false;
          return { version: null, payload: await loadJoinedWorkspace() };
        }
        throw error;
      }
      const update = parseConditionalSnapshot(data, knownVersion, isJoinedSnapshotPayload);
      return { version: update.version, payload: update.payload ? normalizeJoinedSnapshot(update.payload) : null };
    },
    async loadWorkspace() {
      const libraryId = await ensureLibraryId();
      const [workspace, joined] = await Promise.all([
        retryTransientFetch(() => getLibraryWorkspace(libraryId, params.userId)),
        loadJoinedWorkspace(false)
      ]);
      if (libraryId === cachedLibraryId || !activeLibraryId) {
        await persistPersistentWorkspaceSnapshot(workspace.songs, workspace.setlists, workspace.projects);
      }
      return { ...workspace, ...joined };
    },

    async loadLibraryWorkspace(libraryId) {
      // Loading is intentionally side-effect free. A real workspace switch
      // calls setActiveLibrary only after this complete snapshot succeeds;
      // background Realtime/access reads must never redirect later writes.
      const workspace = await retryTransientFetch(() => getLibraryWorkspace(libraryId, params.userId));
      const isPersonal = !knownTeamIds.has(libraryId) && libraryId === await ensurePersonalLibraryId();
      return isPersonal
        ? { ...workspace, ...await loadJoinedWorkspace(false) }
        : workspace;
    },

    async loadLibraryContent(libraryId, signal) {
      // Read the active library without joined collections, cache writes, or
      // changing the target library used by subsequent saves.
      return getLibraryWorkspace(libraryId, params.userId, signal);
    },

    async loadLibraryCollections(libraryId, knownSongs, signal) {
      // Frequent team updates need setlist score copies, not the entire song
      // catalogue. Keep the supplied songs intact until the next full refresh.
      return getLibraryWorkspace(libraryId, params.userId, signal, knownSongs);
    },

    async loadLibrarySongs(libraryId) {
      return getLibrarySongs(libraryId);
    },

    async getSetlistRetryVersions(libraryId, ids) {
      if (!supabase) throw new Error('Supabase is not configured.');
      if (!ids.length) return {};
      const result = await supabase.rpc('get_setlist_retry_versions', { p_library_id: libraryId, p_ids: ids });
      if (result.error) throw withWorkspaceResponseStatus(result.error, result.status);
      const rows = result.data as { id: string; version: string }[] | null;
      if (!Array.isArray(rows) || rows.some(row => !row || typeof row.id !== 'string' || !/^[0-9a-f]{32}$/.test(row.version))) {
        throw new Error('The cloud setlist version could not be verified.');
      }
      return Object.fromEntries(rows.map(row => [row.id, row.version]));
    },
    async loadLibrarySongVersions(libraryId, signal) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const query = supabase.from('songs').select('id, updated_at').eq('library_id', libraryId).limit(1000);
      const { data, error } = await (signal ? query.abortSignal(signal) : query)
        .returns<{ id: string; updated_at: string }[]>();
      if (error) throw error;
      return (data ?? []).map((row) => ({ id: row.id, updatedAt: new Date(row.updated_at).getTime() }));
    },

    async loadPersonalWorkspace() {
      const personalLibraryId = await ensurePersonalLibraryId();
      const workspace = await getLibraryWorkspace(personalLibraryId, params.userId);
      return { ...workspace, joinedSetlists: [], joinedProjects: [] };
    },

    async listLibraries() {
      if (!supabase) throw new Error('Supabase is not configured.');
      let provisioningFailure: unknown;
      try {
        await ensurePersonalLibraryId();
      } catch (error) {
        if (!isTemporaryWorkspaceFailure(error)) throw error;
        provisioningFailure = error;
      }
      const { data, error } = await supabase.rpc('get_user_libraries');
      if (error) throw error;
      const libraries = normalizeLibrarySummaries(data);
      knownTeamIds = new Set(libraries.filter(library => library.kind === 'team').map(library => library.id));
      if (provisioningFailure && !libraries.length) throw provisioningFailure;
      return libraries;
    },

    setActiveLibrary(libraryId) {
      activeLibraryId = libraryId;
    },

    async getPersonalLibraryId() {
      return ensurePersonalLibraryId();
    },

    async createTeam(name) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { data, error } = await supabase.rpc('create_team', { p_name: name });
      if (error) throw error;
      const library = normalizeLibrarySummary(data);
      if (!library) throw new Error('Unable to create team.');
      return library;
    },

    async getMyTeamManagementScope(libraryId, role) {
      const { data, error } = await supabase.rpc('get_my_team_management_scope', { p_library_id: libraryId });
      if (error) throw error;
      return normalizeTeamManagementScope(data, role);
    },

    async getTeamManagement(libraryId) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { data, error } = await supabase.rpc('get_team_management', { p_library_id: libraryId });
      if (error) throw error;
      return normalizeTeamManagementSnapshot(data);
    },

    async createTeamInvite(libraryId, email, role) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { data, error } = await supabase.rpc('create_team_invite', {
        p_library_id: libraryId,
        p_email: email,
        p_role: role
      });
      if (error) throw error;
      const invite = normalizeTeamInvite(data);
      if (!invite) throw new Error('Unable to create invite.');
      return invite;
    },

    async getPendingTeamInvites() {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { data, error } = await supabase.rpc('get_my_team_invites');
      if (error) throw error;
      return (Array.isArray(data) ? data : [])
        .map(normalizePendingTeamInvite)
        .filter((invite): invite is PendingTeamInvite => Boolean(invite));
    },

    async revokeTeamInvite(inviteId) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { error } = await supabase.rpc('revoke_team_invite', { p_invite_id: inviteId });
      if (error) throw error;
    },

    async updateTeamMemberRole(libraryId, userId, role) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { error } = await supabase.rpc('update_team_member_role', {
        p_library_id: libraryId,
        p_user_id: userId,
        p_role: role
      });
      if (error) throw error;
    },

    async removeTeamMember(libraryId, userId) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { error } = await supabase.rpc('remove_team_member', {
        p_library_id: libraryId,
        p_user_id: userId
      });
      if (error) throw error;
    },

    async acceptTeamInvite(token) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { data, error } = await supabase.rpc('accept_team_invite', { p_token: token });
      if (error) throw error;
      return data as string;
    },

    async acceptPendingTeamInvite(inviteId) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { data, error } = await supabase.rpc('accept_my_team_invite', { p_invite_id: inviteId });
      if (error) throw error;
      return data as string;
    },

    async declinePendingTeamInvite(inviteId) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { error } = await supabase.rpc('decline_my_team_invite', { p_invite_id: inviteId });
      if (error) throw error;
    },

    async getSetlistEditorAssignments(setlistId) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { data, error } = await supabase.rpc('get_setlist_editor_assignments', {
        p_setlist_id: setlistId
      });
      if (error) throw error;
      return normalizeSetlistEditorAssignmentSnapshot(data, setlistId);
    },

    async setSetlistEditorAssignment(setlistId, userId, enabled) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { data, error } = await supabase.rpc('set_setlist_editor_assignment', {
        p_setlist_id: setlistId,
        p_user_id: userId,
        p_assigned: enabled
      });
      if (error) throw error;
      return normalizeSetlistEditorAssignmentSnapshot(data, setlistId);
    },

    async inspectTeamSongImport(teamLibraryId, sourceSongIds) {
      if (!supabase) throw new Error('Supabase is not configured.');
      if (sourceSongIds.length === 0) return { songs: [] };
      const { data, error } = await supabase.rpc('inspect_team_song_import', {
        p_team_library_id: teamLibraryId,
        p_source_song_ids: sourceSongIds
      });
      if (error) throw error;
      return normalizeTeamSongImportInspection(data);
    },

    async importPersonalSongsToTeam(teamLibraryId, items) {
      if (!supabase) throw new Error('Supabase is not configured.');
      if (items.length === 0) {
        return { createdCount: 0, overwrittenCount: 0, duplicateCount: 0, songs: [] };
      }
      const { data, error } = await supabase.rpc('import_personal_songs_to_team', {
        p_team_library_id: teamLibraryId,
        p_items: items.map((item) => ({
          sourceSongId: item.sourceSongId,
          resolution: item.resolution,
          ...(item.targetSongId ? { targetSongId: item.targetSongId } : {})
        }))
      });
      if (error) throw error;
      return normalizeTeamSongImportResult(data);
    },

    async archiveTeamSongs(libraryId, songIds, archived) {
      if (!supabase) throw new Error('Supabase is not configured.');
      if (songIds.length === 0) {
        return { archivedCount: 0, changedCount: 0, songIds: [], archived };
      }
      const { data, error } = await supabase.rpc('archive_team_songs', {
        p_team_library_id: libraryId,
        p_song_ids: songIds,
        p_archived: archived
      });
      if (error) throw error;
      return normalizeTeamSongArchiveResult(data, archived);
    },

    async deletePersonalTrashedSongs(libraryId, songIds) {
      if (!supabase || libraryId !== await ensurePersonalLibraryId()) throw new Error('Personal library required.');
      const { data, error } = await supabase.from('songs').delete().eq('library_id', libraryId)
        .in('id', songIds).not('archived_at', 'is', null).select('id');
      if (error) throw error;
      return (data ?? []).map(row => row.id);
    },

    async deleteTeamSongs(libraryId, songIds) {
      if (!supabase) throw new Error('Supabase is not configured.');
      if (songIds.length === 0) return { deletedCount: 0, songIds: [] };
      const { data, error } = await supabase.rpc('delete_team_songs', {
        p_team_library_id: libraryId,
        p_song_ids: songIds
      });
      if (error) throw error;
      return normalizeTeamSongDeleteResult(data);
    },

    subscribeToLibraryChanges(libraryId, onChange) {
      const client = supabase;
      if (!client) return () => undefined;

      const belongsToLibrary = (record: unknown) => asRecord(record).library_id === libraryId;
      let subscribed = true;
      const channel = client
        .channel(`library-changes:${libraryId}:${crypto.randomUUID()}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'songs', filter: `library_id=eq.${libraryId}` },
          () => {
            // Do not suppress same-account events: another tab or device may
            // legitimately update the team library with this same user id.
            if (subscribed) onChange('songs');
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'setlist_editor_assignments', filter: `user_id=eq.${params.userId}` },
          (payload) => {
            if (subscribed && (belongsToLibrary(payload.new) || belongsToLibrary(payload.old))) {
              onChange('assignments');
            }
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'library_members', filter: `user_id=eq.${params.userId}` },
          (payload) => {
            if (subscribed && (belongsToLibrary(payload.new) || belongsToLibrary(payload.old))) {
              onChange('membership');
            }
          }
        )
        .subscribe();

      // Older self-hosted installations may not publish collection tables yet.
      // Keep these bindings separate so their absence cannot break song or
      // membership events. The collection polling path remains authoritative.
      const collectionChannel = client
        .channel(`library-collections:${libraryId}:${crypto.randomUUID()}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'setlists', filter: `library_id=eq.${libraryId}` },
          () => { if (subscribed) onChange('setlists'); }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'projects', filter: `library_id=eq.${libraryId}` },
          () => { if (subscribed) onChange('projects'); }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'setlist_songs' },
          () => {
            // Entries have no library_id. Reload only the active library,
            // including entry updates that arrive after the parent save.
            if (subscribed) onChange('setlists');
          }
        )
        .subscribe();

      return () => {
        if (!subscribed) return;
        subscribed = false;
        void client.removeChannel(channel);
        void client.removeChannel(collectionChannel);
      };
    },

    async copySongToPersonal(sourceSong) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const personalLibraryId = await ensurePersonalLibraryId();
      const personalWorkspace = await getLibraryWorkspace(personalLibraryId, params.userId);
      const copiedAt = Date.now();
      const copiedSong: StoredSong = {
        ...cloneValue(normalizeSongBars(sourceSong)),
        id: crypto.randomUUID(),
        title: availableSongTitle(personalWorkspace.songs, sourceSong.title.trim() || 'Untitled Song'),
        teamSource: undefined,
        archivedAt: null,
        archivedBy: null,
        createdBy: params.userId,
        updatedBy: params.userId,
        createdAt: copiedAt,
        updatedAt: copiedAt
      };
      const payload = {
        id: copiedSong.id,
        library_id: personalLibraryId,
        title: copiedSong.title,
        content_json: normalizeSongBars(cloneValue(copiedSong)),
        client_legacy_id: sourceSong.id,
        created_by: params.userId,
        updated_by: params.userId,
        updated_at: new Date(copiedSong.updatedAt).toISOString()
      };
      const { error } = await supabase
        .from('songs')
        .upsert(payload, { onConflict: 'id' });
      if (error) throw error;
      return copiedSong;
    },

    async loadTeamSourceSong(song) {
      if (!supabase || !song.teamSource) return null;
      const { data, error } = await supabase
        .from('songs')
        .select(SONG_SELECT)
        .eq('library_id', song.teamSource.libraryId)
        .eq('id', song.teamSource.songId)
        .maybeSingle<SongRow>();
      if (error) throw error;
      return data ? mapSongRow(data) : null;
    },

    async syncPersonalSongFromTeam(song) {
      if (!song.teamSource) return song;
      const sourceSong = await this.loadTeamSourceSong(song);
      if (!sourceSong) {
        throw new Error('The linked team song could not be found.');
      }
      const syncedSong: StoredSong = {
        ...cloneValue(normalizeSongBars(sourceSong)),
        id: song.id,
        title: song.title,
        capo: song.capo,
        archivedAt: song.archivedAt ?? null,
        archivedBy: song.archivedBy ?? null,
        createdBy: song.createdBy,
        updatedBy: params.userId,
        createdAt: song.createdAt,
        updatedAt: Date.now(),
        teamSource: {
          ...song.teamSource,
          updatedAt: sourceSong.updatedAt
        }
      };
      await this.saveSong(syncedSong);
      return syncedSong;
    },

    async savePersonalSong(song) {
      const personalLibraryId = await ensurePersonalLibraryId();
      await saveSongToLibrary(song, personalLibraryId);
    },

    async saveSong(song, options) {
      const libraryId = await ensureLibraryId();
      await saveSongToLibrary(song, libraryId, undefined, options?.createOnly, options?.beforeWrite);
    },

    async setOriginalTempoIfUnset(songId, tempo, libraryId) {
      if (!supabase) throw new Error('Supabase is not configured.');
      if (!Number.isFinite(tempo) || tempo < MIN_TEMPO_BPM || tempo > MAX_TEMPO_BPM || normalizeTempoBpm(tempo) !== tempo) {
        throw new Error('Enter a tempo between 20 and 400 BPM.');
      }
      // Read the complete current source, never a setlist snapshot. Preserve
      // every unrelated field and guard the write by its exact server revision.
      const { data: source, error: readError } = await supabase.from('songs').select('*')
        .eq('id', songId).eq('library_id', libraryId).is('archived_at', null).maybeSingle<SongRow>();
      if (readError) throw readError;
      if (!source || source.id !== songId || source.library_id !== libraryId || source.archived_at) throw Object.assign(new Error('The active source song is unavailable.'), { code: 'original-tempo-source-unavailable' });
      if (normalizeTempoBpm(source.content_json.tempo) !== undefined) throw Object.assign(new Error('The library already has a tempo. Reopen the tempo control to review it.'), { code: 'original-tempo-exists' });
      const { data: saved, error: writeError } = await supabase.from('songs')
        .update({ content_json: { ...cloneValue(source.content_json), tempo }, updated_by: params.userId })
        .eq('id', songId).eq('library_id', libraryId).is('archived_at', null).eq('updated_at', source.updated_at)
        .select('*').maybeSingle<SongRow>();
      if (writeError) throw writeError;
      if (!saved || saved.id !== songId || saved.library_id !== libraryId || saved.archived_at || saved.content_json.tempo !== tempo) {
        throw Object.assign(new Error('The source song changed or access was denied. Reload before trying again.'), { code: 'original-tempo-conflict' });
      }
      return { before: mapSongRow(source), after: mapSongRow(saved) };
    },

    async saveSetlist(setlist, previousSetlist, options) {
      const libraryId = await ensureLibraryId();
      await saveSetlistToLibrary(setlist, libraryId, previousSetlist, options);
    },

    async saveProject(project, beforeWrite) {
      const libraryId = await ensureLibraryId();
      await saveProjectToLibrary(project, libraryId, beforeWrite);
    },

    async trashWorkspaceResource(type, id, expected) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const libraryId = await ensureLibraryId();
      const { data, error } = await supabase.rpc('trash_workspace_resource', {
        p_library_id: libraryId, p_type: type, p_id: id, p_expected: type === 'entry' ? await prepareEntryTrashExpected(libraryId, id, expected) : expected
      });
      if (error) throw error;
      if (typeof data !== 'string') throw new Error('Reversible deletion was not confirmed.');
      return data;
    },

    async applyWorkspaceHistory(entry, direction, capturedLibraryId) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const libraryId = capturedLibraryId ?? await ensureLibraryId();
      const deletionResources = entry.trashResources ?? (entry.trashResource ? [{ ...entry.trashResource,trashId:entry.trashId }] : []);
      if (deletionResources.length) {
        const deleting = entry.inverseTrash ? direction === 'undo' : direction === 'redo';
        if (!deleting) {
          if (deletionResources.some(resource => !resource.trashId)) throw new Error('Deletion backup is unavailable.');
          const { error, status } = await supabase.rpc('restore_workspace_resources', { p_trash_ids: deletionResources.map(resource => resource.trashId) });
          if (error) throw withWorkspaceResponseStatus(error, status);
          return entry;
        }
        const side = entry.inverseTrash ? 'after' : 'before';
        const resources = await Promise.all(deletionResources.map(async resource => {
          const expected=resource.type==='entry'
            ? entry.changes.filter(change=>change.resource==='setlist').flatMap(change=>(change[side] as Setlist|null)?.songs??[]).find(song=>song.id===resource.id)
              ?? entry.changes.flatMap(change=>change.entries??[]).find(item=>item.id===resource.id)?.[side]
            : entry.changes.find(change=>change.id===resource.id)?.[side];
          const guarded = resource.type === 'entry' && expected ? await prepareEntryTrashExpected(libraryId, resource.id, { ...expected }) : expected;
          return {...resource,expected:resource.type==='project'&&expected?{...expected,setlistIds:entry.changes.filter(change=>change.resource==='setlist'&&(change[side] as Setlist|null)?.projectId===resource.id).map(change=>change.id)}:guarded};
        }));
        if (resources.some(resource => !resource.expected)) throw new Error('Deletion backup is unavailable.');
        const { data, error, status } = await supabase.rpc('trash_workspace_resources', { p_library_id: libraryId, p_resources: resources });
        if (error) throw withWorkspaceResponseStatus(error, status);
        if (!Array.isArray(data) || data.length !== resources.length) throw new Error('Reversible deletion was not confirmed.');
        return { ...entry, trashResources: data as HistoryTrashResource[] };
      }
      const patches: HistoryRpcPatch[] = [];
      for (const rawChange of entry.changes) {
        const change=compactHistoryChange(rawChange);
        const expected = direction === 'undo' ? change.after : change.before;
        const desired = direction === 'undo' ? change.before : change.after;
        if (!expected || !desired) throw new Error('This action requires a server deletion backup.');
        if (change.resource === 'setlist') {
          const from = expected as Setlist, to = desired as Setlist;
          const scalar = (row: Setlist) => ({ name: row.name, archived: row.archived ?? false, projectId: row.projectId ?? null, displayMode: row.displayMode });
          const patch = historyFieldPatch('setlist', change.id, scalar(from), scalar(to));
          if (patch) patches.push(patch);
          const beforeIds=direction==='undo'?change.order?.after:change.order?.before;
          const afterIds=direction==='undo'?change.order?.before:change.order?.after;
          if (beforeIds && afterIds) {
            if(historySignature([...beforeIds].sort())!==historySignature([...afterIds].sort()))throw new Error('This action requires a server deletion backup.');
            patches.push({ resource: 'order', id: change.id, before: { ids: beforeIds }, after: { ids: afterIds } });
          }
          for (const edit of change.entries??[]) {
            const original=direction==='undo'?edit.after:edit.before, item=direction==='undo'?edit.before:edit.after;
            if(!original||!item)throw new Error('This action requires a server deletion backup.');
            const patch=historyFieldPatch('entry',edit.id,original as unknown as Record<string,unknown>,item as unknown as Record<string,unknown>);
            if (patch) {
              if ('songData' in patch.before) {
                // A save may have advanced only the edit date since this
                // history entry was recorded. Verify the score, then guard
                // the exact current JSON so concurrent score edits still fail.
                const guarded = await prepareEntryTrashExpected(libraryId, edit.id, original as unknown as Record<string, unknown>);
                patch.before.songData = guarded.songData;
                if (patch.after.songData) patch.after.songData = { ...patch.after.songData as Song, lastEditedAt: Date.now() };
              }
              patches.push(patch);
            }
          }
        } else {
          const fields = (value: typeof expected) => change.resource === 'project'
            ? { name: (value as Project).name, archived: (value as Project).archived ?? false }
            : { ...value, ...('archivedAt' in value ? {archivedAt:value.archivedAt?new Date(value.archivedAt as number).toISOString():null}: {}) } as unknown as Record<string, unknown>;
          const patch = historyFieldPatch(change.resource, change.id, fields(expected), fields(desired));
          if (patch) patches.push(patch);
        }
      }
      if (patches.length) {
        const { error, status } = await supabase.rpc('patch_workspace_history', { p_library_id: libraryId, p_patches: patches });
        if (error) throw withWorkspaceResponseStatus(error, status);
      }
      return entry;
    },

    async trashWorkspaceResources(resources) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const libraryId = await ensureLibraryId();
      const guardedResources = await Promise.all(resources.map(async resource => resource.type === 'entry'
        ? { ...resource, expected: await prepareEntryTrashExpected(libraryId, resource.id, resource.expected) }
        : resource));
      const { data, error } = await supabase.rpc('trash_workspace_resources', { p_library_id: libraryId, p_resources: guardedResources });
      if (error) throw error;
      if (!Array.isArray(data) || data.length !== resources.length) throw new Error('Reversible deletion was not confirmed.');
      return data as HistoryTrashResource[];
    },

    async deleteProject(id, beforeWrite) {
      if (!supabase) {
        throw new Error('Supabase is not configured.');
      }

      const libraryId = await ensureLibraryId();
      beforeWrite?.();
      const { data, error, status } = await supabase
        .from('projects')
        .delete()
        .eq('id', id)
        .eq('library_id', libraryId)
        .select('id')
        .maybeSingle();

      if (error) {
        throw withWorkspaceResponseStatus(error, status);
      }
      if (!data?.id) {
        throw new Error('Project deletion was not authorized, or the project no longer exists.');
      }
    },

    async deleteSong(id, beforeWrite) {
      if (!supabase) {
        throw new Error('Supabase is not configured.');
      }

      const libraryId = await ensureLibraryId();
      beforeWrite?.();
      const { error, status } = await supabase
        .from('songs')
        .delete()
        .eq('id', id)
        .eq('library_id', libraryId);

      if (error) {
        throw withWorkspaceResponseStatus(error, status);
      }
    },

    async deleteSetlist(id, beforeWrite, revision) {
      if (!supabase) {
        throw new Error('Supabase is not configured.');
      }

      const libraryId = await ensureLibraryId();
      beforeWrite?.();
      const checked = await supabase.rpc('delete_setlist_checked', { p_library_id: libraryId, p_id: id, p_revision: revision ?? 0 });
      if (!checked.error) {
        if (checked.data === true) return;
        throw new Error('The setlist deletion was not confirmed.');
      }
      if (revision !== undefined || (checked.error.code !== 'PGRST202' && checked.error.code !== '42883')) throw withWorkspaceResponseStatus(checked.error, checked.status);

      beforeWrite?.();
      const { error, status } = await supabase
        .from('setlists')
        .delete()
        .eq('id', id)
        .eq('library_id', libraryId);

      if (error) {
        throw withWorkspaceResponseStatus(error, status);
      }
    },

    async insertRecoveryRows(libraryId, rows, check) {
      if (!supabase || libraryId !== await ensurePersonalImportLibraryId()) throw new Error('Wrong recovery destination.');
      const user = params.userId;
      const header = (item: { id: string; updatedAt: number }) => ({
        id: item.id, library_id: libraryId, created_by: user, updated_by: user,
        updated_at: new Date(item.updatedAt || Date.now()).toISOString()
      });
      // Never upsert. A conflicting insert after the snapshot must fail closed.
      const insert = async (table: WritableLibraryTable | 'setlist_songs', items: Record<string, unknown>[]) => {
        if (!items.length) return;
        check();
        const { error } = await supabase!.from(table).insert(items);
        if (error) throw error;
      };
      await insert('projects', rows.projects.map(item => ({ ...header(item), name: item.name, archived: !!item.archived })));
      await insert('songs', rows.songs.map(item => ({ ...header(item), title: item.title,
        content_json: { ...normalizeSongBars(item), createdBy: user, updatedBy: user } })));
      await insert('setlists', rows.setlists.map(item => ({ ...header(item), name: item.name,
        display_mode: item.displayMode, project_id: item.projectId ?? null, archived: !!item.archived })));
      await insert('setlist_songs', rows.entries.flatMap(list => setlistEntryChanges(list).rows));
    },

    async importLocalWorkspace(localWorkspace) {
      if (!supabase) {
        throw new Error('Supabase is not configured.');
      }

      // Resolve and validate the destination before the first per-record write.
      // The fixed personal-library id is then passed to every save helper so an
      // active-workspace switch cannot redirect a running import into a team.
      const libraryId = await ensurePersonalImportLibraryId();
      const remoteWorkspace = await getLibraryWorkspace(libraryId);
      const remoteByTitle = new Map<string, StoredSong[]>();

      remoteWorkspace.songs.forEach((song) => {
        const key = normalizeMatchingTitle(song.title);
        const group = remoteByTitle.get(key) ?? [];
        group.push(song);
        remoteByTitle.set(key, group);
      });

      const songIdMap = new Map<string, string>();

      for (const localSong of localWorkspace.songs) {
        if (isLocalOnlySymbolTestSong(localSong)) {
          continue;
        }
        const normalizedTitle = normalizeMatchingTitle(localSong.title);
        const matches = normalizedTitle ? (remoteByTitle.get(normalizedTitle) ?? []) : [];

        if (matches.length === 1) {
          const remoteSong = matches[0];
          const preferred = localSong.updatedAt >= remoteSong.updatedAt ? localSong : remoteSong;
          const mergedSong: StoredSong = {
            ...cloneValue(normalizeSongBars(preferred)),
            id: remoteSong.id,
            updatedAt: preferred.updatedAt
          };
          await saveSongToLibrary(mergedSong, libraryId);
          songIdMap.set(localSong.id, remoteSong.id);
          continue;
        }

        const importedId = crypto.randomUUID();
        const importedSong: StoredSong = {
          ...cloneValue(normalizeSongBars(localSong)),
          id: importedId,
          title: matches.length > 1 ? `${localSong.title || 'Untitled'} (Imported)` : localSong.title,
          createdBy: params.userId,
          updatedBy: params.userId,
          updatedAt: localSong.updatedAt
        };

        await saveSongToLibrary(importedSong, libraryId, localSong.id);

        songIdMap.set(localSong.id, importedSong.id);
      }

      const projectIdMap = new Map<string, string>();
      for (const localProject of localWorkspace.projects) {
        const normalizedTitle = normalizeMatchingTitle(localProject.name);
        const matches = normalizedTitle
          ? remoteWorkspace.projects.filter((item) => normalizeMatchingTitle(item.name) === normalizedTitle)
          : [];
        const targetId = matches.length === 1 ? matches[0].id : crypto.randomUUID();
        const targetName = matches.length > 1 ? `${localProject.name || 'Project'} (Imported)` : localProject.name;
        const preferredTimestamp = matches.length === 1
          ? Math.max(localProject.updatedAt, matches[0].updatedAt)
          : localProject.updatedAt;
        const normalizedProject: Project = {
          ...cloneValue(localProject),
          id: targetId,
          name: targetName,
          createdBy: matches.length === 1 ? matches[0].createdBy ?? params.userId : params.userId,
          updatedBy: params.userId,
          updatedAt: preferredTimestamp
        };
        await saveProjectToLibrary(normalizedProject, libraryId);
        projectIdMap.set(localProject.id, targetId);
      }

      for (const localSetlist of localWorkspace.setlists) {
        const normalizedTitle = normalizeMatchingTitle(localSetlist.name);
        const existingMatches = normalizedTitle
          ? remoteWorkspace.setlists.filter((item) => normalizeMatchingTitle(item.name) === normalizedTitle)
          : [];

        const targetSetlistId = existingMatches.length === 1 ? existingMatches[0].id : crypto.randomUUID();
        const targetName = existingMatches.length > 1 ? `${localSetlist.name || 'Setlist'} (Imported)` : localSetlist.name;
        const preferredTimestamp = existingMatches.length === 1
          ? Math.max(localSetlist.updatedAt, existingMatches[0].updatedAt)
          : localSetlist.updatedAt;
        const mappedProjectId = localSetlist.projectId ? projectIdMap.get(localSetlist.projectId) ?? null : null;
        const normalizedSetlist: Setlist = {
          ...cloneValue(localSetlist),
          id: targetSetlistId,
          name: targetName,
          createdBy: existingMatches.length === 1
            ? existingMatches[0].createdBy ?? params.userId
            : params.userId,
          updatedBy: params.userId,
          updatedAt: preferredTimestamp,
          projectId: mappedProjectId,
          songs: reindexSetlistSongs(localSetlist.songs
            .map((song, index) => {
              const mappedSongId = songIdMap.get(song.songId);
              if (!mappedSongId) {
                return null;
              }

              return {
                ...song,
                id: existingMatches.length === 1 && existingMatches[0].songs[index]
                  ? existingMatches[0].songs[index].id
                  : crypto.randomUUID(),
                setlistId: targetSetlistId,
                songId: mappedSongId,
                order: index
              };
            })
            .filter((song): song is SetlistSong => Boolean(song)))
        };

        const previousSetlist = existingMatches.length === 1 ? existingMatches[0] : undefined;
        await saveSetlistToLibrary({ ...normalizedSetlist, aiRevision: previousSetlist?.aiRevision }, libraryId, previousSetlist);
      }

      const [workspace, joined] = await Promise.all([
        getLibraryWorkspace(libraryId, params.userId),
        loadJoinedWorkspace(false)
      ]);
      await persistPersistentWorkspaceSnapshot(workspace.songs, workspace.setlists, workspace.projects);
      return { ...workspace, ...joined };
    },

    async createShareLink(resourceType, resourceId) {
      return createEdgeShareLink(resourceType, resourceId);
    },

    async createSongBundleShare(songIds) {
      return createEdgeSongBundleShare(songIds);
    },

    async resolveShareLink(token) {
      return resolveEdgeShareLink(token);
    },

    async inspectSharedSongImport(token) {
      return inspectEdgeSharedSongImport(token);
    },

    async importSharedSongs(token, defaultResolution, perSongResolutions = {}) {
      return importEdgeSharedSongs(token, defaultResolution, perSongResolutions);
    },

    async joinSharedSetlist(token) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { data, error } = await supabase.rpc('join_shared_setlist', { p_token: token });
      if (error) throw error;
      return data as string;
    },

    async leaveSharedSetlist(setlistId) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { error } = await supabase
        .from('user_setlist_memberships')
        .delete()
        .eq('setlist_id', setlistId)
        .eq('user_id', params.userId);
      if (error) throw error;
    },

    async getSetlistShareStatus(setlistId) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { data, error } = await supabase.rpc('get_share_member_roster', { p_resource_type: 'setlist', p_resource_id: setlistId });
      if (error) throw error;
      return data as SetlistShareStatus;
    },

    async revokeSetlistSharing(setlistId) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { error } = await supabase.rpc('revoke_setlist_sharing', { p_setlist_id: setlistId });
      if (error) throw error;
    },

    async joinSharedProject(token) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { data, error } = await supabase.rpc('join_shared_project', { p_token: token });
      if (error) throw error;
      return data as string;
    },

    async leaveSharedProject(projectId) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { error } = await supabase
        .from('user_project_memberships')
        .delete()
        .eq('project_id', projectId)
        .eq('user_id', params.userId);
      if (error) throw error;
    },

    async getProjectShareStatus(projectId) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { data, error } = await supabase.rpc('get_share_member_roster', { p_resource_type: 'project', p_resource_id: projectId });
      if (error) throw error;
      return data as ProjectShareStatus;
    },

    async revokeProjectSharing(projectId) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { error } = await supabase.rpc('revoke_project_sharing', { p_project_id: projectId });
      if (error) throw error;
    },

    async setSetlistMemberRole(setlistId, userId, role) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { error } = await supabase.rpc('set_setlist_member_role', {
        p_setlist_id: setlistId, p_user_id: userId, p_role: role
      });
      if (error) throw error;
    },

    async setProjectMemberRole(projectId, userId, role) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { error } = await supabase.rpc('set_project_member_role', {
        p_project_id: projectId,
        p_user_id: userId,
        p_role: role
      });
      if (error) throw error;
    },

    async removeSharedMember(resourceType, resourceId, userId) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { error } = await supabase.rpc('remove_shared_member', {
        p_resource_type: resourceType,
        p_resource_id: resourceId,
        p_user_id: userId
      });
      if (error) throw error;
    },

    async setProjectSetlistSongKey(setlistSongId, key, expectedKey) {
      if (!supabase) throw new Error('Supabase is not configured.');
      if (expectedKey !== undefined) {
        const { error } = await supabase.rpc('set_shared_entry_key_checked', {
          p_entry_id: setlistSongId, p_expected: expectedKey, p_key: key
        });
        if (!error) return;
        if (error.code !== 'PGRST202' && error.code !== '42883') throw new Error(error.message);
      }
      const { error } = await supabase.rpc('set_project_setlist_song_key', {
        p_setlist_song_id: setlistSongId,
        p_key: key
      });
      if (error) throw error;
    },

    async saveSharedSetlistSongSettings(setlistId, entryId, settings, expectedTempo) {
      if (!supabase) throw new Error('Supabase is not configured.');
      if (expectedTempo !== undefined) {
        const { data, error } = await supabase.rpc('save_shared_setlist_song_settings_checked', {
          p_setlist_id: setlistId, p_entry_id: entryId, p_settings: settings, p_expected_tempo: expectedTempo
        });
        if (!error) return normalizeSongBars(data as Song);
        if (error.code !== 'PGRST202' && error.code !== '42883') throw error;
      }
      const { data, error } = await supabase.rpc('save_shared_setlist_song_settings', {
        p_setlist_id: setlistId, p_entry_id: entryId, p_settings: settings
      });
      if (error) throw new Error(error.message);
      return normalizeSongBars(data as Song);
    },

    async reorderProjectSetlist(setlistId, songIds) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { error } = await supabase.rpc('reorder_project_setlist', {
        p_setlist_id: setlistId,
        p_song_ids: songIds
      });
      if (error) throw error;
    },

    async saveCapoOverride(setlistSongId, capo) {
      if (!supabase) throw new Error('Supabase is not configured.');
      if (capo === null) {
        const { error } = await supabase
          .from('user_setlist_capo_overrides')
          .delete()
          .eq('setlist_song_id', setlistSongId)
          .eq('user_id', params.userId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('user_setlist_capo_overrides')
          .upsert(
            { user_id: params.userId, setlist_song_id: setlistSongId, capo, updated_at: new Date().toISOString() },
            { onConflict: 'user_id,setlist_song_id' }
          );
        if (error) throw error;
      }
    },

    async getShareContacts(teamId) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { data, error } = teamId
        ? await supabase.rpc('get_team_share_contacts', { p_library_id: teamId })
        : await supabase.rpc('get_share_contacts');
      if (error) throw error;
      return (data ?? []) as ShareContact[];
    },

    async shareToContacts(resourceType, resourceId, userIds) {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { data, error } = await supabase.rpc('share_to_contacts', {
        p_resource_type: resourceType,
        p_resource_id: resourceId,
        p_user_ids: userIds
      });
      if (error) throw error;
      return (data ?? 0) as number;
    },

    async getNotifications() {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { data, error } = await supabase.rpc('get_notifications');
      if (error) throw error;
      return (data ?? []) as AppNotification[];
    },

    async markNotificationsRead(ids) {
      if (!supabase) throw new Error('Supabase is not configured.');
      if (ids.length === 0) return;
      const { error } = await supabase.rpc('mark_notifications_read', { p_ids: ids });
      if (error) throw error;
    }
  };
};
