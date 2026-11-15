/* The chat as text: one line per message, and the session log file.
 *
 *   node tests/chatlog.test.mjs
 */

import { readFileSync } from 'node:fs';
import { chatLine, chatLogText, chatLogFileName } from '../../scripts/check20/chatlog.js';

let pass = 0, fail = 0;
const fails = [];
function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
}
const ok = (cond, what) => { if (cond) pass++; else { fail++; fails.push(what); } };

is(chatLine({ type: 'roll', charName: 'Ash', label: 'Agility', total: 17, successes: 1 }), 'Ash: Agility 17: 1 success', 'a roll with its outcome');
is(chatLine({ type: 'roll', label: 'Luck', total: 1, crit: 1 }), 'Luck 1: critical failure', 'a 1 is a critical failure, never anything else');
is(chatLine({ type: 'roll', label: 'Luck', total: 25, crit: 20 }), 'Luck 25: critical', 'a 20 is critical');
is(chatLine({ type: 'roll', label: 'Damage', total: 6, noOutcome: true }), 'Damage 6', 'no outcome, no success line');
is(chatLine({ type: 'dice', charName: 'Mara', label: '2d6', total: 9 }), 'Mara: 2d6 9', 'raw dice');
is(chatLine({ type: 'table', label: 'Loot', results: [{ result: 'A key' }, { result: '3 GP' }] }), 'Loot: A key, 3 GP', 'a table roll');
is(chatLine({ type: 'msg', charName: 'Ash', text: 'Hello' }), 'Ash: Hello', 'a message');
is(chatLine({ type: 'sys', text: 'Round 2' }), 'Round 2', 'a system line is its text');
is(chatLine(null), '', 'nothing is nothing');

const log = chatLogText([
  { type: 'msg', charName: 'Ash', text: 'Hi\nthere', time: '20:01' },
  { type: 'msg', charName: 'Bad', text: 'gone', removed: true },
  { type: 'sys', text: '' },
  { type: 'roll', label: 'Agility', total: 12, successes: 0, time: '20:02' },
], { title: 'Session log, room ABC123', date: '15/11/2026' });
ok(log.startsWith('Session log, room ABC123, 15/11/2026\n'), 'a heading with the room and the date');
ok(log.includes('[20:01] Ash: Hi there'), 'each line has its time, on one line');
ok(!log.includes('gone'), 'a removed message is left out');
ok(log.includes('[20:02] Agility 12: no success'), 'rolls are in it');
is(log.trim().split('\n').length, 5, 'heading, rule, a blank line, and the two lines with something to say');
is(chatLogText([]).includes('Session log'), true, 'an empty log still has its heading');

is(chatLogFileName('ABC123', new Date('2026-11-15T12:00:00Z')), 'session-ABC123-2026-11-15.txt', 'the file is named by room and day');
is(chatLogFileName('', new Date('2026-11-15T12:00:00Z')), 'session-table-2026-11-15.txt', 'alone, it is the table');

const notify = readFileSync(new URL('../scripts/notify.js', import.meta.url), 'utf8');
ok(notify.includes('const summarise = chatLine;'), 'the toast uses the same line');
const chat = readFileSync(new URL('../scripts/chat.js', import.meta.url), 'utf8');
ok(chat.includes("$('saveLogBtn')") && chat.includes('chatLogText(state.chat'), 'Save log builds the file from the chat');

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
