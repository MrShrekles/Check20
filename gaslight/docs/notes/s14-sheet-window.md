# S14 phase 1: the sheet as a window (2026-11-17)

The rail of icon buttons is gone. The sheet is one window per character in the window system, with the Companion's tabs. Design: `docs/plans/sheet-window-design.md`. Phase 2 (pop out) is not built.

Where things are
- `gaslight/scripts/sheet.js`: the window (head, resource strip, tabs, body). Same exports as before.
- `gaslight/scripts/sheettabs.js`: pure tab map and the old-name mapping (tested).
- `gaslight/scripts/sheetfade.js`: the fade (`map-busy` on the body); wired in `tools.js`; switch in Settings, Appearance.
- `gaslight/scripts/dock.js`: `registerWin`, `unregisterWin`, `setWinTitle`, `onWinState`, floating size memory.
- Test: `gaslight/tests/s14-sheet-window.test.mjs`.

Left out on purpose
- Step 8 (the Narrator's read-only View sheet window, `sheetwin.js`, taking the same head and tabs): it draws a saved copy from Firestore as HTML, not the live sheet, so it is its own job.
- "Hovering the sheet brings it back at once" cannot work while the sheet lets the pointer through; it returns about 300 ms after release.
- A pop out button slot in the head is not drawn yet (phase 2).

Check by hand
- [ ] Quick bar Sheet button opens the set character's window docked on the right, on the tab you last used; pressing it again shuts it. A folded window unfolds first.
- [ ] Roster click, token card "Sheet", and token card jumps (kit, spells) each land on the right tab and inner tab. Alt-click a token opens it.
- [ ] Tabs are Play (Play, Bio), Features & Inventory (Class, Inventory, Spells), Rules, Progression. Rules shows the glossary, tables and conditions; a pin there lands on this character's quick bar.
- [ ] Wounds, Armor, Mana (casters only) and the class resource show under the head on every tab and change when you take damage or spend Mana. The bar under them follows Wounds.
- [ ] Fold (the caret or click the head): only the head and the strip stay.
- [ ] Drag the head off the edge: it floats; drag back onto the right edge: it docks. Reload: position, fold and docked state come back (the window itself starts shut). Resize the floating window by its corner; the size is remembered.
- [ ] Pan, zoom, drag a token, measure, draw: the sheet fades to faint and lets the pointer through, comes back about a third of a second after release. Mouse wheel the same. Settings, Appearance, "Fade the sheet while using the map" off: it stays solid.
- [ ] Narrator: open two characters from the roster; both windows stay (the second floats). As a player only one opens.
- [ ] A new character still being made shows the creator in the window, no tabs, no strip. Finish it: lands on Play.
- [ ] Bio colour picker previews the colours on the window while dragging. Name and colour edits in Play update the head at once.
- [ ] Esc (no field focused) shuts the top window. Target picking hides the sheet and brings it back.
- [ ] Minion cards and the character chip sit clear of the docked sheet; the quick bar still reads at the bottom.

# S14 phase 2: pop out to a second window (2026-11-17)

The pop out button in the sheet's head (square with an arrow) opens `gaslight/sheet-pop.html` as a second browser window, copies the table's stylesheets, theme and text size into it, and moves the live sheet element in. The table keeps all state and drawing; rolls still post to the table's chat. The cross in the popped head, closing the window, or the quick bar's Sheet button brings it home (the button also shuts it). Reloading the table closes it.

Where things are: `sheet.js` (`popOut`, `fillPop`, `popIn`), `dock.js` (`setWinPopped`), `sheethome.js` (which element a character's sheet is in), `rolltray.js` (tray opens in that document), `dom.js` (`toastDocs`), `glossary.js` (`attachGlossaryTips`), `redraw.js` and `reorder.js` (use the sheet's own document; the Companion shares them, cache bumped to arc20-v85).

Left out: remembering that the sheet was popped out. After a reload it simply comes back docked with the button ready, as the spec asks, so there is nothing to remember. "Pick on map" from a popped sheet hides the tray and waits for a click on a token in the table window.

Check by hand
- [ ] Click the pop out button: a second window opens with the sheet filling it, same colours, theme and text size. The table's dock is empty of it.
- [ ] Change Settings theme in the table: the popped sheet follows.
- [ ] Roll an attack from the popped sheet: the tray appears centred in the popped window; Enter rolls, Esc cancels; the card lands in the table's chat.
- [ ] Take damage in the popped sheet: the token ring on the map changes; the strip updates.
- [ ] Hover a glossary term in the popped sheet: the tip shows. A toast (pin an item) shows in the popped window.
- [ ] Drag a row to reorder (inventory pins, features) inside the popped window.
- [ ] Type in a field in the popped window while the table redraws (another player's change): the caret stays.
- [ ] The popped sheet never fades while you pan the map.
- [ ] Close the second window: the sheet is back docked or floating as it was. The cross in the popped head does the same.
- [ ] Narrator: pop out two characters at once, each in its own window. Block pop-ups in the browser: a toast says so.
- [ ] Reload the table with a popped sheet: the second window closes; the sheet is docked with the pop out button ready.
