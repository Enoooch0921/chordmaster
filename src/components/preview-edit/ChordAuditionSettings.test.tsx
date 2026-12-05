import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ChordAuditionSettings from './ChordAuditionSettings';

const renderSettings = () => render(<ChordAuditionSettings zh scope="chord" setScope={vi.fn()}
  labels={{ chord: '這個和弦', bar: '這個小節', section: '從這裡到段尾', song: '從這裡到曲尾', map: '按曲序播完整首', practice: '練唱' }}
  metronome={false} setMetronome={vi.fn()} melody={false} setMelody={vi.fn()} visualDelayMs={0} setVisualDelayMs={vi.fn()} />);

it('closes from its own button on a finger tap, whether or not iOS sends the click', () => {
  renderSettings();
  const trigger = screen.getByRole('button', { name: '試聽設定' });
  fireEvent.click(trigger);
  expect(trigger).toHaveAttribute('aria-expanded', 'true');

  // Tap with the compatibility click: closes once, the click must not reopen it.
  fireEvent.pointerDown(trigger, { pointerType: 'touch' });
  fireEvent.click(trigger);
  expect(trigger).toHaveAttribute('aria-expanded', 'false');

  vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 2000);
  fireEvent.click(trigger);
  expect(trigger).toHaveAttribute('aria-expanded', 'true');
  // Tap without any click at all still closes.
  fireEvent.pointerDown(trigger, { pointerType: 'touch' });
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  vi.restoreAllMocks();
});
