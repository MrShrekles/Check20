/* Fix: walls that did not always hold a player's token, and a player's token
 * that ended up in two places when the Narrator and the player both moved it.
 *
 *   node tests/fix-movement-sync.test.mjs
 *
 * movesync.js reads nothing but its arguments. The wall cases build the
 * `light` object a scene carries, the same way b3-arrival.test.mjs does.
 */

import {
  moveStamp, newerMove, ownToken, bindOwn, takesMove,
  stampNarratorMoves, rememberAt, settleOwn,
} from '../scripts/movesync.js';
import { moveVerdict, playerDropCell } from '../scripts/arrival.js';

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

const C = (cx, cy) => ({ cx, cy });

/* Two rooms side by side: room 1 is x 0..2, room 2 is x 3..5, both y 0..2.
   One door on the edge between (2,1) and (3,1), keyed by its west cell. */
function twoRooms(doorOpen) {
  const cells = {};
  for (let x = 0; x <= 5; x++) for (let y = 0; y <= 2; y++) cells[x + ',' + y] = x <= 2 ? 1 : 2;
  return { enabled: true, cells, doors: { '2,1,e': { open: doorOpen } } };
}
const roomA = ['0,0', '1,0', '2,0', '0,1', '1,1', '2,1', '0,2', '1,2', '2,2'];
const roomB = ['3,0', '4,0', '5,0', '3,1', '4,1', '5,1', '3,2', '4,2', '5,2'];

/* ---- bug 1: the ways round the walls ---- */

{
  /* A player's click on a door opened it on their screen only, and an open
     door is no wall. The same drag then passed. Why tools.js now leaves a
     player's door clicks alone. */
  const shut = twoRooms(false);
  const lit = new Set(roomA);
  is(moveVerdict({ from: C(1, 1), to: C(4, 1), light: shut, revealed: null }), 'wall',
    'closed door: a player drag from room A to room B is refused');
  shut.doors['2,1,e'].open = true;   // what the player's door click did, locally
  is(moveVerdict({ from: C(1, 1), to: C(4, 1), light: shut, revealed: null }), 'ok',
    'the same door opened on the player screen alone let the drag through');
  ok(lit.size === 9, 'room A lit');
}

{
  /* "Place token" with a token already down brought it to the revealed cell
     nearest the middle of the view. Room B lit by somebody else's token, the
     view panned over it: the drop cell is in B, behind the closed door. The
     move from where the token stands is a wall, which placement.js now asks. */
  const shut = twoRooms(false);
  const revealed = new Set([...roomA, ...roomB]);
  const cell = playerDropCell({ viewCell: C(4, 1), revealed, lightOn: true, taken: new Set() });
  is(cell, C(4, 1), 'the drop cell is in room B, where the view is');
  is(moveVerdict({ from: C(1, 1), to: cell, light: shut, revealed }), 'wall',
    'bringing the token there from room A is a move through a wall');
}

/* ---- the stamp ---- */

is(moveStamp(1000, 0), 1000, 'stamp: now, when nothing later was seen');
is(moveStamp(1000, undefined), 1000, 'stamp: no earlier stamp');
is(moveStamp(1000, 1000), 1001, 'stamp: one past a stamp from this same millisecond');
is(moveStamp(900, 1500), 1501, 'stamp: one past a later stamp seen, whatever this clock says');
is(moveStamp(NaN, 'x'), 1, 'stamp: rubbish in still gives a number');

ok(newerMove(2, 1), 'newer: 2 beats 1');
ok(!newerMove(1, 1), 'newer: a tie is not newer');
ok(!newerMove(undefined, 0), 'newer: a missing stamp is never newer');
ok(newerMove(5, undefined), 'newer: anything beats no stamp');

/* ---- which token is theirs ---- */

{
  const items = [
    { id: 'i1', kind: 'token', playerUid: 'u2' },
    { id: 'i2', kind: 'token', playerUid: 'u1' },
    { id: 'i3', kind: 'token', playerUid: 'u1' },
    { id: 'i4', kind: 'token' },
  ];
  is(ownToken(items, 'u1')?.id, 'i2', 'own token: the first with the uid');
  is(ownToken(items, 'u1', 'i3')?.id, 'i3', 'own token: the one the move names, of several');
  is(ownToken(items, 'u1', 'i1')?.id, 'i2', 'own token: a named id of somebody else is not taken');
  is(ownToken(items, 'u9'), null, 'own token: none for a stranger');
  is(ownToken(items, ''), null, 'own token: none without a uid');
}

{
  /* A board where a token already carries the player's own character id: two
     bodies under one hand, only one of which the room hears about. */
  const items = [
    { id: 'i1', kind: 'token', charId: 'player' },
    { id: 'i2', kind: 'token', playerUid: 'u1' },
    { id: 'i3', kind: 'token', charId: 'c7' },
  ];
  const mine = bindOwn(items, 'u1', '', 'player');
  is(mine?.id, 'i2', 'bind: the uid token is mine');
  is(items.filter(i => i.charId === 'player').map(i => i.id), ['i2'], 'bind: exactly one token is mine');
  is(items[2].charId, 'c7', 'bind: other characters keep their tokens');
  const none = bindOwn([{ id: 'i1', charId: 'player' }], 'u1', '', 'player');
  is(none, null, 'bind: no uid token, nothing bound');
}

/* ---- bug 2: the Narrator reading a moves document ---- */

{
  const move = { sceneId: 's1', x: 50, y: 50, at: 100 };
  ok(takesMove(null, move), 'a first move makes the token');
  ok(takesMove({ x: 0, y: 0, movedAt: 50 }, move), 'a newer move is taken');
  ok(takesMove({ x: 0, y: 0 }, move), 'a token never stamped takes the move');
  /* The bug: the Narrator moved the token after the player's last move, and
     the player's document (re-read for a note, a reload) put it back. */
  ok(!takesMove({ x: 300, y: 300, movedAt: 200 }, move), 'a stale move does not undo the Narrator');
  ok(!takesMove({ x: 300, y: 300, movedAt: 100 }, move), 'the same move read twice is not taken twice');
  ok(!takesMove({ x: 0, y: 0 }, { sceneId: 's1', playerNote: 'hi', noteAt: 9 }), 'a note with no position moves nothing');
  ok(!takesMove({ x: 0, y: 0, movedAt: 5 }, { x: 10, y: 10 }), 'a move with no stamp does not beat a stamped token');
}

{
  const known = new Map();
  const tok = { id: 't1', kind: 'token', playerUid: 'u1', x: 0, y: 0, movedAt: 100 };
  const npc = { id: 't2', kind: 'token', x: 0, y: 0 };
  is(stampNarratorMoves([tok, npc], known, 500), 0, 'first sight: remembered, not stamped');
  is(tok.movedAt, 100, 'first sight: stamp left alone');
  tok.x = 70;   // the Narrator drags it
  npc.x = 70;
  is(stampNarratorMoves([tok, npc], known, 600), 1, 'a moved player token is stamped');
  is(tok.movedAt, 600, 'stamped with the clock');
  ok(npc.movedAt === undefined, 'tokens nobody plays are not stamped');
  is(stampNarratorMoves([tok], known, 700), 0, 'not moved again, not stamped again');
  // A player's move applied: remembered, so it does not count as the Narrator's.
  tok.x = 140; tok.movedAt = 800; rememberAt(known, tok);
  is(stampNarratorMoves([tok], known, 900), 0, "an applied player's move is not the Narrator's");
  is(tok.movedAt, 800, "the player's stamp stands");
  // The Narrator's clock behind the player's: still later than the last stamp seen.
  tok.x = 0;
  stampNarratorMoves([tok], known, 10);
  is(tok.movedAt, 801, "a Narrator's move after the player's beats it, whatever the clocks");
}

/* ---- bug 2: the player's browser taking a board ---- */

{
  const board = { x: 300, y: 300, movedAt: 200 };
  // The bug: the player's own place was kept over every board.
  is(settleOwn({ x: 50, y: 50, movedAt: 100 }, board), { x: 300, y: 300, movedAt: 200 },
    "a Narrator's newer move reaches the player's screen");
  is(settleOwn({ x: 90, y: 90, movedAt: 250 }, board), { x: 90, y: 90, movedAt: 250 },
    'a newer move not yet back from the Narrator is kept');
  is(settleOwn({ x: 300, y: 300, movedAt: 200 }, board), { x: 300, y: 300, movedAt: 200 },
    'the echo of my own move agrees');
  is(settleOwn(null, board), { x: 300, y: 300, movedAt: 200 }, 'no token of my own yet: the board');
  is(settleOwn({ x: 1, y: 1 }, { x: 2, y: 2 }), { x: 2, y: 2, movedAt: 0 }, 'nobody stamped: the board');
}

/* ---- a whole exchange, both screens ---- */

{
  const known = new Map();
  // The player drags at t=1000 on their clock and sends it.
  const local = { id: 'b1', x: 10, y: 10, movedAt: 0 };
  local.x = 20; local.movedAt = moveStamp(1000, local.movedAt);
  const doc = { sceneId: 's', x: local.x, y: local.y, at: local.movedAt, itemId: 'b1' };
  // The Narrator's table takes it.
  const tok = { id: 'b1', playerUid: 'u1', x: 10, y: 10 };
  stampNarratorMoves([tok], known, 1001);
  ok(takesMove(ownToken([tok], 'u1', doc.itemId), doc), 'Narrator takes the player move');
  tok.x = doc.x; tok.y = doc.y; tok.movedAt = doc.at; rememberAt(known, tok);
  // The Narrator moves it at t=2000 and publishes.
  tok.x = 99;
  stampNarratorMoves([tok], known, 2000);
  // The player's note changes: the same moves document is read again.
  ok(!takesMove(tok, { ...doc, playerNote: 'brb' }), 'the re-read document leaves the Narrator move alone');
  is(tok.x, 99, 'still where the Narrator put it');
  // The board reaches the player.
  const s = settleOwn(local, { x: tok.x, y: tok.y, movedAt: tok.movedAt });
  is(s.x, 99, "the player's screen shows the Narrator's place");
  local.x = s.x; local.movedAt = s.movedAt;
  // The player moves again with a clock running behind the Narrator's.
  local.x = 120; local.movedAt = moveStamp(1500, local.movedAt);
  ok(takesMove(tok, { sceneId: 's', x: local.x, y: local.y, at: local.movedAt }),
    "the player's next move beats the Narrator's, though their clock is behind");
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
