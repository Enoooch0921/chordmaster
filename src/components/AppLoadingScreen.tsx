import { useEffect, useState } from 'react';

/** After this long without finishing, tell the user the connection is slow. */
export const APP_LOADING_SLOW_MS = 6000;

/** Keep this markup in sync with the pre-React loading screen in index.html. */
export default function AppLoadingScreen({
  message = '正在載入歌譜…', error, onRetry, retryLabel = '重試', slowHint = '連線較慢，仍在嘗試連線到伺服器…'
}: { message?: string; error?: string | null; onRetry?: () => void; retryLabel?: string; slowHint?: string }) {
  const [isSlow, setIsSlow] = useState(false);
  useEffect(() => {
    if (error) return;
    setIsSlow(false);
    const timer = setTimeout(() => setIsSlow(true), APP_LOADING_SLOW_MS);
    return () => clearTimeout(timer);
  }, [error, message]);

  const recovery = error ?? (isSlow ? slowHint : null);
  return (
    <div className={`app-loading${error ? ' app-loading--error' : isSlow ? ' app-loading--slow' : ''}`} role="status" aria-live="polite" aria-label={message} aria-description={`v${__APP_VERSION__}`}>
      <div className="app-loading__content" aria-hidden="true">
        <img className="app-loading__logo" src={`${import.meta.env.BASE_URL}logo.svg`} width="80" height="80" alt="" />
        <div className="app-loading__name">ChordMaster</div>
        <div className="app-loading__version">v{__APP_VERSION__}</div>
        <div className="app-loading__message">{message}</div>
      </div>
      {recovery && <div className="app-loading__recovery">
        <p>{recovery}</p>
        {onRetry && <button type="button" onClick={onRetry}>{retryLabel}</button>}
      </div>}
    </div>
  );
}
