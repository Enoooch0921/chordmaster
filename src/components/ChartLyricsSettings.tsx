import React from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronLeft, ChevronRight, SlidersHorizontal, Undo2 } from 'lucide-react';
import type { ChartLyrics, ChartLyricSection, ChartLyricCuts, Song } from '../types';
import { advanceLetters, chartLyricBlocks, chartLyricLabel, chartPairing, copyLyricCuts, lyricAdvance, lyricCapacity, lyricDelay, lyricPlan, lyricWidth, moveLyricStart, restoreEmptyBar, setLyricAdvance, setLyricDelay, sharedLyricStart, skipLyricBar, songLyricLayouts } from '../utils/chartLyrics';
import { chordLyricAnchors, lyricChords, setChordLetter } from '../utils/chartLyrics';
import { displayHarmony, getPlayKey, getTransposeOffset } from '../utils/musicUtils';
import { getSongDisplayKeyStates, getSongKeyStates, getSongTimeSignatureStates } from '../lib/songEditing';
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

function useBarPageSize() {
  const [size, setSize] = React.useState(Infinity);
  React.useLayoutEffect(() => {
    if (!window.matchMedia) return;
    const phone = window.matchMedia('(max-width: 767px), (max-height: 500px)');
    const short = window.matchMedia('(max-height: 710px)');
    const update = () => setSize(phone.matches ? short.matches ? 4 : 8 : Infinity);
    update();
    phone.addEventListener('change', update);
    short.addEventListener('change', update);
    return () => {
      phone.removeEventListener('change', update);
      short.removeEventListener('change', update);
    };
  }, []);
  return size;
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
  const [advancing, setAdvancing] = React.useState(false);
  const [aligning, setAligning] = React.useState('');
  const [configure, setConfigure] = React.useState(false);
  const pageSize = useBarPageSize();
  const compact = Number.isFinite(pageSize);
  const charsRef = React.useRef<HTMLDivElement>(null);
  const pair = sections[sectionIndex] ?? sections[0];
  const t = (chinese: string, english: string) => zh ? chinese : english;
  const { settings, matches, measures } = pair ?? { settings: undefined, matches: [], measures: [] };
  const block = matches.find(item => item.id === blockId) ?? matches[0];
  const layouts = React.useMemo(() => songLyricLayouts(song, sections, meters), [song, sections, meters]);
  const lane = (layouts[sectionIndex] ?? layouts[0])?.lanes.find(item => item.block === block);
  const plan = lane?.plan;
  const active = Math.min(measure, measures.length - 1);
  const current = measures[active];
  const start = compact ? Math.max(0, Math.floor(active / pageSize) * pageSize) : 0;
  const end = Math.min(start + pageSize, measures.length);
  const startOffset = plan && (moveRow ? plan.cuts.rowStarts[current.row] : plan.cuts.starts[active]);
  const candidate = plan?.chars.findIndex((c, i) => i >= startOffset && !!c.trim());
  const position = plan?.cells[active]?.text || moveRow ? candidate : -1;
  const shared = plan && !moveRow ? sharedLyricStart(plan, measures, active) : -1;
  React.useLayoutEffect(() => {
    const area = charsRef.current;
    if (!compact || !area) return;
    const align = () => {
      const target = area.querySelector<HTMLElement>('[data-lyric-anchor]') ?? area.querySelector<HTMLElement>('button:enabled:last-of-type');
      if (!target) return;
      // Move only this pane. scrollIntoView would also pan the enclosing sheet.
      area.scrollTop += target.getBoundingClientRect().top - area.getBoundingClientRect().top
        - (area.clientHeight - target.offsetHeight) / 2;
    };
    align();
    if (!window.ResizeObserver) return;
    const observer = new ResizeObserver(align);
    observer.observe(area);
    return () => observer.disconnect();
  }, [compact, active, candidate, block?.id, pair?.id, configure, pageSize, advancing, aligning]);
  if (!blocks.length) return <p>{t('請先在「歌詞」錄入歌詞並標記段落。', 'Add lyrics and section headings in Lyrics first.')}</p>;
  if (!pair) return <p>{t('請先加入和弦段落。', 'Add chart sections first.')}</p>;
  const beatsAt = (index: number) => parseInt(meters[sectionIndex]?.[index], 10) || 4;
  const beats = current ? beatsAt(current.index) : 4;
  const singing = !!plan?.cells[active]?.text;
  const silent = plan?.cells[active]?.silent;
  const legacyDraft = plan?.manual && !singing && !silent ? restoreEmptyBar(plan, pair, block, active) : undefined;
  const delay = singing ? lyricDelay(plan.cells[active].delay, beats) : 0;
  const beatName = (value: number) => t(`第 ${Math.floor(value)+1} 拍${value % 1 ? '後半' : ''}`, `Beat ${Math.floor(value)+1}${value % 1 ? ' &' : ''}`);
  const lastSingingBar = plan && plan.cells.filter(cell => cell.text).length <= 1;
  const layout = lane?.cells ?? [];
  const text = layout[active]?.text ?? '';
  const bar = current && pair.section.bars[current.index];
  const events = text ? lyricChords(bar, beats) : [];
  const anchors = events.length ? chordLyricAnchors(plan, active, text, events, beats, layout[active].tailDelay) : [];
  const automatic = !plan?.cuts.chordLetters?.[active];
  const selected = events.find(event => event.position === aligning);
  const aligned = anchors.find(anchor => anchor.position === aligning);
  const syllables = selected ? advanceLetters(text) : [];
  const written = selected ? getSongKeyStates(song).barActiveKeys[sectionIndex]?.[current.index] : song.originalKey;
  const play = selected ? getPlayKey(getSongDisplayKeyStates(song, song.currentKey).barActiveKeys[sectionIndex]?.[current.index], song.capo || 0) : song.currentKey;
  const previous = layout[active-1];
  const previousBeats = previous ? beatsAt(previous.index) : 4;
  const advance = plan?.cuts.advances?.[active];
  const canAdvance = !!previous && !current.first && previous.index + 1 === current.index && !!plan.cells[active-1].text && singing;
  const editingAdvance = advancing && !!advance;
  const letters = editingAdvance ? advanceLetters(plan.cells[active].text) : [];
  const count = advance?.count ?? 1;
  const offbeat = advance?.offbeat ?? false;
  const advanceError = editingAdvance && lyricAdvance(pair, plan, active, previousBeats, count, offbeat).error;
  const onPrevious = !!layout[active-1]?.tail;
  const crowded = layout.flatMap(({ index, text, pickup }, i) => {
    const capacity = lyricCapacity(pair.section, index, 0, beatsAt(index));
    return lyricWidth(pickup) > 2.8 || (text && lyricWidth(text) > capacity) ? [i + 1] : [];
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
  const setBlock = (id: string) => { selectBlock(id); selectMeasure(0); setMoveRow(false); setAdvancing(false); setAligning(''); };
  const applyAdvance = (size: number, half: boolean) => saveCut(setLyricAdvance(plan, active, size, half));
  const togglePreviousSection = () => {
    const links = { ...plan.cuts.previousSectionPickups };
    if (lane.moved) delete links[sectionIndex];
    else links[sectionIndex] = lane.link;
    saveCut({ ...plan.cuts, previousSectionPickups: Object.keys(links).length ? links : undefined });
  };
  const name = (item: typeof block) => item.label;
  const undo = <button type="button" className="chart-pair-undo" aria-label={t('復原', 'Undo')} title={t('復原', 'Undo')}
    disabled={!history.length} onClick={() => {
      onChange({ ...history[history.length - 1], enabled: config.enabled }); setHistory(history.slice(0,-1)); setMoveRow(false);
    }}><Undo2 size={20} aria-hidden="true" /></button>;
  const titles = sections.map(item => chartLyricLabel(item.section.title) || t('未命名', 'Untitled'));
  const jump = (index: number) => { selectMeasure(index); setMoveRow(false); setAdvancing(false); setAligning(''); };
  const notices = <>
    {matches.length > 2 && !settings?.selectedId && <p>{t('譜上可並排兩段，請從「配對設定」切換其他段。', 'Only two verses fit. Choose another in Pairing settings.')}</p>}
    {plan?.outdated && <p role="status">{t('歌詞或小節有變動，已重新估算切分。', 'Lyrics or measures changed. Check the new draft.')}</p>}
    {!!crowded?.length && <p role="status">{t(`第 ${crowded.join('、')} 小節的歌詞或弱起可能超出欄寬，譜上會以省略號顯示。請調整切分點或換行，原文完整保留。`, `Bars ${crowded.join(', ')} may show an ellipsis. Adjust the split or line break. The full lyrics are saved.`)}</p>}
    {lastSingingBar && <p>{t('若整段不唱，請取消勾選這段歌詞。', 'Uncheck this verse to leave the whole section silent.')}</p>}
  </>;
  return <div className="chart-pair-editor" data-compact={compact || undefined} data-configure={configure || undefined}>
    <div className="chart-pair-toolbar">
    <label className="chart-pair-section"><span>{titles[sectionIndex] ?? titles[0]}</span><ChevronDown size={18} aria-hidden="true" />
      <select aria-label={t('和弦段落', 'Chart section')} value={sectionIndex} onChange={event => { selectSection(Number(event.target.value)); setBlock(''); }}>
        {titles.map((title, index) => <option key={index} value={index}>{titles.indexOf(title) === titles.lastIndexOf(title) ? title : `${index+1}. ${title}`}</option>)}
      </select>
    </label>
    {undoSlot ? createPortal(undo, undoSlot) : undo}
    <button type="button" className="chart-pair-config" aria-expanded={configure} onClick={() => setConfigure(!configure)}>
      <SlidersHorizontal size={16} aria-hidden="true" />{t('配對設定', 'Pairing settings')}
      {compact && (crowded?.length || plan?.outdated || matches.length > 2) ? <span className="chart-pair-notice" aria-label={t('查看提示', 'Show notices')} /> : null}
    </button></div>
    {configure && <div className="chart-pair-options">
    {compact && notices}
    <fieldset><legend>{t('配對歌詞段落（可複選）', 'Lyrics sections (select any)')}</legend>
      <div className="chart-pair-actions">{blocks.map(item => {
        const checked = matches.includes(item);
        return <label key={item.id}><input type="checkbox" checked={checked} onChange={() => {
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
    {!compact && notices}
    {(!compact || !configure) && <>
    {!measures.length ? <p>{t('這段沒有可配對的小節。', 'No measured bars in this section.')}</p>
      : !plan ? <p>{t('這段只顯示和弦。可從「配對設定」加入歌詞。', 'Chords only. Add lyrics in Pairing settings.')}</p> : <>
        <div className="chart-pair-bar-nav">
        {matches.length > 1 && <div className="chart-pair-tabs" role="group" aria-label={t('校正歌詞段落', 'Edit lyrics section')}>
          {matches.map(item => <button type="button" key={item.id} aria-pressed={block.id === item.id} onClick={() => setBlock(item.id)}>{name(item)}</button>)}
        </div>}
        {measures.length > pageSize && <div className="chart-pair-pages">
          <button type="button" disabled={!start} aria-label={t('上一組小節', 'Previous bars')} onClick={() => jump(start - pageSize)}><ChevronLeft size={18}/></button>
          <span aria-live="polite">{start+1}–{end} / {measures.length}</span>
          <button type="button" disabled={end === measures.length} aria-label={t('下一組小節', 'Next bars')} onClick={() => jump(end)}><ChevronRight size={18}/></button>
        </div>}
        </div>
        <div className="chart-pair-measures">{layout.map((cell, i) => i >= start && i < end && <button type="button" key={cell.index}
          aria-pressed={active === i} aria-label={t(`第 ${i+1} 小節`, `Bar ${i+1}`)}
          onClick={() => jump(i)}>
          <small>{i+1}{cell.tailDelay !== undefined && <b>{Math.floor(cell.tailDelay)+1}{cell.tailDelay % 1 ? ' &' : ''}</b>}{!!cell.text && cell.delay > 0 && <b>{Math.floor(lyricDelay(cell.delay, beatsAt(cell.index))) + 1}{cell.delay % 1 ? ' &' : ''}</b>}</small><span>{pair.section.bars[cell.index].chords.filter(Boolean).join(' ') || '—'}</span>
          <span>{cell.pickup && <>{cell.pickup}<i aria-hidden="true" /></>}{cell.text}{cell.tail && <em>{cell.tail}</em>}</span>
        </button>)}</div>
        {selected ? <>
          <div className="chart-pair-prompt"><strong>{t('選和弦，再點對應的字', 'Pick a chord, then a letter')}</strong>
            <button type="button" onClick={() => setAligning('')}>{t('收合', 'Close')}</button></div>
          <div className="chart-pair-chars chart-advance-letters" role="group" aria-label={t('對齊的歌詞', 'Lyric letters')}>
            {syllables.map(({ letter, end }, i) => <button key={end} type="button" aria-pressed={aligned?.index === i}
              disabled={!automatic && anchors.some(a => a.beat < selected.beat ? a.index >= i : a.beat > selected.beat && a.index <= i)}
              onClick={() => saveCut(setChordLetter(plan, active, text, events, aligning, i))}>{letter}</button>)}
          </div>
          <div className="chart-pair-delay">
            <div className="chart-entry-beats"><div>{events.map(event => {
              const label = bar.chordKeyUnspecified ? event.chord : displayHarmony(event.chord, getTransposeOffset(written, play), play, song.showNashvilleNumbers, written);
              const linked = anchors.find(a => a.position === event.position);
              return <button key={event.position} className="chart-chord-choice" type="button" aria-pressed={aligning === event.position}
                aria-label={`${event.position} · ${label}`} onClick={() => setAligning(event.position)}>
                <small>{event.position}</small> {label}<div>{linked ? syllables[linked.index].letter : '—'}</div>
              </button>;
            })}</div></div>
            <div className="chart-pair-hint">
              <button type="button" aria-pressed={automatic} onClick={() => saveCut(setChordLetter(plan, active, text, events, 'auto'))}>{t('自動分配','Auto')}</button>
              <button type="button" aria-pressed={!automatic && !anchors.length} onClick={() => saveCut(setChordLetter(plan, active, text, events, 'together'))}>{t('連寫','Keep together')}</button>
              <button type="button" disabled={!aligned} onClick={() => saveCut(setChordLetter(plan, active, text, events, aligning, undefined, anchors))}>{t('清除此對齊', 'Clear link')}</button></div>
            {lyricWidth(text) > 7 && <small>{t('空間不足時依字序靠攏', 'Letters keep their order in tight bars')}</small>}
          </div>
        </> : editingAdvance ? <>
          <div className="chart-pair-prompt">
            <strong>{t(`第 ${active+1} 小節 · 點選提前的末字`, `Bar ${active+1} · Last letter to move`)}</strong>
            <button type="button" onClick={() => setAdvancing(false)}>{t('收合', 'Close')}</button>
          </div>
          <div className="chart-pair-chars chart-advance-letters" role="group" aria-label={t('提前到上小節', 'Move to previous bar')}>
            {letters.map(({letter, end}, i) => <button key={end} type="button" aria-pressed={i < count}
              onClick={() => applyAdvance(i+1, offbeat)}>{letter}</button>)}
            {!!letters.length && <button type="button" onClick={() => applyAdvance(letters.length, offbeat)}>{t('全部', 'All')}</button>}
          </div>
          <div className="chart-pair-delay">
            <div>{t(`提前到第 ${active} 小節`, `Move to bar ${active}`)}<output>{beatName(previousBeats - (offbeat ? .5 : 1))}</output></div>
            <div className="chart-entry-beats"><div>
              <button type="button" aria-pressed={!offbeat} onClick={() => applyAdvance(count, false)}>{beatName(previousBeats - 1)}</button>
              <button type="button" aria-pressed={offbeat} onClick={() => applyAdvance(count, true)}>{t('後半拍', 'Offbeat')}</button>
            </div><button type="button" onClick={() => { applyAdvance(0, false); setAdvancing(false); }}>{t('取消提前', 'Remove')}</button></div>
            {advanceError && <p role="status">{advanceError === 'timing' ? t('上小節的這一拍已使用，請選較晚的位置。', 'This beat is taken. Choose a later entry.')
              : advanceError === 'space' ? t('上小節放不下，請減少提前字數。', 'Too many letters. Select fewer.')
              : t('原歌詞或小節已變動，暫停提前。', 'Advance paused after a change to the bar.')}</p>}
          </div>
        </> : <>
        <div className="chart-pair-prompt">
          <strong aria-live="polite">{t(`第 ${active+1} 小節`, `Bar ${active+1}`)}<span> · {moveRow ? t('點選行首', 'Tap line start') : t('點選首字', 'Tap first letter')}</span></strong>
          {legacyDraft ? <button type="button" onClick={() => saveCut(legacyDraft)}>{t('重新分配', 'Reassign lyrics')}</button>
          : measures.length > 1 && <button type="button" disabled={!silent && (lastSingingBar || !singing)} onClick={() => saveCut(skipLyricBar(plan, measures, active))}>
            {silent ? t('恢復演唱', 'Restore vocals') : t('此小節不唱', 'Leave bar empty')}
          </button>}
        </div>
        <div className="chart-pair-chars" ref={charsRef} role="group" aria-label={t('點選小節首字', 'Choose the first character')}>
          {plan.chars.map((c, i) => {
            if (!c) return null;
            if (c === '\n') return <br key={i} />;
            if (!c.trim()) return <span key={i}> </span>;
            return <button key={i} type="button" aria-pressed={i === position} data-lyric-anchor={i === candidate || undefined}
              disabled={silent} onClick={() => saveCut(moveLyricStart(plan, measures, active, i, moveRow))}>{c}</button>;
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
        {(canAdvance || advance || events.length > 1) && <div className="chart-pair-hint">{(canAdvance || advance) && <button type="button" onClick={() => {
          setAdvancing(true);
          if (!advance) applyAdvance(1, false);
        }}>{t('提前到上小節', 'Move to previous bar')}</button>}{advance && <small>{previous?.tailDelay === undefined ? t('已暫停', 'Paused') : t(`${count} 字 · ${beatName(previous.tailDelay)}`, `${count} · ${beatName(previous.tailDelay)}`)}</small>}
          {events.length > 1 && <button type="button" onClick={() => setAligning(events[0].position)}>{t('對齊和弦','Align chords')}</button>}</div>}
        {!silent && !singing ? <p>{shared >= 0 ? t(`點「${plan.chars[shared]}」可將這個字從下一小節移到這裡。`, `Tap “${plan.chars[shared]}” to move it here from the next bar.`) : legacyDraft ? t('沒有原切分，可重新估算或點選首字。', 'No saved split. Reassign or tap a first letter.') : t('請點選首字，或調整下一小節的首字。', 'Choose a first letter or adjust the next bar’s start.')}</p> : !silent && current.first && <div className="chart-pair-hint">
          {active === 0 && plan.cells[0].pickup ? <>
            <p className="chart-prefix-text">{plan.cells[0].pickup}</p>
            {lane.link && <button type="button" onClick={togglePreviousSection}>{lane.moved ? t('前面的詞移回行首', 'Move prefix to line start')
              : t('移到上一段末格後半', 'Move to end of previous section')}</button>}
          </> : layout[active].canPlacePrefix ? <button type="button" onClick={() => saveCut({ ...plan.cuts,
            pickupPlacement: { ...plan.cuts.pickupPlacement, [current.row]: onPrevious ? 'line' : 'previous' }
          })}>{onPrevious ? t('前面的詞移回行首', 'Move prefix to line start') : t('前面的詞移到上行末', 'Move prefix to previous bar')}</button>
            : <p>{t('首字前的歌詞會放在小節線左側。', 'Earlier words appear left of the barline.')}</p>}
          {current.row > 0 && <button type="button" aria-pressed={moveRow} onClick={() => setMoveRow(!moveRow)}>
            {t('改換行位置', 'Move line break')}
          </button>}</div>}
        </>}
      </>}
    </>}
  </div>;
}