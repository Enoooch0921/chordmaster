import { AuditionPiano } from '../../lib/auditionPiano';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Key, Song } from '../../types';
import { applyPreviewDraft, createPreviewEditSession, redoPreviewDraft, retargetPreviewEditSession, setPreviewNotationCursor, undoPreviewDraft } from '../../lib/previewEditSession';
import type { PreviewEditorDeviceLayout } from '../../lib/previewEditorLayout';
import PreviewBarEditor from './PreviewBarEditor';
import { PREVIEW_KEYBOARD_SCALE_KEY } from '../../hooks/usePreviewKeyboardScale';
import { PICKUP_EDITOR_BAR_ID, PICKUP_EDITOR_SECTION_ID } from '../../utils/pickupUtils';
import { normalizeSongBars } from '../../lib/workspace';
import { QUARTER_BEAT_PUSH } from '../../utils/chordModifiers';

const song: Song = {
  title: 'Test song',
  originalKey: 'C',
  currentKey: 'C',
  timeSignature: '4/4',
  sections: [{ id: 'section-1', title: 'Verse', bars: [{ id: 'bar-1', chords: ['C'] }] }]
};

const target = {
  kind: 'bar' as const,
  previewIdentity: 'song-1',
  sectionId: 'section-1',
  barId: 'bar-1',
  field: 'chords' as const,
  slotIndex: 1,
  rawChordIndex: null,
  anchorKey: 'song-1|section-1|bar-1|chords|1',
  anchorRect: { left: 20, top: 20, right: 40, bottom: 40, width: 20, height: 20 }
};

const renderEditor = ({
  session = createPreviewEditSession({ song, target, inputMode: 'letters' }),
  deviceLayout = 'desktop' as PreviewEditorDeviceLayout,
  hasCopiedBar = false,
  hasCopiedJianpu = false,
  hasCopiedRhythm = false,
  storedKey = 'C' as Key,
  displayedKey = 'C' as Key,
  storageMode = 'letters' as 'letters' | 'nashville'
} = {}) => {
  const callbacks = {
    onApplyDraft: vi.fn(),
    onInputModeChange: vi.fn(),
    onNotationModeChange: vi.fn(),
    onNotationCursorChange: vi.fn(),
    onJianpuInputAbsoluteChange: vi.fn(),
    onNavigate: vi.fn(),
    onStructure: vi.fn(),
    onCopyJianpu: vi.fn(),
    onPasteJianpu: vi.fn(),
    onCopyRhythm: vi.fn(),
    onPasteRhythm: vi.fn(),
    onUndo: vi.fn(),
    onRedo: vi.fn(),
    onDone: vi.fn(),
    onCancel: vi.fn()
  };
  const renderWithSession = (nextSession = session) => (
    <PreviewBarEditor
      session={nextSession}
      language="zh"
      deviceLayout={deviceLayout}
      storedKey={storedKey}
      displayedKey={displayedKey}
      storageMode={storageMode}
      hasCopiedBar={hasCopiedBar}
      hasCopiedJianpu={hasCopiedJianpu}
      hasCopiedRhythm={hasCopiedRhythm}
      {...callbacks}
    />
  );
  const result = render(renderWithSession());
  return {
    ...callbacks,
    rerenderSession: (nextSession: typeof session) => result.rerender(renderWithSession(nextSession))
  };
};

it.each([
  ['letters', 'Em', 'Em7'],
  ['nashville', '3m', '3m7'],
] as const)('shows input on %s function keys while keeping basic roots plain', (mode, startingChord, typedChord) => {
  const source = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: [startingChord] }] }] };
  const session = createPreviewEditSession({ song: source, target: { ...target, slotIndex: 0 }, inputMode: mode });
  const editor = renderEditor({ session, storageMode: mode });
  fireEvent.click(screen.getByRole('button', { name: '顯示字母數字鍵' }));
  const roots = document.querySelector('[data-chord-key-row="roots"]')!;
  for (const root of Array.from(roots.querySelectorAll('button')).slice(0, 7)) {
    expect(root).not.toHaveAttribute('aria-keyshortcuts');
    expect(root).not.toHaveAttribute('data-shortcut-input');
  }
  const seventh = screen.getByRole('button', { name: '加入數字 7' });
  expect(seventh).toHaveAttribute('data-shortcut-input', typedChord);
  fireEvent.click(seventh);
  const clicked = editor.onApplyDraft.mock.lastCall![0].sections[0].bars[0].chords;
  fireEvent.change(screen.getByRole('textbox', { name: '和弦直接輸入' }), { target: { value: typedChord } });
  expect(editor.onApplyDraft.mock.lastCall![0].sections[0].bars[0].chords).toEqual(clicked);
  expect(screen.getByRole('button', { name: '重複前一小節' })).toHaveAttribute('aria-keyshortcuts', '%');
});

it('uses / for a beat slash in the symbols picker and for slash bass in chord input', () => {
  const session = createPreviewEditSession({
    song: { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['D', 'C', '', ''] }] }] },
    target,
    inputMode: 'letters',
  });
  const { onApplyDraft, rerenderSession } = renderEditor({ session });
  fireEvent.click(screen.getByRole('button', { name: '休止符與整小節符號' }));
  const slash = screen.getByRole('button', { name: '拍點斜線' });
  expect(slash).toHaveAttribute('aria-keyshortcuts', '/ Alt+/');
  expect(slash).not.toHaveAttribute('data-shortcut-input');

  const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });
  expect(capture).toHaveValue('C');
  capture.focus();
  expect(capture).toHaveFocus();
  expect(fireEvent.keyDown(capture, { key: '/', code: 'Slash' })).toBe(true);
  expect(onApplyDraft).not.toHaveBeenCalled();
  fireEvent.change(capture, { target: { value: 'C/E' } });
  expect(onApplyDraft.mock.lastCall?.[0].sections[0].bars[0].chords).toEqual(['D', 'C/E', '', '']);
  rerenderSession(applyPreviewDraft(session, onApplyDraft.mock.lastCall![0]));

  slash.focus();
  expect(fireEvent.keyDown(slash, { key: '/', code: 'Slash' })).toBe(false);
  expect(onApplyDraft.mock.lastCall?.[0].sections[0].bars[0].chords).toEqual(['D', '/', '', '']);
});

it('shows physical notation aliases in the correct keyboard mode', () => {
  const session = createPreviewEditSession({ song, target, inputMode: 'letters' });
  const editor = renderEditor({ session: { ...session, notationMode: 'rhythm' } });
  expect(screen.getByRole('button', { name: '二分音符' })).toHaveAttribute('aria-keyshortcuts', 'H 2');
  expect(screen.getByRole('button', { name: '八分音符' })).toHaveAttribute('aria-keyshortcuts', 'K E 8');
  expect(screen.getByRole('button', { name: '四分休止' })).toHaveAttribute('aria-keyshortcuts', 'Shift+J Shift+Q R');
  editor.rerenderSession({ ...session, notationMode: 'jianpu' });
  for (let pitch = 1; pitch <= 7; pitch++) {
    expect(document.querySelector(`[data-keyboard-view="jianpu"] button[aria-keyshortcuts="${pitch}"]`)).toBeInTheDocument();
  }
  expect(screen.getByRole('button', { name: '輸入簡譜休止 0' }).getAttribute('aria-keyshortcuts')?.split(' ')).toEqual(
    expect.arrayContaining(['R', '0'])
  );
  expect(screen.queryByRole('button', { name: '八分音符' })).not.toBeInTheDocument();
});

it.each([
  [{ key: 'g', code: 'KeyG' }, 'w'],
  [{ key: 'h', code: 'KeyH' }, 'h'],
  [{ key: 'j', code: 'KeyJ' }, 'q'],
  [{ key: 'k', code: 'KeyK' }, 'e'],
  [{ key: 'l', code: 'KeyL' }, 's'],
  [{ key: 'K', code: 'KeyK', shiftKey: true }, 'er'],
  [{ key: 'L', code: 'KeyL', shiftKey: true }, 'sr'],
])('enters rhythm from an adjacent physical key %j', (key, token) => {
  const session = createPreviewEditSession({ song, target: { ...target, slotIndex: 0, field: 'rhythm' }, inputMode: 'letters' });
  const { onApplyDraft } = renderEditor({ session });
  expect(fireEvent.keyDown(document.body, { ...key, metaKey: true })).toBe(true);
  expect(onApplyDraft).not.toHaveBeenCalled();
  expect(fireEvent.keyDown(document.body, key)).toBe(false);
  expect((onApplyDraft.mock.lastCall?.[0] as Song).sections[0].bars[0].rhythm).toBe(token);
});

it('runs the focused rhythm and jianpu keyboards before app-level duration shortcuts', () => {
  const rhythmSession = createPreviewEditSession({ song, target: { ...target, slotIndex: 0, field: 'rhythm' }, inputMode: 'letters' });
  const jianpuSession = createPreviewEditSession({ song, target: { ...target, slotIndex: 0, field: 'jianpu' }, inputMode: 'letters' });
  const fallback = vi.fn();
  window.addEventListener('keydown', fallback);
  try {
    const { onApplyDraft, rerenderSession } = renderEditor({ session: rhythmSession });
    const rhythmKey = screen.getByRole('button', { name: '八分音符' });
    rhythmKey.focus();
    expect(fireEvent.keyDown(rhythmKey, { key: 'k', code: 'KeyK' })).toBe(false);
    expect((onApplyDraft.mock.lastCall?.[0] as Song).sections[0].bars[0].rhythm).toBe('e');

    rerenderSession(jianpuSession);
    const pitch = screen.getByRole('button', { name: '輸入簡譜 4' });
    pitch.focus();
    expect(fireEvent.keyDown(pitch, { key: 'k', code: 'KeyK' })).toBe(false);
    expect(pitch.querySelector('[data-jianpu-input-glyph]')).toHaveAttribute('data-jianpu-duration', 'eighth');
    expect(fallback).not.toHaveBeenCalled();
  } finally {
    window.removeEventListener('keydown', fallback);
  }
});

describe('shared rest shortcut', () => {
  it('keeps G as a chord root while the direct chord field owns focus', async () => {
    const { onApplyDraft } = renderEditor();
    fireEvent.click(screen.getByRole('button', { name: '休止符與整小節符號' }));
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });
    capture.focus();
    await userEvent.setup().keyboard('G');

    const draft = onApplyDraft.mock.lastCall?.[0] as Song;
    expect(draft.sections[0].bars[0].chords).toEqual(['C', 'G', '', '']);
  });

  it.each([
    ['g', 'KeyG', '全休止', ['0w', '', '', '']],
    ['h', 'KeyH', '二分休止', ['', '0h', '', '']],
    ['j', 'KeyJ', '四分休止', ['', '0', '', '']],
  ] as const)('lets the focused chord rest picker handle %s before app-level listeners', (key, code, label, chords) => {
    const emptySong = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: [] }] }] };
    const session = createPreviewEditSession({ song: emptySong, target, inputMode: 'letters' });
    const fallback = vi.fn();
    window.addEventListener('keydown', fallback);
    try {
      const { onApplyDraft } = renderEditor({ session });
      const opening = screen.getByRole('button', { name: '休止符與整小節符號' });
      fireEvent.click(opening);
      const rest = screen.getByRole('button', { name: label });
      expect(rest.getAttribute('aria-keyshortcuts')?.split(' ')).toContain(key.toUpperCase());
      rest.focus();

      expect(fireEvent.keyDown(rest, { key, code, metaKey: true })).toBe(true);
      expect(fallback).toHaveBeenCalledOnce();
      expect(onApplyDraft).not.toHaveBeenCalled();
      fallback.mockClear();

      expect(fireEvent.keyDown(rest, { key, code, isComposing: true })).toBe(true);
      expect(fallback).toHaveBeenCalledOnce();
      expect(onApplyDraft).not.toHaveBeenCalled();
      fallback.mockClear();

      expect(fireEvent.keyDown(rest, { key, code })).toBe(false);
      expect(fallback).not.toHaveBeenCalled();
      const draft = onApplyDraft.mock.lastCall?.[0] as Song;
      expect(draft.sections[0].bars[0].chords).toEqual(chords);
      expect(rest).toHaveFocus();
      expect(opening).toHaveAttribute('aria-expanded', 'true');
    } finally {
      window.removeEventListener('keydown', fallback);
    }
  });

  it('leaves the multi-measure rest count field alone when typing the chord rest keys', () => {
    const emptySong = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: [] }] }] };
    const session = createPreviewEditSession({ song: emptySong, target: { ...target, slotIndex: 0 }, inputMode: 'letters' });
    const { onApplyDraft } = renderEditor({ session });
    fireEvent.click(screen.getByRole('button', { name: '休止符與整小節符號' }));
    const count = screen.getByRole('textbox', { name: '多小節休止數量' });
    expect(count).toBeEnabled();
    count.focus();
    expect(fireEvent.keyDown(count, { key: 'g', code: 'KeyG' })).toBe(true);
    expect(onApplyDraft).not.toHaveBeenCalled();
    expect(count).toHaveFocus();
  });

  it.each([
    ['k', 'KeyK'],
    ['l', 'KeyL'],
  ])('keeps %s from entering chord text on a numbered beat while the rest picker is open', (key, code) => {
    const { onApplyDraft } = renderEditor();
    fireEvent.click(screen.getByRole('button', { name: '休止符與整小節符號' }));
    const picker = screen.getByRole('dialog', { name: /休止.*整小節符號/ });
    expect(picker).toHaveFocus();
    expect(fireEvent.keyDown(picker, { key, code })).toBe(false);
    expect(onApplyDraft).not.toHaveBeenCalled();
  });

  it('uses K for the separate & slot without erasing its downbeat chord', () => {
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{
      id: 'bar-1', chords: ['C', 'Am7', '', ''], chordSubdivisions: [{ beat: 1, offset: 0.5, chord: 'G' }]
    }] }] };
    const session = createPreviewEditSession({
      song: source,
      target: { ...target, cursor: { kind: 'chord', slotIndex: 1, rawChordIndex: null, editOffset: 0.5, auditionOffset: 0.5 } },
      inputMode: 'letters'
    });
    const { onApplyDraft } = renderEditor({ session });
    fireEvent.click(screen.getByRole('button', { name: '休止符與整小節符號' }));
    const picker = screen.getByRole('dialog', { name: /休止.*整小節符號/ });
    expect(picker).toHaveFocus();
    expect(within(picker).getByRole('button', { name: '八分休止' })).toHaveAttribute('aria-keyshortcuts', 'K');
    expect(fireEvent.keyDown(picker, { key: 'k', code: 'KeyK' })).toBe(false);
    const draft = onApplyDraft.mock.lastCall?.[0] as Song;
    expect(draft.sections[0].bars[0]).toMatchObject({
      chords: ['C', 'Am7', '', ''],
      chordSubdivisions: [{ beat: 1, offset: 0.5, chord: '0_' }]
    });
  });

  it.each(['desktop', 'tablet'] as const)('inserts the same chord rest as the %s quarter-rest button', deviceLayout => {
    const { onApplyDraft } = renderEditor({ deviceLayout });
    const capture = screen.queryByRole('textbox', { name: '和弦直接輸入' });
    if (deviceLayout === 'desktop') expect(capture).toHaveFocus();

    fireEvent.keyDown(capture ?? document.body, { key: 'r', code: 'KeyR' });
    const keyboardEdit = onApplyDraft.mock.lastCall?.[0] as Song;
    expect(keyboardEdit.sections[0].bars[0].chords).toEqual(['C', '0', '', '']);

    const restMenu = screen.getByRole('button', { name: '休止符與整小節符號' });
    fireEvent.click(restMenu);
    const quarterRest = () => screen.getByRole('button', { name: '四分休止' });
    expect(quarterRest().getAttribute('aria-keyshortcuts')?.split(' ')).toContain('R');
    fireEvent.click(quarterRest());
    expect(onApplyDraft.mock.lastCall?.[0]).toEqual(keyboardEdit);
    expect(restMenu).toHaveAttribute('aria-expanded', 'true');

    quarterRest().focus();
    expect(fireEvent.keyDown(quarterRest(), { key: 'r', code: 'KeyR' })).toBe(false);
    expect(onApplyDraft).toHaveBeenCalledTimes(3);
    expect(onApplyDraft.mock.lastCall?.[0]).toEqual(keyboardEdit);
    expect(quarterRest()).toHaveFocus();
    expect(restMenu).toHaveAttribute('aria-expanded', 'true');
  });

  it('switches rest durations without leaving the open chord rest picker', () => {
    const emptySong = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: [] }] }] };
    let session = createPreviewEditSession({ song: emptySong, target, inputMode: 'letters' });
    const { onApplyDraft, rerenderSession } = renderEditor({ session });
    const restMenu = screen.getByRole('button', { name: '休止符與整小節符號' });
    fireEvent.click(restMenu);
    const quarterRest = screen.getByRole('button', { name: '四分休止' });
    expect(quarterRest.getAttribute('aria-keyshortcuts')?.split(' ')).toContain('Shift+Q');
    quarterRest.focus();

    for (const [key, chords] of [
      [{ key: 'Q', code: 'KeyQ', shiftKey: true }, ['', '0', '', '']],
      [{ key: 'ArrowUp' }, ['', '0h', '', '']],
      [{ key: '+', code: 'Equal', shiftKey: true }, ['0w', '', '', '']],
    ] as const) {
      expect(fireEvent.keyDown(quarterRest, key)).toBe(false);
      const [draft, options] = onApplyDraft.mock.lastCall!;
      expect(draft.sections[0].bars[0].chords).toEqual(chords);
      session = applyPreviewDraft(session, draft, options);
      if (key.key === '+') {
        // The app retargets a full-bar symbol to the beat that owns it.
        session = retargetPreviewEditSession(session, {
          ...target,
          slotIndex: 0,
          rawChordIndex: 0,
          cursor: { kind: 'chord', slotIndex: 0, rawChordIndex: 0 },
          anchorKey: 'song-1|section-1|bar-1|chords|0',
        });
      }
      rerenderSession(session);
      expect(quarterRest).toHaveFocus();
      expect(restMenu).toHaveAttribute('aria-expanded', 'true');
    }

    expect(fireEvent.keyDown(quarterRest, { key: 'ArrowDown', repeat: true })).toBe(false);
    expect(onApplyDraft).toHaveBeenCalledTimes(3);
  });

  it('lengthens and shortens the chord rest under the cursor without opening the picker', () => {
    let session = createPreviewEditSession({
      song, target: { ...target, slotIndex: 0, rawChordIndex: 0 }, inputMode: 'letters',
    });
    const { onApplyDraft, rerenderSession } = renderEditor({ session });
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });
    const restMenu = screen.getByRole('button', { name: '休止符與整小節符號' });

    for (const [key, token] of [
      [{ key: 'r', code: 'KeyR' }, '0'],
      [{ key: '=', code: 'Equal' }, '0h'],
      [{ key: '+', code: 'NumpadAdd' }, '0w'],
      [{ key: '-', code: 'Minus' }, '0h'],
      [{ key: 'ArrowDown' }, '0'],
    ] as const) {
      expect(fireEvent.keyDown(capture, key)).toBe(false);
      const [draft, options] = onApplyDraft.mock.lastCall!;
      expect(draft.sections[0].bars[0].chords).toEqual([token, '', '', '']);
      session = applyPreviewDraft(session, draft, options);
      rerenderSession(session);
      expect(capture).toHaveFocus();
      expect(restMenu).toHaveAttribute('aria-expanded', 'false');
    }

    expect(fireEvent.keyDown(capture, { key: '-', code: 'Minus' })).toBe(false);
    expect(onApplyDraft).toHaveBeenCalledTimes(5);
  });

  it.each([
    ['following chord', ['C', '0', 'G', ''], undefined],
    ['following offbeat chord', ['C', '0', '', ''], [{ beat: 2, offset: 0.5, chord: 'G' }]],
    ['earlier chord when filling the bar', ['C', '0h', '', ''], undefined],
  ] as const)('does not lengthen the selected rest over an unrelated %s', (_label, chords, subdivisions) => {
    const source: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [{ id: 'bar-1', chords: [...chords], chordSubdivisions: subdivisions?.map(entry => ({ ...entry })) }],
      }],
    };
    const { onApplyDraft } = renderEditor({
      session: createPreviewEditSession({ song: source, target, inputMode: 'letters' }),
    });
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });
    expect(fireEvent.keyDown(capture, { key: '=', code: 'Equal' })).toBe(false);
    expect(onApplyDraft).not.toHaveBeenCalled();
    expect(capture).toHaveFocus();
  });

  it('keeps plus as chord quality input when the selected beat contains a harmony', async () => {
    const source = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['C', '0', '', ''] }] }] };
    const session = createPreviewEditSession({
      song: source, target: { ...target, slotIndex: 0, rawChordIndex: 0 }, inputMode: 'letters',
    });
    const { onApplyDraft } = renderEditor({ session });
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });
    expect(capture).toHaveFocus();
    await userEvent.setup().keyboard('+');
    expect((onApplyDraft.mock.lastCall?.[0] as Song).sections[0].bars[0].chords).toEqual(['C+', '0', '', '']);
  });

  it('leaves R to text fields and IME composition during chord editing', () => {
    const { onApplyDraft } = renderEditor();
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });
    const key = { key: 'r', code: 'KeyR' };
    expect(fireEvent.keyDown(capture, { ...key, isComposing: true })).toBe(true);
    expect(fireEvent.keyDown(capture, { ...key, metaKey: true })).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: '文字欄位' }));
    const label = screen.getByRole('textbox', { name: '小節標籤' });
    expect(fireEvent.keyDown(label, key)).toBe(true);
    expect(onApplyDraft).not.toHaveBeenCalled();
  });

  it.each([
    ['r', false, 'e qr'],
    ['Q', true, 'e qr'],
    ['R', true, 'er'],
    ['0', false, 'er']
  ] as const)('keeps the rhythm rest behavior of %s with Shift=%s', (key, shiftKey, rhythm) => {
    const scored = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['C'], rhythm: 'e' }] }] };
    const rhythmTarget = { ...target, field: 'rhythm' as const, cursor: { kind: 'rhythm' as const, cursorUnit: 2 } };
    const { onApplyDraft } = renderEditor({
      session: createPreviewEditSession({ song: scored, target: rhythmTarget, inputMode: 'letters' })
    });

    fireEvent.keyDown(document.body, { key, shiftKey });
    expect((onApplyDraft.mock.lastCall?.[0] as Song).sections[0].bars[0].rhythm).toBe(rhythm);
  });

  it('uses the selected jianpu duration for both R and 0', () => {
    const jianpuTarget = {
      ...target,
      field: 'jianpu' as const,
      cursor: { kind: 'jianpu' as const, beatIndex: 0, unitIndex: 0, noteIndex: null }
    };
    const { onApplyDraft, onNotationCursorChange } = renderEditor({
      session: createPreviewEditSession({ song, target: jianpuTarget, inputMode: 'letters' })
    });

    fireEvent.keyDown(document.body, { key: 'e' });
    fireEvent.keyDown(document.body, { key: 'r', code: 'KeyR' });
    const letterEdit = onApplyDraft.mock.lastCall?.[0] as Song;
    expect(letterEdit.sections[0].bars[0].riff).toBe('0_ss');
    expect(onNotationCursorChange).toHaveBeenLastCalledWith(expect.objectContaining({ unitIndex: 2 }));

    fireEvent.keyDown(document.body, { key: '0' });
    expect(onApplyDraft).toHaveBeenCalledTimes(2);
    expect(onApplyDraft.mock.lastCall?.[0]).toEqual(letterEdit);
  });
});

describe('chord button backspace', () => {
  const press = (name: string) => fireEvent.click(
    screen.queryByLabelText(name, {selector: 'button'}) ?? screen.getByRole('button', {name})
  );
  const erase = () => press('刪除上一個和弦輸入');
  const setup = (chords: string[], deviceLayout: PreviewEditorDeviceLayout = 'tablet', offbeat = false) => {
    const bar = { id: 'bar-1', chords, chordMarks: { 0: { color: 'sky' as const } },
      chordSubdivisions: offbeat ? [{ beat: 0, offset: .75 as const, chord: 'G' }] : undefined };
    const songWithChords = { ...song, sections: [{ ...song.sections[0], bars: [bar] }] };
    let session = createPreviewEditSession({song: songWithChords, target: {...target, slotIndex: 0}, inputMode: 'letters'});
    const editor = renderEditor({session, deviceLayout, storedKey:'C', displayedKey:'D'});
    const show = (next: typeof session) => { session = next; editor.rerenderSession(session); };
    const commit = () => {
      const [draft, options] = editor.onApplyDraft.mock.lastCall!;
      show(applyPreviewDraft(session, draft, options));
      return session.draftSong.sections[0].bars[0];
    };
    return { editor, show, commit, get session() { return session; } };
  };

  it('removes sus and subsequent digits one button at a time, preserving the other attacks and colour', () => {
    const edit = setup(['C', '', '', 'Am'], 'tablet', true);
    press('sus'); expect(edit.commit().chords[0]).toBe('Csus');
    press('加入數字 4'); expect(edit.commit().chords[0]).toBe('Csus4');
    fireEvent.keyDown(document.body, { key: 'Backspace' }); expect(edit.commit().chords[0]).toBe('Csus');
    erase();
    expect(edit.commit()).toMatchObject({ chords: ['C','','','Am'], chordMarks: {0:{color:'sky'}},
      chordSubdivisions: [{beat:0, offset:.75, chord:'G'}] });
  });

  it('restores a replaced quality in one press without stripping the slash bass or articulation', () => {
    const edit = setup(['Cm7/E^', '', '', 'G']);
    press('加入大和弦符號'); expect(edit.commit().chords[0]).toBe('Cmaj7/E^');
    press('加入半減和弦符號'); expect(edit.commit().chords[0]).toBe('Cm7b5/E^');
    erase(); expect(edit.commit().chords[0]).toBe('Cmaj7/E^');
    erase(); expect(edit.commit().chords[0]).toBe('Cm7/E^');
  });

  it.each(['phone', 'desktop'] as const)('removes a complete quality chosen from the %s keyboard in one press', layout => {
    const edit = setup(['Cm7/E^','','','Am'], layout);
    for (const quality of ['sus4', 'maj7', 'add9', '7sus4', 'm7b5']) {
      press('更多和弦種類');
      const picker = within(screen.getByRole('dialog', {name:'更多和弦種類'}));
      fireEvent.click(picker.getByText(quality, {selector: 'button'}));
      expect(edit.commit().chords[0]).toBe(`C${quality}/E^`);
      erase(); expect(edit.commit().chords).toEqual(['Cm7/E^','','','Am']);
    }
    press('更多和弦種類'); fireEvent.keyDown(window, {key:'Escape'});
    expect(screen.getByRole('button', {name:'更多和弦種類'})).toHaveFocus();
    expect(edit.editor.onDone).not.toHaveBeenCalled();
  });

  it('removes a suggested chord and a slash-bass entry as single key actions', () => {
    const edit = setup(['C', '', '', 'G']);
    press('延長拍或 Slash Bass'); press('G'); expect(edit.commit().chords[0]).toBe('C/F');
    press('升記號'); expect(edit.commit().chords[0]).toBe('C/F#');
    erase(); expect(edit.commit().chords[0]).toBe('C/F');
    erase(); expect(edit.commit().chords[0]).toBe('C');
    expect(screen.getByRole('button', {name:'延長拍或 Slash Bass'})).toHaveAttribute('aria-pressed', 'false');
    press('建議 Bm7'); expect(edit.commit().chords[0]).toBe('Am7');
    erase(); expect(edit.commit().chords[0]).toBe('C');
    press('延長拍或 Slash Bass'); erase();
    expect(edit.editor.onApplyDraft).toHaveBeenCalledTimes(6);
  });

  it('uses desktop capture Backspace for a button and native character deletion for typed text', async () => {
    const edit = setup(['C', '', '', 'G'], 'desktop');
    const input = screen.getByRole('textbox', {name: '和弦直接輸入'}) as HTMLInputElement;
    press('sus'); edit.commit();
    fireEvent.change(input, {target:{value:'Dsus4'}}); edit.commit();
    input.focus(); input.setSelectionRange(5, 5);
    await userEvent.setup().keyboard('{Backspace}'); expect(edit.commit().chords[0]).toBe('Csus');
    await userEvent.setup().keyboard('{Backspace}'); expect(edit.commit().chords[0]).toBe('C');
    for (const value of ['Ds','Dsu','Dsus']) { fireEvent.change(input, {target:{value}}); edit.commit(); }
    await userEvent.setup().keyboard('{Backspace}'); expect(edit.commit().chords[0]).toBe('Csu');
  });

  it('erases rejected text before undoing a previously entered chord quality', async () => {
    const edit = setup(['C', '', '', 'Am'], 'desktop', true);
    const user = userEvent.setup();
    const input = screen.getByRole('textbox', {name: '和弦直接輸入'}) as HTMLInputElement;
    press('sus');
    edit.commit();
    expect(input).toHaveValue('Dsus');
    edit.editor.onApplyDraft.mockClear();
    fireEvent.change(input, {target: {value: 'DsusE'}});
    expect(edit.editor.onApplyDraft).not.toHaveBeenCalled();
    expect(input).toHaveValue('DsusE');
    input.focus();
    input.setSelectionRange(5, 5);
    await user.keyboard('{Backspace}');
    expect(input).toHaveValue('Dsus');
    expect(edit.editor.onApplyDraft).not.toHaveBeenCalled();
    await user.keyboard('{Backspace}');
    expect(edit.commit()).toMatchObject({
      chords: ['C', '', '', 'Am'],
      chordSubdivisions: [{ beat: 0, offset: .75, chord: 'G' }]
    });
  });

  it('uses the correct beat and offbeat after switching selection or undoing and redoing the button', () => {
    const edit = setup(['C','Gsus','','Am'], 'tablet', true);
    edit.show({...edit.session, target: {...target, slotIndex:0, cursor:{kind:'chord',slotIndex:0,rawChordIndex:0,editOffset:.75}}});
    press('alt'); expect(edit.commit().chordSubdivisions?.[0].chord).toBe('Galt');
    edit.show(undoPreviewDraft(edit.session));
    edit.show(redoPreviewDraft(edit.session));
    const offbeat = edit.session;
    edit.show({...offbeat, target:{...target, slotIndex:1}});
    erase(); expect(edit.commit().chords[1]).toBe('Gsu');
    edit.show({...edit.session, target:offbeat.target});
    erase(); expect(edit.commit()).toMatchObject({chords:['C','Gsu','','Am'],
      chordSubdivisions:[{beat:0,offset:.75,chord:'G'}],chordMarks:{0:{color:'sky'}}});
  });

  it('keeps newer chords when deleting a button which had replaced a whole-bar rest', () => {
    const edit = setup(['0w']);
    press('建議 Bm7');
    expect(edit.commit().chords[0]).toBe('Am7');
    edit.show({...edit.session, target: {...target, slotIndex: 1}});
    press('G');
    expect(edit.commit().chords[1]).toBe('F');
    edit.show({...edit.session, target: {...target, slotIndex: 0}});
    erase();
    const editedBar = edit.commit();
    expect(editedBar.chords[0]).toBe('');
    expect(editedBar.chords[1]).toBe('F');
  });

  it.each([['C', 'C'], ['0', '']])('preserves a newer offbeat when reversing a button on the primary %s', (original, restored) => {
    const edit = setup([original, '', '', 'Am']);
    press('建議 Bm7');
    expect(edit.commit().chords[0]).toBe('Am7');
    const primary = {...target, slotIndex: 0};
    edit.show({...edit.session, target: {...primary, cursor: {kind: 'chord', slotIndex: 0, rawChordIndex: 0, editOffset: .75}}});
    press('G');
    expect(edit.commit().chordSubdivisions).toEqual([{beat: 0, offset: .75, chord: 'F'}]);
    edit.show({...edit.session, target: primary});
    erase();
    expect(edit.commit()).toMatchObject({
      chords: [restored, '', '', 'Am'],
      chordSubdivisions: [{beat: 0, offset: .75, chord: 'F'}]
    });
  });

  it('keeps chord erasure and secondary voice erasure independent when switching editors', () => {
    const baseBar = {...song.sections[0].bars[0], riff: '1', riffVoices: [{id: 'bass', label: 'Bass', riff: '5'}]};
    const source = {...song, sections: [{...song.sections[0], bars: [baseBar]}]};
    let session = createPreviewEditSession({song: source, target: {...target, slotIndex: 0}, inputMode: 'letters'});
    const editor = renderEditor({session, deviceLayout: 'tablet'});
    const commit = () => {
      const [draft, options] = editor.onApplyDraft.mock.lastCall!;
      session = applyPreviewDraft(session, draft, options);
      return session.draftSong.sections[0].bars[0];
    };
    press('sus');
    expect(commit().chords[0]).toBe('Csus');
    session = setPreviewNotationCursor(session, {kind: 'jianpu', beatIndex: 0, unitIndex: 0, noteIndex: 0, voiceId: 'bass'});
    editor.rerenderSession(session);
    press('刪除簡譜音符');
    const changedVoice = commit();
    expect(changedVoice.chords[0]).toBe('Csus');
    expect(changedVoice.riff).toBe('1');
    expect(changedVoice.riffVoices?.[0].riff).not.toBe('5');
    session = setPreviewNotationCursor(session, {kind: 'chord', slotIndex: 0, rawChordIndex: 0});
    editor.rerenderSession(session);
    erase();
    expect(commit()).toMatchObject({chords: ['C', '', '', ''], riff: '1', riffVoices: changedVoice.riffVoices});
  });
});

it('places a phrase by picking two endpoints and lets Escape cancel a pending start', () => {
  const source = { ...song, sections: [{ ...song.sections[0], bars: [{id: 'bar-1', chords: [], riff: '1 | (2 | 2) | 3'}] }] };
  const session = createPreviewEditSession({song: source, target: { ...target, field: 'jianpu' }, notationMode: 'jianpu', inputMode: 'letters'});
  const at = (beatIndex: number) => setPreviewNotationCursor(session, {kind: 'jianpu', beatIndex, unitIndex: 0, noteIndex: 0});
  const editor = renderEditor({session: at(0), deviceLayout: 'phone'});
  fireEvent.click(screen.getByRole('button', {name: '樂句線'}));
  expect(document.querySelector('[data-keyboard-content]')).toContainElement(document.querySelector('[data-phrase-pending]'));
  expect(editor.onApplyDraft).not.toHaveBeenCalled();
  fireEvent.keyDown(window, {key: 'Escape'});
  expect(editor.onDone).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', {name: '樂句線'}));
  editor.rerenderSession(at(3));
  fireEvent.click(screen.getByRole('button', {name: '收線'}));
  expect(editor.onApplyDraft.mock.calls.at(-1)?.[0].sections[0].bars[0].riff).toBe('[1 | (2 | 2) | 3]');
});

it('writes a directly selected offbeat without replacing the beat or its other subdivisions', () => {
  const seed = { ...song, sections: [{ ...song.sections[0], bars: [{id: 'bar-1', chords: ['C', 'Am7', '', ''],
    chordSubdivisions: [{beat: 1, offset: 0.5 as const, chord: 'G'}, {beat: 1, offset: 0.75 as const, chord: 'Em'}]}] }] };
  const session = createPreviewEditSession({song:seed, target, inputMode:'letters'});
  const editor = renderEditor({session});
  fireEvent.click(screen.getByRole('button', {name:'第 2 拍反拍'}));
  const cursor = editor.onNotationCursorChange.mock.lastCall![0];
  editor.rerenderSession({...session, target:{...target, cursor}});
  const input = screen.getByRole('textbox', {name:'和弦直接輸入'});
  fireEvent.change(input, {target:{value:'F/G'}});
  const next = editor.onApplyDraft.mock.lastCall![0] as Song;
  expect(next.sections[0].bars[0]).toMatchObject({chords:['C','Am7','',''], chordSubdivisions:[
    {beat:1,offset:0.5,chord:'F/G'}, {beat:1,offset:0.75,chord:'Em'}
  ]});
  editor.rerenderSession({...session, target:{...target,cursor}, draftSong:next});
  expect(input).toHaveValue('F/G');
  fireEvent.change(input, {target:{value:''}});
  expect(editor.onApplyDraft.mock.lastCall![0].sections[0].bars[0].chordSubdivisions).toEqual([{beat:1,offset:0.75,chord:'Em'}]);
});

it('selects the current offbeat with the ampersand key without writing a chord', () => {
  const session = createPreviewEditSession({song, target, inputMode:'letters'});
  const editor = renderEditor({session});
  const strip = within(screen.getByRole('group', {name:'和弦拍位'}));
  expect(strip.getAllByRole('button')).toHaveLength(4);
  fireEvent.keyDown(screen.getByRole('textbox', {name:'和弦直接輸入'}), {key:'&', shiftKey:true});
  expect(editor.onNotationCursorChange).toHaveBeenCalledWith(expect.objectContaining({slotIndex:target.slotIndex, editOffset:0.5}));
  expect(editor.onApplyDraft).not.toHaveBeenCalled();
  const cursor = editor.onNotationCursorChange.mock.lastCall![0];
  editor.rerenderSession({...session, target:{...target, cursor}});
  expect(strip.getAllByRole('button', {name:/反拍/})).toHaveLength(1);
  expect(strip.getByRole('button', {name:'第 2 拍反拍', pressed:true})).toHaveTextContent('2&');
  editor.rerenderSession(session);
  expect(strip.queryByRole('button', {name:/反拍/})).not.toBeInTheDocument();
});

it('updates the shared selection indicator immediately across notation and text modes', () => {
  const base = createPreviewEditSession({ song, target, inputMode: 'letters' });
  const { rerenderSession, onNotationModeChange } = renderEditor({ session: base, deviceLayout: 'tablet' });
  const indicator = document.querySelector<HTMLElement>('[data-notation-mode-indicator]')!;
  expect(indicator).toHaveAttribute('aria-hidden', 'true');
  expect(indicator.style.transform).toBe('translateX(0%)');
  fireEvent.click(screen.getByRole('button', { name: '切換到節奏' }));
  expect(onNotationModeChange).toHaveBeenCalledWith('rhythm');
  rerenderSession({ ...base, notationMode: 'rhythm' });
  expect(indicator.style.transform).toBe('translateX(100%)');
  rerenderSession({ ...base, notationMode: 'jianpu' });
  expect(indicator.style.transform).toBe('translateX(200%)');
  fireEvent.click(screen.getByRole('button', { name: '文字欄位' }));
  expect(indicator.style.transform).toBe('translateX(300%)');
  expect(screen.getByRole('button', { name: '文字欄位' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: '切換到簡譜' }));
  expect(indicator.style.transform).toBe('translateX(200%)');
});

it.each(['sus', 'add', 'alt', '加入增和弦', '延長拍或 Slash Bass'])('previews the held %s modifier without applying it before release', label => {
  const { onApplyDraft } = renderEditor({ deviceLayout:'tablet' });
  const button = screen.getByRole('button', { name:label });
  fireEvent(button, new MouseEvent('pointerdown', { bubbles:true, button:0 }));
  expect(document.querySelector('[data-keyboard-key-preview]')).toHaveTextContent(button.textContent!);
  expect(onApplyDraft).not.toHaveBeenCalled();
  fireEvent(document, new MouseEvent('pointerup', { bubbles:true }));
  expect(document.querySelector('[data-keyboard-key-preview]')).toBeNull();
});

it.each([['Cmaj7',false],['Cm7',true],['CmMaj7',true]] as const)('shows the minor key selection correctly for %s', (chord, selected) => {
  const source={...song,sections:[{...song.sections[0],bars:[{id:'bar-1',chords:[chord]}]}]};
  renderEditor({session:createPreviewEditSession({song:source,target:{...target,slotIndex:0,rawChordIndex:0},inputMode:'letters'}),deviceLayout:'tablet'});
  expect(screen.getByRole('button',{name:'加入小和弦 m'}).classList.contains('keyboard-key-active')).toBe(selected);
});

it.each([
  ['phone', 'letters'], ['tablet', 'letters'],
  ['phone', 'nashville'], ['tablet', 'nashville']
] as const)('uses the %s slash key as a held beat in empty %s slots', (deviceLayout, inputMode) => {
  const chords = inputMode === 'letters' ? ['C', '', '', 'G'] : ['1', '', '', '5'];
  const source = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords }] }] };
  const base = createPreviewEditSession({ song: source, target, inputMode });
  const { onApplyDraft, rerenderSession } = renderEditor({ session: base, deviceLayout, storageMode: inputMode });
  const slash = screen.getByRole('button', { name: '延長拍或 Slash Bass' });
  for (let repeat = 0; repeat < 2; repeat++) {
    fireEvent.click(slash);
    const next = onApplyDraft.mock.calls.at(-1)![0] as Song;
    expect(next.sections[0].bars[0].chords).toEqual([chords[0], '/', '', chords[3]]);
    rerenderSession({ ...base, draftSong: next });
    expect(slash).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByText('低音輸入')).not.toBeInTheDocument();
  }
  // A root after a held beat starts a normal chord, not an invented C/bass.
  fireEvent.click(screen.getByRole('button', { name: inputMode === 'letters' ? 'F' : '4' }));
  expect((onApplyDraft.mock.calls.at(-1)![0] as Song).sections[0].bars[0].chords[1]).toBe(inputMode === 'letters' ? 'F' : '4');
});

it('uses the same slash key for a Nashville bass when the beat already has a chord', () => {
  const source = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['1'] }] }] };
  const session = createPreviewEditSession({ song: source, target: { ...target, slotIndex: 0 }, inputMode: 'nashville' });
  const { onApplyDraft } = renderEditor({ session, deviceLayout: 'phone', storageMode: 'nashville' });
  fireEvent.click(screen.getByRole('button', { name: '延長拍或 Slash Bass' }));
  expect(onApplyDraft).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '3' }));
  expect((onApplyDraft.mock.calls.at(-1)![0] as Song).sections[0].bars[0].chords[0]).toBe('1/3');
});

describe('PreviewBarEditor', () => {
  it.each([
    ['3/#5', 'E/G#'], ['7/#2', 'B/D#'], ['2/#4', 'D/F#'],
    ['1/b6', 'C/Ab'], ['1/b7', 'C/Bb'], ['3/b6', 'E/Ab']
  ])('shows %s with its original degree meaning in the letter keyboard', (chord, expected) => {
    const source: Song = { ...song, originalKey: 'C#', currentKey: 'C', sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: [chord] }] }] };
    const session = createPreviewEditSession({ song: source, target: { ...target, slotIndex: 0 }, inputMode: 'letters' });
    const { onApplyDraft } = renderEditor({ session, storedKey: 'C#', displayedKey: 'C', storageMode: 'nashville' });
    expect(screen.getByRole('textbox', { name: '和弦直接輸入' })).toHaveValue(expected);
    expect(onApplyDraft).not.toHaveBeenCalled();
  });

  it('keeps a moved desktop keyboard in place across bars and can collapse it', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return new DOMRect(parseFloat(this.style.left) || 20, parseFloat(this.style.top) || 50, 620, 260);
    });
    const session = createPreviewEditSession({ song, target, inputMode: 'letters' });
    const { rerenderSession } = renderEditor({ session });
    const grip = screen.getByRole('button', { name: '移動鍵盤（可用方向鍵）' });
    expect(grip).toHaveAttribute('data-shortcut-details');
    fireEvent.keyDown(grip, { key: 'ArrowRight' });
    fireEvent.keyDown(grip, { key: 'ArrowDown' });
    const panel = screen.getByRole('dialog');
    const position = { left: panel.style.left, top: panel.style.top };
    const nextSong = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-2', chords: ['F'] }] }] };
    rerenderSession(createPreviewEditSession({ song: nextSong, inputMode: 'letters', target: {
      ...target, barId: 'bar-2', anchorKey: 'song-1|section-1|bar-2|chords|1',
      anchorRect: { left: 300, top: 400, right: 340, bottom: 440, width: 40, height: 40 }
    } }));
    expect(panel.style.left).toBe(position.left);
    expect(panel.style.top).toBe(position.top);
    await userEvent.click(screen.getByRole('button', { name: '收合鍵盤' }));
    await waitFor(() => expect(panel.querySelector('[data-keyboard-surface]')).toBeNull());
    await userEvent.click(screen.getByRole('button', { name: '展開鍵盤' }));
    expect(panel.querySelector('[data-keyboard-surface]')).not.toBeNull();
  });

  it.each(['phone', 'tablet', 'desktop'] as const)('closes and reopens only the empty selected cell without shifting later bars on %s', async deviceLayout => {
    const user = userEvent.setup();
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [
      { id: 'bar-1', chords: [] }, { id: 'bar-2', chords: ['C'] }, { id: 'bar-3', chords: ['F'] }, { id: 'bar-4', chords: ['G'] }
    ] }] };
    let session = createPreviewEditSession({ song: source, target, inputMode: 'letters' });
    const { onApplyDraft, onStructure, rerenderSession } = renderEditor({ session, deviceLayout });
    await user.click(screen.getByRole('button', { name: '小節操作' }));
    await user.click(screen.getByRole('button', { name: '關閉此小節' }));
    const closed = onApplyDraft.mock.calls.at(-1)![0] as Song;
    expect(closed.sections[0].bars[0]).toEqual({ id: 'bar-1', chords: [], closed: true });
    expect(closed.sections[0].bars.slice(1)).toEqual(source.sections[0].bars.slice(1));
    expect(onStructure).not.toHaveBeenCalled();
    session = applyPreviewDraft(session, closed);
    rerenderSession(session);
    await user.click(screen.getByRole('button', { name: '小節操作' }));
    await user.click(screen.getByRole('button', { name: '重新開啟小節' }));
    const reopened = onApplyDraft.mock.calls.at(-1)![0] as Song;
    expect(reopened.sections[0].bars.map(bar => bar.id)).toEqual(['bar-1', 'bar-2', 'bar-3', 'bar-4']);
    expect(reopened.sections[0].bars[0].closed).toBeUndefined();
    expect(reopened.sections[0].bars.slice(1)).toEqual(source.sections[0].bars.slice(1));
  });

  it('disables closing for a nonempty measure and reopens a closed cell when notation is entered', async () => {
    const user = userEvent.setup();
    const { onApplyDraft, rerenderSession } = renderEditor();
    await user.click(screen.getByRole('button', { name: '小節操作' }));
    expect(screen.getByRole('button', { name: '關閉此小節' })).toBeDisabled();
    expect(onApplyDraft).not.toHaveBeenCalled();
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: [], closed: true }] }] };
    rerenderSession(createPreviewEditSession({ song: source, target, inputMode: 'letters' }));
    fireEvent.change(screen.getByRole('textbox', { name: '和弦直接輸入' }), { target: { value: 'F' } });
    const edited = onApplyDraft.mock.calls.at(-1)![0] as Song;
    expect(edited.sections[0].bars[0].closed).toBeUndefined();
    expect(edited.sections[0].bars[0].chords).toContain('F');
  });

  it('accepts Em7-5 from direct typing as Em7b5 in the saved draft', () => {
    const { onApplyDraft } = renderEditor();
    fireEvent.change(screen.getByRole('textbox', { name: '和弦直接輸入' }), { target: { value: 'Em7-5' } });
    const draft = onApplyDraft.mock.calls.at(-1)![0] as Song;
    expect(draft.sections[0].bars[0].chords).toEqual(['C', 'Em7b5', '', '']);
  });

  it.each(['phone', 'tablet', 'desktop'] as const)('cycles through double after, double before, final and normal on %s', async (deviceLayout) => {
    const user = userEvent.setup();
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['C'], repeatStart: true, repeatEnd: true }] }] };
    let session = createPreviewEditSession({ song: source, target, inputMode: 'letters' });
    const { onApplyDraft, rerenderSession } = renderEditor({ session, deviceLayout });
    for (const [index, state] of ['double', 'double-start', 'final', 'off', 'double'].entries()) {
      await user.click(screen.getByRole('button', { name: /切換小節線/ }));
      const edited = onApplyDraft.mock.calls.at(-1)![0] as Song;
      expect(edited.sections[0].bars[0]).toMatchObject({
        doubleBar: state === 'double', doubleBarStart: state === 'double-start', finalBar: state === 'final', repeatStart: index === 0, repeatEnd: false, chords: ['C']
      });
      session = applyPreviewDraft(session, edited);
      rerenderSession(session);
      expect(document.querySelector('[data-barline-cycle]')).toHaveAttribute('data-barline-cycle', state);
      await waitFor(() => expect(document.querySelector('[data-keyboard-picker]')).not.toBeInTheDocument());
    }
  });

  it.each(['C', 'Ab', 'Db'] as const)('keeps b6 in the input after applying a numeric chord in %s', key => {
    const source: Song = { ...song, originalKey: key, currentKey: key };
    const base = createPreviewEditSession({ song: source, target, inputMode: 'nashville' });
    const { onApplyDraft, rerenderSession } = renderEditor({ session: base, storedKey: key, displayedKey: key });
    fireEvent.change(screen.getByRole('textbox', { name: '和弦直接輸入' }), { target: { value: 'b6' } });
    const nextSong = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(nextSong.sections[0].bars[0].chords[1]).toBe(key === 'C' ? 'Ab' : key === 'Ab' ? 'Fb' : 'b6');
    rerenderSession({ ...base, draftSong: nextSong });
    expect(screen.getByRole('textbox', { name: '和弦直接輸入' })).toHaveValue('b6');
  });

  it.each(['E', 'C'] as const)('finishes a typed flat degree in E with %s as the stored key', async storedKey => {
    const source: Song = { ...song, originalKey: storedKey, currentKey: 'E', sections: [{ ...song.sections[0], bars: [{
      id: 'bar-1', chords: ['1', '', '', '5']
    }] }] };
    let session = createPreviewEditSession({ song: source, target, inputMode: 'letters' });
    const { onApplyDraft, rerenderSession } = renderEditor({ session, storedKey, displayedKey: 'E', storageMode: 'nashville' });
    const user = userEvent.setup();
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });

    for (const [key, token] of [['6', '6'], ['b', '6b']]) {
      await user.keyboard(key);
      expect(onApplyDraft.mock.lastCall![0].sections[0].bars[0].chords[1]).toBe(token);
      session = applyPreviewDraft(session, onApplyDraft.mock.lastCall![0]);
      rerenderSession(session);
      expect(capture).toHaveValue(token);
      expect(screen.queryByText(/一個和弦/)).not.toBeInTheDocument();
    }

    const bar = session.draftSong.sections[0].bars[0];
    expect(bar.chords).toEqual(['1', '6b', '', '5']);
    expect(bar.chordSubdivisions ?? []).toHaveLength(0);
    onApplyDraft.mockClear();
    await user.keyboard('B');
    expect(capture).toHaveValue('6bB');
    expect(onApplyDraft).not.toHaveBeenCalled();
    expect(screen.getByText(/一個和弦/)).toBeInTheDocument();
    rerenderSession({ ...session, target: { ...target, slotIndex: 2, anchorKey: 'song-1|section-1|bar-1|chords|2' } });
    rerenderSession(session);
    expect(capture).toHaveValue('C');
  });

  it.each(['phone', 'desktop'] as const)('selects and removes a double barline on %s', async (deviceLayout) => {
    const user = userEvent.setup();
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['C'], repeatStart: true, finalBar: true }] }] };
    const { onApplyDraft, rerenderSession } = renderEditor({
      session: createPreviewEditSession({ song: source, target, inputMode: 'letters' }), deviceLayout
    });
    const openBarlines = async () => {
      const trigger = screen.queryByRole('button', { name: '選擇小節線與反覆' }) ?? screen.queryByRole('button', { name: '反覆、房子與導引記號' });
      if (trigger) await user.click(trigger);
    };
    await openBarlines();
    await user.click(screen.getByRole('button', { name: '雙小節線 ||' }));
    const edited = onApplyDraft.mock.calls.at(-1)![0] as Song;
    expect(edited.sections[0].bars[0]).toMatchObject({ doubleBar: true, finalBar: false, repeatEnd: false, repeatStart: true });
    rerenderSession(createPreviewEditSession({ song: edited, target, inputMode: 'letters' }));
    await openBarlines();
    expect(screen.getByRole('button', { name: '雙小節線 ||' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: '雙小節線 ||' }));
    expect((onApplyDraft.mock.calls.at(-1)![0] as Song).sections[0].bars[0].doubleBar).toBe(false);
  });

  it.each(['phone', 'tablet', 'desktop'] as const)('lets a musician disable the automatic section boundary and keeps the choice on %s', deviceLayout => {
    const { onApplyDraft, rerenderSession } = renderEditor({ deviceLayout });
    const openBarlines = () => {
      const trigger = screen.queryByRole('button', { name: '選擇小節線與反覆' }) ?? screen.queryByRole('button', { name: '反覆、房子與導引記號' });
      if (trigger) fireEvent.click(trigger);
    };
    openBarlines();
    expect(screen.getByRole('button', { name: '雙小節線 ||' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: '雙小節線 ||' }));
    const saved = normalizeSongBars(JSON.parse(JSON.stringify(onApplyDraft.mock.calls.at(-1)![0])));
    expect(saved.sections[0].bars[0]).toMatchObject({ singleBar: true, doubleBar: false });
    rerenderSession(createPreviewEditSession({ song: saved, target, inputMode: 'letters' }));
    expect(screen.getByRole('button', { name: /切換小節線/ })).toHaveAttribute('data-barline-cycle', 'off');
    openBarlines();
    expect(screen.getByRole('button', { name: '雙小節線 ||' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(screen.getByRole('button', { name: '雙小節線 ||' }));
    expect((onApplyDraft.mock.calls.at(-1)![0] as Song).sections[0].bars[0]).toMatchObject({ singleBar: undefined, doubleBar: true });
  });

  it.each(['phone', 'tablet', 'desktop'] as const)('returns from split-beat editing to its keyboard trigger on %s', deviceLayout => {
    const { onDone, onApplyDraft, onNavigate } = renderEditor({ deviceLayout });
    const trigger = () => screen.getByRole('button', { name: '拍內和弦與休止' });
    expect(trigger()).toHaveTextContent('拍內和弦');
    fireEvent.click(trigger());
    const back = deviceLayout === 'phone' ? screen.getByRole('button', { name: '返回和弦鍵盤' }) : trigger();
    expect(back).toHaveFocus();
    fireEvent.click(back);
    expect(trigger()).toHaveFocus();

    fireEvent.click(trigger());
    const positionToggle = screen.getByRole('button', { name: '選擇其他拍位' });
    fireEvent.click(positionToggle);
    fireEvent.keyDown(positionToggle, {key: 'Escape', isComposing: true});
    expect(positionToggle).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(positionToggle, {key: 'Escape'});
    expect(positionToggle).toHaveAttribute('aria-expanded', 'false');
    expect(positionToggle).toHaveFocus();
    fireEvent.keyDown(positionToggle, {key: 'Escape', keyCode: 229});
    expect(positionToggle).toBeInTheDocument();
    fireEvent.keyDown(positionToggle, {key: 'Tab'});
    expect(onNavigate).not.toHaveBeenCalled();
    fireEvent.keyDown(positionToggle, {key: 'Escape'});
    expect(trigger()).toHaveFocus();
    expect(screen.queryByRole('button', { name: '選擇其他拍位' })).not.toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
    expect(onApplyDraft).not.toHaveBeenCalled();
  });

  it('leaves the split-beat panel when returning to the chord tab or switching notation from the score', () => {
    const session = createPreviewEditSession({song, target, inputMode: 'letters'});
    const { rerenderSession } = renderEditor({session, deviceLayout: 'phone'});
    const open = () => fireEvent.click(screen.getByRole('button', {name: '拍內和弦與休止'}));
    open();
    fireEvent.click(screen.getByRole('button', {name: '目前和弦'}));
    expect(screen.queryByRole('button', {name: '返回和弦鍵盤'})).not.toBeInTheDocument();
    open();
    rerenderSession({...session, notationMode: 'rhythm'});
    rerenderSession(session);
    expect(screen.getByRole('button', {name: '拍內和弦與休止'})).toHaveAttribute('aria-pressed', 'false');
  });

  it.each(['desktop', 'phone'] as const)('adds an offbeat on %s while preserving legacy numbered passes', deviceLayout => {
    const source: Song = {...song, sections:[{...song.sections[0], bars:[{...song.sections[0].bars[0], chords:['C','','C/E',''], chordPassVariants:[{pass:2,chords:['C/E','','C7','']}]}]}]};
    const session=createPreviewEditSession({song:source,target:{...target,slotIndex:0,rawChordIndex:0},inputMode:'letters'});
    const {onApplyDraft}=renderEditor({session,deviceLayout});
    fireEvent.click(screen.getByRole('button', { name: '拍內和弦與休止' }));
    expect(screen.queryByText('指定遍數的替代和弦')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name:'新增拍內和弦 · 1&'}));
    expect(onApplyDraft.mock.calls.at(-1)?.[0].sections[0].bars[0]).toMatchObject({chords:['C','','C/E',''],chordSubdivisions:[{beat:0,offset:.5,chord:'C'}],chordPassVariants:[{pass:2,chords:['C/E','','C7','']}]});
  });

  it.each(['desktop', 'phone'] as const)('sets D.C. al Fine as one structured marker on %s', deviceLayout => {
    const { onApplyDraft } = renderEditor({ deviceLayout });
    fireEvent.click(screen.getByRole('button', { name: deviceLayout === 'phone' ? '反覆、房子與導引記號' : '選擇導引記號' }));
    fireEvent.click(screen.getByRole('button', { name: 'D.C. al Fine' }));
    expect(onApplyDraft.mock.calls.at(-1)?.[0].sections[0].bars[0].rightMarker).toBe('dc-al-fine');
  });

  it.each(['desktop','phone'] as const)('edits an additional chord on %s without overwriting the original beat chord', deviceLayout=>{
    const source:Song={...song,sections:[{...song.sections[0],bars:[{...song.sections[0].bars[0],chordSubdivisions:[{beat:0,offset:.5,chord:'G/B'}]}]}]};
    const session=createPreviewEditSession({song:source,target:{...target,slotIndex:0,rawChordIndex:0},inputMode:'letters'});
    const {onApplyDraft}=renderEditor({session,deviceLayout});
    fireEvent.click(screen.getByRole('button', { name: '拍內和弦與休止' }));
    fireEvent.change(screen.getByRole('textbox',{name:'追加和弦 1'}),{target:{value:'Am/C'}});
    const changed=onApplyDraft.mock.calls.at(-1)?.[0];expect(changed.sections[0].bars[0].chords).toEqual(['C']);expect(changed.sections[0].bars[0].chordSubdivisions).toEqual([{beat:0,offset:.5,chord:'Am/C'}]);
    fireEvent.change(screen.getByRole('combobox',{name:'追加和弦 1 拍位'}),{target:{value:'1.75'}});
    expect(onApplyDraft.mock.calls.at(-1)?.[0].sections[0].bars[0].chordSubdivisions[0]).toEqual({beat:1,offset:.75,chord:'G/B'});
    fireEvent.click(screen.getByRole('button',{name:'移除追加和弦 1'}));expect(onApplyDraft.mock.calls.at(-1)?.[0].sections[0].bars[0].chordSubdivisions).toBeUndefined();
  });

  it.each(['desktop', 'phone'] as const)('chooses the quarter-beat arrow on written beat 2 on %s', deviceLayout => {
    const source: Song = { ...song, chordTimingVersion: 2, sections: [{ ...song.sections[0], bars: [
      { ...song.sections[0].bars[0], chords: ['Dsus4', 'D<^', '', ''] }
    ] }] };
    const session = createPreviewEditSession({ song: source, target: { ...target, rawChordIndex: 1 }, inputMode: 'letters' });
    const { onApplyDraft, rerenderSession } = renderEditor({ session, deviceLayout });
    fireEvent.click(screen.getByRole('button', { name: '選擇演奏記號' }));
    const quarterPush = screen.getByRole('button', { name: '提前 ¼ 拍', pressed: false });
    expect(quarterPush.querySelector('svg text')).toHaveTextContent('¼');
    fireEvent.click(quarterPush);
    const draftSong = normalizeSongBars(JSON.parse(JSON.stringify(onApplyDraft.mock.lastCall![0])));
    expect(draftSong.sections[0].bars[0].chords).toEqual(['Dsus4', `D^${QUARTER_BEAT_PUSH}`, '', '']);
    expect(draftSong.sections[0].bars[0].chordSubdivisions).toBeUndefined();
    rerenderSession({ ...session, draftSong });

    expect(quarterPush).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '搶拍' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(screen.getByRole('button', { name: '拖拍' }));
    const pulled = onApplyDraft.mock.lastCall![0] as Song;
    expect(pulled.sections[0].bars[0].chords).toEqual(['Dsus4', 'D^>', '', '']);
    rerenderSession({ ...session, draftSong: pulled });
    fireEvent.click(quarterPush);
    rerenderSession({ ...session, draftSong: onApplyDraft.mock.lastCall![0] });
    fireEvent.click(quarterPush);
    expect(onApplyDraft.mock.lastCall![0].sections[0].bars[0].chords).toEqual(['Dsus4', 'D^', '', '']);
  });

  it.each([
    ['搶拍', 'Alt+,', { key: '≤', code: 'Comma' }, '<'],
    ['提前 ¼ 拍', 'Alt+Shift+,', { key: '¯', code: 'Comma', shiftKey: true }, QUARTER_BEAT_PUSH],
    ['拖拍', 'Alt+.', { key: '≥', code: 'Period' }, '>'],
    ['重音', 'Shift+V Alt+Shift+6', { key: 'ﬂ', code: 'Digit6', shiftKey: true }, '^'],
    ['延長記號', 'Alt+Shift+`', { key: 'Dead', code: 'Backquote', shiftKey: true }, '~'],
  ] as const)('runs %s from the articulation picker with the displayed key', (label, shortcut, key, marker) => {
    const source: Song = { ...song, chordTimingVersion: 2, sections: [{ ...song.sections[0], bars: [
      { ...song.sections[0].bars[0], chords: ['C', 'G', '', ''] }
    ] }] };
    const session = createPreviewEditSession({ song: source, target: { ...target, rawChordIndex: 1 }, inputMode: 'letters' });
    const { onApplyDraft } = renderEditor({ session });
    fireEvent.click(screen.getByRole('button', { name: '選擇演奏記號' }));
    const button = screen.getByRole('button', { name: label });
    expect(button).toHaveAttribute('aria-keyshortcuts', shortcut);
    expect(button).toHaveAttribute('data-shortcut-details');
    button.focus();

    expect(fireEvent.keyDown(button, { ...key, altKey: true })).toBe(false);
    const shortcutDraft = onApplyDraft.mock.lastCall?.[0] as Song;
    expect(shortcutDraft.sections[0].bars[0].chords).toEqual(['C', `G${marker}`, '', '']);
    fireEvent.click(screen.getByRole('button', { name: label }));
    expect(onApplyDraft.mock.lastCall?.[0]).toEqual(shortcutDraft);
  });

  it('guards the quarter-beat and accent shortcuts when there is no chord', () => {
    const { onApplyDraft } = renderEditor();
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });

    fireEvent.keyDown(capture, { key: '¯', code: 'Comma', altKey: true, shiftKey: true });
    expect(fireEvent.keyDown(capture, { key: 'V', code: 'KeyV', shiftKey: true })).toBe(false);
    fireEvent.keyDown(capture, { key: 'Dead', code: 'Backquote', altKey: true, shiftKey: true });
    fireEvent.keyDown(document.body, { key: 'V', code: 'KeyV', shiftKey: true });
    expect(onApplyDraft).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '選擇演奏記號' }));
    const button = screen.getByRole('button', { name: '提前 ¼ 拍' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('data-shortcut-details');
    expect(button).toHaveAttribute('data-shortcut-hint', 'Alt+Shift+,');
    for (const [label, shortcut] of [['重音', 'Shift+V Alt+Shift+6'], ['延長記號', 'Alt+Shift+`']]) {
      const key = screen.getByRole('button', { name: label });
      expect(key).toHaveAttribute('data-shortcut-hint', shortcut);
      expect(key).not.toHaveAttribute('aria-keyshortcuts');
    }
  });

  it.each([
    ['搶拍', ',', 'Comma'],
    ['拖拍', '.', 'Period'],
  ])('keeps the %s hint discoverable on an empty beat and an offbeat chord', (label, key, code) => {
    const { onApplyDraft, rerenderSession } = renderEditor();
    const open = () => fireEvent.click(screen.getByRole('button', { name: '選擇演奏記號' }));
    const checkHint = () => {
      const button = screen.getByRole('button', { name: label });
      expect(button).toHaveAttribute('data-shortcut-hint', `Alt+${key}`);
      expect(button).not.toHaveAttribute('aria-keyshortcuts');
      expect(button.getAttribute('aria-description')).toContain('正拍上的和弦');
      fireEvent.keyDown(button, { key, code, altKey: true });
      expect(onApplyDraft).not.toHaveBeenCalled();
    };
    open();
    checkHint();

    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [
      { id: 'bar-1', chords: ['C', '', '', ''], chordSubdivisions: [{ beat: 1, offset: 0.5, chord: 'G' }] }
    ] }] };
    const cursor = { kind: 'chord', slotIndex: 1, rawChordIndex: null, editOffset: 0.5, auditionOffset: 0.5 } as const;
    rerenderSession(createPreviewEditSession({ song: source, target: { ...target, cursor }, inputMode: 'letters' }));
    open();
    expect(screen.getByRole('button', { name: label })).toBeDisabled();
    checkHint();
  });

  it('toggles the selected chord accent with Shift+V from chord input and the articulation picker', () => {
    const session = createPreviewEditSession({
      song, target: { ...target, slotIndex: 0, rawChordIndex: 0 }, inputMode: 'letters',
    });
    const { onApplyDraft, rerenderSession } = renderEditor({ session });
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });
    const accentKey = { key: 'V', code: 'KeyV', shiftKey: true };

    fireEvent.keyDown(capture, { ...accentKey, metaKey: true });
    fireEvent.keyDown(capture, { ...accentKey, isComposing: true });
    expect(onApplyDraft).not.toHaveBeenCalled();
    expect(fireEvent.keyDown(capture, accentKey)).toBe(false);
    const [accented, options] = onApplyDraft.mock.lastCall!;
    expect(accented.sections[0].bars[0].chords[0]).toBe('C^');
    rerenderSession(applyPreviewDraft(session, accented, options));

    fireEvent.click(screen.getByRole('button', { name: '選擇演奏記號' }));
    const accentButton = screen.getByRole('button', { name: '重音', pressed: true });
    accentButton.focus();
    expect(fireEvent.keyDown(accentButton, accentKey)).toBe(false);
    expect(onApplyDraft.mock.lastCall?.[0].sections[0].bars[0].chords[0]).toBe('C');
  });

  it('replaces a legacy arrow inside parentheses without dropping the accent', () => {
    const source: Song = { ...song, chordTimingVersion: 2, sections: [{ ...song.sections[0], bars: [
      { ...song.sections[0].bars[0], chords: ['Dsus4', '(D<^)', '', ''] }
    ] }] };
    const session = createPreviewEditSession({ song: source, target: { ...target, rawChordIndex: 1 } });
    const { onApplyDraft } = renderEditor({ session });
    fireEvent.click(screen.getByRole('button', { name: '選擇演奏記號' }));
    fireEvent.click(screen.getByRole('button', { name: '提前 ¼ 拍' }));
    expect(onApplyDraft.mock.lastCall![0].sections[0].bars[0].chords).toEqual(['Dsus4', `(D^)${QUARTER_BEAT_PUSH}`, '', '']);
  });

  it.each(['desktop', 'phone'] as const)('edits precise chord timing on %s without changing the chord or its color', deviceLayout => {
    const source: Song = {...song, sections:[{...song.sections[0],bars:[{...song.sections[0].bars[0],chords:['C','G','',''],chordMarks:{1:{color:'rose'}}}]}]};
    const session=createPreviewEditSession({song:source,target:{...target,rawChordIndex:1},inputMode:'letters'});
    const {onApplyDraft}=renderEditor({session,deviceLayout});
    fireEvent.click(screen.getByRole('button',{name:'選擇演奏記號'}));
    fireEvent.change(screen.getByRole('combobox',{name:'和弦拍內位置'}),{target:{value:'0.25'}});
    const changed=onApplyDraft.mock.calls.at(-1)?.[0];expect(changed.sections[0].bars[0].chordMarks).toEqual({1:{color:'rose',beatOffset:.25}});expect(changed.sections[0].bars[0].chords).toEqual(['C','G','','']);
  });

  it('shows the adjacent slur state at either endpoint and at the trailing input space', () => {
    const source = { ...song, sections: [{ ...song.sections[0], bars: [{id: 'bar-1', chords: [], riff: '1 | 2'}] }] };
    const session = createPreviewEditSession({song: source, target: { ...target, field: 'jianpu' }, notationMode: 'jianpu', inputMode: 'letters'});
    const at = (beatIndex: number, noteIndex: number | null) => setPreviewNotationCursor(session, {kind: 'jianpu', beatIndex, unitIndex: 0, noteIndex});
    const editor = renderEditor({session: at(2, null), deviceLayout: 'phone'});
    const arc = screen.getByRole('button', {name: '切換簡譜圓滑線'});
    expect(arc).toHaveTextContent('圓滑線');
    expect(arc).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(arc);
    const linked = editor.onApplyDraft.mock.lastCall?.[0];
    expect(linked.sections[0].bars[0].riff).toContain('2)');
    for (const [beat, note] of [[0, 0], [1, 0], [2, null]] as const) {
      editor.rerenderSession({...at(beat, note), draftSong: linked});
      expect(arc).toHaveAttribute('aria-pressed', 'true');
    }
    fireEvent.click(arc);
    expect(editor.onApplyDraft.mock.lastCall?.[0].sections[0].bars[0].riff).not.toMatch(/[()]/);
  });

  it('edits a grace on the last-entered note and returns focus without disturbing the cursor', () => {
    const source = { ...song, sections: [{ ...song.sections[0], bars: [{id: 'bar-1', chords: [], riff: '3'}] }] };
    const session = createPreviewEditSession({song: source, target: { ...target, field: 'jianpu' }, notationMode: 'jianpu', inputMode: 'letters'});
    const cursor = { kind: 'jianpu' as const, beatIndex: 1, unitIndex: 0, noteIndex: null };
    const editor = renderEditor({session: setPreviewNotationCursor(session, cursor), deviceLayout: 'phone'});
    const open = () => fireEvent.click(screen.getByRole('button', {name: '編輯簡譜裝飾音'}));
    open();
    expect(screen.getByRole('group', {name: '簡譜裝飾音'})).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, {key: 'Escape'});
    expect(screen.getByRole('button', {name: '編輯簡譜裝飾音'})).toHaveFocus();
    expect(editor.onApplyDraft).not.toHaveBeenCalled();
    expect(editor.onDone).not.toHaveBeenCalled();
    open();
    fireEvent.click(screen.getByRole('button', {name: '套用裝飾音'}));
    expect(editor.onApplyDraft.mock.lastCall?.[0].sections[0].bars[0].riff).toContain('{2}3');
    expect(editor.onNotationCursorChange.mock.lastCall?.[0]).toMatchObject(cursor);
    expect(screen.getByRole('button', {name: '編輯簡譜裝飾音'})).toHaveFocus();
  });

  it('adds an unmetered grace note from the phone editor without changing the principal pitch', () => {
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ ...song.sections[0].bars[0], riff: '3 | 4 | 5 | 6' }] }] };
    const jianpuTarget = { ...target, field: 'jianpu' as const, slotIndex: 0, cursor: { kind: 'jianpu' as const, beatIndex: 0, unitIndex: 0, noteIndex: 0 } };
    const { onApplyDraft } = renderEditor({ session: createPreviewEditSession({ song: source, target: jianpuTarget, inputMode: 'letters' }), deviceLayout: 'phone' });
    fireEvent.click(screen.getByRole('button', { name: '編輯簡譜裝飾音' }));
    expect(screen.queryByRole('button', { name: '輸入簡譜 2' })).toBeNull();
    fireEvent.change(screen.getByRole('combobox', { name: '裝飾音音高' }), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: '套用裝飾音' }));
    expect(onApplyDraft.mock.calls.at(-1)?.[0].sections[0].bars[0].riff).toBe('{2}3 | 4 | 5 | 6');
  });

  it.each(['desktop','phone'] as const)('edits only the second ornament and preserves the group on %s', deviceLayout => {
    const source:Song={...song,sections:[{...song.sections[0],bars:[{...song.sections[0].bars[0],riff:"{1'2'}3' | 4 | 5 | 6"}]}]};
    const jianpuTarget={...target,field:'jianpu' as const,slotIndex:0,cursor:{kind:'jianpu' as const,beatIndex:0,unitIndex:0,noteIndex:0}};
    const {onApplyDraft}=renderEditor({session:createPreviewEditSession({song:source,target:jianpuTarget,inputMode:'letters'}),deviceLayout});
    fireEvent.click(screen.getByRole('button',{name:'編輯簡譜裝飾音'}));
    expect(screen.getByRole('combobox',{name:'裝飾音 1 音高'})).toHaveValue('1');
    expect(screen.getByRole('combobox',{name:'裝飾音 2 八度'})).toHaveValue('1');
    fireEvent.change(screen.getByRole('combobox',{name:'裝飾音 2 音高'}),{target:{value:'4'}});
    fireEvent.click(screen.getByRole('button',{name:'套用裝飾音'}));
    expect(onApplyDraft.mock.calls.at(-1)?.[0].sections[0].bars[0].riff).toBe("{1'4'}3' | 4 | 5 | 6");
  });

  it('adds and removes an individual grace without applying intermediate drafts',()=>{
    const source:Song={...song,sections:[{...song.sections[0],bars:[{...song.sections[0].bars[0],riff:'{1}3 | 4 | 5 | 6'}]}]};
    const jianpuTarget={...target,field:'jianpu' as const,slotIndex:0,cursor:{kind:'jianpu' as const,beatIndex:0,unitIndex:0,noteIndex:0}};
    const {onApplyDraft}=renderEditor({session:createPreviewEditSession({song:source,target:jianpuTarget,inputMode:'letters'}),deviceLayout:'phone'});
    fireEvent.click(screen.getByRole('button',{name:'編輯簡譜裝飾音'}));
    fireEvent.click(screen.getByRole('button',{name:'新增裝飾音'}));
    fireEvent.change(screen.getByRole('combobox',{name:'裝飾音 2 音高'}),{target:{value:'4'}});
    fireEvent.click(screen.getByRole('button',{name:'移除裝飾音 1'}));
    expect(onApplyDraft).not.toHaveBeenCalled();
    expect(screen.getByRole('combobox',{name:'裝飾音音高'})).toHaveValue('4');
    fireEvent.click(screen.getByRole('button',{name:'套用裝飾音'}));
    expect(onApplyDraft.mock.calls.at(-1)?.[0].sections[0].bars[0].riff).toBe('{4}3 | 4 | 5 | 6');
  });

  it('closes the grace form with Escape without changing the score or finishing the editor', () => {
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ ...song.sections[0].bars[0], riff: '{2}3 | 4 | 5 | 6' }] }] };
    const jianpuTarget = { ...target, field: 'jianpu' as const, slotIndex: 0, cursor: { kind: 'jianpu' as const, beatIndex: 0, unitIndex: 0, noteIndex: 0 } };
    const { onApplyDraft, onDone } = renderEditor({ session: createPreviewEditSession({ song: source, target: jianpuTarget, inputMode: 'letters' }) });
    fireEvent.click(screen.getByRole('button', { name: '編輯簡譜裝飾音' }));
    const back = screen.getByRole('button', { name: '返回簡譜' });
    expect(back).toHaveAttribute('aria-keyshortcuts', 'Escape');
    fireEvent.keyDown(back, { key: 'Escape' });
    expect(screen.queryByRole('combobox', { name: '裝飾音音高' })).toBeNull();
    expect(onApplyDraft).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('toggles a selected sixteenth into a triplet without shifting its neighbor', () => {
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ ...song.sections[0].bars[0], riff: '1=2=3_ | 4 | 5 | 6' }] }] };
    const jianpuTarget = { ...target, field: 'jianpu' as const, slotIndex: 0, cursor: { kind: 'jianpu' as const, beatIndex: 0, unitIndex: 0, noteIndex: 0 } };
    const { onApplyDraft } = renderEditor({ session: createPreviewEditSession({ song: source, target: jianpuTarget, inputMode: 'letters' }), deviceLayout: 'phone' });
    fireEvent.click(screen.getByRole('button', { name: '切換簡譜三連音' }));
    expect(onApplyDraft.mock.calls.at(-1)?.[0].sections[0].bars[0].riff).toBe('1=ty2=3_ | 4 | 5 | 6');
  });

  it('offers sixteenth triplet notes and rests in the rhythm keyboard', () => {
    const rhythmTarget = { ...target, field: 'rhythm' as const, slotIndex: 0, cursor: { kind: 'rhythm' as const, cursorUnit: 0 } };
    const { onApplyDraft } = renderEditor({ session: createPreviewEditSession({ song, target: rhythmTarget, inputMode: 'letters' }), deviceLayout: 'phone' });
    const advanced = screen.getByRole('button', { name: '進階' });
    expect(advanced).toHaveAttribute('data-shortcut-details');
    expect(advanced).toHaveAccessibleDescription('選取四分、八分或十六分的音符或休止符後，按 3 切換三連音。');
    fireEvent.click(advanced);
    const triplet = screen.getByRole('button', { name: /^十六分三連音$/ });
    expect(triplet).not.toHaveAttribute('aria-keyshortcuts');
    fireEvent.click(triplet);
    expect(onApplyDraft.mock.calls.at(-1)?.[0].sections[0].bars[0].rhythm).toBe('s3');
    expect(screen.getByRole('button', { name: /^十六分三連休止$/ })).toBeEnabled();
  });

  it.each(['rhythm', 'jianpu'] as const)('edits and names a %s voice in the shared keyboard without touching other parts', async mode => {
    const user = userEvent.setup();
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ ...song.sections[0].bars[0],
      rhythm: 'qr q qr q', riff: '1 | 2 | 3 | 4',
      rhythmVoices: [{ id: 'kick', label: 'Kick', rhythm: 'q' }],
      riffVoices: [{ id: 'bass', label: 'Bass', riff: '5 | 6 | 7 | 1' }]
    }, { id: 'neighbor', chords: ['G'], riff: '7', rhythm: 'q' }] }] };
    const notationTarget = { ...target, field: mode, slotIndex: 0, cursor: mode === 'rhythm' ? { kind: 'rhythm' as const, cursorUnit: 0 } : { kind: 'jianpu' as const, beatIndex: 0, unitIndex: 0, noteIndex: null } };
    let latest = createPreviewEditSession({ song: source, target: notationTarget, inputMode: 'letters' });
    function Harness() {
      const [session, setSession] = useState(latest); latest = session;
      return <PreviewBarEditor session={session} language="zh" deviceLayout="phone" storedKey="C" displayedKey="C" storageMode="letters"
        onApplyDraft={draft => setSession(current => applyPreviewDraft(current, draft))}
        onNotationCursorChange={cursor => setSession(current => setPreviewNotationCursor(current, cursor))}
        onNotationModeChange={vi.fn()} onInputModeChange={vi.fn()} onJianpuInputAbsoluteChange={vi.fn()}
        onNavigate={vi.fn()} onStructure={vi.fn()} onUndo={vi.fn()} onRedo={vi.fn()} onDone={vi.fn()} onCancel={vi.fn()} />;
    }
    render(<Harness />);
    const voiceId = mode === 'rhythm' ? 'kick' : 'bass';
    await user.click(screen.getByRole('button', { name: mode === 'rhythm' ? 'Kick' : 'Bass' }));
    expect(latest.past).toHaveLength(0);
    expect(document.querySelector(`[data-keyboard-view="${mode}"]`)).toBeInTheDocument();
    expect(latest.cursorByMode[mode]).toMatchObject({ voiceId });
    await user.click(screen.getByRole('button', { name: mode === 'rhythm' ? '切換節奏重音' : '刪除簡譜音符' }));
    let bar = latest.draftSong.sections[0].bars[0];
    expect(bar.rhythm).toBe('qr q qr q'); expect(bar.riff).toBe('1 | 2 | 3 | 4');
    if (mode === 'rhythm') expect(bar.rhythmVoices?.[0].rhythm).toBe('q^');
    else expect(bar.riffVoices?.[0].riff).not.toBe(source.sections[0].bars[0].riffVoices?.[0].riff);
    expect(latest.draftSong.sections[0].bars[1]).toEqual(source.sections[0].bars[1]);
    await user.click(screen.getByRole('button', { name: '重新命名目前聲部' }));
    await user.clear(screen.getByRole('textbox', { name: '聲部名稱' }));
    await user.type(screen.getByRole('textbox', { name: '聲部名稱' }), '合唱');
    await user.click(screen.getByRole('button', { name: '儲存' }));
    bar = latest.draftSong.sections[0].bars[0];
    expect((mode === 'rhythm' ? bar.rhythmVoices : bar.riffVoices)?.[0].label).toBe('合唱');
    await user.click(screen.getByRole('button', { name: '主聲部' }));
    const beforeNameChange = structuredClone(latest.draftSong.sections[0].bars);
    const rename = screen.getByRole('button', { name: '重新命名目前聲部' });
    await user.click(rename);
    expect(rename).toHaveAttribute('aria-expanded', 'true');
    await user.clear(screen.getByRole('textbox', { name: '聲部名稱' }));
    await user.keyboard('{Escape}');
    expect(latest.draftSong.sections[0].bars).toEqual(beforeNameChange);
    expect(rename).toHaveFocus();
    expect(rename).toHaveAttribute('aria-expanded', 'false');
    await user.click(screen.getByRole('button', { name: '重新命名目前聲部' }));
    if (mode === 'rhythm') {
      await user.clear(screen.getByRole('textbox', { name: '聲部名稱' }));
      await user.click(screen.getByRole('button', { name: '儲存' }));
    } else {
      await user.click(screen.getByRole('button', { name: '清除主聲部名稱' }));
    }
    expect(latest.draftSong.sections[0].bars).toEqual([
      { ...beforeNameChange[0], [mode === 'rhythm' ? 'rhythmLabel' : 'riffLabel']: '' },
      beforeNameChange[1]
    ]);
    await user.click(screen.getByRole('button', { name: '重新命名目前聲部' }));
    expect(screen.getByRole('textbox', { name: '聲部名稱' })).toHaveValue('');
    await user.type(screen.getByRole('textbox', { name: '聲部名稱' }), '旋律');
    await user.click(screen.getByRole('button', { name: '儲存' }));
    expect(latest.draftSong.sections[0].bars[0][mode === 'rhythm' ? 'rhythmLabel' : 'riffLabel']).toBe('旋律');
    expect(latest.draftSong.sections[0].bars[1]).toEqual(source.sections[0].bars[1]);
    await user.click(screen.getByRole('button', { name: '新增聲部' }));
    expect(screen.getByRole('button', { name: '聲部 3' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: '重新命名目前聲部' }));
    await user.click(screen.getByRole('button', { name: '移除目前聲部' }));
    expect(screen.queryByRole('button', { name: '聲部 3' })).toBeNull();
    expect(screen.getByRole('button', { name: '旋律' })).toHaveAttribute('aria-pressed', 'true');
    expect(latest.draftSong.sections[0].bars[0].rhythm).toBe('qr q qr q');
    expect(latest.draftSong.sections[0].bars[0].riff).toBe('1 | 2 | 3 | 4');
  });

  it('does not delete a bar when backspacing an empty additional voice over a populated primary', () => {
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: [], riff: '1 | 2 | 3 | 4', riffVoices: [{ id: 'empty', label: '空聲部', riff: '' }] }] }] };
    const cursor = { kind: 'jianpu' as const, voiceId: 'empty', beatIndex: 0, unitIndex: 0, noteIndex: null };
    const { onStructure, onApplyDraft } = renderEditor({ session: createPreviewEditSession({ song: source, target: { ...target, field: 'jianpu', cursor } }) });
    fireEvent.keyDown(window, { key: 'Backspace' });
    expect(onStructure).not.toHaveBeenCalled();
    expect(onApplyDraft).not.toHaveBeenCalled();
  });

  it.each(['chords', 'rhythm', 'jianpu'] as const)('opens shared text fields from %s and returns to its keyboard', async field => {
    const user = userEvent.setup();
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ ...song.sections[0].bars[0], riff: '1', rhythm: 'q', riffVoices: [{ id: 'bass', label: 'Bass', riff: '5' }] }] }] };
    const { onApplyDraft } = renderEditor({ session: createPreviewEditSession({ song: source, target: { ...target, field } }), deviceLayout: 'phone' });
    await user.click(screen.getByRole('button', { name: '文字欄位' }));
    expect(screen.getByText('文字套用到目前小節，由所有聲部共用。')).toBeVisible();
    fireEvent.change(screen.getByRole('textbox', { name: '上方註記' }), { target: { value: '漸強' } });
    expect(onApplyDraft.mock.calls.at(-1)?.[0].sections[0].bars[0]).toEqual({ ...source.sections[0].bars[0], annotation: '漸強' });
    await user.click(screen.getByRole('button', { name: `切換到${field === 'chords' ? '和弦' : field === 'rhythm' ? '節奏' : '簡譜'}` }));
    expect(screen.queryByRole('textbox', { name: '上方註記' })).toBeNull();
    expect(screen.getByRole('button', { name: '文字欄位' })).toBeVisible();
  });

  it('cycles a source crosshead without changing its duration or neighboring notes', async () => {
    const user = userEvent.setup();
    let draft: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ ...song.sections[0].bars[0], rhythm: 'e e e e e e e e' }] }] };
    const rhythmTarget = { ...target, field: 'rhythm' as const, slotIndex: 0, cursor: { kind: 'rhythm' as const, cursorUnit: 0 } };
    const session = () => createPreviewEditSession({ song: draft, target: rhythmTarget, inputMode: 'letters' });
    const { onApplyDraft, rerenderSession } = renderEditor({ session: session(), deviceLayout: 'phone' });
    for (const expected of ['ec', 'ecu', 'e']) {
      await user.click(screen.getByRole('button', { name: '切換叉形音頭：一般、上方、實心' }));
      draft = onApplyDraft.mock.calls.at(-1)![0];
      expect(draft.sections[0].bars[0].rhythm).toBe(`${expected} e e e e e e e`);
      rerenderSession(session());
    }
  });

  it.each([
    ['搶拍', '<', 'M7 7l-3 3 3 3'],
    ['拖拍', '>', 'M25 7l3 3-3 3']
  ])('stores the matching suffix when choosing %s', async (label, suffix, arrowhead) => {
    const user = userEvent.setup();
    const session = createPreviewEditSession({
      song: { ...song, chordTimingVersion: 2 },
      target: { ...target, slotIndex: 0, rawChordIndex: 0 },
      inputMode: 'letters'
    });
    const { onApplyDraft } = renderEditor({ session, deviceLayout: 'phone' });
    await user.click(screen.getByRole('button', { name: '選擇演奏記號' }));
    const button = screen.getByRole('button', { name: label });
    expect(button.querySelector('svg path:last-child')).toHaveAttribute('d', arrowhead);
    await user.click(button);
    const edited = onApplyDraft.mock.calls.at(-1)![0] as Song;
    expect(edited.sections[0].bars[0].chords[0]).toBe(`C${suffix}`);
    expect(edited.chordTimingVersion).toBe(2);
    expect(song.sections[0].bars[0].chords).toEqual(['C']);
  });

  it('shows the inherited sharp key when reopening the following section', async () => {
    const source: Song = { ...song, originalKey: 'F', currentKey: 'F', sections: [
      { id: 'intro', title: 'Intro', bars: [{ id: 'intro-1', keyChangeTo: 'F#', chords: ['5'] }] },
      { id: 'section-1', title: 'Chorus', bars: [{ id: 'bar-1', chords: ['1'] }] }
    ] };
    renderEditor({ session: createPreviewEditSession({ song: source, target, inputMode: 'letters' }), deviceLayout: 'phone' });
    expect(screen.getByRole('button', { name: '轉調' })).toHaveAccessibleDescription('轉Key：沿用 F#');
  });

  it('auto-focuses the hidden desktop chord capture and expands visual keys on demand', async () => {
    const user = userEvent.setup();
    renderEditor();
    expect(screen.queryByPlaceholderText('點這裡使用文字輸入')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '和弦直接輸入' })).toHaveFocus();
    expect(screen.queryByRole('button', { name: /^G$/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '選擇小節拍號' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '文字欄位' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '顯示字母數字鍵' }));
    expect(screen.getByRole('button', { name: /^G$/ })).toBeInTheDocument();
  });

  it.each([
    ['H', '選擇小節拍號', '小節拍號'],
    ['K', '轉調', '轉調']
  ] as const)('opens the indicated chord menu with Option+Shift+%s from the chord capture', async (letter, triggerName, pickerName) => {
    const { onApplyDraft } = renderEditor();
    const input = screen.getByRole('textbox', { name: '和弦直接輸入' });
    const button = screen.getByRole('button', { name: triggerName });
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(24, 48, 44, 36));
    const shortcut = { key: '˚', code: `Key${letter}`, altKey: true, shiftKey: true };

    expect(input).toHaveFocus();
    expect(button).toHaveAttribute('aria-keyshortcuts', `Alt+Shift+${letter}`);
    expect(fireEvent.keyDown(input, { ...shortcut, isComposing: true })).toBe(true);
    expect(screen.queryByRole('dialog', { name: pickerName })).not.toBeInTheDocument();
    expect(fireEvent.keyDown(input, shortcut)).toBe(false);
    expect(await screen.findByRole('dialog', { name: pickerName })).toBeInTheDocument();
    expect(onApplyDraft).not.toHaveBeenCalled();
  });

  it('opens the requested chord menu when the desktop keyboard is collapsed', async () => {
    renderEditor();
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });
    fireEvent.click(screen.getByRole('button', { name: '收合鍵盤' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: '選擇小節拍號' })).not.toBeInTheDocument());

    expect(fireEvent.keyDown(capture, { key: 'Ó', code: 'KeyH', altKey: true, shiftKey: true })).toBe(false);
    expect(await screen.findByRole('dialog', { name: '小節拍號' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '收合鍵盤' })).toBeInTheDocument();
  });

  it('switches chord input with Option+Shift+D only on the chord surface', () => {
    const { onInputModeChange } = renderEditor();
    const shortcut = { key: 'Î', code: 'KeyD', altKey: true, shiftKey: true };
    const input = screen.getByRole('textbox', { name: '和弦直接輸入' });
    expect(screen.getByRole('button', { name: '切換為數字和弦' })).toHaveAttribute('aria-keyshortcuts', 'Alt+Shift+D');
    fireEvent.keyDown(input, shortcut);
    expect(onInputModeChange).toHaveBeenCalledExactlyOnceWith('nashville');

    fireEvent.click(screen.getByRole('button', { name: '文字欄位' }));
    expect(fireEvent.keyDown(screen.getByRole('textbox', { name: '小節標籤' }), shortcut)).toBe(true);
    expect(onInputModeChange).toHaveBeenCalledTimes(1);
  });

  it('shows a bar key-change button on the chord keyboard', () => {
    renderEditor();

    expect(screen.getByRole('button', { name: '轉調' })).toBeInTheDocument();
  });

  it('keeps touch input unfocused and writes a visual chord into the selected beat', async () => {
    const user = userEvent.setup();
    const { onApplyDraft } = renderEditor({ deviceLayout: 'phone' });
    expect(screen.queryByPlaceholderText('點這裡使用文字輸入')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: '和弦直接輸入' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^G$/ }));
    const nextSong = onApplyDraft.mock.calls[0][0] as Song;
    expect(nextSong.sections[0].bars[0].chords).toEqual(['C', 'G', '', '']);
    expect(screen.getByRole('button', { name: '上一拍' })).toHaveTextContent('上一拍');
    expect(screen.getByRole('button', { name: '下一拍' })).toHaveTextContent('下一拍');
  });

  it('shows all notation modes in the header and switches directly without mutating the draft', async () => {
    const user = userEvent.setup();
    const base = createPreviewEditSession({ song, target, inputMode: 'letters' });
    const { onApplyDraft, onNotationModeChange, rerenderSession } = renderEditor({
      session: base,
      deviceLayout: 'phone'
    });
    const group = screen.getByRole('group', { name: '輸入法' });

    expect(within(group).getByRole('button', { name: '目前和弦' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(group).getByRole('button', { name: '切換到節奏' })).toBeInTheDocument();
    expect(within(group).getByRole('button', { name: '切換到簡譜' })).toBeInTheDocument();

    await user.click(within(group).getByRole('button', { name: '切換到節奏' }));
    expect(onNotationModeChange).toHaveBeenCalledWith('rhythm');
    expect(onApplyDraft).not.toHaveBeenCalled();

    rerenderSession({ ...base, notationMode: 'rhythm' });
    await user.click(screen.getByRole('button', { name: '切換到簡譜' }));
    expect(onNotationModeChange).toHaveBeenLastCalledWith('jianpu');

    rerenderSession({ ...base, notationMode: 'jianpu' });
    await user.click(screen.getByRole('button', { name: '切換到和弦' }));
    expect(onNotationModeChange).toHaveBeenLastCalledWith('chords');
  });

  it('keeps the current segmented notation button inert', async () => {
    const user = userEvent.setup();
    const base = createPreviewEditSession({ song, target, inputMode: 'letters' });
    const { onNotationModeChange } = renderEditor({
      session: base,
      deviceLayout: 'phone'
    });

    await user.click(screen.getByRole('button', { name: '目前和弦' }));

    expect(onNotationModeChange).not.toHaveBeenCalled();
  });

  it('writes rhythm notes and rests through semantic rhythm cursors', async () => {
    const user = userEvent.setup();
    const rhythmTarget = {
      ...target,
      field: 'rhythm' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'rhythm' as const, cursorUnit: 0 }
    };
    const rhythmSession = createPreviewEditSession({ song, target: rhythmTarget, inputMode: 'letters' });
    const { onApplyDraft, onNotationCursorChange } = renderEditor({
      session: rhythmSession,
      deviceLayout: 'phone'
    });

    expect(document.querySelector('[data-keyboard-view="rhythm"]')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: '和弦直接輸入' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '四分音符' }));
    expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0].rhythm).toBe('q');
    expect(onNotationCursorChange).toHaveBeenLastCalledWith({ kind: 'rhythm', cursorUnit: 4 });
  });

  it('writes slash placeholders from the rhythm keyboard', async () => {
    const user = userEvent.setup();
    const rhythmTarget = {
      ...target,
      field: 'rhythm' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'rhythm' as const, cursorUnit: 0 }
    };
    const rhythmSession = createPreviewEditSession({ song, target: rhythmTarget, inputMode: 'letters' });
    const { onApplyDraft, onNotationCursorChange } = renderEditor({
      session: rhythmSession,
      deviceLayout: 'phone'
    });

    await user.click(screen.getByRole('button', { name: '插入節奏佔用拍' }));

    expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0].rhythm).toBe('/');
    expect(onNotationCursorChange).toHaveBeenLastCalledWith({ kind: 'rhythm', cursorUnit: 4 });
  });

  it('shows clean rhythm symbols without staff lines, fractions or token labels', () => {
    const rhythmTarget = {
      ...target,
      field: 'rhythm' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'rhythm' as const, cursorUnit: 0 }
    };
    const rhythmSession = createPreviewEditSession({ song, target: rhythmTarget, inputMode: 'letters' });
    renderEditor({ session: rhythmSession, deviceLayout: 'phone' });

    const notes = document.querySelector('[data-rhythm-key-row="notes"]');
    const rests = document.querySelector('[data-rhythm-key-row="rests"]');
    const modifiers = document.querySelector('[data-rhythm-key-row="modifiers"]');
    expect(notes?.querySelectorAll('[data-rhythm-staff-key-glyph]')).toHaveLength(5);
    expect(rests?.querySelectorAll('[data-rhythm-staff-key-glyph]')).toHaveLength(5);
    expect(modifiers?.querySelectorAll('[data-rhythm-triplet-mark]')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: '進階' }));
    expect(screen.getByRole('dialog', { name: '進階' }).querySelectorAll('[data-rhythm-triplet-mark]')).toHaveLength(6);
    expect(document.querySelector('[data-rhythm-staff-line]')).not.toBeInTheDocument();
    expect(document.querySelector('[data-rhythm-notation-label]')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: '預覽快捷編輯' })).not.toHaveTextContent(/1\/2|1\/4|1\/8|1\/16/);
    expect(notes).not.toHaveTextContent(/\b[whqes]\b/);
  });

  it('dispatches desktop hardware keys to the rhythm command layer', () => {
    const rhythmTarget = {
      ...target,
      field: 'rhythm' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'rhythm' as const, cursorUnit: 0 }
    };
    const rhythmSession = createPreviewEditSession({ song, target: rhythmTarget, inputMode: 'letters' });
    const { onApplyDraft } = renderEditor({ session: rhythmSession, deviceLayout: 'desktop' });
    expect(screen.queryByRole('textbox', { name: '和弦直接輸入' })).not.toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: 'e' });
    expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0].rhythm).toBe('e');
  });

  it('toggles the rhythm accent with Shift+V while retaining the caret shortcut', () => {
    const source: Song = {
      ...song,
      sections: [{ ...song.sections[0], bars: [{ ...song.sections[0].bars[0], rhythm: 'q' }] }],
    };
    const rhythmTarget = {
      ...target, field: 'rhythm' as const, slotIndex: 0, cursor: { kind: 'rhythm' as const, cursorUnit: 0 },
    };
    const session = createPreviewEditSession({ song: source, target: rhythmTarget });
    const { onApplyDraft, rerenderSession } = renderEditor({ session });
    expect(screen.getByRole('button', { name: '切換節奏重音' })).toHaveAttribute('aria-keyshortcuts', 'Shift+V');

    expect(fireEvent.keyDown(document.body, { key: 'V', code: 'KeyV', shiftKey: true, repeat: true })).toBe(false);
    expect(onApplyDraft).not.toHaveBeenCalled();
    expect(fireEvent.keyDown(document.body, { key: 'V', code: 'KeyV', shiftKey: true })).toBe(false);
    const [accented, options] = onApplyDraft.mock.lastCall!;
    expect(accented.sections[0].bars[0].rhythm).toBe('q^');
    rerenderSession(applyPreviewDraft(session, accented, options));
    expect(fireEvent.keyDown(document.body, { key: '^', code: 'Digit6', shiftKey: true })).toBe(false);
    expect(onApplyDraft.mock.lastCall?.[0].sections[0].bars[0].rhythm).toBe('q');
  });

  it('uses chord-like space and enter navigation in rhythm mode', () => {
    const rhythmSong: Song = {
      ...song,
      sections: [{ id: 'section-1', title: 'Verse', bars: [{ id: 'bar-1', chords: ['C'], rhythm: 'q' }] }]
    };
    const rhythmTarget = {
      ...target,
      field: 'rhythm' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'rhythm' as const, cursorUnit: 0 }
    };
    const rhythmSession = createPreviewEditSession({ song: rhythmSong, target: rhythmTarget, inputMode: 'letters' });
    const { onNavigate, onNotationCursorChange } = renderEditor({ session: rhythmSession, deviceLayout: 'desktop' });

    fireEvent.keyDown(document.body, { key: ' ' });
    expect(onNotationCursorChange).toHaveBeenLastCalledWith({ kind: 'rhythm', cursorUnit: 4 });
    expect(onNavigate).not.toHaveBeenCalled();

    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(onNavigate).toHaveBeenCalledWith('next', undefined, { bar: true });
  });

  it('advances to the next bar after rhythm input fills the current bar', async () => {
    const rhythmTarget = {
      ...target,
      field: 'rhythm' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'rhythm' as const, cursorUnit: 0 }
    };
    const rhythmSession = createPreviewEditSession({ song, target: rhythmTarget, inputMode: 'letters' });
    const { onApplyDraft, onNavigate } = renderEditor({ session: rhythmSession, deviceLayout: 'phone' });

    fireEvent.click(screen.getByRole('button', { name: '全音符' }));
    expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0].rhythm).toBe('w');
    await waitFor(() => {
      expect(onNavigate).toHaveBeenCalledWith('next', undefined, { bar: true });
    });
  });

  it('holds the selected secondary rhythm voice at the end of the bar on touch', () => {
    const source = { ...song, sections: [{ ...song.sections[0], bars: [
      { id: 'bar-1', chords: ['C'], rhythm: 'q', rhythmVoices: [{ id: 'kick', label: 'Kick', rhythm: '' }] },
      { id: 'bar-2', chords: ['G'], rhythm: 'h' }
    ] }] };
    const cursor = { kind: 'rhythm' as const, cursorUnit: 0, voiceId: 'kick' };
    const session = createPreviewEditSession({ song: source, target: { ...target, field: 'rhythm', cursor } });
    const { onApplyDraft, onNavigate, onNotationCursorChange } = renderEditor({ session, deviceLayout: 'phone' });
    fireEvent.click(screen.getByRole('button', { name: '全音符' }));
    const draft: Song = onApplyDraft.mock.lastCall![0];
    expect(draft.sections[0].bars[0]).toMatchObject({ rhythm: 'q', rhythmVoices: [{ id: 'kick', rhythm: 'w' }] });
    expect(draft.sections[0].bars[1].rhythm).toBe('h');
    expect(onNotationCursorChange).toHaveBeenLastCalledWith({ kind: 'rhythm', cursorUnit: 16, voiceId: 'kick' });
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it.each([{ tempo: 80 }, { keyChangeTo: 'D' as const }, { resetTempo: true }])('protects a musical change in an otherwise empty measure from Backspace', (change) => {
    const source = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: [], ...change }] }] };
    const session = createPreviewEditSession({ song: source, target: { ...target, field: 'rhythm', cursor: { kind: 'rhythm', cursorUnit: 0 } } });
    const { onStructure, onApplyDraft } = renderEditor({ session });
    fireEvent.keyDown(document.body, { key: 'Backspace' });
    expect(onStructure).not.toHaveBeenCalled();
    expect(onApplyDraft).not.toHaveBeenCalled();
  });

  it('moves hardware focus off the mode button so Enter advances the score after entering a note', () => {
    const field = { ...target, field: 'jianpu' as const, cursor: { kind: 'jianpu' as const, beatIndex: 0, unitIndex: 0, noteIndex: null } };
    const { onNavigate } = renderEditor({ session: createPreviewEditSession({ song, target: field }), deviceLayout: 'tablet' });
    const button = screen.getByRole('button', { name: '目前簡譜' });
    expect(button).toHaveAttribute('aria-keyshortcuts', 'Alt+J');
    expect(button).not.toHaveAttribute('title');
    button.focus();
    fireEvent.keyDown(button, { key: '2' });
    expect(document.activeElement).toBe(screen.getByRole('dialog', { name: '預覽快捷編輯' }));
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
    expect(onNavigate).toHaveBeenCalledWith('next', undefined, { bar: true });
  });

  it('offers rhythm copy and paste from the rhythm keyboard', async () => {
    const user = userEvent.setup();
    const rhythmTarget = {
      ...target,
      field: 'rhythm' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'rhythm' as const, cursorUnit: 0 }
    };
    const rhythmSession = createPreviewEditSession({ song, target: rhythmTarget, inputMode: 'letters' });
    const { onCopyRhythm, onPasteRhythm } = renderEditor({
      session: rhythmSession,
      deviceLayout: 'phone',
      hasCopiedRhythm: true
    });

    expect(document.querySelector('[data-keyboard-common-actions]')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '複製小節' }));
    expect(onCopyRhythm).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: '選擇貼上內容' }));
    expect(onPasteRhythm).toHaveBeenCalledTimes(1);
  });

  it.each([
    { label: '八分', marker: '_', units: 2 },
    { label: '十六分', marker: '=', units: 1 }
  ])('writes $label jianpu and reports the next input length with its semantic cursor', async ({ label, marker, units }) => {
    const user = userEvent.setup();
    const jianpuTarget = {
      ...target,
      field: 'jianpu' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'jianpu' as const, beatIndex: 0, unitIndex: 0, noteIndex: null }
    };
    const jianpuSession = createPreviewEditSession({ song, target: jianpuTarget, inputMode: 'letters' });
    const { onApplyDraft, onNotationCursorChange } = renderEditor({
      session: jianpuSession,
      deviceLayout: 'phone'
    });

    expect(document.querySelector('[data-keyboard-view="jianpu"]')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: '和弦直接輸入' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: `切換簡譜${label}音符` }));
    await user.click(screen.getByRole('button', { name: '輸入簡譜 5' }));
    const nextSong = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(nextSong.sections[0].bars[0].riff).toMatch(new RegExp(`^5${marker}`));
    expect(onNotationCursorChange).toHaveBeenLastCalledWith(expect.objectContaining({
      kind: 'jianpu',
      beatIndex: 0,
      unitIndex: units,
      inputUnits: units
    }));
  });

  it('offers jianpu copy and paste from the jianpu keyboard', async () => {
    const user = userEvent.setup();
    const jianpuTarget = {
      ...target,
      field: 'jianpu' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'jianpu' as const, beatIndex: 0, unitIndex: 0, noteIndex: null }
    };
    const jianpuSession = createPreviewEditSession({ song, target: jianpuTarget, inputMode: 'letters' });
    const { onCopyJianpu, onPasteJianpu } = renderEditor({
      session: jianpuSession,
      deviceLayout: 'phone',
      hasCopiedJianpu: true
    });

    expect(document.querySelector('[data-keyboard-common-actions]')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '複製小節' }));
    expect(onCopyJianpu).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: '選擇貼上內容' }));
    expect(onPasteJianpu).toHaveBeenCalledTimes(1);
  });

  it('shows the active duration beneath every jianpu pitch key and uses quarter as the unselected default', async () => {
    const user = userEvent.setup();
    const jianpuTarget = {
      ...target,
      field: 'jianpu' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'jianpu' as const, beatIndex: 0, unitIndex: 0, noteIndex: null }
    };
    const jianpuSession = createPreviewEditSession({ song, target: jianpuTarget, inputMode: 'letters' });
    renderEditor({ session: jianpuSession, deviceLayout: 'phone' });

    const formatRow = document.querySelector('[data-jianpu-key-row="format"]');
    expect(formatRow).not.toHaveTextContent(/1\/4|1\/8|1\/16/);
    expect(screen.queryByRole('button', { name: /四分音符/ })).not.toBeInTheDocument();
    const pitchKey = screen.getByRole('button', { name: '輸入簡譜 1' });
    const pitchGlyph = pitchKey.querySelector('[data-jianpu-input-glyph]');
    expect(pitchGlyph).toHaveClass('[&_[data-jianpu-pitch-symbol]]:!text-[24px]', '[&_[data-jianpu-pitch-symbol]]:!font-medium');
    expect(pitchGlyph).toHaveAttribute('data-jianpu-duration', 'quarter');

    const eighthButton = screen.getByRole('button', { name: '切換簡譜八分音符' });
    await user.click(eighthButton);
    const pitchGlyphs = Array.from(document.querySelectorAll('[data-jianpu-key-row="pitches"] [data-jianpu-input-glyph]'));
    expect(pitchGlyphs).toHaveLength(7);
    pitchGlyphs.forEach((glyph) => {
      expect(glyph).toHaveAttribute('data-jianpu-duration', 'eighth');
      expect(glyph.querySelectorAll('[data-jianpu-duration-line]')).toHaveLength(1);
    });
    expect(eighthButton).toHaveClass('!bg-indigo-700');

    await user.click(eighthButton);
    Array.from(document.querySelectorAll('[data-jianpu-key-row="pitches"] [data-jianpu-input-glyph]')).forEach((glyph) => {
      expect(glyph).toHaveAttribute('data-jianpu-duration', 'quarter');
      expect(glyph.querySelectorAll('[data-jianpu-duration-line]')).toHaveLength(0);
    });
    expect(eighthButton).not.toHaveClass('!bg-indigo-700');

    await user.click(screen.getByRole('button', { name: '切換簡譜十六分音符' }));
    Array.from(document.querySelectorAll('[data-jianpu-key-row="pitches"] [data-jianpu-input-glyph]')).forEach((glyph) => {
      expect(glyph).toHaveAttribute('data-jianpu-duration', 'sixteenth');
      expect(glyph.querySelectorAll('[data-jianpu-duration-line]')).toHaveLength(2);
    });
    await user.click(eighthButton);
    await user.click(screen.getByRole('button', { name: '切換簡譜升記號' }));
    await user.click(screen.getByRole('button', { name: '切換高八度簡譜' }));
    await user.click(screen.getByRole('button', { name: '切換簡譜附點' }));

    expect(eighthButton).toHaveClass('!bg-indigo-700');
    expect(screen.getByRole('button', { name: '切換簡譜升記號' })).toHaveClass('!bg-indigo-700');
    expect(screen.getByRole('button', { name: '切換高八度簡譜' })).toHaveClass('!bg-indigo-700');
    expect(screen.getByRole('button', { name: '切換簡譜附點' })).toHaveClass('!bg-indigo-700');
    expect(pitchGlyph).toHaveAttribute('data-jianpu-accidental', '#');
    expect(pitchGlyph).toHaveAttribute('data-jianpu-octave', '1');
    expect(pitchGlyph).toHaveAttribute('data-jianpu-dotted', 'true');
    expect(screen.getByRole('button', {name: '切換高八度簡譜'})).toHaveAttribute('aria-pressed', 'true');
    expect(pitchKey).toHaveTextContent('1');
    expect(document.querySelectorAll('[data-jianpu-key-row="pitches"] [data-jianpu-input-glyph]')).toHaveLength(7);
  });

  it('marks the selected chord beat color from the preview keyboard', async () => {
    const user = userEvent.setup();
    const chordSong: Song = {
      ...song,
      sections: [{ id: 'section-1', title: 'Verse', bars: [{ id: 'bar-1', chords: ['C', 'Dm'] }] }]
    };
    const chordTarget = {
      ...target,
      slotIndex: 1,
      rawChordIndex: 1,
      cursor: { kind: 'chord' as const, slotIndex: 1, rawChordIndex: 1 }
    };
    const chordSession = createPreviewEditSession({ song: chordSong, target: chordTarget, inputMode: 'letters' });
    const { onApplyDraft } = renderEditor({ session: chordSession, deviceLayout: 'phone' });

    await user.click(screen.getByRole('button', { name: '顏色' }));
    await user.click(screen.getByRole('button', { name: '和弦色: 玫瑰' }));

    const nextSong = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(nextSong.sections[0].bars[0].chordMarks).toEqual({ 1: { color: 'rose' } });
  });

  it('keeps preview chord colors as swatch toggles without special or clear buttons', async () => {
    const user = userEvent.setup();
    const chordSong: Song = {
      ...song,
      sections: [{
        id: 'section-1',
        title: 'Verse',
        bars: [{ id: 'bar-1', chords: ['C', 'Dm'], chordMarks: { 1: { color: 'rose' } } }]
      }]
    };
    const chordTarget = {
      ...target,
      slotIndex: 1,
      rawChordIndex: 1,
      cursor: { kind: 'chord' as const, slotIndex: 1, rawChordIndex: 1 }
    };
    const chordSession = createPreviewEditSession({ song: chordSong, target: chordTarget, inputMode: 'letters' });
    const { onApplyDraft } = renderEditor({ session: chordSession, deviceLayout: 'phone' });

    expect(screen.queryByRole('button', { name: '切換特殊和弦標記' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '清除目前顏色標註' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '顏色' }));
    await user.click(screen.getByRole('button', { name: '和弦色: 玫瑰' }));

    const nextSong = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(nextSong.sections[0].bars[0].chordMarks).toBeUndefined();
  });

  it('marks rhythm color from the rhythm keyboard', async () => {
    const user = userEvent.setup();
    const rhythmSong: Song = {
      ...song,
      sections: [{ id: 'section-1', title: 'Verse', bars: [{ id: 'bar-1', chords: ['C'], rhythm: 'q' }] }]
    };
    const rhythmTarget = {
      ...target,
      field: 'rhythm' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'rhythm' as const, cursorUnit: 0 }
    };
    const rhythmSession = createPreviewEditSession({ song: rhythmSong, target: rhythmTarget, inputMode: 'letters' });
    const { onApplyDraft } = renderEditor({ session: rhythmSession, deviceLayout: 'phone' });

    await user.click(screen.getByRole('button', { name: '顏色' }));
    await user.click(screen.getByRole('button', { name: '節奏色: 天藍' }));

    const nextSong = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(nextSong.sections[0].bars[0].rhythmMark).toEqual({ color: 'sky' });
  });

  it('clears rhythm color by tapping the selected swatch again', async () => {
    const user = userEvent.setup();
    const rhythmSong: Song = {
      ...song,
      sections: [{ id: 'section-1', title: 'Verse', bars: [{ id: 'bar-1', chords: ['C'], rhythm: 'q', rhythmMark: { color: 'sky' } }] }]
    };
    const rhythmTarget = {
      ...target,
      field: 'rhythm' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'rhythm' as const, cursorUnit: 0 }
    };
    const rhythmSession = createPreviewEditSession({ song: rhythmSong, target: rhythmTarget, inputMode: 'letters' });
    const { onApplyDraft } = renderEditor({ session: rhythmSession, deviceLayout: 'phone' });

    await user.click(screen.getByRole('button', { name: '顏色' }));
    await user.click(screen.getByRole('button', { name: '節奏色: 天藍' }));

    const nextSong = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(nextSong.sections[0].bars[0].rhythmMark).toBeUndefined();
  });

  it('marks jianpu color as an enabled unison mark from the jianpu keyboard', async () => {
    const user = userEvent.setup();
    const jianpuSong: Song = {
      ...song,
      sections: [{ id: 'section-1', title: 'Verse', bars: [{ id: 'bar-1', chords: ['C'], riff: '1 2 3 4' }] }]
    };
    const jianpuTarget = {
      ...target,
      field: 'jianpu' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'jianpu' as const, beatIndex: 0, unitIndex: 0, noteIndex: null }
    };
    const jianpuSession = createPreviewEditSession({ song: jianpuSong, target: jianpuTarget, inputMode: 'letters' });
    const { onApplyDraft } = renderEditor({ session: jianpuSession, deviceLayout: 'phone' });

    await user.click(screen.getByRole('button', { name: '顏色' }));
    await user.click(screen.getByRole('button', { name: '簡譜色: 紫羅蘭' }));

    const nextSong = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(nextSong.sections[0].bars[0].unisonMark).toEqual({ enabled: true, color: 'violet' });
  });

  it('clears jianpu color by tapping the selected swatch again', async () => {
    const user = userEvent.setup();
    const jianpuSong: Song = {
      ...song,
      sections: [{
        id: 'section-1',
        title: 'Verse',
        bars: [{ id: 'bar-1', chords: ['C'], riff: '1 2 3 4', unisonMark: { enabled: true, color: 'violet' } }]
      }]
    };
    const jianpuTarget = {
      ...target,
      field: 'jianpu' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'jianpu' as const, beatIndex: 0, unitIndex: 0, noteIndex: null }
    };
    const jianpuSession = createPreviewEditSession({ song: jianpuSong, target: jianpuTarget, inputMode: 'letters' });
    const { onApplyDraft } = renderEditor({ session: jianpuSession, deviceLayout: 'phone' });

    await user.click(screen.getByRole('button', { name: '顏色' }));
    await user.click(screen.getByRole('button', { name: '簡譜色: 紫羅蘭' }));

    const nextSong = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(nextSong.sections[0].bars[0].unisonMark).toBeUndefined();
  });

  it('keeps the jianpu movable/fixed input toggle separate from song mutation', async () => {
    const user = userEvent.setup();
    const jianpuTarget = {
      ...target,
      field: 'jianpu' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'jianpu' as const, beatIndex: 0, unitIndex: 0, noteIndex: null }
    };
    const jianpuSession = createPreviewEditSession({ song, target: jianpuTarget, inputMode: 'letters' });
    const { onApplyDraft, onJianpuInputAbsoluteChange } = renderEditor({
      session: jianpuSession,
      deviceLayout: 'tablet'
    });

    const fixed = screen.getByRole('button', { name: '切換為固定調簡譜輸入' });
    expect(fixed).toHaveTextContent('固定調');
    await user.click(fixed);
    expect(onJianpuInputAbsoluteChange).toHaveBeenCalledWith(true);
    expect(onApplyDraft).not.toHaveBeenCalled();
  });

  it('dispatches desktop number keys to jianpu instead of chord input', () => {
    const jianpuTarget = {
      ...target,
      field: 'jianpu' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'jianpu' as const, beatIndex: 0, unitIndex: 0, noteIndex: null }
    };
    const jianpuSession = createPreviewEditSession({ song, target: jianpuTarget, inputMode: 'letters' });
    const { onApplyDraft } = renderEditor({ session: jianpuSession, deviceLayout: 'desktop' });
    expect(screen.queryByRole('textbox', { name: '和弦直接輸入' })).not.toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: '3' });
    expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0].riff).toMatch(/^3/);
  });

  it('toggles jianpu duration and octave with compact hardware shortcuts', () => {
    const jianpuTarget = {
      ...target,
      field: 'jianpu' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'jianpu' as const, beatIndex: 0, unitIndex: 0, noteIndex: null }
    };
    const jianpuSession = createPreviewEditSession({ song, target: jianpuTarget, inputMode: 'letters' });
    renderEditor({ session: jianpuSession, deviceLayout: 'desktop' });

    fireEvent.keyDown(document.body, { key: 'e' });
    expect(screen.getByRole('button', { name: '切換簡譜八分音符' })).toHaveClass('!bg-indigo-700');
    expect(screen.getByRole('button', { name: '輸入簡譜 4' }).querySelector('[data-jianpu-input-glyph]')).toHaveAttribute('data-jianpu-duration', 'eighth');
    fireEvent.keyDown(document.body, { key: 'e' });
    expect(screen.getByRole('button', { name: '切換簡譜八分音符' })).not.toHaveClass('!bg-indigo-700');
    expect(screen.getByRole('button', { name: '輸入簡譜 4' }).querySelector('[data-jianpu-input-glyph]')).toHaveAttribute('data-jianpu-duration', 'quarter');

    fireEvent.keyDown(document.body, { key: 's' });
    expect(screen.getByRole('button', { name: '切換簡譜十六分音符' })).toHaveClass('!bg-indigo-700');
    fireEvent.keyDown(document.body, { key: 'ArrowUp' });
    expect(screen.getByRole('button', { name: '切換高八度簡譜' })).toHaveClass('!bg-indigo-700');
    fireEvent.keyDown(document.body, { key: 'ArrowUp' });
    expect(screen.getByRole('button', { name: '切換高八度簡譜' })).not.toHaveClass('!bg-indigo-700');
    fireEvent.keyDown(document.body, { key: 'ArrowDown' });
    expect(screen.getByRole('button', { name: '切換低八度簡譜' })).toHaveClass('!bg-indigo-700');
  });

  it('selects jianpu durations with J K L while keeping Down for the low octave', () => {
    const jianpuTarget = {
      ...target,
      field: 'jianpu' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'jianpu' as const, beatIndex: 0, unitIndex: 0, noteIndex: null }
    };
    renderEditor({ session: createPreviewEditSession({ song, target: jianpuTarget, inputMode: 'letters' }) });
    const pitchGlyph = screen.getByRole('button', { name: '輸入簡譜 4' }).querySelector('[data-jianpu-input-glyph]');
    const lowOctave = screen.getByRole('button', { name: '切換低八度簡譜' });
    const eighth = screen.getByRole('button', { name: '切換簡譜八分音符' });
    const sixteenth = screen.getByRole('button', { name: '切換簡譜十六分音符' });
    expect(eighth).toHaveAttribute('aria-keyshortcuts', 'K E');
    expect(eighth).toHaveAttribute('data-shortcut-label', '選擇八分時值');
    expect(sixteenth).toHaveAttribute('aria-keyshortcuts', 'L S');
    expect(sixteenth).toHaveAttribute('data-shortcut-label', '選擇十六分時值');
    expect(lowOctave).toHaveAttribute('aria-keyshortcuts', 'ArrowDown');

    fireEvent.keyDown(document.body, { key: 'k', code: 'KeyK' });
    expect(pitchGlyph).toHaveAttribute('data-jianpu-duration', 'eighth');
    fireEvent.keyDown(document.body, { key: 'k', code: 'KeyK' });
    expect(pitchGlyph).toHaveAttribute('data-jianpu-duration', 'eighth');
    fireEvent.keyDown(document.body, { key: 'l', code: 'KeyL' });
    expect(pitchGlyph).toHaveAttribute('data-jianpu-duration', 'sixteenth');
    expect(lowOctave).toHaveAttribute('aria-pressed', 'false');
    fireEvent.keyDown(document.body, { key: 'ArrowDown' });
    expect(lowOctave).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(document.body, { key: 'j', code: 'KeyJ' });
    expect(pitchGlyph).toHaveAttribute('data-jianpu-duration', 'quarter');
    expect(lowOctave).toHaveAttribute('aria-pressed', 'true');
  });

  it('hands cross-bar jianpu navigation back to the App target navigator', async () => {
    const user = userEvent.setup();
    const twoBarSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [{ id: 'bar-1', chords: [] }, { id: 'bar-2', chords: [] }]
      }]
    };
    const jianpuTarget = {
      ...target,
      field: 'jianpu' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'jianpu' as const, beatIndex: 3, unitIndex: 0, noteIndex: null }
    };
    const jianpuSession = createPreviewEditSession({
      song: twoBarSong,
      target: jianpuTarget,
      inputMode: 'letters'
    });
    const { onNavigate, onNotationCursorChange } = renderEditor({
      session: jianpuSession,
      deviceLayout: 'phone'
    });

    await user.click(screen.getByRole('button', { name: '下一音' }));
    expect(onNavigate).toHaveBeenCalledWith('next', {
      kind: 'jianpu',
      inputUnits: 4,
      beatIndex: 0,
      unitIndex: 0,
      noteIndex: null
    });
    expect(onNotationCursorChange).not.toHaveBeenCalled();
  });

  it('uses Space for jianpu cursor navigation and Enter for next-bar navigation', () => {
    const jianpuTarget = {
      ...target,
      field: 'jianpu' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'jianpu' as const, beatIndex: 0, unitIndex: 0, noteIndex: null }
    };
    const jianpuSession = createPreviewEditSession({ song, target: jianpuTarget, inputMode: 'letters' });
    const { onNavigate, onNotationCursorChange } = renderEditor({
      session: jianpuSession,
      deviceLayout: 'desktop'
    });

    fireEvent.keyDown(document.body, { key: ' ' });
    expect(onNotationCursorChange).toHaveBeenCalledWith(expect.objectContaining({ kind: 'jianpu' }));
    expect(onNavigate).not.toHaveBeenCalled();

    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(onNavigate).toHaveBeenLastCalledWith('next', undefined, { bar: true });
  });

  it('moves jianpu navigation between a selected note and its trailing input space', async () => {
    const user = userEvent.setup();
    const partialBeatSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [{ id: 'bar-1', chords: ['C'], riff: '2_' }]
      }]
    };
    const selectedTarget = {
      ...target,
      field: 'jianpu' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'jianpu' as const, beatIndex: 0, unitIndex: 0, noteIndex: 0 }
    };
    const selectedSession = createPreviewEditSession({ song: partialBeatSong, target: selectedTarget, inputMode: 'letters' });
    const { onNavigate, onNotationCursorChange, rerenderSession } = renderEditor({
      session: selectedSession,
      deviceLayout: 'phone'
    });

    await user.click(screen.getByRole('button', { name: '下一音' }));
    expect(onNotationCursorChange).toHaveBeenLastCalledWith({
      kind: 'jianpu',
      inputUnits: 2,
      beatIndex: 0,
      unitIndex: 2,
      noteIndex: null
    });
    expect(onNavigate).not.toHaveBeenCalled();

    const insertTarget = {
      ...selectedTarget,
      cursor: { kind: 'jianpu' as const, beatIndex: 0, unitIndex: 2, noteIndex: null }
    };
    rerenderSession(createPreviewEditSession({ song: partialBeatSong, target: insertTarget, inputMode: 'letters' }));

    await user.click(screen.getByRole('button', { name: '上一音' }));
    expect(onNotationCursorChange).toHaveBeenLastCalledWith({
      kind: 'jianpu',
      beatIndex: 0,
      unitIndex: 0,
      noteIndex: 0
    });
  });

  it('docks the iPad keyboard across the full visual viewport without a native chord input', () => {
    renderEditor({ deviceLayout: 'tablet' });
    const dialog = screen.getByRole('dialog', { name: '預覽快捷編輯' });
    expect(dialog).toHaveStyle({ left: '0px', width: '1024px' });
    expect(dialog.style.transform).toBe('');
    expect(screen.queryByRole('textbox', { name: '和弦直接輸入' })).not.toBeInTheDocument();
  });

  it('keeps all chord keys visible without showing beat numbers on the phone', () => {
    renderEditor({ deviceLayout: 'phone' });
    const dialog = screen.getByRole('dialog', { name: '預覽快捷編輯' });
    expect(dialog).toHaveAttribute('data-fixed-keyboard-height', 'adaptive');
    expect(dialog.querySelector('[data-keyboard-mode="common"]')).toHaveAttribute('data-keyboard-surface', 'system');
    expect(dialog.querySelector('[data-keyboard-mode="common"]')).toHaveClass('overflow-y-hidden');
    expect(dialog.style.maxHeight).toContain('--phone-score-half-viewport');
    expect(within(dialog).queryByRole('group', { name: '和弦拍位' })).not.toBeInTheDocument();
    expect(dialog.querySelector('[data-keyboard-beat-position]')).toHaveClass('sr-only');
    expect(dialog.querySelector('[data-keyboard-view="main"]')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /切換鍵盤模式/ })).not.toBeInTheDocument();
    const roots = dialog.querySelector('[data-chord-key-row="roots"]');
    expect(roots).toHaveAttribute('data-key-surface', 'character');
    // sus / add stay on the phone keyboard; alt / + live in the 種類 picker; % and N.C. in the rest picker.
    expect(screen.getByRole('button', {name: 'sus'})).toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'add'})).toBeInTheDocument();
    expect(screen.queryByRole('button', {name: 'alt'})).not.toBeInTheDocument();
    expect(screen.getByRole('button', {name: '更多和弦種類'})).toBeEnabled();
    expect(roots?.querySelectorAll('button')).toHaveLength(10);
    expect(roots?.querySelector('button')).toHaveClass('rounded-[12px]');
    expect(roots).toHaveTextContent('CDEFGAB♭♯m');
    expect(roots).not.toHaveTextContent('♮');
    expect(dialog.querySelector('[data-chord-key-row="suffixes"]')?.querySelectorAll('button')).toHaveLength(12);
    expect(screen.getByRole('button', { name: '加入數字 8' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'maj7' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'm7' })).not.toBeInTheDocument();
    expect(dialog.querySelector('[data-chord-key-row="modifiers"]')).toHaveAttribute('data-key-surface', 'utility');
    expect(screen.getByRole('button', { name: '上一拍' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '下一拍' })).toBeEnabled();
  });

  it('composes minor, extended and altered qualities one fragment at a time', async () => {
    const user = userEvent.setup();
    const base = createPreviewEditSession({ song, target, inputMode: 'letters' });
    const { onApplyDraft, rerenderSession } = renderEditor({ session: base, deviceLayout: 'phone' });
    const applyAndRerender = async (buttonName: string | RegExp) => {
      await user.click(screen.getByRole('button', { name: buttonName }));
      const nextSong = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
      rerenderSession({ ...base, draftSong: nextSong });
      return nextSong;
    };

    await applyAndRerender(/^C$/);
    await applyAndRerender('加入小和弦 m');
    const minorSeven = await applyAndRerender('加入數字 7');
    expect(minorSeven.sections[0].bars[0].chords[1]).toBe('Cm7');

    const secondTarget = { ...target, slotIndex: 2, anchorKey: 'song-1|section-1|bar-1|chords|2' };
    const secondBase = createPreviewEditSession({ song, target: secondTarget, inputMode: 'letters' });
    rerenderSession(secondBase);
    await user.click(screen.getByRole('button', { name: /^C$/ }));
    let nextSong = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    rerenderSession({ ...secondBase, draftSong: nextSong });
    await user.click(screen.getByRole('button', { name: '加入數字 1' }));
    nextSong = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    rerenderSession({ ...secondBase, draftSong: nextSong });
    await user.click(screen.getByRole('button', { name: '加入數字 1' }));
    nextSong = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(nextSong.sections[0].bars[0].chords[2]).toBe('C11');

    rerenderSession({ ...secondBase, draftSong: nextSong });
    await user.click(screen.getByRole('button', { name: '降記號' }));
    nextSong = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    rerenderSession({ ...secondBase, draftSong: nextSong });
    await user.click(screen.getByRole('button', { name: '加入數字 9' }));
    nextSong = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(nextSong.sections[0].bars[0].chords[2]).toBe('C11b9');
  });

  it.each([
    ['C', '加入小和弦 m', 'Cm'],
    ['C7', '加入小和弦 m', 'Cm7'],
    ['Cm7', '加入大和弦符號', 'Cmaj7'],
    ['Cmaj7', '加入小和弦 m', 'Cm7'],
    ['Cm7', '加入半減和弦符號', 'Cm7b5']
  ])('selects a quality without duplicating it: %s -> %s', async (initial, label, expected) => {
    const user = userEvent.setup();
    const source = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: [initial] }] }] };
    const base = createPreviewEditSession({ song: source, target: { ...target, slotIndex: 0 }, inputMode: 'letters' });
    const { onApplyDraft, rerenderSession } = renderEditor({ session: base, deviceLayout: 'phone' });
    for (let count = 0; count < 2; count += 1) {
      await user.click(screen.getByRole('button', { name: label }));
      const next = onApplyDraft.mock.calls.at(-1)![0] as Song;
      expect(next.sections[0].bars[0].chords[0]).toBe(expected);
      rerenderSession({ ...base, draftSong: next });
    }
  });

  it.each(['phone', 'tablet'] as const)('keeps accidentals on the %s slash bass until bass input is explicitly closed', async deviceLayout => {
    const user = userEvent.setup();
    const base = createPreviewEditSession({ song, target: { ...target, slotIndex: 0 }, inputMode: 'letters' });
    const { onApplyDraft, rerenderSession } = renderEditor({ session: base, deviceLayout });
    const bass = screen.getByRole('button', { name: '延長拍或 Slash Bass' });
    await user.click(bass);
    await user.click(screen.getByRole('button', { name: 'F' }));
    rerenderSession({ ...base, draftSong: onApplyDraft.mock.calls.at(-1)![0] as Song });
    expect(bass).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('低音輸入')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '升記號' }));
    const bassSharp = onApplyDraft.mock.calls.at(-1)![0] as Song;
    expect(bassSharp.sections[0].bars[0].chords[0]).toBe('C/F#');
    rerenderSession({ ...base, draftSong: bassSharp });
    await user.click(bass);
    await user.click(screen.getByRole('button', { name: '升記號' }));
    expect((onApplyDraft.mock.calls.at(-1)![0] as Song).sections[0].bars[0].chords[0]).toBe('C#/F#');
  });

  it.each([
    ['C', 'sus', 'Csus'], ['Csus4', 'sus', 'Csus4'],
    ['C', 'add', 'Cadd'], ['C7', 'alt', 'C7alt']
  ])('does not repeat an unfinished chord modifier: %s + %s', async (initial, label, expected) => {
    const user = userEvent.setup();
    const source = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: [initial] }] }] };
    const base = createPreviewEditSession({ song: source, target: { ...target, slotIndex: 0 }, inputMode: 'letters' });
    const { onApplyDraft, rerenderSession } = renderEditor({ session: base, deviceLayout: 'tablet' });
    for (let count = 0; count < 3; count += 1) {
      await user.click(screen.getByRole('button', { name: label }));
      const next = onApplyDraft.mock.calls.at(-1)![0] as Song;
      expect(next.sections[0].bars[0].chords[0]).toBe(expected);
      rerenderSession({ ...base, draftSong: next });
    }
  });

  it('keeps a visual flat attached to the selected root', async () => {
    const user = userEvent.setup();
    const base = createPreviewEditSession({ song, target, inputMode: 'letters' });
    const { onApplyDraft, rerenderSession } = renderEditor({ session: base, deviceLayout: 'phone' });
    await user.click(screen.getByRole('button', { name: /^C$/ }));
    const withC = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    rerenderSession({ ...base, draftSong: withC });
    await user.click(screen.getByRole('button', { name: '降記號' }));
    const withFlat = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(withFlat.sections[0].bars[0].chords[1]).toBe('Cb');
  });

  it('appends additional accidentals instead of replacing the first one', async () => {
    const user = userEvent.setup();
    const base = createPreviewEditSession({ song, target, inputMode: 'letters' });
    const { onApplyDraft, rerenderSession } = renderEditor({ session: base, deviceLayout: 'phone' });
    let currentSession = base;
    const applyAndRerender = async (buttonName: string | RegExp) => {
      await user.click(screen.getByRole('button', { name: buttonName }));
      const nextSong = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
      currentSession = { ...currentSession, draftSong: nextSong };
      rerenderSession(currentSession);
      return nextSong;
    };

    await applyAndRerender(/^E$/);
    await applyAndRerender('升記號');
    const sharpThenFlat = await applyAndRerender('降記號');
    expect(sharpThenFlat.sections[0].bars[0].chords[1]).toBe('E#b');

    const secondTarget = { ...target, slotIndex: 2, anchorKey: 'song-1|section-1|bar-1|chords|2' };
    currentSession = createPreviewEditSession({ song, target: secondTarget, inputMode: 'letters' });
    rerenderSession(currentSession);
    await applyAndRerender(/^E$/);
    await applyAndRerender('降記號');
    await applyAndRerender('升記號');
    const flatSharpFive = await applyAndRerender('加入數字 5');
    expect(flatSharpFive.sections[0].bars[0].chords[2]).toBe('Eb#5');
  });

  it('opens scrollable phone pickers inside the dock and returns to the tool key on close', async () => {
    const user = userEvent.setup();
    renderEditor({ deviceLayout: 'phone' });

    await user.click(screen.getByRole('button', { name: '選擇小節拍號' }));
    const timePicker = document.querySelector('[data-keyboard-picker="time"]');
    expect(timePicker).toHaveAttribute('data-picker-placement', 'dock');
    expect(timePicker?.querySelector('[data-picker-layout="time-grid"]')).toBeInTheDocument();
    expect(timePicker?.closest('[data-phone-note-dock]')).toBeInTheDocument();
    await waitFor(() => expect(within(timePicker as HTMLElement).getByRole('button', { name: '關閉工具' })).toBeVisible());
    expect(timePicker?.querySelectorAll('[data-time-signature-glyph]')).toHaveLength(14);
    expect(screen.getByRole('button', { name: '9/8' })).toBeInTheDocument();
    expect(document.querySelector('[data-keyboard-view="main"]')).toBeInTheDocument();

    const close = within(timePicker as HTMLElement).getByRole('button', { name: '關閉工具' });
    expect(close).toHaveAttribute('aria-keyshortcuts', 'Escape');
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: '選擇小節拍號' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: '反覆、房子與導引記號' }));
    const endingPicker = document.querySelector('[data-keyboard-picker="marks"]');
    expect(endingPicker).toHaveAttribute('data-picker-placement', 'dock');
    expect(endingPicker?.querySelector('[data-picker-layout="ending-row"]')).toBeInTheDocument();
    expect(endingPicker?.querySelector('[data-picker-arrow]')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ending 1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '清除房子記號' })).toBeInTheDocument();
    await user.click(within(endingPicker as HTMLElement).getByRole('button', { name: '關閉工具' }));
    expect(screen.getByRole('button', { name: '反覆、房子與導引記號' })).toHaveFocus();
  });

  it('keeps articulation in its own picker between rests and endings', async () => {
    const user = userEvent.setup();
    renderEditor({ deviceLayout: 'phone' });
    const restTrigger = screen.getByRole('button', { name: '休止符與整小節符號' }) as HTMLButtonElement;
    const articulationTrigger = screen.getByRole('button', { name: '選擇演奏記號' }) as HTMLButtonElement;
    const endingTrigger = screen.getByRole('button', { name: '反覆、房子與導引記號' }) as HTMLButtonElement;
    const utilityButtons = Array.from(restTrigger.parentElement?.querySelectorAll('button') ?? []);
    expect(utilityButtons.indexOf(articulationTrigger)).toBe(utilityButtons.indexOf(restTrigger) + 1);
    expect(utilityButtons.indexOf(endingTrigger)).toBe(utilityButtons.indexOf(articulationTrigger) + 1);

    await user.click(restTrigger);
    expect(screen.queryByRole('button', { name: '搶拍' })).not.toBeInTheDocument();
    await user.click(restTrigger);
    await user.click(articulationTrigger);
    expect(document.querySelector('[data-keyboard-picker="articulation"]')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '搶拍' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '拖拍' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '重音' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '延長記號' })).toBeInTheDocument();
  });

  it('deletes one character from the current chord instead of clearing it', async () => {
    const user = userEvent.setup();
    const chordSong: Song = {
      ...song,
      sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['C', 'C11', '', ''] }] }]
    };
    const chordSession = createPreviewEditSession({ song: chordSong, target, inputMode: 'letters' });
    const { onApplyDraft } = renderEditor({ session: chordSession, deviceLayout: 'phone' });
    await user.click(screen.getByRole('button', { name: '刪除上一個和弦輸入' }));
    expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0].chords[1]).toBe('C1');
  });

  it('opens notation pickers from small symbol keys and returns to the same keyboard', async () => {
    const user = userEvent.setup();
    const { onApplyDraft } = renderEditor({ deviceLayout: 'tablet' });
    await user.click(screen.getByRole('button', { name: '選擇小節線與反覆' }));
    expect(document.querySelector('[data-keyboard-picker="barline"]')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '一般小節線' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '|: Repeat Start' })).toHaveTextContent('|:');
    expect(screen.getByRole('button', { name: '|: Repeat Start' })).not.toHaveTextContent('Repeat Start');
    await user.click(screen.getByRole('button', { name: '|: Repeat Start' }));
    expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0].repeatStart).toBe(true);
    await waitFor(() => expect(document.querySelector('[data-keyboard-picker]')).not.toBeInTheDocument());
  });

  it('keeps all structure operations in one fixed picker', async () => {
    const user = userEvent.setup();
    const { onStructure } = renderEditor({ deviceLayout: 'phone', hasCopiedBar: true });
    await user.click(screen.getByRole('button', { name: '小節操作' }));
    const actions = document.querySelector('[data-structure-actions]');
    expect(actions).toBeInTheDocument();
    expect(actions?.querySelectorAll('button')).toHaveLength(8);
    expect(actions).not.toHaveClass('overflow-y-hidden');
    await user.click(within(actions as HTMLElement).getByRole('button', { name: '複製小節' }));
    expect(onStructure).toHaveBeenCalledWith('copy-bar');
    await user.click(screen.getByRole('button', { name: '小節操作' }));
    await user.click(within(document.querySelector('[data-structure-actions]') as HTMLElement).getByRole('button', { name: '貼上小節' }));
    expect(onStructure).toHaveBeenCalledWith('paste-bar-after');
    await user.click(screen.getByRole('button', { name: '小節操作' }));
    await user.click(screen.getByRole('button', { name: '拆分段落' }));
    expect(onStructure).toHaveBeenCalledWith('split-section');
  });

  it('shows direct bar copy and paste buttons on the chord keyboard', async () => {
    const user = userEvent.setup();
    const { onStructure } = renderEditor({ deviceLayout: 'phone', hasCopiedBar: true });

    await user.click(screen.getByRole('button', { name: '複製小節' }));
    expect(onStructure).toHaveBeenCalledWith('copy-bar');
    await user.click(screen.getByRole('button', { name: '貼上小節' }));
    expect(onStructure).toHaveBeenCalledWith('paste-bar-after');
  });

  it('toggles a per-bar 4/4 override off and keeps complete symbol controls', async () => {
    const user = userEvent.setup();
    const base = createPreviewEditSession({ song, target, inputMode: 'letters' });
    const { onApplyDraft, rerenderSession } = renderEditor({ session: base, deviceLayout: 'phone' });
    await user.click(screen.getByRole('button', { name: '反覆、房子與導引記號' }));
    await user.click(screen.getByRole('button', { name: '|: Repeat Start' }));
    expect((onApplyDraft.mock.calls[0][0] as Song).sections[0].bars[0].repeatStart).toBe(true);

    await user.click(screen.getByRole('button', { name: '選擇小節拍號' }));
    await user.click(screen.getByRole('button', { name: '4/4' }));
    const withOverride = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(withOverride.sections[0].bars[0].timeSignature).toBe('4/4');
    rerenderSession({ ...base, draftSong: withOverride });
    await user.click(screen.getByRole('button', { name: '選擇小節拍號' }));
    await user.click(screen.getByRole('button', { name: '4/4' }));
    const withoutOverride = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(withoutOverride.sections[0].bars[0].timeSignature).toBeUndefined();
  });

  it('shows an inherited meter without treating it as this bar override', async () => {
    const user = userEvent.setup();
    const inheritedMeterSong: Song = {
      ...song,
      sections: [{
        ...song.sections[0],
        bars: [
          { id: 'bar-1', chords: ['C'], timeSignature: '5/4' },
          { id: 'bar-2', chords: ['G'] }
        ]
      }]
    };
    const secondTarget = {
      ...target,
      barId: 'bar-2',
      slotIndex: 4,
      anchorKey: 'song-1|section-1|bar-2|chords|4'
    };
    const base = createPreviewEditSession({ song: inheritedMeterSong, target: secondTarget, inputMode: 'letters' });
    const { onApplyDraft } = renderEditor({ session: base, deviceLayout: 'phone' });

    const timeButton = screen.getByRole('button', { name: '選擇小節拍號' });
    expect(timeButton).toHaveTextContent('5/4');
    await user.click(timeButton);
    await user.click(screen.getByRole('button', { name: '5/4' }));

    const edited = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(edited.sections[0].bars[1].timeSignature).toBe('5/4');
  });

  it('allows repeat start and repeat end together without a normal-barline option', async () => {
    const user = userEvent.setup();
    const repeatSong: Song = {
      ...song,
      sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['C'], repeatStart: true }] }]
    };
    const repeatSession = createPreviewEditSession({ song: repeatSong, target, inputMode: 'letters' });
    const { onApplyDraft } = renderEditor({ session: repeatSession, deviceLayout: 'phone' });
    await user.click(screen.getByRole('button', { name: '反覆、房子與導引記號' }));
    expect(screen.queryByRole('button', { name: '一般小節線' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: ':| Repeat End' }));
    expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0]).toMatchObject({ repeatStart: true, repeatEnd: true });
  });

  it('opens numeric input from the multi-measure glyph and only enables it on beat one of an empty bar', async () => {
    const user = userEvent.setup();
    const emptySong: Song = {
      ...song,
      sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: [] }] }]
    };
    const firstBeatTarget = { ...target, slotIndex: 0, anchorKey: 'song-1|section-1|bar-1|chords|0' };
    const emptySession = createPreviewEditSession({ song: emptySong, target: firstBeatTarget, inputMode: 'letters' });
    const { onApplyDraft, rerenderSession } = renderEditor({ session: emptySession, deviceLayout: 'phone' });
    const restMenu = screen.getByRole('button', { name: '休止符與整小節符號' });
    await user.click(restMenu);

    const countInput = screen.getByRole('textbox', { name: '多小節休止數量' });
    const openCountInput = screen.getByRole('button', { name: '輸入多小節休止數量' });
    expect(countInput.closest('[data-multi-rest-control]')).not.toBeNull();
    expect(countInput).toHaveAttribute('inputmode', 'numeric');
    expect(openCountInput).toBeEnabled();
    await user.click(openCountInput);
    expect(countInput).toHaveFocus();
    await user.clear(countInput);
    await user.type(countInput, '8');
    expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0].chords).toEqual(['|8|', '', '', '']);

    const wrongBeatSession = createPreviewEditSession({ song: emptySong, target, inputMode: 'letters' });
    rerenderSession(wrongBeatSession);
    expect(restMenu).toHaveAttribute('aria-expanded', 'true');
    const blockedCount = screen.getByRole('button', { name: '輸入多小節休止數量' });
    expect(blockedCount).toBeDisabled();
    expect(blockedCount).toHaveAttribute('data-shortcut-hint', 'Alt+Shift+0');
    expect(blockedCount).not.toHaveAttribute('aria-keyshortcuts');
    // On the phone sheet the reason sits on the key itself rather than in a status line.
    expect(blockedCount).toHaveAccessibleDescription(expect.stringContaining('只能放在第一拍'));
    expect(blockedCount).toHaveTextContent('只能放在第一拍');

    const occupiedFirstBeat = createPreviewEditSession({ song, target: firstBeatTarget, inputMode: 'letters' });
    rerenderSession(occupiedFirstBeat);
    expect(restMenu).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: '輸入多小節休止數量' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '輸入多小節休止數量' })).toHaveTextContent('請先清空');
  });

  it('focuses the multi-measure rest count from its shortcut without writing a rest', async () => {
    const emptySong: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: [] }] }] };
    const session = createPreviewEditSession({ song: emptySong, target: { ...target, slotIndex: 0 }, inputMode: 'letters' });
    const { onApplyDraft } = renderEditor({ session });
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });

    expect(fireEvent.keyDown(capture, { key: '‚', code: 'Digit0', altKey: true, shiftKey: true })).toBe(false);
    await waitFor(() => expect(screen.getByRole('textbox', { name: '多小節休止數量' })).toHaveFocus());
    expect(screen.getByRole('button', { name: '輸入多小節休止數量' })).toHaveAttribute('aria-keyshortcuts', 'Alt+Shift+0');
    expect(onApplyDraft).not.toHaveBeenCalled();
  });

  it('keeps chord symbol shortcuts visible when the selected subdivision blocks them', () => {
    const cursor = { kind: 'chord', slotIndex: 1, rawChordIndex: null, editOffset: 0.25, auditionOffset: 0.25 } as const;
    const session = createPreviewEditSession({ song, target: { ...target, cursor }, inputMode: 'letters' });
    const { onApplyDraft } = renderEditor({ session });
    fireEvent.click(screen.getByRole('button', { name: '休止符與整小節符號' }));
    const picker = screen.getByRole('dialog', { name: /休止與整小節符號/ });

    for (const [label, shortcut] of [
      ['拍點斜線', '/ Alt+/'], ['重複前一小節', '%'], ['全休止', 'G Shift+W'], ['二分休止', 'H Shift+H'],
      ['四分休止', 'J Shift+Q R'],
    ]) {
      const button = within(picker).getByRole('button', { name: label });
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute('data-shortcut-hint', shortcut);
      expect(button).not.toHaveAttribute('aria-keyshortcuts');
      expect(button).toHaveAttribute('aria-description', '請先選擇正拍。');
    }
    expect(picker.querySelector('[data-chord-rest-guide]')).toHaveTextContent('請先選擇正拍。');
    expect(within(picker).queryByRole('button', { name: '八分休止' })).not.toBeInTheDocument();
    fireEvent.keyDown(within(picker).getByRole('button', { name: '補滿延拍斜線' }), { key: '/', code: 'Slash' });
    expect(onApplyDraft).not.toHaveBeenCalled();
  });

  it('uses distinct shortcuts for the current beat slash and the remaining blank beats', () => {
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['C', '', 'G', ''] }] }] };
    const session = createPreviewEditSession({ song: source, target, inputMode: 'letters' });
    const { onApplyDraft } = renderEditor({ session });
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });

    expect(fireEvent.keyDown(capture, { key: '÷', code: 'Slash', altKey: true })).toBe(false);
    expect((onApplyDraft.mock.lastCall?.[0] as Song).sections[0].bars[0].chords).toEqual(['C', '/', 'G', '']);
    fireEvent.click(screen.getByRole('button', { name: '休止符與整小節符號' }));
    const fill = screen.getByRole('button', { name: '補滿延拍斜線' });
    expect(fill).toHaveAttribute('aria-keyshortcuts', 'Alt+Shift+F');
    expect(fill).toHaveAttribute('data-shortcut-details');
    fill.focus();
    expect(fireEvent.keyDown(fill, { key: 'Ï', code: 'KeyF', altKey: true, shiftKey: true })).toBe(false);
    expect((onApplyDraft.mock.lastCall?.[0] as Song).sections[0].bars[0].chords).toEqual(['C', '/', 'G', '/']);
  });

  it.each([
    { chords: ['C', 'F', '', ''], expected: ['C', 'F', '/', '/'] },
    { chords: ['0h', '', '', ''], expected: ['0h', '', '/', '/'] },
    { chords: ['C', '', 'G', ''], expected: ['C', '', 'G', '/'], subdivisions: [{ beat: 1, offset: 0.5 as const, chord: 'D' }] },
  ])('fills empty beats without changing occupied beats in $chords', ({ chords, expected, subdivisions }) => {
    const source: Song = {
      ...song,
      sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords, chordSubdivisions: subdivisions }] }],
    };
    const session = createPreviewEditSession({ song: source, target, inputMode: 'letters' });
    const { onApplyDraft } = renderEditor({ session });
    fireEvent.click(screen.getByRole('button', { name: '休止符與整小節符號' }));
    fireEvent.click(screen.getByRole('button', { name: '補滿延拍斜線' }));

    expect(onApplyDraft).toHaveBeenCalledTimes(1);
    const bar = (onApplyDraft.mock.lastCall?.[0] as Song).sections[0].bars[0];
    expect(bar.chords).toEqual(expected);
    expect(bar.chordSubdivisions).toEqual(subdivisions);
  });

  it('disables 0h on the final beat and explains that it needs two beats', async () => {
    const user = userEvent.setup();
    const emptySong: Song = {
      ...song,
      sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['', '', '', ''] }] }]
    };
    const lastBeatTarget = { ...target, slotIndex: 3, anchorKey: 'song-1|section-1|bar-1|chords|3' };
    const { onApplyDraft } = renderEditor({
      session: createPreviewEditSession({ song: emptySong, target: lastBeatTarget, inputMode: 'letters' }),
      deviceLayout: 'phone'
    });
    await user.click(screen.getByRole('button', { name: '休止符與整小節符號' }));
    const halfRest = screen.getByRole('button', { name: '二分休止' });
    expect(halfRest).toBeDisabled();
    expect(halfRest).not.toHaveAttribute('aria-keyshortcuts');
    fireEvent.keyDown(screen.getByRole('button', { name: '四分休止' }), { key: 'H', code: 'KeyH', shiftKey: true });
    expect(onApplyDraft).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('需要連續兩拍');
  });

  it.each([
    ['Q', 1, ['C', '0', '', '']],
    ['H', 1, ['C', '0h', '', '']],
    ['W', 0, ['0w', '', '', '']],
  ] as const)('uses rhythm Shift+%s on the chord capture', (letter, slotIndex, expected) => {
    const session = createPreviewEditSession({ song, target: { ...target, slotIndex }, inputMode: 'letters' });
    const { onApplyDraft } = renderEditor({ session });
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });

    expect(fireEvent.keyDown(capture, { key: letter, code: `Key${letter}`, shiftKey: true })).toBe(false);
    expect((onApplyDraft.mock.lastCall?.[0] as Song).sections[0].bars[0].chords).toEqual(expected);
    expect(capture).toHaveFocus();
    expect(screen.getByRole('button', { name: '休止符與整小節符號' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('shows all four text positions together without nested tabs', async () => {
    const user = userEvent.setup();
    renderEditor({ deviceLayout: 'phone' });
    await user.click(screen.getByRole('button', { name: '文字欄位' }));
    expect(screen.getByRole('textbox', { name: '小節標籤' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '上方註記' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '左側文字' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '右側文字' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '上方註記' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '切換到和弦' }));
    expect(screen.getByRole('button', { name: '選擇小節拍號' })).toBeInTheDocument();
  });

  it('opens a picker as a bubble on press-and-hold and applies the choice under the finger', () => {
    vi.useFakeTimers();
    try {
      const { onApplyDraft } = renderEditor({ deviceLayout: 'phone' });
      const key = screen.getByRole('button', { name: '更多和弦種類' });
      const touch = { pointerId: 5, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1, clientX: 10, clientY: 10 };
      fireEvent.pointerDown(key, touch);
      act(() => { vi.advanceTimersByTime(400); });
      const bubble = document.querySelector('[data-preview-picker-popover]');
      expect(bubble).toHaveAttribute('data-picker-placement', 'anchored');
      const sus4 = within(bubble as HTMLElement).getByRole('button', { name: 'sus4' });
      const elementFromPoint = vi.fn(() => sus4);
      Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: elementFromPoint });
      fireEvent.pointerMove(window, { ...touch, clientX: 40, clientY: 40 });
      expect(sus4).toHaveAttribute('data-gesture-hover');
      fireEvent.pointerUp(key, { ...touch, clientX: 40, clientY: 40 });
      expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0].chords.join(' ')).toContain('sus4');
      act(() => { vi.advanceTimersByTime(400); });
      expect(screen.queryByRole('dialog', { name: '更多和弦種類' })).toBeNull();
    } finally {
      vi.useRealTimers();
      delete (document as { elementFromPoint?: unknown }).elementFromPoint;
    }
  });

  it('changes key from a picker in the phone keyboard dock instead of a floating popover', async () => {
    const user = userEvent.setup();
    const source = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['C'] }] }] };
    const { onApplyDraft } = renderEditor({ session: createPreviewEditSession({ song: source, target: { ...target, slotIndex: 0 }, inputMode: 'letters' }), deviceLayout: 'phone' });
    await user.click(screen.getByRole('button', { name: '轉調' }));
    const picker = document.querySelector('[data-keyboard-picker="key"]') as HTMLElement;
    expect(picker).toBeTruthy();
    expect(document.querySelector('.ui-anchored-panel')).toBeNull();
    await user.click(within(picker).getByRole('button', { name: 'D' }));
    expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0].keyChangeTo).toBeTruthy();
    await waitFor(() => expect(document.querySelector('[data-keyboard-picker="key"]')).toBeNull());
  });

  it('keeps sus/add on the phone keyboard, folds alt/+ into 種類 and repeats, endings and navigation into one 記號 key', async () => {
    const user = userEvent.setup();
    const source = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['C'] }] }] };
    const { onApplyDraft } = renderEditor({ session: createPreviewEditSession({ song: source, target: { ...target, slotIndex: 0 }, inputMode: 'letters' }), deviceLayout: 'phone' });
    for (const name of ['alt', 'N.C.', '選擇房子記號', '選擇導引記號', '選擇小節線與反覆']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    }
    await user.click(screen.getByRole('button', { name: 'sus' }));
    expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0].chords[0]).toBe('Csus');

    await user.click(screen.getByRole('button', { name: '更多和弦種類' }));
    const picker = document.querySelector('[data-keyboard-picker="quality"]') as HTMLElement;
    expect(within(picker).queryByRole('button', { name: '接上 sus' })).toBeNull();
    // Common qualities first; the long tail waits behind 更多.
    expect(within(picker).getByRole('button', { name: 'add9' })).toBeInTheDocument();
    expect(within(picker).queryByRole('button', { name: '7#11' })).toBeNull();
    await user.click(within(picker).getByRole('button', { name: /更多/ }));
    expect(within(picker).getByRole('button', { name: '7#11' })).toBeInTheDocument();
    await user.click(within(picker).getByRole('button', { name: '接上 alt' }));

    await user.click(screen.getByRole('button', { name: '反覆、房子與導引記號' }));
    const marks = document.querySelector('[data-keyboard-picker="marks"]') as HTMLElement;
    expect(within(marks).getByRole('button', { name: '|: Repeat Start' })).toBeInTheDocument();
    expect(within(marks).getByRole('button', { name: 'Ending 2' })).toBeInTheDocument();
    await user.click(within(marks).getByRole('button', { name: 'D.S. al Coda' }));
    expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0].rightMarker).toBe('ds-al-coda');
  });

  it('points the quick text chips at the field in focus and steps by bar', async () => {
    const user = userEvent.setup();
    const { onApplyDraft, onNavigate } = renderEditor({ deviceLayout: 'phone' });
    await user.click(screen.getByRole('button', { name: '文字欄位' }));
    expect(screen.getByRole('group', { name: '常用上方註記' })).toBeInTheDocument();

    await user.click(screen.getByRole('textbox', { name: '右側文字' }));
    const sideChips = screen.getByRole('group', { name: '常用右側文字' });
    await user.click(within(sideChips).getByRole('button', { name: 'To Coda' }));
    expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0].rightText).toBe('To Coda');

    await user.click(screen.getByRole('button', { name: '下一小節' }));
    expect(onNavigate).toHaveBeenLastCalledWith('next', undefined, { bar: true });
  });

  it('normalizes typed roots before writing the draft', () => {
    const { onApplyDraft } = renderEditor();
    fireEvent.change(screen.getByRole('textbox', { name: '和弦直接輸入' }), { target: { value: 'bb/db' } });
    const nextSong = onApplyDraft.mock.calls[0][0] as Song;
    expect(nextSong.sections[0].bars[0].chords[1]).toBe('Bb/Db');
  });

  it.each(['cadd9', 'cdim', 'gmaj7', 'csus4', 'g/B', 'c7alt'])('keeps the quality and slash intact while typing %s one character at a time', input => {
    let session = createPreviewEditSession({ song, target, inputMode: 'letters' });
    const { onApplyDraft, rerenderSession } = renderEditor({ session });
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' }) as HTMLInputElement;
    for (const char of input) {
      fireEvent.change(capture, { target: { value: capture.value + char } });
      session = applyPreviewDraft(session, onApplyDraft.mock.calls.at(-1)![0]);
      rerenderSession(session);
    }
    expect(capture.value).toBe(input[0].toUpperCase() + input.slice(1));
    expect(session.draftSong.sections[0].bars[0].chordSubdivisions ?? []).toHaveLength(0);
  });

  it('allows an unfinished flat alteration while typing a letter chord', async () => {
    const source: Song = { ...song, originalKey: 'E', currentKey: 'E', sections: [{ ...song.sections[0], bars: [{
      id: 'bar-1', chords: ['E', 'E', '', 'B']
    }] }] };
    let session = createPreviewEditSession({ song: source, target, inputMode: 'letters' });
    const { onApplyDraft, rerenderSession } = renderEditor({ session, storedKey: 'E', displayedKey: 'E' });
    const user = userEvent.setup();
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });

    for (const [key, expected] of [['6', 'E6'], ['b', 'E6b'], ['9', 'E6b9']]) {
      await user.keyboard(key);
      session = applyPreviewDraft(session, onApplyDraft.mock.lastCall![0]);
      rerenderSession(session);
      expect(capture).toHaveValue(expected);
      expect(screen.queryByText(/一個和弦/)).not.toBeInTheDocument();
    }

    const bar = session.draftSong.sections[0].bars[0];
    expect(bar.chords).toEqual(['E', 'E6b9', '', 'B']);
    expect(bar.chordSubdivisions ?? []).toHaveLength(0);
  });

  it.each([
    ['G', 'AmBmCm', 'G'],
    ['g', 'am', 'G'],
    ['g', 'ambmcm', 'G'],
    ['gmaj7', 'am', 'Gmaj7'],
    ['cadd9', 'dm', 'Cadd9']
  ])('keeps additional roots typed after %s out of the score (%s)', (primary, consecutive, expected) => {
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['C', '/', '', 'G/B'] }] }] };
    let session = createPreviewEditSession({ song: source, target: { ...target, slotIndex: 2 }, inputMode: 'letters' });
    const { onApplyDraft, rerenderSession } = renderEditor({ session });
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' }) as HTMLInputElement;
    fireEvent.change(capture, { target: { value: primary } });
    session = applyPreviewDraft(session, onApplyDraft.mock.lastCall![0]);
    rerenderSession(session);
    expect(session.draftSong.sections[0].bars[0].chords).toEqual(['C', '/', expected, 'G/B']);
    onApplyDraft.mockClear();
    for (const char of consecutive) {
      fireEvent.change(capture, { target: { value: capture.value + char } });
      expect(onApplyDraft).not.toHaveBeenCalled();
    }
    expect(capture).toHaveValue(expected + consecutive);
    expect(screen.getByText(/一個和弦/)).toBeInTheDocument();
    expect(session.draftSong.sections[0].bars[0].chordSubdivisions ?? []).toHaveLength(0);
    expect(screen.getByRole('button', { name: '拍內和弦與休止' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('keeps explicit beats, colour and unchanged mixed-format chords when applying whole-bar text in another key', () => {
    const source: Song = { ...song, currentKey: 'D', sections: [{ ...song.sections[0], bars: [{
      id: 'bar-1', chords: ['1', '', '', 'G'], chordMarks: { 3: { color: 'sky' } },
      chordSubdivisions: [{ beat: 3, offset: .75, chord: 'Bm7' }]
    }] }] };
    const session = createPreviewEditSession({ song: source, target, inputMode: 'letters' });
    const editor = renderEditor({ session, deviceLayout: 'tablet', storedKey: 'C', displayedKey: 'D' });
    const open = () => fireEvent.click(screen.getByRole('button', { name: '整小節輸入' }));
    const field = () => screen.getByRole('textbox', { name: '整小節和弦' });
    const apply = () => fireEvent.click(screen.getByRole('button', { name: '套用整小節' }));
    open();
    expect(field()).toHaveValue('D · · A');
    apply();
    expect(editor.onApplyDraft).not.toHaveBeenCalled();
    open();
    fireEvent.change(field(), { target: { value: 'D · · A7' } });
    fireEvent.keyDown(field(), { key: 'Enter', isComposing: true });
    expect(editor.onApplyDraft).not.toHaveBeenCalled();
    apply();
    expect(editor.onApplyDraft.mock.lastCall![0].sections[0].bars[0]).toEqual({
      ...source.sections[0].bars[0], chords: ['1', '', '', 'G7']
    });
  });

  it('leaves custom attack timing in place when backspacing a chord quality', async () => {
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{
      id: 'bar-1', chords: ['C', '', '', ''], chordSubdivisions: [{ beat: 0, offset: .75, chord: 'G7' }]
    }] }] };
    const firstBeat = { ...target, slotIndex: 0 };
    const session = createPreviewEditSession({ song: source, target: firstBeat, inputMode: 'letters' });
    const editor = renderEditor({ session });
    fireEvent.click(screen.getByRole('button', { name: '第 1 拍 a' }));
    editor.rerenderSession({ ...session, target: { ...firstBeat, cursor: editor.onNotationCursorChange.mock.lastCall![0] } });
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' }) as HTMLInputElement;
    expect(capture).toHaveValue('G7');
    capture.setSelectionRange(2, 2);
    await userEvent.setup().keyboard('{Backspace}');
    expect(editor.onApplyDraft.mock.lastCall![0].sections[0].bars[0]).toMatchObject({
      chords: ['C', '', '', ''],
      chordSubdivisions: [{ beat: 0, offset: .75, chord: 'G' }]
    });
  });

  it('types a slash bass on an existing late attack without moving it through the partial slash', () => {
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{
      id: 'bar-1', chords: ['C', '', '', ''], chordSubdivisions: [{ beat: 0, offset: .75, chord: 'G' }]
    }] }] };
    const firstBeat = { ...target, slotIndex: 0 };
    let session = createPreviewEditSession({ song: source, target: firstBeat, inputMode: 'letters' });
    const editor = renderEditor({ session });
    fireEvent.click(screen.getByRole('button', { name: '第 1 拍 a' }));
    session = { ...session, target: { ...firstBeat, cursor: editor.onNotationCursorChange.mock.lastCall![0] } };
    editor.rerenderSession(session);
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });
    expect(capture).toHaveValue('G');
    for (const value of ['G/', 'G/B']) {
      fireEvent.change(capture, { target: { value } });
      session = applyPreviewDraft(session, editor.onApplyDraft.mock.lastCall![0]);
      expect(session.draftSong.sections[0].bars[0].chordSubdivisions).toEqual([{ beat: 0, offset: .75, chord: value }]);
      editor.rerenderSession(session);
    }

    fireEvent.click(screen.getByRole('button', { name: '第 1 拍正拍' }));
    editor.rerenderSession({ ...session, target: { ...firstBeat, cursor: editor.onNotationCursorChange.mock.lastCall![0] } });
    expect(capture).toHaveValue('C');
    fireEvent.change(capture, { target: { value: 'Cm7' } });
    expect(editor.onApplyDraft.mock.lastCall![0].sections[0].bars[0]).toMatchObject({
      chords: ['Cm7', '', '', ''],
      chordSubdivisions: [{ beat: 0, offset: .75, chord: 'G/B' }]
    });
  });

  it('adds a downbeat alongside an existing isolated offbeat', () => {
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{
      id: 'bar-1', chords: [], chordSubdivisions: [{ beat: 0, offset: .5, chord: 'G' }]
    }] }] };
    const session = createPreviewEditSession({ song: source, target: { ...target, slotIndex: 0 }, inputMode: 'letters' });
    const editor = renderEditor({ session });
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });
    expect(capture).toHaveValue('');
    fireEvent.change(capture, { target: { value: 'Dm' } });
    expect(editor.onApplyDraft.mock.lastCall![0].sections[0].bars[0]).toMatchObject({
      chords: ['Dm', '', '', ''], chordSubdivisions: [{ beat: 0, offset: .5, chord: 'G' }]
    });
  });

  it('blocks inserting a beat when the final harmony would be lost', () => {
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{
      id: 'bar-1', chords: ['C', 'Dm', 'G', 'Am']
    }] }] };
    const session = createPreviewEditSession({ song: source, target, inputMode: 'letters' });
    const editor = renderEditor({ session });
    fireEvent.keyDown(screen.getByRole('textbox', { name: '和弦直接輸入' }), { key: ' ', shiftKey: true });
    expect(editor.onApplyDraft).not.toHaveBeenCalled();
    expect(screen.getByText(/最後一拍已有內容/)).toBeInTheDocument();
  });

  it('keeps IME preedit out of chord history and commits the final value once', () => {
    const editor = renderEditor();
    const input = screen.getByRole('textbox', { name: '和弦直接輸入' });
    fireEvent.compositionStart(input);
    fireEvent.change(input, { target: { value: 'ㄉ' } });
    expect(editor.onApplyDraft).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: 'Dm' } });
    fireEvent.compositionEnd(input, { data: 'Dm' });
    expect(editor.onApplyDraft).toHaveBeenCalledTimes(1);
    expect(editor.onApplyDraft.mock.lastCall![0].sections[0].bars[0].chords[1]).toBe('Dm');
  });

  it('types a flat degree in E from physical keys even if the browser starts an IME composition', () => {
    const source: Song = { ...song, originalKey: 'E', currentKey: 'E', sections: [{ ...song.sections[0], bars: [{
      id: 'bar-1', chords: ['1', '', '', '5']
    }] }] };
    let session = createPreviewEditSession({ song: source, target, inputMode: 'letters' });
    const { onApplyDraft, rerenderSession } = renderEditor({ session, storedKey: 'E', displayedKey: 'E', storageMode: 'nashville' });
    const input = screen.getByRole('textbox', { name: '和弦直接輸入' });

    expect(fireEvent.keyDown(input, { key: 'Process', code: 'Digit6', keyCode: 229 })).toBe(false);
    session = applyPreviewDraft(session, onApplyDraft.mock.lastCall![0]);
    rerenderSession(session);
    fireEvent.compositionStart(input);
    fireEvent.change(input, { target: { value: 'ㄊ' } });
    expect(onApplyDraft).toHaveBeenCalledTimes(1);

    expect(fireEvent.keyDown(input, { key: 'Process', code: 'KeyB', keyCode: 229, isComposing: true })).toBe(false);
    session = applyPreviewDraft(session, onApplyDraft.mock.lastCall![0]);
    rerenderSession(session);
    fireEvent.change(input, { target: { value: '特' } });
    fireEvent.compositionEnd(input, { data: '特' });
    fireEvent.input(input, { inputType: 'insertFromComposition', data: '特', target: { value: '特' } });

    expect(input).toHaveValue('6b');
    expect(session.draftSong.sections[0].bars[0].chords).toEqual(['1', '6b', '', '5']);
    expect(onApplyDraft).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(/一個和弦/)).not.toBeInTheDocument();
  });

  it('uses the selection from before the IME preedit, and leaves modified and unknown keys to the browser', () => {
    const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{
      id: 'bar-1', chords: ['C', 'D/F', '', 'G']
    }] }] };
    let session = createPreviewEditSession({ song: source, target, inputMode: 'letters' });
    const { onApplyDraft, rerenderSession } = renderEditor({ session });
    const input = screen.getByRole('textbox', { name: '和弦直接輸入' }) as HTMLInputElement;
    input.setSelectionRange(2, 3);
    fireEvent.compositionStart(input);
    fireEvent.change(input, { target: { value: 'D/ㄋ' } });
    expect(fireEvent.keyDown(input, { key: 'Process', code: 'KeyV', keyCode: 229, metaKey: true })).toBe(true);
    expect(fireEvent.keyDown(input, { key: 'Process', code: 'Unidentified', keyCode: 229 })).toBe(true);
    expect(onApplyDraft).not.toHaveBeenCalled();

    expect(fireEvent.keyDown(input, { key: 'Process', code: 'KeyA', keyCode: 229, shiftKey: true })).toBe(false);
    session = applyPreviewDraft(session, onApplyDraft.mock.lastCall![0]);
    rerenderSession(session);
    fireEvent.compositionEnd(input, { data: 'ㄇ' });
    expect(input).toHaveValue('D/A');
    expect(session.draftSong.sections[0].bars[0].chords[1]).toBe('D/A');
    expect(onApplyDraft).toHaveBeenCalledTimes(1);
  });

  it('moves between beats with plain arrows while the desktop chord capture owns focus', () => {
    const chordSong: Song = {
      ...song,
      sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['C', 'C11', '', ''] }] }]
    };
    const chordSession = createPreviewEditSession({ song: chordSong, target, inputMode: 'letters' });
    const { onNavigate, onApplyDraft } = renderEditor({ session: chordSession, deviceLayout: 'desktop' });
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' }) as HTMLInputElement;

    expect(capture.selectionStart).toBe(3);
    expect(capture.selectionEnd).toBe(3);
    expect(capture).toHaveFocus();
    expect(fireEvent.keyDown(capture, { key: 'ArrowLeft' })).toBe(false);
    expect(onNavigate).toHaveBeenNthCalledWith(1, 'previous');
    expect(fireEvent.keyDown(capture, { key: 'ArrowRight' })).toBe(false);
    expect(onNavigate).toHaveBeenNthCalledWith(2, 'next');
    expect(onNavigate).toHaveBeenCalledTimes(2);
    expect(onApplyDraft).not.toHaveBeenCalled();
    expect(capture).toHaveValue('C11');
  });

  it('leaves meta/ctrl arrows and IME arrows to native chord text input', () => {
    const { onNavigate } = renderEditor();
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });
    for (const key of ['ArrowLeft', 'ArrowRight']) {
      for (const modifier of [{ metaKey: true }, { ctrlKey: true }, { isComposing: true }]) {
        expect(fireEvent.keyDown(capture, { key, ...modifier })).toBe(true);
      }
    }
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it.each(['letters', 'nashville'] as const)('uses Tab and Shift Tab to switch chord beats in %s input without writing another chord', inputMode => {
    const { onNavigate, onApplyDraft } = renderEditor({ session: createPreviewEditSession({ song, target, inputMode }) });
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });
    expect(fireEvent.keyDown(capture, { key: 'Tab' })).toBe(false);
    expect(onNavigate).toHaveBeenNthCalledWith(1, 'next');
    expect(fireEvent.keyDown(capture, { key: 'Tab', shiftKey: true })).toBe(false);
    expect(onNavigate).toHaveBeenNthCalledWith(2, 'previous');
    expect(onNavigate).toHaveBeenCalledTimes(2);
    expect(onApplyDraft).not.toHaveBeenCalled();
  });

  it('leaves modified and IME Tab events to the browser', () => {
    const { onNavigate } = renderEditor();
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });
    for (const modifier of [{ metaKey: true }, { ctrlKey: true }, { altKey: true }, { isComposing: true }]) {
      expect(fireEvent.keyDown(capture, { key: 'Tab', ...modifier })).toBe(true);
    }
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('supports hardware Tab from the tablet chord surface while controls retain normal focus traversal', () => {
    const { onNavigate } = renderEditor({ deviceLayout: 'tablet' });
    expect(fireEvent.keyDown(document.body, { key: 'Tab' })).toBe(false);
    expect(onNavigate).toHaveBeenLastCalledWith('next');
    expect(fireEvent.keyDown(document.body, { key: 'Tab', shiftKey: true })).toBe(false);
    expect(onNavigate).toHaveBeenLastCalledWith('previous');
    onNavigate.mockClear();
    expect(fireEvent.keyDown(screen.getByRole('button', { name: '完成' }), { key: 'Tab' })).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: '文字欄位' }));
    expect(fireEvent.keyDown(screen.getByRole('textbox', { name: '上方註記' }), { key: 'Tab' })).toBe(true);
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('uses Space for beat navigation and Enter for next-bar navigation without binding Cmd Enter', () => {
    const { onNavigate, onDone, onStructure } = renderEditor();
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });

    fireEvent.keyDown(capture, { key: 'ArrowLeft', shiftKey: true });
    expect(onNavigate).toHaveBeenLastCalledWith('previous', undefined, { bar: true });
    fireEvent.keyDown(capture, { key: 'ArrowRight', shiftKey: true });
    expect(onNavigate).toHaveBeenLastCalledWith('next', undefined, { bar: true });
    fireEvent.keyDown(capture, { key: ' ' });
    expect(onNavigate).toHaveBeenLastCalledWith('next');
    fireEvent.keyDown(capture, { key: 'Enter' });
    expect(onNavigate).toHaveBeenLastCalledWith('next', undefined, { bar: true });
    fireEvent.keyDown(capture, { key: 'Enter', shiftKey: true });
    expect(onStructure).toHaveBeenCalledWith('insert-before');

    fireEvent.keyDown(capture, { key: 'Enter', metaKey: true });
    fireEvent.keyDown(capture, { key: 'Enter', ctrlKey: true });
    expect(onStructure).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('finishes preview input with Escape', () => {
    const { onDone } = renderEditor();
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });

    fireEvent.keyDown(capture, { key: 'Escape' });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('applies the shared barline shortcuts while the chord capture owns focus', () => {
    const finalSong: Song = {
      ...song,
      sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['C'], finalBar: true }] }]
    };
    const firstTarget = { ...target, slotIndex: 0, rawChordIndex: 0, anchorKey: 'song-1|section-1|bar-1|chords|0' };
    const { onApplyDraft, rerenderSession } = renderEditor({
      session: createPreviewEditSession({ song: finalSong, target: firstTarget, inputMode: 'letters' }),
      deviceLayout: 'desktop'
    });
    let capture = screen.getByRole('textbox', { name: '和弦直接輸入' });

    fireEvent.keyDown(capture, { key: '[', code: 'BracketLeft' });
    expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0].repeatStart).toBe(true);
    fireEvent.keyDown(capture, { key: ']', code: 'BracketRight' });
    expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0]).toMatchObject({ repeatEnd: true, finalBar: false });

    const repeatEndSong: Song = {
      ...song,
      sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['C'], repeatEnd: true }] }]
    };
    rerenderSession(createPreviewEditSession({ song: repeatEndSong, target: firstTarget, inputMode: 'letters' }));
    capture = screen.getByRole('textbox', { name: '和弦直接輸入' });
    fireEvent.keyDown(capture, { key: '\\', code: 'Backslash' });
    expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0]).toMatchObject({ doubleBar: true, finalBar: false, repeatEnd: false });
  });

  it('adds repeat ending numbers with Option digit shortcuts while chord editing', () => {
    const firstTarget = { ...target, slotIndex: 0, rawChordIndex: 0, anchorKey: 'song-1|section-1|bar-1|chords|0' };
    const baseSession = createPreviewEditSession({ song, target: firstTarget, inputMode: 'letters' });
    const { onApplyDraft, rerenderSession } = renderEditor({
      session: baseSession,
      deviceLayout: 'desktop'
    });
    let capture = screen.getByRole('textbox', { name: '和弦直接輸入' });

    fireEvent.keyDown(capture, { key: '¡', code: 'Digit1', altKey: true });
    const endingOneSong = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(endingOneSong.sections[0].bars[0].ending).toBe('1');

    rerenderSession(createPreviewEditSession({ song: endingOneSong, target: firstTarget, inputMode: 'letters' }));
    capture = screen.getByRole('textbox', { name: '和弦直接輸入' });
    fireEvent.keyDown(capture, { key: '™', code: 'Digit2', altKey: true });
    const endingOneTwoSong = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(endingOneTwoSong.sections[0].bars[0].ending).toBe('1,2');

    rerenderSession(createPreviewEditSession({ song: endingOneTwoSong, target: firstTarget, inputMode: 'letters' }));
    capture = screen.getByRole('textbox', { name: '和弦直接輸入' });
    fireEvent.keyDown(capture, { key: '™', code: 'Digit2', altKey: true });
    expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0].ending).toBe('1');
  });

  it('appends physical chord characters and backspaces one character on hardware layouts', () => {
    const chordSong: Song = {
      ...song,
      sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['C', 'C11', '', ''] }] }]
    };
    const chordSession = createPreviewEditSession({ song: chordSong, target, inputMode: 'letters' });
    const { onApplyDraft } = renderEditor({ session: chordSession, deviceLayout: 'tablet' });

    fireEvent.keyDown(document.body, { key: '7' });
    expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0].chords[1]).toBe('C117');
    fireEvent.keyDown(document.body, { key: 'Backspace' });
    expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0].chords[1]).toBe('C1');
  });

  it('moves back without removing the measure on Backspace when the whole bar is empty', () => {
    const emptySong: Song = {
      ...song,
      sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: [] }] }]
    };
    const { onStructure, onNavigate } = renderEditor({
      session: createPreviewEditSession({ song: emptySong, target, inputMode: 'letters' })
    });
    fireEvent.keyDown(screen.getByRole('textbox', { name: '和弦直接輸入' }), { key: 'Backspace' });
    expect(onStructure).not.toHaveBeenCalled();
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith('previous');
  });

  it('keeps Backspace navigation when the selected chord slot is empty but the bar has content', () => {
    const { onNavigate, onStructure } = renderEditor();
    fireEvent.keyDown(screen.getByRole('textbox', { name: '和弦直接輸入' }), { key: 'Backspace' });

    expect(onStructure).not.toHaveBeenCalled();
    expect(onNavigate).toHaveBeenCalledWith('previous');
  });

  it.each([
    ['chords', '和弦色'], ['rhythm', '節奏色'], ['jianpu', '簡譜色']
  ] as const)('opens the same color panel for %s on iPad', async (field, colorLabel) => {
    const user = userEvent.setup();
    const source = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['C'], rhythm: 'q q q q', riff: '1 2 3 4' }] }] };
    const session = createPreviewEditSession({ song: source, target: { ...target, field }, inputMode: 'letters' });
    const { onApplyDraft, onDone } = renderEditor({ session, deviceLayout: 'tablet' });
    await user.click(screen.getByRole('button', { name: '顏色' }));
    const panel = screen.getByRole('dialog', { name: `${colorLabel}選擇` });
    expect(within(panel).getAllByRole('button')).toHaveLength(6);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: `${colorLabel}選擇` })).not.toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: '顏色' }));
    await user.click(screen.getByRole('button', { name: `${colorLabel}: 玫瑰` }));
    expect(onApplyDraft).toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: `${colorLabel}選擇` })).not.toBeInTheDocument();
  });

  it.each(['chords', 'rhythm', 'jianpu'] as const)('keeps desktop colors visible after collapsing %s', async field => {
    const user = userEvent.setup();
    const session = createPreviewEditSession({ song, target: { ...target, field }, inputMode: 'letters' });
    renderEditor({ session });
    await user.click(screen.getByRole('button', { name: '收合鍵盤' }));
    await waitFor(() => expect(document.querySelector('[data-keyboard-surface]')).toBeNull());
    const toolbar = document.querySelector('[data-desktop-color-toolbar]') as HTMLElement;
    expect(toolbar).toBeVisible();
    expect(within(toolbar).getAllByRole('button')).toHaveLength(6);
  });

  it('names whole-bar input instead of using a more-menu ellipsis', () => {
    renderEditor({ deviceLayout: 'tablet' });
    expect(screen.getByRole('button', { name: '整小節輸入' })).toHaveTextContent('整小節');
    expect(screen.getByRole('button', { name: '整小節輸入' })).not.toHaveTextContent('•••');
  });

  it('keeps desktop chord keys in function-only mode when switching notation modes', async () => {
    const base = createPreviewEditSession({ song, target, inputMode: 'letters' });
    const { rerenderSession } = renderEditor({ session: base });
    expect(document.querySelector('[data-chord-key-row="roots"]')).toBeNull();
    rerenderSession({ ...base, notationMode: 'rhythm' });
    rerenderSession({ ...base, notationMode: 'chords' });
    expect(document.querySelector('[data-chord-key-row="roots"]')).toBeNull();
    await waitFor(() => expect(document.querySelector('[data-desktop-color-toolbar]')).toBeVisible());
  });

  it.each(['phone', 'tablet'] as const)('shows capacity feedback outside the key grid on %s', deviceLayout => {
    const source = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: [], rhythm: 'q q q' }] }] };
    const session = createPreviewEditSession({ song: source, target: { ...target, field: 'rhythm' }, inputMode: 'letters' });
    renderEditor({ session, deviceLayout });
    fireEvent.click(screen.getByRole('button', { name: '二分音符' }));
    const feedback = document.querySelector('[data-keyboard-feedback]');
    expect(feedback).toHaveTextContent('這個位置沒有足夠的節拍空間。');
    expect(document.querySelector('[data-keyboard-view="rhythm"]')).not.toContainElement(feedback as HTMLElement);
    expect(Boolean(feedback?.closest('[data-phone-note-dock]'))).toBe(deviceLayout === 'phone');
  });

  it('emphasizes delete keys consistently across all notation keyboards', () => {
    const base = createPreviewEditSession({ song, target, inputMode: 'letters' });
    const { rerenderSession } = renderEditor({ session: base, deviceLayout: 'phone' });
    expect(screen.getByRole('button', { name: '刪除上一個和弦輸入' })).toHaveAttribute('data-key-emphasis', 'delete');

    rerenderSession(createPreviewEditSession({
      song,
      target: {
        ...target,
        field: 'rhythm',
        cursor: { kind: 'rhythm', cursorUnit: 0 }
      },
      inputMode: 'letters'
    }));
    expect(screen.getByRole('button', { name: '刪除節奏事件' })).toHaveAttribute('data-key-emphasis', 'delete');
    rerenderSession(createPreviewEditSession({
      song,
      target: {
        ...target,
        field: 'jianpu',
        cursor: { kind: 'jianpu', beatIndex: 0, unitIndex: 0, noteIndex: null }
      },
      inputMode: 'letters'
    }));
    expect(screen.getByRole('button', { name: '刪除簡譜音符' })).toHaveAttribute('data-key-emphasis', 'delete');
  });

  it('keeps hardware chord typing active after a visual key takes focus', async () => {
    const user = userEvent.setup();
    const base = createPreviewEditSession({ song, target, inputMode: 'letters' });
    const { onApplyDraft, rerenderSession } = renderEditor({ session: base, deviceLayout: 'tablet' });
    const cButton = screen.getByRole('button', { name: /^C$/ });
    await user.click(cButton);
    const withC = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    rerenderSession({ ...base, draftSong: withC });

    fireEvent.keyDown(screen.getByRole('button', { name: /^C$/ }), { key: 'b' });
    const withFlat = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(withFlat.sections[0].bars[0].chords[1]).toBe('Cb');
  });

  it('keeps outside clicks from implicitly completing or cancelling', async () => {
    const user = userEvent.setup();
    const { onDone, onCancel } = renderEditor();
    await user.click(document.body);
    expect(onDone).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it.each(['desktop', 'tablet', 'phone'] as const)('handles a missing or deleted target without crashing on %s', (deviceLayout) => {
    const base = createPreviewEditSession({ song, target, inputMode: 'letters' });
    const missingDraft = { ...song, sections: [{ ...song.sections[0], bars: [] }] };
    const { rerenderSession, onDone } = renderEditor({
      session: { ...base, draftSong: missingDraft, past: [base], dirty: true },
      deviceLayout
    });
    expect(screen.queryByText('小節已刪除，可復原或完成這次編輯')).not.toBeInTheDocument();
    expect(screen.getByText('正在恢復選取位置，請重新點選小節')).toBeInTheDocument();
    const done = screen.getByRole('button', { name: '完成' });
    expect(done).toHaveAttribute('aria-keyshortcuts', 'Escape');
    fireEvent.keyDown(done, { key: 'Escape' });
    expect(onDone).toHaveBeenCalledOnce();

    rerenderSession({ ...base, draftSong: missingDraft, past: [base], dirty: true, targetStatus: 'deleted' });
    expect(screen.getByText('小節已刪除，可復原或完成這次編輯')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled();
    rerenderSession(base);
    expect(screen.queryByText('小節已刪除，可復原或完成這次編輯')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: '預覽快捷編輯' })).toHaveAttribute('data-notation-mode', 'chords');
  });
});

describe('preview pickup keyboard', () => {
  const pickupTarget = { ...target, sectionId: PICKUP_EDITOR_SECTION_ID, barId: PICKUP_EDITOR_BAR_ID,
    field: 'jianpu' as const, slotIndex: 0, cursor: { kind: 'jianpu' as const, beatIndex: 0, unitIndex: 0, noteIndex: null } };
  it.each(['desktop', 'phone'] as const)('edits a half-beat pickup on %s without exposing chords or changing regular bars', async deviceLayout => {
    const source = { ...song, pickup: { id: 'pickup', timeSignature: '1/8' } };
    const { onApplyDraft } = renderEditor({ session: createPreviewEditSession({ song: source, target: pickupTarget }), deviceLayout });
    await waitFor(() => expect(screen.getByRole('combobox', { name: '弱起長度' })).toBeVisible());
    expect(screen.queryByRole('button', { name: '切換到和弦' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '輸入簡譜 5' }));
    const changed = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(changed.pickup).toMatchObject({ id: 'pickup', timeSignature: '1/8', riff: '5_' });
    expect(changed.sections).toEqual(source.sections);
    expect(changed.timeSignature).toBe('4/4');
  });

  it('resizes and removes the pickup using preview controls', () => {
    const source = { ...song, pickup: { id: 'pickup', timeSignature: '1/4', riff: '5_6_' } };
    const { onApplyDraft } = renderEditor({ session: createPreviewEditSession({ song: source, target: pickupTarget }) });
    expect(screen.getByRole('option', { name: '0.5 拍' })).toBeDisabled();
    fireEvent.change(screen.getByRole('combobox', { name: '弱起長度' }), { target: { value: '3/8' } });
    expect(onApplyDraft.mock.calls.at(-1)?.[0].pickup).toMatchObject({ timeSignature: '3/8', riff: '5_ | 6_' });
    fireEvent.click(screen.getByRole('button', { name: '移除弱起拍' }));
    expect(onApplyDraft.mock.calls.at(-1)?.[0]).toMatchObject({ sections: source.sections, pickup: undefined });
  });

  it('continues typing, navigates, changes a selected note and deletes without looping or overwriting', async () => {
    const source = { ...song, pickup: { id: 'pickup', timeSignature: '1/4' } };
    let latest = createPreviewEditSession({ song: source, target: pickupTarget });
    let renderCount = 0;
    function Harness() {
      const [session, setSession] = useState(latest);
      latest = session;
      renderCount++;
      return <PreviewBarEditor session={session} language="zh" deviceLayout="desktop" storedKey="C" displayedKey="C" storageMode="letters"
        onApplyDraft={draft => setSession(current => applyPreviewDraft(current, draft))}
        onNotationCursorChange={cursor => setSession(current => setPreviewNotationCursor(current, cursor))}
        onNotationModeChange={vi.fn()} onInputModeChange={vi.fn()} onJianpuInputAbsoluteChange={vi.fn()}
        onNavigate={vi.fn()} onStructure={vi.fn()} onUndo={vi.fn()} onRedo={vi.fn()} onDone={vi.fn()} onCancel={vi.fn()} />;
    }
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: '切換簡譜八分音符' }));
    fireEvent.click(screen.getByRole('button', { name: '輸入簡譜 5' }));
    expect(latest.cursorByMode.jianpu).toMatchObject({ unitIndex: 2, noteIndex: null });
    fireEvent.click(screen.getByRole('button', { name: '輸入簡譜 6' }));
    expect(latest.draftSong.pickup?.riff).toBe('5_6_');
    expect(latest.cursorByMode.jianpu).toMatchObject({ unitIndex: 4, noteIndex: null });
    fireEvent.click(screen.getByRole('button', { name: '輸入簡譜 7' }));
    expect(latest.draftSong.pickup?.riff).toBe('5_6_');
    await waitFor(() => expect(screen.getByRole('status')).toBeVisible());
    fireEvent.click(screen.getByRole('button', { name: '上一音' }));
    fireEvent.click(screen.getByRole('button', { name: '輸入簡譜 2' }));
    expect(latest.draftSong.pickup?.riff).toBe('5_2_');
    fireEvent.click(screen.getByRole('button', { name: '刪除簡譜音符' }));
    expect(latest.draftSong.pickup?.riff).not.toContain('2');
    fireEvent.click(screen.getByRole('button', { name: '刪除簡譜音符' }));
    expect(latest.draftSong.pickup?.riff ?? '').not.toMatch(/[1-7]/);
    expect(latest.draftSong.sections).toEqual(source.sections);
    expect(renderCount).toBeLessThan(30);
  });
});


describe('desktop keyboard size', () => {
  const initialViewport = { width: window.innerWidth, height: window.innerHeight };
  beforeEach(() => {
    localStorage.removeItem(PREVIEW_KEYBOARD_SCALE_KEY);
    window.innerWidth = 1440; window.innerHeight = 960;
  });
  afterEach(() => {
    localStorage.removeItem(PREVIEW_KEYBOARD_SCALE_KEY);
    window.innerWidth = initialViewport.width; window.innerHeight = initialViewport.height;
  });

  it('shrinks only the keyboard, keeps the preference across bar changes and can reset it', () => {
    const callbacks = renderEditor();
    const panel = screen.getByRole('dialog', { name: '預覽快捷編輯' });
    fireEvent.click(screen.getByRole('button', { name: '縮小鍵盤' }));
    fireEvent.click(screen.getByRole('button', { name: '縮小鍵盤' }));
    expect(panel.style.transform).toBe('scale(0.8)');
    expect(JSON.parse(localStorage.getItem(PREVIEW_KEYBOARD_SCALE_KEY)!)).toEqual({ spacious: 80 });
    const nextSong = { ...song, sections: [{ ...song.sections[0], bars: [...song.sections[0].bars, { id: 'bar-2', chords: ['G'] }] }] };
    callbacks.rerenderSession(createPreviewEditSession({ song: nextSong, target: { ...target, barId: 'bar-2' }, inputMode: 'letters' }));
    expect(panel.style.transform).toBe('scale(0.8)');
    fireEvent.click(screen.getByRole('button', { name: '鍵盤大小 80%，恢復預設 100%' }));
    expect(panel.style.transform).toBe('scale(1)');
    expect(callbacks.onApplyDraft).not.toHaveBeenCalled();
  });

  it.each([['70', '縮小鍵盤'], ['120', '放大鍵盤']])('restores %s%% and disables the corresponding boundary control', (percent, label) => {
    localStorage.setItem(PREVIEW_KEYBOARD_SCALE_KEY, JSON.stringify({ spacious: Number(percent) }));
    renderEditor();
    expect(screen.getByRole('button', { name: label })).toBeDisabled();
    expect(screen.getByRole('dialog').style.transform).toBe(`scale(${Number(percent) / 100})`);
  });

  it.each(['phone', 'tablet'] as const)('keeps the %s dock at its normal size without overwriting the desktop preference', deviceLayout => {
    localStorage.setItem(PREVIEW_KEYBOARD_SCALE_KEY, JSON.stringify({ spacious: 80 }));
    renderEditor({ deviceLayout });
    expect(screen.queryByRole('group', { name: '鍵盤大小' })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog').style.transform).toBe('');
    expect(JSON.parse(localStorage.getItem(PREVIEW_KEYBOARD_SCALE_KEY)!)).toEqual({ spacious: 80 });
  });
});

it('selects a double barline before the measure without erasing its final boundary', async () => {
  const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: ['C'], repeatStart: true, finalBar: true }] }] };
  const { onApplyDraft } = renderEditor({ session: createPreviewEditSession({ song: source, target, inputMode: 'letters' }) });
  const trigger = screen.queryByRole('button', { name: '選擇小節線與反覆' });
  if (trigger) fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('button', { name: '前雙小節線 ||' }));
  expect((onApplyDraft.mock.calls.at(-1)![0] as Song).sections[0].bars[0]).toMatchObject({ doubleBarStart: true, repeatStart: false, finalBar: true });
});

it.each(['\\', '|'])('keeps the barline key indicator synchronized when cycling with %s', key => {
  let session = createPreviewEditSession({ song, target, inputMode: 'letters' });
  const { onApplyDraft, rerenderSession } = renderEditor({ session });
  for (const [state,label] of [['double-start','前雙'],['final','終止'],['off','一般'],['double','後雙']]) {
    fireEvent.keyDown(screen.getByRole('textbox',{name:'和弦直接輸入'}), {key,code:'Backslash',shiftKey:key==='|'});
    const edited = onApplyDraft.mock.calls.at(-1)![0] as Song;
    session = applyPreviewDraft(session,edited);
    rerenderSession(session);
    const button = screen.getByRole('button',{name:/切換小節線/});
    expect(button).toHaveAttribute('data-barline-cycle',state);
    expect(button).toHaveTextContent(label);
    expect(edited.sections[0].bars[0].chords).toEqual(['C']);
  }
});

it.each(['desktop', 'phone'] as const)('removes an orphaned unison mark from the chord keyboard on %s, preserving every other score field', deviceLayout => {
  const bar = { id: 'bar-1', chords: ['F', '/', '/', 'C/E'], annotation: 'Piano only',
    chordMarks: { 3: { color: 'rose' as const } }, unisonMark: { enabled: true, color: 'sky' as const } };
  const source: Song = { ...song, sections: [{ id: 'section-1', title: 'Bridge 4', bars: [bar] }] };
  const snapshot = structuredClone(source);
  const session = createPreviewEditSession({ song: source, target: { ...target, field: 'symbols' }, inputMode: 'letters' });
  const { onApplyDraft, rerenderSession } = renderEditor({ session, deviceLayout });
  fireEvent.click(screen.getByRole('button', { name: '移除齊奏標記' }));
  const nextSong = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
  expect(nextSong.sections[0].bars[0]).toEqual({ ...bar, unisonMark: undefined });
  expect(source).toEqual(snapshot);
  rerenderSession(applyPreviewDraft(session, nextSong));
  expect(screen.queryByRole('button', { name: '移除齊奏標記' })).toBeNull();
});


it.each(['phone', 'tablet', 'desktop'] as const)('moves to the previous beat when deleting an empty chord on %s', async deviceLayout => {
  const source: Song = { ...song, sections: [{ ...song.sections[0], bars: [{ id: 'bar-1', chords: [] }] }] };
  const { onNavigate, onStructure, onApplyDraft } = renderEditor({
    session: createPreviewEditSession({ song: source, target, inputMode: 'letters' }), deviceLayout
  });
  const remove = screen.getByRole('button', { name: '刪除上一個和弦輸入' });
  expect(remove).toBeEnabled();
  await userEvent.click(remove);
  expect(onNavigate).toHaveBeenCalledExactlyOnceWith('previous');
  expect(onStructure).not.toHaveBeenCalled();
  expect(onApplyDraft).not.toHaveBeenCalled();
});

it.each(['phone','tablet','desktop'] as const)('keeps one shared copy/paste/delete row when switching all three %s keyboards', deviceLayout => {
  const makeSession=(mode:'chords'|'rhythm'|'jianpu')=>createPreviewEditSession({song,target:{...target,field:mode,cursor:mode==='chords'
    ?{kind:'chord',slotIndex:1,rawChordIndex:null}:mode==='rhythm'?{kind:'rhythm',cursorUnit:0}:{kind:'jianpu',beatIndex:0,unitIndex:0,noteIndex:null}},inputMode:'letters'});
  const {rerenderSession}=renderEditor({session:makeSession('chords'),deviceLayout});
  const row=screen.getByRole('group',{name:'編輯操作'});
  for(const mode of ['chords','rhythm','jianpu'] as const){
    rerenderSession(makeSession(mode));
    expect(screen.getByRole('group',{name:'編輯操作'})).toBe(row);
    const actions = [...row.querySelectorAll<HTMLElement>('[data-keyboard-edit-action]')];
    expect(actions.map(button => button.dataset.keyboardEditAction)).toEqual(['copy', 'paste', 'delete']);
    expect(actions.map(button => button.textContent)).toEqual(['複製', '貼上', '刪除']);
    if (deviceLayout === 'phone') {
      expect(row.closest('footer')).toHaveAttribute('data-phone-key-row');
      expect(row.children[0]).toBe(actions[0]);
      expect(row.children[1]).toBe(actions[1]);
      expect(row.lastElementChild).toBe(actions[2]);
      expect(within(row).getByRole('button', {name: mode === 'chords' ? '下一拍' : '下一音'})).toBeEnabled();
    } else {
      expect(row.previousElementSibling?.tagName).toBe('HEADER');
    }
    expect(row.querySelector('[data-keyboard-edit-action="paste"]')).toBeDisabled();
    expect(document.querySelectorAll('[data-keyboard-edit-action="delete"]')).toHaveLength(1);
  }
});

describe('offbeat relocation, bidirectional beat strip, and Alt+Arrow nudging', () => {
  it('offers bidirectional move to beat 4 and swap with beat 3 when beat 3 is occupied', async () => {
    const user = userEvent.setup();
    const source: Song = {
      ...song,
      sections: [{
        id: 'section-1',
        title: 'Verse',
        bars: [{ id: 'bar-1', chords: ['C', '', 'Am', ''], chordSubdivisions: [{ beat: 2, offset: 0.5, chord: 'G' }] }]
      }]
    };
    const offbeatTarget = {
      ...target,
      slotIndex: 2,
      rawChordIndex: 2,
      cursor: { kind: 'chord' as const, slotIndex: 2, rawChordIndex: 2, editOffset: 0.5 as const, auditionOffset: 0.5 }
    };
    const { onApplyDraft, onNotationCursorChange } = renderEditor({
      session: createPreviewEditSession({ song: source, target: offbeatTarget, inputMode: 'letters' })
    });

    // Left action offers swap with occupied beat 3; right action offers move to empty beat 4
    expect(screen.getByRole('button', { name: '與第 3 拍互換' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '移到第 4 拍' }));
    const movedTo4 = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(movedTo4.sections[0].bars[0].chords).toEqual(['C', '', 'Am', 'G']);
    expect(movedTo4.sections[0].bars[0].chordSubdivisions).toBeUndefined();
    expect(onNotationCursorChange).toHaveBeenLastCalledWith(expect.objectContaining({ slotIndex: 3, editOffset: 0, auditionOffset: 0 }));

    // Clicking swap exchanges Am (beat 3) and G (3&)
    await user.click(screen.getByRole('button', { name: '與第 3 拍互換' }));
    const swapped = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(swapped.sections[0].bars[0].chords).toEqual(['C', '', 'G', '']);
    expect(swapped.sections[0].bars[0].chordSubdivisions).toEqual([{ beat: 2, offset: 0.5, chord: 'Am' }]);
  });

  it('nudges selected chord by half a beat with Alt+ArrowLeft/Right and 16th with Alt+Shift+ArrowLeft', () => {
    const source: Song = {
      ...song,
      sections: [{
        id: 'section-1',
        title: 'Verse',
        bars: [{ id: 'bar-1', chords: ['C', '', '', ''], chordSubdivisions: [{ beat: 2, offset: 0.5, chord: 'G' }] }]
      }]
    };
    let current = createPreviewEditSession({
      song: source,
      target: {
        ...target,
        slotIndex: 2,
        rawChordIndex: null,
        cursor: { kind: 'chord', slotIndex: 2, rawChordIndex: null, editOffset: 0.5, auditionOffset: 0.5 }
      },
      inputMode: 'letters'
    });
    const { onApplyDraft, rerenderSession } = renderEditor({ session: current });
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });

    fireEvent.keyDown(capture, { key: 'ArrowLeft', altKey: true });
    let nextSong = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(nextSong.sections[0].bars[0].chords).toEqual(['C', '', 'G', '']);
    expect(nextSong.sections[0].bars[0].chordSubdivisions).toBeUndefined();

    // Alt+Shift+ArrowRight from beat 3 (0) nudges to 3e (0.25)
    current = applyPreviewDraft(
      { ...current, target: { ...target, slotIndex: 2, rawChordIndex: 2, cursor: { kind: 'chord', slotIndex: 2, rawChordIndex: 2, editOffset: 0, auditionOffset: 0 } } },
      nextSong
    );
    rerenderSession(current);
    fireEvent.keyDown(capture, { key: 'ArrowRight', altKey: true, shiftKey: true });
    nextSong = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(nextSong.sections[0].bars[0].chordMarks).toEqual({ 2: { beatOffset: 0.25 } });
  });

  it('allows promoting a subdivision back to downbeat from the &+ editor', async () => {
    const user = userEvent.setup();
    const source: Song = {
      ...song,
      sections: [{
        id: 'section-1',
        title: 'Verse',
        bars: [{ id: 'bar-1', chords: ['C', '', '', ''], chordSubdivisions: [{ beat: 2, offset: 0.5, chord: 'G' }] }]
      }]
    };
    const { onApplyDraft } = renderEditor({
      session: createPreviewEditSession({ song: source, target, inputMode: 'letters' })
    });
    await user.click(screen.getByRole('button', { name: '拍內和弦與休止' }));
    const posSelect = screen.getByRole('combobox', { name: '追加和弦 1 拍位' });
    await user.selectOptions(posSelect, '2');
    const promoted = onApplyDraft.mock.calls.at(-1)?.[0] as Song;
    expect(promoted.sections[0].bars[0].chords).toEqual(['C', '', 'G', '']);
    expect(promoted.sections[0].bars[0].chordSubdivisions).toBeUndefined();
  });
});

describe('input fluency upgrades across rhythm, chords, jianpu, and text', () => {
  it('supports Chinese number rhythm entry (1/2/4/8/6), 0 rest toggle, arrows/+/- duration stepping, 3 triplet, x cross-head, and % repeat', () => {
    const rhythmSong: Song = {
      ...song,
      sections: [{
        id: 'section-1',
        title: 'Verse',
        bars: [
          { id: 'bar-0', chords: ['C'], rhythm: 'e q e q q' },
          { id: 'bar-1', chords: ['G'] }
        ]
      }]
    };
    const rhythmTarget = {
      ...target,
      field: 'rhythm' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'rhythm' as const, cursorUnit: 0 }
    };
    let current = createPreviewEditSession({ song: rhythmSong, target: rhythmTarget, inputMode: 'letters' });
    const { onApplyDraft, onNotationCursorChange, rerenderSession } = renderEditor({ session: current });

    const step = (init: KeyboardEventInit) => {
      fireEvent.keyDown(document.body, init);
      const nextSong = onApplyDraft.mock.calls.at(-1)?.[0] as Song | undefined;
      if (nextSong && nextSong !== current.draftSong) {
        const cursor = onNotationCursorChange.mock.lastCall?.[0];
        expect(cursor?.kind).toBe('rhythm');
        current = applyPreviewDraft({ ...current, cursorByMode: { ...current.cursorByMode, rhythm: cursor } }, nextSong);
        rerenderSession(current);
      }
    };

    step({ key: '8' });
    expect(current.draftSong.sections[0].bars[1].rhythm).toBe('e');
    step({ key: '0' });
    expect(current.draftSong.sections[0].bars[1].rhythm).toBe('er');
    step({ key: 'ArrowUp' });
    expect(current.draftSong.sections[0].bars[1].rhythm).toBe('qr');
    step({ key: '0' });
    expect(current.draftSong.sections[0].bars[1].rhythm).toBe('q');
    step({ key: 'x' });
    expect(current.draftSong.sections[0].bars[1].rhythm).toBe('qc');
    step({ key: '%' });
    expect(current.draftSong.sections[0].bars[1].rhythm).toBe('e q e q q');
  });

  it('returns to the same-beat downbeat when pressing Backspace on an empty offbeat, and switches modes with Alt+R/J/T', () => {
    const offbeatTarget = {
      ...target,
      slotIndex: 2,
      rawChordIndex: null,
      cursor: { kind: 'chord' as const, slotIndex: 2, rawChordIndex: null, editOffset: 0.5 as const, auditionOffset: 0.5 }
    };
    const { onNotationCursorChange, onNavigate, onNotationModeChange } = renderEditor({
      session: createPreviewEditSession({ song, target: offbeatTarget, inputMode: 'letters' })
    });
    const capture = screen.getByRole('textbox', { name: '和弦直接輸入' });
    expect(screen.getByRole('button', { name: '目前和弦' })).toHaveAttribute('aria-keyshortcuts', 'Alt+C');
    expect(screen.getByRole('button', { name: '切換到節奏' })).toHaveAttribute('aria-keyshortcuts', 'Alt+R');
    expect(screen.getByRole('button', { name: '文字欄位' })).toHaveAttribute('aria-keyshortcuts', 'Alt+T');

    fireEvent.keyDown(capture, { key: 'Backspace' });
    expect(onNotationCursorChange).toHaveBeenLastCalledWith(expect.objectContaining({ slotIndex: 2, editOffset: 0, auditionOffset: 0 }));
    expect(onNavigate).not.toHaveBeenCalled();

    fireEvent.keyDown(capture, { key: 'r', code: 'KeyR', altKey: true });
    expect(onNotationModeChange).toHaveBeenCalledWith('rhythm');
    fireEvent.keyDown(capture, { key: 'j', code: 'KeyJ', altKey: true });
    expect(onNotationModeChange).toHaveBeenCalledWith('jianpu');
  });

  it('auditions successful jianpu entries only when enabled and stops at the bar end until navigation', () => {
    const play = vi.spyOn(AuditionPiano.prototype, 'play').mockResolvedValue({ metronomeUnavailable: false });
    const draft: Song = { ...song, currentKey: 'D', sections: [{ id: 'section-1', title: 'Verse', bars: [
      { id: 'bar-1', chords: [], riff: '1 | 2 | 3' }, { id: 'bar-2', chords: [] }
    ] }] };
    const jianpuTarget = { ...target, field: 'jianpu' as const,
      cursor: { kind: 'jianpu' as const, beatIndex: 3, unitIndex: 0, noteIndex: null } };
    try {
      const { onNavigate, onNotationCursorChange } = renderEditor({
        session: createPreviewEditSession({ song: draft, target: jianpuTarget, inputMode: 'letters' })
      });
      const toggle = screen.getByRole('button', { name: '輸入簡譜時試聽' });
      expect(toggle).toHaveAttribute('aria-pressed', 'false');
      fireEvent.keyDown(document.body, { key: '5', isComposing: true });
      expect(onNotationCursorChange).not.toHaveBeenCalled();
      fireEvent.keyDown(document.body, { key: '5' });
      expect(play).not.toHaveBeenCalled();
      fireEvent.click(toggle);
      fireEvent.keyDown(document.body, { key: '5' });
      expect(play.mock.lastCall?.[0].sounds[0].notes).toEqual([69]);
      expect(onNavigate).not.toHaveBeenCalled();
      expect(onNotationCursorChange.mock.lastCall?.[0]).toMatchObject({ kind: 'jianpu', beatIndex: 3, unitIndex: 4, noteIndex: null });
      fireEvent.keyDown(document.body, { key: 'Enter' });
      expect(onNavigate).toHaveBeenCalledWith('next', undefined, { bar: true });
      fireEvent.click(toggle);
    } finally {
      play.mockRestore();
    }
  });

  it('offers quick chord suggestions, text cue chips, and Shift+ArrowUp jianpu octave stepping on the previous note', async () => {
    const user = userEvent.setup();
    const { onApplyDraft } = renderEditor({ deviceLayout: 'phone' });

    await user.click(screen.getByRole('button', { name: '建議 C/E' }));
    expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0].chords).toEqual(['C', 'C/E', '', '']);

    await user.click(screen.getByRole('button', { name: '文字欄位' }));
    await user.click(screen.getByRole('button', { name: 'Kick in' }));
    expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0].annotation).toBe('Kick in');
    await user.click(screen.getByRole('textbox', { name: '小節標籤' }));
    await user.click(screen.getByRole('button', { name: 'Pno' }));
    expect((onApplyDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0].label).toBe('Pno');

    // Jianpu Shift+ArrowUp steps the just-entered previous note octave up without backtracking
    const jianpuSong: Song = {
      ...song,
      sections: [{ id: 'section-1', title: 'Verse', bars: [{ id: 'bar-1', chords: ['C'], riff: "5'" }] }]
    };
    const jianpuTarget = {
      ...target,
      field: 'jianpu' as const,
      slotIndex: 0,
      rawChordIndex: null,
      cursor: { kind: 'jianpu' as const, beatIndex: 1, unitIndex: 0, noteIndex: null }
    };
    const { onApplyDraft: onJianpuDraft } = renderEditor({
      session: createPreviewEditSession({ song: jianpuSong, target: jianpuTarget, inputMode: 'letters' })
    });
    fireEvent.keyDown(document.body, { key: 'ArrowUp', shiftKey: true });
    expect((onJianpuDraft.mock.calls.at(-1)?.[0] as Song).sections[0].bars[0].riff).toBe("5''");
  });
});

describe('phone orientation with a keyboard up', () => {
  const setViewport = (width: number, height: number, orientation?: string) => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
    Object.defineProperty(window.screen, 'orientation', { configurable: true, value: orientation ? { type: orientation } : undefined });
    Object.defineProperty(window.screen, 'width', { configurable: true, value: 390 });
    Object.defineProperty(window.screen, 'height', { configurable: true, value: 844 });
  };
  const initial = { width: window.innerWidth, height: window.innerHeight };
  afterEach(() => {
    setViewport(initial.width, initial.height);
    Object.defineProperty(window.screen, 'width', { configurable: true, value: 0 });
    Object.defineProperty(window.screen, 'height', { configurable: true, value: 0 });
  });

  it('keeps the portrait layout when a third-party keyboard shrinks the page itself', () => {
    setViewport(390, 330, 'portrait-primary');
    renderEditor({ deviceLayout: 'phone' });
    expect(document.querySelector('[data-phone-wide]')).toBeNull();
  });

  it('still uses the side-by-side layout for a phone held sideways', () => {
    setViewport(844, 390, 'landscape-primary');
    renderEditor({ deviceLayout: 'phone' });
    expect(document.querySelector('[data-phone-wide]')).not.toBeNull();
  });
});
