/* What the Rules tab's search finds outside the glossary: the damage tables,
   the conditions and the actions — the phone's Ref panel, read from the same
   places the phone reads it. No DOM, so the tests can check the matching.

   One search box serves all four lists. Each list is filtered by its own
   fields, and the tab bar shows how many each one matched, so a search typed
   on the glossary still says "Conditions 2" when the word is only there. */

const norm = s => String(s ?? '').toLowerCase();

/** True when every word of the query appears somewhere in the fields. Word by
    word, so "fire burn" finds the Fire table's Burning row. */
export function matches(q, ...fields) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = fields.flat().map(norm).join(' \u0001 ');
  return words.every(w => hay.includes(w));
}

/* ---- damage tables ----
   `types` is damage.json's `types`: { Slashing: { category, icon, desc, entries[] } }. */

/** [name, table] pairs that match, in the file's order. */
export function filterTables(types, q) {
  return Object.entries(types || {}).filter(([name, t]) =>
    matches(q, name, t.category, t.desc, t.entries || []));
}

/** Grouped by category in the order given, unknown categories after, empty
    groups dropped. The website and the phone group them the same way. */
export function groupTables(pairs, order) {
  const by = new Map();
  for (const p of pairs) {
    const cat = p[1].category || 'Other';
    if (!by.has(cat)) by.set(cat, []);
    by.get(cat).push(p);
  }
  const cats = [...order.filter(c => by.has(c)), ...[...by.keys()].filter(c => !order.includes(c))];
  return cats.map(c => [c, by.get(c)]);
}

/* ---- conditions ---- */

export function filterConditions(list, q) {
  return (list || []).filter(c => matches(q, c.name, c.category, c.effect, c.duration));
}

/* ---- actions ----

   The phone's list is `REF_ACTIONS` in `scripts/chat-cards.js`: group markers
   (`{ group }`) between the entries, short plain descriptions written for a
   thumb. The table loads that file already, for the chat rules, so it reads
   the same constant rather than a copy. If the file did not load, the
   glossary's own action entries stand in — longer, but the same rules. */

/**
 * Flatten to rows that each know their group.
 * @param {Array|null} refActions  the phone's REF_ACTIONS, or null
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
