/* A player's character at the table is their cloud character (D5), and it is
   live both ways (one-sheet stage S2).

   In player mode and signed in:

     load     users/{uid}/characters/{id}, through the one shape (G0.3), with
              a listener, so a change made on the phone arrives here within a
              second or two
     write    any change made here (inventory, colours, features, bio, notes,
              not only vitals), merged onto the newest cloud copy unit by unit
              and written 1.5 seconds after the last change
     summary  rooms/{CODE}/players/{uid}, the line the room's party list
              reads, written only when what it says has changed

   ── Merging ───────────────────────────────────────────────────────────────

   scripts/check20/charmerge.js. Each change made here is stamped with its
   time, per unit (res/hp/current, notes, equipment, one feature's edits...),
   when the autosave tick notices it. A copy arriving from the phone is merged
   unit by unit: the newer stamp wins, so the phone's note and the table's
   wound both survive. A write sends the merge of this table's copy and the
   newest cloud copy, never this copy alone.

   `base` is the copy this table last settled on: after loading a cloud copy
   (and the table's own reconcile), and after each tick. Only a difference
   from it is an edit. What the table works out for itself (the maxima, armor
   bonuses) is never an edit, so the two apps cannot ping-pong over a number
   they compute differently.

   Edits made while this was not running (signed out, offline from the start)
   carry no stamps. On the next load they lose to the cloud copy where the two
   differ, and are kept where the cloud copy has never had the field.

   ── Which character ───────────────────────────────────────────────────────

   The phone writes the id of the character it is playing into its
   `players/{uid}` summary (`charId`). The table reads that first; failing it,
   the id the phone left on this device; failing that, the most recently saved
   character in the account. Bio's "Your account" block lists the account's
   characters and switches between them. A character made here, with none in
   the account to follow, is created in the account on its first save.

   ── What it costs ────────────────────────────────────────────────────────

   On arrival: one read for the summary, one for the character (or one per
   saved character if neither id is known), and one summary write. In play:
   one character write per burst of changes made here, one read per change
   the phone makes, and a summary write only when it moved. Idle: a summary
   write every five minutes to say "still here", as the phone does.

   Signed out, offline, or with no account, nothing here runs and the table
   plays on its own copy, as it always has. */

import { state } from './state.js';
import { session, isPlayerMode, PLAYER_CHAR_ID } from './session.js';
import { fromActiveSheet } from './character.js';
import { stepsOf, classFeaturesOf, ensureFeatureData } from './features.js';
import { renameTokensEverywhere } from './order.js';
import { toCanonical, cloudRecord, playerSummary } from '../../scripts/check20/shape.js';
import { stampChanges, mergeChars, withoutLocal, sameUnits } from '../../scripts/check20/charmerge.js';
import { sheetPublisher, sheetDataFrom } from '../../scripts/check20/sheetview.js';
import { get as dataFile } from './data.js';

const arc = () => window.__arc;
const DEBOUNCE_MS = 1500;
const LIVENESS_MS = 5 * 60 * 1000;
/* Who wrote a cloud copy: this page, this load. Not this device — the phone
   and the table can be open in the same browser and must hear each other. */
const WRITER = `table-${Math.random().toString(36).slice(2, 10)}`;

let charId = null;
let looked = false;         // whichCharacter has answered (so "none" is known)
let creating = false;
let failed = false;         // the listener was given an error and will not recover itself
let fresh = false;          // the next copy replaces this character outright
let latest = null;          // the newest cloud copy, canonical
let base = null;            // the copy this table last settled on, canonical
let dirty = false;          // stamped edits not yet written
let unsub = null;
let lastSummary = '';
let lastSummaryAt = 0;
let timer = null;
let onLoaded = () => { };
let onStatus = () => { };
let beat = null;

/** main.js redraws what shows the character when a cloud copy lands. */
export const setCharLoadedHook = fn => { onLoaded = fn; };
/** Bio's account block redraws when the link to the account changes. */
export const setCharStatusHook = fn => { onStatus = fn; };

const mine = () => state.chars.find(c => c.id === PLAYER_CHAR_ID) || null;
const shapeData = () => ({ stepsOf, classFeatures: classFeaturesOf });
const usable = () => isPlayerMode() && !!arc()?.db && !!arc()?.uid && !!arc()?.isSignedIn?.();
const charDoc = id => { const a = arc(); return a.doc(a.db, 'users', a.uid, 'characters', id); };

/** What Bio's account block shows. */
export function charSyncStatus() {
  if (!usable()) return { usable: false };
  return { usable: true, charId, looked, creating, name: mine()?.name || '' };
}

/** Find the character this player is playing, load it, and follow it. */
export async function startCharSync() {
  if (!usable() || unsub || looked) return;
  const a = arc();
  // Exact step keys need the class data; it is fetched once either way.
  await ensureFeatureData().catch(() => { });
  /* The autosave tick only calls in when the table changed. A player who sits
     and watches still has to say they are here, like the phone's heartbeat. */
  beat ||= setInterval(() => publishMyCharacter(), 60 * 1000);
  charId = await whichCharacter(a);
  looked = true;
  onStatus();
  if (!charId) { publishMyCharacter({ force: true }); return; }
  follow();
}

function follow() {
  unsub?.();
  failed = false;
  unsub = arc().onSnapshot(charDoc(charId), snap => {
    if (snap.metadata?.hasPendingWrites || !snap.exists()) return;
    const d = snap.data() || {};
    let parsed = null;
    try { parsed = JSON.parse(d.data || 'null'); } catch { parsed = null; }
    const remote = toCanonical(parsed, shapeData());
    if (!remote) return;
    latest = remote;
    if (d.device === WRITER) return;   // our own write, already applied here
    received(remote);
  }, err => { console.warn('[gaslight] your character could not be followed:', err); failed = true; });
}

/**
 * The room link is back (the browser's online event): follow the character
 * again if the listener died, and send what is waiting once: the character,
 * the summary and the Narrator's read-only copy.
 */
export function resumeMyCharacter() {
  if (!usable() || !looked) return;
  if (failed && charId) follow();
  sheetPub?.reset();
  publishMyCharacter({ force: true });
}

/* A copy from the phone (or another table) arrived. */
function received(remote) {
  const ch = mine();
  if (fresh || !ch) { fresh = false; apply(remote); return; }
  if (ch.draft) return;                // never under someone mid-way through the creator
  noteLocalEdits();                    // anything changed here, stamped first
  const m = mergeChars(toCanonical(ch), remote);
  if (m.tookRemote.length || !base) apply(m.merged);
  if (m.keptLocal.length) { dirty = true; schedule(); }
}

/* Stamp what changed here since the table last settled. Cheap when nothing
   did: one canonical copy and a compare. */
function noteLocalEdits() {
  const ch = mine();
  if (!ch || ch.draft || !base) return;
  const cur = toCanonical(ch);
  const changed = stampChanges(base, cur);
  if (changed.length) { ch.stamps = { ...cur.stamps }; dirty = true; }
  base = cur;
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
      data: () => sheetDataFrom(dataFile),
    });
    sheetPub.publishNow(ch);
    return;
  }
  sheetPub.note(ch);
}

export function stopCharSync() {
  sheetPub?.reset(); sheetPub = null;
  unsub?.();
  unsub = null; latest = null; base = null; charId = null; looked = false; dirty = false;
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
  const all = await listMyCharacters();
  return all.length ? all[0].id : null;
}

/** The account's characters, newest first: [{ id, name, classKey, savedAt }]. */
export async function listMyCharacters() {
  if (!usable()) return [];
  const a = arc();
  try {
    const all = await a.getDocs(a.collection(a.db, 'users', a.uid, 'characters'));
    return all.docs.map(d => ({
      id: d.id, name: d.data()?.name || 'Unnamed', classKey: d.data()?.classKey || '',
      savedAt: Number(d.data()?.savedAt) || 0,
    })).sort((x, y) => y.savedAt - x.savedAt);
  } catch (err) {
    console.warn('[gaslight] could not list your characters:', err);
    return [];
  }
}

/** Play another of the account's characters. This table's copy is replaced. */
export function switchCharacter(id) {
  if (!usable() || !id || id === charId) return;
  clearTimeout(timer); timer = null;
  charId = id; latest = null; base = null; dirty = false; fresh = true;
  looked = true;
  follow();
  onStatus();
  publishMyCharacter({ force: true });   // the summary's charId, for the phone
}

/* A character made here, with no account copy to follow: put it in the
   account under a new id, the way the phone names its saves. */
async function createInCloud() {
  const ch = mine();
  if (!usable() || creating || charId || !ch || ch.draft) return;
  creating = true;
  onStatus();
  const id = `save_${Date.now()}`;
  try {
    const canon = toCanonical(ch);
    stampChanges(null, canon);
    const rec = cloudRecord(withoutLocal(canon), { savedAt: Date.now(), device: WRITER });
    await arc().setDoc(charDoc(id), { ...rec, updatedAt: arc().serverTimestamp() });
    charId = id;
    latest = canon;
    base = toCanonical(ch);
    follow();
    publishMyCharacter({ force: true });
  } catch (err) {
    console.warn('[gaslight] your character could not be added to your account:', err?.code || err);
  } finally {
    creating = false;
    onStatus();
  }
}

/** Bio's "Save to my account", for when the automatic create has not run. */
export const saveToAccount = () => createInCloud();

/* A cloud copy (or the merge of one) becomes this table's character. */
function apply(canon) {
  const prev = mine();
  const next = fromActiveSheet(canon, { id: PLAYER_CHAR_ID, ...shapeData() });
  if (!next) return;
  /* Nothing that syncs changed once the table has normalised it (an item's
     id, say): keep the newer stamps, skip the redraw. */
  if (prev && base && sameUnits(toCanonical(next), base)) {
    prev.stamps = next.stamps ? { ...next.stamps } : prev.stamps;
    base = toCanonical(prev);
    return;
  }
  let ch = next;
  if (prev) {
    // The token colour and whether the card is open are this table's.
    next.color = prev.color || next.color;
    if (prev.open !== undefined) next.open = prev.open;
    /* In place, not replaced: a field the player is typing in still holds
       this object, and its change handler must land on the live character. */
    for (const k of Object.keys(prev)) delete prev[k];
    Object.assign(prev, next);
    ch = prev;
  } else {
    state.chars.unshift(next);
  }
  base = toCanonical(ch);              // settled: what the table holds after its own reconcile
  renameTokensEverywhere(state, PLAYER_CHAR_ID, ch.name);
  onLoaded(ch);
  onStatus();
  publishMyCharacter();   // the summary, if the phone's change moved it
}

/**
 * Called on every autosave tick that saw the table change. Cheap when nothing
 * about this player's character did.
 */
export function publishMyCharacter({ force = false } = {}) {
  if (!usable()) return;
  const ch = mine();
  if (!ch || ch.draft) return;
  try { publishSheetCopy(ch); } catch (err) { console.warn('[gaslight] sheet copy:', err); }
  noteLocalEdits();
  if (looked && !charId) { createInCloud(); return; }
  const due = Date.now() - lastSummaryAt >= LIVENESS_MS;
  const summaryMoved = summaryPrint(ch) !== lastSummary;
  if (!force && !dirty && !summaryMoved && !due) return;
  schedule(force);
}

function schedule(now = false) {
  clearTimeout(timer);
  timer = setTimeout(() => { timer = null; flush(now); }, now ? 0 : DEBOUNCE_MS);
}

const summaryPrint = ch => JSON.stringify(playerSummary(ch, { charId: charId || '', player: arc()?.user?.displayName || '' }));

async function flush(force) {
  const a = arc();
  const ch = mine();
  if (!usable() || !ch) return;

  noteLocalEdits();
  if (dirty && charId) {
    const m = mergeChars(toCanonical(ch), latest);
    const rec = cloudRecord(withoutLocal(m.merged), { savedAt: Date.now(), device: WRITER });
    try {
      await a.setDoc(charDoc(charId), { ...rec, updatedAt: a.serverTimestamp() });
      latest = m.merged;
      dirty = false;
      // The newest copy had something this table had not heard yet.
      if (m.tookRemote.length) apply(m.merged);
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
