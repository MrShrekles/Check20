/* The field register (scripts/check20/sheet/fields.js), checked without a
   browser.

     node tests/sheet-fields.test.mjs

   Structural checks fail: a path that does not resolve, a duplicate id, a
   section with no fields, a label with a banned word. Coverage does not: for
   each surface, every field that should be there and shows no evidence in the
   surface's source is printed as a gap. The gap lists are what later stages
   turn into failures one section at a time:

     coverageGaps('vtt', read).filter(g => g.section === 'inventory')  */

import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as shape from '../../scripts/check20/shape.js';
import * as table from '../scripts/character.js';
import { SECTIONS, FIELDS, fieldsFor, fieldsOn, coverageGaps } from '../../scripts/check20/sheet/fields.js';
import { checkHost, nullHost, HOST_FUNCTIONS } from '../../scripts/check20/sheet/host.js';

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

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = p => { const f = join(root, p); return existsSync(f) ? readFileSync(f, 'utf8') : ''; };

/* ---- characters to resolve paths on ---- */

/* The phone's save from character-shape.test.mjs, trimmed to what the paths need. */
const phone = () => ({
  char: {
    name: 'Bryn', level: 3, classKey: 'Support', pathName: 'Boneclad', talentName: 'Alchemystic',
    species: 'Gnome', speciesFeature: { name: 'Tinker', effect: 'Fix things' }, speciesSubFeature: null,
    age: '30', size: 'Small', diet: 'Omnivore', language: 'Common', motivation: 'm', trinket: 't',
    wealth: 12, theme: { a1: '#aa3355', a2: '#33aa55' }, notes: 'n', npcs: [{ name: 'Ola', loyalty: 2 }], party: [{ name: 'Moss', loyalty: 1 }],
    favoriteSpells: ['Spark'], featureOverrides: {},
    pressOnUsed: 1, longRestUsed: true, poUsesMax: 3, poResource: 1, poMana: 2,
    poArmor: 'd6', poHealing: 'd8', poDesc: 'grit teeth', lrDesc: 'sleep', lrResource: '1',
    stances: [{ name: 'Guard Stance', at: '3:1' }], stanceCap: 2,
  },
  resources: {
    hp: { current: 4, max: 9, bonus: 1 }, armor: { current: 2, max: 3, bonus: 1 }, MN: { current: 5, max: 7, flat: 7 },
    classRes: { current: 1, max: 3, baseMax: 2, label: 'Bones' },
    custom: [{ id: 'a1', label: 'Rage', current: 2, max: 3 }], moveMod: 5, lowlightMod: 0,
  },
  checks: shape.checksArrays({ agi: { mod: 3, bonus: 1, armorBonus: -1 } }),
  activeConditions: ['Bleeding', 'Dazed'],
  equipment: [{ name: 'Sword', category: 'weapon', damage: '1d6', equipped: true }],
  progression: { pathChecked: {}, talentChecked: {}, otherGains: ['a boon'], gains: {}, xp: 40 },
  chat: [{ type: 'msg', text: 'hi' }],
});

const blank = shape.toCanonical({ shape: 1 });
const tableBlank = table.makeCharacter();
const full = shape.toCanonical(phone());
full.condRounds = { Bleeding: 3 };
full.color = '#af8000';

/* Objects a new character does not carry until something is written to them
   (the shape's own finish() leaves them off), so their children cannot have a
   parent on a blank character. They are still required on the full one. */
const OPTIONAL_ROOTS = ['recovery', 'theme'];
const optionalRoot = path => path.split('.').length === 2 && OPTIONAL_ROOTS.includes(path.split('.')[0]);

/* Walks a dotted path. `parent` is whether everything above the last step is
   there; `leaf` is whether the last step has a value. */
function walk(ch, path) {
  const parts = path.split('.');
  let cur = ch;
  for (let i = 0; i < parts.length - 1; i++) {
    cur = cur?.[parts[i]];
    if (cur === null || typeof cur !== 'object') return { parent: false, leaf: false };
  }
  return { parent: true, leaf: cur[parts[parts.length - 1]] !== undefined };
}

/* ---- structure ---- */

const ids = FIELDS.map(f => f.id);
is(ids.length, new Set(ids).size, 'every field id is unique');
is(ids.filter((x, i) => ids.indexOf(x) !== i), [], 'no id repeats');

const sectionIds = SECTIONS.map(s => s.id);
is(sectionIds, ['play', 'features', 'inventory', 'spells', 'progression', 'bio', 'loyalty', 'rules', 'room'], 'the sections, in order');
for (const s of SECTIONS) ok(fieldsFor(s.id).length > 0, `section ${s.id} has at least one field`);
for (const f of FIELDS) ok(sectionIds.includes(f.section), `${f.id}: section ${f.section} is in the map`);

const KINDS = ['text', 'number', 'list', 'derived', 'toggle', 'colour'];
const DASH = new RegExp('[' + String.fromCharCode(0x2014, 0x2013) + ']');
const BANNED = /\b(GM|DM|Level|Specialization)\b/i;
for (const f of FIELDS) {
  ok(KINDS.includes(f.kind), `${f.id}: kind ${f.kind} is known`);
  ok(typeof f.label === 'string' && f.label.length > 0, `${f.id}: has a label`);
  ok(!DASH.test(f.label), `${f.id}: label has no dash character`);
  ok(!BANNED.test(f.label), `${f.id}: label has a banned word (${f.label})`);
  for (const s of ['vtt', 'companion', 'paper']) {
    const v = f.surfaces[s];
    ok(v === true || v === false || (typeof v === 'string' && v.length > 0), `${f.id}: ${s} is true, false or a reason`);
    if (typeof v === 'string') ok(!DASH.test(v), `${f.id}: ${s} reason has no dash character`);
  }
  ok(f.surfaces.paper !== true || f.section !== 'room', `${f.id}: paper does not carry the Room`);
  // S22: true on paper always has evidence to look for; a field paper skips says why.
  if (f.surfaces.paper === true) ok(typeof f.evidence.paper === 'string' && f.evidence.paper.length > 0, `${f.id}: paper is true, so it has a paper regex`);
  else ok(f.evidence.paper === null, `${f.id}: paper is not carried, so it has no paper regex`);
  if (f.section !== 'room' && f.section !== 'rules') ok(f.surfaces.paper !== false || f.id === 'bio.token', `${f.id}: paper carries everything outside Room and Rules`);
}

/* ---- paths ---- */

for (const f of FIELDS) {
  if (f.path === null) {
    ok(typeof f.elsewhere === 'string' && f.elsewhere.length > 0, `${f.id}: no path, so it says where it lives`);
    continue;
  }
  ok(/^[A-Za-z][A-Za-z0-9]*(\.[A-Za-z][A-Za-z0-9]*)*$/.test(f.path), `${f.id}: path ${f.path} is dotted words`);
  const b = walk(blank, f.path);
  ok(b.parent || optionalRoot(f.path), `${f.id}: ${f.path} has its parent on a blank character`);
  const t = walk(tableBlank, f.path);
  ok(t.parent || optionalRoot(f.path), `${f.id}: ${f.path} has its parent on the table's new character`);
  const w = walk(full, f.path);
  ok(w.parent && w.leaf, `${f.id}: ${f.path} holds a value on a full character`);
}

/* ---- the host contract ---- */

const nh = nullHost({ name: 'Ash' });
ok(checkHost(nh) === nh, 'a null host passes checkHost');
is(nh.getChar().name, 'Ash', 'nullHost hands back the character it was given');
nh.say({ type: 'sys', text: 'x' });
is(nh.calls.at(-1), ['say', { type: 'sys', text: 'x' }], 'nullHost records its calls');
for (const k of HOST_FUNCTIONS) {
  const h = { ...nullHost() }; delete h[k];
  let msg = '';
  try { checkHost(h); } catch (e) { msg = e.message; }
  ok(msg.includes(`${k}()`), `checkHost names the missing ${k}`);
}
{
  let msg = '';
  try { checkHost({ ...nullHost(), layout: 'wide' }); } catch (e) { msg = e.message; }
  ok(msg.includes('layout'), 'checkHost rejects an unknown layout');
  let m2 = '';
  try { checkHost(null); } catch (e) { m2 = e.message; }
  ok(m2.includes('null'), 'checkHost rejects null');
}

/* ---- coverage: every field each surface should carry shows evidence ----
   Reported until one-sheet S12; since then a gap fails, on both apps. */

const report = {};
for (const s of ['vtt', 'companion']) {
  const should = fieldsOn(s).length;
  const gaps = coverageGaps(s, read);
  report[s] = gaps;
  console.log(`\n  coverage, ${s}: ${should - gaps.length} of ${should} fields show evidence, ${gaps.length} gap(s)`);
  for (const g of gaps) console.log(`    gap  ${g.section.padEnd(12)} ${g.label}  (${g.id})`);
}
ok(Array.isArray(report.vtt) && Array.isArray(report.companion), 'the gap lists are produced');
for (const s of ['vtt', 'companion']) {
  for (const g of report[s]) ok(false, `coverage gap on ${s}: ${g.section} ${g.label} (${g.id}): ${g.why}`);
  is(report[s].length, 0, `coverage: no gaps on ${s}`);
}

/* ---- coverage on paper (S22 step 1) ----
   Paper is measured like the apps, in paper.js and charsheet-page.js. It is
   behind the apps today, so its gaps are listed and only a NEW one fails: a
   field that should be on paper, has no evidence there, and is not below.
   S22 step 2 builds those fields and empties this list; a gap that has been
   closed is reported so its line can be deleted. */

const KNOWN_PAPER_GAPS = [
  // [field id, what S22 step 2 does about it]
  ['move.mod', 'Movement and Low Light, with their mods, under Health'],
  ['lowlight.mod', 'Movement and Low Light, with their mods, under Health'],
  ['movement', 'Movement from movement() under Health'],
  ['lowlight', 'Low Light from lowLight() under Health'],
  ['stance', 'Stance held, a line under Recovery'],
  ['stance.cap', 'the Stance cap, beside it'],
  ['conditions.duration', 'a rounds box beside each condition (choice P1)'],
  ['press.resource', 'one line on what Press On gives, from recovery.js'],
  ['press.mana', 'the same line'],
  ['press.armor', 'the same line'],
  ['press.heal', 'the same line'],
  ['press.desc', 'the same line'],
  ['rest.desc', 'one line on what a Long Rest gives'],
  ['rest.resource', 'the same line'],
  ['bulk', 'Bulk carried and limit, and bags, beside Hands'],
  ['item.origin', 'an Origin column on Equipped and Pack (Pure blank)'],
  ['loyalty.details', 'Contacts: kind, location and origin'],
  ['bio.lore', 'not in the design: decide whether species lore goes on paper, or give the field a reason'],
];

{
  const should = fieldsOn('paper').length;
  const gaps = coverageGaps('paper', read);
  console.log(`\n  coverage, paper: ${should - gaps.length} of ${should} fields show evidence, ${gaps.length} gap(s)`);
  const known = new Set(KNOWN_PAPER_GAPS.map(([id]) => id));
  for (const g of gaps) console.log(`    gap  ${g.section.padEnd(12)} ${g.label}  (${g.id})${known.has(g.id) ? '' : '  NEW'}`);
  for (const g of gaps) if (!known.has(g.id)) ok(false, `new paper gap: ${g.section} ${g.label} (${g.id}): ${g.why}. Build it on paper, or give the field a reason, or (only if S22 step 2 will build it) list it in KNOWN_PAPER_GAPS`);
  const open = new Set(gaps.map(g => g.id));
  for (const [id] of KNOWN_PAPER_GAPS) {
    ok(FIELDS.some(f => f.id === id), `KNOWN_PAPER_GAPS names a field that is not in the register: ${id}`);
    if (!open.has(id)) console.log(`    closed: ${id} now shows evidence on paper; delete it from KNOWN_PAPER_GAPS`);
  }
}

console.log(`\n  ${pass} passed, ${fail} failed`);
for (const f of fails) console.log('  FAIL  ' + f);
process.exit(fail ? 1 : 0);
