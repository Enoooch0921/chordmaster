import { fireEvent, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { Bar, Song } from '../types';
import { getChordEvents } from '../utils/chordSubdivisions';
import { chordBeatAnchors } from '../utils/chordBeatLayout';
import { parseRhythmNotation } from '../utils/rhythmUtils';
import ChordSheet from './ChordSheet';

vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

const makeSong = (bar: Bar, meter = '4/4'): Song => ({
  title: 'Alignment', currentKey: 'C', originalKey: 'C', timeSignature: meter,
  sections: [{ id: 'verse', title: 'Verse', bars: [bar] }]
});

it.each(['0', 'R', 'quarter_rest'])('aligns two %s rests with quarter notes and Em7 with the dotted third attack', rest => {
  const source = makeSong({ id: 'last', chords: [rest, rest, 'Em7', ''], rhythm: 'q q q. e',
    rhythmVoices: [{ id: 'bass', label: 'Bass', rhythm: 'h q q' }] });
  const original = JSON.stringify(source);
  const select = vi.fn();
  const { container, rerender } = render(<ChordSheet song={source} currentKey="C" language="zh" />);
  const verify = () => {
    const bar = container.querySelector('[data-audition-bar="last"]')!;
    const chart = [...bar.querySelectorAll('[data-chord-beat-anchor]')].map(node => Number(node.getAttribute('data-chord-beat-anchor')));
    expect(chart).toEqual([.125, .375, .625]);
    const heads = (voice: string) => [...bar.querySelectorAll(`[data-rhythm-voice="${voice}"] [data-rhythm-head-x]`)].map(node => {
      const svg = node.closest('svg')!;
      return Number(node.getAttribute('data-rhythm-head-x')) / Number(svg.getAttribute('viewBox')!.split(' ')[2]);
    });
    expect(heads('primary')).toEqual([...chart, .9375]);
    expect(heads('bass').slice(0, 2)).toEqual([chart[0], chart[2]]);
  };
  verify(); // Reader and PDF capture render the same sheet without editing callbacks.
  rerender(<ChordSheet song={source} currentKey="C" language="zh" onElementClick={select} />);
  verify();
  fireEvent.click(container.querySelector('[data-preview-owner-slot="2"]')!);
  expect(select.mock.lastCall?.[3].slotIndex).toBe(2);
  fireEvent.click(container.querySelector('[data-rhythm-voice="primary"] [aria-label="Select rhythm note 3"]')!);
  expect(select.mock.lastCall?.[3].cursor).toMatchObject({ kind: 'rhythm', cursorUnit: 8 });
  expect(JSON.stringify(source)).toBe(original);
});

it.each([
  ['4/4', 's s s s e3 e3 e3 h', ['C', 'F', 'G', ''], true],
  ['3/4', 'qr q. e', ['0', 'Em7', ''], false],
  ['6/8', 'q. e e e', ['C', '', '', 'D', '', ''], false],
] as const)('keeps coincident attacks and their hit targets together in %s with %s', (meter, notation, chords, split) => {
  const bar: Bar = { id: 'last', chords: [...chords], rhythm: notation,
    chordSubdivisions: split ? [{ beat: 0, offset: .5, chord: 'Dm7' }] : undefined };
  const source = makeSong(bar, meter);
  const { container } = render(<ChordSheet song={source} currentKey="C" language="zh" onElementClick={vi.fn()} />);
  const rhythm = container.querySelector('[data-score-rhythm-grid]')!;
  const parsed = parseRhythmNotation(notation, meter);
  const events = getChordEvents(bar, chords.length);
  const anchors = chordBeatAnchors(events, chords.length);
  let previous = -1;
  parsed.events.forEach((event, index) => {
    const head = rhythm.querySelector(`[data-rhythm-event-index="${index}"][data-rhythm-head-x]`)!;
    const x = Number(head.getAttribute('data-rhythm-head-x')) / Number(head.closest('svg')!.getAttribute('viewBox')!.split(' ')[2]);
    expect(x).toBeGreaterThan(previous);
    expect(x).toBeLessThan(1);
    previous = x;
    const chordIndex = events.findIndex(chord => (chord.beat + chord.offset) * 16 / parsed.beatValue === event.startUnit);
    if (chordIndex >= 0) expect(x).toBeCloseTo(anchors[chordIndex], 8);
    // The selection frame spans musical time. Its transparent pointer layer follows the ink.
    const note = rhythm.querySelector<HTMLButtonElement>(`[aria-label="Select rhythm note ${index + 1}"]`)!;
    const start = Number.parseFloat(note.style.left) / 100;
    const duration = Number.parseFloat(note.style.width) / 100;
    expect(start).toBeCloseTo(event.startUnit / parsed.barUnits, 8);
    expect(duration).toBeCloseTo(event.durationUnits / parsed.barUnits, 8);
    const target = note.querySelector<HTMLElement>('[data-rhythm-hit-region]')!;
    const hitStart = start + duration * Number.parseFloat(target.style.left) / 100;
    const hitEnd = hitStart + duration * Number.parseFloat(target.style.width) / 100;
    expect(x).toBeGreaterThanOrEqual(hitStart);
    expect(x).toBeLessThan(hitEnd);
  });
});

it('preserves the half-rest edit span and the centered whole-measure engraving', () => {
  const sheet = (chords: string[]) => <ChordSheet currentKey="C" language="zh" onElementClick={vi.fn()}
    song={makeSong({ id: 'last', chords, rhythm: 'h h' })} />;
  const { container, rerender } = render(sheet(['0h', '', 'Em7', '']));
  expect([...container.querySelectorAll('[data-chord-beat-anchor]')].map(el => el.getAttribute('data-chord-beat-anchor'))).toEqual(['0.125', '0.625']);
  expect(container.querySelector('[data-preview-slot-index="0"]')).toHaveStyle({ gridColumn: 'span 2' });
  expect(container.querySelector('[data-preview-slot-index="1"]')).toBeNull();
  for (const symbol of ['0w', 'whole_rest', '%', '|4|']) {
    rerender(sheet([symbol, '', '', '']));
    expect(container.querySelector('[data-score-rhythm-grid]')).toBeNull();
    expect(container.querySelector('[data-notation-aligned-chords]')).toBeNull();
  }
});

it('selects the tapped head when the browser snaps a touch click to its neighbor', () => {
  const select = vi.fn();
  const song = makeSong({ id: 'last', chords: ['C', 'F', 'G', 'C'], rhythm: 's s s s q e e q' });
  const { container } = render(<ChordSheet song={song} language="zh" currentKey="C" onElementClick={select} />);
  const note = (index: number) => container.querySelector(`[aria-label="Select rhythm note ${index}"] [data-rhythm-hit-region]`)!;
  Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => note(7) });
  try {
    fireEvent.pointerUp(note(8), { pointerType: 'touch', pointerId: 1, clientX: 187, clientY: 89 });
    fireEvent.click(note(8), { detail: 1 });
    expect(select).toHaveBeenCalledTimes(1);
    expect(select.mock.lastCall?.[3].cursor).toMatchObject({ kind: 'rhythm', cursorUnit: 10 });
    fireEvent.click(note(8).closest('button')!, { detail: 0 }); // Keyboard activation uses its own button.
    expect(select.mock.lastCall?.[3].cursor).toMatchObject({ kind: 'rhythm', cursorUnit: 12 });
  } finally {
    Reflect.deleteProperty(document, 'elementFromPoint');
  }
});
