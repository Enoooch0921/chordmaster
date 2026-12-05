import { expect, it } from 'vitest';
import type { Bar, Song } from '../types';
import { DIATONIC_WORSHIP_DEGREES, getChordSuggestionDegrees } from './chordSuggestions';

const score = (bars: Bar[], extra?: Partial<Song>): Song => ({
  title: '', originalKey: 'C', currentKey: 'C', timeSignature: '4/4', tempo: 120,
  sections: [{ id: 'v', title: 'Verse', bars: bars.map((bar, i) => ({ id: String(i), ...bar })) }], ...extra,
});

it('falls back to the in-key row for an empty song', () => {
  expect(getChordSuggestionDegrees(score([{ chords: [] }]), { sectionIndex: 0, barIndex: 0, chordsBefore: 0 }))
    .toEqual([...DIATONIC_WORSHIP_DEGREES]);
});

it('predicts what this song plays after the previous chord, then its most used chords', () => {
  const song = score([
    { chords: ['C'] }, { chords: ['Dm7/F'] }, { chords: ['G'] }, { chords: ['Am'] },
    { chords: ['C'] }, { chords: ['Dm7/F'] }, { chords: ['G'] }, { chords: ['Am'] },
    { chords: ['C'] }, { chords: [] }
  ]);
  const degrees = getChordSuggestionDegrees(song, { sectionIndex: 0, barIndex: 9, chordsBefore: 0 });
  expect(degrees[0]).toBe('2m7/4');
  // Common follow-ups of 1 fill the predicted group, then the song's own chords.
  expect(degrees.slice(1, 4)).toEqual(['5', '4', '6m']);
  expect(degrees).toContain('2m7/4');
  expect(degrees.length).toBeLessThanOrEqual(8);
});

it('reads chords relative to each bar key after a modulation', () => {
  const song = score([{ chords: ['C'], keyChangeTo: 'D' }, { chords: ['G'] }, { chords: [] }]);
  const degrees = getChordSuggestionDegrees(song, { sectionIndex: 0, barIndex: 2, chordsBefore: 0 });
  // G in D is 4; what usually follows 4 leads.
  expect(degrees[0]).toBe('5');
});

it('uses chords earlier in the same bar as the previous chord', () => {
  const song = score([{ chords: ['G'] }, { chords: ['C'] }, { chords: ['G', '', 'C', ''] }]);
  const degrees = getChordSuggestionDegrees(song, { sectionIndex: 0, barIndex: 2, chordsBefore: 2 });
  expect(degrees[0]).toBe('1');
});

it('suggests the chord without its push, accent or fermata marks', () => {
  const song = score([{ chords: ['A/C#<', 'F#m7<', 'D^', 'E~'] }, { chords: [] }], { originalKey: 'A', currentKey: 'A' });
  const degrees = getChordSuggestionDegrees(song, { sectionIndex: 0, barIndex: 1, chordsBefore: 0 });
  expect(degrees.every(degree => !/[<>‹^~]/.test(degree))).toBe(true);
  expect(degrees).toEqual(expect.arrayContaining(['1/3', '6m7', '4', '5']));
});
