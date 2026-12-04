# Fix: walls and token sync

Two reports from hand-testing with two Chrome tabs of one profile, one as the Narrator and one as a player:

1. "Walls and doors do not affect player movement... Sometimes the movement block does work."
2. "A narrator can move a player and the player moves a token, then they sync in different places?" Also "buggy when you have multiple chars for yourself".

## Root causes (line numbers are from the commit before this fix)

### 1. Walls that held only sometimes

The B3 check itself (`moveVerdict`, `reachable`, `wallBetween` in `scripts/arrival.js`, `moveRefusal` in `scripts/placement.js`, `refusedMove` in `scripts/tools.js`) is right, and runs on every plain drag release and arrow press. Three ways round it:

- **A player's click opened doors, on their screen only.** `scripts/tools.js:271-277`: the Select tool tests `doorHit` before anything else, with no player check. A player's click within a fifth of a cell of a door (easy when grabbing a token that stands in a doorway) toggled it in their own `state.light`. Only the Narrator publishes, so nobody else saw it, and the door stayed open on the player's screen until the Narrator's board next changed, which can be a long time. An open door is no wall, so every drag through it passed. This is the most likely cause of "sometimes".
- **A board arriving mid-drag ended the drag without the check.** `scripts/sync.js:428` set `ui.drag = null` on every board, and `sync.js:418` kept the player's token where it was, which mid-drag is wherever the pointer had got to. The release then did nothing: no wall check, no undo of the move, no publish. The token sat past the wall on the player's screen, and the next move was checked from there (and published from there). Any Narrator change (a token, the order, a note) publishes a board, so in play this happens often.
- **"Place token" on the sheet with a token already down teleported it.** `scripts/placement.js:122` `bringToCentre` moves a player's token to `playerSpot`: the arrival spot, or the lit cell nearest the middle of the view. Pan over another lit room (lit by another token or a lamp) and press it, and the token went through any wall.

Ruled out:

- (a) Mode and localStorage. `isPlayerMode()` reads only the URL (`session.js:33`, `params.get('mode')`); nothing reads a mode from storage. The player's autosave key is its own (`session.js:69`, `gaslight.player` against `gaslight.autosave.<ROOM>`), and no module listens for the `storage` event, so a Narrator tab cannot overwrite the player tab's state.
- (b) Stale light. A drag keeps `computed.litCells` from its start; the player's light is recomputed on every board. Lighting off still keeps walls (`revealed` is null, `reachable` still runs).
- (c) Isometric. `cellOf`, `snapCenter` and the rooms all use the same iso cell coordinates; `reachable` does not need neighbouring cells, so an arrow step that crosses a diamond diagonally is checked as a path.
- (d) Outside cells are held to walls only by design (B3 notes).
- (e) Other move paths: arrow keys and drags are checked; groups go through the same `refusedMove`; the arrival banner click is meant to place anywhere in the area; minions and the party panel only drop new tokens. Undo is the Narrator's only.

### 2. One token, two places

- **The player's screen never took the Narrator's move.** `scripts/sync.js:418`: on every board, the player's browser put its own token back where it had it (`if (before) { mine.x = before.x; mine.y = before.y; }`). A Narrator's move of that token reached every screen but the player's.
- **A stale moves document undid the Narrator's move.** `scripts/sync.js:552-553`: the Narrator's table put the token wherever `rooms/{CODE}/moves/{uid}` said on every snapshot of it. That document is read again whenever any field in it changes (the player's note, B14b, is merged into it), on the Narrator's reload, and whenever the listener restarts. Each time the token went back to the player's last position.
- So: the Narrator moves the token, the player's screen ignores it, the player's next note or move (from the old place) wins on the Narrator's screen, and the two screens show different places until something lines them up by chance.
- **More than one token for one account.** Both sides found "the player's token" as the first item with `playerUid === uid` (`sync.js:412`, `sync.js:533`). With two on a scene, a move could land on the wrong one. And any board token already carrying the character id `player` stayed under the player's hand as a second token that moved on their screen and nowhere else.

## The rule now

The most recent move wins, on both screens.

- Every move of a player's token carries a stamp: `movedAt` on the token, `at` on the moves document. The stamp is the clock time, or one past the last stamp the mover had seen if that is later (`moveStamp`). A move made after seeing another always beats it, even when the two machines' clocks disagree.
- Player: `publishMyToken` stamps the token and sends the stamp and the token's id (`itemId`). Every player move goes through it (drag, arrow, arrival click, sheet, finishing a character).
- Narrator: before each publish, and before weighing a player's move, any player token standing somewhere other than where it last stood in a board or a move is stamped as the Narrator's move (`stampNarratorMoves`). That catches every way the Narrator moves one (drag, arrows, undo, cards) in one place. A token placed for a player is stamped when it is made.
- Narrator reading a moves document: only a newer stamp moves the token (`takesMove`). A note-only change, a reload or a restarted listener no longer puts it back.
- Player reading a board: their token takes the board's place unless this browser holds a newer move the board has not caught up with yet (`settleOwn`). So the Narrator's move reaches the player, and the player's own move is not dragged back while it is on its way.
- Exactly one token is the player's: the one with their uid, the one named by `itemId` when there are several, and any other board token claiming the character id `player` loses it (`bindOwn`).

Clock skew: two moves made within the skew between two machines, neither having seen the other, are ordered by the clocks. Either result is the same on both screens.

## Changes

- `scripts/movesync.js` (new, pure): `moveStamp`, `newerMove`, `ownToken`, `bindOwn`, `takesMove`, `stampNarratorMoves`, `rememberAt`, `settleOwn`.
- `scripts/sync.js`: `applyBoard` settles the player's token by stamp, binds exactly one, and carries a drag in progress over onto the board's copy of the token (so the release still runs the wall check); `applyMove` takes only newer moves and picks the token by `itemId`; `write` stamps the Narrator's moves; `publishMyToken` sends `at` and `itemId`; `placeTokenForPlayer` stamps the new token.
- `scripts/tools.js`: a player's click on a door no longer opens it; it goes on to their token if one is there, and on empty floor says "Only the Narrator opens and closes doors."
- `scripts/placement.js`: `bringToCentre` holds a player's existing token to the walls ("A wall is in the way. Your token stays where it is.").
- `tests/fix-movement-sync.test.mjs` (new): 49 checks, including each bug reproduced as pure logic.

No Firestore rules change is needed: `moves/{uid}` is already the player's own to write, with any fields.

## Is two tabs of one Chrome profile a valid test?

Mostly yes, with two catches.

- Both tabs are signed in as the **same account** (Firebase keeps sign-in per profile, and `?guest=1` is ignored once signed in). So the player tab is the room's owner as far as Firestore is concerned, and the player's token carries the Narrator's own uid. The code decides player or Narrator from the URL alone, and the two tabs' saves use different keys, so movement and sync behave as they would for a real player. What it cannot test: two different players, or anything about who may write what.
- Use **two windows side by side, not two tabs in one window**. Chrome slows timers in a tab that is not showing (to once a second, and after five minutes to once a minute). The Narrator's board goes out on a 450ms timer, so a hidden Narrator tab can take seconds to a minute to publish, which looks exactly like a sync bug.
- For a second account, use an Incognito window (or a second Chrome profile) for the player, signed in with another Google account or with `?guest=1` on the link.

## Check by hand (two windows: Narrator and player, side by side)

Walls:

1. Narrator: two rooms joined by a closed door, lighting on, the player's token in room A. Player: drag the token into room B. It snaps back: "A wall is in the way."
2. Player: click the door itself. It does not open on either screen; on empty floor the toast says only the Narrator opens doors. Then drag through it again: still refused.
3. Narrator: open the door. Player: the same drag now works.
4. Player: start a slow drag towards the closed door and, while still holding, have the Narrator move some other token. Keep dragging through the wall and let go: it snaps back, and the token is not left past the wall.
5. Narrator: put a lit token or a lamp in room B with the door closed. Player: pan so room B is in the middle of the view and press "Place token" on the sheet. "A wall is in the way. Your token stays where it is." Nothing moves on either screen.
6. Isometric scene: repeat 1 and 3.

Sync:

7. Narrator: drag the player's token somewhere else. Within a second it moves on the player's screen too.
8. Player: then drag it again. Both screens show the player's new place.
9. Narrator: move it. Player: write a note on their own token (or change it from the Companion). The token stays where the Narrator put it on both screens.
10. Narrator: move it, then reload the Narrator window. It is still where the Narrator put it, on both screens.
11. Player: drag it, and in the same second the Narrator drags it elsewhere. Both screens end with the same place (whichever was last).
12. Player: arrow keys a few steps, fast. Both screens end on the same cell.
13. Multiple characters: in Bio, "Play this one" to switch the player's character, then move the token: still one token, moving on both screens. Narrator: place a token for the same player from the roster while one exists: it is brought, not doubled.
