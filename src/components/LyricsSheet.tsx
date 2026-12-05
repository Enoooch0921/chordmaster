import SongTitle from './SongTitle';
import LyricsLanguagePicker from './LyricsLanguagePicker';
import { lyricsLanguageName } from '../utils/lyricsLanguages';
import { LYRICS_BOOK_FONT } from '../utils/lyricsBook';
import { formatLyricsForDisplay } from '../utils/lyricsDisplay';
import { getSectionColor } from '../utils/musicUtils';
import { getSectionBadgeStyle } from '../utils/sectionBadgeStyle';
import { getSongDisplayCredits } from '../lib/songCredits';
import React from 'react';
import { ChevronDown, ClipboardPaste, Ellipsis, GripVertical, ListMusic, Plus, SlidersHorizontal } from 'lucide-react';
import './LyricsSheetEditor.css';
import { useSetlistSongDrag } from '../hooks/useSetlistSongDrag';
import { splitVerse } from '../utils/lyricsSectionEditing';
import type { LyricsField } from '../utils/lyricsDocument';
import type { Song, AppLanguage, LyricsBlock } from '../types';
import { getLyricsBlocks, getLyricsFields, getLyricsPairLayout, mainLyricsLabel, getLyricsLanguage, newLyricsBlock, paginateLyrics, updateLyricsBlocks, type LyricsFragment, type LyricsLanguage, type LyricsPage } from '../utils/lyricsDocument';
import LyricsDocEditor from './LyricsDocEditor';
import { measureLyricsText, type LyricsTextRow } from '../utils/lyricsMeasurement';
import { pairLyricsLines, replaceLyricsLine } from '../utils/lyricsPairing';
import PairedLyrics from './PairedLyrics';
import { lyricsSectionLabel, sortLyricsSections, LYRICS_SECTION_NAMES, DEFAULT_LYRICS_FONT_SIZE, DEFAULT_LYRICS_LINE_HEIGHT, LYRICS_SECTION_HEADING_HEIGHT } from '../utils/lyricsSections';

interface LyricsSheetProps {
  setlistSongNumber?: number;
  song: Song;
  language: AppLanguage;
  onChange?: (song: Song) => void;
  reading?: boolean;
  onReadingChange?: (reading: boolean) => void;
  exportMode?: boolean;
  hideViewToggle?: boolean;
}
const buttonClass = 'rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm font-medium text-stone-700 hover:bg-indigo-50 disabled:opacity-35';
// One full-width character; keep Verse and unlabelled lyrics flush left.
const lyricsIndent = (marker: string, fontSize: number) => {
  const label = lyricsSectionLabel(marker);
  return label && !/^Verse(?:\s|$)/i.test(label) ? fontSize : 0;
};

export function InlineLyrics({ value, label, editable, onFocus, onFinish, editValue = value, onSplit, splitLabel }: {
  value: string; label: string; editable: boolean;
  onFocus: () => void; onFinish: (value: string) => void;
  editValue?: string; onSplit?: (draft: string, caret: number) => void; splitLabel?: string;
}) {
  const ref = React.useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = React.useState<string | null>(null);
  const initialCaret = React.useRef<number | null>(null);
  const resize = () => {
    if (!ref.current) return;
    ref.current.style.height = '0px';
    ref.current.style.height = `${ref.current.scrollHeight}px`;
  };
  React.useLayoutEffect(() => {
    resize();
    if (draft !== null && initialCaret.current !== null && ref.current) {
      ref.current.setSelectionRange(initialCaret.current, initialCaret.current);
      initialCaret.current = null;
    }
  }, [draft]);
  if (!editable) return <div className="lyrics-text">{value || '\u00a0'}</div>;
  return <div className="relative min-w-0">
    {draft === null ? (
      <button type="button" aria-label={label}
        onPointerDown={event => {
          if (document.activeElement instanceof HTMLTextAreaElement) event.preventDefault();
          const browserDocument = document as Document & { caretRangeFromPoint?: (x: number, y: number) => Range | null };
          const caret = browserDocument.caretRangeFromPoint?.(event.clientX, event.clientY);
          if (caret && event.currentTarget.contains(caret.startContainer)) {
            const prefix = document.createRange();
            prefix.selectNodeContents(event.currentTarget);
            prefix.setEnd(caret.startContainer, caret.startOffset);
            initialCaret.current = Math.min(value.length, prefix.toString().length);
          } else initialCaret.current = value.length;
        }}
        onClick={event => {
          event.currentTarget.focus({ preventScroll: true });
          if (initialCaret.current !== null && editValue !== value) initialCaret.current = formatLyricsForDisplay(editValue).offsets[initialCaret.current] ?? editValue.length;
          onFocus(); setDraft(editValue);
        }}
        className="lyrics-text block w-full cursor-text rounded text-left outline-none hover:bg-indigo-50/60 focus-visible:ring-2 focus-visible:ring-indigo-400">
        {value || <span data-preview-only-control className="text-stone-400">{label}</span>}
      </button>
    ) : (
      <div onBlur={event => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null) || !ref.current) return;
        onFinish(ref.current.value); setDraft(null);
      }}>
      <textarea ref={ref} autoFocus aria-label={label} value={draft} rows={1}
        className="lyrics-text block w-full resize-none overflow-hidden rounded bg-indigo-50/40 outline-none ring-2 ring-indigo-300"
        onChange={e => setDraft(e.target.value)}
        onKeyDown={e => {
          e.stopPropagation();
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'Escape') { e.preventDefault(); setDraft(null); onFinish(editValue); }
          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') e.currentTarget.blur();
        }}
      />
      {onSplit && <button type="button" className="lyric-split" onPointerDown={e => e.preventDefault()}
        onClick={() => { if (ref.current) { onSplit(ref.current.value, ref.current.selectionStart); setDraft(null); } }}>
        {splitLabel}
      </button>}
      </div>
    )}
  </div>;
}

export default function LyricsSheet({ song, setlistSongNumber, language, onChange, reading: controlledReading, onReadingChange, exportMode = false, hideViewToggle = false }: LyricsSheetProps) {
  const zh = language === 'zh';
  const doc = song.lyricsDoc;
  const translationName = lyricsLanguageName(doc?.translationLanguage, language);
  const blocks = React.useMemo(() => getLyricsBlocks(doc), [doc]);
  const formattedBlocks = React.useMemo(() => Object.fromEntries(blocks.map(block => [block.id, { chinese: formatLyricsForDisplay(block.chinese), english: formatLyricsForDisplay(block.english) }])), [blocks]);
  const [localReading, setLocalReading] = React.useState(() => typeof window !== 'undefined' && window.innerWidth < 640);
  const reading = !exportMode && (controlledReading ?? localReading);
  const [displayOverride, setDisplayOverride] = React.useState<LyricsLanguage>();
  const display = displayOverride ?? getLyricsLanguage(doc);
  const paired = display === 'bilingual' || display === 'mixed';
  const [fontOverride, setFontOverride] = React.useState<number>();
  const [lineOverride, setLineOverride] = React.useState<number>();
  const [readingFontSize, setReadingFontSize] = React.useState(24);
  const [readingLineHeight, setReadingLineHeight] = React.useState(DEFAULT_LYRICS_LINE_HEIGHT);
  const fontSize = reading ? readingFontSize : (fontOverride ?? doc?.fontSize ?? DEFAULT_LYRICS_FONT_SIZE);
  const lineHeight = reading ? readingLineHeight : (lineOverride ?? doc?.lineHeight ?? DEFAULT_LYRICS_LINE_HEIGHT);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState(false);
  const workspaceEditor = Boolean(reading && hideViewToggle && onChange);
  const [actionsId, setActionsId] = React.useState<string | null>(null);
  const sheetRoot = React.useRef<HTMLDivElement>(null);
  const addedBlock = React.useRef<string | null>(null);
  const outlineTitle = React.useId();
  const [displaySettings, setDisplaySettings] = React.useState(false);
  const displayId = React.useId();
  const [showImport, setShowImport] = React.useState(false);
  const [pairTarget, setPairTarget] = React.useState('');
  const measureRef = React.useRef<HTMLDivElement>(null);
  const headerRef = React.useRef<HTMLDivElement>(null);
  const [pages, setPages] = React.useState<LyricsPage[]>([{ columns: [[]] }]);
  const [textRows, setTextRows] = React.useState<Record<string, Partial<Record<'chinese' | 'english', LyricsTextRow[]>>>>({});
  const pairedBlocks = React.useMemo(() => Object.fromEntries(blocks.map(block => [block.id, pairLyricsLines({
    english: formattedBlocks[block.id].english.text, chinese: formattedBlocks[block.id].chinese.text,
  }, {}, 1, getLyricsPairLayout(block, display), { language: block.singingLanguage, lines: block.singingLineLanguages })])), [blocks, formattedBlocks, display]);
  const selected = blocks.find(block => block.id === selectedId);
  const selectedLabel = lyricsSectionLabel(selected?.marker ?? '');
  const selectedType = selectedLabel.replace(/ \d+$/, '');
  const nextVerse = Math.max(0, ...blocks.map(block => Number(lyricsSectionLabel(block.marker).match(/^Verse (\d+)$/)?.[1]) || 0)) + 1;
  const columnCount = display === 'bilingual' ? 1 : 2;
  const textWidth = (728 - 32) / 2;
  const orderedBlocks = React.useMemo(() => sortLyricsSections(blocks, doc?.sectionOrder), [blocks, doc?.sectionOrder]);
  const visibleBlocks = orderedBlocks.filter(block => onChange || getLyricsFields(block, display).some(field => block[field].trim()));
  const { version: source, translator } = getSongDisplayCredits(song);

  const save = (next: LyricsBlock[], manual = false) => {
    const lyricsDoc = updateLyricsBlocks(doc, next);
    if (manual) lyricsDoc.sectionOrder = 'manual';
    onChange?.({ ...song, lyricsDoc });
  };
  const patchSelected = (patch: Partial<LyricsBlock>) => save(blocks.map(block => block.id === selectedId ? { ...block, ...patch } : block));
  const selectBlock = (id: string) => { setSelectedId(id); setPairTarget(''); };
  const moveBlock = (id: string, target: string) => {
    const from = orderedBlocks.findIndex(block => block.id === id);
    const to = orderedBlocks.findIndex(block => block.id === target);
    if (from < 0 || to < 0 || from === to) return;
    const next = [...orderedBlocks];
    next.splice(to, 0, ...next.splice(from, 1));
    save(next, true);
    selectBlock(id);
  };
  const drag = useSetlistSongDrag({ enabled: workspaceEditor, scopeKey: outlineTitle, items: orderedBlocks, onMove: moveBlock,
    rowAttribute: 'data-lyrics-block', scrollSelector: '.slw-scroll-edit' });
  const splitAt = (block: LyricsBlock, field: LyricsField, draft: string, caret: number, lineIndex?: number) => {
    const next = splitVerse(orderedBlocks, block, field, draft, caret, lineIndex);
    addedBlock.current = next.id;
    setEditing(false);
    setActionsId(null);
    save(next.blocks, true);
    selectBlock(next.id);
  };
  const jumpToBlock = (id: string) => {
    const node = Array.from(sheetRoot.current?.querySelectorAll<HTMLElement>('[data-lyrics-block]') ?? [])
      .find(item => item.dataset.lyricsBlock === id);
    if (!node) return;
    selectBlock(id);
    node.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    node.querySelector<HTMLButtonElement>('button.lyrics-text')?.focus({ preventScroll: true });
  };
  const addBlock = () => {
    const block = { ...newLyricsBlock(), marker: `Verse ${nextVerse}` };
    if (workspaceEditor) addedBlock.current = block.id;
    const index = selected ? orderedBlocks.indexOf(selected) + 1 : orderedBlocks.length;
    const next = [...orderedBlocks];
    next.splice(index, 0, block);
    save(next, true);
    selectBlock(block.id);
  };
  React.useLayoutEffect(() => {
    if (!addedBlock.current || !blocks.some(block => block.id === addedBlock.current)) return;
    jumpToBlock(addedBlock.current);
    addedBlock.current = null;
  }, [blocks]);
  const setDisplay = (value: LyricsLanguage) => {
    if (onChange) onChange({ ...song, lyricsDoc: { ...doc, chinese: doc?.chinese ?? '', displayLanguage: value } });
    else setDisplayOverride(value);
  };
  const setSetting = (field: 'fontSize' | 'lineHeight', value: number) => {
    if (reading) {
      if (field === 'fontSize') setReadingFontSize(value); else setReadingLineHeight(value);
      return;
    }
    if (onChange) onChange({ ...song, lyricsDoc: { ...doc, chinese: doc?.chinese ?? '', [field]: value } });
    else if (field === 'fontSize') setFontOverride(value);
    else setLineOverride(value);
  };

  React.useLayoutEffect(() => {
    if (reading || editing) return;
    const measure = () => {
      const root = measureRef.current;
      if (!root) return;
      const nextRows: typeof textRows = {};
      const measured = visibleBlocks.map(block => {
        const node = Array.from(root.children).find(child => (child as HTMLElement).dataset.measureBlock === block.id);
        const fields = getLyricsFields(block, display);
        const rows = Object.fromEntries(fields.map(field => [field, measureLyricsText(node?.querySelector(`[data-field="${field}"]`), formattedBlocks[block.id][field].text, fontSize * lineHeight)])) as Partial<Record<'chinese' | 'english', LyricsTextRow[]>>;
        nextRows[block.id] = rows;
        const pairLayout = getLyricsPairLayout(block, display);
        const heights = paired || pairLayout === 'sung'
          ? pairLyricsLines({ english: formattedBlocks[block.id].english.text, chinese: formattedBlocks[block.id].chinese.text }, rows, fontSize * lineHeight, pairLayout, { language: block.singingLanguage, lines: block.singingLineLanguages }).map(pair => pair.height)
          : (rows[fields[0]] ?? []).map(row => row.height);
        return { id: block.id, heights, pageBreakBefore: block.pageBreakBefore, headingHeight: block.marker ? LYRICS_SECTION_HEADING_HEIGHT : 0 };
      });
      setTextRows(current => JSON.stringify(current) === JSON.stringify(nextRows) ? current : nextRows);
      const capacity = 1123 - 64 - (headerRef.current?.offsetHeight || 85) - 52;
      const next = paginateLyrics(measured, Math.max(100, capacity), columnCount);
      setPages(current => JSON.stringify(current) === JSON.stringify(next) ? current : next);
    };
    measure();
    let disposed = false;
    document.fonts?.ready.then(() => { if (!disposed) measure(); });
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (measureRef.current) observer?.observe(measureRef.current);
    return () => { disposed = true; observer?.disconnect(); };
  }, [blocks, display, fontSize, lineHeight, reading, editing, song.title, setlistSongNumber, source, translator, Boolean(onChange)]);

  const header = (measure = false) => <div ref={measure ? headerRef : undefined} data-editor-song-heading={workspaceEditor || undefined} className="mb-5 border-b-2 border-stone-800 pb-3">
    <h1 className="break-words text-3xl font-bold tracking-tight">{workspaceEditor ? <SongTitle title={song.title}/> : <>{setlistSongNumber ? `${setlistSongNumber}. ` : ''}《<SongTitle title={song.title}/>》</>}</h1>
    {(source || translator) && <div className="mt-2 text-sm leading-5 text-stone-500">
      {source && <div>{zh ? '出處' : 'Source'}：{source}</div>}
      {translator && <div>{zh ? '翻譯' : 'Translation'}：{translator}</div>}
    </div>}
  </div>;

  const sectionActions = onChange && selected && <div className="lyric-section-actions flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3" role="toolbar" aria-label={zh ? '段落操作' : 'Section actions'}>
        <label>{zh ? '段落類型' : 'Type'}<select aria-label={zh ? '段落類型' : 'Section type'} className={buttonClass} value={selectedType} onChange={e => {
          const marker = e.target.value === 'Verse' ? `Verse ${nextVerse}` : e.target.value;
          patchSelected({ marker });
        }}>
          <option value="">{zh ? '無標題' : 'No heading'}</option>
          {LYRICS_SECTION_NAMES.map(name => <option key={name} value={name}>{name}</option>)}
          {selectedType && !LYRICS_SECTION_NAMES.some(name => name === selectedType) && <option value={selectedType}>{selectedType}</option>}
        </select></label>
        <label className="flex items-center gap-2 text-sm">{zh ? '演唱語言' : 'Sung language'}<select aria-label={zh ? '段落演唱語言' : 'Section sung language'} className={buttonClass} value={selected.singingLineLanguages?.length ? 'lines' : selected.singingLanguage ?? ''} onChange={e => patchSelected({ singingLanguage: (e.target.value || undefined) as LyricsBlock['singingLanguage'], singingLineLanguages: undefined })}>
          {selected.singingLineLanguages?.length ? <option value="lines" disabled>{zh ? '依原稿逐句' : 'Per source sentence'}</option> : null}
          <option value="">{zh ? '依顯示設定' : 'Follow display'}</option><option value="chinese" disabled={!selected.chinese.trim()}>{zh ? '中文' : 'Chinese'}</option><option value="english" disabled={!selected.english.trim()}>{translationName}</option>
        </select></label>
        <label>{zh ? '名稱' : 'Name'}<input aria-label={zh ? '段落名稱' : 'Section heading'} value={selectedLabel} onChange={e => patchSelected({ marker: e.target.value })} className="w-40 rounded-lg border border-stone-200 px-2 py-2 text-sm" /></label>
        <div className="lyric-section-commands">
        {([-1, 1] as const).map(direction => {
          const neighbor = orderedBlocks[orderedBlocks.indexOf(selected) + direction];
          return <button key={direction} type="button" className={buttonClass} disabled={!neighbor} onClick={() => {
            if (neighbor) moveBlock(selected.id, neighbor.id);
          }}>{direction < 0 ? (zh ? '上移' : 'Move up') : (zh ? '下移' : 'Move down')}</button>;
        })}
        <button type="button" className={buttonClass} onClick={() => { const copy = { ...selected, id: crypto.randomUUID(), pageBreakBefore: false }; const next = [...orderedBlocks]; next.splice(next.indexOf(selected) + 1, 0, copy); save(next, true); selectBlock(copy.id); }}>{zh ? '複製段落' : 'Duplicate'}</button>
        <button type="button" className={buttonClass} aria-pressed={Boolean(selected.pageBreakBefore)} onClick={() => patchSelected({ pageBreakBefore: !selected.pageBreakBefore })}>{selected.pageBreakBefore ? (zh ? '取消分頁' : 'Remove page break') : (zh ? '段前分頁' : 'Page break before')}</button>
        <button type="button" className={buttonClass} onClick={() => { save(blocks.filter(block => block.id !== selected.id)); setSelectedId(null); }}>{zh ? '刪除段落' : 'Delete section'}</button>
        </div>
      </div>;

  const renderFragment = (fragment: LyricsFragment) => {
    const block = blocks.find(candidate => candidate.id === fragment.blockId);
    if (!block) return null;
    const fields = getLyricsFields(block, display);
    const pairLayout = getLyricsPairLayout(block, display);
    const headingLabel = lyricsSectionLabel(block.marker);
    const headingStyle = getSectionBadgeStyle(getSectionColor(headingLabel).accent);
    const headingClass = "inline-flex h-[18px] items-center rounded-sm border px-1.5 text-left leading-4";
    return <div key={`${block.id}-${fragment.start}`} data-lyrics-block={block.id} data-edit-selected={workspaceEditor && (selectedId ?? visibleBlocks[0]?.id) === block.id || undefined}
      className={`lyrics-section relative mb-4 ${selectedId === block.id && onChange && !exportMode ? 'rounded outline outline-1 outline-offset-4 outline-indigo-200' : ''}`}
      style={{ display: 'grid', gridTemplateColumns: display === 'bilingual' ? '1fr 1fr' : '1fr', columnGap: 32, rowGap: 0 }}>
      {workspaceEditor ? <div className="lyric-block-heading">
        <button type="button" className="lyric-drag-handle" aria-label={`${zh ? '調整段落順序' : 'Reorder section'} ${headingLabel}`}
          title={zh ? '上下拖曳段落，觸控時先長按' : 'Drag to reorder. On touchscreens, press and hold.'} onPointerDown={event => drag.onPointerDown(event, block.id)}
          onClick={() => { selectBlock(block.id); setActionsId(block.id); }}><GripVertical size={16} aria-hidden="true"/></button>
        <h2><span className="lyric-section-dot" style={{ backgroundColor: headingStyle.color }} />{headingLabel || (zh ? '無標題' : 'Untitled')}</h2>
        <button type="button" className="lyric-block-tools" aria-label={`${zh ? '段落操作' : 'Section actions'} ${headingLabel}`.trim()}
          aria-expanded={actionsId === block.id && selectedId === block.id}
          onPointerDown={event => { if (editing && event.button === 0) event.preventDefault(); }}
          onClick={event => {
            // Finish the inline draft after the tap lands. On a scrolled phone,
            // closing its textarea at pointer-down moves the menu out from under the finger.
            event.currentTarget.focus({ preventScroll: true });
            selectBlock(block.id);
            setActionsId(actionsId === block.id && selectedId === block.id ? null : block.id);
          }}>
          <Ellipsis size={18} aria-hidden="true"/>
        </button>
      </div> : headingLabel && <h2 className="col-span-full mb-1 flex items-start text-sm font-bold leading-[18px] tracking-wide">
        {onChange && !exportMode ? <button type="button" aria-label={`${zh ? '段落操作' : 'Section actions'} ${headingLabel}`} onClick={() => selectBlock(block.id)} className={`${headingClass} hover:brightness-95 focus-visible:outline-indigo-500`} style={headingStyle}>{headingLabel}{fragment.continued ? ' (cont.)' : ''}</button> : <span className={headingClass} style={headingStyle}>{headingLabel}{fragment.continued ? ' (cont.)' : ''}</span>}
      </h2>}
      {onChange && !exportMode && block.needsPairingReview && !fragment.continued && <button type="button" data-preview-only-control onClick={() => { selectBlock(block.id); setActionsId(block.id); }} className="absolute -top-3 right-0 rounded bg-amber-100 px-1.5 text-[10px] leading-4 text-amber-900">{zh ? '待配對' : 'Review pairing'}</button>}
      {workspaceEditor && actionsId === block.id && selectedId === block.id && sectionActions}
      {paired || pairLayout === 'sung' ? <PairedLyrics pairs={pairedBlocks[block.id]} start={reading ? 0 : fragment.start} end={reading ? pairedBlocks[block.id].length : fragment.end} layout={pairLayout} primaryField={block.singingLanguage} lineLanguages={block.singingLineLanguages}
        gap={32} indent={lyricsIndent(block.marker, fontSize)} renderLine={(field, line, index) => {
          const formatted = formattedBlocks[block.id][field];
          const value = formatted.text.slice(line.start, line.end);
          const label = zh ? `${field === 'chinese' ? '中文' : translationName}歌詞${headingLabel ? ` ${headingLabel}` : ''}` : `${field === 'chinese' ? 'Chinese' : translationName} lyrics ${headingLabel}`;
          const sourceLine = block[field].split(/\r\n|\r|\n/)[index] ?? '';
          return <InlineLyrics value={value} editValue={workspaceEditor ? sourceLine : value}
            onSplit={workspaceEditor ? (draft, caret) => splitAt(block, field, draft, caret, index) : undefined}
            splitLabel={zh ? '從游標拆出新主歌' : 'Split verse at cursor'} label={pairedBlocks[block.id].length > 1 ? `${label} · ${zh ? '第' : 'Line '}${index + 1}${zh ? '行' : ''}` : label}
            editable={Boolean(onChange) && !exportMode}
            onFocus={() => { selectBlock(block.id); setActionsId(null); setEditing(true); }}
            onFinish={text => {
              setEditing(false);
              if (text === (workspaceEditor ? sourceLine : value)) return;
              const nextText = replaceLyricsLine(block[field], index, text);
              save(blocks.map(candidate => candidate.id === block.id ? { ...candidate, [field]: nextText } : candidate));
            }} />;
        }} /> : fields.map(field => {
        const formatted = formattedBlocks[block.id][field];
        const rows = textRows[block.id]?.[field] ?? [];
        const startOffset = reading ? 0 : (rows[fragment.start]?.start ?? formatted.text.length);
        const endOffset = reading ? formatted.text.length : (rows[Math.min(fragment.end, rows.length) - 1]?.end ?? formatted.text.length);
        const raw = formatted.text.slice(startOffset, endOffset);
        const trailingSeparator = !reading && raw.endsWith('\n') && endOffset < formatted.text.length ? '\n' : '';
        const value = trailingSeparator ? raw.slice(0, -1) : raw;
        const label = zh ? `${field === 'chinese' ? '中文' : translationName}歌詞${headingLabel ? ` ${headingLabel}` : ''}` : `${field === 'chinese' ? 'Chinese' : translationName} lyrics ${headingLabel}`;
        return <div key={field} className="min-w-0" style={{ paddingLeft: lyricsIndent(block.marker, fontSize) }}>
          <div className="min-w-0">
            <InlineLyrics value={value} editValue={workspaceEditor ? block[field] : value} label={label}
              splitLabel={zh ? '從游標拆出新主歌' : 'Split verse at cursor'}
              onSplit={workspaceEditor ? (draft, caret) => splitAt(block, field, draft, caret) : undefined} editable={Boolean(onChange) && !exportMode}
              onFocus={() => { selectBlock(block.id); setActionsId(null); setEditing(true); }}
              onFinish={text => {
                setEditing(false);
                if (text === (workspaceEditor ? block[field] : value)) return;
                const nextText = workspaceEditor ? text : block[field].slice(0, formatted.offsets[startOffset]) + text.replace(/\r\n?/g, '\n') + trailingSeparator + block[field].slice(formatted.offsets[endOffset]);
                save(blocks.map(candidate => candidate.id === block.id ? { ...candidate, [field]: nextText } : candidate));
              }} />
          </div>
        </div>;
      })}
    </div>;
  };

  const readingPages: LyricsPage[] = [{ columns: [visibleBlocks.map(block => ({ blockId: block.id, start: 0, end: Math.max(block.chinese.split('\n').length, block.english.split('\n').length), continued: false }))] }];

  const displayFields = <>
        <label className="lyric-display-language">{zh ? '顯示語言' : 'Display language'}<select aria-label={zh ? '歌詞語言' : 'Lyrics language'} value={display} onChange={e => setDisplay(e.target.value as LyricsLanguage)} className={buttonClass}>
          <option value="chinese">{mainLyricsLabel(blocks, language)}</option><option value="english">{translationName}</option><option value="bilingual">{zh ? `中文／${translationName}對照` : 'Bilingual'}</option><option value="mixed">{zh ? `中文／${translationName}混合（逐行）` : `Chinese / ${translationName} (alternating lines)`}</option>
        </select></label>
        <label className="flex items-center gap-2 text-sm">{zh ? '字級' : 'Size'}<select aria-label={zh ? '歌詞字級' : 'Lyrics font size'} value={fontSize} onChange={e => setSetting('fontSize', Number(e.target.value))} className={buttonClass}>
          {Array.from(new Set([14, 16, 18, DEFAULT_LYRICS_FONT_SIZE, 20, 24, 28, 32, fontSize])).sort((a, b) => a - b).map(size => <option key={size} value={size}>{reading ? `${Math.round(size * 10) / 10} px` : `${Math.round(size * 0.75 * 10) / 10} pt`}</option>)}
        </select></label>
        <label className="flex items-center gap-2 text-sm">{zh ? '行距' : 'Spacing'}<select aria-label={zh ? '歌詞行距' : 'Lyrics line spacing'} value={lineHeight} onChange={e => setSetting('lineHeight', Number(e.target.value))} className={buttonClass}>
          {Array.from(new Set([1.4, DEFAULT_LYRICS_LINE_HEIGHT, 1.65, 2, lineHeight])).sort((a, b) => a - b).map(size => <option key={size} value={size}>{Math.round(size * 100) / 100}</option>)}
        </select></label>
  </>;
  const translationPicker = onChange && <LyricsLanguagePicker value={doc?.translationLanguage} language={language} onChange={translationLanguage => onChange({ ...song, lyricsDoc: { ...doc, chinese: doc?.chinese ?? '', translationLanguage } })} />;
  const pasteEditor = showImport && onChange && <LyricsDocEditor key={`${song.title}-${showImport}`} song={song} language={language} onChange={next => { onChange(next); setShowImport(false); }} />;
  const pairing = onChange && (blocks.some(block => block.needsPairingReview) || (selected && paired)) && <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900" role="status">
        <p>{blocks.some(block => block.needsPairingReview) ? (zh ? `標示「待配對」的段落需要確認。選擇對應中文段落即可移動${translationName}；若已有對照歌詞，會互換並保留兩份內容。` : `Sections marked for review need pairing. Choose the matching Chinese section to move its ${translationName}. Existing translations will be swapped without losing text.`) : (zh ? `雙語已按段落配對。需要調整時可在此交換${translationName}。` : 'Translations are paired by section. You can swap them here.')}</p>
        {selected && <div className="mt-2 flex flex-wrap gap-2">
          {selected.english && <><select aria-label={zh ? `${translationName}配對至` : `Pair ${translationName} with`} className={buttonClass} value={pairTarget} onChange={e => setPairTarget(e.target.value)}>
            <option value="">{zh ? '選擇對應中文段落' : 'Choose Chinese section'}</option>
            {blocks.filter(block => block.id !== selected.id && block.chinese).map((block, index) => <option key={block.id} value={block.id}>{block.marker || index + 1} {block.chinese.slice(0, 24)}</option>)}
          </select><button type="button" className={buttonClass} disabled={!pairTarget} onClick={() => {
            save(blocks.map(block => block.id === pairTarget ? { ...block, english: selected.english, needsPairingReview: false } : block.id === selected.id ? { ...block, english: blocks.find(candidate => candidate.id === pairTarget)?.english ?? '', needsPairingReview: Boolean(block.chinese) } : block).filter(block => block.id !== selected.id || Boolean(block.chinese || block.english)));
            selectBlock(pairTarget);
          }}>{zh ? `配對／交換${translationName}` : `Pair / swap ${translationName}`}</button></>}
          <button type="button" className={buttonClass} onClick={() => patchSelected({ needsPairingReview: false })}>{zh ? '確認此段配對' : 'Confirm section pairing'}</button>
        </div>}
      </div>;
  const currentBlockId = selected?.id ?? visibleBlocks[0]?.id ?? '';

  return <div ref={sheetRoot} data-lyrics-editor={workspaceEditor || undefined} className="lyrics-sheet flex flex-col gap-6 text-stone-900" data-preview-suppress-pan="true" style={{ fontFamily: LYRICS_BOOK_FONT }}>
    {workspaceEditor ? <>
      <div className="lyric-edit-tools" data-preview-only-control>
        <div className="lyric-edit-toolbar">
          <button type="button" className="lyric-add" onClick={addBlock}><Plus size={16} aria-hidden="true"/>{zh ? '新增段落' : 'Add section'}</button>
          <button type="button" aria-expanded={showImport} onClick={() => setShowImport(!showImport)}><ClipboardPaste size={16} aria-hidden="true"/>{zh ? '整首貼上' : 'Paste lyrics'}</button>
          <button type="button" className="lyric-display-trigger" aria-expanded={displaySettings} aria-controls={displayId} onClick={() => setDisplaySettings(!displaySettings)}>
            <SlidersHorizontal size={16} aria-hidden="true"/>{zh ? '顯示設定' : 'Display'}<ChevronDown size={13} className="ui-motion-chevron" aria-hidden="true"/>
          </button>
        </div>
        <div className="lyric-settings-fields" id={displayId} hidden={!displaySettings}>{displayFields}{translationPicker}
          <button type="button" onClick={() => setDisplay('bilingual')}>{zh ? `添加${translationName}對照` : `Add ${translationName} translation`}</button>
        </div>
        {pasteEditor}{(blocks.some(block => block.needsPairingReview) || displaySettings) && pairing}
      </div>
      {visibleBlocks.length > 0 && <nav className="lyric-outline" data-preview-only-control aria-labelledby={outlineTitle}>
        <h2 id={outlineTitle}><ListMusic size={16} aria-hidden="true"/>{zh ? '段落' : 'Sections'}</h2>
        <div className="lyric-outline-list">{visibleBlocks.map((block, index) => <button key={block.id} type="button" aria-current={block.id === currentBlockId ? 'location' : undefined}
          onClick={() => jumpToBlock(block.id)}>{lyricsSectionLabel(block.marker) || `${zh ? '段落' : 'Section'} ${index + 1}`}</button>)}</div>
        <select aria-label={zh ? '跳到段落' : 'Jump to section'} value={currentBlockId} onChange={e => jumpToBlock(e.target.value)}>
          {visibleBlocks.map((block, index) => <option key={block.id} value={block.id}>{lyricsSectionLabel(block.marker) || `${zh ? '段落' : 'Section'} ${index + 1}`}</option>)}
        </select>
      </nav>}
    </> : !exportMode && <div data-preview-only-control className="z-20 space-y-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm" style={{ fontFamily: 'var(--font-sans)' }}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-auto text-sm font-semibold">{zh ? '歌詞' : 'Lyrics'}</span>
        {!hideViewToggle && <button type="button" className={buttonClass} aria-pressed={reading} onClick={() => {
          const next = !reading;
          if (onReadingChange) onReadingChange(next); else setLocalReading(next);
        }}>{reading ? (zh ? '切換 A4 排版' : 'A4 layout') : (zh ? '大字閱讀' : 'Reading view')}</button>}
        {displayFields}
      </div>
      {onChange && <div className="flex flex-wrap items-center gap-2">
        {translationPicker}
        <button type="button" className={buttonClass} onClick={addBlock}>{zh ? '＋ 新增段落' : '+ Add section'}</button>
        <button type="button" className={buttonClass} onClick={() => setDisplay('bilingual')}>{zh ? `添加${translationName}對照` : `Add ${translationName} translation`}</button>
        <button type="button" className={buttonClass} aria-expanded={showImport} onClick={() => setShowImport(!showImport)}>{zh ? '整首貼上' : 'Paste whole song'}</button>
        <p className="text-xs text-stone-500">{zh ? '點選歌詞編輯 · Esc 取消' : 'Click lyrics to edit · Esc to cancel'}</p>
      </div>}

      {pasteEditor}
      {sectionActions}
      {pairing}

    </div>}

    {!reading && <div ref={measureRef} aria-hidden="true" data-preview-only-control style={{ position: 'absolute', visibility: 'hidden', pointerEvents: 'none', width: 728, height: 0, overflow: 'hidden', fontSize, lineHeight, left: -10000, top: 0 }}>
      {header(true)}
      {visibleBlocks.map(block => <div key={block.id} data-measure-block={block.id}>
        {getLyricsFields(block, display).map(field => <div key={field} data-field={field} style={{ width: textWidth - lyricsIndent(block.marker, fontSize) }}>
          {formattedBlocks[block.id][field].text.split('\n').map((line, index) => <div key={index} data-line={index} className="lyrics-text">{line || '\u00a0'}</div>)}
        </div>)}
      </div>)}
    </div>}

    {(reading ? readingPages : pages).map((page, index, all) => <div key={index}
      data-lyrics-reading={reading ? true : undefined} data-print-page={!reading ? true : undefined} data-export-page-index={index + 1} data-export-page-total={all.length} data-export-song-title={song.title}
      className={`lyrics-page relative mx-auto flex w-full flex-col border border-stone-100 bg-white text-stone-900 shadow-sm ${reading ? 'rounded-xl p-5 sm:p-8' : 'p-8'}`}
      style={{ minHeight: reading ? undefined : 1123, width: reading ? '100%' : 794, maxWidth: '100%', fontSize, lineHeight }}>
      {header()}
      {visibleBlocks.length === 0 ? <div className="py-20 text-center text-base text-stone-400">{onChange ? (zh ? '新增段落或整首貼上，開始編輯歌詞。' : 'Add a section or paste a song to begin.') : (zh ? '尚無此語言的歌詞。' : 'No lyrics in this language yet.')}</div> :
        <div className="grid flex-1 content-start gap-x-8" style={{ gridTemplateColumns: `repeat(${reading ? 1 : columnCount}, minmax(0, 1fr))` }}>
          {page.columns.map((column, columnIndex) => <div key={columnIndex}>{column.map(renderFragment)}</div>)}
        </div>}
      {!reading && <div className="mt-4 text-right text-xs text-stone-400">{index + 1} / {all.length}</div>}
    </div>)}
  </div>;
}
