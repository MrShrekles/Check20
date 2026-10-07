/* Coordinate maths. World units are pixels at zoom 1; one grid cell is 5 ft. */

import { state } from './state.js';

export const w2s = (x, y) => ({ x: x * state.cam.z + state.cam.x, y: y * state.cam.z + state.cam.y });
export const s2w = (x, y) => ({ x: (x - state.cam.x) / state.cam.z, y: (y - state.cam.y) / state.cam.z });

export const cellOf = (wx, wy) => (state.grid?.type === 'iso'
  ? isoCellOf(wx, wy)
  : { cx: Math.floor(wx / state.grid.size), cy: Math.floor(wy / state.grid.size) });
export const ckey = (cx, cy) => cx + ',' + cy;

export function snapCenter(x, y) {
  /* On an isometric scene the cells are diamonds, so the middle of one is not
     where a square would put it. Dispatching here rather than at every call
     site means tokens, lamps and the arrow keys all follow the grid the scene
     is actually drawn with. */
  if (state.grid?.type === 'iso') {
    const c = isoCellOf(x, y);
    return isoCenter(c.cx, c.cy);
  }
  const g = state.grid.size;
  return { x: Math.floor(x / g) * g + g / 2, y: Math.floor(y / g) * g + g / 2 };
}

/** Grid intersections, for shapes. Respects the Snap toggle. */
export function snapPoint(x, y) {
  if (!state.snap) return { x, y };
  const g = state.grid.size;
  return { x: Math.round(x / g) * g, y: Math.round(y / g) * g };
}

export function distToSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - x1) * dx + (py - y1) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + t * dx, cy = y1 + t * dy;
  return Math.hypot(px - cx, py - cy);
}

/** World-space bounding box, or null for tokens and lamps which are radial. */
export function itemBounds(it) {
  if (it.kind === 'shape' || it.kind === 'ellipse') return { x: it.x, y: it.y, w: it.w, h: it.h };
  if (it.kind === 'line') return { x: Math.min(it.x, it.x2), y: Math.min(it.y, it.y2), w: Math.abs(it.x2 - it.x), h: Math.abs(it.y2 - it.y) };
  if (it.kind === 'stroke') return strokeBounds(it);
  if (it.kind === 'text') return { x: it.x, y: it.y - (it.size || 16) * .7, w: (it.text || '').length * (it.size || 16) * .55, h: (it.size || 16) * 1.4 };
  return null;
}

/** Perceived luminance 0..1, used to pick readable text on a token. */
export function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}


/* ---- stroke bounds, cached ----

   A stroke's box is worked out by walking its points, and the cull asks for it
   once per stroke per frame. On a map with a few hundred drawings that is the
   single most expensive thing the renderer does, and the answer almost never
   changes: a stroke's points only move when the whole stroke is dragged, and
   then they all move by the same amount, so the box can simply be shifted.

   The cache is a WeakMap rather than a field on the item, so it never lands in
   a save file and disappears with the stroke. */
const bbCache = new WeakMap();

function strokeBounds(it) {
  const hit = bbCache.get(it);
  if (hit && hit.n === it.pts.length) return hit.box;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of it.pts) {
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  const box = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  bbCache.set(it, { n: it.pts.length, box });
  return box;
}

/** Throw away a stroke's cached box. Call after changing its points in any way
    other than moving the whole thing. */
export function invalidateBounds(it) {
  bbCache.delete(it);
}

/* ---- moving an item ----

   Every kind is moved by the same two functions, and both live here rather
   than inside a pointer handler, so they can be tested without a browser.

   The bug they exist to prevent: a pencil stroke is a bag of points and used
   to carry no x/y at all. The drag read `w.x - it.x`, got NaN, and wrote NaN
   into every point. The drawing did not move to the wrong place — it stopped
   having coordinates, which looks exactly like it vanishing. Nothing caught
   it, because the shape still parsed, still linked, and still rendered until
   the moment it was touched. */

/** True when every coordinate this item relies on is a real number. */
export function itemIsSane(it) {
  if (!it) return false;
  const fin = v => Number.isFinite(v);
  if (!fin(it.x) || !fin(it.y)) return false;
  if (it.kind === 'line') return fin(it.x2) && fin(it.y2);
  if (it.kind === 'stroke') {
    return Array.isArray(it.pts) && it.pts.length > 0
      && it.pts.every(p => Array.isArray(p) && fin(p[0]) && fin(p[1]));
  }
  if (it.kind === 'shape' || it.kind === 'ellipse') return fin(it.w) && fin(it.h);
  return true;
}

/**
 * Give an item the coordinates the move maths assumes, in place.
 * Safe to call on anything, any number of times. Returns the item.
 *
 * A stroke with no anchor takes its first point; anything with a broken
 * coordinate is pulled back to its own bounds, or to the origin if even that
 * cannot be worked out. Better a drawing in the wrong place than one that is
 * silently gone.
 */
export function normaliseItem(it) {
  if (!it) return it;
  const fin = v => Number.isFinite(v);

  if (it.kind === 'stroke') {
    if (Array.isArray(it.pts)) {
      it.pts = it.pts.filter(p => Array.isArray(p) && fin(p[0]) && fin(p[1]));
    }
    if (!Array.isArray(it.pts) || !it.pts.length) it.pts = [[fin(it.x) ? it.x : 0, fin(it.y) ? it.y : 0]];
    bbCache.delete(it);
    if (!fin(it.x) || !fin(it.y)) { it.x = it.pts[0][0]; it.y = it.pts[0][1]; }
    return it;
  }

  if (!fin(it.x)) it.x = 0;
  if (!fin(it.y)) it.y = 0;
  if (it.kind === 'line') {
    if (!fin(it.x2)) it.x2 = it.x;
    if (!fin(it.y2)) it.y2 = it.y;
  }
  if (it.kind === 'shape' || it.kind === 'ellipse') {
    if (!fin(it.w)) it.w = 0;
    if (!fin(it.h)) it.h = 0;
  }
  return it;
}

/**
 * Move an item so its anchor sits at nx,ny, carrying the rest of its shape.
 * A no-op if the destination is not a real point, so a bad number can never
 * be written into the item.
 *
 * @returns {boolean} whether anything actually moved.
 */
export function moveItem(it, nx, ny) {
  if (!Number.isFinite(nx) || !Number.isFinite(ny)) return false;
  normaliseItem(it);
  const dx = nx - it.x, dy = ny - it.y;
  if (dx === 0 && dy === 0) return false;

  if (it.kind === 'line') { it.x2 += dx; it.y2 += dy; }
  if (it.kind === 'stroke') {
    for (const p of it.pts) { p[0] += dx; p[1] += dy; }
    // Every point moved by the same amount, so the box did too.
    const c = bbCache.get(it);
    if (c) { c.box.x += dx; c.box.y += dy; }
  }

  it.x = nx;
  it.y = ny;
  return true;
}

/* ---- a backdrop's place on the map ----

   A scene's battlemap is a rectangle in world space: where its top-left sits,
   and how many world pixels one of its own pixels covers. `scale` of 1 means
   the image's pixels are the map's pixels and the grid falls where it falls.

   This lives here rather than with the drawing because it is arithmetic with
   no canvas in it, and arithmetic that puts a map in the wrong place is worth
   a test. */

export const backdropRect = im => ({
  x: im?.x || 0,
  y: im?.y || 0,
  w: (im?.w || 0) * (im?.scale || 1),
  h: (im?.h || 0) * (im?.scale || 1),
});

/**
 * Scale a map so its longest side spans `cells` grid cells.
 *
 * The usual first move with a dropped image: 4000px is not 4000 map pixels of
 * anything in particular, but "forty cells wide" is a room.
 */
export function fitToCells(im, cells, gridSize = state.grid.size) {
  const longest = Math.max(im?.w || 1, im?.h || 1);
  return { ...im, scale: (cells * gridSize) / longest };
}

/** Shift it, for lining a map's own grid up with the table's. */
export const nudgeBackdrop = (im, dx, dy) => ({ ...im, x: (im?.x || 0) + dx, y: (im?.y || 0) + dy });

/**
 * Grow or shrink about its own centre, so nudging it into place is not undone
 * by the next size change.
 */
export function zoomBackdrop(im, factor) {
  const before = backdropRect(im);
  const scale = Math.max(.02, Math.min(40, (im?.scale || 1) * factor));
  const after = { ...im, scale };
  const r = backdropRect(after);
  return { ...after, x: before.x + (before.w - r.w) / 2, y: before.y + (before.h - r.h) / 2 };
}

/* ---- off the ground ----

   A top-down map has no room for height: a flying creature and the ground it
   is over occupy the same pixel. Homeworld's answer was a drop line to the
   plane below, and it is the right one — the token is drawn shifted up the
   screen, and a tether runs back to where it actually is.

   `x`/`y` stay the creature's real position on the map. Everything that
   matters — the ruler, the lighting, which room it is in, what a player may
   drag — keeps working on the ground truth, and only the drawing moves.

   The shift is measured in cells so it reads the same at any zoom, and it
   asks the scene how far a cell is so a world map in miles does not fling a
   flying token off the screen at ten feet up. */

export function elevWorld(it) {
  const feet = Number(it?.elev) || 0;
  if (!feet) return 0;
  const per = Number(state.scale?.per) > 0 ? Number(state.scale.per) : 5;
  return (feet / per) * state.grid.size;
}

/** Where a token is drawn, as opposed to where it is. */
export const drawnY = it => (it?.y || 0) - elevWorld(it);

/** In the air, or under it. Zero is the ground and is not "flying". */
export const isAloft = it => !!(Number(it?.elev) || 0);

/* ---- isometric ----

   Roll20 has this and it is not what it sounds like. It is not a camera
   projection: the map stays flat, tokens stay circles, nothing is skewed and
   nothing is depth-sorted. **Only the lattice changes** — the grid is drawn as
   diamonds and things snap to their centres. That is a fraction of the work of
   a real isometric view, and it is all anyone actually needs, because the
   isometric part of an isometric map is the art.

   A diamond is twice as wide as it is tall, which is the 2:1 that every
   isometric tileset since Civilization has used. So with the grid size `g` as
   the width, a cell is `g` across and `g/2` high, and the centre of cell
   (col, row) is:

       x = (col - row) * g/2
       y = (col + row) * g/4

   Which inverts cleanly, so "which diamond is this point in" is arithmetic
   rather than a search. */

export const isoGrid = () => state.grid?.type === 'iso';

/* ---- a token's disc, and the ground under it ----

   On a square grid a token is a circle of diameter `size * g`, and that is
   exactly the cell it stands in. An isometric cell is `g` wide and only `g/2`
   tall, so the first attempt squashed the circle to fit the diamond.

   It fitted and it looked wrong. A squashed circle with two letters in it does
   not read as a figure standing on a tile; it reads as a circle that has been
   stepped on, and the letters go with it.

   So the token is a circle on both grids, and what says where it STANDS is a
   shadow: an ellipse the shape of the cell, with the disc lifted clear of it.
   That is how isometric games have drawn units since they existed, and it is
   why two tokens on neighbouring tiles still read as two — their shadows are a
   cell apart even where the discs overlap.

   The lift is in WORLD units rather than screen ones, so picking moves with
   the picture: `hitTest` measures from the disc, because clicking what you can
   see is what anyone does. */

/** How far clear of its shadow a disc sits, as a fraction of a cell's radius. */
export const ISO_LIFT = 0.55;

/* And how big the disc itself is.

   A token on a square grid is its cell, which is right: the circle and the
   square say the same thing about how much floor it takes up. Lifted off a
   shadow, the full size is too much — the disc is the creature and the shadow
   is the floor it stands on, so the creature has to be smaller than its
   footprint or the two read as one object seen twice. */
export const ISO_DISC = 0.78;

const cellRadius = it => ((it?.size || 1) * (state.grid?.size || 50) / 2);

export const tokenLift = it => (isoGrid() ? cellRadius(it) * ISO_LIFT : 0);

/** Where a token's disc is drawn: its ground point, raised on an iso grid. */
export const discY = it => drawnY(it) - tokenLift(it);

/** How big the disc is drawn, in world units. */
export const discR = it => cellRadius(it) * (isoGrid() ? ISO_DISC : 1);

/** The pool on the floor: the cell's bounding box, slightly inset. */
export const standRadii = it => {
  const rx = cellRadius(it) * 0.92;
  return { rx, ry: rx * 0.5 };
};

/** Which diamond a world point falls in. */
export function isoCellOf(wx, wy) {
  const g = state.grid.size;
  const a = wx / (g / 2);          // col - row
  const b = wy / (g / 4);          // col + row
  return { cx: Math.round((a + b) / 2), cy: Math.round((b - a) / 2) };
}

/** The middle of a diamond, in world units. */
export function isoCenter(col, row) {
  const g = state.grid.size;
  return { x: (col - row) * (g / 2), y: (col + row) * (g / 4) };
}

/**
 * The two families of lines a diamond lattice is made of.
 *
 * Every edge satisfies `y - x/2 = k` or `y + x/2 = k`, with k a multiple of
 * g/2 — so the grid is two sets of parallel lines rather than a mesh that has
 * to be walked. Returns the k range covering a world rectangle.
 */
export function isoLineRange(x0, y0, x1, y1) {
  const step = state.grid.size / 2;
  const corners = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]];
  const down = corners.map(([x, y]) => y - x / 2);
  const up = corners.map(([x, y]) => y + x / 2);
  return {
    step,
    downFrom: Math.floor(Math.min(...down) / step),
    downTo: Math.ceil(Math.max(...down) / step),
    upFrom: Math.floor(Math.min(...up) / step),
    upTo: Math.ceil(Math.max(...up) / step),
  };
}

/* ---- the shape of a cell ----

   Rooms, walls, doors and the darkness were all drawn as `fillRect` and four
   axis-aligned edges, which is a square talking. On an isometric scene that
   put square rooms over a diamond lattice, and it looked exactly as wrong as
   it sounds.

   The fix is that a cell's IDENTITY does not change. `(cx, cy)` is still the
   cell, the flood fill still walks the same neighbours, a door is still on the
   same edge, and every saved table still means what it meant. Only the corners
   move.

   So there is one function for the corners and one order for the edges, and
   both shapes answer it. Edge `i` is always the edge shared with
   `CELL_NEIGHBOURS[i]`, which is what lets the wall drawing stay a single
   loop rather than growing a branch per grid type. */

/** Which neighbour each edge is shared with, in corner order. */
export const CELL_NEIGHBOURS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/**
 * The corners of a cell, in world units, ordered so that the edge from corner
 * `i` to corner `i+1` is the one shared with `CELL_NEIGHBOURS[i]`.
 *
 * Square: top-left, top-right, bottom-right, bottom-left.
 * Isometric: top, right, bottom, left — and the same edge order falls out,
 * because a diamond's neighbours sit diagonally where a square's sit square.
 */
export function cellCorners(cx, cy) {
  const g = state.grid.size;
  if (state.grid?.type === 'iso') {
    const c = isoCenter(cx, cy);
    const hw = g / 2, hh = g / 4;
    return [
      [c.x, c.y - hh],   // top
      [c.x + hw, c.y],   // right
      [c.x, c.y + hh],   // bottom
      [c.x - hw, c.y],   // left
    ];
  }
  const x = cx * g, y = cy * g;
  return [[x, y], [x + g, y], [x + g, y + g], [x, y + g]];
}

/** The middle of one of a cell's edges, by the same index. */
export function cellEdgeMid(cx, cy, i) {
  const c = cellCorners(cx, cy);
  const a = c[i], b = c[(i + 1) % 4];
  return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
}

/* The two edges a door can sit on, as the saved key spells them. 'e' is the
   edge shared with the cell at (cx+1, cy) and 's' the one at (cx, cy+1),
   whatever shape those cells are. */
export const DOOR_EDGE = { e: 1, s: 2 };
