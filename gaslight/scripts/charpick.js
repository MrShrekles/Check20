/* "Your account": which of the player's cloud characters this table plays,
   and whether it is in the account at all (one-sheet stage S2).

   Shown in Bio, in player mode, signed in. The table finds the character on
   its own (charsync.js whichCharacter); this is for when it found the wrong
   one, a device with an old id, or a player with several. */

import { esc, toast } from './dom.js';
import { charSyncStatus, listMyCharacters, switchCharacter, saveToAccount } from './charsync.js';

/** The block, or null when there is no account to talk about. */
export function accountBlock() {
  const st = charSyncStatus();
  if (!st.usable) return null;
  const el = document.createElement('div');
  el.className = 'sblock';
  const line = st.creating ? 'Adding this character to your account.'
    : st.charId ? 'Live with your account: a change here shows on your phone within a few seconds, and the other way round.'
      : st.looked ? 'This character is only at this table so far.'
        : 'Finding your character.';
  el.innerHTML = `
    <h4>Your account</h4>
    <p class="hint">${esc(line)}</p>
    ${st.looked && !st.charId && !st.creating ? '<button type="button" class="tbbtn" data-acct-save>Save to my account</button>' : ''}
    <div class="gainadd" data-acct-pick hidden>
      <select aria-label="Your characters"></select>
      <button type="button" class="tbbtn" data-acct-switch>Play this one</button>
    </div>`;

  el.querySelector('[data-acct-save]')?.addEventListener('click', () => saveToAccount());

  const pick = el.querySelector('[data-acct-pick]');
  const sel = pick.querySelector('select');
  listMyCharacters().then(list => {
    if (list.length < (st.charId ? 2 : 1)) return;   // nothing else to pick
    sel.innerHTML = list.map(c => `<option value="${esc(c.id)}"${c.id === st.charId ? ' selected' : ''}>${esc(c.name)}${c.classKey ? ` (${esc(c.classKey)})` : ''}</option>`).join('');
    pick.hidden = false;
  });
  pick.querySelector('[data-acct-switch]').addEventListener('click', () => {
    const id = sel.value;
    if (!id || id === st.charId) return;
    const name = sel.selectedOptions[0]?.textContent || 'that character';
    if (!window.confirm(`Play ${name} at this table? The character here is replaced by that one (it stays in your account).`)) return;
    switchCharacter(id);
    toast(`Loading ${name}`);
  });
  return el;
}
