/* Provoke, when somebody walks away (ruled 2026-11-15, R8).

   Provoke is an Off-Action with two triggers. A missed attack is the roll
   card's business (scripts/check20/cards.js). The other is here: a creature
   that willingly moves out of an enemy's melee range, without Disengaging,
   can be Provoked by that enemy.

   The table cannot know whether a move was willing or whether the mover
   Disengaged first, so it does not roll anything. It says so in the chat, once
   per enemy left behind, and the people at the table decide. Only while a
   fight is running: outside one, tokens walk past each other all day.

   Sides are the same two the turn order uses: the party (a player's token or
   one of their minions) and everybody else. A token the table cannot see is
   left out, so a hidden creature is never given away by a chat line.

   `leftMelee` is pure. `sayProvokes` is the glue tools.js calls on release. */

import { tokenFeet } from './ranges.js';

/** Melee range: 5 ft or touching (data/glossary.json, Melee Range). */
export const MELEE_FT = 5;

const partySide = it => !!(it?.charId || it?.minionOf);

/**
 * Who a move walked away from.
 * @param {object[]} before  where the moved things were: [{ id, x, y }]
 * @param {object[]} items   every item on the scene, as it stands now
 * @param {object} opts      { gridSize, per, iso, diag } as tokenFeet takes them,
 *                           and `hidden(it)`: true for a token the table cannot see
 * @returns {{mover: object, foe: object}[]}  one per enemy left behind
 */
export function leftMelee(before = [], items = [], opts = {}) {
  const { hidden = () => false, ...measure } = opts;
  const tokens = items.filter(it => it?.kind === 'token' && !hidden(it));
  const movedIds = new Set(before.map(b => b.id));
  const out = [];
  for (const was of before) {
    const mover = tokens.find(t => t.id === was.id);
    if (!mover) continue;
    const then = { ...mover, x: was.x, y: was.y };
    for (const foe of tokens) {
      if (foe === mover || partySide(foe) === partySide(mover)) continue;
      // Two things dragged together keep their spacing: neither left the other.
      if (movedIds.has(foe.id)) continue;
      const near = t => tokenFeet(t, foe, measure) <= MELEE_FT + 1e-6;
      if (near(then) && !near(mover)) out.push({ mover, foe });
    }
  }
  return out;
}

const nameOf = it => String(it?.name || '').trim() || 'A token';

/** The chat line for one of them. */
export const provokeLine = ({ mover, foe }) =>
  `${nameOf(mover)} left ${nameOf(foe)}'s melee range. ${nameOf(foe)} may Provoke (Off-Action) unless ${nameOf(mover)} Disengaged.`;
