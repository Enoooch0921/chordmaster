import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import ChordBeatStrip, { type OffbeatMoveControls } from './ChordBeatStrip';
import type { ChordBeatOffsetValue } from '../../lib/chordTimingReview';

it('advertises only keyboard moves that land on the same beat and do not swap chords', () => {
  const move: OffbeatMoveControls = {
    left: { available: true, label: 'Move to beat 2', shortTarget: '2', run: vi.fn() },
    right: { available: true, label: 'Move to beat 3', shortTarget: '3', run: vi.fn() },
  };
  const strip = (offset: ChordBeatOffsetValue, offbeatMove = move) => (
    <ChordBeatStrip bar={{ chords: [] }} beats={4} beat={1} offset={offset} language="en" offbeatMove={offbeatMove} onSelect={vi.fn()} />
  );
  const left = () => screen.getByRole('button', { name: 'Move to beat 2' });
  const right = () => screen.getByRole('button', { name: 'Move to beat 3' });

  const { rerender } = render(strip(0.25));
  expect(left()).toHaveAttribute('aria-keyshortcuts', 'Alt+ArrowLeft Alt+Shift+ArrowLeft');
  expect(right()).not.toHaveAttribute('aria-keyshortcuts');

  rerender(strip(0.5));
  expect(left()).toHaveAttribute('aria-keyshortcuts', 'Alt+ArrowLeft');
  expect(right()).toHaveAttribute('aria-keyshortcuts', 'Alt+ArrowRight');
  const offbeat = screen.getByRole('button', { name: 'Beat 2 offbeat' });
  expect(offbeat).toHaveAttribute('aria-keyshortcuts', '&');
  for (const button of [left(), right(), offbeat]) expect(button).not.toHaveAttribute('title');

  rerender(strip(0.75));
  expect(left()).not.toHaveAttribute('aria-keyshortcuts');
  expect(right()).toHaveAttribute('aria-keyshortcuts', 'Alt+ArrowRight Alt+Shift+ArrowRight');

  rerender(strip(0.5, { ...move, left: { ...move.left, swap: true } }));
  expect(left()).not.toHaveAttribute('aria-keyshortcuts');
});
