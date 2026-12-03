import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StoredSong } from '../types';
import {
  availableSongTitle,
  consumeLocalWorkspaceRecoveryNotice,
  loadLocalWorkspaceSnapshot,
  normalizeStoredSong,
  persistLocalWorkspaceSnapshot,
  SONG_LIBRARY_STORAGE_KEY,
  WORKSPACE_CORRUPT_SNAPSHOT_STORAGE_KEY,
  WORKSPACE_SNAPSHOT_BACKUP_STORAGE_KEY,
  WORKSPACE_SNAPSHOT_STORAGE_KEY
} from './workspace';

const makeSong = (id: string, title: string): StoredSong => ({
  id,
  title,
  originalKey: 'C',
  currentKey: 'C',
  timeSignature: '4/4',
  sections: [{ title: 'Verse', bars: [{ chords: ['C'] }] }],
  updatedAt: Date.UTC(2026, 7, 30)
});

it('uses the next available number even after 999 names are taken', () => {
  const titles = [
    { title: 'new song' },
    ...Array.from({ length: 998 }, (_, index) => ({ title: `New Song ${index + 2}` }))
  ];
  expect(availableSongTitle(titles, 'New Song')).toBe('New Song 1000');
});

describe('local workspace snapshots', () => {
  beforeEach(() => {
    window.localStorage.clear();
    consumeLocalWorkspaceRecoveryNotice();
    vi.restoreAllMocks();
  });

  it('round-trips a verified versioned snapshot', () => {
    const song = makeSong('song-1', 'First');

    const savedAt = persistLocalWorkspaceSnapshot([song], [], []);
    const storedEnvelope = JSON.parse(window.localStorage.getItem(WORKSPACE_SNAPSHOT_STORAGE_KEY) ?? '{}');
    const restored = loadLocalWorkspaceSnapshot();

    expect(storedEnvelope.version).toBe(2);
    expect(storedEnvelope.checksum).toMatch(/^[0-9a-f]{8}$/);
    expect(restored.songs).toHaveLength(1);
    expect(restored.songs[0].title).toBe('First');
    expect(restored.lastSavedAt).toBe(savedAt);
  });

  it('preserves D.C. al Fine as a structured marker through normalization and storage', () => {
    const song = makeSong('song-dc-fine', 'Return to Fine');
    song.sections[0].bars[0].rightMarker = 'dc-al-fine';

    expect(normalizeStoredSong(song, 0).sections[0].bars[0].rightMarker).toBe('dc-al-fine');
    persistLocalWorkspaceSnapshot([song], [], []);
    expect(loadLocalWorkspaceSnapshot().songs[0].sections[0].bars[0].rightMarker).toBe('dc-al-fine');
  });

  it('preserves a double barline through normalization and a saved workspace reload', () => {
    const song = makeSong('double-bar-song', 'Double barline');
    song.sections[0].bars[0].doubleBar = true;
    persistLocalWorkspaceSnapshot([song], [], []);
    expect(loadLocalWorkspaceSnapshot().songs[0].sections[0].bars[0]).toMatchObject({ doubleBar: true, finalBar: false });
  });

  it('round-trips a shared measure width and normalizes an invalid stored flag', () => {
    const song = makeSong('shared-width', 'Shared width');
    const bars = song.sections[0].bars;
    bars.push({ chords: ['F'] }, { chords: ['G'] }, { chords: ['Dm'] }, { chords: ['A/B'], sharePreviousBarWidth: true });
    const invalid = JSON.parse(JSON.stringify(song));
    invalid.sections[0].bars[4].sharePreviousBarWidth = 'true';

    expect(normalizeStoredSong(invalid, 0).sections[0].bars[4].sharePreviousBarWidth).toBeUndefined();
    persistLocalWorkspaceSnapshot([song], [], []);
    const restored = loadLocalWorkspaceSnapshot().songs[0].sections[0].bars;
    expect(restored.map(bar => bar.sharePreviousBarWidth)).toEqual([undefined, undefined, undefined, undefined, true]);
    expect(restored[4].chords).toEqual(['A/B']);
  });

  it('keeps a manual single boundary distinct from legacy false flags after reloading', () => {
    const manual = makeSong('manual-single', 'Manual single');
    manual.sections[0].bars[0].singleBar = true;
    const legacy = makeSong('legacy-single', 'Legacy');
    legacy.sections[0].bars[0].doubleBar = false;
    persistLocalWorkspaceSnapshot([manual, legacy], [], []);
    const restored = loadLocalWorkspaceSnapshot().songs;
    expect(restored[0].sections[0].bars[0].singleBar).toBe(true);
    expect(restored[1].sections[0].bars[0].singleBar).toBeUndefined();
  });

  it('keeps the previous verified snapshot and restores it when the primary is corrupt', () => {
    persistLocalWorkspaceSnapshot([makeSong('song-1', 'Previous')], [], []);
    persistLocalWorkspaceSnapshot([makeSong('song-1', 'Current')], [], []);
    expect(window.localStorage.getItem(WORKSPACE_SNAPSHOT_BACKUP_STORAGE_KEY)).not.toBeNull();

    window.localStorage.setItem(WORKSPACE_SNAPSHOT_STORAGE_KEY, '{"broken":');
    const restored = loadLocalWorkspaceSnapshot();

    expect(restored.songs[0].title).toBe('Previous');
    expect(consumeLocalWorkspaceRecoveryNotice()).toBe('recovered-backup');
    expect(window.localStorage.getItem(WORKSPACE_CORRUPT_SNAPSHOT_STORAGE_KEY)).toContain('{\\"broken\\":');
  });

  it('throws instead of reporting success when the primary write fails', () => {
    persistLocalWorkspaceSnapshot([makeSong('song-1', 'Safe')], [], []);
    const originalSetItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (key, value) {
      if (key === WORKSPACE_SNAPSHOT_STORAGE_KEY) {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      }
      return originalSetItem.call(this, key, value);
    });

    expect(() => persistLocalWorkspaceSnapshot([makeSong('song-1', 'Lost')], [], [])).toThrow(
      'Unable to save the local workspace.'
    );

    vi.restoreAllMocks();
    expect(loadLocalWorkspaceSnapshot().songs[0].title).toBe('Safe');
  });

  it('falls back to valid legacy data without deleting a corrupt primary', () => {
    window.localStorage.setItem(WORKSPACE_SNAPSHOT_STORAGE_KEY, 'not-json');
    window.localStorage.setItem(SONG_LIBRARY_STORAGE_KEY, JSON.stringify([makeSong('legacy-song', 'Legacy')]));

    const restored = loadLocalWorkspaceSnapshot();

    expect(restored.songs[0].title).toBe('Legacy');
    expect(consumeLocalWorkspaceRecoveryNotice()).toBe('recovered-legacy');
    expect(window.localStorage.getItem(WORKSPACE_CORRUPT_SNAPSHOT_STORAGE_KEY)).toContain('not-json');
  });

  it('retains corrupt legacy content and surfaces an unrecoverable notice', () => {
    window.localStorage.setItem(SONG_LIBRARY_STORAGE_KEY, '[invalid');

    const restored = loadLocalWorkspaceSnapshot();

    expect(restored.songs).toEqual([]);
    expect(window.localStorage.getItem(SONG_LIBRARY_STORAGE_KEY)).toBe('[invalid');
    expect(window.localStorage.getItem(WORKSPACE_CORRUPT_SNAPSHOT_STORAGE_KEY)).toContain('[invalid');
    expect(consumeLocalWorkspaceRecoveryNotice()).toBe('corrupt-unrecoverable');
  });
});

it('preserves a leading double barline through normalization and saved workspace reload', () => {
  const song = makeSong('front-boundary', 'Front boundary');
  song.sections[0].bars[0].doubleBarStart = true;
  expect(normalizeStoredSong(song, 0).sections[0].bars[0].doubleBarStart).toBe(true);
  persistLocalWorkspaceSnapshot([song], [], []);
  expect(loadLocalWorkspaceSnapshot().songs[0].sections[0].bars[0].doubleBarStart).toBe(true);
});
