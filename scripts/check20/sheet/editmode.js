/* Edit mode on the shared sheet, seen from the DOM.

   A row's Edit button (gear: data-act="edit"; features: data-feat="edit")
   opens that row's editor (.geareditor, .feateditor). Two things hold in both
   apps, whichever section drew the row:

   - While an editor is open its Edit button reads as pressed: aria-pressed,
     the `on` class, and `atk` (the gold one, the only lit look the row
     buttons have until the sheet's CSS styles `.rowact.on`).
   - Pressing any other action button (an attack, a roll, a cast, a send)
     leaves edit mode first: the open editors are closed by pressing their
     Edit buttons, then the action goes on.

   watchEditMode(root) wires both onto a container that holds sections. The
   table calls it for each sheet window, the Companion for its panel stack.
   Sections repaint themselves, so the lit state is re-read when the DOM
   changes. */

export const EDIT_BTN = '[data-act="edit"],[data-feat="edit"]';
export const EDITOR = '.geareditor,.feateditor';
export const ACTION_BTN = '.rowact:not([data-act="edit"]):not([data-feat="edit"])';

/** The Edit buttons of rows whose editor is open, in document order. */
export function openEditButtons(root) {
  const out = [];
  if (typeof root?.querySelectorAll !== 'function') return out;
  for (const ed of root.querySelectorAll(EDITOR)) {
    const row = ed.closest('[data-key],[data-fk]');
    const b = row?.querySelector(EDIT_BTN);
    if (b && !out.includes(b)) out.push(b);
  }
  return out;
}

/** Marks every Edit button under `root`: pressed when its editor is open. */
export function syncEditLit(root) {
  if (typeof root?.querySelectorAll !== 'function') return;
  const open = openEditButtons(root);
  for (const b of root.querySelectorAll(EDIT_BTN)) {
    const on = open.includes(b);
    b.setAttribute('aria-pressed', String(on));
    b.classList.toggle('on', on);
    b.classList.toggle('atk', on);
  }
}

/** True when a click on `target` is an action button of a row (not Edit). */
export const isActionTarget = target => !!target?.closest?.(ACTION_BTN);

/** Closes every open editor under `root`. Returns how many were open. */
export function leaveEditMode(root) {
  const open = openEditButtons(root);
  for (const b of open) b.click();
  return open.length;
}

/**
 * Wires the lit Edit button and "an action leaves edit mode" onto `root`.
 * Returns a function that takes both off again.
 */
export function watchEditMode(root) {
  if (!root || typeof root.addEventListener !== 'function') return () => {};
  const onClick = e => { if (isActionTarget(e.target)) leaveEditMode(root); };
  root.addEventListener('click', onClick, true);
  let queued = false;
  const sync = () => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => { queued = false; syncEditLit(root); });
  };
  const seen = typeof MutationObserver === 'function' ? new MutationObserver(sync) : null;
  seen?.observe(root, { childList: true, subtree: true });
  syncEditLit(root);
  return () => {
    root.removeEventListener('click', onClick, true);
    seen?.disconnect();
  };
}
