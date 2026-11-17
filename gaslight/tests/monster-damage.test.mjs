/* Monster attacks use the normal damage types (ruled 2026-11-17): every
 * attack in monstermod.json and monsterbase.json that has damage names one of
 * the types in damage.json, so the damage-table lookup always finds it.
 *
 *   node tests/monster-damage.test.mjs
 */

import { readFileSync } from 'node:fs';

let pass = 0, fail = 0;
const fails = [];
const ok = (cond, what) => { if (cond) pass++; else { fail++; fails.push(what); } };
const load = f => JSON.parse(readFileSync(new URL(`../../data/${f}`, import.meta.url), 'utf8'));

const TYPES = new Set(Object.keys(load('damage.json').types));
// Feature kinds share the `type` key with attacks; they are not damage types.
const KINDS = new Set(['action', 'off-action', 'passive', 'special', 'free', 'reaction', 'half-action']);

function attacks(o, out = []) {
  if (Array.isArray(o)) o.forEach(v => attacks(v, out));
  else if (o && typeof o === 'object') {
    if ('damage' in o && typeof o.type === 'string' && !KINDS.has(o.type.toLowerCase())) out.push(o);
    Object.values(o).forEach(v => attacks(v, out));
  }
  return out;
}

ok(TYPES.size >= 17, 'damage.json has its types');
for (const file of ['monstermod.json', 'monsterbase.json']) {
  const list = attacks(load(file));
  ok(list.length > 0, `${file} has attacks`);
  for (const a of list) ok(TYPES.has(a.type), `${file}: ${a.name || 'an attack'} deals "${a.type}", which is not in damage.json`);
}

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
