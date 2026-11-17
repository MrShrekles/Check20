/* Coordinate maths. World units are pixels at zoom 1; one grid cell is 5 ft. */

import { state } from './state.js';
import { fixtureBounds } from './fixtures.js';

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
  if (it.kind === 'image') return backdropRect(it);
  // A fixture (B18), and an old lamp read as one: its footprint, and on iso what stands on it.
  if (it.kind === 'fixture' || it.kind === 'lamp') return fixtureBounds(it, state.grid);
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
  if (it.kind === 'image') return fin(it.w) && fin(it.h) && fin(it.scale) && it.scale > 0;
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
  // A scale of nothing would make a map with no size that nobody can grab.
  if (it.kind === 'image') {
    if (!fin(it.w)) it.w = 0;
    if (!fin(it.h)) it.h = 0;
    if (!(fin(it.scale) && it.scale > 0)) it.scale = 1;
  }
  return it;
}

/* An image's placement, the three numbers a resize, a fit or an align
   changes. Moving it is `moveItem` like anything else. */
export const placementOf = it => ({ x: it.x || 0, y: it.y || 0, scale: it.scale || 1 });

/** Put an image where a placement says, in place. Refuses a bad number. */
export function setPlacement(it, p) {
  if (!it || !p) return false;
  const { x, y, scale } = p;
  if (![x, y, scale].every(Number.isFinite) || scale <= 0) return false;
  if (it.x === x && it.y === y && it.scale === scale) return false;
  it.x = x; it.y = y; it.scale = scale;
  return true;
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

/* ---- lining a map's own grid up with the table's ----

   Most battlemaps have a grid drawn into the art, and it is never the table's
   size and never where the table's lines fall. Nudging and resizing until the
   two agree is ten minutes of squinting. Two clicks and two numbers solve it.

   The narrator clicks two corners of the map's OWN grid and says how many
   cells lie between them: so many across and so many down. That pair is the
   whole input, and it cannot be read two ways — two corners of one row is
   "N across, 0 down", opposite corners of a room is "N across, M down". The
   clicks are in world units, on the map as it is drawn now; they are turned
   back into the image's own pixels, which is the only frame that does not
   move when the answer is applied.

   What is solved is the IMAGE's scale and position, never the lattice. That
   is why one function serves both grids: all it needs to know about the
   table is how big one cell's step is across and down, and where its corners
   are. On a square grid a step is `g` both ways. On an isometric one a
   diamond is `g` wide and `g/2` tall, so "across" counts diamond widths and
   "down" counts diamond heights — the left and right corners of one diamond
   are one across and none down, its top and bottom are none across and one
   down.

   One scale, never two. A squashed battlemap is a broken one, so when the
   counts and the clicks disagree about the aspect — iso art drawn at a true
   30 degrees rather than the 2:1 the table draws, say — the scale is the least
   squares compromise between the two directions and the mismatch is reported
   rather than hidden. */

/** How far one cell's step is across and down, in world units. */
export function cellStep(grid = state.grid) {
  const g = grid?.size || 50;
  return { w: g, h: grid?.type === 'iso' ? g / 2 : g };
}

/**
 * The table's grid corner nearest a world point: a line crossing on a square
 * grid, a diamond's corner on an isometric one.
 *
 * Diamond corners are the cell centres moved up by a quarter of `g`, so they
 * are found the way `isoCellOf` finds a cell — two axes along the diamond's
 * edges, each rounded — rather than by searching.
 */
export function nearestCorner(x, y, grid = state.grid) {
  const g = grid?.size || 50;
  if (grid?.type === 'iso') {
    const a = x / (g / 2);              // i - j
    const b = (y + g / 4) / (g / 4);    // i + j
    const i = Math.round((a + b) / 2), j = Math.round((b - a) / 2);
    return { x: (i - j) * (g / 2), y: (i + j) * (g / 4) - g / 4 };
  }
  return { x: Math.round(x / g) * g, y: Math.round(y / g) * g };
}

/**
 * A first guess at the counts, from the two clicks and the map's current
 * size. A map dropped at forty cells is usually within a cell or two of right
 * already, and a guess the narrator corrects is quicker than two empty boxes.
 */
export function guessCells(a, b, grid = state.grid) {
  const st = cellStep(grid);
  const half = v => Math.round(v * 2) / 2;
  const round = grid?.type === 'iso' ? half : Math.round;
  return {
    across: round(Math.abs((b?.x || 0) - (a?.x || 0)) / st.w),
    down: round(Math.abs((b?.y || 0) - (a?.y || 0)) / st.h),
  };
}

/** Where on the image's own pixels a world point is, as it is drawn now. */
const toImage = (im, p) => {
  const s = im?.scale || 1;
  return { u: (p.x - (im?.x || 0)) / s, v: (p.y - (im?.y || 0)) / s };
};

/**
 * Solve a map's scale and position from two corners of its own grid.
 *
 * @param im      the scene's image, as it is now
 * @param a, b    the two clicked corners, in world units
 * @param across  cells between them horizontally
 * @param down    cells between them vertically
 * @returns { image, error } or null when nothing can be solved — the two
 *          clicks on the same spot, both counts zero, or a scale so far out
 *          that it is a slip rather than a map. `error` is how far the second
 *          corner lands from where the counts put it, in cells: near zero
 *          means the clicks and the counts agree.
 *
 * The first corner is put on the table corner nearest where it is now, so the
 * map moves as little as it can — a map the narrator has roughly placed stays
 * roughly where they put it.
 */
export function alignBackdrop(im, a, b, across, down, grid = state.grid) {
  if (!im || !a || !b) return null;
  const n = Math.abs(Number(across)), m = Math.abs(Number(down));
  if (!Number.isFinite(n) || !Number.isFinite(m) || (n === 0 && m === 0)) return null;
  if (![a.x, a.y, b.x, b.y].every(Number.isFinite)) return null;

  const A = toImage(im, a), B = toImage(im, b);
  const du = Math.abs(B.u - A.u), dv = Math.abs(B.v - A.v);
  const len2 = du * du + dv * dv;
  if (len2 < 1e-9) return null;

  /* Least squares for one scale s over both directions:
     minimise (s·du − n·w)² + (s·dv − m·h)². When a count is zero its term
     asks the clicks to lie level, and it pulls the answer only as hard as
     they do not. */
  const st = cellStep(grid);
  const scale = (du * n * st.w + dv * m * st.h) / len2;
  if (!(scale >= .02 && scale <= 40)) return null;

  // The first corner, as it would land at the new scale, goes to the table.
  const t = nearestCorner(a.x, a.y, grid);
  const image = { ...im, scale, x: t.x - A.u * scale, y: t.y - A.v * scale };

  /* And the second shows how well the map and the counts agree: where it
     lands, against where the counts say it should. With one count zero this
     is how far off level the two clicks were; with both set it is how far the
     art's own aspect is from the table's. It cannot catch a count that is
     simply wrong — nothing can, short of reading the art. */
  const bx = image.x + B.u * scale, by = image.y + B.v * scale;
  const ex = t.x + (Math.sign(B.u - A.u) || 1) * n * st.w;
  const ey = t.y + (Math.sign(B.v - A.v) || 1) * m * st.h;
  const error = Math.hypot((bx - ex) / st.w, (by - ey) / st.h);
  return { image, error };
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
   projection: the map stays flat, tokens stay circles and nothing is
   skewed. (Since B19 tall objects are painted with the tokens in depth order:
   depth.js.) **Only the lattice changes** — the grid is drawn as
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

/* On a square grid the disc is a little smaller than its cell, so the health
   ring, the corner badges and the hover growth stay inside the cell instead
   of reaching into the next token (2026-11-17). */
export const SQUARE_DISC = 0.82;

/** How big the disc is drawn, in world units. */
export const discR = it => cellRadius(it) * (isoGrid() ? ISO_DISC : SQUARE_DISC);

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
 * Every edge satisfies `y - x/2 = k` or `y + x/2 = k`, with k an odd multiple
 * of g/4 — so the grid is two sets of parallel lines rather than a mesh that
 * has to be walked. Line `i` of either family is at `k = i * step + offset`.
 * Returns the i range covering a world rectangle.
 *
 * The offset is half a step, and it was missing. Without it the lines were
 * drawn at whole multiples of g/2, which runs them through the CENTRES of the
 * diamonds that `isoCenter`, `cellCorners` and the flood fill all work in: the
 * drawn lattice was the real one shifted down by half a diamond. A token
 * snapped to where two drawn lines crossed, and a room straddled them. The
 * top corner of cell (0,0) is (0, -g/4), so its upper-right edge is
 * `y - x/2 = -g/4`, and that is the line the grid has to draw.
 */
export function isoLineRange(x0, y0, x1, y1) {
  const step = state.grid.size / 2;
  const offset = step / 2;
  const corners = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]];
  const down = corners.map(([x, y]) => y - x / 2 - offset);
  const up = corners.map(([x, y]) => y + x / 2 - offset);
  return {
    step,
    offset,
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
