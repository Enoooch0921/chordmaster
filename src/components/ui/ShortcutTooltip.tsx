import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { shortcutKeyLabel } from '../../constants/keyboardShortcuts';
import { PREVIEW_KEYBOARD_LAYOUT_EVENT } from '../../hooks/usePreviewKeyboardPosition';
import type { AppLanguage } from '../../types';
import './ShortcutTooltip.css';

const triggerSelector = 'button:is([aria-keyshortcuts], [data-shortcut-hint], [data-shortcut-input], [data-shortcut-details]):not([title])';
const hoverDelay = 350;
const closeDelay = 150;

interface Hint {
  trigger: HTMLButtonElement;
  source: 'pointer' | 'keyboard';
  label: string;
  description: string;
  showDescription: boolean;
  shortcuts: string;
  chordInput: string;
}

function shortcutButton(target: EventTarget | null) {
  return target instanceof Element ? target.closest<HTMLButtonElement>(triggerSelector) : null;
}

function readHint(trigger: HTMLButtonElement, source: Hint['source']): Hint | null {
  const shortcuts = trigger.getAttribute('aria-keyshortcuts')?.trim() || trigger.dataset.shortcutHint?.trim() || '';
  const chordInput = trigger.dataset.shortcutInput?.trim() ?? '';
  const description = trigger.getAttribute('aria-description')?.trim() ?? '';
  const showDescription = trigger.hasAttribute('data-shortcut-details');
  if ((!shortcuts && !chordInput && !(showDescription && description))
    || !trigger.isConnected || !trigger.matches(triggerSelector) || trigger.closest('[inert]')) return null;
  const label = trigger.dataset.shortcutLabel || trigger.getAttribute('aria-label') || trigger.textContent?.trim() || '';
  return { trigger, source, label, description, showDescription, shortcuts, chordInput };
}

function primaryShortcutKeys(shortcuts: string, mac: boolean) {
  const combos = new Set(shortcuts.split(/\s+/).filter(Boolean));
  const [preferred, alternate] = mac ? ['Meta+', 'Control+'] : ['Control+', 'Meta+'];
  let keys: string[] = [];
  for (const combo of combos) {
    if (combo.startsWith(alternate) && combos.has(preferred + combo.slice(alternate.length))) continue;
    const candidate = combo.split(/\+(?=.)/);
    if (!keys.length || candidate.length < keys.length) keys = candidate;
  }
  return keys;
}

export default function ShortcutTooltip({ language }: { language: AppLanguage }) {
  const id = useId();
  const popup = useRef<HTMLDivElement>(null);
  const [hint, setHint] = useState<Hint | null>(null);

  useEffect(() => {
    let trigger: HTMLButtonElement | null = null;
    let source: Hint['source'] = 'pointer';
    let openTimer: ReturnType<typeof setTimeout> | undefined;
    let closeTimer: ReturnType<typeof setTimeout> | undefined;
    const mouse = (event: PointerEvent) => event.pointerType === 'mouse' || (event.pointerType === 'pen' && event.buttons === 0);
    const inPopup = (target: EventTarget | null) => target instanceof Node && Boolean(popup.current?.contains(target));
    const close = () => {
      clearTimeout(openTimer);
      clearTimeout(closeTimer);
      if (!trigger) return;
      trigger = null;
      setHint(null);
    };
    const show = () => {
      const next = trigger && readHint(trigger, source);
      if (!next) { close(); return; }
      setHint(next);
    };
    const pointerOver = (event: PointerEvent) => {
      if (!mouse(event)) return;
      if (inPopup(event.target)) { clearTimeout(closeTimer); return; }
      const next = shortcutButton(event.target);
      if (!next) return;
      if (next === trigger) { clearTimeout(closeTimer); return; }
      close();
      trigger = next;
      source = 'pointer';
      openTimer = setTimeout(show, hoverDelay);
    };
    const pointerOut = (event: PointerEvent) => {
      if (!mouse(event) || !trigger || source !== 'pointer') return;
      if (shortcutButton(event.target) !== trigger && !inPopup(event.target)) return;
      if (shortcutButton(event.relatedTarget) === trigger || inPopup(event.relatedTarget)) return;
      clearTimeout(openTimer);
      if (popup.current) closeTimer = setTimeout(close, closeDelay);
      else close();
    };
    const focusIn = (event: FocusEvent) => {
      const next = shortcutButton(event.target);
      if (!next?.matches(':focus-visible')) return;
      close();
      trigger = next;
      source = 'keyboard';
      show();
    };
    const focusOut = (event: FocusEvent) => {
      if (source === 'keyboard' && shortcutButton(event.target) === trigger) close();
    };
    const keyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    const events = new AbortController();
    const options = { capture: true, signal: events.signal };
    document.addEventListener('pointerover', pointerOver, options);
    document.addEventListener('pointerout', pointerOut, options);
    document.addEventListener('pointerdown', close, options);
    document.addEventListener('focusin', focusIn, options);
    document.addEventListener('focusout', focusOut, options);
    window.addEventListener('keydown', keyDown, options);
    window.addEventListener('blur', close, options);
    return () => { events.abort(); clearTimeout(openTimer); clearTimeout(closeTimer); };
  }, []);

  useLayoutEffect(() => {
    const element = popup.current;
    if (!hint || !element) return;
    const { trigger } = hint;
    const menu = trigger.closest('[role="menu"]');
    const descriptionIds = () => trigger.getAttribute('aria-describedby')?.split(/\s+/).filter(Boolean) ?? [];
    trigger.setAttribute('aria-describedby', [...new Set([...descriptionIds(), id])].join(' '));

    const position = () => {
      if (!trigger.isConnected || trigger.closest('[inert]') || !trigger.matches(triggerSelector)) { setHint(null); return; }
      const anchor = trigger.getBoundingClientRect();
      const { width, height } = element.getBoundingClientRect();
      const limit = document.documentElement.clientWidth;
      const viewportHeight = document.documentElement.clientHeight;
      if (anchor.bottom <= 0 || anchor.top >= viewportHeight || anchor.right <= 0 || anchor.left >= limit || !anchor.width) {
        setHint(null); return;
      }
      let left = Math.max(8, Math.min(anchor.left + (anchor.width - width) / 2, limit - width - 8));
      const above = anchor.top - height - 8;
      let top = above >= 8 ? above : Math.max(8, Math.min(anchor.bottom + 8, viewportHeight - height - 8));
      if (menu) {
        const bounds = menu.getBoundingClientRect();
        const leftSide = bounds.left - width - 8;
        const rightSide = bounds.right + 8;
        if (leftSide >= 8 || rightSide + width <= limit - 8) {
          left = leftSide >= 8 ? leftSide : rightSide;
          top = Math.max(8, Math.min(anchor.top + (anchor.height - height) / 2, viewportHeight - height - 8));
        }
      }
      element.style.left = `${left}px`;
      element.style.top = `${top}px`;
    };
    position();
    const observer = new MutationObserver(() => {
      const next = readHint(trigger, hint.source);
      if (!next || next.shortcuts !== hint.shortcuts || next.chordInput !== hint.chordInput
        || next.label !== hint.label || next.description !== hint.description || next.showDescription !== hint.showDescription) setHint(next);
    });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['inert'] });
    observer.observe(trigger, { attributes: true, attributeFilter: ['aria-keyshortcuts', 'data-shortcut-hint', 'data-shortcut-input', 'data-shortcut-label', 'data-shortcut-details', 'aria-label', 'aria-description', 'title'] });
    window.addEventListener('scroll', position, { capture: true, passive: true });
    window.addEventListener('resize', position);
    window.addEventListener(PREVIEW_KEYBOARD_LAYOUT_EVENT, position);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', position, true);
      window.removeEventListener('resize', position);
      window.removeEventListener(PREVIEW_KEYBOARD_LAYOUT_EVENT, position);
      const remaining = descriptionIds().filter(value => value !== id);
      if (remaining.length) trigger.setAttribute('aria-describedby', remaining.join(' '));
      else trigger.removeAttribute('aria-describedby');
    };
  }, [hint, id]);

  if (!hint) return null;
  const mac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform);
  const keys = primaryShortcutKeys(hint.shortcuts, mac);
  const chordInput = keys.length === 0 ? hint.chordInput : '';
  const fullscreen = document.fullscreenElement ?? (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement;
  const host = hint.trigger.closest('dialog[open]') ?? fullscreen ?? document.body;
  return createPortal(<div id={id} ref={popup} role="tooltip" className="shortcut-tooltip" data-source={hint.source}>
    {hint.label && hint.label !== chordInput && <span aria-hidden="true">{hint.label}</span>}
    {keys.length > 0 && <span className="shortcut-tooltip-combo" translate="no">
      {keys.map((key, index) => <kbd key={index}>{shortcutKeyLabel(key, mac, language === 'zh')}</kbd>)}
    </span>}
    {chordInput && <span className="shortcut-tooltip-combo">
      <span>{language === 'zh' ? '輸入' : 'Type'}</span> <kbd translate="no">{chordInput}</kbd>
    </span>}
    {hint.description && <span className={hint.showDescription ? 'shortcut-tooltip-description' : 'sr-only'}>{hint.description}</span>}
  </div>, host);
}
