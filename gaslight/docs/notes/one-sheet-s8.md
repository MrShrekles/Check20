# One sheet, stage S8: Features mounted in both apps (2026-11-10)

The table's Features panel (Identity, the feature cards, Other Gains) and the Companion's Features > Class tab (Class & Path with its three selects, the species view, the step cards, Other Gains) are now one shared section, `scripts/check20/sheet/sections/features.js`, registered as `'features'`. Not run in a browser: see the check list at the end. Tests: `gaslight/tests/s8-features.test.mjs` (147 checks).

## The section

In this order: **Identity** (Species, Class, Path, Talent: four buttons, each opening the chooser), **Features** (the species' features, the class's own, then for the path and the talent a header with `n of m`, what has been taken with upgrades folded under the feature they upgrade, and the steps not taken shut in a "Not taken" drawer), **Other Gains** (add, remove, drag to reorder). Each feature card: its head opens it (Read more), a roll button when it names a check this sheet can roll, a damage button when it has dice and no check, Read this out to the table, and an editor for this character only (name, action, check, range, duration, damage, damage type, text, Hide the roll button, Put the written version back).

**The card chooser** is the user's decision "Card chooser on both": the table's read-before-you-pick drill-down, built once and used by both apps. Species goes lineage, then option, then species (an option that is the only one in its lineage is entered at once); class shows five cards; path and talent show the written entries of the class. Every card shows its text before you pick (the species' feature text, the class description, the path or talent description, a few lines, the full text on hover), a Back button climbs one level, and the crumb shows where you are. The phone gets the same markup in one column with larger targets; nothing is hidden by layout.

- Pure and exported for tests: `identityRows`, `speciesLevel`, `pickerView`, `pickerBack`, `pickItem`, `featureModel`, `featureRoll`, `featureDamage`, `featureNote`, `speciesFor`, `optionGridHtml`, `FEATURES_DATA`.
- Picker state (which picker, the species crumb, which editor, which cards are open) lives in the module, like `ui` in inventory.js, because the table draws the panel again on every change. `resetFeaturePicker()` closes the picker (the table's calls are unchanged), `resetFeaturesUi()` clears everything, `openSpeciesDrill()` opens the species drill from its start, `pickerOpen()` reports it.
- Data comes through `host.data` / `host.load` for `species`, `class-new`, `classes`. A file that will not load is said once ("Species and class data could not be loaded."), never retried in a loop.

## Shared rules moved (all in `scripts/check20/identity.js`, called by the section; the hosts only redraw and save)

- `chooseClass(ch, key)`: a different class clears the path, the talent and both step maps. The same class again edits nothing.
- `choosePath`, `chooseTalent`: set it, empty its step map, grant its opening step (step 0). The table used to grant that at render time only; it is now also done when chosen, so it is saved with the choice.
- `applySpecies(ch, s, prev)`: name, lineage, option, the feature and sub-feature; size, diet and language are filled when empty or when they were the previous species' own value.
- `giveStartingKit(ch, classes, key, { resolve, makeId })`, `kitOf`, `kitCategory`: the class's `equipment` from classes.json goes in the Pack through the shared `addStartingKit` (stacked, worn and wielded within slots and hands); an item already held by name is skipped; an item the catalogue already has loaded (`armor`, `weapons`, `items` through `host.data`) arrives with its stats, anything else as written (its stat line is read into fields by `addToPack`).
- `groupFamilies`, `featFamily`, `shortName`, `isUpgradeCard`, `firstLine`, `grantOpeningSteps`, `CLASS_KEYS`, `titleCase`.
- `scripts/check20/othergains.js`: `addOtherGain`, `removeOtherGain` (the table's Progression > Custom Gains keeps drawing its own block from `gaslight/scripts/othergains.js`, which now re-exports these).
- Mana and the class resource follow from the chosen text: the table's `reconcile` (through `changed`) and the Companion's `hostChanged` (`calcManaMax`, `recalcArmorBonuses`, `calcDerived`) already recalculate after every section edit.

## Gaps between the two apps, closed

- **Starting kit**: the phone added a class's kit when a class was chosen; the table did not (its creator adds the kit at creation only). Now both do, in the shared section: on any change to a different class, items the character does not already hold by name. The table's creator is untouched.
- **Species fields**: the phone overwrote size, diet and language with the species' values; the table only filled empty ones. One rule now: fill when empty, or when it matches the previous species' own value (a player's own words stay, and changing Human to Dwarf changes the size).
- **Upgrade grouping**: the table grouped by name alone, the phone by action "Upgrade" or a numeral, with an orphan standing alone. One rule: an upgrade is action "Upgrade" or "Base II"; it sits under the first non-upgrade card of its family; an upgrade whose base is not taken stands alone; a second non-upgrade card of a family is its own feature.
- **Species features**: read from the species entry (the table's way); when the data has no such species, the copy stored on the character is used (the phone's way), so neither app loses them.
- **Rolling**: both go through `host.roll`, `host.rollDice` and `host.say` with the table's spec (the check's total with Disadvantage from a condition, the damage a Dmg tag or the text names, swappable check in the tray). The phone's roll button on a non-passive feature that names no check and has no dice is gone (there is nothing to roll); a feature with dice and no check rolls them.
- **Other Gains**: the table's drag reorder on the phone too, with the buzz. The phone's gear-button editor is replaced by the always-visible add field.
- **Edits** (`featureOverrides`) were already one shared form (shape.js); the old pre-G0.3 phone fallback (`isLegacyOverride`) is not read by the section (the migration in the Companion still runs when the class data lands).

## Hosts

- Table (`gaslight/scripts/features.js`): now a shim like gear.js and bio.js, naming every export other modules import (`pathEntry`, `talentEntry`, `speciesEntry`, `stepsOf`, `classFeaturesOf`, `pathsFor`, `talentsFor`, `CLASS_KEYS`, `optionGrid`, `speciesDrill`, `applySpecies`, `openSpeciesDrill`, `resetFeaturePicker`, `ensureFeatureData`, `initFeatures`, `renderFeaturesPanel`). It keeps `setClassSources` (where the rules read the class text), `optionGrid` and `speciesDrill` for character creation (now built from the shared `optionGridHtml` and `speciesLevel`, so the creator's cards show their text too) and `renderFeaturesPanel`, which mounts the section with the table's host. `initFeatures(changed, makeHost)` takes the host factory from sheet.js (`c => tableHost(c, changed)`), so features.js does not import the host and make an import loop. `grantOpeningSteps` moved to identity.js; `character.js` re-exports it.
- Companion (`scripts/active-sheet.js`): `mountFeaturesPanel()` mounts at the top of Features > Class once the class data is in; the old Class & Path (its selects and editor), the species view and Other Gains are hidden, not removed (S12). The species modal is no longer reachable. `pickSpecies` (Bio's Change) is `showSpeciesDrill()`: the Features panel, the Class tab, the species drill open, scrolled into view. Leaving the tab or the panel closes an open chooser (`closeFeaturePicker`), as the table does when its sub-tab changes. Features > Resources was already in Play (S7) and is not part of this.
- Bridge: `window.Check20Sheet.features` is the section module, for the page to reach `openSpeciesDrill`, `resetFeaturePicker`, `pickerOpen`.
- `host.js`: no new member; `pickSpecies` documented as taking the player to the shared chooser.

## CSS

`styles/sheet/features.css`, linked from both pages and precached: on the table the root passes through (`display: contents`) and the existing rules in `gaslight/styles/sheet.css` apply; the option text (`.picktext`) and the crumb are new for both; the Companion gets touch copies of everything under `.c20-feat--touch` (one column, 48 px rows, 52 px option cards, 40 px round buttons, a 44 px gain row).

## Files

- New: `scripts/check20/sheet/sections/features.js`, `scripts/check20/identity.js`, `scripts/check20/othergains.js`, `styles/sheet/features.css`, `gaslight/tests/s8-features.test.mjs`.
- Changed: `gaslight/scripts/features.js` (shim), `othergains.js`, `character.js`, `sheet.js`; `scripts/check20/bridge.js`, `sheet/host.js` (comment), `sheet/fields.js` (Features and Bio evidence also read the section, identity.js and othergains.js); `gaslight/table.html`, `companion/active-sheet.html`, `companion/service-worker.js` (cache `arc20-v63`, four files precached), `scripts/active-sheet.js`.
- Older tests changed on purpose: `s4-seam.test.mjs` (it asserted that no section was registered; importing the table's features.js now registers one, so it notes what is there and checks its fake against that); `s6-bio.test.mjs` (Bio's Change is now the shared species drill, not the old modal).

## Verify

`npm run verify`: 139 modules link; 28 test files pass. Coverage 0 gaps both apps. `node --check scripts/active-sheet.js` passes.

## Check by hand

1. Table: Features tab: Identity (four buttons), Features, Other Gains; spacing as before.
2. Table: click Species: lineages with counts; click one; options (a lineage with one option skips this); species cards each show their feature text; Back climbs a level; pick one: size, language, diet fill if they were empty.
3. Table: Class: five cards with their text; pick one on a new character: the Pack gets the class kit and a toast says so; Armor and Mana follow. Pick the same class: nothing changes. Pick another: Path and Talent clear.
4. Table: Path and Talent: cards show their text and step counts; pick a path: its first step shows as taken.
5. Table: a taken feature: Read more opens it and its upgrades (Bloodletting with Bloodmark); the roll button opens the tray on the right check; a dice-only feature has a damage button; the arrow reads it out to the table with its upgrades.
6. Table: the pencil: edit a name and text, the card says Edited; Hide the roll button; Put the written version back.
7. Table: Other Gains: add, press Enter to add, remove, drag to reorder.
8. Table: Bio > Change goes to Features with the species drill open.
9. Companion: Features > Class shows the shared section; the old Class & Path, species block and Other Gains are gone from view; Resources is not there (it is in Play).
10. Companion: tap Species: the same drill, one column, large cards that show their text; pick one; Bio shows it; Size, Language, Diet filled.
11. Companion: choose a class for a new character: kit in Inventory (worn and wielded), Mana and class resource right in Play.
12. Companion: Bio > Change takes you to Features > Class with the species drill open; leaving the tab and coming back shows Identity again.
13. Companion: roll a feature (tray), a damage-only feature (chat card), Read this out (note card in chat), edit a feature, add and drag an Other Gain.
14. Both open at once: choosing a class, path or species on either shows on the other (S2); a feature edit made on one shows on the other.
15. Companion offline after one online load (cache `arc20-v63`): Features still mounts.

## Known limits

- The table's rail still redraws the whole panel on every edit; UI-only moves (opening the chooser, Read more, the editor) redraw just the section.
- The "Not taken" drawer closes again when the section redraws.
- If the class data never loads, the Companion keeps its old Class & Path and Other Gains.
- The phone's old Features code (renderSpeciesView, renderClassView, renderStepCard, renderOtherGains, the class, path and talent selects, the species modal, openFeatureTray) stays for S12.
- Progression's Other Gains list on the phone (the same array under the name Custom Gains) is S9's.
- `gaslight/docs/notes/sheet-parity.md` still describes the two grouping rules as separate; it is now one (`groupFamilies`).
