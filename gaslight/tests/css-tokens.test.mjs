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
  .map(f => `styles/sheet/${f}`), 'styles/mood.css',   // S13: the table mood, both apps
  'styles/chat.css'];   // the one chat look, both apps (chat-style.test.mjs)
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

/* ---- batch 9: the style pass ---- */

const decls = (css, prop) => [...css.matchAll(new RegExp(`(?<![-\\w])(${prop})\\s*:\\s*([^;{}]*)`, 'g'))]
  .map(m => ({ prop: m[1], value: m[2].trim(), line: css.slice(0, m.index).split('\n').length }));

// Spacing in the table's sheet and sidebar comes from the --space-* scale. A raw px
// is allowed only above the scale's top (32px): an offset that lines a row up
// with a fixed-width column, not a gap.
for (const f of ['gaslight/styles/sheet.css', 'gaslight/styles/sidebar.css']) {
  const raw = decls(read(f), '(?:padding|margin|gap|row-gap|column-gap|grid-gap)(?:-[a-z-]+)?')
    .flatMap(d => [...d.value.matchAll(/(?<![\w.-])-?(\d+(?:\.\d+)?)px\b/g)]
      .filter(m => +m[1] !== 0 && +m[1] <= 32).map(() => `${d.line}: ${d.prop}: ${d.value}`));
  ok(!raw.length, `${f}: spacing not on the --space-* scale: ${raw.slice(0, 5).join(' | ')}`);
}
const space = [...tokens.matchAll(/--space-([\w]+)\s*:\s*(\d+)px/g)].map(m => `${m[1]}=${m[2]}`).join(' ');
ok(space === 'half=2 1=4 2=8 3=12 4=16 5=24 6=32', `the spacing scale is 2, 4 to 32px: ${space}`);

// One radius scale. tokens.css names it once; no app stylesheet writes its own
// small corner. Corners above 16px (the stage's bars) are shapes, not steps.
const radius = [...block(':root').matchAll(/--radius-([\w-]+)\s*:\s*([^;]+);/g)].map(m => `${m[1]}=${m[2].trim()}`).join(' ');
ok(radius === 'xs=3px sm=5px pointer=8px md=10px lg=12px touch=14px pill=999px round=50%', `the radius scale: ${radius}`);
const appFiles = [...new Set([...gaslightFiles, ...companionFiles, 'companion/styles/narrator.css', 'companion/styles/moderation.css'])];
for (const f of appFiles) {
  const raw = decls(read(f), 'border(?:-[a-z]+-[a-z]+)?-radius')
    .filter(d => [...d.value.matchAll(/(?<![\w.-])(\d+(?:\.\d+)?)px\b/g)].some(m => +m[1] !== 0 && +m[1] <= 16) || /(?<![\w.])50%/.test(d.value))
    .map(d => `${d.line}: ${d.value}`);
  ok(!raw.length, `${f}: corner not on the radius scale: ${raw.slice(0, 5).join(' | ')}`);
}

// One set of status colours. Each has a dark and a light value and a channel
// form for washes, and no app stylesheet repeats a status colour's value by hand.
const darkBlock = block(':root'), lightBlock = block(':root[data-theme="light"]');
for (const s of ['danger', 'warn', 'ok', 'info']) {
  for (const [name, b] of [['dark', darkBlock], ['light', lightBlock]]) {
    ok(new RegExp(`--${s}\\s*:`).test(b) && new RegExp(`--${s}-rgb\\s*:`).test(b), `tokens.css: --${s} and --${s}-rgb in the ${name} theme`);
  }
  const hex = (darkBlock.match(new RegExp(`--${s}\\s*:\\s*(#[0-9a-f]{6})`, 'i')) || [])[1];
  const ch = (darkBlock.match(new RegExp(`--${s}-rgb\\s*:\\s*(\\d+) (\\d+) (\\d+)`)) || []).slice(1);
  ok(hex && ch.length === 3 && ch.map(Number).join() === [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(),
    `--${s}-rgb matches --${s}`);
  const chRe = new RegExp(`rgba?\\(\\s*${ch.join('\\s*,\\s*')}\\s*[,/)]`);
  for (const f of appFiles) {
    const css = read(f);
    ok(!(hex && css.toLowerCase().includes(hex.toLowerCase())) && !chRe.test(css), `${f} writes --${s}'s value by hand`);
  }
}

// Playfair Display is gone (2026-12-01, hard to read): no page loads it.
for (const p of ['companion/active-sheet', 'companion/narrator', 'companion/home', 'companion/create-char', 'companion/moderation', 'gaslight/index', 'gaslight/table']) {
  ok(!read(`${p}.html`).includes('Playfair'), `${p}.html does not load Playfair Display`);
}

// The website: every page that loads main.css loads tokens.css first (spec S3),
// and uses the token names; main.css's old aliases are swept.
// The old names are gone (swept 2026-11-21): main.css defines none of them, and
// no website stylesheet, page or script uses them (checked below with the site CSS).
const OLD_SITE = ['dark-1', 'dark-2', 'dark-3', 'theme-1', 'theme-2', 'theme-3', 'gold-1', 'gold-2', 'gold-3', 'warm-3',
  'text-plain', 'text-gold', 'text-cream', 'border-radius', 'box-shadow', 'red-1', 'red-2', 'red-3'];
const oldIn = s => [...new Set([...s.matchAll(/(?:var\(\s*|^\s*)--([\w-]+)/gm)].map(m => m[1]).filter(n => OLD_SITE.includes(n)))];
const main = read('styles/main.css');
const sitePages = readdirSync(root).filter(f => f.endsWith('.html') && read(f).includes('href="styles/main.css"'));
ok(sitePages.length > 20, `the website pages that load main.css: ${sitePages.length}`);
for (const p of sitePages) {
  const html = read(p), t = html.indexOf('href="styles/tokens.css"');
  ok(t >= 0 && t < html.indexOf('href="styles/main.css"'), `${p} loads tokens.css before main.css`);
  ok(!oldIn(html).length, `${p} uses old names: ${oldIn(html).join(', ')}`);
}
const mainRoot = main.slice(main.indexOf(':root'), main.indexOf('}', main.indexOf(':root')));
ok(!oldIn(mainRoot).length, `main.css still defines old names: ${oldIn(mainRoot).join(', ')}`);
// R16: --gold is goldenrod everywhere; the apps' darker gold is --gold-dark.
ok(!/(?<![\w-])--gold\s*:/.test(mainRoot), 'main.css does not define its own --gold');
ok(/--gold\s*:\s*#daa520/i.test(darkBlock) && /--gold-dark\s*:\s*#af8000/i.test(darkBlock), 'tokens.css: --gold is goldenrod, --gold-dark is #af8000');
ok(/--gold-dark\s*:/.test(lightBlock), 'tokens.css: --gold-dark in the light theme');
const midLeft = [...appFiles, 'styles/tokens.css'].filter(f => read(f).includes('--gold-mid'));
ok(!midLeft.length, `--gold-mid is retired: ${midLeft.join(', ')}`);

// The website's own stylesheets use the same radius scale (ties down, as above)
// and the same danger red. Corners above 16px are shapes; the reference page's
// outcome ladder and the medicine greens are graded palettes, not status colours.
const SITE_SKIP = ['tokens.css', 'chat.css', 'mood.css', 'charsheet.css'];
const siteCss = readdirSync(join(root, 'styles')).filter(f => f.endsWith('.css') && !SITE_SKIP.includes(f)).map(f => `styles/${f}`);
for (const f of siteCss) {
  const css = read(f);
  const raw = decls(css, 'border(?:-[a-z]+-[a-z]+)?-radius')
    .filter(d => [...d.value.matchAll(/(?<![\w.-])(\d+(?:\.\d+)?)px\b/g)].some(m => +m[1] !== 0 && (+m[1] <= 16 || +m[1] === 999)) || /(?<![\w.])50%/.test(d.value))
    .map(d => `${d.line}: ${d.value}`);
  ok(!raw.length, `${f}: corner not on the radius scale: ${raw.slice(0, 5).join(' | ')}`);
  if (f !== 'styles/reference.css') ok(!/#e06060|rgba\(\s*255\s*,\s*100\s*,\s*100\s*,/i.test(css), `${f}: a hand-written danger red (use --danger)`);
  ok(!oldIn(css).length, `${f} uses old names: ${oldIn(css).join(', ')}`);
}

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
