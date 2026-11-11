/* The journal's room copy, as plain functions. No DOM, so the tests check it.

   Who may read an entry is decided in scripts/check20/journalvis.js, once,
   for this app and the Companion: 'narrator', 'party' or 'player:{uid}', and
   anything else is the Narrator's. This file is what that means for the room:
   what goes up, what comes down, and what a player may write back. */

import { visibilityOf, isShared, playerOf, JOURNAL_PARTY } from '../../scripts/check20/journalvis.js';
export { JOURNAL_NARRATOR, JOURNAL_PARTY, visibilityOf, sharedWithParty, isShared, canSee, entriesFor, migrateEntry, migrateJournal, setShare, toggleShown, audienceLabel, showLine, playerOf, forPlayer, roomQueryValues, showDue } from '../../scripts/check20/journalvis.js';

/* ---- the room's copy ----

     rooms/{CODE}/journal/{entryId}
       title, body, folder, order     the narrator's, and only theirs
       visibility                     'party' or 'player:{uid}' (batch 6)
       shownAt                        when it was last Shown (batch 6)
       notes: { [uid]: [note, ...] }  each person's own notes, under their uid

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
 * What the narrator's browser writes for one shared entry.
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
 * Every uid's notes on one entry as one list, oldest first.
 *
 * Each note is marked `remote` and carries the uid it was filed under — which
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
 * open when the narrator fixes a typo and the snapshot lands.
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
    fromRoom: true,
  });
}

/** One person's notes, as the field-path update that writes only theirs. */
export const noteUpdate = (uid, notes) => ({ [`notes.${uid}`]: (notes || []).map(cleanNote) });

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
 * A player may change `notes`, and inside it only their own key.
 */
export function playerMayUpdate(before = {}, after = {}, uid) {
  if (!uid) return false;
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  for (const k of keys) {
    if (k === 'notes') continue;
    if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) return false;
  }
  const bn = before.notes || {}, an = after.notes || {};
  for (const k of new Set([...Object.keys(bn), ...Object.keys(an)])) {
    if (k === uid) continue;
    if (JSON.stringify(bn[k]) !== JSON.stringify(an[k])) return false;
  }
  return an[uid] === undefined || Array.isArray(an[uid]);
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
