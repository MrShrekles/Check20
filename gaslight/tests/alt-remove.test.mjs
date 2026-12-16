/* Alt held while dragging removes instead of adding (2026-12-16, a trial).
 *
 *   node tests/alt-remove.test.mjs
 *
 * tools.js is bound to the page, so the press decision is checked on its
 * source, and the work it asks for on the real room and wall functions.
 */

import { readFileSync } from 'node:fs';
import { state, DEFAULT_LIGHT } from '../scripts/state.js';
import { addRoomRect, cutRoomRect, edgeKey, invalidateRooms } from '../scripts/lighting.js';
import { setWall } from '../scripts/walls.js';
import { lightSnapshot, lightAction, makeHistory, pushAction, undo } from '../scripts/undo.js';
import { HOTKEYS } from '../scripts/keymap.js';

let pass = 0, fail = 0;
const fails = [];
const ok = (c, what) => { if (c) pass++; else { fail++; fails.push(what); } };

const src = readFileSync(new URL('../scripts/tools.js', import.meta.url), 'utf8');

ok(/export const dragRemoves = e => !!e\?\.altKey;/.test(src), 'one place decides what Alt means');
ok(/const erase = state\.roomMode === 'cut' \|\| dragRemoves\(e\);/.test(src), 'a room drag erases on Cut or Alt');
ok(/mode: 'room', c0: c, erase/.test(src), 'the choice is kept on the drag, read once at the press');
ok(/if \(drag\.erase\) cutRoomRect/.test(src), 'release cuts when the drag erases');
ok(/kind: erase \? 'roomCut' : 'roomAdd'/.test(src), 'the preview shows a cut');
ok(/const on = dragRemoves\(e\) \? false : !state\.light\.walls\?\.\[ek\];/.test(src), 'a wall drag with Alt removes');

const rows = HOTKEYS.flatMap(([, r]) => r.map(x => x[0]));
ok(rows.some(r => /^Alt \+ drag/.test(r)), 'the key reference lists Alt + drag');
ok(/Alt \+ drag/.test(readFileSync(new URL('../docs/interface.md', import.meta.url), 'utf8')), 'and interface.md does');

// A room added, then cut by an Alt drag: one undo step brings the floor back.
{
  state.light = DEFAULT_LIGHT();
  state.items = [];
  invalidateRooms();
  const h = makeHistory();
  const step = fn => {
    const before = lightSnapshot(state.light);
    fn();
    return pushAction(h, lightAction(before, state.light), 's1');
  };
  step(() => addRoomRect(0, 0, 3, 3));
  const n = Object.keys(state.light.cells).length;
  ok(step(() => cutRoomRect(1, 1, 2, 2)), 'the cut records one action');
  ok(Object.keys(state.light.cells).length < n, 'cutting a rectangle removes cells');
  undo(h, state.items, 's1', state.light);
  ok(Object.keys(state.light.cells).length === n, 'one undo restores the cut');
}

// A wall run removed by a drag, undone in one step.
{
  state.light = DEFAULT_LIGHT();
  const ks = [edgeKey(2, 0, 'e'), edgeKey(2, 1, 'e'), edgeKey(2, 2, 'e')];
  for (const k of ks) setWall(state.light, k, true);
  const h = makeHistory();
  const before = lightSnapshot(state.light);
  for (const k of ks) setWall(state.light, k, false);
  pushAction(h, lightAction(before, state.light), 's1');
  ok(ks.every(k => !state.light.walls[k]), 'the run is taken off');
  undo(h, [], 's1', state.light);
  ok(ks.every(k => state.light.walls[k]), 'one undo puts the whole run back');
}

console.log(`${pass} passed, ${fail} failed`);
if (fail) { console.log(fails.join('\n')); process.exit(1); }
