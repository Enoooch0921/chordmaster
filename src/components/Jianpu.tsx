import NotationSelectionPointer from './NotationSelectionPointer';
import React from 'react';
import { useStableNotationEvent } from '../hooks/useStableEvent';
import { type JianpuNoteRange, applyJianpuAutoDurationShorthand, findJianpuNoteRanges, findJianpuPlaceholderRanges, getJianpuDurationUnits, getJianpuGraceNotes, getJianpuPhraseSegments, getJianpuOpenPhraseCount, getJianpuTieSegments, hasOpenJianpuTie, splitJianpuTokens } from '../utils/jianpuUtils';
import { parseTimeSignature } from '../utils/rhythmUtils';

interface JianpuProps {
  notation?: string;
  tokens?: string[];
  compact?: boolean;
  scale?: number;
  className?: string;
  renderMode?: 'preview' | 'editor';
  timeSignature?: string;
  literalDurations?: boolean; // Pickup notes retain their value across changes in beat grouping.
  previousNotationForCrossBar?: string;
  nextNotationForCrossBar?: string;
  nextTimeSignatureForCrossBar?: string;
  crossBarDestinationVoice?: string;
  /** Open phrase arcs from the section history, including across line breaks. */
  incomingPhraseCount?: number;
  /** A tie may enter the first bar on a new visual line. */
  incomingTie?: boolean;
  activeTokenIndex?: number | null;
  activeInsertPosition?: { tokenIndex: number; slotIndex: number; slotCount: number; spanSlots?: number } | null;
  gridSlotCount?: number;
  leadingOccupiedSlots?: number[];
  activeNote?: { tokenIndex: number; noteIndex: number } | null;
  color?: string;
  onTokenClick?: (tokenIndex: number, slotIndex: number, event?: React.MouseEvent<HTMLElement>) => void;
  onNoteClick?: (tokenIndex: number, noteIndex: number, event?: React.MouseEvent<HTMLElement>) => void;
  showPlaceholders?: boolean;
}

interface LayoutNote extends JianpuNoteRange {
  tokenIndex: number;
  noteIndex: number;
  xUnits: number;
  unitStart: number;
  unitEnd: number;
  underlineLeftUnits: number;
  underlineRightUnits: number;
}

interface UnderlineSegment {
  key: string;
  tokenIndex: number;
  level: 1 | 2;
  leftUnits: number;
  rightUnits: number;
  noteCount: number;
}

interface TripletSegment {
  key: string;
  tokenIndex: number;
  leftUnits: number;
  rightUnits: number;
}

interface SlurSegment {
  key: string;
  type: 'pair' | 'self' | 'incoming' | 'outgoing';
  start?: LayoutNote;
  end?: LayoutNote;
  phrase?: boolean;
  depth?: number;
}

interface LayoutPlaceholder {
  start: number;
  end: number;
  duration: LayoutNote['duration'];
  dotted: boolean;
  triplet: boolean;
  tokenIndex: number;
  slotIndex: number;
  xUnits: number;
  unitStart: number;
  unitEnd: number;
  underlineLeftUnits: number;
  underlineRightUnits: number;
}

const TOKEN_WIDTH_UNITS = 100;
const TOKEN_CAPACITY_UNITS = 4;
const JIANPU_LAYOUT_EPSILON = 0.001;
const JIANPU_DIGIT_FONT = '"SF Mono", "Cascadia Mono", "Roboto Mono", "Menlo", "Consolas", ui-monospace, monospace';
const JIANPU_SYMBOL_FONT = '"Avenir Next", "PingFang TC", "Microsoft JhengHei", ui-sans-serif, system-ui, sans-serif';

const resolveSlurAnchor = <T extends LayoutNote,>(markedNote: T | null, notes: T[], beatUnits: number): T | null => {
  if (!markedNote || markedNote.pitch !== '-') return markedNote;

  const markedIndex = notes.lastIndexOf(markedNote);
  let startUnits = markedNote.tokenIndex * beatUnits + markedNote.unitStart;
  for (let index = markedIndex - 1; index >= 0; index -= 1) {
    const candidate = notes[index];
    const endUnits = candidate.tokenIndex * beatUnits + candidate.unitEnd;
    if (candidate.pitch === '0' || Math.abs(endUnits - startUnits) > JIANPU_LAYOUT_EPSILON) break;
    if (candidate.pitch !== '-') return candidate;
    startUnits = candidate.tokenIndex * beatUnits + candidate.unitStart;
  }

  return markedNote;
};

const getTokenList = (notation?: string, tokens?: string[]) => {
  if (tokens) return tokens;
  if (!notation?.trim()) return [];
  if (notation.includes('|')) {
    return notation.split('|').map((token) => token.trim());
  }
  return splitJianpuTokens(notation);
};

const getDurationLevel = (note: Pick<JianpuNoteRange, 'duration'>) => {
  if (note.duration === 'sixteenth') return 2;
  if (note.duration === 'eighth') return 1;
  return 0;
};

const getLayoutUnits = (note: Pick<JianpuNoteRange, 'duration' | 'dotted' | 'triplet'> & { units?: number }) => (
  note.units ?? getJianpuDurationUnits(note.duration, note.dotted, note.triplet)
);

const getAnchorOffsetUnits = (
  note: Pick<JianpuNoteRange, 'duration' | 'dotted' | 'triplet'> | Pick<LayoutPlaceholder, 'duration' | 'dotted' | 'triplet'>
) => (
  getLayoutUnits(note) / 2
);

const Jianpu: React.FC<JianpuProps> = ({
  notation = '',
  tokens,
  compact = false,
  scale = 1,
  className = '',
  renderMode = 'preview',
  timeSignature = '4/4',
  literalDurations = false,
  previousNotationForCrossBar,
  nextNotationForCrossBar,
  nextTimeSignatureForCrossBar,
  crossBarDestinationVoice,
  incomingPhraseCount,
  incomingTie,
  activeTokenIndex = null,
  activeInsertPosition = null,
  gridSlotCount = TOKEN_CAPACITY_UNITS,
  leadingOccupiedSlots = [],
  activeNote = null,
  color,
  onTokenClick,
  onNoteClick,
  showPlaceholders = false
}) => {
  const { beats, beatUnits: tokenCapacityUnits } = React.useMemo(() => parseTimeSignature(timeSignature), [timeSignature]);
  const hasPreviewCursor = renderMode !== 'editor' && Boolean(activeNote || activeInsertPosition);
  const tokenList = React.useMemo(() => {
    const result = getTokenList(notation, tokens);
    if (hasPreviewCursor && result.length < beats) return [...result, ...Array<string>(beats - result.length).fill('')];
    return result;
  }, [notation, tokens, hasPreviewCursor, beats]);
  const hasIncomingCrossBarSlur = incomingTie ?? (compact && hasOpenJianpuTie(previousNotationForCrossBar));
  const hasCompactTripletNotes = React.useMemo(() => (
    compact && tokenList.some((token) => findJianpuNoteRanges(token).some((note) => note.triplet))
  ), [compact, tokenList]);
  const phraseIncomingCount = incomingPhraseCount ?? getJianpuOpenPhraseCount(previousNotationForCrossBar);
  const phraseLift = React.useMemo(() => {
    const phrases = getJianpuPhraseSegments(tokenList.flatMap(findJianpuNoteRanges), phraseIncomingCount);
    const layers = phrases.reduce((max, phrase) => Math.max(max, phrase.depth + 1), 0);
    return layers * (compact ? 8 : 10) * scale;
  }, [compact, phraseIncomingCount, scale, tokenList]);
  const accentLift = React.useMemo(() => (
    tokenList.some(token => findJianpuNoteRanges(token).some(note => note.accent)) ? 10 * scale : 0
  ), [scale, tokenList]);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = React.useState<number | null>(null);
  const [destinationLane, setDestinationLane] = React.useState<{ left: number; width: number } | null>(null);
  const notationColor = color || 'var(--notation-ink, #334155)';
  const symbolColor = color || 'var(--notation-symbol-ink, #1f2937)';
  const updateContainerWidth = React.useCallback(() => {
    const element = rootRef.current;
    if (!element) {
      return;
    }

    const nextWidth = element.clientWidth || element.offsetWidth || 0;
    setContainerWidth((current) => (
      current !== null && Math.abs(current - nextWidth) < 0.5 ? current : nextWidth
    ));
  }, []);

  const baseMetrics = React.useMemo(() => {
    if (compact) {
      return {
        height: (hasCompactTripletNotes ? 24 : 20) * scale,
        digitFontSize: 13 * scale,
        accidentalFontSize: 7 * scale,
        digitCenterY: (hasCompactTripletNotes ? 12.25 : 9.25) * scale,
        highDotY: 1.4 * scale,
        lowDotY: (hasCompactTripletNotes ? 19.2 : 16.2) * scale,
        underlineY: (hasCompactTripletNotes ? 18.4 : 15.4) * scale,
        underlineGap: 2.8 * scale,
        dottedOffsetX: 5.2 * scale,
        octaveDotOffsetX: 0,
        accidentalOffsetX: 7.2 * scale,
        noteHalfWidthUnits: 8.2,
        tokenPaddingUnits: 14,
        octaveDotSize: 1.5 * scale,
        dottedDotSize: 1.8 * scale,
	        underlineStroke: 1.2 * scale,
	        slurBaseY: (hasCompactTripletNotes ? 8 : 6) * scale,
	        tripletY: 0.5 * scale,
	        highlightInsetY: 1.8 * scale,
        highlightInsetXUnits: 4,
        placeholderSize: 2.4 * scale
      };
    }

    if (renderMode === 'editor') {
      return {
        height: 54 * scale,
        digitFontSize: 11.2 * scale,
        accidentalFontSize: 5.8 * scale,
        digitCenterY: 24 * scale,
        highDotY: 14.5 * scale,
        lowDotY: 33 * scale,
        underlineY: 30.8 * scale,
        underlineGap: 3.8 * scale,
        dottedOffsetX: 3.5 * scale,
        octaveDotOffsetX: 0,
        accidentalOffsetX: 5.2 * scale,
        noteHalfWidthUnits: 4.5,
        tokenPaddingUnits: 12,
        octaveDotSize: 2.3 * scale,
        dottedDotSize: 1.5 * scale,
	        underlineStroke: 1.2 * scale,
	        slurBaseY: 13.5 * scale,
	        tripletY: 4.5 * scale,
	        highlightInsetY: 2.5 * scale,
        highlightInsetXUnits: 6,
        placeholderSize: 3.2 * scale
      };
    }

    return {
      height: 72 * scale,
      digitFontSize: 24 * scale,
      accidentalFontSize: 12 * scale,
      digitCenterY: 31 * scale,
      highDotY: 8.5 * scale,
      lowDotY: 57 * scale,
      underlineY: 52 * scale,
      underlineGap: 7 * scale,
      dottedOffsetX: 10 * scale,
      octaveDotOffsetX: 0,
      accidentalOffsetX: 12 * scale,
      noteHalfWidthUnits: 5.7,
      tokenPaddingUnits: 17,
      octaveDotSize: 3.2 * scale,
      dottedDotSize: 3 * scale,
	      underlineStroke: 1.7 * scale,
	      slurBaseY: 16 * scale,
	      tripletY: 1.5 * scale,
	      highlightInsetY: 3.5 * scale,
      highlightInsetXUnits: 6,
      placeholderSize: 4 * scale
    };
  }, [compact, hasCompactTripletNotes, renderMode, scale]);
  const metrics = React.useMemo(() => ({
    ...baseMetrics,
    height: baseMetrics.height + phraseLift + accentLift,
    digitCenterY: baseMetrics.digitCenterY + phraseLift + accentLift,
    highDotY: baseMetrics.highDotY + phraseLift + accentLift,
    lowDotY: baseMetrics.lowDotY + phraseLift + accentLift,
    underlineY: baseMetrics.underlineY + phraseLift + accentLift,
    slurBaseY: baseMetrics.slurBaseY + phraseLift + accentLift,
    tripletY: baseMetrics.tripletY + phraseLift + accentLift
  }), [accentLift, baseMetrics, phraseLift]);

	  const { layoutNotes, layoutPlaceholders, underlineSegments, tripletSegments, slurSegments } = React.useMemo(() => {
	    const notes: LayoutNote[] = [];
	    const placeholders: LayoutPlaceholder[] = [];
	    const underlines: UnderlineSegment[] = [];
	    const triplets: TripletSegment[] = [];
    const useCarryLayout = renderMode !== 'editor';
    const timedNotes: { note: LayoutNote; startUnits: number; endUnits: number }[] = [];
    let carryUnits = 0;
    let timingCarryUnits = 0;

    tokenList.forEach((token, tokenIndex) => {
      const beatStartUnits = tokenIndex * TOKEN_WIDTH_UNITS;
      const carryInUnits = useCarryLayout ? carryUnits : 0;
      const rawNotes = findJianpuNoteRanges(token);
      const parsedPlaceholders = findJianpuPlaceholderRanges(token);
      const parsedNotes = literalDurations ? rawNotes : applyJianpuAutoDurationShorthand(
        rawNotes,
        rawNotes.length + parsedPlaceholders.length,
        parsedPlaceholders.length > 0,
        tokenCapacityUnits
      );
      const slotItems = [
        ...parsedNotes.map((note) => ({ kind: 'note' as const, start: note.start, end: note.end, note })),
        ...parsedPlaceholders.map((placeholder) => ({ kind: 'placeholder' as const, start: placeholder.start, end: placeholder.end, placeholder }))
      ].sort((a, b) => a.start - b.start);
      if (slotItems.length === 0) {
        carryUnits = useCarryLayout ? Math.max(0, carryInUnits - tokenCapacityUnits) : 0;
        timingCarryUnits = Math.max(0, timingCarryUnits - tokenCapacityUnits);
        return;
      }

      let localNoteIndex = 0;
      let unitCursor = 0;
      const tokenNotes = slotItems.map((item, slotIndex) => {
        const spanUnits = item.kind === 'note' ? getLayoutUnits(item.note) : getLayoutUnits(item.placeholder);
        const unitStart = carryInUnits + unitCursor;
        const unitEnd = unitStart + spanUnits;
        const anchorOffsetUnits = renderMode === 'editor'
          ? Math.max(0.5, Math.min(spanUnits, Math.max(0, tokenCapacityUnits - unitStart)) / 2)
          : getAnchorOffsetUnits(item.kind === 'note' ? item.note : item.placeholder);
        const xUnits = beatStartUnits + (TOKEN_WIDTH_UNITS * ((unitStart + anchorOffsetUnits) / tokenCapacityUnits));
        unitCursor += spanUnits;

        if (item.kind === 'placeholder') {
          placeholders.push({
            ...item.placeholder,
            tokenIndex,
            slotIndex,
            xUnits,
            unitStart,
            unitEnd,
            underlineLeftUnits: xUnits - metrics.noteHalfWidthUnits,
            underlineRightUnits: xUnits + metrics.noteHalfWidthUnits
          });
          return null;
        }

        return {
          ...item.note,
          tokenIndex,
          noteIndex: localNoteIndex++,
          xUnits,
          unitStart,
          unitEnd,
          underlineLeftUnits: xUnits - metrics.noteHalfWidthUnits,
          underlineRightUnits: xUnits + metrics.noteHalfWidthUnits
        };
      }).filter((item): item is LayoutNote => Boolean(item));

      const tokenTotalUnits = slotItems.reduce((sum, item) => (
        sum + (item.kind === 'note' ? getLayoutUnits(item.note) : getLayoutUnits(item.placeholder))
      ), 0);
      carryUnits = useCarryLayout ? Math.max(0, carryInUnits + tokenTotalUnits - tokenCapacityUnits) : 0;

	      if (tokenNotes.length > 0) {
        for (let level = 1 as const; level <= 2; level += 1) {
          let groupStart: Pick<LayoutNote, 'underlineLeftUnits' | 'underlineRightUnits' | 'start' | 'duration'> | null = null;
          let previousItem: Pick<LayoutNote, 'underlineLeftUnits' | 'underlineRightUnits' | 'start' | 'duration'> | null = null;
          let previousUnitEnd: number | null = null;

          tokenNotes.forEach((note, noteIndex) => {
            const qualifies = getDurationLevel(note) >= level;

            if (!qualifies) {
              if (groupStart && previousItem) {
                underlines.push({
                  key: `${tokenIndex}-${level}-${groupStart.start}-${previousItem.start}`,
                  tokenIndex,
                  level,
                  leftUnits: groupStart.underlineLeftUnits,
                  rightUnits: previousItem.underlineRightUnits,
                  noteCount: 1
                });
              }
              groupStart = null;
              previousItem = null;
              previousUnitEnd = null;
              return;
            }

            const isContiguous = previousUnitEnd !== null && note.unitStart === previousUnitEnd;
            if (!groupStart || !isContiguous) {
              if (groupStart && previousItem) {
                underlines.push({
                  key: `${tokenIndex}-${level}-${groupStart.start}-${previousItem.start}`,
                  tokenIndex,
                  level,
                  leftUnits: groupStart.underlineLeftUnits,
                  rightUnits: previousItem.underlineRightUnits,
                  noteCount: 1
                });
              }
              groupStart = note;
            }

            previousItem = note;
            previousUnitEnd = note.unitEnd;

            if (noteIndex === tokenNotes.length - 1 && groupStart && previousItem) {
              underlines.push({
                key: `${tokenIndex}-${level}-${groupStart.start}-${previousItem.start}`,
                tokenIndex,
                level,
                leftUnits: groupStart.underlineLeftUnits,
                rightUnits: previousItem.underlineRightUnits,
                noteCount: 1
              });
            }
          });
	        }

	      }

      tokenNotes.forEach((note) => {
        const timingOffset = tokenIndex * tokenCapacityUnits + timingCarryUnits - carryInUnits;
        timedNotes.push({ note, startUnits: timingOffset + note.unitStart, endUnits: timingOffset + note.unitEnd });
      });
      timingCarryUnits = Math.max(0, timingCarryUnits + tokenTotalUnits - tokenCapacityUnits);
      notes.push(...tokenNotes);
    });

    // Triplets can span beat tokens. Group by musical time even in the editor,
    // whose visual positions intentionally remain within the input grid.
    let tripletGroup: typeof timedNotes = [];
    const flushTripletGroup = () => {
      if (tripletGroup.length === 0) return;
      const first = tripletGroup[0].note;
      const last = tripletGroup[tripletGroup.length - 1].note;
      triplets.push({
        key: `${first.tokenIndex}-triplet-${first.start}-${last.tokenIndex}-${last.start}`,
        tokenIndex: first.tokenIndex,
        leftUnits: first.underlineLeftUnits - 2,
        rightUnits: last.underlineRightUnits + 2
      });
      tripletGroup = [];
    };
    timedNotes.forEach((item) => {
      if (!item.note.triplet) {
        flushTripletGroup();
        return;
      }
      const previous = tripletGroup[tripletGroup.length - 1];
      if (previous && (tripletGroup.length === 3 || previous.note.duration !== item.note.duration || Math.abs(item.startUnits - previous.endUnits) > JIANPU_LAYOUT_EPSILON)) {
        flushTripletGroup();
      }
      tripletGroup.push(item);
    });
    flushTripletGroup();

    const slurs: SlurSegment[] = getJianpuTieSegments(notes, hasIncomingCrossBarSlur)
      .map((segment, index) => ({ ...segment, key: `tie-${index}` }));

    getJianpuPhraseSegments(notes, phraseIncomingCount).forEach((phrase, index) => {
      slurs.push({ ...phrase, key: `phrase-${index}`, phrase: true });
    });

    return {
	      layoutNotes: notes,
	      layoutPlaceholders: placeholders,
	      underlineSegments: underlines,
	      tripletSegments: triplets,
	      slurSegments: slurs
	    };
  }, [literalDurations, hasIncomingCrossBarSlur, metrics.noteHalfWidthUnits, metrics.tokenPaddingUnits, phraseIncomingCount, renderMode, tokenList, tokenCapacityUnits]);

  const tokenCount = Math.max(1, tokenList.length);
  const totalWidthUnits = tokenCount * TOKEN_WIDTH_UNITS;
  const getTokenPixelBounds = React.useCallback((tokenIndex: number) => {
    if (containerWidth === null) return null;
    const leftPx = Math.round((tokenIndex / tokenCount) * containerWidth);
    const rightPx = Math.round(((tokenIndex + 1) / tokenCount) * containerWidth);
    return {
      leftPx,
      widthPx: Math.max(1, rightPx - leftPx)
    };
  }, [containerWidth, tokenCount]);
  const getTokenAlignedPx = React.useCallback((tokenIndex: number, tokenLocalUnits: number) => {
    const bounds = getTokenPixelBounds(tokenIndex);
    if (!bounds) return null;
    return bounds.leftPx + Math.round((tokenLocalUnits / TOKEN_WIDTH_UNITS) * bounds.widthPx);
  }, [getTokenPixelBounds]);
  const useSnappedPixelCenter = compact || renderMode === 'editor';
  const getRenderedNoteCenterX = React.useCallback((note: Pick<LayoutNote, 'xUnits' | 'tokenIndex'>) => {
    if (containerWidth === null) return note.xUnits;
    if (!useSnappedPixelCenter) return (note.xUnits / totalWidthUnits) * containerWidth;
    const noteLocalUnits = note.xUnits - (note.tokenIndex * TOKEN_WIDTH_UNITS);
    return getTokenAlignedPx(note.tokenIndex, noteLocalUnits) ?? note.xUnits;
  }, [containerWidth, getTokenAlignedPx, totalWidthUnits, useSnappedPixelCenter]);
  const getProjectedPreviewNoteCenterX = React.useCallback((
    note: Pick<LayoutNote, 'xUnits' | 'tokenIndex'> & { xRatio: number; tokenCount: number },
    laneWidth: number
  ) => {
    if (!(useSnappedPixelCenter && containerWidth !== null)) {
      return note.xRatio * laneWidth;
    }

    const noteLocalUnits = note.xUnits - (note.tokenIndex * TOKEN_WIDTH_UNITS);
    const leftPx = Math.round((note.tokenIndex / note.tokenCount) * laneWidth);
    const rightPx = Math.round(((note.tokenIndex + 1) / note.tokenCount) * laneWidth);
    const widthPx = Math.max(1, rightPx - leftPx);
    return leftPx + Math.round((noteLocalUnits / TOKEN_WIDTH_UNITS) * widthPx);
  }, [containerWidth, useSnappedPixelCenter]);
  const getSlurAnchorY = React.useCallback(() => {
    const digitTopY = metrics.digitCenterY - (metrics.digitFontSize * 0.52);
    const octaveDotSize = renderMode === 'editor' || compact
      ? Math.max(2, Math.round(metrics.octaveDotSize))
      : metrics.octaveDotSize;
    const highDotTopY = metrics.highDotY - (octaveDotSize / 2);
    const referenceTopY = Math.min(digitTopY, highDotTopY);
    return referenceTopY + (compact ? -1.6 : renderMode === 'editor' ? -2.5 : -3.6);
  }, [compact, metrics.digitCenterY, metrics.digitFontSize, metrics.highDotY, metrics.octaveDotSize, renderMode]);
  const getNotationPreviewNotes = React.useCallback((notationText: string | undefined, beatUnits: number) => {
    const nextTokenList = getTokenList(notationText);
    const nextTokenCount = Math.max(1, nextTokenList.length);
    const nextTotalWidthUnits = nextTokenCount * TOKEN_WIDTH_UNITS;
    const nextNotes: Array<LayoutNote & { xRatio: number; tokenCount: number }> = [];
    let carryUnits = 0;

    nextTokenList.forEach((token, tokenIndex) => {
      const beatStartUnits = tokenIndex * TOKEN_WIDTH_UNITS;
      const carryInUnits = carryUnits;
      const rawNotes = findJianpuNoteRanges(token);
      const parsedPlaceholders = findJianpuPlaceholderRanges(token);
      const parsedNotes = applyJianpuAutoDurationShorthand(
        rawNotes,
        rawNotes.length + parsedPlaceholders.length,
        parsedPlaceholders.length > 0,
        beatUnits
      );
      const slotItems = [
        ...parsedNotes.map((note) => ({ kind: 'note' as const, start: note.start, end: note.end, note })),
        ...parsedPlaceholders.map((placeholder) => ({ kind: 'placeholder' as const, start: placeholder.start, end: placeholder.end, placeholder }))
      ].sort((a, b) => a.start - b.start);
      if (slotItems.length === 0) {
        carryUnits = Math.max(0, carryInUnits - beatUnits);
        return;
      }

      let localNoteIndex = 0;
      let unitCursor = 0;

      slotItems.forEach((item) => {
        const spanUnits = item.kind === 'note' ? getLayoutUnits(item.note) : getLayoutUnits(item.placeholder);
        const unitStart = carryInUnits + unitCursor;
        const unitEnd = unitStart + spanUnits;
        const xUnits = beatStartUnits + (TOKEN_WIDTH_UNITS * ((unitStart + getAnchorOffsetUnits(item.kind === 'note' ? item.note : item.placeholder)) / beatUnits));
        unitCursor += spanUnits;

        if (item.kind !== 'note') return;

        nextNotes.push({
          ...item.note,
          tokenIndex,
          noteIndex: localNoteIndex++,
          xUnits,
          xRatio: xUnits / nextTotalWidthUnits,
          tokenCount: nextTokenCount,
          unitStart,
          unitEnd,
          underlineLeftUnits: xUnits - metrics.noteHalfWidthUnits,
          underlineRightUnits: xUnits + metrics.noteHalfWidthUnits
        });
      });

      const tokenTotalUnits = slotItems.reduce((sum, item) => (
        sum + (item.kind === 'note' ? getLayoutUnits(item.note) : getLayoutUnits(item.placeholder))
      ), 0);
      carryUnits = Math.max(0, carryInUnits + tokenTotalUnits - beatUnits);
    });

    return nextNotes;
  }, [metrics.noteHalfWidthUnits]);
  const nextBeatUnits = nextTimeSignatureForCrossBar ? parseTimeSignature(nextTimeSignatureForCrossBar).beatUnits : tokenCapacityUnits;
  const nextCrossBarNotes = React.useMemo(
    () => getNotationPreviewNotes(nextNotationForCrossBar, nextBeatUnits),
    [getNotationPreviewNotes, nextNotationForCrossBar, nextBeatUnits]
  );

  React.useLayoutEffect(() => {
    const element = rootRef.current;
    if (!element) return;

    updateContainerWidth();

    if (typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => {
      updateContainerWidth();
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, [updateContainerWidth]);

  React.useLayoutEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      updateContainerWidth();
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [compact, notation, renderMode, scale, tokenList, updateContainerWidth]);

  const measureDestination = Boolean(crossBarDestinationVoice && nextNotationForCrossBar
    && slurSegments.some(segment => segment.type === 'outgoing'));
  React.useLayoutEffect(() => {
    if (!measureDestination) {
      setDestinationLane(null);
      return;
    }
    const source = rootRef.current;
    const nextMeasure = source?.closest('.sheet-bar')?.nextElementSibling;
    const destination = nextMeasure?.classList.contains('sheet-bar')
      ? [...nextMeasure.querySelectorAll<HTMLElement>('[data-jianpu-notation]')].find(lane =>
        (lane.closest<HTMLElement>('[data-jianpu-voice]')?.dataset.jianpuVoice ?? 'primary') === crossBarDestinationVoice)
      : undefined;
    if (!source || !destination) {
      setDestinationLane(null);
      return;
    }

    const measure = () => {
      const sourceBounds = source.getBoundingClientRect();
      const scaleX = sourceBounds.width / source.clientWidth;
      const width = destination.clientWidth;
      if (!(scaleX > 0 && Number.isFinite(scaleX) && width > 0)) return;
      const left = (destination.getBoundingClientRect().left - sourceBounds.left) / scaleX;
      setDestinationLane(current => current?.left === left && current.width === width ? current : { left, width });
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(source);
    observer.observe(destination);
    return () => observer.disconnect();
  }, [crossBarDestinationVoice, measureDestination, nextNotationForCrossBar]);

  const insertOnset = activeInsertPosition
    ? Math.max(0, Math.min(tokenCount, activeInsertPosition.tokenIndex + activeInsertPosition.slotIndex / activeInsertPosition.slotCount))
    : null;
  const cursorBeat = Math.max(0, Math.min(tokenCount - 1, activeNote?.tokenIndex ?? Math.floor(insertOnset ?? 0)));
  const useDirectOctaveDotPlacement = renderMode === 'editor' || compact;
  const snappedOctaveDotSize = useDirectOctaveDotPlacement ? Math.max(2, Math.round(metrics.octaveDotSize)) : metrics.octaveDotSize;
  const octaveDotGap = snappedOctaveDotSize + (compact ? 1 : 1.5) * scale;
  const lowDotTop = (durationLevel: number) => {
    if (!useDirectOctaveDotPlacement) return metrics.lowDotY - snappedOctaveDotSize / 2;
    const center = durationLevel > 0
      ? metrics.underlineY + (durationLevel - 1) * metrics.underlineGap + metrics.underlineStroke
        + (compact ? 1.1 : 2.2) + snappedOctaveDotSize / 2
      : metrics.lowDotY;
    return Math.round(center - snappedOctaveDotSize / 2);
  };
  const cursorNote = hasPreviewCursor && layoutNotes.find(note => activeNote
    ? note.tokenIndex === activeNote.tokenIndex && note.noteIndex === activeNote.noteIndex
    : insertOnset !== null && Math.abs(note.tokenIndex + note.unitStart / tokenCapacityUnits - insertOnset) < JIANPU_LAYOUT_EPSILON);
  const cursorLowDots = cursorNote && cursorNote.pitch !== '0' && cursorNote.pitch !== '-'
    ? Math.min(3, Math.max(0, -cursorNote.octave)) : 0;
  const cursorInkBottom = cursorLowDots && cursorNote
    ? lowDotTop(getDurationLevel(cursorNote)) + (cursorLowDots - 1) * octaveDotGap + snappedOctaveDotSize
    : 0;

  if (tokenList.length === 0 && !showPlaceholders && renderMode !== 'editor') {
    return (
      <div className={`flex items-center justify-center text-[10px] text-gray-300 italic ${className}`}>
        No Jianpu
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      data-jianpu-notation
      className={`relative w-full overflow-visible select-none ${className}`}
      style={{ height: `${Math.max(metrics.height, cursorInkBottom)}px` }}
    >
      {hasPreviewCursor && <>
        <span data-preview-edit-ui data-preview-notation-cursor-beat data-notation-beat-index={cursorBeat}
          className="notation-beat-frame pointer-events-none absolute z-[1]"
          style={{ left: `${cursorBeat / tokenCount * 100}%`, width: `${100 / tokenCount}%`, top: -4, bottom: -4 }} />
        {!activeNote && insertOnset !== null && <NotationSelectionPointer
          data-preview-edit-ui data-preview-notation-cursor-caret jianpuOnset={insertOnset}
          className="notation-note-pointer pointer-events-none absolute z-20"
          style={{ left: `${insertOnset / tokenCount * 100}%`, top: 'var(--jianpu-voice-pointer-top, calc(100% + 6px))' }} />}
      </>}
      {tokenList.map((_, tokenIndex) => {
        const leftPercent = ((tokenIndex * TOKEN_WIDTH_UNITS) / totalWidthUnits) * 100;
        const widthPercent = (TOKEN_WIDTH_UNITS / totalWidthUnits) * 100;
        const insertBoxWidth = renderMode === 'editor' ? 10 : 8;
        const insertBoxHeight = renderMode === 'editor' ? 24 : 18;
        const occupiedSlots = Math.max(0, Math.min(gridSlotCount, leadingOccupiedSlots[tokenIndex] ?? 0));
        const insertPosition = activeInsertPosition?.tokenIndex === tokenIndex
          ? activeInsertPosition
          : null;
        const insertUnit = insertPosition
          ? insertPosition.slotIndex / insertPosition.slotCount * tokenCapacityUnits : 0;
        const occupied = insertPosition && layoutNotes.some(note => (
          note.tokenIndex * tokenCapacityUnits + note.unitStart <= tokenIndex * tokenCapacityUnits + insertUnit + JIANPU_LAYOUT_EPSILON
          && note.tokenIndex * tokenCapacityUnits + note.unitEnd > tokenIndex * tokenCapacityUnits + insertUnit + JIANPU_LAYOUT_EPSILON
        ));
        const nextNoteUnit = insertPosition && !occupied ? Math.min(tokenCapacityUnits, ...layoutNotes
          .filter(note => note.tokenIndex === tokenIndex && note.unitStart > insertUnit + JIANPU_LAYOUT_EPSILON)
          .map(note => note.unitStart)) : tokenCapacityUnits;
        const previewInsertSpan = insertPosition && !occupied
          ? (nextNoteUnit - insertUnit) / tokenCapacityUnits * insertPosition.slotCount : 0;
        const isActive = renderMode === 'editor' ? activeTokenIndex === tokenIndex
          : Boolean(insertPosition && previewInsertSpan > JIANPU_LAYOUT_EPSILON);
        const insertVisibleSpanSlots = insertPosition
          ? Math.max(0, Math.min(insertPosition.spanSlots ?? (renderMode === 'editor' ? 0 : previewInsertSpan),
              renderMode === 'editor' ? Infinity : previewInsertSpan, insertPosition.slotCount - insertPosition.slotIndex))
          : 0;
        const insertLeft = insertPosition
          ? `${leftPercent + ((widthPercent / insertPosition.slotCount) * insertPosition.slotIndex)}%`
          : `calc(${leftPercent + (widthPercent / 2)}% - ${insertBoxWidth / 2}px)`;
        const insertWidth = insertPosition && insertVisibleSpanSlots > 0
          ? `${widthPercent * (insertVisibleSpanSlots / insertPosition.slotCount)}%`
          : `${insertBoxWidth}px`;

        return (
          <React.Fragment key={`token-${tokenIndex}`}>
            {renderMode === 'editor' && occupiedSlots > 0 && (
              <span
                className="absolute rounded-md bg-slate-200/70"
                style={{
                  left: `${leftPercent}%`,
                  top: `${metrics.digitCenterY - (insertBoxHeight / 2)}px`,
                  width: `${(widthPercent * (occupiedSlots / gridSlotCount))}%`,
                  height: `${insertBoxHeight}px`
                }}
              />
            )}

            {isActive && (
              <span
                data-preview-edit-ui
                data-jianpu-active-insert-highlight
                data-jianpu-insert-onset={renderMode !== 'editor' && insertPosition ? tokenIndex + insertUnit / tokenCapacityUnits : undefined}
                className="absolute bg-indigo-200/45 ring-1 ring-indigo-300/90"
                style={{
                  left: insertLeft,
                  top: `${metrics.digitCenterY - (insertBoxHeight / 2)}px`,
                  width: insertWidth,
                  height: `${insertBoxHeight}px`,
                  borderRadius: '4px',
                  transform: insertPosition && insertVisibleSpanSlots > 0 ? undefined : 'translateX(-50%)'
                }}
              />
            )}

            {showPlaceholders && !tokenList[tokenIndex]?.trim() && (
              <span
                className={`absolute rounded-full ${renderMode === 'editor' ? 'bg-gray-200' : 'bg-gray-100'}`}
                style={{
                  left: `calc(${leftPercent + (widthPercent / 2)}% - ${metrics.placeholderSize / 2}px)`,
                  top: `${metrics.digitCenterY - (metrics.placeholderSize / 2)}px`,
                  width: `${metrics.placeholderSize}px`,
                  height: `${metrics.placeholderSize}px`
                }}
              />
            )}
          </React.Fragment>
        );
      })}

	      {underlineSegments.map((segment) => (
	        (() => {
          const leftExtendUnits = renderMode === 'editor'
            ? 3.4
            : compact
              ? 1.2
              : 0.8;
          const rightExtendUnits = renderMode === 'editor'
            ? 3.4
            : compact
              ? 1.2
              : 0.8;
          const leftUnits = segment.leftUnits - leftExtendUnits;
          const rightUnits = segment.rightUnits + rightExtendUnits;
          const underlineTop = compact
            ? Math.round(metrics.underlineY + ((segment.level - 1) * metrics.underlineGap))
            : metrics.underlineY + ((segment.level - 1) * metrics.underlineGap);
          const underlineHeight = compact
            ? Math.max(1, Math.round(metrics.underlineStroke))
            : metrics.underlineStroke;
          const leftLocalUnits = leftUnits - (segment.tokenIndex * TOKEN_WIDTH_UNITS);
          const rightLocalUnits = rightUnits - (segment.tokenIndex * TOKEN_WIDTH_UNITS);
          const snappedLeftPx = useSnappedPixelCenter && containerWidth !== null
            ? getTokenAlignedPx(segment.tokenIndex, leftLocalUnits)
            : null;
          const snappedRightPx = useSnappedPixelCenter && containerWidth !== null
            ? getTokenAlignedPx(segment.tokenIndex, rightLocalUnits)
            : null;

          return (
            <span
              key={segment.key}
              className="absolute rounded-full bg-slate-700"
              data-jianpu-underline={segment.level}
              style={{
                left: snappedLeftPx !== null
                  ? `${snappedLeftPx}px`
                  : `${(leftUnits / totalWidthUnits) * 100}%`,
                width: snappedLeftPx !== null && snappedRightPx !== null
                  ? `${Math.max(1, snappedRightPx - snappedLeftPx)}px`
                  : `${((rightUnits - leftUnits) / totalWidthUnits) * 100}%`,
                top: `${underlineTop}px`,
                height: `${underlineHeight}px`,
                backgroundColor: notationColor
              }}
            />
          );
	        })()
	      ))}

	      {tripletSegments.map((segment) => (
	        (() => {
	          const leftUnits = segment.leftUnits;
	          const rightUnits = segment.rightUnits;
	          const leftLocalUnits = leftUnits - (segment.tokenIndex * TOKEN_WIDTH_UNITS);
	          const rightLocalUnits = rightUnits - (segment.tokenIndex * TOKEN_WIDTH_UNITS);
	          const snappedLeftPx = useSnappedPixelCenter && containerWidth !== null
	            ? getTokenAlignedPx(segment.tokenIndex, leftLocalUnits)
	            : null;
	          const snappedRightPx = useSnappedPixelCenter && containerWidth !== null
	            ? getTokenAlignedPx(segment.tokenIndex, rightLocalUnits)
	            : null;
	          const lineLeft = snappedLeftPx !== null
	            ? `${snappedLeftPx}px`
	            : `${(leftUnits / totalWidthUnits) * 100}%`;
	          const lineWidth = snappedLeftPx !== null && snappedRightPx !== null
	            ? `${Math.max(7, snappedRightPx - snappedLeftPx)}px`
	            : `${((rightUnits - leftUnits) / totalWidthUnits) * 100}%`;
	          const centerUnits = (leftUnits + rightUnits) / 2;
	          const centerLocalUnits = centerUnits - (segment.tokenIndex * TOKEN_WIDTH_UNITS);
	          const snappedCenterPx = useSnappedPixelCenter && containerWidth !== null
	            ? getTokenAlignedPx(segment.tokenIndex, centerLocalUnits)
	            : null;

	          return (
	            <span
	              key={segment.key}
              className="absolute pointer-events-none text-slate-700"
              data-jianpu-triplet-mark
              style={{
                left: lineLeft,
                width: lineWidth,
                top: `${metrics.tripletY}px`,
                height: `${compact ? 7 : renderMode === 'editor' ? 9 : 12}px`,
                color: notationColor
              }}
            >
              <span
                data-jianpu-triplet-line-segment="left"
                className="absolute left-0 h-px rounded-full bg-current"
                style={{
                  width: `calc(50% - ${compact ? 4.5 * scale : renderMode === 'editor' ? 5 * scale : 6 * scale}px)`,
                  top: compact ? `${5 * scale}px` : '50%',
                  transform: 'translateY(-50%)'
                }}
              />
              <span
                data-jianpu-triplet-line-segment="right"
                className="absolute right-0 h-px rounded-full bg-current"
                style={{
                  width: `calc(50% - ${compact ? 4.5 * scale : renderMode === 'editor' ? 5 * scale : 6 * scale}px)`,
                  top: compact ? `${5 * scale}px` : '50%',
                  transform: 'translateY(-50%)'
                }}
              />
              <span
                className="absolute px-[2px] font-semibold leading-none"
                style={{
                  left: snappedCenterPx !== null
                    ? `${snappedCenterPx - (snappedLeftPx ?? 0)}px`
                    : '50%',
	                  top: compact ? `${1.8 * scale}px` : '50%',
	                  transform: compact ? 'translate(-50%, -50%)' : 'translate(-50%, -52%)',
	                  fontSize: `${compact ? 7 * scale : renderMode === 'editor' ? 8 * scale : 10 * scale}px`
                }}
              >
	                3
	              </span>
	            </span>
	          );
	        })()
	      ))}

	      {layoutNotes.map((note, layoutIndex) => {
        const xPercent = (note.xUnits / totalWidthUnits) * 100;
        const noteLocalUnits = note.xUnits - (note.tokenIndex * TOKEN_WIDTH_UNITS);
        const centerPx = useSnappedPixelCenter && containerWidth !== null
          ? getTokenAlignedPx(note.tokenIndex, noteLocalUnits)
          : null;
        const centerLeft = centerPx !== null ? `${centerPx}px` : `${xPercent}%`;
        const isSelectedNote = activeNote?.tokenIndex === note.tokenIndex && activeNote?.noteIndex === note.noteIndex;
        const selectionStartUnits = note.tokenIndex * TOKEN_WIDTH_UNITS
          + (TOKEN_WIDTH_UNITS * (Math.min(note.unitStart, tokenCapacityUnits) / tokenCapacityUnits));
        const selectionVisibleSpanUnits = Math.max(
          0,
          Math.min(note.unitEnd, tokenCapacityUnits) - Math.min(note.unitStart, tokenCapacityUnits)
        );
        const selectionLeftPercent = (selectionStartUnits / totalWidthUnits) * 100;
        const selectionWidthPercent = ((TOKEN_WIDTH_UNITS * (selectionVisibleSpanUnits / tokenCapacityUnits)) / totalWidthUnits) * 100;
        const selectionMetrics = renderMode === 'editor'
          ? note.duration === 'sixteenth'
            ? { width: 10, height: 23, radius: '4px' }
            : note.duration === 'eighth'
              ? { width: 12, height: 25, radius: '4px' }
              : { width: 15, height: 27, radius: '4px' }
          : { width: 18, height: 26, radius: '4px' };
        const selectedNoteClass = 'pointer-events-none absolute bg-indigo-200/60 ring-1 ring-indigo-300/90';
        const selectedNoteInsertCaretClass = 'pointer-events-none absolute z-20 w-[2px] -translate-x-1/2 rounded-full bg-indigo-600 shadow-[0_0_0_1px_rgba(255,255,255,0.86)]';
        const hasLaterNoteInToken = layoutNotes.some((candidate) => (
          candidate.tokenIndex === note.tokenIndex
          && candidate.start !== note.start
          && candidate.unitStart >= note.unitEnd - JIANPU_LAYOUT_EPSILON
        ));
        const hasTrailingPlaceholderSpace = layoutPlaceholders.some((placeholder) => (
          placeholder.tokenIndex === note.tokenIndex
          && placeholder.unitStart <= note.unitEnd + JIANPU_LAYOUT_EPSILON
          && placeholder.unitEnd > note.unitEnd + JIANPU_LAYOUT_EPSILON
        ));
        const hasTrailingImplicitSpace = !hasLaterNoteInToken
          && !layoutPlaceholders.some((placeholder) => (
            placeholder.tokenIndex === note.tokenIndex
            && placeholder.unitStart >= note.unitEnd - JIANPU_LAYOUT_EPSILON
          ))
          && note.unitEnd < tokenCapacityUnits - JIANPU_LAYOUT_EPSILON;
        const hasTrailingInsertSpace = Boolean(
          isSelectedNote
          && onTokenClick
          && (hasTrailingPlaceholderSpace || hasTrailingImplicitSpace)
        );
        const trailingInsertLocalUnits = TOKEN_WIDTH_UNITS * (Math.min(note.unitEnd, tokenCapacityUnits) / tokenCapacityUnits);
        const trailingInsertLeft = useSnappedPixelCenter && containerWidth !== null
          ? `${getTokenAlignedPx(note.tokenIndex, trailingInsertLocalUnits) ?? 0}px`
          : `${(((note.tokenIndex * TOKEN_WIDTH_UNITS) + trailingInsertLocalUnits) / totalWidthUnits) * 100}%`;
        const hitMetrics = renderMode === 'editor'
          ? { width: 24, height: 28 }
          : { width: 18, height: 20 };

        if (!isSelectedNote && !onNoteClick) return null;

        const noteCenter = (item: LayoutNote) => useSnappedPixelCenter && containerWidth !== null
          ? getTokenAlignedPx(item.tokenIndex, item.xUnits - item.tokenIndex * TOKEN_WIDTH_UNITS)!
          : item.xUnits / totalWidthUnits * (containerWidth ?? 0);
        const previous = layoutNotes[layoutIndex - 1];
        const next = layoutNotes[layoutIndex + 1];
        // Dense sixteenths still own their digit: fixed-width hit areas used
        // to cover the preceding note's center and steal its clicks.
        const hitWidth = containerWidth === null || containerWidth <= 0 ? hitMetrics.width : Math.max(1, Math.min(
          hitMetrics.width,
          previous ? noteCenter(note) - noteCenter(previous) : Infinity,
          next ? noteCenter(next) - noteCenter(note) : Infinity
        ));

        return (
          <React.Fragment key={`note-ui-${note.tokenIndex}-${note.noteIndex}-${note.start}`}>
            {isSelectedNote && (
              <span
                data-preview-edit-ui
                data-jianpu-selected-note-highlight
                className={selectedNoteClass}
                style={{
                  left: renderMode === 'editor' && selectionVisibleSpanUnits > 0
                    ? `${selectionLeftPercent}%`
                    : centerLeft,
                  top: `${metrics.digitCenterY}px`,
                  transform: renderMode === 'editor' && selectionVisibleSpanUnits > 0
                    ? 'translateY(-50%)'
                    : 'translate(-50%, -50%)',
                  width: renderMode === 'editor' && selectionVisibleSpanUnits > 0
                    ? `${selectionWidthPercent}%`
                    : `${Math.min(selectionMetrics.width, hitWidth)}px`,
                  height: `${selectionMetrics.height}px`,
                  borderRadius: selectionMetrics.radius
                }}
              />
            )}

            {isSelectedNote && renderMode !== 'editor' && (
              <NotationSelectionPointer data-preview-edit-ui data-jianpu-selected-note-pointer
                className="notation-note-pointer pointer-events-none absolute z-20"
                style={{ left: centerLeft, top: `var(--jianpu-voice-pointer-top, ${Math.max(metrics.digitCenterY + selectionMetrics.height / 2 + 3, cursorInkBottom + 1)}px)` }} />
            )}
            {hasTrailingInsertSpace && renderMode === 'editor' && (
              <span data-preview-edit-ui data-jianpu-selected-note-insert-caret
                className={selectedNoteInsertCaretClass}
                style={{ left: trailingInsertLeft, top: metrics.digitCenterY - selectionMetrics.height / 2, height: selectionMetrics.height }} />
            )}

            {onNoteClick && (
              <button
                type="button"
                data-preview-edit-ui
                className="absolute z-30 bg-transparent"
                style={{
                  left: centerLeft,
                  top: `${metrics.digitCenterY}px`,
                  transform: 'translate(-50%, -50%)',
                  width: `${hitWidth}px`,
                  height: `${hitMetrics.height}px`
                }}
                onMouseDown={(event) => event.preventDefault()}
                onClick={(event) => {
                  event.stopPropagation();
                  onNoteClick(note.tokenIndex, note.noteIndex, event);
                }}
                aria-label={`Select jianpu note ${note.noteIndex + 1} in beat ${note.tokenIndex + 1}`}
                aria-pressed={isSelectedNote}
              />
            )}
          </React.Fragment>
        );
      })}

      {layoutNotes.map((note) => {
        const xPercent = (note.xUnits / totalWidthUnits) * 100;
        const noteLocalUnits = note.xUnits - (note.tokenIndex * TOKEN_WIDTH_UNITS);
        const centerPx = useSnappedPixelCenter && containerWidth !== null
          ? getTokenAlignedPx(note.tokenIndex, noteLocalUnits)
          : null;
        const centerLeft = centerPx !== null ? `${centerPx}px` : `${xPercent}%`;
        const octaveShift = (note.pitch === '0' || note.pitch === '-') ? 0 : note.octave;
        // Render up to 3 stacked dots (relative is clamped to 2 upstream; absolute
        // multi-octave is rare — the cap just guards pathological layouts).
        const highDots = Math.min(3, Math.max(0, octaveShift));
        const lowDots = Math.min(3, Math.max(0, -octaveShift));
        const digit = note.pitch;
        const isSustain = digit === '-';
        const useDirectSustainPlacement = compact || renderMode === 'editor';
        const sustainWidth = metrics.digitFontSize * (renderMode === 'editor' ? 0.68 : compact ? 0.68 : 1.12);
        const snappedSustainWidth = useDirectSustainPlacement
          ? Math.max(6, Math.round(sustainWidth))
          : sustainWidth;
        const sustainHeight = Math.max(1.4, metrics.underlineStroke * 1.4);
        const snappedSustainHeight = useDirectSustainPlacement
          ? Math.max(1, Math.round(sustainHeight))
          : sustainHeight;
        const snappedSustainTop = useDirectSustainPlacement
          ? Math.round(metrics.digitCenterY - (snappedSustainHeight / 2))
          : metrics.digitCenterY;
        const useDirectDottedPlacement = renderMode === 'editor';
        const durationLevel = getDurationLevel(note);
        const graces = getJianpuGraceNotes(note);
        const graceWidth = 24 + 14 * Math.max(0, graces.length - 1);
        const graceBeamY = Math.max(14, ...graces.map(grace => grace.octave < 0 ? 15 + (Math.min(3, -grace.octave) - 1) * 2.5 : 14));
        const graceArcY = graces.length > 1 ? graceBeamY + 3 : 17;
        const graceHeight = Math.max(24, graceArcY + 7);
        const snappedDottedDotSize = useDirectDottedPlacement
          ? Math.max(2, Math.round(metrics.dottedDotSize))
          : metrics.dottedDotSize;
        const snappedDottedDotTop = useDirectDottedPlacement
          ? Math.round(metrics.digitCenterY - (snappedDottedDotSize / 2))
          : metrics.digitCenterY;
        const snappedHighDotTop = useDirectOctaveDotPlacement
          ? Math.round(metrics.highDotY - (snappedOctaveDotSize / 2))
          : metrics.highDotY;
        const snappedLowDotTop = lowDotTop(durationLevel);
        const accidentalShiftX = renderMode === 'editor'
          ? 0
          : compact
            ? 0.08 * scale
            : 0.2 * scale;
        const accidentalPreviewPullIn = renderMode === 'editor'
          ? 0
          : compact
            ? 2.6 * scale
            : 2.2 * scale;
        const accidentalTopY = renderMode === 'editor'
          ? metrics.digitCenterY
          : metrics.digitCenterY - (
            compact
              ? metrics.digitFontSize * 0.44
              : metrics.digitFontSize * 0.38
          );

        return (
          <React.Fragment key={`${note.tokenIndex}-${note.noteIndex}-${note.start}`}>
            {note.accent && (
              <svg
                data-jianpu-accent
                data-jianpu-accent-token={note.tokenIndex}
                data-jianpu-accent-note={note.noteIndex}
                aria-label="Accent"
                className="absolute pointer-events-none overflow-visible"
                viewBox="0 0 6 4"
                style={{
                  left: centerLeft,
                  top: `${Math.min(
                    metrics.digitCenterY - metrics.digitFontSize * 0.52,
                    highDots ? snappedHighDotTop - (highDots - 1) * octaveDotGap : Infinity,
                    note.triplet ? metrics.tripletY : Infinity,
                    note.slurStart || note.slurEnd ? metrics.slurBaseY - 4 * scale : Infinity
                  ) - 8 * scale}px`,
                  width: `${6 * scale}px`,
                  height: `${4 * scale}px`,
                  transform: 'translateX(-50%)',
                  color: notationColor
                }}
              >
                <path d="M0.5 0.5L5.5 2L0.5 3.5" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
            {graces.length > 0 && (
              <svg data-jianpu-grace-note="true" aria-label={`${graces.length === 1 ? 'Grace note' : 'Grace notes'} ${graces.map(grace => `${grace.accidental}${grace.pitch}`).join(' ')}`} className="absolute pointer-events-none overflow-visible" viewBox={`0 0 ${graceWidth} ${graceHeight}`} style={{ left: `calc(${centerLeft} - ${metrics.digitFontSize * ((note.accidental ? 1.65 : 1.3) + 1.6 * (graceWidth - 24) / 24)}px)`, top: `${metrics.digitCenterY - metrics.digitFontSize * 1.35}px`, width: `${metrics.digitFontSize * 1.6 * graceWidth / 24}px`, height: `${metrics.digitFontSize * 1.6 * graceHeight / 24}px`, color: symbolColor }}>
                {graces.map((grace, index) => (
                  <g key={index} data-jianpu-grace-index={index}>
                    <text data-jianpu-grace-pitch={grace.pitch} x={9 + index * 14} y="11" textAnchor="middle" fontSize="11" fontFamily={JIANPU_SYMBOL_FONT} fill="currentColor">{grace.pitch}</text>
                    {grace.accidental && <text x={index * 14} y="10" fontSize="8" fontFamily={JIANPU_SYMBOL_FONT} fill="currentColor">{grace.accidental === '#' ? '♯' : '♭'}</text>}
                    {Array.from({ length: Math.min(3, Math.abs(grace.octave)) }, (_, dot) => <circle key={dot} cx={9 + index * 14} cy={grace.octave > 0 ? 1 - dot * 2.5 : 13 + dot * 2.5} r="0.8" fill="currentColor" />)}
                  </g>
                ))}
                {graces.length > 1 && <path data-jianpu-grace-beam="true" d={`M4 ${graceBeamY} H${14 + (graces.length - 1) * 14}`} fill="none" stroke="currentColor" strokeWidth="1" />}
                <path d={`M9 ${graceArcY} Q${(graceWidth + 6) / 2} ${graceArcY + 5} ${graceWidth - 2} ${graceArcY + 2}`} fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
              </svg>
            )}
            {note.accidental && (
              <span
                className="absolute leading-none"
                style={{
                  left: centerPx !== null
                    ? `${centerPx - metrics.accidentalOffsetX - accidentalShiftX + accidentalPreviewPullIn}px`
                    : `calc(${xPercent}% - ${metrics.accidentalOffsetX + accidentalShiftX - accidentalPreviewPullIn}px)`,
                  top: `${accidentalTopY}px`,
                  transform: 'translate(-50%, -50%)',
                  fontSize: `${renderMode === 'editor'
                    ? metrics.accidentalFontSize
                    : note.accidental === '#'
                      ? metrics.accidentalFontSize * 1.14
                      : metrics.accidentalFontSize}px`,
                  fontFamily: JIANPU_SYMBOL_FONT,
                  color: symbolColor,
                  fontWeight: note.accidental === '#' ? 600 : 700
                }}
              >
                {note.accidental}
              </span>
            )}

            {isSustain ? (
              <span
                data-jianpu-onset={note.tokenIndex + note.unitStart / tokenCapacityUnits}
                className="absolute rounded-full bg-slate-700"
                style={{
                  left: useDirectSustainPlacement
                    ? centerPx !== null
                      ? `${centerPx - (snappedSustainWidth / 2)}px`
                      : `calc(${xPercent}% - ${snappedSustainWidth / 2}px)`
                    : centerLeft,
                  top: useDirectSustainPlacement
                    ? `${snappedSustainTop}px`
                    : `${metrics.digitCenterY}px`,
                  transform: useDirectSustainPlacement ? undefined : 'translate(-50%, -50%)',
                  width: `${snappedSustainWidth}px`,
                  height: `${snappedSustainHeight}px`,
                  backgroundColor: notationColor
                }}
              />
            ) : (
              <span
                data-jianpu-onset={note.tokenIndex + note.unitStart / tokenCapacityUnits}
                className="absolute font-medium text-slate-700 leading-none"
                style={{
                  left: centerLeft,
                  top: `${metrics.digitCenterY}px`,
                  transform: 'translate(-50%, -50%)',
                  fontSize: `${metrics.digitFontSize}px`,
                fontFamily: JIANPU_DIGIT_FONT,
                fontVariantNumeric: 'lining-nums tabular-nums',
                color: notationColor
              }}
            >
                {digit}
              </span>
            )}

            {note.dotted && (
              <span
                className="absolute rounded-full bg-slate-700"
                style={{
                  left: useDirectDottedPlacement
                    ? centerPx !== null
                      ? `${centerPx + metrics.dottedOffsetX - (snappedDottedDotSize / 2)}px`
                      : `calc(${xPercent}% + ${metrics.dottedOffsetX}px - ${snappedDottedDotSize / 2}px)`
                    : centerPx !== null
                      ? `${centerPx + metrics.dottedOffsetX}px`
                      : `calc(${xPercent}% + ${metrics.dottedOffsetX}px)`,
                  top: useDirectDottedPlacement
                    ? `${snappedDottedDotTop}px`
                    : `${metrics.digitCenterY}px`,
                  transform: useDirectDottedPlacement ? undefined : 'translate(-50%, -50%)',
                  width: `${snappedDottedDotSize}px`,
                  height: `${snappedDottedDotSize}px`,
                  backgroundColor: notationColor
                }}
              />
            )}

            {Array.from({ length: highDots }, (_, dotIndex) => (
              <span
                key={`high-${dotIndex}`}
                className="absolute rounded-full bg-slate-700"
                style={{
                  left: useDirectOctaveDotPlacement
                    ? centerPx !== null
                      ? `${centerPx + metrics.octaveDotOffsetX - (snappedOctaveDotSize / 2)}px`
                      : `calc(${xPercent}% + ${metrics.octaveDotOffsetX}px - ${snappedOctaveDotSize / 2}px)`
                    : centerPx !== null
                      ? `${centerPx + metrics.octaveDotOffsetX}px`
                      : `calc(${xPercent}% + ${metrics.octaveDotOffsetX}px)`,
                  top: useDirectOctaveDotPlacement
                    ? `${snappedHighDotTop - (dotIndex * octaveDotGap)}px`
                    : `${metrics.highDotY - (dotIndex * octaveDotGap)}px`,
                  transform: useDirectOctaveDotPlacement ? undefined : 'translate(-50%, -50%)',
                  width: `${snappedOctaveDotSize}px`,
                  height: `${snappedOctaveDotSize}px`,
                  backgroundColor: notationColor
                }}
              />
            ))}

            {Array.from({ length: lowDots }, (_, dotIndex) => (
              <span
                key={`low-${dotIndex}`}
                className="absolute rounded-full bg-slate-700"
                style={{
                  left: useDirectOctaveDotPlacement
                    ? centerPx !== null
                      ? `${centerPx + metrics.octaveDotOffsetX - (snappedOctaveDotSize / 2)}px`
                      : `calc(${xPercent}% + ${metrics.octaveDotOffsetX}px - ${snappedOctaveDotSize / 2}px)`
                    : centerPx !== null
                      ? `${centerPx + metrics.octaveDotOffsetX}px`
                      : `calc(${xPercent}% + ${metrics.octaveDotOffsetX}px)`,
                  top: useDirectOctaveDotPlacement
                    ? `${snappedLowDotTop + (dotIndex * octaveDotGap)}px`
                    : `${metrics.lowDotY + (dotIndex * octaveDotGap)}px`,
                  transform: useDirectOctaveDotPlacement ? undefined : 'translate(-50%, -50%)',
                  width: `${snappedOctaveDotSize}px`,
                  height: `${snappedOctaveDotSize}px`,
                  backgroundColor: notationColor
                }}
              />
            ))}
          </React.Fragment>
        );
      })}

      {slurSegments.length > 0 && (
        <svg
          className="absolute inset-0 h-full w-full overflow-visible pointer-events-none"
          viewBox={`0 0 ${containerWidth ?? totalWidthUnits} ${metrics.height}`}
          preserveAspectRatio="none"
        >
          {slurSegments.map((slur) => {
            if (
              compact &&
              slur.type === 'incoming' &&
              (slur.phrase
                ? previousNotationForCrossBar !== undefined && phraseIncomingCount > 0
                : previousNotationForCrossBar !== undefined && hasIncomingCrossBarSlur)
            ) {
              return null;
            }

            const isSelfSlur = slur.type === 'self' && slur.start && slur.end;
            const selfSpan = renderMode === 'editor' ? 12 : compact ? 10 : 18;
            const edgeOvershoot = renderMode === 'editor' ? 8 : compact ? 5 : 10;
            const startNote = resolveSlurAnchor(slur.start ?? null, layoutNotes, tokenCapacityUnits);
            const endNote = resolveSlurAnchor(slur.end ?? null, layoutNotes, tokenCapacityUnits);
            const outgoingPhraseCount = slurSegments.filter(segment => segment.phrase && segment.type === 'outgoing').length;
            const markedCrossBarNextEnd = compact && slur.type === 'outgoing'
              ? slur.phrase
                ? getJianpuPhraseSegments(nextCrossBarNotes, outgoingPhraseCount)
                  .find(segment => segment.type === 'incoming' && segment.incomingIndex === slur.depth)?.end ?? null
                : getJianpuTieSegments(nextCrossBarNotes, true).find(segment => segment.type === 'incoming')?.end ?? null
              : null;
            const crossBarNextEnd = resolveSlurAnchor(markedCrossBarNextEnd, nextCrossBarNotes, nextBeatUnits);
            const laneWidth = containerWidth ?? totalWidthUnits;
            const crossBarGap = compact ? 18 : 20;
            const slurAnchorXBias = compact ? 0 : renderMode === 'editor' ? 0 : -1.2;
            const rawStartX = startNote
              ? getRenderedNoteCenterX(startNote) + slurAnchorXBias
              : -edgeOvershoot;
            const rawEndX = crossBarNextEnd
              ? (destinationLane?.left ?? laneWidth + crossBarGap)
                + getProjectedPreviewNoteCenterX(crossBarNextEnd, destinationLane?.width ?? laneWidth) + slurAnchorXBias
              : endNote
                ? getRenderedNoteCenterX(endNote) + slurAnchorXBias
                : laneWidth + edgeOvershoot;
            const startX = isSelfSlur ? rawStartX - (selfSpan / 2) : rawStartX;
            const endX = isSelfSlur ? rawEndX + (selfSpan / 2) : rawEndX;
            const anchorY = getSlurAnchorY();
            const span = Math.max(10, endX - startX);
            const curveLift = Math.min(
              compact ? 10 : 18,
              Math.max(compact ? 4.6 : 7, span * (compact ? 0.24 : 0.22))
            );
            const phraseLayers = slur.phrase
              ? Math.max(1, Math.max(...slurSegments.filter(segment => segment.phrase).map(segment => segment.depth ?? 0)) + 1 - (slur.depth ?? 0))
              : 0;
            const controlY = Math.max(compact ? -10 : 1, anchorY - curveLift) - phraseLayers * (compact ? 8 : 10) * scale;
            const controlOffset = Math.max(4, span * 0.28);

            return (
              <path
                key={slur.key}
                data-jianpu-slur={slur.phrase ? undefined : slur.type}
                data-jianpu-phrase={slur.phrase ? slur.type : undefined}
                d={`M ${startX} ${anchorY} C ${startX + controlOffset} ${controlY} ${endX - controlOffset} ${controlY} ${endX} ${anchorY}`}
                fill="none"
                stroke={color ? notationColor : 'var(--notation-line-ink, rgba(71, 85, 105, 0.9))'}
                strokeWidth={compact ? 1 : renderMode === 'editor' ? 1.2 : 1.4}
                strokeLinecap="round"
              />
            );
          })}
        </svg>
      )}

      {onTokenClick && tokenList.map((_, tokenIndex) => {
        const leftPercent = ((tokenIndex * TOKEN_WIDTH_UNITS) / totalWidthUnits) * 100;
        const widthPercent = (TOKEN_WIDTH_UNITS / totalWidthUnits) * 100;

        return (
          <button
            key={`hit-${tokenIndex}`}
            data-preview-edit-ui
            type="button"
            className="absolute inset-y-0 z-10 bg-transparent"
            style={{
              left: `${leftPercent}%`,
              width: `${widthPercent}%`
            }}
            onMouseDown={(event) => event.preventDefault()}
            onClick={(event) => {
              event.stopPropagation();
              const rect = event.currentTarget.getBoundingClientRect();
              const relativeX = rect.width > 0
                ? (event.clientX - rect.left) / rect.width
                : 0.5;
              const slotIndex = Math.max(
                0,
                Math.min(
                  gridSlotCount - 1,
                  Math.floor(relativeX * gridSlotCount)
                )
              );
              onTokenClick(tokenIndex, slotIndex, event);
            }}
            aria-label={`Select jianpu beat ${tokenIndex + 1}`}
          />
        );
      })}
    </div>
  );
};

const MemoizedJianpu = React.memo(Jianpu);

export default function JianpuMeasure({ onTokenClick, onNoteClick, ...props }: JianpuProps) {
  const selectPosition = useStableNotationEvent(onTokenClick);
  const selectNote = useStableNotationEvent(onNoteClick);
  return <MemoizedJianpu {...props} onTokenClick={selectPosition} onNoteClick={selectNote} />;
}
