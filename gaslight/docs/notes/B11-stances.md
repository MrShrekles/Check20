# B11: Stances

The rule, as the Narrator gave it: taking a stance is a Half-Action; one stance at a time by default; it lasts until the start of your next turn. The cap is a number on the character (default 1) with an override. Taking one over the cap is counted and announced, never refused.

## Which stances

Not a new list. The three every character has are already in the action list both apps load (`REF_ACTIONS` in `scripts/chat-cards.js`, group "Stances (Half-Action)") and in the glossary's Stance entry: Advantage Stance, Disadvantage Stance, Guard Stance. The sheet offers the action list's rows whose name ends in "Stance", with their words as the hover text; `BASE_STANCES` is the fallback when the list has not loaded. Class stances (Shimmer, Storm, Angelic, Thorn, Unwavering, Steady, Lizard) are features, not part of the action list, so the sheet has a box to take any stance by name. A held stance that is not on the list is shown as a chip too, so it can be left.

## Data shape

On the character, beside `conditions`:

```
stances    [{ name: 'Guard Stance', at: '3:1' }]   held, in the order taken
stanceCap  2                                        absent means 1 (1 to 9)
```

- `at` is the turn the stance was taken in, `${round}:${turn}`, or `''` outside a fight. The table's `state.init.round` and `.turn` and the room's `encounterRound` and `encounterTurnIndex` are the same two numbers (`encounter.js`), so both apps stamp the same key for the same moment.
- Neither field is in `shape.js`'s `STRUCTURAL`, so the Companion keeps both in its save's `char`, as it does `hands`. The shared rules read and write `ch.char` when it is there. `charmerge.js` carries `stances` as one whole unit, like `conditions`.
- The default cap is not stored, as two hands are not.

## What was built, and where

| Piece | Where |
| --- | --- |
| The rules: `turnKey`, `stancesOf`, `stanceNames`, `hasStance`, `stanceCap`, `setStanceCap`, `takeStance`, `dropStance`, `toggleStance`, `dropStancesAtTurnStart`, `settleStances`, `clearStances`, `stanceOptions`, `stancePip`, `BASE_STANCES` | `scripts/check20/stances.js` (new, pure). On `window.Check20` through `bridge.js`. |
| The sheet's Stance block, above Conditions, on both apps: a chip per stance (on when held), a pin on each, a box to take one by name, `held/cap` in the heading, a cog with "Stances at once" | `scripts/check20/sheet/sections/play.js` (`stanceBlock`, `useStance`), styles in `styles/sheet/play.css` |
| `useStance(host, ch, name)`: the one path for the chips and the bar. Taking says the line in the chat and toasts; leaving toasts only | `play.js` |
| Optional host member `turnKey()` | `scripts/check20/sheet/host.js`; the table's in `gaslight/scripts/sheethost.js`, the Companion's in `companionHost()` |
| Drop at the turn start on the table | `gaslight/scripts/initiative.js` `settleStanceTurn()`, called first in `renderInit()` |
| Drop at the turn start on the Companion | `scripts/active-sheet.js` `settleMyStances()`, called from `renderEncounterReadonly()` |
| The pip on the active character chip | `gaslight/scripts/charchip.js` (`stancePip`), `.chipstance` in `gaslight/styles/stage.css` |
| The stance pin | `scripts/check20/pins.js` (`stance` kind, tag "Stance"), `scripts/check20/sheet/quickbar.js` (`barModel` marks it held, `usePin` toggles it), `gaslight/scripts/quickbar.js` (`aria-pressed`), gold border when held in `styles/sheet/pins.css` |
| Service worker | `companion/service-worker.js`: `stances.js` in PRECACHE, cache `arc20-v69` |

### The drop at the turn start

`settleStances(ch, at, { mine })` is what each app calls whenever it reads the order. In a fight, on the holder's own turn, it drops every stance whose `at` is not the turn running. So it can run on every draw and every snapshot: the second time it does nothing, and a stance taken in the turn that is running is never taken away, even by another device that sees the turn start a moment later. Two devices dropping the same stance agree.

- The table runs it from `renderInit()`, which every path that moves the turn ends with: Next, a turn ended on a phone (`applyRoomTurn`), a board arriving, an order rolled or cleared. The characters whose turn it is are matched by the combatant's `charId`, or the `charId` of its token (a player's own token carries `PLAYER_CHAR_ID` on their board). Dropped stances go to the chat as a `sys` line, from the Narrator's table only, as a condition countdown's do; the rail, chip and bar are redrawn through the existing conditions hook.
- The Companion runs it on every read of the room's order. "My turn" is the test its End Turn button already uses. A drop shows as a toast and is saved through the host, so it reaches the cloud character and the table.

## Choices the spec did not settle

- **"Counted"** is read as: the take line and a toast count what is held against the cap ("2 held, over the cap of 1"), and the chip pip and the sheet's `held/cap` turn the warn colour while over. Nothing keeps a running tally of how many times a character has gone over.
- **Taking a stance already held renews it** for the turn running (a new `at`) and says "renews". The chip toggles, so pressing it again leaves the stance; the box's Take never leaves one.
- **Leaving a stance** gets a toast but no chat line. Taking one is a Half-Action, so it is announced; leaving is not an action.
- **The end of a fight.** With no order, a stance taken in a fight is dropped (the turn it was waiting for will not come); one taken outside a fight stays until the first turn start of the next fight. On the table this only happens on the Narrator's screen: a player's order arrives with the board, and before it does the order looks empty when the fight is not over.
- **The cap's range** is 1 to 9, set from the cog on the Stance block, where the Narrator and the player both can (as hands are). Nothing in the data raises it automatically.
- **No stance list was added to the data.** The action list already names the three; class stances are typed in by name.
- **A stance pin is never "gone"**: any name is a stance a character may take.

## Tests

`gaslight/tests/b11-stances.test.mjs`, 95 checks: the turn key; the cap (default, stored only when not 1, clamped, on the phone's `char`); take, leave, renew, toggle; over the cap counted and said, never refused; the turn start (kept in its own turn, dropped at the next, idempotent, only what was taken earlier, two at once, none with no fight); `settleStances` (another's turn, own turn, the fight over); reading bad stored data; the options from the action list and the pip; the shape round trip to the phone and back; `useStance` and the stance pin through `nullHost`; the Play section drawing and wiring the block; the table host's `turnKey`, and the wiring in `initiative.js`, `charchip.js`, `quickbar.js`, `active-sheet.js`, `bridge.js` and the service worker.

## Check by hand

**VTT**

1. Open a character's sheet, Play. A Stance block sits above Conditions with Advantage, Disadvantage and Guard Stance, and `0/1` in its heading. Hover a chip: its words.
2. Click Guard Stance. The chip lights, the chat says "Name takes Guard Stance (Half-Action)", a toast says "Guard Stance taken", the character chip in the stage's corner shows a gold "Guard" pill.
3. Click Advantage Stance as well. It is taken; the chat line ends "2 held, over the cap of 1"; the toast says "Over the stance cap"; the heading reads `2/1` and the chip pill reads "2 stances", both in the warn colour.
4. Cog: set Stances at once to 2. The warn colour goes. Set it back to 1.
5. Type "Shimmer Stance" in the box and press Enter. It is taken and appears as a chip. Click its chip: it is left, with a toast and no chat line.
6. Pin Guard Stance from its chip. On the quick bar, the pin reads Stance / Guard Stance; press it to take and leave the stance; the pin has a gold border while held.
7. Roll the character and a monster into the order. Take a stance on the monster's turn, press Next: when the character's turn starts, the stance goes, the chat says "Name's Guard Stance ends as the turn starts", the chip pill goes. Take one during the character's own turn: it stays until Next comes back round to them.
8. Take a stance during a fight and clear the order: it goes, "ends with the fight".

**Companion**

1. Play shows the same Stance block (touch sized), no pin buttons. Take Guard Stance: a chat line and a toast; `1/1`.
2. Take a second: counted as over, never refused.
3. In a room with a fight running on the table, take a stance on someone else's turn. When the table presses Next onto this character, the stance goes on the phone (a toast) and on the table's sheet and chip.
4. End your own turn from the phone with a stance taken in it: the stance stays. When your turn comes round again, it goes.
5. Install offline (or reload after the update): the page loads with the new service worker (`arc20-v69`) and the Stance block works offline.
