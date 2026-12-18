/* Floating windows, and the two rivers they lock into.

   Initiative and Layers were two panels nailed to two corners. The monster
   book and the generators were a slide-out rail that covered half the map and
   could only ever show one of them. Four narrator tools, three different ways
   of behaving, and no way to have the book open beside the order.

   So they are all one thing now. A window has a head and a body; the head
   drags it, collapses it to a single line, and closes it. Drop it on either
   river - the columns down the left and right edges - and it locks in with the
   others there; drag it off and it floats wherever you left it.

   **Two rivers, because the table has two sides.** The left is where the
   narrator's own tools start - the order, the layers, the book - and the right
   is free for whatever anybody wants over there. Which river a window is in is
   only ever a preference, so any window can be dragged to either; nothing is
   nailed to a side.

   What this module does NOT do is know what is inside them. A window is
   registered with a body element and an optional render function, and it is
   main.js that says which panel is which — so the book can keep living in
   monsters.js and this file never grows an import of it. */

import { $ } from './dom.js';
import { isPlayerMode } from './session.js';

/* ---- what a window is ----

   { key, title, icon, el, body, render?, ensure?, narratorOnly? }

   `el` is the whole window, `body` the part that gets replaced on a render.
   `ensure` is for a panel whose data loads lazily: it returns a promise and the
   window renders again when it settles. */
const wins = new Map();
const order = [];

/* Where each window sits. Per browser, not per table: which corner you like
   your initiative in is about your screen, not about the campaign. */
const LAYOUT_KEY = 'gaslight.windows';
let layout = {};
try { layout = JSON.parse(localStorage.getItem(LAYOUT_KEY) || '{}') || {}; } catch { layout = {}; }

/* `side` joined `docked` rather than replacing it: a layout saved before the
   second river exists has `docked: true` and no side, and must keep coming
   back on the left rather than jumping across the map on upgrade. */
const DEFAULTS = { open: false, collapsed: false, docked: true, side: 'left', x: 300, y: 80 };

/* What a narrator sees the first time, before they have arranged anything:
   the order and the layers in the river, the book and the generators shut.
   Those two are the ones you go looking for; the other two you want up. */
const FIRST_RUN = {
  init: { open: true, collapsed: false, docked: true, side: 'left' },
  layers: { open: true, collapsed: false, docked: true, side: 'left' },
};

/* Windows that are browsers rather than panels. The monster book and the
   generators have tab rows, filters and result cards; at the river's width
   their tabs run off the edge and a generated NPC becomes a column of
   fragments. The river widens to fit one when it is holding one. */
const WIDE = new Set(['monsters', 'gens', 'nsheet']);

const lay = key => (layout[key] ||= { ...DEFAULTS, ...(FIRST_RUN[key] || {}) });

/** The element for one side. */
const riverEl = side => $(side === 'right' ? 'riverRight' : 'river');
const SIDES = ['left', 'right'];

/** Which side a window is on, defaulting old layouts to the left. */
const sideOf = key => (lay(key).side === 'right' ? 'right' : 'left');

/* How wide each river is, once somebody has pulled it. A river is a column the
   docked windows share, so its width is one number per side, and a river
   holding a browser (WIDE) is wider than one holding panels, so that is a
   second number: pulling the narrow column must not shrink the book's. */
const RIVER_KEY = 'gaslight.riverWidths';
let riverW = {};
try { riverW = JSON.parse(localStorage.getItem(RIVER_KEY) || '{}') || {}; } catch { riverW = {}; }
const riverSlot = (side, wide) => side + (wide ? 'Wide' : '');

let saveTimer = null;
function saveLayout() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout));
      localStorage.setItem(RIVER_KEY, JSON.stringify(riverW));
    } catch { /* no store */ }
  }, 250);
}

/* ---- registration ---- */

/**
 * @param {object[]} defs  one per window, in the order their buttons appear
 * @param {string} defs[].key       stable id, used in the saved layout
 * @param {string} defs[].title     what the head says
 * @param {string} defs[].icon      inline SVG for the rail button
 * @param {string} defs[].elId      the window element already in the page
 * @param {string} defs[].bodyId    the part a render replaces
 * @param {Function} [defs[].render] called when it opens, and on demand
 * @param {Function} [defs[].ensure] loads what it needs, then renders again
 * @param {boolean} [defs[].narratorOnly] hidden from a player entirely
 */
export function initDock(defs) {
  for (const d of defs) {
    const el = $(d.elId);
    if (!el) continue;
    const w = { ...d, el, body: d.bodyId ? $(d.bodyId) : null };
    wins.set(d.key, w);
    order.push(d.key);
    dressWindow(w);
  }
  buildRailButtons();
  applyAll();

  /* Esc closes the top window, which is the one you were just dragging or
     typing in. Not the one whose own field has focus — a search box wants Esc
     for itself. */
  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (e.target.closest?.('input, textarea, select')) return;
    const top = [...order].reverse().find(k => lay(k).open && !lay(k).collapsed && !wins.get(k).popped);
    if (top) closeWin(top);
  });
}

/**
 * A window made after start-up (the sheet: one per character, so the Narrator
 * can have several). Same as an initDock entry, but the element is handed in,
 * it has no button on the rail, and it starts shut.
 *
 * @param {object} d  { key, title (html), el, body, render?, ensure?, wide?,
 *                      resizable?, first? (layout used the first time) }
 */
export function registerWin(d) {
  if (wins.has(d.key)) return wins.get(d.key);
  if (!layout[d.key]) layout[d.key] = { ...DEFAULTS, ...(d.first || {}) };
  layout[d.key].open = false;
  const w = { ...d, noButton: true };
  wins.set(d.key, w);
  order.push(d.key);
  dressWindow(w);
  return w;
}

/**
 * Put a window into another browser window's document (host = { win, doc }) or,
 * with null, back where the layout says it lives. The page keeps all the state
 * and does all the drawing; only the element moves (S14 phase 2).
 */
export function setWinPopped(key, host) {
  const w = wins.get(key);
  if (!w) return;
  w.popped = host || null;
  w.el.classList.toggle('popped', !!host);
  const b = w.head.querySelector('[data-gw="pop"]');
  if (b) b.title = host ? 'Bring back to the table' : 'Pop out to its own window';
  if (host) {
    host.doc.body.appendChild(w.el);
    w.el.hidden = false;
    w.el.style.left = w.el.style.top = w.el.style.zIndex = w.el.style.width = w.el.style.height = '';
  } else {
    apply(w);
  }
  syncRiver();
  notify(key);
}

/** Is it in another window right now. */
export const isPopped = key => !!wins.get(key)?.popped;

/** Take a window away for good (a character that no longer exists). */
export function unregisterWin(key) {
  const w = wins.get(key);
  if (!w) return;
  wins.delete(key);
  const i = order.indexOf(key);
  if (i >= 0) order.splice(i, 1);
  w.el.remove();
  syncRiver();
}

/** Change what a window's head says (html: the caller escapes). */
export function setWinTitle(key, html) {
  const h = wins.get(key)?.head?.querySelector('h3');
  if (h && h.innerHTML !== html) h.innerHTML = html;
}

/** Is it up and not folded away: showing its whole self. */
export const isShown = key => !!lay(key).open && !lay(key).collapsed;

/* The head every window gets, whatever is in it. The title drags, the caret
   collapses, the cross closes. */
function dressWindow(w) {
  w.el.classList.add('gwin');
  const head = document.createElement('div');
  head.className = 'gwinhead';
  head.innerHTML = `
    <span class="gwgrip" aria-hidden="true"></span>
    <h3>${w.title}</h3>
    ${w.onPop ? `<button class="gwbtn" data-gw="pop" title="Pop out to its own window">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/></svg>
    </button>` : ''}
    <button class="gwbtn" data-gw="fold" title="${w.noButton ? 'Collapse to the head and the numbers' : 'Collapse to one line'}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
    </button>
    <button class="gwbtn" data-gw="close" title="Close (Esc)">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
    </button>`;
  w.el.prepend(head);
  w.head = head;

  /* The edges and corners that resize it. Which of them show is CSS: all eight
     while it floats, only the one facing the map while it is docked. They are
     children of the window, not of the head, so grabbing one can never start a
     move, and the head's own listener never hears it. */
  for (const edge of EDGES) {
    const h = document.createElement('span');
    h.className = `gwrz gwrz-${edge}`;
    h.dataset.edge = edge;
    h.addEventListener('pointerdown', ev => startResize(w, edge, ev));
    w.el.append(h);
  }

  head.addEventListener('click', e => {
    const a = e.target.closest('[data-gw]')?.dataset.gw;
    /* Popped out, the cross brings the window back rather than shutting it:
       closing the second window is how it comes home. */
    if (a === 'close') return w.popped ? w.onPop(w.key) : closeWin(w.key);
    if (a === 'pop') return w.onPop(w.key);
    if (a === 'fold') return toggleFold(w.key);
    // The head itself folds, the same as the caret: a one-line window is a
    // thing you poke to get back, not a thing you hunt a 4mm target on.
    if (!dragMoved) toggleFold(w.key);
  });

  head.addEventListener('pointerdown', ev => startDrag(w, ev));
}

/* ---- the rail buttons ---- */

function buildRailButtons() {
  const host = $('winButtons');
  if (!host) return;
  host.innerHTML = order.map(k => {
    const w = wins.get(k);
    return `<button class="tool winbtn" data-win="${k}" title="${w.title}"
      aria-pressed="false">${w.icon}<span>${w.title}</span></button>`;
  }).join('');
  host.addEventListener('click', e => {
    const b = e.target.closest('[data-win]');
    if (b) toggleWin(b.dataset.win);
  });
}

function syncRailButtons() {
  for (const k of order) {
    const b = document.querySelector(`[data-win="${k}"]`);
    if (!b) continue;
    const st = lay(k);
    b.classList.toggle('on', st.open);
    b.setAttribute('aria-pressed', String(st.open));
    const w = wins.get(k);
    // `shown` (the Shop): a button that is there only some of the time.
    b.hidden = (!!w.narratorOnly && isPlayerMode()) || (typeof w.shown === 'function' && !w.shown());
  }
}

/** Show or hide rail buttons again: a window's `shown` changed (the Shop opened). */
export const refreshRail = () => syncRailButtons();

/* ---- opening, closing, folding ---- */

/* A window that opens, shuts or folds from its own head, from Esc or from the
   rail has to be able to tell whoever draws something off its state (the quick
   bar's Sheet button). */
const stateHooks = [];
export const onWinState = fn => { stateHooks.push(fn); };
const notify = key => { for (const fn of stateHooks) fn(key); };

export const isOpen = key => !!lay(key).open;

export function openWin(key, { fold = null } = {}) {
  const w = wins.get(key);
  if (!w) return;
  if (w.narratorOnly && isPlayerMode()) return;
  const st = lay(key);
  st.open = true;
  if (fold !== null) st.collapsed = fold;
  saveLayout();
  render(key);
  apply(w);
  syncRailButtons();
  notify(key);
}

export function closeWin(key) {
  const w = wins.get(key);
  if (!w) return;
  if (w.popped) w.onPop(key);
  lay(key).open = false;
  saveLayout();
  apply(w);
  syncRailButtons();
  notify(key);
}

export function toggleWin(key) {
  if (!lay(key).open) return openWin(key);
  /* A window that is open but folded away is one you meant to get back to, so
     the button unfolds it rather than closing something you cannot see. */
  if (lay(key).collapsed) {
    lay(key).collapsed = false;
    saveLayout();
    apply(wins.get(key));
    return notify(key);
  }
  closeWin(key);
}

export function toggleFold(key) {
  const st = lay(key);
  st.collapsed = !st.collapsed;
  saveLayout();
  apply(wins.get(key));
  notify(key);
}

/** Open a window and put it in front, for a tool that has something to show. */
export function revealWin(key) {
  openWin(key, { fold: false });
  raise(key);
}

/* ---- rendering ---- */

export function render(key) {
  const w = wins.get(key);
  if (!w?.render) return;
  w.render(w.body);
  if (w.ensure && !w.ensured) {
    w.ensured = true;
    w.ensure().then(() => w.render(w.body)).catch(() => { /* the panel says so itself */ });
  }
}

/** Repaint whichever of these windows are open. Cheap to call. */
export function renderIfOpen(...keys) {
  for (const k of keys) if (lay(k).open) render(k);
}

/* ---- placement ---- */

let zTop = 30;
function raise(key) {
  const w = wins.get(key);
  if (w && !lay(key).docked) w.el.style.zIndex = String(++zTop);
}

/* Where a floating window is drawn: its saved spot, pulled back inside the
   stage so its head stays reachable. A browser window made smaller used to
   leave a window (the player sheet) out of sight with no way to drag it
   back. The saved spot is kept, so it returns when there is room again. */
function onStage(st) {
  const r = $('stage')?.getBoundingClientRect();
  if (!r || !r.width || !r.height) return { x: st.x, y: st.y };
  return {
    x: Math.max(0, Math.min(r.width - 80, +st.x || 0)),
    y: Math.max(0, Math.min(r.height - 28, +st.y || 0)),
  };
}

let refitQueued = false;
window.addEventListener('resize', () => {
  if (refitQueued) return;
  refitQueued = true;
  requestAnimationFrame(() => {
    refitQueued = false;
    for (const w of wins.values()) {
      const st = lay(w.key);
      if (!st.open || st.docked || w.popped) continue;
      const at = onStage(st);
      w.el.style.left = at.x + 'px';
      w.el.style.top = at.y + 'px';
    }
  });
});

function apply(w) {
  const st = lay(w.key);
  if (w.popped) {
    w.el.hidden = !st.open;
    w.el.classList.toggle('collapsed', !!st.collapsed);
    return syncRiver();
  }
  const river = riverEl(sideOf(w.key));
  w.el.hidden = !st.open || (w.narratorOnly && isPlayerMode());
  w.el.classList.toggle('collapsed', !!st.collapsed);
  w.el.classList.toggle('docked', !!st.docked);
  w.el.classList.toggle('dock-l', !!st.docked && sideOf(w.key) === 'left');
  w.el.classList.toggle('dock-r', !!st.docked && sideOf(w.key) === 'right');

  if (st.docked && river) {
    // Docked windows are laid out by the river, so they carry no coordinates.
    w.el.style.left = w.el.style.top = w.el.style.zIndex = '';
    w.el.style.width = w.el.style.height = '';
    if (w.el.parentElement !== river) river.appendChild(w.el);
  } else {
    const stage = $('stage');
    if (w.el.parentElement !== stage) stage.appendChild(w.el);
    const at = onStage(st);
    w.el.style.left = at.x + 'px';
    w.el.style.top = at.y + 'px';
    sizeFloating(w, st);
  }
  syncRiver();
}

/* A floating window at the size it was left at; none saved, it keeps the
   width and the content height its CSS gives it. */
function sizeFloating(w, st) {
  w.el.classList.toggle('sized', !!st.w);
  w.el.style.width = st.w ? st.w + 'px' : '';
  w.el.style.height = st.h && !st.collapsed ? st.h + 'px' : '';
}

function applyAll() {
  for (const k of order) {
    /* A window the saved layout says was open comes back filled. Without this
       a reload showed the monster book as an empty frame, because nothing had
       asked it to render yet. */
    if (lay(k).open) render(k);
    apply(wins.get(k));
  }
  syncRailButtons();
}

/* The river shows itself only when it is holding something, or while a window
   is being dragged over it. An empty gutter down the map is just lost map. */
function syncRiver() {
  for (const side of SIDES) {
    const river = riverEl(side);
    if (!river) continue;
    const docked = order.filter(k => lay(k).open && lay(k).docked
      && sideOf(k) === side && !wins.get(k).el.hidden && !wins.get(k).popped);
    river.classList.toggle('holding', docked.length > 0);
    /* A river holding a browser is as wide as the browser needs. Narrowing the
       book to fit a column of panels made the book unusable to save a strip of
       map that the book was covering anyway. */
    const wide = docked.some(k => WIDE.has(k) || wins.get(k).wide);
    river.classList.toggle('wide', wide);
    const mine = riverW[riverSlot(side, wide)];
    river.style.width = mine ? clampRiver(mine) + 'px' : '';
  }
}

const RIVER_MIN = 200;
/* A river never takes more than most of the map, whatever was saved on a
   bigger screen. */
function clampRiver(px) {
  const stageW = $('stage')?.getBoundingClientRect().width || 0;
  const top = Math.max(RIVER_MIN, Math.min(760, stageW ? stageW * 0.7 : 760));
  return Math.round(Math.max(RIVER_MIN, Math.min(top, +px || 0)));
}

/** Player mode arrives after boot, so the rail and the windows re-evaluate. */
export function applyDockMode() { applyAll(); }

/* ---- dragging ----

   One pointer, captured on the head. Near either river docks into that one;
   anywhere else floats. The window is moved to the stage for the duration so it
   is never half in a flex column and half under the pointer.

   Moving a docked window to the stage takes its head out of the page and puts
   it back, and the browser drops pointer capture when that happens. A slow drag
   never noticed (the pointer was still over the head); a fast one outran the
   window, lost its pointermove and pointerup, and left the window stuck to a
   drag that never ended. So the listeners are on the window, not the head, the
   capture is taken again after the move, and a button that is no longer down,
   a cancelled pointer or a lost focus all end the drag. */

let drag = null;
let dragMoved = false;

function startDrag(w, ev) {
  if (ev.button !== 0 || ev.target.closest('[data-gw]') || w.popped || rsz) return;
  if (drag) endDrag();   // one the browser never finished: let it go first
  const st = lay(w.key);
  const r = w.el.getBoundingClientRect();
  const stageR = $('stage').getBoundingClientRect();
  drag = {
    w, st,
    id: ev.pointerId,
    dx: ev.clientX - r.left,
    dy: ev.clientY - r.top,
    sx: ev.clientX, sy: ev.clientY,
    lastX: ev.clientX, lastY: ev.clientY,
    stageR,
  };
  dragMoved = false;
  grabPointer(w, ev.pointerId);
  window.addEventListener('pointermove', onDrag);
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  window.addEventListener('blur', endDrag);
}

function grabPointer(w, id) {
  try { w.head.setPointerCapture?.(id); } catch { /* the pointer is already gone */ }
}

function onDrag(ev) {
  if (!drag || ev.pointerId !== drag.id) return;
  /* A release the page never heard about (outside the browser, or over another
     window) leaves the drag running: no button down means it is over. */
  if (ev.pointerType === 'mouse' && ev.buttons === 0) return endDrag(ev);
  const { w, stageR } = drag;
  drag.lastX = ev.clientX;
  drag.lastY = ev.clientY;
  if (!dragMoved) {
    // Measured from where the pointer went down, not per-event movement: a
    // slow drag reports a run of sub-pixel moves and would never start.
    if (Math.abs(ev.clientX - drag.sx) + Math.abs(ev.clientY - drag.sy) < 3) return;
    dragMoved = true;
    // Lift it out of the river the moment it actually moves, not before: a
    // click on the head must not undock anything.
    drag.st.docked = false;
    w.el.classList.remove('docked', 'dock-l', 'dock-r');
    $('stage').appendChild(w.el);
    sizeFloating(w, drag.st);
    w.el.style.zIndex = String(++zTop);
    grabPointer(w, drag.id);   // the move above dropped the capture
  }
  const x = ev.clientX - stageR.left - drag.dx;
  const y = ev.clientY - stageR.top - drag.dy;
  drag.st.x = Math.max(0, Math.min(stageR.width - 80, x));
  drag.st.y = Math.max(0, Math.min(stageR.height - 28, y));
  w.el.style.left = drag.st.x + 'px';
  w.el.style.top = drag.st.y + 'px';

  const over = riverAt(ev.clientX);
  for (const side of SIDES) riverEl(side)?.classList.toggle('target', side === over);
}

const RIVER_CATCH = 26;   // px of slack past a river's inner edge that still docks

/* Snap to the sides (hand check 2026-11-28): off, a dragged window floats
   wherever it is dropped, even against an edge. Per browser. */
const SNAP_KEY = 'gaslight.dockSnap';
export function dockSnapOn() {
  try { return localStorage.getItem(SNAP_KEY) !== '0'; } catch { return true; }
}
export function setDockSnap(on) {
  try { localStorage.setItem(SNAP_KEY, on ? '1' : '0'); } catch { /* no store */ }
}

/**
 * Which river the pointer is over, or null for the open map between them.
 *
 * Measured from each river's INNER edge - the one facing the map - plus a
 * little slack, so the catch is the same on both sides without either needing
 * to know where it sits on the screen.
 */
function riverAt(clientX) {
  if (!dockSnapOn()) return null;
  for (const side of SIDES) {
    const el = riverEl(side);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (side === 'left' ? clientX <= r.right + RIVER_CATCH : clientX >= r.left - RIVER_CATCH) {
      return side;
    }
  }
  return null;
}

function endDrag(ev) {
  if (!drag) return;
  if (ev?.pointerId !== undefined && ev.pointerId !== drag.id) return;
  const { w } = drag;
  window.removeEventListener('pointermove', onDrag);
  window.removeEventListener('pointerup', endDrag);
  window.removeEventListener('pointercancel', endDrag);
  window.removeEventListener('blur', endDrag);
  try { w.head.releasePointerCapture?.(drag.id); } catch { /* already released */ }
  for (const side of SIDES) riverEl(side)?.classList.remove('target');

  /* Dropped where the pointer was let go. A cancel, a blur or a missed release
     carries no usable position (a cancel reports 0,0, which is the left river),
     so those use the last place it was seen. */
  const dropped = ev?.type === 'pointerup' || ev?.type === 'pointermove';
  const x = dropped ? ev.clientX : drag.lastX;
  const y = dropped ? ev.clientY : drag.lastY;
  if (dragMoved) {
    const side = riverAt(x);
    if (side) {
      lay(w.key).docked = true;
      lay(w.key).side = side;
      dockInOrder(w, y);
    }
    apply(w);
    saveLayout();
  }
  drag = null;
  // Let the click that follows this pointerup through, then forget the drag.
  setTimeout(() => { dragMoved = false; }, 0);
}

/* Dropped into the river, a window takes the place its own top edge asks for,
   so the column ends up in the order you arranged rather than the order you
   happened to open things. */
function dockInOrder(w, clientY) {
  const river = riverEl(sideOf(w.key));
  if (!river) return;
  const sibs = [...river.children].filter(c => c !== w.el && !c.hidden);
  const before = sibs.find(c => clientY < c.getBoundingClientRect().top + c.offsetHeight / 2);
  river.insertBefore(w.el, before || null);
}

/* ---- resizing ----

   Every window pulls out from its edges. Floating, all eight (four edges, four
   corners) change the window's own size, and a pull from the top or left moves
   it too so the far side stays where it was. Docked, only the edge facing the
   map pulls, and what it changes is the river's width: the windows in a column
   share one width, so one pulls them all.

   The same rules as the move, for the same reasons. The listeners are on the
   window, not the handle, and the capture is taken once more where it could be
   lost; a release nobody heard, a cancel or a lost focus ends it. A resize and
   a move exclude each other: the handles are not in the head, startDrag
   declines while one is live, and startResize declines while a drag is. A
   window popped out into another browser window has no handles (the second
   window is the window) and takes none of this. */

const EDGES = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
const MIN_W = 180;
const MIN_H = 90;

let rsz = null;

/** The smallest a window may be: its own CSS minimum where it has one. */
function minSize(el) {
  const cs = getComputedStyle(el);
  return {
    w: Math.max(parseFloat(cs.minWidth) || 0, MIN_W),
    h: Math.max(parseFloat(cs.minHeight) || 0, MIN_H),
  };
}

function startResize(w, edge, ev) {
  if (ev.button !== 0 || w.popped || drag) return;
  ev.preventDefault();
  ev.stopPropagation();
  if (rsz) endResize();
  const st = lay(w.key);
  const stageR = $('stage').getBoundingClientRect();
  const r = w.el.getBoundingClientRect();
  const side = sideOf(w.key);
  const wide = riverEl(side)?.classList.contains('wide') || false;
  rsz = {
    w, st, edge, side, wide,
    id: ev.pointerId,
    docked: !!st.docked,
    handle: ev.currentTarget,
    sx: ev.clientX, sy: ev.clientY,
    // where the window is, relative to the map it floats over
    l: r.left - stageR.left, t: r.top - stageR.top, wd: r.width, ht: r.height,
    riverStart: riverEl(side)?.getBoundingClientRect().width || r.width,
    stageR,
    min: minSize(w.el),
  };
  try { rsz.handle.setPointerCapture?.(ev.pointerId); } catch { /* the pointer is already gone */ }
  document.body.classList.add('gw-resizing');
  rsz.handle.classList.add('live');
  window.addEventListener('pointermove', onResize);
  window.addEventListener('pointerup', endResize);
  window.addEventListener('pointercancel', endResize);
  window.addEventListener('blur', endResize);
}

function onResize(ev) {
  if (!rsz || ev.pointerId !== rsz.id) return;
  if (ev.pointerType === 'mouse' && ev.buttons === 0) return endResize(ev);
  const { w, st, edge, stageR, min } = rsz;
  const dx = ev.clientX - rsz.sx;
  const dy = ev.clientY - rsz.sy;

  if (rsz.docked) {
    /* The free edge is the one facing the map: the right edge of a left river,
       the left edge of a right one. */
    const grow = rsz.side === 'left' ? dx : -dx;
    riverW[riverSlot(rsz.side, rsz.wide)] = clampRiver(rsz.riverStart + grow);
    syncRiver();
    return;
  }

  let { l, t, wd, ht } = rsz;
  const right = l + rsz.wd;
  const bottom = t + rsz.ht;
  const maxW = stageR.width;
  const maxH = stageR.height;
  if (edge.includes('e')) wd = Math.max(min.w, Math.min(rsz.wd + dx, maxW - l));
  if (edge.includes('w')) { wd = Math.max(min.w, Math.min(rsz.wd - dx, right)); l = right - wd; }
  if (!st.collapsed) {
    if (edge.includes('s')) ht = Math.max(min.h, Math.min(rsz.ht + dy, maxH - t));
    if (edge.includes('n')) { ht = Math.max(min.h, Math.min(rsz.ht - dy, bottom)); t = bottom - ht; }
  }
  st.x = Math.round(l);
  st.y = Math.round(t);
  st.w = Math.round(wd);
  if (!st.collapsed && (edge.includes('n') || edge.includes('s'))) st.h = Math.round(ht);
  w.el.style.left = st.x + 'px';
  w.el.style.top = st.y + 'px';
  sizeFloating(w, st);
}

function endResize(ev) {
  if (!rsz) return;
  if (ev?.pointerId !== undefined && ev.pointerId !== rsz.id) return;
  window.removeEventListener('pointermove', onResize);
  window.removeEventListener('pointerup', endResize);
  window.removeEventListener('pointercancel', endResize);
  window.removeEventListener('blur', endResize);
  try { rsz.handle.releasePointerCapture?.(rsz.id); } catch { /* already released */ }
  rsz.handle.classList.remove('live');
  document.body.classList.remove('gw-resizing');
  rsz = null;
  saveLayout();
}
