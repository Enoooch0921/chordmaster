import { expect, it } from 'vitest';
import type { Song, Bar } from '../types';
import { auditionBeats, buildChordAudition } from './chordAudition';
import { resolveAuditionChord } from './auditionChords';
import { QUARTER_BEAT_PUSH } from '../utils/chordModifiers';

const score = (bars: Bar[], extra?: Partial<Song>): Song => ({
  title: '', originalKey: 'C', currentKey: 'C', timeSignature: '4/4', tempo: 120,
  sections: [{ id: 'v', title: 'Verse', bars: bars.map((bar, i) => ({ id: String(i), ...bar })) }], ...extra,
});
const target = { sectionId: 'v', barId: '0', slotIndex: 0 };
it('plays a quarter-beat push at 1a without moving the second written beat', () => {
  const source = score([{ chords: ['Dsus4', `D${QUARTER_BEAT_PUSH}`, '', ''] }], { originalKey: 'D', currentKey: 'D' });
  const plan = buildChordAudition(source, target, 'bar');
  expect(plan.sounds.map(sound => [sound.start, sound.end])).toEqual([[0, .375], [.375, 2]]);
  expect([...auditionBeats(plan.bars)].map(beat => beat.at)).toEqual([0, .5, 1, 1.5]);
  expect(buildChordAudition(source, { ...target, slotIndex: 1 }, 'chord').sounds[0].notes).toEqual(plan.sounds[1].notes);
});

it('anticipates a quarter of a /8 beat across a barline in continuous audition', () => {
  const source = score([{ chords: ['C'] }, { chords: [`G${QUARTER_BEAT_PUSH}`] }], { timeSignature: '6/8' });
  expect(buildChordAudition(source, target, 'song').sounds.map(sound => sound.start)).toEqual([0, 1.4375]);
});
it('continues through a 2 chord with a slash bass and plays its added second in concert pitch', () => {
  const song = score([{ chords: ['Am7'] }, { chords: ['G2/B'] }, { chords: ['C'] }], { originalKey: 'G', currentKey: 'G' });
  const plan = buildChordAudition(song, target, 'song');
  expect(plan.issue).toBeUndefined();
  expect(plan.sounds.map(sound => sound.start)).toEqual([0, 2, 4]);
  expect(plan.sounds[1].notes).toEqual([47, 55, 57, 59, 62]);
  for (const token of ['G2/B', 'G 2/ B', 'G2 / B']) {
    expect(resolveAuditionChord(token, 'G', 'A', false)).toEqual({ notes: [49, 57, 59, 61, 64] });
  }
  expect(resolveAuditionChord('C2', 'C', 'C', false)).toEqual(resolveAuditionChord('Cadd2', 'C', 'C', false));
  expect(resolveAuditionChord('2', 'G', 'G', false)).toEqual(resolveAuditionChord('A', 'G', 'G', false));
  expect(resolveAuditionChord('G C/ B', 'G', 'G', false)).toEqual({ issue: 'unsupported', token: 'G C/ B' });
});

it('holds across blank bars without reattacking, and inherits either the harmony or the preceding rest at a new start', () => {
  const song = score([{ chords: ['F'] }, { chords: [] }, { chords: ['',''] }, { chords: ['Dm', 'N.C.'] }, { chords: [] }]);
  const full = buildChordAudition(song, target, 'song');
  expect(full.sounds.map(({start, end}) => [start, end])).toEqual([[0, 6], [6, 7]]);
  expect([...auditionBeats(full.bars)]).toHaveLength(20);
  const blank = { ...target, barId: '1' };
  expect(buildChordAudition(song, blank, 'bar').sounds).toEqual([{ ...full.sounds[0], end: 2 }]);
  expect(buildChordAudition(song, blank, 'chord').sounds[0].notes).toEqual(full.sounds[0].notes);
  expect(buildChordAudition(song, { ...target, barId: '4' }, 'bar').sounds).toEqual([]);
  expect(buildChordAudition(score([{ chords: [] }]), target, 'bar').sounds).toEqual([]);
});

it('includes the pickup melody before bar one only when the excerpt starts there with melody enabled', () => {
  const song = score([{ chords: ['C'], riff: '1' }, { chords: ['G'] }],
    { currentKey: 'D', capo: 2, pickup: { timeSignature: '1/4', riff: '5_6_' } });
  for (const range of ['bar', 'section', 'song'] as const) {
    const plan = buildChordAudition(song, target, range);
    expect(plan.bars[0]).toMatchObject({ pickup: true, start: 0, end: .5 });
    expect(plan.bars[1].start).toBe(.5);
    expect(plan.sounds.filter(n => n.voice === 'melody').map(n => [n.start,n.end,n.notes[0]]))
      .toEqual([[0,.25,69],[.25,.5,71],[.5,1,62]]);
    expect([...auditionBeats(plan.bars)].slice(0,2)).toEqual([{at:0,accent:false},{at:.5,accent:true}]);
    expect(buildChordAudition(song, target, range, false).bars[0].barId).toBe('0');
  }
  expect(buildChordAudition(song, {...target,slotIndex:1}, 'song').bars[0].pickup).toBeUndefined();
  expect(buildChordAudition(song, {...target,barId:'1'}, 'bar').bars[0].pickup).toBeUndefined();
  expect(buildChordAudition(song, target, 'chord').sounds).toHaveLength(1);
  const legacy = {...song,pickup:{riff:' | | | 5_6_'}};
  expect(buildChordAudition(legacy,target,'song').bars[0].end).toBe(.5);
  expect(buildChordAudition({...song,pickup:{timeSignature:'1/4',riff:'0'}},target,'song').bars[0].pickup).toBeUndefined();
});
it('plays through the printed section occurrences to the end, with the correct melody from a mid-beat start', () => {
  const verse = { id: 'v', title: 'Verse', bars: [{ id: '0', chords: ['C'], riff: '1 | 2_3_ | 0 | 5' }] };
  const song = score([], { currentKey: 'D', capo: 2, sections: [
    verse,
    { id: 'b', title: 'Bridge', keyChangeTo: 'F', bars: [{ id: '0', chords: ['1'], riff: "1 | - | #4'", timeSignature: '3/4', tempo: 60 }] },
    verse,
  ] });
  const from = { ...target, slotIndex: 1, offset: .5 };
  const plan = buildChordAudition(song, from, 'song');
  expect(plan.bars.map(b => [b.sectionId, b.sectionOccurrence])).toEqual([['v',0],['b',0],['v',1]]);
  expect(plan.bars.map(b => b.start)).toEqual([0,1.25,4.25]);
  const lead = plan.sounds.filter(n => n.voice === 'melody');
  expect(lead.slice(0,4).map(n => [n.start,n.end,n.notes[0]])).toEqual([
    [0,.25,66],[.75,1.25,69],[1.25,3.25,67],[3.25,4.25,85]
  ]);
  expect(buildChordAudition(song, from, 'section').bars).toHaveLength(1);
  expect(buildChordAudition(song, { ...target, sectionOccurrence: 1 }, 'song').bars).toHaveLength(1);
  expect(buildChordAudition(song, target, 'chord').sounds.some(n => n.voice === 'melody')).toBe(false);
});

it('plays ties, grace notes and triplets while preserving the timing of the main jianpu voice', () => {
  const song = score([{chords:['C'], riff: '0 | e3_ | {12}5 | (6', riffVoices: [{id:'low', label:'Bass', riff:'1 1 1 1'}]},
    {chords:['N.C.'], riff:'6) | 1_t2_t3_t | 0 | 7,'}]);
  const lead = buildChordAudition(song, target, 'song').sounds.filter(n => n.voice === 'melody');
  expect(lead.map(n => n.notes[0])).toEqual([64,60,62,67,69,60,62,64,59]);
  expect(lead[0].start).toBe(.75);
  expect(lead[4]).toMatchObject({start:1.5,end:2.5});
  expect(lead[5].start).toBe(2.5);
  expect(lead[7].end).toBeCloseTo(3);
});
it('sustains all three linked notes, then reattacks the unlinked note of the same pitch', () => {
  const song = score([{chords: ['C'], riff: '(1 | (1) | 1) | 1'}]);
  const lead = buildChordAudition(song, target, 'song').sounds.filter(note => note.voice === 'melody');
  expect(lead.map(note => [note.start, note.end])).toEqual([[0, 1.5], [1.5, 2]]);
});
it.each([
  ['(1 | -) | 1 | 1', [[0, 1], [1, 1.5], [1.5, 2]]],
  ['1 | (- | 1) | 1', [[0, 1.5], [1.5, 2]]],
  ['(1 | (-) | 1) | 1', [[0, 1.5], [1.5, 2]]],
  ['1 | 0 | (- | 1)', [[0, .5], [1.5, 2]]]
] as const)('honours historical tie endpoints on sustain dashes in %s', (riff, expected) => {
  const song = score([{ chords: ['C'], riff }]);
  const lead = buildChordAudition(song, target, 'song').sounds.filter(note => note.voice === 'melody');
  expect(lead.map(note => [note.start, note.end])).toEqual(expected);
});
it('keeps the click on the written beat through a partial start, rests, a pushed downbeat and a meter/tempo change', () => {
  const song = score([{ chords: ['C', 'N.C.', '/', '/'] }, { chords: ['G<'], timeSignature: '3/8', tempo: 80 }]);
  const plan = buildChordAudition(song, { ...target, slotIndex: 1, offset: .5 }, 'section');
  expect(Array.from(auditionBeats(plan.bars), beat => [beat.at, beat.accent])).toEqual([
    [.25, false], [.75, false], [1.25, true], [1.625, false], [2, false]
  ]);
  expect(plan.sounds[0].start).toBe(1.125);
  expect([...auditionBeats(buildChordAudition(song, target, 'chord').bars)]).toEqual([]);
});

it('counts through a multi-measure rest and stops at the first unresolved chord', () => {
  const song = score([{ chords: ['|2|'] }, { chords: ['C', 'G???', '', ''] }], { tempo: undefined });
  const plan = buildChordAudition(song, target, 'section');
  const beats = [...auditionBeats(plan.bars)];
  expect(beats).toHaveLength(9);
  expect(beats.filter(beat => beat.accent).map(beat => beat.at)).toEqual([0, 3, 6]);
  expect(plan.duration).toBe(6.75);
});

it('voices the actual concert harmony, with an independent spelled bass and every editor quality', () => {
  const cases = { C: [0,4,7], Cm: [0,3,7], C7: [0,4,7,10], Cmaj7: [0,4,7,11], 'C(add9)': [0,4,7,14], Cmaj7add11: [0,4,7,11,17] };
  for (const [chord, intervals] of Object.entries(cases)) {
    expect(resolveAuditionChord(chord, 'C','C', false)).toEqual({notes: [48,...intervals.map(x=>60+x)]});
  }
  for (const suffix of ['m6','sus2','dim7','aug','9','maj9','m9','11','m11','13','m13','mMaj7','m7b5','7sus4','7b5','7#5','7b9','7#9','7#11','7b13','add2','add11','6/9'])
    expect(resolveAuditionChord('Db'+suffix, 'C','D',false),suffix).toHaveProperty('notes');
  const song = score([{ chords:['G/B','5/7'] }],{currentKey:'D',capo:2});
  const {sounds} = buildChordAudition(song,target,'bar');
  expect(sounds[0].notes).toEqual(sounds[1].notes);
  expect(sounds[0].notes[0]%12).toBe(1);
  expect(resolveAuditionChord('Cweird','C','C',false)).toEqual({issue:'unsupported',token:'Cweird'});
});

it('cuts the segment at the cursor, carries held notes, handles rests, key and tempo events, ignores repeat routes', () => {
  const song = score([
    { chords:['C','','/','G'], chordSubdivisions:[{beat:2,offset:0.5,chord:'F'}], repeatStart:true },
    { chords:['1','N.C.'], keyChangeTo:'D', timeSignature:'3/8', tempo:60, repeatEnd:true },
    { chords:['%'] }, { chords:[], closed:true }, { chords:['5'], chordKeyUnspecified:true }
  ]);
  const plan=buildChordAudition(song,{...target,slotIndex:2},'section');
  expect(plan.sounds.map(x=>[x.start,x.end,x.notes[0]%12])).toEqual([
    [0,0.25,0],[0.25,0.5,5],[0.5,1,7],[1,2,2],[2.5,3.5,2]
  ]);
  expect(plan.duration).toBe(4);
  expect(plan.issue?.kind).toBe('key');
  expect(plan.bars.map(x=>x.barId)).not.toContain('3');
  expect(buildChordAudition(song,{...target,slotIndex:2,offset:0.5},'chord').sounds[0].notes[0]%12).toBe(5);
});
it('uses confirmed offsets and bar-local time without guessing missing timing or writing defaults', () => {
  const song = score([{chords:['C<','G'],chordMarks:{1:{beatOffset:0.25}}},{chords:['Am','F'],chordTimingUnspecified:true}],{tempo:undefined});
  const plan=buildChordAudition(song,{...target,slotIndex:3},'bar');
  expect(plan.sounds.map(x=>x.start)).toEqual([0,2.25*0.75]);
  expect(plan.fallbackTempo).toBe(true);
  expect(song.tempo).toBeUndefined();
  const section=buildChordAudition(song,target,'section');
  expect(section.duration).toBe(3); expect(section.issue?.kind).toBe('timing');
  expect(buildChordAudition(song,{...target,barId:'1',orderedIndex:1},'chord').sounds[0].notes[0]%12).toBe(5);
  const unknown=score([{chords:['C']}],{timeSignatureUnspecified:true});
  expect(buildChordAudition(unknown,target,'chord').sounds).toHaveLength(1);
  expect(buildChordAudition(unknown,target,'bar').issue?.kind).toBe('timing');
});
it('stops at an unknown token at its position and resolves repeat chains from before a selection', () => {
  const song=score([{chords:['C','G']},{chords:['%']},{chords:['%']},{chords:['Am','G???']}]);
  const plan=buildChordAudition(song,{...target,barId:'2'},'section');
  expect(plan.sounds.map(x=>[x.start,x.end])).toEqual([[0,1],[1,2],[2,3]]);
  expect(plan.issue).toEqual({kind:'unsupported',token:'G???'});
  expect(buildChordAudition(score([{chords:['%']}]),target,'bar').issue?.kind).toBe('repeat');
});

it('only uses the active occurrence on a setlist and never invents a key for an unmetered degree', () => {
  const base=score([{chords:[]}]);
  const song={...base,sections:[
    {id:'v',title:'Verse',bars:[{id:'0',chords:['1']}]},
    {id:'bridge',title:'Bridge',keyChangeTo:'D' as const,bars:[{chords:['5']}]},
    {id:'v',title:'Verse',bars:[{id:'0',chords:['1']}]}
  ]};
  expect(buildChordAudition(song,{...target,sectionOccurrence:1},'chord').sounds[0].notes[0]%12).toBe(2);
  const unknown=score([{chords:[],unmeteredChordLines:[['C','5/7']],chordKeyUnspecified:true}]);
  expect(buildChordAudition(unknown,{...target,orderedIndex:1},'chord').issue?.kind).toBe('key');
  expect(buildChordAudition(unknown,target,'chord').sounds).toHaveLength(1);
  expect(buildChordAudition(unknown,target,'section').issue?.kind).toBe('timing');
});

it('keeps the upper chord when just the slash bass moves, and cuts it at a rest', () => {
  const song = score([{ chords: ['G', '/B', 'C', '0'] }]);
  const { sounds } = buildChordAudition(song, target, 'bar');
  expect(sounds[1].notes).toEqual([47, ...sounds[0].notes.slice(1)]);
  expect(sounds.map(note => [note.start, note.end])).toEqual([[0, .5], [.5, 1], [1, 1.5]]);
  expect(buildChordAudition(score([{chords:['1']}],{originalKeyUnspecified:true}), target, 'chord').issue?.kind).toBe('key');
});

it('voices a slash bass on the written eighth-note attack after a rhythm rest', () => {
  const song = score([{
    chords: ['B'],
    chordSubdivisions: [{ beat: 1, offset: .5, chord: 'A/B' }, { beat: 2, offset: .5, chord: 'B' }],
    rhythm: '/ er e er e /',
  }]);
  const plan = buildChordAudition(song, target, 'bar');
  expect(plan.sounds).toEqual([
    { start: 0, end: .5, notes: [47, 59, 63, 66] },
    { start: .75, end: 1, notes: [47, 57, 61, 64] },
    { start: 1.25, end: 2, notes: [47, 59, 63, 66] },
  ]);
  expect([...auditionBeats(plan.bars)].map(beat => beat.at)).toEqual([0, .5, 1, 1.5]);
});

it('rearticulates a single chord on each written note and keeps a mid-bar rest silent', () => {
  const song = score([{ chords: ['B'], rhythm: 'q er e er e /' }]);
  const bMajor = [47, 59, 63, 66];
  expect(buildChordAudition(song, target, 'bar').sounds).toEqual([
    { start: 0, end: .5, notes: bMajor },
    { start: .75, end: 1, notes: bMajor },
    { start: 1.25, end: 2, notes: bMajor },
  ]);
  expect(buildChordAudition(song, { ...target, slotIndex: 1 }, 'section').sounds).toEqual([
    { start: .25, end: .5, notes: bMajor },
    { start: .75, end: 1.5, notes: bMajor },
  ]);
  expect(buildChordAudition(song, target, 'chord').sounds).toEqual([{ start: 0, end: 1.5, notes: bMajor }]);
});

it('keeps the newest harmony through a written rest and uses it when playing resumes', () => {
  const song = score([{ chords: ['C', 'F', 'G', ''], rhythm: 'e hr e q' }]);
  expect(buildChordAudition(song, target, 'bar').sounds.map(({ start, end, notes }) => [start, end, notes[0] % 12]))
    .toEqual([[0, .25, 0], [1.25, 1.5, 7], [1.5, 2, 7]]);
});

it('continues regular harmony in unspecified beats and keeps independent rhythm voices separate', () => {
  const song = score([{ chords: ['C', '', 'G', ''], rhythm: 'q qx',
    rhythmVoices: [{ id: 'drums', label: 'Dr', rhythm: 'hr hr' }] }]);
  expect(buildChordAudition(song, target, 'bar').sounds.map(({ start, end }) => [start, end]))
    .toEqual([[0, 1], [1, 2]]);
});

it('plays the pushed eighth before the barline and releases for the next downbeat rest', () => {
  const first: Bar = { chords: ['B<'], rhythm: '/ / / er e' };
  const second: Bar = { chords: ['B<'], rhythm: 'er e q qr qr' };
  const song = score([first, second]);
  const full = buildChordAudition(song, target, 'song');
  expect(full.sounds.map(({ start, end }) => [start, end])).toEqual([
    [0, 1.5], [1.75, 2], [2.25, 2.5], [2.5, 3],
  ]);
  expect(full.bars.map(({ start, end }) => [start, end])).toEqual([[0, 2], [2, 4]]);
  const changed = score([first, { ...second, chords: ['A<'] }]);
  expect(buildChordAudition(changed, target, 'bar').sounds).toEqual([
    { start: 0, end: 1.5, notes: [47, 59, 63, 66] },
    { start: 1.75, end: 2, notes: [45, 57, 61, 64] },
  ]);
});

it('sustains a written rhythm tie across the barline only while the harmony matches', () => {
  const first: Bar = { chords: ['C'], rhythm: 'hr qr q~' };
  const second: Bar = { chords: ['C'], rhythm: 'q q hr' };
  expect(buildChordAudition(score([first, second]), target, 'song').sounds.map(({ start, end }) => [start, end]))
    .toEqual([[1.5, 2.5], [2.5, 3]]);
  const changed = score([first, { ...second, chords: ['D'] }]);
  expect(buildChordAudition(changed, target, 'song').sounds.map(({ start, end }) => [start, end]))
    .toEqual([[1.5, 2], [2, 2.5], [2.5, 3]]);
});

it('uses dotted-pulse slashes with notated eighth-note chord positions in 6/8 and repeats the rhythm', () => {
  const song = score([
    { chords: ['C', '', '', '', 'G', ''], rhythm: '/ er s s e' },
    { chords: ['%'] },
  ], { timeSignature: '6/8' });
  expect(buildChordAudition(song, target, 'song').sounds.map(({ start, end, notes }) => [start, end, notes[0] % 12])).toEqual([
    [0, .75, 0], [1, 1.125, 7], [1.125, 1.25, 7], [1.25, 1.5, 7],
    [1.5, 2.25, 0], [2.5, 2.625, 7], [2.625, 2.75, 7], [2.75, 3, 7],
  ]);
});

it('plays pushes and pulls half a notated beat away, including decorated chords and repeats', () => {
  const song = score([{chords:['C', 'Dm>^', '(G/B<)^', 'F']}, {chords:['%']}]);
  const section = buildChordAudition(song,target,'section');
  // The delayed Dm and anticipated G/B coincide: the later written chord takes over.
  expect(section.sounds.map(n => [n.start,n.end,n.notes[0]%12])).toEqual([
    [0,.75,0],[.75,1.5,11],[1.5,2,5],[2,2.75,0],[2.75,3.5,11],[3.5,4,5]
  ]);
  expect(buildChordAudition(song,{...target,slotIndex:1},'chord').sounds[0].notes[0]%12).toBe(2);
  expect(buildChordAudition(score([{chords:['C','Dm>^','G','F']}]),target,'bar').sounds[1].start).toBe(.75);
  expect(buildChordAudition(score([{chords:['C','G<','','','','']}],{timeSignature:'6/8'}),target,'bar').sounds[1].start).toBe(.125);
});

it('anticipates the next downbeat before a tempo boundary and clips an excerpt to its cursor', () => {
  const song = score([{chords:['C']}, {tempo:60,chords:['G<','F>']}]);
  const plan = buildChordAudition(song,target,'section');
  expect(plan.sounds.map(n => [n.start,n.end])).toEqual([[0,1.75],[1.75,4.5],[4.5,6]]);
  expect(plan.bars.map(bar=>bar.start)).toEqual([0,2]);
  expect(buildChordAudition(song,target,'bar').sounds.map(n=>[n.start,n.end])).toEqual([[0,1.75],[1.75,2]]);
  expect(buildChordAudition(song,{...target,barId:'1'},'bar').sounds.map(n=>n.start)).toEqual([0,2.5]);
  expect(buildChordAudition(song,{...target,barId:'1',slotIndex:2},'section').sounds.map(n=>[n.start,n.end])).toEqual([[0,.5],[.5,2]]);
});

it('orders a late subdivision and a pushed downbeat on the same timeline without negative durations', () => {
  const song = score([{chords:['C'],chordSubdivisions:[{beat:3,offset:.75,chord:'F'}]}, {chords:['G<']}]);
  expect(buildChordAudition(song,target,'section').sounds.map(n=>[n.start,n.end,n.notes[0]%12]))
    .toEqual([[0,1.75,0],[1.75,1.875,7],[1.875,4,5]]);
  expect(buildChordAudition(song,{...target,barId:'1'},'bar').sounds.map(n=>[n.start,n.end,n.notes[0]%12]))
    .toEqual([[0,2,5]]);
  expect(buildChordAudition(song,{...target,barId:'1',slotIndex:1},'chord').sounds[0].notes[0]%12).toBe(5);
});

it('starts at the first setlist map step and reuses chart bars, including a transposed Intro and tonic Ending', () => {
  const song = score([], { currentKey: 'D', sections: [
    { id: 'i', title: 'Intro', bars: [{ id: 'first', keyChangeTo: 'C', chords: ['G'] }] },
    { id: 'v', title: 'Verse 1/2', bars: [{ id: 'shared', chords: ['C'] }] },
    { id: 'c', title: 'Chorus', keyChangeTo: 'D', bars: [{ id: 'lift', chords: ['1'] }] },
  ], songMap: [{ label: 'Intro', repeats: 1 }],
  setlistSongMap: ['V1', 'Interlude', 'Verse 2', 'Instrumental', 'Chorus', 'Outro', 'Ending'].map(label => ({ label, repeats: 1 })) });
  const before = structuredClone(song);
  const plan = buildChordAudition(song, {sectionId: 'c', barId: 'lift', slotIndex: 3}, 'map');
  expect(plan.issue).toBeUndefined();
  expect(plan.bars.map(b => [b.mapLabel, b.sectionId, b.sectionOccurrence, b.barId])).toEqual([
    ['Verse 1','v',0,'shared'], ['Interlude','i',0,'first'], ['Verse 2','v',0,'shared'],
    ['Instrumental','i',0,'first'], ['Chorus','c',0,'lift'], ['Outro','i',0,'first'], ['Ending','',0,''],
  ]);
  expect(plan.sounds.map(s => s.notes[0] % 12)).toEqual([2,9,2,9,4,11,4]);
  expect(plan.duration).toBe(14);
  expect(song).toEqual(before);
});

it('chooses exact, numbered and generic verses and reports ambiguous or missing steps before playback', () => {
  const verse = { id: 'v', title: 'Verse', bars: [{ id: 'v1', chords: ['F'] }] };
  const v2 = { ...verse, id: 'v2', title: 'Verse 2' };
  const intro = { ...verse, id: 'i', title: 'Intro / Outro' };
  const ending = { ...verse, id: 'e', title: 'Ending' };
  const make = (sections: Song['sections'], labels: string[]) => score([], { sections, songMap: labels.map(label => ({ label, repeats: 1 })) });
  const plan = buildChordAudition(make([intro, verse, v2, ending], ['V1','V2','Outro','Ending']), target, 'map');
  expect(plan.bars.map(b => b.sectionId)).toEqual(['v','v2','i','e']);
  const ambiguous = buildChordAudition(make([intro,{...verse,title:'Verse 1'},v2], ['Intro','Verse']), target, 'map');
  expect(ambiguous).toMatchObject({ duration: 0, issue: { kind: 'mapSection', step: 2, token: 'Verse' } });
  expect(buildChordAudition(make([verse], ['Outro']), target, 'map').issue?.kind).toBe('mapSection');
  expect(buildChordAudition(make([verse], []), target, 'map').issue?.kind).toBe('noMap');
});

it('applies pass-specific harmony and alternate endings without doubling a mapped whole-section repeat', () => {
  const song = score([
    { chords: ['1'], repeatStart: true, chordPassVariants: [{pass: 2, chords: ['4']}] },
    { chords: ['5'], ending: '1', repeatEnd: true }, { chords: ['1'], ending: '2' },
  ], { songMap: [{label:'Verse', repeats:2}] });
  for (const repeats of [1, 2]) {
    const plan = buildChordAudition({...song, songMap:[{label:'Verse',repeats}]}, target, 'map');
    expect(plan.bars.map(b => b.barId)).toEqual(['0','1','0','2']);
    expect(plan.sounds.map(n => n.notes[0] % 12)).toEqual([0,7,5,0]);
  }
});

it('uses a minor tonic for a synthesized ending and rejects unreasonable repeat counts', () => {
  const song = score([{chords:['5']}], { originalKey:'A', currentKey:'A', currentKeyMode:'minor', songMap:[{label:'Ending', repeats:1}] });
  expect(buildChordAudition(song,target,'map').sounds[0].notes).toEqual([45,57,60,64]);
  expect(buildChordAudition({...song,songMap:[{label:'Verse',repeats:Number.MAX_SAFE_INTEGER}]},target,'map').issue?.kind).toBe('mapSize');
});
