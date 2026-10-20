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

  // Maps are image items since G1.4, and a map layer is a layer like any other.
  const maps = [
    { id: 'm1', kind: 'image', layerId: 'map', mapId: 'shown' },
    { id: 'm2', kind: 'image', layerId: 'gm', mapId: 'the-vault' },
    { id: 'm3', kind: 'image', layerId: 'off', mapId: 'next-floor' },
  ];
  is(shareableItems(maps, layers, new Set(['m2'])).map(i => i.id), ['m1'],
    'a map on a narrator-only or hidden layer does not go, not even as a marker: only a token takes a turn');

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

/* ---- 11–13. recovery, one rule for both apps ---- */

{
  const { pressOnGains, conditionsCleared, conditionClearedBy, recoverManaTo } =
    await import('../../scripts/check20/rules.js');

  // Press On
  is(pressOnGains({ healRoll: 4, survival: 3, repairRoll: 2, crafting: 5 }), { heal: 7, repair: 7 },
    'healing adds Survival and repair adds Crafting');
  is(pressOnGains({ healRoll: 1, survival: -4, repairRoll: 1, crafting: -4 }), { heal: 0, repair: 1 },
    'healing never goes below 0, a rolled repair never below 1');
  is(pressOnGains({ survival: 5, crafting: 5 }), { heal: 0, repair: 0 }, 'a part with no roll gives nothing');

  // Long Rest, by the rulebook's durations
  const { readFileSync } = await import('node:fs');
  const data = JSON.parse(readFileSync(new URL('../../data/conditions.json', import.meta.url), 'utf8'));
  const dur = n => data.find(c => c.name === n)?.duration || '';
  for (const c of data) {
    ok(['press', 'rest', 'never'].includes(conditionClearedBy(c.name, c.duration)), `${c.name} has a recovery tier`);
  }
  const { gone, keep } = conditionsCleared(['Bleeding', 'Concussion', 'Broken', 'Injured'], 'rest', dur);
  is(gone, ['Bleeding', 'Concussion'], 'a long rest clears what lasts a minute and what lasts until a rest');
  is(keep, ['Broken', 'Injured'], 'and leaves six weeks of Broken, and Injured, which healing ends');
  is(conditionsCleared(['Bleeding', 'Concussion'], 'press', dur).gone, ['Bleeding'], 'Press On clears only the short ones');
  is(conditionClearedBy('Newly Written', 'Until a Long Rest'), 'rest', 'one not in the table is read from its text');
  is(conditionClearedBy('Newly Written', 'Lasts a while'), 'never', 'and left alone when the text is unclear');

  // Recover Mana
  is(recoverManaTo(1, 4, 2), { current: 3, gained: 2, full: false }, 'the roll comes back as Mana');
  is(recoverManaTo(3, 4, 9).current, 4, 'never past the maximum');
  is(recoverManaTo(2, 4, -3), { current: 2, gained: 0, full: false }, 'a roll under zero recovers nothing and drains nothing');
  ok(recoverManaTo(4, 4, 5).full, 'full is said when it was already full');
  is(recoverManaTo(-2, 4, 1).current, 1, 'a current below zero is floored first');
}

/* ---- 15. the turn order and PL² wounds, written once ---- */

{
  const rules = await import('../../scripts/check20/rules.js');
  const enc = await import('../scripts/encounter.js');
  const party = await import('../scripts/party.js');
  ok(enc.groupedOrder === rules.groupedOrder, "encounter.js's groupedOrder is the shared one, not a copy");
  ok(party.minionWounds === rules.woundsFromPL, "and party.js's minionWounds is the shared PL² rule");
  is([0, 1, 3, 5, 2.6, 'x'].map(rules.woundsFromPL), [1, 1, 9, 25, 9, 1], 'PL squared, rounded, never under 1');

  // chat-cards.js hands over to window.Check20 when it is there.
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../../scripts/chat-cards.js', import.meta.url), 'utf8');
  const fnSrc = src.match(/function groupedTurnOrder\(encounter\) \{[\s\S]*?\r?\n\}/)?.[0];
  const theirs = new Function('window', `${fnSrc}; return groupedTurnOrder;`)({ Check20: { groupedOrder: () => 'shared' } });
  is(theirs([]), 'shared', 'the companion delegates to the shared rule once the bridge has loaded');
  const list = [
    { id: 'a', type: 'player', initiative: 12 }, { id: 'b', type: 'enemy', initiative: 15 },
    { id: 'c', type: 'npc', initiative: 9 }, { id: 'd', initiative: 3 }, { id: 'e', type: 'foe', initiative: 20 },
  ];
  const fallback = new Function('window', `${fnSrc}; return groupedTurnOrder;`)({});
  is(fallback(list), rules.groupedOrder(list), 'and its fallback agrees with the shared rule, names and all');
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
