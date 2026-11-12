/* B5, Lamplight: drawn walls, line of sight, lamps, remembered areas.
 *
 *   node tests/b5-lamplight.test.mjs
 *
 * walls.js and arrival.js are pure; lighting.js, state.js and undo.js reach
 * no DOM. The same map is built on a square and an isometric grid, from the
 * world points a click would use, and the answers compared.
 */

import { state, computed, makeDefaultLayers, migrateScene, DEFAULT_LIGHT } from '../scripts/state.js';
import {
  addRoomRect, nearestEdge, computeLight, invalidateRooms, edgeKey, cleanDoors, wallEdges,
} from '../scripts/lighting.js';
import {
  edgeBetween, edgeCells, isEdgeKey, stepBlocked, hasWalls, hasStructure, doorFits, setWall,
} from '../scripts/walls.js';
import { cellCorners } from '../scripts/geometry.js';
import { reachable, wallBetween } from '../scripts/arrival.js';
import { lightSnapshot, lightAction, putLight, sameLight } from '../scripts/undo.js';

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
const edgeAt = (cx, cy, i) => { const p = nearEdge(cx, cy, i); return nearestEdge(p.x, p.y); };

function fresh(type) {
  state.grid = { show: true, size: 50, ink: '', weight: 1, type };
  state.cam = { x: 0, y: 0, z: 1 };
  state.playerView = false;
  state.layers = makeDefaultLayers();
  state.light = DEFAULT_LIGHT();
  state.items = [];
  state.chars = [];
  state.scale = { per: 5, unit: 'ft' };
  invalidateRooms();
}

/* ==== 1. walls.js on its own ==== */
{
  is(edgeBetween(1, 1, 2, 1), '1,1,e', 'east neighbour: own east edge');
  is(edgeBetween(2, 1, 1, 1), '1,1,e', 'west neighbour: the neighbour\'s east edge');
  is(edgeBetween(1, 1, 1, 2), '1,1,s', 'south neighbour');
  is(edgeBetween(1, 2, 1, 1), '1,1,s', 'north neighbour');
  is(edgeBetween(1, 1, 2, 2), null, 'diagonal is no single edge');
  is(edgeCells('3,-1,e'), [{ cx: 3, cy: -1 }, { cx: 4, cy: -1 }], 'an east edge sits between x and x+1');
  is(edgeCells('3,-1,s'), [{ cx: 3, cy: -1 }, { cx: 3, cy: 0 }], 'a south edge between y and y+1');
  is([isEdgeKey('1,2,e'), isEdgeKey('-1,-2,s'), isEdgeKey('1,2,n'), isEdgeKey('1,2'), isEdgeKey('a,2,e')],
    [true, true, false, false, false], 'edge keys are checked');

  const L = { cells: { '0,0': 'r1', '1,0': 'r1', '2,0': 'r2' }, doors: {}, walls: {} };
  is(stepBlocked(L, 0, 0, 1, 0), false, 'inside one room: open');
  is(stepBlocked(L, 1, 0, 2, 0), true, 'between two rooms: a wall');
  is(stepBlocked(L, 2, 0, 3, 0), true, 'room to outside: a wall');
  is(stepBlocked(L, 5, 5, 6, 5), false, 'outside to outside: open');
  setWall(L, '0,0,e', true);
  is(stepBlocked(L, 0, 0, 1, 0), true, 'a drawn wall inside a room holds');
  is(stepBlocked(L, 1, 0, 0, 0), true, 'from either side');
  L.doors['0,0,e'] = { open: false };
  is(stepBlocked(L, 0, 0, 1, 0), true, 'a shut door on it still holds');
  L.doors['0,0,e'].open = true;
  is(stepBlocked(L, 0, 0, 1, 0), false, 'an open door on a drawn wall opens it');
  setWall(L, '7,7,s', true);
  is(stepBlocked(L, 7, 7, 7, 8), true, 'a drawn wall out in the open holds too');
  is(stepBlocked({ cells: {}, doors: {} }, 0, 0, 1, 0), false, 'an old light with no walls field is fine');
  is([hasWalls(L), hasWalls({ cells: {} }), hasStructure({ walls: { '1,1,e': true } }), hasStructure({ cells: {}, walls: {} })],
    [true, false, true, false], 'has walls, has structure');
  is([doorFits(L, '1,0,e'), doorFits(L, '7,7,s'), doorFits(L, '9,9,e'), doorFits(L, '0,0,s')],
    [true, true, false, true], 'a door fits a room edge or a drawn wall, not open ground');
  is(setWall(L, '7,7,s', true), false, 'adding a wall already there changes nothing');
  is(setWall(L, '7,7,s', false), true, 'taking it off does');
  is(setWall(L, 'bad', true), false, 'a bad key is refused');
}

/* ==== 2. the same map with drawn walls, square and isometric ==== */

function buildWalls(type) {
  fresh(type);
  const log = {};
  // One long room, 6 by 3, split by a drawn wall down x = 2|3 with a door in its middle row.
  addRoomRect(0, 0, 5, 2);
  log.wallKeys = [edgeAt(2, 0, 1), edgeAt(3, 1, 3), edgeAt(2, 2, 1)];
  for (const k of log.wallKeys) setWall(state.light, k, true);
  invalidateRooms();
  log.parsed = wallEdges().map(w => w.join(',')).sort();
  state.light.doors[log.wallKeys[1]] = { open: false };
  cleanDoors();
  log.doorKept = !!state.light.doors[log.wallKeys[1]];

  const tok = { id: 't', kind: 'token', layerId: 'g-tokens', ...middle(0, 1), size: 1 };
  state.items = [tok];
  state.light.mode = 'rooms';
  computeLight();
  log.floodShut = computed.litCells.size;
  log.reachShut = reachable({ cx: 0, cy: 1 }, { cx: 5, cy: 1 }, state.light);
  log.wallShut = wallBetween({ cx: 2, cy: 1 }, { cx: 3, cy: 1 }, state.light);
  state.light.doors[log.wallKeys[1]].open = true;
  computeLight();
  log.floodOpen = computed.litCells.size;
  log.reachOpen = reachable({ cx: 0, cy: 1 }, { cx: 5, cy: 1 }, state.light);
  log.wallOpen = wallBetween({ cx: 2, cy: 1 }, { cx: 3, cy: 1 }, state.light);
  log.wallStill = wallBetween({ cx: 2, cy: 0 }, { cx: 3, cy: 0 }, state.light);

  // Undo: the snapshot carries the walls; taking one off and putting it back.
  const before = lightSnapshot(state.light);
  setWall(state.light, log.wallKeys[0], false);
  const act = lightAction(before, state.light);
  log.undoRecorded = !!act;
  putLight(state.light, act.before);
  log.undoBack = !!state.light.walls[log.wallKeys[0]];
  log.noChange = lightAction(lightSnapshot(state.light), state.light);

  // A door on a drawn wall out in the open: kept while the wall is there.
  state.light.walls['9,9,e'] = true;
  state.light.doors['9,9,e'] = { open: false };
  cleanDoors();
  log.openGroundDoor = !!state.light.doors['9,9,e'];
  delete state.light.walls['9,9,e'];
  cleanDoors();
  log.openGroundDoorGone = !state.light.doors['9,9,e'];
  return log;
}

{
  const sq = buildWalls('square');
  const iso = buildWalls('iso');
  is(sq.wallKeys, ['2,0,e', '2,1,e', '2,2,e'], 'square: a wall clicked from either side is the same edge');
  is(sq.parsed, ['2,0,e', '2,1,e', '2,2,e'], 'the parsed wall list follows');
  ok(sq.doorKept, 'a door on a drawn wall inside a room survives cleanDoors');
  is([sq.floodShut, sq.floodOpen], [9, 18], 'rooms only: the flood stops at the drawn wall, crosses its open door');
  is([sq.reachShut, sq.wallShut, sq.reachOpen, sq.wallOpen, sq.wallStill],
    [false, true, true, false, true], 'square: the walk is held by the drawn wall and freed by its door');
  ok(sq.undoRecorded && sq.undoBack, 'taking a wall off is undoable, and undo puts it back');
  is(sq.noChange, null, 'no change, no undo');
  ok(sq.openGroundDoor && sq.openGroundDoorGone, 'a door on a lone drawn wall stays with it and goes when it goes');
  for (const k of Object.keys(sq)) is(iso[k], sq[k], `iso matches square: ${k}`);
}

/* ==== 3. old scenes and old snapshots ==== */
{
  const old = { cells: { '0,0': 'r1' }, doors: { '0,0,e': { open: true } }, nextRegion: 2 };
  const snap = lightSnapshot(old);
  is(snap.walls, {}, 'a light with no walls snapshots as none');
  const L = { cells: {}, doors: {}, walls: { '1,1,e': true }, nextRegion: 1 };
  putLight(L, { cells: {}, doors: {}, nextRegion: 1 });
  is(L.walls, {}, 'an old snapshot (from before walls) puts back no walls');
  ok(!sameLight(lightSnapshot({ walls: { '1,1,e': true } }), lightSnapshot({})), 'a wall makes two snapshots differ');
  const sc = migrateScene({ name: 'Old', layers: makeDefaultLayers(), items: [], light: { enabled: true, cells: {}, doors: {} } }, 'Old');
  is(sc.light.walls, {}, 'an old scene reads with walls: {}');
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
