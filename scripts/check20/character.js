/* The Check20 rules, read off the table's character shape.

   rules.js holds the rules on plain numbers; this is the same rules applied to
   a character as Gaslight keeps one — checks as a map, `res.hp`, `res.mana`,
   `progression.gains` — which is also the shape G0.3 expects both apps to
   share. Moved out of gaslight/scripts/character.js in G0.2; Gaslight's file
   re-exports all of it, so nothing that imported it there had to change.

   Pure, apart from one hook: the class text Mana and the casting check are read
   from (D13) is data an app loads at runtime, and threading it through every
   call that ends in manaMax() — reconcile, the roster, the recovery buttons,
   the step-gain modal — would touch forty places for one fact. So an app says
   once where to find it, with setClassSources(), and everything here asks. With
   no source set, a character reads as one whose class says nothing, which is
   what the tests and an unloaded page both want. */

import {
  CHECK_KEYS, ALL_CHECKS, capCheck, checkLabel, woundsFrom, manaFrom, movementFrom, lowLightFrom, bulkBaseFrom,
  throughArmour, healTo, gainsHeld, checkGainIn, manaGainIn, classResGainIn, unassignedIn,
  CHECK_CAP,
} from './rules.js';
import { detectSpellcasting, detectNoArmorPenalty } from './detect.js';
import { activeGear, qtyOf } from './inventory.js';

/* ---- where the class text comes from ---- */

let sourcesFor = null;

/**
 * Tell the rules how to find a character's class text.
 * @param {(ch: object) => ({text: string, from: string}[] | null)} fn
 *   spellcastingSources() for this character, or null when the class data
 *   has not loaded yet — which is not the same as a class that says nothing,
 *   and reconcile() leaves Mana alone until it knows.
 */
export function setClassSources(fn) { sourcesFor = typeof fn === 'function' ? fn : null; }

export const classSourcesOf = ch => (sourcesFor ? sourcesFor(ch) : []);

/** What the class text says about Mana and casting, or null if it is not loaded. */
export function spellcastingOf(ch) {
  const src = classSourcesOf(ch);
  return src == null ? null : detectSpellcasting(src);
}

/* ---- checks ---- */

const mod = (ch, key) => ch?.checks?.[key]?.mod || 0;
const bonusOf = (ch, key) => ch?.checks?.[key]?.bonus || 0;

/** mod + manual bonus + armor bonus + step grants, capped at 15: what you roll with. */
export function checkTotal(ch, key) {
  const c = ch?.checks?.[key];
  if (!c) return 0;
  return capCheck((c.mod || 0) + (c.bonus || 0) + (c.armorBonus || 0) + checkGain(ch, key));
}

/** A check that is already at the cap cannot take another point. */
export const checkAtCap = (ch, key) => checkTotal(ch, key) >= CHECK_CAP;

/** Every check total added together — the number a narrator eyeballs. */
export const checkPointsTotal = ch => CHECK_KEYS.reduce((n, k) => n + checkTotal(ch, k), 0);

/* ---- what steps grant ---- */

export const allGains = ch => gainsHeld(ch?.progression);
export const checkGain = (ch, key) => checkGainIn(ch?.progression, key);
export const manaGain = ch => manaGainIn(ch?.progression);
export const classResGain = ch => classResGainIn(ch?.progression);
export const unassignedSteps = ch => unassignedIn(ch?.progression);

/* ---- wounds, movement, low light ---- */

/* A number off a gear row, which may be a string ("-5" from the catalogue's
   movePenalty) or empty. */
const gearNum = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
const sumEquip = (ch, ...fields) => activeGear(ch)
  .reduce((n, e) => n + fields.reduce((m, f) => m + gearNum(e[f]), 0), 0);

/** Feet that worn gear adds to movement: `moveMod`, plus armor's `movePenalty`
    (the catalogue's -5 / -10 / -20). Only what counts (activeGear) counts. */
export const equipMoveBonus = (ch, { noArmorPenalty } = {}) => {
  const free = noArmorPenalty ?? freeOfArmorPenalty(ch);
  return activeGear(ch).reduce((n, e) => {
    const pen = gearNum(e.movePenalty);
    return n + gearNum(e.moveMod) + (free && isArmor(e) && pen < 0 ? 0 : pen);
  }, 0);
};

/** Does the class text free this character from armor's penalties (the Tank's
    Heavy)? From the class text the table registers (setClassSources); the
    Companion passes `noArmorPenalty` itself. S6b A7. */
export const freeOfArmorPenalty = ch => !!(ch?.classKey && detectNoArmorPenalty(classSourcesOf(ch) || []));

/** Feet that worn gear adds to low light. */
export const equipLowlightBonus = ch => sumEquip(ch, 'lowlightMod');

/** Wounds max = Agility + Strength + Survival + manual bonus, floored at 1. */
export function woundsMax(ch) {
  return woundsFrom({ agi: mod(ch, 'agi'), str: mod(ch, 'str'), sur: mod(ch, 'sur'), bonus: ch?.res?.hp?.bonus || 0 });
}

/** Base 30 ft, +5 ft per 2 Agility. */
export const movement = (ch, opts) => movementFrom(mod(ch, 'agi'), (ch?.moveMod || 0) + equipMoveBonus(ch, opts));

/** Base 30 ft, +5 ft per 2 Observation. */
export const lowLight = ch => lowLightFrom(mod(ch, 'obs'), (ch?.lowlightMod || 0) + equipLowlightBonus(ch));

/* ---- gear: armor, check bonuses, bulk (one-sheet S3) ----

   Gear feeds back into the sheet: armor and shield ratings make the armor
   maximum, and "Stealth +1" style strings on worn gear move the matching
   check. Both apps call recalcGear(); the table on its own character, the
   Companion through phoneGearView(), so there is one rule and not two. */

/** Pull "Stealth +1, Agility-2" out of a string, keyed by check. Two mentions
    of one check add up.

    "Magic -1" means the spellcasting check (ruled 2026-11-10): whichever check
    this character casts with. Given `castKey`, a Magic mod lands on that
    check; without one it is ignored, as any word that is not a check is. */
export function parseCheckMods(text, castKey = null) {
  const out = {};
  if (!text) return out;
  const add = (key, re) => {
    for (const m of String(text).matchAll(re)) out[key] = (out[key] || 0) + parseInt(m[1], 10);
  };
  for (const { key, label } of ALL_CHECKS) add(key, new RegExp(label + String.raw`\s*([+-]\d+)`, 'gi'));
  if (castKey && CHECK_KEYS.includes(castKey)) add(castKey, /\bMagic\s*([+-]\d+)/gi);
  return out;
}

/** Armor and shields both count toward the armor maximum. */
export const isArmor = it => !!it && (it.category === 'armor' || it.category === 'shield');

/** An armor or shield row's rating: `armor` (the table's and the catalogue's
    name), else `armorRating` (the phone's), else "N Armor" at the start of the
    notes. */
export function armorRating(it) {
  const a = +it?.armor;
  if (a) return a;
  const r = +it?.armorRating;
  if (r) return r;
  const m = String(it?.notes || '').match(/^\s*(\d+)\s*Armor/i);
  return m ? parseInt(m[1], 10) : 0;
}

/**
 * Recompute every check's armorBonus and the armor maximum from equipment.
 *
 * The maximum is what worn armor and shields give plus `res.armor.bonus`, the
 * extra a player or Narrator sets by hand (natural armor, a spell, an NPC).
 * The bonus is synced; the maximum is worked out on each app. A character
 * saved before the bonus existed gets one, once: an NPC with a hand-set
 * maximum and no armor keeps that maximum as its bonus; anyone else gets 0.
 *
 * A pool that was blank (0 of 0) fills to the new maximum. Otherwise current
 * moves by as much as the maximum moved, within 0..max: putting armor on adds
 * its points, taking it off removes them, and damage it took stays taken
 * across a swap. (S6b A3: current used to be kept and only clamped, so putting
 * armor on showed no change until the pool had passed through 0 of 0.)
 *
 * Takes the table's shape (`ch.checks[key]`, `ch.res.armor`, `ch.equipment`).
 * @returns {{ gear: number, bonus: number, max: number }}
 */
export function recalcGear(ch, { noArmorPenalty, castKey } = {}) {
  const checks = ch.checks || {};
  for (const k of CHECK_KEYS) if (checks[k]) checks[k].armorBonus = 0;
  // "Suffer no penalties from wearing armor" (S6b A7): armor's minuses are
  // skipped, its pluses still count.
  const free = noArmorPenalty ?? freeOfArmorPenalty(ch);
  // "Magic -1" on gear moves the check this character casts with (S9).
  const cast = castKey || castingCheck(ch);

  let gear = 0;
  for (const it of activeGear(ch)) {
    if (isArmor(it)) gear += armorRating(it);
    // Structured bonuses apply from anything worn or carried. Free-text notes
    // are armor-only, so scratch notes on a gear item cannot move checks.
    const sources = [it.checkBonus, it.checkPenalty];
    if (isArmor(it)) sources.push(it.notes || '');
    for (const [key, val] of Object.entries(parseCheckMods(sources.filter(Boolean).join(', '), cast))) {
      if (free && isArmor(it) && val < 0) continue;
      if (checks[key]) checks[key].armorBonus = (checks[key].armorBonus || 0) + val;
    }
  }

  if (!ch.res || typeof ch.res !== 'object') ch.res = {};
  if (!ch.res.armor || typeof ch.res.armor !== 'object') ch.res.armor = { current: 0, max: 0 };
  const a = ch.res.armor;
  if (!Number.isFinite(a.bonus)) {
    // Owning armor (worn or not) meant the gear set the maximum before; with
    // none, the maximum was set by hand and becomes the bonus.
    const owns = (Array.isArray(ch.equipment) ? ch.equipment : []).some(isArmor);
    a.bonus = !owns && +a.max > 0 ? +a.max : 0;
  }
  const max = Math.max(0, gear + a.bonus);
  const was = +a.max || 0;
  const blank = !was && !(+a.current);
  a.max = max;
  a.current = blank ? max : Math.max(0, Math.min((+a.current || 0) + (max - was), max));
  return { gear, bonus: a.bonus, max };
}

/**
 * The phone's state seen in the table's shape, for recalcGear(): `checks` is
 * a map onto the phone's own check objects and `res.armor` is the phone's own
 * armor object, so every write lands in place on the phone's state.
 */
export function phoneGearView(st) {
  const s = st || {};
  const checks = {};
  for (const c of [...(s.checks?.physical || []), ...(s.checks?.mental || [])]) if (c?.key) checks[c.key] = c;
  if (!s.resources || typeof s.resources !== 'object') s.resources = {};
  if (!s.resources.armor || typeof s.resources.armor !== 'object') s.resources.armor = { current: 0, max: 0 };
  return {
    checks, res: { armor: s.resources.armor }, equipment: Array.isArray(s.equipment) ? s.equipment : [],
    // The override set by hand, so "Magic -1" finds the check it casts with (S9).
    castingCheck: s.char?.castingCheck || '',
  };
}

/**
 * Total bulk carried, and what it costs.
 *
 * Carried counts everything on the sheet, worn or packed, times its quantity.
 * A negative bulk never counts toward it. A bag (Side Pack, Backpack, Hefty
 * Pack, Demi-bag, Void-bag) has bulk 0 and a `carry` number, and adds that to
 * the limit instead (ruled 2026-11-17). An old save holds a Backpack at bulk
 * -5: with no `carry` of its own, a negative bulk reads as carry (no migration).
 * One bag of each type (ruled 2026-11-28): a bag names its `bagType` (Back,
 * Side, Magic, or any type added later), and only the biggest of each type
 * counts, so a Backpack and a Side Pack stack and two Backpacks do not. A bag
 * with no type counts on its own, times its quantity. Carried is enough; it
 * need not be equipped.
 * Hefty: up to 2 Hefty items before Pinned, plus `heftyCarry` from the bags
 * that count (the Hefty Pack's 1).
 * **The limit is 1 + the Strength CHECK, never below 1** (ruled 2026-11-17).
 * The check is not the Strength modifier: it is mod plus bonus, plus what
 * armor does to it, plus step grants, the number you would roll. So heavy
 * armor with a Strength penalty lowers what you can carry. Nothing about bulk
 * feeds back into a check, so there is no loop.
 *
 * @param {object} ch  the table's shape, or anything with `.equipment`
 * @param {number} [strTotal]  the Strength check total, when the caller works
 *   it out itself (the Companion, whose checks are not in this shape)
 * @returns {{ carried: number, base: number, carry: number, limit: number,
 *   over: boolean, exhausted: boolean, hefty: number, heftyLimit: number,
 *   heftyOver: boolean }}  `base` is 1 + Strength (at least 1), `carry` what
 *   bags add, `limit` the two together
 */
export function bulkStatus(ch, strTotal) {
  const items = Array.isArray(ch?.equipment) ? ch.equipment : [];
  const carried = items.reduce((n, e) => n + Math.max(0, gearNum(e?.bulk)) * qtyOf(e), 0);
  const bags = countedBags(items);
  const carry = bags.reduce((n, [e, q]) => n + carryOf(e) * q, 0);
  const str = Number.isFinite(strTotal) ? strTotal : checkTotal(ch, 'str');
  const base = bulkBaseFrom(str);
  const limit = base + carry;
  const hefty = items.reduce((n, e) => n + (isHefty(e) ? qtyOf(e) : 0), 0);
  const heftyLimit = HEFTY_LIMIT + bags.reduce((n, [e, q]) => n + heftyCarryOf(e) * q, 0);
  return {
    carried, base, carry, limit, over: carried > limit, exhausted: carried > limit * 2,
    hefty, heftyLimit, heftyOver: hefty > heftyLimit,
  };
}

/** Hefty items carried before Pinned, with no bag (glossary: Hefty). */
export const HEFTY_LIMIT = 2;

/* A save made before 2026-11-28 holds its bags without a type or the Hefty
   Pack's extra; these five read as the catalogue has them now. */
const OLD_BAGS = {
  'side pack': ['Side', 0], backpack: ['Back', 0], 'hefty pack': ['Back', 1],
  'demi-bag': ['Magic', 0], 'void-bag': ['Magic', 0],
};
const oldBag = e => OLD_BAGS[String(e?.name || '').trim().toLowerCase()];

/** A bag's type ('' for none): its own `bagType`, or an old save's catalogue bag. */
export function bagTypeOf(e) {
  return String(e?.bagType || '').trim() || (carryOf(e) ? oldBag(e)?.[0] || '' : '');
}

/** How many more Hefty items a bag lets you carry. */
export function heftyCarryOf(e) {
  return Math.max(0, gearNum(e?.heftyCarry)) || oldBag(e)?.[1] || 0;
}

/** Is this item Hefty (its flag, or the word in its properties)? */
export const isHefty = e => e?.hefty === true || /\bhefty\b/i.test(String(e?.properties || ''));

/** The bags that count, as [bag, times]: the biggest of each type once, and
    every untyped bag times its quantity. */
export function countedBags(items) {
  const best = new Map();
  const out = [];
  for (const e of items || []) {
    if (!carryOf(e) && !heftyCarryOf(e)) continue;
    const t = bagTypeOf(e).toLowerCase();
    if (!t) { out.push([e, qtyOf(e)]); continue; }
    const was = best.get(t);
    if (!was || carryOf(e) + heftyCarryOf(e) > carryOf(was) + heftyCarryOf(was)) best.set(t, e);
  }
  for (const e of best.values()) out.push([e, 1]);
  return out;
}

/** What one bag adds to the Bulk limit: its `carry`, or an old save's negative bulk. */
export function carryOf(e) {
  const c = gearNum(e?.carry);
  if (c) return Math.max(0, c);
  const b = gearNum(e?.bulk);
  return b < 0 ? -b : 0;
}

/* ---- the spellcasting check ----

   Show the default, say where it came from, allow the override. The override
   is `castingCheck` on the character, set under the cog on Health; without
   one, the class text decides; without that, Spirit. */

/** @returns {{ key: string, from: string|null, how: 'override'|'class'|'default' }} */
export function castingSource(ch) {
  if (ch?.castingCheck) return { key: ch.castingCheck, from: 'set by hand', how: 'override' };
  const found = spellcastingOf(ch)?.cast;
  if (found) return { key: found.key, from: found.from, how: 'class' };
  return { key: 'spi', from: null, how: 'default' };
}

export const castingCheck = ch => castingSource(ch).key;

/* ---- Mana ----

   floor(Spirit / 2), plus whatever the class text gives, plus step grants and
   any bonus. `res.mana.flat` overrides the Spirit and class parts outright;
   an empty one is null, not zero. See manaFrom() in rules.js for the sum. */

/** The maximum, its base, and the parts it is made of. */
export function manaInfo(ch) {
  const det = spellcastingOf(ch);
  const sb = det?.mana?.statBased;
  const statKey = sb ? (sb.check || castingCheck(ch)) : null;
  return manaFrom({
    spirit: mod(ch, 'spi') + bonusOf(ch, 'spi'),
    detected: det?.mana || null,
    castTotal: statKey ? checkTotal(ch, statKey) : 0,
    castLabel: statKey ? checkLabel(statKey) : '',
    flat: ch?.res?.mana?.flat,
    bonus: ch?.res?.mana?.bonus || 0,
    gain: manaGain(ch),
  });
}

/** Spirit and the class text, or the override; before bonus and grants. */
export const manaBase = ch => manaInfo(ch).base;

export const manaMax = ch => manaInfo(ch).max;

/** Can the maximum be trusted yet? Not while the class text is still loading:
    clamping a Boneclad's 9 Mana to Spirit's 3 because the page was slow would
    lose the 6 for good. */
export const manaKnown = ch =>
  Number.isFinite(ch?.res?.mana?.flat) || !ch?.classKey || classSourcesOf(ch) !== null;

/* ---- damage ---- */

/** Armor absorbs first, the remainder cuts into wounds. Returns a summary,
    or null if the amount was not a positive number. */
export function applyDamage(ch, amount) {
  const armor = ch.res.armor, hp = ch.res.hp;
  const r = throughArmour(armor.current || 0, hp.current || 0, amount);
  if (!r) return null;
  armor.current = r.armor;
  hp.current = r.wounds;
  // Reaching 0 wounds is the Injured condition: any further damage is Death.
  if (r.downed && !ch.conditions.includes('Injured')) ch.conditions.push('Injured');
  return { dmg: r.dmg, armorHit: r.armorHit, woundsHit: r.woundsHit, downed: r.downed };
}

/** Restore wounds, capped at the maximum. Clears Injured if it brings them up. */
export function heal(ch, amount) {
  const hp = ch.res.hp;
  const r = healTo(hp.current, woundsMax(ch), amount);
  if (!r) return null;
  hp.current = r.current;
  if (hp.current > 0) {
    const i = ch.conditions.indexOf('Injured');
    if (i >= 0) ch.conditions.splice(i, 1);
  }
  return { healed: r.healed };
}
