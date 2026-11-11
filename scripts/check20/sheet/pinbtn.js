/* The "pin to the quick bar" button a shared section draws on a row
   (one-sheet S11).

   Every section draws it the same way; whether it shows is the host's
   choice. mount.js adds `c20-pins` to the mount when the host has a `pin`
   member (the table's) and takes the clicks itself, so a section only draws
   the button. Without that class, styles/sheet/pins.css keeps it out of the
   way: the Companion has no quick bar (ruled 2026-11-09).

   The pin rides on the button as JSON in data-pin. */

import { esc } from './html.js';
import { isPinned } from '../pins.js';

const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6l-1 6 4 4H6l4-4z"/><path d="M12 13v8"/></svg>';

/** The button for `pin` on `ch`, or '' when there is no pin. */
export function qpin(ch, pin) {
  if (!pin) return '';
  const on = isPinned(ch, pin);
  const title = on ? `Unpin ${pin.label} from the quick bar` : `Pin ${pin.label} to the quick bar`;
  return `<button type="button" class="qpin${on ? ' on' : ''}" data-pin="${esc(JSON.stringify(pin))}"
    aria-pressed="${on}" title="${esc(title)}" aria-label="${esc(title)}">${ICON}</button>`;
}

/** The pin a clicked button carries, or null. */
export function pinFromButton(btn) {
  try {
    const p = JSON.parse(btn?.dataset?.pin || 'null');
    return p && typeof p === 'object' ? p : null;
  } catch { return null; }
}
