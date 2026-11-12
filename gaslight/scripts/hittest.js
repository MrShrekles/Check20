/* Picking: which item or door sits under a world point. */

import { state, groupOf, groupLayerOf } from './state.js';
import {
  distToSeg, itemBounds, drawnY, discY, discR, standRadii, tokenLift, backdropRect,
  cellCorners, DOOR_EDGE, isoGrid,
} from './geometry.js';
import { pointInPoly, hasFill } from './drawing.js';
import { itemLocked } from './itemflags.js';
import { fixtureHit } from './fixtures.js';
import { standsUp, pickOrder, TALL_DRAWING } from './depth.js';

/* Whether a layer's items are on screen for whoever is looking. The same two
   tests the renderer's layer loop makes, and they have to stay the same two:
   a token on a hidden layer was invisible and still clickable, so a click
   aimed at the empty floor picked it up, and a player-view preview could open
   the card of something on a narrator-only layer it was not showing. */
export function layerShown(L) {
  if (!L || !L.visible) return false;
  return !(L.narrator && state.playerView);
}

/* The same question for one item (B4): its group is shown, and it is not a
   Narrator-only item on a screen showing the players' view. The group comes
   from what the item is, not from its stored layer id. */
export function itemShown(it, layers = state.layers) {
  if (!it) return false;
  if (it.narrator && state.playerView) return false;
  return layerShown(groupLayerOf(it, layers));
}

/** Shown, in a group that is not locked, and not locked itself
    (fix-table-ui): what a hand may take. */
export function itemFree(it, layers = state.layers) {
  return itemShown(it, layers) && !groupLayerOf(it, layers)?.locked && !itemLocked(it);
}

/**
 * Why the hand may not take `it`, for a toast, or '' when it may. The group's
 * lock is named first: unlocking the item would not free it.
 */
export function lockReason(it, layers = state.layers) {
  const L = it && groupLayerOf(it, layers);
  if (L?.locked) return `${L.name} is locked. Unlock it in Layers.`;
  if (itemLocked(it)) return 'That is locked. Open it and press Unlock to move or erase it.';
  return '';
}

/**
 * Whether a point is on a drawing standing up on an iso map (B19), as it is
 * drawn: a block or drum from its box up, a wall piece over a line or each
 * leg of a stroke, a lid over a polygon. Solid: a click anywhere on it finds it.
 */
export function hitsTall(it, wx, wy) {
  const H = TALL_DRAWING * state.grid.size;
  const quad = (a, b) => [[a[0], a[1]], [b[0], b[1]], [b[0], b[1] - H], [a[0], a[1] - H]];
  if (it.kind === 'shape' || it.kind === 'ellipse') {
    const b = itemBounds(it);
    return wx >= b.x && wx <= b.x + b.w && wy >= b.y - H && wy <= b.y + b.h;
  }
  if (it.kind === 'line') return pointInPoly(wx, wy, quad([it.x, it.y], [it.x2, it.y2]));
  if (it.kind === 'stroke' && it.pts?.length > 1) {
    const pts = it.pts;
    for (let i = 0; i < pts.length - 1; i++) if (pointInPoly(wx, wy, quad(pts[i], pts[i + 1]))) return true;
    if (it.closed && pts.length > 2) {
      if (pointInPoly(wx, wy, quad(pts[pts.length - 1], pts[0]))) return true;
      if (pointInPoly(wx, wy, pts.map(p => [p[0], p[1] - H]))) return true;
    }
  }
  return false;
}

/** Whether this one item is under the point, as it is drawn. */
export function hitsItem(it, wx, wy) {
  const tol = Math.max(6 / state.cam.z, 4);
  // A fixture stands by its own rule (fixtureHit, below); a drawing marked to stand up here.
  if (it.kind !== 'fixture' && standsUp(it, isoGrid()) && hitsTall(it, wx, wy)) return true;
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
  /* A fixture (B18), and an old lamp drawn as one: its footprint, and on an
     iso map what stands up from it. */
  if (it.kind === 'fixture' || it.kind === 'lamp') return fixtureHit(it, wx, wy, state.grid);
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
    search to one group; null searches all of them. Only what is drawn can be
    hit. */
export function hitTest(wx, wy, layerId) {
  const items = state.items;
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (layerId && groupLayerOf(it)?.id !== layerId) continue;
    if (!itemShown(it)) continue;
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

/** Which tier of the precedence an item is in: lower wins. Tokens, then
    Fixtures (lamps, props, drawings), then Room (map art). The group comes
    from what the item is (B4), so no item is ever out of reach for sitting
    in the "wrong" one. */
const TIER = { token: 0, draw: 1, map: 2 };
export const pickTier = it => TIER[groupOf(it)] ?? 1;

/**
 * Everything under the point that a click could take, best first.
 *
 * Tokens, then drawings, then images; within a tier, the one drawn on top —
 * the higher layer, then the later item. Hidden layers never answer, and
 * locked ones only when `locked` says so (the ruler wants a locked token as a
 * place to measure from, the hand does not want it as a thing to drag). A
 * locked item (`it.locked`, fix-table-ui) is passed over the same way.
 * `allow` narrows it further: a player's is "my own token".
 */
export function pickStack(wx, wy, { allow = null, locked = false } = {}) {
  const found = [];
  state.items.forEach((it, i) => {
    if (!itemShown(it)) return;
    if (!locked && (groupLayerOf(it)?.locked || itemLocked(it))) return;
    if (allow && !allow(it)) return;
    if (!hitsItem(it, wx, wy)) return;
    found.push({ it, tier: pickTier(it), i });
  });
  /* Square: the tier, then the one drawn last. Iso (B19): tokens and what
     stands up are one tier in the painter's order, so a pillar in front of a
     token takes the click where it covers the token's disc. */
  return pickOrder(found, { iso: isoGrid(), boundsOf: itemBounds });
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
  const hit = pickStack(wx, wy, { locked: true }).find(it => groupLayerOf(it)?.locked);
  return hit ? groupLayerOf(hit) : null;
}

/**
 * A locked item (fix-table-ui) under the point, in a group that is not
 * locked: what a click that found nothing to take was aimed at. The click
 * opens its card or panel, which is where Unlock is. Null when there is none.
 */
export function lockedItemAt(wx, wy) {
  return pickStack(wx, wy, { locked: true })
    .find(it => itemLocked(it) && !groupLayerOf(it)?.locked) || null;
}

/** The middle of a door's edge, in world units, on either grid. */
export function doorMid(k) {
  const [cx, cy, dir] = String(k).split(',');
  const i = DOOR_EDGE[dir] ?? 1;
  const c = cellCorners(+cx, +cy);
  const a = c[i], b = c[(i + 1) % 4];
  return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
}

/* The door under the point, measured from the middle of its edge. It used to
   work the middle out as a square would (x * g + g / 2), so on an isometric
   scene a click on a drawn door missed it and a click on empty floor could
   open one (B4). `cellCorners` answers for both shapes. Doors are fixtures:
   with the Fixtures group hidden or locked, none answers. */
export function doorHit(wx, wy) {
  const F = state.layers.find(L => L.type === 'draw');
  if (F && (!layerShown(F) || F.locked)) return null;
  const g = state.grid.size;
  const tol = Math.max(10 / state.cam.z, g * .2);
  let best = null;
  for (const k of Object.keys(state.light.doors)) {
    const m = doorMid(k);
    const d = Math.hypot(wx - m.x, wy - m.y);
    if (d < tol && (!best || d < best.d)) best = { d, k };
  }
  return best ? best.k : null;
}
