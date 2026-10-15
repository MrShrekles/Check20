/* The order across scenes, conditions that count down, resting the party,
 * and the card a fight ends on.
 *
 *   node tests/order.test.mjs
 *
 * Its own file so it can be added to without colliding with logic.test.mjs;
 * tests/run.mjs runs every *.test.mjs in its own process. order.js has no
 * imports, and party.js reaches only state.js and tokenstats.js.
 */

import {
  itemLists, itemsEverywhere, itemForCombatant, renameTokensEverywhere,
  setDuration, dropDuration, roundsLeft, pruneDurations, tickDurations, expiryLine,
  fightSummary,
} from '../scripts/order.js';
import { restParty } from '../scripts/party.js';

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

/* ---- the order finds its tokens on any scene ---- */
{
  const live = [{ id: 'a', charId: 'vex', name: 'Vex' }, { id: 'b', name: 'Brute', hpMax: 8, taken: 2 }];
  const cellar = [{ id: 'c', name: 'Rat', hpMax: 2 }, { id: 'd', charId: 'oda', name: 'Oda' }];
  const st = {
    sceneId: 's1',
    items: live,
    // The open scene's shelf entry shares the live array; a stale copy of it
    // must not be searched either.
    scenes: [
      { id: 's1', items: [{ id: 'b', name: 'stale Brute' }] },
      { id: 's2', items: cellar },
    ],
  };

  is(itemLists(st).length, 2, 'the live scene and one shelf scene; the open scene\'s shelf copy is skipped');
  is(itemsEverywhere(st).map(i => i.id), ['a', 'b', 'c', 'd'], 'open scene first, then the shelf');
  is(itemForCombatant(st, { itemId: 'b' })?.name, 'Brute', 'a token on the open page is the live one, not the shelf copy');
  is(itemForCombatant(st, { itemId: 'c' })?.name, 'Rat', 'a token on another page is still found');
  is(itemForCombatant(st, { charId: 'oda' })?.id, 'd', 'a character\'s token on another page is found by charId');
  is(itemForCombatant(st, { charId: 'vex' })?.id, 'a', 'and on this page');
  is(itemForCombatant(st, { name: 'Lightning' }), null, 'a name typed into the order has no token');
  is(itemForCombatant(st, { itemId: 'gone' }), null, 'a token deleted from every page is nowhere');
  is(itemForCombatant({ items: [] }, { itemId: 'a' }), null, 'a table with no scenes list does not throw');

  // The same array on the shelf as live (the usual case between switches).
  const st2 = { sceneId: 's1', items: live, scenes: [{ id: 's1', items: live }, { id: 's2', items: cellar }] };
  is(itemsEverywhere(st2).length, 4, 'the live array is not counted twice');

  const moved = {
    sceneId: 's1',
    items: [{ id: 't1', charId: 'p', name: 'Old' }],
    scenes: [{ id: 's1', items: [] }, { id: 's2', items: [{ id: 't2', charId: 'p', name: 'Old' }, { id: 't3', name: 'Old' }] }],
  };
  is(renameTokensEverywhere(moved, 'p', 'New'), 2, 'the player\'s token is renamed on both pages');
  is(moved.scenes[1].items.map(i => i.name), ['New', 'Old'], 'and nobody else\'s token is touched');
  is(renameTokensEverywhere(moved, 'p', 'New'), 0, 'renaming to the same name touches nothing');
}

/* ---- conditions with a duration ---- */
{
  const ch = { name: 'Vex', conditions: ['Bleeding', 'Prone'] };
  setDuration(ch, 'Bleeding', 2);
  is(ch.conditions, ['Bleeding', 'Prone'], 'the conditions array keeps its shape');
  is(ch.condRounds, { Bleeding: 2 }, 'the duration sits beside it');
  ok(!ch.condClears, 'reminding is the default, so nothing is marked to clear');
  is(roundsLeft(ch, 'Bleeding'), 2, 'two rounds left');
  is(roundsLeft(ch, 'Prone'), 0, 'a condition with no duration reads 0');

  is(tickDurations([ch]), [], 'one round passes: nothing runs out yet');
  is(roundsLeft(ch, 'Bleeding'), 1, 'one left');
  const out = tickDurations([ch]);
  is(out.length, 1, 'the second round runs it out');
  is(out[0].name, 'Bleeding', 'Bleeding is what ran out');
  ok(!out[0].cleared, 'not cleared');
  is(ch.conditions, ['Bleeding', 'Prone'], 'REMIND, not remove: the condition is still on');
  ok(!ch.condRounds, 'and the countdown is gone, so it is not reported twice');
  is(tickDurations([ch]), [], 'the next round says nothing more about it');
  ok(/Still on/.test(expiryLine(out[0])), 'the line says it is still on');
  ok(/Vex/.test(expiryLine(out[0])), 'and whose it is');

  const tok = { name: 'Brute', conditions: ['Burning'] };
  setDuration(tok, 'Burning', 1, true);
  is(tok.condClears, { Burning: true }, 'set to clear when it runs out');
  const out2 = tickDurations([tok]);
  ok(out2[0]?.cleared, 'it is reported as cleared');
  is(tok.conditions, [], 'and it is off the token');
  ok(!tok.condRounds && !tok.condClears, 'with nothing left behind');
  ok(/cleared/.test(expiryLine(out2[0], 'The Brute')), 'the line says it was cleared');
  ok(/The Brute/.test(expiryLine(out2[0], 'The Brute')), 'using the name given');

  const many = { conditions: ['Slowed'] };
  setDuration(many, 'Slowed', 3);
  is(tickDurations([many], 2), [], 'a phone wrapping two rounds counts two');
  is(roundsLeft(many, 'Slowed'), 1, 'one left after two');
  is(tickDurations([many], 0), [], 'zero rounds counts nothing');
  is(roundsLeft(many, 'Slowed'), 1, 'still one');

  const hand = { conditions: ['Deaf', 'Blind'] };
  setDuration(hand, 'Deaf', 3);
  setDuration(hand, 'Blind', 3, true);
  hand.conditions = ['Blind'];   // taken off by hand
  pruneDurations(hand);
  is(hand.condRounds, { Blind: 3 }, 'a condition taken off by hand loses its countdown');
  is(tickDurations([hand], 5).map(x => x.name), ['Blind'], 'and only the one still on runs out');

  const reset = { conditions: ['Fear'] };
  setDuration(reset, 'Fear', 2, true);
  setDuration(reset, 'Fear', 4);
  is([reset.condRounds, reset.condClears], [{ Fear: 4 }, undefined], 'setting it again replaces the count and the clearing');
  setDuration(reset, 'Fear', 0);
  ok(!reset.condRounds, 'zero rounds takes the duration away');
  is(reset.conditions, ['Fear'], 'but not the condition');
  dropDuration({}, 'Fear');
  ok(true, 'dropping from a holder with no durations does not throw');

  const old = { conditions: ['Stunned'] };
  is(tickDurations([old, null, {}]), [], 'holders saved before durations existed tick to nothing');
  is(roundsLeft(old, 'Stunned'), 0, 'and read as no duration');
}

/* ---- resting the party ---- */
{
  const chars = [
    { name: 'Vex', rested: false },
    { name: 'Oda', rested: true },
    { name: 'Draft', draft: true },
    null,
  ];
  const rest = ch => {
    if (ch.rested) return null;
    ch.rested = true;
    return { gains: ['Wounds full'] };
  };
  const r = restParty(chars, rest);
  is(r.done.map(c => c.name), ['Vex'], 'everyone who could rest did');
  is(r.skipped.map(c => c.name), ['Oda'], 'someone who had already rested is reported, not rested twice');
  ok(!chars[2].rested, 'a draft is left alone, the way XP leaves it alone');

  const day = restParty(chars, ch => { ch.rested = false; });
  is(day.done.map(c => c.name), ['Vex', 'Oda'], 'an action with no answer counts as done: Reset Day');
  is(day.skipped, [], 'nobody skipped');
  is(restParty(null, rest), { done: [], skipped: [] }, 'no characters is nothing to do');
}

/* ---- the end of a fight ---- */
{
  const chars = {
    vex: { name: 'Vex', res: { hp: { current: 0, max: 8 } } },
    oda: { name: 'Oda', res: { hp: { current: 5, max: 8 } } },
  };
  const items = {
    b1: { name: 'Brute', hpMax: 6, taken: 6 },
    b2: { name: 'Brute 2', hpMax: 6, taken: 2 },
    m: { name: 'Marker' },
  };
  const look = {
    char: c => chars[c.charId] || null,
    item: c => items[c.itemId] || null,
  };
  const init = {
    round: 4,
    list: [
      { name: 'Vex', charId: 'vex' }, { name: 'Oda', charId: 'oda' },
      { name: 'Brute', itemId: 'b1' }, { name: 'Brute 2', itemId: 'b2' },
      { name: 'Marker', itemId: 'm' }, { name: 'Lightning' }, { name: 'Gone', itemId: 'nowhere' },
    ],
  };
  const s = fightSummary(init, look);
  is(s.rounds, 4, 'four rounds');
  is(s.down, ['Vex', 'Brute'], 'who was on no wounds: a character at 0 and a token at its ceiling');
  is(fightSummary({ list: [], round: 3 }, look), null, 'an empty order is not a fight, and gets no card');
  is(fightSummary({ list: [{ name: 'x' }] }, look).rounds, 1, 'a fight with no round set ran one');
  is(fightSummary({ list: [{ name: 'Oda', charId: 'oda' }], round: 2 }, look).down, [], 'nobody down is an empty list, not a guess');
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
