import type { Key, SongReference, TonalMode } from '../types';
import { sameVideoSegment } from '../utils/referenceUtils';

export interface RecordingKey { key: Key; mode: TonalMode }
export type KeySuggestion = (RecordingKey & { source: 'title' | 'other' | 'audio' }) | 'conflict' | null;
const pitches: Key[] = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const equivalents: Record<string, Key> = { 'C#': 'Db', 'D#': 'Eb', Gb: 'F#', 'G#': 'Ab', 'A#': 'Bb' };
const pitch = (note: string) => equivalents[note] ?? note;

/** Only explicit labels or written-out modes. Bare chords and song names aren't keys. */
export function statedKey(title: string): RecordingKey | null {
  const text = title.normalize('NFKC').replaceAll('♯', '#').replaceAll('♭', 'b')
    .replace(/([降升])\s*([A-G])/g, (_, sign, note) => note + (sign === '降' ? 'b' : '#'));
  if (/轉調|转调|→|⇒|->|\bmodulation\b/i.test(text)) return null;
  const matches = [...text.matchAll(/(?<![a-z0-9])(?:(key(?:\s+of)?|調性|原調)\s*[:=]?\s*)?([a-g])([b#]?)(?:\s*(major|minor|大調|小調|調|key)|([m]))?(?![a-z0-9#])/gi)];
  const explicit = matches.filter(m => m[1] || m[4]);
  if (explicit.length !== 1 || matches.length !== 1) return null;
  const [full, label, letter, accidental, mode, suffix] = explicit[0];
  if (suffix && (suffix !== 'm' || !label)) return null;
  const tail = text.slice(explicit[0].index! + full.length);
  if (/^\s*(?:chords?|progression|triad|scale|和弦|音階|keyboard|maj|min|調式)/i.test(tail)) return null;
  const note = letter.toUpperCase() + accidental;
  const key = ['C#', 'Gb', 'G#'].includes(note) ? note : pitch(note);
  if (!pitches.includes(pitch(key) as Key)) return null;
  return { key: key as Key, mode: suffix || /^(minor|小調)$/i.test(mode) ? 'minor' : 'major' };
}

export function videoKey(current: SongReference, other: SongReference | undefined, title: string | undefined, mode: TonalMode): KeySuggestion {
  if (title === undefined || current.key) return null;
  const stated = statedKey(title);
  if (other?.key && !other.keyUnconfirmed && sameVideoSegment(current.url, other.url)) {
    if (stated && (pitch(stated.key) !== pitch(other.key) || stated.mode !== mode)) return 'conflict';
    return { source: 'other', key: other.key, mode };
  }
  return stated && { ...stated, source: 'title' };
}

// A Hann window and a bank of narrow Goertzel filters cover C2–C6. Sampling
// at most 120 windows keeps the work bounded even on long mobile recordings.
const windowSize = 1104;
const sampleRate = 3675;
const taper = Float32Array.from({ length: windowSize }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (windowSize - 1)));
const filters = Float64Array.from({ length: 49 }, (_, i) => 2 * Math.cos(2 * Math.PI * 440 * 2 ** ((i - 33) / 12) / sampleRate));

function spectrum(frame: Float32Array) {
  return filters.map(coefficient => {
    let a = 0, b = 0;
    for (let i = 0; i < frame.length; i++) {
      const next = frame[i] + coefficient * a - b;
      b = a;
      a = next;
    }
    return a * a + b * b - coefficient * a * b;
  });
}

/** The same 11,025 Hz mono buffer as the beat detector. Score all 24 tonal
 * centers using scale membership, sustained chord tones and bass evidence. */
export function estimateRecordingKey(mono: Float32Array): RecordingKey | null {
  const count = Math.min(120, Math.floor(mono.length / (windowSize * 3)));
  if (count < 12) return null;
  const frame = new Float32Array(windowSize);
  const chroma = new Float64Array(12), bass = new Float64Array(12);
  const triads = new Float64Array(24);
  let tonal = 0;
  for (let n = 0; n < count; n++) {
    const start = Math.floor(n * (mono.length - windowSize * 3) / (count - 1));
    let energy = 0;
    for (let i = 0; i < windowSize; i++) {
      const j = start + 3 * i;
      frame[i] = (mono[j] + mono[j + 1] + mono[j + 2]) * taper[i] / 3;
      energy += frame[i] ** 2;
    }
    if (energy < 0.001) continue;
    const power = spectrum(frame), peak = Math.max(...power);
    if (peak < energy * windowSize * 0.018) continue;
    const notes = new Float64Array(12);
    let low = -1;
    for (let i = 0; i < power.length; i++) {
      if (power[i] < peak * 0.05 || power[i] <= power[i - 1] || power[i] <= power[i + 1]) continue;
      if (low === -1) low = i % 12;
      notes[i % 12] = Math.max(notes[i % 12], Math.sqrt(power[i] / peak));
    }
    if (low === -1) continue;
    tonal++;
    bass[low]++;
    for (let root = 0; root < 12; root++) {
      chroma[root] += notes[root];
      const fifth = Math.min(notes[root], notes[(root + 7) % 12]);
      triads[root] += Math.min(fifth, notes[(root + 4) % 12]);
      triads[root + 12] += Math.min(fifth, notes[(root + 3) % 12]);
    }
  }
  if (tonal < count * 0.35 || chroma.filter(v => v > tonal * 0.07).length < 4) return null;
  const total = chroma.reduce((a, b) => a + b, 0);
  const scores = Array.from(triads, (strength, index) => {
    const root = index % 12, minor = index >= 12;
    const scale = minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
    const at = (step: number) => chroma[(root + step) % 12] / total;
    const coverage = scale.reduce((sum, step) => sum + at(step), 0);
    const score = coverage + 0.65 * at(0) + 0.3 * at(scale[2]) + 0.4 * at(7)
      + 0.22 * bass[root] / tonal + 0.35 * strength / tonal;
    return { root, minor, score, coverage, tonic: at(0), third: at(scale[2]), fifth: at(7) };
  }).sort((a, b) => b.score - a.score);
  const best = scores[0];
  if (best.coverage < 0.85 || best.score - scores[1].score < 0.085 || best.tonic < 0.15
    || best.third < 0.055 || best.fifth < 0.065) return null;
  return { key: pitches[best.root], mode: best.minor ? 'minor' : 'major' };
}