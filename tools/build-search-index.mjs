/* Writes data/search-index.json, the website's prebuilt sidebar search (P8).

     node tools/build-search-index.mjs          write it
     node tools/build-search-index.mjs --check  exit 1 if it is out of date

   It runs scripts/search.js itself (SEARCH_SOURCES and searchEntries) over
   the data files, so the index is exactly what the page would build live.
   Run it after changing any data file the search reads; the Gaslight test
   suite fails while the index is stale. */

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const INDEX_FILE = join(root, 'data', 'search-index.json');

/** The index as the page would build it, from the files on disk. */
export function buildIndex() {
  const noop = () => { };
  const sandbox = { document: { addEventListener: noop, getElementById: () => null }, window: {}, console };
  vm.createContext(sandbox);
  const src = readFileSync(join(root, 'scripts', 'search.js'), 'utf8');
  vm.runInContext(`${src}\n;globalThis.__sources = SEARCH_SOURCES; globalThis.__entries = searchEntries;`, sandbox);
  const entries = [];
  for (const s of sandbox.__sources) {
    const file = join(root, s.file);
    if (!existsSync(file)) continue;
    try { entries.push(...sandbox.__entries(s, JSON.parse(readFileSync(file, 'utf8')))); } catch { /* a bad file is skipped, as live */ }
  }
  return { v: 1, entries };
}

export const indexText = idx => JSON.stringify(idx);

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const text = indexText(buildIndex());
  if (process.argv.includes('--check')) {
    const now = existsSync(INDEX_FILE) ? readFileSync(INDEX_FILE, 'utf8') : '';
    if (now !== text) { console.log('data/search-index.json is out of date: run node tools/build-search-index.mjs'); process.exit(1); }
    console.log('search index is current');
  } else {
    writeFileSync(INDEX_FILE, text);
    console.log(`wrote data/search-index.json (${JSON.parse(text).entries.length} entries, ${(text.length / 1024).toFixed(0)} KB)`);
  }
}
