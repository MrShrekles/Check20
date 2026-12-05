/* The menu on a token (S17): how it looks, where it stands, and its note.

   The left-click card is for play; this is for setting a token up. One menu
   for every token: a character, a Companion player, a monster, a plain one.
   It opens where the pointer is, from a right click or a long press
   (tools.js) or from a card's ⋯ and note buttons, and shuts on any press
   outside it or on Escape.

   What it offers is tokenMenuParts (itemflags.js): the Narrator gets Flip,
   Style, Height, Narrator only, the note, and Wounds' most on a monster or
   stat-block token; a player gets Flip, Style and
   their own note, on their own token only. */

import { state } from './state.js';
import { $, esc, safeColor } from './dom.js';
import { view, requestDraw } from './view.js';
import { isPlayerMode, PLAYER_CHAR_ID } from './session.js';
import { tokenMenuParts, stepHeight, narratorOnlyHTML, wireNarratorOnly } from './itemflags.js';
import { noteHTML, wireNote, noteReadable, playerNoteHTML, wirePlayerNote } from './tokennote.js';
import { readableNotes, noteMark } from '../../scripts/check20/tokennotes.js';
import { showPopFor, narratorOnlyChanged } from './props.js';
import { publishMyNote, publishMyFlip, publishSoon } from './sync.js';
import { remember, flipAction } from './undo.js';
import { setFlip } from './tokenart.js';
import { moveStamp } from './movesync.js';
import { fixtureShape, fixtureSpec } from './fixtures.js';

let openId = null;
/* Set when a card's ⋯ opened the menu: the way back to that card. The menu's
   own ⋯ is lit while it is set, and pressing it shuts the menu and puts the
   card back as it was. */
let back = null;

/** Player view is a preview, so it reads as a player does. */
const asPlayer = () => isPlayerMode() || state.playerView;
const partsFor = it => tokenMenuParts(it, {
  playerMode: isPlayerMode(), playerView: state.playerView, ownCharId: PLAYER_CHAR_ID,
});

/* By id, not by reference: a board arriving swaps every item for a new one. */
const current = () => state.items.find(i => i.id === openId) || null;

/** Shut it. True when it was open, so Escape can stop there. */
export function hideTokenMenu() {
  const el = $('tokenMenu');
  if (!el || openId === null) return false;
  // A note being typed commits on blur, which has to happen before it goes.
  if (el.contains(document.activeElement)) document.activeElement.blur();
  openId = null;
  back = null;
  el.classList.remove('on');
  el.innerHTML = '';
  return true;
}

/**
 * Open the menu on a token.
 *
 * @param {object} it
 * @param {object} [opts]
 * @param {number} [opts.x]  where, in stage pixels
 * @param {number} [opts.y]
 * @param {boolean} [opts.note]  put the caret in the note
 * @param {Function} [opts.back]  puts the card it came from back (the menu's ⋯)
 * @returns {boolean} false when this viewer has no menu on that token
 */
export function openTokenMenu(it, { x = 0, y = 0, note = false, back: backTo = null } = {}) {
  hideTokenMenu();
  const el = $('tokenMenu');
  if (!el || !partsFor(it)) return false;
  openId = it.id;
  back = backTo;
  draw(el, it);
  el.classList.add('on');
  // Placed once it has a size, so it can be kept inside the stage.
  el.style.left = Math.max(6, Math.min(view.W - el.offsetWidth - 6, x)) + 'px';
  el.style.top = Math.max(6, Math.min(view.H - el.offsetHeight - 6, y)) + 'px';
  if (note) el.querySelector('[data-note], [data-pnote]')?.focus();
  return true;
}

/* A placed object (furniture, a chest) is named by what it is. */
const titleOf = it => it.kind === 'fixture'
  ? (fixtureSpec(fixtureShape(it).type)?.label || 'Object')
  : it.name || 'Token';

function draw(el, it) {
  const parts = partsFor(it);
  const player = asPlayer();
  const readable = noteReadable(it, player, PLAYER_CHAR_ID);
  /* The Narrator's note is the Narrator's to write; a player reads it on their
     own token and writes one of their own beside it (B14b). */
  const notes = noteHTML(it, { editable: !player, readable })
    + playerNoteHTML(it, { editable: player && it.charId === PLAYER_CHAR_ID, readable });
  const eye = narratorOnlyHTML(it, parts.narratorOnly);

  el.innerHTML = `
    <div class="tchead">
      <span class="rdot" style="background:${safeColor(it.color)}"></span>
      <b class="tcname">${esc(titleOf(it))}</b>
      ${back ? `<button type="button" class="icobtn tcmore lit" data-tm="back" aria-pressed="true" title="Back to the card" aria-label="Back to the card">
        <svg viewBox="0 0 24 24"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg>
      </button>` : ''}
      <button class="icobtn" data-tm="close" title="Close">
        <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>
    <div class="tmgroup">Look</div>
    <div class="tcbtns">
      ${parts.flip ? `<button class="tbbtn${it.flip ? ' lit' : ''}" data-tm="flip" aria-pressed="${it.flip === true}"
        title="Mirror the picture left to right">Flip</button>` : ''}
      ${parts.style ? '<button class="tbbtn tb-style" data-tm="style" title="Mark, colour and size">Style...</button>' : ''}
    </div>
    ${parts.height || eye ? '<div class="tmgroup">Place</div>' : ''}
    ${parts.height ? `<div class="tcrow">
      <span class="tclbl">Height</span>
      <button class="tcstep" data-tm="down" title="Down">&minus;</button>
      <span class="tcval${it.elev ? ' aloft' : ''}">${it.elev ? `${it.elev > 0 ? '+' : ''}${it.elev}` : 'ground'}</span>
      <button class="tcstep" data-tm="up" title="Up">+</button>
    </div>` : ''}
    ${eye ? `<div class="tcrow"><span class="tclbl">Narrator only</span>${eye}</div>` : ''}
    ${!player && (it.monster || it.stat) ? `<div class="tmgroup">Wounds</div>
    <div class="tcrow">
      <span class="tclbl">Most</span>
      <input type="number" min="0" class="tcmax" data-tm-max placeholder="none" value="${it.hpMax || ''}"
        title="Wounds this one has. Leave it empty to keep a tally instead.">
    </div>` : ''}
    ${notes ? `<div class="tmgroup">Note</div>${notes}` : ''}`;

  wireNote(el, it, () => { publishSoon(); requestDraw(); });
  wirePlayerNote(el, it, text => { publishMyNote(text); requestDraw(); });
  wireNarratorOnly(el, it, narratorOnlyChanged);
  // Wounds' most, moved here from the monster and stat cards (2026-11-30).
  el.querySelector('[data-tm-max]')?.addEventListener('change', e => {
    const n = Math.max(0, Math.round(+e.target.value || 0));
    if (n) it.hpMax = n; else delete it.hpMax;
    publishSoon();
    requestDraw();
  });
}

function act(a, el, it) {
  if (a === 'close') return hideTokenMenu();
  // The ⋯ pressed again: the menu goes and the card it came from returns.
  if (a === 'back') { const to = back; hideTokenMenu(); return to?.(); }
  // The Style panel, as the card's button opened it.
  if (a === 'style') { hideTokenMenu(); return showPopFor(it); }
  if (a === 'flip') {
    setFlip(it, !it.flip, moveStamp(Date.now(), it.flipAt));
    // A player's flip goes to the room; the Narrator's is one undo.
    if (isPlayerMode()) publishMyFlip(it);
    else { remember(flipAction(it)); publishSoon(); }
  } else if (a === 'up' || a === 'down') {
    stepHeight(it, a === 'up' ? 1 : -1, state.scale?.per);
    publishSoon();
  } else return;
  requestDraw();
  draw(el, it);
}

/** Wire the menu once: its buttons, and any press outside it shutting it. */
export function initTokenMenu() {
  const el = $('tokenMenu');
  if (!el) return;
  el.addEventListener('click', e => {
    const a = e.target.closest('[data-tm]')?.dataset.tm;
    const it = current();
    if (!a) return;
    if (!it) return void hideTokenMenu();
    act(a, el, it);
  });
  document.addEventListener('pointerdown', e => {
    if (openId !== null && !el.contains(e.target)) hideTokenMenu();
  }, true);
}

/* ---- the two buttons a card's head carries ---- */

/**
 * A note mark when the viewer may read a note on this token, and ⋯ for the
 * menu. Hovering the mark shows the text.
 */
export function menuButtonsHTML(it) {
  if (!partsFor(it)) return '';
  const mark = noteMark(readableNotes(it, asPlayer(), PLAYER_CHAR_ID));
  return `${mark ? `<button type="button" class="icobtn tcnotebtn" data-tm-note title="${esc(mark.full)}" aria-label="Note">
        <svg viewBox="0 0 24 24"><path d="M5 3h10l4 4v14H5z"/><path d="M8 11h8M8 15h6"/></svg>
      </button>` : ''}
      <button type="button" class="icobtn tcmore" data-tm-more title="Flip, style, height, note" aria-label="Token menu">
        <svg viewBox="0 0 24 24"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg>
      </button>`;
}

/**
 * Wire them. `close` shuts the card, and the menu opens where it was.
 * `reopen` shows the card again: the menu's own ⋯ calls it.
 */
export function wireMenuButtons(card, it, close, reopen = null) {
  const open = note => {
    const x = card.offsetLeft, y = card.offsetTop;
    close();
    openTokenMenu(it, { x, y, note, back: reopen && (() => reopen(it)) });
  };
  card.querySelector('[data-tm-more]')?.addEventListener('click', () => open(false));
  card.querySelector('[data-tm-note]')?.addEventListener('click', () => open(true));
}
