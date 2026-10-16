/* Selecting across layers (G1.4), without a browser.
 *
 *   node tests/layers-images.test.mjs
 *
 * hittest.js reaches state.js, geometry.js and drawing.js and nothing with a
 * DOM, so what a click takes can be checked here: the precedence (tokens,
 * then drawings, then map art), hidden and locked layers, a player's hand,
 * and the second-click and Alt-click steps down to what is underneath. */

import { state } from '../scripts/state.js';
import {
  pickStack, pick, chooseFromStack, lockedUnder, pickTier, hitTest,
} from '../scripts/hittest.js';

let pass = 0, fail = 0;
const fails = [];

function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
}

function ok(cond, what) {
  if (cond) { pass++; return; }
  fail++; fails.push(what);
}

const ids = list => list.map(i => i.id);

/* A table as it usually is: Map at the bottom, Drawings, Tokens on top, and
   one of everything stacked on the same spot. */
function table() {
  const L = (id, type, extra = {}) => ({ id, name: id, type, visible: true, locked: false, opacity: 1, narrator: false, ...extra });
  state.layers = [L('map', 'map'), L('draw', 'draw'), L('tok', 'token')];
  state.grid = { show: true, size: 50, ink: '', weight: 1, type: 'square' };
  state.cam = { x: 0, y: 0, z: 1 };
  state.playerView = false;
  state.activeLayerId = 'tok';
  const art = { id: 'art', kind: 'image', layerId: 'map', src: 'local', key: 'k', w: 400, h: 400, x: 0, y: 0, scale: 1 };
  const zone = { id: 'zone', kind: 'shape', layerId: 'draw', x: 50, y: 50, w: 100, h: 100, color: '#fff' };
  const brute = { id: 'brute', kind: 'token', layerId: 'tok', x: 100, y: 100, size: 1, name: 'Brute' };
  const lamp = { id: 'lamp', kind: 'lamp', layerId: 'tok', x: 300, y: 300 };
  // Deliberately out of drawing order in the array: precedence is by kind first.
  state.items = [brute, zone, art, lamp];
  return { art, zone, brute, lamp };
}

/* ---- precedence: handles, tokens, drawings, map art ---- */
{
  const { art, zone, brute } = table();
  is(ids(pickStack(100, 100)), ['brute', 'zone', 'art'], 'a token, then the drawing under it, then the map');
  is(pickStack(100, 100)[0], brute, 'the click takes the token, whatever layer is active');
  state.activeLayerId = 'map';
  is(pickStack(100, 100)[0], brute, 'and still the token with the Map layer active — the active layer is not a filter');
  is(ids(pickStack(60, 60)), ['zone', 'art'], 'off the token, the drawing comes before the map');
  is(ids(pickStack(350, 20)), ['art'], 'on bare map, the map');
  is(ids(pickStack(900, 900)), [], 'and off everything, nothing');
  is([pickTier(brute), pickTier(zone), pickTier(art)], [0, 1, 2], 'the three tiers');
  is(pick(100, 100), brute, 'pick, for the ruler and the hover, agrees');
}

/* Within a tier, what is drawn on top wins: the higher layer, then the later item. */
{
  table();
  const L = (id, type) => ({ id, name: id, type, visible: true, locked: false, opacity: 1, narrator: false });
  state.layers = [L('map', 'map'), L('d1', 'draw'), L('d2', 'draw'), L('tok', 'token')];
  const low = { id: 'low', kind: 'shape', layerId: 'd1', x: 0, y: 0, w: 100, h: 100 };
  const high = { id: 'high', kind: 'shape', layerId: 'd2', x: 0, y: 0, w: 100, h: 100 };
  const later = { id: 'later', kind: 'shape', layerId: 'd1', x: 0, y: 0, w: 100, h: 100 };
  state.items = [high, low, later];
  is(ids(pickStack(50, 50)), ['high', 'later', 'low'], 'the higher layer first, then the later item on the same layer');
}

/* ---- hidden and locked ---- */
{
  const { zone } = table();
  state.layers[2].visible = false;
  is(ids(pickStack(100, 100)), ['zone', 'art'], 'a hidden layer answers nothing — hitTest skips it and so does this');
  ok(hitTest(100, 100, null) && hitTest(100, 100, null).id !== 'brute', 'hitTest still skips the hidden layer too');
  ok(zone, 'the drawing is still there');
  state.layers[2].visible = true;

  state.layers[2].locked = true;
  is(ids(pickStack(100, 100)), ['zone', 'art'], 'a locked layer is passed over by the hand');
  is(ids(pickStack(100, 100, { locked: true })), ['brute', 'zone', 'art'], 'unless the caller asks for locked ones');
  state.layers[2].locked = false;

  state.layers[0].locked = true;
  is(ids(pickStack(350, 20)), [], 'a locked map is not picked up');
  is(lockedUnder(350, 20)?.id, 'map', 'and the layer in the way can be named');
  is(lockedUnder(900, 900), null, 'the empty floor has no layer in the way');
  state.layers[0].locked = false;
  is(lockedUnder(350, 20), null, 'nor does an unlocked one');

  state.layers[1].narrator = true;
  state.playerView = true;
  is(ids(pickStack(60, 60)), ['art'], 'a narrator-only layer does not answer in player view');
  state.playerView = false;
  is(ids(pickStack(60, 60)), ['zone', 'art'], 'and does for the narrator');
}

/* ---- a player still grabs only their own token ---- */
{
  const { brute } = table();
  const mine = { id: 'me', kind: 'token', layerId: 'tok', x: 200, y: 200, size: 1, charId: 'player' };
  state.items.push(mine);
  const allow = it => it.charId === 'player';
  is(ids(pickStack(100, 100, { allow })), [], 'a player clicking the Brute, a drawing and the map takes none of them');
  is(ids(pickStack(200, 200, { allow })), ['me'], 'and clicking their own token takes it');
  is(ids(pickStack(350, 20, { allow })), [], 'the map is not theirs to move');
  is(chooseFromStack(pickStack(100, 100, { allow }), null, { alt: true }).item, null,
    'and Alt reaches nothing a player could not reach anyway');
  ok(brute, 'the Brute is still there');
}

/* ---- reaching what is underneath ---- */
{
  const { art, zone, brute } = table();
  const stack = pickStack(100, 100);

  is(chooseFromStack(stack, null).item, brute, 'a first click takes the top');
  is(chooseFromStack(stack, zone).item, brute, 'a click elsewhere, with something else selected, takes the top');
  is(chooseFromStack(stack, zone, { again: false }).next, null, 'and steps down to nothing');

  // A second click on the same spot keeps hold of what it has, and offers the next.
  let r = chooseFromStack(stack, brute, { again: true });
  is([r.item.id, r.next.id], ['brute', 'zone'], 'a second click keeps the token in hand and offers the drawing');
  r = chooseFromStack(stack, zone, { again: true });
  is([r.item.id, r.next.id], ['zone', 'art'], 'a third offers the map');
  r = chooseFromStack(stack, art, { again: true });
  is([r.item.id, r.next.id], ['art', 'brute'], 'and a fourth comes back round to the top');
  is(chooseFromStack([brute], brute, { again: true }).next, null, 'with only one thing there, there is nothing to step to');
  is(chooseFromStack(stack, { id: 'elsewhere' }, { again: true }).item, brute,
    'a second click whose selection is not under it starts from the top');

  // Alt goes straight past.
  is(chooseFromStack(stack, null, { alt: true }).item, zone, 'Alt-click with nothing selected takes the one under the top');
  is(chooseFromStack(stack, brute, { alt: true }).item, zone, 'Alt-click on the selected token takes what is under it');
  is(chooseFromStack(stack, zone, { alt: true }).item, art, 'and again, the next one down');
  is(chooseFromStack(stack, art, { alt: true }).item, brute, 'wrapping round');
  is(chooseFromStack([art], null, { alt: true }).item, art, 'Alt on a lone thing takes that thing');
  is(chooseFromStack(stack, null, { alt: true }).next, null, 'Alt is a press that takes, not a click that steps');
  is(chooseFromStack([], brute, { alt: true, again: true }), { item: null, next: null }, 'an empty spot takes nothing');
}

/* ==== G1.5: images are items ==== */

const { migrateScene, makeScene, SCENE_FIELDS, layerForKind, hasImageSource, imageItemFrom, imagesIn } =
  await import('../scripts/state.js');
const { itemBounds, itemIsSane, normaliseItem, moveItem, placementOf, setPlacement, fitToCells, zoomBackdrop, alignBackdrop } =
  await import('../scripts/geometry.js');
const {
  makeHistory, pushAction, clearHistory, undo, redo, createAction, removeAction, moveAction,
  positionsOf, placeAction, applyAction, imagesIn: heldIn, imagesHeldBy, setDropHook,
} = await import('../scripts/undo.js');
const { nextFields, nextButLocal } = await import('../scripts/nextscenes.js');

const mapLayer = (id = 'l1') => ({ id, name: 'Map', type: 'map', visible: true, locked: false, opacity: 1, narrator: false });
const drawLayer = (id = 'l2') => ({ id, name: 'Drawings', type: 'draw', visible: true, locked: false, opacity: 1, narrator: false });

/* ---- the scene no longer has one image ---- */
{
  const sc = makeScene('x');
  ok(!('image' in sc), 'a new scene has no image field');
  ok(!SCENE_FIELDS.includes('image'), 'and switching scenes does not carry one');
}

/* ---- migrating the old field: every source survives ---- */
{
  const base = { id: 'sc1', layers: [mapLayer(), drawLayer()], items: [{ id: 'i5', kind: 'token', layerId: 'l2', x: 1, y: 2 }] };
  const sources = {
    local: { src: 'local', key: 'k1', w: 2048, h: 1536, x: -40, y: -30, scale: .5 },
    room: { src: 'room', mapId: 'mABC', w: 100, h: 80, x: 7, y: 9, scale: 2 },
    url: { src: 'url', url: 'https://x/y.png', w: 640, h: 480, x: 0, y: 0, scale: 1 },
    cloud: { src: 'cloud', url: 'https://s/m.png', path: 'rooms/A/m.png', w: 10, h: 10, x: 3, y: 4, scale: 3 },
  };
  for (const [name, image] of Object.entries(sources)) {
    const sc = migrateScene({ ...base, image }, 'x');
    const art = sc.items[0];
    ok(art.kind === 'image', `a ${name} map becomes an image item`);
    is([art.x, art.y, art.scale, art.w, art.h], [image.x, image.y, image.scale, image.w, image.h],
      `in exactly the place and at exactly the size it had (${name})`);
    is([art.src, art.key, art.mapId, art.url, art.path], [image.src, image.key, image.mapId, image.url, image.path],
      `with its source intact (${name}) — the bug that deleted shared maps on arrival`);
    is(art.layerId, 'l1', `on the map layer (${name})`);
    is(sc.items.length, 2, `and nothing else lost (${name})`);
    ok(itemIsSane(art), `and sane (${name})`);
  }

  // Read twice — a board arriving every few seconds from an older narrator — it is one item, not two.
  const once = migrateScene({ ...base, image: sources.room }, 'x');
  const twice = migrateScene({ ...once, image: sources.room }, 'x');
  is(twice.items.filter(i => i.kind === 'image').length, 1, 'the same old board read twice makes one map, not two');
  is(once.items[0].id, twice.items[0].id, 'with the same id both times');

  // A scene that lost its map layer gets one back, at the bottom.
  const bare = migrateScene({ id: 'sc2', layers: [drawLayer()], items: [], image: sources.local }, 'x');
  is(bare.layers.map(l => l.type), ['map', 'draw'], 'a scene with no map layer gains one, under the rest');
  is(bare.items[0].layerId, bare.layers[0].id, 'and the map sits on it');

  // What is not a map is not migrated, field or item.
  is(imagesIn(migrateScene({ ...base, image: {} }, 'x').items).length, 0, 'an image naming no source is not a map');
  is(imagesIn(migrateScene({ ...base, image: { src: 'room' } }, 'x').items).length, 0, 'nor a source with nothing to fetch');
  is(imagesIn(migrateScene({ ...base, image: 'sunset.png' }, 'x').items).length, 0, 'nor a bare string');
  is(imagesIn(migrateScene({ ...base, items: [...base.items, { id: 'i9', kind: 'image', layerId: 'l1', src: 'local' }] }, 'x').items).length, 0,
    'an image ITEM naming no source is dropped by the same rule');

  // Image items already in a file come through as they are, several of them.
  const two = migrateScene({
    ...base, items: [
      { id: 'a', kind: 'image', layerId: 'l1', src: 'room', mapId: 'm1', w: 10, h: 10, x: 0, y: 0, scale: 1 },
      { id: 'b', kind: 'image', layerId: 'l2', src: 'local', key: 'rug', w: 4, h: 2, x: 50, y: 50, scale: 5 },
    ],
  }, 'x');
  is(imagesIn(two.items).map(i => i.id), ['a', 'b'], 'two images on a scene, one of them a rug on Drawings, both survive');

  ok(hasImageSource({ key: 'k' }) && hasImageSource({ mapId: 'm' }) && hasImageSource({ url: 'u' }), 'every source counts');
  ok(!hasImageSource({}) && !hasImageSource(null) && !hasImageSource('x'), 'and nothing else does');
  is(imageItemFrom({ src: 'url', url: 'u', w: 1, h: 1 }, 'z', 'l1').scale, 1, 'a map saved with no scale gets 1, which is what it was drawn at');
}

/* ---- where a new image lands ---- */
{
  table();
  const L = (id, type, extra = {}) => ({ id, name: id, type, visible: true, locked: false, opacity: 1, narrator: false, ...extra });
  state.layers = [L('m1', 'map'), L('m2', 'map'), L('d', 'draw'), L('t', 'token')];
  state.activeLayerId = 't';
  is(layerForKind('image').id, 'm2', 'on the topmost map layer, whatever layer the tokens left active');
  state.activeLayerId = 'm1';
  is(layerForKind('image').id, 'm1', 'unless a map layer is active: the active layer decides where new things land');
  state.activeLayerId = 'd';
  is(layerForKind('image').id, 'm2', 'a drawing layer being active does not pull a battlemap over the grid');
  state.layers[1].locked = true;
  is(layerForKind('image').id, 'm1', 'a locked map layer is passed over for an open one');
  state.layers[0].locked = true;
  is(layerForKind('image').id, 'm2', 'and with every map layer locked it still goes under the grid');
  state.layers = [L('d', 'draw'), L('t', 'token')];
  is(layerForKind('image').id, 'd', 'with no map layer at all, anywhere a drawing could go');
  is(layerForKind('stroke').id, 'd', 'drawings are unchanged');
}

/* ---- an image is an item to the geometry ---- */
{
  table();
  const art = { id: 'a', kind: 'image', layerId: 'map', src: 'local', key: 'k', w: 200, h: 100, x: 10, y: 20, scale: 2 };
  is(itemBounds(art), { x: 10, y: 20, w: 400, h: 200 }, 'its bounds are its picture, scaled');
  ok(moveItem(art, 30, 40) && art.x === 30 && art.y === 40 && art.scale === 2, 'it moves like anything else, keeping its size');
  ok(!moveItem(art, NaN, 0), 'and refuses a bad destination');
  const bad = normaliseItem({ id: 'b', kind: 'image', src: 'url', url: 'u', x: NaN, w: 5, h: 5, scale: 0 });
  is([bad.x, bad.y, bad.scale], [0, 0, 1], 'a broken placement is pulled back rather than left to vanish');
  is(placementOf(art), { x: 30, y: 40, scale: 2 }, 'its placement is three numbers');
  ok(setPlacement(art, placementOf(zoomBackdrop(art, 2))), 'a resize lands on the item itself');
  is(art.scale, 4, 'at the new scale');
  ok(!setPlacement(art, { x: 0, y: 0, scale: -1 }), 'and a scale of nothing is refused');
  ok(!setPlacement(art, placementOf(art)), 'and putting it where it is changes nothing');
  is(placementOf(fitToCells(art, 10, 50)).scale, 2.5, 'the geometry helpers read an item as they read the old field');
}

/* Align to grid acts on an image item the same as it did on the field. */
{
  const grid = { size: 50, type: 'square' };
  const art = { id: 'a', kind: 'image', layerId: 'l1', src: 'local', key: 'k', w: 1400, h: 1000, x: 0, y: 0, scale: 1 };
  const res = alignBackdrop(art, { x: 0, y: 0 }, { x: 700, y: 0 }, 10, 0, grid);
  ok(res && Math.abs(res.image.scale - 50 / 70) < 1e-9, 'two corners ten of its 70px cells apart give 50/70');
  ok(setPlacement(art, placementOf(res.image)), 'and the result lands on the item');
  is(art.key, 'k', 'which keeps its source');
}

/* ---- undo covers images: move, resize, delete, create ---- */
{
  const S = 'sc';
  const art = () => ({ id: 'a', kind: 'image', layerId: 'l1', src: 'room', mapId: 'm1', w: 100, h: 100, x: 0, y: 0, scale: 1 });
  const tok = { id: 't', kind: 'token', layerId: 'l3', x: 5, y: 5, size: 1 };

  // Move.
  let items = [art(), tok];
  let h = makeHistory();
  const before = positionsOf([items[0]]);
  moveItem(items[0], 40, 60);
  pushAction(h, moveAction(before, items), S);
  let r = undo(h, items, S);
  is([items[0].x, items[0].y], [0, 0], 'undoing a map drag puts it back');
  ok(r.maps && !r.light, 'and says a map changed, not the light');
  redo(h, items, S);
  is([items[0].x, items[0].y], [40, 60], 'redo moves it again');

  // Resize.
  items = [art()];
  h = makeHistory();
  const was = placementOf(items[0]);
  setPlacement(items[0], { x: -50, y: -50, scale: 2 });
  pushAction(h, placeAction(was, items[0]), S);
  r = undo(h, items, S);
  is(placementOf(items[0]), { x: 0, y: 0, scale: 1 }, 'undoing a resize puts back its size and its place');
  ok(r.maps, 'and says so');
  redo(h, items, S);
  is(placementOf(items[0]), { x: -50, y: -50, scale: 2 }, 'redo resizes it again');
  is(placeAction(placementOf(items[0]), items[0]), null, 'a resize that ends where it began is not an action');
  is(placeAction(null, items[0]), null, 'nor one with no before');

  // Undoing a resize after the map was replaced by another is a no-op, not a crash.
  const lone = { type: 'place', id: 'gone', before: { x: 0, y: 0, scale: 1 }, after: { x: 1, y: 1, scale: 1 } };
  is(applyAction(lone, items, true).changed, false, 'a resize of a map no longer there changes nothing');

  // Delete.
  items = [art(), tok];
  h = makeHistory();
  pushAction(h, removeAction(items, [items[0]]), S);
  items.splice(0, 1);
  r = undo(h, items, S);
  is(items.map(i => i.id), ['a', 't'], 'undoing a deleted map puts it back underneath, where it was');
  is(items[0].mapId, 'm1', 'with its source');
  r = redo(h, items, S);
  is(items.map(i => i.id), ['t'], 'redo deletes it again');
  ok(r.maps && r.removed.includes('a'), 'and says which went, so its selection can be let go of');

  // Create.
  items = [tok];
  h = makeHistory();
  items.push(art());
  pushAction(h, createAction(items, [items[1]]), S);
  r = undo(h, items, S);
  is(items.map(i => i.id), ['t'], 'undoing a dropped map takes it off');
  ok(r.maps, 'and says a map went');
  redo(h, items, S);
  is(items.map(i => i.id), ['t', 'a'], 'redo puts it back on top');
}

/* ---- a deleted map's bytes wait for the history ---- */
{
  const S = 'sc';
  const art = { id: 'a', kind: 'image', layerId: 'l1', src: 'local', key: 'k1', w: 1, h: 1, x: 0, y: 0, scale: 1 };
  const items = [art];
  const h = makeHistory(3);
  const told = [];
  setDropHook(list => told.push(...list));

  pushAction(h, removeAction(items, [art]), S);
  items.length = 0;
  is(imagesHeldBy(h).map(i => i.key), ['k1'], 'a deleted map is held while Ctrl+Z could bring it back');
  is(told.length, 0, 'and nothing is let go of yet');

  // Three more actions push the deletion off the end of a three-long history.
  for (let i = 0; i < 3; i++) pushAction(h, { type: 'move', moves: [] }, S);
  is(heldIn(told).map(i => i.key), ['k1'], 'falling off the end of the history lets the map go');
  is(imagesHeldBy(h).length, 0, 'and the history no longer holds it');

  // A created map that was undone, then a new action: redo is cleared, and so is the map.
  told.length = 0;
  const h2 = makeHistory();
  const list = [{ ...art, id: 'b', key: 'k2' }];
  pushAction(h2, createAction(list, [list[0]]), S);
  undo(h2, list, S);
  is(imagesHeldBy(h2).map(i => i.key), ['k2'], 'an undone creation is still held, since redo could bring it back');
  pushAction(h2, { type: 'move', moves: [] }, S);
  is(heldIn(told).map(i => i.key), ['k2'], 'doing something else clears redo, and lets that map go');

  // Clearing the history lets go of everything it held, unless told to be quiet.
  told.length = 0;
  const h3 = makeHistory();
  pushAction(h3, removeAction([art], [art]), S);
  clearHistory(h3, { quiet: true });
  is(told.length, 0, 'a quiet clear — loading another table — lets go of nothing');
  pushAction(h3, removeAction([art], [art]), S);
  clearHistory(h3);
  is(heldIn(told).map(i => i.key), ['k1'], 'an ordinary one — switching scene — lets go of what it held');

  // Another scene asked of the same history clears it first, and says so.
  told.length = 0;
  pushAction(h3, removeAction([art], [art]), S);
  pushAction(h3, { type: 'move', moves: [] }, 'other');
  is(heldIn(told).length, 1, 'a history taken to another scene lets go of the first one\'s maps');

  setDropHook(null);
  is(heldIn([{ type: 'move', moves: [] }, null, { type: 'create', entries: [{ item: tok() }] }]).length, 0,
    'only images are held, and nothing odd in the list throws');
  function tok() { return { id: 't', kind: 'token' }; }
}

/* ---- up next: every shared map on a scene is pre-loaded ---- */
{
  const img = (id, src, extra) => ({ id, kind: 'image', layerId: 'l1', src, w: 1, h: 1, x: 0, y: 0, scale: 1, ...extra });
  const scenes = [
    { id: 's1', next: true, items: [img('a', 'room', { mapId: 'm1' }), img('b', 'room', { mapId: 'm2' })] },
    { id: 's2', next: true, items: [img('c', 'local', { key: 'k' })] },
    { id: 's3', next: false, items: [img('d', 'room', { mapId: 'm3' })] },
    { id: 's4', next: true, items: [img('e', 'room', { mapId: 'stale' })] },
  ];
  const live = [img('f', 'room', { mapId: 'm4' })];
  const f = nextFields(scenes, 's4', live);
  is(f.nextMapIds, ['m1', 'm2', 'm4'], 'both maps on a two-map scene, and the open scene read from its live items');
  is(f.nextSceneIds, ['s1', 's2', 's4'], 'every marked scene is listed');
  ok(nextButLocal(scenes[1]), 'a marked scene with a map only in this browser is flagged');
  ok(!nextButLocal(scenes[0]), 'one whose maps are all shared is not');
  ok(nextButLocal({ id: 's5', next: true, items: [img('g', 'room', { mapId: 'm' }), img('h', 'local', { key: 'k' })] }),
    'one shared and one local is still flagged: a player would arrive to half the scene');
  ok(!nextButLocal({ id: 's6', next: true, items: [] }), 'a scene with no map has nothing to warn about');
}

/* ---- the hand and the images ---- */
{
  const { art } = table();
  is(ids(pickStack(305, 305)), ['lamp', 'art'], 'a lamp on the map comes before the map');
  const rug = { id: 'rug', kind: 'image', layerId: 'draw', src: 'local', key: 'r', w: 50, h: 50, x: 330, y: 0, scale: 1 };
  state.items.push(rug);
  is(ids(pickStack(340, 10)), ['rug', 'art'], 'a rug on a higher layer is above the map it lies on');
  ok(art, 'the map is still there');
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
