/* Small DOM helpers shared by every module.

   esc, safeColor and detemplate are pure string helpers and moved to
   scripts/check20/sheet/html.js (one-sheet S4) so the Companion can use them
   too; they are re-exported here so no importer changed. */

import { esc } from '../../scripts/check20/sheet/html.js';
export { esc, safeColor, detemplate } from '../../scripts/check20/sheet/html.js';

const cache = new Map();

/** Memoised document.getElementById. Ids in this app are static. */
export function $(id) {
  let el = cache.get(id);
  if (!el) { el = document.getElementById(id); cache.set(id, el); }
  return el;
}

/** The Send button, wherever something can be put in front of the table. */
export const sendButton = (title = 'Send to chat', attr = 'data-send', label = 'Send') =>
  `<button class="tbbtn sendbtn" ${attr} title="${esc(title)}">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l16-8-6 16-2.5-6z"/></svg>${esc(label)}</button>`;

/* Other documents that show the table's toasts: a popped-out sheet's (S14). */
export const toastDocs = new Set();

let toastT;
export function toast(t) {
  const els = [$('toast')];
  for (const d of toastDocs) {
    let e = d.getElementById('toast');
    if (!e) {
      e = d.createElement('div');
      e.id = 'toast';
      e.className = 'toast';
      d.body.appendChild(e);
    }
    els.push(e);
  }
  for (const el of els) { el.textContent = t; el.classList.add('on'); }
  clearTimeout(toastT); toastT = setTimeout(() => els.forEach(el => el.classList.remove('on')), 2200);
}
