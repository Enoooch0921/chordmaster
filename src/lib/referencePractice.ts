/** Practice rules and per-device storage for the YouTube reference player. */
export const MIN_RATE = 0.25;
export const MAX_RATE = 2;
export const RATE_STEP = 0.05;
export const MIN_LOOP_SECONDS = 1;
const STORAGE_KEY = 'chordmaster.reference-practice.v1';
const MAX_STORED_VIDEOS = 100;

export interface PracticeMarker {
  id: string;
  label: string;
  time: number;
  /** Position in the performed section order, when the chart supplies one. */
  visit?: number;
  /** Worked out from the chart; never saved. */
  estimated?: boolean;
}
export interface PracticeData {
  a: number | null;
  b: number | null;
  /** Only what was marked by ear. Estimates are recalculated from these. */
  markers: PracticeMarker[];
  /** Sections the person removed, so estimating does not bring them back. */
  skipped: number[];
  estimate: boolean;
}
export const emptyPractice = (): PracticeData => ({ a: null, b: null, markers: [], skipped: [], estimate: true });

/** YouTube silently floors other rates to 5% steps, so only ever ask for a rate it will really play. */
export const snapRate = (rate: number) =>
  Math.round(Math.max(MIN_RATE, Math.min(MAX_RATE, rate)) * 20) / 20;
export const stepRate = (rate: number, steps: number) => snapRate(snapRate(rate) + steps * RATE_STEP);
export const practiceBpm = (bpm: number, rate: number) => Math.round(bpm * rate * 10) / 10;

export function formatTime(seconds: number, tenths = false) {
  const units = Math.max(0, Math.floor(seconds * (tenths ? 10 : 1) + 1e-6));
  const whole = tenths ? Math.floor(units / 10) : units;
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor(whole / 60) % 60;
  const clock = `${hours ? `${hours}:${String(minutes).padStart(2, '0')}` : minutes}:${String(whole % 60).padStart(2, '0')}`;
  return tenths ? `${clock}.${units % 10}` : clock;
}

export const hasLoop = (data: PracticeData): data is PracticeData & { a: number; b: number } =>
  data.a !== null && data.b !== null && data.b - data.a >= MIN_LOOP_SECONDS;

/** Moving A past B starts a new range instead of leaving an inverted one. */
export const setLoopStart = (data: PracticeData, time: number): PracticeData => {
  const a = Math.max(0, time);
  return { ...data, a, b: data.b !== null && data.b - a >= MIN_LOOP_SECONDS ? data.b : null };
};
export const setLoopEnd = (data: PracticeData, time: number): PracticeData => {
  const a = data.a ?? 0;
  return time - a >= MIN_LOOP_SECONDS ? { ...data, a, b: time } : data;
};

/** A section runs until the next marker, or until the end of the recording. */
export function markerRange(markers: PracticeMarker[], id: string, duration: number) {
  const index = markers.findIndex(marker => marker.id === id);
  if (index < 0) return null;
  const a = markers[index].time;
  const b = markers.slice(index + 1).find(marker => marker.time - a >= MIN_LOOP_SECONDS)?.time ?? duration;
  return b - a >= MIN_LOOP_SECONDS ? { a, b } : null;
}
export const addMarker = (data: PracticeData, marker: PracticeMarker): PracticeData =>
  ({ ...data, markers: [...data.markers, marker].sort((x, y) => x.time - y.time) });

const isTime = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const isVisit = (value: unknown): value is number => Number.isInteger(value) && Number(value) >= 0;
type Stored = Record<string, PracticeData & { savedAt: number }>;
function readAll(): Stored {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value as Stored : {};
  } catch { return {}; }
}
export function loadPractice(videoId: string): PracticeData {
  const raw = readAll()[videoId];
  if (!raw || typeof raw !== 'object') return emptyPractice();
  const markers = (Array.isArray(raw.markers) ? raw.markers : [])
    .filter(item => item && typeof item.id === 'string' && typeof item.label === 'string' && isTime(item.time))
    .map(({ id, label, time, visit }) => ({ id, label, time, ...(isVisit(visit) ? { visit } : {}) })).sort((x, y) => x.time - y.time);
  const a = isTime(raw.a) ? raw.a : null;
  const b = isTime(raw.b) && a !== null && raw.b - a >= MIN_LOOP_SECONDS ? raw.b : null;
  const skipped = Array.isArray(raw.skipped) ? raw.skipped.filter(isVisit) : [];
  return { a, b, markers, skipped, estimate: raw.estimate !== false };
}
export function savePractice(videoId: string, data: PracticeData) {
  try {
    const all = readAll();
    delete all[videoId];
    if (data.a !== null || data.markers.length || !data.estimate) all[videoId] = { ...data, savedAt: Date.now() };
    const recent = Object.entries(all).sort((x, y) => (y[1]?.savedAt ?? 0) - (x[1]?.savedAt ?? 0)).slice(0, MAX_STORED_VIDEOS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(recent)));
  } catch { /* Practice still works for this visit when storage is unavailable. */ }
}
