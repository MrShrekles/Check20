# B6: Journal Share and Show

A journal entry is now shared with the Narrator alone, the party, or one player. One Share control sets it, one toggle hides or shows it again, and Show pops it up now for whoever it is shared with and leaves one line in the chat. "Hand out" (send to chat) is gone from journal entries; Send stays on monster features, spells and generators, which this batch did not touch.

## Data shape

On an entry in the table's journal (`state.journal[]`, saved with the table):

| Field | Values | Meaning |
| --- | --- | --- |
| `visibility` | `'narrator'`, `'party'`, `'player:{uid}'` | Who may read it. Anything else, or no field, is `'narrator'`. |
| `shareTo` | `'party'` or `'player:{uid}'`, optional | The last audience, so the toggle puts it back there. |
| `shareName` | string, optional | The player's name for `player:` entries, for the control and the chat line when they are not in the room. |

On the room's copy, `rooms/{CODE}/journal/{entryId}`: the old fields plus `visibility` (`'party'` or `'player:{uid}'`) and `shownAt` (server timestamp of the last one-player Show). `shareTo` and `shareName` never leave the table. A Narrator-only entry has no room document, as before.

## Where things are

- **The rule, shared:** `scripts/check20/journalvis.js` (new). `cleanVisibility`, `visibilityOf`, `isShared`, `sharedWithParty`, `canSee(entry, viewer)`, `entriesFor(entries, viewer)`, `migrateEntry` / `migrateJournal`, `setShare`, `toggleShown`, `audienceLabel`, `showLine`, `roomQueryValues`, `showDue`, `stampMs`. A viewer is `{ narrator, uid }`. It imports nothing.
- **For batch 7 (Companion):** `journalvis.js` is NOT yet on `window.Check20`. Batch 7 should add `import * as journalvis from './journalvis.js'` to `scripts/check20/bridge.js` and spread it into `window.Check20`, and add `../scripts/check20/journalvis.js` to PRECACHE in `companion/service-worker.js` with a cache version bump. I left `bridge.js` alone because the Batch 11 agent was editing it in the same working tree. No name in `journalvis.js` is exported by any other file in `scripts/check20/` today, so spreading it is safe; `visibilityOf` and `entriesFor` are generic names, so batch 7 may still prefer a namespace.
- `gaslight/scripts/journalshare.js`: re-exports the rule; `entryPayload` now carries `visibility`; `planJournal` writes every shared entry (not only the party's); new `sharedOrders`; `roomEntry` keeps a `player:` visibility and reads a pre-B6 document as the party's. `toggleVisibility` is replaced by `toggleShown`.
- `gaslight/scripts/journalsync.js`: a player's listener queries `visibility in ['party', 'player:{uid}']`; new `showEntry(j)` (Narrator writes the entry with a fresh `shownAt`); a player's listener pops a fresh Show up with `openHandoutPopup` (the shared popup from `chat-cards.js`).
- `gaslight/scripts/journal.js`: Share row (select: Narrator only, The party, each player in the room) and Show button in the open card; the eye toggle in the card head now hides or re-shows and is labelled with the audience; entries are migrated on every paint; a player lists the party's and their own entries.
- `gaslight/styles/sidebar.css`: `.jshare` row, tokens only.
- Tests: `gaslight/tests/b6-journal-share.test.mjs` (101 checks). `tests/journal-sync.test.mjs` updated for `toggleShown` and the payload's new `visibility`.
- Rules: `gaslight/docs/notes/B6-rules-proposal.md`. `firestore.rules` is untouched.

## Show

- **Party entry:** the existing path. `shareHandout(..., popup: true)` writes `rooms/{CODE}/handouts/journal-{id}` (revealed) and the room document's `handoutPopup`, so every table and phone pops it up today and it stays on the phones' Handouts list.
- **One player's entry:** the room document and the Handouts list are read by everyone, so neither is used. `showEntry` writes the entry's own room document with `shownAt`; only that player's query receives it, and their table pops it up when the stamp is new, fresh (30 s) and not on the first snapshot (`showDue`).
- **Chat line:** one `note` card from the Narrator, label "Journal": "Shown to the party: {title}" or "Shown to {name}: a journal entry". The one-player line leaves the title out, since the room's chat is everyone's.

## Old entries

`migrateEntry` writes a missing `visibility` out as `'narrator'`, turns anything unknown (including `'Party'`) into `'narrator'`, drops a `shareTo` that is not an audience and a `shareName` with no player. Running it twice changes nothing. Room documents from before B6 have no `visibility`: a player reads one as the party's, and the Narrator's first publish rewrites it with the field because its payload no longer matches. Until the Narrator's table connects once, a player's new query does not receive such a document.

## Choices the spec did not settle

- **"One toggle shows or hides"** is read as the eye in the card head: hide makes it the Narrator's again; show puts it back to the last audience (`shareTo`), or the party if it was never shared.
- **Player list** in the Share control is whoever the room has heard from (`inTheRoom()`), plus the current player if they are away.
- **Player view** (the Narrator previewing) is nobody in particular: it sees the party's entries only, not any one player's.
- **Show is disabled** on a Narrator-only entry, and only drawn while the room's chat is live (same condition as the old "Show everyone").
- **One-player Show on phones** arrives with batch 7: the Companion does not read `rooms/{CODE}/journal` yet. Party Shows reach phones today.
- **Notes after a change of audience** stay in the room document under each writer's key (no deletion, no loss). A player who loses access no longer reads them; the new audience can. Hiding still folds everyone's notes into the Narrator's copy before the document is deleted, as before.
- **Order:** party entries count 0, 1, 2 as before; a player's entry sits just after the party entry before it (`sharedOrders`), so one player's numbers say nothing about what anybody else was given. Changing one entry's audience can renumber later player entries (a few extra writes).
- **Handout cleanup:** moving an entry off the party (to one player or hidden) withdraws its handout from the phones' list.

## Check by hand (two browsers: Narrator, and a player signed in as someone else)

1. **Old save.** Open a table saved before today with party and Narrator entries. Party ones show "Party", the rest "Narrator". Save, reload: unchanged.
2. **Party.** Narrator sets an entry's Share to "The party". The player's journal lists it within a few seconds.
3. **One player.** Narrator sets another entry's Share to the player's name. That player sees it; a second player (or the Narrator's Player view) does not.
4. **Toggle.** Click the eye on the one-player entry: it reads "Narrator" and leaves the player's list. Click again: it is back with the same player, not the party.
5. **Show, party.** Show on the party entry: the handout popup opens on the player's table and phone; the chat has "Shown to the party: {title}"; the phone's Handouts list has it.
6. **Show, one player.** Show on the one-player entry: only that player's table pops it up; the chat line names the player and not the title; no other table pops anything; the phones' Handouts list does not gain it.
7. **Reload.** The player reloads: no popup replays.
8. **Notes.** The player adds a note on their own entry; the Narrator sees it. Hide the entry: the toast says the notes were kept.
9. **No Send on entries.** An open journal card has Share and Show and no Send button. A monster feature, a spell and a generator result still have Send.
10. **Stale room doc.** In a room used before today, a player who arrives before the Narrator sees no shared entries until the Narrator's table connects; then they appear.
