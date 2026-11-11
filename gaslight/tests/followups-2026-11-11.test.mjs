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
import { readoutLine, targetReadout, writtenRange, parseBands } from '../scripts/ranges.js';
import { startTargetPick, cancelTargetPick, pickReadout, targetPicking } from '../scripts/targeting.js';
import { state } from '../scripts/state.js';
import { journalMatches } from '../scripts/journalshare.js';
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

/* ---- B12: the live readout while picking ---- */
{
  const band = (term, definition) => ({ term, category: 'Range', definition });
  const bands = parseBands([
    band('Melee', 'Within 5ft'), band('Reach', 'Within 10ft'), band('Short Range', '10-50ft'),
    band('Medium Range', '50-200ft'), band('Long Range', '200-1000ft'),
  ]);
  const rd = targetReadout(35, writtenRange('Short', bands), bands);
  is(readoutLine(rd), [rd.head, rd.note].filter(Boolean).join(' · '), 'one line, the way the tray says it');
  ok(readoutLine(rd).startsWith('35 ft') && readoutLine(rd).includes('In range'), 'distance first, then the verdict');
  is(readoutLine(targetReadout(NaN, null, bands)), 'No distance: the one aiming has no token on this map', 'no aimer: the note alone');
  is(readoutLine(null), '', 'nothing, nothing');

  const tokLayer = (state.layers || []).find(L => L.type === 'token')?.id;
  const orc = { id: 'o', kind: 'token', name: 'Orc', x: 0, y: 0, size: 1, layerId: tokLayer };
  const lamp = { id: 'l', kind: 'lamp', x: 0, y: 0, layerId: tokLayer };
  is(pickReadout(orc), '', 'no pick open: no readout');
  // startTargetPick toasts, which needs a page; the pick is open before that.
  try { startTargetPick(() => {}, () => {}, it => `R ${it.name}`); } catch { /* no document here */ }
  ok(targetPicking(), 'a pick is open');
  is(pickReadout(orc), 'R Orc', "a token under the pointer gets the pick's line");
  is(pickReadout(lamp), '', 'a lamp is not a target, so no line');
  is(pickReadout({ ...orc, narrator: true }), 'R Orc', 'the Narrator sees one on a Narrator-only token');
  state.playerView = true;
  is(pickReadout({ ...orc, narrator: true }), '', 'Player view: no line on what a player cannot pick');
  state.playerView = false;
  cancelTargetPick();
  try { startTargetPick(() => {}, () => {}); } catch { /* as above */ }
  is(pickReadout(orc), '', 'a pick with no readout says nothing');
  try { startTargetPick(() => {}, () => {}, () => { throw new Error('x'); }); } catch { /* as above */ }
  is(pickReadout(orc), '', 'a readout that throws says nothing');
  cancelTargetPick();
  ok(!targetPicking(), 'the pick closes');

  const render = read('gaslight/scripts/render.js');
  ok(render.includes('const aim = pickReadout(it);'), 'the hover plate leads with the readout');
  const tray = read('gaslight/scripts/rolltray.js');
  ok(tray.includes('it => readoutLine(measureTo(it, mine.aim))'), 'the tray hands the pick its measure');
}

/* ---- B7: the journal search reads the thread ---- */
{
  const j = { title: 'The Mill', body: 'Flour and blood.', folder: 'Places' };
  const thread = [{ id: 'a', who: 'Iri', text: 'Who wrote this?', at: 1 }];
  const notes = [{ id: 'n', text: 'ask the miller' }];
  ok(journalMatches(j, ''), 'no query: everything');
  ok(journalMatches(j, 'mill') && journalMatches(j, 'BLOOD') && journalMatches(j, 'places'), 'title, body and folder, any case');
  ok(journalMatches(j, 'miller', { notes }), 'a note');
  ok(journalMatches(j, 'wrote this', { thread }), 'a thread line');
  ok(journalMatches(j, 'iri', { thread }), 'who wrote a line');
  ok(!journalMatches(j, 'wrote this'), 'a line the screen does not show is not searched');
  ok(!journalMatches(j, 'dragon', { notes, thread }), 'no hit, no match');
  ok(journalMatches(j, '  mill  '), 'the query is trimmed');
  ok(!journalMatches({}, 'x', { notes: null, thread: null }), 'nothing to read, no match');
  ok(read('gaslight/scripts/journal.js').includes('thread: threadOn(j) ? threadFor(j) : []'), 'the list searches the lines it shows');
}

/* ---- B17: the creator's and Home's dead CSS ---- */
{
  const gone = {
    'companion/styles/create-char.css': ['.guide-progression', '.guide-prog-', '.extra-equip-', '.review-sub'],
    'companion/styles/home.css': ['.home-char-label', '.home-soon'],
  };
  for (const [file, names] of Object.entries(gone)) {
    const css = read(file);
    ok(css.length > 0, `${file} is there`);
    for (const n of names) ok(!css.includes(n), `${n} is gone from ${file}`);
    is((css.match(/\{/g) || []).length, (css.match(/\}/g) || []).length, `${file} braces balance`);
  }
  const markup = read('companion/create-char.html') + read('scripts/create-char.js') + read('companion/home.html') + read('scripts/home.js');
  ok(!/guide-prog|extra-equip-(row|info|name|notes|cat)|review-sub|home-soon|home-char-label/.test(markup), 'and nothing in the creator or Home uses them');
  ok(read('companion/styles/create-char.css').includes('.review-stats') && read('companion/styles/home.css').includes('.home-char-name'), 'their live neighbours stay');
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
