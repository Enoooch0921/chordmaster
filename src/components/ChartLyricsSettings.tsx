import React from 'react';
import type { ChartLyrics, ChartLyricSection, ChartLyricCuts, Song } from '../types';
import { chartLyricBlocks, chartLyricLabel, chartPairing, copyLyricCuts, lyricPlan, moveLyricStart, skipLyricBar } from '../utils/chartLyrics';
import { CompactToggleSwitch } from './SetlistCompactControls';
import './ChartLyricsSettings.css';

type Props = { song: Song; zh: boolean; onChange: (settings: ChartLyrics) => void; direct?: boolean };

export default function ChartLyricsSettings(props: Props) {
  const { song, zh, onChange } = props;
  const [open, setOpen] = React.useState(false);
  const enabled = song.chartLyrics?.enabled === true;
  return <div className="chart-lyric-settings">
    <div className="song-info-map-visibility">
      <CompactToggleSwitch label={zh ? '顯示歌詞' : 'Show lyrics'} size="sm" checked={enabled}
        onChange={value => onChange({ ...song.chartLyrics, enabled: value })} />
    </div>
    {!props.direct &&
      <button type="button" className="chart-pair-open" aria-expanded={open} onClick={() => setOpen(!open)}>
        {zh ? '歌詞配對' : 'Pair lyrics'}<span aria-hidden="true">{open ? '−' : '+'}</span>
      </button>}
    {(props.direct || open) && <PairEditor {...props} />}
  </div>;
}

function PairEditor({ song, zh, onChange }: Props) {
  const blocks = React.useMemo(() => chartLyricBlocks(song), [song.lyricsDoc]);
  const sections = React.useMemo(() => song.sections.map((_, index) => chartPairing(song, index, blocks)), [song, blocks]);
  const [sectionIndex, selectSection] = React.useState(() => Math.max(0, sections.findIndex(pair => pair.matches.length && pair.measures.length)));
  const [blockId, selectBlock] = React.useState('');
  const [measure, selectMeasure] = React.useState(0);
  const [history, setHistory] = React.useState<ChartLyrics[]>([]);
  const [moveRow, setMoveRow] = React.useState(false);
  const pair = sections[sectionIndex] ?? sections[0];
  const t = (chinese: string, english: string) => zh ? chinese : english;
  if (!blocks.length) return <p>{t('請先在「歌詞」錄入歌詞並標記段落。', 'Add lyrics and section headings in Lyrics first.')}</p>;
  if (!pair) return <p>{t('請先加入和弦段落。', 'Add chart sections first.')}</p>;
  const { settings, matches, measures } = pair;
  const block = matches.find(item => item.id === blockId) ?? matches[0];
  const plan = block && measures.length ? lyricPlan(pair, block) : null;
  const active = Math.min(measure, measures.length - 1);
  const current = measures[active];
  const lastSingingBar = plan && plan.cells.filter(cell => cell.text).length <= 1;
  const wide = (text: string) => Array.from(text).reduce((n, c) => n + (c.charCodeAt(0) < 128 ? 0.65 : 1), 0);
  const crowded = plan?.cells.flatMap(({ index, text, pickup }, i) => {
    const bar = pair.section.bars[index];
    const narrow = bar.sharePreviousBarWidth || pair.section.bars[index + 1]?.sharePreviousBarWidth;
    return wide(pickup) > 2.8 || wide(text) > (narrow ? 3 : bar.repeatStart || bar.repeatEnd ? 6 : 7) ? [i + 1] : [];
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
  return <div className="chart-pair-editor">
    <div className="chart-pair-actions">
      <button type="button" disabled={!history.length} onClick={() => {
        onChange({ ...history[history.length - 1], enabled: config.enabled }); setHistory(history.slice(0,-1)); setMoveRow(false);
      }}>{t('復原', 'Undo')}</button>
      <button type="button" onClick={() => { change({ blockIds: undefined, selectedId: undefined }); setBlock(''); }}>
        {t('自動配對此段', 'Auto-pair section')}
      </button>
    </div>
    <label>{t('和弦段落', 'Chart section')}
      <select value={sectionIndex} onChange={event => { selectSection(Number(event.target.value)); setBlock(''); }}>
        {sections.map((item, index) => <option key={index} value={index}>
          {index + 1}. {chartLyricLabel(item.section.title) || t('未命名', 'Untitled')} · {item.matches.map(name).join(' / ') || '—'}
        </option>)}
      </select>
    </label>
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
    {matches.length > 2 && !settings?.selectedId && <p>{t('固定行高可並排兩段，請從「譜上顯示」切換其他段。', 'Only two verses fit. Use Show on chart to choose another.')}</p>}
    {!measures.length ? <p>{t('這段沒有可配對的小節。', 'No measured bars in this section.')}</p>
      : !plan ? <p>{t('這段只顯示和弦。', 'Chords only in this section.')}</p> : <>
        {matches.length > 1 && <div className="chart-pair-actions" role="group" aria-label={t('校正歌詞段落', 'Edit lyrics section')}>
          {matches.map(item => <button type="button" key={item.id} aria-pressed={block.id === item.id} onClick={() => setBlock(item.id)}>{name(item)}</button>)}
        </div>}
        <p>{t('先選小節，再點該小節的第一個字。行首前的字會放在小節線左側。', 'Pick a bar, then tap its first character. A pickup appears left of the first bar on that row.')}</p>
        {plan.outdated && <p role="status">{t('歌詞或小節有變動，已重新估算切分。', 'Lyrics or measures changed. Check the new draft.')}</p>}
        {!!crowded?.length && <p role="status">{t(`第 ${crowded.join('、')} 小節的歌詞或弱起可能超出欄寬，譜上會以省略號顯示。請調整切分點或換行，原文完整保留。`, `Bars ${crowded.join(', ')} may show an ellipsis. Adjust the split or line break. The full lyrics are saved.`)}</p>}
        {lastSingingBar && <p>{t('若整段不唱，請取消勾選這段歌詞。', 'Uncheck this verse to leave the whole section silent.')}</p>}
        <div className="chart-pair-measures">{plan.cells.map((cell, i) => <button type="button" key={cell.index}
          aria-pressed={active === i} aria-label={t(`第 ${i+1} 小節`, `Bar ${i+1}`)}
          onClick={() => { selectMeasure(i); setMoveRow(false); }}>
          <small>{i+1}</small><span>{pair.section.bars[cell.index].chords.filter(Boolean).join(' ') || '—'}</span>
          <span>{cell.pickup && `${cell.pickup}｜`}{cell.text || '·'}</span>
        </button>)}</div>
        <div className="chart-pair-actions">
          {measures.length > 1 && <button type="button" disabled={lastSingingBar || !plan.cells[active].text} onClick={() => saveCut(skipLyricBar(plan, measures, active))}>
            {t('此小節不唱', 'Leave bar empty')}
          </button>}
          {current.first && current.row > 0 && <button type="button" aria-pressed={moveRow} onClick={() => setMoveRow(!moveRow)}>
            {t('改換行位置', 'Move line break')}
          </button>}
          <button type="button" onClick={() => saveCut()} disabled={!plan.manual && !plan.outdated}>{t('重設此段切分', 'Reset splits')}</button>
          {block !== matches[0] && !plan.manual && <button type="button" onClick={() => saveCut(copyLyricCuts(lyricPlan(pair, matches[0]), plan, measures))}>
            {t('沿用第一段切分', 'Copy first verse splits')}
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
      </>}
  </div>;
}