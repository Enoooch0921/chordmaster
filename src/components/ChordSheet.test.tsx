import { act, createEvent, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Song } from '../types';
import { ensureSongEditingIds, reorderSection } from '../lib/songEditing';
import ChordSheet from './ChordSheet';
import { normalizeSongBars } from '../lib/workspace';

vi.stubGlobal('ResizeObserver', class {
  observe() {}
  unobserve() {}
  disconnect() {}
});

const song: Song = {
  title: 'Caret test',
  originalKey: 'C',
  currentKey: 'C',
  timeSignature: '4/4',
  sections: [{ id: 'section-1', title: 'Verse', bars: [{ id: 'bar-1', chords: ['C'] }] }]
};

describe('ChordSheet preview input caret', () => {
  it.each(['jianpu', 'rhythm'] as const)('keeps %s on top when the last bar adds a second lane', first => {
    const onElementClick = vi.fn();
    const bars = Array.from({ length: 4 }, (_, i) => ({
      id: `intro-${i}`, chords: ['C'],
      riff: i === 3 ? '0 | 0_6_ | 1 | 7' : first === 'jianpu' ? '3 | - | - | -' : undefined,
      rhythm: i === 3 || first === 'rhythm' ? 'e e e e q q' : undefined,
      label: i === 3 ? 'Bell' : undefined
    }));
    const nextRow = { id: 'next', chords: ['G'], rhythm: 'q q q q', riff: '5 | - | - | -' };
    const { container } = render(<ChordSheet song={{ ...song, barRowCount: 3, sections: [{ id: 's', title: 'Intro1', bars: [...bars, nextRow] }] }}
      language="zh" currentKey="C" onElementClick={onElementClick} />);
    const last = container.querySelector('[data-preview-clipboard-bar="intro-3"]')!;
    const lane = (kind: string) => last.querySelector(`[data-preview-edit-anchor$="|${kind}|all"]`)!;
    const direction = first === 'jianpu' ? 'flex-col-reverse' : 'flex-col';
    expect(lane('jianpu').parentElement?.parentElement).toHaveClass(direction);
    expect(last.querySelector('[data-preview-bar-label-column]')).toHaveClass(direction);
    const next = container.querySelector('[data-preview-clipboard-bar="next"] [data-preview-edit-anchor$="|jianpu|all"]')!;
    expect(next.parentElement?.parentElement).toHaveClass('flex-col');
    fireEvent.click(lane('jianpu'));
    expect(onElementClick.mock.lastCall?.slice(0, 3)).toEqual([0, 3, 'riff']);
    fireEvent.click(lane('rhythm'));
    expect(onElementClick.mock.lastCall?.slice(0, 3)).toEqual([0, 3, 'rhythm']);
  });

  it('shows the saved edit time and leaves undated charts blank instead of using today', () => {
    const time = new Date('2026-10-28T14:15:00+08:00').getTime();
    const draft = { ...song, lastEditedAt: time + 86400000 };
    const { container, rerender } = render(<ChordSheet song={draft} language="zh" currentKey="C" lastEditedAt={time} />);
    expect(container.querySelector('[data-chart-edited-at]')).toHaveAttribute('data-chart-edited-at', String(time));
    expect(container.querySelector('[data-chart-edited-at]')).toHaveTextContent(new Date(time).toLocaleString('zh-TW', { year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false }).replace(/\s+/g, ' '));
    rerender(<ChordSheet song={draft} language="zh" currentKey="C" lastEditedAt={null} />);
    expect(container.querySelector('[data-chart-edited-at]')).toBeNull();
    expect(container.querySelector('[title="最後編輯"]')).toHaveTextContent('—');
  });
  it.each(['G7', 'Cm7', 'Cmaj7', 'G7b9', 'G7(b9)', 'C6/9'])('separates raised extension figures from baseline quality words in %s', chord => {
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: [chord] }] }] };
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    const number = container.querySelector('[data-preview-owner-slot="0"] [data-chord-quality-number]');
    expect(number).toBeInTheDocument();
    expect(number).toHaveClass('-translate-y-[0.7em]');
    if (chord.includes('m')) expect(container.querySelector('[data-chord-quality-text]')).toHaveTextContent(chord.includes('maj') ? 'maj' : 'm');
    if (chord.includes('b9')) expect(container.querySelector('[data-chord-quality-alterations]')).toHaveTextContent('(b9)');
  });

  it.each([
    ['5/6m', true, 'C', '/6m', ''],
    ['G/Am', true, 'C', '/6m', ''],
    ['G/Am7', true, 'C', '/6m7', '7'],
    ['G/Am', false, 'C', '/Am', ''],
    ['G/Am', false, 'D', '/Bm', ''],
    ['G/Abm', true, 'C', '/b6m', ''],
    ['G7/Am', true, 'C', '/6m', ''],
  ] as const)('keeps the slash root and quality together for %s (numeric=%s, key=%s)', (chord, numeric, key, expectedBass, extension) => {
    const source: Song = { ...song, showNashvilleNumbers: numeric, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: [chord] }] }] };
    const before = JSON.stringify(source);
    const { container } = render(<ChordSheet song={source} language="zh" currentKey={key} />);
    const chordNode = container.querySelector('[data-preview-owner-slot="0"]')!;
    const bass = chordNode.querySelector('[data-chord-bass]')!;
    expect(bass).toHaveTextContent(expectedBass);
    expect(bass.querySelector('[data-chord-bass-quality]')).toHaveTextContent(extension ? `m${extension}` : 'm');
    expect([...bass.querySelectorAll('[data-chord-quality-number]')].map(node => node.textContent)).toEqual(extension ? [extension] : []);
    expect(JSON.stringify(source)).toBe(before);
  });

  it.each(['6/9', '6/11', '6/13'])('keeps %s extension notation separate from slash chords', quality => {
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: [`C${quality}`, 'G/B'] }] }] };
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    const extension = container.querySelector('[data-preview-owner-slot="0"]')!;
    expect(extension.querySelector('[data-chord-bass]')).toBeNull();
    expect(extension.querySelector('[data-chord-quality-number]')).toHaveTextContent(quality);
    expect(container.querySelector('[data-chord-bass]')).toHaveTextContent('/B');
  });

  it('retains flat-six degree spelling when the display key would require a double accidental', () => {
    const source: Song = { ...song, showNashvilleNumbers: true, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['Ab', 'C/Ab', 'G#', 'C/G#'] }] }] };
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="Db" />);
    expect([...container.querySelectorAll('[data-preview-owner-slot]')].map(e => e.textContent)).toEqual(['b6', '1/b6', '#5', '1/#5']);
  });

  it('renders two thin lines within a row and at its edge without an extra neighboring border', () => {
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [
      { id: 'double-mid', chords: ['C'], doubleBar: true },
      { id: 'after-double', chords: ['F'] },
      { id: 'final', chords: ['G'], finalBar: true },
      { id: 'double-edge', chords: ['C'], doubleBar: true }
    ] }] };
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    const markers = container.querySelectorAll('.sheet-double-bar');
    expect(markers).toHaveLength(2);
    for (const marker of markers) {
      const lines = marker.querySelectorAll('.sheet-repeat-preview > span');
      expect(lines).toHaveLength(2);
      expect(lines[0]).toHaveClass('right-[3px]');
      for (const line of lines) { expect(line).toHaveClass('border-l'); expect(line).not.toHaveClass('border-l-[3px]'); }
    }
    expect(container.querySelector('[data-preview-clipboard-bar="after-double"]')).toHaveClass('border-l-0', 'sheet-after-double-bar');
    expect(container.querySelector('[data-preview-clipboard-bar="double-edge"]')).toHaveClass('border-r-0', 'sheet-has-terminal-right');
    expect(container.querySelector('.sheet-final-bar .sheet-repeat-preview > span:last-child')).toHaveClass('border-l-[3px]');
  });

  it('closes each section with a double bar only at its actual end across rows and pages', () => {
    const source: Song = { ...song, sections: [
      { id: 'long', title: 'Verse', bars: Array.from({ length: 41 }, (_, index) => ({ id: `long-${index}`, chords: ['C'] })) },
      { id: 'short', title: 'Chorus', bars: [{ id: 'short-end', chords: ['F'] }] }
    ] };
    const saved = JSON.stringify(source);
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    const ends = [...container.querySelectorAll('.sheet-double-bar')].map(marker => marker.parentElement?.getAttribute('data-preview-clipboard-bar'));
    expect(ends).toEqual(['long-40', 'short-end']);
    expect(container.querySelector('[data-preview-clipboard-bar="short-end"]')?.nextElementSibling).toHaveClass('border-l-0');
    expect(JSON.stringify(source)).toBe(saved);
  });

  it('preserves repeat and final endings while filling in ordinary section endings', () => {
    const source: Song = { ...song, sections: [
      { id: 'a', title: 'Verse', bars: [{ id: 'repeat', chords: ['C'], repeatEnd: true, doubleBar: true }] },
      { id: 'b', title: 'Chorus', bars: [{ id: 'final', chords: ['G'], finalBar: true }] },
      { id: 'c', title: 'Bridge', bars: [{ id: 'ordinary', chords: ['F'], doubleBar: false }] }
    ] };
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    expect(container.querySelectorAll('.sheet-repeat-end')).toHaveLength(1);
    expect(container.querySelectorAll('.sheet-final-bar')).toHaveLength(1);
    expect(container.querySelectorAll('.sheet-double-bar')).toHaveLength(1);
    expect(container.querySelector('[data-preview-clipboard-bar="ordinary"] .sheet-double-bar')).not.toBeNull();
  });

  it('moves the automatic boundary when a section grows and restores it after deletion', () => {
    const { container, rerender } = render(<ChordSheet song={song} language="zh" currentKey="C" />);
    expect(container.querySelector('[data-preview-clipboard-bar="bar-1"] .sheet-double-bar')).not.toBeNull();
    const extended: Song = { ...song, sections: [{ ...song.sections[0], bars: [...song.sections[0].bars, { id: 'new-end', chords: [] }] }] };
    rerender(<ChordSheet song={extended} language="zh" currentKey="C" />);
    expect(container.querySelector('[data-preview-clipboard-bar="bar-1"] .sheet-double-bar')).toBeNull();
    expect(container.querySelector('[data-preview-clipboard-bar="new-end"] .sheet-double-bar')).not.toBeNull();
    rerender(<ChordSheet song={song} language="zh" currentKey="C" />);
    expect(container.querySelector('[data-preview-clipboard-bar="bar-1"] .sheet-double-bar')).not.toBeNull();
  });

  it('honors a saved manual single-line choice and resumes automatic endings when it is undone', () => {
    const single = normalizeSongBars({ ...song, sections: [{ ...song.sections[0], bars: [{ ...song.sections[0].bars[0], singleBar: true }] }] });
    const { container, rerender } = render(<ChordSheet song={single} language="zh" currentKey="C" />);
    expect(container.querySelector('.sheet-double-bar')).toBeNull();
    const extended = { ...single, sections: [{ ...single.sections[0], bars: [...single.sections[0].bars, { id: 'added', chords: ['G'] }] }] };
    rerender(<ChordSheet song={extended} language="zh" currentKey="C" />);
    expect(container.querySelector('[data-preview-clipboard-bar="added"] .sheet-double-bar')).not.toBeNull();
    rerender(<ChordSheet song={single} language="zh" currentKey="C" />);
    expect(container.querySelector('.sheet-double-bar')).toBeNull();
    rerender(<ChordSheet song={song} language="zh" currentKey="C" />);
    expect(container.querySelector('.sheet-double-bar')).not.toBeNull();
  });

  it('closes before closed padding without putting boundaries on empty or unmetered sections', () => {
    const source: Song = { ...song, sections: [
      { id: 'padded', title: 'Verse', bars: [{ id: 'music-end', chords: ['C'] }, { id: 'padding', chords: [], closed: true }] },
      { id: 'empty', title: 'Chorus', bars: [] },
      { id: 'unmetered', title: 'Bridge', bars: [{ id: 'free', chords: [], unmeteredChordLines: [['C', 'F']] }] }
    ] };
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    expect(container.querySelectorAll('.sheet-double-bar')).toHaveLength(1);
    expect(container.querySelector('[data-preview-clipboard-bar="music-end"] .sheet-double-bar')).not.toBeNull();
    expect(container.querySelector('[data-preview-clipboard-bar="padding"]')).toHaveAttribute('data-preview-closed-cell', 'true');
  });

  it.each([{}, { repeatEnd: true }, { finalBar: true }])('keeps the closing boundary visible on a merged rest: %j', ending => {
    const source: Song = { ...song, sections: [{ id: 'rest', title: 'Intro', bars: [
      { id: 'rest-start', chords: ['|4|'] }, { id: 'rest-2', chords: [] },
      { id: 'rest-3', chords: [] }, { id: 'rest-end', chords: [], ...ending }
    ] }] };
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    const marker = 'repeatEnd' in ending ? '.sheet-repeat-end' : 'finalBar' in ending ? '.sheet-final-bar' : '.sheet-double-bar';
    expect(container.querySelector(`[data-preview-clipboard-bar="rest-start"] ${marker}`)).not.toBeNull();
    expect(container.querySelector('[data-preview-clipboard-bar="rest-start"]')).toHaveClass('border-r-0');
  });

  it('retains chord ownership and exact offset labels on the stable beat grid', () => {
    const source: Song = {
      ...song,
      sections: [{ ...song.sections[0], bars: [{
        id: 'bar-1', chords: ['C/E', '', 'G/B', 'C'], chordMarks: { 0: { beatOffset: 0.75 } }
      }] }]
    };
    const before = JSON.stringify(source);
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    const chords = Array.from(container.querySelectorAll<HTMLElement>('[data-preview-owner-slot]'));
    expect(chords.map(chord => chord.dataset.previewOwnerSlot)).toEqual(['0', '2', '3']);
    expect(chords[0]).toHaveAttribute('data-chord-beat-offset', '0.75');
    expect(chords[0]).toHaveAttribute('data-chord-beat-position', '1a');
    expect(container.querySelector('[data-chord-beat-labels]')).toHaveTextContent('1a');
    expect([...container.querySelectorAll('[data-chord-beat-anchor]')].map(node => Number(node.getAttribute('data-chord-beat-anchor')))).toEqual([.21875, .625, .875]);
    expect(JSON.stringify(source)).toBe(before);
  });

  it.each([1, 2, 3] as const)('keeps a mid-section label before its melody in the same lane with %i chart rows', (barRowCount) => {
    const source: Song = {
      ...song,
      barRowCount,
      sections: [{ ...song.sections[0], bars: [
        { id: 'bar-1', chords: ['C'] },
        { id: 'passing', chords: ['F'], riff: 'q | q | q | 4_5_', riffLabel: 'Passing notes（器樂）' }
      ] }]
    };
    const onElementClick = vi.fn();
    const { container, rerender } = render(<ChordSheet song={source} language="zh" currentKey="C" onElementClick={onElementClick} />);
    const bar = container.querySelector('[data-preview-clipboard-bar="passing"]')!;
    const label = bar.querySelector('[data-preview-bar-label]')!;
    const notation = bar.querySelector('[data-preview-hover-field="jianpu"]')!;
    expect(label.nextElementSibling).toBe(notation);
    expect(label.parentElement).not.toHaveClass('flex-col');
    expect(bar).toHaveAttribute('data-preview-lower-lanes', '1');
    fireEvent.click(label);
    expect(onElementClick.mock.calls.at(-1)?.slice(0, 3)).toEqual([0, 1, 'label']);
    fireEvent.click(notation);
    expect(onElementClick.mock.calls.at(-1)?.slice(0, 3)).toEqual([0, 1, 'riff']);
    const notes = Array.from(notation.querySelectorAll('button[aria-label^="Select jianpu note"]'));
    expect(notes.map(note => note.getAttribute('aria-label'))).toEqual([
      'Select jianpu note 1 in beat 4', 'Select jianpu note 2 in beat 4'
    ]);
    // Export/read-only rendering must keep the same label/melody arrangement.
    rerender(<ChordSheet song={source} language="zh" currentKey="C" />);
    expect(container.querySelector('[data-preview-clipboard-bar="passing"] [data-preview-bar-label]')?.nextElementSibling)
      .toHaveAttribute('data-preview-edit-anchor', 'preview|section-1|passing|jianpu|all');
  });

  it.each(['C', 'D'] as const)('draws new arrows by their suffix and preserves legacy arrow directions in %s', (currentKey) => {
    const source: Song = {
      ...song,
      chordTimingVersion: 2,
      sections: [{ ...song.sections[0], bars: [{ chords: ['C<', 'G>'] }] }]
    };
    const { container, rerender } = render(<ChordSheet song={source} language="zh" currentKey={currentKey} />);
    const arrowheads = () => Array.from(container.querySelectorAll('[data-chord-marker] svg path:last-child')).map((path) => path.getAttribute('d'));
    expect(arrowheads()).toEqual(['M7 7l-3 3 3 3', 'M25 7l3 3-3 3']);
    // Notation must be fully visible on its first paint, even on a busy score.
    for (const marker of container.querySelectorAll<HTMLElement>('[data-chord-marker]')) {
      expect(marker.style.opacity).not.toBe('0');
      expect(marker.style.transform).toBe('');
    }

    // Old C< was drawn right, old G> left. Migration must preserve that picture.
    const migrated = normalizeSongBars({ ...source, chordTimingVersion: undefined });
    rerender(<ChordSheet song={migrated} language="zh" currentKey={currentKey} />);
    expect(arrowheads()).toEqual(['M25 7l3 3-3 3', 'M7 7l-3 3 3 3']);
    rerender(<ChordSheet song={normalizeSongBars(JSON.parse(JSON.stringify(migrated)))} language="zh" currentKey={currentKey} />);
    expect(arrowheads()).toEqual(['M25 7l3 3-3 3', 'M7 7l-3 3 3 3']);
  });

  it.each([false, true])('prints the quarter-beat arrow on beat 2 after a save and key change, Nashville = %s', showNashvilleNumbers => {
    const source: Song = {
      ...song, originalKey: 'D', currentKey: 'D', chordTimingVersion: 2, showNashvilleNumbers,
      sections: [{ ...song.sections[0], bars: [{ chords: ['Dsus4', '(D/F#)‹', '', ''] }] }]
    };
    const saved = normalizeSongBars(JSON.parse(JSON.stringify(source)));
    const { container } = render(<ChordSheet song={saved} language="zh" currentKey="E" />);
    const quarterPush = container.querySelector('[data-chord-marker="quarter-push"]')!;
    expect(quarterPush.querySelector('svg text')).toHaveTextContent('¼');
    expect(quarterPush.closest('[data-chord-event-position]')).toHaveAttribute('data-chord-event-position', '2');
    expect(quarterPush.closest('[data-aligned-chord-content]')).toHaveAttribute('data-chord-beat-anchor', '0.375');
    expect(quarterPush.closest('[data-chord-event-position]')).toHaveTextContent(showNashvilleNumbers ? '1' : 'E');
    expect(container.querySelector('[data-chord-beat-labels]')).toBeNull();
  });

  it('toggles preview bar multi-selection with command or control click without opening edit', () => {
    const onElementClick = vi.fn();
    const onPreviewBarMetaClick = vi.fn();
    const { container } = render(
      <ChordSheet
        song={song}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={onElementClick}
        onPreviewBarMetaClick={onPreviewBarMetaClick}
      />
    );

    const bar = container.querySelector<HTMLElement>('.sheet-bar')!;
    fireEvent.click(bar, { metaKey: true });
    fireEvent.click(bar, { ctrlKey: true });

    expect(onPreviewBarMetaClick).toHaveBeenCalledTimes(2);
    expect(onPreviewBarMetaClick).toHaveBeenCalledWith(expect.objectContaining({
      previewIdentity: 'song-1',
      sectionId: 'section-1',
      barId: 'bar-1'
    }), { range: false, additive: true });
    fireEvent.click(bar, { shiftKey: true });
    expect(onPreviewBarMetaClick).toHaveBeenLastCalledWith(expect.objectContaining({ barId: 'bar-1' }), { range: true, additive: false });
    fireEvent.click(bar, { shiftKey: true, metaKey: true });
    expect(onPreviewBarMetaClick).toHaveBeenLastCalledWith(expect.objectContaining({ barId: 'bar-1' }), { range: true, additive: true });
    expect(onElementClick).not.toHaveBeenCalled();
  });

  it('marks selected preview bars while preserving active bar styling', () => {
    const { container } = render(
      <ChordSheet
        song={song}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        activeBar={{ sIdx: 0, bIdx: 0 }}
        selectedPreviewBars={[{ sectionId: 'section-1', barId: 'bar-1' }]}
      />
    );

    const selectedBar = container.querySelector<HTMLElement>('[data-preview-selected-bar="true"]');
    expect(selectedBar).not.toBeNull();
    expect(selectedBar).toHaveClass('z-20');
    expect(selectedBar?.style.boxShadow).toBe('');
    expect(selectedBar?.querySelector('[data-preview-bar-selection]')).toHaveClass('border-dashed', 'border', 'rounded-[4px]');
    expect(selectedBar?.style.getPropertyValue('--section-selection-stroke')).toBe('rgba(30, 64, 175, 0.92)');
  });

  it.each([['Verse', 'rgba(30, 64, 175, 0.92)'], ['Chorus', 'rgba(159, 18, 57, 0.92)'], ['Refrain', 'rgba(162, 28, 175, 0.92)']])('uses the %s section color for the active notation bar', (title, stroke) => {
    const notationSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        title,
        bars: [{ id: 'bar-1', chords: ['C'], riff: '1 2 3 4' }]
      }]
    };
    const { container } = render(
      <ChordSheet
        song={notationSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        activeBar={{ sIdx: 0, bIdx: 0 }}
        activePreviewNotationTarget={{
          sectionId: 'section-1',
          barId: 'bar-1',
          notationMode: 'jianpu',
          cursor: { kind: 'jianpu', beatIndex: 1, unitIndex: 2, noteIndex: null }
        }}
      />
    );

    const activeBar = container.querySelector<HTMLElement>('.sheet-bar');
    expect(activeBar?.style.boxShadow).toBe('');
    expect(activeBar?.querySelector<HTMLElement>('[data-preview-bar-selection]')?.style.borderColor).toBe('var(--section-selection-stroke)');
    expect(activeBar?.style.getPropertyValue('--section-selection-stroke')).toBe(stroke);
  });

  it('emits preview bar context menu targets and prevents the browser menu', () => {
    const onPreviewBarContextMenu = vi.fn();
    const { container } = render(
      <ChordSheet
        song={song}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onPreviewBarContextMenu={onPreviewBarContextMenu}
      />
    );

    const bar = container.querySelector<HTMLElement>('.sheet-bar')!;
    const event = createEvent.contextMenu(bar, { clientX: 123, clientY: 45 });
    fireEvent(bar, event);

    expect(event.defaultPrevented).toBe(true);
    expect(onPreviewBarContextMenu).toHaveBeenCalledWith(expect.objectContaining({
      previewIdentity: 'song-1',
      sectionId: 'section-1',
      barId: 'bar-1',
      clientX: 123,
      clientY: 45
    }));
  });

  it.each([
    { layout: 'normal chords', chords: ['C', 'Dm', 'G', 'F'] },
    { layout: 'chords with a rest', chords: ['C', 'Dm', '0', 'F'] }
  ])('puts the caret on the selected attack when both halves of beat 2 have chords ($layout)', ({ chords }) => {
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords,
      chordSubdivisions: [{ beat: 1, offset: 0.5, chord: 'Am' }] }] }] };
    const view = (offset: 0 | 0.5) => <ChordSheet song={source} language="zh" currentKey="C"
      activePreviewNotationTarget={{ sectionId: 'section-1', barId: 'bar-1', notationMode: 'chords',
        cursor: { kind: 'chord', slotIndex: 1, rawChordIndex: 1, editOffset: offset } }} />;
    const { container, rerender } = render(view(0.5));
    const caret = () => Array.from(container.querySelectorAll('[data-preview-input-caret]'),
      node => node.closest('[data-chord-event-position]')?.getAttribute('data-chord-event-position'));
    expect(caret()).toEqual(['2&']);
    rerender(view(0));
    expect(caret()).toEqual(['2']);
  });

  it('shows one caret at either an occupied or empty selected beat', () => {
    const { container, rerender } = render(
      <ChordSheet
        song={song}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        activeChordSlot={{ sectionId: 'section-1', barId: 'bar-1', slotIndex: 0 }}
      />
    );
    expect(container.querySelectorAll('[data-preview-input-caret]')).toHaveLength(1);

    rerender(
      <ChordSheet
        song={song}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        activeChordSlot={{ sectionId: 'section-1', barId: 'bar-1', slotIndex: 1 }}
      />
    );
    const caret = container.querySelector('[data-preview-input-caret]');
    expect(container.querySelectorAll('[data-preview-input-caret]')).toHaveLength(1);
    expect(caret?.closest('[data-preview-slot-index="1"]')).not.toBeNull();
  });

  it.each(['section', 'bar'] as const)('shows Cm to Eb for a major %s modulation, including transposed and capo keys', (level) => {
    const source: Song = {
      ...song, originalKeyMode: 'minor', capo: 2,
      sections: [
        ...song.sections,
        {
          id: 'chorus', title: 'Chorus', ...(level === 'section' && { keyChangeTo: 'Eb' }),
          bars: [
            { id: 'c1', chords: ['Eb'], ...(level === 'bar' && { keyChangeTo: 'Eb' }) },
            { id: 'c2', chords: ['Bb'] }
          ]
        }
      ]
    };
    const props = { song: source, language: 'en', previewIdentity: 'modulation', onMetaClick: vi.fn(), showWrittenKeyInMetadata: true } as const;
    const { container, rerender } = render(<ChordSheet {...props} currentKey="C" />);
    const keyText = (selector: string) => container.querySelector(selector)?.textContent?.replace(/\s/g, '');
    expect(keyText('[data-preview-edit-hit="modulation|meta|key"]')).toBe('Key-Cm-Eb');
    rerender(<ChordSheet {...props} currentKey="D" />);
    expect(keyText('[data-preview-edit-hit="modulation|meta|performanceKey"]')).toBe('PlayKey-Dm-F');
    expect(keyText('[data-sheet-capo]')).toBe('Capo2(Cm-Eb)');
  });

  it('uses the explicit destination when the first bar already changes key', () => {
    const source: Song = { ...song, originalKeyMode: 'minor', sections: [
      { ...song.sections[0], bars: [{ chords: ['Eb'], keyChangeTo: 'Eb' }] }
    ] };
    const { container } = render(<ChordSheet song={source} currentKey="C" language="en" previewIdentity="first" onMetaClick={vi.fn()} />);
    expect(container.querySelector('[data-preview-edit-hit="first|meta|key"]')).toHaveTextContent(/^Key - Eb$/);
  });

  it('shows key-change tags for per-bar key changes', () => {
    const barKeySong: Song = {
      ...song,
      sections: [{
        id: 'section-1',
        title: 'Verse',
        bars: [
          { id: 'bar-1', chords: ['C'] },
          { id: 'bar-2', keyChangeTo: 'D', chords: ['D'] },
          { id: 'bar-3', chords: ['D'] },
          { id: 'bar-4', keyChangeTo: 'E', chords: ['E'] }
        ]
      }]
    };

    render(<ChordSheet song={barKeySong} language="en" currentKey="C" previewIdentity="song-1" />);

    expect(screen.queryByText('Key: C')).not.toBeInTheDocument();
    expect(screen.getByText('Key: D')).toBeInTheDocument();
    expect(screen.getByText('Key: E')).toBeInTheDocument();
  });

  it.each([false, true])('keeps an F# modulation through page breaks (Nashville: %s)', (showNashvilleNumbers) => {
    const source: Song = {
      ...song, originalKey: 'F', currentKey: 'F', showNashvilleNumbers,
      sections: [
        { id: 'verse', title: 'Verse', bars: Array.from({ length: 40 }, (_, index) => ({
          id: `v${index}`, chords: ['1'], ...(index === 39 ? { keyChangeTo: 'F#' as const } : {})
        })) },
        { id: 'chorus', title: 'Chorus', bars: [
          { id: 'c1', chords: ['1'] }, { id: 'c2', chords: ['5'] },
          { id: 'c3', chords: ['6m'] }, { id: 'c4', chords: ['4'] }
        ] }
      ]
    };
    const { container } = render(<ChordSheet song={source} language="en" currentKey="F" />);
    expect(screen.getAllByText('Key: F#')).toHaveLength(1);
    expect(container.textContent).not.toContain('Gb');
    expect(container.textContent).not.toContain('G♭');
    const chorusText = ['c1', 'c2', 'c3', 'c4'].map((id) => container.querySelector(`[data-preview-clipboard-bar="${id}"]`)?.textContent?.replace(/\s/g, ''));
    const expected = showNashvilleNumbers ? ['1', '5', '6m', '4'] : ['F#', 'C#', 'D#m', 'B'];
    expected.forEach((chord, index) => expect(chorusText[index]).toContain(chord));
  });

  it('inherits a section modulation and respects a later explicit flat key', () => {
    const source: Song = { ...song, originalKey: 'Eb', currentKey: 'F', sections: [
      { id: 'a', title: 'Verse', keyChangeTo: 'E', bars: [{ id: 'a1', chords: ['1'] }, { id: 'a2', chords: ['5'] }] },
      { id: 'b', title: 'Chorus', bars: [{ id: 'b1', chords: ['1'] }, { id: 'b2', keyChangeTo: 'Ab', chords: ['1'] }] }
    ] };
    render(<ChordSheet song={source} language="en" currentKey="F" />);
    expect(screen.getAllByText('Key: F#')).toHaveLength(1);
    expect(screen.getByText('Key: Bb')).toBeInTheDocument();
    expect(screen.queryByText('Key: Gb')).not.toBeInTheDocument();
  });

  it('shows only the editable performance key while the chart is temporarily transposed', () => {
    const onMetaClick = vi.fn();
    const transposedSong: Song = {
      ...song,
      originalKey: 'C',
      currentKey: 'D'
    };
    const { container } = render(
      <ChordSheet
        song={transposedSong}
        language="en"
        currentKey="D"
        previewIdentity="song-1"
        showWrittenKeyInMetadata
        onMetaClick={onMetaClick}
      />
    );

    const keyMeta = container.querySelector<HTMLElement>('[data-preview-edit-hit="song-1|meta|key"]');
    const performanceKeyMeta = container.querySelector<HTMLElement>('[data-preview-edit-hit="song-1|meta|performanceKey"]');
    expect(keyMeta).toBeNull();
    expect(performanceKeyMeta?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Play Key - D');
    expect(container.textContent?.replace(/\s+/g, ' ')).toContain('Play Key - D');
  });

  it('shows only one caret after repairing ids from a legacy duplicated section', () => {
    const legacySong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [
          { id: 'shared-bar', chords: ['C'] },
          { id: 'shared-bar', chords: ['Gm'] }
        ]
      }]
    };
    const repairedSong = ensureSongEditingIds(legacySong);
    const repairedTargetId = repairedSong.sections[0].bars[1].id!;
    const { container } = render(
      <ChordSheet
        song={repairedSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        activeChordSlot={{ sectionId: 'section-1', barId: repairedTargetId, slotIndex: 0 }}
      />
    );

    expect(repairedTargetId).not.toBe('shared-bar');
    expect(container.querySelectorAll('[data-preview-input-caret]')).toHaveLength(1);
    expect(container.querySelector('[data-preview-input-caret]')?.closest('.sheet-bar')?.textContent).toContain('Gm');
  });

  it.each([
    ['%', 4],
    ['0h', 2]
  ])('renders %s across its owned beat span', (token, span) => {
    const spannedSong: Song = {
      ...song,
      sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: [token, '', '', ''] }] }]
    };
    const { container } = render(
      <ChordSheet
        song={spannedSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        activeChordSlot={{ sectionId: 'section-1', barId: 'bar-1', slotIndex: 0 }}
      />
    );
    expect(container.querySelector(`[data-preview-token-span="${span}"]`)).not.toBeNull();
    if (token === '0h') {
      expect(container.querySelector('[data-preview-slot-index="1"]')).toBeNull();
      expect(container.querySelector('[data-preview-slot-index="2"]')).not.toBeNull();
    }
  });

  it('keeps a standalone bar label out of the notation lane', () => {
    const labeledSong: Song = {
      ...song,
      showNashvilleNumbers: true,
      sections: [{
        ...song.sections[0],
        bars: [{ id: 'bar-1', chords: ['C'], label: 'Bass In' }]
      }]
    };
    const { container } = render(
      <ChordSheet
        song={labeledSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
      />
    );

    expect(screen.getByText('Bass In')).toBeInTheDocument();
    expect(container.querySelector('[data-preview-section-gutter-label]')).toHaveTextContent('Bass In');
    expect(container.querySelector('[data-preview-section-lower-gutter]')).not.toHaveAttribute('data-preview-section-lower-gutter-compact');
    expect(container.querySelector('[data-preview-bottom-lane]')).toBeNull();
    expect(container.querySelector('.sheet-bar')).toHaveAttribute('data-preview-lower-lanes', '0');
  });

  it('keeps section-start labels in the gutter without compacting when there is no temporary time signature', () => {
    const labelOnlySectionStartSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [{ id: 'bar-1', chords: ['C'], riff: '1 2 3 4', label: 'Top Note' }]
      }]
    };
    const { container } = render(
      <ChordSheet
        song={labelOnlySectionStartSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
      />
    );

    const lowerGutter = container.querySelector('[data-preview-section-lower-gutter]');
    const gutterLabel = container.querySelector('[data-preview-section-gutter-label]');
    expect(lowerGutter).not.toBeNull();
    expect(lowerGutter).not.toHaveAttribute('data-preview-section-lower-gutter-compact');
    expect(lowerGutter).toHaveClass('bottom-[6px]', 'gap-0.5');
    expect(gutterLabel).toHaveTextContent('Top Note');
    expect(gutterLabel).toHaveClass('h-[14px]');
    expect(container.querySelector('[data-preview-bottom-lane]')).not.toHaveTextContent('Top Note');
    expect(container.querySelector('[data-preview-section-start-lower-gutter]')).not.toBeNull();
  });

  it('moves section-start bar labels before the lower notation lane with time signatures above them', () => {
    const sectionStartSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [
          { id: 'bar-1', chords: ['C'], riff: '1 2 3 4', label: 'Top Note', timeSignature: '4/4' },
          { id: 'bar-2', chords: ['G'], label: 'Stay Here', timeSignature: '2/4' }
        ]
      }]
    };
    const { container } = render(
      <ChordSheet
        song={sectionStartSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
      />
    );

    const lowerGutter = container.querySelector('[data-preview-section-lower-gutter]');
    const gutterLabel = container.querySelector('[data-preview-section-gutter-label]');
    expect(lowerGutter).not.toBeNull();
    expect(gutterLabel).toHaveTextContent('Top Note');
    expect(gutterLabel).toHaveClass('h-[13px]', 'justify-center', 'leading-none');
    expect(gutterLabel?.querySelector('span')).toHaveClass('-translate-y-[1.5px]');
    expect(lowerGutter).toHaveAttribute('data-preview-section-lower-gutter-compact', 'true');
    expect(lowerGutter).toHaveClass('absolute', 'bottom-[2px]', 'right-2', 'flex-col', 'gap-0');
    expect(lowerGutter?.querySelector('[data-preview-section-gutter-time-signature]')).toHaveTextContent('44');
    expect(lowerGutter?.querySelector('[data-preview-section-gutter-label]')).toHaveTextContent('Top Note');
    expect(lowerGutter?.closest('[data-preview-section-start-lower-gutter]')).toHaveClass('min-h-[68px]', 'flex-1');
    expect(container.querySelector('[data-preview-inline-time-signature]')).toHaveTextContent('24');
    expect(container.querySelector('.sheet-bar [data-preview-section-gutter-label]')).toBeNull();
  });

  it('keeps section-start time signatures and labels uncompressed in three-line charts', () => {
    const threeLineSectionStartSong: Song = {
      ...song,
      barRowCount: 3,
      sections: [{
        ...song.sections[0],
        bars: [
          { id: 'bar-1', chords: ['C'], rhythm: 'q q q q', riff: '1 2 3 4', label: 'Top Note', timeSignature: '4/4' }
        ]
      }]
    };
    const { container } = render(
      <ChordSheet
        song={threeLineSectionStartSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
      />
    );

    const lowerGutter = container.querySelector('[data-preview-section-lower-gutter]');
    const gutterLabel = container.querySelector('[data-preview-section-gutter-label]');
    expect(lowerGutter).not.toBeNull();
    expect(lowerGutter).not.toHaveAttribute('data-preview-section-lower-gutter-compact');
    expect(lowerGutter).toHaveClass('bottom-[6px]', 'gap-0.5');
    expect(lowerGutter?.querySelector('[data-preview-section-gutter-time-signature]')).toHaveTextContent('44');
    expect(gutterLabel).toHaveTextContent('Top Note');
    expect(gutterLabel).toHaveClass('h-[14px]');
  });

  it('places inline time-signature bar labels below the signature instead of before notation', () => {
    const inlineTimeSignatureSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [
          { id: 'bar-1', chords: ['C'] },
          { id: 'bar-2', chords: ['Dm9'], riff: '6 7 1 2 3 4', label: 'DOT', timeSignature: '6/8' }
        ]
      }]
    };
    const { container } = render(
      <ChordSheet
        song={inlineTimeSignatureSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
      />
    );

    const inlineSignatureLabel = container.querySelector('[data-preview-inline-time-signature-label]');
    expect(inlineSignatureLabel).toHaveTextContent('DOT');
    expect(inlineSignatureLabel).toHaveClass('bottom-[6px]', 'left-0.5', 'w-[30px]', 'justify-center', 'leading-none');
    expect(inlineSignatureLabel?.querySelector('span')).toHaveClass('-translate-y-[1.5px]');
    expect(container.querySelector('[data-preview-inline-time-signature]')).toHaveTextContent('68');
    expect(container.querySelector('[data-preview-bottom-lane]')).toHaveTextContent('6');
    expect(container.querySelector('[data-preview-bottom-lane]')).toHaveClass('pl-8');
    expect(container.querySelector('[data-preview-bottom-lane]')).not.toHaveTextContent('DOT');
  });

  it('renders repeat endings as prominent house brackets', () => {
    const endingSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [
          { id: 'bar-1', chords: ['C'], ending: '1' },
          { id: 'bar-2', chords: ['G'], ending: '1' }
        ]
      }]
    };
    const { container, rerender } = render(
      <ChordSheet
        song={endingSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
      />
    );

    const brackets = container.querySelectorAll('[data-sheet-ending-bracket="1"]');
    expect(brackets).toHaveLength(2);
    expect(brackets[0]).toHaveClass('-top-[16px]', 'h-[12px]', '-left-[2px]', '-right-[1px]', 'border-l-[2px]');
    expect(brackets[1]).toHaveClass('-left-[1px]', 'right-0', 'border-r-[2px]');
    expect(container.querySelector('[data-sheet-ending-number="1"]')).toHaveClass('left-[2px]', '-top-[1px]', 'text-[13px]', 'font-semibold', 'text-gray-950');
    expect(screen.getByText('1.')).toBeInTheDocument();

    rerender(
      <ChordSheet
        song={{ ...endingSong, barRowCount: 3 }}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
      />
    );
    expect(container.querySelectorAll('[data-sheet-ending-bracket="1"]')[0]).toHaveClass('-top-[16px]');
  });

  it.each([1, 2, 3] as const)('continues one second ending over two four-bar rows in %s-line mode without repeating its number', barRowCount => {
    const source: Song = { ...song, barRowCount, sections: [{ ...song.sections[0], bars: Array.from({ length: 8 }, (_, index) => ({
      id: `ending-${index}`, chords: ['C'], ending: '2'
    })) }] };
    const before = JSON.stringify(source);
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    const brackets = container.querySelectorAll('[data-sheet-ending-bracket="2"]');
    expect(brackets).toHaveLength(8);
    expect(container.querySelectorAll('[data-sheet-ending-number="2"]')).toHaveLength(1);
    expect(brackets[0]).toHaveClass('border-l-[2px]');
    expect(brackets[3]).not.toHaveClass('border-r-[2px]');
    expect(brackets[4]).not.toHaveClass('border-l-[2px]');
    expect(brackets[7]).toHaveClass('border-r-[2px]');
    expect(container).not.toHaveTextContent('續');
    expect(JSON.stringify(source)).toBe(before);
  });

  it('continues an ending across printed pages with its number only at the original start', () => {
    const source: Song = { ...song, barRowCount: 3, sections: [{ ...song.sections[0], bars: Array.from({ length: 48 }, (_, index) => ({
      id: `page-ending-${index}`, chords: ['C'], ending: '2'
    })) }] };
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    const pages = container.querySelectorAll('[data-print-page]');
    expect(pages.length).toBeGreaterThan(1);
    expect(container.querySelectorAll('[data-sheet-ending-number="2"]')).toHaveLength(1);
    const continuation = pages[1].querySelector('[data-sheet-ending-bracket="2"]');
    expect(continuation).toBeInTheDocument();
    expect(continuation).not.toHaveClass('border-l-[2px]');
    expect(pages[1].querySelector('[data-sheet-ending-number="2"]')).toBeNull();
  });

  it('starts a new ending after a gap or a section boundary even when the number is the same', () => {
    const source: Song = { ...song, sections: [
      { id: 'first', title: 'Verse', bars: [
        { id: 'a', chords: ['C'], ending: '2' }, { id: 'gap', chords: ['G'] },
        ...Array.from({ length: 4 }, (_, index) => ({ id: `b-${index}`, chords: ['F'], ending: '2' }))
      ] },
      { id: 'second', title: 'Chorus', bars: [{ id: 'c', chords: ['G'], ending: '2' }] }
    ] };
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    expect(container.querySelectorAll('[data-sheet-ending-number="2"]')).toHaveLength(3);
    expect(container.querySelector('[data-preview-clipboard-bar="b-1"] [data-sheet-ending-bracket]')).not.toHaveClass('border-r-[2px]');
    expect(container.querySelector('[data-preview-clipboard-bar="b-2"] [data-sheet-ending-bracket]')).not.toHaveClass('border-l-[2px]');
  });

  it('closes an ending after the final covered measure of a merged rest', () => {
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: Array.from({ length: 4 }, (_, index) => ({
      id: `rest-ending-${index}`, chords: index === 0 ? ['|4|'] : [], ending: '2'
    })) }] };
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    const brackets = container.querySelectorAll('[data-sheet-ending-bracket="2"]');
    expect(brackets).toHaveLength(1);
    expect(brackets[0]).toHaveClass('border-l-[2px]', 'border-r-[2px]');
    expect(container.querySelectorAll('[data-sheet-ending-number="2"]')).toHaveLength(1);
  });

  it('shrinks multi-number repeat ending labels and offsets first-beat push markers', () => {
    const endingPushSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [{ id: 'bar-1', chords: ['C<', 'G<'], ending: '1,2' }]
      }]
    };
    const { container } = render(
      <ChordSheet
        song={endingPushSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
      />
    );

    const markers = container.querySelectorAll('[data-chord-marker="push"]');
    const endingNumber = container.querySelector('[data-sheet-ending-number="1,2"]');
    expect(endingNumber).toHaveAttribute('data-sheet-ending-multiple', 'true');
    expect(endingNumber).toHaveClass('text-[11px]', 'tracking-[-0.02em]');
    expect(screen.getByText('1., 2.')).toBeInTheDocument();
    expect(markers[0]).toHaveAttribute('data-ending-collision-offset', 'true');
    expect(markers[0]).toHaveClass('left-[60%]', '-top-[12px]');
    expect(markers[1]).not.toHaveAttribute('data-ending-collision-offset');
  });

  it('keeps top labels closer to the bar and text-only navigation marks inside the measure', () => {
    const navigationLabelSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [{
          id: 'bar-1',
          chords: ['C'],
          leftText: 'Vamp',
          annotation: 'Cue',
          rightMarker: 'fine'
        }]
      }]
    };
    render(
      <ChordSheet
        song={navigationLabelSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
      />
    );

    expect(screen.getByText('Vamp').parentElement).toHaveClass('-top-[12px]');
    expect(screen.getByText('Cue')).toHaveClass('-top-[10px]');
    expect(screen.getByText('Fine').parentElement).toHaveClass('-bottom-[16px]', 'right-1');
  });

  it('prints the full D.C. al Fine instruction from its structured marker', () => {
    const navigationSong: Song = {
      ...song,
      sections: [{ ...song.sections[0], bars: [{ id: 'dc-fine-bar', chords: ['C'], rightMarker: 'dc-al-fine' }] }]
    };
    render(<ChordSheet song={navigationSong} language="zh" currentKey="C" previewIdentity="song-1" />);
    expect(screen.getByText('D.C. al Fine')).toBeInTheDocument();
  });

  it('keeps text-only navigation marks away from rhythm and jianpu lanes', () => {
    const navigationWithNotationSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [{
          id: 'bar-1',
          chords: ['C'],
          rhythm: 'q q q q',
          rightMarker: 'fine'
        }]
      }]
    };
    const { container } = render(
      <ChordSheet
        song={navigationWithNotationSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
      />
    );

    const bottomLane = container.querySelector('[data-preview-bottom-lane]');
    expect(bottomLane).not.toHaveClass('pr-[96px]');
    expect(bottomLane).toHaveStyle({ top: '40px' });
    expect(screen.getByText('Fine').parentElement).toHaveClass('-bottom-[16px]', 'right-1');
    expect(screen.getByText('Fine').parentElement).not.toHaveClass('top-[2px]');
  });

  it('keeps Nashville accidentals visually separated from numeric degrees', () => {
    const nashvilleSong: Song = {
      ...song,
      showNashvilleNumbers: true,
      sections: [{
        ...song.sections[0],
        bars: [{ id: 'bar-1', chords: ['Eb', 'G#'] }]
      }]
    };
    const { container } = render(
      <ChordSheet
        song={nashvilleSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
      />
    );

    const accidentalDegrees = container.querySelectorAll('.sheet-bar span[style*="padding-left"]');
    expect(accidentalDegrees.length).toBeGreaterThan(0);
    accidentalDegrees.forEach((degree) => {
      expect(degree).toHaveStyle({ paddingLeft: '0.35em' });
    });
  });

  it('gives rows with chords, rhythm, and jianpu extra vertical space', () => {
    const threeRowSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [{ id: 'bar-1', chords: ['Gaug', 'A7'], rhythm: 'e e q q', riff: '5 6 7 1' }]
      }]
    };
    const { container, rerender } = render(
      <ChordSheet
        song={threeRowSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
      />
    );

    const row = container.querySelector('[data-preview-row-three-notation-rows="true"]');
    const bar = container.querySelector('[data-preview-three-notation-rows="true"]');
    const lanes = container.querySelectorAll('[data-preview-edit-anchor$="|rhythm|all"], [data-preview-edit-anchor$="|jianpu|all"]');
    const chordGrid = container.querySelector('[data-notation-aligned-chords]');

    expect(row).toHaveClass('min-h-[94px]', 'flex-[1.45]');
    expect(row).toHaveAttribute('data-preview-layout-weight', '1.45');
    expect(bar).toHaveStyle({ paddingBottom: '58px' });
    expect(chordGrid).toHaveClass('h-[27px]');
    expect(lanes[0]).toHaveClass('h-[18px]');
    expect(lanes[1]).toHaveClass('h-[18px]');

    rerender(
      <ChordSheet
        song={{ ...threeRowSong, barRowCount: 3 }}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
      />
    );
    expect(container.querySelector('[data-notation-aligned-chords]')).toHaveClass('h-[27px]');
  });

  it('places the opening instrument label before the pickup and keeps it editable without duplicating it in bar one', () => {
    const source: Song = { ...song, pickup: { timeSignature: '2/4', riff: '1 | 7,_1_' }, sections: [{ id: 'intro', title: 'Intro', bars: [
      { id: 'first', chords: ['Bbadd9'], label: 'PN', riff: '5 | - | - | 3_2_' }
    ] }] };
    const before = JSON.stringify(source);
    const onElementClick = vi.fn();
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" onElementClick={onElementClick} />);
    const pickup = container.querySelector('[data-preview-pickup]')!;
    const label = pickup.querySelector('[data-preview-pickup-label]')!;
    expect(label).toHaveTextContent('PN');
    expect(container.querySelectorAll('[data-preview-bar-label]')).toHaveLength(1);
    expect(container.querySelector('.sheet-bar [data-preview-bar-label]')).toBeNull();
    const openingDigit = pickup.querySelector<HTMLElement>('[data-jianpu-onset="0"]')!;
    const barDigit = container.querySelector<HTMLElement>('.sheet-bar [data-jianpu-onset="0"]')!;
    expect(openingDigit.style.fontSize).toBe(barDigit.style.fontSize);
    fireEvent.click(label.firstElementChild!);
    expect(onElementClick).toHaveBeenCalledWith(0, 0, 'label', expect.objectContaining({ sectionId: 'intro', barId: 'first' }));
    expect(JSON.stringify(source)).toBe(before);
  });

  it.each(['subdivided', 'unmetered', 'untimed'] as const)('aligns pickup and gutter with the %s first-measure anchor', kind => {
    const baseBar = { id: 'first', chords: ['C'], rhythm: 'q q q q', riff: '1 | 2 | 3 | 4', label: 'Band', labelLane: 'rhythm' as const };
    const bar = { ...baseBar, ...(kind === 'subdivided' ? { chordSubdivisions: [{ beat: 0, offset: 0.5 as const, chord: 'G' }] } : kind === 'unmetered' ? { unmeteredChordLines: [['C', 'G']] } : { chordTimingUnspecified: true }) };
    const source: Song = { ...song, pickup: { timeSignature: '1/4', riff: '5', rhythm: 'q' }, sections: [{ id: 's', title: 'Verse', bars: [bar] }] };
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    const lane = container.querySelector<HTMLElement>('[data-preview-bottom-lane]');
    const pickup = container.querySelector<HTMLElement>('[data-preview-pickup]');
    const gutter = container.querySelector<HTMLElement>('[data-preview-section-lower-gutter]');
    if (kind === 'subdivided') {
      expect(lane).toHaveStyle({ top: '40px' }); expect(pickup).toHaveStyle({ top: '36px' });
    } else if (kind === 'unmetered') {
      expect(container.querySelector('[data-unmetered-chord-block]')).toBeInTheDocument();
      expect(lane).toBeNull(); expect(pickup).toBeNull();
    } else {
      expect(lane).toHaveStyle({ bottom: '4px' }); expect(pickup?.style.top).toBe('');
      expect(gutter?.style.top ?? '').toBe('');
    }
  });

  it.each([1, 2, 3] as const)('aligns subdivided and ordinary rhythm lanes in the same row with %i chart lines', barRowCount => {
    const source: Song = { ...song, barRowCount, sections: [{ id: 'intro', title: 'Intro', bars: [
      { id: 'plain-1', chords: ['C'], rhythm: 'q q q q' },
      { id: 'plain-2', chords: ['G'], rhythm: 'q q q q' },
      { id: 'plain-3', chords: ['F'], rhythm: 'q q q q' },
      { id: 'subdivided-4', chords: ['Amaj7', '/', 'A', 'A/C#'], chordSubdivisions: [{beat:2,offset:.5,chord:'Bm'}], rhythm: 'er e q e e q' }
    ] }] };
    const before = JSON.stringify(source);
    const { container, rerender } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    for (const numbers of [false, true]) {
      rerender(<ChordSheet song={{...source,showNashvilleNumbers:numbers}} language="zh" currentKey="C" />);
      const lanes = container.querySelectorAll('[data-preview-bottom-lane]');
      expect(lanes).toHaveLength(4);
      lanes.forEach(lane => expect(lane).toHaveStyle({top:'40px'}));
    }
    expect(JSON.stringify(source)).toBe(before);
  });

  it('keeps a chord with one melody at the normal two-line pagination weight', () => {
    const bars = Array.from({ length: 40 }, (_, index) => ({ id: `melody-${index}`, chords: ['C'], riff: '1 | 2 | 3 | 4' }));
    const { container } = render(<ChordSheet song={{ ...song, barRowCount: 2, sections: [{ id: 's', title: 'Verse', bars }] }} language="zh" currentKey="C" />);
    expect(container.querySelectorAll('[data-print-page]')).toHaveLength(1);
    const row = container.querySelector('[data-preview-compact-notation-row]');
    expect(row).toHaveAttribute('data-preview-layout-weight', '1');
    expect(row).toHaveClass('flex-1');
    expect(row).toHaveStyle({ maxHeight: '68px' });
    expect(container.querySelector('[data-preview-bottom-lane]')).toHaveStyle({ top: '40px' });
  });

  it('keeps extra intro voices local without stretching chord-only verses', () => {
    const source: Song = { ...song, barRowCount: 2, sections: [
      { id: 'intro', title: 'Intro', bars: [{ id: 'intro-bar', chords: ['C'], riff: '1 | 2 | 3 | 4', riffVoices: [{ id: 'bass', riff: '5 | 5 | 5 | 5', label: 'Bass' }] }] },
      { id: 'verse', title: 'Verse', bars: [{ id: 'verse-bar', chords: ['C'] }] }
    ] };
    const { container, rerender } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    expect(container.querySelector('[data-preview-section-id="intro"]')).toHaveStyle({ maxHeight: '92px', minHeight: '92px' });
    expect(container.querySelector('[data-preview-section-id="verse"]')).toHaveStyle({ maxHeight: '68px' });
    rerender(<ChordSheet song={{ ...source, barRowCount: 3 }} language="zh" currentKey="C" />);
    expect((container.querySelector('[data-preview-section-id="verse"]') as HTMLElement).style.maxHeight).toBe('');
  });

  it.each([undefined, 2, 1] as const)('preserves the selected height for chord-only rows (setting %s)', barRowCount => {
    const { container } = render(<ChordSheet song={{ ...song, barRowCount }} language="zh" currentKey="C" />);
    expect(container.querySelector('[data-sheet-bar-row-count]')).toHaveAttribute('data-sheet-bar-row-count', String(barRowCount ?? 2));
    expect(container.querySelector('[data-preview-section-id="section-1"]')).toHaveStyle({ maxHeight: barRowCount === 1 ? '34px' : '68px' });
  });

  it.each([
    { riff: '1 | 2 | 3 | 4' },
    { rhythm: 'q q q q' },
    { riff: '1 | 2 | 3 | 4', rhythm: 'q q q q' }
  ])('keeps three-line melody/rhythm rows at the same flexible height as chord-only rows (%j)', notation => {
    const source: Song = { ...song, barRowCount: 3, sections: [
      { id: 'intro', title: 'Intro', bars: [{ id: 'intro-bar', chords: ['C'], ...notation }] },
      { id: 'verse', title: 'Verse', bars: [{ id: 'verse-bar', chords: ['C'] }] }
    ] };
    const before = JSON.stringify(source);
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    for (const id of ['intro', 'verse']) {
      const row = container.querySelector(`[data-preview-section-id="${id}"]`) as HTMLElement;
      expect(row).toHaveClass('flex-1');
      expect(row.style.maxHeight).toBe('');
      expect(row.style.minHeight).toBe('');
    }
    expect(container.querySelector('[data-preview-bottom-lane]')).toHaveStyle({ top: '40px' });
    expect(container.querySelectorAll('[data-print-page]')).toHaveLength(1);
    expect(JSON.stringify(source)).toBe(before);
  });

  it('keeps sparse multi-voice notation near its chords while reserving every voice row', () => {
    const source: Song = { ...song, barRowCount: 3, sections: [{ id: 'section-1', title: 'Verse', bars: [{ id: 'bar-1', chords: ['C'], rhythm: 'q q q q', riff: '1 | 2 | 3 | 4',
      rhythmVoices: [{ id: 'kick', label: 'Kick', rhythm: 'q' }], riffVoices: [{ id: 'bass', label: 'Bass', riff: '5' }, { id: 'flute', label: 'Flute', riff: '3' }]
    }] }] };
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    const row = container.querySelector('[data-preview-compact-notation-row]');
    expect(row).toHaveStyle({ minHeight: '164px', maxHeight: '164px' });
    expect(container.querySelector('[data-rhythm-voice="kick"]')).toBeInTheDocument();
    expect(container.querySelector('[data-jianpu-voice="bass"]')).toBeInTheDocument();
    expect(container.querySelector('[data-jianpu-voice="flute"]')).toBeInTheDocument();
  });

  it('uses the three-line bar height for preview and printable page pagination', () => {
    const bars = Array.from({ length: 36 }, (_, index) => ({
      id: `bar-${index + 1}`,
      chords: ['C']
    }));
    const twoLineSong: Song = {
      ...song,
      barRowCount: 2,
      sections: [{ ...song.sections[0], bars }]
    };
    const { container, rerender } = render(
      <ChordSheet song={twoLineSong} language="zh" currentKey="C" previewIdentity="song-1" />
    );

    expect(container.querySelectorAll('[data-print-page]')).toHaveLength(1);
    expect(container.querySelector('[data-print-page]')).toHaveAttribute('data-sheet-bar-row-count', '2');
    expect(container.querySelector('[data-sheet-content-area]')).toHaveClass('gap-y-6', 'sm:gap-y-8');

    rerender(
      <ChordSheet song={{ ...twoLineSong, barRowCount: 3 }} language="zh" currentKey="C" previewIdentity="song-1" />
    );

    const pages = container.querySelectorAll('[data-print-page]');
    expect(pages).toHaveLength(2);
    expect(pages[0]).toHaveAttribute('data-sheet-bar-row-count', '3');
    expect(container.querySelector('[data-sheet-content-area]')).toHaveClass('gap-y-6', 'sm:gap-y-8');
    expect(pages[0].querySelectorAll('[data-rhythm-measure-row]')).toHaveLength(8);
    expect(pages[1].querySelectorAll('[data-rhythm-measure-row]')).toHaveLength(1);
  });

  it('lets a three-line section-start label drag from the riff lane to the rhythm lane', () => {
    const laneSong: Song = {
      ...song,
      barRowCount: 3,
      sections: [{
        id: 'section-1',
        title: 'Verse',
        bars: [{
          id: 'bar-1',
          chords: ['C'],
          rhythm: 'q q q q',
          riff: '1 2 3 4',
          label: 'LEAD',
          labelLane: 'riff'
        }]
      }]
    };
    const onBarLabelLaneChange = vi.fn();
    const { container } = render(
      <ChordSheet
        song={laneSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        onBarLabelLaneChange={onBarLabelLaneChange}
      />
    );

    const label = container.querySelector<HTMLElement>('[data-preview-section-gutter-label]');
    expect(label).not.toBeNull();
    expect(label).toHaveAttribute('data-preview-label-lane', 'riff');
    expect(label).toHaveAttribute('data-preview-suppress-pan', 'true');
    expect(label).toHaveAttribute('title', '滑鼠拖動；手指長按後拖動調整標籤行');

    fireEvent.pointerDown(label!, { pointerId: 1, button: 0, clientX: 24, clientY: 100 });
    fireEvent.pointerMove(label!, { pointerId: 1, button: 0, clientX: 24, clientY: 80 });
    fireEvent.pointerUp(label!, { pointerId: 1, button: 0, clientX: 24, clientY: 80 });

    expect(onBarLabelLaneChange).toHaveBeenCalledWith(0, 0, 'rhythm');
  });

  it('keeps label mouse dragging from bubbling into preview page panning', () => {
    const laneSong: Song = {
      ...song,
      barRowCount: 3,
      sections: [{
        id: 'section-1',
        title: 'Verse',
        bars: [{
          id: 'bar-1',
          chords: ['C'],
          rhythm: 'q q q q',
          riff: '1 2 3 4',
          label: 'LEAD'
        }]
      }]
    };
    const onOuterMouseDown = vi.fn();
    const { container } = render(
      <div onMouseDown={onOuterMouseDown}>
        <ChordSheet
          song={laneSong}
          language="zh"
          currentKey="C"
          previewIdentity="song-1"
          onElementClick={vi.fn()}
          onBarLabelLaneChange={vi.fn()}
        />
      </div>
    );

    const label = container.querySelector<HTMLElement>('[data-preview-section-gutter-label]');
    expect(label).not.toBeNull();

    fireEvent.mouseDown(label!, { button: 0, clientX: 24, clientY: 100 });

    expect(onOuterMouseDown).not.toHaveBeenCalled();
  });

  it('lets a jianpu-only bar label drag from the riff lane to the rhythm lane', () => {
    const laneSong: Song = {
      ...song,
      barRowCount: 3,
      sections: [{
        id: 'section-1',
        title: 'Verse',
        bars: [{
          id: 'bar-1',
          chords: ['C'],
          riff: '1 2 3 4',
          label: 'LEAD'
        }]
      }]
    };
    const onBarLabelLaneChange = vi.fn();
    const { container } = render(
      <ChordSheet
        song={laneSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        onBarLabelLaneChange={onBarLabelLaneChange}
      />
    );

    const label = container.querySelector<HTMLElement>('[data-preview-section-gutter-label]');
    expect(label).not.toBeNull();
    expect(label).toHaveAttribute('data-preview-label-lane', 'riff');
    expect(label).toHaveAttribute('data-preview-suppress-pan', 'true');

    fireEvent.pointerDown(label!, { pointerId: 5, pointerType: 'mouse', button: 0, clientX: 24, clientY: 100 });
    fireEvent.pointerMove(label!, { pointerId: 5, pointerType: 'mouse', clientX: 24, clientY: 80 });
    fireEvent.pointerUp(label!, { pointerId: 5, pointerType: 'mouse', clientX: 24, clientY: 80 });

    expect(onBarLabelLaneChange).toHaveBeenCalledWith(0, 0, 'rhythm');
  });

  it('renders a jianpu-only label above the jianpu lane when assigned to the rhythm lane', () => {
    const laneSong: Song = {
      ...song,
      barRowCount: 3,
      sections: [{
        id: 'section-1',
        title: '',
        bars: [{
          id: 'bar-1',
          chords: ['C'],
          riff: '1 2 3 4',
          label: 'LEAD',
          labelLane: 'rhythm'
        }]
      }]
    };
    const { container } = render(
      <ChordSheet
        song={laneSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        onBarLabelLaneChange={vi.fn()}
      />
    );

    const bottomLane = container.querySelector<HTMLElement>('[data-preview-bottom-lane]');
    const label = bottomLane?.querySelector<HTMLElement>('[data-preview-bar-label]');
    const jianpuLane = bottomLane?.querySelector<HTMLElement>('[data-preview-edit-anchor$="|jianpu|all"]');

    expect(label).toHaveAttribute('data-preview-label-lane', 'rhythm');
    expect(label && jianpuLane && Boolean(label.compareDocumentPosition(jianpuLane) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
  });

  it('keeps normal label lane changes from shifting the notation lanes in three-line notation', () => {
    const laneSong: Song = {
      ...song,
      barRowCount: 3,
      sections: [{
        id: 'section-1',
        title: '',
        bars: [{
          id: 'bar-1',
          chords: ['C'],
          rhythm: 'q q q q',
          riff: '1 0 2 - 3 4',
          label: 'EG'
        }]
      }]
    };
    const { container } = render(
      <ChordSheet
        song={laneSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        onBarLabelLaneChange={vi.fn()}
      />
    );

    const bottomLane = container.querySelector<HTMLElement>('[data-preview-bottom-lane]');
    const labelColumn = bottomLane?.querySelector<HTMLElement>('[data-preview-bar-label-column]');
    const label = bottomLane?.querySelector<HTMLElement>('[data-preview-bar-label]');
    const rhythmLane = bottomLane?.querySelector<HTMLElement>('[data-preview-edit-anchor$="|rhythm|all"]');
    const jianpuLane = bottomLane?.querySelector<HTMLElement>('[data-preview-edit-anchor$="|jianpu|all"]');

    expect(label).toHaveAttribute('data-preview-label-lane', 'riff');
    expect(labelColumn).toContainElement(label!);
    expect(labelColumn && rhythmLane && Boolean(labelColumn.compareDocumentPosition(rhythmLane) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
    expect(labelColumn && jianpuLane && Boolean(labelColumn.compareDocumentPosition(jianpuLane) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
  });

  it('lets a normal riffLabel drag from the jianpu row to the rhythm row', () => {
    const laneSong: Song = {
      ...song,
      barRowCount: 3,
      sections: [{
        id: 'section-1',
        title: '',
        bars: [{
          id: 'bar-1',
          chords: ['C#m7b5', '', 'F#dim7', ''],
          ending: '1,2',
          annotation: 'Push',
          rhythm: 'e3 e3 e3 q. e',
          riff: "1_t2_t3_t | 3= 4= | b5. | 6'",
          riffLabel: 'Riff'
        }]
      }]
    };
    const onBarLabelLaneChange = vi.fn();
    const { container } = render(
      <ChordSheet
        song={laneSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        onBarLabelLaneChange={onBarLabelLaneChange}
      />
    );

    const label = container.querySelector<HTMLElement>('[data-preview-bar-label]');
    expect(label).toHaveAttribute('data-preview-label-lane', 'riff');
    expect(label).toHaveAttribute('data-preview-suppress-pan', 'true');

    fireEvent.pointerDown(label!, { pointerId: 7, pointerType: 'mouse', button: 0, clientX: 54, clientY: 138 });
    fireEvent.pointerMove(label!, { pointerId: 7, pointerType: 'mouse', clientX: 54, clientY: 110 });
    fireEvent.pointerUp(label!, { pointerId: 7, pointerType: 'mouse', clientX: 54, clientY: 110 });

    expect(onBarLabelLaneChange).toHaveBeenCalledWith(0, 0, 'rhythm');
  });

  it('defaults a section-start label with rhythm and jianpu to the rhythm row', () => {
    const laneSong: Song = {
      ...song,
      barRowCount: 3,
      sections: [{
        id: 'section-1',
        title: 'Lanes / Text',
        bars: [{
          id: 'bar-1',
          chords: ['Ab'],
          rhythm: 'q q q q',
          riff: '1 0 2 - 3 4',
          label: 'EG'
        }]
      }]
    };
    const { container } = render(
      <ChordSheet
        song={laneSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        onBarLabelLaneChange={vi.fn()}
      />
    );

    const lowerGutter = container.querySelector<HTMLElement>('[data-preview-section-lower-gutter]');
    const label = lowerGutter?.querySelector<HTMLElement>('[data-preview-section-gutter-label]');

    expect(label).toHaveAttribute('data-preview-label-lane', 'rhythm');
    expect(lowerGutter).toHaveClass('bottom-[30px]', 'gap-0');
  });

  it('lets a default section-start rhythm-row label drag down to the riff row', () => {
    const laneSong: Song = {
      ...song,
      barRowCount: 3,
      sections: [{
        id: 'section-1',
        title: 'Lanes / Text',
        bars: [{
          id: 'bar-1',
          chords: ['Ab'],
          rhythm: 'q q q q',
          riff: '1 0 2 - 3 4',
          label: 'EG'
        }]
      }]
    };
    const onBarLabelLaneChange = vi.fn();
    const { container } = render(
      <ChordSheet
        song={laneSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        onBarLabelLaneChange={onBarLabelLaneChange}
      />
    );

    const label = container.querySelector<HTMLElement>('[data-preview-section-gutter-label]');
    expect(label).toHaveAttribute('data-preview-label-lane', 'rhythm');
    expect(label).toHaveAttribute('data-preview-suppress-pan', 'true');

    fireEvent.pointerDown(label!, { pointerId: 8, pointerType: 'mouse', button: 0, clientX: 24, clientY: 90 });
    fireEvent.pointerMove(label!, { pointerId: 8, pointerType: 'mouse', clientX: 24, clientY: 130 });
    fireEvent.pointerUp(label!, { pointerId: 8, pointerType: 'mouse', clientX: 24, clientY: 130 });

    expect(onBarLabelLaneChange).toHaveBeenCalledWith(0, 0, 'riff');
  });

  it('keeps touch page scrolling from triggering label lane dragging before long press', () => {
    const laneSong: Song = {
      ...song,
      barRowCount: 3,
      sections: [{
        id: 'section-1',
        title: 'Verse',
        bars: [{
          id: 'bar-1',
          chords: ['C'],
          rhythm: 'q q q q',
          riff: '1 2 3 4',
          label: 'LEAD'
        }]
      }]
    };
    const onBarLabelLaneChange = vi.fn();
    const { container } = render(
      <ChordSheet
        song={laneSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        onBarLabelLaneChange={onBarLabelLaneChange}
      />
    );

    const label = container.querySelector<HTMLElement>('[data-preview-section-gutter-label]');
    expect(label).not.toBeNull();
    expect(label).not.toHaveStyle({ touchAction: 'none' });

    fireEvent.pointerDown(label!, { pointerId: 2, pointerType: 'touch', button: 0, clientX: 24, clientY: 100 });
    fireEvent.pointerMove(label!, { pointerId: 2, pointerType: 'touch', clientX: 24, clientY: 116 });
    fireEvent.pointerUp(label!, { pointerId: 2, pointerType: 'touch', clientX: 24, clientY: 116 });

    expect(onBarLabelLaneChange).not.toHaveBeenCalled();
  });

  it('allows touch label lane dragging after a long press', () => {
    vi.useFakeTimers();
    try {
      const laneSong: Song = {
        ...song,
        barRowCount: 3,
        sections: [{
          id: 'section-1',
          title: 'Verse',
          bars: [{
            id: 'bar-1',
            chords: ['C'],
            rhythm: 'q q q q',
            riff: '1 2 3 4',
            label: 'LEAD',
            labelLane: 'riff'
          }]
        }]
      };
      const onBarLabelLaneChange = vi.fn();
      const { container } = render(
        <ChordSheet
          song={laneSong}
          language="zh"
          currentKey="C"
          previewIdentity="song-1"
          onElementClick={vi.fn()}
          onBarLabelLaneChange={onBarLabelLaneChange}
        />
      );

      const label = container.querySelector<HTMLElement>('[data-preview-section-gutter-label]');
      expect(label).not.toBeNull();

      fireEvent.pointerDown(label!, { pointerId: 3, pointerType: 'touch', button: 0, clientX: 24, clientY: 100 });
      act(() => {
        vi.advanceTimersByTime(280);
      });
      fireEvent.pointerMove(label!, { pointerId: 3, pointerType: 'touch', clientX: 24, clientY: 80 });
      fireEvent.pointerUp(label!, { pointerId: 3, pointerType: 'touch', clientX: 24, clientY: 80 });

      expect(onBarLabelLaneChange).toHaveBeenCalledWith(0, 0, 'rhythm');
    } finally {
      vi.useRealTimers();
    }
  });

  it('prevents native page scrolling only after a touch label drag is armed', () => {
    vi.useFakeTimers();
    try {
      const laneSong: Song = {
        ...song,
        barRowCount: 3,
        sections: [{
          id: 'section-1',
          title: 'Verse',
          bars: [{
            id: 'bar-1',
            chords: ['C'],
            rhythm: 'q q q q',
            riff: '1 2 3 4',
            label: 'LEAD'
          }]
        }]
      };
      const { container } = render(
        <ChordSheet
          song={laneSong}
          language="zh"
          currentKey="C"
          previewIdentity="song-1"
          onElementClick={vi.fn()}
          onBarLabelLaneChange={vi.fn()}
        />
      );

      const label = container.querySelector<HTMLElement>('[data-preview-section-gutter-label]');
      expect(label).not.toBeNull();

      fireEvent.pointerDown(label!, { pointerId: 4, pointerType: 'touch', button: 0, clientX: 24, clientY: 100 });
      const preLongPressMove = new Event('touchmove', { bubbles: true, cancelable: true });
      document.dispatchEvent(preLongPressMove);
      expect(preLongPressMove.defaultPrevented).toBe(false);

      act(() => {
        vi.advanceTimersByTime(280);
      });
      const armedMove = new Event('touchmove', { bubbles: true, cancelable: true });
      document.dispatchEvent(armedMove);
      expect(armedMove.defaultPrevented).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('swaps the section-start label and temporary time signature when the label is on row two', () => {
    const laneSong: Song = {
      ...song,
      barRowCount: 3,
      sections: [{
        id: 'section-1',
        title: 'Verse',
        bars: [{
          id: 'bar-1',
          chords: ['C'],
          rhythm: 'q q q q',
          riff: '1 2 3 4',
          label: 'LEAD',
          labelLane: 'rhythm',
          timeSignature: '6/8'
        }]
      }]
    };
    const { container } = render(
      <ChordSheet song={laneSong} language="zh" currentKey="C" previewIdentity="song-1" />
    );

    const gutter = container.querySelector<HTMLElement>('[data-preview-section-lower-gutter]');
    const children = Array.from(gutter?.children ?? []);

    expect(children[0]).toHaveAttribute('data-preview-section-gutter-label');
    expect(children[1]).toHaveAttribute('data-preview-section-gutter-time-signature-swapped');
  });

  it('lets a section-start label with a temporary time signature drag from the gutter area', () => {
    const laneSong: Song = {
      ...song,
      barRowCount: 3,
      sections: [{
        id: 'section-1',
        title: 'Bridge',
        bars: [{
          id: 'bar-1',
          chords: ['Db/F'],
          rhythm: 'h hr',
          riff: '1 2 3',
          label: '3/4',
          timeSignature: '3/4'
        }]
      }]
    };
    const onBarLabelLaneChange = vi.fn();
    const { container } = render(
      <ChordSheet
        song={laneSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        onBarLabelLaneChange={onBarLabelLaneChange}
      />
    );

    const gutter = container.querySelector<HTMLElement>('[data-preview-section-lower-gutter]');
    expect(gutter).toHaveAttribute('data-preview-suppress-pan', 'true');

    fireEvent.pointerDown(gutter!, { pointerId: 6, pointerType: 'mouse', button: 0, clientX: 24, clientY: 120 });
    fireEvent.pointerMove(gutter!, { pointerId: 6, pointerType: 'mouse', clientX: 24, clientY: 88 });
    fireEvent.pointerUp(gutter!, { pointerId: 6, pointerType: 'mouse', clientX: 24, clientY: 88 });

    expect(onBarLabelLaneChange).toHaveBeenCalledWith(0, 0, 'rhythm');
  });

  it('lets an inline temporary time-signature label drag from the signature area', () => {
    const laneSong: Song = {
      ...song,
      barRowCount: 3,
      sections: [{
        id: 'section-1',
        title: '',
        bars: [{
          id: 'bar-1',
          chords: ['Db/F'],
          rhythm: 'h hr',
          riff: '1 2 3',
          label: '3/4',
          timeSignature: '3/4'
        }]
      }]
    };
    const onBarLabelLaneChange = vi.fn();
    const { container } = render(
      <ChordSheet
        song={laneSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        onBarLabelLaneChange={onBarLabelLaneChange}
      />
    );

    const signature = container.querySelector<HTMLElement>('[data-preview-inline-time-signature]');
    const label = container.querySelector<HTMLElement>('[data-preview-inline-time-signature-label]');

    expect(signature).toHaveAttribute('data-preview-suppress-pan', 'true');
    expect(label).toHaveAttribute('data-preview-suppress-pan', 'true');

    fireEvent.pointerDown(signature!, { pointerId: 7, pointerType: 'mouse', button: 0, clientX: 24, clientY: 120 });
    fireEvent.pointerMove(signature!, { pointerId: 7, pointerType: 'mouse', clientX: 24, clientY: 88 });
    fireEvent.pointerUp(signature!, { pointerId: 7, pointerType: 'mouse', clientX: 24, clientY: 88 });

    expect(onBarLabelLaneChange).toHaveBeenCalledWith(0, 0, 'rhythm');
  });

  it('raises an inline temporary time-signature label when assigned to the rhythm lane', () => {
    const laneSong: Song = {
      ...song,
      barRowCount: 3,
      sections: [{
        id: 'section-1',
        title: '',
        bars: [{
          id: 'bar-1',
          chords: ['Db/F'],
          rhythm: 'h hr',
          riff: '1 2 3',
          label: '3/4',
          labelLane: 'rhythm',
          timeSignature: '3/4'
        }]
      }]
    };
    const { container } = render(
      <ChordSheet
        song={laneSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        onBarLabelLaneChange={vi.fn()}
      />
    );

    const signature = container.querySelector<HTMLElement>('[data-preview-inline-time-signature]');
    const label = container.querySelector<HTMLElement>('[data-preview-inline-time-signature-label]');
    expect(label).toHaveAttribute('data-preview-label-lane', 'rhythm');
    expect(label).toHaveClass('bottom-[30px]');
    expect(signature).toHaveClass('top-[10px]');
    expect(signature?.className).not.toContain('top-1/2');
  });

  it('keeps an inline temporary time signature centered beside a riff-lane label', () => {
    const laneSong: Song = {
      ...song,
      barRowCount: 3,
      sections: [{
        id: 'section-1',
        title: '',
        bars: [{
          id: 'bar-1',
          chords: ['Db/F'],
          rhythm: 'h hr',
          riff: '1 2 3',
          label: '3/4',
          labelLane: 'riff',
          timeSignature: '3/4'
        }]
      }]
    };
    const { container } = render(
      <ChordSheet
        song={laneSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        onBarLabelLaneChange={vi.fn()}
      />
    );

    const signature = container.querySelector<HTMLElement>('[data-preview-inline-time-signature]');
    const label = container.querySelector<HTMLElement>('[data-preview-inline-time-signature-label]');

    expect(label).toHaveAttribute('data-preview-label-lane', 'riff');
    expect(label).toHaveClass('bottom-[6px]');
    expect(signature).toHaveClass('top-1/2', '-translate-y-1/2');
    expect(signature?.className).not.toContain('top-[10px]');
  });

  it('caps two-line printable pages at ten rows with maximum row spacing', () => {
    const bars = Array.from({ length: 44 }, (_, index) => ({
      id: `bar-${index + 1}`,
      chords: ['C']
    }));
    const twoLineSong: Song = {
      ...song,
      barRowCount: 2,
      sections: [{ ...song.sections[0], bars }]
    };
    const { container } = render(
      <ChordSheet song={twoLineSong} language="zh" currentKey="C" previewIdentity="song-1" />
    );

    const pages = container.querySelectorAll('[data-print-page]');
    expect(pages).toHaveLength(2);
    expect(pages[0]).toHaveAttribute('data-sheet-bar-row-count', '2');
    expect(container.querySelector('[data-sheet-content-area]')).toHaveClass('gap-y-6', 'sm:gap-y-8');
    expect(pages[0].querySelectorAll('[data-rhythm-measure-row]')).toHaveLength(10);
    expect(pages[1].querySelectorAll('[data-rhythm-measure-row]')).toHaveLength(1);
  });

  it('fits a 37-bar two-line chart with a two-voice intro by tightening row gaps', () => {
    const source: Song = { ...song, barRowCount: 2, sections: [4, 8, 16, 9].map((count, sIdx) => ({
      id: `section-${sIdx}`, title: ['Intro', 'Verse', 'Chorus', 'Bridge'][sIdx],
      bars: Array.from({ length: count }, (_, bIdx) => ({
        id: `bar-${sIdx}-${bIdx}`, chords: ['C'],
        ...(sIdx === 0 ? { riff: '1 | 2 | 3 | 4', riffVoices: [{ id: 'bass', label: 'Bass', riff: '5 | 5 | 5 | 5' }] } : {})
      }))
    })) };
    const before = JSON.stringify(source);
    const { container, rerender } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    expect(container.querySelectorAll('[data-print-page]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-preview-clipboard-bar]')).toHaveLength(37);
    expect(container.querySelector('[data-sheet-content-area]')).toHaveStyle({ rowGap: 'min(var(--sheet-row-gap), 20px)' });
    expect(container.querySelector('[data-preview-section-id="section-0"]')).toHaveStyle({ maxHeight: '92px' });
    expect(container.querySelector('[data-preview-section-id="section-1"]')).toHaveStyle({ maxHeight: '68px' });
    rerender(<ChordSheet song={source} language="zh" currentKey="C" onAddBarClick={vi.fn()} onAddSectionAfterClick={vi.fn()} />);
    expect(container.querySelectorAll('[data-print-page]')).toHaveLength(1);
    expect(container.querySelector('[data-preview-add-choice-row]')).toBeNull();
    expect(JSON.stringify(source)).toBe(before);
  });

  it('starts another page when dense two-line notation cannot fit at the minimum row gap', () => {
    const source: Song = { ...song, barRowCount: 2, sections: [{ ...song.sections[0], bars: Array.from({ length: 44 }, (_, index) => ({
      id: `dense-${index}`, chords: ['C'], rhythm: 'q q q q', riff: '1 | 2 | 3 | 4'
    })) }] };
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    const pages = container.querySelectorAll('[data-print-page]');
    expect(pages).toHaveLength(2);
    expect(pages[0].querySelectorAll('[data-rhythm-measure-row]')).toHaveLength(8);
    expect(container.querySelectorAll('[data-preview-clipboard-bar]')).toHaveLength(44);
    expect(pages[0].querySelector('[data-sheet-content-area]')).toHaveStyle({ rowGap: 'min(var(--sheet-row-gap), 20px)' });
  });

  it('moves a continuing section start off the last row of a page', () => {
    const leadInBars = Array.from({ length: 36 }, (_, index) => ({
      id: `lead-${index + 1}`,
      chords: ['C']
    }));
    const continuingSectionBars = Array.from({ length: 8 }, (_, index) => ({
      id: `bridge-${index + 1}`,
      chords: ['F']
    }));
    const sectionBreakSong: Song = {
      ...song,
      barRowCount: 2,
      sections: [
        { id: 'section-1', title: 'Verse', bars: leadInBars },
        { id: 'section-2', title: 'Bridge', bars: continuingSectionBars }
      ]
    };
    const { container } = render(
      <ChordSheet song={sectionBreakSong} language="zh" currentKey="C" previewIdentity="song-1" />
    );

    const pages = container.querySelectorAll('[data-print-page]');
    expect(pages).toHaveLength(2);
    expect(pages[0].querySelectorAll('[data-preview-section-id="section-1"] [data-rhythm-measure-row]')).toHaveLength(9);
    expect(pages[0].querySelectorAll('[data-preview-closed-page-row]')).toHaveLength(1);
    expect(pages[0].querySelectorAll('[data-preview-invisible-page-spacer]')).toHaveLength(1);
    expect(pages[0].querySelector('[data-preview-closed-measure]')).toBeNull();
    expect(pages[0].querySelector('[data-preview-section-id="section-2"]')).toBeNull();
    expect(pages[1].querySelectorAll('[data-preview-section-id="section-2"] [data-rhythm-measure-row]')).toHaveLength(2);
  });

  it('keeps add controls from creating a third page after moving a section start', () => {
    // The 71-bar chart has nine rows before Verse 2; keeping its opening
    // together fills page one with a spacer and page two with ten music rows.
    const source: Song = {
      ...song,
      barRowCount: 2,
      sections: [4, 8, 4, 17, 8, 4, 16, 10].map((count, sectionIndex) => ({
        id: `section-${sectionIndex}`,
        title: ['Intro', 'Verse 1', 'Pre-Chorus 1', 'Chorus 1', 'Verse 2', 'Pre-Chorus 2', 'Chorus 2', 'Bridge'][sectionIndex],
        bars: Array.from({ length: count }, (_, barIndex) => ({
          id: `bar-${sectionIndex}-${barIndex}`, chords: ['C']
        }))
      }))
    };
    const before = JSON.stringify(source);
    const { container, rerender } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    expect(container.querySelectorAll('[data-print-page]')).toHaveLength(2);

    rerender(<ChordSheet song={source} language="zh" currentKey="C" onAddBarClick={vi.fn()} onAddSectionAfterClick={vi.fn()} />);
    const pages = container.querySelectorAll('[data-print-page]');
    expect(pages).toHaveLength(2);
    expect(pages[0].querySelectorAll('[data-rhythm-measure-row]')).toHaveLength(9);
    expect(pages[1].querySelectorAll('[data-rhythm-measure-row]')).toHaveLength(10);
    expect(container.querySelectorAll('[data-preview-clipboard-bar]')).toHaveLength(71);
    expect(container.querySelector('[data-preview-add-choice-row]')).toBeNull();
    expect(JSON.stringify(source)).toBe(before);
  });

  it('keeps add controls within the remaining capacity of weighted notation rows', () => {
    const source: Song = {
      ...song,
      barRowCount: 1,
      sections: [{ ...song.sections[0], bars: Array.from({ length: 32 }, (_, index) => ({
        id: `bar-${index}`, chords: ['C'], rhythm: 'q q q q', riff: '1 2 3 4'
      })) }]
    };
    const { container, rerender } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    expect(container.querySelectorAll('[data-print-page]')).toHaveLength(1);

    rerender(<ChordSheet song={source} language="zh" currentKey="C" onAddBarClick={vi.fn()} onAddSectionAfterClick={vi.fn()} />);
    expect(container.querySelectorAll('[data-print-page]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-preview-clipboard-bar]')).toHaveLength(32);
    expect(container.querySelector('[data-preview-add-choice-row]')).toBeNull();
  });

  it('fits one-line music, add controls and writable rows above the footer on both pages', () => {
    let number = 0;
    const source: Song = { ...song, barRowCount: 1, sections: [10, 28, 14, 8, 28, 14, 8, 14, 4].map((count, index) => ({
      id: `s${index}`, title: `Section ${index + 1}`,
      bars: Array.from({ length: count }, () => ({ id: `b${++number}`, chords: ['Cm9'] }))
    })) };
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" onAddBarClick={vi.fn()} />);
    const areas = [...container.querySelectorAll<HTMLElement>('[data-sheet-content-area]')];
    expect(areas).toHaveLength(2);
    expect(areas[0].querySelectorAll('[data-preview-clipboard-bar]')).toHaveLength(68);
    expect(areas[1].querySelector('[data-preview-add-choice-row]')).toBeInTheDocument();
    // All 18 first-page rows share 17 gaps. On the last page the add control
    // and writable lines also consume height and gaps.
    for (const [pageIndex, area] of areas.entries()) {
      const count = area.children.length;
      expect(count * 34 + (count - 1) * 16).toBeLessThanOrEqual(pageIndex === 0 ? 900 : 940);
      expect(area.style.rowGap).toContain('100%');
    }
    expect([...container.querySelectorAll('[data-preview-clipboard-bar]')].map(bar => bar.getAttribute('data-preview-clipboard-bar')))
      .toEqual(source.sections.flatMap(section => section.bars.map(bar => bar.id)));
  });

  it('moves one-line music to the following page when a continuation page is full', () => {
    const bars = Array.from({ length: 152 }, (_, i) => ({ id: `b${i + 1}`, chords: ['C'] }));
    const source: Song = { ...song, barRowCount: 1, sections: [{ ...song.sections[0], bars }] };
    const { container } = render(<ChordSheet song={source} currentKey="C" language="zh" />);
    const pages = [...container.querySelectorAll('[data-print-page]')];
    expect(pages.map(page => page.querySelectorAll('[data-rhythm-measure-row]').length)).toEqual([18, 19, 1]);
    expect(pages[2].querySelector('[data-preview-clipboard-bar]')).toHaveAttribute('data-preview-clipboard-bar', 'b149');
  });

  it('uses one-line bar height for chord-only rows without reserving an empty lower lane', () => {
    const bars = Array.from({ length: 76 }, (_, index) => ({
      id: `bar-${index + 1}`,
      chords: ['C']
    }));
    const oneLineSong: Song = {
      ...song,
      barRowCount: 1,
      sections: [{ ...song.sections[0], bars }]
    };
    const { container } = render(
      <ChordSheet
        song={oneLineSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
      />
    );

    const pages = container.querySelectorAll('[data-print-page]');
    const row = container.querySelector('[data-preview-layout-weight="1"]');
    const bar = container.querySelector('.sheet-bar');

    expect(pages).toHaveLength(2);
    expect(pages[0]).toHaveAttribute('data-sheet-bar-row-count', '1');
    expect(row).toHaveClass('min-h-[34px]', 'flex-1');
    expect(row).not.toHaveAttribute('data-preview-row-lower-notation-rows');
    expect(bar).toHaveStyle({ paddingBottom: '6px' });
    expect(container.querySelector('[data-preview-lower-hit]')).toBeNull();
  });

  it('expands the visible rhythm lane hit target while chord editing is active', () => {
    const rhythmSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [{ id: 'bar-1', chords: ['C'], rhythm: 'q q q q' }]
      }]
    };
    const { container } = render(
      <ChordSheet
        song={rhythmSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        activePreviewNotationTarget={{
          sectionId: 'section-1',
          barId: 'bar-1',
          notationMode: 'chords',
          cursor: { kind: 'chord', slotIndex: 0, rawChordIndex: 0 }
        }}
        onElementClick={vi.fn()}
      />
    );
    const rhythmAnchor = container.querySelector<HTMLElement>('[data-preview-edit-anchor$="|rhythm|all"]');
    const row = container.querySelector('[data-preview-row-lower-notation-rows="true"]');

    expect(rhythmAnchor).not.toBeNull();
    expect(row).toHaveClass('min-h-[68px]', 'flex-1');
    expect(rhythmAnchor?.className).toContain('before:-top-2');
    expect(rhythmAnchor?.className).toContain('z-[30]');
  });

  it('exposes continuation-row whitespace as a split target only while editable', () => {
    const longSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: Array.from({ length: 5 }, (_, index) => ({ id: `bar-${index + 1}`, chords: ['C'] }))
      }]
    };
    const onElementClick = vi.fn();
    const { container, rerender } = render(
      <ChordSheet song={longSong} language="zh" currentKey="C" previewIdentity="song-1" onElementClick={onElementClick} />
    );
    const splitButton = screen.getByRole('button', { name: '從本行分段並命名' });
    expect(splitButton).toHaveTextContent('＋ 分段');
    expect(splitButton).toHaveAttribute('data-preview-only-control', 'true');
    expect(splitButton.closest('.sheet-bar')).toBeNull();
    fireEvent.click(splitButton);
    expect(onElementClick).toHaveBeenCalledWith(0, 4, 'sectionName', expect.objectContaining({ barId: 'bar-5' }));

    const printableClone = container.cloneNode(true) as HTMLElement;
    printableClone.querySelectorAll('[data-preview-only-control]').forEach((node) => node.remove());
    expect(printableClone.querySelector('[data-preview-section-split]')).not.toBeInTheDocument();
    expect(printableClone.querySelector('[data-preview-section-title="section-1"]')).toHaveTextContent('Verse');

    rerender(<ChordSheet song={longSong} language="zh" currentKey="C" previewIdentity="song-1" />);
    expect(screen.queryByRole('button', { name: '從本行分段並命名' })).not.toBeInTheDocument();
  });

  it('offers a new-section row after the final section even when the last row is not full', () => {
    const finalPartialSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [
          { id: 'bar-1', chords: ['C'] },
          { id: 'bar-2', chords: ['G'] },
          { id: 'bar-3', chords: ['Am'] },
          { id: 'bar-4', chords: ['F'] },
          { id: 'bar-5', chords: ['C'] }
        ]
      }]
    };
    const onAddBarClick = vi.fn();
    const onAddSectionAfterClick = vi.fn();
    const { container } = render(
      <ChordSheet
        song={finalPartialSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        onAddBarClick={onAddBarClick}
        onAddSectionAfterClick={onAddSectionAfterClick}
      />
    );

    const inlineAddBarButton = screen.getByRole('button', { name: '新增小節' });
    expect(inlineAddBarButton.closest('[data-preview-add-choice-row]')).toBeNull();
    expect(inlineAddBarButton?.closest('.sheet-bar')?.parentElement?.children[1]).toBe(inlineAddBarButton?.closest('.sheet-bar'));

    fireEvent.click(inlineAddBarButton);
    expect(onAddBarClick).toHaveBeenCalledWith(0);

    const addSectionButton = screen.getByRole('button', { name: '新增段落' });
    expect(addSectionButton).toHaveAttribute('data-preview-add-section-after', 'section-1');
    expect(addSectionButton.closest('.sheet-bar')).toBeNull();
    fireEvent.click(addSectionButton);
    expect(onAddSectionAfterClick).toHaveBeenCalledWith(0);

    const addSectionRow = addSectionButton.closest('[data-preview-add-choice-row]');
    expect(addSectionRow?.querySelector('.bg-gray-400')).not.toBeInTheDocument();

    const printableClone = container.cloneNode(true) as HTMLElement;
    printableClone.querySelectorAll('[data-preview-only-control]').forEach((node) => node.remove());
    expect(printableClone.querySelector('[aria-label="新增段落"]')).not.toBeInTheDocument();
    expect(printableClone.querySelector('[data-preview-add-choice-row]')).not.toBeInTheDocument();
  });

  it('keeps intentionally blank trailing bars visible before the next section', () => {
    const songWithTrailingEmptyBars: Song = {
      ...song,
      sections: [
        {
          id: 'section-1',
          title: 'Refrain',
          bars: [
            { id: 'r1', chords: ['6m'] },
            { id: 'r2', chords: ['4'] },
            { id: 'r3', chords: ['1'] },
            { id: 'r4', chords: ['1'] },
            { id: 'r5', chords: ['6m'] },
            { id: 'r6', chords: ['4'] },
            { id: 'r7', chords: ['1'] },
            { id: 'r8', chords: ['1'] },
            { id: 'empty-tail', chords: [] }
          ]
        },
        {
          id: 'section-2',
          title: 'Intro',
          bars: [{ id: 'i1', chords: ['6m'] }]
        }
      ]
    };
    const { container } = render(
      <ChordSheet
        song={songWithTrailingEmptyBars}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        onAddBarClick={vi.fn()}
      />
    );

    expect(container.querySelector('[data-preview-section-split="empty-tail"]')).toBeInTheDocument();
    expect(container.querySelectorAll('[data-preview-section-id="section-1"] [data-rhythm-measure-row]')).toHaveLength(3);
  });

  it('omits stale unnamed empty sections without hiding the active section being named', () => {
    const songWithOrphanedEmptySections: Song = {
      ...song,
      sections: [
        { id: 'empty-zero', title: '', bars: [] },
        { id: 'empty-bar', title: '   ', bars: [{ id: 'empty-1', chords: [] }] },
        { id: 'refrain', title: 'Refrain', bars: [{ id: 'r1', chords: ['6m'] }] },
        { id: 'empty-tail', title: '', bars: [{ id: 'empty-2', chords: [''] }] },
        { id: 'intro', title: 'Intro', bars: [{ id: 'i1', chords: ['1'] }] }
      ]
    };
    const { container, rerender } = render(
      <ChordSheet
        song={songWithOrphanedEmptySections}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        onAddBarClick={vi.fn()}
      />
    );

    expect(container.querySelector('[data-preview-section-id="empty-zero"]')).not.toBeInTheDocument();
    expect(container.querySelector('[data-preview-section-id="empty-bar"]')).not.toBeInTheDocument();
    expect(container.querySelector('[data-preview-section-id="empty-tail"]')).not.toBeInTheDocument();
    expect(container.querySelector('[data-preview-section-id="refrain"]')).toBeInTheDocument();
    expect(container.querySelector('[data-preview-section-id="intro"]')).toBeInTheDocument();

    rerender(
      <ChordSheet
        song={songWithOrphanedEmptySections}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        activeSectionId="empty-tail"
        onElementClick={vi.fn()}
        onAddBarClick={vi.fn()}
      />
    );

    expect(container.querySelector('[data-preview-section-id="empty-tail"]')).toBeInTheDocument();
  });

  it('keeps the active trailing empty bar visible after adding a new bar', () => {
    const songWithActiveEmptyBar: Song = {
      ...song,
      sections: [
        {
          id: 'section-1',
          title: 'Verse',
          bars: [
            { id: 'v1', chords: ['1'] },
            { id: 'v2', chords: ['1'] },
            { id: 'v3', chords: ['2'] },
            { id: 'v4', chords: ['2'] },
            { id: 'active-empty', chords: [] }
          ]
        }
      ]
    };
    const { container } = render(
      <ChordSheet
        song={songWithActiveEmptyBar}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        activeBar={{ sIdx: 0, bIdx: 4 }}
        onElementClick={vi.fn()}
        onAddBarClick={vi.fn()}
      />
    );

    expect(container.querySelectorAll('[data-preview-section-id="section-1"] [data-rhythm-measure-row]')).toHaveLength(2);
    expect(container.querySelector('.sheet-bar[style*="background-color"]')).toBeInTheDocument();
  });

  it('keeps a short section-title press as edit and turns mouse movement into reorder', () => {
    const dragSong: Song = {
      ...song,
      sections: [
        song.sections[0],
        { id: 'section-2', title: 'Chorus', bars: [{ id: 'bar-2', chords: ['G'] }] }
      ]
    };
    const onElementClick = vi.fn();
    const onSectionReorder = vi.fn();
    const { container } = render(
      <ChordSheet
        song={dragSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={onElementClick}
        onSectionReorder={onSectionReorder}
      />
    );
    const verseButton = screen.getByRole('button', { name: /開啟段落操作 Verse/ });
    fireEvent.click(verseButton);
    expect(onElementClick).toHaveBeenCalledTimes(1);
    expect(onElementClick).toHaveBeenLastCalledWith(0, -1, 'sectionName', expect.objectContaining({
      sectionTitleIntent: 'actions'
    }));
    fireEvent.click(verseButton);
    expect(onElementClick).toHaveBeenLastCalledWith(0, -1, 'sectionName', expect.objectContaining({
      sectionTitleIntent: 'rename'
    }));
    fireEvent.dblClick(verseButton);
    expect(onElementClick).toHaveBeenLastCalledWith(0, -1, 'sectionName', expect.objectContaining({
      sectionTitleIntent: 'rename'
    }));

    const chorusTarget = container.querySelector<HTMLElement>('[data-preview-section-drop-target="section-2"]')!;
    chorusTarget.getBoundingClientRect = () => ({ left: 0, top: 100, right: 400, bottom: 200, width: 400, height: 100, x: 0, y: 100, toJSON: () => ({}) });
    Object.defineProperty(document, 'elementsFromPoint', {
      configurable: true,
      value: vi.fn(() => [chorusTarget])
    });
    fireEvent.pointerDown(verseButton, { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(verseButton, { pointerId: 1, pointerType: 'mouse', clientX: 20, clientY: 175 });
    fireEvent.pointerUp(verseButton, { pointerId: 1, pointerType: 'mouse', clientX: 20, clientY: 175 });
    expect(onSectionReorder).toHaveBeenCalledWith('section-1', 'section-2', 'after');
  });

  it('captures a touch long-press on a section title and reorders without native page panning', () => {
    vi.useFakeTimers();
    try {
      const dragSong: Song = {
        ...song,
        sections: [
          song.sections[0],
          { id: 'section-2', title: 'Chorus', bars: [{ id: 'bar-2', chords: ['G'] }] }
        ]
      };
      const onSectionReorder = vi.fn();
      const { container } = render(
        <ChordSheet
          song={dragSong}
          language="zh"
          currentKey="C"
          previewIdentity="song-1"
          onElementClick={vi.fn()}
          onSectionReorder={onSectionReorder}
        />
      );
      const verseButton = screen.getByRole('button', { name: /開啟段落操作 Verse/ });
      expect(verseButton).toHaveStyle({ touchAction: 'none' });

      const chorusTarget = container.querySelector<HTMLElement>('[data-preview-section-drop-target="section-2"]')!;
      chorusTarget.getBoundingClientRect = () => ({ left: 0, top: 100, right: 400, bottom: 200, width: 400, height: 100, x: 0, y: 100, toJSON: () => ({}) });
      Object.defineProperty(document, 'elementsFromPoint', {
        configurable: true,
        value: vi.fn(() => [chorusTarget])
      });

      fireEvent.pointerDown(verseButton, { pointerId: 2, pointerType: 'touch', button: 0, clientX: 10, clientY: 10 });
      act(() => vi.advanceTimersByTime(350));
      expect(document.querySelector('[data-preview-section-drag-ghost]')).toHaveTextContent('Verse');
      fireEvent.pointerMove(verseButton, { pointerId: 2, pointerType: 'touch', clientX: 20, clientY: 175 });
      fireEvent.pointerUp(verseButton, { pointerId: 2, pointerType: 'touch', clientX: 20, clientY: 175 });
      expect(onSectionReorder).toHaveBeenCalledWith('section-1', 'section-2', 'after');
    } finally {
      vi.useRealTimers();
    }
  });

  it('rerenders a dragged multi-row section exactly once at its new position', () => {
    const dragSong: Song = {
      ...song,
      sections: [
        {
          id: 'section-1',
          title: 'Verse',
          bars: Array.from({ length: 5 }, (_, index) => ({
            id: `verse-${index + 1}`,
            chords: index === 4 ? [] : ['1']
          }))
        },
        {
          id: 'section-2',
          title: 'Chorus',
          bars: Array.from({ length: 4 }, (_, index) => ({
            id: `chorus-${index + 1}`,
            chords: ['4']
          }))
        }
      ]
    };
    let reorderedSong = dragSong;
    const onSectionReorder = vi.fn((
      sourceSectionId: string,
      targetSectionId: string,
      placement: 'before' | 'after'
    ) => {
      reorderedSong = reorderSection(reorderedSong, sourceSectionId, targetSectionId, placement);
    });
    const { container, rerender } = render(
      <ChordSheet
        song={dragSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        onAddBarClick={vi.fn()}
        onSectionReorder={onSectionReorder}
      />
    );

    const verseButton = screen.getByRole('button', { name: /開啟段落操作 Verse/ });
    const chorusTarget = container.querySelector<HTMLElement>('[data-preview-section-drop-target="section-2"]')!;
    chorusTarget.getBoundingClientRect = () => ({ left: 0, top: 100, right: 400, bottom: 200, width: 400, height: 100, x: 0, y: 100, toJSON: () => ({}) });
    Object.defineProperty(document, 'elementsFromPoint', {
      configurable: true,
      value: vi.fn(() => [chorusTarget])
    });

    fireEvent.pointerDown(verseButton, { pointerId: 7, pointerType: 'mouse', button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(verseButton, { pointerId: 7, pointerType: 'mouse', clientX: 20, clientY: 175 });
    fireEvent.pointerUp(verseButton, { pointerId: 7, pointerType: 'mouse', clientX: 20, clientY: 175 });
    rerender(
      <ChordSheet
        song={reorderedSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        onAddBarClick={vi.fn()}
        onSectionReorder={onSectionReorder}
      />
    );

    expect(
      Array.from(container.querySelectorAll('[data-preview-section-title]'))
        .map((element) => element.getAttribute('data-preview-section-title'))
    ).toEqual(['section-2', 'section-1']);
    expect(container.querySelectorAll('[data-preview-section-id="section-1"] [data-rhythm-measure-row]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-preview-section-id="section-2"] [data-rhythm-measure-row]')).toHaveLength(1);
  });

  it('keeps one neutral add choice row after reordering a full final section', () => {
    const makeFullSection = (id: string, title: string, chord: string): Song['sections'][number] => ({
      id,
      title,
      bars: Array.from({ length: 4 }, (_, index) => ({
        id: `${id}-bar-${index + 1}`,
        chords: [chord]
      }))
    });
    const orderedSong: Song = {
      ...song,
      sections: [
        makeFullSection('section-a', 'Verse', '1'),
        makeFullSection('section-b', 'Chorus', '4')
      ]
    };
    const { container, rerender } = render(
      <ChordSheet
        song={orderedSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        onAddBarClick={vi.fn()}
        onAddSectionAfterClick={vi.fn()}
        onSectionReorder={vi.fn()}
      />
    );

    expect(screen.getAllByRole('button', { name: '新增小節' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: '新增段落' })).toHaveLength(1);
    expect(screen.getByRole('button', { name: '新增小節' }).closest('.sheet-bar')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '新增段落' }).closest('.sheet-bar')).toBeNull();
    expect(container.querySelectorAll('[data-preview-add-choice-row]')).toHaveLength(1);

    const reorderedSong = reorderSection(orderedSong, 'section-b', 'section-a', 'before');
    rerender(
      <ChordSheet
        song={reorderedSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        onAddBarClick={vi.fn()}
        onAddSectionAfterClick={vi.fn()}
        onSectionReorder={vi.fn()}
      />
    );

    expect(screen.getAllByRole('button', { name: '新增小節' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: '新增段落' })).toHaveLength(1);
    expect(screen.getByRole('button', { name: '新增小節' }).closest('.sheet-bar')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '新增段落' }).closest('.sheet-bar')).toBeNull();
    expect(container.querySelectorAll('[data-preview-add-choice-row]')).toHaveLength(1);
  });

  it('places add-bar in the first measure cell and add-section in the row gutter', () => {
    const onPreviewBarContextMenu = vi.fn();
    const fullFinalSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: Array.from({ length: 8 }, (_, index) => ({
          id: `bar-${index + 1}`,
          chords: ['1']
        }))
      }]
    };
    const { container } = render(
      <ChordSheet
        song={fullFinalSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onPreviewBarContextMenu={onPreviewBarContextMenu}
        onElementClick={vi.fn()}
        onAddBarClick={vi.fn()}
        onAddSectionAfterClick={vi.fn()}
      />
    );

    const addBarButton = screen.getByRole('button', { name: '新增小節' });
    expect(addBarButton).toHaveAttribute('data-preview-clipboard-identity', 'song-1');
    fireEvent.contextMenu(addBarButton, { clientX: 120, clientY: 250 });
    expect(onPreviewBarContextMenu).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      previewIdentity: 'song-1', sectionId: fullFinalSong.sections[0].id,
      barId: '', appendToSection: true, clientX: 120, clientY: 250
    }));
    const addBarCell = addBarButton.closest('.sheet-bar');
    expect(addBarCell).toBeInTheDocument();
    expect(addBarCell?.parentElement?.children[0]).toBe(addBarCell);
    expect(screen.getByRole('button', { name: '新增段落' }).closest('.sheet-bar')).toBeNull();
    expect(addBarButton.closest('[data-preview-add-choice-row]')).toBeInTheDocument();
    expect(container.querySelectorAll('[data-rhythm-measure-row]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-preview-add-choice-row]')).toHaveLength(1);
  });

  it('keeps a persistent song-information entry when optional metadata is hidden', () => {
    const onMetaClick = vi.fn();
    const songWithoutOptionalMetadata: Song = {
      ...song,
      tempo: undefined,
      capo: 0,
      shuffle: false,
      lyricist: undefined,
      composer: undefined,
      translator: undefined
    };
    const { rerender } = render(
      <ChordSheet
        song={songWithoutOptionalMetadata}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onMetaClick={onMetaClick}
      />
    );

    const songInfoButton = screen.getByRole('button', { name: '編輯歌曲資訊' });
    expect(songInfoButton).toHaveAttribute('data-preview-only-control');
    fireEvent.click(songInfoButton);
    expect(onMetaClick).toHaveBeenCalledWith('metadata', expect.objectContaining({
      anchorKey: 'song-1|meta|metadata'
    }));
    expect(screen.queryByRole('img', { name: 'Shuffle' })).toBeNull();

    rerender(
      <ChordSheet
        song={songWithoutOptionalMetadata}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
      />
    );
    expect(screen.queryByRole('button', { name: '編輯歌曲資訊' })).toBeNull();
  });
});

describe('ChordSheet preview notation interactions', () => {
  it('routes rhythm displayed in the main lane as rhythm with a semantic cursor', () => {
    const rhythmOnlySong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [{ id: 'bar-1', chords: [], rhythm: 'q e e' }]
      }]
    };
    const onElementClick = vi.fn();
    const { container } = render(
      <ChordSheet
        song={rhythmOnlySong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={onElementClick}
      />
    );

    const mainRhythmLane = container.querySelector<HTMLElement>(
      '[data-preview-edit-anchor="song-1|section-1|bar-1|rhythm|all"]'
    );
    expect(mainRhythmLane).not.toBeNull();
    fireEvent.click(mainRhythmLane!);

    expect(onElementClick).toHaveBeenCalledWith(0, 0, 'rhythm', expect.objectContaining({
      field: 'rhythm',
      notationMode: 'rhythm',
      slotIndex: null,
      rawChordIndex: null,
      cursor: { kind: 'rhythm', cursorUnit: 0 }
    }));
    expect(onElementClick).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      'chords',
      expect.anything()
    );
  });

  it('emits the exact semantic cursor when an existing lower rhythm event is clicked', () => {
    const chordAndRhythmSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [{ id: 'bar-1', chords: ['C'], rhythm: 'q e e' }]
      }]
    };
    const onElementClick = vi.fn();
    render(
      <ChordSheet
        song={chordAndRhythmSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={onElementClick}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Select rhythm note 2' }));
    expect(onElementClick).toHaveBeenCalledWith(0, 0, 'rhythm', expect.objectContaining({
      field: 'rhythm',
      notationMode: 'rhythm',
      cursor: { kind: 'rhythm', cursorUnit: 4 }
    }));
  });

  it('exposes semantic rhythm insertion points inside a hidden gap', () => {
    const rhythmGapSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [{ id: 'bar-1', chords: ['C'], rhythm: 'q qx q' }]
      }]
    };
    const onElementClick = vi.fn();
    render(
      <ChordSheet
        song={rhythmGapSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={onElementClick}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Insert rhythm note at position 2' }));
    expect(onElementClick).toHaveBeenCalledWith(0, 0, 'rhythm', expect.objectContaining({
      cursor: { kind: 'rhythm', cursorUnit: 4 }
    }));
  });

  it('emits a jianpu semantic note cursor when an existing note is clicked', () => {
    const jianpuSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [{ id: 'bar-1', chords: ['C'], riff: '1 2 3 4' }]
      }]
    };
    const onElementClick = vi.fn();
    render(
      <ChordSheet
        song={jianpuSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={onElementClick}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Select jianpu note 1 in beat 2' }));
    expect(onElementClick).toHaveBeenCalledWith(0, 0, 'riff', expect.objectContaining({
      field: 'riff',
      notationMode: 'jianpu',
      cursor: {
        kind: 'jianpu',
        beatIndex: 1,
        unitIndex: 0,
        noteIndex: 0
      }
    }));
  });

  it('uses the grouped beat width when selecting a 6/8 jianpu insertion unit', () => {
    const sixEightSong: Song = {
      ...song,
      timeSignature: '6/8',
      sections: [{
        ...song.sections[0],
        bars: [{ id: 'bar-1', chords: ['C'], riff: 'ssssss' }]
      }]
    };
    const onElementClick = vi.fn();
    render(
      <ChordSheet
        song={sixEightSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={onElementClick}
      />
    );

    const beatHitArea = screen.getByRole('button', { name: 'Select jianpu beat 1' });
    Object.defineProperty(beatHitArea, 'getBoundingClientRect', {
      configurable: true,
      value: () => ({ left: 0, right: 60, top: 0, bottom: 20, width: 60, height: 20 })
    });
    fireEvent.click(beatHitArea, { clientX: 59 });

    expect(onElementClick).toHaveBeenCalledWith(0, 0, 'riff', expect.objectContaining({
      cursor: { kind: 'jianpu', beatIndex: 0, unitIndex: 5, noteIndex: null }
    }));
  });

  it('uses inherited time signatures for following preview jianpu bars', () => {
    const inheritedMeterSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [
          { id: 'bar-1', chords: ['C'], timeSignature: '5/4', riff: '1 | 2 | 3 | 4 | 5' },
          { id: 'bar-2', chords: ['G'], riff: '1 | 2 | 3 | 4 | 5' },
          { id: 'bar-3', chords: ['F'], timeSignature: '3/4', riff: '1 | 2 | 3' }
        ]
      }]
    };
    const { container } = render(
      <ChordSheet
        song={inheritedMeterSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
      />
    );

    const secondBarJianpu = container.querySelector<HTMLElement>(
      '[data-preview-edit-anchor="song-1|section-1|bar-2|jianpu|all"]'
    );
    expect(secondBarJianpu).not.toBeNull();
    expect(within(secondBarJianpu!).getByRole('button', { name: 'Select jianpu beat 5' })).toBeInTheDocument();
    expect(within(secondBarJianpu!).queryByRole('button', { name: 'Select jianpu beat 6' })).not.toBeInTheDocument();
  });

  it('renders a short measure with three beats without displaying a meter change', () => {
    const shortMeasureSong: Song = {
      ...song,
      sections: [{ ...song.sections[0], bars: [
        { id: 'bar-1', chords: ['C'], riff: '1 | 2 | 3 | 4' },
        { id: 'bar-2', chords: ['G'], timeSignature: '3/4', partialMeasure: true, riff: '1 | 2 | 3' },
        { id: 'bar-3', chords: ['F'], riff: '1 | 2 | 3 | 4' }
      ] }]
    };
    const { container } = render(<ChordSheet song={shortMeasureSong} language="zh" currentKey="C" previewIdentity="song-1" onElementClick={vi.fn()} />);
    const shortBar = container.querySelector<HTMLElement>('[data-preview-edit-anchor="song-1|section-1|bar-2|jianpu|all"]');
    const nextBar = container.querySelector<HTMLElement>('[data-preview-edit-anchor="song-1|section-1|bar-3|jianpu|all"]');
    expect(shortBar).not.toBeNull();
    expect(nextBar).not.toBeNull();
    expect(within(shortBar!).getByRole('button', { name: 'Select jianpu beat 3' })).toBeInTheDocument();
    expect(within(shortBar!).queryByRole('button', { name: 'Select jianpu beat 4' })).not.toBeInTheDocument();
    expect(within(nextBar!).getByRole('button', { name: 'Select jianpu beat 4' })).toBeInTheDocument();
    expect(container.querySelector('[data-preview-inline-time-signature]')).toBeNull();
  });

  it('aligns the 6/8 preview cursor to grouped notation units', () => {
    const sixEightSong: Song = {
      ...song,
      timeSignature: '6/8',
      sections: [{
        ...song.sections[0],
        bars: [{ id: 'bar-1', chords: ['C'], rhythm: 'e e e e e e', riff: '1 2 3 | 4 5 6' }]
      }]
    };
    const { container, rerender } = render(
      <ChordSheet
        song={sixEightSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        activePreviewNotationTarget={{
          sectionId: 'section-1',
          barId: 'bar-1',
          notationMode: 'jianpu',
          cursor: { kind: 'jianpu', beatIndex: 1, unitIndex: 3, noteIndex: null }
        }}
      />
    );

    expect(container.querySelector('[data-preview-notation-cursor-beat]')).toHaveStyle({ left: '50%', width: '50%' });
    expect(container.querySelector('[data-preview-notation-cursor-caret]')).toHaveStyle({ left: '75%' });

    rerender(
      <ChordSheet
        song={sixEightSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        activePreviewNotationTarget={{
          sectionId: 'section-1',
          barId: 'bar-1',
          notationMode: 'rhythm',
          cursor: { kind: 'rhythm', cursorUnit: 9 }
        }}
      />
    );

    expect(container.querySelector('[data-preview-notation-cursor-beat]')).toHaveStyle({ left: '50%', width: '50%' });
    expect(container.querySelector('[data-preview-notation-cursor-caret]')).toHaveStyle({ left: '75%' });
  });

  it('frames the current beat and points to the selected preview jianpu subdivision', () => {
    const multiNoteSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [{ id: 'bar-1', chords: ['Ab'], rhythm: 'q q q q', riff: '1 0 | 2 - | 3 | 4', label: 'Label' }]
      }]
    };
    const { container } = render(
      <ChordSheet
        song={multiNoteSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        activePreviewNotationTarget={{
          sectionId: 'section-1',
          barId: 'bar-1',
          notationMode: 'jianpu',
          cursor: { kind: 'jianpu', beatIndex: 1, unitIndex: 0, noteIndex: 0 }
        }}
      />
    );

    expect(screen.getByRole('button', { name: 'Select jianpu note 1 in beat 2' }).previousElementSibling).toHaveAttribute('data-jianpu-selected-note-pointer');
    expect(container.querySelector('[data-preview-active-lane]')).not.toBeInTheDocument();
    expect(container.querySelector('[data-preview-notation-cursor-beat]')).toBeInTheDocument();
    expect(container.querySelector('[data-preview-notation-cursor-caret]')).not.toBeInTheDocument();
    expect(container.querySelector('[data-jianpu-selected-note-insert-caret]')).not.toBeInTheDocument();
  });

  it('points to the selected preview jianpu note when the beat has free space', () => {
    const partialBeatSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [{ id: 'bar-1', chords: ['Ab'], riff: '2_' }]
      }]
    };
    const { container } = render(
      <ChordSheet
        song={partialBeatSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        activePreviewNotationTarget={{
          sectionId: 'section-1',
          barId: 'bar-1',
          notationMode: 'jianpu',
          cursor: { kind: 'jianpu', beatIndex: 0, unitIndex: 0, noteIndex: 0 }
        }}
      />
    );

    expect(screen.getByRole('button', { name: 'Select jianpu note 1 in beat 1' })).toHaveAttribute('data-preview-edit-ui');
    expect(container.querySelector('[data-jianpu-selected-note-pointer]')).toBeInTheDocument();
    expect(container.querySelector('[data-jianpu-selected-note-insert-caret]')).not.toBeInTheDocument();
    const note = container.querySelector<HTMLElement>('[data-jianpu-onset="0"]')!;
    expect(container.querySelector<HTMLElement>('[data-jianpu-selected-note-pointer]')!.style.left).toBe(note.style.left);
    expect(container.querySelector('[data-jianpu-selected-note-highlight]')).toBeInTheDocument();
    expect(container.querySelector('[data-preview-notation-cursor-beat]')).toBeInTheDocument();
    expect(container.querySelector('[data-preview-notation-cursor-caret]')).not.toBeInTheDocument();
  });

  it('keeps selection on the last auto-shortened preview jianpu note', () => {
    const shorthandSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [{ id: 'bar-1', chords: ['Ab'], riff: '234' }]
      }]
    };
    const { container } = render(
      <ChordSheet
        song={shorthandSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        activePreviewNotationTarget={{
          sectionId: 'section-1',
          barId: 'bar-1',
          notationMode: 'jianpu',
          cursor: { kind: 'jianpu', beatIndex: 0, unitIndex: 2, noteIndex: 2 }
        }}
      />
    );

    expect(screen.getByRole('button', { name: 'Select jianpu note 3 in beat 1' })).toHaveAttribute('data-preview-edit-ui');
    expect(container.querySelector('[data-jianpu-selected-note-pointer]')).toBeInTheDocument();
    expect(container.querySelector('[data-jianpu-selected-note-insert-caret]')).not.toBeInTheDocument();
    const note = container.querySelector<HTMLElement>('[data-jianpu-onset="0.5"]')!;
    expect(container.querySelector<HTMLElement>('[data-jianpu-selected-note-pointer]')!.style.left).toBe(note.style.left);
    expect(container.querySelector('[data-preview-notation-cursor-beat]')).toBeInTheDocument();
  });

  it.each([
    { riff: '2_', unitIndex: 2, inputUnits: 2, left: '12.5%', width: '12.5%' },
    { riff: '2=', unitIndex: 1, inputUnits: 1, left: '6.25%', width: '6.25%' },
    { riff: '2=3=', unitIndex: 2, inputUnits: 1, left: '12.5%', width: '6.25%' },
    { riff: '2=3=4=', unitIndex: 3, inputUnits: 1, left: '18.75%', width: '6.25%' },
    { riff: '2_3=', unitIndex: 3, inputUnits: 1, left: '18.75%', width: '6.25%' },
    { riff: '2=', unitIndex: 1, inputUnits: 2, left: '6.25%', width: '12.5%' }
  ])('marks the next input position after $riff with input length $inputUnits', ({ riff, unitIndex, inputUnits, left, width }) => {
    const partialBeatSong: Song = { ...song, sections: [{ ...song.sections[0], bars: [
      { id: 'bar-1', chords: ['C'], riff: `${riff} | | |` }
    ] }] };
    const { container } = render(<ChordSheet song={partialBeatSong} language="zh" currentKey="C"
      previewIdentity="song-1" onElementClick={vi.fn()}
      activePreviewNotationTarget={{ sectionId: 'section-1', barId: 'bar-1', notationMode: 'jianpu',
        cursor: { kind: 'jianpu', beatIndex: 0, unitIndex, noteIndex: null, inputUnits } }} />);
    const nextInput = container.querySelector<HTMLElement>(`[data-jianpu-insert-onset="${unitIndex / 4}"]`)!;
    expect(nextInput).toHaveAttribute('data-preview-edit-ui');
    expect(nextInput.style.left).toBe(left);
    expect(nextInput.style.width).toBe(width);
    expect(container.querySelector('[data-preview-notation-cursor-caret]')).toBeInTheDocument();
    expect(container.querySelector('[data-jianpu-selected-note-pointer]')).not.toBeInTheDocument();
  });

  it('exposes the editor-only empty lower target only while preview editing is enabled', () => {
    const emptySong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [{ id: 'bar-1', chords: [] }]
      }]
    };
    const onElementClick = vi.fn();
    const { rerender } = render(
      <ChordSheet
        song={emptySong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={onElementClick}
      />
    );

    const lowerTarget = screen.getByRole('button', { name: '在下方輸入節奏或簡譜' });
    expect(lowerTarget).toHaveAttribute('data-preview-edit-ui');
    vi.spyOn(lowerTarget, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 400,
      bottom: 18,
      width: 400,
      height: 18,
      toJSON: () => ({})
    });
    fireEvent.click(lowerTarget, { clientX: 250 });
    expect(onElementClick).toHaveBeenCalledWith(0, 0, 'lower', expect.objectContaining({
      field: 'lower',
      slotIndex: 2,
      notationMode: null,
      cursor: null,
      anchorKey: 'song-1|section-1|bar-1|lower|all'
    }));

    rerender(
      <ChordSheet
        song={emptySong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={onElementClick}
        activePreviewNotationTarget={{
          sectionId: 'section-1',
          barId: 'bar-1',
          notationMode: 'rhythm',
          cursor: { kind: 'rhythm', cursorUnit: 8 }
        }}
      />
    );
    expect(document.querySelector('[data-preview-notation-cursor-beat]')).toBeInTheDocument();
    expect(document.querySelector('[data-preview-notation-cursor-caret]')).toBeInTheDocument();

    rerender(
      <ChordSheet
        song={emptySong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
      />
    );
    expect(screen.queryByRole('button', { name: '在下方輸入節奏或簡譜' })).not.toBeInTheDocument();
  });

  it('does not reserve an extra lower target below existing notation content', () => {
    const rhythmOnlySong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [{ id: 'bar-1', chords: ['C'], rhythm: 'q' }]
      }]
    };
    const onElementClick = vi.fn();
    render(
      <ChordSheet
        song={rhythmOnlySong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={onElementClick}
      />
    );

    expect(screen.queryByRole('button', { name: '在下方輸入節奏或簡譜' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Select rhythm note 1' }));
    expect(onElementClick).toHaveBeenCalledWith(0, 0, 'rhythm', expect.objectContaining({
      field: 'rhythm'
    }));
  });

  it('marks active rhythm and jianpu selection UI as preview-only editing chrome', () => {
    const notationSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [{ id: 'bar-1', chords: ['C'], rhythm: 'q e e', riff: '1 2 3 4' }]
      }]
    };
    const onElementClick = vi.fn();
    const { container, rerender } = render(
      <ChordSheet
        song={notationSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={onElementClick}
        activePreviewNotationTarget={{
          sectionId: 'section-1',
          barId: 'bar-1',
          notationMode: 'rhythm',
          cursor: { kind: 'rhythm', cursorUnit: 4 }
        }}
      />
    );

    const selectedRhythmEvent = screen.getByRole('button', { name: 'Select rhythm note 2' });
    expect(selectedRhythmEvent).toHaveAttribute('data-preview-edit-ui');
    expect(container.querySelector('[data-preview-active-lane]')).not.toBeInTheDocument();
    expect(container.querySelector('[data-preview-notation-cursor-beat]')).toBeInTheDocument();
    expect(container.querySelector('[data-preview-notation-cursor-caret]')).toBeInTheDocument();
    expect(container.querySelector('[data-rhythm-selected-note-highlight]')).not.toBeInTheDocument();
    expect(container.querySelector('[data-preview-notation-cursor-caret]')).toHaveClass('notation-note-pointer');
    expect(selectedRhythmEvent).toHaveAttribute('aria-pressed', 'true');

    rerender(
      <ChordSheet
        song={notationSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={onElementClick}
        activePreviewNotationTarget={{
          sectionId: 'section-1',
          barId: 'bar-1',
          notationMode: 'jianpu',
          cursor: { kind: 'jianpu', beatIndex: 1, unitIndex: 2, noteIndex: null }
        }}
      />
    );

    expect(container.querySelector('[data-preview-active-lane]')).not.toBeInTheDocument();
    expect(container.querySelector('[data-preview-notation-cursor-beat]')).toBeInTheDocument();
    expect(container.querySelector('[data-preview-notation-cursor-caret]')).toBeInTheDocument();
    expect(container.querySelector('[data-jianpu-active-insert-highlight]')).not.toBeInTheDocument();

    rerender(
      <ChordSheet
        song={notationSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={onElementClick}
        activePreviewNotationTarget={{
          sectionId: 'section-1',
          barId: 'bar-1',
          notationMode: 'jianpu',
          cursor: { kind: 'jianpu', beatIndex: 1, unitIndex: 0, noteIndex: 0 }
        }}
      />
    );

    const selectedJianpuNote = screen.getByRole('button', { name: 'Select jianpu note 1 in beat 2' });
    expect(selectedJianpuNote).toHaveAttribute('data-preview-edit-ui');
    expect(selectedJianpuNote.previousElementSibling).toHaveAttribute('data-preview-edit-ui');
    expect(selectedJianpuNote.previousElementSibling).toHaveAttribute('data-jianpu-selected-note-pointer');
    expect(container.querySelector('[data-preview-notation-cursor-beat]')).toBeInTheDocument();
    expect(container.querySelector('[data-preview-notation-cursor-caret]')).not.toBeInTheDocument();

    const printableClone = container.cloneNode(true) as HTMLElement;
    printableClone.querySelectorAll('[data-preview-edit-ui]').forEach((node) => node.remove());
    expect(printableClone.querySelector('[data-preview-active-lane]')).not.toBeInTheDocument();
    expect(printableClone.querySelector('[data-preview-notation-cursor-beat]')).not.toBeInTheDocument();
    expect(printableClone.querySelector('[data-preview-notation-cursor-caret]')).not.toBeInTheDocument();
    expect(printableClone.querySelector('[data-jianpu-selected-note-pointer]')).not.toBeInTheDocument();
  });

  it('keeps centered percent selection styling inside removable preview chrome', () => {
    const percentSong: Song = {
      ...song,
      sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['%'] }] }]
    };
    const { container } = render(
      <ChordSheet
        song={percentSong}
        language="zh"
        currentKey="C"
        previewIdentity="song-1"
        onElementClick={vi.fn()}
        activePreviewNotationTarget={{
          sectionId: 'section-1',
          barId: 'bar-1',
          notationMode: 'chords',
          cursor: { kind: 'chord', slotIndex: 0, rawChordIndex: 0 }
        }}
      />
    );

    const selectedOverlay = container.querySelector('[data-preview-owner-slot="0"] > [data-preview-edit-ui]');
    expect(selectedOverlay).toBeInTheDocument();
    expect(selectedOverlay?.getAttribute('class')).toContain('preview-section-active-chord');
  });
});

it('omits the song title and continued text from subsequent page headers', () => {
  const source: Song = { ...song, sections: [{ id: 'long', title: 'Verse', bars: Array.from({ length: 80 }, (_, i) => ({ id: `bar-${i}`, chords: ['C'] })) }] };
  const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
  const pages = container.querySelectorAll('[data-print-page]');
  expect(pages.length).toBeGreaterThan(1);
  expect(pages[0].querySelector('[data-sheet-print-only]')).toBeNull();
  pages.forEach((page,index)=>{
    if(!index)return;
    const header=page.querySelector('[data-sheet-continuation-header]');
    expect(header).not.toHaveTextContent(source.title);
    expect(header).not.toHaveTextContent('續');
  });
});

describe('shared final measure column', () => {
  it('renders two independently numbered and editable measures in the final column', () => {
    const source: Song = { ...song, barNumberMode: 'all', sections: [{ ...song.sections[0], bars: [
      { id: 'b1', chords: ['C'] },
      { id: 'b2', chords: ['F'] },
      { id: 'b3', chords: ['G'] },
      { id: 'b4', chords: ['E'] },
      { id: 'b5', chords: ['A', 'B'], annotation: 'Band in', sharePreviousBarWidth: true },
      { id: 'b6', chords: ['C'] }
    ] }] };
    const onElementClick = vi.fn();
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" readerAudition onElementClick={onElementClick} />);
    const [first, second] = container.querySelectorAll<HTMLElement>('[data-rhythm-measure-row]');
    const measureIds = (row: HTMLElement) => [...row.querySelectorAll<HTMLElement>('[data-preview-clipboard-bar]')]
      .map(measure => measure.dataset.previewClipboardBar);
    expect(measureIds(first)).toEqual(['b1', 'b2', 'b3', 'b4', 'b5']);
    expect(first.style.gridTemplateColumns).toBe('repeat(3, minmax(0, 2fr)) repeat(2, minmax(0, 1fr))');
    expect(measureIds(second)).toEqual(['b6']);
    expect(second).toHaveClass('grid-cols-4');

    const fourth = first.querySelector<HTMLElement>('[data-preview-clipboard-bar="b4"]')!;
    const fifth = first.querySelector<HTMLElement>('[data-preview-clipboard-bar="b5"]')!;
    expect(fourth.style.gridColumn).toBe('4 / span 1');
    expect(fourth).not.toHaveClass('sheet-bar-right-edge');
    expect(fifth.style.gridColumn).toBe('5 / span 1');
    expect(fifth).toHaveClass('sheet-bar-right-edge', 'border-r-2');
    expect(fifth).toHaveAttribute('data-audition-bar-index', '4');
    expect(fifth.querySelector('[data-preview-measure-number="5"]')).toBeInTheDocument();
    expect(fifth).toHaveTextContent('Band In');

    fireEvent.click(fifth.querySelector('[data-preview-owner-slot="0"]')!);
    expect(onElementClick).toHaveBeenCalledWith(0, 4, 'chords', expect.objectContaining({ barId: 'b5' }));
  });

  it('keeps the next add-bar control after a full five-measure row', () => {
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [
      ...Array.from({ length: 4 }, (_, index) => ({ id: `b${index + 1}`, chords: ['C'] })),
      { id: 'b5', chords: ['G'], sharePreviousBarWidth: true, finalBar: true }
    ] }] };
    const onAddBarClick = vi.fn();
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" onAddBarClick={onAddBarClick} />);
    const fifth = container.querySelector('[data-preview-clipboard-bar="b5"]');
    expect(fifth).toHaveClass('sheet-has-terminal-right');
    expect(fifth?.querySelector('.sheet-final-bar')).toBeInTheDocument();
    const add = screen.getByRole('button', { name: '新增小節' });
    expect(add.closest('[data-preview-add-choice-row]')).toBeInTheDocument();
    fireEvent.click(add);
    expect(onAddBarClick).toHaveBeenCalledWith(0);
  });

  it('preserves the two split cells when an earlier multi-measure rest spans empty cells', () => {
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [
      { id: 'rest', chords: ['|3|'] },
      { id: 'rest-2', chords: [] },
      { id: 'rest-3', chords: [] },
      { id: 'b4', chords: [] },
      { id: 'b5', chords: [], sharePreviousBarWidth: true }
    ] }] };
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    expect(container.querySelector<HTMLElement>('[data-preview-clipboard-bar="rest"]')?.style.gridColumn).toBe('1 / span 3');
    expect(container.querySelector<HTMLElement>('[data-preview-clipboard-bar="b4"]')?.style.gridColumn).toBe('4 / span 1');
    expect(container.querySelector<HTMLElement>('[data-preview-clipboard-bar="b5"]')?.style.gridColumn).toBe('5 / span 1');
  });
});

it('renders a leading double barline on first, middle and wrapped measures', () => {
  const source: Song = { ...song, sections: [{ id: 's', title: 'Verse', bars: Array.from({ length: 5 }, (_, i) => ({ id: `b${i}`, chords: ['C'], doubleBarStart: i % 2 === 0, ending: i === 0 ? '1' : undefined })) }] };
  const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
  expect(container.querySelectorAll('.sheet-double-bar-start')).toHaveLength(3);
  for (const id of ['b0', 'b2', 'b4']) {
    const bar = container.querySelector(`[data-preview-clipboard-bar="${id}"]`)!;
    expect(bar).toHaveClass('border-l-0', 'sheet-has-double-bar-start');
    const marker = bar.querySelector('.sheet-double-bar-start')!;
    expect(marker).toHaveClass('left-0');
    expect(marker.querySelectorAll('.sheet-repeat-preview > span')).toHaveLength(2);
    expect(marker.querySelector('.sheet-repeat-preview > span:last-child')).toHaveClass('left-[3px]', 'border-l');
  }
  expect(container.querySelector('[data-sheet-ending-bracket="1"]')).toHaveClass('left-0');
});

it.each(['doubleBar', 'finalBar', 'repeatEnd'] as const)('avoids duplicating the shared boundary after %s', field => {
  const source: Song = { ...song, sections: [{ id: 's', title: 'Verse', bars: [
    { id: 'previous', chords: ['C'], [field]: true }, { id: 'next', chords: ['G'], doubleBarStart: true }
  ] }] };
  const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
  expect(container.querySelector('[data-preview-clipboard-bar="next"]')).toHaveClass('border-l-0');
  expect(container.querySelectorAll('.sheet-double-bar-start')).toHaveLength(0);
  expect(container.querySelector('[data-preview-clipboard-bar="previous"]')?.querySelectorAll('.sheet-repeat-marker')).toHaveLength(1);
  expect(container.querySelector('[data-preview-clipboard-bar="next"]')?.querySelectorAll('.sheet-repeat-marker')).toHaveLength(1);
  expect(container.querySelector('[data-preview-clipboard-bar="next"] .sheet-double-bar')).not.toBeNull();
});


describe('chord and notation alignment policy', () => {
  it.each([
    { rhythm: 'q q q q' },
    { rhythm: 'e e q q q' },
    { rhythm: 'q. e q q' },
    { riff: '1 2 3 4' },
    { riff: '12 34 56 71' },
    { rhythm: 'q q q q', riff: '12 34 56 71' },
    { rhythmVoices: [{ id: 'v', label: 'Voice', rhythm: 'q q q q' }] },
    {},
    { rhythm: 'w' },
    { rhythm: 'w', riff: '5 2 3 4' },
    { rhythm: 'h h' },
    { riff: '1 - - -' },
    { riff: "2'.) | 5_ | 5'_ 4'_ | 3'_ (2'_" },
  ])('keeps the same harmony grid for %j', notation => {
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['G', '/', 'Am', 'G/B'], ...notation }] }] };
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
    expect(container.querySelector('[data-notation-aligned-chords]')).toHaveAttribute('data-notation-aligned-chords', 'beats');
    expect([...container.querySelectorAll('[data-chord-beat-anchor]')].map(node => Number(node.getAttribute('data-chord-beat-anchor')))).toEqual([.125, .375, .625, .875]);
  });
  it.each([
    ['riff', ['', '1', '1 | 2', '1 | x | 3 | x', 'x | x | 3_4_ | x', '1 | 2 | 3_4_ | 5', '1', '']],
    ['rhythm', ['', 'q', 'q q', 'q s q s', 's s e e s', 'q q e e q', 'q', '']],
  ] as const)('keeps the full measure grid while %s is entered, left incomplete, or removed', (field, steps) => {
    const onClick = vi.fn();
    const makeSong = (notation: string): Song => ({ ...song, sections: [{ ...song.sections[0], bars: [{
      id: 'partial', chords: ['G', '', 'G', 'G/B'],
      chordSubdivisions: [{ beat: 2, offset: .5, chord: 'Am' }], [field]: notation,
    }] }] });
    const { container, rerender } = render(<ChordSheet song={makeSong('')} language="zh" currentKey="C" onElementClick={onClick} />);
    for (const notation of steps) {
      const source = makeSong(notation);
      const before = JSON.stringify(source);
      rerender(<ChordSheet song={source} language="zh" currentKey="C" onElementClick={onClick} />);
      expect([...container.querySelectorAll('[data-chord-beat-anchor]')].map(node => Number(node.getAttribute('data-chord-beat-anchor')))).toEqual([.125, .5625, .6875, .875]);
      expect([...container.querySelectorAll('[data-chord-beat-labels]')].map(node => node.textContent)).toEqual(['3', '3&']);
      expect(container.querySelectorAll('[data-preview-slot-hit]')).toHaveLength(4);
      fireEvent.click(container.querySelector('[data-preview-slot-index="1"]')!);
      expect(onClick.mock.calls.at(-1)?.[3].slotIndex).toBe(1);
      expect(JSON.stringify(source)).toBe(before);
    }
  });
  it('keeps chord clicks on their own beat after alignment and never changes the score', () => {
    const onClick = vi.fn();
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['G', '/', 'G', 'G/B'], rhythm: 'er e q e e q', chordSubdivisions: [{ beat: 2, offset: .5, chord: 'Am' }] }] }] };
    const before = JSON.stringify(source);
    const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" onElementClick={onClick} />);
    const beat = container.querySelector('[data-chord-event-position="3"]')!;
    fireEvent.click(beat);
    expect(onClick.mock.calls.at(-1)?.slice(0, 3)).toEqual([0, 0, 'chords']);
    expect(onClick.mock.calls.at(-1)?.[3].slotIndex).toBe(2);
    expect(JSON.stringify(source)).toBe(before);
  });
});

it('keeps the insertion caret visible on an empty beat in an aligned bar', () => {
  const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['C'], rhythm: 'q q q q' }] }] };
  const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" activeChordSlot={{ sectionId: 'section-1', barId: 'bar-1', slotIndex: 2 }} />);
  expect(container.querySelector('.preview-section-active-chord')).toHaveAttribute('data-preview-slot-index', '2');
  expect(container.querySelector('[data-preview-input-caret]')).toBeInTheDocument();
});

it('keeps every beat selectable while notation is incomplete and labels only the split beat', () => {
  const onClick = vi.fn();
  const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['G', '', 'G', 'G/B'], rhythm: 'q', chordSubdivisions: [{beat:2, offset:.5, chord:'Am'}] }] }] };
  const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" onElementClick={onClick} />);
  const bar = container.querySelector('[data-preview-clipboard-bar="bar-1"]')!;
  expect(bar.querySelector('[data-notation-aligned-chords]')).toBeInTheDocument();
  expect([...bar.querySelectorAll('[data-chord-beat-labels]')].map(node => node.textContent)).toEqual(['3', '3&']);
  expect(bar.querySelectorAll('[data-preview-slot-hit]')).toHaveLength(4);
  fireEvent.click(bar.querySelector('[data-preview-slot-index="1"]')!);
  expect(onClick.mock.calls.at(-1)?.[3].slotIndex).toBe(1);
});

it('uses the same fixed-height slash glyph box in aligned and chord-only bars', () => {
  const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{id:'bar-1', chords:['C','/','G','G/B'], rhythm:'q q q q'}, {id:'bar-2', chords:['/','D','E','F']}] }] };
  const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
  const slashes = container.querySelectorAll('[data-chord-beat-slash]');
  expect(slashes).toHaveLength(2);
  slashes.forEach(slash => {
    expect(slash).toHaveClass('h-[24px]', '-translate-y-[2px]');
    expect(slash.parentElement).toHaveClass('flex');
  });
});

it('retains the compact beat layout when a subdivided bar has no notation below', () => {
  const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['Gmaj7', '/', 'G', 'G/B'], chordSubdivisions: [{beat:2,offset:.5,chord:'Am'}] }] }] };
  const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
  expect(container.querySelector('[data-notation-aligned-chords]')).toHaveAttribute('data-notation-aligned-chords', 'beats');
  expect([...container.querySelectorAll('[data-chord-beat-labels]')].map(n => n.textContent)).toEqual(['3', '3&']);
  expect(container.querySelector('[data-subbeat-chord-row]')).toBeNull();
});

it.each([['/', 'D', 'E', 'F'], ['C', '', '', '']])('gives plain chord bars individual hover and click targets, including empty beats: %j', (...chords) => {
  const onClick = vi.fn();
  const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{id:'bar-1', chords}] }] };
  const {container} = render(<ChordSheet song={source} language="zh" currentKey="C" onElementClick={onClick} />);
  const slots = [...container.querySelectorAll('[data-preview-slot-hit]')];
  expect(slots).toHaveLength(4);
  slots.forEach((slot,index) => {
    expect(slot).toHaveAttribute('data-preview-hover-field','chords');
    expect(slot).toHaveClass('pointer-events-auto','z-10');
    expect(slot.parentElement).not.toHaveAttribute('data-preview-hover-field');
    fireEvent.click(slot);
    expect(onClick.mock.calls.at(-1)?.[3].slotIndex).toBe(index);
  });
});

it('opens the marked measure from its unison badge with a pointer or keyboard, without editing the score', () => {
  const source: Song = { ...song, sections: [{ id: 'bridge', title: 'Bridge 4', bars: [
    { id: 'one', chords: ['C'] }, { id: 'two', chords: ['Am'] },
    { id: 'three', chords: ['F', '/', '/', 'C/E'], unisonMark: { enabled: true, color: 'sky' } }
  ] }] };
  const before = structuredClone(source), onElementClick = vi.fn();
  const { rerender } = render(<ChordSheet song={source} language="zh" currentKey="C" onElementClick={onElementClick} />);
  const mark = screen.getByRole('button', { name: '編輯齊奏標記' });
  fireEvent.click(mark);
  expect(onElementClick).toHaveBeenLastCalledWith(0, 2, 'marker', expect.anything());
  fireEvent.keyDown(mark, { key: 'Enter' });
  fireEvent.keyDown(mark, { key: ' ' });
  expect(onElementClick).toHaveBeenCalledTimes(3);
  expect(source).toEqual(before);
  rerender(<ChordSheet song={source} language="zh" currentKey="C" />);
  expect(screen.queryByRole('button', { name: '編輯齊奏標記' })).toBeNull();
  expect(screen.getByText('齊奏')).toBeInTheDocument();
});

// Real intro examples retain their notation while harmony uses a stable first-beat center.
it.each([
  ['Bb', "(5' | - | 5'_) 1'_ | 3'_ (2'_"],
  ['C/Bb', "2'.) | 5_ | 5'_ 4'_ | 3'_ (2'_"],
  ['Am7', "2'.) | 1'_ | 2'_. (5'= | 5'_) (7_"],
  ['Bb/C', '1 | - | - | -'],
  ['C<', '4) | - | - | -'],
  ['C', '5 | - | - | -'],
])('keeps %s on the first beat in the reported intro examples', (chord, riff) => {
  const source: Song = { ...song, barRowCount: 2, sections: [{ id: 'intro', title: 'Intro', bars: [{ id: 'held', chords: [chord], riff }] }] };
  const before = JSON.stringify(source);
  const { container } = render(<ChordSheet song={source} language="zh" currentKey="C" />);
  expect(container.querySelector('[data-notation-aligned-chords]')).toHaveAttribute('data-notation-aligned-chords', 'beats');
  expect(container.querySelector('[data-chord-beat-anchor]')).toHaveAttribute('data-chord-beat-anchor', '0.125');
  expect(container.querySelector('[data-jianpu-onset="0"]')).toBeInTheDocument();
  expect(JSON.stringify(source)).toBe(before);
});


it('balances full beats near repeat bars while retaining the timed subdivision layout', () => {
  const source: Song = {...song, sections:[{id:'s',title:'Tag',bars:[
    {id:'repeat',chords:['Bm7','A/C#>','D>','E>'],repeatStart:true},
    {id:'end-repeat',chords:['E'],repeatEnd:true},
    {id:'ending',chords:['1sus2','/','1<','/']},
    {id:'split',chords:['Amaj7<','/','A','A/C#'],chordSubdivisions:[{beat:2,offset:.5,chord:'Bm'}]},
  ]}]};
  const before=JSON.stringify(source);
  const {container}=render(<ChordSheet song={source} currentKey="A" language="zh"/>);
  for(const id of ['repeat','ending']) expect(container.querySelector(`[data-preview-clipboard-bar="${id}"] [data-chord-balanced-spacing]`)).toBeInTheDocument();
  expect(container.querySelector('[data-preview-clipboard-bar="split"] [data-chord-balanced-spacing]')).toBeNull();
  expect(container.querySelectorAll('[data-chord-marker="pull"]')).toHaveLength(3);
  expect(JSON.stringify(source)).toBe(before);
});

it.each([false, true])('preserves Chorus bar 3 beat ownership for the adjacent slash chords (numeric=%s)', numeric => {
  const source: Song = { ...song, title: '即或不然的生命', originalKey: 'D', currentKey: 'D',
    showNashvilleNumbers: numeric, barRowCount: 2,
    sections: [{ id: 'chorus', title: 'Chorus', bars: [{ id: 'chorus-3', chords: ['2m11', '', '6m7/5', '3/#5'] }] }]
  };
  const before = JSON.stringify(source);
  const { container } = render(<ChordSheet song={source} currentKey="D" language="zh" />);
  const nodes = [...container.querySelectorAll<HTMLElement>('[data-preview-owner-slot]')];
  expect(nodes.map(node => node.dataset.previewOwnerSlot)).toEqual(['0', '2', '3']);
  expect(nodes.map(node => node.textContent)).toEqual(numeric ? ['2m11','6m7/5','3/#5'] : ['Em11','Bm7/A','F#/A#']);
  expect(nodes[1].querySelector('[data-chord-bass]')).toBeInTheDocument();
  expect(nodes[2].querySelector('[data-chord-bass]')).toBeInTheDocument();
  expect(JSON.stringify(source)).toBe(before);
});

it('holds the preview still during a touch section drag until the finger reaches an edge', () => {
  vi.useFakeTimers();
  try {
    const {container}=render(<div data-print-preview-container onTouchMove={vi.fn()}>
      <ChordSheet song={song} currentKey="C" language="zh" onElementClick={vi.fn()} onSectionReorder={vi.fn()} />
    </div>);
    const scroller=container.querySelector<HTMLElement>('[data-print-preview-container]')!;
    scroller.getBoundingClientRect=()=>({left:0,top:100,right:500,bottom:600,width:500,height:500,x:0,y:100,toJSON(){}});
    scroller.scrollTop=200;
    const label=screen.getByRole('button',{name:/開啟段落操作 Verse/});
    fireEvent.pointerDown(label,{pointerId:9,pointerType:'touch',button:0,clientX:20,clientY:115});
    act(()=>vi.advanceTimersByTime(550));
    expect(scroller.scrollTop).toBe(200);
    fireEvent.pointerMove(label,{pointerId:9,pointerType:'touch',clientX:20,clientY:200});
    const move=createEvent.touchMove(label,{touches:[{identifier:9,clientX:20,clientY:200}],cancelable:true,bubbles:true});
    fireEvent(label,move);expect(move.defaultPrevented).toBe(true);
    act(()=>vi.advanceTimersByTime(50));expect(scroller.scrollTop).toBe(200);
    fireEvent.pointerMove(label,{pointerId:9,pointerType:'touch',clientX:20,clientY:90});
    act(()=>vi.advanceTimersByTime(32));
    expect(scroller.scrollTop).toBeLessThan(200);expect(scroller.scrollTop).toBeGreaterThanOrEqual(170);
    fireEvent.pointerCancel(label,{pointerId:9,pointerType:'touch'});
    const after=createEvent.touchMove(label,{touches:[{identifier:9,clientX:20,clientY:200}],cancelable:true,bubbles:true});
    fireEvent(label,after);expect(after.defaultPrevented).toBe(false);
  } finally {vi.useRealTimers();}
});

it.each([1, 2])('shows Capo %i immediately after the chart key, before tempo and meter', capo => {
  const onMetaClick = vi.fn();
  const { container, rerender } = render(<ChordSheet song={{ ...song, tempo: 120, capo }} language="en" currentKey="C" previewIdentity="capo-check" onMetaClick={onMetaClick}/>);
  const key = container.querySelector('[data-preview-edit-hit="capo-check|meta|key"]')!;
  const control = container.querySelector<HTMLElement>('[data-sheet-capo]')!;
  const tempo = container.querySelector('[data-preview-edit-hit="capo-check|meta|tempo"]')!;
  const meter = container.querySelector('[data-preview-edit-hit="capo-check|meta|timeSignature"]')!;
  expect(control).toHaveTextContent(`Capo ${capo}`);
  expect(key.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(control.compareDocumentPosition(tempo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(tempo.compareDocumentPosition(meter) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(control.previousElementSibling?.previousElementSibling).toBe(key);
  fireEvent.click(control);
  expect(onMetaClick).toHaveBeenCalledWith('capo', expect.objectContaining({ anchorKey: 'capo-check|meta|capo' }));
  rerender(<ChordSheet song={{ ...song, tempo: 120, capo: 0 }} language="en" currentKey="C" previewIdentity="capo-check" onMetaClick={onMetaClick}/>);
  expect(container.querySelector('[data-sheet-capo]')).toBeNull();
  expect(container.querySelector('[data-preview-edit-hit="capo-check|meta|key"]')).toBe(key);
});

it.each([0, undefined])('hides the chart Capo label when capo is %s', capo => {
  const { container } = render(<ChordSheet song={{ ...song, capo }} language="en" currentKey="C"/>);
  expect(container.querySelector('[data-sheet-capo]')).toBeNull();
  expect(screen.queryByText(/^Capo /)).toBeNull();
});

it.each([null, 0])('renders one notation arrow in only the selected repeated section (note=%s)', noteIndex => {
  const section = { id: 'repeat-section', title: 'Verse', bars: [{ id: 'repeat-bar', chords: ['C'], riff: '1 | 2 | 3 | 4' }] };
  const source: Song = { ...song, sections: [section, structuredClone(section)] };
  const click = vi.fn();
  const { container, rerender } = render(<ChordSheet song={source} language="zh" currentKey="C" onElementClick={click}
    activePreviewNotationTarget={{ sectionId: section.id, sectionOccurrence: 1, barId: 'repeat-bar', notationMode: 'jianpu', cursor: {kind:'jianpu',beatIndex:0,unitIndex:0,noteIndex} }}/>);
  const bars = [...container.querySelectorAll('[data-preview-clipboard-bar="repeat-bar"]')];
  expect(container.querySelectorAll('.notation-note-pointer')).toHaveLength(1);
  expect(bars[0].querySelector('.notation-note-pointer')).toBeNull();
  expect(bars[1].querySelector('.notation-note-pointer')).toBeInTheDocument();
  fireEvent.click(bars[1].querySelector('[data-preview-hover-field="jianpu"]')!);
  expect(click.mock.calls.at(-1)?.[3]).toMatchObject({ sectionId: section.id, sectionOccurrence: 1 });
  rerender(<ChordSheet song={source} language="zh" currentKey="C" onElementClick={click}
    activePreviewNotationTarget={{ sectionId: section.id, barId: 'repeat-bar', notationMode: 'jianpu', cursor: {kind:'jianpu',beatIndex:0,unitIndex:0,noteIndex} }}/>);
  expect(bars[0].querySelector('.notation-note-pointer')).toBeInTheDocument();
  expect(bars[1].querySelector('.notation-note-pointer')).toBeNull();
});
