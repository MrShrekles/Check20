/* One-sheet stage S6: Bio as one shared section, mounted by both apps.
   The registration, the pure helpers (fields and order, wealth, the species
   line, which blocks show), the loyalty scale and contact edits now in
   scripts/check20/loyalty.js with the table's old names kept, a mount with
   nullHost against a fake element, the table host, and the optional host
   members. The screens are on the check-by-hand list in
   docs/notes/one-sheet-s6.md. */

import * as bio from '../../scripts/check20/sheet/sections/bio.js';
import * as loy from '../../scripts/check20/loyalty.js';
import * as party from '../scripts/party.js';
import * as npcs from '../scripts/npcs.js';
import { sections, mountSection } from '../../scripts/check20/sheet/mount.js';
import { checkHost, nullHost, HOST_OPTIONAL } from '../../scripts/check20/sheet/host.js';
import { tableHost } from '../scripts/sheethost.js';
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
function throws(fn, re, what) {
  try { fn(); } catch (e) { return ok(re.test(e.message), `${what} (${e.message})`); }
  ok(false, `${what}: did not throw`);
}

/* A stand-in element: enough for render to fill it and wire its events. */
function fakeEl() {
  const classes = new Set();
  const on = {};
  return {
    innerHTML: '',
    classes,
    on,
    classList: { add: c => classes.add(c), toggle() { }, contains: c => classes.has(c) },
    addEventListener: (t, fn) => { on[t] = fn; },
    removeEventListener: t => { delete on[t]; },
    querySelector: () => null,
    contains: () => true,
  };
}

/* ---- registration ---- */
ok(sections().includes('bio'), 'Bio is registered as \'bio\'');
ok(sections().includes('bio') && !sections().includes('Bio'), 'by that name only');

/* ---- fields and order ---- */
is(bio.BIO_FIELDS.map(f => f[0]), ['age', 'size', 'diet', 'language', 'motivation', 'trinket'], 'the Details fields, in order (Wealth moved to Inventory, S6b B5)');
is(bio.BIO_ORDER, ['name', 'species', 'details', 'colours', 'notes', 'lore', 'print'], 'the blocks, top to bottom');

/* ---- wealth and text ---- */
is(bio.wealthOf('12'), 12, 'wealth reads a number');
is(bio.wealthOf('-4'), 0, 'never below 0');
is(bio.wealthOf('abc'), 0, 'nonsense is 0');
is(bio.wealthOf(undefined), 0, 'missing is 0');
is(bio.bioValue('wealth', '7'), 7, 'bioValue: wealth as a number');
is(bio.bioValue('trinket', ' a key '), ' a key ', 'typing keeps spaces');
is(bio.bioValue('trinket', ' a key ', true), 'a key', 'leaving the field trims');
is(bio.bioValue('notes', ' line \n', true), ' line \n', 'Notes keep their spacing');
is(bio.bioValue('name', null), '', 'null is empty');

/* ---- species ---- */
{
  const list = [
    { name: 'Elf', lineage: 'Fae', option: 'High', description: { culture: 'Old' } },
    { name: 'Elf', lineage: 'Wood', option: 'Wild' },
    { name: 'Orc', lineage: 'Greenskin', option: '' },
  ];
  is(bio.speciesOf(list, { species: 'Elf', speciesLineage: 'Wood' })?.option, 'Wild', 'by name and lineage');
  is(bio.speciesOf(list, { species: 'Elf' })?.option, 'High', 'by name when no lineage matches');
  is(bio.speciesOf({ a: list[2] }, { species: 'Orc' })?.name, 'Orc', 'a keyed species file');
  is(bio.speciesOf(list, {}), null, 'no species, no entry');
  is(bio.speciesOf(null, { species: 'Elf' }), null, 'no data, no entry');
  is(bio.speciesLine({ species: 'Elf', speciesLineage: 'Wood', speciesOption: 'Wild' }, null), { name: 'Elf', sub: 'Wood · Wild' }, 'the line from the character');
  is(bio.speciesLine({ species: 'Elf' }, list[0]), { name: 'Elf', sub: 'Fae · High' }, 'filled from the entry');
  is(bio.speciesLine({}, null), { name: '', sub: '' }, 'none chosen');
  is(bio.speciesLine({ species: 'Orc', speciesLineage: 'Orc', speciesOption: 'Orc' }, null).sub, 'Orc', 'no repeats');
}

/* ---- which blocks show ---- */
{
  const lore = { name: 'Elf', description: { culture: 'Old ways' } };
  const plain = nullHost({});
  is(bio.bioBlocks(plain, null), ['name', 'species', 'details', 'colours', 'notes'], 'no lore, no print without the host member');
  const full = nullHost({}, { printSheet: () => { } });
  const withLore = bio.bioBlocks(full, lore);
  ok(withLore.at(-1) === 'print', 'Print sheet last when the host can print');
  is(withLore.length >= 7, true, 'lore shows when the species has some');
  is(bio.pairOf({}), { a1: '#4c6e6e', a2: '#b8860b' }, 'no colours: the defaults');
  is(bio.pairOf({ theme: { a1: '#112233' } }).a1, '#112233', 'a saved pair');
}

/* ---- loyalty: one scale, re-exported under the table's names ---- */
{
  is(loy.loyaltyVal(9), 5, 'clamped high');
  is(loy.loyaltyVal(-9), -5, 'clamped low');
  is(loy.loyaltyVal('Friendly'), 2, 'an old name');
  is(loy.loyaltyVal('?'), 0, 'unknown is Neutral');
  is(loy.loyaltyVal(NaN), 0, 'not a number is Neutral');
  is([-5, -3, -1, 0, 1, 3, 5].map(loy.loyaltyLabel), ['Hostile', 'Suspicious', 'Wary', 'Neutral', 'Friendly', 'Loyal', 'Devoted'], 'the bands');
  is(loy.loyaltyBand(-1), 'loy-wary', 'band class');
  is(loy.loyaltySigned(2), '+2', 'signed');
  is(loy.stepLoyalty(5, 1), 5, 'the stepper stops at +5');
  is(loy.stepLoyalty(0, -1), -1, 'and steps');
  ok(party.loyaltyVal === loy.loyaltyVal && party.loyaltyLabel === loy.loyaltyLabel && party.loyaltyBand === loy.loyaltyBand, 'party.js re-exports the shared bands');
  is([party.LOYALTY_MIN, party.LOYALTY_MAX], [-5, 5], 'and the ends');
  ok(npcs.addNpc === loy.addNpc && npcs.shiftNpc === loy.shiftNpc, 'npcs.js re-exports the contact edits');
}

/* ---- contacts ---- */
{
  const ch = {};
  is(loy.addNpc(ch, '  '), false, 'a contact needs a name');
  is(loy.addNpc(ch, ' Mara ', 3, ' fence '), true, 'added');
  is(ch.npcs, [{ name: 'Mara', loyalty: 3, notes: 'fence' }], 'trimmed, with the stepper\'s loyalty');
  is(loy.shiftNpc(ch, 0, 5), 5, 'shift clamps');
  is(loy.shiftNpc(ch, 3, 1), null, 'no such contact');
  is(loy.setNpcNote(ch, 0, ' owes us '), true, 'note while typing');
  is(ch.npcs[0].notes, ' owes us ', 'not trimmed yet');
  loy.setNpcNote(ch, 0, ' owes us ', true);
  is(ch.npcs[0].notes, 'owes us', 'trimmed on leaving');
  is(loy.setNpcNote(ch, 4, 'x'), false, 'no such contact for a note');
  is(loy.removeNpc(ch, 2), false, 'removing nothing');
  is(loy.removeNpc(ch, 0), true, 'removed');
  is(ch.npcs, [], 'gone');
}

/* ---- a mount, drawn into a stand-in element ---- */
{
  const ch = { name: 'Ada <b>', species: 'Elf', speciesLineage: 'Wood', wealth: 3, notes: 'n', npcs: [{ name: 'Mara', loyalty: 2, notes: '' }] };
  const el = fakeEl();
  const host = nullHost(ch, { data: () => [{ name: 'Elf', lineage: 'Wood', option: 'Wild', description: { culture: 'Trees' } }] });
  const m = mountSection('bio', el, host);
  ok(el.classes.has('c20-bio') && !el.classes.has('c20-bio--touch'), 'the root class, pointer');
  ok(el.innerHTML.includes('Ada &lt;b&gt;'), 'the name, escaped');
  ok(!el.innerHTML.includes('data-bio-act="species"'), 'no Change button without pickSpecies');
  ok(!el.innerHTML.includes('data-bio-act="print"'), 'no Print sheet without printSheet');
  ok(!el.innerHTML.includes('data-bio="wealth"') && !el.innerHTML.includes('data-npc-new') && !el.innerHTML.includes('npclist'), 'no Wealth (S6b B5), and no loyalty: it has its own tab (S18)');
  ok(el.innerHTML.indexOf('data-bio="name"') < el.innerHTML.indexOf('data-bio="age"')
    && el.innerHTML.indexOf('data-col="a1"') < el.innerHTML.indexOf('data-bio="notes"')
    && el.innerHTML.indexOf('data-bio="notes"') < el.innerHTML.indexOf('lorepart'), 'drawn in order');
  ok(['click', 'input', 'change'].every(t => el.on[t]), 'events wired');
  m.unmount();
  ok(!el.on.click, 'and unwired on unmount');

  const el2 = fakeEl();
  const picked = [];
  const host2 = nullHost(ch, { layout: 'touch', pickSpecies: c => picked.push(c), printSheet: () => { } });
  mountSection('bio', el2, host2);
  ok(el2.classes.has('c20-bio--touch'), 'the touch class');
  ok(el2.innerHTML.includes('data-bio-act="species"') && el2.innerHTML.includes('data-bio-act="print"'), 'Change and Print sheet with the members');
  ok(host2.calls.some(c => c[0] === 'load' && c[1] === 'species'), 'species data asked for when missing');
  // A tap on Change goes to the host's own picker.
  const btn = { dataset: { bioAct: 'species' }, disabled: false, matches: () => false, closest: () => btn };
  el2.on.click({ target: btn });
  is(picked.length, 1, 'Change calls pickSpecies');
  // Typing in a field saves without a redraw; leaving it saves plainly.
  const input = { dataset: { bio: 'trinket' }, type: 'text', value: ' key ', matches: s => s === '[data-bio]' };
  el2.on.input({ target: input });
  is(ch.trinket, ' key ', 'typed');
  is(host2.calls.filter(c => c[0] === 'changed').map(c => c[2]), ['text'], 'changed(ch, \'text\') while typing');
  el2.on.change({ target: input });
  is(ch.trinket, 'key', 'trimmed on leaving');
  is(host2.calls.filter(c => c[0] === 'changed').map(c => c[2]), ['text', 'bio.trinket'], 'then a plain change');
}

/* ---- the Loyalty section (S18) ---- */
{
  await import('../../scripts/check20/sheet/sections/loyalty.js');
  const ch = { name: 'Ada', party: [{ id: 'p1', name: 'Moss', loyalty: 2 }], npcs: [{ name: 'Mara', loyalty: 2, notes: '' }] };
  const el = fakeEl();
  const host = nullHost(ch);
  const m = mountSection('loyalty', el, host);
  ok(el.classes.has('c20-loyalty') && !el.classes.has('c20-loyalty--touch'), 'its own root class');
  const html = el.innerHTML;
  const at = s => html.indexOf(s);
  ok(at('Loyalty rules') >= 0 && at('Loyalty rules') < at('<h4>Party</h4>') && at('<h4>Party</h4>') < at('<h4>Contacts</h4>'), 'the rules fold, then Party, then Contacts');
  ok(!/<details[^>]*data-fold="rules"[^>]* open/.test(html), 'the rules start collapsed');
  ok(html.includes('once per long rest') && html.includes('data-pty="0" data-step="1"') && html.includes('data-npc="0" data-step="-1"'), 'each row is - n +');
  ok(!['data-pty-gain', 'data-pty-spend', 'data-npc-gain', 'data-npc-spend', 'data-scene', 'data-rally', 'data-back'].some(a => html.includes(a)),
    'no Gain, Spend, Scene roller, Rally or Got Your Back here');
  const press = dataset => { const b = { dataset, disabled: false, matches: () => false, hasAttribute: () => false, closest: () => b }; el.on.click({ target: b }); };
  press({ pty: '0', step: '1' });
  is([ch.party[0].loyalty, ch.party[0].gained], [3, 0], 'a step up is the gain for this rest');
  press({ open: 'c0' });
  ok(el.innerHTML.includes('data-npc-f="location"') && el.innerHTML.includes('data-npc-f="origin"') && el.innerHTML.includes('data-npc-kind="0"'), 'a contact opens to type, location, origin and note');
  m.unmount();
  ok(!el.on.click, 'unwired on unmount');
  const play = read('scripts/check20/sheet/sections/play.js');
  ok(play.includes('loyaltyActionsHtml(r, i)') && !play.includes('data-scene'), 'Play keeps Rally and Got Your Back, and no Scene');
}

/* ---- hosts ---- */
{
  ok(HOST_OPTIONAL.includes('pickSpecies') && HOST_OPTIONAL.includes('previewAccent') && HOST_OPTIONAL.includes('printSheet'), 'the optional members are listed');
  const bare = nullHost({});
  is(checkHost(bare), bare, 'checkHost does not require the optional members');
  throws(() => checkHost(nullHost({}, { pickSpecies: 'yes' })), /pickSpecies must be a function/, 'but one given must be a function');

  const ch = { name: 'Ada' };
  const seen = [];
  const host = tableHost(ch, (c, what) => seen.push(what));
  is(checkHost(host), host, 'the table host still passes checkHost');
  host.changed(ch, 'text');
  host.changed(ch, 'bio.name');
  is(seen, ['bio.name'], 'the table does not redraw the rail for \'text\'');
}

/* ---- wiring ---- */
{
  const sw = read('companion/service-worker.js');
  ok(+(sw.match(/const CACHE = 'arc20-v(\d+)'/) || [])[1] >= 59, 'the Companion cache is bumped (v59 or later)');
  for (const f of ['../scripts/check20/sheet/sections/bio.js', '../scripts/check20/loyalty.js', '../styles/sheet/bio.css']) ok(sw.includes(`'${f}'`), `PRECACHE has ${f}`);
  ok(read('scripts/check20/bridge.js').includes("import './sheet/sections/bio.js'"), 'the bridge registers the section');
  ok(read('gaslight/table.html').includes('../styles/sheet/bio.css'), 'the table links the stylesheet');
  ok(read('companion/active-sheet.html').includes('../styles/sheet/bio.css'), 'and the Companion');
  ok(read('companion/active-sheet.html').includes('id="play-tab-loyalty"') && read('scripts/active-sheet.js').includes("mountSheetSection('loyalty', el)"), 'the Companion has the Loyalty tab (S18)');
  for (const f of ['../scripts/check20/sheet/sections/loyalty.js', '../scripts/check20/sheet/loyaltyrow.js']) ok(sw.includes(`'${f}'`), `PRECACHE has ${f}`);
  const as = read('scripts/active-sheet.js');
  ok(as.includes("mountSheetSection('bio'"), 'the Companion mounts it');
  /* S8: Change opens the shared chooser's species drill, not the old modal. */
  ok(/pickSpecies: \(\) => showSpeciesDrill\(\)/.test(as), 'with the shared species drill');
  ok(read('gaslight/scripts/bio.js').includes("mountSection('bio'"), 'the table mounts it');
  const css = read('styles/sheet/bio.css');
  ok(!/#[0-9a-fA-F]{3,8}\b/.test(css), 'the stylesheet has no raw colours');
  ok(css.includes('.c20-bio--touch') && css.includes('.c20-loyalty--touch'), 'and a touch variant, shared with Loyalty');
  ok(!read('gaslight/styles/sheet.css').includes('.biogrid'), 'the Bio rules left sheet.css');
}

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
