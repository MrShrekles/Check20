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

# Style pass, how the sheet looks (batch 9, 2026-11-11)

Read from the stylesheets, not from a browser. The section bodies (Inventory, Bio, Play, Features, Spells, Progression, Rules, pins) are drawn by the shared files in `styles/sheet/*.css`, which both apps load, so inside a section the two look alike by construction. What differs is the frame each app puts around a section.

## Side by side

| Part | VTT (Gaslight) | Companion | Status |
|---|---|---|---|
| Frame | Edge panel on the right of the map, glass background, 8px corners (`--radius-pointer`) | Full-screen panel per tab, `--surface-2` cards with 14px corners (`--radius-touch`) and a 2px accent line on top | Kept: pointer and touch corners are the tokens' rule, not drift |
| Section title | `h3` in the panel head: Playfair, 14px, bold, `--gold-bright` | `h2.section-title`: was the body font (Candara), 16px, the character's accent colour | Fixed the font: Companion titles now use `--font-head` (Playfair, now loaded). Colour and size listed below |
| Block heading inside a section | `.sblock > h4`: Playfair, 10px, uppercase, spaced, `--gold` | Shared `styles/sheet/*.css` headings | Alike where the shared files draw them |
| Block padding | 8px (`--space-2`, was 9 to 10px before batch 9) | 10px on `.section`, 12px on `.card` | Listed: touch targets want more room on a phone |
| Corners on small parts (chips, badges, dots) | `--radius-xs`, `--radius-sm`, `--radius-round` | Same names since batch 9 | Alike |
| Rows | 4 to 8px gaps from the `--space-*` scale | 10px gaps, 52px tall rows | Listed: thumb sizing |
| Status colours (danger, warn, ok, info) | `--danger`, `--warn`, `--ok`, `--info` | Same tokens, plus a set of hand-written reds (see B9-style.md, "Needs a ruling") | Partly alike |
| Character accent | Edge rail tinted by `--char-a1` | Accent line, borders and titles from `--accent` / `--accent2` | Listed: same colours, used in different places |
| Fonts | Candara body, Playfair heads | Candara body; Playfair heads now that the pages load it | Alike after batch 9 |
| Theme and text size | Shared keys `gaslight.theme`, `gaslight.textsize` | Same keys | Alike |

## Fixed in batch 9 (pure CSS)

- The Companion loads Playfair Display, so `--font-head` resolves to the same face in both apps (before, the phone fell back to Georgia).
- Companion section titles use `--font-head`, matching the table's panel titles.
- Both apps take corners from one scale (`--radius-xs` to `--radius-touch`, `--radius-round`).

## Left, not pure CSS or a design choice

- Section title colour: table gold, phone the character's accent. Pick one, or keep the accent as the phone's personal touch.
- Section title size: 14px on the table, 16px on the phone.
- Frame corners and padding: pointer versus touch sizes, on purpose.
- The structural differences in the table above this section (Spells as a sub-tab on the phone, Notes placement, Loyalty & NPCs phone only) are markup, not CSS.
