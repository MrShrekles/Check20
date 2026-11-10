# One sheet, stage S6b: what the hand check of 2026-11-10 found

Part A (faults) and part B (asked for), on the VTT and the Companion. Not run in a browser: see the check list at the end. Tests: `gaslight/tests/s6b.test.mjs` (120 checks).

## Part A: the cause of each, and the fix

**A1. The phone's posts did not reach the room chat.** Joining a room hooks `state.chat.unshift` on the Companion so every post is also sent to `rooms/{CODE}/chat`. Since S2, every cloud adopt (any edit made at the table) ran `applySave`, which did `state.chat = d.chat`: a new array without the hook. From then on rolls, features and items stayed local, and because the chat panel draws the room's list when there is one, they never showed either. Fix: `applySave` refills the array in place. Also: `rollInitiative` both hooked and called `broadcastChatEntry`, so initiative posted twice, and it returned an undefined `total`. Both fixed.

**A2. A placed player token was blank.** A token the Narrator places for a Companion player carries only `playerUid`; the token card, ring and hover all looked for a table character (`charId`) and found none. Fix:
- The table's presence map (`sync.js`) now keeps `armor` and `conditions` from the player's summary, and `presenceOf(uid)` reads it. The ring, hover plate, armor badge and condition pips read it for such tokens (`render.js`).
- The token card has a Companion player branch (`tokencard.js` `showPlayerCard`): Armor and Wounds steppers, Damage (armor first), conditions, the note, Sheet (the read-only view) and Style. `tools.js` opens it through `hasTokenCard`.
- The way back: the table writes `narratorSet: { wounds?, armor?, at }` (absolute values) onto `rooms/{CODE}/players/{uid}`, which the room rules already let the Narrator write. The Companion already listens to that collection; `takeNarratorSet` applies a set newer than the last one taken (kept per room in localStorage), adds or clears Injured as damage and healing do, and writes its summary back. Shared and pure: `scripts/check20/narratorset.js` (`presenceVitals`, `stepPlayer`, `damagePlayer`, `withSet`, `pendingSet`, `takeSet`). No rules change.

**A3. Armor lagged a swap behind.** Every redraw was synchronous and correct; the rule was the problem. `recalcGear` kept armor current and only clamped it to the new maximum, so putting armor on showed no gain until the pool had passed through 0 of 0 (the "blank fills" case), which is what a second swap did. Now current moves by as much as the maximum moved, within 0..max: putting armor on adds its points, taking it off removes them, damage it took stays taken across a swap. Wounds are not moved by gear (the maximum is Agility + Strength + Survival mods); they follow armor only through damage.

**A4. Weapon details sat in Notes.** The class kit in `data/classes.json` writes each item as a stat line ("1d4 Piercing; Agility, Strength; Melee; 1 hand, Light; Bulk: 1"). Both creators stored it as notes (the table's as description), and only the Companion's old weapon editor parsed it, lazily; S5 replaced that editor. Fix, in `scripts/check20/inventory.js`: `readStatLine` (damage and type, checks, range, properties, bulk; for armor, rating, bulk, move penalty, Hefty; check modifiers stay written so `recalcGear` still reads them; a rule on a later line stays in the notes), `fromStatLine` (fills only empty fields, takes the line out of the text, sets the category), `readStatLines`. Run once by `addToPack` (new rows) and `autoEquip` (every load on both apps; the table's `migrateCharacter` too). Old and new items alike.

**A5. No attack button.** It followed from A4 (no `check`, so not "wielded"), and also: a weapon with no readable check had neither Attack nor Roll. Now every weapon in hand has Attack; with no check it opens the tray on Agility, suggesting nothing, and says what was written ("Spellcasting" until S9).

**A6. No Bio in the Narrator's view.** The wire copy (`sheetSnapshot`) never had it. It now carries Bio's details (age, size, diet, language, motivation, trinket) and the contacts (name, loyalty, note), only when filled, and the view shows Bio and Loyalty & NPCs. The player's own Notes stay off the wire, as they always have.

**A7. The Tank's Heavy.** The rule is clear ("suffer no penalties from wearing armor"), so the sheet was wrong. `detectNoArmorPenalty` (detect.js) reads it from the same class text Mana is read from (class features, opening steps, held steps), so the Warlord's Armor step counts once bought. When found, `recalcGear` skips armor's minus check modifiers and `equipMoveBonus` its move penalty; pluses still count. The table works it out from its registered class text; the Companion passes `noArmorPenalty` from `classTextSources()` and recalculates once the class data loads.

Also fixed on the way: `gaslight/scripts/chat.js` had a literal backspace character where `/^\/poll\b/` meant `\b`, so `/poll` never matched.

## Part B

- **B1, B5.** A block at the top of Inventory: Armor (current / max), Wounds (current / max), Wealth (editable, never below 0), then "+ Add gear" and "+ Custom". They left the Pack's header. Wealth left Bio's Details (`BIO_FIELDS`); the register's `bio.wealth` row now belongs to Inventory.
- **B2.** Adding from the catalogue or Custom: a toast, the new row glows gold briefly when next drawn, and the catalogue entry says "Added: in the Pack" for a moment. Reduced motion: a plain gold border.
- **B3.** "+ Custom" opens a window with the editor's fields (no History, no Remove). Nothing is added until "Add to Pack"; a blank name is refused with a toast. Cancel, a tap on the dimmed page, or Escape closes it.
- **B4.** `pileMatch(pile, payload)` (inventory.js): an entry identical in every value but count, time and id, by `sameStack` (history apart, `from` by who and how). The table's `addToPile` used name, description and giver only; the Companion always made a new entry. Both now stack onto a match (`putInPile` on the Companion, for giving to the party and for "leave it in the pile"). Entries already in a pile are not merged.
- **B6.** Every equip, unequip, swap and Hands change posts one chat line, a burst folded into one ("Gormak equips Mace and puts away Dagger"), 3 seconds after the last change. Something put on and off again inside the burst cancels out. A weapon change in a fight adds "(Off-Action)". Pure: `equipLine`; `flushEquipLine` posts at once. Giving an equipped item away still posts its own line in a fight, as before.
- **B7.** The paper sheet defaults to the two core sides: Spells, Progression and Loyalty & NPCs are off (each still a box under Pages to include), and the three reference pages are one "Include references" box, off. Pages ticked on flow after the core two without a forced page break. Print is a little tighter (8.5pt, shorter rows, conditions in three columns, the Pack padded to 10 rows, Notes box 28 mm).

## Files

- New: `scripts/check20/narratorset.js`, `gaslight/tests/s6b.test.mjs`, this note.
- Shared: `scripts/check20/inventory.js`, `character.js`, `detect.js`, `sheetview.js`, `bridge.js`, `sheet/sections/inventory.js`, `sheet/sections/bio.js`, `sheet/fields.js`, `sheet/paper.js`; `styles/sheet/inventory.css`; `styles/charsheet.css`, `scripts/charsheet-page.js`.
- Table: `gaslight/scripts/sync.js`, `render.js`, `tokencard.js`, `tools.js`, `main.js`, `character.js`, `loot.js`, `chat.js`.
- Companion: `scripts/active-sheet.js`, `companion/service-worker.js` (cache `arc20-v61`, narratorset.js precached).
- Tests changed: `s5-inventory` (an unreadable check opens the tray), `s6-bio` (no Wealth; cache v59 or later), `paper` (Pack padded to 10).

## Verify

`npm run verify`: 133 modules link; 26 test files pass. `node --check` on `scripts/active-sheet.js` and `scripts/charsheet-page.js` passes.

## Check by hand

1. A1: Companion and table in one room. Change something on the character at the table (so the phone adopts it), then roll, send a feature and send an item from the phone: each shows in both chats. Initiative posts once.
2. A2: as Narrator, place a token for the Companion player from the roster. It has a health ring; hover shows wounds and armor. Click it: Armor and Wounds steppers and Damage change the phone within a couple of seconds; Damage to 0 marks Injured on the phone. Sheet opens the read-only view.
3. A3: on the phone, equip armor with Armor not full: current rises by its rating; unequip: it falls; swap armor for armor: the difference shows at once in the new Inventory readout and on Play.
4. A4: a character made with the creator: open a kit weapon's editor. Damage, Type, Checks, Range, Properties are filled and Notes no longer hold the stat line. Kit armor shows its rating; its check modifiers stay in Notes.
5. A5: every equipped weapon has an Attack button; one with no check opens the tray on Agility.
6. A6: Narrator, open the player's sheet view: Bio and Loyalty & NPCs show; the player's Notes do not.
7. A7: a Tank in Arcane Robes: no -2 on Stealth or Survival and no -10 ft. Another class in the robes: both apply.
8. B1, B5: Inventory opens with Armor, Wounds, Wealth and the two add buttons at the top, on both apps; Bio has no Wealth.
9. B2: add from the catalogue: toast, the entry says Added; Back: the new row glows.
10. B3: + Custom opens a window over the page (check the table's rail too: it must cover the screen, not just the rail); fill name and damage, Add to Pack; Escape and Cancel close it.
11. B4: give the party two identical daggers one at a time: one entry, count 2. A dagger with different notes stays apart.
12. B6: equip two things quickly: one chat line a few seconds later, on both apps' chat. In a fight, a weapon swap says Off-Action.
13. B7: Print sheet: the preview is two pages for a typical character, at A4 and Letter; tick Include references and the extras: they follow without blank page breaks.
14. Companion offline after one online load (cache `arc20-v61`): Inventory still mounts.

## Known limits

- Buying a step that frees from armor penalties (Warlord's Armor) takes effect on the phone at the next gear change or reload.
- A Companion player's token on the table shows what their phone last wrote (presence); between writes the table shows its own step at once.
- Existing duplicate entries in a party pile are left as they are; only new additions stack.
- B7's page count depends on the length of the character's feature text; a character with many long features can still run to three sides.

## Follow-up of 2026-11-10 (after the first check by hand)

- **A1 again: the phone still showed none of today's chat.** Its Session Chat was frozen on an older room's messages (none of the day's, not even the Narrator's). The phone was not receiving at all; the A1 fix above was real but was the sending half. Cause: every page on one origin shares localStorage, and the Companion attached its chat (and party, loot, gifts) listeners once, to the room `arc-room` named at load, while each send read `arc-room` fresh. Joining a room in another tab (the table's player join, Home) rewrote it, so the phone read one room and posted to another. Fix: the Companion keeps `_joinedRoom` and sends there; a `storage` event that changes `arc-room` (including joining one while the page had none) saves and reloads the page so every listener follows; a chat listener that errors starts again after 5 seconds instead of leaving the chat frozen.
- **A window lost off-screen.** The table's floating windows (the Player sheet) kept their saved pixel spot when the browser window shrank. `dock.js` now draws a floating window inside the stage (`onStage`) and re-fits open ones on resize; the saved spot is kept, so it returns when there is room.
- **A coin beside Wealth** (inline SVG in gold tokens; no coin icon existed in assets/icons).
- **Paper, page 1:** Recovery and Resources sit under the checks, which left that column empty; Other Gains stays under Features.
- **Printed -2 on the Tank:** the paper reads the Companion's saved check bonuses. They are recalculated when the Companion loads with the A7 code (after the class data loads); open the Companion once, then print.
- **Give lists no narrator-made characters.** By design so far: Give sends to a player's device, which is asked first. A character the Narrator made (Virgil) has no device behind it. Open question for the user, not built.

Check by hand, added:
15. Companion in one tab, table in another, same browser: join a room on the table as a player. The Companion reloads into that room; its own rolls and the Narrator's lines show in its Session Chat.
16. Table: float the Player sheet near the right edge, shrink the browser: it stays reachable; widen it again: back where it was.

## Second follow-up: one table for every room

The user opened a new room as Narrator and found the last room's maps, tokens and chat in it. The narrator's table was autosaved under one key (`gaslight.autosave`) whatever the room, so a new room loaded the old table and published it. The chat log came with it, holding the old room's lines: a player's rolls seen "on the table" may have arrived in an earlier room, which hid that the phone and the table were not in the same room.

- The narrator's table is saved per room: `gaslight.autosave.<CODE>` (`session.js` `autosaveKey`); the table with no room keeps `gaslight.autosave`. Decided by the user: each room its own.
- Every room starts as a fresh table (the user, 2026-11-10). A first version moved the old shared table into the first room opened, which gave the user's new room the last one's scenes; `autosave.js` `undoAdoption` removes that copy once (the room named by `gaslight.autosave.adopted`). The old table stays as the table with no room.
- Chat: every room line on the table records its room (`m.room`, not written to Firestore). When the table connects, lines from another room, or from before lines said, leave the log; the room's own come back from the server. Local lines (never sent) stay.

Check by hand, added:
17. As Narrator, create a new room: empty map, no tokens, empty chat apart from the room's own. Reopen the old room: its table is back.
18. Phone and table in the same room (check the code on both): the phone's roll shows in both chats, and the Narrator's line shows on the phone.
