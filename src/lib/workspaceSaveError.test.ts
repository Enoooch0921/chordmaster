import { expect, it } from 'vitest';
import { workspaceSaveError } from './workspaceSaveError';

it('describes permission failures without echoing the raw database message', () => {
  for (const failure of [{ code: '42501', message: 'server detail' }, Object.assign(new Error('server detail'), { code: '42501' })]) {
    expect(workspaceSaveError(failure, 'zh')).toBe('目前權限無法儲存這項修改。 (42501)');
  }
});

it('distinguishes a missing reply from a confirmed refusal', () => {
  expect(workspaceSaveError(new TypeError('Failed to fetch'), 'zh')).toContain('未收到雲端儲存確認');
  expect(workspaceSaveError({ code: '40001' }, 'zh')).toContain('雲端版本已變更');
  expect(workspaceSaveError({ code: 'PT409' }, 'zh')).toContain('雲端版本已變更');
});
