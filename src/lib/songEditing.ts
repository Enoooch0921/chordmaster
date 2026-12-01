import { hasUnmeteredChords, transposeUnmeteredChordLines } from '../utils/unmeteredChords';
import { canCloseBar } from '../utils/closedBar';
import { transposeChordPassVariants } from '../utils/chordPassVariants';
import { reconcileChordSubdivisions, transposeChordSubdivisions } from '../utils/chordSubdivisions';
import { canOffsetChord, getChordBeatOffset, setRawChordBeatOffset } from '../utils/chordBeatOffsets';
import { CHORD_TIMING_ARROW } from '../utils/chordModifiers';
/**
 * Pure immutable commands shared by the legacy editor and preview-first editor.
 * Long-lived edit targets use section/bar ids; array indexes never leave this
 * module.
 */
import type { Bar, ChordMark, Key, Section, Song } from '../types';
import {
  getChordDisplaySlotEntries,
  getChordDisplaySlotOwnership,
  getChordTokenBeatSpan,
  isFullBarChordToken
} from '../utils/chordSlots';
import {
  getNashvilleNumber,
  getTransposeOffset,
  isNashville,
  normalizeChordEnharmonic,
  normalizeChordQualityAliases,
  parseNashvilleToChord,
  transposeChord,
  transposeKeyPreservingSpelling,
  transposeKeyWithPreference
} from '../utils/musicUtils';
import { getEffectiveTimeSignature, removeOutgoingRhythmTie } from '../utils/rhythmUtils';

export type ChordInputMode = 'letters' | 'nashville';

export interface SongBarIdentity {
  sectionId: string;
  barId: string;
}

export interface SongChordTarget extends SongBarIdentity {
  slotIndex: number;
}

export interface SongSectionIdentity {
  sectionId: string;
}

export interface SectionMutationResult {
  song: Song;
  sectionId: string;
  firstBarId: string | null;
  created: boolean;
}

export interface LocatedSongBar {
  sectionIndex: number;
  barIndex: number;
  section: Section;
  bar: Bar;
}

export interface LocatedSongBarSelection extends LocatedSongBar {
  target: SongBarIdentity;
}

export interface ChordBeatSlot {
  chord: string;
  rawChordIndex: number | null;
}

export interface ChordTextParseResult {
  chords: string[];
  error: string | null;
}

export interface SongKeyStates {
  sectionBaseKeys: Key[];
  sectionActiveKeys: Key[];
  barBaseKeys: Key[][];
  barActiveKeys: Key[][];
}

export interface SongTimeSignatureStates {
  sectionBaseTimeSignatures: string[];
  sectionActiveTimeSignatures: string[];
  barBaseTimeSignatures: string[][];
  barActiveTimeSignatures: string[][];
}

export const toggleEndingNumber = (ending: string | undefined, digit: string): string | undefined => {
  const normalizedDigit = digit.trim();
  if (!/^[1-9]$/.test(normalizedDigit)) return ending?.trim() || undefined;

  const trimmedEnding = ending?.trim() ?? '';
  const parts = trimmedEnding
    ? trimmedEnding.split(',').map((part) => part.trim()).filter(Boolean)
    : [];
  const simpleNumericParts = parts.every((part) => /^[1-9]$/.test(part)) ? parts : [];
  const hasDigit = simpleNumericParts.includes(normalizedDigit);
  const numbers = hasDigit
    ? simpleNumericParts.filter((part) => part !== normalizedDigit)
    : [...simpleNumericParts, normalizedDigit];
  const nextEnding = Array.from(new Set(numbers))
    .sort((left, right) => Number(left) - Number(right))
    .join(',');
  return nextEnding || undefined;
};

export type EditableBarFields = Pick<
  Bar,
  | 'closed'
  | 'timeSignature'
  | 'tempo'
  | 'resetTempo'
  | 'label'
  | 'annotation'
  | 'leftMarker'
  | 'rightMarker'
  | 'leftText'
  | 'rightText'
  | 'repeatStart'
  | 'repeatEnd'
  | 'doubleBar'
  | 'singleBar'
  | 'doubleBarStart'
  | 'finalBar'
  | 'ending'
  | 'chordMarks'
  | 'chordSubdivisions'
  | 'chordPassVariants'
  | 'unmeteredChordLines'
  | 'chordTimingUnspecified'
  | 'chordKeyUnspecified'
  | 'rhythmMark'
  | 'rhythmVoices'
  | 'riffVoices'
  | 'unisonMark'
>;

const createId = (prefix: 'section' | 'bar') => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return prefix === 'section' ? `section-${crypto.randomUUID()}` : crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

export const createEmptyBar = (): Bar => ({
  id: createId('bar'),
  chords: []
});

const hasObjectEntries = (value?: object | null) => Boolean(value && Object.keys(value).length > 0);

export const isBarCompletelyEmpty = (bar?: Bar | null) => {
  if (!bar) return false;
  return bar.closed !== true && !hasUnmeteredChords(bar) && !bar.chordTimingUnspecified && !bar.chordKeyUnspecified
    && !bar.chords.some((chord) => chord.trim())
    && !bar.riff?.trim()
    && !bar.riffVoices?.length
    && !bar.rhythm?.trim()
    && !bar.rhythmVoices?.length
    && !bar.chordSubdivisions?.length
    && !bar.chordPassVariants?.length
    && !bar.label?.trim()
    && !bar.riffLabel?.trim()
    && !bar.rhythmLabel?.trim()
    && !bar.annotation?.trim()
    && !bar.leftText?.trim()
    && !bar.rightText?.trim()
    && bar.tempo == null
    && !bar.resetTempo
    && !bar.keyChangeTo
    && !bar.timeSignature?.trim()
    && !bar.leftMarker
    && !bar.rightMarker
    && !bar.repeatStart
    && !bar.repeatEnd
    && !bar.doubleBar
    && !bar.singleBar
    && !bar.doubleBarStart
    && !bar.finalBar
    && !bar.ending?.trim()
    && !hasObjectEntries(bar.chordMarks)
    && !hasObjectEntries(bar.rhythmMark)
    && !bar.unisonMark?.enabled;
};

export const createEmptySection = (title = ''): Section => ({
  id: createId('section'),
  title,
  bars: [createEmptyBar()]
});

export const cloneBarForInsert = (bar: Bar): Bar => ({
  ...structuredClone(bar),
  id: createId('bar')
});

const cloneSectionForInsert = (section: Section): Section => ({
  ...structuredClone(section),
  id: createId('section'),
  bars: section.bars.map(cloneBarForInsert)
});

export const ensureSongEditingIds = (song: Song): Song => {
  let changed = false;
  const seenSectionIds = new Set<string>();
  const seenBarIds = new Set<string>();
  const sections = song.sections.map((section) => {
    const rawSectionId = section.id?.trim();
    const sectionId = rawSectionId && !seenSectionIds.has(rawSectionId)
      ? rawSectionId
      : createId('section');
    seenSectionIds.add(sectionId);
    const bars = section.bars.map((bar) => {
      const barId = bar.id?.trim();
      if (barId && !seenBarIds.has(barId)) {
        seenBarIds.add(barId);
        return bar;
      }

      changed = true;
      const nextBarId = createId('bar');
      seenBarIds.add(nextBarId);
      return { ...bar, id: nextBarId };
    });
    if (sectionId !== section.id) changed = true;
    return sectionId === section.id && bars.every((bar, barIndex) => bar === section.bars[barIndex])
      ? section
      : { ...section, id: sectionId, bars };
  });
  return changed ? { ...song, sections } : song;
};

/**
 * Canonical structural repair used at load boundaries and before section
 * reordering. It fixes legacy duplicate identities and removes only failed
 * section drafts (unnamed + completely empty). Blank bars inside a retained
 * section are intentional writable chart space and must never be pruned.
 */
export const repairSongStructure = <T extends Song>(song: T): T => {
  const identifiedSong = ensureSongEditingIds(song);
  const retainedSections = identifiedSong.sections.filter((section) => (
    Boolean(section.title.trim())
    || section.bars.some((bar) => !isBarCompletelyEmpty(bar))
  ));
  const sourceSections = retainedSections.length > 0
    ? retainedSections
    : identifiedSong.sections.slice(0, 1);
  const sections = sourceSections.length > 0
    ? sourceSections.map((section) => (
        section.bars.length > 0
          ? section
          : { ...section, bars: [createEmptyBar()] }
      ))
    : [createEmptySection('')];
  const unchanged = identifiedSong === song
    && sections.length === song.sections.length
    && sections.every((section, index) => section === song.sections[index]);
  return unchanged ? song : { ...identifiedSong, sections } as T;
};

type MeterBar = Pick<Bar, 'id' | 'timeSignature'>;
type MeterLocation = { sectionIndex: number; barIndex: number };
const collectSongMeters = (song: Song, positions?: Map<MeterBar | string, MeterLocation>): SongTimeSignatureStates => {
  const sectionBaseTimeSignatures: string[] = [];
  const sectionActiveTimeSignatures: string[] = [];
  const barBaseTimeSignatures: string[][] = [];
  const barActiveTimeSignatures: string[][] = [];
  let activeTimeSignature = getEffectiveTimeSignature(song.timeSignature);

  song.sections.forEach((section, sectionIndex) => {
    sectionBaseTimeSignatures.push(activeTimeSignature);
    sectionActiveTimeSignatures.push(activeTimeSignature);

    const baseTimeSignatures: string[] = [];
    const activeTimeSignatures: string[] = [];
    section.bars.forEach((bar, barIndex) => {
      if (positions) {
        const key = bar.id || bar;
        if (!positions.has(key)) positions.set(key, { sectionIndex, barIndex });
      }
      baseTimeSignatures.push(activeTimeSignature);
      const effective = getEffectiveTimeSignature(bar.timeSignature, activeTimeSignature);
      activeTimeSignatures.push(effective);
      if (!bar.partialMeasure) activeTimeSignature = effective;
    });
    barBaseTimeSignatures.push(baseTimeSignatures);
    barActiveTimeSignatures.push(activeTimeSignatures);
  });

  return { sectionBaseTimeSignatures, sectionActiveTimeSignatures, barBaseTimeSignatures, barActiveTimeSignatures };
};

export const getSongTimeSignatureStates = (song: Song): SongTimeSignatureStates => collectSongMeters(song);

// Keep the index with the render or operation that owns this exact chart revision.
export function createSongMeterIndex(song: Song) {
  const positions = new Map<MeterBar | string, MeterLocation>();
  const states = collectSongMeters(song, positions);
  const defaultMeter = getEffectiveTimeSignature(song.timeSignature);
  const effective = (bar: MeterBar) => {
    const position = positions.get(bar.id || bar);
    return position ? states.barActiveTimeSignatures[position.sectionIndex][position.barIndex]
      : getEffectiveTimeSignature(bar.timeSignature, defaultMeter);
  };
  const structural = (bar: MeterBar & Pick<Bar, 'partialMeasure'>) => {
    const position = positions.get(bar.id || bar);
    if (!position) return defaultMeter;
    const signatures = bar.partialMeasure ? states.barBaseTimeSignatures : states.barActiveTimeSignatures;
    return signatures[position.sectionIndex][position.barIndex];
  };
  return { states, effective, structural };
}

// A single edit needs only the prefix ending at its target. Read live bars so
// import and review callers may edit their model in place between commands.
function readBarMeter(song: Song, target: MeterBar & Pick<Bar, 'partialMeasure'>, structural: boolean): string {
  let inherited = getEffectiveTimeSignature(song.timeSignature);
  for (const section of song.sections) {
    for (const bar of section.bars) {
      const effective = getEffectiveTimeSignature(bar.timeSignature, inherited);
      if (bar === target || (target.id && target.id === bar.id)) return structural && target.partialMeasure ? inherited : effective;
      if (!bar.partialMeasure) inherited = effective;
    }
  }
  return structural ? getEffectiveTimeSignature(song.timeSignature) : getEffectiveTimeSignature(target.timeSignature, song.timeSignature);
}

export const getEffectiveTimeSignatureForBar = (song: Song, target: MeterBar): string => readBarMeter(song, target, false);

export const getStructuralTimeSignatureForBar = (song: Song, target: MeterBar & Pick<Bar, 'partialMeasure'>): string => readBarMeter(song, target, true);

export const getBeatCount = (song: Song, bar: Bar) => {
  const numerator = Number.parseInt(getEffectiveTimeSignatureForBar(song, bar).split('/')[0], 10);
  return Number.isFinite(numerator) && numerator > 0 ? numerator : 4;
};

export const findSongBar = (song: Song, target: SongBarIdentity): LocatedSongBar | null => {
  const sectionIndex = song.sections.findIndex((section) => section.id === target.sectionId);
  if (sectionIndex < 0) return null;
  const section = song.sections[sectionIndex];
  const barIndex = section.bars.findIndex((bar) => bar.id === target.barId);
  if (barIndex < 0) return null;
  return { sectionIndex, barIndex, section, bar: section.bars[barIndex] };
};

export const adjacentSongBar = (
  song: Song,
  located: LocatedSongBar,
  direction: -1 | 1
): LocatedSongBar | undefined => {
  let sectionIndex = located.sectionIndex;
  let barIndex = located.barIndex + direction;
  while (sectionIndex >= 0 && sectionIndex < song.sections.length) {
    const bars = song.sections[sectionIndex].bars;
    if (barIndex >= 0 && barIndex < bars.length) return { sectionIndex, barIndex, section: song.sections[sectionIndex], bar: bars[barIndex] };
    sectionIndex += direction;
    if (sectionIndex < 0 || sectionIndex >= song.sections.length) break;
    barIndex = direction < 0 ? song.sections[sectionIndex].bars.length - 1 : 0;
  }
  return undefined;
};

export const getEffectiveTimeSignatureForTarget = (song: Song, target: SongBarIdentity): string => {
  const located = findSongBar(song, target);
  if (!located) return getEffectiveTimeSignature(song.timeSignature);
  return getSongTimeSignatureStates(song).barActiveTimeSignatures[located.sectionIndex][located.barIndex];
};

export const findSongSection = (song: Song, sectionId: string) => {
  const sectionIndex = song.sections.findIndex((section) => section.id === sectionId);
  return sectionIndex >= 0
    ? { sectionIndex, section: song.sections[sectionIndex] }
    : null;
};

const replaceLocatedBar = (song: Song, located: LocatedSongBar, bar: Bar): Song => {
  const bars = [...located.section.bars];
  bars[located.barIndex] = bar;
  const sections = [...song.sections];
  sections[located.sectionIndex] = { ...located.section, bars };
  return { ...song, sections };
};

export const updateBarById = (
  song: Song,
  target: SongBarIdentity,
  updater: (bar: Bar, located: LocatedSongBar) => Bar
): Song => {
  const located = findSongBar(song, target);
  if (!located) return song;
  const nextBar = updater(located.bar, located);
  return nextBar === located.bar ? song : replaceLocatedBar(song, located, nextBar);
};

export const getChordBeatSlots = (bar: Bar, beatCount: number): ChordBeatSlot[] => (
  bar.chordTimingUnspecified || hasUnmeteredChords(bar) ? [] : getChordDisplaySlotEntries(bar.chords, beatCount).map((entry) => ({
    chord: entry?.chord ?? '',
    rawChordIndex: entry?.rawIndex ?? null
  }))
);

/**
 * Empty bars begin at beat one. Whole-bar style rests keep focus on the slot
 * that owns their token even when the user taps the visual span beside it.
 */
export const resolvePreviewChordSlotIndex = (
  bar: Bar,
  beatCount: number,
  requestedSlotIndex: number
): number => {
  const safeRequestedSlot = Math.max(0, Math.min(beatCount - 1, requestedSlotIndex));
  const ownership = getChordDisplaySlotOwnership(bar.chords, beatCount);
  if (!ownership.some(Boolean) && !bar.chordSubdivisions?.length) return 0;
  return ownership[safeRequestedSlot]?.ownerSlotIndex ?? safeRequestedSlot;
};

/**
 * Edited bars use a beat-count-wide array. This is still the existing chords
 * JSON array, but its trailing empty strings distinguish explicit positioning
 * from legacy compact two-chord auto-distribution.
 */
export const serializeChordBeatSlots = (slots: Array<string | ChordBeatSlot>, beatCount = slots.length): string[] => {
  const safeBeatCount = Math.max(1, beatCount);
  return Array.from({ length: safeBeatCount }, (_, index) => {
    const slot = slots[index];
    return (typeof slot === 'string' ? slot : slot?.chord ?? '').trim();
  });
};

const remapChordMarksByBeat = (
  oldBar: Bar,
  nextChords: string[],
  beatCount: number
): Record<number, ChordMark> | undefined => {
  if (!oldBar.chordMarks) return undefined;
  const oldEntries = getChordDisplaySlotEntries(oldBar.chords, beatCount);
  const nextEntries = getChordDisplaySlotEntries(nextChords, beatCount);
  const oldRawIndexes = new Set(oldEntries.flatMap((entry) => entry ? [entry.rawIndex] : []));
  const nextMarks: Record<number, ChordMark> = {};
  oldEntries.forEach((oldEntry, slotIndex) => {
    const mark = oldEntry
      ? oldBar.chordMarks?.[oldEntry.rawIndex]
      : oldRawIndexes.has(slotIndex)
        ? undefined
        : oldBar.chordMarks?.[slotIndex];
    const nextEntry = nextEntries[slotIndex];
    if (mark && nextEntry) {
      const nextMark = { ...mark };
      if (!canOffsetChord(nextEntry.chord) || CHORD_TIMING_ARROW.test(nextEntry.chord)) delete nextMark.beatOffset;
      if (Object.values(nextMark).some(value => value !== undefined && value !== false)) nextMarks[nextEntry.rawIndex] = nextMark;
    }
  });
  return Object.keys(nextMarks).length > 0 ? nextMarks : undefined;
};

export const setChordAtBeatSlot = (song: Song, target: SongChordTarget, chord: string): Song => (
  updateBarById(song, target, (bar) => {
    if (bar.chordTimingUnspecified || hasUnmeteredChords(bar)) return bar;
    const beatCount = getBeatCount(song, bar);
    if (target.slotIndex < 0 || target.slotIndex >= beatCount) return bar;
    const normalizedChord = chord.trim();
    const ownership = getChordDisplaySlotOwnership(bar.chords, beatCount);
    const requestedOwnership = ownership[target.slotIndex];
    const targetSlotIndex = isFullBarChordToken(normalizedChord)
      ? 0
      : requestedOwnership?.ownerSlotIndex ?? target.slotIndex;
    const tokenSpan = getChordTokenBeatSpan(normalizedChord, beatCount);
    if (/^0h$/i.test(normalizedChord) && targetSlotIndex + tokenSpan > beatCount) return bar;

    const slots = getChordBeatSlots(bar, beatCount).map((slot) => slot.chord);
    if (isFullBarChordToken(normalizedChord)) {
      slots.fill('');
      slots[0] = normalizedChord;
    } else {
      if (requestedOwnership) {
        const existingEntries = getChordDisplaySlotEntries(bar.chords, beatCount);
        const existingAnchorIndex = existingEntries.findIndex((entry) => entry?.rawIndex === requestedOwnership.rawIndex);
        if (existingAnchorIndex >= 0) slots[existingAnchorIndex] = '';
      }
      for (let offset = 0; offset < tokenSpan; offset += 1) {
        slots[targetSlotIndex + offset] = '';
      }
      slots[targetSlotIndex] = normalizedChord;
    }
    const chords = serializeChordBeatSlots(slots, beatCount);
    const chordMarks = isFullBarChordToken(normalizedChord) ? undefined : remapChordMarksByBeat(bar, chords, beatCount);
    return {
      ...bar,
      chords,
      chordMarks,
      chordSubdivisions: reconcileChordSubdivisions({ ...bar, chords, chordMarks }, beatCount)
    };
  })
);

/** Replace one beat's run atomically, retaining harmony in other beats. */
export const setChordRunAtBeatSlot = (song: Song, target: SongChordTarget, chords: string[]): Song => {
  const located = findSongBar(song, target);
  if (!located || !chords.length || chords.length > 4 || located.bar.chordTimingUnspecified || hasUnmeteredChords(located.bar)) return song;
  const beats = getBeatCount(song, located.bar);
  if (target.slotIndex < 0 || target.slotIndex >= beats) return song;
  const previous = (located.bar.chordSubdivisions ?? [])
    .filter(entry => entry.beat === target.slotIndex)
    .sort((a, b) => a.offset - b.offset);
  // Editing or backspacing an existing run keeps its written attack times.
  // Expanding a run deliberately partitions the beat for the new chords.
  const keepPositions = chords.length <= previous.length + 1;
  let next = setChordAtBeatSlot(song, target, chords[0]);
  if (!keepPositions) next = setChordBeatOffset(next, target, 0);
  return updateBarById(next, target, bar => ({ ...bar,
    chordSubdivisions: [
      ...(bar.chordSubdivisions ?? []).filter(entry => entry.beat !== target.slotIndex),
      ...chords.slice(1).map((chord, index) => ({
        beat: target.slotIndex,
        offset: keepPositions ? previous[index].offset : ((index + 1) / (chords.length === 2 ? 2 : 4)) as .25 | .5 | .75,
        chord
      }))
    ].sort((a, b) => a.beat + a.offset - b.beat - b.offset)
  }));
};

export const setChordBeatOffset = (song: Song, target: SongChordTarget, value: number): Song => (
  updateBarById(song, target, bar => {
    if (bar.chordTimingUnspecified || hasUnmeteredChords(bar)) return bar;
    const entry = getChordDisplaySlotEntries(bar.chords, getBeatCount(song, bar))[target.slotIndex];
    if (!entry || bar.chordSubdivisions?.some(e => e.beat === target.slotIndex && e.offset === value)) return bar;
    return setRawChordBeatOffset(bar, entry.rawIndex, value);
  })
);

/** Move the selected & onto its own beat, keeping the other harmony at its written time. */
export function moveOffbeatToDownbeat(bar: Bar, beats: number, beat: number, chord: string): Bar {
  if (bar.closed || bar.chordTimingUnspecified || hasUnmeteredChords(bar) || !canOffsetChord(chord)
      || !Number.isInteger(beat) || beat < 0 || beat >= beats) return bar;
  const owner = getChordDisplaySlotOwnership(bar.chords, beats)[beat];
  if (owner?.covered) return bar;
  const offset = owner && getChordBeatOffset(bar, owner.rawIndex);
  const extras = bar.chordSubdivisions ?? [];
  const offbeat = extras.find(entry => entry.beat === beat && entry.offset === 0.5);

  if (offset === 0.5) {
    return owner?.chord === chord && !offbeat ? setRawChordBeatOffset(bar, owner.rawIndex, 0) : bar;
  }
  if (offbeat?.chord !== chord || bar.chords.slice(beats).some(token => token.trim())) return bar;

  const remaining = extras.filter(entry => entry !== offbeat);
  if (owner) {
    const mark = bar.chordMarks?.[owner.rawIndex];
    // Secondary events cannot store a primary chord's colour or special mark.
    if (mark?.color || mark?.special) return bar;
    if (offset) {
      remaining.push({ beat, offset, chord: owner.chord });
      remaining.sort((a, b) => a.beat - b.beat || a.offset - b.offset);
    } else if (owner.chord !== '/') {
      return bar;
    }
  }
  const chords = getChordBeatSlots(bar, beats).map(slot => slot.chord);
  chords[beat] = chord;
  const marks = remapChordMarksByBeat(bar, chords, beats);
  if (marks) delete marks[beat];
  return { ...bar, chords, chordMarks: marks && Object.keys(marks).length ? marks : undefined,
    chordSubdivisions: remaining.length ? remaining : undefined };
}

export const getChordPlacementError = (
  song: Song,
  target: SongChordTarget,
  chord: string
): string | null => {
  if (MULTI_MEASURE_REST_TOKEN.test(chord.trim())) return getMultiMeasureRestPlacementError(song, target);
  if (!/^0h$/i.test(chord.trim())) return null;
  const located = findSongBar(song, target);
  if (!located) return '找不到要編輯的小節。';
  const beatCount = getBeatCount(song, located.bar);
  const safeTargetSlot = Math.max(0, Math.min(beatCount - 1, target.slotIndex));
  const slotIndex = getChordDisplaySlotOwnership(located.bar.chords, beatCount)[safeTargetSlot]?.ownerSlotIndex
    ?? safeTargetSlot;
  return slotIndex + 2 > beatCount ? '二分休止需要連續兩拍。' : null;
};

export const insertChordBeatBeforeSlot = (song: Song, target: SongChordTarget): Song => (
  updateBarById(song, target, (bar) => {
    if (bar.chordTimingUnspecified || hasUnmeteredChords(bar)) return bar;
    const beatCount = getBeatCount(song, bar);
    const slotIndex = Math.max(0, Math.min(beatCount - 1, target.slotIndex));
    const wouldOverflow = (part: Pick<Bar, 'chords' | 'chordSubdivisions'>) =>
      Boolean(getChordDisplaySlotOwnership(part.chords, beatCount).at(-1))
      || part.chordSubdivisions?.some(entry => entry.beat >= beatCount - 1)
      || part.chords.slice(beatCount).some(chord => chord.trim());
    if (wouldOverflow(bar) || bar.chordPassVariants?.some(wouldOverflow)) return bar;
    const oldEntries = getChordDisplaySlotEntries(bar.chords, beatCount);
    const slots = getChordBeatSlots(bar, beatCount).map((slot) => slot.chord);
    slots.splice(slotIndex, 0, '');
    const chords = serializeChordBeatSlots(slots, beatCount);
    const nextEntries = getChordDisplaySlotEntries(chords, beatCount);
    const chordMarks: Record<number, ChordMark> = {};

    oldEntries.forEach((oldEntry, oldSlotIndex) => {
      if (!oldEntry) return;
      const mark = bar.chordMarks?.[oldEntry.rawIndex];
      if (!mark) return;
      const nextSlotIndex = oldSlotIndex < slotIndex ? oldSlotIndex : oldSlotIndex + 1;
      if (nextSlotIndex >= beatCount) return;
      const nextEntry = nextEntries[nextSlotIndex];
      if (nextEntry) chordMarks[nextEntry.rawIndex] = mark;
    });

    return {
      ...bar,
      chords,
      chordSubdivisions: bar.chordSubdivisions?.map(e => ({...e, beat: e.beat < slotIndex ? e.beat : e.beat+1})).filter(e => e.beat < beatCount),
      chordPassVariants: bar.chordPassVariants?.map(variant => {
        const entries = getChordDisplaySlotEntries(variant.chords, beatCount);
        const variantSlots = Array.from({ length: beatCount }, (_, beat) => entries[beat]?.chord ?? '');
        variantSlots.splice(slotIndex, 0, '');
        return {
          ...variant,
          chords: serializeChordBeatSlots(variantSlots, beatCount),
          chordSubdivisions: variant.chordSubdivisions?.map(entry => ({ ...entry, beat: entry.beat < slotIndex ? entry.beat : entry.beat + 1 })).filter(entry => entry.beat < beatCount)
        };
      }),
      chordMarks: Object.keys(chordMarks).length > 0 ? chordMarks : undefined
    };
  })
);

export const clearChordAtBeatSlot = (song: Song, target: SongChordTarget): Song => (
  setChordAtBeatSlot(song, target, '')
);

const MULTI_MEASURE_REST_TOKEN = /^\|\d{1,3}\|$/;

export const getMultiMeasureRestPlacementError = (
  song: Song,
  target: SongChordTarget
): string | null => {
  if (target.slotIndex !== 0) return '多小節休止只能放在第一拍。';
  const located = findSongBar(song, target);
  if (!located) return '找不到要編輯的小節。';
  const slots = getChordBeatSlots(located.bar, getBeatCount(song, located.bar));
  const hasOtherContent = Boolean(located.bar.chordSubdivisions?.length) || slots.some((slot, slotIndex) => {
    const chord = slot.chord.trim();
    if (!chord) return false;
    return slotIndex !== 0 || !MULTI_MEASURE_REST_TOKEN.test(chord);
  });
  return hasOtherContent ? '請先清空這個小節的其他和弦。' : null;
};

export const setMultiMeasureRestAtBar = (
  song: Song,
  target: SongChordTarget,
  count: number
): { song: Song; error: string | null } => {
  const placementError = getMultiMeasureRestPlacementError(song, target);
  if (placementError) return { song, error: placementError };
  if (!Number.isInteger(count) || count < 1 || count > 999) {
    return { song, error: '多小節休止數量必須是 1–999。' };
  }
  return {
    song: setChordAtBeatSlot(song, { ...target, slotIndex: 0 }, `|${count}|`),
    error: null
  };
};

export const normalizeChordBeatTokens = (
  tokens: string[],
  beatCount: number
): ChordTextParseResult => {
  const safeBeatCount = Math.max(1, beatCount);
  const normalizedTokens = tokens.map(normalizeChordQualityAliases);
  const visibleTokens = normalizedTokens.map((token) => token.trim()).filter(Boolean);
  const fullBarTokens = visibleTokens.filter((token) => isFullBarChordToken(token));
  if (fullBarTokens.length > 0 && visibleTokens.length > 1) {
    return {
      chords: [],
      error: '整小節符號不能和其他和弦放在同一小節。'
    };
  }
  const occupiedBeatCount = visibleTokens.reduce((total, token) => total + getChordTokenBeatSpan(token, safeBeatCount), 0);
  if (occupiedBeatCount > safeBeatCount) {
    return {
      chords: [],
      error: `此小節最多可使用 ${safeBeatCount} 拍，目前內容需要 ${occupiedBeatCount} 拍。`
    };
  }
  if (visibleTokens.some((token) => getChordTokenBeatSpan(token, safeBeatCount) > 1)) {
    const positioned = Array.from({ length: safeBeatCount }, () => '');
    let slotIndex = 0;
    visibleTokens.forEach((token) => {
      positioned[slotIndex] = token;
      slotIndex += getChordTokenBeatSpan(token, safeBeatCount);
    });
    return { chords: positioned, error: null };
  }
  return { chords: normalizedTokens, error: null };
};

export const parseChordBarText = (value: string, beatCount: number): ChordTextParseResult => {
  const normalized = value
    .replace(/，/g, ',')
    .replace(/、/g, '/')
    .trim();
  const chords = normalized ? normalized.split(/\s+/).map((token) => token.trim()).filter(Boolean) : [];
  if (chords.includes('·')) {
    const validated = normalizeChordBeatTokens(chords, beatCount);
    if (validated.error) return validated;
    const positioned = Array<string>(beatCount).fill('');
    let beat = 0;
    for (const token of chords) {
      if (token !== '·') positioned[beat] = normalizeChordQualityAliases(token);
      beat += getChordTokenBeatSpan(token, beatCount);
    }
    return { chords: positioned, error: null };
  }
  return normalizeChordBeatTokens(chords, beatCount);
};

export interface BarChordInputContext {
  inputMode: ChordInputMode;
  storageMode: ChordInputMode;
  displayedKey: Key;
  storedKey: Key;
}

function displayBarChord(chord: string, bar: Bar, context?: BarChordInputContext) {
  if (!context || bar.chordKeyUnspecified) return chord;
  return convertStoredChordToDisplayedChord({
    ...context, chord, storageMode: detectChordStorageMode(chord, context.storageMode), outputMode: context.inputMode
  });
}

/** A middle dot represents an empty beat. Rests that span beats already encode their duration. */
export function getBarChordInputText(bar: Bar, beatCount: number, context?: BarChordInputContext): string {
  if (bar.chordTimingUnspecified || hasUnmeteredChords(bar)) {
    return bar.chords.filter(chord => chord.trim()).map(chord => displayBarChord(chord, bar, context)).join(' ');
  }
  const tokens = getChordDisplaySlotOwnership(bar.chords, beatCount).flatMap(slot =>
    slot?.covered ? [] : [slot ? displayBarChord(slot.chord, bar, context) : '·']);
  return tokens.every(token => token === '·') ? '' : tokens.join(' ');
}

export const setBarChordText = (song: Song, target: SongBarIdentity, value: string, context?: BarChordInputContext): ChordTextParseResult & { song: Song } => {
  const located = findSongBar(song, target);
  if (!located) return { song, chords: [], error: '找不到要編輯的小節。' };
  const bar = located.bar;
  const beatCount = getBeatCount(song, bar);
  if (value.trim().split(/\s+/).join(' ') === getBarChordInputText(bar, beatCount, context)) {
    return { song, chords: bar.chords, error: null };
  }
  const storedToken = (token: string, previous = '') => {
    if (token === displayBarChord(previous, bar, context)) return previous;
    if (!context) return isNashville(token) ? token : normalizeChordEnharmonic(token);
    if (bar.chordKeyUnspecified) return normalizeChordTextInput(token, 'nashville');
    return convertDisplayedChordToStoredChord({
      ...context, input: token, storageMode: detectChordStorageMode(previous, context.storageMode)
    });
  };
  if (bar.chordTimingUnspecified) {
    const chords = value.trim().split(/\s+/).filter(Boolean)
      .map((token, index) => storedToken(normalizeChordQualityAliases(token), bar.chords[index]));
    return { song: replaceLocatedBar(song, located, { ...bar, chords }), chords, error: null };
  }
  const parsed = parseChordBarText(value, beatCount);
  if (parsed.error) return { ...parsed, song };
  const existing = getChordDisplaySlotEntries(bar.chords, beatCount);
  const anchors = getChordDisplaySlotEntries(parsed.chords, beatCount);
  const previousByIndex = new Map(anchors.flatMap((entry, beat) => entry ? [[entry.rawIndex, existing[beat]?.chord] as const] : []));
  const chords = parsed.chords.some(Boolean) ? parsed.chords.map((token, index) => storedToken(token, previousByIndex.get(index))) : [];
  const hasFullBarToken = chords.some((token) => isFullBarChordToken(token));
  const chordMarks = hasFullBarToken ? undefined : remapChordMarksByBeat(located.bar, chords, beatCount);
  return {
    song: replaceLocatedBar(song, located, {
      ...located.bar,
      chords,
      chordSubdivisions: chords.length ? reconcileChordSubdivisions({ ...located.bar, chords, chordMarks }, beatCount) : undefined,
      chordMarks
    }),
    chords,
    error: null
  };
};

export const applyBarFieldPatch = (bar: Bar, patch: Partial<Bar>): Bar => {
  const next = { ...bar, ...patch };
  // Start and end boundaries are independent; only competing marks on the
  // same edge exclude each other.
  if (patch.repeatStart === true) next.doubleBarStart = false;
  if (patch.doubleBarStart === true) next.repeatStart = false;
  if (patch.singleBar === true) {
    next.repeatEnd = false;
    next.finalBar = false;
    next.doubleBar = false;
  }
  if (patch.repeatEnd === true) {
    next.finalBar = false;
    next.doubleBar = false;
  }
  if (patch.finalBar === true) {
    next.repeatEnd = false;
    next.doubleBar = false;
  }
  if (patch.doubleBar === true) {
    next.repeatEnd = false;
    next.finalBar = false;
  }
  if (next.repeatEnd || next.finalBar || next.doubleBar) {
    next.singleBar = undefined;
  } else if (patch.singleBar === true || patch.doubleBar === false || patch.finalBar === false || patch.repeatEnd === false) {
    // Legacy scores normalize absent flags to false. Record this separate
    // override only when an editor explicitly removes the right boundary.
    next.singleBar = true;
  }
  return next;
};

export const updateEditableBarFields = (
  song: Song,
  target: SongBarIdentity,
  patch: Partial<EditableBarFields>
): Song => updateBarById(song, target, (bar) => applyBarFieldPatch(bar, patch));

export const insertBar = (
  song: Song,
  target: SongBarIdentity,
  side: 'before' | 'after',
  bar: Bar = createEmptyBar()
): Song => {
  const located = findSongBar(song, target);
  if (!located) return song;
  const bars = [...located.section.bars];
  bars.splice(located.barIndex + (side === 'after' ? 1 : 0), 0, bar);
  const sections = [...song.sections];
  sections[located.sectionIndex] = { ...located.section, bars };
  return { ...song, sections };
};

export const duplicateBar = (song: Song, target: SongBarIdentity): Song => {
  const located = findSongBar(song, target);
  return located ? insertBar(song, target, 'after', cloneBarForInsert(located.bar)) : song;
};

const getSongBarIdentityKey = (target: SongBarIdentity) => `${target.sectionId}\u0000${target.barId}`;

export const getBarsByIdentities = (
  song: Song,
  targets: SongBarIdentity[]
): LocatedSongBarSelection[] => {
  const requestedKeys = new Set(
    targets
      .filter((target) => target.sectionId.trim() && target.barId.trim())
      .map(getSongBarIdentityKey)
  );
  if (requestedKeys.size === 0) return [];

  const locatedBars: LocatedSongBarSelection[] = [];
  song.sections.forEach((section, sectionIndex) => {
    if (!section.id) return;
    section.bars.forEach((bar, barIndex) => {
      if (!bar.id) return;
      const target = { sectionId: section.id!, barId: bar.id };
      if (!requestedKeys.has(getSongBarIdentityKey(target))) return;
      locatedBars.push({
        sectionIndex,
        barIndex,
        section,
        bar,
        target
      });
    });
  });
  return locatedBars;
};

export const copyBarsForClipboard = (
  song: Song,
  targets: SongBarIdentity[]
): Bar[] => getBarsByIdentities(song, targets).map(({ bar }) => structuredClone(bar));

export type BarCellAction = 'clear' | 'close' | 'reopen';

/** Change cell contents without changing identities, order, or neighbouring bars. */
export const applyBarCellAction = (song: Song, targets: SongBarIdentity[], action: BarCellAction): Song => {
  const selected = getBarsByIdentities(song, targets);
  if (!selected.length || (action === 'close' && selected.some(({ bar }) => !canCloseBar(bar)))) return song;
  const keys = new Set(selected.map(({ target }) => getSongBarIdentityKey(target)));
  let changed = false;
  const sections = song.sections.map(section => {
    let sectionChanged = false;
    const bars = section.bars.map(bar => {
      if (!section.id || !bar.id || !keys.has(getSongBarIdentityKey({ sectionId: section.id, barId: bar.id }))) return bar;
      if (action === 'clear' ? canCloseBar(bar) : action === 'close' ? bar.closed === true : bar.closed !== true) return bar;
      sectionChanged = changed = true;
      return action === 'clear' ? { id: bar.id, chords: [] } : { ...bar, closed: action === 'close' ? true : undefined };
    });
    return sectionChanged ? { ...section, bars } : section;
  });
  return changed ? { ...song, sections } : song;
};

export const setEndingForBars = (
  song: Song,
  targets: SongBarIdentity[],
  ending: string | undefined,
  mode: 'set' | 'toggle-digit' = 'set'
): Song => {
  const locatedBars = getBarsByIdentities(song, targets);
  if (locatedBars.length === 0) return song;
  const targetKeys = new Set(locatedBars.map(({ target }) => getSongBarIdentityKey(target)));
  let changed = false;
  const normalizedEnding = ending?.trim() || undefined;
  const sections = song.sections.map((section) => {
    if (!section.id) return section;
    let sectionChanged = false;
    const bars = section.bars.map((bar) => {
      if (!bar.id || !targetKeys.has(getSongBarIdentityKey({ sectionId: section.id!, barId: bar.id }))) {
        return bar;
      }
      const nextEnding = mode === 'toggle-digit' && normalizedEnding
        ? toggleEndingNumber(bar.ending, normalizedEnding)
        : normalizedEnding;
      if ((bar.ending || undefined) === nextEnding) return bar;
      changed = true;
      sectionChanged = true;
      return { ...bar, ending: nextEnding };
    });
    return sectionChanged ? { ...section, bars } : section;
  });
  return changed ? { ...song, sections } : song;
};

export type PasteBarsMode = 'replace-empty' | 'before' | 'after';

export interface PasteBarsAtBarResult {
  song: Song;
  pastedBarIds: string[];
}

export const pasteBarsAtBar = (
  song: Song,
  target: SongBarIdentity,
  sourceBars: Bar[],
  mode: PasteBarsMode
): PasteBarsAtBarResult => {
  const located = findSongBar(song, target);
  if (!located || sourceBars.length === 0) return { song, pastedBarIds: [] };

  if (mode === 'replace-empty') {
    if (!isBarCompletelyEmpty(located.bar)) return { song, pastedBarIds: [] };
    const [firstBar, ...remainingBars] = sourceBars;
    const replacement = {
      ...structuredClone(firstBar),
      id: located.bar.id
    };
    const insertedBars = remainingBars.map(cloneBarForInsert);
    const bars = [...located.section.bars];
    bars.splice(located.barIndex, 1, replacement, ...insertedBars);
    const sections = [...song.sections];
    sections[located.sectionIndex] = { ...located.section, bars };
    return {
      song: { ...song, sections },
      pastedBarIds: [
        replacement.id,
        ...insertedBars.map((bar) => bar.id).filter((id): id is string => Boolean(id))
      ].filter((id): id is string => Boolean(id))
    };
  }

  const insertedBars = sourceBars.map(cloneBarForInsert);
  const insertIndex = located.barIndex + (mode === 'after' ? 1 : 0);
  const bars = [...located.section.bars];
  bars.splice(insertIndex, 0, ...insertedBars);
  const sections = [...song.sections];
  sections[located.sectionIndex] = { ...located.section, bars };
  return {
    song: { ...song, sections },
    pastedBarIds: insertedBars.map((bar) => bar.id).filter((id): id is string => Boolean(id))
  };
};

export const deleteBar = (song: Song, target: SongBarIdentity): Song => {
  const located = findSongBar(song, target);
  if (!located) return song;
  // A rhythm tie stores its destination implicitly as the very next onset.
  // Removing that measure must also remove the source marker in every lane.
  const previous = adjacentSongBar(song, located, -1);
  let draft = song;
  if (previous) {
    const bar = previous.bar;
    const meter = getEffectiveTimeSignatureForBar(song, bar);
    const rhythm = bar.rhythm && removeOutgoingRhythmTie(bar.rhythm, meter);
    const rhythmVoices = bar.rhythmVoices?.map(voice => {
      const value = removeOutgoingRhythmTie(voice.rhythm, meter);
      return value === voice.rhythm ? voice : { ...voice, rhythm: value };
    });
    if (rhythm !== bar.rhythm || rhythmVoices?.some((voice, index) => voice !== bar.rhythmVoices?.[index])) {
      draft = replaceLocatedBar(song, previous, { ...bar, rhythm, rhythmVoices });
    }
  }
  const section = draft.sections[located.sectionIndex];
  const bars = section.bars.filter((_, index) => index !== located.barIndex);
  if (bars.length === 0 && draft.sections.length > 1) {
    return deleteSection(draft, section.id ?? target.sectionId);
  }
  const sections = [...draft.sections];
  sections[located.sectionIndex] = { ...section, bars };
  return { ...draft, sections };
};

const isFormatNeutralChord = (chord: string) => {
  const trimmed = chord.trim();
  return !trimmed
    || ['%', '/', 'N.C.'].includes(trimmed)
    || /^\|\d+\|$/.test(trimmed)
    || /^0(?:_|h|w)?$/i.test(trimmed);
};

const collectSongKeyStates = (
  song: Song,
  resolveKey: (key: Key, explicit: boolean) => Key
): SongKeyStates => {
  const sectionBaseKeys: Key[] = [];
  const sectionActiveKeys: Key[] = [];
  const barBaseKeys: Key[][] = [];
  const barActiveKeys: Key[][] = [];
  let activeKey = resolveKey(song.originalKey, false);

  song.sections.forEach((section) => {
    sectionBaseKeys.push(activeKey);
    if (section.keyChangeTo) activeKey = resolveKey(section.keyChangeTo, true);
    sectionActiveKeys.push(activeKey);

    const baseKeys: Key[] = [];
    const activeKeys: Key[] = [];
    section.bars.forEach((bar) => {
      baseKeys.push(activeKey);
      if (bar.keyChangeTo) activeKey = resolveKey(bar.keyChangeTo, true);
      activeKeys.push(activeKey);
    });
    barBaseKeys.push(baseKeys);
    barActiveKeys.push(activeKeys);
  });

  return { sectionBaseKeys, sectionActiveKeys, barBaseKeys, barActiveKeys };
};

export const getSongKeyStates = (song: Song): SongKeyStates => (
  collectSongKeyStates(song, (key) => key)
);

/** An explicit modulation's spelling is inherited until the next key change. */
export const getSongDisplayKeyStates = (song: Song, currentKey: Key = song.currentKey): SongKeyStates => {
  const shift = getTransposeOffset(song.originalKey, currentKey);
  return collectSongKeyStates(song, (key, explicit) => explicit
    ? transposeKeyPreservingSpelling(key, shift)
    : currentKey);
};

export const getBarDisplayKey = (
  song: Song,
  target: SongBarIdentity,
  currentKey: Key = song.currentKey
): Key => {
  const located = findSongBar(song, target);
  if (!located) return currentKey;
  return getSongDisplayKeyStates(song, currentKey).barActiveKeys[located.sectionIndex][located.barIndex];
};

const getSectionActiveKeys = (song: Song) => getSongKeyStates(song).sectionActiveKeys;

export const getBarStoredKey = (song: Song, target: SongBarIdentity): Key => {
  const keyStates = getSongKeyStates(song);
  const located = findSongBar(song, target);
  if (!located) return song.originalKey;
  return keyStates.barActiveKeys[located.sectionIndex]?.[located.barIndex]
    ?? keyStates.sectionActiveKeys[located.sectionIndex]
    ?? song.originalKey;
};

const transposeSectionLetterChords = (
  section: Section,
  fromKey: Key,
  toKey: Key
): Section => {
  if (fromKey === toKey) return section;
  const offset = getTransposeOffset(fromKey, toKey);
  return {
    ...section,
    bars: section.bars.map((bar) => ({
      ...bar,
      chordSubdivisions: transposeChordSubdivisions(bar.chordSubdivisions, offset, toKey, fromKey),
      chordPassVariants: transposeChordPassVariants(bar.chordPassVariants, offset, toKey, fromKey),
      unmeteredChordLines: transposeUnmeteredChordLines(bar.unmeteredChordLines, offset, toKey, fromKey),
      chords: bar.chords.map((token) => (
        isFormatNeutralChord(token) || isNashville(token.trim())
          ? token
          : transposeChord(token, offset, toKey, false, fromKey)
      ))
    }))
  };
};

const transposeBarLetterChords = (bar: Bar, fromKey: Key, toKey: Key): Bar => {
  if (fromKey === toKey) return bar;
  const offset = getTransposeOffset(fromKey, toKey);
  return {
    ...bar,
    chordSubdivisions: transposeChordSubdivisions(bar.chordSubdivisions, offset, toKey, fromKey),
      chordPassVariants: transposeChordPassVariants(bar.chordPassVariants, offset, toKey, fromKey),
      unmeteredChordLines: transposeUnmeteredChordLines(bar.unmeteredChordLines, offset, toKey, fromKey),
    chords: bar.chords.map((token) => (
      isFormatNeutralChord(token) || isNashville(token.trim())
        ? token
        : transposeChord(token, offset, toKey, false, fromKey)
    ))
  };
};

const normalizeSectionKeyChanges = (song: Song, sections: Section[]) => {
  let inheritedKey = song.originalKey;
  return sections.map((section) => {
    const keyChangeTo = section.keyChangeTo && section.keyChangeTo !== inheritedKey
      ? section.keyChangeTo
      : undefined;
    inheritedKey = keyChangeTo ?? inheritedKey;
    const bars = section.bars.map((bar) => {
      const barKeyChangeTo = bar.keyChangeTo && bar.keyChangeTo !== inheritedKey
        ? bar.keyChangeTo
        : undefined;
      inheritedKey = barKeyChangeTo ?? inheritedKey;
      return barKeyChangeTo === bar.keyChangeTo ? bar : { ...bar, keyChangeTo: barKeyChangeTo };
    });
    return keyChangeTo === section.keyChangeTo && bars.every((bar, index) => bar === section.bars[index])
      ? section
      : { ...section, keyChangeTo, bars };
  });
};

export const applyBarKeyChange = (
  song: Song,
  target: SongBarIdentity,
  nextWrittenKey?: Key
): Song => {
  const located = findSongBar(song, target);
  if (!located) return song;

  const keyStates = getSongKeyStates(song);
  const currentWrittenKey = keyStates.barActiveKeys[located.sectionIndex]?.[located.barIndex]
    ?? keyStates.sectionActiveKeys[located.sectionIndex]
    ?? song.originalKey;
  const baseWrittenKey = keyStates.barBaseKeys[located.sectionIndex]?.[located.barIndex]
    ?? keyStates.sectionActiveKeys[located.sectionIndex]
    ?? song.originalKey;
  const resolvedWrittenKey = nextWrittenKey ?? baseWrittenKey;
  const shift = getTransposeOffset(currentWrittenKey, resolvedWrittenKey);

  const sections = song.sections.map((section, sectionIndex) => {
    const afterTargetSection = sectionIndex > located.sectionIndex;
    const inTargetSection = sectionIndex === located.sectionIndex;
    const keyChangeTo = afterTargetSection && section.keyChangeTo && shift !== 0
      ? transposeKeyWithPreference(section.keyChangeTo, shift, resolvedWrittenKey)
      : section.keyChangeTo;
    const bars = section.bars.map((bar, barIndex) => {
      const isTargetBar = inTargetSection && barIndex === located.barIndex;
      const isAffectedBar = afterTargetSection || (inTargetSection && barIndex >= located.barIndex);
      const nextBar = isAffectedBar && shift !== 0
        ? transposeBarLetterChords(bar, currentWrittenKey, resolvedWrittenKey)
        : bar;

      if (isTargetBar) {
        return {
          ...nextBar,
          keyChangeTo: resolvedWrittenKey === baseWrittenKey ? undefined : resolvedWrittenKey
        };
      }

      if (!isAffectedBar || !bar.keyChangeTo || shift === 0) {
        return nextBar;
      }

      return {
        ...nextBar,
        keyChangeTo: transposeKeyWithPreference(bar.keyChangeTo, shift, resolvedWrittenKey)
      };
    });

    return { ...section, keyChangeTo, bars };
  });

  return { ...song, sections: normalizeSectionKeyChanges(song, sections) };
};

export const updateSectionTitle = (song: Song, sectionId: string, title: string): Song => {
  const located = findSongSection(song, sectionId);
  if (!located || located.section.title === title) return song;
  const sections = [...song.sections];
  sections[located.sectionIndex] = { ...located.section, title };
  return { ...song, sections };
};

export const duplicateSection = (
  song: Song,
  sectionId: string
): SectionMutationResult => {
  const located = findSongSection(song, sectionId);
  if (!located) {
    return {
      song,
      sectionId,
      firstBarId: null,
      created: false
    };
  }

  const duplicate = cloneSectionForInsert(located.section);
  const sections = [...song.sections];
  sections.splice(located.sectionIndex + 1, 0, duplicate);
  return {
    song: { ...song, sections: normalizeSectionKeyChanges(song, sections) },
    sectionId: duplicate.id ?? sectionId,
    firstBarId: duplicate.bars[0]?.id ?? null,
    created: true
  };
};

const insertSectionAtSide = (
  song: Song,
  sectionId: string,
  side: 'before' | 'after',
  title = ''
): SectionMutationResult => {
  const located = findSongSection(song, sectionId);
  if (!located) {
    return {
      song,
      sectionId,
      firstBarId: null,
      created: false
    };
  }

  const section = createEmptySection(title);
  const sections = [...song.sections];
  sections.splice(located.sectionIndex + (side === 'after' ? 1 : 0), 0, section);
  return {
    song: { ...song, sections: normalizeSectionKeyChanges(song, sections) },
    sectionId: section.id ?? sectionId,
    firstBarId: section.bars[0]?.id ?? null,
    created: true
  };
};

export const insertSectionAfter = (song: Song, sectionId: string, title = ''): SectionMutationResult => (
  insertSectionAtSide(song, sectionId, 'after', title)
);

export const insertSectionBefore = (song: Song, sectionId: string, title = ''): SectionMutationResult => (
  insertSectionAtSide(song, sectionId, 'before', title)
);

export const deleteSection = (song: Song, sectionId: string): Song => {
  if (song.sections.length <= 1) return song;
  const located = findSongSection(song, sectionId);
  if (!located) return song;

  const previousKeys = new Map<string, Key>();
  const activeKeys = getSectionActiveKeys(song);
  song.sections.forEach((section, index) => {
    if (section.id) previousKeys.set(section.id, activeKeys[index] ?? song.originalKey);
  });

  let inheritedKey = song.originalKey;
  const sections = song.sections
    .filter((section) => section.id !== sectionId)
    .map((section) => {
      const activeKey = section.id ? previousKeys.get(section.id) ?? inheritedKey : inheritedKey;
      const keyChangeTo = activeKey !== inheritedKey ? activeKey : undefined;
      inheritedKey = activeKey;
      return keyChangeTo === section.keyChangeTo ? section : { ...section, keyChangeTo };
    });

  return { ...song, sections };
};

export const splitSectionAtBar = (
  song: Song,
  target: SongBarIdentity
): SectionMutationResult => {
  const located = findSongBar(song, target);
  if (!located || located.barIndex === 0) {
    return {
      song,
      sectionId: located?.section.id ?? target.sectionId,
      firstBarId: located?.section.bars[0]?.id ?? null,
      created: false
    };
  }
  const sectionId = createId('section');
  const leadingBars = located.section.bars.slice(0, located.barIndex);
  const trailingBars = located.section.bars.slice(located.barIndex);
  const sections = [...song.sections];
  sections[located.sectionIndex] = { ...located.section, bars: leadingBars };
  sections.splice(located.sectionIndex + 1, 0, {
    id: sectionId,
    title: '',
    bars: trailingBars
  });
  return {
    song: { ...song, sections },
    sectionId,
    firstBarId: trailingBars[0]?.id ?? null,
    created: true
  };
};

export const mergeSectionToPrevious = (
  song: Song,
  sectionId: string
): SectionMutationResult => {
  const located = findSongSection(song, sectionId);
  if (!located || located.sectionIndex <= 0) {
    return {
      song,
      sectionId,
      firstBarId: located?.section.bars[0]?.id ?? null,
      created: false
    };
  }

  const activeKeys = getSectionActiveKeys(song);
  const sourceKey = activeKeys[located.sectionIndex] ?? song.originalKey;
  const destinationKey = activeKeys[located.sectionIndex - 1] ?? song.originalKey;
  const nextExplicitKeyIndex = song.sections.findIndex((section, index) => (
    index > located.sectionIndex && Boolean(section.keyChangeTo)
  ));
  const conversionEnd = nextExplicitKeyIndex < 0 ? song.sections.length : nextExplicitKeyIndex;
  const convertedSections = song.sections.map((section, index) => (
    index >= located.sectionIndex && index < conversionEnd
      ? transposeSectionLetterChords(section, sourceKey, destinationKey)
      : section
  ));
  const previousSection = convertedSections[located.sectionIndex - 1];
  const convertedSource = convertedSections[located.sectionIndex];
  const firstBarId = convertedSource.bars[0]?.id ?? null;
  const sections = [...convertedSections];
  sections[located.sectionIndex - 1] = {
    ...previousSection,
    bars: [...previousSection.bars, ...convertedSource.bars]
  };
  sections.splice(located.sectionIndex, 1);

  return {
    song: { ...song, sections: normalizeSectionKeyChanges(song, sections) },
    sectionId: previousSection.id ?? '',
    firstBarId,
    created: false
  };
};

export const finalizeSectionTitleEdit = ({
  baseSong,
  draftSong,
  sectionId,
  title
}: {
  baseSong: Song;
  draftSong: Song;
  sectionId: string;
  title: string;
}): Song => {
  const normalizedTitle = title.trim();
  const sectionIndex = draftSong.sections.findIndex((section) => section.id === sectionId);
  const baseSection = baseSong.sections.find((section) => section.id === sectionId);
  if (!baseSection && !normalizedTitle) return baseSong;
  let nextSong = updateSectionTitle(draftSong, sectionId, normalizedTitle);
  if (!baseSection?.title.trim() || normalizedTitle) return nextSong;
  return sectionIndex === 0
    ? updateSectionTitle(nextSong, sectionId, baseSection.title)
    : mergeSectionToPrevious(nextSong, sectionId).song;
};

export const reorderSection = (
  song: Song,
  sourceSectionId: string,
  targetSectionId: string,
  placement: 'before' | 'after'
): Song => {
  const repairedSong = repairSongStructure(song);
  if (sourceSectionId === targetSectionId) return repairedSong;
  const sourceIndex = repairedSong.sections.findIndex((section) => section.id === sourceSectionId);
  const targetIndex = repairedSong.sections.findIndex((section) => section.id === targetSectionId);
  if (sourceIndex < 0 || targetIndex < 0) return repairedSong;

  const sectionIds = repairedSong.sections.map((section) => section.id).filter((id): id is string => Boolean(id));
  if (sectionIds.length !== repairedSong.sections.length) return repairedSong;
  const reorderedIds = [...sectionIds];
  reorderedIds.splice(sourceIndex, 1);
  const targetIndexAfterRemoval = reorderedIds.indexOf(targetSectionId);
  reorderedIds.splice(targetIndexAfterRemoval + (placement === 'after' ? 1 : 0), 0, sourceSectionId);
  return reorderSongSections(repairedSong, reorderedIds);
};

export const reorderSongSections = (
  song: Song,
  orderedSectionIds: string[]
): Song => {
  if (orderedSectionIds.length !== song.sections.length) return song;
  const sectionsById = new Map(song.sections.map((section) => [section.id, section]));
  const reordered = orderedSectionIds.map((sectionId) => sectionsById.get(sectionId));
  if (reordered.some((section) => !section)) return song;
  if (reordered.every((section, index) => section === song.sections[index])) return song;

  const activeKeys = getSectionActiveKeys(song);
  const previousKeys = new Map<string, Key>();
  song.sections.forEach((section, index) => {
    if (section.id) previousKeys.set(section.id, activeKeys[index] ?? song.originalKey);
  });

  let inheritedKey = song.originalKey;
  const aligned = (reordered as Section[]).map((section) => {
    const previousKey = section.id ? previousKeys.get(section.id) ?? inheritedKey : inheritedKey;
    if (section.keyChangeTo) {
      inheritedKey = section.keyChangeTo;
      return section;
    }
    return transposeSectionLetterChords(section, previousKey, inheritedKey);
  });
  return { ...song, sections: normalizeSectionKeyChanges(song, aligned) };
};

export const detectSectionChordInputMode = (section: Section): ChordInputMode => {
  let letterCount = 0;
  let nashvilleCount = 0;
  section.bars.forEach((bar) => bar.chords.forEach((chord) => {
    if (isFormatNeutralChord(chord)) return;
    if (isNashville(chord.trim())) nashvilleCount += 1;
    else letterCount += 1;
  }));
  return nashvilleCount > letterCount ? 'nashville' : 'letters';
};

export const detectChordStorageMode = (
  chord: string,
  fallback: ChordInputMode = 'letters'
): ChordInputMode => (
  isFormatNeutralChord(chord) ? fallback : isNashville(chord.trim()) ? 'nashville' : 'letters'
);

export const getChordStorageModeForTarget = (
  song: Song,
  target: SongChordTarget
): ChordInputMode => {
  const located = findSongBar(song, target);
  if (!located) return 'letters';
  const fallback = detectSectionChordInputMode(located.section);
  const chord = getChordBeatSlots(located.bar, getBeatCount(song, located.bar))[target.slotIndex]?.chord ?? '';
  return detectChordStorageMode(chord, fallback);
};

/** Normalize roots and supported aliases while preserving other quality text. */
export const normalizeChordTextInput = (
  input: string,
  inputMode: ChordInputMode
): string => {
  const normalized = normalizeChordQualityAliases(input);
  if (inputMode !== 'letters') return normalized;
  return normalized
    .replace(/^([a-g])/, (_, root: string) => root.toUpperCase())
    .replace(/\/([a-g])/g, (_, root: string) => `/${root.toUpperCase()}`);
};

export const convertDisplayedChordToStoredChord = ({
  input,
  inputMode,
  storageMode,
  displayedKey,
  storedKey
}: {
  input: string;
  inputMode: ChordInputMode;
  storageMode: ChordInputMode;
  displayedKey: Key;
  storedKey: Key;
}): string => {
  const trimmed = input.trim();
  if (!trimmed || ['%', '/', 'N.C.'].includes(trimmed) || /^\|\d+\|$/.test(trimmed)) return trimmed;
  const normalizedInput = normalizeChordTextInput(trimmed, inputMode);
  if (inputMode === 'nashville' && storageMode === 'nashville') return normalizedInput;
  const inverseOffset = getTransposeOffset(displayedKey, storedKey);
  // When no inverse transposition is needed, preserve the spelling the user
  // explicitly entered (Cb, Fb, B#, E#) instead of collapsing it to an
  // enharmonic pitch such as B or E.
  if (inputMode === 'letters' && storageMode === 'letters' && inverseOffset === 0) {
    return normalizedInput;
  }
  const displayedLetterChord = inputMode === 'nashville'
    ? parseNashvilleToChord(normalizedInput, displayedKey)
    : normalizedInput;
  const storedLetterChord = transposeChord(
    displayedLetterChord,
    inverseOffset,
    storedKey,
    false,
    displayedKey
  );
  // A numeric degree is invariant under transposition. Keep the original
  // numeric token when a letter conversion would lose its explicit spelling.
  if (inputMode === 'nashville' && getNashvilleNumber(storedLetterChord, storedKey) !== normalizedInput) return normalizedInput;
  return storageMode === 'nashville'
    ? getNashvilleNumber(storedLetterChord, storedKey)
    : storedLetterChord;
};

export const convertStoredChordToDisplayedChord = ({
  chord,
  storageMode,
  outputMode,
  storedKey,
  displayedKey
}: {
  chord: string;
  storageMode: ChordInputMode;
  outputMode: ChordInputMode;
  storedKey: Key;
  displayedKey: Key;
}): string => {
  const trimmed = chord.trim();
  if (!trimmed || ['%', '/', 'N.C.'].includes(trimmed) || /^\|\d*\|$/.test(trimmed) || /^0(?:_|h|w)?$/i.test(trimmed)) {
    return trimmed;
  }
  const displayOffset = getTransposeOffset(storedKey, displayedKey);
  if (outputMode === 'nashville') return storageMode === 'nashville' ? trimmed : getNashvilleNumber(trimmed, storedKey);
  if (storageMode === 'letters' && outputMode === 'letters' && displayOffset === 0) {
    return normalizeChordTextInput(trimmed, 'letters');
  }
  // Degrees already encode their spelling relative to any key. Resolving them
  // through the storage key first can require double accidentals, whose pitch
  // fallback loses that intent (3/#5 in B -> D#/G -> E/Ab in C).
  // Resolve directly in the displayed key so #5, b6 and b7 remain distinct.
  if (storageMode === 'nashville') return parseNashvilleToChord(trimmed, displayedKey);
  const displayedLetterChord = transposeChord(
    trimmed,
    displayOffset,
    displayedKey,
    false,
    storedKey
  );
  return displayedLetterChord;
};

export const getSectionStoredKey = (song: Song, sectionId: string): Key => {
  const keyStates = getSongKeyStates(song);
  const sectionIndex = song.sections.findIndex((section) => section.id === sectionId);
  if (sectionIndex < 0) return song.originalKey;
  return keyStates.sectionActiveKeys[sectionIndex] ?? song.originalKey;
};
