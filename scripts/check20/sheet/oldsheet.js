/* The old paper sheet's save, becoming a character in the one shape.

   The printable sheet used to keep itself as a flat map of its form fields,
   { charName, species, agilityTotal, w1-name, cond-bleeding, ... }, either in
   the browser (`check20Character`) or in a downloaded .json file. Neither app
   reads that. This is the one-way door: it takes that map and returns a
   canonical character (shape.js), so an old save prints through the new path
   and can be opened in the apps once saved.

   What comes across: name, species and option, class, path, talent, the ten
   checks, wounds, armour, Mana, class resource, conditions, Press On ticks,
   weapons, armour, items, additional equipment, wealth, the bio fields, the
   session notes (as Notes) and the NPC rows (as Loyalty & NPCs).

   What does not: Level and Specialization (both retired), the derived Move and
   Low Light boxes (the apps work them out), the old "feature details" text
   (the apps read that from the data), and the old table's Ally/Neutral/Foe
   marks (they were not form fields).

   Two readings worth knowing. A check's old Total was the whole number and the
   Bonus the part of it that was bonus, so mod = Total - Bonus and the new
   total equals the old Total. And the weapon table's field names do not match
   its headings: the old sheet kept the Check column in `-dmg` and the Damage
   column in `-type`, so they are read by what the heading said.

   Pure: no DOM, no storage. */

import { toCanonical } from '../shape.js';
import { CHECK_KEYS } from '../rules.js';

const OLD_CHECKS = {
  agi: 'agility', cra: 'crafting', ste: 'stealth', str: 'strength', sur: 'survival',
  inf: 'influence', int: 'intellect', lck: 'luck', obs: 'observation', spi: 'spirit',
};

/** Old condition field -> the condition's name in conditions.json. */
const COND_NAMES = {
  bleeding: 'Bleeding', broken: 'Broken', concussion: 'Concussion', coughing: 'Coughing',
  dislocation: 'Dislocation', slowed: 'Slowed', pinned: 'Pinned', prone: 'Prone', blind: 'Blind',
  charmed: 'Charmed', confused: 'Confused', deaf: 'Deaf', fear: 'Fear', intangible: 'Intangible',
  invisible: 'Invisible', stunned: 'Stunned', exhaustion: 'Exhaustion', constrained: 'Constrained',
  unconscious: 'Unconscious', exposed: 'Exposed', injured: 'Injured',
};

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const txt = v => String(v ?? '').trim();
const num = v => (txt(v) !== '' && Number.isFinite(Number(v)) ? Number(v) : 0);
const on = v => v === true || v === 'on' || v === 'true' || v === '1' || v === 1;

/** True when this looks like the old sheet's save rather than any other shape. */
export function isOldSheet(o) {
  return isObj(o) && !('shape' in o) && !isObj(o.char) && !isObj(o.res) && !isObj(o.checks)
    && ('charName' in o || 'agilityTotal' in o || 'woundsTotal' in o || 'class' in o || 'species' in o);
}

/**
 * @param {object} old  the flat field map
 * @returns {object|null} a canonical character, or null when it is not an object
 */
export function fromOldSheet(old) {
  if (!isObj(old)) return null;
  const o = old;

  const checks = {};
  for (const k of CHECK_KEYS) {
    const name = OLD_CHECKS[k];
    const total = num(o[`${name}Total`]);
    const bonus = num(o[`${name}Bonus`]);
    checks[k] = { mod: total - bonus, bonus, armorBonus: 0 };
  }

  const equipment = [];
  for (let i = 1; i <= 4; i++) {
    const name = txt(o[`w${i}-name`]);
    if (!name) continue;
    const it = { name, category: 'weapon', equipped: true };
    if (txt(o[`w${i}-dmg`])) it.check = txt(o[`w${i}-dmg`]);
    if (txt(o[`w${i}-type`])) it.damage = txt(o[`w${i}-type`]);
    if (txt(o[`w${i}-range`])) it.range = txt(o[`w${i}-range`]);
    if (txt(o[`w${i}-notes`])) it.properties = txt(o[`w${i}-notes`]);
    equipment.push(it);
  }
  for (let i = 1; i <= 2; i++) {
    const name = txt(o[`a${i}-name`]);
    if (!name) continue;
    const it = { name, category: 'armor', equipped: true, armor: num(o[`a${i}-value`]) };
    if (txt(o[`a${i}-notes`])) it.properties = txt(o[`a${i}-notes`]);
    equipment.push(it);
  }
  for (let i = 1; i <= 18; i++) {
    const name = txt(o[`i${i}-name`]);
    if (!name) continue;
    const it = { name, category: 'gear', equipped: false };
    if (txt(o[`i${i}-notes`])) it.notes = txt(o[`i${i}-notes`]);
    equipment.push(it);
  }
  if (txt(o.addEquip)) equipment.push({ name: 'Additional equipment', category: 'gear', equipped: false, notes: txt(o.addEquip) });

  const npcs = [];
  for (let i = 1; i <= 10; i++) {
    const name = txt(o[`npc${i}-name`]);
    if (!name) continue;
    npcs.push({ name, loyalty: 0, notes: [txt(o[`npc${i}-faction`]), txt(o[`npc${i}-notes`])].filter(Boolean).join('. ') });
  }

  const conditions = Object.entries(COND_NAMES).filter(([k]) => on(o[`cond-${k}`])).map(([, name]) => name);

  const pressOn = (on(o.pressOn1) ? 1 : 0) + (on(o.pressOn2) ? 1 : 0);

  const raw = {
    shape: 1,
    name: txt(o.charName),
    species: txt(o.species),
    speciesOption: txt(o.subspecies),
    classKey: txt(o.class).toLowerCase(),
    pathName: txt(o.path),
    talentName: txt(o.talent),
    age: txt(o.age), size: txt(o.size), diet: txt(o.diet), language: txt(o.language),
    motivation: txt(o.motivation), trinket: txt(o.trinket),
    wealth: num(o.gp),
    notes: txt(o['session-notes']),
    npcs,
    checks,
    res: {
      hp: { current: num(o.woundsCurrent), max: num(o.woundsTotal), bonus: 0 },
      armor: { current: num(o.armorCurrent), max: num(o.armorTotal) },
      mana: { current: num(o['spell-points']), max: num(o['spell-points_max']) },
      classRes: { current: num(o['class-resource']), max: num(o['class-resource_max']), label: 'Resource' },
      custom: [],
    },
    conditions,
    equipment,
  };
  if (pressOn) raw.recovery = { pressOnUsed: pressOn };

  const ch = toCanonical(raw);
  delete ch.level;
  delete ch.special;
  delete ch.specialization;
  return ch;
}
