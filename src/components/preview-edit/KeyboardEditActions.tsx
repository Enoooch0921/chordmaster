import type { ReactNode } from 'react';
import { ClipboardPaste, Copy, Delete } from 'lucide-react';
import type { AppLanguage } from '../../types';

interface Props {
  language: AppLanguage;
  canPaste: boolean;
  pasteLabel: string;
  deleteLabel: string;
  copyShortcuts?: string;
  pasteShortcuts?: string;
  deleteShortcuts?: string;
  onCopy: () => void;
  onPaste: () => void;
  onDelete: () => void;
  children?: ReactNode;
}

/** One stationary action row, shared by every notation keyboard. */
export default function KeyboardEditActions({
  language, canPaste, pasteLabel, deleteLabel, copyShortcuts, pasteShortcuts, deleteShortcuts, onCopy, onPaste, onDelete, children
}: Props) {
  const zh = language === 'zh';
  return <div data-keyboard-common-actions data-keyboard-surface="actions" data-key-surface="utility"
    role="group" aria-label={zh ? '編輯操作' : 'Editing actions'}
    className="grid shrink-0 grid-cols-3 gap-2 border-b border-[color:var(--keyboard-border)] px-2.5 py-2">
    <button type="button" data-keyboard-edit-action="copy" onClick={onCopy} aria-label={zh ? '複製小節' : 'Copy bar'} aria-keyshortcuts={copyShortcuts}>
      <Copy size={20} aria-hidden="true"/><span>{zh ? '複製' : 'Copy'}</span>
    </button>
    <button type="button" data-keyboard-edit-action="paste" onClick={onPaste} disabled={!canPaste} aria-label={pasteLabel} aria-keyshortcuts={canPaste ? pasteShortcuts : undefined}>
      <ClipboardPaste size={20} aria-hidden="true"/><span>{zh ? '貼上' : 'Paste'}</span>
    </button>
    {children}
    <button type="button" data-keyboard-edit-action="delete" data-key-emphasis="delete" onClick={onDelete} aria-label={deleteLabel} aria-keyshortcuts={deleteShortcuts}>
      <Delete size={20} aria-hidden="true"/><span>{zh ? '刪除' : 'Delete'}</span>
    </button>
  </div>;
}
