/* The drawing tools' own maths. No DOM, so the tests can reach every rule.

   Three things live here because all three were about to be written inline in
   the renderer, where nothing can check them: how strongly a shape is filled,
   where an arrowhead's corners are, and whether a point is inside a polygon.

   The rest of the draw tools are plumbing — a mode, an item, a button — and
   plumbing is better read in place. */

const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/* ---- fill ----

   Rectangles and ellipses have always been filled at .35 and there was no way
   to say otherwise, so an outline — a boundary, a zone edge, a circle round
   something you are pointing at — could not be drawn at all.

   `fill` is now a number on the item. **Absent means .35**, because every
   shape drawn before this has no field and has to keep looking the way it
   looked; 0 means an outline, and anything up to 1 is a wash you can see the
   map through. */
export const FILL_DEFAULT = 0.35;

export function fillAlpha(it) {
  if (it?.fill === undefined || it?.fill === null) return FILL_DEFAULT;
  return clamp(num(it.fill), 0, 1);
}

/** Is there anything to fill? Saves a path and a save/restore per shape. */
export const hasFill = it => fillAlpha(it) > 0;

/* ---- arrowheads ----

   An arrow is a line with `arrow: true` rather than a kind of its own. Every
   line already drags, picks, bounds and saves correctly, and a second kind
   that differed only in its last three strokes would have had to learn all of
   that again.

   The head is worked out in SCREEN space, because its size is a size on the
   screen: an arrow drawn across a world map and one drawn across a room should
   have the same head, or the first is a dot and the second fills the view. */

/**
 * The two back corners of the head on the line from (ax,ay) to (bx,by).
 *
 * @returns {{x: number, y: number}[]} the left and right corners; the tip is
 *          (bx,by), so the three together are the triangle.
 */
export function arrowHead(ax, ay, bx, by, size, spread = 0.42) {
  const dx = bx - ax, dy = by - ay;
  const len = Math.hypot(dx, dy);
  // A zero-length arrow has no direction, so it has no head rather than a NaN.
  if (!len) return [{ x: bx, y: by }, { x: bx, y: by }];
  const ux = dx / len, uy = dy / len;
  /* Never longer than the line it is on. A head on a 4px drag that stuck out
     20px would point backwards out of its own tail. */
  const s = Math.min(size, len);
  const back = { x: bx - ux * s, y: by - uy * s };
  const nx = -uy * s * spread, ny = ux * s * spread;
  return [
    { x: back.x + nx, y: back.y + ny },
    { x: back.x - nx, y: back.y - ny },
  ];
}

/* ---- polygons ----

   A polygon is a `stroke` with `closed: true`. A stroke is already a list of
   points with bounds, picking, dragging and a normaliser; a polygon that was
   its own kind would have needed every one of those written again to be the
   same thing with its ends joined. */

/**
 * Is this point inside the polygon?
 *
 * The ray-casting rule: count the edges a ray from the point crosses, and an
 * odd count means inside. Four lines, no trigonometry, and it is right for
 * concave shapes — which matters, because the shape somebody draws round a
 * courtyard is rarely convex.
 */
export function pointInPoly(x, y, pts) {
  if (!Array.isArray(pts) || pts.length < 3) return false;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    /* `(yi > y) !== (yj > y)` asks whether this edge straddles the ray at all,
       which also rules out the horizontal edges that would divide by zero. */
    if ((yi > y) !== (yj > y)
      && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Is this click meant to close the polygon being drawn?
 *
 * Near the first point, with at least a triangle's worth down. The tolerance
 * is in world units and comes from the caller, which knows the zoom — the same
 * forgiveness has to be the same number of pixels at any zoom, or closing a
 * shape is easy zoomed in and impossible zoomed out.
 */
export function closesPoly(pts, x, y, tol) {
  if (!Array.isArray(pts) || pts.length < 3) return false;
  const [fx, fy] = pts[0];
  return Math.hypot(x - fx, y - fy) <= tol;
}

/* ---- the brush circle ----

   While the pencil is the tool, a thin circle under the pointer shows how wide
   the stroke will be. A stroke's width is in map units and is drawn at
   width * zoom (render.js), so the circle is the same: radius is half of that.
   Only the freehand pencil gets one. The eraser removes a whole drawing with
   a click, so it has no brush, and neither have the other draw modes. */
export function brushRadius(tool, mode, width, z) {
  if (tool !== 'draw' || mode !== 'pencil') return 0;
  return Math.max(1, num(width, 3)) * clamp(num(z, 1), 0.05, 20) / 2;
}
