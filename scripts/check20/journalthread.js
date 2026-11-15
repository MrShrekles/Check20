/* The short discussion under a shared journal entry, written once for the VTT
   and the Companion (batch 7).

   An entry the Narrator has shared (with the party or one player) carries a
   thread: short lines from anyone who can read it, the Narrator included. It
   sits beside the notes, which stay what they were: each person's own notes
   on the entry. The thread is the table talking about it.

   On the room's copy, rooms/{CODE}/journal/{entryId}:

     thread: { [uid]: [ { id, who, text, at }, ... ] }

   A list per writer, keyed by uid, for the same reason the notes are: one
   shared list with several writers is a race, and two people posting at once
   would each write back the list they read and lose the other's line. With a
   key each, a writer sends `thread.<their uid>` by field path, which is all
   the rules let a player touch. Read back, the lists are merged into one,
   oldest first.

   No DOM and no Firebase, so the tests check it and the Companion reads it
   through window.Check20.journal. */

import { isShared, canSee, isUid } from './journalvis.js';

/** The longest line, in characters. A thread is for a few words, not a page. */
export const THREAD_MAX_TEXT = 280;

/** How many lines one writer keeps on one entry. The oldest go first. */
export const THREAD_KEEP = 40;

/**
 * What somebody typed, as one line: whitespace (newlines too) folded to
 * single spaces, trimmed, and cut to THREAD_MAX_TEXT. '' when nothing is left.
 */
export function lineText(raw) {
  const s = String(raw ?? '').replace(/\s+/g, ' ').trim();
  return s.length > THREAD_MAX_TEXT ? s.slice(0, THREAD_MAX_TEXT).trimEnd() : s;
}

/** A line as it travels: every field concrete, since Firestore refuses undefined. */
export function cleanLine(l = {}) {
  return {
    id: String(l?.id || ''),
    who: String(l?.who || 'Someone'),
    text: lineText(l?.text),
    at: Number.isFinite(+l?.at) ? +l.at : 0,
  };
}

/**
 * A new line, or null when there is nothing to say. `id` and `at` are given
 * by the caller (the apps pass a fresh id and Date.now()), so this stays pure.
 */
export function makeLine(raw, { id = '', who = '', at = 0 } = {}) {
  const text = lineText(raw);
  if (!text || !id) return null;
  return cleanLine({ id, who, text, at });
}

/**
 * One writer's list with a line added: cleaned, the same id not twice, in
 * time order, and only the newest `keep`.
 */
export function addLine(list, line, keep = THREAD_KEEP) {
  const add = cleanLine(line);
  const out = (Array.isArray(list) ? list : []).map(cleanLine).filter(l => l.id && l.id !== add.id);
  if (add.id && add.text) out.push(add);
  out.sort(byTime);
  return keep > 0 ? out.slice(-keep) : out;
}

/** One writer's list without one line. */
export const dropLine = (list, lineId) =>
  (Array.isArray(list) ? list : []).map(cleanLine).filter(l => l.id && l.id !== lineId);

const byTime = (a, b) => (a.at - b.at) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * Everybody's lines on one entry as one list, oldest first, each knowing
 * whose it is (`uid`). A key that is not a list, or a line with no text, is
 * skipped rather than drawn empty.
 */
export function threadLines(map) {
  const out = [];
  for (const [uid, list] of Object.entries(map && typeof map === 'object' ? map : {})) {
    if (!Array.isArray(list)) continue;
    for (const l of list) {
      const c = cleanLine(l);
      if (c.id && c.text) out.push({ ...c, uid });
    }
  }
  return out.sort(byTime);
}

/**
 * Two thread lists as one, by id: lines the Narrator's table kept when an
 * entry was hidden, and the room's lines now. The room's copy wins a tie.
 */
export function mergeThread(kept, room) {
  const by = new Map();
  for (const l of [...(kept || []), ...(room || [])]) {
    if (!l?.id) continue;
    by.set(l.id, { ...cleanLine(l), uid: String(l.uid || '') });
  }
  return [...by.values()].filter(l => l.text).sort(byTime);
}

/** One writer's lines, as the field-path update that writes only theirs. */
export const threadUpdate = (uid, list) => ({ [`thread.${uid}`]: (list || []).map(cleanLine) });

/**
 * The update that posts one line. While the writer has room, the line is
 * added with Firestore's arrayUnion (`union`), not by writing back the list
 * this screen last read: one account on two screens (the table and a phone,
 * or two windows in one browser profile) would otherwise each write the
 * list without the other's newest line, and that line was lost. At the
 * cap, or with no `union`, it falls back to the trimmed list.
 */
export function threadAdd(uid, list, line, union, keep = THREAD_KEEP) {
  const add = cleanLine(line);
  const have = Array.isArray(list) ? list : [];
  if (typeof union === 'function' && have.length < keep && !have.some(l => l?.id === add.id)) {
    return { [`thread.${uid}`]: union(add) };
  }
  return threadUpdate(uid, addLine(have, add, keep));
}

/**
 * The update that takes one line off. The line as it was read is removed
 * with arrayRemove (`remove`), so a line the writer posted since this
 * screen last read survives. With no `remove`, or a line not found, the
 * list is written without it.
 */
export function threadDrop(uid, list, lineId, remove) {
  const have = Array.isArray(list) ? list : [];
  const hit = have.filter(l => l?.id === lineId);
  if (typeof remove === 'function' && hit.length) return { [`thread.${uid}`]: remove(...hit) };
  return threadUpdate(uid, dropLine(have, lineId));
}

/**
 * May this viewer post on this entry? Only on a shared entry (a Narrator-only
 * entry has no room copy to hold a thread), only if they can read it, and
 * only with a uid to file the line under. The Narrator's Player view is
 * nobody, so it reads the thread and posts nothing.
 */
export function mayPost(entry, viewer = {}) {
  if (!isShared(entry)) return false;
  if (!isUid(viewer?.uid)) return false;
  return !!viewer?.narrator || canSee(entry, viewer);
}

/** May this viewer take a line off? Their own always; the Narrator anyone's. */
export function mayRemoveLine(line, viewer = {}) {
  if (viewer?.narrator) return true;
  return isUid(viewer?.uid) && line?.uid === viewer.uid;
}
