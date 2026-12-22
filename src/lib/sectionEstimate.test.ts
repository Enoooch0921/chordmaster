import { expect, it } from 'vitest';
import type { Bar, Song } from '../types';
import { buildSectionRoute, estimateMarkers } from './sectionEstimate';

const bars = (count: number, extra: Record<number, Partial<Bar>> = {}): Bar[] =>
  Array.from({ length: count }, (_, i) => ({ id: `b${i}`, chords: ['1'], ...extra[i] }));
const make = (sections: Array<[string, Bar[]]>, extra: Partial<Song> = {}) => ({
  id: 's', title: 'S', originalKey: 'C', currentKey: 'C', tempo: 60, timeSignature: '4/4', ...extra,
  sections: sections.map(([title, list], i) => ({ id: `s${i}`, title, bars: list }))
} as unknown as Song);
const times = (song: Song, bpm?: number) => buildSectionRoute(song, bpm)?.visits.map(visit => [visit.label, visit.start]);
const mark = (visit: number, label: string, time: number) => ({ id: `m${visit}`, label, time, visit });

it('walks bars, meters and tempo changes in written order', () => {
  const song = make([['Intro', bars(2)], ['Verse', bars(4, { 1: { timeSignature: '2/4', partialMeasure: true } })], ['Chorus', bars(2, { 0: { tempo: 120 } })], ['Outro', bars(1)]]);
  expect(times(song)).toEqual([['Intro', 0], ['Verse', 8], ['Chorus', 22], ['Outro', 26]]);
});

it('takes repeats with endings when there is no song map', () => {
  const song = make([['Verse', bars(4, { 0: { repeatStart: true }, 2: { ending: '1', repeatEnd: true }, 3: { ending: '2' } })], ['Chorus', bars(2)]]);
  // 1 2 3(1st) | 1 2 4(2nd) = 6 bars.
  expect(times(song)).toEqual([['Verse', 0], ['Chorus', 24]]);
});

it('follows the song map, with the setlist version first', () => {
  const sections: Array<[string, Bar[]]> = [['Verse', bars(2)], ['Chorus', bars(4)]];
  const songMap = [{ label: 'Verse', repeats: 1 }, { label: 'Chorus', repeats: 2 }, { label: 'Verse', repeats: 1 }];
  expect(times(make(sections, { songMap }))).toEqual([['Verse', 0], ['Chorus', 8], ['Chorus', 24], ['Verse', 40]]);
  expect(times(make(sections, { songMap, setlistSongMap: [{ label: 'Chorus', repeats: 1 }, { label: 'Verse', repeats: 1 }] })))
    .toEqual([['Chorus', 0], ['Verse', 16]]);
});

it('follows D.S. al Coda', () => {
  const song = make([['Verse', bars(2, { 0: { leftMarker: 'segno' }, 1: { rightMarker: 'coda' } })], ['Chorus', bars(2, { 1: { rightMarker: 'ds-al-coda' as Bar['rightMarker'] } })], ['Ending', bars(1, { 0: { leftMarker: 'coda' } })]]);
  expect(times(song)?.map(([label]) => label)).toEqual(['Verse', 'Chorus', 'Verse', 'Ending']);
});

it('does not invent lengths for free time or an unknown meter', () => {
  const free = make([['Intro', bars(1)], ['Verse', bars(1)], ['Free', bars(1, { 0: { unmeteredChordLines: [['C', 'G']] } })], ['Chorus', bars(1)]]);
  expect(times(free)?.map(([label]) => label)).toEqual(['Intro', 'Verse']);
  expect(buildSectionRoute(make([['A', bars(1)], ['B', bars(1)]], { timeSignatureUnspecified: true }), 60)).toBeNull();
});

it('uses unreadable chords only for their bar length', () => {
  expect(times(make([['Verse', bars(2, { 0: { chords: ['??'] }, 1: { chordTimingUnspecified: true } })], ['Chorus', bars(1)]]))).toEqual([['Verse', 0], ['Chorus', 8]]);
});

it('stretches between marks and keeps the reference tempo outside them', () => {
  const route = buildSectionRoute(make([['A', bars(4)], ['B', bars(4)], ['C', bars(4)], ['D', bars(4)]]), 120)!;
  const place = (marks: ReturnType<typeof mark>[], skipped: number[] = [], duration = 300) => estimateMarkers(route, marks, skipped, duration).map(({ label, time }) => [label, time]);
  expect(route.scale).toBe(0.5);
  expect(place([mark(1, 'B', 20)])).toEqual([['A', 12], ['C', 28], ['D', 36]]);
  expect(place([mark(0, 'A', 10), mark(2, 'C', 30)])).toEqual([['B', 20], ['D', 38]]);
  expect(place([mark(1, 'B', 4)])).toEqual([['C', 12], ['D', 20]]);
  expect(place([mark(0, 'A', 0)], [1], 20)).toEqual([['C', 16]]);
  // A chart edit that moved the section makes the old position unusable.
  expect(place([mark(1, 'Outro', 20)])).toEqual([]);
});

it('needs two marks when no tempo is known', () => {
  const route = buildSectionRoute(make([['A', bars(2)], ['B', bars(2)], ['C', bars(2)]], { tempo: undefined }), undefined)!;
  expect(route.scale).toBeNull();
  expect(estimateMarkers(route, [mark(0, 'A', 5)], [], 100)).toEqual([]);
  expect(estimateMarkers(route, [mark(0, 'A', 5), mark(1, 'B', 15)], [], 100).map(item => item.time)).toEqual([25]);
});
