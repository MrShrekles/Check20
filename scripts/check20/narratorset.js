/* The Narrator changing a Companion player's wounds and armor from the map
   (one-sheet S6b, A2).

   A token the Narrator places for somebody on the Companion carries only
   `playerUid`: their character lives on their phone, not on the table. What
   the table knows of them is the summary they write to
   `rooms/{CODE}/players/{uid}` (playerSummary in shape.js): name, wounds,
   armor, conditions. So the token's ring, hover and card read that.

   The way back is the same document, which the Narrator may write (the room
   rules allow its owner and the room's Narrator). The table writes
   `narratorSet: { wounds?, armor?, at }`, absolute values, and the phone,
   which already listens to the players collection, applies any set newer than
   the last it took and then writes its summary back as usual. Absolute rather
   than a change: a snapshot delivered twice applies once, and the Narrator
   steps from what they see.

   Pure: no DOM, no storage. */

import { throughArmour } from './rules.js';

export const NARRATOR_SET = 'narratorSet';

const whole = v => (Number.isFinite(+v) && v !== null && v !== '' ? Math.round(+v) : null);

/** What the table shows of a player from their presence summary, or null. */
export function presenceVitals(p) {
  if (!p) return null;
  const max = whole(p.woundsMax);
  const cur = whole(p.woundsCur);
  if (max === null && cur === null) return null;
  return {
    woundsCur: Math.max(0, cur ?? max ?? 0),
    woundsMax: Math.max(0, max ?? 0),
    armor: Math.max(0, whole(p.armor) ?? 0),
    conditions: Array.isArray(p.conditions) ? p.conditions.map(String) : [],
  };
}

/** Wounds left as a fraction 0..1, or null with no ceiling to measure by. */
export function presenceFraction(p) {
  const v = presenceVitals(p);
  if (!v || !(v.woundsMax > 0)) return null;
  return Math.max(0, Math.min(1, v.woundsCur / v.woundsMax));
}

/**
 * One step on a player's wounds or armor, as the field to write onto their
 * players document. `which` is 'wounds' or 'armor'; wounds stay within
 * 0..max (when the max is known), armor at 0 or more. Null when nothing moves.
 */
export function stepPlayer(p, which, delta, now = Date.now()) {
  const v = presenceVitals(p);
  if (!v || !['wounds', 'armor'].includes(which)) return null;
  const d = whole(delta) || 0;
  if (!d) return null;
  if (which === 'wounds') {
    const hi = v.woundsMax > 0 ? v.woundsMax : Infinity;
    const next = Math.max(0, Math.min(hi, v.woundsCur + d));
    if (next === v.woundsCur) return null;
    return { [NARRATOR_SET]: { wounds: next, at: now } };
  }
  const next = Math.max(0, v.armor + d);
  if (next === v.armor) return null;
  return { [NARRATOR_SET]: { armor: next, at: now } };
}

/** Damage from the map: armor absorbs first, as applyDamage does. Null for
    an amount that is not a positive number. */
export function damagePlayer(p, amount, now = Date.now()) {
  const v = presenceVitals(p);
  if (!v) return null;
  const r = throughArmour(v.armor, v.woundsCur, amount);
  if (!r) return null;
  return { [NARRATOR_SET]: { wounds: r.wounds, armor: r.armor, at: now } };
}

/** The presence summary as it reads once `patch` (from stepPlayer) lands. */
export function withSet(p, patch) {
  const s = patch?.[NARRATOR_SET];
  if (!p || !s) return p;
  const out = { ...p };
  if (whole(s.wounds) !== null) out.woundsCur = whole(s.wounds);
  if (whole(s.armor) !== null) out.armor = whole(s.armor);
  return out;
}

/**
 * The set on a player's own document that the phone has not yet taken, or
 * null. `lastAt` is the `at` of the last one taken.
 */
export function pendingSet(doc, lastAt = 0) {
  const s = doc?.[NARRATOR_SET];
  const at = whole(s?.at);
  if (!s || at === null || at <= (+lastAt || 0)) return null;
  const out = { at };
  if (whole(s.wounds) !== null) out.wounds = Math.max(0, whole(s.wounds));
  if (whole(s.armor) !== null) out.armor = Math.max(0, whole(s.armor));
  return 'wounds' in out || 'armor' in out ? out : null;
}

/**
 * A set as the phone takes it, against what it has now: the new wounds and
 * armor (armor no higher than its maximum when that is known) and what it
 * means for Injured, as applyDamage and heal decide it: down to 0 adds it,
 * up from 0 clears it, anything else leaves it be (true, false or null).
 */
export function takeSet(cur, set) {
  const out = { wounds: cur.wounds, armor: cur.armor, injured: null };
  if (!set) return out;
  if ('wounds' in set) {
    const hi = cur.woundsMax > 0 ? cur.woundsMax : Infinity;
    out.wounds = Math.max(0, Math.min(hi, set.wounds));
    if (out.wounds <= 0 && cur.wounds > 0) out.injured = true;
    else if (out.wounds > 0 && out.wounds > cur.wounds) out.injured = false;
  }
  if ('armor' in set) {
    const hi = cur.armorMax > 0 ? cur.armorMax : Infinity;
    out.armor = Math.max(0, Math.min(hi, set.armor));
  }
  return out;
}
