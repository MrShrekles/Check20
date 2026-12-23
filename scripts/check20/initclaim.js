/* A player sets their own initiative (user, 2026-12-23: "I'm very for people
   being able to edit things that affect them").

   The player writes it into their own moves document, beside their token's
   position and note (rooms/{CODE}/moves/{uid}). The Narrator's table puts it
   in the order and publishes the board, so every screen agrees. The table is
   the only writer of the order; a player only ever asks.

   Pure: no DOM, no Firestore. */

/** Initiative is a d20 and a modifier; this keeps a typo from wrecking the order. */
export const clampInit = v => Math.max(-99, Math.min(99, Math.round(Number(v) || 0)));

/** The fields a player merges into their moves document. */
export const initMove = (val, name = '', at = Date.now()) =>
  ({ initVal: clampInit(val), initName: String(name || '').slice(0, 60), initAt: at });

/**
 * Put a player's initiative into the order. Returns true if it changed.
 *
 * Each claim is taken once: the combatant keeps the claim's time (`initAt`),
 * so reading the document again (a reload, a note change) does not undo a
 * Narrator's later edit. A claim older than the last Clear is a finished
 * fight's and is ignored, so clearing the order does not bring players back.
 *
 * @param {{list: object[], round?: number, clearedAt?: number}} init  state.init
 * @param {string} uid   the player's account
 * @param {object} move  their moves document
 * @param {object} [tok] their token on the map, if they have one
 */
export function applyInitClaim(init, uid, move, tok = null) {
  const at = Number(move?.initAt) || 0;
  if (!init || !uid || !at || move.initVal == null) return false;
  if (at <= (Number(init.clearedAt) || 0)) return false;
  const list = init.list ||= [];
  const name = String(move.initName || tok?.name || 'Player');
  let c = list.find(x => x.uid === uid)
    || (tok && list.find(x => (tok.id && x.itemId === tok.id) || (tok.charId && x.charId === tok.charId)))
    || list.find(x => !x.uid && x.name === name);
  if (c && at <= (Number(c.initAt) || 0)) return false;
  const val = clampInit(move.initVal);
  if (c) Object.assign(c, { val, uid, initAt: at });
  else {
    c = { name, val, uid, initAt: at };
    if (tok?.id) c.itemId = tok.id;
    list.push(c);
  }
  list.sort((a, b) => b.val - a.val);
  init.round ||= 1;
  return true;
}
