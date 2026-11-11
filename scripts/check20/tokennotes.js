/* Notes on a token: who may read them, and the player's own (B14b).

   A token has had the Narrator's note since G3 (`it.note`, see
   gaslight/scripts/tokennote.js): the Narrator writes it, a player reads it on
   their own token and on no one else's. B14b gives the player a note of their
   own on their own token, `it.playerNote`: "holding the door", "out of arrows",
   "on watch". It is a separate field, so a player can never write over what the
   Narrator wrote there.

   The board is the Narrator's, and a player writes exactly one thing to the
   room: their own `rooms/{CODE}/moves/{uid}` document. So that is where the
   note goes, as two more fields merged into it beside the position:

     moves/{uid}   { ...position, playerNote: 'holding the door', noteAt: ms }

   The Narrator's table reads it with the moves it already listens to, puts it
   on every token that player has claimed, and publishes the board, which is
   how everyone else's screen hears of it. A Companion player, who never moves
   a token, writes the two note fields alone.

   **Who reads it** is the same rule as the Narrator's note, `noteReadable`,
   moved here from tokennote.js so both kinds share it: the Narrator always; a
   player on their own token only.

   Pure: no DOM, no storage, no imports. */

/** Long enough for a line, short enough for a chip. */
export const PLAYER_NOTE_MAX = 140;

/**
 * May whoever is looking read the notes on this token?
 * @param {object} it
 * @param {boolean} asPlayer  a player, or the Narrator's player view
 * @param {string} ownCharId  the id a player's own token is bound to
 */
export const noteReadable = (it, asPlayer, ownCharId) =>
  !asPlayer || (!!it?.charId && it.charId === ownCharId);

/** One line, trimmed and capped: what a player's note may be. */
export const cleanPlayerNote = text =>
  String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, PLAYER_NOTE_MAX);

/** The player's note on a token, or ''. */
export const playerNoteOf = it => cleanPlayerNote(it?.playerNote);

/** Set or clear the player's note. An empty one is taken off the token.
    True when it changed. */
export function setPlayerNote(it, text) {
  if (!it) return false;
  const v = cleanPlayerNote(text);
  const was = playerNoteOf(it);
  if (v) it.playerNote = v;
  else delete it.playerNote;
  return v !== was;
}

/** The fields a player merges into their own moves document to say their note. */
export const noteMove = (text, at = Date.now()) => ({ playerNote: cleanPlayerNote(text), noteAt: at });

/**
 * The Narrator reading a player's moves document: the note goes on every token
 * that player has claimed, on any page. A document without the field (one
 * written before B14b, or a position alone) says nothing about the note.
 * @returns {number} how many tokens changed
 */
export function applyMoveNote(items, uid, move) {
  if (!uid || !move || typeof move.playerNote !== 'string') return 0;
  let n = 0;
  for (const it of items || []) {
    if (it?.kind === 'token' && it.playerUid === uid && setPlayerNote(it, move.playerNote)) n++;
  }
  return n;
}

/**
 * The notes a viewer may read on a token, the Narrator's first:
 * [{ from: 'narrator' | 'player', text }]. Nothing for a viewer the rule
 * keeps out.
 */
export function readableNotes(it, asPlayer, ownCharId) {
  if (!it || !noteReadable(it, asPlayer, ownCharId)) return [];
  const out = [];
  const n = String(it.note ?? '').trim();
  if (n) out.push({ from: 'narrator', text: n });
  const p = playerNoteOf(it);
  if (p) out.push({ from: 'player', text: p });
  return out;
}

/** A note cut to fit a chip: one line, ending in an ellipsis when cut. */
export function noteSnippet(text, max = 28) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  return s.slice(0, Math.max(1, max - 1)).replace(/\s+\S*$/, '') + '…';
}

/**
 * The notes as one mark on a chip (the order's strip, the group card): the
 * player's own leads, since it is the one that changes in play, and the hover
 * has every note the viewer may read. Null when there is none.
 * @param {{from: string, text: string}[]} notes  from readableNotes
 */
export function noteMark(notes, max = 28) {
  if (!notes?.length) return null;
  const lead = notes.find(n => n.from === 'player') || notes[0];
  return {
    short: noteSnippet(lead.text, max),
    full: notes.map(n => `${n.from === 'player' ? 'Player' : 'Narrator'}: ${n.text}`).join('\n'),
    player: lead.from === 'player',
  };
}
