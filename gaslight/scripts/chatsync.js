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
import { paintLog, playAnim } from './chat.js';
import { session } from './session.js';
import { shouldPlay } from './reactions.js';

const arc = () => window.__arc;
const ready = () => !!(arc()?.db && arc()?.uid && session.room);

/* The companion reads the newest 60. A table's log gets long, and pulling all
   of it on every join would cost a read per message for nothing. */
const BACKLOG = 80;

let unsub = null;
let roomUnsub = null;
let primed = false;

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
  seen.add(rid);

  /* Only what the card needs. `postedAt` is the server's clock, which is the
     only one every device agrees on — `time` is a local string for display. */
  const { local, ...rest } = m;
  /* A message is whatever the card that made it put in, so it can carry an
     undefined field as easily as the board can — and Firestore refuses one. */
  const clean = v => (Array.isArray(v) ? v.map(clean)
    : v && typeof v === 'object'
      ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, clean(x)]))
      : v);
  a.setDoc(a.doc(a.db, 'rooms', session.room, 'chat', rid), clean({
    ...rest,
    author: m.charName || (session.mode === 'narrator' ? 'Narrator' : 'Player'),
    uid: a.uid,
    postedAt: a.serverTimestamp(),
  })).catch(err => console.warn('[gaslight] chat send:', err));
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
  const known = ['msg', 'sys', 'roll', 'dice', 'table', 'note', 'turn', 'round'];
  const type = d.type === 'system' ? 'sys' : d.type;
  return {
    ...d,
    rid: id,
    type: known.includes(type) ? type : 'msg',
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

     Only `reactions` is taken. The rest of a message is what was said, and a
     log that quietly rewrote what somebody said would be a different and much
     worse feature. */
  let changed = false;
  const mine = byRid();
  for (const ch of snap.docChanges()) {
    if (ch.type !== 'modified') continue;
    const local = mine.get(ch.doc.id);
    if (!local) continue;
    const next = ch.doc.data()?.reactions;
    if (JSON.stringify(local.reactions || null) === JSON.stringify(next || null)) continue;
    if (next) local.reactions = next; else delete local.reactions;
    changed = true;
  }

  if (!added) {
    if (changed) paintLog();
    return;
  }

  /* The first snapshot is the backlog and can be eighty messages; repainting
     once beats eighty appends and eighty scrolls. After that they trickle. */
  if (!primed) { primed = true; paintLog(); return; }
  paintLog();
}

/* ---- starting and stopping ---- */

export function stopChatSync() {
  try { unsub?.(); } catch { /* already gone */ }
  try { roomUnsub?.(); } catch { /* already gone */ }
  unsub = null;
  roomUnsub = null;
  primed = false;
}

export function startChatSync() {
  if (!ready()) return false;
  stopChatSync();

  /* Anything already in the log that came from the room keeps its place, so a
     reconnect does not duplicate the backlog. */
  for (const m of state.chat) if (m.rid) seen.add(m.rid);

  const a = arc();
  const q = a.query(
    a.collection(a.db, 'rooms', session.room, 'chat'),
    a.orderBy('postedAt', 'desc'),
    a.limit(BACKLOG));

  unsub = a.onSnapshot(q, apply, err => {
    console.warn('[gaslight] chat listener:', err);
    stopChatSync();
  });

  /* The animation channel. One field on the room document rather than
     something on the message, because an animation is not a property of a
     message — it is a thing that happened once, and the record of it would be
     noise the next morning.

     `shouldPlay` throws away anything stale or your own, so arriving at a
     table does not replay the evening's reactions at you. */
  roomUnsub = a.onSnapshot(a.doc(a.db, 'rooms', session.room), snapshot => {
    const r = snapshot.data()?.lastReaction;
    if (!r || r.at === lastAnim) return;
    lastAnim = r.at;
    if (shouldPlay(r)) playAnim(r.chatMsgId, r.anim);
  }, err => console.warn('[gaslight] reaction listener:', err));

  return true;
}

/** Anything this app posts goes to the room as well as the log. */
export const chatPostHook = m => postToRoom(m);
