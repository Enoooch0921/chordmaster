import { useRef, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { PENDING_SYNC_STORAGE_KEY } from '../lib/workspace';
import { RecoveryBlocked } from '../lib/legacyDraftRecovery';
import { downloadRecoveryData } from '../lib/recovery';
import { useAppDialog } from './ui/AppDialogProvider';

function readLegacy() {
  try { return window.localStorage.getItem(PENDING_SYNC_STORAGE_KEY); }
  catch { return null; }
}

export default function LegacyDraftRecovery({ account, enabled, onRecover }: {
  account?: string; enabled: boolean; onRecover: (raw: string) => Promise<void>;
}) {
  const appDialog = useAppDialog();
  const [legacy, setLegacy] = useState(readLegacy);
  const [error, setError] = useState<string | null>(null);
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  if (!legacy || !enabled || !account) return null;

  const recover = async () => {
    if (locked.current) return;
    locked.current = true;
    setError(null);
    try {
      if (!await appDialog.confirm({
        title: '恢復舊版備份',
        message: `確認這份備份屬於 ${account}？雲端已有的資料會保留，備份中較新且內容不同的項目會另存副本。`,
        confirmLabel: '恢復到個人區',
        cancelLabel: '取消',
      })) return;
      setBusy(true);
      await onRecover(legacy);
      setLegacy(null);
    } catch (cause) {
      setError(cause instanceof RecoveryBlocked ? cause.message :
        cause instanceof DOMException && cause.name === 'QuotaExceededError'
          ? '裝置儲存空間不足。請先下載備份，騰出空間後再試。'
          : '尚未確認恢復完成。請先下載備份，確認網路連線後再試。');
    } finally {
      setBusy(false);
      locked.current = false;
    }
  };
  return <aside role="status" aria-live="polite" className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[100] mx-auto max-h-[80dvh] max-w-xl overflow-y-auto overscroll-contain rounded-2xl border border-amber-200 bg-white p-4 text-sm text-gray-900 shadow-lg">
    <p className="font-semibold">找到尚未同步的舊版備份</p>
    <p className="mt-1 text-gray-600 [overflow-wrap:anywhere]">請確認備份屬於 {account}。恢復到個人區時會保留雲端原件。</p>
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <button type="button" disabled={busy} className="ui-press touch-manipulation inline-flex min-h-10 items-center gap-2 rounded-lg bg-indigo-700 px-3 py-1.5 font-semibold text-white transition-colors hover:bg-indigo-800 disabled:cursor-wait" onClick={recover}>
        {busy && <LoaderCircle aria-hidden="true" size={16} className="motion-safe:animate-spin" />}
        {busy ? '正在恢復…' : '確認帳號並恢復'}
      </button>
      <button type="button" className="ui-press touch-manipulation min-h-10 rounded-lg border border-gray-200 px-3 py-1.5 font-semibold transition-colors hover:bg-gray-50" onClick={async () => {
        try { await downloadRecoveryData(JSON.parse(legacy), 'ChordMaster-legacy-draft.json'); }
        catch { setError('無法下載備份。請保留網站資料，確認裝置空間後再試。'); }
      }}>下載備份</button>
      <button type="button" disabled={busy} className="ui-press touch-manipulation min-h-10 rounded-lg px-2 py-1.5 font-medium text-gray-600 transition-colors hover:bg-gray-100" onClick={() => setLegacy(null)}>稍後處理</button>
    </div>
    {error && <p role="alert" className="mt-2 text-red-700">{error}</p>}
  </aside>;
}
