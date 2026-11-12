/* Where a player may stand (B3, "Arrival").

   Three questions, all asked of the abstract cell graph rather than of pixels,
   so square and isometric scenes answer them the same way:

   - Is there a wall between two neighbouring cells? A wall is any edge where
     two different regions meet without an open door. Empty space is a region
     of its own, "outside", so a room's outer edge is a wall too.
   - Can a token walk from one cell to another without crossing a wall?
   - Where does a player's token land when it is put on the map? In the
     Narrator's arrival area if there is one, otherwise somewhere the player
     can already see.

   No DOM, no Firebase, no `state`: everything comes in as arguments, so the
   rules can be tested in node. A cell is `{ cx, cy }`; `light` is a scene's
   `light` object (`cells`, `doors`, and since B3 `arrival`). */

import { ckey } from './geometry.js';
import { stepBlocked } from './walls.js';

const regionOf = (light, c) => light?.cells?.[ckey(c.cx, c.cy)] ?? null;

const parseKey = k => {
  const i = k.indexOf(',');
  return { cx: +k.slice(0, i), cy: +k.slice(i + 1) };
};

/** True when the scene has any rooms at all. With none, nothing is walled. */
export const hasRooms = light => !!light?.cells && Object.keys(light.cells).length > 0;

/**
 * Is there a wall between two neighbouring cells?
 *
 * Same region (both outside included): no, unless the Narrator drew a wall on
 * that edge (B5). Different regions: yes. Either way an open door on the edge
 * opens it. Cells of different regions that are not neighbours have no single
 * step between them, so that is a wall as well. The rule is walls.js's
 * `stepBlocked`, shared with the light and the line of sight.
 */
export function wallBetween(a, b, light) {
  return stepBlocked(light, a.cx, a.cy, b.cx, b.cy);
}

/** The bounding box in cells of the rooms and drawn walls, or null when there are none. */
function roomBox(light) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const take = (cx, cy) => {
    if (cx < x0) x0 = cx; if (cx > x1) x1 = cx;
    if (cy < y0) y0 = cy; if (cy > y1) y1 = cy;
  };
  for (const k in light?.cells || {}) {
    const { cx, cy } = parseKey(k);
    take(cx, cy);
  }
  // A drawn wall's edge touches its own cell and the one past it.
  for (const k in light?.walls || {}) {
    const [x, y, dir] = k.split(',');
    take(+x, +y);
    take(dir === 'e' ? +x + 1 : +x, dir === 's' ? +y + 1 : +y);
  }
  return x0 === Infinity ? null : { x0, y0, x1, y1 };
}

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * Can a token walk from `from` to `to` without crossing a wall?
 *
 * A breadth-first search over cells. It is held to the rooms' bounding box
 * grown by 2 cells: everything beyond that is outside, and all of outside is
 * one open field, so a cell past the box is moved onto the box's edge (which
 * is outside too) and the search starts or ends there. No rooms: always yes.
 */
export function reachable(from, to, light) {
  const box = roomBox(light);
  if (!box) return true;
  const x0 = box.x0 - 2, y0 = box.y0 - 2, x1 = box.x1 + 2, y1 = box.y1 + 2;
  const clamp = c => ({
    cx: Math.min(x1, Math.max(x0, c.cx)),
    cy: Math.min(y1, Math.max(y0, c.cy)),
  });
  const s = clamp(from), t = clamp(to);
  const goal = ckey(t.cx, t.cy);
  const start = ckey(s.cx, s.cy);
  if (start === goal) return true;
  const seen = new Set([start]);
  const q = [s];
  for (let i = 0; i < q.length; i++) {
    const c = q[i];
    for (const [dx, dy] of STEPS) {
      const n = { cx: c.cx + dx, cy: c.cy + dy };
      if (n.cx < x0 || n.cx > x1 || n.cy < y0 || n.cy > y1) continue;
      const k = ckey(n.cx, n.cy);
      if (seen.has(k) || wallBetween(c, n, light)) continue;
      if (k === goal) return true;
      seen.add(k);
      q.push(n);
    }
  }
  return false;
}

/* Grid steps between two cells (four-way moves), then row, then column: a
   fixed order, so the same question always gets the same answer. */
const closer = from => (a, b) =>
  (Math.abs(a.cx - from.cx) + Math.abs(a.cy - from.cy)) - (Math.abs(b.cx - from.cx) + Math.abs(b.cy - from.cy))
  || a.cy - b.cy || a.cx - b.cx;

/**
 * The revealed cell nearest `cell`, by grid steps; ties go to the upper row,
 * then the left column. Null when nothing is revealed.
 * @param {{cx:number, cy:number}} cell
 * @param {Iterable<string>} revealed  "cx,cy" keys
 */
export function nearestRevealed(cell, revealed) {
  let best = null;
  const cmp = closer(cell);
  for (const k of revealed || []) {
    const c = parseKey(k);
    if (!best || cmp(c, best) < 0) best = c;
  }
  return best;
}

/**
 * A scene's arrival area, made safe: whole-number centre, radius 0 to 5
 * (default 1). Anything else is no arrival area.
 */
export function arrivalOf(a) {
  if (!a || typeof a !== 'object') return null;
  const cx = Number(a.cx), cy = Number(a.cy);
  if (!Number.isInteger(cx) || !Number.isInteger(cy)) return null;
  let r = a.r === undefined || a.r === null ? 1 : Number(a.r);
  if (!Number.isInteger(r) || r < 0) r = 1;
  return { cx, cy, r: Math.min(r, 5) };
}

/** The cells of an arrival area: a square `r` cells out from its centre, row by row. */
export function arrivalCells(arrival) {
  const a = arrivalOf(arrival);
  if (!a) return [];
  const out = [];
  for (let cy = a.cy - a.r; cy <= a.cy + a.r; cy++) {
    for (let cx = a.cx - a.r; cx <= a.cx + a.r; cx++) out.push({ cx, cy });
  }
  return out;
}

/** Is this cell inside the arrival area? */
export function inArrival(cell, arrival) {
  const a = arrivalOf(arrival);
  if (!a || !cell) return false;
  return Math.abs(cell.cx - a.cx) <= a.r && Math.abs(cell.cy - a.cy) <= a.r;
}

/**
 * Where a player's token lands when it is put on the map.
 *
 * With an arrival area: its free cell nearest the centre (`taken` holds the
 * keys of occupied cells). A full area still answers its centre, since a
 * crowded arrival spot is still where the Narrator wants people.
 * Without one: lighting off, the cell in the middle of their view; lighting on,
 * the revealed cell nearest it, or null when nothing is revealed yet.
 *
 * @returns {{cx:number, cy:number}|null}
 */
export function playerDropCell({ viewCell, arrival, revealed, lightOn, taken } = {}) {
  const a = arrivalOf(arrival);
  if (a) {
    const free = arrivalCells(a)
      .filter(c => !taken?.has?.(ckey(c.cx, c.cy)))
      .sort(closer(a));
    return free[0] || { cx: a.cx, cy: a.cy };
  }
  if (!lightOn) return viewCell ? { cx: viewCell.cx, cy: viewCell.cy } : null;
  return nearestRevealed(viewCell || { cx: 0, cy: 0 }, revealed);
}

/**
 * May a player's token move from one cell to another?
 *
 * 'wall' when no path reaches it without crossing a wall, 'dark' when it is a
 * room cell the player cannot see yet, 'ok' otherwise. `revealed` is null when
 * everything is visible (lighting off, or no rooms). Outside is never lit, so
 * it is held to the wall rule only: a player who walks out through an open
 * door may keep walking.
 *
 * @returns {'ok'|'wall'|'dark'}
 */
export function moveVerdict({ from, to, light, revealed }) {
  if (from.cx === to.cx && from.cy === to.cy) return 'ok';
  if (!reachable(from, to, light)) return 'wall';
  if (revealed && regionOf(light, to) !== null && !revealed.has(ckey(to.cx, to.cy))) return 'dark';
  return 'ok';
}
