import { expect, it } from 'vitest';
import { estimateRecordingTempo, statedTempo, videoTempo } from './referenceTempo';
import { normalizeSongReference } from '../utils/referenceUtils';

const segment = { url: 'https://youtu.be/00000000001?si=share&t=1m15s' };
const match = { url: 'https://youtube.com/watch?v=00000000001&start=75', bpm: 88 };
it('compares equivalent links and prefers the confirmed version when the title agrees or is unavailable', () => {
  for (const title of ['', '4K Demo 2026', 'Demo 88 BPM']) {
    expect(videoTempo(segment, match, title)).toEqual({ source: 'other', bpm: 88 });
  }
  expect(videoTempo(segment, match, undefined)).toBe('checking');
  expect(videoTempo(segment, match, 'Demo 92 BPM')).toBe('conflict');
  expect(videoTempo({ ...segment, bpm: 89 }, match, '')).toBe('conflict');
});

it('excludes different segments, missing or invalid speeds, and unconfirmed values after a reload', () => {
  const stale = normalizeSongReference({ ...match, bpmUnconfirmed: true }, new Set());
  expect(stale?.bpmUnconfirmed).toBe(true);
  for (const other of [undefined, stale, segment, { ...match, bpm: 420 }, { ...match, url: '00000000001' },
    { ...match, url: 'youtu.be/00000000002?t=75' }, { ...match, url: 'youtu.be/00000000001?t=invalid' }]) {
    expect(videoTempo(segment, other, '2026')).toBe('missing');
    expect(videoTempo(segment, other, '92 BPM')).toEqual({ source: 'title', bpm: 92 });
  }
});

it.each([['Demo 83 BPM', 83], ['2026 4K | BPM: 102.5', 102.5], ['演練（８３ＢＰＭ）', 83], ['BPM=120', 120]])(
  'accepts an explicit tempo in %s', (title, bpm) => expect(statedTempo(title)).toBe(bpm));
it.each(['2026 Demo 4K', '2026 BPM', '50-80 BPM', 'BPM 90–120', '80 BPM / 100 BPM', 'BPM 83 or 92 BPM',
  '120-130bpm', 'BPM: 401', '18 BPM', '83 bpm123', '100/120 bpm', 'v2 2026 123', 'BPM 90~110', '80 to 120 BPM', '83 or 84 BPM'])(
  'does not guess a tempo from %s', title => expect(statedTempo(title)).toBeNull());

const pulse = (first: number, second = first) => Float32Array.from({ length: 11025 * 16 }, (_, i) => {
  const beat = i / 11025 * (i < 11025 * 8 ? first : second) / 60;
  return beat % 1 < 0.03 ? 0.25 * Math.sin(i / 5) : 0;
});
it.each([60, 83, 96, 120, 137, 169])('recognizes regular synthetic pulses at %i BPM', bpm => {
  expect(Math.abs(estimateRecordingTempo(pulse(bpm))! - bpm)).toBeLessThan(0.5);
});
it.each([50, 72, 83, 136, 144, 162, 176])('keeps the fundamental of accented, jittered %i BPM pulses', bpm => {
  const samples = new Float32Array(11025 * 18);
  for (let beat = 0; beat < 18 * bpm / 60; beat++) {
    const start = Math.round(11025 * (0.2 + beat * 60 / bpm + 0.005 * Math.sin(beat * 23)));
    for (let i = 0; i < 11025 * 0.08 && start + i < samples.length; i++) {
      const t = i / 11025;
      samples[start + i] = (beat % 4 ? 0.42 : 0.61) * Math.exp(-52 * t) * Math.sin(2 * Math.PI * 364 * t);
    }
  }
  expect(Math.abs(estimateRecordingTempo(samples)! - bpm)).toBeLessThan(0.5);
});
it('rejects short clips, silence, noise, and large tempo changes', () => {
  let seed = 51;
  const noise = Float32Array.from({ length: 11025 * 16 }, () => ((seed = seed * 16807 % 2147483647) / 2147483647) - 0.5);
  for (const clip of [new Float32Array(11025 * 10), pulse(90).slice(0, 11025 * 3), noise, pulse(110, 160), pulse(90, 180)]) {
    expect(estimateRecordingTempo(clip)).toBeNull();
  }
});