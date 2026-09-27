/* The Party tab: a compact, always-visible roster.

   Its job is the glance — who is hurt, who is conditioned, whose token is
   where. Clicking a row sets that character in the map-side rail. */

import { state } from './state.js';
import { isPlayerMode, PLAYER_CHAR_ID, startPlayerCharacter } from './session.js';
import { inTheRoom } from './sync.js';
import { $, esc, safeColor, toast } from './dom.js';
import { woundsMax, reconcile } from './character.js';
import { newDraft, isDraft } from './creator.js';
import { MAJOR } from './conditions.js';
import { renderSpeakers } from './chat.js';
import { setActiveCharacter, activeCharacterId } from './sheet.js';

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

export function renderRoster() {
  syncAddButton();
  const list = $('charList');
  list.innerHTML = '';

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
      </span>`;
    row.addEventListener('click', () => setActiveCharacter(ch));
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
    const el = document.createElement('div');
    el.className = 'rosterrow present' + (known ? ' known' : '');
    el.title = known ? 'At the table' : 'Joined, with no token on the map yet';
    const show = !(isPlayerMode() || state.playerView);
    el.innerHTML = `
      <span class="rdot live"></span>
      <span class="rname">${esc(p.name)}</span>
      ${show && Number.isFinite(p.woundsCur)
      ? `<span class="rhp">${p.woundsCur}/${p.woundsMax ?? '?'}</span>`
      : '<span class="rhp hidden">&mdash;</span>'}
      <span class="rmeta"><span class="rjoined">${known ? '' : 'no token'}</span></span>`;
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
