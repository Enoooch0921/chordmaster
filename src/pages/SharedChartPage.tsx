import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import InvitationPage from '../components/InvitationPage';
import SharedSongImport from '../components/SharedSongImport';
import { useInvitationTransition } from '../components/InvitationTransition';
import { invitationPath, type InvitationResource } from '../lib/invitationJourney';
import { useThemeMode } from '../hooks/useThemeMode';
import { usePlaybackTuning } from '../hooks/usePlaybackTuning';
import { useParams, useNavigate } from 'react-router-dom';
import ChordSheet from '../components/ChordSheet';
import type { ChordPlayback } from '../components/preview-edit/ChordAuditionControl';
import ReaderAudition from '../components/ReaderAudition';
import SetlistLyricsWorkspace, { type SetlistLyricsMode } from '../components/SetlistLyricsWorkspace';
import { DEFAULT_LYRICS_BOOK_SETTINGS } from '../utils/lyricsBook';
import type { AppLanguage, Song } from '../types';
import { APP_NAME } from '../constants/appMeta';
import { signInWithGoogleRedirect } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { getAdminResourceLibrary } from '../lib/adminResourceLibrary';
import { useSharedResource } from '../hooks/useSharedResource';

const WORKSPACE_MODE_STORAGE_KEY = 'chordmaster.workspace-mode.v1';
const SELECTED_SETLIST_STORAGE_KEY = 'chordmaster.selected-setlist-id.v1';
const SELECTED_SETLIST_SONG_STORAGE_KEY = 'chordmaster.selected-setlist-song-id.v1';

const rememberSetlistLanding = (setlistId: string, firstSetlistSongId?: string | null) => {
  try {
    window.localStorage.setItem(WORKSPACE_MODE_STORAGE_KEY, 'setlists');
    window.localStorage.setItem(SELECTED_SETLIST_STORAGE_KEY, setlistId);
    if (firstSetlistSongId) {
      window.localStorage.setItem(SELECTED_SETLIST_SONG_STORAGE_KEY, firstSetlistSongId);
    } else {
      window.localStorage.removeItem(SELECTED_SETLIST_SONG_STORAGE_KEY);
    }
  } catch {
    // Landing still works through the URL query even if storage is unavailable.
  }
};

function SharedSongPreview({ song, language, identity, triggerHost, userId, lyrics }: {
  song: Song; language: AppLanguage; identity: string; userId: string | null; triggerHost: HTMLSpanElement | null; lyrics: boolean;
}) {
  const chartRef = useRef<HTMLDivElement>(null);
  const [chordPlayback, setChordPlayback] = useState<ChordPlayback | null>(null);
  const [auditionOpen, setAuditionOpen] = useState(false);
  const playbackTuning = usePlaybackTuning(identity);
  const { tuning } = playbackTuning;
  const chartTuning = (auditionOpen || chordPlayback) && (tuning.semitones !== 0 || tuning.tempoRatio !== 1) ? tuning : null;
  const [mode, setMode] = useState<SetlistLyricsMode>('reading');
  const [printSettings, setPrintSettings] = useState(DEFAULT_LYRICS_BOOK_SETTINGS);
  return <>
    {(!lyrics || chordPlayback) && <ReaderAudition userId={userId} song={song} identity={identity} chartRef={chartRef}
      language={language} triggerHost={lyrics ? null : triggerHost} chartVisible={!lyrics} hidePanel={lyrics && mode === 'reading'}
      playbackTuning={playbackTuning} onOpenChange={setAuditionOpen} onPlaybackChange={setChordPlayback}/>}
    {lyrics ? <div style={{ height: '80dvh' }}><SetlistLyricsWorkspace preferenceKey={userId ? `user:${userId}` : 'local'} title={song.title}
      entries={[{ id: identity, song }]} selectedId={identity} chordPlayback={chordPlayback} onSelectSong={() => {}} playbackTuning={playbackTuning}
      language={language} mode={mode} onModeChange={setMode} printSettings={printSettings} onPrintSettingsChange={setPrintSettings}/></div>
      : <div ref={chartRef} className="shared-audition-score">
        <ChordSheet readerAudition song={song} language={language} currentKey={song.currentKey} previewIdentity={identity} practiceTuning={chartTuning} />
      </div>}
  </>;
}

export default function SharedChartPage() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  useThemeMode();
  const transition = useInvitationTransition();
  const { ready: invitationReady, fail: invitationFailed, cancel: cancelTransition } = transition;
  const actionInFlight = useRef(false);
  const actionGeneration = useRef(0);
  const hadTransition = useRef(false);
  const pageActive = useRef(true);
  useEffect(() => { pageActive.current = true; return () => { pageActive.current = false; }; }, []);
  const [language, setLanguage] = useState<AppLanguage>('zh');
  const { payload, errorMessage, isLoading, refreshFailed } = useSharedResource(token);
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const resource: InvitationResource | null = payload?.project
    ? { kind: 'project', id: payload.project.id, name: payload.project.name, token, language }
    : payload?.setlist ? { kind: 'setlist', id: payload.setlist.id, name: payload.setlist.name, token, language } : null;
  const [checkedAccess, setCheckedAccess] = useState<{
    key: string; access: 'team' | 'joined' | 'new' | 'error';
  } | null>(null);
  const [accessRetry, setAccessRetry] = useState(0);
  const resourceKind = resource?.kind;
  const resourceId = resource?.id;
  const accessKey = authUserId && resourceKind && resourceId ? JSON.stringify([authUserId, resourceKind, resourceId]) : null;
  const access = checkedAccess?.key === accessKey ? checkedAccess?.access : undefined;
  const membershipReady = access !== undefined;
  const [isJoining, setIsJoining] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [showSharedLyrics, setShowSharedLyrics] = useState(false);
  const [auditionHost, setAuditionHost] = useState<HTMLSpanElement | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [selectedBundleSongId, setSelectedBundleSongId] = useState<string | null>(null);

  useEffect(() => {
    if (hadTransition.current && !transition.pending) {
      actionGeneration.current++;
      actionInFlight.current = false;
      setIsJoining(false); setIsSigningIn(false);
    }
    hadTransition.current = Boolean(transition.pending);
  }, [transition.pending]);

  // In-app browsers (LINE, Facebook, Instagram) block Google OAuth as "unsafe".
  // Detect them so we can prompt the user to open the page in a real browser.
  const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isLineBrowser = /\bLine\//i.test(userAgent);
  const isInAppBrowser = isLineBrowser || /FBAN|FBAV|Instagram/i.test(userAgent);

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      // Clipboard unavailable; the user can still copy the URL manually.
    }
  };

  useEffect(() => {
    if (!supabase) { setAuthReady(true); return; }
    let cancelled = false;
    const update = (user: { id: string; email?: string } | null | undefined) => {
      if (cancelled) return;
      setAuthUserId(user?.id ?? null);
      setAccount(user?.email ?? null);
      setAuthReady(true);
    };
    supabase.auth.getSession().then(({ data }) => update(data.session?.user), () => update(null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => update(session?.user));
    return () => { cancelled = true; listener.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    const restore = () => { actionInFlight.current = false; setIsSigningIn(false); cancelTransition(); };
    const pageShow = (event: PageTransitionEvent) => { if (event.persisted) restore(); };
    window.addEventListener('pageshow', pageShow);
    const nativeListener = Capacitor.isNativePlatform() ? Browser.addListener('browserFinished', restore) : null;
    return () => { window.removeEventListener('pageshow', pageShow); void nativeListener?.then(handle => handle.remove()); };
  }, [cancelTransition]);

  useLayoutEffect(() => {
    if (errorMessage) invitationFailed(errorMessage);
    else if (!isLoading && resource && authReady && (!authUserId || membershipReady)) invitationReady(`invite:${token}`);
  }, [errorMessage, isLoading, resource?.id, authReady, authUserId, membershipReady, token, invitationReady, invitationFailed]);

  useEffect(() => {
    const firstBundleSongId = payload?.songBundle?.songs[0]?.id ?? null;
    setSelectedBundleSongId((current) => (
      current && payload?.songBundle?.songs.some((item) => item.id === current)
        ? current
        : firstBundleSongId
    ));
    setShowSharedLyrics(false);
  }, [payload?.songBundle?.id]);

  useEffect(() => {
    if (!supabase || !authUserId || !resourceKind || !resourceId || !accessKey) return;
    let cancelled = false;
    const project = resourceKind === 'project';
    const idColumn = project ? 'project_id' : 'setlist_id';
    const directMembership = supabase.from(project ? 'user_project_memberships' : 'user_setlist_memberships')
      .select(idColumn).eq('user_id', authUserId).eq(idColumn, resourceId).maybeSingle();
    void Promise.allSettled([getAdminResourceLibrary(resourceKind, resourceId), directMembership]).then(([team, direct]) => {
      if (cancelled) return;
      const joined = direct.status === 'fulfilled' && !direct.value.error && Boolean(direct.value.data);
      if (team.status === 'fulfilled' && team.value) setCheckedAccess({ key: accessKey, access: 'team' });
      else if (joined) setCheckedAccess({ key: accessKey, access: 'joined' });
      else if (team.status === 'rejected' || direct.status === 'rejected' || direct.value.error) setCheckedAccess({ key: accessKey, access: 'error' });
      else setCheckedAccess({ key: accessKey, access: 'new' });
    });
    return () => { cancelled = true; };
  }, [authUserId, resourceKind, resourceId, accessKey, accessRetry]);

  const openResource = (id: string) => {
    if (!resource) return;
    if (resource.kind === 'setlist') rememberSetlistLanding(id, payload?.setlist?.songs[0]?.id);
    navigate(`/?${resource.kind}=${encodeURIComponent(id)}`);
  };

  const handleOpen = async (event: MouseEvent<HTMLButtonElement>) => {
    if (!resource || actionInFlight.current) return;
    actionInFlight.current = true;
    const ticket = await transition.cover(resource, event, 'app');
    if (ticket !== null && pageActive.current && transition.isCurrent(ticket)) openResource(resource.id);
    actionInFlight.current = false;
  };

  const handleJoin = async (event: MouseEvent<HTMLButtonElement>) => {
    if (!supabase || !token || !resource || actionInFlight.current) return;
    actionInFlight.current = true;
    const generation = ++actionGeneration.current;
    let ticket: number | null = null;
    setIsJoining(true);
    setJoinError(null);
    try {
      ticket = await transition.cover(resource, event, 'app');
      if (ticket === null || !pageActive.current || !transition.isCurrent(ticket)) return;
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) {
        throw new Error('Please sign in first.');
      }

      const isProjectShare = Boolean(payload?.project);
      const rpcName = isProjectShare ? 'join_shared_project' : 'join_shared_setlist';

      // Right after sign-in the auth token isn't always attached to the very
      // first RPC call, so the first import can fail while a second succeeds.
      // Retry once after a short delay so a single tap is enough.
      let lastError: unknown = null;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        if (!pageActive.current || !transition.isCurrent(ticket)) return;
        const { data, error } = await supabase.rpc(rpcName, { p_token: token });
        if (!pageActive.current || !transition.isCurrent(ticket)) return;
        if (!error) {
          // The invitation owns the target; a changed response cannot animate a different resource.
          const id = typeof data === 'string' ? data : resource.id;
          if (id !== resource.id) throw new Error(language === 'zh' ? '邀請內容已變更，請重新開啟連結。' : 'The invitation changed. Please reopen the link.');
          openResource(id);
          return;
        }
        lastError = error;
        if (attempt === 0) {
          await supabase.auth.getSession();
          await new Promise((resolve) => setTimeout(resolve, 700));
        }
      }
      throw lastError;
    } catch (error) {
      if (!pageActive.current || (ticket !== null && !transition.isCurrent(ticket))) return;
      const reason = error instanceof Error ? error.message.trim() : '';
      cancelTransition();
      const resourceLabel = payload?.project
        ? (language === 'zh' ? '專案' : 'project')
        : (language === 'zh' ? '歌單' : 'setlist');
      setJoinError(
        reason
          ? (language === 'zh' ? `無法加入${resourceLabel}：${reason}` : `Unable to join ${resourceLabel}: ${reason}`)
          : (language === 'zh' ? `無法加入${resourceLabel}，請稍後再試。` : `Unable to join ${resourceLabel}. Please try again.`)
      );
    } finally {
      if (generation === actionGeneration.current) {
        actionInFlight.current = false;
        if (pageActive.current) setIsJoining(false);
      }
    }
  };

  const handleSignIn = async (event?: MouseEvent<HTMLButtonElement>) => {
    if (actionInFlight.current) return;
    actionInFlight.current = true;
    const generation = ++actionGeneration.current;
    let ticket: number | null = null;
    setIsSigningIn(true);
    setJoinError(null);
    try {
      if (resource && event) {
        ticket = await transition.cover(resource, event, 'auth');
        if (ticket === null || !pageActive.current || !transition.isCurrent(ticket)) return;
        await signInWithGoogleRedirect(invitationPath(token), { ...resource, motion: transition.motion() });
      } else await signInWithGoogleRedirect(invitationPath(token));
    } catch (error) {
      const reason = error instanceof Error ? error.message.trim() : '';
      if (!pageActive.current || (ticket !== null && !transition.isCurrent(ticket))) return;
      cancelTransition();
      setJoinError(
        reason
          ? (language === 'zh' ? `無法登入：${reason}` : `Unable to sign in: ${reason}`)
          : (language === 'zh' ? '無法登入，請稍後再試。' : 'Unable to sign in. Please try again.')
      );
    } finally {
      if (generation === actionGeneration.current) {
        actionInFlight.current = false;
        if (pageActive.current) setIsSigningIn(false);
      }
    }
  };

  const isSongShare = !isLoading && !errorMessage && Boolean(payload?.song || payload?.songBundle);
  const selectedBundleSong = payload?.songBundle?.songs.find((item) => item.id === selectedBundleSongId)
    ?? payload?.songBundle?.songs[0]
    ?? null;
  const songCount = payload?.songBundle?.songs.length ?? (payload?.song ? 1 : 0);
  const songImport = songCount > 0 && (
    <SharedSongImport key={JSON.stringify([token, authUserId])} token={token} language={language} songCount={songCount}
      userId={authUserId} authReady={authReady} isSigningIn={isSigningIn} signInError={joinError} onSignIn={() => void handleSignIn()} />
  );

  if (!isLoading && !errorMessage && resource) return <InvitationPage
    setlist={payload?.setlist} project={payload?.project} language={language} onLanguage={setLanguage}
    signedIn={Boolean(authUserId)} account={account} checking={!authReady || Boolean(authUserId && !membershipReady)}
    access={access} onRetryAccess={() => { setCheckedAccess(null); setAccessRetry(count => count + 1); }} busy={isJoining || isSigningIn} error={joinError} refreshFailed={refreshFailed}
    inAppBrowser={isInAppBrowser} linkCopied={linkCopied} onCopy={() => void handleCopyShareLink()}
    onSignIn={event => void handleSignIn(event)} onJoin={event => void handleJoin(event)} onOpen={event => void handleOpen(event)}
  />;

  return (
    <main className="h-dvh overflow-y-auto bg-[radial-gradient(circle_at_top,_rgba(46,140,94,0.12),_transparent_42%),linear-gradient(180deg,_#fafaf9_0%,_#f5f5f4_100%)] px-4 py-8 sm:px-6 lg:px-8 dark:bg-[var(--color-canvas)]">
      <div className={`mx-auto ${isSongShare ? 'max-w-6xl' : 'max-w-md'}`}>
        <div className="rounded-[2rem] border border-stone-200/80 bg-white/95 p-3 shadow-[0_25px_80px_rgba(28,25,23,0.08)] sm:p-6">

          {/* Header bar */}
          <div className="mb-6 flex items-center justify-between">
            <div className="text-xs font-semibold text-stone-500">{APP_NAME}</div>
            <div className="inline-flex items-center rounded-full border border-stone-200 bg-stone-50 p-0.5 text-xs font-bold text-stone-500">
              <button
                type="button"
                onClick={() => setLanguage('zh')}
                className={`ui-press rounded-full px-2.5 py-1 transition-colors ${language === 'zh' ? 'bg-indigo-600 text-white' : 'hover:text-stone-900'}`}
              >
                中文
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`ui-press rounded-full px-2.5 py-1 transition-colors ${language === 'en' ? 'bg-indigo-600 text-white' : 'hover:text-stone-900'}`}
              >
                EN
              </button>
            </div>
          </div>

          {isInAppBrowser && (
            <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
              <div className="text-sm font-bold text-amber-800">
                {language === 'zh' ? '請用系統瀏覽器開啟' : 'Open in your browser'}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-amber-700">
                {language === 'zh'
                  ? (isLineBrowser
                      ? '偵測到你正在 LINE 內建瀏覽器開啟，Google 登入會被視為不安全而失敗。請點右上角「⋯」選單 →「用其他瀏覽器開啟」，或複製連結到 Safari／Chrome 開啟。'
                      : '偵測到你正在 App 內建瀏覽器開啟，Google 登入可能會失敗。請複製連結到 Safari／Chrome 等系統瀏覽器開啟。')
                  : (isLineBrowser
                      ? 'You are in LINE’s in-app browser, which blocks Google sign-in. Tap the “⋯” menu → “Open in other browser”, or copy the link into Safari/Chrome.'
                      : 'You are in an in-app browser that can block Google sign-in. Copy the link and open it in Safari/Chrome.')}
              </p>
              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className="ui-press mt-2 inline-flex items-center rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-800 transition-colors hover:bg-amber-100"
              >
                {linkCopied
                  ? (language === 'zh' ? '已複製連結 ✓' : 'Link copied ✓')
                  : (language === 'zh' ? '複製連結' : 'Copy link')}
              </button>
            </div>
          )}

          {payload && !errorMessage && (
            <p role="status" className={`mb-3 text-xs ${refreshFailed ? 'text-amber-700' : 'text-stone-400'}`}>
              {refreshFailed
                ? (language === 'zh' ? '更新暫時中斷，顯示上次載入的內容；連線恢復後會自動更新。' : 'Updates interrupted. Showing the last loaded version; updates will resume automatically.')
                : (language === 'zh' ? '自動更新中 · 儲存後約 5 秒可看到變更' : 'Auto-updating · Updates about 5 seconds after changes are saved')}
            </p>
          )}

          {isLoading ? (
            <div className="py-12 text-center text-sm text-stone-400">
              {language === 'zh' ? '載入中...' : 'Loading...'}
            </div>
          ) : errorMessage ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-6 py-12 text-center text-sm font-medium text-rose-700">
              {errorMessage}
            </div>
          ) : payload?.songBundle && selectedBundleSong ? (
            <>
              <div className="mb-1 text-xs font-semibold text-stone-500">
                {language === 'zh' ? '歌曲分享' : 'Shared Songs'}
              </div>
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="text-3xl font-bold tracking-tight tabular-nums text-stone-900">
                    {language === 'zh' ? `${payload.songBundle.songs.length} 首歌曲` : `${payload.songBundle.songs.length} Songs`}
                  </h1>
                  <p className="mt-1 text-sm text-stone-500">
                    {language === 'zh' ? '點選曲名可預覽和弦譜。' : 'Select a song to preview its chart.'}
                  </p>
                </div>
                {(selectedBundleSong.song.lyricsDoc?.chinese?.trim() || selectedBundleSong.song.lyricsDoc?.english?.trim()) ? (
                  <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1 text-sm font-semibold shadow-sm">
                    <button type="button" aria-pressed={!showSharedLyrics} onClick={() => setShowSharedLyrics(false)} className={`ui-press rounded-lg px-3 py-1.5 transition-colors ${!showSharedLyrics ? 'bg-indigo-600 text-white' : 'text-stone-600 hover:text-stone-900'}`}>
                      {language === 'zh' ? '和弦譜' : 'Chart'}
                    </button>
                    <button type="button" aria-pressed={showSharedLyrics} onClick={() => setShowSharedLyrics(true)} className={`ui-press rounded-lg px-3 py-1.5 transition-colors ${showSharedLyrics ? 'bg-indigo-600 text-white' : 'text-stone-600 hover:text-stone-900'}`}>
                      {language === 'zh' ? '歌詞' : 'Lyrics'}
                    </button>
                  </div>
                ) : null}
              </div>

              {songImport}
              <div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
                <div className="max-h-[70vh] space-y-2 overflow-y-auto rounded-2xl border border-stone-200 bg-stone-50 p-2">
                  {payload.songBundle.songs.map((item, index) => (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={item.id === selectedBundleSong.id}
                      onClick={() => {
                        setSelectedBundleSongId(item.id);
                        setShowSharedLyrics(false);
                      }}
                      className={`ui-press flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors ${item.id === selectedBundleSong.id ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-stone-800 hover:bg-indigo-50'}`}
                    >
                      <span className={`w-5 shrink-0 text-right text-xs font-bold tabular-nums ${item.id === selectedBundleSong.id ? 'text-indigo-200' : 'text-stone-400'}`}>{index + 1}</span>
                      <span className="min-w-0 flex-1 truncate text-sm font-bold">{item.title}</span>
                    </button>
                  ))}
                </div>
                <div className="min-w-0">
                  <div className="mb-3 flex flex-wrap items-center gap-x-3">
                    <h2 className="min-w-0 flex-[1_1_11rem] break-words text-xl font-bold text-stone-900">{selectedBundleSong.title}</h2>
                    <span className="contents" ref={setAuditionHost} />
                  </div>
                  <div className="overflow-hidden rounded-[1.5rem] border border-stone-200 bg-white p-1 shadow-sm sm:p-6">
                    <SharedSongPreview key={selectedBundleSong.id} identity={selectedBundleSong.id} song={selectedBundleSong.song} language={language}
                    lyrics={showSharedLyrics} triggerHost={auditionHost} userId={authUserId}/>
                  </div>
                </div>
              </div>
            </>
          ) : payload?.song ? (
            <>
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <h1 className="min-w-0 flex-[1_1_11rem] break-words text-3xl font-bold tracking-tight text-stone-900">
                  {payload.song.title}
                </h1>
                <span className="contents" ref={setAuditionHost} />
                {(payload.song.song.lyricsDoc?.chinese?.trim() || payload.song.song.lyricsDoc?.english?.trim()) ? (
                  <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1 text-sm font-semibold shadow-sm">
                    <button
                      type="button"
                      aria-pressed={!showSharedLyrics}
                      onClick={() => setShowSharedLyrics(false)}
                      className={`ui-press rounded-lg px-3 py-1.5 transition-colors ${!showSharedLyrics ? 'bg-indigo-600 text-white' : 'text-stone-600 hover:text-stone-900'}`}
                    >
                      {language === 'zh' ? '和弦譜' : 'Chart'}
                    </button>
                    <button
                      type="button"
                      aria-pressed={showSharedLyrics}
                      onClick={() => setShowSharedLyrics(true)}
                      className={`ui-press rounded-lg px-3 py-1.5 transition-colors ${showSharedLyrics ? 'bg-indigo-600 text-white' : 'text-stone-600 hover:text-stone-900'}`}
                    >
                      {language === 'zh' ? '歌詞' : 'Lyrics'}
                    </button>
                  </div>
                ) : null}
              </div>
              {songImport}
              <div className="overflow-hidden rounded-[1.5rem] border border-stone-200 bg-white p-1 shadow-sm sm:p-6">
                <SharedSongPreview key={payload.song.id} identity={payload.song.id} song={payload.song.song} language={language}
                    lyrics={showSharedLyrics} triggerHost={auditionHost} userId={authUserId}/>
              </div>
            </>
          ) : payload?.songBundle ? (
            <p className="py-8 text-center text-sm text-stone-600">{language === 'zh' ? '這個分享連結目前沒有可匯入的歌曲。' : 'There are no songs to import from this link.'}</p>
          ) : null}

        </div>
      </div>
    </main>
  );
}
