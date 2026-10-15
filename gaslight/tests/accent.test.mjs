/* A character's colour pair, carried from the companion to the table.

     node tests/accent.test.mjs

   The companion keeps `theme: { a1, a2 }` on the save; fromActiveSheet() must
   carry it, and accentPair() must refuse anything that is not #rrggbb, since
   the values are written into a style attribute on the sheet rail. */

import { fromActiveSheet } from '../scripts/character.js';
import { accentPair } from '../scripts/theme.js';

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

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
