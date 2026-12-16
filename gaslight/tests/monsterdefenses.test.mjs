/* Monster defenses (ruling 2026-12-16): six words, one data field, shown and warned about. */
import { readFileSync } from 'node:fs';
import { DEFENSE_KINDS, defensesOf, defenseLines, defensesAgainst, defenseNotice, mergeDefenses } from '../../scripts/check20/monsterdefenses.js';

let pass = 0, fail = 0;
const fails = [];
function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
}
function ok(cond, what) { if (cond) pass++; else { fail++; fails.push(what); } }

is(DEFENSE_KINDS.map(k => k.key), ['immune', 'exposed', 'absorbs', 'staggered', 'bane', 'hardened'], 'six kinds in order');
is(DEFENSE_KINDS.map(k => k.label), ['Immune to', 'Exposed to', 'Absorbs', 'Staggered by', 'Bane', 'Hardened against'], 'the six words');
ok(DEFENSE_KINDS.every(k => k.rule && !k.rule.includes('\u2014') && !/fumble|armour/i.test(k.rule)), 'every kind has a plain rule line');

const boar = { name: 'Bone Boar', defenses: { immune: ['Eclipse', ' Fear ', 'eclipse'], absorbs: 'Thunder, Lightning', bane: [], hardened: ['Slashing'] } };
is(defensesOf(boar).immune, ['Eclipse', 'Fear'], 'lists are trimmed and deduplicated');
is(defensesOf(boar).absorbs, ['Thunder', 'Lightning'], 'a comma string is accepted');
is(Object.keys(defensesOf(boar)), DEFENSE_KINDS.map(k => k.key), 'every key is present');
is(defensesOf({}), { immune: [], exposed: [], absorbs: [], staggered: [], bane: [], hardened: [] }, 'no defenses gives empty lists');
is(defensesOf(null).immune, [], 'null is safe');

is(defenseLines(boar), ['Immune to Eclipse, Fear', 'Absorbs Thunder, Lightning', 'Hardened against Slashing'], 'display lines in kind order, empty kinds skipped');
is(defenseLines({ name: 'Plain' }), [], 'no lines for a plain monster');

is(defensesAgainst(boar, 'ECLIPSE').map(k => k.key), ['immune'], 'a damage type matches in any case');
is(defensesAgainst(boar, 'thunder').map(k => k.label), ['Absorbs'], 'absorbs matches');
is(defensesAgainst(boar, 'Fire'), [], 'no match, no kinds');
is(defensesAgainst(boar, ''), [], 'empty input is safe');
is(defensesAgainst({ defenses: { immune: ['Fear'], staggered: ['Fear'] } }, 'fear').map(k => k.key), ['immune', 'staggered'], 'several kinds may apply');

is(mergeDefenses({ immune: ['Fear'] }, { immune: ['fear', 'Poison'], bane: ['Silver'] }), { immune: ['Fear', 'Poison'], bane: ['Silver'] }, 'merge is a union');
is(mergeDefenses(undefined, undefined), {}, 'merging nothing gives nothing');

is(defenseNotice(boar, 'Bone Boar 2', 'Eclipse'), 'Bone Boar 2: Immune to Eclipse', 'the notice names the token and the defense');
is(defenseNotice(boar, 'Hollow Choir', 'Thunder'), 'Hollow Choir: Absorbs Thunder', 'absorbs is worded the same way');
is(defenseNotice(boar, 'Boar', 'Slashing / Eclipse'), 'Boar: Hardened against Slashing; Immune to Eclipse', 'a compound type is checked part by part');
is(defenseNotice(boar, 'Boar', 'Fire'), '', 'no defense, no notice');
is(defenseNotice({ name: 'Plain' }, 'Plain', 'Fire'), '', 'a plain monster never warns');

/* wiring */
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
ok(read('monster.html').includes('check20/monsterdefenses.js'), 'the monster page loads the module');
ok(read('scripts/check20/bridge.js').includes('./monsterdefenses.js'), 'the bridge hands the module to the Companion');
ok(read('companion/service-worker.js').includes('check20/monsterdefenses.js'), 'the Companion precaches the module');
ok(read('scripts/monsterbook.js').includes('defensesOf'), 'the monster book page shows defenses');
ok(read('scripts/narrator.js').includes('defensesOf'), 'the Narrator monster card shows defenses');
ok(read('gaslight/scripts/rolltray.js').includes('warnDefense'), 'the roll tray warns the Narrator when damage meets a defense');
ok(read('gaslight/scripts/tokenstats.js').includes('defensesOf'), 'the VTT stat card shows defenses');

console.log(`\n  ${pass} passed, ${fail} failed`);
for (const f of fails) console.log('  FAIL  ' + f);
process.exit(fail ? 1 : 0);
