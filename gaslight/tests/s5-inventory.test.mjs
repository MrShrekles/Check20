/* One-sheet stage S5: Inventory as one shared section, mounted by both apps.
   The model functions, the registration, a mount with nullHost against a
   fake element (the loading path, which needs no DOM), the table host, the
   weapon attack against the old gear.js code, and giving. The screens are on
   the check-by-hand list in docs/notes/one-sheet-s5.md. */

import * as inv from '../../scripts/check20/sheet/sections/inventory.js';
import { sections, mountSection } from '../../scripts/check20/sheet/mount.js';
import { checkHost, nullHost } from '../../scripts/check20/sheet/host.js';
import { checkKey, checkLabel } from '../../scripts/check20/rules.js';
import { checkTotal } from '../../scripts/check20/character.js';
import { disadvantageFrom } from '../../scripts/check20/tray.js';
import { makeCharacter } from '../scripts/character.js';
import { tableHost } from '../scripts/sheethost.js';
import * as gear from '../scripts/gear.js';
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

const rapier = () => ({ name: 'Rapier', category: 'melee', check: 'Agility, Luck', damage: '1d8', damageType: 'Piercing', notes: 'Fine steel', equipped: true });
function hero() {
  const ch = makeCharacter({ name: 'Ada' });
  ch.checks.agi.mod = 2;
  ch.checks.lck.mod = 1;
  ch.conditions = [];
  return ch;
}

/* ---- registered, and the table's names still there ---- */
{
  ok(sections().includes('inventory'), 'the section registers as inventory');
  for (const n of ['renderGearPanel', 'initGear', 'ensureGearData', 'resetGearBrowser', 'cardActions', 'attackWith', 'weaponsOf', 'gearKind']) {
    is(typeof gear[n], 'function', `gear.js still exports ${n}`);
  }
  is(gear.cardActions, inv.cardActions, 'gear.js cardActions is the section\'s');
}

/* ---- row model ---- */
{
  const w = rapier();
  is(inv.rowTagList(w), ['1d8 Piercing'], 'a weapon row says its damage');
  is(inv.rowTagList({ name: 'Mail', category: 'armor', armorRating: 3, bulk: 2, moveMod: -5 }),
    ['3 Armor', 'bulk 2', 'move -5 ft'], 'the Companion\'s armorRating is read, bulk and move');
  is(inv.rowTagList({ name: 'X', attackBonus: 1, critRange: 19, lowlightMod: 10 }),
    ['attack +1', 'crit 19+', 'Low Light +10 ft'], 'the Companion\'s attack bonus and crit, and Low Light');
  is(inv.rowTagList({ name: 'X', critRange: 20 }), [], 'crit on 20 is not worth a tag');
  is(inv.rowMeta(w), '1d8 Piercing - Fine steel', 'tags, then the notes');
  is(inv.notesShown({ damage: '1d6', damageType: 'Slashing', range: 'Melee', notes: '1d6 · Slashing · Melee' }), '',
    'the Companion\'s weapon summary in notes is not repeated');
  is(inv.notesShown({ notes: 'Stealth -2' }), 'Stealth -2', 'other notes are shown');
  is(inv.descOf({ flavor: 'Old' }), 'Old', 'the Companion\'s flavor is the description');
  is(inv.descKey({ flavor: '' }), 'flavor', 'an item with flavor keeps writing flavor');
  is(inv.descKey({}), 'description', 'otherwise description');

  is(inv.rowActions(w, 'equipped'), { attack: true, roll: false, send: true, edit: true, equip: true, give: true, qty: false },
    'a weapon in hand attacks and has no plain roll');
  is(inv.rowActions({ ...w, equipped: false }, 'pack').attack, false, 'a packed weapon does not attack');
  is(inv.rowActions({ name: 'Rope', category: 'Tools & Equipment' }, 'pack'),
    { attack: false, roll: true, send: true, edit: true, equip: false, give: true, qty: true }, 'kit rolls, has a quantity, no Equip');
  is(inv.rowActions({ name: 'Rope', hideRoll: true }).roll, false, 'hideRoll hides the roll');

  const ch = { equipment: [{ name: 'A' }, { name: 'B', id: 'i7' }] };
  is([inv.rowKey(ch.equipment[0], 0), inv.rowKey(ch.equipment[1], 1)], ['n:0:A', 'id:i7'], 'row keys: id, else place and name');
  is(inv.itemByKey(ch, 'id:i7')?.name, 'B', 'found by id');
  is(inv.itemByKey(ch, 'n:0:A')?.name, 'A', 'found by place');
  is(inv.itemByKey(ch, 'n:1:A'), null, 'a moved row is not mistaken');
}

/* ---- catalogue search ---- */
{
  const list = [{ name: 'Dagger', category: 'melee' }, { name: 'Bow', category: 'ranged', properties: 'Two hands' }, { name: 'Mace', category: 'melee' }];
  is(inv.browseHits(list, '').hits.length, 3, 'no search lists everything');
  is(inv.browseHits(list, 'MELEE').hits.map(x => x.name), ['Dagger', 'Mace'], 'by category, any case');
  is(inv.browseHits(list, 'two').hits.map(x => x.name), ['Bow'], 'by property');
  is(inv.browseHits(list, '', 2), { hits: list.slice(0, 2), more: 1 }, 'capped, with how many more');
  is(inv.browseHits(null, 'x'), { hits: [], more: 0 }, 'no data is no hits');
  is(inv.browseSub({ category: 'armor', armor: 2, bulk: 3, checkPenalty: 'Stealth -1' }), 'armor · 2 armor · bulk 3 · Stealth -1', 'the line under an entry');
}

/* ---- editor fields ---- */
{
  const it = { name: 'Sword', flavor: 'Old' };
  inv.applyField(it, 'armor', '3'); is(it.armor, 3, 'armor is a number');
  inv.applyField(it, 'attackBonus', '2'); is(it.attackBonus, 2, 'the attack bonus is a number');
  inv.applyField(it, 'critRange', ''); ok(!('critRange' in it), 'an empty number field removes it');
  inv.applyField(it, 'name', '  '); is(it.name, 'Sword', 'a name is never emptied');
  inv.applyField(it, 'description', 'New words'); is([it.flavor, it.description], ['New words', undefined], 'description goes to flavor on a Companion item');
  inv.applyField(it, 'notes', 'Survival +1'); is(it.notes, 'Survival +1', 'notes are text');
  inv.applyField(it, 'notes', ''); ok(!('notes' in it), 'and empty means none');
  is([inv.giveCount(5, ''), inv.giveCount(5, '2'), inv.giveCount(5, '9'), inv.giveCount(5, '-2')], [5, 2, 5, 1], 'give count: all by default, 1 to held');
}

/* ---- the attack: the same roll the old gear.js made ---- */

/* gear.js attackWith before S5, with askRoll passed in. */
function oldAttackWith(ch, it, askRoll) {
  const listed = String(it.check || '').split(',').map(x => x.trim()).filter(Boolean);
  const keys = listed.map(checkKey).filter(Boolean);
  const key = keys[0];
  if (!key) return 'not a check';
  const dis = disadvantageFrom(ch.conditions, key);
  askRoll({
    charName: ch.name || 'Unnamed',
    labelBase: it.name,
    label: `${it.name} (${checkLabel(key)})`,
    mod: checkTotal(ch, key),
    rollType: dis ? 'dis' : 'flat', conditions: ch.conditions, attack: true,
    damage: { formula: it.damage ? String(it.damage) : '', type: it.damageType || '' },
    note: it.notes || '',
  }, {
    desc: it.notes || '',
    forcedBy: dis,
    checks: {
      key, suggested: keys, whyShort: `${it.name} lists`,
      why: keys.length > 1 ? `${it.name} can be used with ${listed.join(', ')}. Any other check is the narrator's call.`
        : `${it.name} lists ${listed[0]}. Any other check is the narrator's call.`,
    },
    modFor: k => checkTotal(ch, k),
    disFor: k => disadvantageFrom(ch.conditions, k),
  });
}
/* `range` is new since the old gear.js (B12: the table's target pick reads it). */
const plainOpts = o => ({ ...o, checks: { ...o.checks, why: undefined }, modFor: undefined, disFor: undefined, range: undefined });
{
  for (const conditions of [[], ['Blind']]) {
    const ch = hero();
    ch.conditions = conditions;
    const w = rapier();
    let old;
    oldAttackWith(ch, w, (spec, opts) => { old = [spec, opts]; });
    const host = nullHost(ch);
    inv.attackWith(host, ch, w);
    const call = host.calls.find(c => c[0] === 'roll');
    ok(call, `the attack goes through host.roll (${conditions.join() || 'no conditions'})`);
    is(call[1], old[0], `the roll spec is the old gear.js one (${conditions.join() || 'no conditions'})`);
    is(plainOpts(call[2]), plainOpts(old[1]), 'and the tray options');
    is(call[2].range, '', 'plus the written range (none on this rapier)');
    is(['agi', 'lck', 'str'].map(call[2].modFor), ['agi', 'lck', 'str'].map(old[1].modFor), 'the same modifier for every check');
    is(call[2].disFor('agi'), old[1].disFor('agi'), 'and the same forced Disadvantage');
    ok(/Narrator's call/.test(call[2].checks.why), 'the tray says Narrator');
  }
  // The Companion's extras ride along.
  const ch = hero();
  const w = { ...rapier(), attackBonus: 2, range: 'Melee', properties: 'Light', flavor: 'A duellist\'s blade', notes: '' };
  const r = inv.attackRoll(ch, w);
  is(r.spec.mod, checkTotal(ch, 'agi') + 2, 'the attack bonus is on the modifier');
  is(r.opts.modFor('lck'), checkTotal(ch, 'lck') + 2, 'whichever check is chosen');
  is(r.spec.tags, ['Melee', 'Light'], 'range and properties are tags, as on the phone');
  is([r.spec.note, r.opts.desc], ['A duellist\'s blade', 'A duellist\'s blade'], 'the flavour is the note');
  ok(!('spend' in r.opts), 'an attack spends nothing');
  const host = nullHost(ch);
  inv.attackWith(host, ch, { name: 'Odd', check: 'Dancing', equipped: true });
  // S6b A5: an unreadable check opens the tray on Agility and asks.
  ok(!host.calls.some(c => c[0] === 'toast'), 'an unreadable check is not a toast');
  const odd = host.calls.find(c => c[0] === 'roll');
  is([odd?.[2]?.checks?.key, odd?.[2]?.checks?.suggested, odd?.[2]?.checks?.whyShort], ['agi', [], 'No check listed'],
    'it opens the tray on Agility, suggesting nothing');

  const lamp = inv.itemRoll(ch, { name: 'Lamp oil', category: 'Potions & Salves', description: 'Burns for [[1d4]] fire' });
  is([lamp.spec.damage?.formula, lamp.opts.checks.key, lamp.opts.damageOnly], ['1d4', null, true], 'an item roll: no check, its dice, damage only offered');
  is(inv.itemRoll(ch, { name: 'Rope' }).spec.damage, undefined, 'no dice, no damage');

  const send = inv.sendEntry(ch, { ...rapier(), properties: 'Light' });
  is([send.type, send.label, send.tags], ['note', 'Rapier', ['melee', '1d8 Piercing', 'Agility, Luck', 'Light']], 'reading it out is a note with its facts');
}

/* ---- giving ---- */
{
  const ch = hero();
  const torch = { name: 'Torch', qty: 4 };
  ch.equipment = [torch];
  const host = nullHost(ch);
  is(inv.giveFromBox(host, torch, { gt: 'player', uid: 'u2', name: 'Bo', count: '3' }), { n: 3, to: { kind: 'player', uid: 'u2', name: 'Bo' } }, 'to a player, three of four');
  is(inv.giveFromBox(host, torch, { gt: 'party' }), { n: 4, to: { kind: 'party' } }, 'to the party, all by default');
  is(inv.giveFromBox(host, torch, { gt: 'off' }), null, 'Cancel gives nothing');
  const gives = host.calls.filter(c => c[0] === 'give');
  is(gives.length, 2, 'host.give called once per send');
  ok(gives[0][1] === torch, 'with the item itself');
  is(gives.map(c => [c[2], c[3]]), [[3, { kind: 'player', uid: 'u2', name: 'Bo' }], [4, { kind: 'party' }]], 'with the count and the target');
}

/* ---- mounting with nullHost: the loading path needs no DOM ---- */
{
  const fake = () => ({ innerHTML: '', classes: new Set(), get classList() { const s = this.classes; return { add: c => s.add(c) }; } });
  const el = fake();
  const host = nullHost(hero());
  const m = mountSection('inventory', el, host);
  ok(el.innerHTML.includes(inv.LOADING), 'no data yet: it says it is loading');
  ok(el.classes.has('c20-inv') && !el.classes.has('c20-inv--touch'), 'the root class, pointer layout');
  is(host.calls.filter(c => c[0] === 'load').map(c => c.slice(1)), [inv.INVENTORY_DATA], 'and asks the host for the four files');
  await new Promise(r => setTimeout(r, 0));
  ok(el.innerHTML.includes(inv.FAILED), 'a load that leaves the data missing says so, once');
  is(host.calls.filter(c => c[0] === 'load').length, 1, 'not retried in a loop');
  m.unmount();

  const el2 = fake();
  const touch = nullHost(hero(), { layout: 'touch', load: () => Promise.reject(new Error('offline')) });
  mountSection('inventory', el2, touch);
  ok(el2.classes.has('c20-inv--touch'), 'the touch layout adds its class');
  await new Promise(r => setTimeout(r, 0));
  ok(el2.innerHTML.includes(inv.FAILED), 'a rejected load says so');
}

/* ---- the table host ---- */
{
  const ch = hero();
  const seen = [];
  const host = tableHost(ch, (c, what) => seen.push([c === ch, what]));
  is(checkHost(host), host, 'the table host passes checkHost');
  is(host.layout, 'pointer', 'pointer layout');
  ok(host.getChar() === ch, 'getChar is the character itself');
  host.changed(ch, 'equipment');
  is(seen, [[true, 'equipment']], 'changed goes to the rail\'s funnel');
  is(host.room(), null, 'no room, no peers');
  is(host.inFight(), false, 'no fight');
}

/* ---- wiring ---- */
{
  const sw = read('companion/service-worker.js');
  ok(+(sw.match(/const CACHE = 'arc20-v(\d+)'/) || [])[1] >= 58, 'the Companion cache is bumped (v58 or later)');
  for (const f of ['../scripts/check20/sheet/sections/inventory.js', '../styles/sheet/inventory.css']) ok(sw.includes(`'${f}'`), `PRECACHE has ${f}`);
  ok(read('scripts/check20/bridge.js').includes("import './sheet/sections/inventory.js'"), 'the bridge registers the section');
  ok(read('gaslight/table.html').includes('../styles/sheet/inventory.css'), 'the table links the stylesheet');
  ok(read('companion/active-sheet.html').includes('../styles/sheet/inventory.css'), 'and the Companion');
  ok(read('scripts/active-sheet.js').includes("mountSheetSection('inventory'"), 'the Companion mounts it');
  const css = read('styles/sheet/inventory.css');
  ok(!/#[0-9a-fA-F]{3,8}\b/.test(css), 'the stylesheet has no raw colours');
  ok(css.includes('.c20-inv--touch'), 'and a touch variant');
  ok(!read('gaslight/styles/sheet.css').includes('.givebox'), 'the gear rules left sheet.css');
  const inv = read('scripts/check20/sheet/sections/inventory.js');
  ok(inv.includes('invstat invbulk') && !inv.includes('gearhead'), 'Bulk sits at the top of Inventory with Armor, Wounds and Wealth, not in the Pack header');
  ok(inv.includes('data-cog="hands"') && inv.includes('${ui.hands ? `<label class="handsctl">') && inv.includes('data-hands'), 'Hands is under a cog beside Equipped, closed until pressed, and still saves through data-hands');
  ok(css.includes('.invbulk.warn b') && css.includes('.invbulk.bad b'), 'and goes rust over the limit, red over twice it');
}

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
