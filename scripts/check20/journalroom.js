/* The room's copy of the journal, written once for the VTT and the Companion
   (batch 7). Who may read an entry is journalvis.js; the thread under one is
   journalthread.js; this file is what the room document looks like, how a
   player's screen reads and writes it, and how a phone keeps it offline.

     rooms/{CODE}/journal/{entryId}
       title, body, folder, order     the Narrator's, and only theirs
       visibility                     'party' or 'player:{uid}' (batch 6)
       shownAt                        when it was last Shown (batch 6)
       notes:  { [uid]: [note, ...] } each person's own notes, under their uid
       thread: { [uid]: [line, ...] } the discussion, each writer's own lines

   Moved here from gaslight/scripts/journalshare.js (which re-exports them):
   cleanNote, flattenNotes, roomEntry, noteUpdate. Same behaviour.

   Firebase is never imported. The functions that touch the room take `arc`
   (window.__arc: db, doc, collection, query, where, onSnapshot, updateDoc) as
   their first argument, so the tests hand them a fake and the Companion,
   which is a classic script, hands them the real one. */

import { visibilityOf, playerOf, canSee, roomQueryValues, stampMs, isUid, JOURNAL_PARTY } from './journalvis.js';
import { threadLines, threadUpdate, threadAdd, threadDrop, cleanLine } from './journalthread.js';

/* ---- notes, as they were (batch 5 and 6) ---- */

/** A note as it travels: every field concrete, because Firestore refuses
    `undefined` and one stray key fails the whole write. */
export function cleanNote(n = {}) {
  return {
    id: String(n.id || ''),
    who: String(n.who || 'Someone'),
    text: String(n.text || ''),
    time: String(n.time || ''),
    at: Number.isFinite(+n.at) ? +n.at : 0,
  };
}

/**
 * Every uid's notes on one entry as one list, oldest first.
 *
 * Each note is marked `remote` and carries the uid it was filed under, which
 * is what decides whether this screen may remove it. `skipUid` leaves out the
 * reader's own when their own are already shown from somewhere else.
 */
export function flattenNotes(map, { skipUid = '' } = {}) {
  const out = [];
  for (const [uid, list] of Object.entries(map || {})) {
    if (uid === skipUid || !Array.isArray(list)) continue;
    for (const n of list) out.push({ ...cleanNote(n), uid, remote: true });
  }
  return out.sort((a, b) => (a.at || 0) - (b.at || 0));
}

/**
 * A room document, as an entry a player's journal can list.
 *
 * Written into `into` when there is one, so a card a player has opened stays
 * open when the Narrator fixes a typo and the snapshot lands.
 */
export function roomEntry(id, data = {}, into = {}) {
  return Object.assign(into, {
    id,
    title: String(data.title || ''),
    body: String(data.body || ''),
    folder: String(data.folder || '') || undefined,
    order: +data.order || 0,
    /* A document from before batch 6 has no visibility, and a player only
       ever received the party's, so that is what it is. */
    visibility: playerOf(data.visibility) ? visibilityOf(data) : JOURNAL_PARTY,
    notes: flattenNotes(data.notes),
    thread: threadLines(data.thread),
    fromRoom: true,
  });
}

/** One person's notes, as the field-path update that writes only theirs. */
export const noteUpdate = (uid, notes) => ({ [`notes.${uid}`]: (notes || []).map(cleanNote) });

/* ---- a phone's copy, for offline ----

   A player's room entries are kept in the browser, so the journal still reads
   on a train. The cache is a copy of the room documents this player may read,
   as plain JSON (a Firestore timestamp becomes milliseconds). It is never
   written back: the room is the truth, and the first answer from the server
   replaces the cache whole, which is how an entry the Narrator deleted or
   took back while this phone was away leaves it.

     localStorage['c20-journal:{CODE}:{uid}'] =
       { v: 1, room, uid, at, docs: { [entryId]: plain document } } */

export const CACHE_VERSION = 1;

/** Where one player's copy of one room lives. '' when either is missing. */
export const cacheKey = (room, uid) => (room && isUid(uid) ? `c20-journal:${room}:${uid}` : '');

const mapOfLists = (m, clean) => {
  const out = {};
  for (const [k, list] of Object.entries(m && typeof m === 'object' ? m : {})) {
    if (Array.isArray(list)) out[k] = list.map(clean);
  }
  return out;
};

/** A room document as plain JSON: only the fields the journal reads. */
export function plainDoc(data = {}) {
  const out = {
    title: String(data?.title || ''),
    body: String(data?.body || ''),
    folder: String(data?.folder || ''),
    order: +data?.order || 0,
    visibility: String(data?.visibility || ''),
    notes: mapOfLists(data?.notes, cleanNote),
    thread: mapOfLists(data?.thread, cleanLine),
  };
  const shown = stampMs(data?.shownAt);
  if (shown) out.shownAt = shown;
  return out;
}

/** The cache as a string to store. `docs` is a Map or an object of id to data. */
export function packCache(docs, { room = '', uid = '', at = 0 } = {}) {
  const entries = docs instanceof Map ? [...docs] : Object.entries(docs || {});
  return JSON.stringify({
    v: CACHE_VERSION, room, uid, at: +at || 0,
    docs: Object.fromEntries(entries.map(([id, d]) => [id, plainDoc(d)])),
  });
}

/**
 * The stored cache, read back as a Map of id to plain document. Empty when
 * there is none, it is garbled, or it was another room's or another
 * player's. An entry this player may no longer read is dropped on the way in,
 * so a cache written before a change of hands shows nothing it should not.
 */
export function unpackCache(text, { room = '', uid = '' } = {}) {
  let c;
  try { c = JSON.parse(text || ''); } catch { return new Map(); }
  if (!c || c.v !== CACHE_VERSION || c.room !== room || c.uid !== uid || typeof c.docs !== 'object' || !c.docs) return new Map();
  const viewer = { narrator: false, uid };
  const out = new Map();
  for (const [id, d] of Object.entries(c.docs)) {
    if (!id || !d || typeof d !== 'object') continue;
    const doc = plainDoc(d);
    /* A pre-B6 document (no visibility) was the party's. */
    if (!canSee({ visibility: doc.visibility || JOURNAL_PARTY }, viewer)) continue;
    out.set(id, doc);
  }
  return out;
}

/**
 * A listener's documents after one snapshot.
 *
 * `docs` is the snapshot's whole list of { id, data }. Until the server has
 * answered once (`heard` false) a snapshot from the local cache only adds to
 * what the phone already had: offline, the SDK can answer with an empty list
 * because it knows nothing yet, and that must not wipe the cache. Once the
 * server has answered, every snapshot is the room as it is, and anything not
 * in it is gone. Returns the new Map and the ids that left.
 */
export function nextDocs(prev, docs, { fromCache = false, heard = false } = {}) {
  const before = prev instanceof Map ? prev : new Map();
  const authoritative = heard || !fromCache;
  const next = authoritative ? new Map() : new Map(before);
  for (const { id, data } of docs || []) if (id) next.set(id, data || {});
  const left = authoritative ? [...before.keys()].filter(id => !next.has(id)) : [];
  return { docs: next, left };
}

/* ---- the Narrator's deletions, kept until the room has them ----

   An entry deleted while the table is offline has to come out of the room
   when it is back. The ids are kept in the browser per room, not only in
   memory, so a reload in between does not forget them and leave the players
   reading an entry the Narrator threw away.

     localStorage['gaslight-journal-gone:{CODE}'] = ["entryId", ...] */

export const TOMB_MAX = 500;

export const tombKey = room => (room ? `gaslight-journal-gone:${room}` : '');

/** The stored list, as a clean array of ids. */
export function readTombs(text) {
  let list;
  try { list = JSON.parse(text || '[]'); } catch { return []; }
  if (!Array.isArray(list)) return [];
  return [...new Set(list.filter(id => typeof id === 'string' && id && id.length <= 200))].slice(-TOMB_MAX);
}

/** The list with one more id: no repeats, newest last, never longer than TOMB_MAX. */
export const addTomb = (list, id) =>
  (id ? [...(list || []).filter(x => x !== id), id].slice(-TOMB_MAX) : [...(list || [])]);

/** The list without one id, once the room has let it go. */
export const dropTomb = (list, id) => (list || []).filter(x => x !== id);

/* ---- reading and writing the room ---- */

export const journalCol = (arc, room) => arc.collection(arc.db, 'rooms', room, 'journal');
export const journalDoc = (arc, room, id) => arc.doc(arc.db, 'rooms', room, 'journal', id);

/**
 * A player's listener: the party's entries and their own, asked for by value,
 * so the query is one the per-player rules can allow (B6-rules-proposal.md).
 */
export const playerJournalQuery = (arc, room, uid) =>
  arc.query(journalCol(arc, room), arc.where('visibility', 'in', roomQueryValues(uid)));

/** One writer's notes on one entry, and nobody else's. */
export const writeNotes = (arc, room, id, uid, notes) => arc.updateDoc(journalDoc(arc, room, id), noteUpdate(uid, notes));

/** One writer's thread lines on one entry, and nobody else's. */
export const writeThread = (arc, room, id, uid, lines) => arc.updateDoc(journalDoc(arc, room, id), threadUpdate(uid, lines));

/** Post one line under this writer's key without overwriting lines another
    screen of theirs just posted (threadAdd). `list` is their lines as read. */
export const postThread = (arc, room, id, uid, list, line) =>
  arc.updateDoc(journalDoc(arc, room, id), threadAdd(uid, list, line, arc.arrayUnion));

/** Take one line off a writer's key without writing back a stale list (threadDrop). */
export const unpostThread = (arc, room, id, uid, list, lineId) =>
  arc.updateDoc(journalDoc(arc, room, id), threadDrop(uid, list, lineId, arc.arrayRemove));

/**
 * Listen to a player's room entries. `onDocs(docs, info)` is called with the
 * Map of id to data after every snapshot; `info` has `changes` (each
 * { type, id, data }), `first` (the first snapshot this listener saw), `left`
 * (ids that are gone) and `heard` (the server has answered). `start` is the
 * cache to begin from. Returns the unsubscribe.
 */
export function listenPlayerJournal(arc, room, uid, { start = new Map(), onDocs = () => { }, onError = () => { } } = {}) {
  let docs = start instanceof Map ? new Map(start) : new Map();
  let heard = false;
  let first = true;
  return arc.onSnapshot(playerJournalQuery(arc, room, uid), snap => {
    const fromCache = !!snap.metadata?.fromCache;
    const list = (snap.docs || []).map(d => ({ id: d.id, data: d.data() || {} }));
    const r = nextDocs(docs, list, { fromCache, heard });
    docs = r.docs;
    if (!fromCache) heard = true;
    const changes = (typeof snap.docChanges === 'function' ? snap.docChanges() : [])
      .map(ch => ({ type: ch.type, id: ch.doc.id, data: ch.doc.data() || {} }));
    const wasFirst = first;
    first = false;
    onDocs(docs, { changes, first: wasFirst, left: r.left, heard });
  }, onError);
}
