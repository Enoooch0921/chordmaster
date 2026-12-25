import type { SongReference } from '../types';
import { estimateRecordingKey, type RecordingKey } from './referenceKey';
import { sameVideoSegment } from '../utils/referenceUtils';
import { MAX_TEMPO_BPM, MIN_TEMPO_BPM } from '../utils/tempoUtils';

export function statedTempo(title: string): number | null {
  const text = title.normalize('NFKC');
  if (text.match(/bpm/gi)?.length !== 1) return null;
  const number = '(\\d{2,3}(?:\\.\\d{1,2})?)';
  const match = new RegExp(`(?<![\\w.,+-])${number}\\s*BPM(?![a-z0-9])`, 'i').exec(text)
    ?? new RegExp(`(?<![a-z0-9])BPM\\s*[:=]?\\s*${number}(?![\\w.]|,\\d)`, 'i').exec(text);
  if (!match) return null;
  // A range or alternative is not an unambiguous tempo.
  const before = text.slice(0, match.index), after = text.slice(match.index + match[0].length);
  if (/\d\s*(?:[-–—~～/至或,]|to|or)\s*$/i.test(before) || /^\s*(?:[-–—~～/至或,]|to|or)\s*\d/i.test(after)) return null;
  if (/\d\s*bpm\s*\d/i.test(text)) return null;
  const bpm = Number(match[1]);
  return bpm >= MIN_TEMPO_BPM && bpm <= MAX_TEMPO_BPM ? bpm : null;
}

export type VideoTempo = { source: 'other' | 'title'; bpm: number } | 'conflict' | 'missing' | 'checking';

/** Compare only committed version fields in this song. A song's default tempo
 * says nothing about the recording, even if the keys or titles match. */
export function videoTempo(current: SongReference, other: SongReference | undefined, title?: string): VideoTempo {
  if (title === undefined) return 'checking';
  const stated = statedTempo(title);
  const bpm = other?.bpm;
  if (bpm !== undefined && bpm >= MIN_TEMPO_BPM && bpm <= MAX_TEMPO_BPM
    && !other.bpmUnconfirmed && sameVideoSegment(current.url, other.url)) {
    if ((stated !== null && stated !== bpm) || (!current.bpmUnconfirmed && current.bpm && current.bpm !== bpm)) return 'conflict';
    return { source: 'other', bpm };
  }
  return stated === null ? 'missing' : { source: 'title', bpm: stated };
}

const rate = 11025;
const frameSize = 55;
const fps = rate / frameSize;
export const MAX_RECORDING_MB = 32;

const minLag = Math.floor(60 * fps / 210);
const maxLag = Math.ceil(60 * fps / 50);

function fundamental(scores: number[]) {
  let strongest = minLag;
  for (let i = minLag + 1; i <= maxLag; i++) if (scores[i] > scores[strongest]) strongest = i;
  // Accents and small timing changes can make every second or third beat
  // line up better. Prefer a strong peak at a divisor of that period.
  for (let lag = minLag; lag < strongest; lag++) {
    const beats = Math.round(strongest / lag);
    if (beats < 2 || Math.abs(lag - strongest / beats) > 1.5) continue;
    if (scores[lag] >= scores[strongest] * 0.82 && scores[lag] >= (scores[lag - 1] ?? 0)
      && scores[lag] >= scores[lag + 1]) return lag;
  }
  return strongest;
}

/** Estimate a pulse from changes in energy. The two halves must agree on a
 * recurring interval, so silence, isolated hits and changing tempos can abstain. */
export function estimateRecordingTempo(mono: Float32Array): number | null {
  if (mono.length < rate * 6) return null;
  const onset = new Float32Array(Math.floor(mono.length / frameSize));
  let previous = 0, baseline = 0, max = 0;
  for (let i = 0; i < onset.length; i++) {
    let energy = 0;
    for (let j = i * frameSize; j < (i + 1) * frameSize; j++) energy += mono[j] ** 2;
    const level = Math.sqrt(energy / frameSize);
    const rise = Math.max(0, level - previous);
    baseline = baseline * 0.97 + rise * 0.03;
    onset[i] = Math.max(0, rise - baseline * 1.5);
    previous = level;
    max = Math.max(max, onset[i]);
  }
  if (max < 0.001) return null;
  // Smooth adjacent 5 ms frames to tolerate small timing variations.
  const envelope = new Float32Array(onset.length);
  for (let i = 0; i < onset.length; i++) {
    if (onset[i] < max * 0.025) continue;
    for (let j = Math.max(0, i - 4); j <= Math.min(i + 4, onset.length - 1); j++) {
      envelope[j] += (5 - Math.abs(j - i)) * Math.sqrt(onset[i]);
    }
  }
  const half = Math.floor(envelope.length / 2);
  // Remove the noise floor before correlation. A positive-only signal such as
  // white noise otherwise appears correlated at every possible tempo.
  for (const section of [envelope.subarray(0, half), envelope.subarray(half)]) {
    const mean = section.reduce((sum, sample) => sum + sample, 0) / section.length;
    for (let i = 0; i < section.length; i++) section[i] -= mean;
  }
  function correlation(start: number, end: number, lag: number) {
    let cross = 0, left = 0, right = 0;
    for (let i = start; i < end - lag; i++) {
      const a = envelope[i], b = envelope[i + lag];
      cross += a * b;
      left += a * a;
      right += b * b;
    }
    return cross / Math.sqrt(left * right || 1);
  }
  const scores: number[] = [], first: number[] = [], second: number[] = [];
  for (let lag = minLag; lag <= maxLag; lag++) {
    const a = correlation(0, half, lag), b = correlation(half, envelope.length, lag);
    first[lag] = a;
    second[lag] = b;
    scores[lag] = Math.min(a, b) * 0.6 + (a + b) * 0.2;
  }
  const best = fundamental(scores), peak = scores[best];
  if (peak < 0.38 || envelope.length < best * 6 || Math.abs(fundamental(first) - fundamental(second)) > best * 0.055) return null;
  const left = scores[best - 1] ?? peak, right = scores[best + 1] ?? peak;
  const offset = (right - left) / (2 * (2 * peak - left - right) || 1);
  const tempo = 60 * fps / (best + offset);
  return Math.abs(tempo - Math.round(tempo)) < 0.18 ? Math.round(tempo) : Math.round(tempo * 10) / 10;
}

/** No playback graph, object URL, network request or persistent file handle. */
export interface RecordingAnalysis { bpm: number | null; key: RecordingKey | null }
export async function analyzeRecording(file: File, signal: AbortSignal): Promise<RecordingAnalysis | null> {
  if (!file.size || file.size > MAX_RECORDING_MB * 1024 ** 2) throw new Error('size');
  const bytes = await file.arrayBuffer();
  if (signal.aborted) return null;
  const decoder = new OfflineAudioContext(1, 1, rate);
  const audio = await decoder.decodeAudioData(bytes);
  if (signal.aborted) return null;
  const length = Math.min(audio.length, 60 * rate);
  const mono = new Float32Array(length);
  const start = Math.min(8 * rate, Math.floor((audio.length - length) / 2));
  for (let channel = 0; channel < audio.numberOfChannels; channel++) {
    const samples = audio.getChannelData(channel);
    for (let i = 0; i < length; i++) mono[i] += samples[start + i] / audio.numberOfChannels;
  }
  return { bpm: estimateRecordingTempo(mono), key: estimateRecordingKey(mono) };
}