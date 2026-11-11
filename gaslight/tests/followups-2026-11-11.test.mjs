/* Follow-ups, 2026-11-11: small leftovers from B14b, B12, B7 and B17.
 *
 *   node tests/followups-2026-11-11.test.mjs
 *
 * B14b: the hover plate reads the player's note too, by the same rule as the
 * Narrator's; the order on the room document carries the Narrator's note on a
 * claimed token, so the Companion can show it on that player's card.
 * The screens are on the check-by-hand lists in the notes files
 * (docs/notes/B14b-durations-companion.md and the others, "Follow-ups 2026-11-11").
 */

import { plateNoteLines, hasAnyNote } from '../scripts/tokennote.js';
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

/* ---- B14b: the hover plate's notes ---- */
{
  const own = { kind: 'token', charId: 'c1', note: 'marked by the cult', playerNote: 'holding the door' };
  is(plateNoteLines(own, false, ''), ['✎ marked by the cult', '✎ Player: holding the door'], 'the Narrator reads both, theirs first');
  is(plateNoteLines(own, true, 'c1'), ['✎ marked by the cult', '✎ Player: holding the door'], 'a player reads both on their own token');
  is(plateNoteLines(own, true, 'c2'), [], 'and neither on anyone else\'s');
  is(plateNoteLines({ charId: 'c1', playerNote: 'out of arrows' }, true, 'c1'), ['✎ Player: out of arrows'], 'the player\'s note alone');
  is(plateNoteLines({ note: 'trapped: Obs 12' }, false, ''), ['✎ trapped: Obs 12'], 'the Narrator\'s note alone, as before');
  is(plateNoteLines({ note: 'trapped' }, true, ''), [], 'a token nobody owns: nothing for a player');
  is(plateNoteLines({}, false, ''), [], 'no notes, no lines');
  is(plateNoteLines(null, false, ''), [], 'no token, no lines');
  const long = plateNoteLines({ playerNote: 'a '.repeat(70) + 'end' }, false, '');
  ok(long.length <= 2, 'the player\'s note is cut to two lines on the plate');
  ok(hasAnyNote({ playerNote: 'x' }) && hasAnyNote({ note: 'y' }) && !hasAnyNote({ note: '  ' }) && !hasAnyNote(null), 'hasAnyNote sees either note');

  const render = read('gaslight/scripts/render.js');
  ok(render.includes('plateNoteLines(it, asPlayer, PLAYER_CHAR_ID)'), 'the hover plate uses the shared lines');
  ok(render.includes('hasAnyNote(it) && noteReadable('), 'the note dot shows for either note, under the same rule');
}

/* ---- B14b: the Narrator's note on the phone ---- */
{
  const claimed = { id: 't1', kind: 'token', charId: 'c1', playerUid: 'u1', note: '  marked by the cult ' };
  const unclaimed = { id: 't2', kind: 'token', charId: 'c2', note: 'secretly a doppelganger' };
  const brute = { id: 't3', kind: 'token', note: 'the real boss', hpMax: 9 };
  const init = { list: [
    { charId: 'c1', name: 'Iri', val: 15 },
    { charId: 'c2', name: 'Oda', val: 12 },
    { itemId: 't3', name: 'Brute', val: 10 },
  ], turn: 0, round: 1 };
  const items = { c1: claimed, c2: unclaimed };
  const look = {
    char: c => (c.charId ? { id: c.charId, name: c.name, conditions: [] } : null),
    item: c => (c.charId ? items[c.charId] : c.itemId === 't3' ? brute : null),
    hidden: () => false,
  };
  const { encounter } = toEncounter(init, init.list, look);
  is(encounter[0].note, 'marked by the cult', 'a claimed token carries the Narrator\'s note, trimmed');
  is('note' in encounter[1], false, 'a token no player has claimed carries none');
  is('note' in encounter[2], false, 'a monster\'s note never goes');
  const bare = toEncounter(init, init.list, { ...look, item: c => (c.charId === 'c1' ? { playerUid: 'u1' } : null) });
  is('note' in bare.encounter[0], false, 'no note, no field');

  const as = read('scripts/active-sheet.js');
  ok(as.includes("const narNote = isPlayer && c.name === state.char?.name ? String(c.note || '')"), 'the Companion reads the note on its own card only');
  ok(as.includes('Narrator: ${escHtml(narNote)}'), 'and shows it, escaped');
  ok(/const CACHE = 'arc20-v(\d+)'/.test(read('companion/service-worker.js')) &&
     Number(read('companion/service-worker.js').match(/arc20-v(\d+)/)[1]) >= 73, 'the Companion cache is bumped');
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
