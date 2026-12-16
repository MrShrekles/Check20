# The interface

Moved out of [the README](../README.md) in batch 17 (G6.3), unchanged. A name in bold
such as **One look** is a section heading; the README's index says which file holds it.

## Text size

Every `font-size` in `styles/` is written as `calc(Npx * var(--fs))`: 352 of
them, so one number in `:root` scales all of them and nothing else. Widths,
padding and the map are untouched, which is the point: more readable words in
the same panel, not a zoomed page with the map blown up with it. The largest
step therefore fits fewer words on a line, and that is the trade.

Four steps in Settings → Appearance (0.9 / 1 / 1.12 / 1.26), stored per browser
in `gaslight.textsize` and applied by the inline script in each page's `<head>`
alongside the theme, so nothing reflows on boot.

**If you add a rule, write the size as `calc(Npx * var(--fs))`.** A bare `px`
will simply not scale, and nothing will tell you. The companion follows the same
rule since G0.5: its 593 font sizes are `calc(N * var(--fs))` too, and the test
checks them.

## One look

Built 2026-10-15 (G0.5). Written, parsed and checked as text, not observed in a
browser.

The table and the companion read one palette: `styles/tokens.css` at the
site root, loaded before either app's own CSS (`table.html`, `index.html`, and
the companion's sheet, Home, create-char, narrator and moderation pages; the
companion's service worker precaches it). One name per colour, a dark
and a parchment value for each, two named corners (`--radius-touch`, 14px,
for what a thumb presses; `--radius-pointer`, 8px, for what a mouse
does), a 4px spacing scale, the shadows and the type. **Add a colour there,
not in a stylesheet**, and give it a light value; `tests/css-tokens.test.mjs`
fails if a name has a dark value and no light one, or if a stylesheet uses
a variable nothing defines.

A colour used for words has to pass 4.5:1 on the panels in both themes.
Where a palette colour is right for a border but too dim for text there is
a `-text` twin (`--teal-text`, `--rust-text`); use it inside `color:`. Every
text pair was computed, alpha composited, against WCAG 2.1; the figures are in
[docs/notes/G0.5.md](notes/G0.5.md), with the full map from old names to
new. Not checked: a player's own accent colours used as backgrounds, and the
map canvas, whose two palettes are still in `theme.js`.

**The old names are aliases, for now.** `gaslight/styles/base.css` still
defines all eighteen old gaslight names and `companion/styles/active-sheet.css`
seven of the companion's, pointing at the new ones, because other branches were
editing those stylesheets at the time. The test fails if a gaslight rule outside
`base.css` uses an old name; once nothing does, delete the aliases. Two
companion names cannot be aliased: `--bg` and `--gold` mean other colours in
tokens.css, so a companion rule written with either draws in the table's
colour: rename it to `--surface` / `--gold-mid`.

Dark or light, and the text size, are the viewer's: one pair of
localStorage keys (`gaslight.theme`, `gaslight.textsize`) read by both apps,
so a choice made at the table holds on the phone, and a change in another open
tab arrives through the `storage` event. Each page applies them from an inline
script in its `<head>` before first paint; the companion's controls are drawn
by `scripts/appearance.js` into any `[data-appearance-controls]`.

A character's own two colours (`theme: { a1, a2 }`, set on the phone) come
over with the character and tint the sheet window: the first on the chrome,
the second on the labels, with words in either mixed toward the text colour
so any pick stays readable. `applyAccent()` in `theme.js` accepts only
`#rrggbb`, since the value lands in a style attribute; `tests/accent.test.mjs`
covers the import and the validation. A character made at the table has no
pair, and there is no picker here yet.

**Keyboard focus** is a 2px `--focus` ring on every button, link, tab and
`[tabindex]` under `:focus-visible`, so a mouse click never shows it, in both
apps. `prefers-reduced-motion` turns off transitions and animations app-wide.

The words match too: the phone's party, cast, handouts and loot are
**Party** in both apps; the reference panels are **Rules**; the narrator's
notes are **Journal**. Internal keys (`data-nav="journal"`, `data-sec="ref"`)
did not change.

**Bugs found on the way.** The test refuses a `var(--x)` with no fallback that
nothing defines, and found five that were silently dropping their declaration:
`--text-dim`, `--border` (18 companion borders that never drew), `--bg-hover`,
`--panel-3` and `--card-bg`. They now resolve, so those borders and backgrounds
appear for the first time.

## Windows, and the two rivers

Initiative and Layers were two panels nailed to two corners. The monster book
and the generators were a slide-out rail that covered half the map and could
only ever show one of them. Four narrator tools, three ways of behaving, and no
way to have the book open beside the order.

They are all one thing now. A window has a head that **drags** it, **folds** it
to a single line, and **closes** it. The **river** is the column down the left
edge of the map: drop a window on it and it locks into the stack, drag it off
and it floats where you left it. The river shows itself only while it is
holding something or while a window is being dragged at it, an empty gutter
down the side of a map is just lost map.

`dock.js` does not know what is inside a window. It takes a list of
`{ key, title, icon, elId, bodyId, render, ensure, narratorOnly }` and
`main.js` is the only place that says which panel is which: so the monster book
keeps living in `monsters.js` and the dock never grows an import of it.

- **`render`** fills the body when the window opens, and whenever something
  inside it changes. **`ensure`** is for a panel whose data loads lazily: it
  returns a promise and the window renders again when it settles.
- **`narratorOnly`** hides a window from a player outright. Initiative is *not*
  narrator-only: whose turn it is belongs to the table.
- **Layout is per browser** (`gaslight.windows` in localStorage), not part of
  the table. Which corner you like your initiative in is about your screen, not
  about the campaign.
- **Drag is measured from where the pointer went down**, not per-event
  movement: a slow drag reports a run of sub-pixel moves and would never start.
  A window only leaves the river once it has actually moved 3px, so a click on
  the head folds it rather than undocking it.
- **A fast drag follows the pointer and always ends on release.** Docking a
  window to the stage takes its head out of the page and puts it back, and the
  browser drops pointer capture when that happens; the move and release events
  then never reached the head and the window stuck to the drag. The drag now
  listens on `window`, takes the capture again after the move, and ends on
  pointerup, pointercancel, blur or a mouse move with no button down. A cancel
  drops where the pointer was last seen, not at the 0,0 a cancel reports (the
  left river).

### Every window resizes (ruling 2026-12-16)

Every window pulls out from its edges. **Floating**, all eight handles (four
edges, four corners) show; a pull from the top or left moves the window too, so
the far side stays put. The smallest it goes is its own CSS minimum (the sheet
asks for 340 by 140), never under 180 by 90. The size is remembered per window
beside its position (`w`, `h` in `gaslight.windows`). **Docked**, only the edge
facing the map pulls (the right edge of the left river, the left edge of the
right one), and what it sets is the **river's** width, which the windows in the
column share. That is stored per side and per kind, `gaslight.riverWidths`: a
river holding the book or the generators (`wide`) keeps its own number, so
narrowing the panel column does not shrink the book. It never takes more than
70% of the map. A popped-out window has no handles.

The handles are children of the window, not of the head, so a resize cannot
start a move, and `startDrag` and `startResize` each decline while the other is
live. Same rules as the move: listeners on `window`, ended by pointerup,
pointercancel, blur or a mouse move with no button down. The browser's own
corner grip on the sheet (`resize: both`) is switched off in `dock.css`; the
token pop-up card is not a dock window and stays sized to its content.

### The Rules tab pops out

The Rules tab (`scripts/rulespane.js`) has a pop out button on a slim row above
it. It moves the live Rules mount into its own browser window the way the sheet
does (`scripts/popwin.js`: opened inside the click, on `sheet-pop.html`, filled
once loaded, styles and theme copied, toasts and hover tips routed there). The
pane keeps a one-line note and the button, which now brings it back. Closing
the window, or reloading the table, brings it home. The roll tray finds the
window through `homeOf('rules')` in `sheethome.js`. `sheet.js` still carries
its own copy of the open, copy and close steps; it can move onto `popwin.js`.

### Two rivers, because the table has two sides

The left column is where the narrator's own tools start - the order, the layers,
the book, the generators. The right is free for whatever anybody wants over
there.


Any window can be dragged to either. Which side a thing belongs on is a
preference, not a rule - and the two are the same code, with `side` sitting
beside `docked` in the saved layout rather than replacing it, so a layout saved
before the second river existed keeps coming back on the left instead of jumping
across the map on upgrade.

`riverAt()` measures from each river's **inner** edge - the one facing the map -
plus the same slack, so the catch is identical on both sides without either
needing to know where it sits on the screen.

The character's sheet window docks in the right-hand one by default, where the
old rail of icon buttons was (S14). A window made after start-up (one per
character) joins through `registerWin` and leaves through `unregisterWin`, and a
window that asks to be `wide` widens the river it is docked in.

## The tool rail

- **Select and Pan are one control**, two halves of an oval. They answer the
  same question, what does a drag do, so they read as one switch rather than
  two buttons that happen to be adjacent. The lit half has its
  `box-shadow: inset 0 0 0 1px` cleared: `.tool.on` in the top bar draws that
  ring on the element's own radius, which is square here, so it put a
  rounded-square outline inside a stadium and `overflow: hidden` clipped its
  corners off. The pill is the frame; the lit half only fills it.
- **The building tools are behind a hammer**, not a plus. A plus says “add one
  more of whatever is here”; these are the tools that build the map.
- **The building tools fold away.** Token, Draw, Rooms, Place and Erase live
  behind one button, because a narrator running a fight is not reaching for the
  room builder and five live buttons made it look like they were. The fold
  opens itself when a build tool is chosen by its keyboard shortcut, and its
  button lights while one of them is live, so a shut rail never claims you are
  in Select when the map is in Erase. Remembered per browser.
- **Below the rule, the four window switches.** A lit button is an open window;
  clicking a lit one whose window is folded away unfolds it rather than closing
  something you cannot see.

## Hotkeys

**One table, three readers.** `scripts/keymap.js` holds every key. The handler
in `tools.js` reads it, the in-app card is built from it, and the list below is
printed from it by `node tools/keys.mjs --write`. Keys used to live as a
literal in `tools.js` and a hand-written list here, which is two places to
change and one of them always lagged.

Press **`?`** at the table for the same thing without leaving the page. A
player is shown what a player has, rather than the narrator's keys listed and
then refused.

Keys are ignored while an input, textarea, select or editable field has focus,
so typing in chat never switches tools. Tool keys are ignored with Ctrl or Cmd,
leaving the browser's own shortcuts alone.

### The scheme

First letter of the thing, wherever the letter is free: **S**elect, **P**an,
**R**uler, **T**oken, **D**raw, **L**amp, **E**rase, **M**ap. Two collisions
and how they went:

- **Ruler against Rooms**, both `R`. The ruler won it: measuring happens every
  few minutes of a fight and rooms are built once. The room builder took `B`,
  which is what the rail already calls that group: the building tools.
- **`V` and `H` were kept.** They were the keys for a year, Photoshop and every
  other editor use `V` for select, and a key that costs nothing to keep should
  not be taken from fingers that already know it. They are aliases and stay out
  of the card so it reads one key per row.

<!-- keys:start -->

**Pointer**

| Key | Does |
|---|---|
| `S` | Select and move |
| `P` | Pan the map |
| `R` | Ruler: measure |
| `V, H` | Select, Pan: the old keys, still good |

**Building**

| Key | Does |
|---|---|
| `T` | Token |
| `D` | Draw |
| `B` | Build rooms and doors |
| `L` | Place objects: torches, lamps, furniture, your own image |
| `E` | Erase |

**Panels**

| Key | Does |
|---|---|
| `M` | The Map window |
| `I` | Initiative |
| `Y` | Layers |
| `1 … 5` | Initiative, Layers, Map, Monsters, Generators |

**The selection**

| Key | Does |
|---|---|
| `Arrows` | Nudge one cell |
| `Shift + arrows` | Nudge a tenth of a cell |
| `Delete` | Remove the selection |
| `Ctrl + A` | Select everything you may move |
| `Ctrl + C, Ctrl + V` | Copy the selected monsters and tokens, paste fresh copies beside them |

**Changing your mind**

| Key | Does |
|---|---|
| `Ctrl + Z` | Undo a move, a delete, a drawing, or the map's place |
| `Ctrl + Shift + Z, Ctrl + Y` | Redo |

**The map**

| Key | Does |
|---|---|
| `Drag empty space` | Selection box |
| `Ctrl + drag` | Add to the selection |
| `Middle or right drag` | Pan, whatever the tool |
| `Right click or long press` | A token's menu |
| `Wheel` | Zoom |
| `Double-click empty map` | Ping |
| `Shift + drag` | Measure, from any tool |
| `Alt + double-click a token` | Straight to the full sheet |
| `Alt + drag, in Rooms` | Remove instead of add: cut cells, take off the walls the drag crosses (trial) |

**Drawing**

| Key | Does |
|---|---|
| `Click, click, click` | Polygon corners |
| `Click the first corner` | Close the polygon |
| `Double-click` | Close the polygon |

**Everywhere**

| Key | Does |
|---|---|
| `?` | This card |
| `Enter` | Finish a polygon, or a ruler path |
| `Escape` | Drop a polygon, then the ruler, then the selection, then close things |

<!-- keys:end -->

**Alt while dragging removes** (ruled 2026-12-16, a trial). In the Rooms tool, the
drag that adds a room (Add) cuts instead, and a Wall drag takes off the walls it
crosses instead of drawing them. Alt is read when the press begins, and the
whole drag is one undo step, the same as adding. Cut mode already removes, and
Door and Arrival spot are clicks, so Alt changes nothing there. There is no fog
painting tool, so nothing to re-hide.

A box round several tokens opens the group card. **Roll initiative** there puts
all of them in at once: characters on Agility, monsters on their Physical
check, and anything already in the order is left where it is rather than added
twice.

Dragging empty space used to pan. It now draws a selection box, so panning is
middle-drag, right-drag or the Pan tool (`P`). A player still gets the old pan
on an empty drag: there is nothing on the map they are allowed to marquee.

**The arrow keys move the selection**, one grid cell at a time. A pointer is
for picking something up; arrows are for putting it down exactly, and dragging
onto the right square is fiddly at low zoom and impossible at the pixel level.
The step is the grid's size **whatever the grid is doing** (shown or hidden,
Snap on or off), so a token sitting half a cell off keeps its offset and moves
by whole squares. `Shift` gives a tenth of a cell. They obey the same rules a
drag does: a locked layer refuses, a player moves their own token and nothing
else, and a group moves together keeping its spacing.

**`[` and `]` step through the layers** in the order they are drawn, and say
which one they landed on. Since Select reaches every layer (G1.4), the active
layer only decides where the next new thing lands, so that is what these are
for now; reaching a drawing under a token is a second click on the same spot,
or Alt-click (see **Layers → Selecting across layers**).

**Undo and redo** are the **Changing your mind** group, narrator only, so a
player's `?` card does not list them. `historyFor()` in `keymap.js` reads
Shift as part of the key, unlike the tools, and Alt leaves it alone.

### Undo covers

The Narrator's last fifty changes to the map, on the open scene (`undo.js`,
recorded in `tools.js` and the cards). Checked whole on 2026-11-21 (R15).

Undoable: moving anything (one drag, a group, arrow-key nudges); placing a
token, monster, lamp, fixture, drawing, shape, text label or map, and pasting
copies; deleting (Delete key, a token's card, the group card, the Map window);
a map resized, fitted, nudged or aligned; To back and To front; a fixture
turned or resized; a token flipped; rooms drawn or cut, drawn walls, doors placed or taken off.
A drag the browser cancels (a touch that turned into a scroll) keeps its
move or wall run and its undo, as a release does.

Not undoable, on purpose: anything typed or picked in a card or the token
editor (name, colour, size, mark, Narrator-only, the picture); a door opened
or shut with Select (a play act the players see; the same click puts it
back); Map or Prop for an image (a setting); locking a group; deleting a whole
layer; anything on a sheet (damage, conditions, Mana). A player has no undo:
their token's move is already the room's.
