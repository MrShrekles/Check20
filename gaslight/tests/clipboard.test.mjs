/* Copy and paste of tokens (Ctrl+C, Ctrl+V).
 *
 *   node tests/clipboard.test.mjs
 */

import { readFileSync } from 'node:fs';
import { copyable, pasteCopies } from '../scripts/clipboard.js';

let pass = 0, fail = 0;
const fails = [];
function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
}
const ok = (cond, what) => { if (cond) pass++; else { fail++; fails.push(what); } };

const brute = {
  id: 'm1', kind: 'token', layerId: 'T', x: 100, y: 50, size: 1, name: 'Brute', color: '#a33',
  monster: { name: 'Brute', pl: 3 }, hpMax: 6, armor: 2, narrator: true,
  taken: 4, conditions: ['Bleeding'], condRounds: { Bleeding: 2 }, cover: true, movedAt: 9, note: 'hurt', playerNote: 'x',
};
const hero = { id: 'p1', kind: 'token', x: 0, y: 0, charId: 'c1' };
const phone = { id: 'p2', kind: 'token', x: 0, y: 0, playerUid: 'u1' };
const lamp = { id: 'l1', kind: 'lamp', x: 0, y: 0 };

ok(copyable(brute), 'a monster token can be copied');
ok(!copyable(hero) && !copyable(phone), "a party character's or a player's token cannot");
ok(!copyable(lamp) && !copyable(null), 'only tokens');

let n = 0;
const [c] = pasteCopies([brute, hero, lamp], { dx: 50, dy: 0, newId: () => `new${++n}` });
is(pasteCopies([brute, hero, lamp], { newId: () => 'x' }).length, 1, 'only the copyable ones are pasted');
is(c.id, 'new1', 'a new id');
is([c.x, c.y], [150, 50], 'moved over');
is([c.name, c.hpMax, c.armor, c.narrator, c.layerId, c.color, c.monster.pl], ['Brute', 6, 2, true, 'T', '#a33', 3], 'its stats, look and layer kept');
ok(!('taken' in c) && !('conditions' in c) && !('condRounds' in c) && !('cover' in c), 'it starts fresh: no damage, conditions or cover');
ok(!('note' in c) && !('playerNote' in c) && !('movedAt' in c), 'and no notes about the other one');
is(brute.taken, 4, 'the original is not touched');
ok(c.monster !== brute.monster, 'a deep copy');

const tools = readFileSync(new URL('../scripts/tools.js', import.meta.url), 'utf8');
ok(tools.includes('pasteCopies(clip.items') && tools.includes('remember(createAction(state.items, copies))'), 'Ctrl+V pastes as one undo');
const keys = readFileSync(new URL('../scripts/keymap.js', import.meta.url), 'utf8');
ok(keys.includes("'Ctrl + C, Ctrl + V'"), 'the key reference lists it');

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
