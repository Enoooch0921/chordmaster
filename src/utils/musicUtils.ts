/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Key } from '../types';
import { TRAILING_CHORD_MODIFIERS } from './chordModifiers';

const NOTES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const NOTES_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const KEYS_SHARP = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
const KEYS_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const NOTE_ALIASES: Record<string, string> = {
  Cb: 'B',
  Fb: 'E',
  'E#': 'F',
  'B#': 'C'
};
const NOTE_LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const NATURAL_NOTE_INDEX: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11
};
const MAJOR_KEY_DEGREE_SPELLING: Record<number, { degreeIndex: number; accidental: -1 | 0 | 1 }> = {
  0: { degreeIndex: 0, accidental: 0 },
  1: { degreeIndex: 1, accidental: -1 },
  2: { degreeIndex: 1, accidental: 0 },
  3: { degreeIndex: 2, accidental: -1 },
  4: { degreeIndex: 2, accidental: 0 },
  5: { degreeIndex: 3, accidental: 0 },
  6: { degreeIndex: 3, accidental: 1 },
  7: { degreeIndex: 4, accidental: 0 },
  8: { degreeIndex: 5, accidental: -1 },
  9: { degreeIndex: 5, accidental: 0 },
  10: { degreeIndex: 6, accidental: -1 },
  11: { degreeIndex: 6, accidental: 0 }
};

// Slash bass notes prefer the ascending spelling for the pitch between scale
// degrees 5 and 6 (#5 / e.g. G# in C) instead of b6 / Ab, so an inversion like
// E/G# stays spelled as a chord tone rather than E/Ab.
const BASS_DEGREE_SPELLING: Record<number, { degreeIndex: number; accidental: -1 | 0 | 1 }> = {
  ...MAJOR_KEY_DEGREE_SPELLING,
  8: { degreeIndex: 4, accidental: 1 }
};

export const ALL_KEYS: Key[] = [
  'C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'Bb', 'B'
];

const DEFAULT_SECTION_COLOR = {
  bg: 'bg-indigo-50',
  border: 'border-indigo-100',
  text: 'text-indigo-700',
  accent: 'indigo'
};

const SEQUENTIAL_SECTION_COLORS = [
  {
    bg: 'bg-blue-50',
    border: 'border-blue-100',
    text: 'text-blue-700',
    accent: 'blue'
  },
  {
    bg: 'bg-emerald-50',
    border: 'border-emerald-100',
    text: 'text-emerald-700',
    accent: 'emerald'
  },
  {
    bg: 'bg-amber-50',
    border: 'border-amber-100',
    text: 'text-amber-700',
    accent: 'amber'
  },
  {
    bg: 'bg-rose-50',
    border: 'border-rose-100',
    text: 'text-rose-700',
    accent: 'rose'
  },
  DEFAULT_SECTION_COLOR,
  {
    bg: 'bg-slate-100',
    border: 'border-slate-200',
    text: 'text-slate-600',
    accent: 'slate'
  }
] as const;

function getNoteIndex(note: string): number {
  const normalizedNote = NOTE_ALIASES[note] || note;
  const sharpIndex = NOTES_SHARP.indexOf(normalizedNote);
  if (sharpIndex !== -1) return sharpIndex;
  return NOTES_FLAT.indexOf(normalizedNote);
}

function shouldPreferFlats(key: string): boolean {
  const flatKeys = ['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb'];
  return flatKeys.includes(key);
}

function shouldPreferSharps(key: string): boolean {
  const sharpKeys = ['C', 'C#', 'D', 'E', 'F#', 'G', 'G#', 'A', 'B'];
  return sharpKeys.includes(key);
}

function getNoteFromIndex(index: number, preferFlats: boolean = false): string {
  const normalizedIndex = ((index % 12) + 12) % 12;
  return preferFlats ? NOTES_FLAT[normalizedIndex] : NOTES_SHARP[normalizedIndex];
}

function getKeyFromIndex(index: number, preferFlats: boolean = false): Key {
  const normalizedIndex = ((index % 12) + 12) % 12;
  return (preferFlats ? KEYS_FLAT[normalizedIndex] : KEYS_SHARP[normalizedIndex]) as Key;
}

function getLetterIndex(noteLetter: string): number {
  return NOTE_LETTERS.indexOf(noteLetter);
}

function getNashvilleNumberForNote(note: string, key: Key): string {
  const normalizedNote = NOTE_ALIASES[note] || note;
  const noteMatch = note.match(/^([A-G])([#b]?)/);
  const keyMatch = key.match(/^([A-G])([#b]?)/);
  const noteIndex = getNoteIndex(normalizedNote);
  const keyIndex = getNoteIndex(key);

  if (!noteMatch || !keyMatch || noteIndex === -1 || keyIndex === -1) {
    return '?';
  }

  const noteLetterIndex = getLetterIndex(noteMatch[1]);
  const keyLetterIndex = getLetterIndex(keyMatch[1]);
  if (noteLetterIndex === -1 || keyLetterIndex === -1) {
    return '?';
  }

  const degree = ((noteLetterIndex - keyLetterIndex + 7) % 7) + 1;
  const majorScaleSemitones: Record<number, number> = {
    1: 0,
    2: 2,
    3: 4,
    4: 5,
    5: 7,
    6: 9,
    7: 11
  };

  const actualSemitones = ((noteIndex - keyIndex) % 12 + 12) % 12;
  const expectedSemitones = majorScaleSemitones[degree] ?? 0;
  let accidentalOffset = ((actualSemitones - expectedSemitones) % 12 + 12) % 12;

  if (accidentalOffset > 6) {
    accidentalOffset -= 12;
  }

  if (accidentalOffset === 0) return String(degree);
  if (accidentalOffset === 1) return `#${degree}`;
  if (accidentalOffset === -1) return `b${degree}`;

  const fallbackDegreeMap: Record<number, string> = {
    0: '1',
    1: 'b2',
    2: '2',
    3: 'b3',
    4: '3',
    5: '4',
    6: 'b5',
    7: '5',
    8: 'b6',
    9: '6',
    10: 'b7',
    11: '7'
  };

  return fallbackDegreeMap[actualSemitones] || '?';
}

function shouldPreferFlatsForChordRoot(root: string, targetKey?: Key): boolean {
  if (targetKey) return shouldPreferFlats(targetKey) && !shouldPreferSharps(targetKey);
  if (root.includes('b')) return true;
  if (root.includes('#')) return false;
  return false;
}

function getNoteFromIndexForKey(index: number, key: Key, isBass: boolean = false): string {
  const keyMatch = key.match(/^([A-G])/);
  const keyIndex = getNoteIndex(key);
  if (!keyMatch || keyIndex === -1) {
    return getNoteFromIndex(index, false);
  }

  const normalizedIndex = ((index % 12) + 12) % 12;
  const relativeIndex = ((normalizedIndex - keyIndex) % 12 + 12) % 12;
  const spelling = (isBass ? BASS_DEGREE_SPELLING : MAJOR_KEY_DEGREE_SPELLING)[relativeIndex];
  const keyLetterIndex = getLetterIndex(keyMatch[1]);
  if (!spelling || keyLetterIndex === -1) {
    return getNoteFromIndex(index, shouldPreferFlats(key) && !shouldPreferSharps(key));
  }

  const letter = NOTE_LETTERS[(keyLetterIndex + spelling.degreeIndex) % NOTE_LETTERS.length];
  const naturalIndex = NATURAL_NOTE_INDEX[letter];
  let accidentalOffset = ((normalizedIndex - naturalIndex) % 12 + 12) % 12;
  if (accidentalOffset > 6) {
    accidentalOffset -= 12;
  }

  if (accidentalOffset === -1) return `${letter}b`;
  if (accidentalOffset === 0) return letter;
  if (accidentalOffset === 1) return `${letter}#`;

  return getNoteFromIndex(index, spelling.accidental < 0);
}

/** Only a wrapper around a whole chord; quality parentheses such as C(add9) stay inside. */
export function getParenthesizedChordInner(chord: string): string | null {
  if (!chord.startsWith('(') || !chord.endsWith(')')) return null;
  const inner = chord.slice(1, -1);
  if (!/^(?:[A-G][#b]?|[#b]?[1-7][#b]?)/.test(inner)) return null;
  let depth = 0;
  for (const character of inner) {
    if (character === '(') depth += 1;
    if (character === ')' && --depth < 0) return null;
  }
  return depth === 0 ? inner : null;
}

function parenthesizedChordWithModifiers(chord: string) {
  if (!chord.startsWith('(')) return null;
  const suffix = chord.match(TRAILING_CHORD_MODIFIERS)?.[0] ?? '';
  const inner = getParenthesizedChordInner(chord.slice(0, chord.length - suffix.length));
  return inner ? { inner, suffix } : null;
}

/** Accept the manual half-diminished shorthand without rewriting other qualities. */
export function normalizeChordQualityAliases(chord: string): string {
  return chord.replace(/^(\(?)([A-Ga-g][#b]?|[#b]?[1-7][#b]?)m7-5(?=$|[\/)<>‹^~])/, '$1$2m7b5');
}

export function normalizeChordEnharmonic(chord: string): string {
  if (!chord || chord === '%' || chord === '/') {
    return chord;
  }
  const parenthesized = parenthesizedChordWithModifiers(chord);
  if (parenthesized) return `(${normalizeChordEnharmonic(parenthesized.inner)})${parenthesized.suffix}`;

  if (chord.includes('/')) {
    const [base, bass] = chord.split('/');
    if (!base && bass) {
      return `/${normalizeChordEnharmonic(bass)}`;
    }
    if (base && bass) {
      return `${normalizeChordEnharmonic(base)}/${normalizeChordEnharmonic(bass)}`;
    }
  }

  const match = chord.match(/^([A-G])([#b]?)(.*)$/);
  if (!match) {
    return chord;
  }

  const [, note, accidental, rest] = match;
  const normalizedRoot = NOTE_ALIASES[`${note}${accidental}`] || `${note}${accidental}`;
  return normalizedRoot + rest;
}

export function getTransposeOffset(fromKey: Key, toKey: Key): number {
  const fromIndex = getNoteIndex(fromKey);
  const toIndex = getNoteIndex(toKey);
  if (fromIndex === -1 || toIndex === -1) return 0;
  return toIndex - fromIndex;
}

export function transposeKey(key: Key, steps: number): Key {
  const keyIndex = getNoteIndex(key);
  if (keyIndex === -1) return key;
  const nextIndex = ((keyIndex + steps) % 12 + 12) % 12;
  return getKeyFromIndex(nextIndex, shouldPreferFlats(key) && !shouldPreferSharps(key));
}

export function transposeKeyPreferFlats(key: Key, steps: number): Key {
  const keyIndex = getNoteIndex(key);
  if (keyIndex === -1) return key;
  const nextIndex = ((keyIndex + steps) % 12 + 12) % 12;
  return getKeyFromIndex(nextIndex, true);
}

export function transposeKeyWithPreference(key: Key, steps: number, preferenceKey: Key): Key {
  const keyIndex = getNoteIndex(key);
  if (keyIndex === -1) return key;
  const nextIndex = ((keyIndex + steps) % 12 + 12) % 12;
  const preferFlats = shouldPreferFlats(preferenceKey) && !shouldPreferSharps(preferenceKey);
  return getKeyFromIndex(nextIndex, preferFlats);
}

export function transposeKeyPreservingSpelling(key: Key, steps: number): Key {
  return transposeKeyWithPreference(key, steps, key);
}

export function normalizeKeySpelling(key: Key): Key {
  const keyIndex = getNoteIndex(key);
  if (keyIndex === -1) return key;
  const preferFlats = shouldPreferFlats(key) && !shouldPreferSharps(key);
  return getKeyFromIndex(keyIndex, preferFlats);
}

function parseChordRootAndRest(chord: string): { root: string; rest: string } | null {
  if (!chord) return null;
  const head = chord.length > 1 && (chord[1] === '#' || chord[1] === 'b')
    ? { root: chord.substring(0, 2), rest: chord.substring(2) }
    : { root: chord.substring(0, 1), rest: chord.substring(1) };
  return NOTE_LETTERS.includes(head.root[0]) ? head : null;
}

function transposeBassPreservingChordToneSpelling(
  originalBase: string,
  originalBass: string,
  newBase: string,
  offset: number
): string | null {
  const baseParsed = parseChordRootAndRest(originalBase);
  const bassParsed = parseChordRootAndRest(originalBass);
  const newBaseParsed = parseChordRootAndRest(newBase);
  if (!baseParsed || !bassParsed || !newBaseParsed) return null;

  const baseLetterIdx = NOTE_LETTERS.indexOf(baseParsed.root[0]);
  const bassLetterIdx = NOTE_LETTERS.indexOf(bassParsed.root[0]);
  const newBaseLetterIdx = NOTE_LETTERS.indexOf(newBaseParsed.root[0]);
  if (baseLetterIdx === -1 || bassLetterIdx === -1 || newBaseLetterIdx === -1) return null;

  // Letter distance from the chord root to its bass (0 = root, 2 = a 3rd, 4 = a 5th, ...).
  const letterDistance = (bassLetterIdx - baseLetterIdx + NOTE_LETTERS.length) % NOTE_LETTERS.length;
  const newBassLetter = NOTE_LETTERS[(newBaseLetterIdx + letterDistance) % NOTE_LETTERS.length];
  const naturalIdx = NATURAL_NOTE_INDEX[newBassLetter];
  if (naturalIdx === undefined) return null;

  const bassRootIdx = getNoteIndex(bassParsed.root);
  if (bassRootIdx === -1) return null;
  const targetIdx = ((bassRootIdx + offset) % 12 + 12) % 12;

  let accidental = ((targetIdx - naturalIdx) % 12 + 12) % 12;
  if (accidental > 6) accidental -= 12;

  let newRoot: string;
  if (accidental === -1) newRoot = `${newBassLetter}b`;
  else if (accidental === 0) newRoot = newBassLetter;
  else if (accidental === 1) newRoot = `${newBassLetter}#`;
  else return null; // double accidental — let the existing logic handle it

  return `${newRoot}${bassParsed.rest}`;
}

// Respell a chord root after transposition so that its scale-degree spelling
// intent (relative to the source key) is preserved. G#dim7 in G major is #1dim7,
// so transposed to F it must stay #1dim7 → F#dim7, not the pitch-equivalent
// Gbdim7 (which would read as b2dim7). The letter distance from the source key
// to the root is kept identical against the target key, and only the accidental
// is recomputed from the new pitch. Returns null (caller falls back to the
// pitch-based spelling) for double accidentals or unparseable input.
function transposeRootPreservingDegree(
  root: string,
  offset: number,
  sourceKey: Key,
  targetKey: Key
): string | null {
  const rootMatch = root.match(/^([A-G])([#b]?)$/);
  const sourceKeyMatch = sourceKey.match(/^([A-G])/);
  const targetKeyMatch = targetKey.match(/^([A-G])/);
  if (!rootMatch || !sourceKeyMatch || !targetKeyMatch) return null;

  const rootLetterIdx = NOTE_LETTERS.indexOf(rootMatch[1]);
  const sourceKeyLetterIdx = NOTE_LETTERS.indexOf(sourceKeyMatch[1]);
  const targetKeyLetterIdx = NOTE_LETTERS.indexOf(targetKeyMatch[1]);
  if (rootLetterIdx === -1 || sourceKeyLetterIdx === -1 || targetKeyLetterIdx === -1) return null;

  // Letter distance from the key root to the chord root (0 = tonic, 2 = a 3rd,
  // 4 = a 5th, ...). This encodes the scale degree number we want to preserve.
  const degreeDistance = (rootLetterIdx - sourceKeyLetterIdx + NOTE_LETTERS.length) % NOTE_LETTERS.length;
  const newLetter = NOTE_LETTERS[(targetKeyLetterIdx + degreeDistance) % NOTE_LETTERS.length];
  const naturalIdx = NATURAL_NOTE_INDEX[newLetter];

  const rootIdx = getNoteIndex(root);
  if (rootIdx === -1 || naturalIdx === undefined) return null;
  const targetIdx = ((rootIdx + offset) % 12 + 12) % 12;

  let accidental = ((targetIdx - naturalIdx) % 12 + 12) % 12;
  if (accidental > 6) accidental -= 12;

  if (accidental === -1) return `${newLetter}b`;
  if (accidental === 0) return newLetter;
  if (accidental === 1) return `${newLetter}#`;
  return null; // double accidental — let the pitch-based spelling handle it
}

export function transposeChord(chord: string, offset: number, targetKey?: Key, isBass: boolean = false, sourceKey?: Key): string {
  if (!chord || chord === '%' || chord === '/') return chord;
  const parenthesized = parenthesizedChordWithModifiers(chord);
  if (parenthesized) return `(${transposeChord(parenthesized.inner, offset, targetKey, isBass, sourceKey)})${parenthesized.suffix}`;
  const normalizedOffset = ((offset % 12) + 12) % 12;
  if (normalizedOffset === 0 && !targetKey) {
    return normalizeChordEnharmonic(chord);
  }

  // Handle slash chords like E/G#
  if (chord.includes('/')) {
    const [base, bass] = chord.split('/');
    if (!base && bass) {
      return `/${transposeChord(bass, offset, targetKey, true, sourceKey)}`;
    }
    if (base && bass) {
      const newBase = transposeChord(base, offset, targetKey, false, sourceKey);
      // For a slash chord, the bass note's spelling should mirror its interval
      // letter-distance from the chord root rather than being forced into the
      // target key's degree spelling. E.g. Cm/Eb (Eb = minor 3rd of C, letter
      // distance 2) must stay Cm/Eb in G major — not be respelled as Cm/D#.
      const preservedBass = transposeBassPreservingChordToneSpelling(base, bass, newBase, offset);
      const newBass = preservedBass ?? transposeChord(bass, offset, targetKey, true, sourceKey);
      return `${newBase}/${newBass}`;
    }
  }

  // Extract the root note (e.g., "C#", "Eb", "G")
  let root = '';
  let rest = '';

  if (chord.length > 1 && (chord[1] === '#' || chord[1] === 'b')) {
    root = chord.substring(0, 2);
    rest = chord.substring(2);
  } else {
    root = chord.substring(0, 1);
    rest = chord.substring(1);
  }

  const rootIndex = getNoteIndex(root);
  if (rootIndex === -1) return chord; // Not a valid note, return as is

  // When the source key is known, preserve the chord's scale-degree spelling
  // (so #1 stays #1 and b2 stays b2 across the transposition). Otherwise fall
  // back to the target key's diatonic spelling, or a raw enharmonic guess.
  const degreePreservedRoot = sourceKey && targetKey
    ? transposeRootPreservingDegree(root, offset, sourceKey, targetKey)
    : null;
  const newRoot = degreePreservedRoot
    ?? (targetKey
      ? getNoteFromIndexForKey(rootIndex + offset, targetKey, isBass)
      : getNoteFromIndex(rootIndex + offset, shouldPreferFlatsForChordRoot(root)));
  return degreePreservedRoot ? newRoot + rest : normalizeChordEnharmonic(newRoot + rest);
}

/** Preserve the user's chord spelling when preview does not actually change key. */
export function transposeChordForDisplay(chord: string, offset: number, targetKey: Key, sourceKey?: Key): string {
  const normalizedOffset = ((offset % 12) + 12) % 12;
  return normalizedOffset === 0 && sourceKey === targetKey
    ? chord
    : transposeChord(chord, offset, targetKey, false, sourceKey);
}

function normalizeSequentialSectionToken(title: string): string {
  return title
    .trim()
    .replace(/^[\s([{\uFF08\u3010]+/, '')
    .replace(/[\s)\]}\uFF09\u3011.:：-]+$/, '');
}

function getAlphabeticSequenceIndex(token: string): number | null {
  if (!/^[a-z]+$/i.test(token)) return null;

  return token
    .toUpperCase()
    .split('')
    .reduce((acc, char) => (acc * 26) + (char.charCodeAt(0) - 64), 0) - 1;
}

function getSequentialSectionColor(title: string) {
  const token = normalizeSequentialSectionToken(title);
  if (!token) return null;

  const numericValue = token.match(/^\d+$/) ? Number.parseInt(token, 10) : Number.NaN;
  const alphaValue = Number.isNaN(numericValue) ? getAlphabeticSequenceIndex(token) : null;

  let sequenceIndex: number | null = null;
  if (!Number.isNaN(numericValue)) {
    sequenceIndex = Math.max(0, numericValue - 1);
  } else if (alphaValue !== null && alphaValue >= 0) {
    sequenceIndex = alphaValue;
  }

  if (sequenceIndex === null) return null;
  return SEQUENTIAL_SECTION_COLORS[sequenceIndex % SEQUENTIAL_SECTION_COLORS.length];
}

export function getSectionColor(title: string, useColors: boolean = true) {
  const t = title.toLowerCase();
  const isPreChorus = t.includes('pre-chorus') || t.includes('pre chorus');
  const isPostChorus = t.includes('post-chorus') || t.includes('post chorus');
  const isCountIn = t.includes('count-in') || t.includes('count in') || t.includes('countoff') || t.includes('count-off') || t.includes('count off');
  const isRefrain = t.includes('refrain');
  const isRap = t.includes('rap');
  const isTurnaround = /turn[\s_-]*around/.test(t);
  const isBreakdown = t.includes('breakdown');
  
  if (!useColors) {
    return {
      bg: 'bg-slate-50',
      border: 'border-slate-200',
      text: 'text-slate-600',
      accent: 'indigo'
    };
  }

  if (t.includes('intro') || t.includes('solo') || t.includes('間奏') || t.includes('interlude') || t.includes('outro') || t.includes('instrumental') || t.includes('ending')) {
    return {
      bg: 'bg-slate-100',
      border: 'border-slate-200',
      text: 'text-slate-600',
      accent: 'slate'
    };
  }
  if (isPreChorus) {
    return {
      bg: 'bg-emerald-50',
      border: 'border-emerald-100',
      text: 'text-emerald-700',
      accent: 'emerald'
    };
  }
  if (t.includes('verse')) {
    return {
      bg: 'bg-blue-50',
      border: 'border-blue-100',
      text: 'text-blue-700',
      accent: 'blue'
    };
  }
  if (isRefrain) {
    return {
      bg: 'bg-fuchsia-50',
      border: 'border-fuchsia-100',
      text: 'text-fuchsia-700',
      accent: 'fuchsia'
    };
  }
  if (t.includes('chorus') || isPostChorus) {
    return {
      bg: 'bg-rose-50',
      border: 'border-rose-100',
      text: 'text-rose-700',
      accent: 'rose'
    };
  }
  if (isTurnaround) {
    return {
      bg: 'bg-cyan-50',
      border: 'border-cyan-100',
      text: 'text-cyan-700',
      accent: 'cyan'
    };
  }
  if (isBreakdown) {
    return {
      bg: 'bg-violet-50',
      border: 'border-violet-100',
      text: 'text-violet-700',
      accent: 'violet'
    };
  }
  if (t.includes('bridge')) {
    return {
      bg: 'bg-amber-50',
      border: 'border-amber-100',
      text: 'text-amber-700',
      accent: 'amber'
    };
  }
  if (isCountIn || isRap) {
    return {
      bg: 'bg-indigo-50',
      border: 'border-indigo-100',
      text: 'text-indigo-700',
      accent: 'indigo'
    };
  }

  const sequentialColor = getSequentialSectionColor(title);
  if (sequentialColor) {
    return sequentialColor;
  }

  return DEFAULT_SECTION_COLOR;
}

export function getNashvilleNumber(chord: string, key: Key, isBass: boolean = false): string {
  if (!chord || chord === '%' || chord === '/') return chord;
  const parenthesized = parenthesizedChordWithModifiers(chord);
  if (parenthesized) return `(${getNashvilleNumber(parenthesized.inner, key, isBass)})${parenthesized.suffix}`;

  // Handle slash chords like E/G#
  if (chord.includes('/')) {
    const [base, bass] = chord.split('/');
    if (!base && bass) {
      return `/${getNashvilleNumber(bass, key, true)}`;
    }
    if (base && bass) {
      return `${getNashvilleNumber(base, key, false)}/${getNashvilleNumber(bass, key, true)}`;
    }
  }

  // Extract the root note (e.g., "C#", "Eb", "G")
  let root = '';
  let rest = '';

  if (chord.length > 1 && (chord[1] === '#' || chord[1] === 'b')) {
    root = chord.substring(0, 2);
    rest = chord.substring(2);
  } else {
    root = chord.substring(0, 1);
    rest = chord.substring(1);
  }

  const rootIndex = getNoteIndex(root);
  const keyIndex = getNoteIndex(key);
  if (rootIndex === -1 || keyIndex === -1) return chord;

  const number = getNashvilleNumberForNote(root, key);

  // Nashville numbers often use lowercase 'm' for minor, but we can keep the 'rest' part
  // e.g. Am -> 6m, G7 -> 57
  return number + rest;
}

export function parseNashvilleToChord(input: string, key: Key): string {
  if (!input || input === '%' || input === '/') return input;
  const parenthesized = parenthesizedChordWithModifiers(input);
  if (parenthesized) return `(${parseNashvilleToChord(parenthesized.inner, key)})${parenthesized.suffix}`;

  // Handle slash chords
  if (input.includes('/')) {
    const [base, bass] = input.split('/');
    if (!base && bass) {
      return `/${parseNashvilleToChord(bass, key)}`;
    }
    if (base && bass) {
      return `${parseNashvilleToChord(base, key)}/${parseNashvilleToChord(bass, key)}`;
    }
  }

  // Support both b6dim7 and 6bdim7 styles.
  const match = input.match(/^([b#]?)([1-7])([#b]?)(.*)$/);
  if (!match) return input; // Not a Nashville number, return as is

  const [, prefixAccidental, degreeStr, suffixAccidental, rest] = match;
  const accidental = prefixAccidental || suffixAccidental;
  const degree = parseInt(degreeStr);
  
  // Semitones for major scale degrees
  const majorScaleMap: Record<number, number> = {
    1: 0,
    2: 2,
    3: 4,
    4: 5,
    5: 7,
    6: 9,
    7: 11
  };

  let semitones = majorScaleMap[degree] || 0;
  if (accidental === 'b') semitones -= 1;
  if (accidental === '#') semitones += 1;

  const keyIndex = getNoteIndex(key);
  if (keyIndex === -1) return input;

  // Preserve the accidental intent from Nashville notation:
  // b7 in C should become Bb, not A#; #4 should become F#, not Gb.
  const preferFlats = accidental === 'b'
    ? true
    : accidental === '#'
      ? false
      : ['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb'].includes(key);
  
  const rootLetter = NOTE_LETTERS[(getLetterIndex(key[0]) + degree - 1) % 7];
  const pitch = ((keyIndex + semitones) % 12 + 12) % 12;
  let rootAccidental = (pitch - NATURAL_NOTE_INDEX[rootLetter] + 12) % 12;
  if (rootAccidental > 6) rootAccidental -= 12;
  // Keep the degree's letter: b6 in Ab is Fb, not E (#5). Use a conventional
  // letter name only when this would require an unsupported double accidental.
  const root = Math.abs(rootAccidental) <= 1
    ? rootLetter + (rootAccidental === -1 ? 'b' : rootAccidental === 1 ? '#' : '')
    : getNoteFromIndex(pitch, preferFlats);
  return root + rest;
}

export function isNashville(chord: string): boolean {
  if (!chord || chord === '%' || chord === '/') return false;
  const trimmed = chord.trim();
  const parenthesized = parenthesizedChordWithModifiers(trimmed);
  if (parenthesized) return isNashville(parenthesized.inner);
  return /^([b#]?)([1-7])([#b]?)/.test(trimmed) || /^\/([b#]?)([1-7])([#b]?)/.test(trimmed);
}

export function getPlayKey(targetKey: Key, capo: number): Key {
  const targetIndex = getNoteIndex(targetKey);
  if (targetIndex === -1) return targetKey;

  // Play Key = Target Key - Capo
  const playIndex = (targetIndex - (capo % 12) + 12) % 12;
  const preferFlats = shouldPreferFlats(targetKey);
  return getKeyFromIndex(playIndex, preferFlats);
}

// Open-chord-friendly keys for guitar (C, D, E, G, A shapes).
export const GUITAR_FRIENDLY_KEYS = new Set<Key>(['C', 'D', 'E', 'G', 'A']);

// Smallest capo (0–11) whose play key lands on a guitar-friendly key.
// Smaller capo wins, so it's the easiest playable position for the target key.
export function getSuggestedGuitarCapo(targetKey: Key): number {
  if (GUITAR_FRIENDLY_KEYS.has(targetKey)) {
    return 0;
  }

  for (let capo = 1; capo <= 11; capo += 1) {
    if (GUITAR_FRIENDLY_KEYS.has(getPlayKey(targetKey, capo))) {
      return capo;
    }
  }

  return 0;
}
export function displayHarmony(chord: string, offset: number, playKey: Key, numbers: boolean, writtenKey?: Key) {
  if (numbers && writtenKey) return isNashville(chord) ? chord : getNashvilleNumber(chord, writtenKey);
  const transposed = transposeChordForDisplay(chord, offset, playKey, writtenKey);
  return numbers ? isNashville(transposed) ? transposed : getNashvilleNumber(transposed, playKey)
    : isNashville(transposed) ? parseNashvilleToChord(transposed, playKey) : transposed;
}
