/* One-sheet stage S10: Rules as one shared data model, and one Rules in the
   VTT. The model in scripts/check20/rulesref.js (search, the four lists,
   counts, the damage table roll both apps now share), the shared Rules
   section mounted with nullHost against a stand-in element (views, the
   search and its counts, the glossary's type filter, rolling a table,
   sending an action, data that will not load), and the wiring: the table's
   sidebar mounts it and the rail's Rules section is gone; the Companion
   mounts it in its Rules panel. The screens are on the check-by-hand list in
   docs/notes/one-sheet-s10.md. */

import * as rr from '../../scripts/check20/rulesref.js';
import * as sec from '../../scripts/check20/sheet/sections/rules.js';
import * as tableRulesref from '../scripts/rulesref.js';
import { rollEffect as tableRollEffect } from '../scripts/reference.js';
import { rulesHost } from '../scripts/rulespane.js';
import { tableData } from '../scripts/sheethost.js';
import { sections, mountSection } from '../../scripts/check20/sheet/mount.js';
import { nullHost, checkHost, HOST_OPTIONAL } from '../../scripts/check20/sheet/host.js';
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

const GLOSSARY = [
  { term: 'Advantage', type: 'roll', category: 'Dice', definition: 'Roll twice, keep the higher.' },
  { term: 'Bleeding', type: 'condition', category: 'Corpus', definition: 'You lose a wound each turn.', duration: 'Until healed' },
  { term: 'Dash', type: 'action', category: 'Action', definition: 'Move twice your speed.' },
];
const DAMAGE = {
  rule: 'Roll once per extra success.',
  types: {
    Slashing: { category: 'Physical', icon: 'x', desc: 'Cuts.', entries: ['Bleeding', 'Scar', 'Disarmed', 'Prone', 'Torn', 'Maimed'] },
    Fire: { category: 'Elemental', icon: 'f', desc: 'Heat.', entries: ['Burning', 'Singed', 'Smoke'] },
  },
};
const CONDITIONS = [
  { name: 'Bleeding', category: 'Corpus', effect: 'Lose a wound each turn.', duration: '1 minute' },
  { name: 'Blind', category: 'Sense', effect: 'You cannot see.' },
  { name: 'Prone', category: 'Corpus', effect: 'You are on the ground.' },
];
const ACTIONS = [{ group: 'Actions' }, { name: 'Attack', desc: 'Make an attack.' }, { group: 'Off-Actions' }, { name: 'Dodge', desc: 'Step aside, burning nothing.' }];
const DATA = { glossary: GLOSSARY, damage: DAMAGE, conditions: CONDITIONS, actions: ACTIONS };

function fakeEl(fields = {}) {
  const on = {};
  return {
    innerHTML: '', fields,
    classList: { set: new Set(), add(c) { this.set.add(c); }, contains(c) { return this.set.has(c); } },
    addEventListener: (t, f) => { (on[t] ||= []).push(f); }, removeEventListener: () => {},
    querySelector: sel => fields[sel] || null,
    fire(type, target) { for (const f of on[type] || []) f({ type, target, preventDefault() {} }); },
  };
}
const tgt = (map, extra = {}) => ({ closest: sel => map[sel] || null, dataset: {}, matches: () => false, ...extra });

function mount(over = {}, ch = { name: 'Iri' }) {
  const host = nullHost(ch, { data: n => DATA[n] ?? null, ...over });
  const el = fakeEl();
  mountSection('rules', el, host);
  return { host, el, calls: n => host.calls.filter(c => c[0] === n) };
}

/* ---- the model ---- */
{
  ok(rr.matches('fire burn', 'Fire', ['Burning']), 'word by word, across fields');
  ok(!rr.matches('fire ice', 'Fire', ['Burning']), 'every word must be somewhere');
  ok(rr.matches('', 'x'), 'an empty search matches');

  is(rr.glossaryHits(GLOSSARY, 'twice').map(g => g.term), ['Advantage', 'Dash'], 'the glossary reads terms and definitions');
  is(rr.glossaryHits(GLOSSARY, 'twice', 'action').map(g => g.term), ['Dash'], 'and filters by type');
  is(rr.glossaryTypes(GLOSSARY), ['roll', 'condition', 'action'], 'its types, first seen first');
  is(rr.glossaryHits(null, 'x'), [], 'no glossary, no hits');

  is(Object.keys(rr.tablesOf(DAMAGE)), ['Slashing', 'Fire'], 'tables from the whole file');
  ok(rr.tablesOf(DAMAGE.types) === DAMAGE.types, 'or from its types');
  is(rr.tableKey(DAMAGE.types, '⚔️ slashing'), 'Slashing', 'a table by any spelling');
  is(rr.tableKey(DAMAGE.types, 'Cold'), null, 'none by a name it does not have');
  is(rr.groupTables(rr.filterTables(DAMAGE.types, '')).map(g => g[0]), ['Physical', 'Elemental'], 'grouped in the website order');
  is(rr.filterTables(DAMAGE.types, 'smoke').map(p => p[0]), ['Fire'], 'a search finds a row inside a table');

  const seq = [0.99, 0, 0.5];
  const m = rr.tableRoll(DAMAGE.types, 'slashing', {
    times: 3, charName: 'Iri', rand: () => seq.shift(), effectOf: r => (r === 'Bleeding' ? 'Lose a wound each turn.' : ''),
  });
  is([m.type, m.charName, m.label, m.icon], ['table', 'Iri', 'Slashing table', 'x'], 'a table card, in a name');
  is(m.results.map(r => [r.roll, r.sides, r.result]), [[6, 6, 'Maimed'], [1, 6, 'Bleeding'], [4, 6, 'Prone']], 'one die the size of the table per roll');
  is(m.results[1].effect, 'Lose a wound each turn.', 'a row that names a condition carries its effect');
  is(rr.tableRoll(DAMAGE.types, 'Fire', { rand: () => 0.999 }).results[0].sides, 3, 'a short table rolls a short die (the phone always rolled a d6)');
  is(rr.tableRoll(DAMAGE.types, 'Cold'), null, 'no table, no roll');

  is(rr.rollEffect('Blind'), 'Disadvantage on every check', 'Blind hits every check');
  is(rr.rollEffect('Nothing'), '', 'a condition with no roll effect says nothing');
  ok(tableRollEffect === rr.rollEffect, 'the table imports the same rollEffect');
  is(rr.conditionEffect(CONDITIONS, 'Prone'), 'You are on the ground.', "a condition's effect by name");

  const a = rr.actionRows(ACTIONS, GLOSSARY);
  is([a.source, a.rows.map(r => `${r.group}/${r.name}`)], ['phone', ['Actions/Attack', 'Off-Actions/Dodge']], 'the actions list with its groups');
  const g = rr.actionRows(null, GLOSSARY);
  is([g.source, g.rows.map(r => r.name)], ['glossary', ['Dash']], "without it, the glossary's actions");
  is(rr.groupRows(rr.filterActions(a.rows, 'burn')).map(x => x[0]), ['Off-Actions'], 'a search groups what it found');

  is(rr.rulesCounts(DATA, 'bleeding'), { glossary: 1, tables: 1, conditions: 1, actions: 0 }, 'one search, counted in all four');
  is(rr.rulesCounts({}, 'x'), { glossary: 0, tables: 0, conditions: 0, actions: 0 }, 'nothing loaded counts nothing');
  ok(tableRulesref.filterTables === rr.filterTables && tableRulesref.actionRows === rr.actionRows, "the table's rulesref.js is the shared one");
}

/* ---- the section ---- */
{
  ok(sections().includes('rules'), 'the section is registered');
  sec.resetRulesUi();
  const m = mount({ layout: 'touch' });
  ok(m.el.classList.contains('c20-rules--touch'), 'the phone gets the touch root');
  ok(m.el.innerHTML.includes('Advantage') && m.el.innerHTML.includes('data-r-type'), 'it opens on the glossary, with its type filter');
  is(m.calls('load').length, 0, 'everything is there, nothing is loaded');

  const view = v => tgt({ '[data-r-view]': { dataset: { rView: v } } });
  m.el.fire('click', view('tables'));
  ok(m.el.innerHTML.includes('Roll once per extra success.') && m.el.innerHTML.includes('data-r-table="Slashing"'), 'Damage: the rule and the tables');
  ok(!m.el.innerHTML.includes('data-r-type'), 'no type filter away from the glossary');

  m.el.fire('click', tgt({ '[data-r-table]': { dataset: { rTable: 'Slashing' } } }));
  const said = m.calls('say')[0]?.[1];
  is([said?.type, said?.charName, said?.results?.length], ['table', 'Iri', 1], "a roll goes to the chat, in the character's name");

  m.el.fire('click', view('conditions'));
  ok(m.el.innerHTML.includes('Disadvantage on every check') && m.el.innerHTML.includes('Conditions in Play'), 'Conditions: what each does to rolls, and where to put one on');
  ok(!m.el.innerHTML.includes('Apply'), 'and no Apply: the section edits nothing');

  m.el.fire('click', view('actions'));
  m.host.calls.length = 0;
  m.el.fire('click', tgt({ '[data-r-action]': { dataset: { rAction: '1' } } }));
  is(m.calls('say')[0]?.[1], { type: 'note', charName: 'Iri', label: 'Dodge', text: 'Step aside, burning nothing.' }, 'an action is sent to the chat');

  const tabs = { innerHTML: '' }, list = { innerHTML: '' };
  m.el.fields['[data-r-tabs]'] = tabs; m.el.fields['[data-r-list]'] = list;
  m.el.fire('input', { matches: s => s === '[data-r-search]', value: 'burn' });
  ok(/Glossary<b>0<\/b>/.test(tabs.innerHTML) && /Damage<b>1<\/b>/.test(tabs.innerHTML) && /Actions<b>1<\/b>/.test(tabs.innerHTML), 'typing counts the hits on every tab');
  ok(list.innerHTML.includes('Dodge') && !list.innerHTML.includes('Attack'), 'and redraws the list only');

  sec.setRulesView('glossary');
  m.el.fire('input', { matches: s => s === '[data-r-search]', value: 'twice' });
  m.el.fire('change', { matches: s => s === '[data-r-type]', value: 'action' });
  ok(list.innerHTML.includes('Dash') && !list.innerHTML.includes('Advantage'), 'the type filter narrows the glossary');
  sec.setRulesView('nonsense');
  is(sec.rulesView(), 'glossary', 'an unknown view is ignored');
  sec.resetRulesUi();

  const sp = mount({ speaker: () => 'Virgil' }, { name: '' });
  sp.el.fire('click', tgt({ '[data-r-table]': { dataset: { rTable: 'Fire' } } }));
  is(sp.calls('say')[0]?.[1]?.charName, 'Virgil', "with a speaker, it posts in the speaker's name");
  sp.el.fire('click', tgt({ '[data-r-table]': { dataset: { rTable: 'Cold' } } }));
  is(sp.calls('toast')[0]?.[1], 'There is no Cold table', 'a table that is not there is said');

  let resolveLoad;
  const store = {};
  const asked = [];
  const slow = mount({ data: n => store[n] ?? null, load: n => { asked.push(n); return new Promise(r => { resolveLoad = r; }); } });
  ok(slow.el.innerHTML.includes('Loading the glossary'), 'loading is said');
  is(asked, ['glossary', 'damage', 'conditions'], 'each file asked for once');
  store.glossary = GLOSSARY;
  resolveLoad();
  await new Promise(r => setTimeout(r, 0));
  ok(slow.el.innerHTML.includes('Advantage'), 'and drawn once it is there');

  const bad = mount({ data: n => (n === 'actions' ? ACTIONS : null), load: () => Promise.reject(new Error('x')) });
  await new Promise(r => setTimeout(r, 0));
  ok(bad.el.innerHTML.includes('The glossary could not be loaded.'), 'a file that will not load is said');
  sec.setRulesView('actions');
  const asked2 = [];
  const bad2 = mount({ data: n => (n === 'actions' ? ACTIONS : null), load: n => { asked2.push(n); return Promise.reject(new Error('x')); } });
  ok(bad2.el.innerHTML.includes('Dodge'), 'the actions do not need a file');
  is(asked2, [], 'and a file that failed is not asked for again');
  sec.resetRulesUi();
}

/* ---- the table ---- */
{
  const h = rulesHost();
  ok(checkHost(h) && typeof h.speaker === 'function' && h.getChar().name === '', 'the sidebar host meets the contract, with a speaker and no character');
  ok(HOST_OPTIONAL.includes('speaker'), 'speaker is an optional host member');
  is(tableData('actions'), null, 'no REF_ACTIONS in Node');
  is(tableData('glossary'), null, 'and no glossary until it loads');

  const html = read('gaslight/table.html');
  ok(!html.includes('data-sec="ref"'), 'the rail has no Rules tab: one Rules on the table');
  ok(html.includes('id="rulesMount"') && !html.includes('id="ruleList"'), 'the sidebar pane is the mount');
  ok(html.includes('styles/sheet/rules.css'), 'and links the styles');
  const sheet = read('gaslight/scripts/sheet.js');
  ok(!/renderRefPanel|refTabs|initReference|ref: /.test(sheet), "sheet.js draws no Rules of its own");
  ok(read('gaslight/scripts/rulespane.js').includes("mountSection('rules', el, rulesHost())"), 'rulespane.js mounts the section');
  ok(read('gaslight/scripts/tables.js').includes('tableRoll(damageTables(), type,'), "the table's damage roll is the shared rule");
  ok(!read('gaslight/scripts/glossary.js').includes('ruleList'), 'glossary.js no longer draws a list');
}

/* ---- the Companion ---- */
{
  const as = read('scripts/active-sheet.js');
  ok(as.includes("mountSheetSection('rules', el)") && as.includes("document.getElementById('panel-ref')"), 'the Companion mounts Rules in its Rules panel');
  ok(/mountProgressionPanel\(\);\s*mountRulesPanel\(\);/.test(as), 'with the others');
  ok(as.includes("case 'glossary': return list(_glossaryData);") && as.includes("case 'actions': return typeof REF_ACTIONS"), 'its host gives the glossary and the actions');
  ok(as.includes('glossary: loadGlossaryData'), 'and loads the glossary on demand');
  ok(as.includes('C20().tableRoll?.(damageData, damageType,') && as.includes('rollDamageTable(type, { times: rolls })'), 'its damage roll is the shared rule, one card for every roll');
  ok(!as.includes('name: `${table.icon} ${damageType} Table`'), 'the d6 feature card is gone');

  ok(read('scripts/check20/bridge.js').includes("import './sheet/sections/rules.js';") && read('scripts/check20/bridge.js').includes('...rulesref'), 'the bridge loads the section and the model');
  const sw = read('companion/service-worker.js');
  for (const f of ['sections/rules.js', 'check20/rulesref.js', 'sheet/rules.css']) ok(sw.includes(f), `precached: ${f}`);
  ok(!sw.includes("'arc20-v64'"), 'the cache version moved on');
  ok(read('companion/active-sheet.html').includes('styles/sheet/rules.css'), 'the page links the styles');
  for (const surface of ['vtt', 'companion']) is(coverageGaps(surface, read).length, 0, `coverage: no gaps on ${surface}`);
}

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
