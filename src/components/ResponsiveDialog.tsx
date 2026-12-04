import { useId, useRef, type ReactNode } from 'react';
import { useNativeDialogMotion } from '../hooks/useNativeDialogMotion';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface ResponsiveDialogProps {
  title: string;
  subtitle?: string;
  subtitleBelow?: boolean;
  closeLabel: string;
  busy?: boolean;
  wide?: boolean;
  children: ReactNode;
  onClose: () => void;
}

/** Full viewport on phones; a bounded, independently scrolling desktop dialog. */
export default function ResponsiveDialog({ title, subtitle, subtitleBelow = false, closeLabel, busy = false, wide = false, children, onClose }: ResponsiveDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useNativeDialogMotion(ref);

  return createPortal(
    <dialog ref={ref} aria-labelledby={titleId} aria-modal="true" aria-busy={busy}
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
      onKeyDown={(event) => event.stopPropagation()}
      className={`fixed inset-0 m-auto h-[100dvh] max-h-[100dvh] w-full max-w-none overflow-hidden border-0 bg-white p-0 text-gray-900 shadow-2xl backdrop:bg-stone-950/40 ${wide ? 'sm:h-[min(960px,92dvh)] sm:max-w-3xl' : 'sm:h-[min(680px,90dvh)] sm:max-w-lg'} sm:rounded-3xl sm:border sm:border-gray-200`}>
      <div className="flex h-full min-h-0 flex-col pt-[env(safe-area-inset-top)]">
        <header className="flex shrink-0 items-center gap-3 border-b border-gray-100 px-5 py-4">
          <div className="min-w-0 flex-1">
            {subtitle && !subtitleBelow ? <p className="mb-1 text-xs font-medium text-gray-500">{subtitle}</p> : null}
            <h2 id={titleId} className="break-words text-lg font-bold tracking-tight">{title}</h2>
            {subtitle && subtitleBelow ? <p className="mt-1 text-xs text-gray-500">{subtitle}</p> : null}
          </div>
          <button type="button" autoFocus onClick={onClose} disabled={busy} aria-label={closeLabel} aria-keyshortcuts={busy ? undefined : 'Escape'} className="ui-press flex size-11 shrink-0 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 disabled:opacity-40"><X size={21} /></button>
        </header>
        {children}
      </div>
    </dialog>, document.body,
  );
}
