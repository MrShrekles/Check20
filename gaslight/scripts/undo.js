/* Undo, and redo.

   What a narrator most wants back is the last thing their hand did on the
   map: the token dragged to the wrong room, the wall drawing erased with one
   click too many, the battlemap knocked sideways while reaching for a token.
   So that is what this covers — moving, deleting, creating, and the map's
   place — and nothing that is typed into a card or a sheet.

   ── Where it lives ─────────────────────────────────────────────────────

   On `ui`, never on `state`. Everything in `state` is saved every two seconds
   and published to the room; a history in there would be written into every
   save file and sent to every phone, and undoing on one screen would arrive
   on another as something nobody did. This is one person's memory of their
   own last few minutes, and it dies with the tab.

   Per scene. A history is tagged with the scene it was made on, and anything
   asked of it on a different scene throws it away first. Switching scene
   clears it as well, but the tag is what makes it safe: a table loaded from a
   file, or any other way the map gets replaced underneath, can never have an
   old scene's moves replayed onto it.

   ── What an action is ──────────────────────────────────────────────────

   Data, not closures — so the tests can build one, apply it, and look.

     move    [{ id, from: {x,y}, to: {x,y} }]
     create  [{ index, item }]     the items as they were made
     remove  [{ index, item }]     the items as they were, where they were
     place   { id, before, after } an image item's {x, y, scale}: a resize,
                                   a fit, a nudge, an align
     image   { before, after }     the scene's map placement, from when a
                                   scene had one map and not image items.
                                   Kept so the tests' and any old caller's
                                   shape still applies; nothing makes it now.
     order   { id, from, to }      an item moved in the drawing order (To
                                   back, To front): its index before and after
     flip    { id, to }            a token mirrored (S17)
     grid    { before, after, poses }  the scene's cell shape and size, and
                                   where every placed item stood before and
                                   after (gridconvert.js): one step for the
                                   whole switch from square to isometric
     light   { before, after }     the rooms and doors: `state.light`'s cells,
                                   doors and nextRegion, whole, before and
                                   after a room was added or cut or a door
                                   placed or taken off (B14a)

   Items are found by `id` when an action is applied, never held by
   reference: a board arriving from the room or a load swaps every object for
   a new one, and a held reference would quietly move something that is no
   longer on the map. Positions go back through `moveItem()`, the only code
   that writes an item's coordinates, so a stroke's points move with its
   anchor exactly as they do in a drag.

   Whenever an action takes items OFF the map — undoing a creation, redoing a
   deletion — it snapshots them again first, at the index they were actually
   at. So something given a name in its card after being placed keeps the name
   through undo and redo, and goes back into the same place in the drawing
   order.

   ── The buffer ─────────────────────────────────────────────────────────

   Fifty actions, oldest dropped first. Plenty for "no, not that", and an
   array of fifty small objects costs nothing. A new action clears the redo
   side, as in every editor: once you have done something else, the future
   you undid is not one you can step back into. */

import { state, ui, groupOf } from './state.js';
import { moveItem, normaliseItem, placementOf, setPlacement, invalidateBounds } from './geometry.js';
import { applyPose } from './gridconvert.js';
import { affectsLight, fixturePose } from './fixtures.js';
import { setFlip } from './tokenart.js';

export const UNDO_LIMIT = 50;

/** Record an action in the live table's history, against the open scene. */
export const remember = action => pushAction(ui.undo, action, state.sceneId);

export const makeHistory = (limit = UNDO_LIMIT) => ({ done: [], undone: [], scene: null, limit });

/* ---- what is let go of ----

   A map deleted from the table cannot have its bytes deleted at the same
   moment any more, because Ctrl+Z has to be able to put it back. So the bytes
   wait for as long as some action could still bring the map back, and are let
   go when that action is: dropped off the end of the fifty, thrown away by a
   new action clearing redo, or forgotten with the whole history. The hook is
   told which actions went, and decides — it is scenes.js, which owns the map
   store, and which checks that nothing else on any scene still uses the map.

   `quiet` forgets without telling: loading a table throws the old history
   away, and the old table's maps may well be in a file that will be loaded
   again, so they must not be deleted just because this tab stopped looking. */
let onDrop = null;
export const setDropHook = fn => { onDrop = fn; };
const dropped = list => { if (onDrop && list.length) onDrop(list); };

/** Forget everything. */
export function clearHistory(h, { quiet = false } = {}) {
  if (!h) return;
  const gone = quiet ? [] : [...h.done, ...h.undone];
  h.done.length = 0;
  h.undone.length = 0;
  h.scene = null;
  dropped(gone);
}

/* A history made on another scene is not this one's. */
function onScene(h, scene) {
  if (h.scene === scene) return;
  clearHistory(h);
  h.scene = scene;
}

/** Add an action. A null action — a drag that went nowhere — is ignored. */
export function pushAction(h, action, scene = null) {
  if (!h || !action) return false;
  onScene(h, scene);
  h.done.push(action);
  const limit = h.limit || UNDO_LIMIT;
  const gone = [];
  while (h.done.length > limit) gone.push(h.done.shift());
  gone.push(...h.undone.splice(0));
  dropped(gone);
  return true;
}

/**
 * The image items these actions could still put on the map: what a removal
 * took off, and what a creation made (which an undo may have taken off).
 * Copies, so a check for "is this map still wanted" can read their sources.
 */
export function imagesIn(actions) {
  const out = [];
  for (const a of actions || []) {
    if (a?.type !== 'create' && a?.type !== 'remove') continue;
    for (const e of a.entries) if (e.item?.kind === 'image') out.push(e.item);
  }
  return out;
}

/** Every image a history could still bring back, on either side. */
export const imagesHeldBy = h => (h ? imagesIn([...h.done, ...h.undone]) : []);

export const canUndo = (h, scene = null) => !!h && h.scene === scene && h.done.length > 0;
export const canRedo = (h, scene = null) => !!h && h.scene === scene && h.undone.length > 0;

/**
 * Step back one action, on this list of items (and this scene's `light`, for
 * the rooms and doors).
 * @returns what changed (see applyAction), or null when there was nothing.
 */
export function undo(h, items, scene = null, light = null) {
  if (!h) return null;
  onScene(h, scene);
  const a = h.done.pop();
  if (!a) return null;
  h.undone.push(a);
  return applyAction(a, items, true, light);
}

/** Step forward again. */
export function redo(h, items, scene = null, light = null) {
  if (!h) return null;
  onScene(h, scene);
  const a = h.undone.pop();
  if (!a) return null;
  h.done.push(a);
  return applyAction(a, items, false, light);
}

/* ---- making actions ---- */

/** A deep copy that can go into a history and come back out unchanged. */
const copy = it => JSON.parse(JSON.stringify(it));

const byId = (items, id) => items.find(i => i.id === id) || null;

/** Where these items are now — taken when a drag starts. */
export function positionsOf(list) {
  return (list || []).filter(Boolean).map(it => {
    normaliseItem(it);
    return { id: it.id, x: it.x, y: it.y };
  });
}

/**
 * A move, from where things were to where they are now. Null when nothing
 * actually moved, so a click that picked a token up and put it down where it
 * was does not cost an undo.
 */
export function moveAction(before, items) {
  const moves = [];
  for (const p of before || []) {
    const it = byId(items, p.id);
    if (!it || (it.x === p.x && it.y === p.y)) continue;
    moves.push({ id: p.id, from: { x: p.x, y: p.y }, to: { x: it.x, y: it.y } });
  }
  return moves.length ? { type: 'move', moves } : null;
}

/* Snapshots of these items with the index each sits at, in drawing order. */
function snapshot(items, list) {
  const out = [];
  for (const it of list || []) {
    const index = items.indexOf(it);
    if (index >= 0) out.push({ index, item: copy(it) });
  }
  return out.sort((a, b) => a.index - b.index);
}

/** Things just added to the map. Call after they are in `items`. */
export function createAction(items, list) {
  const entries = snapshot(items, list);
  return entries.length ? { type: 'create', entries } : null;
}

/** Things about to come off the map. Call BEFORE they are taken out. */
export function removeAction(items, list) {
  const entries = snapshot(items, list);
  return entries.length ? { type: 'remove', entries } : null;
}

/**
 * The map moved or was resized. Null when it ended where it started, or when
 * there is no map on either side — taking a map off deletes its bytes, so
 * that is not something an undo could put back.
 */
export function imageAction(before, after) {
  if (!before || !after) return null;
  const same = before.x === after.x && before.y === after.y && (before.scale || 1) === (after.scale || 1);
  return same ? null : { type: 'image', before: copy(before), after: copy(after) };
}

/**
 * An image item resized, fitted, nudged or aligned: its placement before, and
 * as it is now. Null when nothing changed. Pass the placement taken BEFORE
 * the change (`placementOf`), and the item itself after.
 */
export function placeAction(before, it) {
  if (!before || !it?.id) return null;
  const after = placementOf(it);
  const same = before.x === after.x && before.y === after.y && before.scale === after.scale;
  return same ? null : { type: 'place', id: it.id, before: { ...before }, after };
}

/**
 * A fixture turned or resized (B18): its pose (`fixturePose`) taken BEFORE
 * the change, and the item after. Null when nothing changed.
 */
export function fixtureAction(before, it) {
  if (!before || !it?.id) return null;
  const after = fixturePose(it);
  const same = Object.keys(after).every(k => before[k] === after[k]);
  return same ? null : { type: 'fixture', id: it.id, before: { ...before }, after };
}

/**
 * The grid changed shape or size and the placed items moved to the same cells
 * (gridconvert.js). `before` and `after` are { type, size }; `poses` is what
 * convertItems returned. Null when nothing about the grid changed.
 */
export function gridAction(before, after, poses) {
  if (!before || !after) return null;
  if (before.type === after.type && before.size === after.size) return null;
  return { type: 'grid', before: { ...before }, after: { ...after }, poses: copy(poses || []) };
}

/** A token flipped (S17). Pass the item AFTER the flip. */
export const flipAction = it => (it?.id ? { type: 'flip', id: it.id, to: it.flip === true } : null);

/** Whether two image references are the same map, wherever it is placed. */
export const sameMap = (a, b) => !!a && !!b && a.src === b.src
  && (a.key || '') === (b.key || '') && (a.mapId || '') === (b.mapId || '') && (a.url || '') === (b.url || '');

/* ---- the drawing order (B14a) ----

   Within a group, what is drawn later is drawn on top, and the order is the
   order of `items` (B4). So "To back" puts an item just before the first
   other item of its group, and "To front" just after the last: the smallest
   move that does it, which leaves every other group's items where they were.
   Items of other groups are never stepped over in a way that matters, since
   a group is drawn whole above or below another. */

/**
 * Move an item to the back or the front of its group, in place.
 * @param {object[]} items
 * @param {object} it            an item in `items`
 * @param {'back'|'front'} where
 * @returns {{type:'order', id, from, to}|null}  the action, or null when it
 *          was already there (or is not on the list)
 */
export function restackItem(items, it, where) {
  const from = items.indexOf(it);
  if (from < 0) return null;
  const g = groupOf(it);
  let to = -1;
  if (where === 'back') {
    to = items.findIndex((o, i) => i < from && groupOf(o) === g);
  } else if (where === 'front') {
    for (let i = items.length - 1; i > from; i--) if (groupOf(items[i]) === g) { to = i; break; }
  }
  if (to < 0) return null;
  items.splice(from, 1);
  items.splice(to, 0, it);
  return { type: 'order', id: it.id, from, to };
}

/** Whether an item has anything of its group behind it ('back') or in front ('front'). */
export function canRestack(items, it, where) {
  const from = (items || []).indexOf(it);
  if (from < 0) return false;
  const g = groupOf(it);
  return where === 'back'
    ? items.some((o, i) => i < from && groupOf(o) === g)
    : items.some((o, i) => i > from && groupOf(o) === g);
}

/* ---- rooms and doors (B14a) ----

   They are not items: they are `state.light.cells` (cell to room id),
   `state.light.doors` (wall edge to { open }), `nextRegion`, and since B5
   `state.light.walls` (drawn wall edge to true). A room drag
   can merge regions and a cut drops the doors left floating, so a change is
   recorded as the whole of the three, before and after, rather than as a
   list of cells. A map's room plan is some hundreds of short keys; fifty of
   them is nothing.

   Opening and closing a door with Select is NOT recorded: it is a play act,
   seen by the players, and the same click puts it back. But it can happen
   between a recorded change and its undo, so applying one keeps the open or
   shut of every door that is still there, and takes a fresh copy of the side
   it leaves, so a redo brings back the door as it was last left too. */

/** The rooms, drawn walls (B5) and doors of a scene's `light`, as a copy. */
export function lightSnapshot(L) {
  return {
    cells: { ...(L?.cells || {}) },
    walls: { ...(L?.walls || {}) },
    doors: copy(L?.doors || {}),
    nextRegion: L?.nextRegion ?? 1,
  };
}

function sameKeys(a, b, eq) {
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (const k of ka) if (!(k in b) || !eq(a[k], b[k])) return false;
  return true;
}

/** Whether two snapshots hold the same rooms and doors. */
export const sameLight = (a, b) => !!a && !!b && a.nextRegion === b.nextRegion
  && sameKeys(a.cells, b.cells, (x, y) => x === y)
  && sameKeys(a.walls || {}, b.walls || {}, (x, y) => !!x === !!y)
  && sameKeys(a.doors, b.doors, (x, y) => !!x?.open === !!y?.open);

/**
 * Rooms or doors changed: the snapshot taken BEFORE (`lightSnapshot`), and
 * the scene's `light` as it is now. Null when nothing changed, so a cut over
 * bare floor or a refused door costs no undo.
 */
export function lightAction(before, L) {
  if (!before || !L) return null;
  const after = lightSnapshot(L);
  return sameLight(before, after) ? null : { type: 'light', before, after };
}

/**
 * Write a snapshot's rooms and doors into a `light`, in place (its other
 * fields, `enabled`, `dim`, the arrival spot, are not touched). A door in the
 * snapshot that is also on the map now keeps the open or shut it has now.
 */
export function putLight(L, snap) {
  const doors = copy(snap.doors || {});
  for (const k of Object.keys(doors)) {
    if (L.doors?.[k]) doors[k].open = !!L.doors[k].open;
  }
  L.cells = { ...(snap.cells || {}) };
  L.walls = { ...(snap.walls || {}) };
  L.doors = doors;
  L.nextRegion = snap.nextRegion ?? 1;
}

/* ---- applying them ---- */

/* Take these ids off the map, snapshotting each as it was and where. */
function takeOff(items, entries) {
  const ids = new Set(entries.map(e => e.item.id));
  const now = [];
  for (let i = 0; i < items.length; i++) {
    if (ids.has(items[i].id)) now.push({ index: i, item: copy(items[i]) });
  }
  for (let i = items.length - 1; i >= 0; i--) if (ids.has(items[i].id)) items.splice(i, 1);
  return now;
}

/* Put them back, lowest index first, so each lands where it was. Anything
   whose id is somehow on the map already is left alone rather than doubled. */
function putBack(items, entries) {
  const put = [];
  for (const e of [...entries].sort((a, b) => a.index - b.index)) {
    if (byId(items, e.item.id)) continue;
    const it = normaliseItem(copy(e.item));
    items.splice(Math.min(e.index, items.length), 0, it);
    put.push(it);
  }
  return put;
}

/**
 * Apply an action backwards (undo) or forwards (redo) to a list of items, in
 * place.
 *
 * @returns {{ changed: boolean, light: boolean, rooms: boolean,
 *             removed: string[], image?: object }}
 *   `light` when a token or lamp moved, arrived or left, since that is what
 *   the light is worked out from. `rooms` when the rooms or doors changed:
 *   the caller drops its parsed room cache (and works out the light, which
 *   `light` is also set for). `removed` lists ids no longer on the map,
 *   so the caller can let go of a selection pointing at them. `image` is the
 *   placement to give the scene's map; this module does not touch the scene,
 *   and the caller should check `sameMap()` first — a map replaced since is
 *   not one this placement belongs to.
 */
export function applyAction(a, items, back, light = null) {
  /* `maps` when an image item moved, came or went: the scene's preview, the
     Map window and any align in progress are about images, and the caller
     has to tell them. */
  const out = { changed: false, light: false, rooms: false, maps: false, removed: [] };
  // A token, a lamp or a torch (B18): what the light is worked out from.
  const lit = it => !!it && affectsLight(it);
  const art = it => it?.kind === 'image';

  if (a.type === 'flip') {
    const it = byId(items, a.id);
    if (it) { setFlip(it, back ? !a.to : a.to); out.changed = true; }
    return out;
  }

  if (a.type === 'move') {
    for (const m of a.moves) {
      const it = byId(items, m.id);
      if (!it) continue;          // gone some way this history never saw
      const p = back ? m.from : m.to;
      if (moveItem(it, p.x, p.y)) {
        out.changed = true;
        if (lit(it)) out.light = true;
        if (art(it)) out.maps = true;
      }
    }
    return out;
  }

  if (a.type === 'place') {
    const it = byId(items, a.id);
    if (it && setPlacement(it, back ? a.before : a.after)) {
      out.changed = true;
      out.maps = true;
    }
    return out;
  }

  if (a.type === 'create' || a.type === 'remove') {
    // Undoing a creation and redoing a removal both take things off.
    const off = (a.type === 'create') === back;
    if (off) {
      const now = takeOff(items, a.entries);
      if (now.length) {
        a.entries = now;
        out.changed = true;
        out.removed = now.map(e => e.item.id);
        out.light = now.some(e => lit(e.item));
        out.maps = now.some(e => art(e.item));
      }
    } else {
      const put = putBack(items, a.entries);
      if (put.length) {
        out.changed = true;
        out.light = put.some(lit);
        out.maps = put.some(art);
      }
    }
    return out;
  }

  if (a.type === 'grid') {
    /* The history belongs to the open scene, whose grid is `state.grid`. It is
       written in place: the scene entry holds the same object. */
    const g = back ? a.before : a.after;
    if (state.grid) { state.grid.type = g.type; state.grid.size = g.size; }
    for (const p of a.poses) {
      const it = byId(items, p.id);
      if (!it) continue;
      applyPose(it, back ? p.before : p.after);
      if (it.kind === 'stroke') invalidateBounds(it);
    }
    out.changed = true;
    out.light = true;
    out.rooms = true;
    out.maps = true;          // the Map window and the scene strip show the grid
    return out;
  }

  if (a.type === 'fixture') {
    const it = byId(items, a.id);
    if (!it) return out;
    Object.assign(it, back ? a.before : a.after);
    out.changed = true;
    out.light = lit(it);
    return out;
  }

  if (a.type === 'image') {
    out.image = copy(back ? a.before : a.after);
    out.changed = true;
    return out;
  }

  if (a.type === 'order') {
    const at = items.findIndex(i => i.id === a.id);
    if (at < 0) return out;          // gone some way this history never saw
    const want = Math.min(back ? a.from : a.to, items.length - 1);
    if (at === want) return out;
    const [it] = items.splice(at, 1);
    items.splice(want, 0, it);
    out.changed = true;
    if (art(it)) out.maps = true;
    return out;
  }

  if (a.type === 'light') {
    if (!light) return out;
    // The side being left is copied fresh: a door opened since stays open on redo.
    if (back) a.after = lightSnapshot(light); else a.before = lightSnapshot(light);
    putLight(light, back ? a.before : a.after);
    out.changed = true;
    out.rooms = true;
    out.light = true;
    return out;
  }

  return out;
}
