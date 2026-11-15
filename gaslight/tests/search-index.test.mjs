/* The website's prebuilt search index (P8) is current with the data files.
 *
 *   node tests/search-index.test.mjs
 *
 * If this fails after a data edit: node tools/build-search-index.mjs */

import { readFileSync, existsSync } from 'node:fs';
import { buildIndex, indexText, INDEX_FILE } from '../../tools/build-search-index.mjs';

let pass = 0, fail = 0;
const fails = [];
const ok = (cond, what) => { if (cond) pass++; else { fail++; fails.push(what); } };

const built = buildIndex();
ok(built.entries.length > 100, 'the index has the site\'s entries');
ok(built.entries.every(e => e.name && e.label && e.page), 'each entry has a name, a label and a page');
ok(built.entries.some(e => e.label === 'Spell') && built.entries.some(e => e.label === 'Class'), 'spells and classes are in it');
ok(existsSync(INDEX_FILE), 'data/search-index.json exists');
ok(existsSync(INDEX_FILE) && readFileSync(INDEX_FILE, 'utf8') === indexText(built),
  'data/search-index.json is current. Run: node tools/build-search-index.mjs');

const src = readFileSync(new URL('../../scripts/search.js', import.meta.url), 'utf8');
ok(src.includes('fetch("data/search-index.json")'), 'the page reads the prebuilt index first');
ok(src.includes('return searchEntries(src, await res.json())'), 'and builds it live the same way when it is missing');

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
