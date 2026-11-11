# B4: Map stability pass

Free-form layers are gone. A map has three fixed groups, an item's kind decides its group, a hidden-from-players item is a flag on the item, and rooms, walls and doors now work the same on square and isometric grids.

## The three groups

| Group | `type` | id | Holds |
| --- | --- | --- | --- |
| Room | `map` | `g-room` | map art (images), the room floor and walls |
| Fixtures | `draw` | `g-fixtures` | doors, lamps and torches, props, pencil, lines, shapes, labels |
| Tokens | `token` | `g-tokens` | tokens |

- `state.layers` is still the array that saves and syncs, so every reader that walks it keeps working. It always holds exactly these three, in this order, with fixed ids (`GROUPS`, `GROUP_ID` in `state.js`). The `type` values are the old ones, so `backdrop.js` and other readers needed no change.
- `layerTypeFor(kind)` decides: `token` to Tokens, `image` to Room, everything else to Fixtures. A lamp moved from Tokens to Fixtures. `groupOf(item)` adds one case: an image with `prop: true` is a Fixture (painted over the grid).
- `groupLayerOf(item)` finds an item's group from what it is, never from its stored `layerId`. Hit testing, visibility, locks and lighting all use it, so a stale `layerId` cannot hide or strand an item.
- `layerForKind(kind)` returns the one group for that kind. `activeLayerId` is kept in saves and is always `g-tokens`.

## Migration (`fixLayers` in `state.js`)

`migrateScene` runs `fixLayers(layers, items)` last, so every way into a scene goes through it: a saved file, autosave, a board from the Narrator, and a board from a Narrator still on an older build. It returns new arrays and copies only the items it changes.

- Every item moves to its group by kind (`layerId` rewritten).
- Narrator-only: an item whose old layer had `narrator`, the old `narrator` type, or `gmOnly` gets `narrator: true`.
- An item on an old **hidden** layer also gets `narrator: true`. The layer it was hidden on is gone, and without this it would appear on every player's screen.
- An image on an old layer that was not a map layer gets `prop: true`, so a rug that sat over the grid still does.
- Each group takes its lock from the first old layer of its type that everyone could see (a locked Map keeps Room locked). Every group starts shown. Opacity is not carried (no control for it now), so a layer set below 100% draws at full strength.
- Running it again on its own output changes nothing.

## Narrator-only items

- `item.narrator === true`: drawn for the Narrator with the dashed mark, skipped in Player view (render, `drawMapImages`, hit test, marquee, Ctrl+A), lights nothing (`computeLight`), and is never put on the board (`shareableItems`). One that is in the turn order goes as the bare marker it always did, now carrying `narrator: true` so the player's screen does not draw it. A player's own token always goes.
- Toggle: the item panel (`#pop`) has a "Narrator only" box in place of the old Layer picker, shown to the Narrator only. For an image, the Map window has a "Sits" row: Map or Prop, and Narrator only.

## The panel

`layers.js` is now a three-row panel (Tokens, Fixtures, Room, top to bottom as they stack), each with show/hide and lock and a line saying what it holds. Narrator only (the window was already `narratorOnly`). No add, delete, rename, reorder or opacity. The new-layer modal is gone from `table.html`. `[` and `]` no longer step layers, and choosing a tool no longer switches the active layer (`setLayerStepHook` and `setLayerJumpHook` are kept as no-ops so `main.js` wires unchanged).

Locks: a locked group refuses the tool that makes things in it (Token, Lamp, Draw), the eraser, drags and arrow nudges. The Rooms tool's Add and Cut respect the Room lock and its Door mode the Fixtures lock. Opening and closing a door with Select is refused while Fixtures is locked or hidden.

Hiding a group hides drawing only: hidden Room hides map art, the room floor and wall lines; hidden Fixtures hides doors (they then read as wall). Walls and darkness still hold either way. A hidden Tokens group lights nothing, as a hidden token layer did before.

## Hit testing

`pickStack`: the topmost unlocked item under the pointer wins, Tokens over Fixtures over Room (`pickTier` from the group), then the one drawn last. No item is ever passed over because of the group it sat on. `lockedUnder` names the group in the way.

## Square and isometric audit

| Spot | Square-only? | Fix |
| --- | --- | --- |
| Room rect add and cut | No: cell space | none |
| `nearestEdge` | Yes: the "too central" cut-off was a flat 0.35 of the grid size. A diamond's edge middles are only 0.28 from its centre, so a click dead centre on an iso cell still placed a door. | Cut-off is 70% of the cell's own centre-to-edge distance (same 0.35 on square) |
| `doorHit` (Select opens a door) | Yes: worked the edge middle out as `x * g + g / 2`. On iso, clicking a drawn door missed it and some floor clicks toggled a door elsewhere. | `doorMid(key)` from `cellCorners`; nearest door within reach wins |
| Wall and door drawing | No: `cellCorners` and `DOOR_EDGE` | none |
| `computeLight` | No: cell graph | seeds now by group and the narrator flag |
| `wallBetween`, `reachable` (B3) | No: cell graph | none |

`tests/b4-map-stability.test.mjs` (85 checks) builds the same two-room map with a cut corner and a door on both grids, using the real world points a click would use, and checks that cells, both door keys (placed from either side), centre clicks, door clicks, lit sets with the door shut and open, `reachable` and `wallBetween` agree. It also covers `fixLayers` on the pre-B4 default table, an eight-layer table with every kind of Narrator-only and hidden layer, v1 layers with no type, the old single `image` field, re-running, and the Narrator-only rules for sharing and clicking. Old tests in `layers-images.test.mjs` and `logic.test.mjs` that pinned free-form layer behaviour were rewritten to the group rules.

## Files

`state.js` (groups, `groupOf`, `groupLayerOf`, `fixLayers`, `isGrouped`, `migrateScene`), `hittest.js` (`itemShown`, `itemFree`, `doorMid`, group tiers, iso `doorHit`), `lighting.js` (`nearestEdge`, light seeds), `render.js`, `backdrop.js`, `layers.js` (rewritten), `tools.js`, `toolbar.js`, `keymap.js`, `props.js`, `mappanel.js`, `scenes.js` (`addImage`), `tokennote.js`, `initiative.js`, `table.html`, `styles/stage.css`.

## Choices the spec did not settle

- Old hidden layers make their items Narrator-only rather than visible, for the privacy reason above.
- Images keep a `prop` flag rather than all going to Room, so props on old tables stay over the grid. The Map window can switch an image between Map and Prop; that is a statement of what the image is, not a layer pick.
- Group visibility and lock are on the board as before, so hiding a group hides it for the players too.
- The window keeps the name "Layers" and its keys (Y, 2).

## Check by hand

1. **Old save opens.** Load a table saved before today with extra layers (a Narrator layer with a note, a hidden layer, a rug on Drawings, a locked Map). The Layers window shows Tokens, Fixtures, Room only. The note and anything that was hidden show dashed for the Narrator; Player view hides them. The rug still sits over the grid. Room is locked. Save and reload: unchanged.
2. **Narrator-only drawing stays hidden from a player.** Narrator draws a line, opens its panel, ticks Narrator only. On the player's browser the line is not there (and not in the board document). Untick: it appears.
3. Narrator-only token in the turn order: the player sees "???" in the order and no token on the map.
4. **Iso map with doors.** Isometric scene: add two rooms side by side, Door mode, click the shared wall from each side (one door, toggled). Click the middle of a cell in Door mode: "Click closer to a wall edge". With Select, click the door: it opens and the light spreads; click the floor beside it: nothing happens. Repeat on a square scene.
5. Lock Fixtures: drawing, lamps, the Door mode and door clicks are refused with a toast; tokens still move. Lock Room: Add and Cut are refused; a map cannot be dragged. Hide Fixtures: doors and drawings vanish, walls still block.
6. Click where a token stands on a lamp on a map: the token comes first, then the lamp (Alt-click or a second click), then the map.
7. Map window on an image: Prop moves it over the grid, Map back under it; Narrator only hides it in Player view.
