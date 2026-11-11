/* The shared look, checked without a browser.

     node tests/tokens.test.mjs

   styles/tokens.css at the site root is the one palette both apps read
   (G0.5). Nothing tells you when a stylesheet names a variable that no
   longer exists: the declaration silently drops. So this reads the CSS as
   text and checks the contract instead:

   - every var(--name) without a fallback, in either app, is defined
     somewhere that app loads, or is one the scripts set at runtime;
   - every name tokens.css gives the dark theme, the light theme redefines,
     unless it is not a colour (radii, spacing, type, --fs);
   - every font-size scales with --fs;
   - the table's rules use the new names, not the legacy aliases. */

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const read = p => readFileSync(join(root, p), 'utf8');

let pass = 0, fail = 0;
const fails = [];
function ok(cond, what) {
  if (cond) { pass++; return; }
  fail++; fails.push(what);
}

const tokens = read('styles/tokens.css');
/* The shared sheet sections' stylesheets (S5 on) are loaded by both apps. */
const sharedFiles = [...readdirSync(join(root, 'styles/sheet')).filter(f => f.endsWith('.css'))
  .map(f => `styles/sheet/${f}`), 'styles/mood.css'];   // S13: the table mood, both apps
const gaslightFiles = [...readdirSync(join(root, 'gaslight/styles')).filter(f => f.endsWith('.css'))
  .map(f => `gaslight/styles/${f}`), ...sharedFiles];
const companionFiles = [...['active-sheet', 'home', 'create-char', 'narrator', 'chat-toast']
  .map(f => `companion/styles/${f}.css`), ...sharedFiles];

const defined = css => new Set([...css.matchAll(/(?:^|[;{\s])--([\w-]+)\s*:/g)].map(m => m[1]));
// var(--x) with no fallback: a missing x is a dropped declaration.
const bareUses = css => [...css.matchAll(/var\(\s*--([\w-]+)\s*\)/g)].map(m => m[1]);

/* Set from scripts, or inline in markup, rather than in a stylesheet. The
   table mood's (S13) are set on <html> by scripts/check20/mood.js. */
const MOOD_VARS = ['mood-veil', ...['mood-a1', 'mood-a2'].flatMap(s => ['', '-dim', '-mid', '-text-dark', '-text-light'].map(x => s + x))];
const RUNTIME = {
  gaslight: ['side-w', 'opt-accent', 'jdepth', 'char-a1', 'char-a2', 'char-a1-text-dark', 'char-a1-text-light', 'char-a2-text-dark', 'char-a2-text-light', 'cat', 'tb', 'kind', 'side', ...MOOD_VARS],
  companion: ['ench-col', 'i', 'modal-w', 'left-w', 'hp-ok', 'hp-warn', 'hp-crit', ...MOOD_VARS],
};

function checkApp(name, files) {
  const all = [tokens, ...files.map(read)];
  const have = new Set([...all.flatMap(c => [...defined(c)]), ...RUNTIME[name]]);
  for (const f of files) {
    const missing = [...new Set(bareUses(read(f)).filter(n => !have.has(n)))];
    ok(!missing.length, `${f} uses undefined: ${missing.join(', ')}`);
  }
}
checkApp('gaslight', gaslightFiles);
checkApp('companion', companionFiles);

/* ---- both themes ---- */

const block = sel => {
  const i = tokens.indexOf(sel + ' {');
  return i < 0 ? '' : tokens.slice(i, tokens.indexOf('\n}', i));
};
const dark = defined(block(':root')), light = defined(block(':root[data-theme="light"]'));
const NOT_COLOUR = /^(radius|space|font|fs$|ease$)/;
for (const n of dark) {
  if (NOT_COLOUR.test(n)) continue;
  ok(light.has(n), `tokens.css: --${n} has a dark value and no light one`);
}
for (const n of light) ok(dark.has(n), `tokens.css: --${n} is only defined for light`);
ok(dark.has('radius-touch') && dark.has('radius-pointer'), 'two named corners, touch and pointer');

/* ---- text size ---- */

for (const f of [...gaslightFiles, ...companionFiles]) {
  const bad = [...read(f).matchAll(/font-size\s*:\s*([^;}\r\n]*)/g)].map(m => m[1].trim())
    .filter(v => !v.includes('var(--fs)') && !/^[\d.]+em$|^max\(16px, 1em\)$|^inherit$/.test(v));
  ok(!bad.length, `${f}: font-size not scaled by --fs: ${[...new Set(bad)].join(', ')}`);
}

/* ---- the table's rules use the new names ---- */

const LEGACY = ['dark-1', 'dark-2', 'dark-3', 'theme-1', 'theme-2', 'theme-3', 'gold-1', 'gold-2',
  'gold-3', 'text-plain', 'text-cream', 'red-2', 'panel', 'panel-solid', 'radius', 'serif', 'body', 'mono'];
for (const f of gaslightFiles.filter(f => !f.endsWith('base.css'))) {
  const used = [...read(f).matchAll(/var\(\s*--([\w-]+)/g)].map(m => m[1]).filter(n => LEGACY.includes(n));
  ok(!used.length, `${f} uses legacy names: ${[...new Set(used)].join(', ')}`);
}

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
