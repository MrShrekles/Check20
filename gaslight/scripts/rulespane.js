/* The sidebar's Rules tab: the table's one Rules (one-sheet S10).

   The shared Rules section (scripts/check20/sheet/sections/rules.js), the
   same one the Companion's Rules panel draws: the glossary, the damage
   tables, the conditions and the actions under one search box. The rail's
   own Reference section used to show three of the four again, per
   character, with Apply on the conditions; it is gone, and conditions are
   put on in Play.

   Character-free: the section edits nothing, so its host carries no
   character. A table roll or an action Send goes out as whoever the chat box
   is speaking as (`speaker`), so a player rolling a table from here rolls it
   in their own name. */

import { $ } from './dom.js';
import { tableHost } from './sheethost.js';
import { mountSection } from '../../scripts/check20/sheet/mount.js';
import '../../scripts/check20/sheet/sections/rules.js';

let mount = null;

/** The host the pane mounts with: the table's, with the chat speaker. */
export function rulesHost() {
  const host = tableHost({ name: '' }, () => { });
  host.speaker = () => $('speaker')?.value || '';
  return host;
}

/** Draw it again: after data the section reads has arrived elsewhere. */
export function renderRulesPane() { mount?.redraw(); }

export function initRulesPane() {
  const el = $('rulesMount');
  if (!el || mount) return;
  mount = mountSection('rules', el, rulesHost());
}
