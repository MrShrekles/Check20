/* The X-card at the table (S20, ruled 2026-12-01). The rule is
   scripts/check20/safety.js; this is the button in the top bar and the line
   across the screen.

   The X shows only in a room (sync.js turns it on when the room is live). A
   press raises it for every screen, this one at once. A player's OK hides it
   here only; the Narrator's Clear takes it down for everyone. */

import { X_TEXT, xAt, xShowing, xRaise, xClear, keepDismissal } from '../../scripts/check20/safety.js';
import { session, isPlayerMode } from './session.js';
import { $, toast } from './dom.js';

const arc = () => window.__arc;
let room = null;      // the room document's safety field, as last heard
let dismissed = 0;    // the X this screen said OK to
let localAt = 0;      // this screen's own press, until the server's time replaces it

/** The room is live (true) or gone (false): the button shows or hides. */
export function setXCardLive(on) {
  const b = $('xCardBtn');
  if (b) b.hidden = !on;
  if (!on) { room = null; paint(); }
}

/** From the room listener: the room document's `safety` field. */
export function takeSafety(safety) {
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
    if (b.dataset.x === 'ok') { dismissed = xAt(room); paint(); }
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

export function initXCard() {
  const b = $('xCardBtn');
  if (b) b.onclick = raise;
}
