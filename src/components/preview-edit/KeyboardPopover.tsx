import React from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, useIsPresent } from 'motion/react';
import { X } from 'lucide-react';
import { AnimatedPopover, PresenceSurface } from '../ui/InteractionMotion';
import { useUiMotion } from '../../hooks/useUiMotion';
import { notificationVariants } from '../../lib/uiMotion';

export default function KeyboardPopover({ label, triggerLabel = label, triggerDescription, closeLabel, children }: {
  label: string;
  triggerLabel?: string;
  triggerDescription?: string;
  closeLabel: string;
  children: React.ReactNode;
}) {
  const present = useIsPresent();
  const [open, setOpen] = React.useState(false);
  const [hasOpened, setHasOpened] = React.useState(false);
  if (open && !hasOpened) setHasOpened(true);
  const [position, setPosition] = React.useState<{ left: number; top: number; width: number } | null>(null);
  const [phoneDock, setPhoneDock] = React.useState<HTMLElement | null>(null);
  const trigger = React.useRef<HTMLButtonElement>(null), panel = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    if (!open || !present) return;
    const place = () => {
      if (!trigger.current || !panel.current || phoneDock) return;
      const viewport = window.visualViewport;
      const width = Math.min(400, (viewport?.width ?? innerWidth) - 16);
      const anchor = trigger.current.getBoundingClientRect();
      const left = Math.max((viewport?.offsetLeft ?? 0) + 8, Math.min(anchor.right - width, (viewport?.offsetLeft ?? 0) + (viewport?.width ?? innerWidth) - width - 8));
      const top = Math.max((viewport?.offsetTop ?? 0) + 8, anchor.top - panel.current.getBoundingClientRect().height - 8);
      setPosition(current => current?.left === left && current.top === top && current.width === width ? current : { left, top, width });
    };
    const outside = (event: PointerEvent) => {
      if (!panel.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
      event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus({ preventScroll: true });
    };
    place();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    if (panel.current) observer?.observe(panel.current);
    window.addEventListener('resize', place); window.visualViewport?.addEventListener('resize', place);
    document.addEventListener('pointerdown', outside); document.addEventListener('keydown', escape, true);
    return () => {
      observer?.disconnect(); window.removeEventListener('resize', place); window.visualViewport?.removeEventListener('resize', place);
      document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape, true);
    };
  }, [open, present, phoneDock]);
  React.useLayoutEffect(() => {
    // Browsers ignore focus while the positioning shell is visibility:hidden.
    if (open && present && (position || phoneDock) && panel.current && !panel.current.contains(document.activeElement)) {
      panel.current.focus({ preventScroll: true });
    }
  }, [open, position, present, phoneDock]);
  return <>
    <button ref={trigger} type="button" aria-label={label} aria-expanded={open} aria-haspopup="dialog"
      aria-description={open ? undefined : triggerDescription}
      data-shortcut-details={!open && triggerDescription ? '' : undefined}
      className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-600"
      onClick={event => { setPhoneDock(event.currentTarget.closest<HTMLElement>('[data-phone-note-dock]')); setPosition(null); setOpen(value => !value); }}>{triggerLabel}</button>
    {hasOpened && createPortal(<AnimatedPopover animateOnMount open={open && present} ready={Boolean(position || phoneDock)} instantExit={!present}
      panelRef={panel} origin="100% 100%" data-preview-edit-ui data-keyboard-auxiliary data-keyboard-refined
      tabIndex={-1} role="dialog" aria-label={label}
      shellClassName={phoneDock ? 'phone-dock-picker' : undefined}
      style={phoneDock ? undefined : { position: 'fixed', ...position, zIndex: 6500, visibility: position ? 'visible' : 'hidden' }}
      className="rounded-xl border border-slate-200 bg-[var(--color-surface-raised)] p-2 shadow-xl"
      onKeyDown={event => event.stopPropagation()} onMouseDown={event => event.stopPropagation()}>
      <header className={phoneDock ? "phone-dock-picker-heading" : "mb-2 flex items-center justify-between text-xs font-semibold"}><span>{label}</span>
        <button type="button" className="flex size-8 items-center justify-center rounded-md" aria-label={closeLabel} aria-keyshortcuts="Escape" onClick={() => { setOpen(false); trigger.current?.focus({ preventScroll: true }); }}><X size={16} aria-hidden="true"/></button>
      </header>{children}
    </AnimatedPopover>, phoneDock ?? document.body)}
  </>;
}

export function KeyboardNotice({ message, anchorRef }: { message: string | null; anchorRef: React.RefObject<HTMLElement | null> }) {
  const preference = useUiMotion(), present = useIsPresent();
  const [position, setPosition] = React.useState({ left: 8, top: 8, width: 320 });
  const notice = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    if (!message || !present) return;
    const place = () => {
      const anchor = anchorRef.current?.getBoundingClientRect();
      if (!anchor) return;
      const width = Math.min(360, innerWidth - 16, anchor.width);
      const top = Math.max((window.visualViewport?.offsetTop ?? 0) + 8, anchor.top - (notice.current?.getBoundingClientRect().height ?? 48) - 8);
      setPosition({ left: Math.max(8, Math.min(anchor.left, innerWidth - width - 8)), top, width });
    };
    place();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    if (anchorRef.current) observer?.observe(anchorRef.current);
    window.visualViewport?.addEventListener('resize', place);
    return () => { observer?.disconnect(); window.visualViewport?.removeEventListener('resize', place); };
  }, [message, anchorRef, present]);
  return createPortal(<AnimatePresence initial={false} custom={preference}>
    {message && present && <PresenceSurface key="notice" ref={notice} role="status" data-keyboard-feedback
      custom={preference} variants={notificationVariants} initial="hidden" animate="visible" exit="exit"
      style={{ position: 'fixed', ...position, zIndex: 6600, pointerEvents: 'none' }}
      className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium leading-5 text-amber-900 shadow-md">{message}</PresenceSurface>}
  </AnimatePresence>, document.body);
}
