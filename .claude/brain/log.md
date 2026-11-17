# Log: lessons learned

One dated line each, newest at the bottom. Move durable ones into `map.md` or `pitfalls.md`, then delete them here.

- 2026-11-12: Roadmap audited and trimmed to one file. Audit found the notes match the code; the drift was all in the plan files.
- 2026-11-12: Website stylesheets came up clean on the unused-name check; the leftovers are in `companion/styles/active-sheet.css` and `gaslight/styles/sidebar.css`.
- 2026-11-15: Rulings R1, R3, R4, R7 to R12 built in one sitting, one commit each. What made it quick: find the one shared function first (most were a single choke point: `isFreeStep`, `legFeet`, `shareableItems`, `longRest`), change it there, add a test block to `rulings.test.mjs`, tick, commit.
- 2026-11-15: Half the "open" rulings were already mostly built (sight used low-light distance; Advantage was d20+4). Read the code before planning a ruling as new work.
- 2026-11-15: A test that compares a whole object (`is(scaleOf(x), {per, unit})`) breaks when a field is added. Expected: update the test's object, do not drop the field.
- 2026-11-15 audit numbers: 171 modules, 53 test files pass. `words.py` total 476 lines in 43 files. `data.py` 7 breaks (2 monsters, 5 class paths, all owed to the user). Unused CSS names 72 of 3,854. Companion cache arc20-v82.
- 2026-11-17: An edit to LF `data/monstermod.json` came out CRLF (691-line diff for 9 changes), cause not found. After any data edit run `git diff --stat`; fix with a bytes replace of CRLF to LF.
- 2026-11-17: "My saves are gone" was `localhost:5500` vs `127.0.0.1:5500`: each address keeps its own localStorage and IndexedDB. Ask which address before hunting. Companion characters only reached the account after Home's Save; now a signed-in character gets a slot on its first push (`ensureSaveSlot`, active-sheet.js).
- 2026-11-17: The VTT sheet is a dock window per character (`sheet:<id>` via `registerWin`), not the rail. Tab names and old-name mapping live in `gaslight/scripts/sheettabs.js`; a window that lets the pointer through (`map-busy`) cannot also show :hover.
- 2026-11-17: A popped-out sheet is the same live element moved into another window's document (`setWinPopped`). Anything the sheet opens must take its document from the sheet (`root.ownerDocument`, `homeOf(charId)` in `sheethome.js`), never the global `document`. Open the popup on a real page (`sheet-pop.html`) and fill it once loaded: filling `about:blank` is wiped in Firefox.
- 2026-11-17: A bag is bulk 0 plus `carry`; `bulkStatus()` returns `{ carried, base, carry, limit }` and `carryOf(e)` reads an old save's negative bulk as carry. A saved item copies its fields when added, so a Backpack added before `carry` existed has none: type it in the item editor's Carry field.
- 2026-11-17: Token pictures reuse `mapstore.js` (kind `token`) and the maps' `urlForImage`/`imageFor` in `backdrop.js`; a local key the store lacks is asked for once (`localMissing`), or every frame re-reads IndexedDB. `tokenart.js` is the pure part (fit, rect, `imageUsage`) and the one place the gallery and renderer agree.
- 2026-11-17: Origin tags: the site uses `originChip()` in `scripts/origin-colors.js` (a classic script, so a page must load it before its own script), the sheet uses `originTag()` in `scripts/check20/sheet/origins.js`. Both leave Pure untagged on purpose.
