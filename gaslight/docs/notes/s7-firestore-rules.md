# S7: Firestore rules, Stage 2 (batch 16), built 2026-11-21

`firestore.rules` names every path the apps use and refuses the rest; the catch-all (`match /{document=**}`, any signed-in account may read and write anything) is gone. NOT PUBLISHED: see "Before publishing".

## Running the rule tests

    cd gaslight && npm run test:rules

Starts the Firestore emulator on the demo project `demo-check20` (it cannot reach check20-77406), runs `tests/rules/rules.test.mjs` (102 checks), stops. Needs Java 21 (Microsoft OpenJDK, installed 2026-11-21 at `C:\Program Files\Microsoft\jdk-21.0.13.102-hotspot`) and the Firebase CLI (`npm i -g firebase-tools`), plus `npm install` in `gaslight/` once (`node_modules` is marked Dropbox-ignored). Not part of `npm run verify`, which still needs nothing installed.

Against the Stage 1 rules the same file gives 56 passed, 46 failed: every failure was something forbidden that the catch-all let through.

## What the apps read and write (the inventory the rules follow)

| Path | Who writes | Who reads |
|---|---|---|
| `rooms/{code}` | Narrator creates (narratorUid, or hostUid from the old home.js); anyone at the table updates (lastActivityAt, party list, reactions, encounter) | any account (code check) |
| `.../players/{uid}` | that player, or the Narrator; admin deletes | anyone at the table |
| `.../chat/{id}` | anyone not banned posts; anyone reacts or votes; Narrator or admin deletes | anyone |
| `.../handouts/{id}` | Narrator only | revealed ones by query `revealed == true`; Narrator all |
| `.../gifts/{id}` | sender creates; recipient deletes on accepting | recipient, by query `toUid == uid` |
| `.../board/{scene}`, `.../maps/{id}`, `.../maps/{id}/parts/{n}` | Narrator | anyone |
| `.../journal/{id}` | Narrator creates, edits, Shows, deletes; a player writes `notes.<uid>` and `thread.<uid>` | Narrator all; player by query `visibility in ['party', 'player:<uid>']` |
| `.../moves/{uid}` | that player | anyone (the Narrator listens to all) |
| `.../loot/{id}` | anyone at the table | anyone |
| `.../sheets/{uid}` | that player | that player and the Narrator |
| `users/{uid}/**` | owner | owner |
| `admins`, `bans`, `automodStrikes`, `reports`, `analytics` | unchanged | unchanged |

Found with a grep of every `doc(`/`collection(` call in `gaslight/scripts`, `scripts/`, `scripts/check20/` and `companion/*.html`. `gaslight/scripts/storage.js` builds a `rooms/...` path for Cloud Storage, not Firestore.

## What changed from Stage 1

- Catch-all removed.
- Room document: anyone may still update it, but only the Narrator may change `narratorUid` or `hostUid` (before, any account could write its own uid there and take the table). An admin may delete a room (the dashboard's Delete room; before, only the catch-all allowed it).
- Players and chat: an admin may delete (same dashboard).
- Handouts: only the Narrator writes (before, a player could reveal a hidden handout to themselves); reading needs an account.
- Gifts: must name a recipient; only the Narrator may send one marked as a Narrator's grant (`from.via == 'narrator'`); never edited after sending.
- Journal: the B6 per-player block (a player reads the party's entries and their own, not the rest), plus thread lines (`thread.<uid>`), which the Stage 1 journal block did not allow and only the catch-all let through. The Narrator's entries must have a valid `visibility`.
- Sheets: new block, owner writes, owner and Narrator read.
- Accounts: everything under `users/{uid}` is the owner's, not only `characters`.

## Before publishing (the user's job, after the campaign)

1. Deploy the current site code first. The rules expect the current apps' queries; an older deploy that reads the whole journal as a player, or writes handouts from a player screen, would be refused.
2. Open the table as the Narrator in each live room once, so journal entries written before batch 6 get a `visibility` (until then players cannot read them).
3. In the Firebase console, copy the published ruleset somewhere safe: that is the rollback.
4. Publish `firestore.rules`.
5. Check by hand with two windows (two browser profiles: one profile is one user), Narrator and player:
   - chat both ways, a reaction;
   - the player moves their token, the Narrator sees it; the Narrator moves the board;
   - the Narrator shares a journal entry with the party and one with the player; the player sees both, adds a note and a thread line;
   - the Narrator hands out and withdraws a handout;
   - a gift player to Narrator's other test player, and a Narrator's grant, both arrive and accept;
   - the Narrator opens the player's sheet (View sheet);
   - Create Room works on the deployed site.
6. If anything is refused, roll back in the console and note the path; it needs a block here and in `tests/rules/rules.test.mjs`.
