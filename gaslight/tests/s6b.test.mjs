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
import * as bio from '../../scripts/check20/sheet/sections/bio.js';
import { paperHtml, defaultOff, refIds } from '../../scripts/check20/sheet/paper.js';
import { mountSection } from '../../scripts/check20/sheet/mount.js';
import { nullHost } from '../../scripts/check20/sheet/host.js';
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
  ok(as.includes('C.recalcGear(C.phoneGearView(state), { noArmorPenalty: noArmorPenalty(), castKey: '), 'the Companion asks its class text');
  ok(spellcastingSources({ className: 'tank', classFeatures: [{ name: 'Heavy', description: [tank[0].text] }] }).length === 1,
    'from the same sources as Mana');
}

/* ======== Part B ======== */

/* A stand-in element: enough for the section to draw into and take clicks. */
function fakeEl() {
  const on = {};
  const classes = new Set();
  const el = {
    innerHTML: '', classList: { add: c => classes.add(c), contains: c => classes.has(c) },
    addEventListener: (t, f) => { (on[t] ||= []).push(f); }, removeEventListener: () => {},
    querySelector: () => null, querySelectorAll: () => [],
    fire(type, target) { for (const f of on[type] || []) f({ type, target, key: target.key }); },
  };
  return el;
}
/* A target whose closest() answers for the selectors a click on it matches. */
const target = (map, extra = {}) => ({
  closest: sel => { for (const [k, v] of Object.entries(map)) if (sel.split(',').some(x => x.includes(k))) return v; return null; },
  matches: sel => !!extra.matches?.(sel), ...extra,
});
const btn = dataset => ({ dataset });

/* ---- B1, B5: the top of Inventory ---- */
{
  const ch = makeCharacter({ id: 'v' });
  ch.res.armor = { current: 3, max: 5, bonus: 0 };
  ch.res.hp = { current: 6, max: 9, bonus: 0 };
  ch.wealth = 12;
  is(inv.invVitals(ch), { armor: { cur: 3, max: 5 }, wounds: { cur: 6, max: 9 }, wealth: 12 }, 'the readout');
  is(inv.invVitals({}).wealth, 0, 'nothing is 0');
  const host = nullHost(ch);
  host.data = () => ({});
  const el = fakeEl();
  mountSection('inventory', el, host);
  const top = el.innerHTML.indexOf('invtop'), eq = el.innerHTML.indexOf('<h4>Equipped');
  ok(top >= 0 && top < eq, 'the top block comes before Equipped');
  ok(el.innerHTML.slice(0, eq).includes('data-gear="add"') && el.innerHTML.slice(0, eq).includes('data-gear="custom"'),
    'Add gear and Custom are at the top');
  ok(!el.innerHTML.slice(eq).includes('data-gear="add"'), 'and no longer in the Pack');
  ok(el.innerHTML.includes('data-wealth') && el.innerHTML.includes('value="12"'), 'Wealth sits beside Armor and Wounds');
  ok(!bio.BIO_FIELDS.some(f => f[0] === 'wealth'), 'and has left Bio');
  el.fire('change', target({}, { matches: s => s === '[data-wealth]', value: '-3' }));
  is(ch.wealth, 0, 'Wealth saves, never below 0');
}

/* ---- B2, B3: adding gear and the Custom window ---- */
{
  const ch = makeCharacter({ id: 'c' });
  ch.equipment = [];
  const host = nullHost(ch);
  host.data = () => ({});
  const toasts = [];
  host.toast = t => toasts.push(t);
  const el = fakeEl();
  const m = mountSection('inventory', el, host);
  el.fire('click', target({ '[data-gear]': btn({ gear: 'custom' }) }));
  ok(el.innerHTML.includes('data-custom-form') && el.innerHTML.includes('Add to Pack'), 'Custom opens a window');
  is(ch.equipment.length, 0, 'and adds nothing yet');
  ok(!el.innerHTML.includes('Remove this item'), 'the window has no Remove');
  el.fire('click', target({ '[data-custom]': btn({ custom: 'add' }) }));
  is([ch.equipment.length, toasts.at(-1)], [0, 'Give it a name first.'], 'a nameless item is not added');
  const form = { dataset: {} };
  el.fire('change', target({ '[data-custom-form]': form }, { matches: s => s === '[data-gf]', dataset: { gf: 'name' }, value: 'Lucky coin' }));
  el.fire('change', target({ '[data-custom-form]': form }, { matches: s => s === '[data-gf]', dataset: { gf: 'damage' }, value: '1d4' }));
  el.fire('click', target({ '[data-custom]': btn({ custom: 'add' }) }));
  is([ch.equipment.length, ch.equipment[0]?.name, ch.equipment[0]?.damage], [1, 'Lucky coin', '1d4'], 'Add puts it in the Pack');
  is(toasts.at(-1), 'Lucky coin added to the Pack', 'with a toast');
  m.redraw();   // the real hosts redraw on changed(); nullHost only records it
  ok(el.innerHTML.includes('is-new'), 'and the new row is highlighted');
  ok(!el.innerHTML.includes('data-custom-form'), 'the window closes');
  el.fire('click', target({ '[data-gear]': btn({ gear: 'custom' }) }));
  el.fire('keydown', { key: 'Escape', closest: () => null, matches: () => false });
  ok(!el.innerHTML.includes('data-custom-form'), 'Escape closes it');
}

/* ---- B4: the party pile stacks what is identical ---- */
{
  const base = invRules.transferPayload({ name: 'Dagger', damage: '1d4' }, 1, { via: 'party', fromName: 'Gormak', at: 1 });
  const pile = [{ ...base, id: 'p1', amount: 2, addedAt: 5 }];
  const again = invRules.transferPayload({ name: 'Dagger', damage: '1d4' }, 1, { via: 'party', fromName: 'Gormak', at: 99 });
  is(invRules.pileMatch(pile, again)?.id, 'p1', 'an identical item stacks, whatever its count and time');
  const cursed = invRules.transferPayload({ name: 'Dagger', damage: '1d4', notes: 'Cursed' }, 1, { via: 'party', fromName: 'Gormak' });
  is(invRules.pileMatch(pile, cursed), null, 'one that differs in any value stays apart');
  const other = invRules.transferPayload({ name: 'Dagger', damage: '1d4' }, 1, { via: 'party', fromName: 'Ada' });
  is(invRules.pileMatch(pile, other), null, 'as does one from someone else');
  is(invRules.pileMatch(null, base), null, 'no pile, no match');
  ok(read('gaslight/scripts/loot.js').includes('const same = pileMatch(pile, p);'), 'the table stacks by it');
  ok(read('scripts/active-sheet.js').includes('C20().pileMatch?.(_pile, entry)'), 'and so does the Companion');
}

/* ---- B6: one chat line for a burst of equipment changes ---- */
{
  const E = (name, on, weapon = false) => ({ name, on, weapon });
  is(inv.equipLine('Gormak', [E('Leather', true)]), 'Gormak equips Leather', 'equip');
  is(inv.equipLine('Gormak', [E('Leather', false)]), 'Gormak puts away Leather', 'unequip');
  is(inv.equipLine('Gormak', [E('Mace', true, true), E('Dagger', false, true)], true),
    'Gormak equips Mace and puts away Dagger (Off-Action)', 'a swap in a fight is an Off-Action');
  is(inv.equipLine('Gormak', [E('Mace', true, true), E('Dagger', false, true)], false),
    'Gormak equips Mace and puts away Dagger', 'not outside one');
  is(inv.equipLine('G', [E('A', true), E('B', true), E('C', true)]), 'G equips A, B and C', 'a list');
  is(inv.equipLine('G', [E('A', true), E('A', false)]), null, 'on and off again says nothing');
  is(inv.equipLine('', [E('A', true)]), 'Someone equips A', 'no name');

  const ch = makeCharacter({ id: 'e', name: 'Gormak' });
  ch.equipment = [{ name: 'Leather', category: 'armor', armor: 2, equipped: false, id: 'l' },
    { name: 'Mace', category: 'weapon', check: 'Strength', damage: '1d6', equipped: false, id: 'm' }];
  const host = nullHost(ch);
  host.data = () => ({});
  const said = [];
  host.say = m => said.push(m);
  host.inFight = () => false;
  const el = fakeEl();
  mountSection('inventory', el, host);
  const row = key => ({ dataset: { key } });
  const keyOf = it => inv.rowKey(it, ch.equipment.indexOf(it));
  el.fire('click', target({ '[data-act]': btn({ act: 'equip' }), '[data-key]': row(keyOf(ch.equipment[0])) }));
  el.fire('click', target({ '[data-act]': btn({ act: 'equip' }), '[data-key]': row(keyOf(ch.equipment[1])) }));
  is(said.length, 0, 'nothing is posted while the burst goes on');
  is(inv.flushEquipLine(), 'Gormak equips Leather and Mace', 'then one line for both');
  is(said.map(m => [m.type, m.text]), [['sys', 'Gormak equips Leather and Mace']], 'posted once, outside a fight too');
  is(inv.flushEquipLine(), null, 'and not again');
}

/* ---- B7: the paper sheet, two sides by default ---- */
{
  const refs = { conditions: [{ name: 'Dazed', category: 'Cognition', effect: 'x', duration: 'y' }],
    damage: { types: { Fire: { category: 'Elemental', entries: ['a'] } } }, actions: [{ name: 'Dash', desc: 'Move' }] };
  const r = paperHtml(makeCharacter({ id: 'p', name: 'Gormak' }), { refs });
  const off = defaultOff(r.groups);
  is(off.filter(id => !id.startsWith('ref-')), ['spells', 'progression', 'npcs'], 'Spells, Progression and NPCs are off by default');
  is(refIds(r.groups), ['ref-conditions', 'ref-damage', 'ref-actions'], 'the references are one set');
  ok(refIds(r.groups).every(id => off.includes(id)), 'and off by default');
  const page = paperHtml(makeCharacter({ id: 'p' }), { refs, off }).html;
  is((page.match(/class="ps-group/g) || []).length, 2, 'by default two groups print');
  ok((page.match(/ps-core/g) || []).length === 2, 'the two core sides');
  const more = paperHtml(makeCharacter({ id: 'p' }), { refs, off: [] }).html;
  ok(/data-group="spells"[^>]*/.test(more) && more.includes('ps-flow'), 'a page ticked on flows after them');
  const pageJs = read('scripts/charsheet-page.js');
  ok(pageJs.includes("' Include references'") && pageJs.includes('withRefs: false'), 'one "Include references" box, off');
  ok(/\.ps-group\.ps-flow \{ break-before: auto/.test(read('styles/charsheet.css')), 'no forced page break for the extras');
}

/* ======== follow-up of 2026-11-10 ======== */
{
  const as = read('scripts/active-sheet.js');
  ok(as.includes('_joinedRoom = room;'), 'the Companion remembers the room it joined');
  ok(/e\.key !== 'arc-room'[\s\S]{0,300}location\.reload\(\)/.test(as), 'and reloads when another tab changes it');
  ok(as.includes('const room = roomNow();'), 'it sends to the room it reads');
  ok(as.includes('if (!_chatUnsub && roomNow() === code) listenToSharedChat(code)'), 'a listener that errors starts again');
  const dock = read('gaslight/scripts/dock.js');
  ok(dock.includes('function onStage(st)') && dock.includes("window.addEventListener('resize'"), 'floating windows are pulled back inside the stage');
  ok(/const at = onStage\(st\);\s*w\.el\.style\.left = at\.x/.test(dock), 'when placed, without moving the saved spot');
  const ch = makeCharacter({ id: 'w' });
  const host = nullHost(ch); host.data = () => ({});
  const el = fakeEl();
  mountSection('inventory', el, host);
  ok(el.innerHTML.includes('class="invcoin"'), 'a coin beside Wealth');
  const html = paperHtml(makeCharacter({ id: 'p' })).html;
  const play = html.slice(html.indexOf('ps-playgrid'), html.indexOf('Features</h2>'));
  const left = play.slice(0, play.indexOf('Health</h2>'));
  ok(left.includes('Recovery</h2>') && left.includes('Resources</h2>'), 'paper: Recovery and Resources sit under the checks');
}

/* ---- each room its own table and chat (follow-up) ---- */
{
  const sess = read('gaslight/scripts/session.js');
  ok(sess.includes('session.room ? `${LEGACY_AUTOSAVE}.${session.room}` : LEGACY_AUTOSAVE'), "the narrator's table is saved per room");
  const auto = read('gaslight/scripts/autosave.js');
  ok(!auto.includes('adoptLegacy') && /undoAdoption\(\);\s*const raw = read\(KEY\);/.test(auto), 'every room starts fresh: the old table is not moved into one');
  const cs = read('gaslight/scripts/chatsync.js');
  ok(cs.includes("state.chat = state.chat.filter(m => !m.rid || m.room === session.room);"), "another room's lines leave the log");
  ok(cs.includes('m.room = session.room;') && cs.includes('room: session.room,'), 'every room line says its room');
  ok(cs.includes('const { local, room: _room, ...rest } = m;'), 'and that is not written to the room');
}

/* ---- 2026-11-27: the phone's chat buried under the table's ----
   The table's cleaner rebuilt serverTimestamp() into a plain map, so its
   messages stored a map for postedAt. A map sorts above every timestamp, so
   they filled the phone's newest 60 in random order and its own posts never
   showed. The time is written outside the cleaner, the cleaner leaves
   non-plain objects alone, and every reader skips a message with no real time. */
{
  const cs = read('gaslight/scripts/chatsync.js');
  const send = cs.slice(cs.indexOf('export function postToRoom'), cs.indexOf('/* ---- incoming ---- */'));
  const marker = send.indexOf('postedAt: a.serverTimestamp()');
  ok(marker > send.lastIndexOf('}),'), "the table's postedAt is written after the cleaned part, not inside clean()");
  ok(send.includes('Object.getPrototypeOf(v)'), "and the table's cleaner only rebuilds plain objects");
  const plain = v => v && typeof v === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(v));
  class Marker { constructor() { this._methodName = 'serverTimestamp'; } }
  ok(!plain(new Marker()) && plain({ a: 1 }), 'a class instance (a Firestore marker) is not a plain object');
  ok(read('scripts/active-sheet.js').includes('[Object.prototype, null].includes(Object.getPrototypeOf(v))'), "the phone's cleaner too");
  const fb = read('scripts/firebase.js');
  ok(fb.includes("where('postedAt', '>', new Date(0)), orderBy('postedAt', 'desc')"), 'roomChatQuery keeps only messages with a real server time');
  for (const f of ['scripts/active-sheet.js', 'scripts/chat-watch.js', 'scripts/narrator.js', 'gaslight/scripts/chatsync.js']) {
    const s = read(f);
    ok(s.includes('roomChatQuery(') && !s.includes("orderBy('postedAt'"), `${f} reads the room chat through roomChatQuery`);
  }
}

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
