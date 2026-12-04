import { act, renderHook, waitFor } from '@testing-library/react';
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useTeamWorkspaceDraft } from './useTeamWorkspaceDraft';
import { readTeamDraft, writeTeamDraft } from '../lib/teamDrafts';
import { readTeamSaveDiagnostics } from '../lib/teamSaveDiagnostics';

const base = { songs: [], setlists: [], projects: [] };
const edited = { ...base, projects: [{ id: 'p', name: 'Draft', createdAt: 1, updatedAt: 2 }] };
const options = { userId: 'u', libraryId: 't', enabled: true, loading: false, dirty: false, workspace: base, baseline: base };

describe('team draft lifecycle', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.stubGlobal('indexedDB', new IDBFactory());
  });

  it('saves edits even with cloud autosave unavailable and offers them after remount', async () => {
    const first = renderHook(() => useTeamWorkspaceDraft({ ...options, dirty: true, workspace: edited }));
    await waitFor(async () => expect((await readTeamDraft('u', 't'))?.workspace).toEqual(edited));
    first.unmount();
    const second = renderHook(() => useTeamWorkspaceDraft(options));
    await waitFor(() => expect(second.result.current.pending?.workspace).toEqual(edited));
  });

  it('waits for recovery before writing an initially dirty render or pagehide', async () => {
    await writeTeamDraft('u', 't', edited, base);
    const hook = renderHook(() => useTeamWorkspaceDraft({ ...options, dirty: true }));
    expect(hook.result.current.ready).toBe(false);
    expect(hook.result.current.checkpoint('u', 't')).toBeNull();
    act(() => window.dispatchEvent(new Event('pagehide')));
    await waitFor(() => expect(hook.result.current.pending?.workspace).toEqual(edited));
    expect(hook.result.current.checkpoint('u', 't')).toBeNull();
    act(() => window.dispatchEvent(new Event('pagehide')));
    expect((await readTeamDraft('u', 't'))?.workspace).toEqual(edited);
  });

  it('does not write a team snapshot into another account during a loading transition', async () => {
    const hook = renderHook((props) => useTeamWorkspaceDraft(props), { initialProps: { ...options, dirty: true, workspace: edited } });
    const checkpoint = hook.result.current.checkpoint;
    hook.rerender({ ...options, userId: 'other', loading: true, dirty: true, workspace: edited });
    expect(checkpoint('u', 't')).toBeNull();
    expect(checkpoint('other', 't')).toBeNull();
    act(() => window.dispatchEvent(new Event('pagehide')));
    expect(await readTeamDraft('other', 't')).toBeNull();
    expect(hook.result.current.pending).toBeNull();
  });

  it('recovers from a transient write failure on reconnect without user intervention', async () => {
    const fail = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => { throw new DOMException('Full', 'QuotaExceededError'); });
    const hook = renderHook(() => useTeamWorkspaceDraft({ ...options, dirty: true, workspace: edited }));
    await waitFor(() => expect(hook.result.current.error).not.toBeNull());
    expect(hook.result.current.status).toBe('failed');
    fail.mockRestore();
    act(() => window.dispatchEvent(new Event('online')));
    await waitFor(() => expect(hook.result.current.error).toBeNull());
    expect((await readTeamDraft('u', 't'))?.workspace).toEqual(edited);
    expect(hook.result.current.pending).toBeNull();
  });

  it('records each device backup failure episode once and distinguishes it from a cloud failure', async () => {
    const fail = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => { throw new DOMException('private value', 'QuotaExceededError'); });
    const hook = renderHook((props) => useTeamWorkspaceDraft(props), { initialProps: { ...options, dirty: true, workspace: edited } });
    await waitFor(() => expect(hook.result.current.status).toBe('failed'));
    const first = readTeamSaveDiagnostics('u', 't');
    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({ operation: 'backup-draft', reason: 'device-full' });
    const next = { ...edited, projects: [{ ...edited.projects[0], name: 'Changed' }] };
    hook.rerender({ ...options, dirty: true, workspace: next });
    await waitFor(() => expect(hook.result.current.status).toBe('failed'));
    expect(readTeamSaveDiagnostics('u', 't')).toEqual(first);
    fail.mockRestore();
    act(() => window.dispatchEvent(new Event('online')));
    await waitFor(() => expect(hook.result.current.status).toBe('saved'));
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => { throw new DOMException('private value', 'SecurityError'); });
    hook.rerender({ ...options, dirty: true, workspace: edited });
    await waitFor(() => expect(hook.result.current.status).toBe('failed'));
    const records = readTeamSaveDiagnostics('u', 't');
    expect(records).toHaveLength(2);
    expect(records[0]).toMatchObject({ operation: 'backup-draft', reason: 'device-unavailable' });
    expect(JSON.stringify(records)).not.toContain('private value');
  });

  it('automatically retries a failed write without a reconnect or another edit', async () => {
    const fail = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => { throw new Error('Temporary failure'); });
    const hook = renderHook(() => useTeamWorkspaceDraft({ ...options, dirty: true, workspace: edited }));
    await waitFor(() => expect(hook.result.current.error).not.toBeNull());
    fail.mockRestore();
    await waitFor(() => expect(hook.result.current.error).toBeNull(), { timeout: 7000 });
    expect((await readTeamDraft('u', 't'))?.workspace).toEqual(edited);
    expect(hook.result.current.pending).toBeNull();
  }, 10000);

  it('clears the local failure warning once the workspace is saved to the cloud', async () => {
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => { throw new DOMException('Full', 'QuotaExceededError'); });
    const hook = renderHook((props) => useTeamWorkspaceDraft(props), { initialProps: { ...options, dirty: true, workspace: edited } });
    await waitFor(() => expect(hook.result.current.error).not.toBeNull());
    hook.rerender({ ...options, dirty: false, workspace: edited, baseline: edited });
    await waitFor(() => expect(hook.result.current.error).toBeNull());
  });

  it('retries failed reads on reconnect without treating its subsequent edits as recovery', async () => {
    const failure = vi.spyOn(IDBFactory.prototype, 'open').mockImplementation(() => { throw new Error('Unavailable'); });
    const hook = renderHook(() => useTeamWorkspaceDraft({ ...options, dirty: true, workspace: edited }));
    await waitFor(() => expect(hook.result.current.error).not.toBeNull());
    expect(hook.result.current.ready).toBe(false);
    failure.mockRestore();
    act(() => window.dispatchEvent(new Event('online')));
    await waitFor(() => expect(hook.result.current.ready).toBe(true));
    await waitFor(async () => expect((await readTeamDraft('u', 't'))?.workspace).toEqual(edited));
    expect(hook.result.current.pending).toBeNull();
    expect(hook.result.current.error).toBeNull();
  });

  it('only confirms the latest edit in the active team after its transaction commits', async () => {
    const hook = renderHook((props) => useTeamWorkspaceDraft(props), { initialProps: options });
    await waitFor(() => expect(hook.result.current.status).toBe('idle'));
    const firstEdit = { ...options, dirty: true, workspace: edited };
    hook.rerender(firstEdit);
    expect(hook.result.current.status).toBe('saving');
    await waitFor(() => expect(hook.result.current.status).toBe('saved'));
    const latestEdit = { ...edited, projects: [{ ...edited.projects[0], name: 'Latest' }] };
    hook.rerender({ ...firstEdit, workspace: latestEdit });
    expect(hook.result.current.status).toBe('saving');
    await act(async () => { await hook.result.current.backupForCloudSave('u', 't', edited, edited, true); });
    expect(hook.result.current.status).toBe('saved');
    expect((await readTeamDraft('u', 't'))?.workspace).toEqual(latestEdit);
    hook.rerender({ ...options, libraryId: 'other', loading: true });
    expect(hook.result.current.status).toBe('checking');
    hook.rerender({ ...options, libraryId: 'other' });
    await waitFor(() => expect(hook.result.current.status).toBe('idle'));
  });

  it('resumes backup after restoring a pending draft', async () => {
    await writeTeamDraft('u', 't', edited, base);
    const hook = renderHook((props) => useTeamWorkspaceDraft(props), { initialProps: options });
    await waitFor(() => expect(hook.result.current.pending).not.toBeNull());
    act(() => hook.result.current.restored());
    hook.rerender({ ...options, dirty: true, workspace: edited });
    await waitFor(() => expect(hook.result.current.pending).toBeNull());
    expect((await readTeamDraft('u', 't'))?.workspace).toEqual(edited);
  });
});
