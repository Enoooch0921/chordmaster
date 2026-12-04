import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { AppLanguage, Bar, Song } from '../types';
import { isAuditionShortcut } from '../constants/keyboardShortcuts';
import { useAuditionPreferences } from '../hooks/useAuditionPreferences';
import type { PlaybackTuning } from '../hooks/usePlaybackTuning';
import { getSongTimeSignatureStates } from '../lib/songEditing';
import { isClosedBar } from '../utils/closedBar';
import { getChordEvents } from '../utils/chordSubdivisions';
import { chordBeatPositionLabel } from '../utils/chordBeatOffsets';
import { hasUnmeteredChords } from '../utils/unmeteredChords';
import ChordAuditionControl, { type ChordPlayback } from './preview-edit/ChordAuditionControl';
import './preview-edit/PreviewKeyboard.css';

interface Props {
  song: Song;
  identity: string;
  language: AppLanguage;
  userId?: string | null;
  triggerHost: HTMLSpanElement | null;
  chartVisible: boolean;
  canEditChart?: boolean;
  selectedBar?: { sectionIndex: number; barIndex: number } | null;
  hidePanel: boolean;
  playbackTuning: PlaybackTuning;
  onOpenChange?: (open: boolean) => void;
  onPlaybackChange: (playback: ChordPlayback | null) => void;
  chartRef: React.RefObject<HTMLDivElement | null>;
}

function auditionPositions(bar: Bar, beats: number) {
  if (bar.chordTimingUnspecified || hasUnmeteredChords(bar)) {
    return (bar.unmeteredChordLines?.flat() ?? bar.chords).filter(token => token.trim())
      .map((token, orderedIndex) => ({ beat: 0, offset: 0, orderedIndex, label: token }));
  }
  const events = getChordEvents(bar, beats);
  return Array.from({ length: beats }, (_, beat) =>
    [0, ...new Set(events.filter(event => event.beat === beat && event.offset > 0).map(event => event.offset))]
      .map(offset => ({ beat, offset, orderedIndex: undefined, label: chordBeatPositionLabel(beat, offset) }))
  ).flat();
}

export default function ReaderAudition({ song, identity, language, chartRef, triggerHost, userId, chartVisible, hidePanel, canEditChart = false, selectedBar, playbackTuning, onOpenChange, onPlaybackChange }: Props) {
  const zh = language === 'zh';
  const preferences = useAuditionPreferences(userId, 'song');
  const [useSelectedStart, setUseSelectedStart] = useState(!!selectedBar);
  const scope = useSelectedStart && preferences.scope === 'map' ? 'song' : preferences.scope;
  const byMap = scope === 'map';
  const [feedbackHost, setFeedbackHost] = useState<HTMLDivElement | null>(null);
  const [selection, setSelection] = useState(() => ({ bar: selectedBar ?? null, position: 0 }));
  const selectedSection = selectedBar?.sectionIndex;
  const selectedIndex = selectedBar?.barIndex;
  useLayoutEffect(() => {
    setUseSelectedStart(selectedSection !== undefined && selectedIndex !== undefined);
    setSelection({ bar: selectedSection === undefined || selectedIndex === undefined ? null
      : { sectionIndex: selectedSection, barIndex: selectedIndex }, position: 0 });
  }, [identity, selectedSection, selectedIndex]);
  const playback = useRef<ChordPlayback | null>(null);
  const reportPlayback = useCallback((next: ChordPlayback | null) => {
    playback.current = next;
    onPlaybackChange(next);
  }, [onPlaybackChange]);
  const measures = useMemo(() => {
    const meters = getSongTimeSignatureStates(song).barActiveTimeSignatures;
    const occurrences = new Map<string, number>();
    return song.sections.flatMap((section, s) => {
      const sectionId = section.id!;
      const occurrence = occurrences.get(sectionId) ?? 0;
      occurrences.set(sectionId, occurrence + 1);
      return section.bars.flatMap((bar, b) => isClosedBar(bar) ? [] : [{
        sectionId, sectionOccurrence: occurrence, barId: bar.id!, sectionTitle: section.title,
        sectionIndex: s, barIndex: b, bar, beats: Number(meters[s][b].split('/')[0])
      }]);
    });
  }, [song]);
  const sectionStarts = useMemo(() => measures.flatMap((m, index) =>
    m.sectionIndex !== measures[index - 1]?.sectionIndex ? [index] : []
  ), [measures]);
  const measureIndex = Math.max(0, measures.findIndex(m => m.sectionIndex === selection.bar?.sectionIndex && m.barIndex === selection.bar.barIndex));
  const measure = measures[measureIndex];
  const untimed = measure && (measure.bar.chordTimingUnspecified || hasUnmeteredChords(measure.bar));
  const positions = useMemo(() => measure ? auditionPositions(measure.bar, measure.beats) : [], [measure]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !chartVisible) return;
    const barSelector = '[data-audition-section-index][data-audition-bar-index]';
    const editSelector = '[data-audition-edit-target], [data-preview-hover-field], [data-preview-edit-anchor]';
    const controlSelector = 'button, input, select, textarea, a, [contenteditable="true"]';
    const beatSelector = '[data-audition-token], [data-audition-beat], [data-preview-slot-index]';
    const blankAt = (event: PointerEvent) => {
      const hit = chart.ownerDocument.elementFromPoint(event.clientX, event.clientY);
      if (!hit || hit.closest(`${editSelector}, ${controlSelector}, ${beatSelector}, [role="button"]`)) return null;
      const bar = hit.closest<HTMLElement>(barSelector);
      return bar && chart.contains(bar) && bar.dataset.auditionChart === identity ? bar : null;
    };
    // At phone zoom the browser can move a tap from a gap onto a nearby editing control.
    let blankTouch: { pointerId: number; bar: HTMLElement } | null = null;
    let releasedAt: number | null = null;
    const resetTouch = () => { blankTouch = null; releasedAt = null; };
    const trackPress = (event: PointerEvent) => {
      resetTouch();
      if (event.pointerType !== 'touch' || !event.isPrimary) return;
      const bar = blankAt(event);
      if (bar) blankTouch = { pointerId: event.pointerId, bar };
    };
    const trackRelease = (event: PointerEvent) => {
      if (blankTouch?.pointerId === event.pointerId && blankAt(event) === blankTouch.bar) releasedAt = event.timeStamp;
      else resetTouch();
    };
    const pick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
          || !(event.target instanceof Element)) return;
      const tappedBlank = releasedAt !== null && event.detail > 0 && event.timeStamp - releasedAt < 750
        ? blankTouch?.bar : null;
      resetTouch();
      const target = tappedBlank ?? event.target;
      const cell = target.closest<HTMLElement>(barSelector);
      if (!cell || cell.dataset.auditionChart !== identity) return;
      if (tappedBlank && event.target !== tappedBlank) {
        event.preventDefault();
        event.stopPropagation();
      }
      const editTarget = target.closest(editSelector);
      if (canEditChart && editTarget) {
        playback.current?.stop();
        return;
      }
      if (target.closest(controlSelector)) return;
      const sectionIndex = Number(cell.dataset.auditionSectionIndex);
      const barIndex = Number(cell.dataset.auditionBarIndex);
      const m = measures.find(item => item.sectionIndex === sectionIndex && item.barIndex === barIndex);
      if (!m) return;
      const mark = target.closest<HTMLElement>(beatSelector);
      const beat = Number(mark?.dataset.auditionBeat ?? mark?.dataset.previewSlotIndex ?? 0);
      const offset = Number(mark?.dataset.auditionOffset ?? 0);
      const position = mark?.dataset.auditionToken !== undefined ? Number(mark.dataset.auditionToken)
        : auditionPositions(m.bar, m.beats).findIndex(p => p.beat === beat && p.offset === offset);
      setUseSelectedStart(true);
      setSelection({ bar: { sectionIndex, barIndex }, position: Math.max(0, position) });
    };
    chart.addEventListener('pointerdown', trackPress, true);
    chart.addEventListener('pointerup', trackRelease, true);
    chart.addEventListener('pointercancel', resetTouch, true);
    chart.addEventListener('click', pick, true);
    return () => {
      chart.removeEventListener('pointerdown', trackPress, true);
      chart.removeEventListener('pointerup', trackRelease, true);
      chart.removeEventListener('pointercancel', resetTouch, true);
      chart.removeEventListener('click', pick, true);
    };
  }, [chartRef, chartVisible, canEditChart, identity, measures]);

  useLayoutEffect(() => {
    if (!chartVisible || byMap || !selection.bar || !measure) return;
    const cell = chartRef.current?.querySelector<HTMLElement>(
      `[data-audition-chart="${CSS.escape(identity)}"][data-audition-section-index="${measure.sectionIndex}"][data-audition-bar-index="${measure.barIndex}"]`
    );
    cell?.setAttribute('data-audition-start', '');
    return () => cell?.removeAttribute('data-audition-start');
  }, [byMap, chartRef, chartVisible, identity, selection.bar, measure]);

  useEffect(() => () => onOpenChange?.(false), [onOpenChange, chartVisible, triggerHost, hidePanel]);

  const readerShortcut = chartVisible && !hidePanel && !!triggerHost;
  useEffect(() => {
    if (!readerShortcut) return;

    const handleAuditionShortcut = (event: KeyboardEvent) => {
      if (!isAuditionShortcut(event)) return;
      const target = event.target;
      if (!(target instanceof HTMLElement) || target.isContentEditable
        || target.closest('input, textarea, select, [role="textbox"], [role="slider"], [role="menu"], [inert]')) return;
      if (document.querySelector('dialog[open], [aria-modal="true"]:not([inert]):not([aria-hidden="true"]), [data-performance-overlay]')) return;

      if (!triggerHost || triggerHost.closest('[inert]')) return;
      if (target !== document.body && !triggerHost.contains(target) && !chartRef.current?.contains(target)) return;

      const playButton = triggerHost.querySelector<HTMLButtonElement>('[data-audition-button]');
      if (!playButton) return;
      event.preventDefault();
      if (!event.repeat) playButton.click();
    };

    window.addEventListener('keydown', handleAuditionShortcut);
    return () => window.removeEventListener('keydown', handleAuditionShortcut);
  }, [chartRef, readerShortcut, triggerHost]);

  if (!measure) return null;
  const position = positions[selection.position] ?? positions[0];
  const sectionName = (index: number) => measures[index].sectionTitle.trim()
    || (zh ? `段落 ${measures[index].sectionIndex + 1}` : `Section ${measures[index].sectionIndex + 1}`);
  const goToMeasure = (index: number, nextPosition = 0) => {
    const { sectionIndex, barIndex } = measures[index];
    setSelection({ bar: { sectionIndex, barIndex }, position: nextPosition });
  };
  const beatLabel = untimed ? (zh ? '和弦' : 'Chord') : (zh ? '拍位' : 'Beat');
  const startPicker = !byMap && <fieldset className="reader-start-fieldset">
    <legend>{zh ? '播放起點' : 'Playback start'}</legend>
    <div className="reader-start-picker">
      <label>{zh ? '段落' : 'Section'}
        <select name="audition-section" value={measure.sectionIndex}
          onChange={event => goToMeasure(sectionStarts[event.target.selectedIndex])}>
          {sectionStarts.map(index => <option key={index} value={measures[index].sectionIndex}>{sectionName(index)}</option>)}
        </select>
      </label>
      <div className="reader-bar-field" role="group" aria-label={zh ? '小節' : 'Bar'}>
        <span>{zh ? '小節' : 'Bar'}</span>
        <div className="reader-bar-stepper">
          <button type="button" disabled={measureIndex === 0} aria-label={zh ? '上一小節' : 'Previous bar'}
            onClick={() => goToMeasure(measureIndex - 1)}><ChevronLeft size={16} aria-hidden="true" /></button>
          <output aria-label={zh ? '目前小節' : 'Selected bar'}>{measure.barIndex + 1}</output>
          <button type="button" disabled={measureIndex === measures.length - 1} aria-label={zh ? '下一小節' : 'Next bar'}
            onClick={() => goToMeasure(measureIndex + 1)}><ChevronRight size={16} aria-hidden="true" /></button>
        </div>
      </div>
      <label>{beatLabel}
        <select name="audition-position" value={Math.max(0, positions.indexOf(position))} disabled={!positions.length}
          onChange={e => goToMeasure(measureIndex, Number(e.target.value))}>
          {positions.map((p, i) => <option key={i} value={i}>{p.label}</option>)}
        </select>
      </label>
    </div>
  </fieldset>;
  return <>
    <ChordAuditionControl song={song} identity={identity} language={language} selectionLabel=""
      target={{ sectionId: measure.sectionId, sectionOccurrence: measure.sectionOccurrence, barId: measure.barId,
        slotIndex: position?.beat ?? 0, offset: position?.offset, orderedIndex: position?.orderedIndex }}
      {...preferences} scope={scope} setScope={next => {
        setUseSelectedStart(false);
        preferences.setScope(next);
      }} playbackTuning={playbackTuning} readerShortcut={readerShortcut} toolbarHost={triggerHost}
      settingsHidden={hidePanel || !chartVisible} settingsContent={startPicker} onSettingsChange={onOpenChange}
      onPlaybackChange={reportPlayback} feedbackHost={feedbackHost} />
    <div className="reader-audition-feedback" hidden={hidePanel || !chartVisible} ref={setFeedbackHost} />
  </>;
}
