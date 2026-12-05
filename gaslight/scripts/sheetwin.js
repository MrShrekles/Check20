/* The Narrator's window onto one player's sheet.

   Opened from "View sheet" in the Party tab. One getDoc when it opens and one
   more per Refresh; there is no listener, because a table's worth of sheets
   watched live would cost more reads than everything else together. The copy
   is `rooms/{CODE}/sheets/{uid}`, written by the player's own app. */

import { esc } from './dom.js';
import { session, isPlayerMode } from './session.js';
import { openWin, render } from './dock.js';
import { sheetHtml } from '../../scripts/check20/sheetview.js';
import { inTheRoom } from './sync.js';

let view = { uid: '', name: '', html: '', note: '' };

/* Nobody chosen yet: the room's players, one button each. With none in the
   room, the old hint. */
function pickerHTML() {
  const here = inTheRoom();
  if (!here.length) return '<p class="pnone">Choose View sheet on a player in the Party tab.</p>';
  return `<p class="pnone">Choose a player.</p>
    <div class="c20-sv-bar" style="justify-content:flex-start;flex-wrap:wrap">${here.map(p =>
      `<button type="button" class="pbtn sm" data-sv-uid="${esc(p.uid)}" data-sv-name="${esc(p.name || 'Player')}">${esc(p.name || 'Player')}</button>`).join('')}</div>`;
}

export function renderSheetWin(body) {
  if (!body) return;
  body.innerHTML = view.uid
    ? `<div class="c20-sv-bar"><b>${esc(view.name)}</b>
        <button class="pbtn sm" data-sv="refresh" title="Read the latest copy">Refresh</button></div>
      ${view.html || `<p class="pnone">${esc(view.note)}</p>`}`
    : pickerHTML();
  body.querySelector('[data-sv="refresh"]')?.addEventListener('click', loadSheet);
  body.querySelectorAll('[data-sv-uid]').forEach(b =>
    b.addEventListener('click', () => viewPlayerSheet(b.dataset.svUid, b.dataset.svName)));
}

async function loadSheet() {
  const a = window.__arc;
  if (isPlayerMode() || !view.uid) return;
  if (!a?.db || !session.room) { view.note = 'There is no room to read from.'; view.html = ''; return render('sheet'); }
  try {
    const snap = await a.getDoc(a.doc(a.db, 'rooms', session.room, 'sheets', view.uid));
    view.html = snap.exists() ? sheetHtml(snap.data()) : '';
    view.note = 'No copy of this sheet yet. It appears once their app has published it.';
  } catch (err) {
    view.html = '';
    view.note = 'The sheet could not be read: ' + (err?.code || err?.message || 'unknown error');
  }
  render('sheet');
}

/** Narrator only; a player's click here does nothing. */
export function viewPlayerSheet(uid, name) {
  if (isPlayerMode() || !uid) return;
  view = { uid, name: name || 'Player', html: '', note: 'Loading...' };
  openWin('sheet');
  loadSheet();
}
