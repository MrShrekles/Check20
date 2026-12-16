/* A monster's variations.

   Any monster in data/monsterbook.json may carry
     "variations": [{ name, pl, size, origin?, damage_type?, look?, features?, art? }]
   Each is the same creature in another guise: a Wolf, a Dire Wolf, a Frost
   Wolf. resolveVariation(m, i) builds the monster you would see for one of
   them, as a new object (the book's own entry is never touched).

   What a variation changes:
   - name, pl, size, origin, art (the variation's, else the monster's);
   - description: the variation's "look" when it has one;
   - the two checks are split again to the new PL, keeping the monster's
     leaning (Physical share = round(pl * check_physical / m.pl)); a monster
     with no PL keeps its checks;
   - features: the monster's list, then the variation's, each of those marked
     _variation: true;
   - natural NPC weapons (names like "Bite (NPC, Medium)") move to the
     variation's size: Tiny/Small 1d4, Medium 1d6, Large/Giant 2d6 with Reach
     (data/weapons.json, "Claw (NPC, Large)" and the like); a damage_type on
     the variation replaces the attack's own.

   Pure: no DOM, no storage. The website reaches it as window.Check20Monster
   (a module script loaded before the page's own). */

/* The natural NPC weapon for a size class: the weapon's size word, its dice and its range. */
const NPC_WEAPON = {
  Small:  { size: 'Small',  damage: '1d4', range: 'Melee' },
  Medium: { size: 'Medium', damage: '1d6', range: 'Melee' },
  Large:  { size: 'Large',  damage: '2d6', range: 'Reach' },
};
const SIZE_CLASS = { Tiny: 'Small', Small: 'Small', Medium: 'Medium', Large: 'Large', Giant: 'Large', Monolithic: 'Large' };
const NPC_NAME = /^(.*)\(NPC, (Tiny|Small|Medium|Large|Giant)\)$/;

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

/** The monster as its variation `index` (a new object; m is not changed). A bad index gives a copy of m. */
export function resolveVariation(m, index) {
  const v = m && Array.isArray(m.variations) ? m.variations[index] : null;
  if (!v) return m ? { ...m } : m;
  const out = { ...m };
  out.name = v.name || m.name;
  if (v.pl != null && v.pl !== '') out.pl = Number(v.pl);
  if (v.size) out.size = v.size;
  if (v.origin) out.origin = v.origin;
  out.art = v.art || m.art;
  if (out.art === undefined) delete out.art;
  out.description = v.look ? v.look : m.description;
  if (out.description === undefined) delete out.description;

  const basePl = Number(m.pl);
  if (basePl > 0 && m.check_physical != null && out.pl != null && out.pl !== m.pl) {
    out.check_physical = Math.round(out.pl * Number(m.check_physical) / basePl);
    out.check_mental = out.pl - out.check_physical;
  }

  for (const k of ATTACK_KEYS) if (m[k]) out[k] = resizeAttack(m[k], out.size, v.damage_type);

  const own = Array.isArray(m.features) ? m.features : [];
  const extra = Array.isArray(v.features) ? v.features.map(f => ({ ...f, _variation: true })) : [];
  out.features = [...own, ...extra];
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
  window.Check20Monster = { ...(window.Check20Monster || {}), resolveVariation, defaultVariationIndex, findVariation };
}
