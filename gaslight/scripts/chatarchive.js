/* The full chat log, kept apart from the table (ruled 2026-11-15, R12).

   The screen shows the last few hundred messages and `state.chat` holds no
   more than that: a campaign's worth of cards in memory, in the autosave and
   in the DOM is weight nobody is looking at. What scrolls off the top is not
   thrown away. It is moved here, into this browser's IndexedDB, and Settings
   can hand the whole log back as a text file.

   One store, keyed by a running number, each line tagged with the table it
   came from: the room code, or 'local' for a table that is in no room. Its
   own database, so it shares no quota or version with the battlemaps
   (mapstore.js) and none with the autosave.

   Everything here fails soft. A browser with no IndexedDB, or one in private
   mode, keeps no archive: the messages still leave the screen, and the
   download gives what is still on it. */

const DB_NAME = 'gaslight-chatlog';
const STORE = 'lines';
const VERSION = 1;

let dbPromise = null;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(new Error('This browser has no IndexedDB.'));
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const s = db.createObjectStore(STORE, { autoIncrement: true });
        s.createIndex('table', 'table');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('The chat log store could not be opened.'));
    req.onblocked = () => reject(new Error('Another tab is holding the chat log store open.'));
  }).catch(err => { dbPromise = null; throw err; });
  return dbPromise;
}

export const tableKey = room => String(room || '').trim() || 'local';

/** Put messages away, oldest first. Resolves to how many were kept (0 on any failure). */
export async function archiveLines(room, messages = []) {
  const list = (messages || []).filter(Boolean);
  if (!list.length) return 0;
  try {
    const db = await open();
    const table = tableKey(room);
    return await new Promise((resolve, reject) => {
      const t = db.transaction(STORE, 'readwrite');
      const s = t.objectStore(STORE);
      for (const m of list) s.add({ table, m });
      t.oncomplete = () => resolve(list.length);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  } catch {
    return 0;
  }
}

/** Every archived message of a table, oldest first. [] on any failure. */
export async function archivedLines(room) {
  try {
    const db = await open();
    return await new Promise((resolve, reject) => {
      const t = db.transaction(STORE, 'readonly');
      const req = t.objectStore(STORE).index('table').getAll(tableKey(room));
      t.oncomplete = () => resolve((req.result || []).map(r => r.m).filter(Boolean));
      t.onerror = () => reject(t.error);
    });
  } catch {
    return [];
  }
}

/** Forget a table's archive. True when it was cleared. */
export async function clearArchive(room) {
  try {
    const db = await open();
    const table = tableKey(room);
    return await new Promise((resolve, reject) => {
      const t = db.transaction(STORE, 'readwrite');
      const req = t.objectStore(STORE).index('table').openCursor(table);
      req.onsuccess = () => { const c = req.result; if (c) { c.delete(); c.continue(); } };
      t.oncomplete = () => resolve(true);
      t.onerror = () => reject(t.error);
    });
  } catch {
    return false;
  }
}
