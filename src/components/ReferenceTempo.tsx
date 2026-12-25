import React from 'react';
import { FileAudio2, X } from 'lucide-react';
import { analyzeRecording, MAX_RECORDING_MB, type RecordingAnalysis, type VideoTempo } from '../lib/referenceTempo';
import type { KeySuggestion } from '../lib/referenceKey';
import type { Key, TonalMode } from '../types';
import { formatTempoBpm, MAX_TEMPO_BPM, MIN_TEMPO_BPM } from '../utils/tempoUtils';

interface Props {
  zh: boolean;
  label: string;
  draft: string;
  video: VideoTempo | null;
  failure?: 'timeout' | 'failed';
  onRetry: () => void;
  videoKey: KeySuggestion;
  currentKey?: Key;
  mode: TonalMode;
  confirmKey: boolean;
  onApplyKey: (key: Key) => void;
  otherLabel: string;
  unconfirmed?: boolean;
  onApply: (bpm: number) => void;
}

type Result = RecordingAnalysis | 'analyzing' | 'size' | 'unreadable' | null;

export default function ReferenceTempo({ zh, label, draft, video, videoKey, failure, onRetry, currentKey, mode, confirmKey, onApplyKey, otherLabel, unconfirmed, onApply }: Props) {
  const [result, setResult] = React.useState<Result>(null);
  const [factor, setFactor] = React.useState(1);
  const [dragging, setDragging] = React.useState(false);
  const request = React.useRef<AbortController | null>(null);
  const picker = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => () => request.current?.abort(), []);
  const reset = () => { request.current?.abort(); setResult(null); setFactor(1); };

  const analyze = async (file: File) => {
    reset();
    if (file.size > MAX_RECORDING_MB * 1024 ** 2) { setResult('size'); return; }
    const controller = new AbortController();
    request.current = controller;
    setResult('analyzing');
    const timeout = window.setTimeout(() => {
      if (controller.signal.aborted) return;
      controller.abort();
      setResult('unreadable');
    }, 30000);
    try {
      const analysis = await analyzeRecording(file, controller.signal);
      if (!controller.signal.aborted) setResult(analysis ?? 'unreadable');
    } catch {
      if (!controller.signal.aborted) setResult('unreadable');
    } finally { window.clearTimeout(timeout); }
  };

  const audio = result && typeof result === 'object' ? result : null;
  const local = audio?.bpm ?? null;
  const key: KeySuggestion = audio?.key ? { source: 'audio', ...audio.key } : result === null ? videoKey : null;
  const match = video && typeof video === 'object' ? video : null;
  const suggestion = local ? local * factor : result === null ? match?.bpm ?? null : null;
  const hasValue = draft.trim() !== '';
  const same = suggestion !== null && Number(draft) === suggestion;
  const needsConfirmation = unconfirmed && video && result === null && !same;
  const advice = zh ? '試試節拍穩定的 10–15 秒音檔或點按測速。' : 'Try a steady 10–15 s clip or tap the tempo.';
  const audioMessage = typeof result === 'string' ? {
    analyzing: zh ? '正在本機分析…' : 'Analyzing on this device…',
    size: zh ? `請選擇 ${MAX_RECORDING_MB} MB 以內的音檔。` : `Choose a file up to ${MAX_RECORDING_MB} MB.`,
    unreadable: zh ? '無法讀取音檔，請改用 MP3 或 WAV。' : 'Cannot read this audio. Try MP3 or WAV.'
  }[result] : audio && !local ? (zh ? '找不到穩定節拍。' : 'No steady beat. ') + advice : null;
  const showingVideo = result === null && video !== null;
  const checking = video === 'checking';
  const videoMessage = video === 'conflict' ? (zh ? '速度資料不一致，請點按測速或選擇音檔。' : 'Tempos differ. Tap the tempo or choose audio.')
    : video === 'missing' ? hasValue ? (zh ? 'BPM 已填寫' : 'BPM already set')
      : failure ? (zh ? 'BPM 無法查詢' : 'BPM unavailable') : (zh ? '未標示 BPM' : 'BPM not listed')
    : checking ? (zh ? '查詢 BPM…' : 'Checking BPM…') : null;
  const keyMessage = currentKey ? (zh ? '調性已填寫' : 'Key already set') : checking ? (zh ? '查詢調性…' : 'Checking key…')
    : failure ? (zh ? '調性無法查詢' : 'Key unavailable') : (zh ? '沒有標示調性' : 'Key not listed');
  const message = result === null ? videoMessage : audioMessage;
  const fileLabel = zh ? '音檔測速與調性' : 'Detect BPM & key';
  return <div className="ref-tempo" data-dragging={dragging || undefined}
    onDragOver={event => {
      if (!event.dataTransfer.types.includes('Files')) return;
      event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; setDragging(true);
    }}
    onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
    onDrop={event => {
      event.preventDefault(); event.stopPropagation(); setDragging(false);
      const file = event.dataTransfer.files[0];
      if (file) void analyze(file);
    }}>
    <input type="file" hidden ref={picker} accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac" aria-label={`${label} ${fileLabel}`}
      onChange={e => { const file = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (file) void analyze(file); }} />
    {showingVideo && <div className="ref-link-hint" aria-live="polite">
      {failure ? <><span>{failure === 'timeout' ? (zh ? '讀取影片標題逾時' : 'Title request timed out')
        : (zh ? '無法讀取影片標題' : 'Could not load title')}</span>
        <button type="button" onClick={onRetry}>{zh ? '重試' : 'Retry'}</button></>
        : <span>{zh ? '已收到連結，僅比對標題與另一版本的同片段。' : 'Link received. Only the title and matching segment in the other version are checked.'}</span>}
    </div>}
    <div className={showingVideo && !key && !match && video !== 'conflict' ? 'ref-lookup-pair' : undefined}>
    <div aria-live="polite" className="ref-result">
      {message && <span>{message}</span>}
      {suggestion !== null && <>
        <span>{local ? (zh ? '音檔估計' : 'Audio estimate') : match?.source === 'other' ? otherLabel : (zh ? '影片標題' : 'Video title')}
          {' '}<strong>{formatTempoBpm(suggestion)} BPM</strong></span>
        {local && <div className="ref-speed">{[0.5, 1, 2].map(value => <button key={value} type="button"
          disabled={local * value < MIN_TEMPO_BPM || local * value > MAX_TEMPO_BPM}
          aria-pressed={value === factor} onClick={() => setFactor(value)}>{value === 0.5 ? '½' : value}×</button>)}</div>}
        <button type="button" className="ref-use" disabled={same && !unconfirmed} onClick={() => onApply(suggestion)}>
          {same ? unconfirmed ? (zh ? '確認 BPM' : 'Confirm BPM') : (zh ? '已套用' : 'Applied')
            : hasValue ? (zh ? '取代 BPM' : 'Replace BPM') : (zh ? '套用' : 'Apply')}
        </button>
      </>}
      {result !== null && <button type="button" aria-label={zh ? '關閉音檔分析' : 'Dismiss audio estimate'} onClick={reset}><X size={15}/></button>}
    </div>
    {(!currentKey || showingVideo) && <div className="ref-result" aria-live="polite">
      {key === 'conflict' ? <span>{zh ? '調性資料不一致，請手動確認。' : 'Keys differ. Check manually.'}</span>
        : key ? <>
          <span>{key.source === 'audio' ? (zh ? '音檔估計' : 'Audio estimate') : key.source === 'other' ? otherLabel : (zh ? '影片標題' : 'Video title')}
            {' '}<strong>{key.key}{key.mode === 'minor' ? (zh ? ' 小調' : ' minor') : (zh ? ' 大調' : ' major')}</strong></span>
          {key.mode === mode ? <button type="button" className="ref-use" onClick={() => onApplyKey(key.key)}>{zh ? '套用調性' : 'Apply key'}</button>
            : <span>{zh ? '音源沿用歌曲的大小調，無法套用。' : 'Mode differs from the song. View only.'}</span>}
        </> : audio ? <span>{zh ? '調性不明確。' : 'Key uncertain.'}</span> : showingVideo && <span>{keyMessage}</span>}
    </div>}
    </div>
    {showingVideo && !checking && <div className="ref-link-hint">
      {video === 'missing' && !hasValue ? advice : !currentKey && !key ? (zh ? '可用音檔辨識調性。' : 'Try a local clip to check the key.') : null}
    </div>}
    {confirmKey && currentKey && <div className="ref-result">
      <span>{zh ? '片段已更改，沿用原調性？' : 'Segment changed. Keep this key?'}</span>
      <button type="button" onClick={() => onApplyKey(currentKey)}>{zh ? '確認調性' : 'Confirm key'}</button>
    </div>}
    {needsConfirmation && <div className="ref-result">
      <span>{zh ? '片段已更改，沿用原速度？' : 'Segment changed. Keep this tempo?'}</span>
      <button type="button" onClick={() => onApply(Number(draft))}>{zh ? '確認 BPM' : 'Confirm BPM'}</button>
    </div>}
    <button type="button" className="ref-file" onClick={() => picker.current?.click()}>
      <FileAudio2 size={15}/>{fileLabel}
      <span>{zh ? '可拖放 · 不上傳' : 'Drop here · Local only'}</span>
    </button>
  </div>;
}