/* The Party tab: a compact, always-visible roster.

   Its job is the glance — who is hurt, who is conditioned, whose token is
   where. Clicking a row sets that character in the map-side rail. */

import { state } from './state.js';
import { isPlayerMode, PLAYER_CHAR_ID, startPlayerCharacter } from './session.js';
import { $, esc, safeColor, toast } from './dom.js';
import { woundsMax, reconcile } from './character.js';
import { newDraft, isDraft } from './creator.js';
import { MAJOR } from './conditions.js';
import { renderSpeakers } from './chat.js';
import { setActiveCharacter, activeCharacterId, placeToken } from './sheet.js';
import { inTheRoom, placeTokenForPlayer } from './sync.js';
import { renderPartyGroup } from './partypanel.js';
import { viewPlayerSheet } from './sheetwin.js';
import { openWhisper } from './whisper.js';

/* What a player may read of somebody else.

   The hover plate already refuses another token's wounds, on the grounds that
   how hurt the Brute is is the narrator's to tell them. A roster that printed
   the same numbers in a list would have made that refusal decorative, so the
   same rule applies here: a player sees who is at the table, their colour and
   their conditions, and their own numbers only.

   The narrator sees everything, and `state.playerView` counts as a player so
   the preview is honest. */
const numbersVisible = ch =>
  !(isPlayerMode() || state.playerView) || ch.id === PLAYER_CHAR_ID;

/* ---- putting somebody on the map ----

   Only the narrator places tokens, and before this they could only do it from
   inside a character's sheet - three clicks away from the list that tells you
   who has no token yet. Worse, somebody who joined from the companion app
   could not be placed at all: they write their name into the room and never
   touch `moves`, so the row said "no token" and there was nothing to press.

   The button says which of the two things it will do. A character already on
   the map cannot be placed twice - one body each - so for them it fetches the
   token they have instead, which is the other thing a narrator wants from this
   list and was previously only on the sheet. */
const onMap = ch => state.items.some(i => i.kind === 'token' && i.charId === ch.id);
const uidOnMap = uid => state.items.some(i => i.kind === 'token' && i.playerUid === uid);

function placeBtn(here, title) {
  return `<button class="rplace" data-place title="${esc(title)}">${here ? 'Bring' : 'Place'}</button>`;
}

export function renderRoster() {
  syncAddButton();
  renderPartyGroup();
  const list = $('charList');
  list.innerHTML = '';
  // Player view counts as a player, so the preview does not show a control a
  // player will never have.
  const narrating = !(isPlayerMode() || state.playerView);

  const here = inTheRoom();
  if (!state.chars.length && !here.length) {
    list.innerHTML = '<div class="hint" style="text-align:center;padding:20px 0">No characters yet. Add the party and key NPCs here.</div>';
    return;
  }

  for (const ch of state.chars) {
    reconcile(ch);
    const wm = woundsMax(ch);
    const hp = ch.res.hp.current;
    const pct = Math.max(0, Math.min(100, hp / wm * 100));
    const cls = hp <= 0 ? ' down' : hp < wm / 2 ? ' hurt' : '';
    const draft = isDraft(ch);

    const row = document.createElement('div');
    row.className = 'rosterrow' + (ch.id === activeCharacterId() ? ' set' : '');
    row.title = 'Set this character in the rail';
    row.innerHTML = `
      <span class="rdot" style="background:${safeColor(ch.color)}"></span>
      <span class="rname">${esc(ch.name || (draft ? 'New character' : 'Unnamed'))}</span>
      ${draft
        ? '<span class="rhp creating">creating…</span>'
        : numbersVisible(ch)
          ? `<span class="rhp${cls}">${hp}/${wm}</span>`
          : '<span class="rhp hidden" title="The narrator tells you how hurt they look">&mdash;</span>'}
      <span class="rmeta">
        <span class="rbar">${numbersVisible(ch) ? `<i style="width:${pct}%"></i>` : ''}</span>
        <span class="rconds">${(ch.conditions || []).slice(0, 4)
        .map(c => `<span class="cpip${MAJOR.has(c) ? ' major' : ''}" title="${esc(c)}">${esc(c)}</span>`).join('')}
        ${(ch.conditions || []).length > 4 ? `<span class="cpip">+${ch.conditions.length - 4}</span>` : ''}</span>
        ${narrating && !draft ? placeBtn(onMap(ch),
        onMap(ch) ? 'Bring their token to the centre of the view'
          : 'Put their token at the centre of the view') : ''}
      </span>`;
    row.addEventListener('click', () => setActiveCharacter(ch));
    /* The row sets the character in the rail, so the button has to say it
       meant the button. */
    row.querySelector('[data-place]')?.addEventListener('click', ev => {
      ev.stopPropagation();
      placeToken(ch);
      renderRoster();
    });
    list.appendChild(row);
  }

  /* Who is actually connected, from the room's own `players` collection — the
     one the companion app writes when someone joins from their phone. It is
     presence and a summary, not a character: the character itself lives on
     their device. A name here with no matching row above is somebody who has
     joined and whose token the narrator has not placed yet. */
  if (!here.length) return;

  const head = document.createElement('div');
  head.className = 'rosterhead';
  head.innerHTML = `In the room <b>${here.length}</b>`;
  list.appendChild(head);

  for (const p of here) {
    const known = state.chars.some(c => (c.name || '').toLowerCase() === p.name.toLowerCase());
    const mapped = uidOnMap(p.uid);
    const el = document.createElement('div');
    el.className = 'rosterrow present' + (known ? ' known' : '');
    el.title = mapped ? 'On the map' : 'Joined, with no token on the map yet';
    el.innerHTML = `
      <span class="rdot live"></span>
      <span class="rname">${esc(p.name)}</span>
      ${narrating && Number.isFinite(p.woundsCur)
      ? `<span class="rhp">${p.woundsCur}/${p.woundsMax ?? '?'}</span>`
      : '<span class="rhp hidden">&mdash;</span>'}
      <span class="rmeta">
        <span class="rjoined">${mapped ? '' : 'no token'}</span>
        <span class="rgap"></span>
        ${narrating ? `<button class="rplace" data-whisper title="Write to this player only. No line in the chat.">Whisper</button>` : ''}
        ${narrating ? `<button class="rplace" data-sheet title="Read this player's sheet, as of their last update">View sheet</button>` : ''}
        ${narrating ? placeBtn(mapped,
        mapped ? 'Bring their token to the centre of the view'
          : 'Put a token on the map for them. They will see it arrive.') : ''}
      </span>`;
    el.querySelector('[data-sheet]')?.addEventListener('click', ev => {
      ev.stopPropagation();
      viewPlayerSheet(p.uid, p.name);
    });
    el.querySelector('[data-whisper]')?.addEventListener('click', ev => {
      ev.stopPropagation();
      openWhisper(p.uid, p.name);
    });
    el.querySelector('[data-place]')?.addEventListener('click', ev => {
      ev.stopPropagation();
      placeTokenForPlayer(p.uid, { name: p.name });
      renderRoster();
    });
    list.appendChild(el);
  }
}

export function initRoster() {
  $('charAdd').onclick = () => {
    /* A player builds themselves and nobody else, so theirs goes through the
       session's own path — which gives it PLAYER_CHAR_ID, the id that binds a
       character to its token and keeps the narrator's board from replacing
       it. A narrator builds anyone. */
    if (isPlayerMode()) {
      const ch = startPlayerCharacter();
      if (!ch) return toast('You already have a character at this table.');
      renderRoster(); renderSpeakers(); setActiveCharacter(ch);
      return;
    }
    // Opens the guided build; its first step offers a blank character instead.
    const ch = newDraft(state.chars.length);
    state.chars.unshift(ch);
    renderRoster();
    renderSpeakers();
    setActiveCharacter(ch);
  };

  syncAddButton();
}

/* A player may add exactly one character: their own. The button says so by
   going away once they have it, rather than by refusing when pressed. */
export function syncAddButton() {
  const btn = $('charAdd');
  if (!btn) return;
  if (!isPlayerMode()) { btn.hidden = false; return; }
  const has = state.chars.some(c => c.id === PLAYER_CHAR_ID);
  btn.hidden = has;
  btn.textContent = '+ Make your character';
}
