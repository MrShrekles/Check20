/* Everything that paints the canvas. draw() is the only entry point; call it
   through requestDraw() so repaints coalesce to one per frame. */

import { state, ui, computed, indexLayers, groupLayer, groupOf } from './state.js';
import { view, requestDraw, animate, clock } from './view.js';
import {
  w2s, s2w, itemBounds, lum, drawnY, discY, discR, standRadii, tokenLift,
  isAloft, isoGrid, isoLineRange,
  cellCorners, CELL_NEIGHBOURS, DOOR_EDGE, cellOf, ckey,
} from './geometry.js';
import { regionAt, roomCells, wallEdges, playerDark } from './lighting.js';
import { lightMode } from './sight.js';
import { hasStructure } from './walls.js';
import { arrivalCells, inArrival } from './arrival.js';
import { mapPalette } from './theme.js';
import { woundsMax } from './character.js';
import { conditionStyle } from './conditions.js';
import { fillAlpha, hasFill, arrowHead, brushRadius } from './drawing.js';
import { conditionLook } from '../../scripts/check20/condcolors.js';
import { isPlayerMode, PLAYER_CHAR_ID } from './session.js';
import { currentTurnRefs } from './initiative.js';
import { safeColor } from './dom.js';
import { drawMeasures } from './ruler.js';
import {
  drawMapImages, drawImageItem, paintedUnderGrid, drawImageSelection, drawAlignMarks, urlForImage, imageFor,
} from './backdrop.js';
import { artRect } from './tokenart.js';
import {
  fxFor, fxMoves, drops, ghostCrawl, condFxEnabled, reducedMotion,
  PRONE, GHOST_ALPHA, GHOST_DASH,
} from './condfx.js';
import { noteReadable, hasAnyNote, plateNoteLines } from './tokennote.js';
import { healthReadable } from '../../scripts/check20/tokenhealth.js';
import { presenceOf } from './sync.js';
import { pickReadout } from './targeting.js';
import { presenceVitals } from '../../scripts/check20/narratorset.js';
import { fixtureLike, footprintCorners, standHeight } from './fixtures.js';
import { drawFixture, drawTallDrawing } from './fixtureart.js';
import { paintOrder, standsUp, TALL_DRAWING } from './depth.js';
import { stancePip } from '../../scripts/check20/stances.js';

/* A token placed for a Companion player has no character here, only the
   summary their phone writes to the room (S6b A2). */
const roomVitals = it => (!it.charId && it.playerUid ? presenceVitals(presenceOf(it.playerUid)) : null);

/* ---- a token's outline ----

   A circle on both grids. The isometric version used to be squashed to the
   shape of the diamond, which fitted the tile and looked wrong: a flattened
   circle with two letters in it reads as a circle that has been stepped on,
   not as a figure standing on a tile.

   What says where a token stands is now its shadow — see `drawShadow` below
   and `discY` in geometry.js. Everything that rings a token (the health arc,
   the hover, the turn glow, the selection) goes through here, so none of them
   can drift out of step with the token itself.

   Which is also why a prone token lies down here and nowhere else. Set the
   body's shape for the token being drawn, and the disc, its edge, the health
   ring, the glows and the selection all lie down with it — the alternative
   was teaching each of them about Prone. */
let arcSquash = 1, arcTilt = 0;
function tokenArc(ctx, x, y, r, a0 = 0, a1 = Math.PI * 2) {
  if (arcSquash === 1) ctx.arc(x, y, r, a0, a1);
  else ctx.ellipse(x, y, r, r * arcSquash, arcTilt, a0, a1);
}

/** The conditions' looks for a token, or nothing when they are switched off
    on this screen. */
const NO_FX = fxFor([]);
const fxOf = it => (condFxEnabled() ? fxFor(conditionsOf(it)) : NO_FX);

/** Lay a token's body down, or stand it back up with `null`. */
function bodyShape(fx) {
  arcSquash = fx?.flat ? PRONE.squash : 1;
  arcTilt = fx?.flat ? PRONE.tilt : 0;
}

/* Where a token is standing, on the floor it is lifted off.

   Two parts, and they do different jobs.

   The **pool** is a soft black ellipse the shape of the cell. Soft rather than
   hard-edged because a crisp one reads as a plinth the token is standing on,
   which is another object on the map, and the whole point is that it is not
   one. The gradient does the blurring: `ctx.filter` is slow enough to cost
   frames on a map with twenty tokens.

   The **ring** is in the token's own ink, and it is the part that earns its
   keep in a crowd. Four discs overlapping tell you nothing about which stands
   where; four rings a cell apart, each matching the disc above it, tell you
   everything. It is drawn flattened, exactly like the ring a flying token's
   tether leaves on the floor, so standing and flying are read the same way -
   the mark on the ground is where it IS, and the picture above it is where to
   look. */
function drawStandMark(ctx, x, y, rx, ry, ink, z) {
  ctx.save();
  const gr = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, rx));
  gr.addColorStop(0, 'rgba(0,0,0,.72)');
  gr.addColorStop(.58, 'rgba(0,0,0,.46)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = gr;
  ctx.fill();

  ctx.globalAlpha = .7;
  ctx.beginPath();
  ctx.ellipse(x, y, rx * .8, ry * .8, 0, 0, Math.PI * 2);
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(1, 1.3 * z);
  ctx.stroke();
  ctx.restore();
}

/* The health ring's colour: green at full, amber through the middle, red as it
   runs out. Hue alone carries it, so the ring reads the same in both themes.
   It darkens slightly as it empties, which keeps the last sliver visible. */
const healthColor = f => `hsl(${Math.round(140 * f)} 74% ${52 - 10 * (1 - f)}%)`;

/* ---- things that move by themselves ----

   Two of them: a token in real trouble, and the token whose turn it is. Both
   are a slow pulse rather than a flash, because a map with a fight on it is
   already busy and a blink pulls the eye harder than anything else on screen.
   A third joined later: a condition with a look that moves (condfx.js) — a
   bleeding token's drops, an invisible one's crawling outline. It sets the
   same flag, so it is the same one claim.

   The renderer asks for the frame loop only while one of these is on screen,
   and gives it back when the last one goes. It owns exactly one claim on the
   loop, which is what keeps the count balanced. */

/** Below this fraction of its wounds, a token is worth noticing across a map. */
const HURT_AT = 1 / 3;

let wantAnim = false;
function wantAnimation(on) {
  if (on === wantAnim) return;
  wantAnim = on;
  animate(on);
}

/** 0..1 and back, once every `period` seconds. */
const pulse = (period = 1.9) => (Math.sin(clock() * (Math.PI * 2 / period)) + 1) / 2;

/** Whose turn it is, as the ids a token can be matched on. */
function currentTurn() {
  const c = state.init?.list?.[state.init?.turn];
  return c ? { charId: c.charId, itemId: c.itemId } : null;
}

/* What a hovered token says about itself.

   A narrator sees everything. A player sees their own character's numbers,
   because those are theirs, and nothing else's health at all — not the number
   and not a word for it. How badly hurt the Brute is is the narrator's to tell
   them, and a hover that answered it would take that away.

   Conditions stay visible on every token, because they are already pips on the
   token itself: hiding the words while showing the dots would only be coy. */
/** The lines a hover plate shows, longest first so the box can be sized. */
function hoverLines(it) {
  const lines = [];
  /* While a target pick is open (B12), the token under the pointer says first
     what the tray would say if it were clicked: distance, band, verdict. */
  const aim = pickReadout(it);
  if (aim) lines.push(`◎ ${aim}`);
  /* Two ways to be looking at this as a player: a real player session, and a
     narrator with Player view on. The second is a preview, so it has to hide
     exactly what the first hides or it is not previewing anything. */
  const asPlayer = isPlayerMode() || state.playerView;
  /* Health on the plate (R10): a player reads the party's own, and anything
     the Narrator has ticked "Show health to players" on. */
  const mine = !asPlayer || it.charId === PLAYER_CHAR_ID || healthReadable(it, true);
  const frac = woundFraction(it);
  const armour = armourOf(it);

  if (mine && frac !== null) {
    if (it.hpMax > 0) {
      lines.push(`${Math.max(0, it.hpMax - (it.taken || 0))}/${it.hpMax} wounds`);
    } else {
      const ch = state.chars.find(c => c.id === it.charId);
      const rv = roomVitals(it);
      if (ch?.res?.hp) lines.push(`${ch.res.hp.current}/${woundsMax(ch)} wounds`);
      else if (rv) lines.push(`${rv.woundsCur}/${rv.woundsMax} wounds`);
    }
    if (armour > 0) lines.push(`${armour} armor`);
  }

  const conds = conditionsOf(it);
  if (conds.length) lines.push(conds.join(', '));
  const held = it.charId ? stancePip(state.chars.find(c => c.id === it.charId)) : null;
  if (held) lines.push(`Stance: ${held.title}`);

  /* The notes, under the same rule as the card: the narrator reads every one,
     a player only the ones on their own token. The Narrator's first, then the
     player's own (B14b). The plate is a canvas and does not wrap, so they are
     broken into lines in tokennote.js and cut short. */
  lines.push(...plateNoteLines(it, asPlayer, PLAYER_CHAR_ID));
  return lines;
}

const isTurnToken = (it, turn) =>
  !!turn && ((turn.charId && it.charId === turn.charId) || (turn.itemId && it.id === turn.itemId));

/** How much of its wounds a token has left, 0..1, or null if it has no
    wounds to speak of. The same two sources the health ring reads. */
function woundFraction(it) {
  if (it.hpMax > 0) return Math.max(0, it.hpMax - (it.taken || 0)) / it.hpMax;
  if (it.charId) {
    const ch = state.chars.find(c => c.id === it.charId);
    if (ch?.res?.hp) {
      const max = woundsMax(ch);
      if (max > 0) return Math.max(0, Math.min(max, ch.res.hp.current ?? max)) / max;
    }
  }
  const rv = roomVitals(it);
  if (rv && rv.woundsMax > 0) return Math.max(0, Math.min(1, rv.woundsCur / rv.woundsMax));
  return null;
}

/** Armor on a token: a character's comes off the sheet, anything else carries
    its own, so a narrator can give a monster a plate and see it. */
function armourOf(it) {
  if (it.charId) {
    const ch = state.chars.find(c => c.id === it.charId);
    return Math.max(0, ch?.res?.armor?.current || 0);
  }
  const rv = roomVitals(it);
  if (rv) return rv.armor;
  return Math.max(0, it.armor || 0);
}

/** Conditions on a token, from the sheet for a character, from the item for
    everything else. */
function conditionsOf(it) {
  if (it.charId) {
    const ch = state.chars.find(c => c.id === it.charId);
    return ch?.conditions || [];
  }
  const rv = roomVitals(it);
  if (rv) return rv.conditions;
  return it.conditions || [];
}

/* Pip colours: one status colour per condition (check20/condcolors.js), warm
   for the body and cool for the mind. A name that table lacks falls back to
   its category's colour (conditions.js). */

/** A shield outline centred on x,y, about 2r tall. */
function shieldPath(ctx, x, y, r) {
  const w = r * 1.5, h = r * 1.7;
  ctx.beginPath();
  ctx.moveTo(x, y - h * .62);
  ctx.lineTo(x + w * .72, y - h * .34);
  ctx.lineTo(x + w * .72, y + h * .1);
  ctx.quadraticCurveTo(x + w * .6, y + h * .55, x, y + h * .66);
  ctx.quadraticCurveTo(x - w * .6, y + h * .55, x - w * .72, y + h * .1);
  ctx.lineTo(x - w * .72, y - h * .34);
  ctx.closePath();
}

export function draw() {
  const { ctx, W, H, DPR } = view;
  if (!ctx) return;
  pulsing = false;
  hoverPlate = null;
  turnRefs = currentTurnRefs();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const g = state.grid.size, z = state.cam.z, gz = g * z;
  indexLayers();
  /* A player's screen (or the Narrator's Player view) with something to be
     dark with: what the party cannot see is not drawn at all (B5), not only
     covered, so nothing shows through or past the edge of the black. */
  dark = playerDark();
  darkSeen = dark && lightMode(state.light) === 'sight' ? (state.light.seen || {}) : null;

  /* Map art goes under the grid, which is how every table reads one: the
     images on map layers are painted here, and the layer loop below skips
     them. */
  drawMapImages(ctx, w2s, onScreen);

  // grid
  if (state.grid.show && gz > 7) {
    /* The theme's grid is tuned for an empty table. Over a battlemap it is
       often invisible or in the way, so a scene may name its own colour and
       say how hard to draw it. Empty means "whatever the theme says", which is
       what almost every scene wants. */
    ctx.save();
    ctx.strokeStyle = state.grid.ink ? safeColor(state.grid.ink) : mapPalette().grid;
    ctx.globalAlpha = Math.max(.05, Math.min(1, state.grid.weight ?? 1));
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (isoGrid()) drawIsoGrid();
    else {
      const ox = ((state.cam.x % gz) + gz) % gz, oy = ((state.cam.y % gz) + gz) % gz;
      for (let x = ox; x < W; x += gz) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
      for (let y = oy; y < H; y += gz) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    }
    ctx.stroke();
    ctx.restore();
  }

  drawRoomsBase();
  /* Walls and doors before the items, not after.

     They were painted last, which put a room's outline over every token
     inside it: a creature standing against the far wall was drawn behind it,
     and one in a doorway was cut in half by the door. Layer order said the
     opposite - Tokens sits above Map and Drawings - so the picture was
     disagreeing with the panel that claims to control it.

     A wall is scenery. Something standing in front of it is in front of it. */
  drawWallsAndDoors();

  /* The groups bottom to top: Room, Fixtures, Tokens. Which group an item is
     in comes from what it is (B4), and a Narrator-only item is left out of
     the players' view. On an isometric map what stands up (pillars,
     statues, drawings marked "Stands up") is painted with the tokens in one
     order by where each stands on the ground, so one in front covers one
     behind (B19, depth.js).

     A player in the dark: the Room group goes under the black, and Fixtures
     and Tokens over it, in the same order. Anything still drawn there has
     been seen (hiddenInDark left out the rest), so a prop in a remembered
     cell shows as itself, not as a dark box. Tokens are only drawn where
     visible, which is clear of the black, so they look the same. */
  const over = [];
  for (const { it, layer: L } of paintOrder(state.items, state.layers,
    { iso: isoGrid(), playerView: state.playerView, boundsOf: itemBounds })) {
    if (it.narrator && state.playerView) continue;
    if (!onScreen(it)) continue;
    if (dark && hiddenInDark(it)) continue;
    if (paintedUnderGrid(it, L)) continue;
    if (dark && L.type !== 'map') { over.push([it, L]); continue; }
    ctx.globalAlpha = L.opacity ?? 1;
    drawItem(it, L);
  }
  ctx.globalAlpha = 1;

  // The wash tints what is over the black too; multiply leaves the black black.
  if (!dark) drawSceneWash();
  drawDarkness();
  for (const [it, L] of over) { ctx.globalAlpha = L.opacity ?? 1; drawItem(it, L); }
  ctx.globalAlpha = 1;
  if (dark) drawSceneWash();
  // Over the dark, so a player can find it before anything there is lit.
  drawArrival();

  drawImageSelection(ctx, w2s, mapPalette());
  // Over the darkness, or a corner clicked in an unlit room could not be seen.
  drawAlignMarks(ctx, w2s, mapPalette());
  // Over the darkness, so a selection in the dark would give it away (B5).
  for (const it of ui.sel.group) if (!(dark && hiddenInDark(it))) drawSelection(it);
  if (ui.sel.item && !ui.sel.group.includes(ui.sel.item) && !(dark && hiddenInDark(ui.sel.item))) drawSelection(ui.sel.item);
  if (ui.temp) drawTemp();
  drawBrush();

  drawPings();
  // The ruler draws over the tokens it is measuring between, and under the
  // hover plate, which is the thing you are actually pointing at.
  drawMeasures(ctx, w2s, mapPalette());
  if (hoverPlate) { drawHoverPlate(hoverPlate.it, hoverPlate.p, hoverPlate.r); hoverPlate = null; }

  // Hold the frame loop only while something on screen is actually moving.
  wantAnimation(pulsing);
}

/* This frame's darkness (B5): `dark` when what the party cannot see is left
   out, and `darkSeen` the remembered cells when the scene is by line of
   sight (null for rooms only, where nothing is remembered). */
let dark = false;
let darkSeen = null;

/** A cell the party can see now. */
const cellVisible = k => computed.litCells.has(k);
/** A cell the party can see now or has seen: its floor, walls and fixtures are drawn. */
const cellShown = k => computed.litCells.has(k) || (!!darkSeen && !!darkSeen[k]);

/* The cell an item stands in: a token's, lamp's or fixture's middle on the
   floor, otherwise the middle of what is drawn. */
function itemKey(it) {
  let x = it.x, y = it.y;
  if (it.kind !== 'token' && !fixtureLike(it)) {
    const b = itemBounds(it);
    if (b) { x = b.x + b.w / 2; y = b.y + b.h / 2; }
  }
  const c = cellOf(+x || 0, +y || 0);
  return ckey(c.cx, c.cy);
}

/** An edge (a drawn wall or a door) the party has seen from either side. */
const edgeShown = (cx, cy, dir) =>
  cellShown(ckey(cx, cy)) || cellShown(dir === 'e' ? ckey(cx + 1, cy) : ckey(cx, cy + 1));

/* For a player in the dark: a token is drawn only where the party sees it
   now (their own always), anything else only where it has been seen. Map art
   is the floor of the world and lies under the black. */
function hiddenInDark(it) {
  if (it.kind === 'token') return it.charId !== PLAYER_CHAR_ID && !cellVisible(itemKey(it));
  if (groupOf(it) === 'map') return false;
  return !cellShown(itemKey(it));
}

/* Set by drawItem when it paints something that pulses; read at the end of
   the frame. A module-level flag rather than a return value, because drawItem
   is called from inside two nested loops. */
let pulsing = false;

/* The hovered token's readout, noted while its layer is painted and drawn once
   everything else is down. */
let hoverPlate = null;

/* Whoever is acting this frame. One lookup per frame rather than one per
   token, since the answer cannot change mid-paint. */
let turnRefs = [];

/* What a hovered token says, in a plate above it. Drawn last so nothing on
   the token can sit over it, and flipped below the token when there is no room
   above — a token near the top edge is exactly when you most want to read it. */
function drawHoverPlate(it, p, r) {
  const { ctx, W, H } = view;
  const z = state.cam.z;
  const P = mapPalette();
  const lines = hoverLines(it);
  if (!lines.length) return;

  const fs = Math.max(9, 11 * z);
  const pad = 6, lh = fs * 1.45;
  ctx.font = `600 ${fs}px Candara,sans-serif`;
  const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + pad * 2;
  const h = lines.length * lh + pad * 1.5;

  let x = Math.min(W - w - 4, Math.max(4, p.x - w / 2));
  let y = p.y - r - h - Math.max(6, 8 * z);
  if (y < 4) y = p.y + r + Math.max(6, 8 * z);       // no room above: go below
  if (y + h > H - 4) y = Math.max(4, H - h - 4);

  ctx.save();
  ctx.fillStyle = P.plate;
  ctx.strokeStyle = 'rgba(255,250,240,.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, 5);
  else ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = P.plateInk;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  lines.forEach((l, i) => ctx.fillText(l, x + pad, y + pad * 0.75 + lh * (i + 0.5)));
  ctx.restore();
  ctx.textAlign = 'center';
}

/* Cheap rejection of items that cannot touch the viewport. The margin covers
   stroke width, token name plates and selection outlines. */
function onScreen(it) {
  const { W, H } = view;
  const z = state.cam.z, g = state.grid.size;
  let x, y, w, h;
  if (it.kind === 'token') { const r = it.size * g / 2; x = it.x - r; y = it.y - r; w = h = r * 2; }
  else {
    const b = itemBounds(it);
    if (!b) return true;
    ({ x, y, w, h } = b);
    // A drawing standing up (B19) reaches above its box.
    if (standsUp(it, isoGrid()) && it.kind !== 'fixture') { const up = TALL_DRAWING * g; y -= up; h += up; }
  }
  const a = w2s(x, y);
  const m = 80;
  return !(a.x > W + m || a.y > H + m || a.x + w * z < -m || a.y + h * z < -m);
}

/* A diamond lattice is two families of parallel lines, `y - x/2 = k` and
   `y + x/2 = k`, so it draws as two sets of straight strokes rather than a
   mesh that has to be walked. Each line is evaluated at the left and right
   edges of the visible world and left for the canvas to clip. */
function drawIsoGrid() {
  const { ctx, W, H } = view;
  const a = s2w(0, 0), b = s2w(W, H);
  const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x);
  const y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
  const r = isoLineRange(x0, y0, x1, y1);

  /* `offset` puts the lines on the diamonds' edges rather than through their
     middles — see isoLineRange. */
  for (let i = r.downFrom; i <= r.downTo; i++) {
    const k = i * r.step + r.offset;            // y = x/2 + k
    const p = w2s(x0, x0 / 2 + k), q = w2s(x1, x1 / 2 + k);
    ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
  }
  for (let i = r.upFrom; i <= r.upTo; i++) {
    const k = i * r.step + r.offset;            // y = -x/2 + k
    const p = w2s(x0, -x0 / 2 + k), q = w2s(x1, -x1 / 2 + k);
    ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
  }
}

/* A cell is filled as whatever shape it is — a square on a square grid, a
   diamond on an isometric one. `cellCorners` answers both, so this is one
   loop rather than a branch per grid type. */
function cellPath(ctx, cx, cy) {
  const c = cellCorners(cx, cy);
  const p0 = w2s(c[0][0], c[0][1]);
  ctx.moveTo(p0.x, p0.y);
  for (let i = 1; i < 4; i++) {
    const p = w2s(c[i][0], c[i][1]);
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  return p0;
}

/* Rooms belong to the Room group and doors to Fixtures (B4). Hiding a group
   hides the drawing only: the walls still hold and the light still floods. */
const groupHidden = type => {
  const G = groupLayer(type);
  return !!G && (!G.visible || (G.narrator && state.playerView));
};

function drawRoomsBase() {
  if (groupHidden('map')) return;
  const { ctx, W, H } = view;
  const g = state.grid.size, z = state.cam.z, s = g * z;
  const cells = roomCells();
  if (!cells.length) return;
  ctx.fillStyle = mapPalette().room;
  ctx.beginPath();
  for (const [cx, cy, , k] of cells) {
    if (dark && !cellShown(k)) continue;
    const c = cellCorners(cx, cy);
    const p = w2s(c[0][0], c[0][1]);
    if (p.x > W + s || p.y > H + s || p.x + s < -s || p.y + s < -s) continue;
    cellPath(ctx, cx, cy);
  }
  /* One path for every cell, filled once. Drawn cell by cell the shared edges
     show as hairlines where the antialiasing of two abutting shapes does not
     quite meet. */
  ctx.fill();
}

function drawWallsAndDoors() {
  const { ctx, W, H } = view;
  const L = state.light, g = state.grid.size, z = state.cam.z, s = g * z;
  const cells = groupHidden('map') ? [] : roomCells();
  const P = mapPalette();
  const doorKeys = groupHidden('draw') ? [] : Object.keys(L.doors);
  // Drawn walls (B5) are part of the Room, like the room edges.
  const drawn = groupHidden('map') ? [] : wallEdges();
  if (!cells.length && !doorKeys.length && !drawn.length) return;
  ctx.save();
  ctx.strokeStyle = mapPalette().wall;
  ctx.lineWidth = Math.max(1.5, 3 * z);
  /* Square ends fill a square grid's corners. On a diamond they poke out at
     an angle as hard clipped corners, so iso walls end round (2026-11-27). */
  const iso = isoGrid();
  ctx.lineCap = iso ? 'round' : 'square';
  ctx.lineJoin = iso ? 'round' : 'miter';
  ctx.beginPath();
  for (const [cx, cy, r, k] of cells) {
    const c = cellCorners(cx, cy);
    const p = w2s(c[0][0], c[0][1]);
    if (p.x > W + s || p.y > H + s || p.x + s < -s || p.y + s < -s) continue;
    /* In a player's dark (B5), a wall is drawn when the cell on either side
       of it has been seen: from inside, or from outside looking at it. */
    const here = !dark || cellShown(k);
    /* A wall stands wherever the cell beyond an edge is not the same room.
       Edge `i` is always the one shared with CELL_NEIGHBOURS[i], for a square
       and a diamond alike, so this is the same four tests either way. */
    for (let i = 0; i < 4; i++) {
      const [dx, dy] = CELL_NEIGHBOURS[i];
      if (regionAt(cx + dx, cy + dy) === r) continue;
      if (!here && !cellShown(ckey(cx + dx, cy + dy))) continue;
      const a = w2s(c[i][0], c[i][1]);
      const b = w2s(c[(i + 1) % 4][0], c[(i + 1) % 4][1]);
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    }
  }
  /* A drawn wall is the edge its key names, drawn the way a door finds its
     edge (DOOR_EDGE), so it lies along the cell on either grid. */
  for (const [cx, cy, dir] of drawn) {
    const c = cellCorners(cx, cy);
    const p = w2s(c[0][0], c[0][1]);
    if (p.x > W + s || p.y > H + s || p.x + s < -s || p.y + s < -s) continue;
    if (dark && !edgeShown(cx, cy, dir)) continue;
    const i = DOOR_EDGE[dir] ?? 1;
    const a = w2s(c[i][0], c[i][1]);
    const b = w2s(c[(i + 1) % 4][0], c[(i + 1) % 4][1]);
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
  }
  ctx.stroke();

  for (const k of doorKeys) {
    const d = L.doors[k];
    const [cx, cy, dir] = k.split(','); const x = +cx, y = +cy;
    if (dark && !edgeShown(x, y, dir)) continue;
    const i = DOOR_EDGE[dir] ?? 1;
    const c = cellCorners(x, y);
    const ea = w2s(c[i][0], c[i][1]);
    const eb = w2s(c[(i + 1) % 4][0], c[(i + 1) % 4][1]);
    const mx = (ea.x + eb.x) / 2, my = (ea.y + eb.y) / 2;

    /* Along the edge, not along an axis. A door is a gap in a wall, so it
       lies the way that wall lies — which on a square grid is horizontal or
       vertical and on a diamond grid is neither. The unit vector handles both
       without asking which. */
    const len = Math.hypot(eb.x - ea.x, eb.y - ea.y) || 1;
    const ux = (eb.x - ea.x) / len, uy = (eb.y - ea.y) / len;   // along
    const nx = -uy, ny = ux;                                     // across
    const half = len * .32;

    ctx.lineWidth = Math.max(3, 7 * z);
    ctx.strokeStyle = d.open ? P.doorOpen : P.doorShut;
    ctx.beginPath();
    ctx.moveTo(mx - ux * half, my - uy * half);
    ctx.lineTo(mx + ux * half, my + uy * half);
    ctx.stroke();

    if (d.open) {
      // Two leaves swung back, one each way, so open reads at a glance.
      const swing = len * .3;
      ctx.lineWidth = Math.max(1, 2 * z);
      ctx.strokeStyle = P.doorMark;
      ctx.beginPath();
      ctx.moveTo(mx - ux * half, my - uy * half);
      ctx.lineTo(mx - ux * half - nx * swing, my - uy * half - ny * swing);
      ctx.moveTo(mx + ux * half, my + uy * half);
      ctx.lineTo(mx + ux * half + nx * swing, my + uy * half + ny * swing);
      ctx.stroke();
    } else {
      ctx.fillStyle = P.doorMark;
      ctx.beginPath(); ctx.arc(mx, my, Math.max(1.5, 2.2 * z), 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}

/* Darkness is painted on a scratch canvas and punched through with
   destination-out, then composited in one drawImage. */
/* A scene's colour, over the map and under everything that is not the map.

   Under the darkness, because a wash is scenery and darkness is what a player
   can see: tinting the fog would make the two arguable. Under the selection,
   the pings and the hover plate, because those are the app talking, not the
   room. A scene at amount 0 skips the pass entirely, which is every scene
   until a narrator picks a colour. */
function drawSceneWash() {
  const t = state.tint;
  if (!t || !(t.amount > 0)) return;
  const { ctx, W, H } = view;
  ctx.save();
  ctx.globalAlpha = Math.min(.8, t.amount);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = safeColor(t.color);
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function drawDarkness() {
  const { ctx, offCv, offCtx: o, W, H, DPR } = view;
  const L = state.light;
  if (!L.enabled) return;
  // Rooms or drawn walls (B5): with neither there is nothing to be dark with.
  if (!hasStructure(L)) return;
  const P = mapPalette();
  /* A player: fully black where never seen (B5 ruling), and by line of sight
     the remembered cells at fogAlphaSeen. The Narrator: the old dim. */
  const alpha = state.playerView ? (P.fogAlphaPlayer ?? 1) : L.dim;
  if (alpha <= 0) return;
  o.setTransform(DPR, 0, 0, DPR, 0, 0);
  o.clearRect(0, 0, W, H);
  o.globalCompositeOperation = 'source-over';
  o.globalAlpha = alpha;
  o.fillStyle = state.playerView ? (P.fogPlayer || P.fog) : P.fog;
  o.fillRect(0, 0, W, H);
  o.globalCompositeOperation = 'destination-out';
  o.fillStyle = '#000';
  /* Seen but not visible: cut part way, so `fogAlphaSeen` of the black stays.
     One path for all of them, filled once, so the seams do not cut twice. */
  if (state.playerView && computed.seenOnly.length) {
    o.globalAlpha = 1 - (P.fogAlphaSeen ?? .6) / alpha;
    cutCells(o, computed.seenOnly);
  }
  /* Visible but in the outer half of sight (R9): cut most of the way, so a
     little of the dark stays. Lighter than a remembered cell, which is not
     being looked at; darker than a clear one. */
  const dim = (computed.clearCells && computed.dimList) || [];
  if (dim.length) {
    o.globalAlpha = 1 - Math.min(alpha, P.fogAlphaDim ?? .35) / alpha;
    cutCells(o, dim);
  }
  o.globalAlpha = 1;
  cutCells(o, dim.length ? computed.clearList : computed.litList);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(offCv, 0, 0);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

/* Cut these cells out of the darkness, as one path filled once. The list is
   parsed when the light is worked out, not here. */
function cutCells(o, list) {
  const { W, H } = view;
  const s = state.grid.size * state.cam.z;
  o.beginPath();
  for (const [cx, cy] of list) {
    const corners = cellCorners(cx, cy);
    const first = w2s(corners[0][0], corners[0][1]);
    if (first.x > W + s || first.y > H + s || first.x + s < -s || first.y + s < -s) continue;
    /* Cut out the shape of the cell, not a square over it. The path is grown
       very slightly about its own centre so two lit cells meet without a
       hairline of fog along the seam between them. */
    const mid = corners.reduce((a, p) => ({ x: a.x + p[0] / 4, y: a.y + p[1] / 4 }), { x: 0, y: 0 });
    for (let i = 0; i < 4; i++) {
      const gx = mid.x + (corners[i][0] - mid.x) * 1.04;
      const gy = mid.y + (corners[i][1] - mid.y) * 1.04;
      const p = w2s(gx, gy);
      if (i === 0) o.moveTo(p.x, p.y); else o.lineTo(p.x, p.y);
    }
    o.closePath();
  }
  o.fill();
}

/* The arrival spot (B3): a soft dashed line round the outside of its cells,
   on both grids. Only the edges whose neighbour is not in the area are drawn,
   so it reads as one outline rather than a grid of boxes. Screen only: the
   paper sheet has no map. */
function drawArrival() {
  const a = state.light?.arrival;
  const cells = arrivalCells(a);
  if (!cells.length) return;
  const { ctx } = view;
  ctx.save();
  ctx.strokeStyle = mapPalette().arrival;
  ctx.globalAlpha = .75;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  for (const { cx, cy } of cells) {
    const c = cellCorners(cx, cy);
    for (let i = 0; i < 4; i++) {
      const [dx, dy] = CELL_NEIGHBOURS[i];
      if (inArrival({ cx: cx + dx, cy: cy + dy }, a)) continue;
      const p = w2s(c[i][0], c[i][1]), q = w2s(c[(i + 1) % 4][0], c[(i + 1) % 4][1]);
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function drawItem(it, layer) {
  const { ctx } = view;
  const z = state.cam.z, g = state.grid.size;
  // Dashed: the Narrator can see it and the players cannot.
  const narratorMark = (it.narrator || layer.narrator) && !state.playerView;
  const P = mapPalette();

  // An image off the map layers: a prop, painted with its layer.
  if (it.kind === 'image') return drawImageItem(ctx, it, w2s);

  /* A drawing marked "Stands up" on an isometric map (B19): a solid block in
     its own colour, painted in depth order with the tokens. */
  if (it.kind !== 'fixture' && standsUp(it, isoGrid())) {
    return drawTallDrawing(ctx, it, {
      w2s, z, H: TALL_DRAWING * g, P, color: safeColor(it.color), mark: narratorMark ? P.narrator : null,
    });
  }

  if (it.kind === 'shape') {
    const p = w2s(it.x, it.y);
    /* The fill is a number on the item, not a constant. It used to be a flat
       .35 with no way to say otherwise, so an outline - a boundary, a zone
       edge, a circle round the thing you are pointing at - could not be drawn
       at all. Absent still means .35, because every shape drawn before this
       has no field and has to keep looking the way it looked. */
    if (hasFill(it)) {
      ctx.save();
      ctx.globalAlpha = ctx.globalAlpha * fillAlpha(it);
      ctx.fillStyle = it.color;
      ctx.fillRect(p.x, p.y, it.w * z, it.h * z);
      ctx.restore();
    }
    ctx.strokeStyle = it.color; ctx.lineWidth = (it.width || 3) * z;
    if (narratorMark) ctx.setLineDash([5, 4]);
    ctx.strokeRect(p.x, p.y, it.w * z, it.h * z);
    ctx.setLineDash([]);
  }
  else if (it.kind === 'ellipse') {
    const p = w2s(it.x + it.w / 2, it.y + it.h / 2);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, Math.abs(it.w / 2) * z, Math.abs(it.h / 2) * z, 0, 0, 7);
    if (hasFill(it)) {
      ctx.save();
      ctx.globalAlpha = ctx.globalAlpha * fillAlpha(it);
      ctx.fillStyle = it.color; ctx.fill();
      ctx.restore();
    }
    if (narratorMark) ctx.setLineDash([5, 4]);
    ctx.strokeStyle = it.color; ctx.lineWidth = (it.width || 3) * z; ctx.stroke();
    ctx.setLineDash([]);
  }
  else if (it.kind === 'line') {
    const a = w2s(it.x, it.y), b = w2s(it.x2, it.y2);
    const wdt = (it.width || 3) * z;
    if (narratorMark) ctx.setLineDash([5, 4]);
    ctx.strokeStyle = it.color; ctx.lineWidth = wdt;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.setLineDash([]);
    /* An arrow is a line with a flag, not a kind of its own: every line
       already drags, picks, bounds and saves, and a second kind differing
       only in its last three strokes would have had to learn all of it again.

       The head is sized in SCREEN pixels, because its size is a size on the
       screen - an arrow across a world map and one across a room should have
       the same head, or the first is a dot and the second fills the view. */
    if (it.arrow) {
      const head = Math.max(9, wdt * 3.4);
      const [c1, c2] = arrowHead(a.x, a.y, b.x, b.y, head);
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(c1.x, c1.y);
      ctx.lineTo(c2.x, c2.y);
      ctx.closePath();
      ctx.fillStyle = it.color;
      ctx.fill();
    }
  }
  else if (it.kind === 'stroke') {
    if (it.pts.length < 2) return;
    ctx.strokeStyle = it.color; ctx.lineWidth = (it.width || 3) * z;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    const p0 = w2s(it.pts[0][0], it.pts[0][1]);
    ctx.moveTo(p0.x, p0.y);
    for (let i = 1; i < it.pts.length; i++) {
      const p = w2s(it.pts[i][0], it.pts[i][1]);
      ctx.lineTo(p.x, p.y);
    }
    /* A polygon is a stroke with its ends joined. Same kind, so it already
       drags, picks, bounds and saves - a zone round a courtyard needed no new
       machinery, only `closed`. */
    if (it.closed) {
      ctx.closePath();
      if (hasFill(it)) {
        ctx.save();
        ctx.globalAlpha = ctx.globalAlpha * fillAlpha(it);
        ctx.fillStyle = it.color;
        ctx.fill();
        ctx.restore();
      }
    }
    if (narratorMark) ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  else if (it.kind === 'text') {
    const p = w2s(it.x, it.y);
    ctx.fillStyle = it.color;
    ctx.font = `600 ${Math.max(9, (it.size || 16) * z)}px Candara,sans-serif`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(it.text, p.x, p.y);
    if (narratorMark) {
      const tw = ctx.measureText(it.text).width;
      ctx.setLineDash([4, 3]); ctx.strokeStyle = P.narrator; ctx.lineWidth = 1;
      ctx.strokeRect(p.x - 3, p.y - (it.size || 16) * z * .7, tw + 6, (it.size || 16) * z * 1.4);
      ctx.setLineDash([]);
    }
  }
  else if (it.kind === 'token') {
    /* A flying token is drawn above where it stands, with a line back down to
       it. The tether goes first so the token covers its top end, and the ring
       marks the square the creature is actually over — which is the square
       everything else in the app is still reasoning about. */
    if (isAloft(it)) drawTether(it);
    /* Two points: where it stands, and where its picture is. They are the same
       on a square grid and a lift apart on an isometric one. */
    const p = w2s(it.x, discY(it));
    /* Two sizes. The FOOTPRINT is the cell, which is what the mark on the
       floor is drawn to; the DISC is the creature standing on it, which is
       smaller on an isometric grid and the whole cell on a square one.
       A little bigger under the pointer, which is what makes one token
       findable among ten. Small enough not to shove its neighbours around. */
    const r = discR(it) * z * (ui.hover === it ? 1.12 : 1);

    /* What its conditions do to the picture (condfx.js). Worked out once, up
       here, because lying down changes the shape of everything below it.
       `ry` is how far the body reaches up and down — the radius on its feet,
       less when prone — and is what the badges, pips and name sit against.

       Only a token being painted gets here (the layer loop culls off-screen
       ones first), so a bleeding goblin out of view never holds the loop. Too
       small to see a drop fall, and it does not ask either. */
    const conds = conditionsOf(it);
    const fx = condFxEnabled() ? fxFor(conds) : NO_FX;
    const still = reducedMotion();
    if (fxMoves(fx) && !still && r > 6) pulsing = true;
    bodyShape(fx);
    const ry = r * arcSquash;

    /* Where it is standing, under everything, and only when there is a lift to
       stand clear of. A flying token already has the tether's ring on the real
       floor; a second mark in the air beside it would be saying two different
       things about where the creature is. */
    if (tokenLift(it) > 0 && !isAloft(it)) {
      const sr = standRadii(it);
      drawStandMark(ctx, p.x, w2s(it.x, drawnY(it)).y, sr.rx * z, sr.ry * z, it.color, z);
    }

    /* Two glows, painted under the token so they read as light coming off it
       rather than a ring drawn on top. Both are worked out before the health
       ring below, which needs the same numbers. */
    const onTurn = isTurnToken(it, turnRefs);
    const hurtFrac = woundFraction(it);
    const badly = hurtFrac !== null && hurtFrac > 0 && hurtFrac <= HURT_AT;

    /* Pointed at, from the map or from the initiative order: a steady ring,
       not a pulse, so it reads as "this one" rather than competing with the
       turn marker. The token itself grows a little, which is what makes a
       crowded map findable under the pointer. */
    const hovered = ui.hover === it;
    if (hovered) {
      ctx.save();
      ctx.beginPath();
      tokenArc(ctx, p.x, p.y, r + Math.max(7, 9 * z), 0, 7);
      ctx.strokeStyle = 'rgba(255,250,240,.85)';
      ctx.lineWidth = Math.max(1.5, 2 * z);
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.restore();
    }

    if (onTurn || badly) {
      pulsing = true;
      const beat = pulse(onTurn ? 1.6 : 2.2);
      // Whose turn it is wins the colour: it is the more useful fact.
      const hue = onTurn ? '255,215,0' : '200,60,50';
      const spread = r * (onTurn ? 0.55 : 0.42) * (0.55 + beat * 0.45);
      const gr = ctx.createRadialGradient(p.x, p.y, r * 0.7, p.x, p.y, r + spread);
      gr.addColorStop(0, `rgba(${hue},${(onTurn ? 0.36 : 0.30) * (0.45 + beat * 0.55)})`);
      gr.addColorStop(1, `rgba(${hue},0)`);
      ctx.beginPath();
      tokenArc(ctx, p.x, p.y, r + spread, 0, 7);
      ctx.fillStyle = gr;
      ctx.fill();
    }

    /* A ghost — Invisible, Intangible — is the body see-through and an
       outline that is not. The outline is the part that says "it is still
       here", so it is the part that stays solid. */
    ctx.save();
    if (fx.ghost) ctx.globalAlpha *= GHOST_ALPHA[fx.ghost];
    /* Its picture (S1): clipped to the disc, under the ring and everything
       else. No image yet, or none in this browser, and it is the plain disc.
       With a picture there is no colour disc behind it, so a picture's
       transparent parts show the map (user, 2026-11-30). */
    const artImg = it.art?.key ? imageFor(urlForImage({ src: 'local', key: it.art.key })) : null;
    ctx.beginPath(); tokenArc(ctx, p.x, p.y, r, 0, 7);
    if (!artImg) { ctx.fillStyle = it.color; ctx.fill(); }
    if (artImg) {
      ctx.save();
      ctx.beginPath(); tokenArc(ctx, p.x, p.y, r, 0, 7); ctx.clip();
      // Flipped (S17): the picture mirrors about the token's centre; nothing else does.
      if (it.flip) { ctx.translate(2 * p.x, 0); ctx.scale(-1, 1); }
      const q = artRect(it.art, r, artImg.naturalWidth, artImg.naturalHeight);
      ctx.drawImage(artImg, p.x + q.x, p.y + q.y, q.w, q.h);
      ctx.restore();
    }
    ctx.lineWidth = Math.max(1.5, 2 * z);
    ctx.strokeStyle = P.tokenEdge; ctx.stroke();
    ctx.beginPath(); tokenArc(ctx, p.x, p.y, Math.max(1, r - Math.max(2, 3 * z)), 0, 7);
    ctx.strokeStyle = P.tokenInner; ctx.lineWidth = 1; ctx.stroke();
    if (narratorMark) {
      ctx.setLineDash([4, 3]); ctx.strokeStyle = P.narrator;
      ctx.beginPath(); tokenArc(ctx, p.x, p.y, r + 3, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    }
    // A token wears its mark if it has one: a shape, an emoji, or its initials.
    const initials = (it.name || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
    const mark = artImg ? '' : String(it.glyph || '').trim() || initials;   // a picture replaces the mark
    ctx.fillStyle = lum(it.color) > .55 ? P.tokenInk : P.tokenInkLight;
    ctx.font = `700 ${Math.max(8, r * (it.glyph ? .95 : .75))}px Candara,'Segoe UI Emoji',sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (fx.flat) {
      // The mark lies down with the body, or a prone token reads as a
      // squashed circle with a standing letter in it.
      ctx.translate(p.x, p.y + 1);
      ctx.rotate(arcTilt);
      ctx.scale(1, arcSquash);
      ctx.fillText(mark, 0, 0);
    } else {
      ctx.fillText(mark, p.x, p.y + 1);
    }
    ctx.restore();

    if (fx.ghost) {
      ctx.save();
      ctx.beginPath();
      tokenArc(ctx, p.x, p.y, r + Math.max(1.5, 2 * z), 0, 7);
      ctx.strokeStyle = 'rgba(214,232,255,.92)';
      ctx.lineWidth = Math.max(1.3, 1.7 * z);
      ctx.setLineDash(GHOST_DASH[fx.ghost]);
      ctx.lineDashOffset = ghostCrawl(clock(), still);
      ctx.stroke();
      ctx.restore();
    }

    /* Bleeding: drops off the bottom of the body, in front of the disc and
       behind the pips and the name, which are what you came to read. */
    if (fx.drip) {
      ctx.save();
      for (const d of drops(clock(), still)) {
        const s = Math.max(1.4, d.size * r);
        const dx = p.x + d.x * r, dy = p.y + d.y * ry;
        ctx.globalAlpha = d.alpha;
        // A drop is a circle with a point on top: the arc's two ends meet at
        // the tip.
        ctx.beginPath();
        ctx.moveTo(dx, dy - s * 2.1);
        ctx.arc(dx, dy, s, -Math.PI * 0.2, Math.PI * 1.2);
        ctx.closePath();
        ctx.fillStyle = '#a3161a';
        ctx.fill();
        ctx.strokeStyle = 'rgba(40,0,0,.6)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    }

    /* Health as a ring around the token: a full circle at full wounds, closing
       anticlockwise as they are taken, green through amber to red on the way
       down. It sits outside the token so the mark underneath stays readable,
       and only a token with a wound ceiling has one — a plain tally has no
       fraction to draw. */
    let ringMax = 0, ringLeft = 0;
    if (it.hpMax > 0) {
      ringMax = it.hpMax;
      ringLeft = Math.max(0, it.hpMax - (it.taken || 0));
    } else if (it.charId) {
      // A character's wounds live on the sheet, not the token, so read them
      // there. The ring then follows damage taken anywhere — card, rail, roll.
      const ch = state.chars.find(c => c.id === it.charId);
      if (ch?.res?.hp) {
        ringMax = woundsMax(ch);
        ringLeft = Math.max(0, Math.min(ringMax, ch.res.hp.current ?? ringMax));
      }
    } else {
      const rv = roomVitals(it);
      if (rv && rv.woundsMax > 0) { ringMax = rv.woundsMax; ringLeft = Math.min(ringMax, rv.woundsCur); }
    }

    /* Whose health a player may see is one rule (R10, tokenhealth.js), asked
       here too so the Narrator's Player view previews it. */
    const healthSeen = healthReadable(it, isPlayerMode() || state.playerView);
    if (ringMax > 0 && healthSeen) {
      const frac = Math.max(0, Math.min(1, ringLeft / ringMax));
      const rr = r + Math.max(4, 5 * z);
      const lw = Math.max(2, 3.2 * z);
      const TOP = -Math.PI / 2;

      ctx.beginPath();
      tokenArc(ctx, p.x, p.y, rr, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(8,10,12,.5)';
      ctx.lineWidth = lw;
      ctx.stroke();

      if (frac > 0) {
        ctx.beginPath();
        tokenArc(ctx, p.x, p.y, rr, TOP, TOP + Math.PI * 2 * frac);
        ctx.strokeStyle = healthColor(frac);
        ctx.lineWidth = lw;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.lineCap = 'butt';
      }
    }

    /* In cover: a shield arc across the lower edge, drawn in the token's own
       ink so it reads as something the token is behind rather than another
       badge stuck on it. Cover is a token flag, not a condition — it is not in
       conditions.json, and inventing one would put it in the picker, in the
       clearing rules and in Press On, all of which would be wrong. */
    if (it.cover) {
      ctx.save();
      ctx.beginPath();
      tokenArc(ctx, p.x, p.y, r + Math.max(2, 2.5 * z), Math.PI * 0.18, Math.PI * 0.82);
      ctx.strokeStyle = 'rgba(150,190,225,.92)';
      ctx.lineWidth = Math.max(2.5, 4 * z);
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }

    /* Armor, top right: a shield with the value in it. The ring already says
       how hurt something is, so the number that used to sit here was saying it
       twice. Armor is the thing the ring cannot show. */
    const armour = healthSeen ? armourOf(it) : 0;
    if (armour > 0) {
      const bx = p.x + r * .74, by = p.y - ry * .74, br = Math.max(7, 9 * z);
      shieldPath(ctx, bx, by, br);
      ctx.fillStyle = 'rgba(28,46,66,.95)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(150,190,225,.9)';
      ctx.lineWidth = Math.max(1, 1.2 * z);
      ctx.stroke();
      ctx.fillStyle = '#dceaf7';
      ctx.font = `700 ${Math.max(7, br * .95)}px Consolas, ui-monospace, monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(armour), bx, by + br * .06);
    }

    /* Something at zero wounds is worth seeing without reading the ring. */
    if (ringMax > 0 && ringLeft <= 0) {
      const bx = p.x - r * .74, by = p.y - ry * .74, br = Math.max(6, 8 * z);
      ctx.beginPath(); ctx.arc(bx, by, br, 0, 7);
      ctx.fillStyle = 'rgba(20,20,20,.94)'; ctx.fill();
      ctx.strokeStyle = P.tokenEdge; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#ff9090';
      ctx.font = `700 ${Math.max(8, br * 1.1)}px Consolas, ui-monospace, monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('✕', bx, by + 1);
    }

    /* A note, on the right-hand edge: a small parchment dot that says "there
       is something written about this one" and nothing more. The words are on
       the hover plate and the card. Only for whoever may read the note — a dot
       a player can see and never open would be a secret announced. */
    if (hasAnyNote(it) && noteReadable(it, isPlayerMode() || state.playerView, PLAYER_CHAR_ID)) {
      const nr = Math.max(2.6, 3.4 * z);
      ctx.beginPath();
      ctx.arc(p.x + r * .98, p.y + ry * .28, nr, 0, 7);
      ctx.fillStyle = '#ead9a6';
      ctx.fill();
      ctx.strokeStyle = 'rgba(8,10,12,.8)';
      ctx.lineWidth = Math.max(1, 1.1 * z);
      ctx.stroke();
    }

    /* A stance held (B11), top left: a gold diamond, the mirror of the Armor
       shield top right, with the stance's first letter (or how many, when
       there are several) in a plain bold face so G never reads as 6. Orange
       when over the cap. The down mark owns this corner while it shows. The
       same reading as the character chip (stancePip). */
    const holder = it.charId ? state.chars.find(c => c.id === it.charId) : null;
    const st = holder ? stancePip(holder) : null;
    const down = ringMax > 0 && ringLeft <= 0;
    if (st && !down && z > .35) {
      const sr = Math.max(7, 9 * z);
      const sx = p.x - r * .74, sy = p.y - ry * .74;
      ctx.beginPath();
      ctx.moveTo(sx, sy - sr); ctx.lineTo(sx + sr, sy); ctx.lineTo(sx, sy + sr); ctx.lineTo(sx - sr, sy);
      ctx.closePath();
      ctx.fillStyle = 'rgba(52,40,14,.96)';
      ctx.fill();
      ctx.strokeStyle = st.over ? '#ff9060' : '#d8b048';
      ctx.lineWidth = Math.max(1, 1.2 * z);
      ctx.stroke();
      ctx.fillStyle = st.over ? '#ffc0a0' : '#f6dd8a';
      ctx.font = `800 ${Math.max(7, sr * .95)}px system-ui, 'Segoe UI', Arial, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(st.count > 1 ? String(st.count) : st.text.charAt(0).toUpperCase(), sx, sy + sr * .06);
    }

    /* Conditions as pips along the bottom edge, so a glance at the token says
       what is on it. Beyond six they stop being readable, so the rest become a
       count. */
    if (conds.length && z > .35) {
      const shown = conds.slice(0, 6);
      const pr = Math.max(3, 4.2 * z);
      const gap = pr * 2.5;
      const total = (shown.length - 1) * gap;
      // Along the bottom edge of the disc, which is now a circle on both grids.
      const by = p.y + ry + pr + Math.max(2, 2.5 * z);
      shown.forEach((c, i) => {
        const bx = p.x - total / 2 + i * gap;
        const cs = conditionLook(c, conditionStyle(c));
        ctx.beginPath(); ctx.arc(bx, by, pr, 0, 7);
        ctx.fillStyle = cs.fill;
        ctx.fill();
        ctx.strokeStyle = cs.ink;
        ctx.lineWidth = Math.max(1, 1.1 * z);
        ctx.stroke();
      });
      if (conds.length > shown.length) {
        ctx.fillStyle = P.plateInk;
        ctx.font = `700 ${Math.max(7, 9 * z)}px Consolas, ui-monospace, monospace`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(`+${conds.length - shown.length}`, p.x + total / 2 + pr * 1.8, by);
      }
      ctx.textAlign = 'center';
    }

    if (z > .45 && it.name) {
      // Drop the plate below the condition pips when the token wears any.
      const pipRoom = (conds.length && z > .35) ? Math.max(3, 4.2 * z) * 2 + Math.max(2, 2.5 * z) : 0;
      const top = p.y + ry + 3 + pipRoom;
      ctx.font = `600 ${Math.max(9, 11.5 * z)}px Candara,sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const tw = ctx.measureText(it.name).width;
      ctx.fillStyle = P.plate;
      ctx.fillRect(p.x - tw / 2 - 4, top, tw + 8, 14 * z + 3);
      ctx.fillStyle = P.plateInk;
      ctx.fillText(it.name, p.x, top + 1 + (14 * z + 3) / 2 - 1);
    }

    /* Noted, not drawn. The plate has to come after the darkness mask or the
       fog dims it — at 0.97 alpha in player view it would be invisible — and
       after every layer, or a token above it paints over the top. */
    if (hovered) hoverPlate = { it, p, r };
    // Back on its feet, so the next token, and anything else using
    // tokenArc, is drawn round.
    bodyShape(null);
  }
  /* A placed object (B18), and an old lamp drawn as a lamp object. Players
     see them too now: a lamp or a torch is a thing in the room, not only the
     Narrator's mark for where light comes from. In a player's dark it is
     left out like any fixture (hiddenInDark), and a Narrator-only one never
     reaches them. */
  else if (fixtureLike(it)) {
    const p = w2s(it.x, it.y);
    drawFixture(ctx, it, { sx: p.x, sy: p.y, cell: g * z, iso: isoGrid(), P, mark: narratorMark ? P.narrator : null });
  }
}

/* The line from a flying token to the ground beneath it.

   Dashed rather than solid, because it is not a thing in the world; the ring
   at the bottom is the square the creature is over, which is what a narrator
   asking "can it reach me" needs to see. Below the ground plane it reads the
   same way upside down, for something swimming or burrowing. */
function drawTether(it) {
  const { ctx } = view;
  const P = mapPalette();
  const z = state.cam.z;
  const ground = w2s(it.x, it.y);
  // Up to the disc, not to the point it is lifted off, or the line stops short
  // of the token it is tethering on an isometric scene.
  const air = w2s(it.x, discY(it));
  const sr = standRadii(it);

  ctx.save();
  ctx.strokeStyle = P.accent;
  ctx.globalAlpha = .55;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(ground.x, ground.y);
  ctx.lineTo(air.x, air.y);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.restore();

  /* Where it really is. The same mark a token standing on the ground leaves,
     at the same size and in the same ink, so flying is not a second visual
     language to learn: the mark on the floor is where it IS, and the picture
     above it is where to look. */
  drawStandMark(ctx, ground.x, ground.y, sr.rx * z, sr.ry * z, it.color, z);

  /* How far up, next to the line rather than on the token — the token already
     carries a name, a health ring and its pips. */
  const feet = Number(it.elev) || 0;
  const unit = state.scale?.unit || 'ft';
  const label = `${feet > 0 ? '+' : ''}${feet} ${unit}`;
  ctx.save();
  ctx.font = '600 10px Candara, sans-serif';
  const tw = ctx.measureText(label).width;
  const mx = (ground.x + air.x) / 2 + sr.rx * z * .5 + 6;
  const my = (ground.y + air.y) / 2;
  ctx.fillStyle = P.label;
  ctx.fillRect(mx - 3, my - 8, tw + 6, 16);
  ctx.fillStyle = P.accent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, mx, my);
  ctx.restore();
}

function drawSelection(it) {
  // An image draws its own box, with the resize handles; see backdrop.js.
  if (it.kind === 'image') return;
  const { ctx } = view;
  const z = state.cam.z;
  ctx.save();
  ctx.strokeStyle = mapPalette().accent; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5;
  const box = itemBounds(it);
  if (it.kind === 'token') {
    // Selected where it is drawn, not where it stands: a flying token is above
    // its own square, and so is an isometric one lifted off its shadow.
    const p = w2s(it.x, discY(it));
    const r = discR(it) * z + 4;
    ctx.beginPath();
    // A prone token's selection lies down with it.
    bodyShape(fxOf(it)); tokenArc(ctx, p.x, p.y, r); bodyShape(null);
    ctx.stroke();
  } else if (fixtureLike(it)) {
    /* Its footprint on the floor, and on an iso map the box it stands up in. */
    const foot = footprintCorners(it, state.grid).map(q => w2s(q.x, q.y));
    const up = standHeight(it, state.grid) * z;
    ctx.beginPath();
    for (const lift of up ? [0, up] : [0]) {
      foot.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y - lift) : ctx.moveTo(q.x, q.y - lift)));
      ctx.closePath();
    }
    if (up) {
      for (const q of [foot[1], foot[3]]) { ctx.moveTo(q.x, q.y); ctx.lineTo(q.x, q.y - up); }
    }
    ctx.stroke();
  } else if (box) {
    const a = w2s(box.x, box.y);
    ctx.strokeRect(a.x - 4, a.y - 4, box.w * z + 8, box.h * z + 8);
  }
  ctx.restore();
}

/* The pencil's brush circle: where the pointer is, if it is over the map and
   the pencil is the tool. tools.js keeps the point current; a repaint with no
   point (the pointer left, or a touch has lifted) draws nothing. */
let brushPt = null;
let rafOn = false; // a ping animation is running
export function setBrushPoint(x, y) {
  const was = !!brushPt;
  brushPt = Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
  return was || !!brushPt;
}

function drawBrush() {
  const r = brushRadius(state.tool, state.drawMode, +document.getElementById('drawWidth')?.value, state.cam.z);
  if (!brushPt || !r) return;
  const { ctx } = view;
  ctx.save();
  // A light ring inside a dark one reads on a dark map and on a light one.
  ctx.beginPath(); ctx.arc(brushPt.x, brushPt.y, r + .75, 0, 7);
  ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.beginPath(); ctx.arc(brushPt.x, brushPt.y, r, 0, 7);
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
}

function drawTemp() {
  const { ctx } = view;
  const temp = ui.temp;
  const P = mapPalette();
  const z = state.cam.z;
  ctx.save();
  ctx.globalAlpha = .55;
  if (temp.kind === 'marquee') {
    const p = w2s(temp.x, temp.y);
    ctx.globalAlpha = .16;
    ctx.fillStyle = P.accent;
    ctx.fillRect(p.x, p.y, temp.w * z, temp.h * z);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = P.accent;
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1;
    ctx.strokeRect(p.x, p.y, temp.w * z, temp.h * z);
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }
  if (temp.kind === 'roomAdd' || temp.kind === 'roomCut') {
    /* Every cell the drag covers, drawn as the shape that cell actually is.
       The preview is then the same thing the release will do, on either grid,
       rather than a rectangle that happens to line up on one of them. */
    ctx.beginPath();
    for (let cx = temp.c0x; cx <= temp.c1x; cx++) {
      for (let cy = temp.c0y; cy <= temp.c1y; cy++) cellPath(ctx, cx, cy);
    }
    ctx.fillStyle = temp.kind === 'roomCut' ? P.roomCut : P.roomAdd;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = temp.kind === 'roomCut' ? P.roomCutLine : P.roomAddLine;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  else if (temp.kind === 'shape') {
    const p = w2s(temp.x, temp.y);
    // What you are dragging is what you will get, fill included. A preview
    // that filled a shape the release will draw as an outline is lying.
    if (hasFill(temp)) {
      ctx.fillStyle = temp.color;
      ctx.fillRect(p.x, p.y, temp.w * z, temp.h * z);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = temp.color;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(p.x, p.y, temp.w * z, temp.h * z);
  }
  else if (temp.kind === 'ellipse') {
    const p = w2s(temp.x + temp.w / 2, temp.y + temp.h / 2);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, Math.abs(temp.w / 2) * z, Math.abs(temp.h / 2) * z, 0, 0, 7);
    if (hasFill(temp)) { ctx.fillStyle = temp.color; ctx.fill(); }
    ctx.strokeStyle = temp.color; ctx.lineWidth = 1.5; ctx.globalAlpha = .8;
    ctx.stroke();
  }
  else if (temp.kind === 'line') {
    const a = w2s(temp.x, temp.y), b = w2s(temp.x2, temp.y2);
    const wdt = (temp.width || 3) * z;
    ctx.strokeStyle = temp.color; ctx.lineWidth = wdt; ctx.globalAlpha = .8;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    // An arrow being dragged has to point, or you cannot tell which end is
    // which until you let go.
    if (temp.arrow) {
      const [c1, c2] = arrowHead(a.x, a.y, b.x, b.y, Math.max(9, wdt * 3.4));
      ctx.beginPath();
      ctx.moveTo(b.x, b.y); ctx.lineTo(c1.x, c1.y); ctx.lineTo(c2.x, c2.y);
      ctx.closePath();
      ctx.fillStyle = temp.color;
      ctx.fill();
    }
  }
  else if (temp.kind === 'stroke') {
    ctx.strokeStyle = temp.color; ctx.lineWidth = (temp.width || 3) * z; ctx.globalAlpha = .9;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    const p0 = w2s(temp.pts[0][0], temp.pts[0][1]);
    ctx.moveTo(p0.x, p0.y);
    for (let i = 1; i < temp.pts.length; i++) { const p = w2s(temp.pts[i][0], temp.pts[i][1]); ctx.lineTo(p.x, p.y); }
    if (temp.closed) {
      ctx.closePath();
      if (hasFill(temp)) {
        ctx.save();
        ctx.globalAlpha = ctx.globalAlpha * fillAlpha(temp);
        ctx.fillStyle = temp.color;
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.stroke();

    /* The corners that are already placed, so a polygon in progress says which
       points are committed and which one is only following the pointer. The
       first is ringed, because clicking it is how you close the shape and a
       target you cannot see is not a target. */
    if (temp.closed) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = temp.color;
      for (let i = 0; i < temp.pts.length - 1; i++) {
        const p = w2s(temp.pts[i][0], temp.pts[i][1]);
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(2, 3 * z), 0, 7);
        ctx.fill();
      }
      const first = w2s(temp.pts[0][0], temp.pts[0][1]);
      ctx.beginPath();
      ctx.arc(first.x, first.y, Math.max(5, 7 * z), 0, 7);
      ctx.strokeStyle = mapPalette().accent;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.restore();
}

const PING_MS = 1400;

function drawPings() {
  const { ctx } = view;
  const z = state.cam.z;
  const P = mapPalette();
  const t = performance.now();
  for (const p of ui.pings) {
    const age = (t - p.t0) / PING_MS;
    if (age > 1) continue;
    const sp = w2s(p.x, p.y);
    ctx.save();
    for (const ph of [age, Math.max(0, age - .25)]) {
      ctx.globalAlpha = (1 - ph) * .8;
      ctx.strokeStyle = P.accent; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, 6 + ph * 46 * Math.max(.6, z), 0, 7); ctx.stroke();
    }
    ctx.globalAlpha = .9; ctx.fillStyle = P.accent;
    ctx.beginPath(); ctx.arc(sp.x, sp.y, 3, 0, 7); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function addPing(x, y) {
  ui.pings.push({ x, y, t0: performance.now() });
  if (rafOn) return;
  rafOn = true;
  const step = () => {
    const t = performance.now();
    for (let i = ui.pings.length - 1; i >= 0; i--) if (t - ui.pings[i].t0 > PING_MS) ui.pings.splice(i, 1);
    draw();
    if (ui.pings.length) requestAnimationFrame(step);
    else { rafOn = false; requestDraw(); }
  };
  requestAnimationFrame(step);
}
