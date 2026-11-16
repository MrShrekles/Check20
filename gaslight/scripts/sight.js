/* Line of sight (B5, "Lamplight").

   Walls are cell edges, so a sight line is a walk from cell to cell: start in
   the middle of one cell, head straight for the middle of another, and step
   across each edge the line crosses. Any step that walls.js says is walled
   (a room edge, a drawn wall, a shut door) ends the line.

   The walk is done in cell coordinates (cx, cy). An isometric scene's cells
   are the same lattice drawn as diamonds, which is a straight stretch of the
   square one, and a stretch keeps straight lines straight: the same cells are
   crossed on both grids, so both answer every question here alike.

   A line that passes exactly through a corner touches two edges at once. It
   is blocked only when both ways round that corner are walled, so a wall that
   ends at a corner does not cast a hairline shadow, and two walls meeting at
   a corner cannot be seen between.

   No DOM, no `state`: everything comes in as arguments. */

import { ckey } from './geometry.js';
import { stepBlocked } from './walls.js';

/** What a token sees with no character behind it, and how far a lamp lights, in ft. */
export const BASE_SIGHT_FT = 30;
export const LAMP_FT = 30;

/** 'sight' (line of sight, B5) or 'rooms' (the old room flood). A scene with no mode is an old one: rooms. */
export const lightMode = light => (light?.mode === 'sight' ? 'sight' : 'rooms');

/**
 * Feet to cells by the scene's scale. Never under 1 cell, so a token always
 * sees its neighbours; a scale that is not a positive number counts as 5 ft.
 */
export function feetToCells(ft, per = 5) {
  const p = Number(per) > 0 ? Number(per) : 5;
  return Math.max(1, (Number(ft) || 0) / p);
}

/** Can a line from the middle of cell a reach the middle of cell b? */
export function lineClear(light, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const nx = Math.abs(dx), ny = Math.abs(dy);
  const sx = Math.sign(dx), sy = Math.sign(dy);
  let x = ax, y = ay, ix = 0, iy = 0;
  while (ix < nx || iy < ny) {
    /* Which edge comes first: the next one across x, at (ix + 1/2) / nx of
       the way, or the next across y, at (iy + 1/2) / ny. Compared crossed
       over, in whole numbers, so a corner is an exact tie. */
    const t = (1 + 2 * ix) * ny - (1 + 2 * iy) * nx;
    if (t === 0) {
      const viaX = stepBlocked(light, x, y, x + sx, y) || stepBlocked(light, x + sx, y, x + sx, y + sy);
      const viaY = stepBlocked(light, x, y, x, y + sy) || stepBlocked(light, x, y + sy, x + sx, y + sy);
      if (viaX && viaY) return false;
      x += sx; y += sy; ix++; iy++;
    } else if (t < 0) {
      if (stepBlocked(light, x, y, x + sx, y)) return false;
      x += sx; ix++;
    } else {
      if (stepBlocked(light, x, y, x, y + sy)) return false;
      y += sy; iy++;
    }
  }
  return true;
}

/**
 * The cells within `r` cells of (cx, cy), middle to middle, that a line from
 * it reaches. Added to `out` (a Set of "cx,cy" keys), which is returned.
 */
export function sightCells(light, cx, cy, r, out = new Set()) {
  const R = Math.floor(r + 1e-9), r2 = r * r + 1e-6;
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      if (dx * dx + dy * dy > r2) continue;
      const k = ckey(cx + dx, cy + dy);
      if (out.has(k)) continue;
      if (lineClear(light, cx, cy, cx + dx, cy + dy)) out.add(k);
    }
  }
  return out;
}

/**
 * What the party sees.
 *
 * Each viewer `{ cx, cy, r }` sees what its sight lines reach within its own
 * radius. A lamp `{ cx, cy }` lights what its lines reach within `lampR`, and
 * a lit cell beyond a viewer's radius is seen too if a line from that viewer
 * reaches it. No viewers, nothing seen: a lamp alone shows nobody anything.
 *
 * @returns {Set<string>} "cx,cy" keys
 */
export function visibleCells(light, viewers = [], lamps = [], lampR = 6) {
  const vis = new Set();
  for (const v of viewers) sightCells(light, v.cx, v.cy, v.r, vis);
  if (!viewers.length) return vis;
  for (const l of lamps) {
    for (const k of sightCells(light, l.cx, l.cy, lampR)) {
      if (vis.has(k)) continue;
      const i = k.indexOf(',');
      const x = +k.slice(0, i), y = +k.slice(i + 1);
      if (viewers.some(v => lineClear(light, v.cx, v.cy, x, y))) vis.add(k);
    }
  }
  return vis;
}

/**
 * The part of what is seen that is seen clearly (ruled 2026-11-15, R9).
 *
 * A token sees as far as its low-light distance and no further; the outer
 * half of that is dim. So a visible cell is clear when it is within half the
 * radius of some viewer whose line reaches it, or when a lamp lights it.
 * Everything else in `visible` is dim: seen, but drawn darker.
 *
 * @returns {Set<string>} the clear cells, a subset of `visible`
 */
export function clearCells(light, visible, viewers = [], lamps = [], lampR = 6) {
  const near = new Set();
  for (const v of viewers) sightCells(light, v.cx, v.cy, Math.max(1, v.r / 2), near);
  for (const l of lamps) sightCells(light, l.cx, l.cy, lampR, near);
  const out = new Set();
  for (const k of near) if (visible.has(k)) out.add(k);
  return out;
}

/**
 * Add what is visible now to what has been seen (`light.seen`, "cx,cy" to 1).
 * Returns how many cells were new.
 */
export function rememberSeen(seen, visible) {
  let added = 0;
  for (const k of visible) if (!seen[k]) { seen[k] = 1; added++; }
  return added;
}

/**
 * Where a player may drop a token (B3 "revealed"): what is visible now and,
 * by line of sight, what has been seen. Rooms only: what is lit.
 */
export function revealedSet(light, visible) {
  if (lightMode(light) !== 'sight') return visible;
  const out = new Set(visible);
  for (const k in light?.seen || {}) out.add(k);
  return out;
}
