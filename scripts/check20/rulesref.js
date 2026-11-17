/* The Rules reference as one shared data model (one-sheet S10).

   Four lists, one search box: the glossary, the damage tables, the
   conditions and the actions. Each list is filtered by its own fields, and
   every list counts its hits, so a word typed on one view still says where
   else it turned up. The shared Rules section (sheet/sections/rules.js)
   draws them on both apps; this is the part with no DOM.

   Sources, the same on both apps:
     glossary    data/glossary.json, an array of { term, type, category,
                 definition, duration }
     damage      data/damage.json, { rule, types: { Slashing: { category,
                 icon, desc, entries[] } } }
     conditions  data/conditions.json, an array of { name, category, effect,
                 duration }
     actions     REF_ACTIONS in scripts/chat-cards.js (a classic script both
                 pages load): group markers ({ group }) between { name, desc }
                 rows. Without it, the glossary's action entries stand in.

   Moved from gaslight/scripts/rulesref.js (which re-exports this) with
   rollEffect from reference.js and the damage table roll from tables.js and
   the Companion's rollDamageTable, which rolled a d6 and posted a feature
   card where the table rolled one die per row and posted a table card. One
   rule now: one die the size of the table, posted as a 'table' card (the
   shared cards draw it on both apps). */

import { CONDITION_DISADVANTAGE } from './tray.js';
import { CHECKS, checkLabel } from './rules.js';

/** The views, in order: [key, label, search placeholder]. */
export const RULES_VIEWS = [
  ['glossary', 'Glossary', 'Search the glossary'],
  ['tables', 'Damage', 'Search the damage tables'],
  ['conditions', 'Conditions', 'Search the conditions'],
  ['actions', 'Actions', 'Search the actions'],
];

/** Display order of damage table groups, as the website has it. */
export const TABLE_GROUPS = ['Physical', 'Elemental', 'Realm', 'Other'];

const norm = s => String(s ?? '').toLowerCase();

/** True when every word of the query appears somewhere in the fields. Word by
    word, so "fire burn" finds the Fire table's Burning row. */
export function matches(q, ...fields) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = fields.flat().map(norm).join(' \u0001 ');
  return words.every(w => hay.includes(w));
}

/* ---- glossary ---- */

/** Entries matching a search and a type ('' for all). */
export function glossaryHits(list, q = '', type = '') {
  return (Array.isArray(list) ? list : []).filter(g =>
    (!type || g.type === type) && matches(q, g.term, g.definition));
}

/** The glossary's types, in first-seen order. */
export const glossaryTypes = list => [...new Set((Array.isArray(list) ? list : []).map(g => g.type).filter(Boolean))];

/* ---- damage tables ---- */

/** damage.json's tables, whether given the whole file or its `types`. */
export const tablesOf = damage => (damage?.types && typeof damage.types === 'object' ? damage.types : (damage || {}));

/** [name, table] pairs that match, in the file's order. */
export function filterTables(types, q) {
  return Object.entries(types || {}).filter(([name, t]) =>
    matches(q, name, t.category, t.desc, t.entries || []));
}

/** Grouped by category in the order given, unknown categories after, empty
    groups dropped. The website and the phone group them the same way. */
export function groupTables(pairs, order = TABLE_GROUPS) {
  const by = new Map();
  for (const p of pairs) {
    const cat = p[1].category || 'Other';
    if (!by.has(cat)) by.set(cat, []);
    by.get(cat).push(p);
  }
  const cats = [...order.filter(c => by.has(c)), ...[...by.keys()].filter(c => !order.includes(c))];
  return cats.map(c => [c, by.get(c)]);
}

/** "⚔️ Slashing" or "slashing" -> "Slashing", or null if there is no such table. */
export function tableKey(types, name) {
  const want = String(name || '').replace(/[^A-Za-z]/g, '').toLowerCase();
  return Object.keys(types || {}).find(k => k.toLowerCase() === want) || null;
}

/**
 * Roll a damage table `times` times: one die the size of the table each.
 * Returns the chat message (without its time), or null when there is no
 * such table. `effectOf(result)` gives a condition's effect when a row names
 * one; `rand` is for tests.
 */
export function tableRoll(types, name, { times = 1, charName = '', effectOf = () => '', rand = Math.random } = {}) {
  const key = tableKey(types, name);
  if (!key) return null;
  const table = types[key];
  const entries = table.entries || [];
  const sides = entries.length || 6;
  const results = [];
  for (let i = 0; i < Math.max(1, times); i++) {
    const roll = 1 + Math.floor(rand() * sides);
    const result = entries[roll - 1] || '-';
    results.push({ roll, sides, result, effect: effectOf(result) || '' });
  }
  return { type: 'table', charName, label: `${key} table`, icon: table.icon || '', results };
}

/* ---- conditions ---- */

export function filterConditions(list, q) {
  return (Array.isArray(list) ? list : []).filter(c => matches(q, c.name, c.category, c.effect, c.duration));
}

/** A condition's effect, by name, from the list. */
export const conditionEffect = (list, name) =>
  (Array.isArray(list) ? list : []).find(c => c.name === name)?.effect || '';

/** What a condition does to rolls, in words, or ''. */
export function rollEffect(name) {
  const rule = CONDITION_DISADVANTAGE[name];
  if (!rule) return '';
  if (rule === 'all') return 'Disadvantage on every check';
  const phys = CHECKS.physical.map(c => c.key), ment = CHECKS.mental.map(c => c.key);
  if (rule.length === 5 && phys.every(k => rule.includes(k))) return 'Disadvantage on physical checks';
  if (rule.length === 5 && ment.every(k => rule.includes(k))) return 'Disadvantage on mental checks';
  return 'Disadvantage on ' + rule.map(k => checkLabel(k)).join(' and ');
}

/* ---- actions ---- */

/**
 * Flatten to rows that each know their group.
 * @param {Array|null} refActions  REF_ACTIONS, or null
 * @param {Array} glossary         glossary.json entries, for the fallback
 * @returns {{rows: {group:string, name:string, desc:string}[], source: 'phone'|'glossary'}}
 */
export function actionRows(refActions, glossary = []) {
  if (Array.isArray(refActions) && refActions.some(a => a?.name)) {
    const rows = [];
    let group = 'Actions';
    for (const a of refActions) {
      if (a?.group) group = a.group;
      else if (a?.name) rows.push({ group, name: a.name, desc: a.desc || '' });
    }
    return { rows, source: 'phone' };
  }
  const rows = (glossary || []).filter(g => g.type === 'action')
    .map(g => ({ group: g.category || 'Other', name: g.term, desc: g.definition || '' }));
  return { rows, source: 'glossary' };
}

export function filterActions(rows, q) {
  return (rows || []).filter(r => matches(q, r.name, r.desc, r.group));
}

/** Rows grouped by `group`, first appearance first. */
export function groupRows(rows) {
  const by = new Map();
  for (const r of rows) {
    if (!by.has(r.group)) by.set(r.group, []);
    by.get(r.group).push(r);
  }
  return [...by];
}

/* ---- all four ---- */

/**
 * Hits per view for one search: { glossary, tables, conditions, actions }.
 * `data` is { glossary, damage, conditions, actions } as loaded (any may be null).
 */
export function rulesCounts(data, q, type = '') {
  return {
    glossary: glossaryHits(data?.glossary, q, type).length,
    tables: filterTables(tablesOf(data?.damage), q).length,
    conditions: filterConditions(data?.conditions, q).length,
    actions: filterActions(actionRows(data?.actions, data?.glossary || []).rows, q).length,
  };
}
