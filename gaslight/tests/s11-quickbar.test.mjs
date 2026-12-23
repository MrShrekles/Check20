/* One-sheet stage S11: the quick bar (the table only).

   The pin model (scripts/check20/pins.js), the pin buttons the shared
   sections draw and the mount that takes their clicks, what each kind of pin
   does through a host (scripts/check20/sheet/quickbar.js usePin, with
   nullHost), pins surviving the trip to the Companion's shape and back, and
   the table's wiring: the bar, the Sheet button, the rail shown only while a
   section is open. The Companion shows no bar and no pin buttons. Screens
   are on the check-by-hand list in docs/notes/one-sheet-s11.md. */

import * as pins from '../../scripts/check20/pins.js';
import { qpin, pinFromButton } from '../../scripts/check20/sheet/pinbtn.js';
import { barModel, usePin, allFeatureCards } from '../../scripts/check20/sheet/quickbar.js';
import { mountSection, registerSection } from '../../scripts/check20/sheet/mount.js';
import { nullHost, checkHost, HOST_OPTIONAL } from '../../scripts/check20/sheet/host.js';
import { phoneFromCanonical, canonicalFromPhone } from '../../scripts/check20/shape.js';
import { unitsOf } from '../../scripts/check20/charmerge.js';
import { tableHost } from '../scripts/sheethost.js';
import { makeCharacter } from '../scripts/character.js';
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
const ok = (cond, what) => is(!!cond, true, what);

function hero(extra = {}) {
  const ch = makeCharacter({ id: 'h', name: 'Iri' });
  ch.res.mana.current = 5; ch.res.mana.max = 6;
  return Object.assign(ch, extra);
}

/* ---- the model ---- */
{
  is(pins.makePin('check', 'agi', 'Agility'), { kind: 'check', id: 'agi', label: 'Agility' }, 'a pin');
  is([pins.makePin('nope', 'x'), pins.makePin('check', '')], [null, null], 'not a pin');
  const ch = hero();
  const agi = pins.makePin('check', 'agi', 'Agility');
  is(pins.togglePin(ch, agi), 'added', 'pinned');
  ok(pins.isPinned(ch, agi), 'and pinned it is');
  is(pins.togglePin(ch, { ...agi, label: 'Other words' }), 'removed', 'the same kind and id unpins, whatever the label');
  is(pins.togglePin(ch, null), false, 'nothing is not a pin');
  for (let i = 0; i < pins.MAX_PINS; i++) pins.togglePin(ch, pins.makePin('rule', 'R' + i));
  is(pins.togglePin(ch, agi), 'full', `the bar holds ${pins.MAX_PINS}`);
  ch.pins = [pins.makePin('rule', 'A'), pins.makePin('rule', 'B'), pins.makePin('rule', 'C'), { kind: 'junk' }];
  is(pins.pinsOf(ch).map(p => p.id), ['A', 'B', 'C'], 'bad entries are left out');
  // A pin made before the glossary renamed the action still finds it (hand check 2026-12-22).
  ch.pins = [{ kind: 'action', id: 'Pick Up Item', label: 'Pick Up Item' }, { kind: 'action', id: 'Administer Potion', label: 'My potion' }, { kind: 'rule', id: 'Pick Up Item', label: 'Pick Up Item' }];
  is(pins.pinsOf(ch).map(p => [p.id, p.label]), [['Pick up an Item', 'Pick up an Item'], ['Administer a Potion', 'My potion'], ['Pick Up Item', 'Pick Up Item']], 'an old action name reads as the glossary name; a rule pin and a custom label are left alone');
  ok(Object.values(pins.PIN_RENAMES).every(n => (JSON.parse(read('data/glossary.json'))).some(g => g.term === n)), 'every renamed pin points at a glossary term');
  ch.pins = [pins.makePin('rule', 'A'), pins.makePin('rule', 'B'), pins.makePin('rule', 'C'), { kind: 'junk' }];
  ok(pins.movePin(ch, 0, 2), 'moved');
  is(ch.pins.map(p => p.id), ['B', 'C', 'A'], 'to the end');
  ok(!pins.movePin(ch, 0, 9) && !pins.removePinAt(ch, 7), 'out of range does nothing');
  ok(pins.removePinAt(ch, 1), 'removed');
  is(ch.pins.map(p => p.id), ['B', 'A'], 'the right one');
  is(pins.spellPinParts(pins.spellPin('Ember', 'Surge').id), { name: 'Ember', intent: 'Surge' }, 'a spell pin keeps its tier');
  const sword = { id: 'i1', name: 'Sword' };
  ok(pins.itemForPin({ equipment: [sword] }, pins.itemPin(sword).id) === sword, 'an item by its id');
  ok(pins.itemForPin({ equipment: [{ name: 'Rope' }] }, pins.itemPin({ name: 'Rope' }).id).name === 'Rope', 'or by its name');
  is(pins.itemForPin({ equipment: [] }, 'id:i1'), null, 'gone is gone');
}

/* ---- pins travel with the character ---- */
{
  const ch = hero({ pins: [pins.makePin('check', 'agi', 'Agility')] });
  const { save } = phoneFromCanonical(ch, {});
  is(canonicalFromPhone(save, {}).pins, ch.pins, "through the Companion's shape and back, untouched");
  ok(unitsOf(ch).has('pins'), 'live sync carries them as one unit');
}

/* ---- the buttons and the mount ---- */
{
  const ch = hero({ pins: [pins.makePin('check', 'agi', 'Agility')] });
  const on = qpin(ch, pins.makePin('check', 'agi', 'Agility'));
  ok(on.includes('class="qpin on"') && on.includes('aria-pressed="true"'), 'a pinned row says so');
  ok(qpin(ch, pins.makePin('check', 'str', 'Strength')).includes('Pin Strength to the quick bar'), 'an unpinned one offers it');
  is(qpin(ch, null), '', 'no pin, no button');
  is(pinFromButton({ dataset: { pin: JSON.stringify({ kind: 'rule', id: 'Dash', label: 'Dash' }) } }), { kind: 'rule', id: 'Dash', label: 'Dash' }, 'the button carries its pin');
  is(pinFromButton({ dataset: { pin: '{bad' } }), null, 'and a broken one carries nothing');

  registerSection('s11-probe', { render(host, el) { el.innerHTML = 'x'; el.addEventListener('click', () => host.toast('section')); } });
  const fake = () => {
    const on = { click: [] };
    return {
      innerHTML: '', classList: { s: new Set(), add(c) { this.s.add(c); }, contains(c) { return this.s.has(c); } },
      addEventListener: (t, f, cap) => on[t].push({ f, cap }), removeEventListener: () => {},
      fire(target) {
        const ev = { target, stopped: false, stopPropagation() { this.stopped = true; }, preventDefault() {} };
        for (const l of on.click.filter(l => l.cap)) l.f(ev);
        if (!ev.stopped) for (const l of on.click.filter(l => !l.cap)) l.f(ev);
      },
    };
  };
  const got = [];
  const host = nullHost(ch, { pin: p => got.push(p) });
  ok(checkHost(host) && HOST_OPTIONAL.includes('pin'), 'pin is an optional host member');
  const el = fake();
  mountSection('s11-probe', el, host);
  ok(el.classList.contains('c20-pins'), 'a host that pins shows the buttons');
  const pinBtn = { dataset: { pin: JSON.stringify(pins.makePin('table', 'Fire', 'Fire table')) } };
  el.fire({ closest: s => (s === '[data-pin]' ? pinBtn : null) });
  is([got.length, got[0]?.id, host.calls.filter(c => c[0] === 'toast').length], [1, 'Fire', 0], 'a pin click goes to the host, not the section');
  el.fire({ closest: () => null });
  is(host.calls.filter(c => c[0] === 'toast').length, 1, 'other clicks still reach the section');
  const el2 = fake();
  mountSection('s11-probe', el2, nullHost(ch));
  ok(!el2.classList.contains('c20-pins'), 'a host that does not (the Companion) hides them');
}

/* ---- what a pin does ---- */
const SPELLS = [{ name: 'Ember', origin: 'Flame', effects: [{ intent: 'Surge', cost: 3, effect: 'Deal [[2d6]] fire.' }] }];
const CONDITIONS = [{ name: 'Prone', category: 'Corpus', effect: 'On the ground.' }];
const DAMAGE = { types: { Fire: { category: 'Elemental', entries: ['Burning', 'Singed'] } } };
const GLOSSARY = [{ term: 'Dash', type: 'action', category: 'Action', definition: 'Move twice.' }];
const ACTIONS = [{ group: 'Actions' }, { name: 'Dodge', desc: 'Step aside.' }];
const CLASS_NEW = { mage: [{ name: 'Arcanist', origin: 'arcane', path: { steps: [{ name: 'Arcanist', description: 'Zero.', step: 0 }, { name: 'Bolt', description: 'Hurl a bolt for 1d8.', step: 1 }, { name: 'Focus', description: 'Aim.', check: 'Intellect', step: 2 }] } }] };
const DATA = { spells: SPELLS, conditions: CONDITIONS, damage: DAMAGE, glossary: GLOSSARY, actions: ACTIONS, 'class-new': CLASS_NEW, classes: [], species: [] };
{
  const sword = { id: 'w1', name: 'Sword', category: 'weapon', equipped: true, check: 'Strength', damage: '1d8', damageType: 'Slashing' };
  const rope = { id: 'r1', name: 'Rope', category: 'gear', equipped: false };
  const ch = hero({ equipment: [sword, rope], classKey: 'mage', pathName: 'Arcanist' });
  ch.progression.pathChecked = { 'Arcanist:0': true, 'Arcanist:1': true, 'Arcanist:2': true };
  const host = nullHost(ch, { data: n => DATA[n] ?? null });
  const last = name => host.calls.filter(c => c[0] === name).at(-1);

  is(await usePin(host, pins.makePin('check', 'agi', 'Agility')), 'rolled', 'a check rolls');
  is(last('roll')[1].label, 'Agility', 'through the tray');
  is(await usePin(host, pins.itemPin(sword)), 'rolled', 'a wielded weapon attacks');
  is(await usePin(host, pins.itemPin(rope)), 'said', 'anything else is read out');
  is(last('say')[1].label, 'Rope', 'by name');
  is(await usePin(host, pins.spellPin('Ember', 'Surge')), 'rolled', 'a spell tier is cast');
  last('roll')[2].rolled({ total: 9 }, { spend: true });
  is(ch.res.mana.current, 2, 'and its Mana goes once the dice land');
  is(allFeatureCards({ species: [], classNew: CLASS_NEW, classes: [] }, ch).map(c => c.key), ['Arcanist:0', 'Arcanist:1', 'Arcanist:2'], 'every feature card, flat');
  is(await usePin(host, pins.makePin('feature', 'Arcanist:2', 'Focus')), 'rolled', 'a feature with a check rolls it');
  is(await usePin(host, pins.makePin('feature', 'Arcanist:1', 'Bolt')), 'rolled', 'one with only dice rolls them');
  is(last('rollDice')[1].formula, '1d8', 'its damage');
  is(await usePin(host, pins.makePin('feature', 'Arcanist:0', 'Arcanist')), 'said', 'one with neither is read out');
  is(await usePin(host, pins.makePin('table', 'Fire', 'Fire table')), 'said', 'a table is rolled into the chat');
  is(last('say')[1].type, 'table', 'as a table card');
  is(await usePin(host, pins.makePin('condition', 'Prone', 'Prone')), 'toggled', 'a condition goes on');
  ok(ch.conditions.includes('Prone') && last('changed')[2] === 'conditions', 'and is saved');
  is(barModel(ch).find(m => m.pin.kind === 'condition'), undefined, 'not pinned, not on the bar');
  ch.pins = [pins.makePin('condition', 'Prone', 'Prone'), pins.makePin('check', 'agi', 'Agility')];
  is(barModel(ch).map(m => [m.tag, m.on, m.sub]), [['Condition', true, ''], ['Check', false, '+0']], 'the bar shows a condition held and a check total');
  await usePin(host, pins.makePin('condition', 'Prone', 'Prone'));
  ok(!ch.conditions.includes('Prone'), 'pressed again, it comes off');
  is(await usePin(host, pins.makePin('rule', 'Dash', 'Dash')), 'said', 'a rule is read out');
  is(await usePin(host, pins.makePin('action', 'Dodge', 'Dodge')), 'said', 'an action is sent');
  is(last('say')[1].text, 'Step aside.', 'with its words');

  host.calls.length = 0;
  is(await usePin(host, pins.makePin('item', 'id:gone', 'Lost Sword')), 'gone', 'a pin whose thing has gone');
  is(last('toast')[1], 'Lost Sword is no longer on this sheet', 'says so');
  is(await usePin(host, pins.makePin('check', 'zzz', 'Odd')), 'gone', 'so does a check that is not one');

  const asked = [];
  const late = nullHost(ch, { data: () => null, load: (...n) => { asked.push(...n); return Promise.reject(new Error('x')); } });
  is(await usePin(late, pins.spellPin('Ember', 'Surge')), 'failed', 'data that will not load');
  is([asked, late.calls.find(c => c[0] === 'toast')?.[1]], [['spells'], 'Ember · Surge could not be loaded'], 'is asked for, then said');
}

/* ---- the table ---- */
{
  const ch = hero();
  const h = tableHost(ch, () => { });
  ok(typeof h.pin === 'function', "the table's host pins");
  const qb = read('gaslight/scripts/quickbar.js');
  ok(qb.includes("data-qb=\"sheet\"") && qb.includes('toggleSheet()') && qb.includes('usePin(tableHost(ch'), 'the bar: a Sheet button, and pins used through the host');
  ok(qb.includes('draggable="true"') && qb.includes('movePin(ch, from, to)') && qb.includes('removePinAt(ch, i)'), 'drag to move, cross to unpin');
  const sheet = read('gaslight/scripts/sheet.js');
  ok(sheet.includes('export function toggleSheet()') && sheet.includes('toggleWin(w.key)') && sheet.includes('export const sheetIsOpen'), 'the sheet opens from the bar: its window opens and shuts with the button');
  const main = read('gaslight/scripts/main.js');
  ok(main.includes('initQuickBar();') && main.includes('initRulesPane({ activeCharacter, changed: sheetChanged })') && main.includes('onRailRender(renderRulesPane)'), 'main.js starts the bar and gives Rules the set character');
  ok(read('gaslight/scripts/rulespane.js').includes('host.pin = p =>'), 'the Rules tab pins to the set character');
  ok(read('gaslight/table.html').includes('styles/sheet/pins.css'), 'the table links the styles');

  const as = read('scripts/active-sheet.js');
  const companionHost = as.slice(as.indexOf('function companionHost()'), as.indexOf('function mountSheetSection('));
  ok(companionHost && !/\bpin\s*[:(]/.test(companionHost), 'the Companion host has no pin: no bar and no pin buttons on the phone');
  ok(read('companion/active-sheet.html').includes('styles/sheet/pins.css'), 'the phone links the styles that keep pin buttons hidden');
  const sw = read('companion/service-worker.js');
  for (const f of ['check20/pins.js', 'sheet/pinbtn.js', 'sheet/pins.css']) ok(sw.includes(f), `precached: ${f}`);
  ok(!sw.includes("'arc20-v65'"), 'the cache version moved on');
  for (const [file, needle] of [
    ['scripts/check20/sheet/sections/play.js', "qpin(ch, makePin('check'"],
    ['scripts/check20/sheet/sections/inventory.js', 'qpin(ch, itemPin(it))'],
    ['scripts/check20/sheet/sections/spells.js', 'qpin(ch, spellPin('],
    ['scripts/check20/sheet/sections/features.js', "qpin(ch, makePin('feature'"],
    ['scripts/check20/sheet/sections/rules.js', "qpin(ch, makePin('table'"],
  ]) ok(read(file).includes(needle), `${file.split('/').pop()} draws pin buttons`);
}

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
