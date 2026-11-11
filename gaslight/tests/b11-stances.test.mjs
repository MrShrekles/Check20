/* B11, Stances: a Half-Action, one at a time by default, until the start of
 * the holder's next turn. Over the cap it is counted and said, never refused.
 *
 *   node tests/b11-stances.test.mjs
 *
 * The rules are scripts/check20/stances.js, shared by both apps; the sheet's
 * Stance block and useStance are in the shared Play section; the quick bar's
 * stance pin goes through usePin. The table's turn order, chip and bar and
 * the Companion's wiring are checked by reading their source, as the other
 * stage tests do. Screens are on the check-by-hand list in
 * docs/notes/B11-stances.md.
 */

import * as st from '../../scripts/check20/stances.js';
import * as pins from '../../scripts/check20/pins.js';
import { barModel, usePin } from '../../scripts/check20/sheet/quickbar.js';
import { useStance } from '../../scripts/check20/sheet/sections/play.js';
import { mountSection } from '../../scripts/check20/sheet/mount.js';
import { nullHost, checkHost, HOST_OPTIONAL } from '../../scripts/check20/sheet/host.js';
import { phoneFromCanonical, canonicalFromPhone } from '../../scripts/check20/shape.js';
import { actionRows } from '../../scripts/check20/rulesref.js';
import { tableHost } from '../scripts/sheethost.js';
import { makeCharacter } from '../scripts/character.js';
import { state } from '../scripts/state.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const read = p => { try { return readFileSync(join(here, '..', '..', p), 'utf8'); } catch { return ''; } };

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

const hero = (extra = {}) => Object.assign(makeCharacter({ id: 'h', name: 'Iri' }), extra);

/* ---- the turn key ---- */
{
  is(st.turnKey(3, 1), '3:1', 'round and turn');
  is(st.turnKey(0, -2), '1:0', 'never below round 1, turn 0');
  is(st.turnKey('2', '4'), '2:4', 'numbers as text read');
  is(st.turnKey(3, 1, false), '', 'no fight, no key');
}

/* ---- the cap ---- */
{
  const ch = hero();
  is(st.stanceCap(ch), 1, 'one by default');
  is(st.setStanceCap(ch, 2), 2, 'set to two');
  is(ch.stanceCap, 2, 'stored on the character');
  is(st.setStanceCap(ch, 1), 1, 'back to one');
  ok(!('stanceCap' in ch), 'the default is not stored');
  is(st.setStanceCap(ch, 40), 9, 'nine at most');
  is(st.setStanceCap(ch, 0), 1, 'one at least');
  is(st.setStanceCap(ch, 'x'), 1, 'not a number is the default');
  ch.stanceCap = 'junk';
  is(st.stanceCap(ch), 1, 'a bad stored cap reads as one');
  const phone = { char: { name: 'P', stanceCap: 3 }, resources: {} };
  is(st.stanceCap(phone), 3, "the phone's save keeps it in char");
  st.setStanceCap(phone, 2);
  is([phone.char.stanceCap, 'stanceCap' in phone], [2, false], 'and is written there');
}

/* ---- take, leave, renew ---- */
{
  const ch = hero();
  const r = st.takeStance(ch, 'Guard Stance', { who: 'Iri', at: '2:0' });
  is([r.ok, r.renewed, r.count, r.cap, r.over], [true, false, 1, 1, 0], 'taken, within the cap');
  is(r.line, 'Iri takes Guard Stance (Half-Action)', 'said as a Half-Action');
  is(ch.stances, [{ name: 'Guard Stance', at: '2:0' }], 'held with the turn it was taken in');
  ok(st.hasStance(ch, ' Guard Stance '), 'held, read with spaces trimmed');
  const again = st.takeStance(ch, 'Guard Stance', { who: 'Iri', at: '3:0' });
  is([again.renewed, again.count, ch.stances[0].at], [true, 1, '3:0'], 'taking it again renews it for this turn');
  is(again.line, 'Iri renews Guard Stance (Half-Action)', 'and says so');
  is(st.takeStance(ch, '   ').ok, false, 'no name, nothing taken');
  is(st.takeStance(null, 'Guard Stance').ok, false, 'no character, nothing taken');
  const d = st.dropStance(ch, 'Guard Stance', { who: 'Iri' });
  is([d.ok, d.line], [true, 'Iri leaves Guard Stance'], 'left');
  ok(!('stances' in ch), 'an empty list is not stored');
  is(st.dropStance(ch, 'Guard Stance').ok, false, 'leaving one not held does nothing');
  const t1 = st.toggleStance(ch, 'Advantage Stance', { who: 'Iri' });
  const t2 = st.toggleStance(ch, 'Advantage Stance', { who: 'Iri' });
  is([t1.taken, t1.ok, t2.taken, t2.ok, st.stanceNames(ch)], [true, true, false, true, []], 'toggle takes, then leaves');
  is(st.takeStance(ch, 'Guard Stance').line, 'Someone takes Guard Stance (Half-Action)', 'no name given, Someone');
}

/* ---- over the cap: counted and said, never refused ---- */
{
  const ch = hero();
  st.takeStance(ch, 'Guard Stance', { who: 'Iri' });
  const r = st.takeStance(ch, 'Advantage Stance', { who: 'Iri' });
  is([r.ok, r.count, r.cap, r.over], [true, 2, 1, 1], 'a second stance is taken all the same, one over');
  is(r.line, 'Iri takes Advantage Stance (Half-Action): 2 held, over the cap of 1', 'and the line counts it');
  is(st.stanceNames(ch), ['Guard Stance', 'Advantage Stance'], 'both held, in the order taken');
  const r3 = st.takeStance(ch, 'Disadvantage Stance', { who: 'Iri' });
  is([r3.count, r3.over], [3, 2], 'a third, two over');
  st.setStanceCap(ch, 3);
  is(st.takeStance(ch, 'Disadvantage Stance', { who: 'Iri' }).over, 0, 'with the cap raised, nothing over');
}

/* ---- the turn start ---- */
{
  const ch = hero();
  st.takeStance(ch, 'Guard Stance', { at: '1:0' });
  is(st.dropStancesAtTurnStart(ch, '1:0', { who: 'Iri' }).dropped, [], 'not dropped in the turn it was taken');
  const r = st.dropStancesAtTurnStart(ch, '2:0', { who: 'Iri' });
  is(r.dropped, ['Guard Stance'], 'dropped as the next turn starts');
  is(r.line, "Iri's Guard Stance ends as the turn starts", 'and the line says so');
  is(st.dropStancesAtTurnStart(ch, '2:0').dropped, [], 'the second time, nothing');
  st.setStanceCap(ch, 2);
  st.takeStance(ch, 'Guard Stance', { at: '2:3' });
  st.takeStance(ch, 'Advantage Stance', { at: '3:0' });
  const two = st.dropStancesAtTurnStart(ch, '3:0', { who: 'Iri' });
  is([two.dropped, st.stanceNames(ch)], [['Guard Stance'], ['Advantage Stance']], 'only what was taken before this turn');
  st.takeStance(ch, 'Guard Stance', { at: '1:1' });
  is(st.dropStancesAtTurnStart(ch, '4:0', { who: 'Iri' }).line, "Iri's Advantage Stance and Guard Stance end as the turn starts", 'two end together');
  st.takeStance(ch, 'Guard Stance', { at: '' });
  is(st.dropStancesAtTurnStart(ch, '', {}).dropped, [], 'no fight: no turn starts');
  is(st.dropStancesAtTurnStart(ch, '1:0').dropped, ['Guard Stance'], 'one taken before the fight ends at the first turn');
}

/* ---- settle: what each app calls as it reads the order ---- */
{
  const ch = hero();
  st.takeStance(ch, 'Guard Stance', { at: '1:0' });
  is(st.settleStances(ch, '1:1', { mine: false }).dropped, [], "someone else's turn: kept");
  is(st.settleStances(ch, '2:0', { mine: true }).dropped, ['Guard Stance'], 'my turn: dropped');
  st.takeStance(ch, 'Guard Stance', { at: '2:0' });
  st.setStanceCap(ch, 2);
  st.takeStance(ch, 'Advantage Stance', { at: '' });
  const end = st.settleStances(ch, '', { who: 'Iri' });
  is([end.dropped, st.stanceNames(ch)], [['Guard Stance'], ['Advantage Stance']], 'the fight over: one taken in it ends, one taken outside stays');
  is(end.line, "Iri's Guard Stance ends with the fight", 'and says so');
  is(st.settleStances(ch, '', {}).dropped, [], 'and again, nothing');
  is(st.clearStances(ch), ['Advantage Stance'], 'clear takes the rest');
  ok(!('stances' in ch), 'none left');
}

/* ---- reading what is stored ---- */
{
  is(st.stancesOf({ stances: ['Guard Stance', { name: 'Guard Stance' }, null, { at: '1:0' }, { name: 'X', at: 5 }] }),
    [{ name: 'Guard Stance', at: '' }, { name: 'X', at: '5' }], 'strings read, duplicates and nameless left out');
  is(st.stancesOf({ stances: 'nope' }), [], 'not a list, none');
  is(st.stancesOf(null), [], 'no character, none');
  const phone = { char: { name: 'P' }, resources: {} };
  st.takeStance(phone, 'Guard Stance', { who: 'P', at: '1:0' });
  is([phone.char.stances, 'stances' in phone], [[{ name: 'Guard Stance', at: '1:0' }], false], "on the phone's save, in char");
}

/* ---- the options and the pip ---- */
{
  const rows = actionRows([
    { group: 'Half-Actions' }, { name: 'Help', desc: 'h' },
    { group: 'Stances (Half-Action)' }, { name: 'Advantage Stance', desc: 'a' }, { name: 'Guard Stance', desc: 'g' },
  ]).rows;
  is(st.stanceOptions(rows).map(o => [o.name, o.desc]), [['Advantage Stance', 'a'], ['Guard Stance', 'g']], 'the action list names the stances');
  is(st.stanceOptions(null).map(o => o.name), st.BASE_STANCES, 'with no list, the three');
  const ch = hero();
  st.takeStance(ch, 'Shimmer Stance');
  is(st.stanceOptions(rows, ch).map(o => o.name), ['Advantage Stance', 'Guard Stance', 'Shimmer Stance'], 'a held stance typed in is offered too, so it can be left');
  is(st.stancePip(hero()), null, 'no stance, no pip');
  is(st.stancePip(ch), { names: ['Shimmer Stance'], count: 1, cap: 1, over: 0, text: 'Shimmer', title: 'Shimmer Stance' }, 'one: its short name');
  st.takeStance(ch, 'Guard Stance');
  const p = st.stancePip(ch);
  is([p.text, p.over, p.title], ['2 stances', 1, 'Shimmer Stance and Guard Stance (2 held, over the cap of 1)'], 'two: counted, and over');
  is(st.stancePip({ stances: [{ name: 'Stance' }] }).text, 'Stance', 'a name that is only "Stance" keeps it');
}

/* ---- the shape: it rides to the phone and back ---- */
{
  const ch = hero({ stances: [{ name: 'Guard Stance', at: '2:1' }], stanceCap: 2 });
  const { save } = phoneFromCanonical(ch);
  is([save.char.stances, save.char.stanceCap], [[{ name: 'Guard Stance', at: '2:1' }], 2], "on the phone, in char");
  const back = canonicalFromPhone(save);
  is([back.stances, back.stanceCap], [[{ name: 'Guard Stance', at: '2:1' }], 2], 'and back');
  is([st.stanceNames(save), st.stanceCap(save)], [['Guard Stance'], 2], 'the shared rules read either shape');
}

/* ---- through a host: the sheet's chips and the quick bar ---- */
{
  const ch = hero();
  let key = '4:2';
  const host = nullHost(ch, { turnKey: () => key });
  const last = n => [...host.calls].reverse().find(c => c[0] === n);
  ok(checkHost(host) && HOST_OPTIONAL.includes('turnKey'), 'turnKey is an optional host member');
  const r = useStance(host, ch, 'Guard Stance');
  is([r.taken, ch.stances], [true, [{ name: 'Guard Stance', at: '4:2' }]], "taken, stamped with the host's turn");
  is(last('say')[1], { type: 'sys', text: 'Iri takes Guard Stance (Half-Action)' }, 'said in the chat');
  is(last('toast')[1], 'Guard Stance taken', 'and a toast');
  is(last('changed')[2], 'stances', 'and saved');
  useStance(host, ch, 'Advantage Stance');
  is(last('toast')[1], 'Over the stance cap: 2 held, cap 1', 'over the cap: the toast counts it');
  ok(/over the cap of 1$/.test(last('say')[1].text), 'and so does the chat');
  host.calls.length = 0;
  useStance(host, ch, 'Guard Stance');
  is([st.stanceNames(ch), last('toast')[1], last('say')], [['Advantage Stance'], 'Guard Stance left', undefined], 'pressed again, left, with a toast and no chat line');
  useStance(host, ch, 'Advantage Stance', { take: true });
  ok(st.hasStance(ch, 'Advantage Stance') && /renews/.test(last('say')[1].text), 'Take by name renews rather than leaving');
  is(useStance(host, ch, ''), null, 'no name, nothing');
  const bare = nullHost(hero());
  useStance(bare, bare.getChar(), 'Guard Stance');
  is(bare.getChar().stances[0].at, '', 'a host without turnKey stamps no turn');

  ch.pins = [pins.makePin('stance', 'Guard Stance', 'Guard Stance')];
  is(barModel(ch).map(m => [m.tag, m.on]), [['Stance', false]], 'a stance pin on the bar, not held');
  is(await usePin(host, ch.pins[0]), 'toggled', 'pressed, it takes the stance');
  is(barModel(ch)[0].on, true, 'and the bar shows it held');
  key = '5:2';
  await usePin(host, ch.pins[0]);
  ok(!st.hasStance(ch, 'Guard Stance'), 'pressed again, it is left');
  ok(pins.PIN_KINDS.includes('stance') && pins.PIN_TAG.stance === 'Stance', 'stance is a pin kind');
}

/* ---- the Play section draws Stance ---- */
{
  const ch = hero({ stances: [{ name: 'Guard Stance', at: '' }] });
  const actions = [{ group: 'Stances (Half-Action)' }, { name: 'Advantage Stance', desc: 'a' }, { name: 'Guard Stance', desc: 'g' }];
  const host = nullHost(ch, { data: n => (n === 'actions' ? actions : null), pin: () => {} });
  const on = {};
  const el = {
    innerHTML: '', classList: { add() {} },
    addEventListener: (t, f) => { (on[t] ||= []).push(f); }, removeEventListener: () => {},
    querySelector: () => null, contains: () => true,
  };
  mountSection('play', el, host);
  ok(el.innerHTML.includes('<h4>Stance</h4>'), 'a Stance block');
  ok(/data-stance="Guard Stance"\s+aria-pressed="true"/.test(el.innerHTML), 'the held one is on');
  ok(/data-stance="Advantage Stance"\s+aria-pressed="false"/.test(el.innerHTML), 'the other is not');
  ok(el.innerHTML.includes('&quot;kind&quot;:&quot;stance&quot;'), 'each has a pin');
  ok(el.innerHTML.includes('>1/1</span>'), 'the count against the cap');
  const b = { dataset: { stance: 'Advantage Stance' }, disabled: false, hasAttribute: () => false };
  for (const f of on.click) f({ target: { closest: s => (s === 'button' ? b : null) } });
  is(st.stanceNames(ch), ['Guard Stance', 'Advantage Stance'], 'a chip takes a stance');
  const cap = { dataset: {}, value: '2', type: 'number', hasAttribute: a => a === 'data-stance-cap', closest: () => null };
  for (const f of on.change) f({ target: cap });
  is(st.stanceCap(ch), 2, 'the cog sets the cap');
}

/* ---- the wiring in each app ---- */
{
  is(tableHost(hero(), () => {}).turnKey(), '', "the table's host: no fight, no key");
  state.init = { list: [{ name: 'A', val: 10 }, { name: 'B', val: 5 }], turn: 1, round: 3 };
  is(tableHost(hero(), () => {}).turnKey(), '3:1', 'in a fight, the round and turn of the order');
  state.init = { list: [], turn: 0, round: 1 };

  const init = read('gaslight/scripts/initiative.js');
  ok(/export function renderInit\(\) \{\s+settleStanceTurn\(\);/.test(init), 'the order settles stances every time it is drawn');
  ok(init.includes('settleStances(ch, at, { mine: up.has(ch.id)'), 'for the characters whose turn it is');
  const chip = read('gaslight/scripts/charchip.js');
  ok(chip.includes('stancePip(ch)') && chip.includes('chipstance'), 'the chip draws the stance pip');
  ok(read('gaslight/scripts/quickbar.js').includes("m.pin.kind === 'stance'"), 'the bar marks a stance pin pressed');
  const as = read('scripts/active-sheet.js');
  ok(as.includes('turnKey: () => companionTurnKey(_lastEncounterData)'), "the Companion's host gives the turn");
  ok(as.includes('settleMyStances(data, myTurn);') && as.includes('settleMyStances(data, false);'), 'and settles stances on each read of the order, with a fight and without');
  ok(read('scripts/check20/bridge.js').includes("import * as stances from './stances.js'"), 'the bridge hands the rules to the Companion');
  const sw = read('companion/service-worker.js');
  ok(sw.includes("'../scripts/check20/stances.js'"), 'the Companion caches the new file');
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
