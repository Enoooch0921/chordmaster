import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { Music2, Pencil, Paperclip } from 'lucide-react';
import type { AppLanguage, Bar, Key, Song } from '../types';
import type { AiScoreProposal } from '../lib/aiProposals';
import { ensureSongEditingIds } from '../lib/songEditing';
import { ALL_KEYS } from '../utils/musicUtils';
import { parseUnmeteredChordText, unmeteredChordText } from '../utils/unmeteredChords';
import ChordSheet from './ChordSheet';
import { useAppDialog } from './ui/AppDialogProvider';

function sourceTime(seconds: number) {
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}

function OriginalScore({ zh, source }: { zh: boolean; source: AiScoreProposal['preview']['source'] }) {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!file) { setUrl(''); return; }
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  const isAudio = source?.kind === 'audio' || source?.kind === 'youtube';
  const start = source?.start_seconds ?? 0;
  const excerpt = source && (source.start_seconds !== undefined || source.end_seconds !== undefined)
    ? sourceTime(start) + (source.end_seconds !== undefined ? '–' + sourceTime(source.end_seconds) : '') : '';
  const youtube = source?.kind === 'youtube' && /^[A-Za-z0-9_-]{11}$/.test(source.youtube_video_id ?? '')
    ? 'https://www.youtube.com/watch?v=' + source.youtube_video_id + (start ? '&t=' + start + 's' : '') : null;
  return <>{youtube && <p><a className="ai-review-secondary" href={youtube} target="_blank" rel="noreferrer">
    {zh ? '到 YouTube 對照原影片' : 'Review on YouTube'} {excerpt}</a></p>}
    {isAudio && !youtube && excerpt && <p>{zh ? '錄音片段' : 'Recording excerpt'}　{excerpt}</p>}
    <details className="ai-review-original">
    <summary><Paperclip size={16} aria-hidden />{isAudio ? (zh ? '對照裝置上的錄音' : 'Compare with a recording on this device') : (zh ? '對照裝置上的原稿' : 'Compare with a file on this device')}</summary>
    <label>{zh ? '選擇原稿（僅在此裝置顯示）' : 'Choose a source file (shown only on this device)'}
      <input name="source-file" type="file" accept={isAudio ? 'audio/*' : 'image/png,image/jpeg,image/webp,application/pdf'} onChange={event => { setUrl(''); setFile(event.target.files?.[0] ?? null); }} />
    </label>
    {file && url && (isAudio ? <audio controls preload="metadata" aria-label={file.name} src={url}
      onLoadedMetadata={event => { if (start < event.currentTarget.duration) event.currentTarget.currentTime = start; }} /> :
      file.type.startsWith('image/') ? <img src={url} alt={file.name} width={800} height={600} loading="lazy" /> :
      file.type === 'application/pdf' ? <object data={url} type="application/pdf" aria-label={file.name}>
        <a href={url} target="_blank" rel="noreferrer">{zh ? '開啟 PDF 原稿' : 'Open source PDF'}</a>
      </object> : <p role="alert">{zh ? '請選擇 JPG、PNG、WebP 或 PDF。' : 'Choose a JPG, PNG, WebP or PDF file.'}</p>)}
  </details></>;
}

function ScoreFields({ score, zh, formId, onSave }: {
  score: Song; zh: boolean; formId: string; onSave: (score: Song) => void;
}) {
  const appDialog = useAppDialog();
  const dirty = useRef(false);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (dirty.current) event.preventDefault(); };
    const warnLink = (event: MouseEvent) => {
      if (!dirty.current || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey ||
        !(event.target instanceof Element)) return;
      const anchor = event.target.closest<HTMLAnchorElement>('.ai-review nav a');
      if (!anchor) return;
      event.preventDefault();
      void appDialog.confirm({
        title: zh ? '捨棄未儲存的修正？' : 'Discard unsaved edits?',
        message: zh ? '離開會捨棄未儲存的修正，確定離開？' : 'Leave and discard your unsaved edits?',
        confirmLabel: zh ? '捨棄並離開' : 'Discard and leave',
        cancelLabel: zh ? '繼續編輯' : 'Stay',
        tone: 'danger',
      }).then((confirmed) => {
        if (!confirmed) return;
        dirty.current = false;
        anchor.click();
      });
    };
    window.addEventListener('beforeunload', warn);
    document.addEventListener('click', warnLink, true);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('click', warnLink, true);
    };
  }, [appDialog, zh]);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const value = (name: string) => String(values.get(name) ?? '').trim();
    const key = value('key') as Key | '';
    const meter = value('meter');
    const revised: Song = { ...score, title: value('title'), sections: score.sections.map((section, s) => ({
      ...section, title: value(`section-${s}`), bars: section.bars.map((bar, b) => {
        const prefix = `bar-${s}-${b}`;
        const next: Bar = { ...bar };
        if (bar.unmeteredChordLines) next.unmeteredChordLines = parseUnmeteredChordText(value(prefix));
        else if (bar.chordTimingUnspecified) next.chords = value(prefix).split(/\s+/).filter(Boolean);
        else if (bar.chords.length) next.chords = bar.chords.map((_, i) => value(`${prefix}-${i}`));
        else if (value(`${prefix}-0`)) next.chords = [value(`${prefix}-0`)];
        const annotation = value(`${prefix}-note`);
        if (annotation) next.annotation = annotation;
        else delete next.annotation;
        return next;
      }),
    })) };
    if (key !== (score.originalKeyUnspecified ? '' : score.originalKey)) {
      revised.originalKey = key || 'C';
      revised.currentKey = key || 'C';
      if (key) delete revised.originalKeyUnspecified;
      else revised.originalKeyUnspecified = true;
    }
    if (meter !== (score.timeSignatureUnspecified ? '' : score.timeSignature)) {
      revised.timeSignature = meter || '4/4';
      if (meter) delete revised.timeSignatureUnspecified;
      else revised.timeSignatureUnspecified = true;
    }
    const mode = value('mode') as 'major' | 'minor' | '';
    if (mode !== (score.originalKeyMode ?? '')) {
      if (mode) { revised.originalKeyMode = mode; revised.currentKeyMode = mode; }
      else { delete revised.originalKeyMode; delete revised.currentKeyMode; }
    }
    const tempo = value('tempo');
    if (tempo) revised.tempo = Number(tempo); else delete revised.tempo;
    const chinese = value('lyrics'), english = value('translation');
    if (chinese || english) revised.lyricsDoc = { chinese, ...(english ? { english } : {}) };
    else delete revised.lyricsDoc;
    onSave(revised);
  }
  return <form autoComplete="off" onChange={() => { dirty.current = true; }} id={formId} className="ai-review-fields" onSubmit={submit}>
    <label>{zh ? '歌名' : 'Song title'}<input name="title" maxLength={160} defaultValue={score.title} required pattern=".*\S.*" /></label>
    <div className="ai-review-metadata">
      <label>{zh ? '原調' : 'Written key'}<select name="key" defaultValue={score.originalKeyUnspecified ? '' : score.originalKey}>
        <option value="">{zh ? '未標明' : 'Unspecified'}</option>
        {ALL_KEYS.map(key => <option key={key}>{key}</option>)}
      </select></label>
      <label>{zh ? '調式' : 'Mode'}<select name="mode" defaultValue={score.originalKeyMode ?? ''}>
        <option value="">{zh ? '未標明' : 'Unspecified'}</option><option value="major">{zh ? '大調' : 'Major'}</option><option value="minor">{zh ? '小調' : 'Minor'}</option>
      </select></label>
      <label>{zh ? '拍號' : 'Meter'}<input name="meter" title={zh ? '例如 4/4；留白表示未標明' : 'For example 4/4; leave blank for unspecified'} defaultValue={score.timeSignatureUnspecified ? '' : score.timeSignature} placeholder={zh ? '未標明' : 'Unspecified'} pattern="([1-9]|[12][0-9]|3[0-2])/(1|2|4|8|16|32)" /></label>
      <label>{zh ? '速度（BPM）' : 'Tempo (BPM)'}<input name="tempo" type="number" min="20" max="400" step="1" inputMode="numeric" defaultValue={score.tempo ?? ''} placeholder={zh ? '未標明' : 'Unspecified'} /></label>
    </div>
    {score.sections.map((section, s) => <fieldset key={s} className="ai-review-section">
      <legend>{zh ? `第 ${s+1} 段` : `Section ${s+1}`}</legend>
      <label>{zh ? '段落名稱' : 'Section name'}<input required pattern=".*\S.*" maxLength={160} name={`section-${s}`} defaultValue={section.title} /></label>
      {section.bars.map((bar, b) => {
        const prefix = `bar-${s}-${b}`;
        const block = bar.unmeteredChordLines ? (zh ? `第 ${b+1} 組和弦（保留原稿分行）` : `Chord group ${b+1} (keep source lines)`) :
          (zh ? `第 ${b+1} 小節` : `Bar ${b+1}`);
        return <fieldset key={b} className="ai-review-bar"><legend>{block}</legend>
          {bar.unmeteredChordLines ? <label>{zh ? '和弦（空白分隔）' : 'Chords (separate with spaces)'}<textarea name={prefix} required spellCheck={false} rows={Math.min(8, bar.unmeteredChordLines.length || 1)} defaultValue={unmeteredChordText(bar.unmeteredChordLines)} /></label>
            : bar.chordTimingUnspecified ? <label>{zh ? '和弦（空白分隔，拍位未定）' : 'Chords (separate with spaces; beats unspecified)'}<input name={prefix} spellCheck={false} defaultValue={bar.chords.join(' ')} /></label>
            : <div className="ai-review-beats">{Array.from({ length: Math.max(1,bar.chords.length) }, (_, i) => <label key={i}>{zh ? `拍位 ${i+1}` : `Slot ${i+1}`}<input spellCheck={false} maxLength={32} name={`${prefix}-${i}`} defaultValue={bar.chords[i] ?? ''} /></label>)}</div>}
          <label>{zh ? '演奏提示或待檢查問題' : 'Performance note or question'}<input maxLength={320} name={`${prefix}-note`} defaultValue={bar.annotation ?? ''} /></label>
        </fieldset>;
      })}
    </fieldset>)}
    <label>{zh ? '歌詞' : 'Lyrics'}<textarea maxLength={24000} name="lyrics" rows={4} defaultValue={score.lyricsDoc?.chinese ?? ''} /></label>
    <label>{zh ? '對照歌詞' : 'Translated lyrics'}<textarea maxLength={24000} name="translation" rows={3} defaultValue={score.lyricsDoc?.english ?? ''} /></label>
  </form>;
}

export function AiScoreReview({ proposal, language, editable, busy, editing, setEditing, onSave }: {
  proposal: AiScoreProposal; language: AppLanguage; editable: boolean; busy: boolean;
  editing: boolean; setEditing: (value: boolean) => void; onSave: (score: Song) => void;
}) {
  const zh = language === 'zh', formId = useId(), headingId = useId();
  const { score, library_name, duplicates, questions } = proposal.preview;
  // The renderer needs stable editing IDs; the reviewed import payload omits them.
  const chart = useMemo(() => ensureSongEditingIds(score), [score]);
  return <>
    {!proposal.preview.library_id && <p className="ai-review-destination">{zh ? '新增至' : 'Add to'} <strong>{library_name}</strong></p>}
    {duplicates.length > 0 && <p className="ai-review-notice">{zh ?
      `曲庫有 ${duplicates.length} 首同名歌曲。確認後會另外新增一首。` :
      `${duplicates.length} existing song(s) share this title. Confirming adds a separate song.`}</p>}
    {questions.length > 0 && <section className="ai-review-questions"><h2>{zh ? '原稿待核對' : 'Check against the source'}</h2>
      <ul>{questions.map((question, index) => <li key={index}>{question}</li>)}</ul>
    </section>}
    <OriginalScore zh={zh} source={proposal.preview.source} />
    <section aria-labelledby={headingId}>
      <div className="ai-review-section-header"><h2 id={headingId}><Music2 size={18} aria-hidden />{editing ? (zh ? '修正草稿' : 'Edit draft') : (zh ? '譜面預覽' : 'Chart preview')}</h2>
        {editable && !editing && <button className="ai-review-secondary" type="button" onClick={() => setEditing(true)} disabled={busy}><Pencil size={15} aria-hidden />{zh ? '修正草稿' : 'Edit draft'}</button>}
      </div>
      {editing ? <>
        <fieldset disabled={busy}><ScoreFields score={score} formId={formId} zh={zh} onSave={onSave} /></fieldset>
        <div className="ai-review-action-row"><button className="ai-review-secondary" type="button" disabled={busy} onClick={() => setEditing(false)}>{zh ? '取消修正' : 'Cancel edits'}</button>
          <button className="ai-review-primary" type="submit" form={formId} disabled={busy}>{zh ? '儲存草稿並重新預覽' : 'Save draft and preview'}</button></div>
      </> : <>
        <p className="ai-review-scroll-hint">{zh ? '左右滑動可查看完整譜面。' : 'Scroll horizontally to read the full chart.'}</p>
        <div className="ai-review-chart" data-print-preview-container role="region" tabIndex={0} aria-label={zh ? '可捲動的和弦譜' : 'Scrollable chord chart'}><div className="ai-review-chart-paper"><ChordSheet song={chart} language={language} currentKey={score.originalKey} transposeFromOriginal={false} showWrittenKeyInMetadata showPageBadges={false} /></div></div>
        {score.lyricsDoc && <details className="ai-review-lyrics"><summary>{zh ? '歌詞' : 'Lyrics'}</summary>
          {score.lyricsDoc.chinese && <p>{score.lyricsDoc.chinese}</p>}{score.lyricsDoc.english && <p>{score.lyricsDoc.english}</p>}
        </details>}
      </>}
    </section>
  </>;
}
