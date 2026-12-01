import { projectJianpuVoiceRun } from './jianpuVoiceCommand';
import { PICKUP_EDITOR_SECTION_ID } from '../utils/pickupUtils';
/**
 * Pure immutable jianpu commands shared by editor surfaces.
 *
 * Long-lived cursors are semantic (beat/unit/note ordinal). Character offsets
 * are deliberately kept private because canonical spacing and fixed-do display
 * conversion can change them without changing the musical target.
 */
import type { Bar, Key, Song } from '../types';
import {
  type JianpuAccidental,
  MAX_RELATIVE_OCTAVE_SHIFT,
  type JianpuDuration,
  type JianpuGraceNote,
  type JianpuInputMode,
  type JianpuNoteRange,
  type JianpuOctave,
  applyJianpuAutoDurationShorthand,
  absoluteJianpuPartsToRelative,
  buildJianpuNoteFromMode,
  buildJianpuPlaceholder,
  buildJianpuPlaceholderFromUnits,
  clampRelativeOctave,
  convertAbsoluteJianpuToRelativeNotation,
  convertRelativeJianpuToAbsoluteNotation,
  findJianpuNoteRanges,
  findJianpuPlaceholderRanges,
  getJianpuDurationUnits,
  getJianpuPhraseSegments,
  getCanonicalJianpuBeatTokens,
  getCanonicalJianpuNotation,
  rebuildJianpuNote,
  replaceJianpuRange,
  serializeJianpuBeatTokens
} from '../utils/jianpuUtils';
import { parseTimeSignature } from '../utils/rhythmUtils';
import {
  getPlayKey,
  getTransposeOffset,
  transposeKeyWithPreference
} from '../utils/musicUtils';
import {
  deleteBar,
  findSongBar,
  getEffectiveTimeSignatureForBar,
  getEffectiveTimeSignatureForTarget,
  getSongDisplayKeyStates,
  getSongTimeSignatureStates,
  type SongBarIdentity
} from './songEditing';

export const JIANPU_BAR_FULL = '本小節已填滿。請按 Enter 或「下一音」前往下一小節，或點選音符修改。';

export type JianpuPitch = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7';

export interface JianpuCursor {
  /** Zero-based grouped beat index (6/8 therefore has two beats). */
  beatIndex: number;
  /** Sixteenth-note unit within the grouped beat. */
  unitIndex: number;
  /** Ordinal among notes stored in the beat; null means an insertion point. */
  noteIndex: number | null;
}

export type JianpuAction =
  | { type: 'insert-pitch'; pitch: JianpuPitch }
  | { type: 'set-grace'; grace: JianpuGraceNote | null }
  | { type: 'set-graces'; graces: JianpuGraceNote[] }
  | { type: 'insert-rest' }
  | { type: 'insert-hold' }
  | { type: 'set-duration'; duration: JianpuDuration }
  | { type: 'set-octave'; octave: JianpuOctave }
  | { type: 'step-octave'; delta: -1 | 1; targetPrevious?: boolean }
  | { type: 'set-accidental'; accidental: JianpuAccidental }
  | { type: 'toggle-dot' }
  | { type: 'toggle-triplet' }
  | { type: 'toggle-slur' }
  | { type: 'toggle-phrase'; start: JianpuLinkAnchor }
  | { type: 'delete'; direction?: 'backward' | 'forward' }
  | { type: 'move'; direction: -1 | 1 }
  | { type: 'clear-formatting' };

export interface JianpuCommandResult {
  enteredPitch?: { pitch: string; accidental: JianpuAccidental; octave: number };
  song: Song;
  target: SongBarIdentity;
  cursor: JianpuCursor;
  inputMode: JianpuInputMode;
  error: string | null;
}

export interface JianpuNoteLayout {
  noteIndex: number;
  unitStart: number;
  unitEnd: number;
  pitch: string;
  accidental: string;
  octave: JianpuOctave;
  duration: JianpuDuration;
  dotted: boolean;
  triplet: boolean;
  slurStart: boolean;
  slurEnd: boolean;
}

export interface JianpuPlaceholderLayout {
  unitStart: number;
  unitEnd: number;
  triplet: boolean;
}

export interface JianpuBeatLayout {
  beatIndex: number;
  beatUnits: number;
  carryInUnits: number;
  carryOutUnits: number;
  usedUnits: number;
  notes: JianpuNoteLayout[];
  placeholders: JianpuPlaceholderLayout[];
}

export interface JianpuBarLayout {
  timeSignature: string;
  beatUnits: number;
  tokens: string[];
  beats: JianpuBeatLayout[];
}

export interface JianpuInputAvailability {
  remainingUnits: number;
  canQuarter: boolean;
  canEighth: boolean;
  canSixteenth: boolean;
  canDot: boolean;
  canTriplet: boolean;
}

/**
 * Optional sounding-key overrides supplied by preview surfaces. Setlist
 * previews can reorder sections and apply a key/capo override without changing
 * the source-song JSON, so fixed-do conversion must use these effective keys.
 */
export interface JianpuPitchContext {
  playKeyBySectionId?: Readonly<Record<string, Key>>;
  playKeyByBarId?: Readonly<Record<string, Key>>;
  pickupPlayKey?: Key;
}

export const DEFAULT_JIANPU_INPUT_MODE: JianpuInputMode = {
  duration: 'quarter',
  octave: 0,
  dotted: false,
  triplet: false,
  accidental: ''
};

const EPSILON = 0.001;

type InternalNoteItem = {
  kind: 'note';
  tokenIndex: number;
  noteIndex: number;
  charStart: number;
  charEnd: number;
  unitStart: number;
  unitEnd: number;
  absoluteUnitStart: number;
  absoluteUnitEnd: number;
  units: number;
  note: JianpuNoteRange;
};

type InternalPlaceholderItem = {
  kind: 'placeholder';
  tokenIndex: number;
  charStart: number;
  charEnd: number;
  unitStart: number;
  unitEnd: number;
  absoluteUnitStart: number;
  absoluteUnitEnd: number;
  units: number;
  duration: JianpuDuration;
  dotted: boolean;
  triplet: boolean;
};

type InternalItem = InternalNoteItem | InternalPlaceholderItem;

interface InternalBeatLayout extends JianpuBeatLayout {
  token: string;
  items: InternalItem[];
  occupiedEndUnits: number;
}

interface JianpuBarContext {
  isPickup: boolean;
  sectionIndex: number;
  barIndex: number;
  bar: Bar;
  timeSignature: string;
  beatUnits: number;
  tokens: string[];
  beats: InternalBeatLayout[];
}

interface StringUpdate {
  tokenIndex: number;
  start: number;
  end: number;
  replacement: string;
}

const normalizeAccidental = (value: string | undefined): JianpuAccidental => (
  value?.includes('#') ? '#' : value?.includes('b') ? 'b' : ''
);

const getNoteUnits = (note: Pick<JianpuNoteRange, 'duration' | 'dotted' | 'triplet'>): number => (
  getJianpuDurationUnits(note.duration, note.dotted, note.triplet)
);

const normalizeInputMode = (mode: JianpuInputMode): JianpuInputMode => {
  const triplet = Boolean(mode.triplet);
  return {
    ...mode,
    octave: Number.isFinite(mode.octave) ? Math.trunc(mode.octave) : 0,
    dotted: triplet || mode.duration === 'sixteenth' ? false : mode.dotted,
    triplet,
    accidental: normalizeAccidental(mode.accidental)
  };
};

export const fitJianpuInputModeToUnits = (
  mode: JianpuInputMode,
  availableUnits: number
): JianpuInputMode => {
  const normalized = normalizeInputMode(mode);
  if (availableUnits <= EPSILON) return normalized;
  if (getJianpuDurationUnits(normalized.duration, normalized.dotted, normalized.triplet) <= availableUnits + EPSILON) {
    return normalized;
  }
  if (
    normalized.dotted &&
    getJianpuDurationUnits(normalized.duration, false, normalized.triplet) <= availableUnits + EPSILON
  ) {
    return { ...normalized, dotted: false };
  }
  const duration = (['quarter', 'eighth', 'sixteenth'] as JianpuDuration[])
    .find((candidate) => getJianpuDurationUnits(candidate, false, normalized.triplet) <= availableUnits + EPSILON);
  return duration ? { ...normalized, duration, dotted: false, triplet: normalized.triplet } : normalized;
};

/** The editor and audition use the same implicit subdivisions, gaps and carried durations. */
export function layoutJianpuBeats(riff: string | undefined, timeSignature: string, isPickup = false) {
  const { beatUnits } = parseTimeSignature(timeSignature);
  const tokens = getCanonicalJianpuBeatTokens(riff, timeSignature);
  let carryUnits = 0;

  const beats: InternalBeatLayout[] = tokens.map((token, tokenIndex) => {
    const rawNotes = findJianpuNoteRanges(token);
    const rawPlaceholders = findJianpuPlaceholderRanges(token);
    const parsedNotes = isPickup ? rawNotes : applyJianpuAutoDurationShorthand(
      rawNotes,
      rawNotes.length + rawPlaceholders.length,
      rawPlaceholders.length > 0,
      beatUnits
    );
    const rawItems = [
      ...parsedNotes.map((note) => ({
        kind: 'note' as const,
        charStart: note.start,
        charEnd: note.end,
        units: getNoteUnits(note),
        note
      })),
	      ...rawPlaceholders.map((placeholder) => ({
	        kind: 'placeholder' as const,
	        charStart: placeholder.start,
	        charEnd: placeholder.end,
	        units: placeholder.units,
	        duration: placeholder.duration,
	        dotted: placeholder.dotted,
	        triplet: placeholder.triplet
	      }))
    ].sort((left, right) => left.charStart - right.charStart || left.charEnd - right.charEnd);

    const carryInUnits = carryUnits;
    let unitCursor = carryInUnits;
    let noteIndex = 0;
    const items: InternalItem[] = rawItems.map((item) => {
      const unitStart = unitCursor;
      const unitEnd = unitStart + item.units;
      unitCursor = unitEnd;
      const base = {
        tokenIndex,
        charStart: item.charStart,
        charEnd: item.charEnd,
        unitStart,
        unitEnd,
        absoluteUnitStart: tokenIndex * beatUnits + unitStart,
        absoluteUnitEnd: tokenIndex * beatUnits + unitEnd,
        units: item.units
      };
      if (item.kind === 'note') {
        return { ...base, kind: 'note', noteIndex: noteIndex++, note: item.note };
      }
      return {
        ...base,
        kind: 'placeholder',
        duration: item.duration,
        dotted: item.dotted,
        triplet: item.triplet
      };
    });
    const localNoteUnits = items
      .filter((item): item is InternalNoteItem => item.kind === 'note')
      .reduce((total, item) => total + item.units, 0);
    carryUnits = Math.max(0, unitCursor - beatUnits);

    const notes = items
      .filter((item): item is InternalNoteItem => item.kind === 'note')
      .map((item): JianpuNoteLayout => ({
        noteIndex: item.noteIndex,
        unitStart: item.unitStart,
        unitEnd: item.unitEnd,
        pitch: item.note.pitch,
        accidental: item.note.accidental,
        octave: item.note.octave,
	        duration: item.note.duration,
	        dotted: item.note.dotted,
	        triplet: item.note.triplet,
	        slurStart: item.note.slurStart,
	        slurEnd: item.note.slurEnd
      }));
    const placeholders = items
      .filter((item): item is InternalPlaceholderItem => item.kind === 'placeholder')
	      .map((item): JianpuPlaceholderLayout => ({
	        unitStart: item.unitStart,
	        unitEnd: item.unitEnd,
	        triplet: item.triplet
	      }));

    return {
      beatIndex: tokenIndex,
      beatUnits,
      token,
      items,
      carryInUnits,
      carryOutUnits: carryUnits,
      usedUnits: carryInUnits + localNoteUnits,
      occupiedEndUnits: unitCursor,
      notes,
      placeholders
    };
  });

  return { beatUnits, tokens, beats };
}

const buildContext = (song: Song, target: SongBarIdentity): JianpuBarContext | null => {
  const located = findSongBar(song, target);
  if (!located) return null;
  const timeSignature = getEffectiveTimeSignatureForTarget(song, target);
  const isPickup = target.sectionId === PICKUP_EDITOR_SECTION_ID;
  return {
    isPickup, sectionIndex: located.sectionIndex, barIndex: located.barIndex, bar: located.bar, timeSignature,
    ...layoutJianpuBeats(located.bar.riff, timeSignature, isPickup)
  };
};

export const getJianpuBarLayout = (
  song: Song,
  target: SongBarIdentity
): JianpuBarLayout | null => {
  const context = buildContext(song, target);
  if (!context) return null;
  return {
    timeSignature: context.timeSignature,
    beatUnits: context.beatUnits,
    tokens: [...context.tokens],
    beats: context.beats.map((beat) => ({
      beatIndex: beat.beatIndex,
      beatUnits: beat.beatUnits,
      carryInUnits: beat.carryInUnits,
      carryOutUnits: beat.carryOutUnits,
      usedUnits: beat.usedUnits,
      notes: beat.notes.map((note) => ({ ...note })),
      placeholders: beat.placeholders.map((placeholder) => ({ ...placeholder }))
    }))
  };
};

const clampCursor = (context: JianpuBarContext, cursor: JianpuCursor): JianpuCursor => {
  const beatIndex = Math.max(0, Math.min(context.beats.length - 1, Math.trunc(cursor.beatIndex)));
  const beat = context.beats[beatIndex];
  const selectedNote = cursor.noteIndex === null
    ? null
    : beat.items.find((item): item is InternalNoteItem => (
      item.kind === 'note' && item.noteIndex === cursor.noteIndex
    )) ?? null;
  if (selectedNote) {
    return {
      beatIndex,
      unitIndex: selectedNote.unitStart,
      noteIndex: selectedNote.noteIndex
    };
  }
  const end = beatIndex === context.beats.length - 1 ? context.beatUnits : context.beatUnits - EPSILON;
  return { beatIndex, unitIndex: Math.max(0, Math.min(end, Number.isFinite(cursor.unitIndex) ? cursor.unitIndex : 0)), noteIndex: null };
};

const cursorForNote = (item: InternalNoteItem): JianpuCursor => ({
  beatIndex: item.tokenIndex,
  unitIndex: item.unitStart,
  noteIndex: item.noteIndex
});

const cursorForAbsoluteUnit = (context: JianpuBarContext, absoluteUnit: number): JianpuCursor => {
  const totalUnits = context.beats.length * context.beatUnits;
  if (absoluteUnit >= totalUnits - EPSILON) {
    return { beatIndex: context.beats.length - 1, unitIndex: context.beatUnits, noteIndex: null };
  }
  const safeAbsoluteUnit = Math.max(0, Math.min(totalUnits - EPSILON, Number.isFinite(absoluteUnit) ? absoluteUnit : 0));
  return {
    beatIndex: Math.floor(safeAbsoluteUnit / context.beatUnits),
    unitIndex: safeAbsoluteUnit % context.beatUnits,
    noteIndex: null
  };
};

const selectedNoteAtCursor = (
  context: JianpuBarContext,
  cursor: JianpuCursor
): InternalNoteItem | null => {
  if (cursor.noteIndex === null) return null;
  return context.beats[cursor.beatIndex]?.items.find((item): item is InternalNoteItem => (
    item.kind === 'note' && item.noteIndex === cursor.noteIndex
  )) ?? null;
};

const noteEndingAtCursor = (
  context: JianpuBarContext,
  cursor: JianpuCursor
): InternalNoteItem | null => {
  const safeCursor = clampCursor(context, { ...cursor, noteIndex: null });
  const absoluteUnit = safeCursor.beatIndex * context.beatUnits + safeCursor.unitIndex;
  if (absoluteUnit <= EPSILON) return null;
  return context.beats
    .flatMap((beat) => beat.items.filter((item): item is InternalNoteItem => item.kind === 'note'))
    .reverse()
    .find((item) => Math.abs(item.absoluteUnitEnd - absoluteUnit) <= EPSILON) ?? null;
};

export const getJianpuCursorForNote = (
  song: Song,
  target: SongBarIdentity,
  beatIndex: number,
  noteIndex: number
): JianpuCursor | null => {
  const context = buildContext(song, target);
  if (!context) return null;
  const item = context.beats[beatIndex]?.items.find((candidate): candidate is InternalNoteItem => (
    candidate.kind === 'note' && candidate.noteIndex === noteIndex
  ));
  return item ? cursorForNote(item) : null;
};

const firstInsertionCursorInBeat = (beat: InternalBeatLayout): JianpuCursor | null => {
  const placeholder = beat.items.find((item): item is InternalPlaceholderItem => item.kind === 'placeholder');
  if (placeholder && placeholder.unitStart < beat.beatUnits - EPSILON) {
    return { beatIndex: beat.beatIndex, unitIndex: placeholder.unitStart, noteIndex: null };
  }
  if (beat.occupiedEndUnits < beat.beatUnits - EPSILON) {
    return {
      beatIndex: beat.beatIndex,
      unitIndex: Math.max(beat.carryInUnits, beat.occupiedEndUnits),
      noteIndex: null
    };
  }
  return null;
};

export const getDefaultJianpuCursor = (
  song: Song,
  target: SongBarIdentity
): JianpuCursor => {
  const context = buildContext(song, target);
  if (!context) return { beatIndex: 0, unitIndex: 0, noteIndex: null };
  for (const beat of context.beats) {
    const insertion = firstInsertionCursorInBeat(beat);
    if (insertion) return insertion;
  }
  return { beatIndex: context.beats.length - 1, unitIndex: context.beatUnits, noteIndex: null };
};

const getAvailableUnitsAtCursor = (context: JianpuBarContext, cursor: JianpuCursor): number => {
  const safeCursor = clampCursor(context, { ...cursor, noteIndex: null });
  const beat = context.beats[safeCursor.beatIndex];
  if (!beat || safeCursor.unitIndex < beat.carryInUnits - EPSILON) return 0;
  const absoluteStart = safeCursor.beatIndex * context.beatUnits + safeCursor.unitIndex;
  const itemAtCursor = beat.items.find((item) => (
    safeCursor.unitIndex >= item.unitStart && safeCursor.unitIndex < item.unitEnd
  ));
  if (itemAtCursor?.kind === 'note') return 0;
  return findContiguousPlaceholders(context, absoluteStart)
    .reduce((total, placeholder) => {
      const availableFrom = Math.max(absoluteStart, placeholder.absoluteUnitStart);
      return total + Math.max(0, placeholder.absoluteUnitEnd - availableFrom);
    }, 0);
};

export const getJianpuInputAvailability = (
  song: Song,
  target: SongBarIdentity,
  cursor: JianpuCursor,
  inputMode: JianpuInputMode = DEFAULT_JIANPU_INPUT_MODE
): JianpuInputAvailability => {
  const context = buildContext(song, target);
  if (!context) {
	    return { remainingUnits: 0, canQuarter: false, canEighth: false, canSixteenth: false, canDot: false, canTriplet: false };
  }
  const selected = selectedNoteAtCursor(context, clampCursor(context, cursor));
  const remainingUnits = selected
    ? selected.units + findContiguousPlaceholders(context, selected.absoluteUnitEnd)
      .reduce((total, placeholder) => total + placeholder.units, 0)
    : getAvailableUnitsAtCursor(context, cursor);
  const mode = normalizeInputMode(inputMode);
  return {
    remainingUnits,
	    canQuarter: remainingUnits + EPSILON >= getJianpuDurationUnits('quarter', mode.dotted, mode.triplet),
	    canEighth: remainingUnits + EPSILON >= getJianpuDurationUnits('eighth', mode.dotted, mode.triplet),
	    canSixteenth: remainingUnits + EPSILON >= getJianpuDurationUnits('sixteenth', false, mode.triplet),
	    canDot: !mode.triplet &&
	      mode.duration !== 'sixteenth' &&
	      remainingUnits + EPSILON >= getJianpuDurationUnits(mode.duration, true),
	    canTriplet:
	      remainingUnits + EPSILON >= getJianpuDurationUnits(mode.duration, false, true)
	  };
};

export const getJianpuSectionPlayKey = (
  song: Song,
  sectionId: string,
  pitchContext?: JianpuPitchContext
): Key => {
  const overriddenKey = pitchContext?.playKeyBySectionId?.[sectionId];
  if (overriddenKey) return overriddenKey;
  const sectionIndex = song.sections.findIndex((section) => section.id === sectionId);
  const currentKey = getSongDisplayKeyStates(song).sectionActiveKeys[sectionIndex] ?? song.currentKey;
  return getPlayKey(currentKey, song.capo || 0);
};

const getJianpuTargetPlayKey = (
  song: Song,
  target: SongBarIdentity,
  pitchContext?: JianpuPitchContext
): Key => {
  const overriddenBarKey = pitchContext?.playKeyByBarId?.[target.barId];
  if (overriddenBarKey) return overriddenBarKey;
  const overriddenSectionKey = pitchContext?.playKeyBySectionId?.[target.sectionId];
  if (overriddenSectionKey) return overriddenSectionKey;
  const located = findSongBar(song, target);
  if (located) {
    return getJianpuBarPlayKey(song, located.sectionIndex, located.barIndex);
  }
  return getJianpuSectionPlayKey(song, target.sectionId, pitchContext);
};

const getJianpuSectionPlayKeys = (song: Song): Key[] => (
  getSongDisplayKeyStates(song).sectionActiveKeys.map((key) => getPlayKey(key, song.capo || 0))
);

const getJianpuBarPlayKey = (song: Song, sectionIndex: number, barIndex: number): Key => {
  const keyStates = getSongDisplayKeyStates(song);
  const currentKey = keyStates.barActiveKeys[sectionIndex]?.[barIndex]
    ?? keyStates.sectionActiveKeys[sectionIndex]
    ?? song.currentKey;
  return getPlayKey(currentKey, song.capo || 0);
};

export const getJianpuPickupPlayKey = (song: Song): Key => {
  const shift = getTransposeOffset(song.originalKey, song.currentKey);
  return getPlayKey(
    transposeKeyWithPreference(song.originalKey, shift, song.currentKey),
    song.capo || 0
  );
};

export const buildJianpuPitchContext = (song: Song): JianpuPitchContext => {
  const keyStates = getSongDisplayKeyStates(song);
  const capo = song.capo || 0;
  return {
    playKeyBySectionId: Object.fromEntries(
      song.sections.flatMap((section, sectionIndex) => section.id
        ? [[section.id, getPlayKey(keyStates.sectionActiveKeys[sectionIndex], capo)]]
        : [])
    ),
    playKeyByBarId: Object.fromEntries(
      song.sections.flatMap((section, sectionIndex) => section.bars.flatMap((bar, barIndex) => bar.id
        ? [[bar.id, getPlayKey(keyStates.barActiveKeys[sectionIndex][barIndex], capo)]]
        : []))
    ),
    pickupPlayKey: getJianpuPickupPlayKey(song)
  };
};

/**
 * Changes the interpretation mode while keeping the visible numbers unchanged.
 * Jianpu remains stored as movable-do notation.
 */
export const reinterpretSongJianpuInput = (
  song: Song,
  toAbsolute: boolean,
  pitchContext?: JianpuPitchContext
): Song => {
  if (Boolean(song.jianpuInputAbsolute) === toAbsolute) {
    return song.jianpuInputAbsolute === toAbsolute ? song : { ...song, jianpuInputAbsolute: toAbsolute };
  }
  const rewrite = (riff: string | undefined, key: Key): string | undefined => {
    if (!riff?.trim()) return riff;
    return toAbsolute
      ? convertAbsoluteJianpuToRelativeNotation(riff, key)
      : convertRelativeJianpuToAbsoluteNotation(riff, key);
  };
  const sectionPlayKeys = getJianpuSectionPlayKeys(song);
  return {
    ...song,
    jianpuInputAbsolute: toAbsolute,
    pickup: song.pickup
      ? { ...song.pickup, riff: rewrite(song.pickup.riff, pitchContext?.pickupPlayKey ?? getJianpuPickupPlayKey(song)) }
      : song.pickup,
    sections: song.sections.map((section, sectionIndex) => {
      return {
        ...section,
        bars: section.bars.map((bar, barIndex) => {
          const key = pitchContext?.playKeyByBarId?.[bar.id ?? '']
            ?? pitchContext?.playKeyBySectionId?.[section.id ?? '']
            ?? getJianpuBarPlayKey(song, sectionIndex, barIndex)
            ?? sectionPlayKeys[sectionIndex];
          return bar.riff?.trim() ? { ...bar, riff: rewrite(bar.riff, key) } : bar;
        })
      };
    })
  };
};

const displayNoteForInputMode = (
  song: Song,
  target: SongBarIdentity,
  note: JianpuNoteRange,
  pitchContext?: JianpuPitchContext
): JianpuNoteRange => {
  if (!song.jianpuInputAbsolute) return note;
  const absolute = convertRelativeJianpuToAbsoluteNotation(
    note.text,
    getJianpuTargetPlayKey(song, target, pitchContext)
  );
  return findJianpuNoteRanges(absolute || note.text)[0] ?? note;
};

const resolveInputParts = (
  song: Song,
  target: SongBarIdentity,
  pitch: string,
  accidental: JianpuAccidental,
  octave: JianpuOctave,
  pitchContext?: JianpuPitchContext
): { pitch: string; accidental: JianpuAccidental; octave: JianpuOctave } => (
  song.jianpuInputAbsolute
    ? absoluteJianpuPartsToRelative(
      pitch,
      accidental,
      octave,
      getJianpuTargetPlayKey(song, target, pitchContext)
    )
    : { pitch, accidental, octave: clampRelativeOctave(octave) }
);

const applyStringUpdates = (tokens: string[], updates: StringUpdate[]): string[] => {
  const nextTokens = [...tokens];
  const grouped = new Map<number, StringUpdate[]>();
  updates.forEach((update) => {
    const existing = grouped.get(update.tokenIndex) ?? [];
    existing.push(update);
    grouped.set(update.tokenIndex, existing);
  });
  grouped.forEach((tokenUpdates, tokenIndex) => {
    let token = nextTokens[tokenIndex] || '';
    tokenUpdates
      .sort((left, right) => right.start - left.start || right.end - left.end)
      .forEach((update) => {
        token = replaceJianpuRange(token, update.start, update.end, update.replacement);
      });
    nextTokens[tokenIndex] = token;
  });
  return nextTokens;
};

const sanitizeSectionSlurs = (song: Song, sectionIndex: number): Song => {
  const section = song.sections[sectionIndex];
  if (!section) return song;
  // Scores without a slur or phrase have no pairs to repair.
  if (!section.bars.some(bar => /[()\[\]]/.test(bar.riff ?? ''))) return song;
  const meters = getSongTimeSignatureStates(song).barActiveTimeSignatures[sectionIndex];
  const refs = section.bars.flatMap((bar, barIndex) => {
    const timeSignature = meters[barIndex];
    const riff = getCanonicalJianpuNotation(bar.riff, timeSignature, true);
    return findJianpuNoteRanges(riff).map((note) => ({ barIndex, riff, note }));
  });
  const updates = new Map<number, Array<{ start: number; end: number; replacement: string }>>();
  const phraseCounts = new Map<JianpuNoteRange, { starts: number; ends: number }>();
  const tiedNotes = refs.map(ref => ({
    note: ref.note,
    phraseStartCount: ref.note.slurStart ? 1 : 0,
    phraseEndCount: ref.note.slurEnd ? 1 : 0
  }));
  const tieCounts = new Map<JianpuNoteRange, { starts: boolean; ends: boolean }>();
  refs.forEach(ref => tieCounts.set(ref.note, { starts: false, ends: false }));
  getJianpuPhraseSegments(tiedNotes).forEach(segment => {
    if (!segment.start || !segment.end || segment.start.note.pitch === '0' || segment.end.note.pitch === '0') return;
    tieCounts.get(segment.start.note)!.starts = true;
    tieCounts.get(segment.end.note)!.ends = true;
  });
  refs.forEach(ref => phraseCounts.set(ref.note, { starts: 0, ends: 0 }));
  getJianpuPhraseSegments(refs.map(ref => ref.note)).forEach(segment => {
    if (!segment.start || !segment.end || !/^[1-7]$/.test(segment.start.pitch) || !/^[1-7]$/.test(segment.end.pitch)) return;
    phraseCounts.get(segment.start)!.starts++;
    phraseCounts.get(segment.end)!.ends++;
  });
  refs.forEach((ref) => {
    const { starts: slurStart, ends: slurEnd } = tieCounts.get(ref.note)!;
    const phrase = phraseCounts.get(ref.note)!;
    if (slurStart === ref.note.slurStart && slurEnd === ref.note.slurEnd &&
      phrase.starts === (ref.note.phraseStartCount ?? 0) && phrase.ends === (ref.note.phraseEndCount ?? 0)) return;
    const list = updates.get(ref.barIndex) ?? [];
    list.push({
      start: ref.note.start,
      end: ref.note.end,
      replacement: rebuildJianpuNote(ref.note, { slurStart, slurEnd, phraseStartCount: phrase.starts, phraseEndCount: phrase.ends })
    });
    updates.set(ref.barIndex, list);
  });
  if (updates.size === 0) return song;
  const bars = [...section.bars];
  updates.forEach((barUpdates, barIndex) => {
    const bar = bars[barIndex];
    let riff = getCanonicalJianpuNotation(bar.riff, meters[barIndex], true);
    barUpdates
      .sort((left, right) => right.start - left.start || right.end - left.end)
      .forEach((update) => {
        riff = replaceJianpuRange(riff, update.start, update.end, update.replacement);
      });
    bars[barIndex] = { ...bar, riff: riff || undefined };
  });
  const sections = [...song.sections];
  sections[sectionIndex] = { ...section, bars };
  return { ...song, sections };
};

const applyTokens = (
  song: Song,
  target: SongBarIdentity,
  context: JianpuBarContext,
  tokens: string[]
): Song => {
  const riff = serializeJianpuBeatTokens(tokens, true);
  const section = song.sections[context.sectionIndex];
  const bars = [...section.bars];
  bars[context.barIndex] = { ...bars[context.barIndex], riff: riff || undefined };
  const sections = [...song.sections];
  sections[context.sectionIndex] = { ...section, bars };
  const next = { ...song, sections };
  const originalRiff = section.bars[context.barIndex].riff ?? '';
  // Changing pitch or spacing leaves every pair intact. Check the edited bar
  // before walking a whole section containing imported phrases.
  const endpointSignature = (value: string) => !/[()[\]]/.test(value) ? '' : findJianpuNoteRanges(value)
    .filter(note => note.slurStart || note.slurEnd || note.phraseStartCount || note.phraseEndCount)
    .map(note => [note.pitch === '-' || note.pitch === '0' ? note.pitch : 'n',
      Number(note.slurStart), Number(note.slurEnd), note.phraseStartCount ?? 0, note.phraseEndCount ?? 0].join(':')).join('|');
  return endpointSignature(originalRiff) === endpointSignature(riff) ? next : sanitizeSectionSlurs(next, context.sectionIndex);
};

const baseResult = (
  song: Song,
  target: SongBarIdentity,
  cursor: JianpuCursor,
  inputMode: JianpuInputMode,
  error: string | null = null
): JianpuCommandResult => ({ song, target, cursor, inputMode, error });

const findContiguousPlaceholders = (
  context: JianpuBarContext,
  absoluteUnitStart: number
): InternalPlaceholderItem[] => {
  const placeholders = context.beats
    .flatMap((beat) => {
      const explicitPlaceholders = beat.items.filter((item): item is InternalPlaceholderItem => item.kind === 'placeholder');
      const implicitFreeUnits = beat.beatUnits - beat.occupiedEndUnits;
      if (implicitFreeUnits <= EPSILON) return explicitPlaceholders;
      const charIndex = beat.token.length;
      return [
        ...explicitPlaceholders,
        {
          kind: 'placeholder' as const,
          tokenIndex: beat.beatIndex,
          charStart: charIndex,
          charEnd: charIndex,
          unitStart: beat.occupiedEndUnits,
          unitEnd: beat.beatUnits,
          absoluteUnitStart: beat.beatIndex * context.beatUnits + beat.occupiedEndUnits,
	          absoluteUnitEnd: (beat.beatIndex + 1) * context.beatUnits,
	          units: implicitFreeUnits,
	          duration: 'sixteenth' as const,
	          dotted: false,
	          triplet: false
	        }
      ];
    })
    .sort((left, right) => left.absoluteUnitStart - right.absoluteUnitStart);
  const result: InternalPlaceholderItem[] = [];
  let expected = absoluteUnitStart;
  for (const placeholder of placeholders) {
    if (placeholder.absoluteUnitEnd <= absoluteUnitStart + EPSILON) continue;
    if (placeholder.absoluteUnitStart > expected + EPSILON) break;
    if (placeholder.absoluteUnitEnd <= expected + EPSILON) continue;
    result.push(placeholder);
    expected = placeholder.absoluteUnitEnd;
  }
  return result;
};

const resizeSelectedNote = (
  song: Song,
  target: SongBarIdentity,
  context: JianpuBarContext,
  selected: InternalNoteItem,
  replacement: string
): { song: Song; error: string | null } => {
  const replacementNote = findJianpuNoteRanges(replacement)[0];
  if (!replacementNote) return { song, error: '無法建立這個簡譜音符。' };
  const nextUnits = getNoteUnits(replacementNote);
  const delta = nextUnits - selected.units;
  const updates: StringUpdate[] = [{
    tokenIndex: selected.tokenIndex,
    start: selected.charStart,
    end: selected.charEnd,
	    replacement: delta < -EPSILON
	      ? `${replacement}${buildJianpuPlaceholderFromUnits(Math.abs(delta))}`
	      : replacement
  }];

  if (delta > EPSILON) {
    const placeholders = findContiguousPlaceholders(context, selected.absoluteUnitEnd);
    let remaining = delta;
    for (const placeholder of placeholders) {
      if (remaining <= EPSILON) break;
      const availableFrom = Math.max(selected.absoluteUnitEnd, placeholder.absoluteUnitStart);
      const prefixUnits = Math.max(0, availableFrom - placeholder.absoluteUnitStart);
      const available = placeholder.absoluteUnitEnd - availableFrom;
      const consumed = Math.min(remaining, available);
      const suffixUnits = Math.max(0, placeholder.units - prefixUnits - consumed);
	      updates.push({
	        tokenIndex: placeholder.tokenIndex,
	        start: placeholder.charStart,
	        end: placeholder.charEnd,
	        replacement: `${buildJianpuPlaceholderFromUnits(prefixUnits)}${buildJianpuPlaceholderFromUnits(suffixUnits)}`
	      });
      remaining -= consumed;
    }
    if (remaining > EPSILON) {
      return { song, error: '後方沒有足夠的空位可以延長這個音符。' };
    }
  }

  return {
    song: applyTokens(song, target, context, applyStringUpdates(context.tokens, updates)),
    error: null
  };
};

const cursorInputModeFromNote = (
  song: Song,
  target: SongBarIdentity,
  note: JianpuNoteRange,
  pitchContext?: JianpuPitchContext
): JianpuInputMode => {
  const display = displayNoteForInputMode(song, target, note, pitchContext);
	  return {
	    duration: display.duration,
	    octave: display.octave,
	    dotted: display.dotted,
	    triplet: display.triplet,
	    accidental: normalizeAccidental(display.accidental)
	  };
};

/** Return the visible input controls represented by a selected semantic note. */
export const getJianpuSelectedNoteAtCursor = (song: Song, target: SongBarIdentity, cursor: JianpuCursor, pitchContext?: JianpuPitchContext): JianpuNoteRange | null => {
  const context = buildContext(song, target);
  if (!context) return null;
  const selected = selectedNoteAtCursor(context, clampCursor(context, cursor));
  return selected ? displayNoteForInputMode(song, target, selected.note, pitchContext) : null;
};

export const getJianpuInputModeAtCursor = (
  song: Song,
  target: SongBarIdentity,
  cursor: JianpuCursor,
  pitchContext?: JianpuPitchContext
): JianpuInputMode | null => {
  const context = buildContext(song, target);
  if (!context) return null;
  const selected = selectedNoteAtCursor(context, clampCursor(context, cursor));
  return selected
    ? cursorInputModeFromNote(song, target, selected.note, pitchContext)
    : null;
};

const getNavigationCursors = (context: JianpuBarContext): JianpuCursor[] => {
  const cursors: JianpuCursor[] = [];
  const pushCursor = (cursor: JianpuCursor) => {
    if (!cursors.some((candidate) => cursorEquals(candidate, cursor))) {
      cursors.push(cursor);
    }
  };

  context.beats.forEach((beat) => {
    beat.items.forEach((item) => {
      if (item.kind === 'note') {
        pushCursor(cursorForNote(item));
        if (
          item.unitEnd < beat.beatUnits - EPSILON
          && findContiguousPlaceholders(context, item.absoluteUnitEnd).length > 0
        ) {
          pushCursor({ beatIndex: beat.beatIndex, unitIndex: item.unitEnd, noteIndex: null });
        }
      } else if (item.unitStart < beat.beatUnits - EPSILON) {
        pushCursor({ beatIndex: beat.beatIndex, unitIndex: item.unitStart, noteIndex: null });
      }
    });
    if (beat.occupiedEndUnits < beat.beatUnits - EPSILON) {
      pushCursor({
        beatIndex: beat.beatIndex,
        unitIndex: Math.max(beat.carryInUnits, beat.occupiedEndUnits),
        noteIndex: null
      });
    }
  });
  // A pickup has no following bar in the keyboard adapter. Keep a distinct
  // insertion position at its end instead of selecting the last written note.
  if (context.isPickup) {
    pushCursor({ beatIndex: context.beats.length - 1, unitIndex: context.beatUnits, noteIndex: null });
  }
  return cursors.sort((left, right) => (
    left.beatIndex - right.beatIndex ||
    left.unitIndex - right.unitIndex ||
    (left.noteIndex === null ? 1 : 0) - (right.noteIndex === null ? 1 : 0)
  ));
};

export const getJianpuNavigationEdgeCursor = (
  song: Song,
  target: SongBarIdentity,
  direction: -1 | 1
): JianpuCursor => {
  const context = buildContext(song, target);
  if (!context) return { beatIndex: 0, unitIndex: 0, noteIndex: null };
  const cursors = getNavigationCursors(context);
  return (direction > 0 ? cursors[0] : cursors.at(-1))
    ?? getDefaultJianpuCursor(song, target);
};

const cursorEquals = (left: JianpuCursor, right: JianpuCursor): boolean => (
  left.beatIndex === right.beatIndex &&
  left.unitIndex === right.unitIndex &&
  left.noteIndex === right.noteIndex
);

const moveCursor = (
  song: Song,
  target: SongBarIdentity,
  cursor: JianpuCursor,
  direction: -1 | 1,
  crossBar = true
): { target: SongBarIdentity; cursor: JianpuCursor } => {
  const context = buildContext(song, target);
  if (!context) return { target, cursor };
  const safeCursor = clampCursor(context, cursor);
  const localTargets = getNavigationCursors(context);
  const exactIndex = localTargets.findIndex((candidate) => cursorEquals(candidate, safeCursor));
  const candidate = exactIndex >= 0
    ? localTargets[exactIndex + direction]
    : direction > 0
      ? localTargets.find((item) => (
        item.beatIndex > safeCursor.beatIndex ||
        (item.beatIndex === safeCursor.beatIndex && item.unitIndex >= safeCursor.unitIndex)
      ))
      : [...localTargets].reverse().find((item) => (
        item.beatIndex < safeCursor.beatIndex ||
        (item.beatIndex === safeCursor.beatIndex && item.unitIndex <= safeCursor.unitIndex)
      ));
  if (candidate) return { target, cursor: candidate };
  if (!crossBar) return { target, cursor: safeCursor };

  const section = song.sections[context.sectionIndex];
  for (
    let barIndex = context.barIndex + direction;
    barIndex >= 0 && barIndex < section.bars.length;
    barIndex += direction
  ) {
    const barId = section.bars[barIndex].id;
    if (!barId) continue;
    const nextTarget = { sectionId: target.sectionId, barId };
    const nextContext = buildContext(song, nextTarget);
    if (!nextContext) continue;
    const targets = getNavigationCursors(nextContext);
    const nextCursor = direction > 0 ? targets[0] : targets.at(-1);
    if (nextCursor) return { target: nextTarget, cursor: nextCursor };
  }
  return { target, cursor: safeCursor };
};

const insertPitch = (
  song: Song,
  target: SongBarIdentity,
  cursor: JianpuCursor,
  inputMode: JianpuInputMode,
  pitch: JianpuPitch,
  pitchContext?: JianpuPitchContext
): JianpuCommandResult => {
  const context = buildContext(song, target);
  if (!context) return baseResult(song, target, cursor, inputMode, '找不到要編輯的小節。');
  const safeCursor = clampCursor(context, cursor);
  const selected = selectedNoteAtCursor(context, safeCursor);
  const normalizedMode = normalizeInputMode(inputMode);

  if (selected) {
    if (pitch === '0') {
      const unlinked = unlinkNote(song, context, selected);
      if (unlinked !== song) return insertPitch(unlinked, target, safeCursor, inputMode, pitch, pitchContext);
    }
    const display = displayNoteForInputMode(song, target, selected.note, pitchContext);
    const selectedMode = cursorInputModeFromNote(song, target, selected.note, pitchContext);
    const resolved = resolveInputParts(
      song,
      target,
      pitch,
      normalizeAccidental(display.accidental),
      display.octave,
      pitchContext
    );
    const replacement = rebuildJianpuNote(selected.note, {
      pitch: resolved.pitch,
      accidental: resolved.accidental,
      octave: resolved.octave,
      duration: selected.note.duration,
      dotted: selected.note.dotted
    });
    const resized = resizeSelectedNote(song, target, context, selected, replacement);
    const result = baseResult(resized.song, target, safeCursor, selectedMode, resized.error);
    return resized.error ? result : { ...result, enteredPitch: resolved };
  }

  const availableUnits = getAvailableUnitsAtCursor(context, safeCursor);
  if (availableUnits < (normalizedMode.triplet ? 2 / 3 : 1) - EPSILON) {
    const atEnd = safeCursor.beatIndex === context.beats.length - 1 && safeCursor.unitIndex >= context.beatUnits - EPSILON;
    const error = context.isPickup ? '弱起拍已填滿，請增加弱起長度，或選取音符後修改。' : JIANPU_BAR_FULL;
    return baseResult(song, target, safeCursor, normalizedMode, atEnd ? error : '這個位置沒有可用的簡譜空位。');
  }
  const fittedMode = fitJianpuInputModeToUnits(normalizedMode, availableUnits);
  const resolved = resolveInputParts(song, target, pitch, fittedMode.accidental, fittedMode.octave, pitchContext);
  const noteText = buildJianpuNoteFromMode(resolved.pitch, {
    ...fittedMode,
    accidental: resolved.accidental,
    octave: resolved.octave
  });
  const note = findJianpuNoteRanges(noteText)[0];
  if (!note) return baseResult(song, target, safeCursor, inputMode, '無法建立這個簡譜音符。');
  const requiredUnits = getNoteUnits(note);
  if (requiredUnits > availableUnits + EPSILON) {
    return baseResult(song, target, safeCursor, inputMode, '這個位置的剩餘時值不足。');
  }

  const absoluteStart = safeCursor.beatIndex * context.beatUnits + safeCursor.unitIndex;
  const placeholders = findContiguousPlaceholders(context, absoluteStart);
  let remaining = requiredUnits;
  const updates: StringUpdate[] = [];
  let inserted = false;
  for (const item of placeholders) {
    if (remaining <= EPSILON) break;
    const start = Math.max(absoluteStart, item.absoluteUnitStart);
    const prefixUnits = Math.max(0, start - item.absoluteUnitStart);
    const available = item.absoluteUnitEnd - start;
    const consumed = Math.min(remaining, available);
    const suffixUnits = Math.max(0, item.units - prefixUnits - consumed);
	    updates.push({
	      tokenIndex: item.tokenIndex,
	      start: item.charStart,
	      end: item.charEnd,
	      replacement: `${buildJianpuPlaceholderFromUnits(prefixUnits)}${inserted ? '' : noteText}${buildJianpuPlaceholderFromUnits(suffixUnits)}`
	    });
    inserted = true;
    remaining -= consumed;
  }
  if (remaining > EPSILON || !inserted) {
    return baseResult(song, target, safeCursor, inputMode, '這個空位不足以放入選擇的時值。');
  }
  const nextTokens = applyStringUpdates(context.tokens, updates);

  const nextSong = applyTokens(song, target, context, nextTokens);
  const nextContext = buildContext(nextSong, target);
  const insertedNote = nextContext?.beats[safeCursor.beatIndex]?.items.find((item): item is InternalNoteItem => (
    item.kind === 'note' && Math.abs(item.unitStart - safeCursor.unitIndex) < EPSILON
  ));
  const insertedCursor = insertedNote ? cursorForNote(insertedNote) : safeCursor;
  const advanced = absoluteStart + requiredUnits >= context.beats.length * context.beatUnits - EPSILON
    ? { target, cursor: cursorForAbsoluteUnit(context, absoluteStart + requiredUnits) }
    : moveCursor(nextSong, target, insertedCursor, 1, false);
  return { ...baseResult(nextSong, advanced.target, advanced.cursor, fittedMode), enteredPitch: resolved };
};

const updateSelectedPitchProperty = (
  song: Song,
  target: SongBarIdentity,
  cursor: JianpuCursor,
  inputMode: JianpuInputMode,
  property: 'accidental' | 'octave',
  value: JianpuAccidental | JianpuOctave,
  pitchContext?: JianpuPitchContext
): JianpuCommandResult => {
  const context = buildContext(song, target);
  if (!context) return baseResult(song, target, cursor, inputMode, '找不到要編輯的小節。');
  const safeCursor = clampCursor(context, cursor);
  const selected = selectedNoteAtCursor(context, safeCursor);
  const nextInput = normalizeInputMode({
    ...inputMode,
    [property]: property === 'octave' && !song.jianpuInputAbsolute
      ? clampRelativeOctave(value as number)
      : value
  });
  if (!selected || selected.note.pitch === '0' || selected.note.pitch === '-') {
    return baseResult(song, target, safeCursor, nextInput);
  }
  const display = displayNoteForInputMode(song, target, selected.note, pitchContext);
  const displayAccidental = property === 'accidental'
    ? value as JianpuAccidental
    : normalizeAccidental(display.accidental);
  const displayOctave = property === 'octave' ? value as number : display.octave;
  const resolved = resolveInputParts(song, target, display.pitch, displayAccidental, displayOctave, pitchContext);
  const replacement = rebuildJianpuNote(selected.note, {
    pitch: resolved.pitch,
    accidental: resolved.accidental,
    octave: resolved.octave
  });
  const resized = resizeSelectedNote(song, target, context, selected, replacement);
  return baseResult(resized.song, target, safeCursor, nextInput, resized.error);
};

const setDuration = (
  song: Song,
  target: SongBarIdentity,
  cursor: JianpuCursor,
  inputMode: JianpuInputMode,
  duration: JianpuDuration
): JianpuCommandResult => {
  const context = buildContext(song, target);
  if (!context) return baseResult(song, target, cursor, inputMode, '找不到要編輯的小節。');
	  const safeCursor = clampCursor(context, cursor);
	  const selected = selectedNoteAtCursor(context, safeCursor);
	  const triplet = (selected?.note.triplet ?? inputMode.triplet);
	  const dotted = triplet || duration === 'sixteenth' ? false : (selected?.note.dotted ?? inputMode.dotted);
	  const nextInput = normalizeInputMode({ ...inputMode, duration, dotted, triplet });
	  if (!selected) {
	    const available = getAvailableUnitsAtCursor(context, safeCursor);
	    if (getJianpuDurationUnits(duration, dotted, triplet) > available + EPSILON) {
	      if (dotted && getJianpuDurationUnits(duration, false, triplet) <= available + EPSILON) {
	        return baseResult(song, target, safeCursor, { ...nextInput, dotted: false });
	      }
	      return baseResult(song, target, safeCursor, inputMode, '這個位置沒有足夠空位改成這個時值。');
	    }
	    return baseResult(song, target, safeCursor, nextInput);
	  }
	  const replacement = rebuildJianpuNote(selected.note, { duration, dotted, triplet });
	  const resized = resizeSelectedNote(song, target, context, selected, replacement);
	  return baseResult(resized.song, target, safeCursor, resized.error ? inputMode : nextInput, resized.error);
};

const toggleDot = (
  song: Song,
  target: SongBarIdentity,
  cursor: JianpuCursor,
  inputMode: JianpuInputMode
): JianpuCommandResult => {
  const context = buildContext(song, target);
  if (!context) return baseResult(song, target, cursor, inputMode, '找不到要編輯的小節。');
  const safeCursor = clampCursor(context, cursor);
	  const selected = selectedNoteAtCursor(context, safeCursor);
	  const noteBeforeCursor = selected ? null : noteEndingAtCursor(context, safeCursor);
	  // A dot may only be removed from an explicitly selected note. When the
	  // cursor merely follows a dotted note, toggle the input mode instead so
	  // disabling dots for the next note does not alter the previous one.
	  const targetNote = selected ?? (noteBeforeCursor?.note.dotted ? null : noteBeforeCursor);
	  const duration = targetNote?.note.duration ?? inputMode.duration;
	  const triplet = targetNote?.note.triplet ?? inputMode.triplet;
	  const dotted = !(targetNote?.note.dotted ?? inputMode.dotted);
	  if (dotted && triplet) {
	    return baseResult(song, target, safeCursor, inputMode, '三連音不能加附點。');
	  }
	  if (dotted && duration === 'sixteenth') {
	    return baseResult(song, target, safeCursor, inputMode, '十六分音符不支援附點。');
	  }
	  const nextInput = normalizeInputMode({ ...inputMode, duration, dotted, triplet });
	  if (!targetNote) {
	    const available = getAvailableUnitsAtCursor(context, safeCursor);
	    if (getJianpuDurationUnits(duration, dotted, triplet) > available + EPSILON) {
	      return baseResult(song, target, safeCursor, inputMode, '這個位置沒有足夠空位加附點。');
	    }
    return baseResult(song, target, safeCursor, nextInput);
  }
	  const replacement = rebuildJianpuNote(targetNote.note, { dotted });
	  const resized = resizeSelectedNote(song, target, context, targetNote, replacement);
	  const resultCursor = !selected && !resized.error
	    ? cursorForAbsoluteUnit(context, targetNote.absoluteUnitStart + getJianpuDurationUnits(duration, dotted, triplet))
	    : safeCursor;
	  return baseResult(resized.song, target, resultCursor, resized.error ? inputMode : nextInput, resized.error);
};

const toggleTriplet = (
  song: Song,
  target: SongBarIdentity,
  cursor: JianpuCursor,
  inputMode: JianpuInputMode
): JianpuCommandResult => {
  const context = buildContext(song, target);
  if (!context) return baseResult(song, target, cursor, inputMode, '找不到要編輯的小節。');
  const safeCursor = clampCursor(context, cursor);
  const selected = selectedNoteAtCursor(context, safeCursor);
  const targetNote = selected ?? noteEndingAtCursor(context, safeCursor);
  const duration = targetNote?.note.duration ?? inputMode.duration;
  const triplet = !(targetNote?.note.triplet ?? inputMode.triplet);
  const nextInput = normalizeInputMode({ ...inputMode, duration, dotted: false, triplet });
  if (!targetNote) {
    const available = getAvailableUnitsAtCursor(context, safeCursor);
    if (getJianpuDurationUnits(duration, false, triplet) > available + EPSILON) {
      return baseResult(song, target, safeCursor, inputMode, '這個位置沒有足夠空位切換三連音。');
    }
    return baseResult(song, target, safeCursor, nextInput);
  }
  const replacement = rebuildJianpuNote(targetNote.note, { dotted: false, triplet });
  const resized = resizeSelectedNote(song, target, context, targetNote, replacement);
  const resultCursor = !selected && !resized.error
    ? cursorForAbsoluteUnit(context, targetNote.absoluteUnitStart + getJianpuDurationUnits(duration, false, triplet))
    : safeCursor;
  return baseResult(resized.song, target, resultCursor, resized.error ? inputMode : nextInput, resized.error);
};

const insertHold = (
  song: Song,
  target: SongBarIdentity,
  cursor: JianpuCursor,
  inputMode: JianpuInputMode
): JianpuCommandResult => {
  const context = buildContext(song, target);
  if (!context) return baseResult(song, target, cursor, inputMode, '找不到要編輯的小節。');
  const safeCursor = clampCursor(context, { ...cursor, noteIndex: null });
  const beat = context.beats[safeCursor.beatIndex];
  if (!beat || beat.carryInUnits > EPSILON || beat.token.trim()) {
    return baseResult(song, target, safeCursor, inputMode, '延音只能放在全空的一拍。');
  }
  const tokens = [...context.tokens];
  tokens[safeCursor.beatIndex] = '-';
  const nextSong = applyTokens(song, target, context, tokens);
  const inserted = getJianpuCursorForNote(nextSong, target, safeCursor.beatIndex, 0) ?? safeCursor;
  const advanced = safeCursor.beatIndex === context.beats.length - 1
    ? { target, cursor: cursorForAbsoluteUnit(context, context.beats.length * context.beatUnits) }
    : moveCursor(nextSong, target, inserted, 1, false);
  return baseResult(nextSong, advanced.target, advanced.cursor, inputMode);
};

interface LinkNote {
  barIndex: number;
  tokenIndex: number;
  noteIndex: number;
  note: JianpuNoteRange;
}
type LinkChange = Partial<Pick<JianpuNoteRange, 'slurStart' | 'slurEnd' | 'phraseStartCount' | 'phraseEndCount'>>;

function indexSectionLinks(song: Song, context: JianpuBarContext) {
  const section = song.sections[context.sectionIndex];
  const meters = getSongTimeSignatureStates(song).barActiveTimeSignatures[context.sectionIndex];
  const tokens = section.bars.map((bar, i) => getCanonicalJianpuBeatTokens(bar.riff, meters[i]));
  const refs: LinkNote[] = tokens.flatMap((bar, barIndex) => bar.flatMap((token, tokenIndex) =>
    findJianpuNoteRanges(token).map((note, noteIndex) => ({ barIndex, tokenIndex, noteIndex, note }))));
  const find = (barIndex: number, item: InternalNoteItem) => refs.find(ref =>
    ref.barIndex === barIndex && ref.tokenIndex === item.tokenIndex && ref.noteIndex === item.noteIndex);
  const ties = getJianpuPhraseSegments(refs.map(ref => ({ ref,
    phraseStartCount: Number(ref.note.slurStart), phraseEndCount: Number(ref.note.slurEnd)
  }))).map(({ start, end }) => ({ start: start?.ref, end: end?.ref }));
  const changes = new Map<LinkNote, LinkChange>();
  const change = (ref: LinkNote, update: LinkChange) => changes.set(ref, { ...changes.get(ref), ...update });
  const save = () => {
    if (!changes.size) return song;
    const updates = new Map<number, StringUpdate[]>();
    for (const [ref, update] of changes) {
      const list = updates.get(ref.barIndex) ?? [];
      list.push({ tokenIndex: ref.tokenIndex, start: ref.note.start, end: ref.note.end, replacement: rebuildJianpuNote(ref.note, update) });
      updates.set(ref.barIndex, list);
    }
    const bars = section.bars.map((bar, i) => {
      const edits = updates.get(i);
      return edits ? { ...bar, riff: serializeJianpuBeatTokens(applyStringUpdates(tokens[i], edits), true) } : bar;
    });
    const sections = [...song.sections];
    sections[context.sectionIndex] = { ...section, bars };
    return { ...song, sections };
  };
  return { refs, find, ties, changes, change, save };
}

/** Remove only the edges incident to the erased note, including their other endpoints. */
function unlinkNote(song: Song, context: JianpuBarContext, item: InternalNoteItem, includePhrases = true): Song {
  const n = item.note;
  if (!n.slurStart && !n.slurEnd && !n.phraseStartCount && !n.phraseEndCount) return song;
  const links = indexSectionLinks(song, context);
  const current = links.find(context.barIndex, item);
  if (!current) return song;
  for (const {start, end} of links.ties) {
    if (start !== current && end !== current) continue;
    if (start) links.change(start, { slurStart: false });
    if (end) links.change(end, { slurEnd: false });
  }
  if (!includePhrases) return links.save();
  const phrases = getJianpuPhraseSegments(links.refs.map(ref => ({...ref.note, ref})));
  for (const {start, end} of phrases) {
    if (start?.ref !== current && end?.ref !== current) continue;
    for (const [ref, field] of [[start?.ref, 'phraseStartCount'], [end?.ref, 'phraseEndCount']] as const) {
      if (ref) links.change(ref, { [field]: (links.changes.get(ref)?.[field] ?? ref.note[field] ?? 1) - 1 });
    }
  }
  return links.save();
}

/** Remove paired endpoints on surviving measures before a structural deletion. */
export function deleteBarWithJianpuLinks(song: Song, target: SongBarIdentity): Song {
  const located = findSongBar(song, target);
  if (!located) return song;
  if (located.section.bars.length === 1) return deleteBar(song, target);

  const disconnect = (source: Song) => {
    let next = source;
    for (;;) {
      const context = buildContext(next, target);
      const item = context?.beats.flatMap(beat => beat.items).find((item): item is InternalNoteItem => item.kind === 'note'
        && Boolean(item.note.slurStart || item.note.slurEnd || item.note.phraseStartCount || item.note.phraseEndCount));
      if (!context || !item) return next;
      const updated = unlinkNote(next, context, item);
      if (updated === next) return next;
      next = updated;
    }
  };
  const hasLink = (riff?: string) => /[()[\]]/.test(riff ?? '');
  let next = hasLink(located.bar.riff) ? disconnect(song) : song;
  for (const voice of located.bar.riffVoices ?? []) {
    if (!hasLink(voice.riff)) continue;
    const run = projectJianpuVoiceRun(next, target, voice.id);
    if (run) next = run.apply(disconnect(run.song));
  }
  return deleteBar(next, target);
}

export type JianpuLinkAnchor = SongBarIdentity & { cursor: JianpuCursor; pitchText: string };
export function getJianpuLinkAnchor(song: Song, target: SongBarIdentity, cursor: JianpuCursor): (JianpuLinkAnchor & { hasSlur: boolean }) | null {
  const context = buildContext(song, target);
  if (!context) return null;
  const selected = selectedNoteAtCursor(context, cursor) ?? noteEndingAtCursor(context, cursor);
  if (!selected || !/^[1-7]$/.test(selected.note.pitch)) return null;
  return { sectionId: target.sectionId, barId: target.barId, cursor: cursorForNote(selected),
    hasSlur: Boolean(selected.note.slurStart || selected.note.slurEnd),
    pitchText: selected.note.text.replace(/[()[\]]/g, '') };
}

const toggleSlur = (
  song: Song, target: SongBarIdentity, cursor: JianpuCursor, inputMode: JianpuInputMode,
  phraseStart?: JianpuLinkAnchor
): JianpuCommandResult => {
  const context = buildContext(song, target);
  const result = (error: string | null, edited = song) => baseResult(edited, target, cursor, inputMode, error);
  if (!context) return result('找不到要編輯的小節。');
  const item = selectedNoteAtCursor(context, cursor) ?? noteEndingAtCursor(context, cursor);
  if (!item || !/^[1-7]$/.test(item.note.pitch)) return result('請選擇有音高的音符作為連接線端點。');
  const links = indexSectionLinks(song, context);
  const current = links.find(context.barIndex, item);
  if (!current) return result('找不到選取的音符。');
  const index = links.refs.indexOf(current);
  if (phraseStart) {
    const startContext = phraseStart.sectionId === target.sectionId ? buildContext(song, phraseStart) : null;
    const startItem = startContext && selectedNoteAtCursor(startContext, phraseStart.cursor);
    if (!startContext || !startItem || getJianpuLinkAnchor(song, phraseStart, phraseStart.cursor)?.pitchText !== phraseStart.pitchText)
      return result('樂句線起音已變動，請重新選擇起音。');
    const start = links.find(startContext.barIndex, startItem);
    const from = start && links.refs.indexOf(start);
    if (!start || from === undefined || from >= index) return result('請選擇起音後方的音符收線。');
    const pairs = getJianpuPhraseSegments(links.refs.map(ref => ({...ref.note, ref})));
    const exists = pairs.some(pair => pair.start?.ref === start && pair.end?.ref === current);
    if (!exists && pairs.some(pair => {
      if (!pair.start || !pair.end) return false;
      const a = links.refs.indexOf(pair.start.ref), b = links.refs.indexOf(pair.end.ref);
      return (a < from && from < b && b < index) || (from < a && a < index && index < b);
    })) return result('這條線會與既有樂句線交叉，請調整端點。');
    const delta = exists ? -1 : 1;
    links.change(start, {phraseStartCount: (start.note.phraseStartCount ?? 0) + delta});
    links.change(current, {phraseEndCount: (current.note.phraseEndCount ?? 0) + delta});
  } else {
    const edge = links.ties.find(tie => tie.start === current) ?? links.ties.find(tie => tie.end === current);
    if (edge) {
      if (edge.start) links.change(edge.start, {slurStart: false});
      if (edge.end) links.change(edge.end, {slurEnd: false});
    } else {
      const adjacent = (direction: number) => {
        let i = index + direction;
        while (links.refs[i]?.note.pitch === '-') i += direction;
        const ref = links.refs[i];
        return ref && Math.abs(ref.barIndex - current.barIndex) <= 1 && /^[1-7]$/.test(ref.note.pitch) ? ref : null;
      };
      const previous = adjacent(-1);
      const start = previous ?? current;
      const end = previous ? current : adjacent(1);
      if (!end) return result('沒有可相連的音符，請先輸入相鄰的兩個音。');
      if (start.note.slurStart || end.note.slurEnd) return result('這個端點已有連接線。');
      links.change(start, {slurStart: true});
      links.change(end, {slurEnd: true});
    }
  }
  return result(null, links.save());
};

const deleteAtCursor = (
  song: Song,
  target: SongBarIdentity,
  cursor: JianpuCursor,
  inputMode: JianpuInputMode,
  direction: 'backward' | 'forward',
  pitchContext?: JianpuPitchContext
): JianpuCommandResult => {
  const context = buildContext(song, target);
  if (!context) return baseResult(song, target, cursor, inputMode, '找不到要編輯的小節。');
  const safeCursor = clampCursor(context, cursor);
  let selected = selectedNoteAtCursor(context, safeCursor);
  if (!selected) {
    const absoluteUnit = safeCursor.beatIndex * context.beatUnits + safeCursor.unitIndex;
    const notes = context.beats.flatMap(beat => beat.items.filter((item): item is InternalNoteItem => item.kind === 'note'));
    selected = direction === 'backward'
      ? [...notes].reverse().find(note => note.absoluteUnitStart < absoluteUnit - EPSILON) ?? null
      : notes.find(note => note.absoluteUnitEnd > absoluteUnit + EPSILON) ?? null;
  }
  if (selected) {
    const unlinked = unlinkNote(song, context, selected);
    if (unlinked !== song) return deleteAtCursor(unlinked, target, safeCursor, inputMode, direction, pitchContext);
    const placeholder = buildJianpuPlaceholder(selected.note.duration, selected.note.dotted, selected.note.triplet);
    const tokens = [...context.tokens];
    const nextToken = replaceJianpuRange(
      tokens[selected.tokenIndex],
      selected.charStart,
      selected.charEnd,
      placeholder
    );
    // A dotted or syncopated note can carry into the next beat's token.
    // Its silent duration still anchors following notes after deletion.
    const carriesIntoFollowingMusic = context.beats[selected.tokenIndex].carryOutUnits > EPSILON
      && context.beats.slice(selected.tokenIndex + 1).some(beat => beat.notes.length > 0);
    tokens[selected.tokenIndex] = carriesIntoFollowingMusic || findJianpuNoteRanges(nextToken).length ? nextToken : '';
    if (!tokens.some(token => findJianpuNoteRanges(token).length)) tokens.fill('');
    const nextSong = applyTokens(song, target, context, tokens);
    return baseResult(
      nextSong,
      target,
      { beatIndex: selected.tokenIndex, unitIndex: selected.unitStart, noteIndex: null },
      cursorInputModeFromNote(song, target, selected.note, pitchContext)
    );
  }

  return baseResult(song, target, safeCursor, inputMode);
};

const clearFormatting = (
  song: Song,
  target: SongBarIdentity,
  cursor: JianpuCursor,
  inputMode: JianpuInputMode,
  pitchContext?: JianpuPitchContext
): JianpuCommandResult => {
  const context = buildContext(song, target);
  if (!context) return baseResult(song, target, cursor, inputMode, '找不到要編輯的小節。');
  const safeCursor = clampCursor(context, cursor);
  const selected = selectedNoteAtCursor(context, safeCursor);
  const clearedMode = { ...DEFAULT_JIANPU_INPUT_MODE };
  if (!selected) return baseResult(song, target, safeCursor, clearedMode);
  if (selected.note.slurStart || selected.note.slurEnd) {
    const unlinked = unlinkNote(song, context, selected, false);
    if (unlinked !== song) {
      const cleared = clearFormatting(unlinked, target, safeCursor, inputMode, pitchContext);
      return cleared.error ? { ...cleared, song } : cleared;
    }
  }
  const display = displayNoteForInputMode(song, target, selected.note, pitchContext);
  const resolved = resolveInputParts(
    song,
    target,
    display.pitch,
    '',
    0,
    pitchContext
  );
  const replacement = rebuildJianpuNote(selected.note, {
    pitch: resolved.pitch,
	    accidental: resolved.accidental,
	    duration: 'quarter',
	    octave: resolved.octave,
	    dotted: false,
	    triplet: false,
	    slurStart: false,
    slurEnd: false
  });
  const resized = resizeSelectedNote(song, target, context, selected, replacement);
  return baseResult(resized.song, target, safeCursor, resized.error ? inputMode : clearedMode, resized.error);
};

const setGraces = (song: Song, target: SongBarIdentity, cursor: JianpuCursor, inputMode: JianpuInputMode, graces: JianpuGraceNote[], pitchContext?: JianpuPitchContext): JianpuCommandResult => {
  const context = buildContext(song, target);
  if (!context) return baseResult(song, target, cursor, inputMode, '找不到要編輯的小節。');
  const safeCursor = clampCursor(context, cursor);
  const selected = selectedNoteAtCursor(context, safeCursor) ?? noteEndingAtCursor(context, safeCursor);
  if (!selected || !/^[1-7]$/.test(selected.note.pitch)) return baseResult(song, target, safeCursor, inputMode, '請先選取裝飾音要連接的主音。');
  if (graces.some((grace) => !/^[1-7]$/.test(grace.pitch) || !['', '#', 'b'].includes(grace.accidental) || !Number.isInteger(grace.octave) || Math.abs(grace.octave) > MAX_RELATIVE_OCTAVE_SHIFT)) return baseResult(song, target, safeCursor, inputMode, '裝飾音格式不正確。');
  const resolved = graces.map((grace) => resolveInputParts(song, target, grace.pitch, normalizeAccidental(grace.accidental), grace.octave, pitchContext));
  const resized = resizeSelectedNote(song, target, context, selected, rebuildJianpuNote(selected.note, { graceNotes: resolved }));
  return baseResult(resized.song, target, safeCursor, inputMode, resized.error);
};

const stepOctave = (
  song: Song,
  target: SongBarIdentity,
  cursor: JianpuCursor,
  inputMode: JianpuInputMode,
  delta: -1 | 1,
  targetPrevious: boolean,
  pitchContext?: JianpuPitchContext
): JianpuCommandResult => {
  const context = buildContext(song, target);
  if (!context) return baseResult(song, target, cursor, inputMode, '找不到要編輯的小節。');
  const safeCursor = clampCursor(context, cursor);
  const selected = selectedNoteAtCursor(context, safeCursor);
  const targetNote = selected ?? (targetPrevious ? noteEndingAtCursor(context, safeCursor) : null);
  const clamp = (value: number) => Math.max(-MAX_RELATIVE_OCTAVE_SHIFT, Math.min(MAX_RELATIVE_OCTAVE_SHIFT, value)) as JianpuOctave;
  if (!targetNote || targetNote.note.pitch === '0' || targetNote.note.pitch === '-') {
    const nextOctave = clamp((inputMode.octave ?? 0) + delta);
    return baseResult(song, target, safeCursor, normalizeInputMode({ ...inputMode, octave: nextOctave }));
  }
  const display = displayNoteForInputMode(song, target, targetNote.note, pitchContext);
  const nextOctave = clamp(display.octave + delta);
  const resolved = resolveInputParts(song, target, display.pitch, normalizeAccidental(display.accidental), nextOctave, pitchContext);
  const replacement = rebuildJianpuNote(targetNote.note, {
    pitch: resolved.pitch,
    accidental: resolved.accidental,
    octave: resolved.octave
  });
  const resized = resizeSelectedNote(song, target, context, targetNote, replacement);
  const nextInput = normalizeInputMode({ ...inputMode, octave: nextOctave });
  return baseResult(resized.song, target, safeCursor, resized.error ? inputMode : nextInput, resized.error);
};

export const applyJianpuCommand = (
  song: Song,
  target: SongBarIdentity,
  cursor: JianpuCursor,
  action: JianpuAction,
  inputMode: JianpuInputMode = DEFAULT_JIANPU_INPUT_MODE,
  pitchContext?: JianpuPitchContext
): JianpuCommandResult => {
  const context = buildContext(song, target);
  const safeCursor = context ? clampCursor(context, cursor) : cursor;
  const safeInputMode = normalizeInputMode(inputMode);

  switch (action.type) {
    case 'insert-pitch':
      return insertPitch(song, target, safeCursor, safeInputMode, action.pitch, pitchContext);
    case 'set-grace':
      return setGraces(song, target, safeCursor, safeInputMode, action.grace ? [action.grace] : [], pitchContext);
    case 'set-graces':
      return setGraces(song, target, safeCursor, safeInputMode, action.graces, pitchContext);
    case 'insert-rest':
      return insertPitch(song, target, safeCursor, safeInputMode, '0', pitchContext);
    case 'insert-hold':
      return insertHold(song, target, safeCursor, safeInputMode);
    case 'set-duration':
      return setDuration(song, target, safeCursor, safeInputMode, action.duration);
    case 'set-octave':
      return updateSelectedPitchProperty(song, target, safeCursor, safeInputMode, 'octave', action.octave, pitchContext);
    case 'step-octave':
      return stepOctave(song, target, safeCursor, safeInputMode, action.delta, Boolean(action.targetPrevious), pitchContext);
    case 'set-accidental':
      return updateSelectedPitchProperty(song, target, safeCursor, safeInputMode, 'accidental', action.accidental, pitchContext);
	    case 'toggle-dot':
	      return toggleDot(song, target, safeCursor, safeInputMode);
	    case 'toggle-triplet':
	      return toggleTriplet(song, target, safeCursor, safeInputMode);
	    case 'toggle-slur':
	      return toggleSlur(song, target, safeCursor, safeInputMode);
    case 'toggle-phrase':
      return toggleSlur(song, target, safeCursor, safeInputMode, action.start);
    case 'delete':
      return deleteAtCursor(song, target, safeCursor, safeInputMode, action.direction ?? 'backward', pitchContext);
    case 'move': {
      const moved = moveCursor(song, target, safeCursor, action.direction);
      return baseResult(song, moved.target, moved.cursor, safeInputMode);
    }
    case 'clear-formatting':
      return clearFormatting(song, target, safeCursor, safeInputMode, pitchContext);
    default:
      return baseResult(song, target, safeCursor, safeInputMode);
  }
};
