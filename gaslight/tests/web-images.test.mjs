/* Web copies of the site's pictures (spec S12): every species picture has
 * one, the pages point at them, and the originals stay where they were.
 *
 *   node tests/web-images.test.mjs
 *
 * A failure about a missing copy: python tools/shrink-images.py */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import * as art from '../../scripts/check20/speciesart.js';

let pass = 0, fail = 0;
const fails = [];
function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
}
const ok = (cond, what) => { if (cond) pass++; else { fail++; fails.push(what); } };
const root = new URL('../../', import.meta.url);
const at = p => new URL(p, root);
const read = p => readFileSync(at(p), 'utf8');
const stem = f => f.replace(/\.[a-z0-9]+$/i, '');

/* Every picture in assets/species has its web copy. */
const pics = readdirSync(at('assets/species/')).filter(f => /\.(jpe?g|png|gif|webp)$/i.test(f));
const missing = pics.filter(f => !existsSync(at(`assets/web/species/${stem(f)}.webp`)));
ok(pics.length > 50, 'the species pictures are there');
ok(!missing.length, `every species picture has a web copy (missing: ${missing.slice(0, 5).join(', ')}). Run: python tools/shrink-images.py`);
ok(pics.every(f => existsSync(at(`assets/species/${f}`))), 'and the originals stay where they were');

/* The shared lookup (VTT and Companion sheets). */
ok(art.WEB_DIR.endsWith('/assets/web/species/'), 'the web copies folder, found from the module');
is(art.speciesWebArt('Shadowraith', 'w/'), 'w/Shadowraith.webp', 'a listed picture gives its web copy');
is(art.speciesWebArt('Rotjäger', 'w/'), 'w/Rotj%C3%A4ger.webp', 'accents encoded');
ok(art.speciesWebArt('Nobody Yet').endsWith('/assets/species/nobody-yet.jpg'), 'an unlisted species keeps the original guess');
is(art.speciesWebArt(''), '', 'no name, no picture');
ok(art.SPECIES_ART.every(f => existsSync(at(`assets/web/species/${stem(f)}.webp`))), 'every listed picture has its copy');

/* The website's helper. */
const box = {};
vm.createContext(box);
vm.runInContext(read('scripts/web-images.js') + '\n;globalThis.__w = webImage;', box);
is(box.__w('assets/species/Coyote.jpg'), 'assets/web/species/Coyote.webp', 'a species path becomes its web copy');
is(box.__w('../assets/species/ashen.jpg'), '../assets/web/species/ashen.webp', 'from the Companion too');
is(box.__w('assets/species/Avutie'), 'assets/web/species/Avutie.webp', 'a data path with no extension');
is(box.__w('assets/images/frontsplash.jpg'), 'assets/images/frontsplash.jpg', 'other folders are left alone');

/* The pages. */
ok(read('index.html').includes('src="assets/web/images/frontsplash.webp"'), 'the front page splash is the web copy');
ok(read('lore.html').includes('assets/web/images/EyeKnobbler.webp'), 'lore');
ok(read('reference.html').includes('assets/web/images/Lakelyn.webp'), 'reference');
ok(read('styles/monster.css').includes("assets/web/images/Monsta.webp"), 'the monster page background');
for (const f of ['frontsplash', 'EyeKnobbler', 'Lakelyn', 'Monsta']) ok(existsSync(at(`assets/web/images/${f}.webp`)), `${f} has its copy`);
ok(/web-images\.js[\s\S]*species-data\.js/.test(read('species.html')), 'the species page loads the helper first');
ok(/web-images\.js[\s\S]*create-char\.js/.test(read('companion/create-char.html')), 'and the Companion creator');
ok(read('companion/service-worker.js').includes("'../scripts/web-images.js'"), 'the Companion caches it');

/* S21: the unused art placed, one banner per page, big files by web copy. */
for (const p of ['tables', 'unions', 'crafting', 'vehicles', 'lore', 'spellcasting', 'class', 'downtime', 'reference', 'worldbuilding']) {
  ok(read(`${p}.html`).includes('class="page-art'), `${p}.html has its picture`);
}
ok(!/src="assets\/images\/(girl-mage|con-mage|giving-merchant|jetpakker|Magic%20Origins|Check20%20Dragons%202)\.png"/.test(
  ['spellcasting', 'class', 'downtime', 'vehicles'].map(p => read(`${p}.html`)).join('') + read('scripts/monsterbook.js')), 'the big pictures go by their web copy');

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
