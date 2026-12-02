import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import AiSetupGuide from './AiSetupGuide';

it('opens bilingual editing help without account access and keeps it open when switching AI clients', async () => {
  const user = userEvent.setup();
  const { rerender } = render(<AiSetupGuide zh={false} />);
  const summary = screen.getByText('How Do I Change Key, BPM, or Song Order?', { selector: 'summary' });
  expect(summary).toBeVisible();
  expect(summary).toHaveAttribute('id', 'setlist-edit-guide');
  const guide = summary.closest('details')!;
  expect(guide).not.toHaveAttribute('open');

  await user.click(summary);
  expect(guide).toHaveAttribute('open');
  expect(within(guide).getByText(/even if you’re a ChordMaster admin/)).toBeVisible();
  expect(within(guide).getByText('preview_setlist_changes')).toBeVisible();
  expect(within(guide).getByText(/second appearance of Grace.*96 BPM/)).toBeVisible();
  expect(within(guide).getByText(/move Waiting.*add Morning Light.*remove the second appearance/)).toBeVisible();
  expect(within(guide).getByText(/review link first.*Apply setlist changes/)).toBeVisible();
  expect(within(guide).getByText(/Move up.*Move down/)).toBeVisible();

  await user.click(screen.getByRole('radio', { name: 'Codex' }));
  rerender(<AiSetupGuide zh />);
  expect(guide).toHaveAttribute('open');
  expect(screen.getByText('怎麼改 Key、BPM 或調整歌單？')).toBe(summary);
  expect(within(guide).getByText(/同名曲庫可用曲庫 ID 辨認/)).toBeVisible();
  expect(within(guide).getByText(/套用歌單變更/)).toBeVisible();
});

it('scrolls to the editing summary when arriving from its direct link', () => {
  const previousUrl = window.location.href;
  const previousScroll = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
  const scroll = vi.fn();
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { value: scroll, configurable: true });
  window.history.replaceState(null, '', '#setlist-edit-guide');

  try {
    render(<AiSetupGuide zh={false} />);
    const summary = screen.getByText('How Do I Change Key, BPM, or Song Order?');
    expect(scroll).toHaveBeenCalledWith({ block: 'start' });
    expect(scroll.mock.contexts[0]).toBe(summary);
    expect(summary.closest('details')).not.toHaveAttribute('open');
  } finally {
    window.history.replaceState(null, '', previousUrl);
    if (previousScroll) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', previousScroll);
    else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  }
});
