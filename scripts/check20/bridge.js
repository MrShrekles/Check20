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
   event.

   One-sheet S4 adds a second global, `window.Check20Sheet`: the pieces a
   shared sheet section is mounted with (mount.js, host.js, redraw.js) and the
   helpers sections draw with (html.js, rowcard.js, reorder.js, origins.js,
   formulas.js, lookups.js), all in scripts/check20/sheet/. It is set before
   `window.Check20`, so a page that waited for the rules has it too, and
   `check20-sheet-ready` is dispatched alongside `check20-ready`. The data
   lookups are on both globals (no name in lookups.js is used by any module
   spread into Check20; gaslight/tests/s4-seam.test.mjs checks that). */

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
import * as monsterfeatures from './monsterfeatures.js';
import * as monstervariations from './monstervariations.js';
import * as monsterdefenses from './monsterdefenses.js';
import * as invite from './invite.js';
import * as accent from './accent.js';
/* Named, not spread whole: shape.js already exports a pruneDurations that the
   Companion's load path relies on. */
import {
  setDuration, dropDuration, roundsLeft, tickDurations, expiryLine,
  clampRounds, timeCondition, roundsOn, durationLabel, durationLabels,
} from './durations.js';
const durations = {
  setDuration, dropDuration, roundsLeft, tickDurations, expiryLine,
  clampRounds, timeCondition, roundsOn, durationLabel, durationLabels,
};
import * as charmerge from './charmerge.js';
import * as narratorset from './narratorset.js';
import * as lookups from './sheet/lookups.js';
import { registerSection, mountSection, sections } from './sheet/mount.js';
import { checkHost, HOST_FUNCTIONS, HOST_OPTIONAL, LAYOUTS } from './sheet/host.js';
import { redrawKeepingFocus, focusKey, focusSelector, matchFocus } from './sheet/redraw.js';
import * as html from './sheet/html.js';
import * as rowcard from './sheet/rowcard.js';
import * as reorder from './sheet/reorder.js';
import * as origins from './sheet/origins.js';
import * as formulas from './sheet/formulas.js';
/* The shared sections register themselves by name on import (S5: Inventory),
   so mountSection('inventory', ...) finds them. */
import './sheet/sections/inventory.js';
/* S6: Bio. */
import './sheet/sections/bio.js';
/* S7: Play. */
import './sheet/sections/play.js';
import './sheet/sections/loyalty.js';
/* S8: Features. Its picker state is module-level, so the page reaches it as
   window.Check20Sheet.features (openSpeciesDrill, resetFeaturePicker). */
import * as featuresSection from './sheet/sections/features.js';
/* S9: Spells and Progression. */
import * as spellsSection from './sheet/sections/spells.js';
import * as progressionSection from './sheet/sections/progression.js';
/* S10: Rules, and its model (on Check20 too, for the Companion's table roll). */
import './sheet/sections/rules.js';
/* S25: the shop counter, and its rules and room writes. */
import './sheet/sections/shop.js';
import * as shop from './shop.js';
import * as shoproom from './shoproom.js';
import * as rulesref from './rulesref.js';
/* S13: the table mood, worn from the room document. */
import * as mood from './mood.js';
import * as loyalty from './loyalty.js';
/* S20: the X-card and the whisper, under their own name. */
import * as safety from './safety.js';
/* B11: stances (take, leave, the cap, dropped as the holder's turn starts). */
import * as stances from './stances.js';
/* B14b: notes on a token (who may read them, the player's own). */
import * as tokennotes from './tokennotes.js';
/* How long a toast stays up, by its length (the table's toasts and the Companion's). */
import * as toasttime from './toasttime.js';
import * as initclaim from './initclaim.js';
/* B7: the journal's room copy (who may read an entry, the room document, the
   offline copy, the thread). Under its own name, Check20.journal, and not
   spread: visibilityOf, entriesFor and the like are generic names that would
   sit badly among the rules. */
import * as journalvis from './journalvis.js';
import * as journalroom from './journalroom.js';
import * as journalthread from './journalthread.js';
const journal = Object.freeze({ ...journalvis, ...journalroom, ...journalthread });

window.Check20Sheet = Object.freeze({
  registerSection, mountSection, sections,
  checkHost, HOST_FUNCTIONS, HOST_OPTIONAL, LAYOUTS,
  redrawKeepingFocus, focusKey, focusSelector, matchFocus,
  features: featuresSection,
  spells: spellsSection,
  progression: progressionSection,
  ...html, ...rowcard, ...reorder, ...origins, ...formulas, ...lookups,
});
window.Check20 = Object.freeze({ ...dice, ...rules, ...detect, ...character, ...shape, ...cards, ...tray, ...inventory, ...sheetview, ...featurelist, ...monsterfeatures, ...monstervariations, ...monsterdefenses, ...invite, ...accent, ...durations, ...charmerge, ...narratorset, ...lookups, ...rulesref, ...stances, journal, ...tokennotes, ...toasttime, shop: { ...shop, ...shoproom }, loyalty, safety, initclaim, ...mood });
document.dispatchEvent(new CustomEvent('check20-ready'));
document.dispatchEvent(new CustomEvent('check20-sheet-ready'));
