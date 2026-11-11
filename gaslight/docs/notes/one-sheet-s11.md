# One sheet, stage S11: the quick bar, the table only (2026-11-10)

A bar along the bottom of the table's stage for the character whose sheet is set: a **Sheet** button, then the player's **pins**. Pin from the pin button on any row of the sheet or the Rules tab; press a pin to do what its row does; drag to move; the cross unpins. Pins are kept on the character (`ch.pins`), so they follow it. The Companion keeps them and shows no bar and no pin buttons (ruled 2026-11-09). Not run in a browser: see the check list at the end. Tests: `gaslight/tests/s11-quickbar.test.mjs` (74 checks).

## Decisions taken on best judgement

- **The sheet opens from the bar.** The rail (its tab column too) now shows only while a section is open. The Sheet button opens the section the sheet was last on (Checks the first time) and shuts it again; so does clicking the open tab or Esc. Setting a character (roster, token card) still opens its sheet as before. The roadmap said the full sheet "opens from one button on the bar instead of living in the rail"; this is that, kept small.
- **What can be pinned**: a check, an item (a wielded weapon attacks; anything else is read out), a spell at one tier (a spell is four spells under one name, so the pin is the tier), a feature (rolls its check, else its dice, else is read out), a damage table, a condition (pressing it puts it on or takes it off; the pin shows when it is held), a glossary rule and an action (read out). Stances do not exist yet (batch 11); they can be a ninth kind.
- **At most 24 pins.** A pin whose thing has gone (an item given away, a path changed) says "no longer on this sheet" and does nothing; unpin it with its cross.
- The bar sits bottom left, stopping short of the active character chip, and moves aside for the sheet's panel as the chip does. It wears the character's colour.

## Code

- `scripts/check20/pins.js` (pure): `makePin`, `pinsOf`, `isPinned`, `togglePin` ('added', 'removed', 'full'), `removePinAt`, `movePin`, `spellPin`/`spellPinParts`, `itemPin`/`itemForPin`, `MAX_PINS`, `PIN_KINDS`, `PIN_TAG`. A pin is `{ kind, id, label }`.
- `scripts/check20/sheet/pinbtn.js`: `qpin(ch, pin)`, the button every section draws, and `pinFromButton`.
- `scripts/check20/sheet/mount.js`: a host with a `pin` member gets `c20-pins` on the mount and its pin clicks are taken there (capture phase), before the section's own listeners. `pin` is a new optional host member (`host.js`).
- Sections draw the button on: Play's checks, Inventory's rows, Spells' tiers, Features' cards, and Rules' tables, conditions, glossary cards and actions.
- `scripts/check20/sheet/quickbar.js`: `usePin(host, pin)` (what a pin does, through the host, loading the data it needs first), `barModel(ch)`, `allFeatureCards`. Spells' cast is exported as `castSpell(host, sp, eff)` so the bar and the section cast the same way.
- Table: `gaslight/scripts/quickbar.js` draws the bar (redrawn with the rail). `sheethost.js` gives every table host `pin` (toggle, toast, save through the rail's funnel). `sheet.js`: `toggleSheet`, `sheetIsOpen`, `sheetChanged`, the rail shown only with a section open, `lastSection`. `rulespane.js`: the Rules tab's host shows and changes the set character's pins (`initRulesPane({ activeCharacter, changed })` from main.js, redrawn with the rail).
- Pins ride through `shape.js` and the live sync (`charmerge.js`, one unit) untouched; the tests check both.
- CSS: `styles/sheet/pins.css` (pin buttons hidden unless `.c20-pins`; the bar), linked from both pages and precached (cache `arc20-v66`); the bar's accent border is in `gaslight/styles/stage.css`.

## Verify

`npm run verify`: 148 modules link; 31 test files pass. `node --check scripts/active-sheet.js` passes.

## Check by hand

1. Table: set a character: the bar shows at the bottom with Sheet and a hint; the rail is open on Checks. Press Sheet: the rail and its tabs go; press again: back on the same section.
2. Pin buttons show on checks, gear rows, spell tiers, feature cards, and in the Rules tab; a pinned one is filled. Pin one of each.
3. Press each pin: a check opens the tray; a weapon attacks; a spell tier casts and takes Mana; a feature rolls or is read out; a table rolls into chat; a condition goes on (the pin is outlined) and off; a rule and an action are read out.
4. Drag a pin to a new place; reload: the order stays. Unpin with the cross.
5. With no character set, pressing a pin button in Rules says to set a character first.
6. Give a pinned item away: its pin says it is no longer on the sheet.
7. Companion: no pin buttons anywhere, no bar; a character pinned at the table keeps its pins after an edit on the phone (open the table again).
8. The Narrator's own sheet window for a player shows no pin buttons.

## Known limits

- The bar has no keyboard shortcuts (1 to 9) yet.
- Drag uses the browser's drag and drop (pointer only, as the table is).
- On a narrow window the bar and the chip can crowd; the bar scrolls sideways.
