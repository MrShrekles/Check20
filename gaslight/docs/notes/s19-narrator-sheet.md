# S19: the Narrator sheet (2026-12-01)

A Narrator-only window to run encounters, monsters and events from. Open it from its button with the other windows, beside the monster book.

## Where things are

- `gaslight/scripts/nsheet.js`: the window, its tabs, the redraws (`nsheetTick` follows the map).
- `nsheetdata.js`: `state.narrator.sheet` (quick attacks, events, pins, notes), saved with the table, never published. Also the encounter grouping and the party list. Tests: `tests/s19-nsheet.test.mjs`.
- One module a tab: `nsheetrolls.js`, `nsheetencounter.js`, `nsheetparty.js`, `nsheetprep.js`; Rules is the shared section.
- Shared with the rest of the table: `monsterAttacks()` (monstercard.js), `statAttacks()` (statlists.js), `stepVital()` (cardtop.js), `damageTokens()` (groupcard.js), the book's `placeMonsterToken()`, `partyRosterHTML()` and `loyaltyGridHTML()` (partypanel.js).

## Choices made while building

- "All: ..." asks the roll tray once, for the first one; a bonus or Advantage chosen there applies to all, and each makes its own card. No target is picked for a group.
- Dice go straight to the chat, as dice always do; the tray is for checks and attacks.
- A quick attack is aimed from whatever token is selected, if one is.
- An NPC is a journal entry kept from the NPC generator. A person typed by hand into the journal is not listed.
- The Party tab's NPCs group (ruled 2026-12-16) lists this scene's tokens with a sheet or stat block that are not a player's: stat-block tokens, party minions, and table characters the Narrator marks with the NPC button on their Party row (`sheet.npcs`, character ids; a character has no NPC flag of its own). A marked character leaves the Party list only while its token is on the scene. A name opens the sheet (characters) or the stat card, as the token does. Plain book monsters stay on the Encounter tab.
- Defaults from the spec: Encounter leaves out the party's minions; an event sends text and rolls only.
- The group card's damage now also reaches a stat-block token with no Wounds most.

## Check by hand

- [ ] As Narrator, open the sheet; close and reopen: it is on the tab you left. A player has no button and no window.
- [ ] Rolls: a check with a bonus and Disadvantage; d20; dice `2d6+1`. Strike makes a card with damage and the damage-table button.
- [ ] Add, edit, move, pin and delete a quick attack; reload the page and it is all still there.
- [ ] Encounter: place two of a pinned monster from the foot; they group. Damage one on the map and the sheet follows; delete one and it goes. Damage all, then "All:" makes one card each.
- [ ] Start a fight: the list follows the turn order. Click a name: the view centres on it.
- [ ] Party: a room player's name opens View sheet; a table character's opens their sheet.
- [ ] NPCs: press NPC on a table character's Party row: with its token on the scene it moves to NPCs, with Armor and Wounds; its name opens the sheet. A stat-block token and a minion are listed too and open their card. Damage one on the map and the row follows; delete the token and it goes. Party puts the character back.
- [ ] Prep: type notes; make an event with a roll; Send puts it in the chat; Pin shows it on Rolls. An NPC kept from the generators opens in the Journal.
- [ ] The Rules tab searches, and the window reads well docked and floating, dark and light.
