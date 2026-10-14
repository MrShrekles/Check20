/* Picking: which item or door sits under a world point. */

import { state } from './state.js';
import { distToSeg, itemBounds, drawnY, discY, discR, standRadii, tokenLift } from './geometry.js';
import { pointInPoly, hasFill } from './drawing.js';

/* Whether a layer's items are on screen for whoever is looking. The same two
   tests the renderer's layer loop makes, and they have to stay the same two:
   a token on a hidden layer was invisible and still clickable, so a click
   aimed at the empty floor picked it up, and a player-view preview could open
   the card of something on a narrator-only layer it was not showing. */
export function layerShown(L) {
  if (!L || !L.visible) return false;
  return !(L.narrator && state.playerView);
}

/** Topmost item at the point, searched back to front. layerId narrows the
    search to one layer; null searches all of them. Only what is drawn can be
    hit. */
export function hitTest(wx, wy, layerId) {
  const g = state.grid.size;
  const tol = Math.max(6 / state.cam.z, 4);
  const items = state.items;
  const shown = new Map(state.layers.map(L => [L.id, layerShown(L)]));
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (layerId && it.layerId !== layerId) continue;
    if (!shown.get(it.layerId)) continue;
    if (it.kind === 'token') {
      /* Tested where it is drawn, not where it stands: a flying token is above
         its own square and an isometric one is lifted off its mark on the
         floor, and clicking the picture is what anyone does.

         The mark counts too. It is drawn, it is the size of a cell, and it is
         the part that says where the creature is — so somebody aiming at it is
         aiming at that token, not at whatever is behind it. On a square grid
         there is no lift, the two shapes are the same circle, and the second
         test never fires. */
      const r = discR(it);
      if ((wx - it.x) ** 2 + (wy - discY(it)) ** 2 <= r * r) return it;
      if (tokenLift(it) > 0) {
        const { rx, ry } = standRadii(it);
        const nx = (wx - it.x) / rx, ny = (wy - drawnY(it)) / ry;
        if (nx * nx + ny * ny <= 1) return it;
      }
    } else if (it.kind === 'lamp') {
      const r = Math.max(12 / state.cam.z, 10);
      if ((wx - it.x) ** 2 + (wy - it.y) ** 2 <= r * r) return it;
    } else if (it.kind === 'shape') {
      if (wx >= it.x - tol && wx <= it.x + it.w + tol && wy >= it.y - tol && wy <= it.y + it.h + tol) return it;
    } else if (it.kind === 'ellipse') {
      const nx = (wx - (it.x + it.w / 2)) / (it.w / 2 || 1), ny = (wy - (it.y + it.h / 2)) / (it.h / 2 || 1);
      if (nx * nx + ny * ny <= 1.15) return it;
    } else if (it.kind === 'line') {
      if (distToSeg(wx, wy, it.x, it.y, it.x2, it.y2) <= (it.width || 3) / 2 + tol) return it;
    } else if (it.kind === 'stroke') {
      for (let j = 0; j < it.pts.length - 1; j++) {
        if (distToSeg(wx, wy, it.pts[j][0], it.pts[j][1], it.pts[j + 1][0], it.pts[j + 1][1]) <= (it.width || 3) / 2 + tol) return it;
      }
      /* A closed polygon is picked by its edges, and by its middle when it has
         a fill. That is the difference you can see: a washed zone is a thing
         lying on the map and you grab it anywhere, while an outline is a line
         round other things and clicking inside it should reach them, not it.

         The closing edge is tested here because the loop above stops one short
         of it - without this, the one edge the polygon tool draws for you is
         the one you cannot grab. */
      if (it.closed && it.pts.length > 2) {
        const a = it.pts[it.pts.length - 1], b = it.pts[0];
        if (distToSeg(wx, wy, a[0], a[1], b[0], b[1]) <= (it.width || 3) / 2 + tol) return it;
        if (hasFill(it) && pointInPoly(wx, wy, it.pts)) return it;
      }
    } else if (it.kind === 'text') {
      const b = itemBounds(it);
      if (wx >= b.x && wx <= b.x + b.w && wy >= b.y && wy <= b.y + b.h) return it;
    }
  }
  return null;
}

/** Prefer the active layer, then fall back to anything. */
export const pick = (wx, wy) => hitTest(wx, wy, state.activeLayerId) || hitTest(wx, wy, null);

export function doorHit(wx, wy) {
  const g = state.grid.size;
  const tol = Math.max(10 / state.cam.z, g * .2);
  for (const k of Object.keys(state.light.doors)) {
    const [cx, cy, dir] = k.split(','); const x = +cx, y = +cy;
    const mx = dir === 'e' ? (x + 1) * g : x * g + g / 2;
    const my = dir === 'e' ? y * g + g / 2 : (y + 1) * g;
    if (Math.hypot(wx - mx, wy - my) < tol) return k;
  }
  return null;
}
