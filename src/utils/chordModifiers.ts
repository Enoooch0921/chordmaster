export const QUARTER_BEAT_PUSH = '‹';
export const CHORD_TIMING_ARROW = /[<>‹]/;
export const TRAILING_CHORD_MODIFIERS = /[<>‹^~]+$/;

export type ChordTimingArrowMarker = '<' | '>' | typeof QUARTER_BEAT_PUSH;
export type ChordModifier = ChordTimingArrowMarker | '^' | '~';

export function stripChordTimingArrows(chord: string) {
  return chord.replace(/[<>‹]/g, '');
}

export function toggleChordModifier(chord: string, modifier: ChordModifier) {
  const modifiers = chord.match(TRAILING_CHORD_MODIFIERS)?.[0] ?? '';
  const clean = chord.slice(0, chord.length - modifiers.length);
  if (!CHORD_TIMING_ARROW.test(modifier)) {
    return modifiers.includes(modifier) ? clean + modifiers.replaceAll(modifier, '') : chord + modifier;
  }

  // A historical chart can put its arrow inside the whole-chord parentheses.
  const inner = clean.startsWith('(') ? clean.match(/[<>‹^~]+(?=\)$)/)?.[0] ?? '' : '';
  const base = inner ? clean.slice(0, -inner.length - 1) + stripChordTimingArrows(inner) + ')' : clean;
  const active = (modifiers + inner).includes(modifier);
  return base + stripChordTimingArrows(modifiers) + (active ? '' : modifier);
}
