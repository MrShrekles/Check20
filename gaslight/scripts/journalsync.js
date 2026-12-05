/* The party's journal entries, shared with the room.

     rooms/{CODE}/journal/{entryId}   one party entry, and everybody's notes on it

   The narrator writes the entry. Each player writes their own notes on it and
   nothing else, by field path, so two players cannot overwrite each other —
   journalshare.js has the shape and why. firestore.rules says the same thing
   for the server.

   Only entries shared with the party or with one player ever leave the
   narrator's browser. A player's listener asks only for the party's and their
   own (batch 6), which is also what the rules let them read. Turning one back
   deletes its room document, after the narrator's journal has kept a
   copy of the notes players wrote on it, so taking a handout back does not
   lose what the table made of it.

   A player's list is read from here and not saved into their own table: the
   narrator's entry is the narrator's, and a copy in a player's save would be
   a copy nobody can take back. Offline, a player sees only their own journal.

   Cost: one listener per screen. A narrator's change to a shared entry is one
   write and one read per player; a player's note is one write and one read
   per screen. Typing does not write per keystroke — the autosave notices a
   change and this waits until the typing stops. */

import { state } from './state.js';
import { session, isPlayerMode } from './session.js';
import {
  planJournal, roomEntry, flattenNotes, cleanNote, entryPayload,
  fingerprint, isShared, showDue, playerJournalQuery, writeNotes, postThread, unpostThread,
  readTombs, addTomb, dropTomb, tombKey, threadLines, mergeThread,
} from './journalshare.js';
import { isWhisper, whisperReplies } from '../../scripts/check20/safety.js';
import { makeLine } from '../../scripts/check20/journalthread.js';
import { toast } from './dom.js';

const arc = () => window.__arc;
const ready = () => !!(arc()?.db && arc()?.uid && session.room);
const myUid = () => arc()?.uid || '';

/* Long enough that a narrator typing a paragraph into a shared entry sends it
   once, after they stop, rather than every two seconds while they type. */
const JOURNAL_MS = 2500;

let unsub = null;
let primed = false;            // the first snapshot has landed
let failed = false;            // the listener was given an error and will not recover itself
let heard = false;             // a snapshot from the server, not the local cache, has landed
let timer = null;
let flushing = false;
const remote = new Map();      // id -> the room document's data
const shown = new Map();       // player: id -> the entry their journal lists
const sent = new Map();        // narrator: id -> fingerprint of what went up
const gone = new Set();        // narrator: ids deleted here, to take out of the room
let othersSeen = '';           // narrator: everyone else's notes, last painted
const replies = new Map();     // narrator: whisper id -> replies heard so far (S20)
const popped = new Map();      // player: id -> the last Show popped up for it

let onChange = () => { };
/** journal.js points this at its own render. A hook, so this sits below it. */
export const setJournalHook = fn => { onChange = fn; };

export const journalSyncing = () => !!unsub;

/** A player's view of the room's entries, in the narrator's order. */
export const roomEntries = () => [...shown.values()].sort((a, b) => a.order - b.order);

/** Everyone else's notes on one of the narrator's party entries. */
export const roomNotesFor = id => flattenNotes(remote.get(id)?.notes, { skipUid: myUid() });

/** The room's thread on one entry, everyone's lines, oldest first (batch 7). */
export const roomThreadFor = id => threadLines(remote.get(id)?.thread);

/** Is this entry in the room yet, so a line posted on it has somewhere to go? */
export const inRoom = id => remote.has(id);

/* ---- the narrator's deletions, kept across a reload (batch 7) ----

   An entry deleted while the table is offline comes out of the room when it
   is back. `gone` alone is memory, so a reload in between used to forget it;
   the ids now wait in this browser, per room (journalroom.js has the shape). */

function storedTombs() {
  const key = tombKey(session.room);
  if (!key) return [];
  try { return readTombs(localStorage.getItem(key)); } catch { return []; }
}

function storeTombs(list) {
  const key = tombKey(session.room);
  if (!key) return;
  try {
    if (list.length) localStorage.setItem(key, JSON.stringify(list));
    else localStorage.removeItem(key);
  } catch { /* storage blocked: memory still has them for this session */ }
}

/* What other people have written, as one string — so the narrator's journal
   repaints when a player adds a note, and not when the narrator's own write
   comes back, which would pull the field out from under their typing. */
function othersPrint() {
  const me = myUid();
  const out = [];
  for (const [id, d] of remote) {
    const others = Object.entries(d?.notes || {}).filter(([uid]) => uid !== me);
    // The thread too (batch 7): a player's line repaints the Narrator's card.
    const talk = Object.entries(d?.thread || {}).filter(([uid]) => uid !== me);
    if (others.length || talk.length) out.push([id, others, talk]);
  }
  return JSON.stringify(out);
}

function apply(snap) {
  const player = isPlayerMode();
  if (!snap.metadata?.fromCache) heard = true;
  for (const ch of snap.docChanges()) {
    const id = ch.doc.id;
    if (ch.type === 'removed') {
      remote.delete(id);
      shown.delete(id);
      continue;
    }
    const data = ch.doc.data() || {};
    remote.set(id, data);
    if (!player && isWhisper(data)) {
      const r = whisperReplies(data, myUid());
      const before = replies.get(id);
      replies.set(id, r.at);
      if (primed && before !== undefined && r.at > before) toast(`${r.who} answered your whisper`);
    }
    if (player) {
      shown.set(id, roomEntry(id, data, shown.get(id)));
      popIfShown(id, data);
    }
  }

  if (player) { primed = true; onChange(); return; }

  const first = !primed;
  primed = true;
  /* The first snapshot says what the room already holds, which is what the
     narrator's plan compares against. Publish once now: an entry taken back
     while offline comes out of the room, and nothing up to date is rewritten. */
  if (first) publishJournal({ now: true });
  const print = othersPrint();
  if (print !== othersSeen) { othersSeen = print; onChange(); }
}

/* A Show to this player: the entry pops up in the handout popup the phones
   and the table already share (chat-cards.js). Party Shows travel on the room
   document like any handout; this is the one only this player can read. */
function popIfShown(id, data) {
  const { key, pop } = showDue(id, data, { seen: popped.get(id) || '', first: !primed });
  popped.set(id, key);
  if (!pop) return;
  // A whisper (S20) says so, and can be answered on its thread.
  const opts = isWhisper(data) ? {
    kicker: 'Whisper',
    reply: text => addThreadLine(id, makeLine(text, {
      id: crypto.randomUUID(), who: document.getElementById('speaker')?.value || 'Player', at: Date.now(),
    })),
  } : {};
  globalThis.openHandoutPopup?.(String(data.title || ''), String(data.body || ''), opts);
}

export function startJournalSync() {
  stopJournalSync();
  if (!ready()) return false;
  const a = arc();
  const all = a.collection(a.db, 'rooms', session.room, 'journal');
  /* The narrator reads the whole collection. A player asks for the party's
     entries and their own, by value, so the query is one the per-player rules
     can allow (B6-rules-proposal.md); a document from before batch 6 has no
     visibility and reaches them once the narrator's table has rewritten it.
     The player's query is the Companion's too (scripts/check20/journalroom.js). */
  const q = isPlayerMode() ? playerJournalQuery(a, session.room, myUid()) : all;
  // Deletions this browser made while away from this room, still owed to it.
  if (!isPlayerMode()) for (const id of storedTombs()) gone.add(id);
  failed = false;
  unsub = a.onSnapshot(q, apply, err => {
    console.warn('[gaslight] journal listener:', err);
    failed = true;
  });
  return true;
}

/**
 * The room link is back (the browser's online event): listen again if the
 * listener died, and send what the plan says is owed. Entries sent before the
 * drop are already in Firestore's own queue and are not written twice.
 */
export function resumeJournal() {
  if (!unsub || !ready()) return;
  if (failed) { startJournalSync(); return; }   // the first snapshot publishes
  publishJournal({ now: true });
}

export function stopJournalSync() {
  try { unsub?.(); } catch { /* already gone */ }
  unsub = null;
  primed = false;
  heard = false;
  clearTimeout(timer);
  remote.clear();
  shown.clear();
  sent.clear();
  popped.clear();
  replies.clear();
  othersSeen = '';
  onChange();
}

/* ---- narrator: publishing ---- */

/**
 * Something in the journal may have changed; send what did, shortly.
 *
 * Cheap to call often — the autosave calls it every time the table changes —
 * because the plan compares fingerprints and a journal that has not moved
 * costs nothing.
 */
export function publishJournal({ now = false } = {}) {
  if (isPlayerMode() || !unsub || !ready()) return;
  clearTimeout(timer);
  if (now) return void flush();
  timer = setTimeout(flush, JOURNAL_MS);
}

async function flush() {
  /* Until the room has said what it holds, every entry would look new and be
     written again. The first snapshot calls this itself. */
  if (!primed || isPlayerMode() || !ready()) return;
  if (flushing) { timer = setTimeout(flush, JOURNAL_MS); return; }
  flushing = true;
  const a = arc();
  const uid = a.uid;
  try {
    const { writes, deletes } = planJournal(state.journal, { remote, sent, gone, uid });
    for (const w of writes) {
      sent.set(w.id, w.fp);
      try {
        /* Merged, never replaced: a replace would wipe every player's notes
           off the entry each time the narrator fixed a word. The narrator's
           payload names only their own key inside `notes`. */
        await a.setDoc(a.doc(a.db, 'rooms', session.room, 'journal', w.id),
          { ...w.payload, by: uid, at: Date.now() }, { merge: true });
      } catch (err) {
        console.warn('[gaslight] could not share a journal entry:', err);
        sent.delete(w.id);   // try again next time
      }
    }
    for (const id of deletes) {
      /* Taken back while offline, the click could not keep the players' notes
         because the room had not been heard from. Keep them now, before the
         document they live in goes. */
      const j = state.journal.find(x => x.id === id);
      if (j) { foldRoomNotes(j); foldRoomThread(j); }
      try {
        await a.deleteDoc(a.doc(a.db, 'rooms', session.room, 'journal', id));
        sent.delete(id);
        gone.delete(id);
        storeTombs(dropTomb(storedTombs(), id));
      } catch (err) {
        console.warn('[gaslight] could not take a journal entry back:', err);
      }
    }
    /* A deletion the room no longer holds is owed nothing: it never got
       there, or another tab took it out. */
    if (heard) {
      // Only on the server's word: an offline snapshot can be empty because it knows nothing yet.
      const owed = storedTombs();
      const left = owed.filter(id => remote.has(id) || sent.has(id));
      if (left.length !== owed.length) storeTombs(left);
    }
  } finally {
    flushing = false;
  }
}

/**
 * Show: the Narrator pops a shared entry up for whoever it is shared with.
 *
 * The entry goes up with a fresh `shownAt`, whole and merged, so a Show
 * pressed the moment after sharing does not wait for the publish timer or
 * land on a document that is not there yet. Readers pop it up when the stamp
 * is new (popIfShown). Used for an entry shared with one player; a party
 * Show goes through the room's handout popup, which the phones read today.
 */
export async function showEntry(j) {
  if (isPlayerMode() || !ready() || !j?.id || !isShared(j)) return false;
  const a = arc();
  const uid = a.uid;
  const { writes } = planJournal(state.journal, { uid });
  const w = writes.find(x => x.id === j.id);
  const payload = w ? w.payload : entryPayload(j, 0, uid);
  try {
    await a.setDoc(a.doc(a.db, 'rooms', session.room, 'journal', j.id),
      { ...payload, by: uid, at: Date.now(), shownAt: a.serverTimestamp() }, { merge: true });
    sent.set(j.id, fingerprint(payload));
    return true;
  } catch (err) {
    console.warn('[gaslight] could not show a journal entry:', err);
    return false;
  }
}

/** An entry was deleted here. If the room has it, it comes out. */
export function forgetEntry(id) {
  if (!id) return;
  gone.add(id);
  // Kept in this browser too, so a reload before the room hears of it does not forget it.
  if (!isPlayerMode()) storeTombs(addTomb(storedTombs(), id));
  publishJournal({ now: true });
}

/**
 * Before an entry goes back to being the narrator's: keep what players wrote.
 *
 * The room document is about to be deleted, and with it every note under it.
 * The narrator's own journal takes a copy, so the table's notes survive the
 * handout being taken back, and come back with it if it is shared again.
 */
export function foldRoomNotes(j) {
  const theirs = roomNotesFor(j.id);
  if (!theirs.length) return 0;
  const have = new Set((j.notes ||= []).map(n => n.id));
  let added = 0;
  for (const n of theirs) {
    if (have.has(n.id)) continue;
    const { remote: _r, ...note } = n;
    j.notes.push(note);
    added++;
  }
  return added;
}

/**
 * Before an entry goes back to being the narrator's: keep the thread too.
 *
 * Same reason as the notes. The lines are kept on the narrator's entry as
 * `thread` (each with its writer's uid) and shown with the room's when the
 * entry is shared again; they are not sent back up, since they are other
 * people's words and only the writer may file a line under their key.
 */
export function foldRoomThread(j) {
  const room = roomThreadFor(j.id);
  if (!room.length) return 0;
  const before = (j.thread || []).length;
  j.thread = mergeThread(j.thread, room);
  return j.thread.length - before;
}

/* ---- the thread on a room entry (batch 7) ---- */

const myLines = id => remote.get(id)?.thread?.[myUid()] || [];

/** Post a line under this screen's own uid. The narrator and players alike. */
export async function addThreadLine(id, line) {
  if (!ready() || !remote.has(id) || !line) return false;
  try {
    await postThread(arc(), session.room, id, myUid(), myLines(id), line);
    return true;
  } catch (err) {
    console.warn('[gaslight] could not post to the thread:', err);
    return false;
  }
}

/** Take a line off. A player takes only their own; the narrator anyone's. */
export async function removeThreadLine(id, uid, lineId) {
  if (!ready() || !remote.has(id) || !uid) return false;
  if (isPlayerMode() && uid !== myUid()) return false;
  try {
    await unpostThread(arc(), session.room, id, uid, remote.get(id)?.thread?.[uid], lineId);
    return true;
  } catch (err) {
    console.warn('[gaslight] could not remove the line:', err);
    return false;
  }
}

/* ---- notes on a room entry ---- */

/* My notes on one entry, as the room has them. A player only ever writes this
   list back, whole, under their own key. */
const mine = id => (remote.get(id)?.notes?.[myUid()] || []).map(cleanNote);

/** A player adds a note to one of the narrator's shared entries. */
export async function addRoomNote(id, note) {
  if (!ready() || !remote.has(id)) return false;
  try {
    await writeNotes(arc(), session.room, id, myUid(), [...mine(id), note]);
    return true;
  } catch (err) {
    console.warn('[gaslight] could not add the note:', err);
    return false;
  }
}

/**
 * Take a note off a shared entry. A player may take only their own; the
 * narrator may take anyone's, which is moderation rather than authorship.
 */
export async function removeRoomNote(id, uid, noteId) {
  if (!ready() || !remote.has(id) || !uid) return false;
  if (isPlayerMode() && uid !== myUid()) return false;
  const list = (remote.get(id)?.notes?.[uid] || []).map(cleanNote).filter(n => n.id !== noteId);
  try {
    await writeNotes(arc(), session.room, id, uid, list);
    return true;
  } catch (err) {
    console.warn('[gaslight] could not remove the note:', err);
    return false;
  }
}
