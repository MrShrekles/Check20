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
import { state, makeDefaultLayers } from '../scripts/state.js';
import { pickStack, pick, itemFree, lockReason, lockedItemAt } from '../scripts/hittest.js';
import { restackItem, canRestack } from '../scripts/undo.js';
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
  for (const sel of ['.gwin', '.pop', '.tokencard', '.minioncards', '.tokenedit', '.sheetwin', '.hotkeycard']) {
    ok(hides.includes(`body.target-picking ${sel}`), `the pick hides ${sel}`);
  }
  ok(/visibility:\s*hidden/.test(hides) && !/display:\s*none/.test(hides),
    'hidden by visibility, so nothing moves and it comes back where it was');
  const dimRule = stage.slice(stage.indexOf('body.target-picking .topbar'));
  const dims = dimRule.slice(0, dimRule.indexOf('}'));
  for (const sel of ['.topbar', '.toolrail', '.side', '.quickbar']) {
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

  ok(narratorOnlyHTML(it, true).includes('data-narrator-only'), 'the Narrator gets the switch');
  ok(narratorOnlyHTML(it, true).includes('aria-pressed="false"'), 'off on a shared token');
  ok(narratorOnlyHTML({ ...it, narrator: true }, true).includes('aria-pressed="true"'), 'on for a Narrator-only one');
  is(narratorOnlyHTML(it, false), '', 'a player, or Player view: no box');
  is(narratorOnlyHTML({ ...it, playerUid: 'u1' }, true), '', "a Companion player's token always reaches them: no box");
  ok(narratorOnlyHTML(it, true).includes('Narrator only'), 'it says what it is');

  // The wiring: each click flips the flag and calls back once.
  let handler = null, calls = 0;
  const attrs = { 'aria-pressed': 'false' };
  const box = {
    getAttribute: k => attrs[k], setAttribute: (k, v) => { attrs[k] = v; },
    addEventListener: (ev, fn) => { if (ev === 'click') handler = fn; },
  };
  const card = { querySelector: s => (s === '[data-narrator-only]' ? box : null) };
  const tok = { id: 'u', kind: 'token' };
  wireNarratorOnly(card, tok, () => calls++);
  handler();
  ok(tok.narrator === true && calls === 1 && attrs['aria-pressed'] === 'true',
    'clicked on the card: Narrator only, the eye shuts, and the card relights and publishes');
  attrs['aria-pressed'] = 'false'; tok.narrator = true; handler();
  is(calls, 1, 'a click that lands on the value it already has does not publish again');
  handler();
  ok(!tok.narrator && calls === 2, 'clicked again: shared again');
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

/* ==== 4b. what a locked item means to the hand ==== */
{
  state.layers = makeDefaultLayers();
  state.grid = { show: true, size: 50, ink: '', weight: 1, type: 'square' };
  state.cam = { x: 0, y: 0, z: 1 };
  state.playerView = false;
  const rect = { id: 'r', kind: 'shape', x: 0, y: 0, w: 100, h: 100, layerId: 'g-fixtures' };
  const tok = { id: 't', kind: 'token', x: 50, y: 50, size: 1, layerId: 'g-tokens' };
  state.items = [rect, tok];

  is(pickStack(50, 50).map(i => i.id), ['t', 'r'], 'unlocked: the token, then the shape under it');
  rect.locked = true;
  is(pickStack(50, 50).map(i => i.id), ['t'], 'a locked shape is passed over by the hand');
  is(pickStack(50, 50, { locked: true }).map(i => i.id), ['t', 'r'], 'and still found when locked ones are asked for (ruler, hover, pick)');
  is(pick(50, 50)?.id, 't', 'the hover still reads the top one');
  ok(!itemFree(rect) && itemFree(tok), 'not free: the marquee and Ctrl+A leave it out');
  is(lockReason(rect), 'That is locked. Open it and press Unlock to move or erase it.', 'the eraser and the arrows say why');
  is(lockReason(tok), '', 'nothing to say about a free one');
  is(lockedItemAt(10, 10)?.id, 'r', 'a click beside the token, on the locked shape, finds it to open');
  is(lockedItemAt(500, 500), null, 'and empty floor finds nothing');

  tok.locked = true;
  is(pickStack(50, 50), [], 'a locked token cannot be picked up either');
  is(lockedItemAt(50, 50)?.id, 't', 'the click reaches the locked token first, as tokens come first');
  delete tok.locked;

  // A locked group says so first: unlocking the item would not free it.
  state.layers.find(L => L.id === 'g-fixtures').locked = true;
  ok(lockReason(rect).includes('is locked. Unlock it in Layers.'), 'the group lock is named before the item lock');
  is(lockedItemAt(10, 10), null, 'a locked item in a locked group is the group\'s to explain');
  state.layers.find(L => L.id === 'g-fixtures').locked = false;
  delete rect.locked;
  ok(itemFree(rect), 'unlocked: free again');

  // Narrator only still decides what a player sees, locked or not.
  rect.locked = true; rect.narrator = true;
  state.playerView = true;
  is(lockedItemAt(10, 10), null, 'Player view: a Narrator-only locked item is not there to open');
  state.playerView = false;
  delete rect.narrator; delete rect.locked;
}

/* ==== 4c. To back and To front from the Style panel ==== */
{
  const a = { id: 'a', kind: 'shape', layerId: 'g-fixtures' };
  const t1 = { id: 't1', kind: 'token', layerId: 'g-tokens' };
  const b = { id: 'b', kind: 'line', layerId: 'g-fixtures' };
  const t2 = { id: 't2', kind: 'token', layerId: 'g-tokens' };
  const c = { id: 'c', kind: 'text', layerId: 'g-fixtures' };
  const items = [a, t1, b, t2, c];
  ok(canRestack(items, b, 'back') && canRestack(items, b, 'front'), 'a line between two drawings can go either way');
  const act = restackItem(items, c, 'back');
  is(items.map(i => i.id), ['c', 'a', 't1', 'b', 't2'], 'text to the back: under the shape, tokens keep their places');
  is(act, { type: 'order', id: 'c', from: 4, to: 0 }, 'the same undoable order action the Map window records');
  restackItem(items, t1, 'front');
  is(items.filter(i => i.kind === 'token').map(i => i.id), ['t2', 't1'], 'a token goes to the front of the tokens only');
  ok(!canRestack(items, t1, 'front'), 'already at the front: To front is greyed');
  ok(!canRestack([a], a, 'back') && !canRestack([a], a, 'front'), 'alone in its group: no Stack row');

  const props = read('gaslight/scripts/props.js');
  ok(props.includes("const act = restackItem(state.items, popItem, where);") && props.includes('remember(act);'),
    'the panel restacks through the shared helper and remembers it');
  ok(/popLock'\)\.onclick[\s\S]*?setItemLocked\(it, !itemLocked\(it\)\)/.test(props), 'the panel locks and unlocks');
  ok(/show\(\$\('popOrderRow'\), !isPlayerMode\(\)/.test(props) && /show\(\$\('popLockRow'\), !isPlayerMode\(\)\)/.test(props),
    'both rows are the Narrator\'s only');
  const tools = read('gaslight/scripts/tools.js');
  ok(tools.includes('const why = it && lockReason(it);'), 'the eraser refuses a locked item, and says why');
  ok(tools.includes('if (!L || L.locked || itemLocked(it)) return false;'), 'the arrow keys leave a locked item where it is');
  ok(tools.includes('cardsQuiet();') && read('gaslight/scripts/cardfade.js').includes('QUIET_MS = 3000')
    && /body\.cards-quiet \.tokencard[^{]*\{[^}]*opacity:\s*0/.test(read('gaslight/styles/stage.css')), 'an arrow-key move hides the token cards for three seconds and they fade back');
  ok(tools.includes('ui.sel.group.filter(i => !itemLocked(i))') && tools.includes('ui.sel.item && !itemLocked(ui.sel.item)'),
    'the Delete key leaves a locked item');
  ok(/const held = lockedItemAt\(drag\.x0, drag\.y0\);\s*if \(held\) \{[^}]*openCardFor\(held\)/.test(tools),
    'a click on a locked item opens its card or panel, where Unlock is');
  const html = read('gaslight/table.html');
  for (const id of ['popOrderRow', 'popToBack', 'popToFront', 'popLockRow', 'popLock', 'popLockHint']) {
    ok(html.includes(`id="${id}"`), `the panel has #${id}`);
  }
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
