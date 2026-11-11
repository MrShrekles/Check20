/* B3, Arrival: walls between cells, who can walk where, and where a player's
 * token lands.
 *
 *   node tests/b3-arrival.test.mjs
 *
 * arrival.js reads nothing but its arguments, so every case here builds the
 * `light` object a scene carries and asks it questions.
 */

import {
  wallBetween, reachable, nearestRevealed, arrivalCells, inArrival,
  playerDropCell, moveVerdict, arrivalOf, hasRooms,
} from '../scripts/arrival.js';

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
  const doors = doorOpen === undefined ? {} : { '2,1,e': { open: doorOpen } };
  return { enabled: true, cells, doors };
}

/* ---- wallBetween ---- */
{
  const shut = twoRooms(false), open = twoRooms(true), none = twoRooms();
  is(wallBetween(C(0, 0), C(1, 0), shut), false, 'two cells of the same room have no wall');
  is(wallBetween(C(2, 1), C(3, 1), shut), true, 'a closed door is a wall');
  is(wallBetween(C(3, 1), C(2, 1), shut), true, 'the same edge from the other side');
  is(wallBetween(C(2, 1), C(3, 1), open), false, 'an open door is not a wall');
  is(wallBetween(C(3, 1), C(2, 1), open), false, 'an open door, the other way');
  is(wallBetween(C(2, 0), C(3, 0), open), true, 'beside the door the rooms are still walled');
  is(wallBetween(C(2, 1), C(3, 1), none), true, 'two rooms that touch with no door');
  is(wallBetween(C(0, 0), C(0, -1), shut), true, 'a room and outside, no door');
  is(wallBetween(C(-5, -5), C(-4, -5), shut), false, 'two outside cells');
  is(wallBetween(C(1, 0), C(3, 0), shut), true, 'cells of two rooms that are not neighbours');

  // A door on a south edge, from a room out to open ground.
  const yard = { cells: { '0,0': 1 }, doors: { '0,0,s': { open: true } } };
  is(wallBetween(C(0, 0), C(0, 1), yard), false, 'an open door out of a room to outside');
  is(wallBetween(C(0, 1), C(0, 0), yard), false, 'and back in');
  yard.doors['0,0,s'].open = false;
  is(wallBetween(C(0, 1), C(0, 0), yard), true, 'the same door closed');
}

/* ---- reachable ---- */
{
  const shut = twoRooms(false), open = twoRooms(true);
  is(reachable(C(0, 0), C(2, 2), shut), true, 'anywhere in the same room');
  is(reachable(C(0, 0), C(5, 2), shut), false, 'a closed door keeps you in');
  is(reachable(C(0, 0), C(5, 2), open), true, 'an open door lets you through');
  is(reachable(C(5, 0), C(0, 2), open), true, 'and back');
  is(reachable(C(-3, 1), C(1, 1), shut), false, 'outside into a room with no door: blocked');
  is(reachable(C(1, 1), C(-3, 1), shut), false, 'and out again: blocked');
  is(reachable(C(-3, 1), C(9, 1), shut), true, 'round the outside of the rooms');
  is(reachable(C(-100, -100), C(200, 50), shut), true, 'far outside the rooms is open ground');
  is(reachable(C(-100, 1), C(1, 1), shut), false, 'from far away into a sealed room');
  const empty = { cells: {}, doors: {} };
  is(reachable(C(0, 0), C(40, -7), empty), true, 'no rooms at all: unrestricted');
  is(reachable(C(0, 0), C(40, -7), undefined), true, 'no light object: unrestricted');

  // A room with a door to the yard: in through the door, round the walls.
  const hut = { cells: { '0,0': 1, '1,0': 1 }, doors: { '1,0,e': { open: true } } };
  is(reachable(C(-2, 0), C(0, 0), hut), true, 'walk round to the open door and in');
  hut.doors['1,0,e'].open = false;
  is(reachable(C(-2, 0), C(0, 0), hut), false, 'the door shut: no way in');
}

/* ---- nearestRevealed ---- */
{
  is(nearestRevealed(C(0, 0), new Set()), null, 'nothing revealed: null');
  is(nearestRevealed(C(0, 0), null), null, 'no set: null');
  is(nearestRevealed(C(0, 0), new Set(['5,5', '2,0', '0,3'])), C(2, 0), 'fewest grid steps');
  is(nearestRevealed(C(0, 0), new Set(['1,0', '0,1', '-1,0', '0,-1'])), C(0, -1), 'a tie goes to the upper row');
  is(nearestRevealed(C(0, 0), new Set(['1,0', '-1,0'])), C(-1, 0), 'then the left column');
  is(nearestRevealed(C(3, 3), new Set(['3,3', '0,0'])), C(3, 3), 'the cell itself when it is revealed');
}

/* ---- arrival areas ---- */
{
  is(arrivalCells(null), [], 'no arrival, no cells');
  is(arrivalCells({ cx: 4, cy: 4, r: 0 }), [C(4, 4)], 'radius 0 is one cell');
  const nine = arrivalCells({ cx: 1, cy: 1 });
  is(nine.length, 9, 'the default radius is 1: nine cells');
  is(nine[0], C(0, 0), 'row by row from the top left');
  is(nine[8], C(2, 2), 'to the bottom right');
  is(arrivalCells({ cx: 0, cy: 0, r: 2 }).length, 25, 'radius 2: twenty-five cells');
  ok(inArrival(C(2, 0), { cx: 1, cy: 1 }), 'a corner cell is inside');
  ok(!inArrival(C(3, 1), { cx: 1, cy: 1 }), 'one past the edge is not');
  ok(!inArrival(C(1, 1), null), 'nothing is inside no arrival');
  is(arrivalOf({ cx: 2, cy: 'x' }), null, 'a broken arrival is none');
  is(arrivalOf({ cx: 2, cy: 3, r: -4 }), { cx: 2, cy: 3, r: 1 }, 'a bad radius falls back to 1');
  is(arrivalOf({ cx: 2, cy: 3, r: 40 }), { cx: 2, cy: 3, r: 5 }, 'a huge radius is held to 5');
  ok(hasRooms(twoRooms()) && !hasRooms({ cells: {} }) && !hasRooms(null), 'hasRooms');
}

/* ---- playerDropCell ---- */
{
  const arrival = { cx: 10, cy: 10, r: 1 };
  is(playerDropCell({ viewCell: C(0, 0), arrival, lightOn: true, revealed: new Set(), taken: new Set() }),
    C(10, 10), 'with an arrival spot: its centre, wherever the view is');
  is(playerDropCell({ viewCell: C(0, 0), arrival, taken: new Set(['10,10']) }),
    C(10, 9), 'the centre taken: the nearest free cell, upper row first');
  is(playerDropCell({ arrival, taken: new Set(['10,10', '10,9', '9,10']) }),
    C(11, 10), 'skipping every taken cell');
  const all = new Set(arrivalCells(arrival).map(c => c.cx + ',' + c.cy));
  is(playerDropCell({ arrival, taken: all }), C(10, 10), 'a full arrival area still answers its centre');

  is(playerDropCell({ viewCell: C(3, 4), arrival: null, lightOn: false }), C(3, 4),
    'no arrival, lighting off: the middle of the view');
  is(playerDropCell({ viewCell: C(3, 4), lightOn: true, revealed: new Set(['8,4', '0,0']) }), C(8, 4),
    'no arrival, lighting on: the nearest revealed cell');
  is(playerDropCell({ viewCell: C(3, 4), lightOn: true, revealed: new Set() }), null,
    'nothing revealed: nowhere to stand');
}

/* ---- moveVerdict ---- */
{
  const shut = twoRooms(false), open = twoRooms(true);
  const lit = new Set(['0,0', '1,0', '2,0', '0,1', '1,1', '2,1', '0,2', '1,2', '2,2']);
  is(moveVerdict({ from: C(0, 0), to: C(2, 2), light: shut, revealed: lit }), 'ok', 'inside a lit room');
  is(moveVerdict({ from: C(0, 0), to: C(4, 1), light: shut, revealed: lit }), 'wall', 'through a closed door');
  is(moveVerdict({ from: C(0, 0), to: C(4, 1), light: open, revealed: lit }), 'dark', 'through an open door into the dark');
  is(moveVerdict({ from: C(0, 0), to: C(4, 1), light: open, revealed: null }), 'ok', 'everything visible: just the walls');
  is(moveVerdict({ from: C(-4, 0), to: C(-9, 3), light: shut, revealed: lit }), 'ok', 'outside is held to walls only');
  is(moveVerdict({ from: C(1, 1), to: C(1, 1), light: shut, revealed: new Set() }), 'ok', 'not moving is always allowed');
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
