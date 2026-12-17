# Rooms, sync and saving

Moved out of [the README](../README.md) in batch 17 (G6.3), unchanged. A name in bold
such as **One look** is a section heading; the README's index says which file holds it.

## One name for a table

There were two, side by side in the same bar, saying different things about the
same table: a header reading **Untitled Table** because nobody had ever edited
it, and a badge reading the room's real name.

The header one was the leftover. Offline it is the only name there is and it
names the save file, which is a real job. In a room the name everybody sees is
the room's - it is in the lobby and in every other player's badge - so a second
one beside it is noise with a different answer.

**The room's name is the table's name.** `syncTableName()` decides it in one
place, and the room wins whenever there is one: load a table called "Act Two"
into the room "Bogun Nogus" and it is still Bogun Nogus to everyone else, so
showing "Act Two" here would be this screen disagreeing with the five others.

### Renaming it renames the room

One name means editing it edits the thing it names. Offline that is this table;
in a room it goes up to the room document, so the lobby and everybody's badge
follow. On blur rather than per keystroke, because a write per letter is a write
per letter.

**A player cannot.** The room is the narrator's, and a player typing in their
own header should not rename the table for five other people. The field is
read-only for them and says why, rather than accepting what they typed and
quietly dropping it.

### What the badge says now

Not the name - the header has that. What is left is the thing the header cannot
say: whether this is a guest account, or offline, or a room code that does not
exist. The header says what the table is called; the badge says what state the
connection is in.

## Joining by link

The join flow was: read six characters out over voice chat, and have everybody
type them into a lobby. Every step of that is a chance to mishear a letter,
which is why the code alphabet has no `O`, `I`, `0` or `1`, and that is a
workaround rather than a fix.

**Invite** in the room badge copies a link. Paste it in Discord and anyone who
clicks it is in the room.

The URL shape already worked (`table.html?room=ABC123&mode=player`); what was
missing was any way to get one. `inviteUrl(code, href)` takes the page's own
address rather than reading `location` itself, so it can be reasoned about and
tested without a browser.

Two things it is careful about:

- **It always points at player mode.** A narrator sharing their own address
  would hand out the build tools, the monster book and the lighting to everyone
  who clicked, and that is not a mistake anybody notices until somebody has
  moved the map.
- **It drops the query string before swapping the filename**, or a narrator
  sharing from inside their own table would send a link with two rooms in it.

The clipboard can fail: it needs a secure context and permission, so a refusal
falls back to putting the link on screen to be copied by hand, rather than
losing it with a shrug.

### What Discord shows

`og:` tags on both pages. They cannot name the room: a preview is fetched by a
crawler that never runs the page's script and sees only the static head. What
they can do is stop a bare URL reading like a phishing link in a channel, which
is what an unadorned address looks like to everyone who did not send it.

A player following the link with no character on that device lands in the
creator rather than at a dead end. That has been true since the creator was
offered to players; the link is what finally makes it the common path.

## How many people can be in a room

There is no cap in the app, and Firestore's own limit (a million concurrent
listeners on a database) is not a number this will ever meet. So the question
is really "what does it cost", and that has no answer from the architecture
diagram: it depends on how much the narrator moves things, how much the party
talks, and how many screens are reading it.

So the app **measures it**. Settings → Room shows reads and writes since the tab
opened, the rate, how much of today's free allowance is left at that rate, and
the share per screen. `quota.js` wraps `window.__arc` once at boot rather than
calling a counter at each of the dozen places that read or write, because a
counter sprinkled through call sites undercounts the moment somebody adds a
thirteenth, and a meter that undercounts is worse than no meter.

Newer costs are written beside the features that spend them: a signed-in
player's character and the journal under **Firebase rooms → What a signed-in
player costs**, and pre-loading under **Scenes → Up next**.

### What a change costs

| | writes | reads |
|---|---|---|
| The narrator changes the board | 1 | 1 per player |
| Somebody sends a chat message | 1 | 1 per screen |
| A player moves their own token | 1 | 1 (the narrator), then a board publish |
| Somebody adds a reaction | 1 | 1 per screen |
| Somebody joins | - | ~100 (the chat backlog, the board, the pile) |

**Reads scale with people. Writes do not.** Every listener gets its own copy of
every change, so one more screen is one more read per change, while the writes
are the narrator's alone. That asymmetry is the whole answer, and the per-screen
figure in the panel is what you multiply.

### The arithmetic, for a sense of scale

A four-hour session with five players, guessing generously at a busy fight:
roughly 1,800 writes and 9,000–10,000 reads. Against the free tier's day:
50,000 reads, 20,000 writes: that is about **five such sessions a day**, and
reads run out first.

Doubling the party roughly doubles the reads. Twenty people at one table is
possible and would spend most of a day's reads in a single session.

**Do not trust those numbers.** They are an estimate written by someone who has
not run your table; the panel exists precisely so you can replace them with
measurements. Press *Start again* at the top of a fight and look at the rate
after ten minutes.

### What actually spends the budget: nobody doing anything

The estimate above is of *play*, and play is not the biggest line.

`scripts/active-sheet.js` keeps a **presence heartbeat**: every 60 seconds it
writes the whole player document (name, wounds, mana, gold, XP, class) with a
fresh `serverTimestamp()`, whether or not a single field has changed. Because
the timestamp always differs, every beat is a genuine document change, and
every genuine change is delivered to every screen listening on
`rooms/{CODE}/players`: the narrator, and each player's own app.

Five phones, one narrator, four hours:

| | |
|---|---|
| writes | 5 phones × 60/hour × 4 = **1,200** |
| reads | 1,200 beats × 6 listeners = **7,200** |

That is a table where nobody has moved a token, rolled a die or said a word. It
is roughly the whole play estimate again, spent on saying "still here" sixty
times an hour.

**This is checkable, and worth checking before believing any of it.** Sit in a
room with one phone connected, touch nothing for ten minutes, and watch
Settings → Room. The prediction is that reads climb by about one per minute per
connected phone and nothing else moves. If they climb faster, the heartbeat is
not the whole story and the rest of this section is wrong.

**Fixed**, in `scripts/active-sheet.js`. The beat now fingerprints what it is
about to say - the payload *without* the timestamp, which is the trick, since a
server timestamp differs every time and would make every beat look like news -
and writes only when a number has actually moved, or when the five-minute
liveness write falls due. Joining still writes at once, so the table sees you
arrive.

It checks every 30 seconds rather than every 60, which is free and makes a real
change show up *faster* than it used to. The cost is that presence is accurate
to five minutes rather than one. An idle player goes from 60 writes an hour to
about 12, and the reads that followed every one of those go with them.


### The limits that actually bite, in order

0. **The presence heartbeat**, now that it writes only on a real change. It
   cost the same whether the table was playing or idle, and was the one thing
   on this list that went away by changing a rule rather than a budget.
1. **Daily reads**, as above: and note the quota is one budget for the whole
   Firebase project, shared by every room, not an allowance per table. Two
   tables running at once draw from the same 50,000.
2. **The board document's 1 MiB cap.** Items, layers, characters and the
   initiative order all travel in one document, so this is a limit on how much
   is *on a scene*, not on how many people are watching it. The publisher
   already warns as it approaches.
3. **About one sustained write per second to a single document.** The board is
   one document and `publishSoon` debounces to 450ms, so a long continuous drag
   can outrun it. It shows up as latency rather than as an error.

None of those is the number of people, which is the thing worth knowing.

### Stress testing it

`?guest=1` on the link joins with an anonymous account instead of a real one,
which is what makes a second, third and fourth browser one step each rather
than a sign-in each. Open the invite link with `&guest=1` on the end in as many
windows as you want to test, then read the panel.

The thing to watch is the *rate*, not the total: a total says how long the tab
has been open and a rate says what the table costs.

## Losing a table, and not

**Nothing deletes a stored table on a failure to read it.** That sentence is
here because the opposite used to be true: `restore()` responded to an
unreadable table by dropping it, reasoning that a stored table you cannot read
is worse than none. It is not. A parse error, a half-written value, a schema
the reader has not caught up with: all recoverable, and none of them survive
being thrown away. It cost a narrator nineteen scenes.

Three keys now, and one extra write per session:

| | |
|---|---|
| `gaslight.autosave` | the live table, written every two seconds |
| `….prev` | how it was when this session opened |
| `….broken` | anything that would not load, kept for inspection |

`.prev` is written **once, at boot, before this session writes anything**. That
is the failure the two-second autosave otherwise makes permanent within two
seconds: a session that goes wrong can always get back to how it started.

On a failure the table is moved to `.broken`, `.prev` is tried, and the
narrator is told, including that nothing has been deleted. From the console:

    gaslight.stored()     what survived, and how big
    gaslight.recover()    try the unreadable copy again, printing the real error

**A quota failure is visible.** It used to warn once to a console nobody was
reading and go quiet, so a table that had stopped saving looked exactly like
one that was saving fine, right up until a reload.

## Saving

`Save` downloads the whole `state` as JSON, minus the current tool selection.
`snapshot()` calls `syncActiveScene()` first, so the file never carries a stale
copy of the page you are looking at.

`Load` takes both shapes a file can arrive in. A table saved since scenes
carries `scenes[]`; anything older is one map at the top level and becomes a
one-page table, so neither is a special case downstream. `migrateScene()` runs
per page either way: layers gain `type`/`narrator`, strokes gain their anchor,
v1 `light` items are dropped, and the id ceiling is computed across **every**
scene: or a new item on page one could be handed an id page three is already
using. D&D-style characters still become Check20 shells.

## Offline

Found by reading the code, 2026-12-05 (a player asked: will my edits be sent
when I am back online, and can I close the browser?). Not seen on two devices.

**What the browser holds.** The table itself: the autosave writes it to
localStorage every two seconds while it changes, and once more as the tab
closes. Firestore (`scripts/firebase.js` opens it with
`initializeFirestore` and a persistent, multi-tab cache) keeps its queue of
waiting writes **in IndexedDB**, since 2026-12-16 (before that, in the page's
memory only). A write made while the link is down does not fail: it waits, and
goes out in order when the link is back. Close the page and it is still
waiting: the next time the app opens in that browser, as the same user, it goes
out. If the disk cache cannot start (private browsing, IndexedDB blocked) the
file logs a warning once and falls back to the old memory cache, and then a
closed page does lose the queue, as the rows below say for that case.

**While the link is down.**

| Change | Kept here | Sent when back | If the page is closed first |
|---|---|---|---|
| Narrator: the board | The table (autosave) | The waiting write goes out; on the online event the board is sent again | Sent when the Narrator reopens the room (the first publish sends the whole board) |
| Narrator: journal entries, deletions | The table; a deletion also in a per-room list in localStorage | The waiting writes go out; the plan is run again on the online event | Sent on reopening: the room's first snapshot runs the plan again |
| Player: own character | The table, with the edit stamps | The waiting write goes out; on the online event the character, summary and Narrator's copy are sent again | Sent on reopening: the stamped edits are merged with the cloud copy and win where newer |
| Chat lines | The table's log | The waiting line goes out | Kept by the browser and sent when the app is next opened here (with the memory fallback: lost to the room) |
| A player's token move, note or flip | The token's place in the table | The waiting write goes out (the last position) | Kept by the browser and sent when the app is next opened here (with the memory fallback: lost until the player moves again) |
| A player's note or thread line on a shared entry | Nowhere but the waiting write | The waiting write goes out | Kept by the browser and sent when the app is next opened here (with the memory fallback: lost) |

Reading is the other way round: nothing arrives while the link is down, and the
table shows the last board it had. Firestore catches the listeners up when the
link is back.

**Why the badge used to say little.** A write waiting for the network never
fails, so the Narrator's badge sat on "Sending" and a player's on "Live" for as
long as the link stayed down. The badge now reads Offline when the browser's
`navigator.onLine` is false (and on the `offline` event), and "Offline" is also
what a listener error marks. The hover text says what is kept and what is lost.

**When the link comes back** (the `online` event, wired in `startSync`):
`resume()` in `scripts/sync.js` clears what the board, the next-scenes list
and the turn order last sent, so they go again, and then each module sends what
it holds once, the way a change would:

- the Narrator's board (`publishBoard({ now: true })`);
- the journal (`resumeJournal`), and the player's own character with its
  summary and the Narrator's read-only copy (`resumeMyCharacter`);
- any listener that was given an error is attached again, because Firestore
  does not recover a listener that has been given an error: `startSync` for the
  room, board and moves, and `resumeJournal`, `resumeMyCharacter` and
  `resumeChat` for theirs. Plain loss of network is not an error; those
  listeners catch up by themselves.

A player's token move is not sent again on reconnect: that would stamp the old
position as new and could undo a move the Narrator made meanwhile.

**Closing the page is safe (2026-12-16).** `scripts/firebase.js` gives
Firestore `persistentLocalCache` with `persistentMultipleTabManager`, so the
queue survives a close and a table tab and a Companion tab share one cache.
Both apps load that file, and it is the only place Firestore is opened. A
cache snapshot can now carry old room data, so readers that act on a first
snapshot wait for a server answer (`metadata.fromCache` false) first: the
journal copy (`heard`) and the room's turn note in `sync.js`. Waiting writes
belong to the browser profile and the signed-in user; clearing site data or
signing in as someone else drops them.

## Next: a shared room, without a bill

**Status, 2026-10-19:** steps 1–3 are built (see **Sharing a map**), and step
4 was built 2026-10-15 as G2.4 (see **Scenes → Up next**). Step 5 stays
deferred. Kept for the reasoning.

**Decided 2026-09-27: free is the requirement, not the preference.** *"Not
paying is always better, especially in the long run."* So Blaze billing is off
the table as a dependency. `storage.js` and `storage.rules` stay written and
idle: an option for someone else's deployment, never a thing this one needs.

Two things are already settled and should not be reopened:

- **Players see the same image the narrator dropped, at the quality it was
  dropped at.** Downscaling to afford postage is not on.
- **A local-only map is useless.** A map only the narrator sees is a notepad.

### The plan, in order

Each step is worth doing on its own, and each makes the next one smaller.

**1. Player-side cache.** Whatever carries the bytes, a player keeps what they
receive in their own IndexedDB, keyed by a hash of the content. A map then
transfers **once per player, ever**: a reconnect costs nothing, a second
session costs nothing, and a narrator dropping for a moment does not blank
anyone's screen. `mapstore.js` already does this job for the narrator; the
player side is the same store with a hash for a key.

*This is the failsafe, and it is first because it makes every later step
cheaper and is the thing that survives whichever transport wins.*

**2. Scene sync.** A map cannot reach a player until the scene does. The
field-ownership table under **Firebase rooms** has map state marked *"new;
needs its own subcollection"* and that is still the gap. Everything else
(chat, encounter, players) already syncs; scenes are the missing row.

*Nothing about maps is testable at a table until this exists, so it comes
before either transport.*

**3. Chunked Firestore, full quality.** A document caps at 1MB and base64
inflates by a third, so a 3MB map is five or six documents under
`rooms/{code}/maps/{sceneId}/`. **No downscaling**: chunking carries full
quality, in pieces. Spark allows 1GiB stored, 10GiB/month egress and 50K reads
a day; six chunks read by five players is thirty reads. `firestore.rules`
already governs that path, so there is no new rules file and no new product.

*Cost: nothing. Limit: about 340 maps at 3MB before the 1GiB runs out, and a
few seconds to load one the first time, which step 1 makes a once-ever cost.*

**4. Pre-load the next scene.** With 1 and 3, a scene's map is already in the
player's browser before the narrator switches to it, and the switch is
instant. This is what makes chunked transfer feel like no transfer at all, and
it is why step 3 does not need to be fast.

**5. WebRTC, if and when 3 runs out.** The narrator as host, a data channel per
player, signalled through Firestore. Free at any scale and any quality, and the
right end state for a system that never wants a bill. Two honest catches:
**TURN**: about one connection in six fails NAT traversal and needs relaying,
which is the one part that costs money or a server; and the narrator must be
online, though step 1 means a drop is survivable.

*Do not start here.* It is the hardest part, and 1 through 4 make it optional
rather than urgent.

### What this buys, and what it does not

At one table: free, full quality, works offline for the narrator, survives a
dropped connection. At ten tables: still free. Past about forty tables the
1GiB of Firestore storage is the wall, and that is when step 5 stops being
optional, or when a map gets a "shared by link" path that keeps big art out
of the database entirely.

## The lobby

`index.html`. Two doors:

- **Narrator**: create a room (name, welcome message, a six-character code
  to hand out), edit a room's name and welcome, or resume one. Entering opens
  `table.html?room=CODE&mode=narrator` with a room badge in the top bar.
- **Player**: enter a code, see the room's name and welcome message, then
  choose **Open the table** (`table.html?room=CODE&mode=player`) or **Open my
  sheet** (active-sheet, or character creation if there is no character yet).

Accounts are the website's Google sign-in via `ArcAuth`. `ArcAuth.require()`
is not used here: it assumes it is running on `companion/home.html` and
would redirect to a `home.html` that does not exist at the site root.

Rooms are the same documents narrator.html and active-sheet use, and the
localStorage keys match (`arc-room`, `arc-narrator-room`), so a room entered
here is the room those apps open too. Joining as a player mirrors
`completeJoin()` in `scripts/home.js`: it writes `players/{uid}`, posts the
arrival to the room's chat, and sets `arc-room`.

**Player view is a preview, and must stay one.** Anything gated on
`isPlayerMode()` has to be gated on `state.playerView` too, or the narrator's
preview quietly shows more than a player would see. The hover plate and the
initiative status pills both do; when you add the next thing a player should
not see, add it to both.

**A player makes their own character, here.** Following a link to a table used
to end in a toast saying to go and use a different app: a dead end at the
exact moment somebody is trying to join a game. Gaslight has had the whole
six-step creator all along; it was simply never offered to a player.

It takes `PLAYER_CHAR_ID` from the start, because that id is what binds a
character to its token, keeps an incoming board from replacing it, and tells
`publishMyToken()` which one is theirs. A player may make exactly one, and the
button goes away once they have it rather than refusing when pressed.

**Finishing it gives them a token.** A player has Select, Pan and Ruler and no
Token tool, so they cannot place one, and waiting for the narrator to notice
and do it by hand is not a welcome. One appears in the middle of what they are
looking at and is announced to the room; the narrator's map grows its own copy
from the move that follows, and from then on there is one token and one truth.
Abandoning the wizard offers it again rather than leaving an empty rail with no
way back.

**Player mode on the table.** Select and Pan only; the layers panel, save and
load, grid controls and the player-view toggle are hidden, and player view is
forced on. A player can drag only their own token. Signed in, their character
is their cloud character, loaded and followed by `charsync.js` (see **A
player's table changes go home**); signed out or offline, it is read from the
companion's saved state on the same device (`arc-active-sheet`) by
`fromActiveSheet()`, which is now a load through the shared shape rather than
an import.

**Live sync, built 2026-09-27.** `sync.js`. Until it, `onSnapshot` appeared
nowhere in this app: the room code was a badge and a lobby handshake, and
Gaslight looked multiplayer while being a single-player tool.

    rooms/{CODE}                   sceneId    which page is open
    rooms/{CODE}/board/{sceneId}   the board  items (maps among them), layers, grid, light
    rooms/{CODE}/moves/{uid}       one player's own token, written by them

**One document per scene, not one per item.** A board is 7KB for sixty tokens
and 34KB for twenty pencil strokes, nowhere near Firestore's 1MB cap; one
document means one listener, one write, and no chance of a player seeing half
an update. Heavy drawing is what would eventually push past it (200 strokes is
343KB), so the narrator is warned at 700KB rather than having a write fail
somewhere nobody is looking.

**The narrator owns the board; a player writes one thing.** Where their own
token is. That asymmetry is the entire conflict-resolution story, and it is
deliberate: two writers on one document needs merge rules, and a table does not
need them: the narrator is the authority, which is what a narrator is.

**`playerUid` on a token is the whole link.** The narrator matches a move to a
token by it; a player recognises their own token in an incoming board by it.
The handshake: a player says where their token is, the narrator materialises it
on the board, and it comes back to everyone on the next publish. From then on
there is one object and one truth, and the player only moves it. A player the
narrator has never seen gets a token rather than having their move dropped:
someone who joins should appear.

**The turn order travels.** A fight is the main event of a table, and `init`
was the narrator's private note: a player could see every token and had no
idea when to act. `groupEnemyTurns` rides along with it, because `init.turn`
indexes the *played* order, which is shorter than the list when the opposition
acts as one: sending the index without the setting that decides its meaning
would point at a different creature on each screen.

**A player gets a real scene to follow into.** The narrator's scene ids mean
nothing in a player's own table, and the first version set `state.sceneId` to
one of them directly, so `activeScene()` fell through to `state.scenes[0]` and
the autosave then wrote the narrator's board into the player's own first scene
and quietly overwrote it. `followScene()` makes an entry with that id, filed
under a folder called *The narrator*, and the player's own pages are left
alone.

**The badge says whether any of it is connected**: Live, Sending, Following or
Offline, beside the room code. Without it a failed sync looks exactly like a
quiet table, which is the worst way for this to fail, because you find out
when a player says "I can't see anything" twenty minutes in.

**Signed out is not offline.** The table used to say `offline` to both, which
told a player nothing and offered them nothing: and a player following a room
link has no reason to guess that signing in is the answer. Firebase failing to
load is offline; being signed out gets a **Sign in to join** button in the room
badge that signs in where you stand and reconnects on `arc:auth-changed`,
without a reload that would lose what is already on the map.

**Arriving frames what is on the board**: by its contents, never by copying
the narrator's camera.

This took two goes and the second reason is the interesting one. First the
board carried no camera at all, so a player reset to world origin on an
infinite canvas while the map sat thousands of pixels away: a board that had
arrived and applied perfectly looked exactly like sync being broken. Then the
board carried the narrator's camera, and that was still wrong, because **a
camera is a screen offset**. The same one shows a different part of the world
in a different-sized window, and a player's window is rarely the narrator's.
Copied into a window a third as wide it showed the leftmost third of the
narrator's view, which was the empty canvas beside the map.

Framing the content is viewport-independent: whatever the board holds ends up
on screen, at whatever size it takes. Once per scene, then the view is the
player's: one that snapped back every time the narrator panned would be
unusable.

**Two guards worth knowing about:**

- `applying`: writing a snapshot into `state` is itself a change, and a
  change is what triggers a publish. Without the flag a narrator's write would
  echo off a player and come back.
- A player's own position survives an incoming board. Taking the narrator's
  copy would drag the token back under their hand every time a snapshot landed
  mid-move.

**How fast the table sees a change, and how that went wrong.**

Publishing originally hung off the autosave alone, on the reasoning that it is
the one place already knowing "something is different", so no handler has to
remember to announce itself. That reasoning was right and the result was
unusable: the autosave **doubles its interval while nothing changes**, up to
sixteen seconds. That is exactly right for saving to localStorage and exactly
wrong for telling five people where a token went. Moving a token just after a
quiet stretch took **16.45 seconds** to reach the table.

Two things fix it, and the split matters:

- **A `pointerup` listener on the canvas calls `publishSoon()`.** Letting go of
  the pointer is the moment a change is finished, whatever the change was: a
  token dragged, a line drawn, a room cut, a door opened. One listener
  registered after the main handler catches every branch without any of them
  having to say so, and a pointer-up that changed nothing costs one fingerprint
  comparison and no write. **~450ms.**
- **The autosave stops backing off while a room is live.** It stays at two
  seconds, which caps how stale anything the pointer misses (a keyboard
  delete, a card edit) can get. **≤2.45s.**

| | before | after |
|---|---|---|
| drag a token | up to 16.5s | ~0.45s |
| delete with the keyboard | up to 16.5s | ≤2.45s |
| edit a card | up to 16.5s | ≤2.45s |
| switch scene | immediate | immediate |

**A map reaches the players by being sliced into Firestore.** See **Sharing a
map** below. A map left `local` still reaches nobody: that is what `local`
means, but there is now a button that changes it.

### What a player's browser is sent

Hiding something on screen is not enough when the board is one document every
player downloads whole. `shareableItems(items, layers, inOrder)` in
`tokennote.js` runs on the board before it is published (review fix,
2026-10-16; maps covered 2026-10-19):

- **Hidden layers stay off.** Anything on a layer that is switched off, marked
  narrator-only, or missing is left out. Maps are image items, so a map on such
  a layer stays off too.
- **Notes stay off unclaimed tokens** (see **A note on a token**).
- Two exceptions. A token a player has claimed always goes: without it the
  player's browser decides the narrator has never heard of them and
  republishes it. And a hidden **token** that is in the turn order goes as a
  bare marker `{ id, kind, layerId, charId?, foe? }`, because a player's
  screen works the order out from the tokens: which foes act as one group,
  and which are `???`, and with the token gone the grouping came out
  different there, the turn index pointed at somebody else, and the hidden one
  showed its name. `isEnemy()` in `initiative.js` reads `foe` for this.

The turn card for a hidden combatant is posted as `???` with a plain grey dot,
since the token's color would point at it; the narrator's own toast still
names it. A visible token's `hpMax`, `taken` and stat block are still in the
board; see **Known weak points**; that one needs a ruling.

**Not built yet**: tracked in [ROADMAP.md](../ROADMAP.md):

- A player switching scenes follows the narrator; they cannot wander.

The roster gate (`numbersVisible()`), presence (`players/{uid}`), the journal's
sync (G2.1) and a player's table changes writing back (G2.2) that used to be
listed here are built.

## Firebase rooms

`Gaslight/` and `companion/` are both subfolders of the same site, so they
share an origin. That means loading `../scripts/firebase.js` gives this app the
*same* signed-in session and the same Firestore project with no extra login. `window.__arc` exposes `db` and the Firestore helpers, and fires
`arc:firebase-ready` / `arc:auth-changed`.

Rooms require a real account: `__arc.isSignedIn()` excludes anonymous
sessions. Solo play must keep working signed out.

### Why several apps can write one room

Every write to `rooms/{CODE}` outside creation is an `updateDoc` with a small
payload, so Firestore merges at the **field** level and two clients writing
different fields never clobber each other. `narrator.js` and `active-sheet.js`
already rely on this. The invariant to preserve: **never `setDoc` the room
document without `{ merge: true }`.** Creation is the one exception.

Subcollections (`chat`, `loot`, `handouts`, `players`, `gifts`, `journal`)
key every entry by its own id, so they carry no clobber risk at all.

### Field ownership

| Field | Written by |
|---|---|
| room creation (the one `setDoc` on a room) | narrator.html, **Gaslight lobby** |
| `name`, `welcomeMsg`, `lastActivityAt` | narrator.html, **Gaslight lobby** |
| `narratorUid`, `status`, `gold`, `provokeLocked` | narrator.html |
| `typingNar` | narrator.html |
| `encounter[]` | **Gaslight**, from `encounter.js`, whenever the order changes; narrator.html's `syncEncounter()` only while Gaslight does not own it (below). `hp`/`maxHp` for a `player` only; every other combatant carries `defeated` and nothing else. `note` (the Narrator's) only on a token a player has claimed, which the board already carries. narrator.html no longer sends `pl` |
| `encounterOwner`, `encounterAt` | **Gaslight**, with every change to the order: `'gaslight'` and `Date.now()`. narrator.html skips its own encounter write while the owner is Gaslight, the mark is under **15 minutes** old and the order is not empty. A plain number because `clean()` would flatten a server timestamp, and seconds of clock skew do not matter at 15 minutes |
| `encounterRound`, `encounterTurnIndex` | **Gaslight**, narrator.html *and* active-sheet: players advance their own turn, and Gaslight reads it back |
| `characters[]` (cast) | **Gaslight** writes the party's minions, with their wounds read across every scene (`itemsEverywhere()`); narrator.html wrote its NPCs |
| `handoutPopup` | narrator.html, **Gaslight** (Show everyone) |
| `nextSceneIds`, `nextMapIds` | **Gaslight** narrator, only when the marked list changes (see **Scenes → Up next**) |
| `lastReaction` | narrator.html, active-sheet |
| `board/{sceneId}`, `maps/{mapId}` (+ `parts/{i}`), `moves/{uid}` | **Gaslight**: the narrator the board and maps, each player their own move. See **Live sync** and **Sharing a map** |
| `journal/{entryId}` (`title`, `body`, `folder`, `order`, `by`, `at`) | **Gaslight** narrator: party entries only, with `setDoc(…, { merge: true })` naming only the narrator's own notes key |
| `journal/{entryId}.notes.{uid}` | that uid's own browser, by field path; the narrator may remove any |
| `handouts/journal-{id}.revealed` | **Gaslight** sets it `false` (`withdrawHandout()`) when the entry is set back to Narrator or deleted; the document stays, as narrator.html's own Hide does |
| `chat/{id}.removed` | narrator.html, **Gaslight** (a narrator's delete, `removeRoomMessage()`) |
| `players/{uid}` | all through `playerSummary()` in `scripts/check20/shape.js`: active-sheet (heartbeat, with its fingerprint-before-write), Home (create and join), the **Gaslight lobby** when a player joins, and **Gaslight player mode** (`charsync.js`) when the table changes their vitals. Carries `charId`, `xp`, `species`, `classKey`, `pathName`, `talentName` and `conditions` besides the old fields, every one with a value |
| `users/{uid}/characters/{id}` | the owner's sheet (whole, schema 2 via `cloudRecord()`), the owner's **table** (vitals only, patched onto the newest copy). Each write names its `device` |
| `chat/{id}`, `loot/{id}`, `handouts/{id}`, `gifts/{id}`, `reports/{id}` | any, per-document ids; `reports/` only through `arcSubmitReport()` |

Gaslight reads everything and writes only its own rows.

**The journal's rule**, in `firestore.rules` inside `match /rooms/{roomCode}`,
next to `board`, `maps` and `moves`: any signed-in account reads; only the
narrator creates and deletes; the narrator updates anything, and a player only
`notes`, and inside it only their own key, which must be a list: exactly the
field-path write `noteUpdate()` makes. `playerMayUpdate()` in
`journalshare.js` mirrors the rule in JavaScript so the tests hold the
document's shape to it. **Not enforced yet, in practice**: the catch-all
`match /{document=**}` at the bottom still allows any signed-in read and write,
and in Firestore any rule that allows wins. This block is what holds once Stage
2 turns the catch-all into a deny. It has not been run in the emulator or the
Rules Playground; paste it there before publishing, and try a player update
that adds `notes.<uid>` and an attempted edit of `title`.

### Constraints

- **Cadence.** The 2-second localStorage autosave must not become a Firestore
  write. Room sync is event-driven and debounced, as `debouncedRoomSync()` in
  active-sheet already does.
- **Document size.** Firestore caps a document at 1MB. Room cells are cheap,
  pencil strokes on a large map are not, so map state belongs in a
  subcollection rather than in the room document.
- **Security rules** are kept in `firestore.rules` and `storage.rules` at the
  site root and published from the Firebase console. Confirm what a narrator
  uid is allowed to write before building against these fields, and remember
  the catch-all at the bottom still allows everything until Stage 2.
- **Offline.** Firebase is additive. The table must stay fully usable with no
  network and no account.

### What a signed-in player costs

Per table player, signed in, with the table writing their vitals back
(G2.2):

| When | Reads | Writes |
|---|---|---|
| Arriving | 1 (`players/{uid}`) + 1 (the character); +N to list the account only if neither id is known | 1 summary |
| A burst of vitals changes | 0 | 1 character + at most 1 summary |
| The phone changes the character | 1 at the table | 0 |
| The table changes it | 1 at the phone (if open) | 0 |
| Idle | 0 | ≤ 12 summary writes/hour (five-minute liveness) |

The `players` listener at the narrator and every phone reads each summary
write once, as before. A four-hour session with 40 bursts of damage or
conditions is about 80 writes per table player and 40 reads on their phone.
The phone's own cloud pushes are unchanged in ceiling (≤ 30/hour) and lower in
practice, since an unchanged sheet no longer pushes. A table player with their
phone also open writes presence twice (12 + 12 an hour); not worth a protocol.

Journal sync, for the same table: one listener per screen. A narrator's edit
to a shared entry is 1 write plus 1 read per player; a player's note is 1
write plus 1 read per screen; taking an entry back is 1 delete plus 1 read per
screen; joining reads every party entry once.

### Knock-on for Phase 3b

If player characters arrive from `players/{uid}`, the creation wizard only ever
needs to build NPCs and monsters; players build their own in `create-char`.
Scope 3b once this phase is settled.

## A player's table changes go home

Built 2026-10-16 (G2.2). Written, parsed and tested, not observed, and it
needs two devices to check.

In player mode and signed in, your character at the table is your cloud
character. Wounds, armor, conditions (with their durations), Mana and the
class resource changed here are patched onto it a few seconds later, and the
room's summary follows; the phone sees it live if open, or on its next load.
Only those go back: the table's copy may be minutes old, and writing it whole
would undo whatever you did on the phone meanwhile. Offline, signed out or with
no cloud character, the table plays on its own copy as before.

**Which character.** `players/{uid}.charId` (the phone's heartbeat writes it),
else this browser's `arc-active-save-id`, else the newest in the account.

**Load and follow.** `startCharSync()` runs in `connectRoom()` for a signed-in
player (not a guest): one `onSnapshot` on the character's document. A copy
from another writer is loaded through `fromActiveSheet()` and merged into the
table's character with `loadInto()`, so the table's color, overrides and
durations survive. Vitals changed at the table and not yet sent are kept over
an incoming copy.

**Write back.** `publishMyCharacter()` runs on each autosave tick that saw the
table change and compares one string (`vitalsPrint`). Three seconds after the
last change it copies the vitals onto the newest cloud copy (held from the
listener), writes the document, then the `players/{uid}` summary if what it
says changed. Each write names its writer (`device`), a random id per page
load: the table and the phone can share a browser and must still hear each
other.

**The phone** follows its own cloud document the same way. A copy from
another writer, newer than anything it has pushed, is taken whole if the phone
has nothing unsent, or only its vitals if it has (and only if newer than its
own last change). Copies with no `device` (written before this) are never
taken live. The phone now pushes only when something changed here (`savedAt`
past the last push), so an unchanged phone cannot undo the table's write, and
a trailing push sends the last change of a burst.

No index or rule change was needed: `users/{uid}/**` is owner-only and
`players/{uid}` owner-or-narrator already. What it costs is under **Firebase
rooms → What a signed-in player costs**.
