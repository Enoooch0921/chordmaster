import React from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronRight, SlidersHorizontal, Undo2 } from 'lucide-react';
import type { ChartLyrics, ChartLyricSection, ChartLyricCuts, Song } from '../types';
import { chartLyricBlocks, chartLyricLabel, chartPairing, copyLyricCuts, lyricDelay, lyricPlan, moveLyricStart, setLyricDelay, skipLyricBar } from '../utils/chartLyrics';
import { getSongTimeSignatureStates } from '../lib/songEditing';
import { CompactToggleSwitch } from './SetlistCompactControls';
import './ChartLyricsSettings.css';

type Props = { song: Song; zh: boolean; onChange: (settings: ChartLyrics) => void; direct?: boolean; undoSlot?: HTMLElement | null };

export default function ChartLyricsSettings(props: Props) {
  const { song, zh, onChange } = props;
  const [open, setOpen] = React.useState(false);
  const enabled = song.chartLyrics?.enabled === true;
  const toggle = <div className="song-info-map-visibility">
      <CompactToggleSwitch label={zh ? '顯示歌詞' : 'Show lyrics'} size="sm" checked={enabled}
        onChange={value => onChange({ ...song.chartLyrics, enabled: value })} />
    </div>;
  return <div className="chart-lyric-settings" data-direct={props.direct || undefined}>
    {!props.direct && toggle}
    {!props.direct &&
      <button type="button" className="chart-pair-open" aria-expanded={open} onClick={() => setOpen(!open)}>
        {zh ? '歌詞配對' : 'Pair lyrics'}<ChevronRight size={17} aria-hidden="true" />
      </button>}
    {(props.direct || open) && <PairEditor {...props} />}
    {props.direct && toggle}
  </div>;
}

function PairEditor({ song, zh, onChange, undoSlot }: Props) {
  const blocks = React.useMemo(() => chartLyricBlocks(song), [song.lyricsDoc]);
  const meters = React.useMemo(() => getSongTimeSignatureStates(song).barActiveTimeSignatures, [song.sections, song.timeSignature]);
  const sections = React.useMemo(() => song.sections.map((_, index) => chartPairing(song, index, blocks)), [song, blocks]);
  const [sectionIndex, selectSection] = React.useState(() => Math.max(0, sections.findIndex(pair => pair.matches.length && pair.measures.length)));
  const [blockId, selectBlock] = React.useState('');
  const [measure, selectMeasure] = React.useState(0);
  const [history, setHistory] = React.useState<ChartLyrics[]>([]);
  const [moveRow, setMoveRow] = React.useState(false);
  const [configure, setConfigure] = React.useState(false);
  const pair = sections[sectionIndex] ?? sections[0];
  const t = (chinese: string, english: string) => zh ? chinese : english;
  if (!blocks.length) return <p>{t('請先在「歌詞」錄入歌詞並標記段落。', 'Add lyrics and section headings in Lyrics first.')}</p>;
  if (!pair) return <p>{t('請先加入和弦段落。', 'Add chart sections first.')}</p>;
  const { settings, matches, measures } = pair;
  const block = matches.find(item => item.id === blockId) ?? matches[0];
  const plan = block && measures.length ? lyricPlan(pair, block) : null;
  const active = Math.min(measure, measures.length - 1);
  const current = measures[active];
  const beatsAt = (index: number) => parseInt(meters[sectionIndex]?.[index], 10) || 4;
  const beats = current ? beatsAt(current.index) : 4;
  const singing = !!plan?.cells[active]?.text;
  const delay = singing ? lyricDelay(plan.cells[active].delay, beats) : 0;
  const beatName = (value: number) => t(`第 ${Math.floor(value)+1} 拍${value % 1 ? '後半' : ''}`, `Beat ${Math.floor(value)+1}${value % 1 ? ' &' : ''}`);
  const lastSingingBar = plan && plan.cells.filter(cell => cell.text).length <= 1;
  const wide = (text: string) => Array.from(text).reduce((n, c) => n + (c.charCodeAt(0) < 128 ? 0.65 : 1), 0);
  const crowded = plan?.cells.flatMap(({ index, text, pickup, delay }, i) => {
    const bar = pair.section.bars[index];
    const narrow = bar.sharePreviousBarWidth || pair.section.bars[index + 1]?.sharePreviousBarWidth;
    const capacity = (narrow ? 3 : bar.repeatStart || bar.repeatEnd ? 6 : 7) - (narrow ? 4 : 8.6) * lyricDelay(delay, beatsAt(index)) / beatsAt(index);
    return wide(pickup) > 2.8 || (text && wide(text) > capacity) ? [i + 1] : [];
  });
  const config = song.chartLyrics ?? { enabled: false };
  const change = (patch: Partial<ChartLyricSection>) => {
    setHistory(previous => [...previous.slice(-19), config]);
    const rest = Array.isArray(config.sections) ? config.sections.filter(s => s?.sectionId !== pair.id) : [];
    onChange({ ...config, sections: [...rest, { ...settings, sectionId: pair.id, ...patch }] });
  };
  const saveCut = (cut?: ChartLyricCuts) => {
    const cuts = Array.isArray(settings?.cuts) ? settings.cuts.filter(c => c?.blockId !== block.id) : [];
    change({ cuts: cut ? [...cuts, cut] : cuts });
    setMoveRow(false);
  };
  const setBlock = (id: string) => { selectBlock(id); selectMeasure(0); setMoveRow(false); };
  const name = (item: typeof block) => item.label;
  const undo = <button type="button" className="chart-pair-undo" aria-label={t('復原', 'Undo')} title={t('復原', 'Undo')}
    disabled={!history.length} onClick={() => {
      onChange({ ...history[history.length - 1], enabled: config.enabled }); setHistory(history.slice(0,-1)); setMoveRow(false);
    }}><Undo2 size={20} aria-hidden="true" /></button>;
  const titles = sections.map(item => chartLyricLabel(item.section.title) || t('未命名', 'Untitled'));
  return <div className="chart-pair-editor">
    <div className="chart-pair-toolbar">
    <label className="chart-pair-section"><span>{titles[sectionIndex] ?? titles[0]}</span><ChevronDown size={18} aria-hidden="true" />
      <select aria-label={t('和弦段落', 'Chart section')} value={sectionIndex} onChange={event => { selectSection(Number(event.target.value)); setBlock(''); }}>
        {titles.map((title, index) => <option key={index} value={index}>{titles.indexOf(title) === titles.lastIndexOf(title) ? title : `${index+1}. ${title}`}</option>)}
      </select>
    </label>
    {undoSlot ? createPortal(undo, undoSlot) : undo}
    <button type="button" className="chart-pair-config" aria-expanded={configure} onClick={() => setConfigure(!configure)}>
      <SlidersHorizontal size={16} aria-hidden="true" />{t('配對設定', 'Pairing settings')}
    </button></div>
    {configure && <div className="chart-pair-options">
    <fieldset><legend>{t('配對歌詞段落（可複選）', 'Lyrics sections (select any)')}</legend>
      <div className="chart-pair-actions">{blocks.map(item => {
        const checked = matches.includes(item);
        return <label key={item.id} title={item.text}><input type="checkbox" checked={checked} onChange={() => {
          const ids = matches.map(b => b.id);
          const blockIds = checked ? ids.filter(id => id !== item.id) : [...ids, item.id];
          change({ blockIds, selectedId: blockIds.includes(settings?.selectedId ?? '') ? settings?.selectedId : undefined });
          setBlock(checked ? '' : item.id);
        }} />{name(item)}</label>;
      })}</div>
    </fieldset>
    {matches.length > 1 && <label>{t('譜上顯示', 'Show on chart')}
      <select value={settings?.selectedId ?? ''} onChange={event => change({ selectedId: event.target.value || undefined })}>
        <option value="">{t('自動（最多兩段並排）', 'Auto (up to two verses)')}</option>
        {matches.map(item => <option key={item.id} value={item.id}>{name(item)}</option>)}
      </select>
    </label>}
    <div className="chart-pair-actions">
      <button type="button" onClick={() => { change({ blockIds: undefined, selectedId: undefined }); setBlock(''); }}>
        {t('自動配對此段', 'Auto-pair section')}
      </button>
      {plan && <button type="button" onClick={() => saveCut()} disabled={!plan.manual && !plan.outdated}>{t('重設此段切分', 'Reset splits')}</button>}
      {plan && block !== matches[0] && !plan.manual && <button type="button" onClick={() => saveCut(copyLyricCuts(lyricPlan(pair, matches[0]), plan, measures))}>
        {t('沿用第一段切分', 'Copy first verse splits')}
      </button>}
    </div></div>}
    {matches.length > 2 && !settings?.selectedId && <p>{t('譜上可並排兩段，請從「配對設定」切換其他段。', 'Only two verses fit. Choose another in Pairing settings.')}</p>}
    {!measures.length ? <p>{t('這段沒有可配對的小節。', 'No measured bars in this section.')}</p>
      : !plan ? <p>{t('這段只顯示和弦。可從「配對設定」加入歌詞。', 'Chords only. Add lyrics in Pairing settings.')}</p> : <>
        {matches.length > 1 && <div className="chart-pair-tabs" role="group" aria-label={t('校正歌詞段落', 'Edit lyrics section')}>
          {matches.map(item => <button type="button" key={item.id} aria-pressed={block.id === item.id} onClick={() => setBlock(item.id)}>{name(item)}</button>)}
        </div>}
        {plan.outdated && <p role="status">{t('歌詞或小節有變動，已重新估算切分。', 'Lyrics or measures changed. Check the new draft.')}</p>}
        {!!crowded?.length && <p role="status">{t(`第 ${crowded.join('、')} 小節的歌詞或弱起可能超出欄寬，譜上會以省略號顯示。請調整切分點或換行，原文完整保留。`, `Bars ${crowded.join(', ')} may show an ellipsis. Adjust the split or line break. The full lyrics are saved.`)}</p>}
        {lastSingingBar && <p>{t('若整段不唱，請取消勾選這段歌詞。', 'Uncheck this verse to leave the whole section silent.')}</p>}
        <div className="chart-pair-measures">{plan.cells.map((cell, i) => <button type="button" key={cell.index}
          aria-pressed={active === i} aria-label={t(`第 ${i+1} 小節`, `Bar ${i+1}`)}
          onClick={() => { selectMeasure(i); setMoveRow(false); }}>
          <small>{i+1}{!!cell.text && cell.delay > 0 && <b>{Math.floor(lyricDelay(cell.delay, beatsAt(cell.index))) + 1}{cell.delay % 1 ? ' &' : ''}</b>}</small><span>{pair.section.bars[cell.index].chords.filter(Boolean).join(' ') || '—'}</span>
          <span>{cell.pickup && <>{cell.pickup}<i aria-hidden="true" /></>}{cell.text || '·'}</span>
        </button>)}</div>
        <div className="chart-pair-prompt">
          <strong aria-live="polite">{t(`第 ${active+1} 小節`, `Bar ${active+1}`)}<span> · {moveRow ? t('點選行首', 'Tap line start') : t('點選首字', 'Tap first letter')}</span></strong>
          {measures.length > 1 && <button type="button" disabled={lastSingingBar || !plan.cells[active].text} onClick={() => saveCut(skipLyricBar(plan, measures, active))}>
            {t('此小節不唱', 'Leave bar empty')}
          </button>}
        </div>
        <div className="chart-pair-chars" role="group" aria-label={t('點選小節首字', 'Choose the first character')}>
          {plan.chars.map((c, i) => {
            if (c === '\n') return <br key={i} />;
            if (!c.trim()) return <span key={i}> </span>;
            const min = plan.cuts.starts[active-1] ?? 0;
            const max = measures[active+1]?.first ? plan.cuts.rowStarts[current.row+1] : plan.cuts.starts[active+1] ?? plan.chars.length;
            return <button key={i} type="button" aria-pressed={i === (moveRow ? plan.cuts.rowStarts[current.row] : plan.cuts.starts[active])}
              disabled={i < min || i > max} onClick={() => saveCut(moveLyricStart(plan, measures, active, i, moveRow))}>{c}</button>;
          })}
        </div>
        <div className="chart-pair-delay" role="group" aria-label={t('起唱位置', 'Vocal entry')}>
          <div>{t('起唱位置', 'Vocal entry')}<output aria-live="polite">{singing ? beatName(delay) : '—'}</output></div>
          <div className="chart-entry-beats">
            <div>{Array.from({ length: beats }, (_, beat) => <button key={beat} type="button" disabled={!singing}
              aria-pressed={singing && Math.floor(delay) === beat} aria-label={beatName(beat)}
              onClick={() => { if (delay !== beat) saveCut(setLyricDelay(plan, active, beats, beat)); }}>{beat+1}</button>)}</div>
            <button type="button" disabled={!singing} aria-pressed={!!(delay % 1)}
              onClick={() => saveCut(setLyricDelay(plan, active, beats, Math.floor(delay) + (delay % 1 ? 0 : 0.5)))}>
              {t('後半拍', 'Offbeat')}
            </button>
          </div>
        </div>
        {current.first && <div className="chart-pair-hint"><p>{t('首字前的歌詞會放在小節線左側。', 'Earlier words appear left of the barline.')}</p>
          {current.row > 0 && <button type="button" aria-pressed={moveRow} onClick={() => setMoveRow(!moveRow)}>
            {t('改換行位置', 'Move line break')}
          </button>}</div>}
      </>}
  </div>;
}