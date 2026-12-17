# B7: Journal threads, Companion sync, offline

A shared journal entry now has a short thread under it: players and the Narrator post one-line remarks, on the table and on the phone. The Companion reads the Narrator's shared entries from the room for the first time (party entries and the player's own), keeps a copy for offline, and pops a one-player Show. The Narrator's deletions made offline now survive a reload and come out of the room when the table is back.

## Where things are

- **Thread rule, shared:** `scripts/check20/journalthread.js` (new). `lineText`, `cleanLine`, `makeLine`, `addLine` (dedupe, time order, keep the newest `THREAD_KEEP` = 40 per writer), `dropLine`, `threadLines` (everyone's lines as one list), `mergeThread` (kept lines plus the room's), `threadUpdate` (field-path write of one key), `mayPost`, `mayRemoveLine`. `THREAD_MAX_TEXT` = 280 characters.
- **Room copy, shared:** `scripts/check20/journalroom.js` (new). Moved here from `gaslight/scripts/journalshare.js`, unchanged: `cleanNote`, `flattenNotes`, `roomEntry` (now also carries `thread`), `noteUpdate`. New: the offline copy (`cacheKey`, `plainDoc`, `packCache`, `unpackCache`, `nextDocs`), the Narrator's kept deletions (`tombKey`, `readTombs`, `addTomb`, `dropTomb`), and the room access, which takes `arc` (window.__arc) as an argument and never imports Firebase: `journalCol`, `journalDoc`, `playerJournalQuery`, `writeNotes`, `writeThread`, `listenPlayerJournal`.
- **Bridge:** `scripts/check20/bridge.js` imports `journalvis.js`, `journalroom.js`, `journalthread.js` and hands them over as one namespace, `window.Check20.journal`, not spread (generic names such as `visibilityOf` stay out of the rules' namespace).
- **Companion PRECACHE:** the three files, cache `arc20-v70`.
- **Table:** `gaslight/scripts/journalshare.js` re-exports the moved and new names and `playerMayUpdate` now allows a player's own key in `thread` as well as `notes`. `journalsync.js`: the player query is `playerJournalQuery`; notes and lines are written with `writeNotes` / `writeThread`; new `roomThreadFor`, `inRoom`, `addThreadLine`, `removeThreadLine`, `foldRoomThread`; deletions are kept in localStorage. `journal.js`: a Thread block on every shared card (lines, a remove button on your own, a Post field). `styles/sidebar.css`: `.jthread`, `.jline`, `.jlineadd`, tokens only.
- **Companion:** `companion/active-sheet.html` has a Journal section on the Party panel (above Handouts). `scripts/active-sheet.js`: `startRoomJournal`, `renderRoomJournal`, `postJournalLine`, `removeJournalLine`, all through `Check20.journal`. `companion/styles/active-sheet.css`: `.rj-*`, built on the handout card.
- **Tests:** `gaslight/tests/b7-journal-sync.test.mjs`, 123 checks.

## Data shape

On the room's copy, `rooms/{CODE}/journal/{entryId}`, beside the B6 fields:

```
thread: { [uid]: [ { id, who, text, at }, ... ] }
```

- `id` a fresh id, `who` the speaker box (table) or the character's name (phone), `text` one line of at most 280 characters, `at` milliseconds.
- One list per writer, like `notes`, so two people posting at once cannot overwrite each other. Each writer sends only `thread.<their uid>` by field path. A writer keeps their newest 40 lines on an entry.
- Read back as one list, oldest first, ties broken by id.

On the Narrator's own entry (`state.journal[]`, saved with the table): `thread`, a flat list of lines with `uid`, only after the entry was hidden while it had a thread (see choices).

The phone's offline copy, `localStorage['c20-journal:{CODE}:{uid}']`:

```
{ v: 1, room, uid, at, docs: { [entryId]: { title, body, folder, order, visibility, shownAt?, notes, thread } } }
```

`shownAt` is milliseconds. Read back only for the same room and player, and an entry that player may not read is dropped.

The Narrator's kept deletions, `localStorage['gaslight-journal-gone:{CODE}']`: a JSON list of entry ids, at most 500.

## Offline

- **Phone.** On joining, the copy is drawn at once. While the server has not answered, a snapshot from the SDK's local cache only adds to the copy (offline it may answer with nothing, which must not wipe it). The first server snapshot replaces the copy whole, so an entry the Narrator deleted, or took back, while the phone was away is cleared then. The copy is written only from server answers. A line posted offline shows at once (Firestore's local write) and reaches the room when the phone is back, even if the page was closed meanwhile: since 2026-12-16 the SDK runs with a disk cache (IndexedDB, multi-tab), so the waiting write is kept and sent the next time the app opens in that browser (private browsing falls back to the memory cache and loses it on close). The disk cache also means a snapshot marked `fromCache` can now hold stale room data, not just nothing; that is why the copy is still written only from server answers (`heard`), and a cache snapshot only ever adds to it.
- **Table, Narrator.** Deleting an entry adds its id to the kept list as well as the in-memory `gone`. On joining the room the list is loaded into `gone`, and the first publish deletes those documents. An id comes off the list when its delete succeeds, or when the server (not the local cache) shows the room does not have it.

## Firestore rule additions

A proposal; `firestore.rules` is untouched. In the B6 block (`B6-rules-proposal.md`), the player arm of `allow update` becomes notes or thread, each limited to the player's own key:

```
allow update: if isSignedIn() && (
  (roomNarrator(roomCode) == request.auth.uid && validVisibility(request.resource.data))
  || (
    journalReader()
    && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['notes', 'thread'])
    && request.resource.data.get('notes', {}).diff(resource.data.get('notes', {}))
         .affectedKeys().hasOnly([request.auth.uid])
    && request.resource.data.get('notes', {}).get(request.auth.uid, []) is list
    && request.resource.data.get('thread', {}).diff(resource.data.get('thread', {}))
         .affectedKeys().hasOnly([request.auth.uid])
    && request.resource.data.get('thread', {}).get(request.auth.uid, []) is list
    // Short lines, a short list: 40 lines of 280 characters stays well under a document's 1 MB.
    && request.resource.data.get('thread', {}).get(request.auth.uid, []).size() <= 40
  )
);
```

Reads need nothing new: the thread lives on the document, so whoever may read the entry reads its thread. The Narrator's arm already allows any write, which covers the Narrator removing a player's line. `gaslight/scripts/journalshare.js` `playerMayUpdate` mirrors the player arm and the tests hold it to it. Line length cannot be checked per item in rules without a loop; the apps cut lines to 280 characters.

## Choices the spec did not settle

- **Thread or notes.** Notes stay exactly as they were (each person's notes under their own key, shown to whoever reads the entry; added on the table). The thread is a separate field of one-line remarks with the poster's name in front, shown under the notes. The phone shows notes read-only and posts to the thread; adding notes from the phone was not asked for.
- **Who posts.** Anyone who can read a shared entry, and the Narrator. Nobody on a Narrator-only entry (it has no room document). The Narrator's Player view reads the thread and posts nothing.
- **Who removes.** A player their own lines; the Narrator anyone's (moderation). No editing of a posted line.
- **Size.** 280 characters a line, the newest 40 lines per writer per entry; older lines drop off silently.
- **Hiding an entry with a thread.** The room document is deleted, as in B6. The thread is kept on the Narrator's entry (`foldRoomThread`), shown again with the room's lines if the entry is shared again, but not written back up: the lines are other people's and only the writer files under their key. Players do not see the kept lines after a re-share.
- **Where it shows on the phone.** A Journal section on the Party panel, above Handouts. Party Shows still arrive through the handout popup (B6); one-player Shows pop through the same popup and an OS notification.
- **Which apps cache.** Only the Companion keeps an offline copy of room entries: the table has no service worker and does not open offline. A table player whose connection drops keeps the entries the listener already holds.
- **Kept deletions** live in the Narrator's browser per room, not in the saved table. A table deleted from on one computer and opened on another before reconnecting does not carry them.

## Check by hand

Two browsers (Narrator, player signed in as someone else) and a phone with the Companion signed in as the player, all in one room.

**VTT, Narrator**
1. Share an entry with the party. Open it: a Thread block sits under the notes with a Post field. Post "Who wrote this?"; it shows with your speaker name.
2. Share another entry with the player only. Its Thread works the same.
3. A Narrator-only entry has no Thread block. Player view shows the thread on party entries with no Post field.
4. Remove a player's line (the x on it): it leaves every screen.
5. Hide an entry that has lines. Share it again: your card still shows the old lines; the player's card shows only new ones.
6. Offline deletion: turn the network off (devtools), delete a shared entry, reload the page, turn the network on and rejoin. The player's journal loses the entry within a few seconds.

**VTT, player**
7. The shared entries list as in B6. Each has a Thread with a Post field; post a line, the Narrator sees it.
8. Your own line has an x; other people's do not.

**Companion phone**
9. Party panel: a Journal section lists the party entry and the one shared with you, in the Narrator's order, with a "For you" tag on yours. A second player's phone does not list yours.
10. Open one: body, notes (read-only), Thread. Post a line from the phone; the table shows it with your character's name. Remove it with the x.
11. Narrator presses Show on your one-player entry: the phone pops it up with a notification. Reload the phone: no replay.
12. Offline: open the journal online once, put the phone in airplane mode, reload. The Journal section still lists the entries. While it is offline, the Narrator deletes one entry and edits another. Turn the network back on: the deleted entry leaves the list and the edit shows.
13. Post a line while offline: it shows at once; back online, the table receives it (page kept open).
14. After the update the Companion loads `arc20-v70` (Application tab, Cache Storage) with the three journal files in it.

## Follow-ups 2026-11-11

- **The VTT journal search reads the thread.** A search now matches a thread line's text or its writer's name, as well as the title, body, folder and notes. It searches only the lines the screen shows (`threadOn`), so a kept thread on an entry no longer shared is not found. `journalMatches` in `gaslight/scripts/journalshare.js`; `journal.js` `matches` calls it. The Companion has no journal search, so nothing changed there.
- Tests: `gaslight/tests/followups-2026-11-11.test.mjs`.

Check by hand:

1. Narrator: on a shared entry, post "Who wrote this?". Type "wrote this" in the journal search: that entry is listed. Type your speaker name: it is listed too.
2. Hide the entry (Narrator only): the same search no longer finds it by the line.
