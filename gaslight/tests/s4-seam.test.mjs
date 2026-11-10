/* One-sheet stage S4: the shared lookups, the helpers moved into
   scripts/check20/sheet/, the mount seam and the focus key. Pure parts only;
   the DOM side is on the check-by-hand list in docs/notes/one-sheet-s4.md. */

import * as lookups from '../../scripts/check20/sheet/lookups.js';
import { esc, safeColor, detemplate } from '../../scripts/check20/sheet/html.js';
import { registerSection, mountSection, sections } from '../../scripts/check20/sheet/mount.js';
import { nullHost } from '../../scripts/check20/sheet/host.js';
import { focusKey, focusSelector, matchFocus, redrawKeepingFocus } from '../../scripts/check20/sheet/redraw.js';
import { dropIndex, moveInPlace, TABLE_DRAG, COMPANION_DRAG } from '../../scripts/check20/sheet/reorder.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

let pass = 0, fail = 0;
const fails = [];
function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
}
const throws = (fn, re, what) => {
  try { fn(); } catch (e) {
    if (re.test(String(e.message))) { pass++; return; }
    fail++; fails.push(`${what}\n    threw "${e.message}", not matching ${re}`); return;
  }
  fail++; fails.push(`${what}\n    did not throw`);
};

/* ---- fixture data, in the shapes the files have ---- */
const step = (n, text) => ({ step: n, description: text });
const CLASS_NEW = {
  mage: [
    { name: 'Ember Path', path: { steps: [step(0, 'open'), step(1, 'one')] } },
    { name: 'Quiet Talent', talent: { steps: [step(0, 't0'), step(1, 't1')] } },
    { name: 'Unwritten', draft: true, path: { steps: [step(0, '')] } },
    { name: 'Hollow', path: { steps: [] } },
  ],
  tank: {
    a: { name: 'Bulwark', path: { steps: [step(0, 'stand')] } },
    b: { name: 'Draft Talent', draft: true, talent: { steps: [step(0, 'x')] } },
  },
};
const CLASSES = [
  { name: 'Mage', features: [{ name: 'Spark' }] },
  { name: 'Tank', features: [{ name: 'Guard' }] },
];
const SPECIES_ARRAY = [{ name: 'Human', lineage: 'Folk' }, { name: 'Vozian', lineage: 'Star' }];
const SPECIES_MAP = { 0: { name: 'Human' }, 1: { name: 'Vozian' } };

/* ---- lookups ---- */
{
  const L = lookups;
  is(L.allEntriesIn(CLASS_NEW, 'mage').map(e => e.name), ['Ember Path', 'Quiet Talent', 'Unwritten', 'Hollow'], 'all entries keep drafts');
  is(L.classEntriesIn(CLASS_NEW, 'mage').map(e => e.name), ['Ember Path', 'Quiet Talent', 'Hollow'], 'drafts dropped');
  is(L.classEntriesIn(CLASS_NEW, 'tank').map(e => e.name), ['Bulwark'], 'a keyed class list reads like an array, drafts dropped');
  is(L.classEntriesIn(null, 'mage'), [], 'no data: no entries');
  is(L.classEntriesIn(CLASS_NEW, 'nobody'), [], 'unknown class: no entries');
  is(L.pathsIn(CLASS_NEW, 'mage').map(e => e.name), ['Ember Path'], 'paths have steps; an empty path is not one');
  is(L.talentsIn(CLASS_NEW, 'mage').map(e => e.name), ['Quiet Talent'], 'talents');
  is(L.talentsIn(CLASS_NEW, 'tank'), [], 'a draft talent is not offered');
  is(L.findEntryIn(CLASS_NEW, 'mage', 'Quiet Talent')?.name, 'Quiet Talent', 'find by name');
  is(L.findEntryIn(CLASS_NEW, 'mage', 'Unwritten'), null, 'a draft is not found');
  is(L.findEntryIn(null, 'mage', 'Ember Path'), null, 'no data: null');
  const ch = { classKey: 'mage', pathName: 'Ember Path', talentName: 'Quiet Talent' };
  is(L.pathEntryIn(CLASS_NEW, ch)?.name, 'Ember Path', 'the chosen path');
  is(L.talentEntryIn(CLASS_NEW, ch)?.name, 'Quiet Talent', 'the chosen talent');
  is(L.pathEntryIn(CLASS_NEW, { pathName: 'Ember Path' }), null, 'no class: no path');
  is(L.talentEntryIn(CLASS_NEW, { classKey: 'mage' }), null, 'no talent chosen: null');
  is(L.pathEntryIn(CLASS_NEW, null), null, 'no character: null');
  is(L.stepsOfIn(CLASS_NEW, 'Bulwark', 'path').length, 1, 'steps by name, in another class');
  is(L.stepsOfIn(CLASS_NEW, 'Draft Talent', 'talent').length, 1, 'steps by name include drafts (a save may name one)');
  is(L.stepsOfIn(CLASS_NEW, 'Ember Path', 'talent'), null, 'the wrong kind: null');
  is(L.stepsOfIn(CLASS_NEW, 'Nobody', 'path'), null, 'unknown name: null');
  is(L.stepsOfIn(CLASS_NEW, '', 'path'), null, 'no name: null');
  is(L.stepsOfIn(null, 'Bulwark', 'path'), null, 'no data: null');
  is(L.stepsOfIn({}, 'Bulwark', 'path'), null, 'empty data (the Companion before loading): null');
  is(L.classFeaturesIn(CLASSES, 'tank'), [{ name: 'Guard' }], 'class features by lower-case key');
  is(L.classFeaturesIn(CLASSES, 'Tank'), null, 'the key is lower-case, as the table stores it');
  is(L.classFeaturesIn(null, 'tank'), null, 'no data: null');
  is(L.classFeaturesIn([], 'tank'), null, 'empty data: null');
  is(L.speciesListIn(SPECIES_ARRAY).length, 2, 'species as an array');
  is(L.speciesListIn(SPECIES_MAP).map(s => s.name), ['Human', 'Vozian'], 'species as a keyed map');
  is(L.speciesListIn(null), [], 'no species data');
  is(L.speciesEntryIn(SPECIES_ARRAY, { species: 'Vozian' })?.lineage, 'Star', 'species entry from an array');
  is(L.speciesEntryIn(SPECIES_MAP, { species: 'Human' })?.name, 'Human', 'species entry from a map');
  is(L.speciesEntryIn(SPECIES_MAP, { species: '' }), null, 'no species chosen');
  is(L.speciesEntryIn(null, { species: 'Human' }), null, 'no data: null');
}

/* ---- features.js still answers as before, over the same data ----
   features.js loads in Node (nothing touches the DOM at import), so its
   exports are checked against copies of the pre-S4 code, with the table's
   data cache filled through a stubbed fetch. */
{
  const files = {
    'class-new': { classes: CLASS_NEW },
    classes: { classes: CLASSES },
    species: { species: SPECIES_ARRAY },
  };
  globalThis.fetch = async url => {
    const name = String(url).replace(/^.*\//, '').replace(/\.json$/, '');
    return { ok: !!files[name], status: files[name] ? 200 : 404, json: async () => files[name] };
  };
  const data = await import('../scripts/data.js');
  const F = await import('../scripts/features.js');
  is(F.stepsOf('Bulwark', 'path'), null, 'before the data loads: null, as before');
  is(F.classFeaturesOf('tank'), null, 'before the data loads: null, as before');
  await data.load('class-new', 'classes', 'species');
  const get = data.get;

  // The pre-S4 bodies, copied from features.js and data.js.
  const old = {
    classEntries: key => Object.values(get('class-new')?.[key] || {}).filter(e => !e.draft),
    stepsOf(name, kind) {
      const all = get('class-new');
      if (!all || !name) return null;
      for (const list of Object.values(all)) {
        for (const e of Object.values(list || {})) if (e?.name === name) return e?.[kind]?.steps || null;
      }
      return null;
    },
    classFeaturesOf: key => (get('classes') || []).find(c => String(c.name).toLowerCase() === key)?.features || null,
    speciesList: () => Object.values(get('species') || {}),
    dataClassEntries: key => Object.values(get('class-new')?.[key] || {}),
  };
  old.pathsFor = key => old.classEntries(key).filter(e => e.path?.steps?.length);
  old.talentsFor = key => old.classEntries(key).filter(e => e.talent?.steps?.length);
  old.findEntry = (key, name) => old.classEntries(key).find(e => e.name === name) || null;
  old.pathEntry = ch => (ch.classKey && ch.pathName) ? old.findEntry(ch.classKey, ch.pathName) : null;
  old.talentEntry = ch => (ch.classKey && ch.talentName) ? old.findEntry(ch.classKey, ch.talentName) : null;
  old.speciesEntry = ch => ch.species ? old.speciesList().find(s => s.name === ch.species) || null : null;

  for (const key of ['mage', 'tank', 'nobody']) {
    is(F.pathsFor(key), old.pathsFor(key), `pathsFor('${key}') as before`);
    is(F.talentsFor(key), old.talentsFor(key), `talentsFor('${key}') as before`);
    is(data.classEntries(key), old.dataClassEntries(key), `data.js classEntries('${key}') as before`);
  }
  const chars = [
    { classKey: 'mage', pathName: 'Ember Path', talentName: 'Quiet Talent', species: 'Human' },
    { classKey: 'mage', pathName: 'Unwritten', talentName: 'Nope', species: 'Elf' },
    { classKey: 'tank', pathName: 'Bulwark', species: 'Vozian' },
    {},
  ];
  chars.forEach((ch, i) => {
    is(F.pathEntry(ch), old.pathEntry(ch), `pathEntry, character ${i}, as before`);
    is(F.talentEntry(ch), old.talentEntry(ch), `talentEntry, character ${i}, as before`);
    is(F.speciesEntry(ch), old.speciesEntry(ch), `speciesEntry, character ${i}, as before`);
  });
  for (const [n, k] of [['Bulwark', 'path'], ['Draft Talent', 'talent'], ['Quiet Talent', 'path'], ['', 'path'], ['Nobody', 'talent']]) {
    is(F.stepsOf(n, k), old.stepsOf(n, k), `stepsOf('${n}', '${k}') as before`);
  }
  for (const k of ['tank', 'mage', 'Mage', 'x']) is(F.classFeaturesOf(k), old.classFeaturesOf(k), `classFeaturesOf('${k}') as before`);
  is(data.speciesList(), old.speciesList(), 'data.js speciesList as before');
}

/* ---- html helpers ---- */
{
  is(esc(`<a href="x">Tom & 'Jo'</a>`), '&lt;a href=&quot;x&quot;&gt;Tom &amp; &#39;Jo&#39;&lt;/a&gt;', 'esc covers all five characters');
  is(esc(null), '', 'esc of null is empty');
  is(esc(0), '0', 'esc of a number');
  is(safeColor('#abc'), '#abc', 'safeColor accepts #abc');
  is(safeColor('#a1b2c3d4'), '#a1b2c3d4', 'safeColor accepts eight hex digits');
  is(safeColor('rgb(1, 2, 3)'), 'rgb(1, 2, 3)', 'safeColor accepts rgb()');
  is(safeColor('hsla(10, 50%, 50%, 0.5)'), 'hsla(10, 50%, 50%, 0.5)', 'safeColor accepts hsla()');
  is(safeColor('url(evil.png)'), '#d9b382', 'safeColor rejects url(');
  is(safeColor('red;background:url(x)', 'X'), 'X', 'safeColor rejects an injection, with the given fallback');
  is(safeColor('  #abc  '), '#abc', 'safeColor trims');
  is(detemplate('Roll [[ 2d6 ]] and [[1+PL]].'), 'Roll 2d6 and 1+PL.', 'detemplate strips the roll marks');
  is(detemplate(undefined), '', 'detemplate of nothing');
}

/* ---- the gaslight re-exports point at the shared files ---- */
{
  const dom = await import('../scripts/dom.js');
  is(dom.esc === esc && dom.safeColor === safeColor && dom.detemplate === detemplate, true, 'dom.js re-exports the shared html helpers');
  const rc = await import('../scripts/rowcard.js');
  const shared = await import('../../scripts/check20/sheet/rowcard.js');
  is(rc.rowAct === shared.rowAct && rc.rowTags === shared.rowTags && rc.rowActs === shared.rowActs, true, 'rowcard.js re-exports the shared one');
  is(shared.rowTags(['a', null, 'b<']), '<p class="rowmeta" title="a; b&lt;">a; b&lt;</p>', 'rowTags escapes and joins');
  const og = await import('../scripts/origins.js');
  const sog = await import('../../scripts/check20/sheet/origins.js');
  is(og.originColor === sog.originColor, true, 'origins.js re-exports the shared one');
  is(sog.originColor('Celestial'), sog.originColor('divine'), 'an alias takes its origin colour');
  const fm = await import('../scripts/formulas.js');
  const sfm = await import('../../scripts/check20/sheet/formulas.js');
  is(fm.damageFormulas === sfm.damageFormulas, true, 'formulas.js re-exports the shared one');
  const ro = await import('../scripts/reorder.js');
  const sro = await import('../../scripts/check20/sheet/reorder.js');
  is(ro.bindDragReorder === sro.bindDragReorder, true, 'reorder.js re-exports the shared one');
}

/* ---- reorder: the pure parts ---- */
{
  is(dropIndex(0, 2, false), 1, 'down, above row 2: lands at 1 once row 0 is out');
  is(dropIndex(0, 2, true), 2, 'down, below row 2');
  is(dropIndex(3, 1, false), 1, 'up, above row 1');
  is(dropIndex(3, 1, true), 2, 'up, below row 1');
  const a = ['a', 'b', 'c', 'd'];
  is(moveInPlace(a, 0, 2), true, 'a move reports it moved');
  is(a, ['b', 'c', 'a', 'd'], 'in place');
  is(moveInPlace(a, 1, 1), false, 'onto itself: nothing');
  is(moveInPlace(a, 1, -1), false, 'no drop target: nothing');
  is(moveInPlace(a, 9, 0), false, 'from past the end: nothing');
  is(a, ['b', 'c', 'a', 'd'], 'unchanged after the no-ops');
  is([TABLE_DRAG.handle, TABLE_DRAG.lineClass, TABLE_DRAG.draggingClass, TABLE_DRAG.vibrate], ['.draghandle', 'droplinerow', 'dragging', false], 'the table keeps its names');
  is([COMPANION_DRAG.handle, COMPANION_DRAG.lineClass, COMPANION_DRAG.draggingClass, COMPANION_DRAG.vibrate], ['.drag-handle', 'drag-drop-line', 'drag-row--dragging', true], 'the Companion keeps its names and buzz');
}

/* ---- mount ---- */
{
  /* Importing a table module that mounts a section registers it (S8: features.js does), so
     what is there already is noted, and the fake is checked against it. */
  const already = sections();
  let renders = 0, cleanups = 0;
  registerSection('fake', {
    render(host, el) {
      renders++;
      el.text = `drawn ${renders} for ${host.getChar().name}`;
      return () => { cleanups++; };
    },
  });
  is(sections(), [...already, 'fake'], 'a registered section is listed');
  throws(() => registerSection('fake', { render() { } }), /already registered/, 'a name registers once');
  throws(() => registerSection('nope', {}), /render\(host, el\) is missing/, 'a section needs render');
  const host = nullHost({ name: 'Mara' });
  const el = {};
  const m = mountSection('fake', el, host);
  is([renders, el.text], [1, 'drawn 1 for Mara'], 'mount renders once into el');
  m.redraw();
  is([renders, cleanups, el.text], [2, 1, 'drawn 2 for Mara'], 'redraw cleans up and renders again');
  m.unmount();
  is(cleanups, 2, 'unmount runs the cleanup');
  m.redraw();
  m.unmount();
  is([renders, cleanups], [2, 2], 'after unmount, redraw and unmount do nothing');
  throws(() => mountSection('missing', {}, host), new RegExp('"missing" is not registered \\(known: ' + [...already, 'fake'].join(', ') + '\\)'), 'an unknown name throws, naming the known ones');
  throws(() => mountSection('fake', {}, { ...nullHost(), give: undefined }), /give\(\) is missing/, 'a bad host throws, naming the missing member');
  throws(() => mountSection('fake', {}, { ...nullHost(), layout: 'phone' }), /layout must be/, 'a bad layout throws');
  throws(() => mountSection('fake', null, nullHost()), /no element/, 'no element throws');
  let plain = 0;
  registerSection('plain', { render() { plain++; } });
  const p = mountSection('plain', {}, nullHost());
  p.redraw(); p.unmount();
  is(plain, 2, 'a section with no cleanup mounts, redraws and unmounts');
}

/* ---- focus key ---- */
{
  is(focusKey({ id: 'bio-name', tag: 'input', name: 'x' }), '#bio-name', 'an id is the key');
  is(focusSelector({ tag: 'INPUT', name: 'qty', data: { itemId: 'a1', act: 'qty' } }),
    'input[name="qty"][data-act="qty"][data-item-id="a1"]', 'tag, name and data attributes, sorted, kebab-cased');
  is(focusKey({ tag: 'textarea', data: { note: '3' }, index: 2 }), 'textarea[data-note="3"]@2', 'no id: selector and index');
  is(focusKey({ tag: 'input' }), 'input@0', 'a bare field');
  is(focusSelector({ tag: 'input', name: 'a"b\\c' }), 'input[name="a\\"b\\\\c"]', 'quotes and backslashes escaped');

  const before = [
    { id: 'search', tag: 'input' },
    { tag: 'input', name: 'qty', data: { idx: '0' } },
    { tag: 'input', name: 'note' },
    { tag: 'input', name: 'note' },
    { tag: 'select', name: 'slot' },
  ];
  const keyOf = i => {
    const d = before[i];
    if (d.id) return focusKey(d);
    const sel = focusSelector(d);
    const index = before.slice(0, i).filter(x => !x.id && focusSelector(x) === sel).length;
    return focusKey({ ...d, index });
  };
  is(keyOf(3), 'input[name="note"]@1', 'the second of two alike is index 1');
  before.forEach((_, i) => is(matchFocus(before, keyOf(i)), i, `field ${i} finds itself`));
  // The redraw added a row at the top and gave the search box a new neighbour.
  const after = [
    { tag: 'input', name: 'qty', data: { idx: 'new' } },
    { id: 'search', tag: 'input' },
    { tag: 'input', name: 'qty', data: { idx: '0' } },
    { tag: 'input', name: 'note' },
    { tag: 'input', name: 'note' },
  ];
  is(matchFocus(after, keyOf(0)), 1, 'by id, wherever it moved');
  is(matchFocus(after, keyOf(1)), 2, 'by data attribute, past a new row');
  is(matchFocus(after, keyOf(3)), 4, 'by index among alike fields');
  is(matchFocus(after, keyOf(4)), -1, 'a field that is gone is not found');
  is(matchFocus(after, ''), -1, 'no key, no match');
  is(redrawKeepingFocus(null, () => 'drawn'), 'drawn', 'without a DOM the redraw just renders');
}

/* ---- the bridge: no name is spread twice into one global ---- */
{
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'scripts', 'check20');
  const src = readFileSync(join(root, 'bridge.js'), 'utf8');
  const mods = {};
  for (const m of src.matchAll(/import \* as (\w+) from '\.\/([\w/]+\.js)'/g)) mods[m[1]] = await import(pathToFileURL(join(root, m[2])).href);
  const durations = await import(pathToFileURL(join(root, 'durations.js')).href);
  mods.durations = Object.fromEntries(['setDuration', 'dropDuration', 'roundsLeft', 'tickDurations', 'expiryLine'].map(k => [k, durations[k]]));
  const spread = line => [...src.match(new RegExp(line + ' = Object\\.freeze\\(\\{([\\s\\S]*?)\\}\\);'))[1].matchAll(/\.\.\.(\w+)/g)].map(m => m[1]);
  for (const g of ['window.Check20', 'window.Check20Sheet']) {
    const seen = new Map(), clash = [];
    for (const name of spread(g.replace('.', '\\.'))) {
      for (const k of Object.keys(mods[name] || {})) {
        if (seen.has(k) && seen.get(k) !== name) clash.push(`${k} (${seen.get(k)}, ${name})`);
        seen.set(k, name);
      }
    }
    is(clash, [], `${g}: no member comes from two modules`);
  }
  is(Object.keys(lookups).every(k => typeof lookups[k] === 'function'), true, 'every lookup is a function');
  const sw = readFileSync(join(root, '..', '..', 'companion', 'service-worker.js'), 'utf8');
  for (const f of ['lookups', 'mount', 'host', 'redraw', 'html', 'rowcard', 'reorder', 'origins', 'formulas']) {
    is(sw.includes(`'../scripts/check20/sheet/${f}.js'`), true, `the Companion precaches sheet/${f}.js`);
  }
}

console.log(`\n  ${pass} passed, ${fail} failed`);
for (const f of fails) console.log('  FAIL  ' + f);
process.exit(fail ? 1 : 0);
