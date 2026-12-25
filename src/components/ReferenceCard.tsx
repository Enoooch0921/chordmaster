import React from 'react';
import { ArrowUpRight, Check, Link2, Mic2, Music2, Play, RotateCcw, Square, X } from 'lucide-react';
import { useIsPresent } from 'motion/react';
import { useYouTubePlayer } from '../hooks/useYouTubePlayer';
import { formatTime } from '../lib/referencePractice';
import { videoTempo } from '../lib/referenceTempo';
import { videoKey } from '../lib/referenceKey';
import ReferenceTempo from './ReferenceTempo';
import type { AppLanguage, Key, SongReference, SongReferenceKind, TonalMode } from '../types';
import { getYouTubeEmbedUrl, getYouTubeWatchUrl, parseReferenceTime, parseYouTubeReference, withReferenceStart, youtubeShareInput } from '../utils/referenceUtils';
import './ReferenceCard.css';

interface Props {
  kind: SongReferenceKind;
  language: AppLanguage;
  reference: SongReference;
  other?: SongReference;
  mode: TonalMode;
  onApplyKey: (key: Key) => void;
  onUrl: (url: string) => void;
  playing: boolean;
  onPlaying: (playing: boolean) => void;
  bpmDraft: string;
  onApplyTempo: (bpm: number) => void;
  children: React.ReactNode;
}

function useVideoTitle(id?: string) {
  const [attempt, retry] = React.useReducer(n => n + 1, 0);
  const [result, setResult] = React.useState<{ id: string; title: string; failure?: 'timeout' | 'failed' }>();
  React.useEffect(() => {
    setResult(undefined);
    if (!id) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      controller.abort();
      setResult({ id, title: '', failure: 'timeout' });
    }, 5500);
    // Send only the validated video ID. Never include share tokens or song metadata.
    const query = new URLSearchParams({ url: getYouTubeWatchUrl(id), format: 'json' });
    void fetch(`https://www.youtube.com/oembed?${query}`, {
      credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal
    }).then(async response => {
      if (!response.ok) throw new Error('oEmbed');
      const data = await response.json();
      if (typeof data?.title !== 'string' || !data.title.trim()) throw new Error('No title');
      if (!controller.signal.aborted) setResult({ id, title: data.title.trim() });
    }).catch(() => { if (!controller.signal.aborted) setResult({ id, title: '', failure: 'failed' }); })
      .finally(() => window.clearTimeout(timeout));
    return () => { controller.abort(); window.clearTimeout(timeout); };
  }, [id, attempt]);
  const current = result?.id === id ? result : undefined;
  return { title: current?.title, failure: current?.failure, retry };
}

function VideoSummary({ id, zh, title }: { id: string; zh: boolean; title: string }) {
  const [broken, setBroken] = React.useState(false);
  return <>
    <span className="ref-art">
      {!broken && <img alt="" referrerPolicy="no-referrer" src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`} onError={() => setBroken(true)} />}
      <span><Play size={14} fill="currentColor" /></span>
    </span>
    <span className="ref-caption"><strong>{title || `YouTube · ${id}`}</strong>
      <span>{zh ? '試聽' : 'Preview'}</span>
    </span>
  </>;
}

function InlinePlayer({ id, start, label, zh }: { id: string; start: number; label: string; zh: boolean }) {
  const player = useYouTubePlayer(() => {});
  const [failed, setFailed] = React.useState(false);
  return <div className="ref-inline-player">
    <iframe title={label} src={getYouTubeEmbedUrl(id, start, true)} ref={player.iframeRef}
      referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture"
      allowFullScreen onError={() => setFailed(true)} />
    {(failed || player.errorCode !== null || player.timedOut) && <p role="status">
      {zh ? '無法嵌入播放，請在 YouTube 開啟。' : 'Cannot load this player. Open the video on YouTube.'}
    </p>}
  </div>;
}

export default function ReferenceCard({ kind, language, reference, other, mode, onApplyKey, onUrl, playing, onPlaying, bpmDraft, onApplyTempo, children }: Props) {
  const url = reference.url ?? '';
  const zh = language === 'zh';
  const label = kind === 'band' ? (zh ? '樂團版本' : 'Band Version') : (zh ? '歌手版本' : 'Vocal Version');
  const Icon = kind === 'band' ? Music2 : Mic2;
  const present = useIsPresent();
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(url);
  const [time, setTime] = React.useState<string | null>(null);
  const input = React.useRef<HTMLInputElement>(null);
  const preview = React.useRef<HTMLDivElement>(null);
  const link = parseYouTubeReference(url);
  const { title, failure, retry } = useVideoTitle(link?.videoId);
  const start = link?.start ?? 0;
  const candidate = parseYouTubeReference(draft);
  const valid = candidate && candidate.start !== null;
  const invalidTime = time !== null && parseReferenceTime(time) === null;
  const showingInput = !link || editing;
  const canSuggest = !showingInput && time === null && link?.start !== null;
  const canPlay = link && !showingInput && present;
  const previewLabel = zh ? `試聽${label}` : `Preview ${label}`;

  React.useEffect(() => { setDraft(url); setTime(null); setEditing(false); }, [url]);
  React.useEffect(() => {
    if (editing) { input.current?.focus(); input.current?.select(); }
  }, [editing]);
  React.useEffect(() => {
    if (playing) preview.current?.scrollIntoView?.({ block: 'nearest' });
  }, [playing]);

  const saveUrl = (value: string) => {
    const parsed = parseYouTubeReference(value);
    if (!parsed || parsed.start === null) return;
    onPlaying(false);
    onUrl(value.trim());
    setEditing(false);
  };
  const cancel = () => { setDraft(url); setEditing(false); };
  const receiveInput = (text: string, pasted: boolean) => {
    const value = pasted ? youtubeShareInput(text) : text;
    setDraft(value);
    if (!editing && pasted) saveUrl(value);
  };
  const changeStart = (seconds: number) => {
    setTime(null);
    if (link?.start === seconds) return;
    onPlaying(false);
    onUrl(withReferenceStart(url, seconds));
  };

  return <section className="ref-card" role="group" aria-label={label}>
    <header>
      <h4><Icon size={16} aria-hidden="true" />{label}</h4>
      {link && !editing && <button type="button" onClick={() => { onPlaying(false); setEditing(true); }}>
        <Link2 size={14} />{zh ? '更換連結' : 'Change link'}
      </button>}
      {url && <button type="button" className="ref-clear" aria-label={zh ? `清除${label}連結` : `Clear ${label} link`}
        title={zh ? '清除連結' : 'Clear link'} onClick={() => { onPlaying(false); onUrl(''); }}><X size={16} /></button>}
    </header>
    {showingInput && <div className="ref-entry">
      <input ref={input} type="url" inputMode="url" autoComplete="off" spellCheck={false} value={draft}
        aria-label={`${label} YouTube`} aria-invalid={Boolean(draft && !valid)}
        placeholder={zh ? '貼上 YouTube 連結' : 'Paste YouTube URL'}
        onPaste={event => {
          const text = event.clipboardData?.getData('text/plain') || event.clipboardData?.getData('text/uri-list');
          if (!text) return;
          event.preventDefault();
          receiveInput(text, true);
        }}
        onChange={e => {
          const value = e.currentTarget.value;
          const input = e.nativeEvent as InputEvent;
          // Mobile keyboards sometimes insert the whole URL without a paste event.
          receiveInput(value, input.inputType === 'insertFromPaste' || (input.data?.length ?? 0) > 1
            || (value.length > 1 && (!draft || Math.abs(value.length - draft.length) > 1)));
        }}
        onBlur={() => { if (!editing && valid) saveUrl(draft); }}
        onKeyDown={e => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'Enter') { e.preventDefault(); saveUrl(draft); }
          if (e.key === 'Escape') { e.stopPropagation(); cancel(); }
        }} />
      {editing && <button type="button" onClick={cancel}>{zh ? '取消' : 'Cancel'}</button>}
      {(editing || valid) && <button type="button" className="ref-apply" disabled={!valid} aria-label={zh ? '套用連結' : 'Apply link'} onClick={() => saveUrl(draft)}><Check size={17} /></button>}
      {valid && editing && draft !== url && <span className="ref-link-hint" aria-live="polite">
        {zh ? '已辨識新連結，按 ✓ 更換並查詢 BPM 與調性。' : 'Link recognized. Tap ✓ to replace and check BPM and key.'}
      </span>}
      {draft && !valid && <p role="alert">{candidate ? (zh ? '請確認網址中的起播時間。' : 'Check the start time in the link.')
        : (zh ? '請貼上有效的 YouTube 影片連結。' : 'Enter a valid YouTube video link.')}</p>}
    </div>}
    {canPlay && <div ref={preview} className="ref-preview">
      {playing ? <>
        <InlinePlayer key={`${link.videoId}:${start}`} id={link.videoId} start={start} label={previewLabel} zh={zh} />
        <button type="button" onClick={() => onPlaying(false)}><Square size={13} fill="currentColor" />{zh ? '停止試聽' : 'Stop preview'}</button>
      </> : <button type="button" className="ref-play" aria-label={previewLabel} onClick={() => onPlaying(true)}>
        <VideoSummary key={link.videoId} id={link.videoId} zh={zh} title={title ?? ''} />
      </button>}
      <a href={getYouTubeWatchUrl(link.videoId, start)} target="_blank" rel="noopener noreferrer" onClick={() => onPlaying(false)}
        title={zh ? '在 YouTube 開啟' : 'Open on YouTube'} aria-label={zh ? '在 YouTube 開啟' : 'Open on YouTube'}>
        {playing && 'YouTube'}<ArrowUpRight size={17} />
      </a>
    </div>}
    <div className="ref-controls">
      {children}
      {link && <div className="ref-start">
        <label>{zh ? '起播' : 'Start'}<input type="text" inputMode="text" aria-invalid={invalidTime || undefined}
          value={time ?? formatTime(start)} onFocus={e => e.target.select()}
          onChange={e => setTime(e.target.value)}
          onBlur={() => { if (time !== null && !invalidTime) changeStart(parseReferenceTime(time)!); }}
          onKeyDown={e => {
            if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
            if (e.key === 'Escape') { e.stopPropagation(); setTime(null); }
          }} /></label>
        <button type="button" aria-label={zh ? '起播歸零' : 'Reset start time'} title={zh ? '起播歸零' : 'Reset start time'}
          disabled={!start && time === null} onMouseDown={e => e.preventDefault()} onClick={() => changeStart(0)}><RotateCcw size={14}/></button>
      </div>}
    </div>
    {invalidTime && <p role="alert">{zh ? '請輸入秒數或分:秒，例如 1:15。' : 'Enter seconds or m:ss, e.g. 1:15.'}</p>}
    <ReferenceTempo key={url} zh={zh} label={label} draft={bpmDraft} onApply={onApplyTempo}
      failure={failure} onRetry={retry}
      otherLabel={kind === 'band' ? (zh ? '歌手版本' : 'Vocal version') : (zh ? '樂團版本' : 'Band version')}
      unconfirmed={reference.bpmUnconfirmed && Number(bpmDraft) === reference.bpm}
      video={canSuggest ? videoTempo(reference, other, title) : null}
      videoKey={canSuggest ? videoKey(reference, other, title, mode) : null}
      mode={mode} currentKey={reference.key} confirmKey={Boolean(canSuggest && reference.keyUnconfirmed)} onApplyKey={onApplyKey} />
  </section>;
}