/* Pointer and keyboard interaction on the canvas: what each tool does on
   press, drag and release. */

import { state, ui, computed, id, activeLayer, layerForKind, groupLayer, groupLayerOf, TOOL_LAYER } from './state.js';
import { $, toast } from './dom.js';
import { view, requestDraw } from './view.js';
import {
  w2s, s2w, cellOf, snapCenter, snapPoint, itemBounds, moveItem, normaliseItem,
  invalidateBounds, placementOf, setPlacement,
} from './geometry.js';
import {
  computeLight, addRoomRect, cutRoomRect, nearestEdge, edgeKey, cleanDoors,
  invalidateRooms,
} from './lighting.js';
import { setWall, doorFits } from './walls.js';
import { pick, pickStack, chooseFromStack, lockedUnder, doorHit, itemFree, lockReason, lockedItemAt } from './hittest.js';
import { itemLocked } from './itemflags.js';
import { addPing, setBrushPoint } from './render.js';
import { showPopFor, hidePop } from './props.js';
import { closesPoly } from './drawing.js';
import { showTokenCard, hideTokenCard, characterFor, hasTokenCard } from './tokencard.js';
import { openSheet } from './sheet.js';
import { mapPress, mapRelease, mapWheel } from './sheetfade.js';
import { cardsQuiet } from './cardfade.js';
import { showMonsterCard, hideMonsterCard } from './monstercard.js';
import { showStatCard, hideStatCard } from './statcard.js';
import { showGroupCard, hideGroupCard, setOpenOne } from './groupcard.js';
import { openTokenMenu, hideTokenMenu } from './tokenmenu.js';
import { copyable, pasteCopies } from './clipboard.js';

/* What Ctrl+C kept, and how many times it has been pasted. */
let clip = null;
import { setTool, updateZoomLbl } from './toolbar.js';
import { isPlayerMode, PLAYER_CHAR_ID } from './session.js';
import {
  startMeasure, moveMeasure, addWaypoint, endMeasure, pinMeasure,
  clearMeasures, measureOpen,
} from './ruler.js';
import {
  imageHandleAt, scaleFromCorner, alignClick, cancelAlign, alignTarget,
} from './backdrop.js';
import { revealWin, toggleWin, renderIfOpen } from './dock.js';
import { toolFor, windowFor, historyFor } from './keymap.js';
import { toggleHotkeys, hideHotkeys, hotkeysOpen } from './hotkeys.js';
import { publishMyToken, publishSoon } from './sync.js';
import { moveRefusal } from './placement.js';
import { arrivalClick, placeCallOpen, placeAtClick } from './arrivalspot.js';
import { targetClick } from './targeting.js';
import {
  makeFixture, fixtureLike, affectsLight, footprintSize, snapFixture, fixtureName,
} from './fixtures.js';
import {
  remember, undo, redo, positionsOf, moveAction, createAction, removeAction,
  placeAction, lightSnapshot, lightAction,
} from './undo.js';
import { leftMelee, provokeLine } from './provoke.js';
import { scaleOf, unitIsFeet } from './ranges.js';
import { addMsg, now } from './chat.js';

/* A token that walks out of an enemy's melee range in a fight can be Provoked
   (R8, provoke.js). Said in the chat by whoever made the move; the table
   decides whether it was willing and whether the mover Disengaged. */
function sayProvokes(before) {
  if (!state.init?.list?.length) return;
  const scale = scaleOf(state);
  if (!unitIsFeet(scale.unit)) return;
  const hidden = it => {
    if (it.narrator) return true;
    const L = state.layers.find(l => l.id === it.layerId);
    return !L || !L.visible || !!L.narrator;
  };
  const left = leftMelee(before, state.items, {
    gridSize: state.grid?.size || 50, per: scale.per, iso: state.grid?.type === 'iso', diag: scale.diag, hidden,
  });
  for (const pair of left) addMsg({ type: 'sys', text: provokeLine(pair), time: now() });
}

/* ---- undo ----

   What is recorded, and when, is decided here, because this is where the
   pointer goes down and comes up: a drag remembers where things were on
   pointerdown and becomes one action on pointerup, however many moves came
   between. undo.js holds the buffer and knows nothing about pointers.

   The narrator's only. A player owns one thing on the map — where their
   token is — and the narrator can move that token too, and a player's move
   is published to the room the moment it lands. A player's undo would be
   replaying a position the narrator may since have overruled, and sending it
   to everyone as though it were a fresh move. Not offering it is the safe
   answer; dragging the token back is one gesture. */
const keep = action => { if (!isPlayerMode()) remember(action); };

/* A drawn wall came or went (B5): the parsed walls are stale, a door left on
   an edge that is now no wall at all goes, and the light follows. */
function wallChanged(changed) {
  if (!changed) return;
  invalidateRooms(); cleanDoors(); computeLight(); requestDraw();
}

/**
 * Step the history one way. Refused mid-drag and mid-polygon, where the
 * thing being made is not finished enough to be undone and undoing what came
 * before it would pull the ground out from under the hand.
 */
function stepHistory(which) {
  if (isPlayerMode() || ui.drag || poly) return;
  const r = (which === 'redo' ? redo : undo)(ui.undo, state.items, state.sceneId, state.light);
  if (!r) { toast(which === 'redo' ? 'Nothing to redo' : 'Nothing to undo'); return; }

  /* Something came off the map: let go of anything still pointing at it, and
     close the cards that were about it. A restored item is a fresh object, so
     nothing old can be pointing at it. */
  if (r.removed.length) {
    const gone = new Set(r.removed);
    if (ui.sel.item && gone.has(ui.sel.item.id)) ui.sel.item = null;
    ui.sel.group = ui.sel.group.filter(i => !gone.has(i.id));
    if (ui.hover && gone.has(ui.hover.id)) ui.hover = null;
    hidePop(); hideTokenCard(); hideMonsterCard(); hideStatCard(); hideGroupCard(); hideTokenMenu();
  }
  /* A map moved, came or went: the same hook a drag ends with, so the
     scene's preview and the Map window follow. Corners clicked on a map that
     has just gone are corners of nothing. */
  if (r.maps) {
    if (ui.align && !alignTarget()) cancelAlign();
    onImagesChanged?.();
  }
  // Rooms or doors came back (B14a): the parsed room cells are stale.
  if (r.rooms) invalidateRooms();
  if (r.light) computeLight();
  requestDraw();
  publishSoon();
}

/**
 * Open whatever this item's card is.
 *
 * Three kinds of token and three cards: a character has the sheet behind it, a
 * book monster has the book, and anything else carries its own stat block — or
 * is told how to get one. An image's card is the Map window, where every
 * control for it lives. Anything else has no card and opens the property
 * panel instead.
 *
 * One function rather than the same three-way `if` in the four places that
 * wanted it, because when the third kind of token arrived only two of those
 * places were taught about it.
 */
/* A merchant's token opens the Shop (S25). shop.js sets this, so this file
   never imports the shop. */
let shopOpener = null;
export const setShopOpener = fn => { shopOpener = fn; };

export function openCardFor(it) {
  if (!it) return;
  if (it.shopId && shopOpener?.(it)) return;
  if (it.kind === 'image') { revealWin('map'); return renderIfOpen('map'); }
  if (it.kind !== 'token') return showPopFor(it);
  if (hasTokenCard(it)) return showTokenCard(it);
  if (it.monster) return showMonsterCard(it);
  return showStatCard(it);
}
setOpenOne(openCardFor);

/* ---- the polygon being drawn ----

   Every other draw mode is a drag: press, move, release, done. A polygon is
   not — it is a series of clicks, and it is finished by saying so. So it
   cannot live in `ui.drag`, which is cleared on every pointerup, and it keeps
   its own place here.

   `pts` is what has been committed. The live edge to the pointer is drawn from
   `ui.temp`, which is rebuilt on every move, so the shape you are about to get
   is the shape on screen. */
let poly = null;

/* How strongly a new shape is filled: nothing when the Fill toggle is off,
   otherwise the slider. Read off the bar for the same reason the colour and
   the width are — the bar is where the answer lives, and reading it at the
   moment of drawing is what lets you change your mind between two shapes. */
const drawFill = () =>
  ($('fillToggle').classList.contains('on') ? +$('fillStrength').value / 100 : 0);

/** Throw away the polygon in progress, if there is one. */
export function cancelPoly() {
  if (!poly) return false;
  poly = null;
  ui.temp = null;
  requestDraw();
  return true;
}

/**
 * Finish the polygon in progress and put it on the map.
 *
 * Fewer than three points is not a shape, so it is dropped rather than left as
 * a line pretending to be one. Called by Enter, by a double-click, and by
 * clicking back on the first point.
 */
export function endPoly() {
  if (!poly) return false;
  const { pts, color, width, fill, layerId } = poly;
  poly = null;
  ui.temp = null;
  if (pts.length < 3) { requestDraw(); return false; }
  const it = {
    id: id(), layerId, kind: 'stroke', closed: true,
    pts, color, width, fill,
    x: pts[0][0], y: pts[0][1],
  };
  state.items.push(it);
  keep(createAction(state.items, [it]));
  ui.sel.item = it;
  computeLight();
  requestDraw();
  return true;
}


/* ---- reaching what is underneath ----

   Select takes the best thing under the pointer from every layer (see
   pickStack in hittest.js), so something has to reach the thing under that.
   Two ways, both from D1: Alt-click goes straight to it, and a second click on
   the same spot moves on to it — the press keeps hold of what is selected, so
   it can still be dragged, and only a click that did not move steps down.

   "The same spot" is a few pixels with the camera where it was. A second
   press inside the double-click time is the second half of a double-click,
   which opens the top thing's card, so it is not taken as a step down as well;
   otherwise double-clicking a token on a drawing would select the drawing
   and open the token. */
const SAME_SPOT_PX = 4;
const DOUBLE_CLICK_MS = 500;
let lastPress = null;

/* Alt held while a map drag begins (2026-12-16, trial): the same drag that adds
   removes instead. Rooms cut the cells, the Wall tool takes off the walls it
   crosses. Read once, on the press, so the preview, the work and the single
   undo step all agree. */
export const dragRemoves = e => !!e?.altKey;

function pressedAgain(sx, sy) {
  const p = lastPress;
  if (!p) return false;
  if (p.cx !== state.cam.x || p.cy !== state.cam.y || p.z !== state.cam.z) return false;
  if (performance.now() - p.t < DOUBLE_CLICK_MS) return false;
  return Math.abs(sx - p.sx) <= SAME_SPOT_PX && Math.abs(sy - p.sy) <= SAME_SPOT_PX;
}

/* What a player's hand may take: their own token, and nothing else on the
   narrator's map. Null for the narrator, who may take anything. */
const handAllows = () => (isPlayerMode() ? it => it.charId === PLAYER_CHAR_ID : null);

/* A short name for whatever a step down landed on, for the toast. */
function nameOf(it) {
  if (it.name) return it.name;
  if (it.kind === 'fixture') return fixtureName(it);
  return {
    token: 'a token', lamp: 'a lamp', stroke: it.closed ? 'a polygon' : 'a drawing',
    line: it.arrow ? 'an arrow' : 'a line', shape: 'a shape', ellipse: 'an ellipse',
    text: `"${String(it.text || '').slice(0, 24)}"`, image: 'a map image',
  }[it.kind] || 'something';
}

/* Moving an image is this module's job; refreshing the scene's preview and
   the Map window, and the map store, are the scene's. A hook rather than an
   import, because scenes.js already reaches this way round. */
let onImagesChanged = null;
export function setImageHook(fn) { onImagesChanged = fn; }

const isArt = it => it?.kind === 'image';

/* ---- the menu on a token (S17) ----

   A right click opens it, and a right drag still pans: the button has to come
   up within a few pixels of where it went down. On a touch screen it is a
   long press on the token, held still. */
const LONG_PRESS_MS = 500;
const LONG_PRESS_PX = 6;

/** The token under a screen point that this hand may reach, or null. For the
    menu paths only: a placed object (a fixture) has the Narrator's menu too,
    so the Narrator's press finds whichever of the two is on top (the stack's
    own order). A player gets tokens only, as before. */
function tokenAt(sx, sy) {
  const w = s2w(sx, sy);
  const stack = pickStack(w.x, w.y, { allow: handAllows(), locked: true });
  const player = isPlayerMode();
  return stack.find(i => i.kind === 'token' || (!player && i.kind === 'fixture')) || null;
}

function menuOn(it, sx, sy) {
  if (!openTokenMenu(it, { x: sx, y: sy })) return;
  // Selected, so it is plain which token the menu is about.
  if (!ui.sel.group.includes(it)) { ui.sel.group = []; ui.sel.item = it; }
  requestDraw();
}

function longPress(sx, sy) {
  const drag = ui.drag;
  if (drag && drag.mode !== 'move' && drag.mode !== 'pan') return;
  const it = tokenAt(sx, sy);
  if (!it) return;
  // The press began a drag: put back whatever it nudged, and let go.
  if (drag?.mode === 'move') {
    for (const p of drag.before) {
      const moved = state.items.find(i => i.id === p.id);
      if (moved) moveItem(moved, p.x, p.y);
    }
  }
  ui.drag = null; ui.temp = null;
  computeLight();
  menuOn(it, sx, sy);
}

export function initTools() {
  const cv = view.cv;

  /* The sheet window fades while the map is pressed or zoomed (S14). Separate
     listeners, so no early return in the handlers below can skip them. */
  cv.addEventListener('pointerdown', mapPress);
  cv.addEventListener('pointerup', mapRelease);
  cv.addEventListener('pointercancel', mapRelease);
  cv.addEventListener('wheel', mapWheel, { passive: true });

  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId);
    const sx = e.offsetX, sy = e.offsetY;
    const w = s2w(sx, sy);
    const L = activeLayer();
    hidePop(); hideTextEntry(); hideTokenCard(); hideMonsterCard(); hideStatCard(); hideGroupCard(); hideTokenMenu();

    /* Aligning the map to the grid takes the next two plain clicks, whatever
       the tool. A middle or right drag still pans and Shift still measures,
       so zooming in close to click a corner exactly does not end it. */
    if (ui.align && e.button === 0 && !e.shiftKey) {
      alignClick(w);
      renderIfOpen('map');
      return;
    }

    /* "Place your tokens" (B3): while the banner is up, a player's next plain
       click is where they want to stand, and nothing else. */
    if (placeCallOpen() && e.button === 0 && !e.shiftKey && placeAtClick(w)) return;

    /* A target pick from the roll tray (B12) takes the next plain click. */
    if (e.button === 0 && !e.shiftKey && targetClick(w)) return;

    /* The ruler.

       A drag measures and lets go. A click starts a path that stays open, so
       corners can be added one at a time — which is how you measure round a
       wall rather than through it. Alt on the way out leaves it on the map.

       Shift-drag still measures from any tool, because wanting to know how far
       something is in the middle of doing something else is the common case
       and always was. */
    if (state.tool === 'ruler' || e.shiftKey) {
      if (measureOpen() && state.tool === 'ruler') {
        addWaypoint(w);
        ui.drag = { mode: 'measure', sx, sy, waypoint: true };
      } else {
        startMeasure(w);
        ui.drag = { mode: 'measure', sx, sy };
      }
      return;
    }

    if (e.button === 1 || e.button === 2 || state.tool === 'pan') {
      // A right press that does not travel opens the token's menu (S17).
      ui.drag = { mode: 'pan', sx, sy, cx: state.cam.x, cy: state.cam.y, menu: e.button === 2 };
      return;
    }

    /* The Place tool (B18) over an object already down picks it up, as
       Select would, so a room can be furnished and arranged without
       switching tools. Anywhere else it places the chosen object. */
    const grabbing = state.tool === 'place' && !e.altKey && fixtureLike(pickStack(w.x, w.y)[0]);

    if (state.tool === 'select' || grabbing) {
      /* Doors first: click a door to open or close it. The Narrator's table
         only. A player's click opened it on their screen alone, nobody else
         saw it, and the open door was a gap in the walls that hold their
         token until the next board, which might not come for a long time.
         Their click goes on to their own token, or says who opens doors. */
      const dk = !grabbing && doorHit(w.x, w.y);
      if (dk && !isPlayerMode()) {
        const d = state.light.doors[dk];
        d.open = !d.open;
        computeLight(); requestDraw();
        toast(d.open ? 'Door opened' : 'Door closed');
        return;
      }
      /* A corner handle of the already-selected image, before anything else:
         it sits over the image's own pixels and over whatever is drawn on
         top, and it is a 7px target that has to win. That is the "handles"
         at the head of the precedence. */
      const handle = !isPlayerMode() && imageHandleAt(sx, sy, w2s);
      if (handle) {
        ui.drag = { mode: 'imgscale', it: handle.it, corner: handle.corner, before: placementOf(handle.it), moved: false };
        return;
      }

      /* Every visible, unlocked layer, best first; a player's hand only
         ever finds their own token. */
      const again = pressedAgain(sx, sy);
      lastPress = { sx, sy, cx: state.cam.x, cy: state.cam.y, z: state.cam.z, t: performance.now() };
      const stack = pickStack(w.x, w.y, { allow: handAllows() });
      const wasSelected = ui.sel.item;
      const { item: it, next } = chooseFromStack(stack, ui.sel.item, { alt: e.altKey, again });
      if (it) {
        normaliseItem(it);
        /* Grabbing one of a selected group drags the whole group, keeping
           the spacing between them. Grabbing anything else starts over. */
        const inGroup = ui.sel.group.includes(it);
        if (!inGroup) ui.sel.group = [];
        ui.sel.item = it;
        ui.drag = {
          mode: 'move', it, dx: w.x - it.x, dy: w.y - it.y, moved: false,
          // What a click here steps down to, if this press is a click.
          next,
          // Where everything being dragged started, for undo on release.
          before: positionsOf(inGroup ? ui.sel.group : [it]),
          /* What was lit when the drag began. A player may only end a move
             somewhere they could see from where they stood (B3). */
          lit: computed.litCells,
          group: inGroup
            ? ui.sel.group.filter(g => g !== it).map(g => (normaliseItem(g), { it: g, dx: w.x - g.x, dy: w.y - g.y }))
            : null,
        };
        /* Grabbing a map opens the window that manages it, which is where
           every control for it lives. */
        if (isArt(it)) { revealWin('map'); renderIfOpen('map'); }
        // Letting go of one for something else: the window stops being about it.
        else if (isArt(wasSelected)) renderIfOpen('map');
        requestDraw(); return;
      }

      /* Empty space drags a selection box, the way an RTS does. Panning is
         still middle or right drag, and the Pan tool (H). A player gets the
         old pan, since they have nothing on the map to marquee. */
      const hadArt = isArt(ui.sel.item);
      ui.sel.item = null;
      ui.sel.group = [];
      if (hadArt) renderIfOpen('map');
      if (isPlayerMode()) {
        if (dk) toast('Only the Narrator opens and closes doors.');
        ui.drag = { mode: 'pan', sx, sy, cx: state.cam.x, cy: state.cam.y };
      } else {
        ui.drag = { mode: 'marquee', x0: w.x, y0: w.y, x1: w.x, y1: w.y, add: e.ctrlKey || e.metaKey };
      }
      requestDraw(); return;
    }

    if (state.tool === 'rooms') {
      // The arrival spot (B3): a click sets it on that cell, or clears it there.
      if (state.roomMode === 'arrival') {
        arrivalClick(cellOf(w.x, w.y));
        return;
      }
      /* Doors are fixtures and the floor and walls are the Room (B4): a
         locked group is not edited, the same as a locked group's items. */
      const roomGroup = groupLayer(state.roomMode === 'door' ? 'draw' : 'map');
      if (roomGroup?.locked) { toast(`${roomGroup.name} is locked. Unlock it in Layers.`); return; }
      if (state.roomMode === 'door') {
        const ek = nearestEdge(w.x, w.y);
        if (!ek) { toast('Click closer to a wall edge'); return; }
        // On any wall: a room edge or one drawn with the Wall tool (B5).
        if (!doorFits(state.light, ek)) { toast('Doors go on walls. Draw one with Wall, or use a room edge.'); return; }
        // Placing and taking off a door is undoable (B14a); opening one is not.
        const before = lightSnapshot(state.light);
        if (state.light.doors[ek]) {
          delete state.light.doors[ek];
          toast('Door removed');
        } else {
          state.light.doors[ek] = { open: false };
          toast('Door placed, closed');
        }
        keep(lightAction(before, state.light));
        computeLight(); requestDraw(); return;
      }
      /* Wall (B5): click an edge to add or take off a drawn wall; drag to
         carry on along the same line. The first edge decides both what the
         drag does (adds if it had no wall, takes off if it had one) and the
         line it runs along, so a hand that wanders still draws one straight
         run, and a fast drag fills every edge it skipped. */
      if (state.roomMode === 'wall') {
        const ek = nearestEdge(w.x, w.y);
        if (!ek) { toast('Click closer to a cell edge'); return; }
        const [x, y, dir] = ek.split(',');
        const on = dragRemoves(e) ? false : !state.light.walls?.[ek];
        ui.drag = {
          mode: 'wall', on, dir, before: lightSnapshot(state.light),
          line: dir === 'e' ? +x : +y, at: dir === 'e' ? +y : +x,
        };
        wallChanged(setWall(state.light, ek, on));
        return;
      }
      const c = cellOf(w.x, w.y);
      // Alt turns an Add drag into a Cut; the Cut mode already removes.
      const erase = state.roomMode === 'cut' || dragRemoves(e);
      ui.drag = { mode: 'room', c0: c, erase };
      /* The cells, not a rectangle where they would be on a square grid. The
         old preview multiplied the cell by the grid size to get a world
         position, which is only true for squares — on a diamond lattice it
         drew the shape hundreds of pixels from the cells it was about to
         change, while changing exactly the right ones. */
      ui.temp = {
        kind: erase ? 'roomCut' : 'roomAdd',
        c0x: c.cx, c0y: c.cy, c1x: c.cx, c1y: c.cy,
      };
      requestDraw(); return;
    }

    /* The group this tool puts things in (B4). Locked, it takes nothing new. */
    const toolGroup = TOOL_LAYER[state.tool] && groupLayer(TOOL_LAYER[state.tool]);
    if (toolGroup?.locked) { toast(`${toolGroup.name} is locked. Unlock it in Layers.`); return; }

    if (state.tool === 'token') {
      /* Drop one and go back to Select. Placing a token is nearly always a
         single act, and staying in the tool meant the next click — to move it,
         to open its card — laid down another one instead. Shift keeps the tool
         held down for laying out a group in one go. */
      const p = snapCenter(w.x, w.y);
      // A token goes on a token layer, whatever the layers panel has selected.
      const tl = layerForKind('token');
      const it = {
        id: id(), layerId: (tl || L).id, kind: 'token', x: p.x, y: p.y, size: 1,
        color: $('drawColor').value,
        name: 'Token ' + (state.items.filter(i => i.kind === 'token').length + 1),
      };
      state.items.push(it); ui.sel.item = it;
      keep(createAction(state.items, [it]));
      computeLight(); requestDraw(); showPopFor(it);
      if (!e.shiftKey) setTool('select');
      return;
    }

    /* Place (B18): drop the object chosen in the palette, lined up with the
       cells, and select it. The tool stays, for furnishing a room in a run;
       a click on an object already down picks it up instead (above). */
    if (state.tool === 'place') {
      const it = makeFixture(state.placeFixture, w.x, w.y, state.grid, id(), (layerForKind('fixture') || L).id);
      state.items.push(it);
      keep(createAction(state.items, [it]));
      ui.sel.item = it; ui.sel.group = [];
      if (affectsLight(it)) computeLight();
      requestDraw();
      return;
    }

    if (state.tool === 'draw') {
      const color = $('drawColor').value;
      const width = +$('drawWidth').value;
      const fill = drawFill();
      if (state.drawMode === 'text') { showTextEntry(sx, sy, w.x, w.y, color); return; }

      /* A polygon is clicks, not a drag. Clicking back on the first point
         closes it, which is the gesture every drawing program uses and means
         the common case needs no keyboard at all. */
      if (state.drawMode === 'poly') {
        const p = snapPoint(w.x, w.y);
        if (!poly) {
          poly = { pts: [[p.x, p.y]], color, width, fill, layerId: (layerForKind('stroke') || L).id };
        } else if (closesPoly(poly.pts, p.x, p.y, Math.max(10 / state.cam.z, 6))) {
          return void endPoly();
        } else {
          poly.pts.push([p.x, p.y]);
        }
        requestDraw();
        return;
      }

      if (state.drawMode === 'pencil') {
        ui.drag = { mode: 'pencil' };
        ui.temp = { kind: 'stroke', pts: [[w.x, w.y]], color, width };
      } else {
        const p = snapPoint(w.x, w.y);
        ui.drag = { mode: 'drawshape', ox: p.x, oy: p.y };
        if (state.drawMode === 'line' || state.drawMode === 'arrow') {
          ui.temp = {
            kind: 'line', x: p.x, y: p.y, x2: p.x, y2: p.y, color, width,
            arrow: state.drawMode === 'arrow' || undefined,
          };
        } else {
          ui.temp = {
            kind: state.drawMode === 'ellipse' ? 'ellipse' : 'shape',
            x: p.x, y: p.y, w: 0, h: 0, color, width, fill,
          };
        }
      }
      requestDraw(); return;
    }

    if (state.tool === 'erase') {
      /* The same reach as Select, locked layers included so the lock can be
         named. Never map art: one stray click with the eraser would take the
         battlemap off, and a map is deleted on purpose, from its window. */
      const it = pickStack(w.x, w.y, { locked: true }).find(x => x.kind !== 'image');
      /* A locked layer refuses the eraser for the same reason it refuses a
         drag: locking the map layer is how a narrator draws over it without
         wrecking it, and an eraser that ignored the lock deleted it anyway. */
      // A locked item (fix-table-ui) refuses it too.
      const why = it && lockReason(it);
      if (why) { toast(why); return; }
      if (it) {
        keep(removeAction(state.items, [it]));
        state.items = state.items.filter(i => i !== it);
        if (ui.sel.item === it) ui.sel.item = null;
        if (ui.hover === it) ui.hover = null;
        ui.sel.group = ui.sel.group.filter(x => x !== it);
        computeLight(); requestDraw();
      }
    }
  });

  /* Pointing at a token, with nothing being dragged. Tracked separately from
     the drag handler below because it has to run when there is no drag at all,
     and it repaints only when the answer changes — a pointermove fires far too
     often to redraw on every one. */
  cv.addEventListener('pointermove', e => {
    // The pencil's brush circle follows the pointer, mid-stroke too.
    if (state.tool === 'draw' && state.drawMode === 'pencil') { setBrushPoint(e.offsetX, e.offsetY); requestDraw(); }
    else if (setBrushPoint(NaN, NaN)) requestDraw();
    if (ui.drag) return;
    const w = s2w(e.offsetX, e.offsetY);

    /* A polygon in progress follows the pointer: what is on screen is the
       shape you are about to get, including the edge back to the start. A
       drawing tool that only showed the edges already committed would make
       you place the last point blind. */
    if (poly) {
      const p = snapPoint(w.x, w.y);
      ui.temp = {
        kind: 'stroke', closed: poly.pts.length > 1,
        pts: [...poly.pts, [p.x, p.y]],
        color: poly.color, width: poly.width, fill: poly.fill,
      };
      requestDraw();
      return;
    }

    const it = pick(w.x, w.y);
    const over = it && (it.kind === 'token' || it.kind === 'lamp') ? it : null;
    if (over === ui.hover) return;
    ui.hover = over;
    requestDraw();
  });

  cv.addEventListener('pointerleave', () => {
    if (setBrushPoint(NaN, NaN)) requestDraw();
    if (!ui.hover) return;
    ui.hover = null;
    requestDraw();
  });

  cv.addEventListener('pointermove', e => {
    const drag = ui.drag;
    if (!drag) return;
    const sx = e.offsetX, sy = e.offsetY;
    const w = s2w(sx, sy);

    if (drag.mode === 'measure') {
      moveMeasure(w);
      return;
    }
    else if (drag.mode === 'imgscale') {
      // Edited in place: the selection, the align and undo all hold it by id or reference.
      if (setPlacement(drag.it, scaleFromCorner(drag.it, drag.corner, w.x, w.y))) drag.moved = true;
    }
    else if (drag.mode === 'pan') {
      if (drag.menu && Math.hypot(sx - drag.sx, sy - drag.sy) > SAME_SPOT_PX) drag.menu = false;
      state.cam.x = drag.cx + (sx - drag.sx);
      state.cam.y = drag.cy + (sy - drag.sy);
    }
    else if (drag.mode === 'move') {
      let nx = w.x - drag.dx, ny = w.y - drag.dy;
      if ((drag.it.kind === 'token' || drag.it.kind === 'lamp') && state.grid.show) {
        const p = snapCenter(nx, ny); nx = p.x; ny = p.y;
      } else if (drag.it.kind === 'fixture' && state.grid.show) {
        // A fixture (B18) lands lined up with the cells its footprint covers.
        const { fw, fh } = footprintSize(drag.it);
        const p = snapFixture(nx, ny, fw, fh, state.grid); nx = p.x; ny = p.y;
      }
      // One implementation for every kind, and it refuses a bad destination.
      if (moveItem(drag.it, nx, ny)) drag.moved = true;
      // The rest of the group follows, holding its spacing.
      if (drag.group) for (const m of drag.group) moveItem(m.it, w.x - m.dx, w.y - m.dy);
    }
    else if (drag.mode === 'marquee') {
      drag.x1 = w.x; drag.y1 = w.y;
      ui.temp = { kind: 'marquee', x: Math.min(drag.x0, drag.x1), y: Math.min(drag.y0, drag.y1),
        w: Math.abs(drag.x1 - drag.x0), h: Math.abs(drag.y1 - drag.y0) };
    }
    else if (drag.mode === 'pencil') {
      const last = ui.temp.pts[ui.temp.pts.length - 1];
      if (Math.hypot(w.x - last[0], w.y - last[1]) > 2 / state.cam.z) { ui.temp.pts.push([w.x, w.y]); invalidateBounds(ui.temp); }
    }
    else if (drag.mode === 'drawshape') {
      const p = snapPoint(w.x, w.y);
      if (ui.temp.kind === 'line') { ui.temp.x2 = p.x; ui.temp.y2 = p.y; }
      else {
        ui.temp.x = Math.min(drag.ox, p.x); ui.temp.y = Math.min(drag.oy, p.y);
        ui.temp.w = Math.abs(p.x - drag.ox); ui.temp.h = Math.abs(p.y - drag.oy);
      }
    }
    else if (drag.mode === 'room') {
      const c = cellOf(w.x, w.y);
      ui.temp.c0x = Math.min(drag.c0.cx, c.cx); ui.temp.c1x = Math.max(drag.c0.cx, c.cx);
      ui.temp.c0y = Math.min(drag.c0.cy, c.cy); ui.temp.c1y = Math.max(drag.c0.cy, c.cy);
      drag.c1 = c;
    }
    else if (drag.mode === 'wall') {
      const c = cellOf(w.x, w.y);
      const to = drag.dir === 'e' ? c.cy : c.cx;
      let changed = false;
      for (let p = drag.at; p !== to;) {
        p += to > p ? 1 : -1;
        const k = drag.dir === 'e' ? edgeKey(drag.line, p, 'e') : edgeKey(p, drag.line, 's');
        changed = setWall(state.light, k, drag.on) || changed;
      }
      drag.at = to;
      wallChanged(changed);
    }
    requestDraw();
  });

  /* A drag ends on pointerup, or on pointercancel when the browser takes the
     pointer away (a touch turned into a scroll, the window lost focus, the
     pen left the screen). Before R15 a cancel ended nothing: a token or a wall
     run already changed on the map was never recorded, and the drag stayed
     open, so Ctrl+Z was refused until the next press. A cancelled drag keeps
     what the hand already did to the map (a move, a resize, a wall run) and
     drops what was only a preview (a box, a ruler, a stroke, a room). */
  const KEEP_ON_CANCEL = new Set(['move', 'imgscale', 'wall']);
  const endDrag = (e, cancelled = false) => {
    const drag = ui.drag;
    if (!drag) return;
    const temp = ui.temp;
    if (cancelled && !KEEP_ON_CANCEL.has(drag.mode)) { ui.temp = null; ui.drag = null; requestDraw(); return; }

    if (drag.mode === 'marquee') {
      /* Everything on a visible, unlocked layer whose centre falls inside the
         box. Centre rather than overlap, so a big token half under the box is
         not swept up by a small drag. A box you barely moved is a click: it
         just clears the selection. */
      const x0 = Math.min(drag.x0, drag.x1), x1 = Math.max(drag.x0, drag.x1);
      const y0 = Math.min(drag.y0, drag.y1), y1 = Math.max(drag.y0, drag.y1);
      if (x1 - x0 > 4 || y1 - y0 > 4) {
        const hits = state.items.filter(i => {
          /* Never map art. A box dragged over a battlemap to gather tokens
             is a box over the map, not a box round it, and a map swept into a
             group would be dragged along with them. */
          if (isArt(i)) return false;
          if (!itemFree(i)) return false;
          /* A token's x,y is its centre; a drawing's is an anchor that may
             sit anywhere along it. Measure both from the middle of what is
             actually drawn. */
          const b = i.kind === 'token' || fixtureLike(i) ? null : itemBounds(i);
          const cx = b ? b.x + b.w / 2 : i.x;
          const cy = b ? b.y + b.h / 2 : i.y;
          return cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1;
        });
        ui.sel.group = drag.add ? [...new Set([...ui.sel.group, ...hits])] : hits;
        ui.sel.item = ui.sel.group.length === 1 ? ui.sel.group[0] : null;
        /* One token opens its own card, the way a click does. More than one
           opens the group card: the selection is the thing you just made, so
           it is the thing the card should be about. */
        if (ui.sel.group.length === 1) {
          openCardFor(ui.sel.group[0]);
        } else if (ui.sel.group.length > 1) {
          showGroupCard();
        }
      } else if (!isPlayerMode()) {
        /* A click that found nothing it may take. Where something IS there
           and its layer is locked, that is the one "why did my click find
           nothing" left, so it is said rather than discovered. */
        /* A locked item (fix-table-ui) opens as a click on it would: its
           card or panel is where Unlock is. It is selected, not dragged. */
        const held = lockedItemAt(drag.x0, drag.y0);
        if (held) { ui.sel.item = held; ui.sel.group = []; openCardFor(held); }
        const L = !held && lockedUnder(drag.x0, drag.y0);
        if (L) toast(`${L.name} is locked. Unlock it in Layers to pick that up.`);
      }
      ui.temp = null; ui.drag = null; requestDraw();
      return;
    }
    if (drag.mode === 'imgscale') {
      if (drag.moved) {
        keep(placeAction(drag.before, drag.it));
        onImagesChanged?.();
      }
      ui.temp = null; ui.drag = null; requestDraw();
      return;
    }
    if (drag.mode === 'measure') {
      /* Barely moved means it was a click, not a drag: the path stays open for
         the next corner. A real drag is the whole measurement, and ends. */
      const moved = Math.abs(e.offsetX - drag.sx) + Math.abs(e.offsetY - drag.sy) > 4;
      if (!moved && state.tool === 'ruler') {
        if (ui.measure) ui.measure.open = true;
      } else if (e.altKey) {
        pinMeasure();
      } else {
        endMeasure();
      }
    }
    else if (drag.mode === 'move') {
      /* Walls hold a player's token (B3). A refused move goes back where the
         drag began and is not a move at all: nothing to undo, nothing sent,
         no card opened as though it were a click. The Narrator is never held. */
      const why = drag.moved && isPlayerMode() && refusedMove(drag.before, drag.lit);
      if (why) {
        putBack(drag.before);
        toast(why);
        ui.temp = null; ui.drag = null; requestDraw();
        return;
      }
      if (drag.moved && (affectsLight(drag.it) || drag.group?.some(m => affectsLight(m.it)))) computeLight();
      // The whole drag, group and all, is one thing to undo.
      if (drag.moved) keep(moveAction(drag.before, state.items));
      if (drag.moved) sayProvokes(drag.before);
      // A map that moved changes the scene's preview and the Map window.
      if (drag.moved && isArt(drag.it)) onImagesChanged?.();
      /* A player owns exactly one thing on this map: where their token is.
         Said on release rather than per frame — the room needs the answer,
         not the journey. */
      if (drag.moved && isPlayerMode()) publishMyToken();
      /* A second click on the same spot steps down to what is underneath,
         and says what it landed on: the thing selected may be hidden under
         the one on top of it. */
      if (cancelled) { /* not a click: no card */ }
      else if (!drag.moved && drag.next) {
        ui.sel.item = drag.next;
        ui.sel.group = [];
        toast(`Underneath: ${nameOf(drag.next)}`);
        openCardFor(drag.next);
      }
      // A click, not a drag. Every token opens a card of some kind; a shape
      // or a lamp opens the property panel, the way it does when placed.
      else if (!drag.moved) openCardFor(drag.it);
    }
    else if (drag.mode === 'pencil') {
      /* A stroke is a bag of points, but dragging one needs a reference to
         measure the move against. Without it `w.x - it.x` is NaN and every
         point becomes NaN on the first drag, which looks like the drawing
         vanishing. The anchor is only a reference; the points are the shape. */
      if (temp.pts.length > 1) {
        const it = {
          id: id(), layerId: (layerForKind('stroke') || activeLayer()).id,
          x: temp.pts[0][0], y: temp.pts[0][1],
          ...temp,
        };
        state.items.push(it);
        keep(createAction(state.items, [it]));
      }
    }
    else if (drag.mode === 'drawshape') {
      const big = temp.kind === 'line'
        ? Math.hypot(temp.x2 - temp.x, temp.y2 - temp.y) > 3
        : temp.w > 3 && temp.h > 3;
      if (big) {
        const it = { id: id(), layerId: (layerForKind(temp.kind) || activeLayer()).id, ...temp };
        state.items.push(it);
        keep(createAction(state.items, [it]));
      }
    }
    else if (drag.mode === 'room') {
      const c1 = drag.c1 || drag.c0;
      // One rectangle, one undo (B14a); a cut over bare floor records nothing.
      const before = lightSnapshot(state.light);
      if (drag.erase) cutRoomRect(drag.c0.cx, drag.c0.cy, c1.cx, c1.cy);
      else addRoomRect(drag.c0.cx, drag.c0.cy, c1.cx, c1.cy);
      keep(lightAction(before, state.light));
    }
    else if (drag.mode === 'wall') {
      // The whole run is one undo (B14a); a run that changed nothing, none.
      keep(lightAction(drag.before, state.light));
    }
    else if (drag.mode === 'pan' && drag.menu && !cancelled) {
      // A click, not a pan: the hand's few pixels of travel are undone.
      state.cam.x = drag.cx; state.cam.y = drag.cy;
      const it = tokenAt(drag.sx, drag.sy);
      if (it) menuOn(it, drag.sx, drag.sy);
    }
    ui.temp = null; ui.drag = null; requestDraw();
  };
  cv.addEventListener('pointerup', e => endDrag(e));
  cv.addEventListener('pointercancel', e => endDrag(e, true));

  cv.addEventListener('contextmenu', e => e.preventDefault());

  /* The long press. Added after the main handlers, so the drag the press
     starts is already there to be let go of. */
  let held = null;
  const letGo = () => { clearTimeout(held?.timer); held = null; };
  cv.addEventListener('pointerdown', e => {
    letGo();                                  // a second finger ends the first's
    if (e.pointerType !== 'touch' || !e.isPrimary || ui.align) return;
    if (state.tool !== 'select' && state.tool !== 'pan') return;
    const sx = e.offsetX, sy = e.offsetY;
    held = { sx, sy, timer: setTimeout(() => { held = null; longPress(sx, sy); }, LONG_PRESS_MS) };
  });
  cv.addEventListener('pointermove', e => {
    if (held && Math.hypot(e.offsetX - held.sx, e.offsetY - held.sy) >= LONG_PRESS_PX) letGo();
  });
  cv.addEventListener('pointerup', letGo);
  cv.addEventListener('pointercancel', letGo);

  cv.addEventListener('dblclick', e => {
    // The other way to finish a polygon, and the one most drawing programs
    // teach. The second click of the pair has already added its point.
    if (poly) { endPoly(); return; }
    const w = s2w(e.offsetX, e.offsetY);
    // Same rule as a single click: a player reaches their own token and
    // nothing else. Without this, a double-click opened the property panel —
    // and its Delete button — on anything on the narrator's map.
    const it = pickStack(w.x, w.y, { allow: handAllows(), locked: true })[0];
    if (it) {
      ui.sel.item = it; requestDraw();
      // Alt goes straight past the card to the full sheet.
      const ch = characterFor(it);
      if (e.altKey && ch) { hidePop(); hideTokenCard(); return openSheet(ch); }
      openCardFor(it);
      return;
    }
    addPing(w.x, w.y);
  });

  cv.addEventListener('wheel', e => {
    e.preventDefault();
    const f = e.deltaY < 0 ? 1.1 : 1 / 1.1;
    const nz = Math.min(4, Math.max(.2, state.cam.z * f));
    const w = s2w(e.offsetX, e.offsetY);
    state.cam.x = e.offsetX - w.x * nz;
    state.cam.y = e.offsetY - w.y * nz;
    state.cam.z = nz;
    updateZoomLbl(); requestDraw();
  }, { passive: false });

  window.addEventListener('keydown', e => {
    if (e.target.matches('input,textarea,select,[contenteditable]')) return;
    /* Before anything else reads the key: Ctrl+Z means undo whatever is
       selected or open. Typing is already excluded above, so the browser's own
       undo in a text box is left alone. */
    const hist = historyFor(e);
    if (hist) { e.preventDefault(); stepHistory(hist); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && (ui.sel.item || ui.sel.group.length)) {
      // A locked item stays (fix-table-ui); its panel's Delete still takes it.
      const gone = new Set(ui.sel.group.filter(i => !itemLocked(i)));
      if (ui.sel.item && !itemLocked(ui.sel.item)) gone.add(ui.sel.item);
      if (!gone.size) { toast(lockReason(ui.sel.item || ui.sel.group[0])); return; }
      keep(removeAction(state.items, [...gone]));
      state.items = state.items.filter(i => !gone.has(i));
      ui.sel.item = null; ui.sel.group = [];
      if (gone.has(ui.hover)) ui.hover = null;
      /* A map deleted here keeps its bytes for as long as Ctrl+Z could want
         them; scenes.js lets them go when the history does. */
      if ([...gone].some(isArt)) {
        if (ui.align && !alignTarget()) cancelAlign();
        onImagesChanged?.();
      }
      hidePop(); hideTokenMenu(); computeLight(); requestDraw();
    }
    if (e.key === 'Escape') {
      /* One Escape at a time: the reference first, then the thing being drawn
         right now, then what the ruler is showing, then the selection — so
         closing a card does not also drop the token you had picked.

         The half-drawn polygon comes early because it is the only one of these
         that is actively being made; everything below is something that has
         already happened. */
      if (hotkeysOpen()) { hideHotkeys(); return; }
      if (hideTokenMenu()) return;
      if (cancelAlign()) { renderIfOpen('map'); return; }
      if (cancelPoly()) return;
      if (clearMeasures()) return;
      const hadArt = isArt(ui.sel.item);
      ui.sel.item = null; ui.sel.group = [];
      if (hadArt) renderIfOpen('map');
      hidePop(); hideTextEntry(); hideTokenCard(); hideMonsterCard(); hideStatCard(); hideGroupCard(); requestDraw();
    }
    // Enter finishes whatever is open: a polygon, or a ruler path. Neither
    // clears what has already been pinned or drawn.
    if (e.key === 'Enter' && poly) { endPoly(); return; }
    if (e.key === 'Enter' && ui.measure) { endMeasure(); return; }
    /* Copy and paste (Narrator): Ctrl+C keeps the selected tokens, party and
       players' tokens left out; Ctrl+V puts fresh copies down one cell to the
       right, a cell further each time, as one undo. */
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !isPlayerMode() && (e.key === 'c' || e.key === 'C')) {
      const picked = [...new Set([...ui.sel.group, ui.sel.item].filter(Boolean))].filter(copyable);
      if (picked.length) {
        e.preventDefault();
        clip = { items: picked.map(it => structuredClone(it)), times: 0 };
        toast(`${picked.length} copied. Ctrl+V puts copies down.`);
      }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !isPlayerMode() && (e.key === 'v' || e.key === 'V')) {
      if (!clip?.items.length) return;
      e.preventDefault();
      clip.times++;
      const g = state.grid.size;
      const copies = pasteCopies(clip.items, { dx: g * clip.times, dy: 0, newId: id });
      state.items.push(...copies);
      remember(createAction(state.items, copies));
      ui.sel.group = copies.length > 1 ? copies : [];
      ui.sel.item = copies.length === 1 ? copies[0] : null;
      if (copies.length > 1) showGroupCard();
      computeLight(); requestDraw();
      toast(`${copies.length} pasted`);
      return;
    }
    // Select everything in the shown, unlocked groups.
    if ((e.key === 'a' || e.key === 'A') && (e.ctrlKey || e.metaKey) && !isPlayerMode()) {
      e.preventDefault();
      ui.sel.group = state.items.filter(i => {
        // Not the maps, for the reason the marquee leaves them out.
        if (isArt(i)) return false;
        return itemFree(i);
      });
      ui.sel.item = null;
      showGroupCard();
      requestDraw();
    }
    if (nudgeSelection(e)) return;

    if (e.metaKey || e.ctrlKey || e.altKey) return;

    // The reference, from the key every application uses for it.
    if (e.key === '?' || (e.key === '/' && e.shiftKey)) {
      e.preventDefault();
      return toggleHotkeys();
    }

    const w = windowFor(e.key);
    if (w) { e.preventDefault(); return toggleWin(w); }

    const t = toolFor(e.key);
    if (t) setTool(t);
  });

  /* Letting go of the pointer is the moment a change is finished, whatever the
     change was — a token dragged, a line drawn, a room cut, a door opened. One
     listener after the main one catches all of them without every branch
     having to remember to say so, and a pointer-up that changed nothing costs
     a fingerprint comparison and no write. */
  cv.addEventListener('pointerup', () => publishSoon());
  cv.addEventListener('pointercancel', () => publishSoon());

  initTextEntry();
}

/* `[` and `]` used to step through the layers to choose where new things
   landed. There is nothing to choose now (B4): a thing's kind decides its
   group. The hook stays so main.js still wires cleanly. */
export const setLayerStepHook = () => { };

/* ---- the arrow keys ----

   A pointer is for picking something up; arrows are for putting it down
   exactly. Dragging a token onto the right square is fiddly at low zoom and
   impossible at the pixel level, and an arrow key is the standard answer in
   every editor there has ever been.

   **A cell at a time, whatever the grid is doing.** The step is the grid's
   size because that is what a square means on a map, and it applies whether
   or not the grid is shown and whether or not Snap is on — a token sitting
   half a cell off keeps its offset and moves by whole squares, which is what
   someone nudging a deliberately-offset token wants. Shift gives a tenth of a
   cell for placing something between squares on purpose. */
const ARROWS = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

function nudgeSelection(e) {
  const dir = ARROWS[e.key];
  if (!dir || e.ctrlKey || e.metaKey || e.altKey) return false;

  /* Whatever is selected: one item, or a whole group that moves together and
     keeps its spacing. */
  const picked = ui.sel.group.length
    ? [...ui.sel.group]
    : ui.sel.item ? [ui.sel.item] : [];
  if (!picked.length) return false;

  // The same rules a drag obeys: your own token only, and not in a locked group.
  const movable = picked.filter(it => {
    const L = groupLayerOf(it);
    if (!L || L.locked || itemLocked(it)) return false;
    return !isPlayerMode() || it.charId === PLAYER_CHAR_ID;
  });
  if (!movable.length) return false;

  e.preventDefault();          // or the page scrolls out from under the map
  const step = state.grid.size * (e.shiftKey ? .1 : 1);

  const before = positionsOf(movable);
  let moved = false;
  for (const it of movable) {
    if (moveItem(it, it.x + dir[0] * step, it.y + dir[1] * step)) moved = true;
  }
  if (!moved) return true;
  // The same walls a drag meets (B3); the press is refused whole.
  const why = isPlayerMode() && refusedMove(before, computed.litCells);
  if (why) { putBack(before); toast(why); requestDraw(); return true; }
  // One press, one undo — the same as one drag.
  keep(moveAction(before, state.items));
  sayProvokes(before);
  cardsQuiet();   // the cards beside the token step aside for three seconds

  if (movable.some(affectsLight)) computeLight();
  if (movable.some(isArt)) onImagesChanged?.();
  requestDraw();
  publishSoon();
  if (isPlayerMode()) publishMyToken();
  return true;
}

/* A player's tokens that have moved, checked against walls and what was lit
   before the move (B3). The first refusal is the answer, or null. */
function refusedMove(before, lit) {
  for (const b of before) {
    const it = state.items.find(i => i.id === b.id);
    if (!it || it.kind !== 'token') continue;
    const why = moveRefusal(b, it, lit);
    if (why) return why;
  }
  return null;
}

/** Everything in `before` back where it was. */
function putBack(before) {
  for (const b of before) {
    const it = state.items.find(i => i.id === b.id);
    if (it) moveItem(it, b.x, b.y);
  }
}

/* ---- map text labels ---- */

let textEntryWorld = null;

function showTextEntry(sx, sy, wx, wy, color) {
  textEntryWorld = { wx, wy, color };
  const el = $('textEntry');
  el.style.left = Math.min(view.W - 160, sx) + 'px';
  el.style.top = sy + 'px';
  el.style.display = 'block';
  $('textEntryInput').value = '';
  $('textEntryInput').focus();
}

export function hideTextEntry() {
  $('textEntry').style.display = 'none';
  textEntryWorld = null;
}

function initTextEntry() {
  $('textEntryInput').addEventListener('keydown', e => {
    if (e.key === 'Enter' && textEntryWorld) {
      const v = $('textEntryInput').value.trim();
      if (v) {
        const it = {
          id: id(), layerId: (layerForKind('text') || activeLayer()).id, kind: 'text',
          x: textEntryWorld.wx, y: textEntryWorld.wy, text: v, color: textEntryWorld.color, size: 16,
        };
        state.items.push(it);
        keep(createAction(state.items, [it]));
        requestDraw();
      }
      hideTextEntry();
    }
    if (e.key === 'Escape') hideTextEntry();
  });
}
