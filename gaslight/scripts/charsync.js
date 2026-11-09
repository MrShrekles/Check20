/* A player's character at the table is their cloud character (D5, G2.2).

   Before this, the table read the phone's save out of localStorage, which
   only works when the phone and the table are the same browser — at most
   tables they are not — and nothing the player did at the table ever went
   back. Now, in player mode and signed in:

     load     users/{uid}/characters/{id}, through the one shape (G0.3), with
              a listener, so a change made on the phone arrives here
     write    when wounds, armour, conditions, Mana or the class resource
              change here, those and only those are patched onto the latest
              cloud copy, a few seconds after the last change
     summary  rooms/{CODE}/players/{uid}, the line the room's party list
              reads, written only when what it says has changed

   ── Which character ───────────────────────────────────────────────────────

   The phone writes the id of the character it is playing into its
   `players/{uid}` summary (`charId`). The table reads that first; failing it,
   the id the phone left on this device; failing that, the most recently saved
   character in the account.

   ── Why only the vitals go back ──────────────────────────────────────────

   The table's copy can be minutes old. Writing it back whole would undo
   whatever the player did on the phone meanwhile — a step bought, a note
   written. The things a table changes in play are few, so those are copied
   onto the newest cloud copy (which the listener keeps here, at no extra
   read) and the rest of the character is left as the phone last wrote it.

   ── What it costs ────────────────────────────────────────────────────────

   On arrival: one read for the summary, one for the character (or one per
   saved character if neither id is known), and one summary write. In play:
   one character write and at most one summary write per burst of changes,
   since both are debounced together and the summary is fingerprinted the way
   the phone's heartbeat is. One read per change the phone makes. Idle: a
   summary write every five minutes to say "still here", as the phone does.

   Signed out, offline, or with no cloud character, nothing here runs and the
   table plays on its own copy, as it always has. */

import { state } from './state.js';
import { session, isPlayerMode, PLAYER_CHAR_ID } from './session.js';
import { fromActiveSheet, loadInto } from './character.js';
import { stepsOf, classFeaturesOf, ensureFeatureData } from './features.js';
import { renameTokensEverywhere } from './order.js';
import {
  toCanonical, copyVitals, vitalsPrint, cloudRecord, playerSummary,
} from '../../scripts/check20/shape.js';
import { sheetPublisher } from '../../scripts/check20/sheetview.js';

const arc = () => window.__arc;
const DEBOUNCE_MS = 3000;
const LIVENESS_MS = 5 * 60 * 1000;
/* Who wrote a cloud copy: this page, this load. Not this device — the phone
   and the table can be open in the same browser and must hear each other. */
const WRITER = `table-${Math.random().toString(36).slice(2, 10)}`;

let charId = null;
let latest = null;          // the newest cloud copy, canonical
let unsub = null;
let lastVitals = '';         // what the cloud copy's vitals were last seen or sent as
let lastSummary = '';
let lastSummaryAt = 0;
let timer = null;
let onLoaded = () => { };
let beat = null;

/** main.js redraws what shows the character when a cloud copy lands. */
export const setCharLoadedHook = fn => { onLoaded = fn; };

const mine = () => state.chars.find(c => c.id === PLAYER_CHAR_ID) || null;
const shapeData = () => ({ stepsOf, classFeatures: classFeaturesOf });
const usable = () => isPlayerMode() && !!arc()?.db && !!arc()?.uid && !!arc()?.isSignedIn?.();

/** Find the character this player is playing, load it, and follow it. */
export async function startCharSync() {
  if (!usable() || unsub) return;
  const a = arc();
  // Exact step keys need the class data; it is fetched once either way.
  await ensureFeatureData().catch(() => { });
  /* The autosave tick only calls in when the table changed. A player who sits
     and watches still has to say they are here, like the phone's heartbeat. */
  beat ||= setInterval(() => publishMyCharacter(), 60 * 1000);
  charId = await whichCharacter(a);
  if (!charId) { publishMyCharacter({ force: true }); return; }
  unsub = a.onSnapshot(a.doc(a.db, 'users', a.uid, 'characters', charId), snap => {
    if (snap.metadata?.hasPendingWrites || !snap.exists()) return;
    const d = snap.data() || {};
    let parsed = null;
    try { parsed = JSON.parse(d.data || 'null'); } catch { parsed = null; }
    const canon = toCanonical(parsed, shapeData());
    if (!canon) return;
    latest = canon;
    if (d.device === WRITER) return;   // our own write, already applied here
    apply(canon);
  }, err => console.warn('[gaslight] your character could not be followed:', err));
}

/* The read-only copy the Narrator can open: written only when it changed, ten
   seconds after the last change, and once on the first look in a room. */
let sheetPub = null;
let sheetRoom = '';
function publishSheetCopy(ch) {
  const a = arc();
  const room = session.room;
  if (!room) return;
  if (!sheetPub || sheetRoom !== room) {
    sheetRoom = room;
    sheetPub = sheetPublisher({
      write: snap => a.setDoc(a.doc(a.db, 'rooms', room, 'sheets', a.uid), { ...snap, updatedAt: a.serverTimestamp() }),
    });
    sheetPub.publishNow(ch);
    return;
  }
  sheetPub.note(ch);
}

export function stopCharSync() {
  sheetPub?.reset(); sheetPub = null;
  unsub?.();
  unsub = null; latest = null; charId = null;
  clearTimeout(timer);
  clearInterval(beat); beat = null;
}

async function whichCharacter(a) {
  try {
    const p = await a.getDoc(a.doc(a.db, 'rooms', session.room, 'players', a.uid));
    const id = p.exists() ? p.data()?.charId : null;
    if (typeof id === 'string' && id) return id;
  } catch { /* fall through */ }
  try {
    const here = localStorage.getItem('arc-active-save-id');
    if (here) return here;
  } catch { /* private mode */ }
  try {
    const all = await a.getDocs(a.collection(a.db, 'users', a.uid, 'characters'));
    let best = null;
    for (const d of all.docs) if (!best || (d.data()?.savedAt || 0) > (best.data()?.savedAt || 0)) best = d;
    return best ? best.id : null;
  } catch (err) {
    console.warn('[gaslight] could not list your characters:', err);
    return null;
  }
}

/* A cloud copy arrived. */
function apply(canon) {
  const prev = mine();
  const next = fromActiveSheet(canon, { id: PLAYER_CHAR_ID, ...shapeData() });
  if (!next) return;
  // Vitals changed here and not yet sent are newer than the copy that came in.
  const pending = !!prev && !!lastVitals && vitalsPrint(prev) !== lastVitals;
  if (pending) copyVitals(prev, next);
  const ch = loadInto(prev, next);
  const i = state.chars.findIndex(c => c.id === PLAYER_CHAR_ID);
  if (i >= 0) state.chars[i] = ch; else state.chars.unshift(ch);
  if (!pending) lastVitals = vitalsPrint(ch);
  renameTokensEverywhere(state, PLAYER_CHAR_ID, ch.name);
  onLoaded(ch);
  publishMyCharacter();   // the summary, if the phone's change moved it
}

/**
 * Called on every autosave tick that saw the table change. Cheap when nothing
 * about this player's character did: one string compare.
 */
export function publishMyCharacter({ force = false } = {}) {
  if (!usable()) return;
  const ch = mine();
  if (!ch || ch.draft) return;
  try { publishSheetCopy(ch); } catch (err) { console.warn('[gaslight] sheet copy:', err); }
  const vitalsMoved = latest && vitalsPrint(ch) !== lastVitals;
  const due = Date.now() - lastSummaryAt >= LIVENESS_MS;
  const summaryMoved = summaryPrint(ch) !== lastSummary;
  if (!force && !vitalsMoved && !summaryMoved && !due) return;
  clearTimeout(timer);
  timer = setTimeout(() => { timer = null; flush(force); }, force ? 0 : DEBOUNCE_MS);
}

const summaryPrint = ch => JSON.stringify(playerSummary(ch, { charId: charId || '' }));

async function flush(force) {
  const a = arc();
  const ch = mine();
  if (!usable() || !ch) return;

  const vitals = vitalsPrint(ch);
  if (latest && charId && vitals !== lastVitals) {
    const patched = copyVitals(ch, toCanonical(latest));
    const rec = cloudRecord(patched, { savedAt: Date.now(), device: WRITER });
    try {
      await a.setDoc(a.doc(a.db, 'users', a.uid, 'characters', charId), { ...rec, updatedAt: a.serverTimestamp() });
      latest = patched;
      lastVitals = vitals;
    } catch (err) {
      // Offline is the usual reason; the next change tries again.
      console.warn('[gaslight] your character could not be saved to your account:', err?.code || err);
    }
  }

  const print = summaryPrint(ch);
  const due = Date.now() - lastSummaryAt >= LIVENESS_MS;
  if (!force && print === lastSummary && !due) return;
  try {
    await a.setDoc(a.doc(a.db, 'rooms', session.room, 'players', a.uid), {
      ...JSON.parse(print), updatedAt: a.serverTimestamp(),
    }, { merge: true });
    lastSummary = print;
    lastSummaryAt = Date.now();
  } catch (err) {
    console.warn('[gaslight] the room could not be told how you are:', err?.code || err);
  }
}
