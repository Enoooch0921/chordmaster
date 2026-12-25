import ChordBeatDragLane, { beatHandle } from './ChordBeatDragLane';
import { barWithReviewedTiming, movableHarmony, moveChordToBeat, transferChartChord, timingBarKey, type BeatMove, type ChartTimingControls } from '../lib/chordTimingReview';
import ChartSongMap, { type SongMapEditorOptions } from './ChartSongMap';
import { getSongMap, shouldShowSongMap } from '../lib/songMap';
import { projectNotationVoice } from '../lib/notationVoiceEditing';
import PickupPreview from './PickupPreview';
import { getSongDisplayCredits } from '../lib/songCredits';
import { getPickupDisplay, PICKUP_EDITOR_SECTION_ID } from '../utils/pickupUtils';
import { getSongTempoStates, hasTempoEvent } from '../utils/tempoEvents';
import { practiceKey, practiceTempo, type PracticeTuning } from '../lib/practiceTuning';
import { currentKeyMode, formatKeyName } from '../utils/keyMode';
import type { TonalMode } from '../types';
import { hasUnmeteredChords } from '../utils/unmeteredChords';
import { isClosedBar } from '../utils/closedBar';
import { getScoreRows } from '../utils/scoreRows';
import { chartLyricsForSong } from '../utils/chartLyrics';
import { ChartLyricLine, LYRIC_LINE_HEIGHT } from './ChartLyricLine';
import { hasDoubleBarline, lastOpenBarIndex } from '../utils/barlines';
import { getChordPassEvents } from '../utils/chordPassVariants';
import { getChordEvents, chordEventLabel } from '../utils/chordSubdivisions';
import NotationAlignedChordRow from './NotationAlignedChordRow';
import { chordBeatGroupLabels, chordBeatTrackWeights, chordBeatAnchors, chordAttackSpan, createScoreRhythmGrid } from '../utils/chordBeatLayout';
import { CHORD_TIMING_ARROW, QUARTER_BEAT_PUSH, TRAILING_CHORD_MODIFIERS, type ChordTimingArrowMarker } from '../utils/chordModifiers';
import { getChordBeatOffset, chordBeatPositionLabel } from '../utils/chordBeatOffsets';
import RhythmVoiceStack from './RhythmVoiceStack';
import { visibleRhythmVoices } from '../utils/rhythmVoices';
import { hasVisiblePrimaryRiff as hasVisiblePreviewRiff, primaryVoiceLabels } from '../utils/primaryVoiceLabels';
import JianpuVoiceStack, { type DisplayJianpuVoice } from './JianpuVoiceStack';
import { visibleJianpuVoices } from '../utils/jianpuVoices';
import { getSectionBadgeStyle } from '../utils/sectionBadgeStyle';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import SheetReviewNote from './SheetReviewNote';
import { reviewNoteParts, titleWithoutReviewMarker, type SheetReviewEdit } from '../lib/sheetReview';
import SongTitle from './SongTitle';
import { getChartEditedAt } from '../lib/chartRevision';
import { createPortal } from 'react-dom';
import { Song, Section, Bar, Key, AppLanguage, NavigationMarker, BarLabelLane } from '../types';
import { getTransposeOffset, transposeChordForDisplay, getSectionColor, getNashvilleNumber, isNashville, parseNashvilleToChord, getPlayKey, transposeKeyPreferFlats, normalizeKeySpelling, getParenthesizedChordInner } from '../utils/musicUtils';
import { getChordFontFamily } from '../constants/chordFonts';
import {
  findSongBar,
  createSongMeterIndex,
  getSongKeyStates,
  getSongDisplayKeyStates,
  type SongKeyStates,
  isBarCompletelyEmpty
} from '../lib/songEditing';
import { getNashvilleFontFamily } from '../constants/nashvilleFonts';
import { getUiCopy, localizeSectionTitle } from '../constants/i18n';
import { formatInitialCaps } from '../utils/textUtils';
import { Repeat, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import Jianpu from './Jianpu';
import RhythmNotation from './RhythmNotation';
import BeatSlashGlyph from './BeatSlashGlyph';
import BarRepeatGlyph from './BarRepeatGlyph';
import ChordTimingArrow from './ChordTimingArrow';
import { ChordFitScope, ChordFitGrid, FittedBeatChord } from './ChordFitGrid';
import { convertRelativeJianpuToAbsoluteNotation, findJianpuNoteRanges, getCanonicalJianpuBeatTokens, getJianpuOpenPhraseCount, hasOpenJianpuTie, serializeJianpuBeatTokens } from '../utils/jianpuUtils';
import { hasMeaningfulChordContent, hasVisibleChordTokens } from '../utils/barUtils';
import { matchingNotationVoice } from '../utils/matchingNotationVoice';
import { getChordDisplaySlotEntries, getChordDisplaySlotOwnership, getChordRestBase } from '../utils/chordSlots';
import { getEffectiveTimeSignature, getRestGlyph, getShuffleSymbolGlyphs, parseRhythmNotation, parseTimeSignature, rhythmEndsWithTieToNext, rhythmStartsWithTieTarget } from '../utils/rhythmUtils';
import { DEFAULT_RHYTHM_MARK_COLOR, DEFAULT_SPECIAL_CHORD_COLOR, DEFAULT_UNISON_MARK_COLOR, getAnnotationColorOption } from '../constants/annotationColors';
import type { PreviewNotationCursor, PreviewNotationMode } from '../lib/previewEditSession';
import { getJianpuCursorForNote } from '../lib/jianpuEditing';

interface FormattedChordProps {
  chordString: string;
  compactModifier?: boolean;
  nashvilleFontFamily?: string;
  chordFontFamily?: string;
  compactSlashBass?: boolean;
  abbreviateMajorQuality?: boolean;
  color?: string;
  specialLabel?: string;
  avoidEndingCollision?: boolean;
  // For the multi-measure rest symbol: how many bar columns it spans. >1 widens
  // the thick-bar glyph so it stretches across the absorbed empty bars.
  restSpan?: number;
}

const splitChordQualityDisplay = (quality: string) => {
  const trimmedQuality = quality.trim();
  if (!trimmedQuality) {
    return { qualityText: '', extensionTokens: [] as string[] };
  }

  const extensionMatch = trimmedQuality.match(/\(?((?:[#b]\d+[\s,]*)+)\)?$/i);
  if (!extensionMatch || extensionMatch.index === undefined || extensionMatch.index === 0) {
    return { qualityText: trimmedQuality, extensionTokens: [] as string[] };
  }

  const tokens = extensionMatch[1].match(/[#b]\d+/gi) || [];
  if (tokens.length === 0) {
    return { qualityText: trimmedQuality, extensionTokens: [] as string[] };
  }

  return {
    qualityText: trimmedQuality.slice(0, extensionMatch.index),
    extensionTokens: tokens
  };
};

const formatSectionTitleDisplay = (title: string, language: AppLanguage) => (
  formatInitialCaps(localizeSectionTitle(title, language)).trim()
);

const getMajorQualitySuffix = (qualityText: string) => {
  const match = qualityText.match(/^maj(.*)$/i);
  return match ? match[1] : null;
};

const MajorQualityGlyph: React.FC<{ qualityText: string; numeric?: boolean; abbreviate?: boolean }> = ({ qualityText, numeric = false, abbreviate = false }) => {
  const suffix = getMajorQualitySuffix(qualityText);
  const renderQuality = (text: string) => text.split(/([#b]?\d+(?:\/\d+)?)/).filter(Boolean).map((token, index) => (
    /\d/.test(token)
      ? <span key={index} data-chord-quality-number className="relative inline-block -translate-y-[0.7em]">{token}</span>
      : <span key={index} data-chord-quality-text>{token}</span>
  ));
  if (suffix === null || !abbreviate) {
    return <>{renderQuality(qualityText)}</>;
  }

  return (
    <span className="inline-flex items-baseline tracking-[-0.04em]">
      <span className={numeric ? 'text-[1.12em] leading-none' : 'text-[1.16em] leading-none'}>△</span>
      {suffix && <span className="-ml-[0.12em] leading-none">{renderQuality(suffix)}</span>}
    </span>
  );
};

const getBarDisplayLabel = (bar?: Bar) => (
  bar?.label?.trim() || bar?.riffLabel?.trim() || (visibleRhythmVoices(bar?.rhythmVoices).length ? '' : bar?.rhythmLabel?.trim()) || ''
);

const usesCompactNotationAnchor = (bar?: Bar) => Boolean(bar && !bar.chordTimingUnspecified && !hasUnmeteredChords(bar));
// Beat labels already fit inside the 32px chord group. They do not add a lane.
const compactNotationTop = (bar?: Bar) => 40 + (bar?.chordPassVariants?.length ?? 0) * 36;

const isWholeRestChord = (chord?: string) => getChordRestBase(chord) === 'w';

// Matches the multi-measure rest token, with an optional count: "||" or "|3|".
// The rest symbol can span following empty bars in the same row (see restPlan).
const MULTI_MEASURE_REST_PATTERN = /^\|(\d{0,3})\|$/;

const getMultiMeasureRestCount = (chordString?: string) => {
  const trimmed = chordString?.trim();
  if (!trimmed) return 0;
  const match = trimmed.match(MULTI_MEASURE_REST_PATTERN);
  if (!match) return 0;
  const count = parseInt(match[1], 10);
  return Number.isFinite(count) && count > 0 ? count : 0;
};

// True for the symbol whether or not it carries a count ("||" or "|3|").
const isMultiMeasureRestChord = (chordString?: string) => {
  const trimmed = chordString?.trim();
  return !!trimmed && MULTI_MEASURE_REST_PATTERN.test(trimmed);
};

const formatEndingDisplay = (ending: string | undefined) => {
  const trimmed = ending?.trim();
  if (!trimmed) return '';
  if (/[.a-z]/i.test(trimmed)) return trimmed;

  const numericParts = trimmed.split(',').map((part) => part.trim()).filter(Boolean);
  if (numericParts.length > 1 && numericParts.every((part) => /^\d+$/.test(part))) {
    return numericParts.map((part) => `${part}.`).join(', ');
  }

  return /^\d+$/.test(trimmed) ? `${trimmed}.` : trimmed;
};

const formatBarAnnotation = formatInitialCaps;

const PREVIEW_CHORD_SLOT_ACTIVE_CLASS = 'preview-section-active-chord';
const PREVIEW_CENTERED_CHORD_ACTIVE_CLASS = 'preview-section-active-chord pointer-events-none absolute inset-0 rounded';

const getChordMarkTextColor = (bar: Bar | undefined, chordIndex: number) => {
  const mark = bar?.chordMarks?.[chordIndex];
  const colorId = mark?.color ?? (mark?.special ? DEFAULT_SPECIAL_CHORD_COLOR : undefined);
  return colorId ? getAnnotationColorOption(colorId).text : undefined;
};

const getChordSpecialLabel = (bar: Bar | undefined, chordIndex: number, language: AppLanguage) => (
  bar?.chordMarks?.[chordIndex]?.special ? (language === 'zh' ? '特' : 'S') : undefined
);

const getRhythmMarkTextColor = (bar: Bar | undefined) => (
  bar?.rhythmMark ? getAnnotationColorOption(bar.rhythmMark.color ?? DEFAULT_RHYTHM_MARK_COLOR).text : undefined
);

const getUnisonMarkStyle = (bar: Bar | undefined): React.CSSProperties | undefined => {
  if (!bar?.unisonMark?.enabled) return undefined;
  const tone = getAnnotationColorOption(bar.unisonMark.color ?? DEFAULT_UNISON_MARK_COLOR);
  return {
    backgroundColor: tone.soft,
    borderColor: tone.border,
    color: tone.text
  };
};

const SlashChordQuality: React.FC<{ quality: string; numeric: boolean; abbreviate: boolean }> = ({ quality, numeric, abbreviate }) => (
  quality ? <span data-chord-bass-quality className={`relative ml-[0.03em] inline-flex items-end -translate-y-[0.17em] leading-none ${numeric ? 'text-[11px]' : 'text-[12px]'}`}>
    <MajorQualityGlyph qualityText={quality} numeric={numeric} abbreviate={abbreviate} />
  </span> : null
);

const FormattedChord = React.memo(function FormattedChord({
  chordString,
  compactModifier = false,
  nashvilleFontFamily,
  chordFontFamily,
  compactSlashBass = false,
  abbreviateMajorQuality = false,
  color,
  specialLabel,
  avoidEndingCollision = false,
  restSpan = 1
}: FormattedChordProps) {
  const markStyle = color
    ? ({ '--chord-mark-color': color } as React.CSSProperties)
    : undefined;
  const withChordMark = (content: React.ReactElement) => {
    if (!color && !specialLabel) {
      return content;
    }

    return (
      <div className={`relative inline-flex min-w-0 ${color ? 'chord-colorized' : ''}`} style={markStyle}>
        {content}
        {specialLabel && (
          <span data-chord-fit-decoration className="pointer-events-none absolute -right-2.5 -top-3 z-30 inline-flex h-3.5 min-w-3.5 items-center justify-center rounded-full border border-amber-300 bg-amber-100 px-[3px] text-[8px] font-black leading-none text-amber-800 shadow-[0_1px_2px_rgba(146,64,14,0.16)]">
            {specialLabel}
          </span>
        )}
      </div>
    );
  };

  const multiMeasureRestCount = getMultiMeasureRestCount(chordString);
  if (isMultiMeasureRestChord(chordString)) {
    return withChordMark(
      <div className="flex h-full w-full items-center justify-center">
        <div className={`flex flex-col items-center leading-none text-gray-900 ${restSpan > 1 ? 'w-4/5' : 'w-1/3 min-w-[42px]'}`}>
          {/* Always reserve the count row so the bar glyph lands at the same
              (vertically centered) spot whether or not a count is shown. */}
          <span className={`text-[16px] font-semibold tabular-nums ${multiMeasureRestCount > 0 ? '' : 'invisible'}`}>
            {multiMeasureRestCount > 0 ? multiMeasureRestCount : 0}
          </span>
          <svg
            viewBox="0 0 100 20"
            preserveAspectRatio="none"
            className="mt-[2px] h-[18px] w-full"
            aria-hidden="true"
          >
            <line x1="3" y1="1" x2="3" y2="19" stroke="currentColor" strokeWidth={restSpan > 1 ? 2 : 1.5} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            <line x1="97" y1="1" x2="97" y2="19" stroke="currentColor" strokeWidth={restSpan > 1 ? 2 : 1.5} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            <rect x="3" y="7" width="94" height="6" fill="currentColor" />
          </svg>
        </div>
      </div>
    );
  }

  if (chordString === '%') {
    return withChordMark(
      <div className="flex items-center justify-center w-full h-full">
        <BarRepeatGlyph className="w-7 h-7 text-gray-400" />
      </div>
    );
  }

  if (chordString === '/') {
    // Beat slash: keep its own glyph box so it aligns with chord content instead of sticking to the top edge.
    return withChordMark(
      <div data-chord-beat-slash className="relative flex h-[24px] w-[15px] items-center justify-center -translate-y-[2px]">
        <BeatSlashGlyph className="h-4 w-3 text-gray-400" strokeWidth={1.75} />
      </div>
    );
  }

  const modifiers = chordString.match(TRAILING_CHORD_MODIFIERS)?.[0] ?? '';
  const cleanChord = chordString.slice(0, chordString.length - modifiers.length);
  const marker = modifiers.match(CHORD_TIMING_ARROW)?.[0] as ChordTimingArrowMarker | undefined;
  const quarterPush = marker === QUARTER_BEAT_PUSH;
  const accent = modifiers.includes('^');
  const fermata = modifiers.includes('~');

  const markerWrapperClass = avoidEndingCollision
    ? compactModifier
      ? 'absolute -top-[12px] left-[60%] -translate-x-1/2 w-7 h-5 z-20 pointer-events-none'
      : 'absolute -top-[21px] left-[60%] -translate-x-1/2 w-8 h-6 pointer-events-none'
    : compactModifier
      ? 'absolute -top-[15px] left-1/2 -translate-x-1/2 w-7 h-5 z-20 pointer-events-none'
      : 'absolute -top-6 left-1/2 -translate-x-1/2 w-8 h-6 pointer-events-none';
  const accentWrapperClass = compactModifier
    ? `absolute ${marker ? '-top-[20px]' : '-top-[15px]'} left-1/2 -translate-x-1/2 w-4 h-4 z-20 pointer-events-none`
    : `absolute ${marker ? '-top-9' : '-top-5'} left-1/2 -translate-x-1/2 w-4 h-4 pointer-events-none`;
  const fermataWrapperClass = compactModifier
    ? `absolute ${marker ? '-top-[24px]' : accent ? '-top-[28px]' : '-top-[18px]'} left-1/2 -translate-x-1/2 z-20 pointer-events-none`
    : `absolute ${marker ? '-top-8' : accent ? '-top-10' : '-top-6'} left-1/2 -translate-x-1/2 pointer-events-none`;

  const renderModifiers = () => (
    <>
      {fermata && (
        <div data-chord-fit-decoration className={fermataWrapperClass}>
          <span
            className="font-rhythm text-[22px] leading-none text-gray-900 select-none whitespace-pre"
            style={{ fontVariantLigatures: 'normal', fontFeatureSettings: '"liga" 1, "calt" 1' }}
            aria-hidden="true"
          >
            ß
          </span>
        </div>
      )}
      {accent && (
        <div data-chord-fit-decoration className={accentWrapperClass}>
          <svg viewBox="0 0 24 24" className="w-full h-full text-gray-900" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 8l12 4-12 4" />
          </svg>
        </div>
      )}
      {marker && (
        <div
          className={markerWrapperClass}
          data-chord-marker={quarterPush ? 'quarter-push' : marker === '<' ? 'push' : 'pull'}
          data-ending-collision-offset={avoidEndingCollision ? true : undefined}
          role={quarterPush ? 'img' : undefined}
          aria-label={quarterPush ? '← ¼' : undefined}
        >
          <ChordTimingArrow marker={marker} className="w-full h-full text-gray-900 overflow-visible" strokeWidth={compactModifier ? 1.75 : 1.5} />
        </div>
      )}
    </>
  );

  const restBase = getChordRestBase(cleanChord);
  const renderNumericDegree = ({
    degree,
    accidentalGlyph = '',
    compact = false,
    degreeClassName,
    degreeStyle
  }: {
    degree: string;
    accidentalGlyph?: string;
    compact?: boolean;
    degreeClassName: string;
    degreeStyle?: React.CSSProperties;
  }) => (
    <span
      className="relative inline-flex items-end leading-none"
      style={accidentalGlyph ? { paddingLeft: compact ? '0.28em' : '0.35em' } : undefined}
    >
      {accidentalGlyph && (
        <span
          className={`absolute left-0 top-0 leading-none ${
            compact
              ? 'text-[7px] -translate-x-[0.02em] -translate-y-[0.16em]'
              : 'text-xs -translate-x-[0.01em] -translate-y-[0.28em]'
          }`}
          style={degreeStyle}
        >
          {accidentalGlyph}
        </span>
      )}
      <span data-chord-degree className={degreeClassName} style={degreeStyle}>
        {degree}
      </span>
    </span>
  );

  if (restBase) {
    const restGlyph = getRestGlyph(restBase);
    return withChordMark(
      <div className="relative inline-flex items-center justify-center w-full h-full">
        <span
          className="font-rhythm text-[22px] text-gray-900 leading-none select-none whitespace-pre"
          style={{
            transform: restBase === 'w' ? 'translateY(-2px)' : restBase === 'h' ? 'translateY(0.5px)' : restBase === 'q' ? 'translateY(-1px)' : 'translateY(1px)'
          }}
        >
          {restGlyph}
        </span>
        {renderModifiers()}
      </div>
    );
  }

  const slashOnlyMatch = cleanChord.match(/^\/([b#]?)([A-G1-7])([#b]?)((?:[^/\d][^/]*)?)$/);
  if (slashOnlyMatch) {
    const [, bassPrefixAccidental, bassRoot, bassSuffixAccidental, bassQuality] = slashOnlyMatch;
    const bassAccidental = bassPrefixAccidental || bassSuffixAccidental;
    const isNumericBass = /^[1-7]$/.test(bassRoot);
    const slashOnlyTextStyle = /^[1-7]$/.test(bassRoot) && nashvilleFontFamily
      ? { fontFamily: nashvilleFontFamily, fontVariantNumeric: 'lining-nums tabular-nums', fontFeatureSettings: '"lnum" 1, "tnum" 1' }
      : chordFontFamily
        ? { fontFamily: chordFontFamily }
        : undefined;

    return (
      withChordMark(<div className="relative inline-block">
        <span className="inline-flex items-end gap-[0.02em] text-gray-900 font-bold font-serif whitespace-nowrap" style={slashOnlyTextStyle}>
          <span className="text-lg font-bold text-gray-900 leading-none">/</span>
          {isNumericBass
            ? renderNumericDegree({
                degree: bassRoot,
                accidentalGlyph: bassAccidental,
                compact: compactSlashBass,
                degreeClassName: compactSlashBass ? 'text-[14px] leading-none' : 'text-lg leading-none'
              })
            : (
                <span className={`relative inline-flex items-end leading-none ml-[0.04em] ${bassAccidental ? 'pr-[0.12em]' : ''}`}>
                  <span className={compactSlashBass ? 'text-[14px] leading-none' : 'text-lg leading-none'}>{bassRoot}</span>
                  {bassAccidental && (
                    <span className={`absolute left-full top-0 ${compactSlashBass ? 'text-[9px] -translate-x-[0.18em] -translate-y-[0.26em]' : 'text-xs -translate-x-[0.22em] -translate-y-[0.38em]'}`}>
                      {bassAccidental}
                    </span>
                  )}
                </span>
              )}
          <SlashChordQuality quality={bassQuality} numeric={isNumericBass} abbreviate={abbreviateMajorQuality} />
        </span>
        {renderModifiers()}
      </div>)
    );
  }

  const parenthesized = getParenthesizedChordInner(cleanChord);
  if (parenthesized) {
    return withChordMark(
      <span className="relative inline-flex items-baseline whitespace-nowrap text-lg font-bold font-serif" data-parenthesized-chord>
        (<FormattedChord chordString={parenthesized} compactModifier={compactModifier} nashvilleFontFamily={nashvilleFontFamily} chordFontFamily={chordFontFamily} compactSlashBass={compactSlashBass} abbreviateMajorQuality={abbreviateMajorQuality} avoidEndingCollision={avoidEndingCollision} />)
        {renderModifiers()}
      </span>
    );
  }

  // The slash side can carry a quality (G/Am, 5/6m). Keep its root out
  // of the upper chord's extension figures. A slash extension such as 6/9
  // or 6/13 must not become a bass root plus more extension digits.
  const match = cleanChord.match(/^([b#]?)([A-G1-7])([#b]?)(.*?)(?:\/([b#]?)([A-G1-7])([#b]?)((?:[^/\d][^/]*)?))?$/);

  if (!match) {
    return withChordMark(
      <div className="relative inline-block">
        <span className="text-lg font-bold font-serif tracking-tight text-gray-900" style={chordFontFamily ? { fontFamily: chordFontFamily } : undefined}>{cleanChord}</span>
        {renderModifiers()}
      </div>
    );
  }

  const [, prefixAccidental, root, suffixAccidental, quality, bassPrefixAccidental, bassRoot = '', bassSuffixAccidental, bassQuality = ''] = match;
  const accidental = prefixAccidental || suffixAccidental;
  const bass = bassRoot ? `${bassPrefixAccidental || ''}${bassRoot}${bassSuffixAccidental || ''}` : '';
  const bassAccidental = bassPrefixAccidental || bassSuffixAccidental || '';
  const { qualityText, extensionTokens } = splitChordQualityDisplay(quality);
  const hasExtensionTokens = extensionTokens.length > 0;
  const symbolicQualityMatch = qualityText.match(/^([°ø])(\d*)$/);
  const symbolicQuality = symbolicQualityMatch
    ? { symbol: symbolicQualityMatch[1], extension: symbolicQualityMatch[2] }
    : null;
  const isNumericRoot = /^[1-7]$/.test(root);
  const numericFigureStyle = isNumericRoot
    ? ({ fontVariantNumeric: 'lining-nums tabular-nums', fontFeatureSettings: '"lnum" 1, "tnum" 1' } as const)
    : undefined;
  const numericRootStyle = isNumericRoot
    ? ({ ...numericFigureStyle } as const)
    : undefined;
  const numericChordOffsetClass = '';
  const numericRootSizeClass = 'text-lg';
  // The quality suffix (m7, 7, dim, sus…) is anchored by box-bottom (bottom-0 +
  // items-end), but a 10–11px suffix has a shorter descender than the 18px root,
  // so its baseline ends up ~0.17em low. Nudge non-symbolic suffixes up so their
  // baseline sits flush with the root's. (Symbolic °/ø keep their own offset.)
  const numericQualityOffsetClass = symbolicQuality ? '' : '-translate-y-[0.17em]';
  const numericQualityTextClass = qualityText === 'm'
    ? 'text-[11px] leading-none'
    : symbolicQuality
      ? 'leading-none'
    : /^dim/i.test(qualityText)
      ? 'text-[10px] leading-none'
      : 'text-[10px] leading-none';
  const numericQualityStyle = numericFigureStyle;
  const symbolicQualityOffsetClass = hasExtensionTokens
    ? 'translate-y-[0.22em]'
    : 'translate-y-[0.08em]';
  // Quality words stay at the lower-right; their numeric extensions rise above
  // that baseline, including dominant sevenths with no quality word.
  const plainQualityClass = qualityText === 'm'
    ? 'text-[12px]'
    : /^sus/i.test(qualityText)
      ? 'text-[11px]'
      : 'text-[10px]';
  if (isNumericRoot) {
    const numericTextStyle = {
      ...(nashvilleFontFamily ? { fontFamily: nashvilleFontFamily } : {})
    };

    return withChordMark(
      <div className={`relative inline-block ${numericChordOffsetClass}`}>
        <span
          className="relative inline-flex items-baseline text-gray-900 font-bold font-serif whitespace-nowrap"
          style={numericTextStyle}
        >
          <span className="relative inline-flex items-baseline leading-none text-lg">
            {renderNumericDegree({
              degree: root,
              accidentalGlyph: accidental,
              degreeClassName: `${numericRootSizeClass} leading-none origin-bottom`,
              degreeStyle: numericRootStyle
            })}
            {qualityText && (
              <span data-chord-quality className="relative ml-[0.03em] inline-flex items-end whitespace-nowrap">
                <span className={`relative inline-flex items-end ${numericQualityOffsetClass} ${numericQualityTextClass}`.trim()} style={numericQualityStyle}>
                  {symbolicQuality ? (
                    <span className={`inline-flex ${symbolicQualityOffsetClass} items-baseline leading-none`}>
                      <span className="text-[16px] leading-none">{symbolicQuality.symbol}</span>
                      {symbolicQuality.extension && (
                        <span className="text-[8px] leading-none -ml-[0.04em] -translate-y-[0.5em]">
                          {symbolicQuality.extension}
                        </span>
                      )}
                    </span>
                  ) : (
                    <MajorQualityGlyph qualityText={qualityText} numeric abbreviate={abbreviateMajorQuality} />
                  )}
                  {hasExtensionTokens && (
                      <span
                        data-chord-quality-alterations
                        className="ml-[0.08em] inline-flex -translate-y-[0.7em] items-baseline text-[7px] leading-none tracking-[-0.02em] whitespace-nowrap"
                      >
                      <span>(</span>
                      {extensionTokens.map((token, index) => {
                        const accidentalGlyph = token[0];
                        const degreeText = token.slice(1);
                        return (
                          <span key={`${token}-${index}`} className="inline-flex items-baseline gap-[0.04em]">
                            <span className={`relative ${accidentalGlyph === '#' ? '-top-[0.14em]' : '-top-[0.02em]'}`}>
                              {accidentalGlyph}
                            </span>
                            <span style={numericFigureStyle}>{degreeText}</span>
                            {index < extensionTokens.length - 1 && <span className="ml-[0.14em]" />}
                          </span>
                        );
                      })}
                      <span>)</span>
                    </span>
                  )}
                </span>
              </span>
            )}
            {bass && (
              <span
                data-chord-bass
                className="relative ml-[0.02em] translate-y-[0.28em] inline-flex items-end gap-[0.03em] whitespace-nowrap"
              >
                <span className="text-lg font-bold text-gray-900 leading-none">/</span>
                {renderNumericDegree({
                  degree: bassRoot,
                  accidentalGlyph: bassAccidental,
                  compact: compactSlashBass,
	                  degreeClassName: compactSlashBass ? 'text-[16px] leading-none' : 'text-lg leading-none',
                  degreeStyle: numericFigureStyle
                })}
                <SlashChordQuality quality={bassQuality} numeric abbreviate={abbreviateMajorQuality} />
              </span>
            )}
            {!qualityText && !bass && hasExtensionTokens && (
              <span className="absolute left-full top-[-0.28em] ml-[0.08em] text-[8px] leading-none tracking-[-0.02em] whitespace-nowrap">
                ({extensionTokens.join(' ')})
              </span>
            )}
          </span>
        </span>
        {renderModifiers()}
      </div>
    );
  }

  return withChordMark(
    <div className="relative inline-block">
      <span className="inline-flex items-baseline text-gray-900 font-bold font-serif whitespace-nowrap" style={chordFontFamily ? { fontFamily: chordFontFamily } : undefined}>
        <span data-chord-root className="text-lg leading-none">{root}</span>
        {accidental && <span className="text-xs -translate-y-1.5 ml-[0.5px]">{accidental}</span>}
        {qualityText && (
          <span data-chord-quality className="relative inline-flex items-baseline leading-none ml-[0.5px]">
            {symbolicQuality ? (
              <span className={`inline-flex ${symbolicQualityOffsetClass} items-baseline leading-none`}>
                <span className="text-[18px] leading-none">{symbolicQuality.symbol}</span>
                {symbolicQuality.extension && (
                  <span className="text-[10px] leading-none -ml-[0.04em] -translate-y-[0.55em]">
                    {symbolicQuality.extension}
                  </span>
                )}
              </span>
            ) : (
              <span className={`${plainQualityClass} leading-none`}>
                <MajorQualityGlyph qualityText={qualityText} abbreviate={abbreviateMajorQuality} />
              </span>
            )}
            {hasExtensionTokens && (
                <span
                  data-chord-quality-alterations
                  className="ml-[0.08em] inline-flex -translate-y-[0.7em] items-baseline text-[8px] leading-none tracking-[-0.02em] whitespace-nowrap"
                >
                <span>(</span>
                {extensionTokens.map((token, index) => {
                  const accidentalGlyph = token[0];
                  const degreeText = token.slice(1);
                  return (
                    <span key={`${token}-${index}`} className="inline-flex items-baseline gap-[0.04em]">
                      <span className={`relative ${accidentalGlyph === '#' ? '-top-[0.14em]' : '-top-[0.02em]'}`}>
                        {accidentalGlyph}
                      </span>
                      <span>{degreeText}</span>
                      {index < extensionTokens.length - 1 && <span className="ml-[0.14em]" />}
                    </span>
                  );
                })}
                <span>)</span>
              </span>
            )}
          </span>
        )}
        {!qualityText && hasExtensionTokens && (
          <span className="text-[8px] -translate-y-[1.15em] ml-[0.15px] tracking-[-0.02em]">
            ({extensionTokens.join(' ')})
          </span>
        )}
        {bass && (
          <span data-chord-bass className="inline-flex items-end ml-[0.01em]">
            <span className="text-lg font-bold text-gray-900 leading-none">/</span>
            <span className={`relative inline-flex items-end leading-none ml-[0.04em] ${bassAccidental ? 'pr-[0.12em]' : ''}`}>
	              <span className={compactSlashBass ? 'text-[16px] leading-none' : 'text-lg leading-none'}>{bassRoot}</span>
	              {bassAccidental && (
	                <span className={`absolute left-full top-0 ${compactSlashBass ? 'text-[10px] -translate-x-[0.18em] -translate-y-[0.3em]' : 'text-xs -translate-x-[0.22em] -translate-y-[0.38em]'}`}>
	                  {bassAccidental}
	                </span>
	              )}
            </span>
            <SlashChordQuality quality={bassQuality} numeric={false} abbreviate={abbreviateMajorQuality} />
          </span>
        )}
      </span>
      {renderModifiers()}
    </div>
  );
});

function getChartKeyNames(sections: Section[], states: SongKeyStates, baseKey: Key, baseMode: TonalMode, capo = 0) {
  const names: string[] = [];
  let mode = baseMode;
  const append = (key: Key) => {
    const name = formatKeyName(capo ? getPlayKey(key, capo) : key, mode);
    if (names.at(-1) !== name) names.push(name);
  };
  const hasBars = sections.some(section => section.bars.length > 0);
  sections.forEach((section, sectionIndex) => {
    // Explicit destinations are bare keys as entered in the modulation picker.
    if (section.keyChangeTo) mode = 'major';
    if (!hasBars) append(states.sectionActiveKeys[sectionIndex]);
    section.bars.forEach((bar, barIndex) => {
      if (bar.keyChangeTo) mode = 'major';
      append(states.barActiveKeys[sectionIndex][barIndex]);
    });
  });
  if (!names.length) append(baseKey);
  return names;
}

const FormattedKeySequence: React.FC<{
  keys: string[];
  nashvilleFontFamily?: string;
  chordFontFamily?: string;
}> = ({ keys, nashvilleFontFamily, chordFontFamily }) => (
  <span className="inline-flex items-baseline whitespace-nowrap">
    {keys.map((key, index) => (
      <React.Fragment key={`${key}-${index}`}>
        {index > 0 && <span className="mx-1 text-gray-900 font-bold">-</span>}
        <FormattedChord
          chordString={key}
          nashvilleFontFamily={nashvilleFontFamily}
          chordFontFamily={chordFontFamily}
        />
      </React.Fragment>
    ))}
  </span>
);

export type ChordSheetElementField = 'chords' | 'riff' | 'label' | 'annotation' | 'rhythm' | 'lower' | 'sectionName' | 'marker';
export type ChordSheetMetaField = 'title' | 'credits' | 'key' | 'performanceKey' | 'tempo' | 'timeSignature' | 'capo' | 'groove' | 'metadata';

export interface PreviewAnchorRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface ChordSheetElementClickMeta {
  anchorKey: string;
  anchorRect: PreviewAnchorRect;
}

export interface ChordSheetElementTarget extends ChordSheetElementClickMeta {
  previewIdentity: string | null;
  sectionId: string | null;
  barId: string | null;
  field: ChordSheetElementField;
  slotIndex: number | null;
  rawChordIndex: number | null;
  notationMode: PreviewNotationMode | null;
  cursor: PreviewNotationCursor | null;
  sectionTitleIntent?: 'actions' | 'rename';
  sectionOccurrence?: number;
}

export interface ChordSheetPreviewBarTarget extends ChordSheetElementClickMeta {
  previewIdentity: string | null;
  sectionId: string;
  barId: string;
}

export interface ChordSheetPreviewBarContextMenuTarget extends ChordSheetPreviewBarTarget {
  clientX: number;
  clientY: number;
  appendToSection?: boolean;
}

export const getChordSheetMetaAnchorKey = (
  previewIdentity: string | null | undefined,
  field: ChordSheetMetaField
) => `${previewIdentity || 'preview'}|meta|${field}`;

const getPreviewAnchorRect = (element: HTMLElement): PreviewAnchorRect => {
  const rect = element.getBoundingClientRect();
  return {
    left: rect.left,
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
    width: rect.width,
    height: rect.height
  };
};

const VALUE_ANCHORED_META_FIELDS = new Set<ChordSheetMetaField>(['key', 'performanceKey', 'tempo', 'timeSignature']);

interface ChordSheetProps {
  setlistSongNumber?: number;
  songMapEditor?: SongMapEditorOptions;
  onSongSettings?: (meta: ChordSheetElementClickMeta) => void;
  song: Song;
  lastEditedAt?: number | null;
  language: AppLanguage;
  currentKey: Key;
  practiceTuning?: PracticeTuning | null;
  transposeFromOriginal?: boolean;
  showWrittenKeyInMetadata?: boolean;
  onElementClick?: (sIdx: number, bIdx: number, field: ChordSheetElementField, target: ChordSheetElementTarget) => void;
  onMetaClick?: (field: ChordSheetMetaField, meta: ChordSheetElementClickMeta) => void;
  onAddBarClick?: (sIdx: number) => void;
  onAddSectionAfterClick?: (sIdx: number) => void;
  onBarLabelLaneChange?: (sIdx: number, bIdx: number, lane: BarLabelLane) => void;
  highlightedSectionIds?: string[];
  activeSectionId?: string | null;
  activeBar?: { sIdx: number; bIdx: number } | null;
  /** A preview edit session is open, so edit-only placeholders may show on touch screens. */
  previewEditing?: boolean;
  activePreviewNotationTarget?: {
    sectionId: string;
    sectionOccurrence?: number;
    barId: string;
    notationMode: PreviewNotationMode;
    cursor: PreviewNotationCursor;
  } | null;
  /** @deprecated Use activePreviewNotationTarget. */
  activeChordSlot?: { sectionId: string; barId: string; slotIndex: number } | null;
  selectedPreviewBars?: Array<{ sectionId: string; barId: string }>;
  onPreviewBarMetaClick?: (target: ChordSheetPreviewBarTarget, modifiers: { range: boolean; additive: boolean }) => void;
  onPreviewBarContextMenu?: (target: ChordSheetPreviewBarContextMenuTarget) => void;
  previewIdentity?: string | null;
  readerAudition?: boolean;
  showPageBadges?: boolean;
  /** Read-only measure excerpt; keeps the full song's key, meter and tie context. */
  excerpt?: { sectionIndex: number; barIndex: number };
  timingControls?: ChartTimingControls;
  onReviewEdit?: (identity: string, edit: SheetReviewEdit) => void;
  onSectionReorder?: (sourceSectionId: string, targetSectionId: string, placement: 'before' | 'after') => void;
}

interface PreviewSectionDragState {
  sourceSectionId: string;
  title: string;
  clientX: number;
  clientY: number;
  targetSectionId: string;
  placement: 'before' | 'after';
}

interface PreviewSectionDragCandidate {
  pointerId: number;
  pointerType: string;
  sourceSectionId: string;
  title: string;
  startX: number;
  startY: number;
  active: boolean;
  scrollRoot: HTMLElement | null;
}

type PreviewLabelLanePointerMode = 'mouse' | 'touch';

interface PreviewLabelLaneDragCandidate {
  pointerId: number;
  pointerMode: PreviewLabelLanePointerMode;
  sIdx: number;
  bIdx: number;
  currentLane: BarLabelLane;
  startX: number;
  startY: number;
  active: boolean;
  longPressReady: boolean;
  longPressTimer: number | null;
  rowElement: HTMLElement | null;
  targetElement: HTMLElement;
}

const SECTION_TITLE_DOUBLE_CLICK_WINDOW_MS = 320;
const LABEL_LANE_TOUCH_LONG_PRESS_MS = 260;
const LABEL_LANE_TOUCH_SCROLL_CANCEL_PX = 8;
const LABEL_LANE_MOUSE_ACTIVATE_PX = 4;
const LABEL_LANE_TOUCH_ACTIVATE_PX = 2;

const safeSetPointerCapture = (element: HTMLElement, pointerId: number) => {
  try {
    element.setPointerCapture?.(pointerId);
  } catch {
    // Some mobile browsers reject capture after native scroll has already won.
  }
};

const safeReleasePointerCapture = (element: HTMLElement, pointerId: number) => {
  try {
    if (!element.hasPointerCapture || element.hasPointerCapture(pointerId)) {
      element.releasePointerCapture?.(pointerId);
    }
  } catch {
    // Capture may never have been acquired when the gesture became page scroll.
  }
};

const getLabelLanePointerMode = (event: React.PointerEvent<HTMLElement>): PreviewLabelLanePointerMode => {
  if (event.pointerType === 'mouse') return 'mouse';
  if (event.pointerType === 'touch' || event.pointerType === 'pen') return 'touch';

  return window.matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'mouse';
};

const getLabelLaneDragTitle = (language: AppLanguage) => (
  language === 'zh'
    ? '滑鼠拖動；手指長按後拖動調整標籤行'
    : 'Mouse: drag. Touch: long-press, then drag to move label row'
);

const ShuffleSymbol: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span className={`relative inline-block h-[1em] w-[76px] overflow-visible align-middle text-gray-900 ${className}`} aria-label="Shuffle" role="img">
    <span className="absolute left-0 top-1/2 inline-flex -translate-y-[56%] items-end gap-[7px] overflow-visible">
      <span className="relative inline-flex h-[22px] items-end overflow-visible">
        <span
          className="font-rhythm text-[17px] leading-none whitespace-pre"
          style={{ fontVariantLigatures: 'normal', fontFeatureSettings: '"liga" 1, "calt" 1' }}
        >
          {getShuffleSymbolGlyphs().left}
        </span>
      </span>
      <span className="pb-[4px] text-[15px] leading-none font-semibold">=</span>
      <span className="relative inline-flex h-[30px] w-[34px] items-end overflow-visible">
        <span className="absolute left-0 bottom-0 font-rhythm text-[17px] leading-none whitespace-pre" style={{ fontVariantLigatures: 'normal', fontFeatureSettings: '"liga" 1, "calt" 1' }}>
          {getShuffleSymbolGlyphs().rightQuarter}
        </span>
        <span className="absolute left-[15px] bottom-0 font-rhythm text-[17px] leading-none whitespace-pre" style={{ fontVariantLigatures: 'normal', fontFeatureSettings: '"liga" 1, "calt" 1' }}>
          {getShuffleSymbolGlyphs().rightEighth}
        </span>
        <span className="absolute left-[2px] top-[7px] h-[3px] w-[5px] border-l-[0.5px] border-t-[0.5px] border-current" aria-hidden="true" />
        <span className="absolute left-[7px] top-[7px] h-[0.5px] w-[4px] bg-current" aria-hidden="true" />
        <span className="absolute left-[13px] top-[4px] z-10 -translate-x-1/2 bg-white px-[1px] text-[8px] leading-none font-semibold">3</span>
        <span className="absolute left-[15px] top-[7px] h-[0.5px] w-[6px] bg-current" aria-hidden="true" />
        <span className="absolute right-[9px] top-[7px] h-[3px] w-[5px] border-r-[0.5px] border-t-[0.5px] border-current" aria-hidden="true" />
      </span>
    </span>
  </span>
);

const splitDisplayTimeSignature = (timeSignature: string) => {
  const match = timeSignature.match(/^\s*(\d+)\s*\/\s*(\d+)\s*$/);
  return {
    numerator: match?.[1] || timeSignature,
    denominator: match?.[2] || ''
  };
};

const BarEdgeMarker: React.FC<{ type: 'repeat-start' | 'repeat-end' | 'double-bar' | 'double-bar-start' | 'final-bar' }> = ({ type }) => {
  const isStart = type === 'repeat-start';
  const isEnd = type === 'repeat-end';
  const printGlyph = type === 'repeat-start' ? '|:' : type === 'repeat-end' ? ':|' : '||';
  const printAlignClass = isStart || type === 'double-bar-start' ? 'justify-start' : 'justify-end';

  return (
    <div
      className={`sheet-repeat-marker absolute top-0 bottom-0 z-[999] w-[13px] pointer-events-none ${isStart ? 'sheet-repeat-start -left-[4px]' : ''} ${isEnd ? 'sheet-repeat-end -right-[4px]' : ''} ${type === 'double-bar' ? 'sheet-double-bar -right-[1px]' : ''} ${type === 'double-bar-start' ? 'sheet-double-bar-start left-0' : ''} ${type === 'final-bar' ? 'sheet-final-bar -right-[2px]' : ''}`}
      aria-hidden="true"
    >
      <div className="sheet-repeat-preview absolute inset-0" aria-hidden="true">
        {isStart && (
          <>
            <span className="absolute inset-y-0 left-0 border-l-[3px] border-gray-900" />
            <span className="absolute inset-y-0 left-[5.5px] border-l border-gray-900" />
            <span className="absolute left-[9.2px] top-[37%] -translate-y-1/2 text-[10px] leading-none text-gray-900">•</span>
            <span className="absolute left-[9.2px] top-[61%] -translate-y-1/2 text-[10px] leading-none text-gray-900">•</span>
          </>
        )}
        {isEnd && (
          <>
            <span className="absolute left-[0.2px] top-[37%] -translate-y-1/2 text-[10px] leading-none text-gray-900">•</span>
            <span className="absolute left-[0.2px] top-[61%] -translate-y-1/2 text-[10px] leading-none text-gray-900">•</span>
            <span className="absolute inset-y-0 right-[5.5px] border-l border-gray-900" />
            <span className="absolute inset-y-0 right-0 border-l-[3px] border-gray-900" />
          </>
        )}
        {(type === 'double-bar' || type === 'final-bar') && (
          <>
            <span className={`absolute inset-y-0 border-l border-gray-900 ${type === 'double-bar' ? 'right-[3px]' : 'right-[5.5px]'}`} />
            <span className={`absolute inset-y-0 right-0 border-gray-900 ${type === 'double-bar' ? 'border-l' : 'border-l-[3px]'}`} />
          </>
        )}
        {type === 'double-bar-start' && (
          <>
            <span className="absolute inset-y-0 left-0 border-l border-gray-900" />
            <span className="absolute inset-y-0 left-[3px] border-l border-gray-900" />
          </>
        )}
      </div>
      <div className={`sheet-repeat-print-fallback absolute inset-0 hidden items-center ${printAlignClass}`} aria-hidden="true">
        <span
          className="block text-gray-900 leading-none select-none"
          style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace', fontSize: '11px', fontWeight: 700, letterSpacing: '-0.08em' }}
        >
          {printGlyph}
        </span>
      </div>
    </div>
  );
};

const NAVIGATION_MARKER_GLYPHS: Record<NavigationMarker, string> = {
  segno: '𝄋',
  coda: '𝄌',
  ds: '',
  dc: '',
  fine: '',
  'ds-al-fine': '',
  'dc-al-fine': '',
  'ds-al-coda': ''
};

const TEXT_ONLY_NAVIGATION_MARKERS = new Set<NavigationMarker>([
  'ds',
  'dc',
  'fine',
  'ds-al-coda',
  'ds-al-fine',
  'dc-al-fine'
]);

const NavigationMarkerIcon: React.FC<{
  marker: NavigationMarker;
  side: 'left' | 'right';
  offsetPx?: number;
  onClick?: (event: React.MouseEvent<HTMLDivElement>) => void;
}> = ({ marker, side, offsetPx = 0, onClick }) => {
  if (TEXT_ONLY_NAVIGATION_MARKERS.has(marker)) {
    return null;
  }

  const interactive = Boolean(onClick);

  return (
    <div
      data-score-field={`${side}Marker`}
      data-preview-hover-field={interactive ? 'marker' : undefined}
      className={`absolute top-0 z-[1100] select-none leading-none text-gray-900 ${side === 'left' ? 'left-0' : 'right-0'} ${interactive ? 'cursor-pointer pointer-events-auto' : 'pointer-events-none'}`}
      style={{
        transform: `translate(${side === 'left' ? `calc(-50% + ${offsetPx}px)` : `calc(50% + ${offsetPx}px)`}, -54%)`
      }}
      {...(interactive
        ? {
            role: 'button' as const,
            tabIndex: 0,
            onClick: (event: React.MouseEvent<HTMLDivElement>) => { event.stopPropagation(); onClick?.(event); }
          }
        : { 'aria-hidden': true })}
    >
      {marker === 'coda' ? (
        <span className="inline-flex h-[20px] w-[18px] items-center justify-center overflow-hidden rounded-full bg-white">
          <span
            className="block translate-y-[0.5px] text-[29px] leading-none text-gray-900"
            style={{ fontFamily: 'NotoMusic, serif' }}
          >
            {NAVIGATION_MARKER_GLYPHS[marker]}
          </span>
        </span>
      ) : (
        <span
          className="inline-flex items-center justify-center rounded-full bg-white px-[1px] py-0 leading-[0.72] text-[25px]"
          style={{ fontFamily: 'NotoMusic, serif' }}
        >
          {NAVIGATION_MARKER_GLYPHS[marker]}
        </span>
      )}
    </div>
  );
};

const NavigationTextTag: React.FC<{
  text: string;
  side: 'left' | 'right';
  placement?: 'top' | 'inside-top' | 'inside-bottom' | 'outside-bottom' | 'outside-bottom-tight';
  className?: string;
  variant?: 'plain' | 'highlight';
  onClick?: (event: React.MouseEvent<HTMLDivElement>) => void;
}> = ({ text, side, placement = 'top', className = '', variant = 'plain', onClick }) => (
  <div
    data-score-field={`${side}Text`}
    data-preview-hover-field={onClick ? 'marker' : undefined}
    className={`absolute z-20 max-w-[calc(100%-8px)] whitespace-nowrap ${onClick ? 'cursor-pointer pointer-events-auto' : ''} ${side === 'left' ? 'left-1' : 'right-1'} ${
      placement === 'top'
        ? '-top-[12px]'
        : placement === 'inside-top'
          ? 'top-[2px]'
        : placement === 'inside-bottom'
          ? '-bottom-[16px]'
          : placement === 'outside-bottom-tight'
            ? 'top-full -mt-[1px]'
            : 'top-full mt-1'
    } ${className}`}
    style={{
      textShadow: variant === 'highlight'
        ? '0 0 2px rgba(255,255,255,0.75)'
        : '0 0 2px rgba(255,255,255,0.95), 0 0 5px rgba(255,255,255,0.9)'
    }}
    {...(onClick
      ? {
          role: 'button' as const,
          tabIndex: 0,
          onClick: (event: React.MouseEvent<HTMLDivElement>) => { event.stopPropagation(); onClick(event); }
        }
      : {})}
  >
    <span
      className={variant === 'highlight'
        ? 'inline-flex items-center rounded-[4px] border-[1.5px] border-amber-900/75 bg-[#fff29c] px-1.5 py-[1px] text-[11px] font-bold leading-none text-gray-900'
        : 'inline-flex items-center px-0 py-0 text-[9px] font-semibold leading-none text-gray-900'
      }
      style={{
        fontFamily: 'Bach, "IBM Plex Serif", serif',
        fontStyle: 'italic',
        letterSpacing: '0.01em'
      }}
    >
      {text}
    </span>
  </div>
);

const getDefaultRightNavigationText = (marker: NavigationMarker | undefined) => (
  marker === 'ds'
    ? 'D.S.'
    : marker === 'dc'
      ? 'D.C.'
      : marker === 'fine'
        ? 'Fine'
        : marker === 'ds-al-fine'
          ? 'D.S. al Fine'
          : marker === 'dc-al-fine'
            ? 'D.C. al Fine'
          : marker === 'ds-al-coda'
            ? 'D.S. al Coda'
            : ''
);

const abbreviateChordQualityForDisplay = (chord: string) => (
  chord
    .replace(/(?:m|min|-|minor)7\(?[b♭]5\)?/gi, 'ø7')
    .replace(/dim/gi, '°')
);

const hasCrowdedAbbreviatableChordQuality = (chord: string) => (
  /maj\d*/i.test(chord) || /dim/i.test(chord)
);

const PreviewChordInputCaret: React.FC<{ className?: string; style?: React.CSSProperties }> = ({ className = '', style }) => (
  <span
    data-preview-input-caret
    style={style}
    aria-hidden="true"
    className={`preview-chord-input-caret inline-block h-[18px] w-[2px] shrink-0 rounded-full bg-indigo-600 ${className}`}
  />
);

const getDisplayedChordString = (
  chord: string,
  sectionOffset: number,
  sectionPlayKey: Key,
  useNashvilleNumbers: boolean,
  abbreviateQuality = false,
  sectionWrittenKey?: Key
) => {
  if (isMultiMeasureRestChord(chord)) {
    return chord.trim();
  }

  if (useNashvilleNumbers && sectionWrittenKey) {
    const displayed = isNashville(chord) ? chord : getNashvilleNumber(chord, sectionWrittenKey);
    return abbreviateQuality ? abbreviateChordQualityForDisplay(displayed) : displayed;
  }

  const transposed = transposeChordForDisplay(chord, sectionOffset, sectionPlayKey, sectionWrittenKey);
  const displayedChord = useNashvilleNumbers
    ? isNashville(transposed) ? transposed : getNashvilleNumber(transposed, sectionPlayKey)
    : isNashville(transposed) ? parseNashvilleToChord(transposed, sectionPlayKey) : transposed;

  return abbreviateQuality ? abbreviateChordQualityForDisplay(displayedChord) : displayedChord;
};

const ENDING_LEFT_OFFSETS = {
  sectionStart: '-left-[2px]',
  normal: '-left-[1px]',
  repeatStart: 'left-0',
  afterRepeatEnd: 'left-0',
  afterFinalBar: 'left-0'
} as const;

const ENDING_RIGHT_OFFSETS = {
  normalMeasure: '-right-[1px]',
  repeatMeasure: 'right-0',
  finalMeasure: '-right-[2px]'
} as const;

const getEndingLeftOffsetClass = (type: 'section-start' | 'normal' | 'repeat-start' | 'after-repeat-end' | 'after-final-bar' | 'after-double-bar') => {
  switch (type) {
    case 'section-start':
      return ENDING_LEFT_OFFSETS.sectionStart;
    case 'repeat-start':
      return ENDING_LEFT_OFFSETS.repeatStart;
    case 'after-repeat-end':
      return ENDING_LEFT_OFFSETS.afterRepeatEnd;
    case 'after-final-bar':
    case 'after-double-bar':
      return ENDING_LEFT_OFFSETS.afterFinalBar;
    case 'normal':
    default:
      return ENDING_LEFT_OFFSETS.normal;
  }
};

const getEndingRightOffsetClass = (type: 'normal-measure' | 'repeat-measure' | 'final-measure') => {
  switch (type) {
    case 'repeat-measure':
      return ENDING_RIGHT_OFFSETS.repeatMeasure;
    case 'final-measure':
      return ENDING_RIGHT_OFFSETS.finalMeasure;
    case 'normal-measure':
    default:
      return ENDING_RIGHT_OFFSETS.normalMeasure;
  }
};

const getSectionActiveTone = (accent: string) => {
  switch (accent) {
    case 'blue':
      return { fill: 'rgba(59, 130, 246, 0.05)', stroke: 'rgba(59, 130, 246, 0.14)', glow: 'rgba(59, 130, 246, 0.06)', barFill: 'rgba(59, 130, 246, 0.10)', barStroke: 'rgba(59, 130, 246, 0.34)', barGlow: 'rgba(59, 130, 246, 0.18)' };
    case 'rose':
      return { fill: 'rgba(244, 63, 94, 0.05)', stroke: 'rgba(244, 63, 94, 0.14)', glow: 'rgba(244, 63, 94, 0.06)', barFill: 'rgba(244, 63, 94, 0.10)', barStroke: 'rgba(244, 63, 94, 0.34)', barGlow: 'rgba(244, 63, 94, 0.18)' };
    case 'amber':
      return { fill: 'rgba(245, 158, 11, 0.06)', stroke: 'rgba(245, 158, 11, 0.16)', glow: 'rgba(245, 158, 11, 0.06)', barFill: 'rgba(245, 158, 11, 0.12)', barStroke: 'rgba(245, 158, 11, 0.36)', barGlow: 'rgba(245, 158, 11, 0.20)' };
    case 'emerald':
      return { fill: 'rgba(16, 185, 129, 0.05)', stroke: 'rgba(16, 185, 129, 0.14)', glow: 'rgba(16, 185, 129, 0.06)', barFill: 'rgba(16, 185, 129, 0.10)', barStroke: 'rgba(16, 185, 129, 0.34)', barGlow: 'rgba(16, 185, 129, 0.18)' };
    case 'cyan':
      return { fill: 'rgba(6, 182, 212, 0.05)', stroke: 'rgba(6, 182, 212, 0.14)', glow: 'rgba(6, 182, 212, 0.06)', barFill: 'rgba(6, 182, 212, 0.10)', barStroke: 'rgba(6, 182, 212, 0.34)', barGlow: 'rgba(6, 182, 212, 0.18)' };
    case 'fuchsia':
      return { fill: 'rgba(217, 70, 239, 0.05)', stroke: 'rgba(217, 70, 239, 0.14)', glow: 'rgba(217, 70, 239, 0.06)', barFill: 'rgba(217, 70, 239, 0.10)', barStroke: 'rgba(217, 70, 239, 0.34)', barGlow: 'rgba(217, 70, 239, 0.18)' };
    case 'violet':
      return { fill: 'rgba(139, 92, 246, 0.05)', stroke: 'rgba(139, 92, 246, 0.14)', glow: 'rgba(139, 92, 246, 0.06)', barFill: 'rgba(139, 92, 246, 0.10)', barStroke: 'rgba(139, 92, 246, 0.34)', barGlow: 'rgba(139, 92, 246, 0.18)' };
    case 'slate':
      return { fill: 'rgba(100, 116, 139, 0.05)', stroke: 'rgba(100, 116, 139, 0.14)', glow: 'rgba(100, 116, 139, 0.06)', barFill: 'rgba(100, 116, 139, 0.10)', barStroke: 'rgba(100, 116, 139, 0.28)', barGlow: 'rgba(100, 116, 139, 0.16)' };
    default:
      return { fill: 'rgba(99, 102, 241, 0.05)', stroke: 'rgba(99, 102, 241, 0.14)', glow: 'rgba(99, 102, 241, 0.06)', barFill: 'rgba(99, 102, 241, 0.10)', barStroke: 'rgba(99, 102, 241, 0.34)', barGlow: 'rgba(99, 102, 241, 0.18)' };
  }
};

const AutoShrink: React.FC<{
  children: React.ReactNode;
  className?: string;
  align?: 'left' | 'center' | 'right';
  minScale?: number;
  maxScale?: number;
  overflowVisible?: boolean;
  shrinkAxis?: 'uniform' | 'x-only' | 'balanced';
  startOffsetFraction?: number;
  fitNarrow?: boolean;
  baseline?: boolean;
}> = ({
  children,
  className = "",
  align = 'left',
  minScale = 0.6,
  maxScale = 1,
  overflowVisible = false,
  shrinkAxis = 'uniform',
  startOffsetFraction = 0,
  fitNarrow = false,
  baseline = false
}) => {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const [scale, setScale] = React.useState(1);
  const [startInset, setStartInset] = React.useState(0);

  React.useLayoutEffect(() => {
    const updateScale = () => {
      if (containerRef.current && contentRef.current) {
        const containerWidth = containerRef.current.clientWidth || containerRef.current.offsetWidth || 0;

        // Measure natural width by preventing wrapping temporarily
        const originalWS = contentRef.current.style.whiteSpace;
        contentRef.current.style.whiteSpace = 'nowrap';
        const contentWidth = contentRef.current.scrollWidth;
        contentRef.current.style.whiteSpace = originalWS;

        const fittedScale = contentWidth > containerWidth && containerWidth > (fitNarrow ? 0 : 30)
          ? Math.max(minScale, (containerWidth - 2) / contentWidth)
          : 1;
        const nextScale = Math.min(maxScale, fittedScale);
        setScale(nextScale);
        // Keep the chord inside its allotted span. The beat label retains the
        // exact onset when a long chord needs to move left near a barline.
        setStartInset(Math.max(0, Math.min(
          containerWidth * startOffsetFraction,
          containerWidth - contentWidth * nextScale
        )));
      }
    };

    // Initial check
    updateScale();

    // Use a small timeout to ensure layout has settled (fixes "suddenly small" bug)
    const timer = setTimeout(updateScale, 100);

    const observer = new ResizeObserver(() => {
      // Use requestAnimationFrame to avoid "ResizeObserver loop limit exceeded"
      window.requestAnimationFrame(updateScale);
    });

    if (containerRef.current) observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [children, minScale, maxScale, startOffsetFraction, fitNarrow]);

  const justifyClass = align === 'left'
    ? 'justify-start'
    : align === 'right'
      ? 'justify-end'
      : 'justify-center';
  const transformOrigin = baseline ? `${align} bottom` : align === 'left'
    ? 'left center'
    : align === 'right'
      ? 'right center'
      : 'center center';
  const overflowClass = overflowVisible ? 'overflow-visible' : 'overflow-hidden';

  return (
    <div
      ref={containerRef}
      className={`w-full flex ${justifyClass} ${overflowClass} ${className}`}
    >
      <div
        ref={contentRef}
        style={{
          transform: `${startOffsetFraction ? `translateX(${startInset}px) ` : ''}${shrinkAxis === 'x-only' ? `scaleX(${scale})` : shrinkAxis === 'balanced' ? `scale(${scale}, ${Math.min(1, scale * 2)})` : `scale(${scale})`}`,
          transformOrigin,
          whiteSpace: 'nowrap',
          flexShrink: 0,
          display: 'inline-block',
          '--auto-fit-inverse-x': 1 / Math.max(.0001, scale),
          '--auto-fit-inverse-y': 1 / Math.max(.0001, shrinkAxis === 'x-only' ? 1 : shrinkAxis === 'balanced' ? Math.min(1, scale * 2) : scale)
        } as React.CSSProperties}
      >
        {children}
      </div>
    </div>
  );
};

// Each beat owns a separate column and its attacks share one fit. Cap the
// horizontal condensation at 2:1, then reduce height too for very dense beats.
const ChordBeatGroup: React.FC<{
  beat: number;
  offset: number;
  labels: string[];
  compact?: boolean;
  children: React.ReactNode;
}> = ({beat, offset, labels, compact = false, children}) => (
  <div data-chord-beat-group={beat + 1} className="relative grid min-w-0" style={{gridTemplateColumns:offset > 0 ? `${offset}fr ${1-offset}fr` : 'minmax(0, 1fr)'}}>
    {offset > 0 && <div aria-hidden="true"/>}
    <div className="relative min-w-0">
      <AutoShrink align="left" minScale={0} fitNarrow overflowVisible baseline shrinkAxis="balanced" className={`${compact ? 'h-[24px]' : 'h-[27px]'} items-end`}>
        <div className="flex w-max items-end gap-x-1">
          {React.Children.map(children,(child,index)=><div className="relative flex-shrink-0">
            <span data-chord-beat-labels aria-hidden="true" className={`absolute left-0 text-[8px] font-medium leading-none text-slate-600 ${compact ? '-top-[5px]' : '-top-[8px]'}`} style={{transform:'scale(var(--auto-fit-inverse-x), var(--auto-fit-inverse-y))',transformOrigin:'left bottom'}}>{labels[index]}</span>
            {child}
          </div>)}
        </div>
      </AutoShrink>
    </div>
  </div>
);

const ChordSheet: React.FC<ChordSheetProps> = ({ song, setlistSongNumber, songMapEditor, onSongSettings, lastEditedAt, language, currentKey, practiceTuning, transposeFromOriginal = true, showWrittenKeyInMetadata = false, onElementClick, onMetaClick, onAddBarClick, onAddSectionAfterClick, onBarLabelLaneChange, highlightedSectionIds = [], activeSectionId = null, activeBar = null, previewEditing = false, activePreviewNotationTarget = null, activeChordSlot = null, selectedPreviewBars = [], onPreviewBarMetaClick, onPreviewBarContextMenu, previewIdentity = null, readerAudition = false, showPageBadges = true, excerpt, onSectionReorder, timingControls, onReviewEdit }) => {
  const pendingTitle = onReviewEdit && previewIdentity ? titleWithoutReviewMarker(song.title) : null;
  const editedAt = lastEditedAt === undefined ? getChartEditedAt(song) : lastEditedAt;
  const primaryLabel = React.useMemo(() => primaryVoiceLabels(song, language), [song.sections, song.pickup, language]);
  const jianpuArcCarries = React.useMemo(() => {
    const empty = { phrases: 0, tie: false };
    const advance = (notation: string | undefined, incoming: typeof empty) => ({
      phrases: getJianpuOpenPhraseCount(notation, incoming.phrases),
      tie: Boolean(notation?.trim()) && hasOpenJianpuTie(notation, incoming.tie)
    });
    // At a written section boundary only join an explicitly marked arrival. An
    // unclosed marker in one section does not establish a link in the next.
    const arriving = (notation: string | undefined, incoming: typeof empty, firstBar: boolean) => {
      if (!firstBar || (!incoming.tie && !incoming.phrases)) return incoming;
      const notes = findJianpuNoteRanges(notation ?? '');
      return { tie: incoming.tie && Boolean(notes[0]?.slurEnd),
        phrases: notes.some(note => note.phraseEndCount) ? incoming.phrases : 0 };
    };
    let primary = advance(song.pickup?.riff, empty);
    let previousVoiceList = song.pickup?.riffVoices;
    let previousVoices = new Map(previousVoiceList?.map(voice => [voice.id, advance(voice.riff, empty)]));
    return song.sections.map(section => {
      return section.bars.map((bar, index) => {
        const voices = new Map<string, typeof empty>();
        const nextVoices = new Map<string, typeof empty>();
        const currentVoices = bar.riffVoices ?? [];
        for (const voice of currentVoices) {
          const previous = matchingNotationVoice(previousVoiceList, voice, currentVoices);
          const carry = arriving(voice.riff, (previous ? previousVoices.get(previous.id) : undefined) ?? empty, index === 0);
          voices.set(voice.id, carry);
          nextVoices.set(voice.id, advance(voice.riff, carry));
        }
        const incoming = { primary: arriving(bar.riff, primary, index === 0), voices };
        primary = advance(bar.riff, incoming.primary);
        previousVoiceList = currentVoices;
        previousVoices = nextVoices;
        return incoming;
      });
    });
  }, [song.pickup, song.sections]);
  const copy = getUiCopy(language);
  const nashvilleFontFamily = getNashvilleFontFamily(song.nashvilleFontPreset);
  // Chords always use the sans-serif preset; the serif option was removed.
  const chordFontFamily = getChordFontFamily('stage-sans');
  const previousPreviewIdentityRef = React.useRef(previewIdentity);
  const [keepTransitionsSuppressed, setKeepTransitionsSuppressed] = React.useState(false);
  const [sectionDrag, setSectionDrag] = React.useState<PreviewSectionDragState | null>(null);
  const sectionDragRef = React.useRef<PreviewSectionDragState | null>(null);
  const sectionDragCandidateRef = React.useRef<PreviewSectionDragCandidate | null>(null);
  const sectionDragLongPressTimerRef = React.useRef<number | null>(null);
  const sectionDragAutoScrollFrameRef = React.useRef<number | null>(null);
  const sectionDragPointerYRef = React.useRef(0);
  const suppressSectionTitleClickRef = React.useRef(false);
  const lastSectionTitleClickRef = React.useRef<{ sectionId: string; at: number } | null>(null);
  const labelLaneDragCandidateRef = React.useRef<PreviewLabelLaneDragCandidate | null>(null);
  const suppressLabelLaneClickRef = React.useRef(false);
  const clearLabelLaneLongPress = React.useCallback((candidate = labelLaneDragCandidateRef.current) => {
    if (candidate && candidate.longPressTimer !== null) {
      window.clearTimeout(candidate.longPressTimer);
      candidate.longPressTimer = null;
    }
  }, []);
  React.useEffect(() => () => {
    clearLabelLaneLongPress();
  }, [clearLabelLaneLongPress]);
  React.useEffect(() => {
    const preventActiveLabelLaneTouchScroll = (event: TouchEvent) => {
      const candidate = labelLaneDragCandidateRef.current;
      if (candidate?.pointerMode === 'touch' && candidate.longPressReady) {
        event.preventDefault();
      }
    };
    const clearEndedLabelLaneTouch = () => {
      const candidate = labelLaneDragCandidateRef.current;
      if (candidate?.pointerMode === 'touch') {
        clearLabelLaneLongPress(candidate);
        labelLaneDragCandidateRef.current = null;
      }
    };

    document.addEventListener('touchmove', preventActiveLabelLaneTouchScroll, { capture: true, passive: false });
    document.addEventListener('touchend', clearEndedLabelLaneTouch, { capture: true, passive: true });
    document.addEventListener('touchcancel', clearEndedLabelLaneTouch, { capture: true, passive: true });

    return () => {
      document.removeEventListener('touchmove', preventActiveLabelLaneTouchScroll, { capture: true });
      document.removeEventListener('touchend', clearEndedLabelLaneTouch, { capture: true });
      document.removeEventListener('touchcancel', clearEndedLabelLaneTouch, { capture: true });
    };
  }, [clearLabelLaneLongPress]);
  const isPreviewIdentityChanged = previousPreviewIdentityRef.current !== previewIdentity;
  const suppressSectionTransitions = isPreviewIdentityChanged || keepTransitionsSuppressed;
  const resolvedActiveNotationTarget: ChordSheetProps['activePreviewNotationTarget'] = activePreviewNotationTarget ?? (activeChordSlot ? {
    ...activeChordSlot,
    notationMode: 'chords' as const,
    cursor: {
      kind: 'chord' as const,
      slotIndex: activeChordSlot.slotIndex,
      rawChordIndex: null
    }
  } : null);
  const resolvedActiveChordSlot = resolvedActiveNotationTarget?.notationMode === 'chords'
    && resolvedActiveNotationTarget.cursor.kind === 'chord'
    ? {
        sectionId: resolvedActiveNotationTarget.sectionId,
        barId: resolvedActiveNotationTarget.barId,
        slotIndex: resolvedActiveNotationTarget.cursor.slotIndex,
        offset: resolvedActiveNotationTarget.cursor.editOffset ?? resolvedActiveNotationTarget.cursor.auditionOffset
      }
    : null;
  const selectedPreviewBarKeys = React.useMemo(() => (
    new Set(selectedPreviewBars.map((target) => `${target.sectionId}\u0000${target.barId}`))
  ), [selectedPreviewBars]);
  const clearSectionDragLongPress = () => {
    if (sectionDragLongPressTimerRef.current !== null) {
      window.clearTimeout(sectionDragLongPressTimerRef.current);
      sectionDragLongPressTimerRef.current = null;
    }
  };
  const updateSectionDrag = (next: PreviewSectionDragState | null) => {
    sectionDragRef.current = next;
    setSectionDrag(next);
  };
  const activateSectionDrag = (candidate: PreviewSectionDragCandidate, clientX: number, clientY: number) => {
    candidate.active = true;
    sectionDragPointerYRef.current = clientY;
    suppressSectionTitleClickRef.current = true;
    updateSectionDrag({
      sourceSectionId: candidate.sourceSectionId,
      title: candidate.title,
      clientX,
      clientY,
      targetSectionId: candidate.sourceSectionId,
      placement: 'before'
    });
    startSectionDragAutoScroll();
  };
  const locateSectionDropTarget = (clientX: number, clientY: number) => {
    const elements = typeof document.elementsFromPoint === 'function'
      ? document.elementsFromPoint(clientX, clientY)
      : [document.elementFromPoint(clientX, clientY)].filter(Boolean) as Element[];
    const target = elements
      .map((element) => element.closest<HTMLElement>('[data-preview-section-drop-target]'))
      .find(Boolean);
    if (!target?.dataset.previewSectionDropTarget) return null;
    const rect = target.getBoundingClientRect();
    return {
      sectionId: target.dataset.previewSectionDropTarget,
      placement: clientY < rect.top + rect.height / 2 ? 'before' as const : 'after' as const
    };
  };
  const autoScrollSectionDrag = (candidate: PreviewSectionDragCandidate, clientY: number) => {
    const scrollRoot = candidate.scrollRoot;
    if (!scrollRoot) return;
    const rect = scrollRoot.getBoundingClientRect();
    if (rect.height <= 0) return;
    const edge = Math.min(24, rect.height * 0.08);
    // Holding a label near an edge must not start scrolling by itself.
    // Move toward the narrow edge zone before allowing controlled auto-scroll.
    if (clientY < candidate.startY - 8 && clientY < rect.top + edge) scrollRoot.scrollTop -= 6;
    if (clientY > candidate.startY + 8 && clientY > rect.bottom - edge) scrollRoot.scrollTop += 6;
  };
  const stopSectionDragAutoScroll = () => {
    if (sectionDragAutoScrollFrameRef.current !== null) {
      window.cancelAnimationFrame(sectionDragAutoScrollFrameRef.current);
      sectionDragAutoScrollFrameRef.current = null;
    }
  };
  const startSectionDragAutoScroll = () => {
    stopSectionDragAutoScroll();
    const tick = () => {
      const candidate = sectionDragCandidateRef.current;
      if (!candidate?.active) {
        sectionDragAutoScrollFrameRef.current = null;
        return;
      }
      autoScrollSectionDrag(candidate, sectionDragPointerYRef.current);
      sectionDragAutoScrollFrameRef.current = window.requestAnimationFrame(tick);
    };
    sectionDragAutoScrollFrameRef.current = window.requestAnimationFrame(tick);
  };
  const handleSectionTitlePointerDown = (
    event: React.PointerEvent<HTMLButtonElement>,
    sectionId: string,
    title: string
  ) => {
    if (!onSectionReorder || event.button !== 0) return;
    clearSectionDragLongPress();
    const candidate: PreviewSectionDragCandidate = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      sourceSectionId: sectionId,
      title,
      startX: event.clientX,
      startY: event.clientY,
      active: false,
      scrollRoot: event.currentTarget.closest<HTMLElement>('[data-print-preview-container]')
    };
    sectionDragCandidateRef.current = candidate;
    safeSetPointerCapture(event.currentTarget, event.pointerId);
    if (event.pointerType !== 'mouse') {
      sectionDragLongPressTimerRef.current = window.setTimeout(() => {
        if (sectionDragCandidateRef.current === candidate) {
          activateSectionDrag(candidate, candidate.startX, candidate.startY);
        }
      }, 350);
    }
  };
  const handleSectionTitlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const candidate = sectionDragCandidateRef.current;
    if (!candidate || candidate.pointerId !== event.pointerId) return;
    const distance = Math.hypot(event.clientX - candidate.startX, event.clientY - candidate.startY);
    if (!candidate.active) {
      if (candidate.pointerType === 'mouse' && distance > 4) {
        activateSectionDrag(candidate, event.clientX, event.clientY);
      } else if (candidate.pointerType !== 'mouse' && distance > 8) {
        clearSectionDragLongPress();
        suppressSectionTitleClickRef.current = true;
        sectionDragCandidateRef.current = null;
        return;
      }
    }
    if (!candidate.active) return;
    event.preventDefault();
    event.stopPropagation();
    sectionDragPointerYRef.current = event.clientY;
    autoScrollSectionDrag(candidate, event.clientY);
    const dropTarget = locateSectionDropTarget(event.clientX, event.clientY);
    const current = sectionDragRef.current;
    if (!current) return;
    updateSectionDrag({
      ...current,
      clientX: event.clientX,
      clientY: event.clientY,
      targetSectionId: dropTarget?.sectionId ?? current.targetSectionId,
      placement: dropTarget?.placement ?? current.placement
    });
  };
  const finishSectionTitlePointer = (event: React.PointerEvent<HTMLButtonElement>) => {
    const candidate = sectionDragCandidateRef.current;
    if (!candidate || candidate.pointerId !== event.pointerId) return;
    clearSectionDragLongPress();
    stopSectionDragAutoScroll();
    const completedDrag = sectionDragRef.current;
    if (candidate.active && completedDrag && completedDrag.sourceSectionId !== completedDrag.targetSectionId) {
      // Reordering can move several flex rows (and sometimes rows across print
      // pages) in the same render. Framer Motion's retained layout transforms
      // otherwise animate from the old page/row coordinates and can leave
      // apparent blank or duplicated "+" rows. Disable layout interpolation
      // for the structural reorder render, then restore it after layout settles.
      setKeepTransitionsSuppressed(true);
      onSectionReorder?.(completedDrag.sourceSectionId, completedDrag.targetSectionId, completedDrag.placement);
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setKeepTransitionsSuppressed(false));
      });
    }
    sectionDragCandidateRef.current = null;
    updateSectionDrag(null);
  };
  React.useEffect(() => () => {
    clearSectionDragLongPress();
    stopSectionDragAutoScroll();
  }, []);
  React.useEffect(() => {
    if (!onSectionReorder) return;
    const containTouchDrag = (event: TouchEvent) => {
      const candidate = sectionDragCandidateRef.current;
      if (!candidate?.active || candidate.pointerType === 'mouse' || event.touches.length !== 1) return;
      if (event.cancelable) event.preventDefault();
      event.stopPropagation();
    };
    document.addEventListener('touchmove', containTouchDrag, { capture: true, passive: false });
    return () => document.removeEventListener('touchmove', containTouchDrag, true);
  }, [onSectionReorder]);
  const getLabelLaneDropTarget = (candidate: PreviewLabelLaneDragCandidate, clientY: number): BarLabelLane => {
    const rowRect = candidate.rowElement?.getBoundingClientRect();
    if (!rowRect || rowRect.height <= 0) {
      return clientY < candidate.startY ? 'rhythm' : 'riff';
    }

    const measure = candidate.targetElement.closest('.sheet-bar')
      ?? candidate.rowElement?.querySelector('.sheet-bar');
    const rhythm = measure?.querySelector('[data-preview-edit-anchor$="|rhythm|all"]')?.getBoundingClientRect();
    const riff = measure?.querySelector('[data-preview-edit-anchor$="|jianpu|all"]')?.getBoundingClientRect();
    if (rhythm && riff && riff.top < rhythm.top) {
      return clientY < (riff.bottom + rhythm.top) / 2 ? 'riff' : 'rhythm';
    }
    const lowerLaneSplitY = rhythm && riff && riff.height > 0
      ? (rhythm.bottom + riff.top) / 2
      : rowRect.bottom - 24;
    return clientY < lowerLaneSplitY ? 'rhythm' : 'riff';
  };
  const handleLabelLanePointerDown = (
    event: React.PointerEvent<HTMLElement>,
    sIdx: number,
    bIdx: number,
    currentLane: BarLabelLane
  ) => {
    if (!onBarLabelLaneChange || event.button !== 0) return;
    event.stopPropagation();
    const pointerMode = getLabelLanePointerMode(event);
    const candidate: PreviewLabelLaneDragCandidate = {
      pointerId: event.pointerId,
      pointerMode,
      sIdx,
      bIdx,
      currentLane,
      startX: event.clientX,
      startY: event.clientY,
      active: false,
      longPressReady: pointerMode === 'mouse',
      longPressTimer: null,
      rowElement: event.currentTarget.closest<HTMLElement>('[data-preview-row-three-notation-rows]'),
      targetElement: event.currentTarget
    };
    labelLaneDragCandidateRef.current = candidate;

    if (pointerMode === 'mouse') {
      safeSetPointerCapture(event.currentTarget, event.pointerId);
      return;
    }

    candidate.longPressTimer = window.setTimeout(() => {
      const currentCandidate = labelLaneDragCandidateRef.current;
      if (currentCandidate !== candidate) return;
      candidate.longPressTimer = null;
      candidate.longPressReady = true;
      safeSetPointerCapture(candidate.targetElement, candidate.pointerId);
    }, LABEL_LANE_TOUCH_LONG_PRESS_MS);
  };
  const handleLabelLanePointerMove = (event: React.PointerEvent<HTMLElement>) => {
    const candidate = labelLaneDragCandidateRef.current;
    if (!candidate || candidate.pointerId !== event.pointerId) return;
    const distance = Math.hypot(event.clientX - candidate.startX, event.clientY - candidate.startY);
    if (!candidate.active && candidate.pointerMode === 'touch' && !candidate.longPressReady) {
      if (distance > LABEL_LANE_TOUCH_SCROLL_CANCEL_PX) {
        clearLabelLaneLongPress(candidate);
        labelLaneDragCandidateRef.current = null;
      }
      return;
    }
    const activateDistance = candidate.pointerMode === 'mouse'
      ? LABEL_LANE_MOUSE_ACTIVATE_PX
      : LABEL_LANE_TOUCH_ACTIVATE_PX;
    if (!candidate.active && distance > activateDistance) {
      clearLabelLaneLongPress(candidate);
      candidate.active = true;
      safeSetPointerCapture(candidate.targetElement, candidate.pointerId);
    }
    if (!candidate.active) return;
    event.preventDefault();
    event.stopPropagation();
  };
  const finishLabelLaneDrag = (event: React.PointerEvent<HTMLElement>) => {
    const candidate = labelLaneDragCandidateRef.current;
    if (!candidate || candidate.pointerId !== event.pointerId) return;
    labelLaneDragCandidateRef.current = null;
    clearLabelLaneLongPress(candidate);
    safeReleasePointerCapture(candidate.targetElement, candidate.pointerId);
    if (!candidate.active) return;

    event.preventDefault();
    event.stopPropagation();
    suppressLabelLaneClickRef.current = true;
    const nextLane = getLabelLaneDropTarget(candidate, event.clientY);
    if (nextLane !== candidate.currentLane) {
      onBarLabelLaneChange?.(candidate.sIdx, candidate.bIdx, nextLane);
    }
  };
  const cancelLabelLaneDrag = (event: React.PointerEvent<HTMLElement>) => {
    const candidate = labelLaneDragCandidateRef.current;
    if (candidate?.pointerId === event.pointerId) {
      labelLaneDragCandidateRef.current = null;
      clearLabelLaneLongPress(candidate);
      safeReleasePointerCapture(candidate.targetElement, candidate.pointerId);
    }
  };
  const meterIndex = React.useMemo(() => createSongMeterIndex(song), [song]);
  const scoreRhythmGrids = React.useMemo(() => song.sections.map((section, sIdx) => section.bars.map((bar, bIdx) =>
    createScoreRhythmGrid(bar, meterIndex.states.barActiveTimeSignatures[sIdx][bIdx])
  )), [song.sections, meterIndex]);
  const songTimeSignatureStates = meterIndex.states;
  const lyricSections = React.useMemo(() => chartLyricsForSong(song, songTimeSignatureStates.barActiveTimeSignatures), [song, songTimeSignatureStates]);
  const getBarEffectiveTimeSignature = (bar?: Pick<Bar, 'id' | 'timeSignature'> | null) => (
    bar ? meterIndex.effective(bar) : getEffectiveTimeSignature(undefined, song.timeSignature)
  );
  const getBarEffectiveTimeSignatureByIndex = (sIdx: number, bIdx: number, bar?: Bar | null) => (
    songTimeSignatureStates.barActiveTimeSignatures[sIdx]?.[bIdx]
      ?? getBarEffectiveTimeSignature(bar)
  );
  // Layout, adjacent-bar ties and the notation rows all read the same phrases.
  const previewRiffs = new Map<string, string>();
  const getPreviewRiffNotation = (notation: string | undefined, meter: string) => {
    const trimmed = notation?.trim();
    if (!trimmed || trimmed === '-') return trimmed || undefined;
    const key = `${meter}:${trimmed}`;
    const cached = previewRiffs.get(key);
    if (cached !== undefined) return cached;
    const canonical = serializeJianpuBeatTokens(getCanonicalJianpuBeatTokens(trimmed, meter));
    previewRiffs.set(key, canonical);
    return canonical;
  };
  const emitElementClick = (
    event: React.MouseEvent<HTMLElement>,
    sIdx: number,
    bIdx: number,
    field: ChordSheetElementField,
    explicitSlotIndex?: number,
    explicitRawChordIndex?: number,
    explicitCursor?: PreviewNotationCursor,
    explicitSectionTitleIntent?: 'actions' | 'rename'
  ) => {
    event.stopPropagation();
    if (!onElementClick) return;
    const section = song.sections[sIdx];
    const bar = bIdx >= 0 ? section?.bars[bIdx] : undefined;
    const beatCount = Math.max(1, Number.parseInt(getBarEffectiveTimeSignature(bar).split('/')[0], 10) || 4);
    const hitRect = event.currentTarget.getBoundingClientRect();
    const calculatedSlotIndex = (field === 'chords' || field === 'lower') && bIdx >= 0
      ? Math.max(0, Math.min(beatCount - 1, Math.floor(((event.clientX - hitRect.left) / Math.max(1, hitRect.width)) * beatCount)))
      : null;
    const slotIndex = explicitSlotIndex ?? calculatedSlotIndex;
    const slotEntry = slotIndex !== null && bar
      ? getChordDisplaySlotEntries(bar.chords, beatCount)[slotIndex]
      : null;
    const rawChordIndex = explicitRawChordIndex ?? slotEntry?.rawIndex ?? null;
    const notationMode: PreviewNotationMode | null = field === 'chords'
      ? 'chords'
      : field === 'rhythm'
        ? 'rhythm'
        : field === 'riff'
          ? 'jianpu'
          : null;
    const hitToken = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-audition-token], [data-audition-offset]') : null;
    const cursor = explicitCursor ?? (notationMode === 'chords'
      ? {
          kind: 'chord' as const,
          slotIndex: slotIndex ?? 0,
          rawChordIndex,
          ...(hitToken?.dataset.auditionToken !== undefined ? { orderedIndex: Number(hitToken.dataset.auditionToken) } : {}),
          ...(hitToken?.dataset.auditionOffset !== undefined ? { auditionOffset: Number(hitToken.dataset.auditionOffset) } : {})
        }
      : notationMode === 'rhythm'
        ? { kind: 'rhythm' as const, cursorUnit: 0 }
        : notationMode === 'jianpu'
          ? { kind: 'jianpu' as const, beatIndex: 0, unitIndex: 0, noteIndex: null }
          : null);
    const anchorKey = field === 'sectionName'
      ? `${previewIdentity || 'preview'}|${section?.id || sIdx}|section|sectionName|${bar?.id || 'title'}`
      : `${previewIdentity || 'preview'}|${section?.id || sIdx}|${bar?.id || bIdx}|${notationMode ?? field}|${notationMode === 'chords' ? slotIndex ?? 0 : 'all'}`;
    const slotAnchor = notationMode === 'chords' && slotIndex !== null
      ? event.currentTarget.closest('.sheet-bar')?.querySelector<HTMLElement>(`[data-preview-slot-index="${slotIndex}"]`)
      : null;
    const notationAnchor = event.currentTarget.closest<HTMLElement>('[data-preview-edit-anchor]');
    onElementClick(sIdx, bIdx, field, {
      previewIdentity,
      sectionId: section?.id ?? null,
      sectionOccurrence: song.sections.slice(0, sIdx).filter(candidate => candidate.id === section?.id).length,
      barId: bar?.id ?? null,
      field,
      slotIndex,
      rawChordIndex,
      notationMode,
      cursor,
      sectionTitleIntent: field === 'sectionName' && bIdx < 0
        ? explicitSectionTitleIntent ?? (event.detail >= 2 ? 'rename' : 'actions')
        : undefined,
      anchorKey,
      anchorRect: getPreviewAnchorRect(slotAnchor ?? notationAnchor ?? event.currentTarget)
    });
  };
  const shouldIgnorePreviewBarMultiSelectEvent = (target: EventTarget | null) => (
    target instanceof Element
    && (Boolean(target.closest('[data-preview-only-control], a, input, textarea, select'))
      || Boolean(target.closest('button, [role="button"]'))
        && !target.closest('[data-preview-closed-hit], [data-preview-hover-field]'))
  );
  const getPreviewBarActionTarget = (
    element: HTMLElement,
    sectionId: string,
    barId: string
  ): ChordSheetPreviewBarTarget => ({
    previewIdentity,
    sectionId,
    barId,
    anchorKey: `${previewIdentity || 'preview'}|${sectionId}|${barId}|bar|all`,
    anchorRect: getPreviewAnchorRect(element)
  });
  const emitPreviewBarMetaClick = (
    event: React.MouseEvent<HTMLElement>,
    sectionId?: string,
    barId?: string
  ) => {
    if (!onPreviewBarMetaClick || !sectionId || !barId) return;
    if (!(event.metaKey || event.ctrlKey || event.shiftKey) || shouldIgnorePreviewBarMultiSelectEvent(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    window.getSelection()?.removeAllRanges();
    onPreviewBarMetaClick(getPreviewBarActionTarget(event.currentTarget, sectionId, barId), {
      range: event.shiftKey,
      additive: event.metaKey || event.ctrlKey
    });
  };
  const emitPreviewBarContextMenu = (
    event: React.MouseEvent<HTMLElement>,
    sectionId?: string,
    barId?: string
  ) => {
    if (!onPreviewBarContextMenu || !sectionId || !barId) return;
    if (shouldIgnorePreviewBarMultiSelectEvent(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    onPreviewBarContextMenu({
      ...getPreviewBarActionTarget(event.currentTarget, sectionId, barId),
      clientX: event.clientX,
      clientY: event.clientY
    });
  };
  const getMetaEditAnchorKey = (field: ChordSheetMetaField) => getChordSheetMetaAnchorKey(previewIdentity, field);
  const getMetaValueAnchorKey = (field: ChordSheetMetaField) => `${getMetaEditAnchorKey(field)}|value`;
  const emitMetaClickFromElement = (element: HTMLElement, field: ChordSheetMetaField) => {
    const anchorElement = VALUE_ANCHORED_META_FIELDS.has(field)
      ? element.querySelector<HTMLElement>('[data-preview-edit-anchor]') ?? element
      : element;
    const anchorKey = anchorElement.dataset.previewEditAnchor ?? getMetaEditAnchorKey(field);
    const meta = {
      anchorKey,
      anchorRect: getPreviewAnchorRect(anchorElement)
    };
    if (field === 'metadata' && onSongSettings) onSongSettings(meta);
    else onMetaClick?.(field, meta);
  };
  const emitMetaClick = (event: React.MouseEvent<HTMLElement>, field: ChordSheetMetaField) => {
    emitMetaClickFromElement(event.currentTarget, field);
  };
  const getMetaAnchorProps = (field: ChordSheetMetaField) => (
    onMetaClick
      ? {
          role: 'button' as const,
          tabIndex: 0,
          'data-preview-edit-anchor': getMetaEditAnchorKey(field),
          onClick: (event: React.MouseEvent<HTMLElement>) => {
            event.stopPropagation();
            emitMetaClick(event, field);
          }
        }
      : {}
  );
  const getMetaHitProps = (field: ChordSheetMetaField) => (
    onMetaClick
      ? {
          role: 'button' as const,
          tabIndex: 0,
          'data-preview-edit-hit': getMetaEditAnchorKey(field),
          onClick: (event: React.MouseEvent<HTMLElement>) => {
            event.stopPropagation();
            emitMetaClick(event, field);
          },
          onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => {
            if (event.key !== 'Enter' && event.key !== ' ') {
              return;
            }
            event.preventDefault();
            emitMetaClickFromElement(event.currentTarget, field);
          }
        }
      : {}
  );
  const getMetaValueAnchorProps = (field: ChordSheetMetaField) => (
    onMetaClick
      ? { 'data-preview-edit-anchor': getMetaValueAnchorKey(field) }
      : {}
  );

  React.useEffect(() => {
    if (previousPreviewIdentityRef.current === previewIdentity) {
      return;
    }

    previousPreviewIdentityRef.current = previewIdentity;
    setKeepTransitionsSuppressed(true);

    const rafId = window.requestAnimationFrame(() => {
      setKeepTransitionsSuppressed(false);
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [previewIdentity]);

  const capo = song.capo || 0;
  const displayedCurrentKey = normalizeKeySpelling(practiceKey(currentKey, practiceTuning?.semitones ?? 0));
  const baseWrittenKey = transposeFromOriginal ? song.originalKey : displayedCurrentKey;
  const songKeyStates = transposeFromOriginal
    ? getSongKeyStates(song)
    : {
      sectionBaseKeys: song.sections.map(() => baseWrittenKey),
      sectionActiveKeys: song.sections.map(() => baseWrittenKey),
      barBaseKeys: song.sections.map((section) => section.bars.map(() => baseWrittenKey)),
      barActiveKeys: song.sections.map((section) => section.bars.map(() => baseWrittenKey))
    };
  const displayKeyStates = transposeFromOriginal
    ? getSongDisplayKeyStates(song, displayedCurrentKey)
    : songKeyStates;
  const sectionStartKeys = songKeyStates.sectionActiveKeys;
  const modulationSections = transposeFromOriginal ? song.sections : [];
  const writtenMode = song.originalKeyMode ?? 'major';
  const displayMode = currentKeyMode(song);
  const displayedChartKeySequence = getChartKeyNames(modulationSections, displayKeyStates, displayedCurrentKey, displayMode);
  const tempoStates = getSongTempoStates(song);
  const displayTempo = (bpm: number | undefined) => practiceTuning ? practiceTempo(bpm, practiceTuning.tempoRatio) : bpm;
  const baseTempo = displayTempo(song.tempo);
  const tempoLabel = (section: number, bar: number) => {
    const bpm = displayTempo(tempoStates.barTempos[section]?.[bar]);
    return bpm === undefined ? (language === 'zh' ? '回到全曲速度' : 'Restore song tempo') : `♩ = ${bpm}`;
  };
  const metadataKeySequence = showWrittenKeyInMetadata
    ? getChartKeyNames(modulationSections, songKeyStates, baseWrittenKey, writtenMode)
    : displayedChartKeySequence;
  const metadataPlayKeySequence = showWrittenKeyInMetadata && (displayMode !== writtenMode || metadataKeySequence.join('-') !== displayedChartKeySequence.join('-'))
    ? displayedChartKeySequence
    : null;
  const displayedPlayKeySequence = capo > 0
    ? getChartKeyNames(modulationSections, displayKeyStates, displayedCurrentKey, displayMode, capo)
    : [];

  const getFlashColor = (accent: string) => {
    switch (accent) {
      case 'blue': return 'rgba(59, 130, 246, 0.15)';
      case 'rose': return 'rgba(244, 63, 94, 0.15)';
      case 'amber': return 'rgba(245, 158, 11, 0.15)';
      case 'emerald': return 'rgba(16, 185, 129, 0.15)';
      case 'slate': return 'rgba(71, 85, 105, 0.15)';
      default: return 'rgba(99, 102, 241, 0.15)';
    }
  };

  // Flatten all sections into rows
  // Three-line mode deliberately fits fewer rows on each A4 page. The extra
  // vertical room is printable writable space, not an editor-only zoom.
  const barRowCount = song.barRowCount === 1 ? 1 : song.barRowCount === 3 ? 3 : 2;
  const mapSteps = React.useMemo(() => getSongMap(song), [song.songMap, song.sections]);
  const inlineMap = mapSteps.length <= 6;
  const showSongMap = shouldShowSongMap(song);
  const ROWS_PER_PAGE_FIRST = barRowCount === 3 ? 8 : 10;
  const ROWS_PER_PAGE_OTHER = barRowCount === 3 ? 9 : 10;
  const allowAddBar = Boolean(onAddBarClick);
  const allowAddSectionAfter = Boolean(onAddSectionAfterClick);
  // Older drafts can contain orphaned sections left behind by a cancelled
  // section split: no title and either no bars or only completely empty bars.
  // They are not real musical content, but rendering them creates the large
  // blank "+" rows seen between named sections. Keep the currently active one
  // visible while its title editor is open; otherwise omit these stale
  // placeholders from the preview. If the whole song is empty, retain one
  // section so a brand-new song remains editable.
  const previewSectionIndexes = song.sections
    .map((section, sIdx) => ({ section, sIdx }))
    .filter(({ section }) => (
      section.id === activeSectionId
      || Boolean(section.title.trim())
      || section.bars.some((bar) => isClosedBar(bar) || !isBarCompletelyEmpty(bar))
    ))
    .map(({ sIdx }) => sIdx);
  if (previewSectionIndexes.length === 0 && song.sections.length > 0) {
    previewSectionIndexes.push(0);
  }
  const previewSectionIndexSet = new Set(previewSectionIndexes);
  const lastSectionIndex = previewSectionIndexes.at(-1) ?? song.sections.length - 1;
  type PreviewSheetRow = {
    kind: 'music' | 'add-choice' | 'closed-filler';
    sectionTitle: string | null;
    bars: Bar[];
    sIdx: number;
    startBIdx: number;
    splitLastBar?: boolean;
    addSectionAfter?: boolean;
    closedFillerId?: string;
    hasThreeNotationRows: boolean;
    hasLowerNotationRows: boolean;
    hasSectionStartLowerGutter: boolean;
    layoutWeight: number;
    extraRhythmRows?: number;
    extraJianpuRows?: number;
    extraChordPassRows?: number;
    lyricHeight?: number;
    unmetered?: boolean;
  };
  const allRows: PreviewSheetRow[] = [];
  const getRowHasThreeNotationRows = (bars: Bar[]) => bars.some((bar) => {
    if (!bar || !(hasMeaningfulChordContent(bar.chords) || bar.chordSubdivisions?.length || bar.chordPassVariants?.length) || (!bar.rhythm?.trim() && !visibleRhythmVoices(bar.rhythmVoices).length)) return false;
    const effectiveTimeSignature = getBarEffectiveTimeSignature(bar);
    return hasVisiblePreviewRiff(getPreviewRiffNotation(bar.riff, effectiveTimeSignature))
      || visibleJianpuVoices(bar.riffVoices).length > 0;
  });
  const getRowHasLowerNotationRows = (bars: Bar[], startsSection = false, lyrics = false) => bars.some((bar, barIdx) => {
    if (!bar) return false;
    const effectiveTimeSignature = getBarEffectiveTimeSignature(bar);
    return Boolean(
      bar.rhythm?.trim()
      || visibleRhythmVoices(bar.rhythmVoices).length
      || hasVisiblePreviewRiff(getPreviewRiffNotation(bar.riff, effectiveTimeSignature))
      || visibleJianpuVoices(bar.riffVoices).length
      || (!lyrics && getBarDisplayLabel(bar))
      || (startsSection && barIdx === 0 && bar.timeSignature)
    );
  });
  // Empty bars are valid chart content: users intentionally add them before
  // entering chords. Never trim them from the preview or the newly-added bar
  // disappears immediately after clicking "+". Failed *sections* are filtered
  // above, while every bar in a retained section remains visible.
  const visibleSectionBars = song.sections.map((section) => {
    // Section boundaries follow the current arrangement without saving inferred
    // markers into the score. Closed padding and unmetered blocks are not bars.
    const lastBarIndex = lastOpenBarIndex(section);
    const lastBar = section.bars[lastBarIndex];
    if (!lastBar || !hasDoubleBarline(section, lastBarIndex) || lastBar.doubleBar) {
      return section.bars;
    }
    return section.bars.map((bar, index) => index === lastBarIndex ? { ...bar, doubleBar: true } : bar);
  });
  song.sections.forEach((section, sIdx) => {
    if (!previewSectionIndexSet.has(sIdx)) return;
    const sectionBars = visibleSectionBars[sIdx] ?? section.bars;
    const chunks = getScoreRows(sectionBars);
    if (!chunks.length) chunks.push({ start: 0, bars: [], splitLastBar: false });
    for (const [i, chunk] of chunks.entries()) {
      const rowBars = chunk.bars;
      const lyricHeight = !excerpt && rowBars.some((_, offset) => lyricSections[sIdx]?.get(chunk.start + offset)?.text.length === 2)
        ? LYRIC_LINE_HEIGHT : 0;
      const unmetered = hasUnmeteredChords(rowBars[0]);
      const extraRhythmRows = Math.max(0, ...rowBars.map(bar => visibleRhythmVoices(bar.rhythmVoices).length));
      const extraJianpuRows = Math.max(0,
        ...rowBars.map(bar => visibleJianpuVoices(bar.riffVoices).length),
        sIdx === 0 && i === 0 ? visibleJianpuVoices(song.pickup?.riffVoices).length : 0);
      const extraChordPassRows = Math.max(0, ...rowBars.map(bar => bar.chordPassVariants?.length ?? 0));
      const hasThreeNotationRows = getRowHasThreeNotationRows(rowBars);
      const hasLyrics = !excerpt && rowBars.some((_, offset) => lyricSections[sIdx]?.has(chunk.start + offset));
      const hasLowerNotationRows = getRowHasLowerNotationRows(rowBars, i === 0, hasLyrics)
        || Boolean(sIdx === 0 && i === 0 && song.pickup && getPickupDisplay(song.pickup, song.timeSignature).hasContent);
      const hasSectionStartLowerGutter = Boolean(
        barRowCount === 2
        && i === 0
        && section.title.trim()
        && rowBars[0]
        && (rowBars[0].timeSignature || (!hasLyrics && getBarDisplayLabel(rowBars[0])))
      );
      allRows.push({
        kind: 'music',
        sectionTitle: i === 0 ? section.title : null,
        bars: rowBars,
        sIdx,
        startBIdx: chunk.start,
        splitLastBar: chunk.splitLastBar,
        unmetered,
        hasThreeNotationRows,
        hasLowerNotationRows,
        hasSectionStartLowerGutter,
        extraRhythmRows,
        extraJianpuRows,
        extraChordPassRows,
        lyricHeight,
        layoutWeight: unmetered ? Math.max(1.2, (rowBars[0].unmeteredChordLines?.length ?? 0) * 0.45 + 0.65) : extraChordPassRows * 0.55 + extraRhythmRows * 0.5 + extraJianpuRows * 0.5 + (barRowCount === 3
          ? 1
          : barRowCount === 1
            ? hasThreeNotationRows
              ? 2.2
              : hasLowerNotationRows
                ? 1.55
                : 1
            : hasThreeNotationRows
              ? 1.45
              : 1)
      });
      }
  });

  const finalSection = song.sections[lastSectionIndex];
  const finalVisibleBars = visibleSectionBars[lastSectionIndex] ?? finalSection?.bars ?? [];
  const sectionBarOffsets: number[] = [];
  let accumulatedBarCount = 0;
  song.sections.forEach((section, index) => {
    sectionBarOffsets.push(accumulatedBarCount);
    if (!previewSectionIndexSet.has(index)) return;
    accumulatedBarCount += (visibleSectionBars[index] ?? section.bars).filter(bar => !hasUnmeteredChords(bar) && !isClosedBar(bar)).length;
  });
  const barNumberMode = song.barNumberMode ?? 'none';
  const previewJianpuScale = 0.86;
  const riffLanePaddingXClass = 'px-1';
  const previewBottomLaneClass = 'h-[18px] flex items-center overflow-visible';
  const notationLaneHitClass = 'before:absolute before:left-0 before:right-0 before:-top-2 before:-bottom-2 before:content-[""]';

  const singleLineBlankHeight = 34;
  const getNotationRowHeight = (row: PreviewSheetRow) => Math.max(
    row.bars.some(bar => bar?.chordTimingUnspecified) ? row.hasThreeNotationRows ? 120 : row.hasLowerNotationRows ? 90 : 50 : 0,
    row.hasThreeNotationRows ? 94 : barRowCount === 1 ? row.hasLowerNotationRows ? 58 : singleLineBlankHeight : 68
  ) + (row.extraRhythmRows ?? 0) * 22 + (row.extraJianpuRows ?? 0) * 24 + (row.extraChordPassRows ?? 0) * 36;
  // A4 at 794 × 1123: reserve padding, header and footer before fitting rows.
  // A single-line row and its gap must both fit, including on continuation pages.
  const getPageMusicHeight = (pageIndex: number) => pageIndex === 0 ? 900 : 940;
  const singleLineMinGap = 16;
  const getSingleLineRowHeight = (row: PreviewSheetRow) => {
    if (row.kind === 'closed-filler') return 0;
    if (!row.unmetered) return getNotationRowHeight(row);
    const block = row.bars[0];
    const sectionStart = row.startBIdx === 0 ? song.sections[row.sIdx] : undefined;
    const labels = [
      hasTempoEvent(block) || (sectionStart && hasTempoEvent(sectionStart)),
      block.chordKeyUnspecified,
      block.keyChangeTo || sectionStart?.keyChangeTo
    ].filter(Boolean).length;
    // 16px block padding, a 15px heading, and an 8px gap before each line or label.
    return 31 + (block.unmeteredChordLines?.length ?? 0) * 36 + labels * 23 + (block.annotation ? 15 : 0);
  };
  const getSingleLineRowsHeight = (rows: PreviewSheetRow[]) => rows.reduce((height, row) => height + getSingleLineRowHeight(row), 0);
  const singleLineSpaceLeft = (rows: PreviewSheetRow[], pageIndex: number) => getPageMusicHeight(pageIndex)
    - getSingleLineRowsHeight(rows) - Math.max(0, rows.length - 1) * singleLineMinGap;
  const singleLineBlankRows = (rows: PreviewSheetRow[], pageIndex: number) =>
    Math.floor(singleLineSpaceLeft(rows, pageIndex) / (singleLineBlankHeight + singleLineMinGap));
  const canFitTwoLineRows = (rows: PreviewSheetRow[]) => barRowCount === 2
    && rows.every(row => row.kind !== 'closed-filler' && !row.unmetered && !row.bars.some(bar => bar.chordTimingUnspecified));
  const lyricSpace = (rows: PreviewSheetRow[]) => rows.reduce((sum, row) => sum + (row.lyricHeight ?? 0), 0);
  const fitsPage = (rows: PreviewSheetRow[], pageIndex: number) => barRowCount === 1
    ? singleLineSpaceLeft(rows, pageIndex) >= lyricSpace(rows)
    : canFitTwoLineRows(rows)
    ? rows.length <= 10 && rows.reduce((sum, row) => sum + getNotationRowHeight(row), 0) + Math.max(0, rows.length - 1) * 20 + lyricSpace(rows) <= getPageMusicHeight(pageIndex)
    : rows.reduce((sum, row) => sum + row.layoutWeight, 0) + lyricSpace(rows) / 90 <= (pageIndex === 0 ? ROWS_PER_PAGE_FIRST : ROWS_PER_PAGE_OTHER);
  const getPageRowGap = (rows: PreviewSheetRow[], pageIndex: number) => canFitTwoLineRows(rows) && rows.length > 1
    ? Math.max(20, Math.min(32, Math.floor((getPageMusicHeight(pageIndex) - rows.reduce((sum, row) => sum + getNotationRowHeight(row), 0)) / (rows.length - 1) / 4) * 4))
    : null;

  const pages: PreviewSheetRow[][] = [];
  let activePageRows: PreviewSheetRow[] = [];
  let activePageWeight = 0;
  let activePageCapacity = ROWS_PER_PAGE_FIRST;

  allRows.forEach((row, rowIndex) => {
    const rowWeight = row.layoutWeight || 1;
    const nextRow = allRows[rowIndex + 1];
    const startsContinuingSection = row.kind === 'music'
      && row.startBIdx === 0
      && nextRow?.kind === 'music'
      && nextRow.sIdx === row.sIdx;
    const wouldOrphanSectionStart = startsContinuingSection
      && activePageRows.length > 0
      && !fitsPage([...activePageRows, row, nextRow], pages.length);
    if (wouldOrphanSectionStart) {
      const remainingPageWeight = barRowCount === 1
        ? singleLineBlankRows(activePageRows, pages.length)
        : activePageCapacity - activePageWeight;
      if (remainingPageWeight > 0) {
        const previousRow = activePageRows.at(-1);
        activePageRows.push({
          kind: 'closed-filler',
          sectionTitle: null,
          bars: [],
          sIdx: previousRow?.sIdx ?? row.sIdx,
          startBIdx: (previousRow?.startBIdx ?? 0) + (previousRow?.bars.length ?? 0),
          closedFillerId: `closed-${row.sIdx}-${row.startBIdx}`,
          hasThreeNotationRows: false,
          hasLowerNotationRows: false,
          hasSectionStartLowerGutter: false,
          layoutWeight: remainingPageWeight
        });
      }
      pages.push(activePageRows);
      activePageRows = [];
      activePageWeight = 0;
      activePageCapacity = ROWS_PER_PAGE_OTHER;
    }
    if (activePageRows.length > 0 && !fitsPage([...activePageRows, row], pages.length)) {
      pages.push(activePageRows);
      activePageRows = [];
      activePageWeight = 0;
      activePageCapacity = ROWS_PER_PAGE_OTHER;
    }
    activePageRows.push(row);
    activePageWeight += rowWeight;
  });
  if (activePageRows.length > 0) {
    pages.push(activePageRows);
  }

  // Add editor controls only after music pagination, using the actual room
  // left after section-start moves and weighted notation rows. A choice row
  // must never create an otherwise empty printable page.
  const finalMusicRow = allRows.at(-1);
  const finalRowIsFull = Boolean(finalMusicRow?.unmetered || finalMusicRow?.splitLastBar || finalMusicRow?.bars.length === 4);
  const addChoiceRow: PreviewSheetRow = {
      kind: 'add-choice',
      sectionTitle: null,
      bars: [],
      sIdx: lastSectionIndex,
      startBIdx: finalVisibleBars.length,
      addSectionAfter: true,
      hasThreeNotationRows: false,
      hasLowerNotationRows: false,
      hasSectionStartLowerGutter: false,
      layoutWeight: 1
  };
  if ((allowAddBar || allowAddSectionAfter) && finalSection && finalSection.bars.length > 0
    && activePageRows.length > 0 && fitsPage([...activePageRows, addChoiceRow], pages.length - 1)) {
    activePageRows.push(addChoiceRow);
  }

  // Ensure at least one page
  if (pages.length === 0) pages.push([]);

  const { versionGroups, translator } = getSongDisplayCredits(song);
  const isShuffle = song.shuffle ?? song.groove?.trim().toLowerCase() === 'shuffle';
  const creditLine = [...versionGroups, translator].filter(Boolean).join(' ｜ ');
  const hasCredits = Boolean(creditLine);

  // The preview scales and centers this paper. Layout projection or CSS
  // geometry transitions on its rows animate those ancestor measurements,
  // making chords and barlines drift inside otherwise stationary paper.
  return (
    <ChordFitScope data-chord-sheet data-sheet-editing={previewEditing ? '' : undefined} className="flex flex-col gap-8 print:gap-0">
      {sectionDrag && typeof document !== 'undefined' && createPortal(
        <div
          data-preview-section-drag-ghost
          className="pointer-events-none fixed z-[6000] max-w-48 -translate-x-1/2 -translate-y-[calc(100%+14px)] rounded-xl border border-indigo-300 bg-white/95 px-3 py-2 text-sm font-black text-indigo-800 shadow-[0_14px_34px_rgba(30,41,59,0.26)] backdrop-blur"
          style={{ left: sectionDrag.clientX, top: sectionDrag.clientY }}
        >
          {sectionDrag.title.trim() || (language === 'zh' ? '未命名段落' : 'Untitled section')}
        </div>,
        document.body
      )}
      {pages.map((pageRows, pIdx) => {
        if (excerpt) {
          pageRows = pageRows.filter(row => row.kind === 'music' && row.sIdx === excerpt.sectionIndex
            && excerpt.barIndex >= row.startBIdx && excerpt.barIndex < row.startBIdx + row.bars.length);
          if (!pageRows.length) return null;
        }
        const currentSectionRow = pageRows.find((row) => row.sectionTitle) ?? pageRows[0] ?? null;
        const currentSectionIndex = currentSectionRow ? currentSectionRow.sIdx + 1 : 0;
        const currentSectionTitle = currentSectionRow?.sectionTitle ?? song.sections[currentSectionRow?.sIdx ?? 0]?.title ?? '';
        const extraHeight = lyricSpace(pageRows);
        const blankRows = excerpt || pIdx !== pages.length - 1 ? 0 : Math.max(0, Math.floor(barRowCount === 1
          ? singleLineBlankRows(pageRows, pIdx)
          : (pIdx === 0 ? ROWS_PER_PAGE_FIRST : ROWS_PER_PAGE_OTHER) - pageRows.reduce((sum, row) => sum + row.layoutWeight, 0)));
        // Reserve the original flex allocation for every ordinary bar. Spend
        // trailing blank paper first and omit only the displaced blank lines.
        const blankAllowance = barRowCount === 1 ? singleLineBlankHeight + singleLineMinGap : 88;
        const reclaimedSpace = Math.min(extraHeight, blankRows * blankAllowance);
        const displacedBlanks = Math.ceil(reclaimedSpace / blankAllowance);
        const gapCount = pageRows.length + blankRows - 1;
        const pageRowGap = getPageRowGap(pageRows, pIdx);
        const rowGap = barRowCount === 1 && !excerpt && gapCount > 0
          ? `clamp(0px, calc((100% - ${getSingleLineRowsHeight(pageRows) + blankRows * singleLineBlankHeight + extraHeight}px) / ${gapCount}), var(--sheet-row-gap))`
          : pageRowGap === null ? undefined : `min(var(--sheet-row-gap), ${pageRowGap}px)`;

        const credits = (hasCredits || onMetaClick) && (
          <span {...getMetaAnchorProps('credits')} title={creditLine || undefined}
            aria-label={hasCredits ? undefined : (language === 'zh' ? '編輯版本與翻譯' : 'Edit version and translation')}
            className={`text-xs font-semibold leading-tight whitespace-nowrap text-gray-800 ${showSongMap ? (hasCredits ? 'ml-3 border-l border-gray-300 pl-5' : 'w-4 h-4') : 'absolute left-0 top-[38px] max-w-[48%] overflow-hidden text-ellipsis'} ${onMetaClick ? 'cursor-text' : ''}`}>
            {creditLine}
          </span>
        );
        const mapHeader = !excerpt && <ChartSongMap key={previewIdentity ?? song.title}
          infoAnchor={pIdx === 0 ? getMetaEditAnchorKey('metadata') : getMetaEditAnchorKey('metadata') + '|page-' + pIdx}
          onInfo={onMetaClick || onSongSettings ? element => emitMetaClickFromElement(element, 'metadata') : undefined}
          visible={showSongMap} steps={mapSteps} firstPage={pIdx === 0} inline={inlineMap} editor={songMapEditor} language={language} title={song.title} />;
        // Obvious top-of-page "page x of n" marker, only when the song spans more
        // than one page — a clear performance cue so it's hard to lose your place.
        const isMultiPage = showPageBadges && pages.length > 1;
        const pageBadge = isMultiPage ? (
          <div
            className="shrink-0 inline-flex items-baseline gap-1 rounded-lg border-2 border-emerald-500 bg-white px-2.5 py-1 leading-none shadow-sm"
            aria-label={language === 'zh' ? `第 ${pIdx + 1} 頁，共 ${pages.length} 頁` : `Page ${pIdx + 1} of ${pages.length}`}
          >
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-500">
              {language === 'zh' ? '頁' : 'P'}
            </span>
            <span className="text-lg font-extrabold tabular-nums text-emerald-700">{pIdx + 1}</span>
            <span className="text-sm font-bold text-gray-300">/</span>
            <span className="text-sm font-bold tabular-nums text-gray-400">{pages.length}</span>
          </div>
        ) : null;

        return (
        <div
          key={pIdx}
          data-print-page={excerpt ? undefined : true}
          data-sheet-bar-row-count={barRowCount}
          data-export-page-index={pIdx + 1}
          data-export-page-total={pages.length}
          data-export-song-title={song.title}
          data-export-section-index={currentSectionIndex}
          data-export-section-title={currentSectionTitle}
          data-score-excerpt={excerpt ? true : undefined}
          className={excerpt ? 'font-sans text-gray-900 w-full flex flex-col relative' : 'bg-white p-6 sm:p-8 shadow-lg border border-gray-100 mx-auto font-sans text-gray-900 w-full max-w-[794px] h-[1123px] flex flex-col overflow-hidden relative'}
        >
          {/* Header - Only on first page */}
          {!excerpt && (pIdx === 0 ? (
            <div className={`shrink-0 mb-4 border-b-2 border-gray-900 pb-2 ${showSongMap ? 'score-heading' : ''}`}>
              <div className={showSongMap ? 'sheet-first-heading relative grid min-w-0 items-center' : 'min-w-0 relative'}>
                <div className="col-span-full row-start-1 flex items-start gap-3">
                  <AutoShrink className="mb-0 min-w-0 flex-1">
                    <h1 className="text-3xl font-bold tracking-tight">
                      <span {...getMetaAnchorProps('title')} className={onMetaClick ? 'cursor-text' : undefined}>
                        <SongTitle title={pendingTitle ?? song.title} number={setlistSongNumber}/>
                        {pendingTitle && <span data-sheet-print-only className="song-title-subtitle">{song.title.slice(pendingTitle.length)}</span>}
                      </span>
                      {pendingTitle && onReviewEdit && previewIdentity && <label className="sheet-review-check print:hidden"
                        data-preview-edit-ui data-preview-suppress-pan="true">
                        <input type="checkbox" name="complete-song-review" checked={false}
                          aria-label={language === 'zh' ? '待人工，勾選以完成人工覆核' : 'Needs review, mark song review complete'}
                          onChange={event => {
                            const titleAnchor = event.currentTarget.closest('h1')?.querySelector<HTMLElement>('[data-preview-edit-anchor]');
                            onReviewEdit(previewIdentity, { kind: 'complete', title: song.title });
                            titleAnchor?.focus({ preventScroll: true });
                          }} />
                        {language === 'zh' ? '待人工' : 'Needs review'}
                      </label>}
                    </h1>
                  </AutoShrink>
                  {pageBadge}
                </div>
                {mapHeader}
                {!showSongMap && credits}
                <AutoShrink className={`sheet-first-meta col-span-full row-start-2 min-w-0 overflow-visible ${showSongMap ? '' : 'mt-4.5'}`}>
                  <div className={`flex items-center gap-3 text-xs ${showSongMap ? 'font-semibold text-gray-700 tracking-wide' : 'font-medium text-gray-500 tracking-widest'}`} style={{ fontFamily: chordFontFamily }}>
                    {metadataPlayKeySequence ? (
                      <div
                        {...getMetaHitProps('performanceKey')}
                        className={`shrink-0 -mx-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold tracking-[0.12em] text-emerald-700 ${onMetaClick ? 'cursor-pointer transition-shadow hover:shadow-[0_0_0_2px_rgba(5,150,105,0.22)] focus-visible:outline-none focus-visible:shadow-[0_0_0_2px_rgba(5,150,105,0.4)]' : ''}`}
                      >
                        <span>{copy.performanceKey} - </span>
                        <span
                          {...getMetaValueAnchorProps('performanceKey')}
                          className="text-emerald-900"
                        >
                          <FormattedKeySequence
                            keys={metadataPlayKeySequence}
                            nashvilleFontFamily={nashvilleFontFamily}
                            chordFontFamily={chordFontFamily}
                          />
                        </span>
                      </div>
                    ) : (
                      <div
                        {...getMetaHitProps('key')}
                        className={`shrink-0 -mx-1 rounded-sm px-1 py-0.5 ${onMetaClick ? 'cursor-pointer transition-shadow hover:shadow-[0_0_0_2px_rgba(99,102,241,0.22)] focus-visible:outline-none focus-visible:shadow-[0_0_0_2px_rgba(99,102,241,0.4)]' : ''}`}
                      >
                        <span>{copy.key} - </span>
                        <span
                          {...getMetaValueAnchorProps('key')}
                          className="text-gray-900 font-bold"
                        >
                          <FormattedKeySequence
                            keys={metadataKeySequence}
                            nashvilleFontFamily={nashvilleFontFamily}
                            chordFontFamily={chordFontFamily}
                          />
                        </span>
                      </div>
                    )}
                    {song.originalKeyUnspecified ? (
                      <span data-source-key-unconfirmed className="shrink-0 text-[10px] tracking-normal text-amber-700">
                        {language === 'zh' ? '原調未定' : 'Original key unconfirmed'}
                      </span>
                    ) : null}
                    {capo > 0 && (
                      <>
                        <span className="text-gray-400">|</span>
                        <div
                          {...getMetaAnchorProps('capo')}
                          data-sheet-capo
                          className={`flex items-center gap-1.5 shrink-0 ${onMetaClick ? 'cursor-pointer rounded-sm transition-shadow hover:shadow-[0_0_0_2px_rgba(99,102,241,0.28)]' : ''}`}
                        >
                          <span className="text-indigo-600 font-semibold">Capo {capo}</span>
                          <span className="text-gray-400 font-medium">(<FormattedKeySequence keys={displayedPlayKeySequence} nashvilleFontFamily={nashvilleFontFamily} chordFontFamily={chordFontFamily} />)</span>
                        </div>
                      </>
                    )}
                    {typeof baseTempo === 'number' && (
                      <>
                        <span className="text-gray-400">|</span>
                        <div
                          {...getMetaHitProps('tempo')}
                          className={`shrink-0 -mx-1 rounded-sm px-1 py-0.5 ${onMetaClick ? 'cursor-text transition-shadow hover:shadow-[0_0_0_2px_rgba(99,102,241,0.22)] focus-visible:outline-none focus-visible:shadow-[0_0_0_2px_rgba(99,102,241,0.4)]' : ''}`}
                        >
                          <span>{copy.editor.tempo} - </span>
                          <span
                            {...getMetaValueAnchorProps('tempo')}
                            className="text-gray-900 font-bold"
                          >
                            {baseTempo}
                          </span>
                        </div>
                      </>
                    )}
                    <span className="text-gray-400">|</span>
                    <div className="shrink-0 flex items-center gap-2">
                      <span
                        {...getMetaHitProps('timeSignature')}
                        className={`-mx-1 rounded-sm px-1 py-0.5 ${onMetaClick ? 'cursor-text transition-shadow hover:shadow-[0_0_0_2px_rgba(99,102,241,0.22)] focus-visible:outline-none focus-visible:shadow-[0_0_0_2px_rgba(99,102,241,0.4)]' : ''}`}
                      >
                        <span>{copy.editor.timeSignature} - </span>
                        <span
                          {...getMetaValueAnchorProps('timeSignature')}
                          className="text-gray-900 font-bold"
                        >
                          {song.timeSignatureUnspecified ? (language === 'zh' ? '未標' : 'Unspecified') : song.timeSignature}
                        </span>
                      </span>
                      {song.showAbsoluteJianpu && (
                        <>
                          <span className="text-gray-400">|</span>
                          <span className="text-gray-900 font-bold">{copy.fixedDoMode}</span>
                        </>
                      )}
                      {isShuffle && (
                        <>
                          <span className="text-gray-400">|</span>
                          <span
                            {...getMetaAnchorProps('groove')}
                            className={`inline-flex ${onMetaClick ? 'cursor-pointer rounded-sm transition-shadow hover:shadow-[0_0_0_2px_rgba(99,102,241,0.28)]' : ''}`}
                          >
                            <ShuffleSymbol className="self-center -translate-y-[3px]" />
                          </span>
                        </>
                      )}
                    </div>
                    {showSongMap && credits}
                  </div>
                </AutoShrink>
              </div>
            </div>
          ) : (
            <div data-sheet-continuation-header className={`shrink-0 flex ${showSongMap ? 'justify-between' : 'justify-end'} items-center gap-3 mb-4 border-b border-gray-200 pb-2`}>
              {showSongMap && mapHeader}
              {pageBadge}
            </div>
          ))}

          {/* Content Area */}
          <div
            data-sheet-content-area
            className={`flex-1 flex flex-col min-h-0 w-full ${barRowCount === 1 ? 'gap-y-4 sm:gap-y-5 [--sheet-row-gap:16px] sm:[--sheet-row-gap:20px]' : 'gap-y-6 sm:gap-y-8 [--sheet-row-gap:24px] sm:[--sheet-row-gap:32px]'}`}
            style={{ rowGap }}
          >
            {pageRows.map((row, rIdx) => {
              const section = song.sections[row.sIdx];
              if (row.unmetered) {
                const block = row.bars[0];
                let nextChordIndex = 0;
                const orderedLines = block.unmeteredChordLines!.map(line => line.map(chord => ({ chord, index: nextChordIndex++ })));
                const writtenKey = songKeyStates.barActiveKeys[row.sIdx]?.[row.startBIdx] ?? songKeyStates.sectionActiveKeys[row.sIdx] ?? song.originalKey;
                const playKey = getPlayKey(displayKeyStates.barActiveKeys[row.sIdx]?.[row.startBIdx] ?? displayKeyStates.sectionActiveKeys[row.sIdx] ?? displayedCurrentKey, capo);
                const offset = getTransposeOffset(writtenKey, playKey);
                return <div key={`unmetered-${row.sIdx}-${block.id || row.startBIdx}`} data-audition-chart={onElementClick || readerAudition ? previewIdentity : undefined} data-audition-section={section?.id} data-audition-bar={block.id} data-audition-section-index={readerAudition ? row.sIdx : undefined} data-audition-bar-index={readerAudition ? row.startBIdx : undefined} data-unmetered-chord-block={block.id} data-preview-layout-weight={row.layoutWeight} className="flex w-full min-w-0 gap-2 py-1" style={{ flexGrow: row.layoutWeight }}>
                  <div className="w-16 shrink-0 pt-1 text-xs font-bold sm:w-20">
                    {row.sectionTitle && (onElementClick ? <button type="button" aria-label={language==='zh'?`開啟段落操作 ${row.sectionTitle}`:`Section actions ${row.sectionTitle}`} data-preview-edit-anchor={`${previewIdentity || 'preview'}|${section?.id || row.sIdx}|section|sectionName|title`} className="rounded px-1 py-0.5 text-left hover:bg-slate-100" onClick={event=>emitElementClick(event,row.sIdx,-1,'sectionName')}>{row.sectionTitle}</button> : row.sectionTitle)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div role={onElementClick ? 'button' : undefined} tabIndex={onElementClick ? 0 : undefined} data-preview-edit-anchor={`${previewIdentity || 'preview'}|${section?.id || row.sIdx}|${block.id || row.startBIdx}|chords|all`} className="min-w-0 space-y-2 rounded-lg p-1 text-left hover:bg-slate-50" onClick={event=>emitElementClick(event,row.sIdx,row.startBIdx,'chords')} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();event.currentTarget.click()}}} onContextMenu={event=>emitPreviewBarContextMenu(event,section?.id,block.id)}>
                      <div className="text-[10px] font-semibold text-amber-700">{language==='zh'?'和弦順序・拍位待核':'Chord order · timing unspecified'}</div>
                      {(hasTempoEvent(block) || (row.startBIdx === 0 && hasTempoEvent(section))) && <div data-tempo-event={block.id} className="text-[10px] font-bold">{tempoLabel(row.sIdx, row.startBIdx)}</div>}
                      {block.chordKeyUnspecified && <div data-chord-key-unspecified={block.id} className="text-[10px] text-amber-800">{language==='zh'?'調性未標 · 原譜級數':'Key unspecified · source degrees'}</div>}
                      {(block.keyChangeTo || (row.startBIdx === 0 && section?.keyChangeTo)) && <div data-unmetered-key-change className="text-xs font-bold text-amber-800">{language==='zh'?'轉調':'Key change'} · {playKey}</div>}
                      {orderedLines.map((line,lineIndex)=><div key={lineIndex} data-unmetered-chord-line className="flex min-w-0 flex-wrap items-end gap-x-4 gap-y-2 leading-7">
                        {line.map(({chord,index})=><span key={index} data-audition-edit-target={onElementClick ? true : undefined} data-unmetered-chord data-audition-token={index} className="inline-flex min-w-0 text-lg"><FormattedChord chordString={block.chordKeyUnspecified?chord:getDisplayedChordString(chord,offset,playKey,song.showNashvilleNumbers,false,writtenKey)} compactModifier nashvilleFontFamily={nashvilleFontFamily} chordFontFamily={chordFontFamily}/></span>)}
                      </div>)}
                    </div>
                    {block.annotation && <details className="px-1 text-[10px] text-slate-500 print:hidden"><summary className="cursor-pointer">{language==='zh'?'原譜註記':'Source notes'}</summary><p className="whitespace-pre-wrap">{block.annotation}</p></details>}
                  </div>
                </div>;
              }
              if (row.kind === 'closed-filler') {
                return (
                  <div
                    key={row.closedFillerId || `closed-${pIdx}-${rIdx}`}
                    data-preview-closed-page-row
                    data-preview-layout-weight={row.layoutWeight}
                    className="relative flex w-full min-h-0 flex-1 rounded-lg"
                    style={{ flexGrow: row.layoutWeight || 1 }}
                  >
                    <div data-preview-bar-gutter className="relative w-16 sm:w-20 [--bar-gutter-width:64px] sm:[--bar-gutter-width:80px] shrink-0"
                      style={{ width: 'var(--pickup-gutter-width, var(--bar-gutter-width))' }} />
                    <div
                      data-preview-invisible-page-spacer
                      className="flex-1 min-h-0"
                    />
                  </div>
                );
              }
              const measureColumns = row.splitLastBar ? 5 : 4;
              const sectionWrittenKey = sectionStartKeys[row.sIdx] || song.originalKey;
              const sectionCurrentKey = displayKeyStates.sectionActiveKeys[row.sIdx] ?? displayedCurrentKey;
              const sectionPlayKey = getPlayKey(sectionCurrentKey, capo);
              const colors = getSectionColor(section?.title || '', true);
              const activeTone = getSectionActiveTone(colors.accent);
              const isHighlighted = highlightedSectionIds.includes(section?.id || '');
              const isActiveSection = Boolean(section?.id) && section.id === activeSectionId;
              const pickup = row.sIdx === 0 && row.startBIdx === 0 ? song.pickup : undefined;
              const hasPickupDisplay = Boolean(pickup && getPickupDisplay(pickup, song.timeSignature).hasContent);
              // Keep a melody that starts the line on the same baseline through
              // a later drum fill. Rhythm-led and fully paired lines keep their order.
              const notationLead = row.bars.find(bar => bar && !isClosedBar(bar) && (
                bar.rhythm?.trim() || visibleRhythmVoices(bar.rhythmVoices).length
                || hasVisiblePreviewRiff(getPreviewRiffNotation(bar.riff, getBarEffectiveTimeSignature(bar)))
                || visibleJianpuVoices(bar.riffVoices).length
              ));
              const melodyFirst = notationLead && !notationLead.rhythm?.trim() && !visibleRhythmVoices(notationLead.rhythmVoices).length;
              const isPickupActive = Boolean(row.sIdx === 0 && row.startBIdx === 0 && resolvedActiveNotationTarget?.sectionId === PICKUP_EDITOR_SECTION_ID);
              const sectionStartBar = row.startBIdx === 0 ? row.bars[0] : undefined;
              const sectionStartBarLabel = getBarDisplayLabel(sectionStartBar);
              const sectionStartEffectiveTimeSignature = getBarEffectiveTimeSignatureByIndex(row.sIdx, row.startBIdx, sectionStartBar);
              const sectionStartHasRhythm = Boolean(sectionStartBar?.rhythm?.trim() || visibleRhythmVoices(sectionStartBar?.rhythmVoices).length);
              const sectionStartHasRiff = hasVisiblePreviewRiff(getPreviewRiffNotation(sectionStartBar?.riff, sectionStartEffectiveTimeSignature))
                || visibleJianpuVoices(sectionStartBar?.riffVoices).length > 0;
              const sectionStartHasChords = Boolean(sectionStartBar && (hasMeaningfulChordContent(sectionStartBar.chords) || sectionStartBar.chordSubdivisions?.length || sectionStartBar.chordPassVariants?.length));
              const sectionStartLowerTop = compactNotationTop(sectionStartBar);
              const sectionStartRhythmHeight = 18 + visibleRhythmVoices(sectionStartBar?.rhythmVoices).length * 22;
              const sectionStartDefaultLabelLane: BarLabelLane = sectionStartHasRhythm && sectionStartHasRiff && (!sectionStartBar?.timeSignature || sectionStartBar.partialMeasure) ? 'rhythm' : 'riff';
              const sectionStartLabelLane: BarLabelLane = sectionStartBar?.labelLane === 'rhythm'
                ? 'rhythm'
                : sectionStartBar?.labelLane === 'riff'
                  ? 'riff'
                  : sectionStartDefaultLabelLane;
              const canDragSectionStartLabelLane = Boolean(
                onBarLabelLaneChange
                && barRowCount === 3
                && sectionStartBar
                && (sectionStartHasRhythm || sectionStartHasRiff)
                && sectionStartBarLabel
              );
              const sectionStartTimeSignature = sectionStartBar?.timeSignature && !sectionStartBar.partialMeasure
                ? splitDisplayTimeSignature(sectionStartEffectiveTimeSignature)
                : null;
              const showSectionStartGutterTimeSignature = Boolean(
                row.kind === 'music'
                && row.startBIdx === 0
                && section?.title.trim()
                && sectionStartBar
                && !hasPickupDisplay
                && sectionStartTimeSignature
              );
              const showSectionStartGutterLabel = Boolean(
                row.kind === 'music'
                && row.startBIdx === 0
                && section?.title.trim()
                && sectionStartBar
                && !hasPickupDisplay
                && sectionStartBarLabel
              );
              const showSectionStartLowerGutter = showSectionStartGutterLabel || showSectionStartGutterTimeSignature;
              const compactSectionStartLowerGutter = Boolean(barRowCount === 2 && sectionStartTimeSignature);
              const alignSectionStartGutterLabelWithRhythmLane = Boolean(
                barRowCount === 3
                && sectionStartLabelLane === 'rhythm'
                && sectionStartHasRhythm
                && sectionStartHasRiff
                && !sectionStartTimeSignature
              );
              const renderSectionStartGutterLabel = () => (
                <div
                  data-preview-section-gutter-label
                  data-preview-bar-label
                  data-preview-label-lane={sectionStartLabelLane}
                  data-preview-suppress-pan={canDragSectionStartLabelLane ? true : undefined}
                  className={`flex ${compactSectionStartLowerGutter ? 'h-[13px]' : 'h-[14px]'} min-w-0 max-w-full select-none items-center justify-center rounded-sm border border-black bg-gray-300/70 px-1 mix-blend-multiply leading-none transition-colors ${
                    onElementClick ? 'cursor-pointer hover:bg-indigo-200/70' : ''
                  } ${canDragSectionStartLabelLane ? 'active:cursor-grabbing sm:cursor-grab' : ''}`}
                  style={canDragSectionStartLabelLane ? { WebkitUserSelect: 'none', userSelect: 'none' } : undefined}
                  title={canDragSectionStartLabelLane ? getLabelLaneDragTitle(language) : undefined}
                  onMouseDown={canDragSectionStartLabelLane ? (event) => event.stopPropagation() : undefined}
                  onPointerDown={canDragSectionStartLabelLane ? (event) => handleLabelLanePointerDown(event, row.sIdx, 0, sectionStartLabelLane) : undefined}
                  onPointerMove={canDragSectionStartLabelLane ? handleLabelLanePointerMove : undefined}
                  onPointerUp={canDragSectionStartLabelLane ? finishLabelLaneDrag : undefined}
                  onPointerCancel={canDragSectionStartLabelLane ? cancelLabelLaneDrag : undefined}
                  onClick={onElementClick ? (event) => {
                    if (suppressLabelLaneClickRef.current) {
                      suppressLabelLaneClickRef.current = false;
                      event.preventDefault();
                      event.stopPropagation();
                      return;
                    }
                    event.stopPropagation();
                    emitElementClick(event, row.sIdx, 0, 'label');
                  } : undefined}
                >
                  <AutoShrink align="center" minScale={0.64} className="h-full items-center overflow-visible">
                    <span className="inline-flex -translate-y-[1.5px] items-center justify-center whitespace-nowrap text-[8px] font-bold uppercase leading-none text-black">
                      {sectionStartBarLabel}
                    </span>
                  </AutoShrink>
                </div>
              );

              // One-/two-line rows keep notation near their chords on sparse
              // pages. Three-line rows share the available height, regardless
              // of whether a row contains a melody or only chords. Extra voices
              // still reserve their own space instead of stretching other rows.
              const notationRowHeight = getNotationRowHeight(row);
              const constrainNotationHeight = barRowCount !== 3 || Boolean(
                row.hasLowerNotationRows
                && (row.extraRhythmRows || row.extraJianpuRows || row.extraChordPassRows)
              );
              const lyricMeasures = row.kind === 'music' && !excerpt ? lyricSections[row.sIdx] : null;
              const hasLyrics = row.bars.some((_, i) => lyricMeasures?.has(row.startBIdx + i));
              const lyricBelow = barRowCount === 1 || row.hasLowerNotationRows || !!row.extraChordPassRows
                || !!row.hasSectionStartLowerGutter || row.bars.some(bar => bar.chordTimingUnspecified);
              const rowPickup = lyricMeasures && row.bars.map((_, i) => lyricMeasures.get(row.startBIdx + i)?.pickup).find(p => p?.some(Boolean));

              return (
                <div
                  key={`${row.sIdx}-${section?.id || 'section'}-${row.kind}-${row.startBIdx}`}
                  data-preview-section-id={section?.id || ''}
                  data-preview-add-choice-row={row.kind === 'add-choice' ? 'true' : undefined}
                  data-preview-only-control={row.kind === 'add-choice' ? 'true' : undefined}
                  data-preview-row-three-notation-rows={row.hasThreeNotationRows ? true : undefined}
                  data-preview-row-lower-notation-rows={row.hasLowerNotationRows ? true : undefined}
                  data-preview-compact-notation-row={row.kind === 'music' && row.hasLowerNotationRows ? true : undefined}
                  data-preview-section-start-lower-gutter={row.hasSectionStartLowerGutter ? true : undefined}
                  data-preview-layout-weight={row.layoutWeight}
                  data-chart-double-lyrics={row.lyricHeight || undefined}
                  data-chart-lyric-row={hasLyrics || undefined}
                  data-preview-section-drop-target={row.startBIdx === 0 ? section?.id || '' : undefined}
                  style={{
                    ...(row.lyricHeight ? { flexBasis: row.lyricHeight, minHeight: (row.hasThreeNotationRows ? 94 : row.hasLowerNotationRows ? 68 : barRowCount === 1 ? 34 : 56) + row.lyricHeight } : {}),
                    ...(row.kind === 'music' && constrainNotationHeight && !row.unmetered && !row.bars.some(bar => bar.chordTimingUnspecified) ? { maxHeight: notationRowHeight + (row.lyricHeight ?? 0) } : {}),
                    ...(row.extraRhythmRows || row.extraJianpuRows || row.extraChordPassRows || row.bars.some(bar=>bar?.chordTimingUnspecified) ? {
                    minHeight: notationRowHeight + (row.lyricHeight ?? 0),
                    flexGrow: row.layoutWeight
                  } : {}),
                    backgroundColor: isHighlighted
                      ? getFlashColor(colors.accent)
                      : isActiveSection
                        ? activeTone.fill
                        : 'rgba(255, 255, 255, 0)',
                    boxShadow: isActiveSection ? `inset 0 0 0 2px ${activeTone.stroke}` : 'inset 0 0 0 0 rgba(0, 0, 0, 0)',
                    transition: suppressSectionTransitions
                      ? 'none'
                      : `background-color ${isHighlighted ? '200ms' : '250ms'} var(--ease-ui-out), box-shadow 200ms var(--ease-ui-out)`
                  }}
                  className={`relative flex w-full rounded-lg ${
                    barRowCount === 3
                      ? 'min-h-0 flex-1'
                      : barRowCount === 1
                        ? row.hasThreeNotationRows
                          ? 'min-h-[94px] flex-[2.2]'
                          : row.hasLowerNotationRows
                            ? 'min-h-[58px] flex-[1.55]'
                            : 'min-h-[34px] flex-1'
                        : row.hasThreeNotationRows
                          ? 'min-h-[94px] flex-[1.45]'
                          : row.hasLowerNotationRows
                            ? 'min-h-[68px] flex-1'
                            : 'min-h-0 flex-1'
                  }`}
                >
                  {row.startBIdx === 0 && sectionDrag?.targetSectionId === section?.id && (
                    <span
                      data-preview-section-drop-line={sectionDrag.placement}
                      className={`pointer-events-none absolute left-0 right-0 z-50 h-1 rounded-full bg-indigo-500 shadow-[0_0_0_2px_rgba(255,255,255,0.9)] ${sectionDrag.placement === 'before' ? '-top-1.5' : '-bottom-1.5'}`}
                    />
                  )}
                  {/* Left Column: Section Title */}
                <div data-preview-bar-gutter className="relative w-16 min-w-16 sm:w-20 sm:min-w-20 [--bar-gutter-width:64px] sm:[--bar-gutter-width:80px] shrink-0 flex flex-col items-center justify-start pr-2 pt-1 overflow-visible"
                  style={{ width: 'var(--pickup-gutter-width, var(--bar-gutter-width))' }}>
                    <ChartLyricLine lines={rowPickup} pickup below={lyricBelow} />
                    {(row.startBIdx === 0 || row.addSectionAfter || (onElementClick && row.startBIdx > 0 && Boolean(row.bars[0]))) && (() => {
                      const isSectionStartRow = row.startBIdx === 0;
                      const title = isSectionStartRow ? section?.title ?? '' : '';
                      const colors = getSectionColor(title, true);
                      const hasManualLineBreak = title.includes('\n');
                      const sectionAnchorKey = `${previewIdentity || 'preview'}|${section?.id || row.sIdx}|section|sectionName|${isSectionStartRow ? 'title' : row.bars[0]?.id || 'row'}`;
                      if (row.addSectionAfter) {
                        return onAddSectionAfterClick ? (
                          <button
                            type="button"
                            data-preview-only-control="true"
                            data-preview-add-section-after={section?.id}
                            data-edit-placeholder
                            className="group/section-title inline-flex min-h-[21px] w-full items-center justify-center whitespace-nowrap rounded-full border border-dashed border-gray-200 bg-gray-50/75 px-1 text-[9px] font-black leading-none text-gray-400 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-500"
                            aria-label={language === 'zh' ? '新增段落' : 'Add section'}
                            onMouseDown={(event) => event.stopPropagation()}
                            onTouchStart={(event) => event.stopPropagation()}
                            onClick={() => onAddSectionAfterClick(row.sIdx)}
                          >
                            {language === 'zh' ? '＋ 段落' : '+ Section'}
                          </button>
                        ) : null;
                      }
                      return (
                        // Match the regular title width even when a pickup expands the gutter.
                        <div className="flex w-full self-start justify-center" style={{ maxWidth: 'calc(var(--bar-gutter-width) - 0.5rem)' }}>
                          <div className="relative flex w-full justify-center">
                            <button
                              type="button"
                              data-preview-edit-anchor={sectionAnchorKey}
                              data-preview-section-title={isSectionStartRow ? section?.id : undefined}
                              data-preview-section-split={isSectionStartRow ? undefined : row.bars[0]?.id}
                              data-preview-only-control={isSectionStartRow ? undefined : 'true'}
                              className={`group/section-title flex w-full select-none items-center justify-center rounded-sm px-1 py-1 min-h-[24px] overflow-visible ${isSectionStartRow && title ? 'border' : 'border border-dashed border-transparent'} ${onElementClick ? `${isSectionStartRow ? 'cursor-pointer' : 'cursor-text'} transition-colors hover:border-indigo-300 hover:bg-indigo-50/55 hover:shadow-[0_0_0_2px_rgba(99,102,241,0.22)]` : ''} ${isSectionStartRow && onSectionReorder ? 'active:cursor-grabbing sm:cursor-grab' : ''}`}
                              style={{
                                ...(isSectionStartRow && title ? getSectionBadgeStyle(colors.accent) : undefined),
                                ...(isSectionStartRow && onSectionReorder ? { touchAction: 'none', WebkitUserSelect: 'none' } : undefined)
                              }}
                              disabled={!onElementClick}
                              aria-label={isSectionStartRow
                                ? (language === 'zh' ? `開啟段落操作 ${title || '未命名段落'}` : `Open section actions ${title || 'Untitled section'}`)
                                : (language === 'zh' ? '從本行分段並命名' : 'Split and name a new section from this row')}
                              onMouseDown={(event) => event.stopPropagation()}
                              onTouchStart={(event) => event.stopPropagation()}
                              onContextMenu={isSectionStartRow && onSectionReorder ? (event) => event.preventDefault() : undefined}
                              onPointerDown={isSectionStartRow && section?.id ? (event) => handleSectionTitlePointerDown(event, section.id!, title) : undefined}
                              onPointerMove={isSectionStartRow ? handleSectionTitlePointerMove : undefined}
                              onPointerUp={isSectionStartRow ? finishSectionTitlePointer : undefined}
                              onPointerCancel={isSectionStartRow ? () => {
                                clearSectionDragLongPress();
                                stopSectionDragAutoScroll();
                                sectionDragCandidateRef.current = null;
                                updateSectionDrag(null);
                              } : undefined}
                              onClick={onElementClick ? (event) => {
                                if (suppressSectionTitleClickRef.current) {
                                  suppressSectionTitleClickRef.current = false;
                                  lastSectionTitleClickRef.current = null;
                                  event.preventDefault();
                                  event.stopPropagation();
                                  return;
                                }
                                if (!isSectionStartRow || !section?.id) {
                                  emitElementClick(event, row.sIdx, row.startBIdx, 'sectionName');
                                  return;
                                }
                                const now = window.performance.now();
                                const previousClick = lastSectionTitleClickRef.current;
                                const isDoubleClick = event.detail >= 2
                                  || previousClick?.sectionId === section.id
                                  && now - previousClick.at <= SECTION_TITLE_DOUBLE_CLICK_WINDOW_MS;
                                lastSectionTitleClickRef.current = isDoubleClick
                                  ? null
                                  : { sectionId: section.id, at: now };
                                emitElementClick(
                                  event,
                                  row.sIdx,
                                  -1,
                                  'sectionName',
                                  undefined,
                                  undefined,
                                  undefined,
                                  isDoubleClick ? 'rename' : 'actions'
                                );
                              } : undefined}
                              onDoubleClick={isSectionStartRow && onElementClick && section?.id ? (event) => {
                                event.preventDefault();
                                lastSectionTitleClickRef.current = null;
                                emitElementClick(
                                  event,
                                  row.sIdx,
                                  -1,
                                  'sectionName',
                                  undefined,
                                  undefined,
                                  undefined,
                                  'rename'
                                );
                              } : undefined}
                            >
                              {!title ? (
                                <span
                                  data-edit-placeholder
                                  className="inline-flex whitespace-nowrap rounded-full border border-gray-200 bg-gray-50/80 px-1 py-0.5 text-[9px] font-black leading-none tracking-[-0.03em] text-gray-400 transition-colors group-hover/section-title:border-gray-300 group-hover/section-title:bg-gray-100 group-hover/section-title:text-gray-500"
                                  aria-hidden="true"
                                >
                                  {isSectionStartRow
                                    ? (language === 'zh' ? '＋ 命名' : '+ Name')
                                    : (language === 'zh' ? '＋ 分段' : '+ Split')}
                                </span>
                              ) : hasManualLineBreak ? (
                                <div className="flex w-full flex-col items-center gap-[1px] px-[1px] text-center">
                                  {formatSectionTitleDisplay(title, language).split(/\r?\n/).map((line, lineIndex) => (
                                    <AutoShrink key={`${line}-${lineIndex}`} align="center" minScale={0.52} className="overflow-visible">
                                      <div className="whitespace-nowrap text-[10px] font-black tracking-[0.04em] leading-[1.05]">
                                        {line}
                                      </div>
                                    </AutoShrink>
                                  ))}
                                </div>
                              ) : (
                                <div className="w-full px-[1px]">
                                  <AutoShrink align="center" minScale={0.52} className="overflow-visible">
                                    <div className="text-[11px] font-black tracking-[0.04em] leading-none">
                                      {formatSectionTitleDisplay(title, language)}
                                    </div>
                                  </AutoShrink>
                                </div>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                    {showSectionStartLowerGutter && (
                      <div
                        data-preview-section-lower-gutter
                        data-preview-section-lower-gutter-compact={compactSectionStartLowerGutter ? true : undefined}
                        data-preview-suppress-pan={canDragSectionStartLabelLane ? true : undefined}
                        className={`absolute right-2 z-10 flex max-w-[calc(100%-8px)] flex-col items-end overflow-visible ${
                          alignSectionStartGutterLabelWithRhythmLane
                            ? 'bottom-[30px] gap-0'
                            : compactSectionStartLowerGutter
                              ? 'bottom-[2px] gap-0'
                              : 'bottom-[6px] gap-0.5'
                        } ${canDragSectionStartLabelLane ? 'active:cursor-grabbing sm:cursor-grab' : ''}`}
                        style={{ ...(canDragSectionStartLabelLane ? { WebkitUserSelect: 'none', userSelect: 'none' } : {}),
                          ...(row.lyricHeight ? { marginBottom: row.lyricHeight } : {}),
                          ...(usesCompactNotationAnchor(sectionStartBar) && (sectionStartHasRhythm || sectionStartHasRiff) ? {
                            top: sectionStartLowerTop + (sectionStartLabelLane === 'riff' && sectionStartHasChords && sectionStartHasRhythm && sectionStartHasRiff ? sectionStartRhythmHeight + 6 : 0)
                              - (showSectionStartGutterTimeSignature && sectionStartLabelLane !== 'rhythm' ? 28 : 0), bottom: 'auto'
                          } : {}) }}
                        title={canDragSectionStartLabelLane ? getLabelLaneDragTitle(language) : undefined}
                        onMouseDown={canDragSectionStartLabelLane ? (event) => event.stopPropagation() : undefined}
                        onPointerDown={canDragSectionStartLabelLane ? (event) => handleLabelLanePointerDown(event, row.sIdx, 0, sectionStartLabelLane) : undefined}
                        onPointerMove={canDragSectionStartLabelLane ? handleLabelLanePointerMove : undefined}
                        onPointerUp={canDragSectionStartLabelLane ? finishLabelLaneDrag : undefined}
                        onPointerCancel={canDragSectionStartLabelLane ? cancelLabelLaneDrag : undefined}
                      >
                        {showSectionStartGutterTimeSignature && sectionStartTimeSignature && sectionStartLabelLane !== 'rhythm' && (
                          <div
                            data-preview-section-gutter-time-signature
                            className="flex w-[18px] shrink-0 flex-col items-center justify-center self-center text-[17px] font-semibold italic leading-[0.72] text-[#1e3a8a] pointer-events-none select-none"
                            aria-hidden="true"
                          >
                            <span>{sectionStartTimeSignature.numerator}</span>
                            {sectionStartTimeSignature.denominator && <span>{sectionStartTimeSignature.denominator}</span>}
                          </div>
                        )}
                        {showSectionStartGutterLabel && (
                          renderSectionStartGutterLabel()
                        )}
                        {showSectionStartGutterTimeSignature && sectionStartTimeSignature && sectionStartLabelLane === 'rhythm' && (
                          <div
                            data-preview-section-gutter-time-signature
                            data-preview-section-gutter-time-signature-swapped
                            className="flex w-[18px] shrink-0 flex-col items-center justify-center self-center text-[17px] font-semibold italic leading-[0.72] text-[#1e3a8a] pointer-events-none select-none"
                            aria-hidden="true"
                          >
                            <span>{sectionStartTimeSignature.numerator}</span>
                            {sectionStartTimeSignature.denominator && <span>{sectionStartTimeSignature.denominator}</span>}
                          </div>
                        )}
                        {showSectionStartGutterLabel && sectionStartLabelLane === 'rhythm' && !sectionStartTimeSignature && !alignSectionStartGutterLabelWithRhythmLane && (
                          <span className="h-[14px] shrink-0" aria-hidden="true" />
                        )}
                      </div>
                    )}
                {row.sIdx === 0 && row.startBIdx === 0 && (hasPickupDisplay || onElementClick) && <PickupPreview readerAudition={readerAudition} pickup={pickup} meter={song.timeSignature}
                  language={language} playKey={getPlayKey(displayedCurrentKey, capo)} absolute={song.showAbsoluteJianpu} active={isPickupActive}
                  previewIdentity={previewIdentity ?? 'preview'} cursor={isPickupActive ? resolvedActiveNotationTarget?.cursor : undefined}
                  notationTop={usesCompactNotationAnchor(sectionStartBar) ? sectionStartLowerTop + (!pickup?.rhythm?.trim() && sectionStartHasChords && sectionStartHasRhythm && sectionStartHasRiff ? sectionStartRhythmHeight + 6 : 0) : undefined}
                  rhythmLaneHeight={sectionStartRhythmHeight}
                  leadingLabelText={hasPickupDisplay ? sectionStartBarLabel : undefined}
                  leadingLabel={hasPickupDisplay && sectionStartBarLabel ? renderSectionStartGutterLabel() : undefined}
                  labelLane={sectionStartLabelLane} scale={previewJianpuScale}
                  nextRiff={sectionStartBar?.riff} nextRhythm={sectionStartBar?.rhythm}
                  nextTimeSignature={sectionStartEffectiveTimeSignature}
                  onSelect={onElementClick ? (event, field, cursor) => emitElementClick(event, 0, -1, field, undefined, undefined, cursor) : undefined} />}
                </div>

                {/* Right Column: Bars */}
                <div
                  className={`flex-1 grid min-h-0 w-full ${row.splitLastBar ? '' : 'grid-cols-4'}`}
                  style={row.splitLastBar ? { gridTemplateColumns: 'repeat(3, minmax(0, 2fr)) repeat(2, minmax(0, 1fr))' } : undefined}
                  data-rhythm-measure-row={row.kind === 'music' ? true : undefined}
                >
                  {(() => {
                  // Multi-measure rest spans: a rest bar (|N| / ||) extends right
                  // across following bars in this row that carry no chord/rhythm/riff
                  // content, stopping at the first bar with content or the row end.
                  // Covered cells are skipped so the rest renders as one continuous
                  // symbol with the inner barlines hidden.
                  const restPlan = Array.from({ length: measureColumns }, () => ({ span: 1, covered: false }));
                  // Keep the two deliberately narrowed measures separately editable.
                  const restSpanLimit = row.splitLastBar ? measureColumns - 2 : measureColumns;
                  const isAbsorbableRestBar = (candidate: Bar | undefined) => {
                    if (!candidate) return true;
                    if (isClosedBar(candidate)) return false;
                    if (hasMeaningfulChordContent(candidate.chords)) return false;
                    if (candidate.rhythm?.trim()) return false;
                    if (visibleJianpuVoices(candidate.riffVoices).length) return false;
                    const riffNotation = getPreviewRiffNotation(
                      candidate.riff,
                      getBarEffectiveTimeSignature(candidate)
                    );
                    if (hasVisiblePreviewRiff(riffNotation)) return false;
                    return true;
                  };
                  for (let i = 0; i < measureColumns; i += 1) {
                    const restBar = row.bars[i];
                    if (!restBar || !restBar.chords?.some((chord) => isMultiMeasureRestChord(chord?.trim()))) continue;
                    let span = 1;
                    for (let j = i + 1; j < restSpanLimit && isAbsorbableRestBar(row.bars[j]); j += 1) {
                      restPlan[j].covered = true;
                      span += 1;
                    }
                    restPlan[i].span = span;
                    i += span - 1;
                  }
                  return restPlan.map(({ span: restSpan, covered }, bIdx) => {
                    if (excerpt && row.startBIdx + bIdx !== excerpt.barIndex) return null;
                    if (covered && !excerpt) return null;
                    const lastBIdx = bIdx + restSpan - 1;
                    const sourceBar = row.bars[bIdx];
                    // A multi-measure rest hides its covered cells, so carry
                    // their closing boundary onto the visible rest span.
                    const restBars = restSpan > 1 ? row.bars.slice(bIdx, bIdx + restSpan).reverse() : [];
                    const restBoundary = sourceBar?.repeatEnd || sourceBar?.finalBar
                      ? sourceBar
                      : restBars.find(bar => bar.repeatEnd || bar.finalBar) ?? restBars.find(bar => bar.doubleBar);
                    const bar = sourceBar && restBoundary && restBoundary !== sourceBar
                      ? { ...sourceBar, repeatEnd: restBoundary.repeatEnd, finalBar: restBoundary.finalBar, doubleBar: restBoundary.doubleBar }
                      : sourceBar;
                    const isClosedCell = isClosedBar(bar);
                    const previousBar = row.bars[bIdx - 1];
                    const globalBarIndex = row.startBIdx + bIdx;
                    const barWrittenKey = songKeyStates.barActiveKeys[row.sIdx]?.[globalBarIndex] ?? sectionWrittenKey;
                    const barCurrentKey = displayKeyStates.barActiveKeys[row.sIdx]?.[globalBarIndex] ?? sectionCurrentKey;
                    const previousBarCurrentKey = globalBarIndex > 0
                      ? displayKeyStates.barActiveKeys[row.sIdx]?.[globalBarIndex - 1] ?? sectionCurrentKey
                      : row.sIdx > 0
                        ? displayKeyStates.barActiveKeys[row.sIdx - 1]?.at(-1) ?? displayKeyStates.sectionActiveKeys[row.sIdx - 1] ?? displayedCurrentKey
                        : displayedCurrentKey;
                    const barPlayKey = getPlayKey(barCurrentKey, capo);
                    const barOffset = getTransposeOffset(barWrittenKey, barPlayKey);
                    const displayBarChord = (chord: string, abbreviateQuality = false) => bar?.chordKeyUnspecified
                      ? abbreviateQuality ? abbreviateChordQualityForDisplay(chord) : chord
                      : getDisplayedChordString(chord, barOffset, barPlayKey, song.showNashvilleNumbers, abbreviateQuality, barWrittenKey);
                    const showKeyChangeTag = Boolean(bar) && barCurrentKey !== previousBarCurrentKey;
                    const showTempoChangeTag = Boolean(bar) && (hasTempoEvent(bar) || (globalBarIndex === 0 && hasTempoEvent(section)));
                    const effectiveTimeSignature = bar
                      ? getBarEffectiveTimeSignatureByIndex(row.sIdx, globalBarIndex, bar)
                      : getEffectiveTimeSignature(undefined, song.timeSignature);
                    const canonicalRiffNotation = getPreviewRiffNotation(bar?.riff, effectiveTimeSignature);
                    const previewRiffNotation = song.showAbsoluteJianpu
                      ? convertRelativeJianpuToAbsoluteNotation(canonicalRiffNotation, barPlayKey)
                      : canonicalRiffNotation;
                    const previousPlayKey = globalBarIndex > 0
                      ? getPlayKey(displayKeyStates.barActiveKeys[row.sIdx]?.[globalBarIndex - 1] ?? barCurrentKey, capo)
                      : barPlayKey;
                    const nextPlayKey = getPlayKey(
                      displayKeyStates.barActiveKeys[row.sIdx]?.[globalBarIndex + 1] ?? barCurrentKey,
                      capo
                    );
                    const previousCanonicalRiffNotation = getPreviewRiffNotation(
                      bIdx > 0 ? row.bars[bIdx - 1]?.riff : undefined,
                      getBarEffectiveTimeSignatureByIndex(row.sIdx, row.startBIdx + bIdx - 1, row.bars[bIdx - 1])
                    );
                    const previewPreviousRiffNotation = song.showAbsoluteJianpu
                      ? convertRelativeJianpuToAbsoluteNotation(previousCanonicalRiffNotation, previousPlayKey)
                      : previousCanonicalRiffNotation;
                    const nextCanonicalRiffNotation = getPreviewRiffNotation(
                      bIdx < row.bars.length - 1 ? row.bars[bIdx + 1]?.riff : undefined,
                      getBarEffectiveTimeSignatureByIndex(row.sIdx, row.startBIdx + bIdx + 1, row.bars[bIdx + 1])
                    );
                    const previewNextRiffNotation = song.showAbsoluteJianpu
                      ? convertRelativeJianpuToAbsoluteNotation(nextCanonicalRiffNotation, nextPlayKey)
                      : nextCanonicalRiffNotation;
                    const displayVoiceNotation = (riff: string | undefined, signature: string, playKey: Key) => {
                      const canonical = getPreviewRiffNotation(riff, signature);
                      return song.showAbsoluteJianpu
                        ? convertRelativeJianpuToAbsoluteNotation(canonical, playKey)
                        : canonical;
                    };
                    const isActiveNotationBar = Boolean(
                      resolvedActiveNotationTarget
                      && resolvedActiveNotationTarget.sectionId === section?.id
                      && resolvedActiveNotationTarget.barId === bar?.id
                      && song.sections.slice(0, row.sIdx).filter(candidate => candidate.id === section?.id).length
                        === Math.min(resolvedActiveNotationTarget.sectionOccurrence ?? 0,
                          song.sections.filter(candidate => candidate.id === section?.id).length - 1)
                    );
                    const activeJianpuCursor = isActiveNotationBar
                      && resolvedActiveNotationTarget?.notationMode === 'jianpu'
                      && resolvedActiveNotationTarget.cursor.kind === 'jianpu'
                      ? resolvedActiveNotationTarget.cursor
                      : null;
                    const hasNarrowerNextMeasure = !excerpt && row.splitLastBar && bIdx === measureColumns - 3;
                    const extraRiffVoices: DisplayJianpuVoice[] = visibleJianpuVoices(bar?.riffVoices, activeJianpuCursor?.voiceId).map(voice => {
                      const nextBar = row.bars[bIdx + 1];
                      const nextVoice = matchingNotationVoice(nextBar?.riffVoices, voice, bar?.riffVoices ?? []);
                      return {
                        id: voice.id,
                        label: voice.label,
                        notation: displayVoiceNotation(voice.riff, effectiveTimeSignature, barPlayKey),
                        incomingPhraseCount: jianpuArcCarries[row.sIdx]?.[globalBarIndex]?.voices.get(voice.id)?.phrases ?? 0,
                        incomingTie: jianpuArcCarries[row.sIdx]?.[globalBarIndex]?.voices.get(voice.id)?.tie ?? false,
                        previousNotation: bIdx > 0
                          ? displayVoiceNotation(matchingNotationVoice(row.bars[bIdx - 1]?.riffVoices, voice, bar?.riffVoices ?? [])?.riff,
                            getBarEffectiveTimeSignatureByIndex(row.sIdx, globalBarIndex - 1, row.bars[bIdx - 1]), previousPlayKey)
                          : undefined,
                        nextNotation: nextVoice
                          ? displayVoiceNotation(nextVoice.riff, getBarEffectiveTimeSignatureByIndex(row.sIdx, globalBarIndex + 1, nextBar), nextPlayKey)
                          : undefined,
                        crossBarDestinationVoice: hasNarrowerNextMeasure ? nextVoice?.id : undefined
                      };
                    });
                    const barLabel = getBarDisplayLabel(bar);
                    const note = bar?.annotation;
                    const renderAnnotation = (format: (value: string) => string) => {
                      if (!note || !onReviewEdit || !previewIdentity || !section?.id || !bar?.id) return format(note ?? '');
                      const target = { sectionId: section.id, barId: bar.id };
                      return reviewNoteParts(note).map(part => part.review
                        ? <SheetReviewNote key={part.start} text={part.text} language={language}
                            onRemove={() => onReviewEdit(previewIdentity, { kind: 'remove-note', target, note, start: part.start })} />
                        : format(part.text));
                    };
                    const leftNavigationText = formatInitialCaps(bar?.leftText?.trim() ?? '');
                    const rightNavigationText = formatInitialCaps(bar?.rightText?.trim() ?? '') || getDefaultRightNavigationText(bar?.rightMarker);
                    const isRightTextOnlyMarker = Boolean(bar?.rightMarker && TEXT_ONLY_NAVIGATION_MARKERS.has(bar.rightMarker));
                    const hasBarLabel = Boolean(barLabel);
                    const globalBarNumber = (sectionBarOffsets[row.sIdx] ?? 0) + (song.sections[row.sIdx]?.bars.slice(0,row.startBIdx+bIdx).filter(bar=>!hasUnmeteredChords(bar) && !isClosedBar(bar)).length ?? 0) + 1;
                    const beatsPerBar = parseInt(effectiveTimeSignature.split('/')[0]) || 4;
                    const displayChordEntries = bar ? getChordDisplaySlotEntries(bar.chords, beatsPerBar) : [];
                    const rhythmMarkColor = getRhythmMarkTextColor(bar);
                    const unisonMarkStyle = getUnisonMarkStyle(bar);
                    const unisonMarkColor = bar?.unisonMark?.enabled
                      ? getAnnotationColorOption(bar.unisonMark.color ?? DEFAULT_UNISON_MARK_COLOR).text
                      : undefined;
                    const activeRhythmCursor = isActiveNotationBar
                      && resolvedActiveNotationTarget?.notationMode === 'rhythm'
                      && resolvedActiveNotationTarget.cursor.kind === 'rhythm'
                      ? resolvedActiveNotationTarget.cursor
                      : null;
                    const extraVoices = visibleRhythmVoices(bar?.rhythmVoices, activeRhythmCursor?.voiceId);
                    const extraRhythmHeight = extraVoices.length * 22;
                    const extraJianpuHeight = extraRiffVoices.length * 24;
                    const hasRhythm = Boolean(bar?.rhythm || extraVoices.length || activeRhythmCursor);
                    const showPrimaryRiff = hasVisiblePreviewRiff(previewRiffNotation) || Boolean(activeJianpuCursor && !activeJianpuCursor.voiceId);
                    const hasRiff = showPrimaryRiff || extraRiffVoices.length > 0;
                    const hasInlineTimeSignature = Boolean(bar?.timeSignature && !bar.partialMeasure);
                    const isSectionLeadBar = Boolean(row.startBIdx === 0 && bIdx === 0 && section?.title.trim() && !hasPickupDisplay);
                    const showSectionGutterBarLabel = hasBarLabel && (isSectionLeadBar || hasPickupDisplay && row.startBIdx === 0 && bIdx === 0);
                    const showSectionGutterTimeSignature = hasInlineTimeSignature && isSectionLeadBar;
                    const hasBarLabelInMeasure = hasBarLabel && !showSectionGutterBarLabel;
                    const showInlineTimeSignatureBarLabel = hasBarLabelInMeasure && hasInlineTimeSignature;
                    const hasBarLabelInContentLane = hasBarLabelInMeasure && !showInlineTimeSignatureBarLabel;
                    const labelSharesNotationLane = hasBarLabelInContentLane && (hasRhythm || hasRiff);
                    const isActiveChordEditBar = Boolean(
                      resolvedActiveChordSlot && isActiveNotationBar
                    );
                    const isActivePreviewEditBar = isActiveNotationBar || isActiveChordEditBar;
                    const scoreOnsetCenter = scoreRhythmGrids[row.sIdx]?.[globalBarIndex];
                    const notationBeatUnits = parseTimeSignature(effectiveTimeSignature).beatUnits;
                    const emitRhythmSelection = (
                      cursorUnit: number,
                      event?: React.MouseEvent<HTMLElement>,
                      voiceId?: string
                    ) => {
                      if (!event) return;
                      emitElementClick(
                        event,
                        row.sIdx,
                        row.startBIdx + bIdx,
                        'rhythm',
                        undefined,
                        undefined,
                        { kind: 'rhythm', cursorUnit, ...(voiceId ? { voiceId } : {}) }
                      );
                    };
                    const emitJianpuNoteSelection = (
                      beatIndex: number,
                      noteIndex: number,
                      event?: React.MouseEvent<HTMLElement>,
                      voiceId?: string
                    ) => {
                      if (!event) return;
                      const cursor = section?.id && bar?.id
                        ? getJianpuCursorForNote(voiceId ? projectNotationVoice(song, { sectionId: section.id, barId: bar.id }, { mode: 'jianpu', id: voiceId }) : song, { sectionId: section.id, barId: bar.id }, beatIndex, noteIndex)
                        : null;
                      emitElementClick(
                        event,
                        row.sIdx,
                        row.startBIdx + bIdx,
                        'riff',
                        undefined,
                        undefined,
                        { kind: 'jianpu', ...(cursor ?? { beatIndex, unitIndex: 0, noteIndex }), ...(voiceId ? { voiceId } : {}) }
                      );
                    };
                    const emitJianpuInsertSelection = (
                      beatIndex: number,
                      unitIndex: number,
                      event?: React.MouseEvent<HTMLElement>,
                      voiceId?: string
                    ) => {
                      if (!event) return;
                      emitElementClick(
                        event,
                        row.sIdx,
                        row.startBIdx + bIdx,
                        'riff',
                        undefined,
                        undefined,
                        { kind: 'jianpu', beatIndex, unitIndex, noteIndex: null, ...(voiceId ? { voiceId } : {}) }
                      );
                    };
                    const previousRhythmBar = bIdx > 0
                      ? row.bars[bIdx - 1]
                      : row.startBIdx > 0
                        ? section?.bars[row.startBIdx - 1]
                        : row.sIdx === 0 && song.pickup
                          ? song.pickup
                          : row.sIdx > 0
                          ? song.sections[row.sIdx - 1]?.bars.at(-1)
                          : undefined;
                    const previousRhythmTimeSignature = previousRhythmBar
                      ? getBarEffectiveTimeSignature(previousRhythmBar)
                      : getEffectiveTimeSignature(undefined, song.timeSignature);
                    const tieRhythmFromPrevious = Boolean(
                      previousRhythmBar?.rhythm
                      && rhythmEndsWithTieToNext(previousRhythmBar.rhythm, previousRhythmTimeSignature)
                    );
                    const showIncomingRhythmTie = tieRhythmFromPrevious && bIdx === 0;
                    const nextRhythmBar = bIdx < row.bars.length - 1 ? row.bars[bIdx + 1] : undefined;
                    const nextLineBar = !nextRhythmBar ? (section?.bars[row.startBIdx + bIdx + 1]
                      ?? song.sections.slice(row.sIdx + 1).find(candidate => candidate.bars.length)?.bars[0]) : undefined;
                    const nextLineMeter = nextLineBar ? getBarEffectiveTimeSignature(nextLineBar) : undefined;
                    const nextRhythmTimeSignature = nextRhythmBar
                      ? getBarEffectiveTimeSignatureByIndex(row.sIdx, row.startBIdx + bIdx + 1, nextRhythmBar)
                      : getEffectiveTimeSignature(undefined, song.timeSignature);
                    const projectsRhythmTieToNextBar = Boolean(
                      bar?.rhythm
                      && nextRhythmBar?.rhythm
                      && rhythmEndsWithTieToNext(bar.rhythm, effectiveTimeSignature)
                    );
                    const hasChordContent = Boolean(bar && (hasMeaningfulChordContent(bar.chords) || bar.chordSubdivisions?.length || bar.chordPassVariants?.length));
                    const showRhythmInChordLane = !hasChordContent && hasRhythm;
                    const showBottomRhythmLane = hasRhythm && !showRhythmInChordLane;
                    const showBottomLane = showBottomRhythmLane || hasRiff || labelSharesNotationLane;
                    // Existing rhythm/jianpu is already its own precise hit
                    // target. Reserving another empty lane below it pushes the
                    // visible notation upward, so the remembered-mode target is
                    // only needed while both notation lanes are empty.
                    const showEmptyLowerHit = Boolean(onElementClick && barRowCount !== 1 && !hasRhythm && !hasRiff);
                    const compactModifier = Boolean(
                      bar?.ending ||
                      bar?.annotation ||
                      leftNavigationText ||
                      rightNavigationText
                    );
                    // Ending ranges follow source measures, not rendered rows or
                    // pages. A merged rest can cover several source measures.
                    const endingBars = visibleSectionBars[row.sIdx];
                    const isEndingStart = Boolean(bar?.ending) && endingBars?.[globalBarIndex - 1]?.ending !== bar?.ending;
                    const isEndingEnd = Boolean(bar?.ending) && endingBars?.[globalBarIndex + restSpan]?.ending !== bar?.ending;
                    const isUnusedBar = !bar;
                    const showAddBarButton = Boolean(
                      isUnusedBar
                      && onAddBarClick
                      && (
                        (row.addSectionAfter && bIdx === 0 && finalRowIsFull)
                        || (!row.addSectionAfter && row.bars.length > 0 && bIdx === row.bars.length)
                      )
                    );
                    const labelLane: BarLabelLane = bar?.labelLane === 'rhythm' ? 'rhythm' : 'riff';
                    const hasThreeNotationRows = hasChordContent && hasRhythm && hasRiff;
                    const lowerLaneCount = bar
                      ? hasThreeNotationRows
                        ? 2
                        : showBottomRhythmLane && hasRiff
                          ? 2
                          : (labelSharesNotationLane || showBottomRhythmLane || hasRiff ? 1 : 0)
                      : 0;
                    const barPaddingBottom = hasThreeNotationRows
                      ? 58
                      : lowerLaneCount >= 2
                        ? 38
                        : lowerLaneCount === 1
                          ? 20
                          : barRowCount === 1
                            ? 6
                            : 24;
                    const sharedLaneClass = previewBottomLaneClass;
                    const { numerator: displayNumerator, denominator: displayDenominator } = splitDisplayTimeSignature(effectiveTimeSignature);
                    const contentLeftInsetClass = showInlineTimeSignatureBarLabel
                      ? bar?.repeatStart ? 'pl-9' : 'pl-8'
                      : hasInlineTimeSignature && !showSectionGutterTimeSignature
                        ? 'pl-6'
                      : bar?.repeatStart
                        ? 'pl-3.5'
                        : '';
                    const canDragLabelLane = Boolean(onBarLabelLaneChange && barRowCount === 3 && hasBarLabelInMeasure && (showBottomRhythmLane || hasRiff));
                    const melodyAboveRhythm = melodyFirst && showBottomRhythmLane && hasRiff;
                    const laneDirection = melodyAboveRhythm ? 'flex-col-reverse' : 'flex-col';
                    const labelOnUpperLane = labelLane === (melodyAboveRhythm ? 'riff' : 'rhythm');
                    const inlineTimeSignatureLabelBottomClass = labelOnUpperLane ? 'bottom-[30px]' : 'bottom-[6px]';
                    const shouldOffsetInlineTimeSignatureForLabel = Boolean(
                      barRowCount === 3
                      && showInlineTimeSignatureBarLabel
                      && labelOnUpperLane
                    );
                    const inlineTimeSignaturePositionClass = shouldOffsetInlineTimeSignatureForLabel
                      ? 'top-[10px]'
                      : 'top-1/2 -translate-y-1/2';
                    const renderBarLabelBadge = (className: string, options?: { shrink?: boolean; inlineTimeSignature?: boolean }) => (
                      <div
                        data-preview-inline-time-signature-label={options?.inlineTimeSignature ? true : undefined}
                        data-preview-bar-label
                        data-preview-hover-field={onElementClick ? 'label' : undefined}
                        data-preview-label-lane={labelLane}
                        data-preview-suppress-pan={canDragLabelLane ? true : undefined}
                        className={`${className} select-none ${canDragLabelLane ? 'active:cursor-grabbing sm:cursor-grab' : ''}`}
                        style={{ ...(canDragLabelLane ? { WebkitUserSelect: 'none', userSelect: 'none' } : {}),
                          ...(row.lyricHeight && !options?.shrink ? { marginBottom: row.lyricHeight } : {}) }}
                        onMouseDown={canDragLabelLane ? (event) => event.stopPropagation() : undefined}
                        onPointerDown={canDragLabelLane ? (event) => handleLabelLanePointerDown(event, row.sIdx, row.startBIdx + bIdx, labelLane) : undefined}
                        onPointerMove={canDragLabelLane ? handleLabelLanePointerMove : undefined}
                        onPointerUp={canDragLabelLane ? finishLabelLaneDrag : undefined}
                        onPointerCancel={canDragLabelLane ? cancelLabelLaneDrag : undefined}
                        onClick={(e) => {
                          if (suppressLabelLaneClickRef.current) {
                            suppressLabelLaneClickRef.current = false;
                            e.preventDefault();
                            e.stopPropagation();
                            return;
                          }
                          e.stopPropagation();
                          emitElementClick(e, row.sIdx, row.startBIdx + bIdx, 'label');
                        }}
                        title={canDragLabelLane ? getLabelLaneDragTitle(language) : barLabel}
                      >
                        {options?.shrink ? (
                          <AutoShrink align="center" minScale={options.inlineTimeSignature ? 0.64 : 0} fitNarrow={!options.inlineTimeSignature} className={`h-full min-w-0 items-center ${options.inlineTimeSignature ? 'overflow-visible' : ''}`}>
                            <span className={`${options.inlineTimeSignature ? 'inline-flex -translate-y-[1.5px]' : 'flex'} items-center justify-center whitespace-nowrap text-[8px] font-bold uppercase leading-none text-black`}>
                              {barLabel}
                            </span>
                          </AutoShrink>
                        ) : (
                          <span className="text-[8px] font-bold text-black uppercase leading-none">
                            {barLabel}
                          </span>
                        )}
                      </div>
                    );
                    const shouldReserveBarNumberForNavigationMarker = Boolean(bar?.leftMarker || previousBar?.rightMarker);
                    const showBarNumber = Boolean(
                      bar
                      && !isClosedCell
                      && barNumberMode !== 'none'
                      && (barNumberMode === 'all' || row.bars.slice(0, bIdx).every(isClosedBar))
                      && !shouldReserveBarNumberForNavigationMarker
                    );
                    const barNumberTopClass = bar?.ending
                      ? 'top-[10px]'
                      : bar?.repeatStart
                        ? '-top-[8px]'
                        : '-top-[2px]';
                    const isActiveBar = resolvedActiveNotationTarget ? isActiveNotationBar
                      : activeBar?.sIdx === row.sIdx && activeBar?.bIdx === row.startBIdx + bIdx;
                    const suppressLeftBarline = Boolean(bar?.repeatStart || bar?.doubleBarStart) || Boolean(previousBar?.repeatEnd || previousBar?.finalBar || previousBar?.doubleBar);
                    const isRightEdge = lastBIdx === measureColumns - 1;
                    const suppressRightBarline = isRightEdge && Boolean(bar?.repeatEnd || bar?.finalBar || bar?.doubleBar);
                    const leftBorderClass = suppressLeftBarline
                      ? 'border-l-0'
                      : bIdx === 0
                        ? 'border-l-2 border-gray-900 sheet-bar-left-edge'
                        : 'border-l border-gray-900';
                    const rightBorderClass = isRightEdge
                      ? suppressRightBarline
                        ? 'border-r-0'
                        : 'border-r border-r-gray-900 border-r-2 sheet-bar-right-edge'
                      : 'border-r-0';
                    const endingLeftBarlineType: 'section-start' | 'normal' | 'repeat-start' | 'after-repeat-end' | 'after-final-bar' | 'after-double-bar' =
                      bar?.repeatStart
                        ? 'repeat-start'
                        : previousBar?.repeatEnd
                          ? 'after-repeat-end'
                          : previousBar?.doubleBar || bar?.doubleBarStart
                            ? 'after-double-bar'
                            : previousBar?.finalBar
                              ? 'after-final-bar'
                              : bIdx === 0
                                ? 'section-start'
                                : 'normal';
                    const endingRightBarlineType: 'normal-measure' | 'repeat-measure' | 'final-measure' =
                      bar?.repeatEnd || bar?.finalBar || bar?.doubleBar
                        ? 'repeat-measure'
                        : isRightEdge
                          ? 'final-measure'
                          : 'normal-measure';
                    const endingDisplayText = formatEndingDisplay(bar?.ending);
                    const hasMultipleEndingNumbers = Boolean(bar?.ending?.includes(','));
                    const endingTopClass = '-top-[16px]';
                    const previewBarSectionId = section?.id;
                    const previewBarId = bar?.id;
                    const isPreviewSelectedBar = Boolean(
                      previewBarSectionId
                      && previewBarId
                      && selectedPreviewBarKeys.has(`${previewBarSectionId}\u0000${previewBarId}`)
                    );
                    const barStyle: React.CSSProperties & Record<`--section-selection-${string}`, string> = {
                      '--section-selection-stroke': String(getSectionBadgeStyle(colors.accent).borderColor),
                      '--section-selection-fill': activeTone.barFill,
                      '--section-selection-glow': activeTone.barGlow,
                      '--section-selection-hover-fill': activeTone.fill,
                      '--section-selection-hover-stroke': activeTone.barStroke,
                      gridColumn: excerpt ? '1 / -1' : `${bIdx + 1} / span ${restSpan}`,
                      paddingBottom: `${barPaddingBottom + extraRhythmHeight + extraJianpuHeight + (row.lyricHeight ?? 0)}px`,
                      ...((isActiveBar || isPreviewSelectedBar) ? { backgroundColor: activeTone.barFill } : {})
                    };

                    return (
	                      <div
	                        key={bIdx}
                          data-chord-drop-beats={timingControls && bar && !isClosedCell ? beatsPerBar : undefined}
                          data-audition-chart={onElementClick || readerAudition ? previewIdentity : undefined}
                          data-audition-section={previewBarSectionId}
                          data-audition-bar={previewBarId}
                          data-audition-section-index={readerAudition ? row.sIdx : undefined}
                          data-audition-bar-index={readerAudition ? row.startBIdx + bIdx : undefined}
                          data-preview-selected-bar={isPreviewSelectedBar ? true : undefined}
                          data-preview-hoverable={bar && onElementClick ? true : undefined}
                          data-preview-clipboard-identity={previewIdentity ?? undefined}
                          data-preview-clipboard-section={previewBarSectionId}
                          data-preview-clipboard-bar={previewBarId}
                          data-preview-closed-cell={isClosedCell ? true : undefined}
                          data-preview-active-bar={isActiveBar || isActivePreviewEditBar ? true : undefined}
	                        data-preview-lower-lanes={onElementClick ? lowerLaneCount : undefined}
	                        data-preview-three-notation-rows={hasThreeNotationRows ? true : undefined}
                        className={`sheet-bar relative min-h-0 px-1 pt-1.5 flex flex-col min-w-0 ${leftBorderClass} ${rightBorderClass} ${bar?.repeatStart ? 'sheet-has-repeat-start' : ''} ${
                          previousBar?.repeatEnd ? 'sheet-after-repeat-end' : ''
                        } ${previousBar?.finalBar ? 'sheet-after-final-bar' : ''} ${previousBar?.doubleBar ? 'sheet-after-double-bar' : ''} ${bar?.doubleBarStart ? 'sheet-has-double-bar-start' : ''} ${
                          suppressRightBarline ? 'sheet-has-terminal-right' : ''
                        } ${isActiveBar ? 'z-20' : projectsRhythmTieToNextBar ? 'z-10' : ''}`}
                        style={barStyle}
                        onClickCapture={(event) => emitPreviewBarMetaClick(event, previewBarSectionId, previewBarId)}
                        onContextMenu={(event) => emitPreviewBarContextMenu(event, previewBarSectionId, previewBarId)}
                      >
                        {lyricMeasures && <ChartLyricLine lines={lyricMeasures.get(globalBarIndex)?.text} below={lyricBelow}
                          tails={lyricMeasures.get(globalBarIndex)?.tails}
                          tailDelays={lyricMeasures.get(globalBarIndex)?.tailDelays}
                          delays={lyricMeasures.get(globalBarIndex)?.delays} beats={beatsPerBar}
                          inset={bar?.repeatStart || previousBar?.repeatEnd} endInset={bar?.repeatEnd} />}
                        {(isActiveBar || isPreviewSelectedBar) && <span data-preview-edit-ui data-preview-bar-selection aria-hidden="true"
                          className="pointer-events-none absolute inset-y-[2px] z-[1] rounded-[4px] border border-dashed opacity-70"
                          style={{ left: bar?.repeatStart ? 12 : bar?.doubleBarStart || previousBar?.repeatEnd || previousBar?.finalBar || previousBar?.doubleBar ? 6 : 3, right: bar?.repeatEnd ? 12 : bar?.finalBar ? 8 : bar?.doubleBar ? 6 : 3, borderColor: isActivePreviewEditBar || isPreviewSelectedBar ? 'var(--section-selection-stroke)' : activeTone.barStroke }} />}
                        {bar && onElementClick && <span data-preview-edit-ui data-preview-bar-hover aria-hidden="true" />}
                        {showAddBarButton && (
                          <button
                            type="button"
                            data-preview-only-control="true"
                            data-preview-add-bar-after={section?.id}
                            data-preview-clipboard-identity={previewIdentity ?? undefined}
                            className="group/addbar absolute inset-0 z-[1100] flex items-center justify-center"
                            aria-label={language === 'zh' ? '新增小節' : 'Add bar'}
                            onMouseDown={(event) => event.stopPropagation()}
                            onTouchStart={(event) => event.stopPropagation()}
                            onContextMenu={(event) => {
                              if (!onPreviewBarContextMenu || !section?.id) return;
                              event.preventDefault();
                              event.stopPropagation();
                              onPreviewBarContextMenu({
                                ...getPreviewBarActionTarget(event.currentTarget, section.id, ''),
                                clientX: event.clientX,
                                clientY: event.clientY,
                                appendToSection: true
                              });
                            }}
                            onClick={() => onAddBarClick(row.sIdx)}
                          >
                            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-dashed border-gray-300 text-gray-300 transition-colors group-hover/addbar:border-emerald-400 group-hover/addbar:bg-emerald-50 group-hover/addbar:text-emerald-600">
                              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                                <path d="M12 5v14M5 12h14" />
                              </svg>
                            </span>
                          </button>
                        )}
                        {showBarNumber && (
                          <div
                            className={`pointer-events-none absolute left-0 z-[1200] -translate-x-1/2 text-[8px] font-bold leading-none text-gray-400 ${barNumberTopClass}`}
                          >
                            <span data-preview-measure-number={globalBarNumber} className="inline-flex rounded-[1px] bg-white px-[0.5px] py-[0.5px] leading-none shadow-[0_0_0_0.5px_rgba(255,255,255,0.65)] isolate">
                              {globalBarNumber}
                            </span>
                          </div>
                        )}

                        {(showKeyChangeTag || showTempoChangeTag) && (
                          <div data-score-change-tag className="pointer-events-none absolute left-1 -top-[10px] z-10 inline-flex items-center rounded-sm border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[9px] font-black tracking-[0.04em] leading-none text-amber-800 shadow-[0_1px_0_rgba(251,191,36,0.14)]">
                            {showKeyChangeTag && <span>{copy.key}: {barCurrentKey}</span>}
                            {showKeyChangeTag && showTempoChangeTag && <span className="mx-1">·</span>}
                            {showTempoChangeTag && <span data-tempo-event={bar.id}>
                              {tempoLabel(row.sIdx, globalBarIndex)}
                            </span>}
                          </div>
                        )}

                        {/* Repeat Start |: */}
                        {bar?.repeatStart && (
                          <BarEdgeMarker type="repeat-start" />
                        )}

                        {bar?.doubleBarStart && !bar.repeatStart
                          && !previousBar?.repeatEnd && !previousBar?.finalBar && !previousBar?.doubleBar && (
                          <BarEdgeMarker type="double-bar-start" />
                        )}

                        {/* Repeat End :| */}
                        {bar?.repeatEnd && (
                          <BarEdgeMarker type="repeat-end" />
                        )}

                        {/* Final Bar || */}
                        {bar?.finalBar && !bar?.repeatEnd && (
                          <BarEdgeMarker type="final-bar" />
                        )}

                        {bar?.doubleBar && !bar?.repeatEnd && !bar?.finalBar && (
                          <BarEdgeMarker type="double-bar" />
                        )}

                        {/* Ending 1. to 4. */}
                        {bar?.ending && (
                          <div
                            data-sheet-ending-bracket={bar.ending}
                            className={`sheet-ending-bracket absolute ${endingTopClass} h-[12px] border-t-[2px] border-gray-950 z-10 pointer-events-none ${isEndingStart ? `${getEndingLeftOffsetClass(endingLeftBarlineType)} border-l-[2px]` : ENDING_LEFT_OFFSETS.normal} ${isEndingEnd ? `${getEndingRightOffsetClass(endingRightBarlineType)} border-r-[2px]` : ENDING_RIGHT_OFFSETS.normalMeasure}`}
                          >
                             {isEndingStart && (
                               <span
                                 data-sheet-ending-number={bar.ending}
                                 data-sheet-ending-multiple={hasMultipleEndingNumbers ? true : undefined}
                                 className={`sheet-ending-number absolute left-[2px] -top-[1px] inline-flex items-center justify-start font-semibold leading-none text-gray-950 ${
                                   hasMultipleEndingNumbers
                                     ? 'text-[11px] tracking-[-0.02em]'
                                     : 'text-[13px] tracking-[0.01em]'
                                 }`}
                               >
                                 {endingDisplayText}
                               </span>
                             )}
                          </div>
                        )}

                        {bar?.leftMarker && (
                          <NavigationMarkerIcon
                            marker={bar.leftMarker}
                            side="left"
                            onClick={onElementClick ? (event) => emitElementClick(event, row.sIdx, row.startBIdx + bIdx, 'marker') : undefined}
                          />
                        )}

                        {bar?.rightMarker && (
                          <NavigationMarkerIcon
                            marker={bar.rightMarker}
                            side="right"
                            onClick={onElementClick ? (event) => emitElementClick(event, row.sIdx, row.startBIdx + bIdx, 'marker') : undefined}
                          />
                        )}

                        {leftNavigationText && (
                          <NavigationTextTag
                            text={leftNavigationText}
                            side="left"
                            className={bar?.leftMarker ? 'left-5' : ''}
                            onClick={onElementClick ? (event) => emitElementClick(event, row.sIdx, row.startBIdx + bIdx, 'marker') : undefined}
                          />
                        )}

                        {rightNavigationText && (
                          <NavigationTextTag
                            text={rightNavigationText}
                            side="right"
                            placement={isRightTextOnlyMarker && !hasLyrics ? 'inside-bottom' : 'top'}
                            variant={isRightTextOnlyMarker ? 'highlight' : 'plain'}
                            className={isRightTextOnlyMarker ? 'text-[10px]' : bar?.rightMarker ? 'right-5' : ''}
                            onClick={onElementClick ? (event) => emitElementClick(event, row.sIdx, row.startBIdx + bIdx, 'marker') : undefined}
                          />
                        )}

                        {(isClosedCell || (isUnusedBar && !row.addSectionAfter)) && (
                          <div data-preview-unused-line className="absolute inset-0 z-[1] flex items-center pointer-events-none">
                            <div className="h-[2px] w-full bg-gray-400" />
                          </div>
                        )}

                        {isClosedCell && onElementClick && (
                          <button
                            type="button"
                            data-preview-closed-hit
                            data-preview-edit-anchor={`${previewIdentity || 'preview'}|${section?.id || row.sIdx}|${bar.id || globalBarIndex}|chords|0`}
                            className="absolute inset-0 z-[2] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-indigo-500 print:hidden"
                            aria-label={language === 'zh' ? '已關閉的小節，開啟編輯' : 'Closed bar, open editor'}
                            onClick={event => emitElementClick(event, row.sIdx, globalBarIndex, 'chords', 0)}
                          />
                        )}

                        {bar && !isClosedCell && (
                          <>
                            {bar.chordKeyUnspecified && <span data-chord-key-unspecified={bar.id} className="absolute -top-[10px] left-1 z-40 rounded bg-amber-50 px-1 text-[8px] font-medium text-amber-800">{language === 'zh' ? '調性未標 · 原譜級數' : 'Key unspecified · source degrees'}</span>}
                            {bar.chordKeyUnspecified && !bar.chordTimingUnspecified && bar.annotation && <details className="absolute right-1 top-0 z-40 print:hidden" onClick={event=>event.stopPropagation()}><summary aria-label={language==='zh'?'原譜註記':'Source annotation'} className="cursor-pointer list-none text-[8px] text-slate-500">{language==='zh'?'註':'Note'}</summary><div className="fixed bottom-12 left-3 right-3 rounded-lg border border-slate-300 bg-white p-3 text-xs leading-5 text-slate-700 shadow-lg sm:absolute sm:bottom-full sm:left-auto sm:right-0 sm:w-72">{renderAnnotation(value => value)}</div></details>}
                            {(() => {
                              const showBottomLane = showBottomRhythmLane || hasRiff || labelSharesNotationLane;

                              return (
                                <>
                            {/* Annotation */}
                            {bar.annotation && !bar.chordTimingUnspecified && !bar.chordKeyUnspecified && (
                              <div
                                data-score-field="annotation"
                                data-preview-hover-field={onElementClick ? 'annotation' : undefined}
                                className={`absolute -top-[10px] z-10 inline-flex items-center rounded-sm border px-1.5 py-0.5 text-[9px] font-black tracking-[0.05em] leading-none whitespace-nowrap cursor-pointer transition-colors ${
                                  showKeyChangeTag || showTempoChangeTag || (row.splitLastBar && isRightEdge)
                                    ? 'right-1'
                                    : (isEndingStart ? 'left-7' : 'left-1')
                                }`}
                                style={getSectionBadgeStyle(colors.accent)}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  emitElementClick(e, row.sIdx, row.startBIdx + bIdx, 'annotation');
                                }}
                              >
                                {renderAnnotation(formatBarAnnotation)}
                              </div>
                            )}
                            {unisonMarkStyle && (
                              <div
                                data-score-field="unisonMark"
                                role={onElementClick ? 'button' : undefined}
                                tabIndex={onElementClick ? 0 : undefined}
                                aria-label={onElementClick ? (language === 'zh' ? '編輯齊奏標記' : 'Edit unison mark') : undefined}
                                className={`${onElementClick ? 'cursor-pointer pointer-events-auto after:absolute after:-inset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current' : 'pointer-events-none'} absolute right-1 z-10 inline-flex items-center rounded-sm border px-1.5 py-0.5 text-[9px] font-black tracking-[0.05em] leading-none whitespace-nowrap ${
                                  bar.annotation || showKeyChangeTag || showTempoChangeTag || bar.ending ? 'top-[2px]' : '-top-4'
                                }`}
                                style={unisonMarkStyle}
                                onClick={onElementClick ? event => { event.stopPropagation(); emitElementClick(event, row.sIdx, globalBarIndex, 'marker'); } : undefined}
                                onKeyDown={onElementClick ? event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.currentTarget.click(); } } : undefined}
                              >
                                {language === 'zh' ? '齊奏' : 'Unison'}
                              </div>
                            )}
                            {bar.timeSignature && !bar.partialMeasure && !showSectionGutterTimeSignature && (
                              <div
                                data-preview-inline-time-signature
                                data-preview-suppress-pan={canDragLabelLane && showInlineTimeSignatureBarLabel ? true : undefined}
                                className={`absolute ${inlineTimeSignaturePositionClass} z-10 flex w-5 flex-col items-center justify-center text-[19px] font-semibold italic leading-[0.78] text-[#1e3a8a] select-none ${
                                  canDragLabelLane && showInlineTimeSignatureBarLabel ? 'pointer-events-auto active:cursor-grabbing sm:cursor-grab' : 'pointer-events-none'
                                } ${bar.repeatStart ? 'left-2.5' : 'left-1.5'}`}
                                style={canDragLabelLane && showInlineTimeSignatureBarLabel ? { WebkitUserSelect: 'none', userSelect: 'none' } : undefined}
                                title={canDragLabelLane && showInlineTimeSignatureBarLabel ? getLabelLaneDragTitle(language) : undefined}
                                onMouseDown={canDragLabelLane && showInlineTimeSignatureBarLabel ? (event) => event.stopPropagation() : undefined}
                                onPointerDown={canDragLabelLane && showInlineTimeSignatureBarLabel ? (event) => handleLabelLanePointerDown(event, row.sIdx, row.startBIdx + bIdx, labelLane) : undefined}
                                onPointerMove={canDragLabelLane && showInlineTimeSignatureBarLabel ? handleLabelLanePointerMove : undefined}
                                onPointerUp={canDragLabelLane && showInlineTimeSignatureBarLabel ? finishLabelLaneDrag : undefined}
                                onPointerCancel={canDragLabelLane && showInlineTimeSignatureBarLabel ? cancelLabelLaneDrag : undefined}
                                aria-hidden="true"
                              >
                                <span>{displayNumerator}</span>
                                {displayDenominator && <span>{displayDenominator}</span>}
                              </div>
                            )}
                            {showInlineTimeSignatureBarLabel && (
                              renderBarLabelBadge(
                                `absolute ${inlineTimeSignatureLabelBottomClass} z-10 flex h-[14px] w-[30px] items-center justify-center rounded-sm border border-black bg-gray-300/70 px-1 mix-blend-multiply leading-none transition-colors ${
                                  bar.repeatStart ? 'left-1.5' : 'left-0.5'
                                } ${onElementClick ? 'cursor-pointer' : ''}`,
                                { shrink: true, inlineTimeSignature: true }
                              )
                            )}
                            {/* Chords */}
                                  {(() => {
                                    const target = section?.id && bar.id ? { sectionId: section.id, barId: bar.id } : null;
                                    const controls = target ? timingControls : undefined;
                                    const candidate = controls && target && bar.chordTimingUnspecified
                                      ? controls.reviews.get(timingBarKey(target.sectionId, target.barId)) : undefined;
                                    const review = candidate?.beats === beatsPerBar ? candidate : undefined;
                                    const primaryBar = review ? barWithReviewedTiming(bar, review) : bar;
                                    const moveProps = (source: BeatMove) => controls ? beatHandle(source, displayBarChord(source.chord), language) : {};
                                    const sourceNote = bar.annotation && <details className="absolute right-1 top-0 z-40 print:hidden" onClick={event => event.stopPropagation()}>
                                      <summary aria-label={language === 'zh' ? '原譜註記' : 'Source annotation'} className="cursor-pointer list-none text-[9px] text-slate-500">{language === 'zh' ? '註' : 'Note'}</summary>
                                      <div className="fixed bottom-12 left-3 right-3 whitespace-pre-wrap rounded-lg border border-slate-300 bg-white p-3 text-xs leading-5 text-slate-700 shadow-lg sm:absolute sm:bottom-full sm:left-auto sm:right-0 sm:w-72">{renderAnnotation(value => value)}</div>
                                    </details>;
                                    const renderPrimaryChords = (orderedChords = primaryBar.chords, untimedPass?: number, bar = primaryBar) => {
                                    if (bar.chordTimingUnspecified) return <div data-untimed-measure-chords={bar.id} className={`flex min-w-0 w-full flex-col gap-3 ${contentLeftInsetClass}`}>
                                      <span className="text-[8px] font-medium text-amber-700">{untimedPass ? (language==='zh'?`第${untimedPass}遍 · 拍位待核`:`Pass ${untimedPass} · timing unspecified`) : (language==='zh'?'拍位待核':'Timing unspecified')}</span>
                                      <div role={onElementClick?'button':undefined} tabIndex={onElementClick?0:undefined} aria-label={language==='zh'?'編輯小節和弦順序':'Edit chord order in measure'} data-preview-hover-field={onElementClick?'chords':undefined} className="min-w-0 w-full" onClick={event=>emitElementClick(event,row.sIdx,row.startBIdx+bIdx,'chords')} onKeyDown={event=>{if(onElementClick&&(event.key==='Enter'||event.key===' ')){event.preventDefault();emitElementClick(event as unknown as React.MouseEvent<HTMLElement>,row.sIdx,row.startBIdx+bIdx,'chords')}}}>
                                        <AutoShrink align="left" minScale={0} fitNarrow shrinkAxis="x-only" className="h-[24px] items-end !overflow-visible"><div className="inline-flex items-end gap-x-3 whitespace-nowrap">{orderedChords.filter(chord=>chord.trim()).map((chord,index)=><span key={index} data-audition-edit-target={onElementClick ? true : undefined} data-untimed-chord data-audition-token={index} className="inline-flex min-w-0"><FormattedChord chordString={displayBarChord(chord)} compactModifier={compactModifier} nashvilleFontFamily={nashvilleFontFamily} chordFontFamily={chordFontFamily}/></span>)}</div></AutoShrink>
                                      </div>
                                      {sourceNote}
                                    </div>;
                                    const renderRhythmInChordLane = showRhythmInChordLane;

                                    if (renderRhythmInChordLane) {
                                      return (
                                        <div
                                          data-preview-edit-anchor={`${previewIdentity || 'preview'}|${section?.id || row.sIdx}|${bar.id || row.startBIdx + bIdx}|rhythm|all`}
                                          data-preview-hover-field={onElementClick ? 'rhythm' : undefined}
                                          className={`relative z-[30] flex flex-1 items-center justify-center w-full h-full cursor-pointer transition-colors rounded ${notationLaneHitClass} ${contentLeftInsetClass}`}
                                          onClick={(event) => emitElementClick(event, row.sIdx, row.startBIdx + bIdx, 'rhythm')}
                                        >
                                          <div className="relative z-[1] w-full max-w-full overflow-visible">
                                            <RhythmVoiceStack
                                              voices={extraVoices}
                                              scoreOnsetCenter={scoreOnsetCenter}
                                              previousVoices={bIdx === 0 ? (previousRhythmBar as Bar | undefined)?.rhythmVoices : undefined}
                                              previousTimeSignature={previousRhythmTimeSignature}
                                              nextVoices={nextRhythmBar?.rhythmVoices}
                                              nextLineVoices={nextLineBar?.rhythmVoices}
                                              nextLineMeter={nextLineMeter}
                                              continuesOnNextLine={Boolean(nextLineBar && rhythmStartsWithTieTarget(nextLineBar.rhythm, nextLineMeter!))}
                                              activeVoiceId={activeRhythmCursor?.voiceId}
                                              onVoiceInsertSelect={onElementClick ? (voiceId, unit, event) => emitRhythmSelection(unit, event, voiceId) : undefined}
                                              primaryLabel={primaryLabel('rhythm', row.sIdx, globalBarIndex)}
                                              notation={bar.rhythm || ''}
                                              timeSignature={effectiveTimeSignature}
                                              compact
                                              scale={1.34}
                                              beamStrokeScale={1.14}
                                              tieFontScale={0.88}
                                              tieFromPrevious={showIncomingRhythmTie}
                                              nextNotationForCrossBar={nextRhythmBar?.rhythm}
                                              nextTimeSignatureForCrossBar={nextRhythmTimeSignature}
                                              color={rhythmMarkColor}
                                              className="w-full"
                                              selectionMode="insert"
                                              selectedInsertIndex={activeRhythmCursor?.cursorUnit ?? null}
                                              showInsertCursor={Boolean(activeRhythmCursor)}
                                              onInsertSelect={onElementClick ? emitRhythmSelection : undefined}
                                            />
                                          </div>
                                        </div>
                                      );
                                    }

                                    const timedEvents = getChordEvents(bar, beatsPerBar);
                                    const selectedEvent = isActiveChordEditBar && resolvedActiveChordSlot
                                      ? timedEvents.find(entry => entry.beat === resolvedActiveChordSlot.slotIndex &&
                                        (resolvedActiveChordSlot.offset === undefined ? entry.subdivisionIndex === null : entry.offset === resolvedActiveChordSlot.offset))
                                      : undefined;
                                    const restOwnership = scoreOnsetCenter && timedEvents.some(event => getChordRestBase(event.chord) === 'h')
                                      ? getChordDisplaySlotOwnership(bar.chords, beatsPerBar) : undefined;
                                    const renderChordBeatTargets = (weights = Array.from({ length: beatsPerBar }, () => 1), gap = 0) => (onElementClick || isActiveChordEditBar) ? <div data-preview-edit-ui className="absolute inset-x-0 bottom-0 z-10 grid h-[28px]" style={{ gridTemplateColumns: weights.map(weight => `minmax(0, ${weight}fr)`).join(' '), columnGap: gap }}>
                                      {Array.from({ length: beatsPerBar }, (_, beat) => {
                                        const owner = restOwnership?.[beat];
                                        if (owner?.covered) return null;
                                        const selected = isActiveChordEditBar && resolvedActiveChordSlot?.slotIndex === beat;
                                        return <div key={beat} data-preview-slot-hit data-preview-slot-index={beat} data-preview-hover-field="chords"
                                          style={owner && owner.span > 1 ? { gridColumn: `span ${owner.span}` } : undefined}
                                          data-preview-edit-anchor={`${previewIdentity || 'preview'}|${section?.id || row.sIdx}|${bar.id}|chords|${beat}`}
                                          className={`relative pointer-events-auto z-10 cursor-pointer rounded-[4px] ${selected ? PREVIEW_CHORD_SLOT_ACTIVE_CLASS : ''}`}
                                          onClick={event => { event.stopPropagation(); emitElementClick(event, row.sIdx, row.startBIdx + bIdx, 'chords', beat); }}>
                                          {selected && !selectedEvent && <PreviewChordInputCaret className="absolute bottom-[4px] left-[5px]"
                                            style={resolvedActiveChordSlot?.offset ? { left: `${resolvedActiveChordSlot.offset * 100}%` } : undefined} />}
                                        </div>;
                                      })}
                                    </div> : null;
                                    // Beat rests have a timed attack too. Whole-bar symbols retain their dedicated engraving.
                                    const canAlignChords = timedEvents.length > 0 && timedEvents.every(entry => !isWholeRestChord(entry.chord) && (!/^(?:0|%|\|)/.test(entry.chord.trim()) || (scoreOnsetCenter && getChordRestBase(entry.chord))));
                                    const alignedAnchors = canAlignChords ? chordBeatAnchors(timedEvents, beatsPerBar) : null;
                                    if (alignedAnchors) {
                                      const glyphs = timedEvents.map(entry => displayBarChord(entry.chord));
                                      return <div className="relative">{renderChordBeatTargets()}<NotationAlignedChordRow alignToRhythm={Boolean(scoreOnsetCenter)} anchors={alignedAnchors} spans={timedEvents.map((_, index) => chordAttackSpan(timedEvents, index))}
                                      measurementKey={JSON.stringify([glyphs, compactModifier, nashvilleFontFamily, chordFontFamily, Boolean(bar.ending), scoreOnsetCenter ? [extraVoices.map(voice => voice.id), !!bar.rhythm?.trim(), hasRiff] : null])}
                                      continuations={timedEvents.map(entry => entry.chord.trim() === '/')}
                                      balanceSpacing={timedEvents.length === beatsPerBar && timedEvents.every((entry, index) => entry.beat === index && entry.offset === 0)}
                                      labels={timedEvents.map(entry => { const group = timedEvents.filter(item => item.beat === entry.beat); return chordBeatGroupLabels(group)[group.indexOf(entry)]; })}
                                      className={contentLeftInsetClass}>
                                      {timedEvents.map((entry, index) => <div key={index}
                                        style={onElementClick ? { zIndex: 11 } : undefined} data-audition-edit-target={onElementClick ? true : undefined} data-audition-beat={entry.beat} data-audition-offset={entry.offset} data-chord-event-position={chordEventLabel(entry.beat, entry.offset)}
                                        aria-label={chordEventLabel(entry.beat, entry.offset)}
                                        {...moveProps(entry)} data-audition-token={review && entry.chord !== '/' ? review.positions.indexOf(entry.beat) : undefined}
                                        data-chord-beat-offset={entry.offset || undefined}
                                        data-chord-beat-position={entry.offset ? chordEventLabel(entry.beat, entry.offset) : undefined}
                                        data-chord-event-kind={entry.subdivisionIndex === null ? 'primary' : 'additional'}
                                        data-preview-owner-slot={entry.subdivisionIndex === null ? entry.beat : undefined}
                                        className="relative flex h-[24px] min-w-max items-end"
                                        onClick={event => { event.stopPropagation(); emitElementClick(event, row.sIdx, row.startBIdx + bIdx, 'chords', entry.beat, entry.rawIndex ?? undefined); }}>
                                        {entry.chord ? <FormattedChord chordString={glyphs[index]} compactModifier={compactModifier} nashvilleFontFamily={nashvilleFontFamily} chordFontFamily={chordFontFamily}
                                          color={entry.rawIndex === null ? undefined : getChordMarkTextColor(bar, entry.rawIndex)} specialLabel={entry.rawIndex === null ? undefined : getChordSpecialLabel(bar, entry.rawIndex, language)}
                                          avoidEndingCollision={Boolean(bar.ending && entry.beat === 0)} /> : <PreviewChordInputCaret />}
                                        {entry.chord && entry === selectedEvent && <PreviewChordInputCaret className="absolute bottom-px -right-[3px]" />}
                                      </div>)}
                                    </NotationAlignedChordRow></div>;
                                    }

                                    if (bar.chordSubdivisions?.length) {
                                      return <div className="relative">{renderChordBeatTargets(chordBeatTrackWeights(timedEvents, beatsPerBar), 6)}<div data-subbeat-chord-row className={`grid w-full min-w-0 items-end ${contentLeftInsetClass}`} style={{gridTemplateColumns:chordBeatTrackWeights(timedEvents,beatsPerBar).map(weight=>`minmax(0, ${weight}fr)`).join(' '),columnGap:6}}>
                                        {Array.from({length:beatsPerBar}, (_,beat) => {
                                          const beatEvents = timedEvents.filter(entry => entry.beat === beat);
                                          return <ChordBeatGroup key={beat} beat={beat} offset={beatEvents[0]?.offset ?? 0} labels={chordBeatGroupLabels(beatEvents)}>
                                            {beatEvents.map((entry,index) => <div key={index} {...moveProps(entry)} style={onElementClick ? { zIndex: 11 } : undefined} data-audition-edit-target={onElementClick ? true : undefined} data-audition-beat={entry.beat} data-audition-offset={entry.offset} data-chord-event-position={chordEventLabel(entry.beat,entry.offset)} data-chord-event-kind={entry.subdivisionIndex === null ? 'primary' : 'additional'} className="relative min-w-max" onClick={event=>{event.stopPropagation();emitElementClick(event,row.sIdx,row.startBIdx+bIdx,'chords',entry.beat,entry.rawIndex ?? undefined);}}>
                                              <span className="sr-only">{chordEventLabel(entry.beat,entry.offset)}</span>
                                              <div className="flex h-[24px] items-end overflow-visible">
                                                <FormattedChord chordString={displayBarChord(entry.chord)} compactModifier={compactModifier} nashvilleFontFamily={nashvilleFontFamily} chordFontFamily={chordFontFamily} color={entry.rawIndex === null ? undefined : getChordMarkTextColor(bar,entry.rawIndex)} specialLabel={entry.rawIndex === null ? undefined : getChordSpecialLabel(bar,entry.rawIndex,language)}/>
                                              </div>
                                              {entry === selectedEvent && <PreviewChordInputCaret className="absolute bottom-px -right-[3px]" />}
                                            </div>)}
                                          </ChordBeatGroup>;
                                        })}
                                      </div></div>;
                                    }

                                      const chordSlotOwnership = getChordDisplaySlotOwnership(bar.chords, beatsPerBar);
                                      const occupiedChordAnchors = (() => {
                                        const anchors = chordSlotOwnership.flatMap((entry, slotIndex) => {
                                          if (!entry?.chord || entry.covered) return [];
                                          return [{ chord: entry.chord, chordIndex: entry.rawIndex, slotIndex, span: entry.span }];
                                        });
                                        return anchors.map((anchor, index) => {
                                          const nextSlotIndex = anchors[index + 1]?.slotIndex ?? beatsPerBar;
                                          const slotsUntilNext = Math.max(1, nextSlotIndex - anchor.slotIndex);
                                          return { ...anchor, slotsUntilNext };
                                        });
                                      })();
                                    const centeredWholeRestAnchor = occupiedChordAnchors.length === 1
                                      && (isWholeRestChord(occupiedChordAnchors[0]?.chord) || isMultiMeasureRestChord(occupiedChordAnchors[0]?.chord))
                                      ? occupiedChordAnchors[0]
                                      : null;
                                    const renderBeatSlotChordGrid = (className: string) => (
                                      <ChordFitGrid
                                        evenSpacing={occupiedChordAnchors.length === beatsPerBar && occupiedChordAnchors.every(anchor => anchor.span === 1 && anchor.chord.trim() !== '/' && !getChordBeatOffset(bar, anchor.chordIndex))}
                                        className={className}
                                        style={{ gridTemplateColumns: `var(--chord-fit-columns, repeat(${beatsPerBar}, minmax(0, 1fr)))` }}
                                        onClick={(event) => emitElementClick(event, row.sIdx, row.startBIdx + bIdx, 'chords')}
                                      >
                                        {Array.from({ length: beatsPerBar }, (_, slotIndex) => {
                                          const ownership = chordSlotOwnership[slotIndex];
                                          if (ownership?.covered) return null;
                                          const isSelectedSlot = Boolean(
                                            resolvedActiveChordSlot
                                            && resolvedActiveChordSlot.sectionId === section?.id
                                            && resolvedActiveChordSlot.barId === bar.id
                                            && resolvedActiveChordSlot.slotIndex === slotIndex
                                          );
                                          const slotHasChord = Boolean(displayChordEntries[slotIndex]?.chord);
                                          const slotSpan = ownership?.span ?? 1;
                                          return (
                                            <div
                                              key={`slot-hit-${slotIndex}`}
                                              data-preview-slot-hit
                                              data-preview-slot-index={slotIndex}
                                              data-preview-edit-anchor={`${previewIdentity || 'preview'}|${section?.id || row.sIdx}|${bar.id || row.startBIdx + bIdx}|chords|${slotIndex}`}
                                              aria-hidden="true"
                                              data-preview-hover-field={onElementClick ? 'chords' : undefined}
                                              className={`relative h-[26px] rounded-[4px] transition-shadow ${onElementClick ? 'pointer-events-auto z-10 cursor-pointer' : 'pointer-events-none'} ${isSelectedSlot ? PREVIEW_CHORD_SLOT_ACTIVE_CLASS : ''}`}
                                              style={{ gridColumn: `${slotIndex + 1} / span ${slotSpan}`, gridRow: '1' }}
                                              onClick={event => emitElementClick(event, row.sIdx, row.startBIdx + bIdx, 'chords', slotIndex)}
                                            >
                                              {isSelectedSlot && !slotHasChord && <PreviewChordInputCaret className="absolute bottom-[4px] left-[5px]" />}
                                            </div>
                                          );
                                        })}
                                        {(() => {
                                          const fullRenderedAnchors = occupiedChordAnchors.map((anchor) => {
                                            const renderedChord = displayBarChord(anchor.chord);
                                            return {
                                              ...anchor,
                                              renderedChord,
                                              trimmedChord: renderedChord.trim()
                                            };
                                          });
                                          const meaningfulFullRenderedAnchors = fullRenderedAnchors.filter((anchor) => anchor.trimmedChord !== '/');
                                          const shouldAbbreviateCrowdedQuality = meaningfulFullRenderedAnchors.length === 3
                                            && meaningfulFullRenderedAnchors.some((anchor) => hasCrowdedAbbreviatableChordQuality(anchor.renderedChord));
                                          const renderedAnchors = shouldAbbreviateCrowdedQuality
                                            ? fullRenderedAnchors.map((anchor) => {
                                                const renderedChord = displayBarChord(anchor.chord, true);
                                                return {
                                                  ...anchor,
                                                  renderedChord,
                                                  trimmedChord: renderedChord.trim()
                                                };
                                              })
                                            : fullRenderedAnchors;
                                          return renderedAnchors.map((anchor) => {
                                            const { renderedChord } = anchor;
                                            const beatOffset = getChordBeatOffset(bar, anchor.chordIndex);
                                            const isSelectedChord = Boolean(
                                              resolvedActiveChordSlot
                                              && resolvedActiveChordSlot.sectionId === section?.id
                                              && resolvedActiveChordSlot.barId === bar.id
                                              && resolvedActiveChordSlot.slotIndex === anchor.slotIndex
                                            );
                                            // Free space up to the next chord is engraving room,
                                            // not additional beat ownership or a different onset.
                                            const engravingSpan = Math.max(anchor.span, anchor.slotsUntilNext);

	                                            return (
	                                              <div
	                                                key={`${row.sIdx}-${row.startBIdx + bIdx}-slot-${anchor.slotIndex}`}
	                                                data-preview-token-span={anchor.span}
	                                                data-audition-edit-target={onElementClick ? true : undefined} data-preview-owner-slot={anchor.slotIndex}
                                                  data-chord-engraving-span={engravingSpan}
                                                  data-chord-beat-offset={beatOffset}
                                                  data-chord-beat-position={beatOffset ? chordBeatPositionLabel(anchor.slotIndex, beatOffset) : undefined}
	                                                className="pointer-events-none flex h-[24px] min-w-0 items-end px-[1px] sm:px-[3px]"
	                                                style={{ gridColumn: `${anchor.slotIndex + 1} / span ${engravingSpan}`, gridRow: '1', position: 'relative' }}
	                                                  onClick={(event) => {
	                                                  event.stopPropagation();
	                                                  emitElementClick(event, row.sIdx, row.startBIdx + bIdx, 'chords', anchor.slotIndex, anchor.chordIndex);
                                                }}
                                              >
                                                {beatOffset && <span data-chord-beat-label style={{ left: `calc(${beatOffset / engravingSpan * 100}% + 3px)` }} className="pointer-events-none absolute -top-[5px] text-[8px] font-medium leading-none text-slate-600">{chordBeatPositionLabel(anchor.slotIndex, beatOffset)}</span>}
                                                <FittedBeatChord
                                                  startOffsetFraction={beatOffset ? beatOffset / engravingSpan : 0}
	                                                >
	                                                  <div {...moveProps({ beat: anchor.slotIndex, offset: beatOffset ?? 0, chord: anchor.chord })} className={`pointer-events-auto ${renderedChord === '/' ? 'flex' : 'inline-flex'} min-w-0 origin-center items-end leading-none`}>
	                                                    <FormattedChord
	                                                      chordString={renderedChord}
	                                                      compactModifier={compactModifier}
                                                      abbreviateMajorQuality={shouldAbbreviateCrowdedQuality}
                                                      nashvilleFontFamily={nashvilleFontFamily}
                                                      chordFontFamily={chordFontFamily}
                                                      color={getChordMarkTextColor(bar, anchor.chordIndex)}
                                                      specialLabel={getChordSpecialLabel(bar, anchor.chordIndex, language)}
                                                      avoidEndingCollision={Boolean(bar.ending && anchor.slotIndex === 0)}
                                                    />
                                                    {isSelectedChord && <PreviewChordInputCaret className="mb-px ml-px" />}
                                                  </div>
                                                </FittedBeatChord>
                                              </div>
                                            );
                                          });
                                        })()}
                                      </ChordFitGrid>
                                    );
                                    const hasCenteredPercentRepeat = occupiedChordAnchors.length === 1 && occupiedChordAnchors[0].chord.trim() === '%';
                                    const isCenteredSpecialSelected = Boolean(
                                      resolvedActiveChordSlot
                                      && resolvedActiveChordSlot.sectionId === section?.id
                                      && resolvedActiveChordSlot.barId === bar.id
                                      && resolvedActiveChordSlot.slotIndex === 0
                                    );

                                    if (hasCenteredPercentRepeat) {
                                      return (
                                        <div
                                          data-preview-token-span={beatsPerBar}
                                          data-preview-owner-slot="0"
                                          data-preview-hover-field={onElementClick ? 'chords' : undefined}
                                          className={`relative flex-1 flex items-center justify-center w-full h-full cursor-pointer rounded ${contentLeftInsetClass}`}
                                          onClick={(event) => emitElementClick(event, row.sIdx, row.startBIdx + bIdx, 'chords')}
                                        >
                                          {isCenteredSpecialSelected && <span data-preview-edit-ui className={PREVIEW_CENTERED_CHORD_ACTIVE_CLASS} />}
                                          <FormattedChord
                                            chordString="%"
                                            nashvilleFontFamily={nashvilleFontFamily}
                                            chordFontFamily={chordFontFamily}
                                            color={getChordMarkTextColor(bar, 0)}
                                            specialLabel={getChordSpecialLabel(bar, 0, language)}
                                          />
                                        </div>
                                      );
                                    }

                                    if (centeredWholeRestAnchor) {
                                      return (
                                        <div
                                          data-preview-token-span={beatsPerBar}
                                          data-preview-owner-slot="0"
                                          data-preview-hover-field={onElementClick ? 'chords' : undefined}
                                          className={`relative flex flex-1 h-full w-full items-center justify-center cursor-pointer rounded transition-colors ${contentLeftInsetClass}`}
                                          onClick={(event) => emitElementClick(event, row.sIdx, row.startBIdx + bIdx, 'chords')}
                                        >
                                          {isCenteredSpecialSelected && <span data-preview-edit-ui className={PREVIEW_CENTERED_CHORD_ACTIVE_CLASS} />}
                                          <FormattedChord
                                            chordString={displayBarChord(centeredWholeRestAnchor.chord)}
                                            compactModifier={compactModifier}
                                            nashvilleFontFamily={nashvilleFontFamily}
                                            chordFontFamily={chordFontFamily}
                                            restSpan={isMultiMeasureRestChord(centeredWholeRestAnchor.chord) ? restSpan : 1}
                                            color={getChordMarkTextColor(bar, centeredWholeRestAnchor.chordIndex)}
                                            specialLabel={getChordSpecialLabel(bar, centeredWholeRestAnchor.chordIndex, language)}
                                          />
                                        </div>
                                      );
                                    }

                                    return (
                                      renderBeatSlotChordGrid(
                                        `flex-1 grid w-full content-start items-start pt-[3px] cursor-pointer transition-colors rounded ${contentLeftInsetClass}`
                                      )
                                    );
                                    };
                                    const renderEditableChords = () => {
                                      const content = renderPrimaryChords();
                                      if (!controls || !target || primaryBar.chordTimingUnspecified
                                          || !getChordEvents(primaryBar, beatsPerBar).some(entry => movableHarmony(entry.chord))) return content;
                                      const positionsAfterMove = (positions: number[], source: BeatMove, to: number) =>
                                        positions.map(beat => beat === source.beat ? to : beat);
                                      return <ChordBeatDragLane key={JSON.stringify([previewIdentity, target.sectionId, target.barId])} beats={beatsPerBar} language={language}
                                        renderChord={(source, destination) => {
                                          const located = destination && findSongBar(song, destination);
                                          let label = displayBarChord(source.chord);
                                          if (located) {
                                            const { sectionIndex, barIndex } = located;
                                            const written = songKeyStates.barActiveKeys[sectionIndex][barIndex];
                                            const play = getPlayKey(displayKeyStates.barActiveKeys[sectionIndex][barIndex], capo);
                                            label = located.bar.chordKeyUnspecified ? source.chord : getDisplayedChordString(source.chord,
                                              getTransposeOffset(written, play), play, song.showNashvilleNumbers, false, written);
                                          }
                                          return <FormattedChord chordString={label} nashvilleFontFamily={nashvilleFontFamily} chordFontFamily={chordFontFamily}/>;
                                        }}
                                        transfer={review ? undefined : (source, destination, commit) => {
                                          const origin = { ...target, beat: source.beat, beats: beatsPerBar };
                                          if (transferChartChord(song, origin, source, destination) === song) return false;
                                          if (commit) controls.onEdit(target, { kind: 'transfer', source, beats: beatsPerBar, destination });
                                          return true;
                                        }}
                                        canMove={(source, to, targetOffset) => {
                                          if (moveChordToBeat(primaryBar, beatsPerBar, source, to, { targetOffset }) === primaryBar) return false;
                                          return !review || positionsAfterMove(review.positions, source, to).every((beat, i, all) => i === 0 || beat > all[i - 1]);
                                        }}
                                        onMove={(source, to, toOffset) => controls.onEdit(target, review
                                          ? { kind: 'review', review, positions: positionsAfterMove(review.positions, source, to) }
                                          : { kind: 'move', source, to, toOffset, beats: beatsPerBar })}>{content}</ChordBeatDragLane>;
                                    };
                                    if (review && controls && target) {
                                      return <>
                                        <div data-timing-review data-preview-edit-ui className="flex w-full min-w-0 flex-col print:hidden">
                                          {review.manual && (
                                            <button className="timing-review-action" type="button" data-preview-only-control
                                              onClick={event => {
                                                event.stopPropagation();
                                                emitElementClick(event, row.sIdx, row.startBIdx + bIdx, 'chords', 0);
                                              }}>
                                              {language === 'zh' ? '待人工 · 核對拍位…' : 'Review timing…'}
                                            </button>
                                          )}
                                          {renderEditableChords()}
                                          {sourceNote}
                                        </div>
                                        <div data-timing-print-source className="hidden print:block">{renderPrimaryChords(bar.chords, undefined, bar)}</div>
                                      </>;
                                    }
                                    if (!bar.chordPassVariants?.length) return renderEditableChords();
                                    if (bar.chordTimingUnspecified) return <div data-chord-pass-stack className="flex w-full min-w-0 flex-col gap-2">{bar.chordPassVariants.map(variant=><div key={variant.pass} data-chord-pass={variant.pass}>{renderPrimaryChords(variant.chords,variant.pass)}</div>)}<div data-chord-pass="1">{renderPrimaryChords()}</div></div>;
                                    return <div data-chord-pass-stack className="flex w-full min-w-0 flex-1 flex-col">
                                      {bar.chordPassVariants.map(variant => {
                                        const events = getChordPassEvents(bar, beatsPerBar, variant.pass);
                                        return <div key={variant.pass} data-chord-pass={variant.pass} data-preview-hover-field={onElementClick ? 'chords' : undefined} className={`relative h-[36px] min-w-0 flex-shrink-0 ${contentLeftInsetClass}`} onClick={event => { event.stopPropagation(); emitElementClick(event, row.sIdx, row.startBIdx + bIdx, 'chords'); }}>
                                          <span className="block px-[3px] text-[8px] font-bold leading-[10px] text-slate-600">{language === 'zh' ? `第${variant.pass}遍` : `Pass ${variant.pass}`}</span>
                                          <div className="grid w-full min-w-0 items-end" style={{gridTemplateColumns:chordBeatTrackWeights(events,beatsPerBar).map(weight=>`minmax(0, ${weight}fr)`).join(' '),columnGap:6}}>
                                            {Array.from({length:beatsPerBar}, (_,beat) => {
                                              const beatEvents = events.filter(entry=>entry.beat===beat);
                                              return <ChordBeatGroup key={beat} beat={beat} offset={beatEvents[0]?.offset ?? 0} labels={chordBeatGroupLabels(beatEvents,true)} compact>
                                                {beatEvents.map((entry,index)=><div key={index} data-chord-pass-event-position={chordEventLabel(entry.beat,entry.offset)} className="flex h-[24px] min-w-max items-end">
                                                  {entry.offset !== 0 && <span className="sr-only">{chordEventLabel(entry.beat,entry.offset)}</span>}
                                                  <FormattedChord chordString={displayBarChord(entry.chord)} compactModifier={compactModifier} nashvilleFontFamily={nashvilleFontFamily} chordFontFamily={chordFontFamily}/>
                                                </div>)}
                                              </ChordBeatGroup>;
                                            })}
                                          </div>
                                        </div>;
                                      })}
                                      <div data-chord-pass="1" className="relative flex min-h-[27px] w-full min-w-0 flex-1">{renderEditableChords()}</div>
                                    </div>;
                                  })()}
                            {hasBarLabelInContentLane && !labelSharesNotationLane && (
                              renderBarLabelBadge(`absolute ${hasLyrics ? `-top-[10px] ${leftNavigationText || bar?.annotation || bar?.ending ? 'right-2' : 'left-2'}` : 'bottom-[6px] left-1'} z-10 border border-black px-1 rounded-sm flex h-[14px] items-center bg-gray-300/70 mix-blend-multiply cursor-pointer transition-colors ${contentLeftInsetClass}`)
                            )}
                            {showBottomLane && (
                              <div
                                data-preview-bottom-lane
                                className={`absolute left-1 right-1 ${contentLeftInsetClass}`}
                                style={usesCompactNotationAnchor(bar) ? { top: compactNotationTop(bar) } : { bottom: 4 + (row.lyricHeight ?? 0) }}
                              >
	                                {showBottomRhythmLane && hasRiff ? (
	                                  <div className={`flex gap-1 ${hasThreeNotationRows ? 'items-stretch' : ''}`}>
                                    {hasBarLabelInContentLane && (
                                      <div
                                        data-preview-bar-label-column
                                        className={`flex max-w-[35%] min-w-0 flex-shrink-0 ${laneDirection} ${hasThreeNotationRows ? 'gap-1.5' : 'gap-0.5'}`}
                                      >
                                        <div className={`${sharedLaneClass} flex items-end`} style={melodyAboveRhythm ? { height: 18 + extraRhythmHeight } : undefined}>
                                          {labelLane === 'rhythm' ? (
                                            renderBarLabelBadge('border border-black px-1 rounded-sm mb-0.5 max-w-full min-w-0 flex-shrink-0 bg-gray-300/70 mix-blend-multiply z-10 flex items-center h-[14px] cursor-pointer transition-colors', { shrink: true })
                                          ) : (
                                            <span className="mb-0.5 h-[14px]" aria-hidden="true" />
                                          )}
                                        </div>
                                        <div className={`${sharedLaneClass} flex items-end`} style={melodyAboveRhythm ? { height: 18 + extraJianpuHeight } : undefined}>
                                          {labelLane === 'riff' ? (
                                            renderBarLabelBadge('border border-black px-1 rounded-sm mb-0.5 max-w-full min-w-0 flex-shrink-0 bg-gray-300/70 mix-blend-multiply z-10 flex items-center h-[14px] cursor-pointer transition-colors', { shrink: true })
                                          ) : (
                                            <span className="mb-0.5 h-[14px]" aria-hidden="true" />
                                          )}
                                        </div>
                                      </div>
                                    )}

	                                    <div className={`flex flex-1 min-w-0 ${laneDirection} ${hasThreeNotationRows ? 'gap-1.5' : 'gap-0.5'}`}>
	                                      <div className="flex items-end">
	                                        <div
	                                          data-preview-edit-anchor={`${previewIdentity || 'preview'}|${section?.id || row.sIdx}|${bar.id || row.startBIdx + bIdx}|rhythm|all`}
	                                          data-preview-hover-field={onElementClick ? 'rhythm' : undefined}
	                                          className={`relative z-[30] bg-gray-300/70 rounded-sm px-1 py-0 cursor-pointer transition-colors ${sharedLaneClass} ${notationLaneHitClass} flex-1`}
                                          style={{ height: 18 + extraRhythmHeight }}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            emitElementClick(e, row.sIdx, row.startBIdx + bIdx, 'rhythm');
                                          }}
                                        >
                                          <div className="relative z-[1] w-full">
                                            <RhythmVoiceStack
                                              voices={extraVoices}
                                              scoreOnsetCenter={scoreOnsetCenter}
                                              previousVoices={bIdx === 0 ? (previousRhythmBar as Bar | undefined)?.rhythmVoices : undefined}
                                              previousTimeSignature={previousRhythmTimeSignature}
                                              nextVoices={nextRhythmBar?.rhythmVoices}
                                              nextLineVoices={nextLineBar?.rhythmVoices}
                                              nextLineMeter={nextLineMeter}
                                              continuesOnNextLine={Boolean(nextLineBar && rhythmStartsWithTieTarget(nextLineBar.rhythm, nextLineMeter!))}
                                              activeVoiceId={activeRhythmCursor?.voiceId}
                                              onVoiceInsertSelect={onElementClick ? (voiceId, unit, event) => emitRhythmSelection(unit, event, voiceId) : undefined}
                                              primaryLabel={primaryLabel('rhythm', row.sIdx, globalBarIndex)}
                                              notation={bar.rhythm || ''}
                                              timeSignature={effectiveTimeSignature}
                                              compact
                                              accentScale={0.86}
                                              tieFromPrevious={showIncomingRhythmTie}
                                              nextNotationForCrossBar={nextRhythmBar?.rhythm}
                                              nextTimeSignatureForCrossBar={nextRhythmTimeSignature}
                                              color={rhythmMarkColor}
                                              className="w-full"
                                              selectionMode="insert"
                                              selectedInsertIndex={activeRhythmCursor?.cursorUnit ?? null}
                                              showInsertCursor={Boolean(activeRhythmCursor)}
                                              onInsertSelect={onElementClick ? emitRhythmSelection : undefined}
                                            />
                                          </div>
                                        </div>
                                      </div>

	                                      <div className="flex items-end">
	                                        <div
	                                          data-preview-edit-anchor={`${previewIdentity || 'preview'}|${section?.id || row.sIdx}|${bar.id || row.startBIdx + bIdx}|jianpu|all`}
	                                          data-preview-hover-field={onElementClick ? 'jianpu' : undefined}
	                                          className={`relative z-[30] bg-gray-300/70 rounded-sm ${riffLanePaddingXClass} py-0 flex-1 min-w-0 cursor-pointer transition-colors ${sharedLaneClass} ${notationLaneHitClass}`}
	                                          style={{ minHeight: 18 + extraJianpuHeight }}
	                                          onClick={(e) => {
                                            e.stopPropagation();
                                            emitElementClick(e, row.sIdx, row.startBIdx + bIdx, 'riff');
                                          }}
                                        >
                                          <div className="relative z-[1] w-full min-w-0">
                                            <JianpuVoiceStack
                                              voices={extraRiffVoices}
                                              showPrimary={showPrimaryRiff}
                                              showPlaceholders={Boolean(activeJianpuCursor)}
                                              activeVoiceId={activeJianpuCursor?.voiceId}
                                              activeInsertPosition={activeJianpuCursor && activeJianpuCursor.noteIndex == null ? {
                                                tokenIndex: activeJianpuCursor.beatIndex, slotIndex: activeJianpuCursor.unitIndex, slotCount: notationBeatUnits,
                                                spanSlots: activeJianpuCursor.inputUnits
                                              } : null}
                                              onVoiceTokenClick={onElementClick ? (voiceId, beat, unit, event) => emitJianpuInsertSelection(beat, unit, event, voiceId) : undefined}
                                              onVoiceNoteClick={onElementClick ? (voiceId, beat, note, event) => emitJianpuNoteSelection(beat, note, event, voiceId) : undefined}
                                              primaryLabel={primaryLabel('jianpu', row.sIdx, globalBarIndex)}
                                              notation={previewRiffNotation}
                                              compact
                                              scale={previewJianpuScale}
                                              timeSignature={effectiveTimeSignature}
                                              gridSlotCount={notationBeatUnits}
                                              color={unisonMarkColor}
                                              className="w-full min-w-0"
                                              incomingPhraseCount={jianpuArcCarries[row.sIdx]?.[globalBarIndex]?.primary.phrases ?? 0}
                                              incomingTie={jianpuArcCarries[row.sIdx]?.[globalBarIndex]?.primary.tie ?? false}
                                              previousNotationForCrossBar={previewPreviousRiffNotation}
                                              nextNotationForCrossBar={previewNextRiffNotation}
                                              nextTimeSignatureForCrossBar={nextRhythmTimeSignature}
                                              crossBarDestinationVoice={hasNarrowerNextMeasure ? 'primary' : undefined}
                                              activeNote={activeJianpuCursor?.noteIndex != null ? {
                                                tokenIndex: activeJianpuCursor.beatIndex,
                                                noteIndex: activeJianpuCursor.noteIndex
                                              } : null}
                                              onTokenClick={onElementClick ? emitJianpuInsertSelection : undefined}
                                              onNoteClick={onElementClick ? emitJianpuNoteSelection : undefined}
                                            />
                                          </div>
                                        </div>
                                      </div>
                                  </div>
                                </div>
                                ) : (
                                  <div className="flex items-end gap-1 overflow-visible" style={{ height: 18 + (showBottomRhythmLane ? extraRhythmHeight : extraJianpuHeight) }}>
                                    {hasBarLabelInContentLane && (
                                      renderBarLabelBadge('border border-black px-1 rounded-sm mb-0.5 max-w-[35%] min-w-0 flex-shrink-0 bg-gray-300/70 mix-blend-multiply z-10 flex items-center h-[14px] cursor-pointer transition-colors', { shrink: true })
                                    )}

                                    {(showBottomRhythmLane || hasRiff) && (
                                      <div
                                        data-preview-edit-anchor={`${previewIdentity || 'preview'}|${section?.id || row.sIdx}|${bar.id || row.startBIdx + bIdx}|${showBottomRhythmLane ? 'rhythm' : 'jianpu'}|all`}
                                        data-preview-hover-field={onElementClick ? (showBottomRhythmLane ? 'rhythm' : 'jianpu') : undefined}
                                        className={`relative z-[30] bg-gray-300/70 rounded-sm ${riffLanePaddingXClass} py-0 flex-1 min-w-0 cursor-pointer transition-colors ${sharedLaneClass} ${notationLaneHitClass}`}
                                        style={showBottomRhythmLane
                                          ? { height: 18 + extraRhythmHeight }
                                          : { minHeight: 18 + extraJianpuHeight }}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          emitElementClick(e, row.sIdx, row.startBIdx + bIdx, showBottomRhythmLane ? 'rhythm' : 'riff');
                                        }}
                                        >
                                          {showBottomRhythmLane ? (
                                            <div className="relative z-[1] w-full">
                                              <RhythmVoiceStack
                                                voices={extraVoices}
                                              scoreOnsetCenter={scoreOnsetCenter}
                                              previousVoices={bIdx === 0 ? (previousRhythmBar as Bar | undefined)?.rhythmVoices : undefined}
                                              previousTimeSignature={previousRhythmTimeSignature}
                                              nextVoices={nextRhythmBar?.rhythmVoices}
                                              nextLineVoices={nextLineBar?.rhythmVoices}
                                              nextLineMeter={nextLineMeter}
                                              continuesOnNextLine={Boolean(nextLineBar && rhythmStartsWithTieTarget(nextLineBar.rhythm, nextLineMeter!))}
                                                activeVoiceId={activeRhythmCursor?.voiceId}
                                              onVoiceInsertSelect={onElementClick ? (voiceId, unit, event) => emitRhythmSelection(unit, event, voiceId) : undefined}
                                              primaryLabel={primaryLabel('rhythm', row.sIdx, globalBarIndex)}
                                                notation={bar.rhythm || ''}
                                                timeSignature={effectiveTimeSignature}
                                                compact
                                                accentScale={0.86}
                                                tieFromPrevious={showIncomingRhythmTie}
                                                nextNotationForCrossBar={nextRhythmBar?.rhythm}
                                                nextTimeSignatureForCrossBar={nextRhythmTimeSignature}
                                                color={rhythmMarkColor}
                                                className="w-full"
                                                selectionMode="insert"
                                                selectedInsertIndex={activeRhythmCursor?.cursorUnit ?? null}
                                                showInsertCursor={Boolean(activeRhythmCursor)}
                                                onInsertSelect={onElementClick ? emitRhythmSelection : undefined}
                                              />
                                            </div>
                                          ) : (
                                          <div className="relative z-[1] w-full min-w-0">
                                            <JianpuVoiceStack
                                              voices={extraRiffVoices}
                                              showPrimary={showPrimaryRiff}
                                              showPlaceholders={Boolean(activeJianpuCursor)}
                                              activeVoiceId={activeJianpuCursor?.voiceId}
                                              activeInsertPosition={activeJianpuCursor && activeJianpuCursor.noteIndex == null ? {
                                                tokenIndex: activeJianpuCursor.beatIndex, slotIndex: activeJianpuCursor.unitIndex, slotCount: notationBeatUnits,
                                                spanSlots: activeJianpuCursor.inputUnits
                                              } : null}
                                              onVoiceTokenClick={onElementClick ? (voiceId, beat, unit, event) => emitJianpuInsertSelection(beat, unit, event, voiceId) : undefined}
                                              onVoiceNoteClick={onElementClick ? (voiceId, beat, note, event) => emitJianpuNoteSelection(beat, note, event, voiceId) : undefined}
                                              primaryLabel={primaryLabel('jianpu', row.sIdx, globalBarIndex)}
                                              notation={previewRiffNotation}
                                              compact
                                              scale={previewJianpuScale}
                                              timeSignature={effectiveTimeSignature}
                                              gridSlotCount={notationBeatUnits}
                                              color={unisonMarkColor}
                                              className="w-full min-w-0"
                                              incomingPhraseCount={jianpuArcCarries[row.sIdx]?.[globalBarIndex]?.primary.phrases ?? 0}
                                              incomingTie={jianpuArcCarries[row.sIdx]?.[globalBarIndex]?.primary.tie ?? false}
                                              previousNotationForCrossBar={previewPreviousRiffNotation}
                                              nextNotationForCrossBar={previewNextRiffNotation}
                                              nextTimeSignatureForCrossBar={nextRhythmTimeSignature}
                                              crossBarDestinationVoice={hasNarrowerNextMeasure ? 'primary' : undefined}
                                              activeNote={activeJianpuCursor?.noteIndex != null ? {
                                                tokenIndex: activeJianpuCursor.beatIndex,
                                                noteIndex: activeJianpuCursor.noteIndex
                                              } : null}
                                              onTokenClick={onElementClick ? emitJianpuInsertSelection : undefined}
                                              onNoteClick={onElementClick ? emitJianpuNoteSelection : undefined}
                                            />
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                            <span
                              data-preview-edit-anchor={`${previewIdentity || 'preview'}|${section?.id || row.sIdx}|${bar.id || row.startBIdx + bIdx}|lower|all`}
                              className="pointer-events-none absolute bottom-1 left-1 right-1 h-[18px]"
                              aria-hidden="true"
                            />
                            {showEmptyLowerHit && (
                              <button
                                type="button"
                                data-preview-edit-ui
                                data-preview-lower-hit
                                data-preview-hover-field="lower"
                                className="absolute bottom-1 left-1 right-1 z-[2] h-[18px] rounded-sm border border-dashed border-indigo-200/0 bg-transparent transition-colors focus-visible:border-indigo-400 focus-visible:bg-indigo-50/70 focus-visible:outline-none"
                                onClick={(event) => emitElementClick(event, row.sIdx, row.startBIdx + bIdx, 'lower')}
                                aria-label={language === 'zh' ? '在下方輸入節奏或簡譜' : 'Enter rhythm or jianpu below'}
                              />
                            )}
                                </>
                              );
                            })()}
                          </>
                        )}
                      </div>
                    );
                  });
                  })()}
                </div>
              </div>
            );
          })}

            {/* Keep the remaining page as writable ruled chart space. */}
            {Array.from({ length: blankRows }).map((_, i) => (
              <div key={`empty-${i}`} className="flex-1 flex w-full min-h-0" style={i >= blankRows - displacedBlanks
                ? { visibility: 'hidden', marginBottom: -reclaimedSpace / displacedBlanks } : undefined}>
                <div data-preview-bar-gutter className="w-16 sm:w-20 [--bar-gutter-width:64px] sm:[--bar-gutter-width:80px] shrink-0"
                  style={{ width: 'var(--pickup-gutter-width, var(--bar-gutter-width))' }} />
                <div className="flex-1 grid min-h-0 grid-cols-4 w-full">
                  {Array.from({ length: 4 }).map((_, bIdx) => (
                    <div key={bIdx} className={`sheet-bar relative min-h-0 border-l border-gray-900 px-1 pt-1.5 pb-6 flex flex-col min-w-0 ${bIdx === 3 ? 'border-r border-r-gray-900 sheet-bar-right-edge' : ''} ${bIdx === 0 ? 'border-l-2 sheet-bar-left-edge' : ''} ${bIdx === 3 ? 'border-r-2' : ''}`} />
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Footer */}
          {!excerpt && <div className="shrink-0 mt-4 pt-4 border-t border-gray-100 flex justify-between items-center text-[10px] text-gray-400 font-medium uppercase tracking-widest">
            <span>{copy.generatedBy}</span>
            <span>{language === 'zh' ? `${copy.page} ${pIdx + 1} / ${pages.length}` : `${copy.page} ${pIdx + 1} of ${pages.length}`}</span>
            <span data-chart-edited-at={editedAt ?? undefined} title={language === 'zh' ? '最後編輯' : 'Last edited'}>
              {editedAt ? new Date(editedAt).toLocaleString(language === 'zh' ? 'zh-TW' : 'en-US', {
                year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false
              }) : '—'}
            </span>
          </div>}
        </div>
      )})}
    </ChordFitScope>
  );
};

export default React.memo(ChordSheet);
