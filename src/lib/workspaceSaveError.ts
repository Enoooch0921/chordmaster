import type { AppLanguage } from '../types';

const responseStatuses = new WeakMap<object, number>();

// PostgREST puts HTTP status on the response, not on the error it returns.
// Keep the original thrown object for callers that inspect its type/code.
export function withWorkspaceResponseStatus<T>(error: T, status: number | undefined): T {
  if (error && typeof error === 'object' && typeof status === 'number') responseStatuses.set(error, status);
  return error;
}

export function workspaceFailureStatus(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return;
  const status = responseStatuses.get(error) ?? (error as { status?: number }).status;
  return typeof status === 'number' && Number.isInteger(status) && (status === 0 || (status >= 400 && status <= 599)) ? status : undefined;
}

// Only known machine codes can leave an error object, even if the provider
// unexpectedly puts record data or a short secret in its code field.
const serverCodes = new Set([
  '08000', '08001', '08003', '08004', '08006', '08007', '08P01', '22001', '22007', '22023', '22P02',
  '23000', '23502', '23503', '23505', '23514', '23P01', '25006', '28000', '28P01', '40001', 'PT409', '40P01',
  '42501', '42601', '42703', '42883', '42P01', '53000', '53100', '53200', '53300', '53400', '55P03',
  '57014', '57P01', '57P02', '57P03', '58030', 'P0001', 'XX000',
  'ENOSPC', 'ETIMEDOUT', 'ECONNRESET', 'ECONNREFUSED', 'request_timeout'
]);

// Conflicts are raised as PT409. PostgREST replays 40001 without a limit, so
// that code only remains for local conflicts and genuine server failures.
export const isRevisionConflictCode = (code: unknown): boolean => code === '40001' || code === 'PT409';

export function workspaceFailureCode(error: unknown): string | undefined {
  const code = error && typeof error === 'object' ? (error as { code?: unknown }).code : undefined;
  if (typeof code === 'string' && (serverCodes.has(code) || /^PGRST\d{3}$/.test(code))) return code;
}

const failureText = {
  'device-full': ['裝置的儲存空間不足，請釋放空間後重試。', 'Device storage is full. Free some space and try again.'],
  'device-unavailable': ['瀏覽器無法寫入本機草稿，請保留這個分頁。', 'The browser could not write the local draft. Keep this tab open.'],
  auth: ['登入狀態需要重新確認。', 'Your sign-in needs to be verified.'],
  permission: ['目前權限無法儲存這項修改。', 'Your current permissions do not allow this change.'],
  revision: ['雲端版本已變更，請先比對歌單。', 'The cloud version changed. Review the setlist before saving.'],
  constraint: ['修改的項目與雲端資料衝突。', 'An edited item conflicts with cloud data.'],
  storage: ['雲端儲存空間不足。', 'Cloud storage is full.'],
  busy: ['雲端暫時無法取得資料庫連線。', 'A database connection is temporarily unavailable.'],
  limit: ['雲端暫時限制請求次數。', 'The server is temporarily rate limiting requests.'],
  service: ['雲端服務暫時無法完成儲存。', 'The server temporarily could not complete the save.'],
  offline: ['裝置已離線。', 'The device was offline.'],
  network: ['未收到雲端儲存確認。', 'The server did not confirm the save.'],
  unknown: ['無法判斷這次儲存失敗的原因。', 'The cause of this save failure could not be determined.']
} as const;
export type WorkspaceFailureReason = keyof typeof failureText;

export function isWorkspaceFailureReason(value: unknown): value is WorkspaceFailureReason {
  return typeof value === 'string' && Object.hasOwn(failureText, value);
}

export function workspaceFailureReason(error: unknown): WorkspaceFailureReason {
  const status = workspaceFailureStatus(error);
  const code = workspaceFailureCode(error) ?? '';
  const source = error && typeof error === 'object' ? error as { message?: unknown; name?: unknown } : {};
  const message = typeof source.message === 'string' ? source.message : '';
  if (source.name === 'OfflineError') return 'offline';
  if (status === 401 || code === 'PGRST301' || code === 'PGRST303') return 'auth';
  if (status === 403 || code === '42501' || /目前權限|Your current role cannot/.test(message)) return 'permission';
  if (isRevisionConflictCode(code) || /^(?:History conflict:|The cloud setlist changed)/i.test(message)) return 'revision';
  if (code.startsWith('23') || status === 409) return 'constraint';
  if (code === '53100' || code === 'ENOSPC' || /no space left on device|disk (?:is )?full/i.test(message)) return 'storage';
  if (/^(?:PGRST00[0-3]|53300)$/.test(code)) return 'busy';
  if (status === 429) return 'limit';
  if (status === 408 || status === 504 || code === 'request_timeout' || code === '57014' || source.name === 'TimeoutError') return 'network';
  if (status !== undefined && status >= 500) return 'service';
  if (code.startsWith('08') || ['ETIMEDOUT','ECONNRESET','ECONNREFUSED'].includes(code)
    || ((status === undefined || status === 0) && /timed?\s*out|timeout|failed to fetch|fetch failed|load failed|network(error| request failed)|bad gateway|service unavailable/i.test(message))) return 'network';
  return 'unknown';
}

export function isWorkspaceAccessDenied(error: unknown): boolean {
  const reason = workspaceFailureReason(error);
  return reason === 'auth' || reason === 'permission';
}

export function isTemporaryWorkspaceFailure(error: unknown): boolean {
  const reason = workspaceFailureReason(error);
  return reason === 'storage' || reason === 'busy' || reason === 'limit' || reason === 'service' || reason === 'network' || reason === 'offline';
}

// Construct all display text from our own vocabulary. Provider messages can contain record values, SQL and URLs.
export function workspaceFailureText(reason: WorkspaceFailureReason, language: AppLanguage): string {
  return failureText[reason][language === 'zh' ? 0 : 1];
}

export function workspaceSaveError(error: unknown, language: AppLanguage): string {
  const detail = workspaceFailureText(workspaceFailureReason(error), language);
  const code = workspaceFailureCode(error);
  return code ? `${detail} (${code})` : detail;
}
