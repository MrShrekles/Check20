# B5: Lamplight

Party tokens see by line of sight, lamps light 30 ft, the party remembers what it has seen, players see fully black where they have never looked, and the Narrator can draw walls along any cell edge. Built 2026-11-12 with the rulings from that day's hand check (a Wall tool; fully black dark rooms).

## What was built, and where

- `scripts/walls.js` (new, pure): the one rule for "is this step walled", used by the room flood, the player's walk (B3) and the line walk. `edgeKey` (moved here; `lighting.js` passes it on), `edgeBetween`, `edgeCells`, `isEdgeKey`, `stepBlocked`, `hasWalls`, `hasStructure`, `doorFits`, `setWall`.
- `scripts/sight.js` (new, pure): `lineClear` (the line walk), `sightCells`, `visibleCells`, `rememberSeen`, `revealedSet`, `feetToCells`, `lightMode`, `BASE_SIGHT_FT`, `LAMP_FT`.
- `scripts/lighting.js`: `computeLight` works out the visible set by line of sight or by the old flood, remembers what is seen, and parses the lists the renderer walks (`computed.litList`, `computed.seenOnly`). New `sightFeet`, `forgetSeen`, `playerDark`, `wallEdges`. `cleanDoors` keeps a door on a drawn wall. The flood stops at drawn walls.
- `scripts/arrival.js`: `wallBetween` asks `stepBlocked`; the walk's bounding box takes in drawn walls.
- `scripts/placement.js`: `revealedCells` counts a scene with drawn walls and no rooms; new `dropCells` (visible or seen) for a player's drop.
- `scripts/undo.js`: the B14a `light` snapshot carries `walls`.
- `scripts/state.js`: `DEFAULT_LIGHT` gains `walls: {}` and `seen: {}`; new `NEW_LIGHT` (the same plus `mode: 'sight'`) for `makeScene`; caches `computed.walls`, `litList`, `seenOnly`.
- `scripts/tools.js`: Rooms tool Wall mode (click toggles an edge, drag draws a straight run, one undo per run); Door mode accepts any wall.
- `scripts/render.js`: drawn walls drawn like room walls on both grids; the player's darkness (below); `cutCells`.
- `scripts/theme.js`: `fogPlayer`, `fogAlphaPlayer: 1`, `fogAlphaSeen` in both map palettes.
- `scripts/toolbar.js`, `scripts/scenes.js`: the Line of sight / Rooms only buttons and Forget seen, kept in step on scene switch and load (`syncSightModes`).
- `table.html`: Wall mode button, the two lighting buttons, Forget seen, the hint line.
- `docs/map.md`: the lighting section rewritten for walls and the two modes.
- `tests/b5-lamplight.test.mjs` (new, 118 checks); `tests/b14a-map-items.test.mjs`: the snapshot shape now includes `walls`.

## Data shapes

All on the scene's `light` object, which is already one of `SCENE_FIELDS`, saved with the scene and published in the board. No new save or sync path.

- `light.walls = { "cx,cy,e": true, "cx,cy,s": true }`: drawn walls, keyed like doors (`e` is the edge to cx+1, `s` to cy+1). Absent or `{}` in old scenes.
- `light.seen = { "cx,cy": 1 }`: cells the party has seen by line of sight. Absent or `{}` in old scenes.
- `light.mode`: `'sight'` (line of sight) or absent / anything else (rooms only).

## Old and new scenes

- A scene saved (or a board published) before B5 has no `mode`. `migrateScene` lays the file's `light` over `DEFAULT_LIGHT`, which deliberately has no `mode`, so it stays **rooms only** and looks as it did, except that a player's unlit dark is now fully black (the ruling) and things in it are not drawn.
- A scene made with Add scene, and a brand new table, gets `mode: 'sight'`.
- The Narrator switches either way with the two buttons in the Rooms bar.

## How line of sight works

- Viewers: tokens in a shown Tokens group that are not Narrator-only and not a foe (`monster`, `stat` or the `foe` marker). Radius: the character's low light (`lowLight` from `scripts/check20/character.js`: 30 ft plus 5 ft per 2 Observation plus gear), or 30 ft for a token with no character. Converted to cells by the scene's `scale.per` (5 ft by default), never under 1 cell.
- A cell is visible to a viewer when its middle is within the radius (straight distance, cell middle to cell middle) and the line between the two middles crosses no walled edge.
- Lamps (shown, not Narrator-only) light 30 ft by the same line rule. A lit cell is visible if any viewer has a clear line to it, however far.
- The walk is done in cell coordinates. An iso grid is the same lattice drawn as diamonds (an affine stretch), so square and iso give exactly the same cells; the tests build one map on both and compare.
- A line through an exact corner is blocked only when both ways round it are walled.
- With no rooms and no drawn walls, nothing is worked out or remembered and nothing is dark, as before.

## Remembered areas

- `computeLight` adds every visible cell to `light.seen`, on both the Narrator's and a player's screen. The Narrator's copy is the one published; a player's board replaces theirs, and their next light pass adds what they see.
- Forget seen (Narrator, Rooms bar) empties it and works the light out again, so what is visible right now stays remembered. Not undoable. Disabled in rooms only.
- Rooms only remembers nothing.

## Darkness

- The Narrator: unchanged, `light.dim` over everything not visible.
- A player (and the Narrator's Player view), when lighting is on and the scene has rooms or walls: never seen is the palette's `fogPlayer` at full strength; seen but not visible is the same at `fogAlphaSeen` (0.62 dark theme, 0.6 light); visible is clear.
- Not drawn at all for a player in the dark: room floor in cells never seen; room walls unless a cell on one side has been seen; drawn walls and doors likewise; other tokens anywhere not visible now (their own token always); fixtures, drawings and props whose middle is in a cell never seen; a selection outline on anything hidden. Map art lies under the black (it is the floor of the world and is fully covered).
- Rooms only, for a player: lit is clear, everything else is fully black.

## Movement and drops (B3)

- A move is still refused into a room cell that was not visible when the move began (`drag.lit` is the visible set, now by line of sight).
- A drop (Place token, finishing a character, minions) lands on the nearest cell that is visible or seen (`dropCells`). Rooms only: the lit cells, as before.

## Performance

- Visibility is worked out once per light change (`computeLight`: token or lamp moved, door or wall changed, board arrived, scene switched), never per frame.
- Each viewer walks at most (2r+1)^2 cells, each a line of at most r steps: 30 ft is 169 candidates, 113 inside the circle. Each lamp is the same, plus one line per lit cell per viewer. Six tokens and ten lamps is well under a millisecond.
- The renderer walks parsed lists (`litList`, `seenOnly`, `roomCells` now carries each cell's key), so a frame does no string parsing; the player-only checks are Set lookups.
- `light.seen` grows as the party explores and is published with the board. Each cell is about 10 bytes; a few thousand cells is tens of KB. Forget seen is the release valve; the board size warning still applies.

## Choices the spec did not settle

- Foes (monster, stat block, `foe` marker) give the party no sight. Plain tokens with no character are party for sight (30 ft), as every token lit its room before. Rooms only still floods from every token, foes included, unchanged.
- A player's token on the Narrator's table that has no `charId` (a remote player's token) uses 30 ft there; the player's own screen uses their real Observation. So the Narrator's remembered set can be a little smaller than what that player sees. Their low light is not in the presence summary today.
- Radius is straight-line distance between cell middles (a disc), not the ruler's diagonal rule (D8 is still owed).
- A non-feet scale (miles, metres) still divides feet by `scale.per`; line of sight on such a map is not meaningful and is best set to rooms only.
- The Wall drag draws one straight run along the first edge's line; an L-shaped wall is two drags. Taking a wall off a door's edge takes the door too when no room touches that edge (the B14a `cleanDoors` rule); inside a room the door stays, and does nothing until a wall is drawn under it again.
- Door mode refuses only an edge with no room on either side and no drawn wall. As before, it does not refuse an edge inside one room with no wall on it.
- Outside cells (no room) can be visible by line of sight. Rooms only keeps outside dark.
- "Fully black" uses the theme's own near-black (`fogPlayer`), opaque, rather than pure #000.
- Seen cells are remembered from any outside cell too, not only rooms.

## Not done / for later

- `scripts/targeting.js` (another agent's file) decides "dark" by `roomCells().length`, so on a map with drawn walls and no rooms a player's target pick is not held to what they see. One-line change to use `hasStructure` from walls.js.
- Per-token sight settings stay in Later (D4).

## Check by hand

Use two windows side by side (not two tabs: a hidden tab throttles the board timer), one Narrator, one player.

1. Narrator: Rooms tool, Wall. Click an edge inside a room: a wall line appears on both screens. Click it again: gone. Drag along a row of edges: one straight run; Ctrl+Z takes the whole run off, Ctrl+Y puts it back.
2. Door mode on the drawn wall: a door is placed. With Select, open and close it; the light follows. Cut the room away under the wall: the wall and door stay.
3. Door mode on open ground with no wall: "Doors go on walls..." toast.
4. Player: drag their token through a drawn wall: "A wall is in the way." Narrator opens the door on it: the drag works.
5. New scene (Add scene): Line of sight is on. Two rooms joined by a shut door, the player's token in one. Player sees about 30 ft of their room; everything else is solid black, with no walls, floor, doors or other tokens showing.
6. Narrator puts a monster token in the player's room within 30 ft: the player sees it. Move it behind the drawn wall: it vanishes on the player's screen.
7. Player walks across the room: cells they saw and no longer see stay dim, not black. Narrator presses Forget seen: those go black; what they see now stays.
8. Narrator puts a lamp in the far room and opens the door: the player sees the lamp's lit area through the doorway, past their own 30 ft, but not round the door frame.
9. Give the player's character 4 Observation: their sight grows to 40 ft (8 cells).
10. Narrator: Rooms only. The whole lit room shows, as before B5; nothing is dimmed as remembered; unlit rooms are solid black for the player. Switch back.
11. Load a table saved before today: its scenes are Rooms only and look as before (except solid black for players).
12. Player: Place token with no arrival spot, panned over a remembered (dim) area: it lands there. Over solid black: "No revealed spot..." toast.
13. Narrator: Player view toggle shows the player's darkness; turn it off: the Narrator's dim view.
14. Isometric scene: repeat 1, 2, 5 and 7; walls lie along the diamonds and the same cells are seen.
15. Narrator-only lamp or token: gives the party no light or sight.
