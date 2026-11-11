# B3: Arrival

The Narrator marks where the party comes in, can ask everyone to place their tokens there, and walls now hold a player's token.

## What was built, and where

- `scripts/arrival.js` (new, pure, tested in node): `wallBetween`, `reachable`, `nearestRevealed`, `arrivalOf`, `arrivalCells`, `inArrival`, `playerDropCell`, `moveVerdict`, `hasRooms`. Everything works on the abstract (cx, cy) cell graph, so square and isometric scenes behave the same.
  - A wall is any edge where two regions meet without an open door. Empty space is its own region, "outside".
  - `reachable` is a breadth-first search held to the rooms' bounding box grown by 2 cells; anything past the box is open ground. No rooms means no walls.
  - Ties in `nearestRevealed` and in the arrival cell choice go to the upper row, then the left column.
- `scripts/arrivalspot.js` (new): the Narrator's controls, the "Place your tokens" call, and the player's banner and click.
- `scripts/placement.js`: `dropToken`, `bringToCentre` and `placeOrBring` follow `playerDropCell` in player mode. New `playerSpot`, `cellMiddle`, `revealedCells`, `moveRefusal`, `NO_SPOT`. The Narrator's drops are unchanged.
- `scripts/session.js`: `ensurePlayerToken` (a player finishing their character) uses `playerSpot`; no spot means no token and the toast.
- `scripts/sheet.js`: a player's "Place token" now also reports the token to the room (`publishMyToken`); a finished character with nowhere to stand gets the toast instead of "at the table".
- `scripts/minions.js`: a refused drop no longer throws.
- `scripts/tools.js`: the Rooms tool's Arrival spot mode; the player's banner click; walls and dark cells refuse a player's drag or arrow-key nudge.
- `scripts/render.js`, `scripts/theme.js`: the dashed outline (`mapPalette().arrival`, the teal-text token in each theme), drawn over the darkness so a player can find it, on both the Narrator's and the player's screen. Screen only; there is no map in the paper output.
- `scripts/sync.js`: `placeCall` on the board; the player's board apply passes it to `takePlaceCall`.
- `scripts/scenes.js`, `scripts/main.js`: controls synced on scene switch, wired at boot.
- `table.html`, `styles/subbar.css`, `styles/stage.css`: the Rooms bar controls and the player's banner.
- `tests/b3-arrival.test.mjs` (new): 58 checks.

## Where the arrival spot is stored

On the scene's `light` object: `scene.light.arrival = { cx, cy, r }`, absent when none (r is 1 unless set; `arrivalOf` holds it to 0..5). `light` is already one of `SCENE_FIELDS`, saved with the scene and published in the board, so the spot needed no new save or sync path and the pinned scene key set did not change. `DEFAULT_LIGHT` was left alone: a scene with no field has no spot.

## The broadcast path for "Place your tokens"

A timestamp, `placeCall`, on the board document the Narrator already publishes (`rooms/{CODE}/board/{sceneId}`). It belongs to the scene it was made on, so another scene's board carries 0. A player's browser shows the banner when the stamp is newer than the last one it saw and under 10 minutes old, so a player who joins much later is not greeted by an old call. The chat was not used: the board is already the one document every player listens to for this scene, and the stamp costs no new listener and no chat line.

## Rules as built

- Narrator: Rooms tool, mode "Arrival spot". Click a cell to centre the spot there; click the same centre cell again, or Clear, to remove it. "Place your tokens" is enabled only while a spot is set.
- Player drop (sheet Place token, minions, finishing a character): with a spot, the free arrival cell nearest its centre (a full area answers its centre). Without one: lighting off, or a scene with no rooms, the middle of the view; otherwise the revealed cell nearest it; nothing revealed gives no token and "No revealed spot to stand in yet. Ask the Narrator."
- Banner up: the player's next plain click inside the area puts their token on that cell (made if they had none, moved if they had one). Outside the area: "That is outside the arrival area." and nothing else. Dismiss takes it down.
- Player drag or arrow nudge: no path without crossing a wall gives "A wall is in the way."; a room cell that was not lit when the move began gives "You can't see there yet." Either way the token goes back where it started, nothing is sent, nothing is recorded for undo, and no card opens. The Narrator is never held.

## Choices the spec did not settle

- Outside cells are never lit, so the "can't see there" rule applies to room cells only; outside is held to walls alone. Otherwise a player standing outside (an arrival spot in the yard, say) could not move at all.
- "Revealed" means everything when lighting is off or the scene has no rooms, because nothing is drawn dark then.
- A full arrival area still places at its centre rather than refusing.
- The Arrival spot control is a mode in the Rooms bar, beside Add, Cut and Door, since it is a click on a cell like a door is.

## Check by hand (two browsers: Narrator and player)

1. Narrator: two rooms joined by a closed door, lighting on. Rooms tool, Arrival spot, click a cell in room A. A dashed square of 3 by 3 cells appears; the player's screen shows it too.
2. Click the same centre again: it clears on both screens. Set it again; Clear removes it. "Place your tokens" is greyed out with no spot.
3. Player with no token: Place token on the sheet. It lands in the arrival centre; a second player's lands next to it, not on top.
4. Narrator: "Place your tokens". Player sees the banner. Click outside the area: toast, nothing moves. Click inside: token moves there, banner goes, the Narrator sees it move.
5. Player: drag from room A to room B through the closed door: snaps back, "A wall is in the way." Narrator opens the door; the same drag now works.
6. Player: drag from a room out into empty space with no door: refused. Arrow keys into the wall: refused the same way.
7. Narrator: drag any token anywhere, through walls: never refused. Ctrl+Z still undoes the Narrator's last real move.
8. Clear the spot, lighting on, nothing lit (no tokens in any room): player Place token gives "No revealed spot to stand in yet. Ask the Narrator." Turn lighting off: it places at the middle of the view.
9. Isometric scene: repeat 1 and 5; the outline follows the diamonds and the walls hold the same.
