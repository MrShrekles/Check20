/* How a thing looks on the map, edited in one place.

   Three panels wanted this and each was growing its own: the property panel
   has had a colour, a mark and a size since tokens existed; a minion needs the
   same three so a party running four creatures can tell them apart; and the
   stat card sends you to the property panel for them, which is a detour.

   Three copies of a colour input, a mark picker and a size list would have
   drifted on the first change — a mark added to one list and not the others is
   exactly the kind of difference nobody notices until two tokens that should
   match do not.

   So it is one popup. It takes something with `color`, `glyph` and `size` on
   it, whatever that something is: a token on the map, a minion on the party's
   list, or anything else that grows a face later. It does not know or care
   which, and it tells the caller when something changed rather than deciding
   what to repaint. */

import { $, esc, safeColor } from './dom.js';
import { GLYPHS } from './props.js';
import { isPlayerMode } from './session.js';
import { healthToPlayers } from '../../scripts/check20/tokenhealth.js';
import { showTokenArt, hideTokenArt, artTarget } from './tokenartpanel.js';

let onDone = () => { };
let target = null;

/** Sizes a token can be, in cells across. */
const SIZES = [[1, '1 cell'], [2, '2 cells'], [3, '3 cells'], [4, '4 cells']];

export const editingToken = () => target;

export function hideTokenEdit() {
  target = null;
  hideTokenArt();
  const el = $('tokenEdit');
  if (el) el.classList.remove('on');
}

/**
 * Open the editor on something with a face.
 *
 * @param {object} it        anything carrying color / glyph / size
 * @param {object} [opts]
 * @param {string} [opts.title]   what it is, for the heading
 * @param {() => void} [opts.changed]  called after every edit
 * @param {{x: number, y: number}} [opts.at]  where to put it, in stage pixels
 * @param {() => void} [opts.back]  the way back to wherever it was opened
 *        from; a button in the head when given, nothing when not
 */
export function showTokenEdit(it, { title = 'Token', changed = () => { }, at, back = null } = {}) {
  const el = $('tokenEdit');
  if (!el || !it) return;
  if (artTarget() && artTarget() !== it) hideTokenArt();   // its panel belongs to the token it was opened on
  target = it;
  onDone = changed;

  el.innerHTML = `
    <div class="tehead" data-te-drag>
      <span class="tedot" style="background:${safeColor(it.color)}">${esc(it.glyph || '')}</span>
      <b>${esc(title)}</b>
      ${back ? '<button class="tbbtn teback" data-te-back title="Back to this token&#39;s card">&larr; Card</button>' : ''}
      <button class="icobtn" data-te-close title="Close">
        <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>
    <div class="tebody">
      <div class="terow">
        <span class="telbl">Colour</span>
        <input type="color" data-te="color" value="${safeColor(it.color)}">
        <span class="telbl">Size</span>
        <select data-te="size">
          ${SIZES.map(([n, label]) => `<option value="${n}"${(+it.size || 1) === n
    ? ' selected' : ''}>${label}</option>`).join('')}
        </select>
      </div>
      <div class="terow">
        <span class="telbl">Mark</span>
        <input data-te="glyph" maxlength="3" value="${esc(it.glyph || '')}" placeholder="AB"
          title="One emoji, or up to two letters. Empty falls back to the initials.">
      </div>
      <div class="teglyphs">
        ${['', ...GLYPHS].map(g => `<button type="button" class="teg${g ? '' : ' none'}${g === (it.glyph || '')
      ? ' on' : ''}" data-te-pick="${esc(g)}"
          title="${g ? 'Use this mark' : 'No mark — fall back to the initials'}">${g || 'AB'}</button>`).join('')}
      </div>
      <p class="tehint">A token with no mark wears its initials, which is what
        most of them should do. A mark is for telling six of the same thing
        apart.</p>
      ${pictureRow(it)}
      ${healthBox(it)}
    </div>`;

  /* Placed where the caller says, clamped inside the stage. A popup that
     opened half off the edge because the thing it belongs to was near one
     would be worse than not opening. */
  const stage = $('stage');
  const w = 232, h = 330;
  const sx = stage?.clientWidth || 800, sy = stage?.clientHeight || 600;
  el.style.left = Math.max(6, Math.min(sx - w - 6, at?.x ?? sx / 2 - w / 2)) + 'px';
  el.style.top = Math.max(6, Math.min(sy - h - 6, at?.y ?? 90)) + 'px';
  el.classList.add('on');

  wire(el, it);

  /* The way back. This popup is opened from the property panel, which is
     itself a detour from the token's card, and it had only a close button:
     closing it left the panel, and anything that had shut the panel in the
     meantime (a click on the map, Escape) left nothing at all. So the card
     is one click away from here too, and going back closes this. */
  const backBtn = el.querySelector('[data-te-back]');
  if (backBtn) backBtn.onclick = () => { hideTokenEdit(); back(); };
}

/* A picture for the token (S1). Its own panel does the work: there is no room
   in here to place and zoom one. Map tokens only, and the Narrator's. */
function pictureRow(it) {
  if (isPlayerMode() || it?.kind !== 'token') return '';
  return `<div class="terow">
        <span class="telbl">Picture</span>
        <button type="button" class="tbbtn" data-te-picture>${it.art ? 'Change...' : 'Choose...'}</button>
        <span class="tehint">${it.art ? 'set' : 'none'}</span>
      </div>`;
}

/* "Show health to players" (R10). The Narrator's, and only on a token whose
   health players do not already see: a player's token and a minion always
   show theirs. */
function healthBox(it) {
  if (isPlayerMode() || it?.kind !== 'token') return '';
  if (it.charId || it.playerUid || it.minionOf) {
    return '<p class="tehint">Players see this token\'s health: it is one of the party\'s.</p>';
  }
  return `<label class="terow techeck" title="Players see its health ring, wounds and armor. Off, only you do. Conditions always show.">
        <input type="checkbox" data-te="showHealth"${healthToPlayers(it) ? ' checked' : ''}>
        <span>Show health to players</span>
      </label>`;
}

function wire(el, it) {
  el.querySelector('[data-te-close]').onclick = hideTokenEdit;
  drag(el.querySelector('[data-te-drag]'), el);
  const pic = el.querySelector('[data-te-picture]');
  pic?.addEventListener('click', () => showTokenArt(it, {
    changed: () => {
      // The row follows the panel: "set" and "Change..." once there is a picture.
      pic.textContent = it.art ? 'Change...' : 'Choose...';
      if (pic.nextElementSibling) pic.nextElementSibling.textContent = it.art ? 'set' : 'none';
      onDone();
    },
  }));

  const dot = el.querySelector('.tedot');
  const touched = () => {
    dot.style.background = safeColor(it.color);
    dot.textContent = it.glyph || '';
    onDone();
  };

  /* Colour commits as it moves, because a colour picker is a thing you judge
     by looking at the result. The others commit on change: they are typed or
     chosen, and repainting under a caret is how a field eats a keystroke. */
  el.querySelector('[data-te="color"]').addEventListener('input', e => {
    it.color = e.target.value;
    touched();
  });
  el.querySelector('[data-te="showHealth"]')?.addEventListener('change', e => {
    if (e.target.checked) it.showHealth = true; else delete it.showHealth;
    touched();
  });
  el.querySelector('[data-te="size"]').addEventListener('change', e => {
    it.size = Math.max(1, Math.round(+e.target.value || 1));
    touched();
  });

  const field = el.querySelector('[data-te="glyph"]');
  field.addEventListener('change', () => { setGlyph(el, it, field.value); touched(); });

  el.querySelector('.teglyphs').addEventListener('click', e => {
    const b = e.target.closest('[data-te-pick]');
    if (!b) return;
    setGlyph(el, it, b.dataset.tePick);
    field.value = it.glyph || '';
    touched();
  });
}

/* One mark at a time, kept in step between the field and the picker. An empty
   mark is left OFF the thing entirely rather than stored as an empty string,
   so a token falls back to its initials the way it always has. */
function setGlyph(el, it, raw) {
  const g = String(raw || '').trim();
  if (g) it.glyph = g; else delete it.glyph;
  for (const b of el.querySelectorAll('[data-te-pick]')) {
    b.classList.toggle('on', b.dataset.tePick === g);
  }
}

/* One pointer, captured on the head, positioned against the stage. */
function drag(head, el) {
  if (!head) return;
  head.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 || ev.target.closest('button')) return;
    const r = el.getBoundingClientRect();
    const stage = $('stage').getBoundingClientRect();
    const dx = ev.clientX - r.left, dy = ev.clientY - r.top;
    head.setPointerCapture?.(ev.pointerId);
    const move = e => {
      el.style.left = Math.max(0, Math.min(stage.width - 80, e.clientX - stage.left - dx)) + 'px';
      el.style.top = Math.max(0, Math.min(stage.height - 24, e.clientY - stage.top - dy)) + 'px';
    };
    const up = () => {
      head.removeEventListener('pointermove', move);
      head.removeEventListener('pointerup', up);
      head.removeEventListener('pointercancel', up);
    };
    head.addEventListener('pointermove', move);
    head.addEventListener('pointerup', up);
    head.addEventListener('pointercancel', up);
  });
}
