/* The card that shows them. */

import { $ } from './dom.js';
import { isPlayerMode } from './session.js';
import { HOTKEYS } from './keymap.js';

/* ---- the card ---- */

let open = false;

export const hotkeysOpen = () => open;

export function hideHotkeys() {
  open = false;
  const el = $('hotkeyCard');
  if (el) el.hidden = true;
}

export function toggleHotkeys() {
  open ? hideHotkeys() : showHotkeys();
}

export function showHotkeys() {
  const el = $('hotkeyCard');
  if (!el) return;
  const player = isPlayerMode();

  /* A player is shown what a player has. Listing the narrator's keys and then
     refusing them is worse than not listing them. */
  const groups = HOTKEYS
    .map(([name, rows]) => [name, rows.filter(r => !player || r[2])])
    .filter(([, rows]) => rows.length);

  el.innerHTML = `
    <div class="hkhead">
      <h3>Keys</h3>
      <button class="icobtn" data-hk="close" title="Close (Esc)">
        <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>
    <div class="hkgrid">
      ${groups.map(([name, rows]) => `
        <div class="hkgroup">
          <h4>${name}</h4>
          ${rows.map(([key, what]) => `
            <div class="hkrow">
              <kbd>${key}</kbd><span>${what}</span>
            </div>`).join('')}
        </div>`).join('')}
    </div>
    <div class="hkfoot">Keys are ignored while you are typing. Tool keys ignore
      Ctrl and Cmd, so the browser's own shortcuts still work.</div>`;

  el.hidden = false;
  open = true;
  el.onclick = e => {
    if (e.target.closest('[data-hk=close]') || e.target === el) hideHotkeys();
  };
}
