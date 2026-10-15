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
  ALL_CHECKS, CHECK_KEYS, checkKey, stepKey, indexFromPhone,
} from '../../scripts/check20/rules.js';
import {
  checkTotal, woundsMax, manaMax, manaKnown, classResGain,
} from '../../scripts/check20/character.js';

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
  if (ch && ch.res && ch.checks && ch.checks.agi) return ch;   // already current

  const out = makeCharacter({ id: ch?.id, name: ch?.name, color: ch?.color });
  if (!ch) return out;

  out.open = ch.open ?? false;
  out.notes = ch.notes || '';

  // checks: label-keyed numbers -> key-keyed { mod, bonus, armorBonus }
  if (ch.checks) {
    for (const [k, v] of Object.entries(ch.checks)) {
      const key = CHECK_KEYS.includes(k) ? k : checkKey(k);
      if (!key) continue;
      out.checks[key] = typeof v === 'object' && v !== null
        ? { mod: v.mod || 0, bonus: v.bonus || 0, armorBonus: v.armorBonus || 0 }
        : { mod: +v || 0, bonus: 0, armorBonus: 0 };
    }
  }

  out.res.hp.current = ch.wounds ?? ch.hp ?? 0;
  out.res.armor.current = ch.armor || 0;
  out.res.armor.max = ch.armorMax || 0;
  out.res.mana.current = ch.mana || 0;
  out.res.classRes.current = ch.cres || 0;
  out.res.classRes.max = ch.cresMax || 0;

  return reconcile(out);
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
  const carried = (ch.equipment || []).reduce((n, e) => n + (+e.bulk || 0), 0);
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
  let sawArmor = false;
  for (const it of ch.equipment || []) {
    if (isArmor(it)) { totalArmor += +it.armor || 0; sawArmor = true; }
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

/* ---- import from active-sheet ----
   A player's character lives in localStorage under 'arc-active-sheet', in
   active-sheet.js's own shape. Same origin, so the table can read it. */

/** Build a table character from active-sheet's saved state. Null if there is none. */
export function fromActiveSheet(st, { id, color } = {}) {
  if (!st?.char) return null;
  const c = st.char, r = st.resources || {};
  const ch = makeCharacter({ id, name: c.name || 'Player', color });

  for (const k of ['level', 'species', 'speciesLineage', 'speciesOption', 'speciesFeature',
    'speciesSubFeature', 'classKey', 'pathName', 'talentName', 'age', 'size', 'diet',
    'language', 'motivation', 'trinket', 'notes']) {
    if (c[k] != null && c[k] !== '') ch[k] = c[k];
  }
  ch.wealth = c.wealth ?? c.gold ?? 0;
  ch.favoriteSpells = [...(c.favoriteSpells || [])];
  ch.npcs = [...(c.npcs || [])];
  ch.featureOverrides = { ...(c.featureOverrides || {}) };
  // The player's two colours. The sheet rail wears them (theme.js applyAccent).
  if (c.theme && (c.theme.a1 || c.theme.a2 || c.theme.accent)) {
    ch.theme = { a1: c.theme.a1 || c.theme.accent || '', a2: c.theme.a2 || '' };
  }

  for (const group of ['physical', 'mental']) {
    for (const chk of st.checks?.[group] || []) {
      if (ch.checks[chk.key]) ch.checks[chk.key] = { mod: chk.mod || 0, bonus: chk.bonus || 0, armorBonus: 0 };
    }
  }

  ch.res.hp = { current: r.hp?.current ?? 0, max: r.hp?.max ?? 0, bonus: r.hp?.bonus ?? 0 };
  ch.res.armor = { current: r.armor?.current ?? 0, max: r.armor?.max ?? 0 };
  ch.res.mana = { current: r.MN?.current ?? 0, max: r.MN?.max ?? 0 };
  ch.res.classRes = { current: r.classRes?.current ?? 0, max: r.classRes?.max ?? 0, label: r.classRes?.label || 'Resource' };
  /* The phone splits its class resource into a base and grants the way this
     model does (G0.2). Without carrying the base across, reconcile would take
     the phone's max — grants included — as the base and count them twice. */
  if (Number.isFinite(r.classRes?.baseMax)) ch.res.classRes.baseMax = r.classRes.baseMax;
  ch.res.custom = [...(r.custom || [])];
  ch.moveMod = r.moveMod || 0;
  ch.lowlightMod = r.lowlightMod || 0;

  ch.conditions = [...(st.activeConditions || [])];

  // active-sheet keeps an armour item's rating as armorRating; recalcEquipment
  // reads `armor`.
  ch.equipment = (st.equipment || []).map((e, i) => ({
    ...e,
    id: e.id || `as${i}`,
    armor: e.armor ?? e.armorRating ?? undefined,
  }));

  /* active-sheet keys steps by index alone; the table keys them by entry name
     too, so a character who changes path keeps a readable record.

     And by a different index. The phone's j counts only the steps it sells,
     so its 0 is the first step bought; the table's index counts the opening
     step too. This used to copy j straight across, which put the phone's
     first bought step on the table's free step 0 and lost it. The class data
     is not to hand here, so it is j + 1, which is exact for every entry with
     one opening step — all but three (see indexFromPhone in check20/rules.js).

     The phone keeps its step grants in the table's own shape already, so
     they come across as they are. */
  const p = st.progression || {};
  const rekey = (src, entryName) => {
    const out = {};
    for (const [j, on] of Object.entries(src || {})) {
      if (on && entryName) out[stepKey(entryName, indexFromPhone(null, j))] = true;
    }
    return out;
  };
  ch.progression = {
    pathChecked: rekey(p.pathChecked, ch.pathName),
    talentChecked: rekey(p.talentChecked, ch.talentName),
    gains: { ...(p.gains || {}) },
    otherGains: [...(p.otherGains || [])],
    xp: p.xp || 0,
  };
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
   read-only: a narrator who rewrites a feature for one character must not
   rewrite it for everyone who has it. So a change is stored against the
   character as an override, keyed by the feature, and merged over the written
   version when it is read.

   Only the fields that were actually changed are kept, so a later edit to the
   data still reaches a character who only rewrote the flavour text. Clearing
   an override puts the written feature back exactly.

   `featureOverrides` has been on the character model since the start and had
   nothing reading it. This is what it was for. */

const FEATURE_FIELDS = ['name', 'effect', 'action', 'check', 'range', 'damage', 'damageType', 'duration'];

/** What the written feature says, with anything this character changed on top. */
export function withOverride(ch, f) {
  const o = f?.key ? ch?.featureOverrides?.[f.key] : null;
  if (!o) return f;
  const out = { ...f };
  for (const k of FEATURE_FIELDS) if (o[k] !== undefined) out[k] = o[k];
  out.edited = true;
  return out;
}

/**
 * Record a change to one field. Setting it back to what the data says drops
 * the override for that field, so "edited" never lingers over an edit that
 * was undone.
 */
export function setOverride(ch, f, field, value) {
  if (!f?.key || !FEATURE_FIELDS.includes(field)) return;
  const store = ch.featureOverrides ||= {};
  const base = String(f[field] ?? '');
  const next = String(value ?? '');
  const o = store[f.key] ||= {};
  if (next === base) delete o[field]; else o[field] = next;
  if (!Object.keys(o).length) delete store[f.key];
}

/** Put the written feature back. */
export function clearOverride(ch, f) {
  if (f?.key && ch?.featureOverrides) delete ch.featureOverrides[f.key];
}

export const isOverridden = (ch, f) => !!(f?.key && ch?.featureOverrides?.[f.key]);
