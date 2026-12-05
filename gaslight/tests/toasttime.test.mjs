/* Toast timing, and the small wiring of the 2026-12-05 player feedback.
 *
 *   node tests/toasttime.test.mjs
 */

import { readFileSync } from 'node:fs';
import { toastMs, TOAST_MAX_MS } from '../../scripts/check20/toasttime.js';

let pass = 0, fail = 0;
const fails = [];
const ok = (cond, what) => { if (cond) pass++; else { fail++; fails.push(what); } };
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

ok(toastMs('Room code copied') >= 2500, 'a short toast stays at least 2.5 s');
ok(toastMs('Room code copied') < toastMs('Invite link copied. Paste it in Discord and send it to everyone at the table'), 'a longer line stays longer');
ok(toastMs('word '.repeat(200)) === TOAST_MAX_MS, 'never past 8 s');
ok(TOAST_MAX_MS === 8000, 'the cap is 8 s');
ok(toastMs('') === 2500 && toastMs(null) === 2500 && toastMs(undefined) === 2500, 'empty text still gets the base time');

ok(read('gaslight/scripts/dom.js').includes('toastMs('), 'toast() times itself by length');
ok(read('gaslight/scripts/tabs.js').includes('scrollHeight'), 'switching to chat lands on the newest message');
ok(read('gaslight/table.html').includes('for="fillStrength"'), 'the fill slider has a label');

if (fail) { console.log(fails.join('\n')); }
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
