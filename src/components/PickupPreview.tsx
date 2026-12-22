import React from 'react';
import type { AppLanguage, Key, PickupMeasure } from '../types';
import { getPickupDisplay, PICKUP_EDITOR_BAR_ID, PICKUP_EDITOR_SECTION_ID } from '../utils/pickupUtils';
import type { PreviewNotationCursor } from '../lib/previewEditSession';
import { convertRelativeJianpuToAbsoluteNotation } from '../utils/jianpuUtils';
import { visibleJianpuVoices } from '../utils/jianpuVoices';
import JianpuVoiceStack from './JianpuVoiceStack';
import RhythmNotation from './RhythmNotation';
import { parseTimeSignature } from '../utils/rhythmUtils';
import { usePickupSpacing } from '../hooks/usePickupSpacing';

interface Props {
  pickup?: PickupMeasure;
  readerAudition?: boolean;
  meter: string;
  language: AppLanguage;
  playKey: Key;
  absolute?: boolean;
  active?: boolean;
  previewIdentity?: string;
  cursor?: PreviewNotationCursor;
  nextRiff?: string;
  nextRhythm?: string;
  nextTimeSignature?: string;
  notationTop?: number;
  rhythmLaneHeight?: number;
  leadingLabel?: React.ReactNode;
  leadingLabelText?: string;
  labelLane?: 'rhythm' | 'riff';
  scale?: number;
  onSelect?: (event: React.MouseEvent<HTMLElement>, field: 'riff' | 'rhythm', cursor?: PreviewNotationCursor) => void;
}

export default function PickupPreview({ pickup, readerAudition, meter, language, playKey, absolute, active,
  nextRiff, nextRhythm, nextTimeSignature, notationTop, rhythmLaneHeight, leadingLabel, leadingLabelText, labelLane = 'riff', scale = 0.86, onSelect, previewIdentity = 'preview', cursor }: Props) {
  const ref = React.useRef<HTMLDivElement>(null);
  const display = pickup ? getPickupDisplay(pickup, meter) : null;
  const showNotation = Boolean(display?.hasContent || (onSelect && active));
  const hasLeadingLabel = Boolean(leadingLabel);
  const jianpuCursor = active && cursor?.kind === 'jianpu' ? cursor : null;
  const voiceId = jianpuCursor?.voiceId;
  const spacingLayout = React.useMemo(() => ({ pickup, nextRiff, nextRhythm, hasLeadingLabel, leadingLabelText, voiceId }),
    [pickup, nextRiff, nextRhythm, hasLeadingLabel, leadingLabelText, voiceId]);
  const visibleDuration = showNotation ? display?.durationUnits ?? 0 : 0;
  usePickupSpacing(ref, visibleDuration, parseTimeSignature(nextTimeSignature ?? meter).barUnits, spacingLayout);
  const zh = language === 'zh';
  const anchor = (mode: string) => `${previewIdentity}|${PICKUP_EDITOR_SECTION_ID}|${PICKUP_EDITOR_BAR_ID}|${mode}|all`;
  if (!pickup || !display || !showNotation) {
    if (!onSelect) return null;
    return <button type="button" data-preview-only-control="true" data-preview-add-pickup data-edit-placeholder={pickup ? undefined : true}
      data-preview-edit-anchor={anchor('jianpu')}
      className="mt-2 min-h-6 touch-manipulation self-center whitespace-nowrap rounded border border-dashed border-gray-200 px-2 py-1 text-[9px] text-slate-500 hover:border-emerald-400 hover:text-emerald-700 active:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 print:hidden"
      aria-label={pickup
        ? (zh ? '編輯弱起拍（第 0 小節）' : 'Edit pickup (bar 0)')
        : (zh ? '新增弱起拍（第 0 小節）' : 'Add pickup (bar 0)')}
      onClick={event => onSelect(event, 'riff')}>
      {pickup ? (zh ? '編輯弱起' : 'Edit Pickup') : (zh ? '＋ 弱起' : '+ Pickup')}
    </button>;
  }
  const convert = (riff: string) => absolute ? convertRelativeJianpuToAbsoluteNotation(riff, playKey) : riff;
  const voices = visibleJianpuVoices(display.riffVoices, jianpuCursor?.voiceId).map(voice => ({
    id: voice.id, label: voice.label, notation: convert(voice.riff)
  }));
  const hasSavedVoices = visibleJianpuVoices(display.riffVoices).length > 0;
  const editingEmptyVoice = !hasSavedVoices && voices.length > 0;
  const soloName = pickup.riffLabel?.trim() ?? '';
  const hasPrimary = /[^|\s]/.test(pickup.riff ?? '');
  // The first regular bar may already print this instrument in the pickup gutter.
  const showSoloName = !voices.length && (hasPrimary || jianpuCursor) && soloName
    && soloName.toLowerCase() !== leadingLabelText?.trim().toLowerCase();
  const { beatUnits } = parseTimeSignature(display.timeSignature);
  const rhythmCursor = active && cursor?.kind === 'rhythm' ? cursor : null;
  const laneClass = `relative block w-full rounded-sm bg-gray-300/70 px-1 text-left ${active ? 'ring-1 ring-emerald-300' : ''}`;
  const selectLane = (event: React.MouseEvent<HTMLElement>, field: 'riff' | 'rhythm', nextCursor?: PreviewNotationCursor) => {
    event.stopPropagation();
    onSelect?.(event, field, nextCursor);
  };
  // The pickup gutter and the wider first bar each draw their half of a continuing arc.
  const melody = <JianpuVoiceStack voices={voices} primaryLabel={pickup.riffLabel ?? (zh ? '主聲部' : 'Main')} showPrimary={hasPrimary || Boolean(jianpuCursor && !jianpuCursor.voiceId)}
    activeVoiceId={jianpuCursor?.voiceId}
    notation={convert(display.riff)} timeSignature={display.timeSignature} pickupParentTimeSignature={nextTimeSignature ?? meter}
    literalDurations compact scale={scale}
    gridSlotCount={beatUnits}
    activeInsertPosition={jianpuCursor && jianpuCursor.noteIndex == null ? {
      tokenIndex: jianpuCursor.beatIndex, slotIndex: jianpuCursor.unitIndex, slotCount: beatUnits,
      spanSlots: jianpuCursor.inputUnits
    } : null}
    activeNote={jianpuCursor?.noteIndex != null ? { tokenIndex: jianpuCursor.beatIndex, noteIndex: jianpuCursor.noteIndex } : null}
    showPlaceholders={Boolean(jianpuCursor)}
    onVoiceNoteClick={onSelect ? (voiceId, beatIndex, noteIndex, event) => { if (event) selectLane(event, 'riff', { kind: 'jianpu', beatIndex, unitIndex: 0, noteIndex, voiceId }); } : undefined}
    onVoiceTokenClick={onSelect ? (voiceId, beatIndex, unitIndex, event) => { if (event) selectLane(event, 'riff', { kind: 'jianpu', beatIndex, unitIndex, noteIndex: null, voiceId }); } : undefined}
    onNoteClick={onSelect ? (beatIndex, noteIndex, event) => { if (event) selectLane(event, 'riff', { kind: 'jianpu', beatIndex, unitIndex: 0, noteIndex }); } : undefined}
    onTokenClick={onSelect ? (beatIndex, slotIndex, event) => { if (event) selectLane(event, 'riff', { kind: 'jianpu', beatIndex, unitIndex: slotIndex, noteIndex: null }); } : undefined}
    className="w-full min-w-0" />;
  return <div ref={ref} data-preview-pickup role="group" aria-label={zh ? '第 0 小節・弱起拍' : 'Bar 0 · Pickup'}
    data-preview-only-control={!display.hasContent || undefined}
    data-audition-chart={onSelect || readerAudition ? previewIdentity : undefined} data-audition-section={PICKUP_EDITOR_SECTION_ID} data-audition-bar={PICKUP_EDITOR_BAR_ID}
    data-preview-edit-anchor={anchor('lower')}
    data-pickup-duration-units={display.durationUnits}
    className={`${notationTop === undefined ? 'relative mt-auto self-end' : 'absolute right-0'} flex w-full ${editingEmptyVoice || showSoloName ? 'min-w-full' : 'min-w-0'} items-start gap-1 py-1 ${display.hasContent ? '' : 'print:hidden'}`} style={notationTop === undefined ? undefined : { top: notationTop - 4 }}>
    {leadingLabel && <div data-preview-pickup-label className="max-w-12 shrink-0" style={{ paddingTop: 3 + (labelLane === 'riff' && pickup.rhythm?.trim() ? (rhythmLaneHeight ?? 18) + 6 : 0) }}>{leadingLabel}</div>}
    <div className={`flex min-w-0 flex-1 flex-col ${notationTop === undefined ? 'gap-0.5' : 'gap-1.5'}`}>
    {(pickup.rhythm?.trim() || rhythmCursor) && <div role={onSelect ? 'button' : undefined} tabIndex={onSelect ? 0 : undefined} className={laneClass} style={rhythmLaneHeight ? { minHeight: rhythmLaneHeight } : undefined}
      data-preview-edit-anchor={anchor('rhythm')}
      aria-label={zh ? '編輯弱起節奏' : 'Edit pickup rhythm'} onClick={event => selectLane(event, 'rhythm')}
      onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.currentTarget.click(); } }}>
      <RhythmNotation notation={display.rhythm ?? ''} timeSignature={display.rhythmTimeSignature} compact
        selectionMode="insert" selectedInsertIndex={rhythmCursor?.cursorUnit ?? null} showInsertCursor={Boolean(rhythmCursor)}
        onInsertSelect={onSelect ? (unit, event) => { if (event) selectLane(event, 'rhythm', { kind: 'rhythm', cursorUnit: unit }); } : undefined}
        nextNotationForCrossBar={nextRhythm} nextTimeSignatureForCrossBar={nextTimeSignature} />
    </div>}
    {(hasPrimary || voices.length > 0 || !display.hasContent || active && cursor?.kind === 'jianpu') && <div role={onSelect ? 'button' : undefined} tabIndex={onSelect ? 0 : undefined} className={showSoloName ? 'relative w-full min-w-0 px-1 text-left' : `${laneClass} min-h-5`}
      data-preview-edit-anchor={anchor('jianpu')}
      aria-label={zh ? '編輯弱起簡譜' : 'Edit pickup jianpu'} onClick={event => selectLane(event, 'riff')}
      onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.currentTarget.click(); } }}>
      <div className="relative w-full min-w-0" data-pickup-solo-width={!hasSavedVoices || undefined}>
        {/* The badge shares the pickup width so it cannot push later bars to the right. */}
        {showSoloName ? (
          <div className="-mx-1 flex items-center gap-1">
            <span data-jianpu-voice-name title={soloName}
              className="flex h-[14px] max-w-[45%] shrink-0 select-none items-center rounded-sm border border-black bg-gray-300/70 px-1 mix-blend-multiply">
              <span className="truncate text-[8px] font-bold uppercase leading-none text-black">{soloName}</span>
            </span>
            <div className={`${laneClass} min-h-5 min-w-0 flex-1`}>{melody}</div>
          </div>
        ) : melody}
      </div>
    </div>}
    </div>
  </div>;
}
