import { expect, it } from 'vitest';
import { estimateRecordingKey, statedKey, videoKey } from './referenceKey';

it.each([
  ['Demo | Key of G', 'G', 'major'], ['D大調', 'D', 'major'], ['F# minor', 'F#', 'minor'],
  ['調性：B♭', 'Bb', 'major'], ['Key: Am', 'A', 'minor'], ['練習 C♯小調 83 BPM', 'C#', 'minor'],
  ['練習曲 C調', 'C', 'major'], ['降B調', 'Bb', 'major'], ['原調 G', 'G', 'major'], ['G Key', 'G', 'major']
])('reads a clear key label in %s', (title, key, mode) => {
  expect(statedKey(title)).toEqual({ key, mode });
});
it.each(['Demo 2026 4K', 'Guitar G', 'C G Am F', 'D major chord', 'Key of G / A', 'F# minor → G major',
  '演練 D 和弦', 'BPM 123', 'Key of Good', 'Dmajor7', 'Gmaj7', 'Backing Track in Am', 'Key of C → D', 'C調轉D調'])('ignores %s', title => {
  expect(statedKey(title)).toBeNull();
});

it('matches only a confirmed segment, checks conflicting modes and respects a filled key', () => {
  const reference = { url: 'https://youtu.be/00000000001?t=75' };
  const other = { url: 'https://youtube.com/watch?v=00000000001&start=75', key: 'Gb' as const };
  expect(videoKey(reference, other, 'F# major', 'major')).toEqual({ source: 'other', key: 'Gb', mode: 'major' });
  expect(videoKey(reference, other, 'F# minor', 'major')).toBe('conflict');
  expect(videoKey(reference, other, 'Key of G', 'major')).toBe('conflict');
  expect(videoKey(reference, { ...other, keyUnconfirmed: true }, '', 'major')).toBeNull();
  expect(videoKey({ ...reference, key: 'B' }, other, 'Key of G', 'major')).toBeNull();
  expect(videoKey({ url: '00000000001' }, other, '', 'major')).toBeNull();
});

// Synthetic calibration blocks, with the root reinforced in the bass. No media files.
function tones(root: number, blocks: number[][]) {
  const samples = new Float32Array(11025 * 10);
  for (let i = 0; i < samples.length; i++) {
    const notes = blocks[Math.floor(i * blocks.length / samples.length)];
    for (const step of notes) {
      const frequency = 440 * 2 ** ((root + step - 21) / 12);
      samples[i] += 0.1 * Math.sin(2 * Math.PI * frequency * i / 11025);
    }
  }
  return samples;
}
const names = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
it.each(names)('detects stable major and minor distributions on %s', key => {
  for (const mode of ['major', 'minor']) {
    const third = mode === 'minor' ? 3 : 4;
    const tonic = [0, 12, third + 12, 19];
    const samples = tones(names.indexOf(key), [tonic, [5, 17, 17 + third, 24], [7, 19, 19 + third, 26], tonic]);
    expect(estimateRecordingKey(samples)).toEqual({ key, mode });
  }
});

it('declines silence, percussion, white noise, monotones, fifths, a lone chord and relative-key ambiguity', () => {
  let seed = 51;
  const noise = Float32Array.from({ length: 11025 * 10 }, () => ((seed = seed * 16807 % 2147483647) / 2147483647) - 0.5);
  const clicks = Float32Array.from(noise, (v, i) => i % 5250 < 700 ? v : 0);
  for (const samples of [noise, clicks, new Float32Array(noise.length), tones(0, [[0]]), tones(0, [[0, 7]]),
    tones(0, [[0, 4, 7]]), tones(0, [[0, 4, 7], [9, 12, 16]])]) expect(estimateRecordingKey(samples)).toBeNull();
});