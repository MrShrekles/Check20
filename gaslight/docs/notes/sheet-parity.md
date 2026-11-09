# Sheet parity pass (2026-11-09)

## What changed

- gaslight/scripts/sheet.js, gaslight/table.html: edge tab "Features & Gear" is now "Features & Inventory" (title, aria-label, SECTION_NAMES). No tests or hotkey text repeated the string.
- companion/active-sheet.html: Features sub-tab "Equipment" is now "Inventory"; nav tooltip "Features & Equipment" is now "Features & Inventory"; the Bio tab's section heading "Character" is now "Bio"; the Level input is removed from the Bio edit form.
- scripts/active-sheet.js: Bio save no longer reads char-level (it would have reset a stored level to 1) and Bio load no longer sets it. A stored `level` still loads and saves untouched, and is still used by the top bar and room sync.
- scripts/create-char.js, companion/create-char.html: no visible Level field exists (only `level: 1` in the saved object); nothing to remove.
- scripts/check20/featurelist.js (new): `classFeatureList(classKey, features)` and `speciesFeatureList(species)`, pure. Exported through bridge.js, added to companion/service-worker.js PRECACHE, cache bumped to arc20-v50.
- gaslight/scripts/features.js: Features tab now lists species, then the class's own features (new), then Path and Talent, using the existing feature card and per-field overrides (key `class:<class>:<feature>`). Species cards now come from the shared function.
- scripts/active-sheet.js renderClassView: class cards come from `classFeatureList`.
- gaslight/tests/featurelist.test.mjs (new, 10 checks).

## Shared or two copies

Class features: shared (one function, both apps). Species features: the table now uses the shared function from the species entry; the phone's renderSpeciesView still reads the species feature stored on the character (`speciesFeature`), so that is two sources, same keys. Path and talent grouping (upgrade families, Not taken list) remains separate code in each app.

## Sections and fields after the change

| Companion (phone) | VTT (Gaslight) |
|---|---|
| Play: Checks, Health, Recovery, Conditions | Checks |
| Features > Class: Resources, Class & Path, Other Gains | Features & Inventory > Features: Identity, Features (species, class, path, talent) |
| Features > Inventory: Equipped, Pack | Features & Inventory > Inventory |
| Features > Spells | Spells |
| Progression: Experience, Path, Talent, Custom Gains | Progression |
| Bio: Name, Species, Size, Age, Diet, Language, Motivation, Trinket | Bio > Details: Age, Size, Diet, Language, Motivation, Trinket, Wealth |
| Notes (own section, Play panel) | Bio > Notes |
| Loyalty & NPCs | none |
| Rules | Rules |
| Chat, Party (Cast, Handouts, Party Inventory) | Table chat, roster, handouts elsewhere on the table |
| Species lore: none | Bio > species lore (read only) |

## Remaining differences

- Companion Features sub-tab "Class" versus VTT inner tab "Features" (same content area, different word; left, since "Class" is not wrong for the phone's Class & Path content).
- Companion Pack/Equipped headings versus VTT Inventory (not checked inside the VTT gear panel).
- Companion "Spells" is a Features sub-tab, VTT "Spells" is its own section.
- Companion "Notes" is its own heading, VTT keeps it under Bio.
- Wealth: VTT edits it in Bio; the phone has the value in state but no Bio field (shown elsewhere in the phone, not verified). Name and Species are edited in the phone's Bio but in the VTT's Features Identity block.
- Loyalty & NPCs, species lore: one side only. Not added, not in the shared shape as simple fields.
- Phone "Custom Gains", "Other Gains", "Resources": no VTT equivalent label.

## Check by hand

1. Table: open a character with a class and open Features & Inventory. Species, class features, then path and talent cards appear.
2. Phone: edit a class feature's text, open the same character at the table; the table card shows the edit and a Reset.
3. Phone: Features panel, second tab reads "Inventory"; the Bio tab heading reads "Bio" and has no Level box.
4. Phone: save a character with level 3 through Bio; the top bar still shows level 3.
5. Phone: reload once after the update so the service worker cache arc20-v50 picks up featurelist.js; class view still draws offline.
6. Table: hover the edge tab; it reads "Features & Inventory".
