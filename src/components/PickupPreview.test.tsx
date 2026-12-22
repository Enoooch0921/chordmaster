import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import ChordSheet from './ChordSheet';
import SongEditor from './SongEditor';
import type { Song } from '../types';
import { PICKUP_EDITOR_BAR_ID, PICKUP_EDITOR_SECTION_ID } from '../utils/pickupUtils';

vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
Object.defineProperty(HTMLElement.prototype, 'scrollTo', { configurable: true, value: vi.fn() });
const song: Song = { title: 'Pickup test', originalKey: 'C', currentKey: 'C', timeSignature: '4/4', barNumberMode: 'all',
  sections: [{ id: 's', title: 'Verse', bars: [{ id: 'b', chords: ['C'] }] }] };
const editorProps = { language: 'zh' as const, history: { past: [], future: [] }, onUndo: vi.fn(), onRedo: vi.fn() };

describe('pickup workflow', () => {
  it('keeps a custom pickup name when switching between a solo and an empty second voice', () => {
    const view = (riffLabel?: string, voiceId?: string) => <ChordSheet song={{ ...song,
      pickup: { timeSignature: '3/4', riff: '0_6_ | 1 | 5', riffLabel,
        riffVoices: [{ id: 'new', label: '聲部 2', riff: '' }] }
    }} currentKey="C" language="zh" onElementClick={vi.fn()} activePreviewNotationTarget={voiceId ? {
      sectionId: PICKUP_EDITOR_SECTION_ID, barId: PICKUP_EDITOR_BAR_ID, notationMode: 'jianpu',
      cursor: { kind: 'jianpu', beatIndex: 0, unitIndex: 0, noteIndex: null, voiceId }
    } : undefined} />;
    const { container, rerender } = render(view('Bell'));
    const labels = () => [...container.querySelectorAll('[data-preview-pickup] [data-jianpu-voice-name]')].map(el => el.textContent);
    expect(labels()).toEqual(['Bell']);
    const badge = container.querySelector('[data-pickup-solo-width] [data-jianpu-voice-name]')!;
    expect(badge).toHaveClass('rounded-sm', 'border-black', 'bg-gray-300/70');
    expect(badge.firstElementChild).toHaveClass('uppercase');
    expect(badge.nextElementSibling?.querySelector('[data-jianpu-notation]')).toBeInTheDocument();
    expect(container.querySelector('[data-preview-pickup] [data-jianpu-voice-stack]')).toBeNull();
    rerender(view('Bell', 'new'));
    expect(labels()).toEqual(['Bell', '聲部 2']);
    expect(container.querySelector('[data-pickup-solo-width] [data-jianpu-voice-stack]')).toBeInTheDocument();
    rerender(view('Bell'));
    expect(labels()).toEqual(['Bell']);
    for (const label of ['   ', undefined]) {
      rerender(view(label));
      expect(labels()).toEqual([]);
      expect(container.querySelector('[data-preview-pickup] [data-jianpu-voice-stack]')).toBeNull();
      expect(container.querySelector('[data-preview-pickup] [data-jianpu-notation]')).toBeInTheDocument();
    }
  });

  it('prints a shared instrument only once next to the pickup', () => {
    const { container } = render(<ChordSheet song={{ ...song, pickup: { timeSignature: '1/4', riff: '5', riffLabel: 'Bell' },
      sections: [{ id: 's', title: 'Intro1', bars: [{ id: 'b', chords: ['C'], label: 'BELL', riff: '3' }] }]
    }} language="zh" currentKey="C" />);
    const title = container.querySelector('[data-preview-section-title="s"]')!;
    expect(title.parentElement?.parentElement).toHaveStyle({ maxWidth: 'calc(var(--bar-gutter-width) - 0.5rem)' });
    expect(container.querySelector('[data-preview-pickup-label]')).toHaveTextContent('BELL');
    expect(container.querySelector('[data-preview-pickup] [data-jianpu-voice-name]')).toBeNull();
  });

  it('adds a one-beat pickup without altering regular bars', () => {
    const onChange = vi.fn();
    render(<SongEditor {...editorProps} song={song} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: '新增弱起拍（第 0 小節）' }));
    const next = onChange.mock.calls.at(-1)?.[0] as Song;
    expect(next.pickup?.timeSignature).toBe('1/4');
    expect(next.sections).toEqual(song.sections);
  });

  it('resizes a pickup through the control and prevents removing notes by shortening', () => {
    const onChange = vi.fn();
    const source = { ...song, pickup: { id: 'p', timeSignature: '1/4', riff: '5_6_' } };
    const view = render(<SongEditor {...editorProps} song={source} onChange={onChange} />);
    expect(screen.getByRole('option', { name: '0.5 拍' })).toBeDisabled();
    fireEvent.change(screen.getByRole('combobox', { name: '弱起長度' }), { target: { value: '3/8' } });
    const next = onChange.mock.calls.at(-1)?.[0] as Song;
    expect(next.pickup).toMatchObject({ timeSignature: '3/8', riff: '5_ | 6_' });
    expect(next.sections).toEqual(source.sections);
    view.rerender(<SongEditor {...editorProps} song={next} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: '移除弱起拍' }));
    expect(onChange.mock.calls.at(-1)?.[0].pickup).toBeUndefined();
  });

  it('enters an eighth note in a half-beat pickup and clears the final note', () => {
    let latest: Song = { ...song, pickup: { id: 'p', timeSignature: '1/8' } };
    function Harness() {
      const [value, setValue] = useState(latest);
      return <SongEditor {...editorProps} song={value} onChange={next => { latest = next; setValue(next); }} />;
    }
    render(<Harness />);
    const input = screen.getByRole('textbox', { name: '簡譜 editor for pickup bar' });
    fireEvent.click(input.parentElement!);
    fireEvent.keyDown(input, { key: '5' });
    expect(latest.pickup?.riff).toBe('5_');
    expect(latest.sections).toEqual(song.sections);
    fireEvent.keyDown(input, { key: 'Backspace' });
    expect(latest.pickup?.riff ?? '').toBe('');
  });

  it.each([1, 2, 3] as const)('renders a compact pickup before bar 1 in a %s-row chart and routes editing to bar 0', barRowCount => {
    const onElementClick = vi.fn();
    const { container } = render(<ChordSheet song={{ ...song, barRowCount,
      pickup: { id: 'p', timeSignature: '1/8', riff: '5_', rhythm: 'e' } }} language="zh" currentKey="C" onElementClick={onElementClick} />);
    const pickup = screen.getByRole('group', { name: '第 0 小節・弱起拍' });
    expect(pickup).toHaveAttribute('data-pickup-duration-units', '2');
    expect(pickup).toHaveStyle({ top: '36px' });
    const firstBar = container.querySelector('[data-preview-clipboard-bar="b"]')!;
    const barGrid = firstBar.parentElement!;
    // The pickup belongs in the existing title gutter, leaving four equal bar columns.
    expect(barGrid.previousElementSibling).toContainElement(pickup);
    expect(barGrid.parentElement?.children).toHaveLength(2);
    expect(barGrid).toHaveClass('grid-cols-4');
    fireEvent.click(screen.getByRole('button', { name: '編輯弱起簡譜' }));
    expect(onElementClick.mock.calls.at(-1)?.slice(0, 3)).toEqual([0, -1, 'riff']);
  });

  it('shows only an edit control for a saved empty pickup until bar 0 is selected', () => {
    const cue = '人聲弱起兩拍「耶穌祢是」';
    const source = { ...song, pickup: { id: 'p', timeSignature: '2/4', riff: '' },
      sections: [{ ...song.sections[0], bars: [{ ...song.sections[0].bars[0], leftText: cue }] }] };
    const onElementClick = vi.fn();
    const sheet = (editing: boolean, active = false) => <ChordSheet song={source} language="zh" currentKey="C"
      previewIdentity="test" onElementClick={editing ? onElementClick : undefined} activePreviewNotationTarget={active ? {
        sectionId: PICKUP_EDITOR_SECTION_ID, barId: PICKUP_EDITOR_BAR_ID, notationMode: 'jianpu',
        cursor: { kind: 'jianpu', beatIndex: 0, unitIndex: 0, noteIndex: null }
      } : undefined} />;
    const { container, rerender } = render(sheet(true));
    const lane = () => container.querySelector('[data-preview-pickup]');
    const edit = () => screen.getByRole('button', { name: '編輯弱起拍（第 0 小節）' });
    expect(lane()).toBeNull();
    expect(screen.getByText(cue)).toBeVisible();
    const anchor = edit().getAttribute('data-preview-edit-anchor');
    expect(edit()).toHaveAttribute('data-preview-only-control');
    fireEvent.click(edit());
    expect(onElementClick.mock.lastCall?.slice(0, 3)).toEqual([0, -1, 'riff']);

    rerender(sheet(true, true));
    expect(lane()).toHaveAttribute('data-pickup-duration-units', '8');
    expect(lane()).toHaveAttribute('data-preview-only-control');
    expect(screen.getByRole('button', { name: '編輯弱起簡譜' })).toHaveAttribute('data-preview-edit-anchor', anchor);
    expect(lane()?.querySelector('[data-preview-notation-cursor-caret]')).toBeInTheDocument();

    rerender(sheet(true));
    expect(edit()).toBeVisible();
    expect(lane()).toBeNull();

    rerender(sheet(false));
    expect(lane()).toBeNull();
    expect(screen.queryByRole('button', { name: '編輯弱起拍（第 0 小節）' })).toBeNull();
    expect(screen.getByText(cue)).toBeVisible();
  });

  it('joins only the last two eighths in a three-eighth pickup into 4/4', () => {
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(103);
    onTestFinished(() => width.mockRestore());
    const { container } = render(<ChordSheet song={{ ...song, pickup: {
      timeSignature: '3/8', riff: '5,_ | 1_ | 7,_', riffVoices: [{ id: 'low', label: '低聲部', riff: '3,_ | 5,_ | 4,_' }]
    } }} language="zh" currentKey="C" />);
    const pickup = container.querySelector('[data-preview-pickup]')!;
    expect(pickup).toHaveAttribute('data-pickup-duration-units', '6');

    for (const voice of pickup.querySelectorAll('[data-jianpu-voice]')) {
      const notes = [...voice.querySelectorAll<HTMLElement>('[data-jianpu-onset]')];
      const underlines = [...voice.querySelectorAll<HTMLElement>('[data-jianpu-underline="1"]')];
      const notesUnderEachLine = underlines.map(line => {
        const start = parseFloat(line.style.left);
        const end = start + parseFloat(line.style.width);
        return notes.filter(note => {
          const center = parseFloat(note.style.left);
          return center >= start && center <= end;
        }).map(note => Number(note.dataset.jianpuOnset));
      });
      expect(notesUnderEachLine).toEqual([[0], [1, 2]]);
    }
  });

  it.each([
    ['slur', '(', ')'],
    ['phrase', '[', ']']
  ])('draws a pickup %s to the gutter edge and the rest in the first full bar', (mark, start, end) => {
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.closest('[data-preview-pickup]') ? 48 : 160;
    });
    onTestFinished(() => width.mockRestore());
    const view = (targetRiff: string) => {
      const voices = (riff: string) => [{ id: 'alto', label: 'Alto', riff }, { id: 'free', label: 'Free', riff: '7' }];
      return <ChordSheet song={{ ...song,
        pickup: { timeSignature: '1/4', riff: start + '5', riffVoices: voices(start + '5') },
        sections: [{ id: 's', title: 'Verse', bars: [{ id: 'b', chords: ['C'], riff: targetRiff, riffVoices: voices(targetRiff) }] }]
      }} language="zh" currentKey="C" onElementClick={vi.fn()} />;
    };
    const { container, rerender } = render(view(`3 | 5${end} | 6 | 7`));
    const paths = (where: string, direction: string) => [...container.querySelectorAll(
      `${where} [data-jianpu-${mark}="${direction}"]`
    )].map(path => path.getAttribute('d'));
    const pickup = '[data-preview-pickup]';
    const bar = '[data-preview-clipboard-bar="b"]';
    const outgoing = paths(pickup, 'outgoing');
    const incoming = paths(bar, 'incoming');

    expect(outgoing).toHaveLength(2);
    expect(incoming).toHaveLength(2);
    expect(container.querySelector(`[data-jianpu-voice="free"] [data-jianpu-${mark}]`)).toBeNull();

    rerender(view(`3 | 4 | 5${end} | 7`));
    expect(paths(pickup, 'outgoing')).toEqual(outgoing);
    const laterIncoming = paths(bar, 'incoming');
    expect(laterIncoming).toHaveLength(2);
    for (const [index, path] of laterIncoming.entries()) expect(path).not.toBe(incoming[index]);
  });

  it('shows the insertion arrow at the current subdivision and at the pickup end', () => {
    const source = { ...song, pickup: { timeSignature: '1/4', riff: '5_6_' } };
    const target = { previewIdentity: 'test', sectionId: PICKUP_EDITOR_SECTION_ID, barId: PICKUP_EDITOR_BAR_ID,
      notationMode: 'jianpu' as const, cursor: { kind: 'jianpu' as const, beatIndex: 0, unitIndex: 2, noteIndex: null as number | null } };
    const { container, rerender } = render(<ChordSheet song={source} language="zh" currentKey="C" previewIdentity="test" activePreviewNotationTarget={target} onElementClick={vi.fn()} />);
    expect(container.querySelector('[data-preview-pickup] [data-preview-notation-cursor-caret]')).toHaveStyle({ left: '50%' });
    rerender(<ChordSheet song={source} language="zh" currentKey="C" previewIdentity="test" activePreviewNotationTarget={{ ...target, cursor: { ...target.cursor, unitIndex: 4 } }} onElementClick={vi.fn()} />);
    expect(container.querySelector('[data-preview-pickup] [data-preview-notation-cursor-caret]')).toHaveStyle({ left: '100%' });
    rerender(<ChordSheet song={source} language="zh" currentKey="C" previewIdentity="test" activePreviewNotationTarget={{ ...target, cursor: { ...target.cursor, noteIndex: 1 } }} onElementClick={vi.fn()} />);
    expect(container.querySelector('[data-preview-pickup] [data-preview-notation-cursor-caret]')).toBeNull();
  });
  it('shows the rhythm pointer in the pickup lane for an empty slot, a note, and the end of the pickup', () => {
    const view = (rhythm: string, unit?: number) => <ChordSheet
      song={{ ...song, pickup: { id: 'p', timeSignature: '1/4', rhythm } }} language="zh" currentKey="C"
      previewIdentity="test" onElementClick={vi.fn()} activePreviewNotationTarget={unit === undefined ? undefined : {
        sectionId: PICKUP_EDITOR_SECTION_ID, barId: PICKUP_EDITOR_BAR_ID, notationMode: 'rhythm',
        cursor: { kind: 'rhythm', cursorUnit: unit }
      }} />;
    const { container, rerender } = render(view('', 0));
    const caret = () => container.querySelector('[data-preview-pickup] [data-rhythm-cursor-unit]');
    expect(caret()).toHaveStyle({ left: '0%' });
    rerender(view('e e', 2));
    expect(caret()).toHaveAttribute('data-rhythm-cursor-unit', '2');
    expect(container.querySelector('[data-preview-pickup] [aria-label="Select rhythm note 2"]')).toHaveAttribute('aria-pressed', 'true');
    rerender(view('e e', 4));
    expect(caret()).toHaveStyle({ left: '100%' });
    rerender(view('e e'));
    expect(caret()).toBeNull();
  });

  it('keeps pickup note selection and empty insertion in the chosen melody voice', () => {
    const source = { ...song, pickup: { id: 'p', timeSignature: '2/4', riff: '1 | 2',
      riffVoices: [{ id: 'low', label: '低聲部', riff: '5 | -' }, { id: 'new', label: '新聲部', riff: '' }]
    } };
    const onElementClick = vi.fn();
    const view = (voiceId: string, noteIndex: number | null, editing = true) => <ChordSheet song={source}
      language="zh" currentKey="C" previewIdentity="test" onElementClick={editing ? onElementClick : undefined}
      activePreviewNotationTarget={editing ? { sectionId: PICKUP_EDITOR_SECTION_ID, barId: PICKUP_EDITOR_BAR_ID,
        notationMode: 'jianpu', cursor: { kind: 'jianpu', beatIndex: 1, unitIndex: 0, noteIndex, voiceId }
      } : undefined} />;
    const { container, rerender } = render(view('low', 0));
    const pickup = () => container.querySelector('[data-preview-pickup]')!;
    const arrow = () => pickup().querySelector('.notation-note-pointer')!;
    expect(arrow().closest('[data-jianpu-voice]')).toHaveAttribute('data-jianpu-voice', 'low');
    fireEvent.click(pickup().querySelector('[data-jianpu-voice="low"] [aria-label="Select jianpu note 1 in beat 1"]')!);
    expect(onElementClick.mock.lastCall?.[3].cursor).toMatchObject({ kind: 'jianpu', beatIndex: 0, noteIndex: 0, voiceId: 'low' });
    rerender(view('new', null));
    expect(arrow().closest('[data-jianpu-voice]')).toHaveAttribute('data-jianpu-voice', 'new');
    expect(pickup().querySelectorAll('.notation-note-pointer')).toHaveLength(1);
    rerender(view('new', null, false));
    expect(pickup().querySelector('.notation-note-pointer')).toBeNull();
    expect(pickup().querySelector('[data-jianpu-voice="new"]')).toBeNull();
  });

});
