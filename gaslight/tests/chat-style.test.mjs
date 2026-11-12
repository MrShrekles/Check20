/* The chat looks the same in both apps, and is easy to read.

     node tests/chat-style.test.mjs

   styles/chat.css is the one chat stylesheet; the table and the Companion's
   chat pages both load it, last, with the Atkinson Hyperlegible font. This
   checks that, that the chat's own rules set the readable face and spacing,
   and that every --chat-* word colour passes WCAG AA (4.5:1) on every
   --chat-* background and on the page behind the log, in both themes.
   Notes: docs/notes/chat-style.md. */

import { readFileSync } from 'node:fs';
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

const FONT = 'fonts.googleapis.com/css2?family=Atkinson+Hyperlegible';

/* ---- both apps load it, after their own chat rules ---- */

const pages = {
  'gaslight/table.html': ['styles/sidebar.css', 'styles/rollcards.css', '../styles/chat.css'],
  'companion/active-sheet.html': ['styles/active-sheet.css', 'styles/chat-toast.css', '../styles/chat.css'],
  'companion/narrator.html': ['styles/active-sheet.css', 'styles/narrator.css', '../styles/chat.css'],
};
for (const [page, order] of Object.entries(pages)) {
  const html = read(page);
  ok(html.includes(FONT), `${page} loads Atkinson Hyperlegible`);
  const at = order.map(href => html.indexOf(`href="${href}"`));
  ok(at.every(i => i >= 0), `${page} links ${order.join(', ')}`);
  ok(at.every((i, n) => n === 0 || i > at[n - 1]), `${page} loads ../styles/chat.css after its own chat rules`);
  const sheets = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(m => m[1]);
  ok(sheets[sheets.length - 1] === '../styles/chat.css', `${page}: chat.css is the last stylesheet`);
}

/* The Companion works offline: the stylesheet is precached, the font is not
   (it is remote, and falls back). */
const sw = read('companion/service-worker.js');
ok(sw.includes("'../styles/chat.css'"), 'the service worker precaches styles/chat.css');
ok(!sw.includes('Atkinson'), 'the remote font is not in PRECACHE');

/* ---- readable ---- */

const tokens = read('styles/tokens.css');
const css = read('styles/chat.css');
ok(/--font-read:\s*'Atkinson Hyperlegible',\s*Verdana,\s*Tahoma,\s*sans-serif;/.test(tokens), 'tokens.css: --font-read is Atkinson Hyperlegible, then Verdana, Tahoma, sans-serif');

const ruleFor = sel => {
  const i = css.indexOf(sel + ' {');
  return i < 0 ? '' : css.slice(i, css.indexOf('}', i));
};
const log = ruleFor(':is(.chatlog, .chat-log, .nar-chat-log)');
ok(log.includes('font-family: var(--font-read)'), 'the chat logs use the readable font');
ok(/line-height: 1\.5\b/.test(log), 'the chat logs have a 1.5 line height');
const ls = +(log.match(/letter-spacing: ([\d.]+)em/) || [])[1];
ok(ls >= .01 && ls <= .02, `letter spacing between .01 and .02em: ${ls}`);
ok(/word-spacing: [\d.]+em/.test(log), 'the chat logs open the word spacing');
ok(log.includes('text-align: left'), 'the chat logs are left aligned');
ok(!/text-align:\s*justify/.test(css), 'nothing in chat.css is justified');
ok(!/font-style:\s*italic/.test(css), 'nothing in chat.css is italic');
ok(!/text-transform:\s*uppercase/.test(css), 'nothing in chat.css is set in capitals');

/* No raw colour in the shared sheet: tokens only. */
ok(!/#[0-9a-f]{3,8}\b|rgba?\(/i.test(css.replace(/\/\*[\s\S]*?\*\//g, '')), 'chat.css names colours only through tokens');

/* ---- contrast, both themes ---- */

const block = sel => {
  const i = tokens.indexOf(sel + ' {');
  return i < 0 ? '' : tokens.slice(i, tokens.indexOf('\n}', i));
};
const hexOf = (b, name) => (b.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})\\b`, 'i')) || [])[1];
const lum = hex => {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(x => (x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4));
  return .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
};
export const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + .05) / (lo + .05);
};

const WORDS = ['chat-text', 'chat-text-soft', 'chat-who', 'chat-nar', 'chat-time'];
const GROUNDS = ['chat-bubble', 'chat-bubble-hover', 'chat-card', 'chat-note', 'surface', 'surface-2', 'bg'];
const report = [];
for (const [theme, sel] of [['dark', ':root'], ['light', ':root[data-theme="light"]']]) {
  const b = block(sel);
  for (const w of WORDS) {
    const fg = hexOf(b, w);
    ok(!!fg, `tokens.css: --${w} is a hex in the ${theme} theme`);
    if (!fg) continue;
    const row = [];
    for (const g of GROUNDS) {
      const bg = hexOf(b, g);
      if (!bg) { ok(false, `tokens.css: --${g} is a hex in the ${theme} theme`); continue; }
      const r = ratio(fg, bg);
      row.push(`${g} ${r.toFixed(2)}`);
      ok(r >= 4.5, `${theme}: --${w} on --${g} is ${r.toFixed(2)}:1, under AA 4.5`);
    }
    report.push(`${theme.padEnd(5)} --${w.padEnd(15)} ${row.join('  ')}`);
  }
  // Soft, not stark: no pure white words, no pure black ground.
  ok(hexOf(b, 'chat-text').toLowerCase() !== '#ffffff', `${theme}: chat text is not pure white`);
  ok(!['#000000'].includes(hexOf(b, 'chat-bubble').toLowerCase()), `${theme}: the chat bubble is not pure black`);
}
if (process.argv.includes('--ratios')) console.log(report.join('\n'));

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
