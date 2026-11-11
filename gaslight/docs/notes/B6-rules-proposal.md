# B6: Firestore rules proposal, per-player journal entries

A proposal only. `firestore.rules` is edited in batch 16, not here. This replaces the `match /journal/{entryId}` block inside `match /rooms/{roomCode}`.

## What the app writes (batch 6)

`rooms/{CODE}/journal/{entryId}`: `title`, `body`, `folder`, `order`, `visibility`, `by`, `at`, `shownAt` (only after a Show), and `notes: { [uid]: [note, ...] }`.

- `visibility` is `'party'` or `'player:{uid}'`. A Narrator-only entry is never written; hiding an entry deletes its document.
- The Narrator's listener reads the whole collection.
- A player's listener queries `where('visibility', 'in', ['party', 'player:' + uid])` (`roomQueryValues` in `scripts/check20/journalvis.js`). Firestore checks a query against the rules by its constraints, so this query is allowed by the read rule below and a plain collection read by a player would be refused.
- A player writes only `notes.<their uid>`, by field path.

## The block

```
match /journal/{entryId} {
  // Who may read one entry: the Narrator, anyone when it is the party's,
  // and the one player it names when it is theirs. The same rule as canSee
  // in scripts/check20/journalvis.js.
  function journalReader() {
    return isSignedIn() && (
      roomNarrator(roomCode) == request.auth.uid
      || resource.data.get('visibility', '') == 'party'
      || resource.data.get('visibility', '') == 'player:' + request.auth.uid
    );
  }

  allow read: if journalReader();

  // Only the Narrator creates, deletes, shares, re-shares or Shows.
  allow create, delete: if isSignedIn() && roomNarrator(roomCode) == request.auth.uid;

  // The value written must be one of the two shared forms. A Narrator-only
  // entry has no document, and a typo must not make one everybody can read.
  // (Applied to the Narrator's own writes too; see the update rule.)
  function validVisibility(d) {
    return d.get('visibility', '') == 'party'
      || d.get('visibility', '').matches('player:[^/ ]{1,128}');
  }

  allow update: if isSignedIn() && (
    (roomNarrator(roomCode) == request.auth.uid && validVisibility(request.resource.data))
    || (
      // A player who can read it...
      journalReader()
      // ...changes nothing but `notes`...
      && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['notes'])
      // ...and inside it, nothing but their own key...
      && request.resource.data.get('notes', {}).diff(resource.data.get('notes', {}))
           .affectedKeys().hasOnly([request.auth.uid])
      // ...which holds a list, as the app writes it.
      && request.resource.data.get('notes', {}).get(request.auth.uid, []) is list
    )
  );
}
```

Add `&& validVisibility(request.resource.data)` to the `create` arm as well when this lands, so the Narrator cannot create a document with no visibility.

## Notes for batch 16

- **Old documents.** A document written before batch 6 has no `visibility`. Under this block a player cannot read it until the Narrator's table publishes once (its payload now carries `visibility`, so the plan rewrites it). Opening the table as the Narrator in each live room before deploying the rules is enough.
- **`shownAt`** is written with `serverTimestamp()` by the Narrator. Players cannot touch it (the `notes`-only arm), so a player cannot Show an entry to themselves or anyone else. `tests/b6-journal-share.test.mjs` checks the same thing against `playerMayUpdate`.
- **Notes from an earlier audience.** When an entry moves from the party to one player, the other players' notes stay in the document under their keys. They can no longer read the document, and the one player can read those notes. That is the app's choice (see `B6-journal-share.md`), not a rules question.
- **Handouts.** A party Show still uses `rooms/{CODE}/handouts` and the room document's `handoutPopup`, both readable by every member. A one-player Show never touches them. The existing `handouts` rule needs no change for batch 6.
- **Check in the emulator** that the player's `in` query passes the read rule and that a plain collection read by a player is refused. If the `in` form is refused, the fallback is two listeners, one per value, each an `==` query (a small change in `startJournalSync`).
- The catch-all at the bottom of the file still allows any signed-in account today; this block only bites once that becomes a deny (Stage 2 in the rules file's own comments).
