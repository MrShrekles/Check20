/* A token's own stat block. No DOM, so the tests can reach every rule.

   A token on the map could be one of three things and only two of them worked.
   A character token has the sheet behind it and a monster token has the book.
   A token that was neither — one dropped with the token tool and given a
   colour and a mark — had nowhere to put a number. It could not be rolled, it
   could not be hurt, and it could not take a turn, which made it a sticker
   rather than a thing in the fight.

   So a custom token carries its block itself, in `it.stat`. On the token
   rather than in a book, because that is the whole point of a custom one: two
   of them with the same name are allowed to be different, and editing one must
   not reach into the other.

   **Physical and Mental are two halves of one budget, and the budget is PL.**
   That is the monster book's rule — 97 of its 99 entries have
   check_physical + check_mental === pl — and a custom token is a monster the
   narrator wrote, so it follows the same one. Only Physical is stored and
   Mental is whatever is left, which makes the rule unbreakable rather than
   merely enforced: there is no second number to drift out of step. */

import { monsterFeatureList } from '../../scripts/check20/monsterfeatures.js';
import { DEFENSE_KINDS, defensesOf } from '../../scripts/check20/monsterdefenses.js';

export const MAX_PL = 40;
export const CHECK_KEYS = ['physical', 'mental'];
export const CHECK_LABEL = { physical: 'Physical', mental: 'Mental' };

const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const str = v => String(v ?? '').trim();

/** Does this token carry a block of its own? */
export const hasStat = it => !!it?.stat;

/** Can this token stand for somebody — a character, a monster, or its own? */
export const isSomebody = it => !!(it && it.kind === 'token' && (it.charId || it.monster || it.stat));

/* ---- the block ---- */

/**
 * A new block. Everything is optional, so `makeStat()` is a blank one and
 * `makeStat(other)` is a copy with the same rules applied to it.
 */
export function makeStat(seed = {}) {
  const pl = clamp(Math.round(num(seed.pl)), 0, MAX_PL);
  return {
    pl,
    /* Physical takes the whole budget unless told otherwise. Something has to,
       the halves have to add up, and a thing with power and no leaning stated
       is more often muscle than mind. */
    physical: clamp(Math.round(num(seed.physical, pl)), 0, pl),
    attacks: (seed.attacks || []).map(makeAttack),
    features: (seed.features || []).map(makeFeature),
    attrs: (seed.attrs || []).map(makeAttr),
    note: str(seed.note),
  };
}

/**
 * The block on a token, made if it has none.
 *
 * This is the only way a block comes into being, so a token is never halfway
 * to having one. A token saved by an earlier version with part of a block gets
 * the missing lists here, rather than throwing inside the card.
 */
export function statOf(it, seed) {
  if (!it) return null;
  if (!it.stat) it.stat = makeStat(seed);
  else {
    it.stat.attacks ||= [];
    it.stat.features ||= [];
    it.stat.attrs ||= [];
  }
  return it.stat;
}

/** Take the block off a token, leaving the token. */
export function clearStat(it) {
  if (it) delete it.stat;
  return it;
}

/* ---- the budget ---- */

export const statPL = s => clamp(Math.round(num(s?.pl)), 0, MAX_PL);

/** Either half of the budget. Mental is never stored; it is what is left. */
export function statCheck(s, key) {
  const pl = statPL(s);
  const phys = clamp(Math.round(num(s?.physical)), 0, pl);
  return key === 'mental' ? pl - phys : phys;
}

/**
 * Move the power level, keeping the block's leaning.
 *
 * A PL 6 brute at 6 Physical / 0 Mental raised to 8 is 8 / 0, not 6 / 2:
 * raising what something is worth should not quietly make it clever. With no
 * leaning yet to keep, the whole budget goes to Physical.
 */
export function setStatPL(s, pl) {
  const next = clamp(Math.round(num(pl)), 0, MAX_PL);
  const was = statPL(s);
  const phys = statCheck(s, 'physical');
  s.pl = next;
  s.physical = was > 0 ? clamp(Math.round(phys / was * next), 0, next) : next;
  return s;
}

/** Set one half, which spends from the other. The budget does not grow. */
export function setStatCheck(s, key, value) {
  const pl = statPL(s);
  const want = clamp(Math.round(num(value)), 0, pl);
  s.physical = key === 'mental' ? pl - want : want;
  return s;
}

/* ---- the lists ----

   Attacks are rolled, features are read, attributes are looked up. Three
   lists rather than one, because they are wanted at three different moments
   and a card that mixed them would make the narrator read all of it to find
   the one they were after. */

export function makeAttack(seed = {}) {
  return {
    name: str(seed.name) || 'Attack',
    check: seed.check === 'mental' ? 'mental' : 'physical',
    damage: str(seed.damage),
    type: str(seed.type),
    note: str(seed.note),
  };
}

export function makeFeature(seed = {}) {
  return { name: str(seed.name) || 'Feature', text: str(seed.text) };
}

/* An attribute's value is free text, not a number. "30 ft", "darkvision 60 ft"
   and "fire, cold" are all things a narrator writes on a creature, and a field
   that only took numbers would be telling them the other two do not count. */
export function makeAttr(seed = {}) {
  return { name: str(seed.name) || 'Attribute', value: str(seed.value) };
}

/** Drop one entry. Out of range is a no-op rather than a hole in the list. */
export function removeAt(list, i) {
  if (Array.isArray(list) && i >= 0 && i < list.length) list.splice(i, 1);
  return list;
}

/** Move one entry. Either end is a no-op, so the buttons need no guards. */
export function moveIn(list, from, to) {
  if (!Array.isArray(list)) return list;
  if (from < 0 || from >= list.length || to < 0 || to >= list.length) return list;
  const [entry] = list.splice(from, 1);
  list.splice(to, 0, entry);
  return list;
}

/* ---- rolling ---- */

/**
 * A formula with PL filled in, ready for the dice roller.
 *
 * The block is written against its own power level the way the book is, so
 * "2d6 + PL" on a PL 4 token is "2d6 + 4". A narrator who would rather type
 * the number can: PL is an option, not a requirement.
 */
export const withPL = (formula, pl) =>
  str(formula).replace(/\bPL\b/gi, String(Math.round(num(pl)))).replace(/\s+/g, ' ').trim();

/** What an attack rolls to hit: whichever half of the budget it uses. */
export const attackMod = (s, atk) => statCheck(s, atk?.check === 'mental' ? 'mental' : 'physical');

/** What an attack rolls for damage, with PL filled in. */
export const attackDamage = (s, atk) => withPL(atk?.damage, statPL(s));

/* ---- borrowing from the book ----

   Attaching a book monster to a custom token is a COPY, not a link. A linked
   token is a monster token, which already exists and already works; the reason
   to borrow a Brute into a custom token is to then change it, and changing it
   must not edit the book or every other Brute on the map. */

const SLOTS = [['melee_attack', 'physical'], ['ranged_attack', 'physical'], ['spell', 'mental']];
const SPEEDS = [['walk', 'Walk'], ['fly', 'Fly'], ['swim', 'Swim'], ['climb', 'Climb']];
const TAGS = [['size', 'Size'], ['origin', 'Origin'], ['environment', 'Environment']];

/**
 * A block copied out of a monster book entry.
 *
 * Everything the card can show is taken: the budget, the attack slots, the
 * written features both in `features[]` and in the flat `feature_*` set the
 * book also uses, and the speeds and tags as attributes. The entry itself is
 * never touched.
 */
export function statFromMonster(m) {
  if (!m) return makeStat();

  const attacks = [];
  for (const [slot, check] of SLOTS) {
    const a = m[slot];
    if (!a?.name) continue;
    attacks.push(makeAttack({
      name: a.name,
      check,
      damage: a.damage,
      /* The book writes a damage type with an emoji in front of it. Strip
         anything outside plain ASCII, the same way the book's own panel does,
         so the card reads "Slashing" rather than a pair of crossed swords. */
      type: String(a.damage_type ?? '').replace(/[^\x20-\x7E]/g, '').trim(),
      note: a.effect || a.description || '',
    }));
  }

  const features = monsterFeatureList(m)
    .filter(f => f?.name || f?.effect || f?.description)
    .map(f => makeFeature({ name: f.name, text: f.effect || f.description || '' }));

  const attrs = [];
  for (const [key, label] of TAGS) {
    if (m[key]) attrs.push(makeAttr({ name: label, value: m[key] }));
  }
  for (const [key, label] of SPEEDS) {
    if (num(m[key]) > 0) attrs.push(makeAttr({ name: label, value: `${num(m[key])} ft` }));
  }

  /* Defenses ride along as attributes: "Immune to: Eclipse, Fear". */
  const defs = defensesOf(m);
  for (const k of DEFENSE_KINDS) {
    if (defs[k.key].length) attrs.push(makeAttr({ name: k.label, value: defs[k.key].join(', ') }));
  }

  return makeStat({
    pl: m.pl,
    physical: m.check_physical ?? m.pl,
    attacks,
    features,
    attrs,
    note: m.description || '',
  });
}
