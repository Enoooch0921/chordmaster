import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { PENDING_SYNC_STORAGE_KEY } from '../lib/workspace';
import LegacyDraftRecovery from './LegacyDraftRecovery';

afterEach(() => localStorage.clear());

it('requires confirmation, prevents duplicate restores and offers retry without exposing storage keys', async () => {
  const raw = JSON.stringify({ songs: [], setlists: [], savedAt: 1 });
  localStorage.setItem(PENDING_SYNC_STORAGE_KEY, raw);
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
  let fail!: (error: Error) => void;
  const operation = new Promise<void>((_, reject) => { fail = reject; });
  const recover = vi.fn().mockReturnValueOnce(operation).mockResolvedValue(undefined);
  render(<LegacyDraftRecovery account="owner@example.invalid" enabled onRecover={recover} />);
  const button = screen.getByRole('button', { name: '確認帳號並恢復' });
  button.focus();
  await userEvent.keyboard('{Enter}');
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining('owner@example.invalid'));
  expect(recover).not.toHaveBeenCalled();
  fireEvent.click(button);
  fireEvent.click(button);
  await waitFor(() => expect(button).toBeDisabled());
  expect(recover).toHaveBeenCalledExactlyOnceWith(raw);
  await act(async () => fail(new DOMException('private-key', 'QuotaExceededError')));
  expect(screen.getByRole('alert')).toHaveTextContent('請先下載備份');
  expect(screen.queryByText(/private-key/)).toBeNull();
  expect(localStorage.getItem(PENDING_SYNC_STORAGE_KEY)).toBe(raw);
  await userEvent.click(button);
  expect(recover).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole('button', { name: '確認帳號並恢復' })).toBeNull();
});
