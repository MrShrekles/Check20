/* One-sheet stage S2: the per-field merge (scripts/check20/charmerge.js). */

import { unitsOf, stampChanges, mergeChars, stable, lastStamp, LOCAL, sameUnits, withoutLocal } from '../../scripts/check20/charmerge.js';
import { toCanonical } from '../../scripts/check20/shape.js';

let pass = 0, fail = 0;
const fails = [];
function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
}
const clone = v => JSON.parse(JSON.stringify(v));

const base = () => toCanonical({
  shape: 1, name: 'Ash', classKey: 'tank', notes: 'start',
  checks: { agi: { mod: 2, bonus: 0, armorBonus: 1 } },
  res: { hp: { current: 5, max: 9, bonus: 0 }, armor: { current: 2, max: 4 }, mana: { current: 1, max: 3 }, classRes: { current: 1, max: 3, label: 'Rage' }, custom: [] },
  equipment: [{ name: 'Sword', category: 'weapon', equipped: true }],
  featureOverrides: { 'class:tank:Guard': { name: 'Big Guard' } },
  progression: { xp: 20, otherGains: [] },
  theme: { a1: '#112233', a2: '#445566' },
  id: 'player', open: true, chat: ['hi'],
});

/* ---- units ---- */
{
  const u = unitsOf(base());
  is(u.has('res/hp/current'), true, 'resources split by field');
  is(u.has('res/hp/max'), false, 'a maximum is derived, never a unit');
  is(u.has('checks/agi/armorBonus'), false, 'nor is a check\'s armor bonus');
  is(u.has('checks/agi/mod'), true, 'a check\'s mod is');
  is(u.has('res/custom'), true, 'custom resources are one unit');
  is(u.has('featureOverrides/class:tank:Guard'), true, 'each feature edit is its own unit');
  is(u.has('progression/xp'), true, 'progression by part');
  is(u.has('equipment'), true, 'equipment whole');
  is(['id', 'open', 'chat', 'savedAt', 'stamps'].some(k => u.has(k)), false, 'device and load keys are not units');
  is(LOCAL.has('stamps'), true, 'stamps never stamp themselves');
  is(stable({ b: 1, a: [1, { d: 2, c: 3 }] }), stable({ a: [1, { c: 3, d: 2 }], b: 1 }), 'key order does not matter');
}

/* ---- stamps ---- */
{
  const prev = base();
  const next = clone(prev);
  next.notes = 'changed';
  next.res.hp.max = 99;               // derived: ignored
  next.open = false;                  // local: ignored
  is(stampChanges(prev, next, 1000), ['notes'], 'only the real edit is stamped');
  is(next.stamps.notes, 1000, 'with the time given');
  delete next.theme;
  const later = clone(next);
  is(stampChanges(next, later, 2000), [], 'nothing changed, nothing stamped');
  const gone = clone(prev); gone.stamps = { notes: 1000 }; delete gone.theme;
  is(stampChanges(prev, gone, 3000), ['theme'], 'a removal is a change');
  is(gone.stamps, { notes: 1000, theme: 3000 }, 'earlier stamps are kept');
  is(lastStamp(gone), 3000, 'lastStamp');
  is(lastStamp({}), 0, 'no stamps, 0');
  const fresh = clone(prev);
  is(stampChanges(null, fresh, 5), [], 'no baseline yet: nothing to compare');
}

/* ---- merging two edits ---- */
{
  const start = base();
  const phone = clone(start), table = clone(start);
  phone.notes = 'written on the phone';
  stampChanges(start, phone, 100);
  table.res.hp.current = 2;
  stampChanges(start, table, 110);

  const t = mergeChars(table, phone);        // the table hears the phone
  is(t.merged.notes, 'written on the phone', 'the phone\'s note arrives at the table');
  is(t.merged.res.hp.current, 2, 'and the table\'s wound stays');
  is(t.tookRemote, ['notes'], 'what was taken');
  is(t.keptLocal, ['res/hp/current'], 'what the phone still needs');

  const p = mergeChars(phone, t.merged);     // the phone hears the table's write
  is([p.merged.notes, p.merged.res.hp.current], ['written on the phone', 2], 'both edits survive on the phone too');
  is(p.keptLocal, [], 'and the phone has nothing left to send');
  is(stable(p.merged.stamps), stable({ notes: 100, 'res/hp/current': 110 }), 'stamps travel');
}

/* ---- the same unit on both: the newer wins, either way round ---- */
{
  const start = base();
  const a = clone(start), b = clone(start);
  a.name = 'Ash the Elder'; stampChanges(start, a, 200);
  b.name = 'Ashen'; stampChanges(start, b, 300);
  is(mergeChars(a, b).merged.name, 'Ashen', 'newer remote wins');
  is(mergeChars(b, a).merged.name, 'Ashen', 'newer local is kept');
  is(mergeChars(b, a).keptLocal, ['name'], 'and is sent');
}

/* ---- removals, ties, local keys ---- */
{
  const start = base();
  const phone = clone(start);
  delete phone.featureOverrides['class:tank:Guard'];
  stampChanges(start, phone, 400);
  const table = clone(start);
  table.color = '#ff0000'; table.open = false;
  const m = mergeChars(table, phone);
  is(m.merged.featureOverrides['class:tank:Guard'], undefined, 'a removal on the other app removes it here');
  is(m.merged.open, false, 'local keys stay local');
  is(m.merged.color, '#ff0000', 'an unstamped local value against no remote stamp: a tie');
  is(m.keptLocal, [], 'a tie is never sent');

  const old = clone(start); old.notes = 'old copy, no stamps';
  const mm = mergeChars(start, old);
  is(mm.merged.notes, 'old copy, no stamps', 'neither stamped: the copy that came in wins');
  is(mergeChars(start, null).merged.notes, 'start', 'no remote: local as it is');
}

/* ---- sameUnits: what decides a redraw ---- */
{
  const a = base(), b = clone(a);
  b.open = false; b.res.hp.max = 50; b.stamps = { notes: 9 };
  is(sameUnits(a, b), true, 'local keys, derived numbers and stamps do not count');
  b.notes = 'x';
  is(sameUnits(a, b), false, 'a real difference does');
  const c = clone(a); delete c.theme;
  is(sameUnits(a, c), false, 'and so does a missing unit');
}

/* ---- withoutLocal: what is written ---- */
{
  const w = withoutLocal({ ...base(), stamps: { notes: 1 }, savedAt: 5 });
  is(['id', 'open', 'chat', 'savedAt'].filter(k => k in w), [], 'device and load keys are not written');
  is([w.shape, w.stamps], [1, { notes: 1 }], 'the shape marker and the stamps are');
}

/* ---- two apps that write a value differently do not ping-pong ---- */
{
  // The table adds ids to items, the phone drops them. Simulate each app's
  // normalise step, settle (baseline without stamping), and count writes.
  const tableNorm = ch => { ch.equipment = ch.equipment.map((e, i) => ({ ...e, id: e.id || `as${i}` })); return ch; };
  const phoneNorm = ch => { ch.equipment = ch.equipment.map(({ id, ...e }) => e); return ch; };
  let cloud = base(); cloud.stamps = {};
  let tableBase = tableNorm(clone(cloud)), phoneBase = phoneNorm(clone(cloud));
  let writes = 0;
  for (let round = 0; round < 4; round++) {
    // Table: on hearing the cloud, merge, settle on what it holds.
    let m = mergeChars(tableBase, cloud);
    tableBase = tableNorm(m.merged);
    if (m.keptLocal.length) { cloud = mergeChars(tableBase, cloud).merged; writes++; }
    m = mergeChars(phoneBase, cloud);
    phoneBase = phoneNorm(m.merged);
    if (m.keptLocal.length) { cloud = mergeChars(phoneBase, cloud).merged; writes++; }
    // And neither stamps its own normalising as an edit.
    is(stampChanges(tableNorm(clone(tableBase)), tableNorm(clone(tableBase)), 9), [], `round ${round}: settling the table stamps nothing`);
  }
  is(writes, 0, 'no writes from a difference in how the apps store a value');
}

console.log(`\n  ${pass} passed, ${fail} failed`);
for (const f of fails) console.log('  FAIL  ' + f);
process.exit(fail ? 1 : 0);
