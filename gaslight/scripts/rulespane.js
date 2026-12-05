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
   in their own name.

   The tab can pop out into its own browser window for a second screen
   (popwin.js, the same way the sheet does): the live mount is moved into that
   window, the pane keeps a one-line note and a button to bring it back, and
   what the section opens (the roll tray) finds the window through
   sheethome.js. */

import { $, toast } from './dom.js';
import { tableHost } from './sheethost.js';
import { setHome } from './sheethome.js';
import { openPopWindow } from './popwin.js';
import { togglePin, MAX_PINS } from '../../scripts/check20/pins.js';
import { mountSection } from '../../scripts/check20/sheet/mount.js';
import '../../scripts/check20/sheet/sections/rules.js';

const HOME_ID = 'rules';
let mount = null;
let pop = null;
/* Set by main.js (S11): whose pins the buttons show and change. */
let active = () => null;
let changedFn = () => { };

/** The host the pane mounts with: the table's, with the chat speaker, and
    pins that go on the character whose sheet is set (S11), or on `forChar`
    when a sheet window mounts its own Rules tab (S14). */
export function rulesHost(forChar = null) {
  const who = () => forChar || active();
  const stub = { name: '' };
  const host = tableHost(stub, () => { }, forChar?.id ?? HOME_ID);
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
  setHome(HOME_ID, () => el);
  addPopBar(el);
}

/* ---- pop out ---- */

const POP_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/></svg>';

/* A slim row above the section: the pop out button, and while it is out, a
   note that says where the Rules went. */
function addPopBar(el) {
  const bar = document.createElement('div');
  bar.className = 'rulespopbar';
  bar.innerHTML = `<span class="rulespopnote" hidden>The Rules are in their own window.</span>
    <button type="button" class="gwbtn" data-rulespop title="Pop out to its own window">${POP_ICON}</button>`;
  el.parentElement.insertBefore(bar, el);
  const btn = bar.querySelector('[data-rulespop]');
  const note = bar.querySelector('.rulespopnote');
  const show = out => {
    note.hidden = !out;
    btn.title = out ? 'Bring back to the table' : 'Pop out to its own window';
  };
  const home = () => {
    pop = null;
    bar.after(el);   // back under the bar, in the pane
    show(false);
    mount?.redraw();
  };
  btn.addEventListener('click', () => {
    if (pop) return pop.close();
    /* A single click opens it: pop is set at once so a second click closes
       the window that is still loading rather than opening another. */
    pop = openPopWindow({
      name: 'gaslight-rules',
      title: 'Rules - Check20',
      bodyClass: 'rulespop',
      features: 'popup=yes,width=520,height=820',
      onReady: doc => {
        doc.body.appendChild(el);
        show(true);
        mount?.redraw();
      },
      onClosed: home,
    });
    if (pop) btn.title = 'Bring back to the table';
  });
}
