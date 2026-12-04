import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { importSharedSongs, inspectSharedSongImport } from '../lib/sharing';
import { supabase } from '../lib/supabase';
import type { AppLanguage, SharedSongImportInspection, SharedSongImportResult, SongImportResolution } from '../types';

interface Props {
  token: string;
  language: AppLanguage;
  songCount: number;
  userId: string | null;
  authReady: boolean;
  isSigningIn: boolean;
  signInError: string | null;
  onSignIn: () => void;
}

export default function SharedSongImport({ token, language, songCount, userId, authReady, isSigningIn, signInError, onSignIn }: Props) {
  const zh = language === 'zh';
  const mounted = useRef(false);
  const inFlight = useRef(false);
  const defaultChoice = useRef<HTMLButtonElement>(null);
  const libraryLink = useRef<HTMLAnchorElement>(null);
  const importButton = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState<'checking' | 'importing' | null>(null);
  const [inspection, setInspection] = useState<SharedSongImportInspection | null>(null);
  const [resolution, setResolution] = useState<SongImportResolution>('duplicate');
  const [choices, setChoices] = useState<Record<string, SongImportResolution>>({});
  const [result, setResult] = useState<SharedSongImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // The parent keys this panel by token and account. A stale inspection must
  // never continue into a write for a different song link or account.
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (result) libraryLink.current?.focus();
    else if (inspection) defaultChoice.current?.focus();
  }, [result, inspection]);

  const importSongs = async () => {
    if (inFlight.current || !supabase || !userId) return;
    inFlight.current = true;
    setBusy(inspection ? 'importing' : 'checking');
    setError(null);
    try {
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (!mounted.current) return;
      if (sessionError || data.session?.user.id !== userId) {
        throw new Error(zh ? '請重新登入後再試。' : 'Please sign in again.');
      }
      if (!inspection) {
        const inspected = await inspectSharedSongImport(token);
        if (!mounted.current) return;
        if (inspected.conflictCount > 0) {
          setResolution('duplicate');
          setChoices({});
          setInspection(inspected);
          return;
        }
        setBusy('importing');
      }
      // A lost response may still have committed. Only a new user action
      // should retry, after inspecting their library again for existing copies.
      const imported = await importSharedSongs(token, inspection ? resolution : 'duplicate', inspection ? choices : {});
      if (mounted.current) setResult(imported);
    } catch (cause) {
      if (!mounted.current) return;
      setInspection(null);
      const detail = cause instanceof Error && cause.message.trim() ? cause.message.trim() : null;
      const message = zh ? '無法完成匯入。請再試一次。' : 'Could not complete the import. Please try again.';
      setError(detail ? `${message} ${detail}` : message);
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(null);
    }
  };

  const primaryButton = 'invitation-primary ui-press sm:max-w-fit';
  const conflictSongs = inspection?.songs.filter(song => song.existingSongId) ?? [];
  if (result) {
    const firstSongId = result.songs[0]?.songId;
    return <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
      <div role="status">
        <p className="text-sm font-bold text-emerald-800">{zh ? '已匯入個人歌曲庫' : 'Imported to Your Personal Library'}</p>
        <p className="mt-1 text-xs tabular-nums text-emerald-700">{zh
          ? `新增 ${result.createdCount} 首、另存副本 ${result.duplicatedCount} 首、覆蓋 ${result.overwrittenCount} 首`
          : `${result.createdCount} added, ${result.duplicatedCount} duplicated, ${result.overwrittenCount} overwritten`}</p>
      </div>
      {firstSongId && <Link ref={libraryLink} to={`/?song=${encodeURIComponent(firstSongId)}&library=personal`} className={primaryButton}>
        {zh ? '開啟個人歌曲庫' : 'Open Personal Library'}
      </Link>}
    </div>;
  }

  if (inspection) return <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
    <h2 className="text-base font-bold tabular-nums text-amber-900">
      {zh ? `有 ${conflictSongs.length} 首歌曲曾經匯入` : `${conflictSongs.length} Previously Imported`}
    </h2>
    <p className="mt-1 text-sm text-amber-800">
      {zh ? '選擇如何處理已匯入的歌曲，也可以逐首調整。' : 'Choose how to handle existing songs, or change the choice for each song below.'}
    </p>
    <div className="mt-3 flex flex-wrap gap-2">
      {(['duplicate', 'overwrite'] as const).map(option => <button key={option} type="button"
        ref={option === 'duplicate' ? defaultChoice : undefined}
        aria-pressed={resolution === option} disabled={!!busy}
        onClick={() => { setResolution(option); setChoices({}); }}
        className={`ui-press min-h-11 rounded-lg border px-3 text-sm font-bold transition-colors ${resolution === option ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-amber-200 bg-white text-stone-700 hover:border-indigo-300'}`}>
        {option === 'duplicate' ? (zh ? '保留我的版本，另存副本' : 'Keep Mine and Create a Copy') : (zh ? '使用分享版本覆蓋' : 'Overwrite with Shared Version')}
      </button>)}
    </div>
    <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
      {conflictSongs.map(song => <label key={song.sourceSongId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2">
        <span className="min-w-0 flex-[1_1_8rem] break-words text-sm font-bold">{song.title}</span>
        <select value={choices[song.sourceSongId] ?? resolution} disabled={!!busy}
          onChange={event => setChoices(current => ({ ...current, [song.sourceSongId]: event.target.value as SongImportResolution }))}
          className="min-h-11 rounded-lg border border-stone-200 bg-white px-2 text-base text-stone-700 sm:text-sm">
          <option value="duplicate">{zh ? '另存副本' : 'Create Copy'}</option>
          <option value="overwrite">{zh ? '覆蓋既有歌曲' : 'Overwrite Existing'}</option>
        </select>
      </label>)}
    </div>
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <button type="button" onClick={() => void importSongs()} disabled={!!busy} className={primaryButton}>
        {busy ? (zh ? '匯入中…' : 'Importing…') : (zh ? '確認匯入' : 'Confirm Import')}
      </button>
      <button type="button" disabled={!!busy}
        onClick={() => { setInspection(null); requestAnimationFrame(() => importButton.current?.focus()); }}
        className="ui-press min-h-11 rounded-lg border border-stone-200 bg-white px-4 text-sm font-bold text-stone-700 hover:bg-stone-50">
        {zh ? '取消' : 'Cancel'}
      </button>
    </div>
  </div>;

  const importLabel = songCount > 1
    ? (zh ? `匯入全部 ${songCount} 首到個人歌曲庫` : `Import All ${songCount} Songs to My Personal Library`)
    : (zh ? '匯入到我的個人歌曲庫' : 'Import to My Personal Library');
  const busyLabel = busy === 'checking' ? (zh ? '檢查個人歌曲庫中…' : 'Checking your library…') : (zh ? '匯入中…' : 'Importing…');
  return <div className="mb-5">
    {authReady && !userId && <p className="mb-2 text-sm text-stone-600">
      {zh ? '登入後即可將歌曲匯入個人歌曲庫。' : 'Sign in to import the songs to your personal library.'}
    </p>}
    <button type="button" ref={importButton} disabled={!authReady || !!busy || isSigningIn}
      onClick={userId ? () => void importSongs() : onSignIn} className={primaryButton}>
      {!authReady ? (zh ? '正在確認帳號…' : 'Checking your account…') : userId ? (busy ? busyLabel : importLabel)
        : isSigningIn ? (zh ? '登入中…' : 'Signing in…') : (zh ? '使用 Google 登入' : 'Continue with Google')}
    </button>
    {(error || signInError) && <p role="alert" className="mt-2 text-sm text-rose-700">{error || signInError}</p>}
  </div>;
}
