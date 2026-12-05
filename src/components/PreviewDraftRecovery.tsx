import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react';
import type { AppLanguage, Song } from '../types';
import { scoreSignature } from '../lib/chartRevision';
import { downloadRecoveryData } from '../lib/recovery';
import { applyPreviewDraft, createPreviewEditSession, type PreviewEditSession } from '../lib/previewEditSession';
import AnimatedNativeDialog from './ui/AnimatedNativeDialog';

type Draft = Pick<PreviewEditSession, 'baseSong' | 'draftSong' | 'target' | 'cursorByMode' | 'chordInputMode' | 'notationMode'> & {
  sourceSignature: string;
  savedAt: number;
};
type SavedDraft = { key: string; raw: string; draft: Draft };

function findDraft(prefix: string, identity: string): SavedDraft | null {
  let latest: SavedDraft | null = null;
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(prefix)) continue;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const draft: Draft = JSON.parse(raw);
      if (draft.target?.previewIdentity !== identity || !Array.isArray(draft.draftSong?.sections)
        || !Array.isArray(draft.baseSong?.sections) || typeof draft.sourceSignature !== 'string'
        || !Number.isFinite(draft.savedAt)) continue;
      if (!latest || draft.savedAt > latest.draft.savedAt) latest = { key, raw, draft };
    } catch { /* One damaged record must not hide another tab's recoverable edits. */ }
  }
  return latest;
}

function removeIfUnchanged(saved: SavedDraft) {
  if (localStorage.getItem(saved.key) === saved.raw) localStorage.removeItem(saved.key);
}

/** Mount per account, library and score occurrence. Drafts never enter workspace sync. */
export type PreviewDraftRecoveryHandle = { clearActive: () => void };
export default function PreviewDraftRecovery({ recoveryRef, scope, identity, source, session, language, onRestore }: {
  recoveryRef: Ref<PreviewDraftRecoveryHandle>;
  scope: string; identity: string; source: Song; session: PreviewEditSession | null; language: AppLanguage;
  onRestore: (session: PreviewEditSession) => void;
}) {
  const prefix = 'chordmaster.preview-draft.v1.' + scope + '.';
  const [pending, setPending] = useState<SavedDraft | null>(() => {
    try { return findDraft(prefix, identity); } catch { return null; }
  });
  const [writeFailed, setWriteFailed] = useState(false);
  const [exportFailed, setExportFailed] = useState(false);
  const key = useRef<string | null>(null);
  const restored = useRef<SavedDraft | null>(null);
  const original = useRef<{ base: Song; signature: string } | null>(null);
  const active = useRef(session);
  const lastSaved = useRef<PreviewEditSession | null>(null);
  const zh = language === 'zh';

  const flush = () => {
    const edit = active.current;
    if (!edit?.dirty || !original.current || lastSaved.current === edit) return;
    try {
      key.current ??= prefix + crypto.randomUUID();
      const { baseSong, draftSong, target, cursorByMode, chordInputMode, notationMode } = edit;
      const record: Draft = { baseSong, draftSong, target, cursorByMode, chordInputMode, notationMode,
        savedAt: Date.now(), sourceSignature: original.current.signature };
      localStorage.setItem(key.current, JSON.stringify(record));
      if (restored.current) removeIfUnchanged(restored.current);
      restored.current = null;
      lastSaved.current = edit;
      setWriteFailed(false);
    } catch { setWriteFailed(true); }
  };
  const clearActive = () => {
    active.current = null;
    try {
      if (key.current) localStorage.removeItem(key.current);
      if (restored.current) removeIfUnchanged(restored.current);
    } catch { /* Storage can be disabled after a session has begun. */ }
    key.current = null;
    restored.current = null;
    lastSaved.current = null;
    setWriteFailed(false);
  };
  useImperativeHandle(recoveryRef, () => ({ clearActive }), []);
  const flushRef = useRef(flush);
  useLayoutEffect(() => {
    flushRef.current = flush;
    active.current = session;
    if (session && original.current?.base !== session.baseSong) {
      original.current = { base: session.baseSong, signature: scoreSignature(source) };
    }
    if (session?.dirty) return;
    clearActive();
  }, [session, source, prefix]);
  useEffect(() => {
    if (!session?.dirty) return;
    const timer = window.setTimeout(() => flushRef.current(), 250);
    return () => window.clearTimeout(timer);
  }, [session]);
  useEffect(() => {
    const save = () => flushRef.current();
    const hidden = () => { if (document.visibilityState === 'hidden') save(); };
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', hidden);
      save();
    };
  }, []);

  const download = async (draft: Song) => {
    try { await downloadRecoveryData({ songs: [draft] }, 'ChordMaster-draft.chordmaster.json'); setExportFailed(false); }
    catch { setExportFailed(true); }
  };
  if (writeFailed && session?.dirty) return <div role="alert" className="fixed inset-x-4 top-4 z-[100] rounded-xl bg-amber-100 p-3 text-sm text-gray-900">
    {zh ? '這台裝置無法暫存編輯。請完成編輯或下載草稿。' : 'Local draft storage is unavailable. Finish editing or download the draft.'}
    <button type="button" className="ui-press min-h-11 px-2 underline" onClick={() => void download(session.draftSong)}>{zh ? '下載草稿' : 'Download draft'}</button>
    {exportFailed && (zh ? '下載失敗，請重試。' : 'Download failed. Try again.')}
  </div>;
  if (!pending || session) return null;
  const { draft } = pending;
  const matches = draft.sourceSignature === scoreSignature(source);
  return <AnimatedNativeDialog kind="modal" aria-labelledby="preview-draft-heading" onCancel={event => {
    event.preventDefault(); setPending(null);
  }} className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-5 text-[color:var(--color-text)] shadow-xl backdrop:bg-stone-950/40">
    <h2 id="preview-draft-heading" className="text-lg font-bold">{zh ? '有尚未完成的樂譜草稿' : 'Unfinished chart draft'}</h2>
    <p className="my-3 break-words text-sm">{matches
      ? (zh ? `繼續編輯「${draft.draftSong.title}」？` : `Continue editing “${draft.draftSong.title}”?`)
      : (zh ? '這首歌已經更新。你可以下載草稿，與目前版本比對。' : 'The chart has changed. Download your draft to compare it with the current version.')}</p>
    <div className="flex flex-wrap gap-2">
      {matches ? <button type="button" className="ui-press min-h-11 rounded-xl bg-indigo-600 px-4 font-semibold text-white" onClick={() => {
        const base = createPreviewEditSession({ song: draft.baseSong, target: draft.target, chordInputMode: draft.chordInputMode,
          notationMode: draft.notationMode, cursorByMode: draft.cursorByMode });
        restored.current = pending;
        setPending(null);
        onRestore(applyPreviewDraft(base, draft.draftSong));
      }}>{zh ? '繼續編輯' : 'Continue editing'}</button>
      : <button type="button" className="ui-press min-h-11 px-3 underline" onClick={() => void download(draft.draftSong)}>{zh ? '下載草稿' : 'Download draft'}</button>}
      <button type="button" className="ui-press min-h-11 px-3" onClick={() => setPending(null)}>{zh ? '稍後' : 'Later'}</button>
      <button type="button" className="ui-press min-h-11 px-3" onClick={() => {
        try { removeIfUnchanged(pending); setPending(findDraft(prefix, identity)); } catch { setPending(null); }
      }}>{zh ? '捨棄草稿' : 'Discard draft'}</button>
    </div>
    {exportFailed && <p role="alert">{zh ? '下載失敗，請重試。' : 'Download failed. Try again.'}</p>}
  </AnimatedNativeDialog>;
}
