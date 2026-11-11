/* B4, Map stability: three fixed groups, Narrator-only items, and rooms,
 * walls and doors that behave the same on a square and an isometric grid.
 *
 *   node tests/b4-map-stability.test.mjs
 *
 * state.js, hittest.js, lighting.js, arrival.js and tokennote.js reach no DOM,
 * so the migration, the hit rules and the same map built on both grids are
 * all checked here.
 */

import {
  state, fixLayers, isGrouped, migrateScene, makeScene, makeDefaultLayers,
  groupOf, layerTypeFor, layerForKind, GROUPS, GROUP_ID, DEFAULT_LIGHT,
} from '../scripts/state.js';
import {
  itemShown, itemFree, pickStack, pickTier, doorHit, doorMid, lockedUnder,
} from '../scripts/hittest.js';
import {
  addRoomRect, cutRoomRect, nearestEdge, computeLight, invalidateRooms, edgeKey,
} from '../scripts/lighting.js';
import { cellCorners, cellOf } from '../scripts/geometry.js';
import { computed } from '../scripts/state.js';
import { reachable, wallBetween } from '../scripts/arrival.js';
import { shareableItems } from '../scripts/tokennote.js';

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

const byId = (list, id) => list.find(i => i.id === id);

/* ==== 1. the groups ==== */
{
  const L = makeDefaultLayers();
  is(L.map(l => [l.id, l.name, l.type]), [
    ['g-room', 'Room', 'map'], ['g-fixtures', 'Fixtures', 'draw'], ['g-tokens', 'Tokens', 'token'],
  ], 'three groups, Room under Fixtures under Tokens, fixed ids');
  ok(isGrouped(L), 'and that is what "grouped" means');
  const sc = makeScene('x');
  ok(isGrouped(sc.layers), 'a new scene has them');
  is(sc.activeLayerId, 'g-tokens', 'with Tokens active');
  is(GROUPS.length, 3, 'no more than three');

  is(['token', 'lamp', 'stroke', 'line', 'shape', 'ellipse', 'text', 'image'].map(layerTypeFor),
    ['token', 'draw', 'draw', 'draw', 'draw', 'draw', 'draw', 'map'],
    'the kind decides: tokens in Tokens, map art in Room, the rest are Fixtures');
  is(groupOf({ kind: 'image' }), 'map', 'an image is map art');
  is(groupOf({ kind: 'image', prop: true }), 'draw', 'unless it is a prop, which stands with the Fixtures');
  is(groupOf({ kind: 'lamp' }), 'draw', 'a lamp is a fixture');
  is(groupOf(null), 'draw', 'nothing at all is not a token');
}

/* ==== 2. migrating old save shapes ==== */

const layer = (id, name, type, extra = {}) =>
  ({ id, name, type, visible: true, locked: false, opacity: 1, narrator: false, ...extra });

/* The table every save before B4 started from: Map, Drawings, Tokens, with
   counter ids. */
{
  const layers = [layer('i1', 'Map', 'map'), layer('i2', 'Drawings', 'draw'), layer('i3', 'Tokens', 'token')];
  const items = [
    { id: 'm', kind: 'image', layerId: 'i1', src: 'room', mapId: 'x' },
    { id: 'rug', kind: 'image', layerId: 'i2', src: 'local', key: 'r' },
    { id: 's', kind: 'stroke', layerId: 'i2', pts: [[0, 0], [1, 1]] },
    { id: 't', kind: 'token', layerId: 'i3', x: 1, y: 1 },
    { id: 'l', kind: 'lamp', layerId: 'i3', x: 2, y: 2 },
  ];
  const before = JSON.stringify(items);
  const out = fixLayers(layers, items);
  ok(isGrouped(out.layers), 'the old default table comes out as the three groups');
  is(out.items.map(i => [i.id, i.layerId]), [
    ['m', 'g-room'], ['rug', 'g-fixtures'], ['s', 'g-fixtures'], ['t', 'g-tokens'], ['l', 'g-fixtures'],
  ], 'every item in the group its kind says; the lamp leaves Tokens for Fixtures');
  ok(byId(out.items, 'rug').prop === true, 'an image that sat on a drawing layer is a prop, over the grid as it was');
  ok(!('prop' in byId(out.items, 'm')), 'the battlemap is not');
  ok(out.items.every(i => !i.narrator), 'nothing is Narrator-only that was not before');
  is(JSON.stringify(items), before, 'the items handed in are left alone');

  const again = fixLayers(out.layers, out.items);
  is(again, out, 'running it again changes nothing');
  ok(again.items[0] === out.items[0], 'and does not even copy an item that is already right');
}

/* A Narrator's table with extra layers: two drawing layers, a Narrator layer
   of the old type, one marked by the old `gmOnly` flag, a hidden one, and a
   locked Map. */
{
  const layers = [
    layer('a', 'Map', 'map', { locked: true }),
    layer('b', 'Floor two', 'map', { visible: false }),
    layer('c', 'Drawings', 'draw'),
    layer('d', 'Notes', 'narrator', { narrator: true }),
    layer('e', 'Secret', 'custom', { gmOnly: true, narrator: undefined }),
    layer('f', 'Ambush', 'token', { narrator: true }),
    layer('g', 'Off', 'objects', { visible: false }),
    layer('h', 'Tokens', 'token', { opacity: .5 }),
  ];
  const items = [
    { id: 'map1', kind: 'image', layerId: 'a', src: 'room', mapId: '1' },
    { id: 'map2', kind: 'image', layerId: 'b', src: 'room', mapId: '2' },
    { id: 'line', kind: 'line', layerId: 'c' },
    { id: 'note', kind: 'text', layerId: 'd', text: 'trap here' },
    { id: 'gm', kind: 'shape', layerId: 'e' },
    { id: 'foe', kind: 'token', layerId: 'f', name: 'Bandit' },
    { id: 'off', kind: 'stroke', layerId: 'g', pts: [] },
    { id: 'hero', kind: 'token', layerId: 'h' },
    { id: 'lost', kind: 'token', layerId: 'gone' },
    { id: 'none', kind: 'shape' },
  ];
  const out = fixLayers(layers, items);
  ok(isGrouped(out.layers), 'eight free layers become three groups');
  is(out.layers.map(l => [l.locked, l.visible, l.opacity]), [[true, true, 1], [false, true, 1], [false, true, 1]],
    'a locked Map keeps Room locked; every group starts shown; opacity is not carried');
  const nar = out.items.filter(i => i.narrator).map(i => i.id);
  is(nar, ['map2', 'note', 'gm', 'foe', 'off'],
    'Narrator-only from a Narrator layer, the old narrator type, the gmOnly flag, or a hidden layer');
  is(byId(out.items, 'foe').layerId, 'g-tokens', 'an ambusher on a Narrator token layer is a Narrator-only token in Tokens');
  is(byId(out.items, 'note').layerId, 'g-fixtures', 'a note on the Narrator layer is a Narrator-only fixture');
  is(byId(out.items, 'map2').layerId, 'g-room', 'a hidden second floor is Narrator-only map art in Room');
  ok(!byId(out.items, 'map2').prop, 'and not a prop: it sat on a map layer');
  is([byId(out.items, 'lost').layerId, byId(out.items, 'none').layerId], ['g-tokens', 'g-fixtures'],
    'an item whose layer is gone, or that never had one, still finds its group');
  ok(!byId(out.items, 'lost').narrator && !byId(out.items, 'hero').narrator, 'and is not hidden for it');

  // The whole scene, read the way a save or an older Narrator's board is.
  const sc = migrateScene({ id: 's1', layers, items: items.slice(0, 8), activeLayerId: 'c' }, 'x');
  ok(isGrouped(sc.layers), 'migrateScene leaves with the three groups');
  is(sc.activeLayerId, 'g-tokens', 'and Tokens active, whatever the file had');
  is(sc.items.filter(i => i.narrator).length, 5, 'with the Narrator-only items flagged');
  const twice = migrateScene(sc, 'x');
  is(twice.items, sc.items, 'a board read twice is the same board');
  is(twice.layers, sc.layers, 'with the same groups');
}

{
  is(fixLayers(null, null), { layers: makeDefaultLayers(), items: [] }, 'nothing in gives the three groups and no items');
  const g = makeDefaultLayers(); g[2].visible = false; g[1].locked = true;
  const out = fixLayers(g, []);
  is([out.layers[1].locked, out.layers[2].visible], [true, false], 'a group keeps its own show and lock');
  // A v1 board: layers with no type at all.
  const v1 = fixLayers([{ id: 'x', name: 'Stuff' }], [{ id: 't', kind: 'token', layerId: 'x' }]);
  is(v1.items[0].layerId, 'g-tokens', 'a layer with no type still gives its token to Tokens');
  // The old image field on a scene with no layers worth the name.
  const sc = migrateScene({ id: 'z', layers: [{ id: 'q', type: 'draw' }], items: [],
    image: { src: 'url', url: 'u', w: 1, h: 1 } }, 'z');
  is(sc.items[0].layerId, 'g-room', 'the old single map lands in Room');
  ok(!sc.items[0].prop, 'as map art, not a prop');
}

/* ==== 3. Narrator-only, and what a click takes ==== */
function table() {
  state.layers = makeDefaultLayers();
  state.grid = { show: true, size: 50, ink: '', weight: 1, type: 'square' };
  state.cam = { x: 0, y: 0, z: 1 };
  state.playerView = false;
  const art = { id: 'art', kind: 'image', layerId: 'g-room', src: 'local', key: 'k', w: 400, h: 400, x: 0, y: 0, scale: 1 };
  const rug = { id: 'rug', kind: 'image', prop: true, layerId: 'g-fixtures', src: 'local', key: 'r', w: 100, h: 100, x: 50, y: 50, scale: 1 };
  const lamp = { id: 'lamp', kind: 'lamp', layerId: 'g-fixtures', x: 100, y: 100 };
  const brute = { id: 'brute', kind: 'token', layerId: 'g-tokens', x: 100, y: 100, size: 1 };
  // The array order is the reverse of the stack on purpose.
  state.items = [brute, lamp, rug, art];
  return { art, rug, lamp, brute };
}

{
  const { art, rug, lamp, brute } = table();
  is(pickStack(100, 100).map(i => i.id), ['brute', 'rug', 'lamp', 'art'],
    'Tokens over Fixtures over Room, whatever order the items are in; in a group, the one drawn last');
  is([brute, lamp, rug, art].map(pickTier), [0, 1, 1, 2], 'a lamp and a prop are in the Fixtures tier');

  // A stale layer id never strands an item.
  brute.layerId = 'g-room'; lamp.layerId = 'somewhere-old';
  is(pickStack(100, 100).map(i => i.id), ['brute', 'rug', 'lamp', 'art'],
    'an item with the wrong layer id is still clickable, in its own tier');
  brute.layerId = 'g-tokens'; lamp.layerId = 'g-fixtures';

  state.layers[1].locked = true;
  is(pickStack(100, 100).map(i => i.id), ['brute', 'art'], 'a locked Fixtures group answers nothing');
  is(lockedUnder(100, 100)?.name, 'Fixtures', 'and can be named when it is in the way');
  ok(!itemFree(lamp) && itemShown(lamp), 'locked is still shown, just not free');
  state.layers[1].locked = false;

  lamp.narrator = true;
  ok(itemShown(lamp) && itemFree(lamp), 'a Narrator-only item is the Narrator\'s to see and take');
  state.playerView = true;
  ok(!itemShown(lamp), 'and is hidden in player view');
  is(pickStack(100, 100).map(i => i.id), ['brute', 'rug', 'art'], 'where a click goes straight through it');
  state.playerView = false;
  delete lamp.narrator;

  state.layers[2].visible = false;
  ok(!itemShown(brute), 'a hidden group hides its items');
  is(pickStack(100, 100)[0], rug, 'and the click reaches the fixture under the token');
  state.layers[2].visible = true;

  is(layerForKind('lamp').id, 'g-fixtures', 'a new lamp lands in Fixtures');
  is(layerForKind('image').id, 'g-room', 'a new map in Room');
}

/* What leaves the Narrator's machine. */
{
  const layers = makeDefaultLayers();
  const items = [
    { id: 'a', kind: 'token', layerId: 'g-tokens', name: 'Brute' },
    { id: 'b', kind: 'token', layerId: 'g-tokens', name: 'Ambusher', narrator: true, monster: 'Bandit', x: 5, y: 5 },
    { id: 'c', kind: 'text', layerId: 'g-fixtures', text: 'trap', narrator: true },
    { id: 'd', kind: 'token', layerId: 'g-tokens', narrator: true, playerUid: 'u1' },
  ];
  const out = shareableItems(items, layers, new Set(['b']));
  is(out.map(i => i.id), ['a', 'b', 'd'], 'a Narrator-only drawing does not go; a hidden foe in the order goes as a marker');
  is(byId(out, 'b'), { id: 'b', kind: 'token', layerId: 'g-tokens', narrator: true, foe: true },
    'the marker carries no name and no position, and stays Narrator-only on the far side');
  is(shareableItems(items, null, null).map(i => i.id), ['a', 'd'],
    'with no layers to hand, a Narrator-only item is still held back');
}

/* ==== 4. the same rooms and doors, square and isometric ==== */

/** A cell's middle in world units, on whichever grid is set. */
const middle = (cx, cy) => {
  const c = cellCorners(cx, cy);
  return { x: c.reduce((s, p) => s + p[0], 0) / 4, y: c.reduce((s, p) => s + p[1], 0) / 4 };
};
/** The middle of edge i of a cell, pulled a little towards the cell. */
const nearEdge = (cx, cy, i, t = .85) => {
  const c = cellCorners(cx, cy), m = middle(cx, cy);
  const a = c[i], b = c[(i + 1) % 4];
  const ex = (a[0] + b[0]) / 2, ey = (a[1] + b[1]) / 2;
  return { x: m.x + (ex - m.x) * t, y: m.y + (ey - m.y) * t };
};

function build(type) {
  state.grid = { show: true, size: 50, ink: '', weight: 1, type };
  state.cam = { x: 0, y: 0, z: 1 };
  state.playerView = false;
  state.layers = makeDefaultLayers();
  state.light = DEFAULT_LIGHT();
  invalidateRooms();
  const log = {};

  // Two rooms, a 3 by 3 and a 3 by 3, side by side; a cut corner; a pillar.
  addRoomRect(0, 0, 2, 2);
  addRoomRect(5, 2, 3, 0);            // dragged the other way
  cutRoomRect(5, 2, 5, 2);
  log.cells = { ...state.light.cells };

  // Every cell lands back in the cell it came from.
  log.cellOf = Object.keys(state.light.cells).every(k => {
    const [cx, cy] = k.split(',').map(Number);
    const m = middle(cx, cy);
    const c = cellOf(m.x, m.y);
    return c.cx === cx && c.cy === cy;
  });

  // A door on the shared wall, placed from each side: the same edge.
  const fromWest = nearEdge(2, 1, 1), fromEast = nearEdge(3, 1, 3);
  log.doorKeys = [nearestEdge(fromWest.x, fromWest.y), nearestEdge(fromEast.x, fromEast.y)];
  const mid = middle(1, 1);
  log.centreEdge = nearestEdge(mid.x, mid.y);
  // The south edge of (1,0) is the north edge of (1,1).
  const s1 = nearEdge(1, 0, 2), s2 = nearEdge(1, 1, 0);
  log.southKeys = [nearestEdge(s1.x, s1.y), nearestEdge(s2.x, s2.y)];

  state.light.doors[log.doorKeys[0]] = { open: false };
  const dm = doorMid(log.doorKeys[0]);
  log.doorHit = doorHit(dm.x, dm.y);
  log.doorMiss = doorHit(mid.x, mid.y);

  // A token in the west room lights it; the door decides the rest.
  const tok = { id: 't', kind: 'token', layerId: 'g-tokens', ...middle(1, 0), size: 1 };
  state.items = [tok];
  computeLight();
  log.litShut = [...computed.litCells].sort();
  log.reachShut = reachable({ cx: 1, cy: 1 }, { cx: 4, cy: 1 }, state.light);
  log.wallShut = wallBetween({ cx: 2, cy: 1 }, { cx: 3, cy: 1 }, state.light);
  state.light.doors[log.doorHit].open = true;
  computeLight();
  log.litOpen = [...computed.litCells].sort();
  log.reachOpen = reachable({ cx: 1, cy: 1 }, { cx: 4, cy: 1 }, state.light);
  log.wallOpen = wallBetween({ cx: 2, cy: 1 }, { cx: 3, cy: 1 }, state.light);
  log.wallElsewhere = wallBetween({ cx: 2, cy: 0 }, { cx: 3, cy: 0 }, state.light);

  // A Narrator-only token lights nothing; a hidden Tokens group lights nothing.
  tok.narrator = true; computeLight(); log.litNarrator = computed.litCells.size;
  delete tok.narrator;
  state.layers[2].visible = false; computeLight(); log.litHidden = computed.litCells.size;
  state.layers[2].visible = true;
  // A lamp, now a fixture, still lights its room.
  state.items = [{ id: 'l', kind: 'lamp', layerId: 'g-fixtures', ...middle(4, 1) }];
  state.light.doors[log.doorHit].open = false;
  computeLight(); log.litLamp = [...computed.litCells].sort();
  return log;
}

{
  const sq = build('square');
  const iso = build('iso');

  is(sq.doorKeys, [edgeKey(2, 1, 'e'), edgeKey(2, 1, 'e')], 'square: a door from either side is the same edge');
  is(sq.southKeys, [edgeKey(1, 0, 's'), edgeKey(1, 0, 's')], 'square: so is a south edge');
  is(sq.centreEdge, null, 'square: a click in the middle of a cell is not an edge');
  is(sq.doorHit, edgeKey(2, 1, 'e'), 'square: clicking the door finds it');
  is(sq.doorMiss, null, 'square: clicking the floor does not');
  is(sq.litShut.length, 9, 'square: the token lights its own room, door shut');
  is(sq.litOpen.length, 17, 'square: and both rooms with the door open (one corner cut)');
  ok(sq.cellOf, 'square: every cell middle maps back to its own cell');

  for (const k of Object.keys(sq)) {
    is(iso[k], sq[k], `iso matches square: ${k}`);
  }
  is([iso.reachShut, iso.reachOpen, iso.wallShut, iso.wallOpen, iso.wallElsewhere],
    [false, true, true, false, true], 'iso: walls and the door hold a walk exactly as on square');
  is([iso.litNarrator, iso.litHidden], [0, 0], 'a Narrator-only token, or a hidden Tokens group, lights nothing');
  is(iso.litLamp.length, 8, 'a lamp lights its own room (less the cut corner)');
}

/* The old door click worked the middle of the edge out as a square would.
   On a diamond lattice that point is somewhere else entirely. */
{
  state.grid = { show: true, size: 50, ink: '', weight: 1, type: 'iso' };
  state.cam = { x: 0, y: 0, z: 1 };
  state.layers = makeDefaultLayers();
  state.light = DEFAULT_LIGHT();
  state.light.doors[edgeKey(2, 1, 'e')] = { open: false };
  is(doorHit(150, 75), null, 'iso: the square spot for the door no longer opens it');
  const m = doorMid(edgeKey(2, 1, 'e'));
  is(doorHit(m.x, m.y), edgeKey(2, 1, 'e'), 'iso: the drawn spot does');
  state.layers[1].locked = true;
  is(doorHit(m.x, m.y), null, 'doors are fixtures: with Fixtures locked a click leaves them alone');
  state.layers[1].locked = false;
  state.layers[1].visible = false;
  is(doorHit(m.x, m.y), null, 'and with Fixtures hidden, there is no door to click');
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
