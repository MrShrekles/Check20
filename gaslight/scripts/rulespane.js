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

import { $, toast } from './dom.js';
import { tableHost } from './sheethost.js';
import { togglePin, MAX_PINS } from '../../scripts/check20/pins.js';
import { mountSection } from '../../scripts/check20/sheet/mount.js';
import '../../scripts/check20/sheet/sections/rules.js';

let mount = null;
/* Set by main.js (S11): whose pins the buttons show and change. */
let active = () => null;
let changedFn = () => { };

/** The host the pane mounts with: the table's, with the chat speaker, and
    pins that go on the character whose sheet is set (S11), or on `forChar`
    when a sheet window mounts its own Rules tab (S14). */
export function rulesHost(forChar = null) {
  const who = () => forChar || active();
  const stub = { name: '' };
  const host = tableHost(stub, () => { }, forChar?.id);
  host.getChar = () => who() || stub;
  host.speaker = () => $('speaker')?.value || '';
  host.pin = p => {
    const ch = who();
    if (!ch) return toast('Set a character first: their pins go on their quick bar.');
    const r = togglePin(ch, p);
    if (r === 'full') return toast(`The quick bar holds ${MAX_PINS}. Unpin one first.`);
    if (r) { toast(r === 'added' ? `${p.label} pinned to the quick bar` : `${p.label} unpinned`); changedFn(ch); }
  };
  return host;
}

/** Draw it again: after data the section reads has arrived elsewhere. */
export function renderRulesPane() { mount?.redraw(); }

/** `opts.activeCharacter()` and `opts.changed(ch)` come from sheet.js. */
export function initRulesPane(opts = {}) {
  if (typeof opts.activeCharacter === 'function') active = opts.activeCharacter;
  if (typeof opts.changed === 'function') changedFn = opts.changed;
  const el = $('rulesMount');
  if (!el || mount) return;
  mount = mountSection('rules', el, rulesHost());
}
