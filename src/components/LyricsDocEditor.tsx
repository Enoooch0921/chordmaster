import LyricsLanguagePicker from './LyricsLanguagePicker';
import { lyricsLanguageName } from '../utils/lyricsLanguages';
import React from 'react';
import { markLyricsLine } from '../utils/lyricsSectionEditing';
import type { Song, AppLanguage } from '../types';
import { getLyricsBlocks, importLyrics, updateLyricsBlocks } from '../utils/lyricsDocument';

interface LyricsDocEditorProps {
  song: Song;
  language: AppLanguage;
  onChange: (song: Song) => void;
}

function PasteLyricsField({ title, label, value, zh, onChange }: {
  title: string; label: string; value: string; zh: boolean; onChange: (value: string) => void;
}) {
  const input = React.useRef<HTMLTextAreaElement>(null);
  const id = React.useId();
  const mark = (type: string) => {
    const field = input.current;
    if (!field) return;
    const next = markLyricsLine(value, field.selectionStart, type);
    onChange(next.text);
    requestAnimationFrame(() => {
      if (input.current !== field) return;
      field.focus({ preventScroll: true });
      field.setSelectionRange(next.caret, next.caret);
    });
  };
  return <div className="lyric-paste-field">
    <label htmlFor={id}>{title}</label>
    <div className="lyric-mark-buttons" role="group" aria-label={zh ? `標記${title}段落` : `Mark sections in ${title}`}>
      {(['Verse','Pre-Chorus','Chorus','Bridge'] as const).map((type, i) =>
        <button type="button" key={type} onPointerDown={e => e.preventDefault()} onClick={() => mark(type)}>
          {zh ? ['主歌','預副歌','副歌','橋段'][i] : type}
        </button>)}
    </div>
    <textarea id={id} ref={input} name={id} aria-label={label} value={value} onChange={e => onChange(e.target.value)}
      placeholder={'[Verse 1]\n' + (zh ? '第一句歌詞…' : 'First lyric line…')} className="min-h-48 w-full rounded-lg border border-stone-300 p-3 text-base font-normal"/>
  </div>;
}

// Bulk paste is a secondary workflow. Normal editing happens on LyricsSheet.
export default function LyricsDocEditor({ song, language, onChange }: LyricsDocEditorProps) {
  const zh = language === 'zh';
  const [translationLanguage, setTranslationLanguage] = React.useState(song.lyricsDoc?.translationLanguage ?? 'en');
  const translationName = lyricsLanguageName(translationLanguage, language);
  const [initialBody] = React.useState(() => updateLyricsBlocks(song.lyricsDoc, getLyricsBlocks(song.lyricsDoc)));
  const [chinese, setChinese] = React.useState(initialBody.chinese);
  const [english, setEnglish] = React.useState(initialBody.english ?? '');
  const [showEnglish, setShowEnglish] = React.useState(Boolean(english));
  const [applied, setApplied] = React.useState(false);
  return (
    <div className="lyric-paste-editor space-y-4 rounded-xl border border-stone-200 bg-white p-4 text-sm text-stone-700">
      <p>{zh ? '貼上歌詞，點選每段的第一行，再按「主歌」或「副歌」標記。' : 'Paste lyrics, then click the first line of each section and choose a heading.'}</p>
      <LyricsLanguagePicker value={translationLanguage} language={language} onChange={value => { setTranslationLanguage(value); setApplied(false); }} />
      <PasteLyricsField zh={zh} title={zh ? '中文歌詞' : 'Chinese lyrics'} label={zh ? '貼上中文歌詞' : 'Paste Chinese lyrics'} value={chinese}
        onChange={text => { setChinese(text); setApplied(false); }}/>
      <button type="button" aria-expanded={showEnglish} onClick={() => setShowEnglish(!showEnglish)} className="text-indigo-600">
        {showEnglish ? (zh ? `收起${translationName}對照` : `Hide ${translationName}`) : (zh ? `添加${translationName}對照` : `Add ${translationName} translation`)}
      </button>
      {showEnglish && <PasteLyricsField zh={zh} title={zh ? `${translationName}歌詞` : `${translationName} lyrics`}
        label={zh ? `貼上${translationName}歌詞` : `Paste ${translationName} lyrics`} value={english}
        onChange={text => { setEnglish(text); setApplied(false); }}/>}
      <details className="text-xs leading-relaxed text-stone-500">
        <summary className="cursor-pointer">{zh ? '格式與配對說明' : 'Formatting and pairing'}</summary>
        <p className="mt-2">{zh ? '段落標題使用 [Verse 1]、[Pre-Chorus]、[Chorus]、[Bridge] 等，放在歌詞上方。舊版數字與符號也能識別並轉成英文標題。兩種語言會優先依相同標題配對；未能確定的段落會提示檢查。套用會取代目前歌詞；標題能唯一對應的段落會保留演唱語言與分頁設定。' : 'Place headings such as [Verse 1], [Pre-Chorus], [Chorus] or [Bridge] above the lyrics. Old numbers and symbols are also recognized. Matching headings are paired first; uncertain pairs are flagged. Applying replaces the lyrics; uniquely matched headings retain sung language and page breaks.'}</p>
      </details>
      <button type="button" onClick={() => {
        const blocks = importLyrics(chinese, english, getLyricsBlocks(song.lyricsDoc));
        onChange({ ...song, lyricsDoc: { ...updateLyricsBlocks(song.lyricsDoc, blocks), sectionOrder: 'manual', translationLanguage, displayLanguage: blocks.some(block => block.singingLanguage || block.singingLineLanguages?.length) ? song.lyricsDoc?.displayLanguage : song.lyricsDoc?.displayLanguage === 'mixed' ? 'mixed' : english.trim() ? (chinese.trim() ? 'bilingual' : 'english') : 'chinese' } });
        setApplied(true);
      }} className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white">
        {zh ? '套用整首歌詞' : 'Apply lyrics'}
      </button>
      {applied && <p role="status" className="text-emerald-700">{zh ? '已套用，可在歌詞頁繼續編輯。' : 'Applied. Continue editing on the lyrics page.'}</p>}
    </div>
  );
}
