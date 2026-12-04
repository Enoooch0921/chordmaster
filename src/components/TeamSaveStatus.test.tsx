import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { recordTeamSaveDiagnostic } from '../lib/teamSaveDiagnostics';
import { TeamSaveStatus, teamSaveLabels } from './TeamSaveStatus';

it('keeps prior failures readable after a successful sync and isolates them by team and account', async () => {
  const user = userEvent.setup();
  const status = (userId: string, libraryId: string) => <TeamSaveStatus language="zh" draftStatus="idle"
    cloudStatus="saved" labels={teamSaveLabels('zh', 'idle', 'saved')} error={null} diagnosticScope={{ userId, libraryId }} />;
  const { rerender, unmount } = render(status('member-a', 'sunday'));
  expect(screen.queryByRole('button', { name: '本機同步紀錄' })).toBeNull();
  act(() => { recordTeamSaveDiagnostic('member-a', 'sunday', { status: 403, code: '42501', message: 'private score title' }); });
  const disclosure = screen.getByRole('button', { name: '本機同步紀錄' });
  disclosure.focus();
  await user.keyboard('{Enter}');
  const history = screen.getByRole('list', { name: '同步失敗紀錄' });
  expect(within(history).getByRole('listitem')).toHaveTextContent('42501');
  expect(history.querySelector('time')?.dateTime).toBeTruthy();
  expect(screen.queryByText(/private score title/)).toBeNull();
  expect(screen.getByRole('status')).toHaveTextContent('已同步');
  rerender(status('member-a', 'another-team'));
  expect(screen.queryByRole('button', { name: '本機同步紀錄' })).toBeNull();
  rerender(status('member-b', 'sunday'));
  expect(screen.queryByRole('button', { name: '本機同步紀錄' })).toBeNull();
  unmount();
  render(status('member-a', 'sunday'));
  expect(screen.getByRole('button', { name: '本機同步紀錄' })).toHaveAttribute('aria-expanded', 'false');
});
