import { describe, expect, it } from 'vitest';
import type { ChartLyricCuts, Song } from '../types';
import { chartLyricBlocks, chartLyricsForSong, chartPairing, copyLyricCuts, lyricPlan, moveLyricStart, skipLyricBar } from './chartLyrics';

const first = '雨停了 你推開窗 晨光落在 琴上\n我輕輕 撥動琴弦 你跟著我 唱';
const second = '風吹來 你笑著說 街角開了 花朵\n我走過 弧形小橋 你向著我 笑';
function sample(markers = ['V1', '主歌二'], titles = ['Verse']): Song {
  return {
    title: '練習', originalKey: 'C', currentKey: 'C', timeSignature: '4/4', chartLyrics: { enabled: true },
    sections: titles.map((title, i) => ({ id: `s${i}`, title, bars: Array.from({ length: 8 }, (_, j) => ({ id: `b${j}`, chords: ['C'] })) })),
    lyricsDoc: { chinese: '', blocks: markers.map((marker, i) => ({ id: `l${i}`, marker, chinese: i ? second : first, english: '' })) }
  };
}

function editor(song: Song) {
  const blocks = chartLyricBlocks(song);
  const pair = chartPairing(song, 0, blocks);
  const plan = (i = 0) => lyricPlan(chartPairing(song, 0, chartLyricBlocks(song)), chartLyricBlocks(song)[i]);
  const save = (cuts: ChartLyricCuts) => {
    const other = song.chartLyrics?.sections?.[0].cuts?.filter(c => c.blockId !== cuts.blockId) ?? [];
    song.chartLyrics = { enabled: true, sections: [{ sectionId: pair.id, cuts: [...other, cuts] }] };
  };
  return { plan, save, measures: pair.measures };
}

describe('chart lyrics', () => {
  it('normalizes labels and distinguishes duplicates without editing markers or ids', () => {
    const markers = ['V1', 'Verse One', '主歌二', 'C1', '副歌二', 'Bridge One', '橋段二', '窗外'];
    const song = sample(markers);
    expect(chartLyricBlocks(song).map(b => b.label)).toEqual(['Verse 1 (1)', 'Verse 1 (2)', 'Verse 2', 'Chorus 1', 'Chorus 2', 'Bridge 1', 'Bridge 2', '窗外']);
    expect(song.lyricsDoc!.blocks!.map(b => b.marker)).toEqual(markers);
    expect(chartLyricBlocks(song).map(b => b.id)).toEqual(markers.map((_, i) => `l${i}`));
  });
  it.each([['Verse', 'Verse One', 'V2'], ['Verse', '主歌一', '主歌二'], ['Chorus', 'C1', '副歌二'], ['Bridge', '橋段一', 'Bridge Two']])('pairs shared and numbered %s independently', (family, a, b) => {
    const song = sample([a, b], ['Intro', family, 'Interlude']);
    expect(chartLyricsForSong(song).map(s => s?.get(0)?.text)).toEqual([undefined, ['雨停了', '風吹來'], undefined]);
    song.sections = sample([], [`${family} 1`, `${family} 2`]).sections;
    expect(chartLyricsForSong(song).map(s => s?.get(0)?.text)).toEqual([['雨停了'], ['風吹來']]);
  });

  it('keeps each pickup on its own row without changing preceding words or source data', () => {
    const song = sample();
    const source = JSON.stringify([song.sections, song.lyricsDoc]);
    const { plan, save, measures } = editor(song);
    save(moveLyricStart(plan(), measures, 0, 1));
    save(moveLyricStart(plan(), measures, 4, plan().chars.indexOf('輕')));
    expect(plan().cells.map(c => c.text)).toEqual(['停了', '你推開窗', '晨光落在', '琴上', '輕輕', '撥動琴弦', '你跟著我', '唱']);
    expect(plan().cells.filter(c => c.pickup).map(c => c.pickup)).toEqual(['雨', '我']);
    expect(plan(1).manual).toBe(false);
    save(copyLyricCuts(plan(), plan(1), measures));
    expect(plan(1).cells[0].pickup).toBe('風');
    expect(plan().cells[0].pickup).toBe('雨');
    expect(JSON.stringify([song.sections, song.lyricsDoc])).toBe(source);
    song.currentKey = 'E'; song.capo = 2;
    expect(plan().manual).toBe(true);
    song.lyricsDoc!.blocks![0].chinese += '呀';
    expect(plan().outdated).toBe(true);
    expect(plan(1).manual).toBe(true);
    song.sections[0].bars.reverse();
    expect(plan(1).outdated).toBe(true);
  });

  it('supports a two-character chorus pickup, an explicit unpair and ordered repeats', () => {
    const song = sample(['C1', '副歌二'], ['Chorus']);
    song.lyricsDoc!.blocks![0].chinese = '讓我們唱 一首歌 把清晨 叫醒';
    const { plan, save, measures } = editor(song);
    save(moveLyricStart(plan(), measures, 0, 2));
    expect(plan().cells[0]).toMatchObject({ pickup: '讓我', text: '們唱' });
    song.sections.push(song.sections[0]);
    expect(chartLyricsForSong(song).map(s => s?.get(0)?.text)).toEqual([['們唱'], ['風吹來']]);
    song.chartLyrics!.sections![0].blockIds = [];
    expect(chartLyricsForSong(song)).toEqual([null, null]);
  });

  it('keeps consecutive silent bars empty, preserves the whole text and collapses the unused lane', () => {
    const song = sample();
    const { plan, save, measures } = editor(song);
    save(moveLyricStart(plan(1), measures, 4, plan(1).chars.indexOf('走')));
    for (let i = 4; i < 8; i++) save(skipLyricBar(plan(1), measures, i));
    expect(plan(1).cells.slice(4).every(cell => !cell.pickup && !cell.text)).toBe(true);
    expect(plan(1).cells.map(c => c.pickup + c.text).join('').replace(/\s/g, '')).toBe(second.replace(/\s/g, ''));
    expect(chartLyricsForSong(song)[0]?.get(4)?.text).toEqual(['我輕輕']);
  });

  it('uses existing English and legacy lyrics, excluding closed and unmetered bars', () => {
    const song = sample();
    song.lyricsDoc = { chinese: '', english: '[Verse]\nSoft rain now falls' };
    song.sections[0].bars = [...song.sections[0].bars.slice(0, 4), { chords: [], closed: true }, { chords: [], unmeteredChordLines: [['C']] }];
    const { plan } = editor(song);
    expect(plan().cells.map(c => c.text)).toEqual(['Soft', 'rain', 'now', 'falls']);
  });
});