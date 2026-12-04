import NotationSelectionPointer from './NotationSelectionPointer';
import React from 'react';
import { useStableNotationEvent } from '../hooks/useStableEvent';
import { isRhythmTieNote } from '../utils/rhythmUtils';
import { getHeadCenterUnit, getRhythmEventGlyph, parseRhythmNotation, rationalizeRhythmDisplay, rhythmUnitsEqual } from '../utils/rhythmUtils';
import { buildCompactRhythmGeometry, getCompactRhythmCenterUnit, getTaperedRhythmTiePath } from '../lib/rhythmGeometry';
import { getBachGlyphAnchor, getBachHeadCenterOffsetEm } from '../lib/bachRhythmMetrics';
import CompactRhythmRenderer, { type CompactRhythmGlyphAnchor } from './CompactRhythmRenderer';
import BeatSlashGlyph from './BeatSlashGlyph';

interface RhythmNotationProps {
  notation: string;
  scoreOnsetCenter?: (unit: number) => number;
  timeSignature: string;
  compact?: boolean;
  scale?: number;
  beamOffsetUnits?: number;
  beamVerticalOffset?: number;
  beamStrokeScale?: number;
  tieVerticalOffset?: number;
  tieFontScale?: number;
  accentVerticalOffset?: number;
  accentHorizontalOffset?: number;
  accentScale?: number;
  beamGroups?: boolean;
  renderMode?: 'preview' | 'editor';
  showSubdivisionGrid?: boolean;
  selectionMode?: 'insert' | 'event';
  evenCompactSpacing?: boolean;
  className?: string;
  selectedEventIndex?: number | null;
  selectedInsertIndex?: number | null;
  showInsertCursor?: boolean;
  tieFromPrevious?: boolean;
  nextNotationForCrossBar?: string;
  continuesOnNextLine?: boolean;
  nextVoiceId?: string;
  nextTimeSignatureForCrossBar?: string;
  color?: string;
  onEventSelect?: (eventIndex: number, event?: React.MouseEvent<HTMLElement>) => void;
  onInsertSelect?: (insertIndex: number, event?: React.MouseEvent<HTMLElement>) => void;
}

const RhythmNotation: React.FC<RhythmNotationProps> = ({
  notation,
  scoreOnsetCenter,
  timeSignature,
  compact = false,
  scale = 1,
  beamOffsetUnits = 0,
  beamVerticalOffset = 0,
  beamStrokeScale = 1,
  tieVerticalOffset = 0,
  tieFontScale = 1,
  accentVerticalOffset = 0,
  accentHorizontalOffset = 0,
  accentScale = 1,
  beamGroups = true,
  renderMode = 'preview',
  showSubdivisionGrid = false,
  selectionMode = 'insert',
  evenCompactSpacing = compact && renderMode === 'preview',
  className = '',
  selectedEventIndex = null,
  selectedInsertIndex = null,
  showInsertCursor = false,
  tieFromPrevious = false,
  nextNotationForCrossBar,
  continuesOnNextLine = false,
  nextVoiceId,
  nextTimeSignatureForCrossBar,
  color,
  onEventSelect,
  onInsertSelect
}) => {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const touchHit = React.useRef<HTMLButtonElement | null>(null);
  const [layoutWidth, setLayoutWidth] = React.useState(0);
  const [compactGlyphAnchors, setCompactGlyphAnchors] = React.useState<Record<number, CompactRhythmGlyphAnchor>>({});
  const [measuredNextCrossBarEndPercent, setMeasuredNextCrossBarEndPercent] = React.useState<number | null>(null);
  const isEmpty = !notation.trim();
  const { parsed, glyphs, accents, ties } = React.useMemo(
    () => rationalizeRhythmDisplay(notation, timeSignature, { beamGroups }),
    [beamGroups, notation, timeSignature]
  );
  const hasCrossHeads = parsed.events.some((event) => event.crossHead);
  const useGeometryRenderer = compact || hasCrossHeads;
  const geometryScale = compact ? scale : scale * (30 / 17);
  const handleCompactGlyphAnchorsChange = React.useCallback((next: Record<number, CompactRhythmGlyphAnchor>) => {
    setCompactGlyphAnchors((current) => {
      const currentKeys = Object.keys(current);
      const nextKeys = Object.keys(next);
      const equal = currentKeys.length === nextKeys.length && currentKeys.every((key) => {
        const eventIndex = Number(key);
        return Boolean(
          current[eventIndex]
          && next[eventIndex]
          && Math.abs(current[eventIndex].noteheadTop - next[eventIndex].noteheadTop) < 0.01
          && Math.abs(current[eventIndex].noteheadBottom - next[eventIndex].noteheadBottom) < 0.01
        );
      });
      return equal ? current : next;
    });
  }, []);

  React.useLayoutEffect(() => {
    if (!useGeometryRenderer) return undefined;

    const root = rootRef.current;
    if (!root) return undefined;
    const measure = () => {
      // The whole preview sheet is scaled with a CSS transform. A bounding
      // rect includes that visual scale, while the SVG below still lays out in
      // the element's untransformed CSS coordinate space. Feeding the scaled
      // width into its viewBox applies the preview zoom a second time and
      // compresses compact rhythm notation on narrow/mobile previews.
      const nextWidth = root.clientWidth || root.offsetWidth || root.getBoundingClientRect().width;
      if (nextWidth > 0) {
        setLayoutWidth((current) => Math.abs(current - nextWidth) < 0.25 ? current : nextWidth);
      }
    };

    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  }, [useGeometryRenderer, isEmpty]);

  const { beats, beatUnits, barUnits, overflow } = parsed;
  const baseMinHeight = (compact ? 16 : 58) * scale;
  const hasRhythmError = overflow || parsed.invalidTokens.length > 0;
  const stroke = hasRhythmError ? '#dc2626' : (color || 'var(--notation-rhythm-ink, #111827)');
  const guide = overflow ? 'rgba(220, 38, 38, 0.16)' : 'rgba(17, 24, 39, 0.08)';
  const crossBarMeasurementVersion = 5;
  const crossBarNoteheadOvershootPx = compact ? 0.6 : 1.4;
  const tieStrokeWidth = (compact ? 0.9 : 1.15) * Math.max(0.9, Math.min(1.25, tieFontScale));
  const glyphFontSize = (compact ? 13 : 28) * scale;
  const editorGlyphFontSize = (compact ? 17 : 30) * scale;
  const editorBeamTop = (compact ? -2.8 : 6.6) * scale;
  const editorBeamGap = (compact ? 1.5 : 3.6) * scale;
  const editorBeamVisualExtension = compact ? 0.01 : 0.03;
  const useEditorStyleRenderer = renderMode === 'editor' || renderMode === 'preview';
  const previewRendererScale = 1;
  const effectiveBeamTop = (renderMode === 'preview' ? editorBeamTop + (compact ? 0.5 : 1.2) : editorBeamTop) + beamVerticalOffset;
  const editorBeamStroke = { primary: compact ? 1.15 : 1.55, secondary: compact ? 1.05 : 1.45 };
  const visibleEvents = parsed.events.filter((event) => !event.isHidden);
  const getCompactDisplayCenterUnit = React.useCallback((
    event: typeof visibleEvents[number],
    _options?: { beamed?: boolean }
  ) => {
    if (scoreOnsetCenter) return scoreOnsetCenter(event.startUnit);
    if (event.isSlash) {
      return event.startUnit + (event.durationUnits / 2);
    }
    if (useGeometryRenderer) {
      return getCompactRhythmCenterUnit(event);
    }
    return event.isRest ? event.startUnit + (event.durationUnits / 2) : getHeadCenterUnit(event);
  }, [scoreOnsetCenter, useGeometryRenderer]);
  const tripletGroups = React.useMemo(() => {
    const groups: Array<{
      key: string;
      base: 'h' | 'q' | 'e' | 's';
      bracketStartUnit: number;
      bracketEndUnit: number;
      centerUnit: number;
    }> = [];

    for (let index = 0; index <= visibleEvents.length - 3; index += 1) {
      const run = visibleEvents.slice(index, index + 3);
      const [first, second, third] = run;
      if (!first.triplet || !second.triplet || !third.triplet) continue;
      if (first.base !== second.base || first.base !== third.base) continue;
      if (first.base === 'w') continue;
      if (!rhythmUnitsEqual(first.endUnit, second.startUnit) || !rhythmUnitsEqual(second.endUnit, third.startUnit)) continue;

      const getTripletAnchorUnit = (event: typeof visibleEvents[number]) => (
        event.isRest ? event.startUnit + (event.durationUnits / 2) : getHeadCenterUnit(event) + 0.18
      );
      const firstAnchor = getTripletAnchorUnit(first);
      const secondAnchor = getTripletAnchorUnit(second);
      const thirdAnchor = getTripletAnchorUnit(third);
      const bracketExtension = first.base === 'h' || first.base === 'q' ? 0.18 : 0;
      groups.push({
        key: `${first.index}-${second.index}-${third.index}`,
        base: first.base,
        bracketStartUnit: firstAnchor - bracketExtension,
        bracketEndUnit: thirdAnchor + bracketExtension,
        centerUnit: secondAnchor
      });
      index += 2;
    }

    return groups;
  }, [visibleEvents]);
  const hasCompactTriplets = compact && tripletGroups.length > 0;
  const minHeight = hasCompactTriplets
    ? Math.max(baseMinHeight, 24 * scale)
    : baseMinHeight;
  // Bach's up-stem noteheads extend below the compact view box. Use the
  // measured lower outline when available; this fallback only covers the
  // first paint before the browser has reported SVG font bounds.
  const fallbackCompactTieAnchorY = (minHeight / 2) + (10.31 * scale);
  const tieAnchorY = compact
    ? fallbackCompactTieAnchorY
    : ((46.1 + (renderMode === 'editor' ? -1.3 : 0) + tieVerticalOffset) * scale);
  const compactTieEndpointGap = 0.65 * scale;
  const rhythmContentTop = '50%';
  const visualBeamTop = effectiveBeamTop;
  const compactGeometry = React.useMemo(() => (
    useGeometryRenderer
      ? buildCompactRhythmGeometry(visibleEvents, {
          width: layoutWidth || 100,
          height: minHeight,
          barUnits,
          beatUnits,
          beamGroups,
          scoreOnsetCenter,
          scale: geometryScale
        })
      : null
  ), [barUnits, beatUnits, beamGroups, useGeometryRenderer, layoutWidth, minHeight, geometryScale, scoreOnsetCenter, visibleEvents]);
  const cursorUnits = React.useMemo(() => {
    if (visibleEvents.length === 0) {
      return [0];
    }

    const units: number[] = [];
    let cursor = 0;

    visibleEvents.forEach((event) => {
      while (cursor + 1 < event.startUnit) {
        units.push(cursor);
        cursor += 1;
      }
      if (event.startUnit - cursor > 0.001 && Math.abs(cursor - Math.round(cursor)) > 0.001) units.push(cursor);
      units.push(event.startUnit);
      cursor = event.endUnit;
    });

    units.push(Math.min(cursor, barUnits));
    return Array.from(new Set(units)).sort((a, b) => a - b);
  }, [barUnits, visibleEvents]);
  // A short attack can move outside its original duration box when it shares a chord column.
  // Split the selectable strip between the printed heads; selection still returns musical time.
  const hasEventTargets = Boolean(onEventSelect || (selectionMode === 'insert' && onInsertSelect));
  const scoreHitRegions = React.useMemo(() => {
    if (!scoreOnsetCenter || !hasEventTargets) return undefined;
    const centers = cursorUnits.map(scoreOnsetCenter);
    // Keep each written event clickable throughout its duration. Shift a boundary only when a
    // printed head would otherwise land on the wrong side; keep a small target at the barline.
    const edges = cursorUnits.map((unit, index) => {
      if (!index) return 0;
      const edge = rhythmUnitsEqual(unit, barUnits) ? unit - (unit - cursorUnits[index - 1]) / 4 : unit;
      return edge > centers[index - 1] && edge < centers[index] ? edge : (centers[index - 1] + centers[index]) / 2;
    });
    return new Map(cursorUnits.map((unit, index) => [unit, { start: edges[index], end: edges[index + 1] ?? barUnits }]));
  }, [barUnits, cursorUnits, hasEventTargets, scoreOnsetCenter]);
  const selectedCursorUnit = selectedInsertIndex;
  const selectedSlotVisual = React.useMemo(() => {
    if (selectedCursorUnit === null || selectedCursorUnit < 0) {
      return null;
    }

    const eventAtInsert = visibleEvents.find((event) => Math.abs(event.startUnit - selectedCursorUnit) < 0.001);
    if (eventAtInsert) {
      return {
        kind: 'event' as const,
        event: eventAtInsert,
        centerUnit: getCompactDisplayCenterUnit(eventAtInsert)
      };
    }

    const insertUnit = selectedCursorUnit;
    const nextEvent = visibleEvents.find((event) => event.startUnit >= insertUnit + 0.001);
    const availableUnits = Math.max(0, (nextEvent?.startUnit ?? barUnits) - insertUnit);

    if (availableUnits <= 0.001) return null;

    const inferredBase =
      availableUnits >= 4 ? 'q' :
      availableUnits >= 2 ? 'e' :
      's';
    const inferredUnits = inferredBase === 'q' ? 4 : inferredBase === 'e' ? 2 : 1;

    return {
      kind: 'ghost' as const,
      startUnit: insertUnit,
      durationUnits: Math.min(availableUnits, inferredUnits),
      base: inferredBase as 'q' | 'e' | 's'
    };
  }, [barUnits, getCompactDisplayCenterUnit, selectedCursorUnit, visibleEvents]);
  const activeBeatIndex = Math.max(0, Math.min(beats - 1, Math.floor((selectedCursorUnit ?? 0) / beatUnits)));
  const beatStartUnit = activeBeatIndex * beatUnits;
  // The frame tracks the starting beat. The arrow follows the printed note, even when it spans several beats.
  const pointerUnit = selectedSlotVisual?.kind === 'event'
    ? selectedSlotVisual.centerUnit
    : Math.max(0, Math.min(barUnits, selectedCursorUnit ?? 0));
  const pointerPercent = pointerUnit / barUnits * 100;
  const hasSingleWholeEvent = visibleEvents.length === 1 && visibleEvents[0].base === 'w';
  const editorEventFontSize = (event: typeof visibleEvents[number]) =>
    hasSingleWholeEvent && event.durationUnits >= barUnits && !event.isSlash ? editorGlyphFontSize * 1.16 : editorGlyphFontSize;

  const unitToPercent = (unit: number) => `${(unit * 100) / Math.max(1, barUnits)}%`;
  const unitToPercentNumber = (unit: number) => (unit * 100) / Math.max(1, barUnits);
  const getEditorBeamAnchorUnit = (event: typeof visibleEvents[number]) => getHeadCenterUnit(event) + 0.18;
  const getTripletLayout = (base: 'h' | 'q' | 'e' | 's') => {
    const isBeamedBase = base === 'e' || base === 's';
    const tripletVerticalLift = (compact ? 0 : 5.0) * scale;
    const rawBracketY = compact
      ? (isBeamedBase ? visualBeamTop : visualBeamTop - (2.6 * scale))
      : Math.max(3.8 * scale, isBeamedBase ? effectiveBeamTop - (2.6 * scale) : 5.2 * scale);
    const bracketY = rawBracketY - tripletVerticalLift;
    const numberY = compact
      ? bracketY - (4.1 * scale)
      : bracketY - (3.1 * scale);

    return {
      bracketY,
      bracketDrop: compact ? 2.1 : 3,
      numberY,
      numberGap: compact ? 1.25 : 1.7
    };
  };
  const visibleSelectableEvents = React.useMemo(
    () => visibleEvents,
    [visibleEvents]
  );
  const nextCrossBarPlayableHeadPercent = React.useMemo(() => {
    const last = parsed.events.at(-1);
    if (!last?.tieAfter || !rhythmUnitsEqual(last.endUnit, parsed.barUnits) || !nextNotationForCrossBar?.trim()) {
      return null;
    }

    const nextParsed = parseRhythmNotation(nextNotationForCrossBar, nextTimeSignatureForCrossBar || timeSignature);
    const firstPlayableEvent = nextParsed.events[0];
    if (!isRhythmTieNote(firstPlayableEvent)) {
      return null;
    }

    return (getHeadCenterUnit(firstPlayableEvent) * 100) / Math.max(1, nextParsed.barUnits);
  }, [nextNotationForCrossBar, nextTimeSignatureForCrossBar, parsed, timeSignature]);
  React.useEffect(() => {
    if (renderMode !== 'preview' || nextCrossBarPlayableHeadPercent === null || !parsed.events.at(-1)?.tieAfter) {
      setMeasuredNextCrossBarEndPercent(null);
      return;
    }

    const currentRoot = rootRef.current;
    if (!currentRoot) {
      setMeasuredNextCrossBarEndPercent(null);
      return;
    }

    let frameId: number | null = null;

    const measure = () => {
      frameId = null;
      const sourceRoot = rootRef.current;
      if (!sourceRoot) {
        setMeasuredNextCrossBarEndPercent(null);
        return;
      }

      const scope = sourceRoot.closest<HTMLElement>('[data-rhythm-measure-row]');
      const rhythmRoots: HTMLElement[] = scope
        ? Array.from(scope.querySelectorAll<HTMLElement>('[data-rhythm-notation]'))
        : Array.from(document.querySelectorAll<HTMLElement>('[data-rhythm-notation]'));
      const voiceId = sourceRoot.closest<HTMLElement>('[data-rhythm-voice]')?.dataset.rhythmVoice ?? 'primary';
      const sourceIndex = rhythmRoots.indexOf(sourceRoot);
      const sourceBar = sourceRoot.closest('.sheet-bar');
      const nextRoot = rhythmRoots.slice(sourceIndex + 1).find(root =>
        (!sourceBar || root.closest('.sheet-bar') !== sourceBar)
        && (root.closest<HTMLElement>('[data-rhythm-voice]')?.dataset.rhythmVoice ?? 'primary') === (nextVoiceId ?? voiceId));
      const firstNextGlyph = nextRoot?.querySelector<HTMLElement>('[data-rhythm-glyph]');

      if (!firstNextGlyph) {
        setMeasuredNextCrossBarEndPercent(null);
        return;
      }

      const sourceRect = sourceRoot.getBoundingClientRect();
      const overlayRect = sourceRoot.querySelector<HTMLElement>('[data-rhythm-overlay]')?.getBoundingClientRect() ?? sourceRect;
      const glyphRect = firstNextGlyph.getBoundingClientRect();
      if (overlayRect.width <= 0 || glyphRect.width <= 0) {
        setMeasuredNextCrossBarEndPercent(null);
        return;
      }

      const glyphCenterX = (glyphRect.left + glyphRect.right) / 2;
      const nextPercent = ((glyphCenterX + crossBarNoteheadOvershootPx - overlayRect.left) / overlayRect.width) * 100;
      const clampedPercent = Math.max(100, Math.min(220, nextPercent));

      setMeasuredNextCrossBarEndPercent((current) => (
        current !== null && Math.abs(current - clampedPercent) < 0.1 ? current : clampedPercent
      ));
    };

    const scheduleMeasure = () => {
      if (frameId !== null) return;
      frameId = window.requestAnimationFrame(measure);
    };

    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(scheduleMeasure);
    observer?.observe(currentRoot);
    if (currentRoot.parentElement) {
      observer?.observe(currentRoot.parentElement);
    }
    scheduleMeasure();
    const delayedMeasureId = window.setTimeout(scheduleMeasure, 120);
    const settledMeasureId = window.setTimeout(scheduleMeasure, 320);
    window.addEventListener('resize', scheduleMeasure);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      window.clearTimeout(delayedMeasureId);
      window.clearTimeout(settledMeasureId);
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, [crossBarMeasurementVersion, crossBarNoteheadOvershootPx, glyphs.length, nextCrossBarPlayableHeadPercent, nextVoiceId, parsed.events, renderMode]);
  const editorBeamGroups = React.useMemo(() => {
    if (!useEditorStyleRenderer || !beamGroups) return [];

    const groups: Array<{
      eventIndices: number[];
      primaryStartUnit: number;
      primaryEndUnit: number;
      secondaryRuns: Array<{ startUnit: number; endUnit: number }>;
      secondaryTicks: Array<{ startUnit: number; endUnit: number }>;
    }> = [];
    let current: typeof visibleEvents = [];

    const canGroup = (event: typeof visibleEvents[number]) => (
      !event.isRest && !event.isSlash && (event.base === 'e' || event.base === 's')
    );

    const flush = () => {
      if (current.length < 2) {
        current = [];
        return;
      }

      const secondaryRuns: Array<{ startUnit: number; endUnit: number }> = [];
      const secondaryTicks: Array<{ startUnit: number; endUnit: number }> = [];
      let sixteenthRun: typeof visibleEvents = [];

      const flushSixteenthRun = () => {
        if (sixteenthRun.length >= 2) {
          secondaryRuns.push({
            startUnit: getEditorBeamAnchorUnit(sixteenthRun[0]),
            endUnit: getEditorBeamAnchorUnit(sixteenthRun[sixteenthRun.length - 1])
          });
        }
        sixteenthRun = [];
      };

      current.forEach((event, index) => {
        const next = current[index + 1];
        const previous = current[index - 1];
        if (event.base === 's') {
          sixteenthRun.push(event);

          const previousIsSixteenth = previous?.base === 's' && rhythmUnitsEqual(previous.endUnit, event.startUnit);
          const nextIsSixteenth = next?.base === 's' && rhythmUnitsEqual(event.endUnit, next.startUnit);

          if (!previousIsSixteenth && !nextIsSixteenth) {
            const center = getEditorBeamAnchorUnit(event);
            const partialLength = 0.44;
            const edgePartialLength = 0.5;
            secondaryTicks.push(
              index === 0
                ? { startUnit: center, endUnit: center + edgePartialLength }
                : index === current.length - 1
                  ? { startUnit: center - edgePartialLength, endUnit: center }
                  : { startUnit: center - (partialLength / 2), endUnit: center + (partialLength / 2) }
            );
          }
        } else {
          flushSixteenthRun();
        }

        if (!next || next.base !== 's' || !rhythmUnitsEqual(next.startUnit, event.endUnit)) {
          flushSixteenthRun();
        }
      });

      groups.push({
        eventIndices: current.map((event) => event.index),
        primaryStartUnit: getEditorBeamAnchorUnit(current[0]),
        primaryEndUnit: getEditorBeamAnchorUnit(current[current.length - 1]),
        secondaryRuns,
        secondaryTicks
      });

      current = [];
    };

    visibleEvents.forEach((event, index) => {
      const previous = current[current.length - 1];
      const sameBeatAsPrevious = previous
        ? Math.floor((previous.startUnit + 0.001) / beatUnits) === Math.floor((event.startUnit + 0.001) / beatUnits)
        : true;
      const contiguousWithPrevious = previous
        ? rhythmUnitsEqual(previous.endUnit, event.startUnit)
        : true;

      if (
        canGroup(event)
        && sameBeatAsPrevious
        && contiguousWithPrevious
      ) {
        current.push(event);
      } else {
        flush();
        if (canGroup(event)) {
          current = [event];
        }
      }

      if (index === visibleEvents.length - 1) {
        flush();
      }
    });

    return groups;
  }, [beatUnits, beamGroups, useEditorStyleRenderer, visibleEvents]);
  const editorBeamedEventIndices = React.useMemo(
    () => new Set(editorBeamGroups.flatMap((group) => group.eventIndices)),
    [editorBeamGroups]
  );
  let pointerInkOffset = 0;
  if (showInsertCursor && selectedSlotVisual?.kind === 'event' && !selectedSlotVisual.event.isSlash) {
    const { event } = selectedSlotVisual;
    const beamed = compactGeometry
      ? compactGeometry.beams.some(beam => beam.eventIndices.includes(event.index))
      : editorBeamedEventIndices.has(event.index);
    const base = beamed || event.crossHead ? 'q' : event.base;
    const inkOffset = getBachHeadCenterOffsetEm(base, event.isRest);
    pointerInkOffset = compactGeometry
      ? (inkOffset + getBachGlyphAnchor(base, event.isRest).xEm) * editorGlyphFontSize
      : inkOffset * editorEventFontSize(event);
  }
  const getTieVisualHeadUnit = React.useCallback((event: typeof visibleEvents[number]) => (
    getCompactDisplayCenterUnit(event, {
      beamed: editorBeamedEventIndices.has(event.index) && !event.isRest && !event.isSlash && (event.base === 'e' || event.base === 's')
    })
  ), [editorBeamedEventIndices, getCompactDisplayCenterUnit]);
  const displayTies = React.useMemo(() => {
    const nextTies = ties.map((tie) => {
      const startEvent = visibleEvents.find((event) => event.index === tie.eventIndex);
      const endEvent = startEvent
        ? visibleEvents.find((event) => !event.isRest && !event.isHidden && !event.isSlash && rhythmUnitsEqual(event.startUnit, startEvent.endUnit))
        : undefined;

      return {
        ...tie,
        startHeadUnit: startEvent ? getTieVisualHeadUnit(startEvent) : tie.startHeadUnit,
        endHeadUnit: endEvent ? getTieVisualHeadUnit(endEvent) : tie.endHeadUnit
      };
    });
    const firstPlayableEvent = parsed.events[0];
    const lastPlayableEvent = parsed.events.at(-1);

    if (tieFromPrevious && isRhythmTieNote(firstPlayableEvent)) {
      const endHeadUnit = getTieVisualHeadUnit(firstPlayableEvent);
      if (endHeadUnit > 0.12) {
        nextTies.unshift({
          eventIndex: -1,
          startUnit: 0,
          endUnit: endHeadUnit,
          startHeadUnit: 0,
          endHeadUnit,
          crossesBeat: false,
          crossBarSegment: 'incoming'
        });
      }
    }

    if (lastPlayableEvent?.tieAfter && rhythmUnitsEqual(lastPlayableEvent.endUnit, barUnits)
      && (nextCrossBarPlayableHeadPercent !== null || continuesOnNextLine)) {
      const startHeadUnit = getTieVisualHeadUnit(lastPlayableEvent);
      if (barUnits - startHeadUnit > 0.12) {
        nextTies.push({
          eventIndex: lastPlayableEvent.index,
          startUnit: startHeadUnit,
          endUnit: barUnits,
          startHeadUnit,
          endHeadUnit: barUnits,
          crossesBeat: false,
          crossBarSegment: 'outgoing'
        });
      }
    }

    return nextTies;
  }, [barUnits, continuesOnNextLine, getTieVisualHeadUnit, nextCrossBarPlayableHeadPercent, parsed.events, tieFromPrevious, ties, visibleEvents]);

  const selectNearestInsertSlot = (clientX: number, event?: React.MouseEvent<HTMLElement>) => {
    if (!onInsertSelect || !rootRef.current) return;

    const rect = rootRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;

    const relativeX = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const targetUnit = (relativeX / rect.width) * barUnits;

    let nearestIndex = 0;
    let nearestDistance = Number.POSITIVE_INFINITY;

    cursorUnits.forEach((unit, index) => {
      const distance = Math.abs((scoreOnsetCenter?.(unit) ?? unit) - targetUnit);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestIndex = index;
      }
    });

    onInsertSelect(cursorUnits[nearestIndex] ?? 0, event);
  };

  const selectNearestEvent = (clientX: number, event?: React.MouseEvent<HTMLElement>) => {
    if (!onEventSelect || !rootRef.current || visibleSelectableEvents.length === 0) return;

    const rect = rootRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;

    const relativeX = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const targetUnit = (relativeX / rect.width) * barUnits;

    let nearestEvent = visibleSelectableEvents[0];
    let nearestDistance = Number.POSITIVE_INFINITY;

    visibleSelectableEvents.forEach((event) => {
      const centerUnit = scoreOnsetCenter?.(event.startUnit) ?? event.startUnit + (event.durationUnits / 2);
      const distance = Math.abs(centerUnit - targetUnit);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestEvent = event;
      }
    });

    onEventSelect(nearestEvent.index, event);
  };

  if (isEmpty && renderMode !== 'editor' && !(selectionMode === 'insert' && showInsertCursor && selectedCursorUnit !== null)) {
    return (
      <div className={`flex items-center justify-center text-[10px] text-gray-300 italic ${className}`}>
        No Rhythm
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      data-rhythm-notation
      data-score-rhythm-grid={scoreOnsetCenter ? true : undefined}
      onPointerUpCapture={scoreHitRegions ? (event) => {
        // On scaled scores Chrome may snap the click to a neighboring button; the release
        // coordinates still identify the ink the player actually tapped.
        touchHit.current = event.pointerType === 'touch'
          ? document.elementFromPoint?.(event.clientX, event.clientY)?.closest<HTMLButtonElement>('button[data-preview-edit-ui]') ?? null
          : null;
      } : undefined}
      onClickCapture={scoreHitRegions ? (event) => {
        const hit = touchHit.current;
        touchHit.current = null;
        if (event.detail && hit && event.currentTarget.contains(hit) && (event.target as Element).closest('button') !== hit) {
          event.preventDefault();
          event.stopPropagation();
          hit.click();
        }
      } : undefined}
      className={`relative w-full ${className}`}
      style={{ minHeight: `${minHeight}px` }}
      onMouseDown={(e) => {
        if (selectionMode === 'event' ? !onEventSelect : !onInsertSelect) return;
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
      }}
      onClick={(e) => {
        if (selectionMode === 'event' ? !onEventSelect : !onInsertSelect) return;
        if (e.target !== e.currentTarget) return;
        e.stopPropagation();
        if (selectionMode === 'event') {
          selectNearestEvent(e.clientX, e);
        } else {
          selectNearestInsertSlot(e.clientX, e);
        }
      }}
    >
      {!compact && Array.from({ length: beats + 1 }).map((_, idx) => {
        const left = unitToPercent(idx * beatUnits);
        return (
          <div
            key={`guide-${idx}`}
            className="absolute top-0"
            style={{
              left,
              height: '100%',
              borderLeft: `1px solid ${renderMode === 'editor' ? 'rgba(99, 102, 241, 0.08)' : guide}`,
              opacity: idx === 0 || idx === beats ? 1 : renderMode === 'editor' ? 0.52 : 0.9
            }}
          />
        );
      })}

      {showSubdivisionGrid && (
        <>
          {Array.from({ length: barUnits + 1 }).map((_, idx) => {
            const left = unitToPercent(idx);
            const isBeatBoundary = idx % beatUnits === 0;

            return (
              <div
                key={`subdivision-${idx}`}
                className="absolute top-[2px] bottom-[2px] pointer-events-none"
                style={{
                  left,
                  width: isBeatBoundary ? '2px' : '1px',
                  transform: 'translateX(-50%)',
                  backgroundColor: isBeatBoundary ? 'rgba(99, 102, 241, 0.22)' : 'rgba(99, 102, 241, 0.10)',
                  borderRadius: '999px'
                }}
              />
            );
          })}
        </>
      )}

      <div
        data-rhythm-overlay
        className="absolute inset-0 z-[1] pointer-events-none"
        style={{
          transform: `scale(${previewRendererScale})`,
          transformOrigin: 'center center'
        }}
      >
      {!useGeometryRenderer && accents.length > 0 && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
          viewBox={`0 0 100 ${minHeight}`}
          preserveAspectRatio="none"
        >
          {accents.map((accent) => {
            const accentEvent = visibleEvents.find((event) => event.index === accent.eventIndex);
            const accentIsBeamed = Boolean(
              accentEvent
              && editorBeamedEventIndices.has(accentEvent.index)
              && !accentEvent.isRest
              && (accentEvent.base === 'e' || accentEvent.base === 's')
            );
            const centerUnit = accentEvent
              ? getCompactDisplayCenterUnit(accentEvent, { beamed: accentIsBeamed })
              : accent.centerUnit;
            const x = (centerUnit * 100) / Math.max(1, barUnits) + accentHorizontalOffset;
            const accentGlyphTranslateRatio = accentEvent?.base === 'w'
              ? 0.53
              : accentEvent?.base === 'h'
                ? 0.5
                : accentIsBeamed && renderMode === 'editor'
                  ? 0.54
                  : 0.485;
            const accentGlyphTop = (minHeight / 2) - (editorGlyphFontSize * accentGlyphTranslateRatio);
            const accentY = compact
              ? accentGlyphTop - (3.2 * scale) + (accentVerticalOffset * scale)
              : (-2 + accentVerticalOffset) * scale;
            return (
              <path
                data-rhythm-accent
                key={`accent-${accent.eventIndex}`}
                d={`M ${x - (1.3 * accentScale)} ${accentY - (2.3 * accentScale)} L ${x + (1.3 * accentScale)} ${accentY} M ${x - (1.3 * accentScale)} ${accentY + (2.3 * accentScale)} L ${x + (1.3 * accentScale)} ${accentY}`}
                fill="none"
                stroke={stroke}
                strokeWidth={1 * Math.max(0.8, accentScale)}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>
      )}

      {displayTies.length > 0 && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
          viewBox={`0 0 100 ${minHeight}`}
          preserveAspectRatio="none"
        >
          {displayTies.map((tie, tieIndex) => {
            const isIncomingCrossBar = tie.crossBarSegment === 'incoming';
            const isOutgoingCrossBar = tie.crossBarSegment === 'outgoing';
            const isCrossBarTie = isIncomingCrossBar || isOutgoingCrossBar;
            const projectsToNextBar = (
              renderMode === 'preview'
              && isOutgoingCrossBar
              && nextCrossBarPlayableHeadPercent !== null
            );
            // Each cross-bar half terminates a tiny bit past its own bar edge,
            // so the two halves visually meet in the gap between bars.
            const crossBarMeetOvershoot = compact ? 3.5 : 4.5;
            const projectedCrossBarGap = compact ? 22 : 24;
            const startX = isIncomingCrossBar
              ? -crossBarMeetOvershoot
              : unitToPercentNumber(tie.startHeadUnit);
            const projectedEndX = measuredNextCrossBarEndPercent ?? (
              100 + projectedCrossBarGap + (nextCrossBarPlayableHeadPercent ?? 0)
            );
            const endX = projectsToNextBar
              ? projectedEndX
              : isOutgoingCrossBar
              ? 100 + crossBarMeetOvershoot
              : unitToPercentNumber(tie.endHeadUnit);
            // For half-arc geometry, estimate the would-be full span so the
            // half curves match the visual depth they'd have as one arc.
            const fullCrossBarSpan = isCrossBarTie
              ? (() => {
                  const ownContribution = isOutgoingCrossBar
                    ? 100 - unitToPercentNumber(tie.startHeadUnit)
                    : unitToPercentNumber(tie.endHeadUnit);
                  const peerContribution = isOutgoingCrossBar
                    ? (nextCrossBarPlayableHeadPercent ?? 8)
                    : 8;
                  return Math.max(8, ownContribution + peerContribution + (compact ? 7 : 9));
                })()
              : 0;
            const span = Math.max(1.8, endX - startX);
            const controlOffset = projectsToNextBar
              ? Math.max(3.2, Math.min(span * 0.31, span / 2 - 1.2))
              : isCrossBarTie
                ? Math.max(2.8, Math.min(span * (compact ? 0.42 : 0.38), span / 2 - 0.8))
                : Math.max(1.2, span * 0.28);
            const curveDepth = (
              isCrossBarTie
                ? Math.min(
                    compact ? 5.2 : 6.2,
                    Math.max(compact ? 3.6 : 4.1, fullCrossBarSpan * (compact ? 0.22 : 0.13))
                  )
                : Math.min(
                    compact ? 4.2 : 8.6,
                    Math.max(compact ? 2.3 : 4.8, span * (compact ? 0.34 : 0.24))
                  )
            ) * Math.max(0.92, Math.min(1.18, tieFontScale)) * (compact ? scale : 1);
            const crossBarVerticalShift = isCrossBarTie && renderMode === 'preview'
              ? (compact ? 0 : 1.25)
              : 0;
            const tieStartEvent = isIncomingCrossBar
              ? visibleEvents.find((event) => !event.isRest)
              : visibleEvents.find((event) => event.index === tie.eventIndex);
            const tieEndEvent = isCrossBarTie
              ? tieStartEvent
              : tieStartEvent
                ? visibleEvents.find((event) => !event.isRest && !event.isSlash && rhythmUnitsEqual(event.startUnit, tieStartEvent.endUnit))
                : visibleEvents.find((event) => !event.isRest && !event.isSlash);
            const startNoteheadY = (
              useGeometryRenderer && tieStartEvent
                ? compactGlyphAnchors[tieStartEvent.index]?.noteheadBottom ?? tieAnchorY
                : tieAnchorY
            );
            const endNoteheadY = (
              useGeometryRenderer && tieEndEvent
                ? compactGlyphAnchors[tieEndEvent.index]?.noteheadBottom ?? startNoteheadY
                : startNoteheadY
            );
            // Engraving convention keeps both tie ends on one horizontal
            // level. Use the lower of the two measured contours so neither
            // endpoint can drift back into a differently shaped notehead.
            const alignedCompactTieY = Math.max(startNoteheadY, endNoteheadY) + compactTieEndpointGap;
            const startBaseY = (compact ? alignedCompactTieY : startNoteheadY) + crossBarVerticalShift;
            const endBaseY = compact ? alignedCompactTieY : startBaseY;
            const unclampedDipY = Math.max(startBaseY, endBaseY) + curveDepth;
            const dipY = compact
              ? unclampedDipY
              : Math.min(minHeight - 0.8, unclampedDipY);
            const startY = isIncomingCrossBar ? dipY : startBaseY;
            const endY = projectsToNextBar
              ? endBaseY
              : isOutgoingCrossBar
                ? dipY
                : endBaseY;
            // For a smooth join at the meeting point, that endpoint needs
            // horizontal tangent — achieved by placing the adjacent control
            // point at the same Y as the endpoint.
            const controlY1 = isIncomingCrossBar ? dipY : startBaseY + curveDepth;
            const controlY2 = projectsToNextBar
              ? endBaseY + curveDepth
              : isOutgoingCrossBar
                ? dipY
                : endBaseY + curveDepth;
            const path = compact
              ? getTaperedRhythmTiePath(
                { x: startX, y: startY }, { x: startX + controlOffset, y: controlY1 },
                { x: endX - controlOffset, y: controlY2 }, { x: endX, y: endY },
                tieStrokeWidth * scale, isIncomingCrossBar, isOutgoingCrossBar && !projectsToNextBar
              )
              : `M ${startX} ${startY} C ${startX + controlOffset} ${controlY1} ${endX - controlOffset} ${controlY2} ${endX} ${endY}`;

            return (
              <path
                data-rhythm-tie
                data-rhythm-tie-start-x={startX}
                data-rhythm-tie-start-y={startY}
                data-rhythm-tie-end-x={endX}
                data-rhythm-tie-end-y={endY}
                key={`tie-${tie.eventIndex}-${tieIndex}`}
                d={path}
                fill={compact ? stroke : 'none'}
                stroke={compact ? 'none' : stroke}
                strokeWidth={compact ? undefined : tieStrokeWidth}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>
      )}

      {!useGeometryRenderer && useEditorStyleRenderer && editorBeamGroups.length > 0 && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
          viewBox={`0 0 100 ${minHeight}`}
          preserveAspectRatio="none"
        >
          {editorBeamGroups.map((group, index) => (
            <g key={`editor-beam-${index}`}>
              <line
                data-rhythm-primary-beam
                x1={unitToPercentNumber(Math.max(0, group.primaryStartUnit - editorBeamVisualExtension + beamOffsetUnits))}
                y1={visualBeamTop}
                x2={unitToPercentNumber(Math.min(barUnits, group.primaryEndUnit + editorBeamVisualExtension + beamOffsetUnits))}
                y2={visualBeamTop}
                stroke={stroke}
                strokeWidth={editorBeamStroke.primary * beamStrokeScale}
                strokeLinecap="butt"
                vectorEffect="non-scaling-stroke"
              />
              {group.secondaryRuns.map((run, runIndex) => (
                <line
                  key={`editor-beam-secondary-${index}-${runIndex}`}
                  x1={unitToPercentNumber(Math.max(0, run.startUnit - editorBeamVisualExtension + beamOffsetUnits))}
                  y1={visualBeamTop + editorBeamGap}
                  x2={unitToPercentNumber(Math.min(barUnits, run.endUnit + editorBeamVisualExtension + beamOffsetUnits))}
                  y2={visualBeamTop + editorBeamGap}
                  stroke={stroke}
                  strokeWidth={editorBeamStroke.secondary * beamStrokeScale}
                  strokeLinecap="butt"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              {group.secondaryTicks.map((tick, tickIndex) => (
                <line
                  key={`editor-beam-secondary-tick-${index}-${tickIndex}`}
                  x1={unitToPercentNumber(Math.max(0, tick.startUnit - editorBeamVisualExtension + beamOffsetUnits))}
                  y1={visualBeamTop + editorBeamGap}
                  x2={unitToPercentNumber(Math.min(barUnits, tick.endUnit + editorBeamVisualExtension + beamOffsetUnits))}
                  y2={visualBeamTop + editorBeamGap}
                  stroke={stroke}
                  strokeWidth={editorBeamStroke.secondary * beamStrokeScale}
                  strokeLinecap="butt"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </g>
          ))}
        </svg>
      )}

      {!useGeometryRenderer && tripletGroups.length > 0 && (
        <>
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
            viewBox={`0 0 100 ${minHeight}`}
            preserveAspectRatio="none"
          >
            {tripletGroups.map((group) => {
              const centerX = unitToPercentNumber(group.centerUnit);
              const { bracketY, bracketDrop, numberGap } = getTripletLayout(group.base);
              const bracketStartX = unitToPercentNumber(group.bracketStartUnit);
              const bracketEndX = unitToPercentNumber(group.bracketEndUnit);

              return (
                <g key={`triplet-bracket-${group.key}`}>
                  {!(compact && group.base === 'e') && (
                    <path
                      data-rhythm-triplet-bracket
                      d={`M ${bracketStartX} ${bracketY + bracketDrop} L ${bracketStartX} ${bracketY} L ${centerX - numberGap} ${bracketY} M ${centerX + numberGap} ${bracketY} L ${bracketEndX} ${bracketY} L ${bracketEndX} ${bracketY + bracketDrop}`}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={group.base === 'e' ? (compact ? 0.58 : 0.8) : (compact ? 0.8 : 1)}
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}
                </g>
              );
            })}
          </svg>
          {tripletGroups.map((group) => {
            const { numberY } = getTripletLayout(group.base);

            return (
              <span
                data-rhythm-triplet-number
                data-rhythm-triplet-base={group.base}
                key={`triplet-number-${group.key}`}
                className="absolute z-[3] pointer-events-none select-none font-bold leading-none"
                style={{
                  left: unitToPercent(group.centerUnit),
                  top: `${numberY}px`,
                  color: stroke,
                  transform: 'translate(-50%, -50%)',
                  fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
                  fontSize: `${compact ? 6.2 : 9}px`
                }}
              >
                3
              </span>
            );
          })}
        </>
      )}

      {selectionMode === 'insert' && showInsertCursor && selectedCursorUnit !== null && (
        <>
          <span data-preview-edit-ui data-preview-notation-cursor-beat data-notation-beat-index={activeBeatIndex}
            className="notation-beat-frame pointer-events-none absolute z-[1]"
            style={{ left: `${beatStartUnit / barUnits * 100}%`, width: `${beatUnits / barUnits * 100}%`, top: -4 * scale, bottom: -4 * scale }} />
          <NotationSelectionPointer data-preview-edit-ui data-preview-notation-cursor-caret data-rhythm-cursor-unit={selectedCursorUnit}
            className="notation-note-pointer pointer-events-none absolute z-[4]"
            style={{ left: `${pointerPercent}%`, marginLeft: pointerInkOffset, top: minHeight + 6 * scale }} />
        </>
      )}
      {selectionMode === 'insert' && !showInsertCursor && selectedSlotVisual && (
        selectedSlotVisual.kind === 'event' ? (
          <div
            data-preview-edit-ui
            className="absolute top-0 bottom-0 z-[1] pointer-events-none"
            style={{ left: unitToPercent(selectedSlotVisual.centerUnit), width: 0 }}
          >
            <span
              className={`${selectedSlotVisual.event.base === 's' ? 'rounded-[12px]' : 'rounded-[8px]'} absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-indigo-400/18 ring-1 ring-indigo-400/45`}
              style={{
                width:
                  selectedSlotVisual.event.isSlash ? (compact ? '16px' : '20px')
                  : selectedSlotVisual.event.base === 'w' ? (compact ? '24px' : '30px')
                  : selectedSlotVisual.event.base === 'h' ? (compact ? '20px' : '26px')
                  : selectedSlotVisual.event.base === 'q' ? (compact ? '17px' : '22px')
                  : selectedSlotVisual.event.base === 'e' ? (compact ? '15px' : '19px')
                  : (compact ? '14px' : '17px'),
                height:
                  selectedSlotVisual.event.isSlash ? (compact ? '26px' : '32px')
                  : selectedSlotVisual.event.base === 's' ? (compact ? '28px' : '34px')
                  : selectedSlotVisual.event.isRest ? (compact ? '26px' : '32px')
                  : (compact ? '30px' : '36px')
              }}
            />
          </div>
        ) : (
          <div
            data-preview-edit-ui
            className="absolute top-0 bottom-0 z-[1] pointer-events-none"
            style={{
              left: unitToPercent(selectedSlotVisual.startUnit),
              width: unitToPercent(selectedSlotVisual.durationUnits)
            }}
          >
            {selectedSlotVisual.base === 's' ? (
              <span
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-400/18 ring-1 ring-indigo-400/45"
                style={{
                  width: '72%',
                  maxWidth: compact ? '14px' : '18px',
                  height: compact ? '26px' : '34px'
                }}
              />
            ) : selectedSlotVisual.base === 'e' ? (
              <span
                className="absolute top-[2px] bottom-[2px] left-[14%] right-[14%] rounded-[10px] bg-indigo-400/18 ring-1 ring-indigo-400/45"
              />
            ) : (
              <span
                className="absolute top-[2px] bottom-[2px] left-[8%] right-[8%] rounded-[10px] bg-indigo-400/18 ring-1 ring-indigo-400/45"
              />
            )}
          </div>
        )
      )}

      {onInsertSelect && selectionMode === 'insert' && (
        <>
          {cursorUnits.map((unit, insertIndex) => {
            const previousUnit = insertIndex === 0 ? 0 : cursorUnits[insertIndex - 1];
            const nextUnit = insertIndex === cursorUnits.length - 1 ? barUnits : cursorUnits[insertIndex + 1];
            // Leave a touch target between the last notehead and the barline.
            const atBarline = insertIndex > 0 && rhythmUnitsEqual(unit, barUnits);
            const region = scoreHitRegions?.get(unit);
            const regionStart = region?.start ?? (atBarline ? unit - (unit - previousUnit) / 4 : (previousUnit + unit) / 2);
            const regionEnd = region?.end ?? (insertIndex === cursorUnits.length - 1 ? barUnits : (unit + nextUnit) / 2);
            return (
              <button
                key={`insert-slot-${insertIndex}`}
                data-preview-edit-ui
                type="button"
                className="pointer-events-auto group absolute top-0 bottom-0 z-[2]"
                style={{
                  left: unitToPercent(regionStart),
                  zIndex: atBarline ? 4 : undefined,
                  width: unitToPercent(Math.max(0.001, regionEnd - regionStart))
                }}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.stopPropagation();
                  onInsertSelect(unit, e);
                }}
                aria-label={`Insert rhythm note at position ${insertIndex + 1}`}
              >
                <span className="absolute inset-0 opacity-0" />
              </button>
            );
          })}
        </>
      )}

      {hasEventTargets && parsed.events.filter((event) => !event.isHidden).map((event) => {
        const isSelected = selectionMode === 'insert'
          ? rhythmUnitsEqual(event.startUnit, selectedCursorUnit ?? -1)
          : selectedEventIndex === event.index;
        const isSixteenth = event.base === 's';
        const region = scoreHitRegions?.get(event.startUnit);
        return (
          <button
            key={`event-hit-${event.index}`}
            data-preview-edit-ui
            type="button"
            className={`absolute top-0 bottom-0 z-[3] rounded-[6px] transition-colors ${region ? 'pointer-events-none' : 'pointer-events-auto'}`}
            style={{
              left: unitToPercent(event.startUnit),
              width: unitToPercent(event.durationUnits),
              backgroundColor: isSelected && !isSixteenth ? 'rgba(99, 102, 241, 0.18)' : 'transparent',
              boxShadow: isSelected && !isSixteenth ? 'inset 0 0 0 1px rgba(99, 102, 241, 0.22)' : 'none'
            }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              if (selectionMode === 'insert') {
                onInsertSelect?.(event.startUnit, e);
              } else {
                onEventSelect(event.index, e);
              }
            }}
            aria-label={`Select rhythm note ${event.index + 1}`}
            aria-pressed={selectionMode === 'insert' ? rhythmUnitsEqual(event.startUnit, selectedCursorUnit ?? -1) : isSelected}
          >
            {region && <span data-rhythm-hit-region aria-hidden="true" className="pointer-events-auto absolute inset-y-0"
              style={{ left: `${(region.start - event.startUnit) / event.durationUnits * 100}%`,
                width: `${(region.end - region.start) / event.durationUnits * 100}%` }} />}
            {isSelected && isSixteenth && (
              <span
                className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-400/18 ring-1 ring-indigo-400/45"
                style={{
                  left: scoreOnsetCenter ? `${(scoreOnsetCenter(event.startUnit) - event.startUnit) / event.durationUnits * 100}%` : '50%',
                  width: '72%',
                  maxWidth: compact ? '14px' : '18px',
                  height: compact ? '26px' : '34px'
                }}
              />
            )}
          </button>
        );
      })}

      {compactGeometry ? (
        <CompactRhythmRenderer
          geometry={compactGeometry}
          color={stroke}
          scale={geometryScale}
          beamStrokeScale={beamStrokeScale}
          onGlyphAnchorsChange={handleCompactGlyphAnchorsChange}
        />
      ) : (
        <div
          className="relative z-[2] grid items-center pointer-events-none"
          style={{
            gridTemplateColumns: `repeat(${Math.max(1, barUnits)}, minmax(0, 1fr))`,
            minHeight: `${minHeight}px`
          }}
        >
        {useEditorStyleRenderer
          ? visibleEvents.map((event) => {
              const isEditorBeamed = editorBeamedEventIndices.has(event.index) && !event.isRest && !event.isSlash && (event.base === 'e' || event.base === 's');
              const isWholeDuration = event.durationUnits >= parsed.barUnits;
              const isHalfDuration = event.base === 'h';
              const centerUnit = getCompactDisplayCenterUnit(event, { beamed: isEditorBeamed });
              const glyphTranslateY = event.isSlash
                ? '-50%'
                : event.isRest
                ? '-62%'
                : isWholeDuration
                  ? '-53%'
                  : isHalfDuration
                    ? '-50%'
                    : (isEditorBeamed || event.base === 'e' || event.base === 's')
                      ? (renderMode === 'preview' ? '-48.5%' : '-54%')
                      : '-48.5%';
              const displayGlyph = isEditorBeamed
                  ? getRhythmEventGlyph({
                    base: 'q',
                    isRest: false,
                    dotted: false,
                    isHidden: false,
                    isSlash: false
                  })
                : getRhythmEventGlyph({
                    ...event,
                    dotted: false
                  });

              return (
                <React.Fragment key={`editor-glyph-${event.index}`}>
                    <span
                    data-rhythm-glyph
                    data-rhythm-base={event.base}
                    data-rhythm-slash={event.isSlash ? 'true' : undefined}
                    data-rhythm-rendered-beamed={isEditorBeamed ? 'true' : 'false'}
                    className={`absolute z-[2] select-none leading-none whitespace-pre ${event.isSlash ? 'inline-flex items-center justify-center' : 'font-rhythm'}`}
                    style={{
                      left: unitToPercent(centerUnit),
                      top: rhythmContentTop,
                      color: stroke,
                      transform: `translate(-50%, ${glyphTranslateY})`,
                      fontSize: `${editorEventFontSize(event)}px`
                    }}
                  >
                    {event.isSlash ? <BeatSlashGlyph /> : displayGlyph}
                  </span>
                  {event.dotted && !event.isSlash && (
                    <span
                      className="absolute z-[3] select-none leading-none"
                      style={{
                        left: unitToPercent(centerUnit),
                        top: rhythmContentTop,
                        color: stroke,
                        transform: `translate(${compact ? '3px' : '4px'}, ${
                          event.isRest
                            ? '-62%'
                            : isEditorBeamed
                              ? '-32%'
                              : '-10%'
                        })`,
                        fontSize: `${compact ? 5 : 7}px`
                      }}
                    >
                      •
                    </span>
                  )}
                </React.Fragment>
              );
            })
          : glyphs.map((glyph, idx) => {
          const span = Math.max(1, Math.round(glyph.spanUnits));
          const start = Math.max(1, Math.round(glyph.startUnit) + 1);
          const isWholeDuration = span >= parsed.barUnits;
          const isHalfDuration = span === 8;
          const anchorToStartBeat = isHalfDuration;
          const alignAbsolutely = isWholeDuration || isHalfDuration;
          const currentGlyphFontSize = hasSingleWholeEvent && isWholeDuration ? glyphFontSize * 1.18 : glyphFontSize;

          if (alignAbsolutely) {
            const anchorUnit = anchorToStartBeat
              ? glyph.startUnit + (beatUnits / 2)
              : glyph.startUnit + (glyph.spanUnits / 2);

            return (
              <span
                data-rhythm-glyph
                data-rhythm-slash={glyph.isSlash ? 'true' : undefined}
                key={`glyph-${idx}-${glyph.startUnit}-${glyph.text}`}
                className={`absolute z-[2] select-none leading-none whitespace-pre ${glyph.isSlash ? 'inline-flex items-center justify-center' : 'font-rhythm'}`}
                style={{
                  left: unitToPercent(anchorUnit),
                  top: rhythmContentTop,
                  color: stroke,
                  transform: 'translate(-50%, -50%)',
                  fontSize: `${currentGlyphFontSize}px`
                }}
              >
                {glyph.isSlash ? <BeatSlashGlyph /> : glyph.text}
              </span>
            );
          }

          return (
            <span
              data-rhythm-glyph
              data-rhythm-slash={glyph.isSlash ? 'true' : undefined}
              key={`glyph-${idx}-${glyph.startUnit}-${glyph.text}`}
              className={`justify-self-center self-center select-none leading-none whitespace-pre ${glyph.isSlash ? 'inline-flex items-center justify-center' : 'font-rhythm'}`}
              style={{
                gridColumn: `${start} / span ${span}`,
                color: stroke,
                fontSize: `${currentGlyphFontSize}px`
              }}
            >
              {glyph.isSlash ? <BeatSlashGlyph /> : glyph.text}
            </span>
          );
        })}
        </div>
      )}
      </div>

      {isEmpty && renderMode === 'editor' && (
        <div className="absolute inset-0 z-[1] flex items-center justify-center pointer-events-none">
          <span className="text-[10px] text-gray-300 italic">Click to start entering rhythm</span>
        </div>
      )}
    </div>
  );
};

const MemoizedRhythmNotation = React.memo(RhythmNotation);

export default function RhythmMeasure({ onEventSelect, onInsertSelect, ...props }: RhythmNotationProps) {
  const selectEvent = useStableNotationEvent(onEventSelect);
  const selectPosition = useStableNotationEvent(onInsertSelect);
  return <MemoizedRhythmNotation {...props} onEventSelect={selectEvent} onInsertSelect={selectPosition} />;
}
