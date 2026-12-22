import React from 'react';
import {
  Bookmark, ChevronDown, ChevronUp, ExternalLink, LoaderCircle, Mic2, Minus, Music2,
  Pause, Play, Plus, Repeat, RotateCcw, RotateCw, SlidersHorizontal, Trash2, Volume2, VolumeX, X
} from 'lucide-react';
import { AppLanguage, Key, Song, SongReferenceKind } from '../types';
import { getTransposeOffset } from '../utils/musicUtils';
import { getYouTubeEmbedUrl, parseYouTubeVideoId } from '../utils/referenceUtils';
import { getSongTempoPoints } from '../utils/tempoEvents';
import { currentKeyMode, formatKeyName } from '../utils/keyMode';
import { useUiMotion } from '../hooks/useUiMotion';
import { useYouTubePlayer } from '../hooks/useYouTubePlayer';
import { drawerVariants } from '../lib/uiMotion';
import {
  addMarker, formatTime, hasLoop, loadPractice, markerRange, MAX_RATE, MIN_LOOP_SECONDS, MIN_RATE,
  practiceBpm, savePractice, setLoopEnd, setLoopStart, snapRate, stepRate, type PracticeData, type PracticeMarker
} from '../lib/referencePractice';
import { buildSectionRoute, estimateMarkers, markerVisit } from '../lib/sectionEstimate';
import { PresenceSurface } from './ui/InteractionMotion';
import SlidingSelection from './ui/SlidingSelection';
import './ReferencePlayer.css';

interface ReferencePlayerProps {
  song: Song;
  currentKey: Key;
  activeKind: SongReferenceKind;
  language: AppLanguage;
  onKindChange: (kind: SongReferenceKind) => void;
  onClose: () => void;
}

const COMPACT_KEY = 'chordmaster.reference-compact.v1';
const TRANSPOSE_EXTENSION_URL =
  'https://chromewebstore.google.com/detail/transpose-%E2%96%B2%E2%96%BC-%E9%9F%B3%E9%AB%98-%E2%96%B9-%E9%80%9F%E5%BA%A6-%E2%96%B9-%E5%BE%AA%E7%92%B0/ioimlbgefgadofblnajllknopjboejda';
const RATE_PRESETS = [0.5, 0.75, 1];

const getKindLabel = (kind: SongReferenceKind, language: AppLanguage) => (
  language === 'zh'
    ? kind === 'band' ? '樂團' : '歌手'
    : kind === 'band' ? 'Band' : 'Vocal'
);

const getOffset = (fromKey: Key, toKey: Key) => {
  const offset = getTransposeOffset(fromKey, toKey);
  return offset > 6 ? offset - 12 : offset < -6 ? offset + 12 : offset;
};

const button = 'ui-press inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-bold tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-40 sm:h-9';
const quiet = `${button} text-gray-600 hover:bg-gray-100 hover:text-gray-900`;
const selected = `${button} border border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-300`;
const primary = `${button} bg-indigo-700 text-white shadow-sm hover:bg-indigo-800`;
const group = 'flex items-center gap-0.5 rounded-xl border border-gray-200 bg-white p-0.5';
const field = 'h-11 min-w-0 rounded-lg border border-gray-200 bg-white px-2 text-xs font-semibold text-gray-700 sm:h-9';

const ReferencePlayer: React.FC<ReferencePlayerProps> = (props) => {
  const uiMotion = useUiMotion();
  const [compact, setCompact] = React.useState(() => {
    try { return localStorage.getItem(COMPACT_KEY) === 'true'; } catch { return false; }
  });
  const videoId = parseYouTubeVideoId(props.song.references?.[props.activeKind]?.url);
  if (!videoId) return null;

  const changeCompact = (next: boolean) => {
    setCompact(next);
    try { localStorage.setItem(COMPACT_KEY, String(next)); } catch { /* Keep the choice for this visit. */ }
  };

  return (
    <PresenceSurface
      custom={uiMotion}
      variants={drawerVariants}
      initial={uiMotion.instant ? false : 'hidden'}
      animate="visible"
      exit="exit"
      role="region"
      aria-label={props.language === 'zh' ? '參考音源播放器' : 'Reference player'}
      className="reference-panel fixed inset-x-0 bottom-0 z-[210] border-t border-gray-200 bg-white shadow-[0_-12px_36px_rgba(15,23,42,0.14)] dark:border-[color:var(--color-border)] dark:bg-[color:var(--color-surface)]"
    >
      <ReferenceDeck key={videoId} {...props} videoId={videoId} compact={compact} onCompactChange={changeCompact} />
    </PresenceSurface>
  );
};

interface DeckProps extends ReferencePlayerProps {
  videoId: string;
  compact: boolean;
  onCompactChange: (compact: boolean) => void;
}

function ReferenceDeck({ song, currentKey, activeKind, language, onKindChange, onClose, videoId, compact, onCompactChange }: DeckProps) {
  const t = (zh: string, en: string) => language === 'zh' ? zh : en;
  const [practice, setPractice] = React.useState<PracticeData>(() => loadPractice(videoId));
  const [looping, setLooping] = React.useState(false);
  const [loopCount, setLoopCount] = React.useState(0);
  const [trainerEvery, setTrainerEvery] = React.useState(0);
  const [markerChoice, setMarkerChoice] = React.useState<number | null>(null);
  const [showMore, setShowMore] = React.useState(false);
  const timelineRef = React.useRef<HTMLDivElement>(null);
  const [time, setTime] = React.useState(0);
  const [scrub, setScrub] = React.useState<number | null>(null);
  const dragging = React.useRef(false);
  const grabOffset = React.useRef(0);

  const activeReference = song.references?.[activeKind];
  const referenceBpm = activeReference?.bpm ?? song.tempo;
  const route = React.useMemo(() => buildSectionRoute(song, activeReference?.bpm), [song, activeReference?.bpm]);
  const loop = hasLoop(practice) ? practice : null;
  const wrapLoop = () => {
    if (!loop) return;
    player.seek(loop.a);
    setTime(loop.a);
    const count = loopCount + 1;
    setLoopCount(count);
    if (trainerEvery > 0 && count % trainerEvery === 0 && player.rate < 1) player.setRate(stepRate(player.rate, 1));
  };
  const wrapRef = React.useRef(wrapLoop);
  const player = useYouTubePlayer(() => {
    // B at the very end of the video: YouTube stops before the loop check sees it.
    if (!looping || !loop) return;
    wrapRef.current();
    player.play();
  });
  wrapRef.current = wrapLoop;
  const { getTime, playing, rate, duration } = player;

  const savedRef = React.useRef(practice);
  React.useEffect(() => {
    if (savedRef.current === practice) return;
    savedRef.current = practice;
    savePractice(videoId, practice);
  }, [practice, videoId]);

  React.useEffect(() => {
    const sync = () => setTime(getTime());
    sync();
    if (!playing) {
      // Dragging YouTube's own bar while paused still moves this playhead.
      const idle = window.setInterval(sync, 500);
      return () => window.clearInterval(idle);
    }
    const timer = window.setInterval(sync, 100);
    return () => window.clearInterval(timer);
  }, [getTime, playing]);

  const loopEnd = looping && loop ? loop.b : null;
  React.useEffect(() => {
    if (!playing || loopEnd === null) return;
    const timer = window.setInterval(() => {
      if (!dragging.current && getTime() >= loopEnd) wrapRef.current();
    }, 30);
    return () => window.clearInterval(timer);
  }, [getTime, playing, loopEnd]);

  const startLoop = (a: number) => {
    setLooping(true);
    setLoopCount(0);
    player.seek(a);
    setTime(a);
  };
  const seekTo = (target: number) => {
    const next = player.seek(target);
    setTime(next);
    // Going somewhere else on purpose must not bounce straight back into the loop.
    if (loop && (next < loop.a - 0.05 || next >= loop.b)) setLooping(false);
  };
  const markA = () => {
    const next = setLoopStart(practice, getTime());
    setPractice(next);
    if (!hasLoop(next)) setLooping(false);
  };
  const canMarkB = time - (practice.a ?? 0) >= MIN_LOOP_SECONDS;
  const markB = () => {
    const next = setLoopEnd(practice, getTime());
    if (next === practice || !hasLoop(next)) return;
    setPractice(next);
    startLoop(next.a);
  };
  const loopSection = (marker: PracticeMarker) => {
    const range = markerRange(markers, marker.id, duration);
    if (!range) return false;
    setPractice({ ...practice, ...range });
    startLoop(range.a);
    return true;
  };
  const toggleLoop = () => {
    if (looping) { setLooping(false); return; }
    // With no A-B range, loop the section that is playing.
    if (!loop) { if (lastMarker) loopSection(lastMarker); return; }
    const now = getTime();
    if (now >= loop.a && now < loop.b) { setLooping(true); setLoopCount(0); } else startLoop(loop.a);
  };
  // While looping, choosing another section moves the loop there.
  const openSection = (marker: PracticeMarker) => {
    if (!looping || !loopSection(marker)) seekTo(marker.time);
  };
  const clearLoop = () => {
    setLooping(false);
    setPractice({ ...practice, a: null, b: null });
  };
  const moveLoop = (point: 'a' | 'b', value: number) => {
    if (!loop) return;
    const limit = point === 'a'
      ? Math.max(0, Math.min(loop.b - MIN_LOOP_SECONDS, value))
      : Math.max(loop.a + MIN_LOOP_SECONDS, Math.min(duration || value, value));
    setPractice({ ...practice, [point]: Math.round(limit * 10) / 10 });
  };
  const dragLoop = (point: 'a' | 'b', clientX: number) => {
    const box = timelineRef.current?.getBoundingClientRect();
    if (box && box.width > 16 && duration) moveLoop(point, (clientX - box.left - 8) / (box.width - 16) * duration);
  };
  // What was marked by ear, plus the sections the chart lets us work out from it.
  const markers = React.useMemo(() => {
    const estimates = route && practice.estimate ? estimateMarkers(route, practice.markers, practice.skipped, duration) : [];
    return [...practice.markers, ...estimates].sort((x, y) => x.time - y.time);
  }, [route, practice, duration]);
  const lastMarker = markers.filter(marker => marker.time <= time + 0.05).at(-1) ?? null;
  const sectionLabels = route ? route.visits.map(visit => visit.label)
    : song.sections.map((section, index) => section.title.trim() || t(`段落 ${index + 1}`, `Section ${index + 1}`));
  const visitOf = (marker: PracticeMarker) => route ? markerVisit(route, marker) : undefined;
  const optionLabel = (index: number) => {
    const label = sectionLabels[index];
    const total = sectionLabels.filter(item => item === label).length;
    return total > 1 ? t(`${label}（第 ${sectionLabels.slice(0, index + 1).filter(item => item === label).length} 次）`, `${label} (${sectionLabels.slice(0, index + 1).filter(item => item === label).length} of ${total})`) : label;
  };
  const sectionsRef = React.useRef<HTMLDivElement>(null);
  const activeId = lastMarker?.id;
  React.useEffect(() => {
    // Phones: keep the playing section in the visible part of the strip.
    const strip = sectionsRef.current;
    const chip = strip?.querySelector<HTMLElement>('[aria-current]');
    if (strip && chip && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = chip.offsetLeft - strip.offsetLeft - (strip.clientWidth - chip.offsetWidth) / 2;
  }, [activeId, compact]);
  const lastVisit = lastMarker ? visitOf(lastMarker) : undefined;
  const hasEstimates = markers.some(marker => marker.estimated);
  // Once the rest is estimated, pressing Mark at a change corrects the closest section start.
  // Until then, suggest the section after the last one marked: one tap per section.
  const nearest = markers.reduce<PracticeMarker | null>((best, marker) =>
    visitOf(marker) !== undefined && (!best || Math.abs(marker.time - time) < Math.abs(best.time - time)) ? marker : best, null);
  const lastIndex = lastVisit ?? (lastMarker ? sectionLabels.indexOf(lastMarker.label) : -1);
  const suggested = !sectionLabels.length ? -1
    : hasEstimates && nearest ? visitOf(nearest)! : (lastIndex + 1) % sectionLabels.length;
  const choice = markerChoice !== null && markerChoice < sectionLabels.length ? markerChoice : suggested;
  const saveMark = (marker: PracticeMarker) => {
    const { id: replaced, visit } = marker;
    const { estimated: _estimated, ...mark } = marker;
    const others = practice.markers.filter(item => item.id !== replaced && (visit === undefined || visitOf(item) !== visit));
    const id = marker.estimated || !replaced ? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}` : replaced;
    setPractice(addMarker({ ...practice, markers: others, skipped: practice.skipped.filter(item => item !== visit) }, { ...mark, id }));
  };
  const addSection = () => {
    saveMark({ id: '', label: sectionLabels[choice] ?? t(`標記 ${practice.markers.length + 1}`, `Mark ${practice.markers.length + 1}`),
      time: getTime(), ...(route && choice >= 0 ? { visit: choice } : {}) });
    setMarkerChoice(null);
  };
  // Trimming an estimate confirms it, so later estimates follow the correction.
  const moveMarker = (marker: PracticeMarker, delta: number) =>
    saveMark({ ...marker, time: Math.max(0, Math.min(duration || Infinity, Math.round((marker.time + delta) * 10) / 10)) });
  const removeMarker = (marker: PracticeMarker) => {
    const visit = visitOf(marker);
    const left = practice.markers.filter(item => item.id !== marker.id);
    setPractice({ ...practice, markers: left,
      skipped: !left.length ? [] : visit === undefined ? practice.skipped : [...practice.skipped.filter(item => item !== visit), visit] });
  };
  const markLabel = choice >= 0 ? optionLabel(choice) : t('位置', 'position');

  const bpm = typeof referenceBpm === 'number' ? practiceBpm(referenceBpm, rate) : null;
  const percent = `${Math.round(rate * 100)}%`;
  const tempoPoints = getSongTempoPoints(song);
  const offset = activeReference?.key ? getOffset(activeReference.key, currentKey) : null;
  const mode = currentKeyMode(song);
  const kinds = (['band', 'vocal'] as SongReferenceKind[]).filter(kind => parseYouTubeVideoId(song.references?.[kind]?.url));
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const shownTime = scrub ?? time;
  const at = (value: number) => `${duration > 0 ? Math.max(0, Math.min(100, value / duration * 100)) : 0}%`;
  const playLabel = playing ? t('暫停', 'Pause') : t('播放', 'Play');
  const togglePlay = () => playing ? player.pause() : player.play();

  const commitScrub = () => {
    dragging.current = false;
    if (scrub === null) return;
    seekTo(scrub);
    setScrub(null);
  };

  // Letters only: arrows, Space and Page keys stay with page-turn pedals and focused buttons.
  const shortcuts: Record<string, () => void> = {
    k: togglePlay,
    j: () => seekTo(getTime() - 5),
    l: () => seekTo(getTime() + 5),
    '-': () => player.setRate(stepRate(rate, -1)),
    '=': () => player.setRate(stepRate(rate, 1)),
    '[': markA,
    ']': markB,
    '\\': toggleLoop,
    m: addSection
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    const target = event.target as HTMLElement;
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target.getAttribute('role') === 'slider') event.stopPropagation();
    if (target instanceof HTMLSelectElement || event.metaKey || event.ctrlKey || event.altKey || event.nativeEvent.isComposing) return;
    const action = shortcuts[event.key.toLowerCase()];
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat || 'jl-='.includes(event.key.toLowerCase())) action();
  };
  const onKeyUp = (event: React.KeyboardEvent) => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) event.stopPropagation();
  };

  const playButton = (
    <button type="button" onClick={togglePlay} aria-label={playLabel} title={`${playLabel} (K)`} className={`${primary} w-12`}>
      {player.buffering ? <LoaderCircle size={18} className="animate-spin" /> : playing ? <Pause size={18} /> : <Play size={18} />}
    </button>
  );
  const problem = player.errorCode !== null
    ? player.errorCode === 100
      ? t('影片已移除或設為私人', 'This video was removed or is private')
      : player.errorCode === 101 || player.errorCode === 150
        ? t('影片擁有者不允許在其他網站播放', 'The owner does not allow playback on other sites')
        : t('YouTube 無法播放這部影片', 'YouTube cannot play this video')
    : player.timedOut ? t('無法載入 YouTube 播放器', "Couldn't load YouTube") : null;

  return (
    <div data-compact={compact} tabIndex={-1} onKeyDown={onKeyDown} onKeyUp={onKeyUp}
      className="reference-layout mx-auto w-full max-w-6xl px-3 py-3 outline-none sm:px-4">
      <div className="reference-video relative aspect-video overflow-hidden rounded-xl border border-gray-200 bg-gray-900">
        <iframe
          ref={player.iframeRef}
          title={`${song.title} ${getKindLabel(activeKind, language)} Reference`}
          src={getYouTubeEmbedUrl(videoId)}
          className="h-full w-full"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          onLoad={player.onLoad}
        />
        {!player.loaded && !problem && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-gray-950/60 text-white">
            <LoaderCircle size={20} className="animate-spin" aria-label={t('載入參考音源', 'Loading reference')} />
          </div>
        )}
      </div>

      <div className="reference-header">
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5 text-sm font-bold text-gray-900">
            {activeKind === 'band' ? <Music2 size={14} className="shrink-0" /> : <Mic2 size={14} className="shrink-0" />}
            <span className="truncate">{song.title || t('未命名歌曲', 'Untitled Song')} · {getKindLabel(activeKind, language)}</span>
          </div>
          {compact ? (
            <div className="mt-0.5 truncate text-xs font-medium tabular-nums text-gray-600">
              {formatTime(time)} / {formatTime(duration)} · {bpm !== null ? `${bpm} BPM` : percent}
              {looping && loop && ` · ${t('循環中', 'Looping')}`}
            </div>
          ) : (
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-gray-600">
              {activeReference?.key && <span>{t('音源', 'Recording')} <b className="text-gray-900">{formatKeyName(activeReference.key, mode)}</b></span>}
              <span>{t('譜面', 'Chart')} <b className="text-gray-900">{formatKeyName(currentKey, mode)}</b></span>
              {offset !== null && <span className={offset === 0 ? 'font-bold text-indigo-700 dark:text-indigo-300' : 'font-bold text-amber-700 dark:text-amber-300'}>
                {offset === 0 ? t('同調', 'Same key') : t(`譜面${offset > 0 ? '高' : '低'} ${Math.abs(offset)} 個半音`, `Chart ${Math.abs(offset)} semitone${Math.abs(offset) === 1 ? '' : 's'} ${offset > 0 ? 'higher' : 'lower'}`)}
              </span>}
            </div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {compact && playButton}
          {!compact && kinds.length > 1 && (
            <div className={`${group} relative`}>
              <SlidingSelection index={Math.max(0, kinds.indexOf(activeKind))} count={kinds.length} inset={2} gap={2}
                className="border border-indigo-200 bg-indigo-50 dark:border-indigo-800 dark:bg-indigo-950" style={{ borderRadius: 8 }} />
              {kinds.map(kind => (
                <button key={kind} type="button" aria-pressed={kind === activeKind} onClick={() => onKindChange(kind)}
                  className={`${button} relative flex-1 ${kind === activeKind ? 'text-indigo-700 dark:text-indigo-300' : 'text-gray-600 hover:text-gray-900'}`}>
                  {getKindLabel(kind, language)}
                </button>
              ))}
            </div>
          )}
          <button type="button" onClick={() => onCompactChange(!compact)} className={`${quiet} w-11 sm:w-9`} aria-expanded={!compact}
            aria-label={compact ? t('展開播放器', 'Expand player') : t('縮小播放器', 'Minimize player')}
            title={compact ? t('展開播放器', 'Expand player') : t('縮小播放器', 'Minimize player')}>
            {compact ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>
          <button type="button" onClick={onClose} className={`${quiet} w-11 sm:w-9`} aria-label={t('關閉 Reference', 'Close Reference')}>
            <X size={17} />
          </button>
        </div>
      </div>

      {(problem || player.needsTap) && (
        <div role="status" className="reference-controls flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          <span>{problem ?? t('請先直接點一下影片開始播放，之後就能用這裡的控制', 'Tap the video once to start it, then use these controls')}</span>
          {problem && <a href={watchUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-8 items-center gap-1 underline"><ExternalLink size={13} />{t('在 YouTube 開啟', 'Open on YouTube')}</a>}
        </div>
      )}

      {!compact && (
        <div className="reference-controls flex flex-col gap-1.5">
          {markers.length > 0 ? (
            <div ref={sectionsRef} className="reference-sections" role="group" aria-label={t('段落', 'Sections')}>
              {markers.map((marker, index) => {
                const end = markers[index + 1]?.time ?? duration;
                const active = marker.id === lastMarker?.id;
                return (
                  <button key={marker.visit ?? marker.id} type="button" onClick={() => openSection(marker)} aria-current={active || undefined} data-estimated={marker.estimated || undefined}
                    className="reference-section" title={`${marker.label} · ${formatTime(marker.time)}${marker.estimated ? t('（預估）', ' (estimated)') : ''}`}
                    style={{ '--start': at(marker.time), '--size': at(Math.max(0, end - marker.time)) } as React.CSSProperties}>
                    <span>{marker.label}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="px-2 text-xs text-gray-600">{route
              ? t(`播到「${markLabel}」開頭時按標記，其餘段落會依譜面自動預估。`, `Press Mark when ${markLabel} starts. The other sections are estimated from the chart.`)
              : t('邊聽邊按下方的標記鍵，段落就會出現在這條時間軸上，點一下即可跳播。', 'Press Mark as you listen. Sections appear on this timeline; click one to jump there.')}</p>
          )}

          <div>
            <div ref={timelineRef} className="reference-timeline" data-flags={practice.a !== null}>
              <div className="reference-rail"><span className="reference-played" style={{ width: at(shownTime) }} /></div>
              <div className="reference-marks">
                {loop && <span className="reference-loop" data-active={looping} style={{ left: at(loop.a), right: `calc(100% - ${at(loop.b)})` }} />}
                {markers.map(marker => <span key={marker.id} className="reference-tick" style={{ left: at(marker.time) }} />)}
              </div>
              <input type="range" min={0} max={duration || 1} step={0.1} value={Math.min(shownTime, duration || 1)} disabled={!duration}
                aria-label={t('播放位置', 'Playback position')} aria-valuetext={`${formatTime(shownTime)} / ${formatTime(duration)}`}
                onPointerDown={() => { dragging.current = true; }}
                onPointerUp={commitScrub} onPointerCancel={commitScrub} onBlur={commitScrub}
                onKeyDown={event => {
                  const step = event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -5 : event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 5 : 0;
                  if (!step) return;
                  event.preventDefault();
                  seekTo(getTime() + step);
                }}
                onChange={event => {
                  const next = Number(event.target.value);
                  if (dragging.current) { setScrub(next); player.seek(next, false); } else seekTo(next);
                }} />
              <div className="reference-flags">
                {(['a', 'b'] as const).map(point => {
                  const value = practice[point];
                  if (value === null) return null;
                  const name = point.toUpperCase();
                  return (
                    <div key={point} role="slider" tabIndex={0} data-point={point} className="reference-flag" style={{ left: at(value) }}
                      aria-label={point === 'a' ? t('循環起點 A', 'Loop start A') : t('循環終點 B', 'Loop end B')}
                      aria-valuemin={0} aria-valuemax={duration} aria-valuenow={value} aria-valuetext={formatTime(value, true)} aria-disabled={!loop}
                      title={t('拖曳調整；方向鍵每次 0.1 秒', 'Drag to adjust; arrow keys move 0.1 s')}
                      onPointerDown={event => { event.preventDefault(); event.currentTarget.focus(); event.currentTarget.setPointerCapture(event.pointerId);
                        const flag = event.currentTarget.getBoundingClientRect();
                        grabOffset.current = event.clientX - (point === 'a' ? flag.right : flag.left);
                      }}
                      onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) dragLoop(point, event.clientX - grabOffset.current); }}
                      onKeyDown={event => {
                        const step = event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -0.1 : event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 0.1 : 0;
                        if (!step) return;
                        event.preventDefault();
                        event.stopPropagation();
                        moveLoop(point, value + step);
                      }}>{name}</div>
                  );
                })}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 px-1 text-xs font-semibold tabular-nums text-gray-600">
              <span className="w-14">{formatTime(shownTime)}</span>
              <div className="flex min-w-0 items-center">
                <button type="button" onClick={addSection} disabled={!duration} className={`${quiet} min-w-0 shrink`}
                  aria-label={t(`在這裡標記 ${markLabel}`, `Mark ${markLabel} here`)} title={`${t(`在這裡標記 ${markLabel}`, `Mark ${markLabel} here`)} (M)`}>
                  <Bookmark size={14} className="shrink-0" /><span className="truncate">{t('標記', 'Mark')} {markLabel}</span>
                </button>
                {sectionLabels.length > 1 && (
                  <span className={`${quiet} relative w-11 px-0 sm:w-7`}>
                    <ChevronDown size={14} aria-hidden="true" />
                    <select value={choice} onChange={event => setMarkerChoice(Number(event.target.value))} aria-label={t('要標記的段落', 'Section to mark')}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
                      {sectionLabels.map((_, index) => <option key={index} value={index}>{optionLabel(index)}</option>)}
                    </select>
                  </span>
                )}
              </div>
              <span className="w-14 text-right">{formatTime(duration)}</span>
            </div>
          </div>

          <div className="reference-bar">
            <div className="flex items-center gap-0.5">
              {[-10, -5].map(seconds => (
                <button key={seconds} type="button" onClick={() => seekTo(getTime() + seconds)} className={`${quiet} ${seconds === -10 ? 'reference-wide' : ''} reference-skip`}
                  aria-label={t(`倒退 ${-seconds} 秒`, `Back ${-seconds} seconds`)} title={`${t(`倒退 ${-seconds} 秒`, `Back ${-seconds} seconds`)}${seconds === -5 ? ' (J)' : ''}`}>
                  <RotateCcw size={14} />{-seconds}
                </button>
              ))}
              {playButton}
              {[5, 10].map(seconds => (
                <button key={seconds} type="button" onClick={() => seekTo(getTime() + seconds)} className={`${quiet} ${seconds === 10 ? 'reference-wide' : ''} reference-skip`}
                  aria-label={t(`前進 ${seconds} 秒`, `Forward ${seconds} seconds`)} title={`${t(`前進 ${seconds} 秒`, `Forward ${seconds} seconds`)}${seconds === 5 ? ' (L)' : ''}`}>
                  {seconds}<RotateCw size={14} />
                </button>
              ))}
            </div>

            <div className="flex items-center" role="group" aria-label={t('練習速度', 'Practice tempo')}>
              <button type="button" className={`${quiet} w-11 sm:w-9`} disabled={rate <= MIN_RATE} onClick={() => player.setRate(stepRate(rate, -1))}
                aria-label={t('放慢 5%', 'Slower by 5%')} title={`${t('放慢 5%', 'Slower by 5%')} (-)`}><Minus size={16} /></button>
              <button type="button" onClick={() => player.setRate(1)} disabled={rate === 1}
                className="ui-press h-11 min-w-20 rounded-lg px-1 text-center leading-tight enabled:hover:bg-gray-100 sm:h-9" title={t('回到原速', 'Back to original speed')}>
                <span className="block text-sm font-bold tabular-nums text-gray-900">{bpm !== null ? `${bpm} BPM` : percent}</span>
                <span className="block text-[11px] font-semibold tabular-nums text-gray-600">{rate === 1 ? t('原速', 'Original') : `${bpm !== null ? `${percent} · ` : ''}${t('還原', 'Reset')}`}</span>
              </button>
              <button type="button" className={`${quiet} w-11 sm:w-9`} disabled={rate >= MAX_RATE} onClick={() => player.setRate(stepRate(rate, 1))}
                aria-label={t('加快 5%', 'Faster by 5%')} title={`${t('加快 5%', 'Faster by 5%')} (=)`}><Plus size={16} /></button>
            </div>

            <div className="flex items-center gap-0.5" role="group" aria-label={t('A-B 循環', 'A-B loop')}>
              <button type="button" onClick={markA} className={practice.a !== null ? `${quiet} reference-point` : quiet} title={`${t('把目前位置設為循環起點', 'Start the loop here')} ([)`}>
                {practice.a !== null ? `A ${formatTime(practice.a, true)}` : t('設 A', 'Set A')}
              </button>
              <button type="button" onClick={markB} disabled={practice.b === null && !canMarkB} className={practice.b !== null ? `${quiet} reference-point` : quiet} title={`${t('把目前位置設為循環終點', 'End the loop here')} (])`}>
                {practice.b !== null ? `B ${formatTime(practice.b, true)}` : t('設 B', 'Set B')}
              </button>
              <button type="button" onClick={toggleLoop} disabled={!loop && !lastMarker} aria-pressed={looping} className={looping ? primary : quiet}
                title={`${loop ? t('循環 A-B', 'Loop A-B') : t('循環目前段落', 'Loop this section')} (\\)`}>
                <Repeat size={15} />{t('循環', 'Loop')}{looping && loopCount > 0 && ` ×${loopCount}`}
              </button>
              {practice.a !== null && (
                <button type="button" onClick={clearLoop} className={`${quiet} w-9 px-0 sm:w-7`} aria-label={t('清除循環', 'Clear loop')} title={t('清除循環', 'Clear loop')}><X size={14} /></button>
              )}
            </div>

            <button type="button" aria-expanded={showMore} onClick={() => setShowMore(!showMore)} className={`${showMore ? selected : quiet} ml-auto w-11 px-0 sm:w-9`}
              aria-label={t('更多練習設定', 'More practice settings')} title={t('更多練習設定', 'More practice settings')}>
              <SlidersHorizontal size={16} />
            </button>
          </div>

          {showMore && (
            <div className="reference-more">
              <section>
                <h3>{t('速度', 'Tempo')}</h3>
                <div className="flex flex-wrap items-center gap-1">
                  {RATE_PRESETS.map(preset => (
                    <button key={preset} type="button" aria-pressed={rate === preset} onClick={() => player.setRate(preset)} className={rate === preset ? selected : quiet}>
                      {preset === 1 ? t('原速', 'Original') : `${preset * 100}%`}
                    </button>
                  ))}
                </div>
                {tempoPoints.length > 0 && typeof referenceBpm === 'number' && (
                  <select className={`${field}`} value="" aria-label={t('套用譜面速度', 'Apply chart tempo')}
                    onChange={event => {
                      const point = tempoPoints.find(item => item.id === event.target.value);
                      if (point) player.setRate(point.bpm / referenceBpm);
                    }}>
                    <option value="">{t('套用譜面速度', 'Apply chart tempo')}</option>
                    {tempoPoints.map(point => {
                      const actual = practiceBpm(referenceBpm, snapRate(point.bpm / referenceBpm));
                      return <option key={point.id} value={point.id}>
                        {point.section} · {t('小節', 'Bar')} {point.bar} · {point.bpm} BPM{actual !== point.bpm ? t(`（最接近 ${actual}）`, ` (nearest ${actual})`) : ''}
                      </option>;
                    })}
                  </select>
                )}
                <select className={field} value={trainerEvery} onChange={event => { setTrainerEvery(Number(event.target.value)); setLoopCount(0); }}
                  aria-label={t('漸進加速', 'Speed trainer')}>
                  <option value={0}>{t('漸進加速：關', 'Speed trainer: off')}</option>
                  {[1, 2, 4].map(count => <option key={count} value={count}>{t(`每循環 ${count} 次加快 5%`, `+5% every ${count} loop${count > 1 ? 's' : ''}`)}</option>)}
                </select>
                {trainerEvery > 0 && <p>{t('先放慢再開始循環，會自動加快到原速為止。', 'Slow down, then start a loop. It speeds up until it reaches the original tempo.')}</p>}
              </section>

              <section>
                <h3>{t('段落標記', 'Section marks')}</h3>
                {route
                  ? <label className="flex min-h-9 items-center gap-2 text-xs font-semibold text-gray-700">
                      <input type="checkbox" className="reference-check" checked={practice.estimate} onChange={event => setPractice({ ...practice, estimate: event.target.checked, skipped: [] })} />
                      {t('依譜面自動預估其他段落', 'Estimate other sections from the chart')}
                    </label>
                  : <p>{t('這份譜的拍號或小節長度不明，無法自動預估。', 'This chart has no known meter or bar lengths, so sections cannot be estimated.')}</p>}
                {route && practice.estimate && route.scale === null && practice.markers.length === 1 && <p>{t('譜面和音源都沒有 BPM，再標一段就能推算。', 'No BPM on the chart or recording. Mark one more section to estimate.')}</p>}
                {hasEstimates && <p>{t('虛線和 ≈ 是預估。播到換段時按標記，或在這裡微調，後面會跟著對齊。', 'Dashed and ≈ are estimates. Mark or trim one and the later ones follow.')}</p>}
                {markers.length === 0 && <p>{t('還沒有標記。標記會存在這台裝置。', 'No marks yet. Marks are saved on this device.')}</p>}
                <div className="reference-mark-list">
                  {markers.map(marker => (
                    <div key={marker.visit ?? marker.id} className="flex items-center text-xs font-semibold text-gray-700">
                      <span className="min-w-0 flex-1 truncate">{marker.label}</span>
                      <button type="button" className={`${quiet} w-10`} onClick={() => moveMarker(marker, -0.1)} aria-label={t(`${marker.label} 提早 0.1 秒`, `${marker.label} 0.1 s earlier`)}><Minus size={13} /></button>
                      <span className={`w-14 text-center tabular-nums ${marker.estimated ? 'text-gray-500' : ''}`} title={marker.estimated ? t('預估', 'Estimated') : undefined}>{marker.estimated && '≈'}{formatTime(marker.time, true)}</span>
                      <button type="button" className={`${quiet} w-10`} onClick={() => moveMarker(marker, 0.1)} aria-label={t(`${marker.label} 延後 0.1 秒`, `${marker.label} 0.1 s later`)}><Plus size={13} /></button>
                      <button type="button" className={`${quiet} w-10 text-rose-600`} aria-label={t(`刪除標記 ${marker.label}`, `Delete mark ${marker.label}`)}
                        onClick={() => removeMarker(marker)}><Trash2 size={14} /></button>
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <h3>{t('聲音', 'Sound')}</h3>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={player.toggleMute} aria-pressed={player.muted} className={`${quiet} w-11 sm:w-9`}
                    aria-label={player.muted ? t('取消靜音', 'Unmute') : t('靜音', 'Mute')}>
                    {player.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                  </button>
                  <input type="range" min={0} max={100} value={player.muted ? 0 : player.volume} onChange={event => player.setVolume(Number(event.target.value))}
                    className="reference-volume min-w-0 flex-1" aria-label={t('音量', 'Volume')} />
                </div>
                <p>
                  {t('YouTube 內嵌播放器不能改音高。電腦版 Chrome 可在 YouTube 頁面使用 ', 'The YouTube embed cannot change pitch. In desktop Chrome, use ')}
                  <a href={TRANSPOSE_EXTENSION_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-indigo-700 underline dark:text-indigo-300">Transpose</a>
                  {offset
                    ? t(` 插件，把音源調 ${offset > 0 ? '+' : ''}${offset} 個半音，就會和譜面同調。`, ` on the YouTube page and shift by ${offset > 0 ? '+' : ''}${offset} semitones to match the chart.`)
                    : offset === 0 ? t(' 插件。目前音源和譜面同調，不需要調整。', ' on the YouTube page. The recording already matches the chart.')
                      : t(' 插件。先在歌曲資訊填入音源的調，這裡會算出要調幾個半音。', ' on the YouTube page. Add the recording key in song info to see how far to shift.')}
                </p>
                <a href={watchUrl} target="_blank" rel="noopener noreferrer" className={`${quiet} self-start`}>
                  <ExternalLink size={14} />{t('在 YouTube 開啟', 'Open on YouTube')}
                </a>
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default ReferencePlayer;
