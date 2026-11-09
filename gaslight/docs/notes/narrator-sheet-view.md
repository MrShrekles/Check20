# Narrator can look at a player's sheet

## What it does
Each player's app writes a read-only copy of their sheet to `rooms/{CODE}/sheets/{uid}`. The Narrator opens it on demand in the table (Party tab) or on the phone (Narrator page). Received items come first, with who sent them and their history.

## Changes per file
- `scripts/check20/sheetview.js` (new): `sheetSnapshot` (the wire copy: name, species, class, ten checks with totals, wounds, armour, Mana, class resource, custom resources, conditions, wealth, XP, full equipment with equipped/fav/qty/from/history, feature and favourite-spell names with a line each; no journal, notes, chat or theme; capped at 120 items, 6 history hops each, 160 chars of description). `sheetPrint` (fingerprint). `sheetPublisher` (changed-or-not, 10 s debounce, `publishNow` on joining, failed writes retried on the next change). `sheetModel` / `sheetHtml` (the shared renderer; all text escaped through cards.js `escHtml`).
- `scripts/check20/bridge.js`: exports sheetview for the classic scripts.
- `companion/service-worker.js`: sheetview.js in PRECACHE, cache `arc20-v48` to `arc20-v49`.
- `scripts/active-sheet.js`: `publishSheetCopy()` called from `syncToRoom` (before its own change check); leave button also deletes the sheet copy.
- `scripts/home.js`: the site's Leave session also deletes the copy.
- `gaslight/scripts/charsync.js`: `publishSheetCopy()` from `publishMyCharacter` (player mode only; every autosave tick and the 60 s beat reach it); reset in `stopCharSync`.
- `gaslight/scripts/sheetwin.js` (new), `main.js` (registers a narrator-only `sheet` dock window), `table.html` (`#winSheet`), `styles/topbar.css` (hidden in player mode), `roster.js` ("View sheet" button on each "In the room" row, narrator view only).
- `companion/narrator.html` + `scripts/narrator.js`: "View sheet" button in an expanded live player row, and a `sheet-view-dialog` with Refresh and Done.
- `gaslight/styles/rollcards.css` and `companion/styles/active-sheet.css` (narrator.html already loads it): `c20-sv-` rules, tokens only.
- `gaslight/tests/sheetview.test.mjs` (new, 42 checks).

## Calls and cost
- Write: `setDoc` on `rooms/{CODE}/sheets/{uid}`, replacing the doc. Goes through `window.__arc`, which quota.js wraps, so it is counted. One on joining, then one per burst of changes (10 s after the last), only if the snapshot differs. An idle player costs 0 after the first. Heartbeats do not write it.
- Read: one `getDoc` when the Narrator opens a sheet, one per Refresh. No listener. Counted by the same wrapper in the table; the phone Narrator page does not use the meter.
- Typical per player per session: 1 write on joining + about 1 write per 10 s burst of sheet edits (a quiet session is 2 to 10 total), 0 reads unless the Narrator looks (1 per look). A session with 5 players and 10 looks is about 30 writes and 10 reads. Leaving the room: 1 delete.
- Typical document 3 to 8 KB; test with 400 items, 30 hops each and 500 spells stays under 200 KB.

## Rules
`firestore.rules` has no `sheets` match; `rooms/{roomCode}` only has `players`, `chat` etc., so `rooms/{CODE}/sheets/{uid}` falls to the catch-all `match /{document=**} { allow read, write: if isSignedIn(); }`. A signed-in user can write and the Narrator can read it. Not edited. Privacy is UI only: any signed-in user who knows a room code and a uid could read any sheet copy, and any signed-in user could write any one. A `match /sheets/{uid}` with owner write and Narrator read would fix it.

## Not done / notes
- Spells show favourites only, and features show species, path, talent and edited features: the full class and spell lists need class data that is not in the character.
- Received items appear once, under Received (tagged "equipped" when worn), not again in Equipped or Pack.
- Ending a session (Narrator) deletes player docs but not sheet copies; they linger in a closed room.
- If the same player has the phone and the table open, both write the same doc; the last write wins.
- A "Player sheet" button also appears in the table's window rail (narrator only); it opens empty with a hint.
- Nothing run in a browser.

## Check by hand (two browsers: Narrator, and a signed-in player)
1. Player joins a room from the phone app. Narrator opens the Companion Narrator page, expands the player row, taps View sheet: the sheet shows with "As of" time.
2. Player gifts or receives an item from another player (or the Narrator awards one). Wait 15 s, tap Refresh: it is under Received items with "from <name>" and a history line.
3. Name an item `<b>hi</b>` on the player sheet; the Narrator's view shows it as plain text.
4. Player changes wounds, wait 15 s, Refresh: new wounds. Without waiting the old value shows (10 s debounce).
5. In the table (Narrator mode), Party tab, In the room: View sheet opens the "Player sheet" window; Refresh works; Esc closes it.
6. In the table as a player: no View sheet button, no Player sheet button in the rail.
7. Player taps Leave session; Narrator taps View sheet on a stale row: "No copy of this sheet yet".
8. Open the quota meter in the table before and after a View: reads rise by 1.
