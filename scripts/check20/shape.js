/* One character, one shape (G0.3, D5).

   The phone and the table each grew their own way of writing a character
   down, and the only bridge between them was a one-way import that ran on the
   same device. D5 settled that the cloud character is the truth for a
   signed-in player, which only works if both apps read and write the same
   thing. This file is that thing: what the shape is, and how every older
   shape becomes it.

   ── The shape ────────────────────────────────────────────────────────────

   The table's character, which was already the fuller of the two, plus a
   marker so a reader can tell it apart from the shapes it replaced:

     shape: 1
     name, level, species, speciesLineage, speciesOption, speciesFeature,
     speciesSubFeature, classKey (lower case: 'tank'), pathName, talentName,
     age, size, diet, language, motivation, trinket, wealth, notes, npcs,
     party, rests (loyalty.js),
     favoriteSpells, theme { a1, a2 }
     checks       { agi: { mod, bonus, armorBonus }, …all ten }
     res          { hp { current, max, bonus }, armor { current, max },
                    mana { current, max, flat?, bonus? },
                    classRes { current, max, baseMax?, label }, custom [] }
     moveMod, lowlightMod
     conditions   [names], condRounds? { name: n }, condClears? { name: true }
     equipment    [items], an armor item's rating in `armor`; each item says
                  `equipped` (true or false), and may carry `fav` and `qty`
                  (inventory.js; a save without `equipped` is equipped once, on load)
     featureOverrides { [featureKey]: { name?, effect?, action?, check?,
                        range?, damage?, damageType?, duration?, hideRoll? } }
     progression  { pathChecked { 'Entry:i': true }, talentChecked { … },
                    gains { 'Entry:i': { type, key? } }, otherGains [], xp }
     recovery     { poUses, poResource, poMana, poArmor, poHeal,
                    pressOnUsed, longRestUsed, poDesc?, lrDesc?, lrResource? }

   Anything else on a character — the phone's Press On counters, the table's
   token colour — rides along untouched. Neither app has to understand the
   other's fields to keep them, which is what makes "lossless" cheap.

   ── Where a step lives ───────────────────────────────────────────────────

   'Entry:i', where i counts every step in the entry's `steps`, the opening
   ones included. The phone's own screens count only the steps it sells, so
   it converts at the edge (phoneFromCanonical / canonicalFromPhone). That
   needs the entry's steps for the three entries with two opening steps
   (Bannerlord, Boneclad, Demonologist); without them it is i - 1 one way and
   j + 1 the other, which at least undo each other exactly.

   Pure: no DOM, no storage, no network. Every function returns a new object
   and leaves its argument alone. */

import { CHECKS, CHECK_KEYS, checkKey, stepKey, stepIndexOf, indexFromPhone } from './rules.js';
import { autoEquip } from './inventory.js';

export const SHAPE = 1;

const clone = v => (v == null ? v : JSON.parse(JSON.stringify(v)));
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v, d = 0) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : d);

/* ---- which shape is this? ---- */

/**
 * 'canonical'  this shape, marked
 * 'table'      the table's character from before the marker (the same shape)
 * 'phone'      the companion's save: { char, resources, checks: {physical, mental}, … }
 * 'old-table'  the VTT's shell from before the table's model: label-keyed checks, flat numbers
 * null         not a character
 */
export function shapeOf(o) {
  if (!isObj(o)) return null;
  if (o.shape === SHAPE) return 'canonical';
  if (isObj(o.char) || isObj(o.resources)) return 'phone';
  if (isObj(o.res) && isObj(o.checks) && isObj(o.checks.agi)) return 'table';
  if (o.name != null || isObj(o.checks)) return 'old-table';
  return null;
}

/* ---- class keys ----
   The phone stores the class as classes.json names it ('Tank'); the table
   and class-new.json key it in lower case. Lower case is the one kept, since
   class-new.json is what every lookup by class actually indexes. */

export const canonicalClassKey = k => String(k || '').trim().toLowerCase();
export const phoneClassKey = k => {
  const s = canonicalClassKey(k);
  return s ? s[0].toUpperCase() + s.slice(1) : '';
};

/* ---- the parts every reader can rely on ---- */

const blankCheck = () => ({ mod: 0, bonus: 0, armorBonus: 0 });

function checksMap(src) {
  const out = {};
  for (const k of CHECK_KEYS) out[k] = blankCheck();
  if (!isObj(src)) return out;
  // The phone's two arrays.
  if (Array.isArray(src.physical) || Array.isArray(src.mental)) {
    for (const c of [...(src.physical || []), ...(src.mental || [])]) {
      if (c && out[c.key]) out[c.key] = { mod: num(c.mod), bonus: num(c.bonus), armorBonus: num(c.armorBonus) };
    }
    return out;
  }
  // A map, keyed by short key or (the oldest table shell) by label.
  for (const [k, v] of Object.entries(src)) {
    const key = CHECK_KEYS.includes(k) ? k : checkKey(k);
    if (!key) continue;
    out[key] = isObj(v)
      ? { ...v, mod: num(v.mod), bonus: num(v.bonus), armorBonus: num(v.armorBonus) }
      : { mod: num(v), bonus: 0, armorBonus: 0 };
  }
  return out;
}

/** The ten checks as the phone keeps them: two arrays, labels and all. */
export function checksArrays(map) {
  const row = c => ({ key: c.key, label: c.label, ...blankCheck(), ...(map?.[c.key] || {}) });
  return { physical: CHECKS.physical.map(row), mental: CHECKS.mental.map(row) };
}

function ensureRes(res) {
  const r = isObj(res) ? res : {};
  r.hp = { current: 0, max: 0, bonus: 0, ...(isObj(r.hp) ? r.hp : {}) };
  r.armor = { current: 0, max: 0, ...(isObj(r.armor) ? r.armor : {}) };
  r.mana = { current: 0, max: 0, ...(isObj(r.mana) ? r.mana : {}) };
  r.classRes = { current: 0, max: 0, label: 'Resource', ...(isObj(r.classRes) ? r.classRes : {}) };
  r.custom = Array.isArray(r.custom) ? r.custom : [];
  return r;
}

function ensureProgression(p) {
  const out = isObj(p) ? p : {};
  out.pathChecked = isObj(out.pathChecked) ? out.pathChecked : {};
  out.talentChecked = isObj(out.talentChecked) ? out.talentChecked : {};
  out.gains = isObj(out.gains) ? out.gains : {};
  out.otherGains = Array.isArray(out.otherGains) ? out.otherGains : [];
  out.xp = num(out.xp);
  return out;
}

/** A duration only means something while its condition is on. */
export function pruneDurations(ch) {
  const on = new Set(ch.conditions || []);
  for (const f of ['condRounds', 'condClears']) {
    if (!isObj(ch[f])) { delete ch[f]; continue; }
    for (const k of Object.keys(ch[f])) if (!on.has(k)) delete ch[f][k];
    if (!Object.keys(ch[f]).length) delete ch[f];
  }
  return ch;
}

function finish(ch) {
  ch.shape = SHAPE;
  ch.classKey = canonicalClassKey(ch.classKey);
  ch.checks = checksMap(ch.checks);
  ch.res = ensureRes(ch.res);
  ch.conditions = [...new Set(Array.isArray(ch.conditions) ? ch.conditions : [])];
  ch.equipment = Array.isArray(ch.equipment) ? ch.equipment : [];
  autoEquip(ch); // old saves: equipped / fav, once (inventory.js)
  ch.featureOverrides = isObj(ch.featureOverrides) ? ch.featureOverrides : {};
  ch.progression = ensureProgression(ch.progression);
  return pruneDurations(ch);
}

/* ---- armor on a gear row ----
   The phone calls an armor item's rating `armorRating`; the table, and so
   this shape, `armor`. Renamed, never both, so a round trip is exact. */

const itemToCanonical = it => {
  if (!isObj(it)) return it;
  const out = { ...it };
  if (out.armorRating !== undefined) {
    if (out.armor === undefined) out.armor = out.armorRating;
    delete out.armorRating;
  }
  return out;
};
const itemToPhone = it => {
  if (!isObj(it)) return it;
  const out = { ...it };
  if (out.armor !== undefined) { out.armorRating = out.armor; delete out.armor; }
  return out;
};

/* ---- steps ---- */

/**
 * @callback StepsOf
 * @param {string} entryName  a path or talent's name
 * @param {'path'|'talent'} kind
 * @returns {object[]|null}   that entry's `steps`, or null when the class data is not to hand
 */

const isOpening = (steps, i) => (steps ? Number(steps[i]?.step) === 0 : i === 0);

/** The table's held keys for an entry, from the phone's own j-keyed map. */
export function heldFromPhone(entryName, steps, checked) {
  const out = {};
  if (!entryName) return out;
  if (steps) steps.forEach((s, i) => { if (Number(s?.step) === 0) out[stepKey(entryName, i)] = true; });
  else out[stepKey(entryName, 0)] = true;
  for (const [j, on] of Object.entries(checked || {})) {
    if (on && Number.isFinite(+j)) out[stepKey(entryName, indexFromPhone(steps, j))] = true;
  }
  return out;
}

/** The phone's j-keyed map for an entry, from the table's held keys. Opening
    steps are not the phone's to show, and another entry's keys are not this
    entry's, so both are left out. */
export function phoneFromHeld(entryName, steps, held) {
  const out = {};
  if (!entryName) return out;
  const prefix = entryName + ':';
  for (const [key, on] of Object.entries(held || {})) {
    if (!on || !key.startsWith(prefix)) continue;
    const i = stepIndexOf(key);
    if (!Number.isInteger(i) || i < 0 || isOpening(steps, i)) continue;
    const j = steps
      ? steps.slice(0, i).filter(s => Number(s?.step) !== 0).length
      : i - 1;
    if (j >= 0) out[j] = true;
  }
  return out;
}

/* ---- feature overrides ----

   Features come out of shared, read-only data, so a change for one character
   is stored on that character, keyed by the feature, and merged over the
   written version when read. Only fields that differ are kept, so a later fix
   to the data still lands.

   The key is one both apps can work out from what they already show:

     species:<species name>:feature   the species feature
     species:<species name>:sub       the species' second feature
     <Entry>:<i>                      a path or talent step — its step key
     class:<classKey>:<feature name>  a class feature (the phone shows these)

   The phone used to key by the feature's name and store `{ desc, hideRoll }`.
   That entry is recognised by its `desc`, and becomes `{ effect, hideRoll }`
   under the key above once the name can be matched to a feature. Until it
   can (the class data is not loaded yet, or the feature is no longer on the
   character), it is kept exactly as it was — an edit nobody can see is still
   better than an edit thrown away. */

export const FEATURE_FIELDS = ['name', 'effect', 'action', 'check', 'range', 'damage', 'damageType', 'duration'];

export const speciesFeatureKey = species => `species:${species}:feature`;
export const speciesSubKey = species => `species:${species}:sub`;
export const classFeatureKey = (classKey, name) => `class:${canonicalClassKey(classKey)}:${name}`;

export const isLegacyOverride = o => isObj(o) && 'desc' in o;

/** What the written feature says, with anything this character changed on top. */
export function withOverride(ch, f) {
  const o = f?.key ? ch?.featureOverrides?.[f.key] : null;
  if (!o || isLegacyOverride(o)) return f;
  const out = { ...f };
  for (const k of FEATURE_FIELDS) if (o[k] !== undefined) out[k] = o[k];
  if (o.hideRoll) out.hideRoll = true;
  out.edited = true;
  return out;
}

const dropIfEmpty = (store, key) => { if (store[key] && !Object.keys(store[key]).length) delete store[key]; };

/** Record a change to one field. Set back to what the data says, it goes. */
export function setOverride(ch, f, field, value) {
  if (!f?.key || !FEATURE_FIELDS.includes(field)) return;
  const store = ch.featureOverrides ||= {};
  const base = String(f[field] ?? '');
  const next = String(value ?? '');
  const o = store[f.key] ||= {};
  if (next === base) delete o[field]; else o[field] = next;
  dropIfEmpty(store, f.key);
}

/** The phone's "hide the roll button". Kept only while true. */
export function setHideRoll(ch, f, on) {
  if (!f?.key) return;
  const store = ch.featureOverrides ||= {};
  const o = store[f.key] ||= {};
  if (on) o.hideRoll = true; else delete o.hideRoll;
  dropIfEmpty(store, f.key);
}

/** Put the written feature back. */
export function clearOverride(ch, f) {
  if (f?.key && ch?.featureOverrides) delete ch.featureOverrides[f.key];
}

export const isOverridden = (ch, f) =>
  !!(f?.key && ch?.featureOverrides?.[f.key] && !isLegacyOverride(ch.featureOverrides[f.key]));

/**
 * The key for a feature the phone only knew by name, or null.
 * @param {object} ch  canonical
 * @param {string} name
 * @param {{ stepsOf?: StepsOf, classFeatures?: (classKey: string) => object[]|null }} [data]
 */
export function featureKeyByName(ch, name, { stepsOf, classFeatures } = {}) {
  if (!name) return null;
  if (ch?.species && ch.speciesFeature?.name === name) return speciesFeatureKey(ch.species);
  if (ch?.species && ch.speciesSubFeature?.name === name) return speciesSubKey(ch.species);
  for (const [entry, kind] of [[ch?.pathName, 'path'], [ch?.talentName, 'talent']]) {
    const steps = entry && stepsOf ? stepsOf(entry, kind) : null;
    const i = steps ? steps.findIndex(s => s?.name === name) : -1;
    if (i >= 0) return stepKey(entry, i);
  }
  const feats = ch?.classKey && classFeatures ? classFeatures(ch.classKey) : null;
  if (feats?.some(f => f?.name === name)) return classFeatureKey(ch.classKey, name);
  return null;
}

/** Move every phone-style override that can be placed onto its key. */
export function migrateOverrides(ch, data = {}) {
  const src = ch?.featureOverrides;
  if (!isObj(src)) return ch;
  const out = {};
  // Keyed ones first, so a newer per-field edit wins over an old name-keyed one.
  for (const [k, o] of Object.entries(src)) if (!isLegacyOverride(o)) out[k] = o;
  for (const [name, o] of Object.entries(src)) {
    if (!isLegacyOverride(o)) continue;
    const key = featureKeyByName(ch, name, data);
    if (!key) { out[name] = o; continue; }
    if (out[key]) continue;
    const next = {};
    if (typeof o.desc === 'string') next.effect = o.desc;
    if (o.hideRoll) next.hideRoll = true;
    if (Object.keys(next).length) out[key] = next;
  }
  ch.featureOverrides = out;
  return ch;
}

/* ---- from the phone, and back ---- */

/* Press On and Long Rest. The phone keeps them loose on `char` under its own
   names; the table, and this shape, in `recovery`. Two names differ. Only
   the fields actually present are moved, so a round trip adds nothing. An
   import used to drop all of them, which reset Press On already spent. */
const RECOVERY = [
  ['poUsesMax', 'poUses'], ['poResource', 'poResource'], ['poMana', 'poMana'],
  ['poArmor', 'poArmor'], ['poHealing', 'poHeal'], ['pressOnUsed', 'pressOnUsed'],
  ['longRestUsed', 'longRestUsed'], ['poDesc', 'poDesc'], ['lrDesc', 'lrDesc'],
  ['lrResource', 'lrResource'],
];

/* What the phone keeps at the top of its save rather than in `char`. */
const PHONE_TOP = ['chat', 'rollLog', 'savedAt'];
/* What this shape keeps outside the phone's `char`. Everything else on a
   canonical character goes into `char`, so the phone carries the table's
   fields (colour, Mana override, durations) without knowing them. */
const STRUCTURAL = new Set(['shape', 'checks', 'res', 'moveMod', 'lowlightMod', 'conditions',
  'equipment', 'progression', 'recovery', ...PHONE_TOP]);

/**
 * The phone's save as this shape.
 * @param {object} st  the phone's save
 * @param {{ stepsOf?: StepsOf, classFeatures?: Function, base?: object }} [opts]
 *   `base` is the canonical character this save was loaded from, if it was.
 *   A step map whose entry's steps are not known is then taken from the base
 *   as it was, rather than guessed at.
 */
export function canonicalFromPhone(st, { stepsOf, classFeatures, base } = {}) {
  const s = clone(st) || {};
  const c = isObj(s.char) ? s.char : {};
  const r = isObj(s.resources) ? s.resources : {};
  const ch = { ...c };
  for (const k of PHONE_TOP) if (s[k] !== undefined) ch[k] = s[k];
  // Anything else at the top of an old save rides along rather than vanishing.
  for (const [k, v] of Object.entries(s)) {
    if (!['char', 'resources', 'checks', 'activeConditions', 'equipment', 'progression'].includes(k) && ch[k] === undefined) ch[k] = v;
  }
  if (ch.wealth === undefined && ch.gold !== undefined) ch.wealth = ch.gold;
  const rec = isObj(ch.recovery) ? { ...ch.recovery } : {};
  for (const [phone, table] of RECOVERY) {
    if (ch[phone] !== undefined) { rec[table] = ch[phone]; delete ch[phone]; }
  }
  if (Object.keys(rec).length) ch.recovery = rec; else delete ch.recovery;
  ch.checks = s.checks;

  const res = {};
  for (const [k, v] of Object.entries(r)) {
    if (k === 'MN') res.mana = v;
    else if (k === 'moveMod' || k === 'lowlightMod') ch[k] = v;
    else res[k] = v;
  }
  ch.res = res;
  ch.conditions = Array.isArray(s.activeConditions) ? s.activeConditions
    : (s.activeConditions && typeof s.activeConditions[Symbol.iterator] === 'function' ? [...s.activeConditions] : []);
  ch.equipment = (Array.isArray(s.equipment) ? s.equipment : []).map(itemToCanonical);

  const p = isObj(s.progression) ? s.progression : {};
  const held = (entry, kind, map) => {
    const steps = entry && stepsOf ? stepsOf(entry, kind) : null;
    const was = base?.progression?.[map];
    const baseEntry = kind === 'path' ? base?.pathName : base?.talentName;
    if (!steps && isObj(was) && baseEntry === entry) return { ...was };
    return heldFromPhone(entry, steps, p[map]);
  };
  ch.progression = {
    ...p,
    pathChecked: held(ch.pathName, 'path', 'pathChecked'),
    talentChecked: held(ch.talentName, 'talent', 'talentChecked'),
  };
  finish(ch);
  return migrateOverrides(ch, { stepsOf, classFeatures });
}

/**
 * This shape as the phone's save.
 * @returns {{ save: object, exact: boolean }} `exact` is false when a step
 *   map was converted without its entry's steps, and should be done again
 *   once the class data arrives.
 */
export function phoneFromCanonical(canon, { stepsOf } = {}) {
  const ch = toCanonical(canon, { stepsOf });
  const char = {};
  for (const [k, v] of Object.entries(ch)) if (!STRUCTURAL.has(k)) char[k] = v;
  char.classKey = phoneClassKey(ch.classKey);
  for (const [phone, table] of RECOVERY) {
    if (ch.recovery?.[table] !== undefined) char[phone] = ch.recovery[table];
  }
  // Anything in recovery the phone has no name for stays where it was.
  const extra = Object.fromEntries(Object.entries(ch.recovery || {})
    .filter(([k]) => !RECOVERY.some(([, t]) => t === k)));
  if (Object.keys(extra).length) char.recovery = extra;

  const resources = {};
  for (const [k, v] of Object.entries(ch.res)) resources[k === 'mana' ? 'MN' : k] = v;
  if (ch.moveMod !== undefined) resources.moveMod = ch.moveMod;
  if (ch.lowlightMod !== undefined) resources.lowlightMod = ch.lowlightMod;

  let exact = true;
  const j = (entry, kind, map) => {
    const steps = entry && stepsOf ? stepsOf(entry, kind) : null;
    if (entry && !steps) exact = false;
    return phoneFromHeld(entry, steps, ch.progression[map]);
  };
  const save = {
    char,
    resources,
    checks: checksArrays(ch.checks),
    activeConditions: [...ch.conditions],
    equipment: ch.equipment.map(itemToPhone),
    progression: {
      ...ch.progression,
      pathChecked: j(ch.pathName, 'path', 'pathChecked'),
      talentChecked: j(ch.talentName, 'talent', 'talentChecked'),
    },
  };
  for (const k of PHONE_TOP) if (ch[k] !== undefined) save[k] = ch[k];
  return { save, exact };
}

/* ---- any shape in ---- */

function fromOldTable(o) {
  const ch = {
    name: o.name || '', notes: o.notes || '',
    checks: o.checks,
    res: {
      hp: { current: num(o.wounds ?? o.hp) },
      armor: { current: num(o.armor), max: num(o.armorMax) },
      mana: { current: num(o.mana) },
      classRes: { current: num(o.cres), max: num(o.cresMax) },
    },
  };
  for (const k of ['id', 'color', 'open']) if (o[k] !== undefined) ch[k] = o[k];
  return ch;
}

/**
 * Any character this project has ever saved, in this shape. A new object;
 * the argument is not touched. Null for something that is not a character.
 * @param {object} o
 * @param {{ stepsOf?: StepsOf, classFeatures?: Function, base?: object }} [opts]
 */
export function toCanonical(o, opts = {}) {
  switch (shapeOf(o)) {
    case 'canonical':
    case 'table': return migrateOverrides(finish(clone(o)), opts);
    case 'phone': return canonicalFromPhone(o, opts);
    case 'old-table': return finish(fromOldTable(o));
    default: return null;
  }
}

/* ---- what other people see ---- */

/** Name, class and level, for a list of saves. */
export function metaOf(o) {
  const ch = shapeOf(o) === 'phone' ? { ...(o.char || {}) } : (o || {});
  return {
    name: String(ch.name || 'Unnamed'),
    classKey: canonicalClassKey(ch.classKey),
    level: num(ch.level, 1) || 1,
    species: String(ch.species || ''),
  };
}

/**
 * `rooms/{CODE}/players/{uid}`: the summary the room reads. Every field has a
 * value, because Firestore refuses `undefined` and the throw would read as a
 * network failure somewhere nobody is looking.
 */
export function playerSummary(o, { charId, player } = {}) {
  const ch = toCanonical(o) || toCanonical({ shape: SHAPE });
  const r = ch.res;
  const out = {
    name: String(ch.name || 'Player'),
    armor: num(r.armor.current),
    woundsCur: num(r.hp.current),
    woundsMax: num(r.hp.max),
    mnCur: num(r.mana.current),
    mnMax: num(r.mana.max),
    gold: num(ch.wealth ?? ch.gold),
    xp: num(ch.progression.xp),
    species: String(ch.species || ''),
    classKey: String(ch.classKey || ''),
    pathName: String(ch.pathName || ''),
    talentName: String(ch.talentName || ''),
    conditions: ch.conditions.map(String),
  };
  if (typeof charId === 'string' && charId) out.charId = charId;
  /* The account's display name, so a party list can say whose character it is. */
  if (typeof player === 'string' && player.trim()) out.player = player.trim().slice(0, 40);
  return out;
}

/* ---- the parts a table player changes in play ----

   G2.2: wounds, armor, conditions, Mana and the class resource. A player at
   the table changes these and the rest is the phone's to edit, so these are
   what the table writes back — patched onto the latest cloud copy, never a
   whole character that may be minutes stale. */

export function vitalsOf(o) {
  const ch = toCanonical(o);
  if (!ch) return null;
  const out = {
    wounds: num(ch.res.hp.current),
    armor: num(ch.res.armor.current),
    mana: num(ch.res.mana.current),
    classRes: num(ch.res.classRes.current),
    conditions: [...ch.conditions],
  };
  if (ch.condRounds) out.condRounds = { ...ch.condRounds };
  if (ch.condClears) out.condClears = { ...ch.condClears };
  return out;
}

/** The same vitals as a string, so "has anything changed" is one compare. */
export const vitalsPrint = o => JSON.stringify(vitalsOf(o));

/** Put `from`'s vitals onto `to`, in place. Both canonical (or the table's own). */
export function copyVitals(from, to) {
  const v = vitalsOf(from);
  if (!v || !to?.res) return to;
  to.res.hp.current = v.wounds;
  to.res.armor.current = v.armor;
  to.res.mana.current = v.mana;
  to.res.classRes.current = v.classRes;
  to.conditions = v.conditions;
  for (const f of ['condRounds', 'condClears']) {
    if (v[f]) to[f] = v[f]; else delete to[f];
  }
  return to;
}

/* ---- the cloud document ----

   users/{uid}/characters/{id}: a few fields to list it by, and the character
   as a JSON string. A string because the character carries user-chosen keys
   (feature names, custom gains) and Firestore restricts field names and map
   depth; a stray key would fail the write at some later moment instead of
   here. `schema: 2` is this shape; 1 was the phone's save. */

export const CLOUD_SCHEMA = 2;

/** Chat is scrollback, not character, and the device that wrote it keeps it. */
export function forCloud(o, opts) {
  const ch = toCanonical(o, opts);
  if (!ch) return null;
  delete ch.chat;
  return ch;
}

/** The fields of the cloud document, minus the server timestamp. */
export function cloudRecord(o, { savedAt = Date.now(), device = '' } = {}) {
  const ch = forCloud(o);
  if (!ch) return null;
  const m = metaOf(ch);
  return {
    name: m.name, classKey: m.classKey, level: m.level,
    savedAt: num(savedAt), device: String(device || ''),
    schema: CLOUD_SCHEMA,
    data: JSON.stringify(ch),
  };
}
