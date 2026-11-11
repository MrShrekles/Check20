# One sheet, stage S12: the Companion's old sheet retired; coverage gaps fail (2026-11-10)

S5 to S10 mounted the shared sections on the Companion and hid its old sheet behind them. That old sheet is now gone: its markup, its code and the CSS only it used. The coverage register reads the shared code for the Companion too, and any gap now fails the test. Not run in a real browser; it was booted headlessly (below). Check-by-hand list at the end.

## What went

- `scripts/active-sheet.js`: 6,312 to 3,223 lines. 105 functions, in three passes: the ones that drew or bound the old sheet (weapon modal, the page's own Spells, Rules tabs, species modal, Class & Path selects and step cards, Progression and the step-gain dialog, Equipped and Pack with the item detail and add gear drawer, quick checks, resource pills, recovery and conditions blocks, Take Damage, Bio and NPCs, the gear-button section editors), then the ones only those had called (flashSaved, openWeaponTray, checkKeysIn, pushChatRecovery, the give dialog and its handlers, renderCondDurations, putCondHolder, clampNum, the page's own bindDragReorder, bioStale).
- `companion/active-sheet.html`: 1,128 to 402 lines. The seven homes the sections mount into (`play-tab-play`, `play-tab-bio`, `feat-tab-class`, `feat-tab-equip`, `feat-tab-spells`, `panel-ref`, `panel-progression`) are kept, empty and in the same place in the page; Features' old Resources block, the step-gain dialog, the give dialog, the weapon modal, the species picker and the add gear drawer are gone. The gift question dialog (an item sent to you), Settings, the roll drawer, chat, Party, the conditions bar and the nav are untouched.
- `companion/styles/active-sheet.css`: 7,485 to 5,350 lines, 339 rules. A rule went only when every selector in it names a class that appears nowhere in the Companion's or the shared scripts' HTML and JS (narrator.html loads this file too, so its classes count), including classes built in templates (`c20-card--${kind}`, `c20-s${n}`, `equip-cat-${cat}` are kept).

## What changed to make that safe

- One redraw for "the character moved underneath": `sheetStale()` drops the held character and redraws every mount once per tick. It replaces the old functions that did this as a side effect (renderEquipment, renderInventory, syncBioInputs, renderConditions): after a gift, claimed loot, Injured from a hit, a round ticking out, conditions loading, and the species option backfill.
- `syncUI()` now only works the derived numbers out again (calcDerived); the pills it filled are gone, and the sections draw the numbers. `rerenderSheet` redraws the topbar, the conditions bar, the theme and every mount.
- A section that will not mount now says "This part of the sheet could not load. Reload the page to try again." in its home, since there is no old sheet behind it.
- **Settings > Export Save File** clicked the old Bio's Export button, which went with the old Bio. It now has its own `exportSave()`, writing the same file as before.

## Coverage

- `scripts/check20/sheet/fields.js`: for a field in a shared section (Play, Features, Inventory, Spells, Progression, Bio, Rules) the Companion's evidence is now the table's regex, searched in that section's shared files plus the Companion's page and script. Kept as the Companion's own: Initiative (the topbar), Give (`hostGive`), Name (`data-bio="name"`). Custom resources are read in Play's files (they moved there in S7); Loyalty & NPCs in the shared Bio and loyalty.js.
- `gaslight/tests/sheet-fields.test.mjs`: a coverage gap on either app now fails. Today: 82 of 82 on the table, 81 of 81 on the Companion.

## How it was checked

- `npm run verify`: 148 modules link; 31 test files pass. `node --check scripts/active-sheet.js` passes.
- A headless boot of the phone page (jsdom, in the scratchpad, not added to the project): the shared rules imported as the page does, the page's classic scripts run, data read from disk, then every nav button, Features tab, Play tab, Rules view and Spells tab pressed, an XP button, a check roll, a condition, Settings, Export, Initiative, a name typed in Bio (the topbar follows), a Rules search, the class chooser and an Inventory row action. Before and after: all seven sections mount and no script errors, for a blank character and for a saved one.
- Older tests changed on purpose: `cards.test.mjs` (the phone's own trays are retired; the host's roll opens the one tray), `s7-play.test.mjs` (Features > Resources is gone, not hidden), `s8-features.test.mjs` (the old Class & Path markup is gone, the tab is an empty home).

## Check by hand (the Companion, cache `arc20-v67`)

1. Every tab: Play, Bio, Features > Class, Inventory, Spells, Rules, Progression show the shared sections, and nothing old shows under them while the page loads.
2. Settings > Export Save File downloads the save; Reset Character still asks.
3. Accept a gift sent from the table: it lands in Inventory at once. Claim party loot: the same.
4. Take a hit at the table that drops Wounds to 0: Injured shows in Play and on the conditions bar.
5. The conditions bar at the bottom still shows rounds left.
6. Initiative in the topbar rolls.
7. The Narrator page (companion/narrator.html) looks as before: it shares active-sheet.css.
8. Offline after one online load: everything above still draws.

## Known limits

- The CSS pass is by class name; a rule for a class the Narrator page builds in a way it could not see (other than a template) would have gone. Point 7 above is the check for it.
- The page's own topbar does not show Wounds or Mana (it never did; those pills were in the old Play).
