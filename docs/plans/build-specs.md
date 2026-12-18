# Build specs

Written 2026-11-15 for whoever picks up the open roadmap items. One spec per job. Each says where the code is, what to change, how to know it works, and what not to touch. Do the job as written; if the code no longer matches what a spec says, stop and say so instead of guessing.

How to use: pick a spec, write your line in `.claude/brain/now.md`, build it, run `cd gaslight && npm run verify`, tick the roadmap line, commit your own paths, remove your `now.md` line. Add a test block to `gaslight/tests/rulings.test.mjs` for any pure logic (copy the shape of the blocks there). Edit with `tools/edit.py` so line endings stay put.

Sizes: S = under an hour. M = a few hours. L = a day or more.

S1 to S21 are built (S9 parked) and kept as history: notes files and rulings cite them by number. Open from 2026-12-05: S22 to S24, for paper play; S25, the shop, from 2026-12-18. Their design and the choices they wait on: `docs/plans/paper-play-design.md`; the order is ROADMAP.md section 1.

---

## S1. Token art and the image gallery (R14, and 1.1 "drop an image onto a token"). L

Goal: a token can wear a picture. The Narrator can see every stored image with its size and delete the unused ones.

What exists
- `gaslight/scripts/mapstore.js`: IndexedDB store for map images. `putMap(blob, meta)` returns a key, `getMap(key)`, `deleteMap(key)`, `listMaps()`, `mapUsage()`, `prettyBytes(n)`. Reuse it. Do not make a second store.
- `gaslight/scripts/tokenedit.js`: the token settings popup (color, size, mark, and the "Show health to players" box). Add the art controls here.
- `gaslight/scripts/render.js`: tokens are drawn as a colored disc with a mark. Search `discR(` and `tokenArc(` for the disc.
- `gaslight/scripts/mapbatch.js` and `scenes.js` (`addMapScenes`): how a dropped image file becomes a stored map. Copy its file handling.

Steps
1. Token field: `it.art = { key, w, h, zoom, dx, dy }`. `key` is a mapstore key. `zoom` (default 1) and `dx`, `dy` (default 0, in token radii) are the sizing the roadmap asks for.
2. (Ruled 2026-11-17: the art controls need room. Put them in a larger popup or a panel on the right side of the screen, not inside the small token settings popup; token settings gets a "Picture" button that opens it.) Token settings: a "Picture" row with Choose, Remove, a zoom slider (0.5 to 3), and drag-to-place inside a small preview. Dropping an image file on a selected token on the map does the same as Choose (hook the same drop handler `mapbatch.js` uses; a drop that lands on a token goes to the token, not to a new scene).
3. Shrink on the way in: draw the file to a canvas at most 256 px on its long side and store that as WebP (fall back to PNG). A token never needs more, and the store is shared with the maps.
4. Render: when `it.art` is set and its image is loaded, clip to the disc and draw it under the ring, pips and badges. Keep an in-memory cache `Map<key, HTMLImageElement>`; load once, call `requestDraw()` when it arrives. With no image yet, draw the disc as today.
5. Sync: images live in this browser only (same as local maps today). The key travels on the token; another screen that lacks the image draws the plain disc. Say so in the popup hint. Do not upload to Firebase.
6. Gallery: Settings, under "This table", a "Stored images" button opening a list from `listMaps()`: thumbnail, name, size (`prettyBytes`), "used by" (count scenes and tokens whose key matches, across `state.scenes`), and Delete. A "Delete unused" button removes every image with no user. Confirm before deleting. Show the total from `mapUsage()`.

Checks: drop a picture on a token, zoom it, reload the page, picture still there. Gallery lists it with a size. Delete unused leaves it alone while a token wears it. `npm run verify` passes.
Do not: store image bytes on the token or in the autosave; touch `firestore.rules`.

## S2. Undo (R15). M, needs a look in the browser

The user said "undo has minor issues, do what feels right". No bug list exists. Code: `gaslight/scripts/undo.js` (pure history: `remember`, `undo`, `redo`, `moveAction`, `createAction`, `removeAction`, `placeAction`, `lightAction`), called from `tools.js` (`keep(...)`). Tests: `gaslight/tests/undo.test.mjs`.

Steps
1. Read `undo.js` top to bottom and list every user action in `tools.js`, `props.js`, `groupcard.js`, `walls.js`, `fixtures.js` and `mappanel.js` that changes `state.items` or `state.light`. For each, note whether it calls `keep(...)`.
2. Likely gaps, check each: token edits in the popup (color, size, mark), damage and conditions from a card, deleting several items at once, room and wall drawing, door toggles, layer moves, a batch map drop.
3. Fix only what is plainly a hole: an action that changes the map and cannot be undone, or an undo that leaves the light stale (call `computeLight()` after undoing anything `affectsLight`).
4. Do not make sheet changes (damage to a character, spent Mana) undoable: the sheet is not the map.
5. Write the list of what is and is not undoable into `gaslight/docs/interface.md` under a short "Undo covers" heading.

Checks: each fixed action undoes and redoes in the browser. Add one test per fix to `undo.test.mjs`.

## S3. Colors (R16, R17, R19, R20; batch 9 website half). M

Ruled: the website's `--gold` (goldenrod #daa520) keeps the name. The apps' darker gold takes another name. Companion reds fold into `--danger` (one deeper red allowed for critical failure and down). Advantage green and the ally and NPC blues fold into the status colors. Website pure red and pink become `--danger` and a tint of it. The HP bar keeps its strong green, orange and red (R18, done).

Facts
- `styles/tokens.css`: `--gold: #af8000` (dark gold), `--gold-mid: #daa520` (goldenrod), `--gold-deep`, `--gold-bright`; `--danger #ff7a7a`, `--warn`, `--ok`; a light theme block lower down repeats them.
- `styles/main.css` (website): `--gold: goldenrod`, `--gold-1..3`, `--red-1: red`, `--red-2`, `--red-3: pink`.
- Alias block for the website is ready in `gaslight/docs/notes/B9-style.md`. Read it first.
- The token test: `gaslight/tests/tokens.test.mjs` (colors must come from variables).

Steps
1. In `tokens.css` rename the dark gold: `--gold` becomes `--gold-dark` (both theme blocks). Then `--gold-mid` becomes `--gold`. Replace across `gaslight/styles/`, `styles/sheet/`, `styles/chat.css`, `styles/mood.css`, `companion/styles/`: every `var(--gold)` to `var(--gold-dark)` first, then every `var(--gold-mid)` to `var(--gold)`. Order matters. Grep for both names in `.js` files too (inline styles).
2. Website: add `<link rel="stylesheet" href="styles/tokens.css">` before `main.css` on each root page (check `components/` for a shared head first). In `main.css` delete its own `--gold`, map `--gold-1/2/3` to `--gold-deep`, `--gold-dark`, `--gold-bright` as aliases, `--red-1` and `--red-2` to `var(--danger)`, `--red-3` to `rgb(var(--danger-rgb) / .35)`.
3. Companion: grep `companion/styles/` for hex reds and `red`; replace with `var(--danger)`. Keep one deeper red as `--danger-deep` in `tokens.css` for critical failure and down. Advantage green becomes `var(--ok)`; ally and NPC blues: check `tokens.css` for an info or teal status color and use it; add `--info` only if nothing fits.
4. Light theme: every renamed variable exists in the light block too.

Checks: `npm run verify` (token test). Open one page of each app in dark and light and compare by eye with the commit before: gold headings on the website unchanged, app accents unchanged. This one needs the browser.
Do not: change the HP bar colors; touch `downloads/roll20/`.

## S4. Monster checks sum to PL (R23). S, one ruling missing

Rule: `check_physical + check_mental == pl` for every monster. Today two break it in `data/monsterbook.json`: Skeleton and Ice Elemental (PL 6, checks 6 and 6). `data/monsterbase.json` is clean (185 entries).

Steps
1. Ask the user which side is right for those two: PL 12, or checks 3 and 3. Do not pick. If no answer, leave the data and do steps 2 and 3.
2. Add a test block to `gaslight/tests/rulings.test.mjs` that reads both files and fails on any entry where the sum is not the PL, with an allow-list of exactly those two names and a comment that the list must be emptied when ruled.
3. Forge QC (`shek-forge/`, its own repo): add the same check to the monster QC list. Find how an existing QC rule is written there and copy it.
4. After the data fix: new `version` in `data/manifest.json`, bump `arc20-vNN` in `companion/service-worker.js`.

## S5. Show item origins (follow-up to 2026-11-15). M

Every entry in `data/weapons.json`, `armor.json`, `items.json`, `enchanted.json` now has `origin` (Title Case: Pure, Tech, Elemental, Arcane, Divine, Nature, Crystal, Vozian, Chrono, Chaos, Dragon, Malform, Death). Nothing shows it yet.

Facts
- `scripts/origin-colors.js` (classic script, globals): `originClass(name)`, `originColor(name)`, `originLabel(name)`. It lower-cases for you. Malform, Death and Void are "staged" there with fallback colors.
- Page scripts: `scripts/weapons.js`, `scripts/armor.js`, `scripts/gear.js` (items), `scripts/enchanted-data.js`. Sheet inventory rows: `scripts/check20/sheet/sections/inventory.js`; the shared origin helper for modules is `scripts/check20/sheet/origins.js`.

Steps
1. Each page script: where a row or card is built, add an origin chip after the name: `<span class="origin-chip" style="--oc: ${originColor(item.origin)}">${originLabel(item.origin)}</span>`. Skip the chip when the origin is Pure (it is the standard, and a chip on every plain sword is noise). One CSS rule for `.origin-chip` in `styles/main.css` using existing spacing and radius variables.
2. A filter: each page already has filter controls (category or type). Add an Origin select built from the origins present in the data.
3. Sheet inventory: when an item is added from the data, copy `origin` onto the inventory entry; show the same chip on the row (not for Pure).
4. Forge (`shek-forge/`): add `origin` to the weapon, armor, item and enchanted schemas as a select of the 15 origin names, and a QC check for a missing or unknown origin.
5. Vehicles (`data/vehicles.json` if present): no origin yet. Leave, and note it on the roadmap line.

Checks: weapons page shows a Tech chip on a firearm and none on a longsword; the filter narrows the list. `npm run verify`.
Unsure picks the user may still change: Somnolent Sconce (Arcane), Hearth-Beacon (Divine), Elixir of Rebirth (Death), Sending Stones (Nature), Storm Line (Chaos).

## S6. One copy of the action list. M. BUILT 2026-11-27

The same rules text lives by hand in `reference.html`, `components/sidebar.html` and `scripts/chat-cards.js` (`REF_ACTIONS`), and in `data/glossary.json` (the source the user edits). They were brought in line by hand on 2026-11-15 and will drift again.

Steps
1. `scripts/chat-cards.js`: build `REF_ACTIONS` from the glossary at load. Fetch `data/glossary.json` (the Companion path is `../data/`; look at how `scripts/active-sheet.js` builds `DATA_BASE`), take entries whose `category` is Action, Half-Action or Off-Action in file order, and use `term` and `definition`. Keep the hand list as the fallback when the fetch fails (offline first run).
2. `reference.html` and `components/sidebar.html`: replace the three hand lists with empty `<ul data-glossary="Action">` elements filled by a small script (`scripts/glossary-lists.js`) from the same file. Keep the surrounding headings and intro lines.
3. Add `data/glossary.json` to the Companion's offline list in `companion/service-worker.js` if it is not there, and bump the cache version.

Checks: change one definition in the glossary; all three places show it after a reload. Works offline in the Companion after one online load.
Open question for the user: is the glossary a quick reference or the full rules? Not ruled. Do not rewrite definitions.

**Stopped 2026-11-21: the code no longer matches this spec.** After the reference.html rebuild (commit bbcc8f5) the four lists disagree on rules, not wording. The glossary lacks Stealth (Action), Disarm, Pick up an Item, Use an Object (Half-Actions), Provoke and Switch Weapons (Off-Actions), so building from it would drop them from three places. Demoralize is an Action in the glossary, reference and chat cards but an Off-Action in the sidebar. Unarmed Strike is a Half-Action in the chat cards but "Action or Off-Action" in the glossary and reference. **Ruled 2026-11-21, unblocked:** Demoralize is an Off-Action; Unarmed Strike is an Action or Off-Action (chat cards drop Half-Action); the six missing entries go into the glossary (wording from reference.html). Fix those in the data first, then build as above.

## S7. Firestore rules, Stage 2 (batch 16). L, careful

The only job allowed to edit `firestore.rules`. The health ruling it waited on is built (R10). Read first: `gaslight/docs/notes/B6-rules-proposal.md`, `gaslight/docs/rooms-and-sync.md` (grep for "rules"), and the roadmap line for batch 16.

Scope, from the roadmap: exercise the `journal` block, add `sheets/{uid}` (owner writes, Narrator reads), verify the gift sender, retire the catch-all rule, run it all in the emulator.

Steps
1. Install and start the Firestore emulator (`firebase emulators:start --only firestore`). If it cannot run on this machine, stop: do not edit rules untested.
2. Write rule tests first (`@firebase/rules-unit-testing`) under `gaslight/tests/rules/`, one per collection the apps write: board, chat, journal, journal notes and thread, sheets, gifts, moves, encounter fields. Each: the right user may, the wrong user may not.
3. Then tighten the rules until the tests pass with the catch-all removed.
4. Never publish. Publishing is the user's job, by hand, in the Firebase console (project check20-77406), and only after the campaign.

Checks: all rule tests pass in the emulator; `npm run verify` passes; a two-window manual session (Narrator and player) still chats, moves, shares a journal entry and gives an item.

## S8. Stance pip on the character chip (1.1 bug B11). S, needs the browser

Code read on 2026-11-15 found no cause: `useStance` then `host.changed` then `renderRail` then the chip's draw; `stancePip` reads `ch.stances`; the CSS is fine. So it needs one look.

Steps: open `gaslight/table.html`, pick a character, take Guard on the Play section. In the console check `Check20`'s stance list for the active character (it should name Guard) and inspect the chip element for the pip node. Either the node is missing (the rail did not redraw: find which `changed(...)` key the stance uses and whether `charchip.js` listens for it) or it is there and hidden (CSS). Fix the one that is true. Files: `gaslight/scripts/charchip.js`, `scripts/check20/stances.js`, `scripts/check20/sheet/sections/play.js`.

## S9. Companion mini map tab. L, design first

Ask: a tab on the phone showing what the player's token sees, or a whole-map preview. The roadmap says Companion navigation needs tightening first. Do not start building. Write a one-page proposal for the user: what the phone already receives (the board document: `gaslight/docs/companion-bridge.md` and `rooms-and-sync.md`), whether map images reach the phone at all (local maps do not leave the Narrator's browser, so a mini map may only have tokens, walls and light), two layouts, and the Firestore read cost. Then wait for a choice.

## S10. Merchant tokens set themselves (R3 follow-up). S

Today a Long Rest gives back all of the class resource unless the sheet's "Long Rest resource" says a number (`recovery.lrResource`, `scripts/check20/recovery.js`). A Merchant should start at 1.

Steps: in `scripts/check20/identity.js` `chooseClass`, when the new class is `merchant` and `ch.recovery?.lrResource` is empty, set it to `'1'`; when changing away from Merchant and it is still `'1'`, clear it. Add a test block in `rulings.test.mjs`. Do not parse the class text for this: one class, one line.

## S11. No em dashes in UI text. M, mechanical

The rule: no em dashes in UI text or docs. About 66 script files still contain one, most of them in code comments (leave comments alone). The job is strings the user can read.

Steps: run `python tools/audit/words.py -v` (it lists every em dash inside a string, and every Fumble, GM and Armour; about 476 lines in 43 files on 2026-11-15, most in page HTML and data text). Work one file at a time. For each hit decide: inside a comment, skip; inside a string, template, `title=`, `placeholder=` or HTML text, rewrite the sentence with a full stop, colon or comma (do not just swap the character for a hyphen). Run `npm run verify` often: some tests match UI strings exactly, and the test's expected string changes with it.
Then add a test to `rulings.test.mjs` that fails on an em dash inside a quoted string in those files, so it stays fixed.

## S12. Website images (P1). M. BUILT 2026-11-17 (see ROADMAP P1)

Tracked images are about 199 MB, 71 files over 1 MB. Art is never deleted or moved out.

Steps: write `tools/shrink-images.py` (Pillow) that, for every image under `assets/` over 400 KB, writes a web copy capped at 1200 px on the long side as WebP at quality 82 into `assets/web/` with the same relative path, and prints a table of before and after. Originals stay where they are. Then point the pages at the web copies: grep the site for each original path and swap it (scripts build some paths from data, so check `data/*.json` image fields and the page scripts that read them). Do not run this in the same session as S1.
Checks: pages show the same pictures; the network tab shows the small files; `python tools/audit/orphans.py` still finds the originals (expected, they are the masters).

## S13. Steps listed out of order in the class data. S, in the Forge

Done 2026-12-01. The user ruled the list order is intended. The five paths' `step` numbers were renumbered to follow the list (saves key steps by position, so nothing moved for a character), and the audit now checks that a II never comes before its I.

`data/class-new.json` has five paths whose `step` numbers are not in order in the file (found 2026-11-15; `python tools/audit/data.py` lists them): Titanblood (tank, 4 before 3), Tactician (support, 7 after 1), Ashscale (support, 9 after 5), Luminary (professional, 9 before 8), Nightshade (merchant, 9 after 3). The sheet keys held steps by position in the list, so do not reorder the array: a saved character would then hold the wrong steps. Fix the `step` numbers to match the position instead, after checking with the user that the position is the intended order. Add a test that `step` values never go down within an entry (two zeros at the start are allowed: R1).

## S14. The sheet as a window, with the Companion's tabs. Phase 1 M, phase 2 L

Design agreed with the user 2026-11-17: `docs/plans/sheet-window-design.md`. Read it first; it holds every decision. Build phase 1 and commit it before starting phase 2.

What exists
- `gaslight/scripts/sheet.js`: the rail. `drawRail()` draws the open section into `#edgePanel`; `SECTIONS` and `TABBED` say what each section renders; `openSheet(ch, section)`, `toggleSheet()`, `sheetIsOpen()`, `onRailRender()` are what other modules call. Keep those names working.
- `gaslight/table.html`: the rail markup, `#edgeRail` with `#edgePanel` and the `.edgetab` buttons.
- `gaslight/scripts/dock.js`: the window system (`initDock(defs)`, `openWin`, `closeWin`, `toggleWin`, `revealWin`, `render`). Windows are defined in `gaslight/scripts/main.js` (see `winMonsters`, `winSheet`).
- `gaslight/scripts/sheetwin.js`: the Narrator's read-only View sheet window.
- Other places that name the rail: `gaslight/scripts/bio.js` (color preview on `#edgeRail`), `main.js` (a handler on `#edgeRail`), `minions.js` (the `rail-on` body class, for a gutter), `gaslight/tests/fix-table-ui.test.mjs` (`.edgepanel` in a list of selectors). CSS: about 24 rules in `gaslight/styles/sheet.css`, 4 in `stage.css`, 1 in `styles/sheet/pins.css`.
- Companion nav to copy: `companion/active-sheet.html`, the `nav-btn` row and the inner tab rows (`play-tab`, `feat-tab`).

Phase 1 steps
1. Tabs: Play (inner Play, Bio), Features & Inventory (inner Class, Inventory, Spells), Rules, Progression. Same names and order as the Companion. Map them onto the existing renderers: Play is today's Checks panel, Bio is `renderBioPanel`, Class is `renderFeaturesPanel`, Inventory is `renderGearPanel`, Spells is `renderSpellsPanel`, Progression is `renderProgressionPanel`, Rules mounts the shared Rules section for this character (the table's own Rules pane stays as it is). Old section names passed to `openSheet` (`checks`, `kit`, `spells`, `prog`, `bio`) keep working by mapping to the new tab and inner tab.
2. The window: define it in the window system, docking on the right edge by default. Draw the head (color dot, name, species, class and path, collapse, close; leave a slot for the pop out button), then a resource strip (Wounds, Armor, Mana, the class resource; read them with the shared functions the Play section already uses, never a second copy of the maths), then the tab bar, then the body. Keep the body's scroll position across redraws as `drawRail` does now. Apply the character's accent to the window as the rail does (`applyAccent`).
3. Collapsed, only the head and the resource strip show.
4. A player has one window. The Narrator can open one per character: a window per character id, and opening a character's sheet that is already open brings that window forward.
5. The quick bar's Sheet button opens and closes the active character's window on the tab last used.
6. Fade: in `gaslight/scripts/tools.js`, on a canvas `pointerdown` add a body class (say `map-busy`); on `pointerup` and `pointercancel` remove it after about 300 ms; a `wheel` sets it and clears it 300 ms after the last wheel event. CSS: sheet windows under `body.map-busy` go to about .15 opacity with `pointer-events: none` and a short transition; `:hover` restores. A setting in Settings, Appearance turns it off (default on), kept per browser like the other appearance settings.
7. Remove the rail: the markup, its CSS, the `rail-on` class (and the gutter that reads it in `minions.js`), and update the four references listed above. Update the test that lists `.edgepanel` to name the new window's class.
8. The Narrator's View sheet window (`sheetwin.js`) takes the same head, resource strip and tab bar, read-only. If that grows large, do it as its own commit after the rest of phase 1.
9. Update `gaslight/docs/sheet.md` (the rail paragraph and the section table) and `gaslight/docs/interface.md` if it describes the rail.

Phase 1 checks: `npm run verify`. By hand: open a sheet from the quick bar, the roster and a token card (each lands on the right tab); drag it off the edge and back; collapse it and read Wounds and Armor; pan the map and the sheet fades, returns on release; as Narrator open two characters' sheets at once; as a player only one opens. Write a check-by-hand list in `gaslight/docs/notes/s14-sheet-window.md`.

Phase 2 steps (pop out)
1. A pop out button in the head opens a same-origin window (`window.open('', ...)` on the click), copies the table's stylesheet links and fonts into it, and moves the sheet's DOM into its body. The main page keeps all state and does all drawing; nothing about saving or Firestore changes.
2. Find every use of the main page in the sheet code (`document.`, `window.`, `getElementById`, `$(`) in `scripts/check20/sheet/` and the VTT sheet modules (`sheet.js`, `features.js`, `gear.js`, `spells.js`, `progression.js`, `bio.js`, `creator.js`, `sheethost.js`): about 50. Each uses the document the sheet is mounted in (`el.ownerDocument`, and its `defaultView` for the window).
3. The roll tray, pickers and toasts the sheet opens appear in the sheet's own window, centred on the sheet. Rolls still post to the table's chat.
4. Closing the popped-out window puts the sheet back where it was. A popped-out sheet never fades.
5. Remember per browser whether the sheet was popped out; after a reload, show the sheet docked with the pop out button ready (a window cannot be reopened without a click).

Phase 2 checks: pop the sheet out, drag it to a second screen, roll an attack (the tray appears centred on the sheet in the popped-out window, the card lands in the table's chat), take damage and see the token ring change on the map, close the window and the sheet is back.

Do not: change what the shared sections draw (the Companion uses them too); touch `firestore.rules`; drop any way the sheet can be opened today.

## S15. Bulk: the limit, bags as capacity, and where it shows. S to M

Ruled 2026-11-17 (`.claude/brain/rulings.md`, Items): the limit is 1 + the Strength check, never below 1; a bag adds to the limit instead of taking bulk off. Do the steps in order, one commit each is fine. Every sheet change shows in both the VTT and the Companion, because both draw `scripts/check20/sheet/sections/inventory.js`.

1. The limit. In `bulkStatus()` (`scripts/check20/character.js`), `limit = Math.max(1, 1 + str)` before bags. Update its comment. Fix the tests that pin the old number: `gaslight/tests/s3-armor.test.mjs` (the bulk block, about line 140) and `gaslight/tests/logic.test.mjs` (about line 2572 and 2600: a character with no checks now has limit 1). Fix the text "Bulk limit = Strength" in `reference.html` (about line 147) to "Bulk limit = 1 + Strength". The glossary already says 1 + Strength.
2. Bags as capacity.
   - Data: DONE 2026-11-17. `data/items.json`: the five bags have `"bulk": 0` and `"carry": 2 / 5 / 10 / 20 / 60`, effect "Adds N to your Bulk limit." `data/classes.json` kit Backpacks (five) read "Adds 5 to your Bulk limit; Bulk: 0; Carry: 5". Glossary updated, manifest version and Companion cache (v84) bumped. Until the reading and maths below are built, bags do nothing on the sheet.
   - Reading it: in `scripts/check20/inventory.js`, wherever `bulk` is read off a stat line or description (the `bulk\s*:` matches near lines 75 and 117), also read `carry: N` into `it.carry`, and carry it through the two `entry.bulk = ` places (about lines 517 and 536) as `entry.carry`.
   - The maths, in `bulkStatus()`: an item's carry is `+e.carry`, or, when that is missing and its bulk is negative, `-bulk` (old saves hold a Backpack at bulk -5; no migration needed). A negative bulk never counts toward carried. `carry` counts once per item times its quantity (stacking is still an owed ruling; until then all bags count, as now). Return `{ carried, base, carry, limit: base + carry, over, exhausted }` where `base = Math.max(1, 1 + str)`; Exhausted is still carried over twice the limit.
   - Tests: replace the two bag lines in `s3-armor.test.mjs` with: a Backpack (carry 5) adds 5 to the limit and does not change carried; an old Backpack at bulk -5 does the same; a `fromStatLine` kit Backpack reads carry 5. Add a block to `gaslight/tests/rulings.test.mjs` for "limit is 1 + Strength, never below 1".
3. Bulk at the top of Inventory. In `topHtml()` (`scripts/check20/sheet/sections/inventory.js`, about line 513) add an `invstat` after Wounds: label Bulk, `<b>` carried (rounded to one decimal), `invmax` "/ limit"; add class `warn` when over and `bad` when exhausted (reuse the colors of `.bulkread.warn` / `.bulkread.bad` in `gaslight/styles/sheet.css`, about line 989, moving them to the new selector; colors from tokens only). Title: "1 + Strength check (S)" plus " + bags (C)" when C > 0. Move the Pinned / Exhaustion warning line (`bulkwarn`) under the vitals row. In `packHtml()` drop the `gearhead` bulk readout. Check the Companion styles too (grep `invstat` in `companion/` and `styles/`) so the fourth stat fits at phone width; wrap rather than scroll.
4. Hands under a cog. In `equippedHtml()` put the `<h4>Equipped</h4>` in a row with a cog button at its right, copying `cog()` from `scripts/check20/sheet/sections/play.js` (about line 229: `cogbtn`, `data-cog`, `aria-expanded`). The Hands label and input show only while that cog is open; keep `data-hands` and its handler (about line 766) as they are. Closed by default. The paper sheet (`scripts/check20/sheet/paper.js`) keeps Hands where it is.

Checks: `cd gaslight && npm run verify`. By hand (one look, Companion or VTT): Inventory top reads e.g. "Bulk 7 / 9" for Strength 3 with a Backpack; Hands is gone until the cog is pressed.

Do not: change how bulk feeds anything else (it feeds nothing); rule on bag stacking, wearing, or the Hefty Pack being Hefty (still owed, ROADMAP 1.3).

---

## S16. Loyalty: party and contacts, scenes, loyalty actions. L, ruled 2026-11-28

Source: the user's draft rules, `docs/plans/loyalty-draft.md` (2026-11-25). Rulings of 2026-11-28 are in `.claude/brain/rulings.md` (Loyalty) and win where this spec differs. S6 is built.

What exists now, three stores that never meet:
- On the character: `ch.npcs` [{ name, loyalty, notes }], -5 to +5. Rules in `scripts/check20/loyalty.js`; drawn by the Bio section ("Loyalty & NPCs", `scripts/check20/sheet/sections/bio.js`) in both apps, and the paper sheet (`sheet/paper.js`).
- On the room: the party's shared tracks `p.loyalty` [{ name, value }] (`gaslight/scripts/party.js`, `partypanel.js`), Narrator-edited, tied to no character.
- The Narrator's NPC generator gives each NPC a loyalty word (`LOYALTY_TABLE`, `scripts/narrator.js` about line 2920) that includes Conflicted and Opportunistic, which are not on the scale.
- Text: `reference.html#loyalty` (bands table), glossary Loyalty and Party, the Roll20 sheet's NPC rows (left for ROADMAP section 8).

Steps, one commit each:
1. Words. `data/glossary.json`: Rally, Got Your Back (Half-Action) and Call in a Favor (Social, after Loyalty) are already in, in the user's words: do not reword them. Still to do: Loyalty rewritten short from the draft; Loyalty Scene after Loyalty (Social); the Party entry says party loyalty never drops below Neutral. `reference.html#loyalty`: rewrite from the draft (party and contacts, gaining, scenes in brief with a link to Worldbuilding, spending, the three actions, favor costs); keep the bands table for NPCs and factions. Manifest version, Companion cache bump, `node tools/build-search-index.mjs`.
2. `data/loyalty-scenes.json`, its own file:
   ```
   { "rules": { "dc": 15, "step": 5 },
     "tiers": [ { "id": "quick" | "involved" | "group", "name", "text", "success", "failure", "degrees": { "2": "", "3": "" },
       "scenes": [ { "name", "text",
         "checks": [ "Luck" ] or [ { "check": "Strength", "note": "holding your drink" } ] or [ { "any": "Physical" } ],
         "prompts": [], "bonus": "", "twists": [], "bigWin": "",
         "meet": [ { "text": "A bartender who hears everything", "fill": "" } ],
         "consequences": [ { "text": "", "fill": "" } ] } ] } ] }
   ```
   `text` is always the plain line; the d6 reference tables print it as is. `fill` is optional: the same line with variables, used only by the generator; empty means use `text`. Variables: the four the generators already use (`{person}`, `{location}`, `{object}`, `{conflict}` from `data/worldbuilding.json`), plus `{faction}` (its `affinities`, as the NPC generator does), `{gold}` (scaled by party level like the loot generator) and `{npc}` (a whole NPC card from the NPC generator, starting at +1 loyalty). Write fills for a few lines per table; the rest can come later. The variable fill is written twice today (`scripts/worldgen.js` about line 861, `scripts/almanac.js` about line 18): make it one function first and use it for both and for loyalty. A Forge editor for the file (own repo, `config/schemas/`) can follow; edit the JSON by hand until then.
3. Worldbuilding page: a Loyalty Scenes pane in the generator hub (copy the Quest pane): pick a tier, roll a scene; a Group event also rolls Who You Meet or Consequences with fills; cards pin to the Session Board. Under the hub, a closed `<details>` "Loyalty scene tables": every tier, scene and d6 table in plain `text`, printable. Defer the script like the others (P6).
4. Rules, pure, in `scripts/check20/loyalty.js`, tested in `gaslight/tests/rulings.test.mjs`:
   - Two lists on the character: `ch.party` [{ id, name, loyalty, gained }] (0 to 5) and `ch.npcs` as now plus `kind` (npc or faction) and `gained` (-5 to +5). Minions never appear. Old saves read as contacts, nothing moves.
   - Once per long rest: `ch.rests` counts long rests and `longRest()` in `scripts/check20/recovery.js` adds 1 (nowhere else). An entry can gain while `gained !== ch.rests`; a gain sets it. Losses are never capped.
   - `spendLoyalty(entry, n)` refuses more than the entry holds, and never goes under the floor (0 for party).
   - Degrees come from `successCount()` in `scripts/check20/dice.js`. Do not write 15 or 5 again.
   - In Sync (2nd degree, Involved): `freeRally` on both party entries, used up by the next Rally.
   - Clearing the Air: +1 each on a success, -1 each on a failure (no Advantage).
   - A scene is one-on-one or a group; the players choose who rolls: one roll for everyone in it, or each their own (each then gains on their own success).
5. Sheet, both apps, through the shared sections. Bio's "Loyalty & NPCs" becomes two blocks, Party and Contacts. In a room, Party rows come from the room's player characters (name kept, so paper and offline still read); otherwise typed by hand. Each row: the number, a gained-this-rest mark, Spend. Play gets a compact Loyalty row of party members with Rally and Got Your Back (counted as Half-Actions like any other); each posts a chat card naming the target and what they get. Phase 1 announces only: the target adds +X with the tray's modifier, and nobody's device writes another player's sheet. A Party row's Scene button opens the picker (tier, template, then the check, which the other player picks), rolls, and on a success the card carries Take +1 for each named player, pressed on their own device.
6. Party panel (VTT, Narrator): retire `p.loyalty` (ruled; nothing is saved in it) and show a read-only grid of who has what with whom. Factions and unions are contacts (`kind: 'faction'`) on each character.
7. Paper sheet (`sheet/paper.js`): a party grid (names, boxes 0 to 5) and the contacts list with bands.
8. Narrator NPC generator: rename its loyalty word to Disposition (ruled).

Checks: `cd gaslight && npm run verify`. By hand, one look: a Long Rest lets a party row gain again; Got Your Back for 2 posts a card and takes 2 off that row only; the Worldbuilding pane rolls a Group event and the tables list reads the same lines as the draft.

Do not: edit `firestore.rules` (characters are written whole by their owner, so new character fields need no rule; a new room field would, and that is batch 16's job); write Rally's Off-Action or Got Your Back's bonus onto another player's sheet in phase 1; touch the Roll20 sheet.

---

## S17. Two menus on a token: the card to play, a right-click menu to set it up. M

Agreed with the user 2026-11-28. The left-click card is for play; how the token looks and who sees it moves to a menu on right-click. No shadow option (the user dropped it).

Steps, one commit each:
1. Left-click cards (`gaslight/scripts/tokencard.js`, `monstercard.js`, `statcard.js`): take out the Style button, the note, the Height row and the Narrator-only eye. Keep the damage icon, Armor and Wounds, conditions, weapons, Spells, Sheet. When the token has a note, a small note icon sits in the header; hover shows the text, click opens the menu at Note. A ⋯ button in the header opens the menu too, so it can be found.
2. The menu, new `gaslight/scripts/tokenmenu.js`, one for every token (character, Companion player, monster, plain): a short list at the pointer, closed by any click outside or Escape. Groups: Look (Flip, Style...), Place (Height up and down, Narrator only), Note (the existing note box from `tokennote.js`, unfolded). Style... opens the Style panel as the card's button did (`showPopFor`). Narrator only uses `narratorOnlyHTML`/`wireNarratorOnly` (itemflags.js) as they are.
3. Opening it (`gaslight/scripts/tools.js`): right button down then up within 4 px opens the menu on the token under the pointer; a right drag still pans (the handler at the `e.button === 2` line). Touch: a long press (500 ms, under 6 px of movement) on a token opens it. The canvas already blocks the browser's own menu.
4. Flip: `it.flip = true` mirrors the picture left to right (`render.js`, where the art is drawn into the disc: `ctx.scale(-1, 1)` about the token's centre; the ring and the pips do not flip). Add `'flip'` to `LOOK_FIELDS` in `tokenart.js`, so a character's token keeps it in every scene, and to undo like any other token edit. Test in `s1-token-art.test.mjs`.
5. Players: on their own token the menu has Flip and their own note (`playerNoteHTML`); no Narrator only, no Style unless they had it before. Nothing on anyone else's token.

Checks: `cd gaslight && npm run verify`. By hand: right-click a token opens the menu, right-drag pans; Flip mirrors the picture and survives a scene switch; the note icon shows only when there is a note; a player's menu has no eye.

Do not: change how Intangible or Invisible look (Intangible is half see-through, ruled 2026-11-28, `condfx.js`); add a shadow option.

---

## S18. Loyalty gets its own tab: Play, Bio, Loyalty. S to M

Asked by the user 2026-11-29. Loyalty (S16, built 2026-11-28, notes `gaslight/docs/notes/s16-loyalty.md`) sits in two places today: Party and Contacts at the foot of Bio (`npcs` part in `scripts/check20/sheet/sections/bio.js`), and a Loyalty block on Play with Rally, Got Your Back and Scene (`loyaltyBlock`, `scripts/check20/sheet/sections/play.js`). It becomes a third inner tab under Play, in both apps.

Steps, one commit each:
1. A shared section, `scripts/check20/sheet/sections/loyalty.js`, registered like the others (`registerSection`). Move Party (`partyHtml`) and Contacts (`npcsHtml`), their add form and their handlers out of bio.js, unchanged in behaviour. Order: Party, then Contacts. Each Party row carries Gain, Spend, Rally, Got Your Back and Scene (Scene and the scene picker move here from Play: a scene is a long-rest thing). Contacts keep the band, the note, Gain and Call in a Favor's Spend. Rules stay in `scripts/check20/loyalty.js`; nothing is written twice.
2. `scripts/check20/sheet/fields.js`: add `{ id: 'loyalty', label: 'Loyalty' }` to `SECTIONS` and `'loyalty'` to `SHARED_SECTIONS`; point the `room.npcs` and `room.party` evidence at the new file. Bio drops `npcs` from its parts and from `bioBlocks`; its header comment says where loyalty went.
3. Play: see the open choice below. Default until the user says otherwise: Play keeps a compact Loyalty row with Rally and Got Your Back only (Half-Actions, used mid-fight), and loses Scene.
4. VTT: `gaslight/scripts/sheettabs.js` Play subs become `[['play', 'Play'], ['bio', 'Bio'], ['loyalty', 'Loyalty']]`; add `loyalty: { tab: 'play', sub: 'loyalty' }` to `ALIAS`. `gaslight/scripts/sheet.js`: the Play tab draws the new section when `sub === 'loyalty'` (beside the `sub === 'bio'` branch), and loads `loyalty-scenes` data for it. The Narrator's read-only View sheet gets the same tab if it lists Play's inner tabs.
5. Companion: `companion/active-sheet.html` gets a third `play-tab` button (`data-play-tab="loyalty"`) and a `play-tab-loyalty` content div; `scripts/active-sheet.js` mounts the section there the way `mountBioPanel` mounts Bio (`bindPlayTabs` already handles any number of tabs). Bump the Companion cache.
6. Tests: the sheet-fields test and `s6-bio.test.mjs` follow the move; a `sheettabs` test that `resolve('loyalty')` lands on Play > Loyalty.

Checks: `cd gaslight && npm run verify`. By hand: Play, Bio and Loyalty on both apps; Bio no longer shows Party or Contacts; a Gain, a Spend, Rally and a Scene all still work from the Loyalty tab; an edit on one app shows on the other.

Ruled 2026-12-01: Rally and Got Your Back stay on Play as well.

---

## S19. The Narrator sheet: one window to run encounters, monsters and events from. L

Asked by the user 2026-12-01. On Roll20 the user keeps a blank "narrator sheet" character with a few basic attacks, so in a pinch it stands in for any monster or event. Gaslight gets that and more: a Narrator-only control panel for encounters, monsters and events, with the party at a glance and the rules to hand. It gathers what the table already has; it does not rebuild any of it.

Use, do not copy:
- The monster book and its pins: `gaslight/scripts/monsters.js` (`state.narrator.monsterBook`, `tweaks`), and its Place.
- A monster's attack roll: `monstercard.js`, the `atk:` handler, through the roll tray (`rolltray.js`). Lift it into a function both call; do not write a second roll path.
- `cardtop.js`: `vitalsHTML`, `damageBox`, `tokenWounds`, `damageToken` (Armor first).
- The group card's damage-all (`groupcard.js`).
- The turn order: `initiative.js`, `order.js`.
- The party roster and read-only Loyalty grid: `partypanel.js`. View sheet: `sheetwin.js`.
- Damage tables and the shared Rules section: `tables.js`, `rulespane.js`.
- Windows: `dock.js` (`registerWin`, `openWin`, `toggleWin`), registered in `main.js` beside `key: 'monsters'`.

Where it lives: a dock window, key `nsheet`, title "Narrator sheet", `narratorOnly: true`, opened the way the monster book is. Its data is `state.narrator.sheet = { attacks: [], pins: [], events: [], notes: '' }`, saved with the table and never published (`state.narrator` is the Narrator's own; see the comment near line 123 of `sync.js`). Inner tabs in the sheet's own style: Encounter, Rolls, Party, Prep, Rules. It remembers the last tab per browser.

Steps, one commit each:
1. Shell and Rules. New `gaslight/scripts/nsheet.js` (the window and its tabs) and `gaslight/scripts/nsheetdata.js` (no DOM, so tests load it: the shape, filling it in for a table saved before it existed, add, edit, remove and move for attacks, events and pins). The Rules tab draws the shared Rules section.
2. Rolls.
   a. Any check: a modifier box, Advantage or Disadvantage, Roll. A flat d20. A dice box (`2d6+1`). All through the roll tray, as the Narrator.
   b. Quick attacks, the Roll20 blank sheet: the Narrator's own attacks, each `{ id, name, mod, damage, type, range, text }`, made and edited inline, rolled through the tray like a monster's attack (same card, same damage-table button). New tables start with three the Narrator can edit or delete: Strike (melee), Shot (ranged), Hazard (a check with damage, for traps and events).
   c. Pins: any quick attack or event can be pinned. Pins sit in a row at the top of Rolls, in the Narrator's order.
3. Encounter. Every monster and stat-block token in the current scene, grouped by kind ("Skeleton ×3"); in turn order while a fight runs, by name otherwise.
   - Each row: name, PL, Armor and Wounds (`vitalsHTML`, same steppers), a down mark, its attacks as buttons (the lifted roll path), the eye mark when it is Narrator only. Click the name to centre the view on it and select it.
   - A group's head: damage all (the group card's path) and roll for all (one attack per living member, one card each).
   - Foot: "Add from the book" lists the pinned monsters; picking one places a token at the view's centre, as the book's Place does.
   - It redraws when a token is added, damaged or removed.
4. Party. The party panel's roster (each player's Armor, Wounds and conditions, read only; a name opens View sheet) and the Loyalty grid, both drawn by `partypanel.js`'s own functions, not redrawn here.
5. Prep. Notes (one text box, saved as typed), Events and NPCs.
   - An event is `{ id, name, text, roll }`; `roll` is a quick attack id, a dice string or empty. Buttons: Roll (when it has one), Send (the text to the chat as a Narrator line), Pin.
   - NPCs: the journal entries that are people, each opening its entry. The generators' Keep files a person there already; no new store.

Checks: `cd gaslight && npm run verify`, with tests for `nsheetdata.js` (an old table with no `sheet`, add, edit, remove, move, the three starters). By hand: a player never sees the window or its data; a quick attack rolls a card with damage; Encounter follows a token added, damaged or removed on the map; roll for all makes one card each; Send puts an event in the chat.

Do not: write a second roll path, damage rule or party roster; publish `state.narrator.sheet`; fold the monster book, the generators or the turn order into this window (they stay their own windows; this one links to them).

Ruled 2026-12-01: Encounter lists monsters and stat-block tokens only, not the party's minions (they are in the Party tab). An event sends text and rolls only; placing a prepared group of tokens from an event is a later step.

---

## S20. Safety signals: the X-card and the Narrator whisper. M, ruled 2026-12-01

Built 2026-12-01: notes `gaslight/docs/notes/s20-safety.md`.

The proposal is `docs/plans/safety-signals.md` (read it first: what exists, the two layouts, the cost). The user took all five recommendations on 2026-12-01: everyone in the room sees the X; it is anonymous; a player can only reply to a whisper; a whisper posts no chat line; layout 1. None of it needs a Firestore rules change or a publish.

Steps, one commit each:
1. Shared, no DOM: `scripts/check20/safety.js`. The room field `safety: { at }` (a time, never a name or a uid); `xCardOn(room)`; the payloads that raise and clear it; the shape of a whisper entry (a journal entry shared with one player, in a Whispers folder). Tests for each.
2. The X on both apps. A button in the Companion's top bar (beside Init) and in the table's top bar, shown only in a room while signed in. A press writes `safety.at` with no confirm. Both apps already listen to the room document: while `safety.at` is set, every screen shows "X-card. Pause, and change course." over everything. A player's OK hides it on their own screen; the Narrator's Clear deletes the field for everyone.
3. The whisper. A Whisper button on each player's row in the Party tab (`partypanel.js`, beside View sheet); the Narrator sheet's Party tab gets it through the same function. A small box: type, Send. It makes the entry shared with that player only, files it under Whispers and Shows it, with no chat line. Showing today posts "Shown to ...": give that path a quiet option; do not write a second Show.
4. The reply. When the shown entry is a whisper, the player's handout pop-up (both apps) has a Reply line that posts on the entry's thread (`threadAdd`, journalthread.js). A new line from a player on a whisper raises a toast for the Narrator.

Checks: `cd gaslight && npm run verify`; bump the Companion cache. By hand, two screens in a room: the X from a phone shows on the table and on the other phone; OK hides it on one screen only; Clear removes it everywhere; the room document never names who pressed it. A whisper pops up on that player only, with no chat line; their reply toasts the Narrator.

Do not: edit `firestore.rules`; store who pressed the X; let a player start a whisper.

---

## S21. Unused art on the website. M, needs one look at each page

The user said yes on 2026-12-01 to the homes suggested in `docs/plans/unused-art.md`. Checked that day: all 30 web images there are still unused. Most pages have no picture slot today (worldbuilding, unions, crafting, vehicles, spellcasting, monster, downtime and class have no `<img>` at all), so this adds new picture areas to the website: look at each page once in the browser after placing.

Steps, one commit each:
1. Web copies. Anything over 1 MB gets a copy no wider than 1200 px beside it (Pillow is installed): Magic Origins, Warforged, con-mage, girl-mage, giving-merchant, Ordealis Demons Species Options, Check20 Dragons 2. The originals stay (art is never deleted or moved).
2. One shared style for a page picture, in the website's shared CSS, colors, spacing and corners from `styles/tokens.css`; pixel art drawn crisp (`image-rendering: pixelated`). Then the banners, one per page, as the table in `unused-art.md` suggests: Combat (reference, Combat), Hospital (reference, Medicine), Sewer 1, Street2 and Forest (worldbuilding generator cards), Sewer 2 (tables), War (unions), Power Line (crafting), jetpakker (vehicles), skyline (lore), Magic Origins and girl-mage (spellcasting), con-mage (class), giving-merchant (downtime), Constructs and Check20 Dragons 2 (monster type headers), Lantern and Lanternflip (either side of the `index.html` hero, or the Gaslight landing). Where the table gives two homes, take the first.
3. Fallbacks: `no-image-pixel-sword.png` for gear, weapons and enchanted items with no art, only where those pages already show item art.

Not placed: Death.png waits for the Death origin (ROADMAP 5). Changeling, Ensuri, Forsaken Hearal, Warforged, pro-gargoyle, elf-samp and orc-samp match no species today (user, 2026-11-15: leave them). species_sample.png as a default for the 155 species with no picture changes every one of those cards: ask first. The four .psd files are sources, not for the web.

Checks: `cd gaslight && npm run verify` (css-tokens and web-images tests). By hand: each page once, dark and light, phone width.

---

## Notes for whoever builds

- The shared rules are in `scripts/check20/`. If a spec needs a rule both apps use, it goes there, once.
- New pure logic gets a test. UI wiring gets a one-line `read(...).includes(...)` check at most.
- A data edit needs a new `version` in `data/manifest.json` and a Companion cache bump (`arc20-vNN`). A change to any script the Companion loads needs the cache bump too.
- If a job needs a ruling that is not written down, skip the job and say which ruling.

---

## S22. The paper sheet keeps up with the apps. M, two steps wait on choices

Design: `docs/plans/paper-play-design.md` section 1. Code: `scripts/check20/sheet/paper.js` (model and HTML), `scripts/charsheet-page.js` (the page), `styles/charsheet.css`. Notes: `gaslight/docs/notes/paper-sheet.md`.

1. Paper in the field register. In `scripts/check20/sheet/fields.js` each row gains a third evidence regex, searched in `paper.js` (and `charsheet-page.js`). `gaslight/tests/sheet-fields.test.mjs` reports and then fails on a paper gap, as it does for the apps. A field paper should not carry gets a reason, never `true` with no evidence. Expect the gaps in the design's table, plus whatever the heuristic list of 2026-12-05 turns up for real (species and path features, item quantity and source may already be there under other names: check, do not assume).
2. Close the gaps, Filled and Blank (waits P1, P3). Movement and Low Light from `movement()` and `lowLight()` (`scripts/check20/character.js`); Stance held and cap from the stance rules (`scripts/check20/stances.js`); Bulk from `bulkStatus()` and `countedBags()`; origin per item through the same rule the inventory uses (`originTag` logic, Pure blank); Contacts' kind, location and origin; one line each on what Press On and Long Rest give, from `scripts/check20/recovery.js`. With P1: a rounds box beside each condition.
3. Formulas on Blank (waits P2). Each worked-out box carries its formula in small print, built from the same constants the rules use, so a rule change changes the print. Test: a Blank model holds each formula, and a Filled one holds none.
4. Ways in and the print check. The Downloads page gets a Paper section (Blank sheet link `charsheet.html?from=blank`, one line on printing from Bio). Update the notes file's check-by-hand list: A4 and Letter, black and white, the core on two sides (or as P3 rules).

Do not touch: the old sheet import (`oldsheet.js`) beyond what a new field needs.

---

## S23. Printables. L, steps 2 to 4 wait on choices

Design: `docs/plans/paper-play-design.md` section 2.

1. Website print basics (no choice needed). One shared print stylesheet loaded by every website page: header, sidebar, footer, toolbars and buttons hidden; black on white; open details print open; nothing split mid row. Split the shared part out of `styles/charsheet.css` (`@page`, ink colors) so the sheet and the printables use one copy. Check: print preview of spells, monster, gear and reference.
2. `print.html` and the first set (waits P4, P5). The page: pick a set, filter, preview, Print. Renderers are pure functions in `scripts/check20/print/` (one file per set, a shared `cards.js` for the card frame and cut lines), reusing `paper.js`'s small pieces and `referenceGroups`. Card size from P5. Tests: fed the real data file, every entry appears on a card; no card holds anything `tools/audit/words.py` bans.
3. The rest of the sets, one commit each, in P4's order.
4. Ways in (waits P6). A Printables section on the Downloads page; with P6, a Print button in each codex toolbar that opens `print.html?set=<set>&<filter>`; on the paper sheet's Spells page, Print my spell cards (`print.html?set=spells&from=<source>`).

Do not touch: the codex pages' own layout beyond the toolbar button.

---

## S24. The Roll20 sheet plays today's rules. M to L, then the user's live test

Design: `docs/plans/paper-play-design.md` section 3. Files: `roll20/` (working copy and README), `downloads/roll20/` and `downloads.html` (what the site offers). The v8 files are reference: do not edit them.

All steps wait on R1 (which sheet ships). Built against the Player Sheet unless R1 says otherwise.

1. The drift guard. `tools/roll20-build.mjs` fills marked blocks in `roll20/ARC20 Player Sheet.html` (`<!-- c20:conditions -->` ... `<!-- /c20:conditions -->` and the like) from `data/conditions.json`, `data/damage.json`, the glossary's action entries, `ORIGINS` (`scripts/check20/sheet/origins.js`) and the outcome ladder. `gaslight/tests/roll20.test.mjs`: the built blocks match a fresh build; nothing `tools/audit/words.py` bans; no Life origin; Advantage is not 2d20kh1. Keep the file's line endings.
2. Rules sync by hand. Advantage `{1d20+4, 1d20}kh1`, Disadvantage `{1d20-4, 1d20}kl1`; a natural 1 is a Critical Failure, Fail+; Movement and Low Light (30 ft + 5 per 2 Agility, 30 ft + 5 per 2 Observation); Mana from Spirit; Bulk limit and bags; Stance (half action, one at a time, cap); Loyalty as `repeating_party` and `repeating_contacts`; an origin select on weapons, armor, items and spells, from the built origins block. Each rule's source is named in `.claude/brain/rulings.md`.
3. The attribute map. A table in `roll20/README.md`: each field of the one shape (`scripts/check20/shape.js`) and its Roll20 attribute. Update the README's Phase 1 test list for the new rolls; the kept-die critical is test 1.
4. Ship (after the user's live test passes). Copy the Player Sheet and its CSS to `downloads/roll20/`, point the Downloads page's cards at them, and handle v8 as R1 says.
5. Later (waits R2): `!arc20import` in the API script, reading a Companion save pasted into a handout, through the map from step 3.

Do not touch: the API script's existing commands, unless a step above needs them.

---

## S25. The shop. L, K1 to K4 ruled 2026-12-18 (rulings.md); waits on K5 to K8

Goal: the Narrator sets up a merchant, opens the shop to the table, and players buy with their own gp or the party's, haggling or calling on Loyalty with that merchant.

What exists
- Gold: a character's `wealth` (both apps, `wealthOf` in `sections/bio.js`); the party purse is `gold` on the room document (`gaslight/scripts/loot.js` header), which players already write.
- The room document takes writes from any signed-in player (only ownership fields are guarded), so the shop lives there as `shop`: no change to `firestore.rules`.
- Loyalty with a contact: `ch.npcs` entries { name, loyalty -5..+5 }, rules in `scripts/check20/loyalty.js` (one gain per long rest).
- Items land on a sheet with `addToPack` (`scripts/check20/inventory.js`); the catalogues are `data/weapons.json`, `armor.json`, `items.json`, `enchanted.json`. Armor lines pick by coat (`pickArmor`).
- A generated NPC: the NPC generator and the Shopkeep job (denizen jobs, rulings 2026-12-16); tokens and NPC rows on the Narrator sheet's Party tab.

Shape (room document)
```
shop: { open, id, merchant: { name, look, npcId?, tokenId? }, markup: 1.0,
        favors: [{ kind: 'species'|'class'|'origin', value, pct }],
        stock: [{ src: 'armor'|'weapons'|'items'|'enchanted', name, qty, price? }],
        haggled: { [uid]: result }, updatedAt }
```
Saved shops (not open) live in the Narrator's prep, like saved scenes.

Steps
1. `scripts/check20/shop.js`, pure: `priceFor(entry, shop, buyer)` = base cost x markup, less a favor, less a haggle, less Loyalty, never below a floor (half the base, say); `stockFromFilter(catalogues, filter, n, rnd)` for filter stock (sources, origins, rarity at most, price range, how many); `canBuy(buyer, price, purse)`. Tests.
2. Narrator setup (VTT, Narrator sheet or a Shop window): merchant name and look, or "Generate" (a Shopkeep NPC, optionally placed as a token); stock by hand (search the catalogues, qty, price override) or by filter (roll stock, reroll); markup slider (50% to 200%); favors list. Save, load, open, close.
3. Players: a Shop window in the VTT and a Shop panel in the Companion, both drawn by one shared section (`scripts/check20/sheet/sections/shop.js`) through the host, like Inventory. Each row shows the buyer's own price and why ("Elf: 10% off"). Buy: pick own gp or party gp; a transaction takes the stock down by one and pays; then `addToPack` on the buyer's sheet. A chat card says who bought what for how much.
4. Counter: Haggle once per visit (K2), Loyalty (K3), the merchant token opens the shop on a click; a Narrator override for any price.

Not this job: selling loot back unless K6 says so; merchant inventories that restock over time.

Shop choices (K1 to K6), with recommendations
- K1 Window or scene. Recommended: a window (VTT popwin, Companion panel) over the scene, so the map stays put and the shop can open mid-scene. A scene of its own would hide the map and lose tokens' places.
- K2 Haggle. Recommended: once per player per visit, an Influence check against the merchant; Success 10% off that player's prices this visit, a critical success 20%, a Fail no change, a Critical Failure 10% more and no second try.
- K3 Loyalty. Recommended: standing, 5% off per point above 0 with that merchant (25% at +5), 10% more per point below 0, refuses to sell at -3 or lower; plus "call in a favor": spend 1 Loyalty for 25% off one item.
- K4 Favors. Recommended: a merchant favors up to two species, classes or origins at 10% off, and may dislike one at 10% more. All discounts add up, and the floor is half the base price.
- K5 Party gp. Recommended: anyone can buy with the party purse; the chat card says so, the table polices it.
- K6 Selling back. Recommended: yes, at half the base price, if the merchant buys that source.

Ruled 2026-12-18 (rulings.md, which wins over the recommendations above): a window; haggle 3% off per success, 5% more on a Fail, per player; Loyalty as recommended; favors and dislikes rolled for every generated NPC (one shared roller in `scripts/check20/`, used by the VTT generator, the website's `npcGenerator.js` and the Narrator page's `generateNpc`); every shop saved and reopenable; stock can roll themed enchanted items (a theme of origin or damage type feeds `data/enchantedgen.json`'s fill-ins).

Still open
- K7 Haggle again. Recommended: again and again, each try a new check, the percentages stacking; a Critical Failure ends haggling for the visit. The 5% risk is the brake.
- K8 Leave and return. Recommended: never forced. The Narrator opens and closes; while open, the VTT shows a Shop window players can close and reopen from a "Shop open" chip, and the Companion shows a "Shop open: <merchant>" bar over the tabs that opens a full-screen panel with a Leave button. Closing the shop takes the bar away and tells anyone inside. A visit is one opening: haggle results reset, stock carries over.
