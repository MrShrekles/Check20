# Isometric and height

Moved out of [the README](../README.md) in batch 17 (G6.3), unchanged. A name in bold
such as **One look** is a section heading; the README's index says which file holds it.

## An isometric token is a circle with a shadow

A token is a circle of diameter `size * g`, and on a square grid that is exactly
the cell it stands in. An isometric cell is `g` wide and only `g/2` tall, so the
first attempt squashed the circle to fit the diamond.

It fitted, and it looked wrong. A flattened circle with two letters in it does
not read as a figure standing on a tile; it reads as a circle that has been
stepped on, and the initials go with it.

So the token is a circle on both grids, and what says where it *stands* is a
mark on the floor: an ellipse the shape of the cell, with the disc lifted clear
of it. That is how isometric games have drawn units since they existed, and it
is why two tokens on neighbouring tiles still read as two: their marks are a
cell apart even where the discs overlap.

**The disc is smaller than its footprint**, by `ISO_DISC`. On a square grid a
token is its cell, which is right: the circle and the square say the same thing
about how much floor it takes up. Lifted off a mark, the full size is too much:
the disc is the creature and the mark is the floor it stands on, so the creature
has to be smaller than its footprint or the two read as one object seen twice.

### The mark is two things

The **pool** is a soft black ellipse. Soft rather than hard-edged because a
crisp one reads as a plinth the token is standing on, which is another object on
the map, and the whole point is that it is not one. The gradient does the
blurring; `ctx.filter` is slow enough to cost frames on a map with twenty
tokens.

The **ring** is in the token's own ink, and it is the part that earns its keep
in a crowd. Four discs overlapping tell you nothing about which stands where;
four rings a cell apart, each matching the disc above it, tell you everything.

A flying token leaves **the same mark**, at the same size and in the same ink,
rather than the smaller accent-coloured ring it used to. Flying is then not a
second visual language to learn: the mark on the floor is where it *is*, and the
picture above it is where to look. Standing and flying differ by a dashed line
and a label, which is the only thing that actually differs.

### The lift is in world units

`tokenLift()` and `discY()` are in `geometry.js`, in world coordinates, not
screen ones. That matters because **picking has to move with the picture**:
`hitTest` measures from the disc, since clicking what you can see is what anyone
does. Drawing the token somewhere its hit circle is not would have been a
worse bug than the ellipse ever was.

`drawnY()` is still where it stands; `discY()` is where its picture is. They are
the same on a square grid.

### What follows the disc

Everything that rings a token goes through `tokenArc()`, which is now a plain
`ctx.arc`: the health ring, the hover, the turn glow, the cover arc, the
selection. The badges and condition pips used to multiply their offsets by the
squash factor and no longer need to. The flight tether runs to the disc rather
than to the point it is lifted off, or it stopped short of the token it was
tethering.

A flying token gets no *second* mark: `drawTether` already puts one on the real
floor, and another in the air beside it would be saying two different things
about where the creature is.

**Picking accepts either shape.** The disc, because clicking the picture is what
anyone does, and the mark, because it is drawn, it is the size of a cell, and
it is the part that says where the creature is, so somebody aiming at it is
aiming at that token. On a square grid there is no lift, the two shapes are the
same circle, and the second test never fires.

### Walls went over the top of everything

`drawWallsAndDoors()` ran after the layer loop, so a room's outline painted over
every token inside it: a creature standing against the far wall was drawn
*behind* it, and one in a doorway was cut in half by the door. Layer order said
the opposite: Tokens sits above Map and Drawings, so the picture was
disagreeing with the panel that claims to control it.

It now runs with `drawRoomsBase()`, before the items. A wall is scenery.
Something standing in front of it is in front of it.

## Isometric cells

Roll20 has an isometric grid, and it is **a grid type, not a camera
projection**, which is the whole reason this was cheap. The map stays flat,
tokens stay circles, nothing is skewed, and until B19 nothing was depth-sorted
(see **Standing objects** below). Only the lattice changes.

That distinction is worth holding on to: **the isometric part of an isometric
map is the art.** A projection would have meant rewriting `w2s`/`s2w`, turning
every circle into an ellipse, keeping text screen-aligned and depth-sorting the
scene. A lattice is arithmetic.

A diamond is twice as wide as it is tall (the 2:1 every isometric tileset has
used since Civilization), so with the grid size `g` as the width, the centre of
cell `(col, row)` is:

    x = (col - row) * g/2
    y = (col + row) * g/4

which inverts cleanly, so *which diamond is this point in* is arithmetic rather
than a search. The grid draws as two families of parallel lines, `y - x/2 = k`
and `y + x/2 = k`, rather than a mesh that has to be walked.

**A token is an ellipse on an isometric scene.** It is drawn as a circle of
diameter `size × g`, which on a square grid is exactly the cell it stands in,
and on a diamond, which is `g` wide and `g/2` tall, is twice as tall as its own
tile and sits over the two behind it. So its footprint becomes the diamond's
bounding box, which reads as a base lying on the ground plane rather than a
ball floating over it.

Everything that rings a token (the health arc, the hover, the turn glow, the
selection) goes through one `tokenArc()`, so none of them can drift out of
step with the token. Badges and condition pips stay circles, because a pip
squashed is a smudge and they are markers *on* the token rather than part of
its shape, but where they sit follows the footprint, or they float off it.

**Changing the grid size looks like zooming, and that is correct.** A token is
`size × g` across, so it grows with the grid; what the grid size actually
decides is how much a cell covers *relative to a dropped map or a drawing*,
which is why it lives beside the map controls and not beside the zoom.

**`snapCenter()` dispatches on the scene's grid type**, so tokens, lamps and the
arrow keys all follow whichever grid the scene is drawn with and not one call
site had to change.

**The room preview draws the cells themselves**, not a rectangle where they
would be on a square grid. It used to multiply the cell by the grid size to get
a world position, which is true only for squares: on a diamond lattice cell
(2,3) really sits at (-50, 125) and the preview drew it at (200, 300), three
hundred pixels away, while changing exactly the right cells. The preview is now
the same thing the release does, on either grid.

Set it per scene in the Map window, beside the grid colour and size. 64
assertions cover it, including a round trip of all 49 cells around the origin
and the 2:1 ratio: a lattice that drifts off 2:1 stops matching the art it is
drawn over, which is the entire point of the mode.

### Rooms, walls, doors and darkness follow the cell

They were `fillRect` and four axis-aligned edges, which is a square talking,
so an isometric scene got square rooms over a diamond lattice.

The fix rests on one invariant: **a cell's identity does not change with its
shape.** `(cx, cy)` is still the cell, the flood fill still walks the same
neighbours, a door is still on the same edge, and every table saved before any
of this still means what it meant. Only the corners move.

So there is one `cellCorners()` and one edge order, and both shapes answer it:
**edge `i` is always the edge shared with `CELL_NEIGHBOURS[i]`.** That is what
lets the wall loop stay four tests rather than growing a branch per grid type,
and it is what the tests pin: the midpoint of my edge `i` must be the midpoint
of my neighbour's edge `i+2`, the same line described from both sides. Reorder
the diamond's corners and six assertions fail at once.

Three details that only show up when you look:

- **Rooms fill as one path, not cell by cell.** Two abutting shapes leave a
  hairline where their antialiasing does not quite meet.
- **The darkness grows each lit cell by 4% about its own centre**, for the same
  reason in reverse: a seam of fog between two lit cells.
- **A door lies along its own edge**, from the unit vector between that edge's
  corners. On a square grid that is horizontal or vertical; on a diamond it is
  neither, and an axis-aligned bar reads as a stray mark rather than a door.

`nearestEdge()` measures from edge midpoints rather than from a cell's sides,
because a diamond has no side that is "left" or "top", and the distance to a
midpoint answers the same question for both shapes without knowing which it is
looking at.

### Changing the grid carries the placed things with it

Rooms, walls, doors, the arrival spot and what the party has seen are keyed by
cell, so they stay on their cells when the grid changes shape or size. Tokens,
lamps, fixtures and drawings hold world pixels, and used to keep them, so they
landed on other cells (found 2026-12-05). `setSceneGrid()` now carries each one
over with `scripts/gridconvert.js`: a point is read in cell space on the old
grid and written from cell space on the new one, so the middle of a cell stays
the middle of the same cell, and a drawing's points move as a drawing. A change
of cell size works the same way, so tokens, fixtures and drawings follow it
(a drawing's pen width and a label's text grow with the cell). A rectangle or an
ellipse keeps its middle on the same cell and scales with the cell width; a diamond lattice cannot
hold a rectangle's sides. Map art does not move: the grid is laid on it. The
whole change is one undo step (`grid` in `undo.js`).

**Still missing:** a **diagonal measurement** rule for what a diagonal step
costs, as Roll20's Page Settings has. It is a rules question before it is a
code one: Check20 does not say (D8). The other half of what was listed here, an
*Align to Grid* button, is built; see **Maps → Aligning a map to the grid**.

### The isometric lines were in the wrong place

Found and fixed 2026-10-15, alongside Align to grid. Checked in Node against
`cellCorners`; not yet seen.

`isoLineRange()` put the lines at whole multiples of `g/2` in `y ∓ x/2`, which
runs them through the **centres** of the diamonds that `isoCenter`,
`cellCorners`, the snapping and the flood fill all work in. The drawn lattice
was the real one moved down by half a diamond: a token snapped to where two
drawn lines crossed, and a room straddled them.

The top corner of cell (0,0) is `(0, -g/4)`, so its upper-right edge is
`y - x/2 = -g/4`. `isoLineRange()` now returns an `offset` of `g/4` and the
renderer adds it, and `tests/align.test.mjs` checks that every edge of 25
cells lies on a drawn line and that no line crosses a diamond's centre. Cell
identity, saved rooms and doors are untouched: only where the lines are
painted moved. If it looks wrong, the revert is the `offset` in
`isoLineRange()` and the two `+ r.offset` in `drawIsoGrid()`; the align maths
does not depend on how lines are painted.

### Standing objects

Built in B19 (see `docs/notes/B19-iso-standing.md`). On an iso map a tall
thing stands up from the floor and hides a token behind it: pillars, statues,
bookshelves and torches on their stands (B18 fixtures, `tall` in `FIXTURES`),
and any rectangle, ellipse, line or pencil stroke the Narrator marks
**Stands up** in its panel (`tall: true`, iso only), which is drawn as a solid
block in its own colour.

`scripts/depth.js` holds the rule. `paintOrder()` paints the Room group, then
the flat Fixtures (rugs, trapdoors, unmarked drawings, props), then the tokens
and everything standing **together**, back to front by where each stands on
the ground: smaller ground y first, ties left first, a token after an object
at the very same spot. A token sorts by its ground point, not where a flying
one is drawn; a fixture by the middle of its footprint; a drawing by the
middle of its box. `pickOrder()` gives clicks the same answer: tokens and
standing things are one tier, nearest the front first, so where a pillar in
front covers a token's disc the pillar takes the click. Groups keep their
show/hide and lock; only the order mixes. Square maps are unchanged.

## Off the ground

A top-down map has no room for height: a flying creature and the ground it is
over are the same pixel. The answer is the one Homeworld used: a drop line to
the plane below. The token is drawn shifted up the screen, and a dashed tether
runs back to a flattened ring on the square it is actually over.

**`x` and `y` stay the creature's real position.** Only the drawing moves, so
the ruler, the lighting, which room it is in, what a player is allowed to drag
and everything that sync carries all keep working on the ground truth. Two
things follow the picture instead, because they are the picture: the hit test,
so you click the token you can see, and the selection ring.

**The shift is measured in cells**, so it reads the same at any zoom, and it
asks the scene how far a cell is. Ten feet up on a battlemap is two cells; on a
world map at ten miles to the cell it is a fifth of one, rather than flinging
the token off the screen.

**Dragging a flying token works without knowing about any of this.** The grab
offset is taken from where the pointer landed, which is the drawn position, so
the height is preserved as the token moves and the ground position follows
underneath.

`+` and `−` in a token's menu (S17) move it a cell at a time, whatever
a cell measures. Flying is a position rather than a condition, so it lives on
the token and not on the sheet: it is not in `conditions.json`, it is not
cleared by a rest, and inventing a condition for it would have put it in the
condition picker and in Press On, both of which would be lying.

### The ruler measures height

Built 2026-10-14 (G3.6). Written, parsed and tested, not observed.

A point the ruler places may carry a third number: its height, in the scene's
unit, the same number a flying token keeps in `elev`. `legFeet()` measures x
and y across the map in cells and turns them into feet, and puts the height
difference with it as the two sides of a right triangle. Twenty feet across
and thirty up is 36.06.

**On a token, the point is the token.** `rulerPoint()` asks `pick()` what is
under the pointer, and on a token takes where it *stands* (`x`, `y`) and how
high it is. Before this, measuring from a flying token started from the
pointer, in the empty air above the wrong cell, since the token is drawn up
the screen from its square. Only what is drawn can be picked, so a player
measuring to something on a hidden layer gets the floor. Empty floor still
snaps to cell centres as before. The ruler snaps to a token under the pointer
even when the measurement is not meant to be "to the token": a corner placed
on a big token snaps to its centre, which is probably right.

**The label still rounds to the cell.** 36.06 ft reads `35 ft · 7 cells ·
Short`, not 36, because every distance on the ruler is read to the nearest
cell and the band is taken from that rounded figure. Rounding differently only
when something flies would make the same distance read two ways. If the table
wants the exact figure, that is **D8** (what a diagonal costs), and it would
apply to the floor too.

When anything in the path is off the ground the label grows one line saying
how much of the distance was height: `20 ft across · 30 ft up`, or `… down`,
or `… 20 ft up, 20 ft down` for a path that goes over something. A flat path
never shows it.

The band and the movement line read the same total, so they stay consistent:
one cell across and ten feet up is `10 ft · 2 cells · Reach`, where the same
cell on the floor is Melee; and a flier's movement left counts the climb.
