/* One-sheet stage S8: Features as one shared section, mounted by both apps.
   The choosing rules in scripts/check20/identity.js, the section's pure parts,
   a mount with nullHost against a stand-in element (picking a class with its
   starting kit, a path, a species; a feature's roll, damage and read-out; a
   feature edit; Other Gains; data that will not load), and the wiring on both
   apps. The screens are on the check-by-hand list in docs/notes/one-sheet-s8.md. */

import * as feat from '../../scripts/check20/sheet/sections/features.js';
import * as id from '../../scripts/check20/identity.js';
import * as gains from '../../scripts/check20/othergains.js';
import * as tableFeatures from '../scripts/features.js';
import * as tableGains from '../scripts/othergains.js';
import { sections, mountSection } from '../../scripts/check20/sheet/mount.js';
import { nullHost, checkHost } from '../../scripts/check20/sheet/host.js';
import { tableHost } from '../scripts/sheethost.js';
import { makeCharacter } from '../scripts/character.js';
import { stepKey } from '../../scripts/check20/rules.js';
import { withOverride } from '../../scripts/check20/shape.js';
import { checkTotal } from '../../scripts/check20/character.js';
import { coverageGaps } from '../../scripts/check20/sheet/fields.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const read = p => { try { return readFileSync(join(here, '..', '..', p), 'utf8'); } catch { return ''; } };

let pass = 0, fail = 0;
const fails = [];
function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
}
const ok = (cond, what) => is(!!cond, true, what);

/* ---- fixtures ---- */

const step = (name, description, extra = {}) => ({ name, description, ...extra });
const CLASS_NEW = {
  tank: [
    {
      name: 'Bulwark', origin: 'pure', desc: 'Hold the line and take the hit.',
      path: {
        steps: [
          step('Bulwark', 'Step zero. You stand firm.', { action: 'Passive', step: 0 }),
          step('Bloodletting', 'You bleed a foe. Deal 1d6 damage.', { action: 'Action', check: 'Strength', step: 1 }),
          step('Bloodletting: Bloodmark', 'The mark: deal an additional 1d6.', { action: 'Upgrade', step: 2 }),
          step('Spark', 'A flash. Deal 1d6 fire damage.', { action: 'Action', step: 3 }),
          step('Relentless', 'Never stop.', { action: 'Passive', step: 4 }),
        ],
      },
    },
    { name: 'Grit', origin: 'life', desc: 'Endure.', talent: { steps: [step('Grit', 'Tough as nails.', { action: 'Passive', step: 0 })] } },
    { name: 'Unwritten', origin: 'pure', draft: true, path: { steps: [step('x', 'x')] } },
  ],
  mage: [
    { name: 'Spark', origin: 'arcane', desc: 'Fire.', path: { steps: [step('Spark', 'Zero.', { step: 0 })] } },
  ],
};
const CLASSES = [
  {
    name: 'Tank', description: 'Heavy and hard to move.',
    features: [{ name: 'Armor Training', description: 'You wear heavy armor.' }],
    equipment: [
      { name: 'Heavy Sword', description: '4d6 Slashing; Agility, Strength; 2 Hand, Hefty; Bulk: 3' },
      { name: 'Healing Potion', description: 'receive 1d6 healing' },
    ],
  },
  { name: 'Mage', description: 'Spells.', features: [], equipment: [] },
];
const SPECIES = [
  { lineage: 'Beastkin', option: 'Fox', name: 'Kitsune', size: 'Small', language: 'Common', diet: 'Omnivore', origin: 'nature', feature_name: 'Fox Fire', feature_effect: 'Deal [[1d4]] fire.', fetAction: 'Action', fetCheck: 'Spirit' },
  { lineage: 'Beastkin', option: 'Wolf', name: 'Lupin', size: 'Medium', language: 'Wolfish', diet: 'Carnivore', origin: 'nature', feature_name: 'Howl', feature_effect: 'Call the pack.' },
  { lineage: 'Human', option: 'Human', name: 'Human', size: 'Medium', language: 'Common', diet: 'Omnivore', origin: 'pure', feature_name: 'Versatile', feature_effect: 'Adapt.' },
];
const DATA = { species: SPECIES, 'class-new': CLASS_NEW, classes: CLASSES };

const hero = () => {
  const ch = makeCharacter({ id: 'h', name: 'Gormak' });
  ch.checks.str.mod = 4;
  ch.progression ||= {};
  return ch;
};

/* A stand-in element: draws into innerHTML, takes events, answers the few
   querySelector calls the section makes from a map. */
function fakeEl(fields = {}) {
  const on = {};
  return {
    innerHTML: '', fields,
    classList: { set: new Set(), add(c) { this.set.add(c); }, contains(c) { return this.set.has(c); } },
    addEventListener: (t, f) => { (on[t] ||= []).push(f); }, removeEventListener: () => {},
    querySelector: sel => fields[sel] || null,
    contains: () => true,
    fire(type, target) { for (const f of on[type] || []) f({ type, target, key: target.key, preventDefault() {} }); },
  };
}
/* A click target: closest() answers from a map of selector -> element-like. */
const tgt = (map, extra = {}) => ({ closest: sel => map[sel] || null, dataset: {}, matches: () => false, ...extra });
const pick = kind => tgt({ '[data-pick]': { dataset: { pick: kind }, disabled: false } });
const opt = i => tgt({ '[data-opt]': { dataset: { opt: String(i) } } });
const onCard = (key, what) => tgt({ '[data-fk]': { dataset: { fk: key } }, ...(what ? { '[data-feat]': { dataset: { feat: what } } } : {}) });

function mount(ch, over = {}) {
  const host = nullHost(ch, { data: n => DATA[n] ?? null, ...over });
  const el = fakeEl();
  mountSection('features', el, host);
  return { host, el, calls: n => host.calls.filter(c => c[0] === n) };
}

/* ---- the rules moved to identity.js ---- */
{
  ok(sections().includes('features'), 'the section is registered');
  const ch = hero();
  is(id.chooseClass(ch, 'tank'), true, 'a class is chosen');
  ch.pathName = 'Bulwark'; ch.talentName = 'Grit';
  ch.progression.pathChecked = { 'Bulwark:1': true }; ch.progression.talentChecked = { 'Grit:0': true };
  is(id.chooseClass(ch, 'tank'), false, 'the same class again changes nothing');
  is([ch.pathName, ch.talentName], ['Bulwark', 'Grit'], 'and keeps the path and talent');
  is(id.chooseClass(ch, 'mage'), true, 'another class');
  is([ch.pathName, ch.talentName, ch.progression.pathChecked, ch.progression.talentChecked], ['', '', {}, {}], 'clears the path, the talent and both step maps');
  is(id.chooseClass(ch, 'wizard'), false, 'an unknown class is refused');

  id.choosePath(ch, 'Spark');
  is([ch.pathName, ch.progression.pathChecked], ['Spark', { [stepKey('Spark', 0)]: true }], 'a path starts with its opening step granted');
  ch.progression.pathChecked['Spark:1'] = true;
  id.choosePath(ch, 'Other');
  is(ch.progression.pathChecked, { [stepKey('Other', 0)]: true }, 'a new path clears what was taken');
  id.chooseTalent(ch, 'Grit');
  is(ch.progression.talentChecked, { 'Grit:0': true }, 'a talent the same');
  ok(id.grantOpeningSteps(ch) === ch && ch.progression.pathChecked['Other:0'], 'granting is safe to repeat');

  // Species: empty fields fill; a previous species' own value is replaced; the player's own stays.
  const a = {};
  id.applySpecies(a, SPECIES[0]);
  is([a.species, a.speciesLineage, a.speciesOption, a.size, a.language, a.diet], ['Kitsune', 'Beastkin', 'Fox', 'Small', 'Common', 'Omnivore'], 'species fills identity and empty fields');
  is([a.speciesFeature.name, a.speciesFeature.action, a.speciesSubFeature], ['Fox Fire', 'Action', null], 'and its feature');
  id.applySpecies(a, SPECIES[1], SPECIES[0]);
  is([a.size, a.language, a.diet], ['Medium', 'Wolfish', 'Carnivore'], 'a species swapped for another takes its own size, language and diet');
  const b = { size: 'Tiny', language: 'Thieves cant', diet: '' };
  id.applySpecies(b, SPECIES[1], SPECIES[0]);
  is([b.size, b.language, b.diet], ['Tiny', 'Thieves cant', 'Carnivore'], "the player's own words stay");
  is(id.kitCategory('Heavy Sword', '4d6 Slashing'), 'weapon', 'a kit item with dice is a weapon');
  is([id.kitCategory('Light Shield', ''), id.kitCategory('Rope', '')], ['armor', 'gear'], 'a shield is armor, a rope is gear');
}

/* ---- the starting kit ---- */
{
  const ch = hero();
  const rows = id.giveStartingKit(ch, CLASSES, 'tank');
  is(rows.map(r => r.name), ['Heavy Sword', 'Healing Potion'], 'a class kit goes in the Pack');
  ok(ch.equipment[0].equipped === true && ch.equipment[0].damage === '4d6', 'the sword is wielded and its stat line read into fields');
  is(id.giveStartingKit(ch, CLASSES, 'tank').length, 0, 'an item already held by name is not added twice');
  is(id.giveStartingKit(hero(), CLASSES, 'mage'), [], 'a class with no kit adds nothing');
  const c2 = hero();
  id.giveStartingKit(c2, CLASSES, 'tank', { resolve: n => (n === 'Heavy Sword' ? { name: 'Heavy Sword', category: 'weapon', damage: '4d6', check: 'Strength', description: 'from the catalogue' } : null) });
  ok(c2.equipment[0].description === 'from the catalogue', 'an item the catalogue has arrives as the catalogue has it');
}

/* ---- upgrade grouping: one rule ---- */
{
  const c = (name, action = 'Action') => ({ name, action });
  const g = id.groupFamilies([c('Bloodletting'), c('Bloodletting: Bloodmark', 'Upgrade'), c('Relentless'), c('Relentless II', ''), c('Spark')]);
  is(g.map(x => [x.base.name, x.upgrades.map(u => u.name)]),
    [['Bloodletting', ['Bloodletting: Bloodmark']], ['Relentless', ['Relentless II']], ['Spark', []]], 'an upgrade sits under its base, by action or by numeral');
  const o = id.groupFamilies([c('Storm Stance: Resolve', 'Upgrade'), c('Spark')]);
  is(o.map(x => [x.base.name, x.upgrades.length]), [['Storm Stance: Resolve', 0], ['Spark', 0]], 'an upgrade whose base was not taken stands alone');
  const d = id.groupFamilies([c('Spark'), c('Spark', 'Passive')]);
  is(d.length, 2, 'two non-upgrades of one family are two features');
  is(id.groupFamilies(null), [], 'nothing in, nothing out');
  is([id.featFamily('Relentless III'), id.featFamily('Storm Stance: Resolve'), id.shortName('Bloodletting: Bloodmark'), id.shortName('Spark')], ['Relentless', 'Storm Stance', 'Bloodmark', 'Spark'], 'family and short names');
  is(id.firstLine('One. Two three.'), 'One.', 'the opening sentence');
  ok(id.firstLine('word '.repeat(60)).endsWith('…'), 'a long one is cut at a word');
}

/* ---- the section's pure parts ---- */
{
  const ch = hero();
  const data = { species: SPECIES, classNew: CLASS_NEW, classes: CLASSES };
  is(feat.identityRows(data, ch).map(r => [r[0], r[2], r[5]]), [['species', '', true], ['class', '', true], ['path', '', false], ['talent', '', false]], 'path and talent wait for a class');
  ch.classKey = 'tank'; ch.species = 'Kitsune';
  ok(feat.identityRows(data, ch)[2][5] === true && feat.identityRows(data, ch)[0][3] === 'Beastkin · Fox', 'a class opens them; the species line');

  const crumb = { lineage: null, option: null };
  const l1 = feat.speciesLevel(SPECIES, crumb, '');
  is([l1.level, l1.items.map(i => i.name)], ['lineage', ['Beastkin', 'Human']], 'the drill starts at lineages');
  crumb.lineage = 'Beastkin';
  is(feat.speciesLevel(SPECIES, crumb, '').items.map(i => i.name), ['Fox', 'Wolf'], 'then options');
  crumb.lineage = 'Human';
  const l3 = feat.speciesLevel(SPECIES, crumb, 'Human');
  is([l3.level, crumb.option, l3.items[0].selected], ['species', 'Human', true], 'a lineage with one option goes straight to its species');
  ok(l3.items[0].text === 'Adapt.', 'each species shows its text before it is picked');

  const cv = feat.pickerView(data, ch, 'class', {});
  is([cv.items.map(i => i.name), cv.items[0].sub, cv.items[0].selected, cv.items[0].text], [['Tank', 'Support', 'Professional', 'Merchant', 'Mage'], '1 paths · 1 talents', true, 'Heavy and hard to move.'], 'class cards: counts, the chosen one, the class text');
  const pv = feat.pickerView(data, ch, 'path', {});
  is([pv.items.map(i => i.name), pv.items[0].sub, pv.items[0].text], [['Bulwark'], 'pure · 5 steps', 'Hold the line and take the hit.'], 'path cards: written paths only, with their text');
  is(feat.pickerView(data, ch, 'talent', {}).items.map(i => i.name), ['Grit'], 'talent cards');

  const html = feat.optionGridHtml([{ name: 'A & B', sub: 's', origin: 'pure', text: 'Deal [[1d6]].', selected: true }]);
  ok(html.includes('A &amp; B') && html.includes('picktext') && html.includes('Deal 1d6.') && html.includes('pickopt on'), 'the option card shows its text, escaped');

  // The feature model.
  const m = (() => { ch.pathName = 'Bulwark'; ch.progression.pathChecked = { 'Bulwark:1': true, 'Bulwark:2': true }; return feat.featureModel(data, ch); })();
  is(m.species.map(f => f.name), ['Fox Fire'], 'the species feature');
  is(m.classCards.map(f => f.name), ['Armor Training'], "the class's own");
  const g = m.groups[0];
  is([g.kind, g.total, g.haveCount, g.have.map(x => [x.base.name, x.upgrades.length]), g.missing.map(x => x.name)],
    [['Path'][0], 5, 3, [['Bulwark', 0], ['Bloodletting', 1]], ['Spark', 'Relentless']], 'taken steps grouped under the feature they upgrade; the rest not taken');
  ok(ch.progression.pathChecked['Bulwark:0'], 'the opening step comes with the path');
  is(feat.featureModel(data, { classKey: '' }), null, 'no class, no path, no species: nothing to list');

  // Rolling.
  const f = { name: 'Bloodletting', check: 'Strength', effect: 'Deal 1d6 damage.', damageType: 'Slashing' };
  const r = feat.featureRoll(ch, f);
  is([r.spec.label, r.spec.mod, r.spec.attack, r.spec.damage, r.opts.checks.key], ['Bloodletting (Strength)', checkTotal(ch, 'str'), true, { formula: '1d6', type: 'Slashing' }, 'str'], 'the roll names the check and carries the damage');
  ch.conditions = ['Exhaustion'];
  const r2 = feat.featureRoll(ch, f);
  ok(r2.spec.rollType === 'dis' || r2.spec.rollType === 'flat', 'a condition is asked about');
  ch.conditions = [];
  is(feat.featureRoll(ch, { name: 'X', check: 'Telepathy' }), null, 'a check this sheet cannot roll gives no roll');
  is(feat.featureDamage(ch, f), null, 'a feature with a check rolls through the check');
  is(feat.featureDamage(ch, { name: 'Spark', effect: 'Deal 1d6 fire damage.' }), { charName: 'Gormak', label: 'Spark', formula: '1d6' }, 'one with only dice rolls them');
  is(feat.featureDamage(ch, { name: 'Calm', effect: 'You are calm.' }), null, 'one with neither rolls nothing');
  const n = feat.featureNote(ch, f, [{ name: 'Bloodletting: Bloodmark', effect: 'Deal an additional 1d6 and 1d8.' }]);
  is([n.type, n.label, n.rolls, n.text.includes('Bloodmark: Deal an additional')], ['note', 'Bloodletting', ['1d6', '1d8'], true], 'read out once with what it carries');
}

/* ---- mounted: choosing ---- */
{
  const ch = hero();
  const { el, host, calls } = mount(ch);
  ok(el.classList.contains('c20-feat') && !el.classList.contains('c20-feat--touch'), 'the root is marked');
  ok(el.innerHTML.includes('Identity') && el.innerHTML.includes('data-pick="class"') && el.innerHTML.includes('Pick a class first'), 'Identity, with path and talent waiting');
  ok(el.innerHTML.includes('Other Gains') && el.innerHTML.includes('data-gain-add'), 'and Other Gains');

  el.fire('click', pick('class'));
  ok(el.innerHTML.includes('Choose a class') && el.innerHTML.includes('Heavy and hard to move.'), 'the class chooser shows each class text');
  ok(!el.innerHTML.includes('Identity'), 'and replaces the list');
  el.fire('click', tgt({ '[data-picker]': { dataset: { picker: 'back' } } }));
  ok(el.innerHTML.includes('Identity'), 'Back returns to it');

  el.fire('click', pick('class'));
  el.fire('click', opt(0));
  is(ch.classKey, 'tank', 'picking a class sets it');
  is(calls('changed').at(-1)?.[2], 'class', 'and says so (the host reconciles Mana and saves)');
  is(ch.equipment.map(i => i.name), ['Heavy Sword', 'Healing Potion'], 'the first time a class is chosen its kit goes in the Pack');
  ok(calls('toast').some(c => /Tank kit/.test(c[1])), 'and a toast says so');

  const n = ch.equipment.length;
  el.fire('click', pick('class'));
  el.fire('click', opt(0));
  is([ch.equipment.length, calls('changed').length], [n, 1], 'choosing the same class again adds nothing and changes nothing');

  mountSection('features', el, host);
  el.fire('click', pick('path'));
  ok(el.innerHTML.includes('Choose a path') && el.innerHTML.includes('Bulwark') && !el.innerHTML.includes('Unwritten'), 'the path chooser lists written paths');
  el.fire('click', opt(0));
  is([ch.pathName, ch.progression.pathChecked], ['Bulwark', { 'Bulwark:0': true }], 'picking a path resets its map and grants step 0');
  is(calls('changed').at(-1)?.[2], 'class', 'and says so');

  mountSection('features', el, host);
  el.fire('click', pick('talent'));
  el.fire('click', opt(0));
  is([ch.talentName, ch.progression.talentChecked], ['Grit', { 'Grit:0': true }], 'a talent the same');

  // Changing class clears the path and talent.
  mountSection('features', el, host);
  el.fire('click', pick('class'));
  el.fire('click', opt(4));
  is([ch.classKey, ch.pathName, ch.talentName, ch.progression.pathChecked], ['mage', '', '', {}], 'another class clears them');
}

/* ---- mounted: the species drill ---- */
{
  feat.resetFeaturesUi();
  const ch = hero();
  ch.size = '';
  const { el, host, calls } = mount(ch);
  el.fire('click', pick('species'));
  ok(el.innerHTML.includes('Choose a species') && el.innerHTML.includes('Beastkin') && el.innerHTML.includes('2 species'), 'lineages first');
  el.fire('click', opt(0));
  ok(el.innerHTML.includes('Fox') && el.innerHTML.includes('Wolf') && el.innerHTML.includes('Beastkin'), 'then options, with the crumb');
  el.fire('click', tgt({ '[data-picker]': { dataset: { picker: 'back' } } }));
  ok(el.innerHTML.includes('Human') && el.innerHTML.includes('Beastkin'), 'Back goes up one level');
  el.fire('click', opt(0));
  el.fire('click', opt(0));
  ok(el.innerHTML.includes('Kitsune') && el.innerHTML.includes('Fox Fire') && el.innerHTML.includes('Deal 1d4 fire.'), 'each species shows its feature text before it is chosen');
  el.fire('click', opt(0));
  is([ch.species, ch.speciesLineage, ch.speciesOption, ch.size, ch.language, ch.diet], ['Kitsune', 'Beastkin', 'Fox', 'Small', 'Common', 'Omnivore'], 'choosing fills the species fields');
  is([calls('changed').at(-1)?.[2], feat.pickerOpen()], ['species', null], 'says so, and the chooser closes');

  mountSection('features', el, host);
  ok(el.innerHTML.includes('Fox Fire') && el.innerHTML.includes('data-fk="class:') === false, 'the species feature is listed');

  feat.openSpeciesDrill();
  is(feat.pickerOpen(), 'species', 'openSpeciesDrill opens the drill (Bio Change)');
  mountSection('features', el, host);
  ok(el.innerHTML.includes('Choose a species') && el.innerHTML.includes('2 species'), 'at its start');
  feat.resetFeaturePicker();
  is(feat.pickerOpen(), null, 'resetFeaturePicker closes it');
}

/* ---- mounted: feature cards ---- */
{
  feat.resetFeaturesUi();
  const ch = hero();
  Object.assign(ch, { classKey: 'tank', pathName: 'Bulwark' });
  ch.progression.pathChecked = { 'Bulwark:1': true, 'Bulwark:2': true, 'Bulwark:3': true };
  const { el, host, calls } = mount(ch);
  ok(el.innerHTML.includes('Bloodletting') && el.innerHTML.includes('Bloodmark') && el.innerHTML.includes('Not taken'), 'a path with what is taken, upgrades named, the rest shut away');
  ok(el.innerHTML.includes('Path · 4 of 5'), 'the count');
  ok(el.innerHTML.includes('data-feat="roll"') && el.innerHTML.includes('data-feat="dmg"') && el.innerHTML.includes('data-feat="send"') && el.innerHTML.includes('data-feat="edit"'), 'roll, damage, send and edit buttons');
  ok(!el.innerHTML.includes('class="featkids"'), 'upgrades fold into the base until it is opened');

  el.fire('click', onCard('Bulwark:1', 'roll'));
  const roll = calls('roll')[0];
  is([roll?.[1]?.label, roll?.[2]?.checks?.key, roll?.[1]?.damage?.formula], ['Bloodletting (Strength)', 'str', '1d6'], 'the roll goes through the host');
  el.fire('click', onCard('Bulwark:3', 'dmg'));
  is([calls('rollDice')[0]?.[1]?.label, calls('rollDice')[0]?.[1]?.formula], ['Spark', '1d6'], 'a feature with only dice rolls them through the host');
  el.fire('click', onCard('Bulwark:1', 'send'));
  const say = calls('say')[0]?.[1];
  is([say?.type, say?.label, say?.rolls, /Bloodmark: The mark/.test(say?.text)], ['note', 'Bloodletting', ['1d6'], true], 'read out to the table with its upgrade');

  el.fire('click', onCard('Bulwark:1', 'more'));
  ok(el.innerHTML.includes('class="featkids"') && el.innerHTML.includes('You bleed a foe'), 'Read more opens the card and its upgrades');
  el.fire('click', onCard('Bulwark:1', 'more'));
  ok(!el.innerHTML.includes('class="featkids"'), 'and closes it');

  // Per-feature editor.
  el.fire('click', onCard('Bulwark:1', 'edit'));
  ok(el.innerHTML.includes('feateditor') && el.innerHTML.includes('data-ff="effect"') && el.innerHTML.includes('data-ff-hide'), 'the editor opens');
  const field = (key, value) => tgt({ '[data-fk]': { dataset: { fk: 'Bulwark:1' } } }, { dataset: { ff: key }, value, hasAttribute: () => false, checked: false });
  el.fire('change', field('name', 'Blood Rite'));
  const base = { key: 'Bulwark:1', name: 'Bloodletting', effect: 'You bleed a foe.', check: 'Strength' };
  is([withOverride(ch, base).name, withOverride(ch, base).edited, calls('changed').at(-1)?.[2]], ['Blood Rite', true, 'features'], 'an edit is kept against the character');
  mountSection('features', el, host);
  ok(el.innerHTML.includes('Blood Rite') && el.innerHTML.includes('Edited') && el.innerHTML.includes('data-feat="reset"'), 'the card says it is edited and offers the written version back');
  const hide = tgt({ '[data-fk]': { dataset: { fk: 'Bulwark:1' } } }, { dataset: {}, checked: true, hasAttribute: a => a === 'data-ff-hide' });
  el.fire('change', hide);
  mountSection('features', el, host);
  ok(!el.innerHTML.includes('data-feat="roll"'), 'Hide the roll button hides it');
  el.fire('click', onCard('Bulwark:1', 'reset'));
  is(ch.featureOverrides?.['Bulwark:1'] ?? null, null, 'Put the written version back clears it');
}

/* ---- mounted: Other Gains ---- */
{
  const ch = hero();
  const { el, host, calls } = mount(ch);
  el.fields['[data-gain-new]'] = { value: '  A scar  ' };
  el.fire('click', tgt({ '[data-gain-add]': { dataset: {} } }));
  is([ch.progression.otherGains, calls('changed').at(-1)?.[2]], [['A scar'], 'progression.otherGains'], 'a gain is added');
  el.fields['[data-gain-new]'] = { value: '   ' };
  el.fire('click', tgt({ '[data-gain-add]': { dataset: {} } }));
  is(ch.progression.otherGains, ['A scar'], 'an empty one is not');
  mountSection('features', el, host);
  ok(el.innerHTML.includes('A scar') && el.innerHTML.includes('data-gain-del="0"') && el.innerHTML.includes('draghandle'), 'it is listed with a remove button and a drag handle');
  let clicked = 0;
  const e2 = mount(ch).el;
  e2.fields['[data-gain-add]'] = { click: () => { clicked++; } };
  e2.fire('keydown', { key: 'Enter', matches: s => s === '[data-gain-new]', closest: () => null, dataset: {} });
  is(clicked, 1, 'Enter in the field adds');
  el.fire('click', tgt({ '[data-gain-del]': { dataset: { gainDel: '0' } } }));
  is(ch.progression.otherGains, [], 'and it is removed');
  is(gains.addOtherGain(ch, 'x'.repeat(300)) && ch.progression.otherGains[0].length, 160, 'a gain is capped at 160 characters');
  ok(tableGains.addOtherGain === gains.addOtherGain && tableGains.removeOtherGain === gains.removeOtherGain, "the table's Progression keeps its names");
}

/* ---- mounted: data that has to load ---- */
{
  let ready = false, loads = 0;
  const ch = hero();
  const over = { data: n => (ready ? DATA[n] : null), load: (...names) => { loads++; ready = true; is(names, ['species', 'class-new', 'classes'], 'it asks for the three files'); return Promise.resolve(); } };
  const el = fakeEl();
  mountSection('features', el, nullHost(ch, over));
  ok(el.innerHTML.includes(feat.LOADING), 'loading is said');
  await Promise.resolve(); await Promise.resolve();
  ok(el.innerHTML.includes('Identity'), 'and the section draws when the data lands');

  let failedLoads = 0;
  const el2 = fakeEl();
  mountSection('features', el2, nullHost(ch, { load: () => { failedLoads++; return Promise.reject(new Error('offline')); } }));
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  ok(el2.innerHTML.includes(feat.FAILED), 'a file that will not load is said');
  is(failedLoads, 1, 'once, not retried in a loop');
}

/* ---- the table keeps every export other modules import ---- */
{
  for (const n of ['pathEntry', 'talentEntry', 'speciesEntry', 'stepsOf', 'classFeaturesOf', 'pathsFor', 'talentsFor', 'optionGrid', 'speciesDrill', 'applySpecies', 'openSpeciesDrill', 'resetFeaturePicker', 'ensureFeatureData', 'initFeatures', 'renderFeaturesPanel']) {
    ok(typeof tableFeatures[n] === 'function', `features.js still exports ${n}`);
  }
  is(tableFeatures.CLASS_KEYS, id.CLASS_KEYS, 'and CLASS_KEYS');
  ok(tableFeatures.applySpecies === id.applySpecies && tableFeatures.openSpeciesDrill === feat.openSpeciesDrill && tableFeatures.resetFeaturePicker === feat.resetFeaturePicker, 'the very same functions as the shared ones');
  ok(checkHost(tableHost(hero(), () => {})), 'the table host meets the contract');
  const src = read('gaslight/scripts/features.js');
  ok(!/export \*/.test(src), 'the shim names its exports (the module checker does not follow export *)');
  ok(!/function featureCard|function identityBlock/.test(src), "and the table's own panel code is gone");
}

/* ---- the wiring ---- */
{
  const bridge = read('scripts/check20/bridge.js');
  ok(bridge.includes("./sheet/sections/features.js") && bridge.includes('features: featuresSection'), 'the bridge registers the section and hands the page its picker state');
  const sw = read('companion/service-worker.js');
  ok(+(sw.match(/const CACHE = 'arc20-v(\d+)'/) || [])[1] >= 63, 'the Companion cache is bumped');
  for (const f of ['../scripts/check20/sheet/sections/features.js', '../scripts/check20/identity.js', '../scripts/check20/othergains.js', '../styles/sheet/features.css']) {
    ok(sw.includes(`'${f}'`), `PRECACHE has ${f}`);
  }
  ok(read('gaslight/table.html').includes('../styles/sheet/features.css'), 'the table links the stylesheet');
  const html = read('companion/active-sheet.html');
  ok(html.includes('../styles/sheet/features.css'), 'and the Companion');
  ok(html.indexOf('sheet/play.css') < html.indexOf('sheet/features.css'), 'after the other sheet styles');
  const css = read('styles/sheet/features.css');
  ok(!/#[0-9a-fA-F]{3,8}\b/.test(css), 'no raw colours');
  ok(css.includes('.c20-feat--touch') && css.includes('.c20-feat:not(.c20-feat--touch)') && /display: contents/.test(css), 'a touch variant, and the table root passes through');
  ok(/font-size: calc\(\d+(\.\d+)?px \* var\(--fs\)\)/.test(css) && !/font-size: \d+px/.test(css), 'font sizes follow --fs');

  const as = read('scripts/active-sheet.js');
  ok(as.includes("mountSheetSection('features', el)") && as.includes('mountFeaturesPanel();'), 'the Companion mounts it');
  ok(/for \(const child of tab\.children\) if \(child !== el\) child\.hidden = true;/.test(as.slice(as.indexOf('function mountFeaturesPanel'))), 'and hides the old Class & Path, species view and Other Gains');
  ok(html.includes('id="class-select"') && html.includes('id="species-view"') && html.includes('id="other-gains-list"'), 'the old markup is hidden, not deleted (S12)');
  ok(/pickSpecies: \(\) => showSpeciesDrill\(\)/.test(as), "Bio's Change opens the shared species drill");
  ok(/function showSpeciesDrill\(\) \{\s*setActivePanel\('actions'\);\s*setFeatTab\('class'\);\s*window\.Check20Sheet\?\.features\?\.openSpeciesDrill/.test(as), 'on the Features tab');
  ok(as.includes('closeFeaturePicker()'), 'leaving the tab closes an open chooser');

  const sheet = read('gaslight/scripts/sheet.js');
  ok(sheet.includes('initFeatures(changed, c => tableHost(c, changed))'), 'the table gives the panel its host');
  ok(sheet.includes('openSpeciesDrill()') && sheet.includes('resetFeaturePicker()'), "and still opens and resets the chooser");
  ok(read('scripts/check20/sheet/host.js').includes('shared Features chooser'), 'host.js documents pickSpecies');
  ok(read('scripts/check20/sheet/fields.js').includes("'scripts/check20/sheet/sections/features.js'"), 'the coverage register reads the section');
  for (const surface of ['vtt', 'companion']) is(coverageGaps(surface, read).length, 0, `coverage: no gaps on ${surface}`);
}

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
