import type { LyricsBlock } from '../types';
import type { LyricsField } from './lyricsDocument';
import { nextVerseNumber } from './lyricsFormat';
import { lyricsSectionLabel, readLyricsHeading } from './lyricsSections';
import { replaceLyricsLine } from './lyricsPairing';

function verseNumber(marker: string) {
  const match = /^Verse(?: (\d+))?$/.exec(lyricsSectionLabel(marker));
  return match ? Number(match[1] ?? 1) : undefined;
}

/** The left side keeps its identity and page break; the right starts at the caret. */
export function splitVerse(blocks: LyricsBlock[], block: LyricsBlock, field: LyricsField, draft: string, caret: number, lineIndex?: number) {
  const text = (lineIndex === undefined ? draft : replaceLyricsLine(block[field], lineIndex, draft)).replace(/\r\n?/g, '\n');
  const priorLines = lineIndex === undefined ? [] : block[field].replace(/\r\n?/g, '\n').split('\n').slice(0, lineIndex);
  const at = priorLines.reduce((offset, line) => offset + line.length + 1, 0) + caret;
  const before = text.slice(0, at), after = text.slice(at);
  const left = before.replace(/\n$/, ''), right = before.endsWith('\n') ? after : after.replace(/^\n/, '');
  const other: LyricsField = field === 'chinese' ? 'english' : 'chinese';
  const translation = block[other] ? block[other].replace(/\r\n?/g, '\n').split('\n') : [];
  const line = before.split('\n').length - 1;
  const consumed = line + Number(Boolean(before) && !before.endsWith('\n'));
  const midLine = Boolean(before && after && !before.endsWith('\n') && !after.startsWith('\n'));
  const review = block.needsPairingReview || (midLine && Boolean(translation[line]?.trim()));
  const remainingTranslation = translation.slice(consumed);
  // The rest of a split sentence has no separate translation. Keep subsequent
  // sentence pairs on their original rows until the author reviews the split.
  if (midLine && remainingTranslation.length) remainingTranslation.unshift('');
  const index = blocks.indexOf(block);
  const priorVerse = blocks.slice(0, index + 1).map(b => verseNumber(b.marker)).filter(n => n !== undefined).at(-1);
  const number = (priorVerse ?? (block.marker ? 0 : 1)) + 1;
  const occupied = new Set(blocks.map(b => verseNumber(b.marker)));
  let free = number;
  while (occupied.has(free)) free++;
  const first: LyricsBlock = { ...block, marker: block.marker || 'Verse 1', [field]: left, [other]: translation.slice(0, consumed).join('\n'),
    needsPairingReview: review, singingLineLanguages: block.singingLineLanguages?.slice(0, consumed) };
  const second: LyricsBlock = { ...block, id: crypto.randomUUID(), marker: `Verse ${number}`, pageBreakBefore: false,
    [field]: right, [other]: remainingTranslation.join('\n'), needsPairingReview: review,
    singingLineLanguages: block.singingLineLanguages?.slice(midLine ? line : consumed) };
  const next = blocks.flatMap(b => {
    if (b === block) return [first, second];
    const n = verseNumber(b.marker);
    return [n !== undefined && n >= number && n < free ? { ...b, marker: `Verse ${n + 1}` } : b];
  });
  return { blocks: next, id: second.id };
}

/** A heading marks the start of the chosen line without consuming selected lyrics. */
export function markLyricsLine(text: string, caret: number, type: string) {
  const start = caret > 0 ? text.lastIndexOf('\n', caret - 1) + 1 : 0;
  const newline = text.indexOf('\n', start);
  const end = newline < 0 ? text.length : newline;
  const line = text.slice(start, end);
  const current = readLyricsHeading(line);
  const previousStart = start > 1 ? text.lastIndexOf('\n', start - 2) + 1 : 0;
  const previous = start ? readLyricsHeading(text.slice(previousStart, start - 1)) : null;
  const replacePrevious = !current && previous && !previous.rest;
  const old = current || (replacePrevious ? previous : null);
  const marker = type === 'Verse' ? (old && verseNumber(old.marker) ? lyricsSectionLabel(old.marker) : `Verse ${nextVerseNumber(text)}`) : type;
  const prefix = text.slice(0, replacePrevious ? previousStart : start) + `[${marker}]\n`;
  const lyric = current ? current.rest : line;
  const suffix = text.slice(end);
  return { text: prefix + lyric + (current && !lyric ? suffix.replace(/^\n/, '') : suffix), caret: prefix.length };
}
