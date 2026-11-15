/* B6, Journal Share and Show: who may read an entry, how old entries load,
 * what goes up to the room, and when a Show pops up.
 *
 *   node tests/b6-journal-share.test.mjs
 *
 * The visibility rule is scripts/check20/journalvis.js, shared with the
 * Companion; journalshare.js is this app's room copy. Neither reaches a DOM
 * or Firebase, so who sees what is checked here as plain functions.
 */

import { readFileSync } from 'node:fs';
import {
  JOURNAL_NARRATOR, JOURNAL_PARTY, PLAYER_PREFIX, isUid, forPlayer, playerOf,
  cleanVisibility, visibilityOf, sharedWithParty, isShared, canSee, entriesFor,
  migrateEntry, migrateJournal, setShare, toggleShown, audienceLabel, showLine,
  roomQueryValues, stampMs, showDue, SHOW_FRESH_MS, pipInitials,
} from '../../scripts/check20/journalvis.js';
import {
  entryPayload, roomEntry, planJournal, sharedOrders, playerMayUpdate, applyUpdate,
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

const NARRATOR = { narrator: true, uid: 'nar' };
const ANN = { narrator: false, uid: 'ann' };
const BOB = { narrator: false, uid: 'bob' };
const PLAYER_VIEW = { narrator: false, uid: '' };

/* ---- the three values ---- */

{
  is(PLAYER_PREFIX, 'player:', 'a player\'s visibility is player: and their uid');
  is(forPlayer('ann'), 'player:ann', 'forPlayer builds it');
  is(forPlayer(''), '', 'no uid, no visibility');
  is(forPlayer('a/b'), '', 'a slash is not in a uid');
  is(playerOf('player:ann'), 'ann', 'playerOf reads the uid back');
  is(playerOf('party'), '', 'the party is not a player');
  is(playerOf('player:'), '', 'player: with nobody after it names nobody');
  ok(isUid('Xy9_-k2'), 'a Firebase-looking uid is a uid');
  ok(!isUid('a b') && !isUid('') && !isUid(7) && !isUid('x'.repeat(129)), 'spaces, empty, numbers and 129 characters are not');

  is(cleanVisibility(undefined), JOURNAL_NARRATOR, 'no field is the Narrator\'s');
  is(cleanVisibility('narrator'), JOURNAL_NARRATOR, 'narrator stays narrator');
  is(cleanVisibility('party'), JOURNAL_PARTY, 'party stays party');
  is(cleanVisibility('player:ann'), 'player:ann', 'a player stays that player');
  is(cleanVisibility('Party'), JOURNAL_NARRATOR, 'a near miss is the Narrator\'s, not the party\'s');
  is(cleanVisibility('everyone'), JOURNAL_NARRATOR, 'an unknown word shares nothing');
  is(cleanVisibility('player:'), JOURNAL_NARRATOR, 'a player with no uid is the Narrator\'s');
  is(cleanVisibility('player:a/b'), JOURNAL_NARRATOR, 'a broken uid is the Narrator\'s');
  is(cleanVisibility({ party: true }), JOURNAL_NARRATOR, 'an object is the Narrator\'s');
  is(visibilityOf(null), JOURNAL_NARRATOR, 'nothing at all is the Narrator\'s, not an error');

  ok(isShared({ visibility: 'party' }) && isShared({ visibility: 'player:ann' }), 'party and one player are both shared');
  ok(!isShared({}) && !isShared({ visibility: 'narrator' }), 'the Narrator\'s is not');
  ok(!sharedWithParty({ visibility: 'player:ann' }), 'one player\'s is not the party\'s');
}

/* ---- who sees what ---- */

{
  const journal = [
    { id: 'old', title: 'Saved last month' },                 // no field
    { id: 'sec', visibility: 'narrator' },
    { id: 'par', visibility: 'party' },
    { id: 'ann', visibility: 'player:ann' },
    { id: 'bob', visibility: 'player:bob' },
    { id: 'bad', visibility: 'player:' },
  ];
  const ids = v => entriesFor(journal, v).map(j => j.id);

  is(ids(NARRATOR), ['old', 'sec', 'par', 'ann', 'bob', 'bad'], 'the Narrator sees everything');
  ok(entriesFor(journal, NARRATOR) === journal, 'and the Narrator\'s list is the journal itself, so edits land on it');
  is(ids(ANN), ['par', 'ann'], 'Ann sees the party\'s and hers');
  is(ids(BOB), ['par', 'bob'], 'Bob sees the party\'s and his, not Ann\'s');
  is(ids(PLAYER_VIEW), ['par'], 'Player view is nobody in particular: the party\'s only');
  is(ids({}), ['par'], 'a viewer with nothing said is a player with no uid');
  is(ids(undefined), ['par'], 'and so is no viewer at all');
  is(ids(true), ['par'], 'the old boolean form: true is a player');
  is(ids(false), ['old', 'sec', 'par', 'ann', 'bob', 'bad'], 'false is the Narrator');
  is(entriesFor(undefined, ANN), [], 'no journal is an empty list');

  ok(canSee({ visibility: 'player:ann' }, { narrator: true }), 'the Narrator reads one player\'s entry');
  ok(!canSee({ visibility: 'player:ann' }, { narrator: false, uid: 'Ann' }), 'uids match exactly, case and all');
  ok(!canSee({ visibility: 'player:' }, { narrator: false, uid: '' }), 'an empty uid never matches an empty player');
  ok(!canSee({ visibility: 'narrator' }, ANN), 'a player never reads the Narrator\'s');
}

/* ---- old entries load ---- */

{
  const before = [
    { id: 'a', title: 'Pre-visibility' },
    { id: 'b', visibility: 'party' },
    { id: 'c', visibility: 'narrator', notes: [] },
    { id: 'd', visibility: 'Party' },
    { id: 'e', visibility: 'party', shareTo: 'nonsense' },
    { id: 'f', visibility: 'narrator', shareName: 'Left over' },
  ];
  migrateJournal(before);
  is(before.map(j => j.visibility), ['narrator', 'party', 'narrator', 'narrator', 'party', 'narrator'],
    'every pre-batch-6 entry ends on one of the three, missing written out as narrator');
  ok(!('shareTo' in before[4]), 'a shareTo that is not an audience is dropped');
  ok(!('shareName' in before[5]), 'a player name with no player is dropped');
  is(before[2].notes, [], 'nothing else on the entry is touched');

  const once = JSON.stringify(before);
  migrateJournal(before);
  is(JSON.stringify(before), once, 'running it again changes nothing');

  const kept = migrateEntry({ visibility: 'narrator', shareTo: 'player:ann', shareName: 'Ann' });
  is([kept.visibility, kept.shareTo, kept.shareName], ['narrator', 'player:ann', 'Ann'], 'a hidden entry remembers who it was shared with');
  is(migrateEntry(null), null, 'nothing is passed back as nothing');
  is(migrateJournal(undefined), undefined, 'and no journal is not a crash');
}

/* ---- the Share control and the toggle ---- */

{
  const j = { id: 'x' };
  is(setShare(j, 'player:ann', 'Ann'), 'player:ann', 'Share to one player');
  is([j.shareTo, j.shareName, audienceLabel(j)], ['player:ann', 'Ann', 'Ann'], 'remembered, named, and labelled by name');
  is(toggleShown(j), JOURNAL_NARRATOR, 'the toggle hides it');
  is(audienceLabel(j), 'Narrator', 'labelled as the Narrator\'s while hidden');
  is(toggleShown(j), 'player:ann', 'and shows it to Ann again, not to the party');
  is(setShare(j, 'party'), 'party', 'Share to the party');
  ok(!('shareName' in j), 'a player\'s name is not kept on a party entry');
  is(audienceLabel(j), 'Party', 'labelled Party');
  is(setShare(j, 'narrator'), 'narrator', 'Share to Narrator only');
  is(j.shareTo, 'party', 'which keeps the last audience for the toggle');
  is(toggleShown(j), 'party', 'so the toggle brings back the party');
  is(setShare(j, 'player:'), 'narrator', 'a broken choice shares nothing');
  is(toggleShown({}), JOURNAL_PARTY, 'a never-shared entry toggles to the party');
  is(audienceLabel({ visibility: 'player:ann' }), 'One player', 'a player entry with no name still says something');
}

/* ---- Show: the chat line ---- */

{
  is(showLine({ title: 'The letter', visibility: 'party' }), 'Shown to the party: The letter', 'a party Show names the entry');
  const line = showLine({ title: 'Your secret', visibility: 'player:ann', shareName: 'Ann' });
  is(line, 'Shown to Ann: a journal entry', 'a one-player Show names the player');
  ok(!line.includes('secret'), 'and not the title, which the whole room would read');
  is(showLine({ visibility: 'party' }), 'Shown to the party: a journal entry', 'an untitled entry still reads');
  is(showLine({ title: 'Hidden' }), '', 'a Narrator entry has nobody to show it to');
  ok(!/—/.test(line), 'no em dash in the line');
}

/* ---- Show: when it pops up ---- */

{
  const now = 1_000_000;
  const data = { title: 'T', shownAt: now - 1000 };
  is(showDue('e1', data, { first: true, now }), { key: `e1:${now - 1000}`, pop: false }, 'never on the first snapshot');
  is(showDue('e1', data, { now }), { key: `e1:${now - 1000}`, pop: true }, 'a fresh Show pops up');
  is(showDue('e1', data, { seen: `e1:${now - 1000}`, now }).pop, false, 'once: the same Show twice does not');
  is(showDue('e1', { shownAt: now - SHOW_FRESH_MS - 1 }, { now }).pop, false, 'a stale Show does not');
  is(showDue('e1', {}, { seen: 'e1:5', now }), { key: 'e1:5', pop: false }, 'no stamp, nothing, and the last key is kept');
  is(showDue('e1', { shownAt: null }, { now }).pop, false, 'a pending server stamp is nothing yet');
  is(showDue('e1', { shownAt: { toMillis: () => now - 10 } }, { now }).pop, true, 'a Firestore timestamp reads');
  is(stampMs(undefined), 0, 'no stamp is zero');
  is(stampMs('soon'), 0, 'a word is zero');
}

/* ---- the room: what goes up and what comes down ---- */

{
  is(roomQueryValues('ann'), ['party', 'player:ann'], 'a player asks the room for the party\'s and theirs');
  is(roomQueryValues(''), ['party'], 'with no uid, the party\'s only');

  const p = entryPayload({ title: 'For Ann', visibility: 'player:ann', shareName: 'Ann', shareTo: 'player:ann' }, 0, 'nar');
  is(p.visibility, 'player:ann', 'a player entry goes up with its visibility');
  ok(!('shareName' in p) && !('shareTo' in p), 'the control\'s memory stays at the table');

  const legacy = roomEntry('r1', { title: 'Old room doc' });
  is(legacy.visibility, 'party', 'a room document from before batch 6 reads as the party\'s');
  is(roomEntry('r2', { visibility: 'player:ann' }).visibility, 'player:ann', 'one player\'s reads as theirs');
  is(roomEntry('r3', { visibility: 'narrator' }).visibility, 'party', 'a stray narrator value cannot hide a doc the player already holds');

  const uid = 'nar';
  const e = [
    { id: 's', title: 'Secret' },
    { id: 'p1', visibility: 'party' },
    { id: 'a1', visibility: 'player:ann' },
    { id: 'b1', visibility: 'player:bob' },
    { id: 'a2', visibility: 'player:ann' },
    { id: 'p2', visibility: 'party' },
  ];
  let plan = planJournal(e, { uid });
  is(plan.writes.map(w => w.id), ['p1', 'a1', 'b1', 'a2', 'p2'], 'every shared entry is written, the secret is not');
  is(plan.writes.map(w => w.payload.visibility), ['party', 'player:ann', 'player:bob', 'player:ann', 'party'], 'each with who may read it');

  is(sharedOrders(e.filter(isShared)), [0, 0.001, 0.001, 0.002, 1], 'party entries count 0, 1; a player\'s sit just after the party entry before them');
  is(sharedOrders([{ visibility: 'player:ann' }, { visibility: 'party' }]), [-0.999, 0], 'one before any party entry sorts first');
  const annList = plan.writes.filter(w => canSee(w.payload, ANN)).sort((x, y) => x.payload.order - y.payload.order).map(w => w.id);
  is(annList, ['p1', 'a1', 'a2', 'p2'], 'Ann\'s list reads in the Narrator\'s order');
  const bobOrders = plan.writes.filter(w => canSee(w.payload, BOB)).map(w => w.payload.order);
  is(bobOrders, [0, 0.001, 1], 'and Bob\'s numbers carry no trace of Ann\'s two');

  // Up to date, then the audience changes.
  const remote = new Map(plan.writes.map(w => [w.id, w.payload]));
  is(planJournal(e, { uid, remote }).writes, [], 'a room already up to date costs nothing');
  setShare(e[2], 'player:bob', 'Bob');
  plan = planJournal(e, { uid, remote });
  is(plan.writes.map(w => w.id), ['a1', 'b1', 'a2'], 'moving an entry to Bob writes it, and renumbers the player entries after it');
  is(plan.writes[0].payload.visibility, 'player:bob', 'now Bob\'s');
  toggleShown(e[3]);
  plan = planJournal(e, { uid, remote });
  is(plan.deletes, ['b1'], 'hiding one player\'s entry takes it out of the room');

  // An old room doc with no visibility is rewritten on the Narrator's first publish.
  const old = new Map([['p1', { title: '', body: '', folder: '', order: 0, notes: { nar: [] } }]]);
  plan = planJournal([{ id: 'p1', visibility: 'party', notes: [] }], { uid, remote: old });
  is(plan.writes.map(w => w.id), ['p1'], 'a room doc from before batch 6 gets its visibility written');
}

/* ---- what a player may write back ---- */

{
  const doc = { title: 'For Ann', visibility: 'player:ann', shownAt: 5, notes: {} };
  ok(playerMayUpdate(doc, applyUpdate(doc, { 'notes.ann': [] }), 'ann'), 'Ann may write her notes on her entry');
  ok(!playerMayUpdate(doc, applyUpdate(doc, { visibility: 'party' }), 'ann'), 'Ann may not share it on');
  ok(!playerMayUpdate(doc, applyUpdate(doc, { visibility: 'player:bob' }), 'ann'), 'or hand it to Bob');
  ok(!playerMayUpdate(doc, applyUpdate(doc, { shownAt: 9 }), 'ann'), 'or Show it to herself again');
}

/* ---- the journal's buttons ---- */

{
  const src = readFileSync(new URL('../scripts/journal.js', import.meta.url), 'utf8');
  ok(!/sendButton|data-a="hand"|Hand out/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'journal entries no longer have Send to chat');
  ok(/data-a="show"/.test(src) && /data-f="share"/.test(src), 'they have Share and Show');
  ok(!/Show everyone/.test(src), 'the old Show everyone button is gone');
  ok(/'Share all'/.test(src) && /'Share none'/.test(src) && /'jpip', pipInitials\(p\.name\)/.test(src), 'Share is buttons: Share all, a pip per player, Share none');
  ok(!/<select data-f="share"/.test(src), 'and no longer a drop-down');
  is(pipInitials('Norman Mitchell'), 'NM', 'a pip shows first and last initials');
  is(pipInitials('Ash'), 'AS', 'one name, its first two letters');
  is(pipInitials('  '), '?', 'no name, a question mark');
  is(pipInitials('mary ann de la cruz'), 'MC', 'many words, the first and the last');
  ok(/postNote\(\{ charName: 'Narrator', label: 'Journal', text: showLine\(j\) \}\)/.test(src), 'Show leaves the one line from showLine');

  const vis = readFileSync(new URL('../../scripts/check20/journalvis.js', import.meta.url), 'utf8');
  ok(!/^\s*import\s/m.test(vis), 'journalvis.js imports nothing, so the Companion can load it on its own');
  ok(!/—/.test(vis), 'and has no em dash');
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
