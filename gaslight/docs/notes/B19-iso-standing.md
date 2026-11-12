# B19: Standing objects on isometric maps

On an isometric map tall things stand up from the floor and hide tokens behind them, and a token in front of one covers it. Built 2026-11-12 from that day's ruling, on top of B18's fixtures.

## What was built, and where

- `scripts/depth.js` (new, pure): `TALL_KINDS`, `canStand`, `TALL_DRAWING`, `standsUp`, `groundPoint`, `depthOrder`, `paintOrder`, `pickOrder`.
- `scripts/render.js`: the group loop is now one walk of `paintOrder(...)`; a drawing that stands up is drawn with `drawTallDrawing`; the cull reaches above a standing drawing's box.
- `scripts/fixtureart.js`: `drawTallDrawing` (a rectangle as a block, an ellipse as a drum, a line as a wall piece, a stroke as a run of wall, a polygon with a lid), solid in the drawing's colour with the palette's shades.
- `scripts/hittest.js`: `hitsTall` (a standing drawing is hit where it is drawn); `pickStack` sorts with `pickOrder`.
- `scripts/props.js`, `table.html` (`#popTallRow`): **Stands up** in a drawing's panel, the Narrator's, shown on iso maps only.
- `docs/isometric.md`: a **Standing objects** section; `scripts/geometry.js`: its comment no longer says nothing is depth-sorted.
- `tests/b19-iso-standing.test.mjs` (new, 78 checks).

## What stands up

- Fixtures with `tall` in `FIXTURES` (B18): pillar, statue, bookshelf, torch (on its stand).
- A rectangle, ellipse, line or pencil stroke (open or closed) with `tall: true`. The flag is set by the **Stands up** box and does nothing on a square map. Labels, images and tokens cannot be marked.
- Everything else stays flat and under the tokens as before: rugs, trapdoors, chests and the other low fixtures (they are drawn standing, but low), props, unmarked drawings, old lamp items.

## How depth order works

`paintOrder(items, layers, { iso, playerView, boundsOf })` returns every item to paint with its group, bottom to top:

1. Each shown group in turn (Room, Fixtures, Tokens), its items in `state.items` order, as before.
2. On an iso map, a token, or a Fixtures item that stands up, is held back instead.
3. The held-back items are painted last, together, by `depthOrder`: smaller ground y first (further up the screen is further back), then smaller x, then at the very same spot a token after the object, then item order.

The ground point is a token's own `x, y` (a flying token sorts by the ground under it, not where its disc is drawn), a fixture's footprint middle, a drawing's box middle.

Clicks: `pickOrder(found, { iso, boundsOf })`. On a square map it is the B4 rule (tier, then drawn last). On iso, tokens and standing things are one tier, ordered nearest the front first by the same `depthOrder`, so the click finds what is painted on top: a pillar in front of a token wins where its shaft covers the token's disc, and the token wins where it stands in front of the pillar. A pillar is hit on its whole column (B18 `fixtureHit`), and a standing drawing on its block (`hitsTall`).

Groups keep their show/hide and lock: a hidden group's items are not painted or picked, a locked group's are not taken by the hand, wherever they fall in the order.

## Choices the spec did not settle

- A multi-cell object sorts by its middle. A token tucked against one end of a 2-cell bookshelf, closer to the front than that end but behind the middle, is drawn behind it. A proper per-cell split was not worth it for two-cell objects; noted in case it looks wrong.
- Every fixture is drawn standing on iso (B18), but only the tall ones mix with the tokens. A token behind a chest is drawn over the chest's top, which is low enough to read right.
- The arch is not tall (not on the ruling's list), so a token walking through it is drawn over its lintel. One flag in `FIXTURES` changes it.
- A standing drawing is a fixed 0.9 cells high and solid. Its fill strength is not used: a see-through block could not hide anything.
- **Stands up** is a setting like Narrator only, so it is not in the undo history.
- The box is offered only on iso maps. A drawing marked on iso keeps the flag on a square map and just draws flat.
- A standing drawing's selection box is still its flat box.

## Check by hand

Use an isometric scene.

1. Place a pillar (Place, Pillar) and two tokens, one a cell up the screen behind it and one a cell down in front. The pillar hides the lower part of the token behind it and the token in front covers the pillar's foot. Drag the tokens round the pillar: each is behind it above, in front of it below.
2. Click the pillar's shaft where it covers the back token's disc: the pillar is selected. Click the front token where it covers the pillar: the token is selected.
3. Same with a statue, a bookshelf and a torch. A trapdoor, rug and chest stay under the tokens.
4. Draw a rectangle, open its panel: **Stands up** is there. Tick it: it becomes a solid block in its colour; tokens behind it are hidden. Untick: a flat outline again. Do the same with a line (a wall piece) and a closed polygon (a block with a lid).
5. Layers: hide Tokens (the pillar stays), hide Fixtures (the pillar goes, the tokens stay). Lock Fixtures: clicking the pillar's shaft finds the token behind it.
6. Switch the scene to a square grid: everything paints exactly as before, the Stands up box is gone, a pillar is a flat glyph under the tokens.
7. Player view and a player's screen: the same order; a Narrator-only pillar is not there and hides nothing.
8. A flying token behind a pillar: sorted by the ground under it, so it is behind the pillar even though its disc is drawn higher.
