import { beforeEach, expect, it, vi } from 'vitest';
import { formatTeamSaveDiagnostic, markTeamSaveOperation, readTeamSaveDiagnostics, recordTeamSaveDiagnostic, subscribeTeamSaveDiagnostics } from './teamSaveDiagnostics';
import { isTemporaryWorkspaceFailure, withWorkspaceResponseStatus } from './workspaceSaveError';

beforeEach(() => localStorage.clear());

it('keeps only diagnostic facts when the SDK returns a private message and a separate HTTP status', async () => {
  const error = Object.freeze({ message: 'Bearer secret, private song title, https://private.invalid', code: 'PGRST003', details: 'payload', hint: 'private-field' });
  expect(withWorkspaceResponseStatus(error, 504)).toBe(error);
  const row = recordTeamSaveDiagnostic('account','library',markTeamSaveOperation(error, 'save-setlist'));
  expect(row).toMatchObject({ operation: 'save-setlist', reason: 'busy', status: 504, code: 'PGRST003' });
  expect(formatTeamSaveDiagnostic(row, 'zh')).toMatch(/儲存歌單.+資料庫連線.+PGRST003 \/ HTTP 504/);
  const stored = JSON.parse(localStorage.getItem(localStorage.key(0)!)!);
  expect(Object.keys(stored).sort()).toEqual(['at','code','operation','reason','status']);
  vi.resetModules();
  const reloaded = await import('./teamSaveDiagnostics');
  expect(reloaded.readTeamSaveDiagnostics('account','library')).toEqual([row]);
  expect(reloaded.readTeamSaveDiagnostics('account','elsewhere')).toEqual([]);
  expect(reloaded.readTeamSaveDiagnostics('someone-else','library')).toEqual([]);
});

it('bounds history per workspace and across the device while preserving other storage', () => {
  localStorage.setItem('unrelated', 'keep');
  for (let i=0; i<10; i++) recordTeamSaveDiagnostic('account', 'team', new Error('detail'));
  expect(readTeamSaveDiagnostics('account','team')).toHaveLength(6);
  for (let i=0; i<45; i++) recordTeamSaveDiagnostic('account', 'team-'+i, {code:'token-not-a-code'});
  expect(localStorage.length).toBe(37);
  expect(localStorage.getItem('unrelated')).toBe('keep');
  expect(readTeamSaveDiagnostics('account','team-44')[0].code).toBeUndefined();
  expect(recordTeamSaveDiagnostic('account','team-44',{code:'12345'}).code).toBeUndefined();
});

it('skips damaged or unexpected persisted fields and only notifies the subscribed scope', () => {
  const call = vi.fn();
  const unsubscribe = subscribeTeamSaveDiagnostics('a:b','c',call);
  recordTeamSaveDiagnostic('a','b:c',{},'save-project');
  expect(call).not.toHaveBeenCalled();
  recordTeamSaveDiagnostic('a:b','c',{},'save-project');
  const key = Object.keys(localStorage).find(id => id.endsWith(encodeURIComponent(JSON.stringify(['a:b','c']))))!;
  expect(call).toHaveBeenCalledTimes(1);
  localStorage.setItem(key, '{"at":1,"operation":"__proto__","reason":"unknown"}');
  expect(readTeamSaveDiagnostics('a:b','c')).toEqual([]);
  window.dispatchEvent(new StorageEvent('storage', {key}));
  expect(call).toHaveBeenCalledTimes(2);
  unsubscribe();
  window.dispatchEvent(new StorageEvent('storage', {key:null}));
  expect(call).toHaveBeenCalledTimes(2);
});

it('continues to report failures if this browser cannot write local storage', () => {
  const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
  try {
    const row = recordTeamSaveDiagnostic('blocked-account','team',new TypeError('Load failed'),'retry-setlist');
    expect(readTeamSaveDiagnostics('blocked-account','team')).toEqual([row]);
    expect(row.reason).toBe('network');
  } finally { blocked.mockRestore(); }
});

it('does not turn a definite rejection into a temporary transport error when server text mentions a timeout', () => {
  for (const failure of [{ code: '42501' }, { code: '23505' }, { code: '40001' }, { status: 400 }]) {
    expect(isTemporaryWorkspaceFailure({ ...failure, message: 'timeout in private data' })).toBe(false);
  }
  expect(isTemporaryWorkspaceFailure(withWorkspaceResponseStatus({code:'',message:'untrusted'},502))).toBe(true);
  expect(isTemporaryWorkspaceFailure({code:'',status:0,message:'TypeError: Failed to fetch'})).toBe(true);
});
