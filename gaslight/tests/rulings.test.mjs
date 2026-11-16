/* The rulings of 2026-11-15 (ROADMAP 1.3), one block each as they are built.
 *
 *   node tests/rulings.test.mjs
 *
 * Pure logic only. R1 (opening steps) and R4 (diagonals) are in logic.test.mjs. */

import { readFileSync } from 'node:fs';

let pass = 0, fail = 0;
const fails = [];
const ok = (cond, what) => { if (cond) pass++; else { fail++; fails.push(what); } };
const is = (got, want, what) => ok(JSON.stringify(got) === JSON.stringify(want), `${what} (got ${JSON.stringify(got)})`);
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

/* ---- R8: Provoke when a creature walks out of melee range ---- */
{
  const { leftMelee, provokeLine } = await import('../scripts/provoke.js');
  const g = 50;
  const tok = (id, c, r, more) => ({ id, kind: 'token', name: id, x: c * g + g / 2, y: r * g + g / 2, ...more });
  const opts = { gridSize: g, per: 5, diag: 'alt' };
  const was = t => [{ id: t.id, x: t.x, y: t.y }];

  const hero = tok('Aria', 0, 0, { charId: 'c1' });
  const goblin = tok('Goblin', 1, 0, { monster: true });
  const friend = tok('Bram', 0, 1, { charId: 'c2' });
  const pet = tok('Wolf', 1, 1, { minionOf: 'm1' });

  const before = was(hero);
  hero.x += 2 * g;   // now two cells past the goblin... on its far side, 10 ft away
  hero.x += g;
  const left = leftMelee(before, [hero, goblin, friend, pet], opts);
  is(left.map(p => p.foe.id), ['Goblin'], 'walking away from an enemy is noticed, once, and allies are not enemies');
  ok(provokeLine(left[0]).includes('Goblin may Provoke (Off-Action)'), 'the line names who may Provoke and what it costs');
  ok(!provokeLine(left[0]).includes('—'), 'and has no em dash');

  const g2 = tok('Goblin', 1, 0, { monster: true });
  const h2 = tok('Aria', 0, 0, { charId: 'c1' });
  const b2 = was(h2);
  h2.y += g;   // (0,1): still diagonal to the goblin at (1,0)
  is(leftMelee(b2, [h2, g2], opts).length, 0, 'moving but staying adjacent provokes nothing');

  const b3 = was(g2);
  g2.x += 3 * g;
  is(leftMelee(b3, [h2, g2], opts).map(p => p.foe.id), ['Aria'], 'an enemy walking away from a player is the same rule');
  is(leftMelee(b3, [h2, g2, pet], { ...opts, hidden: t => t.id === 'Goblin' }).length, 0, 'a hidden token is never given away');

  const h4 = tok('Aria', 0, 0, { charId: 'c1' }), g4 = tok('Goblin', 1, 0, { monster: true });
  const both = [...was(h4), ...was(g4)];
  h4.x += 5 * g; g4.x += 9 * g;
  is(leftMelee(both, [h4, g4], opts).length, 0, 'two things dragged together did not leave each other');

  const pet5 = tok('Wolf', 0, 0, { minionOf: 'm1' }), g5 = tok('Goblin', 1, 1, { monster: true });
  const b5 = was(pet5);
  pet5.x -= 2 * g;
  is(leftMelee(b5, [pet5, g5], opts).length, 1, 'a minion is on the party side, so an enemy may Provoke it');

  const tools = read('gaslight/scripts/tools.js');
  ok(tools.includes('if (drag.moved) sayProvokes(drag.before);'), 'a drag says it');
  ok(tools.includes('if (!state.init?.list?.length) return;'), 'only while a fight is running');

  /* Advantage is d20+4 and a d20, and the tray offers three ways to roll. */
  const dice = await import('../../scripts/check20/dice.js');
  is(dice.ADV_SHIFT, 4, 'Advantage shifts one die by 4');
  const tray = read('scripts/check20/tray.js');
  ok(tray.includes("['adv', 'dis'].includes(input.rollType) ? input.rollType : 'flat'"), 'the tray knows flat, Advantage and Disadvantage, nothing else');
}

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
