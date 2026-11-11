/* Where a shared sheet section is mounted into an app (one-sheet S4).

   A section is written once and registered here by name:

     registerSection('inventory', { render(host, el) { ...; return cleanup; } })

   render fills `el` and wires its events; it may return a cleanup function,
   called before the next render and on unmount. `host` is the app's side of
   the contract in host.js; the section touches nothing else of the app.

   An app mounts it into an element of its own:

     const m = mountSection('inventory', el, host);
     m.redraw();     // after the character changed underneath it
     m.unmount();

   redraw() goes through redrawKeepingFocus (redraw.js), so a phone keeps its
   keyboard and caret when the section is drawn again under the player's
   thumb.

   No section is registered yet: S5 registers Inventory. The Companion reaches
   this as window.Check20Sheet (scripts/check20/bridge.js); the table imports
   it. */

import { checkHost } from './host.js';
import { redrawKeepingFocus } from './redraw.js';
import { pinFromButton } from './pinbtn.js';

const registry = new Map();

/** Adds a section. A name can be registered once. */
export function registerSection(name, def) {
  if (typeof name !== 'string' || !name) throw new Error('sheet section: a name is needed');
  if (!def || typeof def.render !== 'function') throw new Error(`sheet section "${name}": render(host, el) is missing`);
  if (registry.has(name)) throw new Error(`sheet section "${name}" is already registered`);
  registry.set(name, def);
}

/** The names of the registered sections, in the order they were registered. */
export const sections = () => [...registry.keys()];

/**
 * Mounts a registered section into `el` for `host`. Throws when the name is
 * not registered or the host is missing a member (checkHost names them).
 * Returns { redraw(), unmount() }; both do nothing once unmounted.
 */
export function mountSection(name, el, host) {
  const def = registry.get(name);
  if (!def) {
    const known = sections();
    throw new Error(`sheet section "${name}" is not registered (${known.length ? 'known: ' + known.join(', ') : 'none are'})`);
  }
  checkHost(host);
  if (!el) throw new Error(`sheet section "${name}": no element to mount into`);

  let cleanup = null;
  let live = true;
  /* S11: a host that can pin (the table's quick bar) shows every section's
     pin buttons and takes their clicks here, before the section's own
     listeners, so a section only draws the button (pinbtn.js). */
  const pins = typeof host.pin === 'function';
  const onPin = e => {
    const b = e.target?.closest?.('[data-pin]');
    if (!b) return;
    e.preventDefault?.();
    e.stopPropagation?.();
    const p = pinFromButton(b);
    if (p) host.pin(p);
  };
  if (pins) {
    el.classList?.add('c20-pins');
    el.addEventListener?.('click', onPin, true);
  }
  const tidy = () => {
    const c = cleanup;
    cleanup = null;
    if (c) c();
  };
  const draw = () => {
    tidy();
    const r = def.render(host, el);
    cleanup = typeof r === 'function' ? r : null;
  };

  draw();
  return {
    redraw() { if (live) redrawKeepingFocus(el, draw); },
    unmount() {
      if (!live) return;
      live = false;
      tidy();
      if (pins) el.removeEventListener?.('click', onPin, true);
    },
  };
}
