/* The journal's visibility and its room sync, checked without a browser.
 *
 *   node tests/journal-sync.test.mjs
 *
 * journalshare.js has no DOM and no Firebase, so what a player may read, what
 * goes up to the room and what comes back down are all plain functions here.
 */

import {
  JOURNAL_NARRATOR, JOURNAL_PARTY, visibilityOf, sharedWithParty, entriesFor,
  toggleVisibility,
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

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
