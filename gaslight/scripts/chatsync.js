/* The chat, shared with the room — and so with the companion app.

   The companion has had a synced chat since before this app existed, at
   `rooms/{CODE}/chat`, and Gaslight has been writing into the same collection
   on join without ever reading it back. So a player on their phone and a
   narrator at the table were talking into two different logs.

   Nothing had to be designed for this. Gaslight's message objects were built
   with the companion's field names from the start — `type`, `charName`,
   `text`, `time`, and the roll-card fields — precisely so the two could be
   bridged. This adds `author`, `uid` and `postedAt` on the way out, which is
   exactly what `broadcastChatEntry()` in `scripts/active-sheet.js` does.

   ── How it stays in step ─────────────────────────────────────────────────

   Every synced message carries `rid`, the Firestore document id. A snapshot
   appends anything whose rid is not already in the log, which makes the whole
   thing idempotent: re-delivered documents, a reconnect and the initial
   backlog all land exactly once, in whatever order they arrive.

   That also solves the echo without any flags. Your own send goes up with a
   rid you generated; when it comes back down, it is already in the log. */

import { state } from './state.js';
import { paintLog, playAnim, trimLog } from './chat.js';
import { session } from './session.js';
import { shouldPlay } from './reactions.js';
import { CARD_TYPES } from '../../scripts/check20/cards.js';

const arc = () => window.__arc;
const ready = () => !!(arc()?.db && arc()?.uid && session.room);

/* The companion reads the newest 60. A table's log gets long, and pulling all
   of it on every join would cost a read per message for nothing. */
const BACKLOG = 80;

let unsub = null;
let roomUnsub = null;
let primed = false;
let failed = false;      // the listener was given an error and stopped itself

/* The last broadcast this browser has played, so a room document that changes
   for any other reason — the gold, the open scene — does not replay the
   animation sitting in it. */
let lastAnim = 0;

/** Room ids already in the log, so nothing arrives twice. */
const seen = new Set();

export const chatSyncing = () => !!unsub;

/* ---- outgoing ---- */

/* Chat is a conversation and the board is a picture, so this does NOT wait
   like the board does. A message the table cannot see for half a second is a
   message somebody repeats. */
export function postToRoom(m) {
  if (!ready() || !m || m.rid) return;      // rid set means it came FROM the room
  /* The welcome is written locally on every load. Sending it would give the
     room one copy per person per refresh. */
  if (m.local) return;

  const a = arc();
  const rid = crypto.randomUUID();
  m.rid = rid;
  m.room = session.room;   // which room's log it belongs to (see startChatSync)
  seen.add(rid);

  /* Only what the card needs. `postedAt` is the server's clock, which is the
     only one every device agrees on — `time` is a local string for display. */
  const { local, room: _room, ...rest } = m;
  /* A message is whatever the card that made it put in, so it can carry an
     undefined field as easily as the board can — and Firestore refuses one. */
  /* Plain objects only: anything else (a Firestore marker like
     serverTimestamp()) passes untouched. */
  const plain = v => v && typeof v === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(v));
  const clean = v => (Array.isArray(v) ? v.map(clean)
    : plain(v)
      ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, clean(x)]))
      : v);
  a.setDoc(a.doc(a.db, 'rooms', session.room, 'chat', rid), {
    ...clean({
      ...rest,
      author: m.charName || (session.mode === 'narrator' ? 'Narrator' : 'Player'),
      uid: a.uid,
    }),
    /* Outside clean(), always. It used to be inside, and clean() rebuilt the
       marker into a plain map, so every table message from 2026-09-27 to
       2026-11-27 was stored with a map for a time. A map sorts above every
       timestamp, so those buried the phone's own posts (scripts/firebase.js
       roomChatQuery leaves them out now). */
    postedAt: a.serverTimestamp(),
  }).catch(err => console.warn('[gaslight] chat send:', err));
}

/* ---- incoming ---- */

/**
 * A room document, as a message this app can render.
 *
 * The companion posts types Gaslight has never heard of, and the reverse is
 * true too. An unknown type falls back to a plain message rather than being
 * dropped: a line of text everyone can read beats silence.
 */
function fromRoom(id, d) {
  /* Every type the shared card model draws is kept as it came. This list
     used to be the table's own nine, so a phone weapon attack, feature or
     recovery - none of which has `text` - arrived as an empty bubble. */
  const type = d.type === 'system' ? 'sys' : d.type;
  return {
    ...d,
    rid: id,
    room: session.room,
    type: CARD_TYPES.includes(type) ? type : 'msg',
    charName: d.charName || d.author || '',
    text: d.text || '',
    time: d.time || '',
  };
}

/* Everything in the log that came from the room, by its document id. Built
   once per snapshot rather than once per changed document: a reconnect brings
   eighty changes and eighty linear searches of a campaign's log is the kind of
   thing that makes a tab stutter. */
const byRid = () => {
  const m = new Map();
  for (const x of state.chat) if (x.rid) m.set(x.rid, x);
  return m;
};

function apply(snap) {
  /* Ordered newest-first by the query, because that is the index the
     companion already relies on. Reversed here so the log reads downwards. */
  const docs = [...snap.docs].reverse();
  let added = 0;

  for (const doc of docs) {
    if (seen.has(doc.id)) continue;
    const d = doc.data();
    if (d.removed) { seen.add(doc.id); continue; }   // deleted by a narrator
    seen.add(doc.id);
    state.chat.push(fromRoom(doc.id, d));
    added++;
  }

  /* A message that was already here can still have changed, and until this
     existed every one of those was dropped on the floor. Reactions are the
     reason: somebody on their phone adds a thumbs-up and the document is
     modified rather than created, so the laptop saw nothing at all.

     Only `reactions` and a poll's `votes` are taken. The rest of a message is
     what was said, and a log that quietly rewrote what somebody said would be
     a different and much worse feature. */
  let changed = false;
  const mine = byRid();
  for (const ch of snap.docChanges()) {
    if (ch.type !== 'modified') continue;
    const local = mine.get(ch.doc.id);
    if (!local) continue;
    const d = ch.doc.data() || {};
    /* A narrator took it out of the log, here or on narrator.html. That is
       the one other change taken: the record was corrected, not rewritten. */
    if (d.removed) {
      const at = state.chat.indexOf(local);
      if (at >= 0) state.chat.splice(at, 1);
      changed = true;
      continue;
    }
    for (const key of ['reactions', 'votes']) {
      if (JSON.stringify(local[key] || null) === JSON.stringify(d[key] || null)) continue;
      if (d[key]) local[key] = d[key]; else delete local[key];
      changed = true;
    }
  }

  if (!added) {
    if (changed) paintLog();
    return;
  }

  /* The first snapshot is the backlog and can be eighty messages; repainting
     once beats eighty appends and eighty scrolls. After that they trickle. */
  if (!primed) { primed = true; if (!trimLog()) paintLog(); return; }
  if (!trimLog()) paintLog();
}

/* ---- starting and stopping ---- */

export function stopChatSync() {
  try { unsub?.(); } catch { /* already gone */ }
  try { roomUnsub?.(); } catch { /* already gone */ }
  unsub = null;
  roomUnsub = null;
  primed = false;
}

/** The room link is back: listen again if the chat listener stopped on an error. */
export function resumeChat() {
  if (failed && ready()) startChatSync();
}

export function startChatSync() {
  if (!ready()) return false;
  stopChatSync();

  /* The table is saved once, not per room, so its log can hold another
     room's lines: a new room opened showing the last room's chat, and a
     player's rolls seemed to reach this table from a room they were not in.
     A line from the room says which room; any from another one, or from
     before lines said, are dropped here. Lines that never went to a room
     (no rid) stay. The room's own come back from the server below. */
  const before = state.chat.length;
  state.chat = state.chat.filter(m => !m.rid || m.room === session.room);
  if (state.chat.length !== before) { seen.clear(); paintLog(); }

  /* Anything already in the log that came from the room keeps its place, so a
     reconnect does not duplicate the backlog. */
  for (const m of state.chat) if (m.rid) seen.add(m.rid);

  const a = arc();
  const q = a.roomChatQuery(session.room, BACKLOG);   // scripts/firebase.js

  failed = false;
  unsub = a.onSnapshot(q, apply, err => {
    console.warn('[gaslight] chat listener:', err);
    stopChatSync();
    failed = true;
  });

  /* The animation channel. One field on the room document rather than
     something on the message, because an animation is not a property of a
     message — it is a thing that happened once, and the record of it would be
     noise the next morning.

     `shouldPlay` throws away anything stale or your own, so arriving at a
     table does not replay the evening's reactions at you. */
  popupPrimed = false;
  roomUnsub = a.onSnapshot(a.doc(a.db, 'rooms', session.room), snapshot => {
    maybePopup(snapshot.data()?.handoutPopup);
    const r = snapshot.data()?.lastReaction;
    if (!r || r.at === lastAnim) return;
    lastAnim = r.at;
    if (shouldPlay(r)) playAnim(r.chatMsgId, r.anim);
  }, err => console.warn('[gaslight] reaction listener:', err));

  return true;
}

/* ---- handouts ----

   The phone keeps a list of handouts, `rooms/{CODE}/handouts`, and pops one
   up on every screen when the narrator sets `handoutPopup` on the room. A
   journal entry handed out from the table went to the chat and nowhere else,
   so a player who missed it scrolling past had nowhere to find it again.

   The id is the journal entry's, so handing the same entry out twice updates
   the one handout rather than listing it twice. `revealed` is the companion's
   flag for "players may see this"; handing something out is revealing it. */
export async function shareHandout({ id, title, body, popup = false }) {
  if (!ready() || !id) return false;
  const a = arc();
  try {
    await a.setDoc(a.doc(a.db, 'rooms', session.room, 'handouts', id), {
      title: title || '', body: body || '', revealed: true, postedAt: a.serverTimestamp(),
    }, { merge: true });
    if (popup) {
      await a.updateDoc(a.doc(a.db, 'rooms', session.room), {
        handoutPopup: { id, title: title || '', body: body || '', at: a.serverTimestamp() },
      });
    }
    return true;
  } catch (err) {
    console.warn('[gaslight] handout:', err);
    return false;
  }
}

/* Deleting a message for everyone. Marked rather than deleted, because that
   is what narrator.html does and what every reader already skips; a real
   delete would leave the phones holding a line nobody can see is gone. */
export async function removeRoomMessage(rid) {
  if (!ready() || !rid) return false;
  const a = arc();
  try {
    await a.updateDoc(a.doc(a.db, 'rooms', session.room, 'chat', rid), { removed: true });
    return true;
  } catch (err) {
    console.warn('[gaslight] chat delete:', err);
    return false;
  }
}

/* Taking a handout back. The companion lists `handouts/` where revealed is
   true, so turning that off is what takes it off the phones; the document
   stays, the same as the narrator page's own Hide. An entry that was never
   handed out has no document, and that is not worth a warning. */
export async function withdrawHandout(id) {
  if (!ready() || !id) return false;
  const a = arc();
  try {
    await a.updateDoc(a.doc(a.db, 'rooms', session.room, 'handouts', id), { revealed: false });
    return true;
  } catch (err) {
    if (err?.code !== 'not-found') console.warn('[gaslight] handout withdraw:', err);
    return false;
  }
}

/* The other half: somebody popped a handout up. Shown once per broadcast and
   only while it is fresh, so arriving at a table does not replay the
   evening's reveals. "First" is the first snapshot rather than the first
   handout, or a room that had never had one would skip the first ever shown.
   The dialog is the companion's own, built by chat-cards.js. */
let popupPrimed = false;
let lastPopup = '';
function maybePopup(hp) {
  const first = !popupPrimed;
  popupPrimed = true;
  const at = hp?.at?.toMillis ? hp.at.toMillis() : hp?.at;
  if (!hp?.id || !at) return;
  const key = `${hp.id}:${at}`;
  if (key === lastPopup) return;
  lastPopup = key;
  if (first || Date.now() - at > 30000) return;
  globalThis.openHandoutPopup?.(hp.title, hp.body);
}

/** Anything this app posts goes to the room as well as the log. */
export const chatPostHook = m => postToRoom(m);
