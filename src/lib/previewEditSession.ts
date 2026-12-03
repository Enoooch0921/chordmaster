import { PICKUP_EDITOR_SECTION_ID } from '../utils/pickupUtils';
import { sameScoreContent } from './chartRevision';
import type { Song } from '../types';
import { getDefaultJianpuCursor } from './jianpuEditing';
import { getDefaultRhythmCursor } from './rhythmEditing';
import {
  findSongBar,
  getBeatCount,
  getChordBeatSlots,
  type ChordInputMode,
  type SongBarIdentity
} from './songEditing';

export interface PreviewEditAnchorRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export const PREVIEW_NOTATION_MODES = ['chords', 'rhythm', 'jianpu'] as const;

export type PreviewNotationMode = typeof PREVIEW_NOTATION_MODES[number];

export interface PreviewChordCursor {
  kind: 'chord';
  /** Local audition selection within an ordered line or a subdivided beat. */
  orderedIndex?: number;
  auditionOffset?: number;
  /** Explicit beat-strip selection edits a single chord, independent of a typed run. */
  editOffset?: 0 | 0.25 | 0.5 | 0.75;
  slotIndex: number;
  rawChordIndex: number | null;
}

export interface PreviewRhythmCursor {
  kind: 'rhythm';
  voiceId?: string;
  cursorUnit: number;
}

export interface PreviewJianpuCursor {
  kind: 'jianpu';
  voiceId?: string;
  beatIndex: number;
  unitIndex: number;
  noteIndex?: number | null;
  /** Pending input length in sixteenth-note units; preview UI only. */
  inputUnits?: number;
}

export type PreviewNotationCursor = PreviewChordCursor | PreviewRhythmCursor | PreviewJianpuCursor;

export interface PreviewCursorByMode {
  chords: PreviewChordCursor;
  rhythm: PreviewRhythmCursor;
  jianpu: PreviewJianpuCursor;
}

export type PreviewNotationCursorForMode<Mode extends PreviewNotationMode> = Extract<
  PreviewNotationCursor,
  { kind: Mode extends 'chords' ? 'chord' : Mode }
>;

export type PreviewBarEditField = PreviewNotationMode | 'symbols' | 'text';
export type PreviewEditField = PreviewBarEditField | 'sectionName';

interface PreviewEditTargetBase {
  previewIdentity: string;
  sectionId: string;
  /** UI occurrence only; repeated setlist sections still edit the same source score. */
  sectionOccurrence?: number;
  anchorKey: string;
  anchorRect: PreviewEditAnchorRect;
}

export interface PreviewBarEditTarget extends PreviewEditTargetBase {
  kind: 'bar';
  barId: string;
  field: PreviewBarEditField;
  slotIndex: number;
  rawChordIndex: number | null;
  /**
   * Semantic notation position. `slotIndex` and `rawChordIndex` remain above
   * while callers migrate from chord-only preview targets.
   */
  cursor?: PreviewNotationCursor;
}

export interface PreviewSectionEditTarget extends PreviewEditTargetBase {
  kind: 'section';
  field: 'sectionName';
  // Kept as context for focus restoration after a split. Section targets do
  // not use beat-slot semantics.
  barId: string;
  slotIndex: 0;
  rawChordIndex: null;
}

export type PreviewEditTarget = PreviewBarEditTarget | PreviewSectionEditTarget;

type PreviewHistoryEntry = Pick<PreviewEditSession, 'draftSong' | 'target' | 'notationMode' | 'cursorByMode'>;

export interface PreviewEditSession {
  previewIdentity: string;
  baseSong: Song;
  draftSong: Song;
  target: PreviewEditTarget;
  notationMode: PreviewNotationMode;
  cursorByMode: PreviewCursorByMode;
  chordInputMode: ChordInputMode;
  /** @deprecated Use `chordInputMode`. Kept in sync for staged migration. */
  inputMode: ChordInputMode;
  past: PreviewHistoryEntry[];
  future: PreviewHistoryEntry[];
  dirty: boolean;
  lastMergeKey: string | null;
  lastMutationAt: number;
  targetStatus: 'active' | 'deleted';
}

export const isPreviewNotationMode = (value: string): value is PreviewNotationMode => (
  PREVIEW_NOTATION_MODES.some((mode) => mode === value)
);

export const getNextPreviewNotationMode = (mode: PreviewNotationMode): PreviewNotationMode => {
  const currentIndex = PREVIEW_NOTATION_MODES.indexOf(mode);
  return PREVIEW_NOTATION_MODES[(currentIndex + 1) % PREVIEW_NOTATION_MODES.length];
};

export const getPreviewNotationModeForCursor = (
  cursor: PreviewNotationCursor
): PreviewNotationMode => (cursor.kind === 'chord' ? 'chords' : cursor.kind);

export const getDefaultPreviewNotationCursor = <Mode extends PreviewNotationMode>(
  mode: Mode
): PreviewNotationCursorForMode<Mode> => {
  const cursor = mode === 'chords'
    ? { kind: 'chord' as const, slotIndex: 0, rawChordIndex: null }
    : mode === 'rhythm'
      ? { kind: 'rhythm' as const, cursorUnit: 0 }
      : { kind: 'jianpu' as const, beatIndex: 0, unitIndex: 0, noteIndex: null };
  return cursor as PreviewNotationCursorForMode<Mode>;
};

export const getDefaultPreviewCursorByMode = (): PreviewCursorByMode => ({
  chords: getDefaultPreviewNotationCursor('chords'),
  rhythm: getDefaultPreviewNotationCursor('rhythm'),
  jianpu: getDefaultPreviewNotationCursor('jianpu')
});

const setCursorForMode = (
  cursorByMode: PreviewCursorByMode,
  cursor: PreviewNotationCursor
): PreviewCursorByMode => {
  switch (cursor.kind) {
    case 'chord':
      return { ...cursorByMode, chords: cursor };
    case 'rhythm':
      return { ...cursorByMode, rhythm: cursor };
    case 'jianpu':
      return { ...cursorByMode, jianpu: cursor };
  }
};

/**
 * Rebuild every mode cursor when the active bar identity changes. This keeps a
 * cursor remembered in (for example) a 6/8 bar from becoming invalid after
 * navigation into a 3/4 bar, while preserving the exact cursor supplied for
 * the mode that initiated the navigation.
 */
export const getPreviewCursorByModeForBar = (
  song: Song,
  target: SongBarIdentity,
  activeCursor?: PreviewNotationCursor
): PreviewCursorByMode => {
  const located = findSongBar(song, target);
  const beatCount = located ? getBeatCount(song, located.bar) : 4;
  const cursors: PreviewCursorByMode = {
    chords: {
      kind: 'chord',
      slotIndex: 0,
      rawChordIndex: located
        ? getChordBeatSlots(located.bar, beatCount)[0]?.rawChordIndex ?? null
        : null
    },
    rhythm: { kind: 'rhythm', ...getDefaultRhythmCursor(song, target) },
    jianpu: { kind: 'jianpu', ...getDefaultJianpuCursor(song, target) }
  };
  return activeCursor ? setCursorForMode(cursors, activeCursor) : cursors;
};

const getTargetNotationCursor = (target: PreviewEditTarget): PreviewNotationCursor | null => {
  if (target.kind !== 'bar') return null;
  if (target.cursor) return target.cursor;
  if (target.field === 'chords') {
    return {
      kind: 'chord',
      slotIndex: target.slotIndex,
      rawChordIndex: target.rawChordIndex
    };
  }
  if (target.field === 'rhythm') return getDefaultPreviewNotationCursor('rhythm');
  if (target.field === 'jianpu') return getDefaultPreviewNotationCursor('jianpu');
  return null;
};

export const getPreviewNotationModeForTarget = (
  target: PreviewEditTarget,
  fallback: PreviewNotationMode = 'chords'
): PreviewNotationMode => {
  const cursor = getTargetNotationCursor(target);
  if (cursor) return getPreviewNotationModeForCursor(cursor);
  if (target.kind !== 'bar') return fallback;
  if (isPreviewNotationMode(target.field)) return target.field;
  // Symbols and text are legacy chord-keyboard tools, not notation modes.
  return 'chords';
};

const songHasTarget = (song: Song, target: PreviewEditTarget) => (
  target.sectionId === PICKUP_EDITOR_SECTION_ID ? Boolean(song.pickup) : song.sections.some((section) => (
    section.id === target.sectionId
    && (target.kind === 'section' || section.bars.some((bar) => bar.id === target.barId))
  ))
);

export const createPreviewEditSession = ({
  song,
  target,
  inputMode,
  chordInputMode,
  notationMode,
  cursorByMode
}: {
  song: Song;
  target: PreviewEditTarget;
  /** @deprecated Prefer `chordInputMode`. */
  inputMode?: ChordInputMode;
  chordInputMode?: ChordInputMode;
  notationMode?: PreviewNotationMode;
  cursorByMode?: Partial<PreviewCursorByMode>;
}): PreviewEditSession => {
  const resolvedChordInputMode = chordInputMode ?? inputMode ?? 'letters';
  const targetCursor = getTargetNotationCursor(target);
  const initialCursorByMode: PreviewCursorByMode = {
    ...getDefaultPreviewCursorByMode(),
    ...cursorByMode
  };
  const resolvedCursorByMode = targetCursor
    ? setCursorForMode(initialCursorByMode, targetCursor)
    : initialCursorByMode;
  return {
    previewIdentity: target.previewIdentity,
    baseSong: song,
    draftSong: song,
    target,
    notationMode: notationMode ?? getPreviewNotationModeForTarget(target),
    cursorByMode: resolvedCursorByMode,
    chordInputMode: resolvedChordInputMode,
    inputMode: resolvedChordInputMode,
    past: [],
    future: [],
    dirty: false,
    lastMergeKey: null,
    lastMutationAt: 0,
    targetStatus: 'active'
  };
};

export const retargetPreviewEditSession = (
  session: PreviewEditSession,
  target: PreviewEditTarget
): PreviewEditSession => {
  const cursor = getTargetNotationCursor(target);
  return {
    ...session,
    target,
    notationMode: getPreviewNotationModeForTarget(target, session.notationMode),
    cursorByMode: cursor ? setCursorForMode(session.cursorByMode, cursor) : session.cursorByMode,
    lastMergeKey: null,
    lastMutationAt: 0,
    targetStatus: 'active'
  };
};

export const markPreviewTargetDeleted = (
  session: PreviewEditSession
): PreviewEditSession => ({
  ...session,
  targetStatus: 'deleted',
  lastMergeKey: null,
  lastMutationAt: 0
});

export const setPreviewEditChordInputMode = (
  session: PreviewEditSession,
  chordInputMode: ChordInputMode
): PreviewEditSession => ({
  ...session,
  chordInputMode,
  inputMode: chordInputMode
});

export const setPreviewEditChordDisplayMode = (
  session: PreviewEditSession,
  showNashvilleNumbers: boolean
): PreviewEditSession => {
  const chordInputMode: ChordInputMode = showNashvilleNumbers ? 'nashville' : 'letters';
  const syncSongDisplayMode = (song: Song): Song => (
    Boolean(song.showNashvilleNumbers) === showNashvilleNumbers
      ? song
      : { ...song, showNashvilleNumbers }
  );
  const nextSession = setPreviewEditChordInputMode(session, chordInputMode);
  return {
    ...nextSession,
    baseSong: syncSongDisplayMode(nextSession.baseSong),
    draftSong: syncSongDisplayMode(nextSession.draftSong),
    past: nextSession.past.map(entry => ({ ...entry, draftSong: syncSongDisplayMode(entry.draftSong) })),
    future: nextSession.future.map(entry => ({ ...entry, draftSong: syncSongDisplayMode(entry.draftSong) }))
  };
};

/** @deprecated Use `setPreviewEditChordInputMode`. */
export const setPreviewEditInputMode = setPreviewEditChordInputMode;

export const setPreviewNotationCursor = (
  session: PreviewEditSession,
  cursor: PreviewNotationCursor
): PreviewEditSession => ({
  ...session,
  notationMode: getPreviewNotationModeForCursor(cursor),
  cursorByMode: setCursorForMode(session.cursorByMode, cursor)
});

export const setPreviewNotationMode = <Mode extends PreviewNotationMode>(
  session: PreviewEditSession,
  notationMode: Mode,
  cursor?: PreviewNotationCursorForMode<Mode>
): PreviewEditSession => ({
  ...session,
  notationMode,
  cursorByMode: cursor
    ? setCursorForMode(session.cursorByMode, cursor)
    : session.cursorByMode
});

export const cyclePreviewNotationMode = (
  session: PreviewEditSession
): PreviewEditSession => setPreviewNotationMode(
  session,
  getNextPreviewNotationMode(session.notationMode)
);

const historyEntry = ({ draftSong, target, notationMode, cursorByMode }: PreviewEditSession): PreviewHistoryEntry => (
  { draftSong, target, notationMode, cursorByMode }
);

export const applyPreviewDraft = (
  session: PreviewEditSession,
  draftSong: Song,
  options: { mergeKey?: string; now?: number } = {}
): PreviewEditSession => {
  if (draftSong === session.draftSong) return session;
  const now = options.now ?? Date.now();
  const mergeKey = options.mergeKey ?? null;
  const canMerge = Boolean(
    mergeKey
    && session.lastMergeKey === mergeKey
    && now - session.lastMutationAt <= 500
  );
  return {
    ...session,
    draftSong,
    past: canMerge ? session.past : [...session.past, historyEntry(session)],
    future: [],
    dirty: !sameScoreContent(draftSong, session.baseSong),
    lastMergeKey: mergeKey,
    lastMutationAt: now
  };
};

export function applyWorkspaceTempoToPreview(session: PreviewEditSession, tempo: number): PreviewEditSession {
  const updateTempo = (song: Song) => song.tempo === tempo ? song : { ...song, tempo };
  const baseSong = updateTempo(session.baseSong);
  const draftSong = updateTempo(session.draftSong);
  return {
    ...session,
    baseSong,
    draftSong,
    past: session.past.map(entry => ({ ...entry, draftSong: updateTempo(entry.draftSong) })),
    future: session.future.map(entry => ({ ...entry, draftSong: updateTempo(entry.draftSong) })),
    dirty: !sameScoreContent(draftSong, baseSong),
  };
}

export const undoPreviewDraft = (session: PreviewEditSession): PreviewEditSession => {
  const previous = session.past.at(-1);
  if (!previous) return session;
  return {
    ...session,
    ...previous,
    past: session.past.slice(0, -1),
    future: [historyEntry(session), ...session.future],
    dirty: !sameScoreContent(previous.draftSong, session.baseSong),
    lastMergeKey: null,
    lastMutationAt: 0,
    targetStatus: songHasTarget(previous.draftSong, previous.target) ? 'active' : 'deleted'
  };
};

export const redoPreviewDraft = (session: PreviewEditSession): PreviewEditSession => {
  const next = session.future[0];
  if (!next) return session;
  return {
    ...session,
    ...next,
    past: [...session.past, historyEntry(session)],
    future: session.future.slice(1),
    dirty: !sameScoreContent(next.draftSong, session.baseSong),
    lastMergeKey: null,
    lastMutationAt: 0,
    targetStatus: songHasTarget(next.draftSong, next.target) ? 'active' : 'deleted'
  };
};
