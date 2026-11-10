/* The shared rules, handed to pages that are not modules.

   The companion (scripts/active-sheet.js) and the shared chat cards
   (scripts/chat-cards.js) are classic scripts with globals, and cannot
   `import`. A page loads this once, as

     <script type="module" src="../scripts/check20/bridge.js"></script>

   placed before its classic scripts, and they read `window.Check20`.

   Order: a module script without `async` runs in the same queue as `defer`
   scripts, in document order, and all of them before DOMContentLoaded. So
   placed first, this has normally run before active-sheet.js does. Normally
   is not always — an old cached page, a slow module graph — so it also
   dispatches `check20-ready` on document, and a page that needs the rules at
   boot waits for whichever comes first: `window.Check20` already set, or the
   event. */

import * as dice from './dice.js';
import * as rules from './rules.js';
import * as detect from './detect.js';
import * as character from './character.js';
import * as shape from './shape.js';
import * as cards from './cards.js';
import * as tray from './tray.js';
import * as inventory from './inventory.js';
import * as sheetview from './sheetview.js';
import * as featurelist from './featurelist.js';
import * as invite from './invite.js';
import * as accent from './accent.js';
/* Named, not spread whole: shape.js already exports a pruneDurations that the
   Companion's load path relies on. */
import { setDuration, dropDuration, roundsLeft, tickDurations, expiryLine } from './durations.js';
const durations = { setDuration, dropDuration, roundsLeft, tickDurations, expiryLine };
import * as charmerge from './charmerge.js';

window.Check20 = Object.freeze({ ...dice, ...rules, ...detect, ...character, ...shape, ...cards, ...tray, ...inventory, ...sheetview, ...featurelist, ...invite, ...accent, ...durations, ...charmerge });
document.dispatchEvent(new CustomEvent('check20-ready'));
