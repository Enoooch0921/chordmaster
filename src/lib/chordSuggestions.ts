import type { Song } from '../types';
import { getNashvilleNumber, isNashville } from '../utils/musicUtils';
import { getSongKeyStates } from './songEditing';
import { TRAILING_CHORD_MODIFIERS, stripChordTimingArrows } from '../utils/chordModifiers';

/** Fallback row when the song has little to learn from: in-key colours the main keys can't reach in one tap. */
export const DIATONIC_WORSHIP_DEGREES = ['1/3', '5/7', '4/6', '6m7', '2m7', '4maj7', '5sus4'] as const;

/** Typical worship-progression moves, keyed by the previous degree (full chord first, then its bare root). */
const COMMON_NEXT: Record<string, string[]> = {
  '1': ['5', '4', '6m', '5/7'],
  '1/3': ['4', '2m', '6m'],
  '2m': ['5', '4', '1/3'],
  '2m7': ['5', '5sus4', '4'],
  '3m': ['4', '6m'],
  '4': ['5', '1', '1/3', '2m'],
  '4/6': ['5', '1'],
  '4maj7': ['5', '1'],
  '5': ['1', '6m', '4', '1/3'],
  '5/7': ['6m', '1'],
  '5sus4': ['5', '1'],
  '6m': ['4', '5', '1', '2m'],
  '6m7': ['4', '5', '2m7'],
  '7': ['3m', '1']
};

export const MAX_CHORD_SUGGESTIONS = 8;

export interface ChordSuggestionPosition {
  sectionIndex: number;
  barIndex: number;
  /** How many of the bar's raw chord tokens sit before the cursor. */
  chordsBefore: number;
}

const toDegree = (chord: string, key: string): string | null => {
  // Suggest the harmony only: a push, accent or fermata belongs to that one beat.
  const trimmed = stripChordTimingArrows(chord.trim().replace(TRAILING_CHORD_MODIFIERS, '')).trim();
  if (!trimmed || trimmed === '%' || trimmed === '/' || /^N\.?C\.?$/i.test(trimmed)
    || /^\|\d*\|$/.test(trimmed) || /^0(?:_|h|w)?$/i.test(trimmed)) return null;
  const degree = isNashville(trimmed) ? trimmed : getNashvilleNumber(trimmed, key as never);
  return isNashville(degree) ? degree : null;
};

const bareRoot = (degree: string) => degree.match(/^[b#]?[1-7]m?/)?.[0] ?? degree;

const ranked = (counts: Map<string, number>) => [...counts.entries()]
  .sort((a, b) => b[1] - a[1])
  .map(([degree]) => degree);

/**
 * Degrees to offer above the chord keyboard: what usually follows the previous
 * chord (in this song, then common progressions), then this song's chords by use,
 * then the generic in-key row.
 */
export function getChordSuggestionDegrees(song: Song, position: ChordSuggestionPosition | null): string[] {
  const keys = getSongKeyStates(song);
  const frequency = new Map<string, number>();
  const transitions = new Map<string, Map<string, number>>();
  let previous: string | null = null;
  let previousAtCursor: string | null = null;

  song.sections.forEach((section, sectionIndex) => {
    section.bars.forEach((bar, barIndex) => {
      const key = keys.barActiveKeys[sectionIndex]?.[barIndex] ?? keys.sectionActiveKeys[sectionIndex] ?? song.originalKey;
      bar.chords.forEach((chord, rawIndex) => {
        if (position && sectionIndex === position.sectionIndex && barIndex === position.barIndex && rawIndex === position.chordsBefore) {
          previousAtCursor = previous;
        }
        const degree = toDegree(chord, key);
        if (!degree) return;
        frequency.set(degree, (frequency.get(degree) ?? 0) + 1);
        if (previous && previous !== degree) {
          const next = transitions.get(previous) ?? new Map<string, number>();
          next.set(degree, (next.get(degree) ?? 0) + 1);
          transitions.set(previous, next);
        }
        previous = degree;
      });
      // Cursor past the bar's last token (an empty slot): the previous chord is whatever came last.
      if (position && sectionIndex === position.sectionIndex && barIndex === position.barIndex
        && position.chordsBefore >= bar.chords.length) previousAtCursor = previous;
    });
  });

  const result: string[] = [];
  const add = (degree: string) => {
    if (result.length < MAX_CHORD_SUGGESTIONS && !result.includes(degree)) result.push(degree);
  };
  const prior: string | null = previousAtCursor;
  if (prior) {
    const learned = ranked(transitions.get(prior) ?? new Map()).slice(0, 3);
    learned.forEach(add);
    const common = COMMON_NEXT[prior] ?? COMMON_NEXT[bareRoot(prior)] ?? [];
    for (const degree of common) {
      if (result.length >= 4) break;
      if (degree !== prior) add(degree);
    }
  }
  ranked(frequency).forEach(add);
  DIATONIC_WORSHIP_DEGREES.forEach(add);
  return result;
}
