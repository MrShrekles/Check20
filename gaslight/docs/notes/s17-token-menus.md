# S17: two menus on a token (2026-11-29)

The left-click card is for play. How a token looks, where it stands, who sees it and its note are in a menu.

## Where things are

- `gaslight/scripts/tokenmenu.js`: the menu, and the note mark and ⋯ button every card's head carries.
- `tokenMenuParts()` and `stepHeight()` in `itemflags.js`: who gets what.
- `tools.js`: right click (a right drag still pans) and long press (500 ms, under 6 px).
- Flip: `setFlip()`, `flipMove()`, `applyMoveFlip()` in `tokenart.js`; `it.flip` and `it.flipAt` follow a character between scenes. A player's flip goes in their moves document.
- Tests: `tokens.test.mjs` (the menu), `s1-token-art.test.mjs` (Flip).

## Choices made while building

- Flip is one Ctrl+Z, like turning a fixture. Colour, mark, size and the picture are still not in the history.
- A player's menu has no Height. The card used to show it to them, but their height never reached the room.
- Flip mirrors the picture only. A token with no picture looks the same, and a screen without the picture (players, today) shows the plain disc either way.
- The monster and plain token cards keep their Damage row and Power: only Style, Height, the note and the eye moved out.

## Check by hand

- [ ] Right-click a token: the menu opens at the pointer. Right-drag from a token: the map pans and no menu opens.
- [ ] Escape, and a click anywhere outside, shut it. A note typed in it is kept.
- [ ] Flip a token with a picture: the picture mirrors, the ring and pips do not. Switch scene and back: a character's token is still flipped. Ctrl+Z takes it back.
- [ ] Left-click card: no Style, Height, note box or eye. With a note, the note mark shows; hover reads it, click opens the menu with the caret in it. ⋯ opens the menu too.
- [ ] Style... opens the Style panel, and its ← Card goes back to the card.
- [ ] Touch screen: hold a token for half a second: the menu opens and the token has not moved.
- [ ] A player: the menu only on their own token, with Flip, Style and their note. Their flip shows on the Narrator's screen.
