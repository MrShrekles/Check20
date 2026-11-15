/* B7, Journal threads, Companion sync, offline: the thread under a shared
 * entry, the room document as both apps read it, the phone's offline copy,
 * and the Narrator's deletions kept until the room has them.
 *
 *   node tests/b7-journal-sync.test.mjs
 *
 * The thread is scripts/check20/journalthread.js and the room copy is
 * scripts/check20/journalroom.js, both shared with the Companion through
 * window.Check20.journal. Neither reaches a DOM or Firebase (the functions
 * that touch the room are handed `arc`, here a fake), so all of it is
 * checked as plain functions.
 */

import { readFileSync } from 'node:fs';
import {
  THREAD_MAX_TEXT, THREAD_KEEP, lineText, cleanLine, makeLine, addLine, dropLine,
  threadLines, mergeThread, threadUpdate, threadAdd, threadDrop, mayPost, mayRemoveLine,
} from '../../scripts/check20/journalthread.js';
import {
  cleanNote, flattenNotes, roomEntry, noteUpdate, CACHE_VERSION, cacheKey, plainDoc,
  packCache, unpackCache, nextDocs, TOMB_MAX, tombKey, readTombs, addTomb, dropTomb,
  journalCol, journalDoc, playerJournalQuery, writeNotes, writeThread, listenPlayerJournal,
} from '../../scripts/check20/journalroom.js';
import { showDue } from '../../scripts/check20/journalvis.js';
import * as share from '../scripts/journalshare.js';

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

const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const NARRATOR = { narrator: true, uid: 'nar' };
const ANN = { narrator: false, uid: 'ann' };
const BOB = { narrator: false, uid: 'bob' };
const PLAYER_VIEW = { narrator: false, uid: '' };

/* ---- one line ---- */

{
  is(lineText('  hello\n\n there  '), 'hello there', 'whitespace and newlines fold to single spaces');
  is(lineText(''), '', 'nothing is nothing');
  is(lineText(null), '', 'and null is nothing, not "null"');
  is(lineText('x'.repeat(THREAD_MAX_TEXT + 50)).length, THREAD_MAX_TEXT, `a line is cut to ${THREAD_MAX_TEXT}`);
  is(cleanLine({}), { id: '', who: 'Someone', text: '', at: 0 }, 'a line with nothing has every field concrete');
  is(cleanLine({ id: 'a', who: 'Ann', text: ' hi ', at: '12', extra: 1 }), { id: 'a', who: 'Ann', text: 'hi', at: 12 }, 'cleaned, numbers read, strays dropped');
  is(cleanLine({ at: 'soon' }).at, 0, 'a time that is not a number is 0');

  is(makeLine('  ', { id: 'a', at: 1 }), null, 'a blank line is no line');
  is(makeLine('hi', { at: 1 }), null, 'nor one without an id');
  is(makeLine('Who took the key?', { id: 'l1', who: 'Ann', at: 5 }), { id: 'l1', who: 'Ann', text: 'Who took the key?', at: 5 }, 'a line is made from what was typed');
}

/* ---- one writer's list ---- */

{
  const a = { id: 'a', who: 'Ann', text: 'first', at: 10 };
  const b = { id: 'b', who: 'Ann', text: 'second', at: 20 };
  is(addLine([], a).map(l => l.id), ['a'], 'the first line');
  is(addLine([b], a).map(l => l.id), ['a', 'b'], 'kept in time order');
  is(addLine([a], { ...a, text: 'edited' }).map(l => l.text), ['edited'], 'the same id is not there twice');
  is(addLine(null, a).length, 1, 'no list yet is an empty one');
  is(addLine([a], { id: 'c', text: '', at: 1 }).length, 1, 'an empty line is not added');
  const many = Array.from({ length: THREAD_KEEP + 5 }, (_, i) => ({ id: 'l' + i, text: 't', at: i }));
  const kept = many.reduce((list, l) => addLine(list, l), []);
  is(kept.length, THREAD_KEEP, `one writer keeps ${THREAD_KEEP} lines`);
  is(kept[0].id, 'l5', 'the oldest go first');
  is(addLine([a, b], { id: 'c', text: 'x', at: 30 }, 2).map(l => l.id), ['b', 'c'], 'the cap can be given');
  is(dropLine([a, b], 'a').map(l => l.id), ['b'], 'a line comes off by id');
  is(dropLine(undefined, 'a'), [], 'off nothing is nothing');
  const union = x => ({ union: x });
  is(threadAdd('u1', [b], a, union), { 'thread.u1': { union: cleanLine(a) } }, 'a post is a union, not the list this screen read');
  is(threadAdd('u1', [b], a, null)['thread.u1'].map(l => l.id), ['a', 'b'], 'with no union it writes the list');
  is(threadAdd('u1', [a], a, union)['thread.u1'].length, 1, 'a line already there is not added twice');
  is(threadAdd('u1', [a, b], { id: 'c', text: 'x', at: 30 }, union, 2)['thread.u1'].map(l => l.id), ['b', 'c'], 'at the cap it writes the trimmed list');
  const rm = (...x) => ({ rm: x });
  is(threadDrop('u1', [a, b], 'a', rm), { 'thread.u1': { rm: [a] } }, 'a removal takes the line as read, not the whole list');
  is(threadDrop('u1', [a, b], 'a', null)['thread.u1'].map(l => l.id), ['b'], 'with no remove it writes the list');
  is(threadDrop('u1', [b], 'a', rm)['thread.u1'], [cleanLine(b)], 'a line not there leaves the list as it is');
}

/* ---- the thread, as everyone's lines ---- */

{
  const map = {
    ann: [{ id: 'a1', who: 'Ann', text: 'one', at: 10 }, { id: 'a2', who: 'Ann', text: 'three', at: 30 }],
    nar: [{ id: 'n1', who: 'Narrator', text: 'two', at: 20 }],
    bob: 'not a list',
    eve: [{ id: 'e1', who: 'Eve', text: '   ', at: 5 }],
  };
  const all = threadLines(map);
  is(all.map(l => l.text), ['one', 'two', 'three'], 'everybody\'s lines read as one list, oldest first');
  is(all.map(l => l.uid), ['ann', 'nar', 'ann'], 'each knowing whose it is');
  is(threadLines(null), [], 'no thread is an empty one');
  is(threadLines({ x: [{ id: 'b', at: 1, text: 'b' }, { id: 'a', at: 1, text: 'a' }] }).map(l => l.id), ['a', 'b'], 'a tie in time is broken by id, so every screen agrees');

  const kept = [{ id: 'a1', who: 'Ann', text: 'old copy', at: 10, uid: 'ann' }, { id: 'k', who: 'Bob', text: 'kept', at: 1, uid: 'bob' }];
  const merged = mergeThread(kept, all);
  is(merged.map(l => l.id), ['k', 'a1', 'n1', 'a2'], 'lines kept at the table and the room\'s, as one list');
  is(merged.find(l => l.id === 'a1').text, 'one', 'the room\'s copy wins a tie');
  is(merged.find(l => l.id === 'k').uid, 'bob', 'a kept line still knows whose it is');
  is(mergeThread(null, null), [], 'nothing and nothing');

  is(threadUpdate('ann', [{ id: 'a', text: 'x', at: 1, junk: 2 }]), { 'thread.ann': [{ id: 'a', who: 'Someone', text: 'x', at: 1 }] }, 'a writer sends only their own key, cleaned');
}

/* ---- who may post, who may take a line off ---- */

{
  const party = { visibility: 'party' };
  const forAnn = { visibility: 'player:ann' };
  const secret = { visibility: 'narrator' };
  ok(mayPost(party, ANN) && mayPost(party, BOB), 'anyone may post on a party entry');
  ok(mayPost(forAnn, ANN), 'Ann may post on her own entry');
  ok(!mayPost(forAnn, BOB), 'Bob may not post on Ann\'s');
  ok(mayPost(forAnn, NARRATOR), 'the Narrator may post on any shared entry');
  ok(!mayPost(secret, NARRATOR), 'nobody posts on a Narrator-only entry: it has no room copy');
  ok(!mayPost({}, ANN), 'nor on an old entry with no visibility');
  ok(!mayPost(party, PLAYER_VIEW), 'the Narrator\'s Player view is nobody, and posts nothing');
  ok(!mayPost(party, { narrator: true, uid: '' }), 'a Narrator with no uid has nowhere to file a line');

  const annLine = { id: 'a', uid: 'ann' };
  ok(mayRemoveLine(annLine, ANN), 'Ann takes her own line off');
  ok(!mayRemoveLine(annLine, BOB), 'Bob cannot take Ann\'s');
  ok(mayRemoveLine(annLine, NARRATOR), 'the Narrator may take anyone\'s');
  ok(!mayRemoveLine({ id: 'x', uid: '' }, PLAYER_VIEW), 'nobody owns a line filed under nobody');
}

/* ---- the room document, as both apps read it ---- */

{
  const data = {
    title: 'The letter', body: 'x', order: 1, visibility: 'player:ann',
    notes: { ann: [{ id: 'n', who: 'Ann', text: 'hm', at: 3 }] },
    thread: { ann: [{ id: 't', who: 'Ann', text: 'who wrote it?', at: 4 }] },
  };
  const e = roomEntry('e1', data);
  is(e.thread.map(l => [l.text, l.uid]), [['who wrote it?', 'ann']], 'a room entry carries its thread');
  is(e.notes.map(n => n.text), ['hm'], 'and its notes, as before');
  is(roomEntry('e2', {}).thread, [], 'an entry nobody has talked about has an empty thread');
  is(noteUpdate('ann', [{ id: 'x' }]), { 'notes.ann': [cleanNote({ id: 'x' })] }, 'notes still go up under one key');
  is(flattenNotes(data.notes).length, 1, 'notes still flatten');

  ok(share.roomEntry === roomEntry && share.cleanNote === cleanNote && share.flattenNotes === flattenNotes,
    'the table reads room documents with the same code as the Companion');

  // The rule mirror: a player's own key in `thread`, and nothing else.
  const doc = { title: 'For Ann', visibility: 'player:ann', thread: { nar: [{ id: 'n' }] } };
  const { playerMayUpdate, applyUpdate } = share;
  ok(playerMayUpdate(doc, applyUpdate(doc, threadUpdate('ann', [{ id: 'a', text: 'hi', at: 1 }])), 'ann'), 'Ann may post to the thread');
  ok(!playerMayUpdate(doc, applyUpdate(doc, threadUpdate('nar', [])), 'ann'), 'Ann may not wipe the Narrator\'s lines');
  ok(!playerMayUpdate(doc, applyUpdate(doc, { 'thread.ann': 'hi' }), 'ann'), 'her lines must be a list');
  ok(!playerMayUpdate(doc, applyUpdate(doc, { 'thread.ann': [], title: 'x' }), 'ann'), 'and a post cannot carry anything else');
  ok(playerMayUpdate(doc, applyUpdate(doc, { 'notes.ann': [] }), 'ann'), 'notes are allowed as before');
}

/* ---- the phone's offline copy ---- */

{
  is(cacheKey('ROOM1', 'ann'), 'c20-journal:ROOM1:ann', 'one copy per room and player');
  is(cacheKey('', 'ann'), '', 'no room, no copy');
  is(cacheKey('ROOM1', 'a/b'), '', 'no uid, no copy');

  const stamp = { toMillis: () => 1234 };
  const p = plainDoc({ title: 'T', order: '2', visibility: 'party', shownAt: stamp, notes: { ann: [{ id: 'n' }], bad: 3 }, thread: { ann: [{ id: 't', text: 'x' }] }, by: 'nar' });
  is(p.shownAt, 1234, 'a Firestore stamp is kept as milliseconds');
  is(p.order, 2, 'the order as a number');
  ok(!('by' in p), 'only the fields the journal reads');
  is(Object.keys(p.notes), ['ann'], 'a notes key that is not a list is dropped');
  ok(!('shownAt' in plainDoc({})), 'no Show, no stamp');

  const docs = new Map([
    ['p1', { title: 'Party', visibility: 'party', order: 0 }],
    ['a1', { title: 'For Ann', visibility: 'player:ann', order: 0.001 }],
    ['b1', { title: 'For Bob', visibility: 'player:bob', order: 0.002 }],
    ['old', { title: 'Before batch 6', order: 1 }],
  ]);
  const text = packCache(docs, { room: 'R', uid: 'ann', at: 99 });
  const back = unpackCache(text, { room: 'R', uid: 'ann' });
  is(JSON.parse(text).v, CACHE_VERSION, 'the copy says which shape it is');
  is([...back.keys()], ['p1', 'a1', 'old'], 'read back, it holds what Ann may read and nothing of Bob\'s');
  is(back.get('a1').title, 'For Ann', 'with the entry as it was');
  is(unpackCache(packCache({ x: { visibility: 'party' } }, { room: 'R', uid: 'ann' }), { room: 'R', uid: 'ann' }).size, 1, 'an object of docs packs as well as a Map');
  is(unpackCache(text, { room: 'OTHER', uid: 'ann' }).size, 0, 'another room\'s copy is not this one');
  is(unpackCache(text, { room: 'R', uid: 'bob' }).size, 0, 'nor is another player\'s');
  is(unpackCache('{not json', { room: 'R', uid: 'ann' }).size, 0, 'a garbled copy is no copy');
  is(unpackCache(null, { room: 'R', uid: 'ann' }).size, 0, 'and no copy is an empty one');
  is(unpackCache(JSON.stringify({ v: 999, room: 'R', uid: 'ann', docs: {} }), { room: 'R', uid: 'ann' }).size, 0, 'a shape from another build is not read');

  // Snapshots on top of the copy.
  const cached = new Map([['a', { title: 'A' }], ['gone', { title: 'Deleted while I was away' }]]);
  let r = nextDocs(cached, [], { fromCache: true, heard: false });
  is([...r.docs.keys()], ['a', 'gone'], 'an empty answer from the local cache, offline, does not wipe the copy');
  is(r.left, [], 'and nothing has left');
  r = nextDocs(cached, [{ id: 'b', data: { title: 'B' } }], { fromCache: true, heard: false });
  is([...r.docs.keys()], ['a', 'gone', 'b'], 'a local answer only adds to it');
  r = nextDocs(cached, [{ id: 'a', data: { title: 'A2' } }], { fromCache: false, heard: false });
  is([...r.docs.keys()], ['a'], 'the server\'s first answer replaces the copy whole');
  is(r.left, ['gone'], 'so an entry deleted while offline is cleared');
  is(r.docs.get('a').title, 'A2', 'and an edit made while offline arrives');
  r = nextDocs(new Map([['a', {}]]), [], { fromCache: true, heard: true });
  is(r.left, ['a'], 'once the server has answered, every snapshot is the room as it is');
  is(nextDocs(undefined, undefined).docs.size, 0, 'no copy and no answer is nothing');
}

/* ---- the Narrator's deletions, until the room has them ---- */

{
  is(tombKey('R'), 'gaslight-journal-gone:R', 'kept per room');
  is(tombKey(''), '', 'no room, nowhere to keep them');
  is(readTombs('["a","b","a",3,""]'), ['a', 'b'], 'read back clean: ids only, once each');
  is(readTombs('nope'), [], 'a garbled list is an empty one');
  is(readTombs('{"a":1}'), [], 'and so is something that is not a list');
  is(readTombs(null), [], 'and nothing at all');
  is(addTomb(['a'], 'b'), ['a', 'b'], 'a deletion is added');
  is(addTomb(['a', 'b'], 'a'), ['b', 'a'], 'the same one again moves to the end, not in twice');
  is(addTomb(['a'], ''), ['a'], 'no id adds nothing');
  is(addTomb(Array.from({ length: TOMB_MAX }, (_, i) => 'x' + i), 'new').length, TOMB_MAX, `never more than ${TOMB_MAX}`);
  is(dropTomb(['a', 'b'], 'a'), ['b'], 'a deletion the room has had is dropped');

  // Together with the plan: deleted here while offline, then the room is heard.
  const gone = new Set(readTombs(JSON.stringify(addTomb([], 'e1'))));
  const remote = new Map([['e1', { title: 'x', visibility: 'party' }]]);
  is(share.planJournal([], { remote, gone, uid: 'nar' }).deletes, ['e1'], 'after a reload, the kept deletion still takes the entry out of the room');
}

/* ---- reading and writing the room, with a fake arc ---- */

{
  const calls = [];
  let listener = null;
  const arc = {
    db: 'DB',
    collection: (db, ...path) => ({ col: path.join('/') }),
    doc: (db, ...path) => ({ doc: path.join('/') }),
    where: (f, op, v) => ({ where: [f, op, v] }),
    query: (c, w) => ({ ...c, ...w }),
    updateDoc: (ref, data) => { calls.push([ref.doc, data]); return Promise.resolve(); },
    onSnapshot: (q, next, err) => { listener = { q, next, err }; return () => { listener = null; }; },
  };
  is(journalCol(arc, 'R'), { col: 'rooms/R/journal' }, 'the journal collection');
  is(journalDoc(arc, 'R', 'e1'), { doc: 'rooms/R/journal/e1' }, 'one entry');
  is(playerJournalQuery(arc, 'R', 'ann'), { col: 'rooms/R/journal', where: ['visibility', 'in', ['party', 'player:ann']] },
    'a player asks for the party\'s and their own, which the rules allow');

  writeThread(arc, 'R', 'e1', 'ann', [{ id: 'l', text: 'hi', at: 1 }]);
  writeNotes(arc, 'R', 'e1', 'ann', [{ id: 'n' }]);
  is(calls.map(c => c[0]), ['rooms/R/journal/e1', 'rooms/R/journal/e1'], 'writes land on the entry');
  is(Object.keys(calls[0][1]), ['thread.ann'], 'a line goes up under the writer\'s key only');
  is(Object.keys(calls[1][1]), ['notes.ann'], 'and a note too');

  const seen = [];
  const start = new Map([['old', { title: 'Cached' }]]);
  const unsub = listenPlayerJournal(arc, 'R', 'ann', { start, onDocs: (docs, info) => seen.push({ ids: [...docs.keys()], ...info }) });
  const doc = (id, data) => ({ id, data: () => data });
  const change = (type, id, data) => ({ type, doc: doc(id, data) });

  listener.next({ metadata: { fromCache: true }, docs: [], docChanges: () => [] });
  is(seen[0].ids, ['old'], 'offline, the phone shows its copy');
  ok(seen[0].first && !seen[0].heard, 'on the first snapshot, before the server');

  const shownAt = Date.now();
  listener.next({
    metadata: { fromCache: false },
    docs: [doc('a1', { title: 'For Ann', visibility: 'player:ann', shownAt })],
    docChanges: () => [change('added', 'a1', { title: 'For Ann', visibility: 'player:ann', shownAt })],
  });
  is(seen[1].ids, ['a1'], 'back online, the room\'s answer replaces the copy');
  is(seen[1].left, ['old'], 'and the entry deleted meanwhile is gone');
  ok(!seen[1].first && seen[1].heard, 'a later snapshot, from the server');
  is(seen[1].changes.map(c => [c.type, c.id]), [['added', 'a1']], 'with what changed');
  is(showDue('a1', seen[1].changes[0].data, { first: seen[1].first }).pop, true, 'so a fresh Show to Ann pops up on her phone');
  is(showDue('a1', seen[1].changes[0].data, { first: true }).pop, false, 'but never on the first snapshot');
  unsub();
  ok(listener === null, 'the listener stops');
}

/* ---- the apps call it ---- */

{
  const bridge = read('scripts/check20/bridge.js');
  ok(bridge.includes("import * as journalvis from './journalvis.js'") && bridge.includes("import * as journalroom from './journalroom.js'")
    && bridge.includes("import * as journalthread from './journalthread.js'"), 'the bridge imports the journal\'s shared files');
  ok(/window\.Check20 = Object\.freeze\(\{[^\n]*[ ,]journal,/.test(bridge),'and hands them to the Companion as Check20.journal');

  const sw = read('companion/service-worker.js');
  for (const f of ['journalvis', 'journalroom', 'journalthread']) ok(sw.includes(`'../scripts/check20/${f}.js'`), `the Companion precaches ${f}.js`);
  ok(+(sw.match(/const CACHE = 'arc20-v(\d+)'/) || [])[1] >= 70, 'and its cache moved on');

  const as = read('scripts/active-sheet.js');
  ok(as.includes('J.listenPlayerJournal(arc, room, uid'), 'the Companion listens through the shared code');
  ok(as.includes('J.postThread(arc, room, id, uid'), 'and posts through it');
  ok(as.includes('J.unpostThread(arc, room, id, uid'), 'and removes through it');
  ok(as.includes('J.showDue(ch.id, ch.data'), 'and pops a one-player Show with the shared rule');
  ok(as.includes('J.unpackCache(') && as.includes('J.packCache('), 'and keeps an offline copy');
  ok(!/where\('visibility'/.test(as), 'with no second copy of the visibility query');
  ok(read('companion/active-sheet.html').includes('id="player-journal-list"'), 'the phone has a Journal section');

  const sync = read('gaslight/scripts/journalsync.js');
  ok(sync.includes('playerJournalQuery(a, session.room, myUid())'), 'the table\'s player listener uses the same query');
  ok(sync.includes('storeTombs(addTomb(storedTombs(), id))'), 'the table keeps a deletion until the room has it');
  const jr = read('gaslight/scripts/journal.js');
  ok(jr.includes('data-a="postline"') && jr.includes('mayPost(j, poster())'), 'the table\'s card has the thread');

  for (const f of ['scripts/check20/journalthread.js', 'scripts/check20/journalroom.js']) {
    const src = read(f);
    ok(!/—/.test(src), `${f} has no em dash`);
    ok(!/from ['"][^.]/.test(src), `${f} imports nothing outside check20 (no Firebase)`);
  }
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
