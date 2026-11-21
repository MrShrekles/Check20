/* Undo and redo, without a browser.
 *
 *   node tests/undo.test.mjs
 *
 * The history is plain data on `ui` and the actions are plain data in it, so
 * all of it can be built, applied and looked at here: moves of every kind of
 * item, a group, deletions put back in their place in the drawing order,
 * creations, the map's placement, the fifty-action ceiling, and the rule that
 * one scene's history never replays onto another. */

import {
  UNDO_LIMIT, makeHistory, clearHistory, pushAction, canUndo, canRedo, undo, redo,
  positionsOf, moveAction, createAction, removeAction, imageAction, sameMap, applyAction,
} from '../scripts/undo.js';
import { moveItem, itemIsSane } from '../scripts/geometry.js';
import { ui } from '../scripts/state.js';
import { historyFor, HISTORY_KEYS, HOTKEYS, toolFor, windowFor } from '../scripts/keymap.js';
import { readFileSync } from 'node:fs';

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

/* A small map with one of everything that can be moved. */
function board() {
  return [
    { id: 'i1', layerId: 'L', kind: 'token', x: 25, y: 25, size: 1, name: 'Ash' },
    { id: 'i2', layerId: 'L', kind: 'lamp', x: 75, y: 25 },
    { id: 'i3', layerId: 'D', kind: 'stroke', x: 0, y: 0, pts: [[0, 0], [10, 5], [20, 0]], color: '#fff', width: 2 },
    { id: 'i4', layerId: 'D', kind: 'line', x: 0, y: 100, x2: 50, y2: 150 },
    { id: 'i5', layerId: 'D', kind: 'shape', x: 200, y: 200, w: 40, h: 30 },
    { id: 'i6', layerId: 'D', kind: 'text', x: 300, y: 50, text: 'Inn', size: 16 },
  ];
}

const S = 'scene-1';
const find = (items, id) => items.find(i => i.id === id);
const ids = items => items.map(i => i.id);

/* ---- the history lives on ui, and is not saved ---- */
{
  ok(ui.undo && Array.isArray(ui.undo.done) && Array.isArray(ui.undo.undone),
    'ui carries a history, ready to use');
  is(UNDO_LIMIT, 50, 'fifty actions');
  const h = makeHistory();
  ok(!canUndo(h, S) && !canRedo(h, S), 'a new history has nothing either way');
  is(undo(h, [], S), null, 'undo with nothing to undo is a quiet null');
  is(redo(h, [], S), null, 'and so is redo');
  ok(!pushAction(h, null, S), 'a drag that went nowhere is not an action');
  ok(!canUndo(h, S), 'and costs nothing');
}

/* ---- one drag is one action, for every kind ---- */
{
  const items = board();
  const h = makeHistory();
  for (const it of items) {
    const before = positionsOf([it]);
    moveItem(it, it.x + 50, it.y + 50);
    moveItem(it, it.x + 30, it.y - 10);      // many pointermoves, one drag
    pushAction(h, moveAction(before, items), S);
  }
  is(h.done.length, 6, 'six drags, six actions');

  const moved = JSON.parse(JSON.stringify(items));
  for (let i = 0; i < 6; i++) undo(h, items, S);
  is(items, board(), 'undoing all six puts every kind back exactly');
  ok(items.every(itemIsSane), 'and every item still has real coordinates');
  is(find(items, 'i3').pts, [[0, 0], [10, 5], [20, 0]], 'a stroke\'s points went back with its anchor');
  is([find(items, 'i4').x2, find(items, 'i4').y2], [50, 150], 'and a line\'s far end with its near one');

  for (let i = 0; i < 6; i++) redo(h, items, S);
  is(items, moved, 'redoing all six moves them all again');
}

/* ---- a group drag is one action ---- */
{
  const items = board();
  const h = makeHistory();
  const group = [find(items, 'i1'), find(items, 'i2'), find(items, 'i5')];
  const before = positionsOf(group);
  for (const it of group) moveItem(it, it.x + 100, it.y);
  pushAction(h, moveAction(before, items), S);
  is(h.done.length, 1, 'three things dragged together are one action');
  const r = undo(h, items, S);
  is(items, board(), 'and one undo puts all three back');
  ok(r.changed && r.light, 'a token and a lamp moved, so the light has to be worked out again');

  // A drag that only moved drawings leaves the light alone.
  const s = find(items, 'i5');
  const b2 = positionsOf([s]);
  moveItem(s, 0, 0);
  pushAction(h, moveAction(b2, items), S);
  const r2 = undo(h, items, S);
  ok(r2.changed && !r2.light, 'moving a shape does not relight the map');

  // Picking something up and putting it down where it was is not an action.
  is(moveAction(positionsOf(group), items), null, 'a click is not a move');
}

/* ---- deleting, and putting back in the same place ---- */
{
  const items = board();
  const h = makeHistory();
  // Delete two from the middle and the end, the way the Delete key does.
  const gone = [find(items, 'i2'), find(items, 'i6'), find(items, 'i4')];
  pushAction(h, removeAction(items, gone), S);
  for (const it of gone) items.splice(items.indexOf(it), 1);
  is(ids(items), ['i1', 'i3', 'i5'], 'three deleted');

  const r = undo(h, items, S);
  is(items, board(), 'undo puts each back at its own index, so the drawing order is unchanged');
  ok(r.light, 'a lamp came back, so the light changes');

  const r2 = redo(h, items, S);
  is(ids(items), ['i1', 'i3', 'i5'], 'redo deletes them again');
  is(r2.removed.sort(), ['i2', 'i4', 'i6'], 'and says which, so a selection can let go of them');

  /* The eraser's one item, deleted from the front, then something else
     added before undoing: it goes back to the front, not the end. */
  const e = makeHistory();
  const list = board();
  pushAction(e, removeAction(list, [list[0]]), S);
  list.splice(0, 1);
  undo(e, list, S);
  is(list[0].id, 'i1', 'an erased token goes back to the bottom of the order it was at');

  // A restored item is a copy, not the object a stale selection still holds.
  const held = find(board(), 'i1');
  ok(find(list, 'i1') !== held, 'what comes back is its own object');
}

/* ---- creating ---- */
{
  const items = board();
  const h = makeHistory();
  const tok = { id: 'i7', layerId: 'L', kind: 'token', x: 125, y: 125, size: 1, name: 'Token 2' };
  items.push(tok);
  pushAction(h, createAction(items, [tok]), S);

  const r = undo(h, items, S);
  ok(!find(items, 'i7'), 'undoing a new token takes it off');
  is(r.removed, ['i7'], 'and names it');
  ok(r.light, 'a token leaving changes the light');

  /* Edited in its card after it was placed, then undone and redone: it comes
     back as it was when it went, not as it was first made. */
  redo(h, items, S);
  find(items, 'i7').name = 'Brother Vael';
  undo(h, items, S);
  redo(h, items, S);
  is(find(items, 'i7').name, 'Brother Vael', 'redo brings back the token as it was when it left');
  is(items.length, 7, 'and only one of it');

  // A drawing created, then moved, then both undone, then both redone.
  const d = makeHistory();
  const list = board();
  const pen = { id: 'i8', layerId: 'D', kind: 'stroke', x: 5, y: 5, pts: [[5, 5], [15, 25]] };
  list.push(pen);
  pushAction(d, createAction(list, [pen]), S);
  const b = positionsOf([pen]);
  moveItem(pen, 105, 5);
  pushAction(d, moveAction(b, list), S);
  undo(d, list, S); undo(d, list, S);
  is(list, board(), 'a stroke drawn and dragged, both undone, is as if it never was');
  redo(d, list, S); redo(d, list, S);
  is(find(list, 'i8').pts, [[105, 5], [115, 25]], 'and both redone puts it where it was dragged');

  // Redo never doubles something that is somehow already there.
  const x = makeHistory();
  const l2 = board();
  const t = { id: 'i9', kind: 'token', x: 0, y: 0 };
  l2.push(t);
  pushAction(x, createAction(l2, [t]), S);
  undo(x, l2, S);
  l2.push({ id: 'i9', kind: 'token', x: 0, y: 0 });
  redo(x, l2, S);
  is(l2.filter(i => i.id === 'i9').length, 1, 'an id already on the map is not added twice');
}

/* ---- the map's placement ---- */
{
  const a = { src: 'local', key: 'k1', w: 800, h: 600, x: 0, y: 0, scale: 1 };
  const b = { ...a, x: 40, y: -20, scale: .5 };
  const h = makeHistory();
  pushAction(h, imageAction(a, b), S);
  const r = undo(h, [], S);
  is(r.image, a, 'undo gives the placement before');
  is(redo(h, [], S).image, b, 'redo the one after');
  ok(r.image !== a, 'as a copy, so nothing outside can change the history');

  is(imageAction(a, { ...a }), null, 'a map put down where it was is not an action');
  is(imageAction(null, a), null, 'a map arriving is not undoable here');
  is(imageAction(a, null), null, 'nor is one taken off — its bytes are gone');

  ok(sameMap(a, b), 'the same map, wherever it sits');
  ok(!sameMap(a, { ...a, key: 'k2' }), 'a different map in the store is not the same one');
  ok(!sameMap(a, { src: 'room', mapId: 'k1' }), 'nor the same key from somewhere else');
  ok(!sameMap(a, null), 'nor no map at all');
}

/* ---- the buffer ---- */
{
  const items = board();
  const tok = find(items, 'i1');
  const h = makeHistory();
  for (let i = 0; i < 60; i++) {
    const b = positionsOf([tok]);
    moveItem(tok, tok.x + 1, tok.y);
    pushAction(h, moveAction(b, items), S);
  }
  is(h.done.length, 50, 'sixty moves keep the last fifty');
  while (canUndo(h, S)) undo(h, items, S);
  is(tok.x, 25 + 10, 'so undoing everything goes back fifty, not sixty');

  // Doing something new throws away what had been undone.
  redo(h, items, S);
  ok(canRedo(h, S), 'there is more to redo');
  const b = positionsOf([tok]);
  moveItem(tok, 0, 0);
  pushAction(h, moveAction(b, items), S);
  ok(!canRedo(h, S), 'a new action clears redo');

  clearHistory(h);
  ok(!canUndo(h, S) && !canRedo(h, S), 'clearing forgets both sides');
}

/* ---- per scene ---- */
{
  const items = board();
  const tok = find(items, 'i1');
  const h = makeHistory();
  const b = positionsOf([tok]);
  moveItem(tok, 500, 500);
  pushAction(h, moveAction(b, items), 'scene-1');
  ok(canUndo(h, 'scene-1'), 'scene one can undo its move');
  ok(!canUndo(h, 'scene-2'), 'scene two cannot');

  /* Asked to undo on another scene — a switch the history was not told about,
     or a table loaded over the top — it forgets, and touches nothing. */
  const other = board();
  is(undo(h, other, 'scene-2'), null, 'undo on another scene does nothing');
  is(other, board(), 'and leaves that scene\'s items alone');
  ok(!canUndo(h, 'scene-1'), 'and the old scene\'s history is gone, not waiting');

  // Recording on a new scene starts it afresh.
  pushAction(h, moveAction(positionsOf([tok]), items), 'scene-1');
  const b2 = positionsOf([find(other, 'i2')]);
  moveItem(find(other, 'i2'), 0, 0);
  pushAction(h, moveAction(b2, other), 'scene-2');
  is(h.done.length, 1, 'a new scene\'s first action is the only one in it');
}

/* ---- an action whose items have gone ----

   Something this history never saw — a card's Delete button, a board from
   the room — can take an item away. Undoing its move afterwards must not
   invent it, and must not throw. */
{
  const items = board();
  const h = makeHistory();
  const b = positionsOf([find(items, 'i5')]);
  moveItem(find(items, 'i5'), 0, 0);
  pushAction(h, moveAction(b, items), S);
  items.splice(4, 1);
  const r = undo(h, items, S);
  ok(r && !r.changed, 'undoing a move of something gone changes nothing');
  is(items.length, 5, 'and brings nothing back');
}

/* ---- the keys ---- */
{
  const k = (key, mods = {}) => historyFor({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...mods });
  is(k('z', { ctrlKey: true }), 'undo', 'Ctrl+Z undoes');
  is(k('z', { metaKey: true }), 'undo', 'and Cmd+Z, on a Mac');
  is(k('Z', { ctrlKey: true, shiftKey: true }), 'redo', 'Ctrl+Shift+Z redoes');
  is(k('y', { ctrlKey: true }), 'redo', 'and so does Ctrl+Y');
  is(k('z'), undefined, 'Z on its own is not undo');
  is(k('z', { ctrlKey: true, altKey: true }), undefined, 'nor is Ctrl+Alt+Z');
  is(k('Y', { ctrlKey: true, shiftKey: true }), undefined, 'nor Ctrl+Shift+Y');
  ok(!toolFor('z') && !windowFor('z'), 'Z is no tool and no window, so a bare Z does nothing at all');
  ok(Object.values(HISTORY_KEYS).every(v => v === 'undo' || v === 'redo'), 'every history key is undo or redo');
  const rows = HOTKEYS.flatMap(([, r]) => r.map(x => x[0]));
  ok(rows.some(r => /Ctrl \+ Z/.test(r)), 'the reference lists undo');
  ok(rows.some(r => /Ctrl \+ Y/.test(r)), 'and redo');
}

/* ---- a drag the browser cancels (R15) ----
   pointercancel (a touch turned into a scroll, focus lost mid-drag) ends the
   drag like a release: a move, a map resize or a wall run already on the map
   is recorded, and the drag closes so Ctrl+Z works again. Wiring, so read
   from the source. */
{
  const src = readFileSync(new URL('../scripts/tools.js', import.meta.url), 'utf8');
  ok(/addEventListener\('pointercancel', e => endDrag\(e, true\)\)/.test(src), 'a cancelled drag ends through the same code as a release');
  ok(/addEventListener\('pointerup', e => endDrag\(e\)\)/.test(src), 'a release ends the drag');
  const keepSet = (src.match(/KEEP_ON_CANCEL = new Set\(\[([^\]]*)\]/) || [])[1] || '';
  for (const m of ['move', 'imgscale', 'wall']) ok(keepSet.includes(`'${m}'`), `a cancelled ${m} drag keeps its undo`);
  for (const m of ['room', 'pencil', 'drawshape', 'marquee']) ok(!keepSet.includes(`'${m}'`), `a cancelled ${m} drag is only a preview, dropped`);
  ok(/addEventListener\('pointercancel', \(\) => publishSoon\(\)\)/.test(src), 'a cancelled drag is sent to the room too');
}

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
