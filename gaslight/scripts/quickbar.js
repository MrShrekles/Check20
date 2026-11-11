/* The quick bar (one-sheet S11, the table only).

   A bar along the bottom of the stage, like a macro bar, for the character
   whose sheet is set: the Sheet button (opens the sheet on the section it was
   last on, or shuts it; the sheet no longer sits open in the rail), then the
   player's pins in their order. Pressing a pin does what its row does on the
   sheet (scripts/check20/sheet/quickbar.js usePin): rolls go through the
   tray. A stance pin (B11) takes the stance, or leaves it, and is lit while
   it is held. Drag a pin to move it; the cross unpins it. Pins are pinned from the
   pin button on any row of the sheet or the Rules tab, and are kept on the
   character (`ch.pins`), so they follow it to another device. The Companion
   keeps them and shows no bar (ruled 2026-11-09).

   It redraws whenever the rail does, which is every change to the set
   character. */

import { esc } from './dom.js';
import { activeCharacter, onRailRender, toggleSheet, sheetIsOpen, sheetChanged } from './sheet.js';
import { tableHost } from './sheethost.js';
import { applyAccent } from './theme.js';
import { removePinAt, movePin } from '../../scripts/check20/pins.js';
import { barModel, usePin } from '../../scripts/check20/sheet/quickbar.js';

let bar = null;
let dragFrom = -1;

const SHEET_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h7M9 7h4"/></svg>';

function draw() {
  if (!bar) return;
  const ch = activeCharacter();
  bar.hidden = !ch;
  applyAccent(bar, ch?.theme);
  if (!ch) { bar.innerHTML = ''; return; }
  const open = sheetIsOpen();
  const items = barModel(ch);
  bar.innerHTML = `
    <button type="button" class="qbsheet${open ? ' on' : ''}" data-qb="sheet" aria-pressed="${open}"
      title="${open ? 'Shut the sheet' : `Open ${esc(ch.name || 'this character')}'s sheet`}">${SHEET_ICON}<span>Sheet</span></button>
    <div class="qbpins" role="toolbar" aria-label="Quick bar">
      ${items.length ? items.map((m, i) => `
        <div class="qbpin kind-${m.pin.kind}${m.on ? ' on' : ''}" draggable="true" data-qb-i="${i}">
          <button type="button" class="qbuse" data-qb="use" title="${esc(`${m.tag}: ${m.label}`)}"${m.pin.kind === 'condition' || m.pin.kind === 'stance' ? ` aria-pressed="${m.on}"` : ''}>
            <small>${esc(m.tag)}</small><b>${esc(m.label)}</b>${m.sub ? `<i>${esc(m.sub)}</i>` : ''}
          </button>
          <button type="button" class="qbx" data-qb="unpin" title="Unpin ${esc(m.label)}" aria-label="Unpin ${esc(m.label)}">&times;</button>
        </div>`).join('')
    : '<span class="qbempty">Pin checks, attacks, spells, features, stances and rules here from the pin on any row of the sheet.</span>'}
    </div>`;
}

function onClick(e) {
  const ch = activeCharacter();
  const b = e.target.closest('[data-qb]');
  if (!b || !ch) return;
  if (b.dataset.qb === 'sheet') return toggleSheet();
  const i = +b.closest('[data-qb-i]')?.dataset.qbI;
  if (!(i >= 0)) return;
  if (b.dataset.qb === 'unpin') {
    if (removePinAt(ch, i)) sheetChanged(ch);
    return;
  }
  const item = barModel(ch)[i];
  if (item) usePin(tableHost(ch, c => sheetChanged(c)), item.pin);
}

/* Drag to move: the native drag and drop is enough for a pointer-only bar. */
function onDragStart(e) {
  const el = e.target.closest?.('[data-qb-i]');
  if (!el) return;
  dragFrom = +el.dataset.qbI;
  e.dataTransfer?.setData('text/plain', String(dragFrom));
  el.classList.add('dragging');
}
function onDragOver(e) {
  if (dragFrom < 0 || !e.target.closest?.('[data-qb-i]')) return;
  e.preventDefault();
}
function onDrop(e) {
  const el = e.target.closest?.('[data-qb-i]');
  const ch = activeCharacter();
  if (!el || !ch || dragFrom < 0) return;
  e.preventDefault();
  const to = +el.dataset.qbI;
  const from = dragFrom;
  dragFrom = -1;
  if (movePin(ch, from, to)) sheetChanged(ch); else draw();
}
function onDragEnd() { dragFrom = -1; bar?.querySelector('.dragging')?.classList.remove('dragging'); }

export function initQuickBar() {
  const stage = document.getElementById('stage');
  if (!stage || bar) return;
  bar = document.createElement('div');
  bar.className = 'quickbar';
  bar.hidden = true;
  bar.addEventListener('click', onClick);
  bar.addEventListener('dragstart', onDragStart);
  bar.addEventListener('dragover', onDragOver);
  bar.addEventListener('drop', onDrop);
  bar.addEventListener('dragend', onDragEnd);
  stage.appendChild(bar);
  onRailRender(draw);
  draw();
}
