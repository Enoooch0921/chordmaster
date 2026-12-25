import { Key, SongReference, SongReferences } from '../types';
import { normalizeTempoBpm } from './tempoUtils';

const YOUTUBE_ID_PATTERN = /^[a-zA-Z0-9_-]{11}$/;

/** Accept whole seconds, m:ss, h:mm:ss and YouTube's 1h2m3s format. */
export function parseReferenceTime(input: string): number | null {
  const text = input.trim();
  if (!text) return null;
  const units = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i.exec(text);
  const seconds = units ? Number(units[1] ?? 0) * 3600 + Number(units[2] ?? 0) * 60 + Number(units[3] ?? 0)
    : /^\d+(?::[0-5]\d){0,2}$/.test(text) ? text.split(':').reduce((total, part) => total * 60 + Number(part), 0) : NaN;
  return Number.isSafeInteger(seconds) && seconds <= 2147483647 ? seconds : null;
}

const startKeys = ['t', 'start', 'time_continue'];

export function parseYouTubeReference(url: string | undefined) {
  const trimmed = url?.trim();
  if (!trimmed) return null;

  if (YOUTUBE_ID_PATTERN.test(trimmed)) {
    return { videoId: trimmed, start: 0 };
  }

  try {
    const parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (parsed.username || parsed.password || parsed.port || /[\\\s]/.test(trimmed)) return null;
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    const [route, id, extra] = parsed.pathname.split('/').filter(Boolean);
    let videoId: string | null = null;
    if (host === 'youtu.be' && !id) videoId = route;
    else if (['youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(host)) {
      if ((!route || route === 'watch') && !id) videoId = parsed.searchParams.get('v');
      else if (['shorts', 'embed', 'live', 'v'].includes(route) && !extra) videoId = id;
    } else if (host === 'youtube-nocookie.com' && route === 'embed' && !extra) videoId = id;
    if (!videoId || !YOUTUBE_ID_PATTERN.test(videoId)) return null;
    const fragment = new URLSearchParams(parsed.hash.slice(1));
    for (const params of [parsed.searchParams, fragment]) {
      for (const key of startKeys) {
        const value = params.get(key);
        if (value !== null) return { videoId, start: parseReferenceTime(value) };
      }
    }
    return { videoId, start: 0 };
  } catch {
    return null;
  }

  return null;
}

export function parseYouTubeVideoId(url: string | undefined) {
  return parseYouTubeReference(url)?.videoId ?? null;
}

/** Keep the strict URL parser for stored data. A mobile share may also contain
 * a caption and punctuation. Never extract a nested URL from a redirect. */
export function youtubeShareInput(text: string): string {
  const plain = text.trim();
  const links = [...plain.matchAll(/(?:^|[\s「『【（(<“"：])((?:https?:\/\/|(?:www\.|m\.|music\.)?youtube\.com\/|youtu\.be\/)[^\s<>「」『』【】（）“”"，。！？]+)/gi)];
  if (links.length !== 1) return plain;
  const url = links[0][1].replace(/[.,!?;:)\]]+$/, '');
  return parseYouTubeReference(url) ? url : plain;
}

export function sameVideoSegment(a?: string, b?: string): boolean {
  const first = parseYouTubeReference(a), second = parseYouTubeReference(b);
  return Boolean(first && second && first.start !== null && first.videoId === second.videoId && first.start === second.start);
}

export function getYouTubeWatchUrl(videoId: string, start = 0) {
  return `https://www.youtube.com/watch?v=${videoId}${start ? `&t=${start}s` : ''}`;
}

export function withReferenceStart(url: string, seconds: number) {
  const link = parseYouTubeReference(url);
  if (!link || parseReferenceTime(String(seconds)) === null || seconds === link.start) return url;
  const trimmed = url.trim();
  if (YOUTUBE_ID_PATTERN.test(trimmed)) return getYouTubeWatchUrl(trimmed, seconds);
  const parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  const fragment = new URLSearchParams(parsed.hash.slice(1));
  if (startKeys.some(key => fragment.has(key))) {
    startKeys.forEach(key => fragment.delete(key));
    parsed.hash = fragment.toString();
  }
  startKeys.forEach(key => parsed.searchParams.delete(key));
  if (seconds) parsed.searchParams.set(parsed.pathname.startsWith('/embed/') ? 'start' : 't', String(seconds));
  return parsed.href;
}

export function getYouTubeEmbedUrl(videoId: string, start = 0, autoplay = false): string {
  const params = new URLSearchParams({
    enablejsapi: '1',
    playsinline: '1',
    rel: '0',
    modestbranding: '1'
  });

  if (start > 0) params.set('start', String(start));
  if (autoplay) params.set('autoplay', '1');
  return `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
}

export function normalizeReferenceBpm(bpm: unknown): number | undefined {
  return normalizeTempoBpm(bpm);
}

export function normalizeSongReference(reference: unknown, validKeys: Set<string>): SongReference | undefined {
  if (!reference || typeof reference !== 'object') return undefined;

  const raw = reference as Partial<SongReference> & Record<string, unknown>;
  const normalized: SongReference = {};

  if (typeof raw.url === 'string') {
    normalized.url = raw.url;
  }

  if (typeof raw.key === 'string' && validKeys.has(raw.key)) {
    normalized.key = raw.key as Key;
    if (raw.keyUnconfirmed === true) normalized.keyUnconfirmed = true;
  }

  normalized.bpm = normalizeReferenceBpm(raw.bpm);
  if (normalized.bpm && raw.bpmUnconfirmed === true) normalized.bpmUnconfirmed = true;

  return normalized.url || normalized.key || typeof normalized.bpm === 'number'
    ? normalized
    : undefined;
}

export function normalizeSongReferences(value: unknown, validKeys: Set<string>): SongReferences | undefined {
  if (!value || typeof value !== 'object') return undefined;

  const raw = value as Partial<SongReferences> & Record<string, unknown>;
  const band = normalizeSongReference(raw.band, validKeys);
  const vocal = normalizeSongReference(raw.vocal, validKeys);

  return band || vocal ? { band, vocal } : undefined;
}

export function hasPlayableReference(reference: SongReference | undefined): boolean {
  return Boolean(parseYouTubeVideoId(reference?.url));
}
