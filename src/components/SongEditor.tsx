import { getPickupTimeSignature, pickupTimeSignatureForUnits, resizePickup } from '../utils/pickupUtils';
import BarlineGlyph from './BarlineGlyph';
import { hasDoubleBarline } from '../utils/barlines';
import TempoChangeControl from './TempoChangeControl';
import UnmeteredChordsEditor from './UnmeteredChordsEditor';
import { hasUnmeteredChords, transposeUnmeteredChordLines } from '../utils/unmeteredChords';
import { transposeChordPassVariants } from '../utils/chordPassVariants';
import { getChordAnchorSlotIndexes } from '../utils/chordSlots';
import ChordSubdivisionsEditor from './ChordSubdivisionsEditor';
import { reconcileChordSubdivisions, transposeChordSubdivisions } from '../utils/chordSubdivisions';
import ChordBeatOffsetPicker from './ChordBeatOffsetPicker';
import { canOffsetChord, getChordBeatOffset, setRawChordBeatOffset } from '../utils/chordBeatOffsets';
import { QUARTER_BEAT_PUSH, toggleChordModifier } from '../utils/chordModifiers';
import { movableHarmony } from '../lib/chordTimingReview';
import RhythmVoicesEditor from './RhythmVoicesEditor';
import JianpuVoicesEditor from './JianpuVoicesEditor';
import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { Song, Section, Bar, Key, AppLanguage, BarNumberMode, NavigationMarker, PickupMeasure, AnnotationColorId } from '../types';
import { Plus, Trash2, ChevronDown, ChevronUp, Music2, Link, Hash, Copy, ArrowUpLeft, ArrowUpRight, ArrowDownRight, GripHorizontal } from 'lucide-react';
import { motion, AnimatePresence, Reorder, LayoutGroup, useDragControls } from 'motion/react';
import Jianpu from './Jianpu';
import RhythmNotation from './RhythmNotation';
import BeatSlashGlyph from './BeatSlashGlyph';
import ChordTimingArrow from './ChordTimingArrow';
import { JianpuTripletKeyGlyph } from './preview-edit/NotationKeyGlyphs';
import KeyPicker from './KeyPicker';
import { getUiCopy, localizeSectionTitle } from '../constants/i18n';
import { getPlayKey, getSectionColor, getTransposeOffset, isNashville, normalizeChordEnharmonic, transposeChord, transposeKeyPreferFlats, transposeKeyPreservingSpelling, transposeKeyWithPreference } from '../utils/musicUtils';
import { hasVisibleChordTokens, normalizeBarChords } from '../utils/barUtils';
import { JianpuAccidental, JianpuDuration, JianpuInputMode, JianpuNoteRange, JianpuOctave, MAX_RELATIVE_OCTAVE_SHIFT, absoluteJianpuPartsToRelative, buildJianpuNoteFromMode, buildJianpuPlaceholder, buildJianpuPlaceholderFromUnits, clampRelativeOctave, convertRelativeJianpuToAbsoluteNotation, findJianpuNoteRanges, findJianpuPlaceholderRanges, getCanonicalJianpuBeatTokens, getCanonicalJianpuNotation, getJianpuDurationUnits as getJianpuDurationUnitsFromUtils, rebuildJianpuNote, replaceJianpuRange, serializeJianpuBeatTokens } from '../utils/jianpuUtils';
import { getEffectiveTimeSignature, getRestGlyph, normalizeRhythmInput, normalizeRhythmToken, parseRhythmNotation, parseTimeSignature, rhythmEndsWithTieToNext } from '../utils/rhythmUtils';
import { formatInitialCaps } from '../utils/textUtils';
import { formatTempoBpm, isValidTempoDraft, normalizeTempoBpm, sanitizeTempoInput } from '../utils/tempoUtils';
import { ANNOTATION_COLOR_OPTIONS, DEFAULT_RHYTHM_MARK_COLOR, DEFAULT_SPECIAL_CHORD_COLOR, DEFAULT_UNISON_MARK_COLOR, getAnnotationColorOption } from '../constants/annotationColors';
import {
  applyBarFieldPatch,
  deleteSection as deleteSongSection,
  duplicateSection as duplicateSongSection,
  getEffectiveTimeSignatureForBar,
  getSongKeyStates,
  getSongDisplayKeyStates,
  isBarCompletelyEmpty,
  mergeSectionToPrevious as mergeSongSectionToPrevious,
  normalizeChordBeatTokens,
  reorderSongSections,
  splitSectionAtBar as splitSongSectionAtBar,
  toggleEndingNumber
} from '../lib/songEditing';
import { applyRhythmEdit, type RhythmEditAction } from '../lib/rhythmEditing';
import { getNavigationScrollBehavior } from '../lib/navigationScroll';
import { songMapLabel } from '../lib/songMap';
import {
  applyJianpuCommand,
  buildJianpuPitchContext,
  getJianpuBarLayout,
  getJianpuCursorForNote,
  getJianpuInputAvailability,
  getJianpuInputModeAtCursor,
  type JianpuAction,
  type JianpuPitch,
  type JianpuPitchContext
} from '../lib/jianpuEditing';

type FocusField = 'sectionName' | 'lyrics' | 'chords' | 'riff' | 'label' | 'annotation' | 'rhythm' | 'marker';

interface FocusRequest {
  sIdx: number;
  bIdx: number;
  field: FocusField;
  requestId: number;
  // Retained for existing preview callers; editor focus now always scrolls immediately.
  instant?: boolean;
}

interface Props {
  song: Song;
  language: AppLanguage;
  isPhoneViewport?: boolean;
  history: { past: Song[]; future: Song[] };
  onUndo: () => void;
  onRedo: () => void;
  onChange: (song: Song) => void;
  metadataMode?: 'default' | 'setlist';
  hideMetadataPanel?: boolean;
  hideSectionStructureActions?: boolean;
  hideBarNumberControls?: boolean;
  hideBottomAddSectionButton?: boolean;
  showInlineAddSectionButton?: boolean;
  activeSectionId?: string | null;
  onActiveSectionChange?: (sectionId: string | null) => void;
  activeBar?: { sIdx: number; bIdx: number } | null;
  onActiveBarChange?: (bar: { sIdx: number; bIdx: number } | null) => void;
  focusRequest?: FocusRequest | null;
  onFocusRequestHandled?: (requestId: number) => void;
  jianpuPitchContext?: JianpuPitchContext;
}

interface SelectionInfo {
  sIdx: number;
  bIdx: number;
  start: number;
  end: number;
  text: string;
  type: 'riff' | 'chord' | 'rhythm';
}

interface DragBarPayload {
  sourceSectionIdx: number;
  sourceBarIdx: number;
}

interface CopiedBarHighlight {
  sIdx: number;
  bIdx: number;
}

interface PendingSwapAnimation {
  barRects: Array<{
    barId: string;
    rect: DOMRect;
  }>;
}

interface RhythmCursor {
  sIdx: number;
  bIdx: number;
  cursorUnit: number;
}

interface JianpuCursor {
  sIdx: number;
  bIdx: number;
  beatIndex: number;
}

interface RhythmEditorEvent {
  startUnit: number;
  durationUnits: number;
  base: 'w' | 'h' | 'q' | 'e' | 's';
  isRest: boolean;
  isSlash: boolean;
  crossHead?: 'normal' | 'upper';
  dotted: boolean;
  triplet: boolean;
  accent: boolean;
  tieAfter: boolean;
}

interface BarPanelState {
  riff?: boolean;
  key?: boolean;
  barTime?: boolean;
  rhythm?: boolean;
  marks?: boolean;
  more?: boolean;
}

interface SectionTitleSuggestionState {
  sectionId: string | null;
  highlightedIndex: number;
  manuallyOpened: boolean;
}

type BarInsertPosition = 'before' | 'after';
type BarLayoutMode = 'stacked' | 'compact4' | 'full4';

const PICKUP_SECTION_INDEX = 0;
const PICKUP_BAR_INDEX = -1;
const STACKED_BAR_LAYOUT_MAX_WIDTH = 560;
const FULL_BAR_LAYOUT_MIN_WIDTH = 640;
const MOBILE_SECTION_REORDER_LONG_PRESS_MS = 360;

const getEndingShortcutDigit = (key: string, code: string) => {
  const codeMatch = code.match(/^(?:Digit|Numpad)([1-9])$/);
  if (codeMatch) return codeMatch[1];
  return /^[1-9]$/.test(key) ? key : null;
};

const SECTION_TITLE_PRESETS = [
  'Intro',
  'Intro 2',
  'Count-In',
  'Verse',
  'Verse 1',
  'Verse 2',
  'Verse 3',
  'Verse 4',
  'Pre-Chorus',
  'Pre-Chorus 1',
  'Pre-Chorus 2',
  'Chorus',
  'Chorus 1',
  'Chorus 2',
  'Post-Chorus',
  'Refrain',
  'Turnaround',
  'Breakdown',
  'Bridge',
  'Bridge 1',
  'Bridge 2',
  'Interlude',
  'Tag',
  'Vamp',
  'Rap',
  'Outro',
  'Ending'
] as const;
const MIN_SECTION_BAR_COUNT = 1;
const MAX_SECTION_BAR_COUNT = 128;

const getVersionValue = (song: Song) =>
  Array.from(new Set([song.lyricist?.trim(), song.composer?.trim()].filter(Boolean))).join(' / ');

const clampSectionBarCount = (value: number) => (
  Math.min(MAX_SECTION_BAR_COUNT, Math.max(MIN_SECTION_BAR_COUNT, Math.round(value)))
);

const getMinimumSafeSectionBarCount = (section: Section) => {
  const lastContentIndex = section.bars.reduce((lastIndex, bar, index) => (
    isBarCompletelyEmpty(bar) ? lastIndex : index
  ), -1);

  return Math.max(MIN_SECTION_BAR_COUNT, lastContentIndex + 1);
};

const resizeSectionTitleTextarea = (node: HTMLTextAreaElement | null) => {
  if (!node) return;
  node.style.height = '0px';
  node.style.height = `${node.scrollHeight}px`;
};

const normalizeSectionTitleQuery = (value: string) => (
  value
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
);

const tokenizeSectionTitleQuery = (value: string) => (
  normalizeSectionTitleQuery(value).split(' ').filter(Boolean)
);

const isCompactSectionTitleSubsequence = (query: string, title: string) => {
  if (!query) return true;
  let queryIndex = 0;
  for (const char of title) {
    if (char === query[queryIndex]) queryIndex += 1;
    if (queryIndex >= query.length) return true;
  }
  return false;
};

const formatSectionTitleCase = (value: string) => (
  value
    .split('\n')
    .map((line) => {
      const withLineStart = line.replace(/^(\s*)([a-z])/u, (_, leadingWhitespace: string, char: string) => `${leadingWhitespace}${char.toUpperCase()}`);
      return withLineStart.replace(/([_-]+)([a-z])/gu, (_, separator: string, char: string) => `${separator}${char.toUpperCase()}`);
    })
    .join('\n')
);

const formatTitleCase = formatInitialCaps;

const isEditableKeyboardTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return target.isContentEditable
    || target instanceof HTMLTextAreaElement
    || target instanceof HTMLSelectElement
    || (target instanceof HTMLInputElement && !['button', 'checkbox', 'radio', 'file', 'range'].includes(target.type));
};

interface SectionNavigationLabel {
  main: string;
  inlineSuffix?: string;
  topRight?: string;
  bottomRight?: string;
}

const getSectionNavigationLabel = (title: string, fallbackIndex: number): SectionNavigationLabel => {
  const firstLine = title.split('\n')[0]?.trim() || '';
  if (!firstLine) return { main: String(fallbackIndex + 1) };

  const normalized = songMapLabel(firstLine).name
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const rangeMatch = normalized.match(/(?:^|\s)(\d+)\s*(?:\/|-|,)\s*(\d+)\s*$/);
  const numberMatch = normalized.match(/(?:^|\s)(\d+)$/);
  const numberSuffix = numberMatch?.[1] || '';
  const sharedLabel = (main: string): SectionNavigationLabel => (
    rangeMatch
      ? { main, topRight: rangeMatch[1], bottomRight: rangeMatch[2] }
      : { main, inlineSuffix: numberSuffix || undefined }
  );

  if (normalized.includes('count in') || normalized.includes('countoff') || normalized.includes('count off')) return sharedLabel('CI');
  if (normalized.includes('intro')) return sharedLabel('I');
  if (normalized.includes('verse')) return sharedLabel('V');
  if (normalized.includes('pre chorus')) return sharedLabel('Pc');
  if (normalized.includes('post chorus')) return sharedLabel('Po');
  if (normalized.includes('chorus')) return sharedLabel('C');
  if (normalized.includes('refrain')) return sharedLabel('Ref');
  if (normalized.includes('bridge')) return sharedLabel('B');
  if (normalized.includes('breakdown')) return sharedLabel('Break');
  if (normalized.includes('turnaround') || normalized.includes('turn around')) return sharedLabel('Turn');
  if (normalized.includes('interlude')) return sharedLabel('It');
  if (normalized.includes('instrumental')) return sharedLabel('Is');
  if (normalized.includes('solo')) return sharedLabel('S');
  if (normalized.includes('tag')) return sharedLabel('Tag');
  if (normalized.includes('vamp')) return sharedLabel('Vp');
  if (normalized.includes('rap')) return sharedLabel('Rp');
  if (normalized.includes('outro')) return sharedLabel('O');
  if (normalized.includes('ending') || normalized.includes('end')) return sharedLabel('E');

  const initials = firstLine
    .split(/[\s/_-]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => (/^\d+$/.test(part) ? part : part.charAt(0).toUpperCase()))
    .join('')
    .slice(0, 4);

  return { main: initials || String(fallbackIndex + 1) };
};

const getSectionTitleSuggestions = (value: string) => {
  const firstLine = value.split('\n')[0] || '';
  const normalizedQuery = normalizeSectionTitleQuery(firstLine);

  if (!normalizedQuery) {
    return [...SECTION_TITLE_PRESETS];
  }

  const compactQuery = normalizedQuery.replace(/\s+/g, '');

  return [...SECTION_TITLE_PRESETS]
    .map((title) => {
      const normalizedTitle = normalizeSectionTitleQuery(title);
      const titleTokens = tokenizeSectionTitleQuery(title);
      const compactTitle = normalizedTitle.replace(/\s+/g, '');

      let score = -1;

      if (normalizedTitle === normalizedQuery) {
        score = 1000;
      } else if (titleTokens[0]?.startsWith(normalizedQuery)) {
        score = 920;
      } else {
        const tokenIndex = titleTokens.findIndex((token) => token.startsWith(normalizedQuery));
        if (tokenIndex !== -1) {
          score = 760 - (tokenIndex * 80);
        } else if (normalizedTitle.startsWith(normalizedQuery)) {
          score = 700;
        } else if (compactQuery && compactTitle.startsWith(compactQuery)) {
          score = 620;
        } else if (normalizedTitle.includes(normalizedQuery)) {
          score = 520;
        } else if (compactQuery && compactTitle.includes(compactQuery)) {
          score = 420;
        } else if (compactQuery && isCompactSectionTitleSubsequence(compactQuery, compactTitle)) {
          score = 340;
        }
      }

      return {
        title,
        score,
        length: normalizedTitle.length
      };
    })
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.length !== b.length) return a.length - b.length;
      return a.title.localeCompare(b.title);
    })
    .map((entry) => entry.title);
};

const splitTimeSignatureInput = (value: string | undefined) => {
  const [numerator = '', denominator = ''] = (value || '').split('/', 2);
  return {
    numerator: numerator.trim(),
    denominator: denominator.trim()
  };
};

const buildTimeSignatureInput = (numerator: string, denominator: string) => {
  const cleanNumerator = numerator.replace(/\D+/g, '');
  const cleanDenominator = denominator.replace(/\D+/g, '');

  if (!cleanNumerator && !cleanDenominator) return '';
  return `${cleanNumerator}/${cleanDenominator}`;
};

const getBarLayoutMode = (width: number, isPhoneViewport: boolean): BarLayoutMode => {
  if (isPhoneViewport) return 'compact4';
  if (width < STACKED_BAR_LAYOUT_MAX_WIDTH) return 'compact4';
  if (width < FULL_BAR_LAYOUT_MIN_WIDTH) return 'compact4';
  return 'full4';
};

const getAccentHighlight = (accent: string) => {
  switch (accent) {
    case 'blue':
      return { ring: 'rgba(59, 130, 246, 0.18)', glow: 'rgba(59, 130, 246, 0.10)', dot: '#60a5fa', barRing: 'rgba(59, 130, 246, 0.34)', barGlow: 'rgba(59, 130, 246, 0.22)', barFill: 'rgba(59, 130, 246, 0.08)' };
    case 'rose':
      return { ring: 'rgba(244, 63, 94, 0.18)', glow: 'rgba(244, 63, 94, 0.10)', dot: '#fb7185', barRing: 'rgba(244, 63, 94, 0.34)', barGlow: 'rgba(244, 63, 94, 0.22)', barFill: 'rgba(244, 63, 94, 0.08)' };
    case 'amber':
      return { ring: 'rgba(245, 158, 11, 0.20)', glow: 'rgba(245, 158, 11, 0.10)', dot: '#fbbf24', barRing: 'rgba(245, 158, 11, 0.36)', barGlow: 'rgba(245, 158, 11, 0.22)', barFill: 'rgba(245, 158, 11, 0.10)' };
    case 'emerald':
      return { ring: 'rgba(16, 185, 129, 0.18)', glow: 'rgba(16, 185, 129, 0.10)', dot: '#34d399', barRing: 'rgba(16, 185, 129, 0.34)', barGlow: 'rgba(16, 185, 129, 0.22)', barFill: 'rgba(16, 185, 129, 0.08)' };
    case 'cyan':
      return { ring: 'rgba(6, 182, 212, 0.18)', glow: 'rgba(6, 182, 212, 0.10)', dot: '#22d3ee', barRing: 'rgba(6, 182, 212, 0.34)', barGlow: 'rgba(6, 182, 212, 0.22)', barFill: 'rgba(6, 182, 212, 0.08)' };
    case 'fuchsia':
      return { ring: 'rgba(192, 38, 211, 0.18)', glow: 'rgba(192, 38, 211, 0.10)', dot: '#d946ef', barRing: 'rgba(192, 38, 211, 0.34)', barGlow: 'rgba(192, 38, 211, 0.22)', barFill: 'rgba(192, 38, 211, 0.08)' };
    case 'violet':
      return { ring: 'rgba(124, 58, 237, 0.18)', glow: 'rgba(124, 58, 237, 0.10)', dot: '#8b5cf6', barRing: 'rgba(124, 58, 237, 0.34)', barGlow: 'rgba(124, 58, 237, 0.22)', barFill: 'rgba(124, 58, 237, 0.08)' };
    case 'slate':
      return { ring: 'rgba(100, 116, 139, 0.16)', glow: 'rgba(100, 116, 139, 0.10)', dot: '#94a3b8', barRing: 'rgba(100, 116, 139, 0.28)', barGlow: 'rgba(100, 116, 139, 0.18)', barFill: 'rgba(100, 116, 139, 0.08)' };
    default:
      return { ring: 'rgba(99, 102, 241, 0.18)', glow: 'rgba(99, 102, 241, 0.10)', dot: '#818cf8', barRing: 'rgba(99, 102, 241, 0.34)', barGlow: 'rgba(99, 102, 241, 0.22)', barFill: 'rgba(99, 102, 241, 0.08)' };
  }
};

const getAccentNavigationTone = (accent: string) => {
  switch (accent) {
    case 'blue':
      return { bg: 'rgba(59, 130, 246, 0.08)', border: 'rgba(37, 99, 235, 0.48)', text: '#2563eb', activeBg: 'rgba(59, 130, 246, 0.12)', activeBorder: '#2563eb' };
    case 'rose':
      return { bg: 'rgba(244, 63, 94, 0.07)', border: 'rgba(190, 18, 60, 0.46)', text: '#be123c', activeBg: 'rgba(244, 63, 94, 0.11)', activeBorder: '#be123c' };
    case 'amber':
      return { bg: 'rgba(245, 158, 11, 0.08)', border: 'rgba(180, 83, 9, 0.48)', text: '#b45309', activeBg: 'rgba(245, 158, 11, 0.12)', activeBorder: '#b45309' };
    case 'emerald':
      return { bg: 'rgba(16, 185, 129, 0.08)', border: 'rgba(4, 120, 87, 0.46)', text: '#047857', activeBg: 'rgba(16, 185, 129, 0.12)', activeBorder: '#047857' };
    case 'cyan':
      return { bg: 'rgba(6, 182, 212, 0.08)', border: 'rgba(15, 118, 110, 0.46)', text: '#0f766e', activeBg: 'rgba(6, 182, 212, 0.12)', activeBorder: '#0f766e' };
    case 'fuchsia':
      return { bg: 'rgba(217, 70, 239, 0.08)', border: 'rgba(162, 28, 175, 0.46)', text: '#a21caf', activeBg: 'rgba(217, 70, 239, 0.12)', activeBorder: '#a21caf' };
    case 'violet':
      return { bg: 'rgba(139, 92, 246, 0.08)', border: 'rgba(109, 40, 217, 0.46)', text: '#6d28d9', activeBg: 'rgba(139, 92, 246, 0.12)', activeBorder: '#6d28d9' };
    case 'slate':
      return { bg: 'rgba(148, 163, 184, 0.10)', border: 'rgba(71, 85, 105, 0.42)', text: '#475569', activeBg: 'rgba(148, 163, 184, 0.16)', activeBorder: '#475569' };
    default:
      return { bg: 'rgba(99, 102, 241, 0.08)', border: 'rgba(79, 70, 229, 0.46)', text: '#4f46e5', activeBg: 'rgba(99, 102, 241, 0.12)', activeBorder: '#4f46e5' };
  }
};

const getBarDisplayLabel = (bar?: Bar) => (
  bar?.label?.trim() || bar?.riffLabel?.trim() || bar?.rhythmLabel?.trim() || ''
);

const LEFT_NAVIGATION_MARKER_OPTIONS: Array<{ value: NavigationMarker; label: 'segno' | 'coda' }> = [
  { value: 'segno', label: 'segno' },
  { value: 'coda', label: 'coda' }
];

const RIGHT_NAVIGATION_MARKER_OPTIONS: Array<{ value: NavigationMarker; label: 'coda' | 'ds' | 'dc' | 'fine' | 'dsAlCoda' | 'dsAlFine' | 'dcAlFine' }> = [
  { value: 'coda', label: 'coda' },
  { value: 'ds', label: 'ds' },
  { value: 'dc', label: 'dc' },
  { value: 'fine', label: 'fine' },
  { value: 'ds-al-fine', label: 'dsAlFine' },
  { value: 'dc-al-fine', label: 'dcAlFine' },
  { value: 'ds-al-coda', label: 'dsAlCoda' }
];

const normalizeEditableJianpuAccidental = (accidental: string | undefined): JianpuAccidental => (
  accidental === '#' ? '#' : accidental === 'b' ? 'b' : ''
);

interface SectionNavigationChipProps {
  section: Section;
  idx: number;
  copy: ReturnType<typeof getUiCopy>;
  sectionId: string;
  isPhoneViewport: boolean;
  isActiveSection: boolean;
  hideSectionStructureActions: boolean;
  onNavigate: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

const SectionNavigationChip: React.FC<SectionNavigationChipProps> = ({
  section,
  idx,
  copy,
  sectionId,
  isPhoneViewport,
  isActiveSection,
  hideSectionStructureActions,
  onNavigate,
  onDuplicate,
  onRemove
}) => {
  const colors = getSectionColor(section.title, true);
  const accentHighlight = getAccentHighlight(colors.accent);
  const accentTone = getAccentNavigationTone(colors.accent);
  const navLabel = getSectionNavigationLabel(section.title, idx);
  const navLabelText = `${navLabel.main}${navLabel.inlineSuffix || ''}`;
  const hasStackedNumbers = Boolean(navLabel.topRight || navLabel.bottomRight);
  const isWideLabel = hasStackedNumbers ? navLabel.main.length >= 2 : navLabelText.length >= 3;
  const dragControls = useDragControls();
  const longPressTimerRef = useRef<number | null>(null);
  const pointerStartRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const suppressClickRef = useRef(false);
  const [isLongPressDragging, setIsLongPressDragging] = useState(false);

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  useEffect(() => () => {
    clearLongPressTimer();
  }, []);

  const handlePointerDownCapture = (event: React.PointerEvent<HTMLElement>) => {
    if (!isPhoneViewport || event.pointerType === 'mouse' || event.button !== 0) {
      return;
    }

    const nativeEvent = event.nativeEvent;
    pointerStartRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY
    };
    suppressClickRef.current = false;
    setIsLongPressDragging(false);
    clearLongPressTimer();
    longPressTimerRef.current = window.setTimeout(() => {
      suppressClickRef.current = true;
      setIsLongPressDragging(true);
      dragControls.start(nativeEvent);
    }, MOBILE_SECTION_REORDER_LONG_PRESS_MS);
  };

  const handlePointerMoveCapture = (event: React.PointerEvent<HTMLElement>) => {
    const pointerStart = pointerStartRef.current;
    if (!pointerStart || pointerStart.pointerId !== event.pointerId || isLongPressDragging) {
      return;
    }

    if (Math.abs(event.clientX - pointerStart.x) > 8 || Math.abs(event.clientY - pointerStart.y) > 8) {
      clearLongPressTimer();
      pointerStartRef.current = null;
    }
  };

  const handlePointerRelease = () => {
    clearLongPressTimer();
    pointerStartRef.current = null;
  };

  return (
    <Reorder.Item
      key={sectionId}
      value={section}
      dragListener={!isPhoneViewport}
      dragControls={dragControls}
      onPointerDownCapture={handlePointerDownCapture}
      onPointerMoveCapture={handlePointerMoveCapture}
      onPointerUpCapture={handlePointerRelease}
      onPointerCancelCapture={handlePointerRelease}
      onDragEnd={() => {
        setIsLongPressDragging(false);
        pointerStartRef.current = null;
        clearLongPressTimer();
      }}
      className="relative flex-shrink-0 group/nav pt-3 pb-1"
    >
      {!hideSectionStructureActions && (
        <div className="absolute -top-1 left-1/2 z-30 flex items-center gap-1 opacity-0 transition-opacity pointer-events-none group-hover/nav:pointer-events-auto group-hover/nav:opacity-100 group-focus-within/nav:pointer-events-auto group-focus-within/nav:opacity-100 -translate-x-1/2">
          <button
            onClick={(e) => { e.stopPropagation(); onDuplicate(); }}
            className="rounded-full border border-gray-200 bg-white p-1 text-indigo-600 shadow-md transition-colors hover:bg-indigo-50"
            title={copy.editor.duplicate}
          >
            <Copy size={10} />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onRemove(); }}
            className="rounded-full border border-gray-200 bg-white p-1 text-red-600 shadow-md transition-colors hover:bg-red-50"
            title={copy.editor.delete}
          >
            <Trash2 size={10} />
          </button>
        </div>
      )}

      <button
        onClick={() => {
          if (suppressClickRef.current) {
            suppressClickRef.current = false;
            setIsLongPressDragging(false);
            return;
          }

          onNavigate();
        }}
        title={section.title || `Section ${idx + 1}`}
        className={`relative inline-flex items-center justify-center rounded-[1.4rem] border-2 text-center font-black leading-none transition-colors ${
          isWideLabel ? 'h-[2.375rem] min-w-[2.8rem] px-2.25 text-[14px]' : 'h-[2.375rem] min-w-[2.45rem] px-2 text-[15px]'
        } ${isPhoneViewport ? '' : 'cursor-grab active:cursor-grabbing'}`}
        style={{
          backgroundColor: isActiveSection ? accentTone.activeBg : accentTone.bg,
          color: accentTone.text,
          borderColor: isActiveSection ? accentTone.activeBorder : accentTone.border,
          boxShadow: isLongPressDragging
            ? `0 0 0 3px ${accentHighlight.ring}, 0 12px 24px ${accentHighlight.glow}`
            : isActiveSection
              ? `0 0 0 2px ${accentHighlight.ring}, 0 10px 18px ${accentHighlight.glow}`
              : '0 1px 0 rgba(255,255,255,0.82) inset'
        }}
      >
        {hasStackedNumbers ? (
          <span className="inline-flex items-center gap-[1px]">
            <span className="text-[14px] tracking-[-0.03em]">{navLabel.main}</span>
            <span className="inline-flex flex-col items-center justify-center leading-none">
              <span className="text-[7.5px] font-bold leading-none tracking-normal">{navLabel.topRight}</span>
              <span className="text-[7.5px] font-bold leading-none tracking-normal">{navLabel.bottomRight}</span>
            </span>
          </span>
        ) : (
          <span className={`block ${isWideLabel ? 'tracking-[-0.01em]' : 'tracking-[-0.03em]'}`}>
            {navLabelText}
          </span>
        )}
      </button>
    </Reorder.Item>
  );
};

const SongEditor: React.FC<Props> = ({
  song,
  language,
  isPhoneViewport = false,
  history,
  onUndo,
  onRedo,
  onChange,
  metadataMode = 'default',
  hideMetadataPanel = false,
  hideSectionStructureActions = false,
  hideBarNumberControls = false,
  hideBottomAddSectionButton = false,
  showInlineAddSectionButton = false,
  activeSectionId = null,
  onActiveSectionChange,
  activeBar = null,
  onActiveBarChange,
  focusRequest = null,
  onFocusRequestHandled,
  jianpuPitchContext
}) => {
  const copy = getUiCopy(language);
  const [selection, setSelection] = useState<SelectionInfo | null>(null);
  const [rhythmCursor, setRhythmCursor] = useState<RhythmCursor | null>(null);
  const [jianpuCursor, setJianpuCursor] = useState<JianpuCursor | null>(null);
  const [jianpuInputMode, setJianpuInputMode] = useState<JianpuInputMode>({ duration: 'quarter', octave: 0, dotted: false, triplet: false, accidental: '' });
  const [barPanels, setBarPanels] = useState<Record<string, BarPanelState>>({});
  const [collapsedSectionIds, setCollapsedSectionIds] = useState<Set<string>>(() => new Set());
  const [chordOnlySectionIds, setChordOnlySectionIds] = useState<Set<string>>(() => new Set());
  const sectionContentIdPrefix = React.useId();
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);
  const [isBarDragging, setIsBarDragging] = useState(false);
  const [copiedBarHighlight, setCopiedBarHighlight] = useState<CopiedBarHighlight | null>(null);
  const [copiedJianpu, setCopiedJianpu] = useState<string | null>(null);
  const [copiedJianpuMeter, setCopiedJianpuMeter] = useState<string>('4/4');
  const [pickupPasteError, setPickupPasteError] = useState(false);
  const [copiedRhythm, setCopiedRhythm] = useState<string | null>(null);
  const [tempoDraft, setTempoDraft] = useState<string>(formatTempoBpm(song.tempo));
  const [barLayoutMode, setBarLayoutMode] = useState<BarLayoutMode>(() => getBarLayoutMode(0, isPhoneViewport));
  const [compactInspectorBar, setCompactInspectorBar] = useState<{ sIdx: number; bIdx: number } | null>(null);
  const [jianpuDurationBlockedHint, setJianpuDurationBlockedHint] = useState<string | null>(null);
  const [sectionTitleSuggestionState, setSectionTitleSuggestionState] = useState<SectionTitleSuggestionState>({
    sectionId: null,
    highlightedIndex: 0,
    manuallyOpened: false
  });
  const rootRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const barRefs = useRef(new Map<string, HTMLDivElement>());
  const sectionRefs = useRef(new Map<string, HTMLDivElement>());
  const sectionTitleRefs = useRef(new Map<string, HTMLTextAreaElement>());
  const pendingSwapAnimationRef = useRef<PendingSwapAnimation | null>(null);
  const suppressAddBarClickRef = useRef<string | null>(null);
  const skipSelectionScrollKeyRef = useRef<string | null>(null);
  const jianpuDurationBlockedHintTimerRef = useRef<number | null>(null);
  const inlineCompactEditorRef = useRef<HTMLDivElement | null>(null);
  const isCompactBarLayout = barLayoutMode === 'compact4';
  const isSpaceConstrainedBarLayout = barLayoutMode !== 'full4';
  const shouldUseManualCompactInspector = isPhoneViewport && isSpaceConstrainedBarLayout;
  const compactInspectorTarget = shouldUseManualCompactInspector ? compactInspectorBar : activeBar;
  const barGridClassName = `grid gap-2.5 ${barLayoutMode === 'stacked' ? 'grid-cols-1' : 'grid-cols-4'}`;
  const allSectionsCollapsed = song.sections.every((section, index) => collapsedSectionIds.has(section.id || `section-${index}`));
  const allSectionsChordOnly = song.sections.every((section, index) =>
    !collapsedSectionIds.has(section.id || `section-${index}`) && chordOnlySectionIds.has(section.id || `section-${index}`));
  const allSectionsFull = song.sections.every((section, index) =>
    !collapsedSectionIds.has(section.id || `section-${index}`) && !chordOnlySectionIds.has(section.id || `section-${index}`));
  const sectionViewButtonClass = 'rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50 aria-pressed:border-indigo-300 aria-pressed:bg-indigo-50 aria-pressed:text-indigo-700';

  const notifyChange = (newSong: Song) => {
    onChange(newSong);
  };

  const {
    sectionBaseKeys,
    sectionActiveKeys,
    barBaseKeys,
    barActiveKeys
  } = getSongKeyStates(song);
  const globalKeyShift = getTransposeOffset(song.originalKey, song.currentKey);
  const effectiveJianpuPitchContext = jianpuPitchContext ?? buildJianpuPitchContext(song);

  const displayKeyStates = getSongDisplayKeyStates(song);
  const getDisplayKeyForPosition = (sIdx: number, bIdx?: number): Key => (
    bIdx !== undefined && bIdx >= 0
      ? displayKeyStates.barActiveKeys[sIdx]?.[bIdx] ?? song.currentKey
      : displayKeyStates.sectionActiveKeys[sIdx] ?? song.currentKey
  );

  // Sounding key used to render/interpret absolute (1=C) jianpu for a section,
  // matching ChordSheet's sectionPlayKey (written key → current key → capo) so the
  // editor's absolute view is WYSIWYG-identical to the read-only chart.
  const getSectionPlayKeyForJianpu = (sIdx: number, bIdx = 0): Key => {
    if (sIdx === PICKUP_SECTION_INDEX && bIdx === PICKUP_BAR_INDEX && effectiveJianpuPitchContext.pickupPlayKey) {
      return effectiveJianpuPitchContext.pickupPlayKey;
    }
    const barId = song.sections[sIdx]?.bars[bIdx]?.id;
    const sectionId = song.sections[sIdx]?.id;
    const overriddenKey = barId
      ? effectiveJianpuPitchContext.playKeyByBarId?.[barId]
      : sectionId
      ? effectiveJianpuPitchContext.playKeyBySectionId?.[sectionId]
      : undefined;
    if (overriddenKey) return overriddenKey;
    const currentKey = getDisplayKeyForPosition(sIdx, bIdx);
    return getPlayKey(currentKey, song.capo || 0);
  };

  // The editor's jianpu field follows the per-song *input* setting (簡譜輸入設定),
  // independent of the top-right display toggle. true = absolute/fixed-do input.
  const jianpuInputAbsolute = Boolean(song.jianpuInputAbsolute);

  // When absolute input is on, swap the displayed beat tokens to their absolute
  // spelling. Storage/editing stay relative; this only changes the rendered glyphs.
  const toDisplayBeatTokens = (beatTokens: string[], sIdx: number, bIdx: number): string[] => {
    if (!jianpuInputAbsolute) return beatTokens;
    const key = getSectionPlayKeyForJianpu(sIdx, bIdx);
    return beatTokens.map((token) => (
      token.trim() ? (convertRelativeJianpuToAbsoluteNotation(token, key) ?? token) : token
    ));
  };

  // Resolve a keypad pitch (+ current accidental/octave) to the relative parts to
  // store. In absolute mode the tapped number is an absolute pitch, so convert it.
  const resolveJianpuInputParts = (
    pitch: string,
    accidental: JianpuAccidental,
    octave: JianpuOctave,
    sIdx: number,
    bIdx: number
  ): { pitch: string; accidental: JianpuAccidental; octave: JianpuOctave } => (
    jianpuInputAbsolute
      ? absoluteJianpuPartsToRelative(pitch, accidental, octave, getSectionPlayKeyForJianpu(sIdx, bIdx))
      : { pitch, accidental, octave }
  );

  const clearEditorSelectionState = () => {
    setSelection(null);
    setRhythmCursor(null);
    setJianpuCursor(null);
    setJianpuDurationBlockedHint(null);
  };

  const toggleSectionCollapsed = (sectionId: string, sIdx: number) => {
    if (!collapsedSectionIds.has(sectionId)) {
      if (selection?.sIdx === sIdx) clearEditorSelectionState();
      if (compactInspectorBar?.sIdx === sIdx) setCompactInspectorBar(null);
    }
    setCollapsedSectionIds((current) => {
      const next = new Set(current);
      if (next.has(sectionId)) next.delete(sectionId);
      else next.add(sectionId);
      return next;
    });
  };

  const expandSection = (sIdx: number) => {
    const sectionId = song.sections[sIdx]?.id || `section-${sIdx}`;
    setCollapsedSectionIds((current) => {
      if (!current.has(sectionId)) return current;
      const next = new Set(current);
      next.delete(sectionId);
      return next;
    });
  };

  const showFullSection = (sIdx: number) => {
    const sectionId = song.sections[sIdx]?.id || `section-${sIdx}`;
    setChordOnlySectionIds((current) => {
      if (!current.has(sectionId)) return current;
      const next = new Set(current);
      next.delete(sectionId);
      return next;
    });
  };

  const getSelectionScrollKey = (type: SelectionInfo['type'], sIdx: number, bIdx: number) => `${type}:${sIdx}:${bIdx}`;

  const scrollBarElementToCenter = (barElement: HTMLElement) => {
    const rootNode = rootRef.current;
    const scrollRoot = rootNode?.closest('[data-editor-scroll-root]') as HTMLElement | null;

    if (!scrollRoot) {
      barElement.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'nearest' });
      return;
    }

    const rootRect = scrollRoot.getBoundingClientRect();
    const barRect = barElement.getBoundingClientRect();
    const nextTop = scrollRoot.scrollTop + (barRect.top - rootRect.top) - ((rootRect.height - barRect.height) / 2);
    const maxTop = Math.max(0, scrollRoot.scrollHeight - rootRect.height);

    scrollRoot.scrollTo({
      top: Math.max(0, Math.min(maxTop, nextTop)),
      behavior: 'instant'
    });
  };

  const cleanInput = (val: string) => {
    return val
      .replace(/，/g, ',')
      .replace(/。/g, '.')
      .replace(/？/g, '?')
      .replace(/！/g, '!')
      .replace(/；/g, ';')
      .replace(/：/g, ':')
      .replace(/（/g, '(')
      .replace(/）/g, ')')
      .replace(/【/g, '[')
      .replace(/】/g, ']')
      .replace(/、/g, '/')
      .replace(/—/g, '-')
      .replace(/…/g, '...');
  };

  const createBarId = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `bar-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  };

  const createSectionId = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `section-${crypto.randomUUID()}`;
    }
    return `section-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  };

  const createEmptyBar = (): Bar => ({
    id: createBarId(),
    chords: []
  });

  const createPickupMeasure = (): PickupMeasure => ({
    timeSignature: pickupTimeSignatureForUnits(Math.min(4, parseTimeSignature(song.timeSignature).barUnits / 2)),
    id: createBarId()
  });

  useEffect(() => {
    const needsIds = song.sections.some(s => !s.id || s.bars.some(bar => !bar.id));
    if (needsIds) {
      const newSections = song.sections.map((s, i) => ({
        ...s,
        id: s.id || `s-init-${i}`,
        bars: s.bars.map((bar) => ({
          ...bar,
          id: bar.id || createBarId()
        }))
      }));
      onChange({ ...song, sections: newSections });
    }
  }, []);

  useEffect(() => {
    if (!selection || selection.type !== 'rhythm') {
      setRhythmCursor(null);
    }
  }, [selection]);

  useEffect(() => {
    if (!selection || selection.type !== 'riff') {
      setJianpuCursor(null);
    }
  }, [selection]);

  useEffect(() => {
    setTempoDraft(formatTempoBpm(song.tempo));
  }, [song.tempo]);

  useEffect(() => {
    const rootNode = rootRef.current;
    if (!rootNode) return;

    const updateLayoutMode = () => {
      const nextWidth = rootNode.clientWidth || rootNode.getBoundingClientRect().width || 0;
      setBarLayoutMode((current) => {
        const nextMode = getBarLayoutMode(nextWidth, isPhoneViewport);
        return current === nextMode ? current : nextMode;
      });
    };

    const observer = new ResizeObserver(() => {
      window.requestAnimationFrame(updateLayoutMode);
    });

    observer.observe(rootNode);
    updateLayoutMode();

    return () => {
      observer.disconnect();
    };
  }, [isPhoneViewport]);

  useLayoutEffect(() => {
    if (barLayoutMode === 'full4' || !compactInspectorTarget || compactInspectorTarget.bIdx < 0) return;

    const node = inlineCompactEditorRef.current;
    if (!node) return;

    const scrollRoot = rootRef.current?.closest('[data-editor-scroll-root]') as HTMLElement | null;

    const frameId = window.requestAnimationFrame(() => {
      if (!node.isConnected) return;

      if (!scrollRoot) {
        node.scrollIntoView({ behavior: 'instant', block: 'nearest', inline: 'nearest' });
        return;
      }

      const nodeRect = node.getBoundingClientRect();
      const rootRect = scrollRoot.getBoundingClientRect();
      const isFullyVisible = nodeRect.top >= rootRect.top && nodeRect.bottom <= rootRect.bottom;

      if (!isFullyVisible) {
        node.scrollIntoView({
          behavior: 'instant',
          block: 'nearest',
          inline: 'nearest'
        });
      }
    });

    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [barLayoutMode, compactInspectorTarget, song.sections]);

  useEffect(() => {
    if (!jianpuDurationBlockedHint) return;

    if (jianpuDurationBlockedHintTimerRef.current !== null) {
      window.clearTimeout(jianpuDurationBlockedHintTimerRef.current);
    }

    jianpuDurationBlockedHintTimerRef.current = window.setTimeout(() => {
      setJianpuDurationBlockedHint(null);
      jianpuDurationBlockedHintTimerRef.current = null;
    }, 1800);

    return () => {
      if (jianpuDurationBlockedHintTimerRef.current !== null) {
        window.clearTimeout(jianpuDurationBlockedHintTimerRef.current);
        jianpuDurationBlockedHintTimerRef.current = null;
      }
    };
  }, [jianpuDurationBlockedHint]);

  useEffect(() => {
    setJianpuDurationBlockedHint(null);
  }, [selection?.sIdx, selection?.bIdx, selection?.start, selection?.end, selection?.type]);

  const updateField = (field: keyof Song, value: any) => {
    notifyChange({ ...song, [field]: value });
  };

  const commitTempoDraft = () => {
    if (!isValidTempoDraft(tempoDraft)) return;
    const nextTempo = normalizeTempoBpm(tempoDraft);
    if (nextTempo === undefined) {
      setTempoDraft('');
      updateField('tempo', undefined);
      return;
    }

    setTempoDraft(formatTempoBpm(nextTempo));
    updateField('tempo', nextTempo);
  };

  const updateSection = (sIdx: number, section: Section) => {
    const newSections = [...song.sections];
    newSections[sIdx] = section;
    notifyChange({ ...song, sections: newSections });
  };

  const transposeSectionChordsToKey = (section: Section, fromKey: Key, toKey: Key): Section => {
    if (fromKey === toKey) {
      return section;
    }

    const offset = getTransposeOffset(fromKey, toKey);
    return {
      ...section,
      bars: section.bars.map((bar) => ({
        ...bar,
        chordSubdivisions: transposeChordSubdivisions(bar.chordSubdivisions, offset, toKey, fromKey),
        chordPassVariants: transposeChordPassVariants(bar.chordPassVariants, offset, toKey, fromKey),
        unmeteredChordLines: transposeUnmeteredChordLines(bar.unmeteredChordLines, offset, toKey, fromKey),
        chords: bar.chords.map((token) => (
          isNashville(token) ? token : transposeChord(token, offset, toKey, false, fromKey)
        ))
      }))
    };
  };

  const transposeBarChordsToKey = (bar: Bar, fromKey: Key, toKey: Key): Bar => {
    if (fromKey === toKey) {
      return bar;
    }

    const offset = getTransposeOffset(fromKey, toKey);
    return {
      ...bar,
      chordSubdivisions: transposeChordSubdivisions(bar.chordSubdivisions, offset, toKey, fromKey),
        chordPassVariants: transposeChordPassVariants(bar.chordPassVariants, offset, toKey, fromKey),
        unmeteredChordLines: transposeUnmeteredChordLines(bar.unmeteredChordLines, offset, toKey, fromKey),
      chords: bar.chords.map((token) => (
        isNashville(token) ? token : transposeChord(token, offset, toKey, false, fromKey)
      ))
    };
  };

  const normalizeSectionKeyChanges = (sections: Section[]) => {
    let inheritedKey = song.originalKey;

    return sections.map((section) => {
      const nextKeyChangeTo = section.keyChangeTo && section.keyChangeTo !== inheritedKey
        ? section.keyChangeTo
        : undefined;
      inheritedKey = nextKeyChangeTo || inheritedKey;
      const nextBars = section.bars.map((bar) => {
        const nextBarKeyChangeTo = bar.keyChangeTo && bar.keyChangeTo !== inheritedKey
          ? bar.keyChangeTo
          : undefined;
        inheritedKey = nextBarKeyChangeTo || inheritedKey;
        return nextBarKeyChangeTo === bar.keyChangeTo
          ? bar
          : { ...bar, keyChangeTo: nextBarKeyChangeTo };
      });

      return nextKeyChangeTo === section.keyChangeTo && nextBars.every((bar, index) => bar === section.bars[index])
        ? section
        : { ...section, keyChangeTo: nextKeyChangeTo, bars: nextBars };
    });
  };

  const getInheritedKeyBeforeSection = (sections: Section[], index: number) => {
    let inheritedKey = song.originalKey;
    for (let i = 0; i < index; i += 1) {
      if (sections[i]?.keyChangeTo) {
        inheritedKey = sections[i].keyChangeTo as Key;
      }
      sections[i]?.bars.forEach((bar) => {
        if (bar.keyChangeTo) {
          inheritedKey = bar.keyChangeTo;
        }
      });
    }
    return inheritedKey;
  };

  const adaptSectionForDestination = (section: Section, sourceWrittenKey: Key, destinationBaseKey: Key) => {
    if (section.keyChangeTo) {
      return section;
    }
    return transposeSectionChordsToKey(section, sourceWrittenKey, destinationBaseKey);
  };

  const realignSectionsForCurrentOrder = (sections: Section[]) => {
    const orderedIds = sections.map((section) => section.id).filter((id): id is string => Boolean(id));
    return orderedIds.length === sections.length
      ? reorderSongSections(song, orderedIds).sections
      : sections;
  };

  const applySectionKeyChangeFromIndex = (startIndex: number, nextWrittenKey?: Key) => {
    const currentWrittenKey = sectionActiveKeys[startIndex] || sectionBaseKeys[startIndex] || song.originalKey;
    const baseWrittenKey = sectionBaseKeys[startIndex] || song.originalKey;
    const resolvedWrittenKey = nextWrittenKey || baseWrittenKey;
    const shift = getTransposeOffset(currentWrittenKey, resolvedWrittenKey);

    const nextSections = song.sections.map((section, index) => {
      if (index < startIndex) {
        return section;
      }

      const nextSection = shift === 0
        ? section
        : transposeSectionChordsToKey(section, currentWrittenKey, resolvedWrittenKey);

      if (index === startIndex) {
        return {
          ...nextSection,
          keyChangeTo: resolvedWrittenKey === baseWrittenKey ? undefined : resolvedWrittenKey
        };
      }

      if (!section.keyChangeTo) {
        return nextSection;
      }

      return {
        ...nextSection,
        keyChangeTo: transposeKeyWithPreference(section.keyChangeTo, shift, resolvedWrittenKey)
      };
    });

    notifyChange({ ...song, sections: normalizeSectionKeyChanges(nextSections) });
  };

  const applyBarKeyChangeFromIndex = (sIdx: number, bIdx: number, nextWrittenKey?: Key) => {
    const currentWrittenKey = barActiveKeys[sIdx]?.[bIdx]
      || sectionActiveKeys[sIdx]
      || sectionBaseKeys[sIdx]
      || song.originalKey;
    const baseWrittenKey = barBaseKeys[sIdx]?.[bIdx]
      || sectionActiveKeys[sIdx]
      || sectionBaseKeys[sIdx]
      || song.originalKey;
    const resolvedWrittenKey = nextWrittenKey || baseWrittenKey;
    const shift = getTransposeOffset(currentWrittenKey, resolvedWrittenKey);

    const nextSections = song.sections.map((section, sectionIndex) => {
      const afterTargetSection = sectionIndex > sIdx;
      const inTargetSection = sectionIndex === sIdx;
      const nextSectionKeyChangeTo = afterTargetSection && section.keyChangeTo && shift !== 0
        ? transposeKeyWithPreference(section.keyChangeTo, shift, resolvedWrittenKey)
        : section.keyChangeTo;

      const bars = section.bars.map((bar, barIndex) => {
        const isTargetBar = inTargetSection && barIndex === bIdx;
        const isAffectedBar = afterTargetSection || (inTargetSection && barIndex >= bIdx);
        const nextBar = isAffectedBar && shift !== 0
          ? transposeBarChordsToKey(bar, currentWrittenKey, resolvedWrittenKey)
          : bar;

        if (isTargetBar) {
          return {
            ...nextBar,
            chordKeyUnspecified: nextWrittenKey ? undefined : nextBar.chordKeyUnspecified,
            keyChangeTo: resolvedWrittenKey === baseWrittenKey ? undefined : resolvedWrittenKey
          };
        }

        if (!isAffectedBar || !bar.keyChangeTo || shift === 0) {
          return nextBar;
        }

        return {
          ...nextBar,
          keyChangeTo: transposeKeyWithPreference(bar.keyChangeTo, shift, resolvedWrittenKey)
        };
      });

      return {
        ...section,
        keyChangeTo: nextSectionKeyChangeTo,
        bars
      };
    });

    notifyChange({ ...song, sections: normalizeSectionKeyChanges(nextSections) });
  };

  const applySectionTitleSuggestion = (sIdx: number, section: Section, suggestedTitle: string) => {
    const sectionId = section.id || `section-${sIdx}`;
    const formattedTitle = formatSectionTitleCase(suggestedTitle);
    updateSection(sIdx, { ...section, title: formattedTitle });
    closeSectionTitleSuggestions(sectionId);

    window.requestAnimationFrame(() => {
      const node = sectionTitleRefs.current.get(sectionId);
      if (!node) return;
      node.focus();
      resizeSectionTitleTextarea(node);
      const caretPosition = formattedTitle.length;
      node.setSelectionRange(caretPosition, caretPosition);
    });
  };

  const updateBar = (sIdx: number, bIdx: number, updates: Partial<Bar>) => {
    if (sIdx === PICKUP_SECTION_INDEX && bIdx === PICKUP_BAR_INDEX) {
      const nextPickup: PickupMeasure = {
        ...(song.pickup ?? createPickupMeasure()),
        ...('riff' in updates ? { riff: updates.riff } : {}),
        ...('riffVoices' in updates ? { riffVoices: updates.riffVoices } : {}),
        ...('rhythm' in updates ? { rhythm: updates.rhythm } : {})
      };
      notifyChange({ ...song, pickup: nextPickup });
      return;
    }

    const section = song.sections[sIdx];
    const newBars = [...section.bars];
    newBars[bIdx] = applyBarFieldPatch(section.bars[bIdx], updates);
    if (updates.chords) newBars[bIdx].chordSubdivisions = updates.chords.length
      ? reconcileChordSubdivisions(newBars[bIdx], Number(getEffectiveTimeSignatureForBar(song, section.bars[bIdx]).split('/')[0]) || 4)
      : undefined;
    const newSections = [...song.sections];
    newSections[sIdx] = { ...section, bars: newBars };
    notifyChange({ ...song, sections: newSections });
  };

  const getSharedSongBarTarget = (sIdx: number, bIdx: number) => {
    if (isPickupTarget(sIdx, bIdx)) return null;
    const sectionId = song.sections[sIdx]?.id?.trim();
    const barId = song.sections[sIdx]?.bars[bIdx]?.id?.trim();
    return sectionId && barId ? { sectionId, barId } : null;
  };

  const getSongBarIndexesByIdentity = (
    sourceSong: Song,
    target: { sectionId: string; barId: string }
  ) => {
    const sIdx = sourceSong.sections.findIndex((section) => section.id === target.sectionId);
    if (sIdx < 0) return null;
    const bIdx = sourceSong.sections[sIdx].bars.findIndex((bar) => bar.id === target.barId);
    return bIdx >= 0 ? { sIdx, bIdx } : null;
  };

  useEffect(() => {
    const handleBarMarkerShortcut = (event: KeyboardEvent) => {
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.shiftKey ||
        event.isComposing ||
        isEditableKeyboardTarget(event.target) ||
        !activeBar ||
        isPickupTarget(activeBar.sIdx, activeBar.bIdx)
      ) {
        return;
      }

      const currentBar = getEditorBar(activeBar.sIdx, activeBar.bIdx);
      if (!currentBar) {
        return;
      }

      if (event.key === '[' || event.code === 'BracketLeft') {
        event.preventDefault();
        updateBar(activeBar.sIdx, activeBar.bIdx, { repeatStart: !currentBar.repeatStart });
        return;
      }

      if (event.key === ']' || event.code === 'BracketRight') {
        event.preventDefault();
        const nextRepeatEnd = !currentBar.repeatEnd;
        updateBar(activeBar.sIdx, activeBar.bIdx, {
          repeatEnd: nextRepeatEnd,
          finalBar: nextRepeatEnd ? false : currentBar.finalBar
        });
        return;
      }

      if (event.key === '\\' || event.code === 'Backslash') {
        event.preventDefault();
        const nextFinalBar = !currentBar.finalBar;
        updateBar(activeBar.sIdx, activeBar.bIdx, {
          finalBar: nextFinalBar,
          repeatEnd: nextFinalBar ? false : currentBar.repeatEnd
        });
      }
    };

    window.addEventListener('keydown', handleBarMarkerShortcut);
    return () => window.removeEventListener('keydown', handleBarMarkerShortcut);
  }, [activeBar, song]);

  const isPickupTarget = (sIdx: number, bIdx: number) => (
    sIdx === PICKUP_SECTION_INDEX && bIdx === PICKUP_BAR_INDEX
  );

  const getEditorBar = (sIdx: number, bIdx: number): Bar | undefined => {
    if (!isPickupTarget(sIdx, bIdx)) {
      return song.sections[sIdx]?.bars[bIdx];
    }

    if (!song.pickup) return undefined;

    return {
      id: song.pickup.id,
      timeSignature: getPickupTimeSignature(song.pickup, song.timeSignature),
      partialMeasure: true,
      chords: [],
      riff: song.pickup.riff,
      riffVoices: song.pickup.riffVoices,
      rhythm: song.pickup.rhythm
    };
  };

  const getPreviousRhythmEditorBar = (sIdx: number, bIdx: number): Bar | undefined => {
    if (isPickupTarget(sIdx, bIdx)) return undefined;
    if (sIdx === 0 && bIdx === 0 && song.pickup) {
      return getEditorBar(PICKUP_SECTION_INDEX, PICKUP_BAR_INDEX);
    }
    if (bIdx > 0) {
      return song.sections[sIdx]?.bars[bIdx - 1];
    }
    if (sIdx > 0) {
      return song.sections[sIdx - 1]?.bars.at(-1);
    }
    return undefined;
  };

  const getNextRhythmEditorBar = (sIdx: number, bIdx: number): Bar | undefined => {
    if (isPickupTarget(sIdx, bIdx)) {
      return song.sections[0]?.bars[0];
    }
    if (bIdx < (song.sections[sIdx]?.bars.length ?? 0) - 1) {
      return song.sections[sIdx]?.bars[bIdx + 1];
    }
    return undefined;
  };

  const getRhythmTieFromPrevious = (sIdx: number, bIdx: number) => {
    const previousBar = getPreviousRhythmEditorBar(sIdx, bIdx);
    if (!previousBar?.rhythm) return false;
    return rhythmEndsWithTieToNext(previousBar.rhythm, getBarTimeSignature(previousBar));
  };

  const getNextRhythmNotation = (sIdx: number, bIdx: number) => getNextRhythmEditorBar(sIdx, bIdx)?.rhythm;

  const getNextRhythmTimeSignature = (sIdx: number, bIdx: number) => {
    const nextBar = getNextRhythmEditorBar(sIdx, bIdx);
    return nextBar ? getBarTimeSignature(nextBar) : song.timeSignature;
  };

  const addPickupMeasure = () => {
    if (song.pickup) return;
    const nextPickup = createPickupMeasure();
    clearEditorSelectionState();
    notifyChange({ ...song, pickup: nextPickup });
    markActiveSection(song.sections[0]?.id ?? null);
    markActiveBar(PICKUP_SECTION_INDEX, PICKUP_BAR_INDEX);
    setJianpuCursor({ sIdx: PICKUP_SECTION_INDEX, bIdx: PICKUP_BAR_INDEX, beatIndex: 0 });
    setSelection({
      sIdx: PICKUP_SECTION_INDEX,
      bIdx: PICKUP_BAR_INDEX,
      start: 0,
      end: 0,
      text: '',
      type: 'riff'
    });
  };

  const removePickupMeasure = () => {
    if (!song.pickup) return;
    clearEditorSelectionState();
    notifyChange({ ...song, pickup: undefined });
    setPickupPasteError(false);
  };

  const handleCopyRhythm = (sIdx: number, bIdx: number) => {
    setCopiedRhythm(getEditorBar(sIdx, bIdx)?.rhythm || '');
  };

  const handleCopyJianpu = (sIdx: number, bIdx: number) => {
    setCopiedJianpu(getRiffValue(sIdx, bIdx));
    setCopiedJianpuMeter(getBarTimeSignature(getEditorBar(sIdx, bIdx)));
  };

  const handlePasteJianpu = (sIdx: number, bIdx: number) => {
    if (copiedJianpu === null) {
      return;
    }

    if (isPickupTarget(sIdx, bIdx) && song.pickup?.timeSignature) {
      const pasted = resizePickup({ timeSignature: copiedJianpuMeter, riff: copiedJianpu }, song.timeSignature, song.pickup.timeSignature);
      setPickupPasteError(!pasted);
      if (!pasted) return;
      updateBar(sIdx, bIdx, { riff: pasted.riff || undefined });
      return;
    }
    const nextRiff = getCanonicalRiffNotationForBar(copiedJianpu, sIdx, bIdx, true);
    const sanitizedRiff = applyRiffValue(sIdx, bIdx, nextRiff);
    setRiffCaretSelection(sIdx, bIdx, sanitizedRiff, sanitizedRiff.length);
  };

  const handlePasteRhythm = (sIdx: number, bIdx: number) => {
    if (copiedRhythm === null) {
      return;
    }

    if (isPickupTarget(sIdx, bIdx) && song.pickup?.timeSignature) {
      const pasted = parseRhythmNotation(copiedRhythm, song.pickup.timeSignature);
      setPickupPasteError(pasted.overflow || pasted.invalidTokens.length > 0);
      if (pasted.overflow || pasted.invalidTokens.length > 0) return;
    }
    updateBar(sIdx, bIdx, { rhythm: copiedRhythm || undefined });
    focusRhythmEditor(sIdx, bIdx);
  };

  const clearSelectionIfFocusLeftEditor = () => {
    window.setTimeout(() => {
      const active = document.activeElement as Node | null;
      const root = rootRef.current;
      const toolbar = toolbarRef.current;

      if ((active && root?.contains(active)) || (active && toolbar?.contains(active))) {
        return;
      }

      setSelection(null);
    }, 0);
  };

  const blurActiveEditableField = () => {
    const active = document.activeElement;
    const root = rootRef.current;
    if (!root || !(active instanceof HTMLElement) || !root.contains(active)) {
      return;
    }

    const isEditableInput = active instanceof HTMLInputElement
      && !active.readOnly
      && !['button', 'checkbox', 'radio', 'file', 'range'].includes(active.type);
    const isEditableTextarea = active instanceof HTMLTextAreaElement;
    const isContentEditable = active.isContentEditable;

    if (isEditableInput || isEditableTextarea || isContentEditable) {
      active.blur();
    }
  };

  const getBarTimeSignature = (bar?: Bar) => (
    bar ? getEffectiveTimeSignatureForBar(song, bar) : getEffectiveTimeSignature(undefined, song.timeSignature)
  );
  const getCanonicalRiffNotationForBar = (notation: string | undefined, sIdx: number, bIdx: number, trimTrailingEmpty = false) => (
    getCanonicalJianpuNotation(notation, getBarTimeSignature(getEditorBar(sIdx, bIdx)), trimTrailingEmpty)
  );
  const getBarPanelKey = (bar: Bar, sIdx: number, bIdx: number) => bar.id || `${sIdx}-${bIdx}`;
  const hasBarAnnotationMarks = (bar: Bar) => (
    Object.keys(bar.chordMarks ?? {}).length > 0 ||
    Boolean(bar.rhythmMark) ||
    Boolean(bar.unisonMark?.enabled)
  );
  const getBarPanelState = (bar: Bar, sIdx: number, bIdx: number) => {
    const state = barPanels[getBarPanelKey(bar, sIdx, bIdx)];
    const barLabel = getBarDisplayLabel(bar);
    return {
      riff: state?.riff ?? Boolean(bar.riff || barLabel),
      key: state?.key ?? Boolean(bar.keyChangeTo),
      barTime: state?.barTime ?? Boolean(bar.timeSignature),
      rhythm: state?.rhythm ?? Boolean(bar.rhythm),
      marks: state?.marks ?? hasBarAnnotationMarks(bar),
      more: state?.more ?? Boolean(
        barLabel ||
        bar.annotation ||
        bar.leftMarker ||
        bar.rightMarker ||
        bar.leftText ||
        bar.rightText ||
        bar.repeatStart ||
        bar.repeatEnd ||
        bar.doubleBar ||
        bar.doubleBarStart ||
        bar.finalBar ||
        bar.ending
      )
    };
  };
  const getCleanChordMarks = (marks: Bar['chordMarks']) => (
    marks && Object.keys(marks).length > 0 ? marks : undefined
  );
  const pruneChordMarksForChordCount = (marks: Bar['chordMarks'], chordCount: number) => {
    if (!marks || chordCount <= 0) return undefined;
    const nextMarks = Object.entries(marks).reduce<NonNullable<Bar['chordMarks']>>((result, [rawIndex, mark]) => {
      const index = Number(rawIndex);
      if (Number.isInteger(index) && index >= 0 && index < chordCount && (mark.color || mark.special || mark.beatOffset)) {
        result[index] = mark;
      }
      return result;
    }, {});
    return getCleanChordMarks(nextMarks);
  };
  const renderAnnotationColorPicker = (
    selectedColor: AnnotationColorId | undefined,
    fallbackColor: AnnotationColorId,
    disabled: boolean,
    onSelect: (color: AnnotationColorId) => void
  ) => {
    const effectiveColor = selectedColor ?? fallbackColor;

    return (
      <div className="flex flex-wrap gap-1">
        {ANNOTATION_COLOR_OPTIONS.map((option) => {
          const selected = option.id === effectiveColor;
          const title = language === 'zh' ? option.labelZh : option.label;

          return (
            <button
              key={option.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(option.id)}
              className="inline-flex h-6 w-6 items-center justify-center rounded-md border transition-transform disabled:cursor-not-allowed disabled:opacity-40"
              style={{
                backgroundColor: option.soft,
                borderColor: selected ? option.text : option.border,
                boxShadow: selected ? `0 0 0 2px ${option.soft}, inset 0 0 0 1px rgba(255,255,255,0.8)` : 'none',
                transform: selected ? 'scale(1.04)' : 'scale(1)'
              }}
              title={title}
              aria-label={title}
            >
              <span
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: option.text }}
              />
            </button>
          );
        })}
      </div>
    );
  };
  const renderAnnotationMarkControls = (bar: Bar, sIdx: number, bIdx: number) => {
    const visibleChordEntries = normalizeBarChords(bar.chords)
      .map((chord, index) => ({ chord: chord.trim(), index }))
      .filter(({ chord }) => chord.length > 0);
    const hasRhythm = Boolean(bar.rhythm?.trim());

    const updateChordMark = (chordIndex: number, nextMark: NonNullable<Bar['chordMarks']>[number] | undefined) => {
      const nextMarks = { ...(bar.chordMarks ?? {}) };
      if (nextMark?.color || nextMark?.special || nextMark?.beatOffset) {
        nextMarks[chordIndex] = nextMark;
      } else {
        delete nextMarks[chordIndex];
      }
      updateBar(sIdx, bIdx, { chordMarks: getCleanChordMarks(nextMarks) });
    };

    const setRhythmColor = (color: AnnotationColorId) => {
      if (!hasRhythm) return;
      updateBar(sIdx, bIdx, { rhythmMark: { color } });
    };

    const unisonEnabled = Boolean(bar.unisonMark?.enabled);
    const setUnisonColor = (color: AnnotationColorId) => {
      updateBar(sIdx, bIdx, { unisonMark: { enabled: true, color } });
    };

    return (
      <div className="rounded-lg border border-gray-200 bg-gray-50 p-2">
        <div className="mb-2 flex items-center justify-between gap-2">
          <label className="block text-[10px] font-bold uppercase text-gray-400">{copy.editor.colorMarks}</label>
          <span className="text-[10px] font-semibold text-gray-400">{copy.editor.marks}</span>
        </div>

        <div className="space-y-3">
          {!bar.chordTimingUnspecified&&<ChordSubdivisionsEditor bar={bar} beats={Number(getEffectiveTimeSignatureForBar(song,bar).split('/')[0]) || 4} language={language} onChange={chordSubdivisions => updateBar(sIdx,bIdx,{chordSubdivisions})}/>}
          <div>
            <div className="mb-1 text-[10px] font-bold uppercase text-gray-400">{copy.editor.chordColors}</div>
            {visibleChordEntries.length > 0 ? (
              <div className="space-y-1.5">
                {visibleChordEntries.map(({ chord, index }) => {
                  const mark = bar.chordMarks?.[index];
                  const color = mark?.color ?? (mark?.special ? DEFAULT_SPECIAL_CHORD_COLOR : undefined);

                  return (
                    <div key={`${index}-${chord}`} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2 py-1.5">
                      <div className="min-w-0 truncate font-mono text-xs font-bold text-gray-800">{chord}</div>
                      <div className="col-span-2"><ChordBeatOffsetPicker occupiedOffsets={bar.chordSubdivisions?.filter(e=>e.beat===getChordAnchorSlotIndexes(bar.chords,Number(getEffectiveTimeSignatureForBar(song,bar).split('/')[0])||4)[index]).map(e=>e.offset)} value={getChordBeatOffset(bar, index)} disabled={bar.chordTimingUnspecified||!canOffsetChord(chord)} language={language} onChange={value => updateBar(sIdx, bIdx, setRawChordBeatOffset(bar, index, value))}/></div>
                      {renderAnnotationColorPicker(color, DEFAULT_SPECIAL_CHORD_COLOR, false, (nextColor) => {
                        updateChordMark(index, { ...(mark ?? {}), color: nextColor });
                      })}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            updateChordMark(index, mark?.special
                              ? { ...mark, special: undefined }
                              : { ...(mark ?? {}), color: mark?.color ?? DEFAULT_SPECIAL_CHORD_COLOR, special: true });
                          }}
                          className={`h-6 rounded-md border px-1.5 text-[10px] font-bold transition-colors ${
                            mark?.special
                              ? 'border-amber-300 bg-amber-100 text-amber-800'
                              : 'border-gray-200 bg-white text-gray-400 hover:border-amber-200 hover:text-amber-700'
                          }`}
                          title={copy.editor.specialChord}
                        >
                          {language === 'zh' ? '特' : 'S'}
                        </button>
                        <button
                          type="button"
                          onClick={() => updateChordMark(index, mark?.beatOffset ? { beatOffset: mark.beatOffset } : undefined)}
                          className="h-6 rounded-md border border-gray-200 bg-white px-1.5 text-[10px] font-bold text-gray-400 transition-colors hover:border-rose-200 hover:text-rose-600"
                          title={copy.editor.clearMark}
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-md border border-dashed border-gray-200 bg-white px-2 py-2 text-[10px] text-gray-400">
                {copy.editor.noChordsToMark}
              </div>
            )}
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-md border border-gray-200 bg-white px-2 py-1.5">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase text-gray-400">{copy.editor.rhythmColor}</span>
                {bar.rhythmMark && (
                  <button
                    type="button"
                    onClick={() => updateBar(sIdx, bIdx, { rhythmMark: undefined })}
                    className="text-[10px] font-bold text-gray-400 transition-colors hover:text-rose-600"
                  >
                    {copy.editor.clearMark}
                  </button>
                )}
              </div>
              {renderAnnotationColorPicker(bar.rhythmMark?.color, DEFAULT_RHYTHM_MARK_COLOR, !hasRhythm, setRhythmColor)}
              {!hasRhythm && (
                <div className="mt-1 text-[10px] leading-4 text-gray-400">{copy.editor.rhythmMarkNeedsRhythm}</div>
              )}
            </div>

            <div className="rounded-md border border-gray-200 bg-white px-2 py-1.5">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase text-gray-400">{copy.editor.unison}</span>
                <button
                  type="button"
                  onClick={() => {
                    updateBar(sIdx, bIdx, {
                      unisonMark: unisonEnabled
                        ? undefined
                        : { enabled: true, color: bar.unisonMark?.color ?? DEFAULT_UNISON_MARK_COLOR }
                    });
                  }}
                  className={`h-6 rounded-md border px-2 text-[10px] font-bold transition-colors ${
                    unisonEnabled
                      ? 'border-sky-300 bg-sky-100 text-sky-800'
                      : 'border-gray-200 bg-white text-gray-400 hover:border-sky-200 hover:text-sky-700'
                  }`}
                >
                  {unisonEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
              {renderAnnotationColorPicker(bar.unisonMark?.color, DEFAULT_UNISON_MARK_COLOR, !unisonEnabled, setUnisonColor)}
            </div>
          </div>
        </div>
      </div>
    );
  };
  const updateBarPanelState = (bar: Bar, sIdx: number, bIdx: number, patch: BarPanelState) => {
    if (patch.riff !== undefined || patch.rhythm !== undefined) {
      blurActiveEditableField();
    }

    const key = getBarPanelKey(bar, sIdx, bIdx);
    setBarPanels(current => ({
      ...current,
      [key]: {
        ...current[key],
        ...patch
      }
    }));
  };
  const songTimeSignatureParts = splitTimeSignatureInput(song.timeSignature);

  const cloneBar = (bar: Bar): Bar => ({
    ...bar,
    id: createBarId(),
    riff: bar.riff ? getCanonicalJianpuNotation(bar.riff, getBarTimeSignature(bar), true) || undefined : undefined,
    chords: normalizeBarChords(bar.chords)
  });

  const setBarRef = (barId: string | undefined, node: HTMLDivElement | null) => {
    if (!barId) return;
    if (node) {
      barRefs.current.set(barId, node);
    } else {
      barRefs.current.delete(barId);
    }
  };

  const setSectionRef = (sectionId: string | undefined, node: HTMLDivElement | null) => {
    if (!sectionId) return;
    if (node) {
      sectionRefs.current.set(sectionId, node);
    } else {
      sectionRefs.current.delete(sectionId);
    }
  };

  const setSectionTitleRef = (sectionId: string | undefined, node: HTMLTextAreaElement | null) => {
    if (!sectionId) return;
    if (node) {
      sectionTitleRefs.current.set(sectionId, node);
      resizeSectionTitleTextarea(node);
    } else {
      sectionTitleRefs.current.delete(sectionId);
    }
  };

  const closeSectionTitleSuggestions = (sectionId?: string | null) => {
    setSectionTitleSuggestionState((current) => {
      if (sectionId && current.sectionId !== sectionId) {
        return current;
      }
      if (current.sectionId === null) {
        return current;
      }
      return {
        sectionId: null,
        highlightedIndex: 0,
        manuallyOpened: false
      };
    });
  };

  const openSectionTitleSuggestions = (sectionId: string, manuallyOpened: boolean) => {
    setSectionTitleSuggestionState((current) => ({
      sectionId,
      highlightedIndex: current.sectionId === sectionId ? current.highlightedIndex : 0,
      manuallyOpened
    }));
  };

  const markActiveSection = (sectionId: string | null) => {
    onActiveSectionChange?.(sectionId);
  };

  const markActiveBar = (sIdx: number, bIdx: number) => {
    onActiveBarChange?.({ sIdx, bIdx });
  };

  const focusChordInputWithRetry = (sIdx: number, bIdx: number, attempt = 0) => {
    if (attempt === 0) expandSection(sIdx);
    const input = document.getElementById(`editor-s${sIdx}-b${bIdx}-chords`) as HTMLInputElement | null;
    const barElement = document.getElementById(`editor-bar-${sIdx}-b${bIdx}`);

    if (!input) {
      if (attempt < 10) {
        window.setTimeout(() => focusChordInputWithRetry(sIdx, bIdx, attempt + 1), 50);
      }
      return;
    }

    if (barElement) {
      scrollBarElementToCenter(barElement);
    }

    try {
      input.focus({ preventScroll: true });
    } catch {
      input.focus();
    }

    const caretPosition = Math.min(input.value.length, Math.max(0, input.selectionStart ?? input.value.length));
    input.setSelectionRange(caretPosition, caretPosition);
  };

  const focusSectionTitleWithRetry = (sIdx: number, sectionId: string, attempt = 0) => {
    const input = sectionTitleRefs.current.get(sectionId);
    const sectionElement = sectionRefs.current.get(sectionId) ?? document.getElementById(`section-${sIdx}`);

    if (!input) {
      if (attempt < 10) {
        window.setTimeout(() => focusSectionTitleWithRetry(sIdx, sectionId, attempt + 1), 50);
      }
      return;
    }

    if (sectionElement) {
      sectionElement.scrollIntoView({ behavior: 'instant', block: 'start' });
    }

    try {
      input.focus({ preventScroll: true });
    } catch {
      input.focus();
    }

    resizeSectionTitleTextarea(input);
    const caretPosition = input.value.length;
    input.setSelectionRange(caretPosition, caretPosition);
  };

  const focusFirstChordInputInSection = (sIdx: number) => {
    expandSection(sIdx);
    window.requestAnimationFrame(() => {
      const input = document.querySelector<HTMLInputElement>(`input[data-chord-input][data-sidx="${sIdx}"]`);
      if (!input) return;
      try {
        input.focus({ preventScroll: true });
      } catch {
        input.focus();
      }
      input.select();
    });
  };

  const queueChordInputFocus = (sIdx: number, bIdx: number, sectionId: string | null) => {
    markActiveSection(sectionId);
    markActiveBar(sIdx, bIdx);
    setSelection({
      sIdx,
      bIdx,
      start: 0,
      end: 0,
      text: '',
      type: 'chord'
    });
    window.requestAnimationFrame(() => focusChordInputWithRetry(sIdx, bIdx));
  };

  const queueSectionTitleFocus = (sIdx: number, sectionId: string) => {
    markActiveSection(sectionId);
    onActiveBarChange?.(null);
    clearEditorSelectionState();
    window.requestAnimationFrame(() => focusSectionTitleWithRetry(sIdx, sectionId));
  };

  const insertEmptyBarAt = (sIdx: number, insertIndex: number) => {
    const section = song.sections[sIdx];
    if (!section) return;

    const newBars = [...section.bars];
    newBars.splice(insertIndex, 0, createEmptyBar());
    updateSection(sIdx, { ...section, bars: newBars });
    queueChordInputFocus(sIdx, insertIndex, section.id ?? null);
  };

  const setSectionBarCount = (sIdx: number, rawCount: number) => {
    const section = song.sections[sIdx];
    if (!section || section.bars.some(hasUnmeteredChords) || !Number.isFinite(rawCount)) return;

    const targetCount = clampSectionBarCount(rawCount);
    const currentCount = section.bars.length;
    if (targetCount === currentCount) return;

    if (targetCount > currentCount) {
      const addedBars = Array.from({ length: targetCount - currentCount }, () => createEmptyBar());
      updateSection(sIdx, { ...section, bars: [...section.bars, ...addedBars] });
      queueChordInputFocus(sIdx, currentCount, section.id ?? null);
      return;
    }

    const nextCount = Math.max(targetCount, getMinimumSafeSectionBarCount(section));
    if (nextCount === currentCount) return;

    const nextSection = sanitizeSectionJianpuSlurs({
      ...section,
      bars: section.bars.slice(0, nextCount)
    }, sIdx);

    if (activeBar?.sIdx === sIdx && activeBar.bIdx >= nextCount) {
      markActiveBar(sIdx, nextCount - 1);
      clearEditorSelectionState();
    }

    updateSection(sIdx, nextSection);
  };

  const getNextChordBarTarget = (sIdx: number, bIdx: number) => {
    const currentSection = song.sections[sIdx];
    if (!currentSection) return null;

    if (bIdx + 1 < currentSection.bars.length) {
      return {
        sIdx,
        bIdx: bIdx + 1,
        sectionId: currentSection.id ?? null
      };
    }

    return null;
  };

  const focusNextChordBarOrInsert = (sIdx: number, bIdx: number) => {
    const nextTarget = getNextChordBarTarget(sIdx, bIdx);
    if (nextTarget) {
      queueChordInputFocus(nextTarget.sIdx, nextTarget.bIdx, nextTarget.sectionId);
      return;
    }

    insertEmptyBarAt(sIdx, bIdx + 1);
  };

  const deleteBarAndFocusPrevious = (sIdx: number, bIdx: number) => {
    const section = song.sections[sIdx];
    if (!section || bIdx < 0 || bIdx >= section.bars.length) return;

    const newBars = section.bars.filter((_, index) => index !== bIdx);
    updateSection(sIdx, sanitizeSectionJianpuSlurs({ ...section, bars: newBars }, sIdx));

    if (newBars.length > 0) {
      queueChordInputFocus(sIdx, Math.max(0, bIdx - 1), section.id ?? null);
    } else {
      clearEditorSelectionState();
      onActiveBarChange?.(null);
    }
  };

  // Shared chord-input keys: [ ] \ toggle the bar markers, Option+number adds
  // repeat ending numbers, and Backspace on an empty bar deletes it. Returns
  // true when the key was handled so the caller can stop.
  const handleChordInputShortcutKeys = (event: React.KeyboardEvent<HTMLInputElement>, sIdx: number, bIdx: number): boolean => {
    if (event.ctrlKey || event.metaKey || (event.nativeEvent as KeyboardEvent).isComposing) {
      return false;
    }
    if (isPickupTarget(sIdx, bIdx)) {
      return false;
    }

    const currentBar = getEditorBar(sIdx, bIdx);

    if (event.altKey) {
      const digit = !event.shiftKey ? getEndingShortcutDigit(event.key, event.code) : null;
      if (currentBar && digit) {
        event.preventDefault();
        updateBar(sIdx, bIdx, { ending: toggleEndingNumber(currentBar.ending, digit) });
        return true;
      }
      return false;
    }

    if (event.key === '[' || event.code === 'BracketLeft') {
      event.preventDefault();
      if (currentBar) updateBar(sIdx, bIdx, { repeatStart: !currentBar.repeatStart });
      return true;
    }
    if (event.key === ']' || event.code === 'BracketRight') {
      event.preventDefault();
      if (currentBar) {
        const nextRepeatEnd = !currentBar.repeatEnd;
        updateBar(sIdx, bIdx, { repeatEnd: nextRepeatEnd, finalBar: nextRepeatEnd ? false : currentBar.finalBar });
      }
      return true;
    }
    if (event.key === '\\' || event.code === 'Backslash') {
      event.preventDefault();
      if (currentBar) {
        const nextFinalBar = !currentBar.finalBar;
        updateBar(sIdx, bIdx, { finalBar: nextFinalBar, repeatEnd: nextFinalBar ? false : currentBar.repeatEnd });
      }
      return true;
    }

    if (event.key === 'Backspace') {
      const input = event.currentTarget;
      const isEmptyBar = (currentBar?.chords.length ?? 0) === 0
        && !currentBar?.rhythm
        && !currentBar?.riff
        && !currentBar?.repeatStart
        && !currentBar?.repeatEnd
        && !currentBar?.doubleBar
        && !currentBar?.doubleBarStart
        && !currentBar?.finalBar
        && !currentBar?.ending
        && !currentBar?.label
        && !currentBar?.annotation
        && !hasBarAnnotationMarks(currentBar)
        && !currentBar?.leftMarker
        && !currentBar?.rightMarker
        && input.value.length === 0;
      if (isEmptyBar && input.selectionStart === 0 && input.selectionEnd === 0) {
        event.preventDefault();
        deleteBarAndFocusPrevious(sIdx, bIdx);
        return true;
      }
    }

    return false;
  };

  useEffect(() => {
    const rootNode = rootRef.current;
    const scrollRoot = rootNode?.closest('[data-editor-scroll-root]') as HTMLElement | null;
    if (!rootNode || !scrollRoot) return;

    let frameId: number | null = null;

    const updateActiveSectionFromScroll = () => {
      frameId = null;
      const rootRect = scrollRoot.getBoundingClientRect();
      const topFocusY = rootRect.top + Math.min(rootRect.height * 0.12, 88);
      const candidates: Array<{ sectionId: string; score: number; visibleHeight: number }> = [];

      song.sections.forEach((section, idx) => {
        const sectionId = section.id || `section-${idx}`;
        const node = sectionRefs.current.get(sectionId);
        if (!node) return;

        const rect = node.getBoundingClientRect();
        const visibleTop = Math.max(rect.top, rootRect.top);
        const visibleBottom = Math.min(rect.bottom, rootRect.bottom);
        const visibleHeight = Math.max(0, visibleBottom - visibleTop);
        if (visibleHeight <= 0) return;

        const sectionHeight = Math.max(1, rect.height);
        const visibleRatio = visibleHeight / sectionHeight;
        const topDistancePenalty = Math.abs(rect.top - topFocusY) * 0.16;
        const focusBonus = rect.top <= topFocusY && rect.bottom >= topFocusY ? 42 : 0;
        const score = visibleHeight + (visibleRatio * 180) + focusBonus - topDistancePenalty;

        candidates.push({ sectionId, score, visibleHeight });
      });

      if (candidates.length === 0) {
        return;
      }

      candidates.sort((left, right) => right.score - left.score);
      const bestCandidate = candidates[0];
      const currentCandidate = activeSectionId
        ? candidates.find((candidate) => candidate.sectionId === activeSectionId)
        : null;

      // Keep the current section while it is still substantially visible to avoid
      // bouncing between adjacent sections near the viewport boundary.
      if (
        currentCandidate &&
        currentCandidate.visibleHeight > 48 &&
        currentCandidate.score >= bestCandidate.score - 32
      ) {
        return;
      }

      const nextSectionId = bestCandidate.sectionId;
      if (nextSectionId !== activeSectionId) {
        markActiveSection(nextSectionId);
      }
    };

    const requestUpdate = () => {
      if (frameId !== null) return;
      frameId = window.requestAnimationFrame(updateActiveSectionFromScroll);
    };

    requestUpdate();
    scrollRoot.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate);

    return () => {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
      scrollRoot.removeEventListener('scroll', requestUpdate);
      window.removeEventListener('resize', requestUpdate);
    };
  }, [activeSectionId, song.sections, onActiveSectionChange]);

  useLayoutEffect(() => {
    const pending = pendingSwapAnimationRef.current;
    if (!pending) return;

    pendingSwapAnimationRef.current = null;
    pending.barRects.forEach(({ barId, rect }) => {
      const node = barRefs.current.get(barId);
      if (!node) return;
      const nextRect = node.getBoundingClientRect();
      const deltaX = rect.left - nextRect.left;
      const deltaY = rect.top - nextRect.top;
      if (Math.abs(deltaX) < 1 && Math.abs(deltaY) < 1) return;

      node.animate(
        [
          { transform: `translate(${deltaX}px, ${deltaY}px) scale(1.02)`, boxShadow: '0 12px 28px rgba(79, 70, 229, 0.16)' },
          { transform: 'translate(0, 0) scale(1)', boxShadow: '0 1px 2px rgba(15, 23, 42, 0.08)' }
        ],
        { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
    });
  }, [song.sections]);

  useLayoutEffect(() => {
    song.sections.forEach((section, index) => {
      const sectionId = section.id || `section-${index}`;
      resizeSectionTitleTextarea(sectionTitleRefs.current.get(sectionId) ?? null);
    });
  }, [song.sections]);

  const captureBarRects = (sectionIndices: number[]) => {
    const uniqueBarIds = Array.from(new Set(
      sectionIndices.flatMap((sectionIndex) =>
        song.sections[sectionIndex]?.bars.map((bar) => bar.id).filter((id): id is string => Boolean(id)) || []
      )
    ));

    return uniqueBarIds
      .map((barId) => {
        const node = barRefs.current.get(barId);
        const rect = node?.getBoundingClientRect();
        return rect ? { barId, rect } : null;
      })
      .filter((entry): entry is { barId: string; rect: DOMRect } => Boolean(entry));
  };

  const getDraggedBar = (event: React.DragEvent): DragBarPayload | null => {
    const payload = event.dataTransfer.getData('application/x-chordmaster-bar');
    if (!payload) return null;

    try {
      const parsed = JSON.parse(payload) as DragBarPayload;
      return Number.isInteger(parsed?.sourceSectionIdx) && Number.isInteger(parsed?.sourceBarIdx) ? parsed : null;
    } catch {
      return null;
    }
  };

  const handleBarDragStart = (event: React.DragEvent, sIdx: number, bIdx: number) => {
    const payload: DragBarPayload = {
      sourceSectionIdx: sIdx,
      sourceBarIdx: bIdx
    };
    setIsBarDragging(true);
    event.dataTransfer.effectAllowed = 'copyMove';
    event.dataTransfer.setData('application/x-chordmaster-bar', JSON.stringify(payload));
    event.dataTransfer.setData('text/plain', `Bar ${bIdx + 1}`);
  };

  const getBarInsertPosition = (event: React.DragEvent<HTMLElement>): BarInsertPosition => {
    const rect = event.currentTarget.getBoundingClientRect();
    const relativeX = event.clientX - rect.left;
    return relativeX < rect.width / 2 ? 'before' : 'after';
  };

  const handleBarDrop = (event: React.DragEvent<HTMLElement>, sIdx: number, bIdx: number) => {
    event.preventDefault();
    const payload = getDraggedBar(event);
    setDragOverTarget(null);
    setIsBarDragging(false);
    if (!payload) return;
    if (payload.sourceSectionIdx === sIdx && payload.sourceBarIdx === bIdx) return;

    const sourceSection = song.sections[payload.sourceSectionIdx];
    const targetSection = song.sections[sIdx];
    const sourceBar = sourceSection?.bars[payload.sourceBarIdx];
    if (!sourceBar || !targetSection) return;
    const insertPosition = getBarInsertPosition(event);
    const insertingAfter = insertPosition === 'after';

    const newSections = [...song.sections];
    const sourceBars = [...sourceSection.bars];
    const [movedBar] = sourceBars.splice(payload.sourceBarIdx, 1);
    if (!movedBar) return;

    if (payload.sourceSectionIdx === sIdx) {
      const destinationBars = sourceBars;
      let insertIndex = bIdx + (insertingAfter ? 1 : 0);
      if (payload.sourceBarIdx < insertIndex) {
        insertIndex -= 1;
      }
      insertIndex = Math.max(0, Math.min(destinationBars.length, insertIndex));
      destinationBars.splice(insertIndex, 0, movedBar);
      const barRects = captureBarRects([sIdx]);
      newSections[sIdx] = { ...targetSection, bars: destinationBars };
      if (barRects.length > 0) {
        pendingSwapAnimationRef.current = { barRects };
      }
      clearEditorSelectionState();
      notifyChange({ ...song, sections: newSections });
      setCopiedBarHighlight({ sIdx, bIdx: insertIndex });
      return;
    }

    const destinationBars = [...targetSection.bars];
    const insertIndex = Math.max(0, Math.min(destinationBars.length, bIdx + (insertingAfter ? 1 : 0)));
    destinationBars.splice(insertIndex, 0, movedBar);
    const barRects = captureBarRects([payload.sourceSectionIdx, sIdx]);
    newSections[payload.sourceSectionIdx] = { ...sourceSection, bars: sourceBars };
    newSections[sIdx] = { ...targetSection, bars: destinationBars };
    if (barRects.length > 0) {
      pendingSwapAnimationRef.current = { barRects };
    }
    clearEditorSelectionState();
    notifyChange({ ...song, sections: newSections });
    setCopiedBarHighlight({ sIdx, bIdx: insertIndex });
  };

  const handleAppendBarDrop = (event: React.DragEvent, sIdx: number) => {
    event.preventDefault();
    event.stopPropagation();
    const payload = getDraggedBar(event);
    setDragOverTarget(null);
    setIsBarDragging(false);
    if (!payload) return;

    const sourceSection = song.sections[payload.sourceSectionIdx];
    const sourceBar = sourceSection?.bars[payload.sourceBarIdx];
    if (!sourceBar) return;

    const targetSection = song.sections[sIdx];
    suppressAddBarClickRef.current = `append-${sIdx}`;
    clearEditorSelectionState();
    updateSection(sIdx, { ...targetSection, bars: [...targetSection.bars, cloneBar(sourceBar)] });
    setCopiedBarHighlight({ sIdx, bIdx: targetSection.bars.length });
    window.setTimeout(() => {
      if (suppressAddBarClickRef.current === `append-${sIdx}`) {
        suppressAddBarClickRef.current = null;
      }
    }, 0);
  };

  const duplicateBarAfter = (sIdx: number, bIdx: number) => {
    const targetSection = song.sections[sIdx];
    const newBars = [...targetSection.bars];
    newBars.splice(bIdx + 1, 0, cloneBar(targetSection.bars[bIdx]));
    clearEditorSelectionState();
    updateSection(sIdx, { ...targetSection, bars: newBars });
    setCopiedBarHighlight({ sIdx, bIdx: bIdx + 1 });
  };

  useEffect(() => {
    if (!copiedBarHighlight) return;
    const timer = window.setTimeout(() => setCopiedBarHighlight(null), 900);
    return () => window.clearTimeout(timer);
  }, [copiedBarHighlight]);

  const getRhythmSegments = (value: string) => {
    return Array.from(value.matchAll(/\S+/g)).map((match) => ({
      value: match[0],
      start: match.index || 0,
      end: (match.index || 0) + match[0].length
    }));
  };

  const getRhythmTokens = (sIdx: number, bIdx: number) => {
    const value = getEditorBar(sIdx, bIdx)?.rhythm || '';
    return normalizeRhythmInput(value).split(/\s+/).filter(Boolean);
  };

  const getRhythmEditorEvents = (sIdx: number, bIdx: number, rhythmValue?: string): RhythmEditorEvent[] => {
    const bar = getEditorBar(sIdx, bIdx);
    const parsed = parseRhythmNotation(rhythmValue ?? (bar?.rhythm || ''), getBarTimeSignature(bar));
    return parsed.events
      .filter((event) => !event.isHidden)
      .map((event) => ({
        startUnit: event.startUnit,
        durationUnits: event.durationUnits,
        base: event.base,
        isRest: event.isRest,
        isSlash: event.isSlash,
        ...(event.crossHead ? { crossHead: event.crossHead } : {}),
        dotted: event.dotted,
        triplet: event.triplet,
        accent: event.accent,
        tieAfter: event.tieAfter
      }));
  };

  const getRhythmEditorCursorUnits = (sIdx: number, bIdx: number, rhythmValue?: string) => {
    const bar = getEditorBar(sIdx, bIdx);
    const parsed = parseRhythmNotation(rhythmValue ?? (bar?.rhythm || ''), getBarTimeSignature(bar));
    const events = parsed.events.filter((event) => !event.isHidden);

    if (events.length === 0) {
      return [0];
    }

    const cursorUnits: number[] = [];
    let cursor = 0;

    events.forEach((event) => {
      while (cursor + 1 < event.startUnit) {
        cursorUnits.push(cursor);
        cursor += 1;
      }
      if (event.startUnit - cursor > 0.001 && Math.abs(cursor - Math.round(cursor)) > 0.001) cursorUnits.push(cursor);
      cursorUnits.push(event.startUnit);
      cursor = event.endUnit;
    });

    cursorUnits.push(Math.min(cursor, parsed.barUnits));
    return Array.from(new Set(cursorUnits)).sort((a, b) => a - b);
  };

  const parseToolbarRhythmToken = (sIdx: number, bIdx: number, token: string): RhythmEditorEvent | null => {
    const normalized = normalizeRhythmToken(token);
    const match = normalized === '/' ? ['/' as const] : normalized.match(/^(w|h|q|e|s)(3)?(r|cu|c)?(\.)?(\^)?(~)?$/);
    if (!match) return null;
    const parsed = parseRhythmNotation(normalized, getBarTimeSignature(getEditorBar(sIdx, bIdx)));
    const event = parsed.events[0];
    if (!event || parsed.invalidTokens.length) return null;

    return {
      startUnit: 0,
      durationUnits: event.durationUnits,
      base: event.base,
      isRest: event.isRest,
      isSlash: event.isSlash,
      ...(event.crossHead ? { crossHead: event.crossHead } : {}),
      dotted: event.dotted,
      triplet: event.triplet,
      accent: event.accent,
      tieAfter: event.tieAfter
    };
  };

  const buildRhythmEditorToken = (event: RhythmEditorEvent) => {
    if (event.isSlash) return '/';
    return normalizeRhythmToken(
      `${event.base}${event.triplet ? '3' : ''}${event.isRest ? 'r' : event.crossHead === 'upper' ? 'cu' : event.crossHead ? 'c' : ''}${event.dotted && !event.triplet ? '.' : ''}${!event.isRest && event.accent ? '^' : ''}${!event.isRest && event.tieAfter ? '~' : ''}`
    );
  };

  const createRhythmEditorEvent = (sIdx: number, bIdx: number, token: string, startUnit: number): RhythmEditorEvent | null => {
    const event = parseToolbarRhythmToken(sIdx, bIdx, token);
    if (!event) return null;
    return { ...event, startUnit };
  };

  const preserveRhythmEventModifiers = (existingEvent: RhythmEditorEvent, nextEvent: RhythmEditorEvent): RhythmEditorEvent => {
    if (nextEvent.isRest || nextEvent.isSlash) {
      const shouldKeepTripletRest = nextEvent.isRest && existingEvent.triplet && existingEvent.base === nextEvent.base && !nextEvent.triplet;
      const tripletRest = shouldKeepTripletRest
        ? parseToolbarRhythmToken(
            selection?.sIdx ?? 0,
            selection?.bIdx ?? 0,
            `${nextEvent.base}3r`
          )
        : null;

      return {
        ...(tripletRest ? { ...tripletRest, startUnit: nextEvent.startUnit } : nextEvent),
        dotted: nextEvent.isSlash ? false : (tripletRest ?? nextEvent).dotted,
        triplet: nextEvent.isSlash ? false : (tripletRest ?? nextEvent).triplet,
        accent: false,
        tieAfter: false
      };
    }

    return {
      ...nextEvent,
      dotted: nextEvent.triplet ? false : existingEvent.dotted,
      crossHead: nextEvent.crossHead ?? existingEvent.crossHead,
      accent: existingEvent.accent,
      tieAfter: existingEvent.tieAfter
    };
  };

  const finalizeRhythmNotationForBar = (sIdx: number, bIdx: number, tokens: string[]) => {
    const normalized = normalizeRhythmInput(tokens.join(' '));
    if (!normalized) return '';

    const bar = getEditorBar(sIdx, bIdx);
    const parsedRhythm = parseRhythmNotation(normalized, getBarTimeSignature(bar));
    return parsedRhythm.events.some((event) => !event.isHidden) ? normalized : '';
  };

  const serializeRhythmEditorEvents = (sIdx: number, bIdx: number, events: RhythmEditorEvent[]) => {
    const sortedEvents = [...events]
      .filter((event) => event.durationUnits > 0)
      .sort((a, b) => a.startUnit - b.startUnit);

    const tokens: string[] = [];
    let cursor = 0;

    sortedEvents.forEach((event) => {
      if (event.startUnit > cursor) {
        tokens.push(...buildHiddenGapTokens(event.startUnit - cursor));
      }

      tokens.push(buildRhythmEditorToken(event));
      cursor = Math.max(cursor, event.startUnit + event.durationUnits);
    });

    return finalizeRhythmNotationForBar(sIdx, bIdx, tokens);
  };

  const getRhythmBarUnits = (sIdx: number, bIdx: number, rhythmValue?: string) => {
    const bar = getEditorBar(sIdx, bIdx);
    return parseRhythmNotation(rhythmValue ?? (bar?.rhythm || ''), getBarTimeSignature(bar)).barUnits;
  };

  const findRhythmEventIndexAtCursor = (events: RhythmEditorEvent[], cursorUnit: number) => (
    events.findIndex((event) => Math.abs(event.startUnit - cursorUnit) < 0.001)
  );

  const findRhythmEditableEventIndex = (events: RhythmEditorEvent[], cursorUnit: number) => {
    const exactIndex = findRhythmEventIndexAtCursor(events, cursorUnit);
    if (exactIndex !== -1) return exactIndex;

    return [...events.keys()]
      .reverse()
      .find((index) => Math.abs(events[index].startUnit + events[index].durationUnits - cursorUnit) < 0.001) ?? -1;
  };

  const getNextRhythmBoundary = (events: RhythmEditorEvent[], cursorUnit: number, barUnits: number) => (
    events.find((event) => event.startUnit > cursorUnit + 0.001)?.startUnit ?? barUnits
  );

  const getActiveRhythmCursor = (targetSelection: SelectionInfo | null = selection) => {
    if (rhythmCursor && targetSelection?.type === 'rhythm' && rhythmCursor.sIdx === targetSelection.sIdx && rhythmCursor.bIdx === targetSelection.bIdx) {
      return rhythmCursor;
    }
    if (targetSelection?.type !== 'rhythm') return null;
    const cursorUnits = getRhythmEditorCursorUnits(targetSelection.sIdx, targetSelection.bIdx);
    const cursorUnit = cursorUnits[0] ?? 0;
    return {
      sIdx: targetSelection.sIdx,
      bIdx: targetSelection.bIdx,
      cursorUnit
    };
  };

  const getSelectedRhythmTokenIndex = (targetSelection: SelectionInfo | null = selection) => {
    const activeCursor = getActiveRhythmCursor(targetSelection);
    if (activeCursor) {
      const events = getRhythmEditorEvents(activeCursor.sIdx, activeCursor.bIdx);
      return events.findIndex((event) => Math.abs(event.startUnit - activeCursor.cursorUnit) < 0.001);
    }
    return -1;
  };

  const getSelectedRhythmInsertIndex = (targetSelection: SelectionInfo | null = selection) => {
    const activeCursor = getActiveRhythmCursor(targetSelection);
    if (activeCursor) {
      return activeCursor.cursorUnit;
    }
    return -1;
  };

  const getEditableRhythmTokenContext = (targetSelection: SelectionInfo | null = selection) => {
    if (!targetSelection || targetSelection.type !== 'rhythm') {
      return { tokenIndex: -1, cursorUnit: -1 };
    }

    const cursorUnit = getSelectedRhythmInsertIndex(targetSelection);
    const events = getRhythmEditorEvents(targetSelection.sIdx, targetSelection.bIdx);

    return {
      tokenIndex: cursorUnit === -1 ? -1 : findRhythmEditableEventIndex(events, cursorUnit),
      cursorUnit
    };
  };

  const setRhythmInsertSelection = (sIdx: number, bIdx: number, value: string, insertIndex: number) => {
    blurActiveEditableField();
    const cursorUnits = getRhythmEditorCursorUnits(sIdx, bIdx, value);
    const safeCursorUnit = cursorUnits.includes(insertIndex)
      ? insertIndex
      : cursorUnits.reduce((closest, unit) => (
        Math.abs(unit - insertIndex) < Math.abs(closest - insertIndex) ? unit : closest
      ), cursorUnits[0] ?? 0);
    setRhythmCursor({ sIdx, bIdx, cursorUnit: safeCursorUnit });

    setSelection({
      sIdx,
      bIdx,
      start: 0,
      end: 0,
      text: '',
      type: 'rhythm'
    });
  };

  const focusRhythmEditor = (sIdx: number, bIdx: number) => {
    const value = getEditorBar(sIdx, bIdx)?.rhythm || '';
    if (selection?.type === 'rhythm' && selection.sIdx === sIdx && selection.bIdx === bIdx && rhythmCursor) {
      return;
    }

    const cursorUnits = getRhythmEditorCursorUnits(sIdx, bIdx, value);
    setRhythmInsertSelection(sIdx, bIdx, value, cursorUnits[cursorUnits.length - 1] ?? 0);
  };

  const moveRhythmSelection = (direction: -1 | 1) => {
    if (!selection || selection.type !== 'rhythm') return;

    const value = getEditorBar(selection.sIdx, selection.bIdx)?.rhythm || '';
    const cursorUnits = getRhythmEditorCursorUnits(selection.sIdx, selection.bIdx);
    const activeCursor = getActiveRhythmCursor(selection);
    const currentUnit = activeCursor?.cursorUnit ?? getSelectedRhythmInsertIndex(selection);
    if (currentUnit === -1) return;

    const currentUnitIndex = cursorUnits.findIndex((unit) => unit === currentUnit);
    if (currentUnitIndex === -1) return;

    const nextUnitIndex = Math.max(0, Math.min(cursorUnits.length - 1, currentUnitIndex + direction));
    setRhythmInsertSelection(selection.sIdx, selection.bIdx, value, cursorUnits[nextUnitIndex]);
  };

  const getRhythmSelectionLabel = () => {
    if (!selection || selection.type !== 'rhythm') {
      return selection?.text || '';
    }

    const events = getRhythmEditorEvents(selection.sIdx, selection.bIdx);
    const activeCursor = getActiveRhythmCursor(selection);
    const cursorUnit = activeCursor?.cursorUnit ?? getSelectedRhythmInsertIndex(selection);
    const { tokenIndex } = getEditableRhythmTokenContext(selection);
    const event = tokenIndex >= 0 ? events[tokenIndex] : null;

    if (!event) {
      if (cursorUnit !== -1) {
        const cursorUnits = getRhythmEditorCursorUnits(selection.sIdx, selection.bIdx);
        return cursorUnit === (cursorUnits[cursorUnits.length - 1] ?? -1) ? copy.editor.endSlot : copy.editor.slot;
      }
      return copy.editor.insert;
    }

    const baseLabel: Record<RhythmEditorEvent['base'], string> = {
      w: copy.editor.whole,
      h: copy.editor.half,
      q: copy.editor.quarter,
      e: copy.editor.eighth,
      s: copy.editor.sixteenth
    };
    if (event.isSlash) return '/';
    const parts = [`${event.isRest ? copy.editor.rest : baseLabel[event.base]}${event.triplet ? ' 3' : ''}${event.dotted ? ` ${copy.editor.dot.toLowerCase()}` : ''}`];

    if (event.accent) parts.push(copy.editor.accent.toLowerCase());
    if (event.tieAfter) parts.push(copy.editor.tie.toLowerCase());

    return parts.join(' · ');
  };

  const getSelectedRhythmEditorEvent = (targetSelection: SelectionInfo | null = selection) => {
    if (!targetSelection || targetSelection.type !== 'rhythm') return null;
    const { tokenIndex } = getEditableRhythmTokenContext(targetSelection);
    if (tokenIndex === -1) return null;
    return getRhythmEditorEvents(targetSelection.sIdx, targetSelection.bIdx)[tokenIndex] || null;
  };

  const handleRhythmInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, sIdx: number, bIdx: number) => {
    const isMetaKey = e.metaKey || e.ctrlKey;
    const loweredKey = e.key.toLowerCase();

    if (isMetaKey && loweredKey === 'c') {
      e.preventDefault();
      handleCopyRhythm(sIdx, bIdx);
      return;
    }

	    if (isMetaKey && loweredKey === 'v') {
	      e.preventDefault();
	      handlePasteRhythm(sIdx, bIdx);
	      return;
	    }

	    if (!isMetaKey && !e.altKey && !e.shiftKey && (loweredKey === 'd' || e.key === '.')) {
	      e.preventDefault();
	      toggleRhythmDot();
	      return;
	    }

	    if (!isMetaKey && !e.altKey && !e.shiftKey && (loweredKey === 't' || e.key === '~')) {
	      e.preventDefault();
	      toggleRhythmTie();
	      return;
	    }

	    if (e.key === 'Tab') {
      const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[data-rhythm-input]'));
      const idx = inputs.indexOf(e.currentTarget);

      if (e.shiftKey) {
        if (idx > 0) {
          e.preventDefault();
          inputs[idx - 1].focus();
          focusRhythmEditor(
            Number(inputs[idx - 1].dataset.sidx),
            Number(inputs[idx - 1].dataset.bidx)
          );
        }
      } else if (idx < inputs.length - 1) {
        e.preventDefault();
        inputs[idx + 1].focus();
        focusRhythmEditor(
          Number(inputs[idx + 1].dataset.sidx),
          Number(inputs[idx + 1].dataset.bidx)
        );
      }
      return;
    }

    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      moveRhythmSelection(-1);
      return;
    }

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      moveRhythmSelection(1);
      return;
    }

    if (e.key === 'Home') {
      e.preventDefault();
      setRhythmInsertSelection(sIdx, bIdx, getEditorBar(sIdx, bIdx)?.rhythm || '', 0);
      return;
    }

    if (e.key === 'End') {
      e.preventDefault();
      focusRhythmEditor(sIdx, bIdx);
      return;
    }

    if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault();
      clearRhythmSelection(e.key === 'Backspace' ? 'backspace' : 'delete');
      return;
    }

    if (!isMetaKey && !e.altKey && !e.shiftKey && e.key === '/') {
      e.preventDefault();
      insertRhythmToken('/');
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      setSelection(null);
    }
  };

  const setRhythmSelection = (sIdx: number, bIdx: number, tokens: string[], tokenIndex: number) => {
    setRhythmInsertSelection(sIdx, bIdx, tokens.join(' '), tokenIndex);
  };

  const HIDDEN_GAP_TOKEN_CANDIDATES = [
    { sixthUnits: 144, token: 'wx.' },
    { sixthUnits: 96, token: 'wx' },
    { sixthUnits: 72, token: 'hx.' },
    { sixthUnits: 48, token: 'hx' },
    { sixthUnits: 36, token: 'qx.' },
    { sixthUnits: 24, token: 'qx' },
    { sixthUnits: 18, token: 'ex.' },
    { sixthUnits: 16, token: 'q3x' },
    { sixthUnits: 12, token: 'ex' },
    { sixthUnits: 9, token: 'sx.' },
    { sixthUnits: 8, token: 'e3x' },
    { sixthUnits: 6, token: 'sx' },
    { sixthUnits: 4, token: 's3x' },
    { sixthUnits: 2, token: 'y' }
  ] as const;

  const buildHiddenGapTokens = (durationUnits: number): string[] => {
    const targetSixthUnits = Math.max(0, Math.round(durationUnits * 6));
    const memo = new Map<string, string[] | null>();

    const solve = (remainingSixthUnits: number, startIndex: number): string[] | null => {
      if (remainingSixthUnits === 0) return [];
      if (remainingSixthUnits < 0 || startIndex >= HIDDEN_GAP_TOKEN_CANDIDATES.length) return null;

      const key = `${remainingSixthUnits}:${startIndex}`;
      if (memo.has(key)) {
        return memo.get(key) || null;
      }

      for (let index = startIndex; index < HIDDEN_GAP_TOKEN_CANDIDATES.length; index += 1) {
        const candidate = HIDDEN_GAP_TOKEN_CANDIDATES[index];
        if (candidate.sixthUnits > remainingSixthUnits) continue;

        const next = solve(remainingSixthUnits - candidate.sixthUnits, index);
        if (next) {
          const result = [candidate.token, ...next];
          memo.set(key, result);
          return result;
        }
      }

      memo.set(key, null);
      return null;
    };

    return solve(targetSixthUnits, 0) || [];
  };

  const applySharedRhythmAction = (action: RhythmEditAction): boolean => {
    if (!selection || selection.type !== 'rhythm') return false;
    const target = getSharedSongBarTarget(selection.sIdx, selection.bIdx);
    const activeCursor = getActiveRhythmCursor(selection);
    if (!target || !activeCursor) return false;

    const result = applyRhythmEdit(
      song,
      target,
      { cursorUnit: activeCursor.cursorUnit },
      action
    );
    const indexes = getSongBarIndexesByIdentity(result.song, target);
    if (!indexes) return false;

    if (result.changed) notifyChange(result.song);
    const nextRhythm = result.song.sections[indexes.sIdx].bars[indexes.bIdx].rhythm || '';
    setRhythmInsertSelection(
      indexes.sIdx,
      indexes.bIdx,
      nextRhythm,
      result.cursor.cursorUnit
    );
    return true;
  };


  const insertRhythmToken = (token: string) => {
    if (applySharedRhythmAction({ type: 'insert', token })) return;
    if (!selection || selection.type !== 'rhythm') return;

    const activeCursor = getActiveRhythmCursor(selection);
    const template = parseToolbarRhythmToken(selection.sIdx, selection.bIdx, token);
    if (!activeCursor || !template) return;

    const barUnits = getRhythmBarUnits(selection.sIdx, selection.bIdx);
    const events = getRhythmEditorEvents(selection.sIdx, selection.bIdx);
    const cursorUnit = activeCursor.cursorUnit;
    const existingIndex = findRhythmEventIndexAtCursor(events, cursorUnit);
    let nextEvents = [...events];
    let committedEvent: RhythmEditorEvent | null = null;

    if (existingIndex !== -1) {
      const existingEvent = events[existingIndex];
      if (existingEvent.crossHead && !template.isRest && !template.isSlash && (template.base === 'w' || template.base === 'h')) return;
      const replacement = preserveRhythmEventModifiers(existingEvent, {
        ...template,
        startUnit: existingEvent.startUnit
      });
      const nextBoundary = events[existingIndex + 1]?.startUnit ?? barUnits;
      if (replacement.startUnit + replacement.durationUnits > nextBoundary + 0.001) return;
      nextEvents.splice(existingIndex, 1, replacement);
      committedEvent = replacement;
    } else {
      const insertedEvent = {
        ...template,
        startUnit: cursorUnit
      };
      const nextBoundary = getNextRhythmBoundary(events, cursorUnit, barUnits);
      if (insertedEvent.startUnit + insertedEvent.durationUnits > nextBoundary + 0.001) return;

      const insertAt = events.findIndex((event) => event.startUnit > cursorUnit + 0.001);
      if (insertAt === -1) {
        nextEvents.push(insertedEvent);
      } else {
        nextEvents.splice(insertAt, 0, insertedEvent);
      }
      committedEvent = insertedEvent;
    }

    const nextRhythm = serializeRhythmEditorEvents(selection.sIdx, selection.bIdx, nextEvents);
    updateBar(selection.sIdx, selection.bIdx, { rhythm: nextRhythm || undefined });
    setRhythmInsertSelection(
      selection.sIdx,
      selection.bIdx,
      nextRhythm,
      Math.min(barUnits, (committedEvent?.startUnit ?? cursorUnit) + (committedEvent?.durationUnits ?? 0))
    );
  };

  const toggleRhythmDot = () => {
    if (applySharedRhythmAction({ type: 'toggle-dot' })) return;
    if (!selection || selection.type !== 'rhythm') return;

    const events = getRhythmEditorEvents(selection.sIdx, selection.bIdx);
    const { tokenIndex: targetIndex } = getEditableRhythmTokenContext(selection);
    if (targetIndex === -1) return;
    const event = events[targetIndex];
    if (event.isSlash) return;
    if (event.triplet) return;
    const nextEvent = createRhythmEditorEvent(
      selection.sIdx,
      selection.bIdx,
      `${event.base}${event.isRest ? 'r' : event.crossHead === 'upper' ? 'cu' : event.crossHead ? 'c' : ''}${event.dotted ? '' : '.'}${!event.isRest && event.accent ? '^' : ''}${!event.isRest && event.tieAfter ? '~' : ''}`,
      event.startUnit
    );
    if (!nextEvent) return;

    const barUnits = getRhythmBarUnits(selection.sIdx, selection.bIdx);
    const nextBoundary = events[targetIndex + 1]?.startUnit ?? barUnits;
    if (nextEvent.startUnit + nextEvent.durationUnits > nextBoundary + 0.001) return;

    const nextEvents = [...events];
    nextEvents.splice(targetIndex, 1, nextEvent);
    const nextRhythm = serializeRhythmEditorEvents(selection.sIdx, selection.bIdx, nextEvents);
    const nextBarUnits = getRhythmBarUnits(selection.sIdx, selection.bIdx, nextRhythm);

    updateBar(selection.sIdx, selection.bIdx, { rhythm: nextRhythm || undefined });
    setRhythmInsertSelection(
      selection.sIdx,
      selection.bIdx,
      nextRhythm,
      Math.min(nextBarUnits, nextEvent.startUnit + nextEvent.durationUnits)
    );
  };

  const toggleRhythmModifier = (modifier: '^' | '~') => {
    if (applySharedRhythmAction({
      type: modifier === '^' ? 'toggle-accent' : 'toggle-tie'
    })) return;
    if (!selection || selection.type !== 'rhythm') return;

    const events = getRhythmEditorEvents(selection.sIdx, selection.bIdx);
    const { tokenIndex: targetIndex } = getEditableRhythmTokenContext(selection);
    if (targetIndex === -1) return;

    const event = events[targetIndex];
    if (event.isRest || event.isSlash) return;

    const nextEvents = [...events];
    nextEvents.splice(targetIndex, 1, {
      ...event,
      accent: modifier === '^' ? !event.accent : event.accent,
      tieAfter: modifier === '~' ? !event.tieAfter : event.tieAfter
    });

    const nextRhythm = serializeRhythmEditorEvents(selection.sIdx, selection.bIdx, nextEvents);
    updateBar(selection.sIdx, selection.bIdx, { rhythm: nextRhythm || undefined });
    setRhythmInsertSelection(selection.sIdx, selection.bIdx, nextRhythm, event.startUnit);
  };

  const toggleRhythmAccent = () => toggleRhythmModifier('^');
  const toggleRhythmTie = () => toggleRhythmModifier('~');

  const clearRhythmSelection = (mode: 'backspace' | 'delete' = 'delete') => {
    if (applySharedRhythmAction({ type: 'delete', mode })) return;
    if (!selection || selection.type !== 'rhythm') return;

    const events = getRhythmEditorEvents(selection.sIdx, selection.bIdx);
    const cursorUnit = getSelectedRhythmInsertIndex(selection);
    if (cursorUnit === -1) return;

    let deleteIndex = findRhythmEventIndexAtCursor(events, cursorUnit);
    if (deleteIndex === -1) {
      deleteIndex = [...events.keys()]
        .reverse()
        .find((index) => events[index].startUnit < cursorUnit - 0.001) ?? -1;
    }
    if (deleteIndex === -1 && mode === 'delete') {
      deleteIndex = events.findIndex((event) => event.startUnit > cursorUnit + 0.001);
    }
    if (deleteIndex === -1) return;

    const deletedEvent = events[deleteIndex];
    const nextEvents = events.filter((_, index) => index !== deleteIndex);
    const nextRhythm = serializeRhythmEditorEvents(selection.sIdx, selection.bIdx, nextEvents);
    const previousEvent = nextEvents
      .filter((event) => event.startUnit < deletedEvent.startUnit - 0.001)
      .at(-1);
    const nextCursorUnit = previousEvent?.startUnit ?? 0;

    updateBar(selection.sIdx, selection.bIdx, { rhythm: nextRhythm || undefined });
    setRhythmInsertSelection(selection.sIdx, selection.bIdx, nextRhythm, nextCursorUnit);
  };

  const clearSelectedJianpuContent = (mode: 'backspace' | 'delete' = 'backspace') => {
    if (!selection || selection.type !== 'riff') return;

    if (!removeJianpuNoteNearCaret(mode)) {
      removeJianpuBeatToken(mode);
    }
  };

  const getRiffValue = (sIdx: number, bIdx: number) => (
    getCanonicalRiffNotationForBar(getEditorBar(sIdx, bIdx)?.riff, sIdx, bIdx)
  );

  const getJianpuBarTiming = (sIdx: number, bIdx: number) => {
    const { beats, beatUnits } = parseTimeSignature(getBarTimeSignature(getEditorBar(sIdx, bIdx)));
    return { beats, beatUnits };
  };

  const getJianpuNoteUnits = (note: Pick<JianpuNoteRange, 'duration' | 'dotted' | 'triplet'> & { units?: number }) => (
    note.units ?? getJianpuDurationUnitsFromUtils(note.duration, note.dotted, note.triplet)
  );

  const getJianpuDurationUnits = (duration: JianpuDuration, dotted = false, triplet = false) => (
    getJianpuDurationUnitsFromUtils(duration, dotted, triplet)
  );

  const canUseDottedJianpuDuration = (duration: JianpuDuration) => duration !== 'sixteenth';

  const normalizeJianpuInputModeForDuration = (mode: JianpuInputMode): JianpuInputMode => {
    const triplet = mode.triplet;
    return {
      ...mode,
      dotted: !triplet && mode.dotted && canUseDottedJianpuDuration(mode.duration),
      triplet
    };
  };

  const fitJianpuInputModeToUnits = (mode: JianpuInputMode, availableUnits: number): JianpuInputMode => {
    const normalizedMode = normalizeJianpuInputModeForDuration(mode);
    if (availableUnits <= 0.001) return normalizedMode;

    if (getJianpuDurationUnits(normalizedMode.duration, normalizedMode.dotted, normalizedMode.triplet) <= availableUnits + 0.001) {
      return normalizedMode;
    }

    if (
      normalizedMode.dotted &&
      getJianpuDurationUnits(normalizedMode.duration, false, normalizedMode.triplet) <= availableUnits + 0.001
    ) {
      return { ...normalizedMode, dotted: false };
    }

    const fallbackDuration = (['quarter', 'eighth', 'sixteenth'] as JianpuDuration[])
      .find((duration) => getJianpuDurationUnits(duration, false, normalizedMode.triplet) <= availableUnits + 0.001);

    return fallbackDuration
      ? { ...normalizedMode, duration: fallbackDuration, dotted: false, triplet: normalizedMode.triplet }
      : normalizedMode;
  };

  const getCanonicalBeatTokens = (value: string, sIdx: number, bIdx: number) => {
    return getCanonicalJianpuBeatTokens(value, getBarTimeSignature(getEditorBar(sIdx, bIdx)));
  };

  const serializeBeatTokens = (tokens: string[]) => serializeJianpuBeatTokens(tokens, true);

  const getBeatTokenRanges = (value: string, sIdx: number, bIdx: number) => {
    const tokens = getCanonicalBeatTokens(value, sIdx, bIdx);
    let cursor = 0;

    return tokens.map((token, beatIndex) => {
      const start = cursor;
      const end = start + token.length;
      cursor = end + 3;
      return { beatIndex, token, start, end };
    });
  };

  const getBeatIndexFromCaret = (value: string, sIdx: number, bIdx: number, caret: number) => {
    const beatRanges = getBeatTokenRanges(value, sIdx, bIdx);
    const containing = beatRanges.find((range) => caret >= range.start && caret <= range.end);
    if (containing) return containing.beatIndex;

    return beatRanges.reduce((closest, range) => (
      Math.abs(caret - range.start) < Math.abs(caret - beatRanges[closest].start) ? range.beatIndex : closest
    ), 0);
  };

  const getBeatNoteRanges = (value: string, sIdx: number, bIdx: number) => {
    const beatRanges = getBeatTokenRanges(value, sIdx, bIdx);
    const { beatUnits } = getJianpuBarTiming(sIdx, bIdx);
    let carryUnits = 0;

    return beatRanges.map((range) => {
      const rawNotes = findJianpuNoteRanges(range.token);
      const rawPlaceholders = findJianpuPlaceholderRanges(range.token);
      const carryInUnits = carryUnits;
      const localNotes = rawNotes.map((note) => ({
        ...note,
        start: note.start + range.start,
        end: note.end + range.start
      }));
      const localNoteUnits = rawNotes.reduce((sum, note) => sum + getJianpuNoteUnits(note), 0);
      const tokenTotalUnits = [
        ...rawNotes.map((note) => getJianpuNoteUnits(note)),
        ...rawPlaceholders.map((placeholder) => getJianpuNoteUnits(placeholder))
      ].reduce((sum, units) => sum + units, 0);
      const usedUnits = carryInUnits + localNoteUnits;
      carryUnits = Math.max(0, carryInUnits + tokenTotalUnits - beatUnits);

      return {
        beatIndex: range.beatIndex,
        token: range.token,
        start: range.start,
        end: range.end,
        notes: localNotes,
        usedUnits,
        carryInUnits,
        carryOutUnits: carryUnits
      };
    });
  };

  const setRiffSelectionRange = (sIdx: number, bIdx: number, value: string, start: number, end: number) => {
    blurActiveEditableField();
    const beatIndex = getBeatIndexFromCaret(value, sIdx, bIdx, start);
    setJianpuCursor({ sIdx, bIdx, beatIndex });
    markActiveBar(sIdx, bIdx);
    setSelection({
      sIdx,
      bIdx,
      start,
      end,
      text: value.slice(start, end),
      type: 'riff'
    });
  };

  const getAdjacentRiffBarWithNotes = (sIdx: number, bIdx: number, direction: -1 | 1) => {
    const bars = song.sections[sIdx]?.bars ?? [];
    if (!bars.length) return null;

    for (
      let index = bIdx + direction;
      index >= 0 && index < bars.length;
      index += direction
    ) {
      const riff = getRiffValue(sIdx, index);
      const notes = getBeatNoteRanges(riff, sIdx, index).flatMap((beat) => beat.notes);
      if (notes.length > 0) {
        return {
          sIdx,
          bIdx: index,
          riff,
          notes
        };
      }
    }

    return null;
  };

  const getRiffNavigationTargetsForBeat = (
    sIdx: number,
    bIdx: number,
    riff: string,
    beat: ReturnType<typeof getBeatNoteRanges>[number]
  ) => {
    const noteTargets = beat.notes.map((note) => ({
      sIdx,
      bIdx,
      riff,
      start: note.start,
      end: note.end
    }));
    const placeholderTargets = findJianpuPlaceholderRanges(beat.token)
      .map((placeholder) => ({
        sIdx,
        bIdx,
        riff,
        start: beat.start + placeholder.start,
        end: beat.start + placeholder.start
      }));

    const { beatUnits } = getJianpuBarTiming(sIdx, bIdx);
    const implicitRemainingUnits = Math.max(0, beatUnits - beat.usedUnits);
    const appendTarget = placeholderTargets.length === 0 && implicitRemainingUnits > 0.001
      ? [{
          sIdx,
          bIdx,
          riff,
          start: beat.end,
          end: beat.end
        }]
      : [];

    return [...noteTargets, ...placeholderTargets, ...appendTarget]
      .sort((a, b) => a.start - b.start || a.end - b.end);
  };

  const getRiffNavigationTargetsInBar = (sIdx: number, bIdx: number) => {
    const riff = getRiffValue(sIdx, bIdx);
    const beatData = getBeatNoteRanges(riff, sIdx, bIdx);

    return beatData.flatMap((beat) => (
      getRiffNavigationTargetsForBeat(sIdx, bIdx, riff, beat)
    ));
  };

  const getAdjacentRiffNavigationTarget = (sIdx: number, bIdx: number, direction: -1 | 1) => {
    const bars = song.sections[sIdx]?.bars ?? [];
    if (!bars.length) return null;

    for (
      let index = bIdx + direction;
      index >= 0 && index < bars.length;
      index += direction
    ) {
      const bar = bars[index];
      if (!getBarPanelState(bar, sIdx, index).riff) continue;

      const targets = getRiffNavigationTargetsInBar(sIdx, index);
      if (targets.length === 0) continue;
      return direction > 0 ? targets[0] : targets[targets.length - 1];
    }

    return null;
  };

  const applyRiffNavigationTarget = (target: { sIdx: number; bIdx: number; riff: string; start: number; end: number }) => {
    if (target.start === target.end) {
      setRiffCaretSelection(target.sIdx, target.bIdx, target.riff, target.start);
      return;
    }

    setRiffSelectionRange(target.sIdx, target.bIdx, target.riff, target.start, target.end);
  };

  const setRiffCaretSelection = (sIdx: number, bIdx: number, value: string, caret: number) => {
    setRiffSelectionRange(sIdx, bIdx, value, caret, caret);
    const beatIndex = getBeatIndexFromCaret(value, sIdx, bIdx, caret);
    const availability = getJianpuInsertAvailability(sIdx, bIdx, value, beatIndex, caret);
    if (availability.remainingUnits <= 0.001) return;

    setJianpuInputMode((current) => {
      const next = fitJianpuInputModeToUnits(current, availability.remainingUnits);
      return next.duration === current.duration &&
        next.dotted === current.dotted &&
        next.octave === current.octave &&
        next.accidental === current.accidental
        ? current
        : next;
    });
  };

  const getSelectedJianpuNote = (targetSelection: SelectionInfo | null = selection, sourceValue?: string): JianpuNoteRange | null => {
    if (!targetSelection || targetSelection.type !== 'riff') return null;

    const riff = sourceValue ?? getRiffValue(targetSelection.sIdx, targetSelection.bIdx);
    return findJianpuNoteRanges(riff).find((note) => (
      note.start === targetSelection.start && note.end === targetSelection.end
    )) || null;
  };

  const getDisplayJianpuNote = (
    note: JianpuNoteRange,
    sIdx: number,
    bIdx: number
  ): JianpuNoteRange => {
    if (!jianpuInputAbsolute || note.pitch === '0' || note.pitch === '-') return note;
    const displayed = convertRelativeJianpuToAbsoluteNotation(
      note.text,
      getSectionPlayKeyForJianpu(sIdx, bIdx)
    );
    return findJianpuNoteRanges(displayed ?? note.text)[0] ?? note;
  };

  const rebuildJianpuNoteFromDisplay = (
    note: JianpuNoteRange,
    sIdx: number,
    bIdx: number,
    overrides: Partial<Pick<JianpuNoteRange, 'accidental' | 'pitch' | 'duration' | 'octave' | 'dotted' | 'triplet' | 'slurStart' | 'slurEnd'>>
  ) => {
    const display = getDisplayJianpuNote(note, sIdx, bIdx);
    const displayPitch = overrides.pitch ?? display.pitch;
    const displayAccidental = normalizeEditableJianpuAccidental(overrides.accidental ?? display.accidental);
    const displayOctave = overrides.octave ?? display.octave;
    const resolved = resolveJianpuInputParts(
      displayPitch,
      displayAccidental,
      displayOctave,
      sIdx,
      bIdx
    );
    return rebuildJianpuNote(note, {
      ...overrides,
      pitch: resolved.pitch,
      accidental: resolved.accidental,
      octave: resolved.octave
    });
  };

  const getSelectedJianpuDisplayInputMode = (
    targetSelection: SelectionInfo | null = selection
  ): JianpuInputMode | null => {
    if (!targetSelection || targetSelection.type !== 'riff') return null;
    const riff = getRiffValue(targetSelection.sIdx, targetSelection.bIdx);
    const selected = getSelectedJianpuNote(targetSelection, riff);
    if (!selected) return null;

    const target = getSharedSongBarTarget(targetSelection.sIdx, targetSelection.bIdx);
    if (target) {
      const beat = getBeatNoteRanges(riff, targetSelection.sIdx, targetSelection.bIdx)
        .find((entry) => entry.notes.some((note) => (
          note.start === selected.start && note.end === selected.end
        )));
      const noteIndex = beat?.notes.findIndex((note) => (
        note.start === selected.start && note.end === selected.end
      )) ?? -1;
      const cursor = beat && noteIndex >= 0
        ? getJianpuCursorForNote(song, target, beat.beatIndex, noteIndex)
        : null;
      const mode = cursor
        ? getJianpuInputModeAtCursor(song, target, cursor, effectiveJianpuPitchContext)
        : null;
      if (mode) return mode;
    }

    const display = getDisplayJianpuNote(selected, targetSelection.sIdx, targetSelection.bIdx);
    return {
      duration: display.duration,
      octave: display.octave,
      dotted: display.dotted,
      triplet: display.triplet,
      accidental: normalizeEditableJianpuAccidental(display.accidental)
    };
  };

  type JianpuNoteRef = {
    sIdx: number;
    bIdx: number;
    riff: string;
    note: JianpuNoteRange;
    beatIndex: number;
    orderIndex: number;
  };

  const getJianpuNotesInBar = (sIdx: number, bIdx: number, riff: string) => (
    getBeatNoteRanges(riff, sIdx, bIdx)
      .flatMap((beat) => beat.notes.map((note) => ({
        ...note,
        beatIndex: beat.beatIndex
      })))
      .sort((a, b) => a.start - b.start || a.end - b.end)
  );

  const getJianpuNoteRefAtSelection = (
    targetSelection: SelectionInfo | null = selection,
    sourceValue?: string
  ): JianpuNoteRef | null => {
    if (!targetSelection || targetSelection.type !== 'riff') return null;

    const riff = sourceValue ?? getRiffValue(targetSelection.sIdx, targetSelection.bIdx);
    const notes = getJianpuNotesInBar(targetSelection.sIdx, targetSelection.bIdx, riff);
    const orderIndex = notes.findIndex((note) => (
      note.start === targetSelection.start && note.end === targetSelection.end
    ));
    if (orderIndex === -1) return null;

    return {
      sIdx: targetSelection.sIdx,
      bIdx: targetSelection.bIdx,
      riff,
      note: notes[orderIndex],
      beatIndex: notes[orderIndex].beatIndex,
      orderIndex
    };
  };

  const applySharedJianpuAction = (action: JianpuAction, selectedOnly = false): boolean => {
    if (!selection || selection.type !== 'riff') return false;
    const target = getSharedSongBarTarget(selection.sIdx, selection.bIdx);
    const noteRef = getJianpuNoteRefAtSelection(selection);
    if (!target || (selectedOnly && !noteRef)) return false;

    const cursor = (() => {
      if (noteRef) {
        const beat = getBeatNoteRanges(noteRef.riff, noteRef.sIdx, noteRef.bIdx)[noteRef.beatIndex];
        const noteIndex = beat?.notes.findIndex((note) => (
          note.start === noteRef.note.start && note.end === noteRef.note.end
        )) ?? -1;
        return noteIndex < 0
          ? null
          : getJianpuCursorForNote(song, target, noteRef.beatIndex, noteIndex);
      }

      const riff = getRiffValue(selection.sIdx, selection.bIdx);
      const beatIndex = (jianpuCursor && jianpuCursor.sIdx === selection.sIdx && jianpuCursor.bIdx === selection.bIdx)
        ? jianpuCursor.beatIndex
        : getBeatIndexFromCaret(riff, selection.sIdx, selection.bIdx, selection.start);
      const insertSlot = getJianpuInsertSlotInfo(
        selection.sIdx,
        selection.bIdx,
        riff,
        beatIndex,
        selection.start
      );
      const { beatUnits } = getJianpuBarTiming(selection.sIdx, selection.bIdx);
      if (action.type === 'insert-pitch') {
        const layout = getJianpuBarLayout(song, target);
        const requestedUnit = insertSlot?.slotIndex ?? 0;
        const nextWritableBeat = (() => {
          if (!layout) return null;
          for (const beat of layout.beats.slice(beatIndex)) {
            const minimumUnit = beat.beatIndex === beatIndex ? requestedUnit : 0;
            for (let unitIndex = minimumUnit; unitIndex < beat.beatUnits; unitIndex += 1) {
              const candidate = { beatIndex: beat.beatIndex, unitIndex, noteIndex: null as null };
              if (getJianpuInputAvailability(song, target, candidate, jianpuInputMode).remainingUnits > 0) {
                return candidate;
              }
            }
          }
          return null;
        })();
        return nextWritableBeat;
      }
      return {
        beatIndex,
        unitIndex: insertSlot?.slotIndex ?? Math.max(0, beatUnits - 1),
        noteIndex: null
      };
    })();
    if (!cursor) return false;

    const result = applyJianpuCommand(
      song,
      target,
      cursor,
      action,
      jianpuInputMode,
      effectiveJianpuPitchContext
    );
    if (result.error) {
      setJianpuDurationBlockedHint(result.error);
      return true;
    }

    if (result.song !== song) notifyChange(result.song);
    setJianpuInputMode(result.inputMode);

    const indexes = getSongBarIndexesByIdentity(result.song, result.target);
    if (!indexes) return true;
    const nextBar = result.song.sections[indexes.sIdx].bars[indexes.bIdx];
    if (!getBarPanelState(nextBar, indexes.sIdx, indexes.bIdx).riff) {
      updateBarPanelState(nextBar, indexes.sIdx, indexes.bIdx, { riff: true });
    }
    const nextRiff = getCanonicalJianpuNotation(
      nextBar.riff,
      getEffectiveTimeSignatureForBar(result.song, nextBar),
      true
    );
    const nextBeat = getBeatNoteRanges(nextRiff, indexes.sIdx, indexes.bIdx)[result.cursor.beatIndex];
    const nextNote = result.cursor.noteIndex === null
      ? null
      : nextBeat?.notes[result.cursor.noteIndex] ?? null;

    if (nextNote) {
      setRiffSelectionRange(indexes.sIdx, indexes.bIdx, nextRiff, nextNote.start, nextNote.end);
    } else {
      const nextCaret = getRiffCaretForBeatSlot(
        indexes.sIdx,
        indexes.bIdx,
        nextRiff,
        result.cursor.beatIndex,
        result.cursor.unitIndex
      );
      setRiffCaretSelection(indexes.sIdx, indexes.bIdx, nextRiff, nextCaret);
    }
    return true;
  };

  const applySharedSelectedJianpuAction = (action: JianpuAction): boolean => (
    applySharedJianpuAction(action, true)
  );

  const getAdjacentJianpuNoteRef = (
    noteRef: JianpuNoteRef,
    direction: -1 | 1
  ): JianpuNoteRef | null => {
    const sectionBars = song.sections[noteRef.sIdx]?.bars ?? [];
    if (!sectionBars.length) return null;

    const currentBarNotes = getJianpuNotesInBar(noteRef.sIdx, noteRef.bIdx, noteRef.riff);
    const nextIndexInBar = noteRef.orderIndex + direction;
    if (nextIndexInBar >= 0 && nextIndexInBar < currentBarNotes.length) {
      return {
        ...noteRef,
        note: currentBarNotes[nextIndexInBar],
        beatIndex: currentBarNotes[nextIndexInBar].beatIndex,
        orderIndex: nextIndexInBar
      };
    }

    for (
      let barIndex = noteRef.bIdx + direction;
      barIndex >= 0 && barIndex < sectionBars.length;
      barIndex += direction
    ) {
      const riff = getRiffValue(noteRef.sIdx, barIndex);
      const notes = getJianpuNotesInBar(noteRef.sIdx, barIndex, riff);
      if (notes.length === 0) continue;

      const targetNote = direction > 0 ? notes[0] : notes[notes.length - 1];
      return {
        sIdx: noteRef.sIdx,
        bIdx: barIndex,
        riff,
        note: targetNote,
        beatIndex: targetNote.beatIndex,
        orderIndex: direction > 0 ? 0 : notes.length - 1
      };
    }

    return null;
  };

  const getSelectedJianpuNoteContext = (
    targetSelection: SelectionInfo | null = selection,
    sourceValue?: string
  ) => {
    const noteRef = getJianpuNoteRefAtSelection(targetSelection, sourceValue);
    if (!noteRef) return null;

    const previousNoteRef = getAdjacentJianpuNoteRef(noteRef, -1);
    const nextNoteRef = getAdjacentJianpuNoteRef(noteRef, 1);
    const isTieStart = Boolean(noteRef.note.slurStart && nextNoteRef?.note.slurEnd);
    const isTieEnd = Boolean(previousNoteRef?.note.slurStart && noteRef.note.slurEnd);

    return {
      riff: noteRef.riff,
      notes: getJianpuNotesInBar(noteRef.sIdx, noteRef.bIdx, noteRef.riff),
      currentIndex: noteRef.orderIndex,
      note: noteRef.note,
      noteRef,
      previousNote: previousNoteRef?.note ?? null,
      previousNoteRef,
      nextNote: nextNoteRef?.note ?? null,
      nextNoteRef,
      isTieStart,
      isTieEnd
    };
  };

  const sanitizeSectionJianpuSlurs = (section: Section, sIdx: number) => {
    const noteRefs = section.bars.flatMap((bar, bIdx) => {
      const riff = getCanonicalJianpuNotation(bar.riff, getBarTimeSignature(bar), true);
      return findJianpuNoteRanges(riff).map((note) => ({
        bIdx,
        riff,
        note
      }));
    });

    if (noteRefs.length === 0) {
      return section;
    }

    const updatesByBar = new Map<number, Array<{ start: number; end: number; replacement: string }>>();

    noteRefs.forEach((noteRef, index) => {
      const previousNoteRef = index > 0 ? noteRefs[index - 1] : null;
      const nextNoteRef = index < noteRefs.length - 1 ? noteRefs[index + 1] : null;
      const isSelfSlur = noteRef.note.slurStart && noteRef.note.slurEnd;
      if (isSelfSlur) {
        return;
      }

      const nextSlurStart = noteRef.note.slurStart && nextNoteRef?.note.slurEnd ? noteRef.note.slurStart : false;
      const nextSlurEnd = noteRef.note.slurEnd && previousNoteRef?.note.slurStart ? noteRef.note.slurEnd : false;

      if (nextSlurStart === noteRef.note.slurStart && nextSlurEnd === noteRef.note.slurEnd) {
        return;
      }

      const existing = updatesByBar.get(noteRef.bIdx) ?? [];
      existing.push({
        start: noteRef.note.start,
        end: noteRef.note.end,
        replacement: rebuildJianpuNote(noteRef.note, {
          slurStart: nextSlurStart,
          slurEnd: nextSlurEnd
        })
      });
      updatesByBar.set(noteRef.bIdx, existing);
    });

    if (updatesByBar.size === 0) {
      return section;
    }

    const nextBars = [...section.bars];
    updatesByBar.forEach((updates, bIdx) => {
      const bar = nextBars[bIdx];
      let nextRiff = getCanonicalJianpuNotation(bar.riff, getBarTimeSignature(bar), true);

      updates
        .sort((a, b) => b.start - a.start || b.end - a.end)
        .forEach((update) => {
          nextRiff = replaceJianpuRange(nextRiff, update.start, update.end, update.replacement);
        });

      nextBars[bIdx] = { ...bar, riff: nextRiff || undefined };
    });

    return {
      ...section,
      bars: nextBars
    };
  };

  const applyRiffValue = (sIdx: number, bIdx: number, nextRiff: string) => {
    if (isPickupTarget(sIdx, bIdx)) {
      const normalizedPickupRiff = getCanonicalRiffNotationForBar(nextRiff, sIdx, bIdx, true);
      updateBar(sIdx, bIdx, { riff: normalizedPickupRiff || undefined });
      return normalizedPickupRiff;
    }

    const section = song.sections[sIdx];
    if (!section?.bars[bIdx]) {
      updateBar(sIdx, bIdx, { riff: nextRiff || undefined });
      return nextRiff;
    }

    const nextBars = [...section.bars];
    nextBars[bIdx] = { ...nextBars[bIdx], riff: nextRiff || undefined };
    const sanitizedSection = sanitizeSectionJianpuSlurs({ ...section, bars: nextBars }, sIdx);
    const nextSections = [...song.sections];
    nextSections[sIdx] = sanitizedSection;
    notifyChange({ ...song, sections: nextSections });
    return sanitizedSection.bars[bIdx]?.riff || '';
  };

  const commitJianpuNoteUpdates = (
    updates: Array<{ sIdx: number; bIdx: number; start: number; end: number; replacement: string }>,
    selectedTarget: { sIdx: number; bIdx: number; start: number; end: number }
  ) => {
    if (updates.length === 0) return;

    const nextSections = [...song.sections];
    const updatesByBar = new Map<string, Array<{ start: number; end: number; replacement: string }>>();
    const affectedSections = new Set<number>();

    updates.forEach((update) => {
      const key = `${update.sIdx}:${update.bIdx}`;
      const existing = updatesByBar.get(key) ?? [];
      existing.push({ start: update.start, end: update.end, replacement: update.replacement });
      updatesByBar.set(key, existing);
      affectedSections.add(update.sIdx);
    });

    updatesByBar.forEach((barUpdates, key) => {
      const [sIdxText, bIdxText] = key.split(':');
      const sIdx = Number(sIdxText);
      const bIdx = Number(bIdxText);
      const section = nextSections[sIdx];
      const bars = [...section.bars];
      const currentRiff = bars[bIdx].riff || '';
      let nextRiff = currentRiff;

      barUpdates
        .sort((a, b) => b.start - a.start || b.end - a.end)
        .forEach((update) => {
          nextRiff = replaceJianpuRange(nextRiff, update.start, update.end, update.replacement);
        });

      bars[bIdx] = { ...bars[bIdx], riff: nextRiff || undefined };
      nextSections[sIdx] = { ...section, bars };
    });

    affectedSections.forEach((sIdx) => {
      const section = nextSections[sIdx];
      if (!section) return;
      nextSections[sIdx] = sanitizeSectionJianpuSlurs(section, sIdx);
    });

    const selectedRiff = nextSections[selectedTarget.sIdx]?.bars[selectedTarget.bIdx]?.riff || '';
    notifyChange({ ...song, sections: nextSections });
    resolveRiffSelection(
      selectedTarget.sIdx,
      selectedTarget.bIdx,
      selectedRiff,
      selectedTarget.start,
      selectedTarget.end
    );
  };

  const getResolvedRiffSelectionTarget = (sIdx: number, bIdx: number, value: string, start: number, end: number) => {
    const notes = getBeatNoteRanges(value, sIdx, bIdx).flatMap((beat) => beat.notes);
    const overlappingNote = notes.find((note) => note.start < end && note.end > start);
    const exactNote = notes.find((note) => note.start === start && note.end === end);
    const nextSelection = exactNote || overlappingNote;

    if (nextSelection) {
      return {
        start: nextSelection.start,
        end: nextSelection.end
      };
    }

    const caret = Math.max(0, Math.min(value.length, start));
    return {
      start: caret,
      end: caret
    };
  };

  const resolveRiffSelection = (sIdx: number, bIdx: number, value: string, start: number, end: number) => {
    const nextSelection = getResolvedRiffSelectionTarget(sIdx, bIdx, value, start, end);

    if (nextSelection.start !== nextSelection.end) {
      setRiffSelectionRange(sIdx, bIdx, value, nextSelection.start, nextSelection.end);
      return;
    }

    setRiffCaretSelection(sIdx, bIdx, value, nextSelection.start);
  };

  const commitRiffValue = (sIdx: number, bIdx: number, nextRiff: string, nextSelection?: { start: number; end: number }) => {
    const sanitizedRiff = applyRiffValue(sIdx, bIdx, nextRiff);
    if (nextSelection) {
      resolveRiffSelection(sIdx, bIdx, sanitizedRiff, nextSelection.start, nextSelection.end);
      return;
    }

    setRiffCaretSelection(
      sIdx,
      bIdx,
      sanitizedRiff,
      Math.min(sanitizedRiff.length, selection?.type === 'riff' ? selection.start : sanitizedRiff.length)
    );
  };

  const getContinuableEmptyNextRiffBarTarget = (sIdx: number, bIdx: number) => {
    const bars = song.sections[sIdx]?.bars ?? [];
    const nextBarIndex = bIdx + 1;
    const nextBar = bars[nextBarIndex];
    if (!nextBar) return null;
    if (!getBarPanelState(nextBar, sIdx, nextBarIndex).riff) return null;

    const nextRiff = getRiffValue(sIdx, nextBarIndex);
    if (nextRiff.trim()) return null;

    return {
      sIdx,
      bIdx: nextBarIndex,
      riff: nextRiff,
      start: 0,
      end: 0
    };
  };

  const getNextRiffTargetInBar = (
    sIdx: number,
    bIdx: number,
    riff: string,
    currentStart: number,
    currentEnd: number
  ) => {
    const beatData = getBeatNoteRanges(riff, sIdx, bIdx);
    const { beatUnits } = getJianpuBarTiming(sIdx, bIdx);
    const getContinuationTargetsForBeat = (beat: ReturnType<typeof getBeatNoteRanges>[number]) => (
      [
        ...beat.notes.map((note) => ({ start: note.start, end: note.end })),
        ...findJianpuPlaceholderRanges(beat.token).map((placeholder) => ({
          start: beat.start + placeholder.start,
          end: beat.start + placeholder.start
        }))
      ].sort((a, b) => a.start - b.start || a.end - b.end)
    );
    const currentBeat = beatData.find((beat) => (
      beat.notes.some((note) => note.start === currentStart && note.end === currentEnd)
    ));
    if (!currentBeat) {
      return { start: currentStart, end: currentEnd };
    }

    const beatTargets = getContinuationTargetsForBeat(currentBeat);
    const currentBeatTargetIndex = beatTargets.findIndex((target) => target.start === currentStart && target.end === currentEnd);
    const nextTargetInBeat = currentBeatTargetIndex >= 0 ? beatTargets[currentBeatTargetIndex + 1] : null;
    if (nextTargetInBeat) {
      return {
        start: nextTargetInBeat.start,
        end: nextTargetInBeat.end
      };
    }

    if (currentBeat.usedUnits < beatUnits - 0.001) {
      return {
        start: currentBeat.end,
        end: currentBeat.end
      };
    }

    const currentBeatIndex = beatData.findIndex((beat) => beat.beatIndex === currentBeat.beatIndex);
    if (currentBeatIndex === -1) {
      return { start: currentStart, end: currentEnd };
    }

    for (let nextBeatIndex = currentBeatIndex + 1; nextBeatIndex < beatData.length; nextBeatIndex += 1) {
      const nextBeat = beatData[nextBeatIndex];
      const nextBeatTargets = getContinuationTargetsForBeat(nextBeat);

      if (nextBeatTargets.length > 0) {
        return nextBeatTargets[0];
      }

      if (nextBeat.usedUnits < beatUnits - 0.001) {
        return {
          start: nextBeat.start,
          end: nextBeat.start
        };
      }
    }

    return { start: currentStart, end: currentEnd };
  };

  const getJianpuInsertSlotInfo = (sIdx: number, bIdx: number, riff: string, beatIndex: number, caret: number) => {
    const beatData = getBeatNoteRanges(riff, sIdx, bIdx);
    const beat = beatData[beatIndex];
    if (!beat) return null;
    const { beatUnits } = getJianpuBarTiming(sIdx, bIdx);
    const localCaret = Math.max(0, caret - beat.start);
    const slotItems = [
      ...beat.notes.map((note) => ({
        start: note.start - beat.start,
        end: note.end - beat.start,
        units: getJianpuNoteUnits(note)
      })),
      ...findJianpuPlaceholderRanges(beat.token).map((placeholder) => ({
        start: placeholder.start,
        end: placeholder.end,
        units: getJianpuNoteUnits(placeholder)
      }))
    ].sort((a, b) => a.start - b.start || a.end - b.end);
    const unitsBeforeCaret = beat.carryInUnits + slotItems.reduce((sum, item) => (
      item.end <= localCaret ? sum + item.units : sum
    ), 0);
    const slotIndex = Math.max(0, Math.min(beatUnits, unitsBeforeCaret));
    const availableUnits = Math.max(0, beatUnits - slotIndex);
    const fittedMode = fitJianpuInputModeToUnits(jianpuInputMode, availableUnits);
	    const desiredSpanSlots = getJianpuDurationUnits(fittedMode.duration, fittedMode.dotted, fittedMode.triplet);
    const visibleSpanSlots = Math.max(0, Math.min(desiredSpanSlots, beatUnits - slotIndex));

    if (slotIndex >= beatUnits - 0.001) {
      return null;
    }

    return {
      tokenIndex: beatIndex,
      slotIndex,
      slotCount: beatUnits,
      spanSlots: visibleSpanSlots
    };
  };

  const getJianpuInsertAvailability = (sIdx: number, bIdx: number, riff: string, beatIndex: number, caret?: number) => {
    const beatData = getBeatNoteRanges(riff, sIdx, bIdx);
    const beat = beatData[beatIndex];
    const { beatUnits } = getJianpuBarTiming(sIdx, bIdx);
    const localCaret = beat && typeof caret === 'number'
      ? Math.max(0, caret - beat.start)
      : null;
    const placeholderAtCaret = beat && localCaret !== null
      ? findPlaceholderAtCaret(beat.token, localCaret)
      : null;

    if (placeholderAtCaret) {
      const placeholderCapacity = getPlaceholderContinuationCapacity(
        sIdx,
        bIdx,
        riff,
        beatIndex,
        placeholderAtCaret.start
      );
      const remainingUnits = placeholderCapacity.currentBeatUnits;
      return {
        remainingUnits,
	        canQuarter: remainingUnits + 0.001 >= getJianpuDurationUnits('quarter', jianpuInputMode.dotted, jianpuInputMode.triplet),
	        canEighth: remainingUnits + 0.001 >= getJianpuDurationUnits('eighth', jianpuInputMode.dotted, jianpuInputMode.triplet),
	        canSixteenth: remainingUnits + 0.001 >= getJianpuDurationUnits('sixteenth', false, jianpuInputMode.triplet),
	        canDot: !jianpuInputMode.triplet &&
	          canUseDottedJianpuDuration(jianpuInputMode.duration) &&
	          remainingUnits + 0.001 >= getJianpuDurationUnits(jianpuInputMode.duration, true),
	        canTriplet:
	          remainingUnits + 0.001 >= getJianpuDurationUnits(jianpuInputMode.duration, false, true)
	      };
    }

    const remainingUnits = Math.max(0, beatUnits - (beat?.usedUnits ?? 0));

    return {
      remainingUnits,
	      canQuarter: remainingUnits + 0.001 >= getJianpuDurationUnits('quarter', jianpuInputMode.dotted, jianpuInputMode.triplet),
	      canEighth: remainingUnits + 0.001 >= getJianpuDurationUnits('eighth', jianpuInputMode.dotted, jianpuInputMode.triplet),
	      canSixteenth: remainingUnits + 0.001 >= getJianpuDurationUnits('sixteenth', false, jianpuInputMode.triplet),
	      canDot: !jianpuInputMode.triplet &&
	        canUseDottedJianpuDuration(jianpuInputMode.duration) &&
	        remainingUnits + 0.001 >= getJianpuDurationUnits(jianpuInputMode.duration, true),
	      canTriplet:
	        remainingUnits + 0.001 >= getJianpuDurationUnits(jianpuInputMode.duration, false, true)
	    };
  };

  const normalizeRiffBeatTokenAfterRemoval = (token: string) => (
    findJianpuNoteRanges(token).length === 0 ? '' : token
  );

  const findPlaceholderAtCaret = (token: string, localCaret: number) => (
    findJianpuPlaceholderRanges(token).find((placeholder) => placeholder.start === localCaret)
    || findJianpuPlaceholderRanges(token).find((placeholder) => localCaret >= placeholder.start && localCaret <= placeholder.end)
    || null
  );

  const getContiguousPlaceholderInfoAtCaret = (token: string, localCaret: number) => {
    const placeholders = findJianpuPlaceholderRanges(token)
      .filter((placeholder) => placeholder.start >= localCaret)
      .sort((a, b) => a.start - b.start);

    let expectedStart = localCaret;
    let availableUnits = 0;
    let replacementEnd = localCaret;

    placeholders.forEach((placeholder) => {
      if (placeholder.start !== expectedStart) return;
      availableUnits += getJianpuNoteUnits(placeholder);
      expectedStart = placeholder.end;
      replacementEnd = placeholder.end;
    });

    return {
      units: availableUnits,
      replacementEnd
    };
  };

  const getLeadingContinuationInfoForBeat = (
    beat: ReturnType<typeof getBeatNoteRanges>[number],
    beatUnits: number
  ) => {
    const tokenLayout = getBeatTokenUnitsLayout(beat.token);
    if (tokenLayout.length === 0) {
      return {
        units: Math.max(0, beatUnits - beat.carryInUnits),
        continues: true
      };
    }

    let availableUnits = 0;
    let expectedUnitStart = 0;
    let consumedEntries = 0;

    for (const entry of tokenLayout) {
      if (entry.unitStart !== expectedUnitStart || entry.kind !== 'placeholder') break;
      availableUnits = entry.unitEnd;
      expectedUnitStart = entry.unitEnd;
      consumedEntries += 1;
    }

    return {
      units: availableUnits,
      continues: availableUnits > 0 && consumedEntries === tokenLayout.length
    };
  };

  const getPlaceholderContinuationCapacity = (
    sIdx: number,
    bIdx: number,
    riff: string,
    beatIndex: number,
    localCaret: number
  ) => {
    const beatData = getBeatNoteRanges(riff, sIdx, bIdx);
    const { beatUnits } = getJianpuBarTiming(sIdx, bIdx);
    const startingBeat = beatData[beatIndex];
    if (!startingBeat) {
      return {
        totalUnits: 0,
        currentBeatUnits: 0,
        replacementEnd: localCaret
      };
    }

    const currentPlaceholderInfo = getContiguousPlaceholderInfoAtCaret(startingBeat.token, localCaret);
    let totalUnits = currentPlaceholderInfo.units;
    const currentBeatUnits = currentPlaceholderInfo.units;
    const canContinuePastCurrentBeat = currentPlaceholderInfo.replacementEnd === startingBeat.token.length;

    if (!canContinuePastCurrentBeat) {
      return {
        totalUnits,
        currentBeatUnits,
        replacementEnd: currentPlaceholderInfo.replacementEnd
      };
    }

    for (let nextBeatIndex = beatIndex + 1; nextBeatIndex < beatData.length; nextBeatIndex += 1) {
      const nextBeatInfo = getLeadingContinuationInfoForBeat(beatData[nextBeatIndex], beatUnits);
      if (nextBeatInfo.units <= 0.001) break;
      totalUnits += nextBeatInfo.units;
      if (!nextBeatInfo.continues) break;
    }

    return {
      totalUnits,
      currentBeatUnits,
      replacementEnd: currentPlaceholderInfo.replacementEnd
    };
  };

  const getBeatTokenUnitsLayout = (token: string) => {
    const noteRanges = findJianpuNoteRanges(token).map((note) => ({
      kind: 'note' as const,
      start: note.start,
      end: note.end,
      units: getJianpuNoteUnits(note)
    }));
    const placeholderRanges = findJianpuPlaceholderRanges(token).map((placeholder) => ({
      kind: 'placeholder' as const,
      start: placeholder.start,
      end: placeholder.end,
      units: getJianpuNoteUnits(placeholder)
    }));

    let unitCursor = 0;
    return [...noteRanges, ...placeholderRanges]
      .sort((a, b) => a.start - b.start || a.end - b.end)
      .map((entry) => {
        const unitStart = unitCursor;
        unitCursor += entry.units;
        return {
          ...entry,
          unitStart,
          unitEnd: unitCursor
        };
      });
  };

  const getRiffCaretForBeatSlot = (
    sIdx: number,
    bIdx: number,
    riff: string,
    beatIndex: number,
    slotIndex: number
  ) => {
    const beatData = getBeatNoteRanges(riff, sIdx, bIdx);
    const beat = beatData[beatIndex];
    if (!beat) {
      return getBeatTokenRanges(riff, sIdx, bIdx)[beatIndex]?.start ?? riff.length;
    }

    const { beatUnits } = getJianpuBarTiming(sIdx, bIdx);
    const targetUnit = Math.max(0, Math.min(beatUnits - 1, slotIndex));
    const tokenLayout = getBeatTokenUnitsLayout(beat.token).map((entry) => ({
      ...entry,
      absoluteUnitStart: beat.carryInUnits + entry.unitStart,
      absoluteUnitEnd: beat.carryInUnits + entry.unitEnd
    }));
    const targetEntry = tokenLayout.find((entry) => (
      targetUnit >= entry.absoluteUnitStart && targetUnit < entry.absoluteUnitEnd
    )) || tokenLayout.find((entry) => entry.absoluteUnitStart >= targetUnit) || null;

    if (!targetEntry) {
      return beat.end;
    }

    return beat.start + targetEntry.start;
  };

  const commitRiffValueWithContinuation = (
    sIdx: number,
    bIdx: number,
    nextRiff: string,
    currentSelection: { start: number; end: number }
  ) => {
    const sanitizedRiff = applyRiffValue(sIdx, bIdx, nextRiff);
    const resolvedCurrentSelection = getResolvedRiffSelectionTarget(
      sIdx,
      bIdx,
      sanitizedRiff,
      currentSelection.start,
      currentSelection.end
    );
    const nextTargetInBar = getNextRiffTargetInBar(
      sIdx,
      bIdx,
      sanitizedRiff,
      resolvedCurrentSelection.start,
      resolvedCurrentSelection.end
    );

    const advancedWithinBar = (
      nextTargetInBar.start !== resolvedCurrentSelection.start ||
      nextTargetInBar.end !== resolvedCurrentSelection.end
    );

    if (advancedWithinBar) {
      if (nextTargetInBar.start === nextTargetInBar.end) {
        setRiffCaretSelection(sIdx, bIdx, sanitizedRiff, nextTargetInBar.start);
        return;
      }

      setRiffSelectionRange(sIdx, bIdx, sanitizedRiff, nextTargetInBar.start, nextTargetInBar.end);
      return;
    }

    const nextBarTarget = getContinuableEmptyNextRiffBarTarget(sIdx, bIdx);
    if (nextBarTarget) {
      setRiffCaretSelection(nextBarTarget.sIdx, nextBarTarget.bIdx, nextBarTarget.riff, nextBarTarget.start);
      return;
    }

    if (resolvedCurrentSelection.start === resolvedCurrentSelection.end) {
      setRiffCaretSelection(sIdx, bIdx, sanitizedRiff, resolvedCurrentSelection.start);
      return;
    }

    setRiffSelectionRange(sIdx, bIdx, sanitizedRiff, resolvedCurrentSelection.start, resolvedCurrentSelection.end);
  };

  const updateSelectedJianpuNote = (transform: (note: JianpuNoteRange) => string) => {
    if (!selection || selection.type !== 'riff') return false;

    const riff = getRiffValue(selection.sIdx, selection.bIdx);
    const note = getSelectedJianpuNote(selection, riff);
    if (!note) return false;

    const beat = getBeatNoteRanges(riff, selection.sIdx, selection.bIdx)
      .find((entry) => entry.notes.some((entryNote) => entryNote.start === note.start && entryNote.end === note.end));
    if (!beat) return false;

    const replacement = transform(note);
    const replacementNote = findJianpuNoteRanges(replacement)[0];
    if (!replacementNote) return false;

    const localStart = note.start - beat.start;
    const localEnd = note.end - beat.start;
    const tokenLayout = getBeatTokenUnitsLayout(beat.token);
    const currentEntryIndex = tokenLayout.findIndex((entry) => entry.kind === 'note' && entry.start === localStart && entry.end === localEnd);
    const currentEntry = currentEntryIndex >= 0 ? tokenLayout[currentEntryIndex] : null;
    if (!currentEntry) return false;
    const oldUnits = getJianpuNoteUnits(note);
    const newUnits = getJianpuNoteUnits(replacementNote);
    let replacementEnd = localEnd;
    let suffix = '';

    if (newUnits > oldUnits) {
      const extraUnitsNeeded = newUnits - oldUnits;
      const expansionCapacity = getPlaceholderContinuationCapacity(
        selection.sIdx,
        selection.bIdx,
        riff,
        beat.beatIndex,
        localEnd
      );
      if (extraUnitsNeeded > expansionCapacity.totalUnits + 0.001) return false;

      const localUnitsToConsume = Math.min(extraUnitsNeeded, expansionCapacity.currentBeatUnits);
      let unitsToConsume = localUnitsToConsume;
      const followingPlaceholders = tokenLayout.filter((entry) => (
        entry.kind === 'placeholder' &&
        entry.unitStart >= currentEntry.unitEnd
      ));

      for (const placeholder of followingPlaceholders) {
        if (placeholder.unitStart !== currentEntry.unitEnd + (localUnitsToConsume - unitsToConsume)) break;
        replacementEnd = placeholder.end;
        unitsToConsume -= placeholder.units;
        if (unitsToConsume <= 0.001) break;
      }

      if (unitsToConsume > 0.001) return false;
    } else if (newUnits < oldUnits) {
      const { beatUnits } = getJianpuBarTiming(selection.sIdx, selection.bIdx);
      const releasedUnitsInCurrentBeat = Math.min(
        oldUnits - newUnits,
        Math.max(0, beatUnits - currentEntry.unitStart - newUnits)
      );
	      suffix = buildJianpuPlaceholderFromUnits(releasedUnitsInCurrentBeat);
    }

    const nextToken = replaceJianpuRange(beat.token, localStart, replacementEnd, `${replacement}${suffix}`);
    const nextRiff = replaceJianpuRange(riff, beat.start, beat.end, nextToken);
    commitRiffValue(selection.sIdx, selection.bIdx, nextRiff, {
      start: note.start,
      end: note.start + replacement.length
    });
    return true;
  };

  const canApplyJianpuDurationChoice = (duration: JianpuDuration) => {
    if (!selection || selection.type !== 'riff') return true;

    const riff = getRiffValue(selection.sIdx, selection.bIdx);
	  const selectedNote = getSelectedJianpuNote(selection, riff);
	  const currentDuration = selectedNote?.duration ?? jianpuInputMode.duration;
	  const nextDuration = currentDuration === duration ? 'quarter' : duration;
	  const nextTriplet = (selectedNote?.triplet ?? jianpuInputMode.triplet);
	  const desiredDotted = selectedNote?.dotted ?? jianpuInputMode.dotted;
	  const nextDotted = !nextTriplet && desiredDotted && canUseDottedJianpuDuration(nextDuration);

    if (!selectedNote) {
      const activeBeatIndex = (jianpuCursor && jianpuCursor.sIdx === selection.sIdx && jianpuCursor.bIdx === selection.bIdx)
        ? jianpuCursor.beatIndex
        : getBeatIndexFromCaret(riff, selection.sIdx, selection.bIdx, selection.start);
      const availability = getJianpuInsertAvailability(selection.sIdx, selection.bIdx, riff, activeBeatIndex, selection.start);
	      const desiredUnits = getJianpuDurationUnits(nextDuration, nextDotted, nextTriplet);
	      const undottedUnits = getJianpuDurationUnits(nextDuration, false, nextTriplet);
      return availability.remainingUnits + 0.001 >= desiredUnits ||
        availability.remainingUnits + 0.001 >= undottedUnits;
    }

    const beat = getBeatNoteRanges(riff, selection.sIdx, selection.bIdx)
      .find((entry) => entry.notes.some((entryNote) => entryNote.start === selectedNote.start && entryNote.end === selectedNote.end));
    if (!beat) return false;

	  const replacement = rebuildJianpuNote(selectedNote, {
	    duration: nextDuration,
	    dotted: nextDotted,
	    triplet: nextTriplet
	  });
    const replacementNote = findJianpuNoteRanges(replacement)[0];
    if (!replacementNote) return false;

    const localStart = selectedNote.start - beat.start;
    const localEnd = selectedNote.end - beat.start;
    const tokenLayout = getBeatTokenUnitsLayout(beat.token);
    const currentEntryIndex = tokenLayout.findIndex((entry) => (
      entry.kind === 'note' && entry.start === localStart && entry.end === localEnd
    ));
    const currentEntry = currentEntryIndex >= 0 ? tokenLayout[currentEntryIndex] : null;
    if (!currentEntry) return false;

    const oldUnits = getJianpuNoteUnits(selectedNote);
    const newUnits = getJianpuNoteUnits(replacementNote);

    if (newUnits > oldUnits) {
      const extraUnitsNeeded = newUnits - oldUnits;
      const expansionCapacity = getPlaceholderContinuationCapacity(
        selection.sIdx,
        selection.bIdx,
        riff,
        beat.beatIndex,
        localEnd
      );
      if (extraUnitsNeeded > expansionCapacity.totalUnits + 0.001) {
        return false;
      }
    }

    return true;
  };

  const moveRiffSelection = (direction: -1 | 1) => {
    if (!selection || selection.type !== 'riff') return;

    const targets = getRiffNavigationTargetsInBar(selection.sIdx, selection.bIdx);
    if (targets.length === 0) {
      const adjacentTarget = getAdjacentRiffNavigationTarget(selection.sIdx, selection.bIdx, direction);
      if (!adjacentTarget) return;
      applyRiffNavigationTarget(adjacentTarget);
      return;
    }

    const currentIndex = targets.findIndex((target) => (
      target.start === selection.start && target.end === selection.end
    ));

    if (currentIndex === -1) {
      const nextTarget = direction > 0
        ? targets.find((target) => target.start >= selection.end)
        : [...targets].reverse().find((target) => target.end <= selection.start);
      if (nextTarget) {
        applyRiffNavigationTarget(nextTarget);
        return;
      }

      const adjacentTarget = getAdjacentRiffNavigationTarget(selection.sIdx, selection.bIdx, direction);
      if (!adjacentTarget) return;
      applyRiffNavigationTarget(adjacentTarget);
      return;
    }

    const nextIndex = currentIndex + direction;
    if (nextIndex >= 0 && nextIndex < targets.length) {
      applyRiffNavigationTarget(targets[nextIndex]);
      return;
    }

    const adjacentTarget = getAdjacentRiffNavigationTarget(selection.sIdx, selection.bIdx, direction);
    if (!adjacentTarget) return;
    applyRiffNavigationTarget(adjacentTarget);
  };

  const insertOrReplaceJianpuPitch = (pitch: string) => {
    if (!selection || selection.type !== 'riff') return;
    if (applySharedJianpuAction({ type: 'insert-pitch', pitch: pitch as JianpuPitch })) return;

    const riff = getRiffValue(selection.sIdx, selection.bIdx);
    const selectedNote = getSelectedJianpuNote(selection, riff);
    const selectedDisplayMode = getSelectedJianpuDisplayInputMode(selection);
    const selectedAccidental = normalizeEditableJianpuAccidental(selectedDisplayMode?.accidental);

    if (selectedNote) {
      const rel = resolveJianpuInputParts(
        pitch,
        selectedDisplayMode ? selectedAccidental : jianpuInputMode.accidental,
        selectedDisplayMode?.octave ?? jianpuInputMode.octave,
        selection.sIdx,
        selection.bIdx
      );
      const replacement = rebuildJianpuNote(selectedNote, {
        accidental: rel.accidental,
        pitch: rel.pitch,
        duration: selectedNote.duration,
        dotted: selectedNote.dotted,
        octave: rel.octave
      });
      updateSelectedJianpuNote(() => replacement);
      return;
    }

    const beatTokens = getCanonicalBeatTokens(riff, selection.sIdx, selection.bIdx);
    const beatData = getBeatNoteRanges(riff, selection.sIdx, selection.bIdx);
    const { beatUnits } = getJianpuBarTiming(selection.sIdx, selection.bIdx);

    const startingBeatIndex = (jianpuCursor && jianpuCursor.sIdx === selection.sIdx && jianpuCursor.bIdx === selection.bIdx)
      ? jianpuCursor.beatIndex
      : getBeatIndexFromCaret(riff, selection.sIdx, selection.bIdx, selection.start);
    const startingBeat = beatData[startingBeatIndex];
    const localCaret = startingBeat ? Math.max(0, selection.start - startingBeat.start) : 0;
    const placeholderAtCaret = startingBeat ? findPlaceholderAtCaret(startingBeat.token, localCaret) : null;

    if (startingBeat && placeholderAtCaret) {
      const placeholderCapacity = getPlaceholderContinuationCapacity(
        selection.sIdx,
        selection.bIdx,
        riff,
        startingBeatIndex,
        placeholderAtCaret.start
      );
      const insertionMode = fitJianpuInputModeToUnits(jianpuInputMode, placeholderCapacity.currentBeatUnits);
      const rel = resolveJianpuInputParts(pitch, insertionMode.accidental, insertionMode.octave, selection.sIdx, selection.bIdx);
      const replacement = buildJianpuNoteFromMode(rel.pitch, { ...insertionMode, accidental: rel.accidental, octave: rel.octave });
      const replacementNote = findJianpuNoteRanges(replacement)[0];
      if (!replacementNote) return;
      const replacementUnits = getJianpuNoteUnits(replacementNote);
      if (replacementUnits > placeholderCapacity.currentBeatUnits + 0.001) {
        return;
      }
      setJianpuInputMode(insertionMode);

	      const suffix = buildJianpuPlaceholderFromUnits(Math.max(0, placeholderCapacity.currentBeatUnits - replacementUnits));
	      beatTokens[startingBeatIndex] = replaceJianpuRange(
	        startingBeat.token,
	        placeholderAtCaret.start,
	        placeholderCapacity.replacementEnd,
	        `${replacement}${suffix}`
	      );
      const nextRiff = serializeBeatTokens(beatTokens);
      const nextBeatRanges = getBeatTokenRanges(nextRiff, selection.sIdx, selection.bIdx);
      const insertedSelection = {
        start: (nextBeatRanges[startingBeatIndex]?.start ?? 0) + placeholderAtCaret.start,
        end: (nextBeatRanges[startingBeatIndex]?.start ?? 0) + placeholderAtCaret.start + replacement.length
      };
      commitRiffValueWithContinuation(
        selection.sIdx,
        selection.bIdx,
        nextRiff,
        insertedSelection
      );
      return;
    }

    let targetBeatIndex = -1;
    const currentBeat = beatData[startingBeatIndex];
    const currentBeatRemainingUnits = Math.max(0, beatUnits - (currentBeat?.usedUnits ?? 0));
    const isPartiallyFilledCurrentBeat = (currentBeat?.usedUnits ?? 0) > 0 && (currentBeat?.usedUnits ?? 0) < beatUnits - 0.001;
    const initialAvailableUnits = isPartiallyFilledCurrentBeat
      ? currentBeatRemainingUnits
      : beatUnits;
    const insertionMode = fitJianpuInputModeToUnits(jianpuInputMode, initialAvailableUnits);
    const rel = resolveJianpuInputParts(pitch, insertionMode.accidental, insertionMode.octave, selection.sIdx, selection.bIdx);
    const replacement = buildJianpuNoteFromMode(rel.pitch, { ...insertionMode, accidental: rel.accidental, octave: rel.octave });
    const replacementNote = findJianpuNoteRanges(replacement)[0];
    if (!replacementNote) return;
    const replacementUnits = getJianpuNoteUnits(replacementNote);

    if (isPartiallyFilledCurrentBeat) {
      if ((currentBeat.usedUnits + replacementUnits) > beatUnits + 0.001) {
        return;
      }
      targetBeatIndex = startingBeatIndex;
    } else {
      for (let index = startingBeatIndex; index < beatTokens.length; index += 1) {
        const beat = beatData[index];
        const usedUnits = beat?.usedUnits ?? 0;
        if (usedUnits + replacementUnits <= beatUnits + 0.001) {
          targetBeatIndex = index;
          break;
        }
      }
    }

    if (targetBeatIndex === -1) return;
    setJianpuInputMode(insertionMode);

    const targetBeatRange = beatData[targetBeatIndex];
    const insertionLocalStart = targetBeatIndex === startingBeatIndex && targetBeatRange
      ? Math.max(0, Math.min(beatTokens[targetBeatIndex].length, selection.start - targetBeatRange.start))
      : beatTokens[targetBeatIndex].length;
    const nextBeatToken = replaceJianpuRange(
      beatTokens[targetBeatIndex],
      insertionLocalStart,
      insertionLocalStart,
      replacement
    );
    const targetBeatCarryInUnits = beatData[targetBeatIndex]?.carryInUnits ?? 0;
    const filledUnits = findJianpuNoteRanges(nextBeatToken)
      .reduce((sum, note) => sum + getJianpuNoteUnits(note), 0);
    const remainingUnits = Math.max(0, beatUnits - targetBeatCarryInUnits - filledUnits);
	    beatTokens[targetBeatIndex] = nextBeatToken + buildJianpuPlaceholderFromUnits(remainingUnits);
    const nextRiff = serializeBeatTokens(beatTokens);
    const nextBeatRanges = getBeatTokenRanges(nextRiff, selection.sIdx, selection.bIdx);
    const insertedSelection = {
      start: (nextBeatRanges[targetBeatIndex]?.start ?? 0) + insertionLocalStart,
      end: (nextBeatRanges[targetBeatIndex]?.start ?? 0) + insertionLocalStart + replacement.length
    };
    commitRiffValueWithContinuation(
      selection.sIdx,
      selection.bIdx,
      nextRiff,
      insertedSelection
    );
  };

  const setSelectedJianpuDuration = (duration: JianpuDuration) => {
	  const currentDuration = selectedJianpuNote?.duration ?? jianpuInputMode.duration;
	  const nextDuration = currentDuration === duration ? 'quarter' : duration;
	  const nextTriplet = (selectedJianpuNote?.triplet ?? jianpuInputMode.triplet);
	  const desiredDotted = selectedJianpuNote?.dotted ?? jianpuInputMode.dotted;
	  const nextDotted = !nextTriplet && desiredDotted && canUseDottedJianpuDuration(nextDuration);

    if (applySharedJianpuAction({ type: 'set-duration', duration: nextDuration })) return;

    if (!canApplyJianpuDurationChoice(duration)) {
      if (selectedJianpuNote && nextDuration === 'quarter') {
        setJianpuDurationBlockedHint(copy.editor.cannotChangeToQuarter);
      }
      return;
    }

    if (!selectedJianpuNote && selection?.type === 'riff') {
      const riff = getRiffValue(selection.sIdx, selection.bIdx);
      const activeBeatIndex = (jianpuCursor && jianpuCursor.sIdx === selection.sIdx && jianpuCursor.bIdx === selection.bIdx)
        ? jianpuCursor.beatIndex
        : getBeatIndexFromCaret(riff, selection.sIdx, selection.bIdx, selection.start);
      const availability = getJianpuInsertAvailability(selection.sIdx, selection.bIdx, riff, activeBeatIndex, selection.start);
	      if (getJianpuDurationUnits(nextDuration, nextDotted, nextTriplet) > availability.remainingUnits + 0.001) {
	        const undottedUnits = getJianpuDurationUnits(nextDuration, false, nextTriplet);
	        if (undottedUnits > availability.remainingUnits + 0.001) {
	          return;
	        }
	        setJianpuInputMode((current) => ({ ...current, duration: nextDuration, dotted: false, triplet: nextTriplet }));
	        return;
	      }
    }

    if (selectedJianpuNote) {
	      const didUpdate = updateSelectedJianpuNote((note) => rebuildJianpuNote(note, {
	        duration: note.duration === duration ? 'quarter' : duration,
	        dotted: nextDotted,
	        triplet: nextTriplet
	      }));

      if (!didUpdate) {
        if (nextDuration === 'quarter') {
          setJianpuDurationBlockedHint(copy.editor.cannotChangeToQuarter);
        }
        return;
      }

	      setJianpuInputMode((current) => ({ ...current, duration: nextDuration, dotted: nextDotted, triplet: nextTriplet }));
	      return;
	    }

	    setJianpuInputMode((current) => ({ ...current, duration: nextDuration, dotted: nextDotted, triplet: nextTriplet }));
	    updateSelectedJianpuNote((note) => rebuildJianpuNote(note, {
	      duration: note.duration === duration ? 'quarter' : duration,
	      dotted: nextDotted,
	      triplet: nextTriplet
	    }));
  };

  // L/H buttons cycle one direction: 0 → ±1 → ±2 → 0 (opposite sign jumps to ±1).
  const cycleJianpuOctave = (current: JianpuOctave, dir: -1 | 1): JianpuOctave => {
    if (current * dir < 0) return dir;
    if (Math.abs(current) >= MAX_RELATIVE_OCTAVE_SHIFT) return 0;
    return clampRelativeOctave(current + dir);
  };

  const setSelectedJianpuOctave = (dir: -1 | 1) => {
    const currentOctave = selectedJianpuDisplayMode?.octave ?? jianpuInputMode.octave;
    const nextOctave = cycleJianpuOctave(currentOctave, dir);
    if (applySharedJianpuAction({ type: 'set-octave', octave: nextOctave })) return;

    setJianpuInputMode((current) => ({ ...current, octave: cycleJianpuOctave(current.octave, dir) }));
    if (selection?.type === 'riff') {
      updateSelectedJianpuNote((note) => rebuildJianpuNoteFromDisplay(
        note,
        selection.sIdx,
        selection.bIdx,
        { octave: nextOctave }
      ));
    }
  };

  const stepSelectedJianpuOctave = (direction: -1 | 1) => {
    const currentOctave = selectedJianpuDisplayMode?.octave ?? jianpuInputMode.octave;
    const nextOctave = clampRelativeOctave(currentOctave + direction);

    if (nextOctave === currentOctave) return;

    if (applySharedJianpuAction({ type: 'set-octave', octave: nextOctave })) return;

    setJianpuInputMode((current) => ({ ...current, octave: nextOctave }));

    if (!selectedJianpuNote) return;
    if (selection?.type === 'riff') {
      updateSelectedJianpuNote((note) => rebuildJianpuNoteFromDisplay(
        note,
        selection.sIdx,
        selection.bIdx,
        { octave: nextOctave }
      ));
    }
  };

  const setSelectedJianpuAccidental = (accidental: JianpuAccidental) => {
    const currentAccidental = normalizeEditableJianpuAccidental(selectedJianpuDisplayMode?.accidental ?? jianpuInputMode.accidental);
    const nextAccidental: JianpuAccidental = currentAccidental === accidental ? '' : accidental;

    if (applySharedJianpuAction({ type: 'set-accidental', accidental: nextAccidental })) return;

    setJianpuInputMode((current) => ({ ...current, accidental: nextAccidental }));

    if (!selectedJianpuNote) return;
    if (selectedJianpuNote.pitch === '0' || selectedJianpuNote.pitch === '-') return;
    if (selection?.type === 'riff') {
      updateSelectedJianpuNote((note) => rebuildJianpuNoteFromDisplay(
        note,
        selection.sIdx,
        selection.bIdx,
        { accidental: nextAccidental }
      ));
    }
  };

	  const toggleSelectedJianpuDot = () => {
	    const currentDuration = selectedJianpuNote?.duration ?? jianpuInputMode.duration;
	    const currentTriplet = selectedJianpuNote?.triplet ?? jianpuInputMode.triplet;
	    const nextDotted = !(selectedJianpuNote?.dotted ?? jianpuInputMode.dotted);
	    if (nextDotted && currentTriplet) {
	      return;
	    }
	    if (nextDotted && !canUseDottedJianpuDuration(currentDuration)) {
	      return;
	    }

    if (applySharedJianpuAction({ type: 'toggle-dot' })) return;

    if (!selectedJianpuNote && selection?.type === 'riff') {
      const riff = getRiffValue(selection.sIdx, selection.bIdx);
      const activeBeatIndex = (jianpuCursor && jianpuCursor.sIdx === selection.sIdx && jianpuCursor.bIdx === selection.bIdx)
        ? jianpuCursor.beatIndex
        : getBeatIndexFromCaret(riff, selection.sIdx, selection.bIdx, selection.start);
      const availability = getJianpuInsertAvailability(selection.sIdx, selection.bIdx, riff, activeBeatIndex, selection.start);
      if (nextDotted && !availability.canDot) {
        return;
      }
    }

	    setJianpuInputMode((current) => ({ ...current, dotted: nextDotted }));

    if (!selectedJianpuNote) return;
	    updateSelectedJianpuNote((note) => rebuildJianpuNote(note, { dotted: nextDotted }));
	  };

	  const toggleSelectedJianpuTriplet = () => {

	    if (applySharedJianpuAction({ type: 'toggle-triplet' })) return;

	    const nextTriplet = !(selectedJianpuNote?.triplet ?? jianpuInputMode.triplet);
	    if (!selectedJianpuNote && selection?.type === 'riff') {
	      const riff = getRiffValue(selection.sIdx, selection.bIdx);
	      const activeBeatIndex = (jianpuCursor && jianpuCursor.sIdx === selection.sIdx && jianpuCursor.bIdx === selection.bIdx)
	        ? jianpuCursor.beatIndex
	        : getBeatIndexFromCaret(riff, selection.sIdx, selection.bIdx, selection.start);
	      const availability = getJianpuInsertAvailability(selection.sIdx, selection.bIdx, riff, activeBeatIndex, selection.start);
	      if (nextTriplet && !availability.canTriplet) return;
	    }

	    setJianpuInputMode((current) => ({ ...current, triplet: nextTriplet, dotted: false }));
	    if (!selectedJianpuNote) return;
	    updateSelectedJianpuNote((note) => rebuildJianpuNote(note, { triplet: nextTriplet, dotted: false }));
	  };

  const toggleSelectedJianpuSlur = () => {
    if (!selection || selection.type !== 'riff') return;
    if (applySharedSelectedJianpuAction({ type: 'toggle-slur' })) return;

    const context = getSelectedJianpuNoteContext(selection);
    if (!context) return;

    const {
      note,
      noteRef,
      previousNote,
      previousNoteRef,
      nextNote,
      nextNoteRef,
      isTieStart,
      isTieEnd
    } = context;

    if (isTieStart && nextNote && nextNoteRef) {
      commitJianpuNoteUpdates(
        [
          {
            sIdx: noteRef.sIdx,
            bIdx: noteRef.bIdx,
            start: note.start,
            end: note.end,
            replacement: rebuildJianpuNote(note, { slurStart: false })
          },
          {
            sIdx: nextNoteRef.sIdx,
            bIdx: nextNoteRef.bIdx,
            start: nextNote.start,
            end: nextNote.end,
            replacement: rebuildJianpuNote(nextNote, { slurEnd: false })
          }
        ],
        {
          sIdx: noteRef.sIdx,
          bIdx: noteRef.bIdx,
          start: note.start,
          end: note.end
        }
      );
      return;
    }

    if (isTieEnd && previousNote && previousNoteRef) {
      commitJianpuNoteUpdates(
        [
          {
            sIdx: previousNoteRef.sIdx,
            bIdx: previousNoteRef.bIdx,
            start: previousNote.start,
            end: previousNote.end,
            replacement: rebuildJianpuNote(previousNote, { slurStart: false })
          },
          {
            sIdx: noteRef.sIdx,
            bIdx: noteRef.bIdx,
            start: note.start,
            end: note.end,
            replacement: rebuildJianpuNote(note, { slurEnd: false })
          }
        ],
        {
          sIdx: noteRef.sIdx,
          bIdx: noteRef.bIdx,
          start: note.start,
          end: note.end
        }
      );
      return;
    }

    if (!nextNote || !nextNoteRef) return;

    commitJianpuNoteUpdates(
      [
        {
          sIdx: noteRef.sIdx,
          bIdx: noteRef.bIdx,
          start: note.start,
          end: note.end,
          replacement: rebuildJianpuNote(note, { slurStart: true })
        },
        {
          sIdx: nextNoteRef.sIdx,
          bIdx: nextNoteRef.bIdx,
          start: nextNote.start,
          end: nextNote.end,
          replacement: rebuildJianpuNote(nextNote, { slurEnd: true })
        }
      ],
      {
        sIdx: noteRef.sIdx,
        bIdx: noteRef.bIdx,
        start: note.start,
        end: note.end
      }
    );
  };

  const clearSelectedJianpuFormatting = () => {
    if (applySharedSelectedJianpuAction({ type: 'clear-formatting' })) return;
    if (selection?.type === 'riff') {
      updateSelectedJianpuNote((note) => rebuildJianpuNoteFromDisplay(
        note,
        selection.sIdx,
        selection.bIdx,
        {
          accidental: '',
          duration: 'quarter',
	          octave: 0,
	          dotted: false,
	          triplet: false,
	          slurStart: false,
          slurEnd: false
        }
      ));
    }
	    setJianpuInputMode((current) => ({ ...current, accidental: '', duration: 'quarter', octave: 0, dotted: false, triplet: false }));
  };

  const removeSelectedJianpuNote = () => {
    if (!selection || selection.type !== 'riff') return;
    if (applySharedSelectedJianpuAction({ type: 'delete', direction: 'backward' })) return;

    const riff = getRiffValue(selection.sIdx, selection.bIdx);
    const note = getSelectedJianpuNote(selection, riff);
    if (!note) return;

    const beatTokens = getCanonicalBeatTokens(riff, selection.sIdx, selection.bIdx);
    const beat = getBeatNoteRanges(riff, selection.sIdx, selection.bIdx)
      .find((entry) => entry.notes.some((entryNote) => entryNote.start === note.start && entryNote.end === note.end));
    if (!beat) return;

    const localStart = note.start - beat.start;
    const localEnd = note.end - beat.start;
    const tokenLayout = getBeatTokenUnitsLayout(beat.token);
    const currentEntry = tokenLayout.find((entry) => (
      entry.kind === 'note' && entry.start === localStart && entry.end === localEnd
    ));
    if (!currentEntry) return;
	    const placeholder = buildJianpuPlaceholder(note.duration, note.dotted, note.triplet);
    beatTokens[beat.beatIndex] = normalizeRiffBeatTokenAfterRemoval(
      replaceJianpuRange(beat.token, localStart, localEnd, placeholder)
    );
    const nextRiff = serializeBeatTokens(beatTokens);
    const sanitizedRiff = applyRiffValue(selection.sIdx, selection.bIdx, nextRiff);
    const nextCaret = getRiffCaretForBeatSlot(
      selection.sIdx,
      selection.bIdx,
      sanitizedRiff,
      beat.beatIndex,
      currentEntry.unitStart
    );
    const displayNote = getDisplayJianpuNote(note, selection.sIdx, selection.bIdx);
    setJianpuInputMode((current) => ({
      ...current,
      accidental: normalizeEditableJianpuAccidental(displayNote.accidental),
	      duration: displayNote.duration,
	      octave: displayNote.octave,
	      dotted: displayNote.dotted,
	      triplet: displayNote.triplet
	    }));
    setRiffCaretSelection(selection.sIdx, selection.bIdx, sanitizedRiff, nextCaret);
  };

  const removeJianpuNoteNearCaret = (mode: 'backspace' | 'delete') => {
    if (!selection || selection.type !== 'riff') return false;
    if (applySharedJianpuAction({
      type: 'delete',
      direction: mode === 'backspace' ? 'backward' : 'forward'
    })) return true;

    const riff = getRiffValue(selection.sIdx, selection.bIdx);
    const beatData = getBeatNoteRanges(riff, selection.sIdx, selection.bIdx);
    const activeBeatIndex = (jianpuCursor && jianpuCursor.sIdx === selection.sIdx && jianpuCursor.bIdx === selection.bIdx)
      ? jianpuCursor.beatIndex
      : getBeatIndexFromCaret(riff, selection.sIdx, selection.bIdx, selection.start);
    const beat = beatData[activeBeatIndex];
    if (!beat || beat.notes.length === 0) return false;

    const caret = selection.start;
    const targetNote = mode === 'backspace'
      ? [...beat.notes].reverse().find((note) => note.end <= caret || note.start < caret)
      : beat.notes.find((note) => note.start >= caret || (note.start < caret && note.end > caret));
    if (!targetNote) return false;

    const beatTokens = getCanonicalBeatTokens(riff, selection.sIdx, selection.bIdx);
    const localStart = targetNote.start - beat.start;
    const localEnd = targetNote.end - beat.start;
    const tokenLayout = getBeatTokenUnitsLayout(beat.token);
    const currentEntry = tokenLayout.find((entry) => (
      entry.kind === 'note' && entry.start === localStart && entry.end === localEnd
    ));
    if (!currentEntry) return false;
	    const placeholder = buildJianpuPlaceholder(targetNote.duration, targetNote.dotted, targetNote.triplet);
    beatTokens[activeBeatIndex] = normalizeRiffBeatTokenAfterRemoval(
      replaceJianpuRange(beat.token, localStart, localEnd, placeholder)
    );
    const nextRiff = serializeBeatTokens(beatTokens);
    const sanitizedRiff = applyRiffValue(selection.sIdx, selection.bIdx, nextRiff);
    setJianpuInputMode((current) => ({
      ...current,
      accidental: normalizeEditableJianpuAccidental(targetNote.accidental),
	      duration: targetNote.duration,
	      octave: targetNote.octave,
	      dotted: targetNote.dotted,
	      triplet: targetNote.triplet
	    }));
    setRiffCaretSelection(
      selection.sIdx,
      selection.bIdx,
      sanitizedRiff,
      getRiffCaretForBeatSlot(
        selection.sIdx,
        selection.bIdx,
        sanitizedRiff,
        activeBeatIndex,
        currentEntry.unitStart
      )
    );
    return true;
  };

  const removeJianpuBeatToken = (mode: 'backspace' | 'delete') => {
    if (!selection || selection.type !== 'riff') return;

    const riff = getRiffValue(selection.sIdx, selection.bIdx);
    const beatTokens = getCanonicalBeatTokens(riff, selection.sIdx, selection.bIdx);
    const activeBeatIndex = (jianpuCursor && jianpuCursor.sIdx === selection.sIdx && jianpuCursor.bIdx === selection.bIdx)
      ? jianpuCursor.beatIndex
      : getBeatIndexFromCaret(riff, selection.sIdx, selection.bIdx, selection.start);

    const findBackwardIndex = () => {
      for (let index = activeBeatIndex; index >= 0; index -= 1) {
        if (beatTokens[index]?.trim()) return index;
      }
      return -1;
    };

    const findForwardIndex = () => {
      for (let index = activeBeatIndex; index < beatTokens.length; index += 1) {
        if (beatTokens[index]?.trim()) return index;
      }
      return -1;
    };

    const targetIndex = mode === 'backspace'
      ? findBackwardIndex()
      : findForwardIndex();

    if (targetIndex === -1) return;

    beatTokens[targetIndex] = '';
    const nextRiff = serializeBeatTokens(beatTokens);
    const nextBeatIndex = Math.max(0, Math.min(beatTokens.length - 1, targetIndex));
    const sanitizedRiff = applyRiffValue(selection.sIdx, selection.bIdx, nextRiff);

    setJianpuCursor({ sIdx: selection.sIdx, bIdx: selection.bIdx, beatIndex: nextBeatIndex });
    setRiffCaretSelection(
      selection.sIdx,
      selection.bIdx,
      sanitizedRiff,
      getBeatTokenRanges(sanitizedRiff, selection.sIdx, selection.bIdx)[nextBeatIndex]?.start ?? sanitizedRiff.length
    );
  };

  const insertJianpuSustainBeat = () => {
    if (!selection || selection.type !== 'riff') return;
    if (applySharedJianpuAction({ type: 'insert-hold' })) return;

    const riff = getRiffValue(selection.sIdx, selection.bIdx);
    const beatTokens = getCanonicalBeatTokens(riff, selection.sIdx, selection.bIdx);
    const beatData = getBeatNoteRanges(riff, selection.sIdx, selection.bIdx);
    const targetBeatIndex = (jianpuCursor && jianpuCursor.sIdx === selection.sIdx && jianpuCursor.bIdx === selection.bIdx)
      ? jianpuCursor.beatIndex
      : getBeatIndexFromCaret(riff, selection.sIdx, selection.bIdx, selection.start);

    const beat = beatData[targetBeatIndex];
    if (!beat || beat.usedUnits > 0 || beat.token.trim()) return;

    beatTokens[targetBeatIndex] = '-';
    const nextRiff = serializeBeatTokens(beatTokens);
    const nextBeatRanges = getBeatTokenRanges(nextRiff, selection.sIdx, selection.bIdx);
    const insertedSelection = {
      start: nextBeatRanges[targetBeatIndex]?.start ?? 0,
      end: (nextBeatRanges[targetBeatIndex]?.start ?? 0) + 1
    };

    commitRiffValueWithContinuation(
      selection.sIdx,
      selection.bIdx,
      nextRiff,
      insertedSelection
    );
  };

  const handleRiffInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, sIdx: number, bIdx: number) => {
    const isMetaKey = e.metaKey || e.ctrlKey;
    const loweredKey = e.key.toLowerCase();

    if (isMetaKey && loweredKey === 'c') {
      e.preventDefault();
      handleCopyJianpu(sIdx, bIdx);
      return;
    }

    if (isMetaKey && loweredKey === 'v') {
      e.preventDefault();
      handlePasteJianpu(sIdx, bIdx);
      return;
    }

    if (isMetaKey || e.altKey) return;

    if (e.key === 'Tab') {
      const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[data-riff-input]'));
      const idx = inputs.indexOf(e.currentTarget);
      if (e.shiftKey) {
        if (idx > 0) {
          e.preventDefault();
          inputs[idx - 1].focus();
          resolveRiffSelection(
            Number(inputs[idx - 1].dataset.sidx),
            Number(inputs[idx - 1].dataset.bidx),
            inputs[idx - 1].value,
            inputs[idx - 1].selectionStart ?? 0,
            inputs[idx - 1].selectionEnd ?? 0
          );
        }
      } else if (idx < inputs.length - 1) {
        e.preventDefault();
        inputs[idx + 1].focus();
        resolveRiffSelection(
          Number(inputs[idx + 1].dataset.sidx),
          Number(inputs[idx + 1].dataset.bidx),
          inputs[idx + 1].value,
          inputs[idx + 1].selectionStart ?? 0,
          inputs[idx + 1].selectionEnd ?? 0
        );
      }
      return;
    }

    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      moveRiffSelection(-1);
      return;
    }

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      moveRiffSelection(1);
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      stepSelectedJianpuOctave(1);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      stepSelectedJianpuOctave(-1);
      return;
    }

    if (e.key === '#') {
      e.preventDefault();
      setSelectedJianpuAccidental('#');
      return;
    }

    if (loweredKey === 'b') {
      e.preventDefault();
      setSelectedJianpuAccidental('b');
      return;
    }

    if (/^[0-7]$/.test(e.key)) {
      e.preventDefault();
      insertOrReplaceJianpuPitch(e.key);
      return;
    }

    if (e.key === '-') {
      e.preventDefault();
      insertJianpuSustainBeat();
      return;
    }

    if (e.key === '.') {
      e.preventDefault();
      toggleSelectedJianpuDot();
      return;
    }

    if (loweredKey === 'l') {
      e.preventDefault();
      setSelectedJianpuOctave(-1);
      return;
    }

    if (loweredKey === 'h') {
      e.preventDefault();
      setSelectedJianpuOctave(1);
      return;
    }

    if (loweredKey === 'e') {
      e.preventDefault();
      setSelectedJianpuDuration('eighth');
      return;
    }

    if (loweredKey === 's') {
      e.preventDefault();
      setSelectedJianpuDuration('sixteenth');
      return;
    }

	    if (loweredKey === 't') {
	      e.preventDefault();
	      if (e.shiftKey) {
	        toggleSelectedJianpuTriplet();
	      } else {
	        toggleSelectedJianpuSlur();
	      }
	      return;
	    }

    if (e.key.length === 1) {
      e.preventDefault();
      return;
    }

    if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault();
      const hasNoteSelection = selection?.type === 'riff' && selection.sIdx === sIdx && selection.bIdx === bIdx && selection.start !== selection.end;
      if (hasNoteSelection) {
        removeSelectedJianpuNote();
      } else {
        if (!removeJianpuNoteNearCaret(e.key === 'Backspace' ? 'backspace' : 'delete')) {
          removeJianpuBeatToken(e.key === 'Backspace' ? 'backspace' : 'delete');
        }
      }
      return;
    }
  };

  useEffect(() => {
    if (!focusRequest) return;

    const { sIdx, bIdx, field, requestId } = focusRequest;
    // Preview-to-editor navigation must reveal the requested bar before focusing it.
    if (field !== 'sectionName' && bIdx >= 0) {
      expandSection(sIdx);
      if (field !== 'chords') showFullSection(sIdx);
    }

    // Clicking a section name in the preview focuses that section's title input.
    if (field === 'sectionName') {
      let sectionRetryTimer: number | null = null;
      const focusSectionTitle = () => {
        const node = document.getElementById(`editor-section-${sIdx}-title`) as HTMLTextAreaElement | null;
        if (!node) {
          sectionRetryTimer = window.setTimeout(focusSectionTitle, 80);
          return;
        }
        node.scrollIntoView({ behavior: 'instant', block: 'center' });
        window.requestAnimationFrame(() => {
          try {
            node.focus({ preventScroll: true });
          } catch {
            node.focus();
          }
          const len = node.value.length;
          try {
            node.setSelectionRange(len, len);
          } catch {
            /* noop */
          }
        });
        onFocusRequestHandled?.(requestId);
      };
      focusSectionTitle();
      return () => {
        if (sectionRetryTimer !== null) {
          window.clearTimeout(sectionRetryTimer);
        }
      };
    }

    // Clicking a navigation marker (segno / coda / D.S. al Coda …) in the preview
    // selects that bar and opens its "more" panel so the marker controls show. We
    // then fall through to the proven chord-focus path to scroll the bar on-screen
    // (reliable even while the editor is still settling its layout).
    if (field === 'marker') {
      const markerBar = getEditorBar(sIdx, bIdx);
      if (markerBar) {
        updateBarPanelState(markerBar, sIdx, bIdx, { more: true });
      }
    }
    const effectiveField: Exclude<FocusField, 'marker'> = field === 'marker' ? 'chords' : field;

    const isPickupFocusTarget = isPickupTarget(sIdx, bIdx);
    const targetField = isPickupFocusTarget && effectiveField === 'chords'
      ? 'riff'
      : effectiveField;
    const barId = isPickupFocusTarget ? 'editor-pickup' : `editor-bar-${sIdx}-b${bIdx}`;
    const fieldId = isPickupFocusTarget ? `editor-pickup-${targetField}` : `editor-s${sIdx}-b${bIdx}-${targetField}`;
    const selectionType = targetField === 'chords'
      ? 'chord'
      : targetField === 'riff'
        ? 'riff'
        : targetField === 'rhythm'
          ? 'rhythm'
          : null;

    let retryTimer: number | null = null;
    let correctionTimer: number | null = null;

    const applyFocus = () => {
      const barElement = document.getElementById(barId);
      const fieldElement = document.getElementById(fieldId) as HTMLInputElement | null;

      if (!barElement || !fieldElement) {
        retryTimer = window.setTimeout(applyFocus, 80);
        return;
      }

      if (selectionType) {
        skipSelectionScrollKeyRef.current = getSelectionScrollKey(selectionType, sIdx, bIdx);
      }

      scrollBarElementToCenter(barElement);

      window.requestAnimationFrame(() => {
        try {
          fieldElement.focus({ preventScroll: true });
        } catch {
          fieldElement.focus();
        }

        const len = fieldElement.value.length;
        fieldElement.setSelectionRange(len, len);
        scrollBarElementToCenter(barElement);
      });

      correctionTimer = window.setTimeout(() => {
        scrollBarElementToCenter(barElement);
      }, 160);

      onFocusRequestHandled?.(requestId);
    };

    applyFocus();

    return () => {
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
      }
      if (correctionTimer !== null) {
        window.clearTimeout(correctionTimer);
      }
    };
  }, [focusRequest, onFocusRequestHandled]);

  useEffect(() => {
    if (selection) {
      const selector = selection.type === 'chord'
        ? `input[data-chord-input][data-sidx="${selection.sIdx}"][data-bidx="${selection.bIdx}"]`
        : selection.type === 'rhythm'
          ? `input[data-rhythm-input][data-sidx="${selection.sIdx}"][data-bidx="${selection.bIdx}"]`
          : `input[data-riff-input][data-sidx="${selection.sIdx}"][data-bidx="${selection.bIdx}"]`;
      const shouldSkipScroll = skipSelectionScrollKeyRef.current === getSelectionScrollKey(selection.type, selection.sIdx, selection.bIdx);
      const input = document.querySelector<HTMLInputElement>(selector);
      if (input) {
        if (!shouldSkipScroll) {
          input.scrollIntoView({ behavior: 'instant', block: 'nearest', inline: 'nearest' });
        }
        if (document.activeElement !== input) {
          input.focus();
        }
        input.setSelectionRange(selection.start, selection.end);
      }
      if (shouldSkipScroll) {
        skipSelectionScrollKeyRef.current = null;
      }
    }
  }, [
    selection,
    selection?.type === 'chord'
      ? song.sections[selection.sIdx]?.bars[selection.bIdx]?.chords.join(' ') ?? ''
      : selection?.type === 'rhythm'
        ? getEditorBar(selection.sIdx, selection.bIdx)?.rhythm ?? ''
        : selection?.type === 'riff'
          ? getRiffValue(selection.sIdx, selection.bIdx)
          : ''
  ]);

  const handleSelection = (sIdx: number, bIdx: number, e: React.SyntheticEvent<HTMLInputElement>, type: 'riff' | 'chord' | 'rhythm' = 'riff') => {
    const input = e.currentTarget;
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? 0;

    if (type === 'riff') {
      resolveRiffSelection(sIdx, bIdx, input.value, start, end);
      return;
    }

    if (start !== end || type === 'chord' || type === 'rhythm') {
      setSelection({
        sIdx,
        bIdx,
        start,
        end,
        text: input.value.substring(start, end),
        type
      });
    } else {
      setSelection(null);
    }
  };

  const applyTransformation = (type: 'sixteenth' | 'eighth' | 'dot' | 'slur' | 'clear' | 'push' | 'quarter-push' | 'pull' | 'accent' | 'fermata' | 'rest' | 'rest8' | 'rest2' | 'rest1' | 'multirest') => {
    if (!selection) return;
    const { sIdx, bIdx, start, end, text, type: selectionType } = selection;
    const bar = song.sections[sIdx].bars[bIdx];

    if (selectionType === 'riff') {
      if (type === 'sixteenth') {
        setSelectedJianpuDuration('sixteenth');
      } else if (type === 'eighth') {
        setSelectedJianpuDuration('eighth');
      } else if (type === 'dot') {
        toggleSelectedJianpuDot();
      } else if (type === 'slur') {
        toggleSelectedJianpuSlur();
      } else if (type === 'clear') {
        clearSelectedJianpuFormatting();
      }
    } else if (selectionType === 'chord') {
      const chords = bar.chords.length > 0 ? bar.chords : [''];

      let currentPos = 0;
      let targetChordIdx = -1;

      for (let i = 0; i < chords.length; i++) {
        const chordLen = chords[i].length;
        if (start >= currentPos && start <= currentPos + chordLen) {
          targetChordIdx = i;
          break;
        }
        currentPos += chordLen + 1;
      }

      if (targetChordIdx === -1) {
        targetChordIdx = chords.length - 1;
      }

      const newChords = [...chords];
      let c = newChords[targetChordIdx];
      if (c === '%' || c === '/') return;
      c = c || '';

      let timingMarks = c.match(/[<>‹]/g)?.join('') ?? '';
      let hasAccent = c.includes('^');
      let hasFermata = c.includes('~');

      let clean = c.replace(/[<>‹^~]/g, '');

      if (type === 'push' || type === 'quarter-push' || type === 'pull') {
        const marker = type === 'push' ? '<' : type === 'pull' ? '>' : QUARTER_BEAT_PUSH;
        if (type === 'quarter-push' && !movableHarmony(clean)) return;
        timingMarks = toggleChordModifier(timingMarks, marker);
      } else if (type === 'accent') {
        hasAccent = !hasAccent;
      } else if (type === 'fermata') {
        hasFermata = !hasFermata;
      } else if (type === 'rest') {
        clean = '0';
        timingMarks = '';
        hasAccent = false;
        hasFermata = false;
      } else if (type === 'rest8') {
        clean = '0_';
        timingMarks = '';
        hasAccent = false;
        hasFermata = false;
      } else if (type === 'rest2') {
        clean = '0h';
        timingMarks = '';
        hasAccent = false;
        hasFermata = false;
      } else if (type === 'rest1') {
        clean = '0w';
        timingMarks = '';
        hasAccent = false;
        hasFermata = false;
      } else if (type === 'multirest') {
        clean = '||';
        timingMarks = '';
        hasAccent = false;
        hasFermata = false;
      } else if (type === 'clear') {
        timingMarks = '';
        hasAccent = false;
        hasFermata = false;
      }

      let transformed = clean + timingMarks;
      if (hasAccent) transformed += '^';
      if (hasFermata) transformed += '~';
      if (type === 'rest1') {
        newChords.splice(0, newChords.length, transformed);
        targetChordIdx = 0;
      } else {
        newChords[targetChordIdx] = transformed;
      }

      const normalizedResult = normalizeChordBeatTokens(
        newChords,
        parseTimeSignature(getBarTimeSignature(bar)).beats
      );
      if (normalizedResult.error) return;
      const committedChords = normalizedResult.chords;

      const newBars = [...song.sections[sIdx].bars];
      const updatedBar = { ...bar, chords: committedChords };
      newBars[bIdx] = timingMarks && bar.chordMarks?.[targetChordIdx]?.beatOffset
        ? setRawChordBeatOffset(updatedBar, targetChordIdx, 0)
        : updatedBar;
      const newSections = [...song.sections];
      newSections[sIdx] = { ...song.sections[sIdx], bars: newBars };
      notifyChange({ ...song, sections: newSections });

      // Update selection to keep the toolbar visible and correctly positioned
      let newCurrentPos = 0;
      for (let i = 0; i < targetChordIdx; i++) {
        newCurrentPos += (committedChords[i]?.length ?? 0) + 1;
      }

      setSelection({
        ...selection,
        start: newCurrentPos,
        end: newCurrentPos + transformed.length,
        text: transformed
      });
    }
  };

  const selectedRhythmEditorEvent = selection?.type === 'rhythm'
    ? getSelectedRhythmEditorEvent(selection)
    : null;
  const selectedJianpuNoteContext = selection?.type === 'riff'
    ? getSelectedJianpuNoteContext(selection)
    : null;
  const selectedJianpuNote = selectedJianpuNoteContext?.note ?? null;
  const selectedJianpuDisplayMode = selection?.type === 'riff'
    ? getSelectedJianpuDisplayInputMode(selection)
    : null;
  const jianpuInsertAvailability = (() => {
    if (!selection || selection.type !== 'riff' || selectedJianpuNote) return null;
    const riff = getRiffValue(selection.sIdx, selection.bIdx);
    const activeBeatIndex = (jianpuCursor && jianpuCursor.sIdx === selection.sIdx && jianpuCursor.bIdx === selection.bIdx)
      ? jianpuCursor.beatIndex
      : getBeatIndexFromCaret(riff, selection.sIdx, selection.bIdx, selection.start);
    return getJianpuInsertAvailability(selection.sIdx, selection.bIdx, riff, activeBeatIndex, selection.start);
  })();
  const effectiveJianpuAccidental = normalizeEditableJianpuAccidental(selectedJianpuDisplayMode?.accidental ?? jianpuInputMode.accidental);
  const effectiveJianpuOctave = selectedJianpuDisplayMode?.octave ?? jianpuInputMode.octave;
	  const effectiveJianpuDuration = selectedJianpuDisplayMode?.duration ?? jianpuInputMode.duration;
	  const effectiveJianpuDotted = selectedJianpuDisplayMode?.dotted ?? jianpuInputMode.dotted;
	  const effectiveJianpuTriplet = selectedJianpuDisplayMode?.triplet ?? jianpuInputMode.triplet;
	  const effectiveJianpuTied = Boolean(selectedJianpuNoteContext?.isTieStart || selectedJianpuNoteContext?.isTieEnd);
	  const canUseEighthDuration = canApplyJianpuDurationChoice('eighth');
	  const canUseSixteenthDuration = canApplyJianpuDurationChoice('sixteenth');
	  const canUseTripletDuration =
	    (!jianpuInsertAvailability || jianpuInsertAvailability.canTriplet || effectiveJianpuTriplet);
  const showEighthQuarterBlocked = effectiveJianpuDuration === 'eighth' && !canUseEighthDuration;
  const showSixteenthQuarterBlocked = effectiveJianpuDuration === 'sixteenth' && !canUseSixteenthDuration;
  const isCompactSelectionToolbar = isPhoneViewport;
  const isCompactJianpuSelectionToolbar = isCompactSelectionToolbar && selection?.type === 'riff';
  const activeJianpuShortcutBadgeClass = `${isCompactSelectionToolbar ? 'min-w-[12px] h-[12px] px-0.5 text-[7px] leading-[10px]' : 'min-w-[14px] h-[14px] px-1 text-[8px] leading-[12px]'} border-white/90 bg-white text-indigo-700 shadow-[0_1px_2px_rgba(15,23,42,0.16)]`;
  const inactiveJianpuShortcutBadgeClass = `${isCompactSelectionToolbar ? 'min-w-[12px] h-[12px] px-0.5 text-[7px] leading-[10px]' : 'min-w-[14px] h-[14px] px-1 text-[8px] leading-[12px]'} border-indigo-200 bg-white text-indigo-500 group-hover:border-indigo-200 group-hover:bg-indigo-500 group-hover:text-white`;
  const compactToolButtonClass = `${isCompactSelectionToolbar ? 'min-w-0 gap-0.5 p-1.5' : 'gap-1 p-2'} rounded-xl transition-colors group`;
  const compactToolIconBoxClass = `${isCompactSelectionToolbar ? 'h-7 w-7' : 'w-8 h-8'} rounded-lg flex items-center justify-center transition-colors`;
  const compactToolLabelClass = `${isCompactSelectionToolbar ? 'text-[9px] leading-none' : 'text-[10px]'} font-bold text-gray-500`;
  const compactToolbarRowClass = `flex items-start ${isCompactSelectionToolbar ? 'gap-0.5' : 'gap-1'}`;
  const compactToolbarColumnClass = `flex flex-col ${isCompactSelectionToolbar ? 'gap-1.5' : 'gap-2'}`;
  const toolbarDividerClass = `${isCompactSelectionToolbar ? 'mx-0.5 h-7' : 'mx-1 h-8'} w-px bg-gray-100`;
  const chordToolbarButtonClass = `flex ${language === 'zh' ? 'w-[72px]' : 'w-[88px]'} shrink-0 flex-col items-center ${isCompactSelectionToolbar ? 'gap-0.5 rounded-xl p-1.5' : 'gap-1 rounded-xl p-2'} text-center transition-colors group hover:bg-indigo-50`;
  const chordToolbarLabelClass = `flex items-center justify-center text-center font-bold leading-[1.15] text-gray-500 ${isCompactSelectionToolbar ? 'min-h-[22px] text-[9px]' : 'min-h-[28px] text-[10px]'}`;
  const renderJianpuOctaveGlyph = (octave: 'low' | 'high') => (
    <div className="relative flex h-full w-full items-center justify-center">
      <span className={`${isCompactSelectionToolbar ? 'text-[15px]' : 'text-[18px]'} font-bold leading-none`}>1</span>
      <span
        className={`absolute left-1/2 h-0.5 w-0.5 -translate-x-1/2 rounded-full bg-current ${
          octave === 'high' ? (isCompactSelectionToolbar ? 'top-[4px]' : 'top-[3px]') : (isCompactSelectionToolbar ? 'bottom-[4px]' : 'bottom-[3px]')
        }`}
      />
    </div>
  );
  const renderJianpuDurationGlyph = (duration: 'eighth' | 'sixteenth') => (
    <div className="flex h-full w-full flex-col items-center justify-center leading-none">
      <span className={`${isCompactSelectionToolbar ? 'text-[11px]' : 'text-[13px]'} font-bold tracking-[-0.08em]`}>11</span>
      <span className={`${isCompactSelectionToolbar ? 'mt-[1px] w-4' : 'mt-0.5 w-5'} h-[1.5px] rounded-full bg-current`} />
      {duration === 'sixteenth' && (
        <span className={`${isCompactSelectionToolbar ? 'mt-[1px] w-4' : 'mt-0.5 w-5'} h-[1.5px] rounded-full bg-current`} />
      )}
    </div>
  );
	  const renderJianpuTieGlyph = () => (
	    <span className={`${isCompactSelectionToolbar ? 'text-[18px]' : 'text-[21px]'} font-bold leading-none -translate-y-[2px]`}>◠</span>
	  );
		  const renderJianpuTripletGlyph = () => (
		    <JianpuTripletKeyGlyph className="!h-full !min-w-0 [&_[data-jianpu-triplet-key-number]]:!top-[3px] [&_[data-jianpu-triplet-key-number]]:!text-[8px] [&_[data-jianpu-triplet-key-bracket]]:!top-[11px] [&_[data-jianpu-triplet-key-bracket]]:!h-[5px] [&_[data-jianpu-triplet-key-bracket]]:!w-[23px] [&_[data-jianpu-triplet-key-notes]]:!translate-y-[5px] [&_[data-jianpu-triplet-key-notes]]:!gap-[2px] [&_[data-jianpu-triplet-key-notes]]:!text-[13px]" />
		  );
  const getActiveJianpuBeatIndex = (sIdx: number, bIdx: number, value: string) => {
    if (jianpuCursor && jianpuCursor.sIdx === sIdx && jianpuCursor.bIdx === bIdx) {
      return jianpuCursor.beatIndex;
    }
    if (selection?.type === 'riff' && selection.sIdx === sIdx && selection.bIdx === bIdx) {
      return getBeatIndexFromCaret(value, sIdx, bIdx, selection.start);
    }
    const tokens = getCanonicalBeatTokens(value, sIdx, bIdx);
    const firstOccupiedBeat = tokens.findIndex((token) => token.trim());
    return firstOccupiedBeat >= 0 ? firstOccupiedBeat : 0;
  };

  const octaveLabel = (shift: JianpuOctave): string => {
    if (shift >= 2) return copy.editor.high2;
    if (shift === 1) return copy.editor.high;
    if (shift <= -2) return copy.editor.low2;
    if (shift === -1) return copy.editor.low;
    return copy.editor.mid;
  };

  const getJianpuSelectionLabel = () => {
    if (selectedJianpuNote) {
      const durationLabel: Record<JianpuDuration, string> = {
        quarter: '1/4',
        eighth: '1/8',
        sixteenth: '1/16'
      };
      const parts = [`${selectedJianpuNote.pitch} · ${durationLabel[selectedJianpuNote.duration]}`, octaveLabel(selectedJianpuNote.octave)];
	      if (effectiveJianpuAccidental === '#') parts.push(copy.editor.sharp);
	      if (effectiveJianpuAccidental === 'b') parts.push(copy.editor.flat);
	      if (selectedJianpuNote.triplet) parts.push('3連');
	      if (selectedJianpuNote.dotted) parts.push(copy.editor.dot);
      if (selectedJianpuNoteContext?.isTieStart || selectedJianpuNoteContext?.isTieEnd) parts.push(copy.editor.tie);
      return parts.join(' · ');
    }

    const beatLabel = jianpuCursor && selection?.type === 'riff'
      ? `${copy.editor.beat} ${jianpuCursor.beatIndex + 1}`
      : copy.editor.insert;
    const durationLabel = effectiveJianpuDuration === 'quarter'
      ? copy.editor.defaultDuration
      : effectiveJianpuDuration === 'eighth'
        ? '1/8'
        : '1/16';
    const accidentalLabel = effectiveJianpuAccidental === '#'
      ? ` · ${copy.editor.sharp}`
      : effectiveJianpuAccidental === 'b'
        ? ` · ${copy.editor.flat}`
        : '';
	    return `${beatLabel} · ${durationLabel}${effectiveJianpuTriplet ? ' · 3連' : ''} · ${octaveLabel(effectiveJianpuOctave)}${accidentalLabel}${effectiveJianpuDotted ? ` · ${copy.editor.dot}` : ''}`;
	  };

  const duplicateSection = (sIdx: number) => {
    const sectionId = song.sections[sIdx]?.id;
    if (!sectionId) return;
    const result = duplicateSongSection(song, sectionId);
    if (!result.created) return;
    clearEditorSelectionState();
    notifyChange(result.song);
  };

  const addSection = () => {
    const newSectionId = createSectionId();
    notifyChange({
      ...song,
      sections: [...song.sections, {
        id: newSectionId,
        title: '',
        bars: [createEmptyBar()]
      }]
    });
    queueSectionTitleFocus(song.sections.length, newSectionId);
  };

  const splitSectionAtBar = (sIdx: number, bIdx: number) => {
    const section = song.sections[sIdx];
    const bar = section?.bars[bIdx];
    if (!section?.id || !bar?.id) return;
    const result = splitSongSectionAtBar(song, { sectionId: section.id, barId: bar.id });
    if (!result.created) return;

    clearEditorSelectionState();
    notifyChange(result.song);
    queueSectionTitleFocus(sIdx + 1, result.sectionId);
  };

  const mergeSectionToPrevious = (sIdx: number) => {
    if (sIdx <= 0) return;

    const section = song.sections[sIdx];
    const previousSection = song.sections[sIdx - 1];
    if (!previousSection || !section?.id || section.bars.length === 0) return;
    const mergedBarIndex = previousSection.bars.length;
    const result = mergeSongSectionToPrevious(song, section.id);
    if (result.song === song) return;

    clearEditorSelectionState();
    notifyChange(result.song);
    queueChordInputFocus(sIdx - 1, mergedBarIndex, result.sectionId);
  };

  const removeSection = (sIdx: number) => {
    const sectionId = song.sections[sIdx]?.id;
    if (!sectionId) return;
    const nextSong = deleteSongSection(song, sectionId);
    if (nextSong === song) return;
    clearEditorSelectionState();
    notifyChange(nextSong);
  };

  const moveSection = (sIdx: number, direction: -1 | 1) => {
    if (sIdx + direction < 0 || sIdx + direction >= song.sections.length) return;
    const sourceSection = song.sections[sIdx];
    const sourceWrittenKey = sectionActiveKeys[sIdx] || sectionBaseKeys[sIdx] || song.originalKey;
    const sectionsWithoutSource = song.sections.filter((_, index) => index !== sIdx);
    const destinationIndex = direction === 1 ? sIdx + 1 : sIdx - 1;
    const destinationBaseKey = getInheritedKeyBeforeSection(sectionsWithoutSource, destinationIndex);
    const movedSection = adaptSectionForDestination(sourceSection, sourceWrittenKey, destinationBaseKey);
    const newSections = [...sectionsWithoutSource];
    newSections.splice(destinationIndex, 0, movedSection);
    clearEditorSelectionState();
    notifyChange({ ...song, sections: normalizeSectionKeyChanges(newSections) });
  };

  const sectionBarOffsets: number[] = [];
  let accumulatedBarCount = 0;
  song.sections.forEach((section) => {
    sectionBarOffsets.push(accumulatedBarCount);
    accumulatedBarCount += section.bars.filter(bar => !hasUnmeteredChords(bar)).length;
  });
  const pickupBar = getEditorBar(PICKUP_SECTION_INDEX, PICKUP_BAR_INDEX);
  const pickupTimeSignature = getPickupTimeSignature(song.pickup, song.timeSignature);
  const pickupParentTimeSignature = getBarTimeSignature(song.sections[0]?.bars[0]);
  const pickupDurationOptions = [1, 2, 3, 4, 6, 8, 10, 12, 14]
    .filter(units => units < parseTimeSignature(song.timeSignature).barUnits)
    .map(units => ({ units, meter: pickupTimeSignatureForUnits(units) }));
  const changePickupDuration = (meter: string) => {
    if (!song.pickup) return;
    const pickup = resizePickup(song.pickup, song.timeSignature, meter);
    if (!pickup) return;
    setPickupPasteError(false);
    clearEditorSelectionState();
    notifyChange({ ...song, pickup });
  };
  const isPickupActive = activeBar?.sIdx === PICKUP_SECTION_INDEX && activeBar?.bIdx === PICKUP_BAR_INDEX;
  const isSetlistMetadataMode = metadataMode === 'setlist';

  const titleField = (
    <div>
      <label className="mb-1 block text-xs font-bold uppercase text-gray-500">{copy.editor.title}</label>
      <input
        type="text"
        value={song.title}
        onChange={e => updateField('title', e.target.value)}
        onBlur={e => {
          const formattedTitle = formatTitleCase(e.target.value);
          if (formattedTitle !== song.title) {
            updateField('title', formattedTitle);
          }
        }}
        onKeyDown={e => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.currentTarget.blur();
          }
        }}
        className="h-9 w-full rounded-lg border border-gray-300 px-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );

  const originalKeyField = (
    <div>
      <label className="mb-1 block text-xs font-bold uppercase text-gray-500">{copy.editor.originalKey}</label>
      <KeyPicker
        value={song.originalKey}
        mode={song.originalKeyMode ?? 'major'}
        originalMode={song.originalKeyMode ?? 'major'}
        language={language}
        onModeChange={mode => onChange({ ...song, originalKeyMode: mode })}
        onChange={(key, mode) => key && onChange({ ...song, originalKey: key, originalKeyMode: mode ?? song.originalKeyMode })}
        label={copy.key}
        originalKey={song.originalKey}
        triggerMetaText={copy.original}
        panelMetaText={copy.original}
        align="left"
        buttonClassName="w-full"
      />
      <label className="mt-1 flex items-center gap-1.5 text-[10px] text-gray-500">
        <input type="checkbox" checked={song.originalKeyUnspecified === true} onChange={event => updateField('originalKeyUnspecified', event.target.checked || undefined)} />
        {language === 'zh' ? '原調未定' : 'Original key unconfirmed'}
      </label>
    </div>
  );

  const tempoField = (
    <div>
      <label className="mb-1 block text-xs font-bold uppercase text-gray-500">{copy.editor.tempo}</label>
      <input
        type="text"
        inputMode="decimal"
        pattern="[0-9]*[.]?[0-9]{0,2}"
        min={20}
        max={400}
        step={0.01}
        value={tempoDraft}
        aria-invalid={!isValidTempoDraft(tempoDraft) || undefined}
        title={language === 'zh' ? '請輸入單一速度，20–400 BPM' : 'Enter one tempo, 20–400 BPM'}
        onChange={e => setTempoDraft(sanitizeTempoInput(e.target.value))}
        onFocus={e => {
          const input = e.currentTarget;
          window.requestAnimationFrame(() => input.select());
        }}
        onMouseUp={e => e.preventDefault()}
        onBlur={commitTempoDraft}
        onKeyDown={e => {
          if (e.key === 'Enter') {
            commitTempoDraft();
            e.currentTarget.blur();
          }
        }}
        className="h-9 w-full rounded-lg border border-gray-300 px-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
      />
      {!isValidTempoDraft(tempoDraft) && <p role="status" className="mt-1 text-xs text-rose-600">{language === 'zh' ? '請輸入單一速度，20–400 BPM' : 'Enter one tempo, 20–400 BPM'}</p>}
    </div>
  );

  const timeSignatureField = (
    <div>
      <label className="mb-1 block text-xs font-bold uppercase text-gray-500">{copy.editor.timeSignature}</label>
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center rounded-lg border border-gray-300 bg-white px-2">
          <input
            type="text"
            inputMode="numeric"
            value={song.timeSignatureUnspecified ? '' : songTimeSignatureParts.numerator}
            disabled={song.timeSignatureUnspecified}
            onChange={e => updateField('timeSignature', buildTimeSignatureInput(e.target.value, songTimeSignatureParts.denominator))}
            placeholder={song.timeSignatureUnspecified ? '?' : '4'}
            className="h-8 w-full border-0 bg-transparent px-1 text-center outline-none focus:ring-0"
          />
          <span className="px-0.5 text-sm font-semibold text-gray-400">/</span>
          <input
            type="text"
            inputMode="numeric"
            value={song.timeSignatureUnspecified ? '' : songTimeSignatureParts.denominator}
            disabled={song.timeSignatureUnspecified}
            onChange={e => updateField('timeSignature', buildTimeSignatureInput(songTimeSignatureParts.numerator, e.target.value))}
            placeholder={song.timeSignatureUnspecified ? '?' : '4'}
            className="h-8 w-full border-0 bg-transparent px-1 text-center outline-none focus:ring-0"
          />
        </div>
        <label className="flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-gray-300 bg-white px-2.5">
          <input
            type="checkbox"
            checked={song.shuffle ?? song.groove?.trim().toLowerCase() === 'shuffle'}
            onChange={e => onChange({ ...song, shuffle: e.target.checked, groove: undefined })}
            className="h-3.5 w-3.5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
            aria-label={copy.editor.shuffle}
            title={copy.editor.shuffle}
          />
          <span className="text-[12px] font-medium leading-none text-gray-600">{copy.editor.shuffle}</span>
        </label>
      </div>
      <label className="mt-1 flex items-center gap-1 text-xs text-slate-500">
        <input type="checkbox" checked={song.timeSignatureUnspecified === true} onChange={event => updateField('timeSignatureUnspecified', event.target.checked || undefined)} />
        {language === 'zh' ? '拍號未定' : 'Time signature unspecified'}
      </label>
    </div>
  );

  const versionField = (
    <div>
      <label className="mb-1 block text-xs font-bold uppercase text-gray-500">{copy.version}</label>
      <input
        type="text"
        value={getVersionValue(song)}
        onChange={e => onChange({ ...song, lyricist: e.target.value, composer: '' })}
        onBlur={e => {
          const formattedVersion = formatTitleCase(e.target.value);
          if (formattedVersion !== getVersionValue(song)) {
            onChange({ ...song, lyricist: formattedVersion, composer: '' });
          }
        }}
        onKeyDown={e => {
          e.stopPropagation();
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.currentTarget.blur();
          }
        }}
        className="h-9 w-full rounded-lg border border-gray-300 px-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );

  const translatorField = (
    <div>
      <label className="mb-1 block text-xs font-bold uppercase text-gray-500">{copy.editor.translator}</label>
      <input
        type="text"
        value={song.translator || ''}
        onChange={e => updateField('translator', e.target.value)}
        onBlur={e => {
          const formattedTranslator = formatTitleCase(e.target.value);
          if (formattedTranslator !== (song.translator || '')) {
            updateField('translator', formattedTranslator);
          }
        }}
        onKeyDown={e => {
          e.stopPropagation();
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.currentTarget.blur();
          }
        }}
        className="h-9 w-full rounded-lg border border-gray-300 px-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );

  const barNumberControls = (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-bold text-gray-600">{copy.editor.barNumbers}</span>
      {([
        ['none', copy.editor.barNumbersOff],
        ['line-start', copy.editor.barNumbersLineStart],
        ['all', copy.editor.barNumbersAll]
      ] as Array<[BarNumberMode, string]>).map(([mode, label]) => {
        const isActive = (song.barNumberMode ?? 'none') === mode;
        return (
          <button
            key={mode}
            type="button"
            onClick={() => updateField('barNumberMode', mode)}
            className={`rounded-lg border px-3 py-1.5 text-sm font-bold transition-colors ${
              isActive
                ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                : 'border-gray-200 bg-white text-gray-500 hover:border-indigo-200 hover:text-indigo-600'
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );

  useEffect(() => {
    if (!shouldUseManualCompactInspector) {
      setCompactInspectorBar(null);
      return;
    }

    if (!activeBar) {
      setCompactInspectorBar(null);
      return;
    }

    setCompactInspectorBar((current) => {
      if (!current) {
        return current;
      }

      return current.sIdx === activeBar.sIdx && current.bIdx === activeBar.bIdx
        ? current
        : null;
    });
  }, [activeBar, shouldUseManualCompactInspector]);

  useEffect(() => {
    if (!compactInspectorBar) return;

    const targetSection = song.sections[compactInspectorBar.sIdx];
    if (!targetSection?.bars[compactInspectorBar.bIdx]) {
      setCompactInspectorBar(null);
    }
  }, [compactInspectorBar, song.sections]);

  const getCompactEditorState = (section: Section, sIdx: number) => {
    if (
      !isSpaceConstrainedBarLayout
      || compactInspectorTarget?.sIdx !== sIdx
      || compactInspectorTarget.bIdx < 0
      || section.bars.length === 0
    ) {
      return null;
    }

    const primaryBIdx = Math.max(0, Math.min(compactInspectorTarget.bIdx, section.bars.length - 1));
    const pairIndices = section.bars.length === 1
      ? [primaryBIdx]
      : primaryBIdx === section.bars.length - 1
        ? [primaryBIdx - 1, primaryBIdx]
        : [primaryBIdx, primaryBIdx + 1];

    const anchorBarIndex = isCompactBarLayout
      ? Math.min(section.bars.length - 1, Math.floor(primaryBIdx / 4) * 4 + 3)
      : primaryBIdx;

    return { primaryBIdx, pairIndices, anchorBarIndex };
  };

  const openCompactBarInspector = (sectionId: string | null, bar: Bar, sIdx: number, bIdx: number) => {
    if (shouldUseManualCompactInspector) {
      blurActiveEditableField();
      setCompactInspectorBar({ sIdx, bIdx });
    }

    markActiveSection(sectionId);
    markActiveBar(sIdx, bIdx);

    const panelState = getBarPanelState(bar, sIdx, bIdx);
    if (!panelState.riff && !panelState.barTime && !panelState.rhythm && !panelState.more) {
      updateBarPanelState(bar, sIdx, bIdx, { more: true });
    }
  };

  const toggleCompactBarInspector = (sectionId: string | null, bar: Bar, sIdx: number, bIdx: number) => {
    const isAlreadyOpen = compactInspectorTarget?.sIdx === sIdx && compactInspectorTarget?.bIdx === bIdx;
    if (isAlreadyOpen) {
      if (shouldUseManualCompactInspector) {
        setCompactInspectorBar(null);
      } else {
        onActiveBarChange?.(null);
      }
      return;
    }

    openCompactBarInspector(sectionId, bar, sIdx, bIdx);
  };

  const renderCompactBarEditorPanel = (
    section: Section,
    sIdx: number,
    bIdx: number,
    options?: {
      isPrimary?: boolean;
      onPromote?: () => void;
    }
  ) => {
    const bar = section.bars[bIdx];
    if (!bar) return null;
    const showsDoubleBar = hasDoubleBarline(section, bIdx);

    if (hasUnmeteredChords(bar)) return <UnmeteredChordsEditor lines={bar.unmeteredChordLines!} language={language} onChange={unmeteredChordLines => updateBar(sIdx,bIdx,{unmeteredChordLines})}/>;

    const isPrimary = options?.isPrimary ?? false;
    const isDenseCompactControls = isPhoneViewport;
    const canMergeSection = sIdx !== 0 && bIdx === 0;
    const canSplitSection = bIdx !== 0;
    const panelState = getBarPanelState(bar, sIdx, bIdx);
    const barBaseKey = barBaseKeys[sIdx]?.[bIdx] || sectionActiveKeys[sIdx] || sectionBaseKeys[sIdx] || song.originalKey;
    const barWrittenKey = barActiveKeys[sIdx]?.[bIdx] || barBaseKey;
    const barDisplayBaseKey = getDisplayKeyForPosition(sIdx, bIdx - 1);
    const barTargetKey = bar.keyChangeTo ? transposeKeyPreservingSpelling(bar.keyChangeTo, globalKeyShift) : undefined;
    const barDisplayKey = barTargetKey ?? getDisplayKeyForPosition(sIdx, bIdx);
    const globalBarNumber = (sectionBarOffsets[sIdx] ?? 0) + section.bars.slice(0,bIdx).filter(bar => !hasUnmeteredChords(bar)).length + 1;
    const compactInspectorTitle = language === 'zh' ? `小節 ${globalBarNumber}` : `Bar ${globalBarNumber}`;
    const compactInspectorSubtitle = [getBarDisplayLabel(bar), bar.annotation].filter(Boolean).join(' · ');

    return (
      <div
        className={`rounded-2xl border p-3 shadow-sm transition-colors ${
          isPrimary
            ? 'border-indigo-200 bg-white'
            : 'border-gray-200 bg-white/95'
        }`}
      >
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <div className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold tracking-[0.08em] ${
                isPrimary
                  ? 'border border-indigo-200 bg-indigo-50 text-indigo-700'
                  : 'border border-gray-200 bg-gray-50 text-gray-600'
              }`}>
                {compactInspectorTitle}
              </div>
              <div className="inline-flex items-center rounded-full border border-gray-200 bg-gray-50 px-2 py-1 text-[11px] font-semibold text-gray-500">
                {song.timeSignatureUnspecified&&!bar.timeSignature?(language==='zh'?'未標':'Unspecified'):getBarTimeSignature(bar)}
              </div>
              <div className={`inline-flex items-center rounded-full border px-2 py-1 text-[11px] font-semibold ${
                barTargetKey
                  ? 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700'
                  : 'border-gray-200 bg-gray-50 text-gray-500'
              }`}>
                {bar.chordKeyUnspecified ? (language==='zh'?'調性未標':'Key unspecified') : barTargetKey ?? barDisplayKey}
              </div>
              {isPrimary ? (
                <div className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700">
                  {language === 'zh' ? '目前' : 'Current'}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={options?.onPromote}
                  className="inline-flex items-center rounded-full border border-gray-200 bg-white px-2 py-1 text-[11px] font-semibold text-gray-500 transition-colors hover:border-indigo-200 hover:text-indigo-700"
                >
                  {language === 'zh' ? '切到這格' : 'Make Current'}
                </button>
              )}
            </div>
            {compactInspectorSubtitle ? (
              <div className="mt-1 truncate text-xs font-medium text-gray-500">{compactInspectorSubtitle}</div>
            ) : null}
          </div>
        </div>

          {isDenseCompactControls ? (
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => duplicateBarAfter(sIdx, bIdx)}
                title={language === 'zh' ? '複製' : 'Copy'}
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2 text-xs font-semibold text-gray-600 transition-colors hover:border-indigo-200 hover:text-indigo-700"
              >
                <Copy size={12} />
              </button>
              {canMergeSection ? (
                <button
                  type="button"
                  onClick={() => mergeSectionToPrevious(sIdx)}
                  title={language === 'zh' ? '併段' : 'Merge Prev'}
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2 text-xs font-semibold text-gray-600 transition-colors hover:border-indigo-200 hover:text-indigo-700"
                >
                  <ArrowUpLeft size={12} />
                </button>
              ) : null}
              {canSplitSection ? (
                <button
                  type="button"
                  onClick={() => splitSectionAtBar(sIdx, bIdx)}
                  title={language === 'zh' ? '分段' : 'Split Here'}
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2 text-xs font-semibold text-gray-600 transition-colors hover:border-indigo-200 hover:text-indigo-700"
                >
                  <ArrowDownRight size={12} />
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  const newBars = section.bars.filter((_, index) => index !== bIdx);
                  clearEditorSelectionState();
                  onActiveBarChange?.(null);
                  updateSection(sIdx, sanitizeSectionJianpuSlurs({ ...section, bars: newBars }, sIdx));
                }}
                title={language === 'zh' ? '刪除' : copy.editor.deleteBar}
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2 text-xs font-semibold text-rose-700 transition-colors hover:border-rose-300 hover:bg-rose-100"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => duplicateBarAfter(sIdx, bIdx)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-600 transition-colors hover:border-indigo-200 hover:text-indigo-700"
              >
                <Copy size={12} />
                <span>{language === 'zh' ? '複製到後方' : 'Copy After'}</span>
              </button>
              <button
                type="button"
                onClick={() => mergeSectionToPrevious(sIdx)}
                disabled={!canMergeSection}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-600 transition-colors hover:border-indigo-200 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowUpRight size={12} />
                <span>{language === 'zh' ? '併到上一段' : 'Merge Prev'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const newBars = section.bars.filter((_, index) => index !== bIdx);
                  clearEditorSelectionState();
                  onActiveBarChange?.(null);
                  updateSection(sIdx, sanitizeSectionJianpuSlurs({ ...section, bars: newBars }, sIdx));
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:border-rose-300 hover:bg-rose-100"
              >
                <Trash2 size={12} />
                <span>{copy.editor.deleteBar}</span>
              </button>
              <button
                type="button"
                onClick={() => splitSectionAtBar(sIdx, bIdx)}
                disabled={!canSplitSection}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-600 transition-colors hover:border-indigo-200 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowDownRight size={12} />
                <span>{language === 'zh' ? '從這裡分段' : 'Split Here'}</span>
              </button>
            </div>
          )}

          <div className="mt-3 grid grid-cols-3 items-center gap-1 sm:grid-cols-6">
            <button
              type="button"
              onClick={() => updateBarPanelState(bar, sIdx, bIdx, { riff: !panelState.riff })}
              title={copy.editor.jianpu}
              className={`h-7 min-w-0 w-full overflow-hidden rounded-md border px-1 transition-colors flex items-center justify-center ${
                panelState.riff
                  ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                  : 'bg-white border-gray-200 text-gray-400 hover:border-indigo-200 hover:text-indigo-600'
              }`}
            >
              <span className="text-[11px] font-bold leading-none">簡譜</span>
            </button>
            <button
              type="button"
              onClick={() => updateBarPanelState(bar, sIdx, bIdx, { rhythm: !panelState.rhythm })}
              title={copy.editor.rhythm}
              className={`h-7 min-w-0 w-full overflow-hidden rounded-md border px-1 transition-colors flex items-center justify-center ${
                panelState.rhythm
                  ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                  : 'bg-white border-gray-200 text-gray-400 hover:border-indigo-200 hover:text-indigo-600'
              }`}
            >
              <span className="text-[11px] font-bold leading-none">節奏</span>
            </button>
            <button
              type="button"
              onClick={() => updateBarPanelState(bar, sIdx, bIdx, { key: !panelState.key })}
              title={language === 'zh' ? '小節轉調' : 'Bar Key'}
              className={`h-7 min-w-0 w-full overflow-hidden rounded-md border px-1 transition-colors flex items-center justify-center ${
                panelState.key
                  ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                  : 'bg-white border-gray-200 text-gray-400 hover:border-indigo-200 hover:text-indigo-600'
              }`}
            >
              <span className="text-[11px] font-bold leading-none">{bar.chordKeyUnspecified ? (language==='zh'?'調性未標':'Key unspecified') : barTargetKey ?? barDisplayKey}</span>
            </button>
            <button
              type="button"
              onClick={() => updateBarPanelState(bar, sIdx, bIdx, { barTime: !panelState.barTime })}
              title={copy.editor.barTime}
              className={`h-7 min-w-0 w-full overflow-hidden rounded-md border px-1 transition-colors flex items-center justify-center ${
                panelState.barTime
                  ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                  : 'bg-white border-gray-200 text-gray-400 hover:border-indigo-200 hover:text-indigo-600'
              }`}
            >
              <span className="text-[11px] font-bold leading-none">
                {song.timeSignatureUnspecified&&!bar.timeSignature?(language==='zh'?'未標':'Unspecified'):getBarTimeSignature(bar)}
              </span>
            </button>
            <button
              type="button"
              onClick={() => updateBarPanelState(bar, sIdx, bIdx, { marks: !panelState.marks })}
              title={copy.editor.marks}
              className={`h-7 min-w-0 w-full overflow-hidden rounded-md border px-1 transition-colors flex items-center justify-center ${
                panelState.marks
                  ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                  : 'bg-white border-gray-200 text-gray-400 hover:border-indigo-200 hover:text-indigo-600'
              }`}
            >
              <span className="text-[11px] font-bold leading-none">{language === 'zh' ? '標註' : 'Mark'}</span>
            </button>
            <button
              type="button"
              onClick={() => updateBarPanelState(bar, sIdx, bIdx, { more: !panelState.more })}
              title={copy.editor.more}
              className={`h-7 min-w-0 w-full overflow-hidden rounded-md border px-1 transition-colors flex items-center justify-center ${
                panelState.more
                  ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                  : 'bg-white border-gray-200 text-gray-400 hover:border-indigo-200 hover:text-indigo-600'
              }`}
            >
              <span className="text-base leading-none">⋯</span>
            </button>
          </div>

          <div className="mt-3 space-y-3">
            {panelState.key && (
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-2">
                <div className="mb-1 text-[10px] font-bold uppercase text-gray-400">
                  {language === 'zh' ? '小節轉調' : 'Bar Key Change'}
                </div>
                <KeyPicker
                  value={barTargetKey ?? null}
                  onChange={(key) => {
                    if (!key) {
                      applyBarKeyChangeFromIndex(sIdx, bIdx);
                      return;
                    }

                    const nextWrittenKey = transposeKeyWithPreference(key, -globalKeyShift, key);
                    applyBarKeyChangeFromIndex(sIdx, bIdx, nextWrittenKey);
                  }}
                  label={copy.key}
                  clearLabel={copy.editor.noKeyChange}
                  originalKey={barDisplayBaseKey}
                  triggerMetaText={barDisplayBaseKey}
                  panelMetaText={bar.chordKeyUnspecified ? (language==='zh'?'目的調未標 · 原譜級數':'Destination unspecified · source degrees') : barTargetKey ? `${barDisplayBaseKey} → ${barDisplayKey}` : barDisplayBaseKey}
                  align="left"
                  buttonClassName="w-full"
                  touchOptimized={isPhoneViewport}
                />
              </div>
            )}

            {panelState.riff && (
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-2">
                <div className="mb-1">
                  <div className="@container flex items-center justify-between gap-1">
                    <label className="block shrink-0 text-[10px] font-bold text-gray-400 uppercase">{copy.editor.jianpuRiff}</label>
                    <div className="flex min-w-0 items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => handleCopyJianpu(sIdx, bIdx)}
                        className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-md border border-gray-200 bg-white px-2 text-gray-500 transition-colors hover:border-indigo-200 hover:text-indigo-600"
                        title={copy.editor.copyJianpu}
                      >
                        <Copy size={12} className="shrink-0" />
                        <span className="hidden whitespace-nowrap text-[11px] font-bold @min-[168px]:inline">{language === 'zh' ? '複製' : 'Copy'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePasteJianpu(sIdx, bIdx)}
                        disabled={copiedJianpu === null}
                        className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-md border border-gray-200 bg-white px-2 text-gray-500 transition-colors hover:border-indigo-200 hover:text-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
                        title={copiedJianpu === null ? copy.editor.copyJianpuFirst : copy.editor.pasteJianpu}
                      >
                        <ArrowDownRight size={12} className="shrink-0" />
                        <span className="hidden whitespace-nowrap text-[11px] font-bold @min-[168px]:inline">{language === 'zh' ? '貼上' : 'Paste'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {(() => {
                  const riffSelected = selection?.type === 'riff' && selection.sIdx === sIdx && selection.bIdx === bIdx;
                  const riffValue = getRiffValue(sIdx, bIdx);
                  const beatTokens = getCanonicalBeatTokens(riffValue, sIdx, bIdx);
                  const beatData = getBeatNoteRanges(riffValue, sIdx, bIdx);
                  const { beatUnits: jianpuBeatUnits } = getJianpuBarTiming(sIdx, bIdx);
                  const activeBeatIndex = getActiveJianpuBeatIndex(sIdx, bIdx, riffValue);
                  const beatRanges = getBeatTokenRanges(riffValue, sIdx, bIdx);
                  const selectedLayoutNote = (() => {
                    if (!riffSelected || !selectedJianpuNote) return null;

                    const beat = beatData.find((entry) => entry.notes.some((note) => (
                      note.start === selectedJianpuNote.start && note.end === selectedJianpuNote.end
                    )));
                    if (!beat) return null;

                    const noteIndex = beat.notes.findIndex((note) => (
                      note.start === selectedJianpuNote.start && note.end === selectedJianpuNote.end
                    ));
                    if (noteIndex === -1) return null;

                    return {
                      tokenIndex: beat.beatIndex,
                      noteIndex
                    };
                  })();
                  const activeInsertBeatIndex = riffSelected && !selectedLayoutNote ? activeBeatIndex : null;
                  const activeInsertPosition = riffSelected && !selectedLayoutNote
                    ? getJianpuInsertSlotInfo(sIdx, bIdx, riffValue, activeBeatIndex, selection.start)
                    : null;
                  const leadingOccupiedSlots = beatData.map((beat) => (
                    Math.max(0, Math.min(jianpuBeatUnits, beat.carryInUnits))
                  ));

                  return (
                    <div
                      className={`relative rounded border bg-white transition-colors ${riffSelected ? 'border-indigo-400 ring-1 ring-indigo-200' : 'border-gray-200 hover:border-indigo-200'}`}
                      onMouseDown={e => e.preventDefault()}
                      onClick={() => {
                        const nextCaret = beatRanges[activeBeatIndex]?.start ?? riffValue.length;
                        setJianpuCursor({ sIdx, bIdx, beatIndex: activeBeatIndex });
                        setRiffCaretSelection(sIdx, bIdx, riffValue, nextCaret);
                      }}
                    >
                      <input
                        id={`editor-s${sIdx}-b${bIdx}-riff`}
                        type="text"
                        value={riffValue}
                        readOnly
                        data-riff-input
                        data-sidx={sIdx}
                        data-bidx={bIdx}
                        lang="en"
                        spellCheck={false}
                        onBlur={clearSelectionIfFocusLeftEditor}
                        onKeyDown={e => handleRiffInputKeyDown(e, sIdx, bIdx)}
                        onPaste={e => e.preventDefault()}
                        onDrop={e => e.preventDefault()}
                        className="absolute inset-0 h-full w-full opacity-0 pointer-events-none"
                        aria-label={`${copy.editor.jianpu} editor for bar ${bIdx + 1}`}
                      />

                      <div className="min-h-[62px] flex items-center justify-center overflow-visible px-3 py-2">
                        <Jianpu
                          tokens={toDisplayBeatTokens(beatTokens, sIdx, bIdx)}
                          renderMode="editor"
                          activeTokenIndex={activeInsertBeatIndex}
                          activeInsertPosition={activeInsertPosition}
                          gridSlotCount={jianpuBeatUnits}
                          leadingOccupiedSlots={leadingOccupiedSlots}
                          activeNote={selectedLayoutNote}
                          color={bar.unisonMark?.enabled ? getAnnotationColorOption(bar.unisonMark.color ?? DEFAULT_UNISON_MARK_COLOR).text : undefined}
                          onTokenClick={(beatIndex, slotIndex) => {
                            const nextCaret = getRiffCaretForBeatSlot(
                              sIdx,
                              bIdx,
                              riffValue,
                              beatIndex,
                              slotIndex
                            );
                            setJianpuCursor({ sIdx, bIdx, beatIndex });
                            setRiffCaretSelection(sIdx, bIdx, riffValue, nextCaret);
                          }}
                          onNoteClick={(beatIndex, noteIndex) => {
                            const note = beatData[beatIndex]?.notes[noteIndex];
                            if (!note) return;
                            setJianpuCursor({ sIdx, bIdx, beatIndex });
                            setRiffSelectionRange(sIdx, bIdx, riffValue, note.start, note.end);
                          }}
                          showPlaceholders
                          className="w-full"
                        />
                      </div>
                    </div>
                  );
                })()}
                <JianpuVoicesEditor voices={bar.riffVoices} timeSignature={song.timeSignatureUnspecified&&!bar.timeSignature?(language==='zh'?'未標':'Unspecified'):getBarTimeSignature(bar)}
                  language={language} onChange={riffVoices => updateBar(sIdx, bIdx, { riffVoices })} />
              </div>
            )}

            {panelState.barTime && (
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-2">
                <TempoChangeControl value={bar} language={language} label={language === 'zh' ? '小節速度' : 'Bar tempo'} onChange={patch => updateBar(sIdx, bIdx, patch)} />
                <div className="mb-2">
                  <label className="mb-1 block text-[10px] font-bold uppercase text-gray-400">{copy.editor.barTimeSignature}</label>
                  {(() => {
                    const barTimeSignatureParts = splitTimeSignatureInput(bar.timeSignature);

                    const updateBarTimeSignature = (numerator: string, denominator: string) => {
                      const newBars = [...section.bars];
                      const value = buildTimeSignatureInput(numerator, denominator);
                      newBars[bIdx] = { ...bar, timeSignature: value || undefined, partialMeasure: value ? bar.partialMeasure : undefined };
                      updateSection(sIdx, { ...section, bars: newBars });
                    };

                    return (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={barTimeSignatureParts.numerator}
                          lang="en"
                          spellCheck={false}
                          onChange={e => updateBarTimeSignature(e.target.value, barTimeSignatureParts.denominator)}
                          placeholder={splitTimeSignatureInput(getBarTimeSignature(bar)).numerator || '4'}
                          className="w-full rounded border border-gray-300 bg-white p-1.5 text-center text-xs outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                        <span className="text-sm font-bold text-gray-400">/</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={barTimeSignatureParts.denominator}
                          lang="en"
                          spellCheck={false}
                          onChange={e => updateBarTimeSignature(barTimeSignatureParts.numerator, e.target.value)}
                          placeholder={splitTimeSignatureInput(getBarTimeSignature(bar)).denominator || '4'}
                          className="w-full rounded border border-gray-300 bg-white p-1.5 text-center text-xs outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                      </div>
                    );
                  })()}
                  <div className="mt-1 text-[10px] text-gray-400">
                    {copy.editor.barTimeHelp}
                  </div>
                  <label className="mt-2 flex items-center gap-2 text-xs text-gray-600">
                    <input type="checkbox" checked={Boolean(bar.partialMeasure)} disabled={!bar.timeSignature}
                      onChange={(event) => updateBar(sIdx, bIdx, { partialMeasure: event.target.checked || undefined })} />
                    {copy.editor.partialMeasure}
                  </label>
                </div>
              </div>
            )}

            {panelState.marks && renderAnnotationMarkControls(bar, sIdx, bIdx)}

            {panelState.rhythm && (
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-2">
                <div className="mb-1.5">
                  <div className="@container flex items-center justify-between gap-1">
                    <label className="block shrink-0 text-[10px] font-bold uppercase text-gray-400">{copy.editor.rhythm}</label>
                    <div className="flex min-w-0 items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => handleCopyRhythm(sIdx, bIdx)}
                        className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-md border border-gray-200 bg-white px-2 text-gray-500 transition-colors hover:border-indigo-200 hover:text-indigo-600"
                        title={copy.editor.copyRhythm}
                      >
                        <Copy size={12} className="shrink-0" />
                        <span className="hidden whitespace-nowrap text-[11px] font-bold @min-[168px]:inline">{language === 'zh' ? '複製' : 'Copy'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePasteRhythm(sIdx, bIdx)}
                        disabled={copiedRhythm === null}
                        className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-md border border-gray-200 bg-white px-2 text-gray-500 transition-colors hover:border-indigo-200 hover:text-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
                        title={copiedRhythm === null ? copy.editor.copyFirst : copy.editor.pasteRhythm}
                      >
                        <ArrowDownRight size={12} className="shrink-0" />
                        <span className="hidden whitespace-nowrap text-[11px] font-bold @min-[168px]:inline">{language === 'zh' ? '貼上' : 'Paste'}</span>
                      </button>
                    </div>
                  </div>
                  {(() => {
                    const effectiveTimeSignature = getBarTimeSignature(bar);
                    const parsedRhythm = parseRhythmNotation(bar.rhythm || '', effectiveTimeSignature);
                    const filledBeats = parsedRhythm.visibleEndUnit / parsedRhythm.beatUnits;
                    const totalBeats = parsedRhythm.barUnits / parsedRhythm.beatUnits;

                    return (
                      <div className={`mt-1 text-right text-[10px] font-bold tabular-nums ${parsedRhythm.invalidTokens.length > 0 || parsedRhythm.overflow ? 'text-red-500' : 'text-gray-400'}`}>
                        {effectiveTimeSignature} · {filledBeats.toFixed(filledBeats % 1 === 0 ? 0 : 1)} / {totalBeats.toFixed(totalBeats % 1 === 0 ? 0 : 1)}
                      </div>
                    );
                  })()}
                </div>

                {(() => {
                  const effectiveTimeSignature = getBarTimeSignature(bar);
                  const parsedRhythm = parseRhythmNotation(bar.rhythm || '', effectiveTimeSignature);
                  const hasVisibleRhythm = parsedRhythm.events.some((event) => !event.isHidden);
                  const rhythmSelected = selection?.type === 'rhythm' && selection.sIdx === sIdx && selection.bIdx === bIdx;
                  const selectedCursorUnit = rhythmSelected ? getSelectedRhythmInsertIndex(selection) : -1;

                  return (
                    <div
                      className={`relative mb-2 rounded border bg-white transition-colors ${rhythmSelected ? 'border-indigo-400 ring-1 ring-indigo-200' : 'border-gray-200 hover:border-indigo-200'}`}
                      onMouseDown={e => e.preventDefault()}
                      onClick={() => focusRhythmEditor(sIdx, bIdx)}
                    >
                      <input
                        id={`editor-s${sIdx}-b${bIdx}-rhythm`}
                        type="text"
                        value={bar.rhythm || ''}
                        readOnly
                        data-rhythm-input
                        data-sidx={sIdx}
                        data-bidx={bIdx}
                        lang="en"
                        spellCheck={false}
                        onFocus={() => {
                          if (!rhythmSelected) {
                            focusRhythmEditor(sIdx, bIdx);
                          }
                        }}
                        onBlur={clearSelectionIfFocusLeftEditor}
                        onKeyDown={(e) => handleRhythmInputKeyDown(e, sIdx, bIdx)}
                        className="absolute inset-0 h-full w-full opacity-0 pointer-events-none"
                        aria-label={`${copy.editor.rhythm} editor for bar ${bIdx + 1}`}
                      />

                      <div className="flex min-h-[44px] items-center justify-center overflow-visible p-1.5">
                        {hasVisibleRhythm || rhythmSelected ? (
                          <RhythmNotation
                            notation={bar.rhythm || ''}
                            timeSignature={effectiveTimeSignature}
                            compact
	                            renderMode="editor"
	                            selectionMode="insert"
	                            selectedInsertIndex={selectedCursorUnit}
	                            tieFromPrevious={getRhythmTieFromPrevious(sIdx, bIdx)}
	                            nextNotationForCrossBar={getNextRhythmNotation(sIdx, bIdx)}
	                            nextTimeSignatureForCrossBar={getNextRhythmTimeSignature(sIdx, bIdx)}
	                            color={bar.rhythmMark ? getAnnotationColorOption(bar.rhythmMark.color ?? DEFAULT_RHYTHM_MARK_COLOR).text : undefined}
	                            onInsertSelect={(cursorUnit) => setRhythmInsertSelection(sIdx, bIdx, bar.rhythm || '', cursorUnit)}
	                          />
                        ) : (
                          <span className="text-[10px] italic text-gray-300">{copy.editor.clickToStartRhythm}</span>
                        )}
                      </div>
                    </div>
                  );
                })()}

                <RhythmVoicesEditor voices={bar.rhythmVoices} timeSignature={song.timeSignatureUnspecified&&!bar.timeSignature?(language==='zh'?'未標':'Unspecified'):getBarTimeSignature(bar)} language={language} onChange={rhythmVoices => {
                  const bars = [...section.bars]; bars[bIdx] = { ...bar, rhythmVoices }; updateSection(sIdx, { ...section, bars });
                }} />
                <div className="mt-1 text-[10px] text-gray-400">
                  {copy.editor.rhythmHelp}
                </div>
              </div>
            )}

            {panelState.more && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div className="min-w-0">
                    <label className="mb-0.5 block truncate text-[10px] font-bold uppercase text-gray-400">{copy.editor.label}</label>
                    <input
                      id={`editor-s${sIdx}-b${bIdx}-label`}
                      type="text"
                      value={getBarDisplayLabel(bar)}
                      lang="en"
                      spellCheck={false}
                      onChange={e => {
                        const newBars = [...section.bars];
                        const val = cleanInput(e.target.value);
                        newBars[bIdx] = { ...bar, label: val || undefined, riffLabel: bar.riffLabel === '' ? '' : undefined, rhythmLabel: bar.rhythmLabel === '' ? '' : undefined };
                        updateSection(sIdx, { ...section, bars: newBars });
                      }}
                      placeholder="e.g. Pno / Dr"
                      className="w-full rounded border border-gray-300 p-1.5 text-xs outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="mb-0.5 block truncate text-[10px] font-bold uppercase text-gray-400">{copy.editor.annotation}</label>
                    <input
                      id={`editor-s${sIdx}-b${bIdx}-annotation`}
                      type="text"
                      value={bar.annotation || ''}
                      lang="en"
                      spellCheck={false}
                      onChange={e => {
                        const newBars = [...section.bars];
                        const val = cleanInput(e.target.value);
                        newBars[bIdx] = { ...bar, annotation: val || undefined };
                        updateSection(sIdx, { ...section, bars: newBars });
                      }}
                      placeholder="e.g. Build"
                      className="w-full rounded border border-gray-300 p-1.5 text-xs outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div className="min-w-0">
                    <label className="mb-0.5 block truncate text-[10px] font-bold uppercase text-gray-400">{copy.editor.leftMarker}</label>
                    <select
                      value={bar.leftMarker || ''}
                      onChange={e => {
                        const value = e.target.value as NavigationMarker | '';
                        const newBars = [...section.bars];
                        newBars[bIdx] = { ...bar, leftMarker: value || undefined };
                        updateSection(sIdx, { ...section, bars: newBars });
                      }}
                      className="min-w-0 w-full rounded border border-gray-300 bg-white p-1.5 text-xs outline-none focus:ring-1 focus:ring-indigo-500"
                    >
                      <option value="">{copy.editor.none}</option>
                      {LEFT_NAVIGATION_MARKER_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>{copy.editor[option.label]}</option>
                      ))}
                    </select>
                  </div>
                  <div className="min-w-0">
                    <label className="mb-0.5 block truncate text-[10px] font-bold uppercase text-gray-400">{copy.editor.rightMarker}</label>
                    <select
                      value={bar.rightMarker || ''}
                      onChange={e => {
                        const value = e.target.value as NavigationMarker | '';
                        const newBars = [...section.bars];
                        newBars[bIdx] = { ...bar, rightMarker: value || undefined };
                        updateSection(sIdx, { ...section, bars: newBars });
                      }}
                      className="min-w-0 w-full rounded border border-gray-300 bg-white p-1.5 text-xs outline-none focus:ring-1 focus:ring-indigo-500"
                    >
                      <option value="">{copy.editor.none}</option>
                      {RIGHT_NAVIGATION_MARKER_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>{copy.editor[option.label]}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="@container flex flex-wrap items-center justify-between gap-x-1 gap-y-2 border-t border-gray-100 pt-2">
                  <div className="flex shrink-0 gap-1">
                    <button
                      onClick={() => {
                        const newBars = [...section.bars];
                        newBars[bIdx] = { ...bar, repeatStart: !bar.repeatStart };
                        updateSection(sIdx, { ...section, bars: newBars });
                      }}
                      className={`flex h-7 w-7 items-center justify-center rounded border transition-colors ${bar.repeatStart ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-gray-300 text-gray-400 hover:border-indigo-300'}`}
                      title={copy.editor.startRepeat}
                    >
                      <span className="text-[10px] font-bold">|:</span>
                    </button>
                    <button
                      onClick={() => {
                        updateBar(sIdx, bIdx, { repeatEnd: !bar.repeatEnd });
                      }}
                      className={`flex h-7 w-7 items-center justify-center rounded border transition-colors ${bar.repeatEnd ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-gray-300 text-gray-400 hover:border-indigo-300'}`}
                      title={copy.editor.endRepeat}
                    >
                      <span className="text-[10px] font-bold">:|</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateBar(sIdx, bIdx, { doubleBarStart: !bar.doubleBarStart })}
                      className={`flex h-7 w-7 items-center justify-center rounded border transition-colors ${bar.doubleBarStart ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-gray-300 text-gray-400 hover:border-indigo-300'}`}
                      title={copy.editor.doubleBarStart}
                      aria-label={copy.editor.doubleBarStart}
                      aria-pressed={Boolean(bar.doubleBarStart)}
                    >
                      <BarlineGlyph /><span className="text-[9px]">{language === 'zh' ? '前' : 'L'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateBar(sIdx, bIdx, { doubleBar: !showsDoubleBar })}
                      className={`flex h-7 w-7 items-center justify-center rounded border transition-colors ${showsDoubleBar ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-gray-300 text-gray-400 hover:border-indigo-300'}`}
                      title={copy.editor.doubleBar}
                      aria-pressed={showsDoubleBar}
                    >
                      <BarlineGlyph />
                    </button>
                    <button
                      onClick={() => {
                        updateBar(sIdx, bIdx, { finalBar: !bar.finalBar });
                      }}
                      className={`flex h-7 w-7 items-center justify-center rounded border transition-colors ${bar.finalBar ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-gray-300 text-gray-400 hover:border-indigo-300'}`}
                      title={copy.editor.finalBar}
                    >
                      <BarlineGlyph final />
                    </button>
                  </div>

                  <div className={`min-w-0 ${isPhoneViewport ? 'grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-1 pt-1' : 'flex w-full items-center gap-1 @min-[238px]:w-auto @min-[238px]:flex-1 @min-[238px]:justify-end'}`}>
                    <span className="shrink-0 text-[10px] font-bold text-gray-400">
                      {isPhoneViewport && language === 'zh' ? '房記' : copy.editor.endShort}
                    </span>
                    <input
                      list={`compact-ending-options-${sIdx}-${bIdx}`}
                      value={bar.ending || ''}
                      onChange={e => {
                        const val = cleanInput(e.target.value).trim();
                        const newBars = [...section.bars];
                        newBars[bIdx] = { ...bar, ending: val || undefined };
                        updateSection(sIdx, { ...section, bars: newBars });
                      }}
                      placeholder="e.g. 1 / 1,2"
                      className={`min-w-0 flex-1 rounded border border-gray-300 bg-white p-1 text-[10px] outline-none focus:ring-1 focus:ring-indigo-500 ${
                        isPhoneViewport ? 'w-full max-w-none' : 'max-w-[96px]'
                      }`}
                    />
                    <datalist id={`compact-ending-options-${sIdx}-${bIdx}`}>
                      <option value="1" />
                      <option value="2" />
                      <option value="3" />
                      <option value="4" />
                      <option value="1,2" />
                    </datalist>
                  </div>
                </div>
              </>
            )}
          </div>
      </div>
    );
  };

  const renderInlineCompactBarInspector = (section: Section, sIdx: number) => {
    const compactEditorState = getCompactEditorState(section, sIdx);
    if (!compactEditorState) return null;

    const pairBarNumbers = compactEditorState.pairIndices.map((index) => (sectionBarOffsets[sIdx] ?? 0) + section.bars.slice(0,index).filter(bar => !hasUnmeteredChords(bar)).length + 1);
    const compactEditorTitle = pairBarNumbers.length > 1
      ? (language === 'zh' ? `編輯小節 ${pairBarNumbers.join(' · ')}` : `Editing Bars ${pairBarNumbers.join(' · ')}`)
      : (language === 'zh' ? `編輯小節 ${pairBarNumbers[0]}` : `Editing Bar ${pairBarNumbers[0]}`);
    const compactEditorHint = pairBarNumbers.length > 1
      ? (language === 'zh' ? '目前小節與相鄰小節' : 'Current bar and neighboring bar')
      : (language === 'zh' ? '單一小節編輯' : 'Single bar editor');

    return (
      <div
        ref={inlineCompactEditorRef}
        key={`compact-inline-editor-${section.id || sIdx}-${compactEditorState.primaryBIdx}`}
        className={`${isCompactBarLayout ? 'col-span-4' : 'col-span-1'} rounded-2xl border border-indigo-200 bg-white/95 p-3 shadow-[0_18px_36px_rgba(99,102,241,0.10)] backdrop-blur-sm`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-bold text-gray-800">{compactEditorTitle}</div>
            <div className="mt-1 text-xs font-medium text-gray-500">{compactEditorHint}</div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (shouldUseManualCompactInspector) {
                setCompactInspectorBar(null);
                return;
              }

              onActiveBarChange?.(null);
            }}
            className="inline-flex items-center rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-500 transition-colors hover:border-gray-300 hover:text-gray-700"
          >
            {language === 'zh' ? '收合' : 'Close'}
          </button>
        </div>

        <div className={`mt-3 grid gap-3 ${isCompactBarLayout && compactEditorState.pairIndices.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {compactEditorState.pairIndices.map((index) => (
            <React.Fragment key={section.bars[index]?.id || `compact-editor-${section.id || sIdx}-${index}`}>
              {renderCompactBarEditorPanel(section, sIdx, index, {
                isPrimary: index === compactEditorState.primaryBIdx,
                onPromote: () => openCompactBarInspector(section.id ?? null, section.bars[index], sIdx, index)
              })}
            </React.Fragment>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div ref={rootRef} data-song-history-input className="relative pb-12">
      {!hideMetadataPanel && (
        <div className="mb-6 flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-gray-800">{copy.editor.editSong}</h2>
        </div>
      )}

      {!hideMetadataPanel && isSetlistMetadataMode ? (
        <div className="mb-8 rounded-xl border border-gray-200 bg-white px-3.5 py-3.5">
          <div className="text-base font-bold text-gray-900">{copy.setlistEditor.songData}</div>
          <p className="mt-1 text-[12px] leading-5 text-gray-500">{copy.setlistEditor.songDataHint}</p>

          <div className="mt-3 grid grid-cols-1 gap-3 xl:grid-cols-2">
            <section className="rounded-lg border border-gray-200 bg-gray-50/70 p-3">
              <div className="text-xs font-bold uppercase tracking-[0.16em] text-gray-500">{copy.setlistEditor.basicInfo}</div>
              <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">{titleField}</div>
                {originalKeyField}
                {tempoField}
                <div className="sm:col-span-2">{timeSignatureField}</div>
              </div>
            </section>

            <section className="rounded-lg border border-gray-200 bg-gray-50/70 p-3">
              <div className="text-xs font-bold uppercase tracking-[0.16em] text-gray-500">{copy.setlistEditor.additionalInfo}</div>
              <div className="mt-2.5 grid grid-cols-1 gap-3">
                {versionField}
                {translatorField}
                {!hideBarNumberControls && <div className="rounded-lg border border-gray-300 bg-white px-3 py-2">{barNumberControls}</div>}
              </div>
            </section>
          </div>
        </div>
      ) : !hideMetadataPanel ? (
        <>
          {/* Metadata */}
          <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {titleField}
            {originalKeyField}
            {tempoField}
            {timeSignatureField}
          </div>

          <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-2">
            {versionField}
            {translatorField}
          </div>

          {/* Display Settings */}
          <div className="mb-8 flex flex-wrap gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            {!hideBarNumberControls && barNumberControls}
          </div>
        </>
      ) : null}

      {/* Section Navigation Bar */}
      <div className="sticky top-0 z-10 -mx-4 mb-5 flex items-center gap-2 border-b border-gray-200 bg-white/80 px-4 py-2.5 shadow-sm backdrop-blur-md sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex-shrink-0 text-[10px] font-bold text-gray-400 uppercase tracking-widest mr-2">{copy.editor.jumpTo}</div>
        {/* Only the chips scroll; the add button stays pinned and visible on the
            right even when there are enough sections to overflow the row. */}
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto no-scrollbar">
        <Reorder.Group
          axis="x"
          values={song.sections}
          onReorder={(newSections) => notifyChange({ ...song, sections: realignSectionsForCurrentOrder(newSections) })}
          className="flex items-center gap-2"
        >
          {song.sections.map((section, idx) => {
            const sectionId = section.id || `section-${idx}`;
            return (
              <SectionNavigationChip
                key={sectionId}
                section={section}
                idx={idx}
                copy={copy}
                sectionId={sectionId}
                isPhoneViewport={isPhoneViewport}
                isActiveSection={activeSectionId === sectionId}
                hideSectionStructureActions={hideSectionStructureActions}
                onNavigate={() => {
                  markActiveSection(sectionId);
                  const el = document.getElementById(`section-${idx}`);
                  if (el) {
                    const scrollRoot = rootRef.current?.closest<HTMLElement>('[data-editor-scroll-root]');
                    const rootRect = scrollRoot?.getBoundingClientRect();
                    el.scrollIntoView({
                      behavior: getNavigationScrollBehavior(el.getBoundingClientRect().top - (rootRect?.top ?? 0), rootRect?.height ?? window.innerHeight),
                      block: 'start'
                    });
                  }
                }}
                onDuplicate={() => duplicateSection(idx)}
                onRemove={() => removeSection(idx)}
              />
            );
          })}
        </Reorder.Group>
        </div>
        {showInlineAddSectionButton && (
          <button
            type="button"
            onClick={addSection}
            className="flex h-[2.375rem] min-w-[2.45rem] flex-shrink-0 items-center justify-center rounded-[1.4rem] border-2 border-dashed border-gray-300 bg-white px-2 text-gray-400 transition-colors hover:border-indigo-300 hover:text-indigo-600"
            title={copy.editor.addNewSection}
          >
            <Plus size={16} />
          </button>
        )}
      </div>

      <div className="mb-6">
        {pickupBar ? (
          <div
            className="max-w-[22rem]"
          >
            <div
              id="editor-pickup"
              ref={node => setBarRef(pickupBar.id, node)}
              onMouseDownCapture={() => {
                markActiveSection(song.sections[0]?.id ?? null);
                markActiveBar(PICKUP_SECTION_INDEX, PICKUP_BAR_INDEX);
              }}
              onFocusCapture={() => {
                markActiveSection(song.sections[0]?.id ?? null);
                markActiveBar(PICKUP_SECTION_INDEX, PICKUP_BAR_INDEX);
              }}
              className={`rounded-lg border p-3 shadow-sm transition-colors ${
                isPickupActive
                  ? 'bg-white border-emerald-300'
                  : 'bg-emerald-50/35 border-emerald-200 hover:border-emerald-300'
              }`}
              style={isPickupActive ? { boxShadow: '0 0 0 2px rgba(16,185,129,0.18), 0 14px 26px rgba(16,185,129,0.14)' } : undefined}
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-700">
                  {copy.editor.pickupBar}
                </div>
                <button
                  type="button"
                  onClick={removePickupMeasure}
                  className="p-1 text-gray-300 transition-colors hover:text-red-500"
                  title={copy.editor.removePickupBar}
                  aria-label={copy.editor.removePickupBar}
                >
                  <Trash2 size={14} />
                </button>
              </div>

              <div className="mb-3 space-y-2">
                <label className="flex items-center justify-between gap-2 text-xs font-semibold text-emerald-800">
                  <span>{language === 'zh' ? '弱起長度（♩ = 1 拍）' : 'Pickup length (♩ = 1 beat)'}</span>
                  <select
                    aria-label={language === 'zh' ? '弱起長度' : 'Pickup length'}
                    value={song.pickup?.timeSignature ?? 'legacy'}
                    onChange={event => changePickupDuration(event.target.value)}
                    className="min-h-9 rounded-md border border-emerald-200 bg-white px-2 text-sm text-gray-800"
                  >
                    {!song.pickup?.timeSignature && <option value="legacy" disabled>{language === 'zh' ? '原有拍格' : 'Original grid'}</option>}
                    {song.pickup?.timeSignature && !pickupDurationOptions.some(option => option.meter === song.pickup?.timeSignature) && (
                      <option value={song.pickup.timeSignature}>{parseTimeSignature(song.pickup.timeSignature).barUnits / 4} {language === 'zh' ? '拍' : 'beats'}</option>
                    )}
                    {pickupDurationOptions.map(option => <option key={option.meter} value={option.meter}
                      disabled={Boolean(song.pickup && !resizePickup(song.pickup, song.timeSignature, option.meter))}>
                      {option.units / 4} {language === 'zh' ? '拍' : 'beats'}
                    </option>)}
                  </select>
                </label>
                <p className="text-[11px] leading-relaxed text-gray-500">{copy.editor.pickupBarHint}</p>
                {pickupPasteError && <p role="alert" className="text-xs text-amber-700">{language === 'zh' ? '這段內容超出弱起長度或含無法轉換的記法，請調整後再貼上。' : 'This passage exceeds the pickup length or cannot be converted. Adjust it before pasting.'}</p>}
                <p className="text-[10px] text-gray-400">{language === 'zh' ? '無法縮短時，請先移除超出長度的音符。' : 'Remove notes beyond the new length before shortening.'}</p>
              </div>

              <div className="space-y-3">
                {(() => {
                  const sIdx = PICKUP_SECTION_INDEX;
                  const bIdx = PICKUP_BAR_INDEX;
                  const riffSelected = selection?.type === 'riff' && selection.sIdx === sIdx && selection.bIdx === bIdx;
                  const riffValue = getRiffValue(sIdx, bIdx);
                  const beatTokens = getCanonicalBeatTokens(riffValue, sIdx, bIdx);
                  const beatData = getBeatNoteRanges(riffValue, sIdx, bIdx);
                  const { beatUnits: jianpuBeatUnits } = getJianpuBarTiming(sIdx, bIdx);
                  const activeBeatIndex = getActiveJianpuBeatIndex(sIdx, bIdx, riffValue);
                  const beatRanges = getBeatTokenRanges(riffValue, sIdx, bIdx);
                  const selectedPickupNote = getSelectedJianpuNote(riffSelected ? selection : null, riffValue);
                  const selectedLayoutNote = (() => {
                    if (!riffSelected || !selectedPickupNote) return null;
                    const beat = beatData.find((entry) => entry.notes.some((note) => note.start === selectedPickupNote.start && note.end === selectedPickupNote.end));
                    if (!beat) return null;
                    const noteIndex = beat.notes.findIndex((note) => note.start === selectedPickupNote.start && note.end === selectedPickupNote.end);
                    if (noteIndex === -1) return null;
                    return { tokenIndex: beat.beatIndex, noteIndex };
                  })();
                  const activeInsertBeatIndex = riffSelected && !selectedLayoutNote ? activeBeatIndex : null;
                  const activeInsertPosition = riffSelected && !selectedLayoutNote
                    ? getJianpuInsertSlotInfo(sIdx, bIdx, riffValue, activeBeatIndex, selection.start)
                    : null;
                  const leadingOccupiedSlots = beatData.map((beat) => Math.max(0, Math.min(jianpuBeatUnits, beat.carryInUnits)));

                  return (
                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label className="block text-[10px] font-bold uppercase text-gray-400">{copy.editor.jianpuRiff}</label>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyJianpu(sIdx, bIdx)}
                            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 text-gray-500 transition-colors hover:border-indigo-200 hover:text-indigo-600"
                            title={copy.editor.copyJianpu}
                          >
                            <Copy size={12} />
                            <span className="whitespace-nowrap text-[11px] font-bold">{language === 'zh' ? '複製' : 'Copy'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePasteJianpu(sIdx, bIdx)}
                            disabled={copiedJianpu === null}
                            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 text-gray-500 transition-colors hover:border-indigo-200 hover:text-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
                            title={copiedJianpu === null ? copy.editor.copyJianpuFirst : copy.editor.pasteJianpu}
                          >
                            <ArrowDownRight size={12} />
                            <span className="whitespace-nowrap text-[11px] font-bold">{language === 'zh' ? '貼上' : 'Paste'}</span>
                          </button>
                        </div>
                      </div>
                      <div
                        className={`relative rounded border bg-white transition-colors ${riffSelected ? 'border-indigo-400 ring-1 ring-indigo-200' : 'border-gray-200 hover:border-indigo-200'}`}
                        onMouseDown={e => e.preventDefault()}
                        onClick={() => {
                          const nextCaret = beatRanges[activeBeatIndex]?.start ?? riffValue.length;
                          setJianpuCursor({ sIdx, bIdx, beatIndex: activeBeatIndex });
                          setRiffCaretSelection(sIdx, bIdx, riffValue, nextCaret);
                        }}
                      >
                        <input
                          id="editor-pickup-riff"
                          type="text"
                          value={riffValue}
                          readOnly
                          data-riff-input
                          data-sidx={sIdx}
                          data-bidx={bIdx}
                          lang="en"
                          spellCheck={false}
                          onBlur={clearSelectionIfFocusLeftEditor}
                          onKeyDown={e => handleRiffInputKeyDown(e, sIdx, bIdx)}
                          onPaste={e => e.preventDefault()}
                          onDrop={e => e.preventDefault()}
                          className="absolute inset-0 h-full w-full opacity-0 pointer-events-none"
                          aria-label={`${copy.editor.jianpu} editor for pickup bar`}
                        />
                        <div className="min-h-[62px] px-3 py-2 flex items-center justify-center overflow-visible">
                          <Jianpu
                            tokens={toDisplayBeatTokens(beatTokens, sIdx, bIdx)}
                            renderMode="editor"
                            timeSignature={pickupTimeSignature}
                            pickupParentTimeSignature={pickupParentTimeSignature}
                            literalDurations={Boolean(song.pickup?.timeSignature)}
                            activeTokenIndex={activeInsertBeatIndex}
                            activeInsertPosition={activeInsertPosition}
                            gridSlotCount={jianpuBeatUnits}
                            leadingOccupiedSlots={leadingOccupiedSlots}
                            activeNote={selectedLayoutNote}
                            onTokenClick={(beatIndex, slotIndex) => {
                              const nextCaret = getRiffCaretForBeatSlot(sIdx, bIdx, riffValue, beatIndex, slotIndex);
                              setJianpuCursor({ sIdx, bIdx, beatIndex });
                              setRiffCaretSelection(sIdx, bIdx, riffValue, nextCaret);
                            }}
                            onNoteClick={(beatIndex, noteIndex) => {
                              const note = beatData[beatIndex]?.notes[noteIndex];
                              if (!note) return;
                              setJianpuCursor({ sIdx, bIdx, beatIndex });
                              setRiffSelectionRange(sIdx, bIdx, riffValue, note.start, note.end);
                            }}
                            showPlaceholders
                            className="w-full"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })()}

                <JianpuVoicesEditor voices={pickupBar.riffVoices} timeSignature={pickupTimeSignature} pickupParentTimeSignature={pickupParentTimeSignature}
                  literalDurations={Boolean(song.pickup?.timeSignature)}
                  language={language} onChange={riffVoices => updateBar(PICKUP_SECTION_INDEX, PICKUP_BAR_INDEX, { riffVoices })} />

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label className="block text-[10px] font-bold uppercase text-gray-400">{copy.editor.rhythm}</label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopyRhythm(PICKUP_SECTION_INDEX, PICKUP_BAR_INDEX)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 text-gray-500 transition-colors hover:border-indigo-200 hover:text-indigo-600"
                        title={copy.editor.copyRhythm}
                      >
                        <Copy size={12} />
                        <span className="whitespace-nowrap text-[11px] font-bold">{language === 'zh' ? '複製' : 'Copy'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePasteRhythm(PICKUP_SECTION_INDEX, PICKUP_BAR_INDEX)}
                        disabled={copiedRhythm === null}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 text-gray-500 transition-colors hover:border-indigo-200 hover:text-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
                        title={copiedRhythm === null ? copy.editor.copyFirst : copy.editor.pasteRhythm}
                      >
                        <ArrowDownRight size={12} />
                        <span className="whitespace-nowrap text-[11px] font-bold">{language === 'zh' ? '貼上' : 'Paste'}</span>
                      </button>
                    </div>
                  </div>
                  <div
                    className={`relative mb-2 rounded border bg-white transition-colors ${selection?.type === 'rhythm' && selection.sIdx === PICKUP_SECTION_INDEX && selection.bIdx === PICKUP_BAR_INDEX ? 'border-indigo-400 ring-1 ring-indigo-200' : 'border-gray-200 hover:border-indigo-200'}`}
                    onMouseDown={e => e.preventDefault()}
                    onClick={() => focusRhythmEditor(PICKUP_SECTION_INDEX, PICKUP_BAR_INDEX)}
                  >
                    <input
                      id="editor-pickup-rhythm"
                      type="text"
                      value={pickupBar.rhythm || ''}
                      readOnly
                      data-rhythm-input
                      data-sidx={PICKUP_SECTION_INDEX}
                      data-bidx={PICKUP_BAR_INDEX}
                      lang="en"
                      spellCheck={false}
                      onFocus={() => {
                        if (!(selection?.type === 'rhythm' && selection.sIdx === PICKUP_SECTION_INDEX && selection.bIdx === PICKUP_BAR_INDEX)) {
                          focusRhythmEditor(PICKUP_SECTION_INDEX, PICKUP_BAR_INDEX);
                        }
                      }}
                      onBlur={clearSelectionIfFocusLeftEditor}
                      onKeyDown={e => handleRhythmInputKeyDown(e, PICKUP_SECTION_INDEX, PICKUP_BAR_INDEX)}
                      className="absolute inset-0 h-full w-full opacity-0 pointer-events-none"
                      aria-label={`${copy.editor.rhythm} editor for pickup bar`}
                    />
                    <div className="min-h-[44px] p-1.5 flex items-center justify-center overflow-visible">
                      {pickupBar.rhythm || (selection?.type === 'rhythm' && selection.sIdx === PICKUP_SECTION_INDEX && selection.bIdx === PICKUP_BAR_INDEX) ? (
                        <RhythmNotation
                          notation={pickupBar.rhythm || ''}
                          timeSignature={pickupTimeSignature}
                          compact
	                          renderMode="editor"
	                          selectionMode="insert"
	                          selectedInsertIndex={selection?.type === 'rhythm' && selection.sIdx === PICKUP_SECTION_INDEX && selection.bIdx === PICKUP_BAR_INDEX ? getSelectedRhythmInsertIndex(selection) : -1}
	                          tieFromPrevious={false}
	                          onInsertSelect={(cursorUnit) => setRhythmInsertSelection(PICKUP_SECTION_INDEX, PICKUP_BAR_INDEX, pickupBar.rhythm || '', cursorUnit)}
	                        />
                      ) : (
                        <span className="text-[10px] italic text-gray-300">{copy.editor.clickToStartRhythm}</span>
                      )}
                    </div>
                  </div>

                </div>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={addPickupMeasure}
            className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-700 transition-colors hover:border-emerald-300 hover:bg-emerald-100/70"
          >
            <Plus size={16} />
            <span>{copy.editor.addPickupBar}</span>
          </button>
        )}
      </div>

      {/* Sections */}
      {song.sections.length > 0 && (
        <div className="mb-3 flex flex-wrap justify-end gap-2">
          <button type="button" aria-pressed={allSectionsCollapsed} onClick={() => {
            clearEditorSelectionState();
            setCompactInspectorBar(null);
            setCollapsedSectionIds(new Set(song.sections.map((section, index) => section.id || `section-${index}`)));
          }} className={sectionViewButtonClass}>
            {language === 'zh' ? '全部收合' : 'Collapse all'}
          </button>
          <button type="button" aria-pressed={allSectionsChordOnly} onClick={() => {
            clearEditorSelectionState();
            setCompactInspectorBar(null);
            setChordOnlySectionIds(new Set(song.sections.map((section, index) => section.id || `section-${index}`)));
            setCollapsedSectionIds(new Set());
          }} className={sectionViewButtonClass}>
            {language === 'zh' ? '只看和弦' : 'Chords only'}
          </button>
          <button type="button" aria-pressed={allSectionsFull} onClick={() => {
            setChordOnlySectionIds(new Set());
            setCollapsedSectionIds(new Set());
          }}
            className={sectionViewButtonClass}>
            {language === 'zh' ? '全部展開' : 'Expand all'}
          </button>
        </div>
      )}
      <LayoutGroup id="song-editor-bars">
      <div className="space-y-5">
        {song.sections.map((section, sIdx) => {
          const colors = getSectionColor(section.title, true);
          const sectionId = section.id || `section-${sIdx}`;
          const isSectionCollapsed = collapsedSectionIds.has(sectionId);
          const isChordOnly = chordOnlySectionIds.has(sectionId);
          const sectionContentId = `${sectionContentIdPrefix}-${sectionId}-content`;
          const sectionStartKey = sectionBaseKeys[sIdx] || song.originalKey;
          const sectionWrittenKey = sectionActiveKeys[sIdx] || sectionStartKey;
          const sectionDisplayBaseKey = displayKeyStates.sectionBaseKeys[sIdx] ?? song.currentKey;
          const sectionTargetKey = section.keyChangeTo ? transposeKeyPreservingSpelling(section.keyChangeTo, globalKeyShift) : undefined;
          const sectionDisplayKey = sectionTargetKey ?? getDisplayKeyForPosition(sIdx);
          const isActiveSection = activeSectionId === sectionId;
          const accentHighlight = getAccentHighlight(colors.accent);
          const hasSectionTitleLineBreak = section.title.includes('\n');
          const sectionTitleSuggestions = hasSectionTitleLineBreak ? [] : getSectionTitleSuggestions(section.title);
          const isSectionTitleSuggestionsOpen = sectionTitleSuggestionState.sectionId === sectionId && sectionTitleSuggestions.length > 0;
          const highlightedSuggestionIndex = isSectionTitleSuggestionsOpen
            ? Math.min(sectionTitleSuggestionState.highlightedIndex, sectionTitleSuggestions.length - 1)
            : -1;
          const compactEditorState = getCompactEditorState(section, sIdx);
          return (
            <div
              key={section.id || sIdx}
              id={`section-${sIdx}`}
              ref={node => setSectionRef(sectionId, node)}
              onMouseDownCapture={() => markActiveSection(sectionId)}
              onFocusCapture={() => markActiveSection(sectionId)}
              className={`${colors.bg} border ${colors.border} rounded-xl p-3.5 shadow-sm scroll-mt-20`}
              style={isActiveSection ? { boxShadow: `0 0 0 2px ${accentHighlight.ring}, 0 16px 32px ${accentHighlight.glow}` } : undefined}
            >
              <div className={`${isSectionCollapsed ? '' : 'mb-4'} flex flex-col justify-between gap-3 sm:flex-row sm:items-start`}>
                <div className="flex items-start gap-3 flex-1">
                  <button
                    type="button"
                    aria-expanded={!isSectionCollapsed}
                    aria-controls={sectionContentId}
                    aria-label={`${language === 'zh' ? (isSectionCollapsed ? '展開段落' : '收合段落') : (isSectionCollapsed ? 'Expand section' : 'Collapse section')} ${section.title || sIdx + 1}`}
                    onClick={() => toggleSectionCollapsed(sectionId, sIdx)}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 shadow-sm transition-colors hover:bg-gray-50 hover:text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <ChevronDown size={18} className={`transition-transform ${isSectionCollapsed ? '-rotate-90' : ''}`} />
                  </button>
                  <div className="flex flex-col rounded-lg border border-gray-200 bg-white p-0.5 shadow-sm">
                    <button onClick={() => moveSection(sIdx, -1)} disabled={sIdx === 0} className={`p-1 text-gray-400 hover:text-${colors.accent}-600 disabled:opacity-30 transition-colors`}><ChevronUp size={14} /></button>
                    <button onClick={() => moveSection(sIdx, 1)} disabled={sIdx === song.sections.length - 1} className={`p-1 text-gray-400 hover:text-${colors.accent}-600 disabled:opacity-30 transition-colors`}><ChevronDown size={14} /></button>
                  </div>
                  <div className="relative flex-1 sm:flex-none sm:w-60">
                    <textarea
                      id={`editor-section-${sIdx}-title`}
                      ref={(node) => setSectionTitleRef(sectionId, node)}
                      value={section.title}
                      rows={1}
                      onChange={e => {
                        const nextTitle = e.target.value;
                        updateSection(sIdx, { ...section, title: nextTitle });
                        resizeSectionTitleTextarea(e.currentTarget);

                        if (nextTitle.includes('\n')) {
                          closeSectionTitleSuggestions(sectionId);
                          return;
                        }

                        const nextSuggestions = getSectionTitleSuggestions(nextTitle);
                        if (nextSuggestions.length > 0 && nextTitle.trim()) {
                          setSectionTitleSuggestionState({
                            sectionId,
                            highlightedIndex: 0,
                            manuallyOpened: false
                          });
                        } else {
                          closeSectionTitleSuggestions(sectionId);
                        }
                      }}
                      onInput={e => resizeSectionTitleTextarea(e.currentTarget)}
                      onFocus={e => {
                        resizeSectionTitleTextarea(e.currentTarget);
                        if (!section.title.includes('\n') && section.title.trim() && sectionTitleSuggestions.length > 0) {
                          openSectionTitleSuggestions(sectionId, false);
                        }
                      }}
                      onBlur={e => {
                        const formattedTitle = formatSectionTitleCase(e.target.value);
                        if (formattedTitle !== section.title) {
                          updateSection(sIdx, { ...section, title: formattedTitle });
                        }
                        resizeSectionTitleTextarea(e.currentTarget);
                        window.setTimeout(() => closeSectionTitleSuggestions(sectionId), 0);
                      }}
                      onKeyDown={e => {
                        if (hasSectionTitleLineBreak) {
                          return;
                        }

                        if (e.key === 'ArrowDown' && sectionTitleSuggestions.length > 0) {
                          e.preventDefault();
                          setSectionTitleSuggestionState((current) => ({
                            sectionId,
                            highlightedIndex: current.sectionId === sectionId
                              ? Math.min(current.highlightedIndex + 1, sectionTitleSuggestions.length - 1)
                              : 0,
                            manuallyOpened: current.sectionId === sectionId ? current.manuallyOpened : false
                          }));
                          return;
                        }

                        if (e.key === 'ArrowUp' && sectionTitleSuggestions.length > 0) {
                          e.preventDefault();
                          setSectionTitleSuggestionState((current) => ({
                            sectionId,
                            highlightedIndex: current.sectionId === sectionId
                              ? Math.max(current.highlightedIndex - 1, 0)
                              : Math.max(sectionTitleSuggestions.length - 1, 0),
                            manuallyOpened: current.sectionId === sectionId ? current.manuallyOpened : false
                          }));
                          return;
                        }

                        if (e.key === 'Enter' && isSectionTitleSuggestionsOpen && highlightedSuggestionIndex >= 0 && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) {
                          e.preventDefault();
                          applySectionTitleSuggestion(sIdx, section, sectionTitleSuggestions[highlightedSuggestionIndex]);
                          return;
                        }

                        if (e.key === 'Tab' && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) {
                          e.preventDefault();
                          const formattedTitle = formatSectionTitleCase(e.currentTarget.value);
                          if (formattedTitle !== section.title) {
                            updateSection(sIdx, { ...section, title: formattedTitle });
                          }
                          closeSectionTitleSuggestions(sectionId);
                          focusFirstChordInputInSection(sIdx);
                          return;
                        }

                        if (e.key === 'Escape' && isSectionTitleSuggestionsOpen) {
                          e.preventDefault();
                          closeSectionTitleSuggestions(sectionId);
                        }
                      }}
                      onMouseDown={e => e.stopPropagation()}
                      onClick={e => e.stopPropagation()}
                      placeholder={copy.editor.sectionTitle}
                      className={`flex-1 w-full resize-none overflow-hidden rounded-lg border border-gray-300 bg-white px-3 py-2 pr-10 text-lg font-bold leading-tight outline-none shadow-sm focus:ring-2 focus:ring-${colors.accent}-500`}
                    />
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (sectionTitleSuggestions.length === 0 && !section.title.trim()) {
                          setSectionTitleSuggestionState({
                            sectionId,
                            highlightedIndex: 0,
                            manuallyOpened: true
                          });
                          return;
                        }

                        if (isSectionTitleSuggestionsOpen) {
                          closeSectionTitleSuggestions(sectionId);
                        } else {
                          setSectionTitleSuggestionState({
                            sectionId,
                            highlightedIndex: 0,
                            manuallyOpened: true
                          });
                          sectionTitleRefs.current.get(sectionId)?.focus();
                        }
                      }}
                      className={`absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-md border border-gray-200 bg-white text-gray-500 transition-colors hover:border-${colors.accent}-200 hover:text-${colors.accent}-600`}
                      title={copy.editor.sectionTitle}
                    >
                      <ChevronDown size={14} className={`transition-transform ${isSectionTitleSuggestionsOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {isSectionTitleSuggestionsOpen && (
                      <div className="absolute left-0 right-0 top-full z-30 mt-2 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl">
                        <div className="max-h-60 overflow-y-auto p-1.5">
                          {sectionTitleSuggestions.map((suggestion, suggestionIndex) => {
                            const isHighlightedSuggestion = suggestionIndex === highlightedSuggestionIndex;
                            return (
                              <button
                                key={suggestion}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  applySectionTitleSuggestion(sIdx, section, suggestion);
                                }}
                                className={`flex w-full items-center rounded-lg px-3 py-2 text-left text-sm font-semibold transition-colors ${
                                  isHighlightedSuggestion
                                    ? `${colors.bg} ${colors.text}`
                                    : 'text-gray-700 hover:bg-gray-50'
                                }`}
                              >
                                {suggestion}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              <div className="flex w-full flex-wrap items-center justify-end gap-2 self-stretch sm:w-auto sm:self-auto">
                <div className="flex w-20 flex-col gap-1">
                  <label
                    htmlFor={`section-${sIdx}-bar-count`}
                    className="text-[9px] font-bold uppercase tracking-[0.14em] text-gray-400"
                  >
                    {language === 'zh' ? '小節數' : 'Bars'}
                  </label>
                  {section.bars.some(hasUnmeteredChords) ? <div className="text-xs font-semibold text-amber-700" aria-label={language === 'zh' ? '小節與未定拍位段落數' : 'Measures and unmeasured blocks'}>
                    {language === 'zh'
                      ? `${section.bars.filter(bar => !hasUnmeteredChords(bar)).length} 小節；${section.bars.filter(hasUnmeteredChords).length} 段拍位待核`
                      : `${section.bars.filter(bar => !hasUnmeteredChords(bar)).length} measures; ${section.bars.filter(hasUnmeteredChords).length} unmeasured blocks`}
                  </div> : <input
                    id={`section-${sIdx}-bar-count`}
                    type="number"
                    inputMode="numeric"
                    min={MIN_SECTION_BAR_COUNT}
                    max={MAX_SECTION_BAR_COUNT}
                    step={1}
                    value={section.bars.length}
                    onChange={(event) => {
                      if (!event.target.value) return;
                      setSectionBarCount(sIdx, Number(event.target.value));
                    }}
                    onFocus={(event) => event.currentTarget.select()}
                    className="h-9 w-full rounded-lg border border-gray-300 bg-white px-2 text-center text-sm font-bold tabular-nums text-gray-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                  />}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-1 sm:min-w-[132px] sm:flex-none">
                  <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-gray-400">
                    {copy.editor.changeKeyAfterSection}
                  </div>
                  <KeyPicker
                    value={sectionTargetKey ?? null}
                    onChange={(key) => {
                      if (!key) {
                        applySectionKeyChangeFromIndex(sIdx);
                        return;
                      }

                      const nextWrittenKey = transposeKeyWithPreference(key, -globalKeyShift, key);
                      applySectionKeyChangeFromIndex(sIdx, nextWrittenKey);
                    }}
                    label={copy.key}
                    clearLabel={copy.editor.noKeyChange}
                    originalKey={sectionDisplayBaseKey}
                    triggerMetaText={sectionDisplayBaseKey}
                    panelMetaText={sectionTargetKey ? `${sectionDisplayBaseKey} → ${sectionDisplayKey}` : sectionDisplayBaseKey}
                    align="right"
                    buttonClassName="w-full"
                  />
                </div>
                <TempoChangeControl value={section} language={language} label={language === 'zh' ? '段落速度' : 'Section tempo'} onChange={patch => onChange({ ...song, sections: song.sections.map((candidate, index) => index === sIdx ? { ...candidate, ...patch } : candidate) })} />
                <button
                  onClick={() => duplicateSection(sIdx)}
                  className="text-indigo-500 hover:text-indigo-700 p-2 rounded hover:bg-indigo-50 transition-colors"
                  title={copy.editor.duplicateSection}
                >
                  <Copy size={18} />
                </button>
                <button
                  onClick={() => removeSection(sIdx)}
                  className="text-red-500 hover:text-red-700 p-2 rounded hover:bg-red-50 transition-colors"
                  title={copy.editor.removeSection}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>

            {/* Bars Grid */}
            {!isSectionCollapsed && (
            <div
              id={sectionContentId}
              className={isChordOnly ? 'grid grid-cols-2 gap-2.5 sm:grid-cols-4' : barGridClassName}
            >
              {section.bars.map((bar, bIdx) => (
                (() => {
                  const showsDoubleBar = hasDoubleBarline(section, bIdx);
                  if (hasUnmeteredChords(bar)) return <div key={bar.id || bIdx} className="col-span-full rounded-xl border border-slate-200 bg-white p-3"><UnmeteredChordsEditor lines={bar.unmeteredChordLines!} language={language} onChange={unmeteredChordLines => updateBar(sIdx,bIdx,{unmeteredChordLines})}/></div>;
                  const isActiveBar = activeBar?.sIdx === sIdx && activeBar?.bIdx === bIdx;
                  const isCopiedHighlight = copiedBarHighlight?.sIdx === sIdx && copiedBarHighlight?.bIdx === bIdx;
                  const isDragBeforeTarget = dragOverTarget === `bar-before-${sIdx}-${bIdx}`;
                  const isDragAfterTarget = dragOverTarget === `bar-after-${sIdx}-${bIdx}`;
                  const isDragTarget = isDragBeforeTarget || isDragAfterTarget;
                  const panelState = getBarPanelState(bar, sIdx, bIdx);
                  const barBaseKey = barBaseKeys[sIdx]?.[bIdx] || sectionWrittenKey || sectionStartKey || song.originalKey;
                  const barWrittenKey = barActiveKeys[sIdx]?.[bIdx] || barBaseKey;
                  const barDisplayBaseKey = getDisplayKeyForPosition(sIdx, bIdx - 1);
                  const barTargetKey = bar.keyChangeTo ? transposeKeyPreservingSpelling(bar.keyChangeTo, globalKeyShift) : undefined;
                  const barDisplayKey = barTargetKey ?? getDisplayKeyForPosition(sIdx, bIdx);
                  const globalBarNumber = (sectionBarOffsets[sIdx] ?? 0) + section.bars.slice(0,bIdx).filter(bar => !hasUnmeteredChords(bar)).length + 1;

                  if (isSpaceConstrainedBarLayout || isChordOnly) {
                    const compactSummary = [getBarDisplayLabel(bar), bar.annotation].filter(Boolean).join(' · ');
                    const shouldRenderInlineCompactEditor = !isChordOnly && compactEditorState?.anchorBarIndex === bIdx;

                    return (
                      <React.Fragment key={`compact-fragment-${bar.id || `${sIdx}-${bIdx}`}`}>
                        <motion.div
                          id={`editor-bar-${sIdx}-b${bIdx}`}
                          ref={node => setBarRef(bar.id, node)}
                          onMouseDownCapture={() => markActiveBar(sIdx, bIdx)}
                          onFocusCapture={() => {
                            if (shouldUseManualCompactInspector || isChordOnly) {
                              markActiveBar(sIdx, bIdx);
                              return;
                            }

                            openCompactBarInspector(section.id ?? null, bar, sIdx, bIdx);
                          }}
                          onClick={() => {
                            if (!shouldUseManualCompactInspector && !isChordOnly) {
                              openCompactBarInspector(section.id ?? null, bar, sIdx, bIdx);
                            }
                          }}
                          onDragOver={e => {
                            if (e.dataTransfer.types.includes('application/x-chordmaster-bar')) {
                              e.preventDefault();
                              e.dataTransfer.dropEffect = 'move';
                              const insertPosition = getBarInsertPosition(e);
                              setDragOverTarget(`bar-${insertPosition}-${sIdx}-${bIdx}`);
                            }
                          }}
                          onDragLeave={() => {
                            setDragOverTarget(current => (
                              current === `bar-before-${sIdx}-${bIdx}` || current === `bar-after-${sIdx}-${bIdx}`
                            ) ? null : current);
                          }}
                          onDrop={e => handleBarDrop(e, sIdx, bIdx)}
                          className={`group relative min-w-0 rounded-2xl border bg-white p-2 shadow-sm transition-colors ${
                            isCopiedHighlight
                              ? 'border-amber-400 bg-amber-50 ring-2 ring-amber-200 shadow-amber-100/80'
                              : isActiveBar
                                  ? colors.border
                                  : isDragTarget
                                    ? 'border-indigo-300 shadow-[0_0_0_2px_rgba(99,102,241,0.12)]'
                                    : 'border-gray-200 hover:border-indigo-300'
                          }`}
                          style={isActiveBar && !isCopiedHighlight ? { boxShadow: `0 0 0 2px ${accentHighlight.barRing}, 0 14px 26px ${accentHighlight.barGlow}` } : undefined}
                        >
                        {isDragBeforeTarget && (
                          <div className="absolute inset-y-2 -left-[3px] z-30 w-[4px] rounded-full bg-indigo-500 shadow-[0_0_0_3px_rgba(99,102,241,0.15)] pointer-events-none" />
                        )}
                        {isDragAfterTarget && (
                          <div className="absolute inset-y-2 -right-[3px] z-30 w-[4px] rounded-full bg-indigo-500 shadow-[0_0_0_3px_rgba(99,102,241,0.15)] pointer-events-none" />
                        )}

                        <div className="mb-2 flex items-start justify-between gap-1.5">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <div className="inline-flex min-w-[1.75rem] items-center justify-center rounded-md border border-gray-100 bg-gray-50 px-1.5 py-0.5 text-[9px] font-semibold leading-none tabular-nums text-gray-400">
                                {globalBarNumber}
                              </div>
                              {!isChordOnly && <>
                              <div className="inline-flex items-center rounded-md border border-indigo-100 bg-indigo-50 px-1.5 py-0.5 text-[9px] font-semibold leading-none text-indigo-600">
                                {song.timeSignatureUnspecified&&!bar.timeSignature?(language==='zh'?'未標':'Unspecified'):getBarTimeSignature(bar)}
                              </div>
                              <div className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[9px] font-semibold leading-none ${
                                barTargetKey
                                  ? 'border-fuchsia-100 bg-fuchsia-50 text-fuchsia-600'
                                  : 'border-gray-100 bg-gray-50 text-gray-400'
                              }`}>
                                {bar.chordKeyUnspecified ? (language==='zh'?'調性未標':'Key unspecified') : barTargetKey ?? barDisplayKey}
                              </div>
                              </>}
                            </div>
                            {!isChordOnly && compactSummary ? (
                              <div className="mt-1 truncate text-[10px] font-medium text-gray-400">
                                {compactSummary}
                              </div>
                            ) : null}
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              draggable
                              onClick={e => e.stopPropagation()}
                              onDragStart={e => handleBarDragStart(e, sIdx, bIdx)}
                              onDragEnd={() => {
                                setDragOverTarget(null);
                                setIsBarDragging(false);
                              }}
                              className="flex h-7 w-7 cursor-grab items-center justify-center rounded-full border border-gray-200 bg-gray-50 text-gray-300 transition-colors hover:border-indigo-300 hover:text-indigo-500 active:cursor-grabbing"
                              title={copy.editor.dragToMoveBar}
                            >
                              <GripHorizontal size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                showFullSection(sIdx);
                                toggleCompactBarInspector(section.id ?? null, bar, sIdx, bIdx);
                              }}
                              className={`flex h-7 w-7 items-center justify-center rounded-full border transition-colors ${
                                isActiveBar
                                  ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                                  : 'border-gray-200 bg-white text-gray-400 hover:border-indigo-200 hover:text-indigo-600'
                              }`}
                              title={isChordOnly ? (language === 'zh' ? '展開完整編輯' : 'Show full editor') : copy.editor.more}
                            >
                              <ArrowUpRight size={13} />
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-gray-400">{copy.editor.chords}</label>
                          <label className="mb-2 flex items-center gap-2 text-xs"><input type="checkbox" checked={Boolean(bar.chordKeyUnspecified)} onChange={e=>updateBar(sIdx,bIdx,{chordKeyUnspecified:e.target.checked?true:undefined})}/>{language==='zh'?'和弦調性未定（保留原譜級數）':'Chord key unspecified (source degrees)'}</label>
<label className="mb-2 flex items-center gap-2 text-xs"><input type="checkbox" checked={Boolean(bar.chordTimingUnspecified)} onChange={e=>updateBar(sIdx,bIdx,{chordTimingUnspecified:e.target.checked?true:undefined})}/>{language==='zh'?'和弦拍位未定':'Chord timing unspecified'}</label>
{bar.chordTimingUnspecified ? <UnmeteredChordsEditor keyUnspecified={bar.chordKeyUnspecified} withinMeasure lines={[bar.chords]} language={language} onChange={lines=>updateBar(sIdx,bIdx,{chords:lines.flat()})}/> : (<input
                            id={`editor-s${sIdx}-b${bIdx}-chords`}
                            type="text"
                            value={bar.chords.join(' ')}
                            data-chord-input
                            data-sidx={sIdx}
                            data-bidx={bIdx}
                            lang="en"
                            spellCheck={false}
                            aria-keyshortcuts="Enter"
                            onClick={e => e.stopPropagation()}
                            onFocus={e => {
                              const input = e.currentTarget;
                              const len = input.value.length;
                              if (!shouldUseManualCompactInspector && !isChordOnly) {
                                openCompactBarInspector(section.id ?? null, bar, sIdx, bIdx);
                              } else {
                                markActiveBar(sIdx, bIdx);
                              }
                              if (!selection || selection.sIdx !== sIdx || selection.bIdx !== bIdx || selection.type !== 'chord') {
                                setTimeout(() => {
                                  input.setSelectionRange(len, len);
                                }, 0);
                              }
                              handleSelection(sIdx, bIdx, e, 'chord');
                            }}
                            onMouseUp={e => handleSelection(sIdx, bIdx, e, 'chord')}
                            onSelect={e => handleSelection(sIdx, bIdx, e, 'chord')}
                            onKeyUp={e => handleSelection(sIdx, bIdx, e, 'chord')}
                            onBlur={clearSelectionIfFocusLeftEditor}
                            onKeyDown={e => {
                              if (handleChordInputShortcutKeys(e, sIdx, bIdx)) {
                                return;
                              }
                              if (e.key === 'Enter' && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) {
                                if ((e.nativeEvent as KeyboardEvent).isComposing) {
                                  return;
                                }
                                e.preventDefault();
                                focusNextChordBarOrInsert(sIdx, bIdx);
                                return;
                              }

                              if (e.key === 'Tab') {
                                const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[data-chord-input]'));
                                const idx = inputs.indexOf(e.currentTarget);
                                if (e.shiftKey) {
                                  if (idx > 0) {
                                    e.preventDefault();
                                    inputs[idx - 1].focus();
                                    inputs[idx - 1].select();
                                  }
                                } else if (idx < inputs.length - 1) {
                                  e.preventDefault();
                                  inputs[idx + 1].focus();
                                  inputs[idx + 1].select();
                                }
                              }
                            }}
                            onChange={e => {
                              const input = e.currentTarget;
                              const start = input.selectionStart;
                              const end = input.selectionEnd;

                              const newBars = [...section.bars];
                              const val = cleanInput(e.target.value);
                              const isNashvillePattern = (s: string) => /^([b#]?)([1-7])/.test(s.trim());
                              const sectionHasNashville = section.bars.some((candidateBar, idx) => (
                                idx !== bIdx && candidateBar.chords.some(isNashvillePattern)
                              ));
                              const currentInputIsNashville = isNashvillePattern(val.split(' ')[0] || '');
                              const isNashvilleMode = sectionHasNashville || currentInputIsNashville;
                              const processedVal = isNashvilleMode
                                ? val.replace(/(^|\s|\/)([ac-g])/g, (m, p1, p2) => p1 + p2.toUpperCase())
                                : val.replace(/(^|\s|\/)([a-g])/g, (m, p1, p2) => p1 + p2.toUpperCase());
                              const chordTokens = processedVal.split(' ').map((token) => (
                                isNashvilleMode ? token : normalizeChordEnharmonic(token)
                              ));
                              const parsedChords = normalizeChordBeatTokens(
                                chordTokens,
                                parseTimeSignature(getBarTimeSignature(bar)).beats
                              );
                              if (parsedChords.error) return;
                              const nextChords = hasVisibleChordTokens(parsedChords.chords) ? parsedChords.chords : [];
                              newBars[bIdx] = {
                                ...bar,
                                chords: nextChords,
                                chordMarks: pruneChordMarksForChordCount(bar.chordMarks, nextChords.length)
                              };
                              updateSection(sIdx, { ...section, bars: newBars });

                              setSelection({
                                sIdx,
                                bIdx,
                                start: start ?? 0,
                                end: end ?? 0,
                                text: input.value.substring(start ?? 0, end ?? 0),
                                type: 'chord'
                              });
                            }}
                            placeholder="e.g. C G/B Am"
                            className="h-10 w-full rounded-xl border border-gray-300 px-2.5 font-mono text-sm outline-none transition-colors focus:ring-1 focus:ring-indigo-500"
                          />)}
                        </div>
                        </motion.div>
                        {shouldRenderInlineCompactEditor ? renderInlineCompactBarInspector(section, sIdx) : null}
                      </React.Fragment>
                    );
                  }

                  return (
                <motion.div
                  key={bar.id || `${sIdx}-${bIdx}`}
                  id={`editor-bar-${sIdx}-b${bIdx}`}
                  ref={node => setBarRef(bar.id, node)}
                  onMouseDownCapture={() => markActiveBar(sIdx, bIdx)}
                  onFocusCapture={() => markActiveBar(sIdx, bIdx)}
                  onDragOver={e => {
                    if (e.dataTransfer.types.includes('application/x-chordmaster-bar')) {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      const insertPosition = getBarInsertPosition(e);
                      setDragOverTarget(`bar-${insertPosition}-${sIdx}-${bIdx}`);
                    }
                  }}
                  onDragLeave={() => {
                    setDragOverTarget(current => (
                      current === `bar-before-${sIdx}-${bIdx}` || current === `bar-after-${sIdx}-${bIdx}`
                    ) ? null : current);
                  }}
                  onDrop={e => handleBarDrop(e, sIdx, bIdx)}
                  className={`group relative min-w-0 rounded-xl border bg-white p-2.5 shadow-sm transition-colors ${
                    isCopiedHighlight
                      ? 'border-amber-400 bg-amber-50 ring-2 ring-amber-200 shadow-amber-100/80'
                      : isActiveBar
                          ? colors.border
                          : 'border-gray-200 hover:border-indigo-300'
                  }`}
                  style={isActiveBar && !isCopiedHighlight ? { boxShadow: `0 0 0 2px ${accentHighlight.barRing}, 0 14px 26px ${accentHighlight.barGlow}` } : undefined}
                >
                  {isDragBeforeTarget && (
                    <div className="absolute inset-y-2 -left-[3px] w-[4px] rounded-full bg-indigo-500 shadow-[0_0_0_3px_rgba(99,102,241,0.15)] z-30 pointer-events-none" />
                  )}
                  {isDragAfterTarget && (
                    <div className="absolute inset-y-2 -right-[3px] w-[4px] rounded-full bg-indigo-500 shadow-[0_0_0_3px_rgba(99,102,241,0.15)] z-30 pointer-events-none" />
                  )}
                  <div className="absolute left-2 right-2 top-2 z-10 flex items-center justify-between">
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => duplicateBarAfter(sIdx, bIdx)}
                        className="text-gray-300 hover:text-indigo-500 transition-colors p-1"
                        title={copy.editor.copyBarAfter}
                      >
                        <Copy size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => mergeSectionToPrevious(sIdx)}
                        disabled={sIdx === 0 || bIdx !== 0}
                        className="p-1 text-gray-300 transition-colors hover:text-indigo-500 disabled:cursor-not-allowed disabled:opacity-30"
                        title={copy.editor.mergeToPreviousSectionHere}
                      >
                        <svg viewBox="0 0 24 24" className="h-[14px] w-[14px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M16 4v16" />
                          <path d="M12 8l-6 4 6 4" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        onClick={() => splitSectionAtBar(sIdx, bIdx)}
                        disabled={bIdx === 0}
                        className="p-1 text-gray-300 transition-colors hover:text-indigo-500 disabled:cursor-not-allowed disabled:opacity-30"
                        title={copy.editor.splitSectionHere}
                      >
                        <svg viewBox="0 0 24 24" className="h-[14px] w-[14px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M8 4v16" />
                          <path d="M12 8l6 4-6 4" />
                        </svg>
                      </button>
                    </div>
                    <button
                      type="button"
                      draggable
                      onDragStart={e => handleBarDragStart(e, sIdx, bIdx)}
                      onDragEnd={() => {
                        setDragOverTarget(null);
                        setIsBarDragging(false);
                      }}
                      className="flex h-5 w-12 items-center justify-center rounded-full border border-gray-200 bg-gray-50 text-gray-300 transition-colors hover:border-indigo-300 hover:text-indigo-500 cursor-grab active:cursor-grabbing"
                      title={copy.editor.dragToMoveBar}
                    >
                      <GripHorizontal size={14} />
                    </button>
                    <div className="flex items-center gap-1">
                      <div className="inline-flex min-w-[1.8rem] items-center justify-center rounded-md border border-gray-100 bg-gray-50 px-1.5 py-0.5 text-[9px] font-semibold leading-none tabular-nums text-gray-400">
                        {globalBarNumber}
                      </div>
                      <button
                        onClick={() => {
                          const newBars = section.bars.filter((_, i) => i !== bIdx);
                          clearEditorSelectionState();
                          updateSection(sIdx, sanitizeSectionJianpuSlurs({ ...section, bars: newBars }, sIdx));
                        }}
                        className="text-gray-300 hover:text-red-500 transition-colors p-1"
                        title={copy.editor.deleteBar}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-6">
                    {/* Chords */}
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <label className="block text-[10px] font-bold uppercase text-gray-400">{copy.editor.chords}</label>
                        <span className="text-[10px] font-semibold text-gray-400">{song.timeSignatureUnspecified&&!bar.timeSignature?(language==='zh'?'未標':'Unspecified'):getBarTimeSignature(bar)}</span>
                      </div>
                      <label className="mb-2 flex items-center gap-2 text-xs"><input type="checkbox" checked={Boolean(bar.chordKeyUnspecified)} onChange={e=>updateBar(sIdx,bIdx,{chordKeyUnspecified:e.target.checked?true:undefined})}/>{language==='zh'?'和弦調性未定（保留原譜級數）':'Chord key unspecified (source degrees)'}</label>
<label className="mb-2 flex items-center gap-2 text-xs"><input type="checkbox" checked={Boolean(bar.chordTimingUnspecified)} onChange={e=>updateBar(sIdx,bIdx,{chordTimingUnspecified:e.target.checked?true:undefined})}/>{language==='zh'?'和弦拍位未定':'Chord timing unspecified'}</label>
{bar.chordTimingUnspecified ? <UnmeteredChordsEditor keyUnspecified={bar.chordKeyUnspecified} withinMeasure lines={[bar.chords]} language={language} onChange={lines=>updateBar(sIdx,bIdx,{chords:lines.flat()})}/> : (<input
                        id={`editor-s${sIdx}-b${bIdx}-chords`}
                        type="text"
                        value={bar.chords.join(' ')}
                        data-chord-input
                        data-sidx={sIdx}
                        data-bidx={bIdx}
                        lang="en"
                        spellCheck={false}
                        aria-keyshortcuts="Enter"
                        onFocus={e => {
                          const input = e.currentTarget;
                          const len = input.value.length;
                          // If this is a new focus on a chord input, default to the end
                          if (!selection || selection.sIdx !== sIdx || selection.bIdx !== bIdx || selection.type !== 'chord') {
                            // Use setTimeout to ensure it happens after the browser's default focus behavior
                            setTimeout(() => {
                              input.setSelectionRange(len, len);
                            }, 0);
                          }
                          handleSelection(sIdx, bIdx, e, 'chord');
                        }}
                        onMouseUp={e => handleSelection(sIdx, bIdx, e, 'chord')}
                        onSelect={e => handleSelection(sIdx, bIdx, e, 'chord')}
                        onKeyUp={e => handleSelection(sIdx, bIdx, e, 'chord')}
                        onBlur={clearSelectionIfFocusLeftEditor}
                        onKeyDown={e => {
                          if (handleChordInputShortcutKeys(e, sIdx, bIdx)) {
                            return;
                          }
                          if (e.key === 'Enter' && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) {
                            if ((e.nativeEvent as KeyboardEvent).isComposing) {
                              return;
                            }
                            e.preventDefault();
                            focusNextChordBarOrInsert(sIdx, bIdx);
                            return;
                          }

                          if (e.key === 'Tab') {
                            const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[data-chord-input]'));
                            const idx = inputs.indexOf(e.currentTarget);
                            if (e.shiftKey) {
                              if (idx > 0) {
                                e.preventDefault();
                                inputs[idx - 1].focus();
                                inputs[idx - 1].select();
                              }
                            } else {
                              if (idx < inputs.length - 1) {
                                e.preventDefault();
                                inputs[idx + 1].focus();
                                inputs[idx + 1].select();
                              }
                            }
                          }
                        }}
                        onChange={e => {
                          const input = e.currentTarget;
                          const start = input.selectionStart;
                          const end = input.selectionEnd;

                          const newBars = [...section.bars];
                          let val = cleanInput(e.target.value);

                          // Helper to check if a string looks like a Nashville number (1-7, b1-7, #1-7)
                          const isNashvillePattern = (s: string) => /^([b#]?)([1-7])/.test(s.trim());

                          // Check if ANY other bar in this section already uses Nashville numbers
                          const sectionHasNashville = section.bars.some((b, idx) => {
                            if (idx === bIdx) return false;
                            return b.chords.some(isNashvillePattern);
                          });

                          // Check if the current input starts with a Nashville pattern
                          const currentInputIsNashville = isNashvillePattern(val.split(' ')[0] || '');

                          // If either is true, we are in Nashville Mode for this section
                          const isNashvilleMode = sectionHasNashville || currentInputIsNashville;

                          let processedVal = val;
                          if (!isNashvilleMode) {
                            // Standard Chord Mode: Auto-capitalize A-G
                            // We capitalize 'b' immediately if it's clearly a chord (e.g. followed by 'm', '7', or space)
                            // or if it's at the end of a word and we're NOT in Nashville mode.
                            processedVal = val.replace(/(^|\s|\/)([a-g])/g, (m, p1, p2) => p1 + p2.toUpperCase());
                          } else {
                            // Nashville Mode: Be very conservative with 'b'
                            // Only capitalize a, c, d, e, f, g (rare in Nashville but could be notes)
                            // Keep 'b' as lowercase for flat symbols (b7, b3, etc.)
                            processedVal = val.replace(/(^|\s|\/)([ac-g])/g, (m, p1, p2) => p1 + p2.toUpperCase());
                          }

                          const chordTokens = processedVal.split(' ').map((token) => (
                            isNashvilleMode ? token : normalizeChordEnharmonic(token)
                          ));
                          const parsedChords = normalizeChordBeatTokens(
                            chordTokens,
                            parseTimeSignature(getBarTimeSignature(bar)).beats
                          );
                          if (parsedChords.error) return;
                          const nextChords = hasVisibleChordTokens(parsedChords.chords) ? parsedChords.chords : [];
                          newBars[bIdx] = {
                            ...bar,
                            chords: nextChords,
                            chordMarks: pruneChordMarksForChordCount(bar.chordMarks, nextChords.length)
                          };
                          updateSection(sIdx, { ...section, bars: newBars });

                          // Update selection state immediately to prevent cursor jumping on re-render
                          setSelection({
                            sIdx,
                            bIdx,
                            start: start ?? 0,
                            end: end ?? 0,
                            text: input.value.substring(start ?? 0, end ?? 0),
                            type: 'chord'
                          });
                        }}
                        placeholder="e.g. C G/B Am"
                        className="h-9 w-full rounded-lg border border-gray-300 px-2.5 font-mono text-sm outline-none focus:ring-1 focus:ring-indigo-500"
                      />)}
                    </div>

                    <div className="grid grid-cols-3 items-center gap-1 sm:grid-cols-6">
                      <button
                        type="button"
                        onClick={() => updateBarPanelState(bar, sIdx, bIdx, { riff: !panelState.riff })}
                        title={copy.editor.jianpu}
                        className={`h-7 min-w-0 w-full overflow-hidden px-1 rounded-md border transition-colors flex items-center justify-center ${
                          panelState.riff
                            ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                            : 'bg-white border-gray-200 text-gray-400 hover:border-indigo-200 hover:text-indigo-600'
                        }`}
                      >
                        <span className="text-[11px] font-bold leading-none">簡譜</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => updateBarPanelState(bar, sIdx, bIdx, { rhythm: !panelState.rhythm })}
                        title={copy.editor.rhythm}
                        className={`h-7 min-w-0 w-full overflow-hidden px-1 rounded-md border transition-colors flex items-center justify-center ${
                          panelState.rhythm
                            ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                            : 'bg-white border-gray-200 text-gray-400 hover:border-indigo-200 hover:text-indigo-600'
                        }`}
                      >
                        <span className="text-[11px] font-bold leading-none">節奏</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => updateBarPanelState(bar, sIdx, bIdx, { key: !panelState.key })}
                        title={language === 'zh' ? '小節轉調' : 'Bar Key'}
                        className={`h-7 min-w-0 w-full overflow-hidden px-1 rounded-md border transition-colors flex items-center justify-center ${
                          panelState.key
                            ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                            : 'bg-white border-gray-200 text-gray-400 hover:border-indigo-200 hover:text-indigo-600'
                        }`}
                      >
                        <span className="text-[11px] font-bold leading-none">{bar.chordKeyUnspecified ? (language==='zh'?'調性未標':'Key unspecified') : barTargetKey ?? barDisplayKey}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => updateBarPanelState(bar, sIdx, bIdx, { barTime: !panelState.barTime })}
                        title={copy.editor.barTime}
                        className={`h-7 min-w-0 w-full overflow-hidden rounded-md border px-1 transition-colors flex items-center justify-center ${
                          panelState.barTime
                            ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                            : 'bg-white border-gray-200 text-gray-400 hover:border-indigo-200 hover:text-indigo-600'
                        }`}
                      >
                        <span className="text-[11px] font-bold leading-none">
                          {song.timeSignatureUnspecified&&!bar.timeSignature?(language==='zh'?'未標':'Unspecified'):getBarTimeSignature(bar)}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => updateBarPanelState(bar, sIdx, bIdx, { marks: !panelState.marks })}
                        title={copy.editor.marks}
                        className={`h-7 min-w-0 w-full overflow-hidden px-1 rounded-md border transition-colors flex items-center justify-center ${
                          panelState.marks
                            ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                            : 'bg-white border-gray-200 text-gray-400 hover:border-indigo-200 hover:text-indigo-600'
                        }`}
                      >
                        <span className="text-[11px] font-bold leading-none">{language === 'zh' ? '標註' : 'Mark'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => updateBarPanelState(bar, sIdx, bIdx, { more: !panelState.more })}
                        title={copy.editor.more}
                        className={`h-7 min-w-0 w-full overflow-hidden px-1 rounded-md border transition-colors flex items-center justify-center ${
                          panelState.more
                            ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                            : 'bg-white border-gray-200 text-gray-400 hover:border-indigo-200 hover:text-indigo-600'
                        }`}
                      >
                        <span className="text-base leading-none">⋯</span>
                      </button>
                    </div>

                    {panelState.key && (
                    <div className="rounded-lg border border-gray-200 bg-gray-50 p-2">
                      <div className="mb-1">
                        <label className="block text-[10px] font-bold text-gray-400 uppercase">{language === 'zh' ? '小節轉調' : 'Bar Key Change'}</label>
                      </div>
                      <KeyPicker
                        value={barTargetKey ?? null}
                        onChange={(key) => {
                          if (!key) {
                            applyBarKeyChangeFromIndex(sIdx, bIdx);
                            return;
                          }

                          const nextWrittenKey = transposeKeyWithPreference(key, -globalKeyShift, key);
                          applyBarKeyChangeFromIndex(sIdx, bIdx, nextWrittenKey);
                        }}
                        label={copy.key}
                        clearLabel={copy.editor.noKeyChange}
                        originalKey={barDisplayBaseKey}
                        triggerMetaText={barDisplayBaseKey}
                        panelMetaText={bar.chordKeyUnspecified ? (language==='zh'?'目的調未標 · 原譜級數':'Destination unspecified · source degrees') : barTargetKey ? `${barDisplayBaseKey} → ${barDisplayKey}` : barDisplayBaseKey}
                        align="left"
                        buttonClassName="w-full"
                      />
                    </div>
                    )}

                    {/* Riff Section */}
                    {panelState.riff && (
                    <div className="rounded-lg border border-gray-200 bg-gray-50 p-2">
                      <div className="mb-1">
                        <div className="@container flex items-center justify-between gap-1">
                          <label className="block shrink-0 text-[10px] font-bold text-gray-400 uppercase">{copy.editor.jianpuRiff}</label>
                          <div className="flex min-w-0 items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleCopyJianpu(sIdx, bIdx)}
                              className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-md border border-gray-200 bg-white px-2 text-gray-500 transition-colors hover:border-indigo-200 hover:text-indigo-600"
                              title={copy.editor.copyJianpu}
                            >
                              <Copy size={12} className="shrink-0" />
                              <span className="hidden whitespace-nowrap text-[11px] font-bold @min-[168px]:inline">{language === 'zh' ? '複製' : 'Copy'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePasteJianpu(sIdx, bIdx)}
                              disabled={copiedJianpu === null}
                              className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-md border border-gray-200 bg-white px-2 text-gray-500 transition-colors hover:border-indigo-200 hover:text-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
                              title={copiedJianpu === null ? copy.editor.copyJianpuFirst : copy.editor.pasteJianpu}
                            >
                              <ArrowDownRight size={12} className="shrink-0" />
                              <span className="hidden whitespace-nowrap text-[11px] font-bold @min-[168px]:inline">{language === 'zh' ? '貼上' : 'Paste'}</span>
                            </button>
                          </div>
                        </div>
                      </div>

                      {(() => {
                        const riffSelected = selection?.type === 'riff' && selection.sIdx === sIdx && selection.bIdx === bIdx;
                        const riffValue = getRiffValue(sIdx, bIdx);
                        const beatTokens = getCanonicalBeatTokens(riffValue, sIdx, bIdx);
                        const beatData = getBeatNoteRanges(riffValue, sIdx, bIdx);
                        const { beatUnits: jianpuBeatUnits } = getJianpuBarTiming(sIdx, bIdx);
                        const activeBeatIndex = getActiveJianpuBeatIndex(sIdx, bIdx, riffValue);
                        const beatRanges = getBeatTokenRanges(riffValue, sIdx, bIdx);
                        const selectedLayoutNote = (() => {
                          if (!riffSelected || !selectedJianpuNote) return null;

                          const beat = beatData.find((entry) => entry.notes.some((note) => (
                            note.start === selectedJianpuNote.start && note.end === selectedJianpuNote.end
                          )));
                          if (!beat) return null;

                          const noteIndex = beat.notes.findIndex((note) => (
                            note.start === selectedJianpuNote.start && note.end === selectedJianpuNote.end
                          ));
                          if (noteIndex === -1) return null;

                          return {
                            tokenIndex: beat.beatIndex,
                            noteIndex
                          };
                        })();
                        const activeInsertBeatIndex = riffSelected && !selectedLayoutNote ? activeBeatIndex : null;
                        const activeInsertPosition = riffSelected && !selectedLayoutNote
                          ? getJianpuInsertSlotInfo(sIdx, bIdx, riffValue, activeBeatIndex, selection.start)
                          : null;
                        const leadingOccupiedSlots = beatData.map((beat) => (
                          Math.max(0, Math.min(jianpuBeatUnits, beat.carryInUnits))
                        ));

                        return (
                          <div
                            className={`relative rounded border bg-white transition-colors ${riffSelected ? 'border-indigo-400 ring-1 ring-indigo-200' : 'border-gray-200 hover:border-indigo-200'}`}
                            onMouseDown={e => e.preventDefault()}
                            onClick={() => {
                              const nextCaret = beatRanges[activeBeatIndex]?.start ?? riffValue.length;
                              setJianpuCursor({ sIdx, bIdx, beatIndex: activeBeatIndex });
                              setRiffCaretSelection(sIdx, bIdx, riffValue, nextCaret);
                            }}
                          >
                            <input
                              id={`editor-s${sIdx}-b${bIdx}-riff`}
                              type="text"
                              value={riffValue}
                              readOnly
                              data-riff-input
                              data-sidx={sIdx}
                              data-bidx={bIdx}
                              lang="en"
                              spellCheck={false}
                              onBlur={clearSelectionIfFocusLeftEditor}
                              onKeyDown={e => handleRiffInputKeyDown(e, sIdx, bIdx)}
                              onPaste={e => e.preventDefault()}
                              onDrop={e => e.preventDefault()}
                              className="absolute inset-0 h-full w-full opacity-0 pointer-events-none"
                              aria-label={`${copy.editor.jianpu} editor for bar ${bIdx + 1}`}
                            />

                            <div className="min-h-[62px] px-3 py-2 flex items-center justify-center overflow-visible">
                              <Jianpu
                                tokens={toDisplayBeatTokens(beatTokens, sIdx, bIdx)}
                                renderMode="editor"
                                activeTokenIndex={activeInsertBeatIndex}
                                activeInsertPosition={activeInsertPosition}
                                gridSlotCount={jianpuBeatUnits}
                                leadingOccupiedSlots={leadingOccupiedSlots}
                                activeNote={selectedLayoutNote}
                                color={bar.unisonMark?.enabled ? getAnnotationColorOption(bar.unisonMark.color ?? DEFAULT_UNISON_MARK_COLOR).text : undefined}
                                onTokenClick={(beatIndex, slotIndex) => {
                                  const nextCaret = getRiffCaretForBeatSlot(
                                    sIdx,
                                    bIdx,
                                    riffValue,
                                    beatIndex,
                                    slotIndex
                                  );
                                  setJianpuCursor({ sIdx, bIdx, beatIndex });
                                  setRiffCaretSelection(sIdx, bIdx, riffValue, nextCaret);
                                }}
                                onNoteClick={(beatIndex, noteIndex) => {
                                  const note = beatData[beatIndex]?.notes[noteIndex];
                                  if (!note) return;
                                  setJianpuCursor({ sIdx, bIdx, beatIndex });
                                  setRiffSelectionRange(sIdx, bIdx, riffValue, note.start, note.end);
                                }}
                                showPlaceholders
                                className="w-full"
                              />
                            </div>
                          </div>
                        );
                      })()}
                      <JianpuVoicesEditor voices={bar.riffVoices} timeSignature={song.timeSignatureUnspecified&&!bar.timeSignature?(language==='zh'?'未標':'Unspecified'):getBarTimeSignature(bar)}
                        language={language} onChange={riffVoices => updateBar(sIdx, bIdx, { riffVoices })} />
                    </div>
                    )}

                    {panelState.barTime && (
                    <div className="rounded-lg border border-gray-200 bg-gray-50 p-2">
                      <TempoChangeControl value={bar} language={language} label={language === 'zh' ? '小節速度' : 'Bar tempo'} onChange={patch => updateBar(sIdx, bIdx, patch)} />
                      <div className="mb-2">
                        <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">{copy.editor.barTimeSignature}</label>
                        {(() => {
                          const barTimeSignatureParts = splitTimeSignatureInput(bar.timeSignature);

                          const updateBarTimeSignature = (numerator: string, denominator: string) => {
                            const newBars = [...section.bars];
                            const value = buildTimeSignatureInput(numerator, denominator);
                            newBars[bIdx] = { ...bar, timeSignature: value || undefined, partialMeasure: value ? bar.partialMeasure : undefined };
                            updateSection(sIdx, { ...section, bars: newBars });
                          };

                          return (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                inputMode="numeric"
                                value={barTimeSignatureParts.numerator}
                                lang="en"
                                spellCheck={false}
                                onChange={e => updateBarTimeSignature(e.target.value, barTimeSignatureParts.denominator)}
                                placeholder={splitTimeSignatureInput(getBarTimeSignature(bar)).numerator || '4'}
                                className="w-full text-xs p-1.5 border border-gray-300 rounded focus:ring-1 focus:ring-indigo-500 outline-none bg-white text-center"
                              />
                              <span className="text-sm font-bold text-gray-400">/</span>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={barTimeSignatureParts.denominator}
                                lang="en"
                                spellCheck={false}
                                onChange={e => updateBarTimeSignature(barTimeSignatureParts.numerator, e.target.value)}
                                placeholder={splitTimeSignatureInput(getBarTimeSignature(bar)).denominator || '4'}
                                className="w-full text-xs p-1.5 border border-gray-300 rounded focus:ring-1 focus:ring-indigo-500 outline-none bg-white text-center"
                              />
                            </div>
                          );
                        })()}
                        <div className="mt-1 text-[10px] text-gray-400">
                          {copy.editor.barTimeHelp}
                        </div>
                        <label className="mt-2 flex items-center gap-2 text-xs text-gray-600">
                          <input type="checkbox" checked={Boolean(bar.partialMeasure)} disabled={!bar.timeSignature}
                            onChange={(event) => updateBar(sIdx, bIdx, { partialMeasure: event.target.checked || undefined })} />
                          {copy.editor.partialMeasure}
                        </label>
                      </div>
                    </div>
                    )}

                    {panelState.marks && renderAnnotationMarkControls(bar, sIdx, bIdx)}

                    {/* Rhythm Section */}
                    {panelState.rhythm && (
                    <div className="rounded-lg border border-gray-200 bg-gray-50 p-2">
                      <div className="mb-1.5">
                        <div className="@container flex items-center justify-between gap-1">
                          <label className="block shrink-0 text-[10px] font-bold text-gray-400 uppercase">{copy.editor.rhythm}</label>
                          <div className="flex min-w-0 items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleCopyRhythm(sIdx, bIdx)}
                              className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-md border border-gray-200 bg-white px-2 text-gray-500 transition-colors hover:border-indigo-200 hover:text-indigo-600"
                              title={copy.editor.copyRhythm}
                            >
                              <Copy size={12} className="shrink-0" />
                              <span className="hidden whitespace-nowrap text-[11px] font-bold @min-[168px]:inline">{language === 'zh' ? '複製' : 'Copy'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePasteRhythm(sIdx, bIdx)}
                              disabled={copiedRhythm === null}
                              className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-md border border-gray-200 bg-white px-2 text-gray-500 transition-colors hover:border-indigo-200 hover:text-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
                              title={copiedRhythm === null ? copy.editor.copyFirst : copy.editor.pasteRhythm}
                            >
                              <ArrowDownRight size={12} className="shrink-0" />
                              <span className="hidden whitespace-nowrap text-[11px] font-bold @min-[168px]:inline">{language === 'zh' ? '貼上' : 'Paste'}</span>
                            </button>
                          </div>
                        </div>
                        {(() => {
                          const effectiveTimeSignature = getBarTimeSignature(bar);
                          const parsedRhythm = parseRhythmNotation(bar.rhythm || '', effectiveTimeSignature);
                          const filledBeats = parsedRhythm.visibleEndUnit / parsedRhythm.beatUnits;
                          const totalBeats = parsedRhythm.barUnits / parsedRhythm.beatUnits;

                          return (
                            <div className={`mt-1 text-right text-[10px] font-bold tabular-nums ${parsedRhythm.invalidTokens.length > 0 || parsedRhythm.overflow ? 'text-red-500' : 'text-gray-400'}`}>
                              {effectiveTimeSignature} · {filledBeats.toFixed(filledBeats % 1 === 0 ? 0 : 1)} / {totalBeats.toFixed(totalBeats % 1 === 0 ? 0 : 1)}
                            </div>
                          );
                        })()}
                      </div>

                      {(() => {
                        const effectiveTimeSignature = getBarTimeSignature(bar);
                        const parsedRhythm = parseRhythmNotation(bar.rhythm || '', effectiveTimeSignature);
                        const hasVisibleRhythm = parsedRhythm.events.some((event) => !event.isHidden);
                        const rhythmSelected = selection?.type === 'rhythm' && selection.sIdx === sIdx && selection.bIdx === bIdx;
                        const selectedCursorUnit = rhythmSelected ? getSelectedRhythmInsertIndex(selection) : -1;

                        return (
                          <div
                            className={`relative mb-2 rounded border bg-white transition-colors ${rhythmSelected ? 'border-indigo-400 ring-1 ring-indigo-200' : 'border-gray-200 hover:border-indigo-200'}`}
                            onMouseDown={e => e.preventDefault()}
                            onClick={() => focusRhythmEditor(sIdx, bIdx)}
                          >
                            <input
                              id={`editor-s${sIdx}-b${bIdx}-rhythm`}
                              type="text"
                              value={bar.rhythm || ''}
                              readOnly
                              data-rhythm-input
                              data-sidx={sIdx}
                              data-bidx={bIdx}
                              lang="en"
                              spellCheck={false}
                              onFocus={() => {
                                if (!rhythmSelected) {
                                  focusRhythmEditor(sIdx, bIdx);
                                }
                              }}
                              onBlur={clearSelectionIfFocusLeftEditor}
                              onKeyDown={(e) => handleRhythmInputKeyDown(e, sIdx, bIdx)}
                              className="absolute inset-0 h-full w-full opacity-0 pointer-events-none"
                              aria-label={`${copy.editor.rhythm} editor for bar ${bIdx + 1}`}
                            />

                            <div className="min-h-[44px] p-1.5 flex items-center justify-center overflow-visible">
                              {hasVisibleRhythm || rhythmSelected ? (
                                <RhythmNotation
                                  notation={bar.rhythm || ''}
                                  timeSignature={effectiveTimeSignature}
                                  compact
	                                  renderMode="editor"
	                                  selectionMode="insert"
	                                  selectedInsertIndex={selectedCursorUnit}
	                                  tieFromPrevious={getRhythmTieFromPrevious(sIdx, bIdx)}
	                                  nextNotationForCrossBar={getNextRhythmNotation(sIdx, bIdx)}
	                                  nextTimeSignatureForCrossBar={getNextRhythmTimeSignature(sIdx, bIdx)}
	                                  color={bar.rhythmMark ? getAnnotationColorOption(bar.rhythmMark.color ?? DEFAULT_RHYTHM_MARK_COLOR).text : undefined}
	                                  onInsertSelect={(cursorUnit) => setRhythmInsertSelection(sIdx, bIdx, bar.rhythm || '', cursorUnit)}
	                                />
                              ) : (
                                <span className="text-[10px] text-gray-300 italic">{copy.editor.clickToStartRhythm}</span>
                              )}
                            </div>
                          </div>
                        );
                      })()}

                      <RhythmVoicesEditor voices={bar.rhythmVoices} timeSignature={song.timeSignatureUnspecified&&!bar.timeSignature?(language==='zh'?'未標':'Unspecified'):getBarTimeSignature(bar)} language={language} onChange={rhythmVoices => {
                  const bars = [...section.bars]; bars[bIdx] = { ...bar, rhythmVoices }; updateSection(sIdx, { ...section, bars });
                }} />
                <div className="mt-1 text-[10px] text-gray-400">
                        {copy.editor.rhythmHelp}
                      </div>
                    </div>
                    )}

                    {/* Labels & Annotations */}
                    {panelState.more && (
                      <>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="min-w-0">
                            <label className="block text-[10px] font-bold text-gray-400 uppercase mb-0.5 truncate">{copy.editor.label}</label>
                            <input
                              id={`editor-s${sIdx}-b${bIdx}-label`}
                              type="text"
                              value={getBarDisplayLabel(bar)}
                              lang="en"
                              spellCheck={false}
                              onChange={e => {
                                const newBars = [...section.bars];
                                let val = cleanInput(e.target.value);
                                newBars[bIdx] = { ...bar, label: val || undefined, riffLabel: bar.riffLabel === '' ? '' : undefined, rhythmLabel: bar.rhythmLabel === '' ? '' : undefined };
                                updateSection(sIdx, { ...section, bars: newBars });
                              }}
                              placeholder="e.g. Pno / Dr"
                              className="w-full text-xs p-1.5 border border-gray-300 rounded focus:ring-1 focus:ring-indigo-500 outline-none"
                            />
                          </div>
                          <div className="min-w-0">
                            <label className="block text-[10px] font-bold text-gray-400 uppercase mb-0.5 truncate">{copy.editor.annotation}</label>
                            <input
                              id={`editor-s${sIdx}-b${bIdx}-annotation`}
                              type="text"
                              value={bar.annotation || ''}
                              lang="en"
                              spellCheck={false}
                              onChange={e => {
                                const newBars = [...section.bars];
                                let val = cleanInput(e.target.value);
                                newBars[bIdx] = { ...bar, annotation: val || undefined };
                                updateSection(sIdx, { ...section, bars: newBars });
                              }}
                              placeholder="e.g. Build"
                              className="w-full text-xs p-1.5 border border-gray-300 rounded focus:ring-1 focus:ring-indigo-500 outline-none"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 mt-2">
                          <div className="min-w-0">
                            <label className="block text-[10px] font-bold text-gray-400 uppercase mb-0.5 truncate">{copy.editor.leftMarker}</label>
                            <select
                              value={bar.leftMarker || ''}
                              onChange={e => {
                                const value = e.target.value as NavigationMarker | '';
                                const newBars = [...section.bars];
                                newBars[bIdx] = { ...bar, leftMarker: value || undefined };
                                updateSection(sIdx, { ...section, bars: newBars });
                              }}
                              className="w-full text-xs p-1.5 border border-gray-300 rounded focus:ring-1 focus:ring-indigo-500 outline-none bg-white min-w-0"
                            >
                              <option value="">{copy.editor.none}</option>
                              {LEFT_NAVIGATION_MARKER_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>{copy.editor[option.label]}</option>
                              ))}
                            </select>
                          </div>
                          <div className="min-w-0">
                            <label className="block text-[10px] font-bold text-gray-400 uppercase mb-0.5 truncate">{copy.editor.rightMarker}</label>
                            <select
                              value={bar.rightMarker || ''}
                              onChange={e => {
                                const value = e.target.value as NavigationMarker | '';
                                const newBars = [...section.bars];
                                newBars[bIdx] = { ...bar, rightMarker: value || undefined };
                                updateSection(sIdx, { ...section, bars: newBars });
                              }}
                              className="w-full text-xs p-1.5 border border-gray-300 rounded focus:ring-1 focus:ring-indigo-500 outline-none bg-white min-w-0"
                            >
                              <option value="">{copy.editor.none}</option>
                              {RIGHT_NAVIGATION_MARKER_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>{copy.editor[option.label]}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </>
                    )}

                    {/* Repeat & Ending Controls */}
                    {panelState.more && (
                    <div className="@container pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-y-2 gap-x-1">
                      <div className="flex gap-1 shrink-0">
                        <button
                          onClick={() => {
                            const newBars = [...section.bars];
                            newBars[bIdx] = { ...bar, repeatStart: !bar.repeatStart };
                            updateSection(sIdx, { ...section, bars: newBars });
                          }}
                          className={`w-7 h-7 flex items-center justify-center border rounded transition-colors ${bar.repeatStart ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-gray-300 text-gray-400 hover:border-indigo-300'}`}
                          title={copy.editor.startRepeat}
                        >
                          <span className="font-bold text-[10px]">|:</span>
                        </button>
                        <button
                          onClick={() => {
                            updateBar(sIdx, bIdx, { repeatEnd: !bar.repeatEnd });
                          }}
                          className={`w-7 h-7 flex items-center justify-center border rounded transition-colors ${bar.repeatEnd ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-gray-300 text-gray-400 hover:border-indigo-300'}`}
                          title={copy.editor.endRepeat}
                        >
                          <span className="font-bold text-[10px]">:|</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => updateBar(sIdx, bIdx, { doubleBarStart: !bar.doubleBarStart })}
                          className={`flex h-7 w-7 items-center justify-center rounded border transition-colors ${bar.doubleBarStart ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-gray-300 text-gray-400 hover:border-indigo-300'}`}
                          title={copy.editor.doubleBarStart}
                          aria-label={copy.editor.doubleBarStart}
                          aria-pressed={Boolean(bar.doubleBarStart)}
                        >
                          <BarlineGlyph /><span className="text-[9px]">{language === 'zh' ? '前' : 'L'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => updateBar(sIdx, bIdx, { doubleBar: !showsDoubleBar })}
                          className={`flex h-7 w-7 items-center justify-center rounded border transition-colors ${showsDoubleBar ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-gray-300 text-gray-400 hover:border-indigo-300'}`}
                          title={copy.editor.doubleBar}
                          aria-pressed={showsDoubleBar}
                        >
                          <BarlineGlyph />
                        </button>
                        <button
                          onClick={() => {
                            updateBar(sIdx, bIdx, { finalBar: !bar.finalBar });
                          }}
                          className={`w-7 h-7 flex items-center justify-center border rounded transition-colors ${bar.finalBar ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-gray-300 text-gray-400 hover:border-indigo-300'}`}
                          title={copy.editor.finalBar}
                        >
                          <BarlineGlyph final />
                        </button>
                      </div>

                      <div className="flex w-full min-w-0 items-center gap-1 @min-[238px]:w-auto @min-[238px]:flex-1 @min-[238px]:justify-end">
                        <span className="text-[10px] font-bold text-gray-400 uppercase shrink-0">{copy.editor.endShort}</span>
                        <input
                          list={`ending-options-${sIdx}-${bIdx}`}
                          value={bar.ending || ''}
                          onChange={e => {
                            const val = cleanInput(e.target.value).trim();
                            const newBars = [...section.bars];
                            newBars[bIdx] = { ...bar, ending: val || undefined };
                            updateSection(sIdx, { ...section, bars: newBars });
                          }}
                          placeholder="e.g. 1 / 1,2"
                          className="max-w-[96px] flex-1 text-[10px] p-1 border border-gray-300 rounded focus:ring-1 focus:ring-indigo-500 outline-none bg-white min-w-0"
                        />
                        <datalist id={`ending-options-${sIdx}-${bIdx}`}>
                          <option value="1" />
                          <option value="2" />
                          <option value="3" />
                          <option value="4" />
                          <option value="1,2" />
                        </datalist>
                      </div>
                    </div>
                    )}
                  </div>
                </motion.div>
                  );
                })()
              ))}

              {/* Add Bar Button */}
              <div
                onDragOver={e => {
                  if (e.dataTransfer.types.includes('application/x-chordmaster-bar')) {
                    e.preventDefault();
                    e.stopPropagation();
                    e.dataTransfer.dropEffect = 'copy';
                    setDragOverTarget(`append-${sIdx}`);
                  }
                }}
                onDragEnter={e => {
                  if (e.dataTransfer.types.includes('application/x-chordmaster-bar')) {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragOverTarget(`append-${sIdx}`);
                  }
                }}
                onDragLeave={e => {
                  const nextTarget = e.relatedTarget as Node | null;
                  if (nextTarget && e.currentTarget.contains(nextTarget)) return;
                  setDragOverTarget(current => current === `append-${sIdx}` ? null : current);
                }}
                onDrop={e => handleAppendBarDrop(e, sIdx)}
                className={`border-2 border-dashed rounded transition-colors ${
                  dragOverTarget === `append-${sIdx}`
                    ? 'bg-amber-50 border-amber-400 shadow-[0_0_0_4px_rgba(251,191,36,0.16),0_18px_40px_rgba(251,191,36,0.20)]'
                    : isBarDragging
                      ? 'bg-amber-50/70 border-amber-300 shadow-[0_0_0_3px_rgba(251,191,36,0.12),0_10px_26px_rgba(251,191,36,0.14)]'
                      : 'bg-white border-gray-300 hover:border-indigo-300 hover:bg-indigo-50'
                } ${isSpaceConstrainedBarLayout || isChordOnly ? 'min-h-[124px]' : 'min-h-[200px]'}`}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (suppressAddBarClickRef.current === `append-${sIdx}`) {
                      suppressAddBarClickRef.current = null;
                      return;
                    }
                    insertEmptyBarAt(sIdx, section.bars.length);
                  }}
                  className={`flex h-full w-full flex-col items-center justify-center transition-colors ${
                    dragOverTarget === `append-${sIdx}`
                      ? 'text-amber-700'
                      : isBarDragging
                        ? 'text-amber-600'
                        : 'text-gray-400 hover:text-indigo-500'
                  } ${isSpaceConstrainedBarLayout || isChordOnly ? 'min-h-[120px]' : 'min-h-[196px]'}`}
                >
                  <Plus size={24} className="mb-1" />
                  <span className="text-xs font-bold uppercase tracking-wider">
                    {dragOverTarget === `append-${sIdx}` || isBarDragging ? copy.editor.dropToCopyBar : copy.editor.addBar}
                  </span>
                </button>
              </div>
            </div>
            )}
          </div>
        );
      })}
    </div>
    </LayoutGroup>

      {!hideBottomAddSectionButton && (
        <div className="flex justify-center mt-12 pb-12">
          <button
            onClick={addSection}
            className="px-8 py-4 bg-white border-2 border-dashed border-gray-300 rounded-2xl flex items-center justify-center gap-3 text-gray-500 hover:text-indigo-600 hover:border-indigo-400 hover:bg-indigo-50 transition-colors font-bold uppercase tracking-widest text-sm shadow-sm hover:shadow-md"
          >
            <Plus size={24} />
            {copy.editor.addNewSection}
          </button>
        </div>
      )}

      {/* Floating Toolbar for Selection */}
      <AnimatePresence>
        {selection && (selection.bIdx < 0 || !chordOnlySectionIds.has(song.sections[selection.sIdx]?.id || `section-${selection.sIdx}`)) && (
          <motion.div
            ref={toolbarRef}
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0 } }}
            transition={{ duration: 0 }}
            className={`fixed left-1/2 z-[100] flex -translate-x-1/2 rounded-2xl border border-gray-200 bg-white shadow-2xl ${
              isCompactJianpuSelectionToolbar
                ? 'bottom-2 w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] flex-col items-stretch gap-1 p-1.5'
                : isCompactSelectionToolbar
                  ? 'max-w-[calc(100vw-0.75rem)] flex-wrap items-center gap-1.5 p-1.5'
                  : 'bottom-4 max-w-[calc(100vw-0.75rem)] flex-wrap items-center gap-2 p-2 sm:bottom-8 sm:max-w-[calc(100vw-2rem)]'
            }`}
            onMouseDown={e => e.preventDefault()} // Prevent losing focus/selection
          >
	            <div className={`flex ${
	              isCompactJianpuSelectionToolbar
	                ? 'w-full flex-col items-stretch gap-1'
                : `items-center ${isCompactSelectionToolbar ? 'gap-0.5' : 'gap-1'} ${selection.type === 'riff' ? 'flex-wrap' : ''}`
            } ${
              isCompactSelectionToolbar
                ? '[&>button]:gap-0.5 [&>button]:p-1.5 [&>button>div:first-child]:h-7 [&>button>div:first-child]:w-7 [&>button>span:last-child]:text-[9px] [&>button>span:last-child]:leading-none'
                : ''
            }`}>
              {selection.type === 'riff' ? (
                <>
                  <div className={`${compactToolbarColumnClass} ${isCompactSelectionToolbar ? 'w-full' : ''}`}>
                    {isCompactSelectionToolbar ? (
                      <>
	                        <div className="grid w-full grid-cols-10 gap-0.5">
                          <button
                            onClick={() => setSelectedJianpuOctave(-1)}
                            className={`flex flex-col items-center ${compactToolButtonClass} ${effectiveJianpuOctave < 0 ? 'bg-indigo-50' : 'hover:bg-indigo-50'}`}
                            title={copy.editor.lowOctave}
                            aria-keyshortcuts="ArrowDown L"
                          >
                            <div className={`relative ${compactToolIconBoxClass} ${effectiveJianpuOctave < 0 ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                              {renderJianpuOctaveGlyph('low')}
                              <span className={`absolute -right-1 -top-1 rounded-md border font-mono font-bold ${effectiveJianpuOctave < 0 ? activeJianpuShortcutBadgeClass : inactiveJianpuShortcutBadgeClass}`}>L</span>
                            </div>
                            <span className={`${compactToolLabelClass} ${effectiveJianpuOctave < 0 ? 'text-indigo-600' : 'text-gray-500'}`}>{copy.editor.low}</span>
                          </button>
                          <button
                            onClick={() => setSelectedJianpuOctave(1)}
                            className={`flex flex-col items-center ${compactToolButtonClass} ${effectiveJianpuOctave > 0 ? 'bg-indigo-50' : 'hover:bg-indigo-50'}`}
                            title={copy.editor.highOctave}
                            aria-keyshortcuts="ArrowUp H"
                          >
                            <div className={`relative ${compactToolIconBoxClass} ${effectiveJianpuOctave > 0 ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                              {renderJianpuOctaveGlyph('high')}
                              <span className={`absolute -right-1 -top-1 rounded-md border font-mono font-bold ${effectiveJianpuOctave > 0 ? activeJianpuShortcutBadgeClass : inactiveJianpuShortcutBadgeClass}`}>H</span>
                            </div>
                            <span className={`${compactToolLabelClass} ${effectiveJianpuOctave > 0 ? 'text-indigo-600' : 'text-gray-500'}`}>{copy.editor.high}</span>
                          </button>
                          <button
                            onClick={() => setSelectedJianpuAccidental('#')}
                            className={`flex flex-col items-center ${compactToolButtonClass} ${effectiveJianpuAccidental === '#' ? 'bg-indigo-50' : 'hover:bg-indigo-50'}`}
                            title={copy.editor.sharpNote}
                            aria-keyshortcuts="#"
                          >
                            <div className={`relative ${compactToolIconBoxClass} ${effectiveJianpuAccidental === '#' ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                              <span className="text-base font-bold leading-none">#</span>
                              <span className={`absolute -right-1 -top-1 rounded-md border font-mono font-bold ${effectiveJianpuAccidental === '#' ? activeJianpuShortcutBadgeClass : inactiveJianpuShortcutBadgeClass}`}>#</span>
                            </div>
                            <span className={`${compactToolLabelClass} ${effectiveJianpuAccidental === '#' ? 'text-indigo-600' : 'text-gray-500'}`}>{copy.editor.sharp}</span>
                          </button>
                          <button
                            onClick={() => setSelectedJianpuAccidental('b')}
                            className={`flex flex-col items-center ${compactToolButtonClass} ${effectiveJianpuAccidental === 'b' ? 'bg-indigo-50' : 'hover:bg-indigo-50'}`}
                            title={copy.editor.flatNote}
                            aria-keyshortcuts="B"
                          >
                            <div className={`relative ${compactToolIconBoxClass} ${effectiveJianpuAccidental === 'b' ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                              <span className="text-base font-bold leading-none">♭</span>
                              <span className={`absolute -right-1 -top-1 rounded-md border font-mono font-bold ${effectiveJianpuAccidental === 'b' ? activeJianpuShortcutBadgeClass : inactiveJianpuShortcutBadgeClass}`}>b</span>
                            </div>
                            <span className={`${compactToolLabelClass} ${effectiveJianpuAccidental === 'b' ? 'text-indigo-600' : 'text-gray-500'}`}>{copy.editor.flat}</span>
                          </button>
                          <button
                            onClick={() => setSelectedJianpuDuration('eighth')}
                            disabled={!canUseEighthDuration && effectiveJianpuDuration !== 'eighth'}
                            className={`flex flex-col items-center ${compactToolButtonClass} ${effectiveJianpuDuration === 'eighth' ? 'bg-indigo-50' : 'hover:bg-indigo-50'} ${!canUseEighthDuration && effectiveJianpuDuration !== 'eighth' ? 'opacity-35 cursor-not-allowed hover:bg-transparent' : ''}`}
                            title={showEighthQuarterBlocked ? `${copy.editor.eighthNote} · ${copy.editor.cannotChangeToQuarter}` : copy.editor.eighthNote}
                            aria-keyshortcuts="E"
                          >
                            <div className={`relative ${compactToolIconBoxClass} ${effectiveJianpuDuration === 'eighth' ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                              {renderJianpuDurationGlyph('eighth')}
                              <span className={`absolute -right-1 -top-1 rounded-md border font-mono font-bold ${effectiveJianpuDuration === 'eighth' ? activeJianpuShortcutBadgeClass : inactiveJianpuShortcutBadgeClass}`}>E</span>
                            </div>
                            <span className={`${compactToolLabelClass} ${effectiveJianpuDuration === 'eighth' ? 'text-indigo-600' : 'text-gray-500'}`}>1/8</span>
                          </button>
                          <button
                            onClick={() => setSelectedJianpuDuration('sixteenth')}
                            disabled={!canUseSixteenthDuration && effectiveJianpuDuration !== 'sixteenth'}
                            className={`flex flex-col items-center ${compactToolButtonClass} ${effectiveJianpuDuration === 'sixteenth' ? 'bg-indigo-50' : 'hover:bg-indigo-50'} ${!canUseSixteenthDuration && effectiveJianpuDuration !== 'sixteenth' ? 'opacity-35 cursor-not-allowed hover:bg-transparent' : ''}`}
                            title={showSixteenthQuarterBlocked ? `${copy.editor.sixteenthNote} · ${copy.editor.cannotChangeToQuarter}` : copy.editor.sixteenthNote}
                            aria-keyshortcuts="S"
                          >
                            <div className={`relative ${compactToolIconBoxClass} ${effectiveJianpuDuration === 'sixteenth' ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                              {renderJianpuDurationGlyph('sixteenth')}
                              <span className={`absolute -right-1 -top-1 rounded-md border font-mono font-bold ${effectiveJianpuDuration === 'sixteenth' ? activeJianpuShortcutBadgeClass : inactiveJianpuShortcutBadgeClass}`}>S</span>
                            </div>
                            <span className={`${compactToolLabelClass} ${effectiveJianpuDuration === 'sixteenth' ? 'text-indigo-600' : 'text-gray-500'}`}>1/16</span>
                          </button>
	                          <button
	                            onClick={toggleSelectedJianpuDot}
	                            disabled={Boolean(effectiveJianpuTriplet || (jianpuInsertAvailability && !jianpuInsertAvailability.canDot && !effectiveJianpuDotted))}
	                            className={`flex flex-col items-center ${compactToolButtonClass} ${effectiveJianpuDotted ? 'bg-indigo-50' : 'hover:bg-indigo-50'} ${effectiveJianpuTriplet || (jianpuInsertAvailability && !jianpuInsertAvailability.canDot && !effectiveJianpuDotted) ? 'opacity-35 cursor-not-allowed hover:bg-transparent' : ''}`}
	                            title={copy.editor.toggleDot}
	                            aria-keyshortcuts="."
	                          >
                            <div className={`relative ${compactToolIconBoxClass} ${effectiveJianpuDotted ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                              <div className="w-1.5 h-1.5 bg-current rounded-full" />
                              <span className={`absolute -right-1 -top-1 rounded-md border font-mono font-bold ${effectiveJianpuDotted ? activeJianpuShortcutBadgeClass : inactiveJianpuShortcutBadgeClass}`}>.</span>
                            </div>
	                            <span className={`${compactToolLabelClass} ${effectiveJianpuDotted ? 'text-indigo-600' : 'text-gray-500'}`}>{copy.editor.dot}</span>
	                          </button>
	                          <button
	                            onClick={toggleSelectedJianpuTriplet}
	                            disabled={!canUseTripletDuration}
	                            className={`flex flex-col items-center ${compactToolButtonClass} ${effectiveJianpuTriplet ? 'bg-indigo-50' : 'hover:bg-indigo-50'} ${!canUseTripletDuration ? 'opacity-35 cursor-not-allowed hover:bg-transparent' : ''}`}
	                            title="三連音"
	                            aria-keyshortcuts="Shift+T"
	                          >
	                            <div className={`relative ${compactToolIconBoxClass} ${effectiveJianpuTriplet ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
	                              {renderJianpuTripletGlyph()}
	                              <span className={`absolute -right-1 -top-1 rounded-md border font-mono font-bold ${effectiveJianpuTriplet ? activeJianpuShortcutBadgeClass : inactiveJianpuShortcutBadgeClass}`}>⇧T</span>
	                            </div>
	                            <span className={`${compactToolLabelClass} ${effectiveJianpuTriplet ? 'text-indigo-600' : 'text-gray-500'}`}>3連</span>
	                          </button>
	                          <button
	                            onClick={toggleSelectedJianpuSlur}
                            className={`flex flex-col items-center ${compactToolButtonClass} ${effectiveJianpuTied ? 'bg-indigo-50' : 'hover:bg-indigo-50'}`}
                            title={copy.editor.toggleTieSlur}
                            aria-keyshortcuts="T"
                          >
                            <div className={`relative ${compactToolIconBoxClass} ${effectiveJianpuTied ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                              {renderJianpuTieGlyph()}
                              <span className={`absolute -right-1 -top-1 rounded-md border font-mono font-bold ${effectiveJianpuTied ? activeJianpuShortcutBadgeClass : inactiveJianpuShortcutBadgeClass}`}>T</span>
                            </div>
                            <span className={`${compactToolLabelClass} ${effectiveJianpuTied ? 'text-indigo-600' : 'text-gray-500'}`}>{copy.editor.tie}</span>
                          </button>
                          <button
                            onClick={() => clearSelectedJianpuContent('backspace')}
                            className="flex flex-col items-center rounded-xl p-1.5 text-red-600 transition-colors group hover:bg-red-50"
                            title={copy.editor.clear}
                          >
                            <div className={`${compactToolIconBoxClass} bg-red-100 text-red-600 group-hover:bg-red-600 group-hover:text-white`}>
                              <Trash2 size={16} />
                            </div>
                            <span className={compactToolLabelClass}>{copy.editor.clear}</span>
                          </button>
                        </div>
                        <div className="grid w-full grid-cols-9 gap-0.5">
                          {[
                            ['1', 'Do'],
                            ['2', 'Re'],
                            ['3', 'Mi'],
                            ['4', 'Fa'],
                            ['5', 'Sol'],
                            ['6', 'La'],
                            ['7', 'Ti']
                          ].map(([pitch, label]) => (
                            <button
                              key={pitch}
                              onClick={() => insertOrReplaceJianpuPitch(pitch)}
                              className={`flex flex-col items-center ${compactToolButtonClass} hover:bg-indigo-50`}
                              title={`Insert ${pitch}`}
                            >
                              <div className={`${compactToolIconBoxClass} bg-slate-100 text-slate-700 group-hover:bg-slate-700 group-hover:text-white`}>
                                <span className="font-bold">{pitch}</span>
                              </div>
                              <span className={compactToolLabelClass}>{label}</span>
                            </button>
                          ))}
                          <button
                            onClick={() => insertOrReplaceJianpuPitch('0')}
                            className={`flex flex-col items-center ${compactToolButtonClass} hover:bg-indigo-50`}
                            title={copy.editor.insertRest}
                          >
                            <div className={`${compactToolIconBoxClass} bg-slate-100 text-slate-700 group-hover:bg-slate-700 group-hover:text-white`}>
                              <span className="font-bold">0</span>
                            </div>
                            <span className={compactToolLabelClass}>{copy.editor.rest}</span>
                          </button>
                          <button
                            onClick={insertJianpuSustainBeat}
                            className={`flex flex-col items-center ${compactToolButtonClass} hover:bg-indigo-50`}
                            title={copy.editor.sustainNextBeat}
                          >
                            <div className={`${compactToolIconBoxClass} bg-slate-100 text-slate-700 group-hover:bg-slate-700 group-hover:text-white`}>
                              <span className="font-bold text-lg leading-none">-</span>
                            </div>
                            <span className={compactToolLabelClass}>{copy.editor.hold}</span>
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                      <div className={`${isCompactSelectionToolbar ? 'grid w-full grid-cols-5 gap-0.5' : compactToolbarRowClass} ${isCompactSelectionToolbar ? '[&>button]:min-w-0 [&>button]:gap-0.5 [&>button]:p-1.5 [&>button>div:first-child]:h-7 [&>button>div:first-child]:w-7 [&>button>span:last-child]:text-[9px] [&>button>span:last-child]:leading-none' : ''}`}>
                      <button
                        onClick={() => setSelectedJianpuOctave(-1)}
                        className={`flex flex-col items-center ${compactToolButtonClass} ${effectiveJianpuOctave < 0 ? 'bg-indigo-50' : 'hover:bg-indigo-50'}`}
                        title={copy.editor.lowOctave}
                        aria-keyshortcuts="ArrowDown L"
                      >
                        <div className={`relative ${compactToolIconBoxClass} ${effectiveJianpuOctave < 0 ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                          {renderJianpuOctaveGlyph('low')}
                          <span className={`absolute -right-1 -top-1 rounded-md border font-mono font-bold ${effectiveJianpuOctave < 0 ? activeJianpuShortcutBadgeClass : inactiveJianpuShortcutBadgeClass}`}>L</span>
                        </div>
                        <span className={`${compactToolLabelClass} ${effectiveJianpuOctave < 0 ? 'text-indigo-600' : 'text-gray-500'}`}>{copy.editor.low}</span>
                      </button>

                      <button
                        onClick={() => setSelectedJianpuOctave(1)}
                        className={`flex flex-col items-center ${compactToolButtonClass} ${effectiveJianpuOctave > 0 ? 'bg-indigo-50' : 'hover:bg-indigo-50'}`}
                        title={copy.editor.highOctave}
                        aria-keyshortcuts="ArrowUp H"
                      >
                        <div className={`relative ${compactToolIconBoxClass} ${effectiveJianpuOctave > 0 ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                          {renderJianpuOctaveGlyph('high')}
                          <span className={`absolute -right-1 -top-1 rounded-md border font-mono font-bold ${effectiveJianpuOctave > 0 ? activeJianpuShortcutBadgeClass : inactiveJianpuShortcutBadgeClass}`}>H</span>
                        </div>
                        <span className={`${compactToolLabelClass} ${effectiveJianpuOctave > 0 ? 'text-indigo-600' : 'text-gray-500'}`}>{copy.editor.high}</span>
                      </button>

                      <button
                        onClick={() => setSelectedJianpuAccidental('#')}
                        className={`flex flex-col items-center ${compactToolButtonClass} ${effectiveJianpuAccidental === '#' ? 'bg-indigo-50' : 'hover:bg-indigo-50'}`}
                        title={copy.editor.sharpNote}
                        aria-keyshortcuts="#"
                      >
                        <div className={`relative ${compactToolIconBoxClass} ${effectiveJianpuAccidental === '#' ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                          <span className="text-base font-bold leading-none">#</span>
                          <span className={`absolute -right-1 -top-1 rounded-md border font-mono font-bold ${effectiveJianpuAccidental === '#' ? activeJianpuShortcutBadgeClass : inactiveJianpuShortcutBadgeClass}`}>#</span>
                        </div>
                        <span className={`${compactToolLabelClass} ${effectiveJianpuAccidental === '#' ? 'text-indigo-600' : 'text-gray-500'}`}>{copy.editor.sharp}</span>
                      </button>

                      <button
                        onClick={() => setSelectedJianpuAccidental('b')}
                        className={`flex flex-col items-center ${compactToolButtonClass} ${effectiveJianpuAccidental === 'b' ? 'bg-indigo-50' : 'hover:bg-indigo-50'}`}
                        title={copy.editor.flatNote}
                        aria-keyshortcuts="B"
                      >
                        <div className={`relative ${compactToolIconBoxClass} ${effectiveJianpuAccidental === 'b' ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                          <span className="text-base font-bold leading-none">♭</span>
                          <span className={`absolute -right-1 -top-1 rounded-md border font-mono font-bold ${effectiveJianpuAccidental === 'b' ? activeJianpuShortcutBadgeClass : inactiveJianpuShortcutBadgeClass}`}>b</span>
                        </div>
                        <span className={`${compactToolLabelClass} ${effectiveJianpuAccidental === 'b' ? 'text-indigo-600' : 'text-gray-500'}`}>{copy.editor.flat}</span>
                      </button>

                      <button
                        onClick={() => setSelectedJianpuDuration('eighth')}
                        disabled={!canUseEighthDuration && effectiveJianpuDuration !== 'eighth'}
                        className={`flex flex-col items-center ${compactToolButtonClass} ${effectiveJianpuDuration === 'eighth' ? 'bg-indigo-50' : 'hover:bg-indigo-50'} ${!canUseEighthDuration && effectiveJianpuDuration !== 'eighth' ? 'opacity-35 cursor-not-allowed hover:bg-transparent' : ''}`}
                        title={showEighthQuarterBlocked ? `${copy.editor.eighthNote} · ${copy.editor.cannotChangeToQuarter}` : copy.editor.eighthNote}
                        aria-keyshortcuts="E"
                      >
                        <div className={`relative ${compactToolIconBoxClass} ${effectiveJianpuDuration === 'eighth' ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                          {renderJianpuDurationGlyph('eighth')}
                          <span className={`absolute -right-1 -top-1 rounded-md border font-mono font-bold ${effectiveJianpuDuration === 'eighth' ? activeJianpuShortcutBadgeClass : inactiveJianpuShortcutBadgeClass}`}>E</span>
                        </div>
                        <span className={`${compactToolLabelClass} ${effectiveJianpuDuration === 'eighth' ? 'text-indigo-600' : 'text-gray-500'}`}>1/8</span>
                      </button>

                      <button
                        onClick={() => setSelectedJianpuDuration('sixteenth')}
                        disabled={!canUseSixteenthDuration && effectiveJianpuDuration !== 'sixteenth'}
                        className={`flex flex-col items-center ${compactToolButtonClass} ${effectiveJianpuDuration === 'sixteenth' ? 'bg-indigo-50' : 'hover:bg-indigo-50'} ${!canUseSixteenthDuration && effectiveJianpuDuration !== 'sixteenth' ? 'opacity-35 cursor-not-allowed hover:bg-transparent' : ''}`}
                        title={showSixteenthQuarterBlocked ? `${copy.editor.sixteenthNote} · ${copy.editor.cannotChangeToQuarter}` : copy.editor.sixteenthNote}
                        aria-keyshortcuts="S"
                      >
                        <div className={`relative ${compactToolIconBoxClass} ${effectiveJianpuDuration === 'sixteenth' ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                          {renderJianpuDurationGlyph('sixteenth')}
                          <span className={`absolute -right-1 -top-1 rounded-md border font-mono font-bold ${effectiveJianpuDuration === 'sixteenth' ? activeJianpuShortcutBadgeClass : inactiveJianpuShortcutBadgeClass}`}>S</span>
                        </div>
                        <span className={`${compactToolLabelClass} ${effectiveJianpuDuration === 'sixteenth' ? 'text-indigo-600' : 'text-gray-500'}`}>1/16</span>
                      </button>

	                      <button
	                        onClick={toggleSelectedJianpuDot}
	                        disabled={Boolean(effectiveJianpuTriplet || (jianpuInsertAvailability && !jianpuInsertAvailability.canDot && !effectiveJianpuDotted))}
	                        className={`flex flex-col items-center ${compactToolButtonClass} ${effectiveJianpuDotted ? 'bg-indigo-50' : 'hover:bg-indigo-50'} ${effectiveJianpuTriplet || (jianpuInsertAvailability && !jianpuInsertAvailability.canDot && !effectiveJianpuDotted) ? 'opacity-35 cursor-not-allowed hover:bg-transparent' : ''}`}
	                        title={copy.editor.toggleDot}
	                        aria-keyshortcuts="."
	                      >
                        <div className={`relative ${compactToolIconBoxClass} ${effectiveJianpuDotted ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                          <div className="w-1.5 h-1.5 bg-current rounded-full" />
                          <span className={`absolute -right-1 -top-1 rounded-md border font-mono font-bold ${effectiveJianpuDotted ? activeJianpuShortcutBadgeClass : inactiveJianpuShortcutBadgeClass}`}>.</span>
                        </div>
	                        <span className={`${compactToolLabelClass} ${effectiveJianpuDotted ? 'text-indigo-600' : 'text-gray-500'}`}>{copy.editor.dot}</span>
	                      </button>

	                      <button
	                        onClick={toggleSelectedJianpuTriplet}
	                        disabled={!canUseTripletDuration}
	                        className={`flex flex-col items-center ${compactToolButtonClass} ${effectiveJianpuTriplet ? 'bg-indigo-50' : 'hover:bg-indigo-50'} ${!canUseTripletDuration ? 'opacity-35 cursor-not-allowed hover:bg-transparent' : ''}`}
	                        title="三連音"
	                        aria-keyshortcuts="Shift+T"
	                      >
	                        <div className={`relative ${compactToolIconBoxClass} ${effectiveJianpuTriplet ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
	                          {renderJianpuTripletGlyph()}
	                          <span className={`absolute -right-1 -top-1 rounded-md border font-mono font-bold ${effectiveJianpuTriplet ? activeJianpuShortcutBadgeClass : inactiveJianpuShortcutBadgeClass}`}>⇧T</span>
	                        </div>
	                        <span className={`${compactToolLabelClass} ${effectiveJianpuTriplet ? 'text-indigo-600' : 'text-gray-500'}`}>3連</span>
	                      </button>

	                      <button
	                        onClick={toggleSelectedJianpuSlur}
                        className={`flex flex-col items-center ${compactToolButtonClass} ${effectiveJianpuTied ? 'bg-indigo-50' : 'hover:bg-indigo-50'}`}
                        title={copy.editor.toggleTieSlur}
                        aria-keyshortcuts="T"
                      >
                        <div className={`relative ${compactToolIconBoxClass} ${effectiveJianpuTied ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                          {renderJianpuTieGlyph()}
                          <span className={`absolute -right-1 -top-1 rounded-md border font-mono font-bold ${effectiveJianpuTied ? activeJianpuShortcutBadgeClass : inactiveJianpuShortcutBadgeClass}`}>T</span>
                        </div>
                        <span className={`${compactToolLabelClass} ${effectiveJianpuTied ? 'text-indigo-600' : 'text-gray-500'}`}>{copy.editor.tie}</span>
                      </button>
                    </div>

                    {jianpuDurationBlockedHint && (
                      <div className="px-2 text-[11px] font-semibold text-amber-600">
                        {jianpuDurationBlockedHint}
                      </div>
                    )}

                    <div className={compactToolbarRowClass}>
                      <button
                        onClick={() => insertOrReplaceJianpuPitch('1')}
                        className="flex flex-col items-center gap-1 p-2 hover:bg-indigo-50 rounded-xl transition-colors group"
                        title="Insert 1"
                      >
                        <div className="w-8 h-8 bg-slate-100 text-slate-700 rounded-lg flex items-center justify-center group-hover:bg-slate-700 group-hover:text-white transition-colors">
                          <span className="font-bold">1</span>
                        </div>
                        <span className="text-[10px] font-bold text-gray-500">Do</span>
                      </button>

                      <button
                        onClick={() => insertOrReplaceJianpuPitch('2')}
                        className="flex flex-col items-center gap-1 p-2 hover:bg-indigo-50 rounded-xl transition-colors group"
                        title="Insert 2"
                      >
                        <div className="w-8 h-8 bg-slate-100 text-slate-700 rounded-lg flex items-center justify-center group-hover:bg-slate-700 group-hover:text-white transition-colors">
                          <span className="font-bold">2</span>
                        </div>
                        <span className="text-[10px] font-bold text-gray-500">Re</span>
                      </button>

                      <button
                        onClick={() => insertOrReplaceJianpuPitch('3')}
                        className="flex flex-col items-center gap-1 p-2 hover:bg-indigo-50 rounded-xl transition-colors group"
                        title="Insert 3"
                      >
                        <div className="w-8 h-8 bg-slate-100 text-slate-700 rounded-lg flex items-center justify-center group-hover:bg-slate-700 group-hover:text-white transition-colors">
                          <span className="font-bold">3</span>
                        </div>
                        <span className="text-[10px] font-bold text-gray-500">Mi</span>
                      </button>

                      <button
                        onClick={() => insertOrReplaceJianpuPitch('4')}
                        className="flex flex-col items-center gap-1 p-2 hover:bg-indigo-50 rounded-xl transition-colors group"
                        title="Insert 4"
                      >
                        <div className="w-8 h-8 bg-slate-100 text-slate-700 rounded-lg flex items-center justify-center group-hover:bg-slate-700 group-hover:text-white transition-colors">
                          <span className="font-bold">4</span>
                        </div>
                        <span className="text-[10px] font-bold text-gray-500">Fa</span>
                      </button>

                      <button
                        onClick={() => insertOrReplaceJianpuPitch('5')}
                        className="flex flex-col items-center gap-1 p-2 hover:bg-indigo-50 rounded-xl transition-colors group"
                        title="Insert 5"
                      >
                        <div className="w-8 h-8 bg-slate-100 text-slate-700 rounded-lg flex items-center justify-center group-hover:bg-slate-700 group-hover:text-white transition-colors">
                          <span className="font-bold">5</span>
                        </div>
                        <span className="text-[10px] font-bold text-gray-500">Sol</span>
                      </button>

                      <button
                        onClick={() => insertOrReplaceJianpuPitch('6')}
                        className="flex flex-col items-center gap-1 p-2 hover:bg-indigo-50 rounded-xl transition-colors group"
                        title="Insert 6"
                      >
                        <div className="w-8 h-8 bg-slate-100 text-slate-700 rounded-lg flex items-center justify-center group-hover:bg-slate-700 group-hover:text-white transition-colors">
                          <span className="font-bold">6</span>
                        </div>
                        <span className="text-[10px] font-bold text-gray-500">La</span>
                      </button>

                      <button
                        onClick={() => insertOrReplaceJianpuPitch('7')}
                        className="flex flex-col items-center gap-1 p-2 hover:bg-indigo-50 rounded-xl transition-colors group"
                        title="Insert 7"
                      >
                        <div className="w-8 h-8 bg-slate-100 text-slate-700 rounded-lg flex items-center justify-center group-hover:bg-slate-700 group-hover:text-white transition-colors">
                          <span className="font-bold">7</span>
                        </div>
                        <span className="text-[10px] font-bold text-gray-500">Ti</span>
                      </button>

                      <button
                        onClick={() => insertOrReplaceJianpuPitch('0')}
                        className="flex flex-col items-center gap-1 p-2 hover:bg-indigo-50 rounded-xl transition-colors group"
                        title={copy.editor.insertRest}
                      >
                        <div className="w-8 h-8 bg-slate-100 text-slate-700 rounded-lg flex items-center justify-center group-hover:bg-slate-700 group-hover:text-white transition-colors">
                          <span className="font-bold">0</span>
                        </div>
                        <span className="text-[10px] font-bold text-gray-500">{copy.editor.rest}</span>
                      </button>

                      <button
                        onClick={insertJianpuSustainBeat}
                        className="flex flex-col items-center gap-1 p-2 hover:bg-indigo-50 rounded-xl transition-colors group"
                        title={copy.editor.sustainNextBeat}
                      >
                        <div className="w-8 h-8 bg-slate-100 text-slate-700 rounded-lg flex items-center justify-center group-hover:bg-slate-700 group-hover:text-white transition-colors">
                          <span className="font-bold text-lg leading-none">-</span>
                        </div>
                        <span className="text-[10px] font-bold text-gray-500">{copy.editor.hold}</span>
                      </button>
                    </div>
                    </>
                    )}
                  </div>
                </>
              ) : selection.type === 'chord' ? (
                <>
                  <button
                    onClick={() => applyTransformation('push')}
                    className={chordToolbarButtonClass}
                    title={copy.editor.pushTitle}
                  >
                    <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <ChordTimingArrow marker="<" className="w-6 h-4.5" />
                    </div>
                    <span className={chordToolbarLabelClass}>{copy.editor.push}</span>
                  </button>

                  <button type="button"
                    onClick={() => applyTransformation('quarter-push')}
                    className={chordToolbarButtonClass}
                    aria-label={language === 'zh' ? '提前 ¼ 拍' : 'Quarter-beat push'}
                    aria-pressed={selection.text.includes(QUARTER_BEAT_PUSH)}
                    title={language === 'zh' ? '提前 ¼ 拍' : 'A quarter beat early'}
                  >
                    <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors motion-reduce:transition-none">
                      <ChordTimingArrow marker={QUARTER_BEAT_PUSH} className="w-6 h-4.5" />
                    </div>
                    <span className={chordToolbarLabelClass}>{language === 'zh' ? '提前 ¼ 拍' : '¼ early'}</span>
                  </button>

                  <button
                    onClick={() => applyTransformation('pull')}
                    className={chordToolbarButtonClass}
                    title={copy.editor.pullTitle}
                  >
                    <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <ChordTimingArrow marker=">" className="w-6 h-4.5" />
                    </div>
                    <span className={chordToolbarLabelClass}>{copy.editor.pull}</span>
                  </button>

                  <button
                    onClick={() => applyTransformation('accent')}
                    className={chordToolbarButtonClass}
                    title={copy.editor.accentTitle}
                  >
                    <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 8l12 4-12 4" />
                      </svg>
                    </div>
                    <span className={chordToolbarLabelClass}>{copy.editor.accent}</span>
                  </button>

                  <button
                    onClick={() => applyTransformation('fermata')}
                    className={chordToolbarButtonClass}
                    title={copy.editor.fermataTitle}
                  >
                    <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <span className="font-rhythm text-[22px] leading-none select-none whitespace-pre -translate-y-[1px]">ß</span>
                    </div>
                    <span className={chordToolbarLabelClass}>{copy.editor.fermata}</span>
                  </button>

                  <button
                    onClick={() => applyTransformation('rest1')}
                    className={chordToolbarButtonClass}
                    title={copy.editor.wholeRest}
                  >
                    <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <span className="font-rhythm text-[20px] leading-none select-none whitespace-pre -translate-y-[1px]">
                        {getRestGlyph('w')}
                      </span>
                    </div>
                    <span className={chordToolbarLabelClass}>{copy.editor.wholeRestShort}</span>
                  </button>

                  <button
                    onClick={() => applyTransformation('rest2')}
                    className={chordToolbarButtonClass}
                    title={copy.editor.halfRest}
                  >
                    <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <span className="font-rhythm text-[20px] leading-none select-none whitespace-pre translate-y-[1px]">
                        {getRestGlyph('h')}
                      </span>
                    </div>
                    <span className={chordToolbarLabelClass}>{copy.editor.halfRestShort}</span>
                  </button>

                  <button
                    onClick={() => applyTransformation('rest')}
                    className={chordToolbarButtonClass}
                    title={copy.editor.quarterRest}
                  >
                    <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <span className="font-rhythm text-[20px] leading-none select-none whitespace-pre -translate-y-[1px]">
                        {getRestGlyph('q')}
                      </span>
                    </div>
                    <span className={chordToolbarLabelClass}>{copy.editor.quarterRestShort}</span>
                  </button>

                  <button
                    onClick={() => applyTransformation('rest8')}
                    className={chordToolbarButtonClass}
                    title={copy.editor.eighthRest}
                  >
                    <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <span className="font-rhythm text-[20px] leading-none select-none whitespace-pre translate-y-[1px]">
                        {getRestGlyph('e')}
                      </span>
                    </div>
                    <span className={chordToolbarLabelClass}>{copy.editor.eighthRestShort}</span>
                  </button>

                  <button
                    onClick={() => applyTransformation('multirest')}
                    className={chordToolbarButtonClass}
                    title={language === 'zh' ? '多小節休止' : 'Multi-measure rest'}
                  >
                    <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <svg viewBox="0 0 24 14" className="w-5 h-3" aria-hidden="true">
                        <line x1="2" y1="1" x2="2" y2="13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                        <line x1="22" y1="1" x2="22" y2="13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                        <rect x="2" y="5" width="20" height="4" fill="currentColor" />
                      </svg>
                    </div>
                    <span className={chordToolbarLabelClass}>{language === 'zh' ? '多小節' : 'Multi'}</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => insertRhythmToken('w')}
                    className="flex flex-col items-center gap-1 p-2 hover:bg-indigo-50 rounded-xl transition-colors group"
                    title={copy.editor.wholeNote}
                  >
                    <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <span className="font-rhythm text-lg leading-none">𝅝</span>
                    </div>
                    <span className="text-[10px] font-bold text-gray-500">1</span>
                  </button>

                  <button
                    onClick={() => insertRhythmToken('h')}
                    className="flex flex-col items-center gap-1 p-2 hover:bg-indigo-50 rounded-xl transition-colors group"
                    title={copy.editor.halfNote}
                  >
                    <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <span className="font-rhythm text-lg leading-none">𝅗𝅥</span>
                    </div>
                    <span className="text-[10px] font-bold text-gray-500">1/2</span>
                  </button>

                  <button
                    onClick={() => insertRhythmToken('q')}
                    className="flex flex-col items-center gap-1 p-2 hover:bg-indigo-50 rounded-xl transition-colors group"
                    title={copy.editor.quarterNote}
                  >
                    <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <span className="font-rhythm text-lg leading-none">♩</span>
                    </div>
                    <span className="text-[10px] font-bold text-gray-500">1/4</span>
                  </button>

                  <button
                    onClick={() => insertRhythmToken('q3')}
                    className="flex flex-col items-center gap-1 p-2 hover:bg-indigo-50 rounded-xl transition-colors group"
                    title={`${copy.editor.quarterNote} triplet`}
                  >
                    <div className="relative w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <span className="font-rhythm text-lg leading-none">♩</span>
                      <span className="absolute right-1 top-0.5 text-[9px] font-black leading-none">3</span>
                    </div>
                    <span className="text-[10px] font-bold text-gray-500">1/4 3</span>
                  </button>

                  <button
                    onClick={() => insertRhythmToken('e')}
                    className="flex flex-col items-center gap-1 p-2 hover:bg-indigo-50 rounded-xl transition-colors group"
                    title={copy.editor.eighthNote}
                  >
                    <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <span className="font-rhythm text-lg leading-none">♪</span>
                    </div>
                    <span className="text-[10px] font-bold text-gray-500">1/8</span>
                  </button>

                  <button
                    onClick={() => insertRhythmToken('e3')}
                    className="flex flex-col items-center gap-1 p-2 hover:bg-indigo-50 rounded-xl transition-colors group"
                    title={`${copy.editor.eighthNote} triplet`}
                  >
                    <div className="relative w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <span className="font-rhythm text-lg leading-none">♪</span>
                      <span className="absolute right-1 top-0.5 text-[9px] font-black leading-none">3</span>
                    </div>
                    <span className="text-[10px] font-bold text-gray-500">1/8 3</span>
                  </button>

                  <button
                    onClick={() => insertRhythmToken('s3')}
                    className="flex flex-col items-center gap-1 p-2 hover:bg-indigo-50 rounded-xl transition-colors group"
                    title={`${copy.editor.sixteenthNote} triplet`}
                  >
                    <div className="relative w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <span className="font-rhythm text-lg leading-none">♬</span>
                      <span className="absolute right-1 top-0.5 text-[9px] font-black leading-none">3</span>
                    </div>
                    <span className="text-[10px] font-bold text-gray-500">1/16 3</span>
                  </button>

                  <button
                    onClick={() => insertRhythmToken('s')}
                    className="flex flex-col items-center gap-1 p-2 hover:bg-indigo-50 rounded-xl transition-colors group"
                    title={copy.editor.sixteenthNote}
                  >
                    <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <span className="font-rhythm text-lg leading-none">♬</span>
                    </div>
                    <span className="text-[10px] font-bold text-gray-500">1/16</span>
                  </button>

                  <button
                    onClick={toggleRhythmDot}
                    disabled={Boolean(selectedRhythmEditorEvent?.triplet || selectedRhythmEditorEvent?.isSlash)}
                    className={`flex flex-col items-center gap-1 p-2 rounded-xl transition-colors group ${selectedRhythmEditorEvent?.dotted ? 'bg-indigo-50' : 'hover:bg-indigo-50'} ${selectedRhythmEditorEvent?.triplet || selectedRhythmEditorEvent?.isSlash ? 'opacity-35 cursor-not-allowed hover:bg-transparent' : ''}`}
                    title={copy.editor.toggleDot}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${selectedRhythmEditorEvent?.dotted ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                      <div className="w-2 h-2 bg-current rounded-full" />
                    </div>
                    <span className={`text-[10px] font-bold ${selectedRhythmEditorEvent?.dotted ? 'text-indigo-600' : 'text-gray-500'}`}>{copy.editor.dot}</span>
                  </button>

                  <button
                    onClick={toggleRhythmAccent}
                    disabled={Boolean(selectedRhythmEditorEvent?.isRest || selectedRhythmEditorEvent?.isSlash)}
                    className={`flex flex-col items-center gap-1 p-2 rounded-xl transition-colors group ${selectedRhythmEditorEvent?.accent ? 'bg-indigo-50' : 'hover:bg-indigo-50'} ${selectedRhythmEditorEvent?.isRest || selectedRhythmEditorEvent?.isSlash ? 'opacity-35 cursor-not-allowed hover:bg-transparent' : ''}`}
                    title={copy.editor.toggleAccent}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${selectedRhythmEditorEvent?.accent ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 9l12 3-12 3" />
                      </svg>
                    </div>
                    <span className={`text-[10px] font-bold ${selectedRhythmEditorEvent?.accent ? 'text-indigo-600' : 'text-gray-500'}`}>{copy.editor.accent}</span>
                  </button>

                  <button
                    onClick={toggleRhythmTie}
                    disabled={Boolean(selectedRhythmEditorEvent?.isRest || selectedRhythmEditorEvent?.isSlash)}
                    className={`flex flex-col items-center gap-1 p-2 rounded-xl transition-colors group ${selectedRhythmEditorEvent?.tieAfter ? 'bg-indigo-50' : 'hover:bg-indigo-50'} ${selectedRhythmEditorEvent?.isRest || selectedRhythmEditorEvent?.isSlash ? 'opacity-35 cursor-not-allowed hover:bg-transparent' : ''}`}
                    title={copy.editor.toggleTie}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${selectedRhythmEditorEvent?.tieAfter ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                      <Link size={16} />
                    </div>
                    <span className={`text-[10px] font-bold ${selectedRhythmEditorEvent?.tieAfter ? 'text-indigo-600' : 'text-gray-500'}`}>{copy.editor.tie}</span>
                  </button>

                  <button
                    onClick={() => insertRhythmToken('/')}
                    className={`flex flex-col items-center gap-1 p-2 rounded-xl transition-colors group ${selectedRhythmEditorEvent?.isSlash ? 'bg-indigo-50' : 'hover:bg-indigo-50'}`}
                    title={language === 'zh' ? '插入節奏佔用拍' : 'Insert rhythm slash placeholder'}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${selectedRhythmEditorEvent?.isSlash ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                      <span className="text-[20px] leading-none"><BeatSlashGlyph /></span>
                    </div>
                    <span className={`text-[10px] font-bold ${selectedRhythmEditorEvent?.isSlash ? 'text-indigo-600' : 'text-gray-500'}`}>/</span>
                  </button>

                  <div className="w-px h-8 bg-gray-100 mx-1" />

                  <button
                    onClick={() => insertRhythmToken('wr')}
                    className="flex flex-col items-center gap-1 p-2 hover:bg-indigo-50 rounded-xl transition-colors group"
                    title={copy.editor.wholeRest}
                  >
                    <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <span className="font-rhythm text-lg leading-none">𝄻</span>
                    </div>
                    <span className="text-[10px] font-bold text-gray-500">{copy.editor.wholeRestShort}</span>
                  </button>

                  <button
                    onClick={() => insertRhythmToken('hr')}
                    className="flex flex-col items-center gap-1 p-2 hover:bg-indigo-50 rounded-xl transition-colors group"
                    title={copy.editor.halfRest}
                  >
                    <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <span className="font-rhythm text-lg leading-none">𝄼</span>
                    </div>
                    <span className="text-[10px] font-bold text-gray-500">{copy.editor.halfRestShort}</span>
                  </button>

                  <button
                    onClick={() => insertRhythmToken('qr')}
                    className="flex flex-col items-center gap-1 p-2 hover:bg-indigo-50 rounded-xl transition-colors group"
                    title={copy.editor.quarterRest}
                  >
                    <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <span className="font-rhythm text-lg leading-none">𝄽</span>
                    </div>
                    <span className="text-[10px] font-bold text-gray-500">{copy.editor.quarterRestShort}</span>
                  </button>

                  <button
                    onClick={() => insertRhythmToken('er')}
                    className="flex flex-col items-center gap-1 p-2 hover:bg-indigo-50 rounded-xl transition-colors group"
                    title={copy.editor.eighthRest}
                  >
                    <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <span className="font-rhythm text-lg leading-none">𝄾</span>
                    </div>
                    <span className="text-[10px] font-bold text-gray-500">{copy.editor.eighthRestShort}</span>
                  </button>

                  <button
                    onClick={() => insertRhythmToken('sr')}
                    className="flex flex-col items-center gap-1 p-2 hover:bg-indigo-50 rounded-xl transition-colors group"
                    title={copy.editor.sixteenthRest}
                  >
                    <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <span className="font-rhythm text-lg leading-none">𝄿</span>
                    </div>
                    <span className="text-[10px] font-bold text-gray-500">{copy.editor.sixteenthRestShort}</span>
                  </button>
                </>
              )}

              {!isCompactJianpuSelectionToolbar && (
                <>
                  <div className={toolbarDividerClass} />

                  <button
                    onClick={() => {
                      if (selection.type === 'rhythm') {
                        clearRhythmSelection('backspace');
                        return;
                      }

                      if (selection.type === 'riff') {
                        clearSelectedJianpuContent('backspace');
                        return;
                      }

                      applyTransformation('clear');
                    }}
                    className={`flex flex-col items-center ${compactToolButtonClass} hover:bg-red-50`}
                    title={copy.editor.clearFormatting}
                  >
                    <div className={`${compactToolIconBoxClass} bg-red-100 text-red-600 group-hover:bg-red-600 group-hover:text-white`}>
                      <Trash2 size={16} />
                    </div>
                    <span className={compactToolLabelClass}>{copy.editor.clear}</span>
                  </button>
                </>
              )}
            </div>

            <button
              onClick={() => setSelection(null)}
              className={`${isCompactSelectionToolbar ? 'ml-1 p-1.5' : 'ml-2 p-2'} text-gray-400 hover:text-gray-600`}
            >
              <Plus size={20} className="rotate-45" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SongEditor;
