/* Picking: which item or door sits under a world point. */

import { state } from './state.js';
import {
  distToSeg, itemBounds, drawnY, discY, discR, standRadii, tokenLift, backdropRect,
} from './geometry.js';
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

/** Whether this one item is under the point, as it is drawn. */
export function hitsItem(it, wx, wy) {
  const tol = Math.max(6 / state.cam.z, 4);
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
    if ((wx - it.x) ** 2 + (wy - discY(it)) ** 2 <= r * r) return true;
    if (tokenLift(it) > 0) {
      const { rx, ry } = standRadii(it);
      const nx = (wx - it.x) / rx, ny = (wy - drawnY(it)) / ry;
      if (nx * nx + ny * ny <= 1) return true;
    }
    return false;
  }
  if (it.kind === 'lamp') {
    const r = Math.max(12 / state.cam.z, 10);
    return (wx - it.x) ** 2 + (wy - it.y) ** 2 <= r * r;
  }
  if (it.kind === 'shape') {
    return wx >= it.x - tol && wx <= it.x + it.w + tol && wy >= it.y - tol && wy <= it.y + it.h + tol;
  }
  if (it.kind === 'ellipse') {
    const nx = (wx - (it.x + it.w / 2)) / (it.w / 2 || 1), ny = (wy - (it.y + it.h / 2)) / (it.h / 2 || 1);
    return nx * nx + ny * ny <= 1.15;
  }
  if (it.kind === 'line') {
    return distToSeg(wx, wy, it.x, it.y, it.x2, it.y2) <= (it.width || 3) / 2 + tol;
  }
  if (it.kind === 'stroke') {
    for (let j = 0; j < it.pts.length - 1; j++) {
      if (distToSeg(wx, wy, it.pts[j][0], it.pts[j][1], it.pts[j + 1][0], it.pts[j + 1][1]) <= (it.width || 3) / 2 + tol) return true;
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
      if (distToSeg(wx, wy, a[0], a[1], b[0], b[1]) <= (it.width || 3) / 2 + tol) return true;
      if (hasFill(it) && pointInPoly(wx, wy, it.pts)) return true;
    }
    return false;
  }
  if (it.kind === 'text') {
    const b = itemBounds(it);
    return wx >= b.x && wx <= b.x + b.w && wy >= b.y && wy <= b.y + b.h;
  }
  // A map or a prop is its whole rectangle: the art is opaque to the hand.
  if (it.kind === 'image') {
    const r = backdropRect(it);
    return wx >= r.x && wx <= r.x + r.w && wy >= r.y && wy <= r.y + r.h;
  }
  return false;
}

/** Topmost item at the point, searched back to front. layerId narrows the
    search to one layer; null searches all of them. Only what is drawn can be
    hit. */
export function hitTest(wx, wy, layerId) {
  const items = state.items;
  const shown = new Map(state.layers.map(L => [L.id, layerShown(L)]));
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (layerId && it.layerId !== layerId) continue;
    if (!shown.get(it.layerId)) continue;
    if (hitsItem(it, wx, wy)) return it;
  }
  return null;
}

/* ---- what a click reaches ----

   Select used to look on the active layer first, and the active layer was a
   filter you had to remember to change: drop a map, move a token, draw a line,
   and that was three trips to the Layers panel, with the wrong choice failing
   quietly as a click on nothing. Layers still decide what is drawn over what,
   what is hidden and what players may see. They no longer decide what the
   pointer can reach; the active layer only says where NEW things land.

   So a click looks through every visible, unlocked layer, and when several
   things are under it the kind decides: tokens, then drawings, then map art.
   A token standing on a drawing standing on a map is what you meant three
   times out of four, and the fourth is what cycling is for. */

/** Which tier of the precedence an item is in: lower wins. */
export const pickTier = it =>
  (it.kind === 'token' || it.kind === 'lamp' ? 0 : it.kind === 'image' ? 2 : 1);

/**
 * Everything under the point that a click could take, best first.
 *
 * Tokens, then drawings, then images; within a tier, the one drawn on top —
 * the higher layer, then the later item. Hidden layers never answer, and
 * locked ones only when `locked` says so (the ruler wants a locked token as a
 * place to measure from, the hand does not want it as a thing to drag).
 * `allow` narrows it further: a player's is "my own token".
 */
export function pickStack(wx, wy, { allow = null, locked = false } = {}) {
  const order = new Map(state.layers.map((L, i) => [L.id, i]));
  const byId = new Map(state.layers.map(L => [L.id, L]));
  const found = [];
  state.items.forEach((it, i) => {
    const L = byId.get(it.layerId);
    if (!layerShown(L)) return;
    if (L.locked && !locked) return;
    if (allow && !allow(it)) return;
    if (!hitsItem(it, wx, wy)) return;
    found.push({ it, tier: pickTier(it), layer: order.get(it.layerId), i });
  });
  found.sort((a, b) => a.tier - b.tier || b.layer - a.layer || b.i - a.i);
  return found.map(f => f.it);
}

/** The best thing under the point on any visible layer, locked or not. What
    the ruler and the hover read; a click goes through `pickStack`. */
export const pick = (wx, wy) => pickStack(wx, wy, { locked: true })[0] || null;

/**
 * Which item in a stack a press takes, and what a click there would move on to.
 *
 * A plain press takes the best. A second press on the same spot, while the
 * thing it took last time is still selected, keeps hold of that thing — so it
 * can be dragged — and hands back the next one down as `next`, for the caller
 * to select if the press turns out to be a click. Alt goes straight past
 * whatever is selected (or past the top, when nothing in the stack is) to
 * the one underneath. Both wrap round to the top.
 *
 * @returns {{ item: object|null, next: object|null }}
 */
export function chooseFromStack(stack, current, { alt = false, again = false } = {}) {
  const n = stack?.length || 0;
  if (!n) return { item: null, next: null };
  const i = current ? stack.indexOf(current) : -1;
  if (alt) return { item: stack[i >= 0 ? (i + 1) % n : Math.min(1, n - 1)], next: null };
  if (again && i >= 0) return { item: current, next: n > 1 ? stack[(i + 1) % n] : null };
  return { item: stack[0], next: null };
}

/**
 * The layer that is in the way when a click finds nothing it may take: the
 * topmost visible, LOCKED layer with something under the point. Null when the
 * floor really is empty. The one case where "why did my click find nothing"
 * survives selecting across layers, and it is worth saying out loud.
 */
export function lockedUnder(wx, wy) {
  const hit = pickStack(wx, wy, { locked: true })
    .find(it => state.layers.find(L => L.id === it.layerId)?.locked);
  return hit ? state.layers.find(L => L.id === hit.layerId) : null;
}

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
