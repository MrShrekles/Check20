/* B12, Targeting: pick a token from an attack or spell, and the tray says how
 * far it is, its band, and whether the written range reaches. Shown, never
 * refused.
 *
 *   node tests/b12-targeting.test.mjs
 *
 * The maths is in ranges.js (groundPoint, tokenFeet, writtenRange,
 * targetReadout, targetTag), who may be picked in targeting.js (targetable,
 * tokenFor). Both reach no DOM. The same fight is laid out on a square and an
 * isometric grid and has to measure the same.
 */

import {
  parseBands, groundPoint, groundPath, tokenFeet, writtenRange, targetReadout, targetTag,
  pathFeet, scaleOf,
} from '../scripts/ranges.js';
import { state, ui, makeDefaultLayers } from '../scripts/state.js';
import { isoCenter } from '../scripts/geometry.js';
import { targetable, tokenFor } from '../scripts/targeting.js';
import { aimed } from '../scripts/sheethost.js';
import { rollMessage } from '../../scripts/check20/tray.js';
import * as inv from '../../scripts/check20/sheet/sections/inventory.js';
import * as sp from '../../scripts/check20/sheet/sections/spells.js';
import { makeCharacter } from '../scripts/character.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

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

const near = (a, b, what, eps = 1e-6) => ok(Math.abs(a - b) < eps, `${what} (got ${a}, wanted ${b})`);
/* Rounded to the cell, as the tray shows it. */
const cellFt = v => Math.round(v / 5) * 5;

const here = dirname(fileURLToPath(import.meta.url));
const GLOSS = JSON.parse(readFileSync(join(here, '../../data/glossary.json'), 'utf8'));
const bands = parseBands(GLOSS);
const FT = { per: 5, unit: 'ft' };
const g = 50;

/* ==== 1. the ground under an isometric grid ==== */
{
  is(groundPoint([30, 40]), [30, 40], 'a square grid is already the ground');
  is(groundPoint([30, 40, 15]), [30, 40, 15], 'height and all');
  state.grid = { type: 'iso', size: g };
  for (const [c, r] of [[0, 0], [1, 0], [0, 1], [3, -2], [-4, 5]]) {
    const p = isoCenter(c, r);
    is(groundPoint([p.x, p.y], true), [c * g, r * g], `iso cell (${c}, ${r}) stands on square cell (${c}, ${r})`);
  }
  const p = isoCenter(2, 1);
  is(groundPoint([p.x, p.y, 20], true), [2 * g, 1 * g, 20], 'height is carried through');
  is(groundPath([[0, 0], [g / 2, g / 4]], true), [[0, 0], [g, 0]], 'a path is turned point by point');
  is(groundPath([[1, 2]], false), [[1, 2]], 'and left alone on a square grid');
  state.grid = { type: 'square', size: g };
}

/* ==== 2. distance between two tokens ==== */
{
  const at = (cx, cy, extra = {}) => ({ x: cx * g + g / 2, y: cy * g + g / 2, size: 1, ...extra });
  const opt = { gridSize: g, per: 5 };
  is(tokenFeet(at(0, 0), at(1, 0), opt), 5, 'next door is 5 ft');
  is(tokenFeet(at(0, 0), at(0, 0), opt), 0, 'yourself is no distance');
  is(tokenFeet(at(0, 0), at(7, 0), opt), 35, 'seven cells is 35 ft');
  near(tokenFeet(at(0, 0), at(1, 1), opt), Math.hypot(5, 5), 'a diagonal is measured straight, as the ruler does');
  near(tokenFeet(at(0, 0), at(3, 4), opt), 25, 'three across and four down is 25 ft');
  is(tokenFeet(at(0, 0), at(1, 0), { gridSize: g, per: 10 }), 10, 'the scene scale counts: 10 ft a cell');
  is(tokenFeet(at(0, 0), at(1, 0), { gridSize: 80, per: 5 }), 5 * 50 / 80, 'and the grid size is what a cell is');

  // a size 2 token reaches out from its centre
  const big = { x: 2 * g, y: 1 * g, size: 2 };           // covers cells (1..2, 0..1)
  is(cellFt(tokenFeet(big, at(3, 0), opt)), 5, 'a size 2 token next to a size 1: 5 ft, touching');
  is(tokenFeet(at(3, 0), big, opt), tokenFeet(big, at(3, 0), opt), 'the same either way round');
  is(cellFt(tokenFeet(big, at(5, 0), opt)), 15, 'two cells further on is 15 ft');
  is(tokenFeet(big, { x: 3.5 * g, y: g, size: 1 }, opt), 5, 'square on to its side, exactly 5 ft');
  const big2 = { x: 4 * g, y: 1 * g, size: 2 };
  is(tokenFeet(big, big2, opt), 5, 'two size 2 tokens side by side are 5 ft apart');
  is(tokenFeet(at(0, 0, { size: 0.5 }), at(1, 0), opt), 5, 'a small token takes nothing off');
  is(tokenFeet(big, { x: 2 * g, y: 1 * g, size: 1 }), 0, 'never below nothing');

  // height
  is(tokenFeet(at(0, 0), at(4, 0, { elev: 30 }), opt), Math.hypot(20, 30), 'a target 30 ft up and 20 across is the hypotenuse');
  is(tokenFeet(at(0, 0, { elev: 30 }), at(0, 0, { elev: 30 }), opt), 0, 'two flyers at one height are level');
  is(tokenFeet(at(0, 0, { elev: 10 }), at(0, 0), opt), 10, 'straight down counts');

  ok(Number.isNaN(tokenFeet(null, at(0, 0), opt)), 'no token to aim from is no distance');

  // agrees with the ruler for one-cell tokens
  const a = at(0, 0), b = at(5, 3);
  near(tokenFeet(a, b, opt), pathFeet([[a.x, a.y], [b.x, b.y]], g, 5), 'the same number the ruler gives');
}

/* ==== 3. the same fight on a square and an isometric grid ==== */
{
  const pairs = [[[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 1]], [[2, 3], [7, 3]], [[0, 0], [4, 9]], [[-3, 2], [5, -6]]];
  for (const [[c1, r1], [c2, r2]] of pairs) {
    state.grid = { type: 'square', size: g };
    const sq = tokenFeet({ x: c1 * g + g / 2, y: r1 * g + g / 2 }, { x: c2 * g + g / 2, y: r2 * g + g / 2 }, { gridSize: g, per: 5 });
    state.grid = { type: 'iso', size: g };
    const p = isoCenter(c1, r1), q = isoCenter(c2, r2);
    const iso = tokenFeet({ x: p.x, y: p.y }, { x: q.x, y: q.y }, { gridSize: g, per: 5, iso: true });
    near(iso, sq, `cells (${c1},${r1}) to (${c2},${r2}): iso measures as square`);
  }
  const p = isoCenter(0, 0), q = isoCenter(1, 0);
  is(tokenFeet({ x: p.x, y: p.y }, { x: q.x, y: q.y }, { gridSize: g, per: 5, iso: true }), 5,
    'one diamond along a row is 5 ft (straight across the screen it would read 2.8)');
  // A size 2 token's centre is the corner shared by cells (0,0), (1,0), (0,1), (1,1).
  const bigAt = { x: 0, y: g / 4, size: 2 };
  const r = isoCenter(2, 0);
  const isoBig = tokenFeet(bigAt, { x: r.x, y: r.y, size: 1 }, { gridSize: g, per: 5, iso: true });
  near(isoBig, tokenFeet({ x: g, y: g, size: 2 }, { x: 2.5 * g, y: 0.5 * g, size: 1 }, { gridSize: g, per: 5 }),
    'a size 2 token on an iso grid measures as it does on a square one');
  is(cellFt(isoBig), 5, 'touching a size 1 beside it: 5 ft');
  near(pathFeet(groundPath([[p.x, p.y], [q.x, q.y]], true), g, 5), 5, 'and the ruler, on the ground, agrees');
  state.grid = { type: 'square', size: g };
}

/* ==== 4. the written range ==== */
{
  is(bands.map(b => [b.name, b.max]), [['Melee', 5], ['Reach', 10], ['Short', 50], ['Medium', 200], ['Long', 1000]],
    'the bands, from the glossary');
  const w = t => { const r = writtenRange(t, bands); return [r.kind, r.ft, r.band]; };
  is(w('Short'), ['ft', 50, 'Short'], 'Short reaches 50 ft');
  is(w('short'), ['ft', 50, 'Short'], 'whatever the case');
  is(w('Short Range'), ['ft', 50, 'Short'], '"Short Range" is Short');
  is(w('Melee'), ['ft', 5, 'Melee'], 'Melee is 5 ft');
  is(w('Reach'), ['ft', 10, 'Reach'], 'Reach is 10 ft');
  is(w('Medium'), ['ft', 200, 'Medium'], 'Medium reaches 200 ft');
  is(w('Long'), ['ft', 1000, 'Long'], 'Long reaches 1000 ft');
  is(w('Melee, Short'), ['ft', 50, 'Short'], 'a thrown weapon reaches its furthest');
  is(w('Touch'), ['ft', 5, 'Melee'], 'Touch is Melee');
  is(w('30 ft'), ['ft', 30, ''], 'a written number of feet');
  is(w('60feet'), ['ft', 60, ''], 'in any spelling');
  is(w('15 ft.'), ['ft', 15, ''], 'with a full stop');
  is(w('Self'), ['self', null, ''], 'Self has nothing to measure to');
  is(w('Visible'), ['open', null, ''], 'Visible sets no limit a map can check');
  is(w('Known'), ['open', null, ''], 'nor does Known');
  is(w('Global'), ['open', null, ''], 'nor Global');
  is(w('Banana'), ['unread', null, ''], 'something unreadable is said to be');
  is(w(''), ['none', null, ''], 'none written');
  is(w(undefined), ['none', null, ''], 'or none at all');
  is(writtenRange('Touch', []).ft, 5, 'Touch is 5 ft even with no glossary loaded');
}

/* ==== 5. what the tray says ==== */
{
  const rd = (ft, range, scale = FT) => targetReadout(ft, writtenRange(range, bands), bands, scale);
  let r = rd(35, 'Short');
  is([r.dist, r.band, r.verdict, r.head, r.note], [35, 'Short', 'in', '35 ft · Short', 'In range (Short, 50 ft)'], 'in range');
  r = rd(60, 'Short');
  is([r.verdict, r.head, r.note], ['out', '60 ft · Medium', 'Out of range (Short, 50 ft)'], 'out of range is said');
  r = rd(52, 'Short');
  is([r.dist, r.verdict], [50, 'in'], 'rounded to the cell first, so 52 ft reads 50 and is in');
  r = rd(Math.hypot(5, 5), 'Melee');
  is([r.dist, r.band, r.verdict], [5, 'Melee', 'in'], 'a diagonal neighbour is 5 ft and in Melee');
  r = rd(Math.hypot(10, 10), 'Reach');
  is([r.dist, r.verdict], [15, 'out'], 'two diagonals is 15 ft, out of Reach');
  r = rd(10, 'Melee');
  is([r.band, r.verdict], ['Reach', 'out'], 'a spear length away is Reach, out of Melee');
  r = rd(25, '30 ft');
  is([r.verdict, r.note], ['in', 'In range (30 ft)'], 'a written number');
  r = rd(1200, 'Long');
  is([r.band, r.verdict, r.head], ['', 'out', '1200 ft'], 'past every band there is no band to name');
  r = rd(400, 'Visible');
  is([r.verdict, r.note], ['open', 'Visible: no set limit'], 'Visible is never out');
  r = rd(5, 'Self');
  is([r.verdict, r.note], ['self', 'The range is Self'], 'Self says so');
  r = rd(20, 'Banana');
  is([r.verdict, r.head], ['', '20 ft · Short'], 'an unreadable range still gives the distance');
  r = rd(20, '');
  is([r.verdict, r.note], ['', 'No range written'], 'as does none');
  r = rd(NaN, 'Short');
  is([r.verdict, r.head], ['', ''], 'no token to aim from: no distance');
  ok(/no token/.test(r.note), 'and it says why');

  // a scene in other units: no bands, no verdict on a range written in feet
  r = rd(30, 'Short', { per: 10, unit: 'mi' });
  is([r.dist, r.band, r.verdict, r.head], [30, '', '', '30 mi'], 'miles: the distance only');
  ok(/written in ft/.test(r.note), 'and why there is no verdict');
  r = rd(30, 'Short', { per: 10, unit: 'feet' });
  is([r.band, r.verdict], ['Short', 'in'], '"feet" is feet');
  is(scaleOf({}).per, 5, 'the default scene is 5 ft a cell');

  is(targetTag(rd(35, 'Short')), '35 ft · Short', 'the card tag in range');
  is(targetTag(rd(60, 'Short')), '60 ft · Medium · out of range', 'and out of range');
  is(targetTag(rd(NaN, 'Short')), '', 'no tag with no distance');
}

/* ==== 6. who may be picked ==== */
{
  state.layers = makeDefaultLayers();
  state.playerView = false;
  const orc = { id: 'o', kind: 'token', x: 25, y: 25, name: 'Orc' };
  const ghost = { id: 'n', kind: 'token', x: 75, y: 25, name: 'Ghost', narrator: true };
  const lamp = { id: 'l', kind: 'lamp', x: 25, y: 25 };
  ok(targetable(orc), 'the Narrator may pick a token');
  ok(targetable(ghost), 'including a Narrator-only one');
  ok(!targetable(lamp), 'but not a lamp');
  ok(!targetable(null), 'nor nothing');
  state.playerView = true;
  ok(targetable(orc, { asPlayer: true }), 'a player may pick a token they see');
  ok(!targetable(ghost, { asPlayer: true }), 'not one hidden from them');
  const keyOf = it => `${Math.floor(it.x / g)},${Math.floor(it.y / g)}`;
  const lit = new Set(['0,0']);
  ok(targetable(orc, { asPlayer: true, lit, keyOf }), 'in a dark room, one standing in a lit cell may be picked');
  ok(!targetable({ ...orc, x: 125 }, { asPlayer: true, lit, keyOf }), 'one standing in the dark cannot be picked by a player');
  state.playerView = false;
  ok(targetable({ ...orc, x: 125 }, { asPlayer: false, lit, keyOf }), 'the Narrator sees through the dark');
  state.layers[2].visible = false;
  ok(!targetable(orc), 'a hidden Tokens group shows no tokens to pick');
  state.layers[2].visible = true;

  // the token a character aims from
  const a1 = { id: 't1', kind: 'token', charId: 'c1', x: 0, y: 0 };
  const a2 = { id: 't2', kind: 'token', charId: 'c1', x: 50, y: 0 };
  state.items = [orc, a1, a2];
  ui.sel.item = null;
  is(tokenFor('c1')?.id, 't1', 'their first token on the map');
  ui.sel.item = a2;
  is(tokenFor('c1')?.id, 't2', 'or the selected one, if it is theirs');
  ui.sel.item = orc;
  is(tokenFor('c1')?.id, 't1', 'not someone else\'s selection');
  is(tokenFor('nobody'), null, 'no token, no point to aim from');
  is(tokenFor(''), null, 'and no character, none either');
  ui.sel.item = null;
}

/* ==== 7. attacks and spells carry their range to the tray ==== */
{
  const ch = makeCharacter({ id: 'c1', name: 'Ada' });
  ch.conditions = [];
  const bow = { name: 'Bow', category: 'ranged', check: 'Agility', damage: '1d8', range: 'Medium', equipped: true };
  is(inv.attackRoll(ch, bow).opts.range, 'Medium', 'a weapon attack names its range');
  is(inv.attackRoll(ch, { ...bow, range: undefined }).opts.range, '', 'and an empty one when none is written');
  ok(!('range' in inv.itemRoll(ch, { name: 'Rope' }).opts), 'a plain item roll is no attack and gets no pick');

  const spell = { name: 'Ember', origin: 'Flame', effects: [{ intent: 'Surge', cost: 0, range: 'Short', effect: 'Fire.' }] };
  is(sp.castRollOf(ch, spell, spell.effects[0]).opts.range, 'Short', 'a spell names its range');

  const o = inv.attackRoll(ch, bow).opts;
  const withAim = aimed(ch, o);
  is(withAim.aim.range, 'Medium', 'the table host hands the tray an aim');
  state.items = [{ id: 'me', kind: 'token', charId: 'c1', x: 0, y: 0 }];
  is(withAim.aim.from()?.id, 'me', 'measured from this character\'s token');
  is(withAim.checks, o.checks, 'with everything else as it was');
  const plain = { desc: 'x' };
  is(aimed(ch, plain) === plain, true, 'a roll with no range gets no pick');

  // the card names the target
  const msg = rollMessage({ charName: 'Ada', label: 'Bow', mod: 2, target: 'Orc', tags: ['35 ft · Short'] });
  is([msg.target, msg.tags], ['Orc', ['35 ft · Short']], 'the roll message names the target and its distance');
  ok(!('target' in rollMessage({ charName: 'Ada', label: 'Check', mod: 0 })), 'and no target field when none was picked');
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
