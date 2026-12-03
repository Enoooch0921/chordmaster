import { AnimatedPopover } from './ui/InteractionMotion';
import SlidingSelection from './ui/SlidingSelection';
import React from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import { Key, TonalMode, AppLanguage } from '../types';
import { formatKeyName } from '../utils/keyMode';
import { type PanelAlign, useAnchoredPortalPanel } from './useAnchoredPortalPanel';

const KEY_PICKER_LAYOUT: Array<Array<Key | null>> = [
  ['Ab', 'A', null],
  ['Bb', 'B', null],
  [null, 'C', 'C#'],
  ['Db', 'D', null],
  ['Eb', 'E', null],
  [null, 'F', 'F#'],
  ['Gb', 'G', 'G#']
];

const KEY_OPTION_POSITIONS = new Map<Key, { row: number; column: number }>();
KEY_PICKER_LAYOUT.forEach((row, rowIndex) => {
  row.forEach((key, columnIndex) => {
    if (key) {
      KEY_OPTION_POSITIONS.set(key, { row: rowIndex, column: columnIndex });
    }
  });
});

interface KeyPickerProps {
  value: Key | null;
  onChange: (value: Key | null, mode?: TonalMode) => void;
  mode?: TonalMode;
  originalMode?: TonalMode;
  onModeChange?: (mode: TonalMode) => void;
  language?: AppLanguage;
  disabled?: boolean;
  label: string;
  originalKey?: Key | null;
  title?: string;
  triggerShortcut?: string;
  triggerLabel?: React.ReactNode;
  triggerMetaText?: string;
  panelMetaText?: string;
  clearLabel?: string;
  align?: PanelAlign;
  buttonClassName?: string;
  rootClassName?: string;
  valueTextClassName?: string;
  metaTextClassName?: string;
  buttonStyle?: React.CSSProperties;
  valueTextStyle?: React.CSSProperties;
  triggerIconSize?: number;
  hideTriggerIcon?: boolean;
  triggerDensity?: 'default' | 'compact';
  autoOpen?: boolean;
  touchOptimized?: boolean;
  panelZIndex?: number;
}

const findNextKey = (currentKey: Key, rowStep: number, columnStep: number): Key | null => {
  const position = KEY_OPTION_POSITIONS.get(currentKey);
  if (!position) {
    return null;
  }

  let nextRow = position.row + rowStep;
  let nextColumn = position.column + columnStep;

  while (nextRow >= 0 && nextRow < KEY_PICKER_LAYOUT.length && nextColumn >= 0 && nextColumn < 3) {
    const candidate = KEY_PICKER_LAYOUT[nextRow]?.[nextColumn] ?? null;
    if (candidate) {
      return candidate;
    }

    nextRow += rowStep;
    nextColumn += columnStep;
  }

  return null;
};

const KeyPicker: React.FC<KeyPickerProps> = ({
  value,
  onChange,
  mode = 'major', originalMode = 'major', onModeChange, language = 'zh',
  disabled = false,
  label,
  originalKey = null,
  title,
  triggerShortcut,
  triggerLabel,
  triggerMetaText,
  panelMetaText,
  clearLabel,
  align = 'center',
  buttonClassName = '',
  rootClassName = '',
  valueTextClassName = '',
  metaTextClassName = '',
  buttonStyle,
  valueTextStyle,
  triggerIconSize = 16,
  hideTriggerIcon = false,
  triggerDensity = 'default',
  autoOpen = false,
  touchOptimized = false,
  panelZIndex = 90
}) => {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const optionRefs = React.useRef<Partial<Record<Key, HTMLButtonElement | null>>>({});
  const clearButtonRef = React.useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = React.useState(false);
  const [hasOpened, setHasOpened] = React.useState(false);
  if (isOpen && !hasOpened) setHasOpened(true);
  const instantExit = React.useRef(false);
  const focusFrame = React.useRef<number | null>(null);
  const panelId = React.useId();

  const closePanel = React.useCallback((immediate = false, restoreFocus = false) => {
    if (focusFrame.current !== null) cancelAnimationFrame(focusFrame.current);
    focusFrame.current = null;
    instantExit.current = immediate;
    setIsOpen(false);
    if (restoreFocus) triggerRef.current?.focus({ preventScroll: true });
  }, []);

  React.useEffect(() => {
    if (autoOpen && !disabled) {
      setIsOpen(true);
    }
  }, [autoOpen, disabled]);

  React.useEffect(() => { if (disabled) closePanel(true); }, [disabled, closePanel]);

  React.useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;

      if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) {
        return;
      }

      closePanel();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }

      event.preventDefault();
      closePanel(false, true);
    };

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [closePanel, isOpen]);

  React.useEffect(() => {
    if (!isOpen) {
      return;
    }

    const focusTarget = value ? optionRefs.current[value] : clearButtonRef.current;
    focusFrame.current = window.requestAnimationFrame(() => {
      focusFrame.current = null;
      (focusTarget ?? optionRefs.current[originalKey || 'C' as Key] ?? triggerRef.current)?.focus({ preventScroll: true });
    });
    return () => {
      if (focusFrame.current !== null) cancelAnimationFrame(focusFrame.current);
      focusFrame.current = null;
    };
  }, [isOpen, originalKey, value]);

  const handleSelect = React.useCallback((nextValue: Key | null) => {
    if (disabled) return;
    if (onModeChange) onChange(nextValue, mode);
    else onChange(nextValue);
    closePanel(true, true);
  }, [closePanel, disabled, onChange, onModeChange, mode]);

  const handleOptionKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, key: Key) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleSelect(key);
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closePanel(false, true);
      return;
    }

    let nextKey: Key | null = null;

    if (event.key === 'ArrowLeft') {
      nextKey = findNextKey(key, 0, -1);
    } else if (event.key === 'ArrowRight') {
      nextKey = findNextKey(key, 0, 1);
    } else if (event.key === 'ArrowUp') {
      nextKey = findNextKey(key, -1, 0);
    } else if (event.key === 'ArrowDown') {
      nextKey = findNextKey(key, 1, 0);
    }

    if (!nextKey) {
      return;
    }

    event.preventDefault();
    optionRefs.current[nextKey]?.focus();
  };
  const isCompactTrigger = triggerDensity === 'compact';
  const resolvedAlign = align as PanelAlign;
  const { panelStyle, placement, isPositioned, transformOrigin } = useAnchoredPortalPanel({
    isOpen,
    align: resolvedAlign,
    triggerRef,
    panelRef,
    onRequestClose: closePanel,
    zIndex: panelZIndex
  });

  const triggerValueText = triggerLabel ?? (value ? formatKeyName(value, mode) : clearLabel ?? label);
  const resolvedPanelMetaText = panelMetaText ?? triggerMetaText;

  return (
    <div ref={rootRef} className={`relative ${rootClassName}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => { if (!disabled) { instantExit.current = false; setIsOpen(open => !open); } }}
        className={`ui-press flex items-center justify-between gap-2 border border-gray-300 bg-white text-left outline-none transition-colors focus-visible:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500/25 ${
          isCompactTrigger
            ? 'h-9 min-w-[74px] rounded-lg px-2.5'
            : 'h-10 min-w-[92px] rounded-xl px-3'
        } ${
          disabled
            ? 'cursor-not-allowed text-gray-400'
            : isOpen
              ? 'border-indigo-500 ring-2 ring-indigo-500/25'
              : 'text-gray-700 hover:border-gray-400'
        } ${buttonClassName}`}
        style={buttonStyle}
        title={triggerShortcut ? undefined : title}
        aria-description={triggerShortcut ? title : undefined}
        aria-keyshortcuts={triggerShortcut}
        data-shortcut-label={triggerShortcut ? label : undefined}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
      >
        <span className="flex min-w-0 flex-1 items-center justify-between gap-1.5">
          <span
            className={`truncate ${isCompactTrigger ? 'text-[13px]' : 'text-sm'} font-semibold ${value ? 'text-gray-800' : 'text-gray-500'} ${valueTextClassName}`}
            style={valueTextStyle}
          >
            {triggerValueText}
          </span>
          {triggerMetaText ? (
            <span className={`truncate ${isCompactTrigger ? 'text-[10px]' : 'text-[11px]'} font-semibold text-gray-500 ${metaTextClassName}`}>{triggerMetaText}</span>
          ) : null}
        </span>
        {!disabled && !hideTriggerIcon ? (
          <ChevronDown size={triggerIconSize} className={`shrink-0 text-gray-500 ui-motion-chevron ${isOpen ? 'rotate-180' : ''}`} />
        ) : null}
      </button>

      {hasOpened && typeof document !== 'undefined' && createPortal(
        <AnimatedPopover animateOnMount open={isOpen} ready={isPositioned} instantExit={instantExit.current} origin={transformOrigin}
          id={panelId} role="dialog" aria-label={label}
          panelRef={panelRef}
          className={`ui-anchored-panel ${touchOptimized ? 'w-[216px] p-3' : 'w-[184px] p-2.5'} rounded-2xl border border-gray-200 bg-white shadow-xl`}
          style={panelStyle}
          data-placement={placement}
        >
          <div className="mb-2 flex items-center justify-between gap-2 px-1">
            <div className="text-[11px] font-semibold text-gray-500">{label}</div>
            {resolvedPanelMetaText ? (
              <div className="truncate text-[11px] font-semibold tabular-nums text-gray-500">{resolvedPanelMetaText}</div>
            ) : null}
          </div>

          {onModeChange && <div className="mb-2 space-y-2">
            <div className="relative flex gap-1 rounded-lg bg-gray-100 p-0.5 dark:bg-[color:var(--color-surface-sunken)]" role="group" aria-label={language === 'zh' ? '大小調' : 'Tonal mode'}>
              <SlidingSelection index={mode === 'minor' ? 1 : 0} count={2} inset={2} gap={4}
                className="bg-indigo-50 ring-1 ring-inset ring-indigo-300 dark:bg-[color:var(--color-indigo-950)] dark:ring-[color:var(--color-indigo-700)]" style={{ borderRadius: 6 }} />
              {(['major', 'minor'] as const).map(nextMode => <button key={nextMode} type="button" aria-pressed={mode === nextMode}
                disabled={disabled} onClick={() => { if (!disabled) onModeChange(nextMode); }} className={`relative flex-1 rounded-md px-2 py-2 text-xs font-semibold transition-colors ${mode === nextMode ? 'text-indigo-800 dark:text-indigo-200' : 'text-gray-600 hover:text-gray-900'}`}>
                {language === 'zh' ? (nextMode === 'major' ? '大調' : '小調') : (nextMode === 'major' ? 'Major' : 'Minor')}
              </button>)}
            </div>
            {originalKey && <button type="button" className="ui-press w-full rounded-lg border border-gray-200 py-1 text-xs transition-colors hover:bg-gray-50" disabled={disabled} onClick={() => { if (disabled) return; onChange(originalKey, originalMode); closePanel(true, true); }}>
              {language === 'zh' ? '還原原調' : 'Original'} {formatKeyName(originalKey, originalMode)}
            </button>}
          </div>}
          {clearLabel ? (
            <div className="mb-2">
              <button
                ref={clearButtonRef}
                type="button"
                onClick={() => handleSelect(null)}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown') {
                    event.preventDefault();
                    (value ? optionRefs.current[value] : optionRefs.current['C'])?.focus();
                  } else if (event.key === 'Escape') {
                    event.preventDefault();
                    event.stopPropagation();
                    closePanel(false, true);
                  } else if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    handleSelect(null);
                  }
                }}
                className={`flex ${touchOptimized ? 'h-11 text-sm' : 'h-[34px] text-[12px]'} w-full items-center justify-center rounded-xl border font-semibold tracking-tight transition-colors ${
                  value === null
                    ? 'border-indigo-400 bg-indigo-100 text-indigo-800'
                    : 'border-gray-200 bg-white text-gray-700 hover:border-indigo-200 hover:bg-gray-50'
                }`}
              >
                {clearLabel}
              </button>
            </div>
          ) : null}

          <div className={`grid grid-cols-3 gap-1.5 transition-opacity ${isPositioned ? 'opacity-100' : 'opacity-0'}`}>
            {KEY_PICKER_LAYOUT.flatMap((row, rowIndex) =>
              row.map((key, columnIndex) => {
                if (!key) {
                  return <div key={`empty-${rowIndex}-${columnIndex}`} className={touchOptimized ? 'h-12' : 'h-[42px]'} />;
                }

                const isSelectedKey = value === key;
                const isOriginalKey = originalKey === key && mode === originalMode;

                return (
                  <button
                    key={key}
                    ref={(node) => {
                      optionRefs.current[key] = node;
                    }}
                    type="button"
                    onClick={() => handleSelect(key)}
                    onKeyDown={(event) => handleOptionKeyDown(event, key)}
                    className={`relative flex ${touchOptimized ? 'h-12 text-[15px]' : 'h-[42px] text-[14px]'} items-center justify-center rounded-xl border font-semibold tracking-tight transition-colors ${
                      isSelectedKey
                        ? isOriginalKey
                          ? 'border-indigo-400 bg-indigo-100 text-indigo-800'
                          : 'border-indigo-300 bg-indigo-50 text-indigo-700'
                        : isOriginalKey
                          ? 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700 hover:border-fuchsia-300 hover:bg-fuchsia-100'
                          : 'border-gray-200 bg-white text-gray-800 hover:border-indigo-200 hover:bg-gray-50'
                    }`}
                  >
                    {isOriginalKey ? (
                      <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-fuchsia-400" />
                    ) : null}
                    {formatKeyName(key, mode)}
                  </button>
                );
              })
            )}
          </div>
        </AnimatedPopover>,
        document.body
      )}
    </div>
  );
};

export default KeyPicker;
