/**
 * Pure immutable rhythm-editing commands shared by the legacy editor and the
 * preview-first editor. Long-lived targets use section/bar ids; rhythm cursors
 * use musical time units instead of token or string offsets.
 */
import type { Bar, Song } from '../types';
import { matchingNotationVoice } from '../utils/matchingNotationVoice';
import {
  getEffectiveTimeSignature,
  normalizeRhythmInput,
  normalizeRhythmToken,
  parseRhythmNotation,
  parseTimeSignature,
  removeOutgoingRhythmTie,
  rhythmEndsWithTieToNext,
  rhythmStartsWithTieTarget,
  isRhythmTieNote,
  rhythmUnitsEqual,
  rhythmUnitsGreater,
  type RhythmBase
} from '../utils/rhythmUtils';
import {
  getEffectiveTimeSignatureForBar,
  getEffectiveTimeSignatureForTarget,
  adjacentSongBar,
  findSongBar,
  updateBarById,
  type LocatedSongBar,
  type SongBarIdentity
} from './songEditing';

const RHYTHM_EPSILON = 0.001;

const RHYTHM_BASE_UNITS: Record<RhythmBase, number> = {
  w: 16,
  h: 8,
  q: 4,
  e: 2,
  s: 1
};

export interface RhythmCursor {
  cursorUnit: number;
}

export interface RhythmEditableEvent {
  startUnit: number;
  endUnit: number;
  durationUnits: number;
  base: RhythmBase;
  isRest: boolean;
  isSlash: boolean;
  crossHead?: 'normal' | 'upper';
  dotted: boolean;
  triplet: boolean;
  accent: boolean;
  tieAfter: boolean;
}

export type RhythmDeleteMode = 'backspace' | 'delete';

export type RhythmEditAction =
  | { type: 'insert'; token: string }
  | { type: 'insert-sequence'; tokens: string[] }
  | { type: 'copy-previous' }
  | { type: 'step-duration'; direction: -1 | 1 }
  | { type: 'toggle-rest' }
  | { type: 'toggle-triplet' }
  | { type: 'toggle-dot' }
  | { type: 'toggle-accent' }
  | { type: 'toggle-tie' }
  | { type: 'cycle-cross-head' }
  | { type: 'delete'; mode?: RhythmDeleteMode }
  | { type: 'move'; direction: -1 | 1 }
  | { type: 'home' }
  | { type: 'end' };

export interface RhythmEditResult {
  song: Song;
  cursor: RhythmCursor;
  error: string | null;
  changed: boolean;
}

export interface RhythmTieContext {
  tieFromPrevious: boolean;
  tieToNext: boolean;
  nextNotation: string | undefined;
  nextTimeSignature: string;
}

interface RhythmBarContext {
  located: LocatedSongBar;
  timeSignature: string;
  events: RhythmEditableEvent[];
  barUnits: number;
}

const HIDDEN_GAP_TOKEN_CANDIDATES = [
  { sixthUnits: 144, token: 'wx.' },
  { sixthUnits: 96, token: 'wx' },
  { sixthUnits: 72, token: 'hx.' },
  { sixthUnits: 48, token: 'hx' },
  { sixthUnits: 36, token: 'qx.' },
  { sixthUnits: 24, token: 'qx' },
  { sixthUnits: 18, token: 'ex.' },
  { sixthUnits: 16, token: 'q3x' },
  { sixthUnits: 12, token: 'ex' },
  { sixthUnits: 9, token: 'sx.' },
  { sixthUnits: 8, token: 'e3x' },
  { sixthUnits: 6, token: 'sx' },
  { sixthUnits: 4, token: 's3x' },
  { sixthUnits: 2, token: 'y' }
] as const;

const getBarTimeSignature = (song: Song, bar: Bar) => (
  getEffectiveTimeSignatureForBar(song, bar)
);

const toEditableEvents = (notation: string, timeSignature: string): RhythmEditableEvent[] => (
  parseRhythmNotation(notation, timeSignature).events
    .filter((event) => !event.isHidden)
    .map((event) => ({
      startUnit: event.startUnit,
      endUnit: event.endUnit,
      durationUnits: event.durationUnits,
      base: event.base,
      isRest: event.isRest,
      isSlash: event.isSlash,
      ...(event.crossHead ? { crossHead: event.crossHead } : {}),
      dotted: event.dotted,
      triplet: event.triplet,
      accent: event.accent,
      tieAfter: event.tieAfter
    }))
);

const getRhythmBarContext = (
  song: Song,
  target: SongBarIdentity,
  notationOverride?: string
): RhythmBarContext | null => {
  const located = findSongBar(song, target);
  if (!located) return null;
  const timeSignature = getEffectiveTimeSignatureForTarget(song, target);
  const notation = notationOverride ?? located.bar.rhythm ?? '';
  const parsed = parseRhythmNotation(notation, timeSignature);
  return {
    located,
    timeSignature,
    events: toEditableEvents(notation, timeSignature),
    barUnits: parsed.barUnits
  };
};

const getCursorUnitsForNotation = (notation: string, timeSignature: string): number[] => {
  const parsed = parseRhythmNotation(notation, timeSignature);
  const events = parsed.events.filter((event) => !event.isHidden);
  if (events.length === 0) return [0];

  const cursorUnits: number[] = [];
  let cursor = 0;
  events.forEach((event) => {
    // This intentionally mirrors the existing editor/renderer cursor grid.
    while (cursor + 1 < event.startUnit) {
      cursorUnits.push(cursor);
      cursor += 1;
    }
    if (event.startUnit - cursor > 0.001 && Math.abs(cursor - Math.round(cursor)) > 0.001) cursorUnits.push(cursor);
    cursorUnits.push(event.startUnit);
    cursor = event.endUnit;
  });
  cursorUnits.push(Math.min(cursor, parsed.barUnits));

  return cursorUnits
    .filter((unit, index, units) => !units.slice(0, index).some((existing) => rhythmUnitsEqual(existing, unit)))
    .sort((left, right) => left - right);
};

const sanitizeCursor = (cursor: RhythmCursor, cursorUnits: number[]): RhythmCursor => {
  const requestedUnit = Number.isFinite(cursor.cursorUnit) ? cursor.cursorUnit : 0;
  const exactUnit = cursorUnits.find((unit) => rhythmUnitsEqual(unit, requestedUnit));
  if (exactUnit !== undefined) return { cursorUnit: exactUnit };

  return {
    cursorUnit: cursorUnits.reduce((closest, unit) => (
      Math.abs(unit - requestedUnit) < Math.abs(closest - requestedUnit) ? unit : closest
    ), cursorUnits[0] ?? 0)
  };
};

const findEventIndexAtCursor = (events: RhythmEditableEvent[], cursorUnit: number) => (
  events.findIndex((event) => rhythmUnitsEqual(event.startUnit, cursorUnit))
);

const findEditableEventIndex = (events: RhythmEditableEvent[], cursorUnit: number) => {
  const exactIndex = findEventIndexAtCursor(events, cursorUnit);
  if (exactIndex !== -1) return exactIndex;

  return [...events.keys()]
    .reverse()
    .find((index) => rhythmUnitsEqual(events[index].endUnit, cursorUnit)) ?? -1;
};

const getNextBoundary = (events: RhythmEditableEvent[], cursorUnit: number, barUnits: number) => (
  events.find((event) => event.startUnit > cursorUnit + RHYTHM_EPSILON)?.startUnit ?? barUnits
);

const buildRhythmToken = (event: RhythmEditableEvent) => {
  if (event.isSlash) return '/';
  return normalizeRhythmToken(
    `${event.base}${event.triplet ? '3' : ''}${event.isRest ? 'r' : event.crossHead === 'upper' ? 'cu' : event.crossHead ? 'c' : ''}${event.dotted && !event.triplet ? '.' : ''}${!event.isRest && event.accent ? '^' : ''}${!event.isRest && event.tieAfter ? '~' : ''}`
  );
};

const parseEditableToken = (token: string, timeSignature: string): RhythmEditableEvent | null => {
  const normalized = normalizeRhythmToken(token);
  const parsed = parseRhythmNotation(normalized, timeSignature);
  if (parsed.invalidTokens.length > 0 || parsed.events.length !== 1 || parsed.events[0].isHidden) {
    return null;
  }

  const event = parsed.events[0];
  return {
    startUnit: 0,
    endUnit: event.durationUnits,
    durationUnits: event.durationUnits,
    base: event.base,
    isRest: event.isRest,
    isSlash: event.isSlash,
    ...(event.crossHead ? { crossHead: event.crossHead } : {}),
    dotted: event.dotted,
    triplet: event.triplet,
    accent: event.accent,
    tieAfter: event.tieAfter
  };
};

const positionEvent = (event: RhythmEditableEvent, startUnit: number): RhythmEditableEvent => ({
  ...event,
  startUnit,
  endUnit: startUnit + event.durationUnits
});

const preserveEventModifiers = (
  existingEvent: RhythmEditableEvent,
  nextEvent: RhythmEditableEvent,
  timeSignature: string
): RhythmEditableEvent => {
  if (nextEvent.isRest || nextEvent.isSlash) {
    const keepTripletRest = existingEvent.triplet
      && !existingEvent.isRest
      && existingEvent.base === nextEvent.base
      && nextEvent.isRest
      && !nextEvent.triplet;
    const replacement = keepTripletRest
      ? parseEditableToken(`${nextEvent.base}3r`, timeSignature)
      : nextEvent;
    return {
      ...positionEvent(replacement ?? nextEvent, nextEvent.startUnit),
      dotted: nextEvent.isSlash ? false : (replacement ?? nextEvent).dotted,
      triplet: nextEvent.isSlash ? false : (replacement ?? nextEvent).triplet,
      accent: false,
      tieAfter: false
    };
  }

  const dotted = nextEvent.triplet ? false : existingEvent.dotted;
  const durationUnits = nextEvent.triplet
    ? nextEvent.durationUnits
    : RHYTHM_BASE_UNITS[nextEvent.base] * (dotted ? 1.5 : 1);
  return {
    ...nextEvent,
    dotted,
    durationUnits,
    endUnit: nextEvent.startUnit + durationUnits,
    crossHead: nextEvent.crossHead ?? existingEvent.crossHead,
    accent: existingEvent.accent,
    tieAfter: existingEvent.tieAfter
  };
};

/** Convert a musical gap into the canonical hidden rhythm tokens used by the editor. */
export const buildRhythmHiddenGapTokens = (durationUnits: number): string[] => {
  const targetSixthUnits = Math.max(0, Math.round(durationUnits * 6));
  const memo = new Map<string, string[] | null>();

  const solve = (remainingSixthUnits: number, startIndex: number): string[] | null => {
    if (remainingSixthUnits === 0) return [];
    if (remainingSixthUnits < 0 || startIndex >= HIDDEN_GAP_TOKEN_CANDIDATES.length) return null;

    const key = `${remainingSixthUnits}:${startIndex}`;
    if (memo.has(key)) return memo.get(key) ?? null;

    for (let index = startIndex; index < HIDDEN_GAP_TOKEN_CANDIDATES.length; index += 1) {
      const candidate = HIDDEN_GAP_TOKEN_CANDIDATES[index];
      if (candidate.sixthUnits > remainingSixthUnits) continue;
      const next = solve(remainingSixthUnits - candidate.sixthUnits, index);
      if (next) {
        const result = [candidate.token, ...next];
        memo.set(key, result);
        return result;
      }
    }

    memo.set(key, null);
    return null;
  };

  return solve(targetSixthUnits, 0) ?? [];
};

const serializeEvents = (
  events: RhythmEditableEvent[],
  timeSignature: string
): { notation: string; error: string | null } => {
  const sortedEvents = [...events]
    .filter((event) => event.durationUnits > 0)
    .sort((left, right) => left.startUnit - right.startUnit);
  if (sortedEvents.length === 0) return { notation: '', error: null };

  const tokens: string[] = [];
  let cursor = 0;
  for (const event of sortedEvents) {
    if (event.startUnit > cursor + RHYTHM_EPSILON) {
      const gapTokens = buildRhythmHiddenGapTokens(event.startUnit - cursor);
      if (gapTokens.length === 0) {
        return { notation: '', error: '無法保留這個節拍位置。' };
      }
      tokens.push(...gapTokens);
    }
    tokens.push(buildRhythmToken(event));
    cursor = Math.max(cursor, event.endUnit);
  }

  const notation = normalizeRhythmInput(tokens.join(' '));
  const parsed = parseRhythmNotation(notation, timeSignature);
  return parsed.events.some((event) => !event.isHidden)
    ? { notation, error: null }
    : { notation: '', error: null };
};

const writeNotation = (song: Song, target: SongBarIdentity, notation: string): Song => {
  const located = findSongBar(song, target);
  if (!located || (located.bar.rhythm?.trim() ?? '') === notation) return song;
  const meter = getBarTimeSignature(song, located.bar);
  const before = parseRhythmNotation(located.bar.rhythm ?? '', meter).events;
  const after = parseRhythmNotation(notation, meter).events;
  if (before.some(event => event.tieAfter)) {
    const tokens = normalizeRhythmInput(notation).split(/\s+/);
    before.forEach((event, index) => {
      if (!event.tieAfter || !isRhythmTieNote(before[index + 1])) return;
      const newIndex = after.findIndex(item => rhythmUnitsEqual(item.startUnit, event.startUnit));
      const source = after[newIndex];
      if (source?.tieAfter && !isRhythmTieNote(after[newIndex + 1])) tokens[source.index] = tokens[source.index].replace('~', '');
    });
    notation = tokens.join(' ');
  }
  let result = updateBarById(song, target, bar => ({ ...bar, rhythm: notation || undefined }));
  if (isRhythmTieNote(before[0]) && !isRhythmTieNote(after[0])) {
    const previous = adjacentSongBar(song, located, -1);
    if (previous?.section.id && previous.bar.id && previous.bar.rhythm) {
      const rhythm = removeOutgoingRhythmTie(previous.bar.rhythm, getBarTimeSignature(song, previous.bar));
      if (rhythm !== previous.bar.rhythm) {
        result = updateBarById(result, { sectionId: previous.section.id, barId: previous.bar.id }, bar => ({ ...bar, rhythm }));
      }
    }
  }
  return result;
};

const result = (
  song: Song,
  cursor: RhythmCursor,
  error: string | null,
  originalSong: Song = song
): RhythmEditResult => ({
  song,
  cursor,
  error,
  changed: song !== originalSong
});

/** Cursor locations exposed by the existing rhythm renderer for this bar. */
export const getRhythmCursorUnits = (song: Song, target: SongBarIdentity): number[] => {
  const context = getRhythmBarContext(song, target);
  return context ? getCursorUnitsForNotation(context.located.bar.rhythm ?? '', context.timeSignature) : [0];
};

/** Default to the append/end position, matching focus behavior in SongEditor. */
export const getDefaultRhythmCursor = (song: Song, target: SongBarIdentity): RhythmCursor => {
  const units = getRhythmCursorUnits(song, target);
  return { cursorUnit: units.at(-1) ?? 0 };
};

/** Enter a bar at its first insertion position or at the last written event when moving backward. */
export const getRhythmNavigationEdgeCursor = (
  song: Song,
  target: SongBarIdentity,
  direction: -1 | 1,
  notationOverride?: string
): RhythmCursor => {
  const context = getRhythmBarContext(song, target, notationOverride);
  if (!context) return { cursorUnit: 0 };
  if (direction < 0) return { cursorUnit: context.events.at(-1)?.startUnit ?? 0 };

  const notation = notationOverride ?? context.located.bar.rhythm ?? '';
  return { cursorUnit: getCursorUnitsForNotation(notation, context.timeSignature)[0] ?? 0 };
};

/** Resolve the event owned by a cursor, including the event immediately before an end cursor. */
export const getRhythmEventAtCursor = (
  song: Song,
  target: SongBarIdentity,
  cursor: RhythmCursor
): RhythmEditableEvent | null => {
  const context = getRhythmBarContext(song, target);
  if (!context) return null;
  const safeCursor = sanitizeCursor(cursor, getCursorUnitsForNotation(context.located.bar.rhythm ?? '', context.timeSignature));
  const eventIndex = findEditableEventIndex(context.events, safeCursor.cursorUnit);
  return eventIndex >= 0 ? context.events[eventIndex] : null;
};

/** The attack that can sustain across the barline into an empty lane. */
export function previousRhythmTieSource(song: Song, target: SongBarIdentity, voiceId?: string) {
  const current = findSongBar(song, target);
  if (!current) return null;
  const previous = adjacentSongBar(song, current, -1);
  if (!previous?.section.id || !previous.bar.id) return null;
  const voices = current.bar.rhythmVoices ?? [];
  const source = voiceId ? voices.find(voice => voice.id === voiceId) : undefined;
  const notation = voiceId ? source && matchingNotationVoice(previous.bar.rhythmVoices, source, voices)?.rhythm : previous.bar.rhythm;
  const parsed = parseRhythmNotation(notation || '', getBarTimeSignature(song, previous.bar));
  const event = parsed.events.at(-1);
  return event && isRhythmTieNote(event) && rhythmUnitsEqual(event.endUnit, parsed.barUnits)
    ? { target: { sectionId: previous.section.id, barId: previous.bar.id }, event } : null;
}

export const getRhythmTieContext = (song: Song, target: SongBarIdentity): RhythmTieContext => {
  const context = getRhythmBarContext(song, target);
  if (!context) {
    return {
      tieFromPrevious: false,
      tieToNext: false,
      nextNotation: undefined,
      nextTimeSignature: getEffectiveTimeSignature(song.timeSignature)
    };
  }

  const previousBar = adjacentSongBar(song, context.located, -1)?.bar;
  const nextBar = adjacentSongBar(song, context.located, 1)?.bar;
  return {
    tieFromPrevious: Boolean(previousBar?.rhythm)
      && rhythmEndsWithTieToNext(previousBar?.rhythm, getBarTimeSignature(song, previousBar!))
      && rhythmStartsWithTieTarget(context.located.bar.rhythm, context.timeSignature),
    tieToNext: Boolean(nextBar && rhythmEndsWithTieToNext(context.located.bar.rhythm, context.timeSignature)
      && rhythmStartsWithTieTarget(nextBar.rhythm, getBarTimeSignature(song, nextBar))),
    nextNotation: nextBar?.rhythm,
    nextTimeSignature: nextBar ? getBarTimeSignature(song, nextBar) : getEffectiveTimeSignature(song.timeSignature)
  };
};

/**
 * Apply one rhythm keyboard/navigation command without mutating the input song.
 * Failed commands return the original song and a user-facing error.
 */
export const applyRhythmEdit = (
  song: Song,
  target: SongBarIdentity,
  cursor: RhythmCursor,
  action: RhythmEditAction
): RhythmEditResult => {
  const context = getRhythmBarContext(song, target);
  if (!context) return result(song, { cursorUnit: Math.max(0, cursor.cursorUnit || 0) }, '找不到要編輯的小節。');

  const currentNotation = context.located.bar.rhythm ?? '';
  const currentCursorUnits = getCursorUnitsForNotation(currentNotation, context.timeSignature);
  // Deleting a final note removes its serialized leading gap too. Keep its
  // musical position editable, including dotted and triplet subdivisions.
  const requested = cursor.cursorUnit;
  if (requested > 0 && requested <= context.barUnits
    && rhythmUnitsEqual(requested * 6, Math.round(requested * 6))
    && !currentCursorUnits.some(unit => rhythmUnitsEqual(unit, requested))
    && !context.events.some(event => requested > event.startUnit && requested < event.endUnit)) {
    currentCursorUnits.push(requested);
    currentCursorUnits.sort((a, b) => a - b);
  }
  const safeCursor = sanitizeCursor(cursor, currentCursorUnits);

  if (action.type === 'home') return result(song, { cursorUnit: currentCursorUnits[0] ?? 0 }, null);
  if (action.type === 'end') return result(song, { cursorUnit: currentCursorUnits.at(-1) ?? 0 }, null);
  if (action.type === 'move') {
    const currentIndex = currentCursorUnits.findIndex((unit) => rhythmUnitsEqual(unit, safeCursor.cursorUnit));
    const nextIndex = Math.max(0, Math.min(currentCursorUnits.length - 1, currentIndex + action.direction));
    return result(song, { cursorUnit: currentCursorUnits[nextIndex] ?? safeCursor.cursorUnit }, null);
  }

  if (action.type === 'copy-previous') {
    const previousBar = adjacentSongBar(song, context.located, -1)?.bar;
    const previousNotation = previousBar?.rhythm?.trim();
    if (!previousNotation) return result(song, safeCursor, '前一小節沒有節奏可沿用。');
    const parsedPrev = parseRhythmNotation(previousNotation, context.timeSignature);
    if (parsedPrev.invalidTokens.length > 0 || rhythmUnitsGreater(parsedPrev.totalUnits, context.barUnits)) {
      return result(song, safeCursor, '前一小節節奏超出目前小節拍數。');
    }
    const nextSong = writeNotation(song, target, previousNotation);
    const nextUnits = getCursorUnitsForNotation(previousNotation, context.timeSignature);
    return result(nextSong, { cursorUnit: nextUnits.at(-1) ?? 0 }, null, song);
  }

  if (action.type === 'insert-sequence') {
    if (!action.tokens.length) return result(song, safeCursor, null);
    let workingSong = song;
    let workingCursor = safeCursor;
    for (const token of action.tokens) {
      const step = applyRhythmEdit(workingSong, target, workingCursor, { type: 'insert', token });
      if (step.error) return result(song, safeCursor, step.error);
      workingSong = step.song;
      workingCursor = step.cursor;
    }
    return result(workingSong, workingCursor, null, song);
  }

  if (action.type === 'insert') {
    const template = parseEditableToken(action.token, context.timeSignature);
    if (!template) return result(song, safeCursor, '無效的節奏符號。');

    const cursorUnit = safeCursor.cursorUnit;
    const existingIndex = findEventIndexAtCursor(context.events, cursorUnit);
    const nextEvents = [...context.events];
    let committedEvent: RhythmEditableEvent;

    if (existingIndex !== -1) {
      const existingEvent = context.events[existingIndex];
      if (existingEvent.crossHead && !template.isRest && !template.isSlash && (template.base === 'w' || template.base === 'h')) {
        return result(song, safeCursor, '請先取消叉形音頭，再改為全音符或二分音符。');
      }
      const positionedTemplate = positionEvent(template, existingEvent.startUnit);
      const replacement = preserveEventModifiers(existingEvent, positionedTemplate, context.timeSignature);
      // Explicitly changing a rest between ordinary and triplet timing must
      // remove/add the tuplet value, then carry following events by that delta.
      const changesRestTuplet = existingEvent.isRest && template.isRest
        && existingEvent.base === template.base && existingEvent.triplet !== template.triplet;
      if (changesRestTuplet) {
        const delta = replacement.durationUnits - existingEvent.durationUnits;
        const tail = context.events.slice(existingIndex + 1).map(event => positionEvent(event, event.startUnit + delta));
        if (rhythmUnitsGreater(tail.at(-1)?.endUnit ?? replacement.endUnit, context.barUnits)) {
          return result(song, safeCursor, '這個位置沒有足夠的節拍空間。');
        }
        nextEvents.splice(existingIndex + 1, tail.length, ...tail);
      }
      const nextBoundary = nextEvents[existingIndex + 1]?.startUnit ?? context.barUnits;
      if (rhythmUnitsGreater(replacement.endUnit, nextBoundary)) {
        return result(song, safeCursor, '這個位置沒有足夠的節拍空間。');
      }
      nextEvents.splice(existingIndex, 1, replacement);
      committedEvent = replacement;
    } else {
      const insertedEvent = positionEvent(template, cursorUnit);
      const nextBoundary = getNextBoundary(context.events, cursorUnit, context.barUnits);
      if (rhythmUnitsGreater(insertedEvent.endUnit, nextBoundary)) {
        return result(song, safeCursor, '這個位置沒有足夠的節拍空間。');
      }
      const insertAt = context.events.findIndex((event) => event.startUnit > cursorUnit + RHYTHM_EPSILON);
      if (insertAt === -1) nextEvents.push(insertedEvent);
      else nextEvents.splice(insertAt, 0, insertedEvent);
      committedEvent = insertedEvent;
    }

    const serialized = serializeEvents(nextEvents, context.timeSignature);
    if (serialized.error) return result(song, safeCursor, serialized.error);
    const nextSong = writeNotation(song, target, serialized.notation);
    const nextCursor = sanitizeCursor(
      { cursorUnit: Math.min(context.barUnits, committedEvent.endUnit) },
      getCursorUnitsForNotation(serialized.notation, context.timeSignature)
    );
    return result(nextSong, nextCursor, null, song);
  }

  const targetIndex = findEditableEventIndex(context.events, safeCursor.cursorUnit);
  if (action.type === 'toggle-tie' && targetIndex === -1 && safeCursor.cursorUnit === 0 && !currentNotation.trim()) {
    const previous = previousRhythmTieSource(song, target);
    if (!previous) return result(song, safeCursor, '請先選擇要連結的節奏音符。');
    const edited = applyRhythmEdit(song, previous.target, { cursorUnit: previous.event.startUnit }, action);
    return { ...edited, cursor: safeCursor };
  }
  if (action.type === 'delete') {
    let deleteIndex = findEventIndexAtCursor(context.events, safeCursor.cursorUnit);
    if (deleteIndex === -1 && action.mode === 'backspace') {
      deleteIndex = [...context.events.keys()]
        .reverse()
        .find((index) => context.events[index].startUnit < safeCursor.cursorUnit - RHYTHM_EPSILON) ?? -1;
    }
    if (deleteIndex === -1 && (action.mode ?? 'delete') === 'delete') {
      deleteIndex = context.events.findIndex((event) => event.startUnit > safeCursor.cursorUnit + RHYTHM_EPSILON);
    }
    if (deleteIndex === -1) return result(song, safeCursor, null);

    const deletedEvent = context.events[deleteIndex];
    const nextEvents = context.events.filter((_, index) => index !== deleteIndex);
    const serialized = serializeEvents(nextEvents, context.timeSignature);
    if (serialized.error) return result(song, safeCursor, serialized.error);
    const nextSong = writeNotation(song, target, serialized.notation);
    return result(nextSong, { cursorUnit: deletedEvent.startUnit }, null, song);
  }

  if (action.type === 'toggle-rest' || action.type === 'toggle-triplet' || action.type === 'step-duration') {
    if (targetIndex === -1) {
      if (action.type === 'step-duration') return result(song, safeCursor, null);
      return applyRhythmEdit(song, target, safeCursor, { type: 'insert', token: action.type === 'toggle-rest' ? 'qr' : 'q3' });
    }
    const event = context.events[targetIndex];
    let token: string;
    if (action.type === 'toggle-rest') {
      token = event.isSlash ? 'qr' : buildRhythmToken({ ...event, isRest: !event.isRest });
    } else if (action.type === 'toggle-triplet') {
      if (event.isSlash || event.base === 'w' || event.base === 'h') {
        return result(song, safeCursor, '三連音適用於四分、八分與十六分音符。');
      }
      token = buildRhythmToken({ ...event, triplet: !event.triplet, dotted: false });
    } else {
      if (event.isSlash) return result(song, safeCursor, '/ 不能調整時值。');
      const durations: RhythmBase[] = ['s', 'e', 'q', 'h', 'w'];
      const base = durations[durations.indexOf(event.base) + action.direction];
      if (!base) return result(song, safeCursor, null);
      if ((base === 'w' || base === 'h') && (event.crossHead || event.triplet)) {
        return result(song, safeCursor, '請先取消三連音或叉形音頭，再延長時值。');
      }
      token = buildRhythmToken({ ...event, base });
    }
    const replacement = parseEditableToken(token, context.timeSignature);
    if (!replacement) return result(song, safeCursor, '無效的節奏符號。');
    const positioned = positionEvent(replacement, event.startUnit);
    const boundary = context.events[targetIndex + 1]?.startUnit ?? context.barUnits;
    if (rhythmUnitsGreater(positioned.endUnit, boundary)) {
      return result(song, safeCursor, '這個位置沒有足夠的節拍空間。');
    }
    const nextEvents = [...context.events];
    nextEvents[targetIndex] = positioned;
    const serialized = serializeEvents(nextEvents, context.timeSignature);
    if (serialized.error) return result(song, safeCursor, serialized.error);
    // The notation selects attacks by their start. A duration edit must keep
    // selecting this note even when its new end touches the next attack.
    const cursorUnit = action.type === 'step-duration' ? positioned.startUnit : positioned.endUnit;
    return result(writeNotation(song, target, serialized.notation), { cursorUnit }, null, song);
  }

  if (targetIndex === -1) return result(song, safeCursor, null);
  const event = context.events[targetIndex];

  if (action.type === 'cycle-cross-head') {
    if (event.isRest || event.isSlash || event.base === 'w' || event.base === 'h') {
      return result(song, safeCursor, '叉形音頭適用於四分、八分與十六分音符。');
    }
    const nextEvents = [...context.events];
    nextEvents[targetIndex] = {
      ...event,
      crossHead: !event.crossHead ? 'normal' : event.crossHead === 'normal' ? 'upper' : undefined
    };
    const serialized = serializeEvents(nextEvents, context.timeSignature);
    if (serialized.error) return result(song, safeCursor, serialized.error);
    return result(writeNotation(song, target, serialized.notation), safeCursor, null, song);
  }

  if (action.type === 'toggle-dot') {
    if (event.isSlash) return result(song, safeCursor, '/ 不能加附點。');
    if (event.triplet) return result(song, safeCursor, '三連音不能加附點。');
    const token = `${event.base}${event.isRest ? 'r' : event.crossHead === 'upper' ? 'cu' : event.crossHead ? 'c' : ''}${event.dotted ? '' : '.'}${!event.isRest && event.accent ? '^' : ''}${!event.isRest && event.tieAfter ? '~' : ''}`;
    const nextEvent = parseEditableToken(token, context.timeSignature);
    if (!nextEvent) return result(song, safeCursor, '無效的節奏符號。');
    const positionedEvent = positionEvent(nextEvent, event.startUnit);
    const nextBoundary = context.events[targetIndex + 1]?.startUnit ?? context.barUnits;
    if (rhythmUnitsGreater(positionedEvent.endUnit, nextBoundary)) {
      return result(song, safeCursor, '這個位置沒有足夠的節拍空間。');
    }

    const nextEvents = [...context.events];
    nextEvents.splice(targetIndex, 1, positionedEvent);
    const serialized = serializeEvents(nextEvents, context.timeSignature);
    if (serialized.error) return result(song, safeCursor, serialized.error);
    const nextSong = writeNotation(song, target, serialized.notation);
    const nextCursor = sanitizeCursor(
      { cursorUnit: positionedEvent.endUnit },
      getCursorUnitsForNotation(serialized.notation, context.timeSignature)
    );
    return result(nextSong, nextCursor, null, song);
  }

  if (event.isRest || event.isSlash) {
    return result(song, safeCursor, action.type === 'toggle-accent'
      ? `${event.isSlash ? '/' : '休止符'}不能加上重音。`
      : `${event.isSlash ? '/' : '休止符'}不能加上連結。`);
  }

  if (action.type === 'toggle-tie' && !event.tieAfter) {
    const notation = parseRhythmNotation(currentNotation, context.timeSignature);
    const index = notation.events.findIndex(item => rhythmUnitsEqual(item.startUnit, event.startUnit));
    const nextBar = rhythmUnitsEqual(event.endUnit, context.barUnits) ? adjacentSongBar(song, context.located, 1)?.bar : undefined;
    const next = notation.events[index + 1] ?? (nextBar?.rhythm
      ? parseRhythmNotation(nextBar.rhythm, getBarTimeSignature(song, nextBar)).events[0] : undefined);
    if (next && !isRhythmTieNote(next)) return result(song, safeCursor, '連結線只能接到緊鄰的音符，不能跨越休止或空拍。');
  }

  const nextEvents = [...context.events];
  nextEvents.splice(targetIndex, 1, {
    ...event,
    accent: action.type === 'toggle-accent' ? !event.accent : event.accent,
    tieAfter: action.type === 'toggle-tie' ? !event.tieAfter : event.tieAfter
  });
  const serialized = serializeEvents(nextEvents, context.timeSignature);
  if (serialized.error) return result(song, safeCursor, serialized.error);
  const nextSong = writeNotation(song, target, serialized.notation);
  return result(nextSong, { cursorUnit: event.startUnit }, null, song);
};
