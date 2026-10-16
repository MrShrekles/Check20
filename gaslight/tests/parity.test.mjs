/* What the companion has and the table did not (G0.4), held to the
 * companion's own numbers.
 *
 *   node tests/parity.test.mjs
 *
 * Three things: Recover Mana against the arithmetic in `recoverMN()`, custom
 * resources in the phone's own shape, and the Rules tab's lists read from the
 * same files the phone's Ref panel reads — `damage.json`, `conditions.json`,
 * and `REF_ACTIONS` lifted out of `scripts/chat-cards.js` itself, so a change
 * to the phone's list shows up here rather than drifting past.
 */

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { manaMax, fromActiveSheet, makeCharacter, setClassSources } from '../scripts/character.js';
import {
  manaRecovery, recoverMana, recoveryNote, canRecoverMana,
  customResources, addCustomResource, stepCustomResource, setCustomResource,
  editCustomResource, removeCustomResource, findCustomResource,
} from '../scripts/resources.js';
import {
  matches, filterTables, groupTables, filterConditions, actionRows, filterActions, groupRows,
} from '../scripts/rulesref.js';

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

const here = dirname(fileURLToPath(import.meta.url));
const site = join(here, '..', '..');
const readJson = f => JSON.parse(fs.readFileSync(join(site, 'data', f), 'utf8'));

/* A caster with Spirit 8: Mana max 4 from the Spirit formula. */
function caster(current = 0) {
  const ch = makeCharacter({ id: 't', name: 'Ada' });
  ch.checks.spi.mod = 8;
  ch.res.mana.current = current;
  return ch;
}

/* ---- Recover Mana: the companion's recoverMN() ----

   recoverMN does:  space = max - current
                    gained = min(roll, space)
                    current = min(max, current + roll)
   Written out here as the reference the table must agree with. */
const phoneRecover = (cur, max, roll) => ({
  gained: Math.min(roll, max - cur),
  after: Math.min(max, cur + roll),
});

{
  is(manaMax(caster()), 4, 'Spirit 8 gives a Mana max of 4');
  for (const [cur, roll] of [[0, 1], [0, 3], [0, 4], [0, 17], [1, 2], [3, 5], [4, 9]]) {
    const ch = caster(cur);
    const want = phoneRecover(cur, 4, roll);
    const got = manaRecovery(ch, roll);
    is({ gained: got.gained, after: got.after }, want, `recover ${roll} from ${cur}/4 matches the phone`);
    is(ch.res.mana.current, cur, `manaRecovery(${cur}, ${roll}) changes nothing`);
    recoverMana(ch, roll);
    is(ch.res.mana.current, want.after, `recoverMana(${cur}, ${roll}) applies it`);
  }
}

{
  /* A roll under zero (Disadvantage on a low check) recovers nothing. The
     phone's old min(max, cur + roll) drained Mana instead; both apps now go
     through recoverManaTo() in scripts/check20/rules.js, which does not. */
  const ch = caster(2);
  const r = recoverMana(ch, -3);
  is(r.gained, 0, 'a negative roll recovers nothing');
  is(ch.res.mana.current, 2, 'and takes nothing away');
}

{
  const ch = caster(4);
  const r = manaRecovery(ch, 12);
  ok(r.full, 'full is reported when Mana is at its maximum');
  is(recoveryNote(r), 'Mana already at maximum.', 'the full note is the phone\'s words');
  is(recoveryNote(manaRecovery(caster(1), 2)), 'Recovered 2 Mana — now 3/4', 'the note says how much and where it got to');
}

{
  /* The maximum is derived, not read from res.mana.max: an old save with a
     stale max cannot cap recovery wrongly. */
  const ch = caster(0);
  ch.res.mana.max = 99;
  is(manaRecovery(ch, 50).after, 4, 'recovery caps at the derived maximum, not a stale stored one');
  ch.res.mana.flat = 6;
  is(manaRecovery(ch, 50).after, 6, 'a flat Mana base is the cap when one is set');
  is(manaRecovery(caster(0), 2.7).gained, 2, 'a fractional total is floored');
}

{
  /* Offered to a caster, as on the phone: the class text names how they cast,
     or a casting check was picked by hand. Mana alone is not enough. */
  ok(!canRecoverMana(caster()), 'Spirit Mana with no casting class is not offered Recover');
  const picked = caster();
  picked.castingCheck = 'int';
  ok(canRecoverMana(picked), 'a casting check set by hand offers it');
  setClassSources(() => [{ text: 'Intellect is your Spellcasting check.', from: 'Wizard' }]);
  ok(canRecoverMana(makeCharacter({ id: 'w' })), 'a class whose text names a Spellcasting check offers it');
  setClassSources(null);
}

/* ---- custom resources: the phone's shape, kept exactly ---- */

{
  const phone = {
    char: { name: 'Bryn' },
    resources: {
      custom: [
        { id: 'a1', label: 'Rage', current: 2, max: 3 },
        { id: 'b2', label: 'Ki', current: 0, max: 5 },
      ],
    },
  };
  const ch = fromActiveSheet(phone, { id: 'x' });
  is(customResources(ch), phone.resources.custom, 'fromActiveSheet keeps custom resources in the phone\'s shape');
  ok(customResources(ch) !== phone.resources.custom, 'and copies the list rather than sharing it');

  stepCustomResource(ch, 'a1', 1);
  is(findCustomResource(ch, 'a1').current, 3, '+ adds one');
  stepCustomResource(ch, 'a1', 1);
  is(findCustomResource(ch, 'a1').current, 3, '+ stops at the maximum, as on the phone');
  stepCustomResource(ch, 'b2', -1);
  is(findCustomResource(ch, 'b2').current, 0, '− stops at zero, as on the phone');
  setCustomResource(ch, 'b2', 9);
  is(findCustomResource(ch, 'b2').current, 5, 'a typed value is held to the maximum');
  setCustomResource(ch, 'b2', -4);
  is(findCustomResource(ch, 'b2').current, 0, 'and to zero');
  is(stepCustomResource(ch, 'nope', 1), null, 'an unknown id changes nothing');
}

{
  const ch = makeCharacter({ id: 'c' });
  delete ch.res.custom;
  is(customResources(ch), [], 'a save from before custom resources gets an empty list');

  is(addCustomResource(ch, '   ', 3), null, 'no name, nothing added — as on the phone');
  const r = addCustomResource(ch, ' Charges ', '3', 'k1');
  is(r, { id: 'k1', label: 'Charges', current: 3, max: 3 }, 'a new one starts full, name trimmed, phone shape');
  ok(addCustomResource(ch, 'Rage', 2).id, 'an id is made when none is given');
  is(addCustomResource(ch, 'Odd', -2).max, 0, 'a negative maximum is zero');

  editCustomResource(ch, 'k1', { label: 'Wand charges' });
  is(findCustomResource(ch, 'k1').label, 'Wand charges', 'renaming in place');
  editCustomResource(ch, 'k1', { label: '  ' });
  is(findCustomResource(ch, 'k1').label, 'Wand charges', 'an empty name keeps the old one');
  editCustomResource(ch, 'k1', { max: 1 });
  is([findCustomResource(ch, 'k1').current, findCustomResource(ch, 'k1').max], [1, 1], 'a lower maximum pulls the current value down');
  editCustomResource(ch, 'k1', { max: 4 });
  is([findCustomResource(ch, 'k1').current, findCustomResource(ch, 'k1').max], [1, 4], 'a higher maximum is not a refill');

  ok(removeCustomResource(ch, 'k1'), 'remove says it removed');
  is(findCustomResource(ch, 'k1'), null, 'and it is gone');
  ok(!removeCustomResource(ch, 'k1'), 'removing twice is a no-op');
  is(customResources(ch).map(x => x.label), ['Rage', 'Odd'], 'the others are untouched, in order');
}

/* ---- the Rules tab's lists, from the phone's sources ---- */

{
  ok(matches('', 'anything'), 'an empty search matches everything');
  ok(matches('FIRE', 'Fire'), 'search ignores case');
  ok(matches('fire burn', 'Fire', ['Burning', 'Smoke']), 'every word must appear, in any field');
  ok(!matches('fire ice', 'Fire', ['Burning']), 'one missing word is no match');
}

{
  const damage = readJson('damage.json');
  const types = damage.types;
  const names = Object.keys(types);
  is(filterTables(types, '').length, names.length, 'no search shows every damage table');
  is(filterTables(types, '').map(p => p[0]), names, 'in the file\'s order');

  const grouped = groupTables(filterTables(types, ''), ['Physical', 'Elemental', 'Realm', 'Other']);
  is(grouped.reduce((n, [, ps]) => n + ps.length, 0), names.length, 'grouping loses no table');
  is(grouped[0][0], 'Physical', 'Physical comes first, as on the phone');

  /* Pick a real row and find its table by it, so the test does not depend on
     which conditions the data happens to list. */
  const [someName, someTable] = Object.entries(types).find(([, t]) => t.entries?.length);
  const row = someTable.entries[0];
  ok(filterTables(types, row).some(p => p[0] === someName), `searching "${row}" finds the ${someName} table`);
  is(filterTables(types, 'zzzz-not-a-thing'), [], 'nonsense finds no table');
  is(groupTables([['X', { category: 'Strange' }]], ['Physical']), [['Strange', [['X', { category: 'Strange' }]]]],
    'an unknown category still shows, after the known ones');
}

{
  const conds = readJson('conditions.json');
  is(filterConditions(conds, '').length, conds.length, 'no search shows every condition');
  ok(filterConditions(conds, 'bleeding').some(c => c.name === 'Bleeding'), 'search finds a condition by name');
  ok(filterConditions(conds, 'healing').some(c => c.name === 'Bleeding'), 'and by what it does');
  const groups = groupRows(conds.map(c => ({ ...c, group: c.category })));
  is(groups.map(g => g[0]), [...new Set(conds.map(c => c.category))], 'conditions group in the data\'s order');
}

{
  /* REF_ACTIONS, read out of the companion's own file. It is a classic
     script that touches `document` at load, so it cannot be imported; the
     array literal is lifted out and evaluated on its own. */
  const src = fs.readFileSync(join(site, 'scripts', 'chat-cards.js'), 'utf8');
  const m = src.match(/const REF_ACTIONS\s*=\s*(\[[\s\S]*?\n\]);/);
  ok(m, 'chat-cards.js still defines REF_ACTIONS as an array literal');
  const REF = m ? Function(`return ${m[1]}`)() : [];

  const { rows, source } = actionRows(REF, []);
  is(source, 'phone', 'the phone\'s list is used when it is there');
  is(rows.length, REF.filter(a => a.name).length, 'every phone action becomes a row');
  is(groupRows(rows).map(g => g[0]), REF.filter(a => a.group).map(a => a.group),
    'the groups are the phone\'s, in the phone\'s order');
  is(rows.find(r => r.name === 'Disengage')?.group, 'Half-Actions', 'an action keeps the group above it');
  ok(filterActions(rows, 'stance').length >= 3, 'search finds the three stances');
  ok(filterActions(rows, 'off-actions').some(r => r.name === 'Provoke'), 'search matches the group name too');

  const glossary = readJson('glossary.json');
  const fb = actionRows(null, glossary);
  is(fb.source, 'glossary', 'without the phone\'s list, the glossary stands in');
  is(fb.rows.length, glossary.filter(g => g.type === 'action').length, 'with every glossary action');
  is(actionRows([{ group: 'Only a heading' }], glossary).source, 'glossary', 'a list with no actions in it counts as missing');
}

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
