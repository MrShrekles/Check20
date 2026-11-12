/* The groups panel (B4): Room, Fixtures and Tokens, top to bottom as they
   stack, each with show/hide and lock. The Narrator's only; nothing is added,
   deleted, renamed or reordered, and nothing is picked: what a thing is
   decides its group (see GROUPS in state.js). */

import { state } from './state.js';
import { $, esc } from './dom.js';
import { requestDraw } from './view.js';
import { computeLight } from './lighting.js';
import { publishSoon } from './sync.js';

const eyeSvg = '<svg viewBox="0 0 24 24"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.5"/></svg>';
const lockSvg = '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V7a4 4 0 018 0v4"/></svg>';

const WHAT = {
  map: 'Map art, room floor and walls',
  draw: 'Doors, objects, lamps and torches, props, drawings, labels',
  token: 'Tokens',
};

/** Flip one flag of a group. Pure apart from the layer it is handed. */
export function toggleGroup(L, what) {
  if (!L) return;
  if (what === 'vis') L.visible = !L.visible;
  else if (what === 'lock') L.locked = !L.locked;
}

export function renderLayers() {
  const list = $('layerList');
  if (!list) return;
  list.innerHTML = '';
  // Topmost group draws last, so the panel lists them in reverse.
  [...state.layers].reverse().forEach(L => {
    const row = document.createElement('div');
    row.className = 'lrow' + (L.visible ? '' : ' hiddenL');
    row.innerHTML = `
      <button class="icobtn ${L.visible ? 'lit' : ''}" data-a="vis" title="Show or hide ${esc(L.name)}">${eyeSvg}</button>
      <button class="icobtn ${L.locked ? 'lit' : ''}" data-a="lock" title="Lock or unlock ${esc(L.name)}">${lockSvg}</button>
      <span class="lname">${esc(L.name)}</span>
      <span class="ltype">${esc(WHAT[L.type] || '')}</span>`;
    row.addEventListener('click', e => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (!a) return;
      toggleGroup(L, a);
      if (a === 'vis') computeLight();
      renderLayers(); requestDraw(); publishSoon();
    });
    list.appendChild(row);
  });
}

export function initLayers() { }
