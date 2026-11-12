# fix-table-ui: table fixes from the hand check (2026-11-12)

Four things found by hand on the Gaslight table, and an answer to "is there a Narrator-only token?".

## 1. Keys button over the quick bar

The Keys button (bottom left of the map) and the quick bar (`styles/sheet/pins.css`) both sat 10px from the bottom left corner, so the button covered the bar's pin icon.

- The button now has a set width, `--keys-w` on `.stage`, `calc(30px + 44px * var(--fs))`, so it grows with the text size setting and nothing else. Its text cannot push it wider (`white-space: nowrap; overflow: hidden`).
- The quick bar on the table starts past it: `.stage > .quickbar { left: calc(10px + var(--keys-w) + var(--space-2)) }`. The Companion's bar is not on a `.stage` and is untouched.
- Both stay on the bottom edge; the left edge is what keeps them apart, so no window width brings them together. On a very narrow stage the bar's right end runs out of room before its left end moves.

## 2. Pick on map: the map is the focus

While a target pick is open (`startTargetPick` in `targeting.js`), the body has the class `target-picking`; `end()` takes it off, and every way a pick ends goes through `end()`: a token picked, Escape, a new pick replacing it, the tray cancelled.

- Hidden (`visibility: hidden`): every dock window (`.gwin`, which covers the sheet window, Map, Monsters, Generators, Layers, the turn order and any docked in the rivers), the Style panel, the token, monster, plain and group cards, minion cards, the token editor, a gift dialog, the text entry, the key card, the settings pop and the sheet's edge panel.
- Dimmed to 30% and not clickable: the top bar, the draw and rooms bars, the tool rail, the scene bar, the sidebar and its grip, the edge rail's tabs, the quick bar, the character chip and the Keys button.
- Left alone: the toast (it says how to cancel) and the roll tray, which the pick already hides and brings back itself.
- Only the class changes, never a window's own `hidden` or position, and visibility keeps the layout, so taking the class off puts everything back exactly where it was.

`pickFocus(on, root)` and `PICK_CLASS` are exported for the test. The CSS is the "target pick" block at the end of `gaslight/styles/stage.css`.

## 3. Narrator only on the token cards

The B4 flag (`it.narrator === true`) had its only box in the Style panel. The cards a Narrator opens by clicking a token now carry the same box, above their bottom row of buttons:

| Card | File | Shown when |
| --- | --- | --- |
| Character | `tokencard.js` (`showTokenCard`) | not a player, not Player view |
| Monster | `monstercard.js` | always (the card only opens for the Narrator outside Player view) |
| Plain token, with or without a block | `statcard.js` | not a player, not Player view |
| A Companion player's token | `tokencard.js` (`showPlayerCard`) | never: such a token always reaches its player (`shareableItems`), so the box would do nothing |

`scripts/itemflags.js` (new, pure) has `setNarratorOnly`, `narratorOnlyHTML(it, show)` and `wireNarratorOnly(card, it, after)`. `props.js` exports `narratorOnlyChanged()` (`computeLight()`, `publishSoon()`, `requestDraw()`), which the Style panel's box and all the cards call, so the effect is the same everywhere.

Player view hides the box on the cards (it is a preview of the players' screen); the Style panel still shows it in Player view, as before.

### How to make a Narrator-only token

1. Pick the Token tool (T) and click the map, or place a monster from the book.
2. With Select, click the token. Its card opens (a monster card, or the plain token card).
3. Tick **Narrator only** near the bottom of the card.

That is all. The token turns dashed on the Narrator's screen, is not sent to the players, lights nothing, and in the turn order the players see "???" for it. Untick it to reveal it. The same box is still in the Style panel (Style on the card), and for a drawing or a lamp the Style panel is where it is.

## 4. To back, To front and Lock for any item

### To back / To front

The Style panel (`#pop`) has a **Stack** row: To back and To front, for every item the panel opens on (shapes, ellipses, lines, pencil strokes, polygons, text, lamps, tokens). Images keep theirs in the Map window.

- The same `restackItem` and `canRestack` (`undo.js`) and the same undoable `order` action as the Map window (B14a): the item goes just behind the first, or just in front of the last, other item of its own group. A token moves among the tokens, a drawing or lamp among the Fixtures; other groups keep their places in `state.items`.
- A button with nowhere to go is greyed; the row is left out when the item is alone in its group.
- After a restack: remembered for Ctrl+Z, `publishSoon()`, repaint, and the panel redraws its buttons.
- Narrator only (the row is hidden on a player's screen).

### Lock

A **Lock** button in the Style panel sets `it.locked = true`; on a locked item it reads **Unlock** (lit) and clears it. Narrator only.

A locked item:

- is not picked up by a press: `pickStack` in `hittest.js` skips it unless `locked: true` is asked for, as it does for a locked group, so it cannot be dragged;
- is left out by the marquee, Ctrl+A and an image's corner handles (`itemFree` now also says no to `it.locked`);
- cannot be erased, nudged with the arrows, or deleted with the Delete key (see the tools.js part below);
- is still found where locked things are asked for: the hover plate, the ruler, a target pick;
- still opens: a click on it opens its card or Style panel (see below), and a double-click always did. Unlock is in the Style panel, which a token's card reaches with Style.

New in `hittest.js`: `lockReason(it)` (the group's lock is named first, since unlocking the item would not free it) and `lockedItemAt(x, y)` (a locked item under the point in an unlocked group).

Locking an item takes it out of a selected group, so a group drag does not carry it along.

The flag goes out with the board like any other field, so a locked token is locked on the players' screens too; a player cannot drag their own token while the Narrator has it locked.

### Not in the undo history

Lock is a setting, like Narrator only and the group lock (B14a): it is shown on the button that set it and undone by the same click, and if it were in the history, Ctrl+Z after locking would unlock first instead of stepping back the move the Narrator wanted. To back and To front are in the history.

## Files

`gaslight/styles/stage.css`, `gaslight/styles/sheet.css` (`.tcnar`), `gaslight/scripts/targeting.js`, `gaslight/scripts/itemflags.js` (new), `gaslight/scripts/props.js`, `gaslight/scripts/tokencard.js`, `gaslight/scripts/monstercard.js`, `gaslight/scripts/statcard.js`, `gaslight/scripts/hittest.js`, `gaslight/table.html`, `gaslight/tests/fix-table-ui.test.mjs`.

## Check by hand

1. **Keys and the quick bar.** Set a character with pins so the quick bar shows. The Keys button sits at the bottom left and the bar starts just right of it; the first pin is fully visible. Settings: text size largest, then smallest: still apart. Narrow the window and widen the sidebar: still apart.
2. **Pick focus.** Open a character's sheet window, the Monsters window and a token card. Attack with a weapon, press Pick on map: the windows, the card and the sheet's edge panel vanish, the top bar, tool rail, sidebar and quick bar go dim and ignore clicks; the toast shows. Click a token: the tray comes back and everything else is back where it was. Again, then Escape: the same. Again, then pick, then Cancel in the tray: nothing stays dim.
3. **Narrator only on a card.** Place a token, click it: the plain token card has a Narrator only box. Tick it: the token goes dashed; on a player's screen it is gone. Untick: it appears. Repeat on a monster from the book and on a character's token. Turn on Player view and click the character's token: no box. On a player's screen their own card has no box.
4. **Stack.** Draw two overlapping rectangles. Select the top one, Style panel, To back: the other draws over it. Ctrl+Z: back on top. To front on the under one. Two tokens on the same spot: To front swaps which is drawn on top. A single lamp alone in Fixtures with nothing else: no Stack row.
5. **Lock.** Select a rectangle, press Lock: the button reads Unlock and is lit. Drag it: nothing moves (the drag goes to a selection box). Arrow keys, the eraser, the Delete key: refused with a toast. Box-select over it: it is not in the group. Click it: its panel opens with Unlock. Press Unlock: it drags again. Lock a token: it cannot be dragged, and a click on it still opens its card.
6. On a player's screen, the Style panel shows no Stack or Lock row.
