/* One-sheet stage S3: one armor, check-bonus and bulk rule for both apps.
   recalcGear() and friends live in scripts/check20/character.js; the table
   calls them through recalcEquipment / reconcile, the Companion through
   phoneGearView(). The screens are on the check-by-hand list in
   docs/notes/one-sheet-s3.md. */

import {
  recalcGear, phoneGearView, parseCheckMods, isArmor, armorRating, bulkStatus,
  movement, equipMoveBonus, equipLowlightBonus, checkTotal,
} from '../../scripts/check20/character.js';
import { makeCharacter, reconcile, recalcEquipment } from '../scripts/character.js';
import * as shape from '../../scripts/check20/shape.js';
import { transferPayload, entryFromPayload, fromStatLine } from '../../scripts/check20/inventory.js';
import { unitsOf } from '../../scripts/check20/charmerge.js';

let pass = 0, fail = 0;
const fails = [];
function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
}

const char = (equipment, armor = { current: 0, max: 0, bonus: 0 }) => {
  const ch = makeCharacter({ id: 't' });
  ch.equipment = equipment;
  ch.res.armor = armor;
  return ch;
};
const worn = it => ({ equipped: true, ...it });

/* ---- what counts as armor, and its rating ---- */
{
  is(isArmor({ category: 'shield' }), true, 'a shield is armor');
  is(isArmor({ category: 'armor' }), true, 'armor is armor');
  is(isArmor({ category: 'gear' }), false, 'gear is not');
  is(isArmor(null), false, 'nothing is not');

  const ch = char([worn({ name: 'Light Armor', category: 'armor', armor: 5 }),
    worn({ name: 'Light Shield', category: 'shield', armor: 3 })]);
  recalcGear(ch);
  is(ch.res.armor.max, 8, 'a worn shield adds to the maximum, as the table always did');

  is(armorRating({ armor: 5, armorRating: 2 }), 5, 'rating: `armor` first');
  is(armorRating({ armorRating: 4 }), 4, 'rating: then the phone\'s `armorRating`');
  is(armorRating({ armor: '6' }), 6, 'rating: a string number reads');
  is(armorRating({ notes: '7 Armor, Stealth -1' }), 7, 'rating: then "N Armor" at the start of the notes');
  is(armorRating({ notes: 'Stealth -1, 7 Armor' }), 0, 'rating: only at the start');
  is(armorRating({}), 0, 'rating: none is 0');
}

/* ---- check bonuses ---- */
{
  is(parseCheckMods('Stealth +1, Agility+1'), { agi: 1, ste: 1 }, 'two checks from one string');
  is(parseCheckMods('Stealth +1, Stealth -2'), { ste: -1 }, 'two mods on one check add up');
  is(parseCheckMods('Magic -1'), {}, '"Magic -1" is not a check and is ignored');
  is(parseCheckMods(''), {}, 'nothing from nothing');

  const ch = char([
    worn({ name: 'Heavy Armor', category: 'armor', armor: 8, checkBonus: 'Strength +1', checkPenalty: 'Stealth -2', notes: 'Stealth +1' }),
    { name: 'Silk Scarf', category: 'gear', checkBonus: 'Stealth +1', notes: 'Stealth +5 (a note to myself)' },
  ]);
  recalcGear(ch);
  is(ch.checks.ste.armorBonus, 0, 'penalty -2, armor notes +1 and a scarf +1 accumulate on Stealth');
  is(ch.checks.str.armorBonus, 1, 'and the bonus lands on Strength');

  const sh = char([worn({ name: 'Tower Shield', category: 'shield', armor: 10, notes: 'Agility -1' })]);
  recalcGear(sh);
  is(sh.checks.agi.armorBonus, -1, 'a shield\'s notes count, as armor\'s do');

  const again = char([worn({ name: 'Light Armor', category: 'armor', armor: 5, checkBonus: 'Stealth +1' })]);
  recalcGear(again); recalcGear(again);
  is(again.checks.ste.armorBonus, 1, 'running twice does not stack');
}

/* ---- the maximum: gear + bonus ---- */
{
  const npc = char([], { current: 4, max: 7 });
  recalcGear(npc);
  is([npc.res.armor.bonus, npc.res.armor.max, npc.res.armor.current], [7, 7, 4],
    'migration: owns no armor, hand-set max 7 becomes bonus 7, max stays 7');

  const armed = char([worn({ name: 'Light Armor', category: 'armor', armor: 5 })], { current: 5, max: 9 });
  recalcGear(armed);
  is([armed.res.armor.bonus, armed.res.armor.max], [0, 5], 'migration: owns armor, bonus 0, max from gear');

  const packed = char([{ name: 'Light Armor', category: 'armor', armor: 5, equipped: false }], { current: 6, max: 7 });
  recalcGear(packed);
  is([packed.res.armor.bonus, packed.res.armor.max, packed.res.armor.current], [0, 0, 0],
    'unworn armor gives nothing, but owning it still means the old maximum was the gear\'s');

  const blankNpc = char([], { current: 0, max: 0 });
  recalcGear(blankNpc);
  is(blankNpc.res.armor.bonus, 0, 'migration: nothing set is bonus 0');

  const both = char([worn({ name: 'Light Armor', category: 'armor', armor: 5 })], { current: 2, max: 7, bonus: 2 });
  recalcGear(both);
  is([both.res.armor.max, both.res.armor.current], [7, 2], 'max = gear 5 + bonus 2; current kept');

  const blank = char([worn({ name: 'Light Armor', category: 'armor', armor: 5 })], { current: 0, max: 0, bonus: 1 });
  recalcGear(blank);
  is([blank.res.armor.max, blank.res.armor.current], [6, 6], 'a blank pool fills to the new maximum');

  const clamp = char([], { current: 9, max: 9, bonus: 3 });
  recalcGear(clamp);
  is([clamp.res.armor.max, clamp.res.armor.current], [3, 3], 'current is clamped to the maximum');

  const neg = char([], { current: 2, max: 2, bonus: -4 });
  recalcGear(neg);
  is(neg.res.armor.max, 0, 'the maximum never goes below 0');

  const nores = { checks: {}, equipment: [] };
  recalcGear(nores);
  is(nores.res.armor, { current: 0, max: 0, bonus: 0 }, 'a character with no armor pool gets one');

  const fresh = makeCharacter({ id: 'n' });
  is(fresh.res.armor.bonus, 0, 'a new table character starts with bonus 0');
  reconcile(fresh);
  is([fresh.res.armor.max, fresh.res.armor.current], [0, 0], 'and reconciles to 0 of 0');

  const t = char([], { current: 3, max: 5 });
  recalcEquipment(t);
  is([t.res.armor.bonus, t.res.armor.max], [5, 5], 'the table\'s recalcEquipment is the shared rule');
}

/* ---- movement: movePenalty ---- */
{
  const base = char([]);
  const heavy = char([worn({ name: 'Heavy Armor', category: 'armor', armor: 8, movePenalty: '-5' })]);
  is(movement(heavy) - movement(base), -5, 'worn armor\'s movePenalty "-5" lowers movement');
  const packedHeavy = char([{ name: 'Heavy Armor', category: 'armor', armor: 8, movePenalty: -10, equipped: false }]);
  is(movement(packedHeavy), movement(base), 'packed armor\'s penalty does nothing');
  const emptyPen = char([worn({ name: 'Light Armor', category: 'armor', armor: 5, movePenalty: '' })]);
  is(movement(emptyPen), movement(base), 'an empty movePenalty is 0');
  const boots = char([worn({ name: 'Boots', category: 'Fashion', moveMod: 10 }),
    worn({ name: 'Plate', category: 'armor', armor: 10, movePenalty: -20 })]);
  is(equipMoveBonus(boots), -10, 'moveMod and movePenalty add together');
  is(equipLowlightBonus(char([{ name: 'Lantern', category: 'gear', lowlightMod: 10 }])), 10, 'low light from kit');
}

/* ---- bulk ---- */
{
  const ch = char([
    { name: 'Rope', category: 'gear', bulk: 1, qty: 3 },
    { name: 'Heavy Armor', category: 'armor', armor: 8, bulk: 4, equipped: false },
    worn({ name: 'Sword', category: 'weapon', bulk: '2' }),
  ]);
  ch.checks.str = { mod: 3, bonus: 1, armorBonus: -1 };
  const b = bulkStatus(ch);
  is(b.carried, 9, 'carried: qty counts, unworn items count, string bulk reads');
  is(b.limit, checkTotal(ch, 'str') + 1, 'the limit is 1 + the Strength check total');
  is(b.limit, 4, '1 + (mod 3 + bonus 1 + armor -1)');
  is([b.over, b.exhausted], [true, true], 'over 2x Strength is exhausted');
  is(bulkStatus(ch, 5).limit, 6, 'a caller may pass its own Strength total');
  is(bulkStatus({}).carried, 0, 'nothing carried');
  const bag = { equipment: [{ name: 'Sword', bulk: 3 }, { name: 'Armor', bulk: 4 }, { name: 'Backpack', bulk: -5 }] };
  const pack = bulkStatus({ equipment: [{ name: 'Sword', bulk: 3 }, { name: 'Armor', bulk: 4 }, { name: 'Backpack', bulk: 0, carry: 5 }] }, 5);
  is([pack.carried, pack.base, pack.carry, pack.limit], [7, 6, 5, 11], 'a Backpack (carry 5) adds 5 to the limit and does not change what is carried');
  const old = bulkStatus(bag, 5);
  is([old.carried, old.carry, old.limit], [7, 5, 11], 'an old save with a Backpack at bulk -5 reads it as carry 5');
  is(bulkStatus({ equipment: [{ name: 'Void-bag', bulk: 0, carry: 60 }] }, 5).limit, 66, 'a Void-bag adds 60');
  is(bulkStatus({ equipment: [{ name: 'Backpack', bulk: 0, carry: 5, qty: 2 }] }, 5).limit, 11, 'two Backpacks count as one: one bag of each type (ruled 2026-11-28)');
  is(bulkStatus({ equipment: [{ name: 'Sack', bulk: 0, carry: 5, qty: 2 }] }, 5).limit, 16, 'a bag with no type counts times its quantity');
  is(bulkStatus({ equipment: [{ name: 'Odd', bulk: -2, carry: 3 }] }, 5).carry, 3, 'a carry number wins over a negative bulk');
  is(bulkStatus({ equipment: [{ name: 'Odd', bulk: -2 }] }, 5).carried, 0, 'a negative bulk never counts toward what is carried');
  is(fromStatLine({ name: 'Backpack', category: 'gear', notes: 'Adds 5 to your Bulk limit; Bulk: 0; Carry: 5' }).carry, 5,
    'a kit Backpack given before the catalogue loads reads its Carry');
  is(fromStatLine({ name: 'Backpack', category: 'gear', notes: 'Adds 5 to your Bulk limit; Bulk: 0; Carry: 5' }).bulk, 0,
    'and its Bulk');
  is(fromStatLine({ name: 'Backpack', bulk: 0, carry: 2, notes: 'Carry: 5' }).carry, 2, 'a carry already set is kept');
}

/* ---- the Companion: the same rule through phoneGearView ---- */
{
  const gear = [
    { name: 'Light Armor', category: 'armor', armorRating: 5, equipped: true, notes: 'Stealth +1, Agility+1' },
    { name: 'Light Shield', category: 'shield', armor: 3, equipped: true, checkPenalty: 'Agility -1' },
    { name: 'Heavy Armor', category: 'armor', armorRating: 8, equipped: false, notes: 'Stealth -2' },
    { name: 'Silk Scarf', category: 'gear', checkBonus: 'Influence +1' },
  ];
  const table = char(JSON.parse(JSON.stringify(gear)), { current: 1, max: 4, bonus: 2 });
  table.res.armor.bonus = 2;
  const phone = shape.phoneFromCanonical(JSON.parse(JSON.stringify(table))).save;
  recalcEquipment(table);
  recalcGear(phoneGearView(phone));
  const tableBonuses = Object.fromEntries(Object.entries(table.checks).map(([k, c]) => [k, c.armorBonus]));
  const phoneBonuses = Object.fromEntries([...phone.checks.physical, ...phone.checks.mental].map(c => [c.key, c.armorBonus]));
  is(phoneBonuses, tableBonuses, 'the same gear gives the same armorBonus per check on both apps');
  is(phone.resources.armor, table.res.armor, 'and the same armor pool');
  is(table.res.armor.max, 10, 'armor 5 + shield 3 + bonus 2');

  const st = { checks: shape.checksArrays({}), resources: { armor: { current: 0, max: 0 } },
    equipment: [{ name: 'Light Armor', category: 'armor', armorRating: 5, equipped: true, checkBonus: 'Stealth +1' }] };
  const ste = st.checks.physical.find(c => c.key === 'ste');
  const pool = st.resources.armor;
  recalcGear(phoneGearView(st));
  is(ste.armorBonus, 1, 'writes land on the phone\'s own check object');
  is([pool.max, pool.current, pool.bonus], [5, 5, 0], 'and on its own armor object');
  is(st.resources.armor === pool, true, 'the pool is not replaced');

  const bare = {};
  const v = phoneGearView(bare);
  is([v.equipment, bare.resources.armor], [[], { current: 0, max: 0 }], 'an empty state gets a pool to write to');
}

/* ---- the bonus travels: shape and sync ---- */
{
  const phone = { char: { name: 'Ash' }, resources: { armor: { current: 2, max: 7, bonus: 4 } },
    checks: shape.checksArrays({}), equipment: [] };
  const canon = shape.canonicalFromPhone(phone);
  is(canon.res.armor.bonus, 4, 'canonicalFromPhone carries resources.armor.bonus');
  is(shape.phoneFromCanonical(canon).save.resources.armor.bonus, 4, 'phoneFromCanonical carries it back');
  const units = unitsOf(canon);
  is(units.has('res/armor/bonus'), true, 'res/armor/bonus is a synced unit');
  is(units.has('res/armor/max'), false, 'the maximum is still derived, not synced');
}

/* ---- movePenalty reaches the sheet from a transfer ---- */
{
  const p = transferPayload({ name: 'Heavy Armor', category: 'armor', armor: 8, movePenalty: '-5', bulk: 4 }, 1);
  is(p.movePenalty, -5, 'the wire carries movePenalty as a number');
  is(transferPayload({ name: 'Rope', category: 'gear' }, 1).movePenalty, undefined, 'and leaves it off when there is none');
  is(entryFromPayload(p, 'table').movePenalty, -5, 'onto a table row');
  is([entryFromPayload(p, 'phone').movePenalty, entryFromPayload(p, 'phone').bulk], [-5, 4], 'onto a phone row, with its bulk');
}

console.log(`\n  ${pass} passed, ${fail} failed`);
for (const f of fails) console.log('  FAIL  ' + f);
process.exit(fail ? 1 : 0);
