# B18: Fixtures

Objects on the map: a Place tool with a palette of drawn objects, lamps and torches the players can see, and the Narrator's own images as props. Built 2026-11-12 from the rulings of that day's hand check.

## What was built, and where

- `scripts/fixtures.js` (new, pure): what an object is. `FIXTURES` (the palette), `fixtureSpec`, `fixtureShape`, `footprintSize`, cell space (`toCell`, `fromCell`), `snapFixture`, `footprintRect`, `footprintCorners`, `standHeight`, `fixtureBounds`, `fixtureHit`, `makeFixture`, `reshapeFixture`, `turnPatch`, `fixturePose`, `givesLight`, `affectsLight`, `fixtureName`.
- `scripts/fixtureart.js` (new): the pictures. `drawFixture` (one object, or an old lamp item) and `drawFixtureIcon` (a palette button's picture). Vector paths only, colours only from `mapPalette()`.
- `scripts/theme.js`: the objects' colours (`fix*`: wood, stone, iron, cloth, books, flame, glow, ink, shades) in both map palettes.
- `scripts/render.js`: a fixture or an old lamp is drawn with `drawFixture` for everyone (the lamp used to be skipped in Player view); its selection is its footprint (and on iso the box it stands in); the player's darkness finds its cell from its middle on the floor.
- `scripts/geometry.js`: `itemBounds` gives a fixture's (and an old lamp's) box.
- `scripts/hittest.js`: a fixture or old lamp is hit on its footprint, and on iso on what stands up from it.
- `scripts/lighting.js`: lamps and torches light by the B5 lamp rule, whether an old `lamp` item or a fixture that gives light (`givesLight`).
- `scripts/tools.js`: the Place tool. Click places the chosen object lined up with the cells and selects it; a click on an object already down picks it up and drags it, as Select would; a dragged fixture snaps by its footprint; the light is worked out again when a light-giving object moves.
- `scripts/undo.js`: new `fixture` action (`fixtureAction`, a turn or a resize); the `light` flag of every action now comes from `affectsLight`, so undoing a torch move relights.
- `scripts/props.js` and `table.html` (`#popFixRow`): the object's panel has its footprint in cells (across by deep, 1 to 6) and Turn. To back / To front, Lock and Narrator only were already there for every item.
- `scripts/toolbar.js`, `table.html` (`#sub-place`), `styles/subbar.css`: the palette bar, one button per object with its picture, and **Your image**. Pictures redraw on theme change (`drawPalette`, called from `main.js`).
- `scripts/scenes.js`: `pickMap` and `putMapOnScene` take `{ prop: true }`; a prop is placed two cells across under the middle of the view and `addImage` puts it straight into Fixtures.
- `scripts/keymap.js`: `L` is Place (it was Lamp). `docs/interface.md` regenerated.
- `scripts/state.js`: `TOOL_LAYER.place`, `state.placeFixture` (not saved: `persistence.js`).
- `scripts/layers.js`, `docs/map.md`, `docs/interface.md`: wording.
- `tests/b18-fixtures.test.mjs` (new, 300 checks); `tests/logic.test.mjs`: the tool list has `place` where it had `lamp`.

## The palette

| Type | Footprint | Light | Tall on iso (B19) | Standing height |
| --- | --- | --- | --- | --- |
| torch (on a stand) | 1 by 1 | 30 ft | yes | 1 cell |
| lamp | 1 by 1 | 30 ft | no | 0.42 |
| chest | 1 by 1 | | no | 0.34 |
| table | 2 by 1 | | no | 0.4 |
| barrel | 1 by 1 | | no | 0.52 |
| crate | 1 by 1 | | no | 0.5 |
| pillar | 1 by 1 | | yes | 1.35 |
| statue | 1 by 1 | | yes | 1.2 |
| trapdoor | 1 by 1 | | no | flat |
| arch (no door) | 1 by 1 | | no | 1.1 |
| bed | 1 by 2 | | no | 0.3 |
| bookshelf | 2 by 1 | | yes | 1.05 |

## Data shape

```
{ id, layerId: 'g-fixtures', kind: 'fixture', fixture: 'chest', x, y, w, h, rot,
  narrator?: true, locked?: true }
```

- `x, y`: the middle of the footprint on the floor, in world units.
- `w, h`: the footprint in cells before turning, whole numbers 1 to 6.
- `rot`: 0, 90, 180 or 270. A quarter turn swaps the footprint and the object is lined up with the cells again round where it was.
- An unknown `fixture` (a newer build's type on an older screen) keeps its name and is drawn as a crate.
- An old `{ kind: 'lamp', x, y }` is read as a 1 by 1 lamp fixture: drawn, picked and lit as one, never rewritten.
- A prop from **Your image** is an ordinary image item with `prop: true` (B4).

Nothing new is saved or synced apart from the items themselves, which already travel in `state.items` and on the board.

## How the art works

`drawFixture` takes the screen point of the object's middle and a cell's width on screen, so the map and the palette draw with the same code.

- **Square map**: a glyph from above, drawn in the object's own cell units with the context moved, turned and scaled, so it fills its footprint at any zoom.
- **Isometric map**: the object stands up. Boxes (chest, crate, table top, bed, bookshelf, plinths, arch posts) draw their two or three sides that face the viewer, darker on the left, then the top with the same glyph from above laid on it. Round things (barrel, pillar shaft, torch stand, lamp) are cylinders with a side shade. A trapdoor is the glyph laid on the diamonds.
- Lamps and torches carry a soft glow. Outlines scale with the zoom and never drop below a hairline.
- Narrator-only: a dashed outline round the footprint in the palette's `narrator` colour.

## Choices the spec did not settle

- The Lamp tool became the Place tool and kept its key (`L`). A new lamp is a lamp fixture; old lamp items stay as they are.
- The Place tool stays chosen after a click, for furnishing a room in a run. A click on an object already down picks it up instead of placing another (Alt-click places over it).
- Objects take their colours from the theme, not a colour picker, so the panel has no Colour row for them.
- Footprints go up to 6 cells a side; size is chosen as two numbers, across and deep, before turning.
- Turning is allowed on iso too (a quarter turn in cell space), not only on square.
- A prop is placed two cells across rather than the forty a map gets.
- The arch is not tall (it is not on the ruling's list), so on iso a token behind it is drawn over it. If that reads wrong, it is one flag in `FIXTURES`.
- Old lamp items are now hit on their whole cell, not a small circle.

## Check by hand

1. Narrator, square scene: open the build fold, press Place (or `L`). The palette shows twelve objects with pictures. Pick Chest, click a cell: a chest appears in that cell and is selected. Click the chest again: it is picked up and can be dragged; it snaps cell to cell.
2. Pick Table, click: it covers two cells. In its panel press Turn: it covers two cells down. Set Cells to 3 by 1: it grows. Ctrl+Z steps back through each change, Ctrl+Y forward.
3. Put a torch in a dark room (Line of sight scene with walls) with a player token 10 cells off in line: the player sees the torch's lit area and the torch itself. Tick Narrator only on the torch: on the player's screen it and its light go.
4. Player view on the Narrator's screen: lamps and torches are drawn (they used to vanish). An object in a never-seen black cell is not drawn.
5. Open a table saved before today with lamps on it: each shows as a lamp object for the Narrator and the players, and still lights.
6. Object panel: To back and To front move it under or over a drawing in Fixtures; Lock stops drags, nudges and the eraser; Hide the Fixtures group in Layers: every object goes.
7. **Your image**: pick a PNG. It lands two cells across in the middle of the view, over the grid, and the Map window shows it as a Prop. In a room the players get it.
8. Switch to an isometric scene: each object stands up (chest box, barrel drum, pillar, statue on a plinth, bookshelf with books on its open side, torch on a stand with a flame); the trapdoor lies flat. Turn the bookshelf four times: the books show when the open side faces the viewer.
9. Switch the theme: the objects and the palette's pictures change to the light palette.
10. Zoom far out and far in: the objects stay readable and their outlines stay thin.
