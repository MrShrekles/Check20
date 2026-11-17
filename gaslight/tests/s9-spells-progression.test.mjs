/* One-sheet stage S9: Spells and Progression as shared sections, mounted by
   both apps, and "Magic" on gear meaning the spellcasting check.

   The rules in scripts/check20/steps.js and character.js (parseCheckMods,
   recalcGear), the sections' pure parts, mounts with nullHost against a
   stand-in element (casting with and without Mana, the tier picker, the
   override, favourites, search and sort; taking a step, the grant asked
   inline, giving a step back, XP buttons, Custom Gains; data that will not
   load), and the wiring on both apps. The screens are on the check-by-hand
   list in docs/notes/one-sheet-s9.md. */

import * as sp from '../../scripts/check20/sheet/sections/spells.js';
import * as pg from '../../scripts/check20/sheet/sections/progression.js';
import * as steps from '../../scripts/check20/steps.js';
import * as tableSpells from '../scripts/spells.js';
import * as tableProg from '../scripts/progression.js';
import * as tableGain from '../scripts/stepgain.js';
import { sections, mountSection } from '../../scripts/check20/sheet/mount.js';
import { nullHost } from '../../scripts/check20/sheet/host.js';
import { makeCharacter } from '../scripts/character.js';
import {
  parseCheckMods, recalcGear, phoneGearView, setClassSources, checkTotal, castingCheck, manaMax,
} from '../../scripts/check20/character.js';
import { trayModel, trayResult } from '../../scripts/check20/tray.js';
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

const SPELLS = [
  {
    name: 'Ember', origin: 'Flame', manner: 'Evocation',
    effects: [
      { intent: 'Surge', cost: 3, range: '30 ft', effect: 'A gout of fire. Deal [[2d6]] fire damage.', damageType: 'Fire' },
      { intent: 'Whisper', cost: 1, range: '10 ft', effect: 'A spark lights a candle.' },
    ],
  },
  { name: 'Calm', origin: 'Mind', manner: 'Charm', effects: [{ intent: 'Whisper', cost: 0, effect: 'Soothes a beast.' }] },
  { name: 'Bloom', origin: 'Life', manner: 'Growth', effects: [{ intent: 'Shout', cost: 5, effect: 'Flowers burst from the ground.' }] },
];

const st = (name, description, extra = {}) => ({ name, description, ...extra });
const CLASS_NEW = {
  mage: [
    {
      name: 'Arcanist', origin: 'arcane',
      path: { steps: [st('Arcanist', 'Zero.', { step: 0 }), st('Bolt', 'One.', { step: 1 }), st('Ward', 'Two.', { step: 2 }), st('Nova', 'Three.', { step: 3 })] },
    },
    {
      name: 'Focus', origin: 'pure',
      talent: { steps: [st('Focus', 'Zero.', { step: 0 }), st('Sharp', 'A.', { step: 1 }), st('Keen', 'B.', { step: 2 })] },
    },
  ],
};
const DATA = { spells: SPELLS, 'class-new': CLASS_NEW };

function hero(extra = {}) {
  const ch = makeCharacter({ id: 'h', name: 'Iri' });
  ch.res.mana.current = 4;
  ch.res.mana.max = 6;
  return Object.assign(ch, extra);
}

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
const tgt = (map, extra = {}) => ({ closest: sel => map[sel] || null, dataset: {}, matches: () => false, ...extra });

function mount(name, ch, over = {}) {
  const host = nullHost(ch, { data: n => DATA[n] ?? null, ...over });
  const el = fakeEl();
  mountSection(name, el, host);
  return { host, el, calls: n => host.calls.filter(c => c[0] === n) };
}

/* ---- "Magic" is the spellcasting check (ruled 2026-11-10) ---- */
{
  is(parseCheckMods('Magic -1'), {}, 'without a casting check, Magic is ignored (as before)');
  is(parseCheckMods('Stealth -1, Magic -1', 'int'), { ste: -1, int: -1 }, 'with one, Magic lands on it');
  is(parseCheckMods('Magic -2, Spirit +1', 'spi'), { spi: -1 }, 'Magic and the check itself add up');
  is(parseCheckMods('Magic -1', 'nope'), {}, 'a casting key that is not a check is ignored');
  is(parseCheckMods('magic+2', 'luc'), {}, 'nor a misspelt one');
  is(parseCheckMods('magic+2', 'lck'), { lck: 2 }, 'any case, any spacing');

  const robes = { name: 'Arcane Robes', category: 'armor', armor: 2, checkPenalty: 'Magic -1', equipped: true, worn: true };
  const ch = hero({ equipment: [robes] });
  recalcGear(ch);
  is(ch.checks.spi.armorBonus, -1, 'default caster: Magic -1 moves Spirit');
  ch.castingCheck = 'int';
  recalcGear(ch);
  is([ch.checks.spi.armorBonus, ch.checks.int.armorBonus], [0, -1], 'an override moves it to Intellect, and Spirit goes back');
  recalcGear(ch, { castKey: 'obs' });
  is(ch.checks.obs.armorBonus, -1, 'a caller may name the check');

  setClassSources(() => [{ text: 'Intellect is your Spellcasting check.', from: 'Arcanist' }]);
  const cls = hero({ equipment: [robes] });
  is(castingCheck(cls), 'int', 'the class text names Intellect');
  recalcGear(cls);
  is(cls.checks.int.armorBonus, -1, 'and Magic -1 follows it');
  recalcGear(cls, { noArmorPenalty: true });
  is(cls.checks.int.armorBonus, 0, 'armor without its penalties (the Tank) skips a Magic minus too');
  setClassSources(null);

  const phone = {
    char: { castingCheck: 'luk' },
    checks: { physical: [{ key: 'agi', mod: 0 }], mental: [{ key: 'spi', mod: 2 }, { key: 'lck', mod: 0 }] },
    resources: {}, equipment: [robes],
  };
  is(phoneGearView(phone).castingCheck, 'luk', 'the phone view carries the override');
  recalcGear(phoneGearView(phone), { castKey: 'lck' });
  is([phone.checks.mental[0].armorBonus, phone.checks.mental[1].armorBonus], [0, -1], 'the Companion passes its casting check and Magic lands there');
}

/* ---- steps.js ---- */
{
  ok(sections().includes('progression') && sections().includes('spells'), 'both sections are registered');
  const ch = hero({ classKey: 'mage', pathName: 'Arcanist', talentName: 'Focus' });
  ch.progression.xp = 50;
  const path = CLASS_NEW.mage[0], talent = CLASS_NEW.mage[1];
  let rows = steps.stepRows(ch, path, 'path');
  is(rows.map(r => r.state), ['taken', 'next', 'locked', 'locked'], 'a path: the opening step taken, the next one offered, the rest locked');
  is([rows[0].free, rows[0].refundable], [true, false], 'the opening step is free and never given back');
  is(steps.xpSpent(ch), 0, 'the opening steps cost nothing');
  is(steps.takeStep(ch, path, 'path', 2), { ok: false, why: 'Take the step before it first.' }, 'a path step out of order is refused');
  is(steps.takeStep(ch, path, 'path', 1), { ok: true, key: 'Arcanist:1' }, 'the next one is taken');
  is(steps.xpSpent(ch), 20, 'for 20 XP');
  is(steps.takeStep(ch, path, 'path', 1).why, 'Already taken.', 'not twice');
  steps.takeStep(ch, path, 'path', 2);
  is(steps.xpAvailable(ch), 10, '50 less 40');
  is(steps.takeStep(ch, talent, 'talent', 2), { ok: false, why: 'Needs 20 XP' }, 'short of XP');
  rows = steps.stepRows(ch, path, 'path');
  is([rows[1].refundable, rows[2].refundable], [false, true], 'only the last path step can be given back');
  ok(!steps.giveBackStep(ch, path, 'path', 1), 'an earlier one is refused');
  ok(steps.setStepGain(ch, 'Arcanist:2', { type: 'check', key: 'int' }), 'a grant is kept');
  is(checkTotal(ch, 'int'), 1, 'and counts');
  ok(steps.giveBackStep(ch, path, 'path', 2), 'the last one goes back');
  is([ch.progression.pathChecked['Arcanist:2'], ch.progression.gains['Arcanist:2'], checkTotal(ch, 'int')], [undefined, undefined, 0], 'with its grant');
  ok(!steps.setStepGain(ch, 'Arcanist:1', { type: 'check', key: 'zzz' }) && !steps.setStepGain(ch, 'Arcanist:1', { type: 'gold' }) && !steps.setStepGain(ch, 'Arcanist:1', null), 'bad grants are refused');
  ch.progression.xp = 200;
  steps.takeStep(ch, talent, 'talent', 2);
  is(steps.stepRows(ch, talent, 'talent').map(r => r.state), ['taken', 'next', 'taken'], 'a talent: any order');
  ok(steps.stepRows(ch, talent, 'talent')[2].refundable, 'and any one back');
  is(steps.ungranted(ch).sort(), ['Arcanist:1', 'Focus:2'], 'two steps without a grant');
  is([steps.setXp(ch, -5), steps.setXp(ch, '12.7'), steps.addXp(ch, -20), steps.addXp(ch, 5)], [0, 12, 0, 5], 'XP is whole and never below 0');
  is(steps.gainLabel(ch, { type: 'check', key: 'agi' }), '+1 Agility', 'a grant reads as a line');
  const g = steps.gainChoices(ch);
  is([g.checks.length, g.cap, g.mana.to, g.classRes.ok], [10, 15, manaMax(ch) + 1, false], 'the chooser offers ten checks, Mana, and no class resource here');
  ch.res.classRes.label = 'Focus Points'; ch.res.classRes.max = 3;
  is([steps.gainChoices(ch).classRes.ok, steps.gainChoices(ch).classRes.to], [true, 4], 'a named resource is offered');
  is(tableProg.XP_PER_STEP, 20, 'the table keeps its names');
  ok(tableProg.xpAvailable === steps.xpAvailable && tableGain.gainLabel === steps.gainLabel, 'from the shared rules');
}

/* ---- Spells: pure parts ---- */
{
  is(sp.spellTiers(SPELLS[0]).map(t => t.intent), ['Whisper', 'Surge'], 'tiers in ascending power');
  is(sp.filterSpells(SPELLS, { q: 'candle' }).map(s => s.name), ['Ember'], 'search reads effect text (the phone did)');
  is(sp.filterSpells(SPELLS, { q: 'charm' }).map(s => s.name), ['Calm'], 'and the manner (the table did)');
  is(sp.filterSpells(SPELLS, { origin: 'Life' }).map(s => s.name), ['Bloom'], 'origin filters');
  is(sp.sortSpells(SPELLS, 'name').map(s => s.name), ['Bloom', 'Calm', 'Ember'], 'A to Z');
  is(sp.sortSpells(SPELLS, 'cost').map(s => s.name), ['Calm', 'Ember', 'Bloom'], 'by the cheapest tier');
  is(sp.sortSpells(SPELLS, 'origin').map(s => s.origin), ['Flame', 'Life', 'Mind'], 'by origin');
  is(sp.originsOf(SPELLS), ['Flame', 'Life', 'Mind'], 'the origins');

  const ch = hero();
  is(sp.toggleFav(ch, 'Ember'), true, 'starred');
  is(sp.toggleFav(ch, 'Ember'), false, 'and unstarred');

  let b = sp.castingBlock(ch);
  is([b.key, b.how, b.label], ['spi', 'default', 'Spirit'], 'the default is Spirit');
  ok(/default/.test(b.from), 'and says so');
  setClassSources(() => [{ text: 'Intellect is your Spellcasting check.', from: 'Arcanist' }]);
  b = sp.castingBlock(ch);
  is([b.key, b.how, b.from], ['int', 'class', 'From Arcanist'], 'a mage path names its own, and where it came from');
  ok(sp.setCastingCheck(ch, 'obs'), 'the override is set');
  b = sp.castingBlock(ch);
  is([b.key, b.how, b.from, b.found.key, b.override], ['obs', 'override', 'Set by hand', 'int', 'obs'], 'the override wins, and the found check is still named');
  ok(sp.setCastingCheck(ch, '') && !ch.castingCheck, 'and cleared');
  ok(!sp.setCastingCheck(ch, 'nonsense'), 'nonsense clears nothing that is not set');

  const r = sp.castRollOf(ch, SPELLS[0], SPELLS[0].effects[0]);
  is([r.cost, r.spec.label, r.spec.damage.formula, r.opts.checks.key, r.opts.spend], [3, 'Ember · Surge', '2d6', 'int', { cost: 3, optional: true }],
    'a cast: its cost, the check it casts with, the damage, and the Mana as a choice');
  ok(/Arcanist/.test(r.opts.checks.why), 'the tray says why that check');
  ok(!sp.castRollOf(ch, SPELLS[1], SPELLS[1].effects[0]).opts.spend, 'a free cast asks nothing about Mana');
  setClassSources(null);

  const m = trayModel(r.spec, r.opts);
  is(trayResult(m, r.spec, {}).spend, true, 'the tray spends by default');
  is(trayResult(m, r.spec, { spend: false }).spend, false, 'and the player may decline');

  const c = hero();
  is(sp.spendMana(c, 3, { spend: true }), { cost: 3, spent: 3, short: 0, declined: false }, 'spent');
  is(c.res.mana.current, 1, 'from the pool');
  is(sp.spendMana(c, 3, undefined), { cost: 3, spent: 1, short: 2, declined: false }, 'a roll with no tray spends (the table with the tray off)');
  is(c.res.mana.current, 0, 'never below 0');
  is(sp.spendMana(c, 3, { spend: false }).declined, true, 'declined takes nothing');
  is(sp.spendLine({ cost: 3, short: 2 }), "Cast with 2 Mana short: the Narrator's call", 'short is said');
  is(sp.spendLine({ cost: 3, declined: true }), 'Cast without Mana', 'and declined');
  is(sp.spendLine({ cost: 0 }), '', 'free says nothing');

  const n = sp.spellNote(c, SPELLS[0], SPELLS[0].effects[0]);
  is([n.type, n.label, n.text, n.rolls], ['note', 'Ember · Surge', 'A gout of fire. Deal 2d6 fire damage.', ['2d6']], 'read out: the text and its dice');
}

/* ---- Spells: mounted ---- */
{
  sp.resetSpellsUi();
  sp.setSpellsTab('all');
  const ch = hero();
  const m = mount('spells', ch, { layout: 'touch' });
  ok(m.el.classList.contains('c20-spells--touch'), 'the phone gets the touch root');
  ok(m.el.innerHTML.includes('Spellcasting check') && m.el.innerHTML.includes('data-sp-castcheck'), 'the Spellcasting check block with its override');
  ok(m.el.innerHTML.includes('data-sp-search') && m.el.innerHTML.includes('data-sp-sort="cost"'), 'All has search and sort');
  ok(m.el.innerHTML.includes('class="spellorigin"'), 'sorted by origin, with headings');

  const card = name => ({ dataset: { spName: name } });
  const act = a => ({ dataset: { spAct: a } });
  // The head's cast: Ember has two tiers, so it asks which.
  m.el.fire('click', tgt({ '[data-sp-act]': act('castpick'), '[data-sp-name]': card('Ember') }));
  ok(m.el.innerHTML.includes('data-sp-at="1"'), 'two tiers: the picker opens');
  is(m.calls('roll').length, 0, 'nothing rolled yet');
  m.el.fire('click', tgt({ '[data-sp-at]': { dataset: { spAt: '1' } }, '[data-sp-name]': card('Ember') }));
  const roll = m.calls('roll')[0];
  ok(roll && roll[1].label === 'Ember · Surge', 'the chosen tier is cast through host.roll');
  ok(!m.el.innerHTML.includes('data-sp-at='), 'and the picker closes');
  roll[2].rolled({ total: 9 }, { spend: true });
  is([ch.res.mana.current, m.calls('changed').at(-1)?.[2]], [1, 'res.mana'], 'the Mana goes once the dice land');
  m.host.calls.length = 0;
  m.el.fire('click', tgt({ '[data-sp-act]': act('castpick'), '[data-sp-name]': card('Calm') }));
  is(m.calls('roll').length, 1, 'one tier casts at once');
  m.calls('roll')[0][2].rolled({ total: 3 }, {});
  is(m.calls('changed').length, 0, 'a free cast changes nothing');

  m.host.calls.length = 0;
  m.el.fire('click', tgt({ '[data-sp-act]': act('castpick'), '[data-sp-name]': card('Bloom') }));
  m.calls('roll')[0][2].rolled({ total: 3 }, { spend: false });
  is([ch.res.mana.current, m.calls('toast')[0]?.[1]], [1, 'Cast without Mana'], 'cast without Mana: nothing taken, and said');

  m.el.fire('click', tgt({ '[data-sp-act]': act('fav'), '[data-sp-name]': card('Bloom') }));
  is([ch.favoriteSpells, m.calls('changed').at(-1)?.[2]], [['Bloom'], 'favoriteSpells'], 'starred and saved');

  m.el.fire('click', tgt({ '[data-sp-act]': act('fold'), '[data-sp-name]': card('Ember') }));
  ok(m.el.innerHTML.includes('data-sp-tier="1"'), 'the head opens the card with its tiers');
  m.host.calls.length = 0;
  m.el.fire('click', tgt({ '[data-sp-act]': act('send'), '[data-sp-tier]': { dataset: { spTier: '0' } }, '[data-sp-name]': card('Ember') }));
  is(m.calls('say')[0]?.[1]?.label, 'Ember · Whisper', 'a tier is read out to the table');
  m.el.fire('click', tgt({ '[data-sp-act]': act('cast'), '[data-sp-tier]': { dataset: { spTier: '0' } }, '[data-sp-name]': card('Ember') }));
  is(m.calls('roll')[0]?.[1]?.label, 'Ember · Whisper', 'and cast from its row');

  const results = { innerHTML: '' };
  m.el.fields['[data-sp-results]'] = results;
  m.el.fire('input', { matches: s => s === '[data-sp-search]', value: 'bloom' });
  ok(results.innerHTML.includes('Bloom') && !results.innerHTML.includes('Ember'), 'typing redraws the results only');

  m.host.calls.length = 0;
  m.el.fire('change', { matches: s => s === '[data-sp-castcheck]', value: 'lck' });
  is([ch.castingCheck, m.calls('changed')[0]?.[2]], ['lck', 'castingCheck'], 'the override is set from the block');

  m.el.fire('click', tgt({ '[data-sp-tab]': { dataset: { spTab: 'favorites' } } }));
  ok(m.el.innerHTML.includes('data-sp-name="Bloom"') && !m.el.innerHTML.includes('data-sp-search'), 'Favourites shows the starred, no search');
  sp.resetSpellsUi();
  is(sp.spellsTab(), 'favorites', 'the tab is kept across a reset');

  let resolve;
  const slow = mount('spells', hero(), { data: () => null, load: () => new Promise(r => { resolve = r; }) });
  is(slow.el.innerHTML, `<div class="sempty">${sp.LOADING}</div>`, 'loading is said');
  const bad = mount('spells', hero(), { data: () => null, load: () => Promise.reject(new Error('x')) });
  await Promise.resolve(); await Promise.resolve();
  is(bad.el.innerHTML, `<div class="sempty">${sp.FAILED}</div>`, 'a file that will not load is said once');
  resolve?.();
}

/* ---- Progression: mounted ---- */
{
  pg.resetProgressionUi();
  const ch = hero({ classKey: 'mage', pathName: 'Arcanist', talentName: 'Focus' });
  ch.progression.xp = 30;
  const m = mount('progression', ch);
  ok(m.el.innerHTML.includes('Path · Arcanist') && m.el.innerHTML.includes('Talent · Focus'), 'the path and the talent');
  ok(m.el.innerHTML.includes('data-xp-add="-5"') && m.el.innerHTML.includes('data-xp-add="5"'), 'the quick XP buttons, on both apps');
  ok(m.el.innerHTML.includes('Custom Gains'), 'and Custom Gains');

  const row = (kind, i) => ({ dataset: { stepKind: kind, stepI: String(i) } });
  m.el.fire('click', tgt({ '[data-prog-act]': { dataset: { progAct: 'tick' } }, '[data-step-kind]': row('path', 1) }));
  is([ch.progression.pathChecked['Arcanist:1'], m.calls('changed').at(-1)?.[2]], [true, 'progression'], 'a step is taken');
  is(pg.askingFor()?.key, 'Arcanist:1', 'and its grant is asked');
  ok(mount('progression', ch).el.innerHTML.includes('data-gainbox'), 'inline, under the step, once the host redraws');
  m.el.fire('click', tgt({ '[data-gain-pick]': { dataset: { gainPick: 'check', gainKey: 'int' } } }));
  is(ch.progression.gains['Arcanist:1'], { type: 'check', key: 'int' }, 'the grant is kept');
  is(pg.askingFor(), null, 'and the question is gone');

  m.host.calls.length = 0;
  m.el.fire('click', tgt({ '[data-prog-act]': { dataset: { progAct: 'tick' } }, '[data-step-kind]': row('talent', 2) }));
  is(m.calls('toast')[0]?.[1], 'Needs 20 XP', 'short of XP is said');

  m.el.fire('click', tgt({ '[data-xp-add]': { dataset: { xpAdd: '5' } } }));
  is(ch.progression.xp, 35, '+5');
  m.el.fire('change', { matches: s => s === '[data-xp-total]', value: '60' });
  is(ch.progression.xp, 60, 'typed');
  m.el.fire('click', tgt({ '[data-prog-act]': { dataset: { progAct: 'tick' } }, '[data-step-kind]': row('talent', 2) }));
  m.el.fire('click', tgt({ '[data-gain-pick]': { dataset: { gainPick: 'later' } } }));
  is([ch.progression.talentChecked['Focus:2'], ch.progression.gains['Focus:2']], [true, undefined], 'Decide later leaves it without a grant');
  ok(m.el.innerHTML.includes('data-prog-act="assign-all"'), 'and the Experience block says so');

  m.el.fire('click', tgt({ '[data-prog-act]': { dataset: { progAct: 'assign-all' } } }));
  is([pg.askingFor()?.key, pg.askingFor()?.name], ['Focus:2', 'Keen'], 'one by one, by the step name');
  m.el.fire('click', tgt({ '[data-gain-pick]': { dataset: { gainPick: 'mana' } } }));
  is(ch.progression.gains['Focus:2'], { type: 'mana' }, '+1 Mana');

  m.el.fire('click', tgt({ '[data-prog-act]': { dataset: { progAct: 'gain' } }, '[data-step-kind]': row('path', 1) }));
  is(pg.askingFor()?.key, 'Arcanist:1', 'a grant already chosen can be changed');
  m.el.fire('click', tgt({ '[data-gain-pick]': { dataset: { gainPick: 'cancel' } } }));
  is([pg.askingFor(), ch.progression.gains['Arcanist:1']], [null, { type: 'check', key: 'int' }], 'closing changes nothing');

  m.el.fire('click', tgt({ '[data-prog-act]': { dataset: { progAct: 'tick' } }, '[data-step-kind]': row('talent', 2) }));
  is([ch.progression.talentChecked['Focus:2'], ch.progression.gains['Focus:2']], [undefined, undefined], 'a talent step given back, with its grant');

  m.el.fields['[data-gain-new]'] = { value: 'A scar from the crypt' };
  m.el.fire('click', tgt({ '[data-gain-add]': {} }));
  is(ch.progression.otherGains, ['A scar from the crypt'], 'a Custom Gain, the same list as Other Gains');
  m.el.fire('click', tgt({ '[data-gain-del]': { dataset: { gainDel: '0' } } }));
  is(ch.progression.otherGains, [], 'and removed');

  const none = mount('progression', hero());
  ok(none.el.innerHTML.includes('Choose a class, path and talent in Features first.'), 'no path yet: says where to choose one');
  const bad = mount('progression', hero(), { data: () => null, load: () => Promise.reject(new Error('x')) });
  await Promise.resolve(); await Promise.resolve();
  is(bad.el.innerHTML, `<div class="sempty">${pg.FAILED}</div>`, 'class data that will not load is said once');
}

/* ---- wiring ---- */
{
  ok(typeof tableSpells.renderSpellsPanel === 'function' && typeof tableSpells.resetSpellBrowser === 'function', 'the table keeps its Spells names');
  ok(read('gaslight/scripts/spells.js').includes("mountSection('spells', el, tableHost(ch, onChanged))"), 'and mounts the section');
  ok(read('gaslight/scripts/progression.js').includes("mountSection('progression', el, tableHost(ch, onChanged))"), 'Progression too');
  const sheet = read('gaslight/scripts/sheet.js');
  ok(sheet.includes('renderSpellsPanel(ch)') && !sheet.includes('spellTabs'), 'the sheet window has no Spells sub-tabs of its own: they are in the section');
  ok(read('gaslight/scripts/rolltray.js').includes('data-tray-spend'), "the table's tray offers Spend Mana");
  ok(/opts\?\.rolled\?\.\(msg, r\)/.test(read('gaslight/scripts/sheethost.js')), 'the table passes the tray result back');

  const as = read('scripts/active-sheet.js');
  ok(as.includes("mountSheetSection('spells', el)") && as.includes("document.getElementById('feat-tab-spells')"), 'the Companion mounts Spells in Features > Spells');
  ok(as.includes("mountSheetSection('progression', el)") && as.includes("document.getElementById('panel-progression')"), 'and Progression in its panel');
  ok(/mountSpellsPanel\(\);\s*mountProgressionPanel\(\);/.test(as), 'once the class data is in');
  ok(as.includes('rolled?.(msg, out);') && !as.includes('spend: _noSpend'), 'its host passes the Mana choice through');
  ok(as.includes("castKey: getSpellcastingStat() || 'spi'"), 'and its gear knows the casting check');

  const bridge = read('scripts/check20/bridge.js');
  ok(bridge.includes("'./sheet/sections/spells.js'") && bridge.includes("'./sheet/sections/progression.js'"), 'the bridge loads both');
  const sw = read('companion/service-worker.js');
  for (const f of ['sections/spells.js', 'sections/progression.js', 'check20/steps.js', 'sheet/spells.css', 'sheet/progression.css']) ok(sw.includes(f), `precached: ${f}`);
  ok(!sw.includes("'arc20-v63'"), 'the cache version moved on');
  for (const page of ['companion/active-sheet.html', 'gaslight/table.html']) {
    const h = read(page);
    ok(h.includes('styles/sheet/spells.css') && h.includes('styles/sheet/progression.css'), `${page} links the styles`);
  }
  ok(read('scripts/check20/sheet/fields.js').includes("'scripts/check20/sheet/sections/spells.js'"), 'the coverage register reads the sections');
  for (const surface of ['vtt', 'companion']) is(coverageGaps(surface, read).length, 0, `coverage: no gaps on ${surface}`);
}

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
