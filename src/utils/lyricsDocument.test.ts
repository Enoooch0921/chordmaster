import { describe, expect, it } from 'vitest';
import type { LyricsField } from './lyricsDocument';
import { markLyricsLine, splitVerse } from './lyricsSectionEditing';
import { getLyricsLanguage, importLyrics, paginateLyrics, updateLyricsBlocks } from './lyricsDocument';

describe('lyrics document compatibility and pairing', () => {
  it('matches markers without shifting a chorus when a translation is missing', () => {
    const blocks = importLyrics('1. 主歌一\n\n2. 主歌二\n\n※ 副歌', '1. Verse one\n\n※ Chorus');
    expect(blocks.map(block => block.english)).toEqual(['Verse one', '', 'Chorus']);
    expect(blocks[1].needsPairingReview).toBe(true);
  });
  it('keeps unmatched English instead of losing text or making an incorrect pair', () => {
    const blocks = importLyrics('1. 中文', '※ English');
    expect(blocks).toHaveLength(2);
    expect(blocks[0].english).toBe('');
    expect(blocks[1].english).toBe('English');
  });
  it('preserves repeated marked sections in occurrence order', () => {
    expect(importLyrics('※ 甲\n\n※ 乙', '※ A\n\n※ B').map(block => block.english)).toEqual(['A', 'B']);
  });
  it('flags unmarked positional pairs for review', () => {
    expect(importLyrics('中文', 'English')[0].needsPairingReview).toBe(true);
  });
  it('supports English-only documents without an empty Chinese column', () => {
    expect(getLyricsLanguage({ chinese: '', english: 'Only English' })).toBe('english');
    expect(importLyrics('', 'Only English')[0].english).toBe('Only English');
  });
  it('retains bilingual relationships and page breaks while keeping legacy bodies', () => {
    const blocks = importLyrics('1. 歌詞', '1. Lyrics');
    blocks[0].pageBreakBefore = true;
    const doc = updateLyricsBlocks({ chinese: '', fontSize: 20 }, blocks);
    expect(doc.chinese).toBe('[Verse 1]\n歌詞');
    expect(doc.english).toBe('[Verse 1]\nLyrics');
    expect(doc.blocks?.[0].pageBreakBefore).toBe(true);
    expect(doc.fontSize).toBe(20);
  });
});

describe('measured lyrics pagination', () => {
  it('keeps normal sections together, filling the left column before the right', () => {
    const pages = paginateLyrics([{ id: 'a', heights: [40, 40] }, { id: 'b', heights: [40, 40] }], 140, 2);
    expect(pages).toHaveLength(1);
    expect(pages[0].columns.map(column => column.map(fragment => fragment.blockId))).toEqual([['a'], ['b']]);
  });
  it('splits an oversized section without dropping or duplicating lines', () => {
    const pages = paginateLyrics([{ id: 'long', heights: Array(100).fill(30) }], 300, 2);
    const fragments = pages.flatMap(page => page.columns.flat());
    expect(pages.length).toBeGreaterThan(1);
    expect(fragments.flatMap(fragment => Array.from({ length: fragment.end - fragment.start }, (_, i) => fragment.start + i))).toEqual(Array.from({ length: 100 }, (_, i) => i));
  });
  it('makes a manual break start a new page, not just the next column', () => {
    const pages = paginateLyrics([{ id: 'a', heights: [30] }, { id: 'b', heights: [30], pageBreakBefore: true }], 300, 2);
    expect(pages).toHaveLength(2);
    expect(pages[1].columns[0][0].blockId).toBe('b');
    expect(pages[0].columns[1]).toEqual([]);
  });
  it('does not introduce an empty first page for a leading break', () => {
    expect(paginateLyrics([{ id: 'a', heights: [30], pageBreakBefore: true }], 300, 2)).toHaveLength(1);
  });
});

describe('manual lyric editing', () => {
  it('splits at the caret and makes room for Verse 2 without changing existing identities', () => {
    const blocks = importLyrics('[Verse 1]\n第一行，保留。\n第二行\n[Chorus]\n副歌\n[Verse 2]\n後來的主歌', '[Verse 1]\nOne\nTwo');
    const source = { ...blocks[0], singingLineLanguages: ['english', 'chinese'] as LyricsField[], pageBreakBefore: true };
    const result = splitVerse([source,...blocks.slice(1)], source, 'chinese', source.chinese, source.chinese.indexOf('第二'));
    expect(result.blocks.map(b => b.marker)).toEqual(['Verse 1','Verse 2','Chorus','Verse 3']);
    expect(result.blocks[0]).toMatchObject({id:source.id, chinese:'第一行，保留。', english:'One', singingLineLanguages:['english'], pageBreakBefore:true});
    expect(result.blocks[1]).toMatchObject({chinese:'第二行', english:'Two', singingLineLanguages:['chinese'], pageBreakBefore:false});
    expect(result.blocks[3].id).toBe(blocks[2].id);
  });
  it('keeps both halves of a bilingual line and flags a mid-sentence translation split for review', () => {
    const [b] = importLyrics('[Verse 1]\n甲\n乙丙\n丁', '[Verse 1]\nA\nBC\nD');
    const result = splitVerse([b], b, 'english', 'B!C', 2, 1).blocks;
    expect(result.map(s=>[s.chinese,s.english,s.needsPairingReview])).toEqual([['甲\n乙丙','A\nB!',true],['\n丁','C\nD',true]]);
  });
  it('marks lines in a pasted body without deleting text, and replaces a previous heading', () => {
    const text = '第一句\n第二句\n副歌第一句';
    const first = markLyricsLine(text, 2, 'Verse');
    const chorus = markLyricsLine(first.text, first.text.indexOf('副歌') + 1, 'Chorus');
    expect(chorus.text).toBe('[Verse 1]\n第一句\n第二句\n[Chorus]\n副歌第一句');
    expect(markLyricsLine(chorus.text, chorus.caret, 'Bridge').text).toBe(chorus.text.replace('[Chorus]','[Bridge]'));
  });
});
