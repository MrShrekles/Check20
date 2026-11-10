/* Keeps the working table in localStorage so a reload picks up where you left
   off — no rebuilding a test character every time.

   This is a convenience, not the save system: Save/Load still own real files.
   It writes the same shape `snapshot()` produces, so a restore runs through
   the same migrations a loaded file does.

   Escape hatches, because a bad autosave should never trap you:
     ?fresh  in the URL boots clean without touching what is stored
     window.gaslight.clearLocal()  from the console */

import { snapshot, applyTable } from './persistence.js';
import { autosaveKey, LEGACY_AUTOSAVE } from './session.js';
import { toast } from './dom.js';
import { publishBoard, syncing } from './sync.js';
import { publishJournal } from './journalsync.js';
import { publishMyCharacter } from './charsync.js';

const KEY = autosaveKey();

/* The table as it was when this session opened, and a copy of anything that
   could not be read. Two extra keys, one extra write per session.

   `restore()` used to respond to an unreadable table by DELETING it, on the
   reasoning that a stored table you cannot read is worse than none. That is
   wrong and it cost a narrator nineteen scenes: a parse error, a half-written
   value, a schema the reader had not caught up with — every one of those is
   recoverable, and none of them survive being thrown away. Nothing here
   deletes anything any more. */
const PREV_KEY = KEY + '.prev';
const BROKEN_KEY = KEY + '.broken';
const PERIOD_MS = 2000;      // how often a busy table is written
const IDLE_MAX_MS = 16000;   // how rarely a table nobody is touching is checked

let last = null;
let timer = null;
let warned = false;
let period = PERIOD_MS;

/* Serialising the whole table is the expensive part, and on a quiet table it
   throws the result away every time. So each unchanged check doubles the wait,
   up to a quarter of a minute, and any real change drops it straight back. */
function reschedule(ms) {
  if (ms === period && timer) return;
  period = ms;
  clearInterval(timer);
  timer = setInterval(write, period);
}

function write() {
  let data;
  try {
    data = JSON.stringify(snapshot());
  } catch (err) {
    console.warn('[gaslight] could not serialise the table:', err);
    return;
  }
  if (data === last) {
    /* Backing off is right for a table nobody is touching and wrong for one
       being watched: the same doubling that saves a pointless localStorage
       write also delays telling the room a token moved. In a room the check
       stays at two seconds, which is the ceiling on how stale anything the
       pointer-up hook misses — a keyboard delete, a card edit — can get. */
    reschedule(syncing() ? PERIOD_MS : Math.min(IDLE_MAX_MS, period * 2));
    return;
  }
  reschedule(PERIOD_MS);

  /* The table changed, which is exactly when the room wants to hear about it.
     This is the one place in the app that already knows "something is
     different", so it is the one place sync has to be wired into — rather
     than every handler remembering to say so. publishBoard debounces again on
     its own and skips a board that has not actually moved. */
  publishBoard();
  /* The party's journal entries too. Same reasoning: typing into a shared
     entry is a change only this tick notices, and the journal compares before
     it writes, so a change anywhere else on the table costs it nothing. */
  publishJournal();
  /* And a player's own wounds, armor, conditions, Mana and class resource,
     back to their cloud character and the room's summary (G2.2). Compared
     before anything is written, so the rest of the table costs nothing. */
  publishMyCharacter();
  try {
    localStorage.setItem(KEY, data);
    last = data;
  } catch (err) {
    /* Quota, private mode, blocked site data. This used to warn once to the
       console and then go quiet, which means a table that has stopped saving
       looks exactly like one that is saving fine — until a reload. */
    if (!warned) {
      warned = true;
      console.warn('[gaslight] autosave is unavailable:', err?.name || err);
      toast(err?.name === 'QuotaExceededError'
        ? 'This browser is full: the table has stopped saving. Take a map off a scene, or save to a file.'
        : 'The table has stopped saving in this browser. Save to a file to be safe.');
    }
  }
}

export function clearLocal() {
  try { localStorage.removeItem(KEY); } catch { /* nothing to do */ }
  last = null;
}

/** Restore a stored table. Returns true if one was applied. */
const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };

/* Every room starts as a fresh table (decided 2026-11-10). A first version
   of per-room tables moved the old shared table into the first room opened,
   which gave a new room the last one's scenes. That copy is taken out once,
   here; the old table itself stays where it was, as the table with no room. */
const ADOPTED_KEY = LEGACY_AUTOSAVE + '.adopted';
function undoAdoption() {
  const room = read(ADOPTED_KEY);
  if (!room) return;
  const key = `${LEGACY_AUTOSAVE}.${room}`;
  try {
    for (const k of [key, key + '.prev']) localStorage.removeItem(k);
    localStorage.removeItem(ADOPTED_KEY);
  } catch { /* private mode */ }
}

export function restore() {
  if (new URLSearchParams(location.search).has('fresh')) return false;

  undoAdoption();
  const raw = read(KEY);
  if (raw) {
    /* Before this session writes a single byte, keep the table as it arrived.
       One write, and it means a session that goes wrong can always get back to
       how it started — which is the failure the 2-second autosave otherwise
       makes permanent within two seconds. */
    put(PREV_KEY, raw);
    if (load(raw, 'the stored table')) return true;

    /* Unreadable. Kept, not deleted, so it can be looked at or salvaged. */
    put(BROKEN_KEY, raw);
    toast('Your table could not be read. Trying the previous one — nothing has been deleted.');
  }

  const prev = read(PREV_KEY);
  if (prev && prev !== raw && load(prev, 'the previous table')) {
    toast('Restored the table from when you last opened it.');
    return true;
  }

  if (raw) {
    console.warn(`[gaslight] the stored table is kept at "${BROKEN_KEY}". `
      + 'window.gaslight.recover() will try it again and print the error.');
  }
  return false;
}

function load(raw, what) {
  try {
    applyTable(JSON.parse(raw));
    last = raw;
    return true;
  } catch (err) {
    console.warn(`[gaslight] ${what} could not be restored:`, err);
    return false;
  }
}

/**
 * Try the unreadable copy again, loudly.
 *
 * For the console, after a table has failed to load: it prints the real error
 * rather than the warning, which is what says whether the file is salvageable
 * or the reader has a bug.
 */
export function recover() {
  const broken = read(BROKEN_KEY);
  if (!broken) { console.log('[gaslight] nothing unreadable is stored.'); return false; }
  console.log(`[gaslight] the unreadable table is ${(broken.length / 1024).toFixed(0)}KB.`);
  try {
    applyTable(JSON.parse(broken));
    console.log('[gaslight] it loaded this time. It will be saved again from now on.');
    return true;
  } catch (err) {
    console.error('[gaslight] and here is why it will not load:', err);
    return false;
  }
}

/** What is stored, for a narrator wondering whether anything survived. */
export function storedTables() {
  const one = (k, label) => {
    const v = read(k);
    if (!v) return null;
    let scenes = '?';
    try { scenes = (JSON.parse(v).scenes || []).length; } catch { /* unreadable */ }
    return { key: label, kb: Math.round(v.length / 1024), scenes };
  };
  return [one(KEY, 'current'), one(PREV_KEY, 'previous'), one(BROKEN_KEY, 'unreadable')]
    .filter(Boolean);
}

export function initAutosave() {
  clearInterval(timer);
  period = PERIOD_MS;
  timer = setInterval(write, period);
  // Catch the edits made in the last couple of seconds before the tab goes.
  addEventListener('beforeunload', write);
  addEventListener('visibilitychange', () => { if (document.hidden) write(); });
}
