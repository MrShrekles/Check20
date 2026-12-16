# Scenes

Moved out of [the README](../README.md) in batch 17 (G6.3), unchanged. A name in bold
such as **One look** is a section heading; the README's index says which file holds it.

## Scenes

A table has pages. The road, the inn, the cellar under it: each is a scene,
with its own map, its own layers, its own lighting and its own camera. The bar
across the top of the stage is how you move between them.

### How the model works

The open scene's map is live at the top of `state`, exactly where it has always
been: `state.items`, `state.layers`, `state.light`, `state.grid`, `state.cam`,
`state.tint`. The other scenes sit on the shelf in `state.scenes`, and
`state.sceneId` says which one is open.

That is deliberate, and it is worth knowing why before changing it. Fifty-odd
modules read `state.items` directly. Moving the live map behind
`activeScene().items` would have touched every one of them to buy nothing,
only one map is ever being drawn. So switching writes the live fields back to
the scene that is leaving and reads the arriving one's over the top.

The arrays are taken by reference, so ordinary work (pushing an item, flipping
a layer's visibility, dragging a token) writes through to the scene entry with
no bookkeeping at all. What does **not** write through is replacing a whole
object, and there is one of those in the app: `zoomReset` does
`state.cam = { x: 0, y: 0, z: 1 }`. That is what `syncActiveScene()` is for,
and why it runs before a save and before every switch.

**`SCENE_FIELDS` in `state.js` is the whole risk.** A field added to a scene and
left out of that list looks fine: the reference sharing hides it, and then
goes wrong on the first switch, quietly, by carrying one page's setting onto
another. There is a test that fails if the list and `makeScene()` disagree.

### What a scene carries

| Field | |
|---|---|
| `items`, `layers`, `activeLayerId` | the map itself |
| `grid` | size and whether it shows: a battlemap and a world map are not the same scale |
| `cam` | where you were looking when you left |
| `light` | `enabled`, `dim`, the room cells and the doors |
| `tint` | a colour wash, `{ color, amount }` |
| `mood` | the scene's own table mood (S13), if it has one; see below |
| `name`, `thumb` | what it is called and what it looked like |

### Moods per scene

The table has one live mood (`state.settings.mood`, which the room document
and so every Companion follows). A scene keeps its own in `scene.mood`, which
is not one of `SCENE_FIELDS` (it is never live on `state`). Setting the mood in
the Map window saves it to the open scene (`setMood`, `gaslight/scripts/
mood.js`). Switching to a scene that has one makes it the table's
(`arriveMood`, called by `switchScene`, rule in `moodOnArrive`); a scene with
none leaves the table's mood as it is, so the table mood is the default. The
Map window's "Table default" button forgets a scene's own mood. A saved table
whose scenes have no `mood` loads and plays as before.

### Folders

A campaign that runs long ends up with thirty pages, and thirty cards in a row
is not a strip, it is a filing problem.

**Drag one scene onto another and they become a folder**: the same interaction
as the website's session board in `scripts/worldgen.js`, and the same one
Roll20 uses. Drop a scene on an existing folder tile and it joins. Drop it on
the strip itself and it comes back out. A folder is a tile the same size and
shape as a card, because in the strip it is the same kind of thing: something
you drop a scene on, and something you open. Its name is edited in place on the
tile; the arrow on it tips the folder out, leaving every scene loose.

Underneath it is still **a plain string on the scene**: `''` is loose, anything
else groups. There are no folder objects, no tree, and nothing to clean up when
the last scene leaves one: a folder exists exactly as long as something is filed
under it, so a save carries no empty drawers and Firebase will have no second
collection to keep in step. Dropping onto a scene that is already filed joins
*that* folder rather than nesting, which is the rule the session board uses and
the reason neither of them ever grows a tree.

Two details that are easy to get wrong:

- **Dragging a scene onto another moves it next to the one it was dropped on.**
  The two sit together from now on, so leaving the dragged card wherever it
  started would put a folder's contents in two places in the strip.
- **The settings panel is marked `draggable="false"`.** Its card is draggable,
  and a draggable ancestor eats the drag that selects text in a field.

The strip is **ten across and two deep**, then it scrolls. Fixed columns rather
than `auto-fill`, so the cards are the same size whether there are three or
thirty; seven columns under 1500px and five under 1100px. A scene's settings
hang below its card, and a scrolling strip would cut them off, so while one is
open the strip stops clipping: you are editing a page, not scrolling for one.

### The preview

The card in the bar shows the map as it looked when you last left it: the live
canvas, drawn down to 160px and kept as a JPEG at quality 0.55, which lands at
three or four kilobytes. Small enough to sit in the 2-second autosave, and
honest: it is where you were, not a render of somewhere you have never been.

It is taken when you leave a scene, when you open that scene's settings, and at
most once every six seconds otherwise. `captureThumb()` returns `''` rather than
throwing if the canvas is not up or the browser refuses the read, because a
missing preview is a grey card and a thrown error is a dead scene bar.

### The wash

A scene's colour is one `multiply` fill over the whole canvas, drawn in
`drawSceneWash()` between the walls and the darkness. The order matters:

- **Under the darkness**, because a wash is scenery and darkness is what a
  player can see. Tinting the fog would make the two arguable.
- **Under the selection, the pings and the hover plate**, because those are the
  app talking, not the room.
- **Skipped entirely at amount 0**, which is every scene until a narrator picks
  a colour.

### Up next

Built 2026-10-15 (G2.4), amended for several maps a scene 2026-10-16. Written,
parsed and tested, not observed.

A scene's cog has a *Mark as next* button, and a marked card wears a gold
*Next* tag on its preview. While the narrator is in a room, the publish writes
two lists to the room document whenever they change, and not otherwise:

    rooms/{CODE}.nextSceneIds   the marked scenes
    rooms/{CODE}.nextMapIds     the shared maps on them, which is what players fetch

The map ids travel because a player cannot work them out. A scene's maps are on
its board document, and reading boards to discover what to pre-load would spend
a read per scene before a byte of map arrived. `nextFields()` in
`nextscenes.js` lists **every** shared map on a marked scene, so a scene with
two maps pre-loads both, and `nextButLocal()` warns in the cog if **any** map
on a marked scene is only in the narrator's browser: that one has nothing to
fetch. The open scene is read from its live items. `nextSceneIds` is
informational: nothing reads it yet; it is there for the companion or a future
"up next" hint on a player's screen.

The lists are checked before the board's own fingerprint. Marking a scene
changes nothing on the board, so checking after it would have dropped the mark
on the floor. The narrator's first publish each session writes them once, even
when nothing is marked.

**A player's browser pre-loads quietly.** `preloadMaps()` in `roommaps.js` runs
off the room listener:

- it waits three seconds, so the open scene's own map goes first;
- it waits for any map somebody is actually waiting for;
- it skips anything already in IndexedDB or already on its way. That check is
  IndexedDB, not Firestore, so it costs no reads;
- it takes **one map at a time**, and that map's **parts one after another**,
  not the usual all-at-once;
- a new list replaces the queue but never cuts off the map in progress, since
  the narrator may be about to open it;
- **it stops when the room ends.** `stopSync()` stops it, and so does a room
  document that is gone or has `status: 'closed'`. The fetch in progress drops
  what it has read and caches nothing.

**Opening a scene whose map is half pre-loaded** marks the job `hurry`, and the
remaining parts go all at once as an ordinary fetch would.

**Pre-loading puts an unrevealed map in the player's browser** before the
narrator opens the scene, where devtools can see it. The `maps` collection is
already readable by any signed-in account, so this is no new exposure, but it
is now automatic. Mark scenes next only when that is fine.

What it costs, on Spark's 50K reads and 20K writes a day:

| | writes | reads |
|---|---|---|
| Narrator marks or unmarks a scene | 1 (room doc) | 1 per screen listening to the room doc |
| Narrator's first publish in a session | 1 (the lists, even if empty) | 1 per screen |
| A player pre-loads one map of *n* parts | - | 1 + *n* (head, then parts), **once ever** per browser |
| The same map when the scene opens | - | **0**, it is cached |

A 3MB map is six parts, so seven reads. **Pre-loading does not add reads; it
moves them earlier.** These are the same reads the first visit would have made.
The exception is a scene marked and never opened, or whose map is replaced
after the players fetched it: then those reads are spent for nothing. Five
players pre-loading three 3MB maps is 105 reads, about 0.2% of a day.

`next` is set on a scene only when true: `logic.test.mjs` pins `makeScene()`'s
exact key set against `SCENE_FIELDS`, so a new scene has no `next` key rather
than `next: false`.

### Known consequences

- **The order is table-wide, and finds its tokens on any scene** (D6,
  2026-10-15). One fight at a time, and the round count and elapsed clock
  belong to the table. Rather than an order per scene, the one order looks for
  its tokens on the shelf as well as on the open page, so switching away
  mid-fight no longer blanks the turn cards' wounds and colours. The open scene
  is searched first and its own shelf entry is skipped, since between switches
  that is either the same array or a stale copy of it. A card whose token is on
  another page still shows everything, but clicking it does not move the view,
  there is nothing on this page to move it to, and it does not light the
  token on hover.
- **The player-token rename walks every scene.** It used to walk only
  `state.items`, so a player's token on another page kept its old name until
  that page was opened. Anything else that walks `state.items` still only sees
  the open scene; `itemsEverywhere()` in `order.js` is what to reach for when
  that matters: the phones' Cast list already does (`castOf(theParty(),
  itemsEverywhere(state))`), so a minion hurt on another page reports its real
  wounds.
