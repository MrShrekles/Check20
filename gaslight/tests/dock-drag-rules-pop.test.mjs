/* Player feedback 2026-12-05: a fast window drag no longer sticks, and the Rules tab pops out.
 *
 *   node tests/dock-drag-rules-pop.test.mjs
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
ok(dock.includes("window.addEventListener('pointermove', onDrag)") && dock.includes("window.addEventListener('pointerup', endDrag)")
  && !dock.includes("w.head.addEventListener('pointermove'"), 'a drag listens on the window, not on the head that moves');
ok(dock.includes('grabPointer(w, drag.id);'), 'the capture is taken again after the window moves to the stage');
ok(dock.includes("addEventListener('pointercancel', endDrag)") && dock.includes("addEventListener('blur', endDrag)")
  && dock.includes('ev.buttons === 0'), 'a cancel, a lost focus or a missed release ends the drag');
ok(dock.includes('drag.lastX'), 'a cancelled drag drops where the pointer last was');

const pane = read('gaslight/scripts/rulespane.js');
ok(pane.includes('openPopWindow(') && pane.includes("setHome(HOME_ID"), 'the Rules tab pops out through the shared second-window helper');
const pop = read('gaslight/scripts/popwin.js');
ok(pop.includes('window.open(POP_URL') && pop.includes('sheet-pop.html') && pop.includes('toastDocs.add(doc)') && pop.includes('attachGlossaryTips(doc)'),
  'the helper opens a real page and routes toasts and tips to it');
ok(read('gaslight/styles/dock.css').includes('body.rulespop'), 'the popped-out Rules page has its own layout');

console.log(`${pass} passed, ${fail} failed`);
for (const f of fails) console.log('FAIL: ' + f);
process.exit(fail ? 1 : 0);
