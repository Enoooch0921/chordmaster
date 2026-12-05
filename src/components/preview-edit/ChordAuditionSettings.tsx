import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, SlidersHorizontal, X } from 'lucide-react';
import type { AuditionScope } from '../../lib/chordAudition';
import { useAnchoredPortalPanel } from '../useAnchoredPortalPanel';
import { AnimatedPopover } from '../ui/InteractionMotion';

interface Props {
  open?: boolean;
  hidden?: boolean;
  toolbarButton?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: React.ReactNode;
  zh: boolean;
  scope: AuditionScope;
  labels: Record<AuditionScope, string>;
  setScope: (scope: AuditionScope) => void;
  metronome: boolean;
  setMetronome: (enabled: boolean) => void;
  visualDelayMs: number;
  setVisualDelayMs: (ms: number) => void;
  melody: boolean;
  setMelody: (enabled: boolean) => void;
}

const firstControl = 'button:enabled, select:enabled, input:enabled:not([type=radio]), input[type=radio]:enabled:checked';

export default function ChordAuditionSettings({ children, open: controlled, hidden, toolbarButton, onOpenChange, zh, labels, scope, setScope, metronome, setMetronome, melody, setMelody, visualDelayMs, setVisualDelayMs }: Props) {
  const [localOpen, setLocalOpen] = useState(false);
  const open = !hidden && (controlled ?? localOpen);
  useLayoutEffect(() => { if (hidden) setLocalOpen(false); }, [hidden]);
  const setOpen = useCallback((next: boolean) => {
    if (controlled === undefined) setLocalOpen(next);
    onOpenChange?.(next);
  }, [controlled, onOpenChange]);
  const [hasOpened, setHasOpened] = useState(open);
  if (open && !hasOpened) setHasOpened(true);
  const trigger = useRef<HTMLButtonElement>(null);
  const closedByTouchAt = useRef(-Infinity);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const title = scope === 'practice' ? (zh ? '練唱設定' : 'Practice settings') : (zh ? '試聽設定' : 'Audition settings');
  const close = useCallback(() => setOpen(false), [setOpen]);
  const { panelStyle, isPositioned, placement, transformOrigin } = useAnchoredPortalPanel({
    isOpen: open, align: 'center', triggerRef: trigger, panelRef: panel, onRequestClose: close, zIndex: 6500
  });
  const returnFocus = () => { close(); trigger.current?.focus({ preventScroll: true }); };
  useLayoutEffect(() => {
    if (open && isPositioned) panel.current?.querySelector<HTMLElement>(firstControl)?.focus({ preventScroll: true });
  }, [open, isPositioned]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      const node = event.target as Node;
      if (!trigger.current?.contains(node) && !panel.current?.contains(node)) close();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [open, close]);

  return <>
    <button ref={trigger} type="button" className="chord-audition-scope" title={title} aria-label={title}
      aria-controls={open ? id : undefined} aria-haspopup="dialog" aria-expanded={open}
      onPointerDown={event => {
        // A finger on the open menu's own button closes it right away, so the close never
        // depends on iOS delivering the click that follows (or that click reopening it).
        if (!open || event.pointerType === 'mouse') return;
        closedByTouchAt.current = performance.now();
        close();
      }}
      onClick={() => {
        if (performance.now() - closedByTouchAt.current < 700) return;
        setOpen(!open);
      }}>
      {toolbarButton ? <SlidersHorizontal size={16} aria-hidden="true" />
        : <ChevronDown size={15} aria-hidden="true" className={`ui-motion-chevron ${open ? 'rotate-180' : ''}`} />}
    </button>
    {hasOpened && createPortal(<AnimatedPopover animateOnMount open={open} ready={isPositioned} origin={transformOrigin}
      id={id} panelRef={panel} role="dialog" aria-label={title} data-preview-edit-ui data-keyboard-refined
      className="chord-audition-settings" data-placement={placement} style={panelStyle}
      onKeyDown={event => {
        event.stopPropagation();
        if (event.key === 'Escape') { event.preventDefault(); returnFocus(); }
        // Move out of the portal in the editor's own tab order.
        const first = panel.current?.querySelector(firstControl);
        const focusable = [...(panel.current?.querySelectorAll<HTMLElement>('button:enabled, select:enabled, input:enabled, summary') ?? [])]
          .filter(element => !element.closest('details:not([open]) > :not(summary)'));
        const last = focusable[focusable.length - 1];
        if (event.key === 'Tab' && (event.shiftKey ? event.target === first : event.target === last)) {
          if (event.shiftKey) event.preventDefault();
          returnFocus();
        }
      }}>
      {toolbarButton && <div className="reader-settings-heading">
        <span>{title}</span>
        <button type="button" aria-label={zh ? '關閉試聽設定' : 'Close audition settings'} onClick={returnFocus}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>}
      {scope !== 'practice' && <fieldset className="audition-range">
        <legend>{zh ? '播放範圍' : 'Range'}</legend>
        <div className="audition-range-chips">
          {(['chord', 'bar', 'section', 'song', 'map'] as const).map(value =>
            <label className="chord-audition-option" key={value} data-range={value}>
              <input type="radio" name={id} checked={scope === value} value={value} onChange={() => setScope(value)}
                onClick={event => { if (scope === value) setScope(value); if (event.detail > 0 && !toolbarButton) returnFocus(); }}
                onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); setScope(value); returnFocus(); } }} />
              {scope === value && <Check size={14} aria-hidden="true" />}
              <span>{labels[value]}</span>
            </label>)}
        </div>
      </fieldset>}
      {children}
      <div className="audition-switches">
        <label className="chord-audition-click-option">
          <span>{zh ? '節拍器' : 'Metronome'}</span>
          <input name="audition-metronome" type="checkbox" role="switch" checked={metronome} onChange={event => setMetronome(event.target.checked)} />
        </label>
        <label className="chord-audition-melody-option">
          <span>{zh ? '旋律（簡譜）' : 'Melody (jianpu)'}</span>
          <input name="audition-melody" type="checkbox" role="switch" checked={melody} onChange={event => setMelody(event.target.checked)} />
        </label>
      </div>
      <details className="audition-advanced ui-details">
        <summary>{zh ? '進階' : 'Advanced'}{visualDelayMs !== 0 && <span className="tabular-nums">{zh ? `畫面延遲 ${visualDelayMs} ms` : `Visual delay ${visualDelayMs} ms`}</span>}</summary>
        <label className="audition-delay">
          <span>{zh ? '畫面延遲' : 'Visual delay'} <output className="tabular-nums">{visualDelayMs} ms</output></span>
          <input name="audition-delay" type="range" min="-500" max="1000" step="25" value={visualDelayMs}
            aria-label={zh ? '畫面延遲' : 'Visual delay'} aria-valuetext={`${visualDelayMs} ms`}
            onChange={event => setVisualDelayMs(Number(event.target.value))}/>
        </label>
      </details>
    </AnimatedPopover>, document.body)}
  </>;
}
