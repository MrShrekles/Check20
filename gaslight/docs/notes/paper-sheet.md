# The printable sheet

`charsheet.html` is now a thin page. The sheet is drawn by `scripts/check20/sheet/paper.js` from the shared snapshot (`sheetSnapshot(ch, { full: true, data })` in `scripts/check20/sheetview.js`), so totals, features, the Equipped and Pack split and the labels are the apps' own.

## Page by page

Each group starts a new printed page. Filled and Blank are the same pages; Blank leaves the values empty.

1. **Play and Features** (one side). Name and identity line. Play: the ten checks (Total, Bonus; Total includes step grants, capped at 15, the same as `checkTotal`), Health (Wounds, Armor, Mana, the class resource under its own label, each "current of max"; then Movement and Low Light in feet, each with its bonus box), Conditions (a box for every condition in `conditions.json`, ticked when held, with a small rounds box beside it), Recovery (Press On boxes and one line on what it gives, Long Rest box and its line, Recover Mana tally of six, Stance held and the cap). Features: species, class, path and talent cards with their text, with any edits the character made; Resources (custom, current and max); Other Gains. If the Features would not fit under Play (an estimate, `featuresMm` in `paper.js`), they run onto a third page after the two sides, at the same text size, with the name at the top (ruled P3).
2. **Inventory and Bio** (the other side). Hands (default 2 on Blank), Bulk (carried of the limit) and Bags (the biggest bag of each type, what it adds), Equipped (Weapons: name, check, damage, range, properties, origin; Armor; Shield; Fashion), Pack (name, count, notes, origin, narrow From column for gifts). Origin is the inventory's own rule (`originText`, `scripts/check20/sheet/origins.js`): Pure and nothing are left blank. Bio: Name, Species, Size, Age, Diet, Language, Motivation, Trinket, Wealth, Notes.
3. **Spells** (optional). Fav, name, origin, cost (Mana, a range when intents differ), check (the class text's casting check, else Spirit), a one line effect. The favourites are what a character carries, so a filled sheet lists those; Blank has twelve empty rows.
4. **Progression** (optional). Experience (total, spent, available), Path steps and Talent steps (taken box, step, action, the +1 it gave), Custom Gains.
5. **Loyalty & NPCs** (optional, off by default). Party (name, loyalty boxes). Contacts: name, kind, loyalty (-5 to +5), location, origin, notes.
6. **Rules reference** (three optional pages): Conditions, Damage tables, Actions. Read at load from `data/conditions.json`, `data/damage.json` and the Companion's `REF_ACTIONS` (`scripts/chat-cards.js`, the glossary's action entries if that did not load). A "Pages to include" tick list on screen leaves any page out of the print.

Blank only: each worked-out box prints its formula in small print (Wounds, Mana, Movement, Low Light, Bulk and the Hefty limit), from `scripts/check20/ruleformulas.js`, which reads the rules' own constants in `rules.js` and `character.js`. A Filled sheet holds none. The Press On and Long Rest lines come from `pressOnLine()` and `longRestLine()` in `scripts/check20/recovery.js`; Blank prints the rule as written.

Not on paper: chat, journal, anything about rooms, species lore (reading, not play; it stays in the Codex). Level and Specialization appear nowhere.

Print: `@page` margin 10 mm and no fixed paper size, so A4 and Letter both work. Black ink on white regardless of theme; site header, footer and the picker are hidden. Rows, cards and sections do not split across pages. Accents (theme a1, a2) tint headings in a color print; "Print in black and white" turns that off.

## How a character reaches the page

All local to this device (same origin as the Companion):

- `arc-active-sheet`: the Companion's open character (the Companion's Print sheet link uses `charsheet.html?from=active`).
- `arc-saves` (index) and `arc-save-<id>`: the Companion's saved slots (`?save=<id>`).
- `arc-print-handoff`: a copy the table leaves when its Bio "Print sheet" button is pressed (`?from=handoff`). The table keeps no character in localStorage, so a handoff key was the simpler way.
- `check20Character`: the old sheet's own autosave, offered for conversion.
- `arc-active-save-id` names the active slot; the page does not need it.

A character held only in the cloud is not read directly (that needs sign-in code on this page). Once an app has opened it, it is in one of the places above.

The picker lists those, "Blank sheet", and "Import old sheet..." (a downloaded `.json`).

## Removed

`scripts/charsheet.js`, `scripts/char_class.js`, `scripts/char_save.js`, and everything hand written in the old page (its tables, conditions list, action types). Nothing else referenced them; the header still links `charsheet.html`.

## Old sheet import

`scripts/check20/sheet/oldsheet.js`, `fromOldSheet(old)`. Carries name, species and option, class, path, talent, the ten checks (mod = old Total minus old Bonus, so the new total equals the old Total), wounds, armor, Mana, class resource, conditions, Press On ticks, weapons, armor, items and Additional equipment, wealth, bio fields, session notes (as Notes) and NPC rows (loyalty 0, faction joined to notes). Drops Level, Specialization, derived Move and Low Light, the old feature detail text and the Ally/Neutral marks. The old weapon table's field names do not match its headings, so `-dmg` is read as Check and `-type` as Damage.

"Save to this device" is built for converted old sheets: it adds `arc-save-<id>` and an `arc-saves` entry and leaves the open character alone.

## Check by hand

1. Open `charsheet.html` with no Companion character stored: it opens on Blank. Print preview at A4: Play and Features on page 1, Inventory and Bio on page 2 (two sides, no third), no site header or footer, nothing cut mid row, and every formula legible in black and white. Then Letter, a shorter page: Blank's Inventory and Bio side runs about 15 mm onto a third page (it did before S22 as well); note what spills.
2. In the Companion, Bio, press Print sheet: the open character appears, totals match the Companion's checks, XP spent matches the Progression tab. Also check against the Companion: Movement and Low Light (with a Tank in armor, no penalty), Stance held and cap, rounds on a condition, Bulk and bags, an item's origin, and a contact's kind, location and origin (tick Loyalty & NPCs).
3. In the table, Bio, press Print sheet: the table's character opens (the handoff).
4. Tick "Print in black and white" and preview: headings go black. Untick: headings take the character's accent colors.
5. Untick Spells, Progression and the three reference pages: the preview shrinks to the core pages. A character with a few features is two pages; one with a path and talent taken to the end gets Features on a third page (same text size, name on top). Tick Loyalty & NPCs: one more page.
5b. Blank next to Filled: Blank shows the formulas, Filled shows none. Change a number in `scripts/check20/rules.js` (say BASE_FEET) and reload Blank: the print follows.
6. Choose Import old sheet and pick a file saved by the old page: the sheet fills, the status says Level and Specialization are left behind; press Save to this device and find it on the Companion's home page.
7. Edit a condition in `data/conditions.json`, reload: the Conditions reference page and the tick list follow.
8. Give an item a name containing `<b>`: it prints as text.

## Findings

- `sheetSnapshot`'s check `total` once left out step grants, so the Narrator's view could read lower than the apps. Fixed (S1): it is `checkTotal(ch, key)`, the same shared rule the apps and the paper use, and `gaslight/tests/sheetview.test.mjs` holds it (grants, armor bonus and the cap).
- Paper has no field for check Specialization or Level on purpose. The apps' sheets have things paper lacks: dice, drag ordering, token color, journal, the room's party.
