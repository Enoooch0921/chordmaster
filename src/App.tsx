import PreviewDraftRecovery, { type PreviewDraftRecoveryHandle } from './components/PreviewDraftRecovery';
import { commitFocusedCreditName } from './components/CreditNameInput';
import { useToolbarActionLabels } from './hooks/useToolbarActionLabels';
import SongLibraryRow, { type SongLibraryAction, type SongLibraryActionMode } from './components/SongLibraryRow';
import SongLibraryResults from './components/SongLibraryResults';
import SongLibraryFilters from './components/SongLibraryFilters';
import LibrarySelectionSummary from './components/LibrarySelectionSummary';
import { useSongLibraryPreferences } from './hooks/useSongLibraryPreferences';
import { EMPTY_LIBRARY_FILTERS, libraryFilterCount, libraryKey, matchesLibraryFilters, type LibraryFilters, type LibraryScope } from './lib/songLibraryFilters';
import { searchItemsWithMatches } from './lib/songSearch';
import { getSongLibraryMeta } from './lib/songLibraryPresentation';
import { applySongVersionText, getSongDisplayCredits, getSongVersionText } from './lib/songCredits';
import SongTitle from './components/SongTitle';
import { applySheetReview, type SheetReviewEdit } from './lib/sheetReview';
import { confirmChordTiming, indexTimingReviews, moveChordToBeat, transferChartChord, type ChartTimingControls } from './lib/chordTimingReview';
import PersonalChordSheet from './components/PersonalChordSheet';
import { usePlaybackTuning } from './hooks/usePlaybackTuning';
import PerformanceSetlistSheets, { type PerformanceSetlistHandle } from './components/PerformanceSetlistSheets';
import SetlistPreviewSong from './components/SetlistPreviewSong';
import ReaderAudition from './components/ReaderAudition';
import type { ChordPlayback } from './components/preview-edit/ChordAuditionControl';
import { findPreviewAnchor, samePreviewAnchorRect } from './lib/previewAnchor';
import { useHandwritingSelectionGuard } from './hooks/useHandwritingSelectionGuard';
import { getSongMap, sectionSongMap } from './lib/songMap';
import SlidingSelection from './components/ui/SlidingSelection';
import { useContentSwitchMotion } from './hooks/useContentSwitchMotion';
import { loadChordInputPreference, saveChordInputPreference } from './lib/chordInputPreference';
import PreviewPasteMenu from './components/PreviewPasteMenu';
import { usePhoneScoreViewport, usePreviewKeyboardVisibility } from './hooks/usePreviewKeyboardVisibility';
import { SwipeActionGroup, SwipeActionRow } from './components/SwipeActionRow';
import { canCloseBar, isClosedBar } from './utils/closedBar';
import { AnimatedDisclosure, AnimatedPopover, PresenceSurface, PresenceBackdrop } from './components/ui/InteractionMotion';
import { AppDialogProvider, useAppDialog } from './components/ui/AppDialogProvider';
import { useUiMotion } from './hooks/useUiMotion';
import { UI_DRAWER_EASE, UI_EASE_OUT, backdropVariants, modalVariants, drawerVariants, notificationVariants, popoverVariants, floatingActionVariants } from './lib/uiMotion';
import { defaultPerformance, type PerformanceDetails, type scopedSetlistContent } from './lib/scopedSetlistContent';
import SetlistPerformanceForm from './components/SetlistPerformanceForm';
import SetlistSongActions from './components/SetlistSongActions';
import './components/SongLibraryPanel.css';
import { canManageShareMembers, directShareRole, managerAppointmentAccess } from './lib/sharedMemberAccess';
import ProjectManagementPanel, { ManagementActions, MembersButton, MembersPanel } from './components/ProjectManagementPanel';
import SetlistBrowserHeader from './components/SetlistBrowserHeader';
import { useWorkspaceHistory } from './hooks/useWorkspaceHistory';
import { useThreeFingerHistory } from './hooks/useThreeFingerHistory';
import { applyWorkspaceHistory as applyHistoryToWorkspace, createWorkspaceHistoryEntry, historySignature, type WorkspaceHistoryEntry, type WorkspaceHistoryChange, type HistoryWorkspace } from './lib/workspaceHistory';
import { useAppViewport } from './hooks/useAppViewport';
import { getVisibleBounds } from './hooks/viewportBounds';
import { usePerformanceChrome } from './hooks/usePerformanceChrome';
import { usePerformanceNavigationHint, usePerformanceSwipe } from './hooks/usePerformanceSwipe';
import CoveredPreview from './components/CoveredPreview';
import { useWorkspaceSwitcherDismiss } from './hooks/useWorkspaceSwitcherDismiss';
import { useBottomSheetMotion } from './hooks/useBottomSheetMotion';
import { useModalFocus } from './hooks/useModalFocus';
import WorkspaceSaveDialog from './components/WorkspaceSaveDialog';
import { getWorkspaceChanges, describeScoreChanges, hasUnsavedWorkspaceChanges } from './lib/workspaceChangeSummary';
import { getChartEditedAt, getSetlistChartEditedAt, stampChartEdits, adoptChartEditTimes } from './lib/chartRevision';
import { useModalScrollLock } from './hooks/useModalScrollLock';
import { usePerformanceKeyboardFocus } from './hooks/usePerformanceKeyboardFocus';
import { createPerformanceKeyGate } from './lib/performanceKeyGate';
import { openPickupPreviewSession } from './lib/pickupEditing';
import type { PreviewEditTarget } from './lib/previewEditSession';
import { PICKUP_EDITOR_SECTION_ID, PICKUP_EDITOR_BAR_ID, normalizePickupTimeSignature } from './utils/pickupUtils';
import { currentKeyMode, normalizeKeyMode, formatKeyName } from './utils/keyMode';
import { compareNaturalNames } from './utils/naturalNameCompare';
import SetlistSourceSyncControl from './components/SetlistSourceSyncControl';
import { assertLocalSetlistSourcePreview, captureLocalSetlistSourceEdit, previewLocalSetlistSource, reconcileLocalSetlistSource } from './lib/localSetlistSourceSync';
import { classifySetlistSource, createSetlistSourceCopy, getSetlistSourceStatusLabel, hasSetlistSourceScoreChange, type SetlistSourceStatus } from './lib/setlistSourceSync';
import type { TonalMode } from './types';
import { normalizeRhythmVoices } from './utils/rhythmVoices';
import { normalizeJianpuVoices } from './utils/jianpuVoices';
import { useSetlistPreviewNavigation } from './hooks/useSetlistPreviewNavigation';
import { usePreviewPinchZoom } from './hooks/usePreviewPinchZoom';
import { useSetlistNavigationMemory } from './hooks/useSetlistNavigationMemory';
import { sortProjectsByPin, useProjectPins } from './hooks/useProjectPins';
import { useSetlistOpening } from './hooks/useSetlistOpening';
import { useSetlistSongDrag } from './hooks/useSetlistSongDrag';
import { findAdminResourceTeam, findDelegatedWorkspace, rememberedResource, resourceLocation, type SharedResourceTarget } from './lib/adminResourceNavigation';
import { getNavigationStorageKey, getSetlistParentFilter, loadNavigationLocation, saveNavigationLocation, type SetlistNavigationLocation } from './lib/setlistNavigationMemory';
import { usePerformanceFullscreen } from './hooks/usePerformanceFullscreen';
import PerformanceFullscreenControl from './components/PerformanceFullscreenControl';
import HomeScreenGuide from './components/HomeScreenGuide';
import { useHomeScreenInstall } from './hooks/useHomeScreenInstall';
import { getPerformanceLayout, getPerformanceSpreadStart, PERFORMANCE_PAGE_GAP } from './utils/performanceLayout';
import { CURRENT_CHORD_TIMING_VERSION, migrateChordTimingArrows } from './lib/chordTimingMigration';
import LegacyDraftRecovery from './components/LegacyDraftRecovery';
import { recoverLegacyDraft, RecoveryBlocked } from './lib/legacyDraftRecovery';
import MobileSidebarNavigation from './components/MobileSidebarNavigation';
import SetlistContextMenu from './components/SetlistContextMenu';
import RecoveryBoundary from './components/RecoveryBoundary';
import AppLoadingScreen from './components/AppLoadingScreen';
import AppUpdateNotice from './components/AppUpdateNotice';
import { useInvitationTransition } from './components/InvitationTransition';
import { invitationTarget } from './lib/invitationJourney';
import TeamDraftRecovery from './components/TeamDraftRecovery';
import { TeamSaveStatus, teamSaveLabels, type TeamCloudStatus } from './components/TeamSaveStatus';
import { isRevisionConflictCode, workspaceFailureReason, workspaceSaveError } from './lib/workspaceSaveError';
import { useTeamWorkspaceDraft } from './hooks/useTeamWorkspaceDraft';
import { useJoinedWorkspaceRefresh } from './hooks/useJoinedWorkspaceRefresh';
import { getJoinedSetlistAccess, isSetlistWritePermissionError, type JoinedWorkspace } from './lib/joinedWorkspaceRefresh';
import { useBackendConnection } from './hooks/useBackendConnection';
import { useLibraryWorkspaceRefresh } from './hooks/useLibraryWorkspaceRefresh';
import { useStableEvent } from './hooks/useStableEvent';
import { useGuitaristMode } from './hooks/useGuitaristMode';
import { useSetlistBarNumberPreference, useSetlistBarRowPreference, useSetlistDisplayModePreference } from './hooks/useSetlistDisplayModePreference';
import { useSongEditingPresence } from './hooks/useSongEditingPresence';
import { SongEditingNotice } from './components/SongEditingNotice';
import { compactTeamDraft, setTeamDraftRetry, removeTeamDraft, restoreTeamDraft, type TeamDraft } from './lib/teamDrafts';
import { isTeamDraftApplied, planTeamSaveRetry, TeamSaveConflict } from './lib/teamSaveRetry';
import { recordTeamSaveDiagnostic } from './lib/teamSaveDiagnostics';
import { downloadRecoveryData, setRecoverySnapshot } from './lib/recovery';
import { aiReviewUrl } from './lib/aiNavigation';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ScrollFadeRow } from './components/ui/ScrollFadeRow';
import { flushSync } from 'react-dom';
import { Capacitor } from '@capacitor/core';
import { Clipboard } from '@capacitor/clipboard';
import { Share } from '@capacitor/share';
import { createRoot } from 'react-dom/client';
import { createSearchQuery, getSearchDictionaryState, loadSearchDictionary, needsSearchDictionary, normalizeSearchText, searchItems, subscribeSearchDictionary } from './lib/songSearch';
import {
  CloudLibrarySummary,
  LibraryRole,
  Song,
  Bar,
  BarLabelLane,
  Key,
  AppLanguage,
  JoinedSetlist,
  SharedSetlistSongSettings,
  JoinedProject,
  Project,
  Setlist,
  SetlistShareStatus,
  ProjectShareStatus,
  SharedMemberRole,
  ShareParticipant,
  SetlistSong,
  SetlistDisplayMode,
  StoredSong,
  BarNumberMode,
  SongReferenceKind,
  TeamManagementSnapshot,
  PendingTeamInvite,
  TeamSongImportRequestItem,
  TeamSongImportResult,
  ShareContact,
  AppNotification,
  ShareContactResourceType,
  WorkspaceSnapshot
} from './types';
import { ALL_KEYS, getPlayKey, getSuggestedGuitarCapo, getTransposeOffset, normalizeKeySpelling, transposeKeyPreferFlats, transposeKeyWithPreference } from './utils/musicUtils';
import { normalizeBarChords } from './utils/barUtils';
import { getEffectiveTimeSignature, parseTimeSignature } from './utils/rhythmUtils';
import { hasPlayableReference, normalizeSongReferences } from './utils/referenceUtils';
import { MAX_TEMPO_BPM, MIN_TEMPO_BPM, normalizeTempoBpm } from './utils/tempoUtils';
import { useThemeMode } from './hooks/useThemeMode';
import { useSongHistoryShortcuts } from './hooks/useSongHistoryShortcuts';
import { rememberPreviewClipboard, usePreviewClipboardShortcuts, type PreviewClipboardTarget, type RememberedPreviewClipboard } from './hooks/usePreviewClipboardShortcuts';
import { appendPreviewContent, copyPreviewContent, pastePreviewContent, type PreviewClipboard, type PreviewClipboardKind } from './lib/previewClipboard';
import { useToast } from './components/Toast';
import PdfShareDialog from './components/PdfShareDialog';
import { PdfExportCancelledError, type PdfExportProgressState } from './lib/pdfExportTypes';
import { DEFAULT_CHORD_FONT_PRESET } from './constants/chordFonts';
import { DEFAULT_NASHVILLE_FONT_PRESET } from './constants/nashvilleFonts';
import AppInformation from './components/AppInformation';
import { APP_NAME, APP_VERSION } from './constants/appMeta';
import { getUiCopy } from './constants/i18n';
import { canManageTeamMember, DEFAULT_TEAM_INVITE_ROLE, getAssignableTeamRoles, getTeamRoleLabel } from './constants/teamRoles';
import { resolveSetlistCopySourceId } from './lib/teamSetlistCopy';
import { isTeamAdministrator } from './lib/teamPermissions';
import { assertTeamWorkspaceSaveAllowed, TeamWorkspacePermissionError } from './lib/teamWorkspacePermissions';
import ChordSheet, { ChordSheetElementClickMeta, ChordSheetElementField, ChordSheetElementTarget, ChordSheetMetaField, ChordSheetPreviewBarContextMenuTarget, ChordSheetPreviewBarTarget, getChordSheetMetaAnchorKey, PreviewAnchorRect } from './components/ChordSheet';
import LyricsSheet from './components/LyricsSheet';
import LyricsBook from './components/LyricsBook';
import SetlistLyricsWorkspace from './components/SetlistLyricsWorkspace';
import PerformanceLyricsReader from './components/PerformanceLyricsReader';
import type { LyricsReaderHandle } from './components/AdaptiveLyricsReader';
import type { ReadingAnchor } from './utils/lyricsReading';
import { DEFAULT_LYRICS_BOOK_SETTINGS } from './utils/lyricsBook';
import type { PreviewWysiwygTarget } from './components/PreviewWysiwygEditor';
const PreviewWysiwygEditor = React.lazy(() => import('./components/PreviewWysiwygEditor'));
import PreviewBarEditor from './components/preview-edit/PreviewBarEditor';
import PreviewSectionActionMenu from './components/preview-edit/PreviewSectionActionMenu';
import PreviewBarMenuActions from './components/preview-edit/PreviewBarMenuActions';
import PreviewSectionTitleEditor from './components/preview-edit/PreviewSectionTitleEditor';
import KeyboardShortcutsDialog from './components/KeyboardShortcutsDialog';
import ShortcutTooltip from './components/ui/ShortcutTooltip';
import { WORKSPACE_SHORTCUTS } from './constants/keyboardShortcuts';
import KeyPicker from './components/KeyPicker';
import CapoPicker from './components/CapoPicker';
import TempoPicker from './components/TempoPicker';
import SongMetadataPanel from './components/SongMetadataPanel';
import LyricsToolbar from './components/LyricsToolbar';
import ReferencePlayer from './components/ReferencePlayer';
import DrummerMode, { type DrummerSession } from './components/DrummerMode';
import { transitionDrummerWorkspace } from './lib/drummerTransition';
import { Drum } from 'lucide-react';
import { CompactSegmentedControl } from './components/SetlistCompactControls';
import { NotificationBell } from './components/NotificationBell';
import { ShareContactPicker } from './components/ShareContactPicker';
import TeamSongImportDialog from './components/TeamSongImportDialog';
import TeamManagementDialog from './components/TeamManagementDialog';
import TeamOwnerSettings from './components/TeamOwnerSettings';
import TeamObserverAccess from './components/TeamObserverAccess';
import type { TeamPermissionDashboardData } from './components/TeamPermissionDashboard';
import WorkspaceOptions from './components/WorkspaceOptions';
import ShareDialog from './components/ShareDialog';
import ResponsiveDialog from './components/ResponsiveDialog';
import SetlistNavigator, {
  SETLIST_PROJECT_FILTER_STORAGE_KEY,
  SetlistPanelView,
  SetlistProjectFilter,
  filterOwnedSetlistsByProject,
  getSetlistPreviewTitles,
  parseSetlistProjectFilter,
  resolveInitialSetlistProjectFilter,
  serializeSetlistProjectFilter,
  shouldCollapseSetlistSidebar,
  validateSetlistProjectFilter
} from './components/SetlistNavigator';
import {
  applySetlistMetadataEdit,
  applySetlistSongOverrides,
  dedupeJoinedSetlists,
  getDefaultSectionOrder,
  getEffectiveSetlistSongCapo,
  getJoinedProjectSetlists,
  insertNewSetlistSectionsAfterSources,
  pickAvailableSetlist,
  pickAvailableSetlistSongId,
  reorderSetlistSongs,
  reorderSetlistSectionOrder,
  resolveSetlistSongCapo
} from './utils/setlistUtils';
import { formatInitialCaps } from './utils/textUtils';
import { ArrowDownWideNarrow, ArrowLeftRight, Edit3, ChevronRight, ChevronLeft, ChevronUp, ChevronDown, Save, Hash, Music2, Mic2, Plus, FileText, FileDown, Trash2, Undo2, Redo2, Search, Copy, ClipboardPaste, LogIn, LogOut, Upload, Download, Info, BookOpen, ExternalLink, ListChecks, ListMusic, GripVertical, MoreHorizontal, SlidersHorizontal, Share2, Cloud, CloudOff, CloudCheck, CloudAlert, LoaderCircle, HardDrive, RefreshCw, Play, Users, UserPlus, Sun, Moon, MonitorSmartphone, Archive, ArchiveRestore, FolderTree, Folder, FolderInput, Guitar, Check, Minus, Keyboard, Pin, PinOff, X } from 'lucide-react';
import { motion, AnimatePresence, useAnimationControls } from 'motion/react';
import { useSupabaseAuth } from './lib/auth';
import { createCloudRepository } from './lib/repository';
import { loadActiveLibraryPreference, resolveInitialLibrary, saveActiveLibraryPreference } from './lib/activeLibraryPreference';
import { clearCloudStartupPointer, forgetDeletedWorkspace, getViewedLibrary, rememberViewedLibrary, loadCloudStartupCache, saveCloudWorkspaceCache, type CloudWorkspaceCache } from './lib/cloudWorkspaceCache';
import {
  availableSongTitle,
  consumeLocalWorkspaceRecoveryNotice,
  hasCompletedMigration,
  loadPersistentWorkspaceSnapshot,
  clearPendingSync, hasPendingSync, parsePendingSync, readPendingSyncRaw,
  markMigrationCompleted,
  persistLocalWorkspaceSnapshot,
  persistPersistentWorkspaceSnapshot,
  mutatePersistentWorkspaceSnapshot,
  savePendingSync
} from './lib/workspace';
import { isTemporaryWorkspaceFailure, isWorkspaceAccessDenied, syncWorkspaceDiff } from './lib/sync';
import { collectWorkspaceDeletions, conflictingAiSetlist, editedSetlistRevisions, mergeWorkspaceByUpdatedAt } from './lib/workspaceMerge';
import { applySongLibraryImport, getSongLibraryImportMode, resolveImportedSongIdentity } from './lib/songLibraryImport';
import { hasSupabaseConfig } from './lib/supabase';
import {
  applyPreviewDraft,
  applyWorkspaceTempoToPreview,
  createPreviewEditSession,
  getPreviewCursorByModeForBar,
  markPreviewTargetDeleted,
  PreviewBarEditField,
  PreviewEditSession,
  PreviewNotationCursor,
  PreviewNotationMode,
  redoPreviewDraft,
  retargetPreviewEditSession,
  setPreviewEditChordDisplayMode,
  setPreviewEditChordInputMode,
  setPreviewNotationCursor,
  setPreviewNotationMode,
  undoPreviewDraft
} from './lib/previewEditSession';
import {
  applyBarCellAction,
  type BarCellAction,
  createEmptyBar,
  deleteSection,
  duplicateBar,
  duplicateSection,
  ensureSongEditingIds,
  finalizeSectionTitleEdit,
  findSongBar,
  getBarStoredKey,
  getBarDisplayKey,
  getBarsByIdentities,
  getEffectiveTimeSignatureForBar,
  getBeatCount,
  getChordBeatSlots,
  getChordStorageModeForTarget,
  insertBar,
  insertSectionAfter,
  insertSectionBefore,
  mergeSectionToPrevious,
  pasteBarsAtBar,
  PasteBarsMode,
  repairSongStructure,
  reorderSection,
  resolvePreviewChordSlotIndex,
  setEndingForBars,
  splitSectionAtBar,
  togglePreviousBarWidth,
  updateSectionTitle,
  updateBarById
} from './lib/songEditing';
import {
  resolvePreviewEditorDeviceLayout
} from './lib/previewEditorLayout';
import {
  getPreviewBarSelectionKey,
  selectPreviewBarRange,
  PreviewBarSelectionTarget,
  togglePreviewBarSelection
} from './lib/previewBarSelection';
import { getPreviewZoomContentRatio, resolvePreviewZoomLayout } from './lib/previewZoom';
import { isLocalOnlySymbolTestSong } from './lib/symbolTestSongs';
import { getChordDisplaySlotOwnership } from './utils/chordSlots';
import { canSharePreviousBarWidth, getScoreRows } from './utils/scoreRows';
import { getDefaultRhythmCursor, getRhythmNavigationEdgeCursor } from './lib/rhythmEditing';
import { matchingNotationVoice } from './utils/matchingNotationVoice';
import {
  buildJianpuPitchContext,
  deleteBarWithJianpuLinks,
  getDefaultJianpuCursor,
  getJianpuNavigationEdgeCursor,
  reinterpretSongJianpuInput
} from './lib/jianpuEditing';
import {
  loadPreviewLastNonChordMode,
  savePreviewLastNonChordMode,
  type PreviewNonChordMode
} from './lib/previewNotationPreference';

const EMPTY_PREVIEW_IDS: string[] = [];
const EMPTY_PREVIEW_BARS: Array<{ sectionId: string; barId: string }> = [];
const SELECTED_PROJECT_STORAGE_KEY = 'chordmaster.selected-project-id.v1';
const SELECTED_SONG_STORAGE_KEY = 'chordmaster.selected-song-id.v1';
const SELECTED_SONG_BY_LIBRARY_STORAGE_KEY = 'chordmaster.selected-song-id-by-library.v1';
const SELECTED_SETLIST_STORAGE_KEY = 'chordmaster.selected-setlist-id.v1';
const SELECTED_SETLIST_SONG_STORAGE_KEY = 'chordmaster.selected-setlist-song-id.v1';
const SETLIST_SORT_STORAGE_KEY = 'chordmaster.setlist-sort.v1';
const CLOUD_SETLIST_SONG_REMOVAL_LIMIT = 50;
const CLOUD_REFRESH_NOTICE_FAILURES = 3;
const LIBRARY_SORT_STORAGE_KEY = 'chordmaster.library-sort.v1';
const WORKSPACE_MODE_STORAGE_KEY = 'chordmaster.workspace-mode.v1';
const GOOGLE_SESSION_STORAGE_KEY = 'chordmaster.google-session.v1';
const SIDEBAR_WIDTH_STORAGE_KEY = 'chordmaster.sidebar-width.v1';
const GOOGLE_IDENTITY_SCRIPT_ID = 'google-identity-services-script';
const COLLAPSED_SIDEBAR_WIDTH = 80;
const DEFAULT_EXPANDED_SIDEBAR_WIDTH = 420;
// Keep at least 340px of list space after the 80px desktop navigation rail.
const MIN_EXPANDED_SIDEBAR_WIDTH = 420;
const MAX_EXPANDED_SIDEBAR_WIDTH = 640;
const PHONE_VIEWPORT_BREAKPOINT = 640;
const SIDEBAR_OVERLAY_BREAKPOINT = 1280;
const DEFAULT_VIEWPORT_WIDTH = 1360;
const PREVIEW_TARGET_WIDTH = 794;
const PREVIEW_MIN_SCALE = 0.35;
const PREVIEW_MAX_SCALE = 2.4;
const PREVIEW_ZOOM_STEP = 0.15;
const PREVIEW_SAFETY_MARGIN = 20;
const PREVIEW_PAGE_HEIGHT = 1123;
const VALID_KEYS = new Set<string>(ALL_KEYS);
const VALID_NAVIGATION_MARKERS = new Set([
  'segno',
  'coda',
  'ds',
  'dc',
  'fine',
  'ds-al-coda',
  'ds-al-fine',
  'dc-al-fine'
]);
const VALID_BAR_NUMBER_MODES = new Set(['none', 'line-start', 'all']);
const VALID_NASHVILLE_FONT_PRESETS = new Set([
  'ibm-plex-serif',
  'source-serif-4',
  'atkinson-hyperlegible-next',
  'source-sans-3'
]);
const VALID_CHORD_FONT_PRESETS = new Set([
  'classic-serif',
  'stage-sans'
]);
const VALID_SETLIST_DISPLAY_MODES = new Set([
  'nashville-number-system',
  'chord-fixed-key',
  'chord-movable-key'
]);
const VALID_SETLIST_SORT_MODES = new Set<SetlistSortMode>([
  'updated-desc',
  'created-desc',
  'name-asc'
]);
const PERFORMANCE_NEXT_KEYS = new Set(['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Space', 'Spacebar', 'Enter']);
const PERFORMANCE_PREV_KEYS = new Set(['ArrowLeft', 'ArrowUp', 'PageUp']);
const PERFORMANCE_NEXT_CODES = new Set(['ArrowRight', 'ArrowDown', 'PageDown', 'Space', 'Enter', 'NumpadEnter']);
const PERFORMANCE_PREV_CODES = new Set(['ArrowLeft', 'ArrowUp', 'PageUp']);
const PERFORMANCE_NEXT_KEY_CODES = new Set([13, 32, 34, 39, 40]);
const PERFORMANCE_PREV_KEY_CODES = new Set([33, 37, 38]);
const PERFORMANCE_TOGGLE_KEY_VALUES = new Set([' ', 'Space', 'Spacebar', 'Enter']);
const PERFORMANCE_SPACE_KEY_VALUES = new Set([' ', 'Space', 'Spacebar']);
const PERFORMANCE_KEYBOARD_CAPTURE_ATTRIBUTE = 'data-performance-keyboard-capture';

type PerformancePageDirection = 'next' | 'prev';

const isInteractiveKeyboardTarget = (target: EventTarget | null) => {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  if (target.closest(`[${PERFORMANCE_KEYBOARD_CAPTURE_ATTRIBUTE}]`)) {
    return false;
  }

  return target.isContentEditable || Boolean(target.closest('button, input, select, textarea, a[href]'));
};

const getPerformancePageDirection = (event: KeyboardEvent): PerformancePageDirection | null => {
  if (event.target instanceof HTMLElement && event.target.closest('.adaptive-lyrics-reader select')) return null;
  const legacyKeyCode = event.keyCode || event.which || 0;
  const isToggleKey = (
    PERFORMANCE_TOGGLE_KEY_VALUES.has(event.key) ||
    event.code === 'Space' ||
    event.code === 'Enter' ||
    event.code === 'NumpadEnter' ||
    legacyKeyCode === 13 ||
    legacyKeyCode === 32
  );

  if (isToggleKey && isInteractiveKeyboardTarget(event.target)) {
    return null;
  }

  if (
    event.shiftKey &&
    (PERFORMANCE_SPACE_KEY_VALUES.has(event.key) || event.code === 'Space' || legacyKeyCode === 32)
  ) {
    return 'prev';
  }

  if (
    PERFORMANCE_NEXT_KEYS.has(event.key) ||
    PERFORMANCE_NEXT_CODES.has(event.code) ||
    PERFORMANCE_NEXT_KEY_CODES.has(legacyKeyCode)
  ) {
    return 'next';
  }

  if (
    PERFORMANCE_PREV_KEYS.has(event.key) ||
    PERFORMANCE_PREV_CODES.has(event.code) ||
    PERFORMANCE_PREV_KEY_CODES.has(legacyKeyCode)
  ) {
    return 'prev';
  }

  return null;
};

const isLineInAppBrowser = () => (
  typeof navigator !== 'undefined' && /Line\//i.test(navigator.userAgent)
);

interface GoogleUserSession {
  sub: string;
  name: string;
  email: string;
  picture?: string;
}

const TEAM_EDIT_ROLES = new Set<LibraryRole>(['owner', 'admin', 'editor']);

const getUnknownErrorMessage = (error: unknown) => {
  if (error instanceof Error && error.message.trim()) {
    return error.message.trim();
  }

  if (error && typeof error === 'object') {
    const record = error as {
      code?: unknown;
      message?: unknown;
      details?: unknown;
      hint?: unknown;
    };
    const parts = [record.code, record.message, record.details, record.hint]
      .filter((part): part is string => typeof part === 'string' && part.trim().length > 0);
    if (parts.length > 0) {
      return parts.join('\n');
    }
  }

  return typeof error === 'string' && error.trim() ? error.trim() : '';
};

const isTeamFeatureSchemaError = (message: string) => (
  /get_user_libraries|create_team|get_team_management|create_team_invite|get_my_team_invites|accept_my_team_invite|decline_my_team_invite|team_invites|library_members|setlist_editor_assignments|get_setlist_editor_assignments|set_setlist_editor_assignment|inspect_team_song_import|import_personal_songs_to_team|archive_team_songs|delete_team_songs|team_song_imports|archived_at|schema cache|PGRST202|PGRST204|Could not find the function|function public\./i.test(message)
);

const getTeamFeatureErrorMessage = (error: unknown, language: AppLanguage) => {
  const reason = getUnknownErrorMessage(error);
  if (isTeamFeatureSchemaError(reason)) {
    const message = language === 'zh'
      ? '團隊功能的 Supabase migration 尚未套用。請先執行最新 migration，之後就可以建立團隊與邀請成員。'
      : 'The Supabase migration for team workspaces has not been applied yet. Apply the latest migration before creating teams or invites.';
    return reason ? `${message}\n\n${reason}` : message;
  }

  return reason || (language === 'zh' ? '無法載入雲端工作區。' : 'Unable to load cloud workspace.');
};

interface ExportedSongLibraryPayload {
  version: 1;
  exportedAt: number;
  songs: Array<Omit<StoredSong, 'updatedAt'> & { updatedAt?: number }>;
}

type WorkspaceMode = 'songs' | 'setlists';
type SetlistSortMode = 'updated-desc' | 'created-desc' | 'name-asc';

const sanitizeFileNamePart = (value: string) => (
  value
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '')
    .replace(/\s+/g, ' ')
);

const buildPdfFileName = (song: Song) => {
  const title = sanitizeFileNamePart(song.title) || 'ChordMaster';
  const keyPart = `Key${song.currentKey}`;
  const capoValue = song.capo || 0;
  const chartType = song.showNashvilleNumbers ? 'NUM' : 'CH';
  const doModePart = song.showAbsoluteJianpu ? '固定調' : '首調';
  const nameParts = [
    title,
    keyPart,
    ...(capoValue > 0 ? [`Capo${capoValue}`] : []),
    chartType,
    doModePart
  ];

  return nameParts.join('_');
};

const getSetlistPdfDisplayModeLabel = (displayMode: SetlistDisplayMode) => {
  switch (displayMode) {
    case 'nashville-number-system':
      return '級數';
    case 'chord-fixed-key':
      return '固定調';
    case 'chord-movable-key':
    default:
      return '首調';
  }
};

const buildSetlistPdfFileName = (setlist: Setlist) => {
  const title = sanitizeFileNamePart(setlist.name) || 'Service Setlist';
  const displayModeLabel = getSetlistPdfDisplayModeLabel(setlist.displayMode);
  const nameParts = [
    title,
    displayModeLabel
  ];

  return nameParts.join('_');
};

const ensureTrailingSlash = (value: string) => (
  value.endsWith('/') ? value : `${value}/`
);

const getAppBaseUrl = () => {
  const configuredPublicUrl = import.meta.env.VITE_PUBLIC_APP_URL?.trim();
  if (configuredPublicUrl) {
    return ensureTrailingSlash(configuredPublicUrl);
  }
  // A recipient cannot open the device-local origin used by the native app.
  if (Capacitor.isNativePlatform()) return 'https://enoooch0921.github.io/chordmaster/';
  return new URL(import.meta.env.BASE_URL, window.location.origin).toString();
};

const buildShareUrl = (token: string) => (
  new URL(`share/${token}`, getAppBaseUrl()).toString()
);

const isShareAuthErrorMessage = (message: string) => (
  /sign in again|unauthorized|jwt|auth/i.test(message)
);

const copyShareUrlToClipboard = async (shareUrl: string) => {
  // Native iPad WKWebView rejects navigator.clipboard writes once the user
  // gesture has expired (e.g. after awaiting the share-link network calls), so
  // use the Capacitor plugin which has no transient-activation requirement.
  if (Capacitor.isNativePlatform()) {
    try {
      await Clipboard.write({ string: shareUrl });
      return true;
    } catch {
      return false;
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(shareUrl);
      return true;
    } catch {
      // Fall back for in-app browsers that expose Clipboard API but block writes.
    }
  }

  if (typeof document === 'undefined') {
    return false;
  }

  const textArea = document.createElement('textarea');
  textArea.value = shareUrl;
  textArea.setAttribute('readonly', 'true');
  textArea.style.position = 'fixed';
  textArea.style.left = '-9999px';
  textArea.style.top = '0';
  textArea.style.opacity = '0';
  textArea.style.pointerEvents = 'none';

  const previousActiveElement = document.activeElement instanceof HTMLElement
    ? document.activeElement
    : null;

  try {
    // Keep the fallback selectable when a native modal makes the page inert.
    (previousActiveElement?.closest('dialog[open]') ?? document.body).appendChild(textArea);
    textArea.focus({ preventScroll: true });
    textArea.select();
    textArea.setSelectionRange(0, shareUrl.length);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    textArea.remove();
    previousActiveElement?.focus({ preventScroll: true });
  }
};

const openSystemShareSheet = async (shareUrl: string, title: string) => {
  try {
    if (Capacitor.isNativePlatform()) {
      await Share.share({ title, text: title, url: shareUrl });
      return true;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({ title, text: title, url: shareUrl });
      return true;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/cancel|abort/i.test(message)) return true;
    return false;
  }
  return false;
};

const isReferenceOnlySongChange = (previousSong: Song, nextSong: Song): boolean => {
  if (previousSong.sections !== nextSong.sections || previousSong.references === nextSong.references) {
    return false;
  }

  const { references: _previousReferences, sections: _previousSections, ...previousRest } = previousSong;
  const { references: _nextReferences, sections: _nextSections, ...nextRest } = nextSong;
  return JSON.stringify(previousRest) === JSON.stringify(nextRest);
};

const normalizeOptionalText = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  return value;
};

const normalizeText = (value: unknown, fallback = ''): string => (
  typeof value === 'string' ? value : fallback
);

const getSongSearchFields = (item: Song): (string | undefined)[] => [
  item.title, item.originalKey, item.currentKey, item.timeSignature,
  typeof item.tempo === 'number' ? String(item.tempo) : undefined,
  item.lyricist, item.composer, item.translator,
  ...item.sections.map(section => section.title)
];

const cloneSong = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

const isEditableKeyboardTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable
    || target instanceof HTMLTextAreaElement
    || target instanceof HTMLSelectElement
    || (target instanceof HTMLInputElement && !['button', 'checkbox', 'radio', 'file', 'range'].includes(target.type));
};

const getEndingShortcutDigit = (key: string, code: string) => {
  const codeMatch = code.match(/^(?:Digit|Numpad)([1-9])$/);
  if (codeMatch) return codeMatch[1];
  return /^[1-9]$/.test(key) ? key : null;
};

const normalizeBoolean = (value: unknown): boolean | undefined => (
  typeof value === 'boolean' ? value : undefined
);

const normalizeOptionalInteger = (value: unknown, min: number, max: number): number | undefined => {
  if (value === '' || value === null || value === undefined) return undefined;
  const numericValue = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numericValue)) return undefined;
  return Math.min(max, Math.max(min, Math.round(numericValue)));
};

const normalizeNavigationMarker = (value: unknown) => (
  typeof value === 'string' && VALID_NAVIGATION_MARKERS.has(value) ? value : undefined
);

const normalizeChordTokens = (value: unknown) => {
  if (Array.isArray(value)) {
    return normalizeBarChords(value.filter((token): token is string => typeof token === 'string'));
  }

  if (typeof value === 'string') {
    return normalizeBarChords(value.split(/\s+/).filter(Boolean));
  }

  return [];
};

const EMPTY_LIBRARY_PREVIEW_SONG: StoredSong = {
  id: 'empty-library-preview',
  title: 'No songs yet',
  originalKey: 'C',
  currentKey: 'C',
  timeSignature: '4/4',
  showAbsoluteJianpu: false,
  sections: [],
  updatedAt: 0
};







type AppView = 'sheet' | 'about' | 'help';

interface PreviewSectionActionTarget {
  previewIdentity: string;
  sectionId: string;
  title: string;
  anchorKey: string;
  anchorRect: PreviewAnchorRect;
}

interface PreviewBarContextMenuState extends PreviewBarSelectionTarget {
  clientX: number;
  clientY: number;
  anchorRect: PreviewAnchorRect;
  appendToSection?: boolean;
}

interface PreviewBarClipboard {
  bars: Bar[];
  content: PreviewClipboard;
}

interface PreviewDragState {
  startX: number;
  startY: number;
  startScrollLeft: number;
  startScrollTop: number;
  moved: boolean;
}


const inactiveSetlistShareStatus: SetlistShareStatus = {
  activeToken: null,
  activeCreatedAt: null,
  participantCount: 0,
  participants: []
};

type ScopedSetlistShareStatus = SetlistShareStatus & { resourceId: string };
type ScopedProjectShareStatus = ProjectShareStatus & { resourceId: string };

const createSongId = () => crypto.randomUUID();
const aiReviewPortalUrl = aiReviewUrl();
const createSetlistId = () => crypto.randomUUID();
const createSetlistSongId = () => crypto.randomUUID();

const reindexSetlistSongs = (setlistSongs: SetlistSong[]) => setlistSongs.map((item, index) => ({
  ...item,
  order: index
}));

const normalizeSongBars = <T extends Song>(song: T): T => {
  const originalKey = typeof song.originalKey === 'string' && VALID_KEYS.has(song.originalKey) ? song.originalKey as Key : 'C';
  const currentKey = typeof song.currentKey === 'string' && VALID_KEYS.has(song.currentKey) ? song.currentKey as Key : originalKey;
  const rawSections = Array.isArray(song.sections) ? song.sections : [];
  const sections = rawSections.map((section, sectionIndex) => {
    const safeSection = (section && typeof section === 'object' ? section : {}) as Partial<Song['sections'][number]> & Record<string, unknown>;
    const rawBars = Array.isArray(safeSection.bars) ? safeSection.bars : [];

    return {
      ...safeSection,
      tempo: normalizeTempoBpm(safeSection.tempo),
      resetTempo: safeSection.resetTempo === true || undefined,
      id: typeof safeSection.id === 'string' && safeSection.id.trim() ? safeSection.id : undefined,
      title: normalizeText(safeSection.title, `Section ${sectionIndex + 1}`),
      keyChangeTo: typeof safeSection.keyChangeTo === 'string' && VALID_KEYS.has(safeSection.keyChangeTo)
        ? safeSection.keyChangeTo as Key
        : undefined,
      bars: rawBars.map((bar) => {
        const safeBar = (bar && typeof bar === 'object' ? bar : {}) as Partial<Song['sections'][number]['bars'][number]> & Record<string, unknown>;
        return {
          ...safeBar,
          tempo: normalizeTempoBpm(safeBar.tempo),
          resetTempo: safeBar.resetTempo === true || undefined,
          id: typeof safeBar.id === 'string' && safeBar.id.trim() ? safeBar.id : undefined,
          sharePreviousBarWidth: safeBar.sharePreviousBarWidth === true ? true : undefined,
          chords: normalizeChordTokens(safeBar.chords),
          keyChangeTo: typeof safeBar.keyChangeTo === 'string' && VALID_KEYS.has(safeBar.keyChangeTo)
            ? safeBar.keyChangeTo as Key
            : undefined,
          timeSignature: normalizeOptionalText(safeBar.timeSignature),
          riff: normalizeOptionalText(safeBar.riff),
          riffVoices: normalizeJianpuVoices(safeBar.riffVoices),
          rhythm: normalizeOptionalText(safeBar.rhythm),
          label: normalizeOptionalText(safeBar.label),
          labelLane: safeBar.labelLane === 'rhythm' || safeBar.labelLane === 'riff' ? safeBar.labelLane : undefined,
          riffLabel: normalizeOptionalText(safeBar.riffLabel),
          rhythmLabel: normalizeOptionalText(safeBar.rhythmLabel),
          rhythmVoices: normalizeRhythmVoices(safeBar.rhythmVoices),
          annotation: normalizeOptionalText(safeBar.annotation),
          leftMarker: normalizeNavigationMarker(safeBar.leftMarker),
          rightMarker: normalizeNavigationMarker(safeBar.rightMarker),
          leftText: normalizeOptionalText(safeBar.leftText),
          rightText: normalizeOptionalText(safeBar.rightText),
          repeatStart: Boolean(safeBar.repeatStart),
          repeatEnd: Boolean(safeBar.repeatEnd),
          doubleBar: Boolean(safeBar.doubleBar),
          singleBar: safeBar.singleBar === true ? true : undefined,
          doubleBarStart: safeBar.doubleBarStart === true ? true : undefined,
          finalBar: Boolean(safeBar.finalBar),
          ending: normalizeOptionalText(safeBar.ending)
        };
      })
    };
  });

  const rawPickup = song.pickup && typeof song.pickup === 'object'
    ? song.pickup as NonNullable<Song['pickup']> & Record<string, unknown>
    : null;
  const pickup = rawPickup
    ? {
        timeSignature: normalizePickupTimeSignature(rawPickup.timeSignature),
        id: typeof rawPickup.id === 'string' && rawPickup.id.trim() ? rawPickup.id : undefined,
        riff: normalizeOptionalText(rawPickup.riff),
        riffLabel: normalizeOptionalText(rawPickup.riffLabel),
        riffVoices: normalizeJianpuVoices(rawPickup.riffVoices),
        rhythm: normalizeOptionalText(rawPickup.rhythm)
      }
    : undefined;

  return migrateChordTimingArrows(repairSongStructure({
    ...song,
    title: normalizeText(song.title),
    lyricist: normalizeOptionalText(song.lyricist),
    composer: normalizeOptionalText(song.composer),
    translator: normalizeOptionalText(song.translator),
    groove: normalizeOptionalText(song.groove),
    shuffle: normalizeBoolean(song.shuffle),
    originalKey,
    currentKey,
    tempo: normalizeTempoBpm(song.tempo),
    originalKeyMode: normalizeKeyMode(song.originalKeyMode),
    currentKeyMode: normalizeKeyMode(song.currentKeyMode),
    timeSignature: normalizeText(song.timeSignature, '4/4'),
    useSectionColors: normalizeBoolean(song.useSectionColors),
    showNashvilleNumbers: normalizeBoolean(song.showNashvilleNumbers),
    showAbsoluteJianpu: normalizeBoolean(song.showAbsoluteJianpu) ?? false,
    jianpuInputAbsolute: normalizeBoolean(song.jianpuInputAbsolute) ?? false,
    barNumberMode: typeof song.barNumberMode === 'string' && VALID_BAR_NUMBER_MODES.has(song.barNumberMode) ? song.barNumberMode : 'none',
    barRowCount: song.barRowCount === 1 ? 1 : song.barRowCount === 3 ? 3 : 2,
    nashvilleFontPreset: typeof song.nashvilleFontPreset === 'string' && VALID_NASHVILLE_FONT_PRESETS.has(song.nashvilleFontPreset)
      ? song.nashvilleFontPreset
      : DEFAULT_NASHVILLE_FONT_PRESET,
    chordFontPreset: typeof song.chordFontPreset === 'string' && VALID_CHORD_FONT_PRESETS.has(song.chordFontPreset)
      ? song.chordFontPreset
      : DEFAULT_CHORD_FONT_PRESET,
    capo: normalizeOptionalInteger(song.capo, 0, 12),
    references: normalizeSongReferences(song.references, VALID_KEYS),
    pickup: pickup && (pickup.id || pickup.timeSignature || pickup.riff || pickup.riffVoices?.length || pickup.rhythm) ? pickup : undefined,
    sections: sections.length > 0 ? sections : [
      {
        id: undefined,
        title: 'Verse',
        bars: [{ chords: [] }]
      }
    ]
  } as T));
};

const createStoredSong = (song: Song, id = createSongId()): StoredSong => ({
  ...cloneSong(normalizeSongBars(song)),
  id,
  createdBy: undefined,
  updatedBy: undefined,
  archivedAt: null,
  archivedBy: null,
  teamSource: undefined,
  createdAt: Date.now(),
  updatedAt: Date.now()
});

const createStoredSetlistSong = (songId: string, setlistId: string, baseSong?: Song): SetlistSong => ({
  id: createSetlistSongId(),
  setlistId,
  songId,
  order: 0,
  overrideKey: baseSong?.currentKey,
  capo: baseSong?.capo ?? 0,
  sectionOrder: baseSong ? getDefaultSectionOrder(baseSong) : []
});

const sanitizeSetlistSectionOrder = (order: string[], song: Song) => {
  const nextIds = getDefaultSectionOrder(song);

  if (nextIds.length === 0) {
    return [];
  }

  const remainingCounts = new Map<string, number>();
  nextIds.forEach((id) => {
    remainingCounts.set(id, (remainingCounts.get(id) ?? 0) + 1);
  });

  const preserved = order.filter((id) => {
    const remaining = remainingCounts.get(id) ?? 0;
    if (remaining <= 0) {
      return false;
    }

    remainingCounts.set(id, remaining - 1);
    return true;
  });

  const missing = nextIds.filter((id) => {
    const remaining = remainingCounts.get(id) ?? 0;
    if (remaining <= 0) {
      return false;
    }

    remainingCounts.set(id, remaining - 1);
    return true;
  });

  const merged = [...preserved, ...missing];
  return merged.length > 0 ? merged : nextIds;
};

const normalizeSetlistDisplayMode = (value: unknown): SetlistDisplayMode => (
  typeof value === 'string' && VALID_SETLIST_DISPLAY_MODES.has(value)
    ? value as SetlistDisplayMode
    : 'chord-movable-key'
);

const normalizeSetlistSong = (setlistId: string, setlistSong: Partial<SetlistSong> & Record<string, unknown>, songsById: Map<string, StoredSong>, index: number): SetlistSong => {
  const songId = typeof setlistSong.songId === 'string' ? setlistSong.songId : '';
  const sourceSong = songsById.get(songId);
  const rawSongData = setlistSong.songData && typeof setlistSong.songData === 'object'
    ? setlistSong.songData as Song
    : undefined;
  const normalizedSongData = rawSongData ? normalizeSongBars(rawSongData) : undefined;
  const sectionOrderSourceSong = normalizedSongData ?? sourceSong;
  const rawSectionOrder = Array.isArray(setlistSong.sectionOrder)
    ? setlistSong.sectionOrder.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : [];

  return {
    id: typeof setlistSong.id === 'string' && setlistSong.id.trim() ? setlistSong.id : createSetlistSongId(),
    setlistId,
    songId,
    copySourceId: typeof setlistSong.copySourceId === 'string' && setlistSong.copySourceId.trim() ? setlistSong.copySourceId : undefined,
    order: typeof setlistSong.order === 'number' && Number.isFinite(setlistSong.order) ? setlistSong.order : index,
    overrideKey: typeof setlistSong.overrideKey === 'string' && VALID_KEYS.has(setlistSong.overrideKey)
      ? setlistSong.overrideKey as Key
      : sourceSong?.currentKey,
    capo: normalizeOptionalInteger(setlistSong.capo, 0, 12) ?? sourceSong?.capo ?? 0,
    sourceArchivedAt: typeof setlistSong.sourceArchivedAt === 'number' && Number.isFinite(setlistSong.sourceArchivedAt)
      ? setlistSong.sourceArchivedAt
      : typeof setlistSong.sourceArchivedAt === 'string' && Number.isFinite(new Date(setlistSong.sourceArchivedAt).getTime())
        ? new Date(setlistSong.sourceArchivedAt).getTime()
        : sourceSong?.archivedAt ?? null,
    sectionOrder: sectionOrderSourceSong
      ? sanitizeSetlistSectionOrder(rawSectionOrder, sectionOrderSourceSong)
      : rawSectionOrder,
    songData: normalizedSongData,
    sourceBaseline: setlistSong.sourceBaseline?.songId === songId
      && setlistSong.sourceBaseline.sourceContent && setlistSong.sourceBaseline.entryContent
      && typeof setlistSong.sourceBaseline.sourceRevision === 'string' ? cloneSong(setlistSong.sourceBaseline) : undefined,
    scoreUpdatedAt: typeof setlistSong.scoreUpdatedAt === 'number' && Number.isFinite(setlistSong.scoreUpdatedAt) ? setlistSong.scoreUpdatedAt : undefined
  };
};

const normalizeStoredSetlist = (setlist: Partial<Setlist> & Record<string, unknown>, songsById: Map<string, StoredSong>, index: number): Setlist => {
  const setlistId = typeof setlist.id === 'string' && setlist.id.trim() ? setlist.id : createSetlistId();
  const rawSongs = Array.isArray(setlist.songs) ? setlist.songs : [];
  const songs = reindexSetlistSongs(
    rawSongs
      .map((item, itemIndex) => normalizeSetlistSong(setlistId, item as Partial<SetlistSong> & Record<string, unknown>, songsById, itemIndex))
      .filter((item) => songsById.has(item.songId))
      .sort((a, b) => a.order - b.order)
  );

  return {
    id: setlistId,
    ...(typeof setlist.aiRevision === 'number' && Number.isSafeInteger(setlist.aiRevision) && setlist.aiRevision >= 0
      ? { aiRevision: setlist.aiRevision } : {}),
    name: normalizeText(setlist.name, `Setlist ${index + 1}`),
    displayMode: normalizeSetlistDisplayMode(setlist.displayMode),
    createdAt: typeof setlist.createdAt === 'number' && Number.isFinite(setlist.createdAt) ? setlist.createdAt : Date.now(),
    updatedAt: typeof setlist.updatedAt === 'number' && Number.isFinite(setlist.updatedAt) ? setlist.updatedAt : Date.now(),
    archived: normalizeBoolean(setlist.archived) ?? false,
    projectId: typeof setlist.projectId === 'string' && setlist.projectId.trim() ? setlist.projectId : null,
    songs
  };
};

const normalizeStoredProject = (project: Partial<Project> & Record<string, unknown>, index: number): Project => ({
  id: typeof project.id === 'string' && project.id.trim() ? project.id : crypto.randomUUID(),
  name: normalizeText(project.name, `Project ${index + 1}`),
  archived: normalizeBoolean(project.archived) ?? false,
  createdBy: normalizeOptionalText(project.createdBy),
  updatedBy: normalizeOptionalText(project.updatedBy),
  createdAt: typeof project.createdAt === 'number' && Number.isFinite(project.createdAt) ? project.createdAt : Date.now(),
  updatedAt: typeof project.updatedAt === 'number' && Number.isFinite(project.updatedAt) ? project.updatedAt : Date.now()
});

const serializeProjects = (projects: Project[]) =>
  JSON.stringify(projects.map((project) => ({ ...project })));

const createEmptySong = (title: string): StoredSong =>
  createStoredSong({
    chordTimingVersion: CURRENT_CHORD_TIMING_VERSION,
    title,
    shuffle: false,
    originalKey: 'C',
    currentKey: 'C',
    showAbsoluteJianpu: false,
    tempo: 120,
    timeSignature: '4/4',
    barNumberMode: 'none',
    barRowCount: 2,
    nashvilleFontPreset: DEFAULT_NASHVILLE_FONT_PRESET,
    chordFontPreset: DEFAULT_CHORD_FONT_PRESET,
    sections: [
      {
        id: 's1',
        title: 'Verse',
        bars: [{ chords: [] }, { chords: [] }, { chords: [] }, { chords: [] }]
      }
    ]
  });

const getSongSelectionLibraryKey = (libraryId: string | null | undefined) => (
  libraryId ? `cloud:${libraryId}` : 'personal'
);

const readSelectedSongByLibrary = () => {
  if (typeof window === 'undefined') return {};

  try {
    const stored = window.localStorage.getItem(SELECTED_SONG_BY_LIBRARY_STORAGE_KEY);
    const parsed = stored ? JSON.parse(stored) : {};
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as Record<string, string>
      : {};
  } catch {
    return {};
  }
};

const getStoredSelectedSongId = (libraryId: string | null | undefined) => {
  if (typeof window === 'undefined') return null;

  try {
    const selectedByLibrary = readSelectedSongByLibrary();
    return selectedByLibrary[getSongSelectionLibraryKey(libraryId)]
      ?? window.localStorage.getItem(SELECTED_SONG_STORAGE_KEY);
  } catch {
    return null;
  }
};

const getStoredSelectedSetlistId = () => {
  if (typeof window === 'undefined') return null;

  try {
    return window.localStorage.getItem(SELECTED_SETLIST_STORAGE_KEY);
  } catch {
    return null;
  }
};

const getStoredSelectedSetlistSongId = () => {
  if (typeof window === 'undefined') return null;

  try {
    return window.localStorage.getItem(SELECTED_SETLIST_SONG_STORAGE_KEY);
  } catch {
    return null;
  }
};

const pickAvailableSongId = (songs: StoredSong[], preferredIds: Array<string | null | undefined>) => {
  for (const preferredId of preferredIds) {
    if (preferredId && songs.some((song) => song.id === preferredId)) {
      return preferredId;
    }
  }

  return songs[0]?.id ?? '';
};

const persistSelectedSongId = (libraryId: string | null | undefined, songId: string) => {
  if (typeof window === 'undefined') return;

  const selectedByLibrary = readSelectedSongByLibrary();
  selectedByLibrary[getSongSelectionLibraryKey(libraryId)] = songId;
  window.localStorage.setItem(SELECTED_SONG_BY_LIBRARY_STORAGE_KEY, JSON.stringify(selectedByLibrary));
  window.localStorage.setItem(SELECTED_SONG_STORAGE_KEY, songId);
};

const loadSongLibrary = (workspace: WorkspaceSnapshot) => {
  const storedSelectedId = getStoredSelectedSongId(null);
  const repairedSongs = workspace.songs.map((song, index) => normalizeSongBars({
    ...song,
    id: song.id || `song-restored-${index + 1}`,
    updatedAt: typeof song.updatedAt === 'number' ? song.updatedAt : Date.now()
  }));
  const songs = repairedSongs.filter(song => !isLocalOnlySymbolTestSong(song));
  let lastSavedAt = workspace.lastSavedAt;
  if (JSON.stringify(repairedSongs) !== JSON.stringify(workspace.songs)) {
    try {
      lastSavedAt = persistLocalWorkspaceSnapshot(repairedSongs, workspace.setlists, workspace.projects);
    } catch {
      // Keep the repaired in-memory copy; the recovery warning/save path will surface storage failures.
    }
  }

  return {
    songs,
    selectedSongId: pickAvailableSongId(songs, [storedSelectedId]),
    lastSavedAt
  };
};

const loadSetlists = (workspace: WorkspaceSnapshot, songs: StoredSong[]) => {
  if (typeof window === 'undefined') {
    return {
      setlists: [] as Setlist[],
      selectedSetlistId: null as string | null,
      selectedSetlistSongId: null as string | null
    };
  }

  try {
    const storedSelectedSetlistId = getStoredSelectedSetlistId();
    const storedSelectedSetlistSongId = getStoredSelectedSetlistSongId();
    const songsById = new Map(songs.map((song) => [song.id, song] as const));
    const setlists = workspace.setlists.map((setlist, index) => normalizeStoredSetlist(
      setlist as Partial<Setlist> & Record<string, unknown>,
      songsById,
      index
    ));
    const selectedSetlist = pickAvailableSetlist(setlists, [], [], [storedSelectedSetlistId]);
    const selectedSetlistSongId = pickAvailableSetlistSongId(selectedSetlist, [storedSelectedSetlistSongId]);

    return {
      setlists,
      selectedSetlistId: selectedSetlist?.id ?? null,
      selectedSetlistSongId
    };
  } catch {
    return {
      setlists: [] as Setlist[],
      selectedSetlistId: null as string | null,
      selectedSetlistSongId: null as string | null
    };
  }
};

const loadProjects = (workspace: WorkspaceSnapshot) => {
  if (typeof window === 'undefined') {
    return {
      projects: [] as Project[],
      selectedProjectId: null as string | null
    };
  }

  try {
    const storedSelected = window.localStorage.getItem(SELECTED_PROJECT_STORAGE_KEY);
    const projects = workspace.projects.map((project, index) => normalizeStoredProject(
      project as Partial<Project> & Record<string, unknown>,
      index
    ));
    const selectedProjectId = storedSelected && projects.some((project) => project.id === storedSelected)
      ? storedSelected
      : null;
    return { projects, selectedProjectId };
  } catch {
    return {
      projects: [] as Project[],
      selectedProjectId: null as string | null
    };
  }
};

const loadSetlistProjectFilter = (projects: Project[]): SetlistProjectFilter => {
  if (typeof window === 'undefined') return { kind: 'all' };

  try {
    return resolveInitialSetlistProjectFilter({
      storedFilter: window.localStorage.getItem(SETLIST_PROJECT_FILTER_STORAGE_KEY),
      legacyProjectId: window.localStorage.getItem(SELECTED_PROJECT_STORAGE_KEY),
      projects
    });
  } catch {
    return { kind: 'all' };
  }
};

const loadWorkspaceMode = (): WorkspaceMode => {
  if (typeof window === 'undefined') {
    return 'songs';
  }

  return window.localStorage.getItem(WORKSPACE_MODE_STORAGE_KEY) === 'setlists' ? 'setlists' : 'songs';
};

const loadSetlistSortPreference = (): SetlistSortMode => {
  if (typeof window === 'undefined') {
    return 'updated-desc';
  }

  const storedMode = window.localStorage.getItem(SETLIST_SORT_STORAGE_KEY);
  return storedMode && VALID_SETLIST_SORT_MODES.has(storedMode as SetlistSortMode)
    ? storedMode as SetlistSortMode
    : 'updated-desc';
};

const sortSetlistsForDisplay = <T extends Pick<Setlist, 'name' | 'createdAt' | 'updatedAt'>>(items: T[], sortMode: SetlistSortMode): T[] => {
  const getTimestamp = (item: T, field: 'createdAt' | 'updatedAt') => {
    const value = item[field];
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
  };

  return [...items].sort((first, second) => {
    if (sortMode === 'name-asc') {
      const firstName = first.name.trim() || '\uffff';
      const secondName = second.name.trim() || '\uffff';
      return compareNaturalNames(firstName, secondName);
    }

    if (sortMode === 'created-desc') {
      return getTimestamp(second, 'createdAt') - getTimestamp(first, 'createdAt');
    }

    return getTimestamp(second, 'updatedAt') - getTimestamp(first, 'updatedAt');
  });
};

// Library songs reuse the same sort modes as setlists (updated / created / name).
type LibrarySortMode = SetlistSortMode;

const loadLibrarySortPreference = (): LibrarySortMode => {
  if (typeof window === 'undefined') {
    return 'updated-desc';
  }
  const storedMode = window.localStorage.getItem(LIBRARY_SORT_STORAGE_KEY);
  return storedMode && VALID_SETLIST_SORT_MODES.has(storedMode as LibrarySortMode)
    ? storedMode as LibrarySortMode
    : 'updated-desc';
};

const sortSongsForDisplay = (items: StoredSong[], sortMode: LibrarySortMode): StoredSong[] => {
  const getTimestamp = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);

  return [...items].sort((first, second) => {
    if (sortMode === 'name-asc') {
      const firstName = (first.title || '').trim() || '￿';
      const secondName = (second.title || '').trim() || '￿';
      return firstName.localeCompare(secondName, undefined, { numeric: true, sensitivity: 'base' });
    }

    if (sortMode === 'created-desc') {
      // Songs created before this field existed fall back to updatedAt.
      return getTimestamp(second.createdAt ?? second.updatedAt) - getTimestamp(first.createdAt ?? first.updatedAt);
    }

    return getTimestamp(second.updatedAt) - getTimestamp(first.updatedAt);
  });
};

const formatSavedAt = (timestamp: number | null, language: AppLanguage) => {
  if (!timestamp) {
    return language === 'zh' ? '尚未儲存' : 'Not saved yet';
  }

  return `${language === 'zh' ? '已儲存 ' : 'Saved '}${new Date(timestamp).toLocaleTimeString(language === 'zh' ? 'zh-TW' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit'
  })}`;
};

const serializeSongLibrary = (library: StoredSong[]) =>
  JSON.stringify(
    library.map(({ updatedAt, ...song }) => song)
  );

const serializeSetlists = (setlists: Setlist[]) =>
  JSON.stringify(
    setlists.map(({ assignedToCurrentUser: _assignment, ...setlist }) => ({
      ...setlist,
      songs: reindexSetlistSongs(setlist.songs).map(({ personalCapoOverride, sourceArchivedAt, ...setlistSong }) => setlistSong)
    }))
  );


const rememberPreference = (key: string, value: string) => {
  try { window.localStorage.setItem(key, value); } catch { /* The current view keeps its selection. */ }
};

const loadGoogleSession = (): GoogleUserSession | null => {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const storedSession = window.localStorage.getItem(GOOGLE_SESSION_STORAGE_KEY);
    if (!storedSession) {
      return null;
    }

    const parsedSession = JSON.parse(storedSession) as GoogleUserSession;
    if (!parsedSession?.sub || !parsedSession?.name || !parsedSession?.email) {
      return null;
    }

    return parsedSession;
  } catch {
    return null;
  }
};

const loadSidebarWidthPreference = () => {
  if (typeof window === 'undefined') {
    return DEFAULT_EXPANDED_SIDEBAR_WIDTH;
  }

  const rawValue = Number(window.localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY));
  if (!Number.isFinite(rawValue)) {
    return DEFAULT_EXPANDED_SIDEBAR_WIDTH;
  }

  return Math.max(MIN_EXPANDED_SIDEBAR_WIDTH, Math.min(MAX_EXPANDED_SIDEBAR_WIDTH, rawValue));
};

const parseGoogleCredential = (credential: string): GoogleUserSession | null => {
  try {
    const payloadSegment = credential.split('.')[1];
    if (!payloadSegment) {
      return null;
    }

    const normalizedPayload = payloadSegment.replace(/-/g, '+').replace(/_/g, '/');
    const paddedPayload = normalizedPayload.padEnd(Math.ceil(normalizedPayload.length / 4) * 4, '=');
    const payload = JSON.parse(window.atob(paddedPayload)) as Partial<GoogleUserSession>;

    if (!payload.sub || !payload.name || !payload.email) {
      return null;
    }

    return {
      sub: payload.sub,
      name: payload.name,
      email: payload.email,
      picture: payload.picture
    };
  } catch {
    return null;
  }
};

const loadGoogleIdentityScript = async () => {
  if (typeof window === 'undefined') {
    return;
  }

  if (window.google?.accounts?.id) {
    return;
  }

  await new Promise<void>((resolve, reject) => {
    const existingScript = document.getElementById(GOOGLE_IDENTITY_SCRIPT_ID) as HTMLScriptElement | null;

    const handleLoad = () => resolve();
    const handleError = () => reject(new Error('Failed to load Google Identity Services.'));

    if (existingScript) {
      existingScript.addEventListener('load', handleLoad, { once: true });
      existingScript.addEventListener('error', handleError, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.id = GOOGLE_IDENTITY_SCRIPT_ID;
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.addEventListener('load', handleLoad, { once: true });
    script.addEventListener('error', handleError, { once: true });
    document.head.appendChild(script);
  });
};

const readWorkspaceWithTimeout = async <T,>(operation: Promise<T>, language: AppLanguage): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([operation, new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        const message = language === 'zh' ? '曲庫連線逾時，請稍候重試。' : 'The library connection timed out. Please try again.';
        reject(Object.assign(new Error(message), { code: 'request_timeout' }));
      }, 35_000);
    })]);
  } finally { clearTimeout(timer); }
};

const getImportedSongId = (params = new URLSearchParams(window.location.search)) =>
  params.get('library') === 'personal' ? params.get('song') : null;

export default function App() {
  const auth = useSupabaseAuth();
  const [selectedWorkspace, setSelectedWorkspace] = useState<{
    cache: CloudWorkspaceCache; source: 'cache' | 'server'; revision: number;
  } | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceSnapshot | null>(null);
  const [startupCache, setStartupCache] = useState<CloudWorkspaceCache | null>(null);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadPersistentWorkspaceSnapshot(), getImportedSongId() ? null : loadCloudStartupCache()]).then(
      ([snapshot, cache]) => { if (!cancelled) { setStartupCache(cache); setWorkspace(snapshot); } },
      (cause) => { if (!cancelled) setError(cause); }
    );
    return () => { cancelled = true; };
  }, []);
  if (error) throw error;
  return workspace
    ? <AppDialogProvider><WorkspaceApp key={selectedWorkspace?.revision ?? 0} auth={auth} initialWorkspace={workspace}
        startupCache={selectedWorkspace?.cache ?? startupCache} selectedSource={selectedWorkspace?.source}
        onOpenLibrary={(cache, source) => setSelectedWorkspace(current => ({ cache, source, revision: (current?.revision ?? 0) + 1 }))} /></AppDialogProvider>
    : <AppLoadingScreen />;
}

const LOCAL_MODE_BANNER_DISMISSED_KEY = 'chordmaster:local-mode-banner-dismissed';

function WorkspaceApp({ initialWorkspace: restoredWorkspace, startupCache, auth, selectedSource, onOpenLibrary }: {
  initialWorkspace: WorkspaceSnapshot; startupCache: CloudWorkspaceCache | null; auth: ReturnType<typeof useSupabaseAuth>;
  selectedSource?: 'cache' | 'server'; onOpenLibrary: (cache: CloudWorkspaceCache, source: 'cache' | 'server') => void;
}) {
  const appDialog = useAppDialog();
  const {
    user: rawAuthenticatedUser,
    session,
    status: authStatus,
    isConfigured: isAuthConfigured,
    signInWithGoogle,
    signOut,
    retry: retryAuthentication
  } = auth;
  const [cacheValidated, setCacheValidated] = useState(!startupCache);
  const [cacheAllowed, setCacheAllowed] = useState(Boolean(startupCache));
  const hasVerifiedAuth = Boolean(rawAuthenticatedUser && session);
  const cacheIdentityEligible = Boolean(cacheAllowed && startupCache && (rawAuthenticatedUser?.id === startupCache.user.id
    || (!rawAuthenticatedUser && (authStatus === 'loading' || authStatus === 'offline'))));
  const usingStartupCache = cacheIdentityEligible && !cacheValidated;
  const [networkOnline, setNetworkOnline] = useState(() => navigator.onLine !== false);
  const connectionEpoch = useRef(0);
  useEffect(() => {
    const online = () => setNetworkOnline(navigator.onLine !== false);
    const offline = () => {
      connectionEpoch.current += 1;
      setNetworkOnline(false);
    };
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    return () => { window.removeEventListener('online', online); window.removeEventListener('offline', offline); };
  }, []);
  const effectiveUser = rawAuthenticatedUser ?? (cacheIdentityEligible ? startupCache!.user : null);
  // Supabase fires onAuthStateChange (TOKEN_REFRESHED, focus-driven re-auth, the
  // periodic auto-refresh, etc.) repeatedly, and each event hands back a brand-new
  // user object with identical fields. Effects keyed on `authenticatedUser` — most
  // importantly the cloud-workspace loader and the pending-sync flush — would then
  // re-run on every refresh, reloading the whole workspace and resetting the
  // selected project/setlist/song mid-session (the preview suddenly goes blank and
  // the user has to re-pick the project). Stabilize the reference by user id so
  // those effects only re-run on a genuine sign-in / sign-out / account switch.
  const authenticatedUser = React.useMemo(
    () => effectiveUser,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [effectiveUser?.id]
  );
  const workspaceAccount = useRef(authenticatedUser?.id);
  React.useLayoutEffect(() => {
    workspaceAccount.current = authenticatedUser?.id;
    return () => { workspaceAccount.current = undefined; };
  }, [authenticatedUser?.id]);
  const prefetchedWorkspace = useRef(selectedSource === 'server' ? startupCache : null);
  const manualLibrary = useRef(selectedSource && startupCache ? { userId: startupCache.user.id, id: startupCache.library.id } : null);
  const personalSetlistDisplay = useSetlistDisplayModePreference(authenticatedUser?.id);
  const personalSetlistRows = useSetlistBarRowPreference(authenticatedUser?.id);
  const personalBarNumbers = useSetlistBarNumberPreference(authenticatedUser?.id);
  const [activeBar, setActiveBar] = useState<{ sIdx: number; bIdx: number } | null>(null);
  const [previewMetaEditTarget, setPreviewMetaEditTarget] = useState<PreviewWysiwygTarget | null>(null);
  // Score entry always uses preview editors, including for former opt-out preferences.
  const previewRecoveryRef = useRef<PreviewDraftRecoveryHandle>(null);
  const [previewEditSession, updatePreviewEditSession] = useState<PreviewEditSession | null>(null);
  // Closing an editor normally clears its recoverable draft; a crash or reload leaves it for recovery.
  const setPreviewEditSession = React.useCallback((next: React.SetStateAction<PreviewEditSession | null>) => {
    if (next === null) previewRecoveryRef.current?.clearActive();
    updatePreviewEditSession(next);
  }, []);
  const [preferredChordInputMode, setPreferredChordInputMode] = useState(loadChordInputPreference);
  const rememberChordInputMode = React.useCallback((mode: PreviewEditSession['chordInputMode']) => {
    setPreferredChordInputMode(mode);
    saveChordInputPreference(mode);
  }, []);
  const [previewSelectedBars, setPreviewSelectedBars] = useState<PreviewBarSelectionTarget[]>([]);
  const previewSelectionAnchorRef = useRef<PreviewBarSelectionTarget | null>(null);
  const [previewBarClipboard, setPreviewBarClipboard] = useState<PreviewBarClipboard | null>(null);
  const previewClipboardRef = useRef<RememberedPreviewClipboard | null>(null);
  const [previewBarContextMenu, setPreviewBarContextMenu] = useState<PreviewBarContextMenuState | null>(null);
  const previewBarMenuRef = useRef<HTMLDivElement>(null);
  const [previewPasteMenu, setPreviewPasteMenu] = useState<{
    content: PreviewClipboard; hovered: PreviewClipboardTarget | null; targets: PreviewBarSelectionTarget[];
    previewIdentity: string; left: number; top: number;
  } | null>(null);
  const [lastPreviewNonChordMode, setLastPreviewNonChordMode] = useState<PreviewNonChordMode>(loadPreviewLastNonChordMode);
  const rememberPreviewNonChordMode = React.useCallback((mode: PreviewNonChordMode) => {
    setLastPreviewNonChordMode(mode);
    savePreviewLastNonChordMode(mode);
  }, []);
  const [previewSectionActionTarget, setPreviewSectionActionTarget] = useState<PreviewSectionActionTarget | null>(null);
  const previewSectionActionTimerRef = useRef<number | null>(null);
  const [isPreviewEditExitPromptOpen, setIsPreviewEditExitPromptOpen] = useState(false);
  const [pendingWorkspaceSwitch, setPendingWorkspaceSwitch] = useState<{ libraryId: string; target?: SharedResourceTarget } | null>(null);
  const resourceDestination = useRef<{ userId: string; libraryId: string; location: SetlistNavigationLocation } | null>(null);
  const resourceOpenSequence = useRef(0);
  const [language, setLanguage] = useState<AppLanguage>('zh');
  const { mode: themeMode, setMode: setThemeMode } = useThemeMode();
  const toast = useToast();
  const notifyCloudRefreshFailure = (consecutiveFailures: number) => {
    if (consecutiveFailures !== CLOUD_REFRESH_NOTICE_FAILURES) return;
    toast.info(language === 'zh' ? '稍後會再檢查雲端內容。' : 'We’ll retry checking for updates shortly.', {
      id: 'cloud-workspace-refresh'
    });
  };
  const uiMotion = useUiMotion();
  const previousReducedMotion = useRef(uiMotion.reduced);
  const reducedPreferenceChanged = previousReducedMotion.current !== uiMotion.reduced;
  React.useLayoutEffect(() => { previousReducedMotion.current = uiMotion.reduced; }, [uiMotion.reduced]);
  const backdropMotion = { custom: uiMotion, variants: backdropVariants, initial: uiMotion.instant ? false as const : 'hidden' as const, animate: 'visible' as const, exit: 'exit' as const };
  const modalMotion = { custom: uiMotion, variants: modalVariants, initial: uiMotion.instant ? false as const : 'hidden' as const, animate: 'visible' as const, exit: 'exit' as const };
  const drawerMotion = { custom: uiMotion, variants: drawerVariants, initial: uiMotion.instant ? false as const : 'hidden' as const, animate: 'visible' as const, exit: 'exit' as const };
  const feedbackMotion = { custom: uiMotion, variants: notificationVariants, initial: uiMotion.instant ? false as const : 'hidden' as const, animate: 'visible' as const, exit: 'exit' as const };
  const floatingMotion = { custom: uiMotion, variants: floatingActionVariants, initial: uiMotion.instant ? false as const : 'hidden' as const, animate: 'visible' as const, exit: 'exit' as const };
  const initialWorkspaceRef = useRef<WorkspaceSnapshot | null>(null);
  const initialWorkspace = initialWorkspaceRef.current ?? (cacheIdentityEligible ? startupCache!.workspace : restoredWorkspace);
  initialWorkspaceRef.current = initialWorkspace;
  const initialLibraryRef = useRef<ReturnType<typeof loadSongLibrary> | null>(null);
  const initialLibrary = initialLibraryRef.current ?? (cacheIdentityEligible ? {
    songs: initialWorkspace.songs.filter(song => !isLocalOnlySymbolTestSong(song)),
    selectedSongId: pickAvailableSongId(initialWorkspace.songs.filter(song => !isLocalOnlySymbolTestSong(song)), [getStoredSelectedSongId(startupCache!.library.id)]),
    lastSavedAt: initialWorkspace.lastSavedAt
  } : loadSongLibrary(initialWorkspace));
  initialLibraryRef.current = initialLibrary;
  const initialSetlistsRef = useRef<ReturnType<typeof loadSetlists> | null>(null);
  const initialSetlists = initialSetlistsRef.current ?? (cacheIdentityEligible ? (() => {
    const selected = pickAvailableSetlist(initialWorkspace.setlists, initialWorkspace.joinedSetlists,
      initialWorkspace.joinedProjects ?? [], [getStoredSelectedSetlistId()]);
    return { setlists: initialWorkspace.setlists, selectedSetlistId: selected?.id ?? null,
      selectedSetlistSongId: pickAvailableSetlistSongId(selected, [getStoredSelectedSetlistSongId()]) };
  })() : loadSetlists(initialWorkspace, initialLibrary.songs));
  initialSetlistsRef.current = initialSetlists;
  const initialProjectsRef = useRef<ReturnType<typeof loadProjects> | null>(null);
  const initialProjects = initialProjectsRef.current ?? loadProjects(initialWorkspace);
  initialProjectsRef.current = initialProjects;
  useEffect(() => {
    const recoveryNotice = consumeLocalWorkspaceRecoveryNotice();
    if (!recoveryNotice) return;

    if (recoveryNotice === 'recovered-backup') {
      toast.info(language === 'zh' ? '偵測到本機資料損壞，已從上一版自動復原。' : 'Damaged local data was detected and restored from the previous snapshot.', {
        description: language === 'zh' ? '損壞的原始內容已另外保留，方便後續救援。' : 'The damaged original was retained separately for recovery.'
      });
      return;
    }
    if (recoveryNotice === 'recovered-legacy') {
      toast.info(language === 'zh' ? '新版快照無法讀取，已從舊版本機資料復原。' : 'The new snapshot was unreadable, so the legacy local data was restored.');
      return;
    }
    toast.error(language === 'zh' ? '本機資料已損壞，無法自動復原。' : 'The local workspace is damaged and could not be recovered automatically.', {
      description: language === 'zh' ? '原始內容未被靜默清除，已保留供後續救援。' : 'The original content was retained instead of being silently cleared.'
    });
  }, [language, toast]);
  const [songs, setSongs] = useState<StoredSong[]>(initialLibrary.songs);
  const [savedSongs, setSavedSongs] = useState<StoredSong[]>(() => cloneSong(initialLibrary.songs));
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>(loadWorkspaceMode);
  const [drummerSession, setDrummerSession] = useState<DrummerSession | null>(null);
  const drummerWorkspaceActive = useRef(false);
  const suppressSidebarHoverUntilMove = useRef(false);
  const drummerSidebarSnapshot = useRef<{ pinned: boolean; hovered: boolean; mobileOpen: boolean } | null>(null);
  const closeDrummerMode = React.useCallback((instant = false) => transitionDrummerWorkspace(() => {
    const sidebar = drummerSidebarSnapshot.current;
    if (sidebar) {
      setIsSidebarPinned(sidebar.pinned);
      setIsSidebarHovered(sidebar.hovered);
      setIsMobileNavOpen(sidebar.mobileOpen);
    }
    setDrummerSession(null);
  }, instant).finally(() => {
    if (!document.querySelector('[data-drummer-mode]')) drummerWorkspaceActive.current = false;
  }), []);
  const [selectedSongId, setSelectedSongId] = useState(initialLibrary.selectedSongId);
  const [setlists, setSetlists] = useState<Setlist[]>(initialSetlists.setlists);
  const [savedSetlists, setSavedSetlists] = useState<Setlist[]>(() => cloneSong(initialSetlists.setlists));
  const [projects, setProjects] = useState<Project[]>(initialProjects.projects);
  const [savedProjects, setSavedProjects] = useState<Project[]>(() => cloneSong(initialProjects.projects));
  const [setlistProjectFilter, setSetlistProjectFilter] = useState<SetlistProjectFilter>(() => (
    loadSetlistProjectFilter(initialProjects.projects)
  ));
  const [showArchivedProjects, setShowArchivedProjects] = useState(false);
  const [projectPicker, setProjectPicker] = useState<{ mode: 'move' | 'copy'; setlistIds: string[] } | null>(null);
  const [creatingProjectShareLinkId, setCreatingProjectShareLinkId] = useState<string | null>(null);
  const [multiSelectedSetlistIds, setMultiSelectedSetlistIds] = useState<string[]>([]);
  const [joinedSetlists, setJoinedSetlists] = useState<JoinedSetlist[]>(initialWorkspace.joinedSetlists);
  const [joinedProjects, setJoinedProjects] = useState<JoinedProject[]>(initialWorkspace.joinedProjects ?? []);
  const [selectedSetlistId, setSelectedSetlistId] = useState<string | null>(initialSetlists.selectedSetlistId);
  const [localModeBannerDismissed, setLocalModeBannerDismissed] = useState(() => {
    try { return window.localStorage.getItem(LOCAL_MODE_BANNER_DISMISSED_KEY) === '1'; } catch { return false; }
  });
  const [allowDefaultSetlistSelection, setAllowDefaultSetlistSelection] = useState(true);
  const [selectedSetlistSongId, setSelectedSetlistSongId] = useState<string | null>(initialSetlists.selectedSetlistSongId);
  const startupSelectionRef = useRef({ songId: selectedSongId, setlistId: selectedSetlistId, entryId: selectedSetlistSongId });
  startupSelectionRef.current = { songId: selectedSongId, setlistId: selectedSetlistId, entryId: selectedSetlistSongId };


  const [librarySelectionIds, setSelectedLibrarySongIds] = useState<string[]>([]);
  const [isLyricsMode, setIsLyricsMode] = useState(false);
  const [isLyricsReading, setIsLyricsReading] = useState(false);
  const [isLyricsContinuous, setIsLyricsContinuous] = useState(true);
  const [lyricsBookSettings, setLyricsBookSettings] = useState(DEFAULT_LYRICS_BOOK_SETTINGS);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfToShare, setPdfToShare] = useState<File | null>(null);
  const [pdfExportProgress, setPdfExportProgress] = useState<PdfExportProgressState | null>(null);
  const [libraryActionMode, setLibraryActionMode] = useState<SongLibraryActionMode>('browse');
  const isLibraryEditing = libraryActionMode === 'manage';
  const isPickingShareSongs = libraryActionMode === 'share';
  const sharePickerHeading = useRef<HTMLHeadingElement>(null);
  const libraryHeaderActions = useRef<HTMLDivElement>(null);
  const restoreLibraryFocusAfterShare = useRef(false);
  const [libraryTitleEditingSongId, setLibraryTitleEditingSongId] = useState<string | null>(null);
  const [activeAppView, setActiveAppView] = useState<AppView>(() => {
    const view = new URLSearchParams(window.location.search).get('view');
    return view === 'about' || view === 'help' ? view : 'sheet';
  });
  // Auto-save is always on now (the toggle was removed). Kept as a constant so
  // the existing "auto-saved" hints and the auto-save effect read true.
  const isAutoSaveEnabled = true;
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(initialLibrary.lastSavedAt);
  const [highlightedSectionIds, setHighlightedSectionIds] = useState<string[]>([]);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [viewportWidth, setViewportWidth] = useState(() => (
    typeof window === 'undefined' ? DEFAULT_VIEWPORT_WIDTH : window.innerWidth
  ));
  const [viewportHeight, setViewportHeight] = useState(() => (
    typeof window === 'undefined' ? 800 : window.innerHeight
  ));
  // Distinguishes real laptop/desktop pointers (mouse/trackpad) from touch
  // tablets so the split-editor layout can engage at a smaller width on
  // desktops without affecting iPad-style touch devices.
  const [hasFinePointer, setHasFinePointer] = useState(() => (
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: fine)').matches
      : false
  ));
  const [isPerformanceMode, setIsPerformanceMode] = useState(false);
  const [isHandwriting, setIsHandwriting] = useState(false);
  useHandwritingSelectionGuard(isHandwriting && Boolean(authenticatedUser));
  const [isApplyingAppUpdate, setIsApplyingAppUpdate] = useState(false);
  const isPerformanceModeRef = useRef(isPerformanceMode);
  isPerformanceModeRef.current = isPerformanceMode;
  const [performanceTotalPages, setPerformanceTotalPages] = useState(1);
  const [performanceViewport, setPerformanceViewport] = useState({ width: viewportWidth, height: viewportHeight });
  const performanceSetlistRef = useRef<PerformanceSetlistHandle>(null);
  const syncPerformanceSelection = () => {
    const selectedId = performanceSetlistRef.current?.selectedId();
    if (selectedId) setSelectedSetlistSongId(selectedId);
  };
  const performanceFullscreen = usePerformanceFullscreen(() => {
    syncPerformanceSelection();
    setIsPerformanceMode(false);
  });
  const homeScreenInstall = useHomeScreenInstall(Capacitor.isNativePlatform());
  const [isHomeScreenGuideOpen, setIsHomeScreenGuideOpen] = useState(false);
  const [activeReferenceKind, setActiveReferenceKind] = useState<SongReferenceKind | null>(null);
  const [isSidebarPinned, setIsSidebarPinned] = useState(false);
  const sidebarLastTouchAtRef = useRef(-Infinity);
  const sidebarHandledTouchRef = useRef<EventTarget | null>(null);
  const [isSidebarHovered, setIsSidebarHovered] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(loadSidebarWidthPreference);
  const [isSidebarResizing, setIsSidebarResizing] = useState(false);
  const [browseLibraryQuery, setBrowseLibraryQuery] = useState('');
  const [sharePickerQuery, setSharePickerQuery] = useState('');
  const librarySearchQuery = isPickingShareSongs ? sharePickerQuery : browseLibraryQuery;
  const setLibrarySearchQuery = isPickingShareSongs ? setSharePickerQuery : setBrowseLibraryQuery;
  const [libraryScope, setLibraryScope] = useState<LibraryScope>('all');
  const [libraryFilters, setLibraryFilters] = useState<LibraryFilters>(EMPTY_LIBRARY_FILTERS);
  const [setlistSearchQuery, setSetlistSearchQuery] = useState('');
  const [isMobileSetlistToolsOpen, setIsMobileSetlistToolsOpen] = useState(false);
  const [setlistSongSearchQuery, setSetlistSongSearchQuery] = useState('');
  // Shared selection bag for the add-songs page. Repeated ids intentionally
  // represent duplicate additions of the same library song.
  const [setlistAddSongSelection, setSetlistAddSongSelection] = useState<string[]>([]);
  const setlistAddSongsResultsRef = useRef<HTMLDivElement>(null);
  const [setlistSortMode, setSetlistSortMode] = useState<SetlistSortMode>(loadSetlistSortPreference);
  const [showArchivedSetlists, setShowArchivedSetlists] = useState(false);
  const [librarySortMode, setLibrarySortMode] = useState<LibrarySortMode>(loadLibrarySortPreference);
  const [songTrashOpen, setSongTrashOpen] = useState(false);
  const [setlistPanelView, setSetlistPanelView] = useState<SetlistPanelView>('list');
  const [isSetlistSongSortMode, setIsSetlistSongSortMode] = useState(false);
  useEffect(() => { setIsSetlistSongSortMode(false); }, [selectedSetlistId, setlistPanelView]);
  const [legacyNavigation] = useState<SetlistNavigationLocation>(() => {
    let filter = setlistProjectFilter;
    try {
      const legacyProjectId = window.localStorage.getItem(SELECTED_PROJECT_STORAGE_KEY);
      filter = parseSetlistProjectFilter(window.localStorage.getItem(SETLIST_PROJECT_FILTER_STORAGE_KEY))
        ?? (legacyProjectId ? { kind: 'owned-project', projectId: legacyProjectId } : filter);
    } catch { /* Use the in-memory selection when storage is unavailable. */ }
    return {
      version: 1, workspaceMode, filter, view: 'list', parentFilter: filter,
      setlistId: selectedSetlistId, songId: selectedSetlistSongId
    };
  });
  const invitationTransition = useInvitationTransition();
  const [navigationLinkProjectId] = useState(() => new URLSearchParams(window.location.search).get('project'));
  const [navigationLinkSetlistId] = useState(() => (
    typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('setlist')
  ));
  const [setlistContextMenu, setSetlistContextMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const setlistContextTriggerRef = useRef<HTMLElement | null>(null);
  const [isCreateSetlistOpen, setIsCreateSetlistOpen] = useState(false);
  const [newSetlistName, setNewSetlistName] = useState('');
  const [newSetlistProjectId, setNewSetlistProjectId] = useState('');
  const [isSetlistActionsMenuOpen, setIsSetlistActionsMenuOpen] = useState(false);
  const [isToolbarOverflowMenuOpen, setIsToolbarOverflowMenuOpen] = useState(false);
  const [isGoogleAccountMenuOpen, setIsGoogleAccountMenuOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const sidebarInstantCloseRef = useRef(false);
  const mobileNavTriggerRef = useRef<HTMLButtonElement>(null);
  const previousNavOpen = useRef(false);
  React.useLayoutEffect(() => {
    if (isMobileNavOpen) sidebarInstantCloseRef.current = false;
    else if (previousNavOpen.current) mobileNavTriggerRef.current?.focus({ preventScroll: true });
    previousNavOpen.current = isMobileNavOpen;
  }, [isMobileNavOpen]);
  const [isMobileActionsSheetOpen, setIsMobileActionsSheetOpen] = useState(false);
  const [mobileActionsSection, setMobileActionsSection] = useState<'sheet' | 'settings'>('sheet');
  const [isMobileMetadataOpen, setIsMobileMetadataOpen] = useState(false);
  const [isKeyboardShortcutsOpen, setIsKeyboardShortcutsOpen] = useState(false);
  const [draggingSetlistSongId, setDraggingSetlistSongId] = useState<string | null>(null);
  const [dragOverSetlistSongId, setDragOverSetlistSongId] = useState<string | null>(null);
  const [googleUser, setGoogleUser] = useState<GoogleUserSession | null>(loadGoogleSession);
  const [googleAuthError, setGoogleAuthError] = useState<string | null>(null);
  const [authUiError, setAuthUiError] = useState<string | null>(null);
  const [authUiMessage, setAuthUiMessage] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<'saved' | 'syncing' | 'offline' | 'failed'>(cacheIdentityEligible ? 'offline' : 'saved');
  const [teamSaveFailure, setTeamSaveFailure] = useState<{ scope: string; detail: string } | null>(null);
  const [isLoadingCloudWorkspace, setIsLoadingCloudWorkspace] = useState(false);
  const [workspaceBootstrap, setWorkspaceBootstrap] = useState<{
    userId: string; libraryName: string | null; ready: boolean; error: string | null;
  } | null>(cacheIdentityEligible ? { userId: startupCache!.user.id, libraryName: startupCache!.library.name, ready: true, error: null } : null);
  const [workspaceBootstrapAttempt, setWorkspaceBootstrapAttempt] = useState(0);
  const [bootstrapRetryable, setBootstrapRetryable] = useState(false);
  const retryPendingSave = useRef<(() => void) | null>(null);
  const queuedEditSource = useRef<(Pick<WorkspaceSnapshot, 'songs' | 'setlists' | 'projects'> & {
    userId: string; libraryId: string | null; savedAt: number;
  }) | null>(null);
  const [cacheConnectionError, setCacheConnectionError] = useState<string | null>(null);
  const [cacheConnecting, setCacheConnecting] = useState(false);
  const [isImportPromptOpen, setIsImportPromptOpen] = useState(false);
  const [isImportingLocalWorkspace, setIsImportingLocalWorkspace] = useState(false);
  const [leavingSharedSetlistId, setLeavingSharedSetlistId] = useState<string | null>(null);
  const [leavingSharedProjectId, setLeavingSharedProjectId] = useState<string | null>(null);
  const leaveSharedRequest = useRef(false);
  const [removingMemberKey, setRemovingMemberKey] = useState<string | null>(null);
  const [selectedSetlistShareStatus, setSelectedSetlistShareStatus] = useState<ScopedSetlistShareStatus | null>(null);
  const [setlistShareStatusError, setSetlistShareStatusError] = useState(false);
  const [creatingSetlistShareLinkId, setCreatingSetlistShareLinkId] = useState<string | null>(null);
  const [isLoadingSetlistShareStatus, setIsLoadingSetlistShareStatus] = useState(false);
  const [selectedProjectShareStatus, setSelectedProjectShareStatus] = useState<ScopedProjectShareStatus | null>(null);
  const [projectMembersTargetId, setProjectMembersTargetId] = useState<string | null>(null);
  const [projectShareStatusError, setProjectShareStatusError] = useState(false);
  const [isLoadingProjectShareStatus, setIsLoadingProjectShareStatus] = useState(false);
  const [isRevokingSetlistShare, setIsRevokingSetlistShare] = useState(false);
  const [pendingShare, setPendingShare] = useState<{
    url: string;
    title: string;
    contactTarget?: { resourceType: ShareContactResourceType; resourceId: string };
  } | null>(null);
  const [isCreatingSongShare, setIsCreatingSongShare] = useState(false);
  const songShareInFlight = useRef(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [shareContacts, setShareContacts] = useState<ShareContact[]>([]);
  const contactScope = useRef<string | null>(null);
  const [isLoadingShareContacts, setIsLoadingShareContacts] = useState(false);
  const [isSharingToContacts, setIsSharingToContacts] = useState(false);
  const [cloudLibraries, setCloudLibraries] = useState<CloudLibrarySummary[]>(cacheIdentityEligible ? startupCache!.libraries : []);
  const [activeLibraryId, setActiveLibraryId] = useState<string | null>(cacheIdentityEligible ? startupCache!.library.id : null);
  const [workspaceOwnerId, setWorkspaceOwnerId] = useState<string | null>(cacheIdentityEligible ? startupCache!.user.id : null);
  useLayoutEffect(() => {
    resourceOpenSequence.current += 1;
  }, [workspaceMode, setlistPanelView, selectedSetlistId, setlistProjectFilter, activeLibraryId]);
  const setlistOpening = useSetlistOpening(`${authenticatedUser?.id ?? 'local'}:${activeLibraryId ?? 'local'}:${workspaceMode}`);
  const [isSwitchingLibrary, setIsSwitchingLibrary] = useState(false);
  const [activeCloudMutationCount, setActiveCloudMutationCount] = useState(0);
  const [teamManagement, setTeamManagement] = useState<TeamManagementSnapshot | null>(null);
  const teamManagementRequestRef = useRef(0);
  const [teamManagementError, setTeamManagementError] = useState<string | null>(null);
  const [pendingTeamInvites, setPendingTeamInvites] = useState<PendingTeamInvite[]>([]);
  const [pendingTeamInviteActionId, setPendingTeamInviteActionId] = useState<string | null>(null);
  const [isTeamManagementOpen, setIsTeamManagementOpen] = useState(false);
  const [observerRequest, setObserverRequest] = useState<{ userId: string; libraryId: string } | null>(null);
  const [ownerActionBusy, setOwnerActionBusy] = useState(false);
  const [isLoadingTeamManagement, setIsLoadingTeamManagement] = useState(false);
  const [isWorkspacePanelOpen, setIsWorkspacePanelOpen] = useState(false);
  const workspaceSwitcherRef = useRef<HTMLDivElement>(null);
  const workspaceSwitcherTriggerRef = useRef<HTMLButtonElement>(null);
  const closeWorkspaceSwitcher = React.useCallback(() => setIsWorkspacePanelOpen(false), []);
  useWorkspaceSwitcherDismiss({ open: isWorkspacePanelOpen, rootRef: workspaceSwitcherRef,
    triggerRef: workspaceSwitcherTriggerRef, onClose: closeWorkspaceSwitcher,
    contextKey: JSON.stringify([activeLibraryId, workspaceMode, setlistPanelView, serializeSetlistProjectFilter(setlistProjectFilter),
      selectedSetlistId, selectedSetlistSongId, selectedSongId]) });
  const [isCreateTeamOpen, setIsCreateTeamOpen] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const [isCreatingTeam, setIsCreatingTeam] = useState(false);
  const [isImportingPersonalSongs, setIsImportingPersonalSongs] = useState(false);
  const [isTeamSongImportOpen, setIsTeamSongImportOpen] = useState(false);
  const [teamSongImportContext, setTeamSongImportContext] = useState<{ sourceLibraryId: string; targetLibraryId: string; copyOnly: boolean; initialIds: string[] } | null>(null);
  const teamSongImportContextRef = useRef(teamSongImportContext);
  teamSongImportContextRef.current = isTeamSongImportOpen ? teamSongImportContext : null;
  const teamImportLibrariesRef = useRef(cloudLibraries);
  teamImportLibrariesRef.current = cloudLibraries;
  const [personalImportSongs, setPersonalImportSongs] = useState<StoredSong[]>([]);
  const [isLoadingPersonalImportSongs, setIsLoadingPersonalImportSongs] = useState(false);
  const [teamLibraryUpdatePending, setTeamLibraryUpdatePending] = useState(false);
  const [isRefreshingTeamLibrary, setIsRefreshingTeamLibrary] = useState(false);
  const [teamInviteEmail, setTeamInviteEmail] = useState('');
  const [teamInviteRole, setTeamInviteRole] = useState<Exclude<LibraryRole, 'owner'>>(DEFAULT_TEAM_INVITE_ROLE);
  const [isCreatingTeamInvite, setIsCreatingTeamInvite] = useState(false);
  const [updatingTeamMemberUserId, setUpdatingTeamMemberUserId] = useState<string | null>(null);
  const [teamInviteShareUrl, setTeamInviteShareUrl] = useState<string | null>(null);
  const [teamFeatureError, setTeamFeatureError] = useState<string | null>(null);
  const setlistShareStatusGenerationRef = useRef(0);
  const projectShareStatusGenerationRef = useRef(0);
  const selectedSetlistForShareRef = useRef<string | null>(null);
  const selectedProjectForShareRef = useRef<string | null>(null);
  const assignmentAccessRefreshGenerationRef = useRef(0);
  const libraryTransitionOwnerRef = useRef<symbol | null>(null);
  const switchCloudLibraryHandlerRef = useRef<((libraryId: string, decision?: 'save' | 'discard', target?: SharedResourceTarget) => Promise<void>) | null>(null);
  const workspacePersistenceInFlightRef = useRef<Promise<void> | null>(null);
  const confirmedLibraryIds = useRef<Set<string> | null>(null);
  const revokedLibraryIdsRef = useRef(new Set<string>());
  const cloudMutationCountRef = useRef(0);
  const beginCloudMutation = () => {
    cloudMutationCountRef.current += 1;
    setActiveCloudMutationCount(cloudMutationCountRef.current);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      cloudMutationCountRef.current = Math.max(0, cloudMutationCountRef.current - 1);
      setActiveCloudMutationCount(cloudMutationCountRef.current);
    };
  };
  const [teamSourceStatuses, setTeamSourceStatuses] = useState<Record<string, {
    latestUpdatedAt?: number;
    missing?: boolean;
    error?: string;
    isLoading?: boolean;
  }>>({});
  const performanceOverlayRef = useRef<HTMLDivElement>(null);
  const appViewportRef = useAppViewport(performanceOverlayRef, isPerformanceMode);
  const previewRef = React.useRef<HTMLDivElement>(null);
  const [chordPlayback, setChordPlayback] = useState<ChordPlayback | null>(null);
  const [practicePlaying, setPracticePlaying] = useState(false);
  const [readerAuditionOpen, setReaderAuditionOpen] = useState(false);
  const lastReaderEdit = useRef<{ identity: string; sectionIndex: number; barIndex: number; barId: string } | null>(null);
  const [readerAuditionHost, setReaderAuditionHost] = useState<HTMLSpanElement | null>(null);
  const mobileMetadataRef = React.useRef<HTMLDivElement>(null);
  const previewCanvasRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const previewZoomLabelRef = useRef<HTMLButtonElement>(null);
  const skipNextActiveSectionPreviewScrollRef = useRef(false);
  const mobileWysiwygKeyboardProxyInputRef = useRef<HTMLInputElement>(null);
  const setlistActionsMenuRef = useRef<HTMLDivElement>(null);
  const toolbarOverflowMenuRef = useRef<HTMLDivElement>(null);
  const googleAccountMenuRef = useRef<HTMLDivElement>(null);
  const importLibraryInputRef = useRef<HTMLInputElement>(null);
  const googleSignInRef = useRef<HTMLDivElement>(null);
  const googleIdentityInitializedRef = useRef(false);
  const setlistLongPressHandledRef = useRef(false);
  const mobileLongPressRef = useRef<{ kind: 'song' | 'setlist'; id: string; x: number; y: number } | null>(null);
  const mobileLongPressTimerRef = useRef<number | null>(null);
  const mobileLongPressTriggeredRef = useRef(false);
  const pendingPreviewTransitionRef = useRef<(() => void) | null>(null);
  // When a section/chord of a *non-selected* setlist song is clicked in the
  // preview, we first switch the focused setlist song (async) and stash the
  // desired editor target here so it can be applied once that song is active.
  const pendingSetlistElementFocusRef = useRef<{
    itemId: string;
    sectionId: string | null;
    sIdx: number;
    bIdx: number;
    field: ChordSheetElementField;
    target?: ChordSheetElementTarget;
  } | null>(null);
  const previewDragStateRef = useRef<PreviewDragState | null>(null);
  const previewPinchActiveRef = useRef(false);
  const previewMeasureViewportRef = useRef<(() => void) | null>(null);
  const previewScaleCleanupFrameRef = useRef<number | null>(null);
  const previewSuppressClickTimeoutRef = useRef<number | null>(null);
  const skipNextSetlistPreviewAutoScrollRef = useRef(false);
  const preserveSetlistPreviewSelectionUntilRef = useRef(0);
  // Whether the setlist preview pane is scrolled down far enough to show the
  // "back to top" button (the preview can be a tall stack of songs).
  const [showPreviewBackToTop, setShowPreviewBackToTop] = useState(false);
  const pdfExportCancelRequestedRef = useRef(false);
  const suppressPreviewClickRef = useRef(false);
  const performanceKeyboardCaptureRef = useRef<HTMLInputElement>(null);
  const lyricsReadingPositions = useRef(new Map<string, ReadingAnchor | 'last'>());
  const performanceLyricsRef = useRef<LyricsReaderHandle>(null);
  const performanceSheetRef = useRef<HTMLDivElement>(null);
  const performanceTranslatorRef = useRef<HTMLDivElement>(null);
  const performancePageIndexRef = useRef(0);
  const performancePageOffsetsRef = useRef<number[]>([]);
  const performanceNavigationHintRef = useRef<HTMLDivElement>(null);
  const dismissPerformanceNavigationHint = usePerformanceNavigationHint(isPerformanceMode && !isHandwriting, performanceNavigationHintRef);
  const performanceKeyGateRef = useRef(createPerformanceKeyGate());
  const revealPerformanceChrome = usePerformanceChrome(isPerformanceMode, performanceOverlayRef);
  const autoSaveTimeoutRef = useRef<number | null>(null);
  const cloudRepositoryRef = useRef<ReturnType<typeof createCloudRepository> | null>(null);
  const [previewBaseScale, setPreviewBaseScale] = useState(1);
  const [previewZoom, setPreviewZoom] = useState(1);
  const [previewLayoutViewport, setPreviewLayoutViewport] = useState({ width: PREVIEW_TARGET_WIDTH, height: 1123 });
  const [previewPan, setPreviewPan] = useState({ left: 0, top: 0, extraWidth: 0, extraHeight: 0 });
  const [previewViewportWidth, setPreviewViewportWidth] = useState(PREVIEW_TARGET_WIDTH);
  const [previewViewportHeight, setPreviewViewportHeight] = useState(1123);
  const [previewPageHeight, setPreviewPageHeight] = useState(PREVIEW_PAGE_HEIGHT);
  const [sheetMetrics, setSheetMetrics] = useState({ width: PREVIEW_TARGET_WIDTH, height: 1123 });
  const [isPreviewDragging, setIsPreviewDragging] = useState(false);
  const logoSrc = `${import.meta.env.BASE_URL}logo.svg`;
  const copy = getUiCopy(language);
  const googleClientId = '';
  const showGoogleAuth = false;
  const isAuthenticated = Boolean(authenticatedUser && (session || usingStartupCache));
  const isCloudMode = isAuthenticated && Boolean(cloudRepositoryRef.current || authenticatedUser);
  const guitaristMode = useGuitaristMode(isAuthenticated ? effectiveUser : null);
  const setlistCapoResolutionOptions = React.useMemo(
    () => ({ includeSharedCapo: !isCloudMode, guitaristMode: guitaristMode.enabled }),
    [isCloudMode, guitaristMode.enabled]
  );
  const activeCloudLibrary = cloudLibraries.find((library) => library.id === activeLibraryId)
    ?? cloudLibraries.find((library) => library.kind === 'personal')
    ?? null;
  const personalCloudLibrary = cloudLibraries.find((library) => library.kind === 'personal') ?? null;
  const workspaceLibraryButtons = cloudLibraries.length > 0
    ? cloudLibraries
    : isAuthenticated
      ? [{
          id: activeLibraryId ?? 'personal-placeholder',
          name: language === 'zh' ? '個人區' : 'Personal',
          kind: 'personal' as const,
          ownerUserId: authenticatedUser?.id ?? '',
          role: 'owner' as const,
          createdAt: new Date(0).toISOString(),
          updatedAt: new Date(0).toISOString()
        }]
      : [];
  const isTeamWorkspace = activeCloudLibrary?.kind === 'team';
  const activeLibraryRole = usingStartupCache ? 'viewer' : activeCloudLibrary?.role ?? 'owner';
  const activeLibraryIdRef = useRef(activeLibraryId);
  useEffect(() => {
    activeLibraryIdRef.current = activeLibraryId;
  }, [activeLibraryId]);
  React.useLayoutEffect(() => {
    if (!isSwitchingLibrary) return;
    const bodyAlreadyInert = document.body.hasAttribute('inert');
    document.body.setAttribute('inert', '');
    return () => {
      if (!bodyAlreadyInert) {
        document.body.removeAttribute('inert');
      }
    };
  }, [isSwitchingLibrary]);
  const activeLibraryRoleRef = useRef(activeLibraryRole);
  activeLibraryRoleRef.current = activeLibraryRole;
  const canEditTeamSongs = !usingStartupCache && (!isTeamWorkspace || TEAM_EDIT_ROLES.has(activeLibraryRole));
  const personalCopyTeams = cloudLibraries.filter(library => library.kind === 'team' && TEAM_EDIT_ROLES.has(library.role));
  const canCopyPersonalSongsToTeam = !usingStartupCache && !isTeamWorkspace && activeCloudLibrary?.kind === 'personal'
    && Boolean(cloudRepositoryRef.current) && personalCopyTeams.length > 0;
  const inSongTrash = songTrashOpen && canEditTeamSongs;
  useEffect(() => { setSongTrashOpen(false); }, [activeLibraryId, authenticatedUser?.id, workspaceMode]);
  const userLibrarySongs = React.useMemo(() => songs.filter(item => !isLocalOnlySymbolTestSong(item)), [songs]);
  const hasSongs = userLibrarySongs.some(item => !item.archivedAt);
  const linkedTeamSourceSignature = React.useMemo(
    () => songs
      .filter((item) => item.teamSource)
      .map((item) => `${item.id}:${item.teamSource?.libraryId}:${item.teamSource?.songId}:${item.teamSource?.updatedAt}`)
      .join('|'),
    [songs]
  );
  const canCreateTeamSetlists = !usingStartupCache && (!isTeamWorkspace || isTeamAdministrator(activeLibraryRole));
  const canManageActiveTeam = isTeamWorkspace && isTeamAdministrator(activeLibraryRole);
  // Keep the create-team form collapsed by default so it never permanently
  // compresses the sidebar; it only expands when the user opens it explicitly.
  const shouldShowCreateTeamForm = isCreateTeamOpen;
  const song = userLibrarySongs.find((item) => item.id === selectedSongId && !item.archivedAt)
    ?? userLibrarySongs.find((item) => !item.archivedAt)
    ?? EMPTY_LIBRARY_PREVIEW_SONG;
  const libraryIsDirty = React.useMemo(() => serializeSongLibrary(songs) !== serializeSongLibrary(savedSongs), [songs, savedSongs]);
  const workspaceIsDirty = React.useMemo(() => hasUnsavedWorkspaceChanges(
    { songs, setlists, projects }, { songs: savedSongs, setlists: savedSetlists, projects: savedProjects }
  ), [songs, setlists, projects, savedSongs, savedSetlists, savedProjects]);
  const workspaceChanges = React.useMemo(() => pendingWorkspaceSwitch ? getWorkspaceChanges(
    { songs, setlists, projects }, { songs: savedSongs, setlists: savedSetlists, projects: savedProjects }, language
  ) : [], [pendingWorkspaceSwitch, songs, setlists, projects, savedSongs, savedSetlists, savedProjects, language]);
  const previewDraftChange = React.useMemo(() => {
    if (!previewEditSession?.dirty) return null;
    const list = setlists.find(item => item.songs.some(entry => entry.id === previewEditSession.previewIdentity));
    return {
      location: list ? (language === 'zh' ? `歌單「${list.name || copy.untitledSetlist}」` : `Setlist “${list.name || copy.untitledSetlist}”`) : (language === 'zh' ? '歌曲庫' : 'Song library'),
      name: previewEditSession.draftSong.title || copy.untitledSong,
      detail: describeScoreChanges(previewEditSession.baseSong, previewEditSession.draftSong, language)
    };
  }, [previewEditSession, setlists, language, copy.untitledSetlist, copy.untitledSong]);
  const workspaceSwitchChanges = previewDraftChange
    ? [...workspaceChanges.filter(change => change.location !== previewDraftChange.location || change.name !== previewEditSession?.baseSong.title), {
      ...previewDraftChange,
      detail: [...new Set([
        ...workspaceChanges.filter(change => change.location === previewDraftChange.location && change.name === previewEditSession?.baseSong.title).flatMap(change => change.detail.split(language === 'zh' ? '、' : ', ')),
        ...previewDraftChange.detail.split(language === 'zh' ? '、' : ', ')
      ])].join(language === 'zh' ? '、' : ', ')
    }] : workspaceChanges;
  const teamDraft = useTeamWorkspaceDraft({
    userId: authenticatedUser?.id, libraryId: activeLibraryId, enabled: isTeamWorkspace && workspaceOwnerId === authenticatedUser?.id,
    loading: isLoadingCloudWorkspace || isSwitchingLibrary || usingStartupCache,
    dirty: workspaceIsDirty,
    workspace: { songs, setlists, projects },
    baseline: { songs: savedSongs, setlists: savedSetlists, projects: savedProjects },
  });
  React.useLayoutEffect(() => {
    setRecoverySnapshot({ version: 1, exportedAt: Date.now(), songs, setlists, projects, previewEditSession });
  }, [songs, setlists, projects, previewEditSession]);
  useEffect(() => () => setRecoverySnapshot(null), []);

  const workspaceIsDirtyRef = useRef(workspaceIsDirty);
  workspaceIsDirtyRef.current = workspaceIsDirty;
  const previewEditSessionRef = useRef(previewEditSession);
  previewEditSessionRef.current = previewEditSession;
  const teamDraftsAwaitingReview = useRef(new Set<string>());
  const teamSaveScope = isTeamWorkspace && authenticatedUser && activeLibraryId
    ? JSON.stringify([authenticatedUser.id, activeLibraryId]) : null;
  const [teamRetry, setTeamRetry] = useState<TeamDraft | null>(null);
  const [teamRetryWake, setTeamRetryWake] = useState(0);
  const retrySession = useRef(0);
  useLayoutEffect(() => {
    retrySession.current++;
    return () => { retrySession.current++; };
  }, [teamSaveScope]);
  const teamRetryAttempt = useRef(0);
  const retrySnapshot = useRef({ scope: teamSaveScope, songs, setlists, projects, savedSongs, savedSetlists, savedProjects, pending: teamDraft.pending });
  retrySnapshot.current = { scope: teamSaveScope, songs, setlists, projects, savedSongs, savedSetlists, savedProjects, pending: teamDraft.pending };
  const retryDraft = teamRetry && teamSaveScope === JSON.stringify([teamRetry.userId, teamRetry.libraryId]) ? teamRetry : null;
  const heldRetry = useRef<string | null>(null);
  const conflictScope = useRef<string | null>(null);
  const reviewedSave = useRef<TeamDraft | null>(null);
  useEffect(() => {
    setTeamRetry(draft => draft && teamSaveScope === JSON.stringify([draft.userId, draft.libraryId]) ? draft : null);
    teamRetryAttempt.current = 0;
  }, [teamSaveScope]);
  const recoveredRetry = teamDraft.pending?.retryOnReconnect && heldRetry.current !== teamSaveScope ? teamDraft.pending : null;
  const activeRetry = recoveredRetry ?? retryDraft;
  const queueTeamRetry = (draft: TeamDraft) => {
    if (retrySnapshot.current.scope !== JSON.stringify([draft.userId, draft.libraryId])) return;
    heldRetry.current = null;
    teamDraftsAwaitingReview.current.add(retrySnapshot.current.scope);
    setTeamRetry(existing => existing?.userId === draft.userId && existing.libraryId === draft.libraryId ? existing : draft);
    void setTeamDraftRetry(draft, true, draft).catch(() => undefined);
  };
  const reportedOfflineScope = useRef<string | null>(null);
  const recordTeamOffline = () => {
    if (!teamSaveScope || !authenticatedUser || !activeLibraryId || reportedOfflineScope.current === teamSaveScope) return;
    reportedOfflineScope.current = teamSaveScope;
    recordTeamSaveDiagnostic(authenticatedUser.id, activeLibraryId, { name: 'OfflineError' });
  };
  const rememberOfflineTeamDraft = useStableEvent(() => {
    if (teamSaveScope && (workspaceIsDirtyRef.current || previewEditSessionRef.current?.dirty
      || previewMetaEditTarget || workspacePersistenceInFlightRef.current)) {
      recordTeamOffline();
      const firstOfflineEdit = !teamDraftsAwaitingReview.current.has(teamSaveScope);
      teamDraftsAwaitingReview.current.add(teamSaveScope);
      if (isAutoSaveEnabled && firstOfflineEdit && workspaceIsDirty && authenticatedUser && activeLibraryId && !teamDraft.pending) {
        const backup = teamDraft.checkpoint(authenticatedUser.id, activeLibraryId);
        if (backup) void backup.then(queueTeamRetry, () => queueTeamRetry(compactTeamDraft({ version: 2,
          userId: authenticatedUser.id, libraryId: activeLibraryId, savedAt: Date.now(),
          workspace: { songs, setlists, projects }, baseline: { songs: savedSongs, setlists: savedSetlists, projects: savedProjects } })));
      }
    }
  });
  useLayoutEffect(() => {
    if (!networkOnline) rememberOfflineTeamDraft();
    else reportedOfflineScope.current = null;
    window.addEventListener('offline', rememberOfflineTeamDraft);
    return () => window.removeEventListener('offline', rememberOfflineTeamDraft);
  }, [networkOnline, teamSaveScope, workspaceIsDirty, previewEditSession?.dirty, previewMetaEditTarget, rememberOfflineTeamDraft]);
  const songsRef = useRef(songs);
  songsRef.current = songs;
  const setlistsRef = useRef(setlists);
  setlistsRef.current = setlists;
  const [libraryRefreshVersion, setLibraryRefreshVersion] = useState(0);
  const [librarySongRefreshVersion, setLibrarySongRefreshVersion] = useState(0);
  // Preview metadata has local input drafts before it changes the workspace.
  // Keep the same protection as bar/section quick-edit sessions from open to close.
  const isPreviewEditingActive = Boolean(previewEditSession || previewMetaEditTarget);
  const previewEditingActiveRef = useRef(isPreviewEditingActive);
  previewEditingActiveRef.current = isPreviewEditingActive;
  const songPresence = useSongEditingPresence({
    libraryId: activeLibraryId,
    user: authenticatedUser,
    enabled: isCloudMode && !usingStartupCache && isTeamWorkspace && workspaceOwnerId === authenticatedUser?.id
      && !isLoadingCloudWorkspace && !isSwitchingLibrary,
    editingSongId: workspaceMode === 'songs' && canEditTeamSongs && activeAppView === 'sheet' && !isPerformanceMode
      ? isLibraryEditing ? libraryTitleEditingSongId : (isPreviewEditingActive) ? song.id : null
      : null
  });
  const songEditorsById = React.useMemo(() => {
    const grouped = new Map<string, typeof songPresence.editors>();
    for (const editor of songPresence.editors) grouped.set(editor.songId, [...(grouped.get(editor.songId) ?? []), editor]);
    return grouped;
  }, [songPresence.editors]);
  // Personal libraries also receive writes from another device signed into
  // this account. Team membership/assignment reconciliation stays separate.
  useEffect(() => {
    const repository = cloudRepositoryRef.current;
    if (!isCloudMode || usingStartupCache || !repository || !authenticatedUser?.id
        || isTeamWorkspace || !activeLibraryId || workspaceOwnerId !== authenticatedUser.id
        || isLoadingCloudWorkspace || isSwitchingLibrary) return;
    return repository.subscribeToLibraryChanges(activeLibraryId, kind => {
      if (kind === 'songs') setLibrarySongRefreshVersion(version => version + 1);
      else if (kind === 'setlists' || kind === 'projects') setLibraryRefreshVersion(version => version + 1);
    });
  }, [isCloudMode, usingStartupCache, authenticatedUser?.id, isTeamWorkspace, activeLibraryId,
    workspaceOwnerId, isLoadingCloudWorkspace, isSwitchingLibrary]);

  const libraryWorkspaceRefreshFailed = useLibraryWorkspaceRefresh({
    repository: cloudRepositoryRef.current,
    scope: `${authenticatedUser?.id ?? ''}:${activeLibraryId ?? ''}`,
    libraryId: activeLibraryId,
    refreshCollections: true,
    collectionRefreshMs: isTeamWorkspace ? 15000 : 5000,
    refreshVersion: libraryRefreshVersion,
    songRefreshVersion: librarySongRefreshVersion,
    enabled: isCloudMode && !usingStartupCache && workspaceOwnerId === authenticatedUser?.id
      && !isLoadingCloudWorkspace && !isSwitchingLibrary,
    paused: isPreviewEditingActive || workspaceIsDirty || activeCloudMutationCount > 0 || syncStatus === 'syncing'
      || (isTeamWorkspace && (isLibraryEditing))
      || Boolean(previewEditSession?.dirty) || Boolean(draggingSetlistSongId)
      || (isTeamWorkspace && !teamDraft.ready) || Boolean(teamDraft.pending) || Boolean(teamDraft.error),
    workspace: { songs, setlists, projects },
    onRefreshFailure: !isTeamWorkspace || (workspaceMode === 'songs' && !teamLibraryUpdatePending)
      ? notifyCloudRefreshFailure : undefined,
    canApply: () => {
      if (workspacePersistenceInFlightRef.current || cloudMutationCountRef.current > 0
          || libraryTransitionOwnerRef.current || workspaceIsDirtyRef.current
          || previewEditingActiveRef.current) return false;
      return true;
    },
    hasPendingSync: !isTeamWorkspace && authenticatedUser && activeLibraryId
      ? () => hasPendingSync({ userId: authenticatedUser.id, libraryId: activeLibraryId }) : undefined,
    onUpdate: (remote) => {
      const nextSongs = remote.songs.filter(song => !isLocalOnlySymbolTestSong(song));
      // Advance the visible data and its saved baseline together. Otherwise
      // auto-save would interpret remote changes as local edits and write back.
      if (JSON.stringify(nextSongs) !== JSON.stringify(songs)) {
        setSongs(nextSongs);
        setSavedSongs(nextSongs);


        setTeamLibraryUpdatePending(false);
      }
      if (JSON.stringify(remote.setlists) !== JSON.stringify(setlists)) {
        setSetlists(remote.setlists);
        setSavedSetlists(remote.setlists);

      }
      if (JSON.stringify(remote.projects) !== JSON.stringify(projects)) {
        setProjects(remote.projects);
        setSavedProjects(remote.projects);
      }
      setLastSavedAt(remote.lastSavedAt);
    }
  });
  const teamLibraryReloadIsUnsafe = libraryIsDirty || isPreviewEditingActive;
  const teamLibraryReloadIsUnsafeRef = useRef(teamLibraryReloadIsUnsafe);
  teamLibraryReloadIsUnsafeRef.current = teamLibraryReloadIsUnsafe;
  const teamLibraryRefreshGenerationRef = useRef(0);
  const isSheetView = activeAppView === 'sheet';
  const isSetlistMode = workspaceMode === 'setlists';
  const isPhoneViewport = viewportWidth < PHONE_VIEWPORT_BREAKPOINT;
  const previewEditorUserAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent || '';
  const previewEditorPlatform = typeof navigator === 'undefined' ? '' : navigator.platform || '';
  const previewEditorTouchPoints = typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints || 0;
  const previewEditorIsPhoneDevice = /iPhone|iPod|Android.*Mobile/i.test(previewEditorUserAgent);
  const performanceLayout = getPerformanceLayout(
    performanceViewport.width, performanceViewport.height, performanceTotalPages, previewEditorIsPhoneDevice
  );
  const { columns: performanceColumns, scale: performanceScale } = performanceLayout;
  const performanceSpreadStart = getPerformanceSpreadStart(performancePageIndexRef.current, performanceTotalPages, performanceColumns);
  const isStandaloneDisplay = homeScreenInstall.isStandalone;
  const homeScreenDevice = /iPad/i.test(previewEditorUserAgent)
    || (previewEditorPlatform === 'MacIntel' && previewEditorTouchPoints > 1) ? 'ipad' : 'iphone';
  const openHomeScreenGuide = () => {
    setIsToolbarOverflowMenuOpen(false);
    setIsMobileActionsSheetOpen(false);
    setIsHomeScreenGuideOpen(true);
  };
  const homeScreenInstallMenuItem = homeScreenInstall.shouldShowInstallGuide ? (
    <button type="button" data-home-screen-entry onClick={openHomeScreenGuide}
      className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold text-gray-600 transition-colors hover:bg-gray-50 hover:text-indigo-700 dark:text-[color:var(--color-text-muted)] dark:hover:bg-[color:var(--color-surface)]">
      <Download size={16} />
      <span>{language === 'zh' ? '加入主畫面' : 'Add to Home Screen'}</span>
    </button>
  ) : null;
  const previewEditorDeviceLayout = resolvePreviewEditorDeviceLayout({
    viewportWidth,
    maxTouchPoints: previewEditorTouchPoints,
    hasCoarsePointer: typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : false,
    isPhoneDevice: previewEditorIsPhoneDevice,
    isKnownTabletDevice: /iPad/i.test(previewEditorUserAgent)
      || (/Macintosh/i.test(previewEditorUserAgent) && previewEditorPlatform === 'MacIntel' && previewEditorTouchPoints > 1)
      || (Capacitor.getPlatform() === 'ios' && !previewEditorIsPhoneDevice && viewportWidth >= PHONE_VIEWPORT_BREAKPOINT)
  });
  const mobileActionsContentRef = useRef<HTMLDivElement>(null);
  const mobileWorkspaceContentRef = useRef<HTMLDivElement>(null);
  useContentSwitchMotion(mobileActionsContentRef, mobileActionsSection, isPhoneViewport && isMobileActionsSheetOpen);
  useContentSwitchMotion(mobileWorkspaceContentRef, workspaceMode, isPhoneViewport && isMobileNavOpen);
  const mobileMetadataMotion = useBottomSheetMotion(mobileMetadataRef, isPhoneViewport && isMobileMetadataOpen, () => {
    commitFocusedCreditName(mobileMetadataRef.current);
    setIsMobileMetadataOpen(false);
  });
  useModalFocus(isPhoneViewport && isMobileMetadataOpen && mobileMetadataMotion.mounted, mobileMetadataRef);
  useModalScrollLock(
    (isPhoneViewport && (isMobileActionsSheetOpen || isMobileMetadataOpen))
      || (previewEditorDeviceLayout !== 'desktop' && Boolean(previewMetaEditTarget)
        && previewMetaEditTarget?.field !== 'performanceKey'),
    previewRef
  );
  const isSidebarExpanded = isPhoneViewport ? isMobileNavOpen : (isSidebarPinned || isSidebarHovered);
  const usesOverlaySidebar = viewportWidth < SIDEBAR_OVERLAY_BREAKPOINT;
  const collapsedSidebarWidth = isPhoneViewport ? 0 : COLLAPSED_SIDEBAR_WIDTH;
  const phoneSidebarMaxWidth = Math.max(240, viewportWidth - 12);
  const phoneSidebarMinWidth = Math.min(320, phoneSidebarMaxWidth);
  const phoneSidebarPreferredWidth = Math.max(
    phoneSidebarMinWidth,
    Math.min(phoneSidebarMaxWidth, Math.floor(viewportWidth * 0.92))
  );
  const responsiveSidebarMinWidth = isPhoneViewport
    ? phoneSidebarPreferredWidth
    : MIN_EXPANDED_SIDEBAR_WIDTH;
  const responsiveSidebarMaxWidth = isPhoneViewport
    ? phoneSidebarPreferredWidth
    : usesOverlaySidebar
      ? Math.min(Math.max(Math.floor(viewportWidth * 0.86), responsiveSidebarMinWidth), 420)
      : MAX_EXPANDED_SIDEBAR_WIDTH;
  const resolvedSidebarWidth = Math.max(
    responsiveSidebarMinWidth,
    Math.min(responsiveSidebarMaxWidth, sidebarWidth)
  );
  // Hover is a temporary peek, not a workspace resize. Only a pinned desktop
  // sidebar reserves space; overlay navigation leaves the reading canvas still.
  const sidebarReservesSpace = !usesOverlaySidebar && isSidebarPinned;
  const sidebarShellWidth = sidebarReservesSpace ? resolvedSidebarWidth : collapsedSidebarWidth;
  const sidebarMotionDuration = isSidebarResizing || uiMotion.instant || reducedPreferenceChanged || (isPhoneViewport && !isMobileNavOpen && sidebarInstantCloseRef.current)
    ? 0 : uiMotion.reduced ? 0.125 : isPhoneViewport
      ? (isSidebarExpanded ? 0.24 : 0.2)
      : (isSidebarExpanded ? 0.2 : 0.16);
  const sidebarShellTarget = !isPhoneViewport || uiMotion.reduced || isMobileNavOpen
    ? 'translate3d(calc(0% - 0px), 0, 0)' : 'translate3d(calc(-100% - 24px), 0, 0)';
  const sidebarContentTarget = isPhoneViewport || uiMotion.reduced || isSidebarExpanded
    ? 'translate3d(0%, 0, 0)' : 'translate3d(-100%, 0, 0)';
  const sidebarShellOpacity = !isPhoneViewport || isMobileNavOpen || !uiMotion.reduced ? 1 : 0;
  const sidebarContentOpacity = isPhoneViewport || isSidebarExpanded ? 1 : 0;
  const sidebarShellMotion = useAnimationControls();
  const sidebarContentMotion = useAnimationControls();
  React.useLayoutEffect(() => {
    const shell = { transform: sidebarShellTarget, opacity: sidebarShellOpacity };
    const content = { transform: sidebarContentTarget, opacity: sidebarContentOpacity };
    if (sidebarMotionDuration === 0) {
      // Duration alone cannot interrupt an unchanged target. Keep Motion's owned
      // values (and native animations), but explicitly stop before snapping.
      sidebarShellMotion.stop(); sidebarContentMotion.stop();
      sidebarShellMotion.set(shell); sidebarContentMotion.set(content);
      return;
    }
    const transition = { duration: sidebarMotionDuration, ease: UI_DRAWER_EASE, transform: { duration: uiMotion.reduced ? 0 : sidebarMotionDuration, ease: UI_DRAWER_EASE } };
    void sidebarShellMotion.start({ ...shell, transition });
    void sidebarContentMotion.start({ ...content, transition: isPhoneViewport ? { duration: 0 } : transition });
  }, [sidebarShellMotion, sidebarContentMotion, sidebarShellTarget, sidebarContentTarget, sidebarShellOpacity, sidebarContentOpacity, sidebarMotionDuration, uiMotion.reduced, isPhoneViewport]);
  const isPhoneSetlistDrawer = isPhoneViewport && isSetlistMode;
  const mainViewportWidth = Math.max(0, viewportWidth - sidebarShellWidth);
  const denseDesktopHeaderMinMain = hasFinePointer ? 1024 : 1200;
  const usesDenseDesktopHeader = isSheetView && mainViewportWidth >= denseDesktopHeaderMinMain;
  const usesTabletHeader = isSheetView && !isPhoneViewport && !usesDenseDesktopHeader;
  const tabletActionLabels = usesTabletHeader || (!isPhoneViewport && !hasFinePointer);
  const { ref: toolbarActionLabelsRef, showLabels: measuredActionLabels } = useToolbarActionLabels(
    usesDenseDesktopHeader && !tabletActionLabels, `${usesDenseDesktopHeader}:${language}:${workspaceMode}`
  );
  const toolbarActionLabelsVisible = tabletActionLabels || measuredActionLabels;
  const isToolbarSecondaryCollapsed = mainViewportWidth < 1240;
  const toolbarPrimaryGridClassName = mainViewportWidth < 1040
    ? 'grid-cols-4'
    : mainViewportWidth < 1380
      ? 'grid-cols-4'
      : 'grid-cols-7';

  const allJoinedProjectSetlists: JoinedSetlist[] = React.useMemo(
    () => getJoinedProjectSetlists(joinedProjects),
    [joinedProjects]
  );
  const navigationWorkspace = React.useMemo(() => ({ projects, setlists, joinedProjects, joinedSetlists }),
    [projects, setlists, joinedProjects, joinedSetlists]);
  // A just-joined invitation may be missing from the startup cache. Resolve
  // its explicit destination only after the server workspace has arrived.
  const navigationReady = !isLoadingCloudWorkspace && !isSwitchingLibrary
    && !(usingStartupCache && (navigationLinkSetlistId || navigationLinkProjectId)) && (
    authenticatedUser
      ? workspaceOwnerId === authenticatedUser.id
      : !isAuthConfigured || authStatus === 'unauthenticated' || authStatus === 'unconfigured'
  );
  const navigationMemoryReady = useSetlistNavigationMemory({
    storageKey: getNavigationStorageKey(authenticatedUser?.id ?? null, activeLibraryId),
    ready: navigationReady,
    workspace: navigationWorkspace,
    legacy: legacyNavigation,
    explicitSetlistId: navigationLinkSetlistId,
    explicitProjectId: navigationLinkProjectId,
    takeDestination: () => {
      const destination = resourceDestination.current;
      if (!destination || destination.userId !== authenticatedUser?.id || destination.libraryId !== activeLibraryId) return null;
      resourceDestination.current = null;
      return destination.location;
    },
    current: {
      version: 1, workspaceMode, filter: setlistProjectFilter,
      view: setlistPanelView === 'detail' || setlistPanelView === 'addSongs' || setlistPanelView === 'setlistMembers' ? 'detail' : 'list',
      setlistId: selectedSetlistId, songId: selectedSetlistSongId,
      parentFilter: getSetlistParentFilter(selectedSetlistId, navigationWorkspace)
    },
    onRestore: location => {
      const importedSongId = activeCloudLibrary?.kind === 'personal' ? getImportedSongId() : null;
      const mode = importedSongId ? 'songs' : location.workspaceMode;
      if (importedSongId) {
        const url = new URL(window.location.href);
        url.searchParams.delete('song');
        url.searchParams.delete('library');
        window.history.replaceState(window.history.state, '', url);
        if (!songs.some(item => item.id === importedSongId)) {
          toast.info(language === 'zh' ? '在個人歌曲庫裡找不到這首歌。' : 'This song could not be found in your personal library.');
        }
      }
      setWorkspaceMode(mode);
      setSetlistProjectFilter(location.filter);
      setSetlistPanelView(location.view);
      setSelectedSetlistId(location.setlistId);
      setSelectedSetlistSongId(location.songId);
      setAllowDefaultSetlistSelection(location.setlistId !== null || mode !== 'setlists');
      if (mode === 'setlists' && location.view === 'list') {
        if (isPhoneViewport) setIsMobileNavOpen(true);
        else {
          setIsSidebarPinned(true);
          setIsSidebarHovered(true);
        }
      }
    }
  });
  const firstAvailableSetlist = allowDefaultSetlistSelection || selectedSetlistId
    ? setlists[0] ?? joinedSetlists[0] ?? allJoinedProjectSetlists[0] ?? null
    : null;
  const selectedSetlist = selectedSetlistId
    ? setlists.find((item) => item.id === selectedSetlistId)
      ?? joinedSetlists.find((item) => item.id === selectedSetlistId)
      ?? allJoinedProjectSetlists.find((item) => item.id === selectedSetlistId)
      ?? firstAvailableSetlist
    : firstAvailableSetlist;
  const isJoinedSetlist = selectedSetlist !== null && (selectedSetlist as JoinedSetlist).isJoined === true;
  const savedChartEditedAt = React.useCallback((songId: string, setlistId?: string, entryId?: string) => {
    if (setlistId && entryId) {
      const list = savedSetlists.find(item => item.id === setlistId)
        ?? joinedSetlists.find(item => item.id === setlistId)
        ?? allJoinedProjectSetlists.find(item => item.id === setlistId);
      return getSetlistChartEditedAt(list, entryId, savedSongs);
    }
    return getChartEditedAt(savedSongs.find(item => item.id === songId));
  }, [savedSongs, savedSetlists, joinedSetlists, allJoinedProjectSetlists]);
  const canEditOwnedTeamSetlist = (setlist: Pick<Setlist, 'createdBy' | 'assignedToCurrentUser'> | null | undefined) => (
    Boolean(setlist) && isTeamAdministrator(activeLibraryRole)
  );
  const canEditSelectedSetlist = usingStartupCache ? false : !isTeamWorkspace
    ? !isJoinedSetlist
    : !isJoinedSetlist && canEditOwnedTeamSetlist(selectedSetlist);
  const canEditSelectedSetlistContent = canEditSelectedSetlist;
  const canCreateNewShareLink = !usingStartupCache && (!isTeamWorkspace || isTeamAdministrator(activeLibraryRole));
  const canShareSelectedSetlist = canEditSelectedSetlist && canCreateNewShareLink;
  const directlyJoinedSetlistIds = React.useMemo(() => new Set(joinedSetlists.map(item => item.id)), [joinedSetlists]);
  const selectedSetlistIsDirectlyJoined = isJoinedSetlist && directlyJoinedSetlistIds.has(selectedSetlist.id);
  const selectedSetlistJoinedProject = isJoinedSetlist
    ? joinedProjects.find(project => project.setlists.some(setlist => setlist.id === selectedSetlist.id)) ?? null
    : null;
  const isArchivedJoinedSetlist = isJoinedSetlist && selectedSetlist.archived === true;
  const canArrangeJoinedSetlist = !usingStartupCache && isJoinedSetlist && !isArchivedJoinedSetlist && (
    (selectedSetlist as JoinedSetlist).role === 'manager' || selectedSetlistJoinedProject?.role === 'manager'
  );
  const scopedContent = isCloudMode && !usingStartupCache ? cloudRepositoryRef.current?.scopedSetlists : undefined;
  const canChangeSetlistEntries = canEditSelectedSetlist || Boolean(canArrangeJoinedSetlist && scopedContent);
  const canManageJoinedList = Boolean(scopedContent && canArrangeJoinedSetlist && selectedSetlistJoinedProject?.role === 'manager' && !selectedSetlistJoinedProject.archived);
  const scopedListKey = JSON.stringify([authenticatedUser?.id, activeLibraryId, selectedSetlist?.id]);
  const [catalogue, setCatalogue] = useState<{ key: string; songs: StoredSong[]; failed?: boolean } | null>(null);
  const [annotations, setAnnotations] = useState<{ key: string; rows: Record<string, PerformanceDetails> } | null>(null);
  const [editingPerformance, setEditingPerformance] = useState<{ key: string; entry: string } | null>(null);
  const [scopedReadRevision, setScopedReadRevision] = useState(0);
  const performanceRows = annotations?.key === scopedListKey ? annotations.rows : undefined;
  useEffect(() => {
    if (!scopedContent || !isSetlistMode || !selectedSetlist?.id) return;
    let current = true;
    scopedContent.annotations(selectedSetlist.id).then(rows => {
      if (current) setAnnotations({ key: scopedListKey, rows });
    }).catch(() => { /* Keep previously loaded details and any open performance draft for reconnect. */ });
    return () => { current = false; };
  }, [scopedContent, isSetlistMode, scopedListKey, selectedSetlist?.id, selectedSetlist?.updatedAt, scopedReadRevision]);
  useEffect(() => {
    if (!scopedContent || !canArrangeJoinedSetlist || !selectedSetlist?.id || setlistPanelView !== 'addSongs') return;
    let current = true;
    setCatalogue(null);
    scopedContent.catalogue(selectedSetlist.id).then(songs => {
      if (current) setCatalogue({ key: scopedListKey, songs });
    }).catch(() => { if (current) setCatalogue({ key: scopedListKey, songs: [], failed: true }); });
    return () => { current = false; };
  }, [scopedContent, canArrangeJoinedSetlist, scopedListKey, selectedSetlist?.id, setlistPanelView, scopedReadRevision]);
  useEffect(() => { setEditingPerformance(null); }, [scopedListKey, canChangeSetlistEntries, setlistPanelView]);
  const editingJoinedSongInformation = isSetlistMode && canArrangeJoinedSetlist
    && previewMetaEditTarget?.field === 'metadata';
  useJoinedWorkspaceRefresh({
    repository: cloudRepositoryRef.current,
    scope: `${authenticatedUser?.id ?? ''}:${activeLibraryId ?? ''}`,
    enabled: isCloudMode && !usingStartupCache && !isTeamWorkspace && !isLoadingCloudWorkspace && !isSwitchingLibrary,
    // Shared song information keeps its draft inside the editor. Poll access
    // there while preserving the normal preview protection for owned edits.
    paused: Boolean(previewEditSession) || (Boolean(previewMetaEditTarget) && !editingJoinedSongInformation)
      || activeCloudMutationCount > 0 || syncStatus === 'syncing' || Boolean(draggingSetlistSongId)
      || Boolean(leavingSharedSetlistId) || Boolean(leavingSharedProjectId),
    joinedSetlists,
    joinedProjects,
    onRefreshFailure: isJoinedSetlist ? notifyCloudRefreshFailure : undefined,
    onUpdate: (workspace) => applyJoinedWorkspace(workspace)
  });
  const canEditSelectedSetlistKey = canEditSelectedSetlist || canArrangeJoinedSetlist;
  const canEditSelectedSetlistTempo = canEditSelectedSetlistContent || canArrangeJoinedSetlist;
  const canReorderSelectedSetlist = canEditSelectedSetlist || canArrangeJoinedSetlist;
  useEffect(() => {
    if (!canReorderSelectedSetlist) setIsSetlistSongSortMode(false);
  }, [canReorderSelectedSetlist]);
  const canManageSetlist = (setlist: Pick<Setlist, 'createdBy' | 'assignedToCurrentUser'>) => !usingStartupCache && (!isTeamWorkspace
    || canEditOwnedTeamSetlist(setlist));
  const isMultiSelectMode = multiSelectedSetlistIds.length > 0;
  const exitMultiSelect = () => setMultiSelectedSetlistIds([]);
  const toggleMultiSelect = (setlistId: string) => {
    setMultiSelectedSetlistIds((current) => (
      current.includes(setlistId)
        ? current.filter((id) => id !== setlistId)
        : [...current, setlistId]
    ));
  };
  const closeSetlistContextMenu = React.useCallback(() => {
    setSetlistContextMenu(null);
    setlistContextTriggerRef.current?.focus({ preventScroll: true });
  }, []);
  // Owned project sharing follows team owner/editor rights. Joined project
  // managers get their own sharing path after selectedJoinedProject is known.
  const canCreateProject = canCreateTeamSetlists;
  const canManageProject = (project: Pick<Project, 'createdBy'>) => !usingStartupCache && (!isTeamWorkspace
    || Boolean(project) && isTeamAdministrator(activeLibraryRole));
  const canManageProjectById = (projectId: string | null | undefined) => !projectId
    || Boolean(projects.find((project) => project.id === projectId && canManageProject(project)));
  const canChangeSetlistProject = (
    setlist: Pick<Setlist, 'createdBy' | 'assignedToCurrentUser' | 'projectId'>,
    nextProjectId: string | null
  ) => canManageSetlist(setlist)
    && canManageProjectById(setlist.projectId)
    && canManageProjectById(nextProjectId);
  const canShareProject = (project: Pick<Project, 'createdBy'> | null | undefined) => Boolean(
    project
    && canCreateNewShareLink
    && canManageProject(project)
  );
  const canOpenEditor = isSetlistMode ? canEditSelectedSetlistContent : canEditTeamSongs && hasSongs;
  const isLyricsWorkspace = isLyricsMode && (isSetlistMode ? Boolean(selectedSetlist) : isLyricsReading);
  const canChangeCurrentKey = isSetlistMode ? canEditSelectedSetlistKey : canEditTeamSongs;
  // Cloud setlist capo is a per-account preference, so read-only setlist
  // viewers may still adjust it without mutating the shared setlist.
  const canChangeCurrentCapo = !usingStartupCache && (isSetlistMode || canEditTeamSongs);
  const joinedSetlistBarNumberMode = isJoinedSetlist && selectedSetlist
    ? personalBarNumbers.barNumberModes[selectedSetlist.id]
    : undefined;
  const effectiveSelectedSetlist = React.useMemo(() => (
    selectedSetlist
    ? {
        ...selectedSetlist,
        barRowCount: personalSetlistRows.rowCounts[selectedSetlist.id]
          ?? 2,
        displayMode: personalSetlistDisplay.modes[selectedSetlist.id]
          ?? selectedSetlist.displayMode
      }
    : null
  ), [selectedSetlist, personalSetlistDisplay.modes, personalSetlistRows.rowCounts]);
  const selectedSetlistSong = selectedSetlist?.songs.find((item) => item.id === selectedSetlistSongId) ?? selectedSetlist?.songs[0] ?? null;
  const selectedSetlistSourceSong = React.useMemo(() => (
    selectedSetlistSong
    ? songs.find((item) => item.id === selectedSetlistSong.songId)
      ?? (selectedSetlistSong.songData ? { ...selectedSetlistSong.songData, id: selectedSetlistSong.songId, updatedAt: 0 } as StoredSong : null)
    : null
  ), [selectedSetlistSong, songs]);

  const setlistEditableSongs = React.useMemo(() => {
    const sources = new Map(songs.map(source => [source.id, source]));
    return new Map((selectedSetlist?.songs ?? []).map(entry => [
      entry.id,
      ensureSongEditingIds(normalizeSongBars(cloneSong(entry.songData ?? sources.get(entry.songId) ?? EMPTY_LIBRARY_PREVIEW_SONG))),
    ]));
  }, [selectedSetlist?.songs, songs]);
  const activeSetlistEditableSong = selectedSetlistSong
    ? setlistEditableSongs.get(selectedSetlistSong.id) ?? null
    : null;
  const activeLibraryEditableSong = React.useMemo(() => (
    song ? ensureSongEditingIds(song) : null
  ), [song]);
  const activeSetlistPreviewSong = React.useMemo(() => (
    selectedSetlistSong && selectedSetlistSourceSong && effectiveSelectedSetlist
    ? {
        ...applySetlistSongOverrides(
          activeSetlistEditableSong ?? selectedSetlistSourceSong,
          effectiveSelectedSetlist,
          selectedSetlistSong,
          setlistCapoResolutionOptions,
          selectedSetlistSourceSong
        ),
        ...(isJoinedSetlist && joinedSetlistBarNumberMode
          ? { barNumberMode: joinedSetlistBarNumberMode }
          : {}),
      }
    : null
  ), [selectedSetlistSong, selectedSetlistSourceSong, effectiveSelectedSetlist, activeSetlistEditableSong, setlistCapoResolutionOptions, isJoinedSetlist, joinedSetlistBarNumberMode]);
  const activeEditorSong = isSetlistMode
    ? (activeSetlistEditableSong ?? selectedSetlistSourceSong ?? null)
    : activeLibraryEditableSong;
  const activeNavigationPreviewSong = isSetlistMode
    ? (activeSetlistPreviewSong ?? activeEditorSong)
    : activeLibraryEditableSong;
  const activePreviewIdentity = isSetlistMode ? selectedSetlistSong?.id ?? null : song?.id ?? null;
  const canPairLyrics = Boolean(canOpenEditor && activePreviewIdentity && activeEditorSong && isSheetView && !isPerformanceMode
    && !isHandwriting && !isLyricsMode && (!isSetlistMode || (selectedSetlist && selectedSetlistSourceSong && activeSetlistPreviewSong && !isJoinedSetlist)));
  const pairingScope = JSON.stringify([activeLibraryId, workspaceMode, isSetlistMode ? selectedSetlist?.id : null, activePreviewIdentity]);
  const playbackTuning = usePlaybackTuning(activePreviewIdentity);
  const activePreviewEditSession = previewEditSession?.previewIdentity === activePreviewIdentity
    ? previewEditSession
    : null;
  const practiceOnChart = practicePlaying && isSheetView && !isLyricsMode && !activePreviewEditSession
    && !isPerformanceMode && !isExportingPdf && !isHandwriting && !setlistOpening.opening;
  const canShowReaderAudition = isSheetView && !practicePlaying && !activePreviewEditSession && (!isLyricsMode || chordPlayback)
    && !isPerformanceMode && !isExportingPdf && !isHandwriting && !(isPhoneViewport && isMobileNavOpen) && !setlistOpening.opening;
  const { tuning } = playbackTuning;
  const chartTuning = practiceOnChart || (canShowReaderAudition && (readerAuditionOpen || chordPlayback) && !isLyricsMode
    && (tuning.semitones !== 0 || tuning.tempoRatio !== 1)) ? tuning : null;
  const activePreviewSelectedBars = React.useMemo(() => (
    activePreviewIdentity
      ? previewSelectedBars.filter((target) => target.previewIdentity === activePreviewIdentity)
      : []
  ), [activePreviewIdentity, previewSelectedBars]);
  const activePreviewNotationTarget = React.useMemo(() => activePreviewEditSession?.target.kind === 'bar'
    ? {
        sectionId: activePreviewEditSession.target.sectionId,
        sectionOccurrence: activePreviewEditSession.target.sectionOccurrence,
        barId: activePreviewEditSession.target.barId,
        notationMode: activePreviewEditSession.notationMode,
        cursor: activePreviewEditSession.cursorByMode[activePreviewEditSession.notationMode]
      }
    : null, [activePreviewEditSession?.target.kind, activePreviewEditSession?.target.sectionId, activePreviewEditSession?.target.sectionOccurrence, activePreviewEditSession?.target.barId, activePreviewEditSession?.notationMode, activePreviewEditSession?.cursorByMode]);
  const activeDraftEditorSong = activePreviewEditSession?.draftSong ?? activeEditorSong;
  const selectedSetlistSourceStatus = React.useMemo(() => (
    isSetlistMode && selectedSetlistSourceSong && activeDraftEditorSong
      ? !selectedSetlistSong?.songData
        ? (hasSetlistSourceScoreChange(selectedSetlistSourceSong, activeDraftEditorSong) ? 'setlist-changed' : 'aligned')
        : classifySetlistSource(selectedSetlistSourceSong, activeDraftEditorSong, selectedSetlistSong.sourceBaseline)
      : 'aligned'
  ), [isSetlistMode, selectedSetlistSourceSong, activeDraftEditorSong, selectedSetlistSong?.sourceBaseline, selectedSetlistSong?.songData]);
  const setlistSourceStatuses = React.useMemo(() => {
    const statuses = new Map<string, SetlistSourceStatus>();
    if (isJoinedSetlist) return statuses;
    const sources = new Map(songs.filter(source => !source.archivedAt).map(source => [source.id, source]));
    for (const entry of selectedSetlist?.songs ?? []) {
      const source = sources.get(entry.songId);
      if (source && entry.songData && !entry.sourceArchivedAt) {
        statuses.set(entry.id, classifySetlistSource(source, entry.songData, entry.sourceBaseline));
      }
    }
    return statuses;
  }, [isJoinedSetlist, songs, selectedSetlist?.songs]);
  const activeDraftNavigationPreviewSong = React.useMemo(() => (
    isSetlistMode
    ? (activeDraftEditorSong && selectedSetlistSong && selectedSetlistSourceSong && effectiveSelectedSetlist
        ? {
            ...applySetlistSongOverrides(
              activeDraftEditorSong,
              effectiveSelectedSetlist,
              selectedSetlistSong,
              setlistCapoResolutionOptions,
              selectedSetlistSourceSong
            ),
            ...(isJoinedSetlist && joinedSetlistBarNumberMode
              ? { barNumberMode: joinedSetlistBarNumberMode }
              : {}),
          }
        : activeNavigationPreviewSong)
    : activeDraftEditorSong
  ), [isSetlistMode, activeDraftEditorSong, selectedSetlistSong, selectedSetlistSourceSong, effectiveSelectedSetlist, setlistCapoResolutionOptions, isJoinedSetlist, joinedSetlistBarNumberMode, activeNavigationPreviewSong]);
  const activeJianpuPitchContext = React.useMemo(() => (
    activePreviewEditSession?.notationMode === 'jianpu' && activeDraftNavigationPreviewSong
      ? buildJianpuPitchContext(activeDraftNavigationPreviewSong)
      : undefined
  ), [activePreviewEditSession?.notationMode, activeDraftNavigationPreviewSong]);
  const backendConnection = useBackendConnection(
    hasVerifiedAuth ? cloudRepositoryRef.current?.checkConnection : undefined, authenticatedUser?.id ?? ''
  );
  // A failed background read does not establish that the service is unreachable.
  const fallbackConnection = authStatus === 'offline' || cacheConnectionError ? 'offline'
    : usingStartupCache ? 'checking' : 'online';
  const connectionMode = !networkOnline ? 'offline' : backendConnection === 'unknown' ? fallbackConnection : backendConnection;
  const isOfflineMode = connectionMode === 'offline';
  const offlineModeLabel = language === 'zh' ? '離線模式' : 'Offline Mode';
  const connectionLabel = isOfflineMode ? offlineModeLabel : connectionMode === 'checking'
    ? (language === 'zh' ? '連線中' : 'Connecting') : 'Online';
  const connectionDetail = isOfflineMode
    ? (language === 'zh' ? '離線模式：可繼續看譜，保留目前內容，恢復連線後自動同步。' : 'Offline Mode: keep viewing scores. Your content is kept and reconnects automatically.')
    : connectionMode === 'checking'
      ? (language === 'zh' ? '正在確認伺服器連線，可繼續看譜。' : 'Checking the server connection. You can keep viewing scores.')
      : usingStartupCache
        ? language === 'zh'
          ? 'Online：已連線，背景確認譜面版本中，暫時唯讀。'
          : 'Online: verifying the score version; temporarily read-only.'
        : (language === 'zh' ? 'Online：已連線。' : 'Online: connected.');
  const connectionIndicator = isAuthenticated ? <span role="status" aria-label={`${language === 'zh' ? '連線狀態' : 'Connection status'}: ${connectionLabel}`}
    data-connection-mode={connectionMode} title={connectionDetail}
    className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[10px] font-medium leading-4 ${connectionMode !== 'online' ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
    <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${connectionMode !== 'online' ? 'bg-amber-500' : 'bg-emerald-500'}`} />
    {connectionLabel}
  </span> : null;
  const showTeamSaveStatus = isTeamWorkspace && !(isSetlistMode && isJoinedSetlist);
  const editorHasDraft = Boolean(previewEditSession?.dirty);
  const localDraftStatus = editorHasDraft ? 'editing' : teamDraft.status;
  const teamEditsPending = workspaceIsDirty || editorHasDraft || Boolean(teamDraft.pending);
  let teamCloudStatus: TeamCloudStatus = syncStatus === 'offline' ? 'pending' : syncStatus;
  if (isOfflineMode) teamCloudStatus = teamEditsPending ? 'offline' : 'disconnected';
  else if (usingStartupCache || isLoadingCloudWorkspace || isSwitchingLibrary || connectionMode === 'checking') teamCloudStatus = 'checking';
  else if (activeRetry) teamCloudStatus = 'retrying';
  else if (teamEditsPending && (syncStatus === 'saved' || syncStatus === 'offline')) {
    teamCloudStatus = !isAutoSaveEnabled || Boolean(teamDraft.pending) || (teamSaveScope && teamDraftsAwaitingReview.current.has(teamSaveScope))
      ? 'manual' : 'pending';
  }
  const teamLabels = teamSaveLabels(language, localDraftStatus ?? 'checking', teamCloudStatus);
  const cloudFailureDetail = teamCloudStatus === 'failed' && teamSaveFailure && teamSaveFailure.scope === teamSaveScope ? teamSaveFailure.detail : null;
  const cloudSaveAction = (teamCloudStatus === 'failed' || teamCloudStatus === 'manual') && !teamDraft.pending && !editorHasDraft
    ? { label: teamCloudStatus === 'failed' ? (language === 'zh' ? '重試同步' : 'Retry sync') : copy.saveChanges,
      onClick: () => { void handleSaveLibrary(); } }
    : undefined;
  const teamSaveRows = <TeamSaveStatus labels={teamLabels} draftStatus={localDraftStatus} cloudStatus={teamCloudStatus}
    diagnosticScope={authenticatedUser && activeLibraryId ? { userId: authenticatedUser.id, libraryId: activeLibraryId } : undefined}
    language={language} error={cloudFailureDetail} action={cloudSaveAction} />;
  const compactTeamSaveRows = <TeamSaveStatus labels={teamLabels} draftStatus={localDraftStatus} cloudStatus={teamCloudStatus}
    diagnosticScope={authenticatedUser && activeLibraryId ? { userId: authenticatedUser.id, libraryId: activeLibraryId } : undefined}
    language={language} error={cloudFailureDetail} action={cloudSaveAction} compact />;
  const syncStatusLabel = showTeamSaveStatus ? teamLabels.cloudValue : isOfflineMode ? offlineModeLabel : syncStatus === 'offline'
    ? (language === 'zh' ? '等待同步' : 'Waiting to sync')
    : syncStatus === 'saved' ? copy.cloudSyncSaved
    : syncStatus === 'syncing' ? copy.cloudSyncSyncing : copy.cloudSyncFailed;
  const syncStatusSummary = isOfflineMode ? connectionDetail : isTeamWorkspace && teamCloudStatus === 'saved' && !libraryWorkspaceRefreshFailed
    ? `${syncStatusLabel} · ${language === 'zh' ? '歌曲庫自動同步' : 'Song library sync is automatic'}`
    : syncStatusLabel;
  const syncStatusFeedback = showTeamSaveStatus
    ? [`${teamLabels.draftLabel} · ${teamLabels.draftValue}`, `${teamLabels.cloudLabel} · ${syncStatusSummary}`, cloudFailureDetail].filter(Boolean).join(' / ')
    : syncStatusSummary;
  const syncWaiting = showTeamSaveStatus && ['pending', 'manual', 'checking'].includes(teamCloudStatus);
  const syncStatusTone = syncWaiting ? 'bg-gray-100 text-gray-600 ring-gray-200/70 hover:bg-gray-200'
    : isOfflineMode ? 'bg-amber-50 text-amber-700 ring-amber-200/70 hover:bg-amber-100'
    : syncStatus === 'failed'
    ? 'bg-rose-50 text-rose-600 ring-rose-200/70 hover:bg-rose-100'
    : syncStatus === 'syncing'
      ? 'bg-indigo-50 text-indigo-600 ring-indigo-200/70 hover:bg-indigo-100'
      : 'bg-emerald-50 text-emerald-600 ring-emerald-200/70 hover:bg-emerald-100';
  const importSummaryLabel = copy.importLocalStats
    .replace('{songs}', String(songs.length))
    .replace('{setlists}', String(setlists.length));
  const toolbarSurfaceDark = 'dark:border-[color:var(--color-border)] dark:bg-[color:var(--color-surface)] dark:text-[color:var(--color-text)] dark:hover:border-[color:var(--color-indigo-700)] dark:hover:bg-[color:var(--color-surface-raised)]';
  const toolbarEmphasisDark = 'dark:bg-[color:var(--color-indigo-700)] dark:text-[color:var(--color-text-inverse)] dark:hover:bg-[color:var(--color-indigo-600)]';
  const toolbarToggleActiveAccentDark = 'dark:border-amber-700/50 dark:bg-amber-900/30 dark:text-amber-200';
  const toolbarToggleActiveAccentDarkLight = 'dark:border-[color:var(--color-indigo-700)] dark:bg-[color:var(--color-indigo-900)] dark:text-[color:var(--color-indigo-100)]';
  const toolbarPrimaryActionClassName = `ui-press flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-3 text-sm font-bold text-gray-700 shadow-sm transition-colors hover:border-indigo-200 hover:bg-gray-50 ${toolbarSurfaceDark}`;
  const toolbarPrimaryEmphasisActionClassName = `ui-press flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gray-900 px-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-gray-800 ${toolbarEmphasisDark}`;
  const toolbarSecondaryToggleClassName = (active: boolean) => `ui-press inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-bold transition-colors ${
    active
      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100 dark:shadow-indigo-950/40'
      : `border border-gray-200 bg-white text-gray-600 hover:border-indigo-200 hover:text-indigo-600 ${toolbarSurfaceDark}`
  }`;
  const desktopToolbarActionClassName = `ui-press inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-gray-200 bg-white px-2.5 text-[13px] font-semibold text-gray-700 shadow-sm transition-colors hover:border-indigo-200 hover:bg-gray-50 ${toolbarSurfaceDark}`;
  const desktopToolbarPrimaryActionClassName = `ui-press inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-gray-900 px-2.5 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-gray-800 ${toolbarEmphasisDark}`;
  const desktopToolbarToggleClassName = (active: boolean, tone: 'neutral' | 'accent' = 'neutral') => `ui-press inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-[13px] font-semibold shadow-sm transition-colors ${
    active
      ? tone === 'accent'
        ? `border-amber-200 bg-amber-50 text-amber-700 ${toolbarToggleActiveAccentDark}`
        : `border-indigo-200 bg-indigo-50 text-indigo-700 ${toolbarToggleActiveAccentDarkLight}`
      : `border-gray-200 bg-white text-gray-700 hover:border-indigo-200 hover:bg-gray-50 ${toolbarSurfaceDark}`
  }`;
  const denseHeaderShowsContextLabel = mainViewportWidth >= 1500;
  const denseToolbarShowsLabels = mainViewportWidth >= 1680;
  const denseToolbarActionClassName = denseToolbarShowsLabels
    ? desktopToolbarActionClassName
    : `ui-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 shadow-sm transition-colors hover:border-indigo-200 hover:bg-gray-50 ${toolbarSurfaceDark}`;
  const denseToolbarPrimaryActionClassName = denseToolbarShowsLabels
    ? desktopToolbarPrimaryActionClassName
    : `ui-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-900 text-white shadow-sm transition-colors hover:bg-gray-800 ${toolbarEmphasisDark}`;
  const denseToolbarToggleClassName = (active: boolean, tone: 'neutral' | 'accent' = 'neutral') => (
    denseToolbarShowsLabels
      ? desktopToolbarToggleClassName(active, tone)
      : `ui-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border shadow-sm transition-colors ${
          active
            ? tone === 'accent'
              ? `border-amber-200 bg-amber-50 text-amber-700 ${toolbarToggleActiveAccentDark}`
              : `border-indigo-200 bg-indigo-50 text-indigo-700 ${toolbarToggleActiveAccentDarkLight}`
            : `border-gray-200 bg-white text-gray-700 hover:border-indigo-200 hover:bg-gray-50 ${toolbarSurfaceDark}`
        }`
  );
  const denseToolbarMenuButtonClassName = `ui-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 shadow-sm transition-colors hover:border-indigo-200 hover:bg-gray-50 ${toolbarSurfaceDark}`;
  const handwritingLabel = language === 'zh' ? '手寫筆記' : 'Handwritten notes';
  const compactLyricsToggleLabel = language === 'zh' ? '歌詞' : 'Lyrics';
  const compactSaveLabel = language === 'zh' ? '儲存' : 'Save';
  const compactPdfLabel = language === 'zh' ? 'PDF' : 'PDF';
  const mobileTopbarActionBaseClassName = 'ui-press flex h-10 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-bold shadow-sm transition-colors';
  const mobileTopbarToggleChipClassName = (active: boolean, tone: 'neutral' | 'accent' = 'neutral') => {
    if (active) {
      return `${mobileTopbarActionBaseClassName} ${
        tone === 'accent'
          ? `border-amber-200 bg-amber-50 text-amber-700 ${toolbarToggleActiveAccentDark}`
          : `border-indigo-200 bg-indigo-50 text-indigo-700 ${toolbarToggleActiveAccentDarkLight}`
      }`;
    }

    return `${mobileTopbarActionBaseClassName} border-gray-200 bg-white text-gray-700 hover:border-indigo-200 hover:bg-gray-50 ${toolbarSurfaceDark}`;
  };
  const getMobileTopbarActionClassName = (tone: 'default' | 'primary' | 'accent' = 'default') => {
    if (tone === 'primary') {
      return `${mobileTopbarActionBaseClassName} border-gray-900 bg-gray-900 text-white hover:bg-gray-800 dark:border-[color:var(--color-indigo-700)] ${toolbarEmphasisDark}`;
    }

    if (tone === 'accent') {
      return `${mobileTopbarActionBaseClassName} border-amber-500 bg-amber-500 text-white hover:bg-amber-400`;
    }

    return `${mobileTopbarActionBaseClassName} border-gray-200 bg-white text-gray-700 hover:border-indigo-200 hover:bg-gray-50 ${toolbarSurfaceDark}`;
  };
  const inlineModeBadgeClassName = (active: boolean) => `inline-flex min-w-[28px] items-center justify-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none ${
    active
      ? 'border-indigo-200 bg-white/70 text-current'
      : 'border-gray-200 bg-gray-50 text-gray-600'
  }`;
  const setlistDisplayModeOptions: Array<{ value: SetlistDisplayMode; label: string }> = [
    { value: 'chord-movable-key', label: language === 'zh' ? '首調' : 'Movable' },
    { value: 'nashville-number-system', label: language === 'zh' ? '級數' : 'Numbers' },
    { value: 'chord-fixed-key', label: language === 'zh' ? '固定調' : 'Fixed' }
  ];
  const barNumberModeOptions: Array<{ value: BarNumberMode; label: string }> = [
    { value: 'none', label: copy.editor.barNumbersOff },
    { value: 'line-start', label: copy.editor.barNumbersLineStart },
    { value: 'all', label: copy.editor.barNumbersAll }
  ];
  const currentSetlistDisplayMode = effectiveSelectedSetlist?.displayMode ?? 'chord-movable-key';
  const currentSetlistBarNumberMode = joinedSetlistBarNumberMode
    ?? activeSetlistPreviewSong?.barNumberMode
    ?? 'none';
  const currentSetlistBarRowCount = effectiveSelectedSetlist?.barRowCount ?? 2;
  const renderSetlistBarRowControl = () => selectedSetlist ? (
    <div role="group" aria-label={language === 'zh' ? '歌單小節高度' : 'Setlist bar height'} className="shrink-0">
      <CompactSegmentedControl
        value={String(currentSetlistBarRowCount) as '1' | '2' | '3'}
        options={[{ value: '2', label: language === 'zh' ? '2 行' : '2 lines' }, { value: '3', label: language === 'zh' ? '3 行' : '3 lines' }]}
        onChange={value => personalSetlistRows.setRowCount(selectedSetlist.id, value === '3' ? 3 : 2)}
        size="xs" className="!h-9 rounded-lg bg-white shadow-sm" buttonClassName="min-h-8 min-w-[42px] !text-xs"
      />
    </div>
  ) : null;
  const renderSetlistDisplayModeControl = (className = '', size: 'xs' | 'sm' = 'xs') => (
    isSetlistMode && effectiveSelectedSetlist ? (
      <div className="flex shrink-0 items-center gap-2">
      <div role="group" aria-label={language === 'zh' ? '個人顯示模式' : 'Personal display mode'} title={language === 'zh' ? '只影響自己的顯示，不影響其他團員' : 'Only changes your view'} className="shrink-0">
      <CompactSegmentedControl
        value={currentSetlistDisplayMode}
        options={setlistDisplayModeOptions}
        onChange={handleSetlistDisplayModeChange}
        size={size}
        className={`shrink-0 ${size === 'xs' ? '!h-9 rounded-lg bg-white shadow-sm' : ''} ${className}`}
        buttonClassName={size === 'xs' ? 'min-w-[42px]' : 'min-w-[54px]'}
      />
      </div>
      {renderSetlistBarRowControl()}
      </div>
    ) : null
  );
  const renderGuitaristModeToggle = (inMenu = false) => isSetlistMode && guitaristMode.available ? (
    <button type="button" data-guitarist-mode-toggle
      role={inMenu ? 'menuitemcheckbox' : undefined}
      aria-label={language === 'zh' ? '吉他手模式' : 'Guitarist mode'}
      aria-checked={inMenu ? guitaristMode.enabled : undefined}
      aria-pressed={inMenu ? undefined : guitaristMode.enabled}
      onClick={() => { guitaristMode.toggle(); if (inMenu) setIsToolbarOverflowMenuOpen(false); }}
      className={`mt-1 flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold transition-colors ${guitaristMode.enabled ? 'bg-indigo-50 text-indigo-700 dark:bg-[color:var(--color-indigo-900)] dark:text-[color:var(--color-indigo-100)]' : 'text-gray-600 hover:bg-gray-50 dark:text-[color:var(--color-text-muted)] dark:hover:bg-[color:var(--color-surface)]'}`}>
      <span className="flex items-center gap-2"><Guitar size={14}/><span>{language === 'zh' ? '吉他手模式' : 'Guitarist mode'}</span></span>
      <span className="text-[11px] font-bold">{guitaristMode.enabled ? copy.on : copy.off}</span>
    </button>
  ) : null;
  const toolbarOverflowPanel = (
    <AnimatedPopover open={isToolbarOverflowMenuOpen} role="menu" shellClassName="absolute right-0 top-full z-30 mt-2" className="w-60 rounded-2xl border border-gray-200 bg-white p-1.5 shadow-xl dark:border-[color:var(--color-border)] dark:bg-[color:var(--color-surface-raised)]">
      {isAuthenticated ? (
        <>
          {showTeamSaveStatus ? <div className="px-3 py-1.5">{teamSaveRows}</div> : <div role="status" className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold ${
            syncStatus === 'failed'
              ? 'bg-rose-50 text-rose-700'
              : isOfflineMode
                ? 'bg-amber-50 text-amber-700'
                : 'bg-emerald-50 text-emerald-700'
          }`}>
            {isOfflineMode ? <CloudOff size={13} /> : <Cloud size={13} />}
            <span className="truncate">{syncStatusLabel}</span>
          </div>}
          <div role="separator" className="my-1.5 border-t border-gray-100 dark:border-[color:var(--color-border)]" />
        </>
      ) : null}

      {homeScreenInstallMenuItem}
      <button
        type="button"
        aria-keyshortcuts={WORKSPACE_SHORTCUTS.save}
        data-shortcut-label={copy.saveChanges}
        onClick={() => {
          handleSaveLibrary();
          setIsToolbarOverflowMenuOpen(false);
        }}
        className={`ui-press flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold transition-colors ${
          workspaceIsDirty
            ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
            : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900 dark:text-[color:var(--color-text-muted)] dark:hover:bg-[color:var(--color-surface)] dark:hover:text-[color:var(--color-text)]'
        }`}
      >
        <Save size={14} />
        <span>{workspaceIsDirty ? copy.saveChanges : copy.saved}</span>
      </button>

      <button
        type="button"
        onClick={() => {
          handleExportPdf();
          setIsToolbarOverflowMenuOpen(false);
        }}
        disabled={isExportingPdf}
        className={`ui-press mt-0.5 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold transition-colors ${
          isExportingPdf
            ? 'cursor-wait bg-gray-100 text-gray-400'
            : 'text-gray-700 hover:bg-gray-50 hover:text-gray-900 dark:text-[color:var(--color-text)] dark:hover:bg-[color:var(--color-surface)]'
        }`}
      >
        <FileDown size={14} />
        <span>{isExportingPdf ? copy.preparingPdf : isSetlistMode ? copy.exportSetlistPdf : copy.exportPdf}</span>
      </button>

      {isAuthenticated ? (
        <>
          {activeAppView === 'sheet' && !isSetlistMode && hasSongs && (!isTeamWorkspace || canEditTeamSongs) && (
            <button
              type="button"
              onClick={() => {
                void handleCreateShareLink('song');
                setIsToolbarOverflowMenuOpen(false);
              }}
              className="ui-press mt-0.5 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 hover:text-gray-900 dark:text-[color:var(--color-text)] dark:hover:bg-[color:var(--color-surface)]"
            >
              <Share2 size={14} />
              <span>{copy.shareCurrentSong}</span>
            </button>
          )}

          {activeAppView === 'sheet' && isSetlistMode && selectedSetlist && canShareSelectedSetlist && (
            <button
              type="button"
              onClick={() => {
                void handleCreateShareLink('setlist');
                setIsToolbarOverflowMenuOpen(false);
              }}
              className="ui-press mt-0.5 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 hover:text-gray-900 dark:text-[color:var(--color-text)] dark:hover:bg-[color:var(--color-surface)]"
            >
              <Share2 size={14} />
              <span>{copy.shareCurrentSetlist}</span>
            </button>
          )}
        </>
      ) : !showGoogleAuth ? (
        <button
          type="button"
          onClick={() => {
            void handleGoogleSignIn();
            setIsToolbarOverflowMenuOpen(false);
          }}
          disabled={!isAuthConfigured}
          className="ui-press mt-0.5 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 hover:text-gray-900 dark:text-[color:var(--color-text)] dark:hover:bg-[color:var(--color-surface)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ExternalLink size={14} />
          <span>{copy.continueWithGoogle}</span>
        </button>
      ) : null}

      {renderGuitaristModeToggle(true)}
      <div role="separator" className="my-1.5 border-t border-gray-100 dark:border-[color:var(--color-border)]" />

      <div className="grid grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1 dark:bg-[color:var(--color-surface-sunken)]">
        {([
          { value: 'light', icon: Sun, label: language === 'zh' ? '淺色' : 'Light' },
          { value: 'dark', icon: Moon, label: language === 'zh' ? '深色' : 'Dark' },
          { value: 'auto', icon: MonitorSmartphone, label: language === 'zh' ? '系統' : 'Auto' }
        ] as const).map(({ value, icon: Icon, label }) => {
          const isActive = themeMode === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setThemeMode(value)}
              aria-pressed={isActive}
              aria-label={label}
              className={`ui-press flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors ${
                isActive
                  ? 'bg-white text-indigo-700 shadow-sm dark:bg-[color:var(--color-surface-raised)] dark:text-indigo-200'
                  : 'text-gray-600 hover:text-gray-900 dark:text-[color:var(--color-text-muted)] dark:hover:text-[color:var(--color-text)]'
              }`}
            >
              <Icon size={14} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1 dark:bg-[color:var(--color-surface-sunken)]">
        <button
          type="button"
          onClick={() => setLanguage('zh')}
          aria-pressed={language === 'zh'}
          className={`ui-press rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
            language === 'zh'
              ? 'bg-white text-indigo-700 shadow-sm dark:bg-[color:var(--color-surface-raised)] dark:text-indigo-200'
              : 'text-gray-600 hover:text-gray-900 dark:text-[color:var(--color-text-muted)] dark:hover:text-[color:var(--color-text)]'
          }`}
        >
          中文
        </button>
        <button
          type="button"
          onClick={() => setLanguage('en')}
          aria-pressed={language === 'en'}
          className={`ui-press rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
            language === 'en'
              ? 'bg-white text-indigo-700 shadow-sm dark:bg-[color:var(--color-surface-raised)] dark:text-indigo-200'
              : 'text-gray-600 hover:text-gray-900 dark:text-[color:var(--color-text-muted)] dark:hover:text-[color:var(--color-text)]'
          }`}
        >
          EN
        </button>
      </div>
    </AnimatedPopover>
  );
  const searchDictionaryState = React.useSyncExternalStore(subscribeSearchDictionary, getSearchDictionaryState, getSearchDictionaryState);
  useEffect(() => {
    if ([librarySearchQuery, setlistSearchQuery, setlistSongSearchQuery].some(needsSearchDictionary)) {
      void loadSearchDictionary().catch(() => { /* Exact text search remains available; the next query retries. */ });
    }
  }, [librarySearchQuery, setlistSearchQuery, setlistSongSearchQuery]);
  const searchEmptyMessage = (query: string, fallback: string = copy.noSongsMatch) => {
    if (!needsSearchDictionary(query)) return fallback;
    if (searchDictionaryState === 'idle' || searchDictionaryState === 'loading') return language === 'zh' ? '正在準備拼音／注音搜尋…' : 'Preparing phonetic search…';
    if (searchDictionaryState === 'error') return language === 'zh' ? '拼音搜尋暫時無法載入，請稍後重試或輸入歌名。' : 'Phonetic search could not load. Try again or search by title.';
    return fallback;
  };
  const librarySearch = React.useMemo(() => createSearchQuery(librarySearchQuery), [librarySearchQuery]);
  const setlistSearch = React.useMemo(() => createSearchQuery(setlistSearchQuery), [setlistSearchQuery]);
  const setlistSongSearch = React.useMemo(() => createSearchQuery(setlistSongSearchQuery), [setlistSongSearchQuery]);
  const normalizedLibrarySearchQuery = normalizeSearchText(librarySearchQuery);
  const normalizedSetlistSearchQuery = normalizeSearchText(setlistSearchQuery);
  const currentCapo = song.capo || 0;
  const currentPlayKey = getPlayKey(song.currentKey, currentCapo);
  const currentSetlistKey = activeSetlistPreviewSong?.currentKey ?? selectedSetlistSourceSong?.currentKey ?? 'C';
  const currentSetlistCapo = selectedSetlistSong
    ? resolveSetlistSongCapo(
      selectedSetlistSong,
      selectedSetlistSourceSong ?? { capo: 0, currentKey: currentSetlistKey },
      setlistCapoResolutionOptions
    )
    : (setlistCapoResolutionOptions.includeSharedCapo === false ? 0 : selectedSetlistSourceSong?.capo ?? 0);
  const currentSetlistPlayKey = getPlayKey(currentSetlistKey, currentSetlistCapo);
  const exportProgressPercent = pdfExportProgress && pdfExportProgress.totalPages > 0
    ? Math.max(0, Math.min(100, (pdfExportProgress.completedPages / pdfExportProgress.totalPages) * 100))
    : 0;
  const exportSectionLabel = pdfExportProgress?.sectionTitle?.trim()
    ? pdfExportProgress.sectionTitle
    : pdfExportProgress?.sectionIndex
      ? `${copy.exportingPdfSectionLabel} ${pdfExportProgress.sectionIndex}`
      : '—';
  const mobileMetadataTitle = isSetlistMode ? copy.setlistEditor.instanceSettings : copy.editor.editSong;
  const mobileMetadataSong = activeEditorSong;
  const mobileMetadataKey = isSetlistMode ? currentSetlistKey : song.currentKey;
  const mobileMetadataCapo = isSetlistMode ? currentSetlistCapo : currentCapo;
  const mobileMetadataTempo = typeof mobileMetadataSong?.tempo === 'number' ? `${mobileMetadataSong.tempo}` : '—';
  const mobileMetadataTime = mobileMetadataSong?.timeSignature?.trim() || '—';
  const mobileMetadataVersion = mobileMetadataSong ? getSongVersionText(mobileMetadataSong) : '';
  const mobileMetadataTranslator = mobileMetadataSong?.translator?.trim() || '';
  const activeReferenceSong = isSetlistMode ? activeSetlistPreviewSong : song;
  const activeReferenceCurrentKey = isSetlistMode ? currentSetlistKey : song.currentKey;
  const playableReferenceKinds = (['band', 'vocal'] as SongReferenceKind[])
    .filter((kind) => hasPlayableReference(activeReferenceSong?.references?.[kind]));
  const getReferenceKindLabel = (kind: SongReferenceKind) => (
    language === 'zh'
      ? kind === 'band' ? '樂團' : '歌手'
      : kind === 'band' ? 'Band' : 'Vocal'
  );
  const openReferencePlayer = (kind: SongReferenceKind) => {
    if (previewMetaEditTarget?.field === 'metadata') setPreviewMetaEditTarget(null);
    setActiveReferenceKind(kind);
  };
  const renderReferenceButtons = (
    className: string,
    options: { showLabels?: boolean; activeClassName?: string; song?: Song; onOpen?: (kind: SongReferenceKind) => void } = {}
  ) => {
    const kinds = options.song
      ? (['band', 'vocal'] as SongReferenceKind[]).filter(kind => hasPlayableReference(options.song?.references?.[kind]))
      : playableReferenceKinds;
    if (!isSheetView || kinds.length === 0) {
      return null;
    }

    return (
      <>
        {kinds.map((kind) => {
          const isActive = activeReferenceKind === kind;
          const buttonClassName = isActive && options.activeClassName ? options.activeClassName : className;

          return (
            <button
              key={kind}
              type="button"
              onClick={() => (options.onOpen ?? openReferencePlayer)(kind)}
              className={buttonClassName}
              title={`${getReferenceKindLabel(kind)} Reference`}
              aria-label={`${getReferenceKindLabel(kind)} Reference`}
            >
              {kind === 'band' ? <Music2 size={14} /> : <Mic2 size={14} />}
              {options.showLabels ? <span>{getReferenceKindLabel(kind)}</span> : null}
            </button>
          );
        })}
      </>
    );
  };
  React.useEffect(() => {
    if (!activeReferenceKind) {
      return;
    }

    if (!playableReferenceKinds.includes(activeReferenceKind)) {
      setActiveReferenceKind(playableReferenceKinds[0] ?? null);
    }
  }, [activeReferenceKind, playableReferenceKinds.join('|')]);
  const duplicateLabel = language === 'zh' ? '副本' : 'Copy';
  const previewScale = isLyricsMode && isLyricsReading ? 1 : Math.min(PREVIEW_MAX_SCALE, Math.max(PREVIEW_MIN_SCALE, previewBaseScale * previewZoom));
  const previewSheetWidth = sheetMetrics.width * previewScale;
  const previewSheetHeight = sheetMetrics.height * previewScale;
  const previewCanvasBaseWidth = Math.max(previewSheetWidth, previewLayoutViewport.width);
  const previewCanvasWidth = previewCanvasBaseWidth + previewPan.extraWidth;
  const previewCanvasHeight = Math.max(previewSheetHeight, previewLayoutViewport.height) + previewPan.extraHeight;
  const previewSheetLeft = (previewCanvasBaseWidth - previewSheetWidth) / 2 + previewPan.left;
  const previewFitHeightScale = Math.min(
    PREVIEW_MAX_SCALE,
    Math.max(PREVIEW_MIN_SCALE, previewViewportHeight / Math.max(1, previewPageHeight))
  );
  const previewScalePercent = Math.round((previewScale / previewFitHeightScale) * 100);
  const previewFitWidthScale = Math.min(
    PREVIEW_MAX_SCALE,
    Math.max(PREVIEW_MIN_SCALE, previewViewportWidth / Math.max(1, sheetMetrics.width))
  );
  // Name the two fits people actually pick instead of a percentage that means little on a chart.
  const previewZoomFit = Math.abs(previewScale - previewFitHeightScale) < 0.01 ? 'height'
    : Math.abs(previewScale - previewFitWidthScale) < 0.01 ? 'width' : null;
  const previewZoomLabel = previewZoomFit === 'height' ? (language === 'zh' ? '高度' : 'Height')
    : previewZoomFit === 'width' ? (language === 'zh' ? '寬度' : 'Width') : `${previewScalePercent}%`;
  const previewZoomNextLabel = previewZoomFit === 'height'
    ? (language === 'zh' ? '點一下符合寬度' : 'Tap to fit width') : (language === 'zh' ? '點一下符合高度' : 'Tap to fit height');
  useEffect(() => {
    if (!canEditTeamSongs && songTrashOpen) {
      setSongTrashOpen(false);
    }
  }, [activeLibraryId, canEditTeamSongs, songTrashOpen]);
  const activeLibrarySongs = React.useMemo(() => userLibrarySongs.filter((item) => !item.archivedAt), [userLibrarySongs]);
  const trashedSongs = React.useMemo(() => userLibrarySongs.filter(item => item.archivedAt)
    .sort((a, b) => b.archivedAt! - a.archivedAt!), [userLibrarySongs]);
  const libraryPreferences = useSongLibraryPreferences(authenticatedUser?.id, activeLibraryId);
  const observedPreferenceSongs = useRef<{ scope: string; ids: Set<string> } | null>(null);
  useEffect(() => { libraryPreferences.retryPending(); }, [savedSongs, libraryPreferences.retryPending]);
  useEffect(() => {
    if (workspaceBootstrap?.ready && workspaceOwnerId === authenticatedUser?.id && !usingStartupCache && !isLoadingCloudWorkspace && !isSwitchingLibrary) {
      const scope = JSON.stringify([authenticatedUser?.id, activeLibraryId]), ids = new Set(userLibrarySongs.map(item => item.id));
      const previous = observedPreferenceSongs.current;
      // Absence alone cannot prove deletion: another tab may have a new unsaved song.
      if (previous?.scope === scope) libraryPreferences.forgetSongs(new Set([...previous.ids].filter(id => !ids.has(id))));
      observedPreferenceSongs.current = { scope, ids };
    }
  }, [userLibrarySongs, workspaceBootstrap?.ready, workspaceOwnerId, authenticatedUser?.id, activeLibraryId, usingStartupCache, isLoadingCloudWorkspace, isSwitchingLibrary, libraryPreferences.forgetSongs]);
  const libraryFilterOptions = React.useMemo(() => ({
    keys: [...new Set(activeLibrarySongs.filter(item => !item.originalKeyUnspecified).map(libraryKey))].sort(),
    meters: [...new Set(activeLibrarySongs.filter(item => !item.timeSignatureUnspecified).map(item => item.timeSignature).filter(Boolean))].sort(),
  }), [activeLibrarySongs]);
  useEffect(() => { setLibraryScope('all'); setLibraryFilters(EMPTY_LIBRARY_FILTERS); }, [authenticatedUser?.id, activeLibraryId]);
  const recentSourceId = isSetlistMode ? selectedSetlistSong?.songId : song.id;
  const lastLibraryUse = useRef({ scope: '', id: '' });
  useEffect(() => {
    const scope = JSON.stringify([authenticatedUser?.id ?? 'local', activeLibraryId ?? 'local']);
    const previous = lastLibraryUse.current;
    lastLibraryUse.current = { scope, id: recentSourceId ?? '' };
    // Restoration is not a new use; record only a subsequent real song change.
    if (previous.scope === scope && previous.id && recentSourceId && previous.id !== recentSourceId && userLibrarySongs.some(item => item.id === recentSourceId)) libraryPreferences.recordUsed(recentSourceId);
  }, [recentSourceId, authenticatedUser?.id, activeLibraryId, libraryPreferences.recordUsed, userLibrarySongs]);
  const sortedLibrarySongs = React.useMemo(() => sortSongsForDisplay(activeLibrarySongs, librarySortMode), [activeLibrarySongs, librarySortMode]);
  const libraryResults = React.useMemo(() => {
    if (isPickingShareSongs) return searchItemsWithMatches<StoredSong>(sortedLibrarySongs, librarySearch, getSongSearchFields, item => item.lyricsDoc);
    const scoped = sortedLibrarySongs.filter(item => matchesLibraryFilters(item, libraryFilters)
      && (libraryScope === 'all' || libraryScope === 'favorites' && libraryPreferences.favoriteIds.has(item.id) || libraryScope === 'recent' && libraryPreferences.recentOrder.has(item.id)));
    if (libraryScope === 'recent') scoped.sort((a, b) => libraryPreferences.recentOrder.get(a.id)! - libraryPreferences.recentOrder.get(b.id)!);
    return searchItemsWithMatches<StoredSong>(scoped, librarySearch, getSongSearchFields, item => item.lyricsDoc);
  }, [sortedLibrarySongs, librarySearch, searchDictionaryState, libraryScope, libraryFilters, isPickingShareSongs,
    libraryScope === 'favorites' ? libraryPreferences.favoriteIds : null,
    libraryScope === 'recent' ? libraryPreferences.recentOrder : null]);
  const filteredSongs = React.useMemo(() => libraryResults.map(result => result.item), [libraryResults]);
  const libraryLyricMatches = React.useMemo(() => new Set(libraryResults.filter(result => result.match === 'lyrics').map(result => result.item.id)), [libraryResults]);
  const selectedLibrarySongs = React.useMemo(() => {
    const byId = new Map(activeLibrarySongs.map(item => [item.id, item]));
    return librarySelectionIds.flatMap(id => byId.has(id) ? [byId.get(id)!] : []);
  }, [activeLibrarySongs, librarySelectionIds]);
  const selectedLibrarySongIds = React.useMemo(() => selectedLibrarySongs.map(item => item.id), [selectedLibrarySongs]);
  const hasLibraryFilters = !isPickingShareSongs && (libraryScope !== 'all' || libraryFilterCount(libraryFilters) > 0);
  useEffect(() => {
    const available = new Set(activeLibrarySongs.map(item => item.id));
    setSelectedLibrarySongIds(current => current.every(id => available.has(id)) ? current : current.filter(id => available.has(id)));
  }, [activeLibrarySongs]);
  const getSetlistSongSource = React.useCallback((item: SetlistSong): StoredSong | null => {
    const libSong = songs.find((songItem) => songItem.id === item.songId);
    return libSong ?? (item.songData ? {
      ...item.songData,
      id: item.songId,
      archivedAt: item.sourceArchivedAt ?? null,
      updatedAt: 0
    } as StoredSong : null);
  }, [songs]);
  const getSetlistSongInfoSummary = (item: SetlistSong, sourceSong: Song) => {
    const effectiveKey = item.overrideKey ?? sourceSong.currentKey;
    const displaySong = item.songData ?? sourceSong;
    const entryVersion = performanceRows?.[item.id]?.version;
              const { version, translator } = getSongDisplayCredits(entryVersion ? applySongVersionText(displaySong, entryVersion) : displaySong);

    return [
      `${copy.key} ${formatKeyName(effectiveKey, currentKeyMode(displaySong))}`,
      typeof displaySong.tempo === 'number' ? `${displaySong.tempo} BPM` : '',
      displaySong.timeSignature,
      version,
      translator
    ].filter(Boolean).join(' · ');
  };
  const getSetlistCardSongSummaries = (setlist: Pick<Setlist, 'songs'>) => (
    setlist.songs
      .map((item) => {
        const sourceSong = getSetlistSongSource(item);
        if (!sourceSong) return null;

        const displaySong = item.songData ?? sourceSong;
        return {
          id: item.id,
          title: displaySong.title || sourceSong.title || copy.untitledSong,
          summary: getSetlistSongInfoSummary(item, sourceSong)
        };
      })
      .filter((item): item is { id: string; title: string; summary: string } => Boolean(item))
      .slice(0, 3)
  );
  const setlistSongsWithSource = React.useMemo(() => (selectedSetlist?.songs ?? []).map((item) => {
    const sourceSong = getSetlistSongSource(item);
    return { item, sourceSong };
  }).filter((entry): entry is { item: SetlistSong; sourceSong: StoredSong } => entry.sourceSong !== null), [selectedSetlist?.songs, getSetlistSongSource]);
  const getSetlistSearchFields = (item: Setlist | JoinedSetlist): string[] => [
    item.name,
    projects.find(project => project.id === item.projectId)?.name
      ?? joinedProjects.find(project => project.setlists.some(setlist => setlist.id === item.id))?.name ?? '',
    ...item.songs.map(setlistSong => {
      const displaySong = setlistSong.songData ?? getSetlistSongSource(setlistSong);
      return displaySong?.title ?? '';
    })
  ];
  const selectedJoinedProject = setlistProjectFilter.kind === 'shared-project'
    ? joinedProjects.find((item) => item.id === setlistProjectFilter.projectId) ?? null
    : null;

  const isSetlistRoot = setlistProjectFilter.kind === 'all';
  const setlistsInScope = isSetlistRoot && !normalizedSetlistSearchQuery
    ? setlists.filter(item => !item.projectId)
    : filterOwnedSetlistsByProject(setlists, setlistProjectFilter);
  const joinedSetlistCandidates: JoinedSetlist[] = isSetlistRoot
    ? !normalizedSetlistSearchQuery ? joinedSetlists : [
        ...joinedSetlists,
        ...joinedProjects.flatMap((project) => project.setlists.map((setlist) => ({ ...setlist, isJoined: true } as JoinedSetlist)))
      ]
    : setlistProjectFilter.kind === 'shared-setlists'
      ? joinedSetlists
      : setlistProjectFilter.kind === 'shared-project'
        ? (joinedProjects.find((project) => project.id === setlistProjectFilter.projectId)?.setlists ?? [])
          .map((setlist) => ({ ...setlist, isJoined: true } as JoinedSetlist))
        : [];
  const joinedSetlistsInScope = dedupeJoinedSetlists(joinedSetlistCandidates,
    isSetlistRoot && !normalizedSetlistSearchQuery ? [...setlists, ...allJoinedProjectSetlists] : setlists);
  const archivedSetlistCount = setlistsInScope.filter((item) => item.archived).length;
  const visibleSetlists = showArchivedSetlists ? setlistsInScope : setlistsInScope.filter((item) => !item.archived);
  const filteredSetlists = searchItems(
    sortSetlistsForDisplay(visibleSetlists, setlistSortMode), setlistSearch, getSetlistSearchFields
  );
  const filteredJoinedSetlists = searchItems(
    sortSetlistsForDisplay(joinedSetlistsInScope, setlistSortMode), setlistSearch, getSetlistSearchFields
  );

  const { pinnedIds: pinnedProjectIds, togglePin: toggleProjectPin } = useProjectPins(authenticatedUser?.id, activeLibraryId);
  const activeProjects = sortProjectsByPin(projects.filter((item) => !item.archived), pinnedProjectIds);
  const archivedProjectsCount = projects.length - activeProjects.length;
  const visibleProjects = showArchivedProjects ? sortProjectsByPin(projects, pinnedProjectIds) : activeProjects;
  const rootProjectFolders = sortProjectsByPin([
    ...activeProjects.map(project => ({ id: project.id, name: project.name, count: setlists.filter(item => item.projectId === project.id && !item.archived).length, owned: project, shared: false })),
    ...joinedProjects.filter(project => !project.archived).map(project => ({ id: project.id, name: project.name, count: project.setlists.filter(item => !item.archived).length, owned: null, shared: true }))
  ], pinnedProjectIds);
  const selectedProject = setlistProjectFilter.kind === 'owned-project'
    ? projects.find((item) => item.id === setlistProjectFilter.projectId) ?? null
    : null;
  const managedJoinedProject = setlistPanelView === 'manageProjects'
    ? joinedProjects.find(project => project.id === projectMembersTargetId) ?? null : null;
  const managedProject = setlistPanelView === 'manageProjects'
    ? projects.find(project => project.id === projectMembersTargetId) ?? managedJoinedProject
    : null;
  const projectShareContext = managedProject ?? selectedProject ?? selectedJoinedProject;
  const rosterAvailable = Boolean(authenticatedUser && workspaceOwnerId === authenticatedUser.id
    && !usingStartupCache && !isLoadingCloudWorkspace && !isSwitchingLibrary);
  const canViewProjectMembers = Boolean(rosterAvailable && projectShareContext
    && (projectShareContext === managedJoinedProject || projectShareContext === selectedJoinedProject || canShareProject(projectShareContext)));
  const canViewSetlistMembers = Boolean(rosterAvailable && selectedSetlist && (canShareSelectedSetlist || selectedSetlistJoinedProject
    || (isJoinedSetlist && (selectedSetlist as JoinedSetlist).role === 'manager')));
  selectedSetlistForShareRef.current = selectedSetlist?.id ?? null;
  selectedProjectForShareRef.current = projectShareContext?.id ?? null;
  const activeSetlistShareStatus = selectedSetlistShareStatus?.resourceId === selectedSetlist?.id
    ? selectedSetlistShareStatus
    : null;
  const activeProjectShareStatus = selectedProjectShareStatus?.resourceId === projectShareContext?.id
    ? selectedProjectShareStatus
    : null;
  const selectedProjectShareTarget = selectedProject ?? selectedJoinedProject;
  const canShareSelectedProject = selectedProject
    ? canShareProject(selectedProject)
    : selectedJoinedProject?.role === 'manager';
  const ungroupedSetlistCount = setlists.filter((item) => (item.projectId ?? null) === null && !item.archived).length;
  const projectSetlistCount = (projectId: string) => setlists.filter((item) => item.projectId === projectId && !item.archived).length;
  const projectDirectoryLabel = language === 'zh' ? '專案與歌單' : 'Projects and setlists';
  const backToDirectory = language === 'zh' ? '返回專案與歌單' : 'Back to projects and setlists';
  const selectedProjectFilterLabel = setlistProjectFilter.kind === 'all'
    ? projectDirectoryLabel
    : setlistProjectFilter.kind === 'ungrouped'
      ? copy.ungroupedProject
      : setlistProjectFilter.kind === 'shared-setlists'
        ? copy.sharedWithMe
        : setlistProjectFilter.kind === 'owned-project'
          ? projects.find((project) => project.id === setlistProjectFilter.projectId)?.name ?? copy.untitledProject
          : joinedProjects.find((project) => project.id === setlistProjectFilter.projectId)?.name ?? copy.sharedWithMe;

  const isProjectPage = setlistPanelView === 'manageProjects'
    || (setlistPanelView === 'list' && (setlistProjectFilter.kind === 'owned-project' || setlistProjectFilter.kind === 'shared-project'));
  const workspaceModeBadge = !isSetlistMode ? copy.songModeBadge : isProjectPage ? (language === 'zh' ? '專案' : 'Project')
    : setlistPanelView === 'list' && isSetlistRoot ? projectDirectoryLabel : copy.setlistModeBadge;
  const setlistPageTitle = setlistPanelView === 'manageProjects'
    ? managedProject?.name || (showArchivedProjects ? (language === 'zh' ? '已歸檔專案' : 'Archived projects') : (language === 'zh' ? '專案管理' : 'Project management'))
    : setlistPanelView === 'list' ? (isSetlistRoot ? activeCloudLibrary?.name : selectedProjectFilterLabel)
      : selectedSetlist?.name || copy.untitledSetlist;
  const parentProjectName = selectedProject?.name ?? selectedJoinedProject?.name;
  const backToList = parentProjectName ? (language === 'zh' ? `返回「${parentProjectName}」的歌單` : `Back to setlists in ${parentProjectName}`)
    : isSetlistRoot ? backToDirectory : (language === 'zh' ? `返回${selectedProjectFilterLabel}` : `Back to ${selectedProjectFilterLabel}`);
  const phoneWorkspaceName = activeCloudLibrary?.name;
  const activeAppViewLabel = activeAppView === 'about'
    ? copy.about
    : activeAppView === 'help'
      ? copy.help
      : isSetlistMode
        ? setlistPageTitle
        : hasSongs ? song.title || copy.untitledSong : (activeCloudLibrary?.name ?? copy.songLibrary);

  const handleSetlistProjectFilterChange = (nextFilter: SetlistProjectFilter) => {
    resourceOpenSequence.current += 1;
    setProjectMembersTargetId(null);
    setSetlistProjectFilter(nextFilter);
    setShowArchivedSetlists(false);

  };
  const applyJoinedWorkspace = useStableEvent(({ joinedSetlists: nextSetlists, joinedProjects: nextProjects = [] }: JoinedWorkspace) => {
    setJoinedSetlists(nextSetlists);
    setJoinedProjects(nextProjects);
    if (!navigationMemoryReady) return;

    if (selectedJoinedProject && !nextProjects.some(project => project.id === selectedJoinedProject.id)) {
      handleSetlistProjectFilterChange({ kind: 'all' });
    }

    // A direct grant and a project grant can be removed independently.
    if (!isJoinedSetlist || selectedSetlist.id !== selectedSetlistId) return;
    const access = getJoinedSetlistAccess(selectedSetlist.id, {
      joinedSetlists: nextSetlists, joinedProjects: nextProjects
    });
    if (isSetlistMode && !access.editable && canArrangeJoinedSetlist) {
      setPreviewMetaEditTarget(null);
      setIsSetlistSongSortMode(false);
      toast.info(access.readable
        ? (language === 'zh' ? '這份共享歌單目前僅供檢視。尚未送出的編輯未儲存。' : 'This shared setlist is now read-only. Unsubmitted edits were not saved.')
        : (language === 'zh' ? '你已無法存取這份共享歌單。' : 'You no longer have access to this shared setlist.'),
      { id: 'shared-setlist-access' });
    }
    if (access.readable) return;

    setAllowDefaultSetlistSelection(false);
    setSelectedSetlistId(null);
    setSelectedSetlistSongId(null);
    setSetlistSongSearchQuery('');
    setSetlistPanelView(view => view === 'detail' || view === 'setlistMembers' ? 'list' : view);
  });
  // Filter from the full library (not filteredSongs) so the song-library search
  // query never leaks into the setlist "add songs" list.
  const filteredSongsForSetlist = React.useMemo(() => searchItems<StoredSong>(
    isJoinedSetlist ? (catalogue?.key === scopedListKey ? catalogue.songs.filter(item => !item.archivedAt) : []) : activeLibrarySongs,
    setlistSongSearch, getSongSearchFields, item => item.lyricsDoc
  ), [activeLibrarySongs, setlistSongSearch, searchDictionaryState, isJoinedSetlist, catalogue, scopedListKey]);

  useEffect(() => {
    if (navigationMemoryReady && setlistPanelView === 'setlistMembers' && !canViewSetlistMembers) {
      setSetlistPanelView(selectedSetlist ? 'detail' : 'list');
    }
  }, [navigationMemoryReady, setlistPanelView, canViewSetlistMembers, selectedSetlist?.id]);

  useEffect(() => {
    if (!navigationMemoryReady || !isPhoneSetlistDrawer) return;

    if (!selectedSetlist) {
      // Keep an intentional 'manageProjects' (or 'list') view; only setlist-bound
      // views fall back to the list when nothing is selected.
      setSetlistPanelView((view) => (view === 'detail' || view === 'addSongs' || view === 'setlistMembers') ? 'list' : view);
      return;
    }
  }, [navigationMemoryReady, isPhoneSetlistDrawer, selectedSetlist?.id]);

  useEffect(() => {
    setSetlistContextMenu(null);
    setMultiSelectedSetlistIds([]);
  }, [workspaceMode, setlistPanelView, setlistProjectFilter]);

  useEffect(() => {
    setMultiSelectedSetlistIds((current) => {
      const valid = current.filter((id) => setlists.some((item) => item.id === id && canManageSetlist(item)));
      return valid.length === current.length ? current : valid;
    });
  }, [setlists, isTeamWorkspace, activeLibraryRole, authenticatedUser?.id]);

  useEffect(() => {
    if (!navigationMemoryReady || isPhoneViewport) {
      return;
    }

    if (!isSetlistMode || !selectedSetlist) {
      // Only the views that REQUIRE a selected setlist fall back to the list.
      // The 'manageProjects' (and 'list') views are valid with no selection, so a new
      // user who opens 'manageProjects' isn't bounced straight back to the setlist list.
      setSetlistPanelView((view) => (view === 'detail' || view === 'addSongs' || view === 'setlistMembers') ? 'list' : view);
      return;
    }

    if (setlistPanelView === 'addSongs' && !canChangeSetlistEntries) {
      setSetlistPanelView('detail');
    }
  }, [navigationMemoryReady, canChangeSetlistEntries, setlistPanelView, isPhoneViewport, isSetlistMode, selectedSetlist?.id]);

  useEffect(() => () => {
    clearMobileLongPressTimer();
  }, []);


  useEffect(() => {
    if (!activeEditorSong) {
      setActiveSectionId(null);
      setActiveBar(null);
      return;
    }

    if (activeSectionId && activeEditorSong.sections.some((section) => section.id === activeSectionId)) {
      if (activeBar) {
        const targetSection = activeEditorSong.sections[activeBar.sIdx];
        if (!targetSection?.bars[activeBar.bIdx]) {
          setActiveBar(null);
        }
      }
      return;
    }

    setActiveSectionId(activeEditorSong.sections[0]?.id ?? null);
    setActiveBar(null);
  }, [activeBar, activeEditorSong, activeSectionId]);

  useEffect(() => {
    // The lyrics formatter is a pure local view toggle now; exit it whenever the
    // active song or setlist changes so we never land on it unexpectedly.
    setIsLyricsMode(false);
  }, [effectiveSelectedSetlist?.id, isSetlistMode, song?.id]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const handleResize = () => {
      setViewportWidth(window.innerWidth);
      setViewportHeight(window.innerHeight);
    };

    // Observe the layout viewport itself. Safari can settle on its new size
    // after orientationchange, even without another window resize event.
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(handleResize) : null;
    observer?.observe(document.documentElement);
    handleResize();
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const finePointerQuery = window.matchMedia('(pointer: fine)');
    const updateFinePointer = () => setHasFinePointer(finePointerQuery.matches);

    updateFinePointer();
    finePointerQuery.addEventListener('change', updateFinePointer);

    return () => {
      finePointerQuery.removeEventListener('change', updateFinePointer);
    };
  }, []);

  useEffect(() => {
    rememberPreference(SIDEBAR_WIDTH_STORAGE_KEY, String(sidebarWidth));
  }, [sidebarWidth]);

  useEffect(() => {
    rememberPreference(SETLIST_SORT_STORAGE_KEY, setlistSortMode);
  }, [setlistSortMode]);

  useEffect(() => {
    rememberPreference(LIBRARY_SORT_STORAGE_KEY, librarySortMode);
  }, [librarySortMode]);

  useEffect(() => {
    if (!isSidebarResizing) {
      return;
    }

    const handlePointerMove = (event: MouseEvent) => {
      const nextWidth = Math.max(
        responsiveSidebarMinWidth,
        Math.min(responsiveSidebarMaxWidth, event.clientX)
      );
      setSidebarWidth(nextWidth);
    };

    const handlePointerUp = () => {
      setIsSidebarResizing(false);
    };

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', handlePointerMove);
    window.addEventListener('mouseup', handlePointerUp);

    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('mouseup', handlePointerUp);
    };
  }, [isSidebarResizing, responsiveSidebarMaxWidth, responsiveSidebarMinWidth]);

  useEffect(() => {
    const repository = cloudRepositoryRef.current;
    const linkedSongs = songs.filter((item) => item.teamSource);

    if (!authenticatedUser || isTeamWorkspace || !repository || linkedSongs.length === 0) {
      setTeamSourceStatuses({});
      return;
    }

    let isCancelled = false;
    setTeamSourceStatuses((current) => {
      const next: typeof current = {};
      linkedSongs.forEach((linkedSong) => {
        next[linkedSong.id] = { ...current[linkedSong.id], isLoading: true };
      });
      return next;
    });

    const loadStatuses = async () => {
      const results = await Promise.all(linkedSongs.map(async (linkedSong) => {
        try {
          const sourceSong = await repository.loadTeamSourceSong(linkedSong);
          return {
            songId: linkedSong.id,
            status: sourceSong
              ? { latestUpdatedAt: sourceSong.updatedAt, isLoading: false }
              : { missing: true, isLoading: false }
          };
        } catch (error) {
          return {
            songId: linkedSong.id,
            status: {
              error: error instanceof Error ? error.message : 'Unable to load linked team song.',
              isLoading: false
            }
          };
        }
      }));

      if (isCancelled) return;
      setTeamSourceStatuses(Object.fromEntries(results.map((result) => [result.songId, result.status])));
    };

    void loadStatuses();

    return () => {
      isCancelled = true;
    };
  }, [authenticatedUser, isTeamWorkspace, linkedTeamSourceSignature, songs]);

  const isCurrentSaveWorkspace = (repository: typeof cloudRepositoryRef.current) =>
    cloudRepositoryRef.current === repository && activeLibraryIdRef.current === activeLibraryId;

  const performWorkspacePersistence = async (
    nextSongs: StoredSong[],
    nextSetlists: Setlist[],
    nextProjects: Project[],
    request: { queued: boolean; manual: boolean; preparingSourceSync?: boolean; leavingLibrary: boolean; epoch: number; startedOnline: boolean; repository: ReturnType<typeof createCloudRepository> | null }
  ) => {
    const { leavingLibrary, repository } = request;
    if (!isCurrentSaveWorkspace(repository)) {
      throw new Error(copy.authUnavailable);
    }
    const connectionUnchanged = () => request.startedOnline && navigator.onLine !== false
      && connectionEpoch.current === request.epoch;
    const reviewRequiredMessage = language === 'zh'
      ? '團隊修改已保留在本機，請重新連線後按「儲存修改」確認上傳。'
      : 'Team edits are kept locally. Reconnect and use Save Changes to upload them.';
    const assertTeamSaveConnection = () => {
      if (!connectionUnchanged() || !isCurrentSaveWorkspace(repository)) {
        if (teamSaveScope) teamDraftsAwaitingReview.current.add(teamSaveScope);
        throw new Error(reviewRequiredMessage);
      }
    };
    if (usingStartupCache) throw new Error(language === 'zh' ? '目前為離線模式，連線確認後才能儲存修改。' : 'Offline Mode. Reconnect before saving edits.');
    const input = { songs: nextSongs, setlists: nextSetlists };
    const stamped = stampChartEdits(input, { songs: savedSongs, setlists: savedSetlists }, Date.now());
    nextSongs = stamped.songs;
    nextSetlists = stamped.setlists;
    const adoptSavedTimes = () => {
      setSongs(current => adoptChartEditTimes({ songs: current, setlists: [] }, { songs: input.songs, setlists: [] }, { songs: nextSongs, setlists: [] }).songs);
      setSetlists(current => adoptChartEditTimes({ songs: [], setlists: current }, { songs: [], setlists: input.setlists }, { songs: [], setlists: nextSetlists }).setlists);
    };
    let backup: TeamDraft | null = null;
    const rememberFailedSave = () => {
      if (!authenticatedUser || !activeLibraryId || !teamSaveScope) return;
      // A queued request backs up the latest keyboard edit, even if its own
      // payload was captured earlier. Only its dispatched values might have committed.
      queueTeamRetry((!request.queued && backup) || compactTeamDraft({ version: 2, writerId: backup?.writerId,
        userId: authenticatedUser.id, libraryId: activeLibraryId, savedAt: Date.now(),
        workspace: { songs: nextSongs, setlists: nextSetlists, projects: nextProjects },
        baseline: { songs: savedSongs, setlists: savedSetlists, projects: savedProjects } }));
    };
    let localSavedAt: number | null = null;
    let localStorageError: unknown = null;
    if (isTeamWorkspace && authenticatedUser && activeLibraryId) {
      if (!teamDraft.ready) throw new Error('正在讀取本機團隊草稿，請稍候。');
      if (teamDraft.pending) throw new Error('請先處理本機團隊草稿。');
      try {
        backup = await teamDraft.backupForCloudSave(authenticatedUser.id, activeLibraryId,
          { ...input, projects: nextProjects }, { songs: nextSongs, setlists: nextSetlists, projects: nextProjects }, request.queued);
      } catch (error) {
        // A full local disk must not prevent an available cloud save.
        localStorageError = error;
      }
    }

    if (!isTeamWorkspace) {
      try {
        localSavedAt = await persistPersistentWorkspaceSnapshot(nextSongs, nextSetlists, nextProjects);
      } catch (error) {
        localStorageError = error;
      }
    }
    if (!isCurrentSaveWorkspace(repository)) throw new Error(copy.authUnavailable);
    const savedAt = localSavedAt ?? Date.now();

    if (!authenticatedUser || !repository) {
      if (localStorageError) {
        setSyncStatus('failed');
        const detail = localStorageError instanceof Error ? localStorageError.message : '';
        throw new Error(language === 'zh'
          ? `本機儲存失敗，畫面中的變更尚未安全保存。${detail ? `\n\n${detail}` : ''}`
          : `Local save failed. The changes visible on screen have not been stored safely.${detail ? `\n\n${detail}` : ''}`);
      }
      // A local comparison immediately reads the live refs and checks them
      // against IndexedDB. Commit the saved timestamps before taking its snapshot.
      if (request.preparingSourceSync) flushSync(adoptSavedTimes);
      else adoptSavedTimes();
      setSavedSongs(cloneSong(nextSongs));
      setSavedSetlists(cloneSong(nextSetlists));
      setSavedProjects(cloneSong(nextProjects));
      setLastSavedAt(savedAt);
      setSyncStatus('saved');
      return;
    }

    if (!navigator.onLine || (teamSaveScope && !connectionUnchanged())) {
      if (teamSaveScope) {
        recordTeamOffline();
        teamDraftsAwaitingReview.current.add(teamSaveScope);
        rememberFailedSave();
        setSyncStatus(localStorageError ? 'failed' : 'offline');
        if (localStorageError) throw new Error(language === 'zh' ? '目前沒有連線，而且本機草稿寫入失敗。請保留頁面並下載目前修改。' : 'Offline and unable to save a local draft. Keep this page open and download your changes.');
        if (leavingLibrary) {
          toast.info(language === 'zh' ? '原團隊的修改已存成這台裝置的草稿。' : 'Edits are saved as a draft for the previous team on this device.');
          return;
        }
        throw new Error(language === 'zh' ? '修改已保留為本機團隊草稿，恢復連線後會重試。' : 'The local team draft will retry when online.');
      }
      try {
        await savePendingSync({
          userId: authenticatedUser.id,
          libraryId: activeLibraryId ?? undefined,
          deletions: collectWorkspaceDeletions({ songs: nextSongs, setlists: nextSetlists, projects: nextProjects }, { songs: savedSongs, setlists: savedSetlists, projects: savedProjects }),
          setlistRevisions: editedSetlistRevisions(nextSetlists, savedSetlists),
          songs: cloneSong(nextSongs),
          setlists: cloneSong(nextSetlists),
          projects: cloneSong(nextProjects),
          savedAt
        });
      } catch (error) {
        setSyncStatus('failed');
        const detail = error instanceof Error ? error.message : '';
        throw new Error(language === 'zh'
          ? `離線變更無法加入待同步佇列。${detail ? `\n\n${detail}` : ''}`
          : `Offline changes could not be added to the pending sync queue.${detail ? `\n\n${detail}` : ''}`);
      }
      setSyncStatus('offline');
      return;
    }

    const personalScope = !isTeamWorkspace && activeLibraryId ? { userId: authenticatedUser.id, libraryId: activeLibraryId } : null;
    const previousQueue = personalScope ? await readPendingSyncRaw(personalScope).catch(() => null) : null;
    if (!isCurrentSaveWorkspace(repository)) throw new Error(copy.authUnavailable);
    let permissionFailureDetail: string | null = null;
    try {
      const requiresReview = Boolean(teamSaveScope && teamDraftsAwaitingReview.current.has(teamSaveScope));
      if (requiresReview && !request.manual) throw new Error(reviewRequiredMessage);
      if (teamSaveScope) setTeamSaveFailure(null);
      setSyncStatus('syncing');
      let teamRoleAtSave = isTeamWorkspace ? activeLibraryRoleRef.current : undefined;
      if (isTeamWorkspace) {
        try {
          if (requiresReview) {
            const libraries = await repository.listLibraries();
            assertTeamSaveConnection();
            const currentTeam = libraries.find(library => library.id === activeLibraryId && library.kind === 'team');
            if (!currentTeam) throw new TeamWorkspacePermissionError('team-setlist-read-only', activeLibraryId!);
            teamRoleAtSave = currentTeam.role;
          }
          assertTeamWorkspaceSaveAllowed(
            teamRoleAtSave!,
            { songs: nextSongs, setlists: nextSetlists, projects: nextProjects },
            { songs: savedSongs, setlists: savedSetlists, projects: savedProjects },
          );
        } catch (error) {
          if (!(error instanceof TeamWorkspacePermissionError)) throw error;
          const messages = {
            'team-library-read-only': '目前權限無法儲存曲庫修改。',
            'team-setlist-read-only': '目前權限無法儲存這份歌單，請確認歌單或專案的管理權限。',
            'team-project-read-only': '目前權限無法管理這個專案或移動其中的歌單。',
          };
          const draftMessage = localStorageError
            ? (language === 'zh' ? '本機草稿寫入失敗，請保留頁面並下載目前修改。' : 'The local draft could not be saved. Keep this page open and download your changes.')
            : (language === 'zh' ? '修改已保留在本機團隊草稿，請由有權限的人協助處理。' : 'Changes remain in your local team draft. Ask someone with the required access to help.');
          permissionFailureDetail = `${language === 'zh' ? messages[error.code] : error.message}\n\n${draftMessage}`;
          throw new Error(permissionFailureDetail);
        }
      }
      await syncWorkspaceDiff({
        repository,
        songs: nextSongs,
        setlists: nextSetlists,
        projects: nextProjects,
        savedSongs,
        savedSetlists,
        savedProjects,
        teamRole: teamRoleAtSave,
        beforeWrite: isTeamWorkspace ? assertTeamSaveConnection : undefined
      });
      if (teamSaveScope) {
        assertTeamSaveConnection();
        teamDraftsAwaitingReview.current.delete(teamSaveScope);
        setTeamRetry(null);
      }
    } catch (error) {
      const belongsToCurrentWorkspace = isCurrentSaveWorkspace(repository);
      if (teamSaveScope && belongsToCurrentWorkspace) {
        setTeamSaveFailure({ scope: teamSaveScope, detail: workspaceSaveError(error, language) });
      }
      if (teamSaveScope && belongsToCurrentWorkspace && authenticatedUser && activeLibraryId) {
        if (workspaceFailureReason(error) === 'revision') {
          conflictScope.current = teamSaveScope;
          void teamDraft.review();
        }
        teamDraftsAwaitingReview.current.add(teamSaveScope);
        if (!(error instanceof Error && error.message === reviewRequiredMessage)) {
          recordTeamSaveDiagnostic(authenticatedUser.id, activeLibraryId, error);
        }
        if (isTemporaryWorkspaceFailure(error) || !connectionUnchanged()) rememberFailedSave();
      }
      let pendingSyncError: unknown = null;
      if (!isTeamWorkspace) {
        try {
          await savePendingSync({
            userId: authenticatedUser.id,
            libraryId: activeLibraryId ?? undefined,
            deletions: collectWorkspaceDeletions({ songs: nextSongs, setlists: nextSetlists, projects: nextProjects }, { songs: savedSongs, setlists: savedSetlists, projects: savedProjects }),
            setlistRevisions: editedSetlistRevisions(nextSetlists, savedSetlists),
            songs: cloneSong(nextSongs),
            setlists: cloneSong(nextSetlists),
            projects: cloneSong(nextProjects),
            savedAt
          });
          if (belongsToCurrentWorkspace) {
            queuedEditSource.current = { ...input, projects: nextProjects, userId: authenticatedUser.id, libraryId: activeLibraryId, savedAt };
            if (isTemporaryWorkspaceFailure(error)) retryPendingSave.current?.();
          }
        } catch (pendingError) {
          pendingSyncError = pendingError;
        }
      }
      if (!belongsToCurrentWorkspace) throw new Error(copy.authUnavailable);
      setSyncStatus(navigator.onLine ? 'failed' : 'offline');
      if (leavingLibrary && isTemporaryWorkspaceFailure(error) && (isTeamWorkspace ? !localStorageError : !pendingSyncError)) {
        toast.info(isTeamWorkspace
          ? (language === 'zh' ? '原團隊的修改已存成這台裝置的草稿。' : 'Edits are saved as a draft for the previous team on this device.')
          : (language === 'zh' ? '個人區的修改已加入待同步佇列。' : 'Personal edits are queued for sync.'));
        return;
      }
      const fallbackMessage = language === 'zh' ? '這次修改尚未確認同步。' : 'Cloud sync has not been confirmed.';
      const detail = permissionFailureDetail ?? (error instanceof Error && error.message === reviewRequiredMessage
        ? reviewRequiredMessage : workspaceSaveError(error, language));
      const pendingDetail = isTeamWorkspace && localStorageError
        ? (language === 'zh' ? '本機草稿也無法儲存，請保留目前頁面。' : 'The local draft could not be saved either. Keep this page open.')
        : pendingSyncError
          ? (language === 'zh' ? '此外，變更也無法加入本機待同步佇列。' : 'The changes also could not be queued locally for sync.')
          : '';
      throw new Error([fallbackMessage, detail, pendingDetail].filter(Boolean).join('\n\n'));
    }

    try {
      if (isTeamWorkspace && authenticatedUser && activeLibraryId) {
        await removeTeamDraft(authenticatedUser.id, activeLibraryId, { songs: nextSongs, setlists: nextSetlists, projects: nextProjects });
      } else if (personalScope && previousQueue !== null) {
        const previous = parsePendingSync(previousQueue, personalScope);
        const queued = { songs: previous.songs, setlists: previous.setlists, projects: previous.projects };
        const source = queuedEditSource.current;
        if ((source?.userId === personalScope.userId && source.libraryId === personalScope.libraryId && source.savedAt === previous.savedAt) ||
            !hasUnsavedWorkspaceChanges({ songs: nextSongs, setlists: nextSetlists, projects: nextProjects }, queued)) {
          await clearPendingSync(personalScope, previousQueue);
        }
      }
    } catch {
      if (!isCurrentSaveWorkspace(repository)) return;
      toast.info(language === 'zh' ? '雲端已儲存，但無法清除本機待同步記錄。' : 'Saved to the cloud, but the local pending-sync record could not be cleared.');
    }
    if (!isCurrentSaveWorkspace(repository)) return;
    adoptSavedTimes();
    setSavedSongs(cloneSong(nextSongs));
    setSavedSetlists(cloneSong(nextSetlists));
    setSavedProjects(cloneSong(nextProjects));
    setLastSavedAt(savedAt);
    setSyncStatus('saved');
    if (localStorageError) {
      toast.info(language === 'zh' ? '雲端已儲存，但本機備份寫入失敗。' : 'Saved to the cloud, but the local backup could not be written.', {
        id: 'local-workspace-cache-warning'
      });
    }
  };

  const persistWorkspace = (
    nextSongs: StoredSong[],
    nextSetlists: Setlist[],
    nextProjects: Project[] = projects,
    options: { allowDuringLibraryTransition?: boolean; manual?: boolean; preparingSourceSync?: boolean } = {}
  ): Promise<void> => {
    if (libraryTransitionOwnerRef.current && !options.allowDuringLibraryTransition) {
      return Promise.reject(new Error(language === 'zh'
        ? '曲庫切換中，請稍候再儲存。'
        : 'The library is switching. Please save again when it finishes.'));
    }

    if (teamSaveScope && conflictScope.current === teamSaveScope) {
      return Promise.reject(new Error(language === 'zh' ? '雲端版本已變更，請先比對並確認本機草稿。' : 'The cloud version changed. Review your local draft first.'));
    }
    if (activeRetry && options.allowDuringLibraryTransition && authenticatedUser && activeLibraryId) {
      if (teamDraft.pending) return Promise.resolve();
      const backup = teamDraft.checkpoint(authenticatedUser.id, activeLibraryId);
      if (!backup) return Promise.reject(new Error(language === 'zh' ? '請等待本機草稿備份完成後再切換。' : 'Wait for the local draft backup before switching.'));
      return backup.then(async draft => {
        await setTeamDraftRetry(draft, true, activeRetry);
        toast.info(language === 'zh' ? '修改已備份至此裝置，返回團隊後會重試同步。' : 'Changes are backed up here. Sync will retry when you return to the team.');
      });
    }
    if (options.manual && !options.allowDuringLibraryTransition && teamSaveScope) {
      const reviewed = reviewedSave.current;
      const pending = activeRetry ?? (reviewed && JSON.stringify([reviewed.userId, reviewed.libraryId]) === teamSaveScope ? reviewed : null);
      if (pending) return retryTeamSave(pending, () => false, true);
    }
    const previousPersistence = workspacePersistenceInFlightRef.current;
    const request = { queued: Boolean(previousPersistence), epoch: connectionEpoch.current, startedOnline: navigator.onLine !== false,
      repository: cloudRepositoryRef.current, manual: options.manual === true,
      leavingLibrary: options.allowDuringLibraryTransition === true, preparingSourceSync: options.preparingSourceSync };
    const operation = (async () => {
      if (previousPersistence) {
        await previousPersistence.catch(() => undefined);
      }
      await performWorkspacePersistence(nextSongs, nextSetlists, nextProjects, request);
    })();

    workspacePersistenceInFlightRef.current = operation;
    void operation.then(
      () => {
        if (workspacePersistenceInFlightRef.current === operation) {
          workspacePersistenceInFlightRef.current = null;
        }
      },
      () => {
        if (workspacePersistenceInFlightRef.current === operation) {
          workspacePersistenceInFlightRef.current = null;
        }
      }
    );
    return operation;
  };

  const saveWorkspaceInBackground = (nextSongs: StoredSong[], nextSetlists: Setlist[], nextProjects = projects) => {
    const repository = cloudRepositoryRef.current;
    void persistWorkspace(nextSongs, nextSetlists, nextProjects).catch(() => {
      if (isCurrentSaveWorkspace(repository)) setSyncStatus(navigator.onLine ? 'failed' : 'offline');
    });
  };

  const historyScope = JSON.stringify([authenticatedUser?.id ?? 'local', activeLibraryId ?? 'local']);
  const historyFeedbackId = 'workspace-history-feedback';
  useEffect(() => () => toast.dismiss(historyFeedbackId), [historyScope, toast]);
  // The same setlist can be joined directly and through its project.
  const updateJoinedSetlistSongs = (id: string, update: (songs: SetlistSong[]) => SetlistSong[]) => {
    const apply = <T extends Setlist,>(list: T): T => list.id === id ? { ...list, songs: update(list.songs) } : list;
    setJoinedSetlists(current => current.map(apply));
    setJoinedProjects(current => current.map(project => project.setlists.some(list => list.id === id)
      ? { ...project, setlists: project.setlists.map(apply) } : project));
  };
  const historyLive = useRef({ scope: historyScope, songs, setlists, projects, joinedProjects, joinedSetlists });
  historyLive.current = { scope: historyScope, songs, setlists, projects, joinedProjects, joinedSetlists };
  const persistHistoryBaseline = useRef(persistWorkspace); persistHistoryBaseline.current = persistWorkspace;
  const historyDragGroup = useRef<string | undefined>(undefined);
  const historyRenameGroup = useRef<string | undefined>(undefined);
  const historyReplay = useRef(false);
  const [historyForwardBusy, setHistoryForwardBusy] = useState(false);
  const setlistSongSelectionKey = canChangeSetlistEntries && isSetlistMode && !isPerformanceMode
    && setlistPanelView === 'detail' && selectedSetlist
    ? JSON.stringify([historyScope, selectedSetlist.id]) : null;
  const [setlistSongSelection, setSetlistSongSelection] = useState<{ key: string; ids: Set<string> } | null>(null);
  const setlistSongSelectionActive = Boolean(setlistSongSelectionKey && setlistSongSelection?.key === setlistSongSelectionKey);
  const selectedSetlistSongEntries = setlistSongSelectionActive
    ? setlistSongsWithSource.filter(({ item }) => setlistSongSelection?.ids.has(item.id)) : [];
  const setlistSongRemovalInFlight = useRef(false);
  const allSetlistSongsSelected = setlistSongsWithSource.length > 0 && selectedSetlistSongEntries.length === setlistSongsWithSource.length;
  const setlistSongSelectionTrigger = useRef<HTMLButtonElement>(null);
  const setlistAddSongsTrigger = useRef<HTMLButtonElement>(null);
  const firstSetlistSongCheckbox = useRef<HTMLInputElement>(null);
  const setlistSongSelectionFocus = useRef<'first' | 'trigger' | null>(null);
  useEffect(() => {
    setSetlistSongSelection(current => current?.key === setlistSongSelectionKey ? current : null);
  }, [setlistSongSelectionKey]);
  useLayoutEffect(() => {
    if (historyForwardBusy) return;
    const target = setlistSongSelectionActive
      ? setlistSongSelectionFocus.current === 'first' ? firstSetlistSongCheckbox.current : null
      : setlistSongSelectionFocus.current === 'trigger'
        ? setlistSongSelectionTrigger.current ?? setlistAddSongsTrigger.current
        : null;
    setlistSongSelectionFocus.current = null;
    target?.focus({ preventScroll: !setlistSongSelectionActive });
  }, [historyForwardBusy, setlistSongSelectionActive]);
  const joinedHistoryWork = useRef({ scope: historyScope, pending: 0, queue: Promise.resolve() });
  useEffect(() => {
    joinedHistoryWork.current = { scope: historyScope, pending: 0, queue: Promise.resolve() };
    setHistoryForwardBusy(false);
  }, [historyScope]);
  const sharedWriteInterruptedMessage = language === 'zh'
    ? '連線中斷，這次共享歌單修改未送出。請重新連線後再操作。'
    : 'The connection was interrupted. Reconnect before making this shared setlist change.';
  const sharedWriteConnectionIsCurrent = (epoch: number) => navigator.onLine !== false && connectionEpoch.current === epoch;
  const assertSharedWriteConnection = (epoch: number) => {
    if (!sharedWriteConnectionIsCurrent(epoch)) throw new Error(sharedWriteInterruptedMessage);
  };
  const joinedWriteDeniedMessage = language === 'zh'
    ? '共享歌單的編輯權限已變更，這次修改未儲存。' : 'Editing access changed. This edit was not saved.';
  const refreshJoinedAfterDeniedWrite = useStableEvent(async (
    repository: ReturnType<typeof createCloudRepository>, scope: string
  ) => {
    const ownsScope = () => cloudRepositoryRef.current === repository && historyLive.current.scope === scope;
    if (!ownsScope()) return;
    toast.error(joinedWriteDeniedMessage, { id: 'shared-setlist-access' });
    try {
      const fresh = await repository.loadJoinedWorkspace();
      if (ownsScope()) applyJoinedWorkspace(fresh);
    } catch {
      // Keep the permission error visible. Normal polling will retry the read.
    }
  });
  const joinedOrderHistoryId = (entry: WorkspaceHistoryEntry, owned: Setlist[]) => {
    const [change] = entry.changes;
    return entry.changes.length === 1 && change.resource === 'setlist' && change.order
      && !owned.some(list => list.id === change.id) ? change.id : null;
  };
  const globalHistory = useWorkspaceHistory({
    scope: historyScope,
    canApply: (entry) => {
      const id = joinedOrderHistoryId(entry, setlists);
      return !id || getJoinedSetlistAccess(id, { joinedSetlists, joinedProjects }).editable;
    },
    enabled: navigationMemoryReady && !usingStartupCache && !isSwitchingLibrary && !isLoadingCloudWorkspace,
    apply: async (entry, direction) => {
      const repository = cloudRepositoryRef.current;
      const scope = historyScope;
      const epoch = connectionEpoch.current;
      const release = beginCloudMutation();
      toast.loading(language === 'zh'
        ? `正在${direction === 'undo' ? '撤銷' : '重做'}${entry.label.zh}…`
        : `${direction === 'undo' ? 'Undoing' : 'Redoing'} ${entry.label.en}…`, { id: historyFeedbackId, placement: 'history' });
      try {
        if (workspacePersistenceInFlightRef.current) await workspacePersistenceInFlightRef.current;
        if (historyLive.current.scope !== scope) throw new Error('Workspace changed.');
        const current = historyLive.current;
        // Shared project order entries use their role-checked endpoint, outside owned autosave.
        const joinedId = joinedOrderHistoryId(entry, current.setlists);
        if (joinedId && !getJoinedSetlistAccess(joinedId, current).editable) {
          throw new Error(joinedWriteDeniedMessage);
        }
        const joinedList = joinedId ? current.joinedSetlists.find(list => list.id === joinedId)
          ?? current.joinedProjects.flatMap(project => project.setlists).find(list => list.id === joinedId) : null;
        const before: HistoryWorkspace = { songs: current.songs, setlists: joinedList ? [joinedList] : current.setlists, projects: current.projects };
        let next = applyHistoryToWorkspace(before, entry, direction);
        if (repository) {
          if (!navigator.onLine) throw new Error(language === 'zh' ? '請連線後再撤銷雲端操作。' : 'Go online to undo a cloud action.');
          if (!joinedId) await persistHistoryBaseline.current(current.songs, current.setlists, current.projects);
          try {
            if (joinedId) assertSharedWriteConnection(epoch);
            entry = await repository.applyWorkspaceHistory(entry, direction, activeLibraryId ?? undefined);
          } catch (error) {
            if (!joinedId || !isSetlistWritePermissionError(error)) throw error;
            await refreshJoinedAfterDeniedWrite(repository, scope);
            throw new Error(joinedWriteDeniedMessage);
          }
          // The server preserves unrelated collaborative edits. Re-read its result
          // before advancing the saved baseline so a later save cannot hide them.
          try {
            if (joinedList) {
              const fresh = await repository.loadJoinedWorkspace();
              const restored = fresh.joinedSetlists.find(list => list.id === joinedList.id)
                ?? fresh.joinedProjects.flatMap(project => project.setlists).find(list => list.id === joinedList.id);
              if (restored) next = { ...next, setlists: [restored] };
            } else {
              const fresh = await repository.loadLibraryContent(activeLibraryId ?? await repository.getPersonalLibraryId());
              next = { songs: fresh.songs, setlists: fresh.setlists, projects: fresh.projects };
            }
          } catch {
            // The write is already committed; keep Undo/Redo aligned with it.
            // Normal workspace refresh will retry fetching the authoritative state.
            toast.info(language === 'zh' ? '操作已復原，暫時無法重新載入最新協作內容。' : 'Action restored; the latest collaborative content could not be refreshed yet.');
          }
        } else {
          await persistPersistentWorkspaceSnapshot(next.songs, next.setlists, next.projects);
        }
        if (historyLive.current.scope !== scope || cloudRepositoryRef.current !== repository) return entry;
        historyReplay.current = true;
        if (joinedList) {
          updateJoinedSetlistSongs(joinedList.id, () => next.setlists[0].songs);
        } else {
          setSongs(next.songs); setSetlists(next.setlists); setProjects(next.projects);
          setSavedSongs(cloneSong(next.songs)); setSavedSetlists(cloneSong(next.setlists)); setSavedProjects(cloneSong(next.projects));
          historyLive.current = { ...current, ...next };
        }
        setLastSavedAt(Date.now()); setSyncStatus('saved');
        return entry;
      } finally { historyReplay.current = false; release(); }
    },
    onError: error => toast.error(error instanceof Error ? error.message : (language === 'zh' ? '無法安全復原，操作記錄已保留。' : 'Unable to restore safely. History has been kept.'),
      { id: historyFeedbackId, placement: 'history' }),
    onComplete: (entry, direction) => {
      toast.dismiss('workspace-history-action');
      toast.success(language === 'zh' ? `已${direction === 'undo' ? '撤銷' : '重做'}${entry.label.zh}`
        : `${direction === 'undo' ? 'Undid' : 'Redid'} ${entry.label.en}`, { id: historyFeedbackId, placement: 'history' });
    }
  });
  const getSetlistSongRemovalKey = useStableEvent(() => (
    historyForwardBusy || globalHistory.busy || isSwitchingLibrary || isLoadingCloudWorkspace
      ? null : setlistSongSelectionKey
  ));
  const recordHistory = (zh: string, en: string, changes: WorkspaceHistoryChange[], group?: string,
    deletion?: Pick<WorkspaceHistoryEntry, 'trashId' | 'trashResource' | 'trashResources' | 'inverseTrash'>) => {
    if (historyReplay.current) return null;
    const entry = createWorkspaceHistoryEntry({ zh, en }, changes, group);
    if (entry && deletion) Object.assign(entry, deletion);
    globalHistory.record(entry);
    if(entry)toast.dismiss('workspace-history-action');
    if(entry && (deletion && !deletion.inverseTrash || zh==='歌曲排序' && !group)) {
      toast.success(language==='zh'?(zh==='歌曲排序'?'已調整歌曲順序':`已${zh}`):`Completed: ${en}`,{id:'workspace-history-action',duration:6500,
        action:{label:language==='zh'?'撤銷':'Undo',run:()=>{void globalHistory.undo(entry.id);}}});
    }
    return entry;
  };



  const replaceSongInLibrary = (songId: string, nextSong: Song) => {
    nextSong = normalizeSongBars(nextSong);
    const previous = songs.find(item => item.id === songId);
    if (previous && !isReferenceOnlySongChange(previous, nextSong)) recordHistory('歌曲編輯', 'song edit', [{ resource: 'song', id: songId, before: previous, after: { ...nextSong, id: songId, updatedAt: Date.now() } }]);
    setSongs((currentSongs) =>
      currentSongs.map((item) =>
        item.id === songId
          ? {
              ...cloneSong(nextSong),
              id: item.id,
              createdAt: item.createdAt,
              updatedAt: Date.now()
            }
          : item
      )
    );
  };

  const replaceSetlist = (setlistId: string, updater: (currentSetlist: Setlist) => Setlist) => {
    setSetlists((currentSetlists) =>
      currentSetlists.map((item) => {
        if (item.id !== setlistId) {
          return item;
        }

        const nextSetlist = updater(item);
        return {
          ...nextSetlist,
          songs: reindexSetlistSongs(nextSetlist.songs),
          updatedAt: Date.now()
        };
      })
    );
  };



  const syncSetlistSectionOrder = (currentOrder: string[], previousSong: Song, nextSong: Song) => {
    const normalizedCurrentOrder = sanitizeSetlistSectionOrder(currentOrder, previousSong);
    const previousDefaultOrder = getDefaultSectionOrder(previousSong);
    const isFollowingSongSectionOrder = normalizedCurrentOrder.length === previousDefaultOrder.length
      && normalizedCurrentOrder.every((sectionId, index) => sectionId === previousDefaultOrder[index]);

    if (isFollowingSongSectionOrder) {
      return getDefaultSectionOrder(nextSong);
    }

    return sanitizeSetlistSectionOrder(
      insertNewSetlistSectionsAfterSources(normalizedCurrentOrder, previousSong, nextSong),
      nextSong
    );
  };

  const handleSetlistSongContentChange = useStableEvent((nextSong: Song, insertion?: { sectionId: string; beforeSectionId: string }) => {
    if (!selectedSetlist || !selectedSetlistSong || !activeSetlistEditableSong) {
      return;
    }
    if (!canEditSelectedSetlistContent) {
      return;
    }

    // Only treat this edit as a key change if the editable song's key actually
    // changed; otherwise keep the user's existing setlist key override so that
    // editing other content (chords, lyrics, etc.) does not reset the key.
    const keyChangedInEdit = nextSong.currentKey !== activeSetlistEditableSong.currentKey;


    handleUpdateSetlistSong(selectedSetlistSong.id, (currentSetlistSong) => ({
      ...currentSetlistSong,
      overrideKey: keyChangedInEdit
        ? nextSong.currentKey
        : (currentSetlistSong.overrideKey ?? nextSong.currentKey),
      ...(!isCloudMode ? { capo: nextSong.capo ?? 0 } : {}),
      sectionOrder: (() => {
        const order = syncSetlistSectionOrder(currentSetlistSong.sectionOrder, activeSetlistEditableSong, nextSong);
        if (!insertion) return order;
        const withoutInserted = order.filter(id => id !== insertion.sectionId);
        const index = withoutInserted.indexOf(insertion.beforeSectionId);
        if (index < 0) return order;
        withoutInserted.splice(index, 0, insertion.sectionId);
        return withoutInserted;
      })(),
      songData: cloneSong(normalizeSongBars(nextSong))
    }));
  });

  const handleSetlistSongTempoChange = (itemId: string, tempo: number | undefined, options?: { updateWorkspace?: boolean }) => {
    if (!canEditSelectedSetlistTempo) return;
    const entry = setlistSongsWithSource.find(({ item }) => item.id === itemId);
    if (!entry) return;
    if (canArrangeJoinedSetlist) {
      const previous = entry.item.songData ?? entry.sourceSong;
      return saveJoinedSetlistSongSettings(entry.item.setlistId, itemId, { tempo: tempo ?? null }, normalizeTempoBpm(previous.tempo) ?? null);
    }
    if (!options?.updateWorkspace && activePreviewEditSession?.previewIdentity === itemId) {
      applyPreviewEditDraft({ ...activePreviewEditSession.draftSong, tempo }, { mergeKey: 'tempo' });
      return;
    }
    const previous = entry.item.songData ?? entry.sourceSong;
    if (previous.tempo === tempo) return;

    handleUpdateSetlistSong(itemId, current => ({
      ...current,
      songData: { ...cloneSong(current.songData ?? entry.sourceSong), tempo }
    }));
  };

  const handleSetlistSongBarRowCountChange = (itemId: string, barRowCount: 1 | 2 | 3) => {
    if (!canEditSelectedSetlistContent) return;
    const entry = setlistSongsWithSource.find(({ item }) => item.id === itemId);
    if (!entry) return;
    if (activePreviewEditSession?.previewIdentity === itemId) {
      applyPreviewEditDraft({ ...activePreviewEditSession.draftSong, barRowCount, setlistBarRowCount: barRowCount }, { mergeKey: 'barRowCount' });
      return;
    }
    if (entry.item.songData?.setlistBarRowCount === barRowCount) return;
    handleUpdateSetlistSong(itemId, current => ({
      ...current,
      songData: { ...cloneSong(current.songData ?? entry.sourceSong), barRowCount, setlistBarRowCount: barRowCount }
    }));
  };

  const canAdoptOriginalTempo = canEditSelectedSetlistContent && canEditTeamSongs && !isJoinedSetlist
    && !usingStartupCache && (!isCloudMode || networkOnline);
  const handleAdoptOriginalTempo = async (itemId: string, tempo: number) => {
    const entry = setlistSongsWithSource.find(({ item }) => item.id === itemId);
    const source = entry && songsRef.current.find(item => item.id === entry.item.songId && !item.archivedAt);
    if (!canAdoptOriginalTempo || !entry || !source || normalizeTempoBpm(source.tempo) !== undefined) {
      throw new Error(language === 'zh' ? '原始速度或編輯權限已變更，請重新開啟速度選單。' : 'The original tempo or permissions changed. Reopen the tempo control.');
    }
    const repository = cloudRepositoryRef.current, requestLibraryId = activeLibraryId, requestScope = historyScope;
    if (isCloudMode && (!repository || !requestLibraryId || !navigator.onLine)) throw new Error(language === 'zh' ? '請連線後再設定歌曲原始速度。' : 'Reconnect before setting the original tempo.');
    setHistoryForwardBusy(true);
    const release = beginCloudMutation();
    try {
      // Clicking this explicit action also applies any number still in the
      // input. Ordinary Apply/stepper changes never write the library tempo.
      handleSetlistSongTempoChange(itemId, tempo);
      await waitForWorkspaceStateCommit();
      if (isCloudMode) await flushTeamSongDraftsBeforeMutation();
      if (historyLive.current.scope !== requestScope) throw new Error(copy.cloudSyncFailed);
      const result = isCloudMode
        ? await repository!.setOriginalTempoIfUnset(source.id, tempo, requestLibraryId!)
        : { before: source, after: { ...source, tempo, updatedAt: Date.now() } };
      if (historyLive.current.scope !== requestScope) return;
      const update = (items: StoredSong[]) => items.map(item => item.id === source.id ? result.after : item);
      setSongs(update);
      if (isCloudMode) setSavedSongs(update);
      recordHistory('設定歌曲原始速度', 'set original song tempo', [{ resource: 'song', id: source.id, before: result.before, after: result.after }]);
      toast.success(language === 'zh' ? `已將 ${tempo} BPM 設為「${source.title}」的原始速度。` : `Set ${tempo} BPM as the original tempo of “${source.title}”.`);
    } catch (error) {
      if (isCloudMode) setLibrarySongRefreshVersion(version => version + 1);
      const code = (error as { code?: string })?.code;
      const messages: Record<string, string> = {
        'original-tempo-exists': '歌曲庫已有人設定速度，未覆蓋來源。請重新開啟速度選單。',
        'original-tempo-source-unavailable': '找不到這首歌的來源，請確認它是否已移到歌曲庫的垃圾桶。',
        'original-tempo-conflict': '來源歌曲已變更或存取權不足，未覆蓋來源。請重新確認。'
      };
      if (language === 'zh' && code && messages[code]) throw new Error(messages[code]);
      throw error;
    } finally { release(); setHistoryForwardBusy(false); }
  };

  const handleBookLyricsChange = useStableEvent((itemId: string, lyricsDoc: Song['lyricsDoc']) => {
    if (!canEditSelectedSetlistContent) return;
    const entry = setlistSongsWithSource.find(({ item }) => item.id === itemId);
    if (!entry) return;
    const previous = ensureSongEditingIds(normalizeSongBars(cloneSong(entry.item.songData ?? entry.sourceSong)));

    handleUpdateSetlistSong(itemId, current => ({ ...current, songData: { ...previous, lyricsDoc } }));
  });

  const runSelectionChange = async (applySelection: () => void, onStart?: () => void) => {
    const performSelectionChange = async () => {
      onStart?.();
      setActiveAppView('sheet');

      // Always persist silently in the background when switching songs so the user
      // is never interrupted by a save prompt (changes are never lost).
      if (workspaceIsDirty) {
        try {
          await persistWorkspace(songs, setlists);
        } catch {
          // Keep edits in memory and still switch; the next save will retry.
        }
      }

      applySelection();
    };

    if (previewEditSession?.dirty) {
      pendingPreviewTransitionRef.current = () => { void performSelectionChange(); };
      setIsPreviewEditExitPromptOpen(true);
      return;
    }
    if (previewEditSession) {
      setPreviewEditSession(null);
    }
    await performSelectionChange();
  };

  const handleSaveLibrary = useStableEvent(async () => {
    const repository = cloudRepositoryRef.current;
    try {
      await persistWorkspace(songs, setlists, projects, { manual: true });
    } catch (error) {
      if (!isCurrentSaveWorkspace(repository)) return;
      toast.error(error instanceof Error ? error.message : copy.cloudSyncFailed);
    }
  });

  const handleAppViewChange = (nextView: AppView) => {
    if (previewEditSession?.dirty) {
      pendingPreviewTransitionRef.current = () => {
        setPreviewEditSession(null);
        setActiveAppView((currentView) => currentView === nextView ? 'sheet' : nextView);
      };
      setIsPreviewEditExitPromptOpen(true);
      return;
    }
    if (previewEditSession) setPreviewEditSession(null);
    setActiveAppView((currentView) => currentView === nextView ? 'sheet' : nextView);
  };

  const handleToggleHandwriting = () => {
    if (!authenticatedUser) return;
    const open = !isHandwriting;
    const change = () => {
      setPreviewEditSession(null);
      if (isLyricsMode && open) { setIsLyricsContinuous(true); setIsLyricsReading(true); }
      setIsSidebarPinned(false); setIsSidebarHovered(false); setIsMobileNavOpen(false);
      setIsHandwriting(open);
    };
    if (previewEditSession?.dirty) {
      pendingPreviewTransitionRef.current = change;
      setIsPreviewEditExitPromptOpen(true);
      return;
    }
    change();
  };
  useEffect(() => {
    if (activePreviewEditSession || !authenticatedUser || (isLyricsMode && (!isLyricsReading || !isLyricsContinuous))) setIsHandwriting(false);
  }, [activePreviewEditSession, isLyricsMode, isLyricsReading, isLyricsContinuous, authenticatedUser?.id]);

  const handleToggleLibraryEditing = () => {
    if (!isLibraryEditing && !canEditTeamSongs) {
      toast.error(language === 'zh' ? '你沒有管理這個團隊歌曲庫的權限。' : 'You do not have permission to manage this team song library.');
      return;
    }

    setLibraryActionMode(current => current === 'manage' ? 'browse' : 'manage');
  };

  const focusLibraryActions = () => window.requestAnimationFrame(() => {
    libraryHeaderActions.current?.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')?.focus({ preventScroll: true });
  });

  const openShareSongPicker = () => {
    setSharePickerQuery(browseLibraryQuery);
    setLibraryActionMode('share');
  };

  const applyWorkspaceSnapshot = (
    workspace: { songs: StoredSong[]; setlists: Setlist[]; joinedSetlists: JoinedSetlist[]; projects: Project[]; joinedProjects?: JoinedProject[]; lastSavedAt: number | null },
    libraryId = activeLibraryId
  ) => {
    const workspaceSongs = workspace.songs.filter(song => !isLocalOnlySymbolTestSong(song));
    setSongs(workspaceSongs);
    setSavedSongs(cloneSong(workspaceSongs));
    setSetlists(workspace.setlists);
    setSavedSetlists(cloneSong(workspace.setlists));
    setProjects(workspace.projects);
    setSavedProjects(cloneSong(workspace.projects));
    setJoinedSetlists(workspace.joinedSetlists);
    setJoinedProjects(workspace.joinedProjects ?? []);
    setLastSavedAt(workspace.lastSavedAt);


    setSelectedLibrarySongIds([]);
    setLibraryActionMode('browse');
    setSelectedSongId(pickAvailableSongId(workspaceSongs, [
      getStoredSelectedSongId(libraryId),
      selectedSongId
    ]));
    const nextSetlist = pickAvailableSetlist(
      workspace.setlists,
      workspace.joinedSetlists,
      workspace.joinedProjects ?? [],
      [
        getStoredSelectedSetlistId(),
        selectedSetlistId
      ]
    );
    setSelectedSetlistId(nextSetlist?.id ?? null);
    setSelectedSetlistSongId(pickAvailableSetlistSongId(nextSetlist, [
      getStoredSelectedSetlistSongId(),
      selectedSetlistSongId
    ]));
    setSetlistProjectFilter((currentFilter) => validateSetlistProjectFilter(
      currentFilter,
      workspace.projects,
      workspace.joinedProjects ?? []
    ));
    // Library changes keep the current workspace mode, including empty teams.
    // The scoped navigation memory restores the destination once this library
    // snapshot is ready; use the overview while the transition is still busy.
    setSetlistPanelView('list');
    setSetlistContextMenu(null);
    setMultiSelectedSetlistIds([]);
    setProjectPicker(null);

    setSetlistSearchQuery('');
    setShowArchivedSetlists(false);
  };

  const handleSwitchCloudLibrary = async (libraryId: string, decision?: 'save' | 'discard', target?: SharedResourceTarget) => {
    resourceOpenSequence.current += 1;
    const repository = cloudRepositoryRef.current;
    const account = authenticatedUser;
    if (!account || (!usingStartupCache && !repository) || libraryId === activeLibraryId || libraryTransitionOwnerRef.current) return;
    if (cloudMutationCountRef.current > 0) {
      toast.info(language === 'zh'
        ? '目前的雲端操作完成後才能切換曲庫。'
        : 'Wait for the current cloud operation to finish before switching libraries.');
      return;
    }
    if (previewEditSessionRef.current?.dirty) {
      if (!decision) { setPendingWorkspaceSwitch({ libraryId, target }); return; }
      if (decision === 'save') commitPreviewEditSession(previewEditSessionRef.current);
      else setPreviewEditSession(null);
      // Read the newly committed/discarded draft from the next render.
      window.requestAnimationFrame(() => {
        void switchCloudLibraryHandlerRef.current?.(libraryId, decision, target);
      });
      return;
    }
    const previousLibraryId = activeLibraryIdRef.current;
    const isLeavingRevokedLibrary = Boolean(
      previousLibraryId && revokedLibraryIdsRef.current.has(previousLibraryId)
    );
    if (isLeavingRevokedLibrary && workspaceIsDirty) {
      const confirmed = await appDialog.confirm({
        title: language === 'zh' ? '捨棄未儲存修改？' : 'Discard unsaved edits?',
        message: language === 'zh'
          ? '你已失去這個團隊的存取權；未儲存修改目前只保留在畫面上。切換曲庫會捨棄這些修改，確定要繼續嗎？'
          : 'You no longer have access to this team. Unsaved edits only remain on this screen. Switching libraries will discard them. Continue?',
        confirmLabel: language === 'zh' ? '捨棄並切換' : 'Discard and switch',
        cancelLabel: copy.cancel,
        tone: 'danger',
      });
      if (!confirmed) return;
    }
    if (workspaceIsDirty && !isLeavingRevokedLibrary && !isAutoSaveEnabled && !decision) {
      setPendingWorkspaceSwitch({ libraryId, target });
      return;
    }
    const transitionOwner = Symbol('manual-library-switch');
    libraryTransitionOwnerRef.current = transitionOwner;
    let switchWasActivated = false;

    try {
      setIsSwitchingLibrary(true);
      setAuthUiError(null);
      teamLibraryRefreshGenerationRef.current += 1;
      assignmentAccessRefreshGenerationRef.current += 1;
      setlistShareStatusGenerationRef.current += 1;
      projectShareStatusGenerationRef.current += 1;
      setSelectedSetlistShareStatus(null);
      setIsLoadingSetlistShareStatus(false);
      setSelectedProjectShareStatus(null);
      setIsLoadingProjectShareStatus(false);

      if (workspaceIsDirty && !isLeavingRevokedLibrary && decision !== 'discard') {
        try {
          await persistWorkspace(songs, setlists, projects, { allowDuringLibraryTransition: true, manual: decision === 'save' });
        } catch (error) {
          if (!decision && workspaceAccount.current === account.id) setPendingWorkspaceSwitch({ libraryId, target });
          throw error;
        }
      }

      // A save that began before the switch may still be using the repository.
      // Never redirect that operation halfway through its multi-row diff.
      if (workspacePersistenceInFlightRef.current) {
        if (isLeavingRevokedLibrary || decision === 'discard') {
          await workspacePersistenceInFlightRef.current.catch(() => undefined);
        } else {
          await workspacePersistenceInFlightRef.current;
        }
      }

      // Reading another library is side-effect free. Keep every write pointed
      // at the current workspace until the complete target snapshot is ready.
      const current = () => workspaceAccount.current === account.id && cloudRepositoryRef.current === repository
        && libraryTransitionOwnerRef.current === transitionOwner && !revokedLibraryIdsRef.current.has(libraryId);
      const rememberTarget = async (workspace: WorkspaceSnapshot) => {
        const key = getNavigationStorageKey(account.id, libraryId);
        const library = cloudLibraries.find(item => item.id === libraryId);
        let location = target ? resourceLocation(target, workspace, library?.kind === 'personal') : null;
        if (target && !location) throw new Error(language === 'zh' ? '這份內容已不在可存取的工作區。' : 'This item is no longer available in the destination workspace.');
        if (!target && repository && library && navigator.onLine) {
          const remembered = rememberedResource(loadNavigationLocation(key));
          if (!remembered) return;
          const shared = library.kind === 'personal';
          if (!resourceLocation(remembered, workspace, shared)) return;
          const otherWorkspace = shared
            ? await readWorkspaceWithTimeout(findAdminResourceTeam(repository, cloudLibraries, remembered), language)
            : await readWorkspaceWithTimeout(findDelegatedWorkspace(repository, cloudLibraries, library, workspace, remembered), language);
          if (!otherWorkspace || !current()) return;
          // The user selected this workspace explicitly. Show its list; opening
          // the old shared item again will take them to their authorized editor.
          location = { version: 1, workspaceMode: 'setlists', filter: { kind: 'all' }, parentFilter: { kind: 'all' },
            view: 'list', setlistId: null, songId: null };
        }
        if (!location || !current()) return;
        resourceDestination.current = { userId: account.id, libraryId, location };
        // The cached-workspace path remounts the app; retain the same destination there.
        saveNavigationLocation(key, location);
      };
      const openCache = async () => {
        if (target) return false;
        const cached = await getViewedLibrary(account.id, libraryId);
        if (!cached || !current()) return false;
        const libraries = cloudLibraries.filter(library => !revokedLibraryIdsRef.current.has(library.id)
          && (!confirmedLibraryIds.current || confirmedLibraryIds.current.has(library.id)));
        const summary = libraries.find(library => library.id === libraryId);
        if (!summary) return false;
        if (usingStartupCache && startupCache) rememberViewedLibrary(startupCache);
        saveActiveLibraryPreference(account.id, libraryId);
        onOpenLibrary({ ...cached, user: account, library: summary, libraries }, 'cache');
        return true;
      };
      if ((usingStartupCache || isOfflineMode || !navigator.onLine) && await openCache()) return;
      if (!current()) return;
      if (!repository || !hasVerifiedAuth || !navigator.onLine) {
        toast.info(language === 'zh' ? '這台裝置還沒有這個工作區的離線副本，請在連線後開啟。' : 'This workspace has no offline copy on this device. Open it when connected.');
        return;
      }
      let workspace: WorkspaceSnapshot;
      try {
        if (usingStartupCache) {
          const libraries = await readWorkspaceWithTimeout(repository.listLibraries(), language);
          if (!current()) return;
          confirmedLibraryIds.current = new Set(libraries.map(item => item.id));
          const library = libraries.find(item => item.id === libraryId);
          if (!library) {
            setCloudLibraries(libraries);
            throw new Error(language === 'zh' ? '你已無法存取這個工作區。' : 'You no longer have access to this workspace.');
          }
          workspace = await readWorkspaceWithTimeout(repository.loadLibraryWorkspace(libraryId), language);
          if (!current()) return;
          saveActiveLibraryPreference(account.id, libraryId);
          await rememberTarget(workspace);
          if (!current()) return;
          onOpenLibrary({ version: 1, cachedAt: Date.now(), user: account, library, libraries, workspace }, 'server');
          return;
        }
        workspace = await readWorkspaceWithTimeout(repository.loadLibraryWorkspace(libraryId), language);
      } catch (error) {
        if (!current()) return;
        if (isTemporaryWorkspaceFailure(error) && await openCache()) return;
        throw error;
      }
      if (!current()) return;
      await rememberTarget(workspace);
      if (!current()) return;
      manualLibrary.current = { userId: account.id, id: libraryId };
      repository.setActiveLibrary(libraryId);
      activeLibraryIdRef.current = libraryId;
      switchWasActivated = true;
      applyWorkspaceSnapshot(workspace, libraryId);
      setPreviewEditSession(null);
      setActiveLibraryId(libraryId);
      setIsRefreshingTeamLibrary(false);
      setTeamLibraryUpdatePending(false);
      setTeamManagement(null);
      setIsTeamManagementOpen(false);
      setIsTeamSongImportOpen(false);
      setPersonalImportSongs([]);
      if (previousLibraryId) {
        revokedLibraryIdsRef.current.delete(previousLibraryId);
      }
      saveActiveLibraryPreference(authenticatedUser?.id, libraryId);
      setSyncStatus('saved');
    } catch (error) {
      if (switchWasActivated) {
        teamLibraryRefreshGenerationRef.current += 1;
        assignmentAccessRefreshGenerationRef.current += 1;
        activeLibraryIdRef.current = previousLibraryId;
        repository?.setActiveLibrary(previousLibraryId);
      }
      const message = getTeamFeatureErrorMessage(error, language);
      setAuthUiError(message);
      toast.error(message, { id: 'workspace-switch-error' });
      setSyncStatus(navigator.onLine ? 'failed' : 'offline');
    } finally {
      if (libraryTransitionOwnerRef.current === transitionOwner) {
        libraryTransitionOwnerRef.current = null;
        setIsSwitchingLibrary(false);
      }
    }
  };
  switchCloudLibraryHandlerRef.current = handleSwitchCloudLibrary;

  const openSharedResource = async (
    target: SharedResourceTarget, openHere: (isCurrent: () => boolean) => void | Promise<void>,
  ) => {
    const generation = ++resourceOpenSequence.current;
    const repository = cloudRepositoryRef.current;
    const originLibrary = activeLibraryIdRef.current;
    const current = () => resourceOpenSequence.current === generation && cloudRepositoryRef.current === repository
      && workspaceAccount.current === authenticatedUser?.id && activeLibraryIdRef.current === originLibrary;
    try {
      if (repository && hasVerifiedAuth && navigator.onLine) {
        const resolved = await readWorkspaceWithTimeout(findAdminResourceTeam(repository, cloudLibraries, target), language);
        if (!current()) return;
        const team = resolved?.team;
        if (resolved && resolved.libraries !== cloudLibraries) {
          confirmedLibraryIds.current = new Set(resolved.libraries.map(library => library.id));
          setCloudLibraries(resolved.libraries);
        }
        if (team && team.id === originLibrary) {
          setWorkspaceMode('setlists');
          if (target.kind === 'project') selectProjectInWorkspace(target.id);
          else selectSetlistInWorkspace(target.id);
          return;
        }
        let destination = team;
        if (!team && isTeamWorkspace) {
          const personal = cloudLibraries.find(library => library.kind === 'personal');
          if (personal && repository.getSharedManagerScope
              && await readWorkspaceWithTimeout(repository.getSharedManagerScope(target.kind, target.id), language)) destination = personal;
        }
        if (!current()) return;
        if (destination) {
          await switchCloudLibraryHandlerRef.current?.(destination.id, undefined, target);
          return;
        }
      }
      if (current()) await openHere(current);
    } catch (error) {
      if (current()) toast.error(getTeamFeatureErrorMessage(error, language));
    }
  };

  const refreshCloudLibraries = async () => {
    const repository = cloudRepositoryRef.current;
    if (!repository) return;
    try {
      const libraries = await repository.listLibraries();
      setCloudLibraries(libraries);
      setTeamFeatureError(null);
      if (!activeLibraryId) {
        setActiveLibraryId(libraries.find((library) => library.kind === 'personal')?.id ?? libraries[0]?.id ?? null);
      }
    } catch (error) {
      setTeamFeatureError(getTeamFeatureErrorMessage(error, language));
    }
  };

  const handleCreateTeam = async (event?: React.FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    const repository = cloudRepositoryRef.current;
    if (!repository) {
      setAuthUiError(copy.authUnavailable);
      return;
    }

    if (teamFeatureError && isTeamFeatureSchemaError(teamFeatureError)) {
      setAuthUiError(teamFeatureError);
      return;
    }

    const name = newTeamName.trim();
    if (!name) return;

    try {
      setIsCreatingTeam(true);
      setSyncStatus('syncing');
      const library = await repository.createTeam(name);
      const libraries = await repository.listLibraries();
      setCloudLibraries(libraries);
      setTeamFeatureError(null);
      setNewTeamName('');
      setIsCreateTeamOpen(false);
      await handleSwitchCloudLibrary(library.id);
      setSyncStatus('saved');
    } catch (error) {
      setSyncStatus(navigator.onLine ? 'failed' : 'offline');
      const message = getTeamFeatureErrorMessage(error, language);
      setTeamFeatureError(message);
      setAuthUiError(message);
    } finally {
      setIsCreatingTeam(false);
    }
  };

  const loadTeamManagement = async () => {
    const repository = cloudRepositoryRef.current;
    const requestId = ++teamManagementRequestRef.current;
    const libraryId = activeCloudLibrary?.id;
    const isCurrent = () => teamManagementRequestRef.current === requestId
      && cloudRepositoryRef.current === repository && activeLibraryIdRef.current === libraryId;
    if (!repository || !activeCloudLibrary || !canManageActiveTeam) {
      setTeamManagement(null);
      return false;
    }

    setTeamManagementError(null);
    try {
      setIsLoadingTeamManagement(true);
      const snapshot = await repository.getTeamManagement(activeCloudLibrary.id);
      if (!isCurrent()) return false;
      setTeamManagement(snapshot);
      setAuthUiError(null);
      return true;
    } catch (error) {
      if (!isCurrent()) return false;
      setTeamManagementError(getTeamFeatureErrorMessage(error, language));
      // A failed refresh must not erase the directory or a confirmed role
      // change. Keep the last snapshot visible with the retryable error.
      setAuthUiError(getTeamFeatureErrorMessage(error, language));
      return false;
    } finally {
      if (isCurrent()) setIsLoadingTeamManagement(false);
    }
  };

  const requireCurrentTeam = () => {
    const repository = cloudRepositoryRef.current;
    const team = activeCloudLibrary;
    if (!repository || !team || team.kind !== 'team' || activeLibraryIdRef.current !== team.id
      || workspaceAccount.current !== authenticatedUser?.id || !isTeamAdministrator(activeLibraryRoleRef.current)) {
      throw new Error(language === 'zh' ? '團隊權限已變更，請重新開啟管理畫面。' : 'Your team access has changed. Reopen team management.');
    }
    return { repository, team };
  };

  const requireCurrentOwner = () => {
    const { repository, team } = requireCurrentTeam();
    if (!repository.teamOwnership || !authenticatedUser || team.ownerUserId !== authenticatedUser.id || activeLibraryRoleRef.current !== 'owner') {
      throw new Error(language === 'zh' ? '這項操作限目前的團隊擁有者。' : 'Only the current team owner can do this.');
    }
    return { operations: repository.teamOwnership, team, owner: authenticatedUser.id };
  };

  const finishOwnerDraft = async () => {
    if (previewEditSessionRef.current?.dirty) throw new Error(language === 'zh' ? '請先完成譜面編輯，再執行這項操作。' : 'Finish the open score edit first.');
    if (workspacePersistenceInFlightRef.current) await workspacePersistenceInFlightRef.current;
    if (workspaceIsDirtyRef.current) await persistWorkspace(songs, setlists, projects, { manual: true });
  };

  const renameActiveTeam = async (previous: string, name: string) => {
    const { operations, team } = requireCurrentOwner();
    await operations.rename(team.id, previous, name);
    if (workspaceAccount.current === authenticatedUser?.id) {
      setCloudLibraries(rows => rows.map(row => row.id === team.id ? {...row, name} : row));
    }
  };

  const transferActiveTeam = async (successor: string) => {
    await finishOwnerDraft();
    const { operations, team, owner } = requireCurrentOwner();
    await operations.transfer(team.id, owner, successor);
    if (workspaceAccount.current !== owner) return;
    setCloudLibraries(rows => rows.map(row => row.id === team.id ? {...row, ownerUserId: successor, role: 'viewer'} : row));
    setIsTeamManagementOpen(false);
    toast.success(language === 'zh' ? '團隊所有權已轉讓。' : 'Team ownership transferred.');
  };

  const deleteActiveTeam = async (name: string, revision: string) => {
    await finishOwnerDraft();
    const { operations, team, owner } = requireCurrentOwner();
    await operations.remove(team.id, owner, name, revision);
    void forgetDeletedWorkspace(owner, team.id);
    if (workspaceAccount.current !== owner || activeLibraryIdRef.current !== team.id) return;
    revokedLibraryIdsRef.current.add(team.id);
    setCloudLibraries(rows => rows.map(row => row.id === team.id ? {...row, role: 'viewer'} : row));
    setIsTeamManagementOpen(false);
    applyWorkspaceSnapshot({ songs: [], projects: [], setlists: [], joinedSetlists: [], joinedProjects: [], lastSavedAt: Date.now() }, team.id);
    if (personalCloudLibrary) await handleSwitchCloudLibrary(personalCloudLibrary.id, 'discard');
    if (activeLibraryIdRef.current !== team.id) setCloudLibraries(rows => rows.filter(row => row.id !== team.id));
    toast.success(language === 'zh' ? '已刪除團隊。' : 'Team deleted.');
  };

  const refreshOwnerDirectory = async (teamId: string, ownerId: string) => {
    if (workspaceAccount.current === ownerId && activeLibraryIdRef.current === teamId) {
      await Promise.all([loadTeamManagement(), refreshShareContacts()]);
    }
  };

  const promoteTeamTesterToAdmin = async (userId: string, grantedAt: string, hiddenInDirectory?: boolean) => {
    const { operations, team, owner } = requireCurrentOwner();
    await operations.promoteTesterToAdmin(team.id, userId, grantedAt, hiddenInDirectory);
    await refreshOwnerDirectory(team.id, owner);
  };

  const setTeamAdminDirectoryPrivacy = async (userId: string, hiddenInDirectory: boolean, grantedAt: string) => {
    const { operations, team, owner } = requireCurrentOwner();
    await operations.setAdminDirectoryPrivacy(team.id, userId, hiddenInDirectory, grantedAt);
    await refreshOwnerDirectory(team.id, owner);
  };

  const teamPermissionsDashboard: TeamPermissionDashboardData = {
    projects, setlists,
    loadRoster(kind, id) {
      const {repository} = requireCurrentTeam();
      return kind === 'project' ? repository.getProjectShareStatus(id) : repository.getSetlistShareStatus(id);
    },
    loadManagerCandidates(kind, id) {
      const {repository} = requireCurrentTeam();
      return kind === 'project' ? repository.listProjectManagerCandidates(id) : repository.listSetlistManagerCandidates(id);
    },
    async onAppointManager(kind, id, userId) {
      const {repository, team} = requireCurrentTeam();
      if (kind === 'project') await repository.appointProjectManager(id, userId);
      else await repository.appointSetlistManager(id, userId);
      if (activeLibraryIdRef.current === team.id && cloudRepositoryRef.current === repository) await loadTeamManagement();
    },
    async onRevokeManager(kind, id, userId) {
      const {repository, team} = requireCurrentTeam();
      await repository.revokeScopedManager(kind, id, userId);
      if (activeLibraryIdRef.current === team.id && cloudRepositoryRef.current === repository) await loadTeamManagement();
    },
  };

  const handleCreateTeamInvite = async () => {
    const repository = cloudRepositoryRef.current;
    if (!repository || !activeCloudLibrary || !teamInviteEmail.trim()) return;

    setTeamManagementError(null);
    try {
      setIsCreatingTeamInvite(true);
      const invite = await repository.createTeamInvite(activeCloudLibrary.id, teamInviteEmail.trim(), teamInviteRole);
      const inviteUrl = new URL(`team-invite/${invite.token}`, getAppBaseUrl()).toString();
      setTeamInviteShareUrl(inviteUrl);
      await copyShareUrlToClipboard(inviteUrl);
      toast.success(invite.notificationSent
        ? (language === 'zh' ? '已送出 App 通知，邀請連結也已複製。' : 'An in-app notification was sent and the invite link was copied.')
        : (language === 'zh' ? '邀請連結已複製；對方建立帳號前，請先把連結傳給他。' : 'Invite link copied. Share it directly until the invitee has an account.'));
      setTeamInviteEmail('');
      setTeamInviteRole(DEFAULT_TEAM_INVITE_ROLE);
      await loadTeamManagement();
    } catch (error) {
      setTeamManagementError(getTeamFeatureErrorMessage(error, language));
      toast.error(getTeamFeatureErrorMessage(error, language));
    } finally {
      setIsCreatingTeamInvite(false);
    }
  };

  const handleRevokeTeamInvite = async (inviteId: string) => {
    const repository = cloudRepositoryRef.current;
    if (!repository) return;
    setTeamManagementError(null);
    try {
      await repository.revokeTeamInvite(inviteId);
      await loadTeamManagement();
    } catch (error) {
      setTeamManagementError(getTeamFeatureErrorMessage(error, language));
      toast.error(getTeamFeatureErrorMessage(error, language));
    }
  };

  const handleUpdateTeamMemberRole = async (userId: string, role: Exclude<LibraryRole, 'owner'>) => {
    const repository = cloudRepositoryRef.current;
    if (!repository || !activeCloudLibrary || !canManageActiveTeam || updatingTeamMemberUserId) return;
    const target = teamManagement?.members.find((member) => member.userId === userId);
    if (!target || target.role === role || !canManageTeamMember(activeLibraryRole, target.role)
        || !getAssignableTeamRoles(activeLibraryRole).includes(role)) return;
    const libraryId = activeCloudLibrary.id;
    const isCurrent = () => cloudRepositoryRef.current === repository && activeLibraryIdRef.current === libraryId;
    setTeamManagementError(null);
    try {
      setUpdatingTeamMemberUserId(userId);
      await repository.updateTeamMemberRole(libraryId, userId, role);
      if (!isCurrent()) return;
      setTeamManagement((current) => current ? {
        ...current,
        members: current.members.map((member) => member.userId === userId
          ? { ...member, role, scope: undefined } : member),
      } : current);
      await Promise.allSettled([
        loadTeamManagement(),
        refreshCloudLibraries()
      ]);
      if (!isCurrent()) return;
      toast.success(language === 'zh'
        ? `已將成員權限改為「${getTeamRoleLabel(role, language)}」。`
        : `Member role changed to ${getTeamRoleLabel(role, language)}.`);
    } catch (error) {
      if (!isCurrent()) return;
      await loadTeamManagement();
      if (!isCurrent()) return;
      setTeamManagementError(getTeamFeatureErrorMessage(error, language));
      toast.error(getTeamFeatureErrorMessage(error, language));
    } finally {
      if (isCurrent()) setUpdatingTeamMemberUserId(null);
    }
  };

  const handleRemoveTeamMember = async (userId: string) => {
    const repository = cloudRepositoryRef.current;
    if (!repository || !activeCloudLibrary || !canManageActiveTeam) return;
    const target = teamManagement?.members.find((member) => member.userId === userId);
    if (!target || !canManageTeamMember(activeLibraryRole, target.role)) return;
    const confirmed = await appDialog.confirm({
      title: language === 'zh' ? '移除團隊成員' : 'Remove team member',
      message: language === 'zh' ? '要移除此團隊成員嗎？' : 'Remove this team member?',
      confirmLabel: language === 'zh' ? '移除成員' : 'Remove',
      cancelLabel: copy.cancel,
      tone: 'danger',
    });
    if (!confirmed) return;
    setTeamManagementError(null);
    try {
      await repository.removeTeamMember(activeCloudLibrary.id, userId);
      await loadTeamManagement();
    } catch (error) {
      setTeamManagementError(getTeamFeatureErrorMessage(error, language));
      toast.error(getTeamFeatureErrorMessage(error, language));
    }
  };

  const handleSelectSong = (nextSongId: string) => {
    if (nextSongId === selectedSongId && workspaceMode === 'songs') {
      libraryPreferences.recordUsed(nextSongId);
      return;
    }

    void runSelectionChange(() => {
      libraryPreferences.recordUsed(nextSongId);
      lastLibraryUse.current = { scope: JSON.stringify([authenticatedUser?.id ?? 'local', activeLibraryId ?? 'local']), id: nextSongId };
      setWorkspaceMode('songs');
      setSelectedSongId(nextSongId);
    });
  };

  const handleSongChange = useStableEvent((newSong: Song) => {
    if (!song) {
      return;
    }
    if (!hasSongs) {
      return;
    }
    if (!canEditTeamSongs) {
      return;
    }

    let nextSong = newSong;

    if (newSong.originalKey !== song.originalKey && newSong.currentKey === song.currentKey) {
      const keyShift = getTransposeOffset(song.originalKey, newSong.originalKey);
      nextSong = {
        ...newSong,
        currentKey: transposeKeyWithPreference(song.currentKey, keyShift, newSong.originalKey)
      };
    }

    nextSong = {
      ...nextSong,
      originalKey: normalizeKeySpelling(nextSong.originalKey),
      currentKey: normalizeKeySpelling(nextSong.currentKey)
    };

    // Detect if sections were reordered
    const oldIds = song.sections.map(s => s.id);
    const newIds = nextSong.sections.map(s => s.id);

    if (oldIds.join(',') !== newIds.join(',') && oldIds.length === newIds.length) {
      // Find all IDs that are at different indices
      const movedIds = newIds.filter((id, index) => id !== oldIds[index]);

      if (movedIds.length > 0) {
        setHighlightedSectionIds(movedIds);
        setTimeout(() => setHighlightedSectionIds([]), 1500);
      }
    }

    replaceSongInLibrary(song.id, nextSong);
  });

  const syncPreviewChordKeyboardWithDisplayMode = React.useCallback((showNashvilleNumbers: boolean) => {
    rememberChordInputMode(showNashvilleNumbers ? 'nashville' : 'letters');
    setPreviewEditSession((current) => (
      current ? setPreviewEditChordDisplayMode(current, showNashvilleNumbers) : current
    ));
  }, [rememberChordInputMode]);

  const handleToggleSongNashvilleMode = () => {
    if (!song) {
      return;
    }
    const nextShowNashvilleNumbers = !song.showNashvilleNumbers;
    syncPreviewChordKeyboardWithDisplayMode(nextShowNashvilleNumbers);
    handleSongChange({ ...song, showNashvilleNumbers: nextShowNashvilleNumbers });
  };

  const handleToggleLyricsMode = () => {
    setIsHandwriting(false);
    if (!isLyricsMode && isSetlistMode) {
      setIsLyricsReading(true);
      setIsLyricsContinuous(true);
    }
    if (previewEditSession?.dirty) {
      pendingPreviewTransitionRef.current = () => {
        setPreviewEditSession(null);
        setIsLyricsMode((current) => !current);
      };
      setIsPreviewEditExitPromptOpen(true);
      return;
    }
    if (previewEditSession) setPreviewEditSession(null);
    // Pure local view toggle between the chord chart and the lyrics formatter.
    setIsLyricsMode((current) => !current);
  };

  // Fit and center the first visible frame, rather than painting the default
  // 794px canvas and correcting it after paint. Reattach when this pane remounts.
  // Known layout changes also measure before paint: a ResizeObserver RAF would
  // first paint the new pane with the old centering/scale, then jump back.
  React.useLayoutEffect(() => {
    if (!isSheetView || isPerformanceMode) return;
    let frame: number | null = null;
    const updateScale = () => {
      if (!previewRef.current || previewPinchActiveRef.current) {
        return;
      }

      const previewRootWidth = previewRef.current.offsetWidth;
      const previewRootHeight = previewRef.current.offsetHeight;
      const horizontalPadding = previewRootWidth < 640 ? 24 : previewRootWidth < 960 ? 48 : 96;
      const verticalPadding = previewRootWidth < 640 ? 24 : previewRootWidth < 960 ? 40 : 96;
      const rootStyle = getComputedStyle(previewRef.current);
      const paddingX = (parseFloat(rootStyle.paddingLeft) || 0) + (parseFloat(rootStyle.paddingRight) || 0);
      const paddingY = (parseFloat(rootStyle.paddingTop) || 0) + (parseFloat(rootStyle.paddingBottom) || 0);
      const availableWidth = previewRef.current.clientWidth > 0 ? previewRef.current.clientWidth - paddingX : Math.max(220, previewRootWidth - horizontalPadding);
      const availableHeight = previewRef.current.clientHeight > 0 ? previewRef.current.clientHeight - paddingY : Math.max(220, previewRootHeight - verticalPadding);
      setPreviewLayoutViewport(current => current.width === availableWidth && current.height === availableHeight ? current : { width: availableWidth, height: availableHeight });
      const containerWidth = Math.max(220, availableWidth - PREVIEW_SAFETY_MARGIN);
      const containerHeight = Math.max(220, availableHeight - PREVIEW_SAFETY_MARGIN);
      setPreviewViewportWidth(containerWidth);
      setPreviewViewportHeight(containerHeight);

      if (containerWidth < PREVIEW_TARGET_WIDTH) {
        setPreviewBaseScale(Math.max(PREVIEW_MIN_SCALE, containerWidth / PREVIEW_TARGET_WIDTH));
      } else {
        setPreviewBaseScale(1);
      }
    };

    const observer = new ResizeObserver(() => {
      if (frame !== null) window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => { frame = null; updateScale(); });
    });

    if (previewRef.current) {
      observer.observe(previewRef.current);
    }

    previewMeasureViewportRef.current = updateScale;
    updateScale();
    return () => {
      previewMeasureViewportRef.current = null;
      observer.disconnect();
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, [isSheetView, isPerformanceMode, isLyricsWorkspace, sidebarShellWidth, usesDenseDesktopHeader, usesTabletHeader]);

  React.useLayoutEffect(() => {
    if (!isSheetView || isPerformanceMode) return;
    let frame: number | null = null;
    const updateSheetMetrics = () => {
      if (!sheetRef.current) {
        return;
      }

      const nextWidth = Math.max(PREVIEW_TARGET_WIDTH, sheetRef.current.scrollWidth || PREVIEW_TARGET_WIDTH);
      const nextHeight = Math.max(1, sheetRef.current.scrollHeight || sheetRef.current.offsetHeight || 1);
      const firstPageHeight = sheetRef.current.querySelector<HTMLElement>('[data-print-page]')?.offsetHeight || PREVIEW_PAGE_HEIGHT;

      setSheetMetrics((current) => {
        if (current.width === nextWidth && current.height === nextHeight) {
          return current;
        }

        return { width: nextWidth, height: nextHeight };
      });
      setPreviewPageHeight((current) => current === firstPageHeight ? current : firstPageHeight);
    };

    const observer = new ResizeObserver(() => {
      if (frame !== null) window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => { frame = null; updateSheetMetrics(); });
    });

    if (sheetRef.current) {
      observer.observe(sheetRef.current);
    }

    updateSheetMetrics();
    return () => {
      observer.disconnect();
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, [isSheetView, isPerformanceMode, isLyricsWorkspace]);

  React.useEffect(() => () => {
    if (previewSuppressClickTimeoutRef.current !== null) {
      window.clearTimeout(previewSuppressClickTimeoutRef.current);
    }
    if (previewScaleCleanupFrameRef.current !== null) {
      window.cancelAnimationFrame(previewScaleCleanupFrameRef.current);
    }
  }, []);

  React.useEffect(() => {
    const handleWindowMouseMove = (event: MouseEvent) => {
      const dragState = previewDragStateRef.current;
      const scrollRoot = previewRef.current;

      if (!dragState || !scrollRoot) {
        return;
      }

      const deltaX = event.clientX - dragState.startX;
      const deltaY = event.clientY - dragState.startY;

      if (!dragState.moved && Math.hypot(deltaX, deltaY) >= 4) {
        dragState.moved = true;
        setIsPreviewDragging(true);
        document.body.style.userSelect = 'none';
      }

      if (!dragState.moved) {
        return;
      }

      scrollRoot.scrollLeft = dragState.startScrollLeft - deltaX;
      scrollRoot.scrollTop = dragState.startScrollTop - deltaY;
    };

    const handleWindowMouseUp = () => {
      if (!previewDragStateRef.current) {
        return;
      }

      endPreviewDrag();
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
  }, []);

  const handleKeyChange = (newKey: Key, mode?: TonalMode) => {
    const shouldUpdateCapoForKeyChange = song.currentKey !== newKey && (song.capo ?? 0) > 0;

    handleSongChange({
      ...song,
      currentKey: newKey,
      currentKeyMode: mode ?? currentKeyMode(song),
      ...(shouldUpdateCapoForKeyChange ? { capo: getSuggestedGuitarCapo(newKey) } : {})
    });
  };

  const handleJoinedSetlistKeyChange = (listId: string, entryId: string, key: Key, expectedKey: Key, suggestedCapo?: number) => {
    const repository = cloudRepositoryRef.current;
    if (!repository) return;
    if (navigator.onLine === false) { toast.info(sharedWriteInterruptedMessage); return; }
    const epoch = connectionEpoch.current;
    const work = joinedHistoryWork.current;
    const release = beginCloudMutation();
    work.queue = work.queue.then(async () => {
      assertSharedWriteConnection(epoch);
      await repository.setProjectSetlistSongKey(entryId, key, expectedKey);
      if (joinedHistoryWork.current === work && cloudRepositoryRef.current === repository) {
        updateJoinedSetlistSongs(listId, songs => songs.map(entry => entry.id === entryId
          ? { ...entry, overrideKey: key, ...(suggestedCapo === undefined ? {} : { personalCapoOverride: suggestedCapo }) } : entry));
        if (suggestedCapo !== undefined) savePersonalCapoOverride(entryId, suggestedCapo);
      }
    }).catch(async error => {
      if (isSetlistWritePermissionError(error)) await refreshJoinedAfterDeniedWrite(repository, work.scope);
      else if (joinedHistoryWork.current === work) toast.error(error instanceof Error ? error.message : copy.cloudSyncFailed);
    }).finally(release);
  };

  const saveJoinedSetlistSongSettings = useStableEvent(async (listId: string, entryId: string, settings: SharedSetlistSongSettings, expectedTempo?: number | null) => {
    const repository = cloudRepositoryRef.current;
    if (!repository || !canArrangeJoinedSetlist || selectedSetlist?.id !== listId) {
      throw new Error(language === 'zh' ? '目前無法編輯這份共享歌單。' : 'You cannot edit this shared setlist.');
    }
    if (!Object.keys(settings).length) return;
    const epoch = connectionEpoch.current;
    assertSharedWriteConnection(epoch);
    const work = joinedHistoryWork.current;
    const release = beginCloudMutation();
    const save = work.queue.then(async () => {
      assertSharedWriteConnection(epoch);
      const songData = expectedTempo === undefined
        ? await repository.saveSharedSetlistSongSettings(listId, entryId, settings)
        : await repository.saveSharedSetlistSongSettings(listId, entryId, settings, expectedTempo);
      if (joinedHistoryWork.current === work && cloudRepositoryRef.current === repository) {
        updateJoinedSetlistSongs(listId, songs => songs.map(entry => entry.id === entryId ? { ...entry, songData } : entry));
      }
    });
    work.queue = save.catch(() => undefined);
    try {
      await save;
    } catch (error) {
      if (!isSetlistWritePermissionError(error)) throw error;
      await refreshJoinedAfterDeniedWrite(repository, work.scope);
      throw new Error(joinedWriteDeniedMessage);
    } finally {
      release();
    }
  });

  const saveJoinedSongMetadata = useStableEvent((previous: Song, next: Song) => {
    if (!selectedSetlist || !selectedSetlistSong) return Promise.resolve();
    const fields = ['title', 'lyricist', 'composer', 'translator', 'tempo', 'timeSignature',
      'timeSignatureUnspecified', 'originalKeyUnspecified', 'shuffle', 'groove', 'showSongMap'] as const;
    const settings = Object.fromEntries(fields.filter(field => previous[field] !== next[field])
      .map(field => [field, next[field] ?? null]));
    return saveJoinedSetlistSongSettings(selectedSetlist.id, selectedSetlistSong.id, settings,
      'tempo' in settings ? normalizeTempoBpm(previous.tempo) ?? null : undefined);
  });

  const handleSetlistSongKeyChange = (setlistSongId: string, currentKey: Key, currentCapo: number, newKey: Key) => {
    if (!selectedSetlist) {
      return;
    }

    const nextCapo = getSuggestedGuitarCapo(newKey);
    const shouldUpdateCapoForKeyChange = currentKey !== newKey && currentCapo > 0;

    if (canArrangeJoinedSetlist) {
      const entry = setlistSongsWithSource.find(({ item }) => item.id === setlistSongId);
      const expectedKey = entry?.item.overrideKey ?? entry?.item.songData?.currentKey ?? entry?.sourceSong.currentKey ?? currentKey;
      handleJoinedSetlistKeyChange(selectedSetlist.id, setlistSongId, newKey, expectedKey, shouldUpdateCapoForKeyChange ? nextCapo : undefined);
      return;
    }

    if (isJoinedSetlist || !canEditSelectedSetlist) {
      return;
    }

    handleUpdateSetlistSong(setlistSongId, (currentSetlistSong) => ({
      ...currentSetlistSong,
      overrideKey: newKey,
      ...(shouldUpdateCapoForKeyChange
        ? (isCloudMode ? { personalCapoOverride: nextCapo } : { capo: nextCapo })
        : {})
    }));

    if (isCloudMode && shouldUpdateCapoForKeyChange) {
      savePersonalCapoOverride(setlistSongId, nextCapo);
    }
  };

  const handleSetlistKeyChange = (newKey: Key) => {
    if (!selectedSetlistSong) {
      return;
    }

    handleSetlistSongKeyChange(selectedSetlistSong.id, currentSetlistKey, currentSetlistCapo, newKey);
  };

  const getKeyOptionMeta = (key: Key) => {
    const rawOffset = getTransposeOffset(song.originalKey, key);
    const normalizedOffset = rawOffset > 6 ? rawOffset - 12 : rawOffset < -6 ? rawOffset + 12 : rawOffset;

    if (normalizedOffset === 0) {
      return copy.original;
    }

    return normalizedOffset > 0 ? `+${normalizedOffset}` : `${normalizedOffset}`;
  };

  const handleTranspose = (steps: number) => {
    handleSongChange({ ...song, currentKey: transposeKeyPreferFlats(song.currentKey, steps) });
  };

  const handleSetlistTranspose = (steps: number) => {
    if (!selectedSetlistSong || !activeSetlistPreviewSong) {
      return;
    }

    handleSetlistKeyChange(transposeKeyPreferFlats(activeSetlistPreviewSong.currentKey, steps));
  };

  const handleCreateSong = useStableEvent(() => {
    if (!canEditTeamSongs) {
      toast.error(language === 'zh' ? '你沒有編輯這個團隊歌曲庫的權限。' : 'You do not have permission to edit this team song library.');
      return;
    }
    const newSong = createEmptySong(availableSongTitle(songs, copy.newSong));
    recordHistory('新增歌曲','new song',[{resource:'song',id:newSong.id,before:{...newSong,archivedAt:Date.now()},after:newSong}]);
    const nextSongs = [newSong, ...songs];
    setSongs(nextSongs);
    setSelectedSongId(newSong.id);
    setActiveAppView('sheet');
    setIsMobileNavOpen(false);
    setWorkspaceMode('songs');
  });

  const handleCreateSetlist = () => {
    if (!canCreateTeamSetlists) {
      toast.error(language === 'zh' ? '你沒有在這個團隊建立歌單的權限。' : 'You do not have permission to create setlists in this team.');
      return;
    }

    setNewSetlistName(language === 'zh' ? `服事歌單 ${setlists.length + 1}` : `Service Setlist ${setlists.length + 1}`);
    const filteredProjectId = setlistProjectFilter.kind === 'owned-project' ? setlistProjectFilter.projectId : '';
    setNewSetlistProjectId(canManageProjectById(filteredProjectId) ? filteredProjectId : '');
    setIsCreateSetlistOpen(true);
  };

  const handleConfirmCreateSetlist = () => {
    const trimmedName = newSetlistName.trim();
    if (!trimmedName || !canCreateTeamSetlists) return;
    if (!canManageProjectById(newSetlistProjectId || null)) {
      toast.error(language === 'zh'
        ? '你只能把新歌單放進自己可管理的專案。'
        : 'You can only add a new setlist to a project you manage.');
      return;
    }

    const now = Date.now();
    const newSetlist: Setlist = {
      id: createSetlistId(),
      name: trimmedName,
      displayMode: 'chord-movable-key',
      createdBy: authenticatedUser?.id,
      updatedBy: authenticatedUser?.id,
      createdAt: now,
      updatedAt: now,
      projectId: newSetlistProjectId || null,
      songs: []
    };

    recordHistory('新增歌單', 'new setlist', [{resource:'setlist',id:newSetlist.id,before:null,after:newSetlist}],undefined,
      {trashResources:[{type:'setlist',id:newSetlist.id}],inverseTrash:true});

    setSetlists((current) => [newSetlist, ...current]);
    handleSetlistProjectFilterChange(newSetlist.projectId
      ? { kind: 'owned-project', projectId: newSetlist.projectId }
      : { kind: 'all' });
    setSetlistSearchQuery('');
    exitMultiSelect();
    setSelectedSetlistId(newSetlist.id);
    setSelectedSetlistSongId(null);
    setWorkspaceMode('setlists');
    setActiveAppView('sheet');
    setSetlistPanelView('detail');
    setSetlistSongSearchQuery('');
    setIsCreateSetlistOpen(false);
  };

  const handleCreateProject = () => {
    if (!canCreateProject) {
      toast.error(language === 'zh' ? '你沒有在這個團隊建立專案的權限。' : 'You do not have permission to create projects in this team.');
      return;
    }
    const now = Date.now();
    const newProject: Project = {
      id: crypto.randomUUID(),
      name: language === 'zh' ? `新專案 ${projects.length + 1}` : `New Project ${projects.length + 1}`,
      archived: false,
      createdBy: authenticatedUser?.id,
      updatedBy: authenticatedUser?.id,
      createdAt: now,
      updatedAt: now
    };
    const nextProjects = [newProject, ...projects];
    recordHistory('新增專案', 'new project', [{resource:'project',id:newProject.id,before:null,after:newProject}],undefined,
      {trashResources:[{type:'project',id:newProject.id}],inverseTrash:true});
    setProjects(nextProjects);
    saveWorkspaceInBackground(songs, setlists, nextProjects);
  };

  const handleRenameProject = (projectId: string, nextName: string) => {
    const target = projects.find((item) => item.id === projectId);
    if (!target) return;
    if (!canManageProject(target)) {
      toast.error(language === 'zh' ? '你沒有重新命名這個專案的權限。' : 'You do not have permission to rename this project.');
      return;
    }
    const trimmed = nextName.trim();
    if (!trimmed || trimmed === target.name) return;
    const nextProjects = projects.map((item) =>
      item.id === projectId ? { ...item, name: trimmed, updatedAt: Date.now(), updatedBy: authenticatedUser?.id } : item
    );
    recordHistory('專案重新命名', 'project rename', [{ resource: 'project', id: projectId, before: target, after: nextProjects.find(item => item.id === projectId)! }]);
    setProjects(nextProjects);
    saveWorkspaceInBackground(songs, setlists, nextProjects);
  };

  const handleSetProjectArchived = (projectId: string, archived: boolean) => {
    const target = projects.find((item) => item.id === projectId);
    if (!target) return;
    if (!canManageProject(target)) {
      toast.error(language === 'zh' ? '你沒有管理這個專案的權限。' : 'You do not have permission to manage this project.');
      return;
    }
    const nextProjects = projects.map((item) =>
      item.id === projectId ? { ...item, archived, updatedAt: Date.now(), updatedBy: authenticatedUser?.id } : item
    );
    recordHistory(archived ? '專案歸檔' : '取消專案歸檔', archived ? 'project archive' : 'project unarchive', [{ resource: 'project', id: projectId, before: target, after: nextProjects.find(item => item.id === projectId)! }]);
    setProjects(nextProjects);
    if (archived && setlistProjectFilter.kind === 'owned-project' && setlistProjectFilter.projectId === projectId) {
      handleSetlistProjectFilterChange({ kind: 'all' });
      setSetlistPanelView('list');
      setAllowDefaultSetlistSelection(false);
      setSelectedSetlistId(null);
      setSelectedSetlistSongId(null);
    }
    saveWorkspaceInBackground(songs, setlists, nextProjects);
    toast.success(archived
      ? (language === 'zh' ? '已將專案歸檔。' : 'Project archived.')
      : (language === 'zh' ? '已將專案取消歸檔。' : 'Project restored from archive.'));
  };

  const handleDeleteProject = async (projectId: string) => {
    const target = projects.find((item) => item.id === projectId);
    if (!target) return;
    if (!canManageProject(target)) {
      toast.error(language === 'zh' ? '你沒有刪除這個專案的權限。' : 'You do not have permission to delete this project.');
      return;
    }
    const confirmed = await appDialog.confirm({
      title: language === 'zh' ? '刪除專案' : 'Delete project',
      message: language === 'zh'
        ? '要刪除這個專案嗎？裡面的歌單會移至最外層，可用「撤銷」恢復專案與原本分類。'
        : 'Delete this project? Its setlists will move to the root. Undo restores the project and its original grouping.',
      confirmLabel: language === 'zh' ? '刪除專案' : 'Delete project',
      cancelLabel: copy.cancel,
      tone: 'danger',
    });
    if (!confirmed) return;
    // Detach any setlists pointing at this project so they fall back to "Ungrouped".
    const nextSetlists = setlists.map((item) =>
      item.projectId === projectId ? { ...item, projectId: null } : item
    );
    const nextProjects = projects.filter((item) => item.id !== projectId);
    let deletedFromTeamCloud = false;
    let trashId: string | undefined;

    if (authenticatedUser && cloudRepositoryRef.current) {
      const requestRepository = cloudRepositoryRef.current;
      const requestLibraryId = activeLibraryIdRef.current;
      if (!navigator.onLine) {
        toast.error(language === 'zh' ? '團隊區需要連線才能刪除專案。' : 'Team projects can only be deleted while online.');
        return;
      }
      const releaseCloudMutation = beginCloudMutation();
      setHistoryForwardBusy(true);
      try {
        setSyncStatus('syncing');
        await persistHistoryBaseline.current(songs, setlists, projects);
        trashId = await requestRepository.trashWorkspaceResource('project', projectId, { ...target,setlistIds:setlists.filter(item=>item.projectId===projectId).map(item=>item.id) });
        // The delete is scoped to the library captured above. If navigation
        // completed while the request was in flight, the newly loaded
        // workspace must never receive this old library's snapshot.
        if (cloudRepositoryRef.current !== requestRepository
            || activeLibraryIdRef.current !== requestLibraryId) {
          return;
        }
        // Only advance the saved baseline for the database changes made by
        // this DELETE. Any unrelated in-memory edits must stay dirty so the
        // autosave cannot silently discard them.
        setSavedSetlists((current) => current.map((item) => (
          item.projectId === projectId ? { ...item, projectId: null } : item
        )));
        setSavedProjects((current) => current.filter((item) => item.id !== projectId));
        setLastSavedAt(Date.now());
        setSyncStatus('saved');
        deletedFromTeamCloud = true;
      } catch (error) {
        setSyncStatus(navigator.onLine ? 'failed' : 'offline');
        toast.error(error instanceof Error
          ? error.message
          : (language === 'zh' ? '刪除專案失敗。' : 'Unable to delete the project.'));
        return;
      } finally {
        setHistoryForwardBusy(false);
        releaseCloudMutation();
      }
    }

    recordHistory('刪除專案', 'project deletion', [
      { resource: 'project', id: target.id, before: target, after: null },
      ...setlists.filter(item => item.projectId === projectId).map(item => ({ resource: 'setlist' as const, id: item.id, before: item, after: { ...item, projectId: null } }))
    ], undefined, { trashId, trashResource: { type: 'project', id: projectId } });

    if (deletedFromTeamCloud) {
      // Merge only the confirmed database effect into the latest live state;
      // edits made while the DELETE request was in flight must survive.
      setSetlists((current) => current.map((item) => (
        item.projectId === projectId ? { ...item, projectId: null } : item
      )));
      setProjects((current) => current.filter((item) => item.id !== projectId));
    } else {
      setSetlists(nextSetlists);
      setProjects(nextProjects);
    }
    if (setlistProjectFilter.kind === 'owned-project' && setlistProjectFilter.projectId === projectId) {
      handleSetlistProjectFilterChange({ kind: 'all' });
      setSetlistPanelView('list');
    }
    if (projectMembersTargetId === projectId) setProjectMembersTargetId(null);
    if (!authenticatedUser || !cloudRepositoryRef.current) {
      saveWorkspaceInBackground(songs, nextSetlists, nextProjects);
    }
  };

  const handleOpenProjectMembers = (projectId: string) => {
    setProjectMembersTargetId(projectId);
    if (projectShareContext?.id === projectId) void loadProjectShareStatus(projectId);
    if (isPhoneViewport && setlistPanelView !== 'manageProjects') setIsMobileSetlistToolsOpen(true);
  };

  const handleOpenProjectManagement = (projectId?: string) => {
    setProjectMembersTargetId(projectId ?? null);
    setIsMobileSetlistToolsOpen(false);
    setSetlistPanelView('manageProjects');
  };

  const selectProjectInWorkspace = (nextProjectId: string | null) => {
    exitMultiSelect();
    setSetlistSearchQuery('');
    handleSetlistProjectFilterChange(nextProjectId
      ? { kind: 'owned-project', projectId: nextProjectId }
      : { kind: 'all' });
    setSetlistPanelView('list');
  };

  const handleMoveSetlistToProject = (setlistId: string, nextProjectId: string | null) => {
    const target = setlists.find((item) => item.id === setlistId);
    if (!target) return;
    if (!canChangeSetlistProject(target, nextProjectId)) {
      toast.error(language === 'zh'
        ? '你必須同時有這份歌單及原／新專案的管理權限。'
        : 'You must manage this setlist and both its current and destination projects.');
      return;
    }
    if ((target.projectId ?? null) === nextProjectId) return;
    const nextSetlists = setlists.map((item) =>
      item.id === setlistId ? { ...item, projectId: nextProjectId, updatedAt: Date.now() } : item
    );
    recordHistory('歌單分類變更', 'setlist move', [{ resource: 'setlist', id: target.id, before: target, after: nextSetlists.find(item => item.id === target.id)! }]);
    setSetlists(nextSetlists);
    saveWorkspaceInBackground(songs, nextSetlists);
    const projectName = nextProjectId
      ? projects.find((item) => item.id === nextProjectId)?.name ?? ''
      : language === 'zh' ? '歌單根目錄' : 'Setlist root';
    toast.success(language === 'zh' ? `已移到「${projectName}」` : `Moved to "${projectName}"`);
  };

  const applyProjectChangeToSetlists = (
    mode: 'move' | 'copy',
    setlistIds: string[],
    nextProjectId: string | null
  ) => {
    if (setlistIds.length === 0) return;
    const targets = setlistIds
      .map((id) => setlists.find((item) => item.id === id))
      .filter((item): item is Setlist => Boolean(item));
    if (targets.length === 0) return;
    if (mode === 'move' && !targets.every((target) => canChangeSetlistProject(target, nextProjectId))) {
      toast.error(language === 'zh'
        ? '你必須同時有所有歌單及原／新專案的管理權限。'
        : 'You must manage every setlist and its current and destination projects.');
      return;
    }
    if (mode === 'copy' && !canCreateTeamSetlists) {
      toast.error(language === 'zh' ? '你沒有在這個團隊建立歌單的權限。' : 'You do not have permission to create setlists in this team.');
      return;
    }
    if (mode === 'copy' && !canManageProjectById(nextProjectId)) {
      toast.error(language === 'zh'
        ? '你只能把歌單副本放進自己可管理的專案。'
        : 'You can only copy a setlist into a project you manage.');
      return;
    }

    const now = Date.now();
    const projectName = nextProjectId
      ? projects.find((item) => item.id === nextProjectId)?.name ?? ''
      : language === 'zh' ? '歌單根目錄' : 'Setlist root';

    let nextSetlists: Setlist[];
    if (mode === 'move') {
      const targetIds = new Set(setlistIds);
      nextSetlists = setlists.map((item) =>
        targetIds.has(item.id) && (item.projectId ?? null) !== nextProjectId
          ? { ...item, projectId: nextProjectId, updatedAt: now }
          : item
      );
      toast.success(language === 'zh'
        ? `已將 ${targets.length} 份歌單移到「${projectName}」`
        : `Moved ${targets.length} setlist${targets.length === 1 ? '' : 's'} to "${projectName}"`);
    } else {
      const copies = targets.map((source) => {
        const newSetlistId = createSetlistId();
        const copiedName = language === 'zh' ? `${source.name}（副本）` : `${source.name} (Copy)`;
        return {
          ...cloneSong(source),
          id: newSetlistId,
          aiRevision: undefined,
          name: copiedName,
          projectId: nextProjectId,
          archived: false,
          createdBy: authenticatedUser?.id,
          updatedBy: authenticatedUser?.id,
          createdAt: now,
          updatedAt: now,
          songs: source.songs.map((song, index) => ({
            ...cloneSong(song),
            copySourceId: resolveSetlistCopySourceId(song, savedSetlists),
            id: crypto.randomUUID(),
            setlistId: newSetlistId,
            order: index
          }))
        } satisfies Setlist;
      });
      nextSetlists = [...copies, ...setlists];
      recordHistory('複製歌單', 'copy setlists', copies.map(item=>({resource:'setlist',id:item.id,before:null,after:item})),undefined,
        {trashResources:copies.map(item=>({type:'setlist',id:item.id})),inverseTrash:true});
      toast.success(language === 'zh'
        ? `已將 ${targets.length} 份歌單複製到「${projectName}」`
        : `Copied ${targets.length} setlist${targets.length === 1 ? '' : 's'} to "${projectName}"`);
    }

    if(mode==='move')recordHistory('歌單分類變更','setlist move',targets.map(item=>({resource:'setlist',id:item.id,before:item,after:nextSetlists.find(next=>next.id===item.id)!})));
    setSetlists(nextSetlists);
    if (mode === 'move' && setlistPanelView !== 'list' && selectedSetlistId && setlistIds.includes(selectedSetlistId)) {
      handleSetlistProjectFilterChange(nextProjectId ? {kind:'owned-project',projectId:nextProjectId} : {kind:'all'});
    }
    saveWorkspaceInBackground(songs, nextSetlists);
  };

  const handleProjectPickerSelect = (nextProjectId: string | null) => {
    if (!projectPicker) return;
    const { mode, setlistIds } = projectPicker;
    setProjectPicker(null);
    applyProjectChangeToSetlists(mode, setlistIds, nextProjectId);
    exitMultiSelect();
  };

  const canUseProjectPickerTarget = (nextProjectId: string | null) => {
    if (!projectPicker) return false;
    if (projectPicker.mode === 'copy') {
      return canCreateTeamSetlists && canManageProjectById(nextProjectId);
    }
    const targets = projectPicker.setlistIds
      .map((id) => setlists.find((item) => item.id === id))
      .filter((item): item is Setlist => Boolean(item));
    return targets.length > 0
      && targets.every((target) => canChangeSetlistProject(target, nextProjectId));
  };

  const handleBatchArchiveSelectedSetlists = (archived: boolean) => {
    const ids = multiSelectedSetlistIds;
    if (ids.length === 0) return;
    const targets = setlists.filter((item) => ids.includes(item.id));
    if (!targets.every(canManageSetlist)) {
      toast.error(language === 'zh' ? '你沒有管理某些歌單的權限。' : 'You do not have permission to manage some of these setlists.');
      return;
    }
    const now = Date.now();
    const targetIds = new Set(ids);
    const nextSetlists = setlists.map((item) =>
      targetIds.has(item.id) ? { ...item, archived, updatedAt: now } : item
    );
    recordHistory(archived ? '歌單歸檔' : '取消歌單歸檔', archived ? 'setlist archive' : 'setlist unarchive', targets.map(item => ({ resource: 'setlist', id: item.id, before: item, after: nextSetlists.find(next => next.id === item.id)! })));
    setSetlists(nextSetlists);
    exitMultiSelect();
    saveWorkspaceInBackground(songs, nextSetlists);
    toast.success(language === 'zh'
      ? `已${archived ? '歸檔' : '取消歸檔'} ${targets.length} 份歌單`
      : `${archived ? 'Archived' : 'Restored'} ${targets.length} setlist${targets.length === 1 ? '' : 's'}`);
  };

  const handleBatchDeleteSelectedSetlists = async () => {
    const ids = multiSelectedSetlistIds;
    if (ids.length === 0) return;
    const targets = setlists.filter((item) => ids.includes(item.id));
    if (!targets.every(canManageSetlist)) {
      toast.error(language === 'zh' ? '你沒有刪除某些歌單的權限。' : 'You do not have permission to delete some of these setlists.');
      return;
    }
    const confirmed = await appDialog.confirm({
      title: language === 'zh' ? '刪除選取歌單' : 'Delete selected setlists',
      message: language === 'zh'
        ? `要刪除選取的 ${targets.length} 份歌單嗎？可用「撤銷」整批恢復。`
        : `Delete ${targets.length} selected setlist${targets.length === 1 ? '' : 's'}? Undo restores the entire batch.`,
      confirmLabel: language === 'zh' ? '刪除歌單' : 'Delete',
      cancelLabel: copy.cancel,
      tone: 'danger',
    });
    if (!confirmed) return;
    const targetIds = new Set(ids);
    const repository = cloudRepositoryRef.current;
    const scope = historyScope;
    let trashResources: WorkspaceHistoryEntry['trashResources'];
    if (repository) {
      if (!navigator.onLine) { toast.error(language === 'zh' ? '請連線後再刪除雲端歌單。' : 'Go online to delete cloud setlists.'); return; }
      const release = beginCloudMutation(); setHistoryForwardBusy(true);
      try {
        await persistHistoryBaseline.current(songs, setlists, projects);
        trashResources = await repository.trashWorkspaceResources(targets.map(target => ({ type:'setlist',id:target.id,expected:{...target} })));
        if (historyLive.current.scope !== scope || cloudRepositoryRef.current !== repository) return;
        setSavedSetlists(current => current.filter(item => !targetIds.has(item.id)));
      } catch (error) { toast.error(error instanceof Error ? error.message : copy.cloudSyncFailed); return; }
      finally { release(); setHistoryForwardBusy(false); }
    }
    recordHistory('批次刪除歌單', 'batch setlist deletion', targets.map(target => ({ resource:'setlist',id:target.id,before:target,after:null })), undefined,{trashResources});
    const nextSetlists = setlists.filter((item) => !targetIds.has(item.id));
    if (selectedSetlistId && targetIds.has(selectedSetlistId)) {
      const fallback = nextSetlists[0] ?? null;
      setSelectedSetlistId(fallback?.id ?? null);
      setSelectedSetlistSongId(fallback?.songs[0]?.id ?? null);
    }
    setSetlists(nextSetlists);
    exitMultiSelect();
    if (!repository) saveWorkspaceInBackground(songs, nextSetlists);
    toast.success(language === 'zh' ? `已刪除 ${targets.length} 份歌單` : `Deleted ${targets.length} setlist${targets.length === 1 ? '' : 's'}`);
  };

  const handleCopySetlistToProject = (setlistId: string, nextProjectId: string | null) => {
    const target = setlists.find((item) => item.id === setlistId);
    if (!target) return;
    if (!canCreateTeamSetlists) {
      toast.error(language === 'zh' ? '你沒有在這個團隊建立歌單的權限。' : 'You do not have permission to create setlists in this team.');
      return;
    }
    if (!canManageProjectById(nextProjectId)) {
      toast.error(language === 'zh'
        ? '你只能把歌單副本放進自己可管理的專案。'
        : 'You can only copy a setlist into a project you manage.');
      return;
    }

    const now = Date.now();
    const newSetlistId = createSetlistId();
    const copiedName = language === 'zh' ? `${target.name}（副本）` : `${target.name} (Copy)`;
    const newSetlist: Setlist = {
      ...cloneSong(target),
      id: newSetlistId,
      aiRevision: undefined,
      name: copiedName,
      projectId: nextProjectId,
      archived: false,
      createdBy: authenticatedUser?.id,
      updatedBy: authenticatedUser?.id,
      createdAt: now,
      updatedAt: now,
      // Re-issue setlist_song ids so they don't collide with the original's rows.
      songs: target.songs.map((song, index) => ({
        ...cloneSong(song),
        copySourceId: resolveSetlistCopySourceId(song, savedSetlists),
        id: crypto.randomUUID(),
        setlistId: newSetlistId,
        order: index
      }))
    };
    const nextSetlists = [newSetlist, ...setlists];
    recordHistory('複製歌單', 'copy setlist', [{resource:'setlist',id:newSetlist.id,before:null,after:newSetlist}],undefined,
      {trashResources:[{type:'setlist',id:newSetlist.id}],inverseTrash:true});
    setSetlists(nextSetlists);
    saveWorkspaceInBackground(songs, nextSetlists);
    const projectName = nextProjectId
      ? projects.find((item) => item.id === nextProjectId)?.name ?? ''
      : language === 'zh' ? '歌單根目錄' : 'Setlist root';
    toast.success(language === 'zh' ? `已複製到「${projectName}」` : `Copied to "${projectName}"`);
  };

  const selectSetlistInWorkspace = (nextSetlistId: string) => {
    resourceOpenSequence.current += 1;

    setSetlistSongSearchQuery('');
    const nextSetlist = setlists.find((item) => item.id === nextSetlistId)
      ?? joinedSetlists.find((item) => item.id === nextSetlistId)
      ?? allJoinedProjectSetlists.find((item) => item.id === nextSetlistId);
    if (!nextSetlist) return;
    let token = 0;
    void runSelectionChange(() => {
      setlistOpening.commit(token, () => {
        setIsSetlistActionsMenuOpen(false);
        setProjectMembersTargetId(null);
        setSetlistPanelView('detail');
        setSetlistProjectFilter(getSetlistParentFilter(nextSetlistId, navigationWorkspace));
        setSetlistSearchQuery('');
        setWorkspaceMode('setlists');
        setSelectedSetlistId(nextSetlistId);
        setSelectedSetlistSongId(current => selectedSetlistId === nextSetlistId ? current : nextSetlist.songs[0]?.id ?? null);
      });
    }, () => { token = setlistOpening.begin(nextSetlistId, nextSetlist.name || copy.untitledSetlist); });
  };

  const handleSelectSetlist = (id: string) => {
    const setlist = setlists.find(item => item.id === id);
    if (isTeamWorkspace && setlist && !setlist.archived && !canEditOwnedTeamSetlist(setlist)) {
      void openSharedResource({ kind: 'setlist', id }, () => selectSetlistInWorkspace(id));
    } else {
      selectSetlistInWorkspace(id);
    }
  };

  const handleSelectProject = (id: string | null) => {
    const project = projects.find(item => item.id === id);
    if (isTeamWorkspace && project && !canManageProject(project)) {
      void openSharedResource({ kind: 'project', id: project.id }, () => selectProjectInWorkspace(project.id));
    } else {
      selectProjectInWorkspace(id);
    }
  };

  const handleSelectJoinedSetlist = (nextSetlistId: string) => {
    void openSharedResource({ kind: 'setlist', id: nextSetlistId }, () => handleSelectSetlist(nextSetlistId));
  };

  const handleSelectJoinedProject = (projectId: string) => {
    void openSharedResource({ kind: 'project', id: projectId }, () => {
      setSetlistSearchQuery('');
      handleSetlistProjectFilterChange({ kind: 'shared-project', projectId });
      setSetlistPanelView('list');
    });
  };

  const savePersonalCapoOverride = (setlistSongId: string, capo: number) => {
    const repository = cloudRepositoryRef.current;
    if (!repository) {
      return;
    }

    const release = beginCloudMutation();
    setSyncStatus(navigator.onLine ? 'syncing' : 'offline');
    void repository.saveCapoOverride(setlistSongId, capo)
      .then(() => {
        const savedAt = Date.now();
        setLastSavedAt(savedAt);
        setSyncStatus('saved');
      })
      .catch(() => {
        setSyncStatus(navigator.onLine ? 'failed' : 'offline');
      })
      .finally(release);
  };

  const handleJoinedSetlistCapoChange = (setlistSongId: string, capo: number) => {
    if (!selectedSetlistId) return;
    updateJoinedSetlistSongs(selectedSetlistId, songs => songs.map(entry =>
      entry.id === setlistSongId ? { ...entry, personalCapoOverride: capo } : entry));
    savePersonalCapoOverride(setlistSongId, capo);
  };

  // Signed-in users remember capo per-account (a personal override stored in
  // user_setlist_capo_overrides) for every setlist in their local store —
  // whether they own it, can edit it, or merely belong to a team copy — rather
  // than mutating the setlist's shared capo. This is the write half of the
  // resolution already done by getEffectiveSetlistSongCapo (personal ?? base).
  const handlePersonalSetlistCapoChange = (setlistSongId: string, capo: number) => {
    setSetlists((currentSetlists) => currentSetlists.map((setlist) =>
      setlist.id !== selectedSetlistId
        ? setlist
        : {
            ...setlist,
            songs: setlist.songs.map((item) => item.id === setlistSongId ? { ...item, personalCapoOverride: capo } : item)
          }
    ));
    savePersonalCapoOverride(setlistSongId, capo);
  };

  const handleSelectedSetlistCapoChange = (capo: number) => {
    if (!selectedSetlistSong) {
      return;
    }

    if (isJoinedSetlist) {
      handleJoinedSetlistCapoChange(selectedSetlistSong.id, capo);
      return;
    }

    // Signed-in: capo is a per-account override. Anonymous/local users have no
    // account (and saveCapoOverride/personalCapoOverride don't persist locally),
    // so capo stays in the setlist's own state as before.
    if (isCloudMode) {
      handlePersonalSetlistCapoChange(selectedSetlistSong.id, capo);
      return;
    }

    handleUpdateSetlistSong(selectedSetlistSong.id, (currentSetlistSong) => ({
      ...currentSetlistSong,
      capo
    }));
  };

  const applySharedLeave = useStableEvent((type: 'setlist' | 'project', id: string) => {
    applyJoinedWorkspace({
      joinedSetlists: type === 'setlist' ? joinedSetlists.filter(setlist => setlist.id !== id) : joinedSetlists,
      joinedProjects: type === 'project' ? joinedProjects.filter(project => project.id !== id) : joinedProjects
    });
  });

  const leaveSharedResource = async (type: 'setlist' | 'project', id: string) => {
    const repository = cloudRepositoryRef.current;
    const scope = historyScope;
    const isSetlist = type === 'setlist';
    const resource = isSetlist ? joinedSetlists.find(setlist => setlist.id === id) : joinedProjects.find(project => project.id === id);
    if (!resource || !repository || leaveSharedRequest.current) return;

    leaveSharedRequest.current = true;
    const setLeaving = isSetlist ? setLeavingSharedSetlistId : setLeavingSharedProjectId;
    const ownsScope = () => cloudRepositoryRef.current === repository && historyLive.current.scope === scope;
    try {
      const confirmed = await appDialog.confirm({
        title: isSetlist ? copy.leaveSetlistConfirm : copy.leaveProjectConfirm,
        message: resource.name || (isSetlist ? copy.untitledSetlist : copy.untitledProject),
        confirmLabel: isSetlist ? copy.leaveSetlist : copy.leaveProject,
        cancelLabel: copy.cancel,
        tone: 'danger'
      });
      if (!confirmed || !ownsScope()) return;

      setLeaving(id);
      if (isSetlist) await repository.leaveSharedSetlist(id);
      else await repository.leaveSharedProject(id);
      if (!ownsScope()) return;
      applySharedLeave(type, id);
      setAuthUiError(null);
    } catch (error) {
      if (!ownsScope()) return;
      const reason = error instanceof Error ? error.message.trim() : '';
      const summary = isSetlist ? copy.leaveSetlistError : copy.leaveProjectError;
      const message = reason ? `${summary}\n\n${reason}` : summary;
      setAuthUiError(message);
      toast.error(message);
    } finally {
      leaveSharedRequest.current = false;
      setLeaving(null);
    }
  };

  const editableShareRole = (kind: 'project' | 'setlist', id: string, member: ShareParticipant) => {
    const status = kind === 'project' ? activeProjectShareStatus : activeSetlistShareStatus;
    const legacyManagement = kind === 'project' ? !managedJoinedProject && !selectedJoinedProject && canViewProjectMembers : canShareSelectedSetlist;
    if (status?.resourceId !== id || !canManageShareMembers(status, legacyManagement)) return null;
    return directShareRole(member, kind, id);
  };

  const refreshMemberRosters = (kind: 'setlist' | 'project', id: string) => {
    const selectedParentId = selectedSetlist?.projectId ?? selectedSetlistJoinedProject?.id;
    const changedParentId = kind === 'project' ? id : setlists.find(list => list.id === id)?.projectId
      ?? joinedProjects.find(project => project.setlists.some(list => list.id === id))?.id;
    const setlistId = kind === 'setlist' ? id : selectedParentId === id ? selectedSetlist?.id : null;
    const projectId = kind === 'project' ? id : changedParentId === projectShareContext?.id ? changedParentId : null;
    return Promise.all([
      canViewSetlistMembers && setlistId ? loadSetlistShareStatus(setlistId) : undefined,
      canViewProjectMembers && projectId ? loadProjectShareStatus(projectId) : undefined,
    ]);
  };

  const handleRemoveSharedMember = async (
    resourceType: 'setlist' | 'project',
    resourceId: string,
    participant: ShareParticipant
  ) => {
    const repository = cloudRepositoryRef.current;
    const directRole = editableShareRole(resourceType, resourceId, participant);
    const status = resourceType === 'project' ? activeProjectShareStatus : activeSetlistShareStatus;
    if (!repository || removingMemberKey || !directRole
        || (directRole === 'manager' && managerAppointmentAccess(status, resourceType) !== undefined)) return;
    const removeAccessLabel = resourceType === 'project'
      ? (language === 'zh' ? '移除專案分享權限' : 'Remove project sharing access')
      : (language === 'zh' ? '移除歌單分享權限' : 'Remove setlist sharing access');
    const confirmed = await appDialog.confirm({
      title: removeAccessLabel,
      message: resourceType === 'project'
        ? (language === 'zh' ? '移除這位成員的專案權限？透過團隊及個別歌單取得的權限會保留。' : 'Remove this member’s project access? Their team and individual setlist access will remain.')
        : (language === 'zh' ? '移除這位成員在這份歌單的直接權限？透過團隊及專案取得的權限會保留。' : 'Remove direct access to this setlist? Their team and project access will remain.'),
      confirmLabel: removeAccessLabel,
      cancelLabel: copy.cancel,
      tone: 'danger',
    });
    const selectedId = resourceType === 'project' ? selectedProjectForShareRef.current : selectedSetlistForShareRef.current;
    if (!confirmed || repository !== cloudRepositoryRef.current || selectedId !== resourceId) return;
    setRemovingMemberKey(`${resourceType}:${resourceId}:${participant.userId}`);
    try {
      await repository.removeSharedMember(resourceType, resourceId, participant.userId);
      await refreshMemberRosters(resourceType, resourceId);
    } catch (error) {
      const reason = error instanceof Error ? error.message.trim() : '';
      toast.error(reason ? `${copy.removeMemberError}\n\n${reason}` : copy.removeMemberError);
    } finally {
      setRemovingMemberKey(null);
    }
  };

  const loadSetlistShareStatus = async (setlistId: string) => {
    if (selectedSetlistForShareRef.current !== setlistId) return;
    const repository = cloudRepositoryRef.current;
    const requestGeneration = ++setlistShareStatusGenerationRef.current;
    setSetlistShareStatusError(false);
    setSelectedSetlistShareStatus(current => current?.resourceId === setlistId ? current : null);
    if (!repository) {
      setIsLoadingSetlistShareStatus(false);
      return;
    }

    if (!isJoinedSetlist && !savedSetlists.some((setlist) => setlist.id === setlistId)) {
      if (selectedSetlistForShareRef.current !== setlistId) return;
      setSelectedSetlistShareStatus({ ...inactiveSetlistShareStatus, resourceId: setlistId });
      setIsLoadingSetlistShareStatus(false);
      setAuthUiError(null);
      return;
    }

    try {
      setIsLoadingSetlistShareStatus(true);
      const status = await repository.getSetlistShareStatus(setlistId);
      if (requestGeneration !== setlistShareStatusGenerationRef.current) return;
      if (selectedSetlistForShareRef.current !== setlistId) return;
      setSelectedSetlistShareStatus({ ...status, resourceId: setlistId });
      setAuthUiError(null);
    } catch {
      if (requestGeneration !== setlistShareStatusGenerationRef.current || selectedSetlistForShareRef.current !== setlistId) return;
      setSetlistShareStatusError(true);
    } finally {
      if (requestGeneration === setlistShareStatusGenerationRef.current
          && selectedSetlistForShareRef.current === setlistId) {
        setIsLoadingSetlistShareStatus(false);
      }
    }
  };

  const selectedSetlistIsSaved = savedSetlists.some(item => item.id === selectedSetlist?.id);
  useEffect(() => {
    if (!authenticatedUser || !cloudRepositoryRef.current || !selectedSetlist || !canViewSetlistMembers || !isSetlistMode) {
      setSetlistShareStatusError(false);
      setlistShareStatusGenerationRef.current += 1;
      setSelectedSetlistShareStatus(null);
      setIsLoadingSetlistShareStatus(false);
      return;
    }

    void loadSetlistShareStatus(selectedSetlist.id);
  }, [authenticatedUser, activeLibraryId, canViewSetlistMembers, isSetlistMode, selectedSetlistIsSaved, selectedSetlist?.id]);

  const loadProjectShareStatus = async (projectId: string) => {
    if (selectedProjectForShareRef.current !== projectId) return;
    const repository = cloudRepositoryRef.current;
    const requestGeneration = ++projectShareStatusGenerationRef.current;
    setSelectedProjectShareStatus(current => current?.resourceId === projectId ? current : null);
    setProjectShareStatusError(false);
    if (!repository) {
      setIsLoadingProjectShareStatus(false);
      return;
    }
    try {
      setIsLoadingProjectShareStatus(true);
      const status = await repository.getProjectShareStatus(projectId);
      if (requestGeneration !== projectShareStatusGenerationRef.current) return;
      if (selectedProjectForShareRef.current !== projectId) return;
      setSelectedProjectShareStatus({ ...status, resourceId: projectId });
    } catch {
      if (requestGeneration !== projectShareStatusGenerationRef.current) return;
      if (selectedProjectForShareRef.current !== projectId) return;
      setSelectedProjectShareStatus(null);
      setProjectShareStatusError(true);
    } finally {
      if (requestGeneration === projectShareStatusGenerationRef.current
          && selectedProjectForShareRef.current === projectId) {
        setIsLoadingProjectShareStatus(false);
      }
    }
  };

  const appointmentRepository = (kind: 'project' | 'setlist', id: string) => {
    const repository = cloudRepositoryRef.current;
    const selectedId = kind === 'project' ? selectedProjectForShareRef.current : selectedSetlistForShareRef.current;
    const status = kind === 'project' ? activeProjectShareStatus : activeSetlistShareStatus;
    if (!repository || selectedId !== id || status?.resourceId !== id || managerAppointmentAccess(status, kind) !== true) {
      throw new Error(language === 'zh' ? '請重新確認管理權限。' : 'Refresh the management permissions.');
    }
    return repository;
  };

  const loadManagerCandidates = async (kind: 'project' | 'setlist', id: string) => {
    const repository = appointmentRepository(kind, id);
    return kind === 'project' ? repository.listProjectManagerCandidates(id) : repository.listSetlistManagerCandidates(id);
  };

  const appointManager = async (kind: 'project' | 'setlist', id: string, userId: string) => {
    const repository = appointmentRepository(kind, id);
    if (kind === 'project') await repository.appointProjectManager(id, userId);
    else await repository.appointSetlistManager(id, userId);
    if (repository === cloudRepositoryRef.current) await refreshMemberRosters(kind, id);
  };

  // Confirmation happens inline in the member row; failures surface there too.
  const revokeScopedManager = async (kind: 'project' | 'setlist', id: string, member: ShareParticipant) => {
    const currentId = kind === 'project' ? selectedProjectForShareRef : selectedSetlistForShareRef;
    const repository = cloudRepositoryRef.current;
    const status = kind === 'project' ? activeProjectShareStatus : activeSetlistShareStatus;
    if (!repository || removingMemberKey || currentId.current !== id || status?.resourceId !== id
      || managerAppointmentAccess(status, kind) !== true || directShareRole(member, kind, id) !== 'manager') return;
    setRemovingMemberKey(kind + ':' + id + ':' + member.userId);
    try {
      await repository.revokeScopedManager(kind, id, member.userId);
      if (repository === cloudRepositoryRef.current) await refreshMemberRosters(kind, id);
    } finally {
      setRemovingMemberKey(null);
    }
  };

  const handleSharedMemberRoleChange = async (
    type: 'setlist' | 'project', id: string, member: ShareParticipant, role: SharedMemberRole
  ) => {
    const repository = cloudRepositoryRef.current;
    const directRole = editableShareRole(type, id, member);
    const status = type === 'project' ? activeProjectShareStatus : activeSetlistShareStatus;
    if (!repository || !directRole || role === directRole || managerAppointmentAccess(status, type) !== undefined) return;
    try {
      if (type === 'project') await repository.setProjectMemberRole(id, member.userId, role);
      else await repository.setSetlistMemberRole(id, member.userId, role);
      await refreshMemberRosters(type, id);
    } catch {
      toast.error(language === 'zh' ? '更新成員權限失敗，請重試。' : 'Failed to update member role. Please try again.');
    }
  };

  useEffect(() => {
    if (
      !authenticatedUser
      || !cloudRepositoryRef.current
      || !isSetlistMode
      || !projectShareContext
      || !canViewProjectMembers
    ) {
      projectShareStatusGenerationRef.current += 1;
      setSelectedProjectShareStatus(null);
      setProjectShareStatusError(false);
      setIsLoadingProjectShareStatus(false);
      return;
    }

    void loadProjectShareStatus(projectShareContext.id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authenticatedUser, canViewProjectMembers, isSetlistMode, projectShareContext?.id]);

  // In-app notification inbox + "people I shared with before" contact list.
  const refreshNotifications = async () => {
    const repository = cloudRepositoryRef.current;
    if (!repository) return;
    try {
      const list = await repository.getNotifications();
      setNotifications(list);
    } catch {
      // Transient; the next focus/refresh will retry.
    }
  };

  const refreshPendingTeamInvites = async () => {
    const repository = cloudRepositoryRef.current;
    if (!repository) return;
    try {
      const list = await repository.getPendingTeamInvites();
      setPendingTeamInvites(list);
    } catch {
      // Transient; the next focus/refresh will retry.
    }
  };

  const refreshShareContacts = async () => {
    const repository = cloudRepositoryRef.current;
    const library = activeCloudLibrary;
    const actor = authenticatedUser?.id;
    if (!repository || !library || !actor || activeLibraryIdRef.current !== library.id) return;
    const scope = JSON.stringify([actor, library.id]);
    const current = () => cloudRepositoryRef.current === repository && activeLibraryIdRef.current === library.id
      && workspaceAccount.current === actor;
    try {
      setIsLoadingShareContacts(true);
      const list = await repository.getShareContacts(library.kind === 'team' ? library.id : undefined);
      if (current()) { contactScope.current = scope; setShareContacts(list); }
    } catch {
      if (current()) { contactScope.current = null; setShareContacts([]); }
    } finally {
      if (current()) setIsLoadingShareContacts(false);
    }
  };

  const refreshNotificationsAndContacts = async () => {
    await Promise.all([refreshNotifications(), refreshShareContacts(), refreshPendingTeamInvites()]);
  };

  const handleAcceptPendingTeamInvite = async (invite: PendingTeamInvite) => {
    const repository = cloudRepositoryRef.current;
    if (!repository || pendingTeamInviteActionId) return;
    try {
      setPendingTeamInviteActionId(invite.id);
      const libraryId = await repository.acceptPendingTeamInvite(invite.id);
      const libraries = await repository.listLibraries();
      setCloudLibraries(libraries);
      setPendingTeamInvites((current) => current.filter((item) => item.id !== invite.id));
      setNotifications((current) => current.filter((item) => !(item.type === 'team_invite' && item.resourceId === invite.id)));
      toast.success(language === 'zh' ? `已加入「${invite.libraryName}」。` : `Joined ${invite.libraryName}.`);
      await handleSwitchCloudLibrary(libraryId);
    } catch (error) {
      toast.error(getTeamFeatureErrorMessage(error, language));
      await refreshPendingTeamInvites();
    } finally {
      setPendingTeamInviteActionId(null);
    }
  };

  const handleDeclinePendingTeamInvite = async (invite: PendingTeamInvite) => {
    const repository = cloudRepositoryRef.current;
    if (!repository || pendingTeamInviteActionId) return;
    try {
      setPendingTeamInviteActionId(invite.id);
      await repository.declinePendingTeamInvite(invite.id);
      setPendingTeamInvites((current) => current.filter((item) => item.id !== invite.id));
      setNotifications((current) => current.filter((item) => !(item.type === 'team_invite' && item.resourceId === invite.id)));
      toast.success(language === 'zh' ? '已婉拒團隊邀請。' : 'Team invitation declined.');
    } catch (error) {
      toast.error(getTeamFeatureErrorMessage(error, language));
      await refreshPendingTeamInvites();
    } finally {
      setPendingTeamInviteActionId(null);
    }
  };

  const handleShareToContacts = async (resourceType: ShareContactResourceType, resourceId: string, userIds: string[]) => {
    const repository = cloudRepositoryRef.current;
    if (!repository) throw new Error(copy.shareToContactsError);
    if (userIds.length === 0 || isSharingToContacts) return;
    try {
      setIsSharingToContacts(true);
      const count = await repository.shareToContacts(resourceType, resourceId, userIds);
      if (repository === cloudRepositoryRef.current && (resourceType === 'setlist' || resourceType === 'project')) {
        await refreshMemberRosters(resourceType, resourceId);
      }
      return count;
    } catch (error) {
      const reason = error instanceof Error ? error.message.trim() : '';
      throw new Error(reason ? `${copy.shareToContactsError}\n\n${reason}` : copy.shareToContactsError);
    } finally {
      setIsSharingToContacts(false);
    }
  };

  const handleMarkAllNotificationsRead = () => {
    const repository = cloudRepositoryRef.current;
    const unreadIds = notifications.filter((item) => !item.readAt).map((item) => item.id);
    if (unreadIds.length === 0) return;
    const readAt = new Date().toISOString();
    setNotifications((current) => current.map((item) => item.readAt ? item : { ...item, readAt }));
    if (repository) {
      void repository.markNotificationsRead(unreadIds);
    }
  };

  const handleOpenNotification = async (notification: AppNotification) => {
    const repository = cloudRepositoryRef.current;
    if (!notification.readAt) {
      const readAt = new Date().toISOString();
      setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, readAt } : item));
      if (repository) {
        void repository.markNotificationsRead([notification.id]);
      }
    }

    if (notification.type === 'team_invite' || notification.resourceType === 'team') {
      await refreshPendingTeamInvites();
      setIsWorkspacePanelOpen(true);
      setIsTeamManagementOpen(false);
      if (isPhoneViewport) {
        setIsMobileNavOpen(true);
      } else {
        setIsSidebarPinned(true);
        setIsSidebarHovered(true);
      }
      return;
    }

    // "Removed from a resource" notifications have nothing to open — the access
    // is already gone — so just mark them read and stop here.
    if (notification.type === 'access_removed') {
      return;
    }

    const kind = notification.resourceType === 'project' ? 'project' : 'setlist';
    await openSharedResource({ kind, id: notification.resourceId }, async isCurrent => {
      // The membership was created server-side, so reload joined data to make the
      // shared resource available before navigating to it.
      if (repository) {
        try {
          const workspace = await repository.loadWorkspace();
          if (!isCurrent()) return;
          setJoinedSetlists(workspace.joinedSetlists);
          const refreshedJoinedProjects = workspace.joinedProjects ?? [];
          setJoinedProjects(refreshedJoinedProjects);
          if (notification.resourceType === 'project') {
            const targetProject = refreshedJoinedProjects.find((item) => item.id === notification.resourceId);
            const firstSetlist = targetProject?.setlists[0] ?? null;
            setSelectedSetlistId(firstSetlist?.id ?? null);
            setSelectedSetlistSongId(firstSetlist?.songs[0]?.id ?? null);
          }
        } catch {
          // Navigate with whatever is already loaded.
        }
      }

      if (!isCurrent()) return;
      setWorkspaceMode('setlists');
      if (notification.resourceType === 'project') {
        handleSetlistProjectFilterChange({ kind: 'shared-project', projectId: notification.resourceId });
        setSetlistPanelView('list');
      } else {
        handleSetlistProjectFilterChange({ kind: 'all' });
        setSelectedSetlistId(notification.resourceId);
        setSetlistPanelView('detail');
      }
    });
  };

  useEffect(() => {
    if (!authenticatedUser) {
      setNotifications([]);
      setShareContacts([]);
      setPendingTeamInvites([]);
      return;
    }

    void refreshNotificationsAndContacts();

    const handleFocus = () => {
      if (document.visibilityState === 'hidden') return;
      // Don't refresh (and thus re-render) while the user is mid-edit in a
      // field. A re-render resets controlled inputs to their committed value,
      // which would drop an autofill/datalist pick that hasn't been committed
      // via change/blur yet (e.g. selecting an artist, then tab-switching back).
      const active = document.activeElement as HTMLElement | null;
      if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)) {
        return;
      }
      void Promise.all([refreshNotifications(), refreshPendingTeamInvites()]);
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleFocus);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authenticatedUser?.id]);

  const notificationBell = isAuthenticated ? (
    <NotificationBell
      notifications={notifications}
      labels={{
        title: copy.notificationsTitle,
        close: language === 'zh' ? '關閉通知' : 'Close notifications',
        empty: copy.notificationsEmpty,
        markAllRead: copy.notificationsMarkAllRead,
        open: copy.notificationOpen,
        sharedSetlist: copy.notificationSharedSetlist,
        sharedProject: copy.notificationSharedProject,
        promoted: copy.notificationPromoted,
        demoted: copy.notificationDemoted,
        removedSetlist: copy.notificationRemovedSetlist,
        removedProject: copy.notificationRemovedProject,
        teamInvite: language === 'zh' ? '邀請你加入團隊' : 'invited you to join a team',
        reviewInvite: language === 'zh' ? '確認邀請' : 'Review invite',
      }}
      onOpen={(notification) => void handleOpenNotification(notification)}
      onMarkAllRead={handleMarkAllNotificationsRead}
      buttonClassName={isPhoneViewport ? 'h-10 w-10 rounded-xl shadow-sm' : 'h-9 w-9 rounded-full'}
    />
  ) : null;

  const renderShareContactPicker = (resourceType: ShareContactResourceType, resourceId: string) => (
    <ShareContactPicker
      language={language}
      contacts={contactScope.current === JSON.stringify([authenticatedUser?.id, activeLibraryId]) ? shareContacts : []}
      loading={isLoadingShareContacts}
      sharing={isSharingToContacts}
      labels={{
        title: copy.shareToContactsTitle,
        empty: copy.shareToContactsEmpty,
        button: copy.shareToContactsButton,
        syncing: copy.cloudSyncSyncing,
      }}
      onShare={(userIds) => handleShareToContacts(resourceType, resourceId, userIds)}
    />
  );

  useEffect(() => {
    teamManagementRequestRef.current += 1;
    setTeamManagement(null);
    setObserverRequest(null);
    setIsLoadingTeamManagement(false);
    setUpdatingTeamMemberUserId(null);
  }, [activeLibraryId, authenticatedUser?.id]);

  useEffect(() => {
    if (!isTeamManagementOpen || !canManageActiveTeam) {
      teamManagementRequestRef.current += 1;
      setIsLoadingTeamManagement(false);
      return;
    }

    void loadTeamManagement();
  }, [activeLibraryId, canManageActiveTeam, isTeamManagementOpen]);

  const handleSetlistNameChange = (setlistId: string, name: string) => {
    const target = setlists.find(item => item.id === setlistId);
    if (!target || !canManageSetlist(target)) return;
    recordHistory('歌單重新命名', 'setlist rename', [{ resource: 'setlist', id: setlistId, before: target, after: { ...target, name } }],historyRenameGroup.current);
    replaceSetlist(setlistId, (currentSetlist) => ({
      ...currentSetlist,
      name
    }));
  };

  const handleSetlistDisplayModeChange = (mode: SetlistDisplayMode) => {
    if (!selectedSetlist) {
      return;
    }

    rememberChordInputMode(mode === 'nashville-number-system' ? 'nashville' : 'letters');
    setPreviewEditSession(current => current
      ? setPreviewEditChordInputMode(current, mode === 'nashville-number-system' ? 'nashville' : 'letters')
      : current);

    personalSetlistDisplay.setMode(selectedSetlist.id, mode);
  };

  const handleDeleteSetlist = async (setlistId: string) => {
    const targetSetlist = setlists.find((item) => item.id === setlistId);
    if (!targetSetlist || historyForwardBusy) return;
    const canDeleteTarget = !isTeamWorkspace || canEditOwnedTeamSetlist(targetSetlist);
    if (!canDeleteTarget) {
      toast.error(language === 'zh' ? '你沒有刪除這份團隊歌單的權限。' : 'You do not have permission to delete this team setlist.');
      return;
    }
    const confirmed = await appDialog.confirm({
      title: language === 'zh' ? '刪除歌單' : 'Delete setlist',
      message: language === 'zh' ? '要刪除這份歌單嗎？可用「撤銷」恢復歌曲與共享設定。' : 'Delete this setlist? Undo restores its songs and sharing settings.',
      confirmLabel: language === 'zh' ? '刪除歌單' : 'Delete setlist',
      cancelLabel: copy.cancel,
      tone: 'danger',
    });
    if (!confirmed) {
      return;
    }

    setIsSetlistActionsMenuOpen(false);
    let trashId: string | undefined;
    const repository = cloudRepositoryRef.current;
    const requestScope = historyScope;
    if (repository) {
      if (!navigator.onLine) { toast.error(language === 'zh' ? '請連線後再刪除雲端歌單。' : 'Go online to delete a cloud setlist.'); return; }
      const release = beginCloudMutation(); setHistoryForwardBusy(true);
      try {
        await persistHistoryBaseline.current(songs, setlists, projects);
        trashId = await repository.trashWorkspaceResource('setlist', setlistId, { ...targetSetlist });
        if (historyLive.current.scope !== requestScope || cloudRepositoryRef.current !== repository) return;
        setSavedSetlists(current => current.filter(item => item.id !== setlistId));
      } catch (error) { toast.error(error instanceof Error ? error.message : copy.cloudSyncFailed); return; }
      finally { release(); setHistoryForwardBusy(false); }
    }
    recordHistory('刪除歌單', 'setlist deletion', [{ resource: 'setlist', id: setlistId, before: targetSetlist, after: null }], undefined,
      { trashId, trashResource: { type: 'setlist', id: setlistId } });
    const remainingSetlists = setlists.filter((item) => item.id !== setlistId);
    const nextSetlist = remainingSetlists[0] ?? null;
    setSetlists(remainingSetlists);
    if (selectedSetlistId === setlistId) {
      setSelectedSetlistId(nextSetlist?.id ?? null);
      setSelectedSetlistSongId(nextSetlist?.songs[0]?.id ?? null);
      setSetlistPanelView((view) => view === 'list' ? 'list' : nextSetlist ? 'detail' : 'list');
      setSetlistSongSearchQuery('');
    }

    if (!repository) saveWorkspaceInBackground(songs, remainingSetlists);
  };

  const handleSetSetlistArchived = (setlistId: string, archived: boolean) => {
    const targetSetlist = setlists.find((item) => item.id === setlistId);
    if (!targetSetlist) {
      return;
    }

    if (!canManageSetlist(targetSetlist)) {
      toast.error(language === 'zh' ? '你沒有管理這份團隊歌單的權限。' : 'You do not have permission to manage this team setlist.');
      return;
    }

    setIsSetlistActionsMenuOpen(false);


    const nextSetlists = setlists.map((item) =>
      item.id === setlistId ? { ...item, archived, updatedAt: Date.now() } : item
    );
    recordHistory(archived ? '歌單歸檔' : '取消歌單歸檔', archived ? 'setlist archive' : 'setlist unarchive', [{ resource: 'setlist', id: setlistId, before: targetSetlist, after: nextSetlists.find(item => item.id === setlistId)! }]);
    setSetlists(nextSetlists);

    // Archiving the open setlist hides it from the default list, so drop back to
    // the setlist list rather than leaving a hidden detail view on screen.
    if (archived && selectedSetlistId === setlistId) {
      handleSetlistProjectFilterChange(getSetlistParentFilter(setlistId, navigationWorkspace));
      setSetlistPanelView('list');
      setAllowDefaultSetlistSelection(false);
      setSelectedSetlistId(null);
      setSelectedSetlistSongId(null);
    }

    saveWorkspaceInBackground(songs, nextSetlists);

    toast.success(archived ? copy.setlistArchived : copy.setlistUnarchived);
  };

  const clearMobileLongPressTimer = () => {
    if (mobileLongPressTimerRef.current !== null) {
      window.clearTimeout(mobileLongPressTimerRef.current);
      mobileLongPressTimerRef.current = null;
    }
  };

  const handleMobileSongLongPress = (songId: string) => {
    if (!canEditTeamSongs) return;
    setLibraryActionMode('manage');
    setSelectedLibrarySongIds([songId]);
  };

  const handleMobileSetlistLongPress = (setlistId: string) => {
    const target = setlists.find((item) => item.id === setlistId);
    if (!target || !canManageSetlist(target)) return;
    // Long-press enters multi-select mode with this item already selected.

    setMultiSelectedSetlistIds((current) => (
      current.includes(setlistId) ? current : [...current, setlistId]
    ));
  };

  const handleMobileLongPressStart = (
    kind: 'song' | 'setlist',
    id: string,
    event: React.TouchEvent<HTMLElement>
  ) => {
    const touch = event.touches[0];
    if (!touch || event.touches.length !== 1) {
      clearMobileLongPressTimer();
      mobileLongPressRef.current = null;
      return;
    }

    clearMobileLongPressTimer();
    mobileLongPressTriggeredRef.current = false;
    mobileLongPressRef.current = {
      kind,
      id,
      x: touch.clientX,
      y: touch.clientY
    };
    const target = event.currentTarget;
    mobileLongPressTimerRef.current = window.setTimeout(() => {
      mobileLongPressTimerRef.current = null;
      mobileLongPressTriggeredRef.current = true;
      const selection = window.getSelection();
      if (selection?.anchorNode && target.contains(selection.anchorNode)) selection.removeAllRanges();
      if (kind === 'song') {
        handleMobileSongLongPress(id);
      } else {
        handleMobileSetlistLongPress(id);
      }
    }, 450);
  };

  const handleMobileLongPressMove = (event: React.TouchEvent<HTMLElement>) => {
    const start = mobileLongPressRef.current;
    const touch = event.touches[0];
    if (!start || !touch) {
      return;
    }

    if (Math.abs(touch.clientX - start.x) > 10 || Math.abs(touch.clientY - start.y) > 10) {
      clearMobileLongPressTimer();
    }
  };

  const handleMobileLongPressEnd = () => {
    clearMobileLongPressTimer();
    mobileLongPressRef.current = null;
  };

  // The selection is an ordered list of song ids that ALLOWS duplicates: the same
  // song can appear multiple times so it can be added to the setlist more than once
  // (e.g. sung in a different key each time). Each occurrence becomes its own entry.
  const toggleSetlistAddSongSelection = (songId: string) => {
    setSetlistAddSongSelection((current) =>
      current.includes(songId)
        ? current.filter((id) => id !== songId)
        : [...current, songId]
    );
  };

  const incrementSetlistAddSongSelection = (songId: string) => {
    setSetlistAddSongSelection((current) => [...current, songId]);
  };

  const decrementSetlistAddSongSelection = (songId: string) => {
    setSetlistAddSongSelection((current) => {
      const lastIndex = current.lastIndexOf(songId);
      if (lastIndex === -1) {
        return current;
      }
      const next = [...current];
      next.splice(lastIndex, 1);
      return next;
    });
  };

  const scopedContentPending = useRef(false);
  const [isScopedContentSaving, setIsScopedContentSaving] = useState(false);
  const changeScopedSetlist = async (
    ...args: Parameters<typeof scopedSetlistContent.change>
  ): Promise<boolean> => {
    const repository = cloudRepositoryRef.current;
    if (!repository?.scopedSetlists || scopedContentPending.current) return false;
    const scope = historyScope;
    const navigation = resourceOpenSequence.current;
    const current = () => repository === cloudRepositoryRef.current && historyLive.current.scope === scope;
    const stillHere = () => current() && resourceOpenSequence.current === navigation;
    const epoch = connectionEpoch.current;
    scopedContentPending.current = true;
    setIsScopedContentSaving(true);
    const release = beginCloudMutation();
    try {
      assertSharedWriteConnection(epoch);
      await repository.scopedSetlists.change(...args);
      if (!current()) return false;
      setScopedReadRevision(value => value + 1);
      if (isJoinedSetlist || args[0] === 'create') {
        try {
          const fresh = await repository.loadJoinedWorkspace();
          if (current()) applyJoinedWorkspace(fresh);
        } catch {
          if (current()) toast.info(language === 'zh' ? '已儲存，重新連線後會更新歌單。' : 'Saved. The setlist will refresh when reconnected.');
        }
      }
      return stillHere();
    } catch (error) {
      if (current()) {
        const code = (error as { code?: string })?.code;
        const message = code === '42501' ? joinedWriteDeniedMessage : isRevisionConflictCode(code)
          ? (language === 'zh' ? '其他人已更改這份歌單。請確認最新內容後再儲存。' : 'The setlist changed. Review the latest details before saving.')
          : (error as { message?: string })?.message || copy.cloudSyncFailed;
        toast.error(message);
        setScopedReadRevision(value => value + 1);
        if (isJoinedSetlist || args[0] === 'create') {
          try { const fresh = await repository.loadJoinedWorkspace(); if (current()) applyJoinedWorkspace(fresh); } catch { /* polling retries */ }
        }
      }
      return false;
    } finally {
      scopedContentPending.current = false;
      setIsScopedContentSaving(false);
      release();
    }
  };

  const editScopedSetlistHeader = async (action: 'create' | 'rename' | 'delete') => {
    const list = selectedSetlist;
    const project = action === 'create' ? selectedJoinedProject : selectedSetlistJoinedProject;
    if (!project || project.role !== 'manager' || project.archived || !scopedContent || (action !== 'create' && (!list || !canManageJoinedList))) return;
    const navigation = resourceOpenSequence.current;
    const repository = cloudRepositoryRef.current;
    const id = action === 'create' ? createSetlistId() : list!.id;
    let name = '';
    if (action === 'delete') {
      if (!await appDialog.confirm({ title: copy.delete, message: language === 'zh' ? `確定刪除「${list!.name}」這份歌單嗎？` : `Delete "${list!.name}"?`,
        confirmLabel: copy.delete, cancelLabel: copy.cancel, tone: 'danger' })) return;
    } else {
      const answer = await appDialog.prompt({ title: action === 'create' ? copy.newSetlist : (language === 'zh' ? '重新命名歌單' : 'Rename setlist'),
        defaultValue: action === 'rename' ? list!.name : '', cancelLabel: copy.cancel });
      if (!answer?.trim()) return;
      name = answer.trim();
    }
    if (navigation !== resourceOpenSequence.current || repository !== cloudRepositoryRef.current) return;
    const expected = action === 'create' ? {} : action === 'rename' ? { name: list!.name }
      : { name: list!.name, updatedAt: list!.updatedAt, order: list!.songs.map(item => item.id) };
    if (!await changeScopedSetlist(action, id, project.id, { name }, expected)) return;
    if (action === 'delete') {
      handleSetlistProjectFilterChange({ kind: 'shared-project', projectId: project.id });
      setAllowDefaultSetlistSelection(false);
      setSelectedSetlistId(null);
      setSelectedSetlistSongId(null);
      setSetlistPanelView('list');
    } else if (action === 'create') {
      setSelectedSetlistId(id);
      setSelectedSetlistSongId(null);
      setSetlistPanelView('detail');
    }
  };

  // Phone batch-add: commit every selected library song to the setlist in one shot,
  // preserving the order the user picked them in, then return to the detail view.
  const handleAddSongsToSetlist = (songIds: string[]) => {
    if (!selectedSetlist) {
      return;
    }
    if (canArrangeJoinedSetlist && scopedContent) {
      if (!songIds.length || catalogue?.key !== scopedListKey) return;
      const entries = songIds.map(songId => ({ id: createSetlistSongId(), songId }));
      void changeScopedSetlist('add', selectedSetlist.id, selectedSetlistJoinedProject?.id ?? null, { entries },
        { order: selectedSetlist.songs.map(item => item.id) }).then(saved => {
        if (!saved) return;
        setSelectedSetlistSongId(entries[entries.length - 1].id);
        setSetlistAddSongSelection([]);
        setSetlistSongSearchQuery('');
        setSetlistPanelView('detail');
      });
      return;
    }
    if (!canEditSelectedSetlist) {
      toast.error(language === 'zh' ? '你沒有編輯這份團隊歌單的權限。' : 'You do not have permission to edit this team setlist.');
      return;
    }

    const newSetlistSongs = songIds
      .map((songId) => {
        const sourceSong = activeLibrarySongs.find((item) => item.id === songId);
        return sourceSong ? createStoredSetlistSong(songId, selectedSetlist.id, sourceSong) : null;
      })
      .filter((item): item is SetlistSong => item !== null);

    if (newSetlistSongs.length === 0) {
      return;
    }

    recordHistory('加入歌曲', 'add songs', [{resource:'setlist',id:selectedSetlist.id,before:selectedSetlist,
      after:{...selectedSetlist,songs:reindexSetlistSongs([...selectedSetlist.songs,...newSetlistSongs])}}],undefined,
      {trashResources:newSetlistSongs.map(item=>({type:'entry',id:item.id})),inverseTrash:true});

    replaceSetlist(selectedSetlist.id, (currentSetlist) => ({
      ...currentSetlist,
      songs: reindexSetlistSongs([...currentSetlist.songs, ...newSetlistSongs])
    }));
    setSelectedSetlistSongId(newSetlistSongs[newSetlistSongs.length - 1].id);
    setWorkspaceMode('setlists');
    setSetlistAddSongSelection([]);
    setSetlistSongSearchQuery('');
    // Stay in management mode so the newly-added order can be reviewed before
    // the user explicitly chooses a song and returns to the clean sheet.
    setSetlistPanelView('detail');
  };

  const handleSelectSetlistSong = useStableEvent((setlistSongId: string) => {
    if (!selectedSetlist) {
      return;
    }

    // Switching the focused setlist song takes priority over the editor: release
    // any editor focus / pending focus request first so the editor can't grab
    // focus back and block the switch. (activeBar / activeSectionId are reset
    // automatically by the currentPreviewIdentity effect when the song
    // changes, so we don't double-set them here — doing so causes a visible
    // flicker as the editor re-renders twice.)
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    void runSelectionChange(() => {
      setWorkspaceMode('setlists');
      setSelectedSetlistId(selectedSetlist.id);
      setSelectedSetlistSongId(setlistSongId);
      // Touch drawers are for arranging/navigating; an explicit song choice
      // returns the entire viewport to the sheet. Run this only after the
      // selection is actually accepted (quick-edit may defer the transition).
      if (shouldCollapseSetlistSidebar({ isPhoneViewport, usesOverlaySidebar, hasFinePointer })) {
        if (isPhoneViewport) {
          sidebarInstantCloseRef.current = true;
          setIsMobileNavOpen(false);
        } else {
          setIsSidebarPinned(false);
          setIsSidebarHovered(false);
        }
      }
    });
  });

  // Archive identical source copies without rewriting existing setlist references.
  const handleRemoveLibrarySongDuplicates = async () => {
    if (isTeamWorkspace) {
      toast.info(language === 'zh' ? '團隊曲庫保留各自的歌曲版本，不會自動合併。' : 'Team libraries preserve separate song versions.');
      return;
    }
    const kept = new Set<string>();
    const duplicateIds: string[] = [];
    for (const item of selectedLibrarySongs.filter(item => !item.archivedAt)) {
      const { id, updatedAt: _updated, createdAt: _created, createdBy: _creator, teamSource: _source, archivedAt: _archived, ...content } = item;
      const key = historySignature(content);
      if (kept.has(key)) duplicateIds.push(id); else kept.add(key);
    }
    if (!duplicateIds.length) {
      toast.info(language === 'zh' ? '沒有發現重複歌曲' : 'No duplicate songs found');
      return;
    }
    const confirmed = await appDialog.confirm({
      title: language === 'zh' ? '移除重複歌曲' : 'Move duplicates to Trash',
      message: language === 'zh'
        ? `要將已選 ${selectedLibrarySongs.length} 首中的 ${duplicateIds.length} 首相同副本移到垃圾桶嗎？`
        : `Move ${duplicateIds.length} identical copies among ${selectedLibrarySongs.length} selected songs to Trash?`,
      confirmLabel: language === 'zh' ? '移到垃圾桶' : 'Move to Trash',
      cancelLabel: copy.cancel,
    });
    if (!confirmed) return;
    try { await setSongsInTrash(duplicateIds, true); }
    catch (error) { toast.error(error instanceof Error ? error.message : copy.cloudSyncFailed); }
  };

  const handleUpdateSetlistSong = useStableEvent((setlistSongId: string, updater: (currentSong: SetlistSong) => SetlistSong) => {
    if (!selectedSetlist) {
      return;
    }
    if (!canEditSelectedSetlist) {
      return;
    }

    const original = selectedSetlist.songs.find(item => item.id === setlistSongId);
    if (!original) return;
    const updated = updater(original);
    const source = songs.find(song => song.id === original.songId);
    const next = !isCloudMode && source ? captureLocalSetlistSourceEdit(source, original, updated) : updated;
    recordHistory('歌單歌曲編輯', 'setlist song edit', [{ resource: 'setlist', id: selectedSetlist.id,
      before: selectedSetlist, after: { ...selectedSetlist, songs: selectedSetlist.songs.map(item => item.id === setlistSongId ? next : item) } }]);
    replaceSetlist(selectedSetlist.id, (currentSetlist) => ({
      ...currentSetlist,
      songs: currentSetlist.songs.map((item) => item.id === setlistSongId ? next : item)
    }));
  });

  const handleRemoveSetlistSongs = async (entryIds: string[]) => {
    const removalKey = getSetlistSongRemovalKey();
    if (!selectedSetlist || !removalKey || setlistSongRemovalInFlight.current) return;
    const setlistId = selectedSetlist.id;
    const ids = new Set(entryIds);
    const targets = selectedSetlist.songs.filter(item => ids.has(item.id));
    if (!targets.length || targets.length !== ids.size) return;

    const repository = cloudRepositoryRef.current;
    const requestScope = historyScope;
    const count = targets.length;
    if (repository && count > CLOUD_SETLIST_SONG_REMOVAL_LIMIT) {
      toast.error(language === 'zh'
        ? `雲端歌單每次最多移出 ${CLOUD_SETLIST_SONG_REMOVAL_LIMIT} 首，請減少選取後再試。`
        : `Remove up to ${CLOUD_SETLIST_SONG_REMOVAL_LIMIT} songs at a time from a cloud setlist. Deselect some songs and try again.`);
      return;
    }

    const target = targets[0];
    const songTitle = target.songData?.title || getSetlistSongSource(target)?.title || copy.untitledSong;
    const removeEntries = (list: Setlist) => ({
      ...list, songs: reindexSetlistSongs(list.songs.filter(item => !ids.has(item.id)))
    });
    const inRequestScope = () => historyLive.current.scope === requestScope
      && cloudRepositoryRef.current === repository;
    setlistSongRemovalInFlight.current = true;
    try {
      const confirmed = await appDialog.confirm({
        title: count > 1
          ? (language === 'zh' ? `移出 ${count} 首歌曲` : `Remove ${count} songs`)
          : copy.removeFromSetlist,
        message: count > 1
          ? (language === 'zh'
            ? (isJoinedSetlist ? '要從這份歌單移出選取的歌曲嗎？' : '要從這份歌單移出選取的歌曲嗎？歌曲會保留在歌曲庫，可用「撤銷」恢復歌單。')
            : (isJoinedSetlist ? 'Remove the selected songs from this setlist?' : 'Remove the selected songs from this setlist? They stay in the song library, and you can undo this change.'))
          : (language === 'zh' ? `要從歌單移出「${songTitle}」嗎？` : `Remove "${songTitle}" from this setlist?`),
        confirmLabel: count > 1
          ? (language === 'zh' ? `移出 ${count} 首` : `Remove ${count} songs`)
          : copy.removeFromSetlist,
        cancelLabel: copy.cancel,
        tone: 'danger',
      });
      if (!confirmed || !inRequestScope() || getSetlistSongRemovalKey() !== removalKey) return;

      if (canArrangeJoinedSetlist && scopedContent) {
        if (await changeScopedSetlist('remove', setlistId, selectedSetlistJoinedProject?.id ?? null,
          { entries: targets.map(({ id }) => ({ id })) }, { order: selectedSetlist.songs.map(item => item.id) })) {
          setSetlistSongSelection(null);
        }
        return;
      }
      const { songs, setlists, projects } = historyLive.current;
      const before = setlists.find(list => list.id === setlistId);
      if (!before) return;
      const currentTargets = before.songs.filter(item => ids.has(item.id));
      if (historySignature(currentTargets) !== historySignature(targets)) {
        toast.error(language === 'zh' ? '歌單內容已變更，請重新確認選取的歌曲。' : 'The setlist changed. Review your song selection and try again.');
        return;
      }
      let trashResources: NonNullable<WorkspaceHistoryEntry['trashResources']> = targets.map(item => ({ type: 'entry', id: item.id }));
      if (repository) {
        if (!navigator.onLine) {
          toast.error(language === 'zh' ? '請連線後再移出雲端歌單的歌曲。' : 'Go online to remove songs from a cloud setlist.');
          return;
        }
        const release = beginCloudMutation();
        setHistoryForwardBusy(true);
        try {
          await persistHistoryBaseline.current(songs, setlists, projects);
          if (!inRequestScope()) return;
          if (count === 1) {
            const trashId = await repository.trashWorkspaceResource('entry', target.id, { ...target });
            trashResources = [{ type: 'entry', id: target.id, trashId }];
          } else {
            trashResources = await repository.trashWorkspaceResources(targets.map(item => ({
              type: 'entry', id: item.id, expected: { ...item }
            })));
          }
          if (!inRequestScope()) return;
          setSavedSetlists(current => current.map(list => list.id === setlistId ? removeEntries(list) : list));
        } catch (error) {
          if (inRequestScope()) toast.error(error instanceof Error ? error.message : copy.cloudSyncFailed);
          return;
        } finally {
          release();
          if (inRequestScope()) setHistoryForwardBusy(false);
        }
      }
      const after = removeEntries(before);
      recordHistory(count > 1 ? `移出 ${count} 首歌曲` : '移出歌曲',
        count > 1 ? `removed ${count} songs` : 'song removal',
        [{ resource: 'setlist', id: setlistId, before, after }], undefined, { trashResources });
      replaceSetlist(setlistId, removeEntries);
      if (setlistSongSelectionActive) {
        setlistSongSelectionFocus.current = 'trigger';
        setSetlistSongSelection(current => current?.key === removalKey ? null : current);
      } else {
        setSelectedSetlistSongId(after.songs[0]?.id ?? null);
      }
    } finally {
      setlistSongRemovalInFlight.current = false;
    }
  };

  const moveJoinedSetlistSong = (sourceId: string, targetId: string) => {
    if (!selectedSetlist || !cloudRepositoryRef.current) return;
    if (navigator.onLine === false) { toast.info(sharedWriteInterruptedMessage); return; }
    const epoch = connectionEpoch.current;
    const nextSongs = reorderSetlistSongs(selectedSetlist.songs, sourceId, targetId);
    if (nextSongs === selectedSetlist.songs) return;
    const before = selectedSetlist;
    const entry = createWorkspaceHistoryEntry({ zh:'歌曲排序',en:'song order' },[{resource:'setlist',id:before.id,before,after:{...before,songs:nextSongs}}],historyDragGroup.current);
    if (!entry) return;
    const repository = cloudRepositoryRef.current;
    const work = joinedHistoryWork.current;
    const requestLibraryId = activeLibraryId;
    updateJoinedSetlistSongs(before.id, songs => reorderSetlistSongs(songs, sourceId, targetId));
    const release = beginCloudMutation();
    work.pending += 1;
    if (!historyDragGroup.current) setHistoryForwardBusy(true);
    work.queue = work.queue.catch(() => undefined).then(async () => {
      assertSharedWriteConnection(epoch);
      await repository.applyWorkspaceHistory(entry,'redo',requestLibraryId ?? undefined);
      if (historyLive.current.scope === work.scope && cloudRepositoryRef.current === repository) globalHistory.record(entry);
    }).catch(async error => {
      if (historyLive.current.scope !== work.scope || cloudRepositoryRef.current !== repository) return;
      if (isSetlistWritePermissionError(error)) {
        await refreshJoinedAfterDeniedWrite(repository, work.scope);
        return;
      }
      toast.error(error instanceof Error ? error.message : copy.cloudSyncFailed);
      if (navigator.onLine === false) return;
      try {
        const fresh = await repository.loadJoinedWorkspace();
        if (historyLive.current.scope === work.scope && cloudRepositoryRef.current === repository) {
          applyJoinedWorkspace(fresh);
        }
      } catch { /* A retry still has to pass the server guard. */ }
    }).finally(() => {
      work.pending -= 1; release();
      if (!work.pending && historyLive.current.scope === work.scope) setHistoryForwardBusy(false);
    });
  };

  const moveSetlistSong = (sourceId: string, targetId: string) => {
    if (!selectedSetlist || sourceId === targetId || !canReorderSelectedSetlist) {
      return;
    }

    if (canArrangeJoinedSetlist) {
      moveJoinedSetlistSong(sourceId, targetId);
      return;
    }

    const nextSongs = reorderSetlistSongs(selectedSetlist.songs, sourceId, targetId);
    if (nextSongs === selectedSetlist.songs) return;
    recordHistory('歌曲排序', 'song order', [{ resource: 'setlist', id: selectedSetlist.id, before: selectedSetlist,
      after: { ...selectedSetlist, songs: nextSongs } }], historyDragGroup.current);

    replaceSetlist(selectedSetlist.id, (currentSetlist) => {
      const nextSongs = reorderSetlistSongs(currentSetlist.songs, sourceId, targetId);
      if (nextSongs === currentSetlist.songs) {
        return currentSetlist;
      }

      return {
        ...currentSetlist,
        songs: nextSongs
      };
    });
  };

  const { onPointerDown: handleSetlistSongDragHandlePointerDown, cancel: finishSetlistSongPointerDrag } = useSetlistSongDrag({
    enabled: canReorderSelectedSetlist && isSetlistMode && isSheetView && setlistPanelView === 'detail'
      && !setlistSongSelectionActive && !isPerformanceMode && !isSwitchingLibrary && !isLoadingCloudWorkspace,
    scopeKey: JSON.stringify([authenticatedUser?.id, activeLibraryId, selectedSetlist?.id, isSetlistSongSortMode]),
    items: selectedSetlist?.songs,
    onMove: moveSetlistSong,
    onDraggingChange: id => {
      const previousGroup=historyDragGroup.current;
      historyDragGroup.current = id ? crypto.randomUUID() : undefined; setDraggingSetlistSongId(id);
      if (!id && joinedHistoryWork.current.pending && joinedHistoryWork.current.scope === historyScope) setHistoryForwardBusy(true);
      if(!id && previousGroup) {
        const entry=globalHistory.getUndoEntry();
        if(entry?.group===previousGroup)toast.success(language==='zh'?'已調整歌曲順序':'Song order updated',{id:'workspace-history-action',duration:6500,
          action:{label:language==='zh'?'撤銷':'Undo',run:()=>{void globalHistory.undo(entry.id);}}});
      }
    },
    onTargetChange: setDragOverSetlistSongId
  });

  const handleExportSongLibraryJson = () => {
    if (isTeamWorkspace && !canEditTeamSongs) {
      toast.error(language === 'zh'
        ? '只有團隊擁有者、總管理員或歌曲庫管理員可以匯出團隊曲庫。'
        : 'Only team owners or library managers can export a team library.');
      return;
    }
    const payload: ExportedSongLibraryPayload = {
      version: 1,
      exportedAt: Date.now(),
      songs: songs.map(({ updatedAt, ...song }) => ({
        ...cloneSong(song),
        updatedAt
      }))
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const objectUrl = window.URL.createObjectURL(blob);
    const downloadLink = document.createElement('a');
    downloadLink.href = objectUrl;
    downloadLink.download = `chordmaster-library-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    downloadLink.remove();
    window.URL.revokeObjectURL(objectUrl);
  };

  const handleImportSongLibraryClick = () => {
    if (isTeamWorkspace) {
      toast.info(language === 'zh'
        ? '團隊曲庫請使用「從個人區匯入」，所有歌曲會以一筆交易寫入。'
        : 'Use Import from personal for team libraries so the whole batch is written in one transaction.');
      return;
    }
    if (!canEditTeamSongs) {
      toast.error(language === 'zh' ? '你沒有匯入覆蓋這個團隊歌曲庫的權限。' : 'You do not have permission to import into this team song library.');
      return;
    }
    importLibraryInputRef.current?.click();
  };

  const handleImportSongLibrary = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    const requestRepository = cloudRepositoryRef.current;
    const requestLibraryId = activeLibraryIdRef.current;
    const requestUsesCloud = Boolean(authenticatedUser && requestRepository);
    const requestWasPersonalLibrary = !requestUsesCloud || Boolean(
      requestLibraryId
      && activeCloudLibrary?.id === requestLibraryId
      && activeCloudLibrary.kind === 'personal'
    );
    const requestIsStillCurrent = () => (
      !requestUsesCloud
      || (
        requestWasPersonalLibrary
        && cloudRepositoryRef.current === requestRepository
        && activeLibraryIdRef.current === requestLibraryId
      )
    );

    if (!file) {
      return;
    }
    if (isTeamWorkspace || !requestWasPersonalLibrary) {
      toast.error(language === 'zh'
        ? '團隊曲庫只能透過「從個人區匯入」的交易式流程新增歌曲。'
        : 'Team libraries only accept songs through the transactional Import from personal flow.');
      return;
    }

    try {
      const rawContent = await file.text();
      if (!requestIsStillCurrent()) {
        toast.error(language === 'zh'
          ? '讀取檔案期間曲庫已切換，因此已取消這次匯入。'
          : 'The active library changed while the file was being read, so this import was cancelled.');
        return;
      }
      const parsedContent = JSON.parse(rawContent) as ExportedSongLibraryPayload | Song[];
      const importedSongs = Array.isArray(parsedContent) ? parsedContent : parsedContent.songs;

      if (!Array.isArray(importedSongs) || importedSongs.length === 0) {
        toast.error(copy.importEmptyError);
        return;
      }

      const importMode = getSongLibraryImportMode(importedSongs.length);
      const importTimestamp = Date.now();
      const existingSongIds = new Set<string>(songs.map((item) => item.id));
      const preparedImportedSongs = importedSongs.map((item, index) => {
        const storedLikeItem = item as Partial<StoredSong>;
        const normalizedSong = cloneSong(normalizeSongBars(item as Song));
        const existingSong = storedLikeItem.id
          ? songs.find((songItem) => songItem.id === storedLikeItem.id)
          : null;
        const importedIdentity = resolveImportedSongIdentity({
          sourceId: storedLikeItem.id,
          existingSongIds,
          mode: importMode,
          isCloudMode,
          createId: createSongId,
          fallbackId: `song-imported-${importTimestamp}-${index + 1}`
        });
        const shouldImportAsCopy = importedIdentity.importedAsCopy;
        const importedId = importedIdentity.id;
        const { teamSource: _teamSource, ...songWithoutWorkspaceLink } = normalizedSong as StoredSong;
        return {
          ...songWithoutWorkspaceLink,
          id: importedId,
          createdBy: isCloudMode
            ? (shouldImportAsCopy ? authenticatedUser?.id : existingSong?.createdBy ?? authenticatedUser?.id)
            : storedLikeItem.createdBy,
          updatedBy: isCloudMode ? authenticatedUser?.id : storedLikeItem.updatedBy,
          archivedAt: shouldImportAsCopy ? null : storedLikeItem.archivedAt ?? null,
          archivedBy: shouldImportAsCopy ? null : storedLikeItem.archivedBy ?? null,
          createdAt: importMode === 'append-single' ? importTimestamp : storedLikeItem.createdAt,
          updatedAt: importMode === 'append-single'
            ? importTimestamp
            : typeof storedLikeItem.updatedAt === 'number' ? storedLikeItem.updatedAt : importTimestamp
        };
      }) as StoredSong[];

      const confirmed = await appDialog.confirm({
        title: language === 'zh'
          ? (importMode === 'append-single' ? '加入歌曲至曲庫' : '匯入並取代曲庫')
          : (importMode === 'append-single' ? 'Add song to library' : 'Import and replace library'),
        message: language === 'zh'
          ? importMode === 'append-single'
            ? `要將「${preparedImportedSongs[0].title}」加入目前的 Song Library 嗎？\n\n現有歌曲與歌單都會保留。`
            : `要匯入 ${preparedImportedSongs.length} 首歌並取代目前的 Song Library 嗎？`
          : importMode === 'append-single'
            ? `Add “${preparedImportedSongs[0].title}” to the current Song Library?\n\nExisting songs and setlists will be kept.`
            : `Import ${preparedImportedSongs.length} songs and replace the current Song Library?`,
        confirmLabel: language === 'zh'
          ? (importMode === 'append-single' ? '加入歌曲' : '匯入並取代')
          : (importMode === 'append-single' ? 'Add song' : 'Import and replace'),
        cancelLabel: copy.cancel,
        tone: importMode === 'append-single' ? 'default' : 'danger',
      });
      if (!confirmed) {
        return;
      }
      if (!requestIsStillCurrent()) {
        toast.error(language === 'zh'
          ? '曲庫已切換，因此已取消這次匯入。'
          : 'The active library changed, so this import was cancelled.');
        return;
      }

      const nextSelectedSongId = preparedImportedSongs[0].id;
      const importedWorkspace = applySongLibraryImport({
        currentSongs: songs,
        currentSetlists: setlists,
        importedSongs: preparedImportedSongs,
        mode: importMode,
        updatedAt: importTimestamp
      });
      setSongs(importedWorkspace.songs);
      setSetlists(importedWorkspace.setlists);
      setSelectedSongId(nextSelectedSongId);
      setSelectedSetlistSongId((currentId) => importedWorkspace.setlists.some((setlist) => setlist.songs.some((item) => item.id === currentId))
        ? currentId
        : null);
      if (importMode === 'replace-library') {

      }
      setSelectedLibrarySongIds([]);
      setLibraryActionMode('browse');
      await persistWorkspace(importedWorkspace.songs, importedWorkspace.setlists);
    } catch (error) {
      const reason = error instanceof Error ? error.message.trim() : '';
      toast.error(reason ? `${copy.importInvalidError}\n\n${reason}` : copy.importInvalidError);
    }
  };

  const commitPreviewEditSession = React.useCallback((session: PreviewEditSession | null = previewEditSession) => {
    if (!session?.dirty) {
      setPreviewEditSession(null);
      return;
    }
    if (isSetlistMode && session.previewIdentity === selectedSetlistSong?.id) {
      handleSetlistSongContentChange(session.draftSong);
    } else if (!isSetlistMode && session.previewIdentity === song?.id) {
      handleSongChange(session.draftSong);
    }
    setPreviewEditSession(null);
  }, [handleSetlistSongContentChange, handleSongChange, isSetlistMode, previewEditSession, selectedSetlistSong?.id, song?.id]);

  const commitLivePreviewDraft = useStableEvent((draft: PreviewEditSession) => commitPreviewEditSession(draft));
  const waitForWorkspaceStateCommit = () => new Promise<void>((resolve) => {
    window.requestAnimationFrame(() => resolve());
  });

  const flushTeamSongDraftsBeforeMutation = async (ensureCurrent?: () => void, preparingSourceSync = false) => {
    const pendingPreviewSession = previewEditSessionRef.current;
    if (pendingPreviewSession?.dirty) {
      commitPreviewEditSession(pendingPreviewSession);
      await waitForWorkspaceStateCommit();
    }

    ensureCurrent?.();
    const nextSongs = songsRef.current;
    const nextSetlists = setlistsRef.current;
    await persistWorkspace(nextSongs, nextSetlists, projects, { preparingSourceSync });
    ensureCurrent?.();
    return { songs: nextSongs, setlists: nextSetlists };
  };

  const localSourceSyncWorkspace = (): WorkspaceSnapshot => ({
    songs: songsRef.current, setlists: setlistsRef.current, projects: historyLive.current.projects,
    joinedSetlists: [], joinedProjects: [], lastSavedAt
  });
  const acceptLocalSourceSyncWorkspace = (next: WorkspaceSnapshot) => {
    setSongs(next.songs); setSavedSongs(cloneSong(next.songs));
    setSetlists(next.setlists); setSavedSetlists(cloneSong(next.setlists));
    setProjects(next.projects); setSavedProjects(cloneSong(next.projects));
    setLastSavedAt(next.lastSavedAt); setSyncStatus('saved');
    setPreviewEditSession(null);
  };

  const refreshActiveTeamSongs = async (force = false) => {
    const repository = cloudRepositoryRef.current;
    if (!repository || !isTeamWorkspace || !activeLibraryId) return;
    if (teamLibraryReloadIsUnsafeRef.current && !force) {
      setTeamLibraryUpdatePending(true);
      return;
    }

    const requestGeneration = ++teamLibraryRefreshGenerationRef.current;
    try {
      setIsRefreshingTeamLibrary(true);
      const nextSongs = await repository.loadLibrarySongs(activeLibraryId);
      if (requestGeneration !== teamLibraryRefreshGenerationRef.current) return;
      if (activeLibraryIdRef.current !== activeLibraryId) return;
      if (teamLibraryReloadIsUnsafeRef.current) {
        setTeamLibraryUpdatePending(true);
        return;
      }
      setSongs(nextSongs);
      setSavedSongs(cloneSong(nextSongs));
      setSelectedSongId((currentId) => nextSongs.some((item) => item.id === currentId && !item.archivedAt)
        ? currentId
        : nextSongs.find((item) => !item.archivedAt)?.id ?? null);

      setSelectedLibrarySongIds([]);
      setLibraryActionMode('browse');
      setTeamLibraryUpdatePending(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : copy.cloudSyncFailed);
    } finally {
      if (requestGeneration === teamLibraryRefreshGenerationRef.current) {
        setIsRefreshingTeamLibrary(false);
      }
    }
  };

  const handleApplyPendingTeamLibraryUpdate = async () => {
    try {
      await flushTeamSongDraftsBeforeMutation();
      await refreshActiveTeamSongs(true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : copy.cloudSyncFailed);
    }
  };

  useEffect(() => {
    if (!teamLibraryUpdatePending || syncStatus !== 'saved' || teamLibraryReloadIsUnsafe || isPreviewEditingActive || isLibraryEditing) return;
    void refreshActiveTeamSongs(false);
    // refreshActiveTeamSongs intentionally reads the latest values through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncStatus, teamLibraryReloadIsUnsafe, teamLibraryUpdatePending, isPreviewEditingActive, isLibraryEditing]);

  const requireTeamSongImportContext = (context = teamSongImportContextRef.current) => {
    if (!navigator.onLine) throw new Error(language === 'zh' ? '連線後才能複製到團隊。' : 'Reconnect before copying to a team.');
    const target = teamImportLibrariesRef.current.find(library => library.id === context?.targetLibraryId);
    if (!context || teamSongImportContextRef.current !== context || libraryTransitionOwnerRef.current
      || activeLibraryIdRef.current !== context.sourceLibraryId || !target || target.kind !== 'team' || !TEAM_EDIT_ROLES.has(target.role)) {
      throw new Error(language === 'zh' ? '工作區或權限已變更，請重新選擇歌曲與團隊。' : 'The workspace or permissions changed. Please choose the songs and team again.');
    }
    return { context, target };
  };

  const handleOpenTeamSongImport = async (initialIds: string[] = []) => {
    if (!navigator.onLine) { toast.info(language === 'zh' ? '連線後才能複製到團隊。' : 'Reconnect before copying to a team.'); return; }
    const repository = cloudRepositoryRef.current;
    const target = isTeamWorkspace ? activeCloudLibrary : personalCopyTeams[0];
    if (!repository || !activeLibraryId || !target || target.kind !== 'team' || !TEAM_EDIT_ROLES.has(target.role) || usingStartupCache) {
      toast.error(language === 'zh' ? '需要團隊歌曲編輯權限才能複製歌曲。' : 'Team song editing permission is required to copy songs.');
      return;
    }
    const context = { sourceLibraryId: activeLibraryId, targetLibraryId: target.id, copyOnly: !isTeamWorkspace, initialIds };
    teamSongImportContextRef.current = context;
    setTeamSongImportContext(context);
    setIsTeamSongImportOpen(true);
    setPersonalImportSongs([]);
    setIsLoadingPersonalImportSongs(true);
    try {
      requireTeamSongImportContext(context);
      const currentWorkspace = await flushTeamSongDraftsBeforeMutation(() => {
        requireTeamSongImportContext(context);
        if (cloudRepositoryRef.current !== repository) throw new Error(copy.authUnavailable);
      });
      requireTeamSongImportContext(context);
      if (context.copyOnly && authenticatedUser && await hasPendingSync({ userId: authenticatedUser.id, libraryId: context.sourceLibraryId })) throw new Error(language === 'zh' ? '請先同步個人歌曲，再複製到團隊。' : 'Sync your personal songs before copying to a team.');
      const personalWorkspace = context.copyOnly ? currentWorkspace : await repository.loadPersonalWorkspace();
      requireTeamSongImportContext(context);
      if (cloudRepositoryRef.current !== repository) return;
      setPersonalImportSongs(personalWorkspace.songs.filter(item => !isLocalOnlySymbolTestSong(item)));
    } catch (error) {
      if (teamSongImportContextRef.current !== context) return;
      teamSongImportContextRef.current = null;
      setIsTeamSongImportOpen(false);
      toast.error(error instanceof Error ? error.message : copy.cloudSyncFailed);
    } finally {
      if (teamSongImportContextRef.current === context) setIsLoadingPersonalImportSongs(false);
    }
  };

  const handleInspectTeamSongImport = async (sourceSongIds: string[]) => {
    const repository = cloudRepositoryRef.current;
    const { context } = requireTeamSongImportContext();
    if (!repository) throw new Error(copy.authUnavailable);
    const result = await repository.inspectTeamSongImport(context.targetLibraryId, sourceSongIds);
    requireTeamSongImportContext(context);
    if (cloudRepositoryRef.current !== repository) throw new Error(copy.authUnavailable);
    return result;
  };

  const handleRunTeamSongImport = async (items: TeamSongImportRequestItem[]): Promise<TeamSongImportResult> => {
    const repository = cloudRepositoryRef.current;
    const { context, target } = requireTeamSongImportContext();
    if (!repository) throw new Error(copy.authUnavailable);
    if (context.copyOnly && items.some(item => item.resolution === 'overwrite')) throw new Error(language === 'zh' ? '複製到團隊不會覆蓋原有歌曲，請重新檢查。' : 'Copying to a team does not overwrite existing songs. Review again.');
    const release = beginCloudMutation();
    try {
      setIsImportingPersonalSongs(true);
      await flushTeamSongDraftsBeforeMutation(() => {
        requireTeamSongImportContext(context);
        if (cloudRepositoryRef.current !== repository) throw new Error(copy.authUnavailable);
      });
      requireTeamSongImportContext(context);
      if (cloudRepositoryRef.current !== repository) throw new Error(copy.authUnavailable);
      if (context.copyOnly && authenticatedUser && await hasPendingSync({ userId: authenticatedUser.id, libraryId: context.sourceLibraryId })) throw new Error(language === 'zh' ? '請先同步個人歌曲，再複製到團隊。' : 'Sync your personal songs before copying to a team.');
      requireTeamSongImportContext(context);
      if (cloudRepositoryRef.current !== repository) throw new Error(copy.authUnavailable);
      const result = await repository.importPersonalSongsToTeam(context.targetLibraryId, items);
      if (cloudRepositoryRef.current === repository && teamSongImportContextRef.current === context && activeLibraryIdRef.current === context.sourceLibraryId) {
        if (!context.copyOnly) await refreshActiveTeamSongs(true);
        toast.success(context.copyOnly
          ? (language === 'zh' ? `已複製 ${result.createdCount + result.duplicateCount} 首到「${target.name}」` : `Copied ${result.createdCount + result.duplicateCount} songs to “${target.name}”`)
          : (language === 'zh' ? `已匯入 ${result.createdCount + result.duplicateCount} 首，覆蓋 ${result.overwrittenCount} 首。歌名保持不變。` : `Imported ${result.createdCount + result.duplicateCount}; overwritten ${result.overwrittenCount}. Titles were preserved.`));
      }
      return result;
    } finally {
      release();
      setIsImportingPersonalSongs(false);
    }
  };

  useEffect(() => {
    const repository = cloudRepositoryRef.current;
    if (usingStartupCache || !repository || !authenticatedUser || !isTeamWorkspace || !activeLibraryId) return;

    let cancelled = false;
    let membershipRefreshInFlight = false;
    const refreshAssignmentAccess = async () => {
      if (isPerformanceModeRef.current) return;
      const requestGeneration = ++assignmentAccessRefreshGenerationRef.current;
      const requestLibraryId = activeLibraryId;
      try {
        const workspace = await repository.loadLibraryWorkspace(requestLibraryId);
        if (cancelled || isPerformanceModeRef.current) return;
        if (requestGeneration !== assignmentAccessRefreshGenerationRef.current) return;
        if (activeLibraryIdRef.current !== requestLibraryId) return;
        const assignmentBySetlistId = new Map(
          workspace.setlists.map((item) => [item.id, item.assignedToCurrentUser === true] as const)
        );
        const revokedSetlistIds = new Set(setlistsRef.current
          .filter(item => item.assignedToCurrentUser === true && assignmentBySetlistId.get(item.id) !== true
            && !isTeamAdministrator(activeLibraryRoleRef.current) && item.createdBy !== authenticatedUser.id)
          .map(item => item.id));
        const applyAssignmentFlags = (items: Setlist[]) => items.map(item => {
          const assignedToCurrentUser = assignmentBySetlistId.get(item.id) ?? false;
          return Boolean(item.assignedToCurrentUser) === assignedToCurrentUser
            ? item : { ...item, assignedToCurrentUser };
        });

        // Preserve the local edit and its saved baseline; refreshing access is
        // not a save or a reason to overwrite a draft with cloud contents.
        if (revokedSetlistIds.size > 0) {
          const draft = previewEditSessionRef.current;
          if (draft && setlistsRef.current.some(list => revokedSetlistIds.has(list.id)
            && list.songs.some(entry => entry.id === draft.previewIdentity))) {
            commitLivePreviewDraft(draft);
          }
        }
        setSetlists(applyAssignmentFlags);
        setSavedSetlists(applyAssignmentFlags);
        if (revokedSetlistIds.size > 0) {
          setMultiSelectedSetlistIds((current) => current.filter((id) => !revokedSetlistIds.has(id)));
          setProjectPicker((current) => current && current.setlistIds.some((id) => revokedSetlistIds.has(id)) ? null : current);

          setIsSetlistActionsMenuOpen(false);
          toast.info(language === 'zh'
            ? '你的歌單編輯指派已被移除。該歌單目前為唯讀，未儲存的修改會保留在本機。'
            : 'This setlist assignment was removed. The setlist is read-only and unsaved edits stay on this device.');
        }
      } catch (error) {
        if (!cancelled
            && requestGeneration === assignmentAccessRefreshGenerationRef.current
            && activeLibraryIdRef.current === requestLibraryId) {
          setAuthUiError(getTeamFeatureErrorMessage(error, language));
        }
      }
    };

    const reconcileActiveMembership = async () => {
      if (membershipRefreshInFlight || libraryTransitionOwnerRef.current || isPerformanceModeRef.current) return;
      membershipRefreshInFlight = true;
      let membershipTransitionStarted = false;
      let membershipTransitionOwner: symbol | null = null;
      try {
        const libraries = await repository.listLibraries();
        if (cancelled || libraryTransitionOwnerRef.current || isPerformanceModeRef.current) return;

        confirmedLibraryIds.current = new Set(libraries.map(item => item.id));
        const currentLibrary = libraries.find((item) => item.id === activeLibraryId) ?? null;
        const roleChanged = currentLibrary?.role !== activeLibraryRoleRef.current;
        if (currentLibrary && !roleChanged) {
          setCloudLibraries(libraries);
          return;
        }

        if (!currentLibrary && revokedLibraryIdsRef.current.has(activeLibraryId)) {
          const revokedSummary = cloudLibraries.find((item) => item.id === activeLibraryId)
            ?? activeCloudLibrary;
          setCloudLibraries(revokedSummary
            ? [{ ...revokedSummary, role: 'viewer' }, ...libraries.filter((item) => item.id !== activeLibraryId)]
            : libraries);
          return;
        }

        // A role change inside the same library does not require a destructive
        // workspace reload. Commit any preview draft into local state, update
        // permissions immediately, and leave the saved baseline untouched.
        if (currentLibrary && roleChanged) {
          membershipTransitionOwner = Symbol('membership-role-change');
          libraryTransitionOwnerRef.current = membershipTransitionOwner;
          membershipTransitionStarted = true;
          setIsSwitchingLibrary(true);
          const hadUnsavedChanges = workspaceIsDirtyRef.current
            || Boolean(previewEditSessionRef.current?.dirty);
          const pendingPreviewSession = previewEditSessionRef.current;
          if (pendingPreviewSession?.dirty) {
            commitLivePreviewDraft(pendingPreviewSession);
            await waitForWorkspaceStateCommit();
          }
          if (cancelled || libraryTransitionOwnerRef.current !== membershipTransitionOwner) return;

          revokedLibraryIdsRef.current.delete(activeLibraryId);
          teamLibraryRefreshGenerationRef.current += 1;
          assignmentAccessRefreshGenerationRef.current += 1;
          setlistShareStatusGenerationRef.current += 1;
          projectShareStatusGenerationRef.current += 1;
          setCloudLibraries(libraries);
          setSelectedSetlistShareStatus(null);
          setIsLoadingSetlistShareStatus(false);
          setSelectedProjectShareStatus(null);
          setIsLoadingProjectShareStatus(false);
          setTeamManagement(null);
          setIsTeamManagementOpen(false);
          setIsTeamSongImportOpen(false);
          setPersonalImportSongs([]);
          setLibraryActionMode('browse');
          setSelectedLibrarySongIds([]);
          setMultiSelectedSetlistIds([]);

          setProjectPicker(null);
          setIsCreateSetlistOpen(false);
          setNewSetlistProjectId('');
          setPreviewEditSession(null);
          toast.info(language === 'zh'
            ? `你的團隊角色已更新為「${getTeamRoleLabel(currentLibrary.role, language)}」。${hadUnsavedChanges ? '未儲存修改仍保留在畫面；若新權限不允許，這些修改不會上傳。' : ''}`
            : `Your team role is now ${getTeamRoleLabel(currentLibrary.role, language)}.${hadUnsavedChanges ? ' Unsaved edits remain on screen; they will not upload if the new role does not allow it.' : ''}`);
          return;
        }

        // If access was removed while local work is still dirty, never replace
        // it silently. Keep a synthetic viewer entry so all writes are disabled
        // while the recovery copy remains visible on this screen.
        if (!currentLibrary && (
          workspaceIsDirtyRef.current
          || previewEditSessionRef.current?.dirty
          || cloudMutationCountRef.current > 0
        )) {
          membershipTransitionOwner = Symbol('membership-removal-recovery');
          libraryTransitionOwnerRef.current = membershipTransitionOwner;
          membershipTransitionStarted = true;
          setIsSwitchingLibrary(true);
          const pendingPreviewSession = previewEditSessionRef.current;
          if (pendingPreviewSession?.dirty) {
            commitLivePreviewDraft(pendingPreviewSession);
            await waitForWorkspaceStateCommit();
          }
          if (cancelled || libraryTransitionOwnerRef.current !== membershipTransitionOwner) return;

          revokedLibraryIdsRef.current.add(activeLibraryId);
          const revokedSummary = cloudLibraries.find((item) => item.id === activeLibraryId)
            ?? activeCloudLibrary;
          setCloudLibraries(revokedSummary
            ? [{ ...revokedSummary, role: 'viewer' }, ...libraries.filter((item) => item.id !== activeLibraryId)]
            : libraries);
          setTeamManagement(null);
          setIsTeamManagementOpen(false);
          setIsTeamSongImportOpen(false);
          setPersonalImportSongs([]);
          setLibraryActionMode('browse');
          setSelectedLibrarySongIds([]);
          setMultiSelectedSetlistIds([]);
          setProjectPicker(null);
          setIsCreateSetlistOpen(false);
          setPreviewEditSession(null);
          setSyncStatus('failed');
          toast.info(language === 'zh'
            ? '你已不是該團隊成員。未儲存修改已保留在目前畫面並改為唯讀；切換曲庫時可明確選擇是否捨棄。'
            : 'Your team access was removed. Unsaved edits remain on this screen in read-only mode; switching libraries will ask before discarding them.');
          return;
        }

        const fallbackLibrary = libraries.find((item) => item.kind === 'personal') ?? libraries[0] ?? null;
        const nextLibrary = currentLibrary ?? fallbackLibrary;
        if (!nextLibrary) {
          teamLibraryRefreshGenerationRef.current += 1;
          assignmentAccessRefreshGenerationRef.current += 1;
          setlistShareStatusGenerationRef.current += 1;
          projectShareStatusGenerationRef.current += 1;
          repository.setActiveLibrary(null);
          activeLibraryIdRef.current = null;
          setCloudLibraries(libraries);
          setActiveLibraryId(null);
          setSelectedSetlistShareStatus(null);
          setIsLoadingSetlistShareStatus(false);
          setSelectedProjectShareStatus(null);
          setIsLoadingProjectShareStatus(false);
          setIsRefreshingTeamLibrary(false);
          return;
        }

        membershipTransitionOwner = Symbol('membership-library-switch');
        libraryTransitionOwnerRef.current = membershipTransitionOwner;
        membershipTransitionStarted = true;
        setIsSwitchingLibrary(true);
        teamLibraryRefreshGenerationRef.current += 1;
        assignmentAccessRefreshGenerationRef.current += 1;
        setlistShareStatusGenerationRef.current += 1;
        projectShareStatusGenerationRef.current += 1;
        setSelectedSetlistShareStatus(null);
        setIsLoadingSetlistShareStatus(false);
        setSelectedProjectShareStatus(null);
        setIsLoadingProjectShareStatus(false);

        if (workspacePersistenceInFlightRef.current) {
          await workspacePersistenceInFlightRef.current;
        }
        const workspace = await repository.loadLibraryWorkspace(nextLibrary.id);
        if (cancelled
            || cloudRepositoryRef.current !== repository
            || libraryTransitionOwnerRef.current !== membershipTransitionOwner) return;

        repository.setActiveLibrary(nextLibrary.id);
        activeLibraryIdRef.current = nextLibrary.id;
        applyWorkspaceSnapshot(workspace, nextLibrary.id);
        setCloudLibraries(libraries);
        setActiveLibraryId(nextLibrary.id);
        setTeamManagement(null);
        setIsTeamManagementOpen(false);
        setIsTeamSongImportOpen(false);
        setPersonalImportSongs([]);
        setLibraryActionMode('browse');
        setSelectedLibrarySongIds([]);
        setMultiSelectedSetlistIds([]);

        setProjectPicker(null);
        setIsCreateSetlistOpen(false);
        setNewSetlistProjectId('');
        setSongTrashOpen(false);
        setPreviewEditSession(null);
        setTeamLibraryUpdatePending(false);
        setIsRefreshingTeamLibrary(false);
        saveActiveLibraryPreference(authenticatedUser.id, nextLibrary.id);
        setSyncStatus('saved');

        if (!currentLibrary) {
          toast.info(language === 'zh'
            ? '你已不是該團隊成員，已切回個人區。'
            : 'Your team access was removed, so ChordMaster switched to your personal workspace.');
        } else if (roleChanged) {
          toast.info(language === 'zh'
            ? `你的團隊角色已更新為「${getTeamRoleLabel(currentLibrary.role, language)}」。`
            : `Your team role is now ${getTeamRoleLabel(currentLibrary.role, language)}.`);
        }
      } catch (error) {
        if (!cancelled) {
          setAuthUiError(getTeamFeatureErrorMessage(error, language));
          setSyncStatus(navigator.onLine ? 'failed' : 'offline');
        }
      } finally {
        if (membershipTransitionStarted
            && libraryTransitionOwnerRef.current === membershipTransitionOwner) {
          libraryTransitionOwnerRef.current = null;
          setIsSwitchingLibrary(false);
        }
        membershipRefreshInFlight = false;
      }
    };

    const unsubscribe = repository.subscribeToLibraryChanges(activeLibraryId, (kind) => {
      if (kind === 'setlists' || kind === 'projects') {
        setLibraryRefreshVersion((version) => version + 1);
        return;
      }
      if (kind === 'songs') {
        setLibrarySongRefreshVersion((version) => version + 1);
        return;
      }
      if (kind === 'assignments') {
        void refreshAssignmentAccess();
        return;
      }
      void reconcileActiveMembership();
    });

    const handleWindowFocus = () => {
      setLibrarySongRefreshVersion((version) => version + 1);
      void refreshAssignmentAccess();
      void reconcileActiveMembership();
    };
    const handleReconnect = () => {
      if (teamSaveScope && teamDraftsAwaitingReview.current.has(teamSaveScope) && !workspaceIsDirtyRef.current) {
        toast.info(language === 'zh'
          ? '離線修改已保留在本機。請確認權限後按「儲存修改」。'
          : 'Offline edits remain on this device. Use Save Changes after verifying access.',
        { id: 'team-offline-draft' });
      }
      handleWindowFocus();
    };
    window.addEventListener('focus', handleWindowFocus);
    window.addEventListener('online', handleReconnect);

    return () => {
      cancelled = true;
      window.removeEventListener('focus', handleWindowFocus);
      window.removeEventListener('online', handleReconnect);
      unsubscribe();
    };
  // The subscription is intentionally recreated only when the active team changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLibraryId, authenticatedUser?.id, isTeamWorkspace, usingStartupCache]);

  const handleDuplicateSong = (songId: string) => {
    if (!canEditTeamSongs) {
      toast.error(language === 'zh' ? '你沒有編輯這個團隊歌曲庫的權限。' : 'You do not have permission to edit this team song library.');
      return;
    }
    const targetSong = songs.find((item) => item.id === songId);
    if (!targetSong) {
      return;
    }

    const duplicatedSong = createStoredSong({
      ...cloneSong(targetSong),
      title: availableSongTitle(songs, `${targetSong.title.trim() || copy.untitledSong} ${duplicateLabel}`)
    });
    recordHistory('複製歌曲','duplicate song',[{resource:'song',id:duplicatedSong.id,before:{...duplicatedSong,archivedAt:Date.now()},after:duplicatedSong}]);

    setSongs((currentSongs) => {
      const targetIndex = currentSongs.findIndex((item) => item.id === songId);
      if (targetIndex === -1) {
        return [duplicatedSong, ...currentSongs];
      }

      const nextSongs = [...currentSongs];
      nextSongs.splice(targetIndex + 1, 0, duplicatedSong);
      return nextSongs;
    });

    setSelectedSongId(duplicatedSong.id);
    setActiveAppView('sheet');
    setIsMobileNavOpen(false);
  };

  const handleCopyTeamSongToPersonal = async (songId: string) => {
    const repository = cloudRepositoryRef.current;
    const targetSong = songs.find((item) => item.id === songId);
    if (!repository || !targetSong || !isTeamWorkspace) {
      return;
    }
    if (!canEditTeamSongs) {
      toast.error(language === 'zh'
        ? '只有團隊擁有者、總管理員或歌曲庫管理員可以轉存團隊歌曲。'
        : 'Only team owners and song library managers can copy team songs to personal.');
      return;
    }

    try {
      setSyncStatus('syncing');
      const copiedSong = await repository.copySongToPersonal(targetSong);
      setSyncStatus('saved');
      toast.success(language === 'zh'
        ? `已轉存到個人區：「${copiedSong.title}」`
        : `Copied to your personal library: "${copiedSong.title}"`, {
        description: language === 'zh'
          ? '這是獨立副本，不會連動團隊版。'
          : 'This is an independent copy and will not sync with the team version.'
      });
    } catch (error) {
      setSyncStatus(navigator.onLine ? 'failed' : 'offline');
      toast.error(error instanceof Error ? error.message : copy.cloudSyncFailed);
    }
  };

  const handleSyncPersonalSongFromTeam = async (songId: string) => {
    const repository = cloudRepositoryRef.current;
    const targetSong = songs.find((item) => item.id === songId);
    if (!repository || !targetSong?.teamSource || isTeamWorkspace) {
      return;
    }

    const sourceName = targetSong.teamSource.libraryName ?? (language === 'zh' ? '團隊來源' : 'team source');
    const confirmed = await appDialog.confirm({
      title: language === 'zh' ? '同步團隊最新版' : 'Sync latest team version',
      message: language === 'zh'
        ? `要把「${targetSong.title || copy.untitledSong}」同步到「${sourceName}」的最新版嗎？\n\n會保留個人副本的歌名與 capo，但譜面內容會更新成團隊版。`
        : `Sync "${targetSong.title || copy.untitledSong}" to the latest version from "${sourceName}"?\n\nThe personal title and capo will be kept, but chart content will be replaced by the team version.`,
      confirmLabel: language === 'zh' ? '同步最新版' : 'Sync latest',
      cancelLabel: copy.cancel,
    });
    if (!confirmed) {
      return;
    }

    try {
      setSyncStatus('syncing');
      const syncedSong = await repository.syncPersonalSongFromTeam(targetSong);
      const nextSongs = songs.map((item) => item.id === syncedSong.id ? syncedSong : item);
      let savedAt = Date.now();
      try {
        savedAt = await persistPersistentWorkspaceSnapshot(nextSongs, setlists, projects);
      } catch {
        toast.info(language === 'zh' ? '雲端已同步，但本機備份寫入失敗。' : 'Synced from the cloud, but the local backup could not be written.', {
          id: 'local-workspace-cache-warning'
        });
      }
      setSongs(nextSongs);
      setSavedSongs(cloneSong(nextSongs));
      setLastSavedAt(savedAt);

      setTeamSourceStatuses((current) => ({
        ...current,
        [syncedSong.id]: {
          latestUpdatedAt: syncedSong.teamSource?.updatedAt,
          isLoading: false
        }
      }));
      setSyncStatus('saved');
      toast.success(language === 'zh' ? '已同步到團隊最新版' : 'Synced to the latest team version');
    } catch (error) {
      setSyncStatus(navigator.onLine ? 'failed' : 'offline');
      toast.error(error instanceof Error ? error.message : copy.cloudSyncFailed);
    }
  };

  const handleSongListTitleChange = (songId: string, title: string) => {
    if (!canEditTeamSongs) {
      return;
    }
    const targetSong = songs.find((item) => item.id === songId);
    if (!targetSong || targetSong.title === title) {
      return;
    }


    replaceSongInLibrary(songId, { ...targetSong, title });
  };

  const handleSongListTitleCommit = (songId: string, title: string) => {
    const formattedTitle = formatInitialCaps(title);
    if (formattedTitle !== title) {
      handleSongListTitleChange(songId, formattedTitle);
    }
  };

  const setSongsInTrash = async (songIds: string[], archived: boolean) => {
    const repository = cloudRepositoryRef.current;
    if (!canEditTeamSongs || historyForwardBusy || (!archived && !inSongTrash)) {
      throw new Error(language === 'zh'
        ? '你沒有管理這個團隊曲庫的權限。'
        : 'You do not have permission to manage this team song library.');
    }

    const targetIds = new Set(songIds);
    const originals = songs.filter(item => targetIds.has(item.id) && Boolean(item.archivedAt) !== archived);
    if (!originals.length) return;
    const now = Date.now();
    const archivedAt = archived ? now : null;
    const changedIds = new Set(originals.map(item => item.id));
    const update = (items: StoredSong[]) => items.map(item =>
      changedIds.has(item.id) ? { ...item, archivedAt, updatedAt: now } : item);
    const entry = createWorkspaceHistoryEntry(
      { zh: archived ? '移到垃圾桶' : '還原歌曲', en: archived ? 'move songs to Trash' : 'restore songs' },
      originals.map(item => ({ resource: 'song', id: item.id, before: item, after: { ...item, archivedAt } }))
    );
    if (!entry) return;
    if (repository && !navigator.onLine) throw new Error(language === 'zh' ? '請連線後再管理垃圾桶。' : 'Go online to manage Trash.');
    const current = () => historyLive.current.scope === historyScope && cloudRepositoryRef.current === repository;
    const release = beginCloudMutation();
    setHistoryForwardBusy(true);
    try {
      if (repository) {
        await persistHistoryBaseline.current(songs, setlists, projects);
        if (!current()) return;
        await repository.applyWorkspaceHistory(entry, 'redo', activeLibraryId ?? undefined);
      } else {
        await persistHistoryBaseline.current(update(songs), setlists, projects);
      }
      if (!current()) return;
      setSongs(update);
      setSavedSongs(update);
      setSelectedLibrarySongIds([]);
      toast.success(language === 'zh'
        ? (archived ? `已將 ${originals.length} 首歌曲移到垃圾桶。` : `已還原 ${originals.length} 首歌曲。`)
        : (archived ? `Moved ${originals.length} songs to Trash.` : `Restored ${originals.length} songs.`));
    } finally {
      release();
      if (current()) setHistoryForwardBusy(false);
    }
  };

  const purgeTrashedSongs = async (ids: string[]) => {
    const repository = cloudRepositoryRef.current;
    const requestScope = historyScope;
    const release = beginCloudMutation();
    setHistoryForwardBusy(true);
    const deleted = new Set<string>();
    const removeSongs = (items: StoredSong[]) => items.filter(item => !deleted.has(item.id));
    const removeEntries = (lists: Setlist[]) => lists.map(list => {
      const entries = list.songs.filter(item => !deleted.has(item.songId));
      return entries.length === list.songs.length ? list : { ...list, songs: reindexSetlistSongs(entries) };
    });
    const current = () => historyLive.current.scope === requestScope && cloudRepositoryRef.current === repository;
    try {
      if (repository) {
        if (!activeLibraryId) throw new Error(copy.cloudSyncFailed);
        await persistHistoryBaseline.current(songs, setlists, projects);
        // Limit both the team RPC batch and the personal REST request URL.
        for (let start = 0; start < ids.length && current(); start += 100) {
          const batch = ids.slice(start, start + 100);
          const removed = isTeamWorkspace ? (await repository.deleteTeamSongs(activeLibraryId, batch)).songIds
            : await repository.deletePersonalTrashedSongs(activeLibraryId, batch);
          for (const id of removed) deleted.add(id);
        }
      } else {
        for (const id of ids) deleted.add(id);
        await persistHistoryBaseline.current(removeSongs(songs), removeEntries(setlists), projects)
          .catch(error => { deleted.clear(); throw error; });
      }
      if (current()) toast.success(language === 'zh' ? `已永久刪除 ${deleted.size} 首歌曲。` : `Permanently deleted ${deleted.size} songs.`);
    } finally {
      try {
        if (current() && deleted.size) {
          setSongs(removeSongs);
          setSavedSongs(removeSongs);
          setSetlists(removeEntries);
          setSavedSetlists(removeEntries);
          setSelectedLibrarySongIds([]);
          await globalHistory.clear();
          toast.dismiss('workspace-history-action');
        }
        if (repository && current()) setLibrarySongRefreshVersion(value => value + 1);
      } finally { release(); if (current()) setHistoryForwardBusy(false); }
    }
  };

  const moveSongsToTrash = async (ids: string[]) => {
    if (!canEditTeamSongs || !ids.length || historyForwardBusy) return;
    const confirmed = await appDialog.confirm({
      title: language === 'zh' ? '移到垃圾桶' : 'Move to Trash',
      message: language === 'zh' ? `將選取的 ${ids.length} 首歌曲移到垃圾桶？之後可在垃圾桶還原。`
        : `Move ${ids.length} selected songs to Trash? You can restore them from Trash.`,
      confirmLabel: language === 'zh' ? '移到垃圾桶' : 'Move to Trash', cancelLabel: copy.cancel
    });
    if (!confirmed || historyLive.current.scope !== historyScope) return;
    try { await setSongsInTrash(ids, true); }
    catch (error) { toast.error(error instanceof Error ? error.message : copy.cloudSyncFailed); }
  };

  const deleteFromSongTrash = async (targets: StoredSong[], empty: boolean) => {
    if (!inSongTrash || historyForwardBusy || !targets.length) return;
    const label = empty ? (language === 'zh' ? '清空垃圾桶' : 'Empty Trash')
      : (language === 'zh' ? '永久刪除' : 'Delete permanently');
    const affected = targets.length === 1 ? `「${targets[0].title || copy.untitledSong}」` : `${targets.length} 首歌曲`;
    const confirmed = await appDialog.confirm({
      title: label, confirmLabel: label, cancelLabel: copy.cancel, tone: 'danger',
      message: language === 'zh'
        ? `永久刪除${affected}？${isTeamWorkspace ? '歌單或分享仍在使用的歌曲無法刪除。' : '這也會移除歌單中的引用。'}刪除後會清除目前工作區的撤銷紀錄。`
        : `Permanently delete ${targets.length} songs? ${isTeamWorkspace ? 'Songs in use by setlists or shares cannot be deleted.' : 'Their setlist entries will also be removed.'} This clears the workspace undo history.`
    });
    const latest = historyLive.current;
    if (!confirmed || latest.scope !== historyScope || latest.songs !== songs || latest.setlists !== setlists || latest.projects !== projects) {
      if (confirmed) toast.info(language === 'zh' ? '曲庫已更新，請重新確認垃圾桶。' : 'The library changed. Please review Trash again.');
      return;
    }
    const ids = targets.map(item => item.id);
    try {
      await purgeTrashedSongs(ids);
    } catch (error) {
      const message = error && typeof error === 'object' && 'message' in error ? String(error.message) : copy.cloudSyncFailed;
      const referenced = /referenced by a setlist|active share link|active shared bundle/.test(message);
      toast.error(referenced && language === 'zh' ? '有歌曲仍用於歌單或分享連結，請先移除引用後再永久刪除。' : message);
    }
  };

  const handleToggleSongBulkSelection = (songId: string) => {
    setSelectedLibrarySongIds((currentIds) =>
      currentIds.includes(songId)
        ? currentIds.filter((id) => id !== songId)
        : [...currentIds, songId]
    );
  };

  const handleToggleSelectAllFilteredSongs = () => {
    const filteredIds = filteredSongs.map((item) => item.id);
    const allSelected = filteredIds.length > 0 && filteredIds.every((id) => selectedLibrarySongIds.includes(id));
    setSelectedLibrarySongIds((currentIds) => {
      const nextIds = new Set(currentIds);
      filteredIds.forEach((id) => {
        if (allSelected) nextIds.delete(id); else nextIds.add(id);
      });
      return Array.from(nextIds);
    });
  };

  const handleActiveUndo = () => {
    if (activePreviewEditSession) {
      if (activePreviewEditSession.past.length === 0) return;
      setPreviewEditSession((current) => current ? undoPreviewDraft(current) : current);
      toast.success(language === 'zh' ? '已撤銷譜面修改' : 'Undid chart edit', { id: historyFeedbackId, placement: 'history' });
    } else {
      void globalHistory.undo();
    }
  };

  const handleActiveRedo = () => {
    if (activePreviewEditSession) {
      if (activePreviewEditSession.future.length === 0) return;
      setPreviewEditSession((current) => current ? redoPreviewDraft(current) : current);
      toast.success(language === 'zh' ? '已重做譜面修改' : 'Redid chart edit', { id: historyFeedbackId, placement: 'history' });
    } else {
      void globalHistory.redo();
    }
  };

  const historyGestureSession=useThreeFingerHistory({ enabled: !drummerSession && isSheetView && !isPerformanceMode && !globalHistory.busy && !historyForwardBusy && !draggingSetlistSongId && !isKeyboardShortcutsOpen
    && !isSwitchingLibrary && !isLoadingCloudWorkspace && (canOpenEditor || globalHistory.canUndo || globalHistory.canRedo),
    onUndo: handleActiveUndo, onRedo: handleActiveRedo });
  useSongHistoryShortcuts({
    enabled: !drummerSession && isSheetView && !historyForwardBusy && !draggingSetlistSongId && (canOpenEditor || globalHistory.canUndo || globalHistory.canRedo) && !isPerformanceMode && !isKeyboardShortcutsOpen
      && !isSwitchingLibrary && !isLoadingCloudWorkspace,
    onUndo: handleActiveUndo,
    onRedo: handleActiveRedo,
    gestureSession:historyGestureSession
  });

  const exportCaptureHostToPdf = async (captureHost: HTMLElement, fileName: string) => {
    const { exportCaptureHostToPdf: exportPdf } = await import('./lib/pdfExport');
    const file = await exportPdf(captureHost, fileName, {
      isCancelled: () => pdfExportCancelRequestedRef.current,
      onProgress: setPdfExportProgress,
    });
    if (file instanceof File) setPdfToShare(file);
    else toast.success(language === 'zh' ? 'PDF 已匯出' : 'PDF exported');
  };

  const handleExportPdf = async () => {
    if (isExportingPdf) {
      return;
    }

    pdfExportCancelRequestedRef.current = false;
    setIsExportingPdf(true);
    setPdfExportProgress(null);
    const captureHost = document.createElement('div');
    let exportRoot: ReturnType<typeof createRoot> | null = null;
    const hadExportingPdfClass = document.body.classList.contains('exporting-pdf');

    try {
      document.body.classList.add('exporting-pdf');
      captureHost.dataset.pdfCaptureRoot = 'true';
      captureHost.setAttribute('aria-hidden', 'true');
      captureHost.style.position = 'fixed';
      captureHost.style.top = '0';
      captureHost.style.left = '-10000px';
      captureHost.style.width = '794px';
      captureHost.style.padding = '0';
      captureHost.style.margin = '0';
      captureHost.style.background = '#ffffff';
      captureHost.style.overflow = 'visible';
      captureHost.style.pointerEvents = 'none';
      captureHost.style.zIndex = '-1';
      document.body.appendChild(captureHost);

      if (isSetlistMode) {
        if (!effectiveSelectedSetlist || setlistSongsWithSource.length === 0) {
          toast.error(copy.setlistExportEmptyError);
          return;
        }

        exportRoot = createRoot(captureHost);
        flushSync(() => {
          exportRoot?.render(
            <div data-print-preview style={{ width: '794px', minWidth: '794px', maxWidth: '794px' }}>
              {isLyricsMode ? <LyricsBook title={effectiveSelectedSetlist.name} entries={setlistLyricsEntries} language={language} settings={lyricsBookSettings} exportMode /> : setlistSongsWithSource.map(({ item, sourceSong }, songIndex) => {
                const baseDerivedSong = applySetlistSongOverrides(
                  item.songData ?? sourceSong,
                  effectiveSelectedSetlist,
                  item,
                  setlistCapoResolutionOptions,
                  sourceSong
                );
                const derivedSong = {
                  ...baseDerivedSong,
                  ...(isJoinedSetlist && joinedSetlistBarNumberMode
                    ? { barNumberMode: joinedSetlistBarNumberMode }
                    : {}),
                };
                return (
                  <div
                    key={item.id}
                    data-export-song-container
                    data-export-song-index={songIndex + 1}
                    data-export-total-songs={setlistSongsWithSource.length}
                    data-export-song-title={derivedSong.title}
                  >
                    {isLyricsMode ? <LyricsSheet song={derivedSong} setlistSongNumber={songIndex + 1} language={language} exportMode /> : <ChordSheet
                      song={derivedSong}
                      setlistSongNumber={songIndex + 1}
                      lastEditedAt={savedChartEditedAt(item.songId, effectiveSelectedSetlist.id, item.id)}
                      language={language}
                      currentKey={derivedSong.currentKey}
                    />}
                  </div>
                );
              })}
            </div>
          );
        });
        await exportCaptureHostToPdf(captureHost, buildSetlistPdfFileName(effectiveSelectedSetlist));
      } else if (isLyricsMode && song) {
        exportRoot = createRoot(captureHost);
        flushSync(() => {
          exportRoot?.render(
            <div data-print-preview data-export-song-container data-export-song-index={1}
              data-export-total-songs={1} data-export-song-title={song.title}>
              <LyricsSheet song={song} language={language} exportMode />
            </div>
          );
        });
        await exportCaptureHostToPdf(captureHost, buildPdfFileName(song));
      } else {
        if (!song || !sheetRef.current) {
          return;
        }

        const previewClone = sheetRef.current.cloneNode(true) as HTMLDivElement;
        previewClone.style.transform = 'none';
        previewClone.style.transformOrigin = 'top center';
        previewClone.style.position = 'relative';
        previewClone.style.left = '0';
        previewClone.style.top = '0';
        previewClone.style.width = '794px';
        previewClone.style.minWidth = '794px';
        previewClone.style.maxWidth = '794px';
        previewClone.style.margin = '0';

        previewClone.querySelectorAll('[data-preview-edit-ui], [data-preview-slot-hit], [data-preview-input-caret], [data-preview-only-control]').forEach((node) => node.remove());

        previewClone.querySelectorAll('[data-timing-print-source]').forEach(node => node.classList.remove('hidden'));
        previewClone.querySelectorAll<HTMLElement>('[data-print-page]').forEach((node) => {
          node.style.boxShadow = 'none';
          node.style.borderColor = 'transparent';
          node.style.outline = 'none';
          node.style.background = '#ffffff';
        });
        previewClone.querySelectorAll<HTMLElement>('[data-preview-section-id]').forEach((node) => {
          node.style.backgroundColor = 'rgba(255, 255, 255, 0)';
          node.style.boxShadow = 'none';
        });
        previewClone.querySelectorAll<HTMLElement>('.sheet-bar').forEach((node) => {
          node.style.backgroundColor = '';
          node.style.boxShadow = 'none';
        });

        const exportSongWrapper = document.createElement('div');
        exportSongWrapper.dataset.exportSongContainer = 'true';
        exportSongWrapper.dataset.exportSongIndex = '1';
        exportSongWrapper.dataset.exportTotalSongs = '1';
        exportSongWrapper.dataset.exportSongTitle = song.title;
        exportSongWrapper.appendChild(previewClone);

        captureHost.appendChild(exportSongWrapper);
        await exportCaptureHostToPdf(captureHost, buildPdfFileName(song));
      }
    } catch (error) {
      if (error instanceof PdfExportCancelledError) {
        return;
      }

      console.error('PDF export failed:', error);
      const errorMessage = error instanceof Error ? error.message : 'Please try again.';
      toast.error(`${copy.pdfExportError} ${errorMessage}`);
    } finally {
      exportRoot?.unmount();
      captureHost.remove();
      if (!hadExportingPdfClass) {
        document.body.classList.remove('exporting-pdf');
      }
      pdfExportCancelRequestedRef.current = false;
      setPdfExportProgress(null);
      setIsExportingPdf(false);
    }
  };

  // Apply the page translation directly to the DOM, bypassing React re-renders for smoothness.
  // Uses DOM-measured offsetTop values so inter-page gaps are handled correctly.
  const applyPerformanceTranslation = (index: number, scale: number, total = performanceTotalPages) => {
    if (!performanceTranslatorRef.current) return;
    const start = getPerformanceSpreadStart(index, total, performanceColumns);
    const offset = performancePageOffsetsRef.current[start]
      ?? Math.floor(start / performanceColumns) * (PREVIEW_PAGE_HEIGHT + PERFORMANCE_PAGE_GAP);
    performanceTranslatorRef.current.style.transform =
      `scale(${scale}) translateY(-${offset}px)`;
    const spread = performanceTranslatorRef.current.parentElement;
    if (spread) {
      spread.dataset.performancePage = String(start + 1);
      spread.dataset.performancePages = String(total);
    }
  };

  // An unrelated workspace commit may have started before the latest pedal/tap.
  // Reapply the live page before paint so that commit cannot restore an old page.
  useLayoutEffect(() => {
    if (isPerformanceMode && !isLyricsMode && !isSetlistMode) applyPerformanceTranslation(performancePageIndexRef.current, performanceScale);
  });

  const focusPerformanceKeyboardCapture = usePerformanceKeyboardFocus(
    isPerformanceMode && !isHandwriting, performanceKeyboardCaptureRef, performanceOverlayRef,
    performanceFullscreen.canRequestFullscreen
  );

  const handleEnterPerformanceMode = () => {
    if (previewEditSession?.dirty) {
      pendingPreviewTransitionRef.current = () => {
        setPreviewEditSession(null);
        performanceFullscreen.requestFullscreen();
        performancePageIndexRef.current = 0;
        setIsPerformanceMode(true);
      };
      setIsPreviewEditExitPromptOpen(true);
      return;
    }
    if (previewEditSession) setPreviewEditSession(null);
    performanceFullscreen.requestFullscreen();
    performancePageIndexRef.current = 0;
    setIsPerformanceMode(true);
  };

  const handleExitPerformanceMode = () => {
    syncPerformanceSelection();
    setIsPerformanceMode(false);
    performanceFullscreen.exitFullscreen(true);
  };

  const handlePerformanceNextPage = () => {
    revealPerformanceChrome();
    if (isLyricsMode) { performanceLyricsRef.current?.next(); return; }
    if (isSetlistMode) { performanceSetlistRef.current?.next(); return; }
    const current = getPerformanceSpreadStart(performancePageIndexRef.current, performanceTotalPages, performanceColumns);
    if (current + performanceColumns < performanceTotalPages) {
      const next = current + performanceColumns;
      performancePageIndexRef.current = next;
      applyPerformanceTranslation(next, performanceScale);
      return;
    }
  };

  const handlePerformancePrevPage = () => {
    revealPerformanceChrome();
    if (isLyricsMode) { performanceLyricsRef.current?.previous(); return; }
    if (isSetlistMode) { performanceSetlistRef.current?.previous(); return; }
    const current = getPerformanceSpreadStart(performancePageIndexRef.current, performanceTotalPages, performanceColumns);
    if (current > 0) {
      const prev = Math.max(0, current - performanceColumns);
      performancePageIndexRef.current = prev;
      applyPerformanceTranslation(prev, performanceScale);
      return;
    }
  };

  const cancelPerformanceSwipe = usePerformanceSwipe({
    enabled: isPerformanceMode && !isHandwriting,
    scope: `${isSetlistMode ? selectedSetlistSongId : song.id}:${isLyricsMode}:${isLyricsContinuous}:${performanceColumns}:${performanceScale}:${performanceTotalPages}`,
    overlay: performanceOverlayRef,
    onNext: handlePerformanceNextPage,
    onPrevious: handlePerformancePrevPage,
    onInteract: revealPerformanceChrome,
    onLearned: dismissPerformanceNavigationHint,
  });

  useEffect(() => {
    if (songs.length > 0 && song.id !== selectedSongId) {
      setSelectedSongId(song.id);
    }
  }, [selectedSongId, song]);

  useEffect(() => {
    if (!isExportingPdf) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }

      event.preventDefault();
      pdfExportCancelRequestedRef.current = true;
      setPdfExportProgress((current) => current ? { ...current, cancelRequested: true } : current);
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isExportingPdf]);

  // Measure the space actually available after browser chrome and safe areas.
  // ResizeObserver also catches fullscreen entry and mobile address-bar changes.
  useLayoutEffect(() => {
    if (!isPerformanceMode || !performanceOverlayRef.current) return;
    const overlay = performanceOverlayRef.current;
    const measure = () => {
      const style = window.getComputedStyle(overlay);
      const width = overlay.clientWidth - parseFloat(style.paddingLeft || '0') - parseFloat(style.paddingRight || '0');
      const height = overlay.clientHeight - parseFloat(style.paddingTop || '0') - parseFloat(style.paddingBottom || '0');
      setPerformanceViewport(current => current.width === width && current.height === height ? current : { width, height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(overlay);
    return () => observer.disconnect();
  }, [isPerformanceMode]);

  // Each row is one spread. Keep the same page visible when resizing/rotating,
  // and land on the final spread when returning to the previous song.
  useLayoutEffect(() => {
    if (!isPerformanceMode || isLyricsMode || isSetlistMode) return;
    let rAF = 0;
    const syncPages = () => {
      const container = performanceSheetRef.current;
      const pageEls: HTMLElement[] = container
        ? Array.from(container.querySelectorAll('[data-print-page]'))
        : [];
      const total = Math.max(1, pageEls.length);
      setPerformanceTotalPages(total);
      // Store the layout offsetTop of each page (relative to the clip container, pre-transform).
      // This accounts for any inter-page gap in the ChordSheet flex wrapper.
      performancePageOffsetsRef.current = pageEls.map((el) => el.offsetTop);
      const clampedIndex = getPerformanceSpreadStart(performancePageIndexRef.current, total, performanceColumns);
      performancePageIndexRef.current = clampedIndex;
      applyPerformanceTranslation(clampedIndex, performanceScale, total);
    };
    syncPages();
    const scheduleSync = () => {
      window.cancelAnimationFrame(rAF);
      rAF = window.requestAnimationFrame(syncPages);
    };
    const observer = new ResizeObserver(scheduleSync);
    if (performanceSheetRef.current) observer.observe(performanceSheetRef.current);
    const mutations = new MutationObserver(records => {
      if (records.some(record => !(record.target as Element).closest?.('[data-personal-notes-layer]'))) scheduleSync();
    });
    if (performanceSheetRef.current) mutations.observe(performanceSheetRef.current, { childList: true, subtree: true });
    return () => { observer.disconnect(); mutations.disconnect(); window.cancelAnimationFrame(rAF); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPerformanceMode, selectedSetlistSongId, selectedSongId, isLyricsMode, isLyricsContinuous, isSetlistMode, performanceColumns, performanceScale]);

  // Keep refs to latest handlers so the keyboard effect never has stale closures.
  const handlePerformanceNextPageRef = useRef(handlePerformanceNextPage);
  const handlePerformancePrevPageRef = useRef(handlePerformancePrevPage);
  handlePerformanceNextPageRef.current = () => { cancelPerformanceSwipe(); handlePerformanceNextPage(); };
  handlePerformancePrevPageRef.current = () => { cancelPerformanceSwipe(); handlePerformancePrevPage(); };

  // Keyboard navigation in performance mode
  useEffect(() => {
    if (!isPerformanceMode) return;
    const handler = (e: KeyboardEvent) => {
      if (e.defaultPrevented || document.querySelector('dialog[open]')) return;
      const direction = getPerformancePageDirection(e);
      if (e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) {
        if (direction) e.preventDefault();
        return;
      }
      if (direction && !performanceKeyGateRef.current.accept(e)) { e.preventDefault(); return; }

      if (direction === 'next') {
        e.preventDefault();
        handlePerformanceNextPageRef.current();
      } else if (direction === 'prev') {
        e.preventDefault();
        handlePerformancePrevPageRef.current();
      } else if (e.key === 'Escape' && e.type === 'keydown') {
        e.preventDefault();
        handleExitPerformanceMode();
      }
    };
    const resetKeys = () => performanceKeyGateRef.current.reset();
    resetKeys();
    window.addEventListener('blur', resetKeys);
    window.addEventListener('keydown', handler);
    window.addEventListener('keyup', handler);
    return () => {
      resetKeys();
      window.removeEventListener('blur', resetKeys);
      window.removeEventListener('keydown', handler);
      window.removeEventListener('keyup', handler);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPerformanceMode]);

  // Prevent background scroll on iOS when performance mode is active
  useEffect(() => {
    if (!isPerformanceMode) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [isPerformanceMode]);

  useEffect(() => {
    if (usingStartupCache && !hasVerifiedAuth) return;
    if (!authenticatedUser) {
      cloudRepositoryRef.current = null;
      setCloudLibraries([]);
      setActiveLibraryId(null);
      setTeamManagement(null);
      setIsTeamManagementOpen(false);
      setIsWorkspacePanelOpen(false);
      setIsCreateTeamOpen(false);
      setNewTeamName('');
      setTeamFeatureError(null);
      setIsLoadingCloudWorkspace(false);
      setWorkspaceBootstrap(null);
      setIsImportPromptOpen(false);
      setSyncStatus('saved');
      return;
    }

    cloudRepositoryRef.current = createCloudRepository({
      userId: authenticatedUser.id,
      email: authenticatedUser.email,
      name: authenticatedUser.name,
      picture: authenticatedUser.picture
    });
  }, [authenticatedUser, hasVerifiedAuth]);

  useEffect(() => {
    if (!hasVerifiedAuth || !authenticatedUser || !cloudRepositoryRef.current) {
      return;
    }

    let isCancelled = false;
    setBootstrapRetryable(false);
    const openedFromCache = usingStartupCache;
    let cacheCanRemainVisible = openedFromCache;
    const request = <T,>(operation: Promise<T>) => readWorkspaceWithTimeout(operation, language);

    const loadCloudWorkspace = async () => {
      // Keep the local personal snapshot covered until this account's complete
      // workspace and navigation are restored. Token refreshes do not restart it.
      const isStartup = workspaceBootstrap?.userId !== authenticatedUser.id || !workspaceBootstrap.ready;
      if (isStartup) setWorkspaceBootstrap(current => ({ userId: authenticatedUser.id,
        libraryName: current?.userId === authenticatedUser.id ? current.libraryName : null, ready: false, error: null }));
      try {
        if (!openedFromCache) setIsLoadingCloudWorkspace(true);
        else { setCacheConnecting(true); setCacheConnectionError(null); }
        if (navigator.onLine === false) throw new Error(language === 'zh' ? '目前離線' : 'Offline');
        const repository = cloudRepositoryRef.current!;
        const storedSelectedSetlistId = getStoredSelectedSetlistId();
        const storedSelectedSetlistSongId = getStoredSelectedSetlistSongId();
        const selectedLibrary = manualLibrary.current?.userId === authenticatedUser.id ? manualLibrary.current.id : null;
        const params = new URLSearchParams(window.location.search);
        const importedSongId = selectedLibrary ? null : getImportedSongId(params);
        const requestedTeamId = selectedLibrary ? null : params.get('team');
        const rememberedLibraryId = selectedLibrary ?? loadActiveLibraryPreference(authenticatedUser.id);
        const prefetched = prefetchedWorkspace.current?.user.id === authenticatedUser.id ? prefetchedWorkspace.current : null;
        prefetchedWorkspace.current = null;
        let libraries: CloudLibrarySummary[] = [];
        let libraryListError: string | null = null;
        try {
          libraries = prefetched?.libraries ?? await request(repository.listLibraries());
          if (isCancelled) return;
          confirmedLibraryIds.current = new Set(libraries.map(item => item.id));
        } catch (error) {
          // A temporary failure must not replace a remembered team's selection
          // with personal content. Let startup offer a retry instead.
          if (!importedSongId && (rememberedLibraryId || requestedTeamId)) throw error;
          libraryListError = getTeamFeatureErrorMessage(error, language);
          const personalLibraryId = await request(repository.getPersonalLibraryId());
          libraries = [{
            id: personalLibraryId,
            name: language === 'zh' ? '個人區' : 'Personal',
            kind: 'personal',
            ownerUserId: authenticatedUser.id,
            role: 'owner',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          }];
        }
        const requestedTeam = requestedTeamId
          ? libraries.find((library) => library.id === requestedTeamId && library.kind === 'team') ?? null
          : null;
        let targetLibrary = importedSongId ? libraries.find(library => library.kind === 'personal') : resolveInitialLibrary(libraries, {
          requestedTeamId,
          rememberedLibraryId: selectedLibrary ?? (navigationLinkSetlistId || navigationLinkProjectId ? null : rememberedLibraryId)
        });

        let destinationTarget: SharedResourceTarget | null = null;
        let route: SharedResourceTarget | null = null;
        if (!importedSongId) {
          const rememberedLocation = targetLibrary
            ? loadNavigationLocation(getNavigationStorageKey(authenticatedUser.id, targetLibrary.id)) : null;
          const explicit = params.get('setlist') || params.get('project');
          route = explicit
            ? { kind: params.get('setlist') ? 'setlist' as const : 'project' as const, id: explicit }
            : rememberedResource(rememberedLocation);
          if (route) {
            const resolved = await request(findAdminResourceTeam(repository, libraries, route));
            if (isCancelled) return;
            if (resolved) {
              libraries = resolved.libraries;
              confirmedLibraryIds.current = new Set(libraries.map(library => library.id));
              targetLibrary = resolved.team;
              destinationTarget = route;
            }
          }
        }
        if (isCancelled) return;
        if (importedSongId && !targetLibrary) {
          throw new Error(language === 'zh' ? '找不到個人歌曲庫。' : 'Your personal library could not be found.');
        }
        if (openedFromCache && targetLibrary?.id !== startupCache?.library.id) {
          // A server-confirmed membership/account change must not keep exposing
          // a cached team while its authorized replacement is being loaded.
          cacheCanRemainVisible = false;
          clearCloudStartupPointer();
          setIsLoadingCloudWorkspace(true);
          setWorkspaceBootstrap({ userId: authenticatedUser.id, libraryName: targetLibrary?.name ?? null, ready: false, error: null });
        }
        if (isStartup) setWorkspaceBootstrap({ userId: authenticatedUser.id, libraryName: targetLibrary?.name ?? null, ready: false, error: null });
        if (targetLibrary) {
          repository.setActiveLibrary(targetLibrary.id);
        }
        let cloudWorkspace = prefetched && targetLibrary?.id === prefetched.library.id
          ? prefetched.workspace
          : await request(targetLibrary ? repository.loadLibraryWorkspace(targetLibrary.id) : repository.loadWorkspace());
        if (isCancelled) {
          return;
        }

        if (route && !destinationTarget && targetLibrary) {
          const personal = await request(findDelegatedWorkspace(repository, libraries, targetLibrary, cloudWorkspace, route));
          if (isCancelled) return;
          if (personal) {
            cloudWorkspace = await request(repository.loadLibraryWorkspace(personal.id));
            if (isCancelled) return;
            targetLibrary = personal;
            repository.setActiveLibrary(personal.id);
            destinationTarget = route;
          }
        }
        if (isCancelled) return;
        if (destinationTarget && targetLibrary) {
          const location = resourceLocation(destinationTarget, cloudWorkspace, targetLibrary.kind === 'personal');
          if (!location) throw new Error(language === 'zh' ? '這份內容已不在可存取的工作區。' : 'This item is no longer available in the destination workspace.');
          resourceDestination.current = { userId: authenticatedUser.id, libraryId: targetLibrary.id, location };
        }

        const hasLocalData = initialLibrary.songs.length > 0 || initialSetlists.setlists.length > 0;
        const migrationCompleted = hasCompletedMigration(authenticatedUser.id);
        const loadingTeamWorkspace = targetLibrary?.kind === 'team';
        const shouldUseCloudWorkspace = Boolean(importedSongId) || openedFromCache || loadingTeamWorkspace || cloudWorkspace.songs.length > 0 || cloudWorkspace.setlists.length > 0 || cloudWorkspace.joinedSetlists.length > 0 || (cloudWorkspace.joinedProjects ?? []).length > 0 || migrationCompleted || !hasLocalData;
        let openedSharedSetlistFromLink = false;
        setCloudLibraries(libraries);
        setTeamFeatureError(libraryListError);
        setAuthUiError(null);
        setActiveLibraryId(targetLibrary?.id ?? null);
        if (targetLibrary && !libraryListError) {
          saveActiveLibraryPreference(authenticatedUser.id, targetLibrary.id);
        }
        setWorkspaceOwnerId(authenticatedUser.id);

        if (shouldUseCloudWorkspace) {
          const remoteUserSongs = cloudWorkspace.songs.filter((item) => !isLocalOnlySymbolTestSong(item));
          const fallbackLocalSongs = initialLibrary.songs.filter((item) => !isLocalOnlySymbolTestSong(item));
          const baseSongs = importedSongId || remoteUserSongs.length > 0 || loadingTeamWorkspace || openedFromCache
            ? remoteUserSongs
            : fallbackLocalSongs;
          const nextSongs = baseSongs;
          const nextSetlists = cloudWorkspace.setlists;
          const nextJoinedSetlists = cloudWorkspace.joinedSetlists;
          const requestedSetlistId = params.get('setlist');
          const nextProjects = cloudWorkspace.projects;
          const nextJoinedProjects = cloudWorkspace.joinedProjects ?? [];
          const requestedSetlistCandidate = requestedSetlistId
            ? pickAvailableSetlist(nextSetlists, nextJoinedSetlists, nextJoinedProjects, [requestedSetlistId])
            : null;
          const requestedSetlist = requestedSetlistCandidate?.id === requestedSetlistId
            ? requestedSetlistCandidate
            : null;
          const nextSelectedSetlist = requestedSetlist ?? pickAvailableSetlist(
            nextSetlists,
            nextJoinedSetlists,
            nextJoinedProjects,
            [cacheCanRemainVisible ? startupSelectionRef.current.setlistId : storedSelectedSetlistId]
          );
          setSongs(nextSongs);
          setSavedSongs(cloneSong(nextSongs));
          setSetlists(nextSetlists);
          setSavedSetlists(cloneSong(nextSetlists));
          setProjects(nextProjects);
          setSavedProjects(cloneSong(nextProjects));
          setJoinedSetlists(nextJoinedSetlists);
          setJoinedProjects(nextJoinedProjects);
          setLastSavedAt(cloudWorkspace.lastSavedAt);
          // The cloud repository is ready now, so populate the notification
          // inbox + share contacts (the auth-keyed effect may have run before
          // the repository ref was assigned).
          void refreshNotificationsAndContacts();
          const storedSelectedSongId = getStoredSelectedSongId(targetLibrary?.id ?? null);
          const requestedSongId = params.get('song');
          setSelectedSongId((currentId) => pickAvailableSongId(nextSongs, [
            requestedSongId,
            ...(cacheCanRemainVisible ? [startupSelectionRef.current.songId] : []),
            storedSelectedSongId,
            currentId
          ]));
          if (targetLibrary?.kind === 'personal') {
            try {
              await persistPersistentWorkspaceSnapshot(nextSongs, nextSetlists, nextProjects);
            } catch {
              toast.info(language === 'zh' ? '雲端資料已載入，但本機備份寫入失敗。' : 'Cloud data loaded, but the local backup could not be written.', {
                id: 'local-workspace-cache-warning'
              });
            }
          }
          if (isCancelled) return;
          setSelectedSetlistId(nextSelectedSetlist?.id ?? null);
          setSetlistProjectFilter((currentFilter) => validateSetlistProjectFilter(
            currentFilter,
            nextProjects,
            nextJoinedProjects
          ));
          if (requestedSetlist) {
            openedSharedSetlistFromLink = true;
            setWorkspaceMode('setlists');
            setSetlistPanelView('detail');
            setSelectedSetlistSongId(requestedSetlist.songs[0]?.id ?? null);
            window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`);
          } else {
            setSelectedSetlistSongId(pickAvailableSetlistSongId(nextSelectedSetlist, [cacheCanRemainVisible ? startupSelectionRef.current.entryId : storedSelectedSetlistSongId]));
            if (requestedTeam) {
              setWorkspaceMode(nextSelectedSetlist ? 'setlists' : 'songs');
              window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`);
            } else if (nextSetlists.length === 0 && nextSelectedSetlist) {
              setWorkspaceMode('setlists');
            }
          }
        }

        if (!openedFromCache && !loadingTeamWorkspace && hasLocalData && !migrationCompleted && !openedSharedSetlistFromLink && !navigationLinkProjectId && !importedSongId) {
          setIsImportPromptOpen(true);
        } else {
          setIsImportPromptOpen(false);
        }

        setSyncStatus('saved');
        setCacheValidated(true);
        setWorkspaceBootstrap({ userId: authenticatedUser.id, libraryName: targetLibrary?.name ?? null, ready: true, error: null });
      } catch (error) {
        if (!isCancelled) {
          const message = getTeamFeatureErrorMessage(error, language);
          setBootstrapRetryable(navigator.onLine === false || isTemporaryWorkspaceFailure(error));
          if (cacheCanRemainVisible && isWorkspaceAccessDenied(error)) {
            cacheCanRemainVisible = false;
            clearCloudStartupPointer();
            if (startupCache) revokedLibraryIdsRef.current.add(startupCache.library.id);
          }
          if (cacheCanRemainVisible) {
            setCacheConnectionError(message);
            setSyncStatus(navigator.onLine ? 'failed' : 'offline');
            return;
          }
          if (isStartup || openedFromCache) setWorkspaceBootstrap(current => ({
            userId: authenticatedUser.id, libraryName: current?.libraryName ?? null, ready: false, error: message
          }));
          setAuthUiError(message);
          setTeamFeatureError(message);
          setSyncStatus(navigator.onLine ? 'failed' : 'offline');
        }
      } finally {
        if (!isCancelled) {
          setIsLoadingCloudWorkspace(false);
          setCacheConnecting(false);
        }
      }
    };

    void loadCloudWorkspace();

    return () => {
      isCancelled = true;
    };
  // Cache validation does not restart this fetch after its successful result.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authenticatedUser, hasVerifiedAuth, language, workspaceBootstrapAttempt]);

  useEffect(() => {
    if (!hasVerifiedAuth || !(bootstrapRetryable || (usingStartupCache && cacheConnectionError))) return;
    const retry = () => {
      if (navigator.onLine && document.visibilityState !== 'hidden') setWorkspaceBootstrapAttempt(attempt => attempt + 1);
    };
    window.addEventListener('online', retry);
    window.addEventListener('focus', retry);
    document.addEventListener('visibilitychange', retry);
    const timer = bootstrapRetryable ? window.setTimeout(retry, 15_000) : undefined;
    return () => {
      window.removeEventListener('online', retry);
      window.removeEventListener('focus', retry);
      document.removeEventListener('visibilitychange', retry);
      window.clearTimeout(timer);
    };
  }, [usingStartupCache, hasVerifiedAuth, bootstrapRetryable, cacheConnectionError]);


  useEffect(() => {
    if (usingStartupCache || !hasVerifiedAuth || !authenticatedUser || !activeCloudLibrary || workspaceIsDirty
      || revokedLibraryIdsRef.current.has(activeCloudLibrary.id) || workspaceOwnerId !== authenticatedUser.id || isLoadingCloudWorkspace || isSwitchingLibrary || isImportPromptOpen) return;
    const snapshot = { user: authenticatedUser, library: activeCloudLibrary, libraries: cloudLibraries,
      workspace: { songs, setlists, projects, joinedSetlists, joinedProjects, lastSavedAt } };
    rememberViewedLibrary({ ...snapshot, version: 1, cachedAt: Date.now() });
    const timer = setTimeout(() => {
      if (revokedLibraryIdsRef.current.has(snapshot.library.id)) return;
      void saveCloudWorkspaceCache(snapshot).catch(() => {
        toast.info(language === 'zh' ? '目前可正常使用，但這台裝置的離線快取未能更新。' : 'The workspace is available, but this device could not update its offline cache.', { id: 'cloud-cache-warning' });
      });
    }, 200);
    return () => clearTimeout(timer);
  }, [usingStartupCache, hasVerifiedAuth, authenticatedUser, activeCloudLibrary, cloudLibraries, workspaceIsDirty,
    workspaceOwnerId, isLoadingCloudWorkspace, isSwitchingLibrary, isImportPromptOpen, songs, setlists, projects, joinedSetlists, joinedProjects, lastSavedAt, language, toast]);

  React.useLayoutEffect(() => {
    if (!startupCache || authStatus !== 'unauthenticated' || rawAuthenticatedUser) return;
    // An explicit sign-out or rejected session returns to the personal local
    // workspace; another account must never inherit the cached team's contents.
    clearCloudStartupPointer();
    setCacheAllowed(false);
    setCacheValidated(true);
    setSongs(restoredWorkspace.songs); setSavedSongs(cloneSong(restoredWorkspace.songs));
    setSetlists(restoredWorkspace.setlists); setSavedSetlists(cloneSong(restoredWorkspace.setlists));
    setProjects(restoredWorkspace.projects); setSavedProjects(cloneSong(restoredWorkspace.projects));
    setJoinedSetlists(restoredWorkspace.joinedSetlists); setJoinedProjects(restoredWorkspace.joinedProjects ?? []);
  }, [authStatus, rawAuthenticatedUser, startupCache, restoredWorkspace]);

  const handleLegacyRecovery = async (raw: string) => {
    const repository = cloudRepositoryRef.current;
    if (!repository || !authenticatedUser || !activeLibraryId || personalCloudLibrary?.id !== activeLibraryId) {
      throw new RecoveryBlocked('請切換到自己的個人區再恢復。');
    }
    const check = () => {
      if (!isCurrentSaveWorkspace(repository) || workspaceAccount.current !== authenticatedUser.id
        || libraryTransitionOwnerRef.current || workspaceIsDirtyRef.current || previewEditSessionRef.current?.dirty
        || workspacePersistenceInFlightRef.current || !navigator.onLine) {
        throw new RecoveryBlocked('請確認已連線、個人區同步完成且沒有未儲存的修改，再試一次。');
      }
    };
    check();
    if (cloudMutationCountRef.current) throw new RecoveryBlocked('請等同步完成後再試。');
    const release = beginCloudMutation();
    try {
      const result = await recoverLegacyDraft(raw, { userId: authenticatedUser.id, libraryId: activeLibraryId }, repository, check);
      setLibrarySongRefreshVersion(version => version + 1);
      const count = result.songs.length + result.setlists.length + result.projects.length;
      toast.info(count ? `已恢復 ${count} 個項目，雲端原件已保留。` : '雲端已包含相同或較新的版本，沒有新增項目。');
    } finally { release(); }
  };

  const pendingSyncWorkspaceRef = useRef({ songs, setlists, projects });
  pendingSyncWorkspaceRef.current = { songs, setlists, projects };
  useEffect(() => {
    if (usingStartupCache || !authenticatedUser || !cloudRepositoryRef.current || !activeLibraryId || isTeamWorkspace || isLoadingCloudWorkspace) {
      return;
    }

    let cancelled = false;
    let retryTimer: number | undefined;
    let retryDelay = 15_000;
    const scheduleRetry = () => {
      if (cancelled || retryTimer !== undefined) return;
      retryTimer = window.setTimeout(() => {
        retryTimer = undefined;
        if (document.visibilityState !== 'hidden' && navigator.onLine) flushPending();
      }, retryDelay);
      retryDelay = Math.min(retryDelay * 2, 60_000);
    };
    const performPendingFlush = async () => {
      const scope = { userId: authenticatedUser.id, libraryId: activeLibraryId };
      let raw: string | null;
      let pending: ReturnType<typeof parsePendingSync>;
      try {
        raw = await readPendingSyncRaw(scope);
        if (cancelled || raw === null || !navigator.onLine) return;
        if (cloudMutationCountRef.current > 0) { scheduleRetry(); return; }
        pending = parsePendingSync(raw, scope);
      } catch {
        if (!cancelled) {
          setSyncStatus('failed');
          toast.error(language === 'zh' ? '無法讀取待同步的草稿。請保留網站資料並重試。' :
            'Unable to read pending edits. Keep site data and try again.', { id: 'pending-read-error' });
        }
        return;
      }

      const initialWorkspace = pendingSyncWorkspaceRef.current;
      const source = queuedEditSource.current;
      const queued = source?.userId === authenticatedUser.id && source.libraryId === activeLibraryId && source.savedAt === pending.savedAt ? source : pending;
      const queuedWorkspace = { songs: queued.songs, setlists: queued.setlists, projects: queued.projects };
      if (previewEditSessionRef.current?.dirty || (workspaceIsDirtyRef.current && hasUnsavedWorkspaceChanges(initialWorkspace, queuedWorkspace))) return;
      const repository = cloudRepositoryRef.current!;
      const isCurrent = () => !cancelled && cloudRepositoryRef.current === repository
        && activeLibraryIdRef.current === activeLibraryId && !previewEditSessionRef.current?.dirty
        && pendingSyncWorkspaceRef.current.songs === initialWorkspace.songs
        && pendingSyncWorkspaceRef.current.setlists === initialWorkspace.setlists
        && pendingSyncWorkspaceRef.current.projects === initialWorkspace.projects;
      const queueUnchanged = async () => await readPendingSyncRaw(scope) === raw && isCurrent();
      const release = beginCloudMutation();
      try {
        setSyncStatus('syncing');
        const remoteWorkspace = await repository.loadLibraryWorkspace(activeLibraryId);
        if (!await queueUnchanged()) {
          if (!cancelled) setSyncStatus('failed');
          return;
        }
        const conflictingSetlist = conflictingAiSetlist(pending, remoteWorkspace);
        if (conflictingSetlist) {
          setSyncStatus('failed');
          toast.error(language === 'zh' ? `「${conflictingSetlist.name}」已有新的 AI 編排，離線草稿已保留。` :
            `“${conflictingSetlist.name}” has a newer AI arrangement. Your offline draft was kept.`, {
            id: 'ai-offline-draft-conflict',
            action: { label: language === 'zh' ? '下載草稿' : 'Download draft',
              run: () => { void downloadRecoveryData(pending, 'ChordMaster-offline-draft.json'); } }
          });
          return;
        }
        const mergedWorkspace = mergeWorkspaceByUpdatedAt(pending, remoteWorkspace);
        const savedAt = Math.max(
          pending.savedAt,
          remoteWorkspace.lastSavedAt ?? 0,
          ...mergedWorkspace.songs.map((songItem) => songItem.updatedAt),
          ...mergedWorkspace.setlists.map((setlistItem) => setlistItem.updatedAt),
          ...mergedWorkspace.projects.map((projectItem) => projectItem.updatedAt)
        ) || Date.now();

        await syncWorkspaceDiff({
          repository,
          songs: mergedWorkspace.songs,
          setlists: mergedWorkspace.setlists,
          projects: mergedWorkspace.projects,
          savedSongs: remoteWorkspace.songs,
          savedSetlists: remoteWorkspace.setlists,
          savedProjects: remoteWorkspace.projects
        });

        // Do not replace edits or clear a newer queued snapshot created while
        // the request was in flight (including pagehide/offline saves).
        if (!isCurrent()) {
          if (!cancelled && cloudRepositoryRef.current === repository) setSyncStatus(navigator.onLine ? 'failed' : 'offline');
          return;
        }
        try {
          if (!await clearPendingSync(scope, raw)) {
            if (!cancelled) { setSyncStatus('failed'); scheduleRetry(); }
            return;
          }
        } catch {
          toast.info(language === 'zh' ? '雲端已同步，但無法清除本機待同步記錄。' : 'Synced to the cloud, but the local pending-sync record could not be cleared.');
        }
        if (!isCurrent()) return;
        try {
          await persistPersistentWorkspaceSnapshot(mergedWorkspace.songs, mergedWorkspace.setlists, mergedWorkspace.projects);
        } catch {
          toast.info(language === 'zh' ? '離線變更已同步到雲端，但本機備份寫入失敗。' : 'Offline changes synced to the cloud, but the local backup could not be written.', {
            id: 'local-workspace-cache-warning'
          });
        }
        if (!isCurrent()) return;
        retryDelay = 15_000;
        queuedEditSource.current = null;
        setSongs(mergedWorkspace.songs);
        setSavedSongs(cloneSong(mergedWorkspace.songs));
        setSetlists(mergedWorkspace.setlists);
        setSavedSetlists(cloneSong(mergedWorkspace.setlists));
        setProjects(mergedWorkspace.projects);
        setSavedProjects(cloneSong(mergedWorkspace.projects));
        setJoinedSetlists(remoteWorkspace.joinedSetlists);
        setJoinedProjects(remoteWorkspace.joinedProjects ?? []);
        setLastSavedAt(savedAt);
        setSyncStatus('saved');
      } catch (error) {
        if (cancelled) return;
        setSyncStatus(navigator.onLine ? 'failed' : 'offline');
        if (isTemporaryWorkspaceFailure(error)) scheduleRetry();
      } finally { release(); }
    };

    const flushPending = () => {
      if (workspacePersistenceInFlightRef.current || cloudMutationCountRef.current) { scheduleRetry(); return; }
      const operation = performPendingFlush();
      workspacePersistenceInFlightRef.current = operation;
      const releaseOperation = () => {
        if (workspacePersistenceInFlightRef.current === operation) workspacePersistenceInFlightRef.current = null;
      };
      void operation.then(releaseOperation, releaseOperation);
    };

    const handleOnline = () => {
      void flushPending();
    };

    const onVisible = () => { if (document.visibilityState !== 'hidden' && navigator.onLine) flushPending(); };
    retryPendingSave.current = scheduleRetry;
    void flushPending();
    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      retryPendingSave.current = null;
      window.clearTimeout(retryTimer);
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [usingStartupCache, authenticatedUser?.id, activeLibraryId, isTeamWorkspace, isLoadingCloudWorkspace, language, toast]);

  // A failed write can have committed on the server. Always reload and compare
  // the intended values before sending another mutation.
  const retryTeamSave = useStableEvent(async (draft: TeamDraft, cancelled: () => boolean, manual = false) => {
    const repository = cloudRepositoryRef.current;
    const scope = JSON.stringify([draft.userId, draft.libraryId]);
    const epoch = connectionEpoch.current;
    const session = retrySession.current;
    const isCurrent = () => !cancelled() && retrySession.current === session && retrySnapshot.current.scope === scope && cloudRepositoryRef.current === repository;
    const interrupted = new Error('Retry interrupted');
    const assertCurrent = () => {
      if (!isCurrent() || libraryTransitionOwnerRef.current || navigator.onLine === false || connectionEpoch.current !== epoch) throw interrupted;
    };
    if (!repository || !isCurrent() || navigator.onLine === false) {
      if (manual) throw new Error(language === 'zh' ? '等待連線後重試同步。' : 'Reconnect to retry sync.');
      return;
    }
    if (workspacePersistenceInFlightRef.current || cloudMutationCountRef.current || libraryTransitionOwnerRef.current) {
      if (manual) throw new Error(language === 'zh' ? '正在儲存或切換曲庫，請稍候。' : 'A save or library switch is in progress.');
      return;
    }
    let operationStage: 'workspace' | 'retry-setlist' = 'workspace';
    const previous = draft.previousAttempt ? { ...draft, ...draft.previousAttempt } : draft;
    let target = draft;
    let requested = retrySnapshot.current;
    const latestTarget = () => {
      requested = retrySnapshot.current;
      if (requested.pending) return requested.pending;
      return compactTeamDraft({ ...draft, workspace: { songs: requested.songs, setlists: requested.setlists, projects: requested.projects },
        baseline: { songs: requested.savedSongs, setlists: requested.savedSetlists, projects: requested.savedProjects } });
    };
    const attempt = async () => {
      try {
        const libraries = await repository.listLibraries();
        assertCurrent();
        const team = libraries.find(item => item.kind === 'team' && item.id === draft.libraryId);
        if (!team) throw new TeamWorkspacePermissionError('team-setlist-read-only', draft.libraryId);
        target = latestTarget();
        const ids = [...new Set([...target.baseline.setlists, ...draft.baseline.setlists].map(item => item.id))];
        const versions = ids.length ? await repository.getSetlistRetryVersions(draft.libraryId, ids) : {};
        assertCurrent();
        const remote = await repository.loadLibraryWorkspace(draft.libraryId);
        assertCurrent();
        target = latestTarget();
        const { workspace, changes } = planTeamSaveRetry(target, remote, previous, team.role);
        assertTeamWorkspaceSaveAllowed(team.role, workspace, remote);
        const lists = changes.filter(change => change.resource === 'setlist');
        // An entry added while the read was in flight needs its own fresh token.
        if (lists.some(change => !ids.includes(change.id))) throw interrupted;
        if (lists.some(change => !versions[change.id])) throw new TeamSaveConflict();
        const records = changes.filter(change => change.resource !== 'setlist');
        const entry = createWorkspaceHistoryEntry({ zh: '重試同步', en: 'Retry sync' }, records);
        const beforeWrite = () => {
          assertCurrent();
          const current = retrySnapshot.current;
          if (current.songs !== requested.songs || current.setlists !== requested.setlists || current.projects !== requested.projects) throw interrupted;
        };
        if (changes.length) {
          void setTeamDraftRetry(target, true).catch(() => undefined);
          if (entry) {
            beforeWrite();
            await repository.applyWorkspaceHistory(entry, 'redo', draft.libraryId);
          }
          for (const change of lists) {
            operationStage = 'retry-setlist';
            beforeWrite();
            await repository.saveSetlist(change.after as Setlist, change.before as Setlist, {
              teamRole: team.role, beforeWrite, retryVersion: versions[change.id], sourceEditBases: target.retrySources
            });
          }
        }
        assertCurrent();
        const verified = changes.length ? await repository.loadLibraryWorkspace(draft.libraryId) : remote;
        assertCurrent();
        if (planTeamSaveRetry(target, verified, previous, team.role).changes.length) throw new TeamSaveConflict();
        try {
          await removeTeamDraft(draft.userId, draft.libraryId, target);
          if (target !== draft && isTeamDraftApplied(draft, verified, team.role)) {
            await removeTeamDraft(draft.userId, draft.libraryId, draft);
          }
        } catch {
          if (isCurrent()) toast.info(language === 'zh' ? '雲端已同步，本機備份尚未清除。' : 'Cloud sync confirmed. The local backup could not be cleared.');
        }
        if (!isCurrent()) return;
        const current = retrySnapshot.current;
        const newer = current.songs !== requested.songs || current.setlists !== requested.setlists || current.projects !== requested.projects;
        const latest = newer ? compactTeamDraft({ ...target,
          baseline: { songs: requested.songs, setlists: requested.setlists, projects: requested.projects },
          workspace: { songs: current.songs, setlists: current.setlists, projects: current.projects } }) : null;
        const visible = latest ? planTeamSaveRetry(latest, verified, undefined, team.role).workspace : verified;
        // Preserve edits made while verification or the conditional draft cleanup was running.
        setSavedSongs(verified.songs); setSavedSetlists(verified.setlists); setSavedProjects(verified.projects);
        setSongs(visible.songs); setSetlists(visible.setlists); setProjects(visible.projects);
        setLastSavedAt(verified.lastSavedAt ?? Date.now());
        setSyncStatus('saved');
        setTeamSaveFailure(null);
        teamDraftsAwaitingReview.current.delete(scope);
        teamRetryAttempt.current = 0;
        setTeamRetry(null);
        if (requested.pending) teamDraft.restored();
        heldRetry.current = null;
        conflictScope.current = null;
        reviewedSave.current = null;
      } catch (error) {
        if (!isCurrent()) return;
        if (error === interrupted || isTemporaryWorkspaceFailure(error)) {
          if (error !== interrupted) recordTeamSaveDiagnostic(draft.userId, draft.libraryId, error, operationStage);
          teamRetryAttempt.current++;
          // The latest ambiguous write is a possible intermediate state during
          // the next reconciliation (including a partial multi-record save).
          setTeamRetry(target);
          setTeamRetryWake(wake => wake + 1);
          if (manual) throw new Error(workspaceSaveError(error, language));
          return;
        }
        recordTeamSaveDiagnostic(draft.userId, draft.libraryId, error, operationStage);
        teamDraftsAwaitingReview.current.add(scope);
        heldRetry.current = scope;
        setTeamRetry(null);
        setTeamSaveFailure({ scope, detail: workspaceSaveError(error, language) });
        setSyncStatus('failed');
        void setTeamDraftRetry(target, false).catch(() => undefined);
        if (workspaceFailureReason(error) === 'revision') {
          conflictScope.current = scope;
          if (!teamDraft.pending) void teamDraft.review();
        }
        if (manual) {
          if (error instanceof TeamWorkspacePermissionError && language === 'zh' && error.code === 'team-setlist-read-only') {
            throw new Error('目前權限無法儲存這份歌單，請確認歌單或專案的管理權限。');
          }
          throw new Error(workspaceSaveError(error, language));
        }
      }
    };
    const operation = attempt();
    workspacePersistenceInFlightRef.current = operation;
    try { await operation; } finally {
      if (workspacePersistenceInFlightRef.current === operation) workspacePersistenceInFlightRef.current = null;
    }
  });

  useEffect(() => {
    if (!activeRetry || !teamDraft.ready || isApplyingAppUpdate || usingStartupCache || isSwitchingLibrary || isLoadingCloudWorkspace
        || pendingWorkspaceSwitch || !networkOnline || !authenticatedUser || workspaceOwnerId !== authenticatedUser.id) return;
    let cancelled = false;
    const delays = [1500, 5000, 15000, 60000];
    const run = () => {
      if (workspacePersistenceInFlightRef.current || cloudMutationCountRef.current || libraryTransitionOwnerRef.current) {
        timer = window.setTimeout(run, 1500);
        return;
      }
      void retryTeamSave(activeRetry, () => cancelled);
    };
    let timer = window.setTimeout(run, delays[Math.min(teamRetryAttempt.current, delays.length - 1)]);
    const reconnect = () => {
      if (workspacePersistenceInFlightRef.current) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(run, 150);
    };
    window.addEventListener('online', reconnect);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener('online', reconnect);
    };
  }, [activeRetry, teamRetryWake, teamDraft.ready, isApplyingAppUpdate, usingStartupCache, isSwitchingLibrary, isLoadingCloudWorkspace,
    pendingWorkspaceSwitch, networkOnline, authenticatedUser?.id, workspaceOwnerId, retryTeamSave]);

  useEffect(() => {
    if (isApplyingAppUpdate || usingStartupCache || historyForwardBusy || pendingWorkspaceSwitch || !isAutoSaveEnabled || !workspaceIsDirty || (isTeamWorkspace && (!teamDraft.ready || teamDraft.pending))) {
      return;
    }

    if (autoSaveTimeoutRef.current !== null) {
      window.clearTimeout(autoSaveTimeoutRef.current);
    }

    const epoch = connectionEpoch.current;
    autoSaveTimeoutRef.current = window.setTimeout(() => {
      autoSaveTimeoutRef.current = null;
      if (teamSaveScope && (teamDraftsAwaitingReview.current.has(teamSaveScope) || epoch !== connectionEpoch.current)) return;
      saveWorkspaceInBackground(songs, setlists, projects);
    }, 1000);

    return () => {
      if (autoSaveTimeoutRef.current !== null) {
        window.clearTimeout(autoSaveTimeoutRef.current);
        autoSaveTimeoutRef.current = null;
      }
    };
  }, [isApplyingAppUpdate, usingStartupCache, historyForwardBusy, pendingWorkspaceSwitch, isAutoSaveEnabled, projects, setlists, songs, workspaceIsDirty, isTeamWorkspace, teamSaveScope, teamDraft.ready, teamDraft.pending]);

  // Latest-snapshot ref read by the exit flush below. Updated every render so
  // the (once-registered) listeners always see the current workspace.
  const exitFlushRef = useRef({ songs, setlists, projects, isDirty: workspaceIsDirty, isTeam: isTeamWorkspace, isCloud: isCloudMode, userId: authenticatedUser?.id, libraryId: activeLibraryId, baseline: { songs: savedSongs, setlists: savedSetlists, projects: savedProjects } });
  exitFlushRef.current = { songs, setlists, projects, isDirty: workspaceIsDirty, isTeam: isTeamWorkspace, isCloud: isCloudMode, userId: authenticatedUser?.id, libraryId: activeLibraryId, baseline: { songs: savedSongs, setlists: savedSetlists, projects: savedProjects } };

  // Persist unsaved edits when the tab/app is hidden or closed. Without this,
  // leaving while the workspace is dirty (and before the next save or song
  // switch) drops the change: the cloud-first reload has nothing local to
  // reconcile against. Queuing it to pendingSync lets the existing
  // merge-by-updatedAt path fold it back in on the next load. Mirrors
  // persistWorkspace: team workspaces never queue offline, so skip them.
  useEffect(() => {
    const flushOnExit = () => {
      const snapshot = exitFlushRef.current;
      if (!snapshot.isDirty || snapshot.isTeam || (snapshot.isCloud && (!snapshot.userId || !snapshot.libraryId))) {
        return;
      }
      const savedAt = Date.now();
      let safelyStored = false;
      let queueWrite: Promise<boolean> | undefined;
      // Cloud users: queue for the merge-by-updatedAt path on next load. (For
      // anonymous users the local cache below is enough, and a pending blob
      // would otherwise muddy the sign-in import flow.)
      if (snapshot.isCloud) {
        queueWrite = savePendingSync({
          userId: snapshot.userId,
          libraryId: snapshot.libraryId ?? undefined,
          deletions: collectWorkspaceDeletions(snapshot, snapshot.baseline),
          setlistRevisions: editedSetlistRevisions(snapshot.setlists, snapshot.baseline.setlists),
          songs: cloneSong(snapshot.songs),
          setlists: cloneSong(snapshot.setlists),
          projects: cloneSong(snapshot.projects),
          savedAt
        }).then(() => true, () => false);
      }
      // Refresh the local cache so the next launch (and the pre-auth first
      // render) reflects the unsaved edits instead of stale last-saved data.
      try {
        persistLocalWorkspaceSnapshot(snapshot.songs, snapshot.setlists, snapshot.projects);
        safelyStored = true;
      } catch {
        // Large workspaces may exceed Web Storage; also start the durable write.
      }
      void persistPersistentWorkspaceSnapshot(snapshot.songs, snapshot.setlists, snapshot.projects).catch(async () => {
        if (!safelyStored && !await queueWrite) setSyncStatus('failed');
      });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushOnExit();
      }
    };

    window.addEventListener('pagehide', flushOnExit);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushOnExit);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (authenticatedUser && !activeLibraryId) {
      return;
    }

    try {
      persistSelectedSongId(activeLibraryId, selectedSongId);
      if (activeCloudLibrary?.kind === 'personal') {
        persistSelectedSongId(null, selectedSongId);
      }
    } catch {
      // Ignore storage failures and keep the app usable.
    }
  }, [activeCloudLibrary?.kind, activeLibraryId, authenticatedUser, selectedSongId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SETLIST_PROJECT_FILTER_STORAGE_KEY,
        serializeSetlistProjectFilter(setlistProjectFilter)
      );
      if (setlistProjectFilter.kind === 'owned-project') {
        window.localStorage.setItem(SELECTED_PROJECT_STORAGE_KEY, setlistProjectFilter.projectId);
      } else {
        window.localStorage.removeItem(SELECTED_PROJECT_STORAGE_KEY);
      }
    } catch {
      // Ignore storage failures and keep the app usable.
    }
  }, [setlistProjectFilter]);

  useEffect(() => {
    try {
      window.localStorage.removeItem('chordmaster.guitarist-mode.v1');
    } catch {
      // Ignore storage failures and keep the app usable.
    }
  }, []);


  useEffect(() => {
    try {
      window.localStorage.setItem(WORKSPACE_MODE_STORAGE_KEY, workspaceMode);

      const shouldPreservePendingCloudSetlistSelection = isAuthConfigured
        && !activeLibraryId
        && (authStatus === 'loading' || Boolean(authenticatedUser))
        && !selectedSetlistId
        && !selectedSetlistSongId;
      if (shouldPreservePendingCloudSetlistSelection) {
        return;
      }

      if (selectedSetlistId) {
        window.localStorage.setItem(SELECTED_SETLIST_STORAGE_KEY, selectedSetlistId);
      } else {
        window.localStorage.removeItem(SELECTED_SETLIST_STORAGE_KEY);
      }

      if (selectedSetlistSongId) {
        window.localStorage.setItem(SELECTED_SETLIST_SONG_STORAGE_KEY, selectedSetlistSongId);
      } else {
        window.localStorage.removeItem(SELECTED_SETLIST_SONG_STORAGE_KEY);
      }
    } catch {
      // Ignore storage failures and keep the app usable.
    }
  }, [
    activeLibraryId,
    authenticatedUser,
    authStatus,
    isAuthConfigured,
    selectedSetlistId,
    selectedSetlistSongId,
    workspaceMode
  ]);

  useEffect(() => {
    setSelectedLibrarySongIds((currentIds) =>
      currentIds.filter((id) => songs.some((item) => item.id === id))
    );
  }, [songs]);

  useEffect(() => {
    if (!navigationMemoryReady) return;
    setSelectedSetlistId((currentId) => {
      if (!currentId) {
        return firstAvailableSetlist?.id ?? null;
      }

      const inOwned = setlists.some((item) => item.id === currentId);
      const inJoined = joinedSetlists.some((item) => item.id === currentId);
      const inJoinedProject = allJoinedProjectSetlists.some((item) => item.id === currentId);
      return inOwned || inJoined || inJoinedProject
        ? currentId
        : firstAvailableSetlist?.id ?? null;
    });
  }, [navigationMemoryReady, allJoinedProjectSetlists, firstAvailableSetlist?.id, joinedSetlists, setlists]);

  useEffect(() => {
    if (!navigationMemoryReady) return;
    const activeSetlist = setlists.find((item) => item.id === selectedSetlistId)
      ?? joinedSetlists.find((item) => item.id === selectedSetlistId)
      ?? allJoinedProjectSetlists.find((item) => item.id === selectedSetlistId)
      ?? null;
    if (!activeSetlist) {
      setSelectedSetlistSongId(null);
      return;
    }

    setSelectedSetlistSongId((currentId) => (
      currentId && activeSetlist.songs.some((item) => item.id === currentId)
        ? currentId
        : activeSetlist.songs[0]?.id ?? null
    ));
  }, [navigationMemoryReady, allJoinedProjectSetlists, joinedSetlists, selectedSetlistId, setlists]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    if (googleUser) {
      rememberPreference(GOOGLE_SESSION_STORAGE_KEY, JSON.stringify(googleUser));
      return;
    }

    window.localStorage.removeItem(GOOGLE_SESSION_STORAGE_KEY);
  }, [googleUser]);

  useEffect(() => {
    if (libraryActionMode === 'browse' && selectedLibrarySongIds.length > 0) {
      setSelectedLibrarySongIds([]);
    }
  }, [libraryActionMode, selectedLibrarySongIds.length]);

  useEffect(() => {
    setLibraryActionMode(current => current === 'share' ? 'browse' : current);
  }, [activeAppView, activeLibraryId, authenticatedUser?.id, workspaceMode]);

  useLayoutEffect(() => {
    if (isPickingShareSongs) sharePickerHeading.current?.focus({ preventScroll: true });
  }, [isPickingShareSongs]);


  useEffect(() => {
    const handleSaveKeyDown = (event: KeyboardEvent) => {
      const isMetaKey = event.ctrlKey || event.metaKey;

      if (isMetaKey && event.key.toLowerCase() === 's') {
        event.preventDefault();
        handleSaveLibrary();
      }
    };

    window.addEventListener('keydown', handleSaveKeyDown);
    return () => window.removeEventListener('keydown', handleSaveKeyDown);
  }, [handleSaveLibrary]);

  useEffect(() => {
    const isTextEntryTarget = (target: EventTarget | null) => (
      target instanceof HTMLElement
      && (target.isContentEditable || Boolean(target.closest('input, textarea, select')))
    );

    const handleShortcutReferenceKeyDown = (event: KeyboardEvent) => {
      const isMetaSlash = (event.ctrlKey || event.metaKey) && event.key === '/';
      const isQuestionMark = event.key === '?' || (event.shiftKey && event.key === '/');
      if (!isMetaSlash && !isQuestionMark) return;
      if (!isMetaSlash && isTextEntryTarget(event.target)) return;

      event.preventDefault();
      setIsKeyboardShortcutsOpen(true);
      setIsMobileActionsSheetOpen(false);
    };

    window.addEventListener('keydown', handleShortcutReferenceKeyDown);
    return () => window.removeEventListener('keydown', handleShortcutReferenceKeyDown);
  }, []);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (setlistActionsMenuRef.current && !setlistActionsMenuRef.current.contains(event.target as Node)) {
        setIsSetlistActionsMenuOpen(false);
      }

      if (toolbarOverflowMenuRef.current && !toolbarOverflowMenuRef.current.contains(event.target as Node)) {
        setIsToolbarOverflowMenuOpen(false);
      }

      if (googleAccountMenuRef.current && !googleAccountMenuRef.current.contains(event.target as Node)) {
        setIsGoogleAccountMenuOpen(false);
      }
    };

    const handleEscapeKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.keyCode === 229) {
        return;
      }

      setIsSetlistActionsMenuOpen(false);
      setIsToolbarOverflowMenuOpen(false);
      setIsGoogleAccountMenuOpen(false);
      setIsMobileActionsSheetOpen(false);
      setIsMobileMetadataOpen(false);
      setIsMobileNavOpen(false);
    };

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleEscapeKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleEscapeKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!isSheetView || isSetlistMode || !isToolbarSecondaryCollapsed) {
      setIsToolbarOverflowMenuOpen(false);
    }
  }, [isSetlistMode, isSheetView, isToolbarSecondaryCollapsed]);

  useEffect(() => {
    if (!usesDenseDesktopHeader) {
      setIsGoogleAccountMenuOpen(false);
    }
  }, [usesDenseDesktopHeader]);

  useEffect(() => {
    if (isPhoneViewport) {
      setIsToolbarOverflowMenuOpen(false);
      setIsGoogleAccountMenuOpen(false);
      return;
    }

    setIsMobileNavOpen(false);
    setIsMobileActionsSheetOpen(false);
    setIsMobileMetadataOpen(false);
  }, [isPhoneViewport]);

  useEffect(() => {
    if (!isSheetView) {
      setIsMobileActionsSheetOpen(false);
      setIsMobileMetadataOpen(false);
    }
  }, [isSheetView]);

  useEffect(() => {
    if (!isPhoneViewport) {
      return;
    }

    if (activeAppView === 'sheet') {
      return;
    }

    setIsMobileNavOpen(false);
  }, [activeAppView, isPhoneViewport, selectedSongId, workspaceMode]);

  useEffect(() => {
    return () => {
      if (autoSaveTimeoutRef.current !== null) {
        window.clearTimeout(autoSaveTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!showGoogleAuth) {
      setGoogleAuthError(null);
      return;
    }

    let isCancelled = false;

    const setupGoogleIdentity = async () => {
      try {
        await loadGoogleIdentityScript();

        if (isCancelled || !window.google?.accounts?.id) {
          return;
        }

        if (!googleIdentityInitializedRef.current) {
          window.google.accounts.id.initialize({
            client_id: googleClientId,
            callback: (response) => {
              const nextSession = response.credential ? parseGoogleCredential(response.credential) : null;
              if (!nextSession) {
                setGoogleAuthError(copy.googleCredentialError);
                return;
              }

              setGoogleUser(nextSession);
              setGoogleAuthError(null);
            },
            auto_select: false,
            cancel_on_tap_outside: true
          });
          googleIdentityInitializedRef.current = true;
        }

        if (googleSignInRef.current) {
          googleSignInRef.current.innerHTML = '';

          if (!googleUser) {
            window.google.accounts.id.renderButton(googleSignInRef.current, {
              type: 'standard',
              theme: 'outline',
              size: 'medium',
              shape: 'pill',
              text: 'signin_with',
              width: 220
            });
          }
        }

        setGoogleAuthError(null);
      } catch {
        if (!isCancelled) {
          setGoogleAuthError(copy.googleLoadError);
        }
      }
    };

    setupGoogleIdentity();

    return () => {
      isCancelled = true;
    };
  }, [copy.googleCredentialError, copy.googleLoadError, googleClientId, googleUser, isMobileActionsSheetOpen, isPhoneViewport, showGoogleAuth]);

  const findPreviewAnchorRect = React.useCallback((anchorKey: string, occurrence?: number): PreviewAnchorRect | null => {
    const root = sheetRef.current;
    if (!root) return null;
    const current = previewEditSessionRef.current?.target;
    const currentOccurrence = current && anchorKey.startsWith(`${current.previewIdentity}|${current.sectionId}|`) ? current.sectionOccurrence ?? 0 : 0;
    const node = findPreviewAnchor(root, anchorKey, occurrence ?? currentOccurrence);
    if (!node) return null;
    const rect = node.getBoundingClientRect();
    return {
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
      width: rect.width,
      height: rect.height
    };
  }, []);

  const refreshPreviewEditAnchorRect = React.useCallback(() => {
    setPreviewMetaEditTarget((current) => {
      if (!current) return current;
      const anchorRect = findPreviewAnchorRect(current.anchorKey);
      if (!anchorRect) return null;
      return samePreviewAnchorRect(current.anchorRect, anchorRect) ? current : { ...current, anchorRect };
    });
    setPreviewEditSession((current) => {
      if (!current) return current;
      const anchorRect = findPreviewAnchorRect(current.target.anchorKey, current.target.sectionOccurrence);
      return anchorRect && !samePreviewAnchorRect(current.target.anchorRect, anchorRect)
        ? { ...current, target: { ...current.target, anchorRect } }
        : current;
    });
    setPreviewSectionActionTarget((current) => {
      if (!current) return current;
      const anchorRect = findPreviewAnchorRect(current.anchorKey);
      return anchorRect ? samePreviewAnchorRect(current.anchorRect, anchorRect) ? current : { ...current, anchorRect } : null;
    });
  }, [findPreviewAnchorRect]);

  const getPreviewIdentityForCurrentMode = React.useCallback(() => (
    isSetlistMode ? (selectedSetlistSong?.id ?? null) : (song?.id ?? null)
  ), [isSetlistMode, selectedSetlistSong?.id, song?.id]);

  const clearPendingPreviewSectionAction = React.useCallback(() => {
    if (previewSectionActionTimerRef.current === null) return;
    window.clearTimeout(previewSectionActionTimerRef.current);
    previewSectionActionTimerRef.current = null;
  }, []);

  React.useEffect(() => () => clearPendingPreviewSectionAction(), [clearPendingPreviewSectionAction]);

  const openPreviewSectionTitleEditor = React.useCallback((target: PreviewSectionActionTarget) => {
    const editorSong = activeEditorSong;
    if (!editorSong || target.previewIdentity !== activePreviewIdentity) return;
    const editableSong = ensureSongEditingIds(editorSong);
    const section = editableSong.sections.find((candidate) => candidate.id === target.sectionId);
    if (!section?.id) return;

    if (!hasFinePointer) {
      const proxyInput = mobileWysiwygKeyboardProxyInputRef.current;
      if (proxyInput) {
        proxyInput.setAttribute('inputmode', 'text');
        proxyInput.focus({ preventScroll: true });
      }
    }

    const nextSession = createPreviewEditSession({
      song: editableSong,
      target: {
        kind: 'section',
        previewIdentity: target.previewIdentity,
        sectionId: section.id,
        barId: section.bars[0]?.id ?? '',
        field: 'sectionName',
        slotIndex: 0,
        rawChordIndex: null,
        anchorKey: target.anchorKey,
        anchorRect: findPreviewAnchorRect(target.anchorKey) ?? target.anchorRect
      },
      inputMode: 'letters'
    });
    setPreviewSectionActionTarget(null);
    setPreviewEditSession(nextSession);
    window.requestAnimationFrame(refreshPreviewEditAnchorRect);
  }, [activeEditorSong, activePreviewIdentity, findPreviewAnchorRect, hasFinePointer, refreshPreviewEditAnchorRect]);

  const finishPreviewSectionAction = React.useCallback(async (action: 'insert-before' | 'duplicate' | 'merge-previous' | 'delete') => {
    const target = previewSectionActionTarget;
    const editorSong = activeEditorSong;
    if (!canOpenEditor || !target || !editorSong || target.previewIdentity !== activePreviewIdentity) return;
    if (action === 'delete' && editorSong.sections.length <= 1) return;
    if (action === 'delete') {
      const confirmed = await appDialog.confirm({
        title: language === 'zh' ? '刪除段落' : 'Delete section',
        message: language === 'zh'
          ? `要刪除「${target.title.trim() || '未命名段落'}」嗎？`
          : `Delete "${target.title.trim() || 'Untitled section'}"?`,
        confirmLabel: language === 'zh' ? '刪除段落' : 'Delete section',
        cancelLabel: copy.cancel,
        tone: 'danger',
      });
      if (!confirmed) return;
    }

    const editableSong = ensureSongEditingIds(editorSong);
    // A persisted blank, unnamed section is pruned by structural repair. Give
    // insertion a name before opening the title editor, including on Cancel.
    const result = action === 'duplicate'
      ? duplicateSection(editableSong, target.sectionId)
      : action === 'merge-previous'
        ? mergeSectionToPrevious(editableSong, target.sectionId)
        : action === 'insert-before' ? insertSectionBefore(editableSong, target.sectionId, language === 'zh' ? '新段落' : 'New section') : null;
    const nextSong = action === 'delete'
      ? deleteSection(editableSong, target.sectionId)
      : result?.song ?? editableSong;
    if (nextSong === editableSong) return;

    if (isSetlistMode) {
      handleSetlistSongContentChange(nextSong, action === 'insert-before' && result
        ? { sectionId: result.sectionId, beforeSectionId: target.sectionId } : undefined);
    } else {
      handleSongChange(nextSong);
    }

    const nextActiveSectionId = result?.sectionId
      ?? nextSong.sections.find((section) => section.id === target.sectionId)?.id
      ?? nextSong.sections[Math.max(0, editorSong.sections.findIndex((section) => section.id === target.sectionId) - 1)]?.id
      ?? nextSong.sections[0]?.id
      ?? null;
    setPreviewSectionActionTarget(null);
    setPreviewEditSession(null);
    setActiveBar(null);
    setActiveSectionId(nextActiveSectionId);
    if (action === 'insert-before' && result?.created) {
      const anchorKey = `${target.previewIdentity}|${result.sectionId}|section|sectionName|title`;
      setPreviewEditSession(createPreviewEditSession({
        song: nextSong,
        target: {
          kind: 'section', previewIdentity: target.previewIdentity,
          sectionId: result.sectionId, barId: result.firstBarId ?? '', field: 'sectionName',
          slotIndex: 0, rawChordIndex: null, anchorKey, anchorRect: target.anchorRect
        },
        inputMode: 'letters'
      }));
      window.requestAnimationFrame(() => window.requestAnimationFrame(refreshPreviewEditAnchorRect));
    }
    if (nextActiveSectionId) {
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
        sheetRef.current
          ?.querySelector<HTMLElement>(`[data-preview-section-id="${CSS.escape(nextActiveSectionId)}"]`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }));
    }
  }, [activeEditorSong, activePreviewIdentity, appDialog, canOpenEditor, copy.cancel, handleSetlistSongContentChange, handleSongChange, isSetlistMode, language, previewSectionActionTarget, refreshPreviewEditAnchorRect]);

  React.useEffect(() => {
    clearPendingPreviewSectionAction();
    setPreviewSectionActionTarget((current) => (
      current && current.previewIdentity !== activePreviewIdentity ? null : current
    ));
  }, [activePreviewIdentity, clearPendingPreviewSectionAction]);

  React.useEffect(() => {
    if (!activePreviewEditSession || activePreviewEditSession.target.field === 'sectionName') return;
    const finishOnPreviewBlankClick = (event: MouseEvent) => {
      if (suppressPreviewClickRef.current || !(event.target instanceof Element)) return;
      if (!event.target.closest('[data-print-preview-container]')) return;
      const keepsEditing = event.target.closest(
        '.sheet-bar, [data-preview-edit-anchor], [data-preview-edit-hit], button, a, input, textarea, select, [role="button"]'
      );
      if (!keepsEditing) commitPreviewEditSession(activePreviewEditSession);
    };
    document.addEventListener('click', finishOnPreviewBlankClick, true);
    return () => document.removeEventListener('click', finishOnPreviewBlankClick, true);
  }, [activePreviewEditSession, commitPreviewEditSession]);

  const makePreviewTargetAnchorKey = React.useCallback((previewIdentity: string, sectionId: string, barId: string, slotIndex: number) => (
    `${previewIdentity}|${sectionId}|${barId}|chords|${slotIndex}`
  ), []);

  const applyPreviewEditDraft = React.useCallback((nextSong: Song, options?: { mergeKey?: string }) => {
    setPreviewEditSession((current) => {
      if (!current) return current;
      let nextSession = applyPreviewDraft(current, nextSong, options);
      if (current.target.kind !== 'bar') return nextSession;
      const located = findSongBar(nextSong, current.target);
      if (!located) return nextSession;
      const previousLocated = findSongBar(current.draftSong, current.target);
      const previousTimeSignature = previousLocated
        ? getEffectiveTimeSignature(previousLocated.bar.timeSignature, current.draftSong.timeSignature)
        : null;
      const nextTimeSignature = getEffectiveTimeSignature(located.bar.timeSignature, nextSong.timeSignature);
      if (previousTimeSignature !== nextTimeSignature) {
        const targetIdentity = {
          sectionId: current.target.sectionId,
          barId: current.target.barId
        };
        const cursorByMode = getPreviewCursorByModeForBar(nextSong, targetIdentity);
        const cursor = cursorByMode[current.notationMode];
        const hasNotation = current.notationMode === 'rhythm'
          ? Boolean(located.bar.rhythm?.trim())
          : current.notationMode === 'jianpu'
            ? Boolean(located.bar.riff?.trim())
            : true;
        const anchorKey = cursor.kind === 'chord'
          ? makePreviewTargetAnchorKey(
              current.previewIdentity,
              current.target.sectionId,
              current.target.barId,
              cursor.slotIndex
            )
          : `${current.previewIdentity}|${current.target.sectionId}|${current.target.barId}|${hasNotation ? current.notationMode : 'lower'}|all`;
        nextSession = {
          ...nextSession,
          cursorByMode,
          target: {
            ...current.target,
            slotIndex: cursor.kind === 'chord' ? cursor.slotIndex : 0,
            rawChordIndex: cursor.kind === 'chord' ? cursor.rawChordIndex : null,
            cursor,
            anchorKey,
            anchorRect: findPreviewAnchorRect(anchorKey) ?? current.target.anchorRect
          }
        };
      }
      if (current.notationMode !== 'chords' || nextSession.target.kind !== 'bar') return nextSession;
      const beatCount = getBeatCount(nextSong, located.bar);
      const ownerSlotIndex = getChordDisplaySlotOwnership(located.bar.chords, beatCount)[nextSession.target.slotIndex]?.ownerSlotIndex;
      if (ownerSlotIndex === undefined || ownerSlotIndex === nextSession.target.slotIndex) return nextSession;
      const anchorKey = `${current.previewIdentity}|${nextSession.target.sectionId}|${nextSession.target.barId}|chords|${ownerSlotIndex}`;
      const rawChordIndex = getChordBeatSlots(located.bar, beatCount)[ownerSlotIndex]?.rawChordIndex ?? null;
      return retargetPreviewEditSession(nextSession, {
        ...nextSession.target,
        slotIndex: ownerSlotIndex,
        rawChordIndex,
        cursor: { kind: 'chord', slotIndex: ownerSlotIndex, rawChordIndex },
        anchorKey,
        anchorRect: findPreviewAnchorRect(anchorKey) ?? nextSession.target.anchorRect
      });
    });
    window.requestAnimationFrame(refreshPreviewEditAnchorRect);
  }, [findPreviewAnchorRect, makePreviewTargetAnchorKey, refreshPreviewEditAnchorRect]);

  const handlePreviewNotationModeChange = React.useCallback((mode: PreviewNotationMode) => {
    if (mode === 'rhythm' || mode === 'jianpu') rememberPreviewNonChordMode(mode);
    setPreviewEditSession((current) => {
      if (!current || current.target.kind !== 'bar') return current;
      const located = findSongBar(current.draftSong, current.target);
      const hasRequestedNotation = mode === 'rhythm'
        ? Boolean(located?.bar.rhythm?.trim())
        : mode === 'jianpu'
          ? Boolean(located?.bar.riff?.trim())
          : true;
      let inheritedCursor: PreviewNotationCursor | undefined;
      if (located && current.notationMode === 'chords' && !hasRequestedNotation && current.target.slotIndex > 0) {
        const meter = getEffectiveTimeSignatureForBar(current.draftSong, located.bar);
        const { beatUnits, barUnits } = parseTimeSignature(meter);
        const slots = getBeatCount(current.draftSong, located.bar);
        const cursorUnit = Math.min(current.target.slotIndex, slots - 1) * barUnits / slots;
        if (mode === 'jianpu') {
          inheritedCursor = { kind: 'jianpu', beatIndex: Math.floor(cursorUnit / beatUnits), unitIndex: cursorUnit % beatUnits, noteIndex: null };
        } else if (mode === 'rhythm') {
          inheritedCursor = { kind: 'rhythm', cursorUnit };
        }
      }
      const withMode = setPreviewNotationMode(current, mode, inheritedCursor);
      const cursor = withMode.cursorByMode[mode];
      const lowerAnchorKey = `${current.previewIdentity}|${current.target.sectionId}|${current.target.barId}|lower|all`;
      const anchorKey = mode === 'chords' && cursor.kind === 'chord'
        ? makePreviewTargetAnchorKey(current.previewIdentity, current.target.sectionId, current.target.barId, cursor.slotIndex)
        : hasRequestedNotation
          ? `${current.previewIdentity}|${current.target.sectionId}|${current.target.barId}|${mode}|all`
          : lowerAnchorKey;
      return {
        ...withMode,
        target: {
          ...current.target,
          field: mode,
          slotIndex: cursor.kind === 'chord' ? cursor.slotIndex : 0,
          rawChordIndex: cursor.kind === 'chord' ? cursor.rawChordIndex : null,
          cursor,
          anchorKey,
          anchorRect: findPreviewAnchorRect(anchorKey) ?? current.target.anchorRect
        }
      };
    });
    window.requestAnimationFrame(refreshPreviewEditAnchorRect);
  }, [findPreviewAnchorRect, makePreviewTargetAnchorKey, refreshPreviewEditAnchorRect, rememberPreviewNonChordMode]);

  const handlePreviewNotationCursorChange = React.useCallback((cursor: PreviewNotationCursor) => {
    setPreviewEditSession((current) => {
      if (!current || current.target.kind !== 'bar') return current;
      const withCursor = setPreviewNotationCursor(current, cursor);
      const mode: PreviewNotationMode = cursor.kind === 'chord' ? 'chords' : cursor.kind;
      const keepLowerAnchor = current.target.anchorKey.includes('|lower|');
      const anchorKey = cursor.kind === 'chord'
        ? makePreviewTargetAnchorKey(current.previewIdentity, current.target.sectionId, current.target.barId, cursor.slotIndex)
        : keepLowerAnchor
          ? current.target.anchorKey
          : `${current.previewIdentity}|${current.target.sectionId}|${current.target.barId}|${mode}|all`;
      return {
        ...withCursor,
        target: {
          ...current.target,
          field: mode,
          slotIndex: cursor.kind === 'chord' ? cursor.slotIndex : 0,
          rawChordIndex: cursor.kind === 'chord' ? cursor.rawChordIndex : null,
          cursor,
          anchorKey,
          anchorRect: findPreviewAnchorRect(anchorKey) ?? current.target.anchorRect
        }
      };
    });
    window.requestAnimationFrame(refreshPreviewEditAnchorRect);
  }, [findPreviewAnchorRect, makePreviewTargetAnchorKey, refreshPreviewEditAnchorRect]);

  const handlePreviewJianpuInputAbsoluteChange = React.useCallback((value: boolean) => {
    setPreviewEditSession((current) => {
      if (!current || current.target.kind !== 'bar') return current;
      const currentValue = Boolean(current.draftSong.jianpuInputAbsolute);
      if (currentValue === value) return current;
      const nextSong = reinterpretSongJianpuInput(current.draftSong, value, activeJianpuPitchContext);
      return applyPreviewDraft(current, nextSong);
    });
  }, [activeJianpuPitchContext]);

  const handleActiveEditorSongChange = React.useCallback((nextSong: Song) => {
    if (activePreviewEditSession) {
      applyPreviewEditDraft(nextSong);
    } else if (isSetlistMode) {
      handleSetlistSongContentChange(nextSong);
    } else {
      handleSongChange(nextSong);
    }
  }, [activePreviewEditSession, applyPreviewEditDraft, handleSetlistSongContentChange, handleSongChange, isSetlistMode]);

  const commitSheetEdit = (next: Song, withUndo: boolean) => {
    const previousUndo = withUndo ? globalHistory.getUndoEntry() : null;
    handleActiveEditorSongChange(next);
    if (!withUndo) return undefined;
    const entry = activePreviewEditSession ? null : globalHistory.getUndoEntry();
    const undo = activePreviewEditSession
      ? () => setPreviewEditSession(session => session?.draftSong === next ? undoPreviewDraft(session) : session)
      : entry && entry.id !== previousUndo?.id ? () => { void globalHistory.undo(entry.id); } : undefined;
    return undo ? { label: language === 'zh' ? '撤銷' : 'Undo', run: undo } : undefined;
  };
  const editChartTiming: ChartTimingControls['onEdit'] = useStableEvent((target, edit) => {
    if (!activeDraftEditorSong || isPerformanceMode || isHandwriting || practiceOnChart
        || !(isSetlistMode ? canEditSelectedSetlistContent : canEditTeamSongs)) return;
    const current = activeDraftEditorSong;
    const next = edit.kind === 'review'
      ? confirmChordTiming(current, target, edit.review, edit.positions, true)
      : edit.kind === 'transfer'
        ? transferChartChord(current, { ...target, beats: edit.beats, beat: edit.source.beat }, edit.source, edit.destination)
      : updateBarById(current, target, bar => getBeatCount(current, bar) === edit.beats
        ? moveChordToBeat(bar, edit.beats, edit.source, edit.to, { targetOffset: edit.toOffset }) : bar);
    if (next === current) return;
    const isDelete = edit.kind === 'transfer' && !edit.destination;
    const undoAction = commitSheetEdit(next, isDelete);
    if (edit.kind === 'review') {
      toast.success(language === 'zh' ? `已確認 ${edit.review.count} 個小節的拍位` : `Confirmed timing for ${edit.review.count} bars`, { id: 'chord-timing-review' });
    } else if (isDelete) {
      toast.success(language === 'zh' ? '已刪除和弦' : 'Chord deleted', {
        id: 'workspace-history-action', duration: 6500, action: undoAction
      });
    }
    if (edit.kind === 'move' && activePreviewEditSession?.target.field === 'chords'
        && activePreviewEditSession.target.barId === target.barId
        && activePreviewEditSession.target.sectionId === target.sectionId) {
      const entry = findSongBar(next, target)?.bar;
      const destOffset = edit.toOffset ?? edit.source.offset;
      const rawChordIndex = entry ? getChordBeatSlots(entry, edit.beats)[edit.to]?.rawChordIndex ?? null : null;
      handlePreviewNotationCursorChange({
        kind: 'chord',
        slotIndex: edit.to,
        rawChordIndex,
        auditionOffset: destOffset,
        ...(destOffset === 0 || destOffset === 0.5 ? { editOffset: destOffset } : {})
      });
    } else if (edit.kind === 'transfer' && edit.destination && activePreviewEditSession?.target.field === 'chords'
        && activePreviewEditSession.target.barId === edit.destination.barId
        && activePreviewEditSession.target.sectionId === edit.destination.sectionId) {
      const entry = findSongBar(next, edit.destination)?.bar;
      const destOffset = edit.destination.offset ?? edit.source.offset;
      const rawChordIndex = entry ? getChordBeatSlots(entry, edit.destination.beats)[edit.destination.beat]?.rawChordIndex ?? null : null;
      handlePreviewNotationCursorChange({
        kind: 'chord',
        slotIndex: edit.destination.beat,
        rawChordIndex,
        auditionOffset: destOffset,
        ...(destOffset === 0 || destOffset === 0.5 ? { editOffset: destOffset } : {})
      });
    }
  });
  const chartTiming = React.useMemo<ChartTimingControls | undefined>(() => {
    if (!activeDraftEditorSong || !canOpenEditor || isPerformanceMode || isHandwriting || practiceOnChart
        || !(isSetlistMode ? canEditSelectedSetlistContent : canEditTeamSongs)) return undefined;
    return { reviews: indexTimingReviews(activeDraftEditorSong), onEdit: editChartTiming };
  }, [activeDraftEditorSong, canOpenEditor, isPerformanceMode, isHandwriting, practiceOnChart, isSetlistMode,
    canEditSelectedSetlistContent, canEditTeamSongs, editChartTiming]);

  const editSheetReview = useStableEvent((identity: string, edit: SheetReviewEdit) => {
    if (!chartTiming || !activeDraftEditorSong || identity !== activePreviewIdentity) return;
    const next = applySheetReview(activeDraftEditorSong, edit);
    if (next === activeDraftEditorSong) return;
    const action = commitSheetEdit(next, true);
    const message = edit.kind === 'complete'
      ? (language === 'zh' ? '已完成人工覆核' : 'Song review complete')
      : (language === 'zh' ? '已刪除待確認標註' : 'Review note removed');
    toast.success(message, { id: 'workspace-history-action', duration: 6500, action });
  });

  const handlePreviewSectionTitleChange = React.useCallback((title: string) => {
    setPreviewEditSession((current) => {
      if (!current || current.target.field !== 'sectionName') return current;
      const nextSong = updateSectionTitle(current.draftSong, current.target.sectionId, title);
      return applyPreviewDraft(current, nextSong, {
        mergeKey: `section-title:${current.target.sectionId}`
      });
    });
  }, []);

  const finishPreviewSectionTitleEdit = React.useCallback((title: string) => {
    const session = previewEditSession;
    if (!session || session.target.field !== 'sectionName') return;
    const nextSong = finalizeSectionTitleEdit({
      baseSong: session.baseSong,
      draftSong: session.draftSong,
      sectionId: session.target.sectionId,
      title
    });

    const nextSession = applyPreviewDraft(session, nextSong);
    commitPreviewEditSession(nextSession);
  }, [commitPreviewEditSession, previewEditSession]);

  const handlePreviewEditNavigate = React.useCallback((
    direction: 'previous' | 'next',
    requestedCursor?: PreviewNotationCursor,
    options?: { bar: boolean }
  ) => {

    setPreviewEditSession((current) => {
      if (!current || current.target.kind !== 'bar') return current;
      const located = findSongBar(current.draftSong, current.target);
      if (!located) return current;
      const sectionBars = located.section.bars;
      let shouldInsertNextBarInCurrentPartialRow = false;
      if (options?.bar && direction === 'next' && located.barIndex === sectionBars.length - 1) {
        const rows = sectionBars.some(bar => bar.sharePreviousBarWidth) ? getScoreRows(sectionBars) : [];
        shouldInsertNextBarInCurrentPartialRow = rows.some(row => row.splitLastBar)
          ? (rows.at(-1)?.bars.length ?? 0) < 4
          : sectionBars.length % 4 !== 0;
      }
      if (current.notationMode !== 'chords') {
        const mode = current.notationMode;
        let draftSong = current.draftSong;
        let targetSectionIndex = located.sectionIndex;
        let targetBar = direction === 'previous'
          ? located.section.bars[located.barIndex - 1]
          : located.section.bars[located.barIndex + 1];

        if (!targetBar && direction === 'previous') {
          for (let sectionIndex = located.sectionIndex - 1; sectionIndex >= 0; sectionIndex -= 1) {
            const candidate = current.draftSong.sections[sectionIndex]?.bars.at(-1);
            if (!candidate) continue;
            targetSectionIndex = sectionIndex;
            targetBar = candidate;
            break;
          }
        } else if (!targetBar && direction === 'next' && !shouldInsertNextBarInCurrentPartialRow) {
          for (let sectionIndex = located.sectionIndex + 1; sectionIndex < current.draftSong.sections.length; sectionIndex += 1) {
            targetSectionIndex = sectionIndex;
            targetBar = current.draftSong.sections[sectionIndex]?.bars[0];
            // An empty adjacent section is itself the next destination; create
            // its first bar below instead of pairing its id with the old bar.
            break;
          }
        }

        const targetSectionId = current.draftSong.sections[targetSectionIndex]?.id ?? current.target.sectionId;

        if (!targetBar && direction === 'next') {
          targetBar = createEmptyBar();
          if (targetSectionIndex !== located.sectionIndex) {
            const sections = [...draftSong.sections];
            const targetSection = sections[targetSectionIndex];
            if (!targetSection) return current;
            sections[targetSectionIndex] = { ...targetSection, bars: [targetBar] };
            draftSong = { ...draftSong, sections };
          } else {
            draftSong = insertBar(draftSong, current.target, 'after', targetBar);
          }
        }
        if (!targetBar?.id) return current;

        const targetIdentity = { sectionId: targetSectionId, barId: targetBar.id };
        const sourceRhythmVoices = located.bar.rhythmVoices ?? [];
        const sourceRhythmVoice = mode === 'rhythm'
          ? sourceRhythmVoices.find(voice => voice.id === current.cursorByMode.rhythm.voiceId)
          : undefined;
        const targetRhythmVoice = sourceRhythmVoice
          ? matchingNotationVoice(targetBar.rhythmVoices, sourceRhythmVoice, sourceRhythmVoices)
          : undefined;
        const cursor: PreviewNotationCursor = mode === 'rhythm'
          ? requestedCursor?.kind === 'rhythm'
            ? requestedCursor
            : {
                kind: 'rhythm',
                voiceId: targetRhythmVoice?.id,
                ...getRhythmNavigationEdgeCursor(draftSong, targetIdentity, direction === 'next' ? 1 : -1, targetRhythmVoice?.rhythm)
              }
          : requestedCursor?.kind === 'jianpu'
            ? requestedCursor
            : {
                kind: 'jianpu',
                ...getJianpuNavigationEdgeCursor(draftSong, targetIdentity, direction === 'next' ? 1 : -1)
              };
        const hasNotation = mode === 'rhythm'
          ? Boolean(targetBar.rhythm?.trim() || (cursor.kind === 'rhythm' && cursor.voiceId))
          : Boolean(targetBar.riff?.trim());
        const anchorField = hasNotation ? mode : 'lower';
        const anchorKey = `${current.previewIdentity}|${targetSectionId}|${targetBar.id}|${anchorField}|all`;

        const withDraft = draftSong === current.draftSong ? current : applyPreviewDraft(current, draftSong);
        const retargeted = retargetPreviewEditSession(withDraft, {
          ...current.target,
          sectionId: targetSectionId,
          barId: targetBar.id,
          field: mode,
          slotIndex: 0,
          rawChordIndex: null,
          cursor,
          anchorKey,
          anchorRect: findPreviewAnchorRect(anchorKey) ?? current.target.anchorRect
        });
        return {
          ...retargeted,
          cursorByMode: getPreviewCursorByModeForBar(draftSong, targetIdentity, cursor)
        };
      }
      const beatCount = getBeatCount(current.draftSong, located.bar);
      if (!options?.bar) {
        if (direction === 'previous' && current.target.slotIndex > 0) {
          const requestedSlotIndex = current.target.slotIndex - 1;
          const slotIndex = getChordDisplaySlotOwnership(located.bar.chords, beatCount)[requestedSlotIndex]?.ownerSlotIndex
            ?? requestedSlotIndex;
          const rawChordIndex = getChordBeatSlots(located.bar, beatCount)[slotIndex]?.rawChordIndex ?? null;
          const anchorKey = makePreviewTargetAnchorKey(current.previewIdentity, current.target.sectionId, current.target.barId, slotIndex);
          return retargetPreviewEditSession(current, {
            ...current.target,
            slotIndex,
            rawChordIndex,
            cursor: { kind: 'chord', slotIndex, rawChordIndex },
            anchorKey,
            anchorRect: findPreviewAnchorRect(anchorKey) ?? current.target.anchorRect
          });
        }
        const currentOwnership = getChordDisplaySlotOwnership(located.bar.chords, beatCount)[current.target.slotIndex];
        const nextSlotIndex = current.target.slotIndex + (currentOwnership?.span ?? 1);
        if (direction === 'next' && nextSlotIndex < beatCount) {
          const slotIndex = getChordDisplaySlotOwnership(located.bar.chords, beatCount)[nextSlotIndex]?.ownerSlotIndex
            ?? nextSlotIndex;
          const rawChordIndex = getChordBeatSlots(located.bar, beatCount)[slotIndex]?.rawChordIndex ?? null;
          const anchorKey = makePreviewTargetAnchorKey(current.previewIdentity, current.target.sectionId, current.target.barId, slotIndex);
          return retargetPreviewEditSession(current, {
            ...current.target,
            slotIndex,
            rawChordIndex,
            cursor: { kind: 'chord', slotIndex, rawChordIndex },
            anchorKey,
            anchorRect: findPreviewAnchorRect(anchorKey) ?? current.target.anchorRect
          });
        }
      }

      if (direction === 'previous') {
        const previousSection = current.draftSong.sections[located.sectionIndex - 1];
        const previousBar = located.section.bars[located.barIndex - 1]
          ?? previousSection?.bars.at(-1);
        if (!previousBar?.id) return current;
        const previousSectionId = located.barIndex > 0 ? current.target.sectionId : previousSection?.id;
        if (!previousSectionId) return current;
        const previousBeatCount = getBeatCount(current.draftSong, previousBar);
        const lastSlotIndex = previousBeatCount - 1;
        const requested = requestedCursor?.kind === 'chord' ? requestedCursor : undefined;
        const slotIndex = requested?.slotIndex ?? getChordDisplaySlotOwnership(previousBar.chords, previousBeatCount)[lastSlotIndex]?.ownerSlotIndex ?? lastSlotIndex;
        const rawChordIndex = getChordBeatSlots(previousBar, previousBeatCount)[slotIndex]?.rawChordIndex ?? null;
        const anchorKey = makePreviewTargetAnchorKey(current.previewIdentity, previousSectionId, previousBar.id, slotIndex);
        const cursor: PreviewNotationCursor = { ...requested, kind: 'chord', slotIndex, rawChordIndex };
        const targetIdentity = { sectionId: previousSectionId, barId: previousBar.id };

        const retargeted = retargetPreviewEditSession(current, {
          ...current.target,
          sectionId: previousSectionId,
          barId: previousBar.id,
          slotIndex,
          rawChordIndex,
          cursor,
          anchorKey,
          anchorRect: findPreviewAnchorRect(anchorKey) ?? current.target.anchorRect
        });
        return {
          ...retargeted,
          cursorByMode: getPreviewCursorByModeForBar(current.draftSong, targetIdentity, cursor)
        };
      }

      let draftSong = current.draftSong;
      const followingSection = current.draftSong.sections[located.sectionIndex + 1];
      let nextSectionId = current.target.sectionId;
      let nextBar = located.section.bars[located.barIndex + 1];
      if (!nextBar && !shouldInsertNextBarInCurrentPartialRow && followingSection?.bars[0]) {
        nextBar = followingSection.bars[0];
        nextSectionId = followingSection.id ?? nextSectionId;
      }
      if (!nextBar) {
        nextBar = createEmptyBar();
        draftSong = insertBar(draftSong, current.target, 'after', nextBar);
      }
      if (!nextBar.id) return current;
      const requested = requestedCursor?.kind === 'chord' ? requestedCursor : undefined;
      const slotIndex = requested?.slotIndex ?? 0;
      const rawChordIndex = requested?.rawChordIndex ?? null;
      const anchorKey = makePreviewTargetAnchorKey(current.previewIdentity, nextSectionId, nextBar.id, slotIndex);
      const withDraft = draftSong === current.draftSong ? current : applyPreviewDraft(current, draftSong);
      const cursor: PreviewNotationCursor = { ...requested, kind: 'chord', slotIndex, rawChordIndex };
      const targetIdentity = { sectionId: nextSectionId, barId: nextBar.id };

      const retargeted = retargetPreviewEditSession(withDraft, {
        ...current.target,
        sectionId: nextSectionId,
        barId: nextBar.id,
        slotIndex,
        rawChordIndex,
        cursor,
        anchorKey,
        anchorRect: findPreviewAnchorRect(anchorKey) ?? current.target.anchorRect
      });
      return {
        ...retargeted,
        cursorByMode: getPreviewCursorByModeForBar(draftSong, targetIdentity, cursor)
      };
    });
    window.requestAnimationFrame(() => {
      refreshPreviewEditAnchorRect();
    });
  }, [findPreviewAnchorRect, makePreviewTargetAnchorKey, refreshPreviewEditAnchorRect]);

  const handlePreviewEditStructure = React.useCallback((action: 'insert-before' | 'insert-after' | 'duplicate' | 'copy-bar' | 'paste-bar-after' | 'delete' | 'split-section' | 'insert-section-after') => {
    if (action === 'copy-bar') {
      const current = previewEditSession;
      if (!current || current.target.kind !== 'bar') return;
      const content = copyPreviewContent(current.draftSong, [current.target], 'bars');
      if (!content) return;
      rememberPreviewClipboard(previewClipboardRef, content, true);
      setPreviewBarClipboard({ bars: content.items.map(({ bar }) => structuredClone(bar)), content });
      return;
    }
    if (action === 'split-section' || action === 'insert-section-after') {
      const current = previewEditSession;
      if (!current || current.target.kind !== 'bar') return;
      const located = findSongBar(current.draftSong, current.target);
      if (!located) return;

      const settledSong = current.draftSong;
      if (current.dirty) commitPreviewEditSession(current);
      const result = action === 'split-section'
        ? splitSectionAtBar(settledSong, current.target)
        : insertSectionAfter(settledSong, located.section.id ?? current.target.sectionId);
      const sectionId = result.sectionId;
      const section = result.song.sections.find((candidate) => candidate.id === sectionId);
      if (!section?.id) return;
      const anchorKey = `${current.previewIdentity}|${section.id}|section|sectionName|title`;
      const sectionTarget = {
        kind: 'section' as const,
        previewIdentity: current.previewIdentity,
        sectionId: section.id,
        barId: result.firstBarId ?? section.bars[0]?.id ?? '',
        field: 'sectionName' as const,
        slotIndex: 0 as const,
        rawChordIndex: null as null,
        anchorKey,
        anchorRect: findPreviewAnchorRect(anchorKey) ?? current.target.anchorRect
      };
      let nextSession = createPreviewEditSession({ song: settledSong, target: sectionTarget, chordInputMode: current.chordInputMode });
      if (result.created) nextSession = applyPreviewDraft(nextSession, result.song);
      setPreviewEditSession(nextSession);
      setActiveSectionId(section.id);
      window.requestAnimationFrame(refreshPreviewEditAnchorRect);
      return;
    }

    setPreviewEditSession((current) => {
      if (!current || current.target.kind !== 'bar') return current;
      const located = findSongBar(current.draftSong, current.target);
      if (!located) return current;
      let draftSong = current.draftSong;
      let targetBarId = current.target.barId;

      if (action === 'insert-before' || action === 'insert-after') {
        const newBar = createEmptyBar();
        draftSong = insertBar(draftSong, current.target, action === 'insert-before' ? 'before' : 'after', newBar);
        targetBarId = newBar.id!;
      } else if (action === 'duplicate') {
        draftSong = duplicateBar(draftSong, current.target);
        const nextLocated = findSongBar(draftSong, current.target);
        targetBarId = nextLocated?.section.bars[nextLocated.barIndex + 1]?.id ?? targetBarId;
      } else if (action === 'paste-bar-after') {
        if (!previewBarClipboard) return current;
        const result = pastePreviewContent(draftSong, [current.target], previewBarClipboard.content);
        if (result.error) return current;
        draftSong = result.song;
        targetBarId = located.bar.id ?? targetBarId;
      } else {
        draftSong = deleteBarWithJianpuLinks(draftSong, current.target);
        const sameSection = draftSong.sections.find((section) => section.id === current.target.sectionId);
        targetBarId = sameSection?.bars[Math.max(0, Math.min(located.barIndex - 1, sameSection.bars.length - 1))]?.id
          ?? draftSong.sections.flatMap((section) => section.bars).find((candidate) => candidate.id)?.id
          ?? targetBarId;
      }

      const nextSession = applyPreviewDraft(current, draftSong);
      const targetSection = draftSong.sections.find((section) => section.bars.some((candidate) => candidate.id === targetBarId));
      if (!targetSection?.id || !targetBarId) return markPreviewTargetDeleted(nextSession);
      const targetBar = targetSection.bars.find((candidate) => candidate.id === targetBarId);
      if (!targetBar) return markPreviewTargetDeleted(nextSession);
      const mode = current.notationMode;
      const cursor: PreviewNotationCursor = mode === 'chords'
        ? {
            kind: 'chord',
            slotIndex: 0,
            rawChordIndex: getChordBeatSlots(targetBar, getBeatCount(draftSong, targetBar))[0]?.rawChordIndex ?? null
          }
        : mode === 'rhythm'
          ? { kind: 'rhythm', ...getDefaultRhythmCursor(draftSong, { sectionId: targetSection.id, barId: targetBarId }) }
          : { kind: 'jianpu', ...getDefaultJianpuCursor(draftSong, { sectionId: targetSection.id, barId: targetBarId }) };
      const hasNotation = mode === 'rhythm'
        ? Boolean(targetBar.rhythm?.trim())
        : mode === 'jianpu'
          ? Boolean(targetBar.riff?.trim())
          : true;
      const anchorField = mode === 'chords' ? 'chords' : hasNotation ? mode : 'lower';
      const anchorKey = mode === 'chords'
        ? makePreviewTargetAnchorKey(current.previewIdentity, targetSection.id, targetBarId, 0)
        : `${current.previewIdentity}|${targetSection.id}|${targetBarId}|${anchorField}|all`;
      const targetIdentity = { sectionId: targetSection.id, barId: targetBarId };
      const retargeted = retargetPreviewEditSession(nextSession, {
        ...current.target,
        sectionId: targetSection.id,
        barId: targetBarId,
        field: mode,
        slotIndex: cursor.kind === 'chord' ? cursor.slotIndex : 0,
        rawChordIndex: cursor.kind === 'chord' ? cursor.rawChordIndex : null,
        cursor,
        anchorKey,
        anchorRect: findPreviewAnchorRect(anchorKey) ?? current.target.anchorRect
      });
      return {
        ...retargeted,
        cursorByMode: getPreviewCursorByModeForBar(draftSong, targetIdentity, cursor)
      };
    });
    window.requestAnimationFrame(refreshPreviewEditAnchorRect);
  }, [commitPreviewEditSession, findPreviewAnchorRect, makePreviewTargetAnchorKey, previewBarClipboard, previewEditSession, refreshPreviewEditAnchorRect]);

  const handlePreviewSectionReorder = React.useCallback((
    sourceSectionId: string,
    targetSectionId: string,
    placement: 'before' | 'after'
  ) => {
    const editableSong = activePreviewEditSession?.draftSong ?? activeEditorSong;
    if (!editableSong) return;

    if (isSetlistMode) {
      if (!canEditSelectedSetlistContent || !selectedSetlistSong || !activeSetlistEditableSong) return;
      const displayedSong = activeDraftNavigationPreviewSong ?? activeNavigationPreviewSong ?? editableSong;
      const displayedOrder = getDefaultSectionOrder(displayedSong);
      const nextOrder = reorderSetlistSectionOrder(displayedOrder, sourceSectionId, targetSectionId, placement);
      if (nextOrder === displayedOrder || nextOrder.every((sectionId, index) => sectionId === displayedOrder[index])) return;


      handleUpdateSetlistSong(selectedSetlistSong.id, (currentSetlistSong) => ({
        ...currentSetlistSong,
        overrideKey: currentSetlistSong.overrideKey ?? editableSong.currentKey,
        ...(!isCloudMode ? { capo: editableSong.capo ?? 0 } : {}),
        sectionOrder: nextOrder,
        songData: cloneSong(normalizeSongBars(editableSong))
      }));
      setPreviewEditSession(null);
      setActiveSectionId(sourceSectionId);
      // activeBar is index-based while section reorder is identity-based.
      // Keeping the old index selects a different section after the move and
      // used to make empty/add-bar rows appear on the wrong section.
      setActiveBar(null);
      return;
    }

    if (!canEditTeamSongs) return;
    const nextSong = reorderSection(editableSong, sourceSectionId, targetSectionId, placement);
    if (nextSong === editableSong) return;
    handleSongChange(nextSong);
    setPreviewEditSession(null);
    setActiveSectionId(sourceSectionId);
    setActiveBar(null);
  }, [activeDraftNavigationPreviewSong, activeEditorSong, activeNavigationPreviewSong, activePreviewEditSession, activeSetlistEditableSong, canEditSelectedSetlistContent, canEditTeamSongs, handleSongChange, handleUpdateSetlistSong, isSetlistMode, selectedSetlistSong]);

  const getPreviewBatchSong = React.useCallback(() => (
    activePreviewEditSession?.draftSong ?? activeEditorSong ?? null
  ), [activeEditorSong, activePreviewEditSession]);

  const commitPreviewBarBatchSong = React.useCallback((nextSong: Song, previousSong: Song) => {
    if (nextSong === previousSong) return;
    if (isSetlistMode) {
      handleSetlistSongContentChange(nextSong);
    } else {
      handleSongChange(nextSong);
    }
    setPreviewEditSession(null);
    window.requestAnimationFrame(refreshPreviewEditAnchorRect);
  }, [handleSetlistSongContentChange, handleSongChange, isSetlistMode, refreshPreviewEditAnchorRect]);

  const getPreviewBatchTargets = React.useCallback((fallback?: PreviewBarSelectionTarget | null) => {
    if (activePreviewSelectedBars.length > 0) {
      return activePreviewSelectedBars.map(({ sectionId, barId }) => ({ sectionId, barId }));
    }
    return fallback && fallback.previewIdentity === activePreviewIdentity
      ? [{ sectionId: fallback.sectionId, barId: fallback.barId }]
      : [];
  }, [activePreviewIdentity, activePreviewSelectedBars]);

  const getActivePreviewBarTarget = React.useCallback((sourceSong: Song): PreviewBarSelectionTarget | null => {
    if (!activePreviewIdentity) return null;
    if (
      activePreviewEditSession?.previewIdentity === activePreviewIdentity
      && activePreviewEditSession.target.kind === 'bar'
    ) {
      return {
        previewIdentity: activePreviewIdentity,
        sectionId: activePreviewEditSession.target.sectionId,
        barId: activePreviewEditSession.target.barId
      };
    }
    if (!activeBar) return null;
    const section = sourceSong.sections[activeBar.sIdx];
    const bar = section?.bars[activeBar.bIdx];
    return section?.id && bar?.id
      ? { previewIdentity: activePreviewIdentity, sectionId: section.id, barId: bar.id }
      : null;
  }, [activeBar, activePreviewEditSession, activePreviewIdentity]);

  const handlePreviewBarMetaClick = React.useCallback((target: ChordSheetPreviewBarTarget, modifiers: { range: boolean; additive: boolean }) => {
    if (!canOpenEditor || !target.previewIdentity) return;
    clearPendingPreviewSectionAction();
    setPreviewBarContextMenu(null);
    setPreviewMetaEditTarget(null);
    setPreviewSectionActionTarget(null);
    if (activePreviewEditSession) commitPreviewEditSession(activePreviewEditSession);

    const nextTarget: PreviewBarSelectionTarget = {
      previewIdentity: target.previewIdentity,
      sectionId: target.sectionId,
      barId: target.barId
    };
    const batchSong = getPreviewBatchSong();
    const activeTarget = batchSong ? getActivePreviewBarTarget(batchSong) : null;
    const anchor = previewSelectionAnchorRef.current ?? activeTarget ?? nextTarget;
    if (!modifiers.range) previewSelectionAnchorRef.current = nextTarget;
    else previewSelectionAnchorRef.current = anchor;
    const navigationSong = activeDraftNavigationPreviewSong ?? activeNavigationPreviewSong ?? batchSong;
    const ordered = navigationSong?.sections.flatMap((section) => section.bars.flatMap((bar) => (
      section.id && bar.id ? [{ previewIdentity: nextTarget.previewIdentity, sectionId: section.id, barId: bar.id }] : []
    ))) ?? [];
    setPreviewSelectedBars((current) => modifiers.range
      ? selectPreviewBarRange(current, ordered, nextTarget, anchor, modifiers.additive)
      : togglePreviewBarSelection(current, nextTarget, activeTarget));
  }, [activeDraftNavigationPreviewSong, activeNavigationPreviewSong, activePreviewEditSession, canOpenEditor, clearPendingPreviewSectionAction, commitPreviewEditSession, getActivePreviewBarTarget, getPreviewBatchSong]);

  const handlePreviewBarContextMenu = React.useCallback((target: ChordSheetPreviewBarContextMenuTarget) => {
    if (!canOpenEditor || !target.previewIdentity) return;
    clearPendingPreviewSectionAction();
    setPreviewMetaEditTarget(null);
    setPreviewSectionActionTarget(null);

    const menuTarget: PreviewBarContextMenuState = {
      previewIdentity: target.previewIdentity,
      sectionId: target.sectionId,
      barId: target.barId,
      clientX: target.clientX,
      clientY: target.clientY,
      anchorRect: target.anchorRect,
      appendToSection: target.appendToSection
    };
    const menuTargetKey = getPreviewBarSelectionKey(menuTarget);
    const isAlreadySelected = activePreviewSelectedBars.some((candidate) => (
      getPreviewBarSelectionKey(candidate) === menuTargetKey
    ));
    if (!target.appendToSection && !isAlreadySelected) {
      setPreviewSelectedBars([menuTarget]);
      previewSelectionAnchorRef.current = menuTarget;
    }
    setPreviewBarContextMenu(menuTarget);
  }, [activePreviewSelectedBars, canOpenEditor, clearPendingPreviewSectionAction]);

  const copyPreviewSelectedBars = () => {
    const kind = 'bars' as const;
    const sourceSong = getPreviewBatchSong();
    if (!sourceSong) return;
    const content = copyPreviewContent(sourceSong, getPreviewBatchTargets(previewBarContextMenu ?? getActivePreviewBarTarget(sourceSong)), kind);
    if (!content) return;
    rememberPreviewClipboard(previewClipboardRef, content, true);
    if (kind === 'bars') setPreviewBarClipboard({ bars: content.items.map(({ bar }) => structuredClone(bar)), content });
    toast.success(language === 'zh'
      ? `已複製 ${content.items.length} 小節的${clipboardKindLabel(kind)}`
      : `Copied ${clipboardKindLabel(kind)} from ${content.items.length} bar(s)`, { id: 'preview-clipboard' });
    setPreviewBarContextMenu(null);
  };

  const changePreviewBarCells = (action: BarCellAction) => {
    if (!canOpenEditor || !previewBarContextMenu || previewBarContextMenu.previewIdentity !== activePreviewIdentity) return;
    const sourceSong = getPreviewBatchSong();
    if (!sourceSong) return;
    const nextSong = applyBarCellAction(sourceSong, getPreviewBatchTargets(previewBarContextMenu), action);
    if (nextSong !== sourceSong) {
      if (activePreviewEditSession) applyPreviewEditDraft(nextSong);
      else commitPreviewBarBatchSong(nextSong, sourceSong);
    }
    setPreviewBarContextMenu(null);
  };

  const deletePreviewBars = React.useCallback((sourceSong: Song, targets: ReturnType<typeof getPreviewBatchTargets>) => {
    if (!canOpenEditor) return;
    const existingTargets = getBarsByIdentities(sourceSong, targets).map(({ target }) => target);
    if (!existingTargets.length) return;
    const nextSong = existingTargets.reduce((current, target) => deleteBarWithJianpuLinks(current, target), sourceSong);
    commitPreviewBarBatchSong(nextSong, sourceSong);
    setPreviewSelectedBars([]);
    previewSelectionAnchorRef.current = null;
    setPreviewBarContextMenu(null);
    setActiveBar(null);
    toast.success(language === 'zh' ? `已刪除 ${existingTargets.length} 小節` : `Deleted ${existingTargets.length} bar${existingTargets.length === 1 ? '' : 's'}`);
  }, [canOpenEditor, commitPreviewBarBatchSong, language, toast]);

  const applyPreviewEndingToTargets = React.useCallback((
    ending: string | undefined,
    mode: 'set' | 'toggle-digit' = 'set',
    fallback?: PreviewBarSelectionTarget | null
  ) => {
    const sourceSong = getPreviewBatchSong();
    if (!sourceSong) return;
    const targets = getPreviewBatchTargets(fallback);
    if (targets.length === 0) return;
    const nextSong = setEndingForBars(sourceSong, targets, ending, mode);
    commitPreviewBarBatchSong(nextSong, sourceSong);
    setPreviewBarContextMenu(null);
  }, [commitPreviewBarBatchSong, getPreviewBatchSong, getPreviewBatchTargets]);

  const pastePreviewBarsAtContextTarget = React.useCallback((mode: PasteBarsMode) => {
    const sourceSong = getPreviewBatchSong();
    if (!sourceSong || !previewBarClipboard || !previewBarContextMenu) return;
    const result = pasteBarsAtBar(
      sourceSong,
      { sectionId: previewBarContextMenu.sectionId, barId: previewBarContextMenu.barId },
      previewBarClipboard.bars,
      mode
    );
    if (result.song === sourceSong) return;
    commitPreviewBarBatchSong(result.song, sourceSong);
    setPreviewSelectedBars(result.pastedBarIds.map((barId) => ({
      previewIdentity: previewBarContextMenu.previewIdentity,
      sectionId: previewBarContextMenu.sectionId,
      barId
    })));
    setPreviewBarContextMenu(null);
  }, [commitPreviewBarBatchSong, getPreviewBatchSong, previewBarClipboard, previewBarContextMenu]);

  const clipboardKindLabel = (kind: PreviewClipboardKind) => ({
    bars: language === 'zh' ? '完整小節' : 'bars',
    chords: language === 'zh' ? '和弦' : 'chords',
    rhythm: language === 'zh' ? '節奏' : 'rhythm',
    jianpu: language === 'zh' ? '簡譜' : 'jianpu',
    label: language === 'zh' ? '標籤' : 'labels',
    annotation: language === 'zh' ? '備註' : 'annotations',
    marker: language === 'zh' ? '導覽記號' : 'navigation markers'
  })[kind];

  const resolveClipboardHover = (hovered: PreviewClipboardTarget | null) => {
    if (hovered && hovered.previewIdentity !== activePreviewIdentity) {
      toast.info(language === 'zh' ? '請先點選這首歌，再複製或貼上。' : 'Select this song before copying or pasting.');
      return false;
    }
    return true;
  };

  const copyHoveredPreviewContent = (hovered: PreviewClipboardTarget | null): PreviewClipboard | null => {
    const sourceSong = getPreviewBatchSong();
    if (!sourceSong) return null;
    const selection = activePreviewSelectedBars.filter((target) => findSongBar(sourceSong, target));
    if (!selection.length && hovered?.appendToSection) return null;
    if (!selection.length && !resolveClipboardHover(hovered)) return null;
    const fallback = getActivePreviewBarTarget(sourceSong);
    const target = hovered ?? fallback;
    if (!selection.length && !target) return null;
    const kind = 'bars' as const;
    const content = copyPreviewContent(sourceSong, selection.length ? selection : [target!], kind);
    if (!content) return null;
    if (kind === 'bars') {
      setPreviewBarClipboard({ bars: content.items.map(({ bar }) => structuredClone(bar)), content });
    }
    toast.success(language === 'zh'
      ? `已複製 ${content.items.length} 小節的${clipboardKindLabel(kind)}`
      : `Copied ${clipboardKindLabel(kind)} from ${content.items.length} bar(s)`, { id: 'preview-clipboard' });
    return content;
  };

  const pasteHoveredPreviewContent = (content: PreviewClipboard, hovered: PreviewClipboardTarget | null, fixedTargets?: PreviewBarSelectionTarget[]) => {
    const sourceSong = getPreviewBatchSong();
    if (!sourceSong || !resolveClipboardHover(hovered)) return;
    const hoverIsSelected = hovered && activePreviewSelectedBars.some((target) => (
      target.sectionId === hovered.sectionId && target.barId === hovered.barId
    ));
    // Moving to a destination outside the original selection must paste there,
    // not back into the bars that were just copied.
    const targets = fixedTargets ?? (activePreviewSelectedBars.length && (!hovered || hoverIsSelected)
      ? activePreviewSelectedBars
      : hovered ? [hovered] : getPreviewBatchTargets(getActivePreviewBarTarget(sourceSong)));
    const result = hovered?.appendToSection
      ? appendPreviewContent(sourceSong, hovered.sectionId, content)
      : pastePreviewContent(sourceSong, targets, content);
    if (result.error) {
      const messages = {
        'missing-target': ['請將滑鼠移到要貼上的小節，或先選取小節。', 'Hover over or select a destination bar.'],
        'count-mismatch': [
          `已複製 ${content.items.length} 小節，目前選取 ${targets.length} 小節，尚未貼上。請選取相同數量，或只選起始小節。`,
          `Copied ${content.items.length} bars; selected ${targets.length}. Nothing pasted. Select the same number or just the starting bar.`
        ],
        'time-signature': ['拍號不同，尚未貼上。請選擇相同拍號的小節。', 'Nothing pasted: choose bars with the same time signature.'],
        'unmetered-content': ['未定拍位序列不能覆蓋已有節奏或導航；請以整段內容貼上，或選擇空白位置。', 'Unmeasured chords cannot replace existing notation or navigation. Paste the whole block or choose an empty destination.'],
        'jianpu-mode': ['簡譜輸入模式不同，請先統一固定調／首調模式。', 'Use the same fixed/movable jianpu input mode before pasting.']
      };
      toast.info(messages[result.error][language === 'zh' ? 0 : 1], { id: 'preview-clipboard' });
      return;
    }
    const changed = result.song !== sourceSong;
    if (changed) {
      if (activePreviewEditSession) applyPreviewEditDraft(result.song);
      else commitPreviewBarBatchSong(result.song, sourceSong);
    }
    if (['bars', 'chords', 'rhythm', 'jianpu'].includes(content.kind)) {
      setPreviewSelectedBars(result.targets.map((target) => ({ ...target, previewIdentity: activePreviewIdentity! })));
    } else if (hovered && !hoverIsSelected) setPreviewSelectedBars([]);
    setPreviewBarContextMenu(null);
    if (!changed) {
      toast.info(language === 'zh'
        ? `所選小節的${clipboardKindLabel(content.kind)}與複製內容相同，未變更。`
        : `The selected ${clipboardKindLabel(content.kind)} already matches the copied content. No changes made.`, { id: 'preview-clipboard' });
      return;
    }
    toast.success(language === 'zh'
      ? `已${result.inserted ? '在後方插入' : '貼上'}${clipboardKindLabel(content.kind)}（${result.targets.length} 小節）`
      : `Pasted ${clipboardKindLabel(content.kind)} (${result.targets.length} bar(s))`, { id: 'preview-clipboard' });
  };

  function requestPreviewPaste(content: PreviewClipboard, hovered: PreviewClipboardTarget | null) {
    const sourceSong = getPreviewBatchSong();
    if (!sourceSong || !activePreviewIdentity || !resolveClipboardHover(hovered)) return;
    const hoverIsSelected = hovered && activePreviewSelectedBars.some(target => target.sectionId === hovered.sectionId && target.barId === hovered.barId);
    const targets = activePreviewSelectedBars.length && (!hovered || hoverIsSelected) ? [...activePreviewSelectedBars]
      : hovered ? [hovered] : getPreviewBatchTargets(getActivePreviewBarTarget(sourceSong));
    if (!targets.length) { toast.info(language === 'zh' ? '請先選取要貼上的小節。' : 'Select a destination bar first.'); return; }
    const target = targets[0];
    const element = [...document.querySelectorAll<HTMLElement>('[data-preview-clipboard-bar]')].find(node => node.dataset.previewClipboardIdentity === activePreviewIdentity && node.dataset.previewClipboardBar === target.barId && node.dataset.previewClipboardSection === target.sectionId);
    const rect = element?.getBoundingClientRect() ?? activePreviewEditSession?.target.anchorRect;
    setPreviewBarContextMenu(null);
    setPreviewPasteMenu({ content, hovered, targets: targets.map(target => ({ ...target, previewIdentity: activePreviewIdentity })), previewIdentity: activePreviewIdentity,
      left: rect?.left ?? window.innerWidth / 2 - 140, top: rect?.bottom ?? window.innerHeight / 2 - 70 });
  }
  React.useEffect(() => { setPreviewPasteMenu(null); }, [activePreviewIdentity]);

  usePreviewClipboardShortcuts({
    enabled: !drummerSession && !previewPasteMenu && isSheetView && canOpenEditor && !isLyricsMode && !isPerformanceMode
      && !isKeyboardShortcutsOpen && !isSwitchingLibrary && !isLoadingCloudWorkspace,
    clipboardRef: previewClipboardRef,
    onCopy: copyHoveredPreviewContent,
    onPaste: requestPreviewPaste,
    onUnavailable: () => toast.info(language === 'zh' ? '請先在譜面複製小節或內容。' : 'Copy chart bars or notation first.', { id: 'preview-clipboard' })
  });

  React.useEffect(() => {
    if (!isSheetView || !canOpenEditor || isLyricsMode || isPerformanceMode
      || isKeyboardShortcutsOpen || isSwitchingLibrary || isLoadingCloudWorkspace
      || !activePreviewSelectedBars.length) return;
    const editSelectedBars = (event: KeyboardEvent) => {
      const duplicate = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'd';
      const remove = !event.metaKey && !event.ctrlKey && (event.key === 'Delete' || event.key === 'Backspace');
      if ((!duplicate && !remove) || event.defaultPrevented || event.isComposing || event.keyCode === 229
        || event.repeat || event.altKey || event.shiftKey || isEditableKeyboardTarget(event.target)
        || (event.target instanceof Element && event.target.closest('[role="dialog"], [role="menu"], [data-review-note-handle], [aria-modal="true"], [contenteditable]'))
        || window.getSelection()?.toString()) return;
      const sourceSong = getPreviewBatchSong();
      if (!sourceSong || !activePreviewIdentity) return;
      const located = getBarsByIdentities(sourceSong, activePreviewSelectedBars);
      if (!located.length) return;
      event.preventDefault();
      event.stopPropagation();
      if (remove) {
        deletePreviewBars(sourceSong, located.map(({ target }) => target));
        return;
      }
      const anchor = located[located.length - 1].target;
      const result = pasteBarsAtBar(sourceSong, anchor, located.map(({ bar }) => bar), 'after');
      if (!result.pastedBarIds.length) return;
      if (activePreviewEditSession) applyPreviewEditDraft(result.song);
      else commitPreviewBarBatchSong(result.song, sourceSong);
      setPreviewSelectedBars(result.pastedBarIds.map(barId => ({
        previewIdentity: activePreviewIdentity, sectionId: anchor.sectionId, barId
      })));
      toast.success(language === 'zh' ? `已重複 ${located.length} 小節` : `Duplicated ${located.length} bar(s)`, { id: 'preview-clipboard' });
    };
    window.addEventListener('keydown', editSelectedBars, true);
    return () => window.removeEventListener('keydown', editSelectedBars, true);
  }, [activePreviewEditSession, activePreviewIdentity, activePreviewSelectedBars, applyPreviewEditDraft,
    canOpenEditor, commitPreviewBarBatchSong, deletePreviewBars, getPreviewBatchSong,
    isKeyboardShortcutsOpen, isLoadingCloudWorkspace, isLyricsMode, isPerformanceMode,
    isSheetView, isSwitchingLibrary, language]);

  React.useEffect(() => {
    const handlePreviewEndingShortcut = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented
        || !canOpenEditor
        || isLyricsMode
        || !event.altKey
        || event.metaKey
        || event.ctrlKey
        || event.shiftKey
        || event.isComposing
        || isEditableKeyboardTarget(event.target)
        || (event.target instanceof Element && Boolean(event.target.closest('[data-drummer-mode]')))
      ) {
        return;
      }
      const digit = getEndingShortcutDigit(event.key, event.code);
      if (!digit) return;

      const sourceSong = getPreviewBatchSong();
      if (!sourceSong) return;
      const fallbackTarget = activePreviewSelectedBars.length > 0
        ? null
        : getActivePreviewBarTarget(sourceSong);
      const targets = getPreviewBatchTargets(fallbackTarget);
      if (targets.length === 0) return;

      event.preventDefault();
      const nextSong = setEndingForBars(sourceSong, targets, digit, 'toggle-digit');
      commitPreviewBarBatchSong(nextSong, sourceSong);
      setPreviewBarContextMenu(null);
    };

    window.addEventListener('keydown', handlePreviewEndingShortcut, true);
    return () => window.removeEventListener('keydown', handlePreviewEndingShortcut, true);
  }, [
    activePreviewSelectedBars.length,
    canOpenEditor,
    commitPreviewBarBatchSong,
    getActivePreviewBarTarget,
    getPreviewBatchSong,
    getPreviewBatchTargets,
    isLyricsMode
  ]);

  React.useEffect(() => {
    if (!previewBarContextMenu) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const menuElement = previewBarMenuRef.current;
    const focusFrame = window.requestAnimationFrame(() => previewBarMenuRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true }));
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest('[data-preview-bar-batch-menu]')) {
        return;
      }
      setPreviewBarContextMenu(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPreviewBarContextMenu(null);
    };
    document.addEventListener('pointerdown', closeOnOutsidePointer, true);
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener('pointerdown', closeOnOutsidePointer, true);
      window.removeEventListener('keydown', closeOnEscape);
      if (document.activeElement === document.body || menuElement?.contains(document.activeElement)) {
        const target = previousFocus?.isConnected ? previousFocus : document.querySelector<HTMLElement>('[data-preview-chord-capture]');
        target?.focus({ preventScroll: true });
      }
    };
  }, [previewBarContextMenu]);

  const handleElementClick = React.useCallback((sIdx: number, bIdx: number, field: ChordSheetElementField, target?: ChordSheetElementTarget) => {
    clearPendingPreviewSectionAction();
    setPreviewBarContextMenu(null);
    if (field !== 'sectionName') {
      setPreviewSelectedBars([]);
    }
    const editorSong = activeDraftEditorSong ?? activeEditorSong;
    const navigationSong = activeDraftNavigationPreviewSong ?? activeNavigationPreviewSong;
    if (!editorSong || !navigationSong) {
      return;
    }

    const previewSection = navigationSong.sections[sIdx] ?? null;
    const nextSectionId = previewSection?.id ?? null;
    const mappedSectionIndex = nextSectionId
      ? editorSong.sections.findIndex((section) => section.id === nextSectionId)
      : sIdx;
    const nextSectionIndex = mappedSectionIndex >= 0 ? mappedSectionIndex : sIdx;

    const clickedSectionId = nextSectionId ?? editorSong.sections[nextSectionIndex]?.id ?? null;

    skipNextActiveSectionPreviewScrollRef.current = Boolean(
      clickedSectionId && clickedSectionId !== activeSectionId
    );
    setActiveSectionId(clickedSectionId);
    setActiveBar({ sIdx: nextSectionIndex, bIdx });
    const anchorBar = editorSong.sections[nextSectionIndex]?.bars[bIdx];
    const anchorIdentity = target?.previewIdentity ?? getPreviewIdentityForCurrentMode();
    previewSelectionAnchorRef.current = clickedSectionId && anchorBar?.id && anchorIdentity
      ? { previewIdentity: anchorIdentity, sectionId: clickedSectionId, barId: anchorBar.id }
      : null;
    setPreviewMetaEditTarget(null);
    if (!canOpenEditor) {
      return;
    }

    if (sIdx === 0 && bIdx === -1 && (field === 'riff' || field === 'rhythm' || field === 'lower')) {
      const previewIdentity = target?.previewIdentity ?? getPreviewIdentityForCurrentMode();
      if (!previewIdentity) return;
      const mode = field === 'rhythm' ? 'rhythm' : 'jianpu';
      const cursor: PreviewNotationCursor = target?.cursor && target.cursor.kind !== 'chord'
        ? target.cursor : mode === 'rhythm' ? { kind: 'rhythm', cursorUnit: 0 }
        : { kind: 'jianpu', beatIndex: 0, unitIndex: 0, noteIndex: null };
      const anchorKey = `${previewIdentity}|${PICKUP_EDITOR_SECTION_ID}|${PICKUP_EDITOR_BAR_ID}|${mode}|all`;
      const nextTarget: PreviewEditTarget = { kind: 'bar', previewIdentity, sectionId: PICKUP_EDITOR_SECTION_ID,
        barId: PICKUP_EDITOR_BAR_ID, field: mode, cursor, slotIndex: 0, rawChordIndex: null,
        anchorKey, anchorRect: findPreviewAnchorRect(anchorKey) ?? target?.anchorRect
          ?? { left: 16, top: 120, right: 80, bottom: 160, width: 64, height: 40 } };
      setPreviewEditSession(current => openPickupPreviewSession(editorSong, nextTarget, current));
      window.requestAnimationFrame(refreshPreviewEditAnchorRect);
      return;
    }

    if (field === 'sectionName') {
      const previewIdentity = target?.previewIdentity ?? getPreviewIdentityForCurrentMode();
      if (!previewIdentity) return;
      if (bIdx < 0 && target?.sectionId) {
        const section = editorSong.sections.find((candidate) => candidate.id === target.sectionId)
          ?? editorSong.sections[nextSectionIndex];
        if (!section?.id) return;
        const sectionActionTarget: PreviewSectionActionTarget = {
          previewIdentity,
          sectionId: section.id,
          title: section.title,
          anchorKey: target.anchorKey,
          anchorRect: target.anchorRect
        };
        const isClickingOpenSectionActionTarget = previewSectionActionTarget?.previewIdentity === previewIdentity
          && previewSectionActionTarget.sectionId === section.id;
        const shouldRenameSection = target.sectionTitleIntent === 'rename' || isClickingOpenSectionActionTarget;
        setPreviewSectionActionTarget(null);
        if (!shouldRenameSection) {
          if (activePreviewEditSession) commitPreviewEditSession(activePreviewEditSession);
          previewSectionActionTimerRef.current = window.setTimeout(() => {
            previewSectionActionTimerRef.current = null;
            setPreviewSectionActionTarget(sectionActionTarget);
          }, 320);
          return;
        }
        clearPendingPreviewSectionAction();
      }
      if (!hasFinePointer) {
        const proxyInput = mobileWysiwygKeyboardProxyInputRef.current;
        if (proxyInput) {
          proxyInput.setAttribute('inputmode', 'text');
          proxyInput.focus({ preventScroll: true });
        }
      }

      if (activePreviewEditSession) commitPreviewEditSession(activePreviewEditSession);
      const editableSong = ensureSongEditingIds(editorSong);
      const sourceSection = (target?.sectionId
        ? editableSong.sections.find((section) => section.id === target.sectionId)
        : null) ?? editableSong.sections[nextSectionIndex];
      if (!sourceSection?.id) return;
      const splitBar = bIdx >= 0
        ? (target?.barId ? sourceSection.bars.find((bar) => bar.id === target.barId) : null)
          ?? sourceSection.bars[bIdx]
        : null;
      const baseTarget = {
        kind: 'section' as const,
        previewIdentity,
        sectionId: sourceSection.id,
        barId: splitBar?.id ?? sourceSection.bars[0]?.id ?? '',
        field: 'sectionName' as const,
        slotIndex: 0 as const,
        rawChordIndex: null as null,
        anchorKey: target?.anchorKey ?? `${previewIdentity}|${sourceSection.id}|section|sectionName|title`,
        anchorRect: target?.anchorRect ?? { left: 16, top: 16, right: 136, bottom: 50, width: 120, height: 34 }
      };
      let nextSession = createPreviewEditSession({ song: editableSong, target: baseTarget, inputMode: 'letters' });

      if (splitBar?.id) {
        const result = splitSectionAtBar(editableSong, { sectionId: sourceSection.id, barId: splitBar.id });
        if (result.created) {
          nextSession = applyPreviewDraft(nextSession, result.song);
          const anchorKey = `${previewIdentity}|${result.sectionId}|section|sectionName|title`;
          nextSession = retargetPreviewEditSession(nextSession, {
            ...baseTarget,
            sectionId: result.sectionId,
            barId: result.firstBarId ?? '',
            anchorKey,
            anchorRect: findPreviewAnchorRect(anchorKey) ?? baseTarget.anchorRect
          });
          setActiveSectionId(result.sectionId);
        }
      }

      setPreviewEditSession(nextSession);
      window.requestAnimationFrame(refreshPreviewEditAnchorRect);
      return;
    }

    const previewBarForMode = previewSection?.bars[bIdx] ?? null;
    const lowerNotationMode: PreviewNotationMode = field === 'lower' && previewBarForMode?.rhythm?.trim()
      ? 'rhythm'
      : field === 'lower' && previewBarForMode?.riff?.trim()
        ? 'jianpu'
        : lastPreviewNonChordMode;
    const requestedNotationMode: PreviewNotationMode | null = field === 'chords'
      ? 'chords'
      : field === 'rhythm'
        ? 'rhythm'
        : field === 'riff'
          ? 'jianpu'
          : field === 'lower'
            ? lowerNotationMode
            : field === 'marker' || field === 'label' || field === 'annotation'
              ? 'chords'
              : null;
    const previewField: PreviewBarEditField | null = field === 'chords'
      ? 'chords'
      : field === 'rhythm'
        ? 'rhythm'
        : field === 'riff'
          ? 'jianpu'
          : field === 'lower'
            ? lowerNotationMode
            : field === 'marker'
              ? 'symbols'
              : field === 'label' || field === 'annotation'
                ? 'text'
                : null;
    if (previewField && bIdx >= 0) {
      const previewIdentity = target?.previewIdentity ?? getPreviewIdentityForCurrentMode();
      if (previewIdentity) {
        if (requestedNotationMode === 'rhythm' || requestedNotationMode === 'jianpu') {
          rememberPreviewNonChordMode(requestedNotationMode);
        }
        const requestedSlotIndex = target?.slotIndex ?? 0;
        const previewBar = previewSection?.bars[bIdx];
        const tappedSlotIndex = previewField === 'chords' && previewBar
          ? resolvePreviewChordSlotIndex(previewBar, getBeatCount(navigationSong, previewBar), requestedSlotIndex)
          : requestedSlotIndex;
        setPreviewEditSession((current) => {
          const currentDraft = current?.previewIdentity === previewIdentity ? current : null;
          const editableSong = currentDraft ? currentDraft.draftSong : ensureSongEditingIds(editorSong);
          const sectionById = target?.sectionId
            ? editableSong.sections.find((section) => section.id === target.sectionId)
            : null;
          const editableSection = sectionById
            ?? editableSong.sections.find((section) => section.id === nextSectionId)
            ?? editableSong.sections[nextSectionIndex];
          const editableBar = (target?.barId
            ? editableSection?.bars.find((bar) => bar.id === target.barId)
              ?? editableSong.sections.flatMap((section) => section.bars).find((bar) => bar.id === target.barId)
            : null)
            ?? editableSection?.bars[bIdx];
          const actualSection = editableBar
            ? editableSong.sections.find((section) => section.bars.some((bar) => bar.id === editableBar.id))
            : null;
          if (!actualSection?.id || !editableBar?.id) return current;

          const editableBeatCount = getBeatCount(editableSong, editableBar);
          const slotIndex = requestedNotationMode === 'chords'
            ? resolvePreviewChordSlotIndex(editableBar, editableBeatCount, tappedSlotIndex)
            : 0;
          const lowerBeatIndex = field === 'lower' && target?.slotIndex !== null && target?.slotIndex !== undefined
            ? Math.max(0, Math.min(editableBeatCount - 1, target.slotIndex))
            : null;
          const lowerBeatUnit = lowerBeatIndex !== null
            ? lowerBeatIndex * Math.max(1, parseTimeSignature(getEffectiveTimeSignature(editableBar.timeSignature, editableSong.timeSignature)).beatUnits)
            : null;
          const rawChordIndex = requestedNotationMode === 'chords'
            ? getChordBeatSlots(editableBar, editableBeatCount)[slotIndex]?.rawChordIndex ?? null
            : null;
          const cursor: PreviewNotationCursor = requestedNotationMode === 'rhythm'
            ? target?.cursor?.kind === 'rhythm'
              ? target.cursor
              : lowerBeatUnit !== null
                ? { kind: 'rhythm', cursorUnit: lowerBeatUnit }
                : { kind: 'rhythm', ...getDefaultRhythmCursor(editableSong, { sectionId: actualSection.id, barId: editableBar.id }) }
            : requestedNotationMode === 'jianpu'
              ? target?.cursor?.kind === 'jianpu'
                ? target.cursor
                : lowerBeatIndex !== null
                  ? { kind: 'jianpu', beatIndex: lowerBeatIndex, unitIndex: 0, noteIndex: null }
                  : {
                    kind: 'jianpu',
                    ...getDefaultJianpuCursor(editableSong, { sectionId: actualSection.id, barId: editableBar.id })
                  }
              : {
                  kind: 'chord',
                  slotIndex,
                  rawChordIndex,
                  ...(target?.cursor?.kind === 'chord' ? {
                    orderedIndex: target.cursor.orderedIndex, auditionOffset: target.cursor.auditionOffset,
                    editOffset: target.cursor.auditionOffset === 0.25 || target.cursor.auditionOffset === 0.5 || target.cursor.auditionOffset === 0.75
                      ? target.cursor.auditionOffset
                      : target.cursor.editOffset
                  } : {})
                };
          const fallbackNotationAnchorKey = requestedNotationMode && requestedNotationMode !== 'chords'
            ? `${previewIdentity}|${actualSection.id}|${editableBar.id}|${requestedNotationMode}|all`
            : null;
          const incomingAnchorIsLowerLane = Boolean(target?.anchorKey.includes('|lower|'));
          const anchorKey = requestedNotationMode === 'chords'
            ? makePreviewTargetAnchorKey(previewIdentity, actualSection.id, editableBar.id, slotIndex)
            : !incomingAnchorIsLowerLane && target?.anchorKey
              ? target.anchorKey
              : fallbackNotationAnchorKey ?? `${previewIdentity}|${actualSection.id}|${editableBar.id}|${requestedNotationMode}|all`;
          const initialCursorByMode = {
            chords: cursor.kind === 'chord'
              ? cursor
              : { kind: 'chord' as const, slotIndex: 0, rawChordIndex: getChordBeatSlots(editableBar, editableBeatCount)[0]?.rawChordIndex ?? null },
            rhythm: cursor.kind === 'rhythm'
              ? cursor
              : { kind: 'rhythm' as const, ...getDefaultRhythmCursor(editableSong, { sectionId: actualSection.id, barId: editableBar.id }) },
            jianpu: cursor.kind === 'jianpu'
              ? cursor
              : { kind: 'jianpu' as const, ...getDefaultJianpuCursor(editableSong, { sectionId: actualSection.id, barId: editableBar.id }) }
          };
          const nextTarget = {
            kind: 'bar' as const,
            previewIdentity,
            sectionId: actualSection.id,
            sectionOccurrence: target?.sectionOccurrence ?? 0,
            barId: editableBar.id,
            field: previewField,
            slotIndex,
            rawChordIndex,
            cursor,
            anchorKey,
            anchorRect: findPreviewAnchorRect(anchorKey, target?.sectionOccurrence ?? 0) ?? target?.anchorRect ?? {
              left: 16, top: 16, right: 32, bottom: 32, width: 16, height: 16
            }
          };
          if (currentDraft) {
            const sameBar = currentDraft.target.kind === 'bar'
              && currentDraft.target.sectionId === actualSection.id
              && currentDraft.target.barId === editableBar.id;
            const retargeted = retargetPreviewEditSession(currentDraft, nextTarget);
            return sameBar ? retargeted : { ...retargeted, cursorByMode: initialCursorByMode };
          }
          return createPreviewEditSession({
                song: editableSong,
                target: nextTarget,
                notationMode: requestedNotationMode ?? 'chords',
                chordInputMode: preferredChordInputMode ?? (navigationSong.showNashvilleNumbers ? 'nashville' : 'letters'),
                cursorByMode: initialCursorByMode
              });
        });
        return;
      }
    }

  }, [activeDraftEditorSong, activeDraftNavigationPreviewSong, activeEditorSong, activeNavigationPreviewSong, activePreviewEditSession, activeSectionId, canOpenEditor, clearPendingPreviewSectionAction, commitPreviewEditSession, findPreviewAnchorRect, getPreviewIdentityForCurrentMode, hasFinePointer, lastPreviewNonChordMode, makePreviewTargetAnchorKey, previewEditorDeviceLayout, previewSectionActionTarget, refreshPreviewEditAnchorRect, rememberPreviewNonChordMode, preferredChordInputMode]);

  const handleMetaClick = React.useCallback((field: ChordSheetMetaField, meta: ChordSheetElementClickMeta, pairLyrics = false) => {
    if (pairLyrics && !canPairLyrics) return;
    if (!canOpenEditor && !(field === 'metadata' && canArrangeJoinedSetlist)) {
      return;
    }

    if (previewEditSession?.dirty) {
      pendingPreviewTransitionRef.current = () => {
        const previewIdentity = getPreviewIdentityForCurrentMode();
        const anchorKey = meta.anchorKey ?? getChordSheetMetaAnchorKey(previewIdentity, field);
        const anchorRect = meta.anchorRect ?? findPreviewAnchorRect(anchorKey);
        if (!anchorRect) return;
        if (!hasFinePointer && (field === 'title' || field === 'credits' || field === 'tempo' || field === 'timeSignature')) {
          const proxyInput = mobileWysiwygKeyboardProxyInputRef.current;
          proxyInput?.focus({ preventScroll: true });
        }
        setPreviewEditSession(null);
        setPreviewMetaEditTarget({ field, anchorKey, anchorRect, previewIdentity, pairLyrics, pairingScope });
      };
      setIsPreviewEditExitPromptOpen(true);
      return;
    }
    if (previewEditSession) {
      setPreviewEditSession(null);
    }

    // iOS only opens the software keyboard when focus happens inside the
    // original touch/click gesture. The real WYSIWYG input mounts after state
    // changes, so prime the keyboard with a tiny proxy input first and then let
    // PreviewWysiwygEditor move focus to the actual field.
    if (!hasFinePointer && (field === 'title' || field === 'credits' || field === 'tempo' || field === 'timeSignature')) {
      const proxyInput = mobileWysiwygKeyboardProxyInputRef.current;
      if (proxyInput) {
        proxyInput.setAttribute('inputmode', field === 'tempo' || field === 'timeSignature' ? 'numeric' : 'text');
        proxyInput.value = '';
        proxyInput.focus({ preventScroll: true });
        try {
          proxyInput.setSelectionRange(0, 0);
        } catch {
          // Some mobile browsers reject selection changes on non-text modes.
        }
      }
    }

    const previewIdentity = getPreviewIdentityForCurrentMode();
    const anchorKey = meta.anchorKey ?? getChordSheetMetaAnchorKey(previewIdentity, field);
    const anchorRect = meta.anchorRect ?? findPreviewAnchorRect(anchorKey);
    if (!anchorRect) {
      return;
    }

    setPreviewMetaEditTarget({
      field,
      pairLyrics,
      pairingScope,
      anchorKey,
      anchorRect,
      previewIdentity
    });
  }, [canArrangeJoinedSetlist, canOpenEditor, canPairLyrics, pairingScope, findPreviewAnchorRect, getPreviewIdentityForCurrentMode, hasFinePointer, previewEditSession]);

  const openJoinedSongSettings = useStableEvent((meta: ChordSheetElementClickMeta) => handleMetaClick('metadata', meta));
  const toggleChartLyrics = useStableEvent((enabled: boolean, scope: string) => {
    if (!canPairLyrics || scope !== pairingScope || !activeEditorSong) return;
    const current = activePreviewEditSession?.draftSong ?? activeEditorSong;
    const next = { ...current, chartLyrics: { ...current.chartLyrics, enabled } };
    if (activePreviewEditSession) applyPreviewEditDraft(next);
    else if (isSetlistMode && selectedSetlistSong && canEditSelectedSetlistContent) {
      handleUpdateSetlistSong(selectedSetlistSong.id, entry => ({ ...entry, songData: cloneSong(normalizeSongBars(next)) }));
    } else if (!isSetlistMode) handleSongChange(next);
  });
  const lyricsToolbar = (button: React.ReactElement) => <LyricsToolbar key={pairingScope} zh={language === 'zh'}
    song={activePreviewEditSession?.draftSong ?? activeNavigationPreviewSong}
    onToggle={canPairLyrics ? enabled => toggleChartLyrics(enabled, pairingScope) : undefined}
    onPair={canPairLyrics ? anchor => handleMetaClick('metadata', { anchorKey: 'toolbar-pair-lyrics', anchorRect: anchor.getBoundingClientRect() }, true) : undefined}>
    {button}
  </LyricsToolbar>;

  // In setlist mode the preview stacks every song. Clicking a section/chord of a
  // song that isn't the currently focused one should (1) switch the focused
  // setlist song and (2) jump the editor to that exact section/bar — mirroring
  // the same-song behaviour of handleElementClick. The song switch is async, so
  // we stash the target and let the effect below apply the focus once it lands.
  const handleSetlistElementClick = useStableEvent((
    itemId: string,
    previewSong: Song,
    sIdx: number,
    bIdx: number,
    field: ChordSheetElementField,
    target?: ChordSheetElementTarget
  ) => {
    if (itemId === selectedSetlistSong?.id) {
      handleElementClick(sIdx, bIdx, field, target);
      return;
    }

    pendingSetlistElementFocusRef.current = {
      itemId,
      sectionId: previewSong.sections[sIdx]?.id ?? null,
      sIdx,
      bIdx,
      field,
      target
    };
    setPreviewMetaEditTarget(null);
    handleSelectSetlistSong(itemId);
  });

  const handleScrollPreviewToTop = React.useCallback(() => {
    const scrollRoot = previewRef.current;
    if (!scrollRoot) return;
    scrollRoot.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Phone reading: scrolling down tucks the second top-bar row away; scrolling up brings it back.
  const [phoneToolbarTucked, setPhoneToolbarTucked] = useState(false);
  const phoneToolbarScrollRef = React.useRef({ anchor: 0, tucked: false, enabled: false });
  phoneToolbarScrollRef.current.enabled = isPhoneViewport && !activePreviewEditSession;
  useEffect(() => {
    if (phoneToolbarScrollRef.current.enabled) return;
    phoneToolbarScrollRef.current.tucked = false;
    setPhoneToolbarTucked(false);
  }, [isPhoneViewport, activePreviewEditSession]);
  // The tools row floats over the chart (see index.css) so tucking it never resizes the preview.
  const phoneToolbarOverlay = isPhoneViewport && isSheetView && !isLyricsWorkspace && !isLyricsMode;
  const revealPhoneToolbar = React.useCallback(() => {
    const toolbar = phoneToolbarScrollRef.current;
    if (!toolbar.tucked) return;
    toolbar.tucked = false;
    toolbar.anchor = previewRef.current?.scrollTop ?? 0;
    setPhoneToolbarTucked(false);
  }, []);
  const handlePreviewScroll = React.useCallback((event: React.UIEvent<HTMLDivElement>) => {
    if (previewPinchActiveRef.current) return;
    const top = event.currentTarget.scrollTop;
    const shouldShow = top > 240;
    setShowPreviewBackToTop((prev) => (prev === shouldShow ? prev : shouldShow));
    const toolbar = phoneToolbarScrollRef.current;
    if (toolbar.enabled) {
      // Follow the scroll in its current direction; flip only after a deliberate 24px turn.
      if (toolbar.tucked ? top > toolbar.anchor : top < toolbar.anchor) toolbar.anchor = top;
      const root = event.currentTarget;
      const atBottom = root.scrollHeight - root.clientHeight - top < 8;
      const tucked = top < 40 || atBottom ? false : toolbar.tucked ? top - toolbar.anchor > -24 : top - toolbar.anchor > 24;
      if (tucked !== toolbar.tucked) {
        toolbar.tucked = tucked;
        toolbar.anchor = top;
        setPhoneToolbarTucked(tucked);
      }
    }
    refreshPreviewEditAnchorRect();
  }, [refreshPreviewEditAnchorRect]);

  // Clicking the empty "+" slot after a section's last bar in the preview adds a
  // new bar to that section (works in both song-library and setlist modes).
  const handleAddBarToSection = React.useCallback((previewSIdx: number) => {
    const canEdit = isSetlistMode ? canEditSelectedSetlistContent : canEditTeamSongs;
    if (!canEdit || !activeEditorSong || !activeNavigationPreviewSong) {
      return;
    }

    const previewSection = activeNavigationPreviewSong.sections[previewSIdx] ?? null;
    const nextSectionId = previewSection?.id ?? null;
    const mappedIndex = nextSectionId
      ? activeEditorSong.sections.findIndex((section) => section.id === nextSectionId)
      : previewSIdx;
    const targetIndex = mappedIndex >= 0 ? mappedIndex : previewSIdx;
    const targetSection = activeEditorSong.sections[targetIndex];
    if (!targetSection) {
      return;
    }

    const newBarIndex = targetSection.bars.length;
    const newBar = { chords: [] as string[] };
    const nextSections = activeEditorSong.sections.map((section, index) => (
      index === targetIndex ? { ...section, bars: [...section.bars, newBar] } : section
    ));
    const nextSong = { ...activeEditorSong, sections: nextSections };

    if (isSetlistMode) {
      handleSetlistSongContentChange(nextSong);
    } else {
      handleSongChange(nextSong);
    }

    setPreviewMetaEditTarget(null);

    setActiveSectionId(nextSectionId ?? targetSection.id ?? null);
    setActiveBar({ sIdx: targetIndex, bIdx: newBarIndex });


  }, [activeEditorSong, activeNavigationPreviewSong, canEditSelectedSetlistContent, canEditTeamSongs, handleSetlistSongContentChange, handleSongChange, isSetlistMode]);

  const handleBarLabelLaneChange = React.useCallback((previewSIdx: number, previewBIdx: number, lane: BarLabelLane) => {
    const canEdit = isSetlistMode ? canEditSelectedSetlistContent : canEditTeamSongs;
    const editableSong = activePreviewEditSession?.draftSong ?? activeEditorSong;
    const navigationSong = activeDraftNavigationPreviewSong ?? activeNavigationPreviewSong ?? editableSong;
    if (!canEdit || !editableSong || !navigationSong) {
      return;
    }

    const previewSection = navigationSong.sections[previewSIdx] ?? null;
    const previewBar = previewSection?.bars[previewBIdx] ?? null;
    const sectionIndex = previewSection?.id
      ? editableSong.sections.findIndex((section) => section.id === previewSection.id)
      : previewSIdx;
    const editableSection = editableSong.sections[sectionIndex >= 0 ? sectionIndex : previewSIdx];
    if (!editableSection) {
      return;
    }

    const barIndex = previewBar?.id
      ? editableSection.bars.findIndex((bar) => bar.id === previewBar.id)
      : previewBIdx;
    if (barIndex < 0 || !editableSection.bars[barIndex]) {
      return;
    }

    const editableBar = editableSection.bars[barIndex];
    const defaultLane: BarLabelLane = barIndex === 0
      && editableSection.title.trim()
      && editableBar.rhythm?.trim()
      && editableBar.riff?.trim()
      && !editableBar.timeSignature
        ? 'rhythm'
        : 'riff';
    const currentLane: BarLabelLane = editableBar.labelLane === 'rhythm'
      ? 'rhythm'
      : editableBar.labelLane === 'riff'
        ? 'riff'
        : defaultLane;
    if (currentLane === lane) {
      return;
    }

    const nextSections = editableSong.sections.map((section, sIdx) => (
      sIdx === (sectionIndex >= 0 ? sectionIndex : previewSIdx)
        ? {
            ...section,
            bars: section.bars.map((bar, bIdx) => (
              bIdx === barIndex ? { ...bar, labelLane: lane } : bar
            ))
          }
        : section
    ));
    const nextSong = { ...editableSong, sections: nextSections };

    setPreviewMetaEditTarget(null);
    setActiveSectionId(editableSection.id ?? previewSection?.id ?? null);
    setActiveBar({ sIdx: sectionIndex >= 0 ? sectionIndex : previewSIdx, bIdx: barIndex });

    if (activePreviewEditSession) {
      applyPreviewEditDraft(nextSong, { mergeKey: `label-lane:${editableSection.id ?? sectionIndex}:${editableSection.bars[barIndex].id ?? barIndex}` });
      return;
    }

    if (isSetlistMode) {
      handleSetlistSongContentChange(nextSong);
    } else {
      handleSongChange(nextSong);
    }
  }, [activeDraftNavigationPreviewSong, activeEditorSong, activeNavigationPreviewSong, activePreviewEditSession, applyPreviewEditDraft, canEditSelectedSetlistContent, canEditTeamSongs, handleSetlistSongContentChange, handleSongChange, isSetlistMode]);

  const handleAddSectionAfterPreviewSection = React.useCallback((previewSIdx: number) => {
    const canEdit = isSetlistMode ? canEditSelectedSetlistContent : canEditTeamSongs;
    const previewIdentity = getPreviewIdentityForCurrentMode();
    if (!canEdit || !activeEditorSong || !activeNavigationPreviewSong || !previewIdentity) {
      return;
    }

    const previewSection = activeNavigationPreviewSong.sections[previewSIdx] ?? null;
    const sourceSectionId = previewSection?.id ?? null;
    const editableSong = ensureSongEditingIds(activeEditorSong);
    const targetIndex = sourceSectionId
      ? editableSong.sections.findIndex((section) => section.id === sourceSectionId)
      : previewSIdx;
    const sourceSection = editableSong.sections[targetIndex >= 0 ? targetIndex : previewSIdx];
    if (!sourceSection?.id) {
      return;
    }

    const result = insertSectionAfter(editableSong, sourceSection.id);
    if (!result.created) {
      return;
    }

    const anchorKey = `${previewIdentity}|${result.sectionId}|section|sectionName|title`;
    const sectionTarget = {
      kind: 'section' as const,
      previewIdentity,
      sectionId: result.sectionId,
      barId: result.firstBarId ?? '',
      field: 'sectionName' as const,
      slotIndex: 0 as const,
      rawChordIndex: null as null,
      anchorKey,
      anchorRect: findPreviewAnchorRect(anchorKey) ?? { left: 16, top: 16, right: 136, bottom: 50, width: 120, height: 34 }
    };
    const nextSession = applyPreviewDraft(
      createPreviewEditSession({ song: editableSong, target: sectionTarget, inputMode: 'letters' }),
      result.song
    );

    setPreviewMetaEditTarget(null);
    setPreviewSectionActionTarget(null);
    setActiveSectionId(result.sectionId);
    setActiveBar(null);
    setPreviewEditSession(nextSession);
    window.requestAnimationFrame(() => window.requestAnimationFrame(refreshPreviewEditAnchorRect));
  }, [activeEditorSong, activeNavigationPreviewSong, canEditSelectedSetlistContent, canEditTeamSongs, findPreviewAnchorRect, getPreviewIdentityForCurrentMode, isSetlistMode, refreshPreviewEditAnchorRect]);

  const editingSetlistMetadata = isSetlistMode && canEditSelectedSetlistContent
    && previewMetaEditTarget?.field === 'metadata';
  const fullSongSettings = !isSetlistMode || editingSetlistMetadata;
  const previewEditorSong = editingSetlistMetadata && activeEditorSong && activeSetlistPreviewSong
    ? { ...activeEditorSong, references: activeSetlistPreviewSong.references, barRowCount: activeSetlistPreviewSong.barRowCount }
    : activeEditorSong;

  const handlePreviewWysiwygEditorChange = (nextSong: Song) => {
    if (previewMetaEditTarget?.pairLyrics || nextSong.chartLyrics !== previewEditorSong?.chartLyrics) {
      if (!canPairLyrics || previewMetaEditTarget?.pairingScope !== pairingScope) return;
    }
    if (editingSetlistMetadata && selectedSetlistSong && activeEditorSong && previewEditorSong) {
      // Keep performance key, local/personal capo and section order on the entry.
      const edited = applySetlistMetadataEdit(activeEditorSong, previewEditorSong, nextSong);
      handleUpdateSetlistSong(selectedSetlistSong.id, current => ({
        ...current, songData: cloneSong(normalizeSongBars(edited))
      }));
    } else if (isSetlistMode) {
      handleSetlistSongContentChange(nextSong);
    } else {
      handleSongChange(nextSong);
    }
  };

  const previewSheet = React.useMemo(() => {
    if (!hasSongs) {
      return (
        <div className="flex h-[720px] w-[794px] max-w-full items-center justify-center bg-white px-8 text-center shadow-sm">
          <div className="max-w-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <Music2 size={24} />
            </div>
            <h2 className="mt-5 text-xl font-bold text-gray-900">
              {language === 'zh' ? '這個團隊還沒有歌曲' : 'This team has no songs yet'}
            </h2>
            <p className="mt-2 text-sm leading-6 text-gray-500">
              {language === 'zh'
                ? '從左側歌曲庫新增第一首歌，或切回個人區整理後再轉存到團隊。'
                : 'Add the first song from the library sidebar, or switch back to your personal workspace and copy songs into the team.'}
            </p>
            {canEditTeamSongs ? (
              <button
                type="button"
                onClick={handleCreateSong}
                className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-indigo-500"
              >
                <Plus size={16} />
                <span>{copy.newSong}</span>
              </button>
            ) : null}
          </div>
        </div>
      );
    }

    if (isLyricsMode && song) {
      return <LyricsSheet key={song.id} song={song} language={language}
        onChange={canOpenEditor ? handleSongChange : undefined}
        reading={isLyricsReading} onReadingChange={setIsLyricsReading} />;
    }

    const renderedSong = (activePreviewEditSession && activeDraftNavigationPreviewSong
      ? activeDraftNavigationPreviewSong
      : activeNavigationPreviewSong ?? song) as StoredSong;

    return (
      <RecoveryBoundary label="譜面預覽"><PersonalChordSheet
        notesOpen={isHandwriting} onNotesOpenChange={setIsHandwriting}
        noteOwner={authenticatedUser?.id} noteSongId={song.id} notesActive={!isPerformanceMode && !activePreviewEditSession}
        song={renderedSong}
        practiceTuning={chartTuning}
        readerAudition={!isPerformanceMode && !isHandwriting}
        songMapEditor={canEditTeamSongs && !activePreviewEditSession ? {
          scope: 'library', fallback: sectionSongMap(song.sections), sections: sectionSongMap(song.sections),
          onSave: songMap => handleSongChange({ ...song, songMap }),
        } : undefined}
        lastEditedAt={savedChartEditedAt(song.id)}
        language={language}
        currentKey={renderedSong.currentKey}
        showWrittenKeyInMetadata={!isSetlistMode}
        timingControls={chartTiming}
        onReviewEdit={chartTiming ? editSheetReview : undefined}
        onElementClick={canOpenEditor ? handleElementClick : undefined}
        onMetaClick={canOpenEditor ? handleMetaClick : undefined}
        onAddBarClick={canEditTeamSongs && !activePreviewEditSession ? handleAddBarToSection : undefined}
        onAddSectionAfterClick={canEditTeamSongs && !activePreviewEditSession ? handleAddSectionAfterPreviewSection : undefined}
        onBarLabelLaneChange={canEditTeamSongs ? handleBarLabelLaneChange : undefined}
        highlightedSectionIds={highlightedSectionIds}
        activeSectionId={activePreviewEditSession ? activeSectionId : null}
        activeBar={activePreviewEditSession ? activeBar : null}
        previewEditing={Boolean(activePreviewEditSession)}
        activePreviewNotationTarget={activePreviewNotationTarget}
        selectedPreviewBars={activePreviewSelectedBars}
        onPreviewBarMetaClick={canOpenEditor ? handlePreviewBarMetaClick : undefined}
        onPreviewBarContextMenu={canOpenEditor ? handlePreviewBarContextMenu : undefined}
        previewIdentity={song.id}
        onSectionReorder={canEditTeamSongs ? handlePreviewSectionReorder : undefined}
      /></RecoveryBoundary>
    );
  }, [chartTiming, editSheetReview, chartTuning, authenticatedUser?.id, isPerformanceMode, isHandwriting, savedChartEditedAt, activeBar, activeDraftNavigationPreviewSong, activeNavigationPreviewSong, activePreviewEditSession, activePreviewNotationTarget, activePreviewSelectedBars, activeSectionId, canEditTeamSongs, canOpenEditor, copy.newSong, handleAddBarToSection, handleAddSectionAfterPreviewSection, handleBarLabelLaneChange, handleCreateSong, handleElementClick, handleMetaClick, handlePreviewBarContextMenu, handlePreviewBarMetaClick, handlePreviewSectionReorder, hasSongs, highlightedSectionIds, isLyricsMode, isLyricsReading, handleSongChange, language, song]);

  // Stable dispatchers read the latest committed permissions, selection and handlers.
  const handleLibraryRowAction = useStableEvent((action: SongLibraryAction, id: string) => {
    switch (action) {
      case 'select':
        if (mobileLongPressTriggeredRef.current) {
          mobileLongPressTriggeredRef.current = false;
          return;
        }
        handleSelectSong(id);
        break;
      case 'duplicate': handleDuplicateSong(id); break;
      case 'share': {
        const target = userLibrarySongs.find(item => item.id === id);
        if (target) void handleShareLibrarySongs(target);
        break;
      }
      case 'delete': void moveSongsToTrash([id]); break;
      case 'sync-team': void handleSyncPersonalSongFromTeam(id); break;
      case 'copy-to-team': void handleOpenTeamSongImport([id]); break;
      case 'copy-to-personal': void handleCopyTeamSongToPersonal(id); break;
      case 'toggle-selection': handleToggleSongBulkSelection(id); break;
      case 'toggle-favorite': libraryPreferences.toggleFavorite(id); break;
    }
  });
  const handleLibraryRowTitleChange = useStableEvent(handleSongListTitleChange);
  const handleLibraryRowTitleCommit = useStableEvent((id: string, title: string) => {
    setLibraryTitleEditingSongId(null);
    handleSongListTitleCommit(id, title);
  });
  const handleLibraryRowTouchStart = useStableEvent((id: string, event: React.TouchEvent<HTMLElement>) => {
    handleMobileLongPressStart('song', id, event);
  });
  const handleLibraryRowTouchMove = useStableEvent(handleMobileLongPressMove);
  const handleLibraryRowTouchEnd = useStableEvent((event: React.TouchEvent<HTMLElement>) => {
    if (mobileLongPressTriggeredRef.current) event.preventDefault();
    handleMobileLongPressEnd();
  });
  const handleLibraryRowTouchCancel = useStableEvent(handleMobileLongPressEnd);

  const setlistBasePreviewSongs = React.useMemo(() => {
    if (!effectiveSelectedSetlist || setlistSongsWithSource.length === 0) {
      return [];
    }

    return setlistSongsWithSource.map(({ item, sourceSong }) => {
      const previewSong = {
        ...applySetlistSongOverrides(
          setlistEditableSongs.get(item.id) ?? item.songData ?? sourceSong,
          effectiveSelectedSetlist,
          item,
          setlistCapoResolutionOptions,
          sourceSong
        ),
        ...(isJoinedSetlist && joinedSetlistBarNumberMode
          ? { barNumberMode: joinedSetlistBarNumberMode }
          : {}),
      };

      return {
        item,
        song: performanceRows?.[item.id]?.version ? applySongVersionText(previewSong, performanceRows[item.id].version) : previewSong, libraryMap: sourceSong.songMap
      };
    });
  }, [
    effectiveSelectedSetlist, performanceRows,
    isJoinedSetlist,
    joinedSetlistBarNumberMode,
    setlistCapoResolutionOptions,
    setlistEditableSongs,
    setlistSongsWithSource
  ]);

  // Selection changes only interaction state. Reuse the prepared charts until
  // song content or display settings change; only an active draft overrides one.
  const setlistPreviewSongs = React.useMemo(() => setlistBasePreviewSongs.map(entry => {
    const isSelected = entry.item.id === selectedSetlistSong?.id;
    return {
      ...entry,
      isSelected,
      song: isSelected && activePreviewEditSession && activeDraftNavigationPreviewSong
        ? activeDraftNavigationPreviewSong : entry.song,
    };
  }), [setlistBasePreviewSongs, selectedSetlistSong?.id, activePreviewEditSession, activeDraftNavigationPreviewSong]);

  const liveDrummerSession = React.useMemo(() => {
    if (!drummerSession) return null;
    if (effectiveSelectedSetlist?.id !== drummerSession.id) return { ...drummerSession, entries: [] };
    const savedList = isJoinedSetlist ? effectiveSelectedSetlist : savedSetlists.find(list => list.id === drummerSession.id);
    const savedEntries = new Map(savedList?.songs.map(item => [item.id, item]));
    const savedSources = new Map((isJoinedSetlist ? songs : savedSongs).map(song => [song.id, song]));
    return { ...drummerSession, name: effectiveSelectedSetlist.name,
      entries: setlistPreviewSongs.map(({ item, song }) => {
        const savedEntry = savedEntries.get(item.id);
        const savedChart = savedEntry && (savedEntry.songData ?? savedSources.get(savedEntry.songId));
        return { id: item.id, song, savedTempo: savedChart?.tempo ?? null };
      }) };
  }, [drummerSession, effectiveSelectedSetlist, isJoinedSetlist, savedSetlists, savedSongs, setlistPreviewSongs, songs]);

  const saveDrummerTempo = useStableEvent(async (entryId: string, value: number) => {
    const listId = drummerSession?.id;
    const entry = setlistSongsWithSource.find(({ item }) => item.id === entryId);
    const tempo = normalizeTempoBpm(value);
    const unavailable = language === 'zh' ? '這首歌的編輯權限或歌單已變更。' : 'This song or your access to the setlist has changed.';
    if (!canEditSelectedSetlistTempo || !listId || selectedSetlist?.id !== listId || entry?.item.setlistId !== listId) {
      throw new Error(unavailable);
    }
    if (tempo === undefined || value < MIN_TEMPO_BPM || value > MAX_TEMPO_BPM) {
      throw new Error(language === 'zh' ? '請輸入 20–400 BPM。' : 'Enter 20–400 BPM.');
    }
    if (canArrangeJoinedSetlist) {
      await handleSetlistSongTempoChange(entryId, tempo);
      return;
    }
    if (historyForwardBusy || globalHistory.busy || libraryTransitionOwnerRef.current) {
      throw new Error(language === 'zh' ? '請等目前的操作完成後再儲存。' : 'Wait for the current operation to finish before saving.');
    }

    const previousPersistence = workspacePersistenceInFlightRef.current;
    const scope = historyScope;
    const release = beginCloudMutation();
    setHistoryForwardBusy(true);
    try {
      handleSetlistSongTempoChange(entryId, tempo, { updateWorkspace: true });
      setPreviewEditSession(current => current?.previewIdentity === entryId
        ? applyWorkspaceTempoToPreview(current, tempo) : current);
      await previousPersistence?.catch(() => undefined);
      await waitForWorkspaceStateCommit();
      const latest = historyLive.current;
      const updated = latest.setlists.find(list => list.id === listId)?.songs.find(item => item.id === entryId);
      const chart = updated?.songData ?? latest.songs.find(song => song.id === updated?.songId);
      if (latest.scope !== scope || !updated || chart?.tempo !== tempo) throw new Error(unavailable);
      await persistHistoryBaseline.current(latest.songs, latest.setlists, latest.projects, { manual: true });
    } finally {
      release();
      setHistoryForwardBusy(false);
    }
  });

  const setlistLyricsEntries = React.useMemo(() => setlistSongsWithSource.map(({ item, sourceSong }) => ({
    id: item.id,
    sourceSongId: item.songId,
    song: item.songData ?? sourceSong,
  })), [setlistSongsWithSource]);

  const openDrummerMode = (event?: React.MouseEvent<HTMLButtonElement>) => {
    if (!selectedSetlist || !setlistPreviewSongs.length) return;
    drummerSidebarSnapshot.current = { pinned: isSidebarPinned, hovered: isSidebarHovered, mobileOpen: isMobileNavOpen };
    drummerWorkspaceActive.current = true;
    suppressSidebarHoverUntilMove.current = true;
    setIsMobileActionsSheetOpen(false);
    setActiveReferenceKind(null);
    setIsPerformanceMode(false);
    // Keep the instance/initial selection stable; live entries update below.
    // DrummerMode pins the active playback timing until stop or song change.
    transitionDrummerWorkspace(() => setDrummerSession({
      instanceId: crypto.randomUUID(),
      id: selectedSetlist.id,
      name: selectedSetlist.name,
      initialId: selectedSetlistSong?.id ?? setlistPreviewSongs[0].item.id,
      entries: setlistPreviewSongs.map(({ item, song }) => ({ id: item.id, song: cloneSong(song) })),
    }), false, event?.currentTarget);
  };

  const setlistCount = setlists.length;
  const createSetlistRef = useRef<() => void>(() => {});
  createSetlistRef.current = handleCreateSetlist;
  const setlistPreviewSheet = React.useMemo(() => {
    if (setlistPreviewSongs.length === 0) {
      if (!selectedSetlistId && (!allowDefaultSetlistSelection || setlistCount === 0)) {
        return <section data-no-setlist-selected className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-5 text-center">
          <h2 className="text-lg font-bold text-gray-800">{setlistCount
            ? (language === 'zh' ? '請從列表選擇歌單' : 'Choose a setlist from the list.')
            : (language === 'zh' ? '還沒有歌單' : 'No setlists yet')}</h2>
          <p className="max-w-sm text-sm text-gray-500">{setlistCount
            ? (language === 'zh' ? '選好之後，歌單裡每首歌的譜面會依序顯示在這裡。' : 'Its charts will appear here in order.')
            : (language === 'zh' ? '把服事要唱的歌排成一份歌單，就能統一調整 Key、順序並進入演出模式。' : 'Group the songs for a service to set keys, order and perform them together.')}</p>
          {!setlistCount && canCreateTeamSetlists && <button type="button" className="ui-press mt-1 inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-600 px-4 font-semibold text-white hover:bg-indigo-700"
            onClick={() => createSetlistRef.current()}><Plus size={17} aria-hidden="true"/>{language === 'zh' ? '建立第一份歌單' : 'Create your first setlist'}</button>}
        </section>;
      }
      return null;
    }

    // Setlist lyrics use their own reading viewport, outside the chart canvas.
    if (isLyricsMode) return null;

    return (
      <div className="flex flex-col gap-8">
        {setlistPreviewSongs.map(({ item, isSelected, song: previewSong, libraryMap }, songIndex) => {
          const isInteractive = isSelected && !isPerformanceMode;
          return (
          <div
            key={item.id}
            data-setlist-preview-song-id={item.id}
            className={`w-full transition-shadow duration-200 ${
              // Use a ring (box-shadow) rather than `outline` for the selection
              // frame: iOS WebKit mis-scales `outline` on transform:scale()'d
              // elements, which made this frame the wrong size in iPad landscape.
              // box-shadow scales correctly under the preview's transform.
              isInteractive ? 'ring-2 ring-indigo-300 shadow-[0_0_0_8px_rgba(46,140,94,0.16)]' : 'ring-2 ring-transparent'
            }`}
          >
            <RecoveryBoundary label="譜面預覽"><SetlistPreviewSong
              notesOpen={isHandwriting} onNotesOpenChange={setIsHandwriting}
        noteOwner={authenticatedUser?.id} noteSongId={item.songId} notesActive={isInteractive && !activePreviewEditSession}
              entryId={item.id}
              readerAudition={isInteractive && !isHandwriting}
              song={previewSong}
              practiceTuning={isSelected ? chartTuning : null}
              setlistSongNumber={songIndex + 1}
              songMapEditor={isInteractive && (canEditSelectedSetlistContent || canArrangeJoinedSetlist) && activeSetlistEditableSong && !activePreviewEditSession ? {
                scope: 'setlist', setlistName: selectedSetlist?.name, fallback: getSongMap({ songMap: libraryMap, sections: previewSong.sections }), sections: sectionSongMap(previewSong.sections),
                onSave: setlistSongMap => canArrangeJoinedSetlist
                  ? saveJoinedSetlistSongSettings(item.setlistId, item.id, { setlistSongMap: setlistSongMap ?? null })
                  : handleUpdateSetlistSong(item.id, current => ({
                      ...current, songData: { ...(current.songData ?? activeSetlistEditableSong), setlistSongMap },
                    })),
              } : undefined}
              lastEditedAt={savedChartEditedAt(item.songId, selectedSetlistId ?? undefined, item.id)}
              language={language}
              currentKey={previewSong.currentKey}
              timingControls={isInteractive ? chartTiming : undefined}
              onReviewEdit={isInteractive && chartTiming ? editSheetReview : undefined}
              onSetlistElementClick={canOpenEditor ? handleSetlistElementClick : undefined}
              onMetaClick={isInteractive && canOpenEditor ? handleMetaClick : undefined}
              onSongSettings={isInteractive && canArrangeJoinedSetlist ? openJoinedSongSettings : undefined}
              onAddBarClick={isInteractive && canEditSelectedSetlistContent && !activePreviewEditSession ? handleAddBarToSection : undefined}
              onAddSectionAfterClick={isInteractive && canEditSelectedSetlistContent && !activePreviewEditSession ? handleAddSectionAfterPreviewSection : undefined}
              onBarLabelLaneChange={isInteractive && canEditSelectedSetlistContent ? handleBarLabelLaneChange : undefined}
              highlightedSectionIds={isInteractive ? highlightedSectionIds : EMPTY_PREVIEW_IDS}
              activeSectionId={isInteractive && (activePreviewEditSession) ? activeSectionId : null}
              activeBar={isInteractive && (activePreviewEditSession) ? activeBar : null}
              previewEditing={isInteractive && Boolean(activePreviewEditSession)}
              activePreviewNotationTarget={isInteractive ? activePreviewNotationTarget : null}
              selectedPreviewBars={isInteractive ? activePreviewSelectedBars : EMPTY_PREVIEW_BARS}
              onPreviewBarMetaClick={isInteractive && canOpenEditor ? handlePreviewBarMetaClick : undefined}
              onPreviewBarContextMenu={isInteractive && canOpenEditor ? handlePreviewBarContextMenu : undefined}
              previewIdentity={item.id}
              onSectionReorder={isInteractive && canEditSelectedSetlistContent ? handlePreviewSectionReorder : undefined}
            /></RecoveryBoundary>
          </div>
          );
        })}
      </div>
    );
  }, [setlistCount, canCreateTeamSetlists, chartTiming, editSheetReview, chartTuning, authenticatedUser?.id, isPerformanceMode, isHandwriting, savedChartEditedAt, allowDefaultSetlistSelection, selectedSetlistId, activeBar, activePreviewEditSession, activePreviewNotationTarget, activePreviewSelectedBars, activeSectionId, canArrangeJoinedSetlist, canEditSelectedSetlistContent, canOpenEditor, handleAddBarToSection, handleAddSectionAfterPreviewSection, handleBarLabelLaneChange, handleMetaClick, handlePreviewBarContextMenu, handlePreviewBarMetaClick, handlePreviewSectionReorder, handleSetlistElementClick, highlightedSectionIds, isLyricsMode, isLyricsReading, activeSetlistEditableSong, handleSetlistSongContentChange, language, selectedSetlistSong?.id, setlistPreviewSongs, selectedSetlist?.name, setlistLyricsEntries, isLyricsContinuous, lyricsBookSettings, handleBookLyricsChange, openJoinedSongSettings, saveJoinedSetlistSongSettings]);
  const activePreviewSheet = isSetlistMode ? setlistPreviewSheet : previewSheet;
  const currentPreviewIdentity = isSetlistMode
    ? (selectedSetlistSong?.id ?? null)
    : (song?.id ?? null);

  useEffect(() => {
    lastReaderEdit.current = null;
    setHighlightedSectionIds([]);
    previewSelectionAnchorRef.current = null;
    setActiveBar(null);
    setPreviewMetaEditTarget(null);
    setPreviewSelectedBars([]);
    setPreviewBarContextMenu(null);
    setActiveSectionId(activeEditorSong?.sections[0]?.id ?? null);
  }, [currentPreviewIdentity]);

  useEffect(() => {
    if (previewMetaEditTarget?.pairLyrics && (!canPairLyrics || previewMetaEditTarget.pairingScope !== pairingScope)) {
      setPreviewMetaEditTarget(null);
    }
  }, [canPairLyrics, pairingScope, previewMetaEditTarget]);

  useEffect(() => {
    if (canOpenEditor && !isLyricsMode) return;
    if (!(isSetlistMode && canArrangeJoinedSetlist && previewMetaEditTarget?.field === 'metadata')) {
      setPreviewMetaEditTarget(null);
    }
    setPreviewSelectedBars([]);
    setPreviewBarContextMenu(null);
  }, [canArrangeJoinedSetlist, canOpenEditor, isLyricsMode, isSetlistMode, previewMetaEditTarget?.field]);

  useEffect(() => {
    if (!activePreviewEditSession) return;
    if (activePreviewEditSession.target.kind === 'section') {
      setActiveSectionId(activePreviewEditSession.target.sectionId);
      return;
    }
    const located = findSongBar(activePreviewEditSession.draftSong, activePreviewEditSession.target);
    if (!located) return;
    lastReaderEdit.current = {
      identity: activePreviewEditSession.previewIdentity, sectionIndex: located.sectionIndex,
      barIndex: located.barIndex, barId: activePreviewEditSession.target.barId,
    };
    setActiveSectionId(located.section.id ?? null);
    setActiveBar({ sIdx: located.sectionIndex, bIdx: located.barIndex });
  }, [activePreviewEditSession?.target.barId, activePreviewEditSession?.target.kind, activePreviewEditSession?.target.sectionId]);

  useEffect(() => {
    if (
      !activePreviewEditSession
      || activePreviewEditSession.target.kind !== 'bar'
      || previewEditorDeviceLayout === 'desktop'
    ) {
      return;
    }

    // Touch notation entry is handled entirely by the visual keyboard. Clear any
    // previous text-field focus so iPadOS cannot stack its software keyboard
    // underneath the custom dock.
    mobileWysiwygKeyboardProxyInputRef.current?.blur();
    const activeElement = document.activeElement;
    if (
      activeElement instanceof HTMLInputElement
      || activeElement instanceof HTMLTextAreaElement
      || activeElement instanceof HTMLSelectElement
      || (activeElement instanceof HTMLElement && activeElement.isContentEditable)
    ) {
      activeElement.blur();
    }
  }, [activePreviewEditSession?.notationMode, activePreviewEditSession?.previewIdentity, activePreviewEditSession?.target.barId, activePreviewEditSession?.target.kind, previewEditorDeviceLayout]);

  const phoneBarKeyboardOpen = previewEditorDeviceLayout === 'phone' && isSheetView && !isLyricsMode
    && canOpenEditor && activePreviewEditSession?.target.kind === 'bar';
  usePhoneScoreViewport(phoneBarKeyboardOpen, previewRef);
  usePreviewKeyboardVisibility(
    activePreviewEditSession?.target.kind === 'bar' && canOpenEditor && !isLyricsMode ? activePreviewEditSession.target.anchorKey : null,
    previewRef, previewCanvasRef, sheetRef, refreshPreviewEditAnchorRect, activePreviewEditSession?.target.sectionOccurrence ?? 0
  );

  useEffect(() => {
    if (activePreviewEditSession?.target.kind !== 'section') return;
    const anchor = Array.from(sheetRef.current?.querySelectorAll<HTMLElement>('[data-preview-edit-anchor]') ?? [])
      .find(node => node.dataset.previewEditAnchor === activePreviewEditSession.target.anchorKey);
    anchor?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activePreviewEditSession?.target.anchorKey]);

  useEffect(() => {
    if (isLyricsMode) {
      setPreviewMetaEditTarget(null);
      setIsLyricsReading(true);
      setIsLyricsContinuous(true);
    }
  }, [isLyricsMode, isSetlistMode]);

  // Retarget the preview editor after a cross-song setlist selection resolves.
  useEffect(() => {
    const pending = pendingSetlistElementFocusRef.current;
    if (!pending || !isSetlistMode) {
      return;
    }
    if (selectedSetlistSongId !== pending.itemId || !activeEditorSong) {
      return;
    }

    pendingSetlistElementFocusRef.current = null;

    const sectionIndexById = pending.sectionId
      ? activeEditorSong.sections.findIndex((section) => section.id === pending.sectionId)
      : -1;
    const targetIndex = sectionIndexById >= 0 ? sectionIndexById : pending.sIdx;

    if (pending.target) {
      const section = activeEditorSong.sections[targetIndex];
      const bar = section?.bars[pending.bIdx];
      if (section?.id && bar?.id) {
        const slotIndex = pending.target.slotIndex ?? 0;
        const anchorKey = pending.target.notationMode === 'chords'
          ? makePreviewTargetAnchorKey(pending.itemId, section.id, bar.id, slotIndex)
          : `${pending.itemId}|${section.id}|${bar.id}|${pending.field === 'lower' ? 'lower' : pending.target.notationMode ?? pending.field}|all`;
        window.requestAnimationFrame(() => {
          handleElementClick(targetIndex, pending.bIdx, pending.field, {
            ...pending.target!,
            previewIdentity: pending.itemId,
            sectionId: section.id!,
            barId: bar.id!,
            slotIndex,
            anchorKey,
            anchorRect: findPreviewAnchorRect(anchorKey, pending.target!.sectionOccurrence) ?? pending.target!.anchorRect
          });
        });
        return;
      }
    }

    window.requestAnimationFrame(() => handleElementClick(targetIndex, pending.bIdx, pending.field));
  }, [activeEditorSong, findPreviewAnchorRect, handleElementClick, isSetlistMode, lastPreviewNonChordMode, makePreviewTargetAnchorKey, selectedSetlistSongId]);

  useSetlistPreviewNavigation({
    previewRef,
    enabled: !isPerformanceMode && isSetlistMode && !isLyricsWorkspace,
    // Covering the score pauses observation, not navigation's lifetime. Treating
    // it as a reopened preview would jump back to the song's start on dismissal.
    trackScroll: !isLyricsMode && !previewEditSession && !(isPhoneViewport && isMobileNavOpen),
    selectedSongId: selectedSetlistSongId,
    songCount: setlistPreviewSongs.length,
    skipNextAutoScrollRef: skipNextSetlistPreviewAutoScrollRef,
    preserveSelectionUntilRef: preserveSetlistPreviewSelectionUntilRef,
    gestureActiveRef: previewPinchActiveRef,
    onSelectSong: setSelectedSetlistSongId
  });

  const scheduleLivePreviewScaleCleanup = () => {
    if (previewScaleCleanupFrameRef.current !== null) cancelAnimationFrame(previewScaleCleanupFrameRef.current);
    previewScaleCleanupFrameRef.current = requestAnimationFrame(() => {
      previewScaleCleanupFrameRef.current = null;
      if (!previewPinchActiveRef.current) refreshPreviewEditAnchorRect();
    });
  };

  const applyLivePreviewScale = ({
    scale,
    contentRatioX,
    contentRatioY,
    focalX,
    focalY,
    preserveVerticalPosition = true
  }: {
    scale: number;
    contentRatioX: number;
    contentRatioY: number;
    focalX: number;
    focalY: number;
    preserveVerticalPosition?: boolean;
  }) => {
    const scrollRoot = previewRef.current;
    const canvas = previewCanvasRef.current;
    const sheet = sheetRef.current;
    if (!scrollRoot || !canvas || !sheet) {
      return;
    }

    if (previewScaleCleanupFrameRef.current !== null) {
      window.cancelAnimationFrame(previewScaleCleanupFrameRef.current);
      previewScaleCleanupFrameRef.current = null;
    }

    const rootStyle = getComputedStyle(scrollRoot);
    const paddingLeft = parseFloat(rootStyle.paddingLeft) || 0;
    const paddingTop = parseFloat(rootStyle.paddingTop) || 0;
    const paddingX = paddingLeft + (parseFloat(rootStyle.paddingRight) || 0);
    const paddingY = paddingTop + (parseFloat(rootStyle.paddingBottom) || 0);
    const layout = resolvePreviewZoomLayout({
      width: sheetMetrics.width, height: sheetMetrics.height, scale,
      viewportWidth: Math.max(1, scrollRoot.clientWidth - paddingX),
      viewportHeight: Math.max(1, scrollRoot.clientHeight - paddingY),
      contentRatioX, contentRatioY, focalX: focalX - paddingLeft, focalY: focalY - paddingTop,
      preserveVerticalPosition
    });
    // One layout change at commit, with enough pan range even when the page
    // still fits inside the viewport. During a pinch only the transform changes.
    sheet.style.transform = `scale(${scale})`;
    sheet.style.left = `${layout.left}px`;
    sheet.style.top = `${layout.top}px`;
    canvas.style.width = `${layout.canvasWidth}px`;
    canvas.style.height = `${layout.canvasHeight}px`;
    setPreviewPan(layout.pan);
    if (previewZoomLabelRef.current) previewZoomLabelRef.current.textContent = `${Math.round(scale / previewFitHeightScale * 100)}%`;
    scrollRoot.scrollTo({ left: layout.scrollLeft, top: layout.scrollTop, behavior: 'instant' });
  };

  const setPreviewScale = (nextScale: number, mode: 'preserve' | 'fit-width' | 'fit-height' = 'preserve') => {
    const clampedScale = Math.min(PREVIEW_MAX_SCALE, Math.max(PREVIEW_MIN_SCALE, nextScale));
    const scrollRoot = previewRef.current;
    const shouldPreserveViewportPosition = mode === 'preserve' || isSetlistMode;

    if (!scrollRoot) {
      setPreviewZoom(clampedScale / previewBaseScale);
      window.requestAnimationFrame(refreshPreviewEditAnchorRect);
      return;
    }

    const rootRect = scrollRoot.getBoundingClientRect();
    const sheetRect = sheetRef.current?.getBoundingClientRect() ?? null;
    const focalX = scrollRoot.clientWidth / 2;
    const focalY = shouldPreserveViewportPosition ? scrollRoot.clientHeight / 2 : 0;
    const focalClientX = rootRect.left + focalX;
    const focalClientY = rootRect.top + focalY;
    const contentRatioX = mode === 'fit-width' || mode === 'fit-height'
      ? 0.5
      : sheetRect
        ? getPreviewZoomContentRatio(focalClientX, sheetRect.left, sheetRect.width, 0.5)
        : 0.5;
    const contentRatioY = shouldPreserveViewportPosition && sheetRect
      ? getPreviewZoomContentRatio(focalClientY, sheetRect.top, sheetRect.height, 0)
      : 0;

    if (isSetlistMode) {
      preserveSetlistPreviewSelectionUntilRef.current = performance.now() + 900;
    }

    applyLivePreviewScale({
      scale: clampedScale,
      contentRatioX,
      contentRatioY,
      focalX,
      focalY,
      preserveVerticalPosition: shouldPreserveViewportPosition
    });
    setPreviewZoom(clampedScale / previewBaseScale);
    scheduleLivePreviewScaleCleanup();
  };

  const handleZoomInPreview = () => {
    setPreviewScale(previewScale + PREVIEW_ZOOM_STEP);
  };

  const handleZoomOutPreview = () => {
    setPreviewScale(previewScale - PREVIEW_ZOOM_STEP);
  };

  const handleResetPreviewZoom = () => {
    const isAtPageFitHeight = Math.abs(previewScale - previewFitHeightScale) < 0.01;

    if (isAtPageFitHeight) {
      setPreviewScale(previewFitWidthScale, 'fit-width');
      return;
    }

    setPreviewScale(previewFitHeightScale, 'fit-height');
  };

  usePreviewPinchZoom({
    rootRef: previewRef, sheetRef, activeRef: previewPinchActiveRef, labelRef: previewZoomLabelRef,
    // Info pages unmount the preview; release its native listeners and bind
    // the newly mounted pane when returning to the chart.
    enabled: isSheetView && !isLyricsWorkspace && !(isLyricsMode && isLyricsReading),
    identity: isSetlistMode ? selectedSetlist?.id ?? null : song?.id ?? null,
    minScale: PREVIEW_MIN_SCALE, maxScale: PREVIEW_MAX_SCALE, fitHeightScale: previewFitHeightScale,
    onStart: () => {
      if (previewScaleCleanupFrameRef.current !== null) {
        cancelAnimationFrame(previewScaleCleanupFrameRef.current);
        previewScaleCleanupFrameRef.current = null;
      }
      if (previewDragStateRef.current) endPreviewDrag();
      preserveSetlistPreviewSelectionUntilRef.current = Number.POSITIVE_INFINITY;
      const root = previewRef.current;
      if (root) root.scrollTo({ left: root.scrollLeft, top: root.scrollTop, behavior: 'instant' });
    },
    onCommit: value => {
      applyLivePreviewScale(value);
      setPreviewZoom(value.scale / previewBaseScale);
      scheduleLivePreviewScaleCleanup();
    },
    onFinish: () => {
      preserveSetlistPreviewSelectionUntilRef.current = performance.now() + 700;
      requestAnimationFrame(() => previewMeasureViewportRef.current?.());
    },
    onSuppressClick: () => {
      suppressPreviewClickRef.current = true;
      if (previewSuppressClickTimeoutRef.current !== null) clearTimeout(previewSuppressClickTimeoutRef.current);
      previewSuppressClickTimeoutRef.current = window.setTimeout(() => {
        suppressPreviewClickRef.current = false;
        previewSuppressClickTimeoutRef.current = null;
      }, 400);
    },
    onSingleTouchStart: () => {
      // A fresh intentional touch is different from the pinch's synthetic click.
      suppressPreviewClickRef.current = false;
      if (previewSuppressClickTimeoutRef.current !== null) {
        clearTimeout(previewSuppressClickTimeoutRef.current);
        previewSuppressClickTimeoutRef.current = null;
      }
    }
  });

  const endPreviewDrag = () => {
    const dragState = previewDragStateRef.current;
    previewDragStateRef.current = null;
    setIsPreviewDragging(false);
    document.body.style.userSelect = '';
    window.requestAnimationFrame(refreshPreviewEditAnchorRect);

    if (dragState?.moved) {
      suppressPreviewClickRef.current = true;
      if (previewSuppressClickTimeoutRef.current !== null) {
        window.clearTimeout(previewSuppressClickTimeoutRef.current);
      }
      previewSuppressClickTimeoutRef.current = window.setTimeout(() => {
        suppressPreviewClickRef.current = false;
        previewSuppressClickTimeoutRef.current = null;
      }, 120);
    }
  };

  const handlePreviewMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !previewRef.current) {
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('[data-preview-suppress-pan="true"]')) {
      return;
    }

    previewDragStateRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      startScrollLeft: previewRef.current.scrollLeft,
      startScrollTop: previewRef.current.scrollTop,
      moved: false
    };
  };

  const handlePreviewClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    if (suppressPreviewClickRef.current) {
      event.preventDefault();
      event.stopPropagation();
      suppressPreviewClickRef.current = false;

      if (previewSuppressClickTimeoutRef.current !== null) {
        window.clearTimeout(previewSuppressClickTimeoutRef.current);
        previewSuppressClickTimeoutRef.current = null;
      }
      return;
    }
  };

  if (!song) {
    return null;
  }

  const setSidebarOpen = (open: boolean) => {
    setIsSidebarPinned(open);
    setIsSidebarHovered(false);
    if (!open) suppressSidebarHoverUntilMove.current = true;
  };
  const toggleSidebar = () => setSidebarOpen(!isSidebarExpanded);
  const openSidebarWorkspace = (mode: WorkspaceMode) => {
    const closeCurrent = workspaceMode === mode && isSidebarExpanded;
    setWorkspaceMode(mode);
    setActiveAppView('sheet');
    setSidebarOpen(!closeCurrent);
  };
  const rememberSidebarPointer = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'touch' || event.pointerType === 'pen') sidebarLastTouchAtRef.current = Date.now();
    else if (event.pointerType === 'mouse') sidebarLastTouchAtRef.current = -Infinity;
  };
  const sidebarHighlightRef = useRef<HTMLSpanElement>(null);
  // The workspace switch re-renders a lot; start the glide on the compositor
  // before that render runs.
  const slideSidebarHighlight = (mode: WorkspaceMode, then: () => void) => {
    const highlight = sidebarHighlightRef.current;
    const target = `translateY(${mode === 'setlists' ? 52 : 0}px)`;
    if (!highlight || highlight.style.transform === target) { then(); return; }
    highlight.style.transform = target;
    // A transition render yields to the browser, so the glide paints first.
    React.startTransition(then);
  };
  // Safari may consume the first click after a synthesized hover. Commit touch
  // intent on press, and ignore only its matching compatibility click.
  const pressSidebarControl = (event: React.PointerEvent<HTMLButtonElement>, run: () => void) => {
    if (event.pointerType !== 'touch' && event.pointerType !== 'pen') { sidebarHandledTouchRef.current = null; return; }
    if (event.button !== 0 || event.isPrimary === false) return;
    event.preventDefault(); event.stopPropagation();
    sidebarLastTouchAtRef.current = Date.now();
    sidebarHandledTouchRef.current = event.currentTarget;
    run();
  };
  const clickSidebarControl = (event: React.MouseEvent<HTMLButtonElement>, run: () => void) => {
    const handled = sidebarHandledTouchRef.current === event.currentTarget && event.detail !== 0;
    sidebarHandledTouchRef.current = null;
    if (!handled) run();
  };
  const handleSidebarHoverTrigger = (event: React.MouseEvent<HTMLElement>) => {
    if (drummerWorkspaceActive.current) return;
    if ((!hasFinePointer && previewEditorTouchPoints > 0) || Date.now() - sidebarLastTouchAtRef.current < 800
      || (event.nativeEvent as MouseEvent & { sourceCapabilities?: { firesTouchEvents?: boolean } }).sourceCapabilities?.firesTouchEvents) return;
    // Removing an overlay can synthesize mouseenter at a stationary pointer.
    if (suppressSidebarHoverUntilMove.current) {
      if (event.type !== 'mousemove') return;
      suppressSidebarHoverUntilMove.current = false;
    }
    if (isPhoneViewport) {
      return;
    }

    if (isSidebarPinned || isSidebarHovered) {
      return;
    }

    const sidebarRect = event.currentTarget.getBoundingClientRect();
    const pointerY = event.clientY - sidebarRect.top;

    if (pointerY <= sidebarRect.height / 3) {
      setIsSidebarHovered(true);
    }
  };

  const handleGoogleSignOut = async () => {
    try {
      setIsGoogleAccountMenuOpen(false);
      setAuthUiError(null);
      setAuthUiMessage(null);
      await signOut();
      cloudRepositoryRef.current = null;
      setGoogleUser(null);
      setSyncStatus('saved');
      window.location.assign(import.meta.env.BASE_URL);
    } catch (error) {
      setAuthUiError(error instanceof Error ? error.message : copy.cloudSyncFailed);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      setAuthUiError(null);
      setAuthUiMessage(null);

      if (isLineInAppBrowser()) {
        setAuthUiError(copy.lineInAppBrowserAuthBlocked);
        return;
      }

      await signInWithGoogle();
    } catch (error) {
      setAuthUiError(error instanceof Error ? error.message : copy.authUnavailable);
    }
  };

  const ensureShareResourceIsSynced = async (resourceType: 'song' | 'setlist' | 'project', resourceIdForShare?: string) => {
    const repository = cloudRepositoryRef.current;
    const requestLibraryId = activeLibraryIdRef.current;
    if (!repository) {
      throw new Error(copy.authUnavailable);
    }
    const assertRequestIsCurrent = () => {
      if (cloudRepositoryRef.current !== repository
          || activeLibraryIdRef.current !== requestLibraryId) {
        throw new Error(language === 'zh'
          ? '曲庫已切換，已取消分享操作。'
          : 'The active library changed, so sharing was cancelled.');
      }
    };

    if (!navigator.onLine) {
      throw new Error(language === 'zh' ? '目前離線，無法建立分享連結。' : 'You are offline. Share links cannot be created right now.');
    }

    setSyncStatus('syncing');

    if (resourceType === 'song') {
      if (!song) {
        throw new Error(language === 'zh' ? '找不到目前歌曲。' : 'Current song was not found.');
      }
      if (isLocalOnlySymbolTestSong(song)) {
        throw new Error(language === 'zh'
          ? '符號測試頁只保留在這台裝置，不會上傳或建立分享連結。'
          : 'Symbol test pages stay on this device and cannot be uploaded or shared.');
      }

      if (isTeamWorkspace) {
        await persistWorkspace(songs, setlists, projects);
        assertRequestIsCurrent();
        return;
      }
      await repository.saveSong(song);
      assertRequestIsCurrent();
      setSavedSongs((current) => {
        const nextSong = cloneSong(song);
        return current.some((item) => item.id === song.id)
          ? current.map((item) => item.id === song.id ? nextSong : item)
          : [...current, nextSong];
      });
      setSyncStatus('saved');
      return;
    }

    if (resourceType === 'project') {
      const projectId = resourceIdForShare;
      const project = projectId ? projects.find((item) => item.id === projectId) : null;
      if (!project) {
        throw new Error(language === 'zh' ? '找不到要分享的專案。' : 'Project to share was not found.');
      }

      const projectSetlists = setlists.filter((item) => (item.projectId ?? null) === project.id);
      const requiredSongs = projectSetlists
        .flatMap((sl) => sl.songs.map((ss) => songs.find((item) => item.id === ss.songId)))
        .filter((item): item is StoredSong => Boolean(item));
      if (requiredSongs.some(isLocalOnlySymbolTestSong)) {
        throw new Error(language === 'zh'
          ? '這個專案含有本機限定的符號測試頁；請先從歌單移除測試頁再分享。'
          : 'This project contains a local-only symbol test page. Remove it from the setlist before sharing.');
      }

      if (isTeamWorkspace) {
        // Team sharing must use the permission-aware diff. Rewriting every
        // referenced song would deny a setlist manager's valid share request.
        await persistWorkspace(songs, setlists, projects);
        assertRequestIsCurrent();
        return;
      }
      await repository.saveProject(project);
      assertRequestIsCurrent();
      await Promise.all(requiredSongs.map((requiredSong) => repository.saveSong(requiredSong)));
      assertRequestIsCurrent();
      await Promise.all(projectSetlists.map((sl) => repository.saveSetlist(sl)));
      assertRequestIsCurrent();

      setSavedSongs((current) => {
        const syncedById = new Map(requiredSongs.map((item) => [item.id, cloneSong(item)] as const));
        const merged = current.map((item) => syncedById.get(item.id) ?? item);
        const existingIds = new Set(merged.map((item) => item.id));
        return [
          ...merged,
          ...requiredSongs.filter((item) => !existingIds.has(item.id)).map((item) => cloneSong(item))
        ];
      });
      setSavedSetlists((current) => {
        const syncedById = new Map(projectSetlists.map((item) => [item.id, cloneSong(item)] as const));
        const merged = current.map((item) => syncedById.get(item.id) ?? item);
        const existingIds = new Set(merged.map((item) => item.id));
        return [
          ...merged,
          ...projectSetlists.filter((item) => !existingIds.has(item.id)).map((item) => cloneSong(item))
        ];
      });
      setSavedProjects((current) => {
        const nextProject = cloneSong(project);
        return current.some((item) => item.id === project.id)
          ? current.map((item) => item.id === project.id ? nextProject : item)
          : [...current, nextProject];
      });
      setSyncStatus('saved');
      return;
    }

    const targetSetlist = resourceIdForShare ? setlists.find(item => item.id === resourceIdForShare) : selectedSetlist;
    if (!targetSetlist) {
      throw new Error(language === 'zh' ? '找不到要分享的歌單。' : 'Setlist to share was not found.');
    }

    if ((targetSetlist as JoinedSetlist).isJoined) {
      throw new Error(language === 'zh' ? '目前不能重新分享別人分享給你的歌單。' : 'Setlists shared with you cannot be reshared yet.');
    }

    if (!(canManageSetlist(targetSetlist) && canCreateNewShareLink)) {
      throw new Error(language === 'zh' ? '你沒有分享這份團隊歌單的權限。' : 'You do not have permission to share this team setlist.');
    }

    const requiredSongs = targetSetlist.songs
      .map((setlistSong) => songs.find((item) => item.id === setlistSong.songId))
      .filter((item): item is StoredSong => Boolean(item));
    if (requiredSongs.some(isLocalOnlySymbolTestSong)) {
      throw new Error(language === 'zh'
        ? '這份歌單含有本機限定的符號測試頁；請先移除測試頁再分享。'
        : 'This setlist contains a local-only symbol test page. Remove it before sharing.');
    }

    if (isTeamWorkspace) {
      await persistWorkspace(songs, setlists, projects);
      assertRequestIsCurrent();
      return;
    }
    for (const requiredSong of requiredSongs) {
      await repository.saveSong(requiredSong);
      assertRequestIsCurrent();
    }

    await repository.saveSetlist(targetSetlist);
    assertRequestIsCurrent();
    setSavedSongs((current) => {
      const syncedById = new Map(requiredSongs.map((item) => [item.id, cloneSong(item)] as const));
      const merged = current.map((item) => syncedById.get(item.id) ?? item);
      const existingIds = new Set(merged.map((item) => item.id));
      return [
        ...merged,
        ...requiredSongs.filter((item) => !existingIds.has(item.id)).map((item) => cloneSong(item))
      ];
    });
    setSavedSetlists((current) => {
      const nextSetlist = cloneSong(targetSetlist);
      return current.some((item) => item.id === targetSetlist.id)
        ? current.map((item) => item.id === targetSetlist.id ? nextSetlist : item)
        : [...current, nextSetlist];
    });
    setSyncStatus('saved');
  };

  const SHARE_PROGRESS_TOAST_ID = 'share-link-progress';
  // Syncing the songs and minting a link can take seconds; say so right away.
  const showShareProgress = (count = 1) => toast.loading(language === 'zh'
    ? (count > 1 ? `正在準備 ${count} 首歌曲的分享連結…` : '正在準備分享連結…')
    : (count > 1 ? `Preparing a share link for ${count} songs…` : 'Preparing share link…'), { id: SHARE_PROGRESS_TOAST_ID });
  const hideShareProgress = () => toast.dismiss(SHARE_PROGRESS_TOAST_ID);

  const handleCreateProjectShareLink = async (projectId: string) => {
    if (creatingProjectShareLinkId) {
      // Already in flight for some project — ignore the repeat tap so we don't
      // spam create-share-link or race the clipboard write.
      return;
    }
    const repository = cloudRepositoryRef.current;
    const requestLibraryId = activeLibraryIdRef.current;
    if (!repository) {
      toast.error(copy.authUnavailable);
      return;
    }
    const ownedProject = projects.find((item) => item.id === projectId) ?? null;
    const joinedProject = joinedProjects.find((item) => item.id === projectId) ?? null;
    if (!ownedProject && !joinedProject) return;
    const canShareTargetProject = ownedProject ? canShareProject(ownedProject) : joinedProject?.role === 'manager';
    if (!canShareTargetProject) {
      toast.error(language === 'zh' ? '你沒有分享這個專案的權限。' : 'You do not have permission to share this project.');
      return;
    }

    const releaseCloudMutation = beginCloudMutation();
    setCreatingProjectShareLinkId(projectId);
    showShareProgress();
    try {
      if (ownedProject) {
        await ensureShareResourceIsSynced('project', projectId);
      }
      if (cloudRepositoryRef.current !== repository || activeLibraryIdRef.current !== requestLibraryId) return;
      const token = await repository.createShareLink('project', projectId);
      if (cloudRepositoryRef.current !== repository || activeLibraryIdRef.current !== requestLibraryId) return;
      setPendingShare({ url: buildShareUrl(token), title: copy.shareDialogTitle, contactTarget: { resourceType: 'project', resourceId: projectId } });
      void refreshShareContacts();
      // Reflect the (possibly new) link/participants in the open "who joined" panel.
      void loadProjectShareStatus(projectId);
    } catch (error) {
      setSyncStatus(navigator.onLine ? 'failed' : 'offline');
      const reason = error instanceof Error ? error.message.trim() : '';
      if (!reason) {
        toast.error(copy.shareFailed);
        return;
      }
      const localizedReason = isShareAuthErrorMessage(reason) ? copy.shareAuthRequired : reason;
      toast.error(copy.shareFailedWithReason.replace('{reason}', localizedReason));
    } finally {
      hideShareProgress();
      setCreatingProjectShareLinkId(null);
      releaseCloudMutation();
    }
  };

  const showSongShareLink = (token: string, sharedSongs: StoredSong[]) => {
    const title = sharedSongs[0].title.trim() || copy.untitledSong;
    setPendingShare({
      url: buildShareUrl(token),
      title: sharedSongs.length === 1
        ? (language === 'zh' ? `分享〈${title}〉` : `Share “${title}”`)
        : (language === 'zh' ? `分享 ${sharedSongs.length} 首歌曲` : `Share ${sharedSongs.length} songs`)
    });
  };

  const handleCreateShareLink = async (resourceType: 'song' | 'setlist', setlistId?: string) => {
    const repository = cloudRepositoryRef.current;
    const requestLibraryId = activeLibraryIdRef.current;
    if (!repository) {
      toast.error(copy.authUnavailable);
      return;
    }

    const resourceId = resourceType === 'song' ? song?.id : setlistId ?? selectedSetlist?.id;
    if (!resourceId) {
      return;
    }

    if (resourceType === 'song' && isTeamWorkspace && !canEditTeamSongs) {
      toast.error(language === 'zh' ? '你沒有分享團隊歌曲的權限。' : 'You do not have permission to share team songs.');
      return;
    }

    if (resourceType === 'setlist') {
      if (creatingSetlistShareLinkId) return;
      setCreatingSetlistShareLinkId(resourceId);
    }
    const releaseCloudMutation = beginCloudMutation();
    showShareProgress();
    try {
      await ensureShareResourceIsSynced(resourceType, resourceId);
      if (cloudRepositoryRef.current !== repository || activeLibraryIdRef.current !== requestLibraryId) return;

      if (resourceType === 'setlist') {
        // Reuse the existing active token when there is one so reopening the
        // dialog doesn't mint duplicate links.
        const existingToken = selectedSetlistShareStatus?.resourceId === resourceId
          ? selectedSetlistShareStatus.activeToken : null;
        const token = existingToken ?? await repository.createShareLink(resourceType, resourceId);
        if (cloudRepositoryRef.current !== repository || activeLibraryIdRef.current !== requestLibraryId) return;
        setPendingShare({ url: buildShareUrl(token), title: copy.shareDialogTitle, contactTarget: { resourceType: 'setlist', resourceId } });
        void refreshShareContacts();
        void loadSetlistShareStatus(resourceId);
        return;
      }

      const token = await repository.createShareLink(resourceType, resourceId);
      if (cloudRepositoryRef.current !== repository || activeLibraryIdRef.current !== requestLibraryId) return;
      showSongShareLink(token, [song]);
    } catch (error) {
      setSyncStatus(navigator.onLine ? 'failed' : 'offline');
      const reason = error instanceof Error ? error.message.trim() : '';
      if (!reason) {
        toast.error(copy.shareFailed);
        return;
      }

      const localizedReason = isShareAuthErrorMessage(reason)
        ? copy.shareAuthRequired
        : reason;

      toast.error(copy.shareFailedWithReason.replace('{reason}', localizedReason));
    } finally {
      hideShareProgress();
      if (resourceType === 'setlist') setCreatingSetlistShareLinkId(null);
      releaseCloudMutation();
    }
	  };

  const handleShareLibrarySongs = async (rowSong?: StoredSong) => {
    const repository = cloudRepositoryRef.current;
    const requestLibraryId = activeLibraryIdRef.current;
    const orderedSongs = rowSong ? [rowSong] : selectedLibrarySongs;
    if (!orderedSongs.length || songShareInFlight.current) return;
    if (isTeamWorkspace && !canEditTeamSongs) {
      toast.error(language === 'zh' ? '你沒有分享團隊歌曲的權限。' : 'You do not have permission to share team songs.');
      return;
    }
    if (!navigator.onLine) {
      toast.error(language === 'zh' ? '目前離線，無法建立分享連結。' : 'You are offline. Share links cannot be created right now.');
      return;
    }

    if (!repository) {
      toast.error(language === 'zh' ? '請先登入，再建立歌曲分享連結。' : 'Sign in to create a song share link.');
      return;
    }
    if (orderedSongs.length > 100) {
      toast.error(language === 'zh' ? '每個連結最多可分享 100 首歌曲，請減少選取數量。' : 'Select up to 100 songs for each share link.');
      return;
    }

    const isCurrent = () => cloudRepositoryRef.current === repository && activeLibraryIdRef.current === requestLibraryId;
    songShareInFlight.current = true;
    const releaseCloudMutation = beginCloudMutation();
    showShareProgress(orderedSongs.length);
    try {
      setIsCreatingSongShare(true);
      setSyncStatus('syncing');
      const songIds = new Set(orderedSongs.map(item => item.id));
      await syncWorkspaceDiff({
        repository, songs: orderedSongs, savedSongs: savedSongs.filter(item => songIds.has(item.id)),
        setlists: [], savedSetlists: [], projects: [], savedProjects: [],
        beforeWrite: () => { if (!isCurrent()) throw new Error('Library changed'); }
      });
      if (!isCurrent()) return;
      setSavedSongs((current) => {
        const synced = new Map(orderedSongs.map((item) => [item.id, cloneSong(item)] as const));
        const merged = current.map((item) => synced.get(item.id) ?? item);
        const existingIds = new Set(merged.map((item) => item.id));
        return [
          ...merged,
          ...orderedSongs.filter((item) => !existingIds.has(item.id)).map((item) => cloneSong(item))
        ];
      });
      const token = orderedSongs.length === 1
        ? await repository.createShareLink('song', orderedSongs[0].id)
        : await repository.createSongBundleShare(orderedSongs.map((item) => item.id));
      if (!isCurrent()) return;
      showSongShareLink(token, orderedSongs);
      setSyncStatus('saved');
      if (!rowSong) {
        restoreLibraryFocusAfterShare.current = true;
        setSelectedLibrarySongIds([]);
        setLibraryActionMode('browse');
      }
    } catch (error) {
      if (!isCurrent()) return;
      setSyncStatus(navigator.onLine ? 'failed' : 'offline');
      const reason = error instanceof Error && error.message.trim() ? error.message.trim() : copy.shareFailed;
      toast.error(copy.shareFailedWithReason.replace('{reason}', isShareAuthErrorMessage(reason) ? copy.shareAuthRequired : reason));
    } finally {
      hideShareProgress();
      songShareInFlight.current = false;
      setIsCreatingSongShare(false);
      releaseCloudMutation();
    }
  };

  const handleCopyActiveSetlistShareLink = async () => {
    if (!selectedSetlist || activeSetlistShareStatus?.resourceId !== selectedSetlist.id || !activeSetlistShareStatus.activeToken) return;

    const shareUrl = buildShareUrl(activeSetlistShareStatus.activeToken);
    const didCopy = await copyShareUrlToClipboard(shareUrl);
    if (didCopy) {
      toast.success(copy.shareCopied);
      return;
    }

    toast.error(copy.shareCopyFailed);
  };

  const handleRevokeSetlistSharing = async (setlist: Setlist) => {
    const repository = cloudRepositoryRef.current;
    if (!repository || isRevokingSetlistShare || !canShareSelectedSetlist) return;
    const setlistId = setlist.id;
    const confirmed = await appDialog.confirm({
      title: copy.setlistSharingCancelConfirm,
      message: (setlist.name || copy.untitledSetlist) + '\n\n' + (language === 'zh'
        ? '這份歌單的分享連結與直接授權將移除。團隊和專案權限會保留。'
        : 'The link and direct setlist grants will be removed. Team and project access will remain.'),
      confirmLabel: copy.setlistSharingCancel, cancelLabel: copy.cancel, tone: 'danger',
    });
    if (!confirmed || selectedSetlistForShareRef.current !== setlistId || repository !== cloudRepositoryRef.current) return;
    try {
      setIsRevokingSetlistShare(true);
      await repository.revokeSetlistSharing(setlistId);
      if (repository !== cloudRepositoryRef.current) return;
      if (selectedSetlistForShareRef.current === setlistId) {
        setSelectedSetlistShareStatus(null);
      }
      await refreshMemberRosters('setlist', setlistId);
      toast.success(copy.setlistSharingCancelled);
    } catch (error) {
      const reason = error instanceof Error ? error.message.trim() : '';
      const message = reason ? `${copy.setlistSharingCancelError}\n\n${reason}` : copy.setlistSharingCancelError;
      setAuthUiError(message);
      toast.error(message);
    } finally {
      setIsRevokingSetlistShare(false);
    }
  };

  const handleImportLocalWorkspaceToCloud = async () => {
    const repository = cloudRepositoryRef.current;
    const requestLibraryId = activeLibraryIdRef.current;
    if (!authenticatedUser || !repository) {
      return;
    }
    if (isTeamWorkspace) {
      setIsImportPromptOpen(false);
      toast.error(language === 'zh'
        ? '本機工作區只能匯入個人區；團隊歌曲請使用「從個人區匯入」。'
        : 'A local workspace can only be imported into your personal library. Use Import from personal for team songs.');
      return;
    }

    const releaseCloudMutation = beginCloudMutation();
    try {
      setIsImportingLocalWorkspace(true);
      const nextWorkspace = await repository.importLocalWorkspace({
        songs,
        setlists,
        joinedSetlists: [],
        projects,
        joinedProjects: [],
        lastSavedAt
      });
      if (cloudRepositoryRef.current !== repository || activeLibraryIdRef.current !== requestLibraryId) return;
      setSongs(nextWorkspace.songs);
      setSavedSongs(cloneSong(nextWorkspace.songs));
      setSetlists(nextWorkspace.setlists);
      setSavedSetlists(cloneSong(nextWorkspace.setlists));
      setProjects(nextWorkspace.projects);
      setSavedProjects(cloneSong(nextWorkspace.projects));
      setJoinedSetlists(nextWorkspace.joinedSetlists);
      setJoinedProjects(nextWorkspace.joinedProjects ?? []);
      setLastSavedAt(nextWorkspace.lastSavedAt);
      markMigrationCompleted(authenticatedUser.id);
      setIsImportPromptOpen(false);
      setSyncStatus('saved');
    } catch (error) {
      setAuthUiError(error instanceof Error ? error.message : copy.cloudSyncFailed);
      setSyncStatus(navigator.onLine ? 'failed' : 'offline');
    } finally {
      setIsImportingLocalWorkspace(false);
      releaseCloudMutation();
    }
  };

  const handleDismissImportPrompt = () => {
    if (authenticatedUser) {
      markMigrationCompleted(authenticatedUser.id);
    }
    setIsImportPromptOpen(false);
  };

  const handleSidebarResizeStart = (event: React.MouseEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsSidebarPinned(true);
    setIsSidebarHovered(true);
    setIsSidebarResizing(true);
  };

  const metadataSuggestions = React.useMemo(() => {
    const versions = new Set<string>();
    const translators = new Set<string>();

    songs.forEach((item) => {
      const version = getSongVersionText(item).trim();
      const translator = item.translator?.trim();

      if (version) versions.add(version);
      if (translator) translators.add(translator);
    });

    return {
      versions: Array.from(versions).sort((a, b) => a.localeCompare(b, language === 'zh' ? 'zh-Hant' : 'en')),
      translators: Array.from(translators).sort((a, b) => a.localeCompare(b, language === 'zh' ? 'zh-Hant' : 'en'))
    };
  }, [language, songs]);

  const metadataPanelContent = isSetlistMode
    ? (selectedSetlist && effectiveSelectedSetlist && selectedSetlistSong && selectedSetlistSourceSong ? (
        <SongMetadataPanel
          canChangeMapVisibility={canEditSelectedSetlistContent}
          canPairLyrics={canPairLyrics}
          song={isJoinedSetlist
            ? {
                ...(activeDraftEditorSong ?? activeSetlistEditableSong ?? selectedSetlistSourceSong),
                barNumberMode: joinedSetlistBarNumberMode
                  ?? activeSetlistPreviewSong?.barNumberMode
                  ?? (activeDraftEditorSong ?? activeSetlistEditableSong ?? selectedSetlistSourceSong).barNumberMode
                  ?? 'none',
                barRowCount: currentSetlistBarRowCount
              }
            : { ...(activeDraftEditorSong ?? activeSetlistEditableSong ?? selectedSetlistSourceSong), barRowCount: currentSetlistBarRowCount }}
          language={language}
          metadataSuggestions={metadataSuggestions}
          deviceLayout={isPhoneViewport ? 'phone' : 'desktop'}
          title={copy.setlistEditor.instanceSettings}
          onChange={(nextSong) => {
            if ((nextSong.barRowCount ?? 2) !== currentSetlistBarRowCount) {
              personalSetlistRows.setRowCount(selectedSetlist.id, nextSong.barRowCount ?? 2);
              return;
            }
            if (isJoinedSetlist) {
              personalBarNumbers.setBarNumberMode(selectedSetlist.id, nextSong.barNumberMode ?? 'none');
              return;
            }

            handleActiveEditorSongChange({ ...nextSong, barRowCount: (activeDraftEditorSong ?? activeSetlistEditableSong ?? selectedSetlistSourceSong).barRowCount });
          }}
          keyValue={currentSetlistKey}
          capoValue={currentSetlistCapo}
          onKeyChange={canEditSelectedSetlistKey ? handleSetlistKeyChange : undefined}
          onCapoChange={handleSelectedSetlistCapoChange}
          displayMode={effectiveSelectedSetlist.displayMode}
          onDisplayModeChange={handleSetlistDisplayModeChange}
          showReferenceFields={false}
        />
      ) : null)
    : hasSongs ? (
        <SongMetadataPanel
          song={(activeDraftEditorSong ?? song) as StoredSong}
          canPairLyrics={canPairLyrics}
          language={language}
          metadataSuggestions={metadataSuggestions}
          deviceLayout={isPhoneViewport ? 'phone' : 'desktop'}
          title={language === 'zh' ? '編輯歌曲' : 'Edit Song'}
          onChange={handleActiveEditorSongChange}
          jianpuInputAbsolute={(activeDraftEditorSong ?? song).jianpuInputAbsolute ?? false}
          onJianpuInputAbsoluteChange={(value) => handleActiveEditorSongChange(
            value === Boolean((activeDraftEditorSong ?? song).jianpuInputAbsolute)
              ? { ...(activeDraftEditorSong ?? song), jianpuInputAbsolute: value }
              : reinterpretSongJianpuInput(activeDraftEditorSong ?? song, value)
          )}
        />
      ) : null;

  const backFromSetlistMembers = () => {
    setSetlistPanelView('detail');
    window.requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('[data-members-trigger="setlist"]')?.focus({ preventScroll: true }));
  };
  const setlistMembersPanel = setlistPanelView === 'setlistMembers' && canViewSetlistMembers && selectedSetlist ? (
    <MembersPanel key={selectedSetlist.id} language={language} kind="setlist" id={selectedSetlist.id} name={selectedSetlist.name || copy.untitledSetlist}
      meta={selectedSetlist.songs.length + (language === 'zh' ? ' 首歌曲' : ' songs')}
      actions={[
        ...(canShareSelectedSetlist && activeSetlistShareStatus?.activeToken ? [{ label: copy.setlistSharingCancel, icon: <LogOut size={16}/>, danger: true,
          disabled: isRevokingSetlistShare, run: () => void handleRevokeSetlistSharing(selectedSetlist) }] : [])
      ]}
      backLabel={language === 'zh' ? '歌單內容' : 'Setlist details'} onBack={backFromSetlistMembers}
      canViewMembers={canViewSetlistMembers} canShare={canShareSelectedSetlist} allowLegacyManagement={!isJoinedSetlist} memberStatus={activeSetlistShareStatus}
      membersLoading={isLoadingSetlistShareStatus} membersError={setlistShareStatusError}
      sharing={creatingSetlistShareLinkId === selectedSetlist.id} onRefresh={() => void loadSetlistShareStatus(selectedSetlist.id)}
      onShare={() => void handleCreateShareLink('setlist', selectedSetlist.id)}
      loadManagerCandidates={loadManagerCandidates} onAppointManager={appointManager} onRevokeManager={revokeScopedManager}
      onRoleChange={(member, role) => handleSharedMemberRoleChange('setlist', selectedSetlist.id, member, role)}
      onRemove={member => void handleRemoveSharedMember('setlist', selectedSetlist.id, member)}/>
  ) : null;

  const joinedSetlistDisplayPreferencePanel = isJoinedSetlist && selectedSetlist && effectiveSelectedSetlist ? (
    isPhoneViewport ? (
      <details className="group rounded-2xl border border-indigo-100 bg-indigo-50/50 px-3 py-2.5">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-indigo-600">
              {language === 'zh' ? '個人顯示' : 'Personal View'}
            </div>
            <div className="mt-1 truncate text-xs font-semibold text-indigo-700">
              {setlistDisplayModeOptions.find((option) => option.value === currentSetlistDisplayMode)?.label}
            </div>
          </div>
          <ChevronRight size={16} className="shrink-0 text-indigo-400 transition-transform group-open:rotate-90" />
        </summary>

        <div className="mt-3 border-t border-indigo-100 pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-indigo-600 ring-1 ring-indigo-100">
              {language === 'zh' ? '只影響你' : 'Local'}
            </span>
          </div>

          <div className="mt-2.5 space-y-2">
            <CompactSegmentedControl
              value={currentSetlistDisplayMode}
              options={setlistDisplayModeOptions}
              onChange={handleSetlistDisplayModeChange}
              size="xs"
              stretch
              className="bg-white"
              buttonClassName="min-w-0"
            />

            <CompactSegmentedControl
              value={currentSetlistBarNumberMode}
              options={barNumberModeOptions}
              onChange={(mode) => personalBarNumbers.setBarNumberMode(selectedSetlist.id, mode)}
              size="xs"
              stretch
              className="bg-white"
              buttonClassName="min-w-0"
            />
          </div>
        </div>
      </details>
    ) : (
    <section className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[11px] font-semibold text-indigo-600">
          {language === 'zh' ? '個人顯示' : 'Personal View'}
        </div>
        <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-indigo-600 ring-1 ring-indigo-100">
          {language === 'zh' ? '只影響你' : 'Local'}
        </span>
      </div>

      <div className="mt-2.5 space-y-2">
        <CompactSegmentedControl
          value={currentSetlistDisplayMode}
          options={setlistDisplayModeOptions}
          onChange={handleSetlistDisplayModeChange}
          size="xs"
          stretch
          className="bg-white"
          buttonClassName="min-w-0"
        />

        <CompactSegmentedControl
          value={currentSetlistBarNumberMode}
          options={barNumberModeOptions}
          onChange={(mode) => personalBarNumbers.setBarNumberMode(selectedSetlist.id, mode)}
          size="xs"
          stretch
          className="bg-white"
          buttonClassName="min-w-0"
        />
      </div>
    </section>
    )
  ) : null;

  const activeWorkspaceLabel = activeCloudLibrary?.kind === 'personal'
    ? (language === 'zh' ? '個人區' : 'Personal')
    : activeCloudLibrary?.name ?? (language === 'zh' ? '個人區' : 'Personal');
  const librarySwitcherPanel = isAuthenticated ? (
    <div ref={workspaceSwitcherRef} className="border-b border-gray-200 bg-white px-3 py-1.5">
      <button
        ref={workspaceSwitcherTriggerRef}
        type="button"
        onClick={() => setIsWorkspacePanelOpen((current) => !current)}
        className="ui-press flex h-8 w-full min-w-0 items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-2.5 text-left transition-colors hover:border-indigo-200 hover:bg-indigo-50"
        aria-expanded={isWorkspacePanelOpen}
        aria-label={language === 'zh' ? '顯示工作區選項' : 'Show workspace options'}
        title={`${language === 'zh' ? '工作區' : 'Workspace'} · ${activeWorkspaceLabel}`}
      >
        <Users size={14} className="shrink-0 text-indigo-600" />
        <span className="min-w-0 flex-1 truncate text-xs font-bold text-gray-800">{isWorkspacePanelOpen ? (language === 'zh' ? '切換工作區' : 'Switch workspace') : activeWorkspaceLabel}</span>
        <ChevronDown size={14} className={`shrink-0 text-gray-400 ui-motion-chevron ${isWorkspacePanelOpen ? 'rotate-180' : ''}`} />
      </button>

      <AnimatedDisclosure open={isWorkspacePanelOpen} className="mt-2">
          {pendingTeamInvites.length > 0 ? (
            <div className="mb-2 rounded-xl border border-indigo-200 bg-indigo-50 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] font-semibold text-indigo-700">
                  {language === 'zh' ? '等待你確認' : 'Awaiting your response'}
                </div>
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold tabular-nums text-indigo-700">
                  {pendingTeamInvites.length}
                </span>
              </div>
              <div className="mt-2 space-y-2">
                {pendingTeamInvites.map((invite) => {
                  const isUpdating = pendingTeamInviteActionId === invite.id;
                  return (
                    <div key={invite.id} className="rounded-lg border border-indigo-100 bg-white p-2.5">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-gray-900">{invite.libraryName}</div>
                        <div className="mt-0.5 truncate text-[11px] text-gray-500">
                          {(invite.inviterName || invite.inviterEmail)} · {getTeamRoleLabel(invite.role, language)}
                        </div>
                      </div>
                      <div className="mt-2 grid grid-cols-[auto_1fr] gap-2">
                        <button
                          type="button"
                          onClick={() => void handleDeclinePendingTeamInvite(invite)}
                          disabled={Boolean(pendingTeamInviteActionId)}
                          className="h-8 rounded-lg border border-gray-200 bg-white px-3 text-xs font-bold text-gray-600 disabled:cursor-wait disabled:opacity-50"
                        >
                          {language === 'zh' ? '婉拒' : 'Decline'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleAcceptPendingTeamInvite(invite)}
                          disabled={Boolean(pendingTeamInviteActionId)}
                          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-bold text-white disabled:cursor-wait disabled:opacity-60"
                        >
                          {isUpdating ? <LoaderCircle size={13} className="animate-spin" /> : <Check size={13} />}
                          {language === 'zh' ? '確認加入團隊' : 'Join team'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          <WorkspaceOptions
            language={language}
            libraries={workspaceLibraryButtons}
            activeId={activeCloudLibrary?.id ?? workspaceLibraryButtons[0]?.id}
            loadMyScope={cloudRepositoryRef.current?.getMyTeamManagementScope}
            loadTestWorkspace={cloudRepositoryRef.current?.teamOwnership?.testerWorkspace}
            onObserve={!usingStartupCache && authenticatedUser && cloudRepositoryRef.current?.teamOwnership ? libraryId => {
              if (activeLibraryIdRef.current !== libraryId || workspaceAccount.current !== authenticatedUser.id) return;
              setIsWorkspacePanelOpen(false);
              setObserverRequest({userId: authenticatedUser.id, libraryId});
            } : undefined}
            activeScope={isTeamWorkspace && !isSwitchingLibrary && !isLoadingCloudWorkspace
              ? { projects, setlists } : undefined}
            disabled={cloudLibraries.length === 0 || isSwitchingLibrary || activeCloudMutationCount > 0}
            canManage={canManageActiveTeam}
            createOpen={isCreateTeamOpen}
            onSelect={(id) => { setIsWorkspacePanelOpen(false); void handleSwitchCloudLibrary(id); }}
            onManage={() => { setTeamManagementError(null); setIsTeamManagementOpen(true); }}
            onCreate={() => setIsCreateTeamOpen((current) => !current)}
          />

          {shouldShowCreateTeamForm ? (
            <form onSubmit={handleCreateTeam} className="mt-2 rounded-lg border border-indigo-100 bg-indigo-50/70 p-2">
              <label className="block text-[11px] font-semibold text-indigo-700">
                {language === 'zh' ? '團隊名稱' : 'Team name'}
              </label>
              <input
                type="text"
                value={newTeamName}
                onChange={(event) => setNewTeamName(event.target.value)}
                placeholder={language === 'zh' ? '例如：主日敬拜團' : 'e.g. Sunday Worship Team'}
                className="mt-1 h-9 w-full rounded-lg border border-indigo-100 bg-white px-2.5 text-sm font-semibold text-gray-800 outline-none transition-colors placeholder:text-gray-400 focus:border-indigo-300"
              />
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreateTeamOpen(false);
                    setNewTeamName('');
                  }}
                  disabled={isCreatingTeam}
                  className="inline-flex h-8 items-center justify-center rounded-lg border border-gray-200 bg-white px-2 text-xs font-bold text-gray-600 transition-colors hover:bg-gray-50 disabled:cursor-wait disabled:opacity-60"
                >
                  {language === 'zh' ? '取消' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={isCreatingTeam || !newTeamName.trim()}
                  className="inline-flex h-8 items-center justify-center rounded-lg bg-indigo-600 px-2 text-xs font-bold text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-indigo-300"
                >
                  {isCreatingTeam ? copy.cloudSyncSyncing : (language === 'zh' ? '建立' : 'Create')}
                </button>
              </div>
            </form>
          ) : null}

          {teamFeatureError ? (
            <div className="mt-2 whitespace-pre-line rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold leading-relaxed text-amber-800">
              {teamFeatureError}
            </div>
          ) : null}


      </AnimatedDisclosure>
    </div>
  ) : null;

  const setlistSortOptions: Array<{ value: SetlistSortMode; label: string }> = [
    { value: 'updated-desc', label: copy.setlistSortUpdated },
    { value: 'created-desc', label: copy.setlistSortCreated },
    { value: 'name-asc', label: copy.setlistSortName }
  ];

  const desktopSetlistSavedFooter = (
    <div className={isPhoneViewport ? 'flex shrink-0 items-center justify-between gap-2 border-t border-gray-200 px-3 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]' : 'shrink-0 border-t border-gray-200 px-5 py-4'}>
      {showTeamSaveStatus ? (isPhoneViewport ? compactTeamSaveRows : teamSaveRows) : (
        <>
          <div className={`text-xs font-medium ${workspaceIsDirty ? 'text-amber-600' : 'text-gray-500'}`}>
            {workspaceIsDirty ? copy.unsavedChanges : formatSavedAt(lastSavedAt, language)}
          </div>
          {!isPhoneViewport && <div className="mt-1 text-xs text-gray-400">
            {isAutoSaveEnabled ? copy.autoSavedHint : copy.manualSaveHint}
          </div>}
        </>
      )}
      <div className={`${isPhoneViewport ? 'shrink-0 text-[10px]' : 'mt-2 text-[11px]'} font-semibold tabular-nums text-gray-400`}>
        v{APP_VERSION}
      </div>
    </div>
  );

  const desktopSetlistProjectsPanel = isSetlistMode && setlistPanelView === 'manageProjects' ? (
    <ProjectManagementPanel language={language} projects={showArchivedProjects && !selectedProject ? projects.filter(project => project.archived) : visibleProjects} archivedOnly={showArchivedProjects && !selectedProject} joinedProjects={joinedProjects}
      setlists={managedJoinedProject?.setlists ?? setlists} project={managedProject} allowLegacyManagement={!managedJoinedProject} showArchived={showArchivedProjects} archivedCount={archivedProjectsCount}
      canCreate={canCreateProject} canManage={project => project !== managedJoinedProject && canManageProject(project)} canShare={project => project === managedJoinedProject ? managedJoinedProject.role === 'manager' : canShareProject(project)}
      canViewMembers={canViewProjectMembers} memberStatus={activeProjectShareStatus}
      membersLoading={isLoadingProjectShareStatus} membersError={projectShareStatusError}
      sharing={creatingProjectShareLinkId === managedProject?.id}
      onBack={() => setSetlistPanelView('list')}
      indexBackLabel={backToList}
      projectBackLabel={managedProject && selectedProjectShareTarget?.id === managedProject.id ? (language === 'zh' ? '返回專案歌單' : 'Back to project setlists') : undefined}
      onInspect={id => { if (id) handleOpenProjectMembers(id); else { setProjectMembersTargetId(null); if (selectedProjectShareTarget?.id === managedProject?.id) { setSetlistPanelView('list'); window.requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('.setlist-project-members')?.focus({preventScroll:true})); } } }}
      onCreate={handleCreateProject} onToggleArchived={() => setShowArchivedProjects(current => !current)}
      onOpenProject={id => {
        if (id !== managedJoinedProject?.id) { handleSelectProject(id); return; }
        handleSelectJoinedProject(id);
      }}
      onOpenJoinedProject={handleSelectJoinedProject}
      onOpenSetlist={handleSelectSetlist}
      onRename={project => { void (async () => { const name = await appDialog.prompt({ title: copy.renameProjectPrompt, defaultValue: project.name, confirmLabel: language === 'zh' ? '儲存名稱' : 'Save', cancelLabel: copy.cancel }); if (name !== null) handleRenameProject(project.id, name); })(); }}
      onArchive={project => handleSetProjectArchived(project.id, !project.archived)}
      onDelete={project => { void handleDeleteProject(project.id); }}
      onShare={project => { void handleCreateProjectShareLink(project.id); }}
      onRefreshMembers={id => { void loadProjectShareStatus(id); }}
      loadManagerCandidates={loadManagerCandidates} onAppointManager={appointManager} onRevokeManager={revokeScopedManager}
      onRoleChange={(project, member, role) => handleSharedMemberRoleChange('project', project.id, member, role)}
      onRemoveMember={(project, member) => { void handleRemoveSharedMember('project', project.id, member); }}
      pinnedProjectIds={pinnedProjectIds} onTogglePin={toggleProjectPin}
    />
  ) : null;

  const projectPinAction = (projectId: string) => ({
    label: pinnedProjectIds.has(projectId) ? (language === 'zh' ? '取消置頂' : 'Unpin project') : (language === 'zh' ? '置頂專案' : 'Pin project'),
    icon: pinnedProjectIds.has(projectId) ? <PinOff size={16}/> : <Pin size={16}/>,
    run: () => toggleProjectPin(projectId)
  });
  const ownedProjectActions = (project: Project) => [
    projectPinAction(project.id),
    ...(canShareProject(project) ? [{ label: language === 'zh' ? '分享／邀請' : 'Share / invite', icon: <Share2 size={16}/>, run: () => { void handleCreateProjectShareLink(project.id); }, disabled: creatingProjectShareLinkId !== null }] : []),
    { label: language === 'zh' ? '專案管理' : 'Project management', icon: <Users size={16}/>, run: () => handleOpenProjectManagement(project.id) },
    ...(canManageProject(project) ? [
      { label: language === 'zh' ? '重新命名' : 'Rename', icon: <Edit3 size={16}/>, run: () => { void (async () => { const name = await appDialog.prompt({ title: copy.renameProjectPrompt, defaultValue: project.name, confirmLabel: language === 'zh' ? '儲存名稱' : 'Save', cancelLabel: copy.cancel }); if (name !== null) handleRenameProject(project.id, name); })(); } },
      { label: language === 'zh' ? '歸檔專案' : 'Archive project', icon: <Archive size={16}/>, run: () => handleSetProjectArchived(project.id, true) },
      { label: language === 'zh' ? '刪除專案' : 'Delete project', icon: <Trash2 size={16}/>, danger: true, run: () => { void handleDeleteProject(project.id); } }
    ] : [])
  ];

  const projectMemberButton = selectedProjectShareTarget && canViewProjectMembers
    ? <MembersButton language={language} kind="project" status={activeProjectShareStatus} loading={isLoadingProjectShareStatus}
        error={projectShareStatusError} onClick={() => handleOpenProjectManagement(selectedProjectShareTarget.id)}/>
    : null;
  const projectMembersAction = selectedJoinedProject
    ? <>{projectMemberButton}{canShareSelectedProject && <button type="button" className="ui-press setlist-project-members"
        aria-label={language === 'zh' ? '分享專案' : 'Share project'} onClick={() => void handleCreateProjectShareLink(selectedJoinedProject.id)}
        disabled={creatingProjectShareLinkId === selectedJoinedProject.id}><Share2 size={16}/>{language === 'zh' ? '分享' : 'Share'}</button>}</>
    : projectMemberButton ?? (selectedProject && canManageProject(selectedProject)
      ? <button type="button" className="setlist-project-members"
          aria-label={language === 'zh' ? '管理專案：重新命名、歸檔與其他操作' : 'Project settings：Rename, archive and other actions'}
          onClick={() => handleOpenProjectManagement(selectedProject.id)}><MoreHorizontal size={16}/>{language === 'zh' ? '管理' : 'Manage'}</button>
      : null);

  const desktopSetlistListPanel = isSetlistMode && (setlistPanelView === 'list' || !selectedSetlist) ? (
    <>
      <SetlistBrowserHeader key={serializeSetlistProjectFilter(setlistProjectFilter)}
        isRoot={isSetlistRoot} title={selectedProjectFilterLabel}
        backLabel={backToDirectory} onBack={() => handleSelectProject(null)}
        searchLabel={copy.searchSetlists} closeSearchLabel={language === 'zh' ? '關閉搜尋' : 'Close search'}
        searchQuery={setlistSearchQuery} onSearchChange={setSetlistSearchQuery}
        sortLabel={copy.setlistSort} sortMode={setlistSortMode} sortOptions={setlistSortOptions}
        onSortChange={value => setSetlistSortMode(value as SetlistSortMode)}
        countLabel={isSetlistRoot && !normalizedSetlistSearchQuery ? null : normalizedSetlistSearchQuery
          ? `${language === 'zh' ? '搜尋結果' : 'Results'} · ${filteredSetlists.length + filteredJoinedSetlists.length}`
          : `${filteredSetlists.length + filteredJoinedSetlists.length}${language === 'zh' ? ' 份歌單' : ' setlists'}`}
        newAction={(selectedJoinedProject ? selectedJoinedProject.role === 'manager' && !selectedJoinedProject.archived && scopedContent : canCreateTeamSetlists) && <ManagementActions label={language === 'zh' ? '新增' : 'New'} triggerContent={isSetlistRoot ? <><Plus size={16}/>{language === 'zh' ? '新增' : 'New'}</> : <Plus size={18}/>} actions={[
            {label:copy.newSetlist,icon:<ListMusic size={16}/>,run:selectedJoinedProject ? () => void editScopedSetlistHeader('create') : handleCreateSetlist},
            ...(isSetlistRoot && canCreateProject ? [{label:copy.newProject,icon:<FolderTree size={16}/>,run:handleCreateProject}] : [])
          ]}/>}
        projectAction={isSetlistRoot
          ? <ManagementActions label={language === 'zh' ? '歌單與專案操作' : 'Setlist and project actions'} actions={[
              { label: language === 'zh' ? '專案管理' : 'Project management', icon: <FolderTree size={16}/>, run: () => { setShowArchivedProjects(false); handleOpenProjectManagement(); } }
            ]}/>
          : selectedProject
            ? <ManagementActions label={language === 'zh' ? '專案操作' : 'Project actions'} actions={ownedProjectActions(selectedProject)}/>
            : selectedJoinedProject
              ? <ManagementActions label={language === 'zh' ? '專案操作' : 'Project actions'} actions={[projectPinAction(selectedJoinedProject.id)]}/>
              : null}
        contextAction={projectMembersAction}
      />

      <div data-setlist-scroll className={`min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 ${isMultiSelectMode ? 'pb-40' : ''}`}>
        <div>
          {isSetlistRoot && !normalizedSetlistSearchQuery && <div className="setlist-folder-list" data-setlist-folders>
            {rootProjectFolders.map(project => <div key={project.id} className="setlist-folder-item" data-project-folder-row={project.id} data-pinned={pinnedProjectIds.has(project.id) || undefined}>
              <button type="button" className="setlist-folder-row" data-project-folder={project.id} onClick={() => {
                if (project.shared) handleSelectJoinedProject(project.id);
                else handleSelectProject(project.id);
              }}><Folder size={22}/><span><strong>{project.name}{pinnedProjectIds.has(project.id) && <Pin size={13} className="setlist-folder-pin" aria-label={language === 'zh' ? '已置頂' : 'Pinned'}/>}</strong><small>{project.count}{language === 'zh' ? ' 份歌單' : ' setlists'}{project.shared ? (language === 'zh' ? ' · 與我共享' : ' · Shared') : ''}</small></span><ChevronRight size={17}/></button>
              <ManagementActions label={language === 'zh' ? `專案操作：${project.name}` : `Project actions: ${project.name}`} actions={project.owned ? ownedProjectActions(project.owned) : [projectPinAction(project.id)]}/>
            </div>)}
          </div>}
          {filteredSetlists.length === 0 && filteredJoinedSetlists.length === 0 && (!isSetlistRoot || normalizedSetlistSearchQuery || activeProjects.length + joinedProjects.length === 0) && (
            <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">
              {normalizedSetlistSearchQuery ? searchEmptyMessage(setlistSearchQuery, language === 'zh' ? '找不到符合條件的歌單。' : 'No matching setlists.') : showArchivedSetlists && archivedSetlistCount === 0 ? copy.noArchivedSetlists : copy.noSetlists}
            </div>
          )}
          {filteredSetlists.map((item) => {
            const isActive = item.id === selectedSetlist?.id;
            const previewTitles = getSetlistPreviewTitles(item, songs);
            const hiddenSongCount = Math.max(0, item.songs.length - previewTitles.length);
            const projectName = item.projectId
              ? projects.find((project) => project.id === item.projectId)?.name ?? copy.untitledProject
              : copy.ungroupedProject;
            const canManage = canManageSetlist(item);
            const baseStyle = isActive
              ? 'bg-indigo-50'
              : item.archived ? 'bg-gray-50' : 'bg-white';
            return (
              <SwipeActionRow key={item.id} className="border-b border-gray-200"
                onContextMenu={(event) => {
                  if (!canManage) return;
                  event.preventDefault();

                  setlistContextTriggerRef.current = event.currentTarget.querySelector<HTMLElement>('[data-swipe-ignore]') ?? event.currentTarget.querySelector('button');
                  setSetlistContextMenu({ id: item.id, x: event.clientX, y: event.clientY });
                }}
                leftAction={canManage ? { label: item.archived ? copy.unarchiveSetlist : copy.archiveSetlist,
                  accessibleLabel: `${item.archived ? copy.unarchiveSetlist : copy.archiveSetlist} ${item.name || copy.untitledSetlist}`, tone: 'archive',
                  onAction: () => handleSetSetlistArchived(item.id, !item.archived) } : undefined}
                rightAction={canManage ? { label: copy.delete, accessibleLabel: `${copy.delete} ${item.name || copy.untitledSetlist}`, tone: 'delete',
                  onAction: () => handleDeleteSetlist(item.id) } : undefined}
                contentClassName={`setlist-card flex select-none items-start gap-2 px-2 py-3 ${baseStyle}`}
                contentProps={{
                  onTouchStart: event => {
                    setlistLongPressHandledRef.current = false;
                    handleMobileLongPressStart('setlist', item.id, event);
                  },
                  onTouchMove: handleMobileLongPressMove,
                  onTouchEnd: event => {
                    if (mobileLongPressTriggeredRef.current) {
                      mobileLongPressTriggeredRef.current = false;
                      setlistLongPressHandledRef.current = true;
                      event.preventDefault();
                    }
                    handleMobileLongPressEnd();
                  },
                  onTouchCancel: handleMobileLongPressEnd
                }}
              >
                  {canManage && isMultiSelectMode && (
                    <input
                      type="checkbox"
                      checked={multiSelectedSetlistIds.includes(item.id)}
                      onChange={() => toggleMultiSelect(item.id)}
                      onPointerDown={(event) => event.stopPropagation()}
                      onTouchStart={(event) => event.stopPropagation()}
                      aria-label={`${language === 'zh' ? '選取' : 'Select'} ${item.name || copy.untitledSetlist}`}
                      className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-indigo-600"
                    />
                  )}
                  <button
                    type="button"
                    onClick={(event) => {
                      if (setlistLongPressHandledRef.current) {
                        setlistLongPressHandledRef.current = false;
                        return;
                      }
                      if (isMultiSelectMode || event.metaKey || event.ctrlKey) {
                        if (canManage) toggleMultiSelect(item.id);
                        return;
                      }
                      handleSelectSetlist(item.id);
                    }}
                    className="setlist-card-open flex min-w-0 flex-1 items-start gap-2 text-left"
                  >
                    {isSetlistRoot && <ListMusic size={22} className="mt-1 shrink-0 text-gray-500" aria-hidden="true"/>}
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-center gap-2">
                        <div className={`${isPhoneViewport ? 'text-base' : 'text-sm'} min-w-0 truncate font-semibold text-gray-900`}>{item.name || copy.untitledSetlist}</div>
                        {isActive && (
                          <span className="shrink-0 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            {language === 'zh' ? '目前顯示' : 'Current'}
                          </span>
                        )}
                        {item.archived && (
                          <span className="shrink-0 rounded-full bg-gray-200 px-2 py-0.5 text-[10px] font-bold text-gray-600">{copy.archivedSetlistBadge}</span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-gray-500">
                        {normalizedSetlistSearchQuery && <span className="rounded-full bg-gray-100 px-2 py-0.5 font-semibold text-gray-600">{projectName}</span>}
                        <span>{item.songs.length} {isSetlistRoot ? (language === 'zh' ? '首歌曲' : 'songs') : copy.setlistItems}</span>
                      </div>
                      {!isSetlistRoot && previewTitles.length > 0 && (
                        <div className="mt-2 space-y-0.5 text-xs leading-5 text-gray-600">
                          {previewTitles.map((title, index) => (
                            <div key={`${item.id}-${index}`} className="truncate">{index + 1}. {title}</div>
                          ))}
                          {hiddenSongCount > 0 && (
                            <div className="font-semibold text-gray-400">+{hiddenSongCount} {language === 'zh' ? '首' : 'more'}</div>
                          )}
                        </div>
                      )}
                    </div>
                  </button>
                  {canManage && !isMultiSelectMode && <button type="button" data-swipe-ignore aria-label={language==='zh'?item.name+'的歌單操作':'Actions for '+item.name} className="pm-icon-button" onClick={event=>{const rect=event.currentTarget.getBoundingClientRect();setlistContextTriggerRef.current=event.currentTarget;setSetlistContextMenu({id:item.id,x:rect.right,y:rect.bottom});}}><MoreHorizontal size={18}/></button>}
                  {item.archived && canManage && !isMultiSelectMode && (
                    <button
                      type="button"
                      data-swipe-ignore
                      onClick={(event) => {
                        event.stopPropagation();
                        handleSetSetlistArchived(item.id, false);
                      }}
                      className="shrink-0 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-indigo-50 hover:text-indigo-600"
                      title={copy.unarchiveSetlist}
                      aria-label={copy.unarchiveSetlist}
                    >
                      <ArchiveRestore size={15} />
                    </button>
                  )}
              </SwipeActionRow>
            );
          })}
        </div>

        {joinedSetlistsInScope.length > 0 && (
          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold tabular-nums text-gray-500">
              <span>{copy.sharedWithMe}</span>
              <span>{normalizedSetlistSearchQuery ? `${filteredJoinedSetlists.length}/${joinedSetlistsInScope.length}` : joinedSetlistsInScope.length}</span>
            </div>
            {filteredJoinedSetlists.length === 0 && (
              <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">
                {copy.noSetlists}
              </div>
            )}
            {filteredJoinedSetlists.map((item) => {
              const isActive = item.id === selectedSetlist?.id;
              const joinedSongSummaries = getSetlistCardSongSummaries(item);
              const joinedProject = joinedProjects.find((project) => project.setlists.some((setlist) => setlist.id === item.id)) ?? null;
              const hiddenSongCount = Math.max(0, item.songs.length - joinedSongSummaries.length);
              return (
                <div
                  key={item.id}
                  className={`setlist-card border-b border-gray-200 px-2 py-3 ${
                    isActive ? 'bg-indigo-50' : 'bg-white'
                  }`}
                >
                  <button type="button" onClick={() => handleSelectJoinedSetlist(item.id)} className="setlist-card-open w-full text-left">
                    <div className="flex items-center gap-2">
                      <div className={`${isPhoneViewport ? 'text-base' : 'text-sm'} min-w-0 flex-1 truncate font-semibold text-gray-900`}>{item.name || copy.untitledSetlist}</div>
                      {isActive && (
                        <span className="shrink-0 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          {language === 'zh' ? '目前顯示' : 'Current'}
                        </span>
                      )}
                      <span className="shrink-0 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">{copy.joinedSetlistBadge}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-gray-500">
                      <span className="rounded-full bg-indigo-100 px-2 py-0.5 font-semibold text-indigo-700">
                        {joinedProject?.name ?? copy.sharedWithMe}
                      </span>
                      <span>{item.songs.length} {copy.setlistItems}</span>
                      {item.archived && <span>{copy.archivedSetlistBadge}</span>}
                    </div>
                    {joinedSongSummaries.length > 0 ? (
                      <div className="mt-2 space-y-1 text-xs leading-5 text-gray-600">
                        {joinedSongSummaries.map((summary, index) => (
                          <div key={summary.id} className="min-w-0">
                            <div className="truncate">{index + 1}. {summary.title}</div>
                            <div className="break-words text-[11px] leading-4 text-gray-500">{summary.summary}</div>
                          </div>
                        ))}
                        {hiddenSongCount > 0 && (
                          <div className="text-[10px] font-semibold text-gray-400">+{hiddenSongCount} {language === 'zh' ? '首' : 'more'}</div>
                        )}
                      </div>
                    ) : null}
                  </button>
                  {directlyJoinedSetlistIds.has(item.id) && (
                    <div className="setlist-card-actions mt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => void leaveSharedResource('setlist', item.id)}
                      disabled={leavingSharedSetlistId === item.id}
                      className="rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 disabled:cursor-wait disabled:opacity-60"
                    >
                      {leavingSharedSetlistId === item.id ? copy.leavingSetlist : copy.leaveSetlist}
                    </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {(archivedSetlistCount > 0 || (isSetlistRoot && archivedProjectsCount > 0)) && <div className="setlist-archive-bar">
        {archivedSetlistCount > 0 && <button type="button" className="setlist-archive-button ui-press" aria-pressed={showArchivedSetlists}
          aria-label={`${showArchivedSetlists ? copy.hideArchivedSetlists : copy.showArchivedSetlists} (${archivedSetlistCount})`}
          onClick={() => setShowArchivedSetlists(current => !current)}>
          <ListMusic size={16} aria-hidden="true"/>{language === 'zh' ? '歌單歸檔' : 'Archived setlists'}<span>{archivedSetlistCount}</span></button>}
        {isSetlistRoot && archivedProjectsCount > 0 && <button type="button" className="setlist-archive-button ui-press"
          aria-label={`${language === 'zh' ? '已歸檔專案' : 'Archived projects'} (${archivedProjectsCount})`}
          onClick={() => { setShowArchivedProjects(true); setSetlistSearchQuery(''); handleOpenProjectManagement(); }}>
          <Folder size={16} aria-hidden="true"/>{language === 'zh' ? '專案歸檔' : 'Archived projects'}<span>{archivedProjectsCount}</span><ChevronRight size={14} aria-hidden="true"/></button>}
      </div>}
      {desktopSetlistSavedFooter}
    </>
  ) : null;

  const canSelectSetlistSongs = Boolean(setlistSongSelectionKey) && !isSetlistSongSortMode && setlistSongsWithSource.length > 0;
  const startSetlistSongSelection = () => {
    if (!setlistSongSelectionKey) return;
    finishSetlistSongPointerDrag();
    setlistSongSelectionFocus.current = 'first';
    setSetlistSongSelection({ key: setlistSongSelectionKey, ids: new Set() });
  };
  const desktopSetlistDetailPanel = selectedSetlist && isSetlistMode && setlistPanelView === 'detail' ? (
    <>
      <div className="setlist-browser-header" data-setlist-detail-header>
        <button type="button" className="pm-back" onClick={()=>{setIsSetlistActionsMenuOpen(false);setSetlistSongSearchQuery('');setSetlistPanelView('list');}}><ChevronLeft size={17}/>{backToList}</button>
        <div className="setlist-browser-title">
          {isJoinedSetlist || !canEditSelectedSetlist ? <h2 tabIndex={-1}>{selectedSetlist.name || copy.untitledSetlist}</h2> : <input aria-label={language==='zh'?'歌單名稱':'Setlist name'} className="setlist-title-input" value={selectedSetlist.name}
            onFocus={()=>{historyRenameGroup.current=crypto.randomUUID();}} onBlur={()=>{historyRenameGroup.current=undefined;}}
            onChange={event=>handleSetlistNameChange(selectedSetlist.id,event.target.value)} placeholder={copy.untitledSetlist}/>}
          <button type="button" className="drummer-entry drummer-entry-compact" data-drummer-trigger onClick={openDrummerMode} disabled={!setlistPreviewSongs.length}>
            <Drum size={16}/><span>{language === 'zh' ? '鼓手模式' : 'Drummer mode'}</span>
          </button>
          {isSetlistSongSortMode ? <button type="button" className="pm-text-button" onClick={()=>{finishSetlistSongPointerDrag();setIsSetlistSongSortMode(false);}}><Check size={15}/>{language==='zh'?'完成排序':'Done'}</button> : !setlistSongSelectionActive && (isJoinedSetlist || canEditSelectedSetlist || canShareSelectedSetlist || canReorderSelectedSetlist) && <ManagementActions label={language==='zh'?'歌單操作':'Setlist actions'} actions={[
            ...(canReorderSelectedSetlist ? [{label:language==='zh'?'調整歌曲順序':'Reorder songs',icon:<ListMusic size={16}/>,run:()=>setIsSetlistSongSortMode(true)}] : []),
            // The narrow tablet sidebar has no room for this beside the members and add buttons.
            ...(!isPhoneViewport && canSelectSetlistSongs ? [{label:language==='zh'?'多選移除':'Select to remove',icon:<ListChecks size={16}/>,run:startSetlistSongSelection}] : []),
            ...(canShareSelectedSetlist ? [{label:copy.shareCurrentSetlist,icon:<Share2 size={16}/>,run:()=>{void handleCreateShareLink('setlist');},disabled:isExportingPdf||isRevokingSetlistShare}] : []),
            ...(canManageJoinedList ? [
              { label: language === 'zh' ? '重新命名歌單' : 'Rename setlist', icon: <Edit3 size={16}/>, run: () => void editScopedSetlistHeader('rename') },
              { label: copy.delete, icon: <Trash2 size={16}/>, run: () => void editScopedSetlistHeader('delete'), danger: true },
            ] : []),
            ...(!isJoinedSetlist && canEditSelectedSetlist ? [
              {label:copy.moveSetlistToProject,icon:<Folder size={16}/>,run:()=>setProjectPicker({mode:'move',setlistIds:[selectedSetlist.id]})},
              {label:copy.copySetlistToProject,icon:<Copy size={16}/>,run:()=>setProjectPicker({mode:'copy',setlistIds:[selectedSetlist.id]})},
              {label:selectedSetlist.archived?copy.unarchiveSetlist:copy.archiveSetlist,icon:<Archive size={16}/>,run:()=>handleSetSetlistArchived(selectedSetlist.id,!selectedSetlist.archived)},
              {label:copy.delete,icon:<Trash2 size={16}/>,run:()=>handleDeleteSetlist(selectedSetlist.id),danger:true}
            ] : []),
            ...(selectedSetlistIsDirectlyJoined ? [{
              label: copy.leaveSetlist, icon: <LogOut size={16} aria-hidden="true" />,
              run: () => void leaveSharedResource('setlist', selectedSetlist.id),
              danger: true, disabled: leavingSharedSetlistId === selectedSetlist.id
            }] : []),
            ...(selectedSetlistJoinedProject ? [{
              label: copy.leaveProject, icon: <LogOut size={16} aria-hidden="true" />,
              run: () => void leaveSharedResource('project', selectedSetlistJoinedProject.id),
              danger: true, disabled: leavingSharedProjectId === selectedSetlistJoinedProject.id
            }] : [])
          ]}/>}
        </div>
        {isArchivedJoinedSetlist && <p className="text-xs font-medium text-gray-500">
          {language === 'zh' ? '已歸檔，僅供檢視' : 'Archived · View only'}
        </p>}
        {setlistSongSelectionActive ? (
          <div className="setlist-detail-toolbar setlist-song-batch-toolbar" role="group"
            aria-label={language === 'zh' ? '移出選取歌曲' : 'Remove selected songs'}>
            <span className="setlist-song-selection-count" role="status">
              {language === 'zh' ? `已選 ${selectedSetlistSongEntries.length} 首` : `${selectedSetlistSongEntries.length} selected`}
            </span>
            <div className="setlist-detail-actions">
              <button type="button" className="pm-text-button ui-press touch-manipulation"
                disabled={!setlistSongsWithSource.length || historyForwardBusy || globalHistory.busy}
                onClick={() => setSetlistSongSelection(current => {
                  if (!current || current.key !== setlistSongSelectionKey) return current;
                  const ids = setlistSongsWithSource.map(({ item }) => item.id);
                  return { ...current, ids: new Set(ids.every(id => current.ids.has(id)) ? [] : ids) };
                })}>
                {allSetlistSongsSelected ? (language === 'zh' ? '取消全選' : 'Deselect all') : (language === 'zh' ? '全選' : 'Select all')}
              </button>
              <button type="button" className="pm-text-button ui-press" onClick={() => {
                setlistSongSelectionFocus.current = 'trigger';
                setSetlistSongSelection(null);
              }}>{copy.cancel}</button>
              <button type="button" className="pm-text-button setlist-song-batch-remove ui-press"
                disabled={!selectedSetlistSongEntries.length || historyForwardBusy || globalHistory.busy}
                onClick={() => void handleRemoveSetlistSongs(selectedSetlistSongEntries.map(({ item }) => item.id))}>
                <Trash2 size={15} aria-hidden="true" />{language === 'zh' ? '移出選取' : 'Remove selected'}
              </button>
            </div>
          </div>
        ) : <div className="setlist-detail-toolbar">
          <div className="setlist-project-context">
            <span>{setlistSongsWithSource.length}{language === 'zh' ? ' 首歌曲' : ' songs'}</span>
            {canViewSetlistMembers && !isSetlistSongSortMode && <MembersButton language={language} kind="setlist" status={activeSetlistShareStatus}
              loading={isLoadingSetlistShareStatus} error={setlistShareStatusError} onClick={() => setSetlistPanelView('setlistMembers')}/>}
          </div>
          <div className="setlist-detail-actions">
            {isPhoneViewport && canSelectSetlistSongs && (
              <button ref={setlistSongSelectionTrigger} type="button" className="pm-text-button ui-press"
                onClick={startSetlistSongSelection}>{language === 'zh' ? '多選移除' : 'Select to remove'}</button>
            )}
            {canChangeSetlistEntries && !isSetlistSongSortMode && <button ref={setlistAddSongsTrigger} type="button" className="pm-new-button" aria-label={copy.addToSetlist}
              onClick={() => { setSetlistAddSongSelection([]); setSetlistPanelView('addSongs'); }}><Plus size={16}/>{language === 'zh' ? '加入歌曲' : 'Add songs'}</button>}
          </div>
        </div>}
      </div>

      <div data-setlist-detail-scroll className="setlist-detail-scroll">
        {joinedSetlistDisplayPreferencePanel ? <div className="mb-3">{joinedSetlistDisplayPreferencePanel}</div> : null}


        {setlistSongsWithSource.length === 0 ? (
          <div className="mt-3 rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">
            {copy.noSetlistSongs}
          </div>
        ) : (
          <div className="setlist-song-list">
            {setlistSongsWithSource.map(({ item, sourceSong }, index) => {
              const displaySong = item.songData ?? sourceSong;
              const songTitle = displaySong.title || sourceSong.title || copy.untitledSong;
              if (setlistSongSelectionActive) {
                return (
                  <label key={item.id} className="setlist-song-batch-row" data-setlist-song-id={item.id}>
                    <input ref={index === 0 ? firstSetlistSongCheckbox : undefined} type="checkbox" name="setlist-song-entry"
                      checked={setlistSongSelection?.ids.has(item.id) ?? false}
                      aria-label={language === 'zh' ? `選取第 ${index + 1} 首：${songTitle}` : `Select song ${index + 1}: ${songTitle}`}
                      onChange={event => {
                        const checked = event.currentTarget.checked;
                        setSetlistSongSelection(current => {
                          if (current?.key !== setlistSongSelectionKey) return current;
                          const ids = new Set(current.ids);
                          if (checked) ids.add(item.id);
                          else ids.delete(item.id);
                          return { ...current, ids };
                        });
                      }}/>
                    <span className="setlist-song-batch-index" aria-hidden="true">{index + 1}</span>
                    <span className="setlist-song-title"><SongTitle title={songTitle}/></span>
                  </label>
                );
              }
              const isActive = item.id === selectedSetlistSong?.id;
              const effectiveKey = item.overrideKey ?? sourceSong.currentKey;
              const effectiveCapo = resolveSetlistSongCapo(item, sourceSong, setlistCapoResolutionOptions);
              const sourceStatus = isActive && setlistSourceStatuses.has(item.id)
                ? selectedSetlistSourceStatus : setlistSourceStatuses.get(item.id) ?? 'aligned';
              const sourceStatusLabel = getSetlistSourceStatusLabel(sourceStatus, language);
              const effectiveTempo = activePreviewEditSession?.previewIdentity === item.id ? activePreviewEditSession.draftSong.tempo : displaySong.tempo;
              const { version, translator } = getSongDisplayCredits(displaySong);
              const songInfoSummary = [
                !isJoinedSetlist && `${language === 'zh' ? '原調' : 'Original'} ${formatKeyName(displaySong.originalKey, displaySong.originalKeyMode)}`,
                displaySong.timeSignature,
                version,
                translator
              ].filter(Boolean).join(' · ');
              const isDropTarget = dragOverSetlistSongId === item.id;
              const isDragging = draggingSetlistSongId === item.id;

              return (
                <div
                  key={item.id}
                  data-setlist-song-id={item.id}
                  className={`group setlist-song-row ${isSetlistSongSortMode ? 'is-sort-mode' : ''} ${isActive ? 'is-current' : ''} ${isDropTarget ? 'is-drop-target' : ''} ${isDragging ? 'is-dragging' : ''}`}
                >
                  <div className="setlist-song-reading">
                  <div className="setlist-song-heading">
                  {canReorderSelectedSetlist && !isSetlistSongSortMode ? (
                      <button
                        type="button"
                        className="setlist-song-number-handle touch-none cursor-grab active:cursor-grabbing"
                        aria-label={(language === 'zh' ? '拖動排序：' : 'Drag to reorder: ') + displaySong.title}
                        aria-description={language === 'zh' ? `第 ${index + 1} 首。按住後拖動，或使用上下方向鍵調整順序。` : `Song ${index + 1}. Hold and drag, or use the up and down arrow keys to reorder.`}
                        title={language === 'zh' ? '按住編號拖動排序' : 'Hold the number and drag to reorder'}
                        onPointerDown={event => handleSetlistSongDragHandlePointerDown(event, item.id)}
                        onContextMenu={event => event.preventDefault()}
                        onKeyDown={event => {
                          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
                          event.preventDefault();
                          const target = setlistSongsWithSource[index + (event.key === 'ArrowUp' ? -1 : 1)];
                          if (target) moveSetlistSong(item.id, target.item.id);
                        }}
                      >
                        <span className="setlist-song-number">{index + 1}</span>
                        <GripVertical size={12} className="setlist-song-number-grip" aria-hidden="true" />
                      </button>
                    ) : <span className="setlist-song-static-number"><span className="setlist-song-number">{index + 1}</span></span>}
                    {!isSetlistSongSortMode && (canChangeSetlistEntries || (canReorderSelectedSetlist && setlistSongsWithSource.length > 1)) && <SetlistSongActions label={language === 'zh' ? `歌曲操作：${displaySong.title}` : `Song actions: ${displaySong.title}`} removeLabel={copy.removeFromSetlist} onRemove={canChangeSetlistEntries ? () => handleRemoveSetlistSongs([item.id]) : undefined}
                      onPerformanceDetails={scopedContent && canChangeSetlistEntries ? () => {
                        if (performanceRows) setEditingPerformance({ key: scopedListKey, entry: item.id });
                        else { setScopedReadRevision(value => value + 1); toast.info(language === 'zh' ? '正在讀取演出備註，請稍後再開啟。' : 'Loading performance details. Please try again.'); }
                      } : undefined}
                      onMoveUp={canReorderSelectedSetlist && index > 0 ? () => { const prev = setlistSongsWithSource[index - 1]; if (prev) moveSetlistSong(item.id, prev.item.id); } : undefined}
                      onMoveDown={canReorderSelectedSetlist && index < setlistSongsWithSource.length - 1 ? () => { const next = setlistSongsWithSource[index + 1]; if (next) moveSetlistSong(item.id, next.item.id); } : undefined}
                      language={language}
                      barRowCount={(activePreviewEditSession?.previewIdentity === item.id ? activePreviewEditSession.draftSong.barRowCount : displaySong.barRowCount) ?? 2}
                      onBarRowCountChange={canEditSelectedSetlistContent ? count => handleSetlistSongBarRowCountChange(item.id, count) : undefined}
                    />}
                  </div>
                    <button type="button" onClick={() => handleSelectSetlistSong(item.id)} aria-current={isActive ? 'true' : undefined} className="setlist-song-select">
                      <span className="setlist-song-title-line">
                        <span className="setlist-song-title"><SongTitle title={songTitle}/></span>
                        {isActive && <Check size={16} aria-label={language === 'zh' ? '目前顯示' : 'Current song'} className="setlist-song-current" />}
                        {sourceSong.archivedAt || item.sourceArchivedAt ? <span className="setlist-song-archived">{language === 'zh' ? '已移到垃圾桶' : 'In Trash'}</span> : null}
                      </span>
                      {songInfoSummary ? <span className="setlist-song-summary">{songInfoSummary}</span> : null}
                      {performanceRows?.[item.id]?.notes && <span className="setlist-song-summary whitespace-pre-wrap break-words">{performanceRows[item.id].notes}</span>}
                      {sourceStatusLabel && <span className="setlist-song-source-status" data-source-status={sourceStatus}>
                        <ArrowLeftRight size={13} aria-hidden="true" />{sourceStatusLabel}
                      </span>}
                    </button>
                    {canChangeSetlistEntries && editingPerformance?.key === scopedListKey && editingPerformance.entry === item.id && performanceRows && <SetlistPerformanceForm
                      initial={performanceRows[item.id] ?? defaultPerformance} sourceVersion={getSongVersionText(displaySong)} language={language}
                      onClose={() => { setEditingPerformance(null); document.querySelector<HTMLButtonElement>(`[data-setlist-song-id="${CSS.escape(item.id)}"] [aria-haspopup="menu"]`)?.focus(); }}
                      onSave={async (draft, expected) => {
                        const saved = await changeScopedSetlist('performance', selectedSetlist.id, selectedSetlistJoinedProject?.id ?? selectedSetlist.projectId ?? null, { entryId: item.id, ...draft }, expected);
                        if (saved) setAnnotations(prev => prev?.key === scopedListKey ? { ...prev, rows: { ...prev.rows, [item.id]: draft } } : prev);
                        return saved;
                      }}/>}

                  </div>
                  {isSetlistSongSortMode && canReorderSelectedSetlist ? (
                    <div className="setlist-song-sort-actions">
                      <button type="button" onPointerDown={event=>handleSetlistSongDragHandlePointerDown(event,item.id)}     onContextMenu={event=>event.preventDefault()} className="setlist-song-drag touch-none cursor-grab active:cursor-grabbing" style={{WebkitUserSelect:'none'}} aria-label={(language==='zh'?'拖動排序：':'Drag to reorder: ')+displaySong.title}><GripVertical size={16}/></button>
                      <button type="button" className="pm-icon-button" aria-label={(language==='zh'?'上移：':'Move up: ')+displaySong.title} disabled={index===0} onClick={()=>{const previous=setlistSongsWithSource[index-1];if(previous)moveSetlistSong(item.id,previous.item.id);}}><ChevronUp size={18}/></button>
                      <button type="button" className="pm-icon-button" aria-label={(language==='zh'?'下移：':'Move down: ')+displaySong.title} disabled={index===setlistSongsWithSource.length-1} onClick={()=>{const next=setlistSongsWithSource[index+1];if(next)moveSetlistSong(item.id,next.item.id);}}><ChevronDown size={18}/></button>
                    </div>
                  ) : <div className="setlist-song-fields">
                        <div className="min-w-0">
                          <KeyPicker
                            value={effectiveKey}
                            triggerLabel={<span className="setlist-rail-value"><span className="setlist-rail-label">Key</span>{' '}<span>{formatKeyName(effectiveKey, currentKeyMode(sourceSong))}</span></span>}
                            mode={currentKeyMode(sourceSong)}
                            originalMode={currentKeyMode(sourceSong)}
                            language={language}
                            onChange={(key) => {
                              if (!key) return;
                              handleSetlistSongKeyChange(item.id, effectiveKey, effectiveCapo, key);
                            }}
                            label={language==='zh'?'歌單 Key':'Setlist Key'}
                            panelMetaText={isCloudMode ? (language==='zh'?'此歌單共用的演奏調性':'Shared performance key for this setlist') : undefined}
                            originalKey={sourceSong.currentKey}
                            align="left"
                            disabled={!canEditSelectedSetlistKey}
                            buttonClassName="setlist-rail-picker"
                            valueTextClassName="setlist-rail-copy"
                            triggerIconSize={12}
                            touchOptimized={!hasFinePointer}
                          />
                        </div>
                        <div className="min-w-0">
                          <TempoPicker
                            value={effectiveTempo}
                            language={language}
                            disabled={!canEditSelectedSetlistTempo}
                            showOriginalTempo={!isJoinedSetlist} originalTempo={normalizeTempoBpm(sourceSong.tempo)}
                            onAdoptOriginalTempo={canAdoptOriginalTempo && !sourceSong.archivedAt ? tempo => handleAdoptOriginalTempo(item.id, tempo) : undefined}
                            triggerLabel={<span className="setlist-rail-value"><span className="setlist-rail-label">BPM</span><span className={String(effectiveTempo ?? '').length > 4 ? 'is-precise' : undefined}>{effectiveTempo ?? '—'}</span></span>}
                            scopeText={language === 'zh' ? '一般調整只套用到這份歌單。' : 'Ordinary adjustments apply to this setlist only.'}
                            onChange={tempo => handleSetlistSongTempoChange(item.id, tempo)}
                            buttonClassName="setlist-rail-picker"
                          />
                        </div>
                  </div>}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {desktopSetlistSavedFooter}
    </>
  ) : desktopSetlistListPanel;

  const renderTempoControl = (buttonClassName = '') => <TempoPicker
    key={activePreviewIdentity}
    value={activeDraftEditorSong?.tempo}
    language={language}
    disabled={!(isSetlistMode ? canEditSelectedSetlistTempo : canOpenEditor)}
    showOriginalTempo={isSetlistMode && !isJoinedSetlist}
    originalTempo={isSetlistMode ? normalizeTempoBpm(selectedSetlistSourceSong?.tempo) : undefined}
    onAdoptOriginalTempo={isSetlistMode && selectedSetlistSong && selectedSetlistSourceSong && !selectedSetlistSourceSong.archivedAt && canAdoptOriginalTempo
      ? tempo => handleAdoptOriginalTempo(selectedSetlistSong.id, tempo) : undefined}
    scopeText={isSetlistMode
      ? (language === 'zh' ? '一般調整只套用到這份歌單。' : 'Ordinary adjustments apply to this setlist only.')
      : (language === 'zh' ? '調整這首歌曲的原曲速度。' : 'Change the tempo of this library song.')}
    buttonClassName={buttonClassName}
    onChange={tempo => {
      if (isSetlistMode) {
        if (selectedSetlistSong) return handleSetlistSongTempoChange(selectedSetlistSong.id, tempo);
        return;
      }
      if (!canOpenEditor || !activeDraftEditorSong) return;
      if (activePreviewEditSession) {
        applyPreviewEditDraft({ ...activePreviewEditSession.draftSong, tempo }, { mergeKey: 'tempo' });
      } else {
        handleSongChange({ ...song, tempo });
      }
    }}
  />;

  const desktopSetlistAddSongsPanel = selectedSetlist && isSetlistMode && setlistPanelView === 'addSongs' ? (
    <>
      <div className="setlist-add-scroll" data-setlist-add-scroll>
      <div className="setlist-browser-header setlist-add-header">
        <div className="setlist-add-heading">
        <button type="button" className="pm-back" aria-label={copy.backToPreview} onClick={()=>{setIsSetlistActionsMenuOpen(false);setSetlistSongSearchQuery('');setSetlistAddSongSelection([]);setSetlistPanelView('detail');}}><ChevronLeft size={17}/>{selectedSetlist.name || copy.untitledSetlist}</button>
        <div className="setlist-browser-title"><h2 tabIndex={-1}>{copy.addToSetlist}</h2></div>
        </div>
        <p className="pm-header-note">{setlistAddSongSelection.length>0 ? (language==='zh'?`已選 ${setlistAddSongSelection.length} 首`:`${setlistAddSongSelection.length} selected`) : (language==='zh'?'可選多首，同一首可重複加入。':'Select songs; the same song can be added more than once.')}</p>

      </div>
      <div className="setlist-add-search">
        <label className="setlist-browser-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="text"
            value={setlistSongSearchQuery}
            onChange={(event) => {
              setSetlistSongSearchQuery(event.target.value);
              const pane = event.currentTarget.closest<HTMLElement>('[data-setlist-add-scroll]');
              if (pane) pane.scrollTop = 0;
              if (setlistAddSongsResultsRef.current) setlistAddSongsResultsRef.current.scrollTop = 0;
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.keyCode !== 229) {
                event.preventDefault();
                event.currentTarget.blur();
              }
            }}
            enterKeyHint="done"
            aria-label={copy.searchSongsToAdd}
            placeholder={copy.searchSongsToAdd}
          />
        </label>
      </div>

      <div ref={setlistAddSongsResultsRef} className="setlist-detail-scroll" data-setlist-detail-scroll>
        <div className="divide-y divide-gray-200">
          {filteredSongsForSetlist.length === 0 ? (
            <div className="m-3 rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-5 text-center text-sm text-gray-500">
              {canArrangeJoinedSetlist && catalogue?.key !== scopedListKey ? (language === 'zh' ? '正在載入歌曲庫…' : 'Loading songs…')
                : canArrangeJoinedSetlist && catalogue?.failed ? <button type="button" className="pm-text-button" onClick={() => setScopedReadRevision(value => value + 1)}>{language === 'zh' ? '重新載入歌曲庫' : 'Reload songs'}</button>
                : searchEmptyMessage(setlistSongSearchQuery)}
            </div>
          ) : (
            filteredSongsForSetlist.map((librarySong) => {
              const libraryMeta = getSongLibraryMeta(librarySong, copy.editor.shuffle);
              const addedCount = selectedSetlist?.songs.filter((item) => item.songId === librarySong.id).length ?? 0;
              const selectedCount = setlistAddSongSelection.filter((id) => id === librarySong.id).length;
              const isSelected = selectedCount > 0;
              return (
                <div
                  key={`setlist-add-${librarySong.id}`}
                  className={`flex items-center gap-2 py-2 transition-colors ${
                    isSelected
                      ? 'bg-indigo-50'
                      : 'bg-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleSetlistAddSongSelection(librarySong.id)}
                    aria-pressed={isSelected}
                    className="flex min-w-0 flex-1 items-center gap-3 px-3 py-3 text-left"
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-[11px] font-bold transition-colors ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-gray-300 bg-white text-transparent'
                      }`}
                    >
                      {selectedCount > 1 ? selectedCount : <Check size={14} strokeWidth={3} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <div className="truncate text-sm font-semibold text-gray-900">
                          {librarySong.title || copy.untitledSong}
                        </div>
                        {addedCount > 0 && (
                          <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            {language === 'zh' ? '已加入' : 'Added'}{addedCount > 1 ? ` ×${addedCount}` : ''}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-xs text-gray-500" title={libraryMeta.tooltip}>
                        {libraryMeta.primary}
                      </div>
                      {libraryMeta.secondary && (
                        <div className="truncate text-xs text-gray-500" title={libraryMeta.tooltip}>
                          {libraryMeta.secondary}
                        </div>
                      )}
                    </div>
                  </button>
                  {isSelected && (
                    <div className="mr-2 flex shrink-0 items-center gap-1 rounded-lg border border-indigo-200 bg-white p-0.5">
                      <button
                        type="button"
                        onClick={() => decrementSetlistAddSongSelection(librarySong.id)}
                        className="flex h-11 w-11 items-center justify-center rounded-md text-indigo-600 transition-colors hover:bg-indigo-50"
                        aria-label={language === 'zh' ? `減少一份 ${librarySong.title || copy.untitledSong}` : `Remove one ${librarySong.title || copy.untitledSong}`}
                      >
                        <Minus size={14} strokeWidth={3} />
                      </button>
                      <span className="min-w-[1.25rem] text-center text-sm font-bold tabular-nums text-indigo-700">{selectedCount}</span>
                      <button
                        type="button"
                        onClick={() => incrementSetlistAddSongSelection(librarySong.id)}
                        className="flex h-11 w-11 items-center justify-center rounded-md text-indigo-600 transition-colors hover:bg-indigo-50"
                        aria-label={language === 'zh' ? `多加一份 ${librarySong.title || copy.untitledSong}` : `Add one more ${librarySong.title || copy.untitledSong}`}
                      >
                        <Plus size={14} strokeWidth={3} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      </div>
      <div className="setlist-add-actions shrink-0 border-t border-gray-200 bg-white px-4 py-3">
        <button
          type="button"
          disabled={setlistAddSongSelection.length === 0 || isScopedContentSaving}
          onClick={() => handleAddSongsToSetlist(setlistAddSongSelection)}
          className="ui-press flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500 disabled:shadow-none"
        >
          <Plus size={16} />
          <span>
            {setlistAddSongSelection.length > 0
              ? (language === 'zh' ? `加入 ${setlistAddSongSelection.length} 首` : `Add ${setlistAddSongSelection.length}`)
              : (language === 'zh' ? '加入歌曲' : 'Add songs')}
          </span>
        </button>
      </div>

      {!isPhoneViewport && desktopSetlistSavedFooter}
    </>
  ) : desktopSetlistListPanel;

  const showSidebarWorkspacePanels = !isPhoneViewport
    || !isSetlistMode
    || setlistPanelView === 'list'
    || setlistPanelView === 'manageProjects' || setlistPanelView === 'setlistMembers';

  const isRestoringWorkspace = (isAuthConfigured && (authStatus === 'loading' || authStatus === 'offline') && !usingStartupCache)
    || Boolean(authenticatedUser && (workspaceBootstrap?.userId !== authenticatedUser.id || !workspaceBootstrap.ready))
    || (navigationReady && !navigationMemoryReady);
  const startupLibraryName = workspaceBootstrap?.userId === authenticatedUser?.id ? workspaceBootstrap?.libraryName : null;
  const startupError = authStatus === 'offline' && !usingStartupCache
    ? (language === 'zh' ? '目前無法連線，這台裝置尚未快取此工作區。請恢復連線後重試。' : 'No connection or cached workspace is available on this device. Reconnect and retry.')
    : workspaceBootstrap?.userId === authenticatedUser?.id ? workspaceBootstrap?.error : null;
  const startupMessage = startupError
    ? (language === 'zh' ? `無法載入${startupLibraryName ? ` ${startupLibraryName}` : '工作區'}` : `Could not load ${startupLibraryName || 'workspace'}`)
    : language === 'zh'
    ? (startupLibraryName ? `正在載入 ${startupLibraryName}…` : '正在還原工作區…')
    : (startupLibraryName ? `Loading ${startupLibraryName}…` : 'Restoring workspace…');

  useLayoutEffect(() => {
    const pending = invitationTransition.pending;
    if (!pending || pending.destination !== 'app') return;
    if (startupError) { invitationTransition.fail(startupError); return; }
    if (isRestoringWorkspace || isLoadingCloudWorkspace || isSwitchingLibrary || usingStartupCache || !navigationMemoryReady) return;
    const arrived = workspaceMode === 'setlists' && (pending.kind === 'setlist'
      ? selectedSetlistId === pending.id && setlistPanelView === 'detail'
      : (setlistProjectFilter.kind === 'shared-project' || setlistProjectFilter.kind === 'owned-project')
        && setlistProjectFilter.projectId === pending.id && setlistPanelView === 'list');
    if (arrived) invitationTransition.ready(invitationTarget(pending), routeContent => {
      const root = routeContent.querySelector<HTMLElement>('[data-app-root]');
      if (pending.kind === 'project') return root?.querySelector<HTMLElement>('[data-setlist-panel-layer="list"][data-ui-presence="visible"] [data-project-header] h2') ?? null;
      // Read the settled DOM: a hover-expanded sidebar may close during reveal.
      if (root?.querySelector('[data-sidebar-expanded="true"]')) {
        const title = root?.querySelector<HTMLElement>('[data-setlist-panel-layer="detail"][data-ui-presence="visible"] [data-setlist-detail-header] h2, [data-setlist-panel-layer="detail"][data-ui-presence="visible"] .setlist-title-input');
        if (title) return title;
      }
      // On a phone/closed sidebar, focus the visible setlist reading surface,
      // labelled with this setlist rather than an unrelated song's heading.
      return root?.querySelector<HTMLElement>('[data-setlist-preview-pane]') ?? null;
    });
    else invitationTransition.fail(language === 'zh' ? '目前無法開啟這份邀請的內容。請返回邀請，確認權限後重試。' : 'This invitation’s content is unavailable. Return to the invitation and try again.');
  }, [invitationTransition.pending?.ticket, invitationTransition.ready, invitationTransition.fail, startupError,
    isRestoringWorkspace, isLoadingCloudWorkspace, isSwitchingLibrary, usingStartupCache, navigationMemoryReady,
    workspaceMode, selectedSetlistId, setlistPanelView, setlistProjectFilter, language]);

  const appUpdateBlockedReason = isSwitchingLibrary || (isLoadingCloudWorkspace && !isRestoringWorkspace) || globalHistory.busy || historyForwardBusy || activeCloudMutationCount > 0 || pendingWorkspaceSwitch
    ? (language === 'zh' ? '請等目前的操作完成後再更新。' : 'Wait for the current operation to finish.')
    : previewMetaEditTarget || teamDraft.pending
      ? (language === 'zh' ? '請先完成目前的編輯或草稿處理，再更新。' : 'Finish the current editor or draft recovery before updating.')
      : undefined;

  const commitDraftForAppUpdate = useStableEvent((draft: PreviewEditSession) => {
    const canApply = isSetlistMode
      ? canEditSelectedSetlistContent && activeSetlistEditableSong && draft.previewIdentity === selectedSetlistSong?.id
      : canEditTeamSongs && hasSongs && draft.previewIdentity === song?.id;
    if (!canApply) throw new Error(language === 'zh'
      ? '樂譜或編輯權限已變更。請保留目前分頁，確認修改後再更新。'
      : 'The chart or your editing access changed. Keep this tab open and review your edits before updating.');
    commitPreviewEditSession(draft);
  });

  const prepareForAppUpdate = async () => {
    if (appUpdateBlockedReason) throw new Error(appUpdateBlockedReason);
    // A dialog may own text that has not reached workspace state yet.
    if (document.querySelector('dialog[open], [role="dialog"]:not([data-preview-bar-editor])')) {
      throw new Error(language === 'zh' ? '請先完成或關閉目前的編輯視窗，再更新。' : 'Finish or close the open dialog before updating.');
    }
    const scope = historyScope;
    const assertCurrent = () => {
      if (historyLive.current.scope !== scope || libraryTransitionOwnerRef.current) {
        throw new Error(language === 'zh' ? '曲庫已切換，請重新按更新。' : 'The library changed. Please try updating again.');
      }
    };
    await waitForWorkspaceStateCommit();
    assertCurrent();
    const draft = previewEditSessionRef.current;
    if (draft?.dirty) {
      commitDraftForAppUpdate(draft);
      await waitForWorkspaceStateCommit();
    }
    if (joinedHistoryWork.current.pending) await joinedHistoryWork.current.queue;
    const pendingSave = workspacePersistenceInFlightRef.current;
    if (pendingSave) {
      if (isTeamWorkspace) await pendingSave.catch(() => undefined);
      else await pendingSave;
      await waitForWorkspaceStateCommit();
    }
    assertCurrent();
    const latest = exitFlushRef.current;
    if (!latest.isDirty) return;
    if (latest.isTeam) {
      const checkpoint = latest.userId && latest.libraryId
        ? teamDraft.checkpoint(latest.userId, latest.libraryId) : null;
      if (!checkpoint) throw new Error(language === 'zh'
        ? '本機團隊草稿尚未準備好。請等草稿讀取完成後，再按立即更新。'
        : 'The local team draft is not ready. Wait for it to finish loading, then choose Update now.');
      try {
        // Updating the app is safe once the draft is durable. Team uploads
        // still go through the normal save and permission checks.
        const durable = await checkpoint;
        await setTeamDraftRetry(durable, false);
      } catch {
        throw new Error(language === 'zh'
          ? '無法將團隊修改儲存為本機草稿。請保留此分頁，儲存修改後再更新。'
          : 'Could not keep the team edits as a local draft. Keep this tab open and save your changes before updating.');
      }
      teamDraftsAwaitingReview.current.add(scope);
    } else {
      await persistHistoryBaseline.current(latest.songs, latest.setlists, latest.projects);
    }
    assertCurrent();
  };

  useEffect(() => {
    if (!isApplyingAppUpdate) return;
    const stopEditingKeys = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') event.preventDefault();
      event.stopImmediatePropagation();
    };
    window.addEventListener('keydown', stopEditingKeys, true);
    return () => window.removeEventListener('keydown', stopEditingKeys, true);
  }, [isApplyingAppUpdate]);

  const draftSource = isSetlistMode ? selectedSetlistSong?.songData ?? selectedSetlistSourceSong : song;
  const draftScope = canOpenEditor && activePreviewIdentity && draftSource && !isRestoringWorkspace
    && !usingStartupCache && !isLoadingCloudWorkspace && !isSwitchingLibrary && !teamDraft.pending
    && (!authenticatedUser || (hasVerifiedAuth && activeLibraryId && workspaceOwnerId === authenticatedUser.id))
    ? JSON.stringify([authenticatedUser?.id ?? null, activeLibraryId, isSetlistMode ? selectedSetlistId : null, activePreviewIdentity])
    : null;

  return (
    <>
    <ShortcutTooltip language={language} />
    <AppUpdateNotice language={language} hidden={isPerformanceMode || Boolean(drummerSession)}
      savesTeamDraft={isTeamWorkspace && (workspaceIsDirty || Boolean(previewEditSession?.dirty))}
      blockedReason={appUpdateBlockedReason} prepare={prepareForAppUpdate} onUpdatingChange={setIsApplyingAppUpdate} />
    {isRestoringWorkspace && <AppLoadingScreen message={startupMessage}
      error={startupError}
      onRetry={() => { retryAuthentication?.(); setWorkspaceBootstrapAttempt(attempt => attempt + 1); }} retryLabel={language === 'zh' ? '重試' : 'Retry'}
      slowHint={language === 'zh' ? '連線較慢，仍在嘗試連線到伺服器…' : 'The connection is slow. Still trying to reach the server…'} />}
    <div
      data-app-root
      data-performing={isPerformanceMode || undefined}
      ref={appViewportRef}
      inert={isApplyingAppUpdate || isRestoringWorkspace || isSwitchingLibrary || globalHistory.busy || historyForwardBusy ? true : undefined}
      aria-hidden={isRestoringWorkspace || undefined}
      aria-busy={isApplyingAppUpdate || isRestoringWorkspace || isSwitchingLibrary || globalHistory.busy || historyForwardBusy}
      className="fixed inset-x-0 top-0 flex h-[100dvh] min-h-0 min-w-0 overflow-hidden bg-[#F5F5F4] font-sans text-[#1C1917] selection:bg-indigo-100 selection:text-indigo-900 dark:bg-[color:var(--color-surface-muted)] dark:text-[color:var(--color-text)] dark:selection:bg-[color:var(--color-indigo-800)] dark:selection:text-[color:var(--color-indigo-100)]"
      style={{
        // Preserve preview measurement geometry behind the opaque startup screen.
        visibility: isRestoringWorkspace ? 'hidden' : undefined,
        // Keep the app clear of the iOS status bar / notch (Capacitor). These are
        // 0 in a normal browser, so the web build is unaffected.
        paddingTop: 'env(safe-area-inset-top)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)'
      }}
    >
      {draftScope && draftSource && activePreviewIdentity && <PreviewDraftRecovery key={draftScope} recoveryRef={previewRecoveryRef} scope={draftScope}
        identity={activePreviewIdentity} source={draftSource} session={activePreviewEditSession} language={language}
        onRestore={draft => {
          setIsLyricsMode(false);
          setIsMobileNavOpen(false);
          setPreviewMetaEditTarget(null);
          setPreviewSectionActionTarget(null);
          setActiveSectionId(draft.target.sectionId);
          const bar = findSongBar(draft.draftSong, draft.target);
          setActiveBar(bar ? { sIdx: bar.sectionIndex, bIdx: bar.barIndex } : null);
          setPreviewEditSession(draft);
          requestAnimationFrame(() => requestAnimationFrame(refreshPreviewEditAnchorRect));
        }} />}
      <LegacyDraftRecovery key={authenticatedUser?.id} account={authenticatedUser?.email || authenticatedUser?.id}
        onRecover={handleLegacyRecovery}
        enabled={!!activeLibraryId && personalCloudLibrary?.id === activeLibraryId && !usingStartupCache && !isSwitchingLibrary
          && !isLoadingCloudWorkspace && !workspaceIsDirty && workspaceOwnerId === authenticatedUser?.id} />
      <TeamDraftRecovery draft={activeRetry ? null : teamDraft.pending} error={teamDraft.error} onDiscard={() => void (async () => {
        if (teamSaveScope && conflictScope.current === teamSaveScope && activeLibraryId && cloudRepositoryRef.current) {
          const current = await cloudRepositoryRef.current.loadLibraryWorkspace(activeLibraryId);
          if (retrySnapshot.current.scope !== teamSaveScope) return;
          setSongs(current.songs); setSavedSongs(current.songs);
          setSetlists(current.setlists); setSavedSetlists(current.setlists);
          setProjects(current.projects); setSavedProjects(current.projects);
          conflictScope.current = null;
          teamDraftsAwaitingReview.current.delete(teamSaveScope);
          setSyncStatus('saved');
        }
        await teamDraft.dismiss();
      })().catch(error => toast.error(workspaceSaveError(error, language)))} onRestore={() => void (async () => {
        const draft = teamDraft.pending;
        if (!draft) return;
        const reviewingConflict = teamSaveScope && conflictScope.current === teamSaveScope;
        const repository = cloudRepositoryRef.current;
        const currentWorkspace = reviewingConflict && repository && activeLibraryId ? await repository.loadLibraryWorkspace(activeLibraryId) : { songs, setlists, projects };
        if (retrySnapshot.current.scope !== teamSaveScope || cloudRepositoryRef.current !== repository) return;
        const conflictingSetlist = conflictingAiSetlist({ ...draft.workspace,
          setlistRevisions: editedSetlistRevisions(draft.workspace.setlists, draft.baseline.setlists)
        }, currentWorkspace);
        if (conflictingSetlist) {
          toast.error(language === 'zh' ? `「${conflictingSetlist.name}」已有新的 AI 編排，團隊草稿已保留。` :
            `“${conflictingSetlist.name}” has a newer AI arrangement. Your team draft was kept.`, {
            id: 'ai-team-draft-conflict',
            action: { label: language === 'zh' ? '下載草稿' : 'Download draft',
              run: () => { void downloadRecoveryData(draft, 'ChordMaster-team-draft.json'); } }
          });
          return;
        }
        const restored = restoreTeamDraft(draft, currentWorkspace);
        if (restored.conflicts > 0) {
          const confirmed = await appDialog.confirm({
            title: '確認覆蓋雲端修改',
            message: `有 ${restored.conflicts} 個項目同時在雲端被修改。恢復會以草稿內容取代這些項目，確定繼續？`,
            confirmLabel: '以草稿取代',
            cancelLabel: copy.cancel,
            tone: 'danger',
          });
          if (!confirmed) return;
        }
        if (retrySnapshot.current.scope !== teamSaveScope) return;
        if (reviewingConflict) {
          setSavedSongs(currentWorkspace.songs); setSavedSetlists(currentWorkspace.setlists); setSavedProjects(currentWorkspace.projects);
          reviewedSave.current = compactTeamDraft({ ...draft, workspace: restored.workspace, baseline: currentWorkspace });
          conflictScope.current = null;
        }
        const now = Date.now();
        const renew = <T extends { id: string; updatedAt: number }>(items: T[], saved: T[]) => items.map((item) =>
          saved.some((other) => other.id === item.id && JSON.stringify(other) === JSON.stringify(item)) ? item : { ...item, updatedAt: now });
        if (teamSaveScope) teamDraftsAwaitingReview.current.add(teamSaveScope);
        const liveAssignments = new Map(currentWorkspace.setlists.map(item => [item.id, item.assignedToCurrentUser]));
        setSongs(renew(restored.workspace.songs, savedSongs));
        setSetlists(renew(restored.workspace.setlists.map(item => ({
          ...item, assignedToCurrentUser: liveAssignments.get(item.id) === true
        })), savedSetlists));
        setProjects(renew(restored.workspace.projects, savedProjects));
        teamDraft.restored();
      })().catch(error => toast.error(workspaceSaveError(error, language)))} />

      <AnimatePresence initial={false} custom={uiMotion}>
        {isSwitchingLibrary && (
          <PresenceSurface
            key="library-switching"
            {...backdropMotion}
            className="absolute inset-0 z-[300] flex items-center justify-center bg-white/80 dark:bg-stone-950/70"
            role="status"
            aria-live="polite"
          >
            <PresenceSurface
              {...modalMotion}
              className="flex items-center gap-2 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm font-bold text-stone-700 shadow-xl dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            >
              <LoaderCircle size={18} className="animate-spin text-indigo-600" />
              <span>{language === 'zh' ? '正在切換曲庫…' : 'Switching library…'}</span>
            </PresenceSurface>
          </PresenceSurface>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false} custom={uiMotion}>
        {isKeyboardShortcutsOpen && (
          <KeyboardShortcutsDialog
            key="keyboard-shortcuts"
            language={language}
            onClose={() => setIsKeyboardShortcutsOpen(false)}
          />
        )}
      </AnimatePresence>

      {usesOverlaySidebar && (
        <motion.button
          initial={false}
          animate={{ opacity: isSidebarExpanded ? 1 : 0 }}
          transition={{ duration: sidebarMotionDuration, ease: UI_DRAWER_EASE }}
          data-sidebar-backdrop
          inert={isPerformanceMode || !isSidebarExpanded ? true : undefined}
          aria-hidden={!isSidebarExpanded ? true : undefined}
          tabIndex={isSidebarExpanded ? 0 : -1}
          style={{ pointerEvents: isSidebarExpanded ? 'auto' : 'none' }}
          type="button"
          onClick={() => {
            if (isPhoneViewport) {
              setIsMobileNavOpen(false);
            } else {
              setIsSidebarPinned(false);
              setIsSidebarHovered(false);
            }
          }}
          className="absolute inset-0 z-40 bg-stone-950/10"
          aria-label={copy.collapseSongList}
        />
      )}

      {/* Navigation Rail / Sidebar */}
      <aside
        data-sidebar
        data-sidebar-expanded={isSidebarExpanded}
        inert={isPerformanceMode || (isPhoneViewport && !isMobileNavOpen) ? true : undefined}
        aria-hidden={isPhoneViewport && !isMobileNavOpen ? true : undefined}
        className={isPhoneViewport
          ? 'absolute inset-y-0 left-0 z-50 overflow-hidden'
          : 'pointer-events-none relative z-50 flex-shrink-0 overflow-visible'}
        style={{ width: isPhoneViewport ? resolvedSidebarWidth : sidebarShellWidth, ...(isPhoneViewport ? { pointerEvents: isMobileNavOpen ? 'auto' : 'none' } : {}) }}
      >
        <motion.div
          data-sidebar-shell
          initial={{ transform: sidebarShellTarget, opacity: sidebarShellOpacity }}
          animate={sidebarShellMotion}
          onPointerOverCapture={rememberSidebarPointer}
          onPointerDownCapture={rememberSidebarPointer}
          onMouseEnter={handleSidebarHoverTrigger}
          onMouseMove={handleSidebarHoverTrigger}
          onMouseLeave={() => {
            if (drummerWorkspaceActive.current) return;
            suppressSidebarHoverUntilMove.current = false;
            if (!isSidebarPinned) setIsSidebarHovered(false);
          }}
          className={`absolute inset-y-0 left-0 flex ${
            isPhoneViewport
              ? 'overflow-hidden rounded-r-[28px] border-r border-gray-200 bg-white shadow-[0_24px_60px_rgba(15,23,42,0.18)] dark:border-[color:var(--color-border)] dark:bg-[color:var(--color-surface)]'
              : 'pointer-events-none'
          }`}
          // Keep the list's geometry stable; only its presentation moves. The
          // desktop workspace adopts its final width once, never on each frame.
          style={{ width: `${resolvedSidebarWidth}px` }}
        >
          {sidebarReservesSpace && !isPhoneViewport && (
            <button
              type="button"
              onMouseDown={handleSidebarResizeStart}
              className="pointer-events-auto absolute right-0 top-1/2 z-50 h-14 w-5 -translate-y-1/2 cursor-col-resize bg-transparent"
              title={copy.resizeSongList}
              aria-label={copy.resizeSongList}
            >
              <span className="absolute right-[2px] top-1/2 h-12 w-[8px] -translate-y-1/2 rounded-full border border-indigo-100 bg-white shadow-sm" />
            </button>
          )}
          {!isPhoneViewport && (
            <div
              data-sidebar-rail
              className="pointer-events-auto relative z-10 flex h-full shrink-0 flex-col items-center gap-3 border-r border-gray-200 bg-white py-4 sm:py-5 dark:border-[color:var(--color-border)] dark:bg-[color:var(--color-surface)]"
              style={{ width: `${collapsedSidebarWidth}px` }}
            >
              <div className="w-11 h-11 rounded-2xl overflow-hidden shadow-lg shadow-emerald-900/10 ring-1 ring-gray-200">
                <img src={logoSrc} alt="ChordMaster" className="h-full w-full object-cover" />
              </div>

              <button
                type="button"
                data-sidebar-toggle
                aria-expanded={isSidebarExpanded}
                onPointerDown={event => pressSidebarControl(event, toggleSidebar)}
                onClick={event => clickSidebarControl(event, toggleSidebar)}
                className={`ui-press w-11 h-11 rounded-2xl flex items-center justify-center transition-colors ${
                  isSidebarExpanded
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
                title={isSidebarExpanded ? copy.collapseSongList : copy.pinSongList}
              >
                <ChevronRight size={18} className={`ui-motion-chevron ${isSidebarExpanded ? 'rotate-180' : ''}`} />
              </button>

              <div className="flex w-full flex-col items-center gap-2 px-2">
                <div data-sidebar-workspace-switch className="relative flex flex-col items-center gap-2">
                  {/* Static tiles + one sliding highlight, so switching glides instead of blinking. */}
                  <span aria-hidden="true" className="pointer-events-none absolute left-0 top-0 h-11 w-11 rounded-2xl bg-gray-100" />
                  <span aria-hidden="true" className="pointer-events-none absolute left-0 top-[52px] h-11 w-11 rounded-2xl bg-gray-100" />
                  <span aria-hidden="true" data-sidebar-workspace-highlight ref={sidebarHighlightRef}
                    className="pointer-events-none absolute left-0 top-0 h-11 w-11 rounded-2xl bg-indigo-600 shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
                    style={{ transform: `translateY(${isSetlistMode ? 52 : 0}px)` }} />
                  <button
                    type="button"
                    data-sidebar-workspace="songs"
                    aria-expanded={isSidebarExpanded && !isSetlistMode}
                    onPointerDown={event => pressSidebarControl(event, () => { slideSidebarHighlight('songs', () => openSidebarWorkspace('songs')); })}
                    onClick={event => clickSidebarControl(event, () => { slideSidebarHighlight('songs', () => openSidebarWorkspace('songs')); })}
                    className={`relative w-11 h-11 rounded-2xl flex items-center justify-center transition-colors duration-300 ${
                      !isSetlistMode ? 'text-white' : 'text-gray-600 hover:bg-gray-900/5'
                    }`}
                    title={copy.songs}
                  >
                    <FileText size={18} />
                  </button>
                  <button
                    type="button"
                    data-sidebar-workspace="setlists"
                    aria-expanded={isSidebarExpanded && isSetlistMode}
                    onPointerDown={event => pressSidebarControl(event, () => { slideSidebarHighlight('setlists', () => openSidebarWorkspace('setlists')); })}
                    onClick={event => clickSidebarControl(event, () => { slideSidebarHighlight('setlists', () => openSidebarWorkspace('setlists')); })}
                    className={`relative w-11 h-11 rounded-2xl flex items-center justify-center transition-colors duration-300 ${
                      isSetlistMode ? 'text-white' : 'text-gray-600 hover:bg-gray-900/5'
                    }`}
                    title={projectDirectoryLabel}
                  >
                    <ListMusic size={18} />
                  </button>
                </div>
                {canEditTeamSongs && (
                  <button
                    type="button"
                    onClick={handleCreateSong}
                    disabled={isSetlistMode}
                    aria-hidden={isSetlistMode || undefined}
                    tabIndex={isSetlistMode ? -1 : undefined}
                    className={`ui-press w-11 h-11 rounded-2xl flex items-center justify-center bg-indigo-50 text-indigo-600 transition-[opacity,transform,background-color] duration-200 hover:bg-indigo-100 ${
                      isSetlistMode ? 'pointer-events-none scale-75 opacity-0' : 'scale-100 opacity-100'
                    }`}
                    title={copy.newSong}
                  >
                    <Plus size={18} />
                  </button>
                )}
                <div className="mt-3 flex w-full justify-center border-t border-gray-200 pt-3">
                  <button type="button" data-drummer-trigger onClick={openDrummerMode} disabled={!selectedSetlist || !setlistPreviewSongs.length}
                    className="ui-press flex h-11 w-11 items-center justify-center rounded-2xl bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-40"
                    title={language === 'zh' ? '鼓手模式' : 'Drummer mode'} aria-label={language === 'zh' ? '鼓手模式' : 'Drummer mode'}><Drum size={18}/></button>
                </div>
              </div>

              <div className="mt-auto flex w-full flex-col items-center gap-3 px-2">
                <div className="flex flex-col items-center gap-1 text-[11px] font-semibold text-gray-500">
                  <span>{isSetlistMode ? copy.setlists : copy.songs}</span>
                  <div className="min-w-10 rounded-full bg-gray-100 px-2 py-1 text-center text-xs font-bold tabular-nums text-gray-700">
                    {isSetlistMode ? setlists.length : userLibrarySongs.length}
                  </div>
                </div>
                <div className="flex w-full flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAppViewChange('about')}
                    className={`ui-press flex h-11 w-11 items-center justify-center rounded-2xl transition-colors ${
                      activeAppView === 'about'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                    }`}
                    title={activeAppView === 'about' ? copy.backToPreview : copy.about}
                    aria-label={activeAppView === 'about' ? copy.backToPreview : copy.about}
                  >
                    <Info size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAppViewChange('help')}
                    className={`ui-press flex h-11 w-11 items-center justify-center rounded-2xl transition-colors ${
                      activeAppView === 'help'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                    }`}
                    title={activeAppView === 'help' ? copy.backToPreview : copy.help}
                    aria-label={activeAppView === 'help' ? copy.backToPreview : copy.help}
                  >
                    <BookOpen size={18} />
                  </button>
                  {!isPerformanceMode && (
                    <button
                      type="button"
                      onClick={() => setIsKeyboardShortcutsOpen(true)}
                      className={`ui-press flex h-11 w-11 items-center justify-center rounded-2xl transition-colors ${
                        isKeyboardShortcutsOpen
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                      }`}
                      aria-label={language === 'zh' ? '開啟快捷鍵' : 'Open keyboard shortcuts'}
                      aria-keyshortcuts={WORKSPACE_SHORTCUTS.help}
                    >
                      <Keyboard size={18} />
                    </button>
                  )}
                  {isAuthenticated ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (usingStartupCache) {
                          toast.info(connectionDetail);
                          if (!cacheConnecting) { retryAuthentication?.(); setWorkspaceBootstrapAttempt(attempt => attempt + 1); }
                        } else if (isOfflineMode) toast.info(showTeamSaveStatus ? syncStatusFeedback : connectionDetail);
                        else if (syncWaiting || syncStatus === 'syncing') toast.info(syncStatusFeedback);
                        else if (syncStatus === 'failed') toast.error(syncStatusFeedback);
                        else toast.success(syncStatusFeedback);
                      }}
                      className={`ui-press flex h-11 w-11 items-center justify-center rounded-2xl ring-1 ring-inset transition-colors ${syncStatusTone}`}
                      title={`${language === 'zh' ? '同步狀態' : 'Sync status'}: ${syncStatusFeedback}`}
                      aria-label={`${language === 'zh' ? '同步狀態' : 'Sync status'}: ${syncStatusFeedback}`}
                    >
                      {syncWaiting
                        ? <Cloud size={18} />
                        : syncStatus === 'syncing'
                        ? <LoaderCircle size={18} className="motion-safe:animate-spin" />
                        : isOfflineMode
                          ? <CloudOff size={18} />
                          : syncStatus === 'failed'
                            ? <CloudAlert size={18} />
                            : <CloudCheck size={18} />}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => toast.info(copy.localModeWarning)}
                      className="ui-press flex h-11 w-11 items-center justify-center rounded-2xl bg-gray-100 text-gray-500 ring-1 ring-inset ring-gray-200/70 transition-colors hover:bg-gray-200"
                      title={`${language === 'zh' ? '同步狀態' : 'Sync status'}: ${language === 'zh' ? '本地模式（未連線雲端）' : 'Local mode (not synced)'}`}
                      aria-label={`${language === 'zh' ? '同步狀態' : 'Sync status'}: ${language === 'zh' ? '本地模式（未連線雲端）' : 'Local mode (not synced)'}`}
                    >
                      <HardDrive size={18} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          <motion.div
            initial={{ transform: sidebarContentTarget, opacity: sidebarContentOpacity }}
            animate={sidebarContentMotion}
            data-sidebar-content
            inert={!isSidebarExpanded ? true : undefined}
            className={`min-w-0 min-h-0 shrink-0 flex flex-col ${isPhoneViewport ? '' : 'overflow-hidden border-r border-gray-200 bg-white dark:border-[color:var(--color-border)] dark:bg-[color:var(--color-surface)]'} ${!isPhoneViewport && !sidebarReservesSpace ? 'rounded-r-[28px] shadow-[0_24px_60px_rgba(15,23,42,0.18)]' : ''}`}
            style={{ width: resolvedSidebarWidth - collapsedSidebarWidth, pointerEvents: isSidebarExpanded ? 'auto' : 'none' }}
          >
            {isPhoneViewport && !(isSetlistMode && setlistPanelView === 'addSongs') && (
              <MobileSidebarNavigation
                logoSrc={logoSrc} songsLabel={copy.songs} setlistsLabel={projectDirectoryLabel}
                aboutLabel={copy.about} helpLabel={copy.help} doneLabel={copy.done}
                moreLabel={language === 'zh' ? '更多導覽選項' : 'More navigation options'}
                active={isSheetView ? (isSetlistMode ? 'setlists' : 'songs') : null}
                onSongs={() => { setWorkspaceMode('songs'); setActiveAppView('sheet'); }}
                onSetlists={() => {
                  setWorkspaceMode('setlists'); setActiveAppView('sheet');
                }}
                onAbout={() => { handleAppViewChange('about'); setIsMobileNavOpen(false); }}
                onHelp={() => { handleAppViewChange('help'); setIsMobileNavOpen(false); }}
                onClose={() => { setIsMobileNavOpen(false); setIsMobileSetlistToolsOpen(false); }}
              />
            )}

            {showSidebarWorkspacePanels ? librarySwitcherPanel : null}

            <div ref={mobileWorkspaceContentRef} data-mobile-workspace-content className="flex min-h-0 flex-1 flex-col">
            {isSetlistMode ? (
              <SwipeActionGroup resetKey={`${activeLibraryId ?? 'local'}:${setlistPanelView}:${serializeSetlistProjectFilter(setlistProjectFilter)}`}>
              <SetlistNavigator
                view={setlistPanelView}
                path={[
                  ...((setlistProjectFilter.kind === 'owned-project' || setlistProjectFilter.kind === 'shared-project') ? [serializeSetlistProjectFilter(setlistProjectFilter)] : []),
                  ...((setlistPanelView === 'detail' || setlistPanelView === 'addSongs' || setlistPanelView === 'setlistMembers') ? ['setlist:' + selectedSetlistId] : []),
                  ...(setlistPanelView === 'manageProjects' ? selectedProject ? ['members'] : ['archived-projects', ...(managedProject ? [managedProject.id] : [])] : []),
                  ...(setlistPanelView === 'setlistMembers' ? ['members'] : []),
                  ...(setlistPanelView === 'addSongs' ? ['add-songs'] : [])
                ]}
                busy={Boolean(setlistOpening.opening)}
                ready={navigationMemoryReady}
                motion={uiMotion}
                list={desktopSetlistListPanel}
                detail={desktopSetlistDetailPanel}
                addSongs={desktopSetlistAddSongsPanel}
                manageProjects={desktopSetlistProjectsPanel}
                setlistMembers={setlistMembersPanel}
              />
              </SwipeActionGroup>
            ) : (
              inSongTrash ? <section className="song-library-panel" data-song-library aria-label={language === 'zh' ? '垃圾桶' : 'Trash'}>
                <header className="song-library-header">
                  <div className="song-library-bulk-heading">
                    <button type="button" autoFocus className="song-library-button ui-press" onClick={() => { setSongTrashOpen(false); focusLibraryActions(); }}>
                      <ChevronLeft size={16}/>{language === 'zh' ? '返回歌曲庫' : 'Back to library'}
                    </button>
                    <button type="button" disabled={!trashedSongs.length || historyForwardBusy} className="song-library-button is-danger ui-press" onClick={() => void deleteFromSongTrash(trashedSongs, true)}>
                      {language === 'zh' ? '清空垃圾桶' : 'Empty Trash'}
                    </button>
                  </div>
                  <h2 className="font-bold text-danger">{language === 'zh' ? '垃圾桶' : 'Trash'} ({trashedSongs.length})</h2>
                </header>
                <SongLibraryResults items={trashedSongs} language={language} queryKey={historyScope} renderRow={item => (
                  <div className="song-library-row flex flex-wrap items-center gap-2 p-2" key={item.id}>
                    <span className="min-w-0 flex-1 break-words">{item.title || copy.untitledSong}</span>
                    <button type="button" className="song-library-button ui-press" disabled={historyForwardBusy}
                      aria-label={language === 'zh' ? `還原：${item.title}` : `Restore: ${item.title}`}
                      onClick={() => void setSongsInTrash([item.id], false).catch(error => toast.error(error instanceof Error ? error.message : copy.cloudSyncFailed))}>
                      {language === 'zh' ? '還原' : 'Restore'}
                    </button>
                    <button type="button" className="song-library-button is-danger ui-press" disabled={historyForwardBusy}
                      aria-label={language === 'zh' ? `永久刪除：${item.title}` : `Delete permanently: ${item.title}`}
                      onClick={() => void deleteFromSongTrash([item], false)}><Trash2 size={16}/></button>
                  </div>
                )}>
                  {!trashedSongs.length && <p className="song-library-empty" role="status">{language === 'zh' ? '垃圾桶是空的' : 'Trash is empty'}</p>}
                </SongLibraryResults>
              </section> :
              <div className="song-library-panel" data-song-library>
                <header className="song-library-header">
                  {isPickingShareSongs ? <div className="song-library-bulk-heading">
                    <h2 ref={sharePickerHeading} tabIndex={-1} className="text-base font-bold">{language === 'zh' ? '選擇要分享的歌曲' : 'Choose songs to share'}</h2>
                    <button type="button" className="song-library-button is-muted ui-press" disabled={isCreatingSongShare} onClick={() => { setLibraryActionMode('browse'); focusLibraryActions(); }}>{copy.cancel}</button>
                  </div> : <h2 className="sr-only">{language === 'zh' ? '歌曲庫' : 'Song library'}</h2>}
                  <div className="song-library-toolbar">
                    <label className="song-library-search">
                      <Search size={16} aria-hidden="true" />
                      <input
                        type="text"
                        value={librarySearchQuery}
                        onChange={(event) => setLibrarySearchQuery(event.target.value)}
                        placeholder={language === 'zh' ? '搜尋歌名、歌詞或作者' : 'Search titles, lyrics or writers'}
                        aria-label={copy.searchSongs}
                      />
                    </label>
                    {canEditTeamSongs && !isPickingShareSongs && (
                      <div ref={libraryHeaderActions} className="song-library-header-actions">
                        <button type="button" className="song-library-button song-library-create" onClick={handleCreateSong} aria-label={copy.newSong} title={copy.newSong}>
                          <Plus size={16} aria-hidden="true" /><span>{copy.newSong}</span>
                        </button>
                        <ManagementActions label={language === 'zh' ? '歌曲庫操作' : 'Song library actions'} actions={[
                          { label: isLibraryEditing ? (language === 'zh' ? '完成管理' : 'Finish managing') : (language === 'zh' ? '管理歌曲' : 'Manage songs'), icon: <Edit3 size={16} />, run: handleToggleLibraryEditing },
                          ...(!isTeamWorkspace && !isLibraryEditing ? [{ label: language === 'zh' ? '批次分享歌曲…' : 'Share multiple songs…', icon: <Share2 size={16} aria-hidden="true" />, run: openShareSongPicker, disabled: activeLibrarySongs.length === 0 }] : []),
                          { label: copy.exportJson, icon: <Download size={16} />, run: handleExportSongLibraryJson },
                          ...(canCopyPersonalSongsToTeam ? [{ label: language === 'zh' ? '複製到團隊…' : 'Copy to team…', icon: <Upload size={16} />, run: () => void handleOpenTeamSongImport(), disabled: isImportingPersonalSongs }] : []),
                          ...(!isTeamWorkspace ? [{ label: copy.importJson, icon: <Upload size={16} />, run: handleImportSongLibraryClick }] : []),
                          ...(isTeamWorkspace && personalCloudLibrary && personalCloudLibrary.id !== activeLibraryId ? [{ label: language === 'zh' ? '從個人區批量匯入' : 'Import personal songs', icon: <Copy size={16} />, run: () => void handleOpenTeamSongImport(), disabled: isImportingPersonalSongs }] : []),
                          { label: language === 'zh' ? `垃圾桶 (${trashedSongs.length})` : `Trash (${trashedSongs.length})`, danger: true, icon: <Trash2 size={16} />, run: () => { setLibraryActionMode('browse'); setSelectedLibrarySongIds([]); setSongTrashOpen(true); } }
                        ]} />
                      </div>
                    )}
                  </div>

                  <input ref={importLibraryInputRef} type="file" accept="application/json,.json" onChange={handleImportSongLibrary} className="hidden" />
                  {!isPickingShareSongs && <>
                    <SongLibraryFilters language={language} scope={libraryScope} onScopeChange={scope => { setLibraryScope(scope); if (scope !== 'all') libraryPreferences.refresh(); }} filters={libraryFilters} onChange={setLibraryFilters} keys={libraryFilterOptions.keys} meters={libraryFilterOptions.meters}
                      trailing={libraryScope === 'recent' ? null : <span className="song-library-sort" title={`${language === 'zh' ? '歌曲排序' : 'Sort songs'}：${{ 'updated-desc': language === 'zh' ? '最近更新' : 'Recently updated', 'created-desc': language === 'zh' ? '最近添加' : 'Recently added', 'name-asc': language === 'zh' ? '名稱 A→Z' : 'Name A→Z' }[librarySortMode] ?? ''}`}>
                        <ArrowDownWideNarrow size={18} aria-hidden="true" />
                        <select
                          value={librarySortMode}
                          onChange={(event) => setLibrarySortMode(event.target.value as LibrarySortMode)}
                          aria-label={language === 'zh' ? '歌曲排序' : 'Sort songs'}
                        >
                          <option value="updated-desc">{language === 'zh' ? '最近更新' : 'Recently updated'}</option>
                          <option value="created-desc">{language === 'zh' ? '最近添加' : 'Recently added'}</option>
                          <option value="name-asc">{language === 'zh' ? '名稱 A→Z' : 'Name A→Z'}</option>
                        </select>
                      </span>} />
                    {libraryPreferences.syncStatus === 'error' && <div className="song-library-preference-status" role="status"><span>{language === 'zh' ? '收藏與最近使用尚未同步，歌曲儲存或連線恢復後會重試。' : 'Favorites and recent songs have not synced. They will retry after songs save or the connection returns.'}</span><button type="button" className="song-library-button" onClick={libraryPreferences.refresh}>{language === 'zh' ? '重試' : 'Retry'}</button></div>}
                  </>}
                  {libraryActionMode !== 'browse' && (() => {
                    const selectedSongs = selectedLibrarySongs;
                    const visibleSelectedCount = filteredSongs.filter((item) => selectedLibrarySongIds.includes(item.id)).length;
                    const hiddenSelectedCount = selectedLibrarySongIds.length - visibleSelectedCount;
                    return (
                      <fieldset disabled={isCreatingSongShare} aria-label={language === 'zh' ? '已選歌曲操作' : 'Selected song actions'} className={`song-library-bulk min-w-0${isPickingShareSongs ? ' is-sharing' : ''}`} data-library-bulk>
                        <LibrarySelectionSummary songs={selectedSongs} language={language} onRemove={handleToggleSongBulkSelection} onClear={() => setSelectedLibrarySongIds([])} />
                        <div className="song-library-bulk-heading">
                          <div>
                            <button type="button" onClick={handleToggleSelectAllFilteredSongs} className="song-library-button">
                              {filteredSongs.length > 0 && filteredSongs.every((item) => selectedLibrarySongIds.includes(item.id))
                                ? (language === 'zh' ? '取消全選' : 'Deselect all')
                                : (language === 'zh' ? '全選目前結果' : 'Select results')}
                            </button>
                            {isLibraryEditing && <button type="button" onClick={() => setLibraryActionMode('browse')} className="song-library-button is-muted" aria-label={language === 'zh' ? '完成管理' : 'Finish managing'}>
                              {copy.done}
                            </button>}
                          </div>
                        </div>
                        {hiddenSelectedCount > 0 && <p className="song-library-bulk-note">{language === 'zh' ? `另有 ${hiddenSelectedCount} 首在其他搜尋結果中` : `${hiddenSelectedCount} selected songs are outside these results`}</p>}
                        <div className="song-library-bulk-actions">
                          {isLibraryEditing && canCopyPersonalSongsToTeam && <button type="button" className="song-library-button ui-press" disabled={isImportingPersonalSongs || !selectedSongs.length} onClick={() => void handleOpenTeamSongImport(selectedSongs.map(item => item.id))}><Upload size={15}/><span>{language === 'zh' ? `複製到團隊 (${selectedSongs.length})…` : `Copy to team (${selectedSongs.length})…`}</span></button>}
                          <button
                            type="button"
                            onClick={() => void handleShareLibrarySongs()}
                            disabled={selectedSongs.length === 0 || isCreatingSongShare}
                            className="song-library-button ui-press"
                            title={language === 'zh' ? '分享全部已選歌曲，包含其他搜尋結果中的選取' : 'Share the entire selection, including songs outside these results'}
                          >
                            {isCreatingSongShare ? <LoaderCircle size={15} aria-hidden="true" className="motion-safe:animate-spin" /> : <Share2 size={15} aria-hidden="true" />}
                            <span aria-live="polite">{isCreatingSongShare ? (language === 'zh' ? '準備分享中…' : 'Preparing link…') : (language === 'zh' ? `分享 (${selectedSongs.length})` : `Share (${selectedSongs.length})`)}</span>
                          </button>
                          {isLibraryEditing && <>
                            <button type="button" disabled={!selectedSongs.length} className="song-library-button is-danger" onClick={() => void moveSongsToTrash(selectedLibrarySongIds)}>
                              <Trash2 size={15}/>{language === 'zh' ? '移到垃圾桶' : 'Move to Trash'} ({selectedSongs.length})
                            </button>
                            {!isTeamWorkspace && <button type="button" disabled={selectedSongs.length < 2} onClick={() => void handleRemoveLibrarySongDuplicates()} className="song-library-button is-muted">
                              <Copy size={15}/>{language === 'zh' ? '移除所選重複歌曲' : 'Move selected duplicates to Trash'}
                            </button>}
                          </>}
                        </div>
                      </fieldset>
                    );
                  })()}
                </header>
                <SongLibraryResults items={filteredSongs} language={language}
                  queryKey={JSON.stringify([normalizedLibrarySearchQuery, libraryScope, libraryFilters, librarySortMode, authenticatedUser?.id, activeLibraryId, isTeamWorkspace, songTrashOpen, isPickingShareSongs])}
                  renderRow={item => (
                    <SongLibraryRow
                      key={item.id}
                      item={item}
                      language={language}
                      isActive={item.id === song.id}
                      isSelected={selectedLibrarySongIds.includes(item.id)}
                      isFavorite={libraryPreferences.favoriteIds.has(item.id)}
                      lyricsSnippet={libraryLyricMatches.has(item.id) ? librarySearch.lyricsSnippet(item.lyricsDoc) : null}
                      mode={libraryActionMode}
                      isCreatingSongShare={isCreatingSongShare}
                      isTeamWorkspace={isTeamWorkspace}
                      canEditTeamSongs={canEditTeamSongs}
                      canCopyPersonalSongsToTeam={canCopyPersonalSongsToTeam}
                      isImportingPersonalSongs={isImportingPersonalSongs}
                      editors={isTeamWorkspace ? songEditorsById.get(item.id) : undefined}
                      teamSourceStatus={teamSourceStatuses[item.id]}
                      onAction={handleLibraryRowAction}
                      onTitleChange={handleLibraryRowTitleChange}
                      onTitleFocus={setLibraryTitleEditingSongId}
                      onTitleCommit={handleLibraryRowTitleCommit}
                      onTouchStart={handleLibraryRowTouchStart}
                      onTouchMove={handleLibraryRowTouchMove}
                      onTouchEnd={handleLibraryRowTouchEnd}
                      onTouchCancel={handleLibraryRowTouchCancel}
                    />
                  )}>
                  {filteredSongs.length > 0 && <div className="song-library-options">
                    <span className="song-library-count">
                      {normalizedLibrarySearchQuery || hasLibraryFilters
                        ? (language === 'zh' ? `${filteredSongs.length} / ${activeLibrarySongs.length} 首` : `${filteredSongs.length} / ${activeLibrarySongs.length} songs`)
                        : (language === 'zh' ? `${activeLibrarySongs.length} 首歌曲` : `${activeLibrarySongs.length} songs`)}
                      {libraryScope === 'recent' && <span className="song-library-sort-note">{language === 'zh' ? ' · 依最近開啟排序' : ' · Last opened first'}</span>}
                    </span>

                  </div>}
                  {filteredSongs.length === 0 && (
                    <div className="song-library-empty">
                      <p>{normalizedLibrarySearchQuery ? searchEmptyMessage(librarySearchQuery) : hasLibraryFilters ? (language === 'zh' ? '此範圍沒有符合條件的歌曲。' : 'No songs match this scope and filters.') : (language === 'zh' ? '歌曲庫還沒有歌曲。' : 'Your song library is empty.')}</p>
                      {!isPickingShareSongs && libraryScope === 'favorites' && <p>{language === 'zh' ? '點歌曲旁的星號，就能加入收藏。' : 'Use the star beside a song to add it to Favorites.'}</p>}
                      {!isPickingShareSongs && libraryScope === 'recent' && <p>{language === 'zh' ? '開啟過的歌曲會列在這裡。' : 'Songs you open appear here.'}</p>}
                      {hasLibraryFilters && <button type="button" className="song-library-button" onClick={() => { setLibraryScope('all'); setLibraryFilters(EMPTY_LIBRARY_FILTERS); }}>{language === 'zh' ? '顯示全部歌曲' : 'Show all songs'}</button>}
                      {normalizedLibrarySearchQuery ? (
                        <button type="button" className="song-library-button" onClick={() => setLibrarySearchQuery('')}>{language === 'zh' ? '清除搜尋' : 'Clear search'}</button>
                      ) : !isPickingShareSongs && canEditTeamSongs && !hasLibraryFilters ? (
                        <button type="button" className="song-library-button" onClick={handleCreateSong}><Plus size={16} />{copy.newSong}</button>
                      ) : null}
                    </div>
                  )}
                </SongLibraryResults>
                {desktopSetlistSavedFooter}
              </div>
            )}
            </div>
          </motion.div>
        </motion.div>
      </aside>

      {/* Main Content */}
      <main data-main-panel inert={isPerformanceMode || undefined} className="flex min-w-0 flex-1 flex-col">
        {((!isAuthenticated && !phoneBarKeyboardOpen && !localModeBannerDismissed) || authUiError || authUiMessage || isLoadingCloudWorkspace) && (
          <div className={`flex flex-shrink-0 items-center gap-2 border-b ${
            authUiError
              ? 'border-rose-200 bg-rose-50'
              : isAuthenticated
                ? 'border-emerald-200 bg-emerald-50'
                : 'border-sky-200 bg-sky-50'
          } ${isPhoneViewport ? 'px-3 py-1.5' : 'px-4 py-2 sm:px-6 xl:px-8'}`}>
            <p
              className={`font-medium ${
                authUiError
                  ? 'text-rose-700'
                  : isAuthenticated
                    ? 'text-emerald-700'
                    : 'text-sky-800'
              } ${isPhoneViewport ? 'text-xs leading-5' : 'text-sm'}`}
            >
              {authUiError
                ?? authUiMessage
                ?? (isLoadingCloudWorkspace
                  ? copy.cloudSyncSyncing
                  : (!isAuthenticated
                    ? (isPhoneViewport
                      // One line on a phone; the full warning is a tap away.
                      ? <button type="button" data-local-mode-short className="truncate text-left underline decoration-dotted underline-offset-2" onClick={() => toast.info(copy.localModeWarning)}>{copy.localModeShort}</button>
                      : copy.localModeWarning)
                    : syncStatusLabel))}
            </p>
            {!authUiError && !authUiMessage && !isLoadingCloudWorkspace && !isAuthenticated && (
              <button type="button" data-dismiss-local-mode-banner
                className="ui-press -my-1 ml-auto inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sky-700 hover:bg-sky-100"
                aria-label={language === 'zh' ? '關閉提示（可從同步狀態再次查看）' : 'Dismiss (available again from sync status)'}
                title={language === 'zh' ? '關閉提示（可從同步狀態再次查看）' : 'Dismiss (available again from sync status)'}
                onClick={() => {
                  setLocalModeBannerDismissed(true);
                  try { window.localStorage.setItem(LOCAL_MODE_BANNER_DISMISSED_KEY, '1'); } catch { /* per-device convenience only */ }
                }}><X size={16} aria-hidden="true" /></button>
            )}
          </div>
        )}

        {isTeamWorkspace && (teamLibraryUpdatePending || (workspaceMode === 'songs' && (songPresence.failed || songEditorsById.has(song.id)))) ? (
          <div className="shrink-0 border-b border-gray-200" data-library-live-status>
            {teamLibraryUpdatePending ? (
              <div className="flex flex-wrap items-center gap-3 bg-amber-50 px-3 py-2 text-amber-800 sm:px-6">
                <RefreshCw size={15} className="shrink-0" />
                <p className="min-w-0 flex-1 text-xs font-semibold sm:text-sm">
                  {language === 'zh'
                    ? '團隊曲庫有新版本。先儲存目前的歌曲修改，再載入更新。'
                    : 'The team library has an update. Save the current song changes before loading it.'}
                </p>
                <button
                  type="button"
                  onClick={() => void handleApplyPendingTeamLibraryUpdate()}
                  disabled={isRefreshingTeamLibrary}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-amber-600 disabled:cursor-wait disabled:opacity-60"
                >
                  {isRefreshingTeamLibrary ? <LoaderCircle size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                  <span>{language === 'zh' ? '儲存並載入' : 'Save & load'}</span>
                </button>
              </div>
            ) : null}

            {!teamLibraryUpdatePending && workspaceMode === 'songs' ? (
              <div className="flex items-center px-3 py-2 text-xs text-gray-500 sm:px-6">
                {songPresence.failed
                  ? (language === 'zh' ? '編輯狀態暫時中斷，正在重新連線' : 'Editor status unavailable. Reconnecting.')
                  : songEditorsById.has(song.id)
                    ? <SongEditingNotice editors={songEditorsById.get(song.id)!} language={language} compact />
                    : null}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Top Control Bar */}
        <header data-topbar data-phone-toolbar-overlay={phoneToolbarOverlay || undefined} hidden={phoneBarKeyboardOpen} data-lyrics-reading={isLyricsWorkspace && isLyricsReading && isLyricsContinuous || undefined} className={`z-40 flex-shrink-0 border-b border-gray-200 bg-white/95 dark:border-[color:var(--color-border)] dark:bg-[color:var(--color-surface)]/95 ${
          isPhoneViewport
            ? 'px-3 py-2.5'
            : usesDenseDesktopHeader
              ? 'px-4 py-2.5 sm:px-5 xl:px-6'
              : 'px-4 py-3 sm:px-6 sm:py-4 xl:px-8'
        }`}>
          {isPhoneViewport ? (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  ref={mobileNavTriggerRef}
                  onClick={() => {
                    setIsMobileNavOpen((current) => !current);
                    setIsMobileActionsSheetOpen(false);
                    setIsMobileMetadataOpen(false);
                  }}
                  className="ui-press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-700 shadow-sm transition-colors hover:border-indigo-200 hover:text-indigo-600"
                  aria-label={isMobileNavOpen ? copy.collapseSongList : copy.pinSongList}
                  title={isMobileNavOpen ? copy.collapseSongList : copy.pinSongList}
                >
                  <ChevronRight size={18} className={`ui-motion-chevron ${isMobileNavOpen ? 'rotate-180' : ''}`} />
                </button>

                <img src={logoSrc} alt="ChordMaster" className="h-9 w-9 rounded-xl shadow-sm ring-1 ring-gray-200" />

                {/* The logo already says ChordMaster; give its line to what's open and where. */}
                <div className="min-w-0 flex-1" data-phone-title onClick={revealPhoneToolbar}>
                  <div className="flex min-w-0 items-center gap-1.5"><span className="truncate text-sm font-bold tracking-tight text-[color:var(--color-text)]">{activeAppViewLabel}</span></div>
                  <div className="mt-0.5 flex min-w-0 items-center gap-1.5">
                    {isSheetView ? (
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        isSetlistMode
                          ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                          : 'bg-stone-100 text-stone-700 ring-1 ring-stone-200'
                      }`}>
                        {workspaceModeBadge}
                      </span>
                    ) : null}
                    {connectionIndicator}
                    {phoneWorkspaceName && phoneWorkspaceName !== activeAppViewLabel
                      ? <span className="truncate text-[11px] font-medium text-gray-500">{phoneWorkspaceName}</span>
                      : !isSheetView ? <span className="truncate text-[11px] font-medium text-gray-500">{APP_NAME}</span> : null}
                  </div>
                </div>

                {!isAuthenticated ? (
                  <button
                    type="button"
                    onClick={() => void handleGoogleSignIn()}
                    disabled={!isAuthConfigured}
                    title={isAuthConfigured ? undefined : (language === 'zh' ? '這個版本沒有設定雲端登入，歌曲會保存在本機。' : 'Cloud sign-in is not configured in this build; songs are saved on this device.')}
                    className="ui-press inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-700 px-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50"
                    aria-label={copy.continueWithGoogle}
                  >
                    <LogIn size={16} />
                    <span>{language === 'zh' ? '登入' : 'Sign in'}</span>
                  </button>
                ) : null}

                {isLyricsWorkspace && isLyricsReading && isLyricsContinuous && <button type="button" onClick={handleToggleLyricsMode}
                  className={`${getMobileTopbarActionClassName('accent')} shrink-0`} title={copy.lyricsMode} aria-label={copy.lyricsMode}>
                  <FileText size={16} />
                </button>}

                <button
                  type="button"
                  onClick={() => {
                    setMobileActionsSection('sheet');
                    setIsMobileActionsSheetOpen(true);
                    setIsMobileNavOpen(false);
                    setIsMobileMetadataOpen(false);
                  }}
                  className="ui-press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-700 shadow-sm transition-colors hover:border-indigo-200 hover:text-indigo-600"
                  aria-label={copy.editor.more}
                  title={copy.editor.more}
                >
                  <MoreHorizontal size={18} />
                </button>

                {notificationBell}
              </div>

              {isSheetView && !(isLyricsWorkspace && isLyricsReading && isLyricsContinuous) ? (
                <div data-mobile-toolbar-row data-tucked={phoneToolbarTucked || undefined} inert={phoneToolbarTucked || undefined}>
                <ScrollFadeRow className="flex items-center gap-2">
                  <button type="button" onClick={handleToggleHandwriting} disabled={!authenticatedUser}
                    title={handwritingLabel} aria-label={handwritingLabel} aria-pressed={isHandwriting}
                    className={`${getMobileTopbarActionClassName(isHandwriting ? 'primary' : 'default')} shrink-0 disabled:opacity-40`}>
                    <Edit3 size={16} />
                  </button>
                  {lyricsToolbar(<button
                    type="button"
                    onClick={handleToggleLyricsMode}
                    className={`${getMobileTopbarActionClassName(isLyricsMode ? 'accent' : 'default')} shrink-0`}
                    title={copy.lyricsMode}
                    aria-label={copy.lyricsMode}
                  >
                    <FileText size={16} />
                  </button>)}

                  {renderReferenceButtons(`${getMobileTopbarActionClassName('default')} shrink-0`, {
                    activeClassName: `${getMobileTopbarActionClassName('primary')} shrink-0`
                  })}

                  <KeyPicker
                    value={isSetlistMode ? currentSetlistKey : song.currentKey}
                    mode={isSetlistMode && selectedSetlistSourceSong ? currentKeyMode(selectedSetlistSourceSong) : currentKeyMode(song)}
                    originalMode={isSetlistMode && selectedSetlistSourceSong ? currentKeyMode(selectedSetlistSourceSong) : song.originalKeyMode ?? 'major'}
                    language={language}
                    onModeChange={!isSetlistMode ? mode => handleKeyChange(song.currentKey, mode) : undefined}
                    onChange={(key, mode) => {
                      if (!key) {
                        return;
                      }

                      if (isSetlistMode) {
                        handleSetlistKeyChange(key);
                      } else {
                        handleKeyChange(key, mode);
                      }
                    }}
                    label={copy.key}
                    originalKey={isSetlistMode ? selectedSetlistSourceSong?.currentKey ?? null : song.originalKey}
                    panelMetaText={isSetlistMode ? selectedSetlistSourceSong?.currentKey ?? '' : getKeyOptionMeta(song.currentKey)}
                    triggerDensity="compact"
                    disabled={!canChangeCurrentKey}
                    buttonClassName="h-10 min-w-[58px] shrink-0 rounded-xl px-2.5 disabled:!cursor-default disabled:!opacity-100"
                    metaTextClassName="hidden"
                    triggerIconSize={14}
                  />

                  <CapoPicker
                    value={isSetlistMode ? currentSetlistCapo : currentCapo}
                    currentKey={isSetlistMode ? currentSetlistKey : song.currentKey}
                    onChange={(capo) => {
                      if (isSetlistMode) {
                        handleSelectedSetlistCapoChange(capo);
                      } else {
                        handleSongChange({ ...song, capo });
                      }
                    }}
                    label="Capo"
                    disabled={!canChangeCurrentCapo}
                    triggerDensity="compact"
                    buttonClassName="h-10 min-w-[58px] shrink-0 rounded-xl px-2.5"
                    showPlayKey={false}
                    triggerIconSize={14}
                  />

                  {renderTempoControl('h-10 rounded-xl')}
                  {renderSetlistDisplayModeControl()}

                  {!isSetlistMode && (
                    <>
                      <button
                        type="button"
                        onClick={handleToggleSongNashvilleMode}
                        disabled={!canEditTeamSongs}
                        className={`${mobileTopbarToggleChipClassName(song.showNashvilleNumbers)} shrink-0`}
                        title={language === 'zh' ? `級數和弦（123）：${song.showNashvilleNumbers ? '開' : '關'}` : `Number chords (123): ${song.showNashvilleNumbers ? 'on' : 'off'}`}
                        aria-label={copy.nashvilleModeLabel}
                        aria-pressed={Boolean(song.showNashvilleNumbers)}
                      >
                        <span className={inlineModeBadgeClassName(song.showNashvilleNumbers)}>123</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSongChange({ ...song, showAbsoluteJianpu: !song.showAbsoluteJianpu })}
                        disabled={!canEditTeamSongs}
                        className={`${mobileTopbarToggleChipClassName(song.showAbsoluteJianpu)} shrink-0`}
                        title={language === 'zh' ? `固定調簡譜（1=C）：${song.showAbsoluteJianpu ? '開' : '關'}` : `Fixed-key jianpu (1=C): ${song.showAbsoluteJianpu ? 'on' : 'off'}`}
                        aria-label={copy.fixedDoModeLabel}
                        aria-pressed={Boolean(song.showAbsoluteJianpu)}
                      >
                        <span className={inlineModeBadgeClassName(song.showAbsoluteJianpu)}>1=C</span>
                      </button>
                    </>
                  )}
                </ScrollFadeRow>
                </div>
              ) : null}
            </div>
          ) : usesDenseDesktopHeader ? (
            <div className="flex items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  <img src={logoSrc} alt="ChordMaster" className="h-8 w-8 rounded-xl shadow-sm ring-1 ring-gray-200" />
                  <h2 className="truncate font-display text-lg font-bold tracking-tight text-gray-900 dark:text-[color:var(--color-text)]">{APP_NAME}</h2>
                  {connectionIndicator ?? <span className="rounded-full bg-gray-100 px-2 py-1 text-[10px] font-bold text-gray-500">
                    v{APP_VERSION}
                  </span>}
                </div>

                <div className="h-4 w-px shrink-0 bg-gray-200" />

                <div className="flex min-w-0 items-center gap-2">
                  <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${
                    isSetlistMode
                      ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                      : 'bg-stone-100 text-stone-700 ring-1 ring-stone-200'
                  }`}>
                    {workspaceModeBadge}
                  </span>
                  {denseHeaderShowsContextLabel ? (
                    <span className="max-w-[24rem] truncate text-sm font-medium text-gray-500">
                      {activeAppViewLabel}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
                <div ref={toolbarActionLabelsRef} className="flex min-w-0 flex-1 overflow-x-auto no-scrollbar">
                  <div data-toolbar-label-content className="ml-auto flex w-max shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleHandwriting}
                    disabled={!authenticatedUser}
                    title={authenticatedUser ? handwritingLabel : (language === 'zh' ? '登入後使用個人筆記' : 'Sign in to use personal notes')}
                    aria-label={handwritingLabel}
                    aria-pressed={isHandwriting}
                    className={`${isHandwriting ? desktopToolbarPrimaryActionClassName : desktopToolbarActionClassName} disabled:cursor-default disabled:opacity-40`}
                  >
                    <Edit3 size={14} />
                    <span data-toolbar-action-label aria-hidden={!toolbarActionLabelsVisible} className={toolbarActionLabelsVisible ? undefined : 'pointer-events-none absolute invisible'}>{language === 'zh' ? '手寫' : 'Write'}</span>
                  </button>

                  {lyricsToolbar(<button
                    type="button"
                    onClick={handleToggleLyricsMode}
                    title={copy.lyricsMode}
                    aria-label={copy.lyricsMode}
                    className={desktopToolbarToggleClassName(isLyricsMode, 'accent')}
                  >
                    <FileText size={14} />
                    <span data-toolbar-action-label aria-hidden={!toolbarActionLabelsVisible} className={toolbarActionLabelsVisible ? undefined : 'pointer-events-none absolute invisible'}>{compactLyricsToggleLabel}</span>
                  </button>)}

                  <button
                    type="button"
                    onClick={handleEnterPerformanceMode}
                    title={copy.performanceMode}
                    aria-label={copy.performanceMode}
                    className={desktopToolbarActionClassName}
                  >
                    <Play size={14} />
                    <span data-toolbar-action-label aria-hidden={!toolbarActionLabelsVisible} className={toolbarActionLabelsVisible ? undefined : 'pointer-events-none absolute invisible'}>{copy.performanceMode}</span>
                  </button>

                  {renderReferenceButtons(denseToolbarActionClassName, {
                    showLabels: denseToolbarShowsLabels,
                    activeClassName: denseToolbarShowsLabels
                      ? desktopToolbarPrimaryActionClassName
                      : denseToolbarPrimaryActionClassName
                  })}

                  <KeyPicker
                    value={isSetlistMode ? currentSetlistKey : song.currentKey}
                    mode={isSetlistMode && selectedSetlistSourceSong ? currentKeyMode(selectedSetlistSourceSong) : currentKeyMode(song)}
                    originalMode={isSetlistMode && selectedSetlistSourceSong ? currentKeyMode(selectedSetlistSourceSong) : song.originalKeyMode ?? 'major'}
                    language={language}
                    onModeChange={!isSetlistMode ? mode => handleKeyChange(song.currentKey, mode) : undefined}
                    onChange={(key, mode) => {
                      if (!key) {
                        return;
                      }

                      if (isSetlistMode) {
                        handleSetlistKeyChange(key);
                      } else {
                        handleKeyChange(key, mode);
                      }
                    }}
                    label={copy.key}
                    originalKey={isSetlistMode ? selectedSetlistSourceSong?.currentKey ?? null : song.originalKey}
                    panelMetaText={isSetlistMode ? selectedSetlistSourceSong?.currentKey ?? '' : getKeyOptionMeta(song.currentKey)}
                    triggerDensity="compact"
                    disabled={!canChangeCurrentKey}
                    buttonClassName={`${denseToolbarShowsLabels ? 'min-w-[60px]' : 'min-w-[56px]'} h-9 shrink-0 whitespace-nowrap rounded-lg px-2.5 disabled:!cursor-default disabled:!opacity-100`}
                    metaTextClassName="hidden"
                    triggerIconSize={14}
                  />

                  <CapoPicker
                    value={isSetlistMode ? currentSetlistCapo : currentCapo}
                    currentKey={isSetlistMode ? currentSetlistKey : song.currentKey}
                    onChange={(capo) => {
                      if (isSetlistMode) {
                        handleSelectedSetlistCapoChange(capo);
                      } else {
                        handleSongChange({ ...song, capo });
                      }
                    }}
                    label="Capo"
                    disabled={!canChangeCurrentCapo}
                    triggerDensity="compact"
                    buttonClassName={`${denseToolbarShowsLabels ? 'min-w-[70px]' : 'min-w-[58px]'} h-9 shrink-0 whitespace-nowrap rounded-lg px-2.5`}
                    showPlayKey={denseToolbarShowsLabels && mainViewportWidth >= 1820}
                    triggerIconSize={14}
                  />

                  {renderTempoControl()}
                  {renderSetlistDisplayModeControl()}

                  {!isSetlistMode && (
                    <>
                      <button
                        type="button"
                        onClick={handleToggleSongNashvilleMode}
                        disabled={!canEditTeamSongs}
                        title={language === 'zh' ? `級數和弦（123）：${song.showNashvilleNumbers ? '開' : '關'}` : `Number chords (123): ${song.showNashvilleNumbers ? 'on' : 'off'}`}
                        aria-label={copy.nashvilleModeLabel}
                        aria-pressed={Boolean(song.showNashvilleNumbers)}
                        className={denseToolbarToggleClassName(song.showNashvilleNumbers)}
                      >
                        <span className={`inline-flex min-w-[24px] items-center justify-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none ${
                          song.showNashvilleNumbers
                            ? 'border-indigo-200 bg-white/70 text-current'
                            : 'border-gray-200 bg-gray-50 text-gray-600'
                        }`}>
                          123
                        </span>
                        {denseToolbarShowsLabels ? <span>{copy.nashvilleModeLabel}</span> : null}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSongChange({ ...song, showAbsoluteJianpu: !song.showAbsoluteJianpu })}
                        disabled={!canEditTeamSongs}
                        title={language === 'zh' ? `固定調簡譜（1=C）：${song.showAbsoluteJianpu ? '開' : '關'}` : `Fixed-key jianpu (1=C): ${song.showAbsoluteJianpu ? 'on' : 'off'}`}
                        aria-label={copy.fixedDoModeLabel}
                        aria-pressed={Boolean(song.showAbsoluteJianpu)}
                        className={denseToolbarToggleClassName(song.showAbsoluteJianpu)}
                      >
                        <span className={`inline-flex min-w-[28px] items-center justify-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none ${
                          song.showAbsoluteJianpu
                            ? 'border-indigo-200 bg-white/70 text-current'
                            : 'border-gray-200 bg-gray-50 text-gray-600'
                        }`}>
                          1=C
                        </span>
                        {denseToolbarShowsLabels ? <span>{copy.fixedDoModeLabel}</span> : null}
                      </button>
                    </>
                  )}
                  </div>
                </div>

                <div ref={toolbarOverflowMenuRef} className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsToolbarOverflowMenuOpen((current) => !current)}
                    className={denseToolbarMenuButtonClassName}
                    aria-haspopup="menu"
                    aria-expanded={isToolbarOverflowMenuOpen}
                    aria-label={copy.editor.more}
                    title={copy.editor.more}
                  >
                    <MoreHorizontal size={16} />
                  </button>
                  {toolbarOverflowPanel}
                </div>

                {notificationBell}
                {isAuthenticated ? (
                  <div ref={googleAccountMenuRef} className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsGoogleAccountMenuOpen((current) => !current)}
                      className={`ui-press inline-flex h-9 w-9 items-center justify-center rounded-full border bg-white text-gray-700 shadow-sm transition-colors ${
                        isGoogleAccountMenuOpen
                          ? 'border-indigo-300 ring-2 ring-indigo-100'
                          : 'border-gray-200 hover:border-indigo-200 hover:bg-gray-50'
                      }`}
                      aria-haspopup="menu"
                      aria-expanded={isGoogleAccountMenuOpen}
                      aria-label={authenticatedUser.name}
                      title={authenticatedUser.name}
                    >
                      {authenticatedUser.picture ? (
                        <img
                          src={authenticatedUser.picture}
                          alt={authenticatedUser.name}
                          className="h-7 w-7 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-bold text-indigo-700">
                          {authenticatedUser.name.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                    </button>

                    <AnimatedPopover open={isGoogleAccountMenuOpen} role="menu" shellClassName="absolute right-0 top-full z-30 mt-2" className="w-56 rounded-2xl border border-gray-200 bg-white p-1.5 shadow-xl">
                        <div className="rounded-xl bg-gray-50 px-3 py-2">
                          <div className="truncate text-sm font-semibold text-gray-800">{authenticatedUser.name}</div>
                          <div className="mt-0.5 truncate text-[11px] text-gray-500">{authenticatedUser.email}</div>
                        </div>
                        {aiReviewPortalUrl && <a href={aiReviewPortalUrl} target="_blank" rel="noopener noreferrer" role="menuitem"
                          className="ui-press mt-1 flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50">
                          <ExternalLink size={14} aria-hidden="true" />
                          {language === 'zh' ? '我的 AI 連線與草稿' : 'My AI connections and drafts'}
                        </a>}
                        <button
                          type="button"
                          onClick={handleGoogleSignOut}
                          className="ui-press flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-50"
                        >
                          <LogOut size={14} />
                          <span>{copy.signOut}</span>
                        </button>
                      </AnimatedPopover>
                  </div>
                ) : (
                  showGoogleAuth && googleUser ? (
                    <div ref={googleAccountMenuRef} className="relative shrink-0">
                      <button
                        type="button"
                        onClick={() => setIsGoogleAccountMenuOpen((current) => !current)}
                        className={`ui-press inline-flex h-9 w-9 items-center justify-center rounded-full border bg-white text-gray-700 shadow-sm transition-colors ${
                          isGoogleAccountMenuOpen
                            ? 'border-indigo-300 ring-2 ring-indigo-100'
                            : 'border-gray-200 hover:border-indigo-200 hover:bg-gray-50'
                        }`}
                        aria-haspopup="menu"
                        aria-expanded={isGoogleAccountMenuOpen}
                        aria-label={googleUser.name}
                        title={googleUser.name}
                      >
                        {googleUser.picture ? (
                          <img
                            src={googleUser.picture}
                            alt={googleUser.name}
                            className="h-7 w-7 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-bold text-indigo-700">
                            {googleUser.name.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                      </button>

                      <AnimatedPopover open={isGoogleAccountMenuOpen} role="menu" shellClassName="absolute right-0 top-full z-30 mt-2" className="w-56 rounded-2xl border border-gray-200 bg-white p-1.5 shadow-xl">
                          <div className="rounded-xl bg-gray-50 px-3 py-2">
                            <div className="truncate text-sm font-semibold text-gray-800">{googleUser.name}</div>
                            <div className="mt-0.5 truncate text-[11px] text-gray-500">{googleUser.email}</div>
                          </div>
                          <div role="separator" className="my-1 border-t border-gray-100" />
                          <button
                            type="button"
                            onClick={handleGoogleSignOut}
                            className="ui-press flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-50"
                          >
                            <LogOut size={14} />
                            <span>{copy.signOut}</span>
                          </button>
                        </AnimatedPopover>
                    </div>
                  ) : showGoogleAuth ? (
                    <div className="flex shrink-0 items-center gap-2">
                      <div ref={googleSignInRef} className="flex min-h-9 min-w-0 items-center justify-end" />
                      {googleAuthError ? (
                        <button
                          type="button"
                          onClick={() => toast.error(googleAuthError)}
                          className="ui-press inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-50 text-xs font-bold text-amber-700 ring-1 ring-amber-200"
                          title={googleAuthError}
                          aria-label={googleAuthError}
                        >
                          !
                        </button>
                      ) : null}
                    </div>
                  ) : null
                )}
              </div>
            </div>
          ) : usesTabletHeader ? (
            <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
              <div className="flex min-w-0 items-center gap-2">
                {mainViewportWidth < 960 && connectionIndicator ? connectionIndicator : <img src={logoSrc} alt="ChordMaster" className="h-8 w-8 rounded-xl shadow-sm ring-1 ring-gray-200" />}
                <div className={mainViewportWidth < 960 ? 'hidden' : 'min-w-0'}>
                  <div className="flex min-w-0 items-center gap-2"><span className="truncate font-display text-lg font-bold tracking-tight text-gray-900 dark:text-[color:var(--color-text)]">{APP_NAME}</span>{mainViewportWidth >= 960 ? connectionIndicator : null}</div>
                  <div className="mt-0.5 flex min-w-0 items-center gap-2">
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      isSetlistMode
                        ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                        : 'bg-stone-100 text-stone-700 ring-1 ring-stone-200'
                    }`}>
                      {workspaceModeBadge}
                    </span>
                    {mainViewportWidth >= 840 ? (
                      <span className="truncate text-[12px] font-medium text-gray-500">{activeAppViewLabel}</span>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="flex min-w-0 items-center justify-end">
                <div ref={toolbarActionLabelsRef} className="flex min-w-0 flex-1 overflow-x-auto no-scrollbar">
                  <div data-toolbar-label-content className="ml-auto flex w-max shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleHandwriting}
                    disabled={!authenticatedUser}
                    title={authenticatedUser ? handwritingLabel : (language === 'zh' ? '登入後使用個人筆記' : 'Sign in to use personal notes')}
                    aria-label={handwritingLabel}
                    aria-pressed={isHandwriting}
                    className={`${isHandwriting ? desktopToolbarPrimaryActionClassName : desktopToolbarActionClassName} disabled:cursor-default disabled:opacity-40`}
                  >
                    <Edit3 size={14} />
                    <span data-toolbar-action-label aria-hidden={!toolbarActionLabelsVisible} className={toolbarActionLabelsVisible ? undefined : 'pointer-events-none absolute invisible'}>{language === 'zh' ? '手寫' : 'Write'}</span>
                  </button>

                  {lyricsToolbar(<button
                    type="button"
                    onClick={handleToggleLyricsMode}
                    title={copy.lyricsMode}
                    aria-label={copy.lyricsMode}
                    className={desktopToolbarToggleClassName(isLyricsMode, 'accent')}
                  >
                    <FileText size={14} />
                    <span data-toolbar-action-label aria-hidden={!toolbarActionLabelsVisible} className={toolbarActionLabelsVisible ? undefined : 'pointer-events-none absolute invisible'}>{compactLyricsToggleLabel}</span>
                  </button>)}

                  <button
                    type="button"
                    onClick={handleEnterPerformanceMode}
                    title={copy.performanceMode}
                    aria-label={copy.performanceMode}
                    className={desktopToolbarActionClassName}
                  >
                    <Play size={14} />
                    <span data-toolbar-action-label aria-hidden={!toolbarActionLabelsVisible} className={toolbarActionLabelsVisible ? undefined : 'pointer-events-none absolute invisible'}>{copy.performanceMode}</span>
                  </button>

                  {renderReferenceButtons(denseToolbarActionClassName, {
                    activeClassName: denseToolbarPrimaryActionClassName
                  })}

                  <KeyPicker
                    value={isSetlistMode ? currentSetlistKey : song.currentKey}
                    mode={isSetlistMode && selectedSetlistSourceSong ? currentKeyMode(selectedSetlistSourceSong) : currentKeyMode(song)}
                    originalMode={isSetlistMode && selectedSetlistSourceSong ? currentKeyMode(selectedSetlistSourceSong) : song.originalKeyMode ?? 'major'}
                    language={language}
                    onModeChange={!isSetlistMode ? mode => handleKeyChange(song.currentKey, mode) : undefined}
                    onChange={(key, mode) => {
                      if (!key) {
                        return;
                      }

                      if (isSetlistMode) {
                        handleSetlistKeyChange(key);
                      } else {
                        handleKeyChange(key, mode);
                      }
                    }}
                    label={copy.key}
                    originalKey={isSetlistMode ? selectedSetlistSourceSong?.currentKey ?? null : song.originalKey}
                    panelMetaText={isSetlistMode ? selectedSetlistSourceSong?.currentKey ?? '' : getKeyOptionMeta(song.currentKey)}
                    triggerDensity="compact"
                    disabled={!canChangeCurrentKey}
                    buttonClassName="h-9 min-w-[60px] shrink-0 rounded-lg px-2.5 disabled:!cursor-default disabled:!opacity-100"
                    metaTextClassName="hidden"
                    triggerIconSize={14}
                  />

                  <CapoPicker
                    value={isSetlistMode ? currentSetlistCapo : currentCapo}
                    currentKey={isSetlistMode ? currentSetlistKey : song.currentKey}
                    onChange={(capo) => {
                      if (isSetlistMode) {
                        handleSelectedSetlistCapoChange(capo);
                      } else {
                        handleSongChange({ ...song, capo });
                      }
                    }}
                    label="Capo"
                    disabled={!canChangeCurrentCapo}
                    triggerDensity="compact"
                    buttonClassName="h-9 min-w-[62px] shrink-0 rounded-lg px-2.5"
                    showPlayKey={mainViewportWidth >= 1080}
                    triggerIconSize={14}
                  />

                  {renderTempoControl()}
                  {renderSetlistDisplayModeControl()}

                  {!isSetlistMode && (
                    <>
                      <button
                        type="button"
                        onClick={handleToggleSongNashvilleMode}
                        disabled={!canEditTeamSongs}
                        title={language === 'zh' ? `級數和弦（123）：${song.showNashvilleNumbers ? '開' : '關'}` : `Number chords (123): ${song.showNashvilleNumbers ? 'on' : 'off'}`}
                        aria-label={copy.nashvilleModeLabel}
                        aria-pressed={Boolean(song.showNashvilleNumbers)}
                        className={denseToolbarToggleClassName(song.showNashvilleNumbers)}
                      >
                        <span className={inlineModeBadgeClassName(song.showNashvilleNumbers)}>123</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSongChange({ ...song, showAbsoluteJianpu: !song.showAbsoluteJianpu })}
                        disabled={!canEditTeamSongs}
                        title={language === 'zh' ? `固定調簡譜（1=C）：${song.showAbsoluteJianpu ? '開' : '關'}` : `Fixed-key jianpu (1=C): ${song.showAbsoluteJianpu ? 'on' : 'off'}`}
                        aria-label={copy.fixedDoModeLabel}
                        aria-pressed={Boolean(song.showAbsoluteJianpu)}
                        className={denseToolbarToggleClassName(song.showAbsoluteJianpu)}
                      >
                        <span className={inlineModeBadgeClassName(song.showAbsoluteJianpu)}>1=C</span>
                      </button>
                    </>
                  )}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <div ref={toolbarOverflowMenuRef} className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsToolbarOverflowMenuOpen((current) => !current)}
                    className={denseToolbarMenuButtonClassName}
                    aria-haspopup="menu"
                    aria-expanded={isToolbarOverflowMenuOpen}
                    aria-label={copy.editor.more}
                    title={copy.editor.more}
                  >
                    <MoreHorizontal size={16} />
                  </button>
                  {toolbarOverflowPanel}
                </div>

                {notificationBell}
                {isAuthenticated ? (
                  <div ref={googleAccountMenuRef} className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsGoogleAccountMenuOpen((current) => !current)}
                      className={`ui-press inline-flex h-9 w-9 items-center justify-center rounded-full border bg-white text-gray-700 shadow-sm transition-colors ${
                        isGoogleAccountMenuOpen
                          ? 'border-indigo-300 ring-2 ring-indigo-100'
                          : 'border-gray-200 hover:border-indigo-200 hover:bg-gray-50'
                      }`}
                      aria-haspopup="menu"
                      aria-expanded={isGoogleAccountMenuOpen}
                      aria-label={authenticatedUser.name}
                      title={authenticatedUser.name}
                    >
                      {authenticatedUser.picture ? (
                        <img
                          src={authenticatedUser.picture}
                          alt={authenticatedUser.name}
                          className="h-7 w-7 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-bold text-indigo-700">
                          {authenticatedUser.name.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                    </button>

                    <AnimatedPopover open={isGoogleAccountMenuOpen} role="menu" shellClassName="absolute right-0 top-full z-30 mt-2" className="w-56 rounded-2xl border border-gray-200 bg-white p-1.5 shadow-xl">
                        <div className="rounded-xl bg-gray-50 px-3 py-2">
                          <div className="truncate text-sm font-semibold text-gray-800">{authenticatedUser.name}</div>
                          <div className="mt-0.5 truncate text-[11px] text-gray-500">{authenticatedUser.email}</div>
                        </div>
                        {aiReviewPortalUrl && <a href={aiReviewPortalUrl} target="_blank" rel="noopener noreferrer" role="menuitem"
                          className="ui-press mt-1 flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50">
                          <ExternalLink size={14} aria-hidden="true" />
                          {language === 'zh' ? '我的 AI 連線與草稿' : 'My AI connections and drafts'}
                        </a>}
                        <button
                          type="button"
                          onClick={handleGoogleSignOut}
                          className="ui-press flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-50"
                        >
                          <LogOut size={14} />
                          <span>{copy.signOut}</span>
                        </button>
                      </AnimatedPopover>
                  </div>
                ) : (
                  showGoogleAuth && googleUser ? (
                    <div ref={googleAccountMenuRef} className="relative shrink-0">
                      <button
                        type="button"
                        onClick={() => setIsGoogleAccountMenuOpen((current) => !current)}
                        className={`ui-press inline-flex h-9 w-9 items-center justify-center rounded-full border bg-white text-gray-700 shadow-sm transition-colors ${
                          isGoogleAccountMenuOpen
                            ? 'border-indigo-300 ring-2 ring-indigo-100'
                            : 'border-gray-200 hover:border-indigo-200 hover:bg-gray-50'
                        }`}
                        aria-haspopup="menu"
                        aria-expanded={isGoogleAccountMenuOpen}
                        aria-label={googleUser.name}
                        title={googleUser.name}
                      >
                        {googleUser.picture ? (
                          <img
                            src={googleUser.picture}
                            alt={googleUser.name}
                            className="h-7 w-7 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-bold text-indigo-700">
                            {googleUser.name.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                      </button>

                      <AnimatedPopover open={isGoogleAccountMenuOpen} role="menu" shellClassName="absolute right-0 top-full z-30 mt-2" className="w-56 rounded-2xl border border-gray-200 bg-white p-1.5 shadow-xl">
                          <div className="rounded-xl bg-gray-50 px-3 py-2">
                            <div className="truncate text-sm font-semibold text-gray-800">{googleUser.name}</div>
                            <div className="mt-0.5 truncate text-[11px] text-gray-500">{googleUser.email}</div>
                          </div>
                          <div role="separator" className="my-1 border-t border-gray-100" />
                          <button
                            type="button"
                            onClick={handleGoogleSignOut}
                            className="ui-press flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-50"
                          >
                            <LogOut size={14} />
                            <span>{copy.signOut}</span>
                          </button>
                        </AnimatedPopover>
                    </div>
                  ) : showGoogleAuth ? (
                    <div className="flex shrink-0 items-center gap-2">
                      <div ref={googleSignInRef} className="flex min-h-9 min-w-0 items-center justify-end" />
                      {googleAuthError ? (
                        <button
                          type="button"
                          onClick={() => toast.error(googleAuthError)}
                          className="ui-press inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-50 text-xs font-bold text-amber-700 ring-1 ring-amber-200"
                          title={googleAuthError}
                          aria-label={googleAuthError}
                        >
                          !
                        </button>
                      ) : null}
                    </div>
                  ) : null
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 flex-wrap items-center gap-3 sm:gap-4">
                  <div className="flex min-w-0 items-center gap-2">
                    <img src={logoSrc} alt="ChordMaster" className="h-8 w-8 rounded-xl shadow-sm ring-1 ring-gray-200" />
                    <h2 className="truncate font-display text-lg font-bold tracking-tight">{APP_NAME}</h2>
                    {connectionIndicator ?? <span className="hidden rounded-full bg-gray-100 px-2 py-1 text-[11px] font-bold text-gray-500 sm:inline-flex">
                      v{APP_VERSION}
                    </span>}
                  </div>
                  <div className="hidden h-4 w-px bg-gray-200 sm:block" />
                  <div className="flex min-w-0 items-center gap-2">
                    {activeAppView === 'sheet' && (
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        isSetlistMode
                          ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                          : 'bg-stone-100 text-stone-700 ring-1 ring-stone-200'
                      }`}>
                        {workspaceModeBadge}
                      </span>
                    )}
                    <span className="max-w-[min(40vw,18rem)] truncate text-sm font-medium text-gray-500 sm:max-w-[22rem]">
                      {activeAppViewLabel}
                    </span>
                  </div>
                </div>

                <div className="flex min-w-0 flex-wrap items-center justify-end gap-3 self-stretch sm:self-auto">
                  {isAuthenticated ? (
                    <>
                      <div className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold shadow-sm ring-1 ring-inset ${syncStatusTone}`}>
                        {isOfflineMode ? <CloudOff size={15} /> : <Cloud size={15} />}
                        <span>{syncStatusLabel}</span>
                      </div>
                      {activeAppView === 'sheet' && !isSetlistMode && hasSongs && (!isTeamWorkspace || canEditTeamSongs) && (
                        <button
                          type="button"
                          onClick={() => void handleCreateShareLink('song')}
                          className="ui-press inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 shadow-sm transition-colors hover:border-indigo-200 hover:bg-gray-50"
                        >
                          <Share2 size={15} />
                          <span>{copy.shareCurrentSong}</span>
                        </button>
                      )}
                      {activeAppView === 'sheet' && isSetlistMode && selectedSetlist && canShareSelectedSetlist && (
                        <button
                          type="button"
                          onClick={() => void handleCreateShareLink('setlist')}
                          className="ui-press inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 shadow-sm transition-colors hover:border-indigo-200 hover:bg-gray-50"
                        >
                          <Share2 size={15} />
                          <span>{copy.shareCurrentSetlist}</span>
                        </button>
                      )}
                    </>
                  ) : (
                    <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => void handleGoogleSignIn()}
                        disabled={!isAuthConfigured}
                        className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 shadow-sm transition-colors hover:border-indigo-200 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <ExternalLink size={15} />
                        <span>{copy.continueWithGoogle}</span>
                      </button>
                    </div>
                  )}

                  {showGoogleAuth && googleUser ? (
                    <div className="flex max-w-full min-w-0 items-center gap-2 rounded-xl border border-gray-200 bg-white px-2.5 py-1.5 shadow-sm">
                      {googleUser.picture ? (
                        <img
                          src={googleUser.picture}
                          alt={googleUser.name}
                          className="h-8 w-8 rounded-full border border-gray-200 object-cover"
                        />
                      ) : (
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                          {googleUser.name.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 text-left">
                        <div className="max-w-[180px] truncate text-sm font-bold text-gray-800">{googleUser.name}</div>
                        <div className="max-w-[180px] truncate text-[11px] text-gray-500">{googleUser.email}</div>
                      </div>
                      <button
                        type="button"
                        onClick={handleGoogleSignOut}
                        className="rounded-lg border border-gray-200 bg-gray-50 p-2 text-gray-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        title={copy.signOut}
                        aria-label={copy.signOut}
                      >
                        <LogOut size={14} />
                      </button>
                    </div>
                  ) : showGoogleAuth ? (
                    <div className="flex w-full min-w-0 max-w-full flex-col gap-1 sm:w-auto">
                      <div ref={googleSignInRef} className="flex min-h-10 min-w-0 items-center justify-end sm:min-w-[220px]" />
                      {googleAuthError && (
                        <div className="text-right text-[11px] font-medium text-amber-600">{googleAuthError}</div>
                      )}
                    </div>
                  ) : null}

                  <div className="inline-flex items-center rounded-lg border border-gray-200 bg-white p-1 shadow-sm">
                    <button
                      type="button"
                      onClick={() => setLanguage('zh')}
                      className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
                        language === 'zh' ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100'
                      }`}
                    >
                      中文
                    </button>
                    <button
                      type="button"
                      onClick={() => setLanguage('en')}
                      className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
                        language === 'en' ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100'
                      }`}
                    >
                      EN
                    </button>
                  </div>
                </div>
              </div>

              {isSheetView ? (
              <div className="flex min-w-0 flex-col gap-2.5">
                <div className="flex min-w-0 flex-col gap-2.5">
                  <div className={`grid min-w-0 gap-2 ${toolbarPrimaryGridClassName}`}>
                    <button
                      type="button"
                      onClick={handleToggleHandwriting}
                      disabled={!authenticatedUser}
                      aria-pressed={isHandwriting}
                      className={`${isHandwriting ? toolbarPrimaryEmphasisActionClassName : toolbarPrimaryActionClassName} disabled:cursor-default disabled:opacity-40`}
                    >
                      <Edit3 size={16} />
                      <span>{handwritingLabel}</span>
                    </button>

                    {lyricsToolbar(<button
                      type="button"
                      onClick={handleToggleLyricsMode}
                      className={`flex h-11 w-full items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold shadow-sm transition-colors ${
                        isLyricsMode
                          ? 'bg-amber-500 text-white shadow-amber-100'
                          : 'border border-gray-200 bg-white text-gray-700 hover:border-amber-200 hover:bg-amber-50'
                      }`}
                    >
                      <FileText size={16} />
                      <span>{copy.lyricsMode}</span>
                    </button>)}

                    <KeyPicker
                      value={isSetlistMode ? currentSetlistKey : song.currentKey}
                      mode={isSetlistMode && selectedSetlistSourceSong ? currentKeyMode(selectedSetlistSourceSong) : currentKeyMode(song)}
                    originalMode={isSetlistMode && selectedSetlistSourceSong ? currentKeyMode(selectedSetlistSourceSong) : song.originalKeyMode ?? 'major'}
                    language={language}
                    onModeChange={!isSetlistMode ? mode => handleKeyChange(song.currentKey, mode) : undefined}
                    onChange={(key, mode) => {
                        if (!key) {
                          return;
                        }

                        if (isSetlistMode) {
                          handleSetlistKeyChange(key);
                        } else {
                          handleKeyChange(key, mode);
                        }
                      }}
                    label={copy.key}
                    originalKey={isSetlistMode ? selectedSetlistSourceSong?.currentKey ?? null : song.originalKey}
                    triggerMetaText={isSetlistMode ? selectedSetlistSourceSong?.currentKey ?? '' : getKeyOptionMeta(song.currentKey)}
                    panelMetaText={isSetlistMode ? selectedSetlistSourceSong?.currentKey ?? '' : getKeyOptionMeta(song.currentKey)}
                    disabled={!canChangeCurrentKey}
                    buttonClassName="h-11 w-full min-w-0 disabled:!cursor-default disabled:!opacity-100"
                  />

                    <CapoPicker
                    value={isSetlistMode ? currentSetlistCapo : currentCapo}
                    currentKey={isSetlistMode ? currentSetlistKey : song.currentKey}
                    onChange={(capo) => {
                      if (isSetlistMode) {
                        handleSelectedSetlistCapoChange(capo);
                      } else {
                        handleSongChange({ ...song, capo });
                      }
                      }}
                      label="Capo"
                      disabled={!canChangeCurrentCapo}
                      buttonClassName="h-11 w-full min-w-0"
                    />

                    {renderTempoControl('h-11 w-full')}
                    {renderSetlistDisplayModeControl('w-full', 'sm')}

                    <button
                      type="button"
                      onClick={handleSaveLibrary}
                      aria-keyshortcuts={WORKSPACE_SHORTCUTS.save}
                      data-shortcut-label={copy.saveChanges}
                      className={`flex h-11 w-full items-center justify-center gap-2 rounded-xl border px-3 text-sm font-bold shadow-sm transition-colors ${
                        workspaceIsDirty
                          ? 'border-amber-500 bg-amber-500 text-white hover:bg-amber-400'
                          : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      <Save size={16} />
                      <span>{workspaceIsDirty ? copy.saveChanges : copy.saved}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleExportPdf}
                      disabled={isExportingPdf}
                      className={`flex h-11 w-full items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold shadow-sm transition-colors ${
                        isExportingPdf
                          ? 'cursor-wait bg-gray-400 text-white'
                          : 'bg-gray-900 text-white hover:bg-gray-800'
                      }`}
                    >
                      <Save size={16} />
                      <span>{isExportingPdf ? copy.preparingPdf : isSetlistMode ? copy.exportSetlistPdf : copy.exportPdf}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleEnterPerformanceMode}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-3 text-sm font-bold text-gray-700 shadow-sm transition-colors hover:border-indigo-200 hover:text-indigo-600"
                    >
                      <Play size={16} />
                      <span>{copy.performanceMode}</span>
                    </button>

                    {renderReferenceButtons(toolbarPrimaryActionClassName, {
                      showLabels: true,
                      activeClassName: toolbarPrimaryEmphasisActionClassName
                    })}
                  </div>

                  {!isSetlistMode && (
                    <div className="flex min-w-0 items-center justify-end gap-2">
                      {isToolbarSecondaryCollapsed ? (
                        <div ref={toolbarOverflowMenuRef} className="relative">
                          <button
                            type="button"
                            onClick={() => setIsToolbarOverflowMenuOpen((current) => !current)}
                            className="inline-flex h-10 items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 text-sm font-bold text-gray-600 shadow-sm transition-colors hover:border-indigo-200 hover:text-indigo-600"
                            aria-haspopup="menu"
                            aria-expanded={isToolbarOverflowMenuOpen}
                          >
                            <MoreHorizontal size={16} />
                            <span>{language === 'zh' ? '更多' : 'More'}</span>
                          </button>
                          <AnimatedPopover open={isToolbarOverflowMenuOpen} role="menu" shellClassName="absolute right-0 top-full z-30 mt-2" className="w-48 rounded-2xl border border-gray-200 bg-white p-1.5 shadow-xl">
                              {homeScreenInstallMenuItem}
                              <button
                                type="button"
                                onClick={() => {
                                  handleToggleSongNashvilleMode();
                                  setIsToolbarOverflowMenuOpen(false);
                                }}
                                disabled={!canEditTeamSongs}
                                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-semibold transition-colors ${
                                  song.showNashvilleNumbers
                                    ? 'bg-indigo-50 text-indigo-700'
                                    : 'text-gray-600 hover:bg-gray-50 hover:text-indigo-600'
                                }`}
                                role="menuitemcheckbox"
                                aria-checked={song.showNashvilleNumbers}
                              >
                                <span className="flex items-center gap-2">
                                  <Hash size={14} />
                                  <span>{copy.nashvilleModeLabel}</span>
                                </span>
                                <span className="text-[11px] font-bold">{song.showNashvilleNumbers ? copy.on : copy.off}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  handleSongChange({ ...song, showAbsoluteJianpu: !song.showAbsoluteJianpu });
                                  setIsToolbarOverflowMenuOpen(false);
                                }}
                                disabled={!canEditTeamSongs}
                                className={`mt-1 flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-semibold transition-colors ${
                                  song.showAbsoluteJianpu
                                    ? 'bg-indigo-50 text-indigo-700'
                                    : 'text-gray-600 hover:bg-gray-50 hover:text-indigo-600'
                                }`}
                                role="menuitemcheckbox"
                                aria-checked={song.showAbsoluteJianpu}
                              >
                                <span className="flex items-center gap-2">
                                  <Music2 size={14} />
                                  <span>{copy.fixedDoModeLabel}</span>
                                </span>
                                <span className="text-[11px] font-bold">{song.showAbsoluteJianpu ? copy.on : copy.off}</span>
                              </button>
                            </AnimatedPopover>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={handleToggleSongNashvilleMode}
                            disabled={!canEditTeamSongs}
                            className={toolbarSecondaryToggleClassName(song.showNashvilleNumbers)}
                          >
                            <Hash size={14} />
                            <span>{copy.nashvilleModeLabel}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSongChange({ ...song, showAbsoluteJianpu: !song.showAbsoluteJianpu })}
                            disabled={!canEditTeamSongs}
                            title={song.showAbsoluteJianpu ? copy.showRelativeJianpu : copy.showAbsoluteJianpu}
                            className={toolbarSecondaryToggleClassName(song.showAbsoluteJianpu)}
                          >
                            <Music2 size={14} />
                            <span>{copy.fixedDoModeLabel}</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <p className="hidden text-[11px] font-medium text-gray-400 min-[860px]:block min-[1240px]:text-gray-300">
                  {isSheetView ? (isSetlistMode ? copy.previewSetlistHint : copy.previewHint) : copy.infoHint}
                </p>
              </div>
              ) : (
              <div className="text-right">
                <div className="text-sm font-bold text-gray-700">
                  {activeAppView === 'about'
                    ? (language === 'zh' ? '關於 ChordMaster' : 'About ChordMaster')
                    : (language === 'zh' ? '使用說明' : 'Help')}
                </div>
                <div className="text-[11px] font-medium text-gray-400">
                  {copy.version} {APP_VERSION}
                </div>
              </div>
              )}
            </div>
          )}
        </header>



        {/* Content Area - Split View */}
        {isSheetView ? (
        <div data-content-area className="relative flex min-h-0 flex-1 overflow-hidden">
          {/* Sheet Preview Pane */}
          <div data-setlist-preview-pane role={isSetlistMode && selectedSetlist ? 'region' : undefined}
            aria-label={isSetlistMode && selectedSetlist ? selectedSetlist.name || copy.untitledSetlist : undefined}
            aria-busy={Boolean(setlistOpening.opening)} className="relative flex-1 min-w-0 min-h-0 bg-[#F5F5F4] dark:bg-[color:var(--color-surface-muted)]">
            {isSheetView && isSetlistMode && !isJoinedSetlist && (!isLyricsWorkspace || !isLyricsContinuous)
              && (!isCloudMode || activeLibraryId && (isTeamWorkspace ? isTeamAdministrator(activeLibraryRole) : activeCloudLibrary?.kind === 'personal' && activeCloudLibrary.ownerUserId === authenticatedUser?.id))
              && selectedSetlistSong && selectedSetlistSourceStatus !== 'aligned'
              && canEditSelectedSetlistContent && (
              <div data-source-sync-overlay className="pointer-events-none absolute bottom-16 left-3 z-30 max-w-[calc(100%-1.5rem)] sm:bottom-20 sm:left-4 lg:left-6"><div className="pointer-events-auto">
              <SetlistSourceSyncControl compact key={`${activeLibraryId}|${selectedSetlistSong.id}`}
                libraryId={activeLibraryId ?? 'local'} entryId={selectedSetlistSong.id} language={language} status={selectedSetlistSourceStatus}
                prepare={() => flushTeamSongDraftsBeforeMutation(undefined, true)}
                loadPreview={!isCloudMode ? async () => previewLocalSetlistSource(localSourceSyncWorkspace(), selectedSetlistSong.id) : undefined}
                reconcile={!isCloudMode ? async (preview, direction) => {
                  const scope = historyScope;
                  const release = beginCloudMutation();
                  try {
                    if (workspacePersistenceInFlightRef.current) await workspacePersistenceInFlightRef.current;
                    if (historyLive.current.scope !== scope) throw new Error('曲庫已切換，請重新比對。');
                    const before = localSourceSyncWorkspace();
                    const next = await reconcileLocalSetlistSource(preview, direction, before);
                    if (historyLive.current.scope !== scope) return next.result;
                    recordHistory('同步歌單譜面', 'reconcile setlist score', [
                      { resource: 'song', id: next.result.source.id, before: before.songs.find(song => song.id === next.result.source.id)!, after: next.result.source },
                      { resource: 'setlist', id: next.result.entry.setlistId, before: before.setlists.find(list => list.id === next.result.entry.setlistId)!, after: next.workspace.setlists.find(list => list.id === next.result.entry.setlistId)! }
                    ]);
                    return { ...next.result, localWorkspace: next.workspace };
                  } finally { release(); }
                } : undefined}
                onSaveAs={async (preview, title, id) => {
                  if (!isCloudMode) {
                    const scope = historyScope;
                    const newSong = createSetlistSourceCopy(preview, title, id);
                    assertLocalSetlistSourcePreview(localSourceSyncWorkspace(), preview);
                    const next = await mutatePersistentWorkspaceSnapshot(current => {
                      if (historyLive.current.scope !== scope) throw new Error('曲庫已切換，請重新比對。');
                      assertLocalSetlistSourcePreview(current, preview);
                      if (current.songs.some(song => song.id === id)) throw new Error('新歌曲已存在，請重新比對。');
                      return { workspace: { ...current, songs: [newSong, ...current.songs] }, backup: { action: 'save-as', source: preview.source, entry: preview.overrideJson } };
                    });
                    if (historyLive.current.scope === scope) {
                      recordHistory('另存歌單譜面', 'save setlist score as new song', [{ resource: 'song', id, before: null, after: newSong }]);
                      acceptLocalSourceSyncWorkspace(next);
                    }
                    return;
                  }
                  const repository = cloudRepositoryRef.current;
                  if (!repository || !canEditTeamSongs || preview.libraryId !== activeLibraryIdRef.current
                    || preview.entryId !== selectedSetlistSong.id) {
                    throw new Error(language === 'zh' ? '曲庫或權限已變更，請重新開啟另存新檔。' : 'The library or permissions changed. Open Save As again.');
                  }
                  const release = beginCloudMutation();
                  try {
                    const newSong = { ...createSetlistSourceCopy(preview, title, id), createdBy: authenticatedUser?.id, updatedBy: authenticatedUser?.id };
                    await repository.saveSong(newSong, { createOnly: true });
                    if (activeLibraryIdRef.current !== preview.libraryId || cloudRepositoryRef.current !== repository) return;
                    setSongs(current => [newSong, ...current.filter(item => item.id !== newSong.id)]);
                    setSavedSongs(current => [newSong, ...current.filter(item => item.id !== newSong.id)]);
                    toast.success(language === 'zh' ? `已另存「${newSong.title}」到歌曲庫。` : `Saved “${newSong.title}” to the song library.`);
                  } finally { release(); }
                }}
                onReconciled={result => {
                  if (activeLibraryIdRef.current !== activeLibraryId) return;
                  if (!isCloudMode) {
                    if (result.localWorkspace) acceptLocalSourceSyncWorkspace(result.localWorkspace);
                    setActiveBar(null);
                    toast.success(language === 'zh' ? '歌單與歌曲庫已同步，更新前的版本已備份。' : 'Scores synced. Previous versions were backed up.');
                    return;
                  }
                  const updated = result.source;
                  setSongs(current => current.map(item => item.id === updated.id ? updated : item));
                  setSavedSongs(current => current.map(item => item.id === updated.id ? updated : item));
                  const applyEntry = (lists: Setlist[]) => lists.map(list => list.id !== result.entry.setlistId ? list : {
                    ...list, updatedAt: result.setlistUpdatedAt,
                    songs: list.songs.map(item => item.id === result.entry.id && item.songId === result.entry.songId
                      ? { ...item, ...result.entry, capo: item.capo, personalCapoOverride: item.personalCapoOverride } : item)
                  });
                  setSetlists(applyEntry);
                  setSavedSetlists(applyEntry);
                  setActiveBar(null);

                  toast.success(result.direction === 'to-library'
                    ? (language === 'zh' ? '已用這份歌單的版本更新歌曲庫，原曲備份已保存；其他歌單保持不變。' : 'Updated the song library. The previous source was backed up.')
                    : (language === 'zh' ? '已從歌曲庫更新這份歌單，原編排已備份；歌曲庫與其他歌單保持不變。' : 'Updated this setlist copy. Its previous arrangement was backed up.'));
                }} />
              </div></div>
            )}
            {setlistOpening.opening && (
              <div data-setlist-opening role="status" aria-live="polite" className="absolute inset-0 z-30 flex items-start justify-center bg-[#F5F5F4]/80 px-4 pt-12 dark:bg-[color:var(--color-surface-muted)]/80">
                <div className="flex max-w-full items-center gap-3 rounded-xl border border-gray-200 bg-white px-5 py-4 text-sm font-semibold text-gray-700 shadow-sm dark:border-[color:var(--color-border)] dark:bg-[color:var(--color-surface)] dark:text-[color:var(--color-text)]">
                  <LoaderCircle size={20} className={`shrink-0 ${uiMotion.instant ? '' : 'animate-spin motion-reduce:animate-none'}`} aria-hidden="true" />
                  <span className="min-w-0 break-words">{language === 'zh' ? `正在開啟「${setlistOpening.opening.name}」…` : `Opening “${setlistOpening.opening.name}”…`}</span>
                </div>
              </div>
            )}
            <div className="flex h-full min-h-0 flex-col">
            {canShowReaderAudition && activeNavigationPreviewSong && activePreviewIdentity &&
              <ReaderAudition key={activePreviewIdentity} song={activeNavigationPreviewSong} identity={activePreviewIdentity}
                userId={authenticatedUser?.id} language={language} chartRef={previewRef} onOpenChange={setReaderAuditionOpen} triggerHost={readerAuditionHost}
                canEditChart={canOpenEditor}
                selectedBar={lastReaderEdit.current?.identity === activePreviewIdentity
                  && activeNavigationPreviewSong.sections[lastReaderEdit.current.sectionIndex]?.bars[lastReaderEdit.current.barIndex]?.id === lastReaderEdit.current.barId
                  ? lastReaderEdit.current : null}
                chartVisible={!isLyricsMode} hidePanel={isLyricsWorkspace && isLyricsReading && isLyricsContinuous}
                playbackTuning={playbackTuning} onPlaybackChange={setChordPlayback} />}
            <div className="relative min-h-0 flex-1">
            <CoveredPreview covered={isPhoneViewport && isMobileNavOpen}
              scope={JSON.stringify([historyScope, selectedSongId, selectedSetlistId, selectedSetlistSongId, isLyricsMode])}>
            {(isLyricsWorkspace || practiceOnChart) && (!isSetlistMode || selectedSetlist) && <div className={practiceOnChart ? 'contents' : 'h-full'} inert={setlistOpening.opening ? true : undefined}><SetlistLyricsWorkspace
              key={isSetlistMode ? selectedSetlist!.id : song.id}
              title={isSetlistMode ? selectedSetlist!.name : song.title}
              noteOwner={authenticatedUser?.id} notesOpen={isHandwriting} onNotesOpenChange={setIsHandwriting} notesActive={!isPerformanceMode}
              practiceSong={activeNavigationPreviewSong ?? undefined} chordPlayback={chordPlayback} playbackTuning={playbackTuning}
              chartViewport={practiceOnChart ? previewRef : undefined} chartControlsHost={readerAuditionHost} onPracticePlaybackChange={setPracticePlaying}
              phoneHandwritingButton={isPhoneViewport} readingPositions={lyricsReadingPositions.current}
              preferenceKey={authenticatedUser?.id ? `user:${authenticatedUser.id}` : 'local'}
              entries={isSetlistMode ? setlistLyricsEntries : [{ id: song.id, song }]}
              language={language}
              selectedId={isSetlistMode ? selectedSetlistSongId : song.id}
              onSelectSong={isSetlistMode ? setSelectedSetlistSongId : setSelectedSongId}
              mode={!isLyricsContinuous ? 'edit' : isLyricsReading ? 'reading' : 'print'}
              onModeChange={mode => { setIsLyricsContinuous(mode !== 'edit'); setIsLyricsReading(mode !== 'print'); }}
              printSettings={lyricsBookSettings}
              onPrintSettingsChange={setLyricsBookSettings}
              onSongChange={canOpenEditor ? (isSetlistMode ? handleBookLyricsChange : (_id, lyricsDoc) => handleSongChange({ ...song, lyricsDoc })) : undefined}
              onExport={isExportingPdf ? undefined : handleExportPdf}
            /></div>}
            {!isLyricsWorkspace && <div
              ref={previewRef}
              inert={setlistOpening.opening ? true : undefined}
              data-print-preview-container
              onMouseDown={handlePreviewMouseDown}
              onClickCapture={handlePreviewClickCapture}
              onScroll={handlePreviewScroll}
              data-under-phone-toolbar={phoneToolbarOverlay || undefined}
              className={`h-full overflow-auto p-3 sm:p-4 lg:p-8 xl:p-12 [overflow-anchor:none] [scrollbar-gutter:stable_both-edges] [touch-action:pan-x_pan-y] ${isPreviewDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
            >
              <div
                ref={previewCanvasRef}
                className="relative min-h-full min-w-full"
                style={{
                  width: isLyricsMode && isLyricsReading ? '100%' : `${previewCanvasWidth}px`,
                  height: `${isLyricsMode && isLyricsReading ? previewSheetHeight : previewCanvasHeight}px`
                }}
              >
                <div
                  ref={sheetRef}
                  data-print-preview
                  style={{
                    transform: isLyricsMode && isLyricsReading ? 'none' : `scale(${previewScale})`,
                    transformOrigin: 'top left',
                    position: 'absolute',
                    left: isLyricsMode && isLyricsReading ? 0 : previewSheetLeft,
                    top: isLyricsMode && isLyricsReading ? 0 : previewPan.top,
                    width: isLyricsMode && isLyricsReading ? '100%' : `${sheetMetrics.width}px`,
                    minWidth: isLyricsMode && isLyricsReading ? 0 : `${sheetMetrics.width}px`,
                    // Lets touch hit areas inside the scaled sheet size themselves in screen px.
                    '--preview-scale': isLyricsMode && isLyricsReading ? 1 : previewScale,
                  } as React.CSSProperties}
                  className="select-none"
                >
                  {activePreviewSheet}
                </div>
              </div>
              {/* Room to scroll the last row clear of the floating play/undo/zoom bar. */}
              {previewCanvasHeight > previewLayoutViewport.height + 1 && (
                <div aria-hidden="true" data-preview-toolbar-clearance className="pointer-events-none" style={{ height: isPhoneViewport ? 72 : 64 }} />
              )}
            </div>}
            </CoveredPreview>
            </div></div>
            <input
              ref={mobileWysiwygKeyboardProxyInputRef}
              type="text"
              inputMode="text"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              tabIndex={-1}
              aria-hidden="true"
              className="fixed left-0 top-0 h-px w-px opacity-0 pointer-events-none"
            />
            <AnimatePresence initial={false} custom={uiMotion}>
            {activePreviewEditSession && activePreviewEditSession.target.field !== 'sectionName' && activeDraftNavigationPreviewSong && canOpenEditor && !isLyricsMode && (() => {
              const storedKey = getBarStoredKey(activePreviewEditSession.draftSong, activePreviewEditSession.target);
              const displayedChartKey = getBarDisplayKey(
                activePreviewEditSession.draftSong,
                activePreviewEditSession.target,
                activeDraftNavigationPreviewSong.currentKey
              );
              const displayedKey = getPlayKey(displayedChartKey, activeDraftNavigationPreviewSong.capo ?? 0);
              const storageMode = getChordStorageModeForTarget(
                activePreviewEditSession.draftSong,
                activePreviewEditSession.target
              );
              return (
                <PreviewBarEditor
                  key={activePreviewEditSession.previewIdentity}
                  session={activePreviewEditSession}
                  auditionSong={activeDraftNavigationPreviewSong}
                  userId={authenticatedUser?.id}
                  language={language}
                  deviceLayout={previewEditorDeviceLayout}
                  storedKey={storedKey}
                  displayedKey={displayedKey}
                  storageMode={storageMode}
                  onApplyDraft={applyPreviewEditDraft}
                  onInputModeChange={(mode) => {
                    rememberChordInputMode(mode);
                    setPreviewEditSession((current) => current ? setPreviewEditChordInputMode(current, mode) : current);
                  }}
                  onNotationModeChange={handlePreviewNotationModeChange}
                  onNotationCursorChange={handlePreviewNotationCursorChange}
                  onJianpuInputAbsoluteChange={handlePreviewJianpuInputAbsoluteChange}
                  jianpuPitchContext={activeJianpuPitchContext}
                  onNavigate={handlePreviewEditNavigate}
                  onStructure={action => action === 'paste-bar-after' && previewClipboardRef.current ? requestPreviewPaste(previewClipboardRef.current.content, null) : handlePreviewEditStructure(action)}
                  hasCopiedBar={Boolean(previewBarClipboard)}
                  canCopyChordWithShortcut={activePreviewSelectedBars.every(({ sectionId, barId }) =>
                    sectionId === activePreviewEditSession.target.sectionId && barId === activePreviewEditSession.target.barId)}
                  hasCopiedJianpu={Boolean(previewBarClipboard)}
                  onCopyJianpu={copyPreviewSelectedBars}
                  onPasteJianpu={() => previewClipboardRef.current && requestPreviewPaste(previewClipboardRef.current.content, null)}
                  hasCopiedRhythm={Boolean(previewBarClipboard)}
                  onCopyRhythm={copyPreviewSelectedBars}
                  onPasteRhythm={() => previewClipboardRef.current && requestPreviewPaste(previewClipboardRef.current.content, null)}
                  onUndo={handleActiveUndo}
                  onRedo={handleActiveRedo}
                  onDone={() => commitPreviewEditSession()}
                  onCancel={() => setPreviewEditSession(null)}
                />
              );
            })()}
            </AnimatePresence>
            {activePreviewEditSession?.target.field === 'sectionName' && canOpenEditor && !isLyricsMode && (
              <PreviewSectionTitleEditor
                session={activePreviewEditSession}
                language={language}
                isMobile={isPhoneViewport || !hasFinePointer}
                onChange={handlePreviewSectionTitleChange}
                onDone={finishPreviewSectionTitleEdit}
                onCancel={() => setPreviewEditSession(null)}
              />
            )}
            <AnimatePresence initial={false} custom={uiMotion}>
            {previewSectionActionTarget && canOpenEditor && !isLyricsMode && activeEditorSong && (
              <PreviewSectionActionMenu
                key={previewSectionActionTarget.sectionId}
                language={language}
                deviceLayout={previewEditorDeviceLayout}
                title={previewSectionActionTarget.title}
                anchorRect={previewSectionActionTarget.anchorRect}
                canDelete={activeEditorSong.sections.length > 1}
                canMergePrevious={activeEditorSong.sections.findIndex((section) => section.id === previewSectionActionTarget.sectionId) > 0}
                onRename={() => openPreviewSectionTitleEditor(previewSectionActionTarget)}
                onInsertBefore={() => finishPreviewSectionAction('insert-before')}
                onDuplicate={() => finishPreviewSectionAction('duplicate')}
                onMergePrevious={() => finishPreviewSectionAction('merge-previous')}
                onDelete={() => finishPreviewSectionAction('delete')}
                onClose={() => {
                  clearPendingPreviewSectionAction();
                  setPreviewSectionActionTarget(null);
                }}
              />
            )}
            </AnimatePresence>
            <AnimatePresence initial={false} custom={uiMotion}>
            {previewPasteMenu && canOpenEditor && previewPasteMenu.previewIdentity === activePreviewIdentity && <PreviewPasteMenu
              language={language} count={previewPasteMenu.content.items.length} left={previewPasteMenu.left} top={previewPasteMenu.top}
              onClose={() => setPreviewPasteMenu(null)} onChoose={kind => {
                pasteHoveredPreviewContent({ ...previewPasteMenu.content, kind }, previewPasteMenu.hovered, previewPasteMenu.targets);
                setPreviewPasteMenu(null);
              }} />}
            </AnimatePresence>
            <AnimatePresence initial={false} custom={uiMotion}>
            {previewBarContextMenu && canOpenEditor && !isLyricsMode && activeEditorSong && previewBarContextMenu.previewIdentity === activePreviewIdentity && (() => {
              const sourceSong = getPreviewBatchSong()!;
              const selectedBars = getBarsByIdentities(sourceSong, getPreviewBatchTargets(previewBarContextMenu));
              const selectedCount = selectedBars.length;
              const selectedBar = selectedCount === 1 ? selectedBars[0] : undefined;
              const canToggleBarWidth = selectedBar && (selectedBar.bar.sharePreviousBarWidth === true
                || canSharePreviousBarWidth(selectedBar.section.bars, selectedBar.barIndex));
              const allClosed = selectedCount > 0 && selectedBars.every(({ bar }) => isClosedBar(bar));
              const canClose = selectedCount > 0 && selectedBars.every(({ bar }) => canCloseBar(bar));
              const canClear = selectedBars.some(({ bar }) => !canCloseBar(bar));
              const clipboardContent = previewClipboardRef.current?.content;
              const clipboardCount = clipboardContent?.items.length ?? 0;
              const canPaste = clipboardCount > 0;
              const canInsertBars = canPaste && clipboardContent?.kind === 'bars';
              const menuWidth = 280;
              const visible = getVisibleBounds();
              const menuLeft = Math.min(Math.max(visible.left + 8, previewBarContextMenu.clientX), Math.max(visible.left + 8, visible.left + visible.width - menuWidth - 8));
              const menuTop = Math.min(Math.max(visible.top + 8, previewBarContextMenu.clientY), Math.max(visible.top + 8, visible.top + visible.height - 490));
              const menuButtonClass = 'flex min-h-10 w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-indigo-50 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-700';
              return (
                <PresenceSurface
                  custom={uiMotion} variants={popoverVariants} initial={uiMotion.instant ? false : "hidden"} animate="visible" exit="exit"
                  ref={previewBarMenuRef}
                  data-preview-bar-batch-menu
                  role="menu"
                  aria-label={language === 'zh' ? '小節批量操作' : 'Batch bar actions'}
                  data-preview-edit-ui
                  className="fixed z-[5300] w-[280px] max-w-[calc(100vw-16px)] overflow-y-auto overscroll-contain rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-2 shadow-[0_18px_48px_rgba(15,23,42,0.22)]"
                  style={{ transformOrigin: "0% 0%", left: menuLeft, top: menuTop, maxHeight: `calc(100dvh - ${menuTop + 8}px)` }}
                  onKeyDown={event => {
                    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setPreviewBarContextMenu(null); }
                    if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                    event.preventDefault(); event.stopPropagation();
                    const items = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
                    const index = items.indexOf(document.activeElement as HTMLButtonElement);
                    const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (index + (['ArrowDown', 'ArrowRight'].includes(event.key) ? 1 : -1) + items.length) % items.length;
                    items[next]?.focus();
                  }}
                  onContextMenu={(event) => event.preventDefault()}
                >
                  {previewBarContextMenu.appendToSection ? (
                    <button type="button" role="menuitem" className={menuButtonClass} disabled={!previewClipboardRef.current} onClick={() => {
                      const content = previewClipboardRef.current?.content;
                      if (content) requestPreviewPaste(content, { ...previewBarContextMenu, field: 'bars' });
                    }}>
                      <ClipboardPaste size={14} />
                      <span>{language === 'zh' ? '新增小節並貼上' : 'Add bars and paste'}</span>
                    </button>
                  ) : <PreviewBarMenuActions
                    key={`${previewBarContextMenu.previewIdentity}:${previewBarContextMenu.sectionId}:${previewBarContextMenu.barId}:${previewBarContextMenu.clientX}:${previewBarContextMenu.clientY}`}
                    language={language} selectedCount={selectedCount} allClosed={allClosed} canClose={canClose} canClear={canClear}
                    clipboardCount={clipboardCount} canInsertCopiedBars={Boolean(canInsertBars)}
                    onCopy={copyPreviewSelectedBars}
                    onPaste={kind => { if (clipboardContent) pasteHoveredPreviewContent({ ...clipboardContent, kind }, { ...previewBarContextMenu, field: 'bars' }); }}
                    onPasteAt={pastePreviewBarsAtContextTarget}
                    onInsert={(side, count) => {
                      if (previewBarContextMenu.previewIdentity !== activePreviewIdentity) return;
                      const { song: nextSong, pastedBarIds } = pasteBarsAtBar(
                        sourceSong, previewBarContextMenu, Array(count).fill(createEmptyBar()), side
                      );
                      if (nextSong === sourceSong) return;
                      if (activePreviewEditSession) applyPreviewEditDraft(nextSong);
                      else commitPreviewBarBatchSong(nextSong, sourceSong);
                      const inserted = pastedBarIds.map(barId => ({
                        previewIdentity: previewBarContextMenu.previewIdentity, sectionId: previewBarContextMenu.sectionId, barId
                      }));
                      setPreviewSelectedBars(inserted);
                      previewSelectionAnchorRef.current = inserted[0];
                      setPreviewBarContextMenu(null);
                      if (!activePreviewEditSession) setActiveBar(null);
                    }}
                    onClear={() => changePreviewBarCells('clear')}
                    onToggleClosed={() => changePreviewBarCells(allClosed ? 'reopen' : 'close')}
                    barWidthSharing={canToggleBarWidth ? {
                      enabled: selectedBar.bar.sharePreviousBarWidth === true,
                      onToggle: () => {
                        const nextSong = togglePreviousBarWidth(sourceSong, selectedBar.target);
                        if (nextSong !== sourceSong) {
                          if (activePreviewEditSession) applyPreviewEditDraft(nextSong);
                          else commitPreviewBarBatchSong(nextSong, sourceSong);
                        }
                        setPreviewBarContextMenu(null);
                      }
                    } : undefined}
                    onEnding={ending => applyPreviewEndingToTargets(ending, 'set', previewBarContextMenu)}
                    onDelete={() => {
                      if (previewBarContextMenu.previewIdentity === activePreviewIdentity) deletePreviewBars(sourceSong, getPreviewBatchTargets(previewBarContextMenu));
                    }}
                  />}
                </PresenceSurface>
              );
            })()}
            </AnimatePresence>
            <AnimatePresence initial={false} custom={uiMotion}>
            {previewEditorSong && previewMetaEditTarget && previewMetaEditTarget.previewIdentity === activePreviewIdentity
                && (!previewMetaEditTarget.pairLyrics || (canPairLyrics && previewMetaEditTarget.pairingScope === pairingScope))
                && (canOpenEditor || (isSetlistMode && canArrangeJoinedSetlist && previewMetaEditTarget.field === 'metadata')) && !isLyricsMode && (
              <RecoveryBoundary key={`${activePreviewIdentity ?? 'song'}:${previewMetaEditTarget.field}`} label="編輯器"><React.Suspense fallback={<div role="status" className="p-4">正在載入編輯器…</div>}><PreviewWysiwygEditor
                key={activePreviewIdentity}
                song={previewEditorSong}
                language={language}
                target={previewMetaEditTarget}
                deviceLayout={previewEditorDeviceLayout}
                currentKey={isSetlistMode ? currentSetlistKey : song.currentKey}
                currentCapo={isSetlistMode ? currentSetlistCapo : currentCapo}
                originalKey={isSetlistMode ? selectedSetlistSourceSong?.currentKey ?? null : song.originalKey}
                canEditMode={!isSetlistMode}
                canEditKey={isSetlistMode ? canEditSelectedSetlistKey : canEditTeamSongs}
                metadataKeyValue={fullSongSettings ? previewEditorSong.originalKey : undefined}
                onMetadataKeyChange={fullSongSettings ? (key, mode) => handlePreviewWysiwygEditorChange({
                  ...previewEditorSong,
                  originalKey: key, originalKeyMode: mode ?? previewEditorSong.originalKeyMode
                }) : undefined}
                metadataSuggestions={metadataSuggestions}
                jianpuInputAbsolute={fullSongSettings ? (previewEditorSong.jianpuInputAbsolute ?? false) : undefined}
                onJianpuInputAbsoluteChange={fullSongSettings ? (value) => handlePreviewWysiwygEditorChange(
                  reinterpretSongJianpuInput(previewEditorSong, value, editingSetlistMetadata && activeSetlistPreviewSong
                    ? buildJianpuPitchContext(activeSetlistPreviewSong) : undefined)
                ) : undefined}
                showReferenceFields={fullSongSettings}
                canPairLyrics={canPairLyrics}
                onPreviewReference={() => setActiveReferenceKind(null)}
                setlistSongInfo={isSetlistMode && previewMetaEditTarget.field === 'metadata'}
                onChange={handlePreviewWysiwygEditorChange}
                saveMetadata={isSetlistMode && canArrangeJoinedSetlist ? saveJoinedSongMetadata : undefined}
                onKeyChange={(key, mode) => {
                  if (isSetlistMode) {
                    handleSetlistKeyChange(key);
                  } else {
                    handleKeyChange(key, mode);
                  }
                }}
                onCapoChange={(capo) => {
                  if (isSetlistMode) {
                    handleSelectedSetlistCapoChange(capo);
                  } else {
                    handleSongChange({ ...song, capo });
                  }
                }}
                onClose={() => setPreviewMetaEditTarget(current => current?.previewIdentity === activePreviewIdentity ? null : current)}
              /></React.Suspense></RecoveryBoundary>
            )}
            </AnimatePresence>
            <AnimatePresence initial={false} custom={uiMotion}>
            {isSetlistMode && !isLyricsWorkspace && showPreviewBackToTop && (
              <PresenceSurface
                key="preview-back-to-top"
                {...floatingMotion}
                className={`pointer-events-none absolute z-40 ${
                isPhoneViewport ? 'bottom-3 left-3' : 'bottom-2 left-2 sm:bottom-4 sm:left-4 lg:bottom-6 lg:left-6'
              }`}>
                <button
                  type="button"
                  onClick={handleScrollPreviewToTop}
                  className="ui-press pointer-events-auto inline-flex h-9 w-9 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-600 shadow-lg transition-colors hover:border-indigo-200 hover:text-indigo-600 sm:h-10 sm:w-10"
                  title={copy.backToTop}
                  aria-label={copy.backToTop}
                >
                  <ChevronUp size={18} />
                </button>
              </PresenceSurface>
            )}
            </AnimatePresence>
            {(!isLyricsWorkspace || !isLyricsContinuous) && (
              <div className={`pointer-events-none absolute z-40 ${
                isPhoneViewport ? 'bottom-3 right-3' : 'bottom-2 right-2 sm:bottom-4 sm:right-4 lg:bottom-6 lg:right-6'
              }`}>
                <div className="pointer-events-auto flex items-center gap-0.5 rounded-xl border border-gray-200 bg-white p-1 shadow-lg">
                  {!isLyricsMode && <span className="contents" ref={setReaderAuditionHost} />}
                  {(canOpenEditor || globalHistory.canUndo || globalHistory.canRedo) && !activePreviewEditSession && (
                    <>
                      <button
                        type="button"
                        data-preview-undo
                        onClick={handleActiveUndo}
                        disabled={!globalHistory.canUndo}
                        className="ui-press inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-700 transition-colors hover:bg-gray-100 hover:text-indigo-600 disabled:cursor-not-allowed disabled:opacity-35"
                        title={isHandwriting ? (globalHistory.undoEntry ? `${copy.undo} · ${globalHistory.undoEntry.label[language]}` : copy.undo) : undefined}
                        aria-label={copy.undo}
                        aria-description={globalHistory.undoEntry?.label[language]}
                        aria-keyshortcuts={isHandwriting ? undefined : WORKSPACE_SHORTCUTS.undo}
                        data-shortcut-label={[language === 'zh' ? '復原' : 'Undo', globalHistory.undoEntry?.label[language]].filter(Boolean).join(' · ')}
                      >
                        <Undo2 size={16} />
                      </button>
                      <button
                        type="button"
                        data-preview-redo
                        onClick={handleActiveRedo}
                        disabled={!globalHistory.canRedo}
                        className="ui-press inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-700 transition-colors hover:bg-gray-100 hover:text-indigo-600 disabled:cursor-not-allowed disabled:opacity-35"
                        title={isHandwriting ? (globalHistory.redoEntry ? `${copy.redo} · ${globalHistory.redoEntry.label[language]}` : copy.redo) : undefined}
                        aria-label={copy.redo}
                        aria-description={globalHistory.redoEntry?.label[language]}
                        aria-keyshortcuts={isHandwriting ? undefined : WORKSPACE_SHORTCUTS.redo}
                        data-shortcut-label={[language === 'zh' ? '重做' : 'Redo', globalHistory.redoEntry?.label[language]].filter(Boolean).join(' · ')}
                      >
                        <Redo2 size={16} />
                      </button>
                      {!isLyricsWorkspace && <span className="mx-1 h-5 w-px bg-gray-200" aria-hidden="true" />}
                    </>
                  )}
                  {!isLyricsWorkspace && <><button
                    type="button"
                    onClick={handleZoomOutPreview}
                    disabled={(isLyricsMode && isLyricsReading) || previewScale <= PREVIEW_MIN_SCALE + 0.001}
                    className="ui-press inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-700 transition-colors hover:bg-gray-100 hover:text-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
                    title={copy.zoomOutPreview}
                    aria-label={copy.zoomOutPreview}
                  >
                    <Minus size={15} />
                  </button>
                  <button
                    type="button"
                    ref={previewZoomLabelRef}
                    onClick={handleResetPreviewZoom}
                    disabled={isLyricsMode && isLyricsReading}
                    className="ui-press inline-flex h-9 min-w-[3.75rem] items-center justify-center rounded-lg px-2 text-xs font-semibold tabular-nums text-gray-700 transition-colors hover:bg-gray-100 hover:text-indigo-600 sm:min-w-[4rem]"
                    key={isLyricsMode && isLyricsReading ? 'lyrics' : previewZoomLabel}
                    title={previewZoomNextLabel}
                    aria-label={`${language === 'zh' ? '縮放' : 'Zoom'} ${isLyricsMode && isLyricsReading ? '100%' : previewZoomLabel}，${previewZoomNextLabel}`}
                    data-zoom-fit={previewZoomFit ?? undefined}
                  >
                    {isLyricsMode && isLyricsReading ? '100%' : previewZoomLabel}
                  </button>
                  <button
                    type="button"
                    onClick={handleZoomInPreview}
                    disabled={(isLyricsMode && isLyricsReading) || previewScale >= PREVIEW_MAX_SCALE - 0.001}
                    className="ui-press inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-700 transition-colors hover:bg-gray-100 hover:text-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
                    title={copy.zoomInPreview}
                    aria-label={copy.zoomInPreview}
                  >
                    <Plus size={15} />
                  </button></>}
                </div>
              </div>
            )}
          </div>
        </div>
        ) : (
        <AppInformation key={activeAppView} page={activeAppView === 'about' ? 'about' : 'help'} language={language}
          onOpenShortcuts={() => setIsKeyboardShortcutsOpen(true)}/>
        )}
      </main>

      {isPhoneViewport && (
        <>
          <AnimatePresence initial={false} custom={uiMotion}>
            {isMobileActionsSheetOpen && (
              <>
                <PresenceBackdrop
                  type="button"
                  {...backdropMotion}
                  onClick={() => setIsMobileActionsSheetOpen(false)}
                  className="fixed inset-0 z-[70] bg-stone-950/32"
                  aria-label={copy.editor.more}
                />
                <PresenceSurface
                  {...drawerMotion}
                  role="dialog" aria-label={copy.editor.more}
                  className="fixed inset-x-0 bottom-0 z-[80] flex h-[min(640px,90dvh)] max-h-[90dvh] flex-col overflow-hidden rounded-t-[28px] border-t border-gray-200 bg-white shadow-[0_-24px_60px_rgba(15,23,42,0.18)]"
                >
                  <div className="mx-auto mt-2 h-1.5 shrink-0 w-12 rounded-full bg-gray-200" />
                  <div className="flex shrink-0 items-center justify-between border-b border-gray-200 px-4 py-3">
                    <div className="text-sm font-bold text-gray-900">{copy.editor.more}</div>
                    <button
                      type="button"
                      onClick={() => setIsMobileActionsSheetOpen(false)}
                      className="min-h-11 rounded-lg px-3 text-sm font-semibold text-indigo-600 transition-colors hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950"
                    >
                      {copy.done}
                    </button>
                  </div>

                  {isSheetView ? (
                    <nav aria-label={language === 'zh' ? '更多選項分類' : 'More options'} className="shrink-0 border-b border-gray-100 px-4 py-3">
                      <div className="relative grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1 dark:bg-[color:var(--color-surface-sunken)]">
                        <SlidingSelection index={mobileActionsSection === 'sheet' ? 0 : 1} count={2} inset={4} gap={4}
                          className="bg-white shadow-sm dark:bg-[color:var(--color-surface-raised)]" style={{ borderRadius: 8 }}/>
                        <button type="button" aria-pressed={mobileActionsSection === 'sheet'} onClick={() => setMobileActionsSection('sheet')} className={`ui-press relative min-h-10 rounded-lg px-3 text-sm font-semibold transition-colors ${mobileActionsSection === 'sheet' ? 'text-indigo-700 dark:text-indigo-200' : 'text-gray-500 hover:text-gray-800'}`}>{language === 'zh' ? '譜面操作' : 'Sheet actions'}</button>
                        <button type="button" aria-pressed={mobileActionsSection === 'settings'} onClick={() => setMobileActionsSection('settings')} className={`ui-press relative min-h-10 rounded-lg px-3 text-sm font-semibold transition-colors ${mobileActionsSection === 'settings' ? 'text-indigo-700 dark:text-indigo-200' : 'text-gray-500 hover:text-gray-800'}`}>{language === 'zh' ? '帳號與設定' : 'Account & settings'}</button>
                      </div>
                    </nav>
                  ) : null}
                  <div ref={mobileActionsContentRef} data-mobile-actions-content className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                    {homeScreenInstallMenuItem}
                    {isSheetView && mobileActionsSection === 'sheet' ? (
                      <>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              handleExportPdf();
                              setIsMobileActionsSheetOpen(false);
                            }}
                            disabled={isExportingPdf}
                            className={`ui-press rounded-2xl px-3.5 py-3 text-left transition-colors ${
                              isExportingPdf
                                ? 'bg-gray-400 text-white'
                                : 'bg-indigo-600 text-white hover:bg-indigo-700'
                            }`}
                          >
                            <div className="flex items-center gap-1 text-[11px] font-semibold text-white/80"><FileDown size={12} /><span>PDF</span></div>
                            <div className="mt-1 text-sm font-bold">
                              {isExportingPdf ? copy.preparingPdf : (isSetlistMode ? copy.exportSetlistPdf : copy.exportPdf)}
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setIsMobileActionsSheetOpen(false);
                              handleEnterPerformanceMode();
                            }}
                            className="ui-press rounded-2xl border border-gray-200 bg-white px-3.5 py-3 text-left transition-colors hover:border-indigo-200 hover:bg-indigo-50"
                          >
                            <div className="flex items-center gap-1 text-[11px] font-semibold text-gray-500"><Play size={12} /><span>Live</span></div>
                            <div className="mt-1 text-sm font-bold text-gray-900">{copy.performanceMode}</div>
                          </button>
                        </div>

                        {isAuthenticated ? <div className="grid gap-2">
                        {activeAppView === 'sheet' && !isSetlistMode && hasSongs && (!isTeamWorkspace || canEditTeamSongs) && (
                          <button
                            type="button"
                            onClick={() => { setIsMobileActionsSheetOpen(false); void handleCreateShareLink('song'); }}
                            className="ui-press flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm font-bold text-gray-700 transition-colors hover:bg-gray-100"
                          >
                            <Share2 size={14} />
                            <span>{copy.shareCurrentSong}</span>
                          </button>
                        )}
                        {activeAppView === 'sheet' && isSetlistMode && selectedSetlist && canShareSelectedSetlist && (
                          <button
                            type="button"
                            onClick={() => { setIsMobileActionsSheetOpen(false); void handleCreateShareLink('setlist'); }}
                            className="ui-press flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm font-bold text-gray-700 transition-colors hover:bg-gray-100"
                          >
                            <Share2 size={14} />
                            <span>{copy.shareCurrentSetlist}</span>
                          </button>
                        )}
                        </div> : null}

                        {isSetlistMode && selectedSetlist && (
                          <button type="button" className="drummer-entry" data-drummer-trigger onClick={openDrummerMode} disabled={!setlistPreviewSongs.length}>
                            <Drum size={20}/><span>{language === 'zh' ? '鼓手模式' : 'Drummer mode'}</span><ChevronRight size={18}/>
                          </button>
                        )}

                        {!isSetlistMode && (
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={handleToggleSongNashvilleMode}
                              disabled={!canEditTeamSongs}
                              className={`ui-press rounded-2xl border px-3.5 py-3 text-left transition-colors ${
                                song.showNashvilleNumbers
                                  ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                                  : 'border-gray-200 bg-white text-gray-700'
                              }`}
                            >
                              <div className="text-[11px] font-semibold text-gray-500">{copy.nashvilleModeLabel}</div>
                              <div className="mt-1 text-sm font-bold">{song.showNashvilleNumbers ? copy.on : copy.off}</div>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleSongChange({ ...song, showAbsoluteJianpu: !song.showAbsoluteJianpu })}
                              disabled={!canEditTeamSongs}
                              className={`ui-press rounded-2xl border px-3.5 py-3 text-left transition-colors ${
                                song.showAbsoluteJianpu
                                  ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                                  : 'border-gray-200 bg-white text-gray-700'
                              }`}
                            >
                              <div className="text-[11px] font-semibold text-gray-500">{copy.fixedDoModeLabel}</div>
                              <div className="mt-1 text-sm font-bold">{song.showAbsoluteJianpu ? copy.on : copy.off}</div>
                            </button>
                          </div>
                        )}
                      </>
                    ) : null}

                    <div className={!isSheetView || mobileActionsSection === 'settings' ? 'space-y-4' : 'hidden'}>
                    <div className="space-y-3 rounded-2xl bg-gray-50 p-3 dark:bg-[color:var(--color-surface-sunken)]">
                      <div>
                        <div className="text-xs font-semibold text-gray-500">{language === 'zh' ? '外觀主題' : 'Appearance'}</div>
                        <div className="relative mt-2 grid grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1 dark:bg-[color:var(--color-surface)]">
                          <SlidingSelection index={themeMode === 'dark' ? 1 : themeMode === 'auto' ? 2 : 0} count={3} inset={4} gap={4}
                            className="bg-white shadow-sm dark:bg-[color:var(--color-surface-raised)]" style={{ borderRadius: 8 }} />
                          {([
                            { value: 'light', icon: Sun, label: language === 'zh' ? '淺色' : 'Light' },
                            { value: 'dark', icon: Moon, label: language === 'zh' ? '深色' : 'Dark' },
                            { value: 'auto', icon: MonitorSmartphone, label: language === 'zh' ? '系統' : 'Auto' }
                          ] as const).map(({ value, icon: Icon, label }) => {
                            const isActive = themeMode === value;
                            return (
                              <button
                                key={value}
                                type="button"
                                onClick={() => setThemeMode(value)}
                                aria-pressed={isActive}
                                className={`ui-press relative flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors ${
                                  isActive
                                    ? 'text-indigo-700 dark:text-indigo-200'
                                    : 'text-gray-600 hover:text-gray-900 dark:text-[color:var(--color-text-muted)]'
                                }`}
                              >
                                <Icon size={14} />
                                <span>{label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <div className="text-xs font-semibold text-gray-500">{language === 'zh' ? '語言' : 'Language'}</div>
                        <div className="relative mt-2 grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1 dark:bg-[color:var(--color-surface)]">
                          <SlidingSelection index={language === 'en' ? 1 : 0} count={2} inset={4} gap={4}
                            className="bg-white shadow-sm dark:bg-[color:var(--color-surface-raised)]" style={{ borderRadius: 8 }} />
                          <button
                            type="button"
                            onClick={() => setLanguage('zh')}
                            aria-pressed={language === 'zh'}
                            className={`ui-press relative min-h-10 rounded-lg px-3 text-xs font-semibold transition-colors ${
                              language === 'zh' ? 'text-indigo-700 dark:text-indigo-200' : 'text-gray-600 hover:text-gray-900'
                            }`}
                          >
                            中文
                          </button>
                          <button
                            type="button"
                            onClick={() => setLanguage('en')}
                            aria-pressed={language === 'en'}
                            className={`ui-press relative min-h-10 rounded-lg px-3 text-xs font-semibold transition-colors ${
                              language === 'en' ? 'text-indigo-700 dark:text-indigo-200' : 'text-gray-600 hover:text-gray-900'
                            }`}
                          >
                            EN
                          </button>
                        </div>
                      </div>
                    </div>

                    {isAuthenticated ? (
                      <div className="rounded-2xl border border-gray-200 bg-white p-3">
                        <div className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold ring-1 ring-inset ${syncStatusTone}`}>
                          {isOfflineMode ? <CloudOff size={13} /> : <Cloud size={13} />}
                          <span>{syncStatusLabel}</span>
                        </div>
                        <div className="mt-3 flex items-center gap-3">
                          {authenticatedUser?.picture ? (
                            <img
                              src={authenticatedUser.picture}
                              alt={authenticatedUser.name}
                              className="h-10 w-10 rounded-full object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
                              {authenticatedUser?.name.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-bold text-gray-900">{authenticatedUser?.name}</div>
                            <div className="truncate text-xs text-gray-500">{authenticatedUser?.email}</div>
                          </div>
                        </div>
                        {aiReviewPortalUrl && <a
                          href={aiReviewPortalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ui-press mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-100"
                        >
                          <ExternalLink size={14} aria-hidden="true" />
                          <span>{language === 'zh' ? '我的 AI 連線與草稿' : 'My AI connections and drafts'}</span>
                        </a>}
                        <button
                          type="button"
                          onClick={() => {
                            handleGoogleSignOut();
                            setIsMobileActionsSheetOpen(false);
                          }}
                          className="ui-press mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100"
                        >
                          <LogOut size={14} />
                          <span>{copy.signOut}</span>
                        </button>
                      </div>
                    ) : !showGoogleAuth ? (
                      <div className="rounded-2xl border border-gray-200 bg-white p-3">
                        <button
                          type="button"
                          onClick={() => void handleGoogleSignIn()}
                          disabled={!isAuthConfigured}
                          className="ui-press flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <ExternalLink size={14} />
                          <span>{copy.continueWithGoogle}</span>
                        </button>
                      </div>
                    ) : null}

                    {!isAuthenticated && showGoogleAuth && googleUser ? (
                      <div className="rounded-2xl border border-gray-200 bg-white p-3">
                        <div className="flex items-center gap-3">
                          {googleUser.picture ? (
                            <img
                              src={googleUser.picture}
                              alt={googleUser.name}
                              className="h-10 w-10 rounded-full object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
                              {googleUser.name.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-bold text-gray-900">{googleUser.name}</div>
                            <div className="truncate text-xs text-gray-500">{googleUser.email}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            handleGoogleSignOut();
                            setIsMobileActionsSheetOpen(false);
                          }}
                          className="ui-press mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100"
                        >
                          <LogOut size={14} />
                          <span>{copy.signOut}</span>
                        </button>
                      </div>
                    ) : !isAuthenticated && showGoogleAuth ? (
                      <div className="rounded-2xl border border-gray-200 bg-white p-3">
                        <div className="text-xs font-semibold text-gray-500">Google</div>
                        <div ref={googleSignInRef} className="mt-3 flex min-h-10 min-w-0 items-center justify-start" />
                        {googleAuthError ? (
                          <div className="mt-2 text-xs font-medium text-amber-600">{googleAuthError}</div>
                        ) : null}
                      </div>
                    ) : null}

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          handleAppViewChange('help');
                          setIsMobileActionsSheetOpen(false);
                        }}
                        className="ui-press flex min-h-11 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                      >
                        <BookOpen size={15} />
                        <span>{copy.help}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleAppViewChange('about');
                          setIsMobileActionsSheetOpen(false);
                        }}
                        className="ui-press flex min-h-11 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                      >
                        <Info size={15} />
                        <span>{copy.about}</span>
                      </button>
                    </div>
                    {renderGuitaristModeToggle()}
                    </div>
                  </div>
                </PresenceSurface>
              </>
            )}
          </AnimatePresence>

          <AnimatePresence initial={false} custom={uiMotion}>
            {isMobileMetadataOpen && canOpenEditor && metadataPanelContent && (
              <React.Fragment key="mobile-metadata-sheet">
                <PresenceBackdrop
                  type="button"
                  {...backdropMotion}
                  onClick={mobileMetadataMotion.dismiss}
                  className="absolute inset-0 z-[70] bg-stone-950/32"
                  aria-label={mobileMetadataTitle}
                />
                <motion.div
                  {...mobileMetadataMotion.motionProps}
                  ref={mobileMetadataMotion.attach} role="dialog" aria-modal="true" aria-label={mobileMetadataTitle}
                  onKeyDown={event => {
                    event.stopPropagation();
                    if (event.key === 'Escape' && !(event.target instanceof Element && event.target.closest('[data-placement]'))) {
                      event.preventDefault(); mobileMetadataMotion.dismiss();
                    }
                  }}
                  className="absolute inset-x-0 bottom-0 z-[80] flex max-h-[90dvh] flex-col overflow-hidden rounded-t-[28px] border-t border-gray-200 bg-[#F5F5F4] shadow-[0_-24px_60px_rgba(15,23,42,0.18)] dark:border-[color:var(--color-border)] dark:bg-[color:var(--color-surface)]"
                >
                  <div data-sheet-drag-handle className="mx-auto mt-2 h-1.5 w-12 shrink-0 rounded-full bg-gray-300" />
                  <div data-sheet-drag-handle className="flex shrink-0 items-center justify-between border-b border-gray-200 bg-white px-4 py-3 dark:bg-[color:var(--color-surface)]">
                    <div className="text-sm font-bold text-gray-900">{mobileMetadataTitle}</div>
                    <button
                      type="button"
                      onClick={mobileMetadataMotion.dismiss}
                      className="ui-press min-h-11 rounded-lg px-3 text-sm font-semibold text-indigo-600 transition-colors hover:bg-indigo-50"
                    >
                      {copy.done}
                    </button>
                  </div>

                  <div data-mobile-metadata-scroll className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                    {metadataPanelContent}
                  </div>
                </motion.div>
              </React.Fragment>
            )}
          </AnimatePresence>
        </>
      )}

      <AnimatePresence initial={false} custom={uiMotion}>
      {isCreateSetlistOpen && (
        <ResponsiveDialog
          title={language === 'zh' ? '先確認名稱與專案' : 'Name and organize this setlist'}
          subtitle={`${language === 'zh' ? '新增歌單' : 'New setlist'} · ${activeCloudLibrary?.name ?? (language === 'zh' ? '本機工作區' : 'Local workspace')}`}
          closeLabel={copy.cancel}
          onClose={() => setIsCreateSetlistOpen(false)}
        >
          <form
              onSubmit={(event) => {
                event.preventDefault();
                handleConfirmCreateSetlist();
              }}
              className="min-h-0 flex-1 overflow-y-auto px-5 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
            >
              <p className="text-sm leading-6 text-gray-600">
                {isTeamWorkspace
                  ? (language === 'zh'
                    ? '團隊成員都能看這份歌單。專案用來分類；大家開啟同一份歌單，就會看到共同的歌序、Key 與譜面。'
                    : 'All team members can view this setlist. Projects organize setlists; opening the same setlist shares its song order, keys and charts.')
                  : (language === 'zh'
                    ? '建立後可分享歌單或整個專案，邀請其他人一起看譜。'
                    : 'After creating a setlist, share it or its project to invite others to view the charts.')}
              </p>

              <label className="mt-5 block">
                <span className="text-xs font-bold text-gray-600">{language === 'zh' ? '歌單名稱' : 'Setlist name'}</span>
                <input
                  value={newSetlistName}
                  onChange={(event) => setNewSetlistName(event.target.value)}
                  autoFocus
                  className="mt-2 h-11 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 text-base font-semibold text-gray-900 outline-none transition-colors focus:border-indigo-300 focus:bg-white sm:text-sm"
                  placeholder={copy.untitledSetlist}
                />
              </label>

              <label className="mt-4 block">
                <span className="text-xs font-bold text-gray-600">{language === 'zh' ? '所屬專案' : 'Project'}</span>
                <select
                  value={newSetlistProjectId}
                  onChange={(event) => setNewSetlistProjectId(event.target.value)}
                  className="mt-2 h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-base font-semibold text-gray-700 outline-none focus:border-indigo-300 sm:text-sm"
                >
                  <option value="">{language === 'zh' ? '不放入專案（根目錄）' : 'No project (root)'}</option>
                  {activeProjects.map((project) => (
                    <option
                      key={project.id}
                      value={project.id}
                      disabled={!canManageProject(project)}
                    >
                      {project.name}{!canManageProject(project) ? (language === 'zh' ? '（唯讀）' : ' (Read-only)') : ''}
                    </option>
                  ))}
                </select>
              </label>

              <div className="mt-6 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setIsCreateSetlistOpen(false)}
                  className="ui-press h-11 rounded-xl border border-gray-200 bg-white px-4 text-sm font-bold text-gray-600 transition-colors hover:bg-gray-50"
                >
                  {copy.cancel}
                </button>
                <button
                  type="submit"
                  disabled={!canCreateTeamSetlists || !newSetlistName.trim() || !canManageProjectById(newSetlistProjectId || null)}
                  className="ui-press h-11 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                >
                  {language === 'zh' ? '建立歌單' : 'Create setlist'}
                </button>
              </div>
          </form>
        </ResponsiveDialog>
      )}
      </AnimatePresence>

      <AnimatePresence initial={false} custom={uiMotion}>
        {isImportPromptOpen && authenticatedUser && (
          <PresenceSurface
            {...backdropMotion}
            className="absolute inset-0 z-[110] flex items-center justify-center bg-stone-950/38 px-4"
          >
            <PresenceSurface
              {...modalMotion}
              className="w-full max-w-lg rounded-3xl border border-gray-200 bg-white px-6 py-6 shadow-[0_24px_60px_rgba(15,23,42,0.22)]"
            >
              <div className="text-xs font-semibold text-gray-500">{APP_NAME}</div>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-gray-900">{copy.importLocalTitle}</h2>
              <p className="mt-3 text-sm leading-6 text-gray-600">{copy.importLocalDescription}</p>
              <div className="mt-4 rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm font-semibold tabular-nums text-gray-700">
                {importSummaryLabel}
              </div>
              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={handleDismissImportPrompt}
                  disabled={isImportingLocalWorkspace}
                  className="ui-press inline-flex min-h-11 items-center justify-center rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {copy.importLater}
                </button>
                <button
                  type="button"
                  onClick={() => void handleImportLocalWorkspaceToCloud()}
                  disabled={isImportingLocalWorkspace}
                  className="ui-press inline-flex min-h-11 items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isImportingLocalWorkspace ? copy.cloudSyncSyncing : copy.importNow}
                </button>
              </div>
            </PresenceSurface>
          </PresenceSurface>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {pdfToShare && <PdfShareDialog file={pdfToShare} language={language} standalone={isStandaloneDisplay}
          onClose={() => setPdfToShare(null)} />}
      </AnimatePresence>

      <AnimatePresence initial={false} custom={uiMotion}>
        {isExportingPdf && (
          <PresenceSurface
            {...backdropMotion}
            className="absolute inset-0 z-[120] flex items-center justify-center bg-stone-950/38 px-4"
            aria-live="polite"
            aria-busy="true"
          >
            <PresenceSurface
              {...modalMotion}
              className="w-full max-w-sm rounded-3xl border border-gray-200 bg-white px-6 py-6 text-center shadow-[0_24px_60px_rgba(15,23,42,0.22)]"
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50">
                <div className="h-7 w-7 rounded-full border-[3px] border-indigo-200 border-t-indigo-600 animate-spin motion-reduce:animate-none" />
              </div>
              <div className="mt-4 text-lg font-bold text-gray-900">{copy.exportingPdfTitle}</div>
              <div className="mt-2 text-sm leading-6 text-gray-500">
                {pdfExportProgress?.cancelRequested ? copy.exportingPdfCancelling : copy.exportingPdfHint}
              </div>

              {pdfExportProgress ? (
                <div className="mt-5 text-left">
                  <div className="h-2.5 overflow-hidden rounded-full bg-gray-100" role="progressbar" aria-label={copy.exportingPdfTitle} aria-valuemin={0} aria-valuemax={100} aria-valuenow={exportProgressPercent}>
                    <div
                      className={`h-full w-full origin-left rounded-full transition-transform duration-200 ease-[var(--ease-ui-out)] motion-reduce:transition-none ${
                        pdfExportProgress.cancelRequested ? 'bg-amber-500' : 'bg-indigo-600'
                      }`}
                      style={{ transform: `scaleX(${exportProgressPercent / 100})` }}
                    />
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs font-semibold text-gray-500">
                    <span>{copy.exportingPdfPageLabel}</span>
                    <span className="tabular-nums">{pdfExportProgress.completedPages} / {pdfExportProgress.totalPages}</span>
                  </div>

                  <div className="mt-3 grid gap-2 rounded-2xl bg-gray-50 px-4 py-3 text-sm text-gray-700">
                    <div className="flex items-start justify-between gap-3">
                      <span className="font-semibold text-gray-500">{copy.exportingPdfSongLabel}</span>
                      <div className="min-w-0 text-right">
                        <div className="font-bold tabular-nums text-gray-900">
                          {pdfExportProgress.songIndex} / {pdfExportProgress.totalSongs}
                        </div>
                        <div className="truncate text-xs text-gray-500">{pdfExportProgress.songTitle}</div>
                      </div>
                    </div>

                    <div className="flex items-start justify-between gap-3">
                      <span className="font-semibold text-gray-500">{copy.exportingPdfSectionLabel}</span>
                      <div className="min-w-0 text-right">
                        <div className="font-bold text-gray-900">{exportSectionLabel}</div>
                        <div className="text-xs tabular-nums text-gray-500">
                          {copy.exportingPdfPageLabel} {pdfExportProgress.pageInSong} / {pdfExportProgress.totalPagesInSong}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="mt-4">
                {pdfExportProgress?.cancelRequested ? (
                  <div className="text-xs font-semibold text-gray-400">{copy.exportingPdfCancelling}</div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      pdfExportCancelRequestedRef.current = true;
                      setPdfExportProgress((current) => current ? { ...current, cancelRequested: true } : current);
                    }}
                    className="ui-press min-h-11 rounded-xl bg-gray-100 px-5 py-2 text-sm font-semibold text-gray-600 transition-colors hover:bg-gray-200 active:bg-gray-300"
                  >
                    {copy.exportingPdfCancelButton}
                  </button>
                )}
              </div>
            </PresenceSurface>
          </PresenceSurface>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false} custom={uiMotion}>
      {setlistContextMenu && isSetlistMode && setlistPanelView === 'list' && (() => {
        const target = setlists.find((item) => item.id === setlistContextMenu.id);
        if (!target || !canManageSetlist(target)) return null;
        const usesSelection = multiSelectedSetlistIds.includes(target.id);
        const ids = usesSelection ? multiSelectedSetlistIds : [target.id];
        const targets = setlists.filter((item) => ids.includes(item.id));
        const allArchived = targets.every((item) => item.archived);
        return (
          <SetlistContextMenu
            key={target.id}
            language={language}
            title={ids.length > 1
              ? (language === 'zh' ? `已選 ${ids.length} 份歌單` : `${ids.length} setlists selected`)
              : target.name || copy.untitledSetlist}
            archived={allArchived}
            x={setlistContextMenu.x}
            y={setlistContextMenu.y}
            onClose={closeSetlistContextMenu}
            onArchive={() => usesSelection ? handleBatchArchiveSelectedSetlists(!allArchived) : handleSetSetlistArchived(target.id, !allArchived)}
            onShare={ids.length === 1 && canCreateNewShareLink ? () => { void handleCreateShareLink('setlist', target.id); } : undefined}
            onSelect={() => setMultiSelectedSetlistIds(ids)}
            onMove={() => setProjectPicker({ mode: 'move', setlistIds: ids })}
            onCopy={() => setProjectPicker({ mode: 'copy', setlistIds: ids })}
            onDelete={() => usesSelection ? handleBatchDeleteSelectedSetlists() : handleDeleteSetlist(target.id)}
          />
        );
      })()}
      </AnimatePresence>

      <AnimatePresence initial={false} custom={uiMotion}>
        {isMultiSelectMode && (
          <PresenceSurface
            key="setlist-bulk-actions"
            {...feedbackMotion}
            className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[120] flex justify-center px-3"
          >
            <div className="pointer-events-auto flex max-w-full flex-wrap items-center gap-2 rounded-2xl border border-gray-200 bg-white px-3 py-2 shadow-[0_18px_44px_rgba(15,23,42,0.18)]">
              <div className="px-2 text-sm font-bold tabular-nums text-gray-700">
                {language === 'zh'
                  ? `已選 ${multiSelectedSetlistIds.length}`
                  : `${multiSelectedSetlistIds.length} selected`}
              </div>
              <button
                type="button"
                onClick={() => setProjectPicker({ mode: 'move', setlistIds: multiSelectedSetlistIds })}
                className="ui-press inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-gray-50 px-3 py-2 text-xs font-bold text-gray-700 transition-colors hover:bg-gray-100"
              >
                <FolderInput size={14} />
                <span>{copy.moveSetlistToProject}</span>
              </button>
              <button
                type="button"
                onClick={() => setProjectPicker({ mode: 'copy', setlistIds: multiSelectedSetlistIds })}
                className="ui-press inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-gray-50 px-3 py-2 text-xs font-bold text-gray-700 transition-colors hover:bg-gray-100"
              >
                <Copy size={14} />
                <span>{copy.copySetlistToProject}</span>
              </button>
              {(() => {
                const targets = setlists.filter((item) => multiSelectedSetlistIds.includes(item.id));
                const allArchived = targets.length > 0 && targets.every((item) => item.archived);
                return (
                  <button
                    type="button"
                    onClick={() => handleBatchArchiveSelectedSetlists(!allArchived)}
                    className="ui-press inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-gray-50 px-3 py-2 text-xs font-bold text-gray-700 transition-colors hover:bg-gray-100"
                  >
                    {allArchived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                    <span>{allArchived ? copy.unarchiveSetlist : copy.archiveSetlist}</span>
                  </button>
                );
              })()}
              <button
                type="button"
                onClick={handleBatchDeleteSelectedSetlists}
                className="ui-press inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100"
              >
                <Trash2 size={14} />
                <span>{copy.delete}</span>
              </button>
              <button
                type="button"
                onClick={exitMultiSelect}
                className="ui-press inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl border border-gray-200 px-3 py-2 text-xs font-bold text-gray-700 transition-colors hover:bg-gray-50"
              >
                {copy.cancel}
              </button>
            </div>
          </PresenceSurface>
        )}
        {projectPicker && (
          <ResponsiveDialog
            key="project-picker"
            title={projectPicker.mode === 'move' ? copy.projectPickerMoveTitle : copy.projectPickerCopyTitle}
            subtitle={copy.projects}
            closeLabel={copy.cancel}
            onClose={() => setProjectPicker(null)}
          >
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <button
                  type="button"
                  onClick={() => handleProjectPickerSelect(null)}
                  disabled={!canUseProjectPickerTarget(null)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 text-left transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:opacity-50"
                >
                  <div className="text-sm font-bold text-gray-900">{language === 'zh' ? '歌單根目錄' : 'Setlist root'}</div>
                  <div className="text-xs text-gray-500">{ungroupedSetlistCount} {copy.setlists}</div>
                </button>
                {activeProjects.map((project) => (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => handleProjectPickerSelect(project.id)}
                    disabled={!canUseProjectPickerTarget(project.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 text-left transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:opacity-50"
                  >
                    <div className="min-w-0 break-words text-sm font-bold text-gray-900">{project.name}</div>
                    <div className="shrink-0 text-xs text-gray-500">{projectSetlistCount(project.id)} {copy.setlists}</div>
                  </button>
                ))}

            </div>
          </ResponsiveDialog>
        )}
      </AnimatePresence>
      <AnimatePresence onExitComplete={() => {
        if (restoreLibraryFocusAfterShare.current) {
          restoreLibraryFocusAfterShare.current = false;
          focusLibraryActions();
        }
      }}>
        {pendingShare && (
          <ShareDialog
            key={pendingShare.url}
            language={language}
            title={pendingShare.title}
            description={pendingShare.contactTarget ? undefined : (language === 'zh' ? '對方可開啟連結預覽歌曲，登入後匯入自己的個人曲庫。' : 'Anyone with the link can preview the songs and sign in to import them into their personal library.')}
            url={pendingShare.url}
            sharing={isSharingToContacts}
            contacts={pendingShare.contactTarget ? renderShareContactPicker(pendingShare.contactTarget.resourceType, pendingShare.contactTarget.resourceId) : undefined}
            onClose={() => setPendingShare(null)}
            onCopy={() => copyShareUrlToClipboard(pendingShare.url)}
            onSystemShare={(Capacitor.isNativePlatform() || (typeof navigator !== 'undefined' && typeof navigator.share === 'function'))
              ? () => openSystemShareSheet(pendingShare.url, language === 'zh' ? `來自 ${APP_NAME} 的歌曲` : `Songs from ${APP_NAME}`)
              : undefined}
          />
        )}
      </AnimatePresence>


      <AnimatePresence initial={false} custom={uiMotion}>
      {pendingWorkspaceSwitch && <WorkspaceSaveDialog
        language={language}
        workspaceName={activeCloudLibrary?.name}
        changes={workspaceSwitchChanges}
        onCancel={() => setPendingWorkspaceSwitch(null)}
        onSave={() => { const {libraryId, target} = pendingWorkspaceSwitch; setPendingWorkspaceSwitch(null); void handleSwitchCloudLibrary(libraryId, 'save', target); }}
        onDiscard={() => { const {libraryId, target} = pendingWorkspaceSwitch; setPendingWorkspaceSwitch(null); void handleSwitchCloudLibrary(libraryId, 'discard', target); }}
      />}
      </AnimatePresence>
      <AnimatePresence custom={uiMotion}>
        {isPreviewEditExitPromptOpen && previewEditSession?.dirty && (
          <PresenceSurface
            className="fixed inset-0 z-[6000] flex items-center justify-center bg-slate-950/38 p-4"
            {...backdropMotion}
          >
            <PresenceSurface
              role="alertdialog"
              aria-modal="true"
              aria-label={language === 'zh' ? '預覽編輯尚未完成' : 'Preview edit is unfinished'}
              {...modalMotion}
              className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_28px_80px_rgba(15,23,42,0.3)]"
            >
              <h2 className="text-lg font-bold text-slate-900">{language === 'zh' ? '預覽編輯尚未完成' : 'Preview edit is unfinished'}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{language === 'zh'
                ? `${previewDraftChange?.location} ·「${previewDraftChange?.name}」：${previewDraftChange?.detail}。要完成這次修改嗎？`
                : `${previewDraftChange?.location} · “${previewDraftChange?.name}”: ${previewDraftChange?.detail}. Finish this edit?`}</p>
              <div className="mt-5 grid gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => {
                    pendingPreviewTransitionRef.current = null;
                    pendingSetlistElementFocusRef.current = null;
                    setIsPreviewEditExitPromptOpen(false);
                  }}
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  {language === 'zh' ? '繼續編輯' : 'Keep editing'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const action = pendingPreviewTransitionRef.current;
                    pendingPreviewTransitionRef.current = null;
                    setPreviewEditSession(null);
                    setIsPreviewEditExitPromptOpen(false);
                    action?.();
                  }}
                  className="rounded-xl border border-rose-200 px-3 py-2.5 text-sm font-bold text-rose-700 hover:bg-rose-50"
                >
                  {language === 'zh' ? '捨棄草稿' : 'Discard'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const action = pendingPreviewTransitionRef.current;
                    pendingPreviewTransitionRef.current = null;
                    commitPreviewEditSession(previewEditSession);
                    setIsPreviewEditExitPromptOpen(false);
                    action?.();
                  }}
                  className="rounded-xl bg-indigo-600 px-3 py-2.5 text-sm font-bold text-white hover:bg-indigo-500"
                >
                  {language === 'zh' ? '完成' : 'Finish'}
                </button>
              </div>
            </PresenceSurface>
          </PresenceSurface>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false} custom={uiMotion}>
      {observerRequest && !usingStartupCache && authenticatedUser?.id === observerRequest.userId
        && activeCloudLibrary?.id === observerRequest.libraryId && activeCloudLibrary.kind === 'team'
        && activeLibraryRole === 'viewer' && cloudRepositoryRef.current?.teamOwnership &&
        <TeamObserverAccess key={observerRequest.userId + '/' + observerRequest.libraryId}
          language={language} teamName={activeCloudLibrary.name} libraryId={activeCloudLibrary.id}
          load={cloudRepositoryRef.current.teamOwnership.observerSnapshot} onClose={() => setObserverRequest(null)} />}
      {isTeamManagementOpen && canManageActiveTeam ? (
        <TeamManagementDialog
          key={activeCloudLibrary?.id}
          language={language}
          teamName={activeCloudLibrary?.name ?? ''}
          currentUserRole={activeLibraryRole}
          dashboard={teamPermissionsDashboard}
          initialView="permissions"
          ownerActionBusy={ownerActionBusy}
          ownerSettings={activeLibraryRole === 'owner' && cloudRepositoryRef.current?.teamOwnership && <TeamOwnerSettings
            language={language} teamName={activeCloudLibrary?.name ?? ''} members={teamManagement?.members ?? []}
            rename={renameActiveTeam} transfer={transferActiveTeam} remove={deleteActiveTeam}
            previewDeletion={() => { const {operations, team} = requireCurrentOwner(); return operations.previewDeletion(team.id); }}
            loadAccess={() => { const {operations, team} = requireCurrentOwner(); return operations.testingAccess(team.id); }}
            revokeAccess={async userId => { const {operations, team} = requireCurrentOwner(); await operations.revokeTestingAccess(team.id,userId); }}
            promoteTester={promoteTeamTesterToAdmin}
            setAdminDirectoryPrivacy={setTeamAdminDirectoryPrivacy}
            setObserverVisibility={async (userId, enabled, grantedAt) => {
              const {operations, team} = requireCurrentOwner();
              await operations.setObserverVisibility(team.id, userId, enabled, grantedAt);
            }}
            onBusyChange={setOwnerActionBusy} />}
          snapshot={teamManagement}
          loading={isLoadingTeamManagement}
          error={teamManagementError}
          inviteEmail={teamInviteEmail}
          inviteRole={teamInviteRole}
          inviteShareUrl={teamInviteShareUrl}
          creatingInvite={isCreatingTeamInvite}
          updatingUserId={updatingTeamMemberUserId}
          onClose={() => setIsTeamManagementOpen(false)}
          onRetry={() => void loadTeamManagement()}
          onEmailChange={setTeamInviteEmail}
          onRoleChange={setTeamInviteRole}
          onCreateInvite={handleCreateTeamInvite}
          onCopyUrl={copyShareUrlToClipboard}
          onCopyInvite={(invite) => copyShareUrlToClipboard(new URL(`team-invite/${invite.token}`, getAppBaseUrl()).toString())}
          onRevokeInvite={handleRevokeTeamInvite}
          onUpdateRole={handleUpdateTeamMemberRole}
          onRemoveMember={handleRemoveTeamMember}
        />
      ) : null}

      </AnimatePresence>

      <TeamSongImportDialog
        open={isTeamSongImportOpen}
        language={language}
        personalSongs={personalImportSongs}
        loadingSongs={isLoadingPersonalImportSongs}
        initialSelectedIds={teamSongImportContext?.initialIds}
        copyOnly={teamSongImportContext?.copyOnly}
        destinationTeams={teamSongImportContext?.copyOnly ? personalCopyTeams : undefined}
        destinationId={teamSongImportContext?.targetLibraryId}
        destinationName={cloudLibraries.find(library => library.id === teamSongImportContext?.targetLibraryId)?.name}
        onDestinationChange={id => {
          const context = teamSongImportContextRef.current;
          if (!context || !personalCopyTeams.some(team => team.id === id) || isImportingPersonalSongs || isLoadingPersonalImportSongs) return;
          const next = { ...context, targetLibraryId: id };
          teamSongImportContextRef.current = next;
          setTeamSongImportContext(next);
        }}
        onClose={() => { teamSongImportContextRef.current = null; setIsTeamSongImportOpen(false); }}
        inspectSongs={handleInspectTeamSongImport}
        importSongs={handleRunTeamSongImport}
      />


      {liveDrummerSession && <DrummerMode key={liveDrummerSession.instanceId ?? liveDrummerSession.id ?? liveDrummerSession.name} {...liveDrummerSession}
        userId={authenticatedUser?.id} language={language} onClose={closeDrummerMode}
        onSaveTempo={canEditSelectedSetlistTempo ? saveDrummerTempo : undefined}/>}

      <AnimatePresence initial={false} custom={uiMotion}>
      {activeReferenceKind && activeReferenceSong && (
        <ReferencePlayer
          key="reference-player"
          song={activeReferenceSong}
          currentKey={activeReferenceCurrentKey}
          activeKind={activeReferenceKind}
          language={language}
          performing={isPerformanceMode}
          onKindChange={setActiveReferenceKind}
          onClose={() => setActiveReferenceKind(null)}
        />
      )}
      </AnimatePresence>

      <AnimatePresence>
        {isHomeScreenGuideOpen && homeScreenInstall.shouldShowInstallGuide && (
          <HomeScreenGuide language={language} initialDevice={homeScreenDevice}
            onClose={() => setIsHomeScreenGuideOpen(false)}
            onAdded={() => { homeScreenInstall.markAsAdded(); setIsHomeScreenGuideOpen(false); }} />
        )}
      </AnimatePresence>

      {isPerformanceMode && (
        <div
          ref={performanceOverlayRef}
          data-performance-overlay
          data-performance-notes-available={Boolean(authenticatedUser) || undefined}
          data-handwriting={isHandwriting || undefined}
          tabIndex={-1}
          className="fixed inset-0 z-[200] flex items-center justify-center bg-stone-950 select-none"
          style={{
            height: '100dvh',
            padding: 'env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px) env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px)',
          }}
          onPointerDownCapture={(event) => {
            if (isHandwriting || (event.target as Element).closest('[data-personal-notes-layer], [data-personal-notes-tools]')) return;
            focusPerformanceKeyboardCapture();
          }}
          onMouseDownCapture={event => { if (!isHandwriting && !(event.target as Element).closest('[data-personal-notes-layer], [data-personal-notes-tools]')) focusPerformanceKeyboardCapture(); }}
          onTouchStartCapture={event => { if (!isHandwriting && !(event.target as Element).closest('[data-personal-notes-layer], [data-personal-notes-tools]')) focusPerformanceKeyboardCapture(); }}
          onMouseMove={revealPerformanceChrome}
        >
          <input
            ref={performanceKeyboardCaptureRef}
            data-performance-keyboard-capture
            aria-label="Performance keyboard capture"
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            inputMode="none"
            spellCheck={false}
            tabIndex={-1}
            onBlur={() => {
              // Keep the hidden input focused so the page turner keeps receiving
              // hardware-keyboard events; re-focus on the next tick after a blur.
              window.setTimeout(focusPerformanceKeyboardCapture, 0);
            }}
            className="pointer-events-none absolute left-0 top-0 h-px w-px opacity-0"
          />

          {isLyricsMode ? <div data-performance-lyrics className="h-full w-full min-h-0 pt-16" onClick={event => {
            if (!(event.target as Element).closest('.alr-canvas') || (event.target as Element).closest('[data-personal-notes-layer]')) return;
            const bounds = event.currentTarget.getBoundingClientRect();
            if (event.clientX < bounds.left + bounds.width / 2) handlePerformancePrevPage();
            else handlePerformanceNextPage();
          }}>
            <PerformanceLyricsReader noteOwner={authenticatedUser?.id} notesOpen={isHandwriting} onNotesOpenChange={setIsHandwriting}
              ref={performanceLyricsRef} entries={isSetlistMode ? setlistLyricsEntries : [{ id: song.id, song }]}
              selectedId={isSetlistMode ? selectedSetlistSongId : song.id} onSelectSong={isSetlistMode ? setSelectedSetlistSongId : setSelectedSongId}
              language={language} preferenceKey={authenticatedUser?.id ? `user:${authenticatedUser.id}` : 'local'}/>
          </div> : (
          isSetlistMode ? <PerformanceSetlistSheets ref={performanceSetlistRef} entries={setlistBasePreviewSongs}
            selectedId={selectedSetlistSongId ?? ''} viewport={performanceViewport} isPhone={previewEditorIsPhoneDevice}
            language={language} lastEditedAt={savedChartEditedAt} noteOwner={authenticatedUser?.id}
            notesOpen={isHandwriting} onNotesOpenChange={setIsHandwriting}
            onSongChange={id => { if (activeReferenceKind) setSelectedSetlistSongId(id); }}
            renderReferences={(song, id) => renderReferenceButtons(
              'inline-flex h-9 items-center gap-1.5 rounded-full bg-stone-900/70 px-3 text-xs font-bold text-stone-50 ring-1 ring-white/10 backdrop-blur-sm transition-colors hover:bg-stone-900/85',
              { song, showLabels: true,
                activeClassName: 'inline-flex h-9 items-center gap-1.5 rounded-full bg-indigo-500 px-3 text-xs font-bold text-white shadow-sm ring-1 ring-indigo-300/40 transition-colors hover:bg-indigo-500',
                onOpen: kind => { setSelectedSetlistSongId(id); openReferencePlayer(kind); } }
            )} /> :
          <div data-performance-spread={performanceColumns} data-performance-page={performanceSpreadStart + 1} data-performance-pages={performanceTotalPages} style={{
            width: performanceLayout.width,
            height: performanceLayout.height,
            flexShrink: 0,
            overflow: 'hidden',
            position: 'relative',
          }}>
            <div
              ref={performanceTranslatorRef}
              style={{
                transform: `scale(${performanceScale}) translateY(-${(performancePageOffsetsRef.current[performanceSpreadStart] ?? Math.floor(performanceSpreadStart / performanceColumns) * (PREVIEW_PAGE_HEIGHT + PERFORMANCE_PAGE_GAP))}px)`,
                transformOrigin: 'top left',
                width: performanceColumns * PREVIEW_TARGET_WIDTH + (performanceColumns - 1) * PERFORMANCE_PAGE_GAP,
                position: 'relative',
                willChange: 'transform',
              }}
            >
	              <div data-print-preview className="performance-sheet" style={{ colorScheme: 'light', '--performance-columns': performanceColumns } as React.CSSProperties}>
                  <div ref={performanceSheetRef}>
                    <RecoveryBoundary label="譜面預覽"><PersonalChordSheet song={song} currentKey={song.currentKey} language={language}
                      lastEditedAt={savedChartEditedAt(song.id)} previewIdentity={song.id}
                      noteOwner={authenticatedUser?.id} noteSongId={song.id} notesPerformance
                      notesOpen={isHandwriting} onNotesOpenChange={setIsHandwriting} /></RecoveryBoundary>
                  </div>
              </div>
            </div>
          </div>
          )}

          <div ref={performanceNavigationHintRef} data-performance-navigation-hint hidden className="performance-navigation-hint" role="note">
            <span>{language === 'zh' ? '左右滑動翻頁，也可輕點畫面左右兩側' : 'Swipe to turn pages, or tap the left or right half of the screen.'}</span>
            <button type="button" onClick={dismissPerformanceNavigationHint}>{language === 'zh' ? '知道了' : 'Got it'}</button>
          </div>

          {/* Reference buttons — top left. Dark pills so they stay legible over the
              white sheet; indigo for the active one (never plain white). */}
          <div data-performance-chrome-item className="absolute left-4 top-4 z-10 flex items-center gap-2">
            {(!isSetlistMode || isLyricsMode) && renderReferenceButtons(
              'inline-flex h-9 items-center gap-1.5 rounded-full bg-stone-900/70 px-3 text-xs font-bold text-stone-50 ring-1 ring-white/10 backdrop-blur-sm transition-colors hover:bg-stone-900/85',
              {
                showLabels: true,
                activeClassName: 'inline-flex h-9 items-center gap-1.5 rounded-full bg-indigo-500 px-3 text-xs font-bold text-white shadow-sm ring-1 ring-indigo-300/40 transition-colors hover:bg-indigo-500'
              }
            )}
          </div>

	          <div
	            data-performance-chrome-item
	            className="pointer-events-none absolute z-20 flex items-center gap-2"
	            style={{
	              top: 'max(16px, env(safe-area-inset-top, 0px))',
	              right: 'max(16px, env(safe-area-inset-right, 0px))'
	            }}
	          >
              <PerformanceFullscreenControl
                language={language}
                isFullscreen={performanceFullscreen.isFullscreen}
                isStandalone={isStandaloneDisplay}
                canRequestFullscreen={performanceFullscreen.canRequestFullscreen}
                isAppleMobile={/iPhone|iPad|iPod/i.test(previewEditorUserAgent) || (previewEditorPlatform === 'MacIntel' && previewEditorTouchPoints > 1)}
                visible
                onRequestFullscreen={performanceFullscreen.requestFullscreen}
                showInstallGuide={homeScreenInstall.shouldShowInstallGuide}
                onOpenHomeScreenGuide={openHomeScreenGuide}
              />
	            <button
	              type="button"
	              onPointerDown={event => {
                if (event.button !== 0 || event.isPrimary === false) return;
                // Safari can move/remove the fullscreen controls before click.
                event.preventDefault();
                event.stopPropagation();
                handleExitPerformanceMode();
              }}
	              onClick={handleExitPerformanceMode}
                      aria-keyshortcuts={isHandwriting || performanceFullscreen.isFullscreen ? undefined : 'Escape'}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-stone-900/70 px-4 py-2 text-sm font-bold text-stone-50 ring-1 ring-white/10 backdrop-blur-sm transition-colors duration-[160ms] ease-[var(--ease-ui-out)] hover:bg-stone-900/85"
            >
              {copy.exitPerformanceMode}
            </button>
          </div>

          {!isLyricsMode && <>
          {/* Keep the two tap targets accessible while leaving the score unobstructed. */}
          <button
            type="button"
            onClick={() => {
              cancelPerformanceSwipe();
              dismissPerformanceNavigationHint();
              handlePerformancePrevPage();
            }}
            className={isHandwriting ? "absolute left-3 top-1/2 z-10 h-11 w-11 -translate-y-1/2 touch-manipulation" : "absolute bottom-0 left-0 top-0 z-[1] w-1/2 touch-manipulation"}
            data-performance-turn-area="previous"
            title={language === 'zh' ? '上一頁：輕點左半邊，或向右滑動' : 'Previous page: tap the left half, or swipe right'}
            aria-label="Previous page"
            aria-keyshortcuts="ArrowLeft ArrowUp PageUp Shift+Space"
          />

          <button
            type="button"
            onClick={() => {
              cancelPerformanceSwipe();
              dismissPerformanceNavigationHint();
              handlePerformanceNextPage();
            }}
            className={isHandwriting ? "absolute right-3 top-1/2 z-10 h-11 w-11 -translate-y-1/2 touch-manipulation" : "absolute bottom-0 right-0 top-0 z-[1] w-1/2 touch-manipulation"}
            data-performance-turn-area="next"
            title={language === 'zh' ? '下一頁：輕點右半邊，或向左滑動' : 'Next page: tap the right half, or swipe left'}
            aria-label="Next page"
            aria-keyshortcuts="ArrowRight ArrowDown PageDown Space Enter"
          />
          </>}
        </div>
      )}
    </div>
    </>
  );
}
