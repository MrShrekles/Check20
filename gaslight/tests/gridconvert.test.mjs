/* Changing a scene's grid keeps each placed thing on its own cell.
 *
 *   node tests/gridconvert.test.mjs
 *
 * Square to isometric, back again, and a change of cell size: a token, a lamp,
 * a fixture and a drawing land on the same cell on the new grid, and one undo
 * puts the whole switch back. Map art is the ground the grid is laid on and
 * stays where it is. */

import { readFileSync } from 'node:fs';
import { state } from '../scripts/state.js';
import { isoCenter, isoCellOf, cellOf } from '../scripts/geometry.js';
import { footprintRect } from '../scripts/fixtures.js';
import {
  gridKey, gridDiffers, convertPoint, convertItems, poseOf,
} from '../scripts/gridconvert.js';
import { gridAction, makeHistory, pushAction, undo, redo } from '../scripts/undo.js';

let pass = 0, fail = 0;
const fails = [];
function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
}
function ok(cond, what) { if (cond) pass++; else { fail++; fails.push(what); } }
const near = (a, b, eps = 1e-3) => Math.abs(a - b) <= eps;

const SQ = { type: 'square', size: 50 };
const ISO = { type: 'iso', size: 50 };

/* ---- the grid as this module reads it ---- */
is(gridKey({}), { type: 'square', size: 50 }, 'a grid with no type is square, 50');
is(gridKey({ type: 'iso', size: 80 }), { type: 'iso', size: 80 }, 'an iso grid keeps its size');
ok(!gridDiffers({ size: 50 }, SQ), 'no type and square are the same grid');
ok(gridDiffers(SQ, ISO), 'square and iso differ');
ok(gridDiffers(SQ, { type: 'square', size: 60 }), 'a new size differs');

/* ---- a cell's middle is the middle of the same cell ---- */
for (const g of [50, 64, 100]) {
  state.grid = { type: 'iso', size: g };
  for (let cx = -3; cx <= 4; cx++) {
    for (let cy = -3; cy <= 4; cy++) {
      const sq = { x: (cx + .5) * g, y: (cy + .5) * g };
      const p = convertPoint(sq.x, sq.y, { type: 'square', size: g }, { type: 'iso', size: g });
      const c = isoCenter(cx, cy);
      if (!near(p.x, c.x) || !near(p.y, c.y)) { ok(false, `cell ${cx},${cy} at ${g}: ${JSON.stringify(p)} vs ${JSON.stringify(c)}`); continue; }
      const back = convertPoint(p.x, p.y, { type: 'iso', size: g }, { type: 'square', size: g });
      if (!near(back.x, sq.x) || !near(back.y, sq.y)) ok(false, `round trip of ${cx},${cy} at ${g}`);
      else pass++;
      if (isoCellOf(p.x, p.y).cx !== cx || isoCellOf(p.x, p.y).cy !== cy) ok(false, `iso cell of ${cx},${cy}`);
      else pass++;
    }
  }
}

/* ---- a size change keeps the cell ---- */
{
  const p = convertPoint(175, 125, SQ, { type: 'square', size: 100 });
  is(p, { x: 350, y: 250 }, 'cell 3,2 at 50 is cell 3,2 at 100');
  state.grid = { type: 'square', size: 100 };
  is(cellOf(p.x, p.y), { cx: 3, cy: 2 }, 'and cellOf agrees');
  const q = convertPoint(175, 125, ISO, { type: 'iso', size: 80 });
  state.grid = { type: 'iso', size: 50 };
  const cell = isoCellOf(175, 125);
  state.grid = { type: 'iso', size: 80 };
  is(isoCellOf(q.x, q.y), cell, 'an iso size change keeps the diamond');
}

/* ---- every kind ---- */
function board() {
  return [
    { id: 't1', kind: 'token', x: 175, y: 125, size: 2, elev: 10 },
    { id: 'l1', kind: 'lamp', x: 25, y: 25 },
    { id: 'f1', kind: 'fixture', fixture: 'chest', x: 125, y: 75, w: 1, h: 1, rot: 0 },
    { id: 'f2', kind: 'fixture', fixture: 'table', x: 150, y: 175, w: 2, h: 1, rot: 0 },
    { id: 's1', kind: 'stroke', x: 25, y: 25, pts: [[25, 25], [75, 25], [75, 75]], color: '#fff', width: 4 },
    { id: 'n1', kind: 'line', x: 25, y: 25, x2: 125, y2: 75, color: '#fff', width: 3 },
    { id: 'r1', kind: 'shape', x: 100, y: 100, w: 100, h: 50, color: '#fff' },
    { id: 'e1', kind: 'ellipse', x: 0, y: 0, w: 50, h: 50, color: '#fff' },
    { id: 'x1', kind: 'text', x: 75, y: 75, text: 'Inn', size: 16 },
    { id: 'm1', kind: 'image', x: 10, y: 20, w: 400, h: 300, scale: 2 },
  ];
}
const get = (items, id) => items.find(i => i.id === id);

{
  const items = board();
  const poses = convertItems(items, SQ, ISO);
  state.grid = ISO;
  // Token at square cell (3,2): its middle is the middle of iso cell (3,2).
  const t = get(items, 't1'), c = isoCenter(3, 2);
  ok(near(t.x, c.x) && near(t.y, c.y), 'the token stands on cell 3,2 of the diamonds');
  is([t.size, t.elev], [2, 10], 'a token keeps its size in cells and its height');
  const l = get(items, 'l1'), lc = isoCenter(0, 0);
  ok(near(l.x, lc.x) && near(l.y, lc.y), 'the lamp stands on cell 0,0');
  // Fixtures: the footprint covers the same cells (cell space is the same).
  const f1 = footprintRect(get(items, 'f1'), ISO);
  is([f1.u0, f1.v0, f1.u1, f1.v1], [1.5, 0.5, 2.5, 1.5], 'a chest covers the same cell');
  const f2 = footprintRect(get(items, 'f2'), ISO);
  // The 2 by 1 table sat across cells (2,3) and (3,3).
  is([f2.u0, f2.v0, f2.u1, f2.v1], [1.5, 2.5, 3.5, 3.5], 'a table covers the same two cells');
  // The drawing keeps its shape: the stroke's points map one to one.
  const s = get(items, 's1');
  is(s.pts.length, 3, 'a stroke keeps every point');
  const pc = isoCenter(0, 0);
  ok(near(s.pts[0][0], pc.x) && near(s.pts[0][1], pc.y), 'its first point is on cell 0,0');
  ok(near(s.x, s.pts[0][0]) && near(s.y, s.pts[0][1]), 'and so is its anchor');
  const n = get(items, 'n1');
  ok(near(n.x2, 25) && near(n.y2, 37.5), 'a line moves both ends');
  is(s.width, 4, 'a pure shape change keeps the pen width');
  // A rectangle keeps its middle on the same spot.
  const r = get(items, 'r1');
  const rc = convertPoint(150, 125, SQ, ISO);
  ok(near(r.x + r.w / 2, rc.x) && near(r.y + r.h / 2, rc.y), 'a rectangle keeps its middle');
  is([r.w, r.h], [100, 50], 'and its size');
  // Map art stays.
  is(get(items, 'm1'), { id: 'm1', kind: 'image', x: 10, y: 20, w: 400, h: 300, scale: 2 }, 'map art does not move');
  is(poses.length, 9, 'nine items moved, the map did not');
  ok(poses.every(p => p.id && p.before && p.after), 'each pose has a before and an after');

  // And back again: exactly where they were.
  convertItems(items, ISO, SQ);
  const orig = board();
  for (const o of orig) {
    const it = get(items, o.id);
    const a = JSON.stringify(poseOf(o)), b = poseOf(it);
    const same = a === JSON.stringify(b)
      || Object.keys(poseOf(o)).every(k => Array.isArray(b[k]) ? b[k].every((q, i) => q.every((v, j) => near(v, poseOf(o)[k][i][j])))
        : near(b[k], poseOf(o)[k]));
    ok(same, `${o.id} is back where it was after square, iso, square`);
  }
}

/* ---- a size change scales drawings with the cell ---- */
{
  const items = board();
  convertItems(items, SQ, { type: 'square', size: 100 });
  const s = get(items, 's1');
  is(s.pts, [[50, 50], [150, 50], [150, 150]], 'stroke points follow the cell size');
  is(s.width, 8, 'and the pen width');
  is(get(items, 'x1').size, 32, 'text grows with the cell');
  const t = get(items, 't1');
  is([t.x, t.y], [350, 250], 'a token keeps its cell');
  const f = footprintRect(get(items, 'f1'), { type: 'square', size: 100 });
  is([f.u0, f.v0, f.u1, f.v1], [1.5, 0.5, 2.5, 1.5], 'a fixture covers the same cell');
  is(get(items, 'r1'), { id: 'r1', kind: 'shape', x: 200, y: 200, w: 200, h: 100, color: '#fff' }, 'a rectangle scales about the origin');
  is(get(items, 'm1').scale, 2, 'map art keeps its scale');
  is(convertItems(board(), SQ, SQ), [], 'nothing changes when the grid does not');
}

/* ---- one undo for the whole switch ---- */
{
  const items = board();
  const before = JSON.stringify(items);
  state.grid = { show: true, size: 50, type: 'square' };
  const poses = convertItems(items, SQ, ISO);
  state.grid.type = 'iso';
  const after = JSON.stringify(items);
  const act = gridAction(SQ, ISO, poses);
  ok(act && act.type === 'grid', 'a grid action is made');
  is(gridAction(SQ, SQ, []), null, 'no action when the grid did not change');
  const h = makeHistory();
  pushAction(h, act, 'sc');
  const r = undo(h, items, 'sc', null);
  is(JSON.stringify(items), before, 'one undo puts every item back');
  is(state.grid.type, 'square', 'and the grid shape');
  ok(r.changed && r.light && r.maps && r.rooms, 'the caller is told to relight and redraw');
  redo(h, items, 'sc', null);
  is(JSON.stringify(items), after, 'redo carries them over again');
  is(state.grid.type, 'iso', 'and the grid shape');
  ok(h.done.length === 1 && h.undone.length === 0, 'the whole switch was one step');
}

/* ---- the wiring ---- */
{
  const src = readFileSync(new URL('../scripts/scenes.js', import.meta.url), 'utf8');
  ok(src.includes('convertItems(itemsOf(sc), was, now)'), 'setSceneGrid carries the items over');
  ok(src.includes('remember(gridAction(was, now, poses))'), 'and records one undo step');
  const mp = readFileSync(new URL('../scripts/mappanel.js', import.meta.url), 'utf8');
  ok(/setSceneGrid\(scene, \{ type: arg \}\);\s*publishSoon\(\)/.test(mp), 'a new cell shape is published');
}

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
