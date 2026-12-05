import { useEffect, useId, useState } from 'react';
import { ChevronDown, Cloud, HardDrive, LoaderCircle } from 'lucide-react';
import type { TeamDraftStatus } from '../hooks/useTeamWorkspaceDraft';
import { formatTeamSaveDiagnostic, readTeamSaveDiagnostics, subscribeTeamSaveDiagnostics } from '../lib/teamSaveDiagnostics';
import type { AppLanguage } from '../types';
import { AnimatedDisclosure } from './ui/InteractionMotion';

type Label = { zh: string; en: string };
const draftLabels = {
  checking: { zh: '確認中…', en: 'Checking…' },
  idle: { zh: '無待存修改', en: 'No pending edits' },
  saving: { zh: '備份中…', en: 'Backing up…' },
  saved: { zh: '已備份', en: 'Backed up' },
  failed: { zh: '備份失敗', en: 'Backup failed' },
  unreadable: { zh: '無法讀取', en: 'Cannot read draft' },
  recoverable: { zh: '已備份，可恢復', en: 'Ready to restore' },
  editing: { zh: '編輯中，尚未備份', en: 'Editing, not backed up' },
} satisfies Record<TeamDraftStatus | 'editing', Label>;
const cloudLabels = {
  checking: { zh: '確認中…', en: 'Checking…' },
  saved: { zh: '已同步', en: 'Synced' },
  syncing: { zh: '同步中…', en: 'Syncing…' },
  pending: { zh: '待同步', en: 'Pending' },
  retrying: { zh: '等待自動重試', en: 'Waiting to retry' },
  manual: { zh: '等待手動儲存', en: 'Save changes to sync' },
  failed: { zh: '同步失敗', en: 'Sync failed' },
  offline: { zh: '離線，待同步', en: 'Offline, pending' },
  disconnected: { zh: '離線', en: 'Offline' },
};
export type TeamCloudStatus = keyof typeof cloudLabels;

export function teamSaveLabels(language: AppLanguage, draft: keyof typeof draftLabels, cloud: TeamCloudStatus) {
  return {
    draftLabel: language === 'zh' ? '本機草稿' : 'Local draft',
    cloudLabel: language === 'zh' ? '雲端同步' : 'Cloud sync',
    draftValue: draftLabels[draft][language],
    cloudValue: cloudLabels[cloud][language],
  };
}

type DiagnosticScope = { userId: string; libraryId: string };
const recentTime = (locale: string) => new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'medium' });
const historyTime = { zh: recentTime('zh-TW'), en: recentTime('en') };

function TeamSaveHistory({ userId, libraryId, language }: DiagnosticScope & { language: AppLanguage }) {
  const [records, setRecords] = useState(() => readTeamSaveDiagnostics(userId, libraryId));
  const [open, setOpen] = useState(false);
  const panelId = useId();
  useEffect(() => {
    const refresh = () => setRecords(readTeamSaveDiagnostics(userId, libraryId));
    const unsubscribe = subscribeTeamSaveDiagnostics(userId, libraryId, refresh);
    refresh();
    return unsubscribe;
  }, [userId, libraryId]);

  if (records.length === 0) return null;
  return <div className="min-w-0">
    <button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(value => !value)}
      className="ui-press flex min-h-10 items-center gap-1 rounded px-1 font-semibold text-gray-600 hover:text-gray-900 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:text-[color:var(--color-text-muted)] dark:hover:text-[color:var(--color-text)]">
      {language === 'zh' ? '本機同步紀錄' : 'Sync history on this device'}
      <ChevronDown aria-hidden="true" size={14} className={open ? 'rotate-180' : ''} />
    </button>
    <AnimatedDisclosure open={open} id={panelId}>
      <ol className="max-h-40 space-y-2 overflow-y-auto overscroll-contain pb-1" aria-label={language === 'zh' ? '同步失敗紀錄' : 'Failed sync attempts'}>
        {records.map((record, index) => <li key={`${record.at}-${record.operation}-${index}`} className="break-words">
          <time className="block tabular-nums text-gray-600 dark:text-[color:var(--color-text-muted)]" dateTime={new Date(record.at).toISOString()}>
            {historyTime[language].format(record.at)}
          </time>
          {formatTeamSaveDiagnostic(record, language)}
        </li>)}
      </ol>
    </AnimatedDisclosure>
  </div>;
}

export function TeamSaveStatus({ labels, draftStatus, cloudStatus, error, action, diagnosticScope, language, compact = false }: {
  labels: ReturnType<typeof teamSaveLabels>; draftStatus: keyof typeof draftLabels; cloudStatus: TeamCloudStatus; error: string | null;
  language: AppLanguage;
  diagnosticScope?: DiagnosticScope;
  action?: { label: string; onClick: () => void };
  /** One line with icons only (labels stay for screen readers), for the phone drawer. */
  compact?: boolean;
}) {
  const progressIcon = <LoaderCircle aria-hidden="true" size={13} className="shrink-0 motion-safe:animate-spin" />;
  const muted = 'text-gray-600 dark:text-[color:var(--color-text-muted)]';
  const failure = 'text-rose-700 dark:text-rose-300';
  const saved = 'text-emerald-700 dark:text-emerald-300';
  return <div className="min-w-0 text-xs leading-5" data-team-save-status>
    <div role="status" aria-atomic="true">
      <dl className={compact ? 'flex flex-wrap items-center gap-x-1.5 gap-y-0.5' : 'grid grid-cols-[auto_1fr] items-baseline gap-x-3'}>
        <dt className={`flex items-center gap-1.5 ${muted}`} title={compact ? labels.draftLabel : undefined}><HardDrive aria-hidden="true" size={13} /><span className={compact ? 'sr-only' : undefined}>{labels.draftLabel}</span></dt>
        <dd className={`flex items-center gap-1.5 font-medium ${draftStatus === 'failed' || draftStatus === 'unreadable' ? failure : draftStatus === 'saved' || draftStatus === 'recoverable' ? saved : muted}`}>
          {draftStatus === 'saving' && progressIcon}{labels.draftValue}
        </dd>
        <dt className={`flex items-center gap-1.5 ${muted} ${compact ? 'ml-2' : ''}`} title={compact ? labels.cloudLabel : undefined}><Cloud aria-hidden="true" size={13} /><span className={compact ? 'sr-only' : undefined}>{labels.cloudLabel}</span></dt>
        <dd className={`flex items-center gap-1.5 font-medium ${cloudStatus === 'failed' ? failure : cloudStatus === 'saved' ? saved : muted}`}>
          {cloudStatus === 'syncing' && progressIcon}{labels.cloudValue}
        </dd>
      </dl>
      {error && <p className={`mt-1 break-words ${failure}`}>{error}</p>}
    </div>
    {action && <button type="button" className="ui-press min-h-10 rounded px-1 font-semibold text-indigo-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:text-indigo-300" onClick={action.onClick}>{action.label}</button>}
    {diagnosticScope && <TeamSaveHistory key={JSON.stringify([diagnosticScope.userId, diagnosticScope.libraryId])} {...diagnosticScope} language={language} />}
  </div>;
}
