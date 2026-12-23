/* The X-card at the table (S20, ruled 2026-12-01). The rule is
   scripts/check20/safety.js; this is the button in the top bar and the line
   across the screen.

   The X shows only in a room (sync.js turns it on when the room is live). A
   press raises it for every screen, this one at once. A player's OK hides it
   here only; the Narrator's Clear takes it down for everyone.

   Beside it, the raised hand (2026-12-01): a player's press raises or lowers
   their own; the Narrator sees who and lowers them all with one press. */

import { X_TEXT, xAt, xShowing, xRaise, xClear, keepDismissal, readXOk, saveXOk, handsUp, handIsUp, handRaise, handLower, handsClear, handsLine } from '../../scripts/check20/safety.js';
import { session, isPlayerMode, PLAYER_CHAR_ID } from './session.js';
import { state } from './state.js';
import { $, toast } from './dom.js';

const arc = () => window.__arc;
let room = null;      // the room document's safety field, as last heard
let dismissed = 0;    // the X this screen said OK to
let localAt = 0;      // this screen's own press, until the server's time replaces it
let hands = null;     // the room document's `hands` field, as last heard
let handsSeen = new Set();   // uids already up, so a toast is for a new hand only

/** The room is live (true) or gone (false): the button shows or hides. */
export function setXCardLive(on) {
  const b = $('xCardBtn');
  if (b) b.hidden = !on;
  const h = $('handBtn');
  if (h) h.hidden = !on;
  if (on) dismissed = readXOk(session.room);
  if (!on) { room = null; hands = null; handsSeen = new Set(); paint(); paintHands(); }
}

/** From the room listener: the room document's `safety` and `hands` fields. */
export function takeSafety(safety, roomHands) {
  takeHands(roomHands);
  // A press from this screen reads back with no time until the server stamps it.
  if (safety && safety.at == null && xAt(room)) return;
  const next = { safety: safety || null };
  if (localAt) { dismissed = keepDismissal(dismissed, localAt, next); localAt = 0; }
  room = next;
  paint();
}

function banner() {
  let el = $('xCardBanner');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'xCardBanner';
  el.className = 'xcard-banner';
  el.setAttribute('role', 'alert');
  el.hidden = true;
  document.body.appendChild(el);
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-x]');
    if (!b) return;
    if (b.dataset.x === 'ok') { dismissed = xAt(room); saveXOk(session.room, dismissed); paint(); }
    if (b.dataset.x === 'clear') clear();
  });
  return el;
}

function paint() {
  const showing = xShowing(room, dismissed);
  const el = showing || $('xCardBanner') ? banner() : null;
  if (!el) return;
  el.hidden = !showing;
  if (!showing) return;
  el.innerHTML = `<span class="xcard-mark" aria-hidden="true">X</span>
    <span class="xcard-text">${X_TEXT}</span>
    ${isPlayerMode()
      ? '<button type="button" class="xcard-btn" data-x="ok">OK</button>'
      : '<button type="button" class="xcard-btn" data-x="clear" title="Take it down for everyone">Clear</button>'}`;
}

async function raise() {
  const a = arc();
  if (!a?.db || !session.room) return;
  // Up here at once; the room's answer replaces this with the server's time.
  room = { safety: { at: Date.now() } };
  localAt = xAt(room);
  dismissed = 0;
  paint();
  try {
    await a.updateDoc(a.doc(a.db, 'rooms', session.room), xRaise(a.serverTimestamp()));
  } catch (err) {
    console.warn('[gaslight] X-card:', err);
    toast('The X-card did not reach the room. Say it out loud.');
  }
}

async function clear() {
  const a = arc();
  if (isPlayerMode() || !a?.db || !session.room) return;
  room = null;
  paint();
  try {
    await a.updateDoc(a.doc(a.db, 'rooms', session.room), xClear());
  } catch (err) {
    console.warn('[gaslight] X-card clear:', err);
    toast('That did not reach the room. Are you still connected?');
  }
}

/* ---- the raised hand ---- */

function takeHands(next) {
  hands = { hands: next || null };
  const up = handsUp(hands);
  /* The Narrator hears of a new hand; a player sees it on the button. */
  if (!isPlayerMode()) {
    const fresh = up.filter(h => !handsSeen.has(h.uid));
    if (fresh.length && session.room) toast(`${handsLine(fresh)} raised a hand`);
  }
  handsSeen = new Set(up.map(h => h.uid));
  paintHands();
}

function paintHands() {
  const b = $('handBtn');
  if (!b) return;
  const up = handsUp(hands);
  const mine = isPlayerMode() && handIsUp(hands, arc()?.uid);
  const lit = isPlayerMode() ? mine : up.length > 0;
  b.classList.toggle('on', lit);
  b.innerHTML = `&#9995;${up.length ? `<small>${up.length}</small>` : ''}`;
  b.title = isPlayerMode()
    ? (mine ? 'Lower your hand' : 'Raise your hand to be heard next') + (up.length ? `. Up: ${handsLine(up)}` : '')
    : (up.length ? `Hands up: ${handsLine(up)}. Press to lower them all.` : 'No hands up');
  b.setAttribute('aria-pressed', String(lit));
}

async function pressHand() {
  const a = arc();
  if (!a?.db || !a.uid || !session.room) return;
  let change;
  if (isPlayerMode()) {
    const name = state.chars.find(c => c.id === PLAYER_CHAR_ID)?.name || a.user?.displayName || 'A player';
    change = handIsUp(hands, a.uid) ? handLower(a.uid) : handRaise(a.uid, name, a.serverTimestamp());
  } else {
    if (!handsUp(hands).length) return;
    change = handsClear();
  }
  try { await a.updateDoc(a.doc(a.db, 'rooms', session.room), change); }
  catch (err) { console.warn('[gaslight] hand:', err); toast('That did not reach the room. Are you still connected?'); }
}

export function initXCard() {
  const b = $('xCardBtn');
  if (b) b.onclick = raise;
  const h = $('handBtn');
  if (h) h.onclick = pressHand;
}
