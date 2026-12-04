/* The Narrator sheet (S19): one window to run encounters, monsters and events
   from. It gathers what the table already has; each tab is a module of its
   own that calls into the thing it shows.

   This file is the window: the inner tabs, the last one remembered in this
   browser, and the redraws. A pane is { draw(el, ctx), signature?() }: `draw`
   fills an empty element, `ctx.sheet` is the sheet's data and `ctx.redraw()`
   draws it again; `signature` is a string that changes when something the
   pane shows changed somewhere else. Its data is nsheetdata.js. */

import { state } from './state.js';
import { isPlayerMode } from './session.js';
import { isOpen, renderIfOpen } from './dock.js';
import { NSHEET_TABS, sheetOf } from './nsheetdata.js';
import { rulesHost } from './rulespane.js';
import { rollsPane } from './nsheetrolls.js';
import { encounterPane } from './nsheetencounter.js';
import { partyPane } from './nsheetparty.js';
import { prepPane } from './nsheetprep.js';
import { mountSection } from '../../scripts/check20/sheet/mount.js';
import { redrawKeepingFocus } from '../../scripts/check20/sheet/redraw.js';
import '../../scripts/check20/sheet/sections/rules.js';

const PANES = {
  encounter: encounterPane,
  rolls: rollsPane,
  party: partyPane,
  prep: prepPane,
  // The one Rules, the same section the sidebar draws.
  rules: { draw: el => { const box = document.createElement('div'); el.appendChild(box); mountSection('rules', box, rulesHost()); } },
};

const TAB_KEY = 'gaslight.nsheet.tab';
const tabs = () => NSHEET_TABS.filter(([k]) => PANES[k]);

let tab = '';
const current = () => {
  if (!tab) { try { tab = localStorage.getItem(TAB_KEY) || ''; } catch { /* private mode */ } }
  return PANES[tab] ? tab : tabs()[0][0];
};

let shownSheet = null;     // the sheet object last drawn: a loaded table swaps it
let shownSig = '';

const sigOf = key => `${key}|${PANES[key].signature?.() ?? ''}`;

/** Fill the window's body. Called by dock.js when it opens, and on a change. */
export function renderNsheet(body) {
  if (!body || isPlayerMode()) return;
  const key = current();
  const sheet = sheetOf(state.narrator ||= {});
  const ctx = { sheet, redraw: () => renderNsheet(body) };
  const keep = body.dataset.at === key ? body.scrollTop : 0;

  redrawKeepingFocus(body, () => {
    body.innerHTML = '';
    const bar = document.createElement('div');
    bar.className = 'subtabs';
    bar.innerHTML = tabs().map(([k, label]) =>
      `<button type="button" data-nstab="${k}" class="${k === key ? 'on' : ''}">${label}</button>`).join('');
    bar.addEventListener('click', e => {
      const b = e.target.closest('[data-nstab]');
      if (!b) return;
      tab = b.dataset.nstab;
      try { localStorage.setItem(TAB_KEY, tab); } catch { /* private mode */ }
      renderNsheet(body);
    });
    const pane = document.createElement('div');
    pane.className = `nspane ns-${key}`;
    body.append(bar, pane);
    PANES[key].draw(pane, ctx);
  });

  body.dataset.at = key;
  body.scrollTop = keep;
  shownSheet = sheet;
  shownSig = sigOf(key);
}

/**
 * After the map is painted: draw the window again when what its open tab shows
 * has changed (a token added, damaged or removed), or a loaded table brought
 * another sheet. Cheap when the window is shut.
 */
export function nsheetTick() {
  if (!isOpen('nsheet') || isPlayerMode()) return;
  if (state.narrator?.sheet !== shownSheet || sigOf(current()) !== shownSig) renderIfOpen('nsheet');
}
