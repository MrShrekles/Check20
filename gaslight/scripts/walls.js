/* What stands between two neighbouring cells (B5).

   A wall is any of:
   - an edge where two different regions meet (a room's edge; empty space is
     the region "outside", so a room's outer edge counts);
   - an edge the Narrator drew with the Wall tool, inside a room or between
     two, kept in `light.walls` under the same key a door uses.

   A door on either kind opens it while it is open. Everything that asks "can
   I get from this cell to that one" (the room flood, the player's walk in
   arrival.js, the line of sight in sight.js) asks here, so a drawn wall and a
   room edge always behave the same.

   No DOM and no `state`: a scene's `light` comes in as an argument. */

import { ckey } from './geometry.js';

/** dir is 'e' (edge to cx+1) or 's' (edge to cy+1). */
export const edgeKey = (cx, cy, dir) => cx + ',' + cy + ',' + dir;

/** The key of the edge between two neighbouring cells, or null when they are not neighbours. */
export function edgeBetween(ax, ay, bx, by) {
  if (ay === by) {
    if (bx === ax + 1) return edgeKey(ax, ay, 'e');
    if (ax === bx + 1) return edgeKey(bx, by, 'e');
  } else if (ax === bx) {
    if (by === ay + 1) return edgeKey(ax, ay, 's');
    if (ay === by + 1) return edgeKey(bx, by, 's');
  }
  return null;
}

/** The two cells either side of an edge key. */
export function edgeCells(k) {
  const [cx, cy, dir] = String(k).split(',');
  const x = +cx, y = +cy;
  return dir === 'e' ? [{ cx: x, cy: y }, { cx: x + 1, cy: y }] : [{ cx: x, cy: y }, { cx: x, cy: y + 1 }];
}

/** True for a well formed edge key: two whole numbers and 'e' or 's'. */
export const isEdgeKey = k => /^-?\d+,-?\d+,[es]$/.test(String(k));

const regionOf = (light, x, y) => light?.cells?.[ckey(x, y)] ?? null;

/**
 * Is the step between two neighbouring cells walled?
 *
 * A room edge or a drawn wall, unless an open door sits on that edge. Two
 * cells that are not neighbours have no single step between them: walled when
 * their regions differ, as `wallBetween` always said.
 */
export function stepBlocked(light, ax, ay, bx, by) {
  const ek = edgeBetween(ax, ay, bx, by);
  const differ = regionOf(light, ax, ay) !== regionOf(light, bx, by);
  if (!ek) return differ;
  if (!differ && !light?.walls?.[ek]) return false;
  return !light?.doors?.[ek]?.open;
}

/** True when the scene has drawn walls. */
export const hasWalls = light => !!light?.walls && Object.keys(light.walls).length > 0;

/** True when the scene has rooms or drawn walls: anything that can be dark or hold a token. */
export const hasStructure = light =>
  (!!light?.cells && Object.keys(light.cells).length > 0) || hasWalls(light);

/**
 * Does an edge hold a wall a door may sit on? A room edge (a room on at least
 * one side) or a drawn wall.
 */
export function doorFits(light, k) {
  if (light?.walls?.[k]) return true;
  const [a, b] = edgeCells(k);
  return regionOf(light, a.cx, a.cy) !== null || regionOf(light, b.cx, b.cy) !== null;
}

/**
 * Add or take off one drawn wall. `on` true adds, false removes. Returns true
 * when it changed anything. A door left on an edge that is now no wall at all
 * is the caller's to clear (lighting.js cleanDoors).
 */
export function setWall(light, k, on) {
  if (!light || !isEdgeKey(k)) return false;
  if (!light.walls || typeof light.walls !== 'object') light.walls = {};
  const had = !!light.walls[k];
  if (on === had) return false;
  if (on) light.walls[k] = true; else delete light.walls[k];
  return true;
}
