# The journal

Moved out of [the README](../README.md) in batch 17 (G6.3), unchanged. A name in bold
such as **One look** is a section heading; the README's index says which file holds it.

## The journal

Entries group into folders, the same way scenes do: **drag one onto another and
they become a folder**, drop one on a folder header to join it, drop one on the
list to take it out. Filing works identically in both places on purpose — a
narrator should not have to learn it twice — and a folder is a plain string on
the entry, so it exists exactly as long as something is in it.

Filing two entries together moves the dragged one beside the one it landed on.
Leaving it where it started would put a folder's contents in two places in the
list.

**Search is the other half, and past a couple of dozen entries it is the bigger
one.** Folders answer *where did I put it*; search answers *what did I call
it*. It reads titles, bodies, folder names, the notes underneath and the
thread lines shown under a shared entry (their text and who wrote them). While a
search is running **every folder opens**, because a hit hidden inside a shut
drawer is a search that looks broken. Escape clears it.

**Drag a folder onto a folder to nest it**, and onto the list to bring it back
out — the same gesture that files an entry, because nesting should not need
somebody to know that a slash means something. Everything under it comes along,
and the block lands inside its new parent rather than wherever its entries
happened to sit. A folder cannot go inside its own child, which would cut the
branch off the tree it is joining.

**Renaming names a level; it does not move one.** Only the first level of what
you type is taken, so a slash typed into the field cannot silently re-file the
folder somewhere else. Moving is dragging, which is a gesture you can see.

**The path rules live in `folders.js`, with no DOM, and they are tested.** That
is not tidiness — it is because they went wrong once, in a way worth
remembering:

> Typing `/` made a level whose name was the empty string. Collapsing that row
> put `''` into the set of shut folders — and **every top-level folder's parent
> is `''`**. One blank row, collapsed, hid every folder on the board and
> everything in them. Nothing was deleted; a refresh brought it all back. It
> looked exactly like data loss, which is worse than being deleted loudly.

Two rules kill the whole class, and both are pinned by assertions: **a path is
cleaned on the way in**, so a blank level cannot exist; and **an empty parent
contains nothing**, so "top level" is not a folder and can never be shut.
Paths already saved are cleaned when the table loads, so a journal that caught
this heals itself.

**Folders nest, with `/` between the levels.** "Act One/The Inn" is The Inn
inside Act One — the same trick a file path uses and for the same reason: a
folder is still one string on the entry, so there is no tree to keep in step,
no orphan when the last entry leaves a level, and every table saved before
nesting existed is already a valid one-level path. A level with nothing filed
directly in it still gets its own row, or its children would appear at the top
with a slash in their names. Renaming a level carries everything beneath it;
shutting one shuts everything under it; and the count on a row is everything
at or below it.

**Folders sit in the order you put them**, by first appearance rather than
alphabetically — which alphabetical happens to get right for "Act One, Act Two"
and badly wrong for "Prologue, Chapter 1, Chapter 2". Drag a folder by its
header to move the whole block; dropping it on Unfiled sends it to the end,
since Unfiled is always last.

**Renaming is a mode you enter on purpose**, behind the pencil on the header.
An always-editable name fought everything else the header does: a click meant
to collapse put a caret in it, and a drag selected the text instead of moving
the folder.

**A drag never starts from inside a field.** A card carries a title you can
rename and a body you can type in, and the browser hands a drag begun there to
the nearest draggable ancestor — so `draggable="false"` on the child is not
enough, and the drag has to be refused at its source. The scene strip had the
same bug for the same reason.

The journal is the narrator's: a player files nothing and drags nothing. Their
notes on an entry are still theirs.

### Narrator or Party

Built 2026-10-14 (G2.1). Written, parsed and tested, not observed.

**Every entry is the narrator's until they say otherwise.** The pill on an
entry's header reads *Narrator* or *Party* and flips between them. It is always
shown rather than faded in on hover like the delete, because which entries the
table can read should be visible at a glance, not one hover at a time.
`visibility` is `'narrator'` or `'party'`, and anything else, including no field
at all, reads as `'narrator'`. That default is the whole point: a table saved
last month must not start handing out its secrets because a field it never had
is missing. The rule lives in `journalshare.js`, with no DOM, and it is tested.
Entries kept from the generators carry no `visibility`, which reads as
narrator, which is right.

**A player, and Player view, list only the party's entries.** Before this a
player in player mode saw every entry on that device, read-only. Player view
counts as a player for the usual reason: a preview that shows more than a player
sees is not previewing anything. Player view is read-only too and hides *+ New
entry*, which only ever made a card a player could not type in.

### In the room

**Party entries reach the room.** In a live room the narrator's party entries go
up to `rooms/{CODE}/journal/{entryId}` and every player's journal lists them,
read-only, ahead of anything in their own table. Narrator entries never leave
the narrator's browser, so there is nothing in the room for a rule to guard.
The folder path travels with a shared entry, so the player's list groups the
same way; a folder's *name* is therefore as readable as the entries in it, and
folders that hold only narrator entries never leave.

    rooms/{CODE}/journal/{entryId}
      title, body, folder, order      the narrator's
      notes: { [uid]: [note, ...] }   each person's own notes, under their uid
      by, at                          who wrote it last, and when

**Notes are a map keyed by uid, not one list.** One list with several writers is
a race: two players add a note at the same moment, each writes back the list
they read, and one note is gone. With a key each, a player writes
`notes.<their uid>` by field path. That is the only thing the rules let them
touch, and nobody else's notes are in the write. The narrator's own notes sit
under the narrator's uid on the same terms — so they go to the players with the
entry — and the narrator's entry write is a `setDoc` with `{ merge: true }`
that names only that key. A replace would wipe every player's notes each time
the narrator fixed a word.

**The narrator sees everyone's notes**, mixed into the entry's own in time order
(`at`, a new field on notes; older notes sort first). They can remove any of
them, which is moderation rather than authorship. A player can remove only
their own, and the rules agree (see **Firebase rooms**).

**Taking an entry back deletes its room document, and keeps the notes first.**
The players' notes are copied into the narrator's own journal before the
document goes, so taking a handout back does not lose what the table made of it,
and sharing it again brings the notes with it. This also happens on reconnect
for an entry taken back while offline. If the entry was also handed out, its
handout is withdrawn too (`revealed: false`), so it leaves the phones' Handouts
list.

**Writes wait for the typing to stop.** The autosave already notices every
change, so it calls `publishJournal()` beside `publishBoard()`. That compares a
fingerprint per party entry and writes only what differs, 2.5 seconds after the
last change. A paragraph typed into a shared entry is one write, not one every
two seconds. Reconnecting compares against what the room already holds, so a
reload into an up-to-date room costs no writes at all.

**A repaint keeps what you were typing.** The journal now repaints when somebody
else acts, and a repaint replaces every field. `renderJournal()` puts back the
focused field's text, caret and focus, or a note half-written when another one
lands would be a note lost. The narrator's journal repaints only when *someone
else's* notes change, never on the echo of their own write, which would pull
the field out from under their typing.

**What it leaves alone.** A room document whose id this table has never had is
not deleted. It may belong to another table opened in this room last week, and
deleting it would delete the notes players wrote under it. **A player's view of
room entries is not saved**: offline, a player sees only their own journal. A
saved copy would be one nobody can take back.
