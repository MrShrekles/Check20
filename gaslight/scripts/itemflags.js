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
 * What the menu on a token (S17, tokenmenu.js) offers whoever is looking, or
 * null for no menu. A player has one on their own token only. Player view is a
 * preview, so it has no Narrator only.
 */
export function tokenMenuParts(it, { playerMode = false, playerView = false, ownCharId = '' } = {}) {
  /* A placed object (furniture, a chest) has the Narrator's menu and nobody
     else's: its note ("what is in it"), the eye, and the Style panel. */
  if (it?.kind === 'fixture') {
    return playerMode || playerView ? null : { flip: false, style: true, height: false, narratorOnly: true };
  }
  if (!it || it.kind !== 'token') return null;
  if (playerMode) {
    return it.charId && it.charId === ownCharId
      ? { flip: true, style: true, height: false, narratorOnly: false } : null;
  }
  return { flip: true, style: true, height: true, narratorOnly: !playerView && !it.playerUid };
}

/**
 * A token's height, a step up or down. A step is one cell, whatever a cell
 * measures: five feet on a battlemap, ten miles on a world map. Flying is a
 * position, so it lives on the token; on the ground it has no field.
 */
export function stepHeight(it, dir, per) {
  const step = Number(per) > 0 ? Number(per) : 5;
  it.elev = Math.round(((+it.elev || 0) + (dir > 0 ? step : -step)) * 10) / 10;
  if (!it.elev) delete it.elev;
  return it;
}

/**
 * The Narrator-only switch for a token card's header, or '' when this screen
 * should not offer it (a player, the Narrator's Player view, or a token a
 * player owns from the Companion, which always reaches its player:
 * tokennote.js). An eye: open while the players see it, struck through and
 * lit while it is the Narrator's only (hand check 2026-11-28).
 */
export function narratorOnlyHTML(it, show) {
  if (!show || !it || it.playerUid) return '';
  const on = it.narrator === true;
  return `<button type="button" class="icobtn tcnar" data-narrator-only aria-pressed="${on}"
        title="Narrator only: hidden from the players, not sent to them, lights nothing. Click to switch.">
        <svg viewBox="0 0 24 24"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/><path class="tcnarx" d="M4 4l16 16"/></svg>
      </button>`;
}

/** Wire the switch narratorOnlyHTML drew. `after(it)` runs when it changed. */
export function wireNarratorOnly(card, it, after) {
  const btn = card?.querySelector?.('[data-narrator-only]');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const on = btn.getAttribute('aria-pressed') !== 'true';
    btn.setAttribute('aria-pressed', String(on));
    if (setNarratorOnly(it, on)) after?.(it);
  });
}
