import { applySongVersionText, getSongVersionText as getVersionValue } from '../lib/songCredits';
import { shouldShowSongMap } from '../lib/songMap';
import { AnimatedDisclosure } from './ui/InteractionMotion';
import SlidingSelection from './ui/SlidingSelection';
import { useContentSwitchMotion } from '../hooks/useContentSwitchMotion';
import React from 'react';
import './SongMetadataPanel.css';
import { AppLanguage, BarNumberMode, Key, SetlistDisplayMode, Song, SongReference, SongReferenceKind } from '../types';
import { getUiCopy } from '../constants/i18n';
import KeyPicker from './KeyPicker';
import CapoPicker from './CapoPicker';
import { CompactSegmentedControl, CompactToggleSwitch } from './SetlistCompactControls';
import { parseYouTubeVideoId } from '../utils/referenceUtils';
import { formatInitialCaps } from '../utils/textUtils';
import { estimateTapTempo, getRecentTapTimes, resolveTapTempoDisplayBpm, type TapTempoLockState } from '../utils/tapTempoUtils';
import { formatTempoBpm, isValidTempoDraft, normalizeTempoBpm, sanitizeTempoInput } from '../utils/tempoUtils';
import type { PreviewEditorDeviceLayout } from '../lib/previewEditorLayout';

type PreviewMetadataFocusField = 'title' | 'credits' | 'key' | 'tempo' | 'timeSignature' | 'capo' | 'groove';

interface SongMetadataPanelProps {
  song: Song & { id?: string };
  language: AppLanguage;
  onChange: (song: Song) => void;
  metadataSuggestions?: {
    versions: string[];
    translators: string[];
  };
  title?: string;
  keyValue?: Key;
  capoValue?: number;
  onKeyChange?: (key: Key) => void;
  onCapoChange?: (capo: number) => void;
  displayMode?: SetlistDisplayMode;
  onDisplayModeChange?: (mode: SetlistDisplayMode) => void;
  // Song-library context: provide a jianpu *input* setting (固定/首調) in place of
  // the display-mode control (which lives in the top-right toolbar there), and hide
  // the Capo field (also available top-right). Absent for setlist instance settings.
  jianpuInputAbsolute?: boolean;
  onJianpuInputAbsoluteChange?: (value: boolean) => void;
  showReferenceFields?: boolean;
  variant?: 'default' | 'preview-header';
  presentation?: 'embedded' | 'popover';
  deviceLayout?: PreviewEditorDeviceLayout;
  initialFocusField?: PreviewMetadataFocusField;
  initialAdvancedOpen?: boolean;
  canEditKey?: boolean;
  canChangeMapVisibility?: boolean;
}

const DISPLAY_MODE_OPTIONS: SetlistDisplayMode[] = [
  'nashville-number-system',
  'chord-fixed-key',
  'chord-movable-key'
];
const BAR_NUMBER_OPTIONS: BarNumberMode[] = ['none', 'line-start', 'all'];
type MetadataLayoutMode = 'stacked' | 'compact' | 'wide';

const formatMetadataText = formatInitialCaps;

const splitTimeSignatureInput = (value?: string) => {
  const trimmed = value?.trim() ?? '';
  if (!trimmed) {
    return { numerator: '', denominator: '' };
  }

  const [numerator = '', denominator = ''] = trimmed.split('/');
  return {
    numerator: numerator.replace(/\D+/g, ''),
    denominator: denominator.replace(/\D+/g, '')
  };
};

const buildTimeSignatureInput = (numeratorInput: string, denominatorInput: string) => {
  const numerator = numeratorInput.replace(/\D+/g, '').slice(0, 2);
  const denominator = denominatorInput.replace(/\D+/g, '').slice(0, 2);
  if (!numerator && !denominator) {
    return '';
  }
  if (!numerator || !denominator) {
    return `${numerator}/${denominator}`;
  }
  return `${numerator}/${denominator}`;
};

const getMetadataLayoutMode = (width: number): MetadataLayoutMode => {
  if (width < 480) return 'stacked';
  if (width < 820) return 'compact';
  return 'wide';
};

interface TapTempoButtonProps {
  language: AppLanguage;
  onApply: (bpm: number) => void;
  onActivate?: () => void;
}

interface TapTempoButtonHandle {
  tap: (eventTimeStamp?: number) => void;
  release: () => void;
}

const TAP_RESET_AFTER_MS = 2500;
const TAP_MAX_SAMPLES = 12;
const TAP_APPLY_IDLE_MS = 1400;
const REFERENCE_TAP_SHORTCUT = 'T';
const REFERENCE_BPM_TAP_COMMIT_DELAY_MS = 1400;
const REFERENCE_BPM_INPUT_COMMIT_DELAY_MS = 300;

const getTapTimestamp = (eventTimeStamp?: number): number => {
  const now = performance.now();
  if (typeof eventTimeStamp !== 'number' || eventTimeStamp <= 0) {
    return now;
  }

  return Math.abs(eventTimeStamp - now) < 60000 ? eventTimeStamp : now;
};

const getReferenceBpmDrafts = (song: Song): Record<SongReferenceKind, string> => ({
  band: formatTempoBpm(song.references?.band?.bpm),
  vocal: formatTempoBpm(song.references?.vocal?.bpm)
});

const isEditableKeyboardTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return target.isContentEditable
    || target.tagName === 'INPUT'
    || target.tagName === 'TEXTAREA'
    || target.tagName === 'SELECT';
};

const TapTempoButton = React.forwardRef<TapTempoButtonHandle, TapTempoButtonProps>(({ language, onApply, onActivate }, ref) => {
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const tapTimesRef = React.useRef<number[]>([]);
  const detectedBpmRef = React.useRef<number | null>(null);
  const detectedPreciseBpmRef = React.useRef<number | null>(null);
  const tapLockStateRef = React.useRef<TapTempoLockState>({ lockedBpm: null, recentPreciseBpms: [] });
  const displayedBpmRef = React.useRef<number | null>(null);
  const applyTimeoutRef = React.useRef<number | null>(null);
  const displayFrameRef = React.useRef<number | null>(null);
  const onApplyRef = React.useRef(onApply);
  const [displayedBpm, setDisplayedBpm] = React.useState<number | null>(null);

  React.useEffect(() => {
    onApplyRef.current = onApply;
  }, [onApply]);

  React.useEffect(() => () => {
    if (applyTimeoutRef.current !== null) {
      window.clearTimeout(applyTimeoutRef.current);
    }
    if (displayFrameRef.current !== null) {
      window.cancelAnimationFrame(displayFrameRef.current);
    }
  }, []);

  const updateDisplayedBpm = React.useCallback((bpm: number | null) => {
    if (displayedBpmRef.current === bpm) {
      return;
    }

    displayedBpmRef.current = bpm;
    if (displayFrameRef.current !== null) {
      window.cancelAnimationFrame(displayFrameRef.current);
    }

    displayFrameRef.current = window.requestAnimationFrame(() => {
      setDisplayedBpm(displayedBpmRef.current);
      displayFrameRef.current = null;
    });
  }, []);

  const handleTap = React.useCallback((eventTimeStamp?: number) => {
    const now = getTapTimestamp(eventTimeStamp);
    buttonRef.current?.setAttribute('data-control-pressed', 'true');

    const nextTaps = getRecentTapTimes(tapTimesRef.current, now, {
      resetAfterMs: TAP_RESET_AFTER_MS,
      maxSamples: TAP_MAX_SAMPLES
    });
    tapTimesRef.current = nextTaps;

    const nextEstimate = estimateTapTempo(nextTaps, detectedPreciseBpmRef.current);
    if (nextEstimate === null) {
      detectedBpmRef.current = null;
      detectedPreciseBpmRef.current = null;
      tapLockStateRef.current = { lockedBpm: null, recentPreciseBpms: [] };
      updateDisplayedBpm(null);
      return;
    }

    detectedPreciseBpmRef.current = nextEstimate.preciseBpm;
    const resolvedDisplay = resolveTapTempoDisplayBpm(nextEstimate, tapLockStateRef.current);
    tapLockStateRef.current = resolvedDisplay.state;
    if (resolvedDisplay.bpm !== detectedBpmRef.current) {
      detectedBpmRef.current = resolvedDisplay.bpm;
      updateDisplayedBpm(resolvedDisplay.bpm);
    }

    if (applyTimeoutRef.current !== null) {
      window.clearTimeout(applyTimeoutRef.current);
    }

    applyTimeoutRef.current = window.setTimeout(() => {
      if (detectedBpmRef.current !== null) {
        onApplyRef.current(detectedBpmRef.current);
      }
      applyTimeoutRef.current = null;
    }, TAP_APPLY_IDLE_MS);
  }, [updateDisplayedBpm]);

  const release = React.useCallback(() => {
    buttonRef.current?.removeAttribute('data-control-pressed');
  }, []);
  React.useEffect(() => {
    window.addEventListener('blur', release);
    return () => window.removeEventListener('blur', release);
  }, [release]);
  React.useImperativeHandle(ref, () => ({ tap: handleTap, release }), [handleTap, release]);

  return (
    <button
      ref={buttonRef}
      type="button"
      onPointerDown={(event) => {
        if (event.button !== 0 || event.isPrimary === false) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture?.(event.pointerId);
        onActivate?.();
        handleTap(event.timeStamp);
      }}
      onKeyDown={(event) => {
        if (event.repeat || (event.key !== 'Enter' && event.key !== ' ')) {
          return;
        }

        event.preventDefault();
        onActivate?.();
        handleTap(event.timeStamp);
      }}
      onKeyUp={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); release(); } }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onBlur={release}
      onContextMenu={event => event.preventDefault()}
      onFocus={onActivate}
      className="reference-tap inline-flex h-7 w-full min-w-[4.5rem] items-center justify-center rounded-lg border border-gray-300 bg-white px-2 text-[11px] font-bold tabular-nums text-gray-600"
      aria-keyshortcuts={REFERENCE_TAP_SHORTCUT}
      data-shortcut-label={language === 'zh' ? '點按測速' : 'Tap tempo'}
      aria-description={language === 'zh' ? '先選取這個按鈕，再跟著音樂打拍，自動套用 BPM。' : 'Focus this button, then tap with the music to apply BPM.'}
      data-shortcut-details
    >
      {displayedBpm ?? 'TAP'}
    </button>
  );
});

TapTempoButton.displayName = 'TapTempoButton';

const SongMetadataPanel: React.FC<SongMetadataPanelProps> = ({
  song,
  language,
  onChange,
  metadataSuggestions,
  title,
  keyValue,
  capoValue,
  onKeyChange,
  onCapoChange,
  displayMode,
  onDisplayModeChange,
  jianpuInputAbsolute,
  onJianpuInputAbsoluteChange,
  showReferenceFields = true,
  variant = 'default',
  presentation = 'embedded',
  deviceLayout = 'desktop',
  initialFocusField,
  initialAdvancedOpen = false,
  canChangeMapVisibility = true,
  canEditKey = true
}) => {
  const copy = getUiCopy(language);
  const panelRef = React.useRef<HTMLElement>(null);
  const metadataInputId = React.useId();
  const versionOrigin = React.useRef<Song | null>(null);
  const translatorOrigin = React.useRef<string | null>(null);
  const [tempoDraft, setTempoDraft] = React.useState(formatTempoBpm(song.tempo));
  const [referenceBpmDrafts, setReferenceBpmDrafts] = React.useState<Record<SongReferenceKind, string>>(() => getReferenceBpmDrafts(song));
  const [activeReferenceTapKind, setActiveReferenceTapKind] = React.useState<SongReferenceKind>('band');
  const [layoutMode, setLayoutMode] = React.useState<MetadataLayoutMode>('wide');
  // Keep only the core fields visible by default; everything else lives in a
  // collapsible "advanced" block so the panel stays compact on small laptops.
  const [isAdvancedOpen, setIsAdvancedOpen] = React.useState(initialAdvancedOpen);
  const [activeSection, setActiveSection] = React.useState<'details' | 'layout' | 'references'>('details');
  const tabContentRef = React.useRef<HTMLDivElement>(null);
  useContentSwitchMotion(tabContentRef, activeSection, deviceLayout === 'phone' || presentation === 'popover');
  const selectSection = (section: 'details' | 'layout' | 'references') => {
    const scroller = panelRef.current?.closest<HTMLElement>('[data-preview-metadata-scroll], [data-mobile-metadata-scroll]');
    if (scroller) scroller.scrollTop = 0;
    setActiveSection(section);
  };
  const bandTapButtonRef = React.useRef<TapTempoButtonHandle>(null);
  const vocalTapButtonRef = React.useRef<TapTempoButtonHandle>(null);
  const referenceBpmCommitTimeoutsRef = React.useRef<Record<SongReferenceKind, number | null>>({
    band: null,
    vocal: null
  });
  const timeSignatureParts = splitTimeSignatureInput(song.timeSignature);
  const resolvedKey = keyValue ?? song.originalKey;
  const resolvedCapo = capoValue ?? (song.capo ?? 0);
  const shuffleEnabled = song.shuffle ?? song.groove?.trim().toLowerCase() === 'shuffle';
  const isPreviewHeader = variant === 'preview-header';
  const isPhoneLayout = deviceLayout === 'phone';
  const isTouchOptimized = isPhoneLayout || (isPreviewHeader && deviceLayout !== 'desktop');
  const isWideLayout = layoutMode === 'wide';
  const isStackedLayout = layoutMode === 'stacked';
  const segmentedSize = isStackedLayout ? 'sm' : 'xs';
  const toggleSize = isStackedLayout ? 'sm' : 'xs';
  const labelClassName = isPhoneLayout
    ? 'mb-2 block text-xs font-semibold text-gray-500'
    : 'mb-1 block text-[11px] font-semibold text-gray-500';
  const controlLabelClassName = isPhoneLayout ? labelClassName : 'mb-1 block text-[10px] font-semibold text-gray-500';
  const fieldHeightClassName = isTouchOptimized ? 'h-11' : isPreviewHeader ? 'h-10' : 'h-7';
  const fieldClassName = `${fieldHeightClassName} w-full ${isPhoneLayout ? 'rounded-xl border border-gray-200 bg-gray-50/70 px-3 text-base' : isTouchOptimized ? 'rounded-lg border border-gray-300 bg-white px-2.5 text-base sm:text-[13px]' : 'rounded-lg border border-gray-300 bg-white px-2.5 text-[13px]'} font-medium text-gray-800 outline-none transition-colors focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500`;
  const controlFieldClassName = 'h-7 w-full rounded-lg border border-gray-300 bg-white px-2 text-[12px] font-medium text-gray-700 outline-none transition-colors focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500';

  React.useEffect(() => {
    const node = panelRef.current;
    if (!node) return;

    const updateLayoutMode = () => {
      const width = node.clientWidth || node.getBoundingClientRect().width || 0;
      setLayoutMode((current) => {
        const nextMode = getMetadataLayoutMode(width);
        return current === nextMode ? current : nextMode;
      });
    };

    const observer = new ResizeObserver(() => {
      window.requestAnimationFrame(updateLayoutMode);
    });

    observer.observe(node);
    updateLayoutMode();

    return () => {
      observer.disconnect();
    };
  }, []);

  React.useEffect(() => {
    if (!isPreviewHeader || !initialFocusField) {
      return;
    }

    const focusField = () => {
      const field = panelRef.current?.querySelector<HTMLElement>(`[data-song-metadata-field="${initialFocusField}"]`);
      const control = field?.querySelector<HTMLElement>('input:not([type="hidden"]), button, select, textarea');
      if (!control) return;
      control.focus({ preventScroll: true });
      if (control instanceof HTMLInputElement && control.type !== 'checkbox') {
        control.select();
      }
      if (typeof field.scrollIntoView === 'function') {
        field.scrollIntoView({ block: 'nearest' });
      }
    };

    focusField();
    const frameId = window.requestAnimationFrame(focusField);
    const timeoutId = window.setTimeout(focusField, 80);
    return () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(timeoutId);
    };
  }, [initialFocusField, isPreviewHeader]);

  React.useEffect(() => {
    setTempoDraft(formatTempoBpm(song.tempo));
  }, [song.tempo]);

  React.useEffect(() => {
    setReferenceBpmDrafts(getReferenceBpmDrafts(song));
  }, [song.id, song.references?.band?.bpm, song.references?.vocal?.bpm]);

  React.useEffect(() => () => {
    (['band', 'vocal'] as SongReferenceKind[]).forEach((kind) => {
      const timeout = referenceBpmCommitTimeoutsRef.current[kind];
      if (timeout !== null) {
        window.clearTimeout(timeout);
      }
    });
  }, []);

  React.useEffect(() => {
    if (!showReferenceFields) {
      return;
    }

    const handleReferenceTapKeyDown = (event: KeyboardEvent) => {
      if (
        event.key.toUpperCase() !== REFERENCE_TAP_SHORTCUT
        || event.repeat
        || event.metaKey
        || event.ctrlKey
        || event.altKey
        || isEditableKeyboardTarget(event.target)
      ) {
        return;
      }

      const activeTapButton = activeReferenceTapKind === 'vocal'
        ? vocalTapButtonRef.current
        : bandTapButtonRef.current;
      const fallbackTapButton = activeReferenceTapKind === 'vocal'
        ? bandTapButtonRef.current
        : vocalTapButtonRef.current;
      const tapButton = activeTapButton ?? fallbackTapButton;
      if (!tapButton) {
        return;
      }

      event.preventDefault();
      tapButton.tap(event.timeStamp);
    };

    const releaseReferenceTap = (event: KeyboardEvent) => {
      if (event.key.toUpperCase() !== REFERENCE_TAP_SHORTCUT) return;
      bandTapButtonRef.current?.release();
      vocalTapButtonRef.current?.release();
    };
    window.addEventListener('keydown', handleReferenceTapKeyDown);
    window.addEventListener('keyup', releaseReferenceTap);
    return () => {
      window.removeEventListener('keydown', handleReferenceTapKeyDown);
      window.removeEventListener('keyup', releaseReferenceTap);
    };
  }, [activeReferenceTapKind, showReferenceFields]);

  const commitTempoDraft = React.useCallback(() => {
    if (!isValidTempoDraft(tempoDraft)) return;
    const parsedTempo = normalizeTempoBpm(tempoDraft);
    setTempoDraft(formatTempoBpm(parsedTempo));
    onChange({
      ...song,
      tempo: parsedTempo
    });
  }, [onChange, song, tempoDraft]);

  const updateField = <K extends keyof Song>(field: K, value: Song[K]) => {
    onChange({ ...song, [field]: value });
  };

  const updateReference = (kind: SongReferenceKind, updates: Partial<SongReference>) => {
    const currentReferences = song.references ?? {};
    const currentReference = currentReferences[kind] ?? {};
    const nextReference = { ...currentReference, ...updates };
    const cleanReference: SongReference = {};

    if (nextReference.url?.trim()) {
      cleanReference.url = nextReference.url;
    }

    if (nextReference.key) {
      cleanReference.key = nextReference.key;
    }

    if (typeof nextReference.bpm === 'number') {
      cleanReference.bpm = nextReference.bpm;
    }

    const nextReferences = { ...currentReferences };
    if (cleanReference.url || cleanReference.key || typeof cleanReference.bpm === 'number') {
      nextReferences[kind] = cleanReference;
    } else {
      delete nextReferences[kind];
    }

    onChange({
      ...song,
      references: nextReferences.band || nextReferences.vocal ? nextReferences : undefined
    });
  };

  const commitReferenceBpmDraft = (kind: SongReferenceKind, draft: string) => {
    const currentTimeout = referenceBpmCommitTimeoutsRef.current[kind];
    if (currentTimeout !== null) {
      window.clearTimeout(currentTimeout);
      referenceBpmCommitTimeoutsRef.current[kind] = null;
    }

    if (!isValidTempoDraft(draft)) return;
    const nextBpm = normalizeTempoBpm(draft);
    const nextDraft = formatTempoBpm(nextBpm);
    setReferenceBpmDrafts((current) => (
      current[kind] === nextDraft ? current : { ...current, [kind]: nextDraft }
    ));
    updateReference(kind, { bpm: nextBpm });
  };

  const scheduleReferenceBpmCommit = (kind: SongReferenceKind, draft: string, delay: number) => {
    const currentTimeout = referenceBpmCommitTimeoutsRef.current[kind];
    if (currentTimeout !== null) {
      window.clearTimeout(currentTimeout);
    }

    referenceBpmCommitTimeoutsRef.current[kind] = window.setTimeout(() => {
      commitReferenceBpmDraft(kind, draft);
      referenceBpmCommitTimeoutsRef.current[kind] = null;
    }, delay);
  };

  const updateReferenceBpmDraft = (kind: SongReferenceKind, draft: string, delay: number) => {
    const nextDraft = sanitizeTempoInput(draft);
    setReferenceBpmDrafts((current) => (
      current[kind] === nextDraft ? current : { ...current, [kind]: nextDraft }
    ));
    scheduleReferenceBpmCommit(kind, nextDraft, delay);
  };

  const renderReferenceEditor = (kind: SongReferenceKind) => {
    const reference = song.references?.[kind] ?? {};
    const bpmDraft = referenceBpmDrafts[kind] ?? '';
    const url = reference.url ?? '';
    const videoId = parseYouTubeVideoId(url);
    const hasInvalidUrl = url.trim().length > 0 && !videoId;
    const label = language === 'zh'
      ? kind === 'band' ? '樂團版本' : '歌手版本'
      : kind === 'band' ? 'Band Version' : 'Vocal Version';

    return (
      <div role="group" aria-label={label} className="grid grid-cols-12 items-center gap-1.5">
        <div className="col-span-12 flex min-w-0 items-center gap-1.5 sm:col-span-12 lg:col-span-2">
          <div className="min-w-0 truncate text-[11px] font-bold text-gray-600">{label}</div>
          {hasInvalidUrl ? (
            <span className="shrink-0 rounded-full bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 ring-1 ring-rose-100">
              {language === 'zh' ? '無效' : 'Invalid'}
            </span>
          ) : videoId ? (
            <span className="shrink-0 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-100">
              YouTube
            </span>
          ) : null}
        </div>

        <div className="col-span-12 grid grid-cols-12 gap-1.5 lg:col-span-10">
          <input
            type="url"
            value={url}
            onChange={(event) => updateReference(kind, { url: event.target.value })}
            placeholder={language === 'zh' ? '貼上 YouTube 連結' : 'Paste YouTube URL'}
            className="col-span-12 h-7 min-w-0 rounded-lg border border-gray-300 bg-white px-2 text-[12px] font-medium text-gray-700 outline-none transition-colors focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 sm:col-span-6 xl:col-span-7"
          />

          <div className="col-span-4 sm:col-span-2">
            <KeyPicker
              value={reference.key ?? null}
              onChange={(key) => updateReference(kind, { key: key ?? undefined })}
              label={language === 'zh' ? 'Reference 調性' : 'Reference Key'}
              originalKey={song.originalKey}
              clearLabel={language === 'zh' ? '清除' : 'Clear'}
              align="left"
              triggerDensity="compact"
              buttonClassName="h-7 w-full min-w-0 rounded-lg px-2"
              valueTextClassName="text-[12px]"
              metaTextClassName="hidden"
              triggerIconSize={13}
            />
          </div>

          <input
            type="text"
            inputMode="decimal"
            pattern="[0-9]*[.]?[0-9]{0,2}"
            min={20}
            max={400}
            step={0.01}
            value={bpmDraft}
            aria-invalid={!isValidTempoDraft(bpmDraft) || undefined}
            title={language === 'zh' ? '請輸入單一速度，20–400 BPM' : 'Enter one tempo, 20–400 BPM'}
            onChange={(event) => {
              updateReferenceBpmDraft(kind, event.target.value, REFERENCE_BPM_INPUT_COMMIT_DELAY_MS);
            }}
            onBlur={() => commitReferenceBpmDraft(kind, referenceBpmDrafts[kind] ?? '')}
            placeholder="BPM"
            className="col-span-4 h-7 min-w-[4.75rem] rounded-lg border border-gray-300 bg-white px-2 text-[12px] font-medium text-gray-700 outline-none transition-colors focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 sm:col-span-2 xl:col-span-1"
          />

          <div className="col-span-4 sm:col-span-2">
            <TapTempoButton
              ref={kind === 'band' ? bandTapButtonRef : vocalTapButtonRef}
              language={language}
              onActivate={() => setActiveReferenceTapKind((current) => current === kind ? current : kind)}
              onApply={(bpm) => updateReferenceBpmDraft(kind, String(bpm), REFERENCE_BPM_TAP_COMMIT_DELAY_MS)}
            />
          </div>
        </div>
      </div>
    );
  };

  const displayModeOptions = DISPLAY_MODE_OPTIONS.map((mode) => ({
    value: mode,
    label: language === 'zh'
      ? (
          mode === 'nashville-number-system'
            ? '級數'
            : mode === 'chord-fixed-key'
              ? '固定'
              : '首調'
        )
      : isWideLayout
        ? (
            mode === 'nashville-number-system'
              ? 'Nashville'
              : mode === 'chord-fixed-key'
                ? 'Fixed'
                : 'Movable'
          )
        : (
            mode === 'nashville-number-system'
              ? 'NNS'
              : mode === 'chord-fixed-key'
                ? 'Fixed'
                : 'Move'
          )
  }));

  const barNumberOptions = BAR_NUMBER_OPTIONS.map((mode) => ({
    value: mode,
    label: language === 'zh'
      ? (
          mode === 'none'
            ? '不顯示'
            : mode === 'line-start'
              ? '行首'
              : '每小節'
        )
      : (
          mode === 'none'
            ? 'Off'
            : mode === 'line-start'
              ? 'Line'
              : 'All'
        )
  }));

  const titleField = (
    <div data-song-metadata-field="title">
      <label htmlFor={`${metadataInputId}-title`} className={labelClassName}>{isPhoneLayout && language === 'zh' ? '歌名' : copy.editor.title}</label>
      <input id={`${metadataInputId}-title`}
        type="text"
        value={song.title}
        onChange={(event) => updateField('title', event.target.value)}
        onBlur={(event) => {
          const formattedTitle = formatMetadataText(event.target.value);
          if (formattedTitle !== song.title) {
            updateField('title', formattedTitle);
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.currentTarget.blur();
          }
        }}
        className={`${fieldClassName} font-semibold ${isPhoneLayout ? '!h-12 !text-lg' : ''}`}
      />
    </div>
  );

  const keyField = (
    <div data-song-metadata-field="key">
      <label className={labelClassName}>{copy.key}</label>
      <KeyPicker
        value={resolvedKey}
        disabled={!canEditKey}
        onChange={(key) => {
          if (!key) {
            return;
          }

          if (onKeyChange) {
            onKeyChange(key);
            return;
          }

          updateField('originalKey', key);
        }}
        label={copy.key}
        originalKey={song.originalKey}
        panelMetaText={song.originalKey === resolvedKey ? copy.original : song.originalKey}
        align="left"
        triggerDensity="compact"
        autoOpen={isPreviewHeader && initialFocusField === 'key'}
        touchOptimized={isTouchOptimized}
        buttonClassName={`${isTouchOptimized ? '!h-11' : isPreviewHeader ? '!h-10' : 'h-7'} w-full min-w-0 rounded-lg px-2.5 ${isPhoneLayout ? '!rounded-xl !border-[color:var(--color-border)] !bg-[color:var(--color-surface-muted)]' : ''}`}
        valueTextClassName={isPhoneLayout ? 'text-base' : 'text-[13px]'}
        metaTextClassName={isWideLayout ? '' : 'hidden'}
        triggerIconSize={14}
      />
      <label className={`${isPhoneLayout ? 'mt-1.5 min-h-8 text-xs' : 'mt-1 text-[10px]'} flex items-center gap-1.5 text-gray-500`}>
        <input className="accent-indigo-600" type="checkbox" disabled={!canEditKey} checked={song.originalKeyUnspecified === true} onChange={event => updateField('originalKeyUnspecified', event.target.checked || undefined)} />
        {language === 'zh' ? '原調未定' : 'Original key unconfirmed'}
      </label>
    </div>
  );

  const capoField = (
    <div data-song-metadata-field="capo">
      <label className={labelClassName}>Capo</label>
      <CapoPicker
        value={resolvedCapo}
        currentKey={resolvedKey}
        onChange={(capo) => {
          if (onCapoChange) {
            onCapoChange(capo);
            return;
          }

          updateField('capo', capo);
        }}
        label="Capo"
        align="left"
        triggerDensity="compact"
        autoOpen={isPreviewHeader && initialFocusField === 'capo'}
        touchOptimized={isTouchOptimized}
        buttonClassName={`${isTouchOptimized ? '!h-11' : isPreviewHeader ? '!h-10' : 'h-7'} w-full min-w-0 rounded-lg px-2.5 ${isPhoneLayout ? '!rounded-xl !border-[color:var(--color-border)] !bg-[color:var(--color-surface-muted)]' : ''}`}
        valueTextClassName={isPhoneLayout ? 'text-base' : 'text-[13px]'}
        showPlayKey={isWideLayout}
        triggerIconSize={14}
      />
    </div>
  );

  const tempoField = (
    <div data-song-metadata-field="tempo">
      <label htmlFor={`${metadataInputId}-tempo`} className={labelClassName}>{copy.editor.tempo}</label>
      <input id={`${metadataInputId}-tempo`}
        type="text"
        inputMode="decimal"
        pattern="[0-9]*[.]?[0-9]{0,2}"
        min={20}
        max={400}
        step={0.01}
        value={tempoDraft}
        aria-invalid={!isValidTempoDraft(tempoDraft) || undefined}
        title={language === 'zh' ? '請輸入單一速度，20–400 BPM' : 'Enter one tempo, 20–400 BPM'}
        onChange={(event) => setTempoDraft(sanitizeTempoInput(event.target.value))}
        onBlur={commitTempoDraft}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            commitTempoDraft();
            event.currentTarget.blur();
          }
        }}
        className={fieldClassName}
      />
      {!isValidTempoDraft(tempoDraft) && <p role="status" className="mt-1 text-xs text-rose-600">{language === 'zh' ? '請輸入單一速度，20–400 BPM' : 'Enter one tempo, 20–400 BPM'}</p>}
    </div>
  );

  const timeField = (
    <div data-song-metadata-field="timeSignature">
      <label className={labelClassName}>{copy.editor.timeSignature}</label>
      <div className={`flex min-w-0 items-center ${isPhoneLayout ? 'rounded-xl border border-gray-200 bg-gray-50/70' : 'rounded-lg border border-gray-300 bg-white'} px-2 ${fieldHeightClassName}`}>
        <input
          type="text"
          inputMode="numeric"
          value={song.timeSignatureUnspecified ? '' : timeSignatureParts.numerator}
          disabled={song.timeSignatureUnspecified}
          onChange={(event) => updateField('timeSignature', buildTimeSignatureInput(event.target.value, timeSignatureParts.denominator))}
          aria-label={language === 'zh' ? '每小節拍數' : 'Beats per bar'}
          placeholder={song.timeSignatureUnspecified ? '?' : '4'}
          className={`h-full min-w-0 w-full border-0 bg-transparent px-1 text-center ${isPhoneLayout ? 'text-base' : 'text-[13px]'} font-semibold text-gray-800 outline-none focus:ring-0`}
        />
        <span className="px-0.5 text-sm font-semibold text-gray-400">/</span>
        <input
          type="text"
          inputMode="numeric"
          value={song.timeSignatureUnspecified ? '' : timeSignatureParts.denominator}
          disabled={song.timeSignatureUnspecified}
          onChange={(event) => updateField('timeSignature', buildTimeSignatureInput(timeSignatureParts.numerator, event.target.value))}
          aria-label={language === 'zh' ? '拍號分母' : 'Beat unit'}
          placeholder={song.timeSignatureUnspecified ? '?' : '4'}
          className={`h-full min-w-0 w-full border-0 bg-transparent px-1 text-center ${isPhoneLayout ? 'text-base' : 'text-[13px]'} font-semibold text-gray-800 outline-none focus:ring-0`}
        />
      </div>
      <label className={`${isPhoneLayout ? 'mt-1.5 min-h-8 text-xs' : 'mt-1 text-[11px]'} flex items-center gap-1.5 text-slate-500`}>
        <input className="accent-indigo-600" type="checkbox" checked={song.timeSignatureUnspecified === true} onChange={event => updateField('timeSignatureUnspecified', event.target.checked || undefined)} />
        {language === 'zh' ? '拍號未定' : 'Time signature unspecified'}
      </label>
    </div>
  );

  const shuffleField = (
    <div data-song-metadata-field="groove">
      <label className={labelClassName}>{isPhoneLayout ? (language === 'zh' ? '律動' : 'Feel') : copy.editor.shuffle}</label>
      <label className={`relative flex cursor-pointer items-center justify-between gap-2 ${isPhoneLayout ? 'rounded-xl border border-gray-200 bg-gray-50/70' : 'rounded-lg border border-gray-300 bg-white'} px-2.5 ${fieldHeightClassName}`}>
        <span className="truncate text-[12px] font-medium text-gray-600">{copy.editor.shuffle}</span>
        <input
          type="checkbox"
          checked={shuffleEnabled}
          onChange={(event) => onChange({ ...song, shuffle: event.target.checked, groove: undefined })}
          className={isPhoneLayout ? 'peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0' : `${isTouchOptimized ? 'h-5 w-5' : 'h-3.5 w-3.5'} shrink-0 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500`}
        />
        {isPhoneLayout ? <span aria-hidden="true" data-checked={shuffleEnabled} className="song-info-switch-track relative h-6 w-10 shrink-0 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-300 peer-focus-visible:ring-offset-2">
          <span className={`song-info-switch-thumb ui-switch-thumb absolute left-0.5 top-0.5 size-5 rounded-full shadow-sm ${shuffleEnabled ? 'translate-x-4' : ''}`} />
        </span> : null}
      </label>
    </div>
  );

  const versionField = (
    <div data-song-metadata-field="credits">
      <label htmlFor={`${metadataInputId}-credits`} className={labelClassName}>{copy.version}</label>
      <input id={`${metadataInputId}-credits`}
        type="text"
        list={metadataSuggestions?.versions.length ? `${metadataInputId}-versions` : undefined}
        value={getVersionValue(song)}
        onFocus={() => { versionOrigin.current = song; }}
        onChange={(event) => {
          const original = versionOrigin.current ?? song;
          const next = applySongVersionText(song, event.target.value, original);
          if (next !== song) onChange(next);
        }}
        onBlur={(event) => {
          const original = versionOrigin.current ?? song;
          const value = event.target.value;
          const next = applySongVersionText(song, value.trim() === getVersionValue(original) ? value : formatMetadataText(value), original);
          if (next !== song) onChange(next);
          versionOrigin.current = null;
        }}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.currentTarget.blur();
          }
        }}
        className={fieldClassName}
      />
      {metadataSuggestions?.versions.length ? (
        <datalist id={`${metadataInputId}-versions`}>
          {metadataSuggestions.versions.map((version) => (
            <option key={version} value={version} />
          ))}
        </datalist>
      ) : null}
    </div>
  );

  const translatorField = (
    <div data-song-metadata-field="translator">
      <label htmlFor={`${metadataInputId}-translator`} className={labelClassName}>{copy.editor.translator}</label>
      <input id={`${metadataInputId}-translator`}
        type="text"
        list={metadataSuggestions?.translators.length ? `${metadataInputId}-translators` : undefined}
        value={song.translator || ''}
        onFocus={() => { translatorOrigin.current = song.translator ?? ''; }}
        onChange={(event) => updateField('translator', event.target.value)}
        onBlur={(event) => {
          if (event.target.value.trim() === translatorOrigin.current?.trim()) {
            translatorOrigin.current = null;
            return;
          }
          translatorOrigin.current = null;
          const formattedTranslator = formatMetadataText(event.target.value);
          if (formattedTranslator !== (song.translator || '')) {
            updateField('translator', formattedTranslator);
          }
        }}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.currentTarget.blur();
          }
        }}
        className={fieldClassName}
      />
      {metadataSuggestions?.translators.length ? (
        <datalist id={`${metadataInputId}-translators`}>
          {metadataSuggestions.translators.map((translator) => (
            <option key={translator} value={translator} />
          ))}
        </datalist>
      ) : null}
    </div>
  );

  const displayModeField = (
    <div title={language === 'zh' ? '只影響自己的顯示，不影響其他團員' : 'Only changes your view'}>
      <label className={controlLabelClassName}>{language === 'zh' ? '個人顯示' : 'Personal display'}</label>
      <CompactSegmentedControl
        value={displayMode ?? 'chord-movable-key'}
        options={displayModeOptions}
        onChange={(mode) => onDisplayModeChange?.(mode)}
        size={segmentedSize}
        stretch
        className={isPhoneLayout ? '!h-auto rounded-lg p-1' : 'rounded-lg'}
        buttonClassName={isPhoneLayout ? 'min-h-10 min-w-0 !text-xs' : 'min-w-0'}
      />
    </div>
  );

  // In the song library, the panel offers a jianpu *input* setting (固定/首調)
  // instead of a display control, and hides Capo — both live in the top-right
  // toolbar there, so repeating them in the editor only wastes space.
  const isLibraryInputMode = Boolean(onJianpuInputAbsoluteChange);

  const jianpuInputField = (
    <div>
      <label className={controlLabelClassName}>{language === 'zh' ? '簡譜輸入設定' : 'Jianpu Input'}</label>
      <CompactSegmentedControl
        value={jianpuInputAbsolute ? 'fixed' : 'movable'}
        options={[
          { value: 'movable', label: language === 'zh' ? '首調' : 'Movable' },
          { value: 'fixed', label: language === 'zh' ? '固定' : 'Fixed' }
        ]}
        onChange={(value) => onJianpuInputAbsoluteChange?.(value === 'fixed')}
        size={segmentedSize}
        stretch
        className={isPhoneLayout ? '!h-auto rounded-lg p-1' : 'rounded-lg'}
        buttonClassName={isPhoneLayout ? 'min-h-10 min-w-0 !text-xs' : 'min-w-0'}
      />
    </div>
  );

  // The control that sits where the display-mode field used to be.
  const displayOrInputField = isLibraryInputMode ? jianpuInputField : displayModeField;

  const barNumbersField = (
    <div>
      <label className={controlLabelClassName}>{copy.editor.barNumbers}</label>
      <CompactSegmentedControl
        value={song.barNumberMode ?? 'none'}
        options={barNumberOptions}
        onChange={(mode) => updateField('barNumberMode', mode)}
        size={segmentedSize}
        stretch
        className={isPhoneLayout ? '!h-auto rounded-lg p-1' : 'rounded-lg'}
        buttonClassName={isPhoneLayout ? 'min-h-10 min-w-0 !text-xs' : 'min-w-0'}
      />
    </div>
  );

  const mapVisibilityField = canChangeMapVisibility && (
    <CompactToggleSwitch label={language === 'zh' ? '顯示曲序' : 'Show song map'}
      checked={shouldShowSongMap(song)} onChange={value => updateField('showSongMap', value)} size="sm" />
  );

  const barHeightField = (
    <div>
      <label className={controlLabelClassName}>{language === 'zh' ? '小節高度' : 'Bar Height'}</label>
      <CompactSegmentedControl
        value={String(song.barRowCount ?? 2) as '1' | '2' | '3'}
        options={[
          { value: '1', label: language === 'zh' ? '1 行・和弦' : '1 line' },
          { value: '2', label: language === 'zh' ? '2 行' : '2 lines' },
          { value: '3', label: language === 'zh' ? '3 行・手寫' : '3 lines' }
        ]}
        onChange={(value) => updateField('barRowCount', value === '1' ? 1 : value === '3' ? 3 : 2)}
        size={segmentedSize}
        stretch
        className={isPhoneLayout ? '!h-auto rounded-lg p-1' : 'rounded-lg'}
        buttonClassName={isPhoneLayout ? 'min-h-10 min-w-0 !text-xs' : 'min-w-0'}
      />
    </div>
  );

  const referencesField = (
    <div className={isPhoneLayout ? 'space-y-4 rounded-xl border border-gray-200 bg-gray-50 p-3 [&_input:not([type=checkbox])]:h-11 [&_input:not([type=checkbox])]:text-base [&_button]:min-h-11' : 'rounded-xl border border-gray-200 bg-gray-50/70 px-2.5 py-2'}>
      <div className="flex items-center gap-2 px-0.5">
        <div className="text-[11px] font-semibold text-gray-500">{language === 'zh' ? '參考音源' : 'Reference'}</div>
        <div className="h-px flex-1 bg-gray-200" />
      </div>
      <div className={isPhoneLayout ? 'mt-3 space-y-5' : 'mt-1.5 space-y-1.5'}>
        {renderReferenceEditor('band')}
        {renderReferenceEditor('vocal')}
      </div>
    </div>
  );

  // Whether any of the collapsed advanced fields actually hold a value, so the
  // toggle can hint that there's hidden content even while collapsed.
  const hasAdvancedValues = Boolean(
    getVersionValue(song)?.trim()
    || typeof song.tempo === 'number'
    || song.shuffle
    || song.references?.band?.url?.trim()
    || song.references?.vocal?.url?.trim()
  );

  const advancedToggle = (
    <button
      type="button"
      onClick={() => setIsAdvancedOpen((current) => !current)}
      aria-expanded={isAdvancedOpen}
      className={`ui-press flex w-full items-center justify-between gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 ${isPhoneLayout ? 'min-h-11 text-sm' : 'py-1.5 text-xs'} font-semibold text-gray-600 transition-colors hover:bg-gray-100`}
    >
      <span className="flex items-center gap-1.5">
        {language === 'zh' ? '進階設定' : 'Advanced'}
        {hasAdvancedValues && !isAdvancedOpen ? (
          <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" aria-hidden />
        ) : null}
      </span>
      <svg
        viewBox="0 0 24 24"
        width="13"
        height="13"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`ui-motion-chevron ${isAdvancedOpen ? 'rotate-180' : ''}`}
        aria-hidden
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
    </button>
  );

  if (isPhoneLayout || presentation === 'popover') {
    const tabs = [
      { id: 'details' as const, label: language === 'zh' ? '歌曲資料' : 'Song' },
      ...(!isPreviewHeader ? [{ id: 'layout' as const, label: language === 'zh' ? '譜面設定' : 'Chart' }] : []),
      ...(!isPreviewHeader && showReferenceFields ? [{ id: 'references' as const, label: language === 'zh' ? '參考音源' : 'Audio' }] : [])
    ];
    return (
      <section ref={panelRef} data-song-metadata-panel data-device-layout={deviceLayout} className={`song-info-form ${isPhoneLayout ? 'song-info-mobile' : 'song-info-popover'}`}>
        {canChangeMapVisibility && <div className="song-info-map-visibility">{mapVisibilityField}</div>}
        {tabs.length > 1 ? <div role="tablist" aria-label={language === 'zh' ? '歌曲資訊分類' : 'Song information sections'} className="song-info-tabs relative">
          <SlidingSelection
            index={Math.max(0, tabs.findIndex(tab => tab.id === activeSection))}
            count={tabs.length}
            inset={0}
            gap={isPhoneLayout ? 20 : 16}
            className="song-info-tab-indicator"
            style={{ top: 'auto', bottom: -1, height: 2, borderRadius: 2 }}
          />
          {tabs.map((tab, index) => <button key={tab.id} type="button" role="tab" id={`${metadataInputId}-${tab.id}-tab`}
            aria-selected={activeSection === tab.id} aria-controls={`${metadataInputId}-${tab.id}-panel`}
            tabIndex={activeSection === tab.id ? 0 : -1}
            onClick={() => selectSection(tab.id)}
            onKeyDown={event => {
              const next = event.key === 'ArrowRight' ? (index + 1) % tabs.length
                : event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length
                : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : -1;
              if (next < 0) return;
              event.preventDefault();
              selectSection(tabs[next].id);
              document.getElementById(`${metadataInputId}-${tabs[next].id}-tab`)?.focus();
            }}>{tab.label}</button>)}
        </div> : null}
        <div ref={tabContentRef} role={tabs.length > 1 ? 'tabpanel' : undefined} id={`${metadataInputId}-${activeSection}-panel`}
          aria-labelledby={tabs.length > 1 ? `${metadataInputId}-${activeSection}-tab` : undefined}
          className="song-info-tab-content">
          {activeSection === 'details' ? <>
            <div className="song-info-name">{titleField}</div>
            <div className="song-info-credits">{versionField}{translatorField}</div>
            <div className="song-info-musical">
              {keyField}
              {!isPhoneLayout && (isPreviewHeader || !isLibraryInputMode) && capoField}
              {tempoField}{timeField}{shuffleField}
              {isPhoneLayout && !isLibraryInputMode && capoField}
            </div>
          </> : activeSection === 'layout' ? <div className="song-info-layout">
            {!isPreviewHeader && <>{displayOrInputField}{barNumbersField}{barHeightField}</>}
          </div> : <div className="song-info-references">
            {renderReferenceEditor('band')}{renderReferenceEditor('vocal')}
          </div>}
        </div>
      </section>
    );
  }

  if (isPreviewHeader) {
    return (
      <section
        ref={panelRef}
        data-song-metadata-panel
        data-device-layout={deviceLayout}
        className="grid grid-cols-2 gap-x-3 gap-y-3"
      >
        <div className="col-span-2">{mapVisibilityField}</div>
        <div className="col-span-2">{titleField}</div>
        {versionField}
        {translatorField}
        {keyField}
        {capoField}
        {tempoField}
        {timeField}
        <div className="col-span-2">{shuffleField}</div>
      </section>
    );
  }

  return (
    <section
      ref={panelRef}
      data-song-metadata-panel
      data-device-layout={deviceLayout}
      className={`border border-gray-200 bg-white shadow-sm ${
        isWideLayout ? 'rounded-[18px] px-3.5 py-2.5' : 'rounded-xl px-3 py-2.5'
      }`}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="text-sm font-bold text-gray-900">{title || copy.editor.editSong}</div>
        <div className="rounded-full border border-stone-200 bg-stone-100 px-2.5 py-0.5 text-[10px] font-semibold text-gray-500">
          {copy.editor.originalKey}: {song.originalKey}
        </div>
      </div>

      {canChangeMapVisibility && <div className="song-info-map-visibility">{mapVisibilityField}</div>}

      {isWideLayout ? (
        <div className={isPhoneLayout ? 'mt-3 space-y-5' : 'mt-1.5 space-y-1.5'}>
          <div className="grid items-start gap-2 [grid-template-columns:minmax(0,2.6fr)_minmax(5rem,0.9fr)_minmax(4.5rem,0.8fr)_minmax(5.5rem,1fr)_minmax(6rem,1.05fr)]">
            {titleField}
            {keyField}
            {tempoField}
            {timeField}
            {shuffleField}
          </div>

          {advancedToggle}

          <AnimatedDisclosure open={isAdvancedOpen} className="space-y-1.5">
              <div className={`grid gap-2 ${isLibraryInputMode
                ? '[grid-template-columns:minmax(6rem,1fr)_minmax(6rem,1fr)]'
                : '[grid-template-columns:minmax(6rem,1fr)_minmax(6rem,1fr)_minmax(4.5rem,0.7fr)]'}`}>
                {versionField}
                {translatorField}
                {!isLibraryInputMode && capoField}
              </div>

              <div className="grid items-start gap-2 [grid-template-columns:minmax(7rem,1.35fr)_minmax(7rem,1.15fr)_minmax(7rem,1fr)]">
                {displayOrInputField}
                {barNumbersField}
                {barHeightField}
              </div>

              {showReferenceFields ? referencesField : null}
          </AnimatedDisclosure>
        </div>
      ) : isStackedLayout ? (
        <div className="mt-2 space-y-2">
          {titleField}

          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-4">{keyField}</div>
            <div className="col-span-4">{tempoField}</div>
            <div className="col-span-4">{timeField}</div>
          </div>

          {shuffleField}

          {advancedToggle}

          <AnimatedDisclosure open={isAdvancedOpen} className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                {versionField}
                {translatorField}
              </div>

              {!isLibraryInputMode && capoField}

              {displayOrInputField}
              {barNumbersField}
              {barHeightField}
              {showReferenceFields ? referencesField : null}
          </AnimatedDisclosure>
        </div>
      ) : (
        <div className="mt-2 space-y-2">
          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-4">{titleField}</div>
            <div className="col-span-2">{keyField}</div>
            <div className="col-span-2">{tempoField}</div>
            <div className="col-span-2">{timeField}</div>
            <div className="col-span-2">{shuffleField}</div>
          </div>

          {advancedToggle}

          <AnimatedDisclosure open={isAdvancedOpen} className="space-y-2">
              <div className="grid grid-cols-12 gap-2">
                <div className={isLibraryInputMode ? 'col-span-6' : 'col-span-4'}>{versionField}</div>
                <div className={isLibraryInputMode ? 'col-span-6' : 'col-span-4'}>{translatorField}</div>
                {!isLibraryInputMode && <div className="col-span-4">{capoField}</div>}
              </div>

              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-4">{displayOrInputField}</div>
                <div className="col-span-4">{barNumbersField}</div>
                <div className="col-span-4">{barHeightField}</div>
              </div>

              {showReferenceFields ? referencesField : null}
          </AnimatedDisclosure>
        </div>
      )}
    </section>
  );
};

export default SongMetadataPanel;
