import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import LyricsToolbar from './LyricsToolbar';
import type { Song } from '../types';

const song: Song = {
  title: '練習', originalKey: 'C', currentKey: 'C', timeSignature: '4/4',
  sections: [{ id: 's', title: 'Verse', bars: [{ id: 'b', chords: ['C'] }] }],
  lyricsDoc: { chinese: '', blocks: [{ id: 'v', marker: 'Verse', chinese: '木船', english: '' }] },
  chartLyrics: { enabled: false, sections: [{ sectionId: 's', blockIds: ['v'] }] }
};

it('toggles paired chart lyrics without reading, losing the pairing or opening its editor', () => {
  const pair = vi.fn(), read = vi.fn(), change = vi.fn();
  function Example() {
    const [enabled, update] = React.useState(false);
    return <LyricsToolbar zh song={{ ...song, chartLyrics: { ...song.chartLyrics, enabled } }} onPair={pair}
      onToggle={next => { change(next); update(next); }}><button onClick={read}>歌詞</button></LyricsToolbar>;
  }
  render(<Example />);
  fireEvent.click(screen.getByRole('button', { name: '歌詞選項' }));
  const toggle = screen.getByRole('button', { name: '顯示歌詞' });
  expect(toggle).toHaveFocus();
  expect(toggle.nextElementSibling).toHaveTextContent('歌詞配對');
  for (const next of [true, false, true]) {
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', String(next));
    expect(change).toHaveBeenLastCalledWith(next);
  }
  expect(read).not.toHaveBeenCalled();
  expect(pair).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('歌詞配對'));
  expect(pair).toHaveBeenCalledOnce();
});

it('keeps only pairing for unmatched raw lyrics, blank or unpaired blocks and missing measures', () => {
  const menu = (value: Song, editable = true) => <LyricsToolbar zh song={value} onPair={editable ? vi.fn() : undefined}
    onToggle={vi.fn()}><button>歌詞</button></LyricsToolbar>;
  const { rerender } = render(menu(song));
  fireEvent.click(screen.getByText('歌詞').nextElementSibling!);
  expect(screen.getByText('顯示歌詞')).toBeVisible();
  for (const value of [
    { ...song, chartLyrics: undefined, sections: [{ ...song.sections[0], title: 'Chorus' }] },
    { ...song, lyricsDoc: { chinese: '木船', blocks: [] } },
    { ...song, lyricsDoc: { chinese: '', blocks: [{ ...song.lyricsDoc!.blocks![0], chinese: '，。' }] } },
    { ...song, sections: [{ ...song.sections[0], bars: [] }] },
    ...[[], ['missing']].map(blockIds => ({ ...song, chartLyrics: { enabled: true, sections: [{ sectionId: 's', blockIds }] } }))
  ]) {
    rerender(menu(value));
    expect(screen.queryByText('顯示歌詞')).toBeNull();
    expect(screen.getByText('歌詞配對')).toBeVisible();
  }
  rerender(menu(song, false));
  expect(screen.queryByText('顯示歌詞')).toBeNull();
  expect(screen.queryByText('歌詞配對')).toBeNull();
  expect(screen.getByText('歌詞')).toBeVisible();
});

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