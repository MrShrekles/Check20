/* S19: the Narrator sheet.
 *
 *   node tests/s19-nsheet.test.mjs
 *
 * nsheetdata.js is pure: the sheet's shape, its lists and pins, and the sums
 * the tabs need. The window and its tabs are wiring, checked by reading the
 * files; the screens are on the list in docs/notes/s19-narrator-sheet.md.
 */

import {
  NSHEET_TABS, STARTERS, emptySheet, sheetOf, entryOf, addEntry, editEntry, removeEntry, moveEntry,
  togglePin, movePin, pinned, attackRoll, eventRoll, spreadRoll, encounterGroups, isDown, partyStatus, isPerson, people,
  setNpc, isNpcChar, npcCharsHere, npcStatus,
} from '../scripts/nsheetdata.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const read = p => { try { return readFileSync(join(here, '..', '..', p), 'utf8'); } catch { return ''; } };

let pass = 0, fail = 0;
const fails = [];
const is = (actual, expected, what) => {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
};
const ok = (cond, what) => { if (cond) pass++; else { fail++; fails.push(what); } };

/* ---- the shape ---- */
is(NSHEET_TABS.map(t => t[1]), ['Encounter', 'Rolls', 'Party', 'Prep', 'Rules'], 'the inner tabs, in order');
is(STARTERS.map(a => a.name), ['Strike', 'Shot', 'Hazard'], 'a new table starts with three quick attacks');
const types = Object.keys(JSON.parse(read('data/damage.json')).types);
ok(STARTERS.every(a => types.includes(a.type) && a.damage), 'each with damage of a type the tables know');

{
  const old = { monsterBook: ['Ghoul'], tweaks: {} };
  const s = sheetOf(old);
  is([s.attacks.length, s.pins, s.events, s.notes], [3, [], [], ''], 'a table saved before the sheet existed gets one');
  ok(sheetOf(old) === s && old.sheet === s, 'and keeps it');
  ok(s.attacks[0] !== STARTERS[0], 'its starters are its own copies');
  s.attacks.length = 0;
  is(sheetOf(old).attacks, [], 'deleted starters stay deleted');
  is(sheetOf({ sheet: { notes: 'x' } }), { notes: 'x', attacks: [], pins: [], events: [], npcs: [] }, 'a part-saved sheet is filled in');
}

/* ---- add, edit, remove, move ---- */
{
  const s = emptySheet();
  const a = addEntry(s, 'attack');
  is([a.id, a.name, s.attacks.length], ['qa4', 'New attack', 4], 'added at the foot, with the next id');
  editEntry(s, 'attack', 'qa4', { name: 'Claw', mod: '5', damage: ' 2d6 ', hack: 1 });
  is([a.name, a.mod, a.damage, 'hack' in a], ['Claw', 5, '2d6', false], 'edited, and only the named fields');
  is(editEntry(s, 'attack', 'nope', {}), null, 'no such entry');
  ok(moveEntry(s, 'attack', 'qa4', -1) && s.attacks[2].id === 'qa4', 'moved up');
  ok(!moveEntry(s, 'attack', 'qa1', -1), 'the first goes no higher');
  ok(!moveEntry(s, 'attack', 'qa3', 1), 'nor the last lower');

  const ev = addEntry(s, 'event', { name: 'Rockfall', text: 'The ceiling gives.', roll: 'qa3' });
  is([ev.id, eventRoll(s, ev).attack.name], ['ev1', 'Hazard'], 'an event rolls a quick attack by id');
  is(eventRoll(s, { roll: ' 2d6+1 ' }), { dice: '2d6+1' }, 'or a dice string');
  is(eventRoll(s, { roll: '' }), null, 'or nothing');

  ok(togglePin(s, 'attack', 'qa3') && togglePin(s, 'event', 'ev1'), 'an attack and an event pinned');
  ok(!togglePin(s, 'event', 'ev9'), 'nothing to pin');
  movePin(s, 'event', 'ev1', -1);
  is(pinned(s).map(p => p.entry.name), ['Rockfall', 'Hazard'], "pins sit in the Narrator's order");
  removeEntry(s, 'attack', 'qa3');
  is([pinned(s).map(p => p.entry.name), ev.roll], [['Rockfall'], ''], 'removing an attack takes its pin, and the event stops rolling it');
  ok(!togglePin(s, 'event', 'ev1') && !pinned(s).length, 'unpinned');
  is(addEntry(s, 'attack').id, 'qa5', 'ids are never reused while a higher one stands');
}

/* ---- rolls ---- */
{
  const r = attackRoll({ name: 'Claw', mod: 4, damage: '2d6', type: 'Slashing', text: 'Rakes.' });
  is(r, { charName: 'Narrator', label: 'Claw', mod: 4, attack: true, damage: { formula: '2d6', type: 'Slashing' }, note: 'Rakes.' }, 'a quick attack is shaped as a monster attack');
  const asked = { mod: 4, damage: { formula: '1d6', type: 'Impact' } };
  const own = { charName: 'Ghoul 2', mod: 6, damage: { formula: '2d6', type: 'Slashing' } };
  is(spreadRoll(asked, { mod: 6, rollType: 'adv', damage: asked.damage }, own),
    { charName: 'Ghoul 2', mod: 8, damage: own.damage, rollType: 'adv' }, 'the added bonus and Advantage reach each; damage stays its own');
  is(spreadRoll(asked, { mod: 4, rollType: 'flat', damage: { formula: '3d6', type: 'Fire' } }, own).damage,
    { formula: '3d6', type: 'Fire' }, 'damage retyped in the tray replaces each');
}

/* ---- the window ---- */
const main = read('gaslight/scripts/main.js');
ok(/key: 'nsheet', title: 'Narrator sheet'[\s\S]{0,160}narratorOnly: true/.test(main), 'a Narrator-only dock window');
ok(main.includes('nsheetTick()'), 'it follows the map');
ok(read('gaslight/table.html').includes('id="winNsheetBody"'), 'with a place in the page');
{
  const sync = read('gaslight/scripts/sync.js');
  const board = sync.slice(sync.indexOf('function boardOf()'), sync.indexOf('function boardOf()') + 2600);
  ok(!/narrator\.sheet|state\.narrator\b/.test(board), "the board never carries the Narrator's sheet");
}

/* ---- Rolls ---- */
{
  const rolls = read('gaslight/scripts/nsheetrolls.js');
  ok(rolls.includes('askRoll(attackRoll(a),') && rolls.includes('rollCheck)') && !rolls.includes('rollMessage'), 'quick attacks go through the roll tray, no second roll path');
  ok(rolls.includes("rollDice({ charName: 'Narrator'"), 'dice go the chat\'s usual way, as the Narrator');
}

/* ---- Encounter ---- */
{
  const t = (id, name, extra = {}) => ({ id, kind: 'token', name, ...extra });
  const items = [
    t('a', 'Skeleton 10', { monster: 'Skeleton' }), t('b', 'Skeleton 2', { monster: 'Skeleton' }), t('c', 'Skeleton', { monster: 'Skeleton' }),
    t('d', 'Crate 1', { stat: {} }), t('e', 'Crate 2', { stat: {} }), t('f', 'Bandit', { stat: {} }),
    t('g', 'Rat', { stat: {}, minionOf: 'm1' }), t('h', 'Ann', { charId: 'c1' }), t('i', 'Marker'), { id: 'j', kind: 'lamp' },
  ];
  const quiet = encounterGroups(items);
  is(quiet.map(g => `${g.label} x${g.members.length}`), ['Bandit x1', 'Crate x2', 'Skeleton x3'], 'grouped by kind, by name; minions, characters and markers left out');
  is(quiet[2].members.map(m => m.name), ['Skeleton', 'Skeleton 2', 'Skeleton 10'], 'members by name, numbers counted');
  const fight = encounterGroups(items, ['a', 'h', 'e']);
  is(fight.map(g => g.label), ['Skeleton', 'Crate', 'Bandit'], 'in turn order while a fight runs, the rest after by name');
  is([fight[0].members[0].name, fight[1].members[0].name], ['Skeleton 10', 'Crate 2'], 'and its members too');
  is([isDown({ hpMax: 5, taken: 5 }), isDown({ hpMax: 5, taken: 4 }), isDown({ taken: 99 })], [true, false, false], 'down at no wounds left; a tally has no down');

  const { stepVital } = await import('../scripts/cardtop.js');
  const m = { hpMax: 5, taken: 0, armor: 0 };
  stepVital(m, 'dmg-'); stepVital(m, 'ar+'); stepVital(m, 'ar-'); stepVital(m, 'ar-');
  is([m.taken, m.armor, stepVital(m, 'close')], [1, 0, false], 'one set of steppers for the cards and the sheet');
  const tally = { taken: 2 };
  stepVital(tally, 'dmg+');
  is(tally.taken, 3, 'a tally goes up on plus');

  const enc = read('gaslight/scripts/nsheetencounter.js');
  ok(enc.includes('damageTokens(shown') && enc.includes('placeMonsterToken(m)') && enc.includes('vitalsHTML(') && !enc.includes('damageToken(it'),
    "damage, Place and the vitals are the table's own");
  for (const f of ['monstercard', 'statcard']) ok(read(`gaslight/scripts/${f}.js`).includes('stepVital(it, a)'), `${f}.js uses the shared steppers`);
}

/* ---- Party ---- */
{
  const ch = (id, name, extra = {}) => ({ id, name, checks: {}, res: { hp: { current: 1 }, armor: { current: 2 } }, conditions: [], ...extra });
  const rows = partyStatus([ch('c1', 'Ann'), ch('c2', 'Bryn'), ch('c3', 'Half-made', { draft: true })],
    [{ uid: 'u1', name: 'bryn', woundsCur: 3, woundsMax: 7, armor: 4, conditions: ['Prone'] }, { uid: 'u2', name: 'Cal' }]);
  is(rows.map(r => r.name), ['bryn', 'Cal', 'Ann'], "the room's players first, then the table's others; no drafts, nobody twice");
  is([rows[0].armor, rows[0].wounds, rows[0].conditions], [4, '3/7', ['Prone']], "a player's numbers are what their app sent");
  is([rows[1].armor, rows[1].wounds], [null, ''], 'nothing sent yet reads as nothing');
  is([rows[2].charId, rows[2].armor, rows[2].wounds.startsWith('1/')], ['c1', 2, true], "a table character's from its sheet");
  const pane = read('gaslight/scripts/nsheetparty.js');
  ok(pane.includes('partyRosterHTML()') && pane.includes('loyaltyGridHTML(state.chars)'), "drawn by the Party panel's own functions");
}

/* ---- Party: the NPCs ---- */
{
  const ch = (id, name, extra = {}) => ({ id, name, checks: {}, res: { hp: { current: 4 }, armor: { current: 1 } }, conditions: [], ...extra });
  const tok = (id, name, extra = {}) => ({ id, kind: 'token', name, ...extra });
  const chars = [ch('c1', 'Ann'), ch('c2', 'Old Tom'), ch('c3', 'Draft', { draft: true })];
  const items = [
    tok('t1', 'Ann', { charId: 'c1' }), tok('t2', 'Tom', { charId: 'c2' }), tok('t3', 'Draft', { charId: 'c3' }),
    tok('t4', 'Bandit', { stat: {}, armor: 2, hpMax: 6, taken: 1 }), tok('t5', 'Rat', { stat: {}, minionOf: 'm1', taken: 3, conditions: ['Prone'] }),
    tok('t6', 'Ghoul', { monster: 'Ghoul' }), tok('t7', 'Cal', { playerUid: 'u9' }), tok('t8', 'Marker'), { id: 'l1', kind: 'lamp', charId: 'c2' },
  ];
  const sheet = emptySheet();
  is(sheet.npcs, [], 'a new sheet has nobody marked');
  is(npcStatus(items, chars, sheet.npcs).map(r => r.name), ['Bandit', 'Rat'], 'with nobody marked: stat-block tokens and minions; no characters, monsters of the book, players or markers');
  ok(setNpc(sheet, 'c2', true) && isNpcChar(sheet, 'c2') && !isNpcChar(sheet, 'c1'), 'mark a character as an NPC');
  setNpc(sheet, 'c2', true);
  is(sheet.npcs, ['c2'], 'marked once');
  const rows = npcStatus(items, chars, sheet.npcs);
  is(rows.map(r => r.name), ['Bandit', 'Old Tom', 'Rat'], 'a marked character joins them, by name');
  const [bandit, tom, rat] = rows;
  is([tom.charId, tom.armor, tom.wounds.startsWith('4/'), tom.itemId], ['c2', 1, true, 't2'], "a character's Armor and Wounds are the party row's");
  is([bandit.armor, bandit.wounds, bandit.tag], [2, '5/6', 'stat block'], "a stat block's are the card's: Wounds left of its most");
  is([rat.wounds, rat.tag, rat.conditions], ['3', 'minion', ['Prone']], 'a minion with no most reads its tally');
  is(npcStatus(items, chars, ['c3']).some(r => r.charId), false, 'a draft has no row');
  setNpc(sheet, 'c1', true);
  is(npcCharsHere(sheet, items), ['c2', 'c1'], 'the marked with a token here');
  is(npcCharsHere({ npcs: ['c2'] }, items.filter(i => i.id !== 't2')), [], 'one with no token on this scene stays in the Party list');
  is(partyStatus(chars, [], npcCharsHere({ npcs: ['c2'] }, items)).map(r => r.name), ['Ann'], 'a marked character leaves the Party list while its token is here');
  is(partyStatus(chars, [], npcCharsHere({ npcs: ['c2'] }, [])).map(r => r.name), ['Ann', 'Old Tom'], 'and comes back when it is not');
  is(setNpc(sheet, 'c2', false), false, 'back to the party');
  is(sheet.npcs.includes('c2'), false, 'and unmarked');
  is(sheetOf({ sheet: { attacks: [], pins: [], events: [] } }).npcs, [], 'an older sheet gets the list');

  const pane = read('gaslight/scripts/nsheetparty.js');
  ok(pane.includes('npcRosterHTML()') && pane.includes('openSheet(ch)') && pane.includes('showStatCard(it)'),
    "the NPCs are drawn by the panel's functions and open the sheet or card the token does");
  ok(pane.includes('const signature = () => partyRosterHTML() + npcRosterHTML()'), 'a token changing redraws the tab');
}

/* ---- Prep ---- */
{
  const kept = { id: 'j1', title: 'Mara', body: 'Elf\n\nTo the party: a fence\nWants: out', person: true };
  const older = { id: 'j2', title: 'Old Tom', body: 'To the party: a friend\nWants: coin' };
  const scene = { id: 'j3', title: 'The Docks', body: 'Where: the docks\nWho: a smuggler' };
  is([isPerson(kept), isPerson(older), isPerson(scene), isPerson({ body: '' })], [true, true, false, false], 'a person is a kept NPC, marked or written as one');
  is(people([scene, kept, older]).map(j => j.title), ['Mara', 'Old Tom'], 'the NPCs, in the journal\'s order');
  ok(read('gaslight/scripts/generators.js').includes("showing === 'npc' ? { person: true }"), 'Keep marks an NPC');
  const prep = read('gaslight/scripts/nsheetprep.js');
  ok(prep.includes("postNote({ charName: 'Narrator'") && prep.includes('openEntry(id)') && prep.includes('rollEvent(sheet, ev)'),
    'Send, an NPC and Roll go the usual ways');
  const shell = read('gaslight/scripts/nsheet.js');
  ok(['encounter', 'rolls', 'party', 'prep', 'rules'].every(k => new RegExp(`\\b${k}[:,]`).test(shell)), 'all five tabs are built');
}

console.log(`${pass} passed, ${fail} failed`);
for (const f of fails) console.log('FAIL: ' + f);
process.exit(fail ? 1 : 0);
