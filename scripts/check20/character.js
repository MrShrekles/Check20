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
  CHECK_KEYS, capCheck, checkLabel, woundsFrom, manaFrom, movementFrom, lowLightFrom,
  throughArmour, healTo, gainsHeld, checkGainIn, manaGainIn, classResGainIn, unassignedIn,
  CHECK_CAP,
} from './rules.js';
import { detectSpellcasting } from './detect.js';
import { activeGear } from './inventory.js';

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

/** mod + manual bonus + armour bonus + step grants, capped at 15: what you roll with. */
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

const sumEquip = (ch, field) => activeGear(ch).reduce((n, e) => n + (e[field] || 0), 0);

/** Wounds max = Agility + Strength + Survival + manual bonus, floored at 1. */
export function woundsMax(ch) {
  return woundsFrom({ agi: mod(ch, 'agi'), str: mod(ch, 'str'), sur: mod(ch, 'sur'), bonus: ch?.res?.hp?.bonus || 0 });
}

/** Base 30 ft, +5 ft per 2 Agility. */
export const movement = ch => movementFrom(mod(ch, 'agi'), (ch?.moveMod || 0) + sumEquip(ch, 'moveMod'));

/** Base 30 ft, +5 ft per 2 Observation. */
export const lowLight = ch => lowLightFrom(mod(ch, 'obs'), (ch?.lowlightMod || 0) + sumEquip(ch, 'lowlightMod'));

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

/** Armour absorbs first, the remainder cuts into wounds. Returns a summary,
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
