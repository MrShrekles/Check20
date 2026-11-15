/* The printable sheet: the model for a full character and for Blank, the
   old paper sheet's save becoming a character, escaping, and the words that
   must never be on it.

     node tests/paper.test.mjs                                              */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { sheetSnapshot, sheetDataFrom, sheetPublisher } from '../../scripts/check20/sheetview.js';
import { paperModel, paperGroups, referenceGroups, paperHtml } from '../../scripts/check20/sheet/paper.js';
import { fromOldSheet, isOldSheet } from '../../scripts/check20/sheet/oldsheet.js';
import { shapeOf } from '../../scripts/check20/shape.js';
import { checkTotal } from '../../scripts/check20/character.js';

let pass = 0, fail = 0;
const fails = [];
function is(actual, expected, what) {
  const a = JSON.stringify(actual), x = JSON.stringify(expected);
  if (a === x) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${x}\n    got      ${a}`);
}
const ok = (c, what) => is(!!c, true, what);

const here = dirname(fileURLToPath(import.meta.url));
const load = f => JSON.parse(readFileSync(join(here, '..', '..', 'data', f), 'utf8'));
const classNew = load('class-new.json').classes;
const data = {
  classes: load('classes.json').classes,
  classOpt: classNew,
  species: load('species.json').species,
  spells: load('spells.json'),
  conditions: load('conditions.json'),
};
const refs = { conditions: data.conditions, damage: load('damage.json'), actions: null, glossary: load('glossary.json') };

const tank = classNew.tank[0];
const spell = data.spells[0];
const species = data.species[0];

const ch = () => ({
  shape: 1, name: 'Ash <b>Vex</b>', level: 7, special: 'Gunsmith', species: species.name, classKey: 'tank',
  pathName: tank.name, talentName: tank.name, age: '31', size: 'Medium', diet: 'Omnivore', language: 'Common',
  motivation: 'Pay the debt', trinket: 'A shotgun shell', wealth: 120, notes: 'Owes <script>alert(1)</script>',
  favoriteSpells: [spell.name],
  theme: { a1: '#aa3322', a2: 'red;} body{display:none' },
  checks: { agi: { mod: 3, bonus: 1, armorBonus: 0 }, str: { mod: 2, bonus: 0, armorBonus: 0 } },
  res: { hp: { current: 8, max: 12 }, armor: { current: 1, max: 2 }, mana: { current: 2, max: 3 }, classRes: { current: 1, max: 3, label: 'Rage' }, custom: [{ label: 'Grit', current: 2, max: 4 }] },
  conditions: ['Bleeding'],
  equipment: [
    { name: 'Sword', category: 'weapon', damage: '1d6', damageType: 'Slashing', check: 'Strength', range: 'Reach', equipped: true },
    { name: 'Plate', category: 'armor', armor: 3, equipped: true },
    { name: 'Rope', category: 'gear', qty: 3, equipped: false },
    { name: '<img src=x onerror=1>', category: 'gear', equipped: false, from: { name: 'Mara', via: 'gift', at: 1 } },
  ],
  progression: { xp: 100, pathChecked: { [`${tank.name}:0`]: true, [`${tank.name}:1`]: true }, talentChecked: {}, gains: { [`${tank.name}:1`]: { type: 'check', key: 'agi' } }, otherGains: ['A favour from the Duke'] },
  recovery: { poUses: 3, pressOnUsed: 1, longRestUsed: true },
  npcs: [{ name: 'Mara', loyalty: 2, notes: 'Friend' }],
});

/* ---- the shared snapshot: unchanged without the option, fuller with it ---- */
{
  const plain = sheetSnapshot(ch());
  ok(!('full' in plain), 'no full key unless asked');
  /* The Narrator's copy with the game data: every feature and the spells' detail. */
  const rich = sheetSnapshot(ch(), { data });
  ok(!('full' in rich), 'data alone is not the paper sheet');
  ok(rich.features.length > plain.features.length, 'with the data the copy lists more features than the names the character holds');
  ok(rich.features.some(f => f.tag === 'Class') || rich.features.length >= sheetSnapshot(ch(), { full: true, data }).full.features.length, 'class features are in it');
  is(rich.spells[0].name, spell.name, 'the favourite spell is there');
  ok(rich.spells[0].summary.length > 0, 'with what it costs and does');
  is(JSON.stringify(sheetSnapshot(ch(), { data: {} })), JSON.stringify(plain), 'empty data is the plain copy');
  const files = { classes: { classes: data.classes }, 'class-new': { classes: classNew }, species: data.species, spells: data.spells };
  const d = sheetDataFrom(n => files[n]);
  ok(d.classes.length === data.classes.length && d.classOpt === classNew && d.spells.length === data.spells.length, 'sheetDataFrom unwraps each file');
  is(sheetDataFrom(() => { throw new Error('x'); }).classes, [], 'a lookup that throws gives empty lists');
  let wrote = null;
  sheetPublisher({ write: s => { wrote = s; }, data: () => data }).publishNow(ch());
  ok(wrote && wrote.features.length === rich.features.length, 'the publisher writes the fuller copy when given data');
  const full = sheetSnapshot(ch(), { full: true, data });
  const { full: _f, ...rest } = full;
  is(JSON.stringify(rest), JSON.stringify(plain), 'the rest of the snapshot is untouched');
  is(full.full.checks.find(c => c.key === 'agi').total, checkTotal(ch(), 'agi'), 'a paper total is the apps\' total, step grants included');
  is(full.full.progression.spent, 20, 'one bought step is 20 XP, the opening step is free');
  is(full.full.progression.available, 80, 'XP available');
  ok(full.full.features.some(f => f.tag === 'Species'), 'species features are carried with their text');
  ok(full.full.features.some(f => f.tag === 'Class'), 'class features are carried');
  ok(full.full.features.some(f => f.tag === 'Path' && f.effect), 'the path\'s opening step carries its text');
  is(full.full.spellList[0].name, spell.name, 'favourite spells list');
  is(full.full.spellList[0].cast, 'Spirit', 'casting check defaults to Spirit');
  is(full.full.gear.equipped.map(([l]) => l), ['Weapons', 'Armor'], 'equipped groups');
  is(full.full.gear.hands, 2, 'hands default 2');
}

/* ---- filled ---- */
{
  const m = paperModel(ch(), { data });
  is(m.name, 'Ash <b>Vex</b>', 'name kept raw in the model');
  is(m.play.physical.length + m.play.mental.length, 10, 'ten checks');
  is(m.play.physical.find(c => c.key === 'agi').total, String(checkTotal(ch(), 'agi')), 'agility total');
  is(m.play.health.map(h => h.label), ['Wounds', 'Armor', 'Mana', 'Rage'], 'health rows use the class resource label');
  is(m.play.conditions.find(c => c.name === 'Bleeding').on, true, 'a held condition is ticked');
  is(m.play.conditions.length >= data.conditions.length, true, 'every condition has a box');
  is(m.play.recovery.pressOn, { uses: 3, used: 1 }, 'press on ticks');
  is(m.inventory.weapons[0].name, 'Sword', 'weapon');
  is(m.inventory.weapons[0].damage, '1d6 Slashing', 'weapon damage with type');
  is(m.inventory.armour[0].armor, '3', 'armor rating');
  is(m.inventory.pack.find(r => r && r.qty === '3').name, 'Rope', 'pack count');
  is(m.inventory.pack.find(r => r && r.from).from, 'from Mara', 'gift shows who it came from');
  is(m.inventory.pack.length >= 10, true, 'pack padded with writing rows (10 since S6b B7)');
  is(m.spells[0].fav, true, 'favourite marked');
  is(m.accent, { a1: '#aa3322', a2: '' }, 'a bad accent colour is dropped');
  const html = paperHtml(ch(), { data, refs });
  ok(!/<img src=x/.test(html.html), 'an item name is escaped');
  ok(!/<script>alert/.test(html.html), 'notes are escaped');
  ok(/Ash &lt;b&gt;Vex&lt;\/b&gt;/.test(html.html), 'the name is escaped, not dropped');
  ok(!/Specialization|Gunsmith/i.test(html.html), 'no Specialization anywhere');
  ok(!/Level/.test(paperGroups(m).map(g => g.html).join('')), 'no Level on the character pages');
  ok(!/\bGM\b/.test(html.html), 'Narrator, never GM');
  ok(!/\u2014/.test(html.html), 'no em dashes');
  ok(!/chat|journal|room/i.test(paperGroups(m).map(g => g.html).join('')), 'nothing room related');
  for (const w of ['Play', 'Features', 'Inventory', 'Equipped', 'Pack', 'Spells', 'Progression', 'Bio', 'Press On', 'Long Rest', 'Recover Mana', 'Hands', 'Custom Gains', 'Other Gains', 'Resources'])
    ok(html.html.includes(w), `the sheet says ${w}`);
  ok(!/NPC Tracker/.test(html.html), 'no NPC Tracker');
  ok(html.groups.find(g => g.id === 'npcs').title === 'Loyalty & NPCs', 'the optional page is Loyalty & NPCs');
  is(html.style, '--ps-a1:#aa3322', 'accent style');
}

/* ---- blank ---- */
{
  const m = paperModel(null, { blank: true, data });
  is(m.name, '', 'blank has no name');
  ok(m.play.physical.every(c => c.total === '' && c.bonus === ''), 'blank checks are empty boxes');
  ok(m.play.conditions.every(c => !c.on), 'no condition ticked');
  is(m.play.recovery.pressOn, { uses: 2, used: 0 }, 'Press On has its two boxes');
  ok(m.inventory.weapons.every(r => r === null), 'blank weapon rows');
  ok(m.spells.every(r => r === null) && m.spells.length >= 12, 'blank spell rows');
  const html = paperHtml(null, { blank: true, data, refs }).html;
  ok(html.includes('Species') && html.includes('Talent') && html.includes('Pack'), 'blank keeps every label');
  ok(!/Player/.test(html.split('data-group="ref-conditions"')[0]), 'blank does not borrow the default name');
  ok(!/Specialization/i.test(html), 'no Specialization on blank either');
  // A blank sheet with no data loaded still draws.
  ok(paperHtml(null, { blank: true }).html.length > 1000, 'blank draws with no data');
  ok(paperHtml(null, { blank: false }).html.length > 1000, 'a missing character draws as empty');
}

/* ---- reference pages follow the data ---- */
{
  const g = referenceGroups(refs);
  is(g.map(x => x.id), ['ref-conditions', 'ref-damage', 'ref-actions'], 'three reference pages');
  ok(g[0].html.includes(data.conditions[0].effect.slice(0, 20)), 'conditions come from the data');
  ok(g[1].html.includes('Knockback'), 'damage tables come from the data');
  const edited = referenceGroups({ ...refs, conditions: [{ name: 'Dazzled', category: 'Cognition', effect: 'New rule text', duration: 'Short' }] });
  ok(edited[0].html.includes('Dazzled') && edited[0].html.includes('New rule text'), 'an edited rule shows');
  const acts = referenceGroups({ actions: [{ group: 'Actions' }, { name: 'Attack', desc: 'Hit it.' }] });
  ok(acts[0].html.includes('Attack'), 'actions read the phone list');
  is(referenceGroups({}).length, 0, 'no data, no reference pages');
}

/* ---- the old sheet's save ---- */
{
  const old = {
    charName: 'Old Ash', species: 'Human', subspecies: 'Plain', class: 'Tank', path: 'Bulwark', talent: 'Stout', special: 'Gunsmith',
    agilityTotal: '5', agilityBonus: '2', strengthTotal: '4', woundsTotal: '12', woundsCurrent: '9', armorTotal: '3', armorCurrent: '2',
    'class-resource': '1', 'class-resource_max': '3', 'spell-points': '2', 'spell-points_max': '4',
    'cond-bleeding': 'on', 'cond-prone': true, pressOn1: true,
    'w1-name': 'Axe', 'w1-dmg': 'Strength', 'w1-type': '1d8', 'w1-range': 'Reach', 'w1-notes': 'Hefty',
    'a1-name': 'Chain', 'a1-value': '2', 'a1-notes': 'Noisy',
    'i1-name': 'Rope', 'i1-notes': '50 ft', addEquip: 'A map', gp: '75', age: '40', trinket: 'Coin', 'session-notes': 'Met Mara',
    'npc1-name': 'Mara', 'npc1-faction': 'Guild', 'npc1-notes': 'Owes me',
  };
  ok(isOldSheet(old), 'recognised as the old save');
  ok(!isOldSheet({ shape: 1, name: 'x' }), 'a canonical character is not an old save');
  ok(!isOldSheet(null) && !isOldSheet([]), 'junk is not an old save');
  const c = fromOldSheet(old);
  is(shapeOf(c), 'canonical', 'it becomes the one shape');
  is([c.name, c.species, c.speciesOption, c.classKey, c.pathName, c.talentName], ['Old Ash', 'Human', 'Plain', 'tank', 'Bulwark', 'Stout'], 'identity');
  is(checkTotal(c, 'agi'), 5, 'the old Total is the new total');
  is(c.checks.agi.bonus, 2, 'the old Bonus is kept as bonus');
  is([c.res.hp.current, c.res.hp.max, c.res.armor.max, c.res.mana.max, c.res.classRes.max], [9, 12, 3, 4, 3], 'vitals');
  is(c.conditions.sort(), ['Bleeding', 'Prone'], 'conditions');
  is(c.recovery.pressOnUsed, 1, 'press on tick');
  const axe = c.equipment.find(i => i.name === 'Axe');
  is([axe.check, axe.damage, axe.range, axe.properties, axe.equipped], ['Strength', '1d8', 'Reach', 'Hefty', true], 'weapon columns read by their headings');
  is(c.equipment.find(i => i.name === 'Chain').armor, 2, 'armor value');
  is(c.equipment.find(i => i.name === 'Rope').equipped, false, 'items go in the pack');
  ok(c.equipment.some(i => i.name === 'Additional equipment' && i.notes === 'A map'), 'additional equipment is kept');
  is([c.wealth, c.age, c.trinket, c.notes], [75, '40', 'Coin', 'Met Mara'], 'bio');
  is(c.npcs, [{ name: 'Mara', loyalty: 0, notes: 'Guild. Owes me' }], 'contacts');
  ok(!('level' in c) && !('special' in c) && !JSON.stringify(c).includes('Gunsmith'), 'Level and Specialization are dropped');
  const printed = paperHtml(c, { data, refs }).html;
  ok(printed.includes('Old Ash') && printed.includes('Axe') && !/Specialization|Gunsmith/i.test(printed), 'it prints through the new path');
  is(fromOldSheet(null), null, 'null in, null out');
  is(fromOldSheet({}).name, '', 'an empty save is an empty character');
}

console.log(`\n  ${pass} passed, ${fail} failed`);
for (const f of fails) console.log('  FAIL  ' + f);
process.exit(fail ? 1 : 0);
