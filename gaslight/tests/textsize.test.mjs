/* Text size: four steps, saved by name, one step bigger than before.

     node tests/textsize.test.mjs

   Ruled 2026-12-16: text was too small. Small 1, Normal 1.12, Large 1.26,
   Larger 1.42. The choice is saved by its NAME, so Normal stays Normal; an old
   number saved before then (.9 / 1 / 1.12 / 1.26) reads as the same-named step.
   The table's theme.js, the Companion's appearance.js and the inline script in
   each page's head all read it, so each is run here against the same saves. */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = p => readFileSync(join(root, p), 'utf8');

let pass = 0, fail = 0;
const fails = [];
function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
}

/* A page's head script, run against a fake store: the --fs it sets, or null. */
function headFs(page, saved) {
  const html = read(page);
  const src = html.match(/<script>([^<]*gaslight\.textsize[^<]*)<\/script>/)[1];
  let fs = null;
  const doc = { documentElement: { dataset: {}, style: { setProperty: (k, v) => { if (k === '--fs') fs = Number(v); } } } };
  const store = { getItem: k => (k === 'gaslight.textsize' ? saved : null) };
  vm.runInNewContext(src, { document: doc, localStorage: store, Number, String, Math });
  return fs;
}

const NAMES = [['Small', 1], ['Normal', 1.12], ['Large', 1.26], ['Larger', 1.42]];
const OLD = [['0.9', 1], ['1', 1.12], ['1.12', 1.26], ['1.26', 1.42]];

/* ---- the table (theme.js) ---- */
{
  const store = {};
  const el = { dataset: {}, style: { props: {}, setProperty(k, v) { this.props[k] = v; } } };
  globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
  globalThis.document = { documentElement: el };
  const { TEXT_SIZES, sizeOf, currentTextSize, applyTextSize } = await import('../scripts/theme.js');

  is(TEXT_SIZES, NAMES, 'four steps, names kept, each one up');
  for (const [name, n] of NAMES) is(sizeOf(name), n, `saved ${name}`);
  for (const [old, n] of OLD) is(sizeOf(old), n, `old saved number ${old} reads as its name, one step up`);
  is(sizeOf(null), 1.12, 'nothing saved is the new Normal');
  is(sizeOf('junk'), 1.12, 'junk is the new Normal');

  is(applyTextSize(1.26), 1.26, 'a button applies its step');
  is(store['gaslight.textsize'], 'Large', 'and is saved by name');
  is(el.style.props['--fs'], '1.26', 'and sets --fs');
  is(currentTextSize(), 1.26, 'read back');
  is(applyTextSize('Larger'), 1.42, 'a name applies too');
  is(store['gaslight.textsize'], 'Larger', 'kept as the name');
  store['gaslight.textsize'] = '1';
  is(currentTextSize(), 1.12, 'an old Normal (1) is the new Normal');
}

/* ---- the Companion (appearance.js) and every head script ---- */
{
  const src = read('scripts/appearance.js');
  const m = src.match(/const SIZES = (\[\[.*?\]\]);/);
  is(JSON.parse(m[1].replace(/'/g, '"')), NAMES, 'appearance.js offers the same four steps');
  is(/DEFAULT_FS = 1\.12;/.test(src), true, 'appearance.js defaults to the new Normal');
}
for (const page of ['companion/home.html', 'companion/narrator.html', 'companion/create-char.html',
  'companion/active-sheet.html', 'gaslight/index.html', 'gaslight/table.html']) {
  for (const [name, n] of NAMES) is(headFs(page, name), n, `${page}: saved ${name}`);
  for (const [old, n] of OLD) is(headFs(page, old), n, `${page}: old saved ${old}`);
  is(headFs(page, null), null, `${page}: nothing saved leaves the stylesheet default`);
}

/* ---- the default ---- */
{
  const css = read('styles/tokens.css');
  is(/--fs:\s*1\.12;/.test(css), true, 'tokens.css default --fs is the new Normal, 1.12');
}

console.log(`
  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
