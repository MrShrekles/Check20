/* The Map window: how the open scene looks.

   All of this used to live in the scene's cog, which was wrong for a reason
   worth writing down: **you cannot judge a colour wash on a page you are not
   looking at.** A cog on some other scene's card offered to set its lighting,
   its grid and its tint, and none of those changes were visible while you made
   them. So the cog now names a scene and files it, and this window styles
   whichever scene is open.

   It is a dock window like the others (see dock.js), so it lives in the river
   on the left with Layers, Initiative, the book and the generators — which is
   where the narrator's tools belong.

   This module renders and wires; `scenes.js` owns every change, because it
   owns the saving, the preview and the map store. */

import { state, ui, groupOf, GROUP_ID } from './state.js';
import { esc, safeColor, toast } from './dom.js';
import { DEFAULT_TINT, DEFAULT_SCALE } from './state.js';
import { DIAGONALS, DIAG_LABEL, diagOf } from './ranges.js';
import { MAX_MAP_MB, uploadBlocker } from './storage.js';
import { MAX_ROOM_MAP_MB } from './roommaps.js';
import { session } from './session.js';
import {
  imageTaints, imageLayer, startAlign, cancelAlign, alignPoints, alignTarget,
  selectedImage, centreOnView,
} from './backdrop.js';
import { remember, placeAction, restackItem, canRestack } from './undo.js';
import { prettyBytes } from './mapstore.js';
import {
  activeScene, setSceneLight, setSceneGrid, setSceneScale, setSceneTint,
  pickMap, linkMap, shareImage, takeImageOff, sceneImages, imagesChanged, localUsage,
} from './scenes.js';
import {
  fitToCells, nudgeBackdrop, zoomBackdrop, alignBackdrop, guessCells,
  placementOf, setPlacement,
} from './geometry.js';
import { requestDraw } from './view.js';
import { MOODS, normaliseMood, moodName } from '../../scripts/check20/mood.js';
import { tableMood, sceneMood, currentMood, setTableMood, setSceneMood } from './mood.js';
import { publishSoon } from './sync.js';

/* ---- which image ----

   A scene can hold several images now, so every control here is about one of
   them: the one selected on the table, or — when a scene has a single map,
   which is still the usual case — that one, with nothing to select first.
   With several and none selected, the window lists them and asks. */
function currentImage(sc) {
  const list = sceneImages(sc);
  const sel = selectedImage();
  if (sel && list.includes(sel)) return sel;
  return list.length === 1 ? list[0] : null;
}

/* What a map is called in the list: the file it came from, else its place. */
const imageName = (it, i) => it.name || `Map ${i + 1}`;

/* A change to an image's placement from this window, remembered for undo the
   same as a drag on the canvas is. Changed in place, so the selection, an
   align in progress and the history all still find it. */
function placeMap(it, fn) {
  if (!it) return;
  const before = placementOf(it);
  if (!setPlacement(it, placementOf(fn(it)))) return;
  remember(placeAction(before, it));
  imagesChanged();
}

/* ---- align to grid ----

   The mode and its clicks belong to backdrop.js and the maths to
   geometry.js; this is the half that asks the question. Three states: not
   running, waiting for corners, and two corners in hand with the counts to
   confirm. The counts are filled with a guess from where the corners fall on
   the table now — a map dropped at forty cells is often within a cell of
   right, and correcting a number is quicker than typing one. */
function alignRows(sc) {
  const iso = sc.grid?.type === 'iso';
  if (!ui.align) {
    return `<div class="mprow">
      <button class="tbbtn small" data-mp="align">Align to grid…</button>
    </div>`;
  }

  const pts = alignPoints();
  const cancel = '<button class="tbbtn small" data-mp="aligncancel">Cancel</button>';
  if (pts.length < 2) {
    return `<div class="mprow">
      <span class="mplbl">Aligning</span>
      <span class="mpnum">${pts.length} of 2</span>
      ${cancel}
    </div>
    <div class="mphint">Click ${pts.length ? 'a second' : 'a'} corner of the
      <b>map's own</b> grid${iso ? ' — the point of one of its diamonds' : ', where two of its lines cross'}.
      ${pts.length ? 'As far from the first as you can see: the farther apart, the truer the fit.'
    : 'Zoom in to click it exactly; middle-drag still pans.'} Escape cancels.</div>`;
  }

  const g = guessCells(pts[0], pts[1]);
  const step = iso ? '0.5' : '1';
  return `<div class="mprow">
      <span class="mplbl">Between them</span>
      <input type="number" class="scnum" data-mp-across min="0" step="${step}" value="${g.across}"
        title="${iso ? 'Diamond widths' : 'Cells'} from one corner to the other, left to right">
      <span class="mplbl">across</span>
      <input type="number" class="scnum" data-mp-down min="0" step="${step}" value="${g.down}"
        title="${iso ? 'Diamond heights' : 'Cells'} from one corner to the other, top to bottom">
      <span class="mplbl">down</span>
    </div>
    <div class="mprow">
      <button class="tbbtn small on" data-mp="aligngo">Align</button>
      <button class="tbbtn small" data-mp="alignagain">Click again</button>
      ${cancel}
    </div>
    <div class="mphint">Count the map's cells between the two corners${iso ? ' (across: diamond widths, down: diamond heights)' : ''}.</div>`;
}

function applyAlign(body) {
  const pts = alignPoints();
  const it = alignTarget();
  if (pts.length < 2 || !it) return;
  const across = +body.querySelector('[data-mp-across]')?.value;
  const down = +body.querySelector('[data-mp-down]')?.value;
  const res = alignBackdrop(it, pts[0], pts[1], across, down);
  if (!res) {
    toast(!(across > 0 || down > 0)
      ? 'Say how many cells lie between the two corners'
      : 'That would make the map too big or too small to use. Check the counts');
    return;
  }
  cancelAlign();
  placeMap(it, () => res.image);
  /* A quarter of a cell is about what an unsteady click costs. More than that
     and either a count is off or the art is not drawn square to its own grid
     — iso art at a true 30 degrees, for one — and one scale cannot fit both
     ways. Said, rather than left looking slightly wrong. */
  toast(res.error > .25
    ? `Aligned, but the far corner is ${res.error.toFixed(1)} cells off where the counts put it. Check them, or the art's grid is not the table's shape.`
    : 'Aligned to the grid. Ctrl+Z puts it back.');
}

/* ---- the choices on offer ----
   Stepped buttons rather than sliders throughout. A slider was unusable inside
   the draggable scene card it used to live in, and for a value with four or
   five useful settings the buttons are quicker anyway. */

const WASH_STEPS = [['None', 0], ['Hint', .15], ['Some', .3], ['Heavy', .5], ['Drowned', .7]];

const TINT_PRESETS = [
  ['None', '#20304a', 0],
  ['Night', '#16284a', .34],
  ['Dusk', '#4a2a16', .26],
  ['Cave', '#101418', .42],
  ['Sickly', '#1e3a1c', .3],
  ['Blood', '#3c0e12', .3],
  ['Frost', '#1b3a46', .3],
];

/* The picker needs a colour to show even when the scene has none, since an
   empty value means "whatever the theme says". This is what the dark theme
   draws, so the swatch starts on roughly what is already on screen. */
const THEME_GRID = '#4c6e6e';

const steps = (list, current, attr) => list.map(([label, v]) =>
  `<button class="scstep${Math.abs(current - v) < .02 ? ' on' : ''}" ${attr}="${v}">${label}</button>`).join('');

const block = (title, body) => `
  <div class="mpblock">
    <h5>${title}</h5>
    ${body}
  </div>`;

/* ---- the maps on the scene ----

   The list first, because a scene can hold several images — two rooms side
   by side, a rug on the floor — and the controls below are about one of
   them. Then the ways to add another, which are the same whether it is the
   first or the fourth. Then the one in hand. */

function addRows() {
  const cloud = uploadBlocker();
  return `
    <div class="mprow">
      <button class="tbbtn small" data-mp="pick">Choose an image…</button>
      <button class="tbbtn small" data-mp="link">Paste a link…</button>
    </div>
    ${session.room ? `<div class="mprow">
      <button class="tbbtn small" data-mp="pickroom">Choose and share with the room</button>
    </div>` : ''}
    ${cloud ? '' : '<div class="mprow"><button class="tbbtn small" data-mp="cloud">Upload to the room</button></div>'}
    <div class="mphint">Or drop one on the table: PNG, JPEG, WebP or GIF, up to ${MAX_MAP_MB}MB, kept in this browser.${localUsage.count
    ? ` Holding ${localUsage.count} map${localUsage.count === 1 ? '' : 's'}, ${prettyBytes(localUsage.bytes)}.` : ''}</div>
    ${cloud ? `<div class="mphint">${esc(cloud)}</div>` : ''}
    <div class="scprog" hidden><span></span></div>`;
}

const cellsOf = im => Math.round(Math.max(im.w, im.h) * (im.scale || 1) / state.grid.size);

function listRows(list, im) {
  if (list.length < 2) return '';
  return `
    <div class="mprow">
      ${list.map((it, i) => `<button class="tbbtn small${it === im ? ' on' : ''}" data-mp="sel:${esc(it.id)}"
        title="Select it, here and on the table">${esc(imageName(it, i))} · ${cellsOf(it)}</button>`).join('')}
    </div>
    ${im ? '' : `<div class="mphint">Click one to size, align, share or lock it. Topmost is last.</div>`}`;
}

/* Where an image sits (B4). Not a layer to pick: a map is Room, under the
   grid; a prop (a rug, a cart) is a Fixture, over it. And whether the players
   see it at all. */
function layerRow(im) {
  const prop = groupOf(im) === 'draw';
  return `<div class="mprow">
      <span class="mplbl">Sits</span>
      <button class="scstep${prop ? '' : ' on'}" data-mp="layer:map" title="Map art, in the Room group, under the grid">Map</button>
      <button class="scstep${prop ? ' on' : ''}" data-mp="layer:draw" title="A prop, with the Fixtures, over the grid">Prop</button>
      <button class="scstep${im.narrator ? ' on' : ''}" data-mp="narrator" title="Hidden from the players">Narrator only</button>
    </div>`;
}

/* Under or over the others of its group (B14a): a rug under the cart, a
   second map over the first. Only within the group; Map art is always under
   the grid and a prop always over it. Greyed when it is already there. */
function stackRow(im) {
  const back = canRestack(state.items, im, 'back');
  const front = canRestack(state.items, im, 'front');
  if (!back && !front) return '';
  return `<div class="mprow">
      <span class="mplbl">Stack</span>
      <button class="scstep" data-mp="stack:back"${back ? '' : ' disabled'} title="Under everything else in its group">To back</button>
      <button class="scstep" data-mp="stack:front"${front ? '' : ' disabled'} title="Over everything else in its group">To front</button>
    </div>`;
}

function imageRows(sc, im, list) {
  const L = imageLayer(im);
  const locked = !!L?.locked;
  const where = im.src === 'local' ? 'This browser only'
    : im.src === 'room' ? 'Shared with the room'
      : im.src === 'cloud' ? 'Cloud storage' : 'Linked';
  const name = imageName(im, list.indexOf(im));
  return `
    <div class="mprow">
      <span class="mplbl">${esc(name)} · ${im.w}×${im.h} · ${where}${im.bytes ? ` · ${prettyBytes(im.bytes)}` : ''}</span>
    </div>
    <div class="mprow">
      <span class="mplbl">Size</span>
      <button class="scstep" data-mp="zoom:0.9" title="Smaller">&minus;</button>
      <button class="scstep" data-mp="zoom:1.1" title="Bigger">+</button>
      <button class="scstep" data-mp="fit:20">20</button>
      <button class="scstep" data-mp="fit:40">40</button>
      <button class="scstep" data-mp="fit:80">80 cells</button>
    </div>
    <div class="mprow">
      <span class="mplbl">Nudge</span>
      <button class="scstep" data-mp="nudge:-1,0">&#9664;</button>
      <button class="scstep" data-mp="nudge:1,0">&#9654;</button>
      <button class="scstep" data-mp="nudge:0,-1">&#9650;</button>
      <button class="scstep" data-mp="nudge:0,1">&#9660;</button>
      <button class="scstep" data-mp="centre" title="Put it under the middle of the view">Centre</button>
    </div>
    ${alignRows(sc)}
    ${layerRow(im)}
    ${stackRow(im)}
    ${im.src === 'local' && session.room ? `<div class="mprow">
      <button class="tbbtn small" data-mp="share">Share with the room</button>
    </div>
    <div class="mphint">Only in your browser: players see no map until you share it (up to ${MAX_ROOM_MAP_MB}MB).</div>` : ''}
    ${im.src === 'room' ? '<div class="mphint">Shared with the room.</div>' : ''}
    <div class="mprow">
      <button class="tbbtn small${locked ? ' on' : ''}" data-mp="lock">${locked ? 'Locked' : 'Lock it'}</button>
      <button class="tbbtn small del" data-mp="remove">Take it off</button>
    </div>
    <div class="mphint">${locked ? `Locked with its group, <b>${esc(L?.name || 'Room')}</b>. Unlock here or in Layers.` : `Drag to move, drag a corner to resize. Lock it so drawing does not pick it up.`}</div>
    ${im.src === 'local' ? `<div class="mphint">Kept in this browser only; not in the saved table.</div>` : ''}
    ${imageTaints(im) ? `<div class="mphint warn">That host does not allow this page
      to read the image back, so this scene's preview has stopped updating. The
      map itself is fine.</div>` : ''}`;
}

function mapBlock(sc) {
  const list = sceneImages(sc);
  const im = currentImage(sc);
  if (!list.length) return block('Map', addRows());
  return block(`Maps <small>${list.length === 1 ? `${list[0].w}×${list[0].h} · ${cellsOf(list[0])} cells` : `${list.length} on this scene`}</small>`, `
    ${listRows(list, im)}
    ${im ? imageRows(sc, im, list) : ''}
    <h5>Add another</h5>
    ${addRows()}`);
}

/* ---- everything else about how the scene looks ---- */

function gridBlock(sc) {
  const g = sc.grid || {};
  const pct = Math.round((g.weight ?? 1) * 100);
  return block('Grid', `
    <div class="mprow">
      <button class="tbbtn small" data-mp="gridshow">${g.show === false ? 'Hidden' : 'Shown'}</button>
      <input type="number" class="scnum" data-mp-gridsize min="20" max="200" step="5"
        value="${g.size ?? 50}" title="Cell size in pixels">
      <span class="mplbl">px</span>
    </div>
    <div class="mprow">
      <span class="mplbl">Cells</span>
      <button class="scstep${(g.type || 'square') === 'square' ? ' on' : ''}" data-mp="gridtype:square">Square</button>
      <button class="scstep${g.type === 'iso' ? ' on' : ''}" data-mp="gridtype:iso">Isometric</button>
    </div>
    ${g.type === 'iso' ? `<div class="mphint">A diamond grid for isometric art. Rooms and lighting stay square.</div>` : ''}
    <div class="mprow">
      <span class="mplbl">Lines</span>
      <input type="color" class="mpcolor" data-mp-gridink
        value="${safeColor(g.ink || THEME_GRID)}" title="Grid colour">
      <button class="tbbtn small${g.ink ? '' : ' on'}" data-mp="gridink:"
        title="Use whatever the current theme draws">Theme</button>
    </div>
    <div class="mprow">
      <span class="mplbl">Strength</span>
      <input type="range" class="mprange" data-mp-gridweight min="5" max="100"
        value="${pct}" title="How strongly the lines are drawn">
      <span class="mpnum">${pct}%</span>
    </div>
    <div class="mphint">Per scene. Leave it on Theme unless it clashes with the map's lines.</div>`);
}

function scaleBlock(sc) {
  const sl = sc.scale || DEFAULT_SCALE();
  return block('Distance', `
    <div class="mprow">
      <span class="mplbl">One cell is</span>
      <input type="number" class="scnum" data-mp-per min="0.1" step="0.1" value="${sl.per}">
      <input type="text" class="scunit" data-mp-unit value="${esc(sl.unit)}"
        list="mpunits" spellcheck="false" placeholder="ft">
    </div>
    <div class="mprow">
      <span class="mplbl">Diagonals</span>
      <select data-mp-diag>
        ${DIAGONALS.map(d => `<option value="${d}"${diagOf(sl.diag) === d ? ' selected' : ''}>${DIAG_LABEL[d]}</option>`).join('')}
      </select>
    </div>
    <datalist id="mpunits">
      <option value="ft"></option><option value="m"></option>
      <option value="miles"></option><option value="km"></option>
      <option value="leagues"></option><option value="squares"></option>
    </datalist>
    <div class="mphint">Any unit. Range bands show only in feet.</div>`);
}

/* On or off, and nothing else.

   There was a five-step Dim here, and it only ever changed what the NARRATOR
   saw — a player is shown full dark whatever it was set to. Tuning a number
   the table does not share is a setting pretending to be a rule, so it is
   gone. `light.dim` keeps its default and the narrator still sees through
   their own fog. It earns a control back when darkness is worked out per
   token and both sides are looking at the same thing — see the lighting
   ticket in the README. */
function lightBlock(sc) {
  const lit = (sc.light || {}).enabled !== false;
  return block('Lighting', `
    <div class="mprow">
      <button class="tbbtn small" data-mp="light">${lit ? 'On' : 'Off'}</button>
      <span class="mplbl">${lit ? 'Rooms and darkness' : 'Outdoor: no darkness'}</span>
    </div>
    <div class="mphint">${lit ? `Rooms are lit by what is in them; players see unlit rooms black.` : 'No darkness, no rooms. For outdoor scenes.'}</div>`);
}

/* ---- mood (S13) ----

   The colours the whole table wears for a scene: the frame and the edges of
   every screen in the room, the table's and each Companion's. Set for the
   whole table, or for this scene only (which wins while it is open). */
let moodScope = 'table';

function moodBlock(sc) {
  const own = sceneMood();
  const cur = moodScope === 'scene' ? own : tableMood();
  const custom = cur?.key === 'custom' ? cur : null;
  const chip = (key, label, a1) => `
    <button class="sctint${(cur?.key || 'none') === key ? ' on' : ''}" data-mp="mood:${key}" title="${esc(label)}">
      <span style="background:${a1 ? safeColor(a1) : 'transparent'};opacity:${a1 ? 1 : .2}"></span>${esc(label)}</button>`;
  return block('Mood', `
    <div class="mprow">
      <button class="sctint${moodScope === 'table' ? ' on' : ''}" data-mp="moodscope:table">Whole table</button>
      <button class="sctint${moodScope === 'scene' ? ' on' : ''}" data-mp="moodscope:scene">${esc(sc.name)} only</button>
    </div>
    <div class="mprow">
      ${chip('none', moodScope === 'scene' ? 'As the table' : 'None', '')}
      ${MOODS.map(m => chip(m.key, m.name, m.a1)).join('')}
      ${chip('custom', 'Custom', custom?.a1 || '')}
    </div>
    ${custom ? `<div class="mprow">
      <span class="mplbl">Colours</span>
      <input type="color" data-mp-moodc="a1" value="${safeColor(custom.a1)}" title="The frame">
      <input type="color" data-mp-moodc="a2" value="${safeColor(custom.a2)}" title="The glow and its words">
    </div>` : ''}
    <div class="mphint">Now: <b class="moodname">${esc(moodName(currentMood()))}</b>${own ? ', this scene\u2019s own' : ''}.
      Tints the frame for everyone, on the Companion too. Players can turn it off.</div>`);
}

/* Set the mood for the scope being edited, and tell the room. */
function putMood(m) {
  if (moodScope === 'scene') setSceneMood(m); else setTableMood(m);
  publishSoon();
}

function washBlock(sc) {
  const tint = sc.tint || DEFAULT_TINT();
  return block('Colour', `
    <div class="mprow">
      ${TINT_PRESETS.map(([label, color, amount]) => `
        <button class="sctint${tint.amount === amount && (amount === 0 || tint.color === color) ? ' on' : ''}"
          data-mp="tint:${color}|${amount}" title="${label}">
          <span style="background:${safeColor(color)};opacity:${amount || .12}"></span>${label}</button>`).join('')}
    </div>
    <div class="mprow">
      <span class="mplbl">Wash</span>
      ${steps(WASH_STEPS, tint.amount, 'data-mp-wash')}
    </div>
    <div class="mphint">A colour wash under the darkness. It does not change what players see.</div>`);
}

/* ---- the window ---- */

export function renderMapPanel(body) {
  if (!body) return;
  const sc = activeScene();
  if (!sc) { body.innerHTML = '<div class="mphint">No scene open.</div>'; return; }

  const keep = body.scrollTop;
  body.innerHTML = `
    <div class="mpscene">${esc(sc.name)}</div>
    ${mapBlock(sc)}
    ${gridBlock(sc)}
    ${scaleBlock(sc)}
    ${lightBlock(sc)}
    ${washBlock(sc)}
    ${moodBlock(sc)}`;
  body.scrollTop = keep;

  if (body.dataset.wired) return;
  body.dataset.wired = '1';

  body.addEventListener('click', e => {
    const a = e.target.closest('[data-mp]')?.dataset.mp;
    if (!a) return;
    const scene = activeScene();
    if (!scene) return;
    const [kind, arg] = a.split(':');

    if (kind === 'pick') return pickMap(scene, 'local');
    if (kind === 'pickroom') return pickMap(scene, 'room');
    if (kind === 'cloud') return pickMap(scene, 'cloud');
    if (kind === 'link') return linkMap(scene);
    // Selecting from the list selects on the table too: one selection, two places to make it.
    if (kind === 'sel') {
      const it = sceneImages(scene).find(i => i.id === arg);
      if (it) { ui.sel.item = it; ui.sel.group = []; requestDraw(); }
      return renderMapPanel(body);
    }
    const im = currentImage(scene);
    if (kind === 'share') return void shareImage(im);
    if (kind === 'remove') return takeImageOff(im);
    if (kind === 'lock') {
      const L = imageLayer(im);
      if (L) { L.locked = !L.locked; requestDraw(); }
      return renderMapPanel(body);
    }
    /* Map or prop: under the grid in Room, or over it with the Fixtures. Not
       one for undo; like a group's lock, it is a setting, not a placement. */
    if (kind === 'layer') {
      if (im && (arg === 'map' || arg === 'draw')) {
        if (arg === 'draw') im.prop = true; else delete im.prop;
        im.layerId = GROUP_ID[groupOf(im)];
        imagesChanged();
      }
      return;
    }
    if (kind === 'narrator') {
      if (im) {
        if (im.narrator) delete im.narrator; else im.narrator = true;
        imagesChanged(); requestDraw(); publishSoon();
      }
      return renderMapPanel(body);
    }
    // To back / To front within its group (B14a). One Ctrl+Z puts it back.
    if (kind === 'stack') {
      const act = im && restackItem(state.items, im, arg);
      if (act) {
        remember(act);
        imagesChanged(); publishSoon();
      }
      return renderMapPanel(body);
    }
    if (kind === 'zoom') return placeMap(im, it => zoomBackdrop(it, +arg));
    if (kind === 'fit') return placeMap(im, it => fitToCells(it, +arg));
    /* It used to call the scene's map editor with a change of nothing, so it
       did nothing; under the middle of the view is what the word says. */
    if (kind === 'centre') return placeMap(im, it => centreOnView(it));
    if (kind === 'nudge') {
      const [dx, dy] = arg.split(',').map(Number);
      const step = state.grid.size / 10;
      return placeMap(im, it => nudgeBackdrop(it, dx * step, dy * step));
    }
    if (kind === 'align') { startAlign(im); return renderMapPanel(body); }
    if (kind === 'aligncancel') { cancelAlign(); return renderMapPanel(body); }
    if (kind === 'alignagain') {
      if (ui.align) ui.align.pts = [];
      requestDraw();
      return renderMapPanel(body);
    }
    if (kind === 'aligngo') return applyAlign(body);
    if (kind === 'gridshow') return setSceneGrid(scene, { show: !(scene.grid?.show !== false) });
    if (kind === 'gridink') return setSceneGrid(scene, { ink: arg || '' });
    /* A new cell shape carries the placed items to the same cells, so the room
       is told too. */
    if (kind === 'gridtype') { setSceneGrid(scene, { type: arg }); publishSoon(); return; }
    if (kind === 'light') return setSceneLight(scene, !(scene.light?.enabled !== false));
    if (kind === 'tint') {
      const [color, amount] = arg.split('|');
      return setSceneTint(scene, color, +amount);
    }
    if (kind === 'moodscope') { moodScope = arg === 'scene' ? 'scene' : 'table'; return renderMapPanel(body); }
    if (kind === 'mood') {
      const was = moodScope === 'scene' ? sceneMood() : tableMood();
      putMood(arg === 'none' ? null
        : arg === 'custom' ? { key: 'custom', a1: was?.a1 || MOODS[0].a1, a2: was?.a2 || MOODS[0].a2 }
          : { key: arg });
      return renderMapPanel(body);
    }
  });

  /* A custom mood's colours: worn as they are dragged, told to the room when
     the picker is let go. */
  body.addEventListener('input', e => {
    const c = e.target.closest?.('[data-mp-moodc]');
    if (!c) return;
    const was = (moodScope === 'scene' ? sceneMood() : tableMood()) || { key: 'custom', a1: MOODS[0].a1, a2: MOODS[0].a2 };
    const next = normaliseMood({ ...was, key: 'custom', [c.dataset.mpMoodc]: c.value });
    if (moodScope === 'scene') setSceneMood(next); else setTableMood(next);
  });
  body.addEventListener('change', e => {
    if (e.target.closest?.('[data-mp-moodc]')) { publishSoon(); renderMapPanel(body); }
  });

  /* The stepped rows carry their value in their own attribute rather than in
     `data-mp`, so they are read here instead. */
  body.addEventListener('click', e => {
    const scene = activeScene();
    if (!scene) return;
    const wash = e.target.closest('[data-mp-wash]');
    if (wash) return setSceneTint(scene, scene.tint?.color || DEFAULT_TINT().color, +wash.dataset.mpWash);
  });

  /* The colour and the strength are dragged, so they repaint the map on every
     move and only redraw the panel when the pointer is let go — otherwise the
     control you are holding is rebuilt under your hand. */
  body.addEventListener('input', e => {
    const scene = activeScene();
    if (!scene) return;
    if (e.target.matches('[data-mp-gridink]')) {
      return setSceneGrid(scene, { ink: e.target.value }, { quiet: true });
    }
    if (e.target.matches('[data-mp-gridweight]')) {
      const pct = Math.max(5, Math.min(100, +e.target.value || 100));
      const out = e.target.parentElement.querySelector('.mpnum');
      if (out) out.textContent = pct + '%';
      return setSceneGrid(scene, { weight: pct / 100 }, { quiet: true });
    }
  });

  body.addEventListener('change', e => {
    const scene = activeScene();
    if (!scene) return;
    if (e.target.matches('[data-mp-gridink]') || e.target.matches('[data-mp-gridweight]')) {
      return renderMapPanel(body);
    }
    if (e.target.matches('[data-mp-gridsize]')) {
      setSceneGrid(scene, { size: Math.max(20, Math.min(200, +e.target.value || 50)) });
      publishSoon();
      return;
    }
    if (e.target.matches('[data-mp-per]')) {
      return setSceneScale(scene, +e.target.value, scene.scale?.unit || 'ft');
    }
    if (e.target.matches('[data-mp-unit]')) {
      return setSceneScale(scene, scene.scale?.per ?? 5, e.target.value);
    }
    if (e.target.matches('[data-mp-diag]')) {
      return setSceneScale(scene, scene.scale?.per ?? 5, scene.scale?.unit || 'ft', e.target.value);
    }
  });
}
