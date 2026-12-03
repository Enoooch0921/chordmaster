import { expect, it } from 'vitest';
import { parseDirectLetterChord } from './chordSubdivisions';

it.each([
  'GAm', 'gam', 'gambmcm', 'GAmBmCm', 'g/Bam', 'gmaj7am', 'cdimdm', 'cadd9f#m7',
  'csus4g7', 'gbmam', 'c6/9am', 'G Am', 'gamx', 'E6B', 'E6 b',
])('flags a second root in %s', input => {
  expect(parseDirectLetterChord(input)).toBe('multiple');
});

it.each([
  ['g/b', 'G/B'], ['E/ab', 'E/Ab'], ['gmaj7', 'Gmaj7'], ['cadd9', 'Cadd9'], ['cdim', 'Cdim'],
  ['F#m7b5', 'F#m7b5'], ['gbm', 'Gbm'], ['c6/9', 'C6/9'], ['cdi', 'Cdi'], ['g/', 'G/'], ['b6', 'B6'],
  ['E6b', 'E6b'], ['E6b9', 'E6b9'], ['F#m7b', 'F#m7b'], ['G7#', 'G7#'],
])('normalizes %s as a single chord or partial entry', (input, chord) => {
  expect(parseDirectLetterChord(input)).toEqual({ chord });
});

it.each(['13', '5/6m'])('leaves numeric chord input %s to the existing normalizer', input => {
  expect(parseDirectLetterChord(input)).toBeNull();
});
