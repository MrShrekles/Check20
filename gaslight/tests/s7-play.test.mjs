/* One-sheet stage S7: Play as one shared section, mounted by both apps.
   The recovery and resource rules now in scripts/check20/, the section's pure
   helpers, a mount with nullHost against a stand-in element (rolls, Recover
   Mana's total, damage and healing, conditions and their rounds, Press On),
   and the wiring on both apps. The screens are on the check-by-hand list in
   docs/notes/one-sheet-s7.md. */

import * as play from '../../scripts/check20/sheet/sections/play.js';
import * as rec from '../../scripts/check20/recovery.js';
import * as sharedRes from '../../scripts/check20/resources.js';
import * as tableRes from '../scripts/resources.js';
import { pressOn as tablePressOn } from '../scripts/recovery.js';
import { sections, mountSection } from '../../scripts/check20/sheet/mount.js';
import { nullHost, checkHost, HOST_OPTIONAL } from '../../scripts/check20/sheet/host.js';
import { tableHost } from '../scripts/sheethost.js';
import { makeCharacter } from '../scripts/character.js';
import { checkTotal, manaMax } from '../../scripts/check20/character.js';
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

const CONDS = [
  { name: 'Dazed', category: 'Cognition', effect: 'Disadvantage on Intellect', duration: '1 minute' },
  { name: 'Bleeding', category: 'Corpus', effect: 'Lose a wound each turn', duration: '1 day' },
  { name: 'Injured', category: 'Major', effect: 'At 0 wounds', duration: '' },
];

const hero = () => {
  const ch = makeCharacter({ id: 'h', name: 'Gormak' });
  ch.checks.agi.mod = 3; ch.checks.str.mod = 4; ch.checks.sur.mod = 2; ch.checks.cra.mod = 1;
  ch.res.hp.current = 9; ch.res.hp.max = 9;
  ch.res.armor = { current: 4, max: 4, bonus: 4 };
  ch.res.classRes = { current: 1, max: 3, baseMax: 3, label: 'Bolster' };
  return ch;
};

/* A stand-in element: draws into innerHTML, takes events, answers the few
   querySelector calls the section makes from a map. */
function fakeEl(fields = {}) {
  const on = {};
  return {
    innerHTML: '', fields,
    classList: { set: new Set(), add(c) { this.set.add(c); }, contains(c) { return this.set.has(c); } },
    addEventListener: (t, f) => { (on[t] ||= []).push(f); }, removeEventListener: () => {},
    querySelector: sel => fields[sel] || null,
    contains: () => true,
    fire(type, target) { for (const f of on[type] || []) f({ type, target, key: target.key, preventDefault() {} }); },
  };
}
const button = dataset => {
  const b = { dataset, disabled: false, hasAttribute: a => a.replace(/^data-/, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase()) in dataset };
  b.closest = sel => (sel === 'button' ? b : null);
  return { closest: sel => (sel === 'button' ? b : null), dataset };
};
const input = (dataset, value, type = 'number', extra = {}) => ({
  dataset, value, type, checked: !!extra.checked, closest: () => null,
  hasAttribute: a => a.replace(/^data-/, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase()) in dataset,
  matches: () => false, ...extra,
});

function mount(ch, over = {}) {
  const host = nullHost(ch, { data: n => (n === 'conditions' ? CONDS : null), ...over });
  const el = fakeEl();
  mountSection('play', el, host);
  return { host, el, calls: n => host.calls.filter(c => c[0] === n) };
}

/* ---- the rules moved, the names kept ---- */
{
  is(Object.keys(tableRes).sort(), Object.keys(sharedRes).sort(), 'the table re-exports every resource rule');
  ok(tableRes.recoverMana === sharedRes.recoverMana, 'the very same functions');

  const ch = hero();
  ch.res.hp.current = 2;
  ch.conditions = ['Bleeding', 'Concussion'];
  const out = rec.pressOn(ch, { durationOf: play.durationIn(CONDS), roll: () => 3 });
  ok(out.gains.includes('1 Bolster'), 'Press On: the class resource');
  ok(out.gains.some(g => /Wounds$/.test(g)), 'and healing');
  is(ch.conditions, ['Concussion'], 'Press On clears Bleeding, a Long Rest condition stays');
  is(ch.recovery.pressOnUsed, 1, 'one use spent');
  rec.pressOn(ch, { durationOf: () => '', roll: () => 1 });
  is(rec.pressOn(ch, { roll: () => 1 }), null, 'two a day, then nothing');
  const rest = rec.longRest(ch, { durationOf: play.durationIn(CONDS) });
  ok(rest && ch.res.hp.current === ch.res.hp.max && ch.conditions.length === 0, 'Long Rest: full, and Concussion gone');
  is(rec.longRest(ch), null, 'once a day');
  rec.resetDay(ch);
  is([ch.recovery.pressOnUsed, ch.recovery.longRestUsed], [0, false], 'a new day');
  is(rec.recoveryEntry(ch, 'Press On', ['a', 'b']), { type: 'note', charName: 'Gormak', label: 'Press On', text: 'a · b' }, 'what it says in chat');

  const t = hero();
  t.res.hp.current = 1;
  ok(tablePressOn(t), "the table's Press On still works through its wrapper");
}

/* ---- the section's pure parts ---- */
{
  is([...play.conditionGroups(CONDS).keys()], ['Cognition', 'Corpus', 'Major'], 'groups in data order');
  const ch = { conditions: ['Dazed'], condRounds: { Dazed: 2 } };
  is(play.toggleCondition(ch, 'Dazed'), false, 'toggle off');
  ok(!ch.condRounds, 'and its countdown with it');
  is(play.toggleCondition(ch, 'Dazed'), true, 'toggle on');
  is(play.durationIn(CONDS)('Bleeding'), '1 day', 'a written duration');

  is(play.fieldValue('res.mana.flat', ''), null, 'an empty Mana base means work it out');
  is(play.fieldValue('res.hp.current', '-3'), 0, 'a pool never below 0');
  is(play.fieldValue('res.hp.bonus', '-3'), -3, 'a bonus may be negative');
  is(play.fieldValue('res.classRes.label', '  Rage ', 'text'), 'Rage', 'text is trimmed');
  const o = { res: { hp: {} } };
  ok(play.setPath(o, 'res.hp.current', 5) && o.res.hp.current === 5, 'a known path is set');
  ok(!play.setPath(o, 'name', 'x') && !('name' in o), 'an unknown one is refused');

  is(play.damageNote({ dmg: 5, armorHit: 3, woundsHit: 2, downed: false }), '-5: 3 to armor, 2 to wounds', 'the damage line');
  is(play.damageNote({ dmg: 4, armorHit: 0, woundsHit: 4, downed: true }), '-4: 4 to wounds, Injured', 'down to 0');
  is(play.damageNote({ healed: 3 }), '+3 wounds', 'the heal line');

  const ch2 = hero();
  const r = play.checkRollOf(ch2, 'str');
  is([r.spec.label, r.spec.mod, r.opts.checks.key], ['Strength', checkTotal(ch2, 'str'), 'str'], 'a check tile rolls that check');
  ch2.conditions = ['Dazed'];
}

/* ---- a Mana tile only for a character with Mana ---- */
{
  const tank = hero();
  tank.res.mana = { current: 0, max: 0, bonus: 0 };
  ok(!play.hasMana(tank), 'no Mana, no tile');
  ok(!mount(tank).el.innerHTML.includes('data-res="res.mana.current"'), 'and none is drawn');
  tank.res.mana.flat = 3;
  ok(play.hasMana(tank) && mount(tank).el.innerHTML.includes('data-res="res.mana.current"'), 'a Mana base brings it back');
}

/* ---- mounted: checks, rolls and Recover Mana ---- */
let roll2;
{
  ok(sections().includes('play'), 'the section is registered');
  const ch = hero();
  const { el, calls } = mount(ch);
  ok(el.classList.contains('c20-play'), 'the root is marked');
  ok(el.innerHTML.includes('data-roll="agi"') && el.innerHTML.includes('data-mod="agi"') && el.innerHTML.includes('data-bonus="agi"'), 'checks roll and edit');
  ok(el.innerHTML.includes('Movement <b>') && el.innerHTML.includes('Low light <b>'), 'Movement and Low Light');
  ok(el.innerHTML.includes('Bolster') && el.innerHTML.includes('data-res="res.classRes.baseMax"'), 'the class resource, its maximum editable');
  ok(el.innerHTML.includes('Dazed') && el.innerHTML.includes('data-cond="Bleeding"'), 'the conditions');

  el.fire('click', button({ roll: 'str' }));
  const roll = calls('roll')[0];
  is([roll?.[1]?.label, roll?.[2]?.checks?.key], ['Strength', 'str'], 'tapping a check rolls through the host');

  el.fire('change', input({ mod: 'agi' }, '5'));
  is([ch.checks.agi.mod, calls('changed').at(-1)?.[2]], [5, 'checks'], 'a check value edits and says so');

  // Recover Mana: a caster by hand, then the total from the host's roll.
  ch.castingCheck = 'spi'; ch.checks.spi.mod = 4; ch.res.mana = { current: 0, max: 4, bonus: 0, flat: 6 };
  play.askRecoverMana({ ...nullHost(ch), roll: (spec, opts) => { roll2 = { spec, opts }; } }, ch);
  is([roll2.spec.noOutcome, typeof roll2.spec.noteFor, typeof roll2.opts.rolled], [true, 'function', 'function'], 'Recover Mana asks for the total back');
  is(roll2.spec.noteFor(4), 'Recovered 4 Mana — now 4/6', 'the card says what it bought');
  roll2.opts.rolled({ total: 4 });
  is(ch.res.mana.current, 4, 'and the Mana is recovered');
  roll2.opts.rolled({ total: 99 });
  is(ch.res.mana.current, manaMax(ch), 'never past the maximum');
}

/* ---- mounted: damage, healing, values ---- */
{
  const ch = hero();
  const { el, calls } = mount(ch);
  el.fields['[data-dmg]'] = { value: '6' };
  el.fire('click', button({ act: 'dmg' }));
  is([ch.res.armor.current, ch.res.hp.current], [0, 7], 'damage: armor first, then wounds');
  is(calls('changed').at(-1)?.[2], 'res.hp', 'and says so');
  el.fields['[data-heal]'] = { value: '1' };
  el.fire('click', button({ act: 'heal' }));
  is(ch.res.hp.current, 8, 'healing');
  el.fire('click', button({ step: 'res.classRes.current', delta: '1' }));
  is(ch.res.classRes.current, 2, 'a stepper');
  el.fire('change', input({ res: 'res.armor.bonus' }, '2'));
  is(ch.res.armor.bonus, 2, 'the extra armor');
  el.fire('change', input({ modF: 'res.mana.flat' }, ''));
  is(ch.res.mana.flat, null, 'an emptied Mana base');
  el.fire('change', input({ modF: 'res.classRes.label' }, 'Rage', 'text'));
  is(ch.res.classRes.label, 'Rage', 'the resource name');
}

/* ---- mounted: conditions, rounds, recovery ---- */
{
  const ch = hero();
  const { el, host, calls } = mount(ch);
  el.fire('click', button({ cond: 'Dazed' }));
  is(ch.conditions, ['Dazed'], 'a chip puts a condition on');
  el.fire('click', button({ condDur: 'Dazed', adj: '1' }));
  el.fire('click', button({ condDur: 'Dazed', adj: '1' }));
  is(ch.condRounds, { Dazed: 2 }, 'rounds are set');
  el.fire('change', input({ condEnds: 'Dazed' }, '', 'checkbox', { checked: true }));
  is(ch.condClears, { Dazed: true }, 'and Ends');
  host.calls.length = 0;
  mountSection('play', el, host);
  ok(el.innerHTML.includes('data-act="round"'), 'Round passed where the app does not count rounds');
  el.fire('click', button({ act: 'round' }));
  el.fire('click', button({ act: 'round' }));
  is(ch.conditions, [], 'it ran out and, marked Ends, came off');
  ok(calls('say').some(c => /Dazed/.test(c[1].text)), 'and the chat says so');

  const counted = mount(hero(), { countsRounds: () => true });
  counted.el.fire('click', button({ cond: 'Dazed' }));
  counted.el.fire('click', button({ condDur: 'Dazed', adj: '1' }));
  mountSection('play', counted.el, counted.host);
  ok(!counted.el.innerHTML.includes('data-act="round"'), 'no Round passed where the turn order counts');

  const r = mount(hero());
  r.el.fire('click', button({ recAct: 'press' }));
  ok(r.calls('say').some(c => c[1].label === 'Press On'), 'Press On posts its note');
  ok(r.calls('toast').some(c => /^Press On:/.test(c[1])), 'and a toast');
  r.el.fire('change', input({ rec: 'poDesc' }, ' My words ', 'text'));
  ok(r.host.getChar().recovery.poDesc === 'My words', 'the Press On description is edited here, on both apps');
}

/* ---- the hosts and the wiring ---- */
{
  ok(HOST_OPTIONAL.includes('countsRounds'), 'countsRounds is an optional host member');
  const t = tableHost(hero(), () => { });
  ok(t.countsRounds() === true && checkHost(t), 'the table counts rounds and meets the contract');
  ok(/opts\?\.rolled\?\.\(msg, r\)/.test(read('gaslight/scripts/sheethost.js')), 'the table passes the total back');
  const as = read('scripts/active-sheet.js');
  ok(as.includes("const { rolled, ...rest } = opts || {};") && as.includes('rolled?.(msg, out);'), 'so does the Companion (S9: with the tray result)');
  ok(as.includes("mountSheetSection('play', el)") && as.includes('mountPlayPanel();'), 'the Companion mounts Play');
  ok(!as.includes('res-editor') && !read('companion/active-sheet.html').includes('id="res-editor"'), 'Features > Resources is gone (S12): Play has it');
  ok(as.includes('C20().setClassSources?.('), 'and tells the shared rules its class text');
  ok(/calcDerived\(\); calcManaMax\(\); \}/.test(as), 'a section edit recalculates Mana');
  const sheet = read('gaslight/scripts/sheet.js');
  ok(sheet.includes("mountSection('play', play, tableHost(ch, changed))"), 'the table mounts Play');
  ok(!/function checksBlock|function healthBlock|function conditionsBlock/.test(sheet), "and the table's own blocks are gone");
  ok(read('scripts/check20/bridge.js').includes("import './sheet/sections/play.js'"), 'the bridge registers it');
  const sw = read('companion/service-worker.js');
  ok(+(sw.match(/const CACHE = 'arc20-v(\d+)'/) || [])[1] >= 62, 'the Companion cache is bumped');
  for (const f of ['../scripts/check20/sheet/sections/play.js', '../scripts/check20/recovery.js', '../scripts/check20/resources.js', '../styles/sheet/play.css']) {
    ok(sw.includes(`'${f}'`), `PRECACHE has ${f}`);
  }
  ok(read('gaslight/table.html').includes('../styles/sheet/play.css'), 'the table links the stylesheet');
  ok(read('companion/active-sheet.html').includes('../styles/sheet/play.css'), 'and the Companion');
  const css = read('styles/sheet/play.css');
  ok(!/#[0-9a-fA-F]{3,8}\b/.test(css), 'no raw colours');
}

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
