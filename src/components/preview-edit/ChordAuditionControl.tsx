import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Play, Square } from 'lucide-react';
import type { AppLanguage, Song } from '../../types';
import { AUDITION_SHORTCUT } from '../../constants/keyboardShortcuts';
import { AuditionPiano } from '../../lib/auditionPiano';
import { buildChordAudition, type AuditionPlan, type AuditionScope, type AuditionTarget } from '../../lib/chordAudition';
import { DEFAULT_PRACTICE_TUNING, practiceTempo } from '../../lib/practiceTuning';
import type { PlaybackTuning } from '../../hooks/usePlaybackTuning';
import PracticeTuningControls from '../PracticeTuningControls';
import ChordAuditionSettings from './ChordAuditionSettings';

export interface ChordPlayback { stop: () => void }

interface Props {
  onPlaybackChange?: (playback: ChordPlayback | null) => void;
  language: AppLanguage;
  song: Song;
  target: AuditionTarget;
  identity: string;
  selectionLabel: string;
  prominent?: boolean;
  editorShortcut?: boolean;
  readerShortcut?: boolean;
  toolbarHost?: HTMLElement | null;
  settingsContent?: React.ReactNode;
  onSettingsChange?: (open: boolean) => void;
  playbackTuning?: PlaybackTuning;
  settingsHidden?: boolean;
  feedbackHost: HTMLElement | null;
  visualDelayMs: number;
  setVisualDelayMs: (ms: number) => void;
  scope: AuditionScope;
  setScope: (value: AuditionScope) => void;
  metronome: boolean;
  setMetronome: (enabled: boolean) => void;
  melody: boolean;
  setMelody: (enabled: boolean) => void;
}
export function issueText(issue: AuditionPlan['issue'], zh: boolean) {
  switch (issue?.kind) {
    case 'noMap': return zh ? '這首歌還沒有曲序。請先設定曲序，或選「從這裡到曲尾」。' : 'Add a song map or choose “To Song End”.';
    case 'mapSection': return zh ? `曲序第 ${issue.step} 步「${issue.token}」無法對應到唯一可播放的譜段，請檢查段落名稱。` : `Step ${issue.step} (“${issue.token}”) needs a matching, unambiguous chart section.`;
    case 'mapSize': return zh ? '曲序過長，請檢查段落的重複次數。' : 'This map is too long. Check the repeat counts.';
    case 'key': return zh ? '調性未定，無法試聽此級數。' : 'Set the key to hear this degree.';
    case 'timing': return zh ? '拍號或拍位未定，可選一個和弦試聽。' : 'Timing is unspecified. Select a single chord to listen.';
    case 'unsupported': return zh ? `無法辨識「${issue.token}」，請檢查和弦符號。` : `Check the unrecognized chord “${issue.token}”.`;
    case 'repeat': return zh ? '無法確定要重奏的小節。' : 'The bar to repeat is unclear.';
    case 'empty': return zh ? '此處沒有可試聽的和弦。' : 'Select a sounding chord to listen.';
    default: return '';
  }
}

export default function ChordAuditionControl({ language, song, target, identity, scope, setScope, selectionLabel, prominent = false, editorShortcut = false, readerShortcut = false, toolbarHost, settingsContent, onSettingsChange, playbackTuning, settingsHidden, feedbackHost, visualDelayMs, setVisualDelayMs, metronome, setMetronome, melody, setMelody, onPlaybackChange }: Props) {
  const zh = language === 'zh';
  const showShortcut = editorShortcut || readerShortcut;
  const labels = zh ? { chord: '這個和弦', bar: '這個小節', section: '從這裡到段尾', song: '從這裡到曲尾', map: '按曲序播完整首', practice: '練唱模式' }
    : { chord: 'This Chord', bar: 'This Bar', section: 'To Section End', song: 'To Song End', map: 'Whole Song in Map Order', practice: 'Sing-along practice' };
  const compactLabel = (zh
    ? { chord: selectionLabel || '試聽', bar: '小節', section: '至段尾', song: '至曲尾', map: '按曲序', practice: '練唱' }
    : { chord: selectionLabel || 'Play', bar: 'Bar', section: 'Section End', song: 'Song End', map: 'Song map', practice: 'Sing along' })[scope];
  const readerToolbar = toolbarHost !== undefined;
  const label = readerToolbar ? (zh ? '播放' : 'Play') : prominent ? (scope === 'chord' && selectionLabel
    ? (zh ? `試聽 ${selectionLabel}` : `Play ${selectionLabel}`)
    : zh ? { chord: '試聽和弦', bar: '播放小節', section: '播至段尾', song: '播至曲尾', map: '按曲序', practice: '練唱' }[scope]
      : { chord: 'Play chord', bar: 'Play bar', section: 'To section end', song: 'To song end', map: 'Song map', practice: 'Sing along' }[scope]) : compactLabel;
  const [playing, setPlaying] = useState(false);
  const stopLabel = zh ? '停止' : 'Stop';
  const playTarget = scope === 'chord' && selectionLabel ? selectionLabel : labels[scope];
  const actionLabel = readerToolbar ? (playing ? (zh ? '停止播放' : 'Stop playback') : label) : scope === 'practice' ? (playing ? (zh ? '停止練唱' : 'Stop practice') : (zh ? '開始練唱' : 'Start sing-along practice')) : playing ? (zh ? '停止試聽' : 'Stop audition') : (zh ? `試聽${playTarget}` : `Play ${playTarget}`);
  const [mapPosition, setMapPosition] = useState<{ visit: number; label: string; description: string } | null>(null);
  const [notice, setNotice] = useState('');
  const [fallbackTempo, setFallbackTempo] = useState(false);
  const [clickUnavailable, setClickUnavailable] = useState(false);
  const { tuning, setTuning } = playbackTuning ?? {};
  const fallbackBpm = practiceTempo(undefined, tuning?.tempoRatio ?? 1);
  const tempoHint = fallbackTempo ? (zh ? `試聽速度 ${fallbackBpm} BPM` : `Preview tempo ${fallbackBpm} BPM`) : '';
  const piano = useRef<AuditionPiano | null>(null);
  useLayoutEffect(() => { if (tuning) piano.current?.setPracticeTuning(tuning); }, [tuning]);
  useLayoutEffect(() => piano.current?.setMetronomeEnabled(metronome), [metronome]);
  useLayoutEffect(() => piano.current?.setMelodyEnabled(melody), [melody]);
  useLayoutEffect(() => { if (piano.current) piano.current.visualDelayMs = visualDelayMs; }, [visualDelayMs]);
  const run = useRef(0);
  const previousSong = useRef(song);
  const playingAudition = useRef<{ plan: AuditionPlan; melody: boolean } | null>(null);
  const loading = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const marked = useRef<HTMLElement | null>(null);
  const clearMark = useCallback(() => {
    marked.current?.removeAttribute('data-audition-playing');
    marked.current = null;
  }, []);
  const stop = useCallback(() => {
    run.current++;
    playingAudition.current = null;
    clearTimeout(loading.current);
    setNotice('');
    setFallbackTempo(false);
    setMapPosition(null);
    setClickUnavailable(false);
    piano.current?.stop();
    clearMark();
    setPlaying(false);
  }, [clearMark]);
  useLayoutEffect(() => {
    setNotice('');
    return stop;
  }, [identity, target.sectionId, target.sectionOccurrence, target.barId, target.slotIndex, target.offset, target.orderedIndex, scope, stop]);
  useLayoutEffect(() => {
    const previous = previousSong.current;
    previousSong.current = song;
    if (previous === song || JSON.stringify(previous) === JSON.stringify(song)) return;
    // A sync can update the score's metadata while leaving its playback and cursor intact.
    const audition = playingAudition.current;
    if (audition && JSON.stringify(audition.plan) === JSON.stringify(buildChordAudition(song, target, scope, audition.melody))) return;
    stop();
  }, [song, target, scope, stop]);
  useLayoutEffect(() => {
    const hidden = () => { if (document.hidden) stop(); };
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', stop);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', stop);
      piano.current?.dispose();
      piano.current = null;
    };
  }, [stop]);

  useLayoutEffect(() => {
    if (!playing || !onPlaybackChange) return;
    onPlaybackChange({stop});
    return () => onPlaybackChange(null);
  }, [playing, onPlaybackChange, stop]);
  useLayoutEffect(() => {
    if (playing && setTuning) return () => setTuning(DEFAULT_PRACTICE_TUNING);
  }, [playing, setTuning]);

  const play = async () => {
    if (playing) { stop(); return; }
    setClickUnavailable(false);
    const plan = buildChordAudition(song, target, scope, melody);
    const problem = issueText(plan.issue, zh);
    if (plan.duration <= 0) { setNotice(problem || issueText({ kind: 'empty' }, zh)); return; }
    playingAudition.current = { plan, melody };
    setFallbackTempo(plan.fallbackTempo);
    setNotice('');
    setPlaying(true);
    const request = ++run.current;
    loading.current = setTimeout(() => {
      if (run.current === request) setNotice(zh ? '正在載入鋼琴…' : 'Loading piano…');
    }, 220);
    piano.current ??= new AuditionPiano();
    if (tuning) piano.current.setPracticeTuning(tuning);
    piano.current.visualDelayMs = visualDelayMs;
    piano.current.setMetronomeEnabled(metronome);
    piano.current.setMelodyEnabled(melody);
    let index = 0;
    let priorBeat = -1;
    let priorSpan = -1;
    const paint = (elapsed: number) => {
      while (index > 0 && elapsed < plan.bars[index].start) index--;
      while (index + 1 < plan.bars.length && plan.bars[index].end <= elapsed) index++;
      const span = plan.bars[index];
      const beat = Math.floor(span.firstBeat + (elapsed - span.start) / span.beatSeconds) % span.beats;
      if (priorSpan === index && priorBeat === beat) return;
      if (span.mapLabel && span.mapVisit !== undefined && plan.bars[priorSpan]?.mapVisit !== span.mapVisit) {
        const source = span.sourceTitle;
        const detail = !source ? (zh ? '一級和弦' : 'tonic')
          : source !== span.mapLabel ? (zh ? `${source} 譜` : `${source} chart`) : '';
        setMapPosition({ visit: span.mapVisit, label: span.mapLabel, description: detail ? `${span.mapLabel} (${detail})` : span.mapLabel });
      }
      priorSpan = index;
      priorBeat = beat;
      clearMark();
      const prefix = `[data-audition-chart="${CSS.escape(identity)}"][data-audition-section="${CSS.escape(span.sectionId)}"][data-audition-bar="${CSS.escape(span.barId)}"]`;
      const cell = document.querySelectorAll<HTMLElement>(prefix)[span.sectionOccurrence];
      if (!cell) return;
      const tokens = cell.querySelectorAll<HTMLElement>('[data-unmetered-chord], [data-untimed-chord]');
      const slot = tokens[scope === 'chord' ? target.orderedIndex ?? 0 : 0] ?? cell.querySelector<HTMLElement>(`[data-preview-slot-index="${beat}"]`);
      marked.current = slot ?? cell;
      marked.current.setAttribute('data-audition-playing', '');
    };
    const failed = () => {
      if (run.current !== request) return;
      stop();
      setNotice(zh ? '鋼琴試聽中斷，請再按一次播放。' : 'Piano playback was interrupted. Press play to retry.');
    };
    try {
      const result = await piano.current.play(plan, paint, () => {
        if (run.current !== request) return;
        playingAudition.current = null;
        clearTimeout(loading.current);
        clearMark(); setPlaying(false); setMapPosition(null); setNotice(problem);
      }, failed);
      if (run.current === request) {
        clearTimeout(loading.current); setNotice('');
        setClickUnavailable(result?.metronomeUnavailable ?? false);
      }
    } catch { failed(); }
  };

  const controls = <div className="chord-audition" data-reader-transport={readerToolbar || undefined} data-keyboard-refined={readerToolbar || undefined} data-preview-only-control={readerToolbar || undefined} data-prominent={prominent || undefined} role="group" aria-label={zh ? '和弦試聽' : 'Chord audition'}>
    <div className="chord-audition-split" data-playing={playing || undefined}>
      <button type="button" data-audition-button data-playing={playing || undefined}
        aria-keyshortcuts={showShortcut ? AUDITION_SHORTCUT : undefined}
        data-shortcut-label={showShortcut ? (readerToolbar ? actionLabel : zh ? '試聽' : 'Audition') : undefined}
        title={showShortcut ? undefined : actionLabel}
        aria-label={actionLabel}
        onMouseDown={event => { if (editorShortcut) event.preventDefault(); }} onClick={event => {
          if (event.detail > 0) {
            const editor = event.currentTarget.closest('[data-preview-bar-editor]');
            editor?.querySelector<HTMLElement>('[data-preview-chord-capture]')?.focus({ preventScroll: true });
          }
          void play();
        }}>
        {playing ? <Square aria-hidden size={13} fill="currentColor"/> : <Play aria-hidden size={13} fill="currentColor"/>}
        {prominent && <span className="chord-audition-short" aria-hidden="true">{playing ? (zh ? '停止' : 'Stop') : (zh ? '試聽' : 'Play')}</span>}
        <span className="chord-audition-labels" aria-hidden="true">
          <span className="chord-audition-label" style={{ visibility: playing ? 'hidden' : undefined }} translate={scope === 'chord' ? 'no' : undefined}>{label}</span>
          <span className="chord-audition-label" style={{ visibility: playing ? undefined : 'hidden' }}>{stopLabel}</span>
        </span>
      </button>
      <ChordAuditionSettings visualDelayMs={visualDelayMs} setVisualDelayMs={setVisualDelayMs} toolbarButton={readerToolbar} onOpenChange={onSettingsChange} zh={zh} labels={labels} scope={scope} setScope={setScope}
        metronome={metronome} setMetronome={setMetronome} melody={melody} setMelody={setMelody} hidden={settingsHidden}>
        {settingsContent}
        {playbackTuning && <PracticeTuningControls song={song} tuning={playbackTuning.tuning} onChange={playbackTuning.setTuning} zh={zh} audition />}
      </ChordAuditionSettings>
    </div>
  </div>;
  return <>
    {readerToolbar ? toolbarHost && createPortal(controls, toolbarHost) : controls}
    {feedbackHost && createPortal(<div aria-live="polite" className="chord-audition-notice">{[playing && mapPosition?.description, notice || tempoHint,
      scope === 'map' && !mapPosition && !notice && !tempoHint ? (zh ? '從曲序開頭' : 'From map start') : '',
      metronome && clickUnavailable ? (zh ? '節拍器載入失敗，可再按播放重試。' : 'Metronome unavailable. Play again to retry.') : ''
    ].filter(Boolean).join(' ')}</div>, feedbackHost)}
  </>;
}
