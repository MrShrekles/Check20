/* One character shape (G0.3) and the table's write-back (G2.2), checked
   without a browser.

     node tests/character-shape.test.mjs

   The shape lives in scripts/check20/shape.js. What matters most here is that
   nothing is lost: every older save loads, and the phone's save survives a
   trip through the canonical shape and back exactly. */

import { readFileSync } from 'node:fs';
import * as shape from '../../scripts/check20/shape.js';
import * as table from '../scripts/character.js';

let pass = 0, fail = 0;
const fails = [];

function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
}

function ok(cond, what) {
  if (cond) { pass++; return; }
  fail++; fails.push(what);
}

/* Key order is not meaning: compare as sorted JSON. */
const sorted = v => Array.isArray(v) ? v.map(sorted)
  : (v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v);
const same = (a, b, what) => is(sorted(a), sorted(b), what);

const classNew = JSON.parse(readFileSync(new URL('../../data/class-new.json', import.meta.url), 'utf8')).classes;
const classes = JSON.parse(readFileSync(new URL('../../data/classes.json', import.meta.url), 'utf8')).classes;
const allEntries = Object.values(classNew).flat();
const stepsOf = (name, kind) => allEntries.find(e => e.name === name)?.[kind]?.steps || null;
const classFeatures = key => classes.find(c => c.name.toLowerCase() === key)?.features || null;
const data = { stepsOf, classFeatures };

/* A phone save with every part G0.3 names. */
const phone = () => ({
  char: {
    name: 'Bryn', level: 3, classKey: 'Support', pathName: 'Boneclad', talentName: 'Alchemystic',
    species: 'Gnome', speciesFeature: { name: 'Tinker', effect: 'Fix things' }, speciesSubFeature: null,
    wealth: 12, theme: { a1: '#aa3355', a2: '#33aa55' }, notes: 'n', npcs: [{ name: 'Ola', loyalty: 2 }],
    favoriteSpells: ['Spark'],
    featureOverrides: {},
    pressOnUsed: 1, longRestUsed: true, poUsesMax: 3, poResource: 1, poMana: 2,
    poArmor: 'd6', poHealing: 'd8', poDesc: 'grit teeth', lrDesc: 'sleep',
  },
  resources: {
    hp: { current: 4, max: 9, bonus: 1 },
    armor: { current: 2, max: 3 },
    MN: { current: 5, max: 7 },
    classRes: { current: 1, max: 3, baseMax: 2, label: 'Bones' },
    custom: [{ id: 'a1', label: 'Rage', current: 2, max: 3 }],
    moveMod: 5, lowlightMod: 0,
  },
  checks: shape.checksArrays({ agi: { mod: 3, bonus: 1, armorBonus: -1 }, spi: { mod: 6, bonus: 0, armorBonus: 0 } }),
  activeConditions: ['Bleeding', 'Dazed'],
  equipment: [{ name: 'Mail', category: 'armor', armorRating: 3, equipped: true, equippedAt: 1 }, { name: 'Rope', equipped: false }],
  progression: {
    pathChecked: { 0: true, 1: true }, talentChecked: { 0: true },
    gains: { 'Boneclad:2': { type: 'check', key: 'agi' }, 'Boneclad:3': { type: 'mana' } },
    otherGains: ['+1 Luck'], xp: 80,
  },
  chat: [{ type: 'msg', text: 'hi' }],
});

/* ---- which shape ---- */

is(shape.shapeOf(phone()), 'phone', 'a phone save is recognised');
is(shape.shapeOf(table.makeCharacter({ id: 'a' })), 'canonical', 'a new table character is the canonical shape');
is(shape.shapeOf({ name: 'Old', checks: { Agility: 2 } }), 'old-table', 'the oldest table shell too');
is(shape.shapeOf(null), null, 'and nothing is not a character');
is(shape.toCanonical('x'), null, 'a string is not loaded as one');

/* ---- the phone, into the shape ---- */

{
  const ch = shape.toCanonical(phone(), data);
  is(ch.shape, shape.SHAPE, 'marked');
  is(ch.classKey, 'support', 'the class is kept in lower case, as class-new.json keys it');
  is(ch.checks.agi, { mod: 3, bonus: 1, armorBonus: -1 }, 'checks: the arrays become a map');
  is(ch.checks.int, { mod: 0, bonus: 0, armorBonus: 0 }, 'every check is there');
  is(ch.res.mana, { current: 5, max: 7 }, 'MN becomes mana');
  ok(!('MN' in ch.res), 'and MN is not left beside it');
  same(ch.res.classRes, { current: 1, max: 3, baseMax: 2, label: 'Bones' }, 'the class resource, base included');
  is(ch.res.custom, [{ id: 'a1', label: 'Rage', current: 2, max: 3 }], 'custom resources come across');
  is(ch.moveMod, 5, 'movement modifier moves to the top');
  is(ch.conditions, ['Bleeding', 'Dazed'], 'conditions, as an array');
  is(ch.equipment[0].armor, 3, 'armorRating becomes armor');
  ok(!('armorRating' in ch.equipment[0]), 'not both');
  ok(!('armor' in ch.equipment[1]), 'and an item with no rating gets no armor field');
  is(ch.recovery, { poUses: 3, poResource: 1, poMana: 2, poArmor: 'd6', poHeal: 'd8',
    pressOnUsed: 1, longRestUsed: true, poDesc: 'grit teeth', lrDesc: 'sleep' },
  'Press On and Long Rest in the table\'s recovery, under its names');
  ok(!('pressOnUsed' in ch), 'and not loose on the character');
  // Boneclad has two opening steps (0 and 1): the phone's j = 0 is index 2.
  is(Object.keys(ch.progression.pathChecked).sort(), ['Boneclad:0', 'Boneclad:1', 'Boneclad:2', 'Boneclad:3'],
    'steps: with the data, a two-opening-step entry lands past both');
  is(Object.keys(ch.progression.talentChecked).sort(), ['Alchemystic:0', 'Alchemystic:1'], 'and a one-opening-step talent at j + 1');
  is(ch.progression.gains, phone().progression.gains, 'grants are already in this shape and come as they are');
  is(ch.progression.xp, 80, 'xp');
  is(ch.theme, { a1: '#aa3355', a2: '#33aa55' }, 'the colour pair');
  is(ch.chat, [{ type: 'msg', text: 'hi' }], 'the local chat rides along in the local save');
  ok(!('chat' in shape.forCloud(phone())), 'but not to the cloud');
}

{
  // Without the class data it is j + 1, which is G0.2's fix and still exact for most.
  const ch = shape.toCanonical(phone());
  is(Object.keys(ch.progression.pathChecked).sort(), ['Boneclad:0', 'Boneclad:1', 'Boneclad:2'],
    'steps: without the data, j + 1');
}

/* ---- and back, exactly ---- */

{
  const st = phone();
  const there = shape.toCanonical(st, data);
  const { save: back, exact } = shape.phoneFromCanonical(there, data);
  ok(exact, 'with the data, the steps convert exactly');
  same(back.resources, st.resources, 'resources survive a round trip');
  same(back.checks, st.checks, 'checks survive');
  same(back.activeConditions, st.activeConditions, 'conditions survive');
  same(back.equipment, st.equipment, 'gear survives, armorRating and all');
  same(back.progression, st.progression, 'steps, grants, other gains and xp survive');
  same(back.chat, st.chat, 'local chat survives');
  const { featureOverrides: _a, wealth: _w, ...charBack } = back.char;
  const { featureOverrides: _b, wealth: _w2, ...charWas } = st.char;
  same(charBack, charWas, 'everything on char survives, Press On included, class in the phone\'s case');
}

{
  // Without data the two approximations undo each other.
  const st = phone();
  const { save: back, exact } = shape.phoneFromCanonical(shape.toCanonical(st));
  ok(!exact, 'without the data the conversion says it is not exact');
  same(back.progression.pathChecked, st.progression.pathChecked, 'but j + 1 then i - 1 is still the same j');
}

{
  // A canonical character goes to the phone and comes back with nothing lost,
  // including what the phone has no screen for.
  const canon = shape.toCanonical(phone(), data);
  canon.color = '#4c6e6e';
  canon.castingCheck = 'int';
  canon.res.mana.flat = 6;
  canon.condRounds = { Bleeding: 2 };
  canon.condClears = { Bleeding: true };
  canon.recovery.extraThing = 1;
  canon.featureOverrides['Boneclad:4'] = { check: 'Luck', effect: 'mine' };
  const { save } = shape.phoneFromCanonical(canon, data);
  const again = shape.canonicalFromPhone(save, { ...data, base: canon });
  same(again, canon, 'canonical -> phone -> canonical is exact');
}

{
  // Before the class data arrives, the phone has nothing exact to convert
  // with. Given the character it loaded, it hands those keys straight back.
  const canon = shape.toCanonical(phone(), data);
  const { save } = shape.phoneFromCanonical(canon);           // no data
  const again = shape.canonicalFromPhone(save, { base: canon }); // still no data
  same(again.progression.pathChecked, canon.progression.pathChecked, 'with no data, the loaded keys pass through untouched');
}

{
  // A condition taken off on the phone takes its duration with it.
  const canon = shape.toCanonical(phone(), data);
  canon.condRounds = { Bleeding: 2, Dazed: 1 };
  const { save } = shape.phoneFromCanonical(canon, data);
  save.activeConditions = ['Dazed'];
  const again = shape.canonicalFromPhone(save, { ...data, base: canon });
  is(again.condRounds, { Dazed: 1 }, 'a duration goes when its condition does');
}

/* ---- feature overrides ---- */

{
  const st = phone();
  const steps = stepsOf('Boneclad', 'path');
  const stepName = steps[2].name;
  st.char.featureOverrides = {
    [stepName]: { desc: 'my words', hideRoll: true },
    Tinker: { desc: 'tinker words', hideRoll: false },
    'Not a feature anymore': { desc: 'orphan', hideRoll: false },
  };
  const ch = shape.toCanonical(st, data);
  is(ch.featureOverrides['Boneclad:2'], { effect: 'my words', hideRoll: true },
    'a name-keyed phone edit becomes the table\'s per-field form under the step key');
  is(ch.featureOverrides['species:Gnome:feature'], { effect: 'tinker words' }, 'the species feature by its key; hideRoll kept only while true');
  is(ch.featureOverrides['Not a feature anymore'], { desc: 'orphan', hideRoll: false },
    'one that cannot be placed is kept exactly, not dropped');
  const base = { key: 'Boneclad:2', name: stepName, effect: 'written' };
  is(table.withOverride(ch, base).effect, 'my words', 'and the table reads it');
  ok(table.withOverride(ch, base).hideRoll, 'including hideRoll');

  const noData = shape.toCanonical(st);
  ok(shape.isLegacyOverride(noData.featureOverrides[stepName]), 'without class data a step\'s edit waits, as it was');
  is(noData.featureOverrides['species:Gnome:feature'], { effect: 'tinker words' }, 'though the species one needs no data');
  const later = shape.toCanonical(noData, data);
  is(later.featureOverrides['Boneclad:2'], { effect: 'my words', hideRoll: true }, 'and it is placed on a later load that has it');
}

{
  const ch = { featureOverrides: { 'P:1': { effect: 'keyed' }, Strike: { desc: 'legacy' } }, pathName: 'P' };
  shape.migrateOverrides(ch, { stepsOf: () => [{ step: 0, name: 'Strike' }, { step: 1, name: 'Strike' }] });
  is(ch.featureOverrides['P:0'], { effect: 'legacy' }, 'a legacy edit lands on the first step of that name');
  const ch2 = { featureOverrides: { 'P:0': { effect: 'newer' }, Strike: { desc: 'older' } }, pathName: 'P' };
  shape.migrateOverrides(ch2, { stepsOf: () => [{ step: 0, name: 'Strike' }] });
  is(ch2.featureOverrides['P:0'], { effect: 'newer' }, 'an edit already under the key wins over the old name-keyed one');
}

{
  const f = { key: 'X:1', name: 'A', effect: 'B' };
  const ch = { featureOverrides: {} };
  shape.setHideRoll(ch, f, true);
  is(ch.featureOverrides['X:1'], { hideRoll: true }, 'hideRoll on');
  ok(table.isOverridden(ch, f), 'which counts as an edit');
  shape.setHideRoll(ch, f, false);
  is(ch.featureOverrides['X:1'], undefined, 'and off leaves nothing');
  is(shape.classFeatureKey('Support', 'Mend'), 'class:support:Mend', 'a class feature key, in the canonical case');
  ok(table.withOverride === shape.withOverride, 'the table uses the shared override code, not a copy');
}

/* ---- other old shapes ---- */

{
  const old = { id: 'c1', name: 'Shell', color: '#fff', checks: { Agility: 2, Strength: { mod: 1 } }, wounds: 4, armor: 1, armorMax: 2, mana: 3, cres: 1, cresMax: 2 };
  const ch = shape.toCanonical(old);
  is(ch.checks.agi.mod, 2, 'the oldest shell: label-keyed checks');
  is(ch.checks.str.mod, 1, 'object or number');
  is([ch.res.hp.current, ch.res.armor.current, ch.res.armor.max, ch.res.mana.current], [4, 1, 2, 3], 'flat numbers into res');
  is([ch.id, ch.color], ['c1', '#fff'], 'identity kept');
  const m = table.migrateCharacter(old);
  is([m.checks.agi.mod, m.res.armor.max], [2, 2], 'migrateCharacter still reads it');
}

{
  const t = table.makeCharacter({ id: 'z', name: 'Z' });
  delete t.shape;
  const ch = shape.toCanonical(t);
  is(ch.shape, shape.SHAPE, 'a table character from before the marker gains it');
  same({ ...ch, shape: undefined }, { ...t, shape: undefined, progression: { ...t.progression, gains: {} } }, 'and is otherwise unchanged');
}

{
  const p = phone();
  shape.toCanonical(p, data);
  same(p, phone(), 'toCanonical never touches its argument');
}

/* ---- the table loads the phone's character ---- */

{
  const ch = table.fromActiveSheet(phone(), { id: 'player', stepsOf });
  is(ch.id, 'player', 'loaded with the id asked for');
  is(ch.recovery.pressOnUsed, 1, 'Press On already spent is still spent');
  is(ch.recovery.poHeal, 'd8', 'and the heal dice under the table\'s name');
  ok(ch.res.custom !== phone().resources.custom, 'custom resources are copied, not shared');
  is(Object.keys(ch.progression.pathChecked).sort(), ['Boneclad:0', 'Boneclad:1', 'Boneclad:2', 'Boneclad:3'],
    'steps keyed with the entry\'s steps when the table has them');
  ok(Array.isArray(ch.equipment) && ch.equipment.every(e => e.id), 'every gear row gets an id');
  is(ch.equipment[0].armor, 3, 'armour rated');
}

{
  // A reload at the table keeps what only the table had.
  const prev = table.fromActiveSheet(phone(), { id: 'player', stepsOf });
  prev.color = '#123456';
  prev.castingCheck = 'int';
  prev.res.mana.flat = 6;
  prev.open = false;
  const next = table.fromActiveSheet(phone(), { id: 'player', stepsOf });
  const merged = table.loadInto(prev, next);
  is([merged.color, merged.castingCheck, merged.res.mana.flat, merged.open], ['#123456', 'int', 6, false],
    'colour, casting check, Mana override and fold survive a reload');
}

/* ---- the room's summary and the vitals ---- */

{
  const s = shape.playerSummary(phone(), { charId: 'save_1' });
  is(s, {
    name: 'Bryn', armor: 2, woundsCur: 4, woundsMax: 9, mnCur: 5, mnMax: 7, gold: 12, xp: 80,
    species: 'Gnome', classKey: 'support', pathName: 'Boneclad', talentName: 'Alchemystic',
    conditions: ['Bleeding', 'Dazed'], charId: 'save_1',
  }, 'the players/{uid} summary');
  const empty = shape.playerSummary({ char: {} });
  ok(Object.values(empty).every(v => v !== undefined && !Number.isNaN(v)), 'nothing undefined or NaN reaches Firestore');
  ok(!('charId' in empty), 'no charId field unless there is one');
}

{
  const a = shape.toCanonical(phone(), data);
  const b = shape.toCanonical(phone(), data);
  is(shape.vitalsPrint(a), shape.vitalsPrint(b), 'the same vitals print the same');
  b.notes = 'something else';
  is(shape.vitalsPrint(a), shape.vitalsPrint(b), 'a change outside the vitals is not a vitals change');
  b.res.hp.current = 1;
  ok(shape.vitalsPrint(a) !== shape.vitalsPrint(b), 'a wound is');
  b.condRounds = { Bleeding: 1 };
  b.conditions = ['Bleeding'];
  shape.copyVitals(b, a);
  is([a.res.hp.current, a.conditions, a.condRounds], [1, ['Bleeding'], { Bleeding: 1 }], 'copyVitals moves wounds, conditions and durations');
  is(a.notes, 'n', 'and nothing else');
  delete b.condRounds;
  shape.copyVitals(b, a);
  ok(!('condRounds' in a), 'a duration gone on one side goes on the other');
}

{
  const rec = shape.cloudRecord(phone(), { savedAt: 5, device: 'd1' });
  is([rec.name, rec.classKey, rec.level, rec.savedAt, rec.device, rec.schema], ['Bryn', 'support', 3, 5, 'd1', 2], 'the cloud document\'s fields');
  ok(Object.values(rec).every(v => v !== undefined), 'none undefined');
  is(shape.shapeOf(JSON.parse(rec.data)), 'canonical', 'the blob is the canonical shape');
  ok(!('chat' in JSON.parse(rec.data)), 'without the chat');
  is(shape.metaOf(phone()).name, 'Bryn', 'metaOf reads a phone save');
  is(shape.metaOf(JSON.parse(rec.data)).name, 'Bryn', 'and the canonical one');
}

/* ---- the bridge hands the shape to classic scripts ---- */

{
  const bridge = readFileSync(new URL('../../scripts/check20/bridge.js', import.meta.url), 'utf8');
  ok(/import \* as shape from '\.\/shape\.js'/.test(bridge), 'the bridge exports the shape');
  const sheet = readFileSync(new URL('../../scripts/active-sheet.js', import.meta.url), 'utf8');
  ok(/canonicalFromPhone/.test(sheet) && /phoneFromCanonical/.test(sheet), 'the companion saves and loads through the shape');
  ok(!/override\.desc/.test(sheet), 'and no longer reads the old { desc } form directly');
  const home = readFileSync(new URL('../../companion/home.html', import.meta.url), 'utf8');
  ok(home.indexOf('check20/bridge.js') > -1 && home.indexOf('check20/bridge.js') < home.indexOf('scripts/home.js'),
    'the home page loads the bridge before home.js');
  const sw = readFileSync(new URL('../../companion/service-worker.js', import.meta.url), 'utf8');
  ok(/check20\/shape\.js/.test(sw), 'the service worker precaches shape.js');
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
