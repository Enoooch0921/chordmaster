import React from 'react';
import { QUARTER_BEAT_PUSH, type ChordTimingArrowMarker } from '../utils/chordModifiers';

interface ChordTimingArrowProps {
  marker: ChordTimingArrowMarker;
  className?: string;
  strokeWidth?: number;
}

export default function ChordTimingArrow({ marker, className, strokeWidth = 1.5 }: ChordTimingArrowProps) {
  return (
    <svg viewBox="0 0 32 24" className={className} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {marker !== '>'
        ? <><path d="M16 20c0-8-4-10-12-10" /><path d="M7 7l-3 3 3 3" /></>
        : <><path d="M16 20c0-8 4-10 12-10" /><path d="M25 7l3 3-3 3" /></>}
      {marker === QUARTER_BEAT_PUSH && <text x="17" y="13" fontFamily="system-ui, sans-serif" fontSize="11" fontWeight="600" fill="currentColor" stroke="none">¼</text>}
    </svg>
  );
}
