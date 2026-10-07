/* Putting a token on the map from somewhere that is not the map.

   Four panels want to do this — the sheet, the roster, the party's minions,
   and a player joining — and each of them wants the same two sentences: a
   token goes on a token layer whatever the layers panel has selected, and it
   lands snapped at the middle of what the narrator is looking at.

   The rule worth keeping in one place is **one body each**. A character is in
   one place at a time, so placing again brings the token you already have to
   the centre rather than leaving a twin behind. That was written once, in the
   sheet, and every new way to place a token was a chance to get it wrong. */

import { state, id, activeLayer, layerForKind } from './state.js';
import { toast } from './dom.js';
import { view, requestDraw } from './view.js';
import { s2w, snapCenter } from './geometry.js';
import { computeLight } from './lighting.js';

/** The snapped centre of the view, in world coordinates. */
export function centreWorld() {
  const c = s2w(view.W / 2, view.H / 2);
  return snapCenter(c.x, c.y);
}

/**
 * Put a new token at the centre of the view.
 * @param {object} fields  everything but the id, layer and position
 * @returns the item, already in `state.items`
 */
export function dropToken(fields = {}) {
  const layer = layerForKind('token') || activeLayer();
  const p = centreWorld();
  const it = {
    id: id(),
    layerId: layer.id,
    kind: 'token',
    size: 1,
    ...fields,
    x: p.x,
    y: p.y,
  };
  state.items.push(it);
  computeLight();
  requestDraw();
  return it;
}

/** Move a token that already exists to the centre of the view. */
export function bringToCentre(it) {
  const p = centreWorld();
  it.x = p.x;
  it.y = p.y;
  computeLight();
  requestDraw();
  return it;
}

/**
 * Place a token, or bring the one that is already there.
 *
 * @param {(it: object) => boolean} match  how to recognise its token
 * @param {object} fields                  what a new one carries
 * @param {string} [label]                 what to call it in the toast
 * @returns {{ it: object, placed: boolean }}
 */
export function placeOrBring(match, fields = {}, label = '') {
  const name = label || fields.name || 'Token';
  const existing = state.items.find(i => i.kind === 'token' && match(i));
  if (existing) {
    bringToCentre(existing);
    toast(`${name} brought to centre of view`);
    return { it: existing, placed: false };
  }
  const it = dropToken(fields);
  toast(`${name} placed at centre of view`);
  return { it, placed: true };
}
