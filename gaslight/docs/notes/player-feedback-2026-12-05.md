# Player feedback, 2026-12-05

Two players' notes on the VTT, as the user passed them on, with what the code says. Roadmap lines: ROADMAP.md section 1, "Player feedback"; the open questions are F1 to F6 in section 2.

## Bugs (fix; no choice needed)

| Report | Found in the code | Fix |
|---|---|---|
| Settings menu in the top right has no scroll, cut off at default zoom | `.settingspop` (`styles/topbar.css`) has no max height and no overflow | Cap it at the window's height below the top bar; scroll inside |
| Toasts at the bottom vanish too fast to read | `toast()` (`scripts/dom.js`) always clears after 2.2 s | Time by length (about 2.5 s plus a little per word, at most 8 s); hovering holds it |
| Chat is not at the newest message after a forced switch (rolling a damage table from Rules) | `addMsg()` (`scripts/chat.js`) scrolls the log while its pane is hidden, then `switchTab('chat')`; a hidden pane has no height, so the scroll is lost | Scroll after the pane shows (in `onTabChange` for chat, or switch first) |
| Token card: ⋯ opens the setup menu, and there is no way back without clicking away | the S17 menu (`scripts/tokenmenu.js`) opens over the card | ⋯ toggles: pressed again it shuts the menu and the card is as it was |
| The gear icon on the token pop-ups does nothing | not found by reading: the token card itself has no gear; the shared Play section's cogs (`data-cog`, `scripts/check20/sheet/sections/play.js`) may be drawn where their handler is not wired | Reproduce in the browser; wire it or remove it. Ask the player which card if it is not obvious |
| Windows get stuck when moved too fast | `dock.js` drags with pointer capture, ends on pointerup and pointercancel | Reproduce first; check what drops the capture (a redraw of the head, a dock snap) |
| Tokens do not stay where they were put when switching square and isometric; walls and lighting are not kept | rooms, walls and doors follow the cell's number (`docs/isometric.md`, "Rooms, walls, doors and darkness follow the cell"); tokens, lamps and fixtures appear to keep screen positions, so they land on other cells | On a grid type change, move each placed item from its old cell to the same cell on the new grid. Check drawn walls (Wall tool) too |
| Placed items do not scale with the cell options | fixtures size in cells (`scripts/fixtures.js`), so the size should follow; the position may not | Reproduce: change the cell size with fixtures placed, see what drifts |
| The opacity bar when drawing needs a label | `#fillStrength` (`table.html`) sits after the Fill toggle with no label of its own | Label it Fill strength and show the percent |
| "Not sure what offline means: will my edits be updated when I am back? Can I close the browser?" | the VTT keeps the table in this browser (`autosave.js`); a failed publish is retried on the next change (`sync.js`); nothing republishes when the connection comes back | Republish on reconnect; the Offline mark says in words: "Not connected. Your changes are kept in this browser and sent when the connection is back." Check the player's side (their character goes by `charsync.js`) before writing the words |
| "What does the player sheet window do, other than say where to find the player sheets?" | not found by reading | Find the window; make it open something useful, or remove it |

## Small features (best judgement; no choice needed)

- Hide the room code: an eye beside the code in the top bar (both apps), for streaming or a shared screen.
- A circle showing the brush size while drawing.
- Notes on placed fixtures (what is in a chest), the same note the tokens have (S17), Narrator only unless shown.
- Condition dots on a token coloured by the condition's kind, from `data/conditions.json` and the status colours.
- Pop the Rules window out into its own browser window, the way the sheet already pops out (S14 phase 2).

## Kept for later

- Edit the key bindings.
- Scene folders (nest scenes in groups, as in Roll20).

## Waiting on a choice (ROADMAP section 2)

- F1 Text too small: one player zoomed to 125% on a 1440p screen, the other says Normal is tiny and Large should be the default.
- F2 Moods are one for the whole table; should a scene keep its own?
- F3 "Colour" in UI text (`tokenedit.js`, `mappanel.js`, `table.html`, the Bio section's Colours) is the British spelling; the game says Armor.
- F4 A key held while dragging to remove, the way dragging adds.
- F5 Resizable windows, docked ones too, and the token pop-up.
- F6 Where a Narrator finds non-player tokens that have sheets: the Party tab, the Journal, or the Monster book.

## Nothing to do

- "I like that moods show on the Companion too." Noted with thanks.
