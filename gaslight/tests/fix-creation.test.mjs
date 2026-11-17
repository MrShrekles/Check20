/* Fix: character creation. Next always in reach, slimmer cards, species art.
 *
 *   node tests/fix-creation.test.mjs
 *
 * The species picture lookup is scripts/check20/speciesart.js, shared by both
 * apps; the card chooser that shows it is the shared Features section's
 * optionGridHtml (the table's creator draws the same cards). The creator's
 * sticky head and the CSS are checked by reading their source. Screens are on
 * the check-by-hand list in docs/notes/fix-creation.md.
 */

import * as art from '../../scripts/check20/speciesart.js';
import * as feat from '../../scripts/check20/sheet/sections/features.js';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const read = p => { try { return readFileSync(join(here, '..', '..', p), 'utf8'); } catch { return ''; } };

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

/* ---- the key: names and file names meet ---- */
{
  is(art.artKey('Shadowraith'), 'shadowraith', 'lower case');
  is(art.artKey('Rotjäger'), 'rotjager', 'an accent is dropped, not turned into a hyphen');
  is(art.artKey('Tristeţe'), 'tristete', 'a cedilla too');
  is(art.artKey('Înviere'), 'inviere', 'and a capital with a mark');
  is(art.artKey('Muśkila'), 'muskila', 'and an acute');
  is(art.artKey('Silent Guardians (Jesha)'), 'silent-guardians', 'a bracketed part is dropped');
  is(art.artKey("Coin'err"), 'coinerr', 'an apostrophe is dropped');
  is(art.artKey('Shujaa Ash Mane'), 'shujaa-ash-mane', 'spaces become hyphens');
  is(art.artKey('Shujaa-Ash-Mane'), 'shujaa-ash-mane', 'as do hyphens in a file name');
  is(art.artKey(''), '', 'nothing for nothing');
  is(art.artKey(null), '', 'or for no value');
}

/* ---- the file: the listed spelling wins ---- */
{
  is(art.speciesArtFile('Shadowraith'), 'Shadowraith.jpg', 'a capitalised file keeps its capital');
  is(art.speciesArtFile('Ashen'), 'ashen.jpg', 'a lower case file keeps its case');
  is(art.speciesArtFile('Avuţie'), 'Avutie.jpg', 'a file saved without the accent is found');
  is(art.speciesArtFile('Empyreans (Exembar)'), 'Empyreans.jpg', 'a bracketed species finds the plain name');
  is(art.speciesArtFile('Silent Guardians (Jesha)'), 'Silent Guardians.jpg', 'a file name with a space');
  is(art.speciesArtFile("Coin'err"), 'coinerr.jpg', 'an apostrophe');
  is(art.speciesArtFile('Nobody Yet'), 'nobody-yet.jpg', 'a species with no listed file gets its key, so a later file shows');
  is(art.speciesArtFile(''), '', 'no name, no file');
  ok(art.hasSpeciesArt('Devourer') && !art.hasSpeciesArt('Nobody Yet'), 'hasSpeciesArt tells listed from guessed');
}

/* ---- the URL: from any page depth ---- */
{
  is(art.speciesArt('Shadowraith', '../assets/species/'), '../assets/species/Shadowraith.jpg', 'joined to a base');
  is(art.speciesArt('Silent Guardians (Jesha)', 'x/'), 'x/Silent%20Guardians.jpg', 'a space is encoded');
  is(art.speciesArt('Rotjäger', 'x/'), 'x/Rotj%C3%A4ger.jpg', 'an accent is encoded');
  is(art.speciesArt('', 'x/'), '', 'no name, no URL');
  ok(art.ART_DIR.endsWith('/assets/species/'), 'the default base is the site root assets folder, found from the module itself');
  ok(!art.ART_DIR.includes('/scripts/'), 'not under scripts/');
}

/* ---- the list matches the folder ---- */
{
  let files = [];
  try { files = readdirSync(join(here, '..', '..', 'assets', 'species')); } catch { }
  const lower = new Set(files.map(f => f.toLowerCase()));
  const missing = art.SPECIES_ART.filter(f => !lower.has(f.toLowerCase()));
  ok(!files.length || !missing.length, `every listed picture is in assets/species/ (missing: ${missing.join(', ')})`);
  ok(art.SPECIES_ART.every(f => /\.(jpe?g|png|webp)$/i.test(f)), 'only pictures are listed');
  const keys = art.SPECIES_ART.map(f => art.artKey(f.replace(/\.[a-z0-9]+$/i, '')));
  ok(new Set(keys).size === keys.length, 'no two files share a key');
}

/* ---- the cards ---- */
{
  const SPECIES = [
    { name: 'Shadowraith', lineage: 'Realmsplit', option: 'Shade', feature_name: 'Fade', feature_effect: 'Step into shadow.' },
    { name: 'Nobody Yet', lineage: 'Realmsplit', option: 'Shade', feature_name: '', feature_effect: '' },
  ];
  const crumb = { lineage: 'Realmsplit', option: null };
  const lv = feat.speciesLevel(SPECIES, crumb, 'Shadowraith');
  is(lv.level, 'species', 'one option: straight to the species');
  ok(lv.items[0].art.endsWith('/assets/web/species/Shadowraith.webp'), 'a species card carries its picture (the web copy, S12)');
  ok(lv.items[1].art.endsWith('/assets/species/nobody-yet.jpg'), 'and a missing one its guess');
  const lineages = feat.speciesLevel(SPECIES, { lineage: null, option: null }, '');
  ok(lineages.items.every(i => !i.art), 'lineage cards have no picture');

  const html = feat.optionGridHtml(lv.items);
  ok(html.includes('pickopt on hasart'), 'the chosen species card is marked, with art');
  ok(html.includes('class="pickart"') && html.includes('loading="lazy"'), 'the picture loads lazily');
  ok(html.includes('onerror="this.remove()"'), 'a picture that fails takes itself away');
  ok(html.includes('class="pickwords"'), 'the words sit beside it');
  const plain = feat.optionGridHtml([{ name: 'Fighter', sub: '3 paths', text: 'Hits things.' }]);
  ok(!plain.includes('pickart') && !plain.includes('hasart') && !plain.includes('pickwords'), 'a card without art is drawn as before');
  is(feat.artImgHtml('', 'x'), '', 'no source, no picture');
  ok(feat.artImgHtml('a"b', 'x').includes('src="a&quot;b"'), 'the source is escaped');
  const long = 'Word '.repeat(60).trim();
  const cut = feat.optionGridHtml([{ name: 'A', text: long }]).match(/<span class="picktext">([^<]*)<\/span>/)[1];
  ok(cut.length <= 141, 'the card text is cut shorter (140)');
}

/* ---- the creator: steps, Back and Next pinned at the top ---- */
{
  const cr = read('gaslight/scripts/creator.js');
  ok(cr.includes("head.className = 'wizhead'"), 'the creator has a head');
  const headAt = cr.indexOf("head.className = 'wizhead'");
  const bodyAt = cr.indexOf("body.className = 'wizbody'");
  ok(headAt > 0 && headAt < bodyAt, 'drawn before the step body');
  ok(/head\.appendChild\(nav\(ch\)\)/.test(cr), 'with Back and Next in it');
  ok(/head\.appendChild\(err\)/.test(cr), 'and what stops Next');
  ok(cr.includes("artImgHtml(speciesWebArt(sp.name), 'wizart')"), "the chosen species' details show its picture");
  const as = read('scripts/active-sheet.js');
  ok(as.includes('const id  = ensureSaveSlot(raw);') && as.includes('if (!hadSlot) force = true;'), 'a signed-in character gets its account slot without pressing Save');
  const css = read('gaslight/styles/sheet.css');
  const rule = css.slice(css.indexOf('.wizhead {'), css.indexOf('}', css.indexOf('.wizhead {')));
  ok(rule.includes('position: sticky') && rule.includes('top:'), 'the head is sticky');
  ok(/background:\s*var\(--glass-solid\)/.test(rule), 'on a solid background');
}

/* ---- the CSS: slimmer, the art sized, the phone still thumb-sized ---- */
{
  const fc = read('styles/sheet/features.css');
  ok(/\n\.picktext \{[^}]*-webkit-line-clamp: 2/.test(fc), 'two lines of text under a card, in both apps');
  ok(/\.pickart \{[^}]*width: 52px[^}]*height: 52px/.test(fc), 'a small picture at the side');
  const touch = fc.slice(fc.indexOf('.c20-feat--touch .pickopt {'));
  const mh = +(touch.match(/min-height: (\d+)px/) || [])[1];
  ok(mh >= 40, `a phone card is still at least 40px tall (${mh})`);
  ok(/@media \(min-width: 560px\)[^}]*\.c20-feat--touch \.pickgrid[^{]*\{\s*grid-template-columns: 1fr 1fr/.test(fc), 'two columns when there is room');
}

/* ---- the Companion gets the lookup offline ---- */
{
  const sw = read('companion/service-worker.js');
  ok(sw.includes("'../scripts/check20/speciesart.js'"), 'the Companion caches the lookup');
  ok(!/'\.\.\/assets\/species\//.test(sw), 'but not the pictures');
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
