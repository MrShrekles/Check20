/* The Progression panel: now the shared Progression section (one-sheet S9).

   Experience, the path and talent steps, the grant each step gives (asked
   inline under the step now, not in a modal) and Custom Gains moved to
   scripts/check20/sheet/sections/progression.js, which the Companion mounts
   too; the rules are scripts/check20/steps.js. This keeps the table's names,
   so sheet.js and partypanel.js did not change, and mounts the section with
   the table's host (sheethost.js). Notes: gaslight/docs/notes/one-sheet-s9.md. */

import { tableHost } from './sheethost.js';
import { mountSection } from '../../scripts/check20/sheet/mount.js';
import '../../scripts/check20/sheet/sections/progression.js';

export { XP_PER_STEP, xpSpent, xpAvailable, isFree } from '../../scripts/check20/steps.js';
export { resetProgressionUi } from '../../scripts/check20/sheet/sections/progression.js';

let onChanged = () => { };
export function initProgression(changedCallback) { onChanged = changedCallback; }

export function renderProgressionPanel(ch) {
  const el = document.createElement('div');
  mountSection('progression', el, tableHost(ch, onChanged));
  return el;
}
