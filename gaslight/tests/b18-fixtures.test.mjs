/* B18, Fixtures: placeable objects from the Place tool's palette.
 *
 *   node tests/b18-fixtures.test.mjs
 *
 * fixtures.js is pure; state.js, geometry.js, hittest.js, lighting.js and
 * undo.js reach no DOM. fixtureart.js draws to whatever context it is given,
 * so it is run against a stand-in that records what it was asked to do, on
 * both grids, for every type, with both themes' palettes.
 */

import { state, computed, makeDefaultLayers, DEFAULT_LIGHT, groupOf, layerTypeFor, layerForKind } from '../scripts/state.js';
import {
  FIXTURES, fixtureSpec, isFixture, fixtureLike, fixtureShape, footprintSize, givesLight, affectsLight,
  toCell, fromCell, snapFixture, footprintRect, footprintCorners, standHeight, fixtureBounds, fixtureHit,
  makeFixture, fixturePose, reshapeFixture, turnPatch, fixtureName,
} from '../scripts/fixtures.js';
import { itemBounds, cellCorners } from '../scripts/geometry.js';
import { pickStack, hitsItem } from '../scripts/hittest.js';
import { computeLight } from '../scripts/lighting.js';
import { setWall } from '../scripts/walls.js';
import {
  makeHistory, pushAction, undo, redo, createAction, removeAction, moveAction, positionsOf,
  fixtureAction, restackItem, applyAction,
} from '../scripts/undo.js';
import { TOOL_KEYS, toolFor } from '../scripts/keymap.js';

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

const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
const SQ = { size: 50, type: 'square' };
const ISO = { size: 50, type: 'iso' };

function fresh(type = 'square') {
  state.grid = { show: true, size: 50, ink: '', weight: 1, type };
  state.cam = { x: 0, y: 0, z: 1 };
  state.playerView = false;
  state.layers = makeDefaultLayers();
  state.light = DEFAULT_LIGHT();
  state.items = [];
  state.chars = [];
}

const middle = (cx, cy) => {
  const c = cellCorners(cx, cy);
  return { x: c.reduce((s, p) => s + p[0], 0) / 4, y: c.reduce((s, p) => s + p[1], 0) / 4 };
};

/* ==== 1. The palette and what a fixture is ==== */
{
  const types = FIXTURES.map(f => f.type);
  is(types, ['torch', 'lamp', 'chest', 'table', 'barrel', 'crate', 'pillar', 'statue', 'trapdoor', 'arch', 'bed', 'bookshelf'],
    'twelve objects on the palette');
  is(new Set(types).size, types.length, 'every type once');
  is(FIXTURES.filter(f => f.light).map(f => f.type), ['torch', 'lamp'], 'only torches and lamps give light');
  is(FIXTURES.filter(f => f.tall).map(f => f.type), ['torch', 'pillar', 'statue', 'bookshelf'],
    'tall on iso: a torch on its stand, pillars, statues, bookshelves (B19 ruling)');
  ok(FIXTURES.every(f => f.label && f.w >= 1 && f.h >= 1 && f.height >= 0), 'every type has a label, a footprint and a height');
  is(fixtureSpec('trapdoor').height, 0, 'a trapdoor is flat');
  is(fixtureSpec('nope'), null, 'an unknown type has no spec');

  is(layerTypeFor('fixture'), 'draw', 'a fixture is in the Fixtures group');
  is(groupOf({ kind: 'fixture', fixture: 'chest' }), 'draw', 'groupOf agrees');
  is(layerForKind('fixture').id, 'g-fixtures', 'a new one lands on the Fixtures group');
  ok(isFixture({ kind: 'fixture' }) && !isFixture({ kind: 'lamp' }), 'isFixture is the new kind only');
  ok(fixtureLike({ kind: 'lamp' }) && fixtureLike({ kind: 'fixture' }) && !fixtureLike({ kind: 'token' }), 'fixtureLike takes old lamps too');

  is(fixtureShape({ kind: 'lamp', x: 5, y: 5 }), { type: 'lamp', w: 1, h: 1, rot: 0 }, 'an old lamp item reads as a 1 by 1 lamp');
  is(fixtureShape({ kind: 'fixture', fixture: 'table' }), { type: 'table', w: 2, h: 1, rot: 0 }, 'missing size: the type\'s own');
  is(fixtureShape({ kind: 'fixture', fixture: 'table', w: 9, h: -3, rot: 45 }), { type: 'table', w: 6, h: 1, rot: 0 },
    'size held to 1..6 cells, a turn to quarter turns');
  is(fixtureShape({ kind: 'fixture', fixture: 'gazebo', w: 2, h: 2 }).type, 'gazebo', 'an unknown type keeps its name');
  is(footprintSize({ kind: 'fixture', fixture: 'table', w: 2, h: 1, rot: 90 }), { fw: 1, fh: 2 }, 'a quarter turn swaps the footprint');
  is(footprintSize({ kind: 'fixture', fixture: 'table', w: 2, h: 1, rot: 180 }), { fw: 2, fh: 1 }, 'a half turn does not');

  ok(givesLight({ kind: 'lamp' }), 'an old lamp gives light');
  ok(givesLight({ kind: 'fixture', fixture: 'torch' }) && givesLight({ kind: 'fixture', fixture: 'lamp' }), 'torch and lamp fixtures give light');
  ok(!givesLight({ kind: 'fixture', fixture: 'chest' }), 'a chest does not');
  ok(affectsLight({ kind: 'token' }) && affectsLight({ kind: 'fixture', fixture: 'torch' }) && !affectsLight({ kind: 'fixture', fixture: 'crate' }),
    'what the light is worked out from: tokens and light-giving objects');
  is([fixtureName({ kind: 'fixture', fixture: 'chest' }), fixtureName({ kind: 'fixture', fixture: 'arch' })], ['a chest', 'an arch'], 'names for a toast');

  is(TOOL_KEYS.l, 'place', 'L picks the Place tool');
  is(toolFor('l'), 'place', 'and the handler agrees');
}

/* ==== 2. Cell space, snapping and footprints ==== */
{
  for (const grid of [SQ, ISO]) {
    const t = grid.type;
    for (const [u, v] of [[0, 0], [3, -2], [2.5, 1.5]]) {
      const p = fromCell(u, v, grid), c = toCell(p.x, p.y, grid);
      ok(near(c.u, u) && near(c.v, v), `${t}: cell space round trip at ${u},${v}`);
    }
  }
  is(fromCell(0, 0, SQ), { x: 25, y: 25 }, 'square: cell 0,0 middle');
  is(fromCell(1, 0, ISO), { x: 25, y: 12.5 }, 'iso: cell 1,0 middle (isoCenter)');

  is(snapFixture(60, 70, 1, 1, SQ), { x: 75, y: 75 }, 'square 1 by 1: the middle of the cell clicked');
  is(snapFixture(60, 70, 2, 1, SQ), { x: 50, y: 75 }, 'square 2 by 1: on the cell edge across, a cell middle down');
  is(snapFixture(60, 70, 2, 2, SQ), { x: 50, y: 50 }, 'square 2 by 2: on a grid corner');
  const isoOne = snapFixture(26, 14, 1, 1, ISO);
  is(isoOne, fromCell(1, 0, ISO), 'iso 1 by 1: the middle of the diamond clicked');
  const isoTwo = snapFixture(26, 14, 2, 1, ISO);
  const c2 = toCell(isoTwo.x, isoTwo.y, ISO);
  ok(near(c2.u % 1, .5) && near(c2.v, 0), 'iso 2 by 1: half a cell along u, a cell middle along v');

  const table = { kind: 'fixture', fixture: 'table', x: 50, y: 75, w: 2, h: 1, rot: 0 };
  is(footprintRect(table, SQ), { u0: -.5, v0: .5, u1: 1.5, v1: 1.5 }, 'square: the table covers cells 0..1 across, row 1');
  is(footprintCorners(table, SQ), [{ x: 0, y: 50 }, { x: 100, y: 50 }, { x: 100, y: 100 }, { x: 0, y: 100 }], 'square: its corners in the world');
  is(fixtureBounds(table, SQ), { x: 0, y: 50, w: 100, h: 50 }, 'square: its box is the footprint');
  is(standHeight(table, SQ), 0, 'nothing stands up on a square map');

  const pillar = { kind: 'fixture', fixture: 'pillar', ...fromCell(2, 2, ISO), w: 1, h: 1, rot: 0 };
  const H = standHeight(pillar, ISO);
  is(H, 1.35 * 50, 'iso: a pillar stands 1.35 cells high');
  const b = fixtureBounds(pillar, ISO);
  const foot = footprintCorners(pillar, ISO);
  ok(near(b.y, Math.min(...foot.map(p => p.y)) - H) && near(b.y + b.h, Math.max(...foot.map(p => p.y))),
    'iso: its box reaches from the floor diamond up to its top');
  is(standHeight({ kind: 'fixture', fixture: 'trapdoor' }, ISO), 0, 'iso: a trapdoor is still flat');

  state.grid = { show: true, size: 50, type: 'square' };
  is(itemBounds(table), fixtureBounds(table, SQ), 'itemBounds asks fixtures.js');
  is(itemBounds({ kind: 'lamp', x: 25, y: 25 }), { x: 0, y: 0, w: 50, h: 50 }, 'an old lamp has a box: its cell');
}

/* ==== 3. Picking ==== */
{
  // Square: the footprint, nothing above it.
  const table = { kind: 'fixture', fixture: 'table', x: 50, y: 75, w: 2, h: 1, rot: 0 };
  ok(fixtureHit(table, 5, 55, SQ) && fixtureHit(table, 95, 95, SQ), 'square: a click anywhere on the table finds it');
  ok(!fixtureHit(table, 105, 75, SQ) && !fixtureHit(table, 50, 45, SQ), 'square: just off it does not');
  const turned = { ...table, rot: 90, x: 25, y: 100 };
  ok(fixtureHit(turned, 25, 55, SQ) && fixtureHit(turned, 25, 145, SQ) && !fixtureHit(turned, 60, 100, SQ),
    'square: turned, it covers two cells down and one across');

  // Iso: the diamond, and the column above a tall thing.
  const at = fromCell(4, 4, ISO);
  const pillar = { kind: 'fixture', fixture: 'pillar', ...at, w: 1, h: 1, rot: 0 };
  const trap = { kind: 'fixture', fixture: 'trapdoor', ...at, w: 1, h: 1, rot: 0 };
  ok(fixtureHit(pillar, at.x, at.y, ISO) && fixtureHit(trap, at.x, at.y, ISO), 'iso: both are hit on their diamond');
  ok(fixtureHit(pillar, at.x, at.y - 50, ISO), 'iso: a click on the pillar\'s shaft, a cell up the screen, finds it');
  ok(!fixtureHit(trap, at.x, at.y - 50, ISO), 'iso: the same spot above a flat trapdoor does not');
  ok(!fixtureHit(pillar, at.x, at.y - 50 * 1.35 - 20, ISO), 'iso: above the top of the pillar does not');
  ok(!fixtureHit(pillar, at.x + 40, at.y - 30, ISO), 'iso: beside the shaft does not');

  fresh('square');
  const map = { id: 'm', kind: 'image', layerId: 'g-room', src: 'local', key: 'k', w: 400, h: 400, x: 0, y: 0, scale: 1 };
  const chest = makeFixture('chest', 120, 120, state.grid, 'c', 'g-fixtures');
  const tok = { id: 't', kind: 'token', layerId: 'g-tokens', x: 125, y: 125, size: 1 };
  state.items = [tok, chest, map];
  is(pickStack(125, 125).map(i => i.id), ['t', 'c', 'm'], 'a token over a chest over the map: token, chest, map');
  ok(hitsItem(chest, 101, 101), 'hitsItem finds the chest across its cell');
  chest.locked = true;
  is(pickStack(125, 125).map(i => i.id), ['t', 'm'], 'a locked chest is passed over by the hand');
  delete chest.locked;
  chest.narrator = true; state.playerView = true;
  is(pickStack(125, 125).map(i => i.id), ['t', 'm'], 'a Narrator-only chest is not there in Player view');
  state.playerView = false; delete chest.narrator;
  state.layers[1].visible = false;
  is(pickStack(125, 125).map(i => i.id), ['t', 'm'], 'hidden Fixtures: the chest is not there');
  state.layers[1].visible = true;
}

/* ==== 4. Making, turning, resizing ==== */
{
  const it = makeFixture('table', 60, 70, SQ, 'f1', 'g-fixtures');
  is(it, { id: 'f1', layerId: 'g-fixtures', kind: 'fixture', fixture: 'table', x: 50, y: 75, w: 2, h: 1, rot: 0 },
    'a table dropped at 60,70: lined up, its own size, not turned');
  is(makeFixture('nope', 10, 10, SQ, 'f2', 'g').fixture, 'torch', 'an unknown type falls back to the first on the palette');

  const before = fixturePose(it);
  ok(reshapeFixture(it, turnPatch(it), SQ), 'a quarter turn changes it');
  is([it.rot, footprintSize(it)], [90, { fw: 1, fh: 2 }], 'turned: one across, two down');
  is([it.x, it.y], [75, 100], 'and lined up again with the cells round where it was');
  const act = fixtureAction(before, it);
  is(act?.type, 'fixture', 'the turn is one undo');
  is(fixtureAction(fixturePose(it), it), null, 'nothing changed, nothing recorded');

  const items = [it];
  applyAction(act, items, true);
  is(fixturePose(it), before, 'undo puts it back as it was');
  applyAction(act, items, false);
  is(it.rot, 90, 'redo turns it again');

  ok(!reshapeFixture(it, { w: it.w }, SQ), 'the same size is no change');
  ok(reshapeFixture(it, { w: 3 }, SQ), 'three cells across');
  is(footprintSize(it), { fw: 1, fh: 3 }, 'turned, three across reads three down');
  ok(!reshapeFixture({ kind: 'lamp', x: 0, y: 0 }, { w: 2 }, SQ), 'an old lamp item is not resized');
  for (let k = 0; k < 4; k++) reshapeFixture(it, turnPatch(it), SQ);
  is(it.rot, 90, 'four quarter turns come back round');
}

/* ==== 5. Undo: placed, moved, taken off, restacked ==== */
{
  fresh('square');
  const h = makeHistory();
  const torch = makeFixture('torch', 125, 125, state.grid, 'tch', 'g-fixtures');
  state.items.push(torch);
  pushAction(h, createAction(state.items, [torch]));
  let r = undo(h, state.items);
  is([state.items.length, r.light, r.removed], [0, true, ['tch']], 'undo a placed torch: gone, and the light is worked out again');
  r = redo(h, state.items);
  is([state.items.length, r.light], [1, true], 'redo: back');

  const t2 = state.items[0];
  const pos = positionsOf([t2]);
  t2.x += 50;
  pushAction(h, moveAction(pos, state.items));
  r = undo(h, state.items);
  is([state.items[0].x, r.light], [125, true], 'undo a torch move: back, and the light follows');

  const crate = makeFixture('crate', 25, 25, state.grid, 'cr', 'g-fixtures');
  state.items.push(crate);
  pushAction(h, removeAction(state.items, [crate]));
  state.items = state.items.filter(i => i !== crate);
  r = undo(h, state.items);
  is([state.items.map(i => i.id), r.light], [['tch', 'cr'], false], 'undo taking a crate off: back, no light to work out');

  const line = { id: 'ln', kind: 'line', layerId: 'g-fixtures', x: 0, y: 0, x2: 10, y2: 10 };
  state.items.push(line);
  const ord = restackItem(state.items, state.items[1], 'front');
  is(state.items.map(i => i.id), ['tch', 'ln', 'cr'], 'To front puts the crate over the line, in the Fixtures group');
  ok(ord?.type === 'order', 'and is one undo');
}

/* ==== 6. Lamps and torches light; Narrator-only ones do not ==== */
for (const type of ['square', 'iso']) {
  fresh(type);
  state.light.mode = 'sight';
  setWall(state.light, '50,50,e', true);   // something to be dark with
  const eye = { id: 'e', kind: 'token', layerId: 'g-tokens', ...middle(0, 0), size: 1 };
  const torch = makeFixture('torch', middle(12, 0).x, middle(12, 0).y, state.grid, 'tch', 'g-fixtures');
  state.items = [eye, torch];
  computeLight();
  ok(computed.litCells.has('12,0') && computed.litCells.has('14,0'), `${type}: a torch 12 cells off lights its spot, seen past 30 ft`);
  ok(!computed.litCells.has('19,0'), `${type}: and no further than 30 ft from it`);
  torch.narrator = true; computeLight();
  ok(!computed.litCells.has('12,0'), `${type}: a Narrator-only torch lights nothing`);
  delete torch.narrator;
  const chest = makeFixture('chest', middle(12, 0).x, middle(12, 0).y, state.grid, 'ch', 'g-fixtures');
  state.items = [eye, chest];
  computeLight();
  ok(!computed.litCells.has('12,0'), `${type}: a chest gives no light`);
  state.items = [eye, { id: 'old', kind: 'lamp', layerId: 'g-fixtures', ...middle(12, 0) }];
  computeLight();
  ok(computed.litCells.has('12,0'), `${type}: an old lamp item still lights`);
  state.layers[1].visible = false; computeLight();
  ok(!computed.litCells.has('12,0'), `${type}: hidden Fixtures: lamps light nothing, as a hidden group did before`);
}

/* ==== 7. The pictures: every type, both grids, both themes ==== */
{
  const calls = [];
  const grad = { addColorStop: (o, c) => calls.push(['stop', c]) };
  const ctx = new Proxy({}, {
    get(t, k) {
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => grad;
      if (k in t) return t[k];
      return (...a) => { calls.push([k, ...a]); };
    },
    set(t, k, v) { t[k] = v; calls.push(['set', k, v]); return true; },
  });
  ctx.globalAlpha = 1;
  ctx.roundRect = undefined;   // the fallback path, as an older browser takes it

  globalThis.document = { documentElement: { dataset: {} }, getElementById: () => null };
  const { mapPalette, applyTheme } = await import('../scripts/theme.js');
  const { drawFixture, drawFixtureIcon } = await import('../scripts/fixtureart.js');

  for (const theme of ['dark', 'light']) {
    applyTheme(theme);
    const P = mapPalette();
    const used = new Set();
    const watched = new Proxy(P, { get(t, k) { used.add(k); return t[k]; } });
    for (const iso of [false, true]) {
      for (const f of FIXTURES) {
        for (const rot of [0, 90, 180, 270]) {
          const it = { kind: 'fixture', fixture: f.type, w: f.w, h: f.h, rot };
          let threw = null;
          try { drawFixture(ctx, it, { sx: 100, sy: 100, cell: 40, iso, P: watched, mark: rot ? P.narrator : null }); }
          catch (e) { threw = e; }
          if (threw) fails.push(`${theme} ${iso ? 'iso' : 'square'} ${f.type} ${rot}: ${threw.message}`), fail++;
          else pass++;
        }
      }
      try { drawFixture(ctx, { kind: 'lamp', x: 0, y: 0 }, { sx: 0, sy: 0, cell: 40, iso, P: watched }); pass++; }
      catch (e) { fail++; fails.push(`old lamp: ${e.message}`); }
      try { drawFixture(ctx, { kind: 'fixture', fixture: 'gazebo' }, { sx: 0, sy: 0, cell: 40, iso, P: watched }); pass++; }
      catch (e) { fail++; fails.push(`unknown type: ${e.message}`); }
    }
    const missing = [...used].filter(k => typeof k === 'string' && P[k] === undefined);
    is(missing, [], `${theme}: every palette colour the pictures use is in mapPalette()`);
    ok([...used].some(k => String(k).startsWith('fix')), `${theme}: the pictures do take their colours from the palette`);
    const stops = calls.filter(c => c[0] === 'stop').map(c => c[1]);
    ok(stops.every(c => typeof c === 'string' && c.length), `${theme}: every gradient stop is a colour`);
    calls.length = 0;

    const fakeCanvas = { width: 0, height: 0, getContext: () => ctx };
    drawFixtureIcon(fakeCanvas, 'bookshelf', P, 30);
    ok(fakeCanvas.width === 30 && calls.length > 0, `${theme}: a palette button's picture is drawn`);
  }
}

console.log(`\n  b18-fixtures: ${pass} passed, ${fail} failed`);
if (fail) {
  for (const f of fails) console.log('  FAIL ' + f);
  process.exit(1);
}
process.exit(0);
