import React, { useState } from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { JianpuVoice, Song } from '../types';
import { duplicateBar, isBarCompletelyEmpty } from '../lib/songEditing';
import { normalizeSongBars } from '../lib/workspace';
import { normalizeJianpuVoices } from '../utils/jianpuVoices';
import ChordSheet from './ChordSheet';
import JianpuVoicesEditor from './JianpuVoicesEditor';

vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

const voices: JianpuVoice[] = [{ id: 'bass', label: 'Bass', riff: "1, | 5, | 1, | 5," }];
const song: Song = {
  title: 'Pitched voices', originalKey: 'C', currentKey: 'C', timeSignature: '4/4',
  sections: [{ id: 's', title: 'Intro', bars: [{ id: 'b', chords: ['C'], riff: '1 | 3 | 5 | 3', riffLabel: 'Pno', riffVoices: voices }] }]
};

describe('independent jianpu voices', () => {
  it('keeps all lines through normalization, JSON round trips, and bar duplication', () => {
    const normalized = normalizeSongBars(JSON.parse(JSON.stringify(song)));
    expect(normalized.sections[0].bars[0].riffVoices).toEqual(voices);
    expect(duplicateBar(normalized, { sectionId: 's', barId: 'b' }).sections[0].bars[1].riffVoices).toEqual(voices);
    expect(isBarCompletelyEmpty({ chords: [], riffVoices: voices })).toBe(false);
  });

  it('normalizes malformed voices and duplicate ids without inventing notes', () => {
    const result = normalizeJianpuVoices([null, { id: 'bass', label: 'Bass', riff: '1,' }, { id: 'bass', riff: '' }, { id: 'invalid', riff: 5 }]);
    expect(result).toEqual([
      { id: 'bass', label: 'Bass', riff: '1,' },
      { id: 'bass-copy', label: '', riff: '' },
    ]);
    expect(normalizeJianpuVoices(result)).toEqual(result);
  });

  it.each([1, 2, 3] as const)('shows both pitched lines in a %s-row sheet', barRowCount => {
    const { container } = render(<ChordSheet song={{ ...song, barRowCount }} language="zh" currentKey="C" />);
    expect(container.querySelectorAll('[data-jianpu-voice="primary"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-jianpu-voice="bass"]')).toHaveLength(1);
    expect(container.querySelector('[data-jianpu-voice="bass"]')).toHaveTextContent('Bass');
    expect(Number(container.querySelector('[data-preview-layout-weight]')?.getAttribute('data-preview-layout-weight'))).toBeGreaterThan(1);
    cleanup();
  });

  it.each([['zh', '主聲部'], ['en', 'Main']] as const)('labels the first printed primary lane per notation in %s across rows and sections', (language, automatic) => {
    const multi = {
      chords: ['C'], riff: '1', rhythm: 'q', riffVoices: [{ id: 'v', label: '', riff: '3' }],
      rhythmVoices: [{ id: 'dr', label: 'Kick', rhythm: 'e' }]
    };
    const score: Song = { ...song, sections: [
      { id: 'verse', title: 'Verse', bars: [
        { id: 'solo', chords: [], riff: '1', rhythm: 'q' },
        { ...multi, id: 'harmony', riff: '', rhythm: '' },
        ...Array.from({ length: 4 }, (_, i) => ({ ...multi, id: 'bar-' + i }))
      ] },
      { id: 'chorus', title: 'Chorus', bars: [{ ...multi, id: 'cue', riffLabel: 'Flute', rhythmLabel: 'Snare' }] }
    ] };
    const { container, rerender } = render(<ChordSheet song={score} language={language} currentKey="C" readerAudition />);
    const expectStableJianpuColumns = () => {
      const lanes = container.querySelectorAll('[data-jianpu-voice]');
      expect(lanes.length).toBeGreaterThan(0);
      for (const lane of lanes) expect(lane.querySelector(':scope > span[title]')).toHaveClass('w-7');
    };
    expectStableJianpuColumns();
    const labels = (mode: string) => [...container.querySelectorAll(`[data-print-page] [data-${mode}-voice="primary"]`)]
      .map(lane => lane.querySelector(':scope > span[title]')?.textContent ?? '');
    expect(labels('rhythm')).toEqual([automatic, '', '', '', 'Snare']);
    expect(labels('jianpu')).toEqual([automatic, '', '', '', 'Flute']);

    score.sections[0].bars[2] = { ...score.sections[0].bars[2], riffLabel: '', rhythmLabel: '', label: 'Cue' };
    const saved = normalizeSongBars(JSON.parse(JSON.stringify(score)));
    rerender(<ChordSheet song={saved} language={language} currentKey="C" readerAudition />);
    expect(labels('rhythm')).toEqual(['', '', '', '', 'Snare']);
    expect(labels('jianpu')).toEqual(['', '', '', '', 'Flute']);
    expectStableJianpuColumns();
    expect(saved.sections[0].bars[2]).toMatchObject({ ...multi, label: 'Cue', riffLabel: '', rhythmLabel: '' });
  });

  it('counts the pickup as the first jianpu stack and keeps its cleared label after a reload', () => {
    const pickup = { id: 'up', timeSignature: '1/4', riff: '1', riffVoices: [{ id: 'p', label: 'Bass', riff: '3' }] };
    const picked = { ...song, pickup, sections: [{ ...song.sections[0], bars: [{ ...song.sections[0].bars[0], riffLabel: undefined }] }] };
    const { container, rerender } = render(<ChordSheet song={picked} language="en" currentKey="C" />);
    const printed = () => [...container.querySelectorAll('[data-jianpu-voice="primary"] > span[title]')].map(label => label.textContent);
    expect(printed()).toEqual(['Main', '']);
    const saved = normalizeSongBars(JSON.parse(JSON.stringify({ ...picked, pickup: { ...pickup, riffLabel: '' } })));
    rerender(<ChordSheet song={saved} language="en" currentKey="C" readerAudition />);
    expect(printed()).toEqual(['', '']);
    expect(saved.pickup).toMatchObject({ ...pickup, riffLabel: '' });
  });

  it('shows the lower line without a blank primary line when the primary riff is empty', () => {
    const { container } = render(<ChordSheet song={{ ...song, sections: [{ ...song.sections[0], bars: [{ chords: [], riffVoices: voices }] }] }} language="zh" currentKey="C" />);
    expect(container.querySelectorAll('[data-jianpu-voice="bass"]')).toHaveLength(1);
    expect(container.querySelector('[data-jianpu-voice="primary"]')).toBeNull();
    cleanup();
  });

  it('preserves and displays an additional pitched line in a pickup', () => {
    const withPickup: Song = { ...song, pickup: {
      id: 'pickup', riff: "3'_ 4'_ | | |",
      riffVoices: [{ id: 'pickup-lower', label: '下聲部', riff: "1'_ 2'_ | | |" }],
    } };
    const normalized = normalizeSongBars(JSON.parse(JSON.stringify(withPickup)));
    expect(normalized.pickup?.riffVoices).toEqual(withPickup.pickup?.riffVoices);
    const { container } = render(<ChordSheet song={normalized} language="zh" currentKey="C" />);
    expect(container.querySelectorAll('[data-jianpu-voice="pickup-lower"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-jianpu-voice="bass"]')).toHaveLength(1);
    cleanup();
  });

  it.each([1, 2, 3] as const)('keeps exactly one arrow inside the active melody voice on a %s-row chart', barRowCount => {
    const source: Song = { ...song, barRowCount, sections: [{ ...song.sections[0], bars: [{
      id: 'b', chords: ['C'], rhythm: barRowCount === 3 ? 'q' : undefined, riff: '',
      riffVoices: [{ id: 'bass', label: 'Bass', riff: '1 | - | 3 | 0' }, { id: 'new', label: 'New', riff: '' }]
    }] }] };
    const view = (voiceId?: string, beatIndex = 0, noteIndex: number | null = null, editing = true) =>
      <ChordSheet song={source} language="zh" currentKey="C" previewIdentity="test"
        onElementClick={editing ? vi.fn() : undefined} activePreviewNotationTarget={editing ? {
          sectionId: 's', barId: 'b', notationMode: 'jianpu', cursor: { kind: 'jianpu', beatIndex, unitIndex: 0, noteIndex, voiceId }
        } : undefined} />;
    const { container, rerender } = render(view('bass', 1, 0));
    const checkLane = (id: string) => {
      const arrows = container.querySelectorAll('.notation-note-pointer');
      expect(arrows).toHaveLength(1);
      expect(arrows[0].closest('[data-jianpu-voice]')).toHaveAttribute('data-jianpu-voice', id);
      const frames = container.querySelectorAll('[data-preview-notation-cursor-beat]');
      expect(frames).toHaveLength(1);
      expect(frames[0].closest('[data-jianpu-voice]')).toHaveAttribute('data-jianpu-voice', id);
    };
    checkLane('bass');
    rerender(view('new', 2));
    checkLane('new');
    rerender(view(undefined, 1));
    checkLane('primary');
    rerender(view(undefined, 0, null, false));
    expect(container.querySelector('.notation-note-pointer')).toBeNull();
    expect(container.querySelector('[data-jianpu-voice="new"]')).toBeNull();
  });

  it('edits one extra line without changing the others', async () => {
    const user = userEvent.setup();
    let latest: JianpuVoice[] | undefined;
    function Harness() {
      const [value, setValue] = useState([...voices, { id: 'flute', label: 'Flute', riff: '5 | 0 | 5 | 0' }]);
      return <JianpuVoicesEditor voices={value} timeSignature="4/4" language="zh" onChange={next => { latest = next; setValue(next ?? []); }} />;
    }
    const { container } = render(<Harness />);
    await user.click(screen.getByText('其他簡譜聲部 (2)'));
    const bass = within(container.querySelector('[data-jianpu-voice-editor="bass"]') as HTMLElement);
    await user.clear(bass.getByLabelText('簡譜聲部記法'));
    await user.type(bass.getByLabelText('簡譜聲部記法'), '1, | 1, | 1, | 1,');
    expect(latest?.[0].riff).toBe('1, | 1, | 1, | 1,');
    expect(latest?.[1]).toEqual({ id: 'flute', label: 'Flute', riff: '5 | 0 | 5 | 0' });
    cleanup();
  });
});
