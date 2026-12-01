import { Key } from '../types';
import { parseTimeSignature } from './rhythmUtils';

export type JianpuDuration = 'quarter' | 'eighth' | 'sixteenth';
/**
 * Signed octave shift relative to the middle octave: 0 = mid, +n = n octaves up,
 * -n = n octaves down. Stored/rendered without a hard cap so fixed-do (absolute)
 * charts can round-trip multiple octaves; the relative side is clamped to ±2 via
 * `clampRelativeOctave` (see `absoluteJianpuPartsToRelative` and the editor).
 */
export type JianpuOctave = number;
export type JianpuAccidental = '' | '#' | 'b';

/** Relative jianpu notation shows at most 2 octave dots above/below a digit. */
export const MAX_RELATIVE_OCTAVE_SHIFT = 2;

export const clampRelativeOctave = (shift: number): JianpuOctave =>
  Math.max(-MAX_RELATIVE_OCTAVE_SHIFT, Math.min(MAX_RELATIVE_OCTAVE_SHIFT, Math.trunc(shift)));

export interface JianpuInputMode {
  duration: JianpuDuration;
  octave: JianpuOctave;
  dotted: boolean;
  triplet: boolean;
  accidental: JianpuAccidental;
}

export interface JianpuGraceNote {
  pitch: string;
  accidental: string;
  octave: JianpuOctave;
}

export interface JianpuNoteRange {
  /** Unmetered ornament attached to this principal note. */
  grace?: JianpuGraceNote;
  /** Ordered multi-note ornament; the first pitch is also exposed as `grace`. */
  graceNotes?: JianpuGraceNote[];
  start: number;
  end: number;
  text: string;
  accidental: string;
  pitch: string;
  dotted: boolean;
  triplet: boolean;
  slurStart: boolean;
  slurEnd: boolean;
  /** Postfix ! is an accent on this sounded note, with no timing change. */
  accent?: boolean;
  /** Square brackets mark phrase arcs independently of parenthesized ties. */
  phraseStartCount?: number;
  phraseEndCount?: number;
  duration: JianpuDuration;
  octave: JianpuOctave;
}

export interface JianpuPlaceholderRange {
  start: number;
  end: number;
  text: string;
  duration: JianpuDuration;
  dotted: boolean;
  triplet: boolean;
  /** Exact duration in sixteenth units, including editing gaps. */
  units: number;
}

const JIANPU_NOTE_REGEX = /[\[(]*(?:\{\s*(?:[#b]?[1-7][',]*\s*)+\})?[#b^_=]*[+-]?[0-7-][',]*[=_]*t?\.*!?[\])]*/g;
const JIANPU_NOTE_CORE_REGEX = /^([#b^_=]*)([+-]?)([0-7-])([',]*)([=_]*)(t?)(\.*)(!?)$/;
const JIANPU_PLACEHOLDER_REGEX = /[qesQESxy]/g;
const PLACEHOLDER_MAP: Record<string, { duration: JianpuDuration; dotted: boolean; triplet: boolean; units?: number }> = {
  q: { duration: 'quarter', dotted: false, triplet: false },
  e: { duration: 'eighth', dotted: false, triplet: false },
  s: { duration: 'sixteenth', dotted: false, triplet: false },
  Q: { duration: 'quarter', dotted: true, triplet: false },
  E: { duration: 'eighth', dotted: true, triplet: false },
  S: { duration: 'sixteenth', dotted: true, triplet: false },
  x: { duration: 'sixteenth', dotted: false, triplet: true },
  // A third of a sixteenth left when toggling one ordinary sixteenth.
  y: { duration: 'sixteenth', dotted: false, triplet: true, units: 1 / 3 }
};

const RELATIVE_MAJOR_SCALE_OFFSETS: Record<'1' | '2' | '3' | '4' | '5' | '6' | '7', number> = {
  '1': 0,
  '2': 2,
  '3': 4,
  '4': 5,
  '5': 7,
  '6': 9,
  '7': 11
};

const KEY_TO_SEMITONE_INDEX: Record<Key, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  Bb: 10,
  B: 11
};

const FLAT_KEYS = new Set<Key>(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb']);

const FIXED_DO_SHARP_MAP = [
  { pitch: '1', accidental: '' },
  { pitch: '1', accidental: '#' },
  { pitch: '2', accidental: '' },
  { pitch: '2', accidental: '#' },
  { pitch: '3', accidental: '' },
  { pitch: '4', accidental: '' },
  { pitch: '4', accidental: '#' },
  { pitch: '5', accidental: '' },
  { pitch: '5', accidental: '#' },
  { pitch: '6', accidental: '' },
  { pitch: '6', accidental: '#' },
  { pitch: '7', accidental: '' }
] as const;

const FIXED_DO_FLAT_MAP = [
  { pitch: '1', accidental: '' },
  { pitch: '2', accidental: 'b' },
  { pitch: '2', accidental: '' },
  { pitch: '3', accidental: 'b' },
  { pitch: '3', accidental: '' },
  { pitch: '4', accidental: '' },
  { pitch: '5', accidental: 'b' },
  { pitch: '5', accidental: '' },
  { pitch: '6', accidental: 'b' },
  { pitch: '6', accidental: '' },
  { pitch: '7', accidental: 'b' },
  { pitch: '7', accidental: '' }
] as const;

const DURATION_MARKERS: Record<JianpuDuration, string> = {
  quarter: '',
  eighth: '_',
  sixteenth: '='
};

export function getJianpuDurationUnits(duration: JianpuDuration, dotted = false, triplet = false): number {
  const baseUnits = duration === 'quarter'
    ? 4
    : duration === 'eighth'
      ? 2
      : 1;

  if (triplet) {
    return (baseUnits * 2) / 3;
  }

  return baseUnits + (dotted ? baseUnits / 2 : 0);
}

export function applyJianpuAutoDurationShorthand(
  notes: JianpuNoteRange[],
  slotCount = notes.length,
  hasExplicitGrid = false,
  tokenCapacityUnits = 4
): JianpuNoteRange[] {
  if (notes.length === 0) return notes;
  if (hasExplicitGrid) return notes;

  // A triplet marker specifies timing even when its base value is a quarter.
  const hasExplicitDurations = notes.some((note) => note.duration !== 'quarter' || note.triplet);
  if (hasExplicitDurations) return notes;

  const unitsPerNote = slotCount > 0 ? tokenCapacityUnits / slotCount : 4;
  if (unitsPerNote >= 4) return notes;
  if (unitsPerNote >= 2) {
    return notes.map((note) => ({ ...note, duration: 'eighth' as const }));
  }
  return notes.map((note) => ({ ...note, duration: 'sixteenth' as const }));
}

function getOctaveFromParts(prefix: string, octaveMarks: string): JianpuOctave {
  // Count the octave dots so multi-octave (absolute) notation survives parsing;
  // relative clamping happens later, not here.
  const normalized = `${prefix === '+' ? "'" : prefix === '-' ? ',' : ''}${octaveMarks}`;
  const highs = (normalized.match(/'/g) ?? []).length;
  const lows = (normalized.match(/,/g) ?? []).length;
  return highs - lows;
}

function getDurationFromParts(durationMarks: string): JianpuDuration {
  if (durationMarks.includes('=')) return 'sixteenth';
  if (durationMarks.includes('_')) return 'eighth';
  return 'quarter';
}

function buildOctaveMarks(octave: JianpuOctave, pitch: string): string {
  // `octave` is the signed shift, so this is the same as the absolute builder.
  return buildAbsoluteOctaveMarks(octave, pitch);
}

function buildAccidentalPrefix(accidental: string, pitch: string): string {
  if (pitch === '0' || pitch === '-') return '';
  return accidental;
}

function buildAbsoluteOctaveMarks(octaveShift: number, pitch: string): string {
  if (pitch === '0' || pitch === '-') return '';
  if (octaveShift > 0) return "'".repeat(octaveShift);
  if (octaveShift < 0) return ",".repeat(Math.abs(octaveShift));
  return '';
}

export function splitJianpuTokens(value: string): string[] {
  return value.match(/(?:\{[^}]*\}|[^\s{}])+/g) ?? [];
}

export function getCanonicalJianpuBeatTokens(notation: string | undefined, timeSignature: string): string[] {
  const { beats } = parseTimeSignature(timeSignature);
  const normalized = notation?.replace(/\s+/g, ' ').trim() || '';
  const rawTokens = normalized.includes('|')
    ? normalized.split('|').map((token) => token.trim())
    : normalized
      ? splitJianpuTokens(normalized)
      : [];

  return Array.from({ length: beats }, (_, index) => rawTokens[index] || '');
}

export function serializeJianpuBeatTokens(tokens: string[], trimTrailingEmpty = false): string {
  if (!trimTrailingEmpty) {
    return tokens.join(' | ');
  }

  const lastNonEmptyIndex = tokens.reduce((last, token, index) => (token.trim() ? index : last), -1);
  if (lastNonEmptyIndex === -1) return '';
  return tokens.slice(0, lastNonEmptyIndex + 1).join(' | ');
}

export function getCanonicalJianpuNotation(
  notation: string | undefined,
  timeSignature: string,
  trimTrailingEmpty = false
): string {
  return serializeJianpuBeatTokens(getCanonicalJianpuBeatTokens(notation, timeSignature), trimTrailingEmpty);
}

export function findJianpuNoteRanges(value: string): JianpuNoteRange[] {
  return Array.from(value.matchAll(JIANPU_NOTE_REGEX))
    .map((match) => {
      const text = match[0];
      const graceText = text.match(/\{([^}]*)\}/)?.[1] ?? '';
      const graceNotes = Array.from(graceText.matchAll(/([#b]?)([1-7])([',]*)/g))
        .map((match) => ({ accidental: match[1], pitch: match[2], octave: getOctaveFromParts('', match[3]) }));
      const core = text.replace(/[()[\]]/g, '').replace(/\{[^}]*\}/, '');
      const parsed = core.match(JIANPU_NOTE_CORE_REGEX);
      if (!parsed) return null;

      const [, accidental, octavePrefix, pitch, octaveMarks, durationMarks, tripletMarker, dots, accent] = parsed;
      const triplet = Boolean(tripletMarker);

      return {
        start: match.index || 0,
        end: (match.index || 0) + text.length,
        text,
        ...(graceNotes.length && /^[1-7]$/.test(pitch) ? {
          grace: graceNotes[0],
          ...(graceNotes.length > 1 ? { graceNotes } : {})
        } : {}),
        accidental,
        pitch,
        dotted: !triplet && dots.length > 0,
        triplet,
        slurStart: /^[\[(]*\(/.test(text),
        slurEnd: /\)[\])]*$/.test(text),
        ...(accent && /^[1-7]$/.test(pitch) ? { accent: true } : {}),
        ...(text.includes('[') ? { phraseStartCount: text.match(/\[/g)!.length } : {}),
        ...(text.includes(']') ? { phraseEndCount: text.match(/\]/g)!.length } : {}),
        duration: getDurationFromParts(durationMarks),
        octave: getOctaveFromParts(octavePrefix, octaveMarks)
      };
    })
    .filter((note): note is JianpuNoteRange => Boolean(note));
}

export function findJianpuPlaceholderRanges(value: string): JianpuPlaceholderRange[] {
  return Array.from(value.matchAll(JIANPU_PLACEHOLDER_REGEX))
    .map((match) => {
      const text = match[0];
      const mapped = PLACEHOLDER_MAP[text];
      if (!mapped) return null;

      return {
        start: match.index || 0,
        end: (match.index || 0) + text.length,
        text,
        duration: mapped.duration,
        dotted: mapped.dotted,
        triplet: mapped.triplet,
        units: mapped.units ?? getJianpuDurationUnits(mapped.duration, mapped.dotted, mapped.triplet)
      };
    })
    .filter((placeholder): placeholder is JianpuPlaceholderRange => Boolean(placeholder));
}

interface JianpuTieSegment<T> {
  type: 'pair' | 'self' | 'incoming' | 'outgoing';
  start?: T;
  end?: T;
}

export interface JianpuPhraseSegment<T> extends JianpuTieSegment<T> {
  depth: number;
  /** Index of the phrase already open at this bar's left edge. */
  incomingIndex?: number;
}

/** Phrases have their own stack; a tie inside a phrase cannot close it. */
export function getJianpuPhraseSegments<T extends Pick<JianpuNoteRange, 'phraseStartCount' | 'phraseEndCount'>>(
  notes: T[], incomingCount = 0
): JianpuPhraseSegment<T>[] {
  const segments: JianpuPhraseSegment<T>[] = [];
  const stack: Array<{ start?: T; depth: number; incomingIndex?: number }> =
    Array.from({ length: incomingCount }, (_, index) => ({ depth: index, incomingIndex: index }));
  for (const note of notes) {
    let starts = note.phraseStartCount ?? 0;
    let ends = note.phraseEndCount ?? 0;
    if (!stack.length && starts && ends) {
      const selfCount = Math.min(starts, ends);
      for (let depth = 0; depth < selfCount; depth++) segments.push({ type: 'self', start: note, end: note, depth });
      starts -= selfCount;
      ends -= selfCount;
    }
    while (ends-- > 0) {
      const open = stack.pop();
      segments.push({ ...open, type: open?.start ? 'pair' : 'incoming', end: note, depth: open?.depth ?? 0 });
    }
    while (starts-- > 0) stack.push({ start: note, depth: stack.length });
  }
  return [...segments, ...stack.map(open => ({ ...open, type: 'outgoing' as const }))];
}

export const getJianpuOpenPhraseCount = (notation: string | undefined, incomingCount = 0): number =>
  notation && (notation.includes('[') || notation.includes(']'))
    ? getJianpuPhraseSegments(findJianpuNoteRanges(notation), incomingCount).filter(segment => segment.type === 'outgoing').length
    : incomingCount;

export function getJianpuTieSegments<T extends Pick<JianpuNoteRange, 'slurStart' | 'slurEnd'>>(
  notes: T[], incoming = false
): JianpuTieSegment<T>[] {
  const segments: JianpuTieSegment<T>[] = [];
  let open = incoming;
  let start: T | undefined;
  for (const note of notes) {
    if (note.slurEnd) {
      if (note.slurStart && !open) {
        segments.push({ type: 'self', start: note, end: note });
        continue;
      }
      segments.push({ type: start ? 'pair' : 'incoming', start, end: note });
      open = false;
      start = undefined;
    }
    if (note.slurStart) {
      open = true;
      start = note;
    }
  }
  if (open) segments.push({ type: 'outgoing', start });
  return segments;
}

export const hasOpenJianpuTie = (notation: string | undefined, incoming = false): boolean =>
  notation && /[()]/.test(notation)
    ? getJianpuTieSegments(findJianpuNoteRanges(notation), incoming).at(-1)?.type === 'outgoing'
    : incoming;

export function findNearestJianpuNoteRange(value: string, caret: number, preferPrevious = false): JianpuNoteRange | null {
  const notes = findJianpuNoteRanges(value);
  if (notes.length === 0) return null;

  const containing = notes.find((note) => caret > note.start && caret < note.end);
  if (containing) return containing;

  const previous = [...notes].reverse().find((note) => note.end <= caret) || null;
  const next = notes.find((note) => note.start >= caret) || null;

  if (preferPrevious) return previous || next;
  if (!previous) return next;
  if (!next) return previous;

  const previousDistance = Math.abs(caret - previous.end);
  const nextDistance = Math.abs(next.start - caret);
  return previousDistance <= nextDistance ? previous : next;
}

export function replaceJianpuRange(value: string, start: number, end: number, replacement: string): string {
  return value.slice(0, start) + replacement + value.slice(end);
}

export function buildJianpuNoteFromMode(pitch: string, mode: JianpuInputMode): string {
  const triplet = mode.triplet;
  return `${buildAccidentalPrefix(mode.accidental, pitch)}${pitch}${buildOctaveMarks(mode.octave, pitch)}${DURATION_MARKERS[mode.duration]}${triplet ? 't' : ''}${mode.dotted && !triplet ? '.' : ''}`;
}

export function buildJianpuPlaceholderFromUnits(units: number): string {
  if (units <= 0.001) return '';
  if (Math.abs(units - Math.round(units)) <= 0.001) {
    return 's'.repeat(Math.round(units));
  }
  let thirdUnits = Math.max(0, Math.round(units * 3));
  let placeholder = '';

  while (thirdUnits > 0) {
    if (thirdUnits >= 12) {
      placeholder += 'q';
      thirdUnits -= 12;
    } else if (thirdUnits >= 6 && thirdUnits - 6 !== 1) {
      placeholder += 'e';
      thirdUnits -= 6;
    } else if (thirdUnits % 3 === 0) {
      placeholder += 's';
      thirdUnits -= 3;
    } else if (thirdUnits === 1) {
      placeholder += 'y';
      thirdUnits -= 1;
    } else {
      placeholder += 'x';
      thirdUnits -= 2;
    }
  }

  return placeholder;
}

export function buildJianpuPlaceholder(duration: JianpuDuration, dotted = false, triplet = false): string {
  return buildJianpuPlaceholderFromUnits(getJianpuDurationUnits(duration, dotted, triplet)) || 's';
}

export function getJianpuGraceNotes(note: Pick<JianpuNoteRange, 'grace' | 'graceNotes'>): JianpuGraceNote[] {
  return note.graceNotes ?? (note.grace ? [note.grace] : []);
}

export function buildJianpuGracePrefix(grace: JianpuGraceNote | JianpuGraceNote[] | undefined): string {
  const notes = Array.isArray(grace) ? grace : grace ? [grace] : [];
  return notes.length ? `{${notes.map((note) => `${buildAccidentalPrefix(note.accidental, note.pitch)}${note.pitch}${buildOctaveMarks(note.octave, note.pitch)}`).join('')}}` : '';
}

export function rebuildJianpuNote(note: JianpuNoteRange, overrides: Partial<Pick<JianpuNoteRange, 'accidental' | 'pitch' | 'dotted' | 'triplet' | 'slurStart' | 'slurEnd' | 'accent' | 'phraseStartCount' | 'phraseEndCount' | 'duration' | 'octave' | 'grace' | 'graceNotes'>>): string {
  const accidental = overrides.accidental ?? note.accidental;
  const pitch = overrides.pitch ?? note.pitch;
  const duration = overrides.duration ?? note.duration;
  const triplet = (overrides.triplet ?? note.triplet);
  const dotted = !triplet && (overrides.dotted ?? note.dotted);
  const slurStart = overrides.slurStart ?? note.slurStart;
  const slurEnd = overrides.slurEnd ?? note.slurEnd;
  const octave = overrides.octave ?? note.octave;
  const accent = /^[1-7]$/.test(pitch) && (overrides.accent ?? note.accent);
  const grace = Object.prototype.hasOwnProperty.call(overrides, 'graceNotes')
    ? overrides.graceNotes
    : Object.prototype.hasOwnProperty.call(overrides, 'grace') ? overrides.grace : getJianpuGraceNotes(note);

  const phraseStarts = overrides.phraseStartCount ?? note.phraseStartCount ?? 0;
  const phraseEnds = overrides.phraseEndCount ?? note.phraseEndCount ?? 0;
  return `${'['.repeat(phraseStarts)}${slurStart ? '(' : ''}${/^[1-7]$/.test(pitch) ? buildJianpuGracePrefix(grace) : ''}${buildAccidentalPrefix(accidental, pitch)}${pitch}${buildOctaveMarks(octave, pitch)}${DURATION_MARKERS[duration]}${triplet ? 't' : ''}${dotted ? '.' : ''}${accent ? '!' : ''}${slurEnd ? ')' : ''}${']'.repeat(phraseEnds)}`;
}

export function jianpuMidi(pitch: string, accidental: string, octave: number, key: Key): number {
  const degree = RELATIVE_MAJOR_SCALE_OFFSETS[pitch as keyof typeof RELATIVE_MAJOR_SCALE_OFFSETS];
  return 60 + KEY_TO_SEMITONE_INDEX[key] + degree + (accidental.includes('b') ? -1 : accidental.includes('#') ? 1 : 0) + octave * 12;
}

export function convertRelativeJianpuToAbsoluteNotation(notation: string | undefined, key: Key): string | undefined {
  if (!notation?.trim() || notation.trim() === '-') {
    return notation;
  }

  const preferFlats = FLAT_KEYS.has(key);
  const noteRanges = findJianpuNoteRanges(notation);

  if (noteRanges.length === 0) {
    return notation;
  }

  let nextNotation = notation;

  [...noteRanges].reverse().forEach((note) => {
    if (!/^[1-7]$/.test(note.pitch)) {
      return;
    }

    const absoluteMidi = jianpuMidi(note.pitch, note.accidental, note.octave, key);
    const semitoneClass = ((absoluteMidi - 60) % 12 + 12) % 12;
    const absoluteOctaveShift = Math.floor((absoluteMidi - 60) / 12);
    const fixedDoNote = (preferFlats ? FIXED_DO_FLAT_MAP : FIXED_DO_SHARP_MAP)[semitoneClass];
    const grace = getJianpuGraceNotes(note).map((graceNote) => convertRelativeJianpuToAbsoluteNotation(`${graceNote.accidental}${graceNote.pitch}${buildOctaveMarks(graceNote.octave, graceNote.pitch)}`, key)).join('');
    const replacement = `${'['.repeat(note.phraseStartCount ?? 0)}${note.slurStart ? '(' : ''}${grace ? `{${grace}}` : ''}${fixedDoNote.accidental}${fixedDoNote.pitch}${buildAbsoluteOctaveMarks(absoluteOctaveShift, fixedDoNote.pitch)}${DURATION_MARKERS[note.duration]}${note.triplet ? 't' : ''}${note.dotted && !note.triplet ? '.' : ''}${note.accent ? '!' : ''}${note.slurEnd ? ')' : ''}${']'.repeat(note.phraseEndCount ?? 0)}`;

    nextNotation = replaceJianpuRange(nextNotation, note.start, note.end, replacement);
  });

  return nextNotation;
}

/**
 * Inverse of `convertRelativeJianpuToAbsoluteNotation` for a single keypad note.
 *
 * When the editor shows absolute (fixed-do, 1=C) jianpu, the number the user taps
 * is an absolute pitch. Storage is always relative (movable-do), so we translate
 * the tapped absolute pitch+accidental+octave back into the relative degree that
 * renders as exactly that absolute note. Round-trips with the forward converter:
 * the absolute display of the returned relative note equals what the user typed.
 *
 * Rests / sustains (`0`, `-`) carry no pitch and pass through untouched.
 */
export function absoluteJianpuPartsToRelative(
  pitch: string,
  accidental: JianpuAccidental,
  octave: JianpuOctave,
  key: Key
): { pitch: string; accidental: JianpuAccidental; octave: JianpuOctave } {
  if (!/^[1-7]$/.test(pitch)) {
    return { pitch, accidental, octave };
  }

  const tonicSemitone = KEY_TO_SEMITONE_INDEX[key];
  // Fixed-do uses the same major-scale offsets as movable-do, with 1 = C.
  const absoluteScaleOffset = RELATIVE_MAJOR_SCALE_OFFSETS[pitch as keyof typeof RELATIVE_MAJOR_SCALE_OFFSETS];
  const accidentalOffset = accidental === 'b' ? -1 : accidental === '#' ? 1 : 0;
  const absoluteOctaveShift = octave * 12;

  const relativeSemitone = absoluteScaleOffset + accidentalOffset + absoluteOctaveShift - tonicSemitone;
  const relativeClass = ((relativeSemitone % 12) + 12) % 12;
  const relativeOctaveShift = Math.floor(relativeSemitone / 12);

  // Spell the relative degree per the user's accidental intent (# stays sharp,
  // b stays flat), falling back to the key's preference for natural input.
  const preferFlats = accidental === 'b'
    ? true
    : accidental === '#'
      ? false
      : FLAT_KEYS.has(key);
  const relativeNote = (preferFlats ? FIXED_DO_FLAT_MAP : FIXED_DO_SHARP_MAP)[relativeClass];

  // Relative notation shows at most ±2 octave dots; clamp the rare out-of-range case.
  const relativeOctave = clampRelativeOctave(relativeOctaveShift);

  return {
    pitch: relativeNote.pitch,
    accidental: relativeNote.accidental as JianpuAccidental,
    octave: relativeOctave
  };
}

// Whole-notation inverse of convertRelativeJianpuToAbsoluteNotation: read each
// note as an absolute (fixed-do) pitch and rewrite it as the relative degree in
// `key`, preserving placeholders, slurs, durations, and dots. Used when the user
// flips the jianpu input mode and wants the on-screen numbers kept (reinterpreted)
// rather than visually shifted.
export function convertAbsoluteJianpuToRelativeNotation(notation: string | undefined, key: Key): string | undefined {
  if (!notation?.trim() || notation.trim() === '-') {
    return notation;
  }

  const noteRanges = findJianpuNoteRanges(notation);
  if (noteRanges.length === 0) {
    return notation;
  }

  let nextNotation = notation;

  [...noteRanges].reverse().forEach((note) => {
    if (!/^[1-7]$/.test(note.pitch)) {
      return;
    }

    const accidental: JianpuAccidental = note.accidental.includes('b')
      ? 'b'
      : note.accidental.includes('#')
        ? '#'
        : '';
    const relative = absoluteJianpuPartsToRelative(note.pitch, accidental, note.octave, key);
    const replacement = rebuildJianpuNote(note, {
      pitch: relative.pitch,
      accidental: relative.accidental,
      octave: relative.octave,
      graceNotes: getJianpuGraceNotes(note).map((grace) => absoluteJianpuPartsToRelative(grace.pitch, (grace.accidental || '') as JianpuAccidental, grace.octave, key))
    });

    nextNotation = replaceJianpuRange(nextNotation, note.start, note.end, replacement);
  });

  return nextNotation;
}
