import type { Song } from '../types';

type VersionCredits = Pick<Song, 'lyricist' | 'composer'>;

const getVersionNames = (song: VersionCredits) => (
  Array.from(new Set([song.lyricist?.trim(), song.composer?.trim()].filter(Boolean)))
);

export const getSongVersionText = (song: VersionCredits) => getVersionNames(song).join(' / ');

const creditListSeparator = /(\s*[、，；;]\s*|\s+\/\s+)/u;

function getUniqueCreditText(credit: string | undefined, shownNames: Set<string>) {
  const parts = (credit?.trim() ?? '').split(creditListSeparator);
  let text = '';
  for (let index = 0; index < parts.length; index += 2) {
    const name = parts[index].trim();
    if (!name || shownNames.has(name)) continue;
    shownNames.add(name);
    text = text ? text + parts[index - 1] + name : name;
  }
  return text;
}

export function getSongDisplayCredits(song: VersionCredits & Pick<Song, 'translator'>) {
  const shownNames = new Set<string>();
  const versionGroups = getVersionNames(song).map(credit => getUniqueCreditText(credit, shownNames)).filter(Boolean);
  const translator = getUniqueCreditText(song.translator, shownNames) || undefined;
  return { version: versionGroups.join(' / '), versionGroups, translator };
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
