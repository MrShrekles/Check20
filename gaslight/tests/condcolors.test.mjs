/* Condition dot colours, and the pencil's brush circle.
 *
 *   node tests/condcolors.test.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { conditionLook, CONDITION_TOKEN, STATUS_TOKENS } from '../../scripts/check20/condcolors.js';
import { brushRadius } from '../scripts/drawing.js';

let pass = 0, fail = 0;
const fails = [];
const ok = (cond, what) => { if (cond) pass++; else { fail++; fails.push(what); } };
const is = (a, e, what) => ok(JSON.stringify(a) === JSON.stringify(e), `${what}: expected ${JSON.stringify(e)}, got ${JSON.stringify(a)}`);

const here = dirname(fileURLToPath(import.meta.url));
const read = p => readFileSync(join(here, '../..', p), 'utf8');
const CONDITIONS = JSON.parse(read('data/conditions.json'));
const TOKENS = read('styles/tokens.css');

// Every condition in the data has a colour of its own.
for (const c of CONDITIONS) ok(Object.hasOwn(CONDITION_TOKEN, c.name), `${c.name} has a dot colour`);
for (const name of Object.keys(CONDITION_TOKEN)) ok(CONDITIONS.some(c => c.name === name), `${name} is a condition in the data`);

// Within a kind, no two conditions share a colour.
const seen = new Map();
for (const c of CONDITIONS) {
  const key = c.category + ':' + conditionLook(c.name).fill;
  ok(!seen.has(key), `${c.name} and ${seen.get(key)} share a colour in ${c.category}`);
  seen.set(key, c.name);
}

// Each colour is its token's value in the dark theme (the first :root block).
const rootBlock = TOKENS.slice(0, TOKENS.indexOf('--bg:', TOKENS.indexOf('--bg:') + 1));
for (const [token, hex] of Object.entries(STATUS_TOKENS)) {
  const m = rootBlock.match(new RegExp(`--${token}:\\s*(#[0-9a-fA-F]{6})`));
  ok(m && m[1].toLowerCase() === hex, `--${token} is ${hex} in tokens.css`);
}
for (const [name, token] of Object.entries(CONDITION_TOKEN)) {
  if (token !== null) ok(Object.hasOwn(STATUS_TOKENS, token), `${name} uses a known token`);
}

// Look: fill and ink; an unknown name gets the fallback.
const bleeding = conditionLook('Bleeding');
ok(/^#[0-9a-f]{6}$/i.test(bleeding.fill) && bleeding.ink, 'a look has a fill and an ink');
const fb = { fill: '#123456', ink: 'black' };
is(conditionLook('Nonsense', fb), fb, 'an unknown condition gets the fallback');
is(conditionLook('constructor', fb), fb, 'a name from Object.prototype gets the fallback');
ok(conditionLook('Death').fill !== conditionLook('Death').ink, 'Death is black with a light outline');

// The brush circle: pencil only, half the stroke width at the map zoom.
is(brushRadius('draw', 'pencil', 4, 1), 2, 'width 4 at zoom 1 is radius 2');
is(brushRadius('draw', 'pencil', 4, 2), 4, 'the circle scales with zoom');
is(brushRadius('draw', 'pencil', 10, .5), 2.5, 'and shrinks with it');
for (const mode of ['line', 'arrow', 'rect', 'ellipse', 'poly', 'text']) is(brushRadius('draw', mode, 4, 1), 0, `no circle for ${mode}`);
for (const tool of ['select', 'erase', 'pan', 'measure', 'place']) is(brushRadius(tool, 'pencil', 4, 1), 0, `no circle for the ${tool} tool`);
ok(brushRadius('draw', 'pencil', NaN, 1) > 0, 'a missing width still shows a circle');

// Wired in.
const render = read('gaslight/scripts/render.js'), tools = read('gaslight/scripts/tools.js');
ok(render.includes('conditionLook(c, conditionStyle(c))') && render.includes('drawBrush();'), 'render.js uses the per-condition look and the brush circle');
ok(tools.includes('setBrushPoint(e.offsetX, e.offsetY)'), 'tools.js keeps the brush point current');

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
