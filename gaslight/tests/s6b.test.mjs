/* One-sheet stage S6b: what the hand check of 2026-11-10 found.
   Part A, faults: the phone's chat hook (A1), a Companion player's token on
   the table (A2), armor following the gear (A3), a kit's stat line read into
   its fields (A4), Attack on every weapon in hand (A5), Bio in the Narrator's
   view (A6), armor without its penalties for the Tank (A7). Part B, asked
   for: see the second half. The screens are on the check-by-hand list in
   docs/notes/one-sheet-s6b.md. */

import * as ns from '../../scripts/check20/narratorset.js';
import * as invRules from '../../scripts/check20/inventory.js';
import * as inv from '../../scripts/check20/sheet/sections/inventory.js';
import { recalcGear, equipMoveBonus, phoneGearView, checkTotal } from '../../scripts/check20/character.js';
import { detectNoArmorPenalty, spellcastingSources } from '../../scripts/check20/detect.js';
import { sheetSnapshot, sheetHtml, sheetModel } from '../../scripts/check20/sheetview.js';
import { makeCharacter } from '../scripts/character.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const read = p => readFileSync(join(here, '..', '..', p), 'utf8');

let pass = 0, fail = 0;
const fails = [];
function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
}
const ok = (cond, what) => is(!!cond, true, what);

/* ---- A1: the phone's chat hook survives a cloud adopt ---- */
{
  const as = read('scripts/active-sheet.js');
  ok(/state\.chat\.splice\(0, state\.chat\.length, \.\.\.d\.chat\)/.test(as), 'applySave refills the chat array in place');
  ok(!/state\.chat = d\.chat/.test(as), 'and never replaces it');
  const init = as.slice(as.indexOf('function rollInitiative'), as.indexOf('function rollInitiative') + 1200);
  ok(!init.includes('broadcastChatEntry('), 'initiative is sent once, by the hook');
  ok(init.includes('return r.total;'), 'and returns its total');
}

/* ---- A2: a Companion player's token on the table ---- */
{
  const p = { name: 'Gormak', woundsCur: 7, woundsMax: 10, armor: 3, conditions: ['Dazed'] };
  is(ns.presenceVitals(p), { woundsCur: 7, woundsMax: 10, armor: 3, conditions: ['Dazed'] }, 'presence reads as vitals');
  is(ns.presenceVitals({ name: 'x' }), null, 'no wounds, no vitals');
  is(ns.presenceVitals(null), null, 'nobody, no vitals');
  is(ns.presenceFraction(p), 0.7, 'the ring fraction');
  is(ns.presenceFraction({ woundsCur: 3, woundsMax: 0 }), null, 'no ceiling, no ring');

  is(ns.stepPlayer(p, 'wounds', -1, 5), { narratorSet: { wounds: 6, at: 5 } }, 'a wound step is absolute');
  is(ns.stepPlayer({ ...p, woundsCur: 10 }, 'wounds', 1, 5), null, 'not above the maximum');
  is(ns.stepPlayer({ ...p, woundsCur: 0 }, 'wounds', -1, 5), null, 'not below 0');
  is(ns.stepPlayer(p, 'armor', 1, 5), { narratorSet: { armor: 4, at: 5 } }, 'an armor step');
  is(ns.stepPlayer({ ...p, armor: 0 }, 'armor', -1, 5), null, 'armor not below 0');
  is(ns.stepPlayer(p, 'mana', 1, 5), null, 'only wounds and armor');
  is(ns.stepPlayer(p, 'wounds', 0, 5), null, 'a step of nothing is nothing');

  is(ns.damagePlayer(p, 5, 9), { narratorSet: { wounds: 5, armor: 0, at: 9 } }, 'damage: armor first, then wounds');
  is(ns.damagePlayer(p, 2, 9), { narratorSet: { wounds: 7, armor: 1, at: 9 } }, 'armor soaks what it can');
  is(ns.damagePlayer(p, 'x', 9), null, 'no number, no damage');

  is(ns.withSet(p, ns.stepPlayer(p, 'wounds', -2, 1)).woundsCur, 5, 'the table shows the step at once');
  is(ns.withSet(p, null), p, 'no patch, no change');

  const doc = { narratorSet: { wounds: 4, at: 100 } };
  is(ns.pendingSet(doc, 0), { at: 100, wounds: 4 }, 'a new set is pending');
  is(ns.pendingSet(doc, 100), null, 'taken once');
  is(ns.pendingSet({}, 0), null, 'no set, nothing pending');
  is(ns.pendingSet({ narratorSet: { at: 5 } }, 0), null, 'a set with no values is nothing');

  const cur = { wounds: 3, woundsMax: 10, armor: 2, armorMax: 5 };
  is(ns.takeSet(cur, { wounds: 0 }), { wounds: 0, armor: 2, injured: true }, 'down to 0 is Injured');
  is(ns.takeSet({ ...cur, wounds: 0 }, { wounds: 2 }), { wounds: 2, armor: 2, injured: false }, 'up from 0 clears it');
  is(ns.takeSet(cur, { wounds: 2 }), { wounds: 2, armor: 2, injured: null }, 'a cut leaves Injured be');
  is(ns.takeSet(cur, { wounds: 99, armor: 9 }), { wounds: 10, armor: 5, injured: false }, 'clamped to the maxima');

  const sync = read('gaslight/scripts/sync.js');
  ok(sync.includes("'players', uid), patch, { merge: true }"), 'the table writes the set onto the player document');
  ok(/armor: d\.armor/.test(sync), 'presence keeps armor');
  const card = read('gaslight/scripts/tokencard.js');
  ok(card.includes('function showPlayerCard'), 'the token card has a Companion player branch');
  ok(read('gaslight/scripts/tools.js').includes('if (hasTokenCard(it)) return showTokenCard(it);'), 'and a placed player opens it');
  const as = read('scripts/active-sheet.js');
  ok(as.includes('takeNarratorSet(players.find(p => p.id === arc.uid), room)'), 'the Companion takes the set');
  ok(read('scripts/check20/bridge.js').includes('...narratorset'), 'through the bridge');
  ok(read('companion/service-worker.js').includes("'../scripts/check20/narratorset.js'"), 'precached');
}

/* ---- A3: armor follows the gear ---- */
{
  const ch = makeCharacter({ id: 't' });
  ch.equipment = [{ name: 'Mail', category: 'armor', armor: 4, equipped: true }];
  ch.res.armor = { current: 1, max: 1, bonus: 1 };
  recalcGear(ch);
  is([ch.res.armor.current, ch.res.armor.max], [5, 5], 'putting armor on adds its points');
  ch.res.armor.current = 3;   // took 2
  ch.equipment[0].equipped = false;
  recalcGear(ch);
  is([ch.res.armor.current, ch.res.armor.max], [0, 1], 'taking it off removes them, not below 0');
  ch.equipment[0].equipped = true;
  recalcGear(ch);
  is([ch.res.armor.current, ch.res.armor.max], [4, 5], 'putting it back on adds them again');
  recalcGear(ch);
  is([ch.res.armor.current, ch.res.armor.max], [4, 5], 'a second pass changes nothing');
  const blank = makeCharacter({ id: 'b' });
  blank.equipment = [{ name: 'Mail', category: 'armor', armor: 4, equipped: true }];
  blank.res.armor = { current: 0, max: 0, bonus: 0 };
  recalcGear(blank);
  is([blank.res.armor.current, blank.res.armor.max], [4, 4], 'a blank pool still fills');
}

/* ---- A4: a stat line read into the fields ---- */
{
  const r = invRules.readStatLine('1d4 Piercing; Agility, Strength; Melee; 1 hand, Light; Bulk: 1');
  is(r, { fields: { damage: '1d4', damageType: 'Piercing', check: 'Agility, Strength', range: 'Melee', bulk: 1, properties: '1 hand, Light' }, rest: '' },
    'the hand-check dagger');
  is(invRules.readStatLine('1d6 Fire damage; Check: Spellcasting; Short; 1 hand; Bulk: 1;').fields,
    { damage: '1d6', damageType: 'Fire', check: 'Spellcasting', range: 'Short', bulk: 1, properties: '1 hand' }, '"damage" and "Check:"');
  is(invRules.readStatLine('4d6 Slashing; Agility, Strength; 2 Hand, Hefty; Bulk: 3').fields,
    { damage: '4d6', damageType: 'Slashing', check: 'Agility, Strength', bulk: 3, properties: '2 Hand, Hefty' }, 'no range');
  is(invRules.readStatLine('1d6 Slashing; Agility; Melee; 1 Hand; Bulk: 1;\nWhen you hit, grapple').rest, 'When you hit, grapple',
    'a rule on the next line stays in the notes');
  is(invRules.readStatLine('Armor: 15; Bulk: 2; Move Penalty: -10').fields, { armor: 15, bulk: 2, movePenalty: -10 }, 'armor and its move penalty');
  is(invRules.readStatLine('Armor: 8; Bulk: 2; Stealth +1, Magic -1'), { fields: { armor: 8, bulk: 2 }, rest: 'Stealth +1, Magic -1' },
    'check modifiers stay written');
  is(invRules.readStatLine('Hefty; Armor: 20; Bulk: 4').fields, { armor: 20, bulk: 4, properties: 'Hefty' }, 'Hefty first');
  is(invRules.readStatLine('A lamp that burns for an hour'), null, 'prose is not a stat line');
  is(invRules.readStatLine(''), null, 'nothing is not one');

  const dagger = { name: 'Dagger', category: 'weapon', notes: '1d4 Piercing; Agility, Strength; Melee; 1 hand, Light; Bulk: 1' };
  const read1 = invRules.fromStatLine(dagger);
  is([read1.damage, read1.check, read1.notes], ['1d4', 'Agility, Strength', undefined], 'the notes become fields');
  is(invRules.fromStatLine(read1), read1, 'once: a parsed item is left alone');
  const cane = invRules.fromStatLine({ name: 'Cane Sword', category: 'gear', description: '1d6 Piercing; Agility, Strength; Melee; 1 hand, hidden, Light; Bulk: 1' });
  is([cane.category, cane.damage, cane.description], ['weapon', '1d6', undefined], "the table creator's kit row becomes a weapon");
  const kept = invRules.fromStatLine({ name: 'X', category: 'weapon', damage: '2d6', notes: '1d4 Piercing; Agility; Melee; 1 hand; Bulk: 1' });
  is(kept.damage, '2d6', 'an item with damage keeps its own');
  const armor = invRules.fromStatLine({ name: 'Leather', category: 'armor', notes: 'Armor: 5; Bulk: 1; Stealth +1, Agility +1' });
  is([armor.armor, armor.bulk, armor.notes], [5, 1, 'Stealth +1, Agility +1'], 'armor keeps its check modifiers in notes');

  const ch = { equipment: [{ ...dagger, equipped: true }] };
  invRules.autoEquip(ch);
  is(ch.equipment[0].damage, '1d4', 'every load reads old rows (autoEquip)');
  const pack = { equipment: [] };
  invRules.addToPack(pack, { name: 'Dagger', notes: dagger.notes });
  is(pack.equipment[0].damage, '1d4', 'and every new row (addToPack)');
  ok(read('gaslight/scripts/character.js').includes('readStatLines(ch);'), 'the table reads them on load too');
}

/* ---- A5: Attack on every weapon in hand ---- */
{
  is(inv.rowActions({ name: 'Club', category: 'weapon', equipped: true }, 'equipped').attack, true, 'a weapon with no check still attacks');
  const ch = makeCharacter({ id: 'a' });
  const r = inv.attackRoll(ch, { name: 'Odd', check: 'Spellcasting', damage: '1d6', equipped: true });
  is([r.error, r.opts.checks.key, r.opts.checks.suggested, r.opts.checks.whyShort], [undefined, 'agi', [], 'No check listed'],
    'an unreadable check opens on Agility');
  ok(/Spellcasting/.test(r.opts.checks.why), 'and says what was written');
}

/* ---- A6: Bio in the Narrator's view ---- */
{
  const ch = makeCharacter({ id: 'g', name: 'Gormak' });
  Object.assign(ch, { age: '40', motivation: 'Gold', notes: 'private', npcs: [{ name: 'Old Tom', loyalty: 2, notes: 'owes me' }] });
  const snap = sheetSnapshot(ch);
  is(snap.bio, { age: '40', motivation: 'Gold' }, 'the details go on the wire');
  is(snap.npcs, [{ name: 'Old Tom', loyalty: 2, notes: 'owes me' }], 'and the contacts');
  ok(!JSON.stringify(snap).includes('private'), 'the player\'s own Notes do not');
  const bare = sheetSnapshot(makeCharacter({ id: 'x' }));
  ok(!('bio' in bare) && !('npcs' in bare), 'an empty Bio adds nothing to the fingerprint');
  const html = sheetHtml(snap);
  ok(html.includes('<h4>Bio') && html.includes('Motivation') && html.includes('Gold'), 'the view shows Bio');
  ok(html.includes('Loyalty &amp; NPCs') && html.includes('Old Tom') && html.includes('Friendly'), 'and Loyalty & NPCs');
  is(sheetModel({}).bio, {}, 'an old copy has none');
}

/* ---- A7: no penalties from wearing armor ---- */
{
  const tank = [{ text: 'Gain +10 Wounds, suffer no penalties from wearing armor, and may carry 3 hefty items.', from: 'Tank: Heavy' }];
  is(detectNoArmorPenalty(tank), { from: 'Tank: Heavy' }, "the Tank's Heavy");
  is(detectNoArmorPenalty([{ text: 'You suffer no penalties from wearing armor, and all armor you wear gains +5 Armor', from: 'x' }]),
    { from: 'x' }, "Warlord's Armor");
  is(detectNoArmorPenalty([{ text: 'Spirit is your spellcasting check.', from: 'y' }]), null, 'anything else');

  const robes = () => ({ name: 'Arcane Robes', category: 'armor', armor: 15, movePenalty: -10,
    checkPenalty: 'Stealth -2, Survival -2', checkBonus: 'Spirit +1', equipped: true });
  const ch = makeCharacter({ id: 'r' });
  ch.equipment = [robes()];
  recalcGear(ch, { noArmorPenalty: true });
  is([ch.checks.ste.armorBonus, ch.checks.sur.armorBonus, ch.checks.spi.armorBonus], [0, 0, 1], 'minuses skipped, pluses kept');
  is(equipMoveBonus(ch, { noArmorPenalty: true }), 0, 'and no move penalty');
  recalcGear(ch, { noArmorPenalty: false });
  is([ch.checks.ste.armorBonus, ch.checks.sur.armorBonus], [-2, -2], 'anyone else takes them');
  is(equipMoveBonus(ch, { noArmorPenalty: false }), -10, 'and the move penalty');

  const phone = { checks: { physical: [{ key: 'ste', mod: 0, bonus: 0, armorBonus: 0 }], mental: [] },
    resources: { armor: { current: 0, max: 0 } }, equipment: [robes()] };
  recalcGear(phoneGearView(phone), { noArmorPenalty: true });
  is(phone.checks.physical[0].armorBonus, 0, 'the Companion passes it in');
  const as = read('scripts/active-sheet.js');
  ok(as.includes('C.recalcGear(C.phoneGearView(state), { noArmorPenalty: noArmorPenalty() })'), 'the Companion asks its class text');
  ok(spellcastingSources({ className: 'tank', classFeatures: [{ name: 'Heavy', description: [tank[0].text] }] }).length === 1,
    'from the same sources as Mana');
}

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
