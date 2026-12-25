import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import LyricsToolbar from './LyricsToolbar';

it('retains one-click reading and closes the editor disclosure on revocation', () => {
  const onPair = vi.fn(), read = vi.fn();
  const renderToolbar = (editable: boolean) => <LyricsToolbar zh={false} onPair={editable ? onPair : undefined}>
    <button onClick={read}>Lyrics</button>
  </LyricsToolbar>;
  const { rerender } = render(renderToolbar(true));
  fireEvent.click(screen.getByText('Lyrics'));
  expect(read).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Lyrics options' }));
  expect(screen.getByText('Pair lyrics')).toHaveFocus();
  rerender(renderToolbar(false));
  expect(screen.queryByText('Pair lyrics')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Lyrics options' })).toBeNull();
  fireEvent.click(screen.getByText('Lyrics'));
  expect(read).toHaveBeenCalledTimes(2);
  expect(onPair).not.toHaveBeenCalled();
});

it('opens pairing from the lyrics button without invoking reading', () => {
  const pair = vi.fn(), read = vi.fn();
  render(<LyricsToolbar zh onPair={pair}><button onClick={read}>歌詞</button></LyricsToolbar>);
  const trigger = screen.getByRole('button', { name: '歌詞選項' });
  fireEvent.keyDown(trigger, { key: 'ArrowDown' });
  fireEvent.keyDown(screen.getByText('歌詞配對'), { key: 'Escape' });
  expect(trigger).toHaveFocus();
  fireEvent.click(trigger);
  fireEvent.click(screen.getByText('歌詞配對'));
  expect(pair).toHaveBeenCalledWith(trigger);
  expect(read).not.toHaveBeenCalled();
});