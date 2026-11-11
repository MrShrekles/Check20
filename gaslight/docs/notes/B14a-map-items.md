# B14a: Leftovers on the map

Batch 14 was split. This half is the VTT map items: the Style check (G3.7), To back and To front for images, and the undo gaps for rooms, doors, panel-placed tokens, image moves and lock. Durations and the Companion settings are 14b.

## G3.7: the Style dead end

Confirmed from the code; no change was needed.

- Every card's **Style** (`tokencard.js` both card shapes, `monstercard.js`, `statcard.js`) closes its card and calls `showPopFor(it)` on the token.
- `showPopFor` shows **Card** at the top of the property panel (`#popBack`) for any token whenever the back hook is set, and `main.js` sets it to `openCardFor` at boot. `[hidden]` cannot be overridden by a display rule (`base.css`), so the button really shows.
- **Edit token** in the panel opens the token editor (`tokenedit.js`) with its own **Card** button when it came from a token's panel; it closes the editor and the panel and calls `openCardFor`, so it returns to the same kind of card that sent it.
- `hidePop()` closes the editor when it is editing the panel's item, so a map click or Escape can no longer leave an orphan editor behind.

So from Style there is always one click back to the card (from the panel or from the editor). The line in the README's "Known to be missing" can go once someone has clicked it in a browser (check 1 below); this batch was told not to edit the README.

## To back and To front

The Map window, on the selected image, has a new **Stack** row: **To back** and **To front**. Within a group the drawing order is the order of `state.items` (B4), so:

- `restackItem(items, it, where)` in `undo.js` moves the item to just before the first other item of its group (back) or just after the last (front), in place, and returns an `order` action `{ id, from, to }`, or null when it was already there.
- `canRestack(items, it, where)` says whether there is anything to go under or over; a button with nowhere to go is disabled (new `.scstep:disabled` in `scenes.css`), and the row is left out when the image is alone in its group.
- A map restacks among the maps (Room), a prop among the Fixtures (lamps, drawings, other props). It never crosses the grid; Map or Prop still decides that.
- After a restack: remembered for undo, `imagesChanged()` (preview, Map window, list order, which lists the topmost last) and `publishSoon()`.

## Undo

New action types in `undo.js`, both plain data like the rest:

| Type | Holds | Made by |
| --- | --- | --- |
| `order` | `{ id, from, to }` | `restackItem` |
| `light` | `{ before, after }`, each `{ cells, doors, nextRegion }` | `lightAction(before, state.light)` after a `lightSnapshot` |

`undo` and `redo` take the scene's `light` as a fourth argument and pass it to `applyAction`. A `light` action applied with no light does nothing. The result has a new `rooms` flag; `stepHistory` in `tools.js` then calls `invalidateRooms()` before `computeLight()`.

Still per scene, still on `ui`, still the Narrator's only, still fifty actions.

### Now undoable

- **Rooms**: each Add or Cut rectangle is one action (`tools.js`, on release of the room drag). A cut over bare floor records nothing. Region merges and the doors a cut drops are part of the snapshot, so they come back too; `nextRegion` comes back so a redo makes the same ids.
- **Doors**: placing and taking off a door with the Rooms tool's Door mode.
- **Tokens placed from a panel**: every token that goes through `dropToken` in `placement.js` (the sheet's Place, the roster, the character chip, the party's minions, placing a token for a player from the roster), and a monster from the book (`placeMonsterToken` in `monsters.js`). "Bring to centre" of a token already on the map (`bringToCentre`) is a move, so it is undoable too, and records nothing when the token was already there.
- **To back and To front**.
- **Image move** was already covered and is unchanged: canvas drag (`move`), corner resize (`place`), and from the Map window size, fit, nudge, Centre and Align (all through `placeMap`, which records `place`).

### Left out on purpose

- **Opening and closing a door** with Select. It is a play act the players see, and the same click reverses it. Since it can happen between a recorded change and its undo, applying a `light` action keeps the open or shut of every door still on the map, and re-snapshots the side it leaves, so a redo brings a door back the way it was last left.
- **Lock**, from the Map window or the Layers window. The lock belongs to the whole group (all of Room or all of Fixtures), not to the image; it is a setting shown on the button that set it and undone by the same click; and if it were in the history, Ctrl+Z after locking would unlock the map first instead of stepping back the move the Narrator wanted.
- **Map or Prop and Narrator only** on an image: settings, as the B4 code already said.
- A player's own token (`ensurePlayerToken`) and a player's minion drop: players have no undo. A player's token arriving on the Narrator's map from the room is not the Narrator's hand either.

## Files

`scripts/undo.js` (order and light actions, `restackItem`, `canRestack`, `lightSnapshot`, `sameLight`, `lightAction`, `putLight`, the `light` argument), `scripts/tools.js` (room and door recording, rooms refresh on undo), `scripts/placement.js`, `scripts/monsters.js`, `scripts/mappanel.js` (Stack row), `styles/scenes.css`, `tests/b14a-map-items.test.mjs` (86 checks).

## Choices the spec did not settle

- Door open and close is not in the history (above).
- Lock is not in the history (above).
- To back and To front move the item past its group only, the smallest move that does it, so other groups' items keep their places in `state.items`.
- The rooms and doors are recorded whole rather than as a list of changed cells, because an Add can merge regions and a Cut can drop doors; a whole snapshot cannot get either wrong.
- `bringToCentre` is recorded as a move. The spec named placing; bringing back to the middle by mistake is the same hand.

## Check by hand

1. **Style.** Click a character token, a monster and a plain token; on each card press Style, then Card: back on the same card. Press Style, Edit token, then Card in the editor: back on the card. Press Style, Edit token, then click the map: the editor goes with the panel.
2. **To back.** Add two maps that overlap. Select the top one; in the Map window press To back: the other map now draws over it, and the list order flips. Ctrl+Z: back on top. Ctrl+Shift+Z: under again. With one map, the Stack row is not there.
3. A prop over a lamp: To back puts it under the lamp's mark; it stays over the grid.
4. **Rooms.** Rooms tool, Add a room, Add another touching it, Cut a corner. Ctrl+Z three times: corner back, second room gone, first gone. Redo three times. Lighting follows each step.
5. **Doors.** Place a door, Ctrl+Z: gone. Redo: back, closed. Open it with Select, then Ctrl+Z (undoes the door placement, since opening is not recorded): the door goes; redo brings it back open.
6. **Panel tokens.** Place a character from the sheet, a monster from the book and a minion from the party: Ctrl+Z takes each off in turn. Drag the character away and press Place again (brings it to centre): Ctrl+Z sends it back.
7. **Lock.** Lock the map from the Map window, then Ctrl+Z: the lock stays, and the last move before it is undone.
8. On a player's screen, Ctrl+Z still does nothing.
