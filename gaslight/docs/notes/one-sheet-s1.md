# One sheet, stage S1: the gap list closed (2026-11-10)

The field register's coverage now reports 0 gaps on both apps (VTT 80 of 80, Companion 79 of 79), and `tests/s1-gaps.test.mjs` fails if either gets one back. Not run in a browser: see the check list at the end.

## What each gap became

### VTT

- **Press On and Long Rest descriptions.** Two text areas in the Recovery block's settings drawer (the cog), saved to `recovery.poDesc` / `recovery.lrDesc`, the fields the Companion already edits and the shape already carried. When set, the text shows under the row; either way it is the Use and Rest buttons' tooltip. Left empty, the placeholder is the Companion's default wording. (`recovery.js`, `.recdesclbl` in `sheet.css`)
- **Other Gains / Custom Gains.** One list, `progression.otherGains` (plain strings), shown in two places as on the phone: "Other Gains" at the foot of Features and "Custom Gains" at the foot of Progression (also when no path is chosen yet). Add, remove, drag to reorder. New module `othergains.js`; `addOtherGain` and `removeOtherGain` are pure and tested. Capped at 160 characters, the room copy's limit.
- **Loyalty & NPCs.** The character's own contacts, `ch.npcs = [{ name, loyalty, notes }]`, the Companion's shape. Shown in Bio, after Notes. Steppers clamp -5 to +5; the bands and colours are party.js's, so a contact reads the same as a party loyalty track. New module `npcs.js` (`addNpc`, `shiftNpc` pure and tested). The party's shared loyalty list on the Party panel is a different list and is unchanged.
- **An item's move bonus.** The gear editor gains "Move bonus (ft)" and "Low Light bonus (ft)", stored as numbers in `moveMod` / `lowlightMod`, the names the Companion and the shared `movement()` / `lowLight()` already read. The row's meta line says "move +5 ft" when set. Which items count is unchanged and shared (`activeGear`): kit always, equippable gear only when equipped.
- **Accent colours** were a false gap: the register's regex looked for `theme.a1`, and bio.js writes `ch.theme = { a1, a2 }`. The regex now accepts both.

### Companion

- **Movement and Low Light** were a false gap too: `calcDerived()` already shows both under Health, through the shared `movementFrom` / `lowLightFrom`. The regex now accepts those names. Not changed: the phone sums item bonuses itself rather than calling the shared `movement(ch)`, because its state is not the one shape; S7 (Play) folds this in.
- **Heal.** The Take Damage row is now "Damage or Heal": one amount, two buttons. Heal uses the shared `healTo` (capped at the maximum), takes Injured off above 0, and posts a "Healed N" card to chat.
- **Condition durations.** The pure duration rules moved from `gaslight/scripts/order.js` to `scripts/check20/durations.js` (order.js re-exports them, so its callers did not change), and the bridge exposes `setDuration`, `dropDuration`, `roundsLeft`, `tickDurations`, `expiryLine`. `pruneDurations` stays shape.js's on the bridge (same rule; named imports avoid the clash). Under the condition chips, each active condition has a rounds stepper and an "Ends" box (take it off when the rounds run out, rather than only saying so). The pill bar shows "Bleeding · 3r". Rounds live on `char.condRounds` / `char.condClears`, which the shape and `copyVitals` already carry, so a duration set on either app reaches the other.
  - The phone does **not** count down on its own. The VTT counts with the turn order, and the two counting would take two rounds per round. A "Round passed" button counts everything down by one, for a game with no table; an expiry posts a card to the phone's chat.
- **Wealth.** A number field beside Language in the Bio edit form, and a Wealth tile in the read-only Bio grid. `state.char.wealth` was already saved and carried; it had no input.
- **Species lore.** A read-only "Species" section after Notes, the Physical, Environment, Culture and Lore parts as collapsible rows. Which parts and in what order is the new shared `speciesLoreParts(sp)` in `scripts/check20/featurelist.js`, and the VTT's Bio now uses it too. It loads species.json on first need (the picker's loader).

### Both

- **The Narrator view's check totals.** `sheetSnapshot()` (the read-only copy each app publishes to the room) summed mod + bonus + armor and left out step grants, so the Narrator saw a lower number than the player rolled. It now uses the shared `checkTotal()`, and each check also carries `gain`. The paper path already did this.
- **Armor, never Armour.** Every whole-word "armour"/"Armour" in tracked UI text, labels, comments, tests' descriptions, the paper sheet, docs and data prose is now "armor"/"Armor" (139 places, one script, reviewed line by line). Kept, as code identifiers: `throughArmour`, `armourOf`, `ARMOUR_CATS`, the `'armour'` slot and kind value (`gearKind`, `slotOf`, the `.kind-armour` CSS class, the paper model's `inventory.armour` key), and render.js's local `armour` variable. Old saves with category `'armour'` still read as armor.

## Files

New: `gaslight/scripts/othergains.js`, `gaslight/scripts/npcs.js`, `scripts/check20/durations.js`, `gaslight/tests/s1-gaps.test.mjs`, this note.
Changed for the gaps: `gaslight/scripts/{recovery,progression,features,bio,gear,order}.js`, `gaslight/styles/sheet.css`, `scripts/active-sheet.js`, `companion/active-sheet.html`, `companion/styles/active-sheet.css`, `scripts/check20/{bridge,featurelist,sheetview}.js`, `scripts/check20/sheet/fields.js` (evidence fixes and a per-field `FILES` override, used for Loyalty & NPCs living in the VTT's Bio).
Companion cache: `arc20-v54`, `durations.js` added to PRECACHE.

`npm run verify`: 114 modules link; 20 test files pass (s1-gaps 36 assertions, sheet-fields 1130). `node --check scripts/active-sheet.js` passes.

## Check by hand

VTT (table.html, a character open on the rail):
1. Play > Recovery cog: type a Press On description, click away. It shows under Press On and as the Use tooltip. Clear it: the row goes back to no text.
2. Features: "Other Gains" at the bottom. Add two, drag one above the other, remove one. Progression: "Custom Gains" shows the same list.
3. Bio: Loyalty & NPCs. Add a contact, step it to +5 (the + button goes dead), write a note, reload: all kept.
4. Inventory: open an item's editor, set Move bonus 10 on a pair of boots (Fashion), equip: Movement on Play goes up 10. Unequip: back down. The row says "move +10 ft".
5. Look for any "Armour" left on screen: gear editor labels, category optgroup, Add gear tabs, token hover plate, damage toasts.

Companion (phone):
6. Health: type 3, Heal. Wounds go up by 3, never past the maximum; at full it says so. With Injured on and 0 Wounds, Heal 1 takes Injured off.
7. Conditions: turn on Bleeding. A "Rounds left" row appears; + twice reads "2 rounds"; tick Ends; "Round passed" twice: Bleeding goes off and a card says so. The pill bar shows "· 2r" while it runs.
8. Two devices: set 3 rounds on Prone at the table (token card picker), see "3 rounds" on the phone after the vitals sync; set it on the phone, see it at the table.
9. Bio: Edit, set Wealth 25, Save: the tile shows 25. Reload: kept. Open the table: Bio > Wealth is 25.
10. Bio: with a species chosen, a section named for it shows the lore parts. Change species: the section follows.
11. After the service worker update (v54), offline reload still works (durations.js precached).

Narrator:
12. Open a player's sheet from the table or narrator.html for a character with a step granting +1 Agility: Agility shows the same total as on the player's own sheet.

## Not done, on purpose

- The phone still computes item move and Low Light bonuses with its own sum (same rule as `activeGear`), until Play is shared in S7.
- The phone has no per-condition duration from a picker at the moment the condition is turned on; it is the stepper under the chips.
- The Companion's `renderOtherGains` still writes gain text unescaped into HTML (it was so before; a player's own text on their own phone). Worth fixing when Progression is shared (S9).
