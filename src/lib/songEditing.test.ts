import { describe, expect, it } from 'vitest';
import type { Bar, Key, Song } from '../types';
import { getChordDisplaySlotOwnership, getChordDisplaySlots, getChordTokenBeatSpan, getTwoChordSplitSlotIndex } from '../utils/chordSlots';
import { ALL_KEYS, getNashvilleNumber, getTransposeOffset, isNashville, parseNashvilleToChord, transposeChord, transposeChordForDisplay } from '../utils/musicUtils';
import {
  clearChordAtBeatSlot,
  applyBarCellAction,
  convertDisplayedChordToStoredChord,
  convertStoredChordToDisplayedChord,
  copyBarsForClipboard,
  deleteBar,
  detectSectionChordInputMode,
  duplicateBar,
  duplicateSection,
  deleteSection,
  ensureSongEditingIds,
  finalizeSectionTitleEdit,
  getBeatCount,
  getBarStoredKey,
  getChordStorageModeForTarget,
  getChordBeatSlots,
  getChordPlacementError,
  getMultiMeasureRestPlacementError,
  getSongKeyStates,
  getSongDisplayKeyStates,
  getBarDisplayKey,
  applyBarKeyChange,
  createSongMeterIndex,
  getEffectiveTimeSignatureForBar,
  getStructuralTimeSignatureForBar,
  getSongTimeSignatureStates,
  insertBar,
  insertChordBeatBeforeSlot,
  insertSectionAfter,
  insertSectionBefore,
  normalizeChordTextInput,
  normalizeChordBeatTokens,
  setBarChordText,
  parseChordBarText,
  pasteBarsAtBar,
  repairSongStructure,
  resolvePreviewChordSlotIndex,
  moveOffbeatToDownbeat,
  reorderSection,
  serializeChordBeatSlots,
  setChordAtBeatSlot,
  setEndingForBars,
  setMultiMeasureRestAtBar,
  splitSectionAtBar,
  mergeSectionToPrevious,
  toggleEndingNumber,
  togglePreviousBarWidth,
  updateSectionTitle,
  updateEditableBarFields
} from './songEditing';

const makeSong = (bar: Bar, timeSignature = '4/4'): Song => ({
  title: 'Test',
  originalKey: 'C',
  currentKey: 'C',
  timeSignature,
  sections: [{ id: 'section-1', title: 'Verse', bars: [{ id: 'bar-1', ...bar }] }]
});

it('shares the last column without altering the two measures or their timing', () => {
  const song = makeSong({ chords: ['E'] });
  const verse = song.sections[0];
  verse.bars.push(
    { id: 'bar-2', chords: ['A'] }, { id: 'bar-3', chords: ['B'] },
    { id: 'bar-4', chords: ['Cm'], rhythm: 'q q q q' },
    { id: 'bar-5', chords: ['A/B'], timeSignature: '2/4', partialMeasure: true, chordSubdivisions: [{ beat: 1, offset: .5, chord: 'B' }] }
  );
  song.sections.push({ id: 'chorus', title: 'Chorus', bars: [{ id: 'bar-6', chords: ['E'] }] });
  const target = { sectionId: 'section-1', barId: 'bar-5' };
  expect(togglePreviousBarWidth(song, { ...target, barId: 'bar-4' })).toBe(song);
  expect(togglePreviousBarWidth(song, { sectionId: 'chorus', barId: 'bar-6' })).toBe(song);

  const shared = togglePreviousBarWidth(song, target);
  expect(shared.sections[0].bars[4]).toEqual({ ...verse.bars[4], sharePreviousBarWidth: true });
  expect(shared.sections[0].bars[3]).toBe(verse.bars[3]);
  expect(shared.sections[1]).toBe(song.sections[1]);
  expect(getSongTimeSignatureStates(shared)).toEqual(getSongTimeSignatureStates(song));
  expect(togglePreviousBarWidth(shared, target)).toEqual(song);

  const shortened = deleteBar(shared, { ...target, barId: 'bar-2' });
  const dormant = shortened.sections[0].bars.find(bar => bar.id === target.barId);
  expect(dormant?.sharePreviousBarWidth).toBe(true);
  const restored = togglePreviousBarWidth(shortened, target);
  expect(restored.sections[0].bars.find(bar => bar.id === target.barId)?.sharePreviousBarWidth).toBeUndefined();
  expect(togglePreviousBarWidth(restored, target)).toBe(restored);
});

describe('chord beat slots', () => {
  it.each(['2/4', '3/4', '4/4', '6/8', '7/8'])('round-trips explicit slots in %s', (timeSignature) => {
    const beatCount = Number.parseInt(timeSignature, 10);
    const desired = Array.from({ length: beatCount }, (_, index) => (
      index === 0 ? 'C' : index === beatCount - 1 ? 'G/B' : ''
    ));
    const serialized = serializeChordBeatSlots(desired, beatCount);
    expect(getChordDisplaySlots(serialized, beatCount)).toEqual(desired);
  });

  it('keeps compact legacy two-chord automatic placement', () => {
    const split = getTwoChordSplitSlotIndex(4);
    const slots = getChordDisplaySlots(['C', 'G'], 4);
    expect(slots[0]).toBe('C');
    expect(slots[split]).toBe('G');
  });

  it('inserts into an empty beat and remaps chord annotations by beat', () => {
    const song = makeSong({
      chords: ['C', 'G'],
      chordMarks: { 1: { color: 'rose', special: true } }
    });
    const edited = setChordAtBeatSlot(song, {
      sectionId: 'section-1',
      barId: 'bar-1',
      slotIndex: 1
    }, 'Dm');
    const bar = edited.sections[0].bars[0];
    expect(getChordBeatSlots(bar, 4).map((slot) => slot.chord)).toEqual(['C', 'Dm', 'G', '']);
    expect(bar.chordMarks).toEqual({ 2: { color: 'rose', special: true } });
  });

  it('keeps a preview-only empty beat mark when a chord is later inserted there', () => {
    const song = makeSong({
      chords: ['C'],
      chordMarks: { 1: { color: 'sky' } }
    });
    const edited = setChordAtBeatSlot(song, {
      sectionId: 'section-1',
      barId: 'bar-1',
      slotIndex: 1
    }, 'G');
    const bar = edited.sections[0].bars[0];
    expect(getChordBeatSlots(bar, 4).map((slot) => slot.chord)).toEqual(['C', 'G', '', '']);
    expect(bar.chordMarks).toEqual({ 1: { color: 'sky' } });
  });

  it('clears one beat without shifting later chords or marks', () => {
    const song = makeSong({
      chords: ['C', 'Dm', 'G', ''],
      chordMarks: { 2: { color: 'sky' } }
    });
    const edited = clearChordAtBeatSlot(song, {
      sectionId: 'section-1',
      barId: 'bar-1',
      slotIndex: 1
    });
    const bar = edited.sections[0].bars[0];
    expect(bar.chords).toEqual(['C', '', 'G', '']);
    expect(bar.chordMarks).toEqual({ 2: { color: 'sky' } });
  });

  it('inserts an empty beat before the selected slot and shifts later chords and marks', () => {
    const song = makeSong({
      chords: ['C', 'Dm', 'G', ''],
      chordMarks: { 1: { color: 'rose' }, 2: { color: 'sky' } }
    });
    const edited = insertChordBeatBeforeSlot(song, {
      sectionId: 'section-1',
      barId: 'bar-1',
      slotIndex: 1
    });
    const bar = edited.sections[0].bars[0];
    expect(bar.chords).toEqual(['C', '', 'Dm', 'G']);
    expect(bar.chordMarks).toEqual({
      2: { color: 'rose' },
      3: { color: 'sky' }
    });
  });

  it('rejects text input that exceeds the time-signature slot count', () => {
    expect(parseChordBarText('C Dm Em F G', 4)).toEqual({
      chords: [],
      error: '此小節最多可使用 4 拍，目前內容需要 5 拍。'
    });
  });

  it('rejects an insert when it would truncate an offbeat, a spanning rest or a repeat-pass chord', () => {
    const target = { sectionId: 'section-1', barId: 'bar-1', slotIndex: 0 };
    const bars: Bar[] = [
      { chords: [], chordSubdivisions: [{ beat: 3, offset: .5, chord: 'E' }] },
      { chords: ['', '', '0h', ''] },
      { chords: ['C'], chordPassVariants: [{ pass: 2, chords: ['', '', '', 'D'] }] }
    ];
    for (const bar of bars) {
      const song = makeSong(bar);
      expect(insertChordBeatBeforeSlot(song, target)).toBe(song);
    }
  });

  it('preserves an isolated offbeat when applying a multi-measure rest that requires an empty bar', () => {
    const song = makeSong({ chords: [], chordSubdivisions: [{ beat: 3, offset: .75, chord: 'G' }] });
    const result = setMultiMeasureRestAtBar(song, { sectionId: 'section-1', barId: 'bar-1', slotIndex: 0 }, 4);
    expect(result.error).toBeTruthy();
    expect(result.song).toBe(song);
  });
});

describe('multi-measure rest placement', () => {
  const firstBeat = { sectionId: 'section-1', barId: 'bar-1', slotIndex: 0 };

  it('writes the token at beat one of an empty bar', () => {
    const song = makeSong({ chords: [] });
    const result = setMultiMeasureRestAtBar(song, firstBeat, 4);
    expect(result.error).toBeNull();
    expect(result.song.sections[0].bars[0].chords).toEqual(['|4|', '', '', '']);
  });

  it('rejects non-first beats and bars containing any other chord', () => {
    const emptySong = makeSong({ chords: [] });
    expect(getMultiMeasureRestPlacementError(emptySong, { ...firstBeat, slotIndex: 1 })).toContain('第一拍');
    const occupiedSong = makeSong({ chords: ['C'] });
    const result = setMultiMeasureRestAtBar(occupiedSong, firstBeat, 4);
    expect(result.error).toContain('清空');
    expect(result.song).toBe(occupiedSong);
  });

  it('allows changing the count of an existing multi-measure rest', () => {
    const song = makeSong({ chords: ['|4|', '', '', ''] });
    expect(setMultiMeasureRestAtBar(song, firstBeat, 8).song.sections[0].bars[0].chords[0]).toBe('|8|');
  });
});

describe('preview beat targeting', () => {
  it('starts an empty bar at beat one regardless of the tapped area', () => {
    expect(resolvePreviewChordSlotIndex({ chords: [] }, 4, 3)).toBe(0);
  });

  it('maps either half-rest beat back to its first beat without covering the rest of the bar', () => {
    expect(resolvePreviewChordSlotIndex({ chords: ['0h', '', '', ''] }, 4, 1)).toBe(0);
    expect(resolvePreviewChordSlotIndex({ chords: ['0h', '', '', ''] }, 4, 3)).toBe(3);
  });

  it.each(['%', '0w', '|8|'])('maps every beat of %s to beat one', (token) => {
    expect(resolvePreviewChordSlotIndex({ chords: [token, '', '', ''] }, 4, 3)).toBe(0);
    expect(resolvePreviewChordSlotIndex({ chords: ['', '', token, ''] }, 4, 0)).toBe(0);
  });

  it('does not redirect an empty beat to an ordinary chord', () => {
    expect(resolvePreviewChordSlotIndex({ chords: ['C', '', '', ''] }, 4, 3)).toBe(3);
  });
});

describe('bar commands', () => {
  it('repairs duplicated legacy bar ids before preview editing', () => {
    const legacySong: Song = {
      title: 'Legacy duplicate',
      originalKey: 'C',
      currentKey: 'C',
      timeSignature: '4/4',
      sections: [{
        id: 'section-1',
        title: 'Intro',
        bars: [
          { id: 'bar-1', chords: ['C'] },
          { id: 'bar-2', chords: ['G'] },
          { id: 'bar-1', chords: ['C'] },
          { id: 'bar-2', chords: ['G'] }
        ]
      }]
    };

    const repaired = ensureSongEditingIds(legacySong);
    const repairedIds = repaired.sections[0].bars.map((bar) => bar.id);

    expect(repairedIds[0]).toBe('bar-1');
    expect(repairedIds[1]).toBe('bar-2');
    expect(new Set(repairedIds).size).toBe(4);
    expect(repaired.sections[0].bars.map((bar) => bar.chords)).toEqual([
      ['C'], ['G'], ['C'], ['G']
    ]);
    expect(legacySong.sections[0].bars.map((bar) => bar.id)).toEqual(['bar-1', 'bar-2', 'bar-1', 'bar-2']);
    expect(ensureSongEditingIds(repaired)).toBe(repaired);
  });

  it('repairs duplicate section ids as well as duplicate bar ids', () => {
    const corruptedSong: Song = {
      title: 'Duplicate identities',
      originalKey: 'C',
      currentKey: 'C',
      timeSignature: '4/4',
      sections: [
        { id: 'duplicate-section', title: 'Verse', bars: [{ id: 'duplicate-bar', chords: ['1'] }] },
        { id: 'duplicate-section', title: 'Chorus', bars: [{ id: 'duplicate-bar', chords: ['4'] }] }
      ]
    };

    const repaired = ensureSongEditingIds(corruptedSong);

    expect(new Set(repaired.sections.map((section) => section.id)).size).toBe(2);
    expect(new Set(repaired.sections.flatMap((section) => section.bars.map((bar) => bar.id))).size).toBe(2);
    expect(repaired.sections[0].id).toBe('duplicate-section');
    expect(repaired.sections[1].id).not.toBe('duplicate-section');
  });

  it('removes failed empty sections while preserving named blank bars and unnamed music', () => {
    const corruptedSong: Song = {
      title: 'Repair sections',
      originalKey: 'C',
      currentKey: 'C',
      timeSignature: '4/4',
      sections: [
        { id: 'failed-zero', title: '', bars: [] },
        { id: 'failed-empty', title: '  ', bars: [{ id: 'failed-bar', chords: [] }] },
        { id: 'named-blank', title: 'Verse', bars: [{ id: 'intentional-blank', chords: [] }] },
        { id: 'unnamed-music', title: '', bars: [{ id: 'music-bar', chords: ['1'] }] }
      ]
    };

    const repaired = repairSongStructure(corruptedSong);

    expect(repaired.sections.map((section) => section.id)).toEqual(['named-blank', 'unnamed-music']);
    expect(repaired.sections[0].bars.map((bar) => bar.id)).toEqual(['intentional-blank']);
    expect(repaired.sections[1].bars.map((bar) => bar.id)).toEqual(['music-bar']);
  });

  it('keeps one writable section when an entire song only contains failed drafts', () => {
    const emptyDraftSong: Song = {
      title: 'All empty',
      originalKey: 'C',
      currentKey: 'C',
      timeSignature: '4/4',
      sections: [
        { id: 'failed-a', title: '', bars: [] },
        { id: 'failed-b', title: '', bars: [{ id: 'failed-b-bar', chords: [] }] }
      ]
    };

    const repaired = repairSongStructure(emptyDraftSong);

    expect(repaired.sections).toHaveLength(1);
    expect(repaired.sections[0].bars).toHaveLength(1);
    expect(repaired.sections[0].id).toBe('failed-a');
  });

  it('keeps repeat end and final bar mutually exclusive', () => {
    const song = makeSong({ chords: [], repeatEnd: true });
    const edited = updateEditableBarFields(song, { sectionId: 'section-1', barId: 'bar-1' }, { finalBar: true });
    expect(edited.sections[0].bars[0]).toMatchObject({ finalBar: true, repeatEnd: false });
  });

  it.each(['repeatEnd', 'finalBar', 'doubleBar'] as const)('selects %s without leaving conflicting right barlines', (field) => {
    const song = makeSong({ chords: ['C'], repeatStart: true, repeatEnd: true, finalBar: true, doubleBar: true });
    const edited = updateEditableBarFields(song, { sectionId: 'section-1', barId: 'bar-1' }, { [field]: true });
    const bar = edited.sections[0].bars[0];
    for (const candidate of ['repeatEnd', 'finalBar', 'doubleBar'] as const) expect(bar[candidate]).toBe(candidate === field);
    expect(bar.repeatStart).toBe(true);
    expect(bar.chords).toEqual(['C']);
  });

  it('allows repeat start and repeat end on the same bar', () => {
    const song = makeSong({ chords: [], repeatStart: true });
    const edited = updateEditableBarFields(song, { sectionId: 'section-1', barId: 'bar-1' }, { repeatEnd: true });
    expect(edited.sections[0].bars[0]).toMatchObject({ repeatStart: true, repeatEnd: true, finalBar: false });
  });

  it.each(['doubleBar', 'repeatEnd', 'finalBar'] as const)('remembers manual removal of %s, without treating unrelated edits as a single-line choice', field => {
    const song = makeSong({ chords: ['C'], [field]: true });
    const target = { sectionId: 'section-1', barId: 'bar-1' };
    const single = updateEditableBarFields(song, target, { [field]: false });
    expect(single.sections[0].bars[0].singleBar).toBe(true);
    expect(updateEditableBarFields(single, target, { annotation: 'Quiet' }).sections[0].bars[0].singleBar).toBe(true);
    expect(updateEditableBarFields(single, target, { [field]: true }).sections[0].bars[0].singleBar).toBeUndefined();
    expect(updateEditableBarFields(makeSong({ chords: ['C'], doubleBar: false }), target, { annotation: 'Quiet' }).sections[0].bars[0].singleBar).toBeUndefined();
  });

  it('toggles shortcut ending numbers in sorted comma order', () => {
    expect(toggleEndingNumber(undefined, '1')).toBe('1');
    expect(toggleEndingNumber('1', '2')).toBe('1,2');
    expect(toggleEndingNumber('2', '1')).toBe('1,2');
    expect(toggleEndingNumber('1,2,3', '2')).toBe('1,3');
    expect(toggleEndingNumber('1', '1')).toBeUndefined();
  });

  it('inserts, duplicates, and deletes bars immutably', () => {
    const song = makeSong({ chords: ['C'] });
    const inserted = insertBar(song, { sectionId: 'section-1', barId: 'bar-1' }, 'after', { id: 'bar-2', chords: [] });
    const duplicated = duplicateBar(inserted, { sectionId: 'section-1', barId: 'bar-1' });
    const duplicateId = duplicated.sections[0].bars[1].id;
    expect(duplicateId).not.toBe('bar-1');
    expect(duplicated.sections[0].bars).toHaveLength(3);
    expect(deleteBar(duplicated, { sectionId: 'section-1', barId: duplicateId! }).sections[0].bars).toHaveLength(2);
    expect(song.sections[0].bars).toHaveLength(1);
  });

  it('removes an empty section when its only bar is deleted but keeps the last section', () => {
    const multiSectionSong: Song = {
      title: 'Delete section bar',
      originalKey: 'C',
      currentKey: 'C',
      timeSignature: '4/4',
      sections: [
        { id: 'section-1', title: 'Verse', bars: [{ id: 'bar-1', chords: ['C'] }] },
        { id: 'section-2', title: '', bars: [{ id: 'bar-2', chords: [] }] }
      ]
    };

    expect(deleteBar(multiSectionSong, { sectionId: 'section-2', barId: 'bar-2' }).sections.map((section) => section.id)).toEqual(['section-1']);
    expect(deleteBar(makeSong({ chords: [] }), { sectionId: 'section-1', barId: 'bar-1' }).sections[0].bars).toHaveLength(0);
  });

  it.each([false, true])('disconnects rhythm ties when deleting a whole measure (across section: %s)', acrossSection => {
    const source: Bar = { id: 'a', chords: [], rhythm: 'h~  h^~', rhythmVoices: [
      { id: 'kick', label: 'Kick', rhythm: 'w~' }, { id: 'snare', label: 'Snare', rhythm: 'q~ q' }
    ] };
    const removed: Bar = { id: 'b', chords: [], rhythm: 'q', rhythmVoices: [{ id: 'kick2', label: 'Kick', rhythm: 'q' }] };
    const survivor: Bar = { ...removed, id: 'c' };
    const song = { ...makeSong({ chords: [] }), sections: acrossSection
      ? [{ id: 'first', title: 'A', bars: [source] }, { id: 'middle', title: 'B', bars: [removed] }, { id: 'last', title: 'C', bars: [survivor] }]
      : [{ id: 'first', title: 'A', bars: [source, removed, survivor] }] };
    const result = deleteBar(song, { sectionId: acrossSection ? 'middle' : 'first', barId: 'b' });
    const bars = result.sections.flatMap(section => section.bars);
    expect(bars[0].rhythm).toBe('h~  h^');
    expect(bars[0].rhythmVoices?.map(voice => voice.rhythm)).toEqual(['w', 'q~ q']);
    expect(bars[1]).toBe(survivor);
    expect(source.rhythm).toBe('h~  h^~');
  });

  it('toggles ending shortcut digits across selected bars', () => {
    const multiBarSong: Song = {
      title: 'Batch ending',
      originalKey: 'C',
      currentKey: 'C',
      timeSignature: '4/4',
      sections: [{
        id: 'section-1',
        title: 'Verse',
        bars: [
          { id: 'bar-1', chords: ['C'] },
          { id: 'bar-2', chords: ['G'], ending: '1' },
          { id: 'bar-3', chords: ['Am'] }
        ]
      }]
    };
    const targets = [
      { sectionId: 'section-1', barId: 'bar-1' },
      { sectionId: 'section-1', barId: 'bar-2' }
    ];

    const withOne = setEndingForBars(multiBarSong, targets, '1', 'toggle-digit');
    expect(withOne.sections[0].bars.map((bar) => bar.ending)).toEqual(['1', undefined, undefined]);

    const withOneTwo = setEndingForBars(withOne, targets, '2', 'toggle-digit');
    expect(withOneTwo.sections[0].bars.map((bar) => bar.ending)).toEqual(['1,2', '2', undefined]);

    const cleared = setEndingForBars(withOneTwo, targets, undefined);
    expect(cleared.sections[0].bars.map((bar) => bar.ending)).toEqual([undefined, undefined, undefined]);
  });

  it('copies selected bars in chart order instead of click order', () => {
    const multiSectionSong: Song = {
      title: 'Copy order',
      originalKey: 'C',
      currentKey: 'C',
      timeSignature: '4/4',
      sections: [
        { id: 'section-1', title: 'Verse', bars: [{ id: 'bar-1', chords: ['C'] }, { id: 'bar-2', chords: ['Dm'] }] },
        { id: 'section-2', title: 'Chorus', bars: [{ id: 'bar-3', chords: ['G'] }] }
      ]
    };

    expect(copyBarsForClipboard(multiSectionSong, [
      { sectionId: 'section-2', barId: 'bar-3' },
      { sectionId: 'section-1', barId: 'bar-1' }
    ]).map((bar) => bar.id)).toEqual(['bar-1', 'bar-3']);
  });

  it('pastes copied bars into an empty target while preserving the target id', () => {
    const pasteSong: Song = {
      title: 'Paste empty',
      originalKey: 'C',
      currentKey: 'C',
      timeSignature: '4/4',
      sections: [{
        id: 'section-1',
        title: 'Verse',
        bars: [
          { id: 'bar-1', chords: ['C'], riff: '1' },
          { id: 'bar-2', chords: ['G'] },
          { id: 'blank', chords: [] }
        ]
      }]
    };
    const copiedBars = copyBarsForClipboard(pasteSong, [
      { sectionId: 'section-1', barId: 'bar-1' },
      { sectionId: 'section-1', barId: 'bar-2' }
    ]);

    const result = pasteBarsAtBar(pasteSong, { sectionId: 'section-1', barId: 'blank' }, copiedBars, 'replace-empty');

    expect(result.pastedBarIds[0]).toBe('blank');
    expect(result.song.sections[0].bars.map((bar) => bar.id)).toHaveLength(4);
    expect(result.song.sections[0].bars[2]).toMatchObject({ id: 'blank', chords: ['C'], riff: '1' });
    expect(result.song.sections[0].bars[3].id).not.toBe('bar-2');
    expect(result.song.sections[0].bars[3].chords).toEqual(['G']);
  });

  it('pastes copied bars before or after non-empty targets without overwriting them', () => {
    const pasteSong: Song = {
      title: 'Paste around',
      originalKey: 'C',
      currentKey: 'C',
      timeSignature: '4/4',
      sections: [{
        id: 'section-1',
        title: 'Verse',
        bars: [
          { id: 'bar-1', chords: ['C'] },
          { id: 'bar-2', chords: ['G'] }
        ]
      }]
    };
    const copiedBars = copyBarsForClipboard(pasteSong, [{ sectionId: 'section-1', barId: 'bar-1' }]);
    const unchanged = pasteBarsAtBar(pasteSong, { sectionId: 'section-1', barId: 'bar-2' }, copiedBars, 'replace-empty');
    const before = pasteBarsAtBar(pasteSong, { sectionId: 'section-1', barId: 'bar-2' }, copiedBars, 'before');
    const after = pasteBarsAtBar(pasteSong, { sectionId: 'section-1', barId: 'bar-2' }, copiedBars, 'after');

    expect(unchanged.song).toBe(pasteSong);
    expect(before.song.sections[0].bars.map((bar) => bar.chords[0])).toEqual(['C', 'C', 'G']);
    expect(after.song.sections[0].bars.map((bar) => bar.chords[0])).toEqual(['C', 'G', 'C']);
    expect(before.song.sections[0].bars[2].id).toBe('bar-2');
    expect(after.song.sections[0].bars[1].id).toBe('bar-2');
  });
});

describe('special-token beat ownership', () => {
  it.each(['2/4', '3/4', '4/4', '6/8', '7/8'])('makes %% own the full %s measure', (timeSignature) => {
    const beatCount = Number.parseInt(timeSignature, 10);
    expect(getChordTokenBeatSpan('%', beatCount)).toBe(beatCount);
    const ownership = getChordDisplaySlotOwnership(['%', ...Array.from({ length: beatCount - 1 }, () => '')], beatCount);
    expect(ownership).toHaveLength(beatCount);
    expect(ownership.every((slot) => slot?.ownerSlotIndex === 0 && slot.span === beatCount)).toBe(true);
  });

  it.each(['2/4', '3/4', '4/4', '6/8', '7/8'])('keeps 0h at exactly two preview beats in %s', (timeSignature) => {
    const beatCount = Number.parseInt(timeSignature, 10);
    expect(getChordTokenBeatSpan('0h', beatCount)).toBe(2);
    const ownership = getChordDisplaySlotOwnership(['0h', ...Array.from({ length: beatCount - 1 }, () => '')], beatCount);
    expect(ownership[0]).toMatchObject({ ownerSlotIndex: 0, span: 2, covered: false });
    expect(ownership[1]).toMatchObject({ ownerSlotIndex: 0, span: 2, covered: true });
    if (beatCount > 2) expect(ownership[2]).toBeNull();
  });

  it('rejects a half rest on the final beat', () => {
    const song = makeSong({ chords: ['C', '', '', ''] });
    const target = { sectionId: 'section-1', barId: 'bar-1', slotIndex: 3 };
    expect(getChordPlacementError(song, target, '0h')).toContain('連續兩拍');
    expect(setChordAtBeatSlot(song, target, '0h')).toBe(song);
  });

  it('clears covered chord content and its mark when inserting 0h', () => {
    const song = makeSong({
      chords: ['C', 'Dm', 'G', ''],
      chordMarks: { 0: { color: 'sky' }, 1: { color: 'rose' }, 2: { color: 'amber' } }
    });
    const edited = setChordAtBeatSlot(song, { sectionId: 'section-1', barId: 'bar-1', slotIndex: 0 }, '0h');
    expect(edited.sections[0].bars[0].chords).toEqual(['0h', '', 'G', '']);
    expect(edited.sections[0].bars[0].chordMarks).toEqual({
      0: { color: 'sky' },
      2: { color: 'amber' }
    });
  });

  it('forces a percent token to beat one and removes every other chord slot', () => {
    const song = makeSong({ chords: ['C', 'Dm', 'G', 'Am'], chordMarks: { 0: { color: 'rose' }, 2: { color: 'sky' } } });
    const edited = setChordAtBeatSlot(song, { sectionId: 'section-1', barId: 'bar-1', slotIndex: 3 }, '%');
    expect(edited.sections[0].bars[0].chords).toEqual(['%', '', '', '']);
    expect(edited.sections[0].bars[0].chordMarks).toBeUndefined();
    expect(parseChordBarText('% C', 4).error).toContain('不能和其他和弦');
  });
});

describe('section commands', () => {
  const sectionSong: Song = {
    title: 'Sections',
    originalKey: 'C',
    currentKey: 'C',
    timeSignature: '4/4',
    sections: [
      {
        id: 'section-a',
        title: 'Verse',
        bars: [
          { id: 'bar-a1', chords: ['C'] },
          { id: 'bar-a2', chords: ['F'] },
          { id: 'bar-a3', chords: ['G'] }
        ]
      }
    ]
  };

  it('splits at any non-first bar while preserving every bar id', () => {
    const result = splitSectionAtBar(sectionSong, { sectionId: 'section-a', barId: 'bar-a2' });
    expect(result.created).toBe(true);
    expect(result.sectionId).not.toBe('section-a');
    expect(result.song.sections.map((section) => section.bars.map((bar) => bar.id))).toEqual([
      ['bar-a1'],
      ['bar-a2', 'bar-a3']
    ]);
    expect(result.song.sections[1]).toMatchObject({ title: '' });
  });

  it('does not split the first bar and updates a section title by id', () => {
    const result = splitSectionAtBar(sectionSong, { sectionId: 'section-a', barId: 'bar-a1' });
    expect(result.created).toBe(false);
    expect(result.song).toBe(sectionSong);
    expect(updateSectionTitle(sectionSong, 'section-a', 'Chorus').sections[0].title).toBe('Chorus');
  });

  it('merges a transposed section while preserving its relative musical function', () => {
    const song: Song = {
      title: 'Merge', originalKey: 'C', currentKey: 'C', timeSignature: '4/4',
      sections: [
        { id: 'a', title: 'A', bars: [{ id: 'a1', chords: ['C'] }] },
        { id: 'b', title: 'B', keyChangeTo: 'D', bars: [{ id: 'b1', chords: ['D', '1', '0h'], riff: '1 2 3 4' }] },
        { id: 'c', title: 'C', bars: [{ id: 'c1', chords: ['D'] }] },
        { id: 'd', title: 'D', keyChangeTo: 'E', bars: [{ id: 'd1', chords: ['E'] }] }
      ]
    };
    const merged = mergeSectionToPrevious(song, 'b').song;
    expect(merged.sections.map((section) => section.id)).toEqual(['a', 'c', 'd']);
    expect(merged.sections[0].bars[1]).toMatchObject({ id: 'b1', chords: ['C', '1', '0h'], riff: '1 2 3 4' });
    expect(merged.sections[1].bars[0].chords).toEqual(['C']);
    expect(merged.sections[2]).toMatchObject({ id: 'd', keyChangeTo: 'E' });
    expect(merged.sections[2].bars[0].chords).toEqual(['E']);
  });

  it('reorders full sections and keeps all bars and ids together', () => {
    const split = splitSectionAtBar(sectionSong, { sectionId: 'section-a', barId: 'bar-a2' }).song;
    const secondId = split.sections[1].id!;
    const reordered = reorderSection(split, secondId, 'section-a', 'before');
    expect(reordered.sections.map((section) => section.id)).toEqual([secondId, 'section-a']);
    expect(reordered.sections[0].bars.map((bar) => bar.id)).toEqual(['bar-a2', 'bar-a3']);
  });

  it('reorders sections without dropping or duplicating intentional blank bars', () => {
    const songWithBlankBars: Song = {
      ...sectionSong,
      sections: [
        {
          id: 'section-a',
          title: 'Verse',
          bars: [
            { id: 'a-1', chords: ['1'] },
            { id: 'a-blank', chords: [] }
          ]
        },
        {
          id: 'section-b',
          title: 'Chorus',
          bars: [
            { id: 'b-1', chords: ['4'] },
            { id: 'b-blank', chords: [] }
          ]
        }
      ]
    };

    const reordered = reorderSection(songWithBlankBars, 'section-b', 'section-a', 'before');

    expect(reordered.sections.map((section) => section.id)).toEqual(['section-b', 'section-a']);
    expect(reordered.sections[0].bars.map((bar) => bar.id)).toEqual(['b-1', 'b-blank']);
    expect(reordered.sections[1].bars.map((bar) => bar.id)).toEqual(['a-1', 'a-blank']);
  });

  it('duplicates a full section after the source with fresh section and bar ids', () => {
    const original = structuredClone(sectionSong);
    const result = duplicateSection(sectionSong, 'section-a');

    expect(result.created).toBe(true);
    expect(result.song.sections).toHaveLength(2);
    expect(result.song.sections[1]).toMatchObject({ title: 'Verse' });
    expect(result.song.sections[1].id).not.toBe('section-a');
    expect(result.song.sections[1].bars.map((bar) => bar.id)).not.toEqual(
      sectionSong.sections[0].bars.map((bar) => bar.id)
    );
    expect(result.song.sections[1].bars.map((bar) => bar.chords)).toEqual(
      sectionSong.sections[0].bars.map((bar) => bar.chords)
    );
    expect(sectionSong).toEqual(original);
  });

  it('inserts before the first section without changing its music or key change', () => {
    const original = structuredClone(sectionSong);
    const result = insertSectionBefore(sectionSong, 'section-a');
    expect(result.created).toBe(true);
    expect(result.song.sections.map(section => section.id)).toEqual([result.sectionId, 'section-a']);
    expect(result.song.sections[0].bars).toEqual([{ id: result.firstBarId, chords: [] }]);
    expect(result.song.sections[1]).toEqual(sectionSong.sections[0]);
    expect(sectionSong).toEqual(original);
    expect(insertSectionBefore(sectionSong, 'missing').song).toBe(sectionSong);
  });

  it('inserts a new blank section after the source section', () => {
    const result = insertSectionAfter(sectionSong, 'section-a');

    expect(result.created).toBe(true);
    expect(result.song.sections).toHaveLength(2);
    expect(result.song.sections[0].id).toBe('section-a');
    expect(result.song.sections[1]).toMatchObject({ title: '' });
    expect(result.song.sections[1].id).not.toBe('section-a');
    expect(result.song.sections[1].bars).toHaveLength(1);
    expect(result.song.sections[1].bars[0]).toMatchObject({ chords: [] });
    expect(result.firstBarId).toBe(result.song.sections[1].bars[0].id);
  });

  it('preserves intentionally blank source bars when inserting a new section', () => {
    const songWithTrailingEmptyBars: Song = {
      ...sectionSong,
      sections: [
        {
          ...sectionSong.sections[0],
          bars: [
            ...sectionSong.sections[0].bars,
            { id: 'empty-a', chords: [] },
            { id: 'empty-b', chords: [''] }
          ]
        }
      ]
    };
    const result = insertSectionAfter(songWithTrailingEmptyBars, 'section-a');

    expect(result.song.sections[0].bars.map((bar) => bar.id)).toEqual(['bar-a1', 'bar-a2', 'bar-a3', 'empty-a', 'empty-b']);
    expect(result.song.sections[1].id).toBe(result.sectionId);
  });

  it('keeps the inherited key when duplicating or deleting a key-change section', () => {
    const song: Song = {
      title: 'Key sections', originalKey: 'C', currentKey: 'C', timeSignature: '4/4',
      sections: [
        { id: 'a', title: 'Verse', bars: [{ id: 'a1', chords: ['C'] }] },
        { id: 'b', title: 'Bridge', keyChangeTo: 'D', bars: [{ id: 'b1', chords: ['D'] }] },
        { id: 'c', title: 'Chorus', bars: [{ id: 'c1', chords: ['D'] }] }
      ]
    };

    const duplicated = duplicateSection(song, 'b').song;
    expect(duplicated.sections[2].keyChangeTo).toBeUndefined();
    expect(duplicated.sections[2].bars[0].chords).toEqual(['D']);

    const deleted = deleteSection(song, 'b');
    expect(deleted.sections.map((section) => section.id)).toEqual(['a', 'c']);
    expect(deleted.sections[1].keyChangeTo).toBe('D');
    expect(deleted.sections[1].bars[0].chords).toEqual(['D']);
  });

  it('tracks per-bar key changes from the changed bar forward', () => {
    const song: Song = {
      title: 'Bar keys', originalKey: 'C', currentKey: 'C', timeSignature: '4/4',
      sections: [
        {
          id: 'a',
          title: 'Verse',
          bars: [
            { id: 'a1', chords: ['C'] },
            { id: 'a2', keyChangeTo: 'D', chords: ['D'] },
            { id: 'a3', chords: ['G'] }
          ]
        },
        {
          id: 'b',
          title: 'Chorus',
          bars: [{ id: 'b1', chords: ['D'] }]
        }
      ]
    };

    const states = getSongKeyStates(song);
    expect(states.barBaseKeys).toEqual([['C', 'C', 'D'], ['D']]);
    expect(states.barActiveKeys).toEqual([['C', 'D', 'D'], ['D']]);
    expect(getBarStoredKey(song, { sectionId: 'a', barId: 'a1' })).toBe('C');
    expect(getBarStoredKey(song, { sectionId: 'a', barId: 'a2' })).toBe('D');
    expect(getBarStoredKey(song, { sectionId: 'b', barId: 'b1' })).toBe('D');
  });

  it('tracks per-bar time signatures from the changed bar forward', () => {
    const song: Song = {
      title: 'Meter changes', originalKey: 'C', currentKey: 'C', timeSignature: '4/4',
      sections: [
        {
          id: 'a',
          title: 'Verse',
          bars: [
            { id: 'a1', timeSignature: '5/4', chords: ['C'] },
            { id: 'a2', chords: ['G'] },
            { id: 'a3', timeSignature: '3/4', chords: ['F'] }
          ]
        },
        {
          id: 'b',
          title: 'Chorus',
          bars: [{ id: 'b1', chords: ['Dm'] }]
        }
      ]
    };

    const states = getSongTimeSignatureStates(song);
    expect(states.barBaseTimeSignatures).toEqual([['4/4', '5/4', '5/4'], ['3/4']]);
    expect(states.barActiveTimeSignatures).toEqual([['5/4', '5/4', '3/4'], ['3/4']]);
    expect(getBeatCount(song, song.sections[0].bars[1])).toBe(5);
    expect(getBeatCount(song, song.sections[0].bars[2])).toBe(3);
    expect(getBeatCount(song, song.sections[1].bars[0])).toBe(3);
  });

  it('keeps indexed render lookups in their revision and reads the current meter for each standalone command', () => {
    const change: Bar = { chords: [], timeSignature: '3/4' };
    const next: Bar = { id: 'next', chords: [] };
    const song: Song = { ...sectionSong, timeSignature: '4/4', sections: [{ title: 'A', bars: [change, next] }] };
    const before = createSongMeterIndex(song);
    expect(before.effective(change)).toBe('3/4');
    expect(before.effective({ id: 'next' })).toBe('3/4');
    change.timeSignature = '2/4';
    change.partialMeasure = true;
    expect(getEffectiveTimeSignatureForBar(song, change)).toBe('2/4');
    expect(getStructuralTimeSignatureForBar(song, change)).toBe('4/4');
    expect(getBeatCount(song, next)).toBe(4);
    expect(getSongTimeSignatureStates(song).barActiveTimeSignatures).toEqual([['2/4', '4/4']]);
    expect(before.effective(next)).toBe('3/4');
    expect(createSongMeterIndex(song).effective(next)).toBe('4/4');
  });

  it('uses a partial measure length for one bar without changing the following meter', () => {
    const song: Song = {
      title: 'Pickup complement', originalKey: 'C', currentKey: 'C', timeSignature: '4/4',
      sections: [
        { id: 'verse', title: 'Verse', bars: [
          { id: 'full', chords: ['C'] },
          { id: 'short', chords: ['G'], timeSignature: '3/4', partialMeasure: true },
          { id: 'next', chords: ['F'] }
        ] },
        { id: 'chorus', title: 'Chorus', bars: [{ id: 'later', chords: ['Dm'] }] }
      ]
    };
    const states = getSongTimeSignatureStates(song);
    expect(states.barBaseTimeSignatures).toEqual([['4/4', '4/4', '4/4'], ['4/4']]);
    expect(states.barActiveTimeSignatures).toEqual([['4/4', '3/4', '4/4'], ['4/4']]);
    expect(getBeatCount(song, song.sections[0].bars[1])).toBe(3);
    expect(getBeatCount(song, song.sections[0].bars[2])).toBe(4);
  });

  it('merges only a previously named non-first section when its title is cleared', () => {
    const base: Song = {
      ...sectionSong,
      sections: [
        sectionSong.sections[0],
        { id: 'section-b', title: 'Chorus', bars: [{ id: 'bar-b1', chords: ['G'] }] }
      ]
    };
    const merged = finalizeSectionTitleEdit({ baseSong: base, draftSong: base, sectionId: 'section-b', title: '   ' });
    expect(merged.sections).toHaveLength(1);
    expect(merged.sections[0].bars.map((bar) => bar.id)).toEqual(['bar-a1', 'bar-a2', 'bar-a3', 'bar-b1']);

    const restoredFirst = finalizeSectionTitleEdit({ baseSong: base, draftSong: base, sectionId: 'section-a', title: '' });
    expect(restoredFirst.sections[0].title).toBe('Verse');
  });

  it('cancels a newly split section when its title stays blank', () => {
    const split = splitSectionAtBar(sectionSong, { sectionId: 'section-a', barId: 'bar-a2' });
    const finishedSplit = finalizeSectionTitleEdit({
      baseSong: sectionSong,
      draftSong: split.song,
      sectionId: split.sectionId,
      title: ''
    });
    expect(finishedSplit).toBe(sectionSong);
    expect(finishedSplit.sections).toHaveLength(1);
    expect(finishedSplit.sections[0].bars.map((bar) => bar.id)).toEqual(['bar-a1', 'bar-a2', 'bar-a3']);
  });

  it('cancels a newly inserted blank section when its title stays blank', () => {
    const inserted = insertSectionAfter(sectionSong, 'section-a');
    const finishedInsert = finalizeSectionTitleEdit({
      baseSong: sectionSong,
      draftSong: inserted.song,
      sectionId: inserted.sectionId,
      title: '   '
    });
    expect(finishedInsert).toBe(sectionSong);
  });

  it('keeps an originally blank section when its title stays blank', () => {
    const blankBase: Song = {
      ...sectionSong,
      sections: [{ ...sectionSong.sections[0], title: '' }]
    };
    expect(finalizeSectionTitleEdit({
      baseSong: blankBase,
      draftSong: blankBase,
      sectionId: 'section-a',
      title: ''
    }).sections).toHaveLength(1);
  });
});

describe('edit what you see conversion', () => {
  it.each(['b6', '#5', 'b7', '#6', '1/b6', '1/#5', '1/b7', 'b6maj7', 'b6m7/3', '3/#5', '3/b6', '7/#2', '2/#4'])('keeps the explicit %s degree through storage and every key change', input => {
    for (const storedKey of ALL_KEYS) for (const displayedKey of ALL_KEYS) {
      for (const storageMode of ['letters', 'nashville'] as const) {
        const stored = convertDisplayedChordToStoredChord({ input, inputMode: 'nashville', storageMode, storedKey, displayedKey });
        const displayed = convertStoredChordToDisplayedChord({ chord: stored, storageMode: isNashville(stored) ? 'nashville' : 'letters', outputMode: 'nashville', storedKey, displayedKey });
        expect(displayed, `${input} ${storedKey} → ${displayedKey} (${storageMode})`).toBe(input);
      }
    }
  });

  it.each([
    ['3/#5', 'E/G#'], ['37/#5', 'E7/G#'], ['7/#2', 'B/D#'],
    ['2/#4', 'D/F#'], ['6/#1', 'A/C#'], ['4m/b6', 'Fm/Ab'],
    ['1/b6', 'C/Ab'], ['1/b7', 'C/Bb'], ['b6', 'Ab'], ['b7', 'Bb'],
    ['b6maj7', 'Abmaj7'], ['b7/4', 'Bb/F'], ['b6m7/3', 'Abm7/E'],
    ['3/b6', 'E/Ab'], ['7/b3', 'B/Eb'], ['1/#6', 'C/A#'],
    ['1/b5', 'C/Gb'], ['1/#4', 'C/F#'], ['/b6', '/Ab'], ['/#5', '/G#'],
    ['(3/#5)', '(E/G#)'], ['5/6m', 'G/Am']
  ])('displays stored %s in C without losing its degree spelling through the original key', (chord, expected) => {
    for (const storedKey of ALL_KEYS) {
      expect(convertStoredChordToDisplayedChord({
        chord, storageMode: 'nashville', outputMode: 'letters', storedKey, displayedKey: 'C'
      }), `${chord} stored in ${storedKey}`).toBe(expected);
      expect(convertStoredChordToDisplayedChord({
        chord, storageMode: 'nashville', outputMode: 'nashville', storedKey, displayedKey: 'C'
      })).toBe(chord);
    }
  });

  it.each([
    ['3/#5', 'D', 'F#/A#'], ['3/#5', 'F', 'A/C#'],
    ['3/#5', 'Db', 'F/A'], ['3/#5', 'Ab', 'C/E'],
    ['1/b6', 'D', 'D/Bb'], ['1/b6', 'F', 'F/Db'],
    ['1/b6', 'Ab', 'Ab/Fb'], ['1/b7', 'D', 'D/C'],
    ['1/b7', 'Ab', 'Ab/Gb'], ['7/#2', 'D', 'C#/E#']
  ] as const)('preserves %s when displaying in %s from every storage key', (chord, displayedKey, expected) => {
    for (const storedKey of ALL_KEYS) {
      expect(convertStoredChordToDisplayedChord({ chord, storageMode: 'nashville', outputMode: 'letters', storedKey, displayedKey })).toBe(expected);
    }
  });

  it.each(['E/G#', 'E/Ab', 'C/Ab', 'C/Bb', 'B/D#', 'B/Eb'])('does not guess away the explicitly authored letter spelling %s', chord => {
    expect(convertStoredChordToDisplayedChord({ chord, storageMode: 'letters', outputMode: 'letters', storedKey: 'C', displayedKey: 'C' })).toBe(chord);
  });

  it('retains the distinction between flat six and sharp five in roots and slash basses', () => {
    expect(parseNashvilleToChord('b6', 'Ab')).toBe('Fb');
    expect(parseNashvilleToChord('#5', 'Ab')).toBe('E');
    expect(getNashvilleNumber('Fb', 'Ab')).toBe('b6');
    expect(getNashvilleNumber('E', 'Ab')).toBe('#5');
    expect(getNashvilleNumber('C/Ab', 'C')).toBe('1/b6');
    expect(getNashvilleNumber('C/G#', 'C')).toBe('1/#5');
  });

  const displayStoredAgain = (stored: string, storedKey: Key, displayedKey: Key) => (
    transposeChord(stored, getTransposeOffset(storedKey, displayedKey), displayedKey, false, storedKey)
  );

  it('inverse-converts a displayed letter chord to the section storage key', () => {
    const stored = convertDisplayedChordToStoredChord({
      input: 'F',
      inputMode: 'letters',
      storageMode: 'letters',
      displayedKey: 'D',
      storedKey: 'C'
    });
    expect(displayStoredAgain(stored, 'C', 'D')).toBe('F');
  });

  it('round-trips slash bass chords', () => {
    const stored = convertDisplayedChordToStoredChord({
      input: 'D/F#',
      inputMode: 'letters',
      storageMode: 'letters',
      displayedKey: 'D',
      storedKey: 'C'
    });
    expect(stored).toBe('C/E');
    expect(displayStoredAgain(stored, 'C', 'D')).toBe('D/F#');
  });

  it.each(['Cb', 'Fb', 'B#', 'E#'])('preserves the explicit %s spelling when no transposition is needed', (chord) => {
    const stored = convertDisplayedChordToStoredChord({
      input: chord,
      inputMode: 'letters',
      storageMode: 'letters',
      displayedKey: 'C',
      storedKey: 'C'
    });
    expect(stored).toBe(chord);
    expect(convertStoredChordToDisplayedChord({
      chord: stored,
      storageMode: 'letters',
      outputMode: 'letters',
      storedKey: 'C',
      displayedKey: 'C'
    })).toBe(chord);
    expect(transposeChordForDisplay(chord, 0, 'C', 'C')).toBe(chord);
  });

  it('still respells an enharmonic key change with a zero semitone offset', () => {
    expect(transposeChordForDisplay('C#', 0, 'Db', 'C#')).toBe('Db');
  });

  it('preserves Nashville storage while accepting the displayed chord', () => {
    const stored = convertDisplayedChordToStoredChord({
      input: 'D/F#',
      inputMode: 'letters',
      storageMode: 'nashville',
      displayedKey: 'D',
      storedKey: 'C'
    });
    expect(stored).toBe('1/3');
    expect(displayStoredAgain(parseNashvilleToChord(stored, 'C'), 'C', 'D')).toBe('D/F#');
  });

  it('renders stored Nashville chords in either input keyboard without rewriting storage', () => {
    expect(convertStoredChordToDisplayedChord({
      chord: '1/3',
      storageMode: 'nashville',
      outputMode: 'letters',
      storedKey: 'C',
      displayedKey: 'D'
    })).toBe('D/F#');
    expect(convertStoredChordToDisplayedChord({
      chord: '1/3',
      storageMode: 'nashville',
      outputMode: 'nashville',
      storedKey: 'C',
      displayedKey: 'D'
    })).toBe('1/3');
  });
});

describe('half-diminished manual input aliases', () => {
  it.each([
    ['Em7-5', 'Em7b5'],
    ['em7-5', 'Em7b5'],
    ['Ebm7-5/Gb', 'Ebm7b5/Gb'],
    ['(Em7-5/Bb)', '(Em7b5/Bb)'],
    ['Em7-5<^~', 'Em7b5<^~'],
    ['E-7', 'E-7'], ['E-5', 'E-5'], ['EM7-5', 'EM7-5'],
    ['Em7-50', 'Em7-50'], ['Cmystery-5', 'Cmystery-5'],
    ['%', '%'], ['/', '/'], ['|4|', '|4|'], ['0_', '0_']
  ])('accepts %s without broad minus-sign replacement', (input, expected) => {
    expect(normalizeChordTextInput(input, 'letters')).toBe(expected);
  });

  it('keeps numeric roots and empty beats while normalizing the quality', () => {
    expect(normalizeChordTextInput('b3m7-5/5', 'nashville')).toBe('b3m7b5/5');
    expect(normalizeChordBeatTokens(['Em7-5', '', '2m7-5', ''], 4)).toEqual({ chords: ['Em7b5', '', '2m7b5', ''], error: null });
  });

  it('normalizes whole-bar text in timed and untimed measures', () => {
    const target = { sectionId: 'section-1', barId: 'bar-1' };
    const timed = makeSong({ chords: ['C'] });
    expect(setBarChordText(timed, target, 'Em7-5 Bm7-5').chords).toEqual(['Em7b5', 'Bm7b5']);
    const untimed = makeSong({ chords: ['C'], chordTimingUnspecified: true });
    expect(setBarChordText(untimed, target, 'Em7-5 Bm7-5').chords).toEqual(['Em7b5', 'Bm7b5']);
  });

  it('normalizes before converting a transposed display back to stored chords', () => {
    expect(convertDisplayedChordToStoredChord({ input: 'Em7-5/B', inputMode: 'letters', storageMode: 'letters', displayedKey: 'D', storedKey: 'C' })).toBe('Dm7b5/A');
    expect(convertDisplayedChordToStoredChord({ input: 'Em7-5', inputMode: 'letters', storageMode: 'nashville', displayedKey: 'D', storedKey: 'C' })).toBe('2m7b5');
  });
});

describe('preview chord input mode', () => {
  it.each([
    ['bb', 'Bb'],
    ['c#', 'C#'],
    ['ebm7', 'Ebm7'],
    ['bb/db', 'Bb/Db'],
    ['cMystery', 'CMystery']
  ])('normalizes letter roots in %s without rewriting quality text', (input, expected) => {
    expect(normalizeChordTextInput(input, 'letters')).toBe(expected);
  });

  it('leaves Nashville input unchanged', () => {
    expect(normalizeChordTextInput('b3m7', 'nashville')).toBe('b3m7');
  });

  it('uses the selected occupied slot format in a mixed section', () => {
    const mixedSong = makeSong({ chords: ['1', '', 'C#m', ''] });
    expect(detectSectionChordInputMode(mixedSong.sections[0])).toBe('letters');
    expect(getChordStorageModeForTarget(mixedSong, {
      sectionId: 'section-1', barId: 'bar-1', slotIndex: 0
    })).toBe('nashville');
    expect(getChordStorageModeForTarget(mixedSong, {
      sectionId: 'section-1', barId: 'bar-1', slotIndex: 2
    })).toBe('letters');
  });
});


describe('display key inheritance', () => {
  it.each([
    ['F', 'F', 'F#', 'F#'],
    ['G', 'G', 'Gb', 'Gb'],
    ['Eb', 'F', 'E', 'F#'],
    ['D', 'C', 'Ab', 'Gb']
  ] as const)('preserves %s → %s with explicit %s across bars and sections', (originalKey, currentKey, modulation, expected) => {
    const song: Song = {
      title: 'Inherited spelling', timeSignature: '4/4', originalKey, currentKey,
      sections: [
        { id: 'a', title: 'Verse', bars: [
          { id: 'a1', chords: ['1'] },
          { id: 'a2', keyChangeTo: modulation, chords: ['5'] },
          { id: 'a3', chords: ['1/3'] }
        ] },
        { id: 'b', title: 'Chorus', bars: [{ id: 'b1', chords: ['1'] }] },
        { id: 'c', title: 'Outro', keyChangeTo: originalKey, bars: [{ id: 'c1', chords: ['1'] }] }
      ]
    };
    const before = JSON.stringify(song);
    const states = getSongDisplayKeyStates(song);
    expect(states.barActiveKeys.slice(0, 2)).toEqual([[currentKey, expected, expected], [expected]]);
    expect(states.barBaseKeys.slice(0, 2)).toEqual([[currentKey, currentKey, expected], [expected]]);
    expect(states.sectionBaseKeys).toEqual([currentKey, expected, expected]);
    expect(getBarDisplayKey(song, { sectionId: 'b', barId: 'b1' })).toBe(expected);
    expect(getSongKeyStates(song).barActiveKeys[1]).toEqual([modulation]);
    expect(JSON.stringify(song)).toBe(before);
  });

  it('distinguishes an explicit enharmonic choice from the global display key', () => {
    const song: Song = { title: 'Same pitch', timeSignature: '4/4', originalKey: 'F#', currentKey: 'Gb', sections: [
      { id: 'a', title: 'Verse', bars: [
        { id: 'a1', chords: ['1'] },
        { id: 'a2', keyChangeTo: 'F#', chords: ['1'] },
        { id: 'a3', chords: ['5'] },
        { id: 'a4', keyChangeTo: 'Gb', chords: ['1'] }
      ] }
    ] };
    expect(getSongDisplayKeyStates(song).barActiveKeys).toEqual([['Gb', 'F#', 'F#', 'Gb']]);
  });

  it('changes and removes the modulation without rewriting Nashville chords', () => {
    const song: Song = { title: 'Video reproduction', timeSignature: '4/4', originalKey: 'F', currentKey: 'F', sections: [
      { id: 'a', title: 'Verse', bars: [{ id: 'a1', chords: ['1'] }, { id: 'a2', chords: ['5'] }] },
      { id: 'b', title: 'Chorus', bars: [{ id: 'b1', chords: ['1', '5', '6m', '4'] }] }
    ] };
    const changed = applyBarKeyChange(song, { sectionId: 'a', barId: 'a2' }, 'F#');
    expect(getSongDisplayKeyStates(changed).barActiveKeys).toEqual([['F', 'F#'], ['F#']]);
    expect(changed.sections[1].bars[0].chords).toEqual(song.sections[1].bars[0].chords);
    const restored = applyBarKeyChange(changed, { sectionId: 'a', barId: 'a2' });
    expect(getSongDisplayKeyStates(restored).barActiveKeys).toEqual([['F', 'F'], ['F']]);
  });
});


describe('bar cell actions', () => {
  it('clears all selected content while preserving bar identities and unselected content', () => {
    const original = makeSong({ id: 'bar-1', chords: ['C'], annotation: 'cue', tempo: 96, ending: '1', rhythm: 'q q q q', riffVoices: [{ id: 'voice', label: 'Lead', riff: '1' }] });
    original.sections[0].bars.push({ id: 'bar-2', chords: ['F'] });
    const target = [{ sectionId: 'section-1', barId: 'bar-1' }];
    const cleared = applyBarCellAction(original, target, 'clear');
    expect(cleared.sections[0].bars[0]).toEqual({ id: 'bar-1', chords: [] });
    expect(cleared.sections[0].bars[1]).toBe(original.sections[0].bars[1]);
    expect(original.sections[0].bars[0].chords).toEqual(['C']);
    const closed = applyBarCellAction(cleared, target, 'close');
    expect(closed.sections[0].bars[0].closed).toBe(true);
    expect(applyBarCellAction(closed, target, 'close')).toBe(closed);
    const reopened = applyBarCellAction(closed, target, 'reopen');
    expect(reopened.sections[0].bars[0].closed).toBeUndefined();
    expect(reopened.sections[0].bars.map(bar => bar.id)).toEqual(['bar-1', 'bar-2']);
  });

  it('does not partially close a mixed selection or hide annotation-only bars', () => {
    const original = makeSong({ id: 'bar-1', chords: [] });
    original.sections[0].bars.push({ id: 'bar-2', chords: [], annotation: 'cue' });
    const targets = original.sections[0].bars.map(bar => ({ sectionId: 'section-1', barId: bar.id! }));
    expect(applyBarCellAction(original, targets, 'close')).toBe(original);
    expect(applyBarCellAction(original, [], 'clear')).toBe(original);
    expect(applyBarCellAction(original, [{ sectionId: 'section-1', barId: 'missing' }], 'clear')).toBe(original);
  });
});

it('keeps leading and trailing boundaries independent while excluding repeat-start on the same edge', () => {
  const song = makeSong({ chords: ['C'], repeatStart: true, finalBar: true });
  const target = { sectionId: 'section-1', barId: 'bar-1' };
  const changed = updateEditableBarFields(song, target, { doubleBarStart: true });
  expect(changed.sections[0].bars[0]).toMatchObject({ doubleBarStart: true, repeatStart: false, finalBar: true });
  const restored = updateEditableBarFields(changed, target, { repeatStart: true });
  expect(restored.sections[0].bars[0]).toMatchObject({ doubleBarStart: false, repeatStart: true, finalBar: true });
});

describe('moveOffbeatToDownbeat', () => {
  it('clears only the offset of a primary chord on a compact legacy beat grid', () => {
    const bar: Bar = {chords: ['C', 'G/B'], chordMarks: {1: {beatOffset: 0.5, color: 'rose', special: true}}};
    expect(moveOffbeatToDownbeat(bar, 4, 2, 'G/B')).toEqual({...bar, chordMarks: {1: {color: 'rose', special: true}}});
  });

  it('promotes an additional chord over a counting slash and preserves the rest of the measure', () => {
    const bar: Bar = {chords: ['C','/','/','F'], chordMarks: {3:{special:true}}, annotation: 'Keep',
      chordSubdivisions: [{beat:2,offset:0.5,chord:'G/B'}, {beat:2,offset:0.75,chord:'Dm'}]};
    expect(moveOffbeatToDownbeat(bar, 4, 2, 'G/B')).toEqual({...bar,
      chords:['C','/','G/B','F'], chordSubdivisions:[{beat:2,offset:0.75,chord:'Dm'}]});
    for (const token of ['D','0','0h','%']) {
      const occupied = {...bar, chords:['C','/',token,'F']};
      expect(moveOffbeatToDownbeat(occupied,4,2,'G/B')).toBe(occupied);
    }
    const stale = moveOffbeatToDownbeat(bar,4,2,'Am');
    expect(stale).toBe(bar);
  });

  it('keeps an earlier attack in the same beat when promoting the &', () => {
    const bar: Bar = {chords:['C','G'],chordMarks:{1:{beatOffset:0.25}},chordSubdivisions:[{beat:2,offset:0.5,chord:'Dm'}]};
    expect(moveOffbeatToDownbeat(bar,4,2,'Dm')).toEqual({...bar,chords:['C','','Dm',''],chordMarks:undefined,
      chordSubdivisions:[{beat:2,offset:0.25,chord:'G'}]});
  });
});
