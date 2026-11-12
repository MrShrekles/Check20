/* Targeting (B12, G3.2): pick a token on the map for an attack or a spell.

   The roll tray (rolltray.js) has a Target row when the roll came from an
   attack or a spell. "Pick on map" hides the tray and hands the next plain
   click on the map to this file: a token there is the target, and the tray
   comes back saying how far it is. A click on empty floor says to click a
   token; Escape puts the tray back as it was. Nothing is refused: an out of
   range target is named as one, and the roll is still offered.

   Who may be picked is what that screen shows. The Narrator picks from any
   token; a player (or the Narrator looking through Player view) only from
   tokens drawn for them, and, when the room is dark, only from tokens
   standing in a lit cell, because the fog over the rest is all but opaque.

   The maths (distance, the written range, the readout) is in ranges.js. */

import { state, ui, computed } from './state.js';
import { toast } from './dom.js';
import { view } from './view.js';
import { cellOf, ckey } from './geometry.js';
import { itemShown, pickStack } from './hittest.js';
import { hasStructure } from './walls.js';
import { isPlayerMode } from './session.js';

/**
 * Whether this screen may pick `it` as a target.
 * @param {object} it
 * @param {{asPlayer?: boolean, lit?: Set<string>|null, keyOf?: (it: object) => string}} [opts]
 *   `lit` is the set of lit cell keys when darkness is drawn, null when it is not.
 */
export function targetable(it, { asPlayer = false, lit = null, keyOf = null } = {}) {
  if (it?.kind !== 'token') return false;
  if (!itemShown(it)) return false;
  if (asPlayer && lit && keyOf && !lit.has(keyOf(it))) return false;
  return true;
}

const cellKeyOf = it => { const c = cellOf(+it.x || 0, +it.y || 0); return ckey(c.cx, c.cy); };

/** The rules for this screen, right now. */
function seeing() {
  const asPlayer = isPlayerMode() || !!state.playerView;
  const dark = !!state.light?.enabled && hasStructure(state.light);   // rooms or drawn walls (B5)
  return { asPlayer, lit: asPlayer && dark ? (computed.litCells || new Set()) : null, keyOf: cellKeyOf };
}

/** The target under a world point, or null. */
export function targetAt(w) {
  const rules = seeing();
  return pickStack(w.x, w.y, { locked: true, allow: it => targetable(it, rules) })[0] || null;
}

/**
 * The token a character aims from: the selected one if it is theirs, else
 * their first on this map, else null.
 */
export function tokenFor(charId) {
  if (!charId) return null;
  const mine = it => it?.kind === 'token' && it.charId === charId;
  if (mine(ui.sel?.item)) return ui.sel.item;
  return (state.items || []).find(mine) || null;
}

/* ---- the pick ---- */

let picking = null;
let keysOn = false;

/* Escape belongs to the pick while it is open. Caught on the way down, before
   the map's own Escape (which would drop the selection) and the dock's
   (which would close the sheet the roll came from). */
function keys() {
  if (keysOn || typeof window === 'undefined') return;
  keysOn = true;
  window.addEventListener('keydown', e => {
    if (!picking || e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    cancelTargetPick();
  }, true);
}

/* The map is the focus while a pick is open: a class on the page hides the
   windows and cards over the map and dims the edges (styles/stage.css,
   "target pick"). Only the class changes, never a window's own state, so
   taking it off puts every window back exactly as it was. */
export const PICK_CLASS = 'target-picking';

/** Put the pick's focus class on `root` (the page body) or take it off. */
export function pickFocus(on, root = typeof document === 'undefined' ? null : document.body) {
  root?.classList?.toggle(PICK_CLASS, !!on);
  return !!root?.classList;
}

function end() {
  picking = null;
  if (view.cv) view.cv.style.cursor = '';
  pickFocus(false);
}

/** Whether the next map click is a target pick. */
export const targetPicking = () => !!picking;

/**
 * Start a pick. `done(token)` gets the token clicked; `cancel()` runs on
 * Escape or when a new pick replaces this one. `readout(token)`, if given, is
 * the line the hover plate shows on a token under the pointer while the pick
 * is open (the tray's distance and band, measured now).
 */
export function startTargetPick(done, cancel, readout = null) {
  cancelTargetPick();
  keys();
  picking = { done, cancel, readout };
  if (view.cv) view.cv.style.cursor = 'crosshair';
  pickFocus(true);
  toast('Click a token to target it. Escape cancels.');
}

/**
 * The live line for the token under the pointer while a pick is open: what
 * the tray would say if it were clicked. '' when no pick is open, the pick
 * gave no readout, or this screen may not pick that token.
 */
export function pickReadout(it) {
  if (!picking?.readout || !it || !targetable(it, seeing())) return '';
  try { return String(picking.readout(it) || ''); } catch { return ''; }
}

/** Escape: the pick ends, nothing chosen. False when there was no pick. */
export function cancelTargetPick() {
  if (!picking) return false;
  const c = picking.cancel;
  end();
  c?.();
  return true;
}

/**
 * A plain click on the map while picking. True when the click was the pick's
 * (always, while one is open), so the map does nothing else with it.
 */
export function targetClick(w) {
  if (!picking) return false;
  const it = targetAt(w);
  if (!it) {
    toast('Click a token you can see. Escape cancels.');
    return true;
  }
  const d = picking.done;
  end();
  d?.(it);
  return true;
}
