import type { Song } from '../types';

type VersionCredits = Pick<Song, 'lyricist' | 'composer'>;

const getVersionNames = (song: VersionCredits) => (
  Array.from(new Set([song.lyricist?.trim(), song.composer?.trim()].filter(Boolean)))
);

export const getSongVersionText = (song: VersionCredits) => getVersionNames(song).join(' / ');

export function getSongDisplayCredits(song: VersionCredits & Pick<Song, 'translator'>) {
  const names = getVersionNames(song);
  const version = names.join(' / ');
  const translator = song.translator?.trim();
  const hasDistinctTranslator = translator && translator !== version && !names.includes(translator);
  return { version, translator: hasDistinctTranslator ? translator : undefined };
}

/** The combined input is a view of legacy credit fields, not a reason to migrate them. */
export function applySongVersionText<T extends Song>(song: T, value: string, original: VersionCredits = song): T {
  let lyricist = original.lyricist, composer = original.composer;
  if (value.trim() !== getSongVersionText(original)) {
    const writer = original.lyricist?.trim(), music = original.composer?.trim();
    const parts = value.split(' / ');
    if (!writer && music) {
      composer = value || undefined;
    } else if (writer && music && writer === music) {
      lyricist = composer = value || undefined;
    } else if (writer && music && parts.length === 2) {
      lyricist = parts[0].trim() === writer ? original.lyricist : parts[0] || undefined;
      composer = parts[1].trim() === music ? original.composer : parts[1] || undefined;
    } else {
      lyricist = value || undefined;
      composer = undefined;
    }
  }
  return lyricist === song.lyricist && composer === song.composer ? song : { ...song, lyricist, composer };
}
