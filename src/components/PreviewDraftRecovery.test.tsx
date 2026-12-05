import { createRef } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { applyPreviewDraft, createPreviewEditSession } from '../lib/previewEditSession';
import type { Song } from '../types';
import PreviewDraftRecovery, { type PreviewDraftRecoveryHandle } from './PreviewDraftRecovery';

const source: Song = { title: 'Rehearsal', originalKey: 'C', currentKey: 'C', timeSignature: '4/4',
  sections: [{ id: 's', title: 'Verse', bars: [{ id: 'b', chords: ['C'] }] }] };
const draft = { ...source, title: 'Rehearsal draft' };
const target = { kind: 'bar' as const, field: 'chords' as const, previewIdentity: 'entry', sectionId: 's', barId: 'b',
  slotIndex: 0, rawChordIndex: null, anchorKey: 'anchor', anchorRect: { left: 0, top: 0, width: 30, height: 30, right: 30, bottom: 30 } };
const dirty = applyPreviewDraft(createPreviewEditSession({ song: source, target, inputMode: 'letters' }), draft);
beforeEach(() => {
  localStorage.clear();
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    HTMLDialogElement.prototype.close = function () { this.open = false; };
  }
  window.matchMedia = vi.fn().mockImplementation(() => ({matches:false, addEventListener() {}, removeEventListener() {}}));
});
afterEach(() => localStorage.clear());

const panel = (scope: string, original = source, session: typeof dirty | null = null) => {
  const recoveryRef = createRef<PreviewDraftRecoveryHandle>();
  const view = render(<PreviewDraftRecovery recoveryRef={recoveryRef} scope={scope} source={original}
    identity="entry" session={session} onRestore={vi.fn()} language="zh"/>);
  return { ...view, recoveryRef };
};

it('offers export instead of restoring onto a changed source, and isolates the same song in another account', () => {
  const first = panel('account-a/library', source, dirty);
  fireEvent(window, new Event('pagehide'));
  first.unmount();
  const second = panel('account-b/library');
  expect(screen.queryByRole('dialog')).toBeNull();
  second.unmount();
  panel('account-a/library', { ...source, title: 'Remote edit' });
  expect(screen.queryByRole('button', { name: '繼續編輯' })).toBeNull();
  expect(screen.getByRole('button', { name: '下載草稿' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: '捨棄草稿' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('keeps another tab’s draft when the current editor closes during a scope switch', () => {
  const first = panel('account-a/library', source, dirty);
  const second = panel('account-a/library', source, { ...dirty, draftSong: { ...draft, title: 'Second tab' } });
  fireEvent(window, new Event('pagehide'));
  expect(localStorage.length).toBe(2);
  act(() => first.recoveryRef.current?.clearActive());
  first.unmount();
  expect(localStorage.length).toBe(1);
  second.unmount();
  panel('account-a/library');
  expect(screen.getByText(/Second tab/)).toBeInTheDocument();
});
