/* Who a character is: the rules for choosing a class, a path, a talent or a
   species, and for grouping the features they give (one-sheet S8).

   Written once. The table's Features panel and the Companion's Features tab
   both draw scripts/check20/sheet/sections/features.js, which calls these;
   neither app has a copy of them. Before S8 the table had one half (clear the
   path and talent when the class changes; fill only empty species fields) and
   the phone the other (add the class's starting kit; overwrite size, diet and
   language), and each did its own upgrade grouping.

   What choosing does:
     class     clears the path, the talent and both step maps when the class
               changes; the first time a class is chosen its starting kit goes
               in the Pack (giveStartingKit).
     path      sets it, clears its step map, grants its opening step.
     talent    the same for the talent.
     species   copies name, lineage, option and features onto the character;
               size, diet and language are filled when empty or when they were
               the previous species' own (so a player's own wording stays).
   Mana and the class resource follow from the chosen text (character.js reads
   it through setClassSources), so the host's changed() is all that is left.

   Pure: no DOM, no storage, no network. */

import { stepKey, freeIndexes } from './rules.js';
import { addStartingKit } from './inventory.js';

export const CLASS_KEYS = ['tank', 'support', 'professional', 'merchant', 'mage'];

export const titleCase = s => (s ? s[0].toUpperCase() + s.slice(1) : '');

/** Mark the opening step (step 0) of whichever path and talent the character
    has: granted, never bought. An entry with two opening steps gets both
    (R1). Safe to call repeatedly. */
export function grantOpeningSteps(ch) {
  if (!ch) return ch;
  const prog = ch.progression ||= {};
  if (ch.pathName) for (const i of freeIndexes(ch.pathName)) (prog.pathChecked ||= {})[stepKey(ch.pathName, i)] = true;
  if (ch.talentName) for (const i of freeIndexes(ch.talentName)) (prog.talentChecked ||= {})[stepKey(ch.talentName, i)] = true;
  return ch;
}

/* ---- choosing ---- */

/** Choose a class. Paths and talents belong to a class, so a different class
    clears both and their step maps. True when the class changed. */
export function chooseClass(ch, key) {
  if (!ch || !CLASS_KEYS.includes(key) || key === ch.classKey) return false;
  /* A Merchant regains 1 token on a Long Rest, not all of them (R3). One
     class, one line: set when it is chosen, cleared when it is left, and
     never over something the player wrote. */
  const rec = ch.recovery ||= {};
  if (key === 'merchant' && !String(rec.lrResource ?? '').trim()) rec.lrResource = '1';
  else if (ch.classKey === 'merchant' && rec.lrResource === '1') rec.lrResource = '';
  ch.classKey = key;
  ch.pathName = '';
  ch.talentName = '';
  const prog = ch.progression ||= {};
  prog.pathChecked = {};
  prog.talentChecked = {};
  return true;
}

/** Choose a path: its step map starts empty, its opening step is granted. */
export function choosePath(ch, name) {
  if (!ch) return false;
  ch.pathName = name;
  (ch.progression ||= {}).pathChecked = {};
  grantOpeningSteps(ch);
  return true;
}

/** Choose a talent: the same for the talent. */
export function chooseTalent(ch, name) {
  if (!ch) return false;
  ch.talentName = name;
  (ch.progression ||= {}).talentChecked = {};
  grantOpeningSteps(ch);
  return true;
}

/* A species field is filled when empty, or when it was the previous species'
   own value (a player who typed their own keeps it). */
const fill = (ch, key, value, old) => {
  if (!value) return;
  if (!ch[key] || (old && ch[key] === old)) ch[key] = value;
};

/**
 * Copy a species' identity and features onto a character.
 * @param {object} ch
 * @param {object} s     the species entry (species.json)
 * @param {object} [prev] the species it replaces, when known
 */
export function applySpecies(ch, s, prev = null) {
  ch.species = s.name;
  ch.speciesLineage = s.lineage;
  ch.speciesOption = s.option;
  ch.speciesFeature = s.feature_name
    ? { name: s.feature_name, effect: s.feature_effect, action: s.fetAction, check: s.fetCheck } : null;
  ch.speciesSubFeature = s['sub-fet-name']
    ? { name: s['sub-fet-name'], effect: s['sub-fet-effect'] } : null;
  fill(ch, 'size', s.size, prev?.size);
  fill(ch, 'language', s.language, prev?.language);
  fill(ch, 'diet', s.diet, prev?.diet);
  return ch;
}

/* ---- the starting kit ---- */

/** armor, weapon or gear, from the name and the written text. */
export function kitCategory(name, notes) {
  const n = String(name || '').toLowerCase();
  const d = String(notes || '').toLowerCase();
  if (d.includes('armor:') || n.includes('armor') || n.includes('shield') || n.includes('cloak') || n.includes('robes')) return 'armor';
  if (/\dd\d/.test(d) || /\dd\d/.test(n)) return 'weapon';
  return 'gear';
}

/** The kit a class is written with in classes.json: [{ name, description }]. */
export function kitOf(classes, key) {
  const c = (Array.isArray(classes) ? classes : Object.values(classes || {}))
    .find(x => String(x?.name || '').toLowerCase() === key);
  return (c?.equipment || []).filter(e => e && String(e.name || '').trim());
}

/**
 * Put a class's starting kit in the Pack, as the phone has always done when a
 * class is first chosen: an item the character already holds by name is
 * skipped, the rest go through addStartingKit (stacked, then worn and wielded
 * within the slots and hands). An item found in the catalogue arrives with its
 * stats; the rest as written, which addToPack reads a stat line out of.
 * @param {object} ch
 * @param {object[]} classes  classes.json's list
 * @param {string} key        the class
 * @param {object} [opts]
 * @param {(name: string) => object|null} [opts.resolve]  a catalogue item by name
 * @param {() => string} [opts.makeId]
 * @returns {object[]} the rows that now hold the kit
 */
export function giveStartingKit(ch, classes, key, { resolve, makeId } = {}) {
  const held = new Set((ch.equipment || []).map(e => e?.name));
  const items = [];
  for (const it of kitOf(classes, key)) {
    if (held.has(it.name)) continue;
    const hit = resolve ? resolve(it.name) : null;
    items.push(hit ? { ...hit } : {
      name: it.name, notes: it.description || '', category: kitCategory(it.name, it.description),
    });
  }
  return items.length ? addStartingKit(ch, items, makeId) : [];
}

/* ---- grouping features ---- */

const ROMAN = /\s+(II|III|IV|V|VI|VII|VIII|IX|X)\s*$/i;

/** "Bloodletting: Bloodmark" and "Relentless II" both belong to their base. */
export const featFamily = name =>
  String(name || '').split(':')[0].replace(ROMAN, '').trim();

/** "Bloodletting: Bloodmark" is Bloodmark once you already know the family. */
export const shortName = name => {
  const t = String(name || '');
  const i = t.indexOf(':');
  return i > 0 ? t.slice(i + 1).trim() : t;
};

/** An upgrade is written with the action "Upgrade", or "Base II". */
export const isUpgradeCard = c =>
  String(c?.action || '').toLowerCase() === 'upgrade' || ROMAN.test(String(c?.name || ''));

/**
 * The cards a character has, grouped so an upgrade sits under the feature it
 * upgrades: [{ base, upgrades: [] }] in the order of each group's first card.
 * An upgrade whose base has not been taken stands alone, as a feature of its
 * own; so does a second non-upgrade card of the same family. One rule for both
 * apps (the table grouped by name alone, the phone by action and numeral).
 * @param {object[]} cards  each { name, action, ... }
 */
export function groupFamilies(cards) {
  const list = Array.isArray(cards) ? cards : [];
  const bases = new Map();   // family -> the group its base leads
  const groups = list.map(() => null);
  list.forEach((c, i) => {
    if (isUpgradeCard(c)) return;
    const fam = featFamily(c.name) || c.name || 'Unnamed';
    const g = { base: c, upgrades: [] };
    groups[i] = g;
    if (!bases.has(fam)) bases.set(fam, g);
  });
  list.forEach((c, i) => {
    if (!isUpgradeCard(c)) return;
    const g = bases.get(featFamily(c.name) || c.name || 'Unnamed');
    if (g) g.upgrades.push(c); else groups[i] = { base: c, upgrades: [] };
  });
  return groups.filter(Boolean);
}

/** The opening sentence, for a card that is closed: cut at a sentence where
    there is one, at a word where the sentence runs long. */
export function firstLine(text, max = 96) {
  const t = String(text || '').trim().replace(/\s+/g, ' ');
  if (!t) return '';
  const stop = t.search(/[.!?](\s|$)/);
  let out = stop > 0 && stop < max ? t.slice(0, stop + 1) : t;
  if (out.length > max) {
    const cut = out.lastIndexOf(' ', max);
    out = out.slice(0, cut > 40 ? cut : max).trim() + '…';
  }
  return out;
}
