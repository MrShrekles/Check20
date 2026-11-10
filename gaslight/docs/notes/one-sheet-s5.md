# One sheet, stage S5: Inventory mounted in the Companion (2026-11-10)

The table's Inventory (Equipped and Pack) is now one shared section, `scripts/check20/sheet/sections/inventory.js`, registered as `'inventory'` and mounted by both apps through a host. The Companion's content was compared first and what the table lacked was ported in. Not run in a browser: see the check list at the end.

## The section: scripts/check20/sheet/sections/inventory.js

Moved from `gaslight/scripts/gear.js`: Equipped (grouped, Hands, the "what moved" line), Pack (bulk line, + Add gear, + Custom, drag to reorder), the row (kind stripe and icon, quantity, favourite, source tag, Attack, Send, Edit, Equip, Give), the item editor, the Give box and the catalogue.

- Every reach outside goes through the host: `host.roll` (attacks, item rolls), `host.say` (Send, the Off-Action line in a fight), `host.toast`, `host.data` / `host.load`, `host.inFight`, `host.room` (who to give to), `host.give`, `host.changed(ch, 'equipment')` after every edit. Condition Disadvantage is the shared `disadvantageFrom` (tray.js); ids come from a local `newItemId`.
- UI state (catalogue open, source, search, open editor, open Give box, the last Equip line) lives in the module, not on the character. `resetInventoryUi()` closes the catalogue, as resetGearBrowser did.
- Pure and exported for tests: `rowTagList`, `rowMeta`, `notesShown`, `descOf` / `descKey`, `rowActions`, `rowKey` / `itemByKey`, `attackRoll`, `itemRoll`, `sendEntry`, `browseHits`, `browseSub`, `applyField`, `giveCount`, `giveFromBox`, `weaponsOf`, `cardActions`.
- Layout: the root gets `c20-inv`, and `c20-inv--touch` on the Companion. Touch only enlarges.
- Data: a file that does not load is said once ("Gear data could not be loaded."), never retried in a loop.

## Ported from the Companion

- Editor: Attack bonus, Crit on, Properties, Notes; Description reads and writes the Companion's `flavor` when the item has one, else `description`. A blank Name keeps the old one (the Companion drops nameless items on load).
- Row: notes shown after the description, except the Companion's own "1d6 · Slashing · Melee" summary; attack bonus and crit as tags; the Companion's `armorRating` read.
- Attack: the attack bonus is added to whichever check is rolled; range and properties ride as tags; the flavour is the note (the Companion's `openWeaponTray`). Without those fields the roll is exactly the old gear.js one (tested).
- A Roll button on anything that is not a weapon (the Companion's), hidden by `hideRoll`: no check of its own, damage if its text names dice, "Damage only" offered.
- Categories `weapon` and `gear` (the Companion's) are in the category list.
- Hands: the table already had it. The catalogue: the table's (weapons, armor and items, by name, category or property) covers the Companion's drawer search (weapons and armor by name); the editor covers the drawer's fields, Move and Low Light included.

## Hosts

- Table: `gaslight/scripts/sheethost.js` `tableHost(ch, changed)`, layout `'pointer'`: askRoll then rollCheck, postNote / addMsg with `now()`, toast, get / load, `state.init.list`, `session.room` / `__arc` / `inTheRoom`, addToPile / giveTo then `detach`, the rail's `changed`. `gear.js` is a shim keeping every export; `renderGearPanel` mounts the section into a fresh element each rail draw.
- Companion (`scripts/active-sheet.js`): the section is mounted into the Inventory tab once the class data is in (`mountInventoryPanel`). The old Equipped, Pack and bulk line are hidden, not removed; `renderEquipment` / `renderInventory` now just redraw the mount (dropping the held character, once per tick), so every old caller (gifts, loot, cloud adopts) still works. The add drawer, weapon modal, item detail and give dialog stay in the page, unreachable, for S12.
- Host items S4 left: `roll` drops any Mana `spend` (nothing would take it; Spells, S9); `toast` is a plain one-line toast (`.sheet-toast`); `load` rejects when a file's data is still missing; `changed(ch, 'equipment')` recalculates armor, checks, bulk and movement (`recalcArmorBonuses`, `calcDerived`) and redraws only the Inventory mount; `'text'` saves without redrawing; edits are stamped as before (S2).

## Judgement calls

- Giving: the section asks itself (how many, to whom) in both apps, then calls `host.give`. The Companion's give dialog is no longer used by Inventory.
- Attack goes straight to the roll tray in both apps. The Companion's weapon button opened the weapon editor with a Roll button; the tray already offers the check and the damage, and editing is the Edit button.
- The Companion's item detail view (markdown description) is not ported: the editor shows every field and the History.
- Kind colours are now tokens (`--rust`, `--info`, `--gold-mid`), a small shift in hue on the table.

## CSS

The gear-only rules moved from `gaslight/styles/sheet.css` to `styles/sheet/inventory.css` (linked from both pages, after sheet.css on the table). The table's shared pieces (`.sblock`, `.tbbtn`, `.rowact`, `.feattag`, `.pickopt`, `.gearsearch`, `.bulkread`, `.gefields`) stay in sheet.css; the Companion gets its own copy under `.c20-inv--touch`, larger. On the table the root is `display: contents`, so the rail lays out as before. `css-tokens.test.mjs` now reads `styles/sheet/*.css` for both apps.

## Files

- New: `scripts/check20/sheet/sections/inventory.js`, `gaslight/scripts/sheethost.js`, `styles/sheet/inventory.css`, `gaslight/tests/s5-inventory.test.mjs`.
- Changed: `gaslight/scripts/gear.js` (shim), `scripts/check20/bridge.js` (imports the section), `scripts/check20/sheet/fields.js` (the VTT's inventory evidence also reads the section and sheethost.js; no regex changed), `gaslight/tools/check-modules.mjs` (scans `sections/`), `gaslight/styles/sheet.css`, `gaslight/table.html`, `companion/active-sheet.html`, `companion/styles/active-sheet.css` (toast), `companion/service-worker.js` (cache `arc20-v58`, two files precached), `scripts/active-sheet.js`, `gaslight/tests/css-tokens.test.mjs`.

## Verify

`npm run verify`: 130 modules link; 24 test files pass, 93 in s5-inventory. `node --check scripts/active-sheet.js` passes.

## Check by hand

1. Table: open Features & Inventory, Inventory. Equipped and Pack look as before (spacing, rows, kind stripes).
2. Table: + Add gear, search, add an item twice (stacks), Back. + Custom opens its editor.
3. Table: edit a weapon's Attack bonus and Notes; the row shows them; Attack rolls with the bonus in the tray.
4. Table: Equip / Unequip in a fight posts the Off-Action line; Hands to 1 puts a weapon back.
5. Table: token card attack still opens the same tray.
6. Table: Give in a room, part of a stack, to a player and to the party.
7. Companion: the Inventory tab shows the shared section, larger; the old lists and the + drawer are gone.
8. Companion: add from the catalogue, edit, drag, favourite, change quantity; armor, check tiles, bulk and movement update; reload keeps it.
9. Companion: Attack opens the phone's tray with the weapon's checks and damage; Roll on a lamp or rope.
10. Companion: Give asks how many and to whom, the chat line appears, the item leaves once sent; a plain toast shows for Send.
11. Both open at once: an edit on either shows on the other (S2).
12. Companion offline after one online load (cache `arc20-v58`): the Inventory still mounts.

## Known limits

- The table's rail redraws the whole panel on every edit, as before; the Companion redraws only the Inventory.
- If the class data never loads, the Companion keeps the old Inventory.
- Editor fields save on change (leaving the field), not per keystroke.
- `room().peers` on the Companion leaves out the player; the table's too. Not compared further.
