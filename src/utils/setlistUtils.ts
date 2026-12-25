import type { Bar } from '../types';
import { JoinedProject, JoinedSetlist, Key, Section, Setlist, SetlistSong, Song, SongReference } from '../types';
import { getSongTimeSignatureStates } from '../lib/songEditing';
import { getEffectiveTimeSignature } from './rhythmUtils';
import { getSuggestedGuitarCapo } from './musicUtils';

export const getSectionReferenceId = (section: Section, index: number) => section.id || `section-${index}`;

export const getDefaultSectionOrder = (song: Song) => song.sections.map((section, index) => getSectionReferenceId(section, index));

export const reorderSetlistSongs = (
  setlistSongs: SetlistSong[],
  sourceId: string,
  targetId: string
) => {
  if (sourceId === targetId) return setlistSongs;
  const sourceIndex = setlistSongs.findIndex((item) => item.id === sourceId);
  const targetIndex = setlistSongs.findIndex((item) => item.id === targetId);
  if (sourceIndex < 0 || targetIndex < 0) return setlistSongs;
  const next = [...setlistSongs];
  const [moved] = next.splice(sourceIndex, 1);
  next.splice(targetIndex, 0, moved);
  return next.map((item, index) => ({
    ...item,
    order: index
  }));
};

export const getJoinedProjectSetlists = (
  joinedProjects: Array<Pick<JoinedProject, 'setlists'>>
): JoinedSetlist[] => (
  joinedProjects.flatMap((project) =>
    project.setlists.map((setlist) => ({ ...setlist, isJoined: true }))
  )
);

/** Display one entry per identity, giving already represented owned/folder entries priority. */
export const dedupeJoinedSetlists = (
  candidates: readonly JoinedSetlist[],
  representedSetlists: ReadonlyArray<Pick<Setlist, 'id'>>
): JoinedSetlist[] => {
  const seen = new Set(representedSetlists.map(setlist => setlist.id));
  return candidates.filter(setlist => {
    if (seen.has(setlist.id)) return false;
    seen.add(setlist.id);
    return true;
  });
};

export const pickAvailableSetlist = (
  ownedSetlists: Setlist[],
  joinedSetlists: JoinedSetlist[],
  joinedProjects: Array<Pick<JoinedProject, 'setlists'>>,
  preferredIds: Array<string | null | undefined>
): Setlist | JoinedSetlist | null => {
  const availableSetlists = [
    ...ownedSetlists,
    ...joinedSetlists,
    ...getJoinedProjectSetlists(joinedProjects)
  ];
  for (const preferredId of preferredIds) {
    const match = preferredId
      ? availableSetlists.find((setlist) => setlist.id === preferredId)
      : null;
    if (match) return match;
  }

  return availableSetlists[0] ?? null;
};

export const pickAvailableSetlistSongId = (
  setlist: Pick<Setlist, 'songs'> | null | undefined,
  preferredIds: Array<string | null | undefined>
) => {
  if (!setlist) return null;

  for (const preferredId of preferredIds) {
    if (preferredId && setlist.songs.some((song) => song.id === preferredId)) {
      return preferredId;
    }
  }

  return setlist.songs[0]?.id ?? null;
};

export const reorderSetlistSectionOrder = (
  order: string[],
  sourceSectionId: string,
  targetSectionId: string,
  placement: 'before' | 'after'
) => {
  if (sourceSectionId === targetSectionId) return order;
  const sourceIndex = order.indexOf(sourceSectionId);
  const targetIndex = order.indexOf(targetSectionId);
  if (sourceIndex < 0 || targetIndex < 0) return order;
  const next = [...order];
  next.splice(sourceIndex, 1);
  const nextTargetIndex = next.indexOf(targetSectionId);
  next.splice(nextTargetIndex + (placement === 'after' ? 1 : 0), 0, sourceSectionId);
  return next;
};

export const insertNewSetlistSectionsAfterSources = (
  currentOrder: string[],
  previousSong: Song,
  nextSong: Song
) => {
  const getDuplicateSignature = (section: Section) => JSON.stringify({
    ...section,
    id: undefined,
    // A duplicated key-change section can omit a now-redundant keyChangeTo
    // while retaining the same written musical content.
    keyChangeTo: undefined,
    bars: section.bars.map((bar) => ({ ...bar, id: undefined }))
  });
  const previousIds = new Set(getDefaultSectionOrder(previousSong));
  const nextIds = getDefaultSectionOrder(nextSong);
  const nextIdSet = new Set(nextIds);
  const result = currentOrder.filter((sectionId) => nextIdSet.has(sectionId));
  const previousSectionByBarId = new Map<string, string>();
  const previousSectionIdsBySignature = new Map<string, string[]>();
  previousSong.sections.forEach((section, sectionIndex) => {
    const sectionId = getSectionReferenceId(section, sectionIndex);
    const signature = getDuplicateSignature(section);
    previousSectionIdsBySignature.set(signature, [
      ...(previousSectionIdsBySignature.get(signature) ?? []),
      sectionId
    ]);
    section.bars.forEach((bar) => {
      if (bar.id) previousSectionByBarId.set(bar.id, sectionId);
    });
  });

  nextSong.sections.forEach((section, sectionIndex) => {
    const sectionId = getSectionReferenceId(section, sectionIndex);
    if (previousIds.has(sectionId) || result.includes(sectionId)) return;
    const splitSourceId = section.bars.map((bar) => bar.id && previousSectionByBarId.get(bar.id)).find(Boolean);
    const previousNextSection = nextSong.sections[sectionIndex - 1];
    const previousNextSectionId = previousNextSection
      ? getSectionReferenceId(previousNextSection, sectionIndex - 1)
      : null;
    const immediateDuplicateSourceId = previousNextSectionId
      && previousIds.has(previousNextSectionId)
      && getDuplicateSignature(previousNextSection) === getDuplicateSignature(section)
      ? previousNextSectionId
      : null;
    const matchingDuplicateSourceId = previousSectionIdsBySignature.get(getDuplicateSignature(section))?.[0];
    const sourceId = splitSourceId ?? immediateDuplicateSourceId ?? matchingDuplicateSourceId;
    if (!sourceId) return;
    const sourceIndex = result.lastIndexOf(sourceId);
    if (sourceIndex >= 0) result.splice(sourceIndex + 1, 0, sectionId);
  });

  nextIds.forEach((sectionId) => {
    if (!result.includes(sectionId)) result.push(sectionId);
  });
  return result;
};

export const getSectionShortLabel = (title: string, fallbackIndex: number) => {
  const trimmedTitle = title.trim();
  if (!trimmedTitle) {
    return String(fallbackIndex + 1);
  }

  const letters = trimmedTitle
    .split(/[\s/-]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  if (letters) {
    return letters.slice(0, 2);
  }

  return trimmedTitle.slice(0, 2).toUpperCase();
};

export type SetlistCapoResolutionOptions = {
  includeSharedCapo?: boolean;
  guitaristMode?: boolean;
};

export const getEffectiveSetlistSongCapo = (
  setlistSong: SetlistSong,
  fallbackCapo?: number,
  options: SetlistCapoResolutionOptions = {}
) => (
  typeof setlistSong.personalCapoOverride === 'number'
    ? setlistSong.personalCapoOverride
    : options.includeSharedCapo !== false && typeof setlistSong.capo === 'number'
      ? setlistSong.capo
      : fallbackCapo
);

/** Guitarist mode fills unset/zero capo in the derived view without changing the song. */
export const resolveSetlistSongCapo = (
  setlistSong: SetlistSong,
  sourceSong: Pick<Song, 'capo' | 'currentKey'>,
  options: SetlistCapoResolutionOptions = {}
): number => {
  const fallbackCapo = options.includeSharedCapo === false ? 0 : sourceSong.capo ?? 0;
  const base = getEffectiveSetlistSongCapo(setlistSong, fallbackCapo, options) ?? 0;
  return options.guitaristMode && base === 0
    ? getSuggestedGuitarCapo(setlistSong.overrideKey ?? sourceSong.currentKey)
    : base;
};

const sameRecording = (a?: SongReference, b?: SongReference) =>
  a?.url === b?.url && a?.key === b?.key && a?.bpm === b?.bpm
  && a?.bpmUnconfirmed === b?.bpmUnconfirmed && a?.keyUnconfirmed === b?.keyUnconfirmed;

// The server merges only score fields, so an old marker can remain after a
// reconciliation. A recording matching the agreed baseline follows the library.
export function clearSyncedReferenceOverrides(song: Song, baseline?: SetlistSong['sourceBaseline']) {
  if (!song.setlistReferenceOverrides || !baseline?.entryContent) return song;
  const flags = { ...song.setlistReferenceOverrides };
  for (const kind of ['band', 'vocal'] as const) {
    if (baseline.entryContent.setlistReferenceOverrides?.[kind]
      && sameRecording(song.references?.[kind], baseline.entryContent.references?.[kind])) delete flags[kind];
  }
  return { ...song, setlistReferenceOverrides: flags.band || flags.vocal ? flags : undefined };
}

// Older copies include the references that happened to exist at copy time. Keep
// following the library for each recording until it is edited on this entry.
const resolveSetlistReferences = (song: Song, library: Song) => {
  const band = song.setlistReferenceOverrides?.band ? song.references?.band : library.references?.band;
  const vocal = song.setlistReferenceOverrides?.vocal ? song.references?.vocal : library.references?.vocal;
  return band || vocal ? { band, vocal } : undefined;
};

/** The panel shows effective values, but unrelated edits must not pin inherited settings. */
export function applySetlistMetadataEdit(stored: Song, displayed: Song, next: Song): Song {
  const updated = { ...next, barRowCount: stored.barRowCount, references: stored.references };
  if (displayed.barRowCount !== next.barRowCount) {
    updated.barRowCount = updated.setlistBarRowCount = next.barRowCount;
  }
  for (const kind of ['band', 'vocal'] as const) {
    const before = displayed.references?.[kind], after = next.references?.[kind];
    if (sameRecording(before, after)) continue;
    updated.references = next.references;
    updated.setlistReferenceOverrides = { ...updated.setlistReferenceOverrides, [kind]: true };
  }
  return updated;
}

export const deriveSetlistPreview = (
  song: Song,
  setlist: Setlist & { barRowCount?: 1 | 2 | 3 },
  setlistSong: SetlistSong,
  capoOptions: SetlistCapoResolutionOptions = {},
  librarySong: Song = song
): Song => {
  const sectionMap = new Map<string, Section>();
  song.sections.forEach((section, index) => {
    sectionMap.set(getSectionReferenceId(section, index), section);
  });

  const explicitOrder = setlistSong.sectionOrder.length > 0
    ? setlistSong.sectionOrder
    : getDefaultSectionOrder(song);
  const orderedSectionIds = explicitOrder.filter(sectionId => sectionMap.has(sectionId));
  // A reordered section may need a restored meter at its entrance. Share
  // unchanged bars with the draft so typing does not deep-copy the full score.
  const sourceMeters = getSongTimeSignatureStates(song);
  const sectionIndexes = new Map(song.sections.map((section, index) => [getSectionReferenceId(section, index), index]));
  let performanceMeter = getEffectiveTimeSignature(song.timeSignature);
  const orderedSections = orderedSectionIds.map(id => {
    const section = sectionMap.get(id)!;
    const sourceIndex = sectionIndexes.get(id)!;
    let restoredBars: Bar[] | undefined;
    section.bars.forEach((bar, barIndex) => {
      const expected = sourceMeters.barActiveTimeSignatures[sourceIndex]?.[barIndex];
      if (bar.timeSignature?.trim()) {
        if (!bar.partialMeasure) performanceMeter = getEffectiveTimeSignature(bar.timeSignature, performanceMeter);
      } else if (expected && expected !== performanceMeter) {
        restoredBars ??= [...section.bars];
        restoredBars[barIndex] = { ...bar, timeSignature: expected };
        performanceMeter = expected;
      }
    });
    return restoredBars ? { ...section, bars: restoredBars } : section;
  });

  return {
    ...song,
    references: resolveSetlistReferences(song, librarySong),
    currentKey: (setlistSong.overrideKey ?? song.currentKey) as Key,
    capo: resolveSetlistSongCapo(setlistSong, song, capoOptions),
    showNashvilleNumbers: setlist.displayMode === 'nashville-number-system',
    showAbsoluteJianpu: setlist.displayMode === 'chord-fixed-key',
    barRowCount: song.setlistBarRowCount ?? setlist.barRowCount ?? 2,
    songMap: song.setlistSongMap ?? librarySong.songMap,
    sections: orderedSections
  };
};

/** Retain an independently editable snapshot for callers that request song overrides. */
export const applySetlistSongOverrides = (...args: Parameters<typeof deriveSetlistPreview>): Song =>
  structuredClone(deriveSetlistPreview(...args));
