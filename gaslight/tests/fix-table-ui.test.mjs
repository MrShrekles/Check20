/* fix-table-ui: the table fixes found by hand on 2026-11-12.
 *
 *   node tests/fix-table-ui.test.mjs
 *
 * 1. The Keys button and the quick bar share the bottom edge without
 *    covering each other (stage.css).
 * 2. While a target pick is open the map is the focus: a class on the page
 *    hides the windows over it and dims the edges (targeting.js pickFocus).
 * 3. The Narrator-only box is on the token cards too (itemflags.js).
 * 4. To back / To front for any item in the Style panel, and a per-item lock
 *    (itemflags.js, hittest.js).
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  setNarratorOnly, narratorOnlyHTML, wireNarratorOnly, setItemLocked, itemLocked,
} from '../scripts/itemflags.js';
import {
  pickFocus, PICK_CLASS, startTargetPick, cancelTargetPick, targetPicking,
} from '../scripts/targeting.js';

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

const here = dirname(fileURLToPath(import.meta.url));
const read = p => readFileSync(join(here, '..', '..', p), 'utf8');

/* A classList that remembers, for a page this test does not have. */
function fakeRoot() {
  const set = new Set();
  return {
    classList: {
      toggle(c, on) { if (on) set.add(c); else set.delete(c); return on; },
      contains: c => set.has(c),
    },
  };
}

/* ==== 1. Keys and the quick bar ==== */
{
  const stage = read('gaslight/styles/stage.css');
  ok(/\.stage\s*\{\s*--keys-w:\s*calc\([^)]*var\(--fs\)\)/.test(stage), 'the Keys button has one width, scaled with the text');
  ok(/\.keysbtn\s*\{\s*width:\s*var\(--keys-w\)/.test(stage), 'the button is that wide');
  ok(/\.stage > \.quickbar\s*\{\s*left:\s*calc\(10px \+ var\(--keys-w\) \+ var\(--space-2\)\)/.test(stage),
    'the quick bar starts past it: 10px in, the button, a gap');
  ok(/\.keysbtn\s*\{\s*position: absolute;\s*left: 10px;\s*bottom: 10px/.test(stage), 'the button still sits 10px in from the corner');
  const pins = read('styles/sheet/pins.css');
  ok(/\.quickbar\s*\{[^}]*bottom: 10px/.test(pins), 'and the bar on the same bottom edge, so the left is what keeps them apart');
}

/* ==== 2. the map is the focus while picking ==== */
{
  const r = fakeRoot();
  is(PICK_CLASS, 'target-picking', 'the class the stylesheet keys on');
  ok(pickFocus(true, r), 'a root with a class list takes the class');
  ok(r.classList.contains(PICK_CLASS), 'on');
  pickFocus(false, r);
  ok(!r.classList.contains(PICK_CLASS), 'and off');
  ok(!pickFocus(true, null), 'no page: nothing to do, and no throw');

  // The pick itself puts it on and takes it off, on every way out.
  const body = fakeRoot();
  globalThis.document = { body, getElementById: () => null, querySelector: () => null };
  try { startTargetPick(() => {}, () => {}); } catch { /* the toast wants a page */ }
  ok(targetPicking() && body.classList.contains(PICK_CLASS), 'a pick opens: the focus class is on');
  cancelTargetPick();
  ok(!body.classList.contains(PICK_CLASS), 'Escape or cancel: off again');
  try { startTargetPick(() => {}, () => {}); } catch { /* as above */ }
  try { startTargetPick(() => {}, () => {}); } catch { /* a new pick replaces the old */ }
  ok(body.classList.contains(PICK_CLASS), 'a pick replacing a pick keeps it on');
  cancelTargetPick();
  ok(!body.classList.contains(PICK_CLASS), 'and the last cancel takes it off');
  delete globalThis.document;

  const stage = read('gaslight/styles/stage.css');
  const hideRule = stage.slice(stage.indexOf('body.target-picking .gwin'));
  const hides = hideRule.slice(0, hideRule.indexOf('}'));
  for (const sel of ['.gwin', '.pop', '.tokencard', '.minioncards', '.tokenedit', '.edgepanel', '.hotkeycard']) {
    ok(hides.includes(`body.target-picking ${sel}`), `the pick hides ${sel}`);
  }
  ok(/visibility:\s*hidden/.test(hides) && !/display:\s*none/.test(hides),
    'hidden by visibility, so nothing moves and it comes back where it was');
  const dimRule = stage.slice(stage.indexOf('body.target-picking .topbar'));
  const dims = dimRule.slice(0, dimRule.indexOf('}'));
  for (const sel of ['.topbar', '.toolrail', '.side', '.quickbar', '.edgetabs']) {
    ok(dims.includes(`body.target-picking ${sel}`), `the pick dims ${sel}`);
  }
  ok(/pointer-events:\s*none/.test(dims), 'the dimmed edges take no clicks while the pick is open');
  ok(!hides.includes('.toast') && !dims.includes('.toast'), 'the toast saying how to cancel stays');
  ok(!hides.includes('.traymodal'), "the tray is the pick's own to hide and bring back");

  const tg = read('gaslight/scripts/targeting.js');
  ok(/function end\(\) \{[^}]*pickFocus\(false\)/.test(tg), 'every end of a pick (pick, Escape, cancel) goes through end()');
}

/* ==== 3. Narrator only on the token cards ==== */
{
  const it = { id: 't', kind: 'token' };
  ok(setNarratorOnly(it, true), 'ticking it changes it');
  is(it.narrator, true, 'the same flag the Style panel sets');
  ok(!setNarratorOnly(it, true), 'ticking it again changes nothing');
  ok(setNarratorOnly(it, false), 'unticking changes it');
  ok(!('narrator' in it), 'and leaves no flag behind');
  ok(!setNarratorOnly(null, true), 'no item: nothing');

  ok(narratorOnlyHTML(it, true).includes('data-narrator-only'), 'the Narrator gets the box');
  ok(!narratorOnlyHTML(it, true).includes('checked'), 'unticked on a shared token');
  ok(narratorOnlyHTML({ ...it, narrator: true }, true).includes(' checked'), 'ticked on a Narrator-only one');
  is(narratorOnlyHTML(it, false), '', 'a player, or Player view: no box');
  is(narratorOnlyHTML({ ...it, playerUid: 'u1' }, true), '', "a Companion player's token always reaches them: no box");
  ok(narratorOnlyHTML(it, true).includes('Narrator only'), 'it says what it is');

  // The wiring: a change event sets the flag and calls back once.
  let handler = null, calls = 0;
  const box = { checked: false, addEventListener: (ev, fn) => { if (ev === 'change') handler = fn; } };
  const card = { querySelector: s => (s === '[data-narrator-only]' ? box : null) };
  const tok = { id: 'u', kind: 'token' };
  wireNarratorOnly(card, tok, () => calls++);
  box.checked = true; handler();
  ok(tok.narrator === true && calls === 1, 'ticked on the card: Narrator only, and the card relights and publishes');
  handler();
  is(calls, 1, 'a change to the same value does not publish again');
  box.checked = false; handler();
  ok(!tok.narrator && calls === 2, 'unticked: shared again');
  wireNarratorOnly({ querySelector: () => null }, tok, () => calls++);
  is(calls, 2, "a card with no box (a player's) wires nothing");

  for (const f of ['tokencard', 'monstercard', 'statcard']) {
    const src = read(`gaslight/scripts/${f}.js`);
    ok(src.includes('narratorOnlyHTML(it,') && src.includes('wireNarratorOnly(card, it, narratorOnlyChanged)'),
      `${f}.js draws and wires the box`);
  }
  const tc = read('gaslight/scripts/tokencard.js');
  ok(tc.includes('narratorOnlyHTML(it, !asPlayer)'), 'the character card offers it only to the Narrator outside Player view');
  const sc = read('gaslight/scripts/statcard.js');
  ok(sc.includes('narratorOnlyHTML(it, !asPlayer)'), 'and the plain token card the same');
  const props = read('gaslight/scripts/props.js');
  ok(/export function narratorOnlyChanged\(\) \{\s*computeLight\(\); publishSoon\(\);/.test(props),
    'one after-step for the panel and the cards: relight, then publish');
  ok(props.includes('if (setNarratorOnly(it, el.checked)) narratorOnlyChanged();'), 'the Style panel uses the same two');
}

/* ==== 4a. the lock flag ==== */
{
  const it = { id: 's', kind: 'shape' };
  ok(!itemLocked(it), 'not locked to start');
  ok(setItemLocked(it, true) && itemLocked(it), 'locked');
  ok(!setItemLocked(it, true), 'locking twice changes nothing');
  ok(setItemLocked(it, false) && !('locked' in it), 'unlocked, no flag left');
  ok(!itemLocked({ locked: 'yes' }), 'only true counts');
  ok(!setItemLocked(null, true), 'no item: nothing');
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
