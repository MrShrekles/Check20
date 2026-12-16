/* A monster's variations.

   Any monster in data/monsterbook.json may carry
     "variations": [{ name, pl?, size?, origin?, damage_type?, look?, features?, art?,
        check_physical?, check_mental?, rarity?, environment?, behavior?, motivation?,
        walk?, fly?, swim?, climb?, melee_attack?, ranged_attack?, spell?, spells?,
        description?, lore?, emoji? }]
   Each is the same creature in another guise: a Wolf, a Dire Wolf, a Frost
   Wolf. resolveVariation(m, i) builds the monster you would see for one of
   them, as a new object (the book's own entry is never touched).

   What a variation changes:
   - name, pl, size, origin, art, emoji (the variation's, else the monster's; the
     emoji is the token and book fallback until real art exists);
   - any of rarity, environment, behavior, motivation, walk, fly, swim, climb,
     spell, spells, lore, melee_attack, ranged_attack the variation sets
     replaces the monster's;
   - description: the variation's "description", else its "look", else the monster's;
   - the two checks: the variation's own when it sets both, else split again
     to the new PL, keeping the monster's leaning (Physical share = round(pl * check_physical / m.pl)); a monster
     with no PL keeps its checks;
   - features: the monster's list (shared), then the variation's, each of those
     marked _variation: true; a variation feature with the same name as a shared
     one (any case) replaces it in place;
   - defenses (immune, exposed, absorbs, staggered, bane, hardened): the variation's
     lists add to the monster's, no duplicates (monsterdefenses.js);
   - natural NPC weapons (names like "Bite (NPC, Medium)") move to the
     variation's size (unless the variation sets that attack itself): Tiny/Small 1d4, Medium 1d6, Large 2d6 Reach, Giant 3d6 Reach,
     Environmental 4d6 Reach (data/weapons.json, "Claw (NPC, Large)" and the like); a damage_type on
     the variation replaces the attack's own.

   flattenMonsters(list) gives every variation as a monster of its own
   (_base, _variationIndex) for code that finds monsters by name.

   Pure: no DOM, no storage. The website reaches it as window.Check20Monster
   (a module script loaded before the page's own). */

import { mergeDefenses } from './monsterdefenses.js';

/* The natural NPC weapon for a size class: the weapon's size word, its dice and its range. */
const NPC_WEAPON = {
  Small:         { size: 'Small',         damage: '1d4', range: 'Melee' },
  Medium:        { size: 'Medium',        damage: '1d6', range: 'Melee' },
  Large:         { size: 'Large',         damage: '2d6', range: 'Reach' },
  Giant:         { size: 'Giant',         damage: '3d6', range: 'Reach' },
  Environmental: { size: 'Environmental', damage: '4d6', range: 'Reach' },
};
const SIZE_CLASS = { Tiny: 'Small', Small: 'Small', Medium: 'Medium', Large: 'Large', Giant: 'Giant', Environmental: 'Environmental', Monolithic: 'Giant' };
const NPC_NAME = /^(.*)\(NPC, (Tiny|Small|Medium|Large|Giant|Environmental)\)$/;

const ATTACK_KEYS = ['melee_attack', 'ranged_attack', 'melee', 'ranged'];

/* One attack at the variation's size and damage type; the same object when nothing changes. */
function resizeAttack(atk, size, damageType) {
  if (!atk || typeof atk !== 'object') return atk;
  let out = atk;
  const hit = NPC_NAME.exec(String(atk.name ?? ''));
  const weapon = NPC_WEAPON[SIZE_CLASS[size]];
  if (hit && weapon) {
    const name = `${hit[1]}(NPC, ${weapon.size})`;
    if (name !== atk.name) {
      out = { ...atk, name, damage: weapon.damage };
      if (weapon.range === 'Reach') out.range = 'Reach'; else delete out.range;
    }
  }
  if (damageType) {
    out = { ...out };
    if ('type' in out && !('damage_type' in out)) out.type = damageType; else out.damage_type = damageType;
  }
  return out;
}

/* Fields a variation may set outright; whatever it sets replaces the monster's. */
const OVERRIDE_KEYS = ['rarity', 'environment', 'behavior', 'motivation', 'walk', 'fly', 'swim', 'climb', 'spell', 'spells', 'lore'];
const ATTACK_OVERRIDES = { melee_attack: 'melee', ranged_attack: 'ranged' };
const has = x => x !== undefined && x !== null && x !== '';

/** The monster as its variation `index` (a new object; m is not changed). A bad index gives a copy of m. */
export function resolveVariation(m, index) {
  const v = m && Array.isArray(m.variations) ? m.variations[index] : null;
  if (!v) return m ? { ...m } : m;
  const out = { ...m };
  out.name = v.name || m.name;
  if (has(v.pl)) out.pl = Number(v.pl);
  if (v.size) out.size = v.size;
  if (v.origin) out.origin = v.origin;
  out.art = v.art || m.art;
  if (out.art === undefined) delete out.art;
  out.emoji = v.emoji || m.emoji;
  if (out.emoji === undefined) delete out.emoji;
  for (const k of OVERRIDE_KEYS) if (has(v[k])) out[k] = v[k];
  out.description = has(v.description) ? v.description : has(v.look) ? v.look : m.description;
  if (out.description === undefined) delete out.description;

  const basePl = Number(m.pl);
  if (has(v.check_physical) && has(v.check_mental)) {
    out.check_physical = Number(v.check_physical);
    out.check_mental = Number(v.check_mental);
  } else if (basePl > 0 && m.check_physical != null && out.pl != null && out.pl !== m.pl) {
    out.check_physical = Math.round(out.pl * Number(m.check_physical) / basePl);
    out.check_mental = out.pl - out.check_physical;
  } else {
    if (has(v.check_physical)) out.check_physical = Number(v.check_physical);
    if (has(v.check_mental)) out.check_mental = Number(v.check_mental);
  }

  // An attack the variation sets is its own, as written; the rest follow its size and damage type.
  const own = new Set();
  for (const [k, alias] of Object.entries(ATTACK_OVERRIDES)) {
    if (v[k] && typeof v[k] === 'object') { out[k] = { ...v[k] }; delete out[alias]; own.add(k); own.add(alias); }
  }
  for (const k of ATTACK_KEYS) if (m[k] && !own.has(k)) out[k] = resizeAttack(m[k], out.size, v.damage_type);

  const shared = Array.isArray(m.features) ? m.features : [];
  const key = f => String(f?.name ?? '').trim().toLowerCase();
  const extra = Array.isArray(v.features) ? v.features.map(f => ({ ...f, _variation: true })) : [];
  // A variation feature named like a shared one takes its place; the others follow.
  const taken = new Set();
  const merged = shared.map(f => {
    const i = extra.findIndex((e, j) => !taken.has(j) && key(e) && key(e) === key(f));
    if (i < 0) return f;
    taken.add(i);
    return extra[i];
  });
  out.features = [...merged, ...extra.filter((e, j) => !taken.has(j))];

  if (m.defenses || v.defenses) {
    const d = mergeDefenses(m.defenses, v.defenses);
    if (Object.keys(d).length) out.defenses = d; else delete out.defenses;
  }
  return out;
}

/** The list with every variation as a monster of its own (_base, _variationIndex); monsters without variations stay as they are. */
export function flattenMonsters(list) {
  const out = [];
  for (const m of Array.isArray(list) ? list : []) {
    if (m && Array.isArray(m.variations) && m.variations.length) {
      m.variations.forEach((v, i) => {
        const r = { ...resolveVariation(m, i), _base: m.name, _variationIndex: i };
        delete r.variations;
        out.push(r);
      });
    } else out.push(m);
  }
  return out;
}

/** Index of the variation named like the monster itself, else 0. */
export function defaultVariationIndex(m) {
  const list = Array.isArray(m?.variations) ? m.variations : [];
  const i = list.findIndex(v => v?.name === m.name);
  return i < 0 ? 0 : i;
}

/** Index of the first variation whose name contains `query` (any case), else -1. */
export function findVariation(m, query) {
  const q = String(query ?? '').trim().toLowerCase();
  const list = Array.isArray(m?.variations) ? m.variations : [];
  if (!q) return -1;
  return list.findIndex(v => String(v?.name ?? '').toLowerCase().includes(q));
}

if (typeof window !== 'undefined') {
  window.Check20Monster = { ...(window.Check20Monster || {}), resolveVariation, flattenMonsters, defaultVariationIndex, findVariation };
}
