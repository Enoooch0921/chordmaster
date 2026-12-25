import { useCallback, useEffect, useRef, useState } from 'react';
import { snapRate } from '../lib/referencePractice';

const ORIGIN = 'https://www.youtube.com';
const PLAYING = 1;
const BUFFERING = 3;
const ENDED = 0;

interface PlayerInfo {
  currentTime?: unknown;
  duration?: unknown;
  playerState?: unknown;
  playbackRate?: unknown;
  volume?: unknown;
  muted?: unknown;
}

/**
 * Two-way bridge to one YouTube embed. The embed reports nothing until it gets a
 * `listening` message, so repeat that until it answers. Mount once per video.
 */
export function useYouTubePlayer(onEnded: () => void) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [connected, setConnected] = useState(false);
  const [state, setState] = useState(-1);
  const [duration, setDuration] = useState(0);
  const [rate, setRateState] = useState(1);
  const [volume, setVolumeState] = useState(100);
  const [muted, setMuted] = useState(false);
  const [errorCode, setErrorCode] = useState<number | null>(null);
  const [needsTap, setNeedsTap] = useState(false);
  const [hasPosition, setHasPosition] = useState(false);
  const positionReportedAt = useRef<number | null>(null);
  // Media position at a wall-clock moment; interpolated between YouTube's reports.
  const clock = useRef({ time: 0, at: 0, rate: 1, state: -1, duration: 0 });
  const pendingSeek = useRef<{ time: number; until: number } | null>(null);
  const pendingRate = useRef<{ rate: number; until: number } | null>(null);
  const connectedRef = useRef(false);
  const endedRef = useRef(onEnded);
  endedRef.current = onEnded;

  const post = useCallback((message: object) => {
    iframeRef.current?.contentWindow?.postMessage(JSON.stringify(message), ORIGIN);
  }, []);
  const command = useCallback((func: string, args: unknown[] = []) => post({ event: 'command', func, args }), [post]);

  const getTime = useCallback(() => {
    const { time, at, rate: speed, state: current, duration: end } = clock.current;
    if (current !== PLAYING) return time;
    const next = time + Math.min(2, (performance.now() - at) / 1000) * speed;
    return end > 0 ? Math.min(end, next) : next;
  }, []);

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      const frame = iframeRef.current?.contentWindow;
      if (event.origin !== ORIGIN || !frame || event.source !== frame) return;
      let data: { event?: string; info?: unknown } | null = null;
      try { data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data; } catch { return; }
      if (!data || typeof data !== 'object') return;

      if (!connectedRef.current) {
        connectedRef.current = true;
        setConnected(true);
        setLoaded(true);
        command('addEventListener', ['onError']);
        // Anything chosen while the embed was still loading takes effect now.
        if (clock.current.rate !== 1) command('setPlaybackRate', [clock.current.rate]);
      }
      if (data.event === 'onError') {
        positionReportedAt.current = null;
        setHasPosition(false);
        setErrorCode(typeof data.info === 'number' ? data.info : -1);
        return;
      }
      if ((data.event !== 'infoDelivery' && data.event !== 'initialDelivery') || !data.info || typeof data.info !== 'object') return;
      const info = data.info as PlayerInfo;
      const now = performance.now();

      if (typeof info.duration === 'number' && info.duration > 0) {
        clock.current.duration = info.duration;
        setDuration(info.duration);
      }
      if (typeof info.playbackRate === 'number') {
        const waiting = pendingRate.current;
        if (!waiting || now > waiting.until || waiting.rate === info.playbackRate) {
          pendingRate.current = null;
          clock.current = { ...clock.current, time: getTime(), at: now, rate: info.playbackRate };
          setRateState(info.playbackRate);
        }
      }
      if (typeof info.currentTime === 'number' && Number.isFinite(info.currentTime) && info.currentTime >= 0) {
        const waiting = pendingSeek.current;
        // Reports sent before a seek landed would otherwise throw the playhead back.
        if (!waiting || now > waiting.until || Math.abs(info.currentTime - waiting.time) < 0.75) {
          pendingSeek.current = null;
          clock.current.time = info.currentTime;
          clock.current.at = now;
          positionReportedAt.current = now;
          setHasPosition(true);
        }
      } else if ('currentTime' in info) {
        positionReportedAt.current = null;
        setHasPosition(false);
      }
      if (typeof info.playerState === 'number') {
        const next = info.playerState;
        const previous = clock.current.state;
        if (next !== previous) {
          clock.current = { ...clock.current, time: getTime(), at: now, state: next };
          setState(next);
          if (next === PLAYING) { setNeedsTap(false); setErrorCode(null); }
          if (next === ENDED) endedRef.current();
        }
      }
      if (typeof info.volume === 'number') setVolumeState(info.volume);
      if (typeof info.muted === 'boolean') setMuted(info.muted);
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [command, getTime]);

  useEffect(() => {
    if (connected) return;
    const hello = () => post({ event: 'listening', id: 'chordmaster-reference', channel: 'widget' });
    const timer = window.setInterval(hello, 300);
    return () => window.clearInterval(timer);
  }, [connected, post]);

  useEffect(() => {
    if (loaded) { setTimedOut(false); return; }
    const timer = window.setTimeout(() => setTimedOut(true), 8000);
    return () => window.clearTimeout(timer);
  }, [loaded]);

  const tapTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(tapTimer.current), []);
  const play = useCallback(() => {
    command('playVideo');
    window.clearTimeout(tapTimer.current);
    // Some phones only allow the first start from a tap on the video itself.
    tapTimer.current = window.setTimeout(() => {
      if (clock.current.state !== PLAYING && clock.current.state !== BUFFERING) setNeedsTap(true);
    }, 2500);
  }, [command]);
  const pause = useCallback(() => {
    window.clearTimeout(tapTimer.current);
    command('pauseVideo');
  }, [command]);

  const seek = useCallback((target: number, final = true) => {
    const end = clock.current.duration;
    const time = Math.max(0, end > 0 ? Math.min(end - 0.1, target) : target);
    const now = performance.now();
    clock.current.time = time;
    clock.current.at = now;
    pendingSeek.current = { time, until: now + 1500 };
    command('seekTo', [time, final]);
    return time;
  }, [command]);

  const setRate = useCallback((value: number) => {
    const next = snapRate(value);
    const now = performance.now();
    clock.current = { ...clock.current, time: getTime(), at: now, rate: next };
    pendingRate.current = { rate: next, until: now + 1000 };
    setRateState(next);
    command('setPlaybackRate', [next]);
  }, [command, getTime]);

  const setVolume = useCallback((value: number) => {
    setVolumeState(value);
    setMuted(false);
    command('unMute');
    command('setVolume', [value]);
  }, [command]);
  const toggleMute = useCallback(() => {
    command(muted ? 'unMute' : 'mute');
    setMuted(!muted);
  }, [command, muted]);

  // The initial clock value of zero is not a position reported by the player.
  const positionReady = hasPosition && (state === PLAYING || state === 2) && errorCode === null && !timedOut;
  const readPosition = () => {
    const at = positionReportedAt.current;
    if (!positionReady || at === null || (state === PLAYING && performance.now() - at > 2500)) return null;
    const time = getTime();
    return Number.isFinite(time) && time >= 0 && (!duration || time < duration) ? Math.floor(time) : null;
  };

  return {
    iframeRef, onLoad: () => setLoaded(true), loaded, timedOut, connected, needsTap, errorCode,
    playing: state === PLAYING || state === BUFFERING, buffering: state === BUFFERING,
    duration, rate, volume, muted, getTime, positionReady, readPosition, play, pause, seek, setRate, setVolume, toggleMute
  };
}
