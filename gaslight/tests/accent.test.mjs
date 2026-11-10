/* A character's colour pair, carried from the companion to the table.

     node tests/accent.test.mjs

   The companion keeps `theme: { a1, a2 }` on the save; fromActiveSheet() must
   carry it, and accentPair() must refuse anything that is not #rrggbb, since
   the values are written into a style attribute on the sheet rail. */

import { fromActiveSheet } from '../scripts/character.js';
import { accentPair } from '../scripts/theme.js';
import {
  PRESETS, DEFAULTS, THEME_SURFACE, MIN_CONTRAST, normalisePair, normaliseHex,
  contrast, readableOn, accentVars, hexToHsl, hslToHex,
} from '../../scripts/check20/accent.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

let pass = 0, fail = 0;
const fails = [];

function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
}

const save = theme => ({ char: { name: 'Ash', theme }, resources: {}, checks: {} });

/* ---- the import ---- */

is(fromActiveSheet(save({ a1: '#aa3355', a2: '#33aa55' })).theme,
  { a1: '#aa3355', a2: '#33aa55' }, 'both colours come over from the phone');
is(fromActiveSheet(save({ accent: '#123456' })).theme,
  { a1: '#123456', a2: '' }, 'the older single-accent save becomes the first colour');
is(fromActiveSheet(save(undefined)).theme, undefined, 'a character with no colours gets none');
is(fromActiveSheet(save({})).theme, undefined, 'an empty pair is no pair');

/* ---- what the rail will accept ---- */

is(accentPair({ a1: '#aa3355', a2: '#33aa55' }), { a1: '#aa3355', a2: '#33aa55' }, 'a full pair is used as it is');
is(accentPair({ a1: '#aa3355' }), { a1: '#aa3355', a2: '#b8860b' }, 'a missing second colour takes the companion default');
is(accentPair({ a2: '#33aa55' }), { a1: '#4c6e6e', a2: '#33aa55' }, 'a missing first colour takes the companion default');
is(accentPair(null), null, 'no theme, no tint');
is(accentPair({ a1: 'red;background:url(x)', a2: '' }), null, 'anything but #rrggbb is refused');
is(accentPair({ a1: '#abc' }), null, 'short hex is refused too: the companion only ever writes six digits');

/* ---- the shared module (scripts/check20/accent.js) ---- */

is(accentPair, normalisePair, 'the table reads a pair with the shared function');
is(normaliseHex(' #AA3355 '), '#aa3355', 'hex is trimmed and lowercased');
is(normaliseHex('#abc'), null, 'three digits are refused');
is(normalisePair({ a1: '#AA3355' }), { a1: '#aa3355', a2: DEFAULTS.a2 }, 'a half pair is completed');

is(hslToHex(0, 100, 50), '#ff0000', 'hsl red'); is(hexToHsl('#00ff00'), { h: 120, s: 100, l: 50 }, 'hsl green');
is(contrast('#000000', '#ffffff'), 21, 'black on white is 21:1');

/* The surfaces the clamp targets match tokens.css. */
const tokens = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'styles', 'tokens.css'), 'utf8')
  .replace(/\r\n/g, '\n');
const [darkBlock, lightBlock] = [tokens.split(':root[data-theme="light"]')[0], tokens.split(':root[data-theme="light"]')[1]];
is(/--surface-3: (#[0-9a-f]{6})/.exec(darkBlock)[1], THEME_SURFACE.dark, 'dark clamp surface is --surface-3');
is(/--surface: (#[0-9a-f]{6})/.exec(lightBlock)[1], THEME_SURFACE.light, 'light clamp surface is --surface');

/* Any pick reads at 4.5:1 on its theme's worst surface, extremes included. */
const picks = ['#000000', '#ffffff', '#0a0a0a', '#f5f5f5', '#ff0000', '#00ff00', '#0000ff', '#ffff00',
  '#808080', '#323232', '#e9dfc6', ...PRESETS.flatMap(p => [p.a1, p.a2])];
for (const hex of picks) {
  for (const theme of ['dark', 'light']) {
    const out = readableOn(hex, THEME_SURFACE[theme]);
    is(contrast(out, THEME_SURFACE[theme]) >= MIN_CONTRAST, true, `${hex} reads on ${theme} (got ${out})`);
  }
}
is(readableOn('#ffffff', THEME_SURFACE.dark), '#ffffff', 'a colour that already reads is left alone');
is(hexToHsl(readableOn('#8b1a1a', THEME_SURFACE.dark)).h, hexToHsl('#8b1a1a').h, 'clamping keeps the hue');
is(readableOn('#000000', THEME_SURFACE.dark) !== '#000000', true, 'near-black is lifted on dark');
is(readableOn('#ffffff', THEME_SURFACE.light) !== '#ffffff', true, 'white is sunk on parchment');

const v = accentVars({ a1: '#112233', a2: '#ddeeff' }, { a1: '--x1', a2: '--x2' });
is(Object.keys(v).sort(), ['--x1', '--x1-dim', '--x1-mid', '--x1-text-dark', '--x1-text-light',
  '--x2', '--x2-dim', '--x2-mid', '--x2-text-dark', '--x2-text-light'], 'the variables set for a pair');
is(v['--x1-dim'], 'rgba(17,34,51,0.18)', 'fill at 18%');
is(accentVars(null), null, 'no pair, no variables');
is(PRESETS.every(p => normaliseHex(p.a1) && normaliseHex(p.a2) && p.name), true, 'every preset is a named pair of #rrggbb');
is(new Set(PRESETS.map(p => p.name)).size, PRESETS.length, 'preset names are unique');

console.log(`
  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
