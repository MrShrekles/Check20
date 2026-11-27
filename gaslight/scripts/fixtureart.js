/* The pictures of the fixtures (B18). Drawn vector glyphs in the map
   palette's colours (theme.js `mapPalette()`), so they follow the theme and
   stay sharp at any zoom.

   Two looks:

   - From above, on a square map: each glyph is drawn in the fixture's own
     cell units, centred on its middle and turned with it.
   - Standing, on an isometric map: the same top is lifted to the object's
     height on a box or a cylinder, so a chest is a chest and a pillar is a
     pillar. A flat thing (a trapdoor) is the top alone, laid on the diamonds.

   Everything here takes where to draw (`sx, sy`, the screen point of the
   fixture's middle on the floor) and how big a cell is on screen (`cell`), so
   the map and the palette's buttons draw with the same code. */

import { fixtureShape, fixtureSpec, FIXTURES } from './fixtures.js';

const TAU = Math.PI * 2;
const LW = .04;   // an outline, in cells

/* ---- small paths, in whatever units the context is in ---- */

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

function disc(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

function paint(ctx, fill, ink, lw = LW) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (ink) { ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.stroke(); }
}

function line(ctx, x0, y0, x1, y1, ink, lw) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw;
  ctx.stroke();
}

function glow(ctx, P, x, y, r) {
  const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, P.fixGlow);
  gr.addColorStop(1, P.fixGlowEdge);
  disc(ctx, x, y, r);
  ctx.fillStyle = gr;
  ctx.fill();
}

/* ---- from above ----

   Each takes the context already moved to the fixture's middle, turned, and
   scaled so 1 is a cell; `w` and `h` are its footprint before turning. */

const TOP = {
  torch(ctx, P) {
    glow(ctx, P, 0, 0, .5);
    disc(ctx, 0, 0, .17); paint(ctx, P.fixMetal, P.fixInk);
    ctx.beginPath();
    ctx.moveTo(0, -.3);
    ctx.quadraticCurveTo(.17, -.05, 0, .1);
    ctx.quadraticCurveTo(-.17, -.05, 0, -.3);
    paint(ctx, P.fixFlame, null);
    disc(ctx, 0, -.03, .055); paint(ctx, P.fixFlameCore, null);
  },
  lamp(ctx, P) {
    glow(ctx, P, 0, 0, .46);
    disc(ctx, 0, 0, .2); paint(ctx, P.fixMetal, P.fixInk);
    disc(ctx, 0, 0, .12); paint(ctx, P.fixFlameCore, null);
    line(ctx, -.2, 0, .2, 0, P.fixMetalLight, .03);
    line(ctx, 0, -.2, 0, .2, P.fixMetalLight, .03);
  },
  chest(ctx, P) {
    rr(ctx, -.38, -.27, .76, .54, .05); paint(ctx, P.fixWood, P.fixInk);
    line(ctx, -.38, -.08, .38, -.08, P.fixWoodDark, .03);
    ctx.fillStyle = P.fixMetal;
    ctx.fillRect(-.25, -.27, .07, .54);
    ctx.fillRect(.18, -.27, .07, .54);
    rr(ctx, -.06, .1, .12, .12, .02); paint(ctx, P.fixGold, P.fixInk, .02);
  },
  table(ctx, P, w, h) {
    const x0 = -w / 2 + .08, y0 = -h / 2 + .1, tw = w - .16, th = h - .2;
    rr(ctx, x0, y0, tw, th, .06); paint(ctx, P.fixWood, P.fixInk);
    for (let k = 1; k < 3; k++) {
      const y = y0 + th * k / 3;
      line(ctx, x0 + .05, y, x0 + tw - .05, y, P.fixWoodDark, .025);
    }
  },
  barrel(ctx, P) {
    disc(ctx, 0, 0, .38); paint(ctx, P.fixWood, P.fixInk);
    disc(ctx, 0, 0, .33); paint(ctx, null, P.fixMetal, .06);
    disc(ctx, 0, 0, .24); paint(ctx, P.fixWoodLight, P.fixWoodDark, .025);
    for (const x of [-.12, 0, .12]) {
      const y = Math.sqrt(.24 * .24 - x * x);
      line(ctx, x, -y, x, y, P.fixWoodDark, .02);
    }
  },
  crate(ctx, P) {
    ctx.beginPath(); ctx.rect(-.4, -.4, .8, .8); paint(ctx, P.fixWood, P.fixInk);
    ctx.beginPath(); ctx.rect(-.31, -.31, .62, .62); paint(ctx, null, P.fixWoodDark, .04);
    line(ctx, -.31, -.31, .31, .31, P.fixWoodDark, .07);
    line(ctx, .31, -.31, -.31, .31, P.fixWoodDark, .07);
  },
  pillar(ctx, P) {
    disc(ctx, 0, 0, .42); paint(ctx, P.fixStoneDark, P.fixInk);
    disc(ctx, 0, 0, .33); paint(ctx, P.fixStone, P.fixInk);
    for (let k = 0; k < 8; k++) {
      const a = k * TAU / 8, c = Math.cos(a), s = Math.sin(a);
      line(ctx, c * .2, s * .2, c * .31, s * .31, P.fixStoneDark, .025);
    }
    disc(ctx, 0, 0, .12); paint(ctx, P.fixStoneLight, null);
  },
  statue(ctx, P) {
    ctx.beginPath(); ctx.rect(-.42, -.42, .84, .84); paint(ctx, P.fixStoneDark, P.fixInk);
    ctx.beginPath(); ctx.ellipse(0, .05, .28, .15, 0, 0, TAU); paint(ctx, P.fixStone, P.fixInk);
    disc(ctx, 0, -.04, .13); paint(ctx, P.fixStoneLight, P.fixInk);
  },
  trapdoor(ctx, P) {
    ctx.beginPath(); ctx.rect(-.4, -.4, .8, .8); paint(ctx, P.fixWood, P.fixInk);
    for (const x of [-.13, .13]) line(ctx, x, -.4, x, .4, P.fixWoodDark, .03);
    ctx.fillStyle = P.fixMetal;
    ctx.fillRect(-.3, -.4, .12, .1);
    ctx.fillRect(.18, -.4, .12, .1);
    disc(ctx, 0, .25, .07); paint(ctx, null, P.fixMetalLight, .035);
  },
  arch(ctx, P, w) {
    ctx.save();
    ctx.globalAlpha *= .55;
    ctx.fillStyle = P.fixStoneDark;
    ctx.fillRect(-w / 2 + .22, -.12, w - .44, .24);
    ctx.restore();
    for (const x of [-w / 2, w / 2 - .22]) {
      ctx.beginPath(); ctx.rect(x, -.2, .22, .4); paint(ctx, P.fixStone, P.fixInk);
    }
  },
  bed(ctx, P, w, h) {
    rr(ctx, -w / 2 + .08, -h / 2 + .06, w - .16, h - .12, .06); paint(ctx, P.fixWood, P.fixInk);
    rr(ctx, -w / 2 + .13, -h / 2 + .45, w - .26, h - .56, .05); paint(ctx, P.fixCloth, null);
    line(ctx, -w / 2 + .13, -h / 2 + .62, w / 2 - .13, -h / 2 + .62, P.fixClothLight, .03);
    rr(ctx, -w / 2 + .16, -h / 2 + .12, w - .32, .26, .07); paint(ctx, P.fixClothLight, P.fixInk, .025);
  },
  bookshelf(ctx, P, w, h) {
    ctx.beginPath(); ctx.rect(-w / 2 + .05, -h / 2 + .05, w - .1, .42); paint(ctx, P.fixWoodDark, P.fixInk);
    const books = P.fixBooks;
    let k = 0;
    for (let x = -w / 2 + .1; x + .1 <= w / 2 - .08; x += .13, k++) {
      ctx.fillStyle = books[k % books.length];
      ctx.fillRect(x, -h / 2 + .1, .1, .3);
    }
  },
};

/* ---- standing, on an isometric map ---- */

/* The projector for one fixture: a point in its own cell units (lu, lv) at a
   height hz (in cells) to the screen. Turned first, then laid on the
   diamonds and lifted. */
function projector(o, rot) {
  const a = rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const k = o.cell;
  return (lu, lv, hz = 0) => {
    const u = lu * c - lv * s, v = lu * s + lv * c;
    return { x: o.sx + (u - v) * k / 2, y: o.sy + (u + v) * k / 4 - hz * k };
  };
}

/* Which way a side faces on screen, from its outward direction in the
   fixture's own units: shown when it faces down the screen (toward the
   viewer), and darker when it also faces left. */
function facing(rot, nu, nv) {
  const a = rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const u = nu * c - nv * s, v = nu * s + nv * c;
  return { shown: u + v > 1e-6, left: u - v < 0 };
}

function polyPath(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

/* The floor turned into the context at height hz, for drawing a glyph on a
   top: the same affine picture `projector` makes. */
function onFloor(ctx, o, rot, hz) {
  const k = o.cell;
  ctx.transform(k / 2, k / 4, -k / 2, k / 4, o.sx, o.sy - hz * k);
  ctx.rotate(rot * Math.PI / 180);
}

/**
 * A box from u0..u1, v0..v1 (the fixture's own units), z0 to z1 high: the
 * two or three sides that face the viewer, then the top. `deco(ctx, side,
 * quad)` may draw on a side; `top` on the top, in floor units.
 */
function box(ctx, o, rot, b, colours, deco = null, top = null) {
  const pr = projector(o, rot);
  const { P } = o;
  const ink = Math.max(.6, o.cell * .018);
  const corners = [[b.u0, b.v0], [b.u1, b.v0], [b.u1, b.v1], [b.u0, b.v1]];
  const normals = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  for (let i = 0; i < 4; i++) {
    const f = facing(rot, ...normals[i]);
    if (!f.shown) continue;
    const [pu, pv] = corners[i], [qu, qv] = corners[(i + 1) % 4];
    const quad = [pr(pu, pv, b.z0), pr(qu, qv, b.z0), pr(qu, qv, b.z1), pr(pu, pv, b.z1)];
    polyPath(ctx, quad);
    paint(ctx, f.left ? colours.left : colours.right, P.fixInk, ink);
    deco?.(ctx, i, quad, pr);
  }
  polyPath(ctx, corners.map(([u, v]) => pr(u, v, b.z1)));
  paint(ctx, colours.top, P.fixInk, ink);
  if (top) {
    ctx.save();
    onFloor(ctx, o, rot, b.z1);
    top(ctx);
    ctx.restore();
  }
}

/* A round post or drum standing at (cu, cv), radius r cells, from z0 to z1. */
function cylinder(ctx, o, rot, cu, cv, r, z0, z1, side, topFill) {
  const pr = projector(o, rot);
  const { P } = o;
  const b = pr(cu, cv, z0), t = pr(cu, cv, z1);
  const rx = r * o.cell / Math.SQRT2, ry = rx / 2;
  const ink = Math.max(.6, o.cell * .018);
  ctx.beginPath();
  ctx.ellipse(b.x, b.y, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(t.x - rx, t.y);
  ctx.lineTo(t.x + rx, t.y);
  ctx.closePath();
  ctx.fillStyle = side;
  ctx.fill();
  // Round, not flat: dark at the left edge, a little at the right.
  const gr = ctx.createLinearGradient(b.x - rx, 0, b.x + rx, 0);
  gr.addColorStop(0, P.fixShade);
  gr.addColorStop(.5, P.fixClear);
  gr.addColorStop(1, P.fixShadeSoft);
  ctx.fillStyle = gr;
  ctx.fill();
  ctx.strokeStyle = P.fixInk;
  ctx.lineWidth = ink;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(t.x, t.y, rx, ry, 0, 0, TAU);
  paint(ctx, topFill, P.fixInk, ink);
  return { b, t, rx, ry };
}

function flame(ctx, P, x, y, k) {
  glow(ctx, P, x, y - .12 * k, .55 * k);
  ctx.beginPath();
  ctx.moveTo(x, y - .34 * k);
  ctx.quadraticCurveTo(x + .13 * k, y - .08 * k, x, y + .01 * k);
  ctx.quadraticCurveTo(x - .13 * k, y - .08 * k, x, y - .34 * k);
  paint(ctx, P.fixFlame, null);
  ctx.beginPath();
  ctx.moveTo(x, y - .2 * k);
  ctx.quadraticCurveTo(x + .06 * k, y - .05 * k, x, y);
  ctx.quadraticCurveTo(x - .06 * k, y - .05 * k, x, y - .2 * k);
  paint(ctx, P.fixFlameCore, null);
}

const wood = P => ({ top: P.fixWood, left: P.fixWoodDark, right: P.fixWood });
const darkWood = P => ({ top: P.fixWoodDark, left: P.fixWoodDarker, right: P.fixWoodDark });
const stone = P => ({ top: P.fixStoneLight, left: P.fixStoneDark, right: P.fixStone });

const STAND = {
  torch(ctx, o, s) {
    const { P } = o;
    cylinder(ctx, o, s.rot, 0, 0, .17, 0, .05, P.fixMetal, P.fixMetalLight);
    cylinder(ctx, o, s.rot, 0, 0, .045, .05, .76, P.fixMetal, P.fixMetal);
    const bowl = cylinder(ctx, o, s.rot, 0, 0, .15, .72, .82, P.fixMetal, P.fixWoodDarker);
    flame(ctx, P, bowl.t.x, bowl.t.y, o.cell);
  },
  lamp(ctx, o, s) {
    const { P } = o;
    const mid = projector(o, s.rot)(0, 0, .2);
    glow(ctx, P, mid.x, mid.y, .5 * o.cell);
    cylinder(ctx, o, s.rot, 0, 0, .15, 0, .05, P.fixMetal, P.fixMetalLight);
    cylinder(ctx, o, s.rot, 0, 0, .1, .05, .3, P.fixFlameCore, P.fixFlameCore);
    const cap = cylinder(ctx, o, s.rot, 0, 0, .14, .3, .36, P.fixMetal, P.fixMetalLight);
    ctx.beginPath();
    ctx.arc(cap.t.x, cap.t.y - .04 * o.cell, .05 * o.cell, Math.PI, TAU);
    paint(ctx, null, P.fixMetal, Math.max(1, .025 * o.cell));
  },
  chest(ctx, o, s) {
    box(ctx, o, s.rot, { u0: -.38, u1: .38, v0: -.27, v1: .27, z0: 0, z1: .34 }, wood(o.P), (c, i, quad) => {
      // The lock on the front, the side the lid opens toward.
      if (i !== 2) return;
      const m = { x: (quad[0].x + quad[1].x) / 2, y: (quad[0].y + quad[1].y) / 2 - .2 * o.cell };
      c.fillStyle = o.P.fixGold;
      c.fillRect(m.x - .04 * o.cell, m.y - .04 * o.cell, .08 * o.cell, .09 * o.cell);
    }, c => TOP.chest(c, o.P));
  },
  table(ctx, o, s) {
    const { P } = o;
    const pr = projector(o, s.rot);
    const hu = s.w / 2 - .16, hv = s.h / 2 - .18;
    const legs = [[-hu, -hv], [hu, -hv], [hu, hv], [-hu, hv]]
      .map(([u, v]) => ({ a: pr(u, v, 0), b: pr(u, v, .34) }))
      .sort((p, q) => p.a.y - q.a.y);
    for (const l of legs) line(ctx, l.a.x, l.a.y, l.b.x, l.b.y, P.fixWoodDark, Math.max(1.5, .05 * o.cell));
    box(ctx, o, s.rot, { u0: -s.w / 2 + .08, u1: s.w / 2 - .08, v0: -s.h / 2 + .1, v1: s.h / 2 - .1, z0: .34, z1: .4 },
      wood(P), null, c => TOP.table(c, P, s.w, s.h));
  },
  barrel(ctx, o, s) {
    const { P } = o;
    const c = cylinder(ctx, o, s.rot, 0, 0, .36, 0, .52, P.fixWood, P.fixWoodLight);
    ctx.strokeStyle = P.fixMetal;
    ctx.lineWidth = Math.max(1, .045 * o.cell);
    for (const f of [.2, .8]) {
      const y = c.b.y + (c.t.y - c.b.y) * f;
      ctx.beginPath();
      ctx.ellipse(c.b.x, y, c.rx, c.ry, 0, 0, Math.PI);
      ctx.stroke();
    }
    ctx.save();
    onFloor(ctx, o, s.rot, .52);
    disc(ctx, 0, 0, .24); paint(ctx, null, P.fixWoodDark, .03);
    ctx.restore();
  },
  crate(ctx, o, s) {
    box(ctx, o, s.rot, { u0: -.4, u1: .4, v0: -.4, v1: .4, z0: 0, z1: .5 }, wood(o.P), (c, i, q) => {
      const lerp = (p, r, t) => ({ x: p.x + (r.x - p.x) * t, y: p.y + (r.y - p.y) * t });
      const a = lerp(q[0], q[2], .12), b = lerp(q[0], q[2], .88);
      const d = lerp(q[1], q[3], .12), e = lerp(q[1], q[3], .88);
      const lw = Math.max(1, .05 * o.cell);
      line(c, a.x, a.y, b.x, b.y, o.P.fixWoodDark, lw);
      line(c, d.x, d.y, e.x, e.y, o.P.fixWoodDark, lw);
    }, c => TOP.crate(c, o.P));
  },
  pillar(ctx, o, s) {
    const { P } = o;
    box(ctx, o, s.rot, { u0: -.44, u1: .44, v0: -.44, v1: .44, z0: 0, z1: .1 }, stone(P));
    const c = cylinder(ctx, o, s.rot, 0, 0, .3, .1, 1.23, P.fixStone, P.fixStoneLight);
    const lw = Math.max(.8, .02 * o.cell);
    for (const f of [-.55, -.18, .18, .55]) {
      const x = c.b.x + f * c.rx, dy = c.ry * Math.sqrt(1 - f * f);
      line(ctx, x, c.b.y + dy, x, c.t.y + dy, P.fixStoneDark, lw);
    }
    box(ctx, o, s.rot, { u0: -.42, u1: .42, v0: -.42, v1: .42, z0: 1.23, z1: 1.35 }, stone(P));
  },
  statue(ctx, o, s) {
    const { P } = o;
    const k = o.cell;
    box(ctx, o, s.rot, { u0: -.4, u1: .4, v0: -.4, v1: .4, z0: 0, z1: .32 }, stone(P));
    const body = cylinder(ctx, o, s.rot, 0, 0, .17, .32, .86, P.fixStone, P.fixStone);
    ctx.beginPath();
    ctx.ellipse(body.t.x, body.t.y, .25 * k, .09 * k, 0, 0, TAU);
    paint(ctx, P.fixStone, P.fixInk, Math.max(.6, k * .018));
    disc(ctx, body.t.x, body.t.y - .16 * k, .12 * k);
    paint(ctx, P.fixStoneLight, P.fixInk, Math.max(.6, k * .018));
  },
  arch(ctx, o, s) {
    const { P } = o;
    const pr = projector(o, s.rot);
    const posts = [-s.w / 2, s.w / 2 - .22]
      .map(u => ({ u, y: pr(u + .11, 0).y }))
      .sort((a, b) => a.y - b.y);
    for (const p of posts) box(ctx, o, s.rot, { u0: p.u, u1: p.u + .22, v0: -.2, v1: .2, z0: 0, z1: 1.1 }, stone(P));
    box(ctx, o, s.rot, { u0: -s.w / 2, u1: s.w / 2, v0: -.2, v1: .2, z0: .88, z1: 1.1 }, stone(P));
  },
  bed(ctx, o, s) {
    box(ctx, o, s.rot, { u0: -s.w / 2 + .08, u1: s.w / 2 - .08, v0: -s.h / 2 + .06, v1: s.h / 2 - .06, z0: 0, z1: .3 },
      wood(o.P), null, c => TOP.bed(c, o.P, s.w, s.h));
  },
  bookshelf(ctx, o, s) {
    const { P } = o;
    const b = { u0: -s.w / 2 + .05, u1: s.w / 2 - .05, v0: -s.h / 2 + .05, v1: -s.h / 2 + .47, z0: 0, z1: 1.05 };
    box(ctx, o, s.rot, b, darkWood(P), (c, i, q, pr) => {
      if (i !== 2) return;   // the books face +v, the open side
      let k = 0;
      for (let row = 0; row < 3; row++) {
        const z0 = .1 + row * .32, z1 = z0 + .25;
        for (let u = b.u0 + .06; u + .1 <= b.u1 - .05; u += .13, k++) {
          polyPath(c, [pr(u, b.v1, z0), pr(u + .1, b.v1, z0), pr(u + .1, b.v1, z1), pr(u, b.v1, z1)]);
          c.fillStyle = P.fixBooks[(k + row) % P.fixBooks.length];
          c.fill();
        }
      }
    });
  },
};

/**
 * Draw one fixture, or an old lamp item.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} it
 * @param {{ sx: number, sy: number, cell: number, iso: boolean, P: object,
 *           mark?: string|null }} o
 *   sx, sy: the screen point of its middle on the floor; cell: a cell's width
 *   on screen; P: the map palette; mark: a colour for the Narrator-only dashes.
 */
export function drawFixture(ctx, it, o) {
  const s = fixtureShape(it);
  const known = !!fixtureSpec(s.type);
  ctx.save();
  if (o.iso && STAND[s.type]) {
    STAND[s.type](ctx, o, s);
  } else if (o.iso && !known) {
    STAND.crate(ctx, o, s);
  } else {
    const k = o.cell;
    if (o.iso) ctx.transform(k / 2, k / 4, -k / 2, k / 4, o.sx, o.sy);
    else ctx.transform(k, 0, 0, k, o.sx, o.sy);
    ctx.rotate(s.rot * Math.PI / 180);
    (TOP[s.type] || TOP.crate)(ctx, o.P, s.w, s.h);
  }
  ctx.restore();
  if (o.mark) {
    const pr = o.iso ? projector(o, s.rot) : squareProjector(o, s.rot);
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = o.mark;
    ctx.lineWidth = 1.2;
    polyPath(ctx, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => pr(a * s.w / 2, b * s.h / 2)));
    ctx.stroke();
    ctx.restore();
  }
}

function squareProjector(o, rot) {
  const a = rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return (lu, lv) => ({ x: o.sx + (lu * c - lv * s) * o.cell, y: o.sy + (lu * s + lv * c) * o.cell });
}

/* ---- a drawing marked "Stands up" (B19) ----

   On an isometric map the Narrator may stand a drawn shape up: a rectangle
   or an ellipse becomes a block or a drum, a line a wall piece, a pencil
   stroke or a polygon a run of wall (a polygon gets a lid). It is solid, in
   the drawing's own colour with the palette's shades on its sides, because
   its whole point is to hide what is behind it. */

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} it      a shape, ellipse, line or stroke
 * @param {{ w2s: Function, z: number, H: number, P: object, color: string,
 *           mark?: string|null }} o   H: how high, in world units
 */
export function drawTallDrawing(ctx, it, o) {
  const { P, w2s, z } = o;
  const up = o.H * z;
  const ink = Math.max(.8, z);
  const lift = p => ({ x: p.x, y: p.y - up });
  const face = (pts, shade) => {
    polyPath(ctx, pts);
    ctx.fillStyle = o.color; ctx.fill();
    ctx.fillStyle = shade; ctx.fill();
    ctx.strokeStyle = P.fixInk; ctx.lineWidth = ink;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';   // no hard clipped corners where faces meet (2026-11-27)
    ctx.stroke();
  };
  const walls = segs => {
    // Back to front, so a near wall covers a far one.
    for (const [a, b] of [...segs].sort((s, t) => (s[0].y + s[1].y) - (t[0].y + t[1].y))) {
      face([a, b, lift(b), lift(a)], (b.x - a.x) * (b.y - a.y) > 0 ? P.fixShade : P.fixShadeSoft);
    }
  };
  ctx.save();
  if (it.kind === 'shape') {
    const a = w2s(it.x, it.y), w = it.w * z, h = it.h * z;
    face([{ x: a.x, y: a.y + h }, { x: a.x + w, y: a.y + h }, { x: a.x + w, y: a.y + h - up }, { x: a.x, y: a.y + h - up }], P.fixShadeSoft);
    face([{ x: a.x, y: a.y - up }, { x: a.x + w, y: a.y - up }, { x: a.x + w, y: a.y + h - up }, { x: a.x, y: a.y + h - up }], P.fixClear);
  } else if (it.kind === 'ellipse') {
    const c = w2s(it.x + it.w / 2, it.y + it.h / 2);
    const rx = Math.abs(it.w / 2) * z, ry = Math.abs(it.h / 2) * z;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI);
    ctx.lineTo(c.x - rx, c.y - up);
    ctx.lineTo(c.x + rx, c.y - up);
    ctx.closePath();
    ctx.fillStyle = o.color; ctx.fill();
    const gr = ctx.createLinearGradient(c.x - rx, 0, c.x + rx, 0);
    gr.addColorStop(0, P.fixShade);
    gr.addColorStop(.5, P.fixClear);
    gr.addColorStop(1, P.fixShadeSoft);
    ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = P.fixInk; ctx.lineWidth = ink; ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(c.x, c.y - up, rx, ry, 0, 0, TAU);
    ctx.fillStyle = o.color; ctx.fill(); ctx.stroke();
  } else if (it.kind === 'line') {
    walls([[w2s(it.x, it.y), w2s(it.x2, it.y2)]]);
  } else if (it.kind === 'stroke' && it.pts?.length > 1) {
    const pts = it.pts.map(p => w2s(p[0], p[1]));
    const segs = [];
    for (let i = 0; i < pts.length - 1; i++) segs.push([pts[i], pts[i + 1]]);
    if (it.closed) segs.push([pts[pts.length - 1], pts[0]]);
    walls(segs);
    if (it.closed && pts.length > 2) face(pts.map(lift), P.fixClear);
  }
  ctx.restore();
  if (o.mark) {
    const b = tallBox(it, w2s, up);
    if (b) {
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = o.mark;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(b.x - 3, b.y - 3, b.w + 6, b.h + 6);
      ctx.restore();
    }
  }
}

/* The screen box round a standing drawing, for the Narrator-only dashes. */
function tallBox(it, w2s, up) {
  let pts;
  if (it.kind === 'shape' || it.kind === 'ellipse') pts = [[it.x, it.y], [it.x + it.w, it.y + it.h]];
  else if (it.kind === 'line') pts = [[it.x, it.y], [it.x2, it.y2]];
  else pts = it.pts || [];
  if (!pts.length) return null;
  const s = pts.map(p => w2s(p[0], p[1]));
  const xs = s.map(p => p.x), ys = s.map(p => p.y);
  const x = Math.min(...xs), y = Math.min(...ys) - up;
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/**
 * A palette button's picture: the standing look, fitted to a square canvas
 * `size` CSS pixels across, so a pillar reads as a pillar at icon size.
 */
export function drawFixtureIcon(canvas, type, P, size = 30) {
  const spec = fixtureSpec(type) || FIXTURES[0];
  const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
  canvas.width = Math.round(size * dpr);
  canvas.height = Math.round(size * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);
  const span = (spec.w + spec.h) / 2;
  const cell = Math.min((size - 4) / span, (size - 4) / (span / 2 + spec.height));
  const sy = size - 2 - span * cell / 4;
  drawFixture(ctx, { kind: 'fixture', fixture: spec.type, w: spec.w, h: spec.h, rot: 0 },
    { sx: size / 2, sy, cell, iso: true, P });
}
