/* A monster's main feature shows once (2026-12-11).
   The monster book keeps the old flat fields (feature_name ...) and also copies
   that feature into `features`. Every reader asks scripts/check20/monsterfeatures.js,
   so the feature is listed once when it is in both places and still listed when
   it is only in the flat fields. */
import { readFileSync } from 'node:fs';
import { monsterFeatureList, legacyMainFeature } from '../../scripts/check20/monsterfeatures.js';
import { statFromMonster } from '../scripts/tokenstats.js';

let pass = 0, fail = 0;
const fails = [];
function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
}
function ok(cond, what) { if (cond) pass++; else { fail++; fails.push(what); } }
const names = list => list.map(f => f.name);

const main = { feature_name: 'Ironhide Charge', feature_type: 'Action', feature_range: 'Melee',
  feature_effect: 'Charge.', feature_duration: 'Instant', feature_damage: 'Impact' };
const copy = { name: 'Ironhide Charge', type: 'Action', range: 'Melee', effect: 'Charge.', duration: 'Instant', damage: 'Impact' };
const other = { name: 'Ironhide', type: 'Passive', effect: 'Armor.' };

/* only the flat fields: the main feature shows */
is(names(monsterFeatureList({ ...main })), ['Ironhide Charge'], 'flat fields alone give one feature');
is(monsterFeatureList({ ...main })[0].damage, 'Impact', 'the flat feature keeps its damage and duration');
is(monsterFeatureList({ ...main })[0].duration, 'Instant', 'and its duration');

/* flat fields and a features list without it: main first, then the list */
is(names(monsterFeatureList({ ...main, features: [other] })), ['Ironhide Charge', 'Ironhide'], 'main first when features lacks it');

/* the copy is in features: it shows once, as the features entry */
const both = monsterFeatureList({ ...main, features: [copy, other] });
is(names(both), ['Ironhide Charge', 'Ironhide'], 'a copied main feature is listed once');
ok(both[0] === copy, 'the features entry is the one kept');
is(names(monsterFeatureList({ ...main, features: [other, copy] })), ['Ironhide', 'Ironhide Charge'], 'features order is kept when the copy is not first');
is(names(monsterFeatureList({ ...main, feature_name: ' ironhide CHARGE ', features: [copy] })), ['Ironhide Charge'], 'names match without case or spaces');

/* no flat fields: just the list; nothing at all: empty */
is(names(monsterFeatureList({ features: [copy, other] })), ['Ironhide Charge', 'Ironhide'], 'features alone');
is(monsterFeatureList({}), [], 'a monster with no features');
is(monsterFeatureList(null), [], 'no monster');
is(legacyMainFeature({ name: 'x' }), null, 'no flat fields, no main feature');

/* the readers: the token stat block lists it once, and still lists a flat-only one */
const stat = m => statFromMonster({ name: 'M', pl: 4, check_physical: 2, ...m }).features.map(f => f.name);
is(stat({ ...main, features: [copy, other] }), ['Ironhide Charge', 'Ironhide'], 'token stat block: copied main feature once');
is(stat({ ...main }), ['Ironhide Charge'], 'token stat block: flat-only main feature still shows');
is(stat({ ...main, features: [other] }), ['Ironhide Charge', 'Ironhide'], 'token stat block: main plus a different feature');

/* the readers go through the shared helper, none keeps its own copy of the rule */
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
ok(read('gaslight/scripts/monsters.js').includes('monsterFeatureList(m)'), 'the VTT monster card uses the helper');
ok(read('gaslight/scripts/tokenstats.js').includes('monsterFeatureList(m)'), 'the token stat block uses the helper');
ok(read('scripts/monsterbook.js').includes('Check20Monster.monsterFeatureList'), 'the monster book page uses the helper');
ok(read('scripts/narrator.js').includes('Check20.monsterFeatureList'), 'the Companion narrator uses the helper');
ok(read('scripts/check20/bridge.js').includes("./monsterfeatures.js"), 'the bridge hands the helper to the Companion');
ok(read('monster.html').includes('check20/monsterfeatures.js'), 'the monster page loads the helper module');
for (const f of ['scripts/narrator.js', 'scripts/monsterbook.js', 'gaslight/scripts/monsters.js'])
  ok(!/m(on)?\.feature_name/.test(read(f)), `${f} does not read the flat main feature itself`);

console.log(`\n  ${pass} passed, ${fail} failed`);
for (const f of fails) console.log('  FAIL  ' + f);
process.exit(fail ? 1 : 0);
