// Keep large workspace snapshots outside Web Storage's small string quota.
const DATABASE = 'chordmaster-workspaces';
const STORE = 'snapshots';

const openDatabase = (): Promise<IDBDatabase> => new Promise((resolve, reject) => {
  const request = window.indexedDB.open(DATABASE, 1);
  let expired = false;
  const timeout = window.setTimeout(() => {
    expired = true;
    reject(new Error('Local workspace storage is temporarily unavailable.'));
  }, 3000);
  request.onupgradeneeded = () => request.result.createObjectStore(STORE);
  request.onerror = () => { clearTimeout(timeout); reject(request.error); };
  request.onsuccess = () => {
    clearTimeout(timeout);
    if (expired) { request.result.close(); return; }
    request.result.onversionchange = () => request.result.close();
    resolve(request.result);
  };
});

export const readWorkspaceDatabase = async (): Promise<{ current: unknown; previous: unknown }> => {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readonly');
      const store = transaction.objectStore(STORE);
      const current = store.get('current');
      const previous = store.get('previous');
      transaction.oncomplete = () => resolve({ current: current.result, previous: previous.result });
      transaction.onabort = () => reject(transaction.error);
    });
  } finally { db.close(); }
};

export const writeWorkspaceDatabase = async (
  serialized: string,
  isValid: (raw: unknown) => boolean,
  legacySnapshot: string | null
) => {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      // Rotation and replacement commit together. Failure leaves both old copies intact.
      const transaction = db.transaction(STORE, 'readwrite');
      const store = transaction.objectStore(STORE);
      let failure: unknown;
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(failure ?? transaction.error ?? new Error('Local workspace write failed.'));
      const current = store.get('current');
      current.onsuccess = () => {
        try {
          if (isValid(current.result)) store.put(current.result, 'previous');
          else {
            if (current.result !== undefined) store.put(current.result, 'corrupt');
            if (isValid(legacySnapshot)) store.put(legacySnapshot, 'previous');
          }
          store.put(serialized, 'current');
          const verification = store.get('current');
          verification.onsuccess = () => {
            if (verification.result !== serialized || !isValid(verification.result)) {
              failure = new Error('Local workspace verification failed.');
              transaction.abort();
            }
          };
        } catch (error) {
          failure = error;
          transaction.abort();
        }
      };
    });
  } finally { db.close(); }
};

/** Server-backed caches have their own account/library keys, separate from drafts. */
export const readWorkspaceCache = async (key: string): Promise<unknown> => {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readonly');
      const request = transaction.objectStore(STORE).get(key);
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally { db.close(); }
};

export const writeWorkspaceCache = async (key: string, value: string | null) => {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readwrite');
      const store = transaction.objectStore(STORE);
      if (value === null) store.delete(key);
      else store.put(value, key);
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
  } finally { db.close(); }
};

/** Atomic read/compare/write for an explicit local score reconciliation. */
export const mutateWorkspaceDatabase = async (
  mutate: (current: unknown) => { serialized: string; backupKey: string; backup: string }
): Promise<void> => {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readwrite');
      const store = transaction.objectStore(STORE);
      let failure: unknown;
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(failure ?? transaction.error ?? new Error('Local score sync failed.'));
      const request = store.get('current');
      request.onsuccess = () => {
        try {
          const next = mutate(request.result);
          store.put(request.result, 'previous');
          store.put(next.backup, next.backupKey);
          store.put(next.serialized, 'current');
          const verify = store.get('current'), backup = store.get(next.backupKey);
          backup.onsuccess = () => {
            if (verify.result !== next.serialized || backup.result !== next.backup) {
              failure = new Error('Local score sync verification failed.');
              transaction.abort();
            }
          };
        } catch (error) { failure = error; transaction.abort(); }
      };
    });
  } finally { db.close(); }
};

/** Compare, change and verify a single durable record under one cross-tab lock. */
export const updateWorkspaceRecord = async (
  key: string, update: (current: string | null) => string | null
): Promise<string | null> => {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readwrite');
      const store = transaction.objectStore(STORE);
      let failure: unknown;
      let next: string | null;
      transaction.oncomplete = () => resolve(next);
      transaction.onabort = () => reject(failure ?? transaction.error ?? new Error('Local record write failed.'));
      const request = store.get(key);
      request.onsuccess = () => {
        try {
          const current: unknown = request.result;
          if (current !== undefined && typeof current !== 'string') throw new Error('Invalid local record.');
          const previous = typeof current === 'string' ? current : null;
          next = update(previous);
          if (next === previous) return;
          if (next === null) store.delete(key);
          else store.put(next, key);
          const verify = store.get(key);
          verify.onsuccess = () => {
            if (verify.result !== (next ?? undefined)) {
              failure = new Error('Local record verification failed.');
              transaction.abort();
            }
          };
        } catch (error) {
          failure = error;
          transaction.abort();
        }
      };
    });
  } finally { db.close(); }
};

export async function hasWorkspaceRecord(key: string) {
  const db = await openDatabase();
  try {
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const request = tx.objectStore(STORE).getKey(key);
      tx.oncomplete = () => resolve(request.result !== undefined);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
