/* The journal's room copy, as plain functions. No DOM, so the tests check it.

   Who may read an entry is decided in scripts/check20/journalvis.js, once,
   for this app and the Companion: 'narrator', 'party' or 'player:{uid}', and
   anything else is the Narrator's. This file is what that means for the room:
   what goes up, what comes down, and what a player may write back. */

import { visibilityOf, isShared, JOURNAL_PARTY } from '../../scripts/check20/journalvis.js';
import { cleanNote } from '../../scripts/check20/journalroom.js';
export { JOURNAL_NARRATOR, JOURNAL_PARTY, visibilityOf, sharedWithParty, isShared, canSee, entriesFor, migrateEntry, migrateJournal, setShare, toggleShown, audienceLabel, showLine, playerOf, forPlayer, roomQueryValues, showDue, pipInitials } from '../../scripts/check20/journalvis.js';
/* Batch 7 moved the room document's reading half to scripts/check20/, so the
   Companion reads it with the same code. */
export { cleanNote, flattenNotes, roomEntry, noteUpdate, playerJournalQuery, writeNotes, writeThread, postThread, unpostThread, readTombs, addTomb, dropTomb, tombKey } from '../../scripts/check20/journalroom.js';
export { threadLines, mergeThread, makeLine, addLine, dropLine, mayPost, mayRemoveLine, THREAD_MAX_TEXT } from '../../scripts/check20/journalthread.js';

/**
 * Does an entry match a search? Title, body, folder, the notes and the thread
 * lines the searcher can see (each line's text and who wrote it). The caller
 * passes the notes and lines it shows, so a search finds exactly what is on
 * that screen and nothing it keeps out.
 * @param {object} j
 * @param {string} query
 * @param {{notes?: object[], thread?: object[]}} [seen]
 */
export function journalMatches(j, query, { notes = [], thread = [] } = {}) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  const has = v => String(v || '').toLowerCase().includes(q);
  if (has(j?.title) || has(j?.body) || has(j?.folder)) return true;
  if ((notes || []).some(n => has(n?.text))) return true;
  return (thread || []).some(l => has(l?.text) || has(l?.who));
}

/* ---- the room's copy ----

     rooms/{CODE}/journal/{entryId}
       title, body, folder, order     the narrator's, and only theirs
       visibility                     'party' or 'player:{uid}' (batch 6)
       shownAt                        when it was last Shown (batch 6)
       notes: { [uid]: [note, ...] }  each person's own notes, under their uid
       thread: { [uid]: [line, ...] } the discussion under it (batch 7;
                                      scripts/check20/journalthread.js)

   Only shared entries are ever written. A narrator entry never leaves the
   narrator's browser, so there is nothing in the room for a rule to guard.
   `visibility` is on the document so the rules can say who reads it, and so
   a player's listener can ask for only what it may read. A document written
   before batch 6 has none; the narrator's first publish rewrites it, because
   its payload no longer matches.

   Notes are a map keyed by uid rather than one list, because one list with
   several writers is a race: two players adding a note at the same moment
   each write back the list they read, and one of the two notes is gone. With
   a key each, a player writes `notes.<their uid>` by field path, which is the
   only thing the rules let them touch, and nobody else's notes are in the
   write at all. The narrator's own notes sit under the narrator's uid on the
   same terms. */

/**
 * What the narrator's browser writes for one shared entry.
 *
 * Field by field, never the entry whole: `secret`, the Narrator's hidden box
 * (R11), must not go, and neither must anything added to an entry later.
 *
 * `order` is the entry's place in the list (see sharedOrders), so a player's
 * list reads in the order the narrator keeps it. The narrator's own notes go
 * up under their uid; anyone else's are not the narrator's to write here.
 */
export function entryPayload(j, order, uid) {
  const out = {
    title: String(j?.title || ''),
    body: String(j?.body || ''),
    folder: String(j?.folder || ''),
    order: +order || 0,
    visibility: visibilityOf(j),
  };
  if (uid) out.notes = { [uid]: (j?.notes || []).map(cleanNote) };
  return out;
}

/** The same fields read back off a room document, for comparing. */
export function payloadOf(data, uid) {
  return entryPayload({ ...data, notes: data?.notes?.[uid] || [] }, data?.order, uid);
}

export const fingerprint = p => JSON.stringify(p);

/**
 * The narrator's work for one publish: which entries to write, which to take
 * out of the room.
 *
 * Written: a shared entry whose payload differs from what was last sent, or
 * from what the room already holds, so reconnecting to a room that is up to
 * date costs no writes at all. Changing who it is shared with changes the
 * payload, so it is a write.
 *
 * Taken out: anything in the room that this table now says is the narrator's,
 * and anything deleted here (`gone`). A document whose id this table has never
 * had is LEFT ALONE. It may be another table's, opened in this room last week,
 * and deleting it would delete the notes players wrote under it.
 */
export function planJournal(entries, { remote = new Map(), sent = new Map(), gone = new Set(), uid = '' } = {}) {
  const writes = [];
  const deletes = [];
  const shared = (entries || []).filter(isShared);
  const orders = sharedOrders(shared);

  shared.forEach((j, i) => {
    const payload = entryPayload(j, orders[i], uid);
    const fp = fingerprint(payload);
    const known = sent.get(j.id) ?? (remote.has(j.id) ? fingerprint(payloadOf(remote.get(j.id), uid)) : '');
    if (fp !== known) writes.push({ id: j.id, payload, fp });
  });

  const local = new Map((entries || []).map(j => [j.id, j]));
  for (const id of new Set([...remote.keys(), ...sent.keys()])) {
    const j = local.get(id);
    if (j ? !isShared(j) : gone.has(id) || sent.has(id)) deletes.push(id);
  }
  return { writes, deletes };
}

/**
 * Each shared entry's `order`, in journal order.
 *
 * The party's entries count 0, 1, 2, as they always have, so a secret ahead
 * of one leaves no gap a player could count. An entry for one player sits
 * just after the party entry before it (that count less one, plus a
 * thousandth per entry of theirs since), so it lists in the right place for
 * them and its number says nothing about what anybody else was given.
 */
export function sharedOrders(shared) {
  let party = 0;
  const since = new Map();
  return (shared || []).map(j => {
    const vis = visibilityOf(j);
    if (vis === JOURNAL_PARTY) { since.clear(); return party++; }
    const n = (since.get(vis) || 0) + 1;
    since.set(vis, n);
    return party - 1 + n / 1000;
  });
}

/**
 * The rule a player's write has to pass, in JavaScript, so the tests can hold
 * the doc shape to it. firestore.rules is the real gate; this is its mirror.
 *
 * A player may change `notes` and `thread` (batch 7), and inside each only
 * their own key, which must hold a list.
 */
const PLAYER_MAPS = ['notes', 'thread'];
export function playerMayUpdate(before = {}, after = {}, uid) {
  if (!uid) return false;
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  for (const k of keys) {
    if (PLAYER_MAPS.includes(k)) continue;
    if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) return false;
  }
  for (const field of PLAYER_MAPS) {
    const bn = before[field] || {}, an = after[field] || {};
    for (const k of new Set([...Object.keys(bn), ...Object.keys(an)])) {
      if (k === uid) continue;
      if (JSON.stringify(bn[k]) !== JSON.stringify(an[k])) return false;
    }
    if (an[uid] !== undefined && !Array.isArray(an[uid])) return false;
  }
  return true;
}

/** A field-path update applied to a plain object, the way Firestore would. */
export function applyUpdate(doc, update) {
  const out = JSON.parse(JSON.stringify(doc || {}));
  for (const [path, v] of Object.entries(update)) {
    const parts = path.split('.');
    let at = out;
    while (parts.length > 1) { const p = parts.shift(); at = at[p] ||= {}; }
    at[parts[0]] = v;
  }
  return out;
}
