# One sheet, stage S3: one armor and bulk rule (2026-11-10)

The table and the Companion each had their own armor recalculation (`recalcEquipment` in gaslight/scripts/character.js, `recalcArmorBonuses` in scripts/active-sheet.js), and they disagreed. Now both call one function, `recalcGear(ch)` in scripts/check20/character.js. Bulk and the movement penalty on armor moved to shared code at the same time. Not run in a browser: see the check list at the end.

## The rule: scripts/check20/character.js

- `isArmor(it)`: category `armor` or `shield`. Shields count, as the table always did; the phone used to ignore them.
- `armorRating(it)`: `armor`, else `armorRating` (the phone's name for it), else "N Armor" at the start of the notes. The phone still fills a missing `armorRating` from its loaded armor catalogue by name (`fillArmorRatings`), once; that is data, not arithmetic.
- `parseCheckMods(text)`: "Stealth +1, Agility-2" by check. Every mention counts and they add up, so an item with `checkBonus: "Stealth +1"` and `checkPenalty: "Stealth -2"` gives -1 (the old table parser read only the first mention of each check; the phone's overwrote). Words that are not a check, like "Magic -1", are ignored, as before.
- `recalcGear(ch)`: zeroes every `armorBonus`, then for each item `activeGear` counts (worn, or slotless kit): armor and shields add their rating; `checkBonus` / `checkPenalty` from any item, and free-text `notes` from armor and shields only, move checks.
- The armor maximum is now always **worn armor and shields + `res.armor.bonus`**, on both apps. `res.armor.bonus` is extra armor set by hand (natural armor, a spell, a Narrator's NPC). It is a normal synced unit (`res/armor/bonus`); the maximum stays derived and unsynced.
- Migration, once, like the class resource's `baseMax`: a character with no finite `res.armor.bonus` gets the old hand-set maximum as its bonus if it owns no armor or shield (worn or not) and its maximum was above 0, otherwise 0. So a Narrator's NPC with 7 armor and nothing in its gear keeps 7.
- A blank pool (0 of 0) fills to the new maximum; otherwise current is clamped to it. The maximum never goes below 0.
- `phoneGearView(state)`: the phone's state in the table's shape, with `checks` mapped onto the phone's own check objects and `res.armor` the phone's own pool, so `recalcGear` writes in place. The test runs the same gear through both paths and gets the same bonuses and pool.
- `bulkStatus(ch, strTotal?)`: moved from the table. Carried is `bulk x qtyOf(item)` over all equipment, worn or packed; the limit is the Strength check total; over and exhausted (over twice) as before. The phone passes its own Strength total, since its checks are not in the table's shape.
- `equipMoveBonus(ch)` / `equipLowlightBonus(ch)`: what worn gear adds. Movement now counts armor's `movePenalty` (the catalogue's "", -5, -10, -20; a string reads) the same way as `moveMod`, only when worn. `movement()` and the phone's `calcDerived()` both use these sums, so the phone no longer adds them up itself.

## The table

- `recalcEquipment` is a one-line call to `recalcGear`; `parseCheckMods`, `isArmor`, `bulkStatus` (and the new helpers) are re-exported, so gear.js and the tests import them as before. `reconcile` no longer clamps armor itself.
- `makeCharacter` starts `res.armor` with `bonus: 0`.
- The Armor tile's maximum is now shown, not typed; next to the label is an "extra" number box that edits `res.armor.bonus` (hover text: extra armor on top of what is worn).
- Catalogue armor already carried `movePenalty` (gear.js copies the whole catalogue row through `addToPack`).

## The Companion

- `recalcArmorBonuses()` keeps its name and side effects and does the arithmetic through `C20().recalcGear(C20().phoneGearView(state))`. `parseArmorMods` and `armorRatingFor` are gone.
- Health gear editor: an "Armor Bonus" box under Wound Bonus, saved to `state.resources.armor.bonus` (synced as `res.armor.bonus` by shape.js, which copies the whole armor object).
- Equipment tab: a bulk line above Equipped and Pack ("Bulk 9 / 3", with the same Pinned / Exhaustion warnings as the table), redrawn with the inventory and on every `syncUI`.
- The item viewer shows bulk per item and for the stack when there is more than one, and the rating through the shared `armorRating`.
- The add-equipment drawer remembers the catalogue weapon or armor picked from search, so the new row carries its `bulk` and armor's `movePenalty`; armor's notes now take both `checkBonus` and `checkPenalty`.
- Deleting or taking any item re-runs the armor pass (it used to run only for category `armor`, so a scarf's check bonus or a shield lingered).
- Transfers (`transferPayload` / `entryFromPayload`) carry `movePenalty`, and phone rows from a transfer now keep `bulk`.
- Service worker cache bumped to `arc20-v56`.

## Open question

- "Magic -1" and similar in armor text is not a check name and is ignored on both apps. Does "Magic" mean the spellcasting check? If so, it needs a rule (probably: the character's `castingCheck`); none was invented here. **Answered 2026-11-10:** yes, "Magic" means the spellcasting check (default Spirit; each mage path names its own). Built in S9.

## Known limits

- The party pile's per-item bulk (`renderPlayerLoot`) still reads `item.amount`: that is the pile entry's own field (the wire payload), not a sheet row, so `qtyOf` would read it wrong. Left as is.
- Phone rows added before this stage, or typed in by hand, mostly have no `bulk`, so the phone's bulk line can read lower than the table's for the same character until bulk is set. Rows from the table, the catalogue drawer or a transfer carry it.
- Armor picked in the phone drawer is saved as category `armor` even when the catalogue says `shield`; it counts the same either way now.
- Migration runs separately on each app. A player whose table copy had a hand-set maximum with no armor (only possible before S2 stopped syncing maxima) can migrate to a bonus at the table and 0 on the phone; whichever side writes the bonus later wins through the normal sync.
- Two mentions of the same check on one item now add up. An item that repeats its `checkBonus` word for word in its notes would count twice; no catalogue row does this.

## Files

New: `gaslight/tests/s3-armor.test.mjs` (57 assertions), this note.
Changed: `scripts/check20/character.js` (the rule), `scripts/check20/inventory.js` (movePenalty, bulk on transfers), `scripts/check20/charmerge.js` (comment), `scripts/check20/sheet/fields.js` (Armor Bonus and Bulk Carried rows), `gaslight/scripts/character.js`, `gaslight/scripts/sheet.js`, `gaslight/styles/sheet.css`, `gaslight/tests/sheet-fields.test.mjs` (fixture carries an armor bonus), `scripts/active-sheet.js`, `companion/active-sheet.html`, `companion/styles/active-sheet.css`, `companion/service-worker.js`.

No existing assertion pinned the old behaviour (no test held a hand-set armor maximum for a character with no armor), so none was changed beyond the fixture.

`npm run verify`: modules link; 22 test files pass. `node --check scripts/active-sheet.js` passes.

## Check by hand

1. Table: a character with Light Armor (5) and a Light Shield (3), both equipped. Armor maximum reads 8. Unequip the shield: 5.
2. Phone, same character: equip the shield. Armor maximum reads 8 (it used to stay 5).
3. Table: type 2 in the Armor tile's "extra" box. Maximum reads 10. Within a couple of seconds the phone's maximum reads 10 too, and its Health gear editor shows Armor Bonus 2.
4. Phone: set Armor Bonus to 0 and Save. Both apps read 8.
5. Table: open a Narrator NPC that had a hand-typed armor maximum and no armor in its gear. It still shows that maximum, and the "extra" box shows the same number.
6. Equip Heavy Armor (Stealth penalty) on either app. Stealth's armor bonus is the same on both; the check total in the quick checks matches the table's.
7. Heavy Armor (movePenalty -10 in the catalogue) added from the table's catalogue and equipped: Movement drops 10 ft. Unequip: back. Same on the phone after adding it from the drawer's search.
8. Phone, Equipment tab: the bulk line shows above Equipped, e.g. "Bulk 6 / 3", in the warning colour when over the Strength check, with "Over your Strength check: Pinned". Compare with the table's Pack header for the same character: the limit matches; carried matches for rows that have bulk.
9. Phone: tap the + on a stack of rope in the Pack. The bulk line goes up by the rope's bulk.
10. Phone: delete a Silk Scarf (Stealth +1) from the sheet. Stealth drops by 1 straight away.
11. Phone in both themes: the bulk line and its warning colours read clearly.
