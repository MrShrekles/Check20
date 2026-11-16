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

/* ---- R7 and R3: what a rest gives each resource is written on the sheet ---- */
{
  const rec = await import('../../scripts/check20/recovery.js');
  const resrc = await import('../../scripts/check20/resources.js');
  is([rec.regained('', 1, 3), rec.regained('none', 1, 3), rec.regained('full', 1, 3), rec.regained('1', 1, 3), rec.regained('9', 1, 3), rec.regained('2', 5, 3)],
    [null, null, 3, 2, 3, 5], 'empty leaves it, full fills it, a number adds up to the maximum and never takes away');

  const fresh = () => ({
    name: 'Mara', checks: {}, conditions: [],
    res: { hp: { current: 1, max: 0, bonus: 0 }, armor: { current: 0, max: 0 }, mana: { current: 0, max: 0 },
      classRes: { current: 0, max: 3, label: 'Merchant Tokens' }, custom: [] },
  });

  const plain = fresh();
  const out = rec.longRest(plain);
  is(plain.res.classRes.current, 3, 'with nothing written, a Long Rest fills the class resource as before');
  ok(out.gains.includes('Merchant Tokens full'), 'and says so');

  const merchant = fresh();
  rec.recoveryOf(merchant).lrResource = '1';
  const got = rec.longRest(merchant);
  is(merchant.res.classRes.current, 1, 'a Merchant regains 1 token on a Long Rest, not all three (R3)');
  ok(got.gains.includes('1 Merchant Tokens') && !got.gains.includes('Merchant Tokens full'), 'and the chat line says 1');

  const ch = fresh();
  const rage = resrc.addCustomResource(ch, 'Rage', 4), ki = resrc.addCustomResource(ch, 'Ki', 5), luck = resrc.addCustomResource(ch, 'Charges', 2);
  rage.current = 0; ki.current = 0; luck.current = 0;
  resrc.editCustomResource(ch, rage.id, { po: '1', lr: 'full' });
  resrc.editCustomResource(ch, ki.id, { lr: '2' });
  const po = rec.pressOn(ch, { roll: () => 0 });
  is([rage.current, ki.current, luck.current], [1, 0, 0], 'Press On gives a resource what its row says, and nothing to the others');
  ok(po.gains.includes('1 Rage'), 'and lists it');
  const lr = rec.longRest(ch);
  is([rage.current, ki.current, luck.current], [4, 2, 0], 'Long Rest: full, a number, and left alone');
  ok(lr.gains.includes('Rage full') && lr.gains.includes('2 Ki'), 'each named in the chat line');

  const play = read('scripts/check20/sheet/sections/play.js');
  ok(play.includes('data-rec="lrResource"') && play.includes('data-cres-po') && play.includes('data-cres-lr'), 'the Play section has a place to write all three');
  const merchantText = JSON.parse(read('data/classes.json')).classes.find(c => c.name === 'Merchant').features[0].description;
  ok(/3 Merchant Tokens/.test(merchantText) && /Regain 1 on a long rest/i.test(merchantText), 'the Merchant text still says 3 tokens, 1 back on a long rest');
}

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
