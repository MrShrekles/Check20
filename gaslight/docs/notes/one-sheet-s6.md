# One sheet, stage S6: Bio mounted in both apps (2026-11-10)

The table's Bio is now one shared section, `scripts/check20/sheet/sections/bio.js`, registered as `'bio'` and mounted by both apps through a host. Not run in a browser: see the check list at the end.

## The section: scripts/check20/sheet/sections/bio.js

In this order: Name; Species (shown, with a Change button); Details (Age, Size, Diet, Language, Motivation, Trinket, Wealth); Colours; Notes; Loyalty & NPCs; species lore; Print sheet.

- Name and Species moved into Bio on both apps. The table still edits Name in Play's Character block and Species in Features > Identity; all three edit the same character, so they stay in step.
- Text fields (Name, Details, Notes, a contact's notes) save as the player types with `host.changed(ch, 'text')`, then once more as a plain change (`'bio.<key>'`, `'npcs'`) when the field is left. Single-line text is trimmed on leaving, Notes never. Wealth saves on change, never below 0.
- Colours: `accent.js` presets and `normalisePair`; writes `ch.theme = { a1, a2 }`. Dragging a picker calls `host.previewAccent(pair)` when the host has it.
- Loyalty & NPCs: the table's block, plus the Companion's loyalty stepper on the new-contact form and a notes field there. The form's typed name, notes and loyalty are the module's (`resetBioUi`), so a redraw keeps them.
- Lore: the species entry by name and lineage (the Companion's match), else by name. Species data is asked for once when missing; a file that does not load leaves the lore off.
- Pure and exported for tests: `BIO_FIELDS`, `BIO_ORDER`, `wealthOf`, `bioValue`, `speciesOf`, `speciesLine`, `bioBlocks`, `pairOf`.
- Layout: the root gets `c20-bio`, and `c20-bio--touch` on the Companion.

## Shared loyalty: scripts/check20/loyalty.js

The scale and bands (`LOYALTY_MIN`, `LOYALTY_MAX`, `loyaltyVal`, `loyaltyLabel`, `loyaltyBand`) from `gaslight/scripts/party.js`, and the contact edits (`addNpc`, `shiftNpc`, new `setNpcNote`, `removeNpc`, `stepLoyalty`) from `gaslight/scripts/npcs.js`. Both table files re-export them under their old names. `loyaltyVal(NaN)` is now 0 rather than NaN.

## Hosts

- New optional members, documented in `scripts/check20/sheet/host.js` (`HOST_OPTIONAL`): `pickSpecies(ch)`, `previewAccent(pair)`, `printSheet(ch)`. `checkHost` does not require them; one that is given must be a function. Without `pickSpecies` there is no Change button; without `printSheet`, no Print sheet.
- Table: `gaslight/scripts/bio.js` is a shim. `bioHost(ch)` is `tableHost` plus `pickSpecies` (sheet.js opens Features, the Features tab, and the Identity species drill through the new `openSpeciesDrill()` in features.js), `previewAccent` (`applyAccent` on `#edgeRail`) and `printSheet` (the old handoff to `charsheet.html?from=handoff`). A Name change also updates the notify focus. "Your account" (charpick.js) is appended after the mounted section, table only.
- `tableHost.changed(ch, 'text')` no longer calls the rail's funnel: the funnel redraws the rail under the caret, and the autosave tick notices the edit anyway.
- Companion (`scripts/active-sheet.js`): `mountBioPanel()` mounts into the Bio tab with the Inventory, once the class data is in. The old Bio, Notes, lore and NPC markup is hidden, not removed. `syncBioInputs`, `syncBioDisplay`, `renderSpeciesLore` and `renderNpcList` now queue `bioStale()`, which drops the held character and redraws every mount once per tick (so the Inventory does not keep editing an old copy after a species is chosen). `pickSpecies` opens the species modal (`openSpeciesPicker`, kept); `previewAccent` is `applyAccentVars` on the page, as `applyTheme` does; `printSheet` saves and opens `charsheet.html?from=active`, as the old link did. `hostChanged(ch, 'text')` updates the topbar name.

## Judgement calls

- Settings' "Character Colours" on the Companion is hidden once Bio mounts (the code is kept). Bio's colour block uses colour inputs, not the Settings H/S/L sliders.
- The Companion's Bio display/edit toggle is gone: fields are always editable, as on the table. Its Export button (inside the old edit form) is hidden with it; Settings still has Export Save File.
- The species name is shown as stored, not title cased.
- Motivation and Trinket take a full row in the Details grid on both apps.
- `.lorepart` stays in `gaslight/styles/sheet.css`: the monster panel draws it too. The Companion already styles it.

## CSS

Bio's rules moved from `gaslight/styles/sheet.css` (`.biogrid`, `.biofield`, `.colpresets`, `.colpreset`, `.colrow`, `.bionotes`, `.npclist`, `.npcrow`, `.npcname`, `.npcloy`, `.npcnote`) to `styles/sheet/bio.css`, linked from both pages and precached. `.gainadd`, `.gaindel`, `.pstep`, `.loy-*` stay where they were (other panels use them); the Companion gets copies under `.c20-bio--touch`, the bands in its own token colours.

## Files

- New: `scripts/check20/sheet/sections/bio.js`, `scripts/check20/loyalty.js`, `styles/sheet/bio.css`, `gaslight/tests/s6-bio.test.mjs`.
- Changed: `gaslight/scripts/bio.js` (shim), `gaslight/scripts/npcs.js` (re-exports), `gaslight/scripts/party.js` (re-exports), `gaslight/scripts/sheethost.js` (`'text'`), `gaslight/scripts/sheet.js` (`initBio` with `pickSpecies`), `gaslight/scripts/features.js` (`openSpeciesDrill`), `scripts/check20/sheet/host.js`, `scripts/check20/bridge.js`, `scripts/check20/sheet/fields.js` (the VTT's bio and npcs evidence also reads the section; no regex changed), `gaslight/styles/sheet.css`, `gaslight/table.html`, `companion/active-sheet.html`, `companion/service-worker.js` (cache `arc20-v59`, three files precached), `scripts/active-sheet.js`, `gaslight/tests/s5-inventory.test.mjs` (cache check now "v58 or later").

## Verify

`npm run verify`: 132 modules link; 25 test files pass, 88 in s6-bio. Coverage still 0 gaps for both apps. `node --check scripts/active-sheet.js` passes.

## Check by hand

1. Table: open Bio. Name, Species, Details, Colours, Notes, Loyalty & NPCs, lore, Print sheet, then Your account (player mode). Spacing as before.
2. Table: type a Name in Bio; the caret stays; on leaving, the rail header, roster and Play's Character block show it.
3. Table: Change opens Features on the species drill; choosing one returns the new species to Bio.
4. Table: drag a colour picker, the rail previews; a preset saves; Reset.
5. Table: add a contact with loyalty +2 and a note; step it; edit its note; remove it.
6. Table: Print sheet opens the paper sheet filled.
7. Companion: the Bio tab shows the shared section, larger; the old display, edit form, Notes and NPC blocks are gone; Settings has no Character Colours.
8. Companion: type a Name; the topbar follows as you type; reload keeps it. Wealth saves.
9. Companion: Change opens the species modal; the choice shows in Bio, its lore appears, Size/Diet/Language fill in; the Inventory still edits correctly after.
10. Companion: colours preview while dragging and apply to the page; a preset saves.
11. Companion: contacts with the stepper; Print sheet opens the paper sheet.
12. Both open at once: a Bio edit on either shows on the other (S2).
13. Companion offline after one online load (cache `arc20-v59`): Bio still mounts.

## Known limits

- The table's rail redraws the whole panel on a non-text Bio change, as before.
- If the class data never loads, the Companion keeps the old Bio and Settings colours.
- The Companion's old Bio code (bindBio, the NPC form handlers, the Settings sliders) stays for S12.
