/* Armor features (ruled 2026-12-18).

   An armor in data/armor.json may carry one feature, written like a weapon's:
     featureName, featureType ("Passive", "Action", "Half Action", "Off-Action",
     "On your turn"), featureEffect, and featureCost: the Armor it spends.
   Spending Armor takes it off the character's current Armor. Nobody spends
   Armor they do not have, and it comes back the usual ways (Press On, a Long
   Rest, a repair). A Passive feature is always on and has nothing to press.

   An armor may also name a `line` (Glass Duster, Dragonscale Longcoat): the
   rows of one line are variations of one coat, each a full row of its own so
   every app finds it by name. The gear page draws a line as one row.

   Pure: no DOM, no storage. Both apps' Inventory (sheet/sections/inventory.js)
   draws the button and calls useArmorFeature. */

import { isArmor } from './character.js';

const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

/** The feature on a sheet row: its own fields, else the catalogue entry of the
    same name. Null when it has none.
    @returns {{ name, type, effect, cost, passive } | null} */
export function armorFeature(it, catalogue) {
  if (!it) return null;
  let src = String(it.featureName || '').trim() ? it : null;
  if (!src && Array.isArray(catalogue)) {
    src = catalogue.find(a => String(a?.featureName || '').trim() && sameName(a.name, it.name)) || null;
  }
  if (!src) return null;
  const type = String(src.featureType || '').trim();
  return {
    name: String(src.featureName).trim(),
    type,
    effect: String(src.featureEffect || '').trim(),
    cost: Math.max(0, Math.floor(+src.featureCost) || 0),
    passive: /^passive$/i.test(type),
  };
}

/** One line for a row or a card: "Veil of Grief (Off-Action, 4 Armor): ...". */
export function featureLine(f) {
  if (!f) return '';
  const how = [f.type, f.cost ? `${f.cost} Armor` : ''].filter(Boolean).join(', ');
  return `${f.name}${how ? ` (${how})` : ''}${f.effect ? `: ${f.effect}` : ''}`;
}

/** Does this row show a button for its feature? Worn armor with a feature
    that is not Passive. */
export function hasFeatureButton(it, catalogue) {
  const f = armorFeature(it, catalogue);
  return !!f && !f.passive && it?.equipped === true && isArmor(it);
}

/**
 * Use a worn armor's feature: spend its Armor (in place, on `ch.res.armor`)
 * and say what it does.
 * @returns {{ ok: boolean, said: string, entry?: object }}
 */
export function useArmorFeature(ch, it, catalogue) {
  const f = armorFeature(it, catalogue);
  if (!f) return { ok: false, said: `${it?.name || 'This'} has no feature.` };
  if (f.passive) return { ok: false, said: `${f.name} is always on.` };
  if (it?.equipped !== true) return { ok: false, said: `Put on ${it.name} to use ${f.name}.` };
  const armor = ch?.res?.armor;
  const cur = Math.max(0, Math.floor(+armor?.current) || 0);
  if (f.cost > cur) {
    return { ok: false, said: `${f.name} needs ${f.cost} Armor and you have ${cur}.` };
  }
  if (f.cost) armor.current = cur - f.cost;
  return {
    ok: true,
    said: f.cost ? `${f.name}: ${f.cost} Armor spent, ${armor.current} left` : `${f.name} used`,
    entry: {
      type: 'note',
      charName: ch?.name || 'Unnamed',
      label: f.name,
      tags: [f.type, it.name, f.cost ? `${f.cost} Armor spent` : ''].filter(Boolean),
      text: f.effect,
      rolls: [],
    },
  };
}

/** A random armor where a line counts once: pick a coat, then which kind of
    it. Nine Dragonscale Longcoats are one coat to the loot table, not nine. */
export function pickArmor(list, rnd = Math.random) {
  const groups = [];
  const byLine = new Map();
  for (const a of Array.isArray(list) ? list : []) {
    const key = String(a?.line || '').trim().toLowerCase();
    if (key && byLine.has(key)) { byLine.get(key).push(a); continue; }
    const g = [a];
    if (key) byLine.set(key, g);
    groups.push(g);
  }
  if (!groups.length) return null;
  const g = groups[Math.floor(rnd() * groups.length)];
  return g[Math.floor(rnd() * g.length)];
}
