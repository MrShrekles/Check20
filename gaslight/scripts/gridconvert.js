/* Changing a scene's grid without losing the cells things stand on.

   Rooms, doors, drawn walls, the arrival spot and what the party has seen are
   all keyed by cell (cx, cy), so a new grid shape or a new cell size leaves
   them on the same cells. Everything else stores a world position in pixels:
   tokens, lamps, fixtures and drawings. Left alone, a switch from square to
   isometric (or a change of cell size) kept their pixels and so dropped them
   on other cells.

   This is the one place that carries them over. A point is read in cell space
   on the old grid (`toCell`, fixtures.js) and written back from cell space on
   the new one (`fromCell`), so the middle of a cell stays the middle of the
   same cell, and a point between cells keeps its place between them. Both
   grids are an affine picture of the same lattice, so a drawing's points move
   as a drawing and keep their shape.

   Pure: no page, no state. scenes.js calls it, undo.js puts the poses back. */

import { toCell, fromCell } from './fixtures.js';

/** A grid as this module reads it: its shape and its cell width. */
export const gridKey = g => ({
  type: g?.type === 'iso' ? 'iso' : 'square',
  size: Number(g?.size) > 0 ? Number(g.size) : 50,
});

/** Whether the shape or the size of the cell differs. */
export const gridDiffers = (a, b) => {
  const x = gridKey(a), y = gridKey(b);
  return x.type !== y.type || x.size !== y.size;
};

// Float noise from the round trip (74.99999999999) is not a position.
const tidy = n => Math.round(n * 1e4) / 1e4;

/** A world point on the old grid, as the same place on the new one. */
export function convertPoint(x, y, from, to) {
  const a = gridKey(from), b = gridKey(to);
  const c = toCell(+x || 0, +y || 0, a);
  const p = fromCell(c.u, c.v, b);
  return { x: tidy(p.x), y: tidy(p.y) };
}

/** The fields of an item that hold where it is, as a copy to keep or restore. */
export function poseOf(it) {
  const pose = { x: it.x, y: it.y };
  if (it.kind === 'line') { pose.x2 = it.x2; pose.y2 = it.y2; pose.width = it.width; }
  if (it.kind === 'stroke') { pose.pts = (it.pts || []).map(p => [p[0], p[1]]); pose.width = it.width; }
  if (it.kind === 'shape' || it.kind === 'ellipse') { pose.w = it.w; pose.h = it.h; }
  if (it.kind === 'text') pose.size = it.size || 16;
  return pose;
}

/** Which kinds hold a pixel position that follows the cells. Map art does not: it is the ground the grid is laid on. */
export const FOLLOWS_CELLS = new Set(['token', 'lamp', 'fixture', 'text', 'line', 'stroke', 'shape', 'ellipse']);

const scaled = (v, k) => (Number.isFinite(v) ? tidy(v * k) : v);

/**
 * Move one item to the same cells on the new grid, in place. Tokens, lamps and
 * fixtures keep their size in cells, so only their point moves. Drawings also
 * take the cell's change of width: a line, a stroke's width and a label's text
 * grow with the cell, as everything else on the map does.
 *
 * A rectangle or an ellipse keeps its middle on the same cell and grows with
 * the cell width; a diamond lattice cannot hold a rectangle's shape, so its
 * sides are not turned.
 *
 * @returns {boolean} whether anything changed.
 */
export function convertItem(it, from, to) {
  if (!it || !FOLLOWS_CELLS.has(it.kind)) return false;
  const a = gridKey(from), b = gridKey(to);
  if (a.type === b.type && a.size === b.size) return false;
  const k = b.size / a.size;
  const was = JSON.stringify(poseOf(it));
  const at = (x, y) => convertPoint(x, y, a, b);

  if (it.kind === 'shape' || it.kind === 'ellipse') {
    const w = Number.isFinite(it.w) ? it.w : 0, h = Number.isFinite(it.h) ? it.h : 0;
    const c = at((+it.x || 0) + w / 2, (+it.y || 0) + h / 2);
    it.w = scaled(w, k); it.h = scaled(h, k);
    it.x = tidy(c.x - it.w / 2); it.y = tidy(c.y - it.h / 2);
  } else {
    const p = at(it.x, it.y);
    it.x = p.x; it.y = p.y;
    if (it.kind === 'line') {
      const q = at(it.x2, it.y2);
      it.x2 = q.x; it.y2 = q.y;
      if (it.width) it.width = scaled(it.width, k);
    }
    if (it.kind === 'stroke') {
      if (Array.isArray(it.pts)) it.pts = it.pts.map(([x, y]) => { const r = at(x, y); return [r.x, r.y]; });
      if (it.width) it.width = scaled(it.width, k);
    }
    if (it.kind === 'text') it.size = scaled(it.size || 16, k);
  }
  return JSON.stringify(poseOf(it)) !== was;
}

/**
 * Carry every item over, in place.
 * @returns {{id: string, before: object, after: object}[]} one entry per item
 *          that changed, with its pose before and after: what an undo needs.
 */
export function convertItems(items, from, to) {
  const out = [];
  for (const it of items || []) {
    if (!it || !FOLLOWS_CELLS.has(it.kind)) continue;
    const before = poseOf(it);
    if (convertItem(it, from, to)) out.push({ id: it.id, before, after: poseOf(it) });
  }
  return out;
}

/** Write a pose back onto an item, in place (the fields poseOf took). */
export function applyPose(it, pose) {
  const p = JSON.parse(JSON.stringify(pose));
  for (const k of Object.keys(p)) {
    if (p[k] === undefined) delete it[k]; else it[k] = p[k];
  }
  return it;
}
