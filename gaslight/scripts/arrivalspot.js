/* The arrival spot and "Place your tokens" (B3).

   The Narrator marks a few cells as where the party comes in. It is stored on
   the scene's `light` object as `arrival: {cx, cy, r}`, so it is saved with
   the scene and travels to players inside the board's `light` with no new
   plumbing. Players' drops land there (placement.js).

   "Place your tokens" is one signal: a timestamp, `placeCall`, on the board
   the Narrator already publishes. A player's browser sees a newer one than it
   has seen, puts up a banner, and its next click inside the area puts their
   token there. The board was chosen over the chat because it is already the
   one thing every player listens to for this scene, and a stamp on it costs no
   new listener and no chat line. The rules are in arrival.js. */

import { state } from './state.js';
import { $, toast } from './dom.js';
import { requestDraw } from './view.js';
import { cellOf } from './geometry.js';
import { computeLight } from './lighting.js';
import { arrivalOf, inArrival } from './arrival.js';
import { cellMiddle } from './placement.js';
import { isPlayerMode, PLAYER_CHAR_ID, ensurePlayerToken } from './session.js';
import { publishBoard, publishMyToken } from './sync.js';

/** The open scene's arrival area, made safe, or null. */
export const currentArrival = () => arrivalOf(state.light?.arrival);

/* ---- the Narrator's side ---- */

/** Enable or disable the Rooms bar's arrival controls to match the open scene. */
export function syncArrivalControls() {
  const has = !!currentArrival();
  const call = $('arrivalCallBtn');
  if (call) call.disabled = !has;
  const clear = $('arrivalClearBtn');
  if (clear) clear.disabled = !has;
}

/**
 * A click with the Arrival spot mode: set the area on that cell, or clear it
 * when the click is on the cell it is already centred on.
 */
export function arrivalClick(cell) {
  const a = currentArrival();
  if (a && a.cx === cell.cx && a.cy === cell.cy) return clearArrival();
  state.light.arrival = { cx: cell.cx, cy: cell.cy, r: a?.r ?? 1 };
  toast('Arrival spot set. Players who join land here.');
  changed();
}

export function clearArrival() {
  if (!currentArrival()) return;
  delete state.light.arrival;
  toast('Arrival spot cleared');
  changed();
}

function changed() {
  syncArrivalControls();
  requestDraw();
  publishBoard();
}

/* The latest call, and the scene it was made on: a call is about this scene's
   arrival area, so a board for another scene does not carry it. */
let call = null;

/** The stamp the board carries for the open scene: a time, or 0. */
export const placeCallFor = sceneId => (call && call.sceneId === sceneId ? call.at : 0);

export function callPlacement() {
  if (!currentArrival()) { toast('Set an arrival spot first.'); return; }
  call = { at: Date.now(), sceneId: state.sceneId };
  publishBoard({ now: true });
  toast('Players asked to place their tokens in the arrival area');
}

/* ---- the player's side ---- */

/* A call older than this is history, not a request: a player who joins an
   hour later should not be greeted by it. */
const CALL_FRESH_MS = 10 * 60 * 1000;
let seenCall = 0;
let callOpen = false;

const banner = () => $('arrivalBanner');

function showBanner(on) {
  callOpen = on;
  const el = banner();
  if (el) el.hidden = !on;
}

/** A player's board arrived: put the banner up for a new call, or down when the area went. */
export function takePlaceCall(at) {
  if (!isPlayerMode()) return;
  if (!currentArrival()) { showBanner(false); return; }
  const t = Number(at) || 0;
  if (t <= seenCall) return;
  seenCall = t;
  if (Date.now() - t < CALL_FRESH_MS) showBanner(true);
}

/** True while a player's next map click is meant for the arrival area. */
export const placeCallOpen = () => callOpen && isPlayerMode();

/**
 * A player's click while the banner is up. Inside the area: their token goes
 * to that cell (made if they have none; one body each). Outside: a word, and
 * nothing else happens. Returns true, because the click was spent either way.
 */
export function placeAtClick(w) {
  const a = currentArrival();
  if (!a) { showBanner(false); return false; }
  const cell = cellOf(w.x, w.y);
  if (!inArrival(cell, a)) { toast('That is outside the arrival area.'); return true; }
  const it = state.items.find(i => i.charId === PLAYER_CHAR_ID) || ensurePlayerToken();
  if (!it) { toast('Finish your character first, then place your token.'); return true; }
  const p = cellMiddle(cell.cx, cell.cy);
  it.x = p.x; it.y = p.y;
  computeLight();
  requestDraw();
  publishMyToken();
  showBanner(false);
  toast('You are in the arrival area.');
  return true;
}

export function initArrival() {
  $('arrivalClearBtn')?.addEventListener('click', clearArrival);
  $('arrivalCallBtn')?.addEventListener('click', callPlacement);
  banner()?.querySelector('[data-dismiss]')?.addEventListener('click', () => showBanner(false));
  syncArrivalControls();
}
