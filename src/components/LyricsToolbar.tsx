import React from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, TextCursorInput } from 'lucide-react';
import type { Song } from '../types';
import { chartLyricsForSong } from '../utils/chartLyrics';
import { CompactToggleSwitch } from './SetlistCompactControls';
import './LyricsToolbar.css';

interface Props {
  children: React.ReactElement;
  zh: boolean;
  onPair?: (anchor: HTMLButtonElement) => void;
  song?: Song;
  onToggle?: (enabled: boolean) => void;
}

/** Keep the original one-tap lyrics action and add its disclosure only for editors. */
export default function LyricsToolbar({ children, zh, onPair, song, onToggle }: Props) {
  const [open, setOpen] = React.useState(false);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const action = React.useRef<HTMLDivElement>(null);
  const menuId = React.useId();
  const visible = !!onPair && open;
  // Resolve the actual printed cells only while the menu is open. Ignore the
  // visibility flag here so switching off never hides the way to switch back.
  const paired = React.useMemo(() => visible && !!song && chartLyricsForSong({ ...song,
    chartLyrics: { ...song.chartLyrics, enabled: true }
  }).some(section => !!section?.size), [visible, song]);
  React.useLayoutEffect(() => {
    if (!visible) { setOpen(false); return; }
    const place = () => {
      const menu = action.current;
      const anchor = trigger.current?.getBoundingClientRect();
      if (!menu || !anchor) return;
      menu.style.left = `${Math.max(8, Math.min(anchor.right - menu.offsetWidth, innerWidth - menu.offsetWidth - 8))}px`;
      menu.style.top = `${Math.max(8, Math.min(anchor.bottom + 6, innerHeight - menu.offsetHeight - 8))}px`;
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
    action.current?.querySelector('button')?.focus({ preventScroll: true });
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
  }, [visible, paired]);
  if (!onPair) return children;
  return <div className="lyrics-toolbar-split">
    {children}
    <button ref={trigger} type="button" data-preview-edit-anchor="toolbar-pair-lyrics"
      aria-label={zh ? '歌詞選項' : 'Lyrics options'} aria-expanded={visible} aria-controls={visible ? menuId : undefined}
      onClick={() => setOpen(value => !value)} onKeyDown={event => {
        if (event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); }
      }}><ChevronDown size={15} aria-hidden="true" /></button>
    {visible && createPortal(<div id={menuId} ref={action} className="lyrics-toolbar-menu">
      {paired && onToggle && <CompactToggleSwitch label={zh ? '顯示歌詞' : 'Show lyrics'} size="sm"
        checked={song.chartLyrics?.enabled === true} onChange={onToggle} />}
      <button type="button" className="lyrics-toolbar-pair"
      onClick={() => {
        setOpen(false);
        if (trigger.current) {
          trigger.current.focus({ preventScroll: true });
          onPair(trigger.current);
        }
      }}><TextCursorInput size={17} aria-hidden="true" />{zh ? '歌詞配對' : 'Pair lyrics'}</button></div>, document.body)}
  </div>;
}