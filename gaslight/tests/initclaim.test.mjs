/* A player sets their own initiative (user, 2026-12-23).
 *
 *   node tests/initclaim.test.mjs
 *
 * scripts/check20/initclaim.js is pure: what a player writes, and how the
 * Narrator's table puts it in the order. The windows are wiring, checked by
 * reading the files.
 */

import { clampInit, initMove, applyInitClaim } from '../../scripts/check20/initclaim.js';
import { readFileSync } from 'node:fs';

let pass = 0, fail = 0;
const fails = [];
const is = (actual, expected, what) => {
  if (JSON.stringify(actual) === JSON.stringify(expected)) pass++;
  else { fail++; fails.push(`${what}: got ${JSON.stringify(actual)}, wanted ${JSON.stringify(expected)}`); }
};
const ok = (cond, what) => { if (cond) pass++; else { fail++; fails.push(what); } };
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

is(clampInit('17'), 17, 'a typed number');
is(clampInit(250), 99, 'too high is capped');
is(clampInit('x'), 0, 'not a number reads as 0');
is(initMove(14.6, 'Bryn', 5), { initVal: 15, initName: 'Bryn', initAt: 5 }, 'what a player writes');

{
  const init = { list: [{ name: 'Goblin', val: 12, itemId: 'g1' }], turn: 0, round: 1 };
  ok(applyInitClaim(init, 'u1', initMove(18, 'Bryn', 100), { id: 't1', name: 'Bryn' }), 'a new player joins the order');
  is(init.list.map(c => c.name), ['Bryn', 'Goblin'], 'highest first');
  is(init.list[0].itemId, 't1', 'tied to their token');
  ok(!applyInitClaim(init, 'u1', initMove(18, 'Bryn', 100)), 'the same claim read again changes nothing');
  init.list[0].val = 5;   // the Narrator changes it by hand later
  ok(!applyInitClaim(init, 'u1', initMove(18, 'Bryn', 100)), 'a reload does not undo the Narrator');
  ok(applyInitClaim(init, 'u1', initMove(9, 'Bryn', 200)), 'a newer claim changes it');
  is(init.list.map(c => [c.name, c.val]), [['Goblin', 12], ['Bryn', 9]], 'and the order resorts');
}

{
  const init = { list: [{ name: 'Ana', val: 10, itemId: 't2' }] };
  applyInitClaim(init, 'u2', initMove(15, 'Ana', 50), { id: 't2' });
  is(init.list.length, 1, 'already in by token: changed, not added twice');
  is([init.list[0].val, init.list[0].uid], [15, 'u2'], 'and now theirs');
  const byName = { list: [{ name: 'Cy', val: 3 }] };
  applyInitClaim(byName, 'u3', initMove(11, 'Cy', 50));
  is(byName.list.length, 1, 'a Companion player with no token is matched by name');
}

{
  const init = { list: [], clearedAt: 300 };
  ok(!applyInitClaim(init, 'u1', initMove(18, 'Bryn', 200)), 'a claim from before Clear is ignored');
  ok(applyInitClaim(init, 'u1', initMove(18, 'Bryn', 400)), 'one after it counts');
  ok(!applyInitClaim(init, 'u1', { note: 'x' }), 'a moves document with no initiative is ignored');
}

ok(read('../scripts/sync.js').includes('onInitClaim?.(uid, move'), 'the table reads it off the moves document');
ok(read('../scripts/initiative.js').includes("'Set mine'") && read('../scripts/initiative.js').includes('clearedAt: Date.now()'), 'a player sets theirs at the table; Clear stamps the time');
ok(read('../../scripts/active-sheet.js').includes('sendInitiative(r.total)') && read('../../companion/active-sheet.html').includes('id="player-init-val"'), 'the Companion sends a roll and an edit');
ok(read('../../companion/service-worker.js').includes('check20/initclaim.js'), 'the Companion precaches it');

console.log(`${pass} passed, ${fail} failed`);
for (const f of fails) console.log('FAIL: ' + f);
process.exit(fail ? 1 : 0);
