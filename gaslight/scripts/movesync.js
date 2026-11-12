/* Whose move wins when the Narrator and a player both move a player's token.

   Two documents say where a player's token is: the Narrator's board
   (rooms/{CODE}/board/{sceneId}) and the player's own moves document
   (rooms/{CODE}/moves/{uid}). Each screen used to trust one of them blindly:
   the player's browser kept its own position over every board, and the
   Narrator's browser took the moves document's position on every snapshot of
   it, a note change or a reload included. A Narrator's move never reached the
   player, and a stale moves document could undo it. The two screens ended up
   with the token in different places.

   The rule now: the most recent move wins, on both screens. Every move of a
   player's token carries a stamp, `movedAt` on the token and `at` on the moves
   document. A stamp is the clock time, or one more than the last stamp the
   mover had seen if that is later, so a move made after seeing another always
   beats it even when the two machines' clocks disagree.

   No DOM, no Firebase, no `state`: everything comes in as arguments, so the
   rules can be tested in node. */

const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** The stamp for a new move: now, or one past the last stamp seen, whichever is later. */
export const moveStamp = (now, prev) => Math.max(num(now), num(prev) + 1);

/** Is the incoming stamp newer than the current one? A missing stamp is 0, never newer. */
export const newerMove = (incoming, current) => num(incoming) > num(current);

/**
 * The token a player's move is about: one carrying their uid. When more than
 * one does (a token placed twice for the same account), the one named by
 * `itemId` wins, so a move never lands on the wrong body; otherwise the first.
 */
export function ownToken(items, uid, itemId = '') {
  if (!uid) return null;
  const theirs = (items || []).filter(i => i && i.playerUid === uid);
  return (itemId && theirs.find(i => i.id === itemId)) || theirs[0] || null;
}

/**
 * A player's browser taking a board: mark which token is theirs. Exactly one:
 * any board token that already carries the player's own character id loses it
 * first, since a second token under their hand would move on their screen
 * and nowhere else. Returns the bound token, or null.
 */
export function bindOwn(items, uid, preferId, charId) {
  for (const i of items || []) if (i && i.charId === charId) delete i.charId;
  const mine = ownToken(items, uid, preferId);
  if (mine) mine.charId = charId;
  return mine;
}

/**
 * The Narrator reading a player's moves document: should its position go on
 * this token? Yes for a token not on the map yet, and otherwise only when the
 * document's move is newer than the token's last move (the same place with a
 * newer stamp is still taken, so the stamps agree). A document with no
 * position (a Companion note) never moves anything.
 * @param {object|null} it   the token, or null when there is none yet
 * @param {object} move      the moves document
 */
export function takesMove(it, move) {
  if (!move || !Number.isFinite(move.x) || !Number.isFinite(move.y)) return false;
  if (!it) return true;
  return newerMove(move.at, it.movedAt);
}

/**
 * The Narrator stamping the player tokens it moved itself. `known` maps a
 * token's id to the position it last had in a board or a player's move; a
 * player token that stands anywhere else was moved on this screen (a drag, an
 * arrow key, undo, a card) and gets a new stamp. Tokens seen for the first
 * time are only remembered. Mutates the tokens and `known`.
 * @returns {number} how many were stamped
 */
export function stampNarratorMoves(items, known, now) {
  let n = 0;
  for (const it of items || []) {
    if (!it?.playerUid) continue;
    const at = `${it.x},${it.y}`;
    const was = known.get(it.id);
    if (was !== undefined && was !== at) { it.movedAt = moveStamp(now, it.movedAt); n++; }
    known.set(it.id, at);
  }
  return n;
}

/** Remember where a token is now, so the next stamping pass does not count it as moved. */
export const rememberAt = (known, it) => { if (it) known.set(it.id, `${it.x},${it.y}`); };

/**
 * A player's browser taking a board: where does their own token stand? The
 * board's copy, unless this browser holds a newer move the board has not
 * caught up with yet (sent, and not yet back from the Narrator).
 * @param {object|null} local  this browser's token before the board, or null
 * @param {object} board       the board's copy of it
 * @returns {{x:number, y:number, movedAt:number}}
 */
export function settleOwn(local, board) {
  if (local && newerMove(local.movedAt, board?.movedAt)) {
    return { x: local.x, y: local.y, movedAt: num(local.movedAt) };
  }
  return { x: board.x, y: board.y, movedAt: num(board.movedAt) };
}
