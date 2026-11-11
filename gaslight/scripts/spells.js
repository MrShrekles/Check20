/* The Spells panel: now the shared Spells section (one-sheet S9).

   The Spellcasting check block, Mana with Recover, the Favourites and All
   tabs, search, origin and sort, casting at a tier and reading a tier out
   moved to scripts/check20/sheet/sections/spells.js, which the Companion
   mounts too. This keeps the table's names, so sheet.js barely changed, and
   mounts the section with the table's host (sheethost.js). The two tabs are
   inside the section now, not on the rail's sub-tab bar.
   Notes: gaslight/docs/notes/one-sheet-s9.md. */

import { load } from './data.js';
import { tableHost } from './sheethost.js';
import { mountSection } from '../../scripts/check20/sheet/mount.js';
import { resetSpellsUi, SPELLS_DATA } from '../../scripts/check20/sheet/sections/spells.js';

export { INTENTS } from '../../scripts/check20/sheet/sections/spells.js';
/** Dice formulas embedded in effect text, e.g. "[[2d6 + 3]]". */
export { markedFormulas as effectFormulas } from './formulas.js';

let onChanged = () => { };

export function initSpells(changedCallback) { onChanged = changedCallback; }
export const ensureSpellData = () => load(...SPELLS_DATA);
export const resetSpellBrowser = () => resetSpellsUi();

/** The section, mounted for this character. The rail draws it again on every
    change, so each draw is a fresh mount into a fresh element. */
export function renderSpellsPanel(ch) {
  const el = document.createElement('div');
  mountSection('spells', el, tableHost(ch, onChanged));
  return el;
}
