import React from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, TextCursorInput } from 'lucide-react';
import './LyricsToolbar.css';

interface Props {
  children: React.ReactElement;
  zh: boolean;
  onPair?: (anchor: HTMLButtonElement) => void;
}

/** Keep the original one-tap lyrics action and add its disclosure only for editors. */
export default function LyricsToolbar({ children, zh, onPair }: Props) {
  const [open, setOpen] = React.useState(false);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const action = React.useRef<HTMLButtonElement>(null);
  const menuId = React.useId();
  const visible = !!onPair && open;
  React.useLayoutEffect(() => {
    if (!visible) { setOpen(false); return; }
    const place = () => {
      const menu = action.current;
      const anchor = trigger.current?.getBoundingClientRect();
      if (!menu || !anchor) return;
      menu.style.left = `${Math.max(8, Math.min(anchor.right - menu.offsetWidth, innerWidth - menu.offsetWidth - 8))}px`;
      menu.style.top = `${anchor.bottom + 6}px`;
    };
    const dismiss = (event: Event) => {
      if (event.target instanceof Node && !trigger.current?.contains(event.target) && !action.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
    };
    place();
    action.current?.focus({ preventScroll: true });
    document.addEventListener('pointerdown', dismiss, true);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', escape, true);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      document.removeEventListener('pointerdown', dismiss, true);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('keydown', escape, true);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [visible]);
  if (!onPair) return children;
  return <div className="lyrics-toolbar-split">
    {children}
    <button ref={trigger} type="button" data-preview-edit-anchor="toolbar-pair-lyrics"
      aria-label={zh ? '歌詞選項' : 'Lyrics options'} aria-expanded={visible} aria-controls={visible ? menuId : undefined}
      onClick={() => setOpen(value => !value)} onKeyDown={event => {
        if (event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); }
      }}><ChevronDown size={15} aria-hidden="true" /></button>
    {visible && createPortal(<button type="button" id={menuId} ref={action} className="lyrics-toolbar-pair"
      onClick={() => {
        setOpen(false);
        if (trigger.current) {
          trigger.current.focus({ preventScroll: true });
          onPair(trigger.current);
        }
      }}><TextCursorInput size={17} aria-hidden="true" />{zh ? '歌詞配對' : 'Pair lyrics'}</button>, document.body)}
  </div>;
}