/* Printables: the sets, in the order the page lists them (ruled 2026-12-16).

   A set is { id, label, blurb, layout, filters(data), render(data, params) }.
   `render` returns { html, count, unit, layout, note? }. To add a set, write
   its file in this folder and add one line to SETS: the page, the tests and
   the filters pick it up.

   The order is P4's: reference, Narrator screen, spell cards, condition
   cards, monster cards, item cards, loyalty scene cards. */

import { referenceSet } from './reference.js';
import { narratorSet } from './narrator.js';
import { spellSet } from './spells.js';
import { conditionSet } from './conditions.js';
import { monsterSet } from './monsters.js';
import { itemSet } from './items.js';
import { loyaltySet } from './loyalty.js';

export const SETS = [referenceSet, narratorSet, spellSet, conditionSet, monsterSet, itemSet, loyaltySet];

/** A set by id; the first set when the id is not known. */
export const setById = id => SETS.find(s => s.id === id) || SETS[0];

/** The data files the sets read, by the name each set's `data` bundle uses. */
export const DATA_FILES = {
  spells: 'spells.json', conditions: 'conditions.json', damage: 'damage.json', glossary: 'glossary.json',
  loyaltyScenes: 'loyalty-scenes.json', monsterbook: 'monsterbook.json',
  weapons: 'weapons.json', armor: 'armor.json', items: 'items.json', enchanted: 'enchanted.json',
};
