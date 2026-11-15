/* Map batch mode: many images dropped, each its own scene.
 *
 *   node tests/mapbatch.test.mjs
 */

import { readFileSync } from 'node:fs';
import { sceneNameFromFile, batchSceneNames, imageFiles } from '../scripts/mapbatch.js';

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

is(sceneNameFromFile('crypt_level-1.png'), 'crypt level 1', 'the extension goes and - _ read as spaces');
is(sceneNameFromFile('C:\\maps\\Old Mill.webp'), 'Old Mill', 'a path is cut to the file name');
is(sceneNameFromFile('.png'), '', 'nothing left is nothing');
is(sceneNameFromFile('x'.repeat(80) + '.jpg').length, 60, 'a long name is cut');

is(batchSceneNames(['Crypt.png', 'Mill.jpg'], ['Tavern']), ['Crypt', 'Mill'], 'one name per file');
is(batchSceneNames(['Crypt.png', 'crypt.jpg'], ['Crypt']), ['Crypt 2', 'crypt 3'], 'never the same as a scene there or another in the batch');
is(batchSceneNames(['.png'], [], 3), ['Scene 4'], 'no usable name counts on from the scenes there');
is(batchSceneNames(null), [], 'no files, no names');

is(imageFiles([{ type: 'image/png', n: 1 }, { type: 'text/plain' }, { type: 'image/webp', n: 2 }]).map(f => f.n), [1, 2], 'only images, in order');

const sc = readFileSync(new URL('../scripts/scenes.js', import.meta.url), 'utf8');
ok(sc.includes('addMapScenes(files)'), 'a drop of several images makes scenes');
ok(sc.includes('input.multiple = !opts.prop'), 'the picker takes several');

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
