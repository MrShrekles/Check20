/* The floating property panel for a selected item. */

import { state, ui } from './state.js';
import { $, safeColor } from './dom.js';
import { view, requestDraw } from './view.js';
import { w2s, itemBounds, isoGrid } from './geometry.js';
import { computeLight } from './lighting.js';
import { showMonster } from './narrator.js';
import { isPlayerMode } from './session.js';
import { showTokenEdit, hideTokenEdit, editingToken } from './tokenedit.js';
import { showTokenArt } from './tokenartpanel.js';
import { remember, removeAction, restackItem, canRestack, fixtureAction } from './undo.js';
import { publishSoon } from './sync.js';
import { setNarratorOnly, setItemLocked, itemLocked } from './itemflags.js';
import { canStand } from './depth.js';
import { fixtureLike, fixtureShape, fixtureSpec, fixturePose, reshapeFixture, turnPatch, affectsLight } from './fixtures.js';

let popItem = null;

/** After an item's Narrator-only box changed, here or on a token card: it
    lights or stops lighting, and the board goes out without it (B4). */
export function narratorOnlyChanged() {
  computeLight(); publishSoon(); requestDraw();
}

/** Reopen the card a token came from. main.js points this at the two cards;
    props.js must not import them, since they already import it. */
let backHook = null;
export const setCardBackHook = fn => { backHook = fn; };

/* Quick marks for a token. Shapes first, drawn in the token's ink; the emoji
   bring their own colour. Anything else can be typed into the field — one
   emoji, or up to two letters. */
/* Exported, because a minion carries the same appearance a token does and the
   two pickers must offer the same marks. A second list would drift. */
export const GLYPHS = [
  '●', '◆', '▲', '■', '✦', '✖',
  '💀', '☠️', '👁️', '🕷️', '🐺', '🐉',
  '🗡️', '🛡️', '🔥', '⚡', '🧿', '❓',
];

const TITLES = {
  token: 'Token', lamp: 'Lamp', shape: 'Rectangle', ellipse: 'Ellipse',
  line: 'Line', stroke: 'Pencil stroke', text: 'Text',
};

export function showPopFor(it) {
  popItem = it;
  const show = (el, on) => { el.style.display = on ? '' : 'none'; };
  const isToken = it.kind === 'token';
  // A placed object (B18) wears the map palette's colours, not one of its own.
  const hasColor = !fixtureLike(it);

  $('popTitle').textContent = it.kind === 'fixture'
    ? (fixtureSpec(fixtureShape(it).type)?.label || 'Object')
    : TITLES[it.kind] || 'Item';
  /* Style is a detour from a card, so it needs a way back. Every token has a
     card behind it now — a character's sheet, a monster's book entry, or its
     own block — and a shape or a lamp still has nowhere to return to. */
  $('popBack').hidden = !(backHook && isToken);
  show($('popNameRow'), isToken);
  /* A token's face - its colour, its mark, how many cells it takes - is edited
     in one shared popup now, because three panels wanted those same three
     controls and three copies of a mark list drift on the first addition. What
     is left here is the button that opens it.

     A shape or a line keeps its colour inline: it has no mark and no size, so
     sending it to a token editor would be sending it somewhere to be told two
     of the three things do not apply. */
  show($('popMarkRow'), false);
  show($('popFaceRow'), isToken);
  // The picture one click from here, not two (hand check 2026-11-27). Map tokens, the Narrator's.
  show($('popPicBtn'), isToken && !isPlayerMode());
  show($('popStatRow'), !!it.monster && !isPlayerMode());   // the book is the narrator's
  if (it.monster) $('popStat').textContent = `Stat block: ${it.monster}`;
  show($('popGlyphs'), false);
  show($('popTextRow'), it.kind === 'text');
  show($('popColor'), hasColor && !isToken);
  show($('popColorLbl'), hasColor && !isToken);
  show($('popSize'), false);
  show($('popSizeLbl'), false);
  show($('popWidthRow'), ['shape', 'ellipse', 'line', 'stroke'].includes(it.kind));
  /* "Stands up" (B19): a drawing on an isometric map, the Narrator's. Square
     maps have no height, so the box is not offered there. */
  show($('popTallRow'), !isPlayerMode() && isoGrid() && canStand(it));
  $('popTall').checked = it.tall === true;
  // Footprint and turn (B18), the Narrator's.
  const fix = it.kind === 'fixture' && !isPlayerMode();
  show($('popFixRow'), fix);
  if (fix) {
    const s = fixtureShape(it);
    $('popFixW').value = String(s.w);
    $('popFixH').value = String(s.h);
  }

  if (isToken) {
    $('popName').value = it.name;
    $('popFace').style.background = safeColor(it.color);
    $('popFace').textContent = it.glyph || '';
  }
  if (it.kind === 'text') $('popText').value = it.text;
  if (hasColor) $('popColor').value = it.color;
  if (it.width) $('popWidth').value = it.width;
  /* No layer to pick (B4): the kind decides the group. What is left to say
     is whether the players see it, and that is the Narrator's to say. */
  /* A token's is the eye on its card (hand check 2026-11-28); drawings,
     text and fixtures have no card, so theirs stays here. */
  show($('popNarRow'), !isPlayerMode() && !isToken);
  $('popNarrator').checked = !!it.narrator;
  /* Draw order within its group and the lock (fix-table-ui), the Narrator's.
     The row is left out when nothing else is in the group; a button with
     nowhere to go is greyed, as the Map window's are (B14a). */
  const back = canRestack(state.items, it, 'back'), front = canRestack(state.items, it, 'front');
  show($('popOrderRow'), !isPlayerMode() && (back || front));
  $('popToBack').disabled = !back;
  $('popToFront').disabled = !front;
  const locked = itemLocked(it);
  show($('popLockRow'), !isPlayerMode());
  $('popLock').textContent = locked ? 'Unlock' : 'Lock';
  $('popLock').classList.toggle('lit', locked);
  $('popLockHint').textContent = locked
    ? 'Locked: it cannot be dragged, nudged or erased.'
    : 'Hold it in place.';

  const b = itemBounds(it) || { x: it.x, y: it.y, w: 0, h: 0 };
  const p = w2s(b.x + b.w, b.y);
  const pop = $('pop');
  pop.style.left = Math.min(view.W - 218, Math.max(6, p.x + 16)) + 'px';
  pop.style.top = Math.min(view.H - 240, Math.max(6, p.y - 20)) + 'px';
  pop.classList.add('on');
}

/* One mark at a time, kept in step between the field and the picker. An empty
   mark is left off the item entirely, so tokens fall back to their initials. */
function setGlyph(glyph) {
  if (!popItem) return;
  const g = String(glyph || '').trim();
  if (g) popItem.glyph = g; else delete popItem.glyph;
  if ($('popGlyph').value !== g) $('popGlyph').value = g;
  for (const b of $('popGlyphs').children) b.classList.toggle('on', b.dataset.glyph === g);
  requestDraw();
}

/* The token editor opened from this panel goes with it. Left behind, it was
   an editor for a token whose panel had gone — it had no way back to the
   card, and its next edit tried to repaint a panel that was no longer there.
   One opened for a minion is not this panel's, and is left alone. */
export function hidePop() {
  if (popItem && editingToken() === popItem) hideTokenEdit();
  $('pop').classList.remove('on');
  popItem = null;
}

export function initProps() {
  const edit = (elId, ev, fn) => $(elId).addEventListener(ev, function () {
    if (!popItem) return;
    fn(popItem, this);
    requestDraw();
  });

  $('popGlyphs').innerHTML = ['', ...GLYPHS].map(g =>
    `<button type="button" class="glyphbtn${g ? '' : ' none'}" data-glyph="${g}"
      title="${g ? 'Mark this token' : 'No mark: use the initials'}">${g || 'AB'}</button>`).join('');

  $('popGlyphs').addEventListener('click', e => {
    const b = e.target.closest('[data-glyph]');
    if (!b || !popItem) return;
    setGlyph(b.dataset.glyph);
  });

  edit('popName', 'input', (it, el) => { it.name = el.value; });
  edit('popGlyph', 'input', (it, el) => { setGlyph(el.value); });
  edit('popText', 'input', (it, el) => { it.text = el.value; });
  edit('popColor', 'input', (it, el) => { it.color = el.value; });
  edit('popSize', 'change', (it, el) => { it.size = +el.value; });
  edit('popWidth', 'input', (it, el) => { it.width = +el.value; });
  // A setting like Narrator only, so not in the history; it repaints and goes to the board.
  edit('popTall', 'change', (it, el) => {
    if (el.checked) it.tall = true; else delete it.tall;
    publishSoon();
  });
  edit('popNarrator', 'change', (it, el) => {
    if (setNarratorOnly(it, el.checked)) narratorOnlyChanged();
  });

  /* To back and To front, one Ctrl+Z each: the same `order` action the Map
     window's Stack row records for an image (B14a). */
  const restack = where => {
    if (!popItem || isPlayerMode()) return;
    const act = restackItem(state.items, popItem, where);
    if (!act) return;
    remember(act);
    publishSoon(); requestDraw();
    showPopFor(popItem);
  };
  /* A fixture's footprint and turn (B18): one Ctrl+Z each, and it stays
     lined up with the cells round where it was. */
  const reshape = patch => {
    if (!popItem || popItem.kind !== 'fixture' || isPlayerMode()) return;
    const it = popItem;
    const before = fixturePose(it);
    if (!reshapeFixture(it, patch, state.grid)) return;
    remember(fixtureAction(before, it));
    if (affectsLight(it)) computeLight();
    publishSoon(); requestDraw();
    showPopFor(it);
  };
  $('popFixW').onchange = function () { reshape({ w: +this.value }); };
  $('popFixH').onchange = function () { reshape({ h: +this.value }); };
  $('popTurn').onclick = () => { if (popItem) reshape(turnPatch(popItem)); };

  $('popToBack').onclick = () => restack('back');
  $('popToFront').onclick = () => restack('front');

  /* The lock is a setting, like Narrator only, so it is not in the history:
     Ctrl+Z after locking steps back the move made before it. */
  $('popLock').onclick = () => {
    if (!popItem || isPlayerMode()) return;
    const it = popItem;
    if (!setItemLocked(it, !itemLocked(it))) return;
    // A locked thing is not dragged along with a selected group either.
    if (itemLocked(it)) ui.sel.group = ui.sel.group.filter(i => i !== it);
    publishSoon(); requestDraw();
    showPopFor(it);
  };

  $('popBack').onclick = () => {
    const it = popItem;
    hidePop();
    if (it) backHook?.(it);
  };

  $('popStat').onclick = () => {
    if (popItem?.monster) showMonster(popItem.monster);
  };

  $('popFaceBtn').onclick = () => {
    if (!popItem) return;
    const it = popItem;
    const r = $('pop').getBoundingClientRect();
    const stage = $('stage').getBoundingClientRect();
    showTokenEdit(it, {
      title: it.name || 'Token',
      /* The item this was opened on, not whatever the panel holds by the time
         the edit lands. Repaint the panel only while it is still showing it. */
      changed: () => { if (popItem === it) showPopFor(it); requestDraw(); },
      at: { x: r.left - stage.left, y: r.bottom - stage.top + 8 },
      /* Straight back to the card, past the panel. The editor can sit over
         the panel's own way back (it is clamped inside the stage, and the
         panel is often low on it), so it carries one of its own. */
      back: backHook && it.kind === 'token' ? () => { hidePop(); backHook(it); } : null,
    });
  };

  $('popPicBtn').onclick = () => {
    const it = popItem;
    if (!it) return;
    showTokenArt(it, { changed: () => { if (popItem === it) showPopFor(it); requestDraw(); } });
  };

  $('popDel').onclick = () => {
    if (!popItem) return;
    const gone = popItem;
    // The same delete as the Delete key, so the same undo. Narrator only.
    if (!isPlayerMode()) remember(removeAction(state.items, [gone]));
    state.items = state.items.filter(i => i !== gone);
    if (ui.sel.item === gone) ui.sel.item = null;
    if (ui.hover === gone) ui.hover = null;
    ui.sel.group = ui.sel.group.filter(i => i !== gone);
    hidePop(); computeLight(); requestDraw();
  };
}
