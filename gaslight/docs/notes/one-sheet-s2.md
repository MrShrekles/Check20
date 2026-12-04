# One sheet, stage S2: live two-way character sync (2026-11-10)

A change to a player's character, made at the table or on the phone, reaches the other within about two seconds, including with both open at once. Everything syncs, not only vitals: inventory, colours, features and feature edits, bio, notes, contacts, recovery settings, progression. Two edits to different parts both survive. Not run in a browser or against Firestore: see the check list at the end. Worked inline rather than split across agents, because both apps hang off one shared rule and the table picker sits in the same file as the sync rewrite.

## The rule: scripts/check20/charmerge.js

A character is cut into units. Resources and checks go down to the field (`res/hp/current`, `checks/agi/mod`), progression and recovery by part (`progression/xp`, `recovery/poDesc`), feature edits one feature at a time (`featureOverrides/<key>`), everything else whole (`name`, `notes`, `equipment`, `theme`, `conditions`).

- `ch.stamps = { unit: ms }` rides in the character, in the cloud blob. An app stamps a unit when its value differs from the copy the app last settled on (its baseline).
- `mergeChars(local, remote)` goes unit by unit: same value, nothing to do; otherwise the newer stamp wins. It returns what was taken from remote (redraw) and what local holds newer (write).
- Never a unit: the four maxima and each check's armorBonus (each app works them out, and S3 has not yet made the two agree), and device or load keys (`id`, `open`, `draft`, `chat`, `savedAt`, `featTab`...). `withoutLocal()` strips those before a write, so the table's `id: 'player'` never reaches the phone.
- Ties go to the copy that came in, except a unit one side lacks with no stamp anywhere: that is a field the other app has never heard of (the table's token colour), not a removal, so it is kept.
- After taking a copy, an app settles on what it holds after its own normalising (the table's reconcile, the phone's load), without stamping. So a value the two apps write differently (the table gives items an id, the phone does not) is never an edit and cannot bounce. The test simulates four rounds of this and counts zero writes.
- `sameUnits(a, b)` lets the table skip a redraw when a merge changed nothing that syncs.

## The table: gaslight/scripts/charsync.js

- Every autosave tick stamps what changed since the baseline (`noteLocalEdits`) and, if anything did, writes 1.5 seconds after the last change: the merge of the table's copy and the newest cloud copy the listener holds. One write per burst.
- A copy from the phone is merged, not taken whole. The character object is updated in place, so a field's change handler still lands on the live character, and the rail waits to redraw until the player leaves the field they are typing in (main.js `renderRailWhenFree`).
- A character made at the table, with no account copy found, is created in the account (`save_<time>`, the phone's naming) on its first non-draft save. A draft in the creator is never overwritten by an arriving copy.
- Bio gains **Your account** (player mode, signed in, `charpick.js`): whether the character is live with the account, "Save to my account" when it is only at the table, and a list of the account's characters with "Play this one", which replaces the table's copy (after a confirm) and tells the room's summary the new `charId` so the phone can follow. Placed in Bio, not the lobby: the lobby closes once you are in, and that is when a wrong character is noticed.
- The vitals-only path (`copyVitals`, `vitalsPrint`, the pending-vitals check) is gone from charsync.js; the functions stay in shape.js.

## The Companion: scripts/active-sheet.js

- `saveState` stamps the units that changed, but only for a save within 5 seconds of a tap or key. The page also saves on load, when the class data converts the step keys, and when it adopts a cloud copy; stamping those would let a stale phone copy beat a newer table edit. They move the baseline instead.
- A stamped edit is pushed 1.5 seconds after the last one, replacing the two-minute throttle (kept only for a save still in the pre-G0.3 shape). The push merges with the newest cloud copy first, and adopts anything newer it finds before writing.
- The listener merges instead of choosing "whole or vitals". `adoptMerged` first removes `char` keys the merged copy no longer has, because `applySave` merges `char` with Object.assign (stage 0's caution 1). A Node check confirmed every Companion `char` key survives the shape round trip, so nothing else is removed.
- `rerenderSheet` now also redraws the Press On and Long Rest settings, custom resources and spells, and keeps the text and caret of the field being typed in.
- Companion cache `arc20-v55`; `charmerge.js` precached and on the bridge.

## Costs

Per burst of edits: one character write from the app that made them, one read for the other app's listener. The table also writes the room summary only when it moved. A player tapping wounds down five times in a second costs one write. The free tier's 20,000 writes a day is a long way off for a table of six.

## Known limits

- Stamps use each device's clock. Two edits to the same unit within the clocks' difference: the later clock wins.
- The write merges against the newest copy the listener has seen, not inside a transaction (`firebase.js` holds your uncommitted edits, so I did not add `runTransaction` there). Two writes landing in the same half second can lose the older one's units until the next edit. Adding `runTransaction` to `window.__arc` and using it in both writers closes this.
- Edits made while sync was not running (signed out, or offline before the page first reached the account) carry no stamps. They lose to the cloud copy where the two differ, and are kept where the cloud copy never had the field.
- Equipment is one unit: an item added on the phone and another added at the table within the same couple of seconds, one of the two is lost. Per-item units would need stable item ids in both apps (S3 or S5).
- On the table, a Recovery setting being typed when a phone change lands still writes to the old `recovery` object (the in-place update keeps the character, not its nested objects). Rare; S7 reworks Play.

## Files

New: `scripts/check20/charmerge.js`, `gaslight/scripts/charpick.js`, `gaslight/tests/charmerge.test.mjs` (45 assertions), this note.
Changed: `gaslight/scripts/charsync.js` (rewritten), `gaslight/scripts/main.js`, `gaslight/scripts/bio.js`, `scripts/active-sheet.js`, `scripts/check20/bridge.js`, `companion/service-worker.js`.

`npm run verify`: modules link; 21 test files pass. `node --check scripts/active-sheet.js` passes.

## Check by hand

Signed in on both, same account, the phone on the Companion, a laptop on the table in a room as a player.

1. Table opens on the right character. Bio > Your account says "Live with your account".
2. Phone: change Notes, tap Save. Within about 2 seconds the table's Bio shows it.
3. Table: take 3 damage. Within about 2 seconds the phone's Wounds drop.
4. Both at once: type a note on the phone and, before it saves, change a check on the table. After both settle, each shows both changes.
5. Same field on both: rename on the phone, then on the table a few seconds later. Both end on the table's name.
6. Inventory: add an item on the phone; it appears at the table. Equip it at the table; it shows equipped on the phone.
7. Colours: pick a preset on the phone; the table's rail changes. Reset at the table; the phone changes back.
8. Feature edit at the table (rename a feature); the phone's Features shows the new name. Clear it on the phone; the table's goes back.
9. Typing on the table's Bio Notes while the phone changes Wounds: the text being typed stays, the caret stays, and the note arrives on the phone after you click out.
10. Typing on the phone's Notes while the table changes Wounds: same.
11. Leave both open and idle for five minutes: the Firestore usage in the console shows no stream of writes (only the five-minute room heartbeat).
12. Account with two characters: table Bio > Your account, pick the other, Play this one, confirm. The table loads it; reload the phone and its party list shows the same.
13. New player, no characters in the account: make one at the table. After finishing the creator, Bio says "Live with your account", and it shows on Home on the phone.
14. Offline: turn the laptop's network off, take damage at the table, turn it back on. The phone gets it on the next change at the table (an edit made while offline is stamped and written when the write goes through).
