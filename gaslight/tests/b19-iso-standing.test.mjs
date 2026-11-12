/* B19, Standing objects on isometric maps: tall things stand up and hide
 * tokens behind them.
 *
 *   node tests/b19-iso-standing.test.mjs
 *
 * depth.js is pure: what stands up, the painter's order, and the order a
 * click finds things in. hittest.js reaches no DOM, so the click is checked
 * on the real pickStack with a pillar between two tokens.
 */

import { state, makeDefaultLayers, DEFAULT_LIGHT } from '../scripts/state.js';
import {
  TALL_KINDS, canStand, TALL_DRAWING, standsUp, groundPoint, depthOrder, paintOrder, pickOrder,
} from '../scripts/depth.js';
import { fromCell, makeFixture, FIXTURES } from '../scripts/fixtures.js';
import { itemBounds } from '../scripts/geometry.js';
import { pickStack, hitsItem, hitsTall } from '../scripts/hittest.js';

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

const ids = list => list.map(x => (x.it || x).id);

function fresh(type) {
  state.grid = { show: true, size: 50, ink: '', weight: 1, type };
  state.cam = { x: 0, y: 0, z: 1 };
  state.playerView = false;
  state.layers = makeDefaultLayers();
  state.light = DEFAULT_LIGHT();
  state.items = [];
  state.chars = [];
}

const tok = (id, at) => ({ id, kind: 'token', layerId: 'g-tokens', ...at, size: 1 });
const fix = (id, type, at) => makeFixture(type, at.x, at.y, state.grid, id, 'g-fixtures');

/* ==== 1. What stands up ==== */
{
  is([...TALL_KINDS].sort(), ['ellipse', 'line', 'shape', 'stroke'], 'rects, ellipses, lines and strokes may be marked');
  ok(canStand({ kind: 'shape' }) && !canStand({ kind: 'text' }) && !canStand({ kind: 'image' }) && !canStand({ kind: 'token' }),
    'not labels, images or tokens');
  ok(TALL_DRAWING > 0, 'a marked drawing has a height');

  const iso = true;
  for (const f of FIXTURES) {
    is(standsUp({ kind: 'fixture', fixture: f.type }, iso), !!f.tall, `iso: ${f.type} ${f.tall ? 'stands up' : 'stays flat'}`);
    ok(!standsUp({ kind: 'fixture', fixture: f.type }, false), `square: ${f.type} never stands up`);
  }
  ok(!standsUp({ kind: 'lamp', x: 0, y: 0 }, iso), 'an old lamp item stays flat');
  ok(standsUp({ kind: 'shape', tall: true }, iso), 'a rect marked Stands up stands up on iso');
  ok(!standsUp({ kind: 'shape', tall: true }, false), 'but not on a square map');
  ok(!standsUp({ kind: 'shape' }, iso), 'unmarked, it is flat');
  ok(!standsUp({ kind: 'text', tall: true }, iso), 'a label cannot stand up, even with the flag');
  ok(!standsUp({ kind: 'shape', tall: 'yes' }, iso), 'only a real true counts');
}

/* ==== 2. The painter's order ==== */
{
  fresh('iso');
  const behind = tok('behind', fromCell(4, 4, state.grid));
  const pillar = fix('pillar', 'pillar', fromCell(5, 5, state.grid));
  const front = tok('front', fromCell(6, 6, state.grid));
  const left = tok('left', fromCell(6, 4, state.grid));    // the pillar's ground y, 50 to its right
  const right = tok('right', fromCell(4, 6, state.grid));  // the pillar's ground y, 50 to its left
  const list = [front, pillar, behind, right, left];
  is(ids(depthOrder(list, itemBounds)), ['behind', 'right', 'pillar', 'left', 'front'],
    'back to front by ground y, ties left first');

  const same = tok('same', fromCell(5, 5, state.grid));
  is(ids(depthOrder([same, pillar], itemBounds)), ['pillar', 'same'], 'at the very same spot a token goes after the object');
  const a = tok('a', fromCell(2, 2, state.grid)), b = tok('b', fromCell(2, 2, state.grid));
  is(ids(depthOrder([b, a], itemBounds, [a, b])), ['a', 'b'], 'two tokens on one spot keep the item order');

  is(groundPoint(behind, itemBounds), { x: behind.x, y: behind.y }, 'a token stands on its own point');
  const flying = { ...behind, id: 'fly', elev: 30 };
  is(groundPoint(flying, itemBounds), { x: behind.x, y: behind.y }, 'a flying token sorts by the ground under it');
  is(groundPoint(pillar, itemBounds), { x: pillar.x, y: pillar.y }, 'a fixture by the middle of its footprint, not of its tall box');
  const wall = { id: 'w', kind: 'shape', layerId: 'g-fixtures', x: 0, y: 100, w: 100, h: 20, tall: true };
  is(groundPoint(wall, itemBounds), { x: 50, y: 110 }, 'a drawing by the middle of its box');
}

/* ==== 3. What is painted, and when ==== */
{
  fresh('iso');
  const map = { id: 'map', kind: 'image', layerId: 'g-room', src: 'local', key: 'k', w: 400, h: 400, x: -200, y: 0, scale: 1 };
  const rug = { id: 'rug', kind: 'shape', layerId: 'g-fixtures', x: -40, y: 90, w: 80, h: 60 };
  const trap = fix('trap', 'trapdoor', fromCell(7, 7, state.grid));
  const behind = tok('behind', fromCell(4, 4, state.grid));
  const pillar = fix('pillar', 'pillar', fromCell(5, 5, state.grid));
  const front = tok('front', fromCell(6, 6, state.grid));
  const wall = { id: 'wall', kind: 'line', layerId: 'g-fixtures', ...fromCell(9, 9, state.grid), x2: 50, y2: 230, tall: true };
  state.items = [front, map, pillar, rug, behind, trap, wall];
  const L = state.layers;

  const isoOrder = paintOrder(state.items, L, { iso: true, boundsOf: itemBounds });
  is(ids(isoOrder), ['map', 'rug', 'trap', 'behind', 'pillar', 'front', 'wall'],
    'iso: the map, the flat fixtures (rug, trapdoor), then tokens and standing things back to front');
  is(isoOrder.map(r => r.layer.id), ['g-room', 'g-fixtures', 'g-fixtures', 'g-tokens', 'g-fixtures', 'g-tokens', 'g-fixtures'],
    'each keeps its own group');

  const sqOrder = paintOrder(state.items, L, { iso: false, boundsOf: itemBounds });
  is(ids(sqOrder), ['map', 'pillar', 'rug', 'trap', 'wall', 'front', 'behind'],
    'square: groups bottom to top in item order, exactly as before');

  wall.tall = false;
  is(ids(paintOrder(state.items, L, { iso: true, boundsOf: itemBounds })), ['map', 'rug', 'trap', 'wall', 'behind', 'pillar', 'front'],
    'iso: the wall unmarked goes back under the tokens');
  wall.tall = true;

  L[2].visible = false;
  is(ids(paintOrder(state.items, L, { iso: true, boundsOf: itemBounds })), ['map', 'rug', 'trap', 'pillar', 'wall'],
    'Tokens hidden: the tokens go, the pillar still stands');
  L[2].visible = true;
  L[1].visible = false;
  is(ids(paintOrder(state.items, L, { iso: true, boundsOf: itemBounds })), ['map', 'behind', 'front'],
    'Fixtures hidden: every fixture goes, standing or flat');
  L[1].visible = true;
  L[1].narrator = true;
  is(ids(paintOrder(state.items, L, { iso: true, playerView: true, boundsOf: itemBounds })), ['map', 'behind', 'front'],
    'a Narrator-only group is left out of Player view');
  L[1].narrator = false;
  is(paintOrder([], L, { iso: true }), [], 'nothing to paint, nothing painted');
}

/* ==== 4. The click matches what is on top ==== */
{
  fresh('iso');
  const g = state.grid;
  const behind = tok('behind', fromCell(4, 4, g));    // ground (0, 100)
  const pillar = fix('pillar', 'pillar', fromCell(5, 5, g));   // ground (0, 125), 67.5 high
  const front = tok('front', fromCell(6, 6, g));      // ground (0, 150)
  state.items = [behind, pillar, front];

  ok(hitsItem(behind, 0, 95) && hitsItem(pillar, 0, 95), 'at (0,95) the back token\'s disc and the pillar\'s shaft overlap');
  is(ids(pickStack(0, 95)), ['pillar', 'behind'], 'there the pillar, in front, takes the click');
  ok(hitsItem(front, 0, 130) && hitsItem(pillar, 0, 130), 'at (0,130) the front token\'s disc covers the pillar\'s foot');
  is(ids(pickStack(0, 130)), ['front', 'pillar'], 'there the token, in front, takes it');
  is(ids(pickStack(0, 75)), ['pillar', 'behind'], 'high on the shaft, over the back token\'s head: still the pillar');

  // Order in the item list does not matter, only where they stand.
  state.items = [front, pillar, behind];
  is(ids(pickStack(0, 95)), ['pillar', 'behind'], 'reordering the items changes nothing');

  // A flat fixture under a token: the token, as on a square map.
  const trap = fix('trap', 'trapdoor', fromCell(4, 4, g));
  state.items = [behind, trap];
  is(ids(pickStack(0, 100)), ['behind', 'trap'], 'a token on a trapdoor comes first');

  // A drawing marked Stands up behaves like the pillar.
  const block = { id: 'block', kind: 'shape', layerId: 'g-fixtures', x: -30, y: 110, w: 60, h: 20, tall: true };
  state.items = [behind, block];
  ok(hitsTall(block, 0, 90), 'the block is hit above its box, up to its height');
  ok(!hitsTall(block, 0, 110 - TALL_DRAWING * 50 - 5), 'and not above its top');
  is(ids(pickStack(0, 95)), ['block', 'behind'], 'a marked block in front takes the click over the token behind');
  block.tall = false;
  is(ids(pickStack(0, 95)), ['behind'], 'unmarked, it is a flat outline and the token is found');
  block.tall = true;

  const wall = { id: 'wall', kind: 'line', layerId: 'g-fixtures', x: -50, y: 120, x2: 50, y2: 120, tall: true };
  ok(hitsTall(wall, 0, 120 - 20), 'a standing line is hit on its face');
  ok(!hitsTall(wall, 0, 125), 'and not below its foot');
  const poly = { id: 'poly', kind: 'stroke', closed: true, layerId: 'g-fixtures', x: 0, y: 0,
    pts: [[0, 0], [40, 0], [40, 40], [0, 40]], tall: true };
  ok(hitsTall(poly, 20, 20 - TALL_DRAWING * 50), 'a standing polygon is hit on its lid');

  // Hidden or locked groups: unchanged rules.
  state.items = [behind, pillar];
  state.layers[1].locked = true;
  is(ids(pickStack(0, 95)), ['behind'], 'Fixtures locked: the hand passes the pillar and finds the token');
  state.layers[1].locked = false;
  state.layers[1].visible = false;
  is(ids(pickStack(0, 95)), ['behind'], 'Fixtures hidden: the pillar is not there');
  state.layers[1].visible = true;
}

/* ==== 5. Square maps are unchanged ==== */
{
  fresh('square');
  const t = tok('t', { x: 125, y: 125 });
  const block = { id: 'block', kind: 'shape', layerId: 'g-fixtures', x: 100, y: 100, w: 100, h: 100, tall: true };
  const pillar = fix('pillar', 'pillar', { x: 125, y: 175 });
  state.items = [t, block, pillar];
  is(ids(pickStack(125, 125)), ['t', 'block'], 'square: the token first, the marked shape is just a shape');
  is(ids(pickStack(125, 175)), ['pillar', 'block'], 'square: a pillar is a fixture like any other, drawn last first');
  ok(!hitsItem(block, 150, 80), 'square: nothing is hit above a shape, marked or not');
  is(ids(pickOrder([{ it: t, tier: 0, i: 0 }, { it: pillar, tier: 1, i: 2 }, { it: block, tier: 1, i: 1 }])), ['t', 'pillar', 'block'],
    'pickOrder with no iso: tier, then drawn last');
}

/* ==== 6. A standing drawing draws, in either theme ==== */
{
  const calls = [];
  const grad = { addColorStop: () => { } };
  const ctx = new Proxy({}, {
    get(t, k) {
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => grad;
      if (k in t) return t[k];
      return () => { calls.push(k); };
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  globalThis.document = { documentElement: { dataset: {} }, getElementById: () => null };
  const { mapPalette, applyTheme } = await import('../scripts/theme.js');
  const { drawTallDrawing } = await import('../scripts/fixtureart.js');
  const w2s = (x, y) => ({ x, y });
  const kinds = [
    { kind: 'shape', x: 0, y: 0, w: 50, h: 20 },
    { kind: 'ellipse', x: 0, y: 0, w: 50, h: 20 },
    { kind: 'line', x: 0, y: 0, x2: 50, y2: 25 },
    { kind: 'stroke', x: 0, y: 0, pts: [[0, 0], [30, 10], [10, 30]] },
    { kind: 'stroke', closed: true, x: 0, y: 0, pts: [[0, 0], [30, 10], [10, 30]] },
  ];
  for (const theme of ['dark', 'light']) {
    applyTheme(theme);
    const P = mapPalette();
    for (const it of kinds) {
      calls.length = 0;
      try {
        drawTallDrawing(ctx, { ...it, color: '#2f6f9f', tall: true }, { w2s, z: 1, H: 45, P, color: '#2f6f9f', mark: P.narrator });
        ok(calls.includes('fill') && calls.includes('stroke'), `${theme}: a standing ${it.closed ? 'polygon' : it.kind} is filled and outlined`);
      } catch (e) { fail++; fails.push(`${theme} ${it.kind}: ${e.message}`); }
    }
  }
}

console.log(`\n  b19-iso-standing: ${pass} passed, ${fail} failed`);
if (fail) {
  for (const f of fails) console.log('  FAIL ' + f);
  process.exit(1);
}
process.exit(0);
