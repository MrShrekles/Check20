/* Copy and paste of tokens on the map (Ctrl+C, Ctrl+V): the Narrator's way to
   put down six of the same monster.

   Pure: what may be copied, and what a pasted copy looks like. tools.js does
   the keys, the undo and the drawing. */

/** Party characters and Companion players' tokens are one of a kind. */
export const copyable = it => !!it && it.kind === 'token' && !it.charId && !it.playerUid;

/* What belongs to the one creature, not to its kind: a copy starts fresh. */
const FRESH = ['taken', 'conditions', 'condRounds', 'condClears', 'cover', 'movedAt', 'note', 'playerNote', 'stances'];

/**
 * Fresh copies of `items`, moved by (dx, dy) world units, each with a new id
 * from `newId()`. The originals are not touched. Stats, look, size, layer and
 * whether players see it are kept.
 */
export function pasteCopies(items, { dx = 0, dy = 0, newId } = {}) {
  return (items || []).filter(copyable).map(it => {
    const c = structuredClone(it);
    for (const k of FRESH) delete c[k];
    c.id = newId();
    c.x = (+it.x || 0) + dx;
    c.y = (+it.y || 0) + dy;
    return c;
  });
}
