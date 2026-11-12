/* Standing objects on an isometric map (B19). Pure: what stands up, the
   order things are painted in, and the order a click finds them in.

   On a square map nothing here changes anything: the groups paint bottom to
   top (Room, Fixtures, Tokens), each in the order of `state.items` (B4).

   On an iso map a tall thing stands up from the floor, so it can hide a token
   behind it, and a token in front of it hides it. The Fixtures group still
   paints first, but only its flat things (rugs, trapdoors, drawings, props).
   What stands up is held back and painted with the tokens, all of them in one
   order by where they stand on the ground: further up the screen first (the
   painter's order), ties left first. Group show/hide and lock are untouched;
   only the paint order mixes. */

import { groupOf } from './state.js';
import { isFixture, fixtureSpec, fixtureShape } from './fixtures.js';

/** Drawn kinds the Narrator may mark "Stands up" (`tall: true`). */
export const TALL_KINDS = new Set(['shape', 'ellipse', 'line', 'stroke']);

/** Whether this drawing kind can be marked to stand up. */
export const canStand = it => TALL_KINDS.has(it?.kind);

/** How high a drawing marked "Stands up" is drawn, in cells. */
export const TALL_DRAWING = .9;

/**
 * Whether an item stands up and hides what is behind it. Only on an iso map:
 * pillars, statues, bookshelves and torches on their stands, and any drawing
 * marked "Stands up".
 */
export function standsUp(it, iso) {
  if (!iso || !it) return false;
  if (isFixture(it)) return !!fixtureSpec(fixtureShape(it).type)?.tall;
  return it.tall === true && canStand(it);
}

/**
 * Where an item stands on the ground, for the painter's order: a token's own
 * point (not where a flying one is drawn), anything else the middle of its
 * box. `boundsOf(it)` gives the box (geometry's itemBounds).
 */
export function groundPoint(it, boundsOf) {
  if (it?.kind === 'token' || it?.kind === 'lamp') return { x: +it.x || 0, y: +it.y || 0 };
  const b = boundsOf?.(it);
  if (isFixture(it) || !b) return { x: +it.x || 0, y: +it.y || 0 };
  return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
}

/* Further up the screen first; then left first; at the very same spot a
   token after the thing it stands on, so it is never lost inside it; then
   the order of the items. */
function compare(a, b) {
  return a.p.y - b.p.y || a.p.x - b.p.x || a.tok - b.tok || a.i - b.i;
}

/**
 * Items in the painter's order, back to front.
 * @param {object[]} list    the items to order
 * @param {(it) => object} boundsOf
 * @param {object[]} [all]   the whole item list, for the tie by item order
 */
export function depthOrder(list, boundsOf, all = list) {
  return (list || [])
    .map(it => ({ it, p: groundPoint(it, boundsOf), tok: it.kind === 'token' ? 1 : 0, i: all.indexOf(it) }))
    .sort(compare)
    .map(r => r.it);
}

/**
 * Everything to paint, bottom to top, each with its group.
 *
 * @param {object[]} items   state.items
 * @param {object[]} layers  the three groups (B4)
 * @param {{ iso?: boolean, playerView?: boolean, boundsOf?: Function }} opts
 * @returns {{ it: object, layer: object }[]}
 */
export function paintOrder(items, layers, { iso = false, playerView = false, boundsOf = null } = {}) {
  const out = [];
  const shown = L => !!L && L.visible && !(L.narrator && playerView);
  const groups = (layers || []).filter(shown);
  const standing = [];
  for (const L of groups) {
    for (const it of items || []) {
      if (groupOf(it) !== L.type) continue;
      // Held back to be painted with the tokens.
      if (iso && (L.type === 'token' || standsUp(it, iso))) { standing.push({ it, layer: L }); continue; }
      out.push({ it, layer: L });
    }
  }
  if (!standing.length) return out;
  const layerOf = new Map(standing.map(s => [s.it, s.layer]));
  for (const it of depthOrder(standing.map(s => s.it), boundsOf, items)) out.push({ it, layer: layerOf.get(it) });
  return out;
}

/**
 * The order a click finds things in, best first, from what is under the
 * point: `found` is [{ it, tier, i }] with the B4 tier (tokens 0, fixtures 1,
 * room 2) and the item's index.
 *
 * Square: the tier, then the one drawn last, as before. Iso: tokens and
 * whatever stands up are one tier, and the one painted last there (nearest
 * the front) wins, so a pillar in front of a token takes the click where it
 * covers the token's disc.
 */
export function pickOrder(found, { iso = false, boundsOf = null } = {}) {
  const rows = (found || []).map(f => {
    const up = iso && (f.it.kind === 'token' || standsUp(f.it, iso));
    return { ...f, tier: up ? 0 : f.tier, up };
  });
  const front = new Map();
  const ups = rows.filter(r => r.up);
  if (ups.length) {
    const order = depthOrder(ups.map(r => r.it), boundsOf, rows.map(r => r.it));
    order.forEach((it, k) => front.set(it, k));
  }
  rows.sort((a, b) => a.tier - b.tier
    || (a.up && b.up ? front.get(b.it) - front.get(a.it) : b.i - a.i));
  return rows.map(r => r.it);
}
