/* Monster variations (2026-12-16).
   A monster may list variations; scripts/check20/monstervariations.js builds
   the monster as one of them without touching the book's entry. */
import { readFileSync } from 'node:fs';
import { resolveVariation, flattenMonsters, defaultVariationIndex, findVariation } from '../../scripts/check20/monstervariations.js';
import { monsterFeatureList } from '../../scripts/check20/monsterfeatures.js';

let pass = 0, fail = 0;
const fails = [];
function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
}
function ok(cond, what) { if (cond) pass++; else { fail++; fails.push(what); } }

const wolf = {
  name: 'Wolf', pl: 4, size: 'Medium', origin: 'Pure', description: 'A grey hunter.', art: 'wolf.png',
  check_physical: 3, check_mental: 1,
  melee_attack: { name: 'Bite (NPC, Medium)', damage: '1d6', damage_type: 'Piercing', equipped: true },
  features: [{ name: 'Pack Tactics', type: 'Passive', effect: 'Allies help.' }],
  variations: [
    { name: 'Wolf', pl: 4, size: 'Medium' },
    { name: 'Dire Wolf', pl: 8, size: 'Large', look: 'Big as a horse.', damage_type: 'Slashing', art: 'dire.png',
      features: [{ name: 'Rend', type: 'Action', effect: 'Tear.' }] },
    { name: 'Wolf Pup', pl: 1, size: 'Tiny', origin: 'Wild' },
  ],
};
const snapshot = JSON.stringify(wolf);

const dire = resolveVariation(wolf, 1);
is(JSON.stringify(wolf), snapshot, 'resolving does not change the monster');
ok(dire !== wolf && dire.melee_attack !== wolf.melee_attack, 'the result is a new object with a new attack');
is([dire.name, dire.pl, dire.size, dire.origin, dire.art], ['Dire Wolf', 8, 'Large', 'Pure', 'dire.png'], 'name, PL, size, origin (kept) and art come from the variation');
is(dire.description, 'Big as a horse.', 'look replaces the description');
is(resolveVariation(wolf, 2).description, 'A grey hunter.', 'no look keeps the description');
is(resolveVariation(wolf, 2).origin, 'Wild', 'a variation origin replaces the origin');
is(resolveVariation(wolf, 0).art, 'wolf.png', 'no art keeps the monster art');
/* emoji: the token and book fallback; the variation's wins, else the monster's */
const emo = { name: 'Wolf', emoji: '\u{1F43A}', variations: [{ name: 'Wolf' }, { name: 'Frost Wolf', emoji: '\u2744\uFE0F' }] };
is([resolveVariation(emo, 0).emoji, resolveVariation(emo, 1).emoji], ['\u{1F43A}', '\u2744\uFE0F'], 'a variation emoji replaces the monster one, else it is kept');
ok(!('emoji' in resolveVariation(wolf, 0)), 'no emoji anywhere leaves no emoji field');

/* checks re-split to the new PL, keeping the lean (3 of 4 physical) */
is([dire.check_physical, dire.check_mental], [6, 2], 'PL 8 splits 6 and 2');
is([resolveVariation(wolf, 2).check_physical, resolveVariation(wolf, 2).check_mental], [1, 0], 'PL 1 splits 1 and 0');
for (const i of [0, 1, 2]) { const r = resolveVariation(wolf, i); is(r.check_physical + r.check_mental, r.pl, `variation ${i}: the checks sum to PL`); }
const noPl = resolveVariation({ name: 'X', check_physical: 2, check_mental: 1, variations: [{ name: 'Y', pl: 6 }] }, 0);
is([noPl.check_physical, noPl.check_mental], [2, 1], 'a monster with no PL keeps its checks');

/* natural NPC weapons follow the size; damage_type overrides */
is([dire.melee_attack.name, dire.melee_attack.damage, dire.melee_attack.range], ['Bite (NPC, Large)', '2d6', 'Reach'], 'a Bite becomes the Large one with Reach');
is(dire.melee_attack.damage_type, 'Slashing', 'the variation damage type replaces the attack one');
is(wolf.melee_attack.damage_type, 'Piercing', 'and the monster keeps its own');
const pup = resolveVariation(wolf, 2).melee_attack;
is([pup.name, pup.damage, pup.damage_type, 'range' in pup], ['Bite (NPC, Small)', '1d4', 'Piercing', false], 'Tiny gets the Small bite');
is(resolveVariation(wolf, 0).melee_attack, wolf.melee_attack, 'the same size leaves the attack alone');
const giant = resolveVariation({ ...wolf, melee_attack: { name: 'Slam (NPC, Large)', damage: '3d6' }, variations: [{ name: 'G', pl: 9, size: 'Giant' }] }, 0);
is([giant.melee_attack.name, giant.melee_attack.damage, giant.melee_attack.range], ['Slam (NPC, Giant)', '3d6', 'Reach'], 'a Giant gets the Giant weapon: 3d6 Reach');
const env = resolveVariation({ ...wolf, melee_attack: { name: 'Slam (NPC, Giant)', damage: '3d6', range: 'Reach' }, variations: [{ name: 'E', pl: 20, size: 'Environmental' }] }, 0);
is([env.melee_attack.name, env.melee_attack.damage, env.melee_attack.range], ['Slam (NPC, Environmental)', '4d6', 'Reach'], 'Environmental gets the Environmental weapon: 4d6 Reach');
const mid = resolveVariation({ ...wolf, melee_attack: { name: 'Slam (NPC, Giant)', damage: '3d6', range: 'Reach' }, variations: [{ name: 'M', size: 'Medium' }] }, 0);
is([mid.melee_attack.name, mid.melee_attack.damage, 'range' in mid.melee_attack], ['Slam (NPC, Medium)', '1d6', false], 'a Giant weapon shrinks back to Medium');
const other = resolveVariation({ ...wolf, melee_attack: { name: 'Broadsword', damage: '1d6' }, ranged_attack: { name: 'Vile Spit (NPC)', damage: '1d6' } }, 1);
is([other.melee_attack.name, other.ranged_attack.name], ['Broadsword', 'Vile Spit (NPC)'], 'attacks without a size in the name are left alone');

/* defenses: a variation's lists add to the monster's */
const ghoul = { name: 'Ghoul', pl: 3, size: 'Medium', defenses: { immune: ['Fear', 'Poison'], bane: ['Silver'] },
  variations: [{ name: 'Ghoul' }, { name: 'Pale Ghoul', defenses: { immune: ['poison', 'Eclipse'], absorbs: ['Eclipse'] } }, { name: 'Bare', defenses: {} }] };
const pale = resolveVariation(ghoul, 1);
is(pale.defenses, { immune: ['Fear', 'Poison', 'Eclipse'], absorbs: ['Eclipse'], bane: ['Silver'] }, 'defenses union, no duplicates in any case');
is(resolveVariation(ghoul, 0).defenses, { immune: ['Fear', 'Poison'], bane: ['Silver'] }, 'a variation without defenses keeps the monster ones');
is(ghoul.defenses, { immune: ['Fear', 'Poison'], bane: ['Silver'] }, 'the monster own defenses are not changed');
is(resolveVariation({ name: 'X', variations: [{ name: 'X', defenses: { exposed: ['Fire'] } }] }, 0).defenses, { exposed: ['Fire'] }, 'a variation alone can add defenses');
ok(!('defenses' in resolveVariation({ name: 'Y', variations: [{ name: 'Y' }] }, 0)), 'no defenses, no defenses field');

/* features: the monster's, then the variation's, marked */
is(dire.features.map(f => f.name), ['Pack Tactics', 'Rend'], 'variation features follow the monster features');
is(dire.features.map(f => !!f._variation), [false, true], 'only the variation ones are marked');
is(monsterFeatureList(dire).map(f => f.name), ['Pack Tactics', 'Rend'], 'the feature reader still lists them once');
is(wolf.features.length, 1, 'the monster feature list is not appended to');

/* default index and find */
is(defaultVariationIndex(wolf), 0, 'the default is the variation named like the monster');
is(defaultVariationIndex({ name: 'Dire Wolf', variations: wolf.variations }), 1, 'a monster named like a later variation opens on it');
is(defaultVariationIndex({ name: 'Nobody', variations: wolf.variations }), 0, 'no match gives 0');
is(defaultVariationIndex({ name: 'Plain' }), 0, 'no variations gives 0');
is(findVariation(wolf, 'dire'), 1, 'find is case-insensitive');
is(findVariation(wolf, 'wolf'), 0, 'find returns the first match');
is(findVariation(wolf, 'pup'), 2, 'find matches part of a name');
is(findVariation(wolf, 'zzz'), -1, 'no match is -1');
is(findVariation({ name: 'Plain' }, 'x'), -1, 'no variations is -1');
is(resolveVariation({ name: 'Plain' }, 0).name, 'Plain', 'a monster with no variations resolves to itself');

/* a variation with almost its own statblock */
const brute = {
  name: 'Brute', pl: 6, size: 'Large', origin: 'Wild', rarity: 'Common', description: 'A hulking thing.', lore: 'Old tales.',
  environment: 'Hills', behavior: 'Aggressive', motivation: 'Hunger', walk: 30,
  check_physical: 5, check_mental: 1,
  melee_attack: { name: 'Fist (NPC, Large)', damage: '2d6', range: 'Reach', damage_type: 'Bludgeoning' },
  ranged_attack: { name: 'Rock', damage: '1d6' },
  features: [{ name: 'Thick Hide', type: 'Passive', effect: 'Tough.' }],
  variations: [
    { name: 'Brute' },
    { name: 'Necro-Brute', pl: 10, check_physical: 4, check_mental: 6, rarity: 'Rare', environment: 'Crypts', behavior: 'Relentless',
      motivation: 'Death', walk: 20, fly: 10, swim: 5, climb: 15, description: 'Rotting giant.', look: 'ignored look', lore: 'Raised by a lich.',
      melee_attack: { name: 'Grave Fist (NPC, Small)', damage: '3d6', damage_type: 'Necrotic' },
      spell: { name: 'Wither', damage: '2d6', type: 'Necrotic' }, spells: [{ name: 'Rot', effects: [] }],
      features: [{ name: 'Undead', type: 'Passive', effect: 'Does not breathe.' }] },
    { name: 'Berserker', size: 'Medium', look: 'Frothing.', pl: 3 },
  ],
};
const bSnap = JSON.stringify(brute);
const nb = resolveVariation(brute, 1);
is(JSON.stringify(brute), bSnap, 'overrides do not change the monster');
is([nb.rarity, nb.environment, nb.behavior, nb.motivation], ['Rare', 'Crypts', 'Relentless', 'Death'], 'rarity, environment, behavior and motivation override');
is([nb.walk, nb.fly, nb.swim, nb.climb], [20, 10, 5, 15], 'movement overrides');
is([nb.description, nb.lore], ['Rotting giant.', 'Raised by a lich.'], 'description beats look; lore overrides');
is([nb.check_physical, nb.check_mental], [4, 6], 'both variation checks are used as written');
is([nb.pl, nb.size], [10, 'Large'], 'PL from the variation, size from the monster');
is([nb.melee_attack.name, nb.melee_attack.damage, nb.melee_attack.damage_type], ['Grave Fist (NPC, Small)', '3d6', 'Necrotic'], 'a variation attack is kept as written, not resized');
is(nb.ranged_attack, brute.ranged_attack, 'an attack the variation does not set stays the monster one');
is([nb.spell.name, nb.spells[0].name], ['Wither', 'Rot'], 'spell and spells override');
is(nb.features.map(f => f.name), ['Thick Hide', 'Undead'], 'shared features then the variation ones');
is(nb.features.map(f => !!f._variation), [false, true], 'only the variation features are marked');
is(resolveVariation(brute, 0).walk, 30, 'a variation without movement keeps the monster movement');
is(resolveVariation(brute, 0).description, 'A hulking thing.', 'no description or look keeps the monster description');
const bz = resolveVariation(brute, 2);
is([bz.description, bz.size, bz.melee_attack.name, bz.melee_attack.damage], ['Frothing.', 'Medium', 'Fist (NPC, Medium)', '1d6'], 'look still works and unset attacks still follow the size');
is([bz.check_physical, bz.check_mental], [3, 0], 'with one check set or none, the lean split is used');
const half = resolveVariation(brute, 0);
is([half.check_physical, half.check_mental], [5, 1], 'a variation that changes nothing keeps the checks');
const oneCheck = resolveVariation({ ...brute, variations: [{ name: 'Q', check_mental: 4 }] }, 0);
is([oneCheck.check_physical, oneCheck.check_mental], [5, 4], 'one variation check alone is applied');

/* a variation feature with a shared name replaces it in place */
const rep = resolveVariation({ name: 'R', features: [{ name: 'A', effect: 'a' }, { name: 'Thick Hide', effect: 'old' }, { name: 'C', effect: 'c' }],
  variations: [{ name: 'V', features: [{ name: ' thick hide ', effect: 'new' }, { name: 'D', effect: 'd' }] }] }, 0);
is(rep.features.map(f => f.name.trim()), ['A', 'thick hide', 'C', 'D'], 'a same-named variation feature keeps the base position and extras append');
is(rep.features.map(f => f.effect), ['a', 'new', 'c', 'd'], 'the variation version replaces the base one');
is(rep.features.map(f => !!f._variation), [false, true, false, true], 'replacements and extras are marked');

/* flattenMonsters */
const plain = { name: 'Rat', pl: 1 };
const flat = flattenMonsters([plain, brute]);
const flatSnap = JSON.stringify(brute);
is(flat.map(m => m.name), ['Rat', 'Brute', 'Necro-Brute', 'Berserker'], 'every variation becomes a monster by name');
ok(flat[0] === plain, 'a monster without variations is kept as is');
is(flat.slice(1).map(m => [m._base, m._variationIndex]), [['Brute', 0], ['Brute', 1], ['Brute', 2]], 'each carries _base and _variationIndex');
ok(flat.slice(1).every(m => !('variations' in m)), 'flattened monsters no longer list variations');
is(flat.find(m => m.name === 'Necro-Brute').pl, 10, 'a flattened variation is resolved');
is(JSON.stringify(brute), flatSnap, 'flattening does not change the monsters');
is(flattenMonsters(undefined), [], 'no list gives an empty list');
is(flattenMonsters([{ name: 'E', variations: [] }]).map(m => m.name), ['E'], 'an empty variations list keeps the monster');

/* wiring */
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
ok(read('monster.html').includes('check20/monstervariations.js'), 'the monster page loads the module');
ok(read('companion/service-worker.js').includes('check20/monsterdefenses.js'), 'the Companion precaches the defenses module');
ok(read('scripts/check20/bridge.js').includes('./monstervariations.js'), 'the bridge hands the module to the Companion');
ok(read('companion/service-worker.js').includes('check20/monstervariations.js'), 'the Companion precaches the module');
ok(read('gaslight/scripts/monsters.js').includes('flattenMonsters(book)'), 'the VTT lists every variation as a monster');
ok(read('scripts/narrator.js').includes('flattenMonsters'), 'the Narrator lists every variation as a monster');
ok(read('scripts/search.js').includes('Variation of'), 'search finds a variation by its own name');
ok(read('scripts/monsterbook.js').includes('Check20Monster.resolveVariation'), 'the monster book page uses the module');

console.log(`\n  ${pass} passed, ${fail} failed`);
for (const f of fails) console.log('  FAIL  ' + f);
process.exit(fail ? 1 : 0);
