/* Dragging rows into a different order, in both apps (one-sheet S4).

   The Companion's `bindDragReorder` (scripts/active-sheet.js) was the
   original; the table's gaslight/scripts/reorder.js was a port of it with its
   own class names. This is the one copy. gaslight/scripts/reorder.js
   re-exports it, and the Companion calls it through window.Check20Sheet with
   its own class names.

   Pointer events rather than HTML5 drag-and-drop, because the native API
   cannot be styled, fires inconsistently across browsers, and does not work
   with touch at all.

   The container owns one drop line, shown between rows as the pointer passes
   them. The array is reordered in place and `onDrop` is called once, at the
   end, not on every move.

   Bound once per container. A list that is redrawn into the same container
   calls this on every redraw (the Companion does); each call only swaps the
   array and callback, read fresh from the container on drop, so an item moves
   once and not once per redraw. The table builds a new container each time,
   where this makes no difference.

   Options, defaulting to the table's names:
     handle        selector a press must start inside   '.draghandle'
     row           selector of a draggable row          '[data-drag-idx]'
                   (each row carries data-drag-idx, its index in the array)
     lineClass     class of the drop line                'droplinerow'
     draggingClass class on the row while it moves       'dragging'
     vibrate       buzz on pick-up and drop (phones)     false
     eagerLine     make the drop line when binding, as the table always has,
                   rather than on the first drag, as the Companion has   true */

export const TABLE_DRAG = Object.freeze({
  handle: '.draghandle', row: '[data-drag-idx]', lineClass: 'droplinerow',
  draggingClass: 'dragging', vibrate: false, eagerLine: true,
});

export const COMPANION_DRAG = Object.freeze({
  handle: '.drag-handle', row: '[data-drag-idx]', lineClass: 'drag-drop-line',
  draggingClass: 'drag-row--dragging', vibrate: true, eagerLine: false,
});

/**
 * Where a row dropped at `over` (the index of the row under the pointer,
 * `after` when past its middle) lands once the dragged row at `from` has been
 * pulled out. Pure.
 */
export function dropIndex(from, over, after) {
  let to = over + (after ? 1 : 0);
  if (to > from) to--;
  return to;
}

/** Moves array[from] to `to`, in place. Returns true if anything moved. Pure. */
export function moveInPlace(array, from, to) {
  if (!Array.isArray(array) || to < 0 || to === from || from < 0 || from >= array.length) return false;
  const [moved] = array.splice(from, 1);
  array.splice(to, 0, moved);
  return true;
}

/**
 * @param {HTMLElement} container  holds the rows; gets the drop line
 * @param {any[]} array            reordered in place to match
 * @param {() => void} onDrop      called once, after a move that changed things
 * @param {object} [opts]          see the comment above
 */
export function bindDragReorder(container, array, onDrop, opts = {}) {
  if (!container) return;
  const o = { ...TABLE_DRAG, ...opts };

  container._drag = { array, onDrop };
  if (container._dragBound) return;
  container._dragBound = true;

  const buzz = ms => { if (o.vibrate && typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(ms); };

  /* The line lives inside the container, which a redraw may empty, so it is
     found or made when needed. */
  const lineOf = () => {
    let l = [...container.children].find(c => c.classList.contains(o.lineClass));
    if (!l) {
      l = container.ownerDocument.createElement('div');
      l.className = o.lineClass;
      l.hidden = true;
      container.appendChild(l);
    }
    return l;
  };
  if (o.eagerLine) lineOf();

  const clear = () => {
    container.querySelectorAll('.' + o.lineClass).forEach(l => { l.hidden = true; });
    container.querySelectorAll('.' + o.draggingClass).forEach(r => r.classList.remove(o.draggingClass));
  };

  container.addEventListener('pointerdown', e => {
    if (!e.target.closest(o.handle)) return;
    const row = e.target.closest(o.row);
    if (!row) return;
    e.preventDefault();
    buzz(30);

    const from = parseInt(row.dataset.dragIdx, 10);
    // The document the rows are in: a popped-out sheet has its own (S14).
    const doc = container.ownerDocument;
    row.classList.add(o.draggingClass);
    const line = lineOf();
    let to = -1;

    const onMove = ev => {
      ev.preventDefault();
      const target = doc.elementFromPoint(ev.clientX, ev.clientY)?.closest(o.row);
      if (!target || target === row) { line.hidden = true; to = -1; return; }

      const rect = target.getBoundingClientRect();
      const after = ev.clientY > rect.top + rect.height / 2;
      // The dragged row is about to be pulled out, so everything after it shifts.
      to = dropIndex(from, parseInt(target.dataset.dragIdx, 10), after);

      line.hidden = false;
      line.style.top = `${(after ? rect.bottom : rect.top) - container.getBoundingClientRect().top}px`;
    };

    const onUp = () => {
      doc.removeEventListener('pointermove', onMove);
      doc.removeEventListener('pointerup', onUp);
      clear();
      const live = container._drag;
      if (moveInPlace(live.array, from, to)) {
        buzz(15);
        live.onDrop();
      }
      to = -1;
    };

    doc.addEventListener('pointermove', onMove, { passive: false });
    doc.addEventListener('pointerup', onUp);
  });
}
