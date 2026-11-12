/* Fixtures (B18): the objects the Narrator places from the Place tool's
   palette. Pure: no page, no canvas, no state. The pictures are drawn in
   fixtureart.js; this file is what a fixture IS.

   An item:

     { kind: 'fixture', fixture: 'chest', x, y, w, h, rot }

     fixture  one of FIXTURES' types
     x, y     the middle of its footprint, in world units
     w, h     its footprint in cells, before turning (whole numbers, 1 to 6)
     rot      0, 90, 180 or 270: a quarter turn at a time

   It is in the Fixtures group (`layerTypeFor` sends every kind that is not a
   token or an image there), so it hides and locks with that group, and the
   per-item `narrator` and `locked` flags work on it as on anything else.

   An item of the old kind `lamp` (before B18) is read as a 1 by 1 lamp
   fixture standing on its own x, y, so every table with lamps on it keeps
   them, now drawn for the players too.

   Footprints are worked out in CELL SPACE: (u, v) with the middle of cell
   (cx, cy) at u = cx, v = cy. A square grid and a diamond one are both an
   affine picture of that lattice, so one rule snaps, bounds and hits on both. */

/* Each type: its label, the footprint it is placed with, whether it gives
   light (lamps and torches light 30 ft, the B5 lamp rule), whether it stands
   up and hides tokens behind it on an isometric map (B19), and how high its
   standing picture is, in cells. */
export const FIXTURES = [
  { type: 'torch', label: 'Torch', w: 1, h: 1, light: true, tall: true, height: 1 },
  { type: 'lamp', label: 'Lamp', w: 1, h: 1, light: true, height: .42 },
  { type: 'chest', label: 'Chest', w: 1, h: 1, height: .34 },
  { type: 'table', label: 'Table', w: 2, h: 1, height: .4 },
  { type: 'barrel', label: 'Barrel', w: 1, h: 1, height: .52 },
  { type: 'crate', label: 'Crate', w: 1, h: 1, height: .5 },
  { type: 'pillar', label: 'Pillar', w: 1, h: 1, tall: true, height: 1.35 },
  { type: 'statue', label: 'Statue', w: 1, h: 1, tall: true, height: 1.2 },
  { type: 'trapdoor', label: 'Trapdoor', w: 1, h: 1, height: 0 },
  { type: 'arch', label: 'Arch', w: 1, h: 1, height: 1.1 },
  { type: 'bed', label: 'Bed', w: 1, h: 2, height: .3 },
  { type: 'bookshelf', label: 'Bookshelf', w: 2, h: 1, tall: true, height: 1.05 },
];

const BY_TYPE = new Map(FIXTURES.map(f => [f.type, f]));

/** A type's description, or null for a type this build does not know. */
export const fixtureSpec = type => BY_TYPE.get(type) || null;

/** A placed fixture (B18). */
export const isFixture = it => it?.kind === 'fixture';

/** A fixture or an old lamp item: the things drawn and picked by footprint. */
export const fixtureLike = it => it?.kind === 'fixture' || it?.kind === 'lamp';

const ROTS = [0, 90, 180, 270];
const whole = (v, d) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(1, Math.min(6, n)) : d;
};

/**
 * What a fixture-like item is, cleaned: its type, its footprint before
 * turning, and its turn. An old lamp is a 1 by 1 lamp; an unknown type keeps
 * its name (an older build may meet a newer one's type) and is drawn as a
 * crate-shaped box.
 */
export function fixtureShape(it) {
  if (it?.kind === 'lamp') return { type: 'lamp', w: 1, h: 1, rot: 0 };
  const spec = fixtureSpec(it?.fixture);
  const rot = ROTS.includes(Number(it?.rot)) ? Number(it.rot) : 0;
  return {
    type: String(it?.fixture || 'crate'),
    w: whole(it?.w, spec?.w ?? 1),
    h: whole(it?.h, spec?.h ?? 1),
    rot,
  };
}

/** The footprint on the floor, in cells, after turning. */
export function footprintSize(it) {
  const s = fixtureShape(it);
  return s.rot % 180 ? { fw: s.h, fh: s.w } : { fw: s.w, fh: s.h };
}

/** Whether this item lights the cells round it (B5 lamp rule). */
export function givesLight(it) {
  if (it?.kind === 'lamp') return true;
  return isFixture(it) && !!fixtureSpec(it.fixture)?.light;
}

/** Whether the light needs working out again when this item moves, comes or goes. */
export const affectsLight = it => it?.kind === 'token' || givesLight(it);

/* ---- cell space ---- */

const gsize = grid => (Number(grid?.size) > 0 ? Number(grid.size) : 50);
const isIso = grid => grid?.type === 'iso';

/** A world point in cell space. */
export function toCell(x, y, grid) {
  const g = gsize(grid);
  if (isIso(grid)) {
    const a = x / (g / 2), b = y / (g / 4);
    return { u: (a + b) / 2, v: (b - a) / 2 };
  }
  return { u: x / g - .5, v: y / g - .5 };
}

/** A cell-space point in the world. */
export function fromCell(u, v, grid) {
  const g = gsize(grid);
  if (isIso(grid)) return { x: (u - v) * (g / 2), y: (u + v) * (g / 4) };
  return { x: (u + .5) * g, y: (v + .5) * g };
}

/* A footprint `n` cells long has its middle on a cell's middle when n is odd
   and on a cell edge when n is even. */
const snapAxis = (c, n) => Math.round(c - (n - 1) / 2) + (n - 1) / 2;

/** Where a footprint fw by fh cells lands when dropped at x, y: lined up with the cells. */
export function snapFixture(x, y, fw, fh, grid) {
  const c = toCell(x, y, grid);
  return fromCell(snapAxis(c.u, fw), snapAxis(c.v, fh), grid);
}

/** The cell-space rectangle a fixture covers: its outer edges. */
export function footprintRect(it, grid) {
  const { fw, fh } = footprintSize(it);
  const c = toCell(+it?.x || 0, +it?.y || 0, grid);
  return { u0: c.u - fw / 2, v0: c.v - fh / 2, u1: c.u + fw / 2, v1: c.v + fh / 2 };
}

/** The footprint's four corners in the world, round the outline. */
export function footprintCorners(it, grid) {
  const r = footprintRect(it, grid);
  return [[r.u0, r.v0], [r.u1, r.v0], [r.u1, r.v1], [r.u0, r.v1]]
    .map(([u, v]) => fromCell(u, v, grid));
}

/** How far up the screen its standing picture reaches, in world units: only on an iso grid. */
export function standHeight(it, grid) {
  if (!isIso(grid)) return 0;
  const spec = fixtureSpec(fixtureShape(it).type);
  return (spec ? spec.height : .5) * gsize(grid);
}

/** The world box round what is drawn: the footprint, and on iso what stands up from it. */
export function fixtureBounds(it, grid) {
  const pts = footprintCorners(it, grid);
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const x0 = Math.min(...xs), y1 = Math.max(...ys);
  const y0 = Math.min(...ys) - standHeight(it, grid);
  return { x: x0, y: y0, w: Math.max(...xs) - x0, h: y1 - y0 };
}

/**
 * Whether a world point is on a fixture as it is drawn: its footprint, and on
 * an iso grid anything standing on it.
 *
 * A point is on the standing part when the vertical line down from it to the
 * floor, as long as the object is tall, crosses the footprint. Moving a point
 * down the screen by t is moving it (2t/g, 2t/g) in cell space on a diamond
 * grid, so that is a segment against a rectangle.
 */
export function fixtureHit(it, wx, wy, grid) {
  const r = footprintRect(it, grid);
  const c = toCell(wx, wy, grid);
  const H = standHeight(it, grid);
  if (!H) return c.u >= r.u0 && c.u <= r.u1 && c.v >= r.v0 && c.v <= r.v1;
  const s = 2 * H / gsize(grid);
  const lo = Math.max(0, r.u0 - c.u, r.v0 - c.v);
  const hi = Math.min(s, r.u1 - c.u, r.v1 - c.v);
  return lo <= hi;
}

/**
 * A new fixture of this type dropped at x, y, lined up with the cells. The
 * caller gives the id and the group's layer id.
 */
export function makeFixture(type, x, y, grid, id, layerId) {
  const spec = fixtureSpec(type) || FIXTURES[0];
  const p = snapFixture(x, y, spec.w, spec.h, grid);
  return { id, layerId, kind: 'fixture', fixture: spec.type, x: p.x, y: p.y, w: spec.w, h: spec.h, rot: 0 };
}

/* ---- turning and resizing (undoable: the `fixture` action in undo.js) ---- */

/** The fields a turn or a resize changes. */
export const fixturePose = it => ({ x: it.x, y: it.y, w: it.w, h: it.h, rot: it.rot || 0 });

/**
 * Change a fixture's footprint or turn, in place, keeping it lined up with
 * the cells round where it was. `patch` holds any of w, h, rot. True when
 * anything changed.
 */
export function reshapeFixture(it, patch, grid) {
  if (!isFixture(it)) return false;
  const was = JSON.stringify(fixturePose(it));
  const s = fixtureShape(it);
  it.w = whole(patch.w ?? s.w, s.w);
  it.h = whole(patch.h ?? s.h, s.h);
  it.rot = ROTS.includes(Number(patch.rot)) ? Number(patch.rot) : s.rot;
  const { fw, fh } = footprintSize(it);
  const p = snapFixture(it.x, it.y, fw, fh, grid);
  it.x = p.x; it.y = p.y;
  return JSON.stringify(fixturePose(it)) !== was;
}

/** A quarter turn clockwise, as a patch for reshapeFixture. */
export const turnPatch = it => ({ rot: (fixtureShape(it).rot + 90) % 360 });

/** A short name for a toast: "a chest". */
export function fixtureName(it) {
  const spec = fixtureSpec(fixtureShape(it).type);
  const word = (spec?.label || 'object').toLowerCase();
  return (/^[aeiou]/.test(word) ? 'an ' : 'a ') + word;
}
