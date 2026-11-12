/* B14a, Leftovers on the map: To back and To front for an image, and undo
 * for rooms, doors and tokens placed from a panel.
 *
 *   node tests/b14a-map-items.test.mjs
 *
 * undo.js, lighting.js and placement.js reach no DOM, so the drawing order,
 * the rooms-and-doors snapshot, a whole add-cut-door-undo-redo run on the
 * real room functions, and a token dropped from a panel are all checked here.
 */

import { state, ui, groupOf, DEFAULT_LIGHT } from '../scripts/state.js';
import {
  makeHistory, pushAction, undo, redo, canUndo, applyAction, imagesIn,
  restackItem, canRestack, lightSnapshot, sameLight, lightAction, putLight,
  createAction, removeAction,
} from '../scripts/undo.js';
import { addRoomRect, cutRoomRect, edgeKey, invalidateRooms, roomCells } from '../scripts/lighting.js';
import { dropToken, bringToCentre } from '../scripts/placement.js';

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

const ids = list => list.map(i => i.id);

/* Two maps and a rug-prop among the other groups, interleaved the way a real
   table ends up: tokens and fixtures land between images as they are made. */
function board() {
  return [
    { id: 'm1', kind: 'image', x: 0, y: 0, w: 100, h: 100, scale: 1 },
    { id: 't1', kind: 'token', x: 25, y: 25, size: 1 },
    { id: 'p1', kind: 'image', prop: true, x: 0, y: 0, w: 10, h: 10, scale: 1 },
    { id: 'm2', kind: 'image', x: 50, y: 0, w: 100, h: 100, scale: 1 },
    { id: 'l1', kind: 'lamp', x: 75, y: 25 },
    { id: 'm3', kind: 'image', x: 0, y: 50, w: 100, h: 100, scale: 1 },
    { id: 's1', kind: 'stroke', x: 0, y: 0, pts: [[0, 0], [10, 5]] },
  ];
}

/* The order of one group, as it is drawn: bottom first. */
const groupIds = (items, g) => items.filter(i => groupOf(i) === g).map(i => i.id);

/* ==== 1. To back and To front ==== */
{
  const items = board();
  const m3 = items.find(i => i.id === 'm3');
  is(groupIds(items, 'map'), ['m1', 'm2', 'm3'], 'three maps, m3 on top');

  ok(canRestack(items, m3, 'back'), 'm3 has maps under it');
  ok(!canRestack(items, m3, 'front'), 'm3 is already on top of its group');
  is(restackItem(items, m3, 'front'), null, 'To front on the top one does nothing, and records nothing');

  const a = restackItem(items, m3, 'back');
  is(a, { type: 'order', id: 'm3', from: 5, to: 0 }, 'To back: an order action, from where it was to where it went');
  is(groupIds(items, 'map'), ['m3', 'm1', 'm2'], 'm3 is now under both other maps');
  is(groupIds(items, 'token'), ['t1'], 'tokens untouched');
  is(groupIds(items, 'draw'), ['p1', 'l1', 's1'], 'fixtures in the same order as before');
  is(items.length, 7, 'nothing doubled or lost');
  ok(!canRestack(items, m3, 'back'), 'and it is at the back now');

  const r = applyAction(a, items, true);
  ok(r.changed && r.maps, 'undoing it changed the maps');
  is(ids(items), ids(board()), 'undo puts the whole list back exactly');
  applyAction(a, items, false);
  is(groupIds(items, 'map'), ['m3', 'm1', 'm2'], 'redo sends it to the back again');
}

{
  const items = board();
  const m1 = items[0];
  const a = restackItem(items, m1, 'front');
  is(a, { type: 'order', id: 'm1', from: 0, to: 5 }, 'To front: just after the last map');
  is(groupIds(items, 'map'), ['m2', 'm3', 'm1'], 'm1 now over the others');
  is(ids(items).slice(-1), ['s1'], 'a fixture after the last map stays after it');
  applyAction(a, items, true);
  is(ids(items), ids(board()), 'undo restores the order');
}

{
  // A prop restacks among the Fixtures, never among the maps.
  const items = board();
  const p1 = items.find(i => i.id === 'p1');
  ok(!canRestack(items, p1, 'back'), 'the prop is the first fixture: nothing behind it');
  ok(canRestack(items, p1, 'front'), 'the lamp and stroke are in front of it');
  restackItem(items, p1, 'front');
  is(groupIds(items, 'draw'), ['l1', 's1', 'p1'], 'To front puts the prop over the lamp and the stroke');
  is(groupIds(items, 'map'), ['m1', 'm2', 'm3'], 'and leaves the maps alone');

  const lone = [{ id: 'x', kind: 'image', x: 0, y: 0, w: 1, h: 1 }, { id: 't', kind: 'token', x: 0, y: 0 }];
  ok(!canRestack(lone, lone[0], 'back') && !canRestack(lone, lone[0], 'front'), 'a lone map has nowhere to go');
  is(restackItem(lone, lone[0], 'back'), null, 'and To back records nothing');
  is(restackItem(lone, { id: 'gone', kind: 'image' }, 'back'), null, 'an item not on the list: nothing');
  ok(!canRestack(null, lone[0], 'back'), 'no list: no restack');
}

{
  // Applied by id: a board arriving swaps the objects, and the order still lands.
  const items = board();
  const a = restackItem(items, items[5], 'back');
  const fresh = JSON.parse(JSON.stringify(items));
  applyAction(a, fresh, true);
  is(ids(fresh), ids(board()), 'undo on copies of the items finds it by id');
  const gone = fresh.filter(i => i.id !== 'm3');
  const r = applyAction(a, gone, false);
  ok(!r.changed, 'an item that has gone since is skipped, not invented');
  const short = [{ id: 'm3', kind: 'image' }, { id: 'm9', kind: 'image' }];
  applyAction({ type: 'order', id: 'm3', from: 5, to: 0 }, short, true);
  is(ids(short), ['m9', 'm3'], 'an index past the end lands at the end');
  ok(!applyAction({ type: 'order', id: 'm9', from: 0, to: 0 }, short, true).changed, 'already there: no change');
  is(imagesIn([a]), [], 'an order action holds no image for the map store to keep');
}

/* ==== 2. the rooms-and-doors snapshot ==== */
{
  const L = { enabled: true, dim: 0.5, cells: { '0,0': 'r1', '1,0': 'r1' }, doors: { '0,0,e': { open: true } }, nextRegion: 2 };
  const s = lightSnapshot(L);
  is(s, { cells: { '0,0': 'r1', '1,0': 'r1' }, walls: {}, doors: { '0,0,e': { open: true } }, nextRegion: 2 }, 'cells, drawn walls (B5), doors and nextRegion, nothing else');
  L.cells['5,5'] = 'r9'; L.doors['0,0,e'].open = false;
  ok(!('5,5' in s.cells) && s.doors['0,0,e'].open === true, 'a copy: later edits do not reach it');
  is(lightSnapshot(null), { cells: {}, walls: {}, doors: {}, nextRegion: 1 }, 'no light: empty rooms');

  const a = { cells: { '0,0': 'r1' }, doors: { k: { open: false } }, nextRegion: 2 };
  ok(sameLight(a, JSON.parse(JSON.stringify(a))), 'same rooms and doors: same');
  ok(!sameLight(a, { ...a, nextRegion: 3 }), 'a different next region id: not the same');
  ok(!sameLight(a, { ...a, cells: { '0,0': 'r2' } }), 'a cell in another room: not the same');
  ok(!sameLight(a, { ...a, cells: { '0,0': 'r1', '0,1': 'r1' } }), 'one more cell: not the same');
  ok(!sameLight(a, { ...a, doors: {} }), 'a door fewer: not the same');
  ok(!sameLight(a, { ...a, doors: { k: { open: true } } }), 'a door opened: not the same');
  ok(!sameLight(a, null), 'nothing: not the same');

  const live = { cells: { '0,0': 'r1' }, doors: {}, nextRegion: 2, enabled: false, arrival: { cells: ['1,1'] } };
  const before = lightSnapshot(live);
  is(lightAction(before, live), null, 'nothing changed: no action');
  is(lightAction(null, live), null, 'no snapshot: no action');
  live.cells['0,1'] = 'r1';
  const act = lightAction(before, live);
  is(act?.type, 'light', 'a change is a light action');
  is(Object.keys(act.after.cells).sort(), ['0,0', '0,1'], 'after holds the new cell');

  putLight(live, before);
  is(live.cells, { '0,0': 'r1' }, 'putLight writes the cells back');
  is(live.enabled, false, 'and leaves the switch alone');
  is(live.arrival, { cells: ['1,1'] }, 'and the arrival spot');

  const withDoor = { cells: {}, doors: { d1: { open: true }, d2: { open: false } }, nextRegion: 1 };
  putLight(withDoor, { cells: {}, doors: { d1: { open: false }, d3: { open: false } }, nextRegion: 1 });
  is(withDoor.doors, { d1: { open: true }, d3: { open: false } },
    'a door still there keeps its open or shut; one gone goes; one brought back comes as it was');
}

/* ==== 3. a whole run on the real room functions ==== */
{
  state.light = DEFAULT_LIGHT();
  state.items = [];
  invalidateRooms();
  const h = makeHistory();
  const scene = 's1';
  const step = fn => {
    const before = lightSnapshot(state.light);
    fn();
    return pushAction(h, lightAction(before, state.light), scene);
  };

  ok(step(() => addRoomRect(0, 0, 2, 1)), 'adding a room records an action');
  const oneRoom = lightSnapshot(state.light);
  is(Object.keys(oneRoom.cells).length, 6, 'a 3 by 2 room');
  ok(step(() => addRoomRect(3, 0, 4, 1)), 'a second room beside it');
  const door = edgeKey(2, 0, 'e');
  ok(step(() => { state.light.doors[door] = { open: false }; }), 'placing a door records an action');
  const twoRooms = lightSnapshot(state.light);
  ok(!step(() => cutRoomRect(10, 10, 12, 12)), 'a cut over bare floor records nothing');
  ok(step(() => cutRoomRect(3, 0, 4, 1)), 'cutting the second room away records an action');
  is(Object.keys(state.light.cells).length, 6, 'one room left');
  ok(door in state.light.doors, 'the door is still on the wall of the first room');

  let r = undo(h, state.items, scene, state.light);
  ok(r.changed && r.rooms && r.light, 'undo of the cut: rooms and light to redo');
  ok(sameLight(lightSnapshot(state.light), twoRooms), 'the second room is back');
  invalidateRooms();
  is(roomCells().length, 10, 'the parsed room cells follow once told');

  // Select opens the door between recorded changes: not an action of its own.
  state.light.doors[door].open = true;
  redo(h, state.items, scene, state.light);
  is(Object.keys(state.light.cells).length, 6, 'redo cuts the room again');
  is(state.light.doors[door], { open: true }, 'and the door keeps the open it was given since');
  undo(h, state.items, scene, state.light);

  undo(h, state.items, scene, state.light);
  ok(!(door in state.light.doors), 'undo the door: it is gone');
  is(Object.keys(state.light.cells).length, 10, 'and the rooms stay');
  redo(h, state.items, scene, state.light);
  is(state.light.doors[door], { open: true }, 'redo brings the door back open, as it was last left');
  undo(h, state.items, scene, state.light);
  undo(h, state.items, scene, state.light);
  ok(sameLight(lightSnapshot(state.light), oneRoom), 'undo the second room: one room, and nextRegion back too');
  undo(h, state.items, scene, state.light);
  is(state.light.cells, {}, 'undo the first room: bare floor');
  is(state.light.nextRegion, 1, 'nextRegion back to the start, so a redo makes the same ids');
  ok(!canUndo(h, scene), 'nothing left to undo');
  redo(h, state.items, scene, state.light);
  ok(sameLight(lightSnapshot(state.light), oneRoom), 'redo makes the first room again with the same id');

  // A cut that takes both sides of a door takes the door, and undo brings both.
  {
    const L = { cells: {}, doors: {}, nextRegion: 1 };
    const saved = state.light;
    state.light = L;
    addRoomRect(0, 0, 1, 0);
    L.doors[edgeKey(0, 0, 'e')] = { open: true };
    const before = lightSnapshot(L);
    cutRoomRect(0, 0, 1, 0);
    is(L.doors, {}, 'cutting the whole room drops its door');
    const act = lightAction(before, L);
    applyAction(act, [], true, L);
    is(L.doors, { '0,0,e': { open: true } }, 'undo puts the room and its door back, open as it was');
    state.light = saved;
    invalidateRooms();
  }

  const lost = applyAction({ type: 'light', before: oneRoom, after: twoRooms }, [], true, null);
  ok(!lost.changed, 'no light given: nothing touched, nothing claimed');

  // A light action pushed on another scene is not replayed here.
  const h2 = makeHistory();
  const before = lightSnapshot(state.light);
  addRoomRect(8, 8, 8, 8);
  pushAction(h2, lightAction(before, state.light), 'other');
  is(undo(h2, state.items, 's1', state.light), null, 'a history from another scene is thrown away, not applied');
  ok('8,8' in state.light.cells, 'so the room stays');
}

/* ==== 4. a token placed from a panel ==== */
// No browser: a redraw asked for is a redraw not drawn.
globalThis.requestAnimationFrame ??= () => 0;
{
  state.light = DEFAULT_LIGHT();
  state.items = [];
  state.sceneId = 'sc-panel';
  ui.undo = makeHistory();
  const it = dropToken({ name: 'Brute', color: '#884444' });
  ok(it && state.items.includes(it), 'dropToken puts it on the map');
  ok(canUndo(ui.undo, 'sc-panel'), 'and the Narrator can undo it');
  const top = ui.undo.done[ui.undo.done.length - 1];
  is(top?.type, 'create', 'as a creation');
  is(top?.entries?.[0]?.item?.name, 'Brute', 'of that token');

  // Bring it to the centre after it was dragged away: one undo puts it back.
  it.x += 500; it.y += 500;
  const from = { x: it.x, y: it.y };
  bringToCentre(it);
  const mv = ui.undo.done[ui.undo.done.length - 1];
  is(mv?.type, 'move', 'bringing a token to the centre is a move');
  undo(ui.undo, state.items, 'sc-panel', state.light);
  is({ x: it.x, y: it.y }, from, 'undo sends it back where it stood');
  undo(ui.undo, state.items, 'sc-panel', state.light);
  is(state.items.length, 0, 'undo again takes the dropped token off');
  redo(ui.undo, state.items, 'sc-panel', state.light);
  is(state.items.map(i => i.name), ['Brute'], 'redo puts it back');

  bringToCentre(state.items[0]);
  const n = ui.undo.done.length;
  bringToCentre(state.items[0]);
  is(ui.undo.done.length, n, 'brought to where it already is: no move recorded');
}

/* ==== 5. older actions still apply with the new argument ==== */
{
  const items = board();
  const gone = [items[1]];
  const rm = removeAction(items, gone);
  items.splice(1, 1);
  const r = applyAction(rm, items, true, { cells: {}, doors: {}, nextRegion: 1 });
  ok(r.changed && !r.rooms, 'a removal undone with a light passed: rooms untouched');
  is(ids(items), ids(board()), 'and the token is back in its place');
  ok(createAction(items, []) === null, 'nothing made: no creation');
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
