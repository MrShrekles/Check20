/* Firestore rules, in the emulator (batch 16, spec S7).
 *
 *   cd gaslight && npm run test:rules
 *
 * Needs Java 21 and the Firebase CLI (`npm i -g firebase-tools`). The script
 * starts the Firestore emulator on a demo project (nothing here can reach the
 * real project, check20-77406), runs this file and stops it. Not part of
 * `npm run verify`: that needs no Java and no network.
 *
 * One block per collection the apps write. In each: the user the app writes
 * as may, and the wrong user may not. Paths and field names are the apps'
 * own (see the inventory in gaslight/docs/notes/s7-firestore-rules.md). */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  initializeTestEnvironment, assertSucceeds, assertFails,
} from '@firebase/rules-unit-testing';
import {
  doc, collection, getDoc, getDocs, setDoc, updateDoc, deleteDoc, addDoc,
  query, where, arrayUnion, serverTimestamp, deleteField, setLogLevel,
} from 'firebase/firestore';

// Each refusal the tests expect would otherwise print a PERMISSION_DENIED trace.
setLogLevel('silent');

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const [emuHost, port] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').split(':');

const env = await initializeTestEnvironment({
  projectId: 'demo-check20',
  firestore: { rules: readFileSync(join(root, 'firestore.rules'), 'utf8'), host: emuHost, port: +port },
});

let pass = 0, fail = 0;
const fails = [];
async function may(what, p) {
  try { await assertSucceeds(p); pass++; } catch (e) { fail++; fails.push(`MAY      ${what}\n         ${String(e?.message || e).split('\n')[0]}`); }
}
async function mayNot(what, p) {
  try { await assertFails(p); pass++; } catch (e) { fail++; fails.push(`MAY NOT  ${what}`); }
}

/* Who is who. `nar` runs room R; `host` runs the old room OLD (hostUid, from
   home.js before narratorUid); p1 and p2 are players; adm is one of the Seven;
   banned has a standing ban; lapsed has one that ran out. */
const as = uid => env.authenticatedContext(uid).firestore();
const anon = () => env.unauthenticatedContext().firestore();
const nar = as('nar'), host = as('host'), p1 = as('p1'), p2 = as('p2'), adm = as('adm');
const R = 'rooms/R';

async function seed() {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    const put = (p, d) => setDoc(doc(db, p), d);
    await put('admins/adm', { at: 1 });
    await put('bans/banned', { status: 'banned', createdBy: 'adm' });
    await put('bans/lapsed', { status: 'banned', createdBy: 'auto-mod', expiresAt: 1 });
    await put(R, { narratorUid: 'nar', name: 'The Table', status: 'active' });
    await put('rooms/R2', { narratorUid: 'nar', name: 'Spare' });
    await put('rooms/OLD', { hostUid: 'host', status: 'active' });
    await put(`${R}/players/p1`, { name: 'Ana' });
    await put(`${R}/players/p2`, { name: 'Bo' });
    await put(`${R}/chat/m1`, { text: 'hello', uid: 'p1' });
    await put(`${R}/handouts/open`, { title: 'Map', revealed: true });
    await put(`${R}/handouts/shut`, { title: 'Secret', revealed: false });
    await put(`${R}/gifts/g1`, { name: 'Rope', toUid: 'p2', fromUid: 'p1', from: { name: 'Ana', via: 'gift', uid: 'p1' } });
    await put(`${R}/board/s1`, { items: [] });
    await put(`${R}/maps/m1`, { parts: 1 });
    await put(`${R}/maps/m1/parts/0`, { b64: 'AA' });
    await put(`${R}/moves/p1`, { x: 1, y: 1 });
    await put(`${R}/loot/l1`, { name: 'Coin' });
    await put(`${R}/sheets/p1`, { name: 'Ana', hp: 10 });
    await put(`${R}/journal/party`, { title: 'Town', visibility: 'party', notes: {}, thread: {} });
    await put(`${R}/journal/mine`, { title: 'For Ana', visibility: 'player:p1', notes: {} });
    await put(`${R}/journal/theirs`, { title: 'For Bo', visibility: 'player:p2', notes: {} });
    await put('users/p1', { name: 'Ana' });
    await put('users/p1/characters/c1', { name: 'Ana' });
    await put('users/p2/characters/c1', { name: 'Bo' });
  });
}

await seed();

/* ---- the room document ---- */
await mayNot('signed-out reads a room', getDoc(doc(anon(), R)));
await may('a player reads a room (checking a code)', getDoc(doc(p1, R)));
await may('a player touches lastActivityAt and the room list', updateDoc(doc(p1, R), { lastActivityAt: serverTimestamp(), characters: { p1: 'Ana' } }));
await mayNot('a player makes themselves the Narrator', updateDoc(doc(p1, R), { narratorUid: 'p1' }));
await mayNot('a player adds a hostUid to take a room', updateDoc(doc(p1, R), { hostUid: 'p1' }));
await mayNot('a player clears the Narrator', updateDoc(doc(p1, R), { narratorUid: deleteField() }));
await may('the Narrator renames the room', updateDoc(doc(nar, R), { name: 'New name' }));
await may('a Narrator creates a room as themselves', setDoc(doc(p1, 'rooms/NEW'), { narratorUid: 'p1', status: 'active' }));
await mayNot('a room created in someone else\'s name', setDoc(doc(p1, 'rooms/NEW2'), { narratorUid: 'nar' }));
await mayNot('overwriting a room that exists, as a new owner', setDoc(doc(p2, R), { narratorUid: 'p2' }));
await mayNot('a player deletes the room', deleteDoc(doc(p1, 'rooms/R2')));
await may('the Narrator deletes their room', deleteDoc(doc(nar, 'rooms/R2')));
await may('an admin deletes a room', deleteDoc(doc(adm, 'rooms/NEW')));
await may('the old room\'s host (hostUid) still runs it', setDoc(doc(host, 'rooms/OLD/board/s1'), { items: [] }));

/* ---- players ---- */
await may('a player writes their own player doc', setDoc(doc(p1, `${R}/players/p1`), { name: 'Ana', hp: 9 }, { merge: true }));
await mayNot('a player writes another player\'s doc', setDoc(doc(p1, `${R}/players/p2`), { name: 'x' }));
await may('the Narrator writes a player\'s doc', setDoc(doc(nar, `${R}/players/p2`), { kicked: false }, { merge: true }));
await may('a player lists the party', getDocs(collection(p1, `${R}/players`)));
await may('an admin clears a room\'s players', deleteDoc(doc(adm, `${R}/players/p2`)));

/* ---- chat ---- */
await may('a player posts', addDoc(collection(p1, `${R}/chat`), { text: 'hi', uid: 'p1' }));
await mayNot('signed-out posts', addDoc(collection(anon(), `${R}/chat`), { text: 'hi' }));
await mayNot('a banned account posts', addDoc(collection(as('banned'), `${R}/chat`), { text: 'hi' }));
await may('a lapsed ban posts again', addDoc(collection(as('lapsed'), `${R}/chat`), { text: 'hi' }));
await may('a player reacts to a line', updateDoc(doc(p2, `${R}/chat/m1`), { reactions: { p2: '👍' } }));
await mayNot('a player deletes a line', deleteDoc(doc(p2, `${R}/chat/m1`)));
await may('the Narrator deletes a line', deleteDoc(doc(nar, `${R}/chat/m1`)));
await seed();
await may('an admin deletes a line', deleteDoc(doc(adm, `${R}/chat/m1`)));

/* ---- handouts ---- */
await may('a player lists the revealed handouts', getDocs(query(collection(p1, `${R}/handouts`), where('revealed', '==', true))));
await mayNot('a player lists every handout', getDocs(collection(p1, `${R}/handouts`)));
await mayNot('a player reads a hidden handout', getDoc(doc(p1, `${R}/handouts/shut`)));
await may('the Narrator lists every handout', getDocs(collection(nar, `${R}/handouts`)));
await mayNot('a player writes a handout', setDoc(doc(p1, `${R}/handouts/fake`), { title: 'x', revealed: true }));
await mayNot('a player reveals a hidden handout', updateDoc(doc(p1, `${R}/handouts/shut`), { revealed: true }));
await may('the Narrator hands one out', setDoc(doc(nar, `${R}/handouts/new`), { title: 'Note', revealed: true }, { merge: true }));
await may('the Narrator withdraws one', updateDoc(doc(nar, `${R}/handouts/open`), { revealed: false }));

/* ---- gifts ---- */
const gift = (fromUid, toUid, via = 'gift') => ({ name: 'Rope', toUid, fromUid, from: { name: 'x', via, uid: fromUid } });
await may('a player gives to another', setDoc(doc(p1, `${R}/gifts/a`), gift('p1', 'p2')));
await mayNot('a gift signed as someone else', setDoc(doc(p1, `${R}/gifts/b`), gift('p2', 'p1')));
await mayNot('a player passes a gift off as the Narrator\'s grant', setDoc(doc(p1, `${R}/gifts/c`), gift('p1', 'p2', 'narrator')));
await may('the Narrator grants an item', setDoc(doc(nar, `${R}/gifts/d`), gift('nar', 'p1', 'narrator')));
await mayNot('a gift with no recipient', setDoc(doc(p1, `${R}/gifts/e`), { name: 'Rope', fromUid: 'p1' }));
await may('the recipient lists their gifts', getDocs(query(collection(p2, `${R}/gifts`), where('toUid', '==', 'p2'))));
await mayNot('a player lists every gift', getDocs(collection(p1, `${R}/gifts`)));
await mayNot('a player reads a gift meant for someone else', getDoc(doc(p1, `${R}/gifts/g1`)));
await mayNot('a player takes a gift meant for someone else', deleteDoc(doc(p1, `${R}/gifts/g1`)));
await may('the recipient accepts (deletes) it', deleteDoc(doc(p2, `${R}/gifts/g1`)));
await mayNot('a sender rewrites a gift already sent', updateDoc(doc(p1, `${R}/gifts/a`), { name: 'Gold' }));

/* ---- the board and shared maps ---- */
await may('a player reads the board', getDoc(doc(p1, `${R}/board/s1`)));
await mayNot('a player writes the board', setDoc(doc(p1, `${R}/board/s1`), { items: [1] }));
await may('the Narrator publishes the board', setDoc(doc(nar, `${R}/board/s1`), { items: [1] }));
await may('a player reads a map part', getDoc(doc(p1, `${R}/maps/m1/parts/0`)));
await mayNot('a player writes a map part', setDoc(doc(p1, `${R}/maps/m1/parts/0`), { b64: 'BB' }));
await may('the Narrator writes a map and its parts', Promise.all([
  setDoc(doc(nar, `${R}/maps/m2`), { parts: 1 }), setDoc(doc(nar, `${R}/maps/m2/parts/0`), { b64: 'CC' })]));

/* ---- moves ---- */
await may('a player writes their own move', setDoc(doc(p1, `${R}/moves/p1`), { x: 2, y: 2 }, { merge: true }));
await mayNot('a player writes another\'s move', setDoc(doc(p1, `${R}/moves/p2`), { x: 2 }));
await may('the Narrator reads every move', getDocs(collection(nar, `${R}/moves`)));

/* ---- loot (the party pile: anyone in the room) ---- */
await may('a player adds to the pile', addDoc(collection(p1, `${R}/loot`), { name: 'Coin' }));
await may('a player claims from the pile', deleteDoc(doc(p2, `${R}/loot/l1`)));
await mayNot('signed-out touches the pile', addDoc(collection(anon(), `${R}/loot`), { name: 'Coin' }));

/* ---- sheets (new in batch 16): the owner writes, the Narrator reads ---- */
await may('a player publishes their own sheet', setDoc(doc(p1, `${R}/sheets/p1`), { name: 'Ana', hp: 8, updatedAt: serverTimestamp() }));
await may('a player reads their own sheet', getDoc(doc(p1, `${R}/sheets/p1`)));
await mayNot('a player writes another\'s sheet', setDoc(doc(p1, `${R}/sheets/p2`), { name: 'x' }));
await mayNot('a player reads another\'s sheet', getDoc(doc(p2, `${R}/sheets/p1`)));
await mayNot('a player lists every sheet', getDocs(collection(p1, `${R}/sheets`)));
await may('the Narrator views a sheet', getDoc(doc(nar, `${R}/sheets/p1`)));
await may('the Narrator lists the sheets', getDocs(collection(nar, `${R}/sheets`)));
await mayNot('the Narrator edits a player\'s sheet', setDoc(doc(nar, `${R}/sheets/p1`), { hp: 0 }));
await may('a player takes their sheet off when leaving', deleteDoc(doc(p1, `${R}/sheets/p1`)));

/* ---- the journal (B6 and the threads) ---- */
const notes = (uid, list) => ({ [`notes.${uid}`]: list });
const thread = (uid, line) => ({ [`thread.${uid}`]: arrayUnion(line) });
await may('the Narrator reads the whole journal', getDocs(collection(nar, `${R}/journal`)));
await may('a player\'s query: the party\'s entries and their own', getDocs(query(collection(p1, `${R}/journal`), where('visibility', 'in', ['party', 'player:p1']))));
await mayNot('a player reads the whole journal', getDocs(collection(p1, `${R}/journal`)));
await mayNot('a player asks for another player\'s entries', getDocs(query(collection(p1, `${R}/journal`), where('visibility', '==', 'player:p2'))));
await may('a player reads a party entry', getDoc(doc(p1, `${R}/journal/party`)));
await may('a player reads their own entry', getDoc(doc(p1, `${R}/journal/mine`)));
await mayNot('a player reads another\'s entry', getDoc(doc(p1, `${R}/journal/theirs`)));
await may('a player writes their own notes', updateDoc(doc(p1, `${R}/journal/party`), notes('p1', [{ t: 'n' }])));
await mayNot('a player writes another\'s notes', updateDoc(doc(p1, `${R}/journal/party`), notes('p2', [{ t: 'n' }])));
await may('a player posts in the thread', updateDoc(doc(p1, `${R}/journal/party`), thread('p1', { id: 'l1', t: 'hi' })));
await mayNot('a player posts under another\'s thread key', updateDoc(doc(p1, `${R}/journal/party`), thread('p2', { id: 'l2', t: 'x' })));
await mayNot('a player edits the entry text', updateDoc(doc(p1, `${R}/journal/party`), { title: 'Mine now' }));
await mayNot('a player Shows an entry', updateDoc(doc(p1, `${R}/journal/party`), { shownAt: serverTimestamp() }));
await mayNot('a player notes on an entry they cannot read', updateDoc(doc(p1, `${R}/journal/theirs`), notes('p1', [{ t: 'n' }])));
await mayNot('a player makes an entry', setDoc(doc(p1, `${R}/journal/fake`), { title: 'x', visibility: 'party' }));
await may('the Narrator shares an entry with the party', setDoc(doc(nar, `${R}/journal/new`), { title: 'x', visibility: 'party' }));
await may('the Narrator shares one with one player', setDoc(doc(nar, `${R}/journal/new2`), { title: 'x', visibility: 'player:p2' }));
await mayNot('the Narrator writes an entry with no audience', setDoc(doc(nar, `${R}/journal/bad`), { title: 'x' }));
await mayNot('the Narrator writes a misspelt audience', setDoc(doc(nar, `${R}/journal/bad2`), { title: 'x', visibility: 'everyone' }));
await may('the Narrator Shows an entry', updateDoc(doc(nar, `${R}/journal/party`), { shownAt: serverTimestamp() }));
await may('the Narrator takes an entry back', deleteDoc(doc(nar, `${R}/journal/new`)));

/* ---- accounts ---- */
await may('an owner reads their character', getDoc(doc(p1, 'users/p1/characters/c1')));
await mayNot('another account reads it', getDoc(doc(p1, 'users/p2/characters/c1')));
await mayNot('the Narrator reads a player\'s account', getDoc(doc(nar, 'users/p1')));
await may('an owner writes deeper under their account', setDoc(doc(p1, 'users/p1/settings/ui'), { theme: 'dark' }));
await mayNot('another account writes there', setDoc(doc(p2, 'users/p1/settings/ui'), { theme: 'dark' }));

/* ---- moderation and analytics (unchanged; checked so the catch-all's going does not hide a gap) ---- */
await may('a player files a report', addDoc(collection(p1, 'reports'), { reportedBy: 'p1', status: 'open' }));
await mayNot('a report filed in another\'s name', addDoc(collection(p1, 'reports'), { reportedBy: 'p2', status: 'open' }));
await may('a player sends an analytics event', addDoc(collection(p1, 'analytics'), { e: 'open' }));
await mayNot('a player reads analytics', getDocs(collection(p1, 'analytics')));
await may('an admin reads analytics', getDocs(collection(adm, 'analytics')));
await may('a player writes their own auto-mod strike', setDoc(doc(p1, 'automodStrikes/p1'), { count: 1, lastStrikeAt: 1, lastReason: 'x' }));

/* ---- nothing else (the catch-all is gone) ---- */
await mayNot('a room collection no rule names', setDoc(doc(p1, `${R}/anything/x`), { a: 1 }));
await mayNot('a top-level collection no rule names', setDoc(doc(p1, 'anything/x'), { a: 1 }));
await mayNot('reading a collection no rule names', getDocs(collection(p1, 'anything')));

await env.cleanup();
console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
