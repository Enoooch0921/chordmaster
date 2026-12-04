import { Cloud, HardDrive, LoaderCircle } from 'lucide-react';
import type { TeamDraftStatus } from '../hooks/useTeamWorkspaceDraft';
import type { AppLanguage } from '../types';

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

export function TeamSaveStatus({ labels, draftStatus, cloudStatus, error, action }: {
  labels: ReturnType<typeof teamSaveLabels>; draftStatus: keyof typeof draftLabels; cloudStatus: TeamCloudStatus; error: string | null;
  action?: { label: string; onClick: () => void };
}) {
  const progressIcon = <LoaderCircle aria-hidden="true" size={13} className="shrink-0 motion-safe:animate-spin" />;
  const muted = 'text-gray-600 dark:text-[color:var(--color-text-muted)]';
  const failure = 'text-rose-700 dark:text-rose-300';
  const saved = 'text-emerald-700 dark:text-emerald-300';
  return <div className="min-w-0 text-xs leading-5" data-team-save-status>
    <div role="status" aria-atomic="true">
      <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-3">
        <dt className={`flex items-center gap-1.5 ${muted}`}><HardDrive aria-hidden="true" size={13} />{labels.draftLabel}</dt>
        <dd className={`flex items-center gap-1.5 font-medium ${draftStatus === 'failed' || draftStatus === 'unreadable' ? failure : draftStatus === 'saved' || draftStatus === 'recoverable' ? saved : muted}`}>
          {draftStatus === 'saving' && progressIcon}{labels.draftValue}
        </dd>
        <dt className={`flex items-center gap-1.5 ${muted}`}><Cloud aria-hidden="true" size={13} />{labels.cloudLabel}</dt>
        <dd className={`flex items-center gap-1.5 font-medium ${cloudStatus === 'failed' ? failure : cloudStatus === 'saved' ? saved : muted}`}>
          {cloudStatus === 'syncing' && progressIcon}{labels.cloudValue}
        </dd>
      </dl>
      {error && <p className={`mt-1 break-words ${failure}`}>{error}</p>}
    </div>
    {action && <button type="button" className="ui-press min-h-10 rounded px-1 font-semibold text-indigo-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:text-indigo-300" onClick={action.onClick}>{action.label}</button>}
  </div>;
}
