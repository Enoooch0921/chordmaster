import type { ChartLyricCuts, LyricsBlock, Section, Song } from '../types';
import { getSongTimeSignatureStates } from '../lib/songEditing';
import { getChordEvents, chordEventLabel } from './chordSubdivisions';
import { movableHarmony } from '../lib/chordTimingReview';
import { getLyricsBlocks } from './lyricsDocument';
import { lyricsSectionLabel, sortLyricsSections } from './lyricsSections';
import { getScoreRows } from './scoreRows';
import { isClosedBar } from './closedBar';
import { hasUnmeteredChords } from './unmeteredChords';

const families: Record<string, string> = {
  v: 'verse', 主歌: 'verse', c: 'chorus', 副歌: 'chorus', b: 'bridge', 橋段: 'bridge', 桥段: 'bridge', 橋歌: 'bridge', 橋: 'bridge',
  pc: 'prechorus', 導歌: 'prechorus', 預副歌: 'prechorus', 前奏: 'intro', 間奏: 'interlude', 尾奏: 'outro',
};
const numerals = ['one','two','three','four','five','six','seven','eight','nine','ten'];
const familyLabels: Record<string, string> = { verse: 'Verse', chorus: 'Chorus', bridge: 'Bridge', prechorus: 'Pre-Chorus', intro: 'Intro', interlude: 'Interlude', outro: 'Outro' };
function heading(label: string) {
  const value = lyricsSectionLabel(label.normalize('NFKC')).toLowerCase().replace(/[\s_.:：-]/g, '');
  const match = /^(verse|v|主歌|chorus|c|副歌|bridge|b|橋段|桥段|橋歌|橋|prechorus|pc|導歌|預副歌)(?:第)?(\d+|one|two|three|four|five|six|seven|eight|nine|ten|[一二三四五六七八九十])?段?$/.exec(value);
  if (!match) return { family: families[value] ?? value, number: 0 };
  const suffix = match[2];
  const number = suffix ? Number(suffix) || numerals.indexOf(suffix) + 1 || '一二三四五六七八九十'.indexOf(suffix) + 1 : 0;
  return { family: families[match[1]] ?? match[1], number };
}

/** Presentation only. Custom headings and stored block references stay intact. */
export function chartLyricLabel(marker: string) {
  const { family, number } = heading(marker);
  return Object.hasOwn(familyLabels, family) ? `${familyLabels[family]}${number ? ` ${number}` : ''}` : marker;
}

const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
function lyricText(block: LyricsBlock) {
  const zh = block.chinese.split('\n'), en = block.english.split('\n');
  const language = block.singingLanguage ?? (block.chinese.trim() ? 'chinese' : 'english');
  const lines = Array.from({ length: Math.max(zh.length, en.length) }, (_, i) =>
    ((block.singingLineLanguages?.[i] ?? language) === 'english' ? en[i] : zh[i])?.trim() ?? '');
  return lines.filter(Boolean).join('\n');
}

export function chartLyricBlocks(song: Song) {
  const blocks = getLyricsBlocks(song.lyricsDoc);
  if (!Array.isArray(blocks)) return [];
  const valid = blocks.filter(b => b && typeof b.id === 'string' && typeof b.marker === 'string'
    && typeof b.chinese === 'string' && typeof b.english === 'string');
  const sorted = sortLyricsSections(valid, song.lyricsDoc?.sectionOrder)
    .map(block => ({ ...block, text: lyricText(block), heading: heading(block.marker) })).filter(block => block.text);
  const labels = sorted.map(block => chartLyricLabel(block.marker) || chartCharacters(block.text).join('').slice(0, 12));
  return sorted.map((block, i) => {
    const label = labels[i];
    const duplicate = labels.indexOf(label) !== labels.lastIndexOf(label);
    return { ...block, label: duplicate ? `${label} (${labels.slice(0, i + 1).filter(l => l === label).length})` : label };
  });
}
export type ChartBlock = ReturnType<typeof chartLyricBlocks>[number];

export function chartSectionId(section: Section, index: number) {
  return section.id || `section:${section.title}:${index}`;
}

export function chartMeasures(section: Section) {
  const rows = getScoreRows(section.bars).map(row => row.bars.flatMap((bar, offset) =>
    isClosedBar(bar) || hasUnmeteredChords(bar) ? [] : [row.start + offset])).filter(indices => indices.length);
  return rows.flatMap((indices, row) => indices.map((index, i) => ({ index, row, first: i === 0 })));
}
type Measure = ReturnType<typeof chartMeasures>[number];

export function chartPairing(song: Song, index: number, blocks: ChartBlock[]) {
  const section = song.sections[index];
  const id = chartSectionId(section, index);
  const settings = Array.isArray(song.chartLyrics?.sections) ? song.chartLyrics.sections.find(s => s?.sectionId === id) : undefined;
  const name = heading(section.title);
  const related = song.sections.map(s => heading(s.title)).filter(item => item.family === name.family);
  const matches = blocks.filter(block => {
    if (Array.isArray(settings?.blockIds)) return settings.blockIds.includes(block.id);
    if (!name.family || block.heading.family !== name.family) return false;
    if (name.number) return name.number === block.heading.number || (!block.heading.number && name.number === 1);
    return !block.heading.number || !related.some(other => other.number === block.heading.number);
  });
  return { id, section, matches, settings, measures: chartMeasures(section) };
}
export type ChartPairing = ReturnType<typeof chartPairing>;

// A layout fingerprint prevents a cut from silently attaching to different words
// after an edit, a moved measure, or a changed line break. It contains no lyrics.
function sourceKey(section: Section, measures: Measure[], text: string) {
  const source = JSON.stringify([text, measures.map(({ index, row }) => [section.bars[index].id ?? index, row])]);
  let hash = 0;
  for (let i = 0; i < source.length; i++) hash = (Math.imul(hash, 31) + source.charCodeAt(i)) | 0;
  return `${source.length}:${hash}`;
}

// Keep an empty slot for each punctuation grapheme. All saved cuts (including
// legacy offsets) and the fingerprint still address the original sung text.
function chartCharacters(text: string) {
  const raw = segmenter ? Array.from(segmenter.segment(text), v => v.segment) : Array.from(text);
  return raw.map((char, i) => {
    if (/^['’ʼ＇]$/u.test(char) && /\p{Script=Latin}/u.test(raw[i-1] ?? '') && /\p{Script=Latin}/u.test(raw[i+1] ?? '')) return char;
    return /^[\p{P}~～…]/u.test(char) ? '' : char;
  });
}

const punctuation = /[，。！？、；：,.!?;:]/u;
const isSpace = (char?: string) => !!char && /\s/u.test(char);
function split(chars: string[], from: number, to: number, count: number) {
  const starts = [from];
  const breaks: number[] = [];
  for (let i = from + 1; i < to; i++) {
    if (!isSpace(chars[i]) && (isSpace(chars[i-1]) || punctuation.test(chars[i-1]))) breaks.push(i);
  }
  if (breaks.length === count - 1) return starts.concat(breaks);
  for (let i = 1; i < count; i++) {
    const target = from + (to - from) * i / count;
    const min = Math.min(to, starts[i-1] + 1);
    const max = Math.max(min, to - count + i);
    let best = Math.max(min, Math.min(max, Math.round(target)));
    let distance = Infinity;
    const span = Math.max(3, Math.ceil((to - from) / count));
    for (let j = Math.max(min, best - span), end = Math.min(max, best + span); j <= end; j++) {
      if (isSpace(chars[j]) || punctuation.test(chars[j])) continue;
      const score = Math.abs(j - target) - (chars[j-1] === '\n' ? span : isSpace(chars[j-1]) || punctuation.test(chars[j-1]) ? span * 0.55 : 0)
        + (/\p{Script=Latin}/u.test(chars[j - 1]) && /\p{Script=Latin}/u.test(chars[j]) ? span : 0);
      if (score < distance) { best = j; distance = score; }
    }
    starts.push(best);
  }
  return starts;
}

function validCuts(cuts: ChartLyricCuts, measures: Measure[], length: number) {
  if (!Array.isArray(cuts.starts) || !Array.isArray(cuts.rowStarts) || cuts.starts.length !== measures.length
    || cuts.rowStarts.length !== (measures.at(-1)?.row ?? -1) + 1 || cuts.rowStarts[0] !== 0) return false;
  return measures.every(({ first, row }, i) => {
    const start = cuts.starts[i], before = cuts.starts[i-1] ?? 0;
    return Number.isInteger(start) && start >= before && start <= length && (!first || (Number.isInteger(cuts.rowStarts[row])
      && cuts.rowStarts[row] >= before && cuts.rowStarts[row] <= start));
  });
}

export function lyricPlan(pair: ChartPairing, block: ChartBlock) {
  const { measures, settings, section } = pair;
  const chars = chartCharacters(block.text);
  const source = sourceKey(section, measures, block.text);
  const stored = Array.isArray(settings?.cuts) ? settings.cuts.find(c => c?.blockId === block.id) : undefined;
  const manual = stored?.source === source && validCuts(stored, measures, chars.length);
  let cuts: ChartLyricCuts;
  if (manual) cuts = stored;
  else {
    // Split a compact draft with one boundary hint per punctuation run, then
    // translate its cut points back to original source offsets.
    const draft: string[] = [], offsets: number[] = [];
    let boundary = false;
    chars.forEach((c, i) => {
      if (!c) { boundary = true; return; }
      if (boundary && draft.length && !isSpace(draft.at(-1)) && !isSpace(c)) {
        draft.push(' '); offsets.push(i);
      }
      boundary = false;
      if (isSpace(c) && isSpace(draft.at(-1))) {
        if (c === '\n') draft[draft.length-1] = c;
        return;
      }
      draft.push(c); offsets.push(i);
    });
    const sourceOffset = (i: number) => i === 0 ? 0 : offsets[i] ?? chars.length;
    const rows = measures.filter(m => m.first).length;
    const lines = [0, ...draft.flatMap((c, i) => c === '\n' ? [i + 1] : [])];
    const words = draft.join('').split(/\s+/u);
    const firstRowBars = measures.filter(m => m.row === 0).length;
    const fitsFirstRow = lines.length === 1 && (draft.length <= firstRowBars || words.length === firstRowBars);
    const rowStarts = fitsFirstRow ? [0, ...Array(Math.max(0, rows - 1)).fill(draft.length)]
      : lines.length === rows ? lines : split(draft, 0, draft.length, rows);
    const starts = rowStarts.flatMap((from, row) => split(draft, from, rowStarts[row + 1] ?? draft.length,
      measures.filter(m => m.row === row).length));
    cuts = { blockId: block.id, source, starts: starts.map(sourceOffset), rowStarts: rowStarts.map(sourceOffset) };
  }
  const portion = (start: number, end: number) => chars.slice(start, end).join('').replace(/\s+/g, ' ').trim();
  const silent = new Set(Array.isArray(cuts.silent) ? cuts.silent : []);
  const cells = measures.map(({ row, first, index }, i) => ({ index,
    silent: silent.has(i),
    delay: Array.isArray(cuts.delays) && Number.isFinite(cuts.delays[i]) ? cuts.delays[i] : 0,
    pickup: first ? portion(cuts.rowStarts[row], cuts.starts[i]) : '',
    text: portion(cuts.starts[i], measures[i+1]?.first ? cuts.rowStarts[row+1] : cuts.starts[i+1] ?? chars.length)
  }));
  // Silence is a view over the unmodified cuts. Reproject from those cuts on
  // every edit so restoring any subset never rewinds another bar or verse.
  if (silent.size) {
    const destinations = cells.flatMap((cell, i) => !cell.silent && cell.text ? [i] : []);
    if (!destinations.length) cells.forEach(cell => { cell.silent = false; });
    else {
      // Project each source slice exactly once, in reading order. Empty cells
      // in old drafts may separate two muted cells sharing a destination.
      const parts = cells.map(() => [] as string[]);
      let next = 0;
      cells.forEach((cell, i) => {
        if (!cell.silent) {
          parts[i].push(cell.text);
          if (destinations[next] === i) next++;
          return;
        }
        const following = destinations[next];
        const target = !next || measures[following]?.row === measures[i].row ? following : destinations[next-1];
        const start = measures[i].first ? cuts.rowStarts[measures[i].row] : cuts.starts[i];
        const end = measures[i+1]?.first ? cuts.rowStarts[measures[i+1].row] : cuts.starts[i+1] ?? chars.length;
        parts[target].push(portion(start, end));
        if (target > i && cells[target].pickup) {
          // The destination's pickup follows any earlier redistributed words.
          // Merge it when visiting the destination, before its first word.
          const targetRow = measures[target].row;
          cells[target].text = portion(cuts.rowStarts[targetRow], measures[target+1]?.first
            ? cuts.rowStarts[targetRow+1] : cuts.starts[target+1] ?? chars.length);
          cells[target].pickup = '';
        }
        cell.pickup = '';
      });
      cells.forEach((cell, i) => { cell.text = parts[i].filter(Boolean).join(' '); });
    }
  }
  return { chars, cuts, cells, manual, outdated: !!stored && !manual };
}
export type LyricPlan = ReturnType<typeof lyricPlan>;

export function lyricDelay(value: number | undefined, beats: number) {
  return Number.isFinite(value) && value > 0 ? Math.min(Math.round(value * 2) / 2, beats - 0.5) : 0;
}

export const lyricWidth = (text: string) => Array.from(text).reduce((n, c) => n + (c.charCodeAt(0) < 128 ? 0.65 : 1), 0);

export function lyricCapacity(section: Section, index: number, delay: number, beats: number) {
  const bar = section.bars[index];
  const narrow = bar.sharePreviousBarWidth || section.bars[index + 1]?.sharePreviousBarWidth;
  return (narrow ? 3 : bar.repeatStart || bar.repeatEnd ? 6 : 7) - (narrow ? 4 : 8.6) * lyricDelay(delay, beats) / beats;
}

export function advanceLetters(text: string) {
  const letters = segmenter ? Array.from(segmenter.segment(text), v => v.segment) : Array.from(text);
  let end = 0;
  return letters.flatMap(letter => {
    end += letter.length;
    return letter.trim() ? [{ letter, end }] : [];
  });
}

export function lyricChords(bar: Section['bars'][number], beats: number) {
  const events = getChordEvents(bar, beats).filter(event => movableHarmony(event.chord));
  return events.map(({ chord, beat, offset }) => ({ chord, position: chordEventLabel(beat, offset), beat: beat + offset }));
}

export type LyricAnchor = { position: string; beat: number; index: number; offset: number };

/** Unedited bars get a display-only split. A delayed first word is kept on
 * its own beat even when no chord is struck there. */
function suggestChordLetters(text: string, events: ReturnType<typeof lyricChords>, delay: number, end: number) {
  if (events.length < 2 || !text || delay >= end) return [];
  const remaining = events.filter(e => e.beat >= delay && e.beat < end);
  if (!remaining.length) return [];
  if (delay && remaining[0].beat > delay) remaining.unshift({ beat: delay, position: '', chord: '' });
  if (remaining.length < 2) return [];
  const letters = advanceLetters(text);
  const units: { index: number; offset: number; spaced: boolean }[] = [];
  const latin = /^[\p{Script=Latin}\p{Number}'’ʼ＇]/u;
  letters.forEach(({ end, letter }, i) => {
    const offset = end - letter.length;
    const spaced = i > 0 && offset > letters[i-1].end;
    if (i && !spaced && latin.test(letter) && latin.test(letters[i-1].letter)) return;
    units.push({ index: i, offset, spaced });
  });
  if (units.length < 2) return [];
  const boundaries = units.filter(unit => unit.spaced);
  const count = Math.min(remaining.length, units.length);
  const first = remaining[0].beat;
  const result: LyricAnchor[] = [];
  let previous = -1;
  for (let j = 0; j < count; j++) {
    const { beat, position } = remaining[j];
    const ideal = Math.round(units.length * (beat - first) / (end - first));
    const cut = Math.min(units.length - count + j, Math.max(previous + 1, ideal));
    const { index, offset } = j && boundaries.length === count - 1 ? boundaries[j-1] : units[cut];
    if (position) result.push({ position, beat, index, offset });
    previous = cut;
  }
  return result;
}

export function chordLyricAnchors(plan: LyricPlan, index: number, text: string, events: ReturnType<typeof lyricChords>, beats: number, end = beats) {
  const saved = plan.cuts.chordLetters?.[index];
  if (!saved) return suggestChordLetters(text, events, lyricDelay(plan.cells[index].delay, beats), end);
  if (saved.start !== plan.cuts.starts[index] || saved.events !== JSON.stringify(events) || !text) return [];
  const letters = advanceLetters(text);
  const skipped = advanceLetters(plan.cells[index].text).length - letters.length;
  const result: LyricAnchor[] = [];
  for (const { position, beat } of events) {
    const i = saved.letters?.[position] - skipped;
    if (!Number.isInteger(i) || !letters[i] || i <= (result.at(-1)?.index ?? -1)) continue;
    result.push({ position, beat, index: i, offset: letters[i].end - letters[i].letter.length });
  }
  return result;
}

export function setChordLetter(plan: LyricPlan, index: number, text: string, events: ReturnType<typeof lyricChords>, position: string, letter?: number, suggestions: LyricAnchor[] = []): ChartLyricCuts {
  const chordLetters = { ...plan.cuts.chordLetters };
  const signature = JSON.stringify(events);
  const start = plan.cuts.starts[index];
  const saved = chordLetters[index];
  const skipped = advanceLetters(plan.cells[index].text).length - advanceLetters(text).length;
  const letters = saved?.start === start && saved.events === signature ? { ...saved.letters }
    : Object.fromEntries(suggestions.map(a => [a.position, a.index + skipped]));
  if (position === 'auto') delete chordLetters[index];
  else {
    if (letter === undefined) delete letters[position];
    else letters[position] = letter + skipped;
    // An explicit empty map is the singer's choice to keep the words together.
    chordLetters[index] = { start, events: signature, letters: position === 'together' ? {} : letters };
  }
  return { ...plan.cuts, chordLetters: Object.keys(chordLetters).length ? chordLetters : undefined };
}

export function setLyricAdvance(plan: LyricPlan, index: number, count: number, offbeat: boolean): ChartLyricCuts {
  const advances = { ...plan.cuts.advances };
  if (count) advances[index] = { start: plan.cuts.starts[index], count, offbeat };
  else delete advances[index];
  return { ...plan.cuts, advances: Object.keys(advances).length ? advances : undefined };
}

// Count only the source bar's own words. A temporarily muted neighbour must
// not change which syllables the saved selection points at.
export function lyricAdvance(pair: ChartPairing, plan: LyricPlan, index: number, beats: number, count: number, offbeat: boolean) {
  const cell = plan.cells[index], previous = plan.cells[index-1];
  if (!previous || pair.measures[index].first || previous.index + 1 !== cell.index || previous.silent || cell.silent || !previous.text) {
    return { error: 'unavailable' } as const;
  }
  const end = advanceLetters(cell.text)[count-1]?.end;
  if (!end || !Number.isInteger(count)) return { error: 'changed' } as const;
  const delay = beats - (offbeat ? 0.5 : 1);
  if (lyricDelay(previous.delay, beats) >= delay) return { error: 'timing' } as const;
  const prefix = cell.text.slice(0, end);
  const bar = pair.section.bars[previous.index];
  // One regular 4/4 cell is about 8.6 em including insets. Allow a small
  // gap between entries and reserve both barlines even with repeat dots.
  const narrow = bar.sharePreviousBarWidth || pair.section.bars[cell.index].sharePreviousBarWidth;
  const available = narrow ? 4.2 : 8.5;
  const insets = bar.repeatStart || bar.repeatEnd ? 1.65 : 1.05;
  if (lyricWidth(previous.text) + lyricWidth(prefix) + insets > available) return { error: 'space' } as const;
  return { prefix, rest: cell.text.slice(end).trimStart(), delay } as const;
}

/** Resolve a prefix once, before pagination. Keep the source cuts intact so
 * switching its placement never shifts either bar's vocal entry. */
export function layoutLyricCells(pair: ChartPairing, block: ChartBlock, plan: LyricPlan, meters: string[]) {
  const cells = plan.cells.map(cell => ({ ...cell, tail: '', tailDelay: undefined as number | undefined, canPlacePrefix: false }));
  const beatsAt = (index: number) => parseInt(meters[index], 10) || 4;
  let draftRows: number[] | undefined;
  cells.forEach((cell, i) => {
    const previous = cells[i - 1];
    const advance = plan.cuts.advances?.[i];
    if (advance && previous && advance.start === plan.cuts.starts[i]) {
      const result = lyricAdvance(pair, plan, i, beatsAt(previous.index), advance.count, advance.offbeat);
      if (!result.error) {
        previous.tail = result.prefix;
        previous.tailDelay = result.delay;
        cell.text = result.rest;
      }
    }
    if (!cell.pickup || !cell.text || !previous?.text || previous.index + 1 !== cell.index) return;
    const space = lyricCapacity(pair.section, previous.index, previous.delay, beatsAt(previous.index));
    if (lyricWidth(previous.text) + lyricWidth(cell.pickup) + 0.5 > space) return;
    cell.canPlacePrefix = true;
    const row = pair.measures[i].row;
    const placement = plan.cuts.pickupPlacement?.[row];
    if (placement === 'line') return;
    if (placement !== 'previous') {
      const beats = beatsAt(cell.index);
      if (beats < 2 || lyricDelay(cell.delay, beats) < beats - 1 || lyricWidth(cell.pickup) > 2.8) return;
      // Older edits did not store intent. Preserve a changed line break.
      draftRows ??= lyricPlan({ ...pair, settings: undefined }, block).cuts.rowStarts;
      if (plan.cuts.rowStarts[row] !== draftRows[row]) return;
    }
    previous.tail = cell.pickup;
    cell.pickup = '';
  });
  return cells;
}

export function setLyricDelay(plan: LyricPlan, index: number, beats: number, value: number): ChartLyricCuts {
  const delays = plan.cells.map((cell, i) => i === index ? lyricDelay(value, beats) : cell.delay);
  return { ...plan.cuts, delays: delays.some(Boolean) ? delays : undefined };
}

/** A legacy empty bar can share the next bar's start. Offer its first
 * visible grapheme explicitly, without crossing a row or a saved rest. */
export function sharedLyricStart(plan: LyricPlan, measures: Measure[], index: number) {
  const cell = plan.cells[index], next = plan.cells[index+1];
  if (cell.text || cell.silent || !next?.text || next.silent || measures[index+1].first) return -1;
  const limit = measures[index+2]?.first ? plan.cuts.rowStarts[measures[index+2].row]
    : plan.cuts.starts[index+2] ?? plan.chars.length;
  return plan.chars.findIndex((c, i) => i >= plan.cuts.starts[index+1] && i < limit && !!c.trim());
}

export function moveLyricStart(plan: LyricPlan, measures: Measure[], index: number, position: number, moveRow = false): ChartLyricCuts {
  if (plan.cells[index].silent || !plan.chars[position]?.trim()) return plan.cuts;
  const starts = [...plan.cuts.starts], rowStarts = [...plan.cuts.rowStarts];
  const { row, first } = measures[index];
  // Cuts are half-open ranges. Reserve the tapped grapheme for this bar and
  // move only boundaries that would otherwise overlap it. Equal cuts are
  // intentional: crossed bars can be filled again in either direction.
  starts[index] = position;
  const movingBreak = first && row > 0 && moveRow;
  if (movingBreak) rowStarts[row] = position;
  for (let i = 0; i < starts.length; i++) {
    const measure = measures[i];
    const fit = (offset: number) => i <= index ? Math.min(offset, position) : Math.max(offset, position + 1);
    starts[i] = fit(starts[i]);
    if (measure.first) rowStarts[measure.row] = fit(rowStarts[measure.row]);
  }
  return { ...plan.cuts, starts, rowStarts, ...(movingBreak && {
    pickupPlacement: { ...plan.cuts.pickupPlacement, [row]: 'line' as const }
  }) };
}

export function copyLyricCuts(from: LyricPlan, to: LyricPlan, measures: Measure[]): ChartLyricCuts {
  const starts = measures.map(({ row }, index) => {
    const source = from.cuts.rowStarts[row], target = to.cuts.rowStarts[row];
    const originalLength = (from.cuts.rowStarts[row+1] ?? from.chars.length) - source;
    const length = (to.cuts.rowStarts[row+1] ?? to.chars.length) - target;
    return target + Math.round((from.cuts.starts[index] - source) * length / Math.max(originalLength, 1));
  });
  return { ...to.cuts, starts };
}

export function skipLyricBar(plan: LyricPlan, measures: Measure[], index: number): ChartLyricCuts {
  const silent = measures.flatMap((_, i) => (i === index ? !plan.cells[i].silent : plan.cells[i].silent) ? [i] : []);
  return { ...plan.cuts, silent: silent.length ? silent : undefined };
}

/** Old scores stored only equal cut points for a rest. Try the draft range
 * within the two neighbouring bars, never resetting unrelated corrections. */
export function restoreEmptyBar(plan: LyricPlan, pair: ChartPairing, block: ChartBlock, index: number) {
  const draft = lyricPlan({ ...pair, settings: undefined }, block);
  const { measures } = pair;
  const { row, first } = measures[index];
  const { starts, rowStarts } = plan.cuts;
  const previous = starts[index - 1] ?? 0;
  const left = first && row === 0 ? 0 : previous;
  const right = measures[index+2]?.first ? rowStarts[measures[index+2].row] : starts[index+2] ?? plan.chars.length;
  const from = Math.max(left, Math.min(right, draft.cuts.starts[index]));
  const to = Math.max(from, Math.min(right, draft.cuts.starts[index+1] ?? plan.chars.length));
  if (to <= from) return;
  const restored = { ...plan.cuts, starts: [...starts], rowStarts: [...rowStarts] };
  restored.starts[index] = from;
  if (first && row > 0) restored.rowStarts[row] = from;
  if (measures[index+1]) {
    restored.starts[index+1] = to;
    if (measures[index+1].first) restored.rowStarts[row+1] = to;
  }
  return restored;
}

/** Both the editor and the page renderer resolve the same printed occurrences.
 * A repeated section may show a different verse each time it is visited. */
export function songLyricLayouts(song: Song, pairs: ChartPairing[], meters: string[][]) {
  const visits = new Map<string, number>();
  const sections = pairs.map((pair, index) => {
    const { section } = pair;
    const visit = visits.get(pair.id) ?? 0;
    visits.set(pair.id, visit + 1);
    const repeated = section.id && song.sections.some((s, i) => i !== index && s.id === section.id);
    const selected = pair.matches.find(b => b.id === pair.settings?.selectedId);
    const visible = selected ? [selected] : repeated ? [pair.matches[visit % pair.matches.length]] : pair.matches.slice(0, 2);
    const lanes = pair.measures.length ? pair.matches.map(block => {
      const plan = lyricPlan(pair, block);
      return { block, plan, cells: layoutLyricCells(pair, block, plan, meters[index]),
        link: undefined as string | undefined, moved: false };
    }) : [];
    return { lanes, visible: lanes.filter(lane => visible.includes(lane.block)), visit };
  });
  sections.forEach(({ visible, visit }, index) => {
    if (!index || !visible.length) return;
    const before = pairs[index-1], current = pairs[index];
    const prior = sections[index-1];
    const last = before.measures.at(-1)?.index;
    if (current.measures[0]?.index !== 0 || last === undefined || last !== before.section.bars.length - 1) return;
    const beats = parseInt(meters[index-1][last], 10) || 4;
    visible.forEach((lane, i) => {
      const target = prior.visible[i];
      const from = lane.cells[0], to = target?.cells.at(-1);
      if (!from.pickup || from.silent || !to?.text || to.silent || to.tail) return;
      const delay = Math.max(beats / 2, lyricDelay(to.delay, beats) + .5);
      if (delay >= beats || lyricWidth(to.text) + lyricWidth(from.pickup) + .25 > lyricCapacity(before.section, last, to.delay, beats)) return;
      // Bind both ends and their occurrences. A reorder or changed pairing
      // must leave the prefix on its original line, never on another verse.
      lane.link = JSON.stringify([current.id, visit, lane.plan.cuts.starts[0], before.id, prior.visit,
        target.block.id, target.plan.cuts.source, target.plan.cuts.starts.at(-1)]);
      if (lane.plan.cuts.previousSectionPickups?.[index] !== lane.link) return;
      to.tail = from.pickup;
      to.tailDelay = delay;
      from.pickup = '';
      lane.moved = true;
    });
  });
  return sections;
}

export function chartLyricsForSong(song: Song, signatures?: string[][]) {
  if (song.chartLyrics?.enabled !== true || !song.lyricsDoc) return [];
  const meters = signatures ?? getSongTimeSignatureStates(song).barActiveTimeSignatures;
  const blocks = chartLyricBlocks(song);
  const pairs = song.sections.map((_, index) => chartPairing(song, index, blocks));
  return songLyricLayouts(song, pairs, meters).map(({ visible }, sectionIndex) => {
    if (!visible.length) return null;
    const pair = pairs[sectionIndex];
    const plans = visible.map(lane => lane.cells);
    const cells = new Map<number, { text: string[]; pickup: string[]; tails: string[]; tailDelays: (number | undefined)[]; delays: number[]; anchors: LyricAnchor[][] }>();
    // Keep the same lyric lanes across an entire printed row, including silent
    // bars. A verse with no words anywhere on this row uses no vertical space.
    const activeRows = plans.map(plan => new Set(plan.flatMap((cell, i) =>
      cell.text || cell.pickup || cell.tail ? [pair.measures[i].row] : [])));
    pair.measures.forEach(({ index, row }, i) => {
      const active = visible.filter((_, j) => activeRows[j].has(row));
      if (active.length) cells.set(index, { text: active.map(p => p.cells[i].text), pickup: active.map(p => p.cells[i].pickup),
        tails: active.map(p => p.cells[i].tail), tailDelays: active.map(p => p.cells[i].tailDelay), delays: active.map(p => p.cells[i].delay),
        anchors: active.map(({ plan, cells }) => {
          const beats = parseInt(meters[sectionIndex][index], 10) || 4;
          return chordLyricAnchors(plan, i, cells[i].text, lyricChords(pair.section.bars[index], beats), beats, cells[i].tailDelay);
        }) });
    });
    return cells;
  });
}