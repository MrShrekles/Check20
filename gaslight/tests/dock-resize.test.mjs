/* Ruling 2026-12-16: every window resizes from its edges, docked ones along their free edge.
 *
 *   node tests/dock-resize.test.mjs
 *
 * Wiring only, checked by reading the files; the screens are for the hand check.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const read = p => { try { return readFileSync(join(here, '..', '..', p), 'utf8'); } catch { return ''; } };

let pass = 0, fail = 0;
const fails = [];
const ok = (cond, what) => { if (cond) pass++; else { fail++; fails.push(what); } };

const dock = read('gaslight/scripts/dock.js');
const css = read('gaslight/styles/dock.css');

ok(dock.includes("const EDGES = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']"), 'a window has four edges and four corners');
ok(/for \(const edge of EDGES\)[\s\S]*?w\.el\.append\(h\)/.test(dock) && !/w\.head\.append\(h\)/.test(dock),
  'the handles belong to the window, not its head, so a resize cannot start a move');
ok(dock.includes("window.addEventListener('pointermove', onResize)") && dock.includes("window.addEventListener('pointerup', endResize)")
  && dock.includes("addEventListener('pointercancel', endResize)") && dock.includes("addEventListener('blur', endResize)")
  && dock.includes('ev.buttons === 0'), 'a resize listens on the window and ends on release, cancel, blur or a missed release');
ok(/w\.popped \|\| rsz\) return/.test(dock) && /w\.popped \|\| drag\) return/.test(dock), 'a move and a resize exclude each other, and a popped window takes neither');
ok(dock.includes('minSize(w.el)') && dock.includes('parseFloat(cs.minWidth)'), 'the minimum is the window\'s own CSS minimum, at least a floor');
ok(dock.includes('riverW[riverSlot(rsz.side, rsz.wide)]') && dock.includes("rsz.side === 'left' ? dx : -dx"), 'a docked window pulls its river, from the edge facing the map');
ok(dock.includes("const RIVER_KEY = 'gaslight.riverWidths'") && dock.includes('localStorage.setItem(RIVER_KEY'), 'river widths are remembered per browser');
ok(dock.includes('sizeFloating(w, st);') && !dock.includes('w.resizable && st.w'), 'every floating window comes back at its saved size, not only the sheet');
ok(!/w\.resizable\) \{\s*\/\*/.test(dock), 'the sheet\'s own corner-release saver is gone');

ok(css.includes('.gwin.docked.dock-l > .gwrz-e') && css.includes('.gwin.docked.dock-r > .gwrz-w'), 'docked, only the edge facing the map shows a handle');
ok(css.includes('.gwin:not(.docked):not(.popped) > .gwrz'), 'floating, every handle shows');
ok(css.includes('.gwin.popped > .gwrz'), 'a popped window has no handles');
ok(/\.gwin \{\s*resize: none !important/.test(css), 'the browser\'s own corner grip is off so the sheet has one set of handles');
ok(!/\.gwrz[^{]*\{[^}]*#[0-9a-f]{3,6}/i.test(css), 'the handles take their colours from the tokens');

console.log(`${pass} passed, ${fail} failed`);
for (const f of fails) console.log('FAIL: ' + f);
process.exit(fail ? 1 : 0);
