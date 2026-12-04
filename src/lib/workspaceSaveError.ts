import type { AppLanguage } from '../types';
import { isTemporaryWorkspaceFailure } from './sync';

// API messages can contain SQL fragments or record values. Show an actionable
// diagnosis plus the server's error code without displaying those payloads.
export function workspaceSaveError(error: unknown, language: AppLanguage): string {
  const zh = language === 'zh';
  const source = error && typeof error === 'object' ? error as { code?: unknown; status?: unknown; message?: unknown } : {};
  const code = typeof source.code === 'string' && /^(?:[0-9A-Z]{5}|PGRST\d{3})$/.test(source.code) ? source.code : '';
  const message = typeof source.message === 'string' ? source.message : '';
  let detail = zh ? '請按「儲存變更」重試。' : 'Use Save Changes to try again.';
  if (source.status === 401 || ['PGRST301', 'PGRST303'].includes(code)) {
    detail = zh ? '登入狀態需要重新確認。' : 'Your sign-in needs to be verified.';
  } else if (code === '42501' || source.status === 403 || /目前權限|Your current role cannot/.test(message)) {
    detail = zh ? '目前權限無法儲存這項修改。' : 'Your current permissions do not allow this change.';
  } else if (code === '40001') {
    detail = zh ? '雲端版本已變更，請先比對歌單。' : 'The cloud version changed. Review the setlist before saving.';
  } else if (code === '23503' || code === '23505') {
    detail = zh ? '修改的項目與雲端資料衝突。' : 'An edited item conflicts with cloud data.';
  } else if (code === '53100') {
    detail = zh ? '雲端儲存空間不足。' : 'Cloud storage is full.';
  } else if (isTemporaryWorkspaceFailure(error)) {
    detail = zh ? '未收到雲端儲存確認。請核對雲端內容後重試。' : 'No cloud save confirmation was received. Check the cloud version before retrying.';
  }
  return code ? `${detail} (${code})` : detail;
}
