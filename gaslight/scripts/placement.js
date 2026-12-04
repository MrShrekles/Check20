/* Putting a token on the map from somewhere that is not the map.

   Four panels want to do this — the sheet, the roster, the party's minions,
   and a player joining — and each of them wants the same two sentences: a
   token goes on a token layer whatever the layers panel has selected, and it
   lands snapped at the middle of what the narrator is looking at.

   The rule worth keeping in one place is **one body each**. A character is in
   one place at a time, so placing again brings the token you already have to
   the centre rather than leaving a twin behind. That was written once, in the
   sheet, and every new way to place a token was a chance to get it wrong.

   A player's drop is held to more (B3): it lands in the Narrator's arrival
   area if the scene has one, and otherwise only somewhere the player can
   already see. The Narrator's drops are not held to anything. The rules are
   in arrival.js; this file turns them into world positions. */

import { state, computed, id, activeLayer, layerForKind } from './state.js';
import { toast } from './dom.js';
import { view, requestDraw } from './view.js';
import { s2w, snapCenter, cellOf, ckey, cellCorners } from './geometry.js';
import { computeLight } from './lighting.js';
import { isPlayerMode } from './session.js';
import { playerDropCell, moveVerdict, arrivalOf } from './arrival.js';
import { hasStructure } from './walls.js';
import { revealedSet } from './sight.js';
import { remember, createAction, moveAction, positionsOf } from './undo.js';
import { carryLooks } from './tokenart.js';

export const NO_SPOT = 'No revealed spot to stand in yet. Ask the Narrator.';

/** The snapped centre of the view, in world coordinates. */
export function centreWorld() {
  const c = s2w(view.W / 2, view.H / 2);
  return snapCenter(c.x, c.y);
}

/** The middle of a cell in world units, on either grid: halfway across its corners. */
export function cellMiddle(cx, cy) {
  const c = cellCorners(cx, cy);
  return { x: (c[0][0] + c[2][0]) / 2, y: (c[0][1] + c[2][1]) / 2 };
}

/** The cell a world point is in, as a key. */
const keyAt = (x, y) => { const c = cellOf(x, y); return ckey(c.cx, c.cy); };

/**
 * What a player can see: the visible cells (line of sight, or the lit rooms
 * when the scene is rooms only), or null when everything is visible (lighting
 * off, or a scene with no rooms and no drawn walls, where nothing is drawn
 * dark). A move is held to this (B3, B5).
 */
export function revealedCells(lit = computed.litCells) {
  return state.light?.enabled && hasStructure(state.light) ? lit : null;
}

/**
 * Where a player may drop a token: by line of sight, what is visible now or
 * has been seen (B5); rooms only, what is lit. Null when everything is.
 */
export function dropCells(lit = computed.litCells) {
  const r = revealedCells(lit);
  return r && revealedSet(state.light, r);
}

/**
 * Where a player's token goes, in world units, or null when there is nowhere.
 * @param {object} [except]  a token already on the map that is being moved,
 *                           so its own cell does not count as taken
 */
export function playerSpot(except = null) {
  const c = s2w(view.W / 2, view.H / 2);
  const taken = new Set(state.items
    .filter(i => i.kind === 'token' && i !== except)
    .map(i => keyAt(i.x, i.y)));
  const revealed = dropCells();
  const cell = playerDropCell({
    viewCell: cellOf(c.x, c.y),
    arrival: state.light?.arrival,
    revealed,
    lightOn: !!revealed,
    taken,
  });
  return cell ? cellMiddle(cell.cx, cell.cy) : null;
}

/** The Narrator drops at the centre of the view; a player where B3 says. */
const dropPoint = except => (isPlayerMode() ? playerSpot(except) : centreWorld());

/* A player's token is a party character's or a Companion player's. */
const partyToken = f => !!(f?.charId || f?.playerUid);

/** Where a new token goes: a player's token goes to the scene's arrival spot
    whoever places it (the Narrator too), when the scene has one; anything
    else as dropPoint says. */
const newTokenPoint = fields => (!isPlayerMode() && partyToken(fields) && arrivalOf(state.light?.arrival)
  ? playerSpot(null) || centreWorld()
  : dropPoint(null));

/**
 * Why a player may not move a token from one world point to another, or null
 * when they may. `lit` is what was lit before the move: the token lights the
 * room it stands in, so the light after the move would always say yes.
 */
export function moveRefusal(from, to, lit = computed.litCells) {
  const verdict = moveVerdict({
    from: cellOf(from.x, from.y),
    to: cellOf(to.x, to.y),
    light: state.light,
    revealed: revealedCells(lit),
  });
  if (verdict === 'wall') return 'A wall is in the way.';
  if (verdict === 'dark') return "You can't see there yet.";
  return null;
}

/**
 * Put a new token at the centre of the view (a player: see above).
 * @param {object} fields  everything but the id, layer and position
 * @returns the item, already in `state.items`, or null when a player has
 *          nowhere to stand yet
 */
export function dropToken(fields = {}) {
  const p = newTokenPoint(fields);
  if (!p) { toast(NO_SPOT); return null; }
  const layer = layerForKind('token') || activeLayer();
  const it = {
    id: id(),
    layerId: layer.id,
    kind: 'token',
    size: 1,
    ...fields,
    x: p.x,
    y: p.y,
  };
  // A character placed here wears the look its token has in the other scenes.
  carryLooks([it], (state.scenes || []).filter(s => s.id !== state.sceneId).map(s => s.items));
  state.items.push(it);
  /* The Narrator's Ctrl+Z takes it off again (B14a), the same as one laid
     with the Token tool. A player has no undo (see tools.js). */
  if (!isPlayerMode()) remember(createAction(state.items, [it]));
  computeLight();
  requestDraw();
  return it;
}

/** Move a token that already exists to the centre of the view (a player: see above). */
export function bringToCentre(it) {
  const p = dropPoint(it);
  if (!p) { toast(NO_SPOT); return null; }
  /* A player's token already on the map is held to the walls here too. "Place
     token" on the sheet brought it to the lit cell nearest the middle of the
     view, which could be another room behind a closed door: pan there, press
     it, and the token walked through the wall. */
  const why = isPlayerMode() && moveRefusal(it, p);
  if (why) { toast(`${why} Your token stays where it is.`); return null; }
  const before = positionsOf([it]);
  it.x = p.x;
  it.y = p.y;
  // Brought to the middle by mistake goes back where it stood (B14a).
  if (!isPlayerMode()) remember(moveAction(before, state.items));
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
 * @returns {{ it: object|null, placed: boolean }}
 */
export function placeOrBring(match, fields = {}, label = '') {
  const name = label || fields.name || 'Token';
  const where = isPlayerMode() ? 'on the map' : 'at centre of view';
  const existing = state.items.find(i => i.kind === 'token' && match(i));
  if (existing) {
    if (!bringToCentre(existing)) return { it: existing, placed: false };
    toast(isPlayerMode() ? `${name} moved` : `${name} brought to centre of view`);
    return { it: existing, placed: false };
  }
  const it = dropToken(fields);
  if (!it) return { it: null, placed: false };
  toast(`${name} placed ${where}`);
  return { it, placed: true };
}
