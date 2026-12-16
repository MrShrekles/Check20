import { sheetSnapshot, sheetPrint, sheetPublisher, sheetHtml, sheetModel } from '../../scripts/check20/sheetview.js';
import { CHECK_CAP } from '../../scripts/check20/rules.js';

let pass = 0, fail = 0;
const fails = [];
function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
}

const gift = (name, from = 'Mara') => ({
  name, category: 'gear', qty: 1,
  from: { name: from, via: 'gift', at: 1700000000000 },
  history: [{ from, to: 'Ash', via: 'gift', at: 1700000000000, qty: 1 }],
});
const base = () => ({
  shape: 1, name: 'Ash', species: 'Human', classKey: 'tank', level: 2, wealth: 12,
  pathName: 'Bulwark', talentName: 'Stout',
  journal: [{ title: 'secret' }], notes: 'private note', chat: ['hi'],
  checks: { agi: { mod: 2, bonus: 1, armorBonus: 0 } },
  res: { hp: { current: 5, max: 9 }, armor: { current: 1, max: 2 }, mana: { current: 0, max: 0 }, classRes: { current: 1, max: 3, label: 'Rage' }, custom: [] },
  conditions: ['Bleeding'],
  equipment: [
    { name: 'Sword', category: 'weapon', damage: '1d6', equipped: true },
    { name: 'Rope', category: 'gear', qty: 3, equipped: false },
    { ...gift('Cursed Sock'), equipped: false },
  ],
  progression: { xp: 40 },
});

/* ---- contents and exclusions ---- */
const snap = sheetSnapshot(base());
is(snap.name, 'Ash', 'name');
is(snap.checks.length, 10, 'ten checks');
is(snap.checks.find(c => c.key === 'agi').total, 3, 'a check total adds its parts');
/* The Narrator's total is the apps' total: step grants count, and the cap holds. */
{
  const g = base();
  g.progression = { xp: 100, pathChecked: { 'Bulwark:0': true, 'Bulwark:1': true, 'Bulwark:2': true }, talentChecked: {},
    gains: { 'Bulwark:1': { type: 'check', key: 'agi' }, 'Bulwark:2': { type: 'check', key: 'agi' } } };
  g.checks.agi = { mod: 2, bonus: 1, armorBonus: -1 };
  const s = sheetSnapshot(g);
  const agi = s.checks.find(c => c.key === 'agi');
  is(agi.total, 4, 'two steps into Agility add 2 to mod + bonus + armor bonus');
  is(agi.total, sheetSnapshot(g, { full: true }).full.checks.find(c => c.key === 'agi').total, "and it is the paper sheet's total");
  is(agi.gain, 2, 'and the grants are named');
  is(s.checks.find(c => c.key === 'str').total, 0, 'a check no step went into has no grant');
  const capped = base();
  capped.checks.agi = { mod: 14, bonus: 3, armorBonus: 0 };
  is(sheetSnapshot(capped).checks.find(c => c.key === 'agi').total, CHECK_CAP, 'the cap holds on the wire copy as on the sheets');
}
is(snap.vitals.wounds, { cur: 5, max: 9 }, 'wounds');
is(snap.vitals.classRes.label, 'Rage', 'class resource label');
is(snap.conditions, ['Bleeding'], 'conditions');
is([snap.wealth, snap.xp], [12, 40], 'wealth and xp');
is(snap.equipment.find(i => i.name === 'Cursed Sock').from.name, 'Mara', 'the item keeps who it came from');
is(snap.equipment.find(i => i.name === 'Cursed Sock').history.length, 1, 'and its history');
is(snap.features.map(f => f.name), ['Bulwark', 'Stout'], 'feature names');
const wire = JSON.stringify(snap);
is(/secret|private note|journal|chat/.test(wire), false, 'no journal, notes or chat');
is('updatedAt' in snap, false, 'no timestamp in the snapshot');

/* ---- the fingerprint ---- */
is(sheetPrint(sheetSnapshot(base())), sheetPrint(sheetSnapshot(base())), 'the same sheet prints the same');
const moved = base(); moved.res.hp.current = 4;
is(sheetPrint(sheetSnapshot(moved)) === sheetPrint(snap), false, 'a real change changes the print');
const gifted = base(); gifted.equipment.push(gift('Rubber Duck'));
is(sheetPrint(sheetSnapshot(gifted)) === sheetPrint(snap), false, 'a new item changes the print');
const noisy = base(); noisy.journal.push({ title: 'more' }); noisy.notes = 'other';
is(sheetPrint(sheetSnapshot(noisy)), sheetPrint(snap), 'a private change does not');

/* ---- size ---- */
{
  const big = base();
  for (let i = 0; i < 400; i++) big.equipment.push({ ...gift('Item ' + i + ' ' + 'x'.repeat(300)), desc: 'd'.repeat(5000), history: Array.from({ length: 30 }, () => ({ from: 'A'.repeat(200), to: 'B'.repeat(200), via: 'gift', at: 1, qty: 1 })) });
  big.favoriteSpells = Array.from({ length: 500 }, (_, i) => 'Spell ' + i + 'y'.repeat(300));
  const bytes = Buffer.byteLength(JSON.stringify(sheetSnapshot(big)));
  is(bytes < 200 * 1024, true, 'a large character stays under 200 KB (was ' + bytes + ')');
}

/* ---- the publisher ---- */
{
  const writes = []; const timers = [];
  const pub = sheetPublisher({
    write: async s => { writes.push(s); },
    setT: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearT: id => { if (timers[id - 1]) timers[id - 1].fn = null; },
  });
  await pub.publishNow(base());
  is(writes.length, 1, 'writes once on joining');
  is(pub.note(base()), false, 'an unchanged sheet schedules nothing');
  is(timers.length, 0, 'no timer for it');
  pub.note(moved);
  pub.note(moved);
  is(timers.length, 1, 'one change, one waiting write');
  is(timers[0].ms, 10000, 'about ten seconds');
  const m2 = base(); m2.res.hp.current = 3;
  pub.note(m2);
  is(timers.length, 2, 'a newer change restarts the wait');
  is(timers[0].fn, null, 'and drops the old one');
  timers[1].fn();
  await Promise.resolve(); await Promise.resolve();
  is(writes.length, 2, 'the quiet write goes out');
  is(writes[1].vitals.wounds.cur, 3, 'with the latest state');
  pub.note(m2);
  is(timers.length, 2, 'then nothing more for the same sheet');
  const failing = sheetPublisher({ write: async () => { throw new Error('offline'); }, setT: () => 1, clearT: () => { } });
  is(await failing.publishNow(base()), false, 'a failed write reports false');
  is(failing.lastPrint(), '', 'and is not remembered as written');
}

/* ---- the view ---- */
{
  const d = base();
  d.equipment.push({ ...gift('<script>alert(1)</script>', '<img src=x onerror=1>'), equipped: false });
  const doc = { ...sheetSnapshot(d), updatedAt: { toMillis: () => 1700000000000 } };
  const html = sheetHtml(doc);
  is(html.includes('<script>'), false, 'a script tag in an item name is escaped');
  is(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), true, 'and shown as text');
  is(html.includes('<img'), false, 'a sender name is escaped too');
  is(html.includes('Cursed Sock'), true, 'received items are listed');
  is(html.includes('from Mara'), true, 'with their badge');
  is(html.includes('Mara to Ash'), true, 'and their history lines');
  is(html.indexOf('Received items') < html.indexOf('Equipped') && html.indexOf('Equipped') < html.indexOf('Pack'), true, 'Received, then Equipped, then Pack');
  is(html.includes('x3'), true, 'the pack shows counts');
  is(/<button|<input|contenteditable/.test(html), false, 'nothing in it is a control');
  const m = sheetModel(doc);
  is(m.received.length, 2, 'the model groups the received items');
  is(m.equipped.map(i => i.name), ['Sword'], 'equipped');
  is(m.pack.map(i => i.name), ['Rope'], 'and the pack holds the rest');
  is(sheetHtml(null).includes('Player'), true, 'an empty doc still draws');
}

console.log(`\n  ${pass} passed, ${fail} failed`);
for (const f of fails) console.log('  FAIL  ' + f);
process.exit(fail ? 1 : 0);
