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
