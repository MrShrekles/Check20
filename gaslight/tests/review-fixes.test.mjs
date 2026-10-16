/* The fixes from the cross-reference review of the table and the phone.
 *
 *   node tests/review-fixes.test.mjs
 *
 * One block per fix that can be checked without a browser. What each one is
 * for, and what is left to check by hand, is in docs/notes/review-fixes.md.
 */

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

/* ---- 3. a hidden layer's items do not leave the narrator's machine ---- */

{
  const layers = [
    { id: 'map', visible: true },
    { id: 'tok', visible: true },
    { id: 'off', visible: false },
    { id: 'gm', visible: true, narrator: true },
  ];
  const items = [
    { id: 'a', kind: 'token', layerId: 'tok', name: 'Brute', monster: 'Brute', note: 'boss' },
    { id: 'b', kind: 'token', layerId: 'gm', name: 'Ambusher', monster: 'Bandit', x: 40, y: 80 },
    { id: 'c', kind: 'stroke', layerId: 'gm', pts: [[0, 0], [1, 1]] },
    { id: 'd', kind: 'lamp', layerId: 'off' },
    { id: 'e', kind: 'token', layerId: 'gm', playerUid: 'u1', charId: 'pc1' },
    { id: 'f', kind: 'token', layerId: 'nowhere' },
    { id: 'g', kind: 'token', layerId: 'off', charId: 'pc2', name: 'Spy' },
  ];
  const out = shareableItems(items, layers, new Set(['b', 'g']));
  const ids = out.map(i => i.id);

  ok(ids.includes('a'), 'a token on a visible layer goes');
  ok(!('note' in out.find(i => i.id === 'a')), 'still without its note');
  ok(!ids.includes('c') && !ids.includes('d'), 'a drawing on a narrator layer, and a lamp on a hidden one, do not go');
  ok(!ids.includes('f'), 'nor does anything on a layer that is not there');
  ok(ids.includes('e'), "a player's own token goes, wherever the narrator has put it");

  const b = out.find(i => i.id === 'b');
  is(b, { id: 'b', kind: 'token', layerId: 'gm', foe: true },
    'a hidden foe in the order goes as a bare marker: no name, no position, no monster');
  is(out.find(i => i.id === 'g'), { id: 'g', kind: 'token', layerId: 'off', charId: 'pc2' },
    'a hidden character in the order keeps only what finds it');
  is(items[1].name, 'Ambusher', "the narrator's own copy is untouched");

  is(shareableItems(items).length, items.length, 'without the layers, everything goes, as before');
  is(shareableItems(items, layers).some(i => i.id === 'b'), false, 'and with no order, a hidden foe does not go at all');
}

/* ---- 7. the Cast reads every page, not only the open one ---- */

{
  const { castOf, makeMinion, minionWounds } = await import('../scripts/party.js');
  const { itemsEverywhere } = await import('../scripts/order.js');
  const imp = makeMinion({ name: 'Imp', pl: 3 });
  const away = { id: 't9', kind: 'token', minionOf: imp.id, hpMax: 9, taken: 4, conditions: ['Bleeding'] };
  const st = {
    sceneId: 's1', items: [],
    scenes: [{ id: 's1', items: [] }, { id: 's2', items: [away] }],
  };
  is(castOf({ minions: [imp] }, st.items)[0].hp, minionWounds(3), 'looking at the open page alone, a hurt minion elsewhere reads as whole');
  const cast = castOf({ minions: [imp] }, itemsEverywhere(st));
  is(`${cast[0].hp}/${cast[0].maxHp}`, '5/9', 'looking everywhere, it reports the body it has on the other page');
  is(cast[0].conditions.join(), 'Bleeding', 'and what is wrong with it');
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
