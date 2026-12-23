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
is(tabOf('play').subs.map(s => s[1]), ['Play', 'Bio', 'Loyalty'], 'Play has Play, Bio and Loyalty');
is(tabOf('kit').subs.map(s => s[1]), ['Class', 'Inventory', 'Spells'], 'Features & Inventory has Class, Inventory, Spells');
ok(tabOf('rules').subs === null && tabOf('prog').subs === null, 'Rules and Progression have no inner tabs');

/* The Companion's own nav names the same tabs (its sheet parts). */
const comp = read('companion/active-sheet.html');
for (const label of ['Play', 'Rules', 'Progression']) ok(comp.includes(label), `the Companion still has a ${label} tab`);

/* The old rail names still land somewhere. */
is(resolveSection('checks'), { tab: 'play', sub: 'play' }, 'checks is Play');
is(resolveSection('bio'), { tab: 'play', sub: 'bio' }, 'bio is Play, Bio');
is(resolveSection('loyalty'), { tab: 'play', sub: 'loyalty' }, 'loyalty is Play, Loyalty');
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

/* Phase 2: pop out. The shared sheet code uses the document it is mounted in. */
const redraw = read('scripts/check20/sheet/redraw.js');
ok(redraw.includes('root.ownerDocument') && !/\bdocument\.activeElement/.test(redraw), 'keeping focus across a redraw asks the sheet\'s own document');
const reorder = read('scripts/check20/sheet/reorder.js');
ok(reorder.includes('container.ownerDocument') && !/\bdocument\.(elementFromPoint|addEventListener|removeEventListener)/.test(reorder), 'drag to reorder uses the sheet\'s own document');
const tray = read('gaslight/scripts/rolltray.js');
ok(tray.includes('function ensure(doc = document)') && tray.includes('opts?.home?.ownerDocument'), 'the tray opens in the document the sheet is in');
ok(read('gaslight/scripts/sheethost.js').includes('home: homeOf(homeId)'), 'the table host tells the tray where the sheet is');
ok(read('gaslight/scripts/dom.js').includes('toastDocs'), 'toasts reach a popped-out sheet');
ok(read('gaslight/scripts/glossary.js').includes('export function attachGlossaryTips'), 'hover terms work in a popped-out sheet');
const popwin = read('gaslight/scripts/popwin.js');
ok(sheet.includes('openPopWindow(') && sheet.includes('function popIn(id)') && !sheet.includes('window.open(')
  && popwin.includes('window.open(POP_URL') && popwin.includes("window.addEventListener('pagehide'"), 'the sheet pops out from a click through popwin.js, comes home, and closes with the table');
ok(read('gaslight/scripts/dock.js').includes('export function setWinPopped') && read('gaslight/scripts/dock.js').includes('data-gw="pop"'), 'the window system has the pop out button and the popped state');
ok(read('gaslight/sheet-pop.html').includes('<body></body>'), 'the page the second window opens exists');
ok(Number(read('companion/service-worker.js').match(/arc20-v(\d+)/)?.[1]) >= 85, 'the Companion cache was bumped for the shared sheet code');

// Browser sweep of 2026-12-22: layout that ran off the edge of a docked window.
ok(/\.scheckcols \{[^}]*repeat\(auto-fit, minmax\(min\(100%, calc\([^)]*var\(--fs\)\)\), 1fr\)\)/.test(css),
  'the checks go to one column when two do not fit, at any text size (the Mental column ran off a 420 px window)');
ok(/\.initbody > \* \{\s*flex: none/.test(css), 'the Initiative rows keep their height in a full river');
ok(/\.lrow \.lname \{[^}]*flex: 1 0 auto/.test(css), 'a layer keeps its name when the description is long');
ok(/\.wizstep \{[^}]*overflow-wrap: anywhere/.test(css) && !/\.wizstep \{[^}]*white-space: nowrap/.test(css), 'the creation step names wrap instead of being cut off');

console.log(`${pass} passed, ${fail} failed`);
for (const f of fails) console.log('FAIL: ' + f);
process.exit(fail ? 1 : 0);
