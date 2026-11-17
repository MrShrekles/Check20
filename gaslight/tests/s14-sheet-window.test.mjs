/* S14, the sheet as a window: its tabs and the wiring that replaced the rail.

 *   node tests/s14-sheet-window.test.mjs
 *
 * sheettabs.js is pure: which tabs, which inner tabs, and where the old rail
 * section names land. The rest is wiring, checked by reading the files. The
 * screens are on the check-by-hand list in docs/notes/s14-sheet-window.md.
 */

import { TABS, defaultView, cloneView, resolveSection, showSection, subOf, tabOf } from '../scripts/sheettabs.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const read = p => { try { return readFileSync(join(here, '..', '..', p), 'utf8'); } catch { return ''; } };

let pass = 0, fail = 0;
const fails = [];
const is = (actual, expected, what) => {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
};
const ok = (cond, what) => { if (cond) pass++; else { fail++; fails.push(what); } };

/* The Companion's tabs, in its order. */
is(TABS.map(t => t.label), ['Play', 'Features & Inventory', 'Rules', 'Progression'], 'the Companion tabs, in its order');
is(tabOf('play').subs.map(s => s[1]), ['Play', 'Bio'], 'Play has Play and Bio');
is(tabOf('kit').subs.map(s => s[1]), ['Class', 'Inventory', 'Spells'], 'Features & Inventory has Class, Inventory, Spells');
ok(tabOf('rules').subs === null && tabOf('prog').subs === null, 'Rules and Progression have no inner tabs');

/* The Companion's own nav names the same tabs (its sheet parts). */
const comp = read('companion/active-sheet.html');
for (const label of ['Play', 'Rules', 'Progression']) ok(comp.includes(label), `the Companion still has a ${label} tab`);

/* The old rail names still land somewhere. */
is(resolveSection('checks'), { tab: 'play', sub: 'play' }, 'checks is Play');
is(resolveSection('bio'), { tab: 'play', sub: 'bio' }, 'bio is Play, Bio');
is(resolveSection('kit'), { tab: 'kit' }, 'kit is Features & Inventory');
is(resolveSection('spells'), { tab: 'kit', sub: 'spells' }, 'spells is Features & Inventory, Spells');
is(resolveSection('prog'), { tab: 'prog' }, 'prog is Progression');
is(resolveSection('nonsense'), null, 'an unknown name is not a place');
is(resolveSection(undefined), null, 'no name is not a place');

/* A view moves, and keeps each tab's inner tab apart. */
const v = defaultView();
is(v, { tab: 'play', sub: { play: 'play', kit: 'features' } }, 'a new view opens on Play');
showSection(v, 'gear');
is([v.tab, subOf(v)], ['kit', 'gear'], 'gear opens Inventory');
showSection(v, 'bio');
is([v.tab, subOf(v)], ['play', 'bio'], 'bio opens Bio');
showSection(v, 'kit');
is([v.tab, subOf(v)], ['kit', 'gear'], 'kit alone keeps the inner tab it had');
showSection(v, 'nonsense');
is([v.tab, subOf(v)], ['kit', 'gear'], 'an unknown name leaves the view alone');
const copy = cloneView(v);
copy.sub.kit = 'spells';
is(v.sub.kit, 'gear', 'a copy of a view does not move the original');
is(subOf({ tab: 'rules', sub: {} }), '', 'a tab with no inner tabs has no inner tab');
is(subOf({ tab: 'kit', sub: { kit: 'gone' } }), 'features', 'a stale inner tab falls back to the first');

/* The wiring. */
const sheet = read('gaslight/scripts/sheet.js');
ok(!/\$\('edge(Rail|Panel)'\)/.test(sheet), 'sheet.js no longer draws into the rail');
for (const name of ['setActiveCharacter', 'clearActiveCharacter', 'openSheet', 'closeSheet', 'toggleSheet', 'sheetIsOpen', 'onRailRender', 'renderRail', 'refreshSheet', 'sheetChanged', 'activeCharacter', 'activeCharacterId']) {
  ok(new RegExp(`export (const|function) ${name}\\b`).test(sheet), `sheet.js still exports ${name}`);
}
ok(sheet.includes('registerWin(') && sheet.includes("keyOf = id => 'sheet:' + id"), 'one window per character, in the window system');
ok(sheet.includes('isPlayerMode()') && sheet.includes('closeWin(o.key)'), 'a player keeps one window; the Narrator keeps as many as they open');
ok(sheet.includes('stripHtml(ch)') && sheet.includes('woundsMax(ch)') && sheet.includes('manaMax(ch)') && sheet.includes('hasMana(ch, mm)'), 'the resource strip reads the shared maths');
const table = read('gaslight/table.html');
ok(!table.includes('edgeRail') && !table.includes('edgetab'), 'the rail markup is gone from the table');
const css = read('gaslight/styles/sheet.css') + read('gaslight/styles/stage.css') + read('gaslight/styles/dock.css') + read('styles/sheet/pins.css');
ok(!/\.edge(rail|panel|tab)/.test(css) && !css.includes('rail-on'), 'no rail CSS is left');
ok(!read('gaslight/scripts/minions.js').includes('rail-on'), 'minion cards no longer read the rail-on class');

/* The fade. */
const tools = read('gaslight/scripts/tools.js');
ok(tools.includes("cv.addEventListener('pointerdown', mapPress)") && tools.includes("cv.addEventListener('pointerup', mapRelease)")
  && tools.includes("cv.addEventListener('pointercancel', mapRelease)") && tools.includes("cv.addEventListener('wheel', mapWheel"), 'the map presses and wheel drive the fade');
ok(/body\.map-busy \.sheetwin\s*\{[^}]*opacity:\s*\.15[^}]*pointer-events:\s*none/.test(css), 'while the map is busy the sheet goes to about 15% and lets the pointer through');
ok(read('gaslight/scripts/settings.js').includes('data-fadesheet'), 'Settings, Appearance has the fade switch');

console.log(`${pass} passed, ${fail} failed`);
for (const f of fails) console.log('FAIL: ' + f);
process.exit(fail ? 1 : 0);
