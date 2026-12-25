import { describe, expect, it } from 'vitest';
import type { ChartLyricCuts, Song } from '../types';
import { chordLyricAnchors, lyricChords, setChordLetter } from './chartLyrics';
import { chartLyricBlocks, chartLyricsForSong, chartPairing, copyLyricCuts, lyricPlan, moveLyricStart, restoreEmptyBar, setLyricAdvance, setLyricDelay, skipLyricBar, songLyricLayouts } from './chartLyrics';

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
  it('suggests a proportional split for untouched measures without changing lyrics or cuts', () => {
    const song = sample();
    const bar = song.sections[0].bars[5];
    bar.chords = ['C','','G/B',''];
    song.lyricsDoc!.blocks![0].chinese = '雨停了 你推開窗 晨光落在 琴上\n遠山 小木船 河流 晚風';
    const { plan, save } = editor(song);
    save(plan().cuts);
    const unchanged = structuredClone(song);
    const events = lyricChords(bar,4);
    const project = (text: string, chords = events) => chordLyricAnchors(plan(),5,text,chords,4).map(a => [a.position,a.offset]);
    expect(chartLyricsForSong(song)[0]?.get(5)?.anchors[0].map(a => [a.position,a.offset])).toEqual([['1',0],['3',2]]);
    expect(project('小 木船')).toEqual([['1',0],['3',2]]);
    expect(project('blue skies')).toEqual([['1',0],['3',5]]);
    expect(project('we’re')).toEqual([]);
    expect(project('雨停雲開',lyricChords({chords:['C','','','F']},4))).toEqual([['1',0],['4',3]]);
    expect(project('雨停雲開',lyricChords({chords:['C','G','','F']},4))).toEqual([['1',0],['2',1],['4',3]]);
    expect(project('雨停雲開',lyricChords({chords:['C','G','G','F']},4))).toEqual([['1',0],['2',1],['3',2],['4',3]]);
    expect(song).toEqual(unchanged);
    save(setLyricDelay(plan(),5,4,1));
    expect(project('小木船')).toEqual([['3',1]]);
    save(setLyricDelay(plan(),5,4,3));
    expect(project('小木船')).toEqual([]);
  });

  it('aligns separate attacks of the same chord and keeps their original syllables when the prefix moves', () => {
    const song = sample();
    const bar = song.sections[0].bars[2];
    bar.chords = ['F','F','','G/B'];
    const events = lyricChords(bar, 4);
    expect(events.map(e => e.position)).toEqual(['1','2','4']);
    const { plan, save } = editor(song);
    const cells = () => chartLyricsForSong(structuredClone(song))[0]!;
    save(setChordLetter(plan(), 2, '晨光落在', events, '1', 0));
    save(setChordLetter(plan(), 2, '晨光落在', events, '2', 1));
    save(setChordLetter(plan(), 2, '晨光落在', events, '4', 3));
    expect(cells().get(2)?.anchors[1].map(a => a.index)).toEqual([0,1,3]);
    save(setLyricAdvance(plan(), 2, 1, true));
    expect(cells().get(1)?.tails[0]).toBe('晨');
    expect(cells().get(2)?.anchors[0].map(a => [a.position,a.index])).toEqual([['2',0],['4',2]]);
    save(setChordLetter(plan(), 2, '光落在', events, '2'));
    save(setLyricAdvance(plan(), 2, 0, false));
    expect(cells().get(2)?.anchors[0].map(a => [a.position,a.index])).toEqual([['1',0],['4',3]]);
    bar.chords = ['F','','F','G/B'];
    expect(cells().get(2)?.anchors[0]).toEqual([]);
    expect(cells().get(2)?.text[0]).toBe('晨光落在');
  });

  it.each([0,1,2])('advances one or all letters without overwriting an existing beat %s', existing => {
    const song = sample();
    const { plan, save } = editor(song);
    save(setLyricDelay(plan(), 2, 4, existing));
    save(setLyricDelay(plan(), 3, 4, 1.5));
    const cuts = plan().cuts;
    save(setLyricAdvance(plan(), 3, 1, false));
    const cells = () => chartLyricsForSong(structuredClone(song))[0]!;
    expect(cells().get(2)).toMatchObject({ text: ['晨光落在','街角開了'], tails: ['琴',''], tailDelays: [3,undefined], delays: [existing,0] });
    expect(cells().get(3)).toMatchObject({ text: ['上','花朵'], delays: [1.5,0] });
    save(setLyricAdvance(plan(), 3, 2, true));
    expect(cells().get(2)).toMatchObject({ tails: ['琴上',''], tailDelays: [3.5,undefined] });
    expect(cells().get(3)?.text).toEqual(['','花朵']);
    save(setLyricAdvance(plan(), 3, 0, false));
    expect(plan().cuts).toEqual(cuts);
    expect(cells().get(3)?.text).toEqual(['琴上','花朵']);
  });

  it('pauses a conflicting advance, follows the preceding meter, and restores it after silence', () => {
    const song = sample(['V1']);
    song.sections[0].bars[2].timeSignature = '3/4';
    const { plan, save, measures } = editor(song);
    save(setLyricDelay(plan(), 2, 3, 2));
    save(setLyricAdvance(plan(), 3, 1, false));
    const cells = () => chartLyricsForSong(song)[0]!;
    expect(cells().get(3)?.text).toEqual(['琴上']);
    save(setLyricAdvance(plan(), 3, 1, true));
    expect(cells().get(2)?.tailDelays).toEqual([2.5]);
    save(skipLyricBar(plan(), measures, 2));
    expect(cells().get(2)?.tails).toEqual(['']);
    save(skipLyricBar(plan(), measures, 2));
    expect(cells().get(2)?.tails).toEqual(['琴']);
    save(setLyricAdvance(plan(), 4, 1, true));
    expect(cells().get(4)?.text).toEqual(['我輕輕']);
  });

  it('links a four-letter pickup to just one printed section boundary and detaches on reorder', () => {
    const song = sample(['V1','C1'], ['Verse','Chorus']);
    song.lyricsDoc!.blocks![1].chinese = '長橋北端走 木船 穿過 浪花\n山坡 霧 雲 白';
    song.sections.push(...structuredClone(song.sections));
    const blocks = chartLyricBlocks(song);
    const pairs = () => song.sections.map((_, i) => chartPairing(song, i, blocks));
    const cuts = lyricPlan(pairs()[1], blocks[1]).cuts;
    cuts.starts[0] = 4;
    cuts.delays = [1.5];
    song.chartLyrics!.sections = [{ sectionId: 's1', cuts: [cuts] }];
    const matrices = () => chartLyricsForSong(structuredClone(song));
    expect(matrices()[1]?.get(0)?.pickup).toEqual(['長橋北端']);
    const layouts = songLyricLayouts(song, pairs(), song.sections.map(() => Array(8).fill('4/4')));
    cuts.previousSectionPickups = { 1: layouts[1].visible[0].link! };
    expect(matrices()[0]?.get(7)).toMatchObject({ text: ['唱'], tails: ['長橋北端'], tailDelays: [2] });
    expect(matrices()[1]?.get(0)).toMatchObject({ text: ['走'], pickup: [''], delays: [1.5] });
    expect(matrices()[2]?.get(7)?.tails).toEqual(['']);
    expect(matrices()[3]?.get(0)?.pickup).toEqual(['長橋北端']);
    song.sections[0] = { ...song.sections[0], id: 'another' };
    expect(matrices()[1]?.get(0)?.pickup).toEqual(['長橋北端']);
    expect(matrices()[0]?.get(7)?.tails).toEqual(['']);
  });

  it.each([3, 3.5])('places a legacy chorus prefix at the end of bar 12 without changing the entry at %s', delay => {
    const song = sample(['C1'], ['Chorus']);
    song.sections[0].bars = Array.from({ length: 17 }, (_, i) => ({ id: `b${i}`, chords: ['C'] }));
    const text = '東山天青\n南岸雲白\n木橋風來了\n白帆船靠岸邊\n好';
    song.lyricsDoc!.blocks![0].chinese = text;
    const { plan, save } = editor(song);
    save({ ...setLyricDelay(plan(), 12, 4, delay), starts: [0,1,2,3,5,6,7,8,10,12,13,14,18,19,20,21,23] });
    const stored = structuredClone(song);
    const cells = chartLyricsForSong(song)[0]!;
    expect(cells.get(11)).toMatchObject({ text: ['了'], tails: ['白帆'] });
    expect(cells.get(12)).toMatchObject({ text: ['船'], pickup: [''], delays: [delay] });
    expect([...cells.values()].map(c => c.pickup[0] + c.text[0] + c.tails[0]).join('')).toBe(text.replace(/\s/g, ''));
    expect(song).toEqual(stored);
  });

  it('respects changed line breaks, adjacent rests, crowded bars, section starts and the active meter', () => {
    const song = sample(['V1'], ['Verse']);
    song.sections[0].bars[3].timeSignature = '3/4';
    const { plan, measures, save } = editor(song);
    const start = plan().cuts.starts[4];
    save(moveLyricStart(plan(), measures, 4, start + 2));
    const cells = () => chartLyricsForSong(song)[0]!;
    expect(cells().get(4)?.pickup).toEqual(['我輕']);
    save(setLyricDelay(plan(), 4, 3, 2));
    const late = plan().cuts;
    expect(cells().get(3)?.tails).toEqual(['我輕']);
    save({ ...late, silent: [3] });
    expect(cells().get(4)?.pickup).toEqual(['我輕']);
    save(late);
    save(setLyricDelay(plan(), 3, 3, 2.5));
    expect(cells().get(4)?.pickup).toEqual(['我輕']);
    save({ ...late, rowStarts: [0, start + 1] });
    expect(cells().get(4)?.pickup).toEqual(['輕']);
    save(moveLyricStart(plan(), measures, 4, start, true));
    save(moveLyricStart(plan(), measures, 4, start + 2));
    expect(cells().get(4)?.pickup).toEqual(['我輕']);
    save(moveLyricStart(plan(), measures, 0, 1));
    save(setLyricDelay(plan(), 0, 4, 3));
    expect(cells().get(0)?.pickup).toEqual(['雨']);
  });

  it.each([false, true])('reassigns bar 13 to bar 11 across a 17-bar chorus, pickup=%s', pickup => {
    const song = sample(['C1'], ['Chorus']);
    song.sections[0].bars = Array.from({ length: 17 }, (_, i) => ({ id: `b${i}`, chords: ['C'] }));
    const shift = pickup ? 1 : 0;
    const text = `東山天青\n南岸雲白\n木橋風來了\n${pickup ? '小' : ''}船靠岸邊\n好`;
    song.lyricsDoc!.blocks![0].chinese = text;
    const { plan, save, measures } = editor(song);
    save({ ...plan().cuts, starts: [0,1,2,3,5,6,7,8,10,12,13,14,16+shift,17+shift,20+shift,20+shift,21+shift], rowStarts: [0,5,10,16,21+shift] });
    save(setLyricDelay(plan(), 13, 4, 3));
    const before = plan();
    expect(before.cells.slice(8,16).map(c => c.text.length)).toEqual([2,1,1,1,1,3,0,0]);
    expect(before.cells[12].pickup).toBe(pickup ? '小' : '');
    save(moveLyricStart(before, measures, 10, before.chars.indexOf('船')));
    const saved = editor(JSON.parse(JSON.stringify(song))).plan();
    expect(saved.manual).toBe(true);
    expect(saved.cells.slice(10,14).map(c => c.text)).toEqual(['船', '', '', '靠岸邊']);
    expect(saved.cells[13].delay).toBe(3);
    expect(saved.cells.map(c => c.pickup + c.text).join('').replace(/\s/g, '')).toBe(text.replace(/\s/g, ''));
    save(moveLyricStart(saved, measures, 11, saved.chars.lastIndexOf('岸')));
    expect(plan().cells[11].text).toBe('岸');
    save(before.cuts);
    expect(plan().cells).toEqual(before.cells);
  });

  it('can pick any later visible character, including the last, without changing an unrelated verse', () => {
    const song = sample();
    song.lyricsDoc!.blocks![0].chinese = '雨停了，你推開窗。（晨光）！…琴上。\n我輕輕、撥動琴弦；你跟著我，唱！';
    const { plan, save, measures } = editor(song);
    const before = plan(), other = plan(1);
    for (let bar = 0; bar < measures.length; bar++) {
      before.chars.forEach((char, i) => {
        if (!char.trim()) return;
        save(moveLyricStart(before, measures, bar, i));
        const changed = plan();
        expect(changed.manual).toBe(true);
        expect(changed.cells[bar].text.startsWith(char)).toBe(true);
        expect(changed.cells.map(c => c.pickup + c.text).join('').replace(/\s/g, '')).toBe(before.chars.join('').replace(/\s/g, ''));
      });
    }
    expect(plan(1).cells).toEqual(other.cells);
  });
  it('hides punctuation while retaining original offsets, pickups, rests and beats across reload', () => {
    const song = sample();
    const text = '「雨停了，你推開窗。（晨光）！…琴上。」\n我輕輕、撥動琴弦；你跟著我，唱！';
    song.lyricsDoc!.blocks![0].chinese = text;
    const { plan, save, measures } = editor(song);
    expect(plan().cells.map(c => c.text)).toEqual(['雨停了', '你推開窗', '晨光', '琴上', '我輕輕', '撥動琴弦', '你跟著我', '唱']);
    expect(plan().chars.indexOf('晨')).toBe(text.indexOf('晨'));
    save(moveLyricStart(plan(), measures, 0, text.indexOf('停')));
    save(setLyricDelay(plan(), 0, 4, 3));
    save(skipLyricBar(plan(), measures, 0));
    const reopened = editor(JSON.parse(JSON.stringify(song)));
    reopened.save(skipLyricBar(reopened.plan(), measures, 0));
    expect(reopened.plan().cells[0]).toMatchObject({ text: '停了', pickup: '雨', delay: 3 });
    expect(reopened.plan().manual).toBe(true);
    expect(song.lyricsDoc!.blocks![0].chinese).toBe(text);
  });

  it('keeps English contractions, spaces and line breaks', () => {
    const song = sample();
    song.lyricsDoc!.blocks![0].chinese = `“I'm here,” you’re near!\n(Blue sky)… soft light.`;
    expect(editor(song).plan().chars.join('')).toBe(`I'm here you’re near\nBlue sky soft light`);
  });
  it('restores individual silent bars after saving without undoing later timing or verse edits', () => {
    const song = sample();
    const { plan, save, measures } = editor(song);
    save(moveLyricStart(plan(), measures, 4, plan().chars.indexOf('輕')));
    save(setLyricDelay(plan(), 4, 4, 3));
    const original = plan().cells[4];
    for (const i of [4, 5, 6]) save(skipLyricBar(plan(), measures, i));
    save(setLyricDelay(plan(), 3, 4, 3));
    save(setLyricDelay(plan(1), 4, 4, 2.5));
    const reopened = editor(JSON.parse(JSON.stringify(song)));
    for (const i of [5, 4, 6]) {
      reopened.save(skipLyricBar(reopened.plan(), measures, i));
      const cells = reopened.plan().cells;
      expect(cells[i].silent).toBe(false);
      expect(cells.map(c => c.pickup + c.text).join('').replace(/\s/g, '')).toBe(first.replace(/\s/g, ''));
    }
    expect(reopened.plan().cells[4]).toEqual(original);
    expect(reopened.plan().cells[3].delay).toBe(3);
    expect(reopened.plan(1).cells[4].delay).toBe(2.5);
  });

  it('recovers a legacy empty range locally without resetting a manual pickup', () => {
    const song = sample();
    const { plan, save, measures } = editor(song);
    save(moveLyricStart(plan(), measures, 0, 1));
    save(moveLyricStart(plan(), measures, 2, plan().cuts.starts[1]));
    expect(plan().cells[1].text).toBe('');
    const blocks = chartLyricBlocks(song);
    save(restoreEmptyBar(plan(), chartPairing(song, 0, blocks), blocks[0], 1)!);
    expect(plan().cells[1].text).toBe('你推開窗');
    expect(plan().cells[0].pickup).toBe('雨');
  });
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