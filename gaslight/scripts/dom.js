/* Small DOM helpers shared by every module.

   esc, safeColor and detemplate are pure string helpers and moved to
   scripts/check20/sheet/html.js (one-sheet S4) so the Companion can use them
   too; they are re-exported here so no importer changed. */

import { esc } from '../../scripts/check20/sheet/html.js';
import { toastMs } from '../../scripts/check20/toasttime.js';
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

/* A toast is timed by its length (toastMs) and stays up while the pointer is
   over it. It lets clicks through (pointer-events: none), so :hover cannot
   see it: the last pointer position is checked against its box instead. */
let toastT, lastPt = null;
if (typeof document !== 'undefined') {
  document.addEventListener('pointermove', e => { lastPt = { x: e.clientX, y: e.clientY }; }, { passive: true });
}
function pointerOver(el) {
  if (!lastPt || !el) return false;
  const r = el.getBoundingClientRect();
  return lastPt.x >= r.left && lastPt.x <= r.right && lastPt.y >= r.top && lastPt.y <= r.bottom;
}
function hideToast(els) {
  if (pointerOver(els[0])) { toastT = setTimeout(() => hideToast(els), 400); return; }
  els.forEach(el => el.classList.remove('on'));
}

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
  clearTimeout(toastT); toastT = setTimeout(() => hideToast(els), toastMs(t));
}
