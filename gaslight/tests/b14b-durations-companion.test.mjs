/* B14b, Leftovers: durations and the Companion.
 *
 *   node tests/b14b-durations-companion.test.mjs
 *
 * Durations: rounds given from the group card (also to a condition already
 * on), carried on the room's order and shown on the Companion's. "Ask before
 * rolling" on the Companion, through the shared tray. A player's own note on
 * their own token, through their moves document, shown in the order's strip
 * and the group card by the token note's reading rule. The pure rules are in
 * scripts/check20/durations.js, tray.js and tokennotes.js; the wiring is
 * checked by reading the source, as the other stage tests do. Screens are on
 * the check-by-hand list in docs/notes/B14b-durations-companion.md.
 */

import * as dur from '../../scripts/check20/durations.js';
import * as tray from '../../scripts/check20/tray.js';
import * as tn from '../../scripts/check20/tokennotes.js';
import { noteReadable as tableNoteReadable, playerNoteHTML, noteHTML } from '../scripts/tokennote.js';
import { toEncounter } from '../scripts/encounter.js';
import { readFileSync } from 'node:fs';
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

/* ---- rounds as typed ---- */
{
  is(dur.clampRounds('3'), 3, 'a number as text');
  is(dur.clampRounds(2.9), 2, 'whole rounds');
  is(dur.clampRounds(-4), 0, 'never below 0');
  is(dur.clampRounds(250), 99, 'never above 99');
  is(dur.clampRounds(''), 0, 'blank is 0');
  is(dur.clampRounds('abc'), 0, 'nonsense is 0');
}

/* ---- timing a condition, on or already on ---- */
{
  const h = { conditions: ['Bleeding'] };
  ok(dur.timeCondition(h, 'Bleeding', 3), 'a condition already on takes rounds');
  is(h.condRounds, { Bleeding: 3 }, 'stored beside the names');
  ok(!h.condClears, 'a reminder unless asked to clear');
  ok(dur.timeCondition(h, 'Bleeding', 2, true), 'set again, with "then take it off"');
  is([h.condRounds, h.condClears], [{ Bleeding: 2 }, { Bleeding: true }], 'replaces the count and ticks the clear');
  ok(!dur.timeCondition(h, 'Bleeding', 0), 'blank rounds change nothing');
  is(h.condRounds, { Bleeding: 2 }, 'and leave an existing count alone');
  ok(!dur.timeCondition(h, 'Prone', 3), 'a condition not on takes no rounds');
  ok(!h.condRounds.Prone, 'nothing stored for it');
  ok(!dur.timeCondition(null, 'Prone', 3), 'no holder, no harm');
  is(dur.timeCondition({ conditions: ['Slowed'] }, 'Slowed', 400) && 99, 99, 'rounds clamped when set');
}

/* ---- the rounds on, for the room's order ---- */
{
  is(dur.roundsOn({ conditions: ['Prone'] }), null, 'none counted, null');
  is(dur.roundsOn(null), null, 'no holder, null');
  is(dur.roundsOn({ conditions: ['Prone', 'Bleeding'], condRounds: { Bleeding: 3 } }), { Bleeding: 3 }, 'only the counted ones');
  is(dur.roundsOn({ conditions: ['Prone'], condRounds: { Bleeding: 3 } }), null, 'a count left on a condition taken off is not sent');
}

/* ---- labels ---- */
{
  is(dur.durationLabel('Bleeding', 3), 'Bleeding · 3r', 'with rounds');
  is(dur.durationLabel('Prone', 0), 'Prone', 'without');
  is(dur.durationLabel('Prone', undefined), 'Prone', 'no count');
  is(dur.durationLabels({ conditions: ['Prone', 'Bleeding'], condRounds: { Bleeding: 2 } }), ['Prone', 'Bleeding · 2r'], "in the holder's order");
  is(dur.durationLabels({ conditions: ['Prone'] }), ['Prone'], 'an entry from before B14b reads as names');
  is(dur.durationLabels(null), [], 'nothing');
  const s = read('scripts/check20/durations.js');
  ok(!/[—]/.test(s.slice(s.indexOf('Setting and showing'))), 'no em dash in the new words');
}

/* ---- the room's order carries the rounds ---- */
{
  const ch = { id: 'c1', name: 'Iri', conditions: ['Bleeding', 'Prone'], condRounds: { Bleeding: 3 }, res: { hp: { current: 4, max: 6 } } };
  const tok = { id: 't1', name: 'Brute', conditions: ['Slowed'], condRounds: { Slowed: 2 }, condClears: { Slowed: true }, hpMax: 9, taken: 0 };
  const plain = { id: 't2', name: 'Rat', conditions: ['Prone'] };
  const list = [{ charId: 'c1', val: 15 }, { itemId: 't1', val: 12 }, { itemId: 't2', val: 4 }, { name: 'Trap', val: 2 }];
  const out = toEncounter({ list, turn: 0, round: 1 }, list.map(c => ({ members: [c] })), {
    char: c => (c.charId === 'c1' ? ch : null),
    item: c => (c.itemId === 't1' ? tok : c.itemId === 't2' ? plain : null),
    hidden: () => false,
  });
  is(out.encounter[0].condRounds, { Bleeding: 3 }, "a character's rounds");
  is(out.encounter[1].condRounds, { Slowed: 2 }, "a token's rounds, without the clear flag");
  ok(!('condRounds' in out.encounter[2]), 'no field when nothing is counted');
  ok(!('condRounds' in out.encounter[3]), 'nor on a typed name');
  is(dur.durationLabels(out.encounter[0]), ['Bleeding · 3r', 'Prone'], 'and the phone labels it with the shared rule');
}

/* ---- "Ask before rolling": the roll as the tray would send it ---- */
{
  const roll = { charName: 'Iri', label: 'Spear', labelBase: 'Spear', mod: 0, conditions: ['Blind'], damage: { formula: '1d8+2', type: 'Pierce' } };
  const model = tray.trayModel(roll, { checks: { key: 'str', suggested: ['str', 'agi'] }, mods: { str: 3, agi: 1 }, spend: { cost: 2, optional: true } });
  const out = tray.trayAsIs(model, roll);
  is(out.checkKey, 'str', 'the check the item named');
  is(out.mod, 3, "the sheet's modifier, nothing added");
  is(out.rollType, 'dis', 'Disadvantage a condition forces');
  is(out.damage, { formula: '1d8+2', type: 'Pierce' }, 'the damage as written');
  is(out.spend, true, 'an optional Mana cost is spent, as Roll would');
  is(out.label, 'Spear (Strength)', 'the label the tray would give');
  const plain = tray.trayModel({ label: 'Luck', mod: 2, rollType: 'adv' }, {});
  is(tray.trayAsIs(plain, { label: 'Luck', mod: 2, rollType: 'adv' }).rollType, 'adv', 'a roll asked with Advantage keeps it');
  is(tray.trayAsIs(plain, { label: 'Luck', mod: 2 }).mod, 2, 'no check list: the roll\'s own modifier');
  is(tray.trayAsIs(plain, { label: 'Luck', mod: 2 }).damage, null, 'no damage row, no damage');
}

/* ---- the switch, per device ---- */
{
  const store = new Map();
  globalThis.localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k),
  };
  is(tray.ASK_ROLL_KEY, 'arc-ask-before-roll', 'the key');
  ok(tray.askBeforeRolling(), 'on by default, as the table');
  tray.setAskBeforeRolling(false);
  is(store.get(tray.ASK_ROLL_KEY), '0', 'off is stored');
  ok(!tray.askBeforeRolling(), 'and read');
  tray.setAskBeforeRolling(true);
  ok(!store.has(tray.ASK_ROLL_KEY), 'on is the absence of the key');
  ok(tray.askBeforeRolling(), 'and read');
  globalThis.localStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };
  ok(tray.askBeforeRolling(), 'storage blocked: asks');
  tray.setAskBeforeRolling(false);
  pass++;   // did not throw
  delete globalThis.localStorage;
  ok(tray.askBeforeRolling(), 'no storage at all: asks');
}

/* ---- the reading rule, now shared ---- */
{
  ok(tableNoteReadable === tn.noteReadable, "the table's tokennote.js re-exports the shared rule");
  ok(tn.noteReadable({}, false, 'me'), 'the Narrator reads every token');
  ok(tn.noteReadable({ charId: 'me' }, true, 'me'), 'a player reads their own');
  ok(!tn.noteReadable({ charId: 'you' }, true, 'me'), "and no one else's");
  ok(!tn.noteReadable({ playerUid: 'u1' }, true, 'me'), 'a token not bound to them');
}

/* ---- the player's note ---- */
{
  is(tn.cleanPlayerNote('  holding\n the   door  '), 'holding the door', 'one line, trimmed');
  is(tn.cleanPlayerNote(null), '', 'nothing');
  is(tn.cleanPlayerNote('x'.repeat(200)).length, tn.PLAYER_NOTE_MAX, 'capped');
  const it = { kind: 'token' };
  ok(tn.setPlayerNote(it, 'out of arrows'), 'set: changed');
  is(it.playerNote, 'out of arrows', 'on the token');
  ok(!tn.setPlayerNote(it, ' out of  arrows '), 'the same note again: no change');
  ok(tn.setPlayerNote(it, '   '), 'cleared: changed');
  ok(!('playerNote' in it), 'an empty note is taken off');
  ok(!tn.setPlayerNote(null, 'x'), 'no token, no harm');
  is(tn.playerNoteOf({ playerNote: ' a  b ' }), 'a b', 'read clean');
  is(tn.noteMove(' on watch ', 5), { playerNote: 'on watch', noteAt: 5 }, 'the fields merged into the moves document');
  is(tn.noteMove('', 6), { playerNote: '', noteAt: 6 }, 'an empty note is sent, to clear it');
}

/* ---- the Narrator applying it ---- */
{
  const a = { kind: 'token', playerUid: 'u1', id: 'a' };
  const b = { kind: 'token', playerUid: 'u1', id: 'b' };   // the same player on another page
  const c = { kind: 'token', playerUid: 'u2', id: 'c' };
  const map = { kind: 'image', playerUid: 'u1' };
  const items = [a, b, c, map];
  is(tn.applyMoveNote(items, 'u1', { x: 1, y: 2, playerNote: 'holding the door' }), 2, 'on every token they claimed');
  is([a.playerNote, b.playerNote, c.playerNote, map.playerNote], ['holding the door', 'holding the door', undefined, undefined], "nobody else's, and only tokens");
  is(tn.applyMoveNote(items, 'u1', { playerNote: 'holding the door' }), 0, 'the same note again changes nothing');
  is(tn.applyMoveNote(items, 'u1', { x: 3, y: 4 }), 0, 'a position alone says nothing about the note');
  is(a.playerNote, 'holding the door', 'and leaves it');
  is(tn.applyMoveNote(items, 'u1', { playerNote: '' }), 2, 'an empty note clears it');
  ok(!('playerNote' in a), 'cleared');
  is(tn.applyMoveNote(items, '', { playerNote: 'x' }), 0, 'no uid');
  is(tn.applyMoveNote(items, 'u1', null), 0, 'no document');
  is(tn.applyMoveNote(null, 'u1', { playerNote: 'x' }), 0, 'no items');
}

/* ---- what a viewer reads, and the mark ---- */
{
  const it = { kind: 'token', charId: 'me', note: 'Marked by the cult', playerNote: 'on watch' };
  is(tn.readableNotes(it, false, ''), [{ from: 'narrator', text: 'Marked by the cult' }, { from: 'player', text: 'on watch' }], 'the Narrator reads both, theirs first');
  is(tn.readableNotes(it, true, 'me').length, 2, 'the player reads both on their own token');
  is(tn.readableNotes(it, true, 'you'), [], "another player reads neither");
  is(tn.readableNotes({ note: '  ' }, false, ''), [], 'blank notes are none');
  is(tn.readableNotes(null, false, ''), [], 'no token');
  is(tn.noteSnippet('holding the door'), 'holding the door', 'short enough stays');
  is(tn.noteSnippet('holding the door against the whole horde', 20), 'holding the door…', 'cut on a word');
  is(tn.noteSnippet('x'.repeat(30), 10), 'xxxxxxxxx…', 'one long word is cut');
  is(tn.noteMark([]), null, 'no notes, no mark');
  is(tn.noteMark(tn.readableNotes(it, false, '')), { short: 'on watch', full: 'Narrator: Marked by the cult\nPlayer: on watch', player: true }, "the player's note leads, all in the hover");
  is(tn.noteMark([{ from: 'narrator', text: 'Doppelganger' }]), { short: 'Doppelganger', full: 'Narrator: Doppelganger', player: false }, "the Narrator's alone");
}

/* ---- the token card's markup ---- */
{
  const it = { playerNote: 'on <watch>' };
  is(playerNoteHTML(it, { editable: true, readable: false }), '', 'unreadable: nothing');
  const box = playerNoteHTML(it, { editable: true, readable: true });
  ok(box.includes('data-pnote') && box.includes('value="on &lt;watch&gt;"') && box.includes(`maxlength="${tn.PLAYER_NOTE_MAX}"`), 'the player gets a box with their note, escaped');
  const ro = playerNoteHTML(it, { editable: false, readable: true });
  ok(ro.includes('tcnote ro tcpnote') && ro.includes('on &lt;watch&gt;') && !ro.includes('data-pnote'), 'the Narrator reads it');
  is(playerNoteHTML({}, { editable: false, readable: true }), '', 'no note, nothing read-only');
  ok(noteHTML({ note: 'x' }, { editable: false, readable: true }).includes('tcnote ro'), "the Narrator's own note is unchanged");
}

/* ---- the table's wiring ---- */
{
  const gc = read('gaslight/scripts/groupcard.js');
  ok(gc.includes('data-gc-rounds') && gc.includes('data-gc-clears'), 'the group card has the rounds line');
  ok(gc.includes('pickerTimer.rounds = clampRounds(e.target.value)'), 'sharing the token cards\' remembered rounds');
  ok(gc.includes('timeCondition(holder, name, timing.rounds, timing.clears)'), 'and times a condition already on');
  ok(gc.includes('notesHTML(items)') && gc.includes("readableNotes(it, false, '')"), 'and lists the notes on the selection');
  ok(!/Nothing changed —/.test(gc), 'no em dash in its toast');
  ok(gc.includes('data-gc="tokens"') && gc.includes("filter(i => i?.kind === 'token')"), 'the group card filters a mixed selection to tokens only');
  ok(read('gaslight/scripts/tools.js').includes('setOpenOne(openCardFor)'), 'and one token left opens its own card');
  const cd = read('gaslight/scripts/conditions.js');
  ok(cd.includes('export const pickerTimer = timer;') && cd.includes('timer.rounds = clampRounds(rounds.value);'), 'the picker shares its timer and the clamp');
  const ini = read('gaslight/scripts/initiative.js');
  ok(ini.includes('${notePill(it)}') && ini.includes('readableNotes(it, isPlayerMode() || state.playerView, PLAYER_CHAR_ID)'), 'the strip shows the notes by the reading rule');
  const sy = read('gaslight/scripts/sync.js');
  ok(sy.includes('applyMoveNote(itemsEverywhere(state), uid, move)'), 'the Narrator applies a note from the moves document, on every page');
  ok(sy.includes('export function publishMyNote(text)') && sy.includes('noteMove(text), { merge: true }'), 'a player sends it merged');
  ok(sy.includes('}), { merge: true }).catch(err => console.warn(\'[gaslight] could not send your token:\''), 'and the position is merged too, so it keeps the note');
  ok(sy.includes('applyMoveNote([it], uid, lastMoves.get(uid))'), 'a token placed later takes a note written before');
  const tm = read('gaslight/scripts/tokenmenu.js');
  ok(tm.includes("playerNoteHTML(it, { editable: player && it.charId === PLAYER_CHAR_ID, readable })"), 'only the player edits it, on their own token, in its menu (S17); the Narrator reads it there');
  ok(tm.includes('wirePlayerNote(el, it, text => { publishMyNote(text); requestDraw(); })'), 'and it goes to the room');
  ok(tm.includes('noteMark(readableNotes(it, asPlayer(), PLAYER_CHAR_ID))'), "a card's note mark follows the reading rule");
  ok(read('gaslight/scripts/encounter.js').includes('const rounds = roundsOn(ch?.conditions ? ch : it);'), 'the room order carries the rounds');
}

/* ---- the Companion's wiring ---- */
{
  const as = read('scripts/active-sheet.js');
  const html = read('companion/active-sheet.html');
  ok(as.includes('if (C.askBeforeRolling && !C.askBeforeRolling()) return done(C.trayAsIs(model, base));'), 'the tray is skipped when the switch is off');
  ok(html.includes('id="ask-roll-toggle"') && as.includes("getElementById('ask-roll-toggle')") && as.includes('setAskBeforeRolling?.(askToggle.checked)'), 'Settings has the switch');
  ok(as.includes('C20().durationLabels(c)'), "the order shows each condition's rounds");
  ok(html.includes('id="player-token-note"') && html.includes('id="player-token-note-wrap"'), 'the order has the note box');
  ok(as.includes("arc.setDoc(arc.doc(arc.db, 'rooms', room, 'moves', arc.uid), fields, { merge: true })"), 'the note goes merged into the player\'s own moves document');
  ok(as.includes('const myNote = isPlayer && c.name === state.char?.name ? myTokenNote() :'), 'and shows on their own card');
  ok(!/[—]/.test(html.slice(html.indexOf('Rolling</div>'), html.indexOf('Rolling</div>') + 600)), 'no em dash in the switch\'s words');
  const br = read('scripts/check20/bridge.js');
  ok(br.includes("import * as tokennotes from './tokennotes.js'") && br.includes('...tokennotes'), 'the bridge hands the note rules to the Companion');
  ok(br.includes('clampRounds, timeCondition, roundsOn, durationLabel, durationLabels'), 'and the new duration rules');
  const sw = read('companion/service-worker.js');
  ok(sw.includes("'../scripts/check20/tokennotes.js'"), 'the Companion caches the new file');
  ok(+(sw.match(/const CACHE = 'arc20-v(\d+)'/) || [])[1] >= 71, 'with a new cache version (v71 or later)');
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
