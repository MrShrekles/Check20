/* Polls, in the companion's shape.

   The narrator's tools on the website post a poll into the room's chat, and a
   phone draws it as a card you vote on. Gaslight drew the same message as a
   line of plain text with no options, so anybody at the table could see a
   question being asked and had no way to answer it.

     rooms/{CODE}/chat/{id}   { type: 'poll', text, options: [..], votes: { uid: option } }

   A vote is a write to one field of the poll's own document, `votes.{uid}`,
   which is what the companion does. One vote each, changeable, never two:
   the uid is the key, so voting again replaces the first.

   The tally is pure so the tests can hold it; the vote reaches for Firebase. */

import { session } from './session.js';

/* What a poll says right now. The tally moved to the shared card model in
   G0.6, so the phone counts votes the same way; re-exported for the tests. */
export { pollTally } from '../../scripts/check20/cards.js';

/**
 * `/poll Question | One | Two | Three` — the narrator's way to ask, since the
 * companion's poll form lives on a page Gaslight replaces. Null if the line is
 * not a usable poll: a question needs at least two answers to be one.
 */
export function parsePoll(line) {
  const m = String(line || '').match(/^\/poll\s+(.+)$/i);
  if (!m) return null;
  const [text, ...rest] = m[1].split('|').map(s => s.trim());
  const options = [...new Set(rest.filter(Boolean))].slice(0, 8);
  if (!text || options.length < 2) return null;
  return { type: 'poll', text, options, votes: {} };
}

/** Cast this browser's vote. The message keeps it at once; the room follows.
    `uid` is the one the card was drawn with, so the bar lights where you clicked. */
export async function vote(m, choice, uid) {
  const a = globalThis.__arc;
  if (!m || !choice || !uid) return false;
  m.votes = { ...(m.votes || {}), [uid]: choice };
  if (!m.rid || !a?.db || !session.room) return true;   // offline: a poll for one
  try {
    await a.updateDoc(a.doc(a.db, 'rooms', session.room, 'chat', m.rid), { [`votes.${a.uid}`]: choice });
    return true;
  } catch (err) {
    console.warn('[gaslight] vote:', err);
    return false;
  }
}
