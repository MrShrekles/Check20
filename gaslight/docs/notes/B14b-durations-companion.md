# B14b: Durations and the Companion

## What was already there

Before this batch, three of the spec's items were already built by the one-sheet stages, so no code was needed for them:

- **Durations from the sheet's chips** (S1, S7): the shared Play section has a rounds stepper and an "Ends" box under each condition held, on both apps.
- **Durations on the Companion's own sheet** (S1): the same Play block, and the conditions bar shows "Bleeding · 3r".
- **Companion: rename custom resources, Mana and casting check override** (S7, S9): the Health cog in the shared Play section (resource name boxes, Mana base and bonus, "Casts on"), and the Spellcasting check block in Spells. The rows in ROADMAP.md's "VTT vs Companion" table that say "No" for these are stale.
- **Durations from the Rules tab**: since S10 the Rules tab is character-free by design ("To put a condition on a character, use Conditions in Play"), so there is nothing to add there. Left as it is.

## What was built, and where

| Piece | Where |
| --- | --- |
| `clampRounds`, `timeCondition` (rounds for a condition going on or already on; blank leaves a count alone), `roundsOn`, `durationLabel`, `durationLabels` | `scripts/check20/durations.js`, on `window.Check20` through `bridge.js` |
| Group card: "For [ ] rounds, then take it off" under Condition, sharing the token cards' remembered timer; "+" also times a condition already on; the chat line says the rounds | `gaslight/scripts/groupcard.js`, `gaslight/scripts/conditions.js` (`pickerTimer`, `clampRounds`) |
| The room's order carries `condRounds` | `gaslight/scripts/encounter.js` `toEncounter` |
| The Companion's order shows "Bleeding · 3r" | `scripts/active-sheet.js` `renderEncounterReadonly` |
| "Ask before rolling" on the Companion: `trayAsIs`, `ASK_ROLL_KEY`, `askBeforeRolling`, `setAskBeforeRolling` | `scripts/check20/tray.js`; switch in Settings > Rolling (`companion/active-sheet.html`), checked in `openTray` |
| A player's note on their own token: `noteReadable` (moved here, re-exported by `tokennote.js`), `cleanPlayerNote`, `playerNoteOf`, `setPlayerNote`, `noteMove`, `applyMoveNote`, `readableNotes`, `noteSnippet`, `noteMark` | `scripts/check20/tokennotes.js` (new) |
| Token card: the player's box on their own token (player view), read-only for the Narrator, also on a Companion player's card | `gaslight/scripts/tokennote.js` (`playerNoteHTML`, `wirePlayerNote`), `gaslight/scripts/tokencard.js` |
| Sending and applying it | `gaslight/scripts/sync.js`: `publishMyNote`; `publishMyToken` now merges; `applyMove` applies the note on every page before the scene check; a token placed later takes a note written before (`lastMoves`) |
| Shown in the initiative strip (a short mark, all notes in the hover) and the group card (every note on the selection) | `gaslight/scripts/initiative.js` (`notePill`), `groupcard.js` (`notesHTML`); CSS in `gaslight/styles/stage.css`, `sheet.css` |
| Companion: "Note on your token" box in the Initiative panel, sent to the player's own moves document, shown on their own card in the order | `scripts/active-sheet.js`, `companion/active-sheet.html`, `companion/styles/active-sheet.css` |
| Service worker | `tokennotes.js` in PRECACHE, cache `arc20-v71` |

## Data shapes

```
token          playerNote   'holding the door'      (the player's; it.note stays the Narrator's)
moves/{uid}    { ...position, playerNote, noteAt }  merged; a Companion player writes the two note fields alone
encounter[i]   condRounds   { Bleeding: 3 }          only when something is counted
localStorage   arc-ask-before-roll = '0'             Companion switch off; absent means on
localStorage   arc-token-note:<room>                 the phone's own copy of its note
```

## Choices the spec did not settle

- The player's note is a **separate field**, so a player never writes over the Narrator's note. Both read by the same rule: the Narrator always, a player on their own token only.
- It travels through the player's **own moves document** (the one thing a player may write); no `firestore.rules` change was needed.
- The strip shows **one mark**: the player's note leads when there is one; the hover lists both.
- One line, at most 140 characters.
- The Companion shows its note from its own copy per room, not from the board (it does not read the board).
- "Ask before rolling" on the Companion is **per device**, like the mood switch; the table's switch stays in its own settings. Off, a roll goes as the tray would have sent it untouched (the item's check, the sheet's modifier, forced Disadvantage, damage as written, an optional Mana cost spent).
- Group card: blank rounds leave any existing count alone; rounds given also apply to tokens that already had the condition.
- Not decided (rulings owed): custom resources on a Long Rest; class Mana replacing or adding to Spirit/2.

## Tests

`gaslight/tests/b14b-durations-companion.test.mjs`, 120 checks.

## Check by hand

**VTT**

1. Select three tokens. The group card has "For [ ] rounds, then take it off". Type 3, pick Bleeding, press +. Each token's pip reads "Bleeding · 3"; the chat says "for 3 rounds".
2. With Bleeding already on all three, set 2 and press + again: the counts become 2 (no "Nothing changed").
3. Open a token card's picker: it remembers the 2 typed on the group card.
4. As a player (player view in a room), open your own token's card: a one-line "Your note" box. Type "holding the door", press Enter.
5. On the Narrator's table: the strip shows "✎ holding the door" on that combatant in gold; hover lists the notes. The group card with that token selected lists it. The token card shows it read-only.
6. Move the token as the player: the note stays.
7. Another player's strip shows no mark for that token.

**Companion**

1. In a room, Initiative panel: "Note on your token". Type a note and leave the box: a toast "Note sent to the table"; your card in the order shows it; the Narrator's strip shows it.
2. The Narrator gives a monster Slowed for 2 rounds: the phone's order shows "Slowed · 2r".
3. Settings > Rolling: turn "Ask before rolling" off. Roll a check, a weapon and a spell: each rolls straight away, with Disadvantage when Blind. Turn it on again: the tray returns.
4. Reload offline after the update: the page loads with `arc20-v71`.

## Left to do

Nothing from the spec is half-built. Not done: the Companion does not show the Narrator's note on its own token, and the hover plate on the map does not show the player's note (only the card, the strip and the group card do). The ROADMAP rows for this batch and the stale "VTT vs Companion" rows were not ticked (ROADMAP.md was off limits).

## Follow-ups 2026-11-11

Both items from "Left to do" are done.

- **The hover plate shows the player's note** under the Narrator's, as "✎ Player: ...", by the same rule (`noteReadable`): the Narrator always, a player on their own token only. `plateNoteLines` in `gaslight/scripts/tokennote.js`; `render.js` uses it, and the small note dot on a token now shows for either note.
- **The Companion shows the Narrator's note on its own token.** The phone does not read the board, so the order on the room document carries it: `encounter[i].note`, set in `gaslight/scripts/encounter.js` only when the entry's token has been claimed by a player (`playerUid`). Those are exactly the notes the board already sends to every phone in the room (`shareableItems`), so nothing new leaves the Narrator's machine; a monster's or an unclaimed token's note never goes. The Companion shows it on the card it already treats as its own ("✎ Narrator: ..."), above the player's own note. Cache `arc20-v73`.
- Tests: `gaslight/tests/followups-2026-11-11.test.mjs`.

Check by hand:

1. As a player on the table, write "holding the door" on your token, then hover it: the plate ends "✎ Player: holding the door". The Narrator's hover shows it too, under any note of their own; another player's hover shows neither.
2. Narrator writes "marked by the cult" on a claimed player token: that player's Companion (Initiative panel, with a fight running) shows "✎ Narrator: marked by the cult" on their own card; a second phone shows no note on that card. A note on a monster shows on no phone.
