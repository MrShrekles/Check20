import { classFeatureList, speciesFeatureList } from '../../scripts/check20/featurelist.js';

let pass = 0, fail = 0;
const fails = [];
function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
}

is(classFeatureList('tank', null), [], 'no data yet gives no cards');
is(classFeatureList('', [{ name: 'A' }]), [], 'no class gives no cards');
const c = classFeatureList('tank', [{ name: 'Guard', description: ['One.', 'Two.'] }, { name: 'Taunt', description: 'Pull.' }, null, {}]);
is(c.map(x => x.key), ['class:tank:Guard', 'class:tank:Taunt'], 'class keys, junk dropped');
is(c[0].effect, 'One. Two.', 'array description joined');
is(c[1].effect, 'Pull.', 'string description kept');

const sp = { name: 'Elf', feature_name: 'Keen', feature_effect: 'See.', fetAction: 'Off-Action', fetCheck: 'Perception', 'sub-fet-name': 'Grace', 'sub-fet-effect': 'Light.' };
const s = speciesFeatureList(sp);
is(s.map(x => x.key), ['species:Elf:feature', 'species:Elf:sub'], 'species keys');
is([s[0].action, s[0].check], ['Off-Action', 'Perception'], 'species feature action and check');
is(speciesFeatureList(null), [], 'no species');
is(speciesFeatureList({ name: 'X' }), [], 'species with no features');

console.log(`\n  ${pass} passed, ${fail} failed`);
for (const f of fails) console.log('  FAIL  ' + f);
process.exit(fail ? 1 : 0);
