/* The Narrator's whisper box (S20, ruled 2026-12-01). Opened from Whisper on
   a player's row (roster.js, and the Party roster partypanel.js draws for the
   Narrator sheet). Type, Send: journal.js files it under Whispers, shared
   with that player only, and Shows it to them, with no chat line.

   A dialog of its own rather than a row in the roster, because the roster
   redraws whenever anybody's presence changes and would take a half-written
   whisper with it. */

import { WHISPER_MAX } from '../../scripts/check20/safety.js';
import { sendWhisper } from './journal.js';
import { $, esc } from './dom.js';

let to = { uid: '', name: '' };

function box() {
  let dlg = $('whisperPop');
  if (dlg) return dlg;
  dlg = document.createElement('dialog');
  dlg.id = 'whisperPop';
  dlg.className = 'arc-modal arc-modal--accent handout-popup whisper-pop';
  dlg.innerHTML = `
    <form class="handout-popup-inner" method="dialog">
      <div class="handout-popup-head">
        <span class="handout-popup-kicker">Whisper</span>
        <button class="handout-popup-x" type="button" data-w="x" aria-label="Close">✕</button>
      </div>
      <p class="handout-popup-title"></p>
      <textarea class="whisper-text" maxlength="${WHISPER_MAX}" rows="4"
        placeholder="Only they will see this. No line in the chat."></textarea>
      <button class="handout-popup-dismiss" type="submit">Send</button>
    </form>`;
  document.body.appendChild(dlg);
  dlg.querySelector('[data-w="x"]').addEventListener('click', () => dlg.close());
  dlg.querySelector('form').addEventListener('submit', async e => {
    e.preventDefault();
    const ta = dlg.querySelector('.whisper-text');
    const text = ta.value.trim();
    if (!text || !to.uid) return;
    dlg.close();
    ta.value = '';
    await sendWhisper(to.uid, to.name, text);
  });
  return dlg;
}

/** Open the box for one player in the room. */
export function openWhisper(uid, name) {
  if (!uid) return;
  const dlg = box();
  if (to.uid !== uid) dlg.querySelector('.whisper-text').value = '';
  to = { uid, name: name || 'them' };
  dlg.querySelector('.handout-popup-title').innerHTML = `To ${esc(to.name)}`;
  if (!dlg.open) dlg.showModal();
  dlg.querySelector('.whisper-text').focus();
}
