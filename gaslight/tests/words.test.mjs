/* S11: no em dashes in UI text, and the data says Narrator.
 *
 *   node tests/words.test.mjs
 *
 * The same reading as tools/audit/words.py: in a script only what is inside
 * quotes and templates counts (comments are left alone); in a page the whole
 * line does. It keeps the strings a person reads free of em dashes once they
 * have been rewritten, so they stay that way.
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const at = p => new URL(p, root);
const read = p => readFileSync(at(p), 'utf8');

let pass = 0, fail = 0;
const fails = [];
const is = (a, e, what) => {
  const x = JSON.stringify(a), y = JSON.stringify(e);
  if (x === y) pass++; else { fail++; fails.push(`${what}\n    expected ${y}\n    got      ${x}`); }
};

const DASH = '—';
const STRING = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g;

const stringsOf = line => {
  const t = line.trim();
  if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) return '';
  return (line.split(' // ')[0].match(STRING) || []).join(' ');
};

const listDir = (dir, ext) => readdirSync(at(dir))
  .filter(f => f.endsWith(ext) && statSync(at(dir + '/' + f)).isFile())
  .map(f => dir + '/' + f);

const scripts = [
  'gaslight/scripts', 'scripts', 'scripts/check20', 'scripts/check20/sheet', 'scripts/check20/sheet/sections',
].flatMap(d => listDir(d, '.js'));

const inScripts = [];
for (const f of scripts) {
  read(f).split('\n').forEach((line, i) => { if (stringsOf(line).includes(DASH)) inScripts.push(`${f}:${i + 1}`); });
}
is(inScripts, [], 'no em dash inside a quoted string in the scripts: rewrite the sentence with a full stop, colon or comma');

const pages = [...listDir('companion', '.html'), ...listDir('gaslight', '.html')];
const inPages = [];
for (const f of pages) {
  read(f).split('\n').forEach((line, i) => {
    if (line.includes(DASH) && !line.includes('<!--') && !line.includes('-->')) inPages.push(`${f}:${i + 1}`);
  });
}
is(inPages, [], 'no em dash in the Companion and table pages');

const gm = [];
for (const f of listDir('data', '.json').filter(n => !n.endsWith('search-index.json'))) {
  read(f).split('\n').forEach((line, i) => { if (/\bGMs?\b/.test(line)) gm.push(`${f}:${i + 1}`); });
}
is(gm, [], 'the data says Narrator, never GM');

console.log(`${pass} passed, ${fail} failed`);
for (const f of fails) console.log('FAIL: ' + f);
process.exit(fail ? 1 : 0);
