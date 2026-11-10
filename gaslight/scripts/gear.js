/* The Gear panel: now the shared Inventory section (one-sheet S5).

   Everything that was here (Equipped and Pack, Hands, the editor, Give, the
   catalogue, attacking with a weapon) moved to
   scripts/check20/sheet/sections/inventory.js, which the Companion mounts
   too. This keeps the table's names, so sheet.js and tokencard.js did not
   change, and mounts the section with the table's host (sheethost.js).
   Notes: gaslight/docs/notes/one-sheet-s5.md. */

import { load } from './data.js';
import { tableHost } from './sheethost.js';
import { mountSection } from '../../scripts/check20/sheet/mount.js';
import {
  resetInventoryUi, attackWith as attackThrough, INVENTORY_DATA,
} from '../../scripts/check20/sheet/sections/inventory.js';

let onChanged = () => { };

export function initGear(changedCallback) { onChanged = changedCallback; }
export const ensureGearData = () => load(...INVENTORY_DATA);
export const resetGearBrowser = () => resetInventoryUi();

/* What kind of thing this is: scripts/check20/inventory.js. */
export { gearKind } from '../../scripts/check20/inventory.js';
export { cardActions, weaponsOf } from '../../scripts/check20/sheet/sections/inventory.js';

/** The section, mounted for this character. The rail draws it again on every
    change, so each draw is a fresh mount into a fresh element. */
export function renderGearPanel(ch) {
  const el = document.createElement('div');
  mountSection('inventory', el, tableHost(ch, onChanged));
  return el;
}

/** The token card's attack: the same roll as the row's. */
export const attackWith = (ch, it) => attackThrough(tableHost(ch, onChanged), ch, it);
