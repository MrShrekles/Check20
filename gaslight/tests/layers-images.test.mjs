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

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
