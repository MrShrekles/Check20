/* B5, Lamplight: drawn walls, line of sight, lamps, remembered areas.
 *
 *   node tests/b5-lamplight.test.mjs
 *
 * walls.js and arrival.js are pure; lighting.js, state.js and undo.js reach
 * no DOM. The same map is built on a square and an isometric grid, from the
 * world points a click would use, and the answers compared.
 */

import { state, computed, makeDefaultLayers, makeScene, migrateScene, DEFAULT_LIGHT } from '../scripts/state.js';
import {
  addRoomRect, nearestEdge, computeLight, invalidateRooms, edgeKey, cleanDoors, wallEdges, sightFeet,
  forgetSeen, playerDark,
} from '../scripts/lighting.js';
import {
  lineClear, sightCells, visibleCells, rememberSeen, revealedSet, feetToCells, lightMode,
} from '../scripts/sight.js';
import {
  edgeBetween, edgeCells, isEdgeKey, stepBlocked, hasWalls, hasStructure, doorFits, setWall,
} from '../scripts/walls.js';
import { cellCorners } from '../scripts/geometry.js';
import { reachable, wallBetween, moveVerdict, playerDropCell } from '../scripts/arrival.js';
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

/* ==== 4. the line walk on its own ==== */
{
  const open = { cells: {}, doors: {}, walls: {} };
  ok(lineClear(open, 0, 0, 7, 3) && lineClear(open, 0, 0, -4, -9) && lineClear(open, 2, 2, 2, 2),
    'open ground: every line is clear, a cell sees itself');

  // A wall along x = 2|3 from y = -5 to 5.
  const W = { cells: {}, doors: {}, walls: {} };
  for (let y = -5; y <= 5; y++) setWall(W, edgeKey(2, y, 'e'), true);
  is([lineClear(W, 0, 0, 2, 0), lineClear(W, 0, 0, 3, 0), lineClear(W, 0, 0, 5, 2), lineClear(W, 0, 0, 0, 5)],
    [true, false, false, true], 'a drawn wall cuts the lines that cross it and no others');
  W.doors[edgeKey(2, 0, 'e')] = { open: false };
  is(lineClear(W, 0, 0, 4, 0), false, 'a shut door on it holds');
  W.doors[edgeKey(2, 0, 'e')].open = true;
  is([lineClear(W, 0, 0, 4, 0), lineClear(W, 0, 0, 5, 3)], [true, false], 'an open door lets a line through, not a line past it');

  // Corners: an L of two walls meeting at the corner between (0,0),(1,0),(0,1),(1,1).
  const C = { cells: {}, doors: {}, walls: { '0,0,e': true, '0,1,s': true } };
  is(lineClear(C, 0, 0, 1, 1), true, 'one way round the corner is open: seen');
  const C2 = { cells: {}, doors: {}, walls: { '0,0,e': true, '0,1,e': true } };
  is(lineClear(C2, 0, 0, 1, 1), false, 'a straight wall through the corner: not seen past it');
  is(lineClear(C2, 1, 1, 0, 0), false, 'and not from the other side either');

  // Symmetry over a room with walls and a door.
  const R = { cells: {}, doors: { '3,2,e': { open: true } }, walls: {} };
  for (let x = 0; x <= 6; x++) for (let y = 0; y <= 5; y++) R.cells[`${x},${y}`] = x <= 3 ? 'a' : 'b';
  setWall(R, '1,1,s', true); setWall(R, '2,1,s', true); setWall(R, '5,3,e', true);
  let same = true;
  for (let a = 0; a < 42; a++) for (let b = 0; b < 42; b++) {
    const ax = a % 7, ay = Math.floor(a / 7), bx = b % 7, by = Math.floor(b / 7);
    if (lineClear(R, ax, ay, bx, by) !== lineClear(R, bx, by, ax, ay)) same = false;
  }
  ok(same, 'a line is clear one way exactly when it is clear the other way');

  is(sightCells(open, 0, 0, 1).size, 5, 'radius 1: the cell and its four neighbours');
  is(sightCells(open, 0, 0, 6).size, 113, 'radius 6 (30 ft at 5 ft a cell): 113 cells, a disc');
  is([feetToCells(30, 5), feetToCells(40, 5), feetToCells(30, 10), feetToCells(30, 0), feetToCells(0, 5)],
    [6, 8, 3, 6, 1], 'feet to cells by the scale; a bad scale is 5 ft; never under one cell');
  is([lightMode({ mode: 'sight' }), lightMode({}), lightMode(null), lightMode({ mode: 'x' })],
    ['sight', 'rooms', 'rooms', 'rooms'], 'no mode reads as rooms only');

  const lamps = visibleCells(W, [{ cx: 0, cy: 0, r: 1 }], [{ cx: 0, cy: 8 }], 6);
  ok(lamps.has('0,8') && lamps.has('1,7'), 'a lit cell far past a viewer\'s radius is seen down a clear line');
  ok(!lamps.has('4,8'), 'a lit cell behind the wall is not');
  is(visibleCells(open, [], [{ cx: 0, cy: 0 }], 6).size, 0, 'a lamp with nobody looking shows nothing');

  const seen = {};
  is(rememberSeen(seen, new Set(['1,1', '2,2'])), 2, 'two new cells remembered');
  is(rememberSeen(seen, new Set(['2,2', '3,3'])), 1, 'only the new one counts the second time');
  is(Object.keys(seen).sort(), ['1,1', '2,2', '3,3'], 'the remembered set keeps them all');
  is([...revealedSet({ mode: 'sight', seen }, new Set(['9,9']))].sort(), ['1,1', '2,2', '3,3', '9,9'],
    'line of sight: a player drops on what is visible or seen');
  is([...revealedSet({ seen }, new Set(['9,9']))], ['9,9'], 'rooms only: on what is lit');
}

/* ==== 5. the same map by line of sight, square and isometric ==== */

function buildSight(type) {
  fresh(type);
  const log = {};
  // Two rooms, 0..4 and 5..9 by 0..4, door at (4,2)|(5,2); a drawn wall in the west room at x 1|2, y 0..1.
  addRoomRect(0, 0, 4, 4);
  addRoomRect(5, 0, 9, 4);
  state.light.doors[edgeAt(4, 2, 1)] = { open: false };
  setWall(state.light, edgeAt(1, 0, 1), true);
  setWall(state.light, edgeAt(1, 1, 1), true);
  invalidateRooms();
  state.light.mode = 'sight';

  const tok = { id: 't', kind: 'token', layerId: 'g-tokens', ...middle(0, 0), size: 1 };
  state.items = [tok];
  computeLight();
  log.behindWall = computed.litCells.has('2,0');
  log.besideWall = computed.litCells.has('1,0') && computed.litCells.has('0,4');
  log.otherRoom = computed.litCells.has('5,2');
  log.outside = computed.litCells.has('0,-1') || computed.litCells.has('-1,0');
  log.seenAfterFirst = Object.keys(state.light.seen).length === computed.litCells.size;

  // Move to (3,2) by the door: shut, nothing east; open, a line through it.
  Object.assign(tok, middle(3, 2));
  computeLight();
  log.shut = computed.litCells.has('6,2');
  state.light.doors[edgeAt(4, 2, 1)].open = true;
  computeLight();
  log.open = computed.litCells.has('6,2') && computed.litCells.has('8,2');
  log.openNotAround = computed.litCells.has('6,0');
  log.remembered = !!state.light.seen['2,0'] && !!state.light.seen['6,2'];
  log.seenOnlyHasStart = computed.seenOnly.some(([x, y]) => x === 0 && y === 0) === !computed.litCells.has('0,0');

  // Radius: 30 ft is 6 cells; 4 Observation is 40 ft, 8 cells.
  fresh(type);
  state.light.mode = 'sight';
  setWall(state.light, '50,50,e', true);   // something to be dark with
  const far = { id: 'f', kind: 'token', layerId: 'g-tokens', ...middle(0, 0), size: 1 };
  state.items = [far];
  computeLight();
  log.r30 = [computed.litCells.has('6,0'), computed.litCells.has('7,0')];
  state.chars = [{ id: 'c1', name: 'Eyes', checks: { obs: { mod: 4 } } }];
  far.charId = 'c1';
  computeLight();
  log.r40 = [sightFeet(far), computed.litCells.has('8,0'), computed.litCells.has('9,0')];
  state.scale = { per: 10, unit: 'ft' };
  computeLight();
  log.r40at10 = [computed.litCells.has('4,0'), computed.litCells.has('5,0')];
  state.scale = { per: 5, unit: 'ft' };
  far.narrator = true; computeLight(); log.narratorSees = computed.litCells.size;
  delete far.narrator;
  far.monster = 'Brute'; computeLight(); log.foeSees = computed.litCells.size;
  delete far.monster;

  // A lamp 12 cells off lights its spot; the token sees it past its own 8.
  state.items = [far, { id: 'l', kind: 'lamp', layerId: 'g-fixtures', ...middle(12, 0) }];
  computeLight();
  log.lampSeen = computed.litCells.has('12,0') && computed.litCells.has('14,0');
  log.lampFar = computed.litCells.has('19,0');
  state.items[1].narrator = true; computeLight();
  log.narratorLamp = computed.litCells.has('12,0');

  // No rooms and no walls: nothing is worked out, nothing remembered.
  fresh(type);
  state.light.mode = 'sight';
  state.items = [{ id: 't', kind: 'token', layerId: 'g-tokens', ...middle(0, 0), size: 1 }];
  computeLight();
  log.plain = [computed.litCells.size, Object.keys(state.light.seen).length];
  return log;
}

{
  const sq = buildSight('square');
  const iso = buildSight('iso');
  is([sq.behindWall, sq.besideWall, sq.otherRoom, sq.outside], [false, true, false, false],
    'square: the drawn wall shades the cell behind it; the room wall stops the rest');
  ok(sq.seenAfterFirst, 'what is visible is remembered');
  is([sq.shut, sq.open, sq.openNotAround], [false, true, false], 'square: a shut door stops sight; open, a line goes through it');
  ok(sq.remembered, 'cells seen from both places are remembered');
  ok(sq.seenOnlyHasStart, 'remembered but not visible is listed for the dim pass');
  is(sq.r30, [true, false], 'no character: 30 ft, 6 cells');
  is(sq.r40, [40, true, false], '4 Observation: 40 ft, 8 cells');
  is(sq.r40at10, [true, false], 'at 10 ft a cell, 40 ft is 4 cells');
  is([sq.narratorSees, sq.foeSees], [0, 0], 'a Narrator-only token and a monster give the party no sight');
  is([sq.lampSeen, sq.lampFar, sq.narratorLamp], [true, false, false],
    'a lamp\'s light is seen past the token\'s own radius, not past its own 30 ft; a Narrator-only lamp lights nothing');
  is(sq.plain, [0, 0], 'no rooms and no walls: nothing dark, nothing remembered');
  for (const k of Object.keys(sq)) is(iso[k], sq[k], `iso matches square: ${k}`);
}

/* ==== 6. old and new scenes ==== */
{
  const old = migrateScene({ name: 'Old', layers: makeDefaultLayers(), items: [], light: { enabled: true, cells: { '0,0': 'r1' }, doors: {} } }, 'Old');
  is([old.light.mode, lightMode(old.light), old.light.seen], [undefined, 'rooms', {}], 'an old scene stays rooms only, with nothing seen');
  is(lightMode(makeScene('New').light), 'sight', 'a new scene sees by line of sight');
  const back = migrateScene({ name: 'B', layers: makeDefaultLayers(), items: [], light: { mode: 'sight', seen: { '1,1': 1 }, cells: {}, doors: {} } }, 'B');
  is([back.light.mode, back.light.seen], ['sight', { '1,1': 1 }], 'the mode and the remembered cells survive a save');

  // Rooms only keeps the old flood: the whole room, whatever the distance.
  fresh('square');
  addRoomRect(0, 0, 20, 0);
  state.items = [{ id: 't', kind: 'token', layerId: 'g-tokens', ...middle(0, 0), size: 1 }];
  computeLight();
  is([computed.litCells.size, Object.keys(state.light.seen).length], [21, 0], 'rooms only: the room floods, nothing is remembered');
  state.light.mode = 'sight';
  computeLight();
  is(computed.litCells.size, 7, 'switched to line of sight: 30 ft of it');
}

/* ==== 7. Forget seen, and whose screen is dark ==== */
{
  fresh('square');
  addRoomRect(0, 0, 20, 0);
  state.light.mode = 'sight';
  const t = { id: 't', kind: 'token', layerId: 'g-tokens', ...middle(0, 0), size: 1 };
  state.items = [t];
  computeLight();
  Object.assign(t, middle(14, 0));
  computeLight();
  is([computed.litCells.size, Object.keys(state.light.seen).length, computed.seenOnly.length], [13, 20, 7],
    'jumped down the hall: 13 visible, 20 seen (cell 7 never was), 7 remembered only');
  is(computed.litList.length, computed.litCells.size, 'the visible cells are parsed for the renderer');
  forgetSeen();
  is([Object.keys(state.light.seen).sort(), computed.seenOnly.length],
    [[...computed.litCells].sort(), 0], 'Forget seen keeps only what is visible now');

  state.playerView = false;
  is(playerDark(), false, 'the Narrator\'s own view is never black');
  state.playerView = true;
  is(playerDark(), true, 'a player\'s view, or Player view, is');
  state.light.enabled = false;
  is(playerDark(), false, 'not with lighting off');
  computeLight();
  is([computed.litCells.size, computed.seenOnly.length], [0, 0], 'and lighting off works out nothing');
  state.light.enabled = true;
  fresh('square');
  state.playerView = true;
  is(playerDark(), false, 'and not on a map with no rooms and no walls');
  state.playerView = false;
}

/* ==== 8. B3: a player's move and drop by line of sight ==== */
{
  // A 10-cell hall; a player at 0 sees 0..6. A move to 5 is fine, to 9 is dark.
  const light = { mode: 'sight', cells: {}, doors: {}, walls: {}, seen: { '8,0': 1 } };
  for (let x = 0; x < 10; x++) light.cells[`${x},0`] = 'r1';
  const vis = sightCells(light, 0, 0, 6);
  is(moveVerdict({ from: { cx: 0, cy: 0 }, to: { cx: 5, cy: 0 }, light, revealed: vis }), 'ok', 'a move within sight is fine');
  is(moveVerdict({ from: { cx: 0, cy: 0 }, to: { cx: 9, cy: 0 }, light, revealed: vis }), 'dark', 'a move past it is not');
  is(moveVerdict({ from: { cx: 0, cy: 0 }, to: { cx: 8, cy: 0 }, light, revealed: vis }), 'dark',
    'a remembered cell is not visible: moves are held to what is seen now');
  const drop = revealedSet(light, vis);
  ok(drop.has('8,0') && drop.has('3,0') && !drop.has('9,0'), 'a drop may land on what is visible or remembered');
  is(playerDropCell({ viewCell: { cx: 9, cy: 0 }, revealed: drop, lightOn: true }), { cx: 8, cy: 0 },
    'the nearest such cell to the middle of the view');
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
