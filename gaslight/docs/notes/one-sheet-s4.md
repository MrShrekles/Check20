# One sheet, stage S4: the seam (2026-11-10)

Preparation for mounting shared sheet sections in the Companion, starting with Inventory in S5. Nothing a player sees should change. Three pieces: the class and species lookups and the drawing helpers moved into `scripts/check20/sheet/` so both apps call one copy; a mount seam with a Companion host behind it; and a redraw that keeps a phone's keyboard, caret and scroll. Not run in a browser: see the check list at the end.

## Shared lookups: scripts/check20/sheet/lookups.js

Pure, with the data always passed in: `allEntriesIn`, `classEntriesIn` (drafts dropped), `pathsIn`, `talentsIn`, `findEntryIn`, `pathEntryIn`, `talentEntryIn`, `stepsOfIn` (by name across every class, drafts included, null when the data is missing), `classFeaturesIn` (lower-case key), `speciesListIn` and `speciesEntryIn` (species as an array or a keyed map).

- The table: `gaslight/scripts/features.js` keeps every export name (`pathsFor`, `talentsFor`, `pathEntry`, `talentEntry`, `stepsOf`, `classFeaturesOf`, `speciesEntry`) as one-line wrappers that pass `get(...)`. `data.js`'s `speciesList` and `classEntries` wrap the same functions. No importer changed.
- The Companion, through `C20()` (the lookups are spread into `window.Check20` and also on `window.Check20Sheet`):
  - `stepsOf` and `classFeaturesOf` now call `stepsOfIn` and `classFeaturesIn`. Same data shape (class-new's `classes`, classes.json's array) and the same answers, including null before the data loads.
  - `getClassEntries` stays as an adapter onto `allEntriesIn`: the phone stores the class by its display name ('Mage') and wants drafts kept, where the shared `classEntriesIn` takes the lower-case key and drops them. The adapter lower-cases the key and keeps the drafts.
  - Left alone: the Companion's `classBaseData.find(c => c.name === classKey)` (matches the display name, not the lower-case key) and its species lookups, which prefer a match on lineage as well as name. Different questions, not duplicates.

## Shared helpers

Moved to `scripts/check20/sheet/`, with the old table files left as named re-exports (the module checker cannot see through `export *`):

- `html.js`: `esc`, `safeColor`, `detemplate`. `dom.js` keeps `$`, `toast`, `sendButton`.
- `rowcard.js`, `origins.js`, `formulas.js`: moved as they were (all pure).
- `reorder.js`: one `bindDragReorder(container, array, onDrop, opts)` for both apps. The two copies differed: the Companion binds once per container and reads the array and callback fresh on each drop (its lists redraw into the same container), makes the drop line on demand and buzzes on pick-up and drop; the table bound on every call (harmless, its containers are new each time) and made the line at once. The shared one does the Companion's bind-once (a no-op difference for the table) and takes `{ handle, row, lineClass, draggingClass, vibrate, eagerLine }`, defaulting to the table's names and its eager line. The Companion's `bindDragReorder` is now a call with `COMPANION_DRAG` (`.drag-handle`, `drag-drop-line`, `drag-row--dragging`, buzz on, line on demand), so neither app should feel any different. Pure parts (`dropIndex`, `moveInPlace`) are tested.
- `stepgain.js` stays in the table (it builds a modal; it moves with Progression in S9).

The module checker (`gaslight/tools/check-modules.mjs`) now also scans `scripts/check20/sheet/`.

## The mount seam: scripts/check20/sheet/mount.js

`registerSection(name, { render(host, el) })` (render may return a cleanup), `sections()`, and `mountSection(name, el, host)`, which runs `checkHost`, renders, and returns `{ redraw(), unmount() }`. redraw runs the cleanup and renders again through the focus-keeping redraw. An unknown name throws, listing the known ones; a name registers once. No section is registered in this stage.

The bridge sets `window.Check20Sheet` (mount, `checkHost`, the redraw, the helpers, the lookups) before `window.Check20`, and dispatches `check20-sheet-ready` after `check20-ready`, so anything that waited for the rules has both. A test checks that no member of either global comes from two modules. The nine new files are in the Companion's PRECACHE; cache `arc20-v57`.

`host.js`'s comment now says what `changed(ch, 'text')` means: a text field mid-edit, save and do not redraw.

## The Companion host: scripts/active-sheet.js

`companionHost()` meets the contract. After the class data loads, the page runs `Check20Sheet.checkHost(companionHost())` once and warns in the console if it fails; nothing else uses the host yet. `mountSheetSection(name, el)` is there for S5: it mounts with the host and redraws the section whenever `rerenderSheet` runs.

- `getChar()`: a canonical character from `currentCanonical()`, held until `rerenderSheet` runs from outside (a cloud copy adopted), then built again. Held without `chat`: handing an old chat back through `applyCanonical` would replace `state.chat` (and the room's broadcast wrapper on it).
- `changed(ch, what)`: `applyCanonical` without moving the S2 baseline (so `saveState` stamps the edit against the copy before it), `saveState`, then unless `what === 'text'`: `recalcArmorBonuses`, `calcDerived`, `rerenderSheet`. The held character is refreshed in place afterwards, so its armor numbers and stamps match the page.
- `roll(spec, opts)`: the phone's tray, `openTray(spec, opts, postTrayRoll)`.
- `rollDice({ label, formula })`: the shared `diceMessage`, posted like the dice roller; an unreadable formula posts a system line, as the table does.
- `say(entry)`: posted as it is, with the character's name and the time; the shared cards draw the table's `note` and `sys` entries.
- `toast(text)`: the chat toast (`showChatToast`), the nearest thing the phone has.
- `data(name)`: 'class-new', 'classes', 'species', 'weapons', 'armor', 'spells', 'conditions', 'damage', 'items' onto the page's own data, null while not loaded. Two small additions: the page now keeps conditions.json and damage.json as loaded (it only kept parsed maps before), and loads items.json on request.
- `load(...names)`: the page's own loaders, once each at a time.
- `inFight()`: `fightRunning()` (the room's encounter list). `isNarrator()`: false. `layout`: 'touch'.
- `room()`: null outside a room, else the uid and the other players from the players listener.
- `give(item, count, to)`: the give dialog's write, split out as `sendItemAway` plus `announceGift` (the dialog now calls the same two, unchanged in behaviour), then the item is taken off the held character with the shared `detach` and saved through `changed`.

## Files

- New: `scripts/check20/sheet/lookups.js`, `html.js`, `rowcard.js`, `reorder.js`, `origins.js`, `formulas.js`, `mount.js`, `redraw.js`; `gaslight/tests/s4-seam.test.mjs`.
- Changed: `scripts/check20/bridge.js`, `scripts/check20/sheet/host.js` (comment), `gaslight/scripts/features.js`, `data.js`, `dom.js`, `rowcard.js`, `reorder.js`, `origins.js`, `formulas.js` (now re-exports), `gaslight/tools/check-modules.mjs`, `scripts/active-sheet.js`, `companion/service-worker.js`.

## Verify

`npm run verify`: 128 modules link; 23 test files pass, 140 of them in s4-seam (lookups over fixtures; features.js and data.js against copies of their pre-S4 code with the table's cache filled by a stubbed fetch; the html helpers; the re-exports; reorder's pure parts; mount with a fake section and `nullHost`; the focus key and matcher; no clashes on the bridge's globals; PRECACHE). `node --check scripts/active-sheet.js` passes.

## Check by hand

1. Companion: open the sheet with the console open. No "the sheet host is incomplete" warning once the class data has loaded.
2. Companion: in the console, `Check20Sheet.sections()` is `[]` and `Check20Sheet.checkHost(companionHost())` returns the host.
3. Companion: drag an item in Equipped and in Pack, and a line in Other Gains (Features and Progression). The drop line shows, the phone buzzes on pick-up and drop, the item moves once, and the order survives a reload.
4. Companion: drag in the same list twice in a row, after something else redraws it (equip an item between drags). It still moves once per drag.
5. Table: drag gear in the Pack and a line in Other Gains. Same as before: drop line, one move.
6. Companion: give an item to the party and to another player in a room. Same as before: it leaves the sheet only once sent, the chat line appears, a stack asks how many.
7. Companion: path and talent steps, step grants on the check totals, and Mana still read right for a character with a class, path and talent (the lookups changed underneath them).
8. Table: Features (species, class, path, talent pickers), Progression and Bio's species lore all still show the right entries.
9. Companion offline after one online load (new cache `arc20-v57`): the sheet still boots.
10. In the console on a phone-sized page with a text field focused inside some element `el`: `Check20Sheet.redrawKeepingFocus(el, () => { el.innerHTML = el.innerHTML; })` keeps the keyboard up, the text and the caret.

## Known limits, and what S5 must finish in the host

- `roll`: the tray shows a Mana cost from `opts.spend` but the host does not take the Mana; only the phone's own spell tray does. Spells (S9) must route the spend through the host.
- `give`: needs the item to be the held character's own object (`getChar().equipment`); anything else is refused with a toast. The confirm-before-giving dialog (how many, to whom) is still the page's; S5 decides whether the shared Inventory asks itself and then calls `give`.
- `toast` uses the chat toast, which has a button; a plain toast may be wanted.
- `load` resolves even when a file fails (the page's loaders log and carry on); check `data()` afterwards. The table's `load` rejects.
- `room().peers` leaves out the player themself; the table side of the host does not exist yet, so the two are not compared.
- Stage 0's caution still holds: `applySave` merges `char` with `Object.assign`, so a key a section deletes comes back. Sections should blank, not delete, until that changes.
- `changed` redraws the whole page (`rerenderSheet`) for anything but 'text'. S5 may want narrower redraws for Inventory.
- The table's rail does not use `redrawKeepingFocus`; it already waits while a field is typed in (`renderRailWhenFree`).
