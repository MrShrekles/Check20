/* The Bio panel: now the shared Bio section (one-sheet S6).

   Name, Species, the Details grid (Wealth included), Colours, Notes,
   Loyalty & NPCs, the species lore and Print sheet moved to
   scripts/check20/sheet/sections/bio.js, which the Companion mounts too. This
   keeps the table's names, so sheet.js did not change its calls, mounts the
   section with the table's host (sheethost.js) plus the table's own ways of
   choosing a species, previewing colours and printing, and adds the
   table-only "Your account" block after it.
   Notes: gaslight/docs/notes/one-sheet-s6.md. */

import { applyAccent } from './theme.js';
import { accountBlock } from './charpick.js';
import { isPlayerMode, PLAYER_CHAR_ID } from './session.js';
import { setNotifyFocus } from './notify.js';
import { tableHost } from './sheethost.js';
import { mountSection } from '../../scripts/check20/sheet/mount.js';
import '../../scripts/check20/sheet/sections/bio.js';

let onChanged = () => { };
let pickSpecies = null;

/** `opts.pickSpecies(ch)` opens the Features Identity species drill (sheet.js). */
export function initBio(changedCallback, opts = {}) {
  onChanged = changedCallback;
  pickSpecies = typeof opts.pickSpecies === 'function' ? opts.pickSpecies : null;
}

/* "Print sheet": hands this character to the paper sheet (charsheet.html) the
   same way the phone does, by leaving a copy under one localStorage key, and
   opens it. A character in the table is not in localStorage otherwise. */
export function printSheet(ch) {
  try { localStorage.setItem('arc-print-handoff', JSON.stringify(ch)); } catch { /* private mode: the sheet opens on what it can find */ }
  window.open('../charsheet.html?from=handoff', '_blank', 'noopener');
}

/** The table's host for Bio: sheethost.js plus the three optional members. */
export function bioHost(ch) {
  const host = tableHost(ch, (c, what) => {
    if (what === 'bio.name') setNotifyFocus(c.name);
    onChanged(c, what);
  });
  if (pickSpecies) host.pickSpecies = c => pickSpecies(c);
  // Preview on the character's sheet window while dragging; the section saves when the choice is made.
  host.previewAccent = pair => applyAccent(
    [...document.querySelectorAll('.sheetwin')].find(w => w.dataset.char === ch.id), pair);
  host.printSheet = printSheet;
  return host;
}

export function renderBioPanel(ch) {
  const frag = document.createDocumentFragment();
  const el = document.createElement('div');
  mountSection('bio', el, bioHost(ch));
  frag.appendChild(el);
  // Only for the player's own character: the Narrator's party has no account here.
  const acct = isPlayerMode() && ch.id === PLAYER_CHAR_ID ? accountBlock() : null;
  if (acct) frag.appendChild(acct);
  return frag;
}
