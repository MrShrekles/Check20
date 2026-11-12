/* Rooms, doors and which cells a light source can reach.

   A room is a set of grid cells sharing a region id. Light floods freely
   inside a region and crosses into another region only through an open door. */

import { state, computed, groupLayerOf } from './state.js';
import { cellOf, ckey, cellEdgeMid, cellCorners } from './geometry.js';
import { edgeKey, stepBlocked } from './walls.js';

/* The edge key lives in walls.js since B5 (drawn walls use it too); it is
   passed on from here so the modules that always imported it here still do. */
export { edgeKey };

export const regionAt = (cx, cy) => state.light.cells[ckey(cx, cy)] ?? null;

/* The renderer walks every room cell twice a frame. Parsing "12,-4" back into
   numbers each time showed up in profiles, so the parsed form is cached and
   rebuilt only when the cell map actually changes. */
export function invalidateRooms() { computed.roomsDirty = true; }

export function roomCells() {
  if (computed.roomsDirty) {
    const out = [];
    for (const k in state.light.cells) {
      const c = k.indexOf(',');
      out.push([+k.slice(0, c), +k.slice(c + 1), state.light.cells[k]]);
    }
    computed.rooms = out;
    const walls = [];
    for (const k in state.light.walls || {}) {
      const [x, y, dir] = k.split(',');
      walls.push([+x, +y, dir]);
    }
    computed.walls = walls;
    computed.roomsDirty = false;
  }
  return computed.rooms;
}

/** The drawn walls (B5), parsed: [cx, cy, 'e'|'s']. Same cache as the rooms. */
export function wallEdges() {
  roomCells();
  return computed.walls || [];
}

export function addRoomRect(c0x, c0y, c1x, c1y) {
  const L = state.light;
  const xs = Math.min(c0x, c1x), xe = Math.max(c0x, c1x);
  const ys = Math.min(c0y, c1y), ye = Math.max(c0y, c1y);
  // find overlapped regions
  const hit = new Set();
  for (let x = xs; x <= xe; x++) for (let y = ys; y <= ye; y++) {
    const r = regionAt(x, y); if (r !== null) hit.add(r);
  }
  let target;
  if (hit.size === 0) { target = 'r' + (L.nextRegion++); }
  else {
    const arr = [...hit]; target = arr[0];
    if (arr.length > 1) {
      for (const k in L.cells) if (hit.has(L.cells[k])) L.cells[k] = target;
    }
  }
  for (let x = xs; x <= xe; x++) for (let y = ys; y <= ye; y++) L.cells[ckey(x, y)] = target;
  invalidateRooms(); cleanDoors(); computeLight();
}

export function cutRoomRect(c0x, c0y, c1x, c1y) {
  const L = state.light;
  const xs = Math.min(c0x, c1x), xe = Math.max(c0x, c1x);
  const ys = Math.min(c0y, c1y), ye = Math.max(c0y, c1y);
  for (let x = xs; x <= xe; x++) for (let y = ys; y <= ye; y++) delete L.cells[ckey(x, y)];
  invalidateRooms(); cleanDoors(); computeLight();
}

/** Drop doors left floating after their rooms were cut away. A door on a
    drawn wall (B5) stays: the wall is still there to hold it. */
export function cleanDoors() {
  const L = state.light;
  for (const k of Object.keys(L.doors)) {
    if (L.walls?.[k]) continue;
    const [cx, cy, dir] = k.split(',');
    const x = +cx, y = +cy;
    const a = regionAt(x, y);
    const b = dir === 'e' ? regionAt(x + 1, y) : regionAt(x, y + 1);
    if (a === null && b === null) delete L.doors[k];
  }
}

/**
 * The edge nearest a world point, or null if none is near enough.
 *
 * Measured from the middles of the cell's four edges rather than from its
 * sides, because a diamond has no sides that are "left" or "top" — and the
 * distance to a midpoint answers the same question for both shapes without
 * knowing which it is looking at.
 *
 * Each edge is named by whichever of its two cells owns the key, so a door
 * placed from either side is the same door.
 */
export function nearestEdge(wx, wy) {
  const { cx, cy } = cellOf(wx, wy);

  /* Edge index -> the key that names it. 0 and 3 belong to the neighbour, as
     'south' of the cell above and 'east' of the cell to the left. */
  const keys = [
    edgeKey(cx, cy - 1, 's'),
    edgeKey(cx, cy, 'e'),
    edgeKey(cx, cy, 's'),
    edgeKey(cx - 1, cy, 'e'),
  ];

  /* "Too central" is measured against the cell's own size. It was a flat
     0.35 of the grid size, which on a square is 70% of the way from an edge
     to the middle - and on a diamond, whose edge middles are only 0.28 of the
     grid size from its centre, is further than the middle itself, so a click
     dead in the centre of an iso cell still placed a door (B4). */
  const corners = cellCorners(cx, cy);
  const mid = corners.reduce((a, p) => ({ x: a.x + p[0] / 4, y: a.y + p[1] / 4 }), { x: 0, y: 0 });
  let best = null, reach = 0;
  for (let i = 0; i < 4; i++) {
    const m = cellEdgeMid(cx, cy, i);
    const d = Math.hypot(wx - m.x, wy - m.y);
    reach = Math.max(reach, Math.hypot(m.x - mid.x, m.y - mid.y));
    if (!best || d < best.d) best = { d, k: keys[i] };
  }
  return best && best.d < reach * .7 ? best.k : null;
}

export function edgeSides(k) {
  const [cx, cy, dir] = k.split(',');
  const x = +cx, y = +cy;
  return dir === 'e'
    ? [{ x, y }, { x: x + 1, y }]
    : [{ x, y }, { x, y: y + 1 }];
}

export function computeLight() {
  const lit = new Set();
  computed.litCells = lit;
  const L = state.light;
  if (!L.enabled) return;

  /* Seeds: tokens and lamps in a shown group. A Narrator-only one lights
     nothing, or the light would tell the players it is there. */
  const seeds = [];
  for (const it of state.items) {
    if (it.kind !== 'token' && it.kind !== 'lamp') continue;
    if (it.narrator) continue;
    const lay = groupLayerOf(it);
    if (!lay || !lay.visible) continue;
    seeds.push(it);
  }

  for (const s of seeds) {
    const { cx, cy } = cellOf(s.x, s.y);
    if (regionAt(cx, cy) === null) continue;
    const start = ckey(cx, cy);
    if (lit.has(start)) continue;
    const q = [[cx, cy]]; const seen = new Set([start]);
    while (q.length) {
      const [x, y] = q.pop();
      lit.add(ckey(x, y));
      /* A room edge or a drawn wall stops the flood unless an open door
         sits on it (walls.js). Outside is never lit. */
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        const nk = ckey(nx, ny);
        if (seen.has(nk)) continue;
        if (regionAt(nx, ny) === null) continue;
        if (stepBlocked(L, x, y, nx, ny)) continue;
        seen.add(nk); q.push([nx, ny]);
      }
    }
  }
}
