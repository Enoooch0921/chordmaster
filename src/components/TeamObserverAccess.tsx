import { useEffect, useState } from 'react';
import type { AppLanguage, TeamObserverSnapshot } from '../types';
import TeamObserverDialog from './TeamObserverDialog';

interface Props {
  language: AppLanguage;
  libraryId: string;
  teamName: string;
  load: (libraryId: string) => Promise<TeamObserverSnapshot>;
  onClose: () => void;
}

export default function TeamObserverAccess({ language, libraryId, teamName, load, onClose }: Props) {
  const [snapshot, setSnapshot] = useState<TeamObserverSnapshot | null>(null);
  const [failure, setFailure] = useState<'denied' | 'network' | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let generation = 0;
    let pending = false;
    const refresh = async () => {
      if (document.hidden || pending) return;
      const request = ++generation;
      pending = true;
      try {
        const result = await load(libraryId);
        if (request === generation) { setSnapshot(result); setFailure(null); }
      } catch (error) {
        if (request !== generation) return;
        setSnapshot(null);
        setFailure((error as { code?: string } | null)?.code === '42501' ? 'denied' : 'network');
      } finally {
        if (request === generation) pending = false;
      }
    };
    const visibilityChanged = () => {
      if (!document.hidden) { void refresh(); return; }
      generation++;
      pending = false;
      setSnapshot(null);
    };
    void refresh();
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', visibilityChanged);
    return () => {
      generation++;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', visibilityChanged);
    };
  }, [libraryId, load, retry]);

  const zh = language === 'zh';
  const error = failure === 'denied' ? (zh ? '此帳號目前沒有查看這份團隊名單的權限。' : 'Your account currently has no access to this team directory.')
    : failure === 'network' ? (zh ? '無法載入團隊名單，請重新整理。' : 'Could not load the team directory. Please retry.') : null;
  return <TeamObserverDialog language={language} teamName={teamName} snapshot={snapshot} loading={!snapshot && !error} error={error}
    onClose={onClose} onRetry={() => { setFailure(null); setRetry(value => value + 1); }}/>;
}
