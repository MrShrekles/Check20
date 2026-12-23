/* S20: safety signals, the X-card and the Narrator whisper (ruled 2026-12-01).
 *
 *   node tests/s20-safety.test.mjs
 *
 * scripts/check20/safety.js is pure: when the X shows, what a press and a
 * clear write, what a whisper is and who answered it. The buttons and the
 * banner are wiring, checked by reading the files; the screens are on the
 * list in docs/notes/s20-safety.md.
 */

import {
  X_TEXT, X_FRESH_MS, xAt, xShowing, xRaise, xClear,
  WHISPERS, WHISPER_TITLE, WHISPER_MAX, isWhisper, whisperEntry, whisperReplies, keepDismissal,
  handsUp, handIsUp, handRaise, handLower, handsClear, handsLine, readXOk, saveXOk,
} from '../../scripts/check20/safety.js';
import { visibilityOf, canSee } from '../../scripts/check20/journalvis.js';
import { readFileSync } from 'node:fs';

let pass = 0, fail = 0;
const fails = [];
const is = (actual, expected, what) => {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) pass++; else { fail++; fails.push(`${what}\n    got      ${a}\n    expected ${e}`); }
};
const ok = (cond, what) => { if (cond) pass++; else { fail++; fails.push(what); } };
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

/* ---- the X ---- */
{
  const now = 1_000_000_000;
  const up = { safety: { at: now - 1000 } };
  is(xAt(up), now - 1000, 'the time it went up');
  is(xAt({}), 0, 'no field: down');
  is(xAt({ safety: null }), 0, 'cleared: down');
  ok(xShowing(up, 0, now), 'raised shows');
  ok(!xShowing(up, now - 1000, now), 'OK on this screen hides that one');
  ok(xShowing({ safety: { at: now - 10 } }, now - 1000, now), 'a new X shows again after an OK');
  ok(!xShowing({ safety: { at: now - X_FRESH_MS - 1 } }, 0, now), 'an old X nobody cleared does not open next week');
  ok(xShowing({ safety: { at: { toMillis: () => now - 5 } } }, 0, now), 'reads a Firestore time');
  const stamp = { server: true };
  is(xRaise(stamp), { safety: { at: stamp } }, 'a press writes a time only');
  ok(!JSON.stringify(xRaise(stamp)).match(/uid|name|by/), 'nothing says who pressed it');
  is(xClear(), { safety: null }, 'a clear takes it down for everyone');
  ok(X_TEXT.includes('X-card') && !/—/.test(X_TEXT), 'the line');
}

/* ---- the whisper ---- */
{
  const j = whisperEntry({ id: 'w1', uid: 'u1', name: 'Bryn', text: '  The door is a lie.  ' });
  is(j.folder, WHISPERS, 'filed under Whispers');
  is(j.title, WHISPER_TITLE, 'its title');
  is(j.body, 'The door is a lie.', 'the text, trimmed');
  is(visibilityOf(j), 'player:u1', 'shared with that player only');
  is(j.shareName, 'Bryn', 'named for the journal');
  ok(canSee(j, { uid: 'u1' }) && !canSee(j, { uid: 'u2' }), 'they read it; nobody else does');
  ok(isWhisper(j) && isWhisper({ folder: WHISPERS }) && !isWhisper({ folder: 'Handouts' }) && !isWhisper(null), 'isWhisper');
  is(whisperEntry({ id: 'w', uid: 'u1', text: '   ' }), null, 'nothing to say: no whisper');
  is(whisperEntry({ id: 'w', uid: '', text: 'hi' }), null, 'nobody to say it to: no whisper');
  is(whisperEntry({ id: 'w', uid: 'u', text: 'x'.repeat(WHISPER_MAX + 50) }).body.length, WHISPER_MAX, 'capped');

  const data = { thread: {
    nar: [{ id: 'a', who: 'Narrator', text: 'Psst', at: 1 }],
    u1: [{ id: 'b', who: 'Bryn', text: 'What?', at: 2 }, { id: 'c', who: 'Bryn', text: 'Oh.', at: 5 }],
  } };
  is(whisperReplies(data, 'nar'), { count: 2, who: 'Bryn', at: 5 }, 'two replies, Bryn last, at 5');
  is(whisperReplies({}, 'nar'), { count: 0, who: 'A player', at: 0 }, 'none yet');
  // Past the 40-line cap the count stays put; the newest time still moves (review 2026-12-01).
  const capped = { thread: { u1: Array.from({ length: 40 }, (_, i) => ({ id: 'l' + i, who: 'Bryn', text: 'x', at: i + 10 })) } };
  ok(whisperReplies(capped, 'nar').at === 49, 'the newest time, for the Narrator\'s toast');
  // An OK given to this screen's own press time carries over to the server's.
  is(keepDismissal(1000, 1000, { safety: { at: 1500 } }), 1500, 'OK on the local time follows to the server time');
  is(keepDismissal(0, 1000, { safety: { at: 1500 } }), 0, 'no OK, nothing carried');
  is(keepDismissal(900, 1000, { safety: { at: 1500 } }), 900, 'an OK to an older X stays as it was');
  is(keepDismissal(1000, 0, { safety: { at: 1500 } }), 1000, 'not this screen\'s press: unchanged');
}

/* ---- wiring ---- */
{
  const bridge = read('../../scripts/check20/bridge.js');
  ok(bridge.includes("import * as safety from './safety.js'") && /loyalty, safety, (initclaim, )?\.\.\.mood/.test(bridge), 'the Companion reaches it as Check20.safety');
  const cards = read('../../scripts/chat-cards.js');
  ok(cards.includes('function openHandoutPopup(title, body, opts = {})') && cards.includes('handout-popup-reply'), 'the shared pop-up takes a kicker and a Reply');
  const pop = cards.slice(cards.indexOf('function openHandoutPopup('), cards.indexOf('function fillHandoutPopup('));
  ok(/if \(dlg\.open\) \{ dlg\._queue\.push\(\{ title, body, opts \}\); return; \}/.test(pop), 'a pop-up that arrives while one is open waits instead of wiping it');
  ok(/addEventListener\('close'[\s\S]*?dlg\._queue\.shift\(\)[\s\S]*?fillHandoutPopup\(dlg, next\.title, next\.body, next\.opts\)/.test(pop), 'the next waiting pop-up shows, with its own opts, when the open one closes');
  const fill = cards.slice(cards.indexOf('function fillHandoutPopup('));
  ok(fill.indexOf(".handout-popup-reply input').value = ''") > 0 && fill.indexOf(".handout-popup-sent').hidden = true") > 0, 'each pop-up starts with an empty reply and no note');
  const table = read('../table.html');
  ok(/id="xCardBtn"[^>]*hidden/.test(table), 'the table has the X, hidden until a room');
  const html = read('../../companion/active-sheet.html');
  ok(/id="btn-xcard"[^>]*hidden/.test(html), 'the Companion has the X, hidden until a room');
  const sync = read('../scripts/sync.js');
  is((sync.match(/takeSafety\(/g) || []).length, 2, 'both room listeners wear the X');
  is((sync.match(/setXCardLive\(true\)/g) || []).length, 2, 'the X shows when the room is live, for a player and the Narrator');
  ok(sync.includes('setXCardLive(false)'), 'and hides when it stops');
  const sheet = read('../../scripts/active-sheet.js');
  ok(sheet.includes('wearXCard(data.safety)') && sheet.includes("kicker: 'Whisper'"), 'the Companion wears the X and answers a whisper');
  const jsync = read('../scripts/journalsync.js');
  ok(jsync.includes("kicker: 'Whisper'") && jsync.includes('answered your whisper'), 'the table answers a whisper, and the Narrator hears');
  const journal = read('../scripts/journal.js');
  const send = journal.slice(journal.indexOf('export async function sendWhisper'), journal.indexOf('export function initJournal() {'));
  ok(send.includes('showEntry(j)') && !send.includes('postNote'), 'a whisper is Shown with no chat line');
  ok(read('../scripts/roster.js').includes('openWhisper(p.uid, p.name)'), 'Whisper on a room player\'s row');
  ok(read('../scripts/partypanel.js').includes('data-whisper-uid'), 'and on the Party roster the Narrator sheet draws');
  const enc = read('../scripts/nsheetencounter.js');
  ok(enc.includes('function unseen(it)') && (enc.match(/unseen\(it\)/g) || []).length >= 3, 'hidden tokens sit out Damage all and roll for all');
  ok(cards.includes('await dlg._reply(text)') && cards.includes('did not reach the Narrator'), 'Sent only when the reply reached the room');
}

/* ---- the raised hand (2026-12-01) ---- */
{
  const now = 1_000_000_000;
  const room = { hands: { b: { name: 'Bo', at: now - 500 }, a: { name: 'Ana', at: now - 900 }, gone: null, old: { name: 'Old', at: now - X_FRESH_MS - 1 } } };
  is(handsUp(room, now).map(h => h.name), ['Ana', 'Bo'], 'hands up, oldest first; lowered and stale ones left out');
  ok(handIsUp(room, 'b', now) && !handIsUp(room, 'gone', now), 'whose hand is up');
  is(handsLine(handsUp(room, now)), 'Ana, Bo', 'the names on one line');
  is(handsUp({ hands: { c: { name: 'Cy', at: null } } }, now).map(h => h.at), [now], 'a press not yet stamped counts as now');
  is(handRaise('u1', 'Cy', 'T'), { 'hands.u1': { name: 'Cy', at: 'T' } }, 'a raise writes only its own key');
  is(handLower('u1'), { 'hands.u1': null }, 'a lower clears only its own key');
  is(handsClear(), { hands: null }, 'the Narrator lowers them all');
  is(handsUp(null, now), [], 'no room, no hands');
  ok(read('../table.html').includes('id="handBtn"') && read('../../companion/active-sheet.html').includes('id="btn-hand"'), 'the hand sits beside the X in both apps');
}

/* ---- OK is remembered per room (2026-12-23) ---- */
{
  const m = new Map(), store = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) };
  is(readXOk('ABCD', store), 0, 'nothing said OK yet');
  saveXOk('ABCD', 1234, store);
  is(readXOk('ABCD', store), 1234, 'the OK survives a reload');
  is(readXOk('WXYZ', store), 0, 'another room is its own');
  ok(!xShowing({ safety: { at: 1234 } }, readXOk('ABCD', store), 1234 + 1000), 'a remembered OK keeps that X hidden');
  ok(xShowing({ safety: { at: 5678 } }, readXOk('ABCD', store), 5678 + 1000), 'a new X still shows');
  saveXOk('ABCD', 0, store);
  is(readXOk('ABCD', store), 0, 'clearing forgets it');
  is(readXOk('ABCD', { getItem() { throw new Error('blocked'); } }), 0, 'blocked storage reads as none');
  ok(read('../scripts/xcard.js').includes('saveXOk(session.room') && read('../../scripts/active-sheet.js').includes('saveXOk(_xCode'), 'both apps keep the OK');
}

console.log(`${pass} passed, ${fail} failed`);
for (const f of fails) console.log('FAIL: ' + f);
process.exit(fail ? 1 : 0);
