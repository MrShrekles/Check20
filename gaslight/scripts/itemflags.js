/* Two per-item settings the Narrator flips from a panel or a card
   (fix-table-ui). Pure: no page, no sync. The callers repaint, relight and
   publish.

   - `narrator: true` (B4): the item is the Narrator's only. Not drawn for the
     players, never put on the board, lights nothing. The Style panel (#pop)
     had the only box for it; the token cards now carry the same box.
   - `locked: true`: the hand leaves the item alone. A click does not pick it
     up to drag (pickStack in hittest.js skips it unless `locked` is asked
     for, as it does for a locked group), the marquee and Ctrl+A pass it by,
     the eraser, the arrow keys and the Delete key refuse it. A click on it
     still opens its card or panel, which is where Unlock is.

   Both are settings, not moves, so neither is in the undo history (as the
   lock of a group and the Narrator-only box were not, B14a). */

/** Set or clear `narrator`. True when it changed. */
export function setNarratorOnly(it, on) {
  if (!it) return false;
  const was = it.narrator === true;
  if (on) it.narrator = true; else delete it.narrator;
  return was !== !!on;
}

/** Whether the item itself is locked (not its group: see itemFree). */
export const itemLocked = it => it?.locked === true;

/** Set or clear `locked`. True when it changed. */
export function setItemLocked(it, on) {
  if (!it) return false;
  const was = itemLocked(it);
  if (on) it.locked = true; else delete it.locked;
  return was !== !!on;
}

/**
 * The Narrator-only box for a token card, or '' when this screen should not
 * offer it (a player, the Narrator's Player view, or a token a player owns
 * from the Companion, which always reaches its player: tokennote.js).
 */
export function narratorOnlyHTML(it, show) {
  if (!show || !it || it.playerUid) return '';
  return `<label class="tcnar" title="Hidden from the players: not drawn on their screens, not sent to them, lights nothing">
      <input type="checkbox" data-narrator-only${it.narrator === true ? ' checked' : ''}> Narrator only
    </label>`;
}

/** Wire the box narratorOnlyHTML drew. `after(it)` runs when it changed. */
export function wireNarratorOnly(card, it, after) {
  const box = card?.querySelector?.('[data-narrator-only]');
  if (!box) return;
  box.addEventListener('change', () => { if (setNarratorOnly(it, box.checked)) after?.(it); });
}
