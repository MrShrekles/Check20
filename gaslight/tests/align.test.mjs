/* Align to grid: solving a battlemap's scale and position from two corners of
 * its own grid, on square and isometric scenes. And the isometric grid's
 * lines, which were drawn half a diamond away from the cells they outline.
 *
 *   node tests/align.test.mjs
 *
 * The maps here are made up: an image whose own grid has a known cell size and
 * a known origin, dropped on the table at some arbitrary scale and position.
 * The clicks are where that image's corners are drawn, which is exactly what a
 * narrator clicking on the art produces. After solving, EVERY corner of the
 * image's grid — not only the two that were clicked — has to sit on a corner
 * of the table's. */

import { state } from '../scripts/state.js';
import {
  backdropRect, alignBackdrop, nearestCorner, cellStep, guessCells,
  cellCorners, isoCellOf, isoCenter, isoLineRange,
} from '../scripts/geometry.js';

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

const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

/* Where a point of the image's own pixels is drawn in the world. */
const toWorld = (im, u, v) => ({ x: im.x + u * im.scale, y: im.y + v * im.scale });

/* Is this world point on a corner of the table's grid? */
function onCorner(p, grid, eps = 1e-6) {
  const c = nearestCorner(p.x, p.y, grid);
  return near(c.x, p.x, eps) && near(c.y, p.y, eps);
}

/* ---- the step, and the corners ---- */
{
  is(cellStep({ size: 50, type: 'square' }), { w: 50, h: 50 }, 'a square step is g both ways');
  is(cellStep({ size: 60, type: 'iso' }), { w: 60, h: 30 }, 'a diamond is g wide and g/2 tall');
  is(cellStep({ size: 50 }), { w: 50, h: 50 }, 'no type is a square grid');

  const sq = { size: 50, type: 'square' };
  is(nearestCorner(24, 26, sq), { x: 0, y: 50 }, 'a square corner is a line crossing');
  is(nearestCorner(-26, 74, sq), { x: -50, y: 50 }, 'including on the negative side');

  /* On a diamond lattice the corners are the four points of every cell. Every
     one of them, for 49 cells, has to come back as itself — and the centre of
     a cell must never be mistaken for a corner. */
  const iso = { size: 100, type: 'iso' };
  state.grid = { show: true, size: 100, ink: '', weight: 1, type: 'iso' };
  let corners = 0, centres = 0;
  for (let c = -3; c <= 3; c++) {
    for (let r = -3; r <= 3; r++) {
      for (const [x, y] of cellCorners(c, r)) {
        const p = nearestCorner(x, y, iso);
        if (near(p.x, x) && near(p.y, y)) corners++;
      }
      const m = isoCenter(c, r);
      if (!onCorner(m, iso)) centres++;
    }
  }
  is(corners, 49 * 4, 'every diamond corner is a corner');
  is(centres, 49, 'and no diamond centre is one');
  is(nearestCorner(3, -22, iso), { x: 0, y: -25 }, 'a point near the top of cell 0,0 finds it');
}

/* ---- the drawn isometric grid runs along the cells' edges ----

   The lines used to sit at whole multiples of g/2, which runs them through
   the middle of every diamond the snapping, the rooms and the light use. A
   token snapped to where two drawn lines crossed. Every edge of every cell has
   to lie on one of the lines the grid draws. */
{
  state.grid = { show: true, size: 100, ink: '', weight: 1, type: 'iso' };
  const r = isoLineRange(-400, -400, 400, 400);
  const down = [], up = [];
  for (let i = r.downFrom; i <= r.downTo; i++) down.push(i * r.step + r.offset);
  for (let i = r.upFrom; i <= r.upTo; i++) up.push(i * r.step + r.offset);
  const has = (list, k) => list.some(v => near(v, k));

  let edges = 0, total = 0;
  for (let c = -2; c <= 2; c++) {
    for (let rr = -2; rr <= 2; rr++) {
      const k = cellCorners(c, rr);
      for (let i = 0; i < 4; i++) {
        const [ax, ay] = k[i], [bx, by] = k[(i + 1) % 4];
        total++;
        // Slope +1/2 is the "down" family y = x/2 + k; −1/2 the "up" one.
        const slope = (by - ay) / (bx - ax);
        if (near(slope, .5) && has(down, ay - ax / 2) && near(by - bx / 2, ay - ax / 2)) edges++;
        else if (near(slope, -.5) && has(up, ay + ax / 2) && near(by + bx / 2, ay + ax / 2)) edges++;
      }
    }
  }
  is(edges, total, 'every edge of every diamond is on a drawn line');

  // And no line runs through a cell's middle.
  const m = isoCenter(1, 0);
  ok(!has(down, m.y - m.x / 2) && !has(up, m.y + m.x / 2), 'no drawn line crosses a diamond centre');
  is(isoCellOf(m.x, m.y), { cx: 1, cy: 0 }, 'the centre is still its own cell');
}

/* ---- square: two corners and two counts ---- */
{
  const grid = { size: 50, type: 'square' };
  state.grid = { show: true, size: 50, ink: '', weight: 1, type: 'square' };

  /* An image 1400×1000 whose own grid is 70px cells starting 13px in and 22px
     down, dropped at a scale and place that line up with nothing. */
  const cell = 70, ou = 13, ov = 22;
  const im = { src: 'local', key: 'k', w: 1400, h: 1000, x: 137.3, y: -41.9, scale: .8123 };
  const corner = (i, j) => toWorld(im, ou + i * cell, ov + j * cell);

  // Opposite corners of a room 12 across and 8 down.
  const a = corner(2, 3), b = corner(14, 11);
  const res = alignBackdrop(im, a, b, 12, 8, grid);
  ok(res, 'a room of 12 by 8 solves');
  ok(near(res.image.scale, 50 / 70), `one of its cells becomes one of ours (${res.image.scale})`);
  ok(near(res.error, 0), 'and the counts agree with the clicks');

  let all = 0, n = 0;
  for (let i = 0; i < 19; i++) {
    for (let j = 0; j < 14; j++) {
      n++;
      if (onCorner(toWorld(res.image, ou + i * cell, ov + j * cell), grid, 1e-6)) all++;
    }
  }
  is(all, n, 'every corner of the map\'s grid is now on a corner of ours');

  // Nothing about the map but its place changes.
  is([res.image.src, res.image.key, res.image.w, res.image.h], ['local', 'k', 1400, 1000],
    'the source and size of the map are untouched');

  /* It moves as little as it can: the first click goes to the table corner
     nearest where it already was. */
  const t = toWorld(res.image, ou + 2 * cell, ov + 3 * cell);
  const want = nearestCorner(a.x, a.y, grid);
  ok(near(t.x, want.x) && near(t.y, want.y), 'the first corner lands on the corner nearest it');

  // The clicks can come in either order, and from right to left.
  const back = alignBackdrop(im, b, a, 12, 8, grid);
  ok(near(back.image.scale, res.image.scale), 'clicking the far corner first gives the same scale');
  ok(onCorner(toWorld(back.image, ou, ov), grid), 'and still lands the grid on ours');
  const diag = alignBackdrop(im, corner(14, 3), corner(2, 11), 12, 8, grid);
  ok(near(diag.image.scale, 50 / 70), 'the other diagonal works too');

  // Two corners of one row: N across, none down.
  const row = alignBackdrop(im, corner(1, 5), corner(17, 5), 16, 0, grid);
  ok(near(row.image.scale, 50 / 70), 'two corners of one row');
  ok(onCorner(toWorld(row.image, ou + 9 * cell, ov + 9 * cell), grid), 'and the rest follows');
  // One column: none across, M down.
  const col = alignBackdrop(im, corner(4, 0), corner(4, 13), 0, 13, grid);
  ok(near(col.image.scale, 50 / 70), 'two corners of one column');

  // Negative counts are distances, not directions.
  ok(near(alignBackdrop(im, a, b, -12, -8, grid).image.scale, 50 / 70), 'a minus sign is ignored');
  // A map already aligned stays exactly where it is.
  const again = alignBackdrop(res.image, toWorld(res.image, ou + 2 * cell, ov + 3 * cell),
    toWorld(res.image, ou + 14 * cell, ov + 11 * cell), 12, 8, grid);
  ok(near(again.image.x, res.image.x) && near(again.image.y, res.image.y)
    && near(again.image.scale, res.image.scale), 'aligning an aligned map changes nothing');

  /* A slightly unsteady hand: clicks a couple of pixels off. The answer is
     close rather than exact, and the error says roughly how far. */
  const shaky = alignBackdrop(im, { x: a.x + 1.5, y: a.y - 1 }, { x: b.x - 1, y: b.y + 2 }, 12, 8, grid);
  ok(Math.abs(shaky.image.scale - 50 / 70) < .01, 'a pixel or two off still lands within a percent');
  ok(onCorner(toWorld(shaky.image, ou + 8 * cell, ov + 7 * cell), grid, 2.5),
    'and the middle of the map within a couple of pixels');

  /* Counts that disagree with the clicks: a row of 16 called 16 across and 4
     down. One scale cannot honour both, so it compromises and says so. */
  const odd = alignBackdrop(im, corner(1, 5), corner(17, 5), 16, 4, grid);
  ok(odd && odd.error > .5, `counts that do not fit the clicks are reported (${odd?.error})`);

  // What cannot be solved is refused rather than guessed.
  is(alignBackdrop(im, a, a, 3, 3, grid), null, 'two clicks on the same spot');
  is(alignBackdrop(im, a, b, 0, 0, grid), null, 'no cells between them');
  is(alignBackdrop(im, a, b, 'x', 2, grid), null, 'a count that is not a number');
  is(alignBackdrop(null, a, b, 12, 8, grid), null, 'no map');
  is(alignBackdrop(im, a, { x: NaN, y: 0 }, 12, 8, grid), null, 'a click that is not a point');
  is(alignBackdrop(im, a, { x: a.x + .001, y: a.y }, 4000, 0, grid), null,
    'a scale far past anything a map uses');

  // The aspect is never touched: one scale for both sides.
  const r0 = backdropRect(im), r1 = backdropRect(res.image);
  ok(near(r0.w / r0.h, r1.w / r1.h), 'the map keeps its shape');

  // The guess at the counts comes from where the clicks are now.
  is(guessCells({ x: 0, y: 0 }, { x: 610, y: -390 }, grid), { across: 12, down: 8 },
    'a guess rounds to whole cells');
}

/* ---- isometric ----

   The table's diamonds are g wide and g/2 tall. Across counts diamond widths,
   down counts diamond heights. An image of 2:1 diamonds 120px wide, whose top
   corner sits at (400, 30) in its own pixels. */
{
  const grid = { size: 100, type: 'iso' };
  state.grid = { show: true, size: 100, ink: '', weight: 1, type: 'iso' };
  const cw = 120, ou = 400, ov = 30;
  const im = { src: 'room', mapId: 'm', w: 900, h: 600, x: -77.7, y: 41.2, scale: 1.37 };
  // The image's own corner lattice: i steps down-right along an edge, j down-left.
  const corner = (i, j) => toWorld(im, ou + (i - j) * cw / 2, ov + (i + j) * cw / 4);

  /* The left and right corners of a strip of diamonds: corner(0,5) is the
     left point of one, corner(5,0) the right point five widths over... and
     both on the same level. */
  const L = corner(0, 5), R = corner(5, 0);
  ok(near(L.y, R.y), 'the two corners are level');
  const res = alignBackdrop(im, L, R, 5, 0, grid);
  ok(res, 'five diamonds across solves');
  ok(near(res.image.scale, 100 / 120), `one diamond of the art becomes one of ours (${res.image?.scale})`);

  let all = 0, n = 0;
  for (let i = -2; i < 9; i++) {
    for (let j = -2; j < 9; j++) {
      n++;
      if (onCorner(toWorld(res.image, ou + (i - j) * cw / 2, ov + (i + j) * cw / 4), grid)) all++;
    }
  }
  is(all, n, 'every corner of the art\'s diamonds is on a corner of ours');

  /* So the middle of one of the art's diamonds is the middle of one of the
     table's — which is where a token snaps. */
  const mid = toWorld(res.image, ou, ov + cw / 4);          // centre of the art's first diamond
  const cell = isoCellOf(mid.x, mid.y);
  const c = isoCenter(cell.cx, cell.cy);
  ok(near(c.x, mid.x) && near(c.y, mid.y), 'the art\'s diamond centre is a table diamond centre');

  // Top and bottom of a column: none across, some down.
  const top = corner(0, 0), bottom = corner(4, 4);
  ok(near(top.x, bottom.x), 'the two corners are one above the other');
  const col = alignBackdrop(im, top, bottom, 0, 4, grid);
  ok(near(col.image.scale, 100 / 120), 'four diamond heights down solves the same');

  /* Any two corners, given the steps between them in widths and heights.
     Five steps down one edge and three down the other is one width across
     and four heights down. */
  const any = alignBackdrop(im, corner(1, 0), corner(6, 3), 1, 4, grid);
  ok(near(any.image.scale, 100 / 120), 'one width across and four heights down');
  ok(near(any.error, 0), 'and the counts agree');
  // One step along an edge is half of each.
  const half = alignBackdrop(im, corner(2, 2), corner(9, 2), 3.5, 3.5, grid);
  ok(near(half.image.scale, 100 / 120), 'seven steps along an edge is three and a half of each');
  ok(onCorner(toWorld(half.image, ou, ov), grid), 'and lands the art on the lattice');

  /* Art drawn at a true isometric 30 degrees is not 2:1. One scale cannot
     match both directions, so it compromises and the error says so. */
  const tall = (i, j) => toWorld(im, ou + (i - j) * cw / 2, ov + (i + j) * cw * .2887);
  const t = alignBackdrop(im, tall(0, 0), tall(6, 6), 0, 6, grid);
  ok(t && near(t.error, 0), 'a column alone fits, since it measures only one way');
  const t2 = alignBackdrop(im, tall(0, 0), tall(8, 2), 3, 5, grid);
  ok(t2 && t2.error > .1, `but both ways at once does not, and says so (${t2?.error})`);

  is(guessCells({ x: 0, y: 0 }, { x: 260, y: 130 }, grid), { across: 2.5, down: 2.5 },
    'an isometric guess allows half cells');
}

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
