import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Song } from '../../types';
import { createPreviewEditSession } from '../../lib/previewEditSession';
import PreviewSectionTitleEditor from './PreviewSectionTitleEditor';

const song: Song = {
  title: 'Sections',
  originalKey: 'C',
  currentKey: 'C',
  timeSignature: '4/4',
  sections: [{ id: 'section-1', title: 'Verse', bars: [{ id: 'bar-1', chords: ['C'] }] }]
};

const target = {
  kind: 'section' as const,
  previewIdentity: 'song-1',
  sectionId: 'section-1',
  barId: 'bar-1',
  field: 'sectionName' as const,
  slotIndex: 0 as const,
  rawChordIndex: null,
  anchorKey: 'song-1|section-1|section|sectionName|title',
  anchorRect: { left: 20, top: 30, right: 100, bottom: 58, width: 80, height: 28 }
};

const renderEditor = (sourceSong = song) => {
  const callbacks = { onChange: vi.fn(), onDone: vi.fn(), onCancel: vi.fn() };
  const renderWithSong = (nextSong: Song) => (
    <PreviewSectionTitleEditor
      session={createPreviewEditSession({ song: nextSong, target, inputMode: 'letters' })}
      language="zh"
      isMobile={false}
      {...callbacks}
    />
  );
  const result = render(renderWithSong(sourceSong));
  return {
    ...callbacks,
    rerenderSong: (nextSong: Song) => result.rerender(renderWithSong(nextSong))
  };
};

describe('PreviewSectionTitleEditor', () => {
  it('edits in place and submits with Enter', () => {
    const { onChange, onDone } = renderEditor();
    const input = screen.getByRole('textbox', { name: '段落名稱' });
    expect(input).toHaveFocus();
    expect(input.closest('[data-preview-section-title-editor]')).toHaveStyle({ left: '20px', top: '30px', width: '80px', height: '28px' });
    fireEvent.change(input, { target: { value: 'Chorus' } });
    expect(onChange).toHaveBeenCalledWith('Chorus');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onDone).toHaveBeenCalledWith('Chorus');
  });

  it('keeps Shift+Enter for a manual line break and cancels with Escape', () => {
    const { onDone, onCancel } = renderEditor();
    const input = screen.getByRole('textbox', { name: '段落名稱' });
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('leaves candidate selection and escape to the IME and applies the final text once', () => {
    const { onCancel, onDone, onChange } = renderEditor();
    const input = screen.getByRole('textbox', { name: '段落名稱' });
    fireEvent.compositionStart(input);
    fireEvent.change(input, { target: { value: 'ㄓ' } });
    for (const key of ['ArrowDown', 'Enter', 'Escape']) {
      expect(fireEvent.keyDown(input, { key, keyCode: 229 })).toBe(true);
    }
    expect(onChange).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: '主歌' } });
    fireEvent.compositionEnd(input);
    expect(onChange).toHaveBeenCalledWith('主歌');
    expect(onChange).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onDone).toHaveBeenCalledWith('主歌');
  });

  it('submits when focus leaves the in-place editor', () => {
    const { onDone } = renderEditor();
    const input = screen.getByRole('textbox', { name: '段落名稱' });
    fireEvent.blur(input, { relatedTarget: null });
    expect(onDone).toHaveBeenCalledWith('Verse');
  });

  it('suggests common section names from a partial prefix and accepts the active option with Enter', () => {
    const { onChange, onDone } = renderEditor();
    const input = screen.getByRole('textbox', { name: '段落名稱' });
    fireEvent.change(input, { target: { value: 'in' } });

    expect(screen.getByRole('listbox', { name: '段落名稱建議' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Intro' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('option', { name: 'Interlude' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Instrumental' })).toBeInTheDocument();

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenLastCalledWith('Intro');
    expect(onDone).toHaveBeenCalledWith('Intro');
  });

  it('matches contained text and lets touch or mouse selection choose Pre-Chorus', () => {
    const { onChange, onDone } = renderEditor();
    const input = screen.getByRole('textbox', { name: '段落名稱' });
    fireEvent.change(input, { target: { value: 'cho' } });

    expect(screen.getByRole('option', { name: 'Chorus' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Pre-Chorus' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Post-Chorus' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: 'Pre-Chorus' }));

    expect(onChange).toHaveBeenLastCalledWith('Pre-Chorus');
    expect(onDone).toHaveBeenCalledWith('Pre-Chorus');
  });

  it('includes the full editor section presets such as Refrain', () => {
    renderEditor();
    const input = screen.getByRole('textbox', { name: '段落名稱' });
    fireEvent.change(input, { target: { value: 'ref' } });

    expect(screen.getByRole('option', { name: 'Refrain' })).toBeInTheDocument();
  });

  it('supports fuzzy shorthand such as ver2 for Verse 2', () => {
    renderEditor();
    const input = screen.getByRole('textbox', { name: '段落名稱' });
    fireEvent.change(input, { target: { value: 'ver2' } });

    expect(screen.getByRole('option', { name: 'Verse 2' })).toHaveAttribute('aria-selected', 'true');
  });

  it('opens the full preset list from a blank title with ArrowDown', () => {
    renderEditor({
      ...song,
      sections: [{ ...song.sections[0], title: '' }]
    });
    const input = screen.getByRole('textbox', { name: '段落名稱' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });

    expect(screen.getByRole('option', { name: 'Count-In' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Intro 2' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Refrain' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Rap' })).toBeInTheDocument();
  });

  it('includes section names already used by the current song', () => {
    renderEditor({
      ...song,
      sections: [
        ...song.sections,
        { id: 'section-2', title: 'Custom Build', bars: [{ id: 'bar-2', chords: ['F'] }] }
      ]
    });
    const input = screen.getByRole('textbox', { name: '段落名稱' });
    fireEvent.change(input, { target: { value: 'custom' } });
    expect(screen.getByRole('option', { name: 'Custom Build' })).toBeInTheDocument();
  });

  it('keeps suggestions open while the parent mirrors the typed section title', () => {
    const { rerenderSong } = renderEditor();
    const input = screen.getByRole('textbox', { name: '段落名稱' });
    fireEvent.change(input, { target: { value: 'in' } });
    rerenderSong({
      ...song,
      sections: [{ ...song.sections[0], title: 'in' }]
    });
    expect(screen.getByRole('listbox', { name: '段落名稱建議' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'in' })).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Intro' })).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps the field and suggestions inside the visible area when the iOS keyboard is open', () => {
    const originalViewport = window.visualViewport;
    const originalInnerHeight = window.innerHeight;
    // iOS: innerHeight stays at the full screen while the keyboard covers the lower half.
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: Object.assign(new EventTarget(), { offsetLeft: 0, offsetTop: 0, width: 390, height: 420, scale: 1 })
    });
    try {
      const lowTarget = { ...target, anchorRect: { left: 20, top: 330, right: 100, bottom: 358, width: 80, height: 28 } };
      render(
        <PreviewSectionTitleEditor
          session={createPreviewEditSession({ song, target: lowTarget, inputMode: 'letters' })}
          language="zh"
          isMobile
          onChange={vi.fn()}
          onDone={vi.fn()}
          onCancel={vi.fn()}
        />
      );
      const input = screen.getByRole('textbox', { name: '段落名稱' });
      fireEvent.change(input, { target: { value: 'v' } });
      const listbox = screen.getByRole('listbox', { name: '段落名稱建議' });
      // Not enough room between the field and the keyboard, so the list opens upward.
      expect(listbox.style.bottom).toBe('calc(100% + 6px)');
      expect(listbox.style.top).toBe('');

      const highTarget = { ...target, anchorRect: { left: 20, top: 600, right: 100, bottom: 628, width: 80, height: 28 } };
      cleanup();
      render(
        <PreviewSectionTitleEditor
          session={createPreviewEditSession({ song, target: highTarget, inputMode: 'letters' })}
          language="zh"
          isMobile
          onChange={vi.fn()}
          onDone={vi.fn()}
          onCancel={vi.fn()}
        />
      );
      // A row that is now behind the keyboard pulls the field back above it.
      const shell = screen.getByRole('textbox', { name: '段落名稱' }).closest<HTMLElement>('[data-preview-section-title-editor]')!;
      expect(parseFloat(shell.style.top) + parseFloat(shell.style.height)).toBeLessThanOrEqual(420);
    } finally {
      Object.defineProperty(window, 'visualViewport', { configurable: true, value: originalViewport });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: originalInnerHeight });
    }
  });
});
