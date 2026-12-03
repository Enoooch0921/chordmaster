import { applyRhythmVoiceCommand } from './rhythmVoiceCommand';
import { describe, expect, it } from 'vitest';
import type { Bar, Song } from '../types';
import { parseRhythmNotation } from '../utils/rhythmUtils';
import {
  applyRhythmEdit,
  buildRhythmHiddenGapTokens,
  getDefaultRhythmCursor,
  getRhythmCursorUnits,
  getRhythmEventAtCursor,
  getRhythmTieContext,
  type RhythmCursor
} from './rhythmEditing';

const target = { sectionId: 'section-1', barId: 'bar-1' };

const makeSong = (bar: Partial<Bar> = {}, timeSignature = '4/4'): Song => ({
  title: 'Rhythm test',
  originalKey: 'C',
  currentKey: 'C',
  timeSignature,
  sections: [{
    id: 'section-1',
    title: 'Verse',
    bars: [{ id: 'bar-1', chords: [], ...bar }]
  }]
});

const edit = (
  song: Song,
  cursor: number,
  action: Parameters<typeof applyRhythmEdit>[3]
) => applyRhythmEdit(song, target, { cursorUnit: cursor }, action);

const rhythmOf = (song: Song) => song.sections[0].bars[0].rhythm;

describe('rhythm insertion and capacity', () => {
  it('inserts notes and rests immutably while advancing the semantic cursor', () => {
    const song = makeSong();
    const first = edit(song, 0, { type: 'insert', token: 'q' });
    const second = edit(first.song, first.cursor.cursorUnit, { type: 'insert', token: 'er' });

    expect(first.changed).toBe(true);
    expect(first.song).not.toBe(song);
    expect(rhythmOf(second.song)).toBe('q er');
    expect(second.cursor).toEqual({ cursorUnit: 6 });
    expect(song.sections[0].bars[0].rhythm).toBeUndefined();
  });

  it.each([
    ['3/4', 'w'],
    ['6/8', 'w']
  ])('rejects a token that exceeds a %s bar', (timeSignature, token) => {
    const song = makeSong({}, timeSignature);
    const result = edit(song, 0, { type: 'insert', token });
    expect(result.song).toBe(song);
    expect(result.changed).toBe(false);
    expect(result.error).toContain('沒有足夠');
  });

  it('uses grouped compound-meter capacity in 6/8', () => {
    const song = makeSong({}, '6/8');
    const first = edit(song, 0, { type: 'insert', token: 'q.' });
    const second = edit(first.song, 6, { type: 'insert', token: 'q.' });
    expect(rhythmOf(second.song)).toBe('q. q.');
    expect(parseRhythmNotation(rhythmOf(second.song) ?? '', '6/8')).toMatchObject({
      beats: 2,
      beatUnits: 6,
      barUnits: 12,
      overflow: false,
      underfilled: false
    });
  });

  it('supports exact triplet fractions without drifting the cursor', () => {
    let song = makeSong();
    let cursor: RhythmCursor = { cursorUnit: 0 };
    for (let index = 0; index < 3; index += 1) {
      const result = applyRhythmEdit(song, target, cursor, { type: 'insert', token: 'q3' });
      expect(result.error).toBeNull();
      song = result.song;
      cursor = result.cursor;
    }

    expect(rhythmOf(song)).toBe('q3 q3 q3');
    expect(cursor.cursorUnit).toBeCloseTo(8);
    expect(parseRhythmNotation(rhythmOf(song) ?? '', '4/4').overflow).toBe(false);
  });

  it('inserts slash placeholders as one beat in the active meter', () => {
    const commonTime = edit(makeSong(), 0, { type: 'insert', token: '/' });
    expect(rhythmOf(commonTime.song)).toBe('/');
    expect(commonTime.cursor).toEqual({ cursorUnit: 4 });
    expect(parseRhythmNotation(rhythmOf(commonTime.song) ?? '', '4/4').events[0]).toMatchObject({
      isSlash: true,
      durationUnits: 4
    });

    const compoundTime = edit(makeSong({}, '6/8'), 0, { type: 'insert', token: '/' });
    expect(rhythmOf(compoundTime.song)).toBe('/');
    expect(compoundTime.cursor).toEqual({ cursorUnit: 6 });
    expect(parseRhythmNotation(rhythmOf(compoundTime.song) ?? '', '6/8').events[0]).toMatchObject({
      isSlash: true,
      durationUnits: 6
    });
  });

  it('rejects unsupported triplets and canonicalizes a triplet without a dot', () => {
    const song = makeSong();
    expect(edit(song, 0, { type: 'insert', token: 'w3' }).error).toContain('無效');
    const canonicalized = edit(song, 0, { type: 'insert', token: 'q3.' });
    expect(canonicalized.error).toBeNull();
    expect(rhythmOf(canonicalized.song)).toBe('q3');
  });
});

describe('rhythm replacement and modifiers', () => {
  it('keeps note modifiers when changing duration and strips them for rests', () => {
    const song = makeSong({ rhythm: 'q.^~' });
    const changedDuration = edit(song, 0, { type: 'insert', token: 'h' });
    expect(rhythmOf(changedDuration.song)).toBe('h.^~');

    const changedToRest = edit(song, 0, { type: 'insert', token: 'qr' });
    expect(rhythmOf(changedToRest.song)).toBe('qr');

    const undottedSong = makeSong({ rhythm: 'q q' });
    const ignoredIncomingDot = edit(undottedSong, 0, { type: 'insert', token: 'e.' });
    expect(rhythmOf(ignoredIncomingDot.song)).toBe('e ex q');
    expect(ignoredIncomingDot.cursor).toEqual({ cursorUnit: 2 });
  });

  it('preserves a same-duration triplet when changing a triplet note to a rest', () => {
    const song = makeSong({ rhythm: 'q3 q3 q3' });
    const result = edit(song, 0, { type: 'insert', token: 'qr' });
    expect(rhythmOf(result.song)).toBe('q3r q3 q3');
  });

  it('toggles dot, accent, and tie while enforcing their restrictions', () => {
    const song = makeSong({ rhythm: 'q' });
    const dotted = edit(song, 0, { type: 'toggle-dot' });
    const accented = edit(dotted.song, 0, { type: 'toggle-accent' });
    const tied = edit(accented.song, 0, { type: 'toggle-tie' });
    expect(rhythmOf(tied.song)).toBe('q.^~');

    const triplet = makeSong({ rhythm: 'q3 q3 q3' });
    expect(edit(triplet, 0, { type: 'toggle-dot' }).error).toContain('三連音');

    const rest = makeSong({ rhythm: 'qr' });
    expect(edit(rest, 0, { type: 'toggle-accent' }).error).toContain('休止符');
    expect(edit(rest, 0, { type: 'toggle-tie' }).error).toContain('休止符');

    const slash = makeSong({ rhythm: '/' });
    expect(edit(slash, 0, { type: 'toggle-dot' }).error).toContain('/');
    expect(edit(slash, 0, { type: 'toggle-accent' }).error).toContain('/');
    expect(edit(slash, 0, { type: 'toggle-tie' }).error).toContain('/');
  });

  it('does not let a dotted event overlap the next event', () => {
    const song = makeSong({ rhythm: 'q q' });
    const result = edit(song, 0, { type: 'toggle-dot' });
    expect(result.song).toBe(song);
    expect(result.error).toContain('沒有足夠');
  });
});

describe('rhythm gaps, deletion, and cursor movement', () => {
  it('continues at the deleted tail instead of overwriting the remaining note', () => {
    const removed = edit(makeSong({ rhythm: 'e e.' }), 5, { type: 'delete', mode: 'backspace' });
    expect(rhythmOf(removed.song)).toBe('e');
    expect(removed.cursor).toEqual({ cursorUnit: 2 });
    const continued = edit(removed.song, removed.cursor.cursorUnit, { type: 'insert', token: 'q' });
    expect(rhythmOf(continued.song)).toBe('e q');
  });
  it('keeps later events at the same musical positions by writing hidden gaps', () => {
    const song = makeSong({ rhythm: 'q q q q' });
    const result = edit(song, 4, { type: 'delete' });
    const parsed = parseRhythmNotation(rhythmOf(result.song) ?? '', '4/4');

    expect(rhythmOf(result.song)).toBe('q qx q q');
    expect(parsed.events.filter((event) => !event.isHidden).map((event) => event.startUnit)).toEqual([0, 8, 12]);
    expect(result.cursor).toEqual({ cursorUnit: 4 });
    const corrected = applyRhythmEdit(result.song, target, result.cursor, { type: 'insert', token: 'e' });
    expect(rhythmOf(corrected.song)).toBe('q e ex q q');
  });

  it('forward-deletes the next note from a gap and never backspaces at the end with Delete', () => {
    const song = makeSong({ rhythm: 'q qx q' });
    const forward = edit(song, 4, { type: 'delete', mode: 'delete' });
    expect(rhythmOf(forward.song)).toBe('q');
    expect(edit(song, 12, { type: 'delete', mode: 'delete' }).song).toBe(song);
    const replacement = applyRhythmEdit(forward.song, target, forward.cursor, { type: 'insert', token: 'e' });
    expect(rhythmOf(replacement.song)).toBe('q qx e');
  });

  it('can fill a hidden gap without shifting existing events', () => {
    const song = makeSong({ rhythm: 'q qx q' });
    const result = edit(song, 4, { type: 'insert', token: 'q' });
    expect(rhythmOf(result.song)).toBe('q q q');
    expect(parseRhythmNotation(rhythmOf(result.song) ?? '', '4/4').events.map((event) => event.startUnit)).toEqual([0, 4, 8]);
  });

  it('serializes regular and triplet-sized hidden gaps exactly', () => {
    expect(buildRhythmHiddenGapTokens(4)).toEqual(['qx']);
    expect(buildRhythmHiddenGapTokens(8 / 3)).toEqual(['q3x']);
    expect(parseRhythmNotation(buildRhythmHiddenGapTokens(4 / 3).join(' '), '4/4').totalUnits).toBeCloseTo(4 / 3);
  });

  it('clears the field when its last visible event is deleted', () => {
    const song = makeSong({ rhythm: 'hx q' });
    const result = edit(song, 8, { type: 'delete', mode: 'backspace' });
    expect(rhythmOf(result.song)).toBeUndefined();
    expect(result.cursor).toEqual({ cursorUnit: 8 });
  });

  it('exposes and moves through renderer-compatible semantic cursor units', () => {
    const song = makeSong({ rhythm: 'q qx e' });
    expect(getRhythmCursorUnits(song, target)).toEqual([0, 4, 5, 6, 8, 10]);
    expect(getDefaultRhythmCursor(song, target)).toEqual({ cursorUnit: 10 });
    expect(edit(song, 8, { type: 'move', direction: -1 }).cursor).toEqual({ cursorUnit: 6 });
    expect(edit(song, 8, { type: 'home' }).cursor).toEqual({ cursorUnit: 0 });
    expect(edit(song, 0, { type: 'end' }).cursor).toEqual({ cursorUnit: 10 });
    expect(getRhythmEventAtCursor(song, target, { cursorUnit: 10 })?.base).toBe('e');
  });
});

describe('cross-bar ties and stable targets', () => {
  it('toggles a tie on the final playable event and exposes it to the next bar', () => {
    const song = makeSong({ rhythm: 'h h' });
    song.sections[0].bars.push({ id: 'bar-2', chords: [], rhythm: 'e e' });
    const tied = edit(song, 8, { type: 'toggle-tie' });

    expect(rhythmOf(tied.song)).toBe('h h~');
    expect(getRhythmTieContext(tied.song, target)).toMatchObject({
      tieFromPrevious: false,
      tieToNext: true,
      nextNotation: 'e e'
    });
    expect(getRhythmTieContext(tied.song, { sectionId: 'section-1', barId: 'bar-2' }).tieFromPrevious).toBe(true);
  });

  it('finds adjacent bars across section boundaries', () => {
    const song = makeSong({ rhythm: 'w~' });
    song.sections.push({
      id: 'section-2',
      title: 'Chorus',
      bars: [{ id: 'bar-2', chords: [], rhythm: 'q' }]
    });
    const context = getRhythmTieContext(song, target);
    expect(context.nextNotation).toBe('q');
    expect(getRhythmTieContext(song, { sectionId: 'section-2', barId: 'bar-2' }).tieFromPrevious).toBe(true);
  });

  it('never ties across written rests, slash marks, hidden gaps or missing beats', () => {
    for (const barrier of ['qr', '/', 'qx']) {
      const song = makeSong({ rhythm: `q ${barrier} h` });
      expect(edit(song, 0, { type: 'toggle-tie' }).error).toContain('休止');
      song.sections[0].bars[0].rhythm = `q~ ${barrier} h`;
      song.sections[0].bars.push({ id: 'next', chords: [], rhythm: 'q' });
      expect(getRhythmTieContext(song, target).tieToNext).toBe(false);
    }
    const partial = makeSong({ rhythm: 'q~' });
    partial.sections[0].bars.push({ id: 'next', chords: [], rhythm: 'q' });
    expect(getRhythmTieContext(partial, target).tieToNext).toBe(false);
  });

  it('lets a band member enter the tie immediately after automatic navigation and then type the next attack', () => {
    const song = makeSong({ rhythm: 'w' });
    song.sections[0].bars.push({ id: 'next', chords: [] });
    const next = { ...target, barId: 'next' };
    const linked = applyRhythmEdit(song, next, { cursorUnit: 0 }, { type: 'toggle-tie' });
    expect(linked.song.sections[0].bars[0].rhythm).toBe('w~');
    expect(linked.cursor).toEqual({ cursorUnit: 0 });
    const continued = applyRhythmEdit(linked.song, next, linked.cursor, { type: 'insert', token: 'q' });
    expect(getRhythmTieContext(continued.song, next).tieFromPrevious).toBe(true);
  });

  it('clears only the incoming link when its endpoint is deleted or becomes a rest', () => {
    const original = makeSong({ rhythm: 'q~ q~ q q' });
    const corrected = edit(original, 4, { type: 'delete' });
    expect(rhythmOf(corrected.song)).toBe('q qx q q');
    expect(rhythmOf(edit(original, 4, { type: 'insert', token: 'qr' }).song)).toBe('q qr q q');
    expect(rhythmOf(original)).toBe('q~ q~ q q');
    const cross = makeSong({ rhythm: 'w~' });
    cross.sections[0].bars.push({ id: 'next', chords: [], rhythm: 'q q' });
    const removed = applyRhythmEdit(cross, { ...target, barId: 'next' }, { cursorUnit: 0 }, { type: 'delete' });
    expect(removed.song.sections[0].bars.map(bar => bar.rhythm)).toEqual(['w', 'qx q']);
    expect(cross.sections[0].bars.map(bar => bar.rhythm)).toEqual(['w~', 'q q']);
  });

  it('repairs the matching secondary voice across a section change without touching primary notes', () => {
    const original = makeSong({ rhythm: 'w~', rhythmVoices: [{ id: 'kick-1', label: 'Kick', rhythm: 'w~' }] });
    original.sections.push({ id: 'next-section', title: 'Chorus', bars: [{ id: 'next', chords: [], rhythm: 'q',
      rhythmVoices: [{ id: 'kick-2', label: 'Kick', rhythm: 'q' }] }] });
    const removed = applyRhythmVoiceCommand(original, { sectionId: 'next-section', barId: 'next' },
      'kick-2', { cursorUnit: 0 }, { type: 'delete' });
    expect(removed.song.sections.map(section => section.bars[0].rhythm)).toEqual(['w~', 'q']);
    expect(removed.song.sections.map(section => section.bars[0].rhythmVoices![0].rhythm)).toEqual(['w', '']);
    expect(original.sections[0].bars[0].rhythmVoices![0].rhythm).toBe('w~');
  });

  it('returns the original song when stable ids no longer resolve', () => {
    const song = makeSong({ rhythm: 'q' });
    const result = applyRhythmEdit(
      song,
      { sectionId: 'missing', barId: 'missing' },
      { cursorUnit: 0 },
      { type: 'insert', token: 'q' }
    );
    expect(result.song).toBe(song);
    expect(result.changed).toBe(false);
    expect(result.error).toContain('找不到');
  });
});

describe('explicit rest tuplet corrections', () => {
  it('changes the mistaken opening triplet rest into an eighth rest and restores the third-beat pair', () => {
    const source = makeSong({ chords: ['Gmaj7', '/', 'G', 'G/B'], rhythm: 'e3r e q e e q', chordSubdivisions: [{ beat: 2, offset: .5, chord: 'Am' }] });
    const corrected = edit(source, 0, { type: 'insert', token: 'er' });
    expect(corrected.error).toBeNull();
    expect(rhythmOf(corrected.song)).toBe('er e q e e q');
    expect(parseRhythmNotation(rhythmOf(corrected.song)!, '4/4').events.map(event => event.startUnit)).toEqual([0, 2, 4, 8, 10, 12]);
    expect(corrected.song.sections[0].bars[0].chords).toEqual(source.sections[0].bars[0].chords);
    expect(corrected.song.sections[0].bars[0].chordSubdivisions).toEqual(source.sections[0].bars[0].chordSubdivisions);
    expect(rhythmOf(source)).toBe('e3r e q e e q');
  });
  it('allows changing back to a triplet rest without inserting a hidden timing gap', () => {
    const changed = edit(makeSong({ rhythm: 'er e q e e q' }), 0, { type: 'insert', token: 'e3r' });
    expect(changed.error).toBeNull();
    expect(rhythmOf(changed.song)).toBe('e3r e q e e q');
  });
  it('rejects an expansion that would push existing notes beyond the bar', () => {
    const source = makeSong({ rhythm: 'e3r e3 e3 q q q' });
    const changed = edit(source, 0, { type: 'insert', token: 'er' });
    expect(changed.changed).toBe(false);
    expect(changed.song).toBe(source);
    expect(changed.error).toContain('沒有足夠');
  });
});

describe('Chinese-friendly rhythm duration stepping, rest/triplet toggles, patterns, and repeat previous bar', () => {
  it('steps duration shorter/longer and toggles rest/triplet on the preceding event', () => {
    const start = edit(makeSong(), 0, { type: 'insert', token: 'e' });
    expect(rhythmOf(start.song)).toBe('e');

    const toRest = edit(start.song, start.cursor.cursorUnit, { type: 'toggle-rest' });
    expect(rhythmOf(toRest.song)).toBe('er');

    const longer = edit(toRest.song, toRest.cursor.cursorUnit, { type: 'step-duration', direction: 1 });
    expect(rhythmOf(longer.song)).toBe('qr');
    expect(longer.cursor).toEqual({ cursorUnit: 0 });

    const backToNote = edit(longer.song, longer.cursor.cursorUnit, { type: 'toggle-rest' });
    expect(rhythmOf(backToNote.song)).toBe('q');

    const shorter = edit(backToNote.song, backToNote.cursor.cursorUnit, { type: 'step-duration', direction: -1 });
    expect(rhythmOf(shorter.song)).toBe('e');

    const triplet = edit(shorter.song, shorter.cursor.cursorUnit, { type: 'toggle-triplet' });
    expect(rhythmOf(triplet.song)).toBe('e3');

    // Empty bar toggle-rest inserts qr, toggle-triplet inserts q3
    expect(rhythmOf(edit(makeSong(), 0, { type: 'toggle-rest' }).song)).toBe('qr');
    expect(rhythmOf(edit(makeSong(), 0, { type: 'toggle-triplet' }).song)).toBe('q3');
  });

  it('keeps repeated duration edits on the same attack when the new ending meets the next note', () => {
    const song = makeSong({ rhythm: 'q e ex q' });
    const longer = edit(song, 4, { type: 'step-duration', direction: 1 });

    expect(rhythmOf(longer.song)).toBe('q q q');
    expect(longer.cursor).toEqual({ cursorUnit: 4 });
    expect(getRhythmEventAtCursor(longer.song, target, longer.cursor)).toMatchObject({ startUnit: 4, endUnit: 8 });

    const shorter = edit(longer.song, longer.cursor.cursorUnit, { type: 'step-duration', direction: -1 });

    expect(rhythmOf(shorter.song)).toBe('q e ex q');
    expect(shorter.cursor).toEqual({ cursorUnit: 4 });
    expect(getRhythmEventAtCursor(shorter.song, target, shorter.cursor)).toMatchObject({ startUnit: 4, endUnit: 6 });
  });

  it('inserts rhythm pattern sequences atomically and copies previous bar rhythm', () => {
    const seq = edit(makeSong(), 0, { type: 'insert-sequence', tokens: ['e', 'q', 'e'] });
    expect(seq.error).toBeNull();
    expect(rhythmOf(seq.song)).toBe('e q e');

    // Sequence that overflows rolls back cleanly
    const overflow = edit(seq.song, seq.cursor.cursorUnit, { type: 'insert-sequence', tokens: ['h', 'h'] });
    expect(overflow.changed).toBe(false);
    expect(overflow.song).toBe(seq.song);
    expect(overflow.error).toContain('沒有足夠');

    // Copy previous bar rhythm
    const twoBarSong: Song = {
      ...makeSong({ rhythm: 'e q e q q' }),
      sections: [{
        id: 'section-1',
        title: 'Verse',
        bars: [
          { id: 'bar-1', chords: ['C'], rhythm: 'e q e q q' },
          { id: 'bar-2', chords: ['G'] }
        ]
      }]
    };
    const copied = applyRhythmEdit(twoBarSong, { sectionId: 'section-1', barId: 'bar-2' }, { cursorUnit: 0 }, { type: 'copy-previous' });
    expect(copied.error).toBeNull();
    expect(copied.song.sections[0].bars[1].rhythm).toBe('e q e q q');
  });
});
