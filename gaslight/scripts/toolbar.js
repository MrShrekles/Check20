/* Top bar, contextual sub bars and zoom. */

import { state, TOOL_LAYER, layerForKind } from './state.js';
import { $, toast } from './dom.js';
import { view, requestDraw } from './view.js';
import { s2w } from './geometry.js';
import { computeLight } from './lighting.js';
import { toolAllowed } from './session.js';
import { cancelPoly } from './tools.js';
import { renderRoster } from './roster.js';

/* The tools that put something on the map. They live in a fold, because a
   narrator running a fight is not reaching for the room builder. */
const BUILD_TOOLS = new Set(['token', 'draw', 'rooms', 'lamp', 'erase']);

/* The palette. Deliberately a short row: a long one is a colour picker with
   extra steps, and the picker beside it is already that. */
const SWATCHES = [
  '#d9b382', '#fffaf0', '#0a0a0a', '#af8000', '#a45e3b',
  '#c0392b', '#2f8f4f', '#2f6f9f', '#7a4fa0', '#4c6e6e',
];

/** Ring whichever swatch matches the colour in the picker, if any. */
function syncSwatches() {
  const v = ($('drawColor').value || '').toLowerCase();
  for (const b of $('drawSwatches').children) {
    b.classList.toggle('on', b.dataset.swatch.toLowerCase() === v);
  }
}

/* What the bar says to do next. The polygon is the only mode with a gesture
   nobody can guess - clicks rather than a drag, and three ways to finish -
   so it is the only one that gets a sentence of its own. */
function syncDrawHint() {
  const el = $('drawHint');
  if (!el) return;
  const filled = $('fillToggle').classList.contains('on');
  if (state.drawMode === 'poly') {
    el.textContent = 'Polygon: click each corner. Finish on the first point, with a double-click, or with Enter. Escape throws it away.';
    return;
  }
  el.textContent = filled
    ? 'Pencil is freeform; everything else snaps while Snap is on. Rect, ellipse and polygon are filled.'
    : 'Pencil is freeform; everything else snaps while Snap is on. Fill is off, so shapes are outlines.';
}

export function setTool(t) {
  if (!toolAllowed(t)) return;
  /* A half-drawn polygon belongs to the Draw tool. Walking away from it with
     three points down would otherwise leave them waiting to be joined by a
     click that is now doing something else entirely. */
  if (state.tool === 'draw' && t !== 'draw') cancelPoly();
  state.tool = t;
  document.querySelectorAll('#toolRail [data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
  view.cv.className = 'tool-' + t;
  $('sub-draw').classList.toggle('on', t === 'draw');
  $('sub-rooms').classList.toggle('on', t === 'rooms');

  /* A build tool chosen by its keyboard shortcut opens the fold that holds it,
     so the rail never shows Select while the map is in erase mode. */
  if (BUILD_TOOLS.has(t)) openBuildFold(true);
  $('buildBtn')?.classList.toggle('on', BUILD_TOOLS.has(t));

  /* A tool selects the layer it works on: the topmost visible, unlocked one
     of the right type. Picking Token and drawing a token onto the map layer
     was only ever an accident waiting to happen. Select and Pan touch no
     layer, so they leave the choice alone. */
  const want = TOOL_LAYER[t];
  if (!want) return;
  const kind = want === 'token' ? 'token' : 'stroke';
  const target = layerForKind(kind);
  if (target && target.id !== state.activeLayerId) {
    state.activeLayerId = target.id;
    onLayerJump?.(target);
  }
}

/* The layers panel repaints itself when a tool moves the selection. Set by
   layers.js, which owns that panel; toolbar.js must not import it, since the
   panel's own buttons call back into the toolbar. */
let onLayerJump = null;
export const setLayerJumpHook = fn => { onLayerJump = fn; };

export function updateZoomLbl() {
  $('zoomReset').textContent = Math.round(state.cam.z * 100) + '%';
}

function zoomCenter(f) {
  const { W, H } = view;
  const nz = Math.min(4, Math.max(.2, state.cam.z * f));
  const w = s2w(W / 2, H / 2);
  state.cam.x = W / 2 - w.x * nz; state.cam.y = H / 2 - w.y * nz; state.cam.z = nz;
  updateZoomLbl(); requestDraw();
}

/* The fold is remembered per browser: a narrator who spends the session
   building should not have to open it every reload. */
const FOLD_KEY = 'gaslight.buildfold';

function openBuildFold(on) {
  const fold = $('buildFold');
  if (!fold) return;
  fold.classList.toggle('open', on);
  $('buildBtn')?.setAttribute('aria-expanded', String(on));
  try { localStorage.setItem(FOLD_KEY, on ? 'open' : 'closed'); } catch { /* no store */ }
}

export function initToolbar() {
  /* One handler for the whole rail: the pointer pair and the build fold are
     two containers now, and a third would otherwise need a third binding. */
  $('toolRail').addEventListener('click', e => {
    const b = e.target.closest('[data-tool]');
    if (b) return setTool(b.dataset.tool);
    if (e.target.closest('#buildBtn')) {
      return openBuildFold(!$('buildFold').classList.contains('open'));
    }
  });

  let foldOpen = false;
  try { foldOpen = localStorage.getItem(FOLD_KEY) === 'open'; } catch { /* no store */ }
  openBuildFold(foldOpen);

  const modeGroup = (containerId, attr, key) => $(containerId).addEventListener('click', e => {
    const b = e.target.closest(`[data-${attr}]`); if (!b) return;
    state[key] = b.dataset[attr];
    $(containerId).querySelectorAll('.tool').forEach(x => x.classList.toggle('on', x === b));
  });
  modeGroup('drawModes', 'dm', 'drawMode');
  modeGroup('roomModes', 'rm', 'roomMode');

  /* Changing draw mode mid-polygon abandons it, for the same reason leaving
     the tool does: the clicks that were going to finish it now mean something
     else. The hint says what the chosen mode wants from you. */
  $('drawModes').addEventListener('click', () => { cancelPoly(); syncDrawHint(); });

  /* The swatches. Ten colours a table reaches for - the party's ink, the
     usual damage types, and the two neutrals you outline things in - so the
     common case is one click instead of a trip through the operating
     system's colour dialog, which on some of them is a modal window. */
  $('drawSwatches').innerHTML = SWATCHES
    .map(c => `<button type="button" class="swatch" data-swatch="${c}" title="${c}"
      style="background:${c}"></button>`).join('');
  $('drawSwatches').addEventListener('click', e => {
    const b = e.target.closest('[data-swatch]');
    if (!b) return;
    $('drawColor').value = b.dataset.swatch;
    syncSwatches();
  });
  $('drawColor').addEventListener('input', syncSwatches);
  syncSwatches();

  $('fillToggle').addEventListener('click', function () {
    this.classList.toggle('on');
    syncDrawHint();
  });
  $('fillStrength').addEventListener('input', syncDrawHint);
  syncDrawHint();

  $('snapToggle').addEventListener('click', function () {
    state.snap = !state.snap; this.classList.toggle('on', state.snap);
  });
  $('lightToggle').addEventListener('click', function () {
    state.light.enabled = !state.light.enabled;
    this.classList.toggle('on', state.light.enabled);
    computeLight(); requestDraw();
  });
  $('dimRange').addEventListener('input', function () {
    state.light.dim = +this.value / 100; requestDraw();
  });
  $('pvToggle').addEventListener('click', function () {
    state.playerView = !state.playerView; this.classList.toggle('on', state.playerView);
    toast(state.playerView ? 'Player view: Narrator layers hidden' : 'Narrator view');
    /* Player view is a preview, so everything that hides something from a
       player has to redraw: the sidebar hides other characters' wounds and the
       party's controls, and neither of those is on the canvas. */
    renderRoster();
    requestDraw();
  });

  $('zoomIn').onclick = () => zoomCenter(1.2);
  $('zoomOut').onclick = () => zoomCenter(1 / 1.2);
  $('zoomReset').onclick = () => { state.cam = { x: 0, y: 0, z: 1 }; updateZoomLbl(); requestDraw(); };
}
