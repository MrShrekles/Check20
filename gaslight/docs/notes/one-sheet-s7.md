# One sheet, stage S7: Play mounted in both apps (2026-11-10)

The table's Checks panel (minus its Character block) and the Companion's Play tab are now one shared section, `scripts/check20/sheet/sections/play.js`, registered as `'play'`. Not run in a browser: see the check list at the end. Tests: `gaslight/tests/s7-play.test.mjs` (78 checks).

## The section

In this order: **Checks** (the check's name rolls it; value and bonus edit in place; armor's part and the total shown; DIS when a condition forces Disadvantage), **Health** (Wounds, Armor with its extra, Mana with Recover, the class resource with its editable maximum, your own resources, the wound bar, Take damage and Heal with the line they leave, Movement and Low Light, where Mana and the casting check came from, and a cog with Wound bonus, Move and Low light mods, Resource name, Mana bonus and base, Casts on, and the editor for your own resources), **Recovery** (Press On with its uses, Long Rest, Reset the day, and a cog with what Press On gives and both descriptions), **Conditions** (chips by category, Clear, and for each condition held: what it does, rounds left with − and +, Ends, and Round passed where the app does not count rounds).

- Pure and exported for tests: `conditionGroups`, `toggleCondition`, `durationIn`, `checkRollOf`, `recoverRollOf`, `askRecoverMana`, `sourceText`, `damageNote`, `PLAY_PATHS` / `getPath` / `setPath` (only listed paths can be written), `fieldValue`, `hasMana`, `resetPlayUi`.
- Kept by each app: the table's Character block (name, token colour, Place token, Initiative) above the section; the phone's topbar Initiative.
- The Mana tile is left out for a character with no Mana at all (no pool, none held, not a caster), as the phone did; a Mana base under the cog brings it back. The class resource tile always shows, since its maximum is set there.
- Recovery descriptions show under the rows only when the player wrote their own (the default text is on the button's hover and in the cog), as the table did.

## Shared rules moved

- `scripts/check20/resources.js`: the whole of the table's resources.js (Recover Mana's arithmetic and note, custom resources). `gaslight/scripts/resources.js` re-exports every name.
- `scripts/check20/recovery.js`: `recoveryOf`, `pressOnLeft`, `pressOn(ch, { durationOf, roll })`, `longRest(ch, { durationOf })`, `resetDay`, `recoveryEntry`, `PO_TEXT`, `LR_TEXT`. The durations and the dice are passed in. `gaslight/scripts/recovery.js` keeps its names as wrappers (they read the loaded conditions and reconcile, as before); its `recoveryBlock` is no longer drawn by the rail and stays for now.

## The host

- `roll(spec, opts)`: new optional `opts.rolled(msg)`, called with the posted roll once the dice land. Recover Mana uses it for the total. Table: `askRoll` then `rollCheck`, then `rolled`. Companion: `openTray` then `postTrayRoll`, then `rolled`.
- New optional member `countsRounds()`: true where the app counts condition rounds itself. The table's host returns true (its turn order ticks durations), so Play shows Round passed only on the Companion.

## Hosts

- Table (`gaslight/scripts/sheet.js`): `renderChecksPanel` is the Character block plus `mountSection('play', ...)` with `tableHost(ch, changed)`. checksBlock, healthBlock, modifierDrawer, the custom resource editor and tiles, conditionsBlock and their helpers are gone from sheet.js. `resetPlayUi` runs on a new character, as the pickers reset.
- Companion (`scripts/active-sheet.js`): `mountPlayPanel()` mounts at the top of the Play tab once the class data is in; the old Checks, Health, Recovery and Conditions blocks and Features > Resources are hidden, not removed (S12). `registerClassSources()` gives the shared rules the phone's class text (`classTextSources()`, null until the data is in), which only the table had registered: without it, shared Mana and casting-check maths on the phone would miss the class's own words. `hostChanged` now also runs `calcManaMax()` (Mana and the class resource's grants) after a section edit.

## Judgement calls

- Mana, the class resource and your own resources moved from the phone's Features > Resources into Play > Health, as the stage 0 map says.
- Checks on the phone show the value and bonus inputs on every row, as the table does (a layout may size a field, never hide it). The old phone tiles and their separate editor are hidden.
- Press On and Long Rest post a note card on both apps (the phone used its own "recovery" card type before).
- Condition rows (effect, rounds, Ends) are on both apps; the table shows them too, under the chips.

## CSS

`styles/sheet/play.css`, linked from both pages and precached: on the table the root passes through (`display: contents`) and the existing rules in `gaslight/styles/sheet.css` and `sidebar.css` apply; the condition rows and the cog's open state are new for both; the Companion gets touch copies of everything under `.c20-play--touch` (40 px buttons, 36 px steppers, one check column).

## Files

- New: `scripts/check20/sheet/sections/play.js`, `scripts/check20/recovery.js`, `scripts/check20/resources.js`, `styles/sheet/play.css`, `gaslight/tests/s7-play.test.mjs`.
- Changed: `gaslight/scripts/sheet.js`, `recovery.js`, `resources.js`, `sheethost.js`; `scripts/check20/sheet/host.js`, `fields.js` (Play's VTT evidence also reads the new shared files), `bridge.js`; `gaslight/table.html`, `companion/active-sheet.html`, `companion/service-worker.js` (cache `arc20-v62`, four files precached), `scripts/active-sheet.js`.

## Verify

`npm run verify`: 136 modules link; 27 test files pass. Coverage 0 gaps both apps. `node --check scripts/active-sheet.js` passes.

## Check by hand

1. Table: open a character's Checks. Character block, then Checks, Health, Recovery, Conditions; spacing as before.
2. Table: click a check: the tray opens on it; swap to Luck; roll. Edit a value and a bonus: the total follows.
3. Table: Take damage 6 with 4 Armor: Armor 0, Wounds down 2, the line under it says so. Heal.
4. Table: a caster's Recover: the tray, the card says how much came back, the Mana tile follows.
5. Table: the Health cog: Mana base empty then 6; Casts on; add a resource, step it, rename it, remove it.
6. Table: Press On and Long Rest post a note; Reset the day; the Recovery cog's descriptions show under the rows once written.
7. Table: put Dazed on, give it 2 rounds and Ends: there is no Round passed button; the turn order ticks it.
8. Companion: the Play tab shows the shared section, larger; Features has no Resources block; Mana and the class resource are in Health. A Tank has no Mana tile.
9. Companion: tap a check: the phone's tray; roll; the chat card. Recover Mana works and the tile follows.
10. Companion: conditions: tap a chip, set rounds and Ends, press Round passed twice: it comes off and the chat says so.
11. Companion: Press On: a note card in chat, a toast, the pips go down; the cog edits uses and descriptions.
12. Both open at once: an edit on either shows on the other (S2).
13. Companion offline after one online load (cache `arc20-v62`): Play still mounts.

## Known limits

- The table's rail redraws the whole panel on every edit, as before.
- If the class data never loads, the Companion keeps the old Play.
- The phone's old Play code (renderQuickChecks, bindRecovery, the condition chips, the Resources pills) stays for S12.
