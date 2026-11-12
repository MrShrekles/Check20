# The map

Moved out of [the README](../README.md) in batch 17 (G6.3), unchanged. A name in bold
such as **One look** is a section heading; the README's index says which file holds it.

## How the lighting works

A room is a set of grid cells sharing a region id; overlapping rooms merge.
A wall is any edge between two regions (outside counts as one) or an edge drawn
with the Rooms tool's Wall mode (`light.walls`); an **open** door on either opens
it. `scripts/walls.js` holds that rule for everything that asks it.

Each scene has a lighting mode (B5, see `docs/notes/B5-lamplight.md`):

- **Line of sight** (`light.mode: 'sight'`, every new scene): each party token
  sees 30 ft plus 5 ft per 2 Observation along straight lines that cross no wall
  or shut door (`scripts/sight.js`); a lamp lights 30 ft the same way. What the
  party has seen is remembered in `light.seen`.
- **Rooms only** (no `mode`, every scene saved before B5): `computeLight()`
  flood-fills from every token and lamp in a shown group. Light spreads freely
  inside a region and crosses into a neighbouring region only through an open
  door.

The Narrator sees what is not visible under `light.dim`. A player sees it fully
black, or dimmed where it has been seen, and nothing in it is drawn.

## Objects on the map (fixtures)

Built in B18 (see `docs/notes/B18-fixtures.md`). The **Place** tool (`L`, in
the build fold) has a palette of objects: torch, lamp, chest, table, barrel,
crate, pillar, statue, trapdoor, arch, bed and bookshelf. Click the map to put
the chosen one down, lined up with the cells; click one already down to move
it. **Your image** on the same bar puts one of the Narrator's own pictures on
the map as a prop (an image item with `prop: true`, over the grid).

Each object is an item `{ kind: 'fixture', fixture, x, y, w, h, rot }`: `x, y`
the middle of its footprint, `w` by `h` cells before turning, `rot` a quarter
turn at a time. `scripts/fixtures.js` is what an object is (pure: footprint,
snapping, picking, light); `scripts/fixtureart.js` draws it, from above on a
square map and standing on an isometric one, in the map palette's colours.
Objects are in the Fixtures group. Their panel has the footprint, Turn, Stack,
Lock and Narrator only; placing, moving, taking off, turning and resizing are
all undoable.

Lamps and torches are objects the players see, and they light 30 ft by the
lamp rule above. An old `kind: 'lamp'` item is drawn as a lamp object and
still lights.

## Moving things on the map

One rule: **`moveItem()` in `geometry.js` is the only code that writes an
item's coordinates.** It lives there, away from any pointer handler, so it can
be tested in Node — `tests/logic.test.mjs` covers all seven kinds.

It exists because of a bug worth remembering. A pencil stroke is a bag of
points and carried no `x`/`y` at all. `itemBounds()` works its box out from the
points, so a stroke drew and selected perfectly. But the drag did
`dx = w.x - it.x`, got `NaN`, and wrote `NaN` into every point. The drawing did
not move to the wrong place — it stopped having coordinates. It parsed, it
linked, it rendered, and it died the first time it was touched.

Three things now stand between that and a repeat:

- **`moveItem()` refuses a destination that is not a real point** and returns
  false, so a bad number cannot enter an item.
- **`normaliseItem()` gives an item the coordinates the maths assumes**, and
  `applyTable()` runs it over every item on load. A stroke saved before
  anchors existed gets one; a damaged coordinate is pulled back instead of
  spreading. Better a drawing in the wrong place than one silently gone.
- **`itemIsSane()`** is the assertion the tests use, and is there for any
  future check that wants it.

The lesson generalises: this survived because every *structural* check passed.
Parsing, linking and rendering all say nothing about whether the numbers are
numbers.

## Undo

Built 2026-10-15 (G1.3), amended for image items 2026-10-16. Written, parsed
and tested in Node, not observed in a browser.

`Ctrl+Z` undoes and `Ctrl+Shift+Z` or `Ctrl+Y` redoes (`Cmd` on a Mac). What
it covers is what the hand does on the map:

- **Moving** — a drag, a group drag, an arrow-key nudge. One drag is one
  undo however many pointermoves it took: where things were is noted on
  pointerdown and becomes one action on pointerup, the seam `publishSoon()`
  already hangs on. One arrow press is one undo.
- **Deleting** — the Delete key, the Erase tool, the property panel's
  Delete and the group card's Delete. What comes back goes back at its own
  index in `state.items`, so the drawing order is unchanged.
- **Creating** — a token, a lamp, a pencil stroke, a line or arrow, a shape
  or ellipse, a polygon, a text label. Deleting and creating an image are the
  same ordinary `remove` and `create` actions.
- **The map's place** — moving an image (a drag or an arrow nudge, the same
  `move` action as anything else), resizing it by a corner, the Map window's
  size, fit, nudge and Centre buttons, and Align to grid: a `place` action,
  `{ id, before, after }` of `{x, y, scale}`, applied to the item by id.

Not covered: anything typed into a card or a sheet, rooms and doors, moving an
image to another layer, locking, deleting a whole layer with its items, and
tokens placed from the roster, the monster book or a minion. Each of the last
three is one `remember(createAction(...))` or `remember(removeAction(...))` at
the place it happens, gated on `!isPlayerMode()` the way `props.js` and
`groupcard.js` are.

**On `ui`, never on `state`.** Everything in `state` is saved every two
seconds and published to the room; a history in there would be in every save
file and on every phone. It is one person's memory of their last few minutes,
and it dies with the tab.

**Per scene.** The history is tagged with the scene it was made on, and
anything asked of it on another scene throws it away first. Switching scene
clears it too, and so does loading a table — a reload of the same file reuses
the same scene id, so the tag alone could not tell.

**Fifty actions**, oldest dropped first. A new action clears redo, as in every
editor.

**Actions are data, not closures**, so the tests can build one, apply it and
look. Items are found by `id` when an action is applied, never held by
reference — a board arriving or a table loading swaps every object for a new
one. Positions go back through `moveItem()`, so a stroke's points move with
its anchor exactly as in a drag. Whenever an action takes things *off* the map
(undoing a creation, redoing a deletion) it snapshots them again first, so a
token named in its card after it was placed keeps the name through undo and
redo.

After a step: anything selected, hovered or carded that has gone is let go of
and its card closed, the light is recomputed if a token or lamp moved, came or
went, the map goes back through the same hook a drag ends with (so the scene
entry, its preview and the Map window follow — and only onto the same map,
never one that replaced it), and the board is published.

**The narrator's only.** A player owns one thing on the map, where their token
is, and the narrator can move it too. A player's undo would replay a position
the narrator may since have overruled and send it to the room as a fresh move.
Dragging it back is one gesture, so players get no undo at all. A player's
move arriving at the narrator is not recorded either, so a narrator who undoes
their own earlier drag of that token moves it back over the player's move.
That is a choice — the narrator's undo is the narrator's — and worth knowing.

Refused mid-drag and while a polygon is half drawn — the thing in the hand is
not finished enough to undo, and undoing what came before it would pull the
ground out from under it. Ignored while typing, so a text box keeps the
browser's own undo.

`scripts/undo.js` has no DOM and `tests/undo.test.mjs` covers every kind
moving and coming back exactly, a group as one action, deletions restored in
order, creation and redo keeping later edits, the map's placement, the
fifty-action ceiling, redo being cleared, the per-scene rule, an action whose
item has since gone, and the keys. `imageAction`, `sameMap` and the `image`
action type are still in `undo.js` only so that test passes unchanged; nothing
produces them since images became items, and they can go with that test block.

## The draw tools

Pencil, line, rect, ellipse and text, and nothing else — which left three
ordinary things impossible.

### An outline

Rectangles and ellipses were filled at a flat `.35` with no way to say
otherwise, so a boundary, a zone edge or a circle round the thing you are
pointing at could not be drawn at all. The fill is a number on the item now,
with a toggle and a strength slider on the bar.

**Absent means `.35`.** Every shape drawn before this has no field and has to
keep looking the way it looked, so the default is the old behaviour rather than
the new one. `0` is an outline and anything up to `1` is a wash you can still
read the map through.

### An arrow

An arrow is a **line with `arrow: true`**, not a kind of its own. Every line
already drags, picks, bounds and saves correctly, and a second kind that
differed only in its last three strokes would have had to learn all of that
again.

The head is sized in *screen* pixels, because its size is a size on the screen:
an arrow drawn across a world map and one drawn across a room should have the
same head, or the first is a dot and the second fills the view. It is also never
longer than the line it sits on — a 20px head on a 4px drag points backwards out
of its own tail.

### A polygon

A polygon is a **`stroke` with `closed: true`**, for the same reason. A stroke is
already a list of points with bounds, picking, dragging and a normaliser; a
polygon as its own kind would have needed every one of those written again to be
the same thing with its ends joined.

It is the only tool in the app that is clicks rather than a drag, so it cannot
live in `ui.drag` — that is cleared on every pointerup. It keeps its own
`poly` in `tools.js`, and `ui.temp` carries the live edge so what is on screen
is the shape you are about to get. The committed corners are drawn as dots and
the first one is ringed, because clicking it is how you close the shape and a
target you cannot see is not a target.

Three ways to finish, because none of them is guessable and people reach for
different ones: click the first corner, double-click, or press Enter. Escape
throws it away, and so does leaving the Draw tool or changing mode — the clicks
that were going to finish it now mean something else.

**Picking is by the edges, and by the middle when it has a fill.** That is the
difference you can see: a washed zone is a thing lying on the map and you grab
it anywhere, while an outline is a line round *other* things and clicking inside
it should reach them, not it. `pointInPoly` is ray-casting rather than a
bounding box because the shape somebody draws round a courtyard is rarely
convex, and a box would call the courtyard part of the building.

The closing edge is hit-tested separately. The loop over a stroke's points stops
one short of it, so without that the one edge the tool draws for you is the one
you cannot grab.

### Swatches

Ten colours, so the common case is one click instead of a trip through the
operating system's colour dialog — which on some of them is a modal window that
stops the whole table. The row is deliberately short: a long one is a colour
picker with extra steps, and the picker beside it is already that.

### The preview renders itself

`drawTemp()` has its own drawing code rather than calling `drawItem`, so every
one of these had to be taught twice: the fill, the arrowhead and the closed
polygon. A preview that filled a shape the release will draw as an outline is
lying about what you are about to get.

## Maps

A scene can have battlemaps under its grid — as many as it likes, each an
image item on a layer (see **Images on the map**). A map's bytes can come from
four places, and the item stores only which:

| an image item's `src` | | |
|---|---|---|
| `local` | `key` into IndexedDB | Free, offline, no account. **The default.** |
| `room` | `mapId`, sliced into Firestore | Free; what a map dropped in a room becomes. See **Sharing a map** |
| `cloud` | `url` + `path` in Cloud Storage | Needs Blaze billing enabled |
| `url` | someone else's link | Costs nothing, belongs to nobody |

What is **never** in the item is the bytes, or an object URL. An object URL
belongs to one page load, so a saved table would carry a dead link. And the
bytes would go through `snapshot()` into localStorage every two seconds and
blow its five-megabyte quota — which `autosave.js` catches, warns about once,
and then goes quiet about, losing the table somewhere nobody is looking.

### Images on the map

Built 2026-10-16 (G1.5, decisions D2 and D3). Written, parsed and tested, not
observed.

A scene used to have exactly one `image`, a field on the scene rather than a
thing on the map. Now **an image is an item**, `kind: 'image'`, on a layer,
so a scene can hold several — two rooms side by side, a rug or a cart laid on
the floor — and each one selects, locks, hides and stacks like everything
else.

| Field | |
|---|---|
| `src` | `local`, `room`, `cloud` or `url` |
| `key` / `mapId` / `url` (+ `path`) | where the bytes are, by source |
| `w`, `h` | the picture's own pixels |
| `x`, `y`, `scale` | its top-left on the map, and map pixels per image pixel |
| `name` | the file it came from, for the Map window's list |

The rules about bytes are unchanged: never the bytes and never an object URL
in the item, local maps in IndexedDB (`mapstore.js`), room maps sliced into
Firestore (`roommaps.js`) and cached by `mapId`, previews kept alive by the
`crossOrigin` rule in `backdrop.js`.

**Where they land.** On a map layer: the active one if a map layer is active,
otherwise the topmost visible, unlocked one, otherwise any map layer (a map
dropped while the Map layer is locked still belongs under the grid; the toast
says it is locked). On top of what is already on that layer. There is no
raise or lower within a layer yet: a new image goes on top, and the only way
to reorder is the Layer row or deleting and re-adding.

**Where they are drawn.** Images on a **map** layer are painted before the
grid, the way the single backdrop was, with their layer's visibility,
narrator-only flag and opacity. An image moved to any other layer — a rug on
Drawings — is painted with that layer, over the grid. Hiding the Map layer
now hides its maps, and a narrator-only map layer keeps its maps from the
players (D3: secrecy stays per layer). A map on such a layer is also left off
the board document the players download.

**Old tables and old boards.** `migrateScene()` turns a scene's `image` field
into an image item at the bottom of the first map layer, keeping its exact
position and size, and creates a Map layer at the bottom if the scene had
none. Every source is carried — local `key`, room `mapId`, `url`, cloud
`url` + `path` — and `hasImageSource()` in `state.js` is the one list of
sources; an image item with none is dropped by the same rule. The new item's
id is `map-<scene id>` rather than a fresh one, so a board published by a
narrator on an older build, read every few seconds, is one map rather than a
new one each time. Boards no longer carry `image`; a player on an older build
sees the tokens and no map until they reload. Migrated maps have no `name`, so
the Map window's list calls them "Map 1".

**Image hit-testing is the whole rectangle**, so a rug with transparent corners
is grabbed by its corners too. Reading alpha would need the decoded pixels.

**Token art** — an image as a token's face — is separate and not built. It
belongs to the character rather than the scene, stored per account, and waits
on D9 (G3.3 in ROADMAP.md).

### Local is the default, and why

Cloud Storage needs a **Blaze** billing account; Spark cannot provision a
bucket at all. More to the point, until scenes sync there is nothing for a
shared bucket to share — the map URL lives on the scene and the scene does not
leave this laptop. Paying for a bucket whose only reader is the narrator's own
browser buys nothing.

So a dropped map goes in **IndexedDB** (`mapstore.js`). Not localStorage: that
is a string store the autosave is already filling. IndexedDB takes the Blob as
it is, has a quota in the hundreds of megabytes, and is a different bucket
entirely from the autosave.

**There is deliberately no automatic tidy-up.** A key that no open table uses
may still belong to a table saved in a file you have not loaded today, so
sweeping unused keys on boot would quietly delete maps from other campaigns.

**Taking a map off, and its bytes.** **Delete**, or **Take it off** in the Map
window, removes the image item and is undoable. So the bytes cannot go at that
moment: they wait while anything in the history could put the map back, and
are let go of when that action is — dropped off the end of the fifty, thrown
away when a new action clears redo, or forgotten when the scene changes. Even
then they go only if nothing else uses them: no image on any scene of this
table with the same bytes (a duplicated scene shares its maps with the
original) and nothing left in the history. A room map's slices go with it; a
player's cached copy is theirs.

Two cases keep bytes on purpose: **loading another table** forgets the history
quietly, because the closed table may be loaded from its file again tomorrow;
and a map deleted just before the tab closes, because there is no reliable
moment to delete it then. Neither is swept later, for the reason above. It is a
small leak, not a loss. **Deleting a whole layer** is not undoable, so the maps
on it go at once (if nothing else uses them). The machinery is
`setDropHook()`, `imagesIn()` and `imagesHeldBy()` in `undo.js`, and
`releaseImages()` / `letGoOf()` in `scenes.js`.

A local map does not travel: open the same saved table on another machine and
`getMap(key)` returns null, so the scene shows without its map rather than
erroring. The settings panel says so rather than letting it be discovered.

### The cloud half, for when it is worth it

`storage.js` and `storage.rules` are written and unused. When scene sync lands
and Blaze is worth turning on:

1. Enable Blaze, then Storage → Get started (**the location cannot be changed
   later**).
2. Publish `storage.rules` from Storage → Rules. Until it is published every
   upload returns `storage/unauthorized`, which the uploader reports in those
   words rather than failing silently. Save the existing ruleset first — rules
   deploys are global and instant, and that copy is the rollback.

The SDK is already **vendored**: `scripts/vendor/firebase/firebase-storage.js`
is the stock 12.13.0 bundle with its one gstatic import rewritten to
`./firebase-app.js`, since the service worker only caches same-origin requests.
`firebase.js` exposes `storage`, `storageRef`, `uploadBytesResumable`,
`getDownloadURL`, `deleteObject`, `listAll` and `getMetadata` on `window.__arc`.

The rules enforce size (12MB maps, 3MB token art), content type — without which
it is a free file host for anyone with an account — and
`metadata.uploader == request.auth.uid` on write and delete. Reads are open to
any signed-in account, the same as the room document, because membership is not
modelled yet; see the Stage 2 note atop `firestore.rules`.

### Grabbing one

**Click the map to select it**, the same as anything else on the table. A
dashed box and four corner handles appear, and the **Map window** opens on the
left, where every control for it lives.

- **Drag the body** to move it.
- **Drag a corner** to resize. The opposite corner stays put, and one scale
  drives both sides — a squashed battlemap is a broken one.
- **Delete** removes it. **Escape** deselects, and does that before it clears
  the token selection.

It is grabbable only while **its layer is visible and unlocked**. That
reuses the lock already sitting in the Layers panel rather than inventing a
second one, and it is how you stop picking the map up by accident once you are
drawing over it — the window's Lock button sets that same layer lock, so it
holds every map on that layer. A click on a locked map says which layer is
locked (see **Selecting across layers**).

**The Map window is about one image**: the one selected on the table, or —
when the scene has a single map, still the usual case — that one, with nothing
to select first. With two or more it lists them (name and size in cells), and
clicking one selects it here and on the table; with several and none selected
it asks you to pick one. For the image in hand: size steps, 20/40/80-cell fits,
nudges, **Centre** (puts it under the middle of the view — it used to call
`editMap(scene, im => im)` and do nothing), **Align to grid**, **Layer** (any
layer that is not for tokens), **Share with the room**, **Lock it** and **Take
it off**. Below, **Add another** offers the same choose / link / share / upload
as an empty scene does. **Share with the room** works on the selected image and
changes it in place (`key` deleted, never set to `undefined`), keeping its
placement exactly.

The controls first lived only in the scene cog — behind a furled bar, a card
and a scroll — so a map you had just dropped was a map you could not touch.
Then they lived in a floating card, which was too narrow and wrapped `80 cells`
to one letter a line. They are in the Map window now, with the grid, the scale,
the lighting and the wash, because those are all the same question: **how does
the open scene look.** A scene you are not looking at offers none of them, for
the reason that decided it — you cannot judge a colour wash on a page you
cannot see.

### Placing one

Drop an image anywhere on the table, or use the scene cog. It arrives **forty
cells wide and centred on the view**, because a 4000px image is eighty cells of
nothing in particular and "a room" is something a narrator can adjust. Size
steps, 20/40/80-cell fits and nudge buttons follow.

Resizing happens **about the map's centre**, so a map nudged into alignment
with the table's grid stays aligned when it is resized. Growing from the
top-left would walk it away every time. That maths lives in `geometry.js`
rather than with the drawing, because it is arithmetic with no canvas in it and
arithmetic that puts a map in the wrong place is worth a test — there are
twenty of them.

### Aligning a map to the grid

Built 2026-10-15 (G1.2). Written, parsed and tested in Node, not observed.

Most battlemaps have a grid drawn into the art, and it is never the table's
size and never where the table's lines fall. Nudging and resizing until they
agree is ten minutes of squinting, so the Map window has **Align to grid**.

1. Press **Align to grid…**. The pointer becomes a crosshair.
2. Click a corner of the **map's own** grid — where two of its lines cross.
3. Click a second, as far from the first as you can see. The farther apart,
   the truer the fit: a pixel of wobble over twenty cells is nothing, over
   two it is a twentieth of a cell.
4. Say how many cells lie between them, **across** and **down**. Both boxes
   are filled with a guess from where the corners sit on the table now; a map
   dropped at forty cells is often within a cell of right. (The guess assumes
   the map is already roughly the right size; on one far from it, it is just a
   number to overwrite.)
5. **Align**.

Two corners of one row are "N across, 0 down"; opposite corners of a room are
"N across, M down". That pair is the whole input and it cannot be read two
ways, which a single "cells apart" could — apart along what?

Escape cancels, and so does **Cancel**. **Click again** throws away both
corners. A third click on the map does the same and counts as the first of a
new pair. While it waits, any tool keeps working round it: a middle or right
drag still pans and Shift still measures, so zooming in to click a corner
exactly does not end it. Switching scene or taking the map off ends it.

**It acts on the selected image and holds it by id**: the clicks belong to the
art they were made on, even if something else is selected in between. Taking
that image off, or undoing it away, cancels the align. It ignores Snap and the
layer's lock — locking is about the pointer picking the map up, and aligning is
a deliberate act from the window.

**What is solved is the image, never the lattice.** The table's grid does not
move; the map's scale and position change so that its grid lands on the
table's. The clicks are turned back into the image's own pixels, and are kept
that way while the mode waits — so a map nudged between the clicks and Align
still has its marks on the corners that were clicked.

**One scale for both directions.** A squashed battlemap is a broken one. The
scale is the least-squares fit of `scale × pixels across ≈ cells across × cell
width` and the same for down, so a row ("0 down") is fitted on its length and
asked to lie level, and a rectangle is fitted on both sides at once. The first
corner then goes to the table corner nearest where it already was, so a map
the narrator roughly placed stays roughly where they put it.

**It says when the clicks and the counts disagree.** Where the second corner
lands is compared with where the counts put it. A quarter of a cell is about
what an unsteady click costs; past that the toast says how far off it is.
That catches a wrong count on one side of a rectangle and art that is not
drawn square to its own grid. It cannot catch a count that is simply wrong
when the other is zero — nothing can, short of reading the art.

**On an isometric scene** the table's diamonds are `g` wide and `g/2` tall, so
**across counts diamond widths and down counts diamond heights.** The left and
right points of one diamond are 1 across, 0 down; its top and bottom are 0
across, 1 down. One step along a diamond's edge is half of each, so the boxes
take halves there. A corner on an isometric scene is a diamond's point, found
the way `isoCellOf` finds a cell — two axes along the edges, each rounded.

Isometric art drawn at a true 30 degrees rather than 2:1 cannot match the
table both ways with one scale. A row or a column alone fits exactly; both at
once compromises, and the error says so. That is the art and the lattice
disagreeing, and keeping the art's shape is the right side to take.

The maths is `alignBackdrop()`, `nearestCorner()`, `cellStep()` and
`guessCells()` in `geometry.js`, beside the resize-about-centre maths, with no
canvas in it. `tests/align.test.mjs` builds maps whose own grids have a known
cell and origin, drops them at arbitrary places, clicks their corners, and
checks that **every** corner of the image's grid — not only the two clicked —
sits on a table corner afterwards, on square and isometric scenes. The mode,
the clicks and the crosshairs are in `backdrop.js`; the question is asked in
`mappanel.js`. An alignment is one undo.

### CORS, and the previews

Images load with `crossOrigin = 'anonymous'`. This is **not optional**: the
scene preview draws the canvas to a data URL, and a tainted canvas refuses, so
one map could silently kill every thumbnail on the table.

Blob URLs and Storage both allow it. Someone else's host may not, and an image
that fails that way is retried **without** the flag rather than not shown — a
map you can see with no preview beats no map. The scene is marked, and its
settings panel says the preview has stopped updating and that the map is fine.
Other scenes' previews are unaffected.

## A scene's own scale

One cell is five feet by default — the Check20 number, and what a battlemap
means. But a scene is not always a battlemap: a town map might be fifty feet to
the cell and a world map ten miles, and a ruler that insisted on five would be
lying on both.

So a scene carries `scale: { per, unit }`, set in its cog by a number and a
free-text unit, with presets for Battlemap / Building / Town / Region / World.
The ruler reads it, and so does the movement line.

**The range bands only apply in feet.** Melee, Reach, Short, Medium and Long
are written in feet in the glossary, so on a world map measured in miles the
ruler says how far and stops there rather than claiming "Short range". The same
goes for the movement comparison, which would otherwise be measuring a
character's 35 feet against a hundred miles.

## Sharing a map

Cloud Storage would be the obvious home for a battlemap and it needs a billing
plan. Firestore does not, and a document holds 1MB — less than a map, more than
a slice of one. So a map goes up in slices:

    rooms/{CODE}/maps/{mapId}            size, type, part count
    rooms/{CODE}/maps/{mapId}/parts/{i}  500KB of the file, base64

500KB of bytes becomes 667KB of base64, inside the 1MB cap with room for the
fields around it. A 3MB map is seven documents.

**No downscaling.** Slicing carries the picture as it was dropped. The
alternative was re-encoding it smaller to afford a cheaper transport, which is
not what a battlemap is for.

**Parts go up before the metadata.** A player who can see the metadata can rely
on every part existing; the other order would let them start fetching a map
that is still going up.

**Every map source has to be listed in `migrateScene`.** It checked
`key || url`, and a room map carries neither — it has `mapId`. Every board a
player received runs through that reader, so a shared map was deleted on
arrival, every time, and the narrator lost it on reload. Items and drawings
came through untouched, which made it look like images specifically were
broken rather than one predicate being one term short. There is a test per
source now, so adding a fifth and forgetting the reader fails.

**Nothing `undefined` may reach Firestore.** `setDoc` throws on a field whose
value is `undefined`, and the throw lands in the catch that marks the table
offline — so one stray key stops the board publishing and the failure reads as
a network problem. Spreading an object to remove a key
(`{ ...im, key: undefined }`) is how one gets in, which is a normal enough
thing to write that `clean()` guards every write rather than relying on
remembering.

**Read once, ever.** A player keeps each map in their own IndexedDB under the
narrator's `mapId`. The second time that scene opens — and every session after
— there is nothing to fetch: no reads, no wait, and the map is there with the
narrator offline. That is what makes seven documents a one-off cost rather than
a per-session one, and it is why `putMapAt()` exists: both sides file the same
map under the same id, so "have I got this?" is a lookup.

**Encoding uses `FileReader`**, not a loop over the bytes. Base64-ing three
megabytes by hand in JavaScript freezes the tab; the browser has a native path.

**What it costs.** Seven writes to publish, seven reads per player once. Spark
allows 20K writes and 50K reads a day and 1GiB stored — about three hundred
maps at 3MB. Past that the answer is what it always was: Cloud Storage, or a
link.

**A map dropped while in a room is shared.** Making that a second button was
wrong: a narrator who drops a battlemap on the table has already said what they
want, and *why can't they see it* is not a question the tool should make them
ask. Alone, it stays in this browser, which is the only place it can go.

*Share with the room* remains for a map placed before anyone arrived — it keeps
the position exactly, because a narrator who has lined a map up with the grid
should not do it twice.

## Layers

Three types, and a rule that keeps them apart:

| Type | Holds |
|---|---|
| `map` | rooms and map images, under the grid and everything else |
| `draw` | pencil, lines, shapes, labels |
| `token` | tokens and lamps |

**Tokens go on token layers; everything else goes anywhere but.** They sort
differently and light differently, and mixing them is how a drawing ends up
under a token nobody can pick.

`layerForKind()` in `state.js` answers where a new item lands: the **topmost**
visible, unlocked layer that will take it — topmost because layers paint bottom
to top, so the last match in the list is the highest. Choosing a tool moves the
active layer to the one it works on, so Token cannot drop a token onto the map
layer by accident. Select and Pan touch no layer and leave the choice alone.

Older tables used `narrator`, `objects`, `text` and `custom`. All of them count
as drawing layers, so nothing saved before this stops working.

An image item (a map) goes on a map layer by default and may be moved to any
layer that is not for tokens; see **Images on the map**.

### Selecting across layers

Built 2026-10-16 (G1.4, decision D1 = B). Written, parsed and tested, not
observed. This answers what used to be the open question *"layers are in the
way"*.

Layers were built to answer *what draws over what, and what may players see*,
and they still do: z-order, visibility and the narrator-only flag are all per
layer, as before (D3). What they no longer do is decide what the pointer can
reach. Dropping a map, moving a token and drawing a line used to be three
trips to the Layers panel, and the wrong choice failed quietly as a click on
nothing.

**Select looks through every visible, unlocked layer.** When several things
are under the pointer, the kind decides, in this order:

1. **Handles** — the corners of the selected image.
2. **Tokens and lamps.**
3. **Drawings** — pencil, lines, shapes, polygons, labels.
4. **Map images.**

Within a kind, whatever is drawn on top wins: the higher layer, then the
later item on the same layer. `pickStack()` in `hittest.js` returns the whole
list, best first; it has no DOM and is tested.

**The active layer only decides where new things land**, which it already did
(`layerForKind()`, `TOOL_LAYER`). `[` and `]` still step it, for choosing
where the next new thing goes.

**Reaching what is underneath.** Two ways:

- **A second click on the same spot** steps down to the next thing, wrapping
  back to the top after the bottom. The press keeps hold of what is already
  selected, so it can still be dragged; only a click that did not move steps
  down, and a toast says what it landed on ("Underneath: a drawing"). "The
  same spot" is within four pixels with the camera unmoved. A second press
  inside the double-click time (500ms) is the second half of a double-click,
  which opens the top thing's card, so it does not also step down.
- **Alt-click** goes straight past what is selected (or past the top, when
  nothing there is selected) to the thing underneath, and can be dragged at
  once. It is a mouse gesture, so the `?` card does not list it yet.

**A player still grabs only their own token.** The player's hand is a filter
on the same list, so Alt and the second click reach nothing they could not
reach before.

**Locked layers are passed over**, and where that is why a click found
nothing, it says so: "Map" is locked. Unlock it in Layers to pick that up.
That toast comes on a click on empty floor, not on a marquee drag, so locking
the map to draw over it does not nag.

**Hidden layers answer nothing** — `hitTest` and `pickStack` both skip them,
and a narrator-only layer in player view, through the same `layerShown()` the
renderer uses.

**What still looks at one thing at a time:** the hover plate and the ruler
use `pick()`, the best thing under the pointer on any visible layer, locked
included (a locked token is still somewhere to measure from). The eraser
reaches every layer too, but never map art: one stray click with it would
have taken the battlemap off. The marquee and Ctrl+A never collect images
either — a box dragged over a battlemap to gather tokens is a box over the
map, not round it.

## Rendering notes

- Nothing calls `draw()` directly. Handlers call `requestDraw()`, which paints
  at most once per animation frame however many changes land in between. While
  something is pulsing, the loop in `view.js` paints every frame instead; see
  **The animation loop**.
- **Glows are painted under the token**, before its own circle, so they read as
  light coming off it rather than a ring drawn over it.
- **The hover plate is drawn last**, after every layer and after the darkness
  mask. Inside the layer loop a token on a higher layer painted over it, and
  the fog dimmed it — at `fogAlphaPlayer` 0.97 it was invisible in player view.
  It flips below the token when there is no room above, since a token near the
  top edge is exactly when you want to read it. A pulse that beats
  twice a second reads as an alarm; these are nearer two seconds, because a map
  with a fight on it is busy enough.
- Room cells are parsed once into `computed.rooms` and rebuilt only when the
  cell map changes (`invalidateRooms()`). Call it if you mutate
  `state.light.cells` directly.
- Items outside the viewport are skipped before any canvas work.
- The darkness mask is composited from one cached offscreen canvas.
- **A stroke's bounding box is cached** in a `WeakMap` in `geometry.js`. The
  cull asks for every item's box once per frame, and a stroke's box means
  walking all of its points — the single most expensive thing the renderer does
  on a map with a few hundred drawings. Measured over 60 frames: 2000 strokes of
  140 points each cost 10.0 ms/frame walking, 6.5 ms cached. A move shifts the
  cached box by the same delta rather than dropping it, since every point moved
  by the same amount. Call `invalidateBounds()` if you change a stroke's points
  any other way.
- **Where it gets heavy.** That measurement is maths only — no canvas calls, no
  GPU — so treat it as a floor, not a budget. Several hundred strokes is
  comfortable; a few thousand is not. If it ever needs to go further, the next
  step is baking finished drawings onto an offscreen canvas per layer and
  redrawing that one image, rather than replaying every point every frame.

## The ruler

Shift-drag has always drawn a dashed line with a number of feet on it. That
answers one question and only one. At a table the questions are usually:

- **can I hit it from here** — which wants a band, not a number
- **can I get there this turn** — which wants this creature's movement
- **can I get there round that** — which wants a path, not a hypotenuse

So the ruler is its own tool (`M`), in the pointer pill with Select and Pan,
because it is the same question those two answer: what does a drag do.
Shift-drag still measures from any tool, since wanting to know how far
something is in the middle of doing something else is the common case.

| | |
|---|---|
| **Drag** | One straight leg. It goes when you let go. |
| **Click, click, click** | A path. Each click lays a corner, so you can measure round a wall rather than through it. `Enter` or `Escape` ends it. |
| **Alt** on release | Leaves the measurement on the map until `Escape` |
| **Escape** | Clears everything the ruler is showing, before it touches the selection |

It snaps to cell centres while **Snap** is on, so a distance comes out in whole
cells instead of `47 ft` because the pointer was three pixels off. Off, it
measures exactly where you point. On a token it measures from where the token
stands and how high it flies; see **Off the ground → The ruler measures
height**.

**Players get the ruler too.** Asking the narrator "how far is that" is the
most common question at a table and the least interesting one to answer out
loud, and the ruler tells a player nothing the map does not already show them.

### Bands come from the rules, not from here

`ranges.js` parses Check20's range bands out of `data/glossary.json`, where
they are already written with their distances:

| | |
|---|---|
| Melee | 5ft or touching |
| Reach | 10ft |
| Short | Within 50ft |
| Medium | 50-200ft |
| Long | 200-1000ft |
| Visible | Within line of sight — no distance, so not a band |

Parsing them beats hardcoding because a second copy of those numbers would
drift the first time they are tuned. **The tighter band wins**: 10ft is Reach,
not Short, even though Short covers it too, because the tighter one is what a
player means. Past the longest band it says how far and nothing else rather
than inventing a name.

`ranges.js` has no DOM, so all of this is tested — the parse, the band edges
at 5/10/50/200/1000, the diagonal, and that an L-shaped path is longer than
the straight line across it.

### Movement

With exactly one character token selected, the label adds `12 ft left of 35`,
or `5 ft past 35` when the path is too long. It reads `movement(ch)` from
`character.js`, the same 30 + Agility value the sheet shows. Only for a token
that has a movement to measure against, and never for a token a player should
not be reading.
