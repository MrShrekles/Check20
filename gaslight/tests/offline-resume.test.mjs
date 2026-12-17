/* The room link drops and comes back (2026-12-05).

   What is kept while offline and what is sent on reconnect is described in
   docs/rooms-and-sync.md ("Offline"). The code is browser and Firebase
   wiring, so this checks the wiring is in place and the badge words say what
   the code does. */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const read = p => { try { return readFileSync(join(here, '..', '..', p), 'utf8'); } catch { return ''; } };

let pass = 0, fail = 0;
const fails = [];
const ok = (cond, what) => { if (cond) { pass++; return; } fail++; fails.push(what); };

const sync = read('gaslight/scripts/sync.js');
const journal = read('gaslight/scripts/journalsync.js');
const chars = read('gaslight/scripts/charsync.js');
const chat = read('gaslight/scripts/chatsync.js');

ok(sync.includes("addEventListener('online', resume)"), 'the browser coming back online runs resume()');
ok(sync.includes("addEventListener('offline'"), 'and going offline marks the badge');
ok(/function resume\(\)[\s\S]*lastSent = '';[\s\S]*publishBoard\(\{ now: true \}\)[\s\S]*resumeJournal\(\);[\s\S]*resumeChat\(\);[\s\S]*resumeMyCharacter\(\);/.test(sync),
  'resume() sends the board again, then the journal, chat and the player character');
ok(sync.includes('if (globalThis.navigator?.onLine === false) stateName = \'offline\';'), 'the badge reads Offline whatever a waiting write says');
ok(sync.includes('listenerDown = true'), 'a listener given an error is noted, to be attached again');
ok(/offline: \['Offline', 'Not connected\. Your changes are kept in this browser and sent when the connection is back\./.test(sync), 'the Offline hover text says what is kept and sent');
ok(sync.includes('They also survive closing the page') && !sync.includes('are lost if you close it'), 'and says closing the page keeps them');
ok(journal.includes('export function resumeJournal()') && journal.includes('failed = true;'), 'the journal resumes');
ok(chars.includes('export function resumeMyCharacter()') && chars.includes('publishMyCharacter({ force: true })'), 'the player character resumes');
ok(chat.includes('export function resumeChat()'), 'the chat listener resumes if it stopped on an error');
ok(read('gaslight/docs/rooms-and-sync.md').includes('## Offline'), 'the doc has an Offline section');
ok(!/[—]/.test((sync.match(/offline: \['Offline'[^\n]*/) || [''])[0]), 'no em dash in the hover text');

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
