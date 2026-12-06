import './PreviewKeyboard.css';
import { getChordSuggestionDegrees } from '../../lib/chordSuggestions';
import { applyRhythmVoiceCommand } from '../../lib/rhythmVoiceCommand';
import { AuditionPiano } from '../../lib/auditionPiano';
import { jianpuMidi } from '../../utils/jianpuUtils';
import ChordAuditionControl from './ChordAuditionControl';
import { useAuditionPreferences } from '../../hooks/useAuditionPreferences';
import {
  CHORD_ARTICULATION_OPTIONS, CHORD_FUNCTION_SHORTCUTS, CHORD_SYMBOL_OPTIONS, JIANPU_DURATION_SHORTCUTS, LONGER_DURATION_KEYS,
  NOTATION_ACCENT_SHORTCUT, NOTATION_REST_KEY, RHYTHM_ADJACENT_NOTE_KEYS, SHORTER_DURATION_KEYS, WORKSPACE_SHORTCUTS, isAuditionShortcut
} from '../../constants/keyboardShortcuts';
import KeyboardSurface from './KeyboardSurface';
import KeyboardEditActions from './KeyboardEditActions';
import SlidingSelection from '../ui/SlidingSelection';
import { AnimatedDisclosure, AnimatedPopover } from '../ui/InteractionMotion';
import { useIsPresent } from 'motion/react';
import { applyPickupEditorSong, toPickupEditorSong } from '../../lib/pickupEditing';
import { PICKUP_EDITOR_SECTION_ID, pickupTimeSignatureForUnits, resizePickup } from '../../utils/pickupUtils';
import BarlineGlyph from '../BarlineGlyph';
import { hasDoubleBarline } from '../../utils/barlines';
import TempoChangeControl from '../TempoChangeControl';
import UnmeteredChordsEditor from '../UnmeteredChordsEditor';
import { hasUnmeteredChords } from '../../utils/unmeteredChords';
import { canCloseBar, isClosedBar } from '../../utils/closedBar';
import { canSharePreviousBarWidth } from '../../utils/scoreRows';
import ChordSubdivisionsEditor from '../ChordSubdivisionsEditor';
import ChordBeatOffsetPicker from '../ChordBeatOffsetPicker';
import ChordTimingReviewEditor from './ChordTimingReviewEditor';
import {
  indexTimingReviews,
  inspectChartChordDrop,
  transferChartChord,
  timingBarKey,
  confirmChordTiming,
  moveChordToBeat,
  movableHarmony,
  type ChordBeatOffsetValue
} from '../../lib/chordTimingReview';
import ChordBeatStrip, { canSelectOffbeat, type OffbeatMoveControls } from './ChordBeatStrip';
import { getChordDisplaySlotOwnership, getChordTokenBeatSpan } from '../../utils/chordSlots';
import { parseDirectLetterChord } from '../../utils/chordSubdivisions';
import { getPhysicalChordCharacter } from '../../utils/chordPhysicalInput';
import { canOffsetChord, getChordBeatOffset } from '../../utils/chordBeatOffsets';
import { CHORD_TIMING_ARROW, QUARTER_BEAT_PUSH, TRAILING_CHORD_MODIFIERS, toggleChordModifier, type ChordModifier } from '../../utils/chordModifiers';
import NotationVoiceSelector from './NotationVoiceSelector';
import NotationColorControls from './NotationColorControls';
import KeyboardPopover, { KeyboardNotice } from './KeyboardPopover';
import { KeyboardKeyPreview, type KeyboardKeyPreviewHandle } from './useKeyboardKeyPreview';
import { useKeyboardTouchPress } from './useKeyboardTouchPress';
import { projectJianpuVoiceRun } from '../../lib/jianpuVoiceCommand';
import { primaryVoiceLabels } from '../../utils/primaryVoiceLabels';
import { projectNotationVoice, applyNotationVoiceDraft, isolateNotationVoiceCommand, type NotationVoice } from '../../lib/notationVoiceEditing';
import React from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Copy,
  Eraser,
  Keyboard,
  GripHorizontal,
  Minus,
  MoreHorizontal,
  Plus,
  Redo2,
  Scissors,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import type { AnnotationColorId, AppLanguage, Bar, Key, NavigationMarker, Song } from '../../types';
import {
  PREVIEW_NOTATION_MODES,
  type PreviewEditSession,
  type PreviewNotationCursor,
  type PreviewNotationMode
} from '../../lib/previewEditSession';
import type { PreviewEditorDeviceLayout } from '../../lib/previewEditorLayout';
import { getRestGlyph, parseRhythmNotation, parseTimeSignature } from '../../utils/rhythmUtils';
import { getJianpuDurationUnits, getJianpuGraceNotes, type JianpuInputMode, type JianpuGraceNote } from '../../utils/jianpuUtils';
import KeyPicker from '../KeyPicker';
import ChordTimingArrow from '../ChordTimingArrow';
import {
  applyJianpuCommand,
  getJianpuLinkAnchor,
  type JianpuLinkAnchor,
  JIANPU_BAR_FULL,
  getJianpuBarLayout,
  buildJianpuPitchContext,
  DEFAULT_JIANPU_INPUT_MODE,
  getJianpuInputModeAtCursor,
  getJianpuSelectedNoteAtCursor,
  type JianpuPitchContext,
  type JianpuAction
} from '../../lib/jianpuEditing';
import {
  applyRhythmEdit,
  getRhythmEventAtCursor,
  previousRhythmTieSource,
  type RhythmEditAction
} from '../../lib/rhythmEditing';
import {
  DEFAULT_RHYTHM_MARK_COLOR,
  DEFAULT_SPECIAL_CHORD_COLOR,
  DEFAULT_UNISON_MARK_COLOR
} from '../../constants/annotationColors';
import {
  applyBarKeyChange,
  convertDisplayedChordToStoredChord,
  convertStoredChordToDisplayedChord,
  findSongBar,
  getBeatCount,
  getBarChordInputText,
  getChordBeatSlots,
  getChordPlacementError,
  getEffectiveTimeSignatureForBar,
  getMultiMeasureRestPlacementError,
  getSongDisplayKeyStates,
  getBarDisplayKey,
  insertChordBeatBeforeSlot,
  isBarCompletelyEmpty,
  normalizeChordTextInput,
  setBarChordText,
  setChordAtBeatSlot,
  setChordBeatOffset,
  setMultiMeasureRestAtBar,
  toggleEndingNumber,
  togglePreviousBarWidth,
  updateEditableBarFields,
  updateBarById
} from '../../lib/songEditing';
import { getTransposeOffset, isNashville, parseNashvilleToChord, transposeKeyWithPreference } from '../../utils/musicUtils';
import {
  JianpuInputGlyph,
  JianpuTripletKeyGlyph,
  RhythmStaffKeyGlyph
} from './NotationKeyGlyphs';
import BeatSlashGlyph from '../BeatSlashGlyph';
import BarRepeatGlyph from '../BarRepeatGlyph';
import { PREVIEW_KEYBOARD_LAYOUT_EVENT, usePreviewKeyboardPosition } from '../../hooks/usePreviewKeyboardPosition';
import { usePreviewKeyboardScale, MIN_KEYBOARD_SCALE, MAX_KEYBOARD_SCALE, KEYBOARD_SCALE_STEP } from '../../hooks/usePreviewKeyboardScale';

type KeyboardMode = 'common' | 'advanced' | 'symbols' | 'text';
type KeyboardPicker = 'quality' | 'key' | 'time' | 'special' | 'articulation' | 'ending' | 'navigation' | 'barline' | 'marks' | 'structure' | 'bar' | null;
type StructureAction = 'insert-before' | 'insert-after' | 'duplicate' | 'copy-bar' | 'paste-bar-after' | 'delete' | 'split-section' | 'insert-section-after';

interface PickerAnchor {
  left: number;
  top: number;
  width: number;
  height?: number;
}

interface PreviewBarEditorProps {
  session: PreviewEditSession;
  auditionSong?: Song;
  userId?: string | null;
  language: AppLanguage;
  deviceLayout: PreviewEditorDeviceLayout;
  storedKey: Key;
  displayedKey: Key;
  storageMode: 'letters' | 'nashville';
  onApplyDraft: (song: Song, options?: { mergeKey?: string }) => void;
  onInputModeChange: (mode: 'letters' | 'nashville') => void;
  onNotationModeChange: (mode: PreviewNotationMode) => void;
  onNotationCursorChange: (cursor: PreviewNotationCursor) => void;
  onJianpuInputAbsoluteChange: (value: boolean) => void;
  jianpuPitchContext?: JianpuPitchContext;
  onNavigate: (
    direction: 'previous' | 'next',
    cursor?: PreviewNotationCursor,
    options?: { bar: boolean }
  ) => void;
  onStructure: (action: StructureAction) => void;
  hasCopiedBar?: boolean;
  canCopyChordWithShortcut?: boolean;
  hasCopiedJianpu?: boolean;
  onCopyJianpu?: () => void;
  onPasteJianpu?: () => void;
  hasCopiedRhythm?: boolean;
  onCopyRhythm?: () => void;
  onPasteRhythm?: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onDone: () => void;
  onCancel: () => void;
  onPanelHeightChange?: (height: number) => void;
}

const QUALITY_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const EXPANDED_QUALITIES = ['9', 'maj9', 'm9', '11', 'm11', '13', 'm13', 'mMaj7', 'm7b5', '7sus4', '7b5', '7#5', '7b9', '7#9', '7#11', '7b13', 'add2', 'add11'];
const PICKER_QUALITIES = ['maj7', 'sus2', 'sus4', 'add9', 'm6', 'dim7', 'aug', ...EXPANDED_QUALITIES];
// Phone picker: the worship-chart staples first, the rest one tap away.
// Phone key-change picker lives in the keyboard dock instead of a floating popover.
const PHONE_KEY_CHOICES: Key[] = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'Bb', 'B'];
const PHONE_COMMON_QUALITIES = ['sus4', 'sus2', 'add9', 'maj7', '7sus4', 'm7b5', 'dim7', 'aug'];
// Bare extensions (2, 9, 11, 13) are just the number keys on the main keyboard.
const PHONE_MORE_QUALITIES = PICKER_QUALITIES.filter(quality => !PHONE_COMMON_QUALITIES.includes(quality) && !/^\d+$/.test(quality));
const TIME_SIGNATURES = ['2/2', '3/2', '2/4', '3/4', '4/4', '5/4', '6/4', '7/4', '3/8', '5/8', '6/8', '7/8', '9/8', '12/8'];
const ENDINGS = ['1', '2', '3', '1,2'];
const RHYTHM_NUMBER_MAP: Record<string, 'w' | 'h' | 'q' | 'e' | 's'> = { '1': 'w', '2': 'h', '4': 'q', '8': 'e', '6': 's' };
const RHYTHM_NUMBER_BY_NOTE = Object.fromEntries(Object.entries(RHYTHM_NUMBER_MAP).map(([digit, note]) => [note, digit]));
const RHYTHM_ADJACENT_DURATIONS = new Map<string, string>(Object.entries(RHYTHM_ADJACENT_NOTE_KEYS)
  .flatMap(([base, { code, key }]) => [[code, base], [key, base]] as const));
const NOTATION_MODE_SHORTCUTS = { chords: 'Alt+C', rhythm: 'Alt+R', jianpu: 'Alt+J' } as const;
const JIANPU_ADJACENT_DURATIONS = new Map<string, keyof typeof JIANPU_DURATION_SHORTCUTS>(
  (Object.keys(JIANPU_DURATION_SHORTCUTS) as (keyof typeof JIANPU_DURATION_SHORTCUTS)[]).flatMap(duration => {
    const { code, key } = JIANPU_DURATION_SHORTCUTS[duration];
    return [[code, duration], [key, duration]] as const;
  })
);
const RHYTHM_PATTERNS: ReadonlyArray<{ label: string; zh: string; en: string; tokens: string[] }> = [
  { label: '♪ ♩ ♪', zh: '八分、四分、八分切分音', en: 'Syncopated e q e', tokens: ['e', 'q', 'e'] },
  { label: '♪. 𝅘𝅥𝅯', zh: '附點八分接十六分音符', en: 'Dotted 8th + 16th', tokens: ['e.', 's'] },
  { label: '𝅘𝅥𝅯 ♪ 𝅘𝅥𝅯', zh: '十六分、八分、十六分切分音', en: '16th syncopation s e s', tokens: ['s', 'e', 's'] },
  { label: '♩ ♪ ♪', zh: '四分接兩個八分音符', en: 'Quarter + two 8ths', tokens: ['q', 'e', 'e'] },
  { label: '♪ ♪ ♩', zh: '兩個八分接四分音符', en: 'Two 8ths + quarter', tokens: ['e', 'e', 'q'] },
  { label: '♪ 𝅘𝅥𝅯 𝅘𝅥𝅯', zh: '八分接兩個十六分音符', en: '8th + two 16ths', tokens: ['e', 's', 's'] },
  { label: '𝅘𝅥𝅯 𝅘𝅥𝅯 ♪', zh: '兩個十六分接八分音符', en: 'Two 16ths + 8th', tokens: ['s', 's', 'e'] }
];
const PICKER_HOLD_MS = 280;
const QUICK_BAR_LABELS = ['Pno', 'EG', 'AG', 'Bass', 'Dr', 'Keys', 'Band', 'All', 'Vocal'] as const;
const QUICK_BAR_SIDE_TEXT = ['x2', 'x3', 'x4', 'To Coda', 'D.S. al Coda', 'D.C. al Fine', 'Fine'] as const;
type BarTextField = 'annotation' | 'leftText' | 'rightText' | 'label';
const QUICK_BAR_ANNOTATIONS = ['Kick in', 'Drums in', 'All in', 'Build', 'Diamond', 'Breakdown', 'Soft', 'Tacet', 'Rit.', 'A tempo'] as const;
const CHORD_FUNCTION_KEYS = new Map<string, string>(Object.values(CHORD_FUNCTION_SHORTCUTS)
  .map(shortcut => [`Key${shortcut.at(-1)}`, shortcut]));
type ChordSymbol = keyof typeof CHORD_SYMBOL_OPTIONS;
const CHORD_SYMBOL_KEYS = new Map<string, ChordSymbol>(
  (Object.keys(CHORD_SYMBOL_OPTIONS) as ChordSymbol[]).flatMap(name =>
    CHORD_SYMBOL_OPTIONS[name].shortcut.split(' ').map(shortcut => [shortcut, name] as const))
);
const CHORD_SYMBOL_TOKENS = { slash: '/', repeat: '%', quarter: '0', half: '0h', whole: '0w' } as const;
const CHORD_RESTS = [['quarter', 'q'], ['half', 'h'], ['whole', 'w']] as const;

function isCompactLandscapeDevice() {
  const type = typeof screen !== 'undefined' ? screen.orientation?.type : undefined;
  const legacy = (window as Window & { orientation?: number }).orientation;
  const landscape = type ? type.startsWith('landscape')
    : typeof legacy === 'number' ? Math.abs(legacy) === 90
    : window.innerWidth > window.innerHeight;
  if (!landscape) return false;
  // The device's short side: a phone held sideways, not a tablet whose keyboard is up.
  const shortSide = typeof screen !== 'undefined' && screen.width && screen.height ? Math.min(screen.width, screen.height) : window.innerHeight;
  return shortSide < 520;
}

function getChordSymbolKey(event: KeyboardEvent) {
  if (event.key === '%' && !event.altKey) return CHORD_SYMBOL_KEYS.get('%');
  const key = event.altKey && event.code === 'Slash' ? '/'
    : event.altKey && event.code === 'Digit0' ? '0'
    : event.altKey && event.code === 'KeyF' ? 'F'
    : event.key.toUpperCase();
  return CHORD_SYMBOL_KEYS.get(`${event.altKey ? 'Alt+' : ''}${event.shiftKey ? 'Shift+' : ''}${key}`);
}

function toggleAnnotationCue(annotation: string | undefined, cue: string) {
  const lines = annotation ? annotation.split('\n') : [];
  return (lines.some(line => line.trim() === cue)
    ? lines.filter(line => line.trim() !== cue)
    : [cue, ...lines]).join('\n') || undefined;
}

const getEndingShortcutDigit = (key: string, code: string) => {
  const codeMatch = code.match(/^(?:Digit|Numpad)([1-9])$/);
  if (codeMatch) return codeMatch[1];
  return /^[1-9]$/.test(key) ? key : null;
};

const trailingModifiers = (value: string) => value.match(TRAILING_CHORD_MODIFIERS)?.[0] ?? '';
const withoutModifiers = (value: string) => value.replace(TRAILING_CHORD_MODIFIERS, '');

type ChordKeyStep = { before: string; after: string; previous?: ChordKeyStep };
type ChordInputSource = 'key' | 'text' | 'eraseKey';

const parseChordParts = (value: string, mode: 'letters' | 'nashville') => {
  const modifiers = trailingModifiers(value);
  const clean = withoutModifiers(value);
  const slashAt = clean.indexOf('/');
  const main = slashAt >= 0 ? clean.slice(0, slashAt) : clean;
  const bass = slashAt >= 0 ? clean.slice(slashAt + 1) : '';
  const match = mode === 'letters'
    ? main.match(/^([A-G])([#b]?)(.*)$/i)
    : main.match(/^([b#]?)([1-7])(.*)$/);
  if (!match) return { root: '', accidental: '', quality: '', bass, modifiers };
  return mode === 'letters'
    ? { root: match[1].toUpperCase(), accidental: match[2], quality: match[3], bass, modifiers }
    : { root: match[2], accidental: match[1], quality: match[3], bass, modifiers };
};

const buildChord = ({
  root,
  accidental,
  quality,
  bass,
  modifiers,
  mode
}: ReturnType<typeof parseChordParts> & { mode: 'letters' | 'nashville' }) => {
  const main = mode === 'letters' ? `${root}${accidental}${quality}` : `${accidental}${root}${quality}`;
  return `${main}${bass ? `/${bass}` : ''}${modifiers}`;
};

const appendAccidental = (
  parts: ReturnType<typeof parseChordParts>,
  accidental: 'b' | '#'
) => (
  parts.accidental || parts.quality
    ? { ...parts, quality: `${parts.quality}${accidental}` }
    : { ...parts, accidental }
);

const EndingGlyph: React.FC<{ value: string; compact?: boolean }> = ({ value, compact = false }) => (
  <span data-ending-glyph className="relative block h-6 w-full border-l-[3px] border-t-[3px] border-current">
    <span className={`absolute inline-flex items-center justify-center rounded-[2px] border border-current bg-white py-[1px] font-black leading-none ${compact ? 'left-0.5 top-0.5 max-w-[calc(100%-4px)] overflow-hidden whitespace-nowrap px-0.5 text-[9px]' : 'left-1 top-1 min-w-[1.15rem] px-1 text-[11px]'}`}>
      {value.split(',').map((part) => `${part.trim()}.`).join(' ')}
    </span>
  </span>
);

const TimeSignatureGlyph: React.FC<{ value: string }> = ({ value }) => {
  const [beats, unit] = value.split('/');
  return (
    <span data-time-signature-glyph className="inline-flex min-w-5 flex-col items-center text-base font-black leading-[0.72]" aria-hidden="true">
      <span>{beats}</span>
      <span className="mt-0.5 w-full border-t border-current pt-0.5 text-center">{unit}</span>
    </span>
  );
};

const MultiMeasureRestGlyph: React.FC = () => (
  <span className="flex w-full items-center justify-center leading-none" aria-hidden="true">
    <svg viewBox="0 0 100 20" preserveAspectRatio="none" className="h-3.5 w-12">
      <line x1="3" y1="1" x2="3" y2="19" stroke="currentColor" strokeWidth="2" />
      <line x1="97" y1="1" x2="97" y2="19" stroke="currentColor" strokeWidth="2" />
      <rect x="3" y="7" width="94" height="6" fill="currentColor" />
    </svg>
  </span>
);

const CodaGlyph: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <circle cx="12" cy="12" r="6" />
    <path d="M12 2v20M2 12h20" />
  </svg>
);

const SegnoGlyph: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 7.5C7 4.8 9.2 3 12.1 3c2.7 0 4.7 1.3 5.4 3.5M16.9 16.3c0 2.8-2.2 4.7-5.2 4.7-2.8 0-4.8-1.4-5.4-3.7" />
    <path d="M7 7.5c0 2.7 2.5 3.5 5.1 4.3 2.5.8 4.8 1.7 4.8 4.5M5 20L19 4" />
    <circle cx="5.2" cy="8.2" r="1" fill="currentColor" stroke="none" />
    <circle cx="18.8" cy="15.8" r="1" fill="currentColor" stroke="none" />
  </svg>
);

const NotationLinkKey = ({ label }: { label: string }) => <>
  <svg viewBox="0 0 32 16" className="h-5 w-7" fill="none" aria-hidden="true"><path d="M3 13C8 3 24 3 29 13C24 6 8 6 3 13Z" fill="currentColor" /></svg>
  <span data-notation-key-label>{label}</span>
</>;

const modeForField = (field: PreviewEditSession['target']['field']): KeyboardMode => (
  field === 'text' ? 'text' : 'common'
);

const getCleanChordMarks = (marks: Bar['chordMarks']) => (
  marks && Object.keys(marks).length > 0 ? marks : undefined
);

const PreviewBarEditor: React.FC<PreviewBarEditorProps> = ({
  session: sourceSession,
  auditionSong = sourceSession.draftSong,
  userId,
  language,
  deviceLayout,
  storedKey,
  displayedKey,
  storageMode,
  onApplyDraft: onSourceApplyDraft,
  onInputModeChange,
  onNotationModeChange,
  onNotationCursorChange,
  onJianpuInputAbsoluteChange,
  jianpuPitchContext,
  onNavigate,
  onStructure: onSourceStructure,
  hasCopiedBar = false,
  canCopyChordWithShortcut = true,
  hasCopiedJianpu: sourceHasCopiedJianpu = false,
  onCopyJianpu: onSourceCopyJianpu,
  onPasteJianpu: onSourcePasteJianpu,
  hasCopiedRhythm: sourceHasCopiedRhythm = false,
  onCopyRhythm: onSourceCopyRhythm,
  onPasteRhythm: onSourcePasteRhythm,
  onUndo,
  onRedo,
  onDone,
  onCancel,
  onPanelHeightChange
}) => {
  const primaryLabel = React.useMemo(() => primaryVoiceLabels(sourceSession.draftSong, language), [sourceSession.draftSong, language]);
  const isPickup = sourceSession.target.sectionId === PICKUP_EDITOR_SECTION_ID;
  const baseEditorSong = React.useMemo(() => isPickup ? toPickupEditorSong(sourceSession.draftSong) : sourceSession.draftSong,
    [isPickup, sourceSession.draftSong]);
  const sourceBar = findSongBar(baseEditorSong, sourceSession.target)?.bar;
  const timingReview = React.useMemo(() => sourceBar?.chordTimingUnspecified
    ? indexTimingReviews(baseEditorSong).get(timingBarKey(sourceSession.target.sectionId, sourceSession.target.barId)) : undefined,
  [baseEditorSong, sourceBar?.chordTimingUnspecified, sourceSession.target.sectionId, sourceSession.target.barId]);
  const modeCursor = sourceSession.cursorByMode[sourceSession.notationMode];
  const requestedVoiceId = modeCursor.kind === 'chord' ? undefined : modeCursor.voiceId;
  const sourceVoices = sourceSession.notationMode === 'jianpu' ? sourceBar?.riffVoices : sourceBar?.rhythmVoices;
  const selectedVoice = requestedVoiceId ? sourceVoices?.find(voice => voice.id === requestedVoiceId) : undefined;
  const voiceTarget: NotationVoice | null = selectedVoice && sourceSession.notationMode !== 'chords'
    ? { mode: sourceSession.notationMode, id: selectedVoice.id } : null;
  const editorSong = React.useMemo(() => selectedVoice && sourceSession.notationMode !== 'chords'
    ? projectNotationVoice(baseEditorSong, sourceSession.target, { mode: sourceSession.notationMode, id: selectedVoice.id })
    : baseEditorSong, [baseEditorSong, selectedVoice, sourceSession.notationMode, sourceSession.target]);
  const session = editorSong === sourceSession.draftSong ? sourceSession : { ...sourceSession, draftSong: editorSong };
  const applyBaseDraft: PreviewBarEditorProps['onApplyDraft'] = (draft, options) =>
    onSourceApplyDraft(isPickup ? applyPickupEditorSong(sourceSession.draftSong, draft) : updateBarById(draft, sourceSession.target, bar => (
      bar.closed && !canCloseBar(bar) ? { ...bar, closed: undefined } : bar
    )), options);
  const onApplyDraft: PreviewBarEditorProps['onApplyDraft'] = (draft, options) => applyBaseDraft(
    voiceTarget ? applyNotationVoiceDraft(baseEditorSong, draft, session.target, voiceTarget) : draft, options);
  const onStructure: PreviewBarEditorProps['onStructure'] = action => {
    if (!isPickup) return onSourceStructure(action);
    if (action === 'delete') onSourceApplyDraft({ ...sourceSession.draftSong, pickup: undefined });
  };
  const [pickupCopiedJianpu, setPickupCopiedJianpu] = React.useState<{ riff: string; meter: string } | null>(null);
  const [pickupCopiedRhythm, setPickupCopiedRhythm] = React.useState<string | null>(null);
  const hasCopiedJianpu = isPickup || voiceTarget ? pickupCopiedJianpu !== null : sourceHasCopiedJianpu;
  const hasCopiedRhythm = isPickup || voiceTarget ? pickupCopiedRhythm !== null : sourceHasCopiedRhythm;
  const onCopyJianpu = () => { setPickupCopiedJianpu({ riff: bar?.riff ?? '', meter: effectiveBarTimeSignature }); if (!isPickup && !voiceTarget) onSourceCopyJianpu(); };
  const onPasteJianpu = isPickup || voiceTarget ? () => {
    if (!pickupCopiedJianpu) return;
    const resized = resizePickup({ timeSignature: pickupCopiedJianpu.meter, riff: pickupCopiedJianpu.riff }, session.draftSong.timeSignature, effectiveBarTimeSignature);
    if (!resized) { setNotationActionError(language === 'zh' ? '內容超出弱起長度。' : 'This passage exceeds the pickup length.'); return; }
    onApplyDraft(updateBarById(session.draftSong, session.target, bar => ({ ...bar, riff: resized.riff })));
  } : onSourcePasteJianpu;
  const onCopyRhythm = () => { setPickupCopiedRhythm(bar?.rhythm ?? ''); if (!isPickup && !voiceTarget) onSourceCopyRhythm(); };
  const onPasteRhythm = isPickup || voiceTarget ? () => {
    if (pickupCopiedRhythm === null) return;
    const resized = resizePickup({ timeSignature: effectiveBarTimeSignature, rhythm: pickupCopiedRhythm }, session.draftSong.timeSignature, effectiveBarTimeSignature);
    if (!resized) { setNotationActionError(language === 'zh' ? '內容超出弱起長度。' : 'This passage exceeds the pickup length.'); return; }
    onApplyDraft(updateBarById(session.draftSong, session.target, bar => ({ ...bar, rhythm: resized.rhythm })));
  } : onSourcePasteRhythm;
  const keyPreview = React.useRef<KeyboardKeyPreviewHandle>(null);
  const present = useIsPresent();
  const touchPress = useKeyboardTouchPress(present && deviceLayout !== 'desktop');
  const [mode, setMode] = React.useState<KeyboardMode>(() => modeForField(session.target.field));
  const [activePicker, setActivePicker] = React.useState<KeyboardPicker>(null);
  const [showMoreQualities, setShowMoreQualities] = React.useState(false);
  React.useEffect(() => { if (activePicker !== 'quality') setShowMoreQualities(false); }, [activePicker]);
  const [pickerAnchor, setPickerAnchor] = React.useState<PickerAnchor | null>(null);
  // Opened by press-and-hold: shown as a bubble over the key so the finger can slide onto a choice.
  const [pickerByGesture, setPickerByGesture] = React.useState(false);
  const openPickerRef = React.useRef<(picker: Exclude<KeyboardPicker, null>, trigger: HTMLElement, gesture?: boolean) => void>(() => undefined);
  const [bassMode, setBassMode] = React.useState(false);
  const [chordKeyPage, setChordKeyPage] = React.useState<'input' | 'tools'>('input');
  const pendingChordFunction = React.useRef<string | null>(null);
  const focusChordPicker = React.useRef(false);
  const chordPickerRef = React.useRef<HTMLDivElement>(null);
  const openedSpecialPickerScope = React.useRef<string | null>(null);
  const [auditionFeedbackHost, setAuditionFeedbackHost] = React.useState<HTMLDivElement | null>(null);
  const auditionPreferences = useAuditionPreferences(userId, 'chord');
  const entryPiano = React.useRef<AuditionPiano | null>(null);
  React.useEffect(() => () => {
    entryPiano.current?.dispose();
    entryPiano.current = null;
  }, [sourceSession.notationMode, auditionPreferences.jianpuEntry, userId]);
  const [auditionSelection, setAuditionSelection] = React.useState<{
    cursor: PreviewNotationCursor | undefined; anchorKey: string; orderedIndex?: number; beat?: number; offset?: number
  } | null>(null);
  React.useLayoutEffect(() => {
    if (!present) setAuditionSelection(null);
  }, [present]);
  const [collapsed, setCollapsed] = React.useState(false);
  const [subdivisionsExpanded, setSubdivisionsExpanded] = React.useState(false);
  const subdivisionFocusRequested = React.useRef(false);
  const subdivisionPanelId = React.useId();
  const [phraseStart, setPhraseStart] = React.useState<(JianpuLinkAnchor & { voiceId?: string }) | null>(null);
  const [graceDraft, setGraceDraft] = React.useState<JianpuGraceNote[] | null>(null);
  const graceFocusRequested = React.useRef(false);
  const editingGrace = graceDraft !== null;
  const graceEditorId = React.useId();
  const [desktopKeysVisible, setDesktopKeysVisible] = React.useState(() => (
    deviceLayout !== 'desktop'
  ));
  const [barText, setBarText] = React.useState('');
  const [composingChord, setComposingChord] = React.useState<string | null>(null);
  const [rejectedChord, setRejectedChord] = React.useState<string | null>(null);
  const [typingDegree, setTypingDegree] = React.useState(false);
  const chordCompositionActive = React.useRef(false);
  const chordCompositionSelection = React.useRef<{ start: number; end: number; intercepted: boolean } | null>(null);
  // Immutable chord data is also what Undo/Redo restores. Button boundaries
  // are transient editing information and never become part of a saved song.
  const keySteps = React.useRef(new WeakMap<object, Map<string, ChordKeyStep>>());
  const barInputHintId = React.useId();
  const [barTextError, setBarTextError] = React.useState<string | null>(null);
  const [multiRestCount, setMultiRestCount] = React.useState('4');
  const [multiRestActionError, setMultiRestActionError] = React.useState<string | null>(null);
  const [notationActionError, setNotationActionError] = React.useState<string | null>(null);
  const [jianpuInputMode, setJianpuInputMode] = React.useState<JianpuInputMode>(() => ({
    ...DEFAULT_JIANPU_INPUT_MODE
  }));
  const [, forceViewportUpdate] = React.useReducer((value) => value + 1, 0);
  const panelRef = React.useRef<HTMLElement>(null);
  const keyboardSize = usePreviewKeyboardScale(window.visualViewport?.width ?? window.innerWidth, window.visualViewport?.height ?? window.innerHeight);
  const keyboardScale = deviceLayout === 'desktop' ? keyboardSize.percent / 100 : 1;
  const keyboardPosition = usePreviewKeyboardPosition(panelRef, deviceLayout, keyboardScale);
  const initialAnchor = React.useRef(session.target.anchorRect);
  const chordCaptureRef = React.useRef<HTMLInputElement>(null);
  const multiRestInputRef = React.useRef<HTMLInputElement>(null);
  const multiRestFocusRequested = React.useRef(false);
  const keepTextModeRef = React.useRef(false);
  const [textField, setTextField] = React.useState<BarTextField>('annotation');
  const [textFieldFocused, setTextFieldFocused] = React.useState(false);
  React.useEffect(() => { if (mode !== 'text') setTextFieldFocused(false); }, [mode]);

  const located = findSongBar(session.draftSong, session.target);
  const bar = located?.bar;
  const canToggleBarWidth = !isPickup && located && (located.bar.sharePreviousBarWidth === true
    || canSharePreviousBarWidth(located.section.bars, located.barIndex));
  const section = located?.section
    ?? session.draftSong.sections.find((candidate) => candidate.id === session.target.sectionId);
  const showsDoubleBar = !isPickup && Boolean(located && hasDoubleBarline(located.section, located.barIndex));
  const barlineState = bar?.finalBar ? 'final' : bar?.doubleBarStart ? 'double-start' : showsDoubleBar ? 'double' : 'off';
  const beatCount = bar ? getBeatCount(session.draftSong, bar) : 4;
  const notationMode = session.notationMode;
  const chordInputMode = bar?.chordKeyUnspecified ? 'nashville' : session.chordInputMode;
  const specialPickerScope = JSON.stringify([
    deviceLayout, notationMode, chordInputMode, session.previewIdentity,
    session.target.sectionId, session.target.barId, session.target.field
  ]);
  const barInputContext = React.useMemo(() => ({
    inputMode: chordInputMode, storageMode, displayedKey, storedKey
  }), [chordInputMode, storageMode, displayedKey, storedKey]);
  const currentBarText = React.useMemo(() => bar ? getBarChordInputText(bar, beatCount, barInputContext) : '',
    [bar, beatCount, barInputContext]);
  const rhythmCursor = session.cursorByMode.rhythm;
  const jianpuCursor = session.cursorByMode.jianpu;
  const chordCursor = sourceSession.target.kind === 'bar' && sourceSession.target.cursor?.kind === 'chord'
    ? sourceSession.target.cursor : undefined;
  const editOffset = chordCursor?.editOffset;
  const beatSlots = bar ? getChordBeatSlots(bar, beatCount) : [];
  const slot = beatSlots[session.target.slotIndex];
  const primaryOffset = (bar && slot?.rawChordIndex != null ? getChordBeatOffset(bar, slot.rawChordIndex) ?? 0 : 0) as ChordBeatOffsetValue;
  const activeChordOffset = (editOffset ?? chordCursor?.auditionOffset ?? primaryOffset) as ChordBeatOffsetValue;
  const editingAdditional = editOffset !== undefined && editOffset !== 0 && primaryOffset !== editOffset;
  const storedChord = editingAdditional
    ? bar?.chordSubdivisions?.find(entry => entry.beat === session.target.slotIndex && entry.offset === editOffset)?.chord ?? ''
    : slot?.chord ?? '';
  const chordPosition = JSON.stringify([session.previewIdentity, session.target.sectionId, session.target.barId, session.target.slotIndex, editingAdditional ? editOffset : 'primary']);
  const chordData = (measure: Bar) => editingAdditional
    ? measure.chordSubdivisions?.find(entry => entry.beat === session.target.slotIndex && entry.offset === editOffset) ?? measure
    : measure.chords;
  const lastKeyStep = bar ? keySteps.current.get(chordData(bar))?.get(chordPosition) : undefined;
  const canEraseChordKey = rejectedChord === null && lastKeyStep?.after === storedChord;
  const displayedChord = bar?.chordKeyUnspecified ? storedChord : convertStoredChordToDisplayedChord({
    chord: storedChord,
    storageMode,
    outputMode: chordInputMode,
    storedKey,
    displayedKey
  });
  // Keep a typed degree editable as a number even when the score displays its letter name.
  const acceptedChordText = typingDegree && chordInputMode === 'letters' && isNashville(storedChord)
    ? storedChord : displayedChord;
  const directChordText = rejectedChord ?? acceptedChordText;
  const chordParts = parseChordParts(displayedChord, chordInputMode);
  const rootChoices = chordInputMode === 'letters'
    ? ['C', 'D', 'E', 'F', 'G', 'A', 'B']
    : ['1', '2', '3', '4', '5', '6', '7'];
  const multiRestPlacementError = getMultiMeasureRestPlacementError(session.draftSong, session.target);
  const halfRestPlacementError = getChordPlacementError(session.draftSong, session.target, '0h');
  const multiRestCountNumber = Number.parseInt(multiRestCount, 10);
  const hasValidMultiRestCount = Number.isInteger(multiRestCountNumber) && multiRestCountNumber >= 1 && multiRestCountNumber <= 999;
  const selectedRhythmEvent = bar
    ? getRhythmEventAtCursor(session.draftSong, session.target, rhythmCursor)
    : null;
  const rhythmTieSource = selectedRhythmEvent ?? (notationMode === 'rhythm' && !bar?.rhythm?.trim() && rhythmCursor.cursorUnit === 0
    ? previousRhythmTieSource(baseEditorSong, session.target, voiceTarget?.id)?.event : null);
  const effectiveBarTimeSignature = bar
    ? getEffectiveTimeSignatureForBar(session.draftSong, bar)
    : session.draftSong.timeSignature || '4/4';
  const keyStates = getSongDisplayKeyStates(session.draftSong);
  const sectionIndex = located?.sectionIndex ?? -1;
  const barIndex = located?.barIndex ?? -1;
  const globalKeyShift = getTransposeOffset(session.draftSong.originalKey, session.draftSong.currentKey);
  const barDisplayBaseKey = keyStates.barBaseKeys[sectionIndex]?.[barIndex]
    ?? session.draftSong.currentKey;
  const barDisplayKey = keyStates.barActiveKeys[sectionIndex]?.[barIndex] ?? barDisplayBaseKey;
  const barTargetKey = bar?.keyChangeTo ? barDisplayKey : undefined;

  // Raw chord tokens before the cursor's beat decide which chord counts as "previous".
  const chordsBefore = beatSlots.slice(0, session.target.slotIndex)
    .reduce((count, entry) => entry.rawChordIndex == null ? count : Math.max(count, entry.rawChordIndex + 1), 0);
  const quickChordSuggestions = React.useMemo(() => {
    if (notationMode !== 'chords' || !bar || bar.chordKeyUnspecified) return [] as string[];
    const position = sectionIndex >= 0 && barIndex >= 0 ? { sectionIndex, barIndex, chordsBefore } : null;
    return getChordSuggestionDegrees(session.draftSong, position).map(degree => (
      chordInputMode === 'nashville' ? degree : parseNashvilleToChord(degree, displayedKey)
    ));
  }, [bar, displayedKey, chordInputMode, notationMode, session.draftSong, sectionIndex, barIndex, chordsBefore]);
  const quickText = React.useMemo(() => {
    const labels = new Set<string>();
    const annotations = new Set<string>();
    const sides = new Set<string>();
    if (mode === 'text') {
      for (const section of session.draftSong.sections) {
        for (const bar of section.bars) {
          const label = bar.label?.trim();
          const cues = bar.annotation?.split('\n') ?? [];
          if (label && label.length <= 24) labels.add(label);
          for (const line of cues) {
            const cue = line.trim();
            if (cue && cue.length <= 36 && !/待(?:檢查|確認)/.test(cue)) annotations.add(cue);
          }
          for (const side of [bar.leftText, bar.rightText]) {
            const text = side?.trim();
            if (text && text.length <= 24) sides.add(text);
          }
        }
      }
    }
    const navigation = [...new Set([...sides, ...QUICK_BAR_SIDE_TEXT])].slice(0, 10);
    return {
      label: [...new Set([...labels, ...QUICK_BAR_LABELS])].slice(0, 12),
      annotation: [...new Set([...annotations, ...QUICK_BAR_ANNOTATIONS])].slice(0, 12),
      leftText: navigation,
      rightText: navigation
    } satisfies Record<BarTextField, string[]>;
  }, [mode, session.draftSong.sections]);

  React.useLayoutEffect(() => {
    if (!subdivisionFocusRequested.current) return;
    subdivisionFocusRequested.current = false;
    const selector = subdivisionsExpanded && deviceLayout === 'phone'
      ? '[data-subdivision-return]' : '[data-chord-function="subdivisions"]';
    panelRef.current?.querySelector<HTMLButtonElement>(selector)?.focus({ preventScroll: true });
  }, [subdivisionsExpanded, deviceLayout]);

  React.useLayoutEffect(() => {
    if (!graceFocusRequested.current) return;
    graceFocusRequested.current = false;
    const selector = editingGrace ? '[data-jianpu-grace-editor]' : '[data-notation-function="grace"]';
    panelRef.current?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
  }, [editingGrace]);

  function closeGraceEditor() {
    graceFocusRequested.current = true;
    setGraceDraft(null);
  }

  function getOpenSpecialPicker() {
    const picker = chordPickerRef.current;
    return openedSpecialPickerScope.current === specialPickerScope
      && picker?.dataset.keyboardPicker === 'special' && !picker.inert ? picker : null;
  }

  React.useEffect(() => {
    if (notationMode !== 'chords') setSubdivisionsExpanded(false);
    if (keepTextModeRef.current) {
      keepTextModeRef.current = false;
      setMode('text');
    } else {
      setMode(modeForField(session.target.field));
    }
    if (!getOpenSpecialPicker()) {
      setActivePicker(null);
      setPickerAnchor(null);
    }
    setNotationActionError(null);
    setMultiRestActionError(null);
    setRejectedChord(null);
    setTypingDegree(false);
  }, [deviceLayout, notationMode, chordInputMode, session.previewIdentity, session.target.sectionId, session.target.barId, session.target.field, session.target.slotIndex, editOffset]);

  React.useEffect(() => {
    setBassMode(false);
    setGraceDraft(null);
  }, [session.target.barId, session.target.slotIndex, session.notationMode, jianpuCursor.beatIndex, jianpuCursor.noteIndex, jianpuCursor.unitIndex]);

  React.useEffect(() => {
    if (notationMode !== 'jianpu' || !bar) return;
    const selectedMode = getJianpuInputModeAtCursor(
      session.draftSong,
      session.target,
      {
        beatIndex: jianpuCursor.beatIndex,
        unitIndex: jianpuCursor.unitIndex,
        noteIndex: jianpuCursor.noteIndex ?? null
      },
      jianpuPitchContext
    );
    if (selectedMode) setJianpuInputMode(selectedMode);
  }, [bar, jianpuCursor.beatIndex, jianpuCursor.noteIndex, jianpuCursor.unitIndex, jianpuPitchContext, notationMode, session.draftSong, session.target]);

  React.useEffect(() => {
    setBarText(currentBarText);
    setBarTextError(null);
    setMultiRestActionError(null);
    setRejectedChord(null);
    setNotationActionError(null);
    const existingCount = bar?.chords.find((token) => /^\|\d{1,3}\|$/.test(token.trim()))?.match(/\d+/)?.[0];
    if (existingCount) setMultiRestCount(existingCount);
  }, [bar?.id, bar?.chords, chordInputMode, currentBarText]);

  React.useEffect(() => {
    if (deviceLayout !== 'desktop') return;
    if (mode === 'text') {
      const active = document.activeElement;
      if (!active?.closest('[data-text-fields-view]')) {
        panelRef.current?.querySelector<HTMLTextAreaElement>('#preview-text-annotation')?.focus({ preventScroll: true });
      }
      return;
    }
    if (notationMode !== 'chords' || session.target.field !== 'chords') return;
    chordCompositionActive.current = false;
    chordCompositionSelection.current = null;
    setComposingChord(null);
    if (getOpenSpecialPicker()?.contains(document.activeElement)) return;
    const capture = chordCaptureRef.current;
    capture?.focus({ preventScroll: true });
    if (editOffset !== undefined) capture?.select();
    else capture?.setSelectionRange(capture.value.length, capture.value.length);
  }, [deviceLayout, mode, notationMode, session.previewIdentity, session.target.barId, session.target.field, session.target.slotIndex, editOffset]);

  React.useEffect(() => {
    const node = panelRef.current;
    if (!node || !onPanelHeightChange) return;
    const report = () => onPanelHeightChange(node.getBoundingClientRect().height);
    report();
    if (typeof ResizeObserver === 'undefined') {
      return () => onPanelHeightChange(0);
    }
    const observer = new ResizeObserver(report);
    observer.observe(node);
    return () => {
      observer.disconnect();
      onPanelHeightChange(0);
    };
  }, [onPanelHeightChange, keyboardScale]);

  React.useEffect(() => {
    const viewport = window.visualViewport;
    const update = () => forceViewportUpdate();
    viewport?.addEventListener('resize', update);
    viewport?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    return () => {
      viewport?.removeEventListener('resize', update);
      viewport?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  React.useLayoutEffect(() => {
    if (!activePicker || deviceLayout !== 'phone') return;
    const trigger = panelRef.current?.querySelector<HTMLButtonElement>(`[data-picker-trigger="${activePicker}"]`);
    const picker = panelRef.current?.querySelector<HTMLElement>(`[data-keyboard-picker="${activePicker}"]`);
    picker?.querySelector<HTMLButtonElement>('.phone-dock-picker-heading button')?.focus({ preventScroll: true });
    return () => {
      if (document.activeElement === document.body || picker?.contains(document.activeElement)) {
        trigger?.focus({ preventScroll: true });
      }
    };
  }, [activePicker, deviceLayout]);

  React.useLayoutEffect(() => {
    if (!focusChordPicker.current) return;
    focusChordPicker.current = false;
    if (activePicker && deviceLayout !== 'phone') chordPickerRef.current?.focus({ preventScroll: true });
  }, [activePicker, deviceLayout]);

  React.useLayoutEffect(() => {
    const shortcut = pendingChordFunction.current;
    if (!shortcut) return;
    pendingChordFunction.current = null;
    clickChordFunction(shortcut);
  });

  React.useLayoutEffect(() => {
    const input = multiRestInputRef.current;
    if (activePicker !== 'special' || !multiRestFocusRequested.current || !input) return;
    multiRestFocusRequested.current = false;
    input.focus({ preventScroll: true });
    input.select();
  }, [activePicker]);

  React.useEffect(() => {
    if (!activePicker) return;
    const closePickerOnOutsidePress = (event: PointerEvent) => {
      if (!(event.target instanceof Element)) return;
      if (event.target.closest('[data-preview-picker-popover]')) return;
      if (event.target.closest(`[data-picker-trigger="${activePicker}"]`)) return;
      setActivePicker(null);
      setPickerAnchor(null);
    };
    document.addEventListener('pointerdown', closePickerOnOutsidePress, true);
    return () => document.removeEventListener('pointerdown', closePickerOnOutsidePress, true);
  }, [activePicker]);

  React.useEffect(() => { if (!activePicker) setPickerByGesture(false); }, [activePicker]);

  // Press and hold a key that opens a picker, slide onto a choice, release to apply it — like the
  // accent bubble on a phone keyboard. A plain tap still opens the full picker.
  React.useEffect(() => {
    let timer = 0;
    let pointerId: number | null = null;
    let startX = 0;
    let startY = 0;
    let holding = false;
    let swallowClickUntil = 0;
    let trigger: HTMLElement | null = null;
    let hovered: HTMLButtonElement | null = null;
    const setHover = (next: HTMLButtonElement | null) => {
      if (hovered === next) return;
      hovered?.removeAttribute('data-gesture-hover');
      hovered = next;
      hovered?.setAttribute('data-gesture-hover', '');
    };
    const optionAt = (x: number, y: number) => {
      const option = document.elementFromPoint(x, y)?.closest<HTMLButtonElement>('[data-preview-picker-popover] button');
      return option && !option.disabled ? option : null;
    };
    const finish = () => {
      window.clearTimeout(timer);
      timer = 0;
      pointerId = null;
      holding = false;
      setHover(null);
      trigger?.removeAttribute('data-long-pressing');
      trigger = null;
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', cancel, true);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerId !== pointerId) return;
      if (!holding) {
        if (Math.hypot(event.clientX - startX, event.clientY - startY) > 10) finish();
        return;
      }
      event.preventDefault();
      setHover(optionAt(event.clientX, event.clientY));
    };
    const up = (event: PointerEvent) => {
      if (event.pointerId !== pointerId) return;
      const wasHolding = holding;
      const choice = wasHolding ? optionAt(event.clientX, event.clientY) : null;
      finish();
      if (!wasHolding) return;
      // The release would otherwise click the key again and close the bubble.
      swallowClickUntil = performance.now() + 500;
      choice?.click();
    };
    const cancel = (event: PointerEvent) => { if (event.pointerId === pointerId) finish(); };
    const down = (event: PointerEvent) => {
      if (event.button !== 0 || pointerId !== null || !(event.target instanceof Element)) return;
      const key = event.target.closest<HTMLElement>('[data-picker-trigger]');
      const picker = key?.dataset.pickerTrigger as Exclude<KeyboardPicker, null> | undefined;
      if (!key || !picker || !panelRef.current?.contains(key) || (key as HTMLButtonElement).disabled) return;
      pointerId = event.pointerId;
      startX = event.clientX;
      startY = event.clientY;
      trigger = key;
      window.addEventListener('pointermove', move, { capture: true, passive: false });
      window.addEventListener('pointerup', up, true);
      window.addEventListener('pointercancel', cancel, true);
      timer = window.setTimeout(() => {
        holding = true;
        key.setAttribute('data-long-pressing', '');
        openPickerRef.current(picker, key, true);
      }, PICKER_HOLD_MS);
    };
    const click = (event: MouseEvent) => {
      if (performance.now() > swallowClickUntil || !(event.target instanceof Element)) return;
      if (!event.target.closest('[data-picker-trigger]')) return;
      swallowClickUntil = 0;
      event.preventDefault();
      event.stopPropagation();
    };
    const blockMenu = (event: Event) => { if (holding) event.preventDefault(); };
    document.addEventListener('pointerdown', down);
    document.addEventListener('click', click, true);
    document.addEventListener('contextmenu', blockMenu, true);
    return () => {
      finish();
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('click', click, true);
      document.removeEventListener('contextmenu', blockMenu, true);
    };
  }, []);

  function commitChordInput(draft: Song, nextStored: string, source: ChordInputSource, mergeKey?: string) {
    const nextBar = findSongBar(draft, session.target)?.bar;
    if (!bar || !nextBar) return;
    setRejectedChord(null);
    setTypingDegree(false);
    const previousPositions = keySteps.current.get(chordData(bar));
    if (source === 'key' || previousPositions) {
      const positions = new Map(previousPositions);
      let step = lastKeyStep;
      if (source === 'key' && storedChord !== nextStored) {
        step = { before: storedChord, after: nextStored, previous: step };
      } else if (source === 'eraseKey') {
        step = step?.previous;
      } else if (source === 'text' && step && !nextStored.startsWith(storedChord)) {
        if (!storedChord.startsWith(nextStored)) step = undefined;
        while (step && !nextStored.startsWith(step.after)) step = step.previous;
      }
      if (step) positions.set(chordPosition, step);
      else positions.delete(chordPosition);
      keySteps.current.set(chordData(nextBar), positions);
    }
    onApplyDraft(draft, mergeKey ? { mergeKey } : undefined);
  }

  function applyDisplayedChord(value: string, mergeKey?: string, source: ChordInputSource = 'text') {
    const normalizedInput = normalizeChordTextInput(value, chordInputMode);
    const stored = bar?.chordKeyUnspecified ? normalizedInput : convertDisplayedChordToStoredChord({
      input: normalizedInput,
      inputMode: chordInputMode,
      storageMode,
      displayedKey,
      storedKey
    });
    return applyStoredChord(stored, source, mergeKey);
  }

  function applyStoredChord(stored: string, source: ChordInputSource, mergeKey?: string) {
    if (editOffset !== undefined && editOffset !== 0 && stored && !(editingAdditional && editOffset === 0.5 && stored === '0_') && (!canOffsetChord(stored) || CHORD_TIMING_ARROW.test(stored) || /\s/.test(stored))) {
      setMultiRestActionError(language === 'zh' ? '請在反拍輸入和弦。' : 'Enter a chord at the offbeat.');
      return false;
    }
    if (editingAdditional && bar && editOffset) {
      const beat = session.target.slotIndex;
      const entries = (bar.chordSubdivisions ?? []).filter(entry => entry.beat !== beat || entry.offset !== editOffset);
      if (stored) entries.push({ beat, offset: editOffset, chord: stored });
      entries.sort((a, b) => (a.beat + a.offset) - (b.beat + b.offset));
      const draft = updateEditableBarFields(session.draftSong, session.target, { chordSubdivisions: entries.length ? entries : undefined });
      commitChordInput(draft, stored, source, mergeKey);
      setMultiRestActionError(null);
      return true;
    }
    const placementError = getChordPlacementError(session.draftSong, session.target, stored);
    if (placementError) {
      setMultiRestActionError(placementError);
      return false;
    }
    setMultiRestActionError(null);
    commitChordInput(setChordAtBeatSlot(session.draftSong, session.target, stored), stored, source, mergeKey);
    return true;
  }

  function applyDirectChordText(value: string) {
    const degreeInput = chordInputMode === 'letters' && /^\s*\/?#?[1-7]/.test(value);
    const parsed = chordInputMode === 'letters'
      ? parseDirectLetterChord(degreeInput ? parseNashvilleToChord(value.trim(), displayedKey) : value)
      : null;
    if (parsed === 'multiple') {
      setRejectedChord(value);
      setMultiRestActionError(language === 'zh' ? '此位置只放一個和弦，請點選下一個拍位。' : 'Select another beat position to add another chord.');
      return;
    }
    const chord = degreeInput ? value : parsed?.chord ?? value;
    if (rejectedChord !== null && chord === acceptedChordText) {
      setRejectedChord(null);
      setMultiRestActionError(null);
      return;
    }
    const mergeKey = `slot-text:${bar?.id}:${session.target.slotIndex}${editOffset === undefined ? '' : `:${editOffset}`}`;
    if (applyDisplayedChord(chord, mergeKey) && degreeInput) setTypingDegree(true);
  }

  function restoreChordCompositionCaret(input: HTMLInputElement, selection: NonNullable<typeof chordCompositionSelection.current>) {
    window.requestAnimationFrame(() => {
      if (chordCompositionSelection.current !== selection) return;
      if (input === chordCaptureRef.current && document.activeElement === input) {
        const caret = Math.min(selection.start, input.value.length);
        input.setSelectionRange(caret, caret);
      }
      if (!chordCompositionActive.current) chordCompositionSelection.current = null;
    });
  }

  function recoverPhysicalChordKey(event: React.KeyboardEvent<HTMLInputElement>) {
    const character = getPhysicalChordCharacter(event.nativeEvent);
    if (!character || event.defaultPrevented || !bar || hasUnmeteredChords(bar) || bar.chordTimingUnspecified) return;
    event.preventDefault();
    event.stopPropagation();
    const input = event.currentTarget;
    const selection = chordCompositionSelection.current;
    const start = Math.min(selection?.start ?? input.selectionStart ?? directChordText.length, directChordText.length);
    const end = Math.min(selection?.end ?? input.selectionEnd ?? start, directChordText.length);
    const caret = { start: start + character.length, end: start + character.length, intercepted: true };
    chordCompositionSelection.current = caret;
    if (input.value === directChordText) input.setRangeText(character, start, end, 'end');
    setComposingChord(null);
    applyDirectChordText(directChordText.slice(0, start) + character + directChordText.slice(end));
    restoreChordCompositionCaret(input, caret);
  }

  function closeChordSymbolPicker() {
    if (activePicker === 'special') {
      setActivePicker(null);
      if (chordPickerRef.current?.contains(document.activeElement)) {
        panelRef.current?.querySelector<HTMLButtonElement>('[data-picker-trigger="special"]')?.focus({ preventScroll: true });
      }
    }
  }

  function applyChordSymbol(symbol: keyof typeof CHORD_SYMBOL_TOKENS) {
    const isRest = symbol === 'quarter' || symbol === 'half' || symbol === 'whole';
    if (!applyDisplayedChord(CHORD_SYMBOL_TOKENS[symbol])) return;
    setBassMode(false);
    if (!isRest) closeChordSymbolPicker();
  }

  function stepChordRest(index: number, direction: -1 | 1) {
    const next = CHORD_RESTS[index + direction]?.[0];
    if (!bar || !next) return;
    if (direction === 1) {
      const ownership = getChordDisplaySlotOwnership(bar.chords, beatCount);
      const owner = ownership[session.target.slotIndex];
      const beat = owner?.ownerSlotIndex ?? session.target.slotIndex;
      const start = next === 'whole' ? 0 : beat;
      const end = start + getChordTokenBeatSpan(CHORD_SYMBOL_TOKENS[next], beatCount);
      const hasOtherChord = next === 'whole'
        ? bar.chords.some((chord, index) => index !== owner?.rawIndex && chord.trim())
        : ownership.slice(start, end).some(slot => slot && slot.ownerSlotIndex !== beat);
      const hasOtherAttack = bar.chordSubdivisions?.some(entry => entry.beat >= start && entry.beat < end);
      if (hasOtherChord || hasOtherAttack) {
        setMultiRestActionError(language === 'zh' ? '範圍內已有和弦，無法延長休止。' : 'Another chord occupies this range. The rest cannot be lengthened.');
        return;
      }
    }
    applyChordSymbol(next);
  }

  function fillChordSymbolSlashes() {
    fillRemainingSlashes();
    closeChordSymbolPicker();
  }

  function focusMultiRestCount() {
    if (multiRestPlacementError) {
      setMultiRestActionError(multiRestPlacementError);
      return;
    }
    const input = multiRestInputRef.current;
    if (input && (activePicker === 'special' || mode === 'symbols')) {
      input.focus({ preventScroll: true });
      input.select();
      return;
    }
    multiRestFocusRequested.current = true;
    if (activePicker !== 'special' && !openChordFunction(CHORD_FUNCTION_SHORTCUTS.special)) {
      multiRestFocusRequested.current = false;
    }
  }

  function chordSymbolTooltip(symbol: ChordSymbol, disabledReason?: string | null, pickerShortcut?: string) {
    const { shortcut, detail } = CHORD_SYMBOL_OPTIONS[symbol];
    const shortcuts = pickerShortcut ? `${pickerShortcut} ${shortcut}` : shortcut;
    return {
      'aria-keyshortcuts': disabledReason ? undefined : shortcuts,
      'aria-description': disabledReason || detail[language],
      'data-shortcut-hint': disabledReason ? shortcuts : undefined,
      'data-shortcut-details': '',
    };
  }

  const offbeatSymbolError = editOffset
    ? (language === 'zh' ? '請先選擇正拍。' : 'Select an on-beat position first.')
    : null;
  const canEnterEighthChordRest = editingAdditional && editOffset === 0.5;

  function insertEighthChordRest() {
    if (!canEnterEighthChordRest) {
      setMultiRestActionError(language === 'zh' ? '八分休止請選在拍的後半（&）。' : 'Select the & position to enter an eighth rest.');
      return;
    }
    if (applyDisplayedChord('0_')) setBassMode(false);
  }

  function insertBeatBefore() {
    const next = insertChordBeatBeforeSlot(session.draftSong, session.target);
    if (next === session.draftSong) {
      setNotationActionError(language === 'zh' ? '最後一拍已有內容。請先移動或清空末拍，再插入一拍。' : 'The last beat is occupied. Move or clear it before inserting a beat.');
      return;
    }
    onApplyDraft(next, { mergeKey: `insert-beat-before:${session.target.barId}:${session.target.slotIndex}` });
  }

  function applyRhythmAction(action: RhythmEditAction) {
    const result = voiceTarget
      ? applyRhythmVoiceCommand(baseEditorSong, session.target, voiceTarget.id, rhythmCursor, action)
      : applyRhythmEdit(session.draftSong, session.target, rhythmCursor, action);
    setNotationActionError(result.error);
    if (result.changed) applyBaseDraft(result.song);
    onNotationCursorChange({ kind: 'rhythm', cursorUnit: result.cursor.cursorUnit, ...(voiceTarget ? { voiceId: voiceTarget.id } : {}) });
    if (
      action.type === 'insert'
      && result.changed
      && !result.error
      && !voiceTarget && !isPickup
      && result.cursor.cursorUnit >= parseTimeSignature(effectiveBarTimeSignature).barUnits
    ) {
      onNavigate('next', undefined, { bar: true });
    }
    return result;
  }

  const phraseInSection = phraseStart?.sectionId === session.target.sectionId && session.notationMode === 'jianpu' ? phraseStart : null;
  const pendingPhrase = phraseInSection && (phraseInSection.barId === session.target.barId
    ? phraseInSection.voiceId === voiceTarget?.id
    : !phraseInSection.voiceId && !voiceTarget || Boolean(phraseInSection.voiceId && voiceTarget
      && projectJianpuVoiceRun(baseEditorSong, session.target, voiceTarget.id)?.voiceIdAt(phraseInSection.barId) === phraseInSection.voiceId))
    ? phraseInSection : null;
  const jianpuLinkAnchor = React.useMemo(() => notationMode === 'jianpu'
    ? getJianpuLinkAnchor(session.draftSong, session.target, { ...jianpuCursor, noteIndex: jianpuCursor.noteIndex ?? null })
    : null, [notationMode, session.draftSong, session.target, jianpuCursor]);
  function togglePhraseEndpoint() {
    const anchor = jianpuLinkAnchor;
    if (!anchor) {
      setNotationActionError(language === 'zh' ? '請選擇有音高的音符作為樂句線端點。' : 'Choose a pitched note for the phrase endpoint.');
      return;
    }
    if (pendingPhrase) {
      const same = anchor.barId === pendingPhrase.barId && anchor.cursor.beatIndex === pendingPhrase.cursor.beatIndex
        && anchor.cursor.noteIndex === pendingPhrase.cursor.noteIndex;
      if (!same && applyJianpuAction({ type: 'toggle-phrase', start: pendingPhrase }).error) return;
      setPhraseStart(null);
    } else {
      setPhraseStart({ ...anchor, voiceId: voiceTarget?.id });
    }
    setNotationActionError(null);
  }

  function applyJianpuAction(action: JianpuAction) {
    const run = voiceTarget ? projectJianpuVoiceRun(baseEditorSong, session.target, voiceTarget.id) : null;
    const commandSong = run?.song ?? session.draftSong;
    const result = applyJianpuCommand(commandSong, session.target, {
      beatIndex: jianpuCursor.beatIndex,
      unitIndex: jianpuCursor.unitIndex,
      noteIndex: jianpuCursor.noteIndex ?? null
    }, action, jianpuInputMode, jianpuPitchContext ?? (voiceTarget ? buildJianpuPitchContext(session.draftSong) : undefined));
    setNotationActionError(result.error === JIANPU_BAR_FULL && language === 'en'
      ? 'Bar full. Press Enter or Next to continue, or select a note to change it.' : result.error);
    if (result.song !== commandSong) {
      if (run) applyBaseDraft(run.apply(result.song));
      else onApplyDraft(result.song);
    }
    if (result.song !== commandSong && result.cursor.noteIndex === null
      && result.cursor.unitIndex >= parseTimeSignature(effectiveBarTimeSignature).beatUnits && !isPickup) {
      panelRef.current?.focus({ preventScroll: true });
    }
    if (auditionPreferences.jianpuEntry && action.type === 'insert-pitch' && result.enteredPitch && !bar?.chordKeyUnspecified) {
      const { pitch, accidental, octave } = result.enteredPitch;
      const midi = jianpuMidi(pitch, accidental, octave, getBarDisplayKey(auditionSong, session.target));
      const piano = entryPiano.current ??= new AuditionPiano();
      const duration = 0.32;
      void piano.play({ sounds: [{ start: 0, end: duration, notes: [midi] }], bars: [], duration, fallbackTempo: false },
        () => {}, () => {}, () => piano.stop()).catch(() => {
          if (entryPiano.current === piano) setNotationActionError(language === 'zh' ? '無法播放簡譜試聽音。' : 'Could not play the note.');
        });
    }
    setJianpuInputMode(result.inputMode);
    const insertionPreview = result.cursor.noteIndex === null ? {
      inputUnits: getJianpuDurationUnits(result.inputMode.duration, result.inputMode.dotted, result.inputMode.triplet)
    } : {};
    const movedToAnotherBar = result.target.sectionId !== session.target.sectionId
      || result.target.barId !== session.target.barId;
    if (movedToAnotherBar) {
      const direction = action.type === 'move'
        ? action.direction < 0 ? 'previous' : 'next'
        : action.type === 'delete' && action.direction === 'backward'
          ? 'previous'
          : 'next';
      onNavigate(direction, {
        kind: 'jianpu',
        ...insertionPreview,
        ...(voiceTarget ? { voiceId: run?.voiceIdAt(result.target.barId) ?? voiceTarget.id } : {}),
        beatIndex: result.cursor.beatIndex,
        unitIndex: result.cursor.unitIndex,
        noteIndex: result.cursor.noteIndex
      });
    } else {
      onNotationCursorChange({
        kind: 'jianpu',
        ...insertionPreview,
        ...(voiceTarget ? { voiceId: voiceTarget.id } : {}),
        beatIndex: result.cursor.beatIndex,
        unitIndex: result.cursor.unitIndex,
        noteIndex: result.cursor.noteIndex
      });
    }
    return result;
  }

  function toggleJianpuDuration(duration: 'eighth' | 'sixteenth') {
    applyJianpuAction({
      type: 'set-duration',
      duration: jianpuInputMode.duration === duration ? 'quarter' : duration
    });
  }

  function applyChordBarMarkerShortcut(key: string, code: string) {
    if (key === '[' || code === 'BracketLeft') {
      updateFields({ repeatStart: !bar?.repeatStart });
      return true;
    }
    if (key === ']' || code === 'BracketRight') {
      const nextRepeatEnd = !bar?.repeatEnd;
      updateFields({
        repeatEnd: nextRepeatEnd,
        finalBar: nextRepeatEnd ? false : bar?.finalBar
      });
      return true;
    }
    if (key === '\\' || key === '|' || code === 'Backslash') {
      cycleBarline();
      return true;
    }
    return false;
  }

  function applyChordEndingShortcut(key: string, code: string) {
    const digit = getEndingShortcutDigit(key, code);
    if (!digit) return false;
    updateFields(
      { ending: toggleEndingNumber(bar?.ending, digit) },
      `ending:${bar?.id ?? session.target.barId}`
    );
    setActivePicker(null);
    return true;
  }

  function toggleSubdivisions() {
    subdivisionFocusRequested.current = true;
    setCollapsed(false);
    setMode('common');
    setActivePicker(null);
    setSubdivisionsExpanded(value => !value);
  }

  function changeNotationMode(nextMode: PreviewNotationMode) {
    setSubdivisionsExpanded(false);
    setPhraseStart(null);
    if (nextMode === notationMode) { setMode('common'); setGraceDraft(null); return; }
    setMode('common');
    setActivePicker(null);
    setPickerAnchor(null);
    setBassMode(false);
    setNotationActionError(null);
    setCollapsed(false);
    onNotationModeChange(nextMode);
  }

  function openTextFields() {
    setPhraseStart(null);
    setMode('text');
    setActivePicker(null);
    setGraceDraft(null);
    setCollapsed(false);
    setSubdivisionsExpanded(false);
  }

  function switchKeyboardPage(code: string) {
    if (code === 'KeyT' && !isPickup) openTextFields();
    else if (code === 'KeyC' && !isPickup) changeNotationMode('chords');
    else if (code === 'KeyR') changeNotationMode('rhythm');
    else if (code === 'KeyJ') changeNotationMode('jianpu');
    else return false;
    return true;
  }

  function clickChordFunction(shortcut: string) {
    const trigger = panelRef.current?.querySelector<HTMLButtonElement>(`button[aria-keyshortcuts="${shortcut}"]:not(:disabled)`);
    if (!trigger || trigger.closest('[inert]')) return false;
    if (trigger.dataset.pickerTrigger) focusChordPicker.current = trigger.dataset.pickerTrigger !== activePicker;
    if (shortcut === CHORD_FUNCTION_SHORTCUTS.key) setActivePicker(null);
    trigger.focus({ preventScroll: true });
    trigger.click();
    return true;
  }

  function openChordFunction(shortcut: string) {
    if (clickChordFunction(shortcut)) return true;
    const needsToolsPage = wideKeyGrid && chordKeyPage === 'input' && shortcut !== CHORD_FUNCTION_SHORTCUTS.subdivisions;
    if (mode !== 'common' || (!collapsed && !needsToolsPage)) return false;
    pendingChordFunction.current = shortcut;
    if (needsToolsPage) setChordKeyPage('tools');
    setCollapsed(false);
    return true;
  }

  function navigateNotation(direction: 'previous' | 'next') {
    if (mode === 'text') {
      keepTextModeRef.current = true;
      onNavigate(direction, undefined, { bar: true });
      return;
    }
    if (notationMode === 'rhythm') {
      const result = applyRhythmAction({ type: 'move', direction: direction === 'previous' ? -1 : 1 });
      if (result.cursor.cursorUnit === rhythmCursor.cursorUnit) onNavigate(direction);
      return;
    }
    if (notationMode === 'jianpu') {
      const result = applyJianpuAction({ type: 'move', direction: direction === 'previous' ? -1 : 1 });
      const movedToAnotherBar = result.target.sectionId !== session.target.sectionId
        || result.target.barId !== session.target.barId;
      if (movedToAnotherBar) return;
      const didMove = result.cursor.beatIndex !== jianpuCursor.beatIndex
        || result.cursor.unitIndex !== jianpuCursor.unitIndex
        || result.cursor.noteIndex !== (jianpuCursor.noteIndex ?? null);
      if (!didMove) onNavigate(direction);
      return;
    }
    onNavigate(direction);
  }

  function handleDurationRowShortcut(event: KeyboardEvent) {
    if (!present || !bar || hasUnmeteredChords(bar) || mode === 'text' || graceDraft || event.defaultPrevented
      || event.altKey || event.ctrlKey || event.metaKey || event.isComposing || event.keyCode === 229
      || event.key === 'Process') return false;
    const element = event.target;
    if (!(element instanceof HTMLElement) || element.isContentEditable
      || element.closest('input, textarea, select, [role="textbox"], [role="listbox"], [role="menu"], [aria-modal="true"], [inert]')) return false;

    const key = event.key.toUpperCase();
    const duration = RHYTHM_ADJACENT_DURATIONS.get(event.code) ?? RHYTHM_ADJACENT_DURATIONS.get(key);
    if (!duration) return false;
    if (notationMode === 'chords') {
      if (event.shiftKey || subdivisionsExpanded || bar.chordTimingUnspecified || chordCompositionActive.current
        || !getOpenSpecialPicker()?.contains(element)) return false;
      if (event.repeat) return true;
      if (duration === 'e') insertEighthChordRest();
      else if (duration === 's') {
        setMultiRestActionError(language === 'zh' ? '十六分休止請在節奏鍵盤輸入。' : 'Enter sixteenth rests in the rhythm keyboard.');
      } else {
        const rest = CHORD_RESTS.find(([, base]) => base === duration)?.[0];
        if (offbeatSymbolError) setMultiRestActionError(offbeatSymbolError);
        else if (rest) applyChordSymbol(rest);
      }
      return true;
    }

    const dialog = element.closest('[role="dialog"]');
    if (dialog && dialog !== panelRef.current) return false;
    if (notationMode === 'rhythm') {
      applyRhythmAction({ type: 'insert', token: event.shiftKey ? `${duration}r` : duration });
    } else {
      const jianpuDuration = JIANPU_ADJACENT_DURATIONS.get(event.code) ?? JIANPU_ADJACENT_DURATIONS.get(key);
      if (!jianpuDuration || event.shiftKey) return false;
      if (!event.repeat) applyJianpuAction({ type: 'set-duration', duration: jianpuDuration });
    }
    if (element.tagName === 'BUTTON' && panelRef.current?.contains(element)) panelRef.current.focus({ preventScroll: true });
    return true;
  }

  React.useEffect(() => {
    if (!present) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!bar) {
        if (event.key === 'Escape' && !event.defaultPrevented && !event.isComposing) {
          event.preventDefault();
          onDone();
        }
        return;
      }
      const element = event.target instanceof HTMLElement ? event.target : null;
      const isTyping = element?.tagName === 'INPUT' || element?.tagName === 'TEXTAREA' || element?.tagName === 'SELECT' || element?.isContentEditable;
      const isButtonActivation = element?.tagName === 'BUTTON' && (event.key === 'Enter' || event.key === ' ');
      const meta = event.metaKey || event.ctrlKey;
      const isRestKey = event.key.toUpperCase() === NOTATION_REST_KEY;
      const isAccentShortcut = !event.altKey && event.shiftKey
        && `Shift+${event.key.toUpperCase()}` === NOTATION_ACCENT_SHORTCUT;
      const durationStep = LONGER_DURATION_KEYS.includes(event.key) ? 1
        : SHORTER_DURATION_KEYS.includes(event.key) ? -1 : 0;
      const isChordEditing = !hasUnmeteredChords(bar) && !bar.chordTimingUnspecified && notationMode === 'chords' && session.target.field === 'chords';
      if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
      if (handleDurationRowShortcut(event)) {
        event.preventDefault();
        return;
      }
      if (notationMode === 'chords' && isAuditionShortcut(event)) {
        const button = panelRef.current?.querySelector<HTMLButtonElement>('[data-audition-button]');
        if (button) {
          event.preventDefault();
          if (!event.repeat) { button.focus({ preventScroll: true }); button.click(); }
        }
        return;
      }
      if (graceDraft) {
        if (event.key === 'Escape') { event.preventDefault(); closeGraceEditor(); }
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        if (activePicker) {
          setActivePicker(null);
          panelRef.current?.querySelector<HTMLButtonElement>(`[data-picker-trigger="${activePicker}"]`)?.focus({ preventScroll: true });
          return;
        }
        if (subdivisionsExpanded && notationMode === 'chords') {
          toggleSubdivisions();
          return;
        }
        if (pendingPhrase) {
          setPhraseStart(null);
          setNotationActionError(null);
          return;
        }
        onDone();
        return;
      }
      if (meta && event.key === 'Enter') {
        event.preventDefault();
        return;
      }
      if (event.altKey && !meta && !event.shiftKey && (!isTyping || panelRef.current?.contains(element))
        && switchKeyboardPage(event.code)) {
        event.preventDefault();
        return;
      }
      if (isChordEditing && mode !== 'text' && !subdivisionsExpanded && (event.altKey || isAccentShortcut) && !meta
        && !chordCompositionActive.current && (!isTyping || element === chordCaptureRef.current)
        && (element === document.body || panelRef.current?.contains(element)
          || (activePicker === 'articulation' && chordPickerRef.current?.contains(element)))) {
        const chordSelected = movableHarmony(storedChord);
        const modifier = event.altKey
          ? CHORD_ARTICULATION_OPTIONS.find(({ code, shift }) => event.code === code && event.shiftKey === shift)?.modifier
          : chordSelected && rejectedChord === null ? '^' : undefined;
        if (modifier || isAccentShortcut) {
          event.preventDefault();
          if (modifier && !event.repeat && chordSelected) applyChordArticulation(modifier);
          return;
        }
      }
      if (isChordEditing && mode !== 'text' && event.altKey && event.shiftKey && !meta
        && !chordCompositionActive.current
        && (!isTyping || element === chordCaptureRef.current)
        && (element === document.body || panelRef.current?.contains(element) || chordPickerRef.current?.contains(element))) {
        const shortcut = CHORD_FUNCTION_KEYS.get(event.code);
        if (shortcut && (!subdivisionsExpanded || shortcut === CHORD_FUNCTION_SHORTCUTS.subdivisions)) {
          if (event.repeat || openChordFunction(shortcut)) {
            event.preventDefault();
            return;
          }
        }
      }
      if (mode === 'text' || (notationMode === 'chords' && subdivisionsExpanded)) return;
      if (isChordEditing && !meta) {
        const inChordRestPicker = getOpenSpecialPicker()?.contains(element) ?? false;
        const plainSlash = event.key === '/' && !event.altKey && !event.shiftKey && !isTyping && inChordRestPicker;
        const symbol = plainSlash ? 'slash' : getChordSymbolKey(event);
        const canStepRest = durationStep !== 0 && !event.altKey && (!event.shiftKey || event.key === '+')
          && !offbeatSymbolError && rejectedChord === null;
        const restIndex = canStepRest
          ? CHORD_RESTS.findIndex(([rest]) => CHORD_SYMBOL_TOKENS[rest] === storedChord.trim().toLowerCase()) : -1;
        if (symbol || restIndex !== -1) {
          if (element && !chordCompositionActive.current && (element === chordCaptureRef.current
            || (!isTyping && (element === document.body || panelRef.current?.contains(element) || inChordRestPicker)))) {
            event.preventDefault();
            if (!event.repeat) {
              if (plainSlash && offbeatSymbolError) setMultiRestActionError(offbeatSymbolError);
              else if (restIndex !== -1 && durationStep) stepChordRest(restIndex, durationStep);
              else if (symbol === 'fill') fillChordSymbolSlashes();
              else if (symbol === 'multi') focusMultiRestCount();
              else if (symbol) applyChordSymbol(symbol);
            }
          }
          return;
        }
      }
      if (
        !isTyping
        && !isButtonActivation
        && isChordEditing
        && event.altKey
        && !meta
        && !event.isComposing
        && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
      ) {
        event.preventDefault();
        nudgeSelectedChord(event.key === 'ArrowLeft' ? -1 : 1, event.shiftKey ? 0.25 : 0.5);
        return;
      }
      if (
        !isTyping
        && !isButtonActivation
        && isChordEditing
        && event.altKey
        && !event.shiftKey
        && !meta
        && applyChordEndingShortcut(event.key, event.code)
      ) {
        event.preventDefault();
        return;
      }
      if (hasUnmeteredChords(bar) || (bar.chordTimingUnspecified && notationMode === 'chords') || isTyping || isButtonActivation || event.altKey || meta) return;
      if (isChordEditing && event.key === 'Tab' && !event.isComposing && (element === document.body || element === panelRef.current)) {
        event.preventDefault();
        onNavigate(event.shiftKey ? 'previous' : 'next');
      } else if (isChordEditing && event.shiftKey && event.key === ' ') {
        event.preventDefault();
        insertBeatBefore();
      } else if (isChordEditing && event.shiftKey && event.key === 'Enter') {
        event.preventDefault();
        onStructure('insert-before');
      } else if (isChordEditing && !event.shiftKey && event.key === 'Enter') {
        event.preventDefault();
        onNavigate('next', undefined, { bar: true });
      } else if (isChordEditing && !event.shiftKey && event.key === ' ') {
        event.preventDefault();
        onNavigate('next');
      } else if (isChordEditing && event.shiftKey && event.key === 'ArrowLeft') {
        event.preventDefault();
        onNavigate('previous', undefined, { bar: true });
      } else if (isChordEditing && event.shiftKey && event.key === 'ArrowRight') {
        event.preventDefault();
        onNavigate('next', undefined, { bar: true });
      } else if (isChordEditing && (!event.shiftKey || event.key === '|') && applyChordBarMarkerShortcut(event.key, event.code)) {
        event.preventDefault();
      } else if (notationMode === 'rhythm' && !event.shiftKey && event.key === 'Enter') {
        event.preventDefault();
        onNavigate('next', undefined, { bar: true });
      } else if (notationMode === 'rhythm' && !event.shiftKey && event.key === ' ') {
        event.preventDefault();
        navigateNotation('next');
      } else if (notationMode === 'jianpu' && !event.shiftKey && event.key === 'Enter') {
        event.preventDefault();
        onNavigate('next', undefined, { bar: true });
      } else if (notationMode === 'jianpu' && !event.shiftKey && event.key === ' ') {
        event.preventDefault();
        navigateNotation('next');
      } else if (event.key === 'ArrowLeft' || (event.key === 'Enter' && event.shiftKey)) {
        event.preventDefault();
        navigateNotation('previous');
      } else if (event.key === 'ArrowRight' || event.key === 'Enter') {
        event.preventDefault();
        navigateNotation('next');
      } else if (notationMode === 'rhythm' && (event.key === 'Home' || event.key === 'End')) {
        event.preventDefault();
        applyRhythmAction({ type: event.key === 'Home' ? 'home' : 'end' });
      } else if (notationMode === 'rhythm' && (event.key === 'Backspace' || event.key === 'Delete')) {
        event.preventDefault();
        if (!deleteEmptyBarIfPossible()) {
          applyRhythmAction({ type: 'delete', mode: event.key === 'Backspace' ? 'backspace' : 'delete' });
        }
      } else if (notationMode === 'rhythm' && ['w', 'h', 'q', 'e', 's'].includes(event.key.toLowerCase())) {
        event.preventDefault();
        const base = event.key.toLowerCase();
        applyRhythmAction({ type: 'insert', token: event.shiftKey ? `${base}r` : base });
      } else if (notationMode === 'rhythm' && !event.shiftKey && event.key in RHYTHM_NUMBER_MAP) {
        event.preventDefault();
        applyRhythmAction({ type: 'insert', token: RHYTHM_NUMBER_MAP[event.key] });
      } else if (notationMode === 'rhythm' && !event.shiftKey && event.key === '0') {
        event.preventDefault();
        applyRhythmAction({ type: 'toggle-rest' });
      } else if (notationMode === 'rhythm' && durationStep) {
        event.preventDefault();
        applyRhythmAction({ type: 'step-duration', direction: durationStep });
      } else if (notationMode === 'rhythm' && event.key === '/') {
        event.preventDefault();
        applyRhythmAction({ type: 'insert', token: '/' });
      } else if (notationMode === 'rhythm' && isRestKey) {
        event.preventDefault();
        applyRhythmAction(event.shiftKey ? { type: 'toggle-rest' } : { type: 'insert', token: 'qr' });
      } else if (notationMode === 'rhythm' && event.key === '3') {
        event.preventDefault();
        applyRhythmAction({ type: 'toggle-triplet' });
      } else if (notationMode === 'rhythm' && event.key.toLowerCase() === 'x') {
        event.preventDefault();
        applyRhythmAction({ type: 'cycle-cross-head' });
      } else if (notationMode === 'rhythm' && event.key === '%') {
        event.preventDefault();
        applyRhythmAction({ type: 'copy-previous' });
      } else if (notationMode === 'rhythm' && event.key === '.') {
        event.preventDefault();
        applyRhythmAction({ type: 'toggle-dot' });
      } else if (notationMode === 'rhythm' && (isAccentShortcut || event.key === '^')) {
        event.preventDefault();
        if (!isAccentShortcut || !event.repeat) applyRhythmAction({ type: 'toggle-accent' });
      } else if (notationMode === 'rhythm' && (event.key === '~' || event.key.toLowerCase() === 't')) {
        event.preventDefault();
        applyRhythmAction({ type: 'toggle-tie' });
      } else if (notationMode === 'jianpu' && (event.key === 'Backspace' || event.key === 'Delete')) {
        event.preventDefault();
        if (!deleteEmptyBarIfPossible()) {
          applyJianpuAction({ type: 'delete', direction: event.key === 'Backspace' ? 'backward' : 'forward' });
        }
      } else if (notationMode === 'jianpu' && /^[1-7]$/.test(event.key)) {
        event.preventDefault();
        applyJianpuAction({ type: 'insert-pitch', pitch: event.key as '1' | '2' | '3' | '4' | '5' | '6' | '7' });
      } else if (notationMode === 'jianpu' && (event.key === '0' || (isRestKey && !event.shiftKey))) {
        event.preventDefault();
        applyJianpuAction({ type: 'insert-rest' });
      } else if (notationMode === 'jianpu' && event.key === '-') {
        event.preventDefault();
        applyJianpuAction({ type: 'insert-hold' });
      } else if (notationMode === 'jianpu' && ['q', 'e', 's'].includes(event.key.toLowerCase())) {
        event.preventDefault();
        if (event.key.toLowerCase() === 'q') {
          applyJianpuAction({ type: 'set-duration', duration: 'quarter' });
        } else {
          toggleJianpuDuration(event.key.toLowerCase() === 'e' ? 'eighth' : 'sixteenth');
        }
      } else if (notationMode === 'jianpu' && ((event.shiftKey && event.key === 'ArrowDown') || event.key === '_')) {
        event.preventDefault();
        applyJianpuAction({ type: 'step-octave', delta: -1, targetPrevious: true });
      } else if (notationMode === 'jianpu' && ((event.shiftKey && event.key === 'ArrowUp') || event.key === '+' || event.key === '=')) {
        event.preventDefault();
        applyJianpuAction({ type: 'step-octave', delta: 1, targetPrevious: true });
      } else if (notationMode === 'jianpu' && event.key === 'ArrowDown') {
        event.preventDefault();
        applyJianpuAction({ type: 'set-octave', octave: jianpuInputMode.octave < 0 ? 0 : -1 });
      } else if (notationMode === 'jianpu' && (event.key === 'ArrowUp' || event.key.toLowerCase() === 'h')) {
        event.preventDefault();
        applyJianpuAction({ type: 'set-octave', octave: jianpuInputMode.octave > 0 ? 0 : 1 });
      } else if (notationMode === 'jianpu' && (event.key === '#' || event.key.toLowerCase() === 'b')) {
        event.preventDefault();
        const accidental = event.key === '#' ? '#' : 'b';
        applyJianpuAction({
          type: 'set-accidental',
          accidental: jianpuInputMode.accidental === accidental ? '' : accidental
        });
      } else if (notationMode === 'jianpu' && event.key === '.') {
        event.preventDefault();
        applyJianpuAction({ type: 'toggle-dot' });
	      } else if (notationMode === 'jianpu' && event.key.toLowerCase() === 't') {
	        event.preventDefault();
	        applyJianpuAction({ type: event.shiftKey ? 'toggle-triplet' : 'toggle-slur' });
      } else if (isChordEditing && event.key === 'Backspace') {
        event.preventDefault();
        deleteLastChordInput();
      } else if (isChordEditing && event.key === 'Delete') {
        event.preventDefault();
        if (displayedChord) deleteLastChordInput();
        else deleteEmptyBarIfPossible();
      } else if (isChordEditing && event.key === '&' && !event.isComposing) {
        event.preventDefault();
        selectCurrentOffbeat();
      } else if (isChordEditing && event.key.length === 1 && event.key.trim()) {
        event.preventDefault();
        applyDirectChordText(`${directChordText}${event.key}`);
        window.requestAnimationFrame(() => {
          const capture = chordCaptureRef.current;
          if (!capture) return;
          capture.focus({ preventScroll: true });
          capture.setSelectionRange(capture.value.length, capture.value.length);
        });
      }
      // A handled note shortcut transfers hardware input from the last clicked
      // toolbar button to the score. Enter can then advance the measure.
      if (event.defaultPrevented && notationMode !== 'chords' && !isTyping && !isButtonActivation
        && element?.tagName === 'BUTTON' && panelRef.current?.contains(element)) {
        panelRef.current.focus({ preventScroll: true });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const applyChordKey = (value: string) => applyDisplayedChord(value, undefined, 'key');

  const applyRoot = (root: string) => {
    if (bassMode) {
      const main = withoutModifiers(displayedChord).split('/')[0] || (chordInputMode === 'letters' ? 'C' : '1');
      applyChordKey(`${main}/${root}${trailingModifiers(displayedChord)}`);
      return;
    }
    applyChordKey(buildChord({
      ...chordParts,
      root,
      accidental: '',
      quality: chordParts.root ? chordParts.quality : '',
      mode: chordInputMode
    }));
  };

  const chordWithAccidental = (accidental: 'b' | '#') => {
    if (bassMode) {
      const [main, currentBass = rootChoices[0]] = withoutModifiers(displayedChord).split('/');
      const parsedBass = parseChordParts(currentBass, chordInputMode);
      const root = parsedBass.root || rootChoices[0];
      const bass = buildChord({
        ...appendAccidental(parsedBass, accidental),
        root,
        bass: '',
        modifiers: '',
        mode: chordInputMode
      });
      return `${main || rootChoices[0]}/${bass}${trailingModifiers(displayedChord)}`;
    }
    return buildChord({
      ...appendAccidental(chordParts, accidental),
      root: chordParts.root || rootChoices[0],
      mode: chordInputMode
    });
  };

  const chordWithFragment = (fragment: string) => {
    // Quality choices replace one another; numeric keys still compose 11/13.
    const isQuality = ['m', 'maj', 'dim', 'aug', 'm7b5'].includes(fragment);
    const suffix = chordParts.quality.replace(/^(?:maj|dim|aug|m)/, '');
    const modifier = ['sus', 'add', 'alt'].includes(fragment);
    const completed = chordParts.quality.replace(/(?:(?:sus|add|alt))+$/, '');
    const modified = fragment === 'sus' && /sus(?:2|4)?/.test(completed)
      || fragment === 'alt' && completed.includes('alt')
      ? completed
      : `${completed}${fragment}`;
    const quality = fragment === 'm7b5'
      ? fragment
      : isQuality ? `${fragment}${suffix}` : modifier ? modified : `${chordParts.quality}${fragment}`;
    return buildChord({
      ...chordParts,
      root: chordParts.root || rootChoices[0],
      quality,
      mode: chordInputMode
    });
  };

  const appendQualityFragment = (fragment: string) => {
    setBassMode(false);
    applyChordKey(chordWithFragment(fragment));
  };

  const chordWithQuality = (quality: string) => buildChord({
    ...chordParts,
    root: chordParts.root || rootChoices[0],
    quality,
    mode: chordInputMode
  });

  function chordArticulationDisabledReason(modifier: ChordModifier) {
    if (modifier === QUARTER_BEAT_PUSH && (!movableHarmony(storedChord) || activeChordOffset !== 0)) {
      return language === 'zh' ? '請先選取正拍上的和弦。' : 'Select a chord on a beat first.';
    }
    if (editOffset && CHORD_TIMING_ARROW.test(modifier)) {
      return language === 'zh' ? '目前選取的是拍內的和弦。請選取正拍上的和弦再加箭頭。' : 'Select an on-beat chord to add a timing arrow.';
    }
    return '';
  }

  function applyChordArticulation(modifier: ChordModifier) {
    if (chordArticulationDisabledReason(modifier)) return;
    const clean = withoutModifiers(displayedChord) || rootChoices[0];
    applyChordKey(toggleChordModifier(clean + trailingModifiers(displayedChord), modifier));
  }

  const applyBarText = () => {
    if (!bar) return;
    const result = setBarChordText(session.draftSong, session.target, barText, barInputContext);
    setBarTextError(result.error);
    if (!result.error) {
      if (result.song !== session.draftSong) onApplyDraft(result.song, { mergeKey: `bar-text:${bar.id}` });
      setActivePicker(null);
    }
  };

  const wholeBarInputProps = {
    value: barText,
    name: 'whole-bar-chords',
    autoComplete: 'off',
    spellCheck: false,
    'aria-label': language === 'zh' ? '整小節和弦' : 'Whole bar chords',
    'aria-describedby': barInputHintId,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => setBarText(event.target.value),
    onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
      event.preventDefault();
      applyBarText();
    }
  };
  const barInputHint = <span id={barInputHintId} className="text-xs text-slate-600">
    {language === 'zh' ? '和弦用空格分隔，· 表示空拍。' : 'Separate chords with spaces. Use · for an empty beat.'}
  </span>;

  const applyMultiMeasureRest = (count = multiRestCountNumber) => {
    const result = setMultiMeasureRestAtBar(session.draftSong, session.target, count);
    setMultiRestActionError(result.error);
    if (!result.error) {
      onApplyDraft(result.song, { mergeKey: `multi-rest:${bar?.id ?? session.target.barId}` });
    }
  };

  const deleteLastChordInput = () => {
    if (rejectedChord === null && bassMode && !chordParts.bass) {
      setBassMode(false);
      return;
    }
    if (!directChordText) {
      if (activeChordOffset !== 0) {
        selectChordPosition(session.target.slotIndex, 0);
        return;
      }
      onNavigate('previous');
      return;
    }
    if (canEraseChordKey) {
      const previous = lastKeyStep.before;
      const beat = session.target.slotIndex;
      const span = getChordTokenBeatSpan(previous, beatCount);
      // A later edit may have occupied a beat once covered by a rest/repeat.
      const wouldCoverNewContent = !editingAdditional && /^(?:0|%|\|)/.test(previous)
        && (beatSlots.slice(beat + 1, beat + span).some(slot => slot.chord)
          || bar?.chordSubdivisions?.some(entry => entry.beat >= beat && entry.beat < beat + span));
      if (applyStoredChord(wouldCoverNewContent ? '' : previous, 'eraseKey') && !previous.includes('/')) setBassMode(false);
      return;
    }
    const characters = Array.from(directChordText);
    applyDirectChordText(characters.slice(0, -1).join(''));
  };

  const fillRemainingSlashes = () => {
    if (!bar || hasUnmeteredChords(bar) || bar.chordTimingUnspecified) return;
    let nextSong = session.draftSong;
    const ownership = getChordDisplaySlotOwnership(bar.chords, beatCount);
    for (let slotIdx = session.target.slotIndex; slotIdx < beatCount; slotIdx += 1) {
      if (!ownership[slotIdx] && !bar.chordSubdivisions?.some(entry => entry.beat === slotIdx)) {
        nextSong = setChordAtBeatSlot(nextSong, { ...session.target, slotIndex: slotIdx }, '/');
      }
    }
    if (nextSong !== session.draftSong) {
      onApplyDraft(nextSong, { mergeKey: `fill-slashes:${bar.id}:${session.target.slotIndex}` });
    }
  };

  const deleteEmptyBarIfPossible = () => {
    if (voiceTarget || !isBarCompletelyEmpty(sourceBar)) return false;
    onStructure('delete');
    return true;
  };

  const updateFields = (patch: Parameters<typeof updateEditableBarFields>[2], mergeKey?: string) => {
    applyBaseDraft(
      updateEditableBarFields(baseEditorSong, session.target, patch),
      mergeKey ? { mergeKey } : undefined
    );
  };

  const applyBarKey = (key: Key | null) => {
    const nextWrittenKey = key ? transposeKeyWithPreference(key, -globalKeyShift, key) : undefined;
    const changed = applyBarKeyChange(session.draftSong, session.target, nextWrittenKey);
    onApplyDraft(
      key && bar?.chordKeyUnspecified ? updateEditableBarFields(changed, session.target, { chordKeyUnspecified: undefined }) : changed,
      { mergeKey: `bar-key:${bar?.id ?? session.target.barId}` }
    );
  };

  const viewport = window.visualViewport;
  const viewportWidth = viewport?.width ?? window.innerWidth;
  const viewportHeight = viewport?.height ?? window.innerHeight;
  const viewportTop = viewport?.offsetTop ?? 0;
  const viewportLeft = viewport?.offsetLeft ?? 0;
  // Orientation comes from the device, not a viewport: the phone's own keyboard shrinks the visual
  // viewport, and some third-party keyboards shrink the layout viewport too, so a portrait phone
  // with its keyboard up must not read as landscape.
  const compactLandscapeKeyboard = deviceLayout !== 'desktop' && isCompactLandscapeDevice();
  const phone = deviceLayout === 'phone';
  const phoneWide = phone && compactLandscapeKeyboard;
  const wideKeyGrid = compactLandscapeKeyboard && !phone;
  const keyboardOffset = Math.max(0, window.innerHeight - viewportHeight - viewportTop);
  const isDocked = deviceLayout !== 'desktop';
  const dockMaxHeight = Math.max(140, viewportHeight - 16);
  // Typing into a bar text field on a phone: its own keyboard takes half the screen.
  // A focused field means the phone's keyboard is up even when the viewport doesn't say so
  // (third-party keyboards pan the page instead of shrinking the visual viewport).
  const textTyping = phone && mode === 'text' && (textFieldFocused || keyboardOffset > 120);
  // The phone keyboard leaves little score visible: name the bar being edited inside the panel,
  // and re-reveal it once the keyboard has settled.
  const textTargetBarNumber = located
    ? session.draftSong.sections.slice(0, located.sectionIndex).reduce((count, item) => count + item.bars.length, 0) + located.barIndex + 1
    : null;
  const textTargetChords = currentBarText.replace(/(?:\s*·)+\s*$/, '').trim();
  const textTargetLabel = [section?.title?.trim(), textTargetBarNumber ? (language === 'zh' ? `第 ${textTargetBarNumber} 小節` : `Bar ${textTargetBarNumber}`) : null]
    .filter(Boolean).join(' · ');
  React.useEffect(() => {
    if (!textTyping) return;
    const publish = () => window.dispatchEvent(new Event(PREVIEW_KEYBOARD_LAYOUT_EVENT));
    const timers = [80, 360, 700].map(delay => window.setTimeout(publish, delay));
    return () => timers.forEach(window.clearTimeout);
  }, [textTyping, session.target.barId]);
  const compactHardwareMode = notationMode === 'chords' && deviceLayout === 'desktop' && !desktopKeysVisible && mode === 'common';
  const panelStyle: React.CSSProperties = deviceLayout === 'phone'
    ? {
        position: 'fixed',
        left: viewportLeft,
        bottom: keyboardOffset,
        width: viewportWidth,
        // All input modes follow their content; short viewports use compact rows.
        height: 'auto',
        // While its own keyboard is up, the text panel may take all but a strip of the score.
        maxHeight: textTyping
          ? `${Math.max(0, viewportHeight - 96)}px`
          : 'max(0px, calc(var(--phone-score-half-viewport, 50dvh) - var(--phone-score-top, 0px)))'
      }
    : deviceLayout === 'tablet'
      ? {
          position: 'fixed',
          left: viewportLeft,
          bottom: keyboardOffset,
          width: viewportWidth,
          height: 'auto',
          maxHeight: dockMaxHeight
        }
      : (() => {
          const width = Math.min(620, (viewportWidth - 24) / keyboardScale);
          // The keys use their natural height, bounded by the visible viewport.
          const availableHeight = (viewportHeight - 24) / keyboardScale;
          const estimatedHeight = hasUnmeteredChords(bar) || (bar?.chordTimingUnspecified && notationMode === 'chords') || (notationMode === 'chords' && subdivisionsExpanded)
            ? Math.min(420, availableHeight)
            : notationMode !== 'chords'
            ? Math.min(440, availableHeight)
            : mode === 'text'
            ? Math.min(300, availableHeight)
            : desktopKeysVisible
              ? Math.min(340, availableHeight)
              : Math.min(260, availableHeight);
          const scaledHeight = Math.max(estimatedHeight, Math.min(440, availableHeight)) * keyboardScale;
          const preferredBelow = initialAnchor.current.bottom + 10;
          const preferredTop = preferredBelow + scaledHeight <= viewportTop + viewportHeight - 12
            ? preferredBelow
            : initialAnchor.current.top - scaledHeight - 10;
          const top = Math.max(viewportTop + 12, Math.min(preferredTop, viewportTop + viewportHeight - scaledHeight - 12));
          const left = Math.max(viewportLeft + 12, Math.min(initialAnchor.current.left, viewportLeft + viewportWidth - width * keyboardScale - 12));
          return {
            position: 'fixed',
            top: keyboardPosition.position?.top ?? top,
            left: keyboardPosition.position?.left ?? left,
            width,
            height: 'auto',
            maxHeight: availableHeight,
            transform: `scale(${keyboardScale})`,
            transformOrigin: 'top left'
          };
        })();

  const buttonClass = 'inline-flex min-h-8 min-w-0 items-center justify-center rounded-[11px] border border-white/80 bg-white/95 px-2 text-[11px] font-semibold text-slate-700 shadow-[0_1px_0_rgba(15,23,42,0.18),0_2px_5px_rgba(15,23,42,0.10)] transition-[transform,background-color,box-shadow,border-color,color] duration-75 hover:bg-white active:translate-y-px active:scale-[0.98] active:bg-slate-50 active:shadow-none disabled:shadow-none disabled:opacity-40';
  const characterKeyClass = `${buttonClass} rounded-[12px] border-white/90 bg-white/95 font-semibold text-slate-900`;
  const utilityKeyClass = `${buttonClass} border-white/40 bg-slate-300/75 text-slate-700`;
  const copyKeyClass = `${utilityKeyClass} dark:!border-sky-800 dark:!bg-sky-950 dark:!text-sky-200 !border-sky-300/80 !bg-sky-100/90 !text-sky-800 hover:!bg-sky-100`;
  const pasteKeyClass = `${utilityKeyClass} dark:!border-emerald-800 dark:!bg-emerald-950 dark:!text-emerald-200 !border-emerald-300/80 !bg-emerald-100/90 !text-emerald-800 hover:!bg-emerald-100`;
  const toolbarButtonClass = 'inline-flex shrink-0 min-h-8 min-w-8 items-center justify-center whitespace-nowrap rounded-[11px] border border-white/80 bg-white/85 px-2 text-[11px] font-semibold text-slate-700 shadow-[0_1px_3px_rgba(15,23,42,0.09)] transition-[transform,background-color,box-shadow] duration-75 hover:bg-white active:translate-y-px active:scale-[0.97] active:bg-slate-100 disabled:shadow-none disabled:opacity-35';
  const activeButtonClass = 'keyboard-key-active !border-indigo-500/70 !bg-indigo-700 !text-white !shadow-[0_1px_0_rgba(49,46,129,0.8),0_3px_8px_rgba(79,70,229,0.28)] hover:!bg-indigo-700';
  const renderChordArticulationKeys = (compact = false) => {
    const zh = language === 'zh';
    const modifiers = trailingModifiers(displayedChord);
    return CHORD_ARTICULATION_OPTIONS.map(({ modifier, label, description, shortcuts }) => {
      const pressed = modifiers.includes(modifier);
      const whyDisabled = chordArticulationDisabledReason(modifier);
      const canUseShortcut = !whyDisabled && movableHarmony(storedChord);
      const timingArrow = CHORD_TIMING_ARROW.test(modifier);
      const shortcut = shortcuts.join(' ');
      const requirement = timingArrow
        ? (zh ? '先選取正拍上的和弦再使用快捷鍵。' : 'Select a chord on a beat to use this shortcut.')
        : (zh ? `${description.zh} 有和弦時可用快捷鍵。` : `${description.en} The shortcut applies to an existing chord.`);
      const hint = whyDisabled || (canUseShortcut ? description[language] : requirement);
      return <button key={modifier} type="button"
        className={`${buttonClass} ${compact ? '!min-h-7' : '!min-h-11'} touch-manipulation px-0 motion-reduce:transition-none motion-reduce:active:translate-y-0 motion-reduce:active:scale-100 ${pressed ? activeButtonClass : ''}`}
        disabled={Boolean(whyDisabled)}
        aria-label={label[language]} aria-pressed={pressed}
        aria-description={hint} aria-keyshortcuts={canUseShortcut ? shortcut : undefined} data-shortcut-details
        data-shortcut-hint={canUseShortcut ? undefined : shortcut}
        onClick={() => applyChordArticulation(modifier)}>
        {modifier === '^' ? <span aria-hidden="true" className="text-xl">&gt;</span>
          : modifier === '~' ? <span aria-hidden="true" className="font-rhythm text-[22px] leading-none">ß</span>
          : <ChordTimingArrow marker={modifier} className="h-6 w-8" strokeWidth={1.8} />}
      </button>;
    });
  };
  // Phone rest sheet: a caption under each symbol, or why it can't be used right now.
  const dockSymbolCaption = (zh: string, en: string, reason?: string | null) => dockPicker && activePicker === 'special'
    ? <span data-dock-caption data-reason={reason ? true : undefined} aria-hidden="true">{reason ? reason.replace(/[。.]$/, '') : language === 'zh' ? zh : en}</span>
    : null;
  const REST_CAPTIONS: Record<string, [string, string]> = { quarter: ['四分休止', 'Quarter'], half: ['二分休止', 'Half'], whole: ['全休止', 'Whole'] };
  const renderChordRestKeys = (compact = false) => (compact ? CHORD_RESTS : [...CHORD_RESTS].reverse()).map(([symbol, base]) => {
    const disabledReason = offbeatSymbolError || (symbol === 'half' ? halfRestPlacementError : null);
    const tooltip = chordSymbolTooltip(symbol, disabledReason, compact ? undefined : RHYTHM_ADJACENT_NOTE_KEYS[base].key);
    const token = CHORD_SYMBOL_TOKENS[symbol];
    const selected = storedChord === token && !disabledReason;
    return <button key={symbol} type="button" disabled={Boolean(disabledReason)}
      {...tooltip}
      data-shortcut-input={disabledReason ? undefined : token}
      className={`${buttonClass} ${compact ? '!min-h-8' : 'min-h-0'} px-0 disabled:cursor-not-allowed ${selected ? activeButtonClass : ''}`}
      onClick={() => applyChordSymbol(symbol)}
      aria-label={CHORD_SYMBOL_OPTIONS[symbol].label[language]} aria-pressed={selected}>
      <span className="font-rhythm text-[22px] leading-none" aria-hidden="true">{getRestGlyph(base)}</span>
      {!compact && dockSymbolCaption(...REST_CAPTIONS[symbol], disabledReason)}
    </button>;
  });
  const fieldClass = 'h-9 w-full rounded-xl border border-white/90 bg-white/95 px-3 text-sm font-semibold text-slate-800 shadow-inner outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200/70';

  const dragGrip = deviceLayout === 'desktop' ? <button type="button"
    data-preview-keyboard-grip {...keyboardPosition.gripProps}
    className={`${toolbarButtonClass} flex-1 cursor-grab touch-none active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-indigo-500`}
    aria-label={language === 'zh' ? '移動鍵盤（可用方向鍵）' : 'Move keyboard (arrow keys supported)'}
    data-shortcut-label={language === 'zh' ? '移動鍵盤' : 'Move keyboard'}
    aria-keyshortcuts="ArrowLeft ArrowUp ArrowDown ArrowRight"
    data-shortcut-details
    aria-description={language === 'zh' ? '可拖曳或按方向鍵微調，按住 Shift 移動較遠。' : 'Drag to move or use the arrow keys. Hold Shift for larger steps.'}><GripHorizontal size={18} /></button> : null;

  const changeKeyboardScale = (percent: number) => {
    setActivePicker(null);
    keyboardSize.setScale(percent);
  };
  const scaleControls = deviceLayout === 'desktop' ? <div role="group"
    aria-label={language === 'zh' ? '鍵盤大小' : 'Keyboard size'} className="flex shrink-0 items-center gap-1">
    <button type="button" className={toolbarButtonClass}
      disabled={keyboardSize.percent <= MIN_KEYBOARD_SCALE}
      aria-label={language === 'zh' ? '縮小鍵盤' : 'Shrink keyboard'}
      title={language === 'zh' ? '縮小鍵盤' : 'Shrink keyboard'}
      onClick={() => changeKeyboardScale(keyboardSize.percent - KEYBOARD_SCALE_STEP)}><Minus size={16} /></button>
    <button type="button" className={`${toolbarButtonClass} min-w-14 tabular-nums`}
      aria-label={language === 'zh' ? `鍵盤大小 ${keyboardSize.percent}%，恢復預設 ${keyboardSize.defaultPercent}%` : `Keyboard size ${keyboardSize.percent}%, reset to default ${keyboardSize.defaultPercent}%`}
      title={language === 'zh' ? `恢復此視窗的預設 ${keyboardSize.defaultPercent}%（分別記住大小）` : `Reset this window size to ${keyboardSize.defaultPercent}% (saved separately)`}
      onClick={() => { setActivePicker(null); keyboardSize.resetScale(); }}>{keyboardSize.percent}%</button>
    <button type="button" className={toolbarButtonClass}
      disabled={keyboardSize.percent >= MAX_KEYBOARD_SCALE}
      aria-label={language === 'zh' ? '放大鍵盤' : 'Enlarge keyboard'}
      title={language === 'zh' ? '放大鍵盤' : 'Enlarge keyboard'}
      onClick={() => changeKeyboardScale(keyboardSize.percent + KEYBOARD_SCALE_STEP)}><Plus size={16} /></button>
  </div> : null;



  const activeChordMarkIndex = bar
    ? getChordBeatSlots(bar, beatCount)[Math.max(0, Math.min(beatCount - 1, session.target.slotIndex))]?.rawChordIndex
      ?? Math.max(0, Math.min(beatCount - 1, session.target.slotIndex))
    : Math.max(0, session.target.slotIndex);
  const activeChordMark = bar?.chordMarks?.[activeChordMarkIndex];
  const activeChordColor = activeChordMark?.color ?? (activeChordMark?.special ? DEFAULT_SPECIAL_CHORD_COLOR : undefined);
  const activeRhythmColor = bar?.rhythmMark?.color ?? (bar?.rhythmMark ? DEFAULT_RHYTHM_MARK_COLOR : undefined);
  const activeUnisonColor = bar?.unisonMark?.enabled
    ? bar.unisonMark.color ?? DEFAULT_UNISON_MARK_COLOR
    : undefined;
  const selectedPreviewColor = notationMode === 'chords'
    ? activeChordColor
    : notationMode === 'rhythm'
      ? activeRhythmColor
      : activeUnisonColor;
  const previewColorLabel = notationMode === 'chords'
    ? (language === 'zh' ? '和弦色' : 'Chord color')
    : notationMode === 'rhythm'
      ? (language === 'zh' ? '節奏色' : 'Rhythm color')
      : (language === 'zh' ? '簡譜色' : 'Jianpu color');
  const previewColorDisabled = notationMode === 'chords' ? editingAdditional : notationMode === 'rhythm' && !bar?.rhythm?.trim();

  const updateActiveChordMark = (nextMark: NonNullable<Bar['chordMarks']>[number] | undefined) => {
    if (!bar) return;
    const nextMarks = { ...(bar.chordMarks ?? {}) };
    if (nextMark?.color || nextMark?.special || nextMark?.beatOffset) {
      nextMarks[activeChordMarkIndex] = nextMark;
    } else {
      delete nextMarks[activeChordMarkIndex];
    }
    updateFields(
      { chordMarks: getCleanChordMarks(nextMarks) },
      `chord-color:${bar.id ?? session.target.barId}:${activeChordMarkIndex}`
    );
  };

  const renderChordBeatOffsetPicker = () => {
    const source = { chord: storedChord, beat: session.target.slotIndex, offset: activeChordOffset };
    const occupiedOffsets = bar && movableHarmony(storedChord)
      ? ([0, 0.25, 0.5, 0.75] as const).filter(
          candidate => candidate !== activeChordOffset
            && moveChordToBeat(bar, beatCount, source, session.target.slotIndex, { targetOffset: candidate }) === bar
        )
      : bar?.chordSubdivisions?.filter(e => e.beat === session.target.slotIndex).map(e => e.offset);
    return <div className="flex flex-wrap items-center gap-2">
      {bar && movableHarmony(storedChord) && <label className="flex items-center gap-1 text-xs font-semibold">
        {language === 'zh' ? '移動和弦' : 'Move chord'}
        <select name="move-chord-to-beat" className="min-h-8 rounded border border-slate-300 bg-white px-1 text-slate-900" value={source.beat}
          onChange={event => {
            const to = Number(event.target.value);
            const next = moveChordToBeat(bar, beatCount, source, to, { targetOffset: activeChordOffset });
            if (next === bar) return;
            onApplyDraft(updateBarById(session.draftSong, session.target, () => next));
            const rawChordIndex = getChordBeatSlots(next, beatCount)[to]?.rawChordIndex ?? null;
            onNotationCursorChange({
              kind: 'chord',
              slotIndex: to,
              rawChordIndex,
              auditionOffset: activeChordOffset,
              ...(activeChordOffset !== 0 || editOffset !== undefined ? { editOffset: activeChordOffset } : {})
            });
          }}>
          {Array.from({ length: beatCount }, (_, beat) => <option key={beat} value={beat}
            disabled={beat !== source.beat && moveChordToBeat(bar, beatCount, source, beat, { targetOffset: activeChordOffset }) === bar}>
            {language === 'zh' ? `第 ${beat + 1} 拍` : `Beat ${beat + 1}`}</option>)}
        </select>
      </label>}
      <ChordBeatOffsetPicker
        occupiedOffsets={occupiedOffsets}
        value={activeChordOffset || undefined}
        disabled={!canOffsetChord(storedChord)}
        language={language}
        onChange={value => {
          const targetOffset = value as ChordBeatOffsetValue;
          if (bar && movableHarmony(storedChord)) {
            const next = moveChordToBeat(bar, beatCount, source, session.target.slotIndex, { targetOffset });
            if (next !== bar) {
              onApplyDraft(updateBarById(session.draftSong, session.target, () => next), { mergeKey: `chord-position:${bar.id}:${session.target.slotIndex}` });
              const rawChordIndex = getChordBeatSlots(next, beatCount)[session.target.slotIndex]?.rawChordIndex ?? null;
              setAuditionSelection(null);
              onNotationCursorChange({
                kind: 'chord',
                slotIndex: session.target.slotIndex,
                rawChordIndex,
                editOffset: targetOffset,
                auditionOffset: targetOffset
              });
            }
            return;
          }
          onApplyDraft(setChordBeatOffset(session.draftSong, session.target, value), { mergeKey: `chord-position:${bar?.id}:${session.target.slotIndex}` });
        }}
      /></div>;
  };

  const applyPreviewColor = (color: AnnotationColorId) => {
    if (!bar || previewColorDisabled) return;
    const shouldClear = selectedPreviewColor === color;
    if (notationMode === 'chords') {
      updateActiveChordMark({ ...activeChordMark, color: shouldClear ? undefined : color });
      return;
    }
    if (notationMode === 'rhythm') {
      updateFields(
        { rhythmMark: shouldClear ? undefined : { color } },
        `rhythm-color:${bar.id ?? session.target.barId}`
      );
      return;
    }
    updateFields(
      { unisonMark: shouldClear ? undefined : { enabled: true, color } },
      `jianpu-color:${bar.id ?? session.target.barId}`
    );
  };


  if (!bar || !section) {
    const fallbackStyle: React.CSSProperties = isDocked
      ? {
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          width: '100vw'
        }
      : { position: 'fixed', left: '50%', top: '50%', width: 'min(520px, calc(100vw - 24px))', transform: 'translate(-50%, -50%)' };
    const isDeleted = session.targetStatus === 'deleted' || (isPickup && !sourceSession.draftSong.pickup);
    return (
      <KeyboardSurface docked={isDocked}
        ref={panelRef}
        data-preview-bar-editor data-keyboard-refined
        data-preview-edit-ui
        role="dialog"
        aria-label={language === 'zh' ? '預覽快捷編輯' : 'Preview quick editor'}
        className="z-[5000] rounded-t-[26px] border border-white/80 bg-slate-100/95 p-3 shadow-[0_24px_70px_rgba(15,23,42,0.24)] backdrop-blur-xl"
        style={{ ...fallbackStyle, paddingBottom: isDocked ? 'max(12px, env(safe-area-inset-bottom))' : undefined }}
      >
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <div className="truncate text-[11px] font-semibold text-indigo-600">{section?.title}</div>
            <div className="truncate text-sm font-bold text-slate-900">
              {isDeleted
                ? (language === 'zh' ? '小節已刪除，可復原或完成這次編輯' : 'Bar deleted. Undo it or finish this edit.')
                : (language === 'zh' ? '正在恢復選取位置，請重新點選小節' : 'Restoring the selection. Please tap the bar again.')}
            </div>
          </div>
          <button type="button" className={toolbarButtonClass} disabled={session.past.length === 0} onClick={onUndo} aria-label="Undo" aria-keyshortcuts={WORKSPACE_SHORTCUTS.undo} data-shortcut-label={language === 'zh' ? '撤銷' : 'Undo'}><Undo2 size={15} /></button>
          <button type="button" className={`${toolbarButtonClass} !text-rose-700`} onClick={onCancel} aria-label={language === 'zh' ? '取消編輯' : 'Cancel editing'}><X size={16} /></button>
          <button type="button" className={`${toolbarButtonClass} !border-indigo-500 !bg-indigo-700 !text-white`} onClick={onDone} aria-label={language === 'zh' ? '完成' : 'Done'} aria-keyshortcuts={!bar ? 'Escape' : undefined}><Check size={16} /><span className="ml-1">{language === 'zh' ? '完成' : 'Done'}</span></button>
        </div>
      </KeyboardSurface>
    );
  }

  const selectedAudio = auditionSelection?.anchorKey === sourceSession.target.anchorKey && auditionSelection.cursor === chordCursor
    ? auditionSelection : null;
  const auditionOffset = selectedAudio ? selectedAudio.offset : chordCursor?.auditionOffset;
  const auditionBeat = selectedAudio?.beat ?? sourceSession.target.slotIndex;
  const orderedIndex = selectedAudio?.orderedIndex ?? chordCursor?.orderedIndex ?? 0;
  const orderedChords = bar.unmeteredChordLines?.flat() ?? (bar.chordTimingUnspecified ? bar.chords.filter(chord => chord.trim()) : null);
  const subdivision = auditionOffset !== undefined && bar.chordSubdivisions?.find(entry => entry.offset === auditionOffset && entry.beat === auditionBeat);
  const selectedToken = orderedChords?.[orderedIndex] ?? (subdivision ? subdivision.chord : undefined);
  const selectedChordLabel = selectedToken && !bar.chordKeyUnspecified ? convertStoredChordToDisplayedChord({
    chord: selectedToken, storageMode, outputMode: chordInputMode, storedKey, displayedKey
  }) : selectedToken ?? displayedChord;
  const audition = present && !isPickup && notationMode === 'chords' && <ChordAuditionControl
    song={auditionSong} language={language} identity={sourceSession.previewIdentity}
    editorShortcut prominent={deviceLayout === 'phone'} selectionLabel={selectedChordLabel} feedbackHost={auditionFeedbackHost}
    {...auditionPreferences}
    target={{ ...sourceSession.target, slotIndex: auditionBeat, orderedIndex, offset: auditionOffset }} />;

  if (hasUnmeteredChords(bar) || (bar.chordTimingUnspecified && notationMode === 'chords' && session.target.field === 'chords')) return <KeyboardSurface docked={isDocked} ref={panelRef} data-preview-bar-editor data-keyboard-refined data-preview-edit-ui data-device-layout={deviceLayout} role="dialog" aria-label={language==='zh'?'未定拍位和弦編輯':'Unmetered chord editor'} className="z-[5000] flex flex-col gap-3 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-xl" style={panelStyle}>
    <header className="flex shrink-0 items-center gap-2">{dragGrip}{scaleControls}<span className="min-w-0 flex-1 truncate text-sm font-bold">{section.title}</span>{deviceLayout !== 'phone' && audition}<button type="button" className={toolbarButtonClass} onClick={onUndo} disabled={!session.past.length} aria-label="Undo" aria-keyshortcuts={WORKSPACE_SHORTCUTS.undo} data-shortcut-label={language === 'zh' ? '撤銷' : 'Undo'}><Undo2 size={15}/></button><button type="button" className={toolbarButtonClass} onClick={onRedo} disabled={!session.future.length} aria-label="Redo" aria-keyshortcuts={WORKSPACE_SHORTCUTS.redo} data-shortcut-label={language === 'zh' ? '重做' : 'Redo'}><Redo2 size={15}/></button><button type="button" className={toolbarButtonClass} onClick={onCancel} aria-label={language === 'zh' ? '取消編輯' : 'Cancel editing'}><X size={15}/></button><button type="button" className={toolbarButtonClass} onClick={onDone} aria-label={language==='zh'?'完成':'Done'} aria-keyshortcuts="Escape"><Check size={15}/></button></header>
    {deviceLayout === 'phone' && audition && <div className="phone-audition-row">
      <span className="phone-audition-position">{language === 'zh' ? '未定拍位' : 'Unmetered'}</span>{audition}
    </div>}
    <div ref={setAuditionFeedbackHost} className="chord-audition-feedback" />
    <UnmeteredChordsEditor onSelectChord={orderedIndex => setAuditionSelection({ anchorKey: sourceSession.target.anchorKey, cursor: chordCursor, orderedIndex })} keyUnspecified={bar.chordKeyUnspecified} withinMeasure={!hasUnmeteredChords(bar)} lines={hasUnmeteredChords(bar)?bar.unmeteredChordLines!:[bar.chords]} language={language} onChange={lines=>hasUnmeteredChords(bar)?updateFields({unmeteredChordLines:lines}):onApplyDraft(updateBarById(session.draftSong,session.target,old=>({...old,chords:lines.flat()})))}/>
    {timingReview ? <ChordTimingReviewEditor key={JSON.stringify([bar.id, timingReview.signature, timingReview.positions])}
      review={timingReview} language={language} onConfirm={(positions, matching) => {
        onApplyDraft(confirmChordTiming(session.draftSong, session.target, timingReview, positions, matching));
      }}/> : !hasUnmeteredChords(bar)&&<button type="button" className="self-start rounded-md border border-slate-300 px-2 py-1 text-xs" onClick={()=>updateFields({chordTimingUnspecified:undefined})}>{language==='zh'?'設定和弦拍位':'Set chord beat positions'}</button>}
  </KeyboardSurface>;

  const closedCell = isClosedBar(sourceBar);
  const canToggleClosedCell = !isPickup && !voiceTarget && (closedCell || canCloseBar(sourceBar));
  const closedCellLabel = language === 'zh'
    ? closedCell ? '重新開啟小節' : '關閉此小節'
    : closedCell ? 'Reopen bar' : 'Close this bar';
  const barlineStateLabel = language === 'zh'
    ? { final: '終止小節線', double: '後雙小節線', 'double-start': '前雙小節線', off: '正常小節線' }[barlineState]
    : { final: 'final barline', double: 'double barline after', 'double-start': 'double barline before', off: 'normal barline' }[barlineState];
  function cycleBarline() {
    updateFields({
      doubleBar: barlineState === 'off',
      doubleBarStart: barlineState === 'double',
      finalBar: barlineState === 'double-start',
      repeatEnd: false
    });
  }
  const repeatGlyph = bar.repeatStart && bar.repeatEnd
    ? <span className="whitespace-nowrap text-[10px] tracking-tighter">|: :|</span>
    : bar.repeatEnd
      ? ':|'
      : '|:';
  const pickerTitles: Record<Exclude<KeyboardPicker, null>, string> = {
    quality: language === 'zh' ? '更多和弦種類' : 'More chord qualities',
    key: language === 'zh' ? '轉調' : 'Key change',
    time: language === 'zh' ? '小節拍號' : 'Time signature',
    special: language === 'zh' ? '休止與整小節符號' : 'Rests and whole-bar symbols',
    articulation: language === 'zh' ? '演奏記號' : 'Articulation',
    ending: language === 'zh' ? '房子記號' : 'Ending',
    navigation: language === 'zh' ? '導引記號' : 'Navigation',
    barline: language === 'zh' ? '小節線與反覆' : 'Barline and repeat',
    marks: language === 'zh' ? '反覆、房子與導引記號' : 'Repeats, endings and navigation',
    structure: language === 'zh' ? '小節操作' : 'Bar actions',
    bar: language === 'zh' ? '整小節輸入' : 'Whole bar input'
  };
  const pickerDimensions: Record<Exclude<KeyboardPicker, null>, { width: number; height: number }> = {
    quality: { width: 360, height: phone ? 264 : 210 },
    key: { width: 360, height: 230 },
    time: { width: 370, height: 174 },
    special: { width: 360, height: 126 },
    articulation: { width: 290, height: 146 },
    ending: { width: 190, height: 272 },
    navigation: { width: 360, height: 190 },
    barline: { width: 280, height: 108 },
    marks: { width: 360, height: 372 },
    structure: { width: 360, height: canToggleBarWidth ? 340 : 288 },
    bar: { width: 350, height: 170 }
  };
  const openPicker = (picker: Exclude<KeyboardPicker, null>, trigger: HTMLElement, gesture = false) => {
    if (activePicker === picker && !gesture) {
      setActivePicker(null);
      setPickerAnchor(null);
      return;
    }
    const rect = trigger.getBoundingClientRect();
    setMode('common');
    if (picker === 'special') {
      openedSpecialPickerScope.current = specialPickerScope;
      focusChordPicker.current = true;
    }
    setActivePicker(picker);
    setPickerByGesture(gesture);
    setPickerAnchor({ left: rect.left, top: rect.top, width: rect.width });
    setCollapsed(false);
  };
  openPickerRef.current = openPicker;
  const dockPicker = phone && !pickerByGesture;
  const pickerSize = activePicker ? pickerDimensions[activePicker] : null;
  const pickerWidth = pickerSize ? Math.min(pickerSize.width, viewportWidth - 16) : 0;
  const pickerHeight = pickerSize ? Math.min(pickerSize.height, viewportHeight - 16) : 0;
  const pickerLeft = pickerAnchor
    ? Math.max(viewportLeft + 8, Math.min(
        pickerAnchor.left + pickerAnchor.width / 2 - pickerWidth / 2,
        viewportLeft + viewportWidth - pickerWidth - 8
      ))
    : viewportLeft + 8;
  const pickerArrowLeft = pickerAnchor
    ? Math.max(16, Math.min(pickerWidth - 16, pickerAnchor.left + pickerAnchor.width / 2 - pickerLeft))
    : pickerWidth / 2;
  const pickerTop = pickerAnchor
    ? Math.max(viewportTop + 8, pickerAnchor.top - pickerHeight - 8)
    : viewportTop + 8;
  const keyboardSurfaceMode = notationMode === 'chords' ? mode : notationMode;
  const tempoControls = !isPickup && (
          <details className="shrink-0 rounded-lg border border-slate-200 bg-white/80 px-2 text-xs">
            <summary className="cursor-pointer py-1 font-semibold text-slate-600">{language === 'zh' ? '速度變化' : 'Tempo changes'}</summary>
            <div className="flex max-h-28 flex-wrap gap-3 overflow-y-auto py-2">
            <TempoChangeControl value={bar} language={language} label={language === 'zh' ? '小節速度' : 'Bar tempo'} onChange={patch => updateFields(patch)} />
            {section && <TempoChangeControl value={section} language={language} label={language === 'zh' ? '段落速度' : 'Section tempo'} onChange={patch => applyBaseDraft({ ...baseEditorSong, sections: baseEditorSong.sections.map(candidate => candidate.id === section.id ? { ...candidate, ...patch } : candidate) })} />}
            </div>
          </details>
      );

  const voiceControls = notationMode !== 'chords' && <NotationVoiceSelector
        key={`${session.previewIdentity}|${session.target.barId}|${notationMode}`}
        language={language}
        primaryName={primaryLabel(notationMode, isPickup ? -1 : sectionIndex, isPickup ? 0 : barIndex)}
        voices={sourceVoices ?? []} selectedId={selectedVoice?.id} canRenamePrimary={!isPickup || notationMode === 'jianpu'} canAdd={!isPickup || notationMode === 'jianpu'}
        context={`${section.title} · ${language === 'zh' ? `第 ${isPickup ? 0 : barIndex + 1} 小節` : `Bar ${isPickup ? 0 : barIndex + 1}`}`}
        onSelect={id => {
          setGraceDraft(null); setNotationActionError(null);
          if (notationMode === 'jianpu') {
            const nextSong = id ? projectNotationVoice(baseEditorSong, session.target, { mode: 'jianpu', id }) : baseEditorSong;
            const beat = getJianpuBarLayout(nextSong, session.target)?.beats[jianpuCursor.beatIndex];
            const note = beat?.notes.find(item => Math.abs(item.unitStart - jianpuCursor.unitIndex) < 0.001);
            onNotationCursorChange({ ...jianpuCursor, noteIndex: note?.noteIndex ?? null, voiceId: id });
          } else onNotationCursorChange({ ...rhythmCursor, voiceId: id });
        }}
        onRename={name => {
          if (selectedVoice) updateFields(notationMode === 'jianpu'
            ? { riffVoices: sourceBar?.riffVoices?.map(voice => voice.id === selectedVoice.id ? { ...voice, label: name } : voice) }
            : { rhythmVoices: sourceBar?.rhythmVoices?.map(voice => voice.id === selectedVoice.id ? { ...voice, label: name } : voice) });
          else applyBaseDraft(updateBarById(baseEditorSong, session.target, original => ({ ...original, [notationMode === 'jianpu' ? 'riffLabel' : 'rhythmLabel']: name })), { mergeKey: `voice-name:${sourceBar?.id}:${notationMode}` });
        }}
        onAdd={() => {
          const id = crypto.randomUUID();
          const label = language === 'zh' ? `聲部 ${(sourceVoices?.length ?? 0) + 2}` : `Voice ${(sourceVoices?.length ?? 0) + 2}`;
          updateFields(notationMode === 'jianpu'
            ? { riffVoices: [...(sourceBar?.riffVoices ?? []), { id, label, riff: '' }] }
            : { rhythmVoices: [...(sourceBar?.rhythmVoices ?? []), { id, label, rhythm: '' }] });
          onNotationCursorChange(notationMode === 'jianpu'
            ? { kind: 'jianpu', beatIndex: 0, unitIndex: 0, noteIndex: null, voiceId: id }
            : { kind: 'rhythm', cursorUnit: 0, voiceId: id });
        }}
        onRemove={() => {
          updateFields(notationMode === 'jianpu'
            ? { riffVoices: sourceBar?.riffVoices?.filter(voice => voice.id !== selectedVoice?.id) }
            : { rhythmVoices: sourceBar?.rhythmVoices?.filter(voice => voice.id !== selectedVoice?.id) });
          onNotationCursorChange(notationMode === 'jianpu'
            ? { ...jianpuCursor, noteIndex: null, voiceId: undefined }
            : { ...rhythmCursor, voiceId: undefined });
        }}
      />;
  const rhythmAdvancedKeys = <div className="space-y-2.5">
    <div data-key-surface="character" className="grid grid-cols-3 gap-2 [&>button]:!min-h-11">
      <button type="button" className={`${utilityKeyClass} min-h-0 px-0 ${selectedRhythmEvent?.base === 'q' && selectedRhythmEvent.triplet && !selectedRhythmEvent.isRest ? activeButtonClass : ''}`} onClick={() => applyRhythmAction({ type: 'insert', token: 'q3' })} aria-label={language === 'zh' ? '四分三連音' : 'Quarter-note triplet'}><RhythmStaffKeyGlyph base="q" triplet className="!h-full !min-w-0 [&_[data-rhythm-symbol]]:!text-[26px]" /></button>
      <button type="button" className={`${utilityKeyClass} min-h-0 px-0 ${selectedRhythmEvent?.base === 'e' && selectedRhythmEvent.triplet && !selectedRhythmEvent.isRest ? activeButtonClass : ''}`} onClick={() => applyRhythmAction({ type: 'insert', token: 'e3' })} aria-label={language === 'zh' ? '八分三連音' : 'Eighth-note triplet'}><RhythmStaffKeyGlyph base="e" triplet className="!h-full !min-w-0 [&_[data-rhythm-symbol]]:!text-[26px]" /></button>
      <button type="button" className={`${utilityKeyClass} min-h-0 px-0 ${selectedRhythmEvent?.base === 's' && selectedRhythmEvent.triplet && !selectedRhythmEvent.isRest ? activeButtonClass : ''}`} onClick={() => applyRhythmAction({ type: 'insert', token: 's3' })} aria-label={language === 'zh' ? '十六分三連音' : 'Sixteenth-note triplet'}><RhythmStaffKeyGlyph base="s" triplet className="!h-full !min-w-0 [&_[data-rhythm-symbol]]:!text-[26px]" /></button>
      <button type="button" className={`${utilityKeyClass} min-h-0 px-0 ${selectedRhythmEvent?.base === 'q' && selectedRhythmEvent.triplet && selectedRhythmEvent.isRest ? activeButtonClass : ''}`} aria-pressed={selectedRhythmEvent?.base === 'q' && Boolean(selectedRhythmEvent.triplet && selectedRhythmEvent.isRest)} onClick={() => applyRhythmAction({ type: 'insert', token: 'q3r' })} aria-label={language === 'zh' ? '四分三連休止' : 'Quarter-triplet rest'}><RhythmStaffKeyGlyph base="q" isRest triplet className="!h-full !min-w-0 [&_[data-rhythm-symbol]]:!text-[26px]" /></button>
      <button type="button" className={`${utilityKeyClass} min-h-0 px-0 ${selectedRhythmEvent?.base === 'e' && selectedRhythmEvent.triplet && selectedRhythmEvent.isRest ? activeButtonClass : ''}`} aria-pressed={selectedRhythmEvent?.base === 'e' && Boolean(selectedRhythmEvent.triplet && selectedRhythmEvent.isRest)} onClick={() => applyRhythmAction({ type: 'insert', token: 'e3r' })} aria-label={language === 'zh' ? '八分三連休止' : 'Eighth-triplet rest'}><RhythmStaffKeyGlyph base="e" isRest triplet className="!h-full !min-w-0 [&_[data-rhythm-symbol]]:!text-[26px]" /></button>
      <button type="button" className={`${utilityKeyClass} min-h-0 px-0 ${selectedRhythmEvent?.base === 's' && selectedRhythmEvent.triplet && selectedRhythmEvent.isRest ? activeButtonClass : ''}`} aria-pressed={selectedRhythmEvent?.base === 's' && Boolean(selectedRhythmEvent.triplet && selectedRhythmEvent.isRest)} onClick={() => applyRhythmAction({ type: 'insert', token: 's3r' })} aria-label={language === 'zh' ? '十六分三連休止' : 'Sixteenth-triplet rest'}><RhythmStaffKeyGlyph base="s" isRest triplet className="!h-full !min-w-0 [&_[data-rhythm-symbol]]:!text-[26px]" /></button>
    </div>
    <div className="space-y-1 border-t border-[var(--keyboard-border)] pt-2">
      <div className="text-[11px] font-semibold text-[var(--keyboard-muted)]">{language === 'zh' ? '常用切分節奏' : 'Common rhythm patterns'}</div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={language === 'zh' ? '常用切分節奏' : 'Common rhythm patterns'}>
        {RHYTHM_PATTERNS.map((pattern) => (
          <button
            key={pattern.zh}
            type="button"
            className="min-h-9 rounded-lg border px-2.5 text-xs font-semibold"
            onClick={() => applyRhythmAction({ type: 'insert-sequence', tokens: pattern.tokens })}
            aria-label={language === 'zh' ? `插入${pattern.zh}` : `Insert ${pattern.en}`}
            title={language === 'zh' ? pattern.zh : pattern.en}
          >
            {pattern.label}
          </button>
        ))}
      </div>
    </div>
  </div>;
  const parsedBarRhythm = notationMode === 'rhythm' && bar ? parseRhythmNotation(bar.rhythm ?? '', effectiveBarTimeSignature) : null;
  const rhythmBarUnits = parsedBarRhythm?.barUnits ?? parseTimeSignature(effectiveBarTimeSignature).barUnits;
  const rhythmFilledUnits = Math.min(rhythmBarUnits, parsedBarRhythm?.totalUnits ?? 0);
  const rhythmFillPercent = rhythmBarUnits > 0 ? Math.min(100, Math.round((rhythmFilledUnits / rhythmBarUnits) * 100)) : 0;
  const rhythmBeatDivisor = parseTimeSignature(effectiveBarTimeSignature).beatUnits || 4;
  const rhythmFilledBeatsText = Number((rhythmFilledUnits / rhythmBeatDivisor).toFixed(2));
  const rhythmTotalBeatsText = Number((rhythmBarUnits / rhythmBeatDivisor).toFixed(2));
  const rhythmQuickControls = <div className="rhythm-quick-bar" data-rhythm-meter-bar>
              <div className="rhythm-fill-meter" role="progressbar" aria-valuemin={0} aria-valuemax={rhythmTotalBeatsText} aria-valuenow={rhythmFilledBeatsText} aria-label={language === 'zh' ? `小節節奏進度 ${rhythmFilledBeatsText} / ${rhythmTotalBeatsText} 拍` : `Bar rhythm fill ${rhythmFilledBeatsText} / ${rhythmTotalBeatsText} beats`}>
                <div className="rhythm-fill-track"><span className="rhythm-fill-value" data-full={rhythmFillPercent >= 100 || undefined} style={{ transform: `scaleX(${rhythmFillPercent / 100})` }} /></div>
                <span className="rhythm-fill-label">{rhythmFillPercent >= 100 ? (language === 'zh' ? '已滿' : 'Full') : `${rhythmFilledBeatsText}/${rhythmTotalBeatsText}`}</span>
              </div>
              <div className="rhythm-quick-actions" role="group" aria-label={language === 'zh' ? '節奏快速調整' : 'Quick rhythm adjustments'}>
                <button type="button" disabled={!selectedRhythmEvent || selectedRhythmEvent.isSlash || selectedRhythmEvent.base === 's'} onClick={() => applyRhythmAction({ type: 'step-duration', direction: -1 })} aria-label={language === 'zh' ? '縮短節奏時值' : 'Shorten rhythm duration'} aria-keyshortcuts="ArrowDown -"><span data-rhythm-quick-symbol aria-hidden="true">−</span><span data-rhythm-quick-label>{language === 'zh' ? '縮短' : 'Shorten'}</span></button>
                <button type="button" disabled={!selectedRhythmEvent || selectedRhythmEvent.isSlash || selectedRhythmEvent.base === 'w'} onClick={() => applyRhythmAction({ type: 'step-duration', direction: 1 })} aria-label={language === 'zh' ? '拉長節奏時值' : 'Lengthen rhythm duration'} aria-keyshortcuts="ArrowUp ="><span data-rhythm-quick-symbol aria-hidden="true">+</span><span data-rhythm-quick-label>{language === 'zh' ? '拉長' : 'Lengthen'}</span></button>
                <button type="button" onClick={() => applyRhythmAction({ type: 'toggle-rest' })} aria-pressed={Boolean(selectedRhythmEvent?.isRest)} aria-label={language === 'zh' ? '切換目前節奏為休止符' : 'Toggle current rhythm rest'} aria-keyshortcuts="0 Shift+R"><span data-rhythm-quick-symbol aria-hidden="true">0</span><span data-rhythm-quick-label>{language === 'zh' ? '休止' : 'Rest'}</span></button>
                {!isPickup && <button type="button" onClick={() => applyRhythmAction({ type: 'copy-previous' })} aria-label={language === 'zh' ? '沿用前一小節節奏' : 'Repeat previous bar rhythm'} aria-keyshortcuts="%"><span data-rhythm-quick-symbol aria-hidden="true">%</span><span data-rhythm-quick-label>{language === 'zh' ? '前小節' : 'Prev bar'}</span></button>}
              </div>
            </div>;
  const numberModeKey = bar.chordKeyUnspecified || chordInputMode === 'letters';
  const inputModeLabel = language === 'zh'
    ? (numberModeKey ? '數字和弦' : '字母和弦')
    : (numberModeKey ? '1–7 roots' : 'A–G roots');
  const inputModeHint = bar.chordKeyUnspecified
    ? (language === 'zh' ? '這個小節未指定調性，使用數字和弦。' : 'This bar uses numbered chords until its key is set.')
    : numberModeKey
      ? (language === 'zh' ? '改用 1–7 級數輸入和弦根音' : 'Use Nashville numbers (1–7) for chord roots')
      : (language === 'zh' ? '改用 A–G 字母輸入和弦根音' : 'Use letters (A–G) for chord roots');
  const subdivisionLabel = language === 'zh' ? '拍內和弦與休止' : 'Chords and rests within beats';
  const subdivisionToggle = (
    <button type="button" className={toolbarButtonClass} data-chord-function="subdivisions"
      aria-label={subdivisionLabel} aria-keyshortcuts={CHORD_FUNCTION_SHORTCUTS.subdivisions} aria-pressed={subdivisionsExpanded}
      aria-controls={subdivisionsExpanded ? subdivisionPanelId : undefined} onClick={toggleSubdivisions}>
      <span className="chord-function-label"><span>{language === 'zh' ? '拍內' : 'Split'}</span>{language === 'en' && ' '}<span>{language === 'zh' ? '和弦' : 'beat'}</span></span>
    </button>
  );
  const qualityPickerKey = (quality: string, sizeClass: string) => <button key={quality} type="button" data-key-preview data-shortcut-input={chordWithQuality(quality)} aria-pressed={chordParts.quality === quality}
    className={`${buttonClass} ${sizeClass} min-h-0 px-0.5 ${chordParts.quality === quality ? activeButtonClass : ''}`} onClick={() => {
      if (!applyChordKey(chordWithQuality(quality))) return;
      setActivePicker(null);
      (chordCaptureRef.current ?? panelRef.current?.querySelector<HTMLButtonElement>('[data-picker-trigger="quality"]'))?.focus({ preventScroll: true });
    }}>{quality}</button>;
  const slashBassKey = <button type="button" data-key-preview data-shortcut-input={chordParts.root ? `${withoutModifiers(displayedChord).split('/')[0]}/` : '/'} className={`${utilityKeyClass} min-h-0 px-0 ${bassMode ? activeButtonClass : ''}`} onClick={() => {
              if (bassMode) setBassMode(false);
              else if (chordParts.root) setBassMode(true);
              else applyDisplayedChord('/');
            }} aria-pressed={bassMode} data-chord-symbol="operator" aria-label={language === 'zh' ? '延長拍或 Slash Bass' : 'Beat slash or slash bass'}>/</button>;
  const suggestionKeys = quickChordSuggestions.length > 0 && <div className="keyboard-quick-chips" data-chord-suggestions role="group" aria-label={language === 'zh' ? '建議和弦' : 'Suggested chords'}>
            {quickChordSuggestions.map((chord) => (
              <button key={chord} type="button" onClick={() => applyChordKey(chord)}
                data-shortcut-input={chord}
                aria-label={`${language === 'zh' ? '建議' : 'Suggested'} ${chord}`}
                className={displayedChord === chord ? 'keyboard-key-active' : undefined}>
                {chord}
              </button>
            ))}
          </div>;
  const keyboardContent = notationMode === 'chords' && subdivisionsExpanded ? (
    <div id={subdivisionPanelId} className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2">
      {phone && <button type="button" data-subdivision-return className={toolbarButtonClass} onClick={toggleSubdivisions}
        aria-keyshortcuts={CHORD_FUNCTION_SHORTCUTS.subdivisions}>
        <ChevronLeft size={16} aria-hidden="true" />{language === 'zh' ? '返回和弦鍵盤' : 'Back to chord keyboard'}
      </button>}
      <ChordSubdivisionsEditor selectedBeat={session.target.slotIndex} onSelectChord={entry => setAuditionSelection({ anchorKey: sourceSession.target.anchorKey, cursor: chordCursor, beat: entry.beat, offset: entry.offset })} bar={bar} beats={beatCount} language={language} onChange={chordSubdivisions => updateFields({chordSubdivisions})} onMoveToDownbeat={(entry, targetBeat) => {
      const next = moveChordToBeat(bar, beatCount, entry, targetBeat, { targetOffset: 0 });
      if (next === bar) return;
      onApplyDraft(updateBarById(session.draftSong, session.target, () => next));
      const rawChordIndex = getChordBeatSlots(next, beatCount)[targetBeat]?.rawChordIndex ?? null;
      setAuditionSelection(null);
      onNotationCursorChange({ kind: 'chord', slotIndex: targetBeat, rawChordIndex, editOffset: 0, auditionOffset: 0 });
    }}/>{tempoControls}</div>
  ) : (
    <div data-keyboard-mode={keyboardSurfaceMode} data-notation-mode={notationMode} data-keyboard-surface="system" className={`relative flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-hidden bg-[linear-gradient(180deg,rgba(241,245,249,0.92)_0%,rgba(203,213,225,0.82)_100%)] ${mode === 'symbols' ? 'gap-1.5 p-2' : 'gap-2 p-2.5'}`}>
      {!isPickup && sourceBar?.unisonMark?.enabled && <button
        type="button"
        className={`${utilityKeyClass} min-h-11 shrink-0 justify-between px-3 text-xs`}
        onClick={() => updateFields({ unisonMark: undefined }, `unison-mark:${sourceBar.id ?? session.target.barId}`)}
        aria-label={language === 'zh' ? '移除齊奏標記' : 'Remove unison mark'}
      ><span>{language === 'zh' ? '移除齊奏標記' : 'Remove unison mark'}</span><Trash2 size={15} aria-hidden="true" /></button>}
      {!compactLandscapeKeyboard && !textTyping && voiceControls}

      {notationMode === 'chords' && mode === 'common' && (
        <>
        {!compactHardwareMode && !compactLandscapeKeyboard && suggestionKeys}
        <div className={`grid flex-1 ${deviceLayout === 'phone' ? 'min-h-[192px] grid-rows-[repeat(4,minmax(32px,1fr))] [&>div]:gap-1' : compactHardwareMode ? 'min-h-[96px] grid-rows-[repeat(2,minmax(44px,1fr))]' : 'min-h-[212px] grid-rows-[repeat(4,minmax(36px,1fr))]'} gap-2`} style={wideKeyGrid ? { gridTemplateRows: "44px 44px", minHeight: 92 } : undefined} data-keyboard-view="main" data-desktop-compact={compactHardwareMode ? 'true' : undefined}>
          {!compactHardwareMode && (!wideKeyGrid || chordKeyPage === 'input') && (
            <>
              <div className="grid min-h-0 grid-cols-10 gap-1.5" data-chord-key-row="roots" data-key-surface="character">
                {rootChoices.map(root => <button key={root} type="button"
                  className={`${characterKeyClass} min-h-0 px-0 text-[15px] ${chordParts.root === root && !bassMode ? activeButtonClass : ''}`}
                  onClick={() => applyRoot(root)}>{root}</button>)}
                <button type="button" className={`${characterKeyClass} min-h-0 px-0 text-lg ${chordParts.accidental === 'b' && !chordParts.quality ? activeButtonClass : ''}`} onClick={() => applyChordKey(chordWithAccidental('b'))} data-shortcut-input={chordWithAccidental('b')} data-chord-symbol="accidental" aria-label={language === 'zh' ? '降記號' : 'Flat'}>♭</button>
                <button type="button" className={`${characterKeyClass} min-h-0 px-0 text-lg ${chordParts.accidental === '#' && !chordParts.quality ? activeButtonClass : ''}`} onClick={() => applyChordKey(chordWithAccidental('#'))} data-shortcut-input={chordWithAccidental('#')} data-chord-symbol="accidental" aria-label={language === 'zh' ? '升記號' : 'Sharp'}>♯</button>
                <button type="button" className={`${characterKeyClass} min-h-0 px-0 text-base ${/^m(?!aj)/.test(chordParts.quality) ? activeButtonClass : ''}`} onClick={() => appendQualityFragment('m')} data-shortcut-input={chordWithFragment('m')} aria-label={language === 'zh' ? '加入小和弦 m' : 'Append minor m'}>m</button>
              </div>

              <div className="grid min-h-0 grid-cols-[repeat(12,minmax(0,1fr))] gap-1.5" data-chord-key-row="suffixes" data-key-surface="character">
                {QUALITY_DIGITS.map((digit) => <button key={digit} type="button" className={`${characterKeyClass} min-h-0 px-0 text-[15px]`} onClick={() => appendQualityFragment(digit)} data-shortcut-input={chordWithFragment(digit)} aria-label={language === 'zh' ? `加入數字 ${digit}` : `Append ${digit}`}>{digit}</button>)}
                <button type="button" className={`${characterKeyClass} min-h-0 px-0 text-lg`} onClick={() => appendQualityFragment('dim')} data-shortcut-input={chordWithFragment('dim')} data-chord-symbol="quality" aria-label={language === 'zh' ? '加入減和弦符號' : 'Append diminished'}>°</button>
                <button type="button" className={`${characterKeyClass} min-h-0 px-0 text-lg`} onClick={() => appendQualityFragment('m7b5')} data-shortcut-input={chordWithFragment('m7b5')} data-chord-symbol="quality" aria-label={language === 'zh' ? '加入半減和弦符號' : 'Append half diminished'}>ø</button>
                <button type="button" className={`${characterKeyClass} min-h-0 px-0 text-lg`} onClick={() => appendQualityFragment('maj')} data-shortcut-input={chordWithFragment('maj')} data-chord-symbol="quality" aria-label={language === 'zh' ? '加入大和弦符號' : 'Append major'}>△</button>
              </div>
            </>
          )}

          {(!wideKeyGrid || chordKeyPage === 'tools') && <>
          <div className={`grid min-h-0 ${phone ? 'grid-cols-5' : 'grid-cols-12'} gap-1.5`} data-chord-key-row="modifiers" data-key-surface="utility">
            <button type="button" data-picker-trigger="time" className={`${utilityKeyClass} min-h-0 px-0 ${bar.timeSignature ? activeButtonClass : ''}`} onClick={(event) => openPicker('time', event.currentTarget)} aria-label={language === 'zh' ? '選擇小節拍號' : 'Choose time signature'} aria-keyshortcuts={CHORD_FUNCTION_SHORTCUTS.time} aria-haspopup="dialog" aria-expanded={activePicker === 'time'}>{effectiveBarTimeSignature}</button>
            {phone ? (
            <button type="button" data-picker-trigger="key" className={`${utilityKeyClass} min-h-0 px-0 text-[11px] font-black ${barTargetKey ? activeButtonClass : ''}`}
              onClick={event => openPicker('key', event.currentTarget)} aria-haspopup="dialog" aria-expanded={activePicker === 'key'} aria-label={pickerTitles.key}
              title={bar.chordKeyUnspecified ? (language === 'zh' ? '轉Key：目的調未標' : 'Key change: destination unspecified') : barTargetKey ? (language === 'zh' ? `轉Key：${barTargetKey}` : `Key change: ${barTargetKey}`) : (language === 'zh' ? `轉Key：沿用 ${barDisplayBaseKey}` : `Key change: inherit ${barDisplayBaseKey}`)}>
              {bar.chordKeyUnspecified ? (language === 'zh' ? '未標' : '?') : barTargetKey ?? (language === 'zh' ? '轉調' : 'Key')}
            </button>
            ) : (
            <KeyPicker
              value={barTargetKey ?? null}
              onChange={applyBarKey}
              label={language === 'zh' ? '轉調' : 'Key'}
              triggerShortcut={CHORD_FUNCTION_SHORTCUTS.key}
              title={bar.chordKeyUnspecified ? (language === 'zh' ? '轉Key：目的調未標' : 'Key change: destination unspecified') : barTargetKey ? (language === 'zh' ? `轉Key：${barTargetKey}` : `Key change: ${barTargetKey}`) : (language === 'zh' ? `轉Key：沿用 ${barDisplayBaseKey}` : `Key change: inherit ${barDisplayBaseKey}`)}
              triggerLabel={bar.chordKeyUnspecified ? (language === 'zh' ? '未標' : '?') : barTargetKey ?? (language === 'zh' ? '轉調' : 'Key')}
              clearLabel={language === 'zh' ? '不轉' : 'Inherit'}
              originalKey={barDisplayBaseKey}
              panelMetaText={bar.chordKeyUnspecified ? (language === 'zh' ? '目的調未標 · 保留原譜級數' : 'Destination unspecified · source degrees') : barTargetKey ? `${barDisplayBaseKey} → ${barDisplayKey}` : barDisplayBaseKey}
              align="center"
              triggerDensity="compact"
              triggerIconSize={10}
              touchOptimized={deviceLayout !== 'desktop'}
              rootClassName={phone ? undefined : 'col-span-2'}
              buttonStyle={{ height: '100%', minWidth: 0, padding: 0, width: '100%' }}
              buttonClassName={`!h-full !min-h-0 !w-full !min-w-0 !rounded-[11px] !px-0 [&>svg]:!text-inherit !shadow-[0_1px_0_rgba(15,23,42,0.18),0_2px_5px_rgba(15,23,42,0.10)] ${barTargetKey ? activeButtonClass : '!border-white/40 !bg-slate-300/75 !text-slate-700 hover:!bg-white dark:!bg-[var(--color-surface-raised)] dark:!text-[var(--color-text)] dark:!border-[var(--color-border)] dark:hover:!bg-[var(--color-surface-muted)]'}`}
              valueTextClassName="!text-[11px] !font-black !text-inherit"
              metaTextClassName="hidden"
              hideTriggerIcon={false}
              panelZIndex={5300}
            />
            )}
            {!phone && <>
            <button type="button" data-keyboard-repeat-key disabled={Boolean(offbeatSymbolError)} {...chordSymbolTooltip('repeat', offbeatSymbolError)}
              className={`${utilityKeyClass} min-h-0 px-0`} onClick={() => applyChordSymbol('repeat')}
              aria-label={CHORD_SYMBOL_OPTIONS.repeat.label[language]}><BarRepeatGlyph className="h-7 w-7 shrink-0" /></button>
            <button type="button" data-key-preview data-shortcut-input="N.C." className={`${utilityKeyClass} min-h-0 px-0`} onClick={() => applyChordKey('N.C.')} aria-label="N.C.">N.C.</button>
            <button type="button" data-key-preview data-shortcut-input={chordWithFragment('sus')} className={`${utilityKeyClass} min-h-0 px-0`} onClick={() => appendQualityFragment('sus')}>sus</button>
            <button type="button" data-key-preview data-shortcut-input={chordWithFragment('add')} className={`${utilityKeyClass} min-h-0 px-0`} onClick={() => appendQualityFragment('add')}>add</button>
            <button type="button" data-key-preview data-shortcut-input={chordWithFragment('alt')} className={`${utilityKeyClass} min-h-0 px-0`} onClick={() => appendQualityFragment('alt')}>alt</button>
            <button type="button" data-key-preview data-shortcut-input={chordWithFragment('aug')} className={`${utilityKeyClass} min-h-0 px-0 text-lg`} onClick={() => appendQualityFragment('aug')} data-chord-symbol="operator" aria-label={language === 'zh' ? '加入增和弦' : 'Append augmented'}>+</button>
            </>}
            {slashBassKey}
            {phone && <>
            <button type="button" data-key-preview data-shortcut-input={chordWithFragment('sus')} className={`${utilityKeyClass} min-h-0 px-0`} onClick={() => appendQualityFragment('sus')}>sus</button>
            <button type="button" data-key-preview data-shortcut-input={chordWithFragment('add')} className={`${utilityKeyClass} min-h-0 px-0`} onClick={() => appendQualityFragment('add')}>add</button>
            </>}
            <button type="button" data-picker-trigger="quality" className={`${utilityKeyClass} min-h-0 px-0 text-[10px]`} aria-haspopup="dialog" aria-expanded={activePicker === 'quality'} aria-label={pickerTitles.quality} aria-keyshortcuts={CHORD_FUNCTION_SHORTCUTS.quality} onClick={event => openPicker('quality', event.currentTarget)}>{language === 'zh' ? '種類' : 'Types'}</button>
            <button
              type="button"
              data-chord-function="input-mode"
              className={`${utilityKeyClass} min-h-0 px-0`}
              disabled={bar.chordKeyUnspecified}
              onClick={() => onInputModeChange(numberModeKey ? 'nashville' : 'letters')}
              aria-label={bar.chordKeyUnspecified
                ? (language === 'zh' ? '切換和弦輸入模式' : 'Switch chord input mode')
                : (language === 'zh' ? `切換為${inputModeLabel}` : `Switch to ${inputModeLabel}`)}
              aria-description={inputModeHint}
              aria-keyshortcuts={bar.chordKeyUnspecified ? undefined : CHORD_FUNCTION_SHORTCUTS.inputMode}
              data-shortcut-hint={bar.chordKeyUnspecified ? CHORD_FUNCTION_SHORTCUTS.inputMode : undefined}
              data-shortcut-details={bar.chordKeyUnspecified ? '' : undefined}
            >
              <span className="chord-function-label">
                {language === 'zh'
                  ? <><span>{numberModeKey ? '數字' : '字母'}</span><span>和弦</span></>
                  : <><span>{numberModeKey ? '1–7' : 'A–G'}</span>{' '}<span>roots</span></>}
              </span>
            </button>

          </div>

          <div className={`grid min-h-0 ${phone ? 'grid-cols-7' : 'grid-cols-8'} gap-1.5`} data-chord-function-row data-key-surface="utility">
            {phone && subdivisionToggle}
            <button type="button" data-picker-trigger="special" data-key-hint={language === 'zh' ? '休止' : 'Rest'} className={`${utilityKeyClass} min-h-0 px-0`} onClick={(event) => openPicker('special', event.currentTarget)}
              aria-label={language === 'zh' ? '休止符與整小節符號' : 'Rests and whole-bar symbols'}
              aria-description={language === 'zh' ? 'R 輸入四分休止。開啟選單後按 G、H、J 輸入休止，選在 & 時可按 K 輸入八分休止。' : 'R enters a quarter rest. Open the picker to use G, H or J, or press K at an & position for an eighth rest.'}
              data-shortcut-details aria-keyshortcuts={CHORD_FUNCTION_SHORTCUTS.special} aria-haspopup="dialog" aria-expanded={activePicker === 'special'}>
              <span className="font-rhythm text-[22px] leading-none" aria-hidden="true">{getRestGlyph('q')}</span>
            </button>
            <button type="button" data-picker-trigger="articulation" data-key-hint={language === 'zh' ? '演奏' : 'Artic.'} className={`${utilityKeyClass} min-h-0 px-0 ${trailingModifiers(displayedChord) ? activeButtonClass : ''}`} onClick={(event) => openPicker('articulation', event.currentTarget)} aria-label={language === 'zh' ? '選擇演奏記號' : 'Choose articulation'} aria-keyshortcuts={CHORD_FUNCTION_SHORTCUTS.articulation} aria-haspopup="dialog" aria-expanded={activePicker === 'articulation'}><ChordTimingArrow marker="<" className="h-6 w-8" strokeWidth={1.8} /></button>
            {!phone && <>
            <button type="button" data-picker-trigger="ending" data-key-hint={language === 'zh' ? '房子' : 'Ending'} className={`${utilityKeyClass} min-h-0 overflow-hidden px-1 ${bar.ending ? activeButtonClass : ''}`} onClick={(event) => openPicker('ending', event.currentTarget)} aria-label={language === 'zh' ? '選擇房子記號' : 'Choose ending'} aria-description={language === 'zh' ? '可用 Alt 加 1 到 9 切換目前小節的房子數字' : 'Use Alt with 1 through 9 to toggle ending numbers for this bar'} aria-keyshortcuts={CHORD_FUNCTION_SHORTCUTS.ending} aria-haspopup="dialog" aria-expanded={activePicker === 'ending'}><EndingGlyph value={bar.ending || '1'}  /></button>
            <button type="button" data-picker-trigger="navigation" data-key-hint={language === 'zh' ? '跳記號' : 'Jump'} className={`${utilityKeyClass} min-h-0 px-0 ${bar.leftMarker || bar.rightMarker ? activeButtonClass : ''}`} onClick={(event) => openPicker('navigation', event.currentTarget)} aria-label={language === 'zh' ? '選擇導引記號' : 'Choose navigation marker'} aria-keyshortcuts={CHORD_FUNCTION_SHORTCUTS.navigation} aria-haspopup="dialog" aria-expanded={activePicker === 'navigation'}><span className="flex min-w-0 w-full items-center justify-center gap-0.5"><SegnoGlyph className="h-4 w-4" /><CodaGlyph className="h-4 w-4" /></span></button>
            </>}
            {phone && <button type="button" data-picker-trigger="marks" data-key-hint={language === 'zh' ? '記號' : 'Marks'} className={`${utilityKeyClass} min-h-0 px-0 text-base ${bar.ending || bar.leftMarker || bar.rightMarker || bar.repeatStart || bar.repeatEnd ? activeButtonClass : ''}`} onClick={(event) => openPicker('marks', event.currentTarget)} aria-label={pickerTitles.marks} aria-haspopup="dialog" aria-expanded={activePicker === 'marks'}><span className="flex items-center gap-0.5" aria-hidden="true">{repeatGlyph}<SegnoGlyph className="h-4 w-4" /></span></button>}
            <button type="button" data-barline-cycle={barlineState} className={`${utilityKeyClass} min-h-0 px-0 text-base ${barlineState !== 'off' ? activeButtonClass : ''}`} onClick={cycleBarline} aria-label={language === 'zh' ? `切換小節線（目前：${barlineStateLabel}）` : `Cycle barline (current: ${barlineStateLabel})`} aria-pressed={barlineState !== 'off'} aria-keyshortcuts={'\\ |'} aria-description={language === 'zh' ? '後雙小節線 → 前雙小節線 → 終止小節線 → 正常小節線' : 'Double after → double before → final → normal'}><span className="flex flex-col items-center justify-center leading-none" data-barline-indicator={barlineState}>{barlineState === 'off' ? <svg viewBox="0 0 18 22" width="18" height="22" aria-hidden="true"><path d="M9 3V19" stroke="currentColor" strokeWidth="1.5" /></svg> : <BarlineGlyph final={barlineState === 'final'} />}<span data-key-caption className="text-[9px]">{language === 'zh' ? { off: '一般', double: '後雙', 'double-start': '前雙', final: '終止' }[barlineState] : { off: 'Single', double: 'After', 'double-start': 'Before', final: 'Final' }[barlineState]}</span></span></button>
            {!phone && <button type="button" data-picker-trigger="barline" data-key-hint={language === 'zh' ? '反覆' : 'Repeat'} className={`${utilityKeyClass} min-h-0 px-0 text-base ${bar.repeatStart || bar.repeatEnd ? activeButtonClass : ''}`} onClick={(event) => openPicker('barline', event.currentTarget)} aria-label={language === 'zh' ? '選擇小節線與反覆' : 'Choose barline and repeat'} aria-keyshortcuts={CHORD_FUNCTION_SHORTCUTS.barline} aria-haspopup="dialog" aria-expanded={activePicker === 'barline'}>{repeatGlyph}</button>}


            <button type="button" data-picker-trigger="structure" data-key-hint={language === 'zh' ? '小節' : 'Bar'} className={`${utilityKeyClass} min-h-0 px-0 text-base`} onClick={(event) => openPicker('structure', event.currentTarget)} aria-label={language === 'zh' ? '小節操作' : 'Bar actions'} aria-keyshortcuts={CHORD_FUNCTION_SHORTCUTS.structure} aria-haspopup="dialog" aria-expanded={activePicker === 'structure'}><MoreHorizontal size={20} aria-hidden="true"/></button>
            <button
              type="button"
              data-picker-trigger="bar"
              className={`${utilityKeyClass} min-h-0 px-0`}
              onClick={event => openPicker('bar', event.currentTarget)}
              aria-haspopup="dialog"
              aria-expanded={activePicker === 'bar'}
              aria-label={pickerTitles.bar}
              aria-keyshortcuts={CHORD_FUNCTION_SHORTCUTS.bar}
            >
              <span data-key-caption className="whitespace-nowrap font-medium">{language === 'zh' ? '整小節' : 'Bar input'}</span>
            </button>
          </div>

          </>}

          {typeof document !== 'undefined' && createPortal(
            <AnimatedPopover open={Boolean(activePicker && pickerAnchor && pickerSize && present)} instantExit={!present}
              panelRef={chordPickerRef} tabIndex={-1}
              origin={`${pickerArrowLeft}px 100%`} className="relative h-full"
              data-preview-picker-popover
              data-keyboard-picker={activePicker} data-keyboard-refined
              data-picker-placement={dockPicker ? "dock" : "anchored"}
              data-picker-gesture={pickerByGesture || undefined}
              role="dialog"
              aria-label={activePicker ? pickerTitles[activePicker] : undefined}
              shellClassName={dockPicker ? "phone-dock-picker" : "fixed z-[5100]"}
              style={dockPicker ? undefined : { left: pickerLeft, top: pickerTop, width: pickerWidth, height: pickerHeight }}
            >
              {dockPicker && activePicker && <header className="phone-dock-picker-heading">
                <span>{pickerTitles[activePicker]}</span>
                <button type="button" aria-label={language === 'zh' ? '關閉工具' : 'Close tools'} aria-keyshortcuts="Escape" onClick={() => {
                  panelRef.current?.querySelector<HTMLElement>(`[data-picker-trigger="${activePicker}"]`)?.focus({ preventScroll: true });
                  setActivePicker(null);
                }}><X size={18} aria-hidden="true" /></button>
              </header>}
              <div style={dockPicker ? { minHeight: pickerSize?.height } : undefined} className={`flex h-full min-h-0 flex-col ${activePicker === 'marks' ? 'gap-1 overflow-y-auto' : 'overflow-hidden'} rounded-xl border border-slate-200 bg-slate-50 p-2.5 shadow-[0_8px_28px_rgba(15,23,42,0.16)]`}>

              {activePicker === 'quality' && phone && (
                <div data-quality-fragments className="mb-1.5 grid shrink-0 grid-cols-2 gap-1">
                  {([['alt', 'alt'], ['aug', '+']] as const).map(([fragment, text]) => <button key={fragment} type="button"
                    className={`${buttonClass} h-10 min-h-0 px-0.5`} aria-label={language === 'zh' ? `接上 ${text}` : `Append ${text}`}
                    onClick={() => { appendQualityFragment(fragment); setActivePicker(null); }}>{text}</button>)}
                </div>
              )}
              {activePicker === 'quality' && phone && (
                <div data-quality-groups className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
                  <div data-quality-group="common" className="grid shrink-0 grid-cols-4 gap-1">
                    {PHONE_COMMON_QUALITIES.map(quality => qualityPickerKey(quality, 'h-10'))}
                  </div>
                  <button type="button" className={`${buttonClass} h-8 min-h-0 shrink-0 text-xs`} aria-expanded={showMoreQualities}
                    onClick={() => setShowMoreQualities(open => !open)}>
                    {showMoreQualities ? (language === 'zh' ? '收起' : 'Less') : (language === 'zh' ? `更多（${PHONE_MORE_QUALITIES.length}）` : `More (${PHONE_MORE_QUALITIES.length})`)}
                  </button>
                  {showMoreQualities && <div data-quality-group="more" className="grid shrink-0 grid-cols-5 gap-1">
                    {PHONE_MORE_QUALITIES.map(quality => qualityPickerKey(quality, 'h-9'))}
                  </div>}
                </div>
              )}
              {activePicker === 'quality' && !phone && (
                <div className="grid min-h-0 flex-1 grid-cols-6 gap-1">
                  {PICKER_QUALITIES.map((quality) => <button key={quality} type="button" data-key-preview data-shortcut-input={chordWithQuality(quality)} aria-pressed={chordParts.quality === quality} className={`${buttonClass} min-h-0 px-0.5 ${chordParts.quality === quality ? activeButtonClass : ''}`} onClick={() => {
                    if (!applyChordKey(chordWithQuality(quality))) return;
                    setActivePicker(null);
                    (chordCaptureRef.current ?? panelRef.current?.querySelector<HTMLButtonElement>('[data-picker-trigger="quality"]'))?.focus({ preventScroll: true });
                  }}>{quality}</button>)}
                </div>
              )}

              {activePicker === 'key' && (
                <div data-picker-layout="key-grid" className="flex min-h-0 flex-1 flex-col gap-1.5">
                  <div className="flex h-9 shrink-0 items-center gap-1.5">
                    <button type="button" className={`${buttonClass} h-9 min-h-0 flex-1 ${!barTargetKey ? activeButtonClass : ''}`} aria-pressed={!barTargetKey}
                      onClick={() => { applyBarKey(null); setActivePicker(null); }}>{language === 'zh' ? `不轉（${barDisplayBaseKey}）` : `Inherit (${barDisplayBaseKey})`}</button>
                  </div>
                  <div className="grid min-h-0 flex-1 grid-cols-5 gap-1">
                    {PHONE_KEY_CHOICES.map(key => <button key={key} type="button" aria-pressed={barTargetKey === key}
                      className={`${buttonClass} min-h-0 px-0 text-base font-bold ${barTargetKey === key ? activeButtonClass : ''}`}
                      onClick={() => { applyBarKey(key); setActivePicker(null); }}>{key}</button>)}
                  </div>
                </div>
              )}
              {activePicker === 'time' && (
                <div data-picker-layout="time-grid" className="flex min-h-0 flex-1 flex-col gap-1.5">
                  <div className="grid min-h-0 flex-1 grid-cols-7 gap-1">
                    {TIME_SIGNATURES.map((value) => <button key={value} type="button" className={`${buttonClass} min-h-0 px-0 ${bar.timeSignature === value ? activeButtonClass : ''}`} onClick={() => { updateFields({ timeSignature: bar.timeSignature === value ? undefined : value }); setActivePicker(null); }} aria-label={value}><TimeSignatureGlyph value={value} /></button>)}
                  </div>
                  <div className="flex h-8 shrink-0 gap-1">
                    <button type="button" className={`${buttonClass} min-h-0 shrink-0 px-2`} onClick={() => { updateFields({ timeSignature: undefined }); setActivePicker(null); }}>{language === 'zh' ? '繼承' : 'Inherit'}</button>
                    <input className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-center text-base font-bold outline-none focus:border-indigo-400 sm:text-xs" inputMode="numeric" value={TIME_SIGNATURES.includes(bar.timeSignature || '') ? '' : bar.timeSignature || ''} onChange={(event) => updateFields({ timeSignature: event.target.value || undefined }, `time:${bar.id}`)} placeholder={language === 'zh' ? '自訂拍號' : 'Custom signature'} aria-label={language === 'zh' ? '自訂拍號' : 'Custom time signature'} />
                  </div>
                </div>
              )}

              {(activePicker === 'barline' || activePicker === 'marks') && (
                <div data-marks-group={activePicker === 'marks' ? (language === 'zh' ? '反覆與小節線' : 'Repeats & barlines') : undefined} className={activePicker === 'marks' ? 'grid shrink-0 grid-cols-5 gap-1.5 [&>button]:h-11' : 'grid min-h-0 flex-1 grid-cols-5 gap-1.5'}>
                  <button type="button" className={`${buttonClass} min-h-0 text-xl ${bar.repeatStart ? activeButtonClass : ''}`} onClick={() => { updateFields({ repeatStart: !bar.repeatStart }); setActivePicker(null); }} aria-label="|: Repeat Start" aria-keyshortcuts="[" data-shortcut-label={language === 'zh' ? '反覆開始' : 'Repeat start'}>|:</button>
                  <button type="button" className={`${buttonClass} min-h-0 text-xl ${bar.repeatEnd ? activeButtonClass : ''}`} onClick={() => { updateFields({ repeatEnd: !bar.repeatEnd }); setActivePicker(null); }} aria-label=":| Repeat End" aria-keyshortcuts={!bar.finalBar || bar.repeatEnd ? ']' : undefined} data-shortcut-label={language === 'zh' ? '反覆結束' : 'Repeat end'}>:|</button>
                  <button type="button" className={`${buttonClass} min-h-0 text-xl ${bar.doubleBarStart ? activeButtonClass : ''}`} onClick={() => { updateFields({ doubleBarStart: !bar.doubleBarStart }); setActivePicker(null); }} aria-label={language === 'zh' ? '前雙小節線 ||' : 'Double barline before ||'} aria-pressed={Boolean(bar.doubleBarStart)}><BarlineGlyph /><span className="text-[10px]">{language === 'zh' ? '前' : 'L'}</span></button>
                  <button type="button" className={`${buttonClass} min-h-0 text-xl ${showsDoubleBar ? activeButtonClass : ''}`} onClick={() => { updateFields({ doubleBar: !showsDoubleBar }); setActivePicker(null); }} aria-label={language === 'zh' ? '雙小節線 ||' : 'Double barline ||'} aria-pressed={showsDoubleBar}><BarlineGlyph /></button>
                  <button type="button" className={`${buttonClass} min-h-0 text-xl ${bar.finalBar ? activeButtonClass : ''}`} onClick={() => { updateFields({ finalBar: !bar.finalBar }); setActivePicker(null); }} aria-label="|| Final"><BarlineGlyph final /></button>
                </div>
              )}

              {(activePicker === 'ending' || activePicker === 'marks') && (
                <div data-picker-layout={activePicker === 'marks' ? 'ending-row' : 'ending-list'} data-marks-group={activePicker === 'marks' ? (language === 'zh' ? '房子' : 'Endings') : undefined} className={activePicker === 'marks' ? 'grid shrink-0 grid-cols-6 gap-1 [&>*]:h-11' : 'flex min-h-0 flex-1 flex-col gap-1'}>
                  {ENDINGS.map((ending) => <button key={ending} type="button" className={`${buttonClass} min-h-0 flex-1 overflow-hidden px-2 ${bar.ending === ending ? activeButtonClass : ''}`} onClick={() => { updateFields({ ending: bar.ending === ending ? undefined : ending }); setActivePicker(null); }} aria-label={`Ending ${ending}`} aria-keyshortcuts={ending.length === 1 && (!bar.ending || bar.ending === ending) ? `Alt+${ending}` : undefined} data-shortcut-label={language === 'zh' ? `第 ${ending} 房` : undefined}><EndingGlyph value={ending} /></button>)}
                  <button type="button" className={`${buttonClass} min-h-0 flex-1 overflow-hidden px-2`} onClick={() => { updateFields({ ending: undefined }); setActivePicker(null); }} aria-label={language === 'zh' ? '清除房子記號' : 'Clear ending'}><EndingGlyph value="" /></button>
                  <input className="h-8 shrink-0 rounded-lg border border-slate-200 bg-white px-2 text-center text-base font-bold outline-none focus:border-indigo-400 sm:text-xs" value={ENDINGS.includes(bar.ending || '') ? '' : bar.ending || ''} onChange={(event) => updateFields({ ending: event.target.value || undefined }, `ending:${bar.id}`)} placeholder={language === 'zh' ? '自訂' : 'Custom'} aria-label={language === 'zh' ? '自訂 Ending' : 'Custom ending'} />
                </div>
              )}

              {(activePicker === 'navigation' || activePicker === 'marks') && (
                <div data-marks-group={activePicker === 'marks' ? (language === 'zh' ? '導引記號' : 'Navigation') : undefined} className={activePicker === 'marks' ? 'grid shrink-0 grid-cols-4 gap-1 [&>button]:h-10' : 'grid min-h-0 flex-1 grid-cols-4 gap-1'}>
                  {([['segno', 'Left Segno'], ['coda', 'Left Coda']] as const).map(([value, label]) => <button key={value} type="button" className={`${buttonClass} relative min-h-0 px-0 ${bar.leftMarker === value ? activeButtonClass : ''}`} onClick={() => { updateFields({ leftMarker: (bar.leftMarker === value ? undefined : value) as NavigationMarker | undefined }); setActivePicker(null); }} aria-label={label}><span className="absolute inset-y-1 left-0.5 border-l-2 border-current" aria-hidden="true" />{value === 'segno' ? <SegnoGlyph /> : <CodaGlyph />}</button>)}
                  {([['coda', '', 'Right Coda'], ['ds', 'D.S.', 'D.S.'], ['dc', 'D.C.', 'D.C.'], ['fine', 'Fine', 'Fine'], ['ds-al-coda', 'D.S. al', 'D.S. al Coda'], ['ds-al-fine', 'D.S. al Fine', 'D.S. al Fine'], ['dc-al-fine', 'D.C. al Fine', 'D.C. al Fine']] as const).map(([value, text, label]) => <button key={value} type="button" className={`${buttonClass} relative min-h-0 px-0 text-[9px] ${bar.rightMarker === value ? activeButtonClass : ''}`} onClick={() => { updateFields({ rightMarker: (bar.rightMarker === value ? undefined : value) as NavigationMarker | undefined }); setActivePicker(null); }} aria-label={label}>{value === 'coda' ? <CodaGlyph /> : value === 'ds-al-coda' ? <span className="flex items-center gap-0.5">{text}<CodaGlyph className="h-3.5 w-3.5" /></span> : text}<span className="absolute inset-y-1 right-0.5 border-r-2 border-current" aria-hidden="true" /></button>)}
                  <button type="button" className={`${buttonClass} col-span-4 min-h-0`} onClick={() => { updateFields({ leftMarker: undefined, rightMarker: undefined }); setActivePicker(null); }}>{language === 'zh' ? '清除導引記號' : 'Clear navigation'}</button>
                </div>
              )}

              {activePicker === 'special' && (
                <div className="flex min-h-0 flex-1 flex-col gap-1.5">
                  <div data-special-grid={dockPicker ? 'labeled' : undefined} className={dockPicker ? 'grid shrink-0 grid-cols-4 gap-1.5' : 'grid min-h-0 flex-1 grid-cols-8 gap-1.5'}>
                    <button type="button" className={`${buttonClass} min-h-0 px-0 text-base`} disabled={Boolean(offbeatSymbolError)}
                      {...chordSymbolTooltip('slash', offbeatSymbolError, '/')}
                      onClick={() => applyChordSymbol('slash')} aria-label={language === 'zh' ? '拍點斜線' : 'Beat slash'}><span aria-hidden="true">/</span>{dockSymbolCaption('延長一拍', 'Hold beat', offbeatSymbolError)}</button>
                    <button type="button" className={`${buttonClass} min-h-0 px-0 text-xs`} {...chordSymbolTooltip('fill')}
                      onClick={fillChordSymbolSlashes} aria-label={language === 'zh' ? '補滿延拍斜線' : 'Fill remaining slashes'}><span aria-hidden="true">/…</span>{dockSymbolCaption('補滿延長', 'Fill holds')}</button>
                    <button type="button" data-keyboard-repeat-key disabled={Boolean(offbeatSymbolError)}
                      {...chordSymbolTooltip('repeat', offbeatSymbolError)} className={`${buttonClass} min-h-0 px-0`}
                      onClick={() => applyChordSymbol('repeat')} aria-label={CHORD_SYMBOL_OPTIONS.repeat.label[language]}><BarRepeatGlyph className="h-7 w-7 shrink-0" />{dockSymbolCaption('同上小節', 'Repeat bar', offbeatSymbolError)}</button>
                    <button type="button" data-shortcut-input="N.C." data-shortcut-details className={`${buttonClass} min-h-0 px-0`}
                      onClick={() => { applyChordKey('N.C.'); closeChordSymbolPicker(); }} aria-label="N.C."
                      aria-description={language === 'zh' ? '無和弦。從這一拍起停止演奏和弦，直到下一個和弦。' : 'No chord. Stop playing harmony until the next chord.'}><span aria-hidden="true">N.C.</span>{dockSymbolCaption('無和弦', 'No chord')}</button>
                    {canEnterEighthChordRest
                      ? <button type="button" className={`${buttonClass} col-span-3 min-h-0 px-0 ${storedChord === '0_' ? activeButtonClass : ''}`}
                        onClick={insertEighthChordRest} aria-label={language === 'zh' ? '八分休止' : 'Eighth rest'}
                        aria-keyshortcuts={RHYTHM_ADJACENT_NOTE_KEYS.e.key} aria-pressed={storedChord === '0_'}
                        aria-description={language === 'zh' ? '在這一拍的後半（&）輸入八分休止。' : 'Enter an eighth rest at this & position.'}
                        data-shortcut-input="0_" data-shortcut-details>
                        <span className="font-rhythm text-[22px] leading-none" aria-hidden="true">{getRestGlyph('e')}</span>
                        {dockSymbolCaption('八分休止', 'Eighth rest')}
                      </button>
                      : renderChordRestKeys()}
                    <div data-multi-rest-control className={`relative min-h-0 overflow-hidden rounded-[11px] border bg-white/95 shadow-[0_1px_0_rgba(15,23,42,0.18),0_2px_5px_rgba(15,23,42,0.10)] ${multiRestPlacementError ? 'border-slate-200 opacity-45' : 'border-indigo-300'}`}>
                      <button type="button" className="h-full w-full pt-2 text-slate-700 disabled:cursor-not-allowed" disabled={Boolean(multiRestPlacementError)}
                        {...chordSymbolTooltip('multi', multiRestPlacementError)} onClick={focusMultiRestCount}
                        aria-label={CHORD_SYMBOL_OPTIONS.multi.label[language]}><MultiMeasureRestGlyph />{dockSymbolCaption('多小節休止', 'Multi-bar rest', multiRestPlacementError)}</button>
                      <input
                        ref={multiRestInputRef}
                        value={multiRestCount}
                        onFocus={(event) => event.currentTarget.select()}
                        onChange={(event) => {
                          const nextValue = event.target.value.replace(/\D/g, '').slice(0, 3);
                          setMultiRestCount(nextValue);
                          setMultiRestActionError(null);
                          const nextCount = Number.parseInt(nextValue, 10);
                          if (Number.isInteger(nextCount) && nextCount >= 1 && nextCount <= 999) applyMultiMeasureRest(nextCount);
                        }}
                        onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
                        inputMode="numeric"
                        enterKeyHint="done"
                        pattern="[0-9]*"
                        disabled={Boolean(multiRestPlacementError)}
                        className="absolute left-1/2 top-0 z-10 h-5 w-10 -translate-x-1/2 rounded-b-md bg-white/95 text-center text-[11px] font-black tabular-nums outline-none focus:ring-2 focus:ring-indigo-300 disabled:bg-slate-100"
                        aria-label={language === 'zh' ? '多小節休止數量' : 'Multi-measure rest count'}
                      />
                    </div>
                  </div>
                  {(!phone || (!dockPicker && !canEnterEighthChordRest && offbeatSymbolError)) && <p className="shrink-0 text-[10px] leading-tight text-slate-600" data-chord-rest-guide>
                    {canEnterEighthChordRest
                      ? (language === 'zh' ? 'K 八分休止' : 'K Eighth rest')
                      : offbeatSymbolError ?? (language === 'zh' ? 'G 全休止 · H 二分 · J 四分 · ↑／↓ 調時值' : 'G Whole · H Half · J Quarter · ↑/↓ Adjust duration')}
                  </p>}
                  {(dockPicker ? multiRestActionError : (halfRestPlacementError || multiRestPlacementError || multiRestActionError)) && <p role="status" className="shrink-0 truncate text-[11px] font-bold text-amber-700">{multiRestActionError || halfRestPlacementError || multiRestPlacementError}</p>}
                </div>
              )}

              {activePicker === 'articulation' && (
                <div className="grid min-h-0 flex-1 grid-cols-5 gap-1.5">
                  <div className="col-span-full">{renderChordBeatOffsetPicker()}</div>
                  {renderChordArticulationKeys()}
                </div>
              )}

              {activePicker === 'structure' && (
                <div data-structure-actions className="grid min-h-0 flex-1 grid-cols-2 gap-2 overflow-y-auto overscroll-contain [&>button]:!min-h-11 [&>button]:!flex-row [&>button]:!gap-2 [&>button]:!rounded-lg [&>button]:!border-slate-200 [&>button]:!bg-white [&>button]:!text-[11px] [&>button]:!font-medium [&>button]:!shadow-none">
                  {canToggleBarWidth && <button type="button" className={`${buttonClass} col-span-2 px-2 focus-visible:outline-2 focus-visible:outline-indigo-500`} onClick={() => {
                    const nextSong = togglePreviousBarWidth(baseEditorSong, session.target);
                    if (nextSong !== baseEditorSong) applyBaseDraft(nextSong);
                    setActivePicker(null);
                    panelRef.current?.querySelector<HTMLElement>('[data-picker-trigger="structure"]')?.focus({ preventScroll: true });
                  }}>
                    {bar.sharePreviousBarWidth ? (language === 'zh' ? '取消合併排版' : 'Undo bar layout merge') : (language === 'zh' ? '併入上一行' : 'Fit on previous line')}
                  </button>}
                  <button type="button" className={`${buttonClass} min-h-0 flex-col px-1 text-[9px] leading-tight`} onClick={() => { onStructure('insert-before'); setActivePicker(null); }} aria-keyshortcuts="Shift+Enter"><Plus size={14} />{language === 'zh' ? '前方插入' : 'Before'}</button>
                  <button type="button" className={`${buttonClass} min-h-0 flex-col px-1 text-[9px] leading-tight`} onClick={() => { onStructure('insert-after'); setActivePicker(null); }}><Plus size={14} />{language === 'zh' ? '後方插入' : 'After'}</button>
                  <button type="button" className={`${buttonClass} min-h-0 flex-col px-1 text-[9px] leading-tight`} onClick={() => { onStructure('duplicate'); setActivePicker(null); }} aria-label={language === 'zh' ? '複製到後方' : 'Duplicate after'}><Copy size={14} />{language === 'zh' ? '複製到後' : 'Duplicate'}</button>
                  <button type="button" className={`${copyKeyClass} min-h-0 flex-col px-1 text-[9px] leading-tight`} onClick={() => { onStructure('copy-bar'); setActivePicker(null); }} aria-label={language === 'zh' ? '複製小節' : 'Copy bar'}><Copy size={14} />{language === 'zh' ? '複製小節' : 'Copy bar'}</button>
                  <button type="button" disabled={!hasCopiedBar} className={`${pasteKeyClass} min-h-0 flex-col px-1 text-[9px] leading-tight disabled:cursor-not-allowed disabled:opacity-40`} onClick={() => { onStructure('paste-bar-after'); setActivePicker(null); }} aria-label={language === 'zh' ? '貼上小節' : 'Paste bar'}><ClipboardPaste size={14} />{language === 'zh' ? '貼上小節' : 'Paste bar'}</button>
                  <button type="button" className={`${buttonClass} min-h-0 flex-col px-1 text-[9px] leading-tight`} onClick={() => { onStructure('split-section'); setActivePicker(null); }}><Scissors size={14} />{language === 'zh' ? '拆分段落' : 'Split'}</button>
                  <button type="button" className={`${buttonClass} min-h-0 flex-col border-rose-200 px-1 text-[9px] leading-tight text-rose-700`} onClick={() => { onStructure('delete'); setActivePicker(null); }}><Trash2 size={14} />{language === 'zh' ? '刪除' : 'Delete'}</button>
                  <button type="button" disabled={!canToggleClosedCell} className={`${buttonClass} min-h-0 flex-col px-1 text-[9px] leading-tight disabled:cursor-not-allowed disabled:opacity-40`} onClick={() => {
                    if (!canToggleClosedCell) return;
                    updateFields({ closed: closedCell ? undefined : true });
                    setActivePicker(null);
                  }} aria-label={closedCellLabel}><Minus size={14} aria-hidden="true" />{closedCellLabel}</button>
                  <p className="col-span-2 self-center text-center text-[11px] leading-tight text-slate-600">{language === 'zh' ? '只關閉空白格，後面小節不移動' : 'Empty cells only; later bars stay in place.'}</p>
                </div>
              )}

              {activePicker === 'bar' && (
                <div className="flex min-h-0 flex-1 flex-col justify-center gap-2 px-2">
                  <input {...wholeBarInputProps} className={fieldClass} placeholder="C · G ·" />
                  {barInputHint}
                  <button type="button" className={`${buttonClass} !border-indigo-500 !bg-indigo-700 !text-white`} onClick={applyBarText} aria-keyshortcuts="Enter">{language === 'zh' ? '套用整小節' : 'Apply whole bar'}</button>
                  {barTextError && <p role="alert" className="text-[10px] font-bold text-rose-600">{barTextError}</p>}
                </div>
              )}
              </div>
              {!phone && <span
                data-picker-arrow
                className="absolute -bottom-1.5 h-3 w-3 rotate-45 border-b border-r border-white/80 bg-slate-200/95"
                style={{ left: pickerArrowLeft - 6 }}
                aria-hidden="true"
              />}
            </AnimatedPopover>
          , phone && panelRef.current ? panelRef.current : document.body)}
        </div>
        </>
      )}

      {notationMode === 'chords' && mode === 'advanced' && (
        <>
          <div className="grid min-h-0 flex-1 grid-cols-6 gap-1">
            {EXPANDED_QUALITIES.map((quality) => <button key={quality} type="button" data-key-preview data-shortcut-input={chordWithQuality(quality)} className={`${buttonClass} min-h-0 px-0.5 ${chordParts.quality === quality ? activeButtonClass : ''}`} onClick={() => applyChordKey(chordWithQuality(quality))}>{quality}</button>)}
          </div>
          <div className="flex shrink-0 gap-1">
            <input {...wholeBarInputProps} onBlur={applyBarText} className={`${fieldClass} min-w-0 flex-1`} placeholder="C · G ·" />
            <button type="button" className={buttonClass} onClick={applyBarText} aria-label={language === 'zh' ? '套用整節和弦' : 'Apply whole bar'} aria-keyshortcuts="Enter"><Check size={15} /></button>
          </div>
          {barInputHint}
          {barTextError && <p role="alert" className="shrink-0 text-[10px] font-bold text-rose-600">{barTextError}</p>}
        </>
      )}

      {notationMode === 'chords' && mode === 'symbols' && (
        <div className="flex min-h-0 flex-1 flex-col justify-between gap-1" data-symbol-page="all">
          <div className="grid grid-cols-8 gap-1">
            <button type="button" data-keyboard-repeat-key disabled={Boolean(offbeatSymbolError)} {...chordSymbolTooltip('repeat', offbeatSymbolError)}
              className={`${buttonClass} !min-h-8 px-0`} onClick={() => applyChordSymbol('repeat')}
              aria-label={CHORD_SYMBOL_OPTIONS.repeat.label[language]}><BarRepeatGlyph className="h-7 w-7 shrink-0" /></button>
            <button type="button" data-key-preview data-shortcut-input="N.C." data-shortcut-details className={`${buttonClass} !min-h-8 px-0`}
              onClick={() => applyChordKey('N.C.')} aria-label="N.C."
              aria-description={language === 'zh' ? '無和弦。從這一拍起停止演奏和弦，直到下一個和弦。' : 'No chord. Stop playing harmony until the next chord.'}>N.C.</button>
            <button type="button" disabled={Boolean(offbeatSymbolError)} {...chordSymbolTooltip('slash', offbeatSymbolError)}
              className={`${buttonClass} !min-h-8 px-0 text-lg`}
              onClick={() => applyChordSymbol('slash')} aria-label={language === 'zh' ? '拍點斜線' : 'Beat slash'}>/</button>
            {renderChordRestKeys(true)}
            <div
              data-multi-rest-control
              className={`relative col-span-2 min-h-8 overflow-hidden rounded-lg border bg-white ${multiRestPlacementError || !hasValidMultiRestCount ? 'border-slate-200 opacity-45' : 'border-indigo-300'}`}
              title={multiRestPlacementError || (hasValidMultiRestCount ? (language === 'zh' ? '套用多小節休止' : 'Apply multi-measure rest') : (language === 'zh' ? '輸入 1–999' : 'Enter 1–999'))}
            >
              <button type="button" className="h-full w-full pt-2 text-slate-700 disabled:cursor-not-allowed" disabled={Boolean(multiRestPlacementError) || !hasValidMultiRestCount} onClick={() => applyMultiMeasureRest()} aria-label={language === 'zh' ? `套用 ${multiRestCount || 0} 小節休止` : `Apply ${multiRestCount || 0}-bar rest`}>
                <MultiMeasureRestGlyph />
              </button>
              <input
                ref={multiRestInputRef}
                value={multiRestCount}
                onChange={(event) => { setMultiRestCount(event.target.value.replace(/\D/g, '').slice(0, 3)); setMultiRestActionError(null); }}
                inputMode="numeric"
                disabled={Boolean(multiRestPlacementError)}
                className="absolute left-1/2 top-0 z-10 h-4 w-8 -translate-x-1/2 bg-white/95 text-center text-[10px] font-black tabular-nums text-slate-800 outline-none disabled:bg-slate-100"
                aria-label={language === 'zh' ? '多小節休止數量' : 'Multi-measure rest count'}
              />
              <span className="pointer-events-none absolute right-0.5 top-0.5 text-[8px] font-black text-slate-400" aria-hidden="true">①</span>
            </div>
          </div>

          {renderChordBeatOffsetPicker()}
          <div className="grid grid-cols-5 gap-1">
            {renderChordArticulationKeys(true)}
          </div>

          <div className="grid grid-cols-9 gap-1">
            <button type="button" className={`${buttonClass} !min-h-7 px-0 text-base ${bar.repeatStart ? activeButtonClass : ''}`} onClick={() => updateFields({ repeatStart: !bar.repeatStart })} aria-label="|: Repeat Start" aria-keyshortcuts="[" data-shortcut-label={language === 'zh' ? '反覆開始' : 'Repeat start'}>|:</button>
            <button type="button" className={`${buttonClass} !min-h-7 px-0 text-base ${bar.repeatEnd ? activeButtonClass : ''}`} onClick={() => updateFields({ repeatEnd: !bar.repeatEnd })} aria-label=":| Repeat End" aria-keyshortcuts={!bar.finalBar || bar.repeatEnd ? ']' : undefined} data-shortcut-label={language === 'zh' ? '反覆結束' : 'Repeat end'}>:|</button>
            <button type="button" className={`${buttonClass} !min-h-7 px-0 text-base ${bar.doubleBarStart ? activeButtonClass : ''}`} onClick={() => updateFields({ doubleBarStart: !bar.doubleBarStart })} aria-label={language === 'zh' ? '前雙小節線 ||' : 'Double barline before ||'} aria-pressed={Boolean(bar.doubleBarStart)}><BarlineGlyph /><span className="text-[10px]">{language === 'zh' ? '前' : 'L'}</span></button>
            <button type="button" className={`${buttonClass} !min-h-7 px-0 text-base ${showsDoubleBar ? activeButtonClass : ''}`} onClick={() => updateFields({ doubleBar: !showsDoubleBar })} aria-label={language === 'zh' ? '雙小節線 ||' : 'Double barline ||'} aria-pressed={showsDoubleBar}><BarlineGlyph /></button>
            <button type="button" className={`${buttonClass} !min-h-7 px-0 text-base ${bar.finalBar ? activeButtonClass : ''}`} onClick={() => updateFields({ finalBar: !bar.finalBar })} aria-label="|| Final"><BarlineGlyph final /></button>
            {ENDINGS.map((ending) => <button key={ending} type="button" className={`${buttonClass} !min-h-7 overflow-hidden px-1 ${bar.ending === ending ? activeButtonClass : ''}`} onClick={() => updateFields({ ending: bar.ending === ending ? undefined : ending })} aria-label={`Ending ${ending}`} aria-keyshortcuts={ending.length === 1 && (!bar.ending || bar.ending === ending) ? `Alt+${ending}` : undefined} data-shortcut-label={language === 'zh' ? `第 ${ending} 房` : undefined}><EndingGlyph value={ending} /></button>)}
          </div>

          <div className="grid grid-cols-8 gap-1">
            {([['segno', 'Left Segno'], ['coda', 'Left Coda']] as const).map(([value, label]) => <button key={value} type="button" className={`${buttonClass} relative !min-h-7 px-0 ${bar.leftMarker === value ? activeButtonClass : ''}`} onClick={() => updateFields({ leftMarker: (bar.leftMarker === value ? undefined : value) as NavigationMarker | undefined })} aria-label={label}><span className="absolute inset-y-1 left-0.5 border-l-2 border-current" aria-hidden="true" />{value === 'segno' ? <SegnoGlyph /> : <CodaGlyph />}</button>)}
            {([['coda', '', 'Right Coda'], ['ds', 'D.S.', 'D.S.'], ['dc', 'D.C.', 'D.C.'], ['fine', 'Fine', 'Fine'], ['ds-al-coda', 'D.S. al', 'D.S. al Coda'], ['ds-al-fine', 'D.S. al Fine', 'D.S. al Fine'], ['dc-al-fine', 'D.C. al Fine', 'D.C. al Fine']] as const).map(([value, text, label]) => <button key={value} type="button" className={`${buttonClass} relative !min-h-7 px-0 text-[9px] ${bar.rightMarker === value ? activeButtonClass : ''}`} onClick={() => updateFields({ rightMarker: (bar.rightMarker === value ? undefined : value) as NavigationMarker | undefined })} aria-label={label}>{value === 'coda' ? <CodaGlyph /> : value === 'ds-al-coda' ? <span className="flex items-center gap-0.5">{text}<CodaGlyph className="h-3.5 w-3.5" /></span> : text}<span className="absolute inset-y-1 right-0.5 border-r-2 border-current" aria-hidden="true" /></button>)}
          </div>

          <div className="grid grid-cols-8 gap-1">
            {TIME_SIGNATURES.map((value) => <button key={value} type="button" className={`${buttonClass} !min-h-7 px-0 ${bar.timeSignature === value ? activeButtonClass : ''}`} onClick={() => updateFields({ timeSignature: bar.timeSignature === value ? undefined : value })}>{value}</button>)}
            <input className="min-h-7 min-w-0 rounded-lg border border-slate-200 bg-white px-1 text-center text-[10px] font-bold outline-none focus:border-indigo-400" inputMode="numeric" value={TIME_SIGNATURES.includes(bar.timeSignature || '') ? '' : bar.timeSignature || ''} onChange={(event) => updateFields({ timeSignature: event.target.value || undefined }, `time:${bar.id}`)} placeholder="…" aria-label={language === 'zh' ? '自訂拍號' : 'Custom time signature'} />
          </div>

          <div className="grid grid-cols-8 gap-1">
            <input className="min-h-7 min-w-0 rounded-lg border border-slate-200 bg-white px-1 text-center text-[10px] font-bold outline-none focus:border-indigo-400" value={ENDINGS.includes(bar.ending || '') ? '' : bar.ending || ''} onChange={(event) => updateFields({ ending: event.target.value || undefined }, `ending:${bar.id}`)} placeholder="⌜…" aria-label={language === 'zh' ? '自訂 Ending' : 'Custom ending'} />
            <button type="button" className={`${buttonClass} !min-h-7 px-0 text-base`} onClick={() => onStructure('insert-before')} aria-keyshortcuts="Shift+Enter" aria-label={language === 'zh' ? '前方插入小節' : 'Insert bar before'}>+│</button>
            <button type="button" className={`${buttonClass} !min-h-7 px-0 text-base`} onClick={() => onStructure('insert-after')} aria-label={language === 'zh' ? '後方插入小節' : 'Insert bar after'}>│+</button>
            <button type="button" className={`${buttonClass} !min-h-7 px-0`} onClick={() => onStructure('duplicate')} aria-label={language === 'zh' ? '複製到後方' : 'Duplicate after'}><Copy size={15} /></button>
            <button type="button" className={`${copyKeyClass} !min-h-7 px-0`} onClick={() => onStructure('copy-bar')} aria-label={language === 'zh' ? '複製小節' : 'Copy bar'}><Copy size={15} /></button>
            <button type="button" disabled={!hasCopiedBar} className={`${pasteKeyClass} !min-h-7 px-0 disabled:cursor-not-allowed disabled:opacity-40`} onClick={() => onStructure('paste-bar-after')} aria-label={language === 'zh' ? '貼上小節' : 'Paste bar'}><ClipboardPaste size={15} /></button>
            <button type="button" className={`${buttonClass} !min-h-7 px-0`} onClick={() => onStructure('split-section')} aria-label={language === 'zh' ? '從這裡拆分段落' : 'Split section here'}><Scissors size={15} /></button>
            <button type="button" className={`${buttonClass} !min-h-7 border-rose-200 px-0 text-rose-700`} onClick={() => onStructure('delete')} aria-label={language === 'zh' ? '刪除小節' : 'Delete bar'}><Trash2 size={15} /></button>
          </div>

          {(multiRestPlacementError || multiRestActionError) && (
            <p role="status" className="shrink-0 truncate text-[11px] font-bold text-amber-700">{multiRestActionError || multiRestPlacementError}</p>
          )}
        </div>
      )}

      {notationMode === 'rhythm' && mode !== 'text' && (
        <div className="flex min-h-0 flex-1 flex-col gap-1.5">
          {!compactLandscapeKeyboard && rhythmQuickControls}
        <div className={`grid min-h-0 flex-1 ${deviceLayout === 'phone' ? (notationActionError ? 'grid-rows-[1fr_1fr_1.56fr_auto]' : 'grid-rows-[1fr_1fr_1.56fr]') : (notationActionError ? 'grid-rows-[1fr_1fr_0.78fr_auto]' : 'grid-rows-[1fr_1fr_0.78fr]')} gap-1.5`} data-keyboard-view="rhythm" style={{ flex: '0 0 auto', gridTemplateColumns: wideKeyGrid ? 'repeat(12,minmax(0,1fr))' : undefined, gridTemplateRows: wideKeyGrid ? '44px 44px' : phone ? undefined : '48px 48px 44px' }}>
          <div className="grid min-h-0 grid-cols-5 gap-1.5" data-rhythm-key-row="notes" data-key-surface="character" style={wideKeyGrid?{gridColumn:"span 6",gridTemplateColumns:"repeat(6,minmax(0,1fr))"}:{gridTemplateColumns:"repeat(6,minmax(0,1fr))"}}>
            {([['w', '全音符', 'Whole'], ['h', '二分音符', 'Half'], ['q', '四分音符', 'Quarter'], ['e', '八分音符', 'Eighth'], ['s', '十六分音符', 'Sixteenth']] as const).map(([token, zhLabel, enLabel]) => (
              <button key={token} type="button" className={`${characterKeyClass} min-h-0 px-0 ${selectedRhythmEvent?.base === token && !selectedRhythmEvent.isRest && !selectedRhythmEvent.isSlash && !selectedRhythmEvent.triplet ? activeButtonClass : ''}`}
                onClick={() => applyRhythmAction({ type: 'insert', token })} aria-label={language === 'zh' ? zhLabel : `${enLabel} note`}
                aria-keyshortcuts={[...new Set([RHYTHM_ADJACENT_NOTE_KEYS[token].key, token.toUpperCase(), RHYTHM_NUMBER_BY_NOTE[token]])].join(' ')}>
                <RhythmStaffKeyGlyph base={token} className="!h-full !min-w-0 [&_[data-rhythm-symbol]]:!text-[35px]" />
              </button>
            ))}
            <KeyboardPopover label={language === 'zh' ? '進階' : 'More rhythm options'}
              triggerLabel={language === 'en' ? 'More' : undefined}
              triggerDescription={language === 'zh'
                ? '選取四分、八分或十六分的音符或休止符後，按 3 切換三連音。'
                : 'Press 3 on a selected quarter, eighth, or sixteenth note or rest to toggle triplet timing.'}
              closeLabel={language === 'zh' ? '關閉進階' : 'Close rhythm options'}>{rhythmAdvancedKeys}</KeyboardPopover>
          </div>
          <div className="grid min-h-0 grid-cols-5 gap-1.5" data-rhythm-key-row="rests" data-key-surface="character" style={wideKeyGrid?{gridColumn:"span 6"}:undefined}>
            {([['w', '全休止', 'Whole rest', CHORD_SYMBOL_OPTIONS.whole.shortcut], ['h', '二分休止', 'Half rest', CHORD_SYMBOL_OPTIONS.half.shortcut], ['q', '四分休止', 'Quarter rest', CHORD_SYMBOL_OPTIONS.quarter.shortcut], ['e', '八分休止', 'Eighth rest', 'Shift+E'], ['s', '十六分休止', 'Sixteenth rest', 'Shift+S']] as const).map(([base, zhLabel, enLabel, shortcuts]) => (
              <button key={base} type="button" className={`${characterKeyClass} min-h-0 px-0 ${selectedRhythmEvent?.base === base && selectedRhythmEvent.isRest && !selectedRhythmEvent.triplet ? activeButtonClass : ''}`}
                onClick={() => applyRhythmAction({ type: 'insert', token: `${base}r` })} aria-label={language === 'zh' ? zhLabel : enLabel}
                aria-keyshortcuts={[...new Set([`Shift+${RHYTHM_ADJACENT_NOTE_KEYS[base].key}`, ...shortcuts.split(' ')])].join(' ')}>
                <RhythmStaffKeyGlyph base={base} isRest className="!h-full !min-w-0 [&_[data-rhythm-symbol]]:!text-[35px]" />
              </button>
            ))}
          </div>
          <div className={`grid min-h-0 grid-cols-5 gap-1.5`} data-rhythm-key-row="modifiers" data-key-surface="utility" style={wideKeyGrid?{gridColumn:"span 12"}:undefined}>
            <button type="button" disabled={!selectedRhythmEvent || selectedRhythmEvent.triplet || selectedRhythmEvent.isSlash} className={`${utilityKeyClass} min-h-0 px-0 ${selectedRhythmEvent?.dotted ? activeButtonClass : ''}`} onClick={() => applyRhythmAction({ type: 'toggle-dot' })} aria-keyshortcuts="." aria-pressed={Boolean(selectedRhythmEvent?.dotted)} aria-label={language === 'zh' ? '切換節奏附點' : 'Toggle rhythm dot'}><span className="h-2 w-2 rounded-full bg-current" aria-hidden="true" /></button>
            <button type="button" disabled={!selectedRhythmEvent || selectedRhythmEvent.isRest || selectedRhythmEvent.isSlash} className={`${utilityKeyClass} min-h-0 px-0 ${selectedRhythmEvent?.accent ? activeButtonClass : ''}`} onClick={() => applyRhythmAction({ type: 'toggle-accent' })} aria-keyshortcuts={NOTATION_ACCENT_SHORTCUT} aria-pressed={Boolean(selectedRhythmEvent?.accent)} aria-label={language === 'zh' ? '切換節奏重音' : 'Toggle rhythm accent'}><svg viewBox="0 0 24 17.3" className="h-[14.4px] w-5" aria-hidden="true"><path fill="currentColor" d="M0 0L24 8.65L0 17.3L0 15.05L19.68 8.65L0 2.25Z"/></svg></button>
            <button type="button" disabled={!rhythmTieSource || rhythmTieSource.isRest || rhythmTieSource.isSlash} className={`${utilityKeyClass} min-h-0 px-0 ${rhythmTieSource?.tieAfter ? activeButtonClass : ''}`} onClick={() => applyRhythmAction({ type: 'toggle-tie' })} aria-pressed={Boolean(rhythmTieSource?.tieAfter)} data-notation-function="link" aria-keyshortcuts="T ~" aria-description={language === 'zh' ? '連接或移除下一個節奏音的延音線' : 'Add or remove a tie to the next rhythm note'} aria-label={language === 'zh' ? '切換節奏延音線' : 'Toggle rhythm tie'}><NotationLinkKey label={language === 'zh' ? '延音線' : 'Tie'} /></button>
            <button type="button" className={`${utilityKeyClass} min-h-0 px-0 ${selectedRhythmEvent?.isSlash ? activeButtonClass : ''}`} onClick={() => applyRhythmAction({ type: 'insert', token: '/' })} aria-keyshortcuts="/" aria-label={language === 'zh' ? '插入節奏佔用拍' : 'Insert rhythm slash placeholder'}><span className="text-[20px] leading-none" aria-hidden="true"><BeatSlashGlyph /></span></button>
            <button type="button" disabled={!selectedRhythmEvent || selectedRhythmEvent.isRest || selectedRhythmEvent.isSlash || selectedRhythmEvent.base === 'w' || selectedRhythmEvent.base === 'h'} className={`${utilityKeyClass} min-h-0 px-0 ${selectedRhythmEvent?.crossHead ? activeButtonClass : ''}`} onClick={() => applyRhythmAction({ type: 'cycle-cross-head' })} aria-label={language === 'zh' ? '切換叉形音頭：一般、上方、實心' : 'Cycle notehead: cross, raised cross, solid'} aria-pressed={Boolean(selectedRhythmEvent?.crossHead)} aria-keyshortcuts="X" aria-description={language === 'zh' ? '實心 → 叉形 → 上方叉形 → 實心' : 'Solid → cross → raised cross → solid'}><span className="text-[20px] leading-none" aria-hidden="true">{selectedRhythmEvent?.crossHead === 'upper' ? '×↑' : '×'}</span></button>

          </div>

        </div>
        </div>
      )}


      {notationMode === 'jianpu' && mode !== 'text' && !graceDraft && (
        <div className={`grid min-h-0 flex-1 ${notationActionError ? 'grid-rows-[1.08fr_0.92fr_0.78fr_auto]' : 'grid-rows-[1.08fr_0.92fr_0.78fr]'} gap-1.5`} data-keyboard-view="jianpu" style={{ flex: '0 0 auto', gridTemplateColumns: wideKeyGrid ? 'repeat(12,minmax(0,1fr))' : undefined, gridTemplateRows: wideKeyGrid ? '44px 44px' : phone ? undefined : '48px 48px 44px' }}>
          <div className="grid min-h-0 grid-cols-7 gap-1.5" data-jianpu-key-row="pitches" data-key-surface="character" style={wideKeyGrid?{gridColumn:"span 7"}:undefined}>
            {(['1', '2', '3', '4', '5', '6', '7'] as const).map((pitch) => (
              <button key={pitch} type="button" className={`${characterKeyClass} min-h-0 min-w-0 px-0`}
                onClick={() => applyJianpuAction({ type: 'insert-pitch', pitch })}
                aria-keyshortcuts={pitch} aria-label={language === 'zh' ? `輸入簡譜 ${pitch}` : `Insert jianpu ${pitch}`}>
                <JianpuInputGlyph
                  pitch={pitch}
                  duration={jianpuInputMode.duration}
                  octave={jianpuInputMode.octave}
                  accidental={jianpuInputMode.accidental}
                  dotted={jianpuInputMode.dotted}
                  triplet={jianpuInputMode.triplet}
                  className="!h-full !min-w-0 [&_[data-jianpu-pitch-symbol]]:!text-[24px] [&_[data-jianpu-pitch-symbol]]:!font-medium"
                />
              </button>
            ))}
          </div>
          <div className="grid min-h-0 grid-cols-5 gap-1.5" data-jianpu-key-row="format" data-key-surface="utility" style={wideKeyGrid?{gridColumn:"span 5"}:undefined}>
            <button type="button" className={`${characterKeyClass} min-h-0 min-w-0 px-0`}
              onClick={() => applyJianpuAction({ type: 'insert-rest' })} aria-keyshortcuts={`${NOTATION_REST_KEY} 0`} data-key-preview
              aria-label={language === 'zh' ? '輸入簡譜休止 0' : 'Insert jianpu rest 0'}><span className="text-[23px] font-medium leading-none" aria-hidden="true">0</span></button>
            <button type="button" className={`${characterKeyClass} min-h-0 min-w-0 px-0`} onClick={() => applyJianpuAction({ type: 'insert-hold' })} aria-keyshortcuts="-" data-key-preview aria-label={language === 'zh' ? '輸入簡譜延音' : 'Insert jianpu hold'}><span className="text-[26px] font-medium leading-none" aria-hidden="true">−</span></button>
            {([['eighth', '八分', 'E'], ['sixteenth', '十六分', 'S']] as const).map(([duration, label, shortcut]) => {
              const { key } = JIANPU_DURATION_SHORTCUTS[duration];
              const quarterKey = JIANPU_DURATION_SHORTCUTS.quarter.key;
              return <button key={duration} type="button" className={`${utilityKeyClass} min-h-0 min-w-0 px-0 ${jianpuInputMode.duration === duration ? activeButtonClass : ''}`}
                onClick={() => toggleJianpuDuration(duration)} aria-pressed={jianpuInputMode.duration === duration}
                aria-label={language === 'zh' ? `切換簡譜${label}音符` : `Toggle jianpu ${duration} note`}
                data-shortcut-label={language === 'zh' ? `選擇${label}時值` : `Select ${duration} duration`}
                aria-keyshortcuts={`${key} ${shortcut}`}
                aria-description={language === 'zh'
                  ? `${key} 選${label}時值，${shortcut} 切換，${quarterKey} 回四分。`
                  : `${key} selects ${duration} duration, ${shortcut} toggles it, and ${quarterKey} returns to quarter duration.`}>
                <JianpuInputGlyph pitch="5" duration={duration} className="!h-full !min-w-0 [&_[data-jianpu-pitch-symbol]]:!text-[23px] [&_[data-jianpu-pitch-symbol]]:!font-semibold" />
              </button>;
            })}
            <button type="button" className={`${utilityKeyClass} min-h-0 min-w-0 px-1`} data-notation-function="input-mode" title={language === 'zh' ? (session.draftSong.jianpuInputAbsolute ? '改用首調輸入，1 是目前調性的主音' : '改用固定調輸入，1 是 C') : (session.draftSong.jianpuInputAbsolute ? 'Use movable do: 1 is the tonic' : 'Use fixed do: 1 is C')} onClick={() => onJianpuInputAbsoluteChange(!Boolean(session.draftSong.jianpuInputAbsolute))} aria-label={session.draftSong.jianpuInputAbsolute ? (language === 'zh' ? '切換為首調簡譜輸入' : 'Switch to movable-do jianpu input') : (language === 'zh' ? '切換為固定調簡譜輸入' : 'Switch to fixed-do jianpu input')}><span className="text-xs font-bold leading-none">{session.draftSong.jianpuInputAbsolute ? (language === 'zh' ? '首調' : 'Movable do') : (language === 'zh' ? '固定調' : 'Fixed do')}</span></button>
          </div>
	          <div className={`grid min-h-0 ${phone ? 'grid-cols-5 grid-rows-2' : 'grid-cols-10'} gap-1.5`} data-jianpu-key-row="modifiers" data-key-surface="utility" style={wideKeyGrid?{gridColumn:"span 12"}:undefined}>
            <button type="button" className={`${utilityKeyClass} min-h-0 min-w-0 px-0 ${jianpuInputMode.octave < 0 ? activeButtonClass : ''}`} onClick={() => applyJianpuAction({ type: 'set-octave', octave: jianpuInputMode.octave < 0 ? 0 : -1 })} aria-pressed={jianpuInputMode.octave < 0} aria-label={language === 'zh' ? '切換低八度簡譜' : 'Toggle low-octave jianpu'} aria-keyshortcuts="ArrowDown"><JianpuInputGlyph pitch="5" octave={-1} className="!h-full !min-w-0 [&_[data-jianpu-pitch-symbol]]:!text-[21px] [&_[data-jianpu-pitch-symbol]]:!font-semibold" /></button>
            <button type="button" className={`${utilityKeyClass} min-h-0 min-w-0 px-0 ${jianpuInputMode.octave > 0 ? activeButtonClass : ''}`} onClick={() => applyJianpuAction({ type: 'set-octave', octave: jianpuInputMode.octave > 0 ? 0 : 1 })} aria-pressed={jianpuInputMode.octave > 0} aria-label={language === 'zh' ? '切換高八度簡譜' : 'Toggle high-octave jianpu'} aria-keyshortcuts="ArrowUp H"><JianpuInputGlyph pitch="5" octave={1} className="!h-full !min-w-0 [&_[data-jianpu-pitch-symbol]]:!text-[21px] [&_[data-jianpu-pitch-symbol]]:!font-semibold" /></button>
            <button type="button" className={`${utilityKeyClass} min-h-0 min-w-0 px-0 ${jianpuInputMode.accidental === '#' ? activeButtonClass : ''}`} onClick={() => applyJianpuAction({ type: 'set-accidental', accidental: jianpuInputMode.accidental === '#' ? '' : '#' })} aria-pressed={jianpuInputMode.accidental === '#'} aria-keyshortcuts="#" aria-label={language === 'zh' ? '切換簡譜升記號' : 'Toggle jianpu sharp'}><span className="text-[22px] font-medium leading-none" aria-hidden="true">♯</span></button>
            <button type="button" className={`${utilityKeyClass} min-h-0 min-w-0 px-0 ${jianpuInputMode.accidental === 'b' ? activeButtonClass : ''}`} onClick={() => applyJianpuAction({ type: 'set-accidental', accidental: jianpuInputMode.accidental === 'b' ? '' : 'b' })} aria-pressed={jianpuInputMode.accidental === 'b'} aria-keyshortcuts="B" aria-label={language === 'zh' ? '切換簡譜降記號' : 'Toggle jianpu flat'}><span className="text-[22px] font-medium leading-none" aria-hidden="true">♭</span></button>
		            <button type="button" className={`${utilityKeyClass} min-h-0 min-w-0 px-0 ${jianpuInputMode.triplet ? activeButtonClass : ''}`} onClick={() => applyJianpuAction({ type: 'toggle-triplet' })} aria-pressed={jianpuInputMode.triplet} aria-label={language === 'zh' ? '切換簡譜三連音' : 'Toggle jianpu triplet'} aria-keyshortcuts="Shift+T"><JianpuTripletKeyGlyph className="!h-full !min-w-0" /></button>
	            <button type="button" disabled={jianpuInputMode.triplet} className={`${utilityKeyClass} min-h-0 min-w-0 px-0 ${jianpuInputMode.dotted ? activeButtonClass : ''} ${jianpuInputMode.triplet ? 'opacity-35 cursor-not-allowed hover:bg-transparent' : ''}`} onClick={() => applyJianpuAction({ type: 'toggle-dot' })} aria-pressed={jianpuInputMode.dotted} aria-keyshortcuts="." aria-label={language === 'zh' ? '切換簡譜附點' : 'Toggle jianpu dot'}><span className="h-2.5 w-2.5 rounded-full bg-current" aria-hidden="true" /></button>
            <button type="button" data-notation-function="link" className={`${utilityKeyClass} min-h-0 min-w-0 px-0 ${jianpuLinkAnchor?.hasSlur ? activeButtonClass : ''}`}
              disabled={!jianpuLinkAnchor} aria-pressed={Boolean(jianpuLinkAnchor?.hasSlur)}
              onClick={() => applyJianpuAction({ type: 'toggle-slur' })} aria-keyshortcuts="T" aria-description={language === 'zh' ? '連接相鄰的兩個音，再按可移除' : 'Connect adjacent notes. Press again to remove the slur.'} aria-label={language === 'zh' ? '切換簡譜圓滑線' : 'Toggle jianpu slur'}>
              <NotationLinkKey label={language === 'zh' ? '圓滑線' : 'Slur'} />
            </button>
            <button type="button" className={`${utilityKeyClass} min-h-0 min-w-0 px-0 text-[11px] ${pendingPhrase ? activeButtonClass : ''}`}
              aria-pressed={Boolean(pendingPhrase)} onClick={togglePhraseEndpoint}
              title={language === 'zh' ? '選起音，再選尾音；重選相同兩端可移除樂句線。' : 'Choose the first and last notes. Repeat to remove the phrase.'}>
              {pendingPhrase ? (language === 'zh' ? '收線' : 'End arc') : (language === 'zh' ? '樂句線' : 'Phrase')}
            </button>
            <button type="button" className={`${utilityKeyClass} min-h-0 min-w-0 px-0`} onClick={() => applyJianpuAction({ type: 'clear-formatting' })} aria-label={language === 'zh' ? '清除簡譜輸入格式' : 'Clear jianpu input formatting'}><Eraser size={21} aria-hidden="true" /></button>
            <button type="button" className={`${utilityKeyClass} min-h-0 min-w-0 px-1 text-[11px]`} onClick={() => {
              const selected = jianpuLinkAnchor && getJianpuSelectedNoteAtCursor(session.draftSong, session.target, jianpuLinkAnchor.cursor, jianpuPitchContext);
              if (!selected || !/^[1-7]$/.test(selected.pitch)) { setNotationActionError(language === 'zh' ? '請先選取裝飾音要連接的主音。' : 'Select the principal note first.'); return; }
              setNotationActionError(null);
              graceFocusRequested.current = true;
              const existing = getJianpuGraceNotes(selected);
              setGraceDraft(existing.length ? existing.map(grace => ({ ...grace })) : [{ pitch: '2', accidental: '', octave: 0 }]);
            }} data-notation-function="grace" aria-expanded={editingGrace} aria-controls={editingGrace ? graceEditorId : undefined} aria-label={language === 'zh' ? '編輯簡譜裝飾音' : 'Edit jianpu grace note'}>{language === 'zh' ? '裝飾音' : 'Grace note'}</button>
          </div>

        </div>
      )}

      {notationMode === 'jianpu' && mode !== 'text' && graceDraft && (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-2" data-jianpu-grace-editor id={graceEditorId} role="group" aria-label={language === 'zh' ? '簡譜裝飾音' : 'Jianpu grace notes'} tabIndex={-1}>
          <p className="text-sm font-semibold">{language === 'zh' ? '主音前的裝飾音，不另占拍數' : 'Grace note before the principal note, without adding beats'}</p>
          {graceDraft.map((grace, index) => {
            const label = (zh: string, en: string) => language === 'zh'
              ? `裝飾音${graceDraft.length > 1 ? ` ${index + 1} ` : ''}${zh}`
              : `Grace ${graceDraft.length > 1 ? `${index + 1} ` : ''}${en}`;
            const update = (changes: Partial<JianpuGraceNote>) => setGraceDraft(graceDraft.map((note, i) => i === index ? { ...note, ...changes } : note));
            return <div key={index} className="space-y-1.5">
              {graceDraft.length > 1 && <div className="flex items-center justify-between text-xs"><span>{language === 'zh' ? `裝飾音 ${index + 1}` : `Grace ${index + 1}`}</span><button type="button" className="h-11 px-2 text-red-700" aria-label={language === 'zh' ? `移除裝飾音 ${index + 1}` : `Remove grace ${index + 1}`} onClick={() => setGraceDraft(graceDraft.filter((_, i) => i !== index))}>{language === 'zh' ? '移除' : 'Remove'}</button></div>}
              <div className="grid grid-cols-10 gap-1" role="group" aria-label={label('快速音高', 'quick pitch')}>
                {(['1', '2', '3', '4', '5', '6', '7'] as const).map(pitch => (
                  <button key={pitch} type="button" aria-pressed={grace.pitch === pitch}
                    className={`min-h-9 rounded-md border text-sm font-bold ${grace.pitch === pitch ? activeButtonClass : 'bg-white'}`}
                    onClick={() => update({ pitch })}>{pitch}</button>
                ))}
                {([['', '♮'], ['#', '♯'], ['b', '♭']] as const).map(([acc, glyph]) => (
                  <button key={glyph} type="button" aria-pressed={grace.accidental === acc}
                    className={`min-h-9 rounded-md border text-sm font-bold ${grace.accidental === acc ? activeButtonClass : 'bg-white'}`}
                    onClick={() => update({ accidental: acc })}>{glyph}</button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-xs">{language === 'zh' ? '音高' : 'Pitch'}<select aria-label={label('音高', 'pitch')} className="mt-1 h-11 w-full rounded-lg border bg-white px-2 text-base" value={grace.pitch} onChange={event => update({ pitch: event.target.value })}>{['1','2','3','4','5','6','7'].map(pitch => <option key={pitch}>{pitch}</option>)}</select></label>
                <label className="text-xs">{language === 'zh' ? '升降' : 'Accidental'}<select aria-label={label('升降', 'accidental')} className="mt-1 h-11 w-full rounded-lg border bg-white px-2 text-base" value={grace.accidental} onChange={event => update({ accidental: event.target.value })}><option value="">♮</option><option value="#">♯</option><option value="b">♭</option></select></label>
                <label className="text-xs">{language === 'zh' ? '八度' : 'Octave'}<select aria-label={label('八度', 'octave')} className="mt-1 h-11 w-full rounded-lg border bg-white px-2 text-base" value={grace.octave} onChange={event => update({ octave: Number(event.target.value) })}>{[-2,-1,0,1,2].map(octave => <option key={octave} value={octave}>{octave > 0 ? `+${octave}` : octave}</option>)}</select></label>
              </div>
            </div>;
          })}
          <button type="button" className="h-11 shrink-0 rounded-lg border bg-white px-2 text-sm" onClick={() => setGraceDraft([...graceDraft, { pitch: '2', accidental: '', octave: 0 }])}>{language === 'zh' ? '新增裝飾音' : 'Add grace'}</button>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" className="h-11 rounded-lg bg-indigo-600 text-sm font-bold text-white" onClick={() => { if (!applyJianpuAction({ type: 'set-graces', graces: graceDraft }).error) closeGraceEditor(); }}>{language === 'zh' ? '套用裝飾音' : 'Apply grace'}</button>
            <button type="button" className="h-11 rounded-lg border bg-white text-sm text-red-700" onClick={() => { if (!applyJianpuAction({ type: 'set-grace', grace: null }).error) closeGraceEditor(); }}>{language === 'zh' ? '移除裝飾音' : 'Remove grace'}</button>
            <button type="button" className="h-11 rounded-lg border bg-white text-sm" onClick={closeGraceEditor} aria-keyshortcuts="Escape">{language === 'zh' ? '返回簡譜' : 'Back to jianpu'}</button>
          </div>
        </div>
      )}

      {mode === 'text' && (() => {
        const onTextKeyDown = (event: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
          if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229 || event.key !== 'Enter') return;
          if (event.currentTarget.tagName === 'TEXTAREA' && event.shiftKey) return;
          event.preventDefault();
          event.stopPropagation();
          if (event.metaKey || event.ctrlKey) {
            keepTextModeRef.current = true;
            onNavigate('next', undefined, { bar: true });
          } else {
            setMode('common');
            setActivePicker(null);
          }
        };
        const zh = language === 'zh';
        const fields: ReadonlyArray<{ key: BarTextField; short: string; full: string; hint: string }> = [
          { key: 'annotation', short: zh ? '上方' : 'Above', full: zh ? '上方註記' : 'Annotation', hint: zh ? '樂器進出、力度…' : 'Cues, dynamics…' },
          { key: 'leftText', short: zh ? '左側' : 'Left', full: zh ? '左側文字' : 'Left text', hint: zh ? '反覆次數…' : 'Repeats…' },
          { key: 'rightText', short: zh ? '右側' : 'Right', full: zh ? '右側文字' : 'Right text', hint: zh ? '跳記號…' : 'Jumps…' },
          { key: 'label', short: zh ? '標籤' : 'Label', full: zh ? '小節標籤' : 'Label', hint: zh ? '樂器、聲部…' : 'Instrument, part…' }
        ];
        const valueOf = (key: BarTextField) => sourceBar?.[key] ?? '';
        const setField = (key: BarTextField, value: string) => updateFields({ [key]: value || undefined }, `${key}:${bar.id}`);
        const activeField = fields.find(field => field.key === textField) ?? fields[0];
        const chips = quickText[textField];
        const chipPressed = (chip: string) => textField === 'annotation'
          ? Boolean(sourceBar?.annotation?.split('\n').some(line => line.trim() === chip))
          : valueOf(textField) === chip;
        const toggleChip = (chip: string) => textField === 'annotation'
          ? setField('annotation', toggleAnnotationCue(sourceBar?.annotation, chip) ?? '')
          : setField(textField, valueOf(textField) === chip ? '' : chip);
        return (
          <div className="bar-text-panel" data-text-fields-view="all" data-soft-keyboard={textTyping || undefined}
            onFocusCapture={event => { if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) setTextFieldFocused(true); }}
            onBlurCapture={event => {
              const next = event.relatedTarget;
              if (!(next instanceof HTMLInputElement || next instanceof HTMLTextAreaElement) || !event.currentTarget.contains(next)) setTextFieldFocused(false);
            }}>
            {textTyping && bar && <p data-text-target className="bar-text-target">
              <span className="bar-text-target-where">{textTargetLabel}</span>
              {textTargetChords && <span className="bar-text-target-chords" translate="no">{textTargetChords}</span>}
            </p>}
            <div className="bar-text-fields">
              {fields.map(field => {
                const value = valueOf(field.key);
                const common = {
                  id: `preview-text-${field.key}`,
                  name: field.key,
                  autoComplete: 'off',
                  spellCheck: false,
                  'aria-label': field.full,
                  placeholder: field.hint,
                  value,
                  onKeyDown: onTextKeyDown,
                  onFocus: () => setTextField(field.key),
                  onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setField(field.key, event.target.value)
                };
                return (
                  <div key={field.key} className="bar-text-field" data-field={field.key} data-active={textField === field.key || undefined}
                    data-has-value={value ? true : undefined}
                    onClick={(event) => {
                      setTextField(field.key);
                      // With the phone keyboard up, tapping another field's tag moves the typing there.
                      if (textTyping && !(event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)) {
                        event.currentTarget.querySelector<HTMLElement>('input, textarea')?.focus({ preventScroll: true });
                      }
                    }}>
                    <span className="bar-text-field-tag" aria-hidden="true">{field.short}</span>
                    {field.key === 'annotation'
                      ? <textarea {...common} rows={Math.min(3, Math.max(1, value.split('\n').length))} />
                      : <input {...common} />}
                    {value && <button type="button" className="bar-text-clear" tabIndex={-1}
                      aria-label={zh ? `清除${field.full}` : `Clear ${field.full}`}
                      onClick={(event) => { event.stopPropagation(); setTextField(field.key); setField(field.key, ''); }}>
                      <X size={14} aria-hidden="true" />
                    </button>}
                  </div>
                );
              })}
            </div>
            <div className="bar-text-suggest">
              <span className="bar-text-suggest-title">{zh ? `常用・${activeField.full}` : `Quick · ${activeField.full}`}</span>
              <div className="keyboard-quick-chips bar-text-chips" role="group" aria-label={zh ? `常用${activeField.full}` : `Quick ${activeField.full}`}>
                {chips.map(chip => (
                  <button key={chip} type="button" aria-pressed={chipPressed(chip)} onClick={() => toggleChip(chip)}>{chip}</button>
                ))}
              </div>
            </div>
            <p className="bar-text-note">{zh ? '文字套用到目前小節，由所有聲部共用。' : 'Text applies to the current bar and is shared by all voices.'}</p>
          </div>
        );
      })()}
      {!compactLandscapeKeyboard && !textTyping && tempoControls}
    </div>
  );

  const keyboardNotice = notationActionError ?? (notationMode === 'chords' && activePicker !== 'special' && mode !== 'symbols' ? multiRestActionError : null);
  const notationLabels: Record<PreviewNotationMode, string> = language === 'zh'
    ? { chords: '和弦', rhythm: '節奏', jianpu: '簡譜' }
    : { chords: 'Chords', rhythm: 'Rhythm', jianpu: 'Jianpu' };
  const compactNotationLabels: Record<PreviewNotationMode, string> = language === 'zh'
    ? notationLabels
    : { chords: 'Chord', rhythm: 'Rhy', jianpu: 'Jian' };
  const notationMeter = parseTimeSignature(effectiveBarTimeSignature);
  const rhythmBeatNumber = Math.min(
    notationMeter.beats,
    Math.floor(rhythmCursor.cursorUnit / notationMeter.beatUnits) + 1
  );
  const headerValue = notationMode === 'chords'
    ? displayedChord || (language === 'zh' ? `第 ${session.target.slotIndex + 1} 拍 · 空白` : `Beat ${session.target.slotIndex + 1} · Empty`)
    : notationMode === 'rhythm'
      ? (language === 'zh' ? `節奏 · 第 ${rhythmBeatNumber} 拍` : `Rhythm · Beat ${rhythmBeatNumber}`)
      : (language === 'zh' ? `簡譜 · 第 ${jianpuCursor.beatIndex + 1} 拍` : `Jianpu · Beat ${jianpuCursor.beatIndex + 1}`);
  const footerBeatPosition = notationMode === 'chords'
    ? session.target.slotIndex + 1
    : notationMode === 'rhythm'
      ? rhythmBeatNumber
      : jianpuCursor.beatIndex + 1;
  const footerBeatCount = notationMode === 'chords' ? beatCount : notationMeter.beats;
  const footerPositionLabel = language === 'zh' ? `第 ${footerBeatPosition} 拍` : `Beat ${footerBeatPosition}`;
  const footerPositionValue = language === 'zh' ? `共 ${footerBeatCount} 拍` : `of ${footerBeatCount}`;
  const previousLabel = mode === 'text'
    ? (language === 'zh' ? '上一小節' : 'Previous bar')
    : notationMode === 'chords'
    ? (language === 'zh' ? '上一拍' : 'Previous beat')
    : notationMode === 'rhythm'
      ? (language === 'zh' ? '上一音' : 'Previous rhythm event')
      : (language === 'zh' ? '上一音' : 'Previous note');
  const nextLabel = mode === 'text'
    ? (language === 'zh' ? '下一小節' : 'Next bar')
    : notationMode === 'chords'
    ? (language === 'zh' ? '下一拍' : 'Next beat')
    : notationMode === 'rhythm'
      ? (language === 'zh' ? '下一音' : 'Next rhythm event')
      : (language === 'zh' ? '下一音' : 'Next note');
  const visibleNotationModes = PREVIEW_NOTATION_MODES.filter(candidate => !isPickup || candidate !== 'chords');
  const headerAudition = mode !== 'text' && audition;
  const phoneAudition = deviceLayout === 'phone' && headerAudition;
  const canUseNavigationShortcuts = mode !== 'text' && !graceDraft && !(notationMode === 'chords' && subdivisionsExpanded);
  const previousShortcut = canUseNavigationShortcuts ? 'ArrowLeft' : undefined;
  const nextShortcut = canUseNavigationShortcuts ? 'ArrowRight Space' : undefined;
  const doneShortcut = !activePicker && !graceDraft && !pendingPhrase && !subdivisionsExpanded ? 'Escape' : undefined;
  const previousBeatButton = deviceLayout === 'desktop' && <button type="button" className={toolbarButtonClass} onClick={() => navigateNotation('previous')} aria-label={previousLabel} aria-keyshortcuts={previousShortcut}><ChevronLeft size={16} /></button>;
  const selectedModeIndex = mode === 'text' ? visibleNotationModes.length : Math.max(0, visibleNotationModes.indexOf(notationMode));

  const beat = session.target.slotIndex;
  const selectedOffbeat = notationMode === 'chords' && activeChordOffset !== 0 && movableHarmony(storedChord);

  function relocateSelectedChord(destBeat: number, destOffset: ChordBeatOffsetValue, focusMode: 'strip' | 'capture', swap = false) {
    if (!bar || !movableHarmony(storedChord)) return false;
    const source = { chord: storedChord, beat, offset: activeChordOffset };
    const nextBar = moveChordToBeat(bar, beatCount, source, destBeat, { targetOffset: destOffset, swap });
    if (nextBar === bar) return false;
    onApplyDraft(updateBarById(session.draftSong, session.target, () => nextBar));
    const rawChordIndex = getChordBeatSlots(nextBar, beatCount)[destBeat]?.rawChordIndex ?? null;
    setAuditionSelection(null);
    onNotationCursorChange({
      kind: 'chord',
      slotIndex: destBeat,
      rawChordIndex,
      editOffset: destOffset,
      auditionOffset: destOffset
    });
    if (focusMode === 'capture' && deviceLayout === 'desktop') {
      requestAnimationFrame(() => {
        chordCaptureRef.current?.focus({ preventScroll: true });
        chordCaptureRef.current?.select();
      });
    } else {
      requestAnimationFrame(() => panelRef.current?.querySelector<HTMLButtonElement>(
        '.chord-beat-strip button[aria-pressed="true"]'
      )?.focus({ preventScroll: true }));
    }
    return true;
  }

  function nudgeSelectedChord(direction: -1 | 1, step: 0.25 | 0.5) {
    if (!bar || !movableHarmony(storedChord)) return false;
    const rawPos = step === 0.5
      ? beat + (direction < 0
          ? (activeChordOffset > 0.5 ? 0.5 : activeChordOffset > 0 ? 0 : -0.5)
          : (activeChordOffset < 0.5 ? 0.5 : 1))
      : beat + activeChordOffset + direction * 0.25;
    if (rawPos >= 0 && rawPos < beatCount) {
      const destBeat = Math.floor(rawPos);
      return relocateSelectedChord(destBeat, (rawPos - destBeat) as ChordBeatOffsetValue, 'capture');
    }
    const neighbor = located?.section.bars[located.barIndex + direction];
    if (!neighbor?.id || isPickup) return false;
    const beats = getBeatCount(session.draftSong, neighbor);
    const position = direction < 0 ? beats + rawPos : rawPos - beatCount;
    const slotIndex = Math.floor(position);
    const offset = (position - slotIndex) as ChordBeatOffsetValue;
    const origin = { ...session.target, beat, beats: beatCount };
    const destination = { sectionId: origin.sectionId, barId: neighbor.id, beat: slotIndex, beats, offset };
    const song = transferChartChord(session.draftSong, origin, { chord: storedChord, beat, offset: activeChordOffset }, destination);
    if (song === session.draftSong) return false;
    const movedBar = findSongBar(song, destination)!.bar;
    const rawChordIndex = getChordBeatSlots(movedBar, beats)[slotIndex]?.rawChordIndex ?? null;
    onApplyDraft(song);
    setAuditionSelection(null);
    onNavigate(direction < 0 ? 'previous' : 'next', {
      kind: 'chord', slotIndex, rawChordIndex, editOffset: offset, auditionOffset: offset
    }, { bar: true });
    return true;
  }

  const offbeatMoveControls: OffbeatMoveControls | undefined = (() => {
    if (!selectedOffbeat || !bar) return undefined;
    const origin = { sectionId: session.target.sectionId, barId: session.target.barId, beat, beats: beatCount };
    const source = { chord: storedChord, beat, offset: activeChordOffset };
    const leftOutcome = inspectChartChordDrop(session.draftSong, origin, source, { ...origin, beat, offset: 0 }, { swap: true });
    const leftAvailable = leftOutcome === 'allow' || leftOutcome === 'swap';
    const leftSwap = leftOutcome === 'swap';
    const leftLabel = leftAvailable
      ? (leftSwap
          ? (language === 'zh' ? `與第 ${beat + 1} 拍互換` : `Swap with beat ${beat + 1}`)
          : (language === 'zh' ? `移到第 ${beat + 1} 拍` : `Move to beat ${beat + 1}`))
      : (language === 'zh' ? `第 ${beat + 1} 拍已有和弦或記號` : `Beat ${beat + 1} already has a chord or mark`);

    let right: OffbeatMoveControls['right'];
    if (beat + 1 < beatCount) {
      const nextBeat = beat + 1;
      const rightOutcome = inspectChartChordDrop(session.draftSong, origin, source, { ...origin, beat: nextBeat, offset: 0 }, { swap: true });
      const rightAvailable = rightOutcome === 'allow' || rightOutcome === 'swap';
      const rightSwap = rightOutcome === 'swap';
      right = {
        available: rightAvailable,
        swap: rightSwap,
        shortTarget: String(nextBeat + 1),
        label: rightSwap
          ? (language === 'zh' ? `與第 ${nextBeat + 1} 拍互換` : `Swap with beat ${nextBeat + 1}`)
          : (language === 'zh' ? `移到第 ${nextBeat + 1} 拍` : `Move to beat ${nextBeat + 1}`),
        run: () => relocateSelectedChord(nextBeat, 0, 'strip', rightSwap)
      };
    }

    return {
      left: {
        available: leftAvailable,
        swap: leftSwap,
        shortTarget: String(beat + 1),
        label: leftLabel,
        run: () => relocateSelectedChord(beat, 0, 'strip', leftSwap)
      },
      right
    };
  })();

  function selectCurrentOffbeat() {
    if (!bar || !beatSlots.length) return;
    const beat = session.target.slotIndex;
    if (canSelectOffbeat(getChordDisplaySlotOwnership(bar.chords, beatCount)[beat])) {
      selectChordPosition(beat, 0.5);
    }
  }

  function selectChordPosition(beat: number, offset: ChordBeatOffsetValue) {
    setAuditionSelection(null);
    setBassMode(false);
    setRejectedChord(null);
    setTypingDegree(false);
    setMultiRestActionError(null);
    onNotationCursorChange({kind: 'chord', slotIndex: beat, rawChordIndex: beatSlots[beat]?.rawChordIndex ?? null,
      editOffset: offset, auditionOffset: offset});
    if (deviceLayout === 'desktop') {
      chordCaptureRef.current?.focus({preventScroll: true});
      chordCaptureRef.current?.select();
    }
  }

  const footerNavigation = <>
    {wideKeyGrid && <KeyboardPopover label={language === 'zh' ? '設定' : 'Settings'} closeLabel={language === 'zh' ? '關閉設定' : 'Close settings'}>{voiceControls}{tempoControls && React.cloneElement(tempoControls, {open: true})}</KeyboardPopover>}
    {!isPickup && !voiceTarget && <NotationColorControls label={previewColorLabel} language={language} selected={selectedPreviewColor} disabled={previewColorDisabled} persistent={false} onSelect={applyPreviewColor}/>}
    <button type="button" className="inline-flex min-h-11 flex-1 items-center justify-center rounded-[15px] border border-white/80 bg-white/80 whitespace-nowrap text-xs font-semibold text-indigo-700 sm:text-sm shadow-[0_1px_0_rgba(15,23,42,0.16),0_3px_7px_rgba(15,23,42,0.10)] transition-[transform,box-shadow,background-color] duration-75 active:translate-y-px active:scale-[0.99] active:bg-white active:shadow-none" onClick={() => navigateNotation('previous')} data-beat-navigation="previous" aria-label={previousLabel} aria-keyshortcuts={previousShortcut}><ChevronLeft size={20} className="mr-1 shrink-0" />{phone && language === 'en' ? 'Prev' : previousLabel}</button>
    <div data-keyboard-beat-position className={phone ? 'sr-only' : 'flex min-w-14 flex-col items-center justify-center rounded-[15px] border border-white/40 bg-slate-300/70 px-1 text-center shadow-inner'}>
      <span className="text-[10px] font-semibold text-slate-500">{footerPositionLabel}</span>
      <span className="text-xs font-bold tabular-nums text-slate-800">{phone && bassMode && notationMode === 'chords' ? <span role="status">{language === 'zh' ? '低音輸入' : 'Bass input'}</span> : footerPositionValue}</span>
    </div>
    <button type="button" className="inline-flex min-h-11 flex-1 items-center justify-center rounded-[15px] border border-indigo-500/60 bg-indigo-700 whitespace-nowrap text-xs font-semibold text-white sm:text-sm shadow-[0_1px_0_rgba(49,46,129,0.9),0_4px_10px_rgba(79,70,229,0.28)] transition-[transform,box-shadow,background-color] duration-75 active:translate-y-px active:scale-[0.99] active:bg-indigo-700 active:shadow-none" onClick={() => navigateNotation('next')} data-beat-navigation="next" aria-label={nextLabel} aria-keyshortcuts={nextShortcut}>{phone && language === 'en' ? 'Next' : nextLabel}<ChevronRight size={20} className="ml-1 shrink-0" /></button>
    <button type="button" className="inline-flex min-w-10 items-center justify-center rounded-[15px] border border-white/40 bg-slate-300/70 text-slate-600 shadow-[0_1px_3px_rgba(15,23,42,0.10)] transition-[transform,background-color] duration-75 active:translate-y-px active:bg-slate-300" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? (language === 'zh' ? '展開鍵盤' : 'Expand keyboard') : (language === 'zh' ? '收合鍵盤' : 'Collapse keyboard')}>
      {collapsed ? <Plus size={17} /> : <ChevronDown size={17} />}
    </button>
  </>;
  const editActions = !collapsed && mode !== 'text' && !graceDraft && !(notationMode === 'chords' && subdivisionsExpanded) && (
    <KeyboardEditActions
      language={language}
      canPaste={notationMode === 'chords' ? hasCopiedBar : notationMode === 'rhythm' ? hasCopiedRhythm : hasCopiedJianpu}
      copyShortcuts={!isPickup && !voiceTarget && (notationMode !== 'chords' || canCopyChordWithShortcut) ? WORKSPACE_SHORTCUTS.copy : undefined}
      pasteShortcuts={!isPickup && !voiceTarget ? WORKSPACE_SHORTCUTS.paste : undefined}
      deleteShortcuts={notationMode === 'chords' || voiceTarget || !isBarCompletelyEmpty(sourceBar) ? 'Backspace' : undefined}
      pasteLabel={notationMode === 'chords'
        ? (language === 'zh' ? '貼上小節' : 'Paste bar')
        : (language === 'zh' ? '選擇貼上內容' : 'Choose what to paste')}
      deleteLabel={notationMode === 'chords'
        ? (language === 'zh' ? '刪除上一個和弦輸入' : 'Delete last chord input')
        : notationMode === 'rhythm'
          ? (language === 'zh' ? '刪除節奏事件' : 'Delete rhythm event')
          : (language === 'zh' ? '刪除簡譜音符' : 'Delete jianpu note')}
      onCopy={notationMode === 'chords' ? () => onStructure('copy-bar') : notationMode === 'rhythm' ? onCopyRhythm : onCopyJianpu}
      onPaste={notationMode === 'chords' ? () => onStructure('paste-bar-after') : notationMode === 'rhythm' ? onPasteRhythm : onPasteJianpu}
      onDelete={notationMode === 'chords' ? deleteLastChordInput : notationMode === 'rhythm'
        ? () => applyRhythmAction({ type: 'delete', mode: 'backspace' })
        : () => applyJianpuAction({ type: 'delete', direction: 'backward' })}
    >{phone ? footerNavigation : undefined}</KeyboardEditActions>
  );

  return (
    <KeyboardSurface docked={isDocked}
      ref={panelRef}
      tabIndex={-1}
      data-preview-bar-editor data-keyboard-refined
      data-phone-note-dock={phone || undefined}
      lang={language === 'zh' ? 'zh-Hant' : 'en'}
      data-phone-wide={phoneWide || undefined}
      data-preview-edit-ui
      data-device-layout={deviceLayout}
      data-notation-mode={notationMode}
      onKeyDownCapture={event => {
        if (!handleDurationRowShortcut(event.nativeEvent)) return;
        event.preventDefault();
        event.stopPropagation();
      }}
      onPointerDownCapture={event => { touchPress(event); keyPreview.current?.onPointerDownCapture(event); }}
      data-compact-dock={isDocked && dockMaxHeight < 240 ? '' : undefined}
      data-fixed-keyboard-height={isDocked ? 'adaptive' : undefined}
      role="dialog"
      aria-label={language === 'zh' ? '預覽快捷編輯' : 'Preview quick editor'}
      className="z-[5000] flex flex-col overflow-hidden rounded-t-[28px] border-x border-t border-white/80 bg-slate-200/95 shadow-[0_20px_60px_rgba(15,23,42,0.24)] backdrop-blur-xl"
      style={{ ...panelStyle, paddingBottom: textTyping ? '72px' : isDocked ? 'env(safe-area-inset-bottom)' : undefined }}
      onMouseDown={(event) => event.stopPropagation()}
      onTouchStart={(event) => event.stopPropagation()}
    >
      {deviceLayout === 'desktop' && <div className="flex shrink-0 items-center gap-2 border-b border-[color:var(--color-border)] px-2.5 py-1">
        {dragGrip}
        {scaleControls}
        <button type="button" className={toolbarButtonClass}
          onClick={() => setCollapsed(value => !value)}
          aria-label={collapsed ? (language === 'zh' ? '展開鍵盤' : 'Expand keyboard') : (language === 'zh' ? '收合鍵盤' : 'Collapse keyboard')}>
          {collapsed ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>}
      <header data-audition-header={headerAudition ? true : undefined} className={`flex shrink-0 items-center ${deviceLayout === 'phone' ? 'gap-1' : 'gap-1.5'} border-b border-white/70 bg-white/70 px-2.5 py-2 backdrop-blur-xl`}>
        {!headerAudition && previousBeatButton}
        <div
          data-notation-mode-segments
          style={isPickup ? { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' } : undefined}
          className="relative grid h-11 w-28 shrink-0 grid-cols-4 rounded-[13px] border border-white/80 bg-slate-300/70 p-0.5 shadow-inner min-[360px]:w-36 sm:w-44"
          role="group"
          aria-label={language === 'zh' ? '輸入法' : 'Input mode'}
        >
          <SlidingSelection data-notation-mode-indicator index={selectedModeIndex}
            count={isPickup ? visibleNotationModes.length : visibleNotationModes.length + 1}/>
          {visibleNotationModes.map((candidateMode) => {
            const selected = candidateMode === notationMode && mode !== 'text';
            return (
              <button
                key={candidateMode}
                type="button"
                aria-pressed={selected}
                className={`min-w-0 rounded-[10px] px-0.5 text-[10px] font-black leading-none transition-colors ${
                  selected
                    ? 'bg-white text-indigo-700 shadow-[0_1px_4px_rgba(15,23,42,0.14)]'
                    : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
                }`}
                onClick={() => changeNotationMode(candidateMode)}
                aria-label={selected
                  ? (language === 'zh' ? `目前${notationLabels[candidateMode]}` : `Current ${notationLabels[candidateMode]}`)
                  : (language === 'zh' ? `切換到${notationLabels[candidateMode]}` : `Switch to ${notationLabels[candidateMode]}`)}
                aria-keyshortcuts={NOTATION_MODE_SHORTCUTS[candidateMode]}
                data-shortcut-label={notationLabels[candidateMode]}
              >
                <span className="block truncate">{compactNotationLabels[candidateMode]}</span>
              </button>
            );
          })}
          {!isPickup && <button type="button" aria-label={language === 'zh' ? '文字欄位' : 'Text fields'} aria-pressed={mode === 'text'}
            onClick={openTextFields}
            aria-keyshortcuts="Alt+T"
            className={`min-w-0 rounded-[10px] px-0.5 text-[10px] font-black leading-none transition-colors ${mode === 'text'
              ? 'bg-white text-indigo-700 shadow-[0_1px_4px_rgba(15,23,42,0.14)]'
              : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'}`}>
            {language === 'zh' ? '文字' : 'Text'}
          </button>}
        </div>
        {phoneAudition && audition}
        {notationMode === 'jianpu' && mode !== 'text' && (
          <button type="button" className={toolbarButtonClass}
            aria-label={language === 'zh' ? '輸入簡譜時試聽' : 'Hear jianpu notes on entry'}
            title={language === 'zh' ? '輸入簡譜時試聽' : 'Hear jianpu notes on entry'}
            aria-pressed={auditionPreferences.jianpuEntry}
            onClick={() => auditionPreferences.setJianpuEntry(!auditionPreferences.jianpuEntry)}>
            {auditionPreferences.jianpuEntry ? <Volume2 size={17} aria-hidden /> : <VolumeX size={17} aria-hidden />}
          </button>
        )}
        {compactLandscapeKeyboard && !phone && notationMode==='chords' && <div role="group" aria-label="和弦鍵盤頁面" className="flex gap-1">{(['input','tools'] as const).map(page=><button type="button" key={page} aria-pressed={chordKeyPage===page} className={toolbarButtonClass} onClick={()=>setChordKeyPage(page)}>{page==='input'?'輸入':'功能'}</button>)}</div>}
        {headerAudition && previousBeatButton}
        {!phoneAudition && <div data-keyboard-status className={phone ? 'sr-only' : 'min-w-0 flex-1'}>
          <div className="truncate text-[11px] font-semibold text-indigo-600">{isPickup ? (language === 'zh' ? '弱起拍 · 第 0 小節' : 'Pickup · Bar 0') : section.title || (language === 'zh' ? '未命名段落' : 'Untitled section')}{bassMode && notationMode === 'chords' && <span className="ml-1" role="status">{language === 'zh' ? '低音輸入' : 'Bass input'}</span>}</div>
          {headerAudition ? audition
            : <div className="truncate text-xs font-bold text-slate-900">{headerValue}</div>}
        </div>}
        {deviceLayout === 'desktop' && <button type="button" className={toolbarButtonClass} onClick={() => navigateNotation('next')} aria-label={nextLabel} aria-keyshortcuts={nextShortcut}><ChevronRight size={16} /></button>}
        {notationMode === 'chords' && (!phone || ((!subdivisionsExpanded && mode !== 'common') || collapsed)) && subdivisionToggle}
        {deviceLayout === 'desktop' && notationMode === 'chords' && (
          <button
            type="button"
            className={toolbarButtonClass}
            onClick={() => setDesktopKeysVisible((value) => !value)}
            aria-label={desktopKeysVisible ? (language === 'zh' ? '只顯示功能鍵' : 'Show utility keys only') : (language === 'zh' ? '顯示字母數字鍵' : 'Show letter and number keys')}
            title={desktopKeysVisible ? (language === 'zh' ? '只顯示功能鍵' : 'Show utility keys only') : (language === 'zh' ? '顯示字母數字鍵' : 'Show letter and number keys')}
          >
            <Keyboard size={14} />
          </button>
        )}
        <button type="button" className={toolbarButtonClass} disabled={session.past.length === 0} onClick={onUndo} aria-label="Undo" aria-keyshortcuts={WORKSPACE_SHORTCUTS.undo} data-shortcut-label={language === 'zh' ? '撤銷' : 'Undo'}><Undo2 size={14} /></button>
        <button type="button" className={toolbarButtonClass} disabled={session.future.length === 0} onClick={onRedo} aria-label="Redo" aria-keyshortcuts={WORKSPACE_SHORTCUTS.redo} data-shortcut-label={language === 'zh' ? '重做' : 'Redo'}><Redo2 size={14} /></button>
        <button type="button" className={`${toolbarButtonClass} !text-rose-700`} onClick={onCancel} aria-label={language === 'zh' ? '取消編輯' : 'Cancel editing'}><X size={15} /></button>
        <button type="button" className={`${toolbarButtonClass} !border-indigo-500 !bg-indigo-700 !text-white hover:!bg-indigo-800`} onClick={onDone} aria-label={language === 'zh' ? '完成' : 'Done'} aria-keyshortcuts={doneShortcut} data-keyboard-done>{deviceLayout !== 'phone' && <Check size={15} />}<span className={deviceLayout === 'phone' ? undefined : 'ml-1'}>{language === 'zh' ? '完成' : 'Done'}</span></button>
      </header>

      {!phone && editActions}
      {!phone && !collapsed && notationMode === 'chords' && mode !== 'text' && !subdivisionsExpanded && beatSlots.length > 0 &&
        <ChordBeatStrip bar={bar} beats={beatCount} beat={session.target.slotIndex} offset={activeChordOffset}
          language={language} onSelect={selectChordPosition}
          offbeatMove={offbeatMoveControls}/>}

      <div ref={setAuditionFeedbackHost} className="chord-audition-feedback" />
      {isPickup && sourceSession.draftSong.pickup && <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-white/70 bg-emerald-50/80 px-3 py-2">
        <label className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
          {language === 'zh' ? '弱起長度（♩ = 1 拍）' : 'Pickup length (♩ = 1 beat)'}
          <select aria-label={language === 'zh' ? '弱起長度' : 'Pickup length'} className="min-h-8 rounded border border-emerald-200 bg-white px-2"
            value={sourceSession.draftSong.pickup.timeSignature ?? 'legacy'} onChange={event => {
              const pickup = resizePickup(sourceSession.draftSong.pickup!, sourceSession.draftSong.timeSignature, event.target.value);
              if (!pickup) return;
              onSourceApplyDraft({ ...sourceSession.draftSong, pickup });
              onNotationCursorChange(notationMode === 'rhythm' ? { kind: 'rhythm', cursorUnit: 0 } : { kind: 'jianpu', beatIndex: 0, unitIndex: 0, noteIndex: null });
            }}>
            <option value={sourceSession.draftSong.pickup.timeSignature ?? 'legacy'}>{sourceSession.draftSong.pickup.timeSignature ? `${parseTimeSignature(effectiveBarTimeSignature).barUnits / 4} ${language === 'zh' ? '拍' : 'beats'}` : (language === 'zh' ? '原有拍格' : 'Original grid')}</option>
            {[1, 2, 3, 4, 6, 8, 10, 12, 14].filter(units => units < parseTimeSignature(sourceSession.draftSong.timeSignature).barUnits).map(units => ({ units, meter: pickupTimeSignatureForUnits(units) })).filter(option => option.meter !== sourceSession.draftSong.pickup?.timeSignature).map(option => <option key={option.meter} value={option.meter}
              disabled={!resizePickup(sourceSession.draftSong.pickup!, sourceSession.draftSong.timeSignature, option.meter)}>{option.units / 4} {language === 'zh' ? '拍' : 'beats'}</option>)}
          </select>
        </label>
        <button type="button" className="ml-auto min-h-8 rounded px-2 text-xs text-rose-700 hover:bg-rose-50" onClick={() => onSourceApplyDraft({ ...sourceSession.draftSong, pickup: undefined })}>{language === 'zh' ? '移除弱起拍' : 'Remove pickup'}</button>
      </div>}
      {bar.chordKeyUnspecified && <p className="px-2 text-xs text-amber-800">{language==='zh'?'目的調未標，保留原譜級數；選擇已確認的調性後可顯示字母和弦。':'Destination key unspecified. Keep source degrees until a confirmed key is selected.'}</p>}
      {deviceLayout === 'desktop' && mode !== 'text' && !subdivisionsExpanded && notationMode === 'chords' && session.target.field === 'chords' && (
        <input
          ref={chordCaptureRef}
          data-preview-chord-capture
          type="text"
          value={composingChord ?? directChordText}
          onCompositionStart={event => {
            chordCompositionActive.current = true;
            if (chordCompositionSelection.current?.intercepted) {
              event.preventDefault();
              return;
            }
            const { selectionStart, selectionEnd, value } = event.currentTarget;
            chordCompositionSelection.current = {
              start: selectionStart ?? value.length, end: selectionEnd ?? value.length, intercepted: false
            };
            setComposingChord(event.currentTarget.value);
          }}
          onCompositionEnd={event => {
            const wasComposing = chordCompositionActive.current;
            const selection = chordCompositionSelection.current;
            chordCompositionActive.current = false;
            setComposingChord(null);
            if (selection?.intercepted) {
              restoreChordCompositionCaret(event.currentTarget, selection);
              return;
            }
            chordCompositionSelection.current = null;
            if (wasComposing && event.currentTarget.value !== directChordText) applyDirectChordText(event.currentTarget.value);
          }}
          onChange={event => {
            const inputEvent = event.nativeEvent as InputEvent;
            const composing = inputEvent.isComposing || chordCompositionActive.current;
            if (chordCompositionSelection.current?.intercepted
              && (composing || inputEvent.inputType === 'insertCompositionText' || inputEvent.inputType === 'insertFromComposition')) return;
            if (composing) setComposingChord(event.target.value);
            else if (event.target.value !== directChordText) applyDirectChordText(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229 || event.key === 'Process' || chordCompositionActive.current) {
              recoverPhysicalChordKey(event);
              return;
            }
            chordCompositionSelection.current = null;
            const meta = event.metaKey || event.ctrlKey;
            if (meta && event.key === 'Enter') {
              event.preventDefault();
              event.stopPropagation();
            } else if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              onDone();
            } else if (event.key === 'Tab' && !meta && !event.altKey && !event.nativeEvent.isComposing && !hasUnmeteredChords(bar) && !bar.chordTimingUnspecified) {
              event.preventDefault();
              event.stopPropagation();
              onNavigate(event.shiftKey ? 'previous' : 'next');
            } else if (!meta && !event.altKey && !event.nativeEvent.isComposing && event.key === '&') {
              event.preventDefault();
              event.stopPropagation();
              selectCurrentOffbeat();
            } else if (!meta && event.altKey && !event.shiftKey && switchKeyboardPage(event.code)) {
              event.preventDefault();
              event.stopPropagation();
            } else if (!meta && event.altKey && !event.nativeEvent.isComposing && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
              event.preventDefault();
              event.stopPropagation();
              nudgeSelectedChord(event.key === 'ArrowLeft' ? -1 : 1, event.shiftKey ? 0.25 : 0.5);
            } else if (!meta && event.altKey && !event.shiftKey && applyChordEndingShortcut(event.key, event.code)) {
              event.preventDefault();
              event.stopPropagation();
            } else if (!meta && !event.altKey && (!event.shiftKey || event.key === '|') && applyChordBarMarkerShortcut(event.key, event.code)) {
              event.preventDefault();
              event.stopPropagation();
            } else if (!meta && !event.altKey && !event.shiftKey && !event.nativeEvent.isComposing && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
              event.preventDefault();
              event.stopPropagation();
              onNavigate(event.key === 'ArrowLeft' ? 'previous' : 'next');
            } else if (event.shiftKey && event.key === ' ') {
              event.preventDefault();
              event.stopPropagation();
              insertBeatBefore();
            } else if (event.shiftKey && event.key === 'Enter') {
              event.preventDefault();
              event.stopPropagation();
              onStructure('insert-before');
            } else if (event.shiftKey && event.key === 'ArrowLeft') {
              event.preventDefault();
              event.stopPropagation();
              onNavigate('previous', undefined, { bar: true });
            } else if (event.shiftKey && event.key === 'ArrowRight') {
              event.preventDefault();
              event.stopPropagation();
              onNavigate('next', undefined, { bar: true });
            } else if (event.key === 'Enter') {
              event.preventDefault();
              event.stopPropagation();
              onNavigate('next', undefined, { bar: true });
            } else if (event.key === ' ') {
              event.preventDefault();
              event.stopPropagation();
              onNavigate('next');
            } else if (!meta && !event.altKey && event.key === 'Backspace' && rejectedChord === null && (canEraseChordKey || (bassMode && !chordParts.bass))
              && event.currentTarget.selectionStart === event.currentTarget.selectionEnd
              && event.currentTarget.selectionEnd === event.currentTarget.value.length) {
              event.preventDefault();
              event.stopPropagation();
              deleteLastChordInput();
            } else if (event.key === 'Backspace' && !directChordText) {
              event.preventDefault();
              event.stopPropagation();
              if (activeChordOffset !== 0) selectChordPosition(session.target.slotIndex, 0);
              else onNavigate('previous');
            }
          }}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          lang="en"
          aria-keyshortcuts="Tab Shift+Tab Enter &amp; Alt+ArrowLeft Alt+ArrowRight"
          tabIndex={-1}
          className="pointer-events-none fixed left-0 top-0 h-px w-px opacity-0"
          aria-label={language === 'zh' ? '和弦直接輸入' : 'Direct chord input'}
        />
      )}

      <KeyboardKeyPreview ref={keyPreview} enabled={present && deviceLayout !== 'desktop'}/>
      {!phone && <KeyboardNotice message={keyboardNotice} anchorRef={panelRef}/>}
      {phoneWide && !collapsed && mode !== 'text' && <div className="phone-keyboard-side-tools">
        {notationMode === 'chords' && mode === 'common' && suggestionKeys}
        {voiceControls}
        {notationMode === 'rhythm' && rhythmQuickControls}
        {tempoControls}
      </div>}
      <div data-keyboard-disclosure data-keyboard-scroll-body data-collapsed={collapsed ? "true" : "false"} className="min-h-0 shrink-0">
        <AnimatedDisclosure open={!collapsed} resize><div data-keyboard-content>
          {pendingPhrase && <div className="flex items-center justify-center gap-2 text-xs" data-phrase-pending>
            <span role="status">{language === 'zh' ? '選尾音後按「收線」。' : 'Select the last note, then choose End arc.'}</span>
            <button type="button" className="ui-press underline" onClick={() => { setPhraseStart(null); setNotationActionError(null); }}
              aria-keyshortcuts={!activePicker && !graceDraft ? 'Escape' : undefined}>
              {language === 'zh' ? '取消連線' : 'Cancel phrase'}
            </button>
          </div>}
          {phone && keyboardNotice && <div role="status" data-keyboard-feedback className="bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900">{keyboardNotice}</div>}
          {keyboardContent}
        </div></AnimatedDisclosure>
      </div>
      {deviceLayout === 'desktop' && !isPickup && !voiceTarget && <NotationColorControls label={previewColorLabel} language={language} selected={selectedPreviewColor} disabled={previewColorDisabled} persistent onSelect={applyPreviewColor}/>}

      {deviceLayout !== 'desktop' && !textTyping && (
        <footer data-phone-key-row={phone || undefined} data-audition-footer={phoneAudition ? true : undefined} className="relative flex shrink-0 items-stretch gap-2 border-t border-white/70 bg-slate-200/90 px-2.5 py-2">
          {phone && editActions ? editActions : footerNavigation}
        </footer>
      )}
    </KeyboardSurface>
  );
};

export default PreviewBarEditor;
