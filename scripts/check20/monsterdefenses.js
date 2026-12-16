/* A monster's defenses (ruling 2026-12-16).

   A monster in data/monsterbook.json, or one of its variations, may carry
     "defenses": { immune, exposed, absorbs, staggered, bane, hardened }
   each a list of damage types ("Eclipse"), conditions ("Fear") or materials
   ("Silver"). Only the non-empty keys need be written. A variation's lists
   add to the monster's (monstervariations.js merges them as a union).

   defensesOf(m)            the normalized object: every key present, lists trimmed, no duplicates
   defenseLines(m)          ["Immune to Eclipse, Fear", ...] in kind order, for display
   defensesAgainst(m, x)    the kinds that apply to damage type or condition x (any case)
   defenseNotice(m, name, x) "Bone Boar: Immune to Eclipse", or '' (the VTT's warning)

   Pure: no DOM, no storage. The website reaches it as window.Check20Monster
   (a module script loaded before the page's own); the Companion through
   window.Check20 (bridge.js). */

/** The six kinds, in display order. `label` leads the line, `rule` is the one-line rule. */
export const DEFENSE_KINDS = [
  { key: 'immune',    label: 'Immune to',        rule: 'Takes no damage from it, or cannot gain the condition.' },
  { key: 'exposed',   label: 'Exposed to',       rule: 'When hit by it, gains Exposed until the end of its next turn.' },
  { key: 'absorbs',   label: 'Absorbs',          rule: 'It heals the monster instead of hurting it.' },
  { key: 'staggered', label: 'Staggered by',     rule: 'When hit by it, loses its next Half Action.' },
  { key: 'bane',      label: 'Bane',             rule: 'When hit by it, its healing, death-preventing and realm-moving features stop until the end of its next turn.' },
  { key: 'hardened',  label: 'Hardened against', rule: 'It never triggers damage tables against the monster.' },
];

const clean = s => String(s ?? '').trim();
const norm = s => clean(s).toLowerCase();

function listOf(v) {
  const raw = Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : [];
  const seen = new Set();
  const out = [];
  for (const x of raw) {
    const t = clean(x);
    if (t && !seen.has(norm(t))) { seen.add(norm(t)); out.push(t); }
  }
  return out;
}

/** The normalized defenses: every kind as a list (possibly empty). */
export function defensesOf(m) {
  const d = m && typeof m.defenses === 'object' && m.defenses ? m.defenses : {};
  const out = {};
  for (const k of DEFENSE_KINDS) out[k.key] = listOf(d[k.key]);
  return out;
}

/** One display line per kind that has entries, e.g. "Immune to Eclipse, Fear". */
export function defenseLines(m) {
  const d = defensesOf(m);
  return DEFENSE_KINDS.filter(k => d[k.key].length).map(k => `${k.label} ${d[k.key].join(', ')}`);
}

/** The kinds (key, label, rule) whose list holds `what` (a damage type, condition or material; any case). */
export function defensesAgainst(m, what) {
  const w = norm(what);
  if (!w) return [];
  const d = defensesOf(m);
  return DEFENSE_KINDS.filter(k => d[k.key].some(x => norm(x) === w));
}

/** The short notice for damage (or a condition) that meets a defense, or '' when none does.
    "Bone Boar: Immune to Eclipse". A type like "Slashing / Piercing" is checked part by part. */
export function defenseNotice(m, name, what) {
  const bits = [];
  for (const w of String(what ?? '').split(/[,/&+]/).map(clean).filter(Boolean)) {
    for (const k of defensesAgainst(m, w)) bits.push(`${k.label} ${w}`);
  }
  return bits.length ? `${clean(name) || clean(m?.name) || 'Monster'}: ${bits.join('; ')}` : '';
}

/** Two defenses objects added together, no duplicates (a variation onto its monster). */
export function mergeDefenses(a, b) {
  const x = defensesOf({ defenses: a }), y = defensesOf({ defenses: b });
  const out = {};
  for (const k of DEFENSE_KINDS) {
    const list = listOf([...x[k.key], ...y[k.key]]);
    if (list.length) out[k.key] = list;
  }
  return out;
}

if (typeof window !== 'undefined') {
  window.Check20Monster = { ...(window.Check20Monster || {}), DEFENSE_KINDS, defensesOf, defenseLines, defensesAgainst, defenseNotice, mergeDefenses };
}
