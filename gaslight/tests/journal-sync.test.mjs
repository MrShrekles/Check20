/* The journal's visibility and its room sync, checked without a browser.
 *
 *   node tests/journal-sync.test.mjs
 *
 * journalshare.js has no DOM and no Firebase, so what a player may read, what
 * goes up to the room and what comes back down are all plain functions here.
 */

import {
  JOURNAL_NARRATOR, JOURNAL_PARTY, visibilityOf, sharedWithParty, entriesFor,
  toggleVisibility, cleanNote, entryPayload, flattenNotes, roomEntry, noteUpdate,
  planJournal, playerMayUpdate, applyUpdate,
} from '../scripts/journalshare.js';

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

/* ---- visibility ---- */

{
  is(visibilityOf({}), JOURNAL_NARRATOR, 'an entry saved before visibility existed is the narrator\'s');
  is(visibilityOf(null), JOURNAL_NARRATOR, 'nothing at all is the narrator\'s, not an error');
  is(visibilityOf({ visibility: 'party' }), JOURNAL_PARTY, 'party when it says party');
  is(visibilityOf({ visibility: 'Party' }), JOURNAL_NARRATOR, 'anything else is the narrator\'s, including a near miss');
  is(visibilityOf({ visibility: 'everyone' }), JOURNAL_NARRATOR, 'an unknown word does not share anything');

  const journal = [
    { id: 'a', title: 'Old secret' },
    { id: 'b', title: 'Handout', visibility: 'party' },
    { id: 'c', title: 'New secret', visibility: 'narrator' },
  ];
  is(entriesFor(journal, true).map(j => j.id), ['b'], 'a player is listed only what the party may read');
  is(entriesFor(journal, false).map(j => j.id), ['a', 'b', 'c'], 'the narrator is listed everything');
  is(entriesFor(undefined, true), [], 'no journal is an empty list for a player');
  ok(entriesFor(journal, false) === journal, 'the narrator\'s list is the journal itself, so edits land on it');

  const j = { id: 'x' };
  is(toggleVisibility(j), JOURNAL_PARTY, 'flipping a missing field shares it');
  ok(sharedWithParty(j), 'and it reads as shared');
  is(toggleVisibility(j), JOURNAL_NARRATOR, 'flipping it again takes it back');
  ok(!sharedWithParty(j), 'and it reads as the narrator\'s');
}

/* ---- what goes up ---- */

/* Firestore refuses `undefined` anywhere in a write, and the failure reads as
   the table going offline. Walk the whole thing. */
const hasUndefined = v => v === undefined
  || (Array.isArray(v) ? v.some(hasUndefined)
    : v && typeof v === 'object' ? Object.values(v).some(hasUndefined) : false);

{
  const p = entryPayload({ id: 'i1', visibility: 'party' }, 0, 'nar');
  ok(!hasUndefined(p), 'a bare entry still writes nothing undefined');
  is(p, { title: '', body: '', folder: '', order: 0, notes: { nar: [] } }, 'a bare entry has every field, concretely');

  const q = entryPayload({
    title: 'The letter', body: 'Burn after reading', folder: 'Act One', open: true, visibility: 'party',
    notes: [{ id: 'n1', who: 'Narrator', text: 'Forged', time: '9:01', extra: 'x' }, { text: 'no id' }],
  }, 3, 'nar');
  ok(!('open' in q) && !('visibility' in q), 'what the narrator has open is not the room\'s business');
  is(Object.keys(q.notes), ['nar'], 'the narrator writes only their own key inside notes');
  is(q.notes.nar[0], { id: 'n1', who: 'Narrator', text: 'Forged', time: '9:01', at: 0 }, 'a note goes up with exactly its five fields');
  ok(!hasUndefined(q), 'and nothing undefined, even for a note with half its fields');
  ok(!('notes' in entryPayload({}, 0, '')), 'with no uid there is no key to file notes under, so none go');

  is(cleanNote({ at: 'later' }).at, 0, 'a time that is not a number sorts as the oldest rather than as NaN');
}

/* ---- notes: nobody clobbers anybody ---- */

{
  const doc = {
    title: 'The letter', body: 'x', order: 0,
    notes: { nar: [{ id: 'n0', text: 'mine' }], ann: [{ id: 'a1', text: 'Ann wrote this' }] },
  };

  const bob = noteUpdate('bob', [{ id: 'b1', who: 'Bob', text: 'I think it is fake', time: '9:02', at: 2 }]);
  is(Object.keys(bob), ['notes.bob'], 'a player\'s note is one field path, their own');
  const after = applyUpdate(doc, bob);
  is(after.notes.ann, doc.notes.ann, 'Ann\'s notes are untouched by Bob\'s write');
  is(after.notes.nar, doc.notes.nar, 'and so are the narrator\'s');
  ok(playerMayUpdate(doc, after, 'bob'), 'Bob writing his own notes passes the rule');

  /* Two players at once: each write names only its own key, so the order they
     land in does not matter and neither loses the other's note. */
  const ann = noteUpdate('ann', [...doc.notes.ann, { id: 'a2', text: 'Same time as Bob' }]);
  const both1 = applyUpdate(applyUpdate(doc, bob), ann);
  const both2 = applyUpdate(applyUpdate(doc, ann), bob);
  is(both1, both2, 'two players writing at once land the same whichever goes first');
  is(both1.notes.ann.length + both1.notes.bob.length, 3, 'and every note survives');

  ok(!playerMayUpdate(doc, applyUpdate(doc, noteUpdate('ann', [])), 'bob'), 'Bob cannot wipe Ann\'s notes');
  ok(!playerMayUpdate(doc, applyUpdate(doc, { title: 'Mine now' }), 'bob'), 'a player cannot retitle the narrator\'s entry');
  ok(!playerMayUpdate(doc, applyUpdate(doc, { 'notes.nar': [] }), 'bob'), 'or touch the narrator\'s notes');
  ok(!playerMayUpdate(doc, applyUpdate(doc, { 'notes.bob': 'text' }), 'bob'), 'their own notes must be a list');
  ok(!playerMayUpdate(doc, applyUpdate(doc, bob), ''), 'nobody signed in may write at all');
  ok(playerMayUpdate(doc, applyUpdate(doc, noteUpdate('ann', [])), 'ann'), 'Ann may clear her own notes');
}

/* ---- what comes down ---- */

{
  const data = {
    title: 'The letter', body: 'x', folder: 'Act One', order: 2,
    notes: {
      nar: [{ id: 'n1', who: 'Narrator', text: 'second', at: 20 }],
      ann: [{ id: 'a1', who: 'Ann', text: 'first', at: 10 }, { id: 'a2', who: 'Ann', text: 'third', at: 30 }],
    },
  };
  const e = roomEntry('i9', data);
  is(e.notes.map(n => n.text), ['first', 'second', 'third'], 'everybody\'s notes read as one list, oldest first');
  is(e.notes.map(n => n.uid), ['ann', 'nar', 'ann'], 'each knowing whose it is');
  ok(e.notes.every(n => n.remote), 'and that it came from the room');
  ok(e.fromRoom && e.visibility === JOURNAL_PARTY, 'a room entry is marked as one, and as the party\'s');
  is([e.title, e.folder, e.order], ['The letter', 'Act One', 2], 'title, folder and order come through');

  const open = { open: true };
  const again = roomEntry('i9', { ...data, title: 'The forged letter' }, open);
  ok(again === open && again.open, 'a card the player has open stays open when the narrator edits it');
  is(again.title, 'The forged letter', 'and shows the edit');

  is(flattenNotes(data.notes, { skipUid: 'nar' }).map(n => n.id), ['a1', 'a2'], 'the narrator\'s own notes can be left out, when they are shown from their own journal');
  is(flattenNotes(null), [], 'an entry nobody has noted is an empty list');
  is(flattenNotes({ x: 'not a list' }), [], 'and a key that is not a list is skipped, not a crash');
  is(roomEntry('i1', {}).folder, undefined, 'an unfiled room entry has no folder, rather than a folder called nothing');
}

/* ---- the narrator's plan ---- */

{
  const uid = 'nar';
  const shared = { id: 'a', title: 'Handout', visibility: 'party', notes: [] };
  const secret = { id: 'b', title: 'Twist' };
  const journal = [secret, shared];

  let plan = planJournal(journal, { uid });
  is(plan.writes.map(w => w.id), ['a'], 'only a party entry is ever written');
  is(plan.deletes, [], 'and an empty room has nothing to take out');
  is(plan.writes[0].payload.order, 0, 'order counts the party\'s entries, so a secret ahead of it leaves no gap a player could count');

  const sent = new Map([['a', plan.writes[0].fp]]);
  plan = planJournal(journal, { uid, sent });
  is(plan.writes, [], 'nothing changed, nothing written');

  shared.body = 'Now with words';
  plan = planJournal(journal, { uid, sent });
  is(plan.writes.map(w => w.id), ['a'], 'an edit is written');

  /* Reconnecting to a room that already has it: compared against the room's
     copy, so a reload costs no writes. Other people's notes on it do not
     count as a difference — they are not the narrator's to write. */
  const remote = new Map([['a', {
    ...entryPayload(shared, 0, uid), by: uid, at: 123,
    notes: { nar: [], ann: [{ id: 'a1', text: 'hi' }] },
  }]]);
  plan = planJournal(journal, { uid, remote });
  is(plan.writes, [], 'a room already up to date costs nothing on reconnect, whatever players have noted');

  // Taken back.
  shared.visibility = JOURNAL_NARRATOR;
  plan = planJournal(journal, { uid, remote });
  is(plan.deletes, ['a'], 'turning an entry back to the narrator takes it out of the room');
  is(plan.writes, [], 'and writes nothing in its place');
  shared.visibility = JOURNAL_PARTY;

  // Deleted here.
  plan = planJournal([secret], { uid, remote, gone: new Set(['a']) });
  is(plan.deletes, ['a'], 'an entry deleted here comes out of the room');
  plan = planJournal([secret], { uid, sent: new Map([['a', 'x']]) });
  is(plan.deletes, ['a'], 'so does one sent this session and since deleted');

  // Not ours.
  const stranger = new Map([['zz', { title: 'From another table', notes: { ann: [{ text: 'keep me' }] } }]]);
  plan = planJournal(journal, { uid, remote: stranger });
  ok(!plan.deletes.includes('zz'), 'a room entry this table has never had is left alone, players\' notes and all');

  ok(plan.writes.every(w => !hasUndefined(w.payload)), 'no planned write carries undefined');
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
