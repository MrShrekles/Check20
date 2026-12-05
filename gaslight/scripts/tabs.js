/* Sidebar tab switching. */

import { onTabChange } from './notify.js';

export function switchTab(t) {
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  document.querySelectorAll('.tabpane').forEach(p => p.classList.toggle('on', p.id === 'pane-' + t));
  onTabChange(t);
  /* The chat pane has no height while it is hidden, so a message added then
     could not scroll it. Land on the newest line whenever it is shown. */
  if (t === 'chat') {
    const log = document.getElementById('chatlog');
    if (log) log.scrollTop = log.scrollHeight;
  }
}

export function initTabs() {
  document.querySelector('.tabs').addEventListener('click', e => {
    const b = e.target.closest('[data-tab]');
    if (b) switchTab(b.dataset.tab);
  });
}
