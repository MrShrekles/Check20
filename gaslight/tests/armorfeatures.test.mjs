/* Armor features and lines (ruling 2026-12-18): spend Armor to use one, a line is variations of one coat. */
import { readFileSync } from 'node:fs';
import { armorFeature, featureLine, hasFeatureButton, useArmorFeature, pickArmor } from '../../scripts/check20/armorfeatures.js';
import { rowMeta, sendEntry } from '../../scripts/check20/sheet/sections/inventory.js';

let pass = 0, fail = 0;
const fails = [];
function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
}
function ok(cond, what) { if (cond) pass++; else { fail++; fails.push(what); } }
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const armor = JSON.parse(read('data/armor.json'));
const byName = n => armor.find(a => a.name === n);

// The data.
const mourner = byName("Mourner's Suit");
ok(mourner && mourner.featureCost === 4 && mourner.featureType === 'Off-Action', "Mourner's Suit spends 4 Armor as an Off-Action");
ok(byName('Barkweave Coat')?.featureType === 'Passive', 'Barkweave is passive');
is(armor.filter(a => a.line === 'Glass Duster').length, 4, 'four Glass Dusters');
is(armor.filter(a => a.line === 'Dragonscale Longcoat').length, 9, 'nine Dragonscale Longcoats');
ok(!armor.some(a => a.featureName && !['Passive', 'Action', 'Half Action', 'Off-Action', 'On your turn'].includes(a.featureType)), 'every feature has a known type');
ok(!armor.some(a => +a.featureCost && /^passive$/i.test(a.featureType)), 'no passive feature costs Armor');
ok(new Set(armor.map(a => a.name)).size === armor.length, 'armor names are unique');
const text = JSON.stringify(armor);
ok(!/armour|fumble|—/i.test(text), 'no Armour, Fumble or em dash in the armor list');
const glassCosts = new Set(armor.filter(a => a.line === 'Glass Duster').map(a => a.armor));
is(glassCosts.size, 1, 'a line shares its stats');

// The rules.
is(armorFeature({ name: "Mourner's Suit" }, armor)?.cost, 4, 'a bare row finds its feature in the catalogue');
is(armorFeature({ name: 'Townsuit' }, armor), null, 'no feature, no feature');
ok(featureLine(armorFeature(mourner)).startsWith("Veil of Grief (Off-Action, 4 Armor): "), 'the feature line');

const worn = { ...mourner, equipped: true };
const ch = { name: 'Mara', res: { armor: { current: 6, max: 9 } }, equipment: [worn] };
ok(hasFeatureButton(worn, armor), 'worn armor with a feature has a button');
ok(!hasFeatureButton({ ...mourner, equipped: false }, armor), 'packed armor has none');
ok(!hasFeatureButton({ ...byName('Barkweave Coat'), equipped: true }, armor), 'a passive feature has none');

let r = useArmorFeature(ch, worn, armor);
ok(r.ok && ch.res.armor.current === 2, 'using it spends the Armor');
is(r.entry.label, 'Veil of Grief', 'it posts the feature');
ok(r.entry.tags.includes('4 Armor spent'), 'the post says what it cost');
r = useArmorFeature(ch, worn, armor);
ok(!r.ok && ch.res.armor.current === 2, 'not enough Armor: nothing spent');
ok(/needs 4 Armor and you have 2/.test(r.said), 'and it says why');

const watch = { ...byName('Pocketwatch Waistcoat'), equipped: true };
const ch2 = { name: 'Tess', res: { armor: { current: 0, max: 8 } }, equipment: [watch] };
r = useArmorFeature(ch2, watch, armor);
ok(r.ok && ch2.res.armor.current === 0, 'a feature with no cost works at 0 Armor');

// The sheet row and the read-out carry it.
ok(rowMeta(worn).includes('Veil of Grief'), 'the Inventory row shows the feature');
ok(sendEntry(ch, worn).text.includes('Veil of Grief'), 'reading it out says the feature');

// Each shield has its own Off-Action.
const shields = armor.filter(a => a.category === 'shield');
is(shields.map(a => a.featureName), ['Parry', 'Block', 'Spell Parry', 'Bulwark'], 'a move for each shield');
ok(shields.every(a => a.featureType === 'Off-Action' && hasFeatureButton({ name: a.name, category: 'shield', equipped: true }, armor)), 'and an equipped shield has its button');

// Loot: a line counts once.
const seen = new Set();
const groups = new Set(armor.map(a => a.line || a.name)).size;
let dragons = 0;
for (let i = 0; i < groups * 40; i++) {
  const a = pickArmor(armor, Math.random);
  seen.add(a.name);
  if (a.line === 'Dragonscale Longcoat') dragons++;
}
ok(dragons < groups * 40 * 0.15, 'a Dragonscale Longcoat is about one coat in the loot, not nine');
is(pickArmor([]), null, 'no armor, no pick');
ok(read('gaslight/scripts/generators.js').includes('pickArmor('), 'the VTT loot roll picks armor by coat');

// Wired in.
ok(read('scripts/check20/sheet/sections/inventory.js').includes("case 'armorfeat'"), 'the shared Inventory uses the feature (both apps)');
ok(read('companion/service-worker.js').includes('check20/armorfeatures.js'), 'the Companion precaches the module');
ok(read('scripts/gear.js').includes('buildArmorLine'), 'the gear page draws a line as one row');
ok(read('scripts/check20/print/items.js').includes('armorFeature'), 'printed armor cards show the feature');

console.log(`\n  ${pass} passed, ${fail} failed`);
for (const f of fails) console.log('  FAIL  ' + f);
process.exit(fail ? 1 : 0);
