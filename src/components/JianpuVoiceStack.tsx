import React from 'react';
import Jianpu from './Jianpu';
import { findJianpuNoteRanges } from '../utils/jianpuUtils';

export interface DisplayJianpuVoice {
  id: string;
  label: string;
  notation: string;
  previousNotation?: string;
  nextNotation?: string;
  crossBarDestinationVoice?: string;
  incomingPhraseCount?: number;
  incomingTie?: boolean;
}

type Props = React.ComponentProps<typeof Jianpu> & {
  voices: DisplayJianpuVoice[];
  primaryLabel: string;
  reserveLabelColumn?: boolean;
  showPrimary: boolean;
  activeVoiceId?: string;
  onVoiceTokenClick?: (voiceId: string, beatIndex: number, unitIndex: number, event?: React.MouseEvent<HTMLElement>) => void;
  onVoiceNoteClick?: (voiceId: string, beatIndex: number, noteIndex: number, event?: React.MouseEvent<HTMLElement>) => void;
};

export default function JianpuVoiceStack({ voices, primaryLabel, reserveLabelColumn = false, showPrimary, activeVoiceId, onVoiceTokenClick, onVoiceNoteClick, ...primary }: Props) {
  const main = activeVoiceId ? { ...primary, activeNote: null, activeInsertPosition: null, showPlaceholders: false } : primary;
  if (!voices.length) return <Jianpu {...main} />;
  // Regular bars share their column across the printed row. A pickup sizes its own stack.
  const showLabelColumn = reserveLabelColumn || (showPrimary && primaryLabel.trim().length > 0)
    || voices.some(voice => voice.label?.trim());
  const cursorLane = primary.activeNote || primary.activeInsertPosition ? activeVoiceId ?? 'primary' : undefined;
  const nextLane = cursorLane ? voices[voices.findIndex(voice => voice.id === cursorLane) + 1] : undefined;
  // Additional upper octave dots extend into the space above the following voice.
  const nextHighDots = nextLane ? Math.min(3, Math.max(1, ...findJianpuNoteRanges(nextLane.notation).map(note => note.octave))) : 1;
  const pointerClearance = 3 + (nextHighDots - 1) * Math.ceil(3 * (primary.scale ?? 1));
  const lane = (label: string, notation: React.ReactNode, id: string) => (
    <div key={id} data-jianpu-voice={id} data-preview-active-voice={id === activeVoiceId ? true : undefined} className="relative flex w-full min-w-0 items-center gap-1"
      style={id === cursorLane && nextLane ? { marginBottom: pointerClearance } : undefined}>
      {id === activeVoiceId ? <span data-preview-edit-ui aria-hidden="true" className="pointer-events-none absolute -inset-0.5 rounded-sm ring-1 ring-indigo-400" /> : null}
      {showLabelColumn && (
        <span data-jianpu-voice-name className="w-7 shrink-0 truncate text-[7px] font-semibold leading-none" title={label}>{label?.trim()}</span>
      )}
      <div className="min-w-0 flex-1">{notation}</div>
    </div>
  );
  return <div data-jianpu-voice-stack className="flex w-full min-w-0 flex-col gap-1 [--jianpu-voice-pointer-top:calc(100%_+_1px)]">
    {showPrimary && lane(primaryLabel, <Jianpu {...main} />, 'primary')}
    {voices.map(voice => lane(voice.label, <Jianpu
      notation={voice.notation}
      activeNote={voice.id === activeVoiceId ? primary.activeNote : null}
      activeInsertPosition={voice.id === activeVoiceId ? primary.activeInsertPosition : null}
      showPlaceholders={voice.id === activeVoiceId && primary.showPlaceholders}
      onTokenClick={onVoiceTokenClick ? (beat, unit, event) => onVoiceTokenClick(voice.id, beat, unit, event) : undefined}
      onNoteClick={onVoiceNoteClick ? (beat, note, event) => onVoiceNoteClick(voice.id, beat, note, event) : undefined}
      timeSignature={primary.timeSignature}
      pickupParentTimeSignature={primary.pickupParentTimeSignature}
      literalDurations={primary.literalDurations}
      gridSlotCount={primary.gridSlotCount}
      compact={primary.compact}
      scale={primary.scale}
      color={primary.color}
      className="w-full min-w-0"
      previousNotationForCrossBar={voice.previousNotation}
      nextNotationForCrossBar={voice.nextNotation}
      nextTimeSignatureForCrossBar={primary.nextTimeSignatureForCrossBar}
      crossBarDestinationVoice={voice.crossBarDestinationVoice}
      incomingPhraseCount={voice.incomingPhraseCount}
      incomingTie={voice.incomingTie}
    />, voice.id))}
  </div>;
}
