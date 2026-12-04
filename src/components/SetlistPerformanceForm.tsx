import { useEffect, useId, useRef, useState } from 'react';
import type { AppLanguage } from '../types';
import type { PerformanceDetails } from '../lib/scopedSetlistContent';

export default function SetlistPerformanceForm({ initial, sourceVersion, language, onSave, onClose }: {
  initial: PerformanceDetails;
  sourceVersion: string;
  language: AppLanguage;
  onSave: (details: PerformanceDetails, expected: PerformanceDetails) => Promise<boolean>;
  onClose: () => void;
}) {
  const [original] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const zh = language === 'zh';
  useEffect(() => { input.current?.focus(); }, []);
  return <form className="relative z-10 mx-2 mb-2 space-y-2 rounded-lg border border-gray-200 bg-gray-50 p-3 text-[color:var(--color-text)] dark:border-[color:var(--color-border)] dark:bg-[color:var(--color-surface-sunken)]" aria-busy={saving} aria-label={zh ? '本場版本與備註' : 'Performance details'}
    onSubmit={async event => {
      event.preventDefault();
      if (saving) return;
      setSaving(true);
      try { if (await onSave(draft, original)) onClose(); } finally { setSaving(false); }
    }} onKeyDown={event => {
      event.stopPropagation();
      if (event.key === 'Escape' && !saving) onClose();
    }}>
    <label className="block text-sm font-semibold" htmlFor={id + '-version'}>{zh ? '本場版本' : 'Performance version'}</label>
    <input className="w-full rounded-md border bg-white p-2 text-sm focus-visible:ring-2 focus-visible:ring-emerald-600 dark:bg-[color:var(--color-surface-raised)]" id={id + '-version'} name="performanceVersion" autoComplete="off" ref={input} maxLength={300} value={draft.version}
      placeholder={sourceVersion} onChange={event => setDraft({ ...draft, version: event.target.value })} />
    <label className="block text-sm font-semibold" htmlFor={id + '-notes'}>{zh ? '演出備註' : 'Performance notes'}</label>
    <textarea className="w-full rounded-md border bg-white p-2 text-sm focus-visible:ring-2 focus-visible:ring-emerald-600 dark:bg-[color:var(--color-surface-raised)]" id={id + '-notes'} name="performanceNotes" autoComplete="off" rows={3} maxLength={4000}
      value={draft.notes} onChange={event => setDraft({ ...draft, notes: event.target.value })}/>
    <div className="flex justify-end gap-2">
      <button type="button" className="pm-text-button ui-press" disabled={saving} onClick={onClose}>{zh ? '取消' : 'Cancel'}</button>
      <button type="submit" className="pm-new-button ui-press" disabled={saving || (draft.version === original.version && draft.notes === original.notes)}>{saving ? (zh ? '儲存中…' : 'Saving…') : (zh ? '儲存' : 'Save')}</button>
    </div>
  </form>;
}
