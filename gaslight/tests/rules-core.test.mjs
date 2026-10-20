/* The shared Check20 rules, checked where they live: scripts/check20/ at the
 * site root, which the table imports and the companion reads through
 * bridge.js as window.Check20 (G0.2).
 *
 *   node tests/rules-core.test.mjs
 *
 * logic.test.mjs still covers the same rules through Gaslight's own
 * re-exports, which is the half of the point that proves nothing in the table
 * moved. This file covers what is new: the rules on plain numbers the phone
 * calls, the class-text detection (D13) against the real class data, the
 * phone's step keys, and the bridge.
 */

import { readFileSync } from 'node:fs';

import {
  d20, checkRoll, rollFormula, successCount, ADV_SHIFT,
} from '../../scripts/check20/dice.js';
import {
  CHECK_CAP, capCheck, woundsFrom, manaFromSpirit, movementFrom, lowLightFrom, manaFrom,
  partsLine, throughArmour, healTo, stepKey, gainsHeld, checkGainIn, manaGainIn,
  classResGainIn, unassignedIn, gainText, indexFromPhone, keyFromPhone, heldFromIndexKeyed,
} from '../../scripts/check20/rules.js';
import {
  spellcastingSources, detectMana, detectCastingCheck,
} from '../../scripts/check20/detect.js';
import * as shared from '../../scripts/check20/character.js';
import * as table from '../scripts/character.js';
import * as tableDice from '../scripts/dice.js';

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

/* ---- one implementation, not two ----

   The table's modules re-export the shared ones. If somebody pastes a copy
   back into gaslight/scripts, these stop being the same function. */

is(table.checkTotal === shared.checkTotal, true, 'the table checkTotal is the shared one');
is(table.manaMax === shared.manaMax, true, 'so is manaMax');
is(table.applyDamage === shared.applyDamage, true, 'and applyDamage');
is(tableDice.checkRoll === checkRoll, true, 'and the table dice are the shared dice');
is(table.CHECK_CAP, CHECK_CAP, 'one cap');

/* ---- dice ---- */

{
  // Advantage keeps the higher *shifted* die; checked against every roll.
  let okAdv = true, okDis = true, okFlat = true, sawShiftWin = false;
  for (let i = 0; i < 4000; i++) {
    const a = checkRoll(2, 'adv');
    const [x, y] = a.rollNote.match(/\d+/g).map(Number);
    const want = x + ADV_SHIFT >= y ? x + ADV_SHIFT : y;
    if (a.total !== want + 2 || a.kept + a.keptAdj !== want) okAdv = false;
    if (x + ADV_SHIFT >= y && x < y) sawShiftWin = true;
    const d = checkRoll(-1, 'dis');
    const [p, q] = d.rollNote.match(/\d+/g).map(Number);
    const wantD = p - ADV_SHIFT <= q ? p - ADV_SHIFT : q;
    if (d.total !== wantD - 1) okDis = false;
    const f = checkRoll(5);
    if (f.total !== f.kept + 5 || f.dropped !== null || f.rollType !== 'flat') okFlat = false;
  }
  ok(okAdv, 'Advantage is d20+4 against d20, keep the higher, every time');
  ok(sawShiftWin, 'and the +4 does win against a higher plain die, which a plain 2d20 never would');
  ok(okDis, 'Disadvantage is d20-4 against d20, keep the lower');
  ok(okFlat, 'a flat roll is one d20 and nothing dropped');
  is(checkRoll(0, 'banana').rollType, 'flat', 'an unknown roll type is a flat roll, not a strange note');
  is(checkRoll('3', 'flat').mod, 3, 'a modifier read off an input is a number, not glued on as text');
}

{
  let inRange = true;
  for (let i = 0; i < 2000; i++) { const r = d20(); if (r < 1 || r > 20) inRange = false; }
  ok(inRange, 'd20 stays in 1..20');
}

is([14, 15, 19, 20, 25, 3].map(successCount), [0, 1, 1, 2, 3, 0], 'successes at 15 and every 5 above');

{
  const r = rollFormula('2d6+3');
  ok(r.total >= 5 && r.total <= 15 && r.bonus === 3 && r.faces.length === 2, '2d6+3 rolls in range');
  is(rollFormula('ten'), null, 'a formula that does not read is null');
  let exploded = false;
  for (let i = 0; i < 400 && !exploded; i++) exploded = rollFormula('1d2!').faces.length > 1;
  ok(exploded, 'a "!" die explodes on its highest face');
}

/* ---- rules on plain numbers ---- */

is(capCheck(22), 15, 'a check stops at 15');
is(capCheck(-2), -2, 'and the cap does nothing to a low one');
is(woundsFrom({ agi: 4, str: 3, sur: 3 }), 10, 'wounds are Agility + Strength + Survival');
is(woundsFrom({ agi: 4, str: 3, sur: 3, bonus: 10 }), 20, 'plus a Tank\'s ten');
is(woundsFrom({}), 1, 'and never below 1');
is([manaFromSpirit(7), manaFromSpirit(8), manaFromSpirit(1)], [3, 4, 0], 'every 2 Spirit is 1 Mana');
is([movementFrom(4), movementFrom(5, 10)], [40, 50], 'movement is 30 ft + 5 per 2 Agility, plus extras');
is(lowLightFrom(2), 35, 'low light is 30 ft + 5 per 2 Observation');

is(throughArmour(3, 10, 5), { dmg: 5, armorHit: 3, woundsHit: 2, armor: 0, wounds: 8, downed: false },
  'armour absorbs first');
is(throughArmour(0, 2, 9).wounds, 0, 'wounds stop at 0');
ok(throughArmour(0, 2, 9).downed, 'and that is down');
is(throughArmour(4, 4, 'x'), null, 'a non-number is not damage');
is(healTo(3, 10, 4), { current: 7, healed: 4 }, 'healing adds');
is(healTo(8, 10, 9), { current: 10, healed: 2 }, 'and stops at the maximum');
is(healTo(8, 10, 0), null, 'healing nothing is nothing');

/* ---- Mana's sum ---- */

is(manaFrom({ spirit: 7 }).max, 3, 'Spirit alone');
{
  const m = manaFrom({ spirit: 7, detected: { parts: [{ amount: 6, from: 'Boneclad, step 0' }], statBased: null } });
  is(m.max, 9, 'the class pool goes on top of Spirit, as the companion always counted it');
  is(partsLine(m.parts), '3 from Spirit 7 + 6 from Boneclad, step 0', 'and says where each part came from');
}
{
  const m = manaFrom({ spirit: 4, detected: { parts: [], statBased: { from: 'Wizard, step 0' } }, castTotal: 6, castLabel: 'Intellect' });
  is(m.max, 8, '"Mana equal to your spellcasting check" adds that check');
  ok(/Intellect \(Wizard, step 0\)/.test(partsLine(m.parts)), 'naming the check and the step');
}
is(manaFrom({ spirit: 20, detected: { parts: [{ amount: 6, from: 'x' }] }, flat: 4 }).max, 4,
  'the override replaces Spirit and the class text both');
is(manaFrom({ spirit: 7, flat: null, bonus: 2, gain: 1 }).max, 6, 'bonus and grants go on top');
is(manaFrom({ spirit: 7, flat: 0 }).max, 0, 'an override of zero is zero');

/* ---- what a step grants, on the table's progression shape ---- */

{
  const prog = {
    pathChecked: { 'P:0': true, 'P:1': true, 'P:2': true, 'P:3': true },
    talentChecked: { 'T:4': true },
    gains: {
      'P:0': { type: 'check', key: 'agi' },   // the free step grants nothing
      'P:1': { type: 'check', key: 'agi' },
      'P:2': { type: 'mana' },
      'T:4': { type: 'classRes' },
      'T:5': { type: 'mana' },                 // not held, does not count
    },
  };
  is(gainsHeld(prog).length, 3, 'three grants are held');
  is(checkGainIn(prog, 'agi'), 1, 'step 0 grants nothing, step 1 grants Agility');
  is(manaGainIn(prog), 1, 'a grant on a step not held counts for nothing');
  is(classResGainIn(prog), 1, 'a talent step can grant the class resource');
  is(unassignedIn(prog), ['P:3'], 'a step bought without a choice is listed');
  is([gainText({ type: 'check', key: 'obs' }), gainText({ type: 'mana' }), gainText({ type: 'classRes' }, 'Grit')],
    ['+1 Observation', '+1 Mana', '+1 Grit'], 'each grant reads as one line');
}

/* ---- the phone's step keys ----

   The phone counts only the steps it sells; the table counts every step. */

{
  const plain = { name: 'Steadfast', path: { steps: [{ step: 0 }, { step: 1 }, { step: 2 }, { step: 3 }] } };
  const twoOpen = { name: 'Boneclad', path: { steps: [{ step: 0 }, { step: 0 }, { step: 1 }, { step: 2 }] } };
  is(indexFromPhone(plain.path.steps, 0), 1, 'the phone\'s first bought step is the table\'s index 1');
  is(indexFromPhone(twoOpen.path.steps, 0), 2, 'past both opening steps where there are two');
  is(indexFromPhone(null, 2), 3, 'and j + 1 without the data');
  is(keyFromPhone(plain, 'path', 1), 'Steadfast:2', 'as a table key');
  is(heldFromIndexKeyed(twoOpen, 'path', { 0: true, 1: false }),
    { 'Boneclad:0': true, 'Boneclad:1': true, 'Boneclad:2': true }, 'opening steps held, bought ones mapped');
}

{
  // fromActiveSheet used to land the phone's first bought step on the free step 0.
  const st = {
    char: { name: 'Pip', classKey: 'tank', pathName: 'Steadfast' },
    checks: { physical: [], mental: [] },
    resources: { classRes: { current: 1, max: 4, baseMax: 3, label: 'Grit' } },
    progression: { pathChecked: { 0: true, 1: true }, gains: { 'Steadfast:1': { type: 'classRes' } }, xp: 40 },
  };
  const ch = table.fromActiveSheet(st, { id: 'p' });
  is(Object.keys(ch.progression.pathChecked).sort(), ['Steadfast:0', 'Steadfast:1', 'Steadfast:2'],
    'the phone\'s two bought steps are the table\'s 1 and 2, with the free 0 alongside');
  is(ch.progression.gains, { 'Steadfast:1': { type: 'classRes' } }, 'the phone\'s grants come across as they are');
  is(ch.res.classRes.max, 4, 'and the class resource is its base plus the grant, not counted twice');
}

/* ---- D13: reading the real class text ---- */

const classNew = JSON.parse(readFileSync(new URL('../../data/class-new.json', import.meta.url), 'utf8')).classes;
const classes = JSON.parse(readFileSync(new URL('../../data/classes.json', import.meta.url), 'utf8')).classes;
const entry = (cls, name) => classNew[cls].find(e => e.name === name);
const featuresOf = cls => classes.find(c => c.name.toLowerCase() === cls)?.features || [];
const sourcesFor = (cls, pathName, talentName, held = () => false) => spellcastingSources({
  className: cls, classFeatures: featuresOf(cls),
  path: pathName ? entry(cls, pathName) : null,
  talent: talentName ? entry(cls, talentName) : null,
  held,
});

{
  const src = sourcesFor('support', 'Boneclad');
  is(detectMana(src).pool, 6, 'Boneclad: "You have 6 Mana", read from step 0');
  is(detectCastingCheck(src)?.key, 'spi', 'and "Spirit is your Spellcasting check"');
  is(detectCastingCheck(src)?.from, 'Boneclad, step 0', 'saying where');
  is(detectMana(src).parts.length, 1, 'the "regain 1 Mana" sentence after it is not a second pool');
}

{
  const src = sourcesFor('mage', 'Wizard');
  const m = detectMana(src);
  is(m.pool, 0, 'Wizard has no fixed pool');
  ok(m.statBased && m.statBased.check === null, 'but has "Mana equal to your spellcasting check"');
  is(detectCastingCheck(src)?.key, 'int', 'and casts on Intellect');
}

{
  is(detectCastingCheck(sourcesFor('merchant', 'Gambler'))?.key, 'lck', 'Gambler casts on Luck');
  is(detectCastingCheck(sourcesFor('mage', 'Chronomancer'))?.key, 'ste', 'Chronomancer on Stealth');
}

{
  // Careward becomes an Intellect spellcaster at its first bought step, not before.
  const careward = entry('support', 'Careward');
  const at = careward.path.steps.findIndex(s => /Intellect is your Spellcasting check/i.test(String(s.description)));
  ok(at > 0, 'Careward\'s spellcasting step is a bought one');
  is(detectCastingCheck(sourcesFor('support', 'Careward')), null, 'so without it, nothing is detected');
  const held = (name, i) => name === 'Careward' && i === at;
  is(detectCastingCheck(sourcesFor('support', 'Careward', null, held))?.key, 'int', 'and with it held, Intellect');
  is(detectMana(sourcesFor('support', 'Careward', null, held)).pool, 6, 'with its 6 Mana');
}

{
  // The companion's catch-all "+N Mana" also counted these. They are not pools.
  const merchant = detectMana(sourcesFor('merchant'));
  is(merchant.pool, 0, 'a Merchant\'s token that can "restore +3 Mana" is not 3 Mana');
  const giftAt = entry('support', 'Manasmith').talent.steps.findIndex(s => s.name === 'Mana Gift');
  const gift = detectMana(sourcesFor('support', null, 'Manasmith', (n, i) => i === giftAt));
  is(gift.pool, 0, '"give one ally +2 Mana" is not the caster\'s pool');
  const turfAt = entry('support', 'Mossheart').talent.steps.findIndex(s => s.name === 'Home Turf');
  const adeptAt = entry('support', 'Mossheart').talent.steps.findIndex(s => s.name === 'Spellcast Adept');
  const turf = detectMana(sourcesFor('support', null, 'Mossheart', (n, i) => i === turfAt || i === adeptAt));
  is(turf.pool, 3, 'Mossheart: Spellcast Adept\'s +3 counts, the conditional "while in a natural environment" +2 does not');
}

{
  // The other wordings the data uses for a pool.
  is(detectMana(sourcesFor('professional', null, 'Investigator')).pool, 3, '"You have an additional +3 Mana"');
  is(detectMana(sourcesFor('tank', 'Aberrant')).pool, 3, '"You have +3 Mana that may only be used…"');
  is(detectCastingCheck(sourcesFor('tank', 'Aberrant')), null,
    'and its "spellcasting check for these spells is Intellect" is that pool\'s, not the character\'s');
  is(detectMana([{ text: 'You have an additional 3 Mana. You regain +1 Mana on a Press On.', from: 'x' }]).pool, 3,
    'an additional pool without the plus sign');
  is(detectMana([{ text: 'You gain +5 Mana maximum and once per month you can get an item enchanted.', from: 'x' }]).pool, 5,
    '"gain +5 Mana maximum"');
  is(detectMana([{ text: 'You have 4 spell points.', from: 'x' }]).pool, 4, 'the older "spell points" wording');
}

{
  // Every Spellcaster step in the data is read, and none reads as two pools.
  let checked = 0, wrong = [];
  for (const [cls, list] of Object.entries(classNew)) for (const e of list) for (const kind of ['path', 'talent']) {
    for (const s of e[kind]?.steps || []) {
      const t = String(s.description || '');
      const m = t.match(/(\w+) is your spellcasting check/i);
      if (!m || /for these spells/i.test(t)) continue;
      checked++;
      const got = detectCastingCheck([{ text: t, from: e.name }]);
      if (got?.label.toLowerCase() !== m[1].toLowerCase()) wrong.push(`${cls}/${e.name}`);
    }
  }
  ok(checked >= 20, `the data has its spellcasters (${checked} found)`);
  is(wrong, [], 'and every one of them reads as the check it names');
}

/* ---- the table's shape, with class text plugged in ---- */

const make = (over = {}) => ({
  name: 'Test',
  checks: Object.fromEntries(['agi', 'cra', 'ste', 'str', 'sur', 'inf', 'int', 'lck', 'obs', 'spi']
    .map(k => [k, { mod: 0, bonus: 0 }])),
  equipment: [], conditions: [],
  res: { hp: { current: 0, max: 0, bonus: 0 }, armor: { current: 0, max: 0 }, mana: { current: 0, max: 0 }, classRes: { current: 0, max: 0 } },
  progression: { pathChecked: {}, talentChecked: {}, gains: {} },
  ...over,
});

{
  const boneclad = make({ classKey: 'support', pathName: 'Boneclad' });
  boneclad.checks.spi.mod = 7;
  shared.setClassSources(ch => sourcesFor(ch.classKey, ch.pathName, ch.talentName));
  is(shared.manaMax(boneclad), 9, 'a Boneclad with Spirit 7 has 3 + 6 Mana, detected');
  is(shared.castingSource(boneclad), { key: 'spi', from: 'Boneclad, step 0', how: 'class' }, 'and casts on Spirit, from step 0');
  boneclad.res.mana.flat = 5;
  is(shared.manaMax(boneclad), 5, 'the typed base still overrides');
  boneclad.castingCheck = 'int';
  is(shared.castingSource(boneclad).how, 'override', 'and so does a typed casting check');

  const wizard = make({ classKey: 'mage', pathName: 'Wizard' });
  wizard.checks.int.mod = 6;
  wizard.checks.spi.mod = 2;
  is(shared.manaMax(wizard), 7, 'a Wizard: 1 from Spirit 2, plus Intellect 6');
  wizard.progression = { pathChecked: { 'Wizard:3': true }, talentChecked: {}, gains: { 'Wizard:3': { type: 'check', key: 'int' } } };
  is(shared.manaMax(wizard), 8, 'and a +1 Intellect grant raises it, since it is the spellcasting check that counts');
  wizard.checks.int.mod = 20;
  is(shared.manaMax(wizard), 1 + 15, 'which is capped at 15 like any check');

  // While the class text has not loaded, Mana is left as it was.
  shared.setClassSources(() => null);
  const slow = make({ classKey: 'support', pathName: 'Boneclad' });
  slow.res.mana = { current: 7, max: 9 };
  ok(!shared.manaKnown(slow), 'not known while the class text is loading');
  table.reconcile(slow);
  is([slow.res.mana.current, slow.res.mana.max], [7, 9], 'so reconcile does not clamp it to Spirit\'s share');
  shared.setClassSources(null);
  ok(shared.manaKnown(slow), 'and with no source at all, the class is taken to say nothing');
}

/* ---- the bridge ----

   It cannot run here (it needs window and document), but what it hands over
   can be checked: every module it spreads, with no name in two of them, which
   would quietly shadow one rule with another. */

{
  const src = readFileSync(new URL('../../scripts/check20/bridge.js', import.meta.url), 'utf8');
  for (const m of ['dice', 'rules', 'detect', 'character', 'shape', 'cards', 'tray']) {
    ok(new RegExp(`import \\* as ${m} from './${m}.js'`).test(src), `the bridge imports ${m}.js`);
  }
  ok(/window\.Check20\s*=/.test(src) && /check20-ready/.test(src), 'sets window.Check20 and says so');
  const mods = await Promise.all(['dice', 'rules', 'detect', 'character', 'shape', 'cards', 'tray']
    .map(m => import(`../../scripts/check20/${m}.js`)));
  const seen = new Map(), clash = [];
  mods.forEach((mod, i) => Object.keys(mod).forEach(k => {
    if (seen.has(k)) clash.push(`${k} (${seen.get(k)} and ${i})`); else seen.set(k, i);
  }));
  is(clash, [], 'no shared name is exported twice');
}

/* ---- the companion uses it ----

   The companion is a classic script and cannot be imported. Reading it as
   text at least pins that the plain-2d20 Advantage is gone and the shared one
   is what it calls. */

{
  const as = readFileSync(new URL('../../scripts/active-sheet.js', import.meta.url), 'utf8');
  is((as.match(/Math\.max\(a, b\)/g) || []).length, 0, 'no plain 2d20 Advantage left in the companion');
  // Since G0.6 the four rolls are one tray, rolled by the shared rollMessage().
  ok(/C20\(\)\.rollMessage\(/.test(as), 'it rolls the tray through Check20.rollMessage');
  is(/openFeatureRollModal|openSpellRollModal|function openDrawer/.test(as), false, 'and the three roll modals are gone');
  is((as.match(/\.mod \+ \(\w+\.bonus \|\| 0\) \+ \(\w+\.armorBonus \|\| 0\)/g) || []).length, 0,
    'and no uncapped check total is summed by hand any more');
  ok(!/MN_WORD|SPELL_STAT_MAP/.test(as), 'its own Mana and spellcasting regexes are gone');
  const html = readFileSync(new URL('../../companion/active-sheet.html', import.meta.url), 'utf8');
  const bridgeAt = html.indexOf('check20/bridge.js'), sheetAt = html.indexOf('active-sheet.js"');
  ok(bridgeAt > 0 && bridgeAt < sheetAt, 'the page loads the bridge before active-sheet.js');
  const sw = readFileSync(new URL('../../companion/service-worker.js', import.meta.url), 'utf8');
  for (const f of ['bridge', 'dice', 'rules', 'detect', 'character', 'cards', 'tray']) {
    ok(sw.includes(`'../scripts/check20/${f}.js'`), `the service worker precaches check20/${f}.js`);
  }
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
