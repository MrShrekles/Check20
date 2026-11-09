/* The Check20 character model.

   Shaped to match active-sheet's character so the two stay in step, but
   flattened: active-sheet holds one character in a module-level `state`,
   while a table holds many in `state.chars[]`.

   Everything here is plain data that survives JSON.stringify — no Sets, no
   Maps — because a character is saved verbatim inside the table file.

   The rules themselves — check totals, wounds, Mana, the casting check,
   movement, damage, healing, step grants — moved to the shared folder in
   G0.2 (scripts/check20/ at the site root), where the companion app reads the
   same code. They are re-exported below, so every module here still imports
   them from './character.js'. What stays is the table's own business: making
   a character, keeping it reconciled, migrating old saves, gear, the import
   from the phone, and feature edits. */

import {
  ALL_CHECKS, CHECK_KEYS, stepKey,
} from '../../scripts/check20/rules.js';
import {
  checkTotal, woundsMax, manaMax, manaKnown, classResGain,
} from '../../scripts/check20/character.js';
import { SHAPE, toCanonical, pruneDurations } from '../../scripts/check20/shape.js';
import { activeGear, qtyOf } from '../../scripts/check20/inventory.js';

/* Feature edits are part of the one character shape (G0.3), so they live
   with it in scripts/check20/shape.js and the phone uses the same code. */
export {
  withOverride, setOverride, clearOverride, isOverridden, setHideRoll, FEATURE_FIELDS,
} from '../../scripts/check20/shape.js';

/* Re-exported for the rest of the table. The ones this file also uses itself
   are imported above as well, since a re-export does not bind a local name. */
export {
  CHECKS, ALL_CHECKS, CHECK_KEYS, checkLabel, checkKey, CHECK_CAP, stepKey, isFreeStep,
} from '../../scripts/check20/rules.js';
export {
  checkTotal, woundsMax, manaMax, manaKnown, classResGain,
  manaBase, manaInfo, castingCheck, castingSource, spellcastingOf, setClassSources,
  movement, lowLight, applyDamage, heal,
  allGains, checkGain, manaGain, unassignedSteps, checkAtCap, checkPointsTotal,
} from '../../scripts/check20/character.js';

export const TOKEN_COLORS = ['#af8000', '#4c6e6e', '#a45e3b', '#7a9a5e', '#8a6bb5', '#d9b382'];

function blankChecks() {
  const out = {};
  for (const k of CHECK_KEYS) out[k] = { mod: 0, bonus: 0, armorBonus: 0 };
  return out;
}

export function makeCharacter(seed = {}) {
  return {
    shape: SHAPE,
    id: seed.id,
    name: seed.name || '',
    color: seed.color || TOKEN_COLORS[0],
    open: true,

    // identity
    level: 1,
    species: '', speciesLineage: '', speciesOption: '',
    speciesFeature: null, speciesSubFeature: null,
    classKey: '', pathName: '', talentName: '',
    age: '', size: '', diet: '', language: '', motivation: '', trinket: '',
    wealth: 0,

    checks: blankChecks(),

    res: {
      hp: { current: 0, max: 0, bonus: 0 },
      armor: { current: 0, max: 0 },
      mana: { current: 0, max: 0 },
      classRes: { current: 0, max: 0, label: 'Resource' },
      custom: [],
    },
    moveMod: 0,
    lowlightMod: 0,

    conditions: [],          // condition names, an array so it serialises
    equipment: [],
    favoriteSpells: [],
    featureOverrides: {},

    progression: { pathChecked: {}, talentChecked: {}, otherGains: [], xp: 0 },
    notes: '',
    npcs: [],
  };
}

/** Recompute maxima and keep current values sane.

    A character sitting at full health stays at full when a check raises the
    maximum, which also covers a brand new character whose maxima are still 0.
    A wounded character keeps the damage they have taken. */
export function reconcile(ch) {
  recalcEquipment(ch);
  const wm = woundsMax(ch);

  const hp = ch.res.hp;
  const hpFull = hp.current >= hp.max;
  hp.max = wm;
  hp.current = hpFull ? wm : Math.min(hp.current, wm);

  /* Mana waits for the class text. Until it has loaded, a Boneclad's maximum
     reads as Spirit's alone, and clamping to that would throw away the Mana
     the class gives — for good, since a pool that is not full stays where it
     was clamped. So it is left exactly as it was until the maximum is known. */
  if (manaKnown(ch)) {
    const mm = manaMax(ch);
    const mana = ch.res.mana;
    const manaFull = mana.current >= mana.max;
    mana.max = mm;
    mana.current = manaFull ? mm : Math.min(mana.current, mm);
  }
  ch.res.armor.current = Math.min(ch.res.armor.current, ch.res.armor.max);
  /* The class resource has a base the narrator sets and a total that includes
     what steps have granted. `baseMax` is captured once, the first time this
     runs, from whatever the character already had — without it, every
     reconcile would add the grants on top of the previous total and the
     resource would climb on its own. */
  const cr = ch.res.classRes;
  if (!Number.isFinite(cr.baseMax)) cr.baseMax = Number.isFinite(cr.max) ? cr.max : 0;
  cr.max = Math.max(0, cr.baseMax + classResGain(ch));
  cr.current = Math.min(cr.current, cr.max);
  return ch;
}

/* ---- migration ----
   Two older shapes exist: v1 D&D-style characters, and the Check20 shell the
   VTT used before this model (checks keyed by label, flat resources). */

export function migrateCharacter(ch) {
  if (ch && ch.res && ch.checks && ch.checks.agi) {   // already current
    // The table's shape is the canonical one (G0.3); only the marker was missing.
    ch.shape = SHAPE;
    return ch;
  }
  if (!ch) return makeCharacter({});
  const out = tableCharacter(toCanonical(ch), { id: ch.id, color: ch.color });
  out.open = ch.open ?? false;
  return reconcile(out);
}

/* ---- any saved character, as one the table can use ----

   The canonical shape is the table's own, so this only fills in what a
   character from elsewhere may lack (the defaults makeCharacter gives), gives
   every gear row the id the table's lists key on, and reads the older single
   accent colour. */

/**
 * @param {object} canon  a canonical character (toCanonical's output)
 * @param {{ id?: string, color?: string }} [seed]
 */
export function tableCharacter(canon, { id, color } = {}) {
  const base = makeCharacter({ id, name: canon?.name, color });
  const ch = { ...base, ...(canon || {}) };
  if (id !== undefined) ch.id = id;
  if (!ch.color) ch.color = base.color;
  ch.res = { ...base.res, ...(canon?.res || {}) };
  ch.progression = { ...base.progression, ...(canon?.progression || {}) };
  ch.wealth = ch.wealth ?? ch.gold ?? 0;
  ch.equipment = (ch.equipment || []).map((e, i) => (e && !e.id ? { ...e, id: `as${i}` } : e));
  // The player's two colours. The sheet rail wears them (theme.js applyAccent).
  const t = ch.theme;
  if (t && (t.a1 || t.a2 || t.accent)) ch.theme = { a1: t.a1 || t.accent || '', a2: t.a2 || '' };
  else delete ch.theme;
  return ch;
}

/**
 * A fresh load of a character the table already holds.
 *
 * `next` is the truth for everything it carries. What it does not carry is
 * kept from `prev`: the token colour, whether the card was open, and anything
 * the table set that the other copy has never heard of (a casting-check or
 * Mana override, a feature edit, a recovery setting). Replacing the character
 * wholesale used to wipe all of those on every reload.
 */
export function loadInto(prev, next) {
  if (!prev) return next;
  const out = { ...prev, ...next };
  out.color = prev.color || next.color;
  out.open = prev.open ?? next.open;
  out.res = { ...prev.res, ...next.res };
  for (const k of ['hp', 'armor', 'mana', 'classRes']) {
    if (prev.res?.[k] && next.res?.[k]) out.res[k] = { ...prev.res[k], ...next.res[k] };
  }
  out.featureOverrides = { ...(prev.featureOverrides || {}), ...(next.featureOverrides || {}) };
  if (prev.recovery || next.recovery) out.recovery = { ...(prev.recovery || {}), ...(next.recovery || {}) };
  return pruneDurations(out);
}

/* ---- equipment ----
   Gear feeds back into the sheet: armour ratings set the armour maximum, and
   "Stealth +1" style strings on any carried item adjust the matching check.
   The website parses these the same way, from checkBonus/checkPenalty and,
   for armour only, free-text notes. */

/** Pull "Stealth +1, Agility-2" out of a string, keyed by check. */
export function parseCheckMods(text) {
  const out = {};
  if (!text) return out;
  for (const { key, label } of ALL_CHECKS) {
    const m = String(text).match(new RegExp(label + String.raw`\s*([+-]\d+)`, 'i'));
    if (m) out[key] = (out[key] || 0) + parseInt(m[1], 10);
  }
  return out;
}

export const isArmor = it => it.category === 'armor' || it.category === 'shield';

/**
 * Total bulk carried, and what it costs.
 *
 * **The limit is the Strength CHECK, not the Strength modifier.** Those are
 * two different numbers: the modifier is what the sheet was written with, and
 * the check is what you actually roll - mod plus any bonus, plus what your
 * armour does to it, plus what progression has added. Carrying is a thing you
 * do with your Strength, so it is the number you would roll that decides it.
 *
 * That has a consequence worth knowing rather than hiding: heavy armour with a
 * Strength penalty on it lowers what you can carry, because it lowered the
 * check. There is no loop - nothing about bulk feeds back into a check.
 */
export function bulkStatus(ch) {
  const carried = (ch.equipment || []).reduce((n, e) => n + (+e.bulk || 0) * qtyOf(e), 0);
  const str = checkTotal(ch, 'str');
  return {
    carried,
    limit: str,
    over: carried > str,
    exhausted: carried > str * 2,
  };
}

/** Recompute armour rating and per-check armour bonuses from equipment. */
export function recalcEquipment(ch) {
  for (const k of CHECK_KEYS) ch.checks[k].armorBonus = 0;

  let totalArmor = 0;
  // Owning armour (worn or not) is what hands the maximum to the gear; only
  // what is worn adds to it, and only worn or slotless gear moves checks.
  const sawArmor = (ch.equipment || []).some(isArmor);
  for (const it of activeGear(ch)) {
    if (isArmor(it)) totalArmor += +it.armor || 0;
    // Structured bonuses apply from anything carried. Free-text notes are
    // armour-only, so scratch notes on a gear item cannot move checks.
    const sources = [it.checkBonus, it.checkPenalty];
    if (isArmor(it)) sources.push(it.notes || '');
    for (const [key, val] of Object.entries(parseCheckMods(sources.filter(Boolean).join(', ')))) {
      if (ch.checks[key]) ch.checks[key].armorBonus += val;
    }
  }

  // Only let gear drive the armour maximum when the character actually has
  // armour. NPCs and monsters set it by hand and must keep that value.
  if (sawArmor) {
    const blank = ch.res.armor.max === 0 && ch.res.armor.current === 0;
    ch.res.armor.max = totalArmor;
    ch.res.armor.current = blank ? totalArmor : Math.min(ch.res.armor.current, totalArmor);
  }
}

/* Damage and healing are in scripts/check20/character.js, re-exported above. */

/* ---- loading the player's character ----

   Until G0.3 this was an import: the phone's save, read off localStorage on
   the same device, translated field by field into the table's shape — and
   whatever it did not translate (Press On already spent, feature edits, the
   step grants on a two-opening-step path) was lost. Now there is one shape
   (scripts/check20/shape.js), and this is a load: any saved character,
   phone or cloud or table, through toCanonical, then the table's defaults.

   `stepsOf` finds an entry's steps in class-new.json. With it, the phone's
   step keys convert exactly, even for Bannerlord, Boneclad and Demonologist;
   without it they are j + 1, which is right for every other entry and is
   corrected on the next load that has the data. */

/**
 * The table character for any saved character, or null if there is none.
 * @param {object} saved  the phone's save, a cloud character, or a table one
 * @param {{ id?: string, color?: string, stepsOf?: Function, classFeatures?: Function }} [opts]
 */
export function fromActiveSheet(saved, { id, color, stepsOf, classFeatures } = {}) {
  if (!saved || (saved.char === undefined && saved.shape === undefined && !saved.res)) return null;
  const canon = toCanonical(saved, { stepsOf, classFeatures });
  if (!canon) return null;
  if (!canon.name) canon.name = 'Player';
  const ch = tableCharacter(canon, { id, color });
  grantOpeningSteps(ch);
  ch.fromActiveSheet = true;
  return reconcile(ch);
}
/* ---- path and talent steps ----

   Step 0 is what choosing a path or talent gives you: granted, never bought,
   never given back. It lives here rather than in progression.js because both
   the Progression panel and the Features panel need to agree on it, and
   progression.js already imports features.js. `stepKey` and `isFreeStep`
   themselves are shared, in scripts/check20/rules.js. */

/** Mark the opening step of whichever path and talent the character has.
    Safe to call repeatedly; it is how a character chosen before this existed
    picks the step up. */
export function grantOpeningSteps(ch) {
  if (!ch) return ch;
  const prog = ch.progression ||= {};
  if (ch.pathName) (prog.pathChecked ||= {})[stepKey(ch.pathName, 0)] = true;
  if (ch.talentName) (prog.talentChecked ||= {})[stepKey(ch.talentName, 0)] = true;
  return ch;
}

/* What a step grants (+1 check, +1 Mana or +1 Class Resource, D12) is shared:
   allGains, checkGain, manaGain, classResGain, unassignedSteps, checkAtCap and
   checkPointsTotal live in scripts/check20/ and are re-exported above. */

/* ---- features a character has changed ----

   Features come out of class-new.json and species.json, which are shared and
   read-only, so a change is stored against the character, keyed by the
   feature, and merged over the written version when read. Only changed fields
   are kept, so a later edit to the data still reaches a character who only
   rewrote the flavour text.

   withOverride, setOverride, clearOverride, isOverridden and setHideRoll moved
   to scripts/check20/shape.js in G0.3 and are re-exported at the top of this
   file: the phone stores its edits in this same form now, under the same keys
   (see featureKeyByName there), so the code that reads them is shared too. */
