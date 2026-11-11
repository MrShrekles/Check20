# Testing

Moved out of [the README](../README.md) in batch 17 (G6.3), unchanged. A name in bold
such as **One look** is a section heading; the README's index says which file holds it.

## Testing

Some of this is now automated. The rest is yours, and the list is deliberately
short — it is the things that are quick to check and easy to get wrong, not
every feature in the app.

### What `npm run check` catches

Three passes, and each was added the day a bug got past the ones before it.

1. **Does it parse as an ES module?** Each file is copied to `.mjs` first,
   because `node --check` on a `.js` file parses it as CommonJS, meets
   `import`, falls back to ESM detection and **swallows the syntax error**,
   exiting 0. A literal newline inside a string in `generators.js` passed
   `node --check` and took the whole app down.
2. **Does every named import resolve?** A missing export is not a parse error:
   the file is fine, the graph is not, and the browser fails the whole thing at
   link time with every handler unwired.
3. **Is every cross-module name a file uses actually imported?** `w2s(...)` was
   called in `tools.js` and never imported there. That parses, it links, and it
   throws a ReferenceError on the first `pointerdown` — so every click in the
   app stopped working, with nothing in the console until someone clicked.
   Neither pass above sees it, because nothing is *missing*; a name is simply
   not there. So every name any module exports is known project-wide, and a
   file that uses one without importing or declaring it is reported.

Pass 3 needs to know what is code and what is not, and the first version used
regexes for that. It was not up to it: a template literal with a nested
template in its `${}` leaked its contents, and `/^[+-]?\d+$/` looked like a
division followed by an identifier — both of which showed up as "uses `$`
without importing it". A checker that cries wolf gets muted, so it is a
character scanner now, with a mode stack for nested templates.

### What runs without a browser

```
npm run verify    # both of the below, in order
npm run check     # every module parses as ESM and every import resolves
npm test          # every tests/*.test.mjs, each in its own process
npm run keys      # prints keymap.js into the Hotkeys list below
```

No dependencies — it is all plain Node, so there is nothing to install.

`npm run check` walks `scripts/` and `../scripts/check20/`, names files by
their path, resolves `./` and `../` imports against the importing file, checks
`export { … } from` re-exports (it ignored them before, and Gaslight's
`dice.js` is now nothing else), and strips comments before matching imports.
104 modules as of 2026-10-19.

**`tests/run.mjs` runs every `tests/*.test.mjs`**, each in its own Node
process: each file ends by calling `process.exit` with its own verdict, and a
test that leaves `state` in a strange shape should not be able to break the
next file's. The files are independent on purpose, so several pieces of work
can each add their own without all of them appending to one file and
colliding. A new area gets a new file.

| File | Assertions (2026-10-19) | Pins |
|---|---|---|
| `logic.test.mjs` | 4202 | the rules the table promises — wounds, armor, the floor at 0 and Injured, healing, successes, Advantage, dice formulas — and everything DOM-free here: `moveItem`, scenes and their round trip, the encounter shape, folders, keys, ranges, isometric cells |
| `rules-core.test.mjs` | 109 | the shared folder: the re-exports are the same functions, Advantage over 4000 rolls, every number rule, the Mana sum and its parts, grants, the phone's step keys, class-text detection against the real `class-new.json` and `classes.json`, Mana while the class text is loading, the bridge, and — reading `active-sheet.js` as text — no plain 2d20, no hand-summed check total, no old regex |
| `character-shape.test.mjs` | 92 | one character shape: every older save loads, the phone's save survives a trip through the shape and back exactly, step keys for the two-opening-step classes, feature keys and overrides, the room summary, the vitals the table writes back |
| `cards.test.mjs` | 263 | every message type either app posts, built the way its own code builds it and drawn by both the table's `drawCard` and the phone's `renderChatCard` (in a sandbox), each saying the same total, kept die, successes, damage, target and text; the tray model |
| `parity.test.mjs` | 79 | what the companion had and the table did not: Recover Mana held to the phone's arithmetic, custom resources, and the Rules lists against the real `damage.json`, `conditions.json` and the phone's own `REF_ACTIONS` |
| `review-fixes.test.mjs` | 54 | the cross-reference review: what leaves the narrator's machine (hidden layers, order markers, maps), the encounter's health fields, the shared Press On, rest and Mana-recovery rules, the grouping fallback equal to the shared one |
| `css-tokens.test.mjs` | 121 | the shared look, read as text: every `var(--x)` without a fallback is defined, every dark token has a light value, no old gaslight name outside `base.css`, every companion font size scales |
| `accent.test.mjs` | 10 | a character's colour pair carried from the phone, and only `#rrggbb` accepted |
| `tokens.test.mjs` | 106 | notes on tokens and who may read them, condition looks keyed to `conditions.json`, height on the ruler |
| `align.test.mjs` | 50 | align to grid on square and isometric scenes — every corner of the image's grid lands, not only the two clicked — and the isometric lines on the cells' edges |
| `undo.test.mjs` | 67 | every kind of action moving and coming back, groups, deletions in order, the fifty-action ceiling, the per-scene rule, the keys |
| `layers-images.test.mjs` | 133 | what a click reaches across layers, hidden and locked layers, a player's hand, the second-click and Alt-click steps, image items and their migration |
| `journal-sync.test.mjs` | 75 | journal visibility, the room payload, notes by uid, the narrator's write plan, and the player rule's mirror |
| `order.test.mjs` | 57 | the order across scenes, conditions that count down, resting the party, the end-of-fight card |

Importing the modules is half the point. **`node --check file.js` does not
catch a syntax error in an ES module** — Node tries CommonJS, meets `import`,
falls back to ESM detection and swallows it. A literal newline inside a string
in `generators.js` passed `node --check` and took the entire app down with
`Uncaught SyntaxError` — every handler unwired, the page still painting
perfectly from its static markup. `npm run check` copies each file to `.mjs`
first, which makes Node parse it as what it is, and then resolves every named
import so a missing export fails here rather than at link time in the browser.
Both cases are verified against deliberately broken files. The companion's
classic scripts (`active-sheet.js`, `narrator.js`, `chat-cards.js`) are not
modules; they were checked with `node --check` on `.cjs` copies.

Only DOM-free modules can be imported in Node — `character.js`, `dice.js`,
`state.js`, everything in `scripts/check20/`, and the many files here marked
"no DOM" in the module table. Testing the rest needs a browser and is not worth
automating yet.

### Worth checking by hand

Confirmed working in a browser on 2026-09-23: the table boots, monster and
character cards open, monster book and generators load, marks apply, initiative
runs, chat cards roll, dark mode, save and load.

**Everything below is unverified.** Each group is dated by when it was built,
and every item in it was written, parsed and linked, not observed. The full
lists, with the reasoning behind each, are in [docs/notes/](notes/);
these are merged and deduplicated. In every group, look first for a console
error on load.

**The table, 2026-09-22.**

- [ ] **Player mode** (`?mode=player`). Settings shows Appearance only; a player
      cannot select another player's token, a monster token, or anything on the
      map except their own; double-click gives them nothing they should not
      have. (What the journal shows a player is under 2026-10-15.)
- [ ] **Marks survive a save and load**, and clearing one falls back to the
      name's initials.
- [ ] **Notes and journal entries survive a save and load**, and the count on an
      entry's header matches the notes under it.
- [ ] **Initiative**: Next past the last combatant bumps the round and says so
      in chat; Clear resets it to 1; clicking a linked chip brings the view to
      that token at the same zoom.
- [ ] **A table saved before 2026-09-22 still loads** — monster PL tweaks
      migrate from the old `plOverrides` shape to `tweaks`.
- [ ] **The health ring** does not collide with the dashed selection ring, and
      a character token's ring follows damage applied from the rail.

**Scenes, windows, the ruler and maps, 2026-09-24.**

- [ ] **Scenes keep their maps.** Draw on scene one, add a scene, draw on it,
      go back: both drawings are where they were left, and so is the camera.
      This is the one that matters — a scene that loses a map loses work.
- [ ] **A table saved before today still loads** as a one-page table with
      everything on it, and saving it again gives a `scenes[]` file.
- [ ] **The preview** fills in after a moment on the card you are looking at,
      and updates when you leave a scene.
- [ ] **Per-scene lighting**: turning lighting off on one scene leaves the
      next one lit, and the Rooms sub bar's toggle agrees with the scene's cog.
- [ ] **The wash** sits under the darkness — a dark room stays as dark as it
      was — and does not tint the selection ring, a ping or the hover plate.
- [ ] **Delete the open scene** falls to its neighbour; deleting the last one
      is refused.
- [ ] **Windows**: drag one off the river and it floats; drag it back and it
      locks in at the height you dropped it; fold leaves a single line; a
      click on the head folds rather than undocking; the layout survives a
      reload.
- [ ] **The build fold** opens itself when Draw is chosen with `D`, and its
      button is lit while a build tool is live.
- [ ] **Player mode** hides the scene bar, the build fold, Layers, the book and
      the generators — and still shows the order.
- [ ] **Folders**: dragging one card onto another makes a folder holding both;
      dropping a third on the folder tile joins it; dropping one back on the
      strip loosens it; renaming the tile renames it for every scene inside;
      the arrow tips it out and the folder stops existing.
- [ ] **Dragging with a settings panel open** still selects text in its fields
      rather than starting a drag of the card.
- [ ] **The ruler**: drag measures and lets go; click, click, click lays a path
      whose total is more than the straight line across it; Alt-release leaves
      it on the map; Escape clears the ruler before it clears the selection.
- [ ] **The band** is right at the edges — 10ft reads Reach, 11ft reads Short,
      200ft reads Medium, 201ft reads Long.
- [ ] **Snap on** gives whole cells; snap off measures where you point.
- [ ] **A selected character token** adds the movement line, and a player never
      sees another character's.
- [ ] **Drop an image on the table**: it lands forty cells wide under the middle
      of the view, survives a reload, and the scene preview still renders
      afterwards (the crossOrigin flag is what makes that work).
- [ ] **Paste a link** to an image on a host that sends no CORS headers: the
      map draws, and the panel says the preview has stopped updating rather
      than leaving it a mystery.
- [ ] **A saved table opened on another machine** shows its scenes without
      their local maps, and does not error.
- [ ] **Upload to the room** is offered only when signed in and in a room, and
      says why when it is not.
- [ ] **Grab the map**: click selects it, drag moves it, a corner resizes it
      about the opposite corner, Delete removes it, Escape deselects before it
      touches the token selection.
- [ ] **The Erase tool does not resize the map** — the corner handles belong to
      Select only.
- [ ] **A map survives a reload.** It did not: the scene reader hand-listed
      the fields it carried, so every refresh dropped the battlemap, reset the
      scene scale to 5ft and lost the folders. There are now 60-odd assertions
      pinning a scene's round trip.
- [ ] **The Map window** (left rail, `Map`) sets the open scene's map, grid,
      scale, lighting and wash, and opens when the map on the table is grabbed.
- [ ] **The scene cog** now names and files a scene and nothing else; a scene
      you are not looking at offers no style controls at all.
- [ ] **Save and Load** are in the settings menu and still work.
- [ ] **Clicking works at all.** `w2s` was used in `tools.js` without being
      imported, which threw on the first pointerdown and killed every click in
      the app — tokens, maps, doors, the marquee. `npm run check` now catches
      that class; see **Testing**.
- [ ] **Scene scale**: set a scene to miles and the ruler stops naming bands
      and stops comparing to movement.
- [ ] **Dim and Wash are buttons now** — setting either no longer drags the
      scene card into a folder.
- [ ] **Text size** at Larger does not break the sheet rail, the roll cards or
      the turn cards, and survives a reload without a flash of the old size.
- [ ] **The river is invisible when empty** — no line down the left of the map
      with nothing docked.

**Live sync, 2026-09-27.** The first feature that writes to a shared server —
so the first one where a mistake is not fixed by a reload. Two browsers,
narrator and player, on the same room code.

- [ ] **The narrator drops a token and the player sees it** within a second.
- [ ] **The player drags their own token and the narrator sees it move**, and
      the token does not snap back under the player's hand while they drag.
- [ ] **A player joins a room the narrator has never seen them in** and a
      token appears on the narrator's map named after them.
- [ ] **The narrator switches scene and the player follows.**
- [ ] **A player cannot move anything but their own token** — the rules refuse
      a write to `board/`, and the app refuses the drag.
- [ ] **No echo.** Two browsers open, nobody touching anything: the board is
      not being rewritten in a loop. Watch the Firestore usage graph.
- [ ] **Drawing a lot** eventually warns about the size rather than failing
      silently. 200 pencil strokes is about 343KB; the warning is at 700KB.
- [ ] **Offline** — pull the network and the table keeps working locally, and
      the room badge says so.

**Companion parity and hidden layers (G0.1, G1.1), 2026-10-14.** Two browsers
again: the table as narrator, the companion on a phone or a second window,
same room.

- [ ] **Roll a fight into the order at the table.** The phone's Initiative
      panel shows it, whose turn it is, and the opposition as one Enemy Turn
      when grouping is on.
- [ ] **On the player's turn the phone offers End Turn**, and pressing it moves
      the order at the table. Wrapping past the last one bumps the round on both.
- [ ] **Type a filtered word in the table's chat**: it is blocked, the strike
      lands, and the ban notice appears above the chat box.
- [ ] **`/poll Rest here? | Yes | No`** posts a poll both sides can vote on, and
      a vote on one shows on the other.
- [ ] **Hand out** a journal entry: it appears in the phone's Handouts list.
      **Show everyone** also pops it up on every screen, the table included.
- [ ] **A minion in the Party tab** appears in the phone's Cast list, with its
      wounds once it is on the map and hurt.
- [ ] **Pick a target on the phone and attack**: the table's card says who.
- [ ] **Give the phone player an item**: the phone asks Take it / Leave it, and
      leaving it puts it in the party's loot.
- [ ] **Hide a layer**: nothing on it can be clicked or erased. **Lock** one
      and Erase says so instead of deleting.

**Recover Mana, your own resources and the Rules tab (G0.4), 2026-10-14.**

- [ ] **Health tile.** On a character whose class names a spellcasting check
      (or one set by hand under the Health cog), the Mana tile's label has a
      small **⟳ Recover**. The label row is 8.5px uppercase: the button sits on
      it without pushing the tile taller or wrapping. A non-caster with only
      Spirit's Mana has no button.
- [ ] Click it: the tray opens titled *Mana Recovery (…)*, on the casting check
      with the reason, Advantage buttons, **Recover** as the action. The card in
      chat has no success line, and has *Recovered N Mana — now X/Y*. The tile
      updates. With Mana full, the card says *Mana already at maximum.* With
      "Ask before rolling" off, Recover rolls at once.
- [ ] **Spells panel.** The Mana line has the same Recover button, and it does
      the same thing.
- [ ] **Custom resources.** Health cog → *Your own resources*. Add "Rage" max 3:
      a Rage tile appears under the four, at 3/3, and the cog stays open. Add
      with no name: a toast, nothing added. − and + stop at 0 and 3; typing 9
      gives 3. Rename it and change its max to 1 in the cog: the tile follows,
      current drops to 1. ✕ removes it.
- [ ] **Import.** A phone character with custom resources shows them as tiles.
- [ ] **Long Rest**: Wounds, Mana and the class resource refill; custom
      resources do not.
- [ ] **Rules tab.** Glossary, Damage, Conditions, Actions sub-tabs above the
      search fit the sidebar at its narrowest and at a large text size. The
      glossary works as before, type filter included.
- [ ] **Damage**: the rule line, the tables grouped Physical / Elemental / Realm
      / Other, folded. **Roll** posts a table card and switches to Chat without
      unfolding the table; with the chat speaker set to a character, the card is
      in their name.
- [ ] **Conditions**: grouped, with effect, what it does to rolls, and duration,
      and no Apply buttons. **Actions**: the phone's groups (Actions,
      Half-Actions, Stances, Off-Actions, Non-Actions, Special); **Send** posts
      a note.
- [ ] Type "burn" on the Glossary tab: the tabs show counts and Damage has hits;
      switch to Damage and the matching tables are open. The type filter goes
      off the Glossary tab and comes back on it.
- [ ] No `REF_ACTIONS is not defined` in the console. (A top-level `const` in a
      classic script, reached by bare name from a module: standard, but
      reasoned about rather than seen.)

**Tokens: notes, condition looks, height and Style's way back (G3), 2026-10-14.**

- [ ] **Notes.** Narrator: type a note on a monster token's card and click
      away. A parchment dot appears on the token's right edge; hovering shows
      the note under the conditions, prefixed ✎. The same on a character card
      and on a stat card, with and without a block.
- [ ] A paragraph-long note shows three lines and an ellipsis on the hover
      plate. Emptying the box removes the dot. Escape inside the box puts the
      old text back and does not close the card. A reload keeps notes.
- [ ] **Player view**: dots and plate notes vanish on every token not bound to
      the `player` character; the stat card shows no box. In a room, as a
      player: your own token's note shows read-only, with a dot and on the
      plate; no other token has a dot; `gaslight.state.items.filter(i =>
      i.note)` lists only claimed tokens.
- [ ] **Condition looks.** Bleeding: three drops fall from under the token,
      behind the pips and name. Prone: disc, health ring, mark and selection
      lie down together, tipped; the pips and name close up under it.
      Invisible / Intangible: see-through with a dashed crawling outline,
      Intangible less faint. All four at once looks sane.
- [ ] Scroll a bleeding token off screen: the loop stops (Performance panel or
      CPU). Settings → Appearance → untick *Show conditions on the token*: every
      token draws plain at once, and stays so after a reload. With the OS's
      reduce-motion on, the drops hold still and the outline stops crawling
      without a reload, and the settings hint says so. In the light theme, the
      ghost outline and the drops may want different ink.
- [ ] **Ruler height.** Fly a token up 30 ft (`+` six times, five-foot cells);
      measure from a ground token four cells away to the flying token's
      *picture*: `35 ft · 7 cells · Short` and `20 ft across · 30 ft up`, with
      the line running to the ring on the floor. From the flier to empty floor:
      the same, measured down. Two tokens both at +30: flat, no height line.
      With one character token selected, the movement line counts the climb.
      Snap off: starting on a token measures from its centre.
- [ ] **Style's way back.** Card → Style → Edit token → **← Card** in the
      editor's head: back on the card, editor and panel both closed. Card →
      Style → Edit token, then click the map: both close. The minion editor in
      the Party tab still opens and closes on its own, with no **← Card**. Then
      delete the line in **Known to be missing**.

**One rule set (G0.2), 2026-10-15.** Companion and table.

- [ ] DevTools on the phone's sheet: `window.Check20` is an object.
- [ ] Quick checks: a check given a step grant shows the extra `+1`; one pushed
      past 15 shows `=15` and rolls 15.
- [ ] Boneclad, Spirit 7: Mana max 9; the Mana pill's tooltip says "3 from
      Spirit 7 + 6 from Boneclad, step 0 · casts on Spirit, Boneclad, step 0".
      Wizard: Mana = Spirit/2 + Intellect, and a spell offers Intellect first.
- [ ] Merchant: no phantom +3 Mana any more — a Merchant's max drops by 3.
      Expected, and worth telling players.
- [ ] Buy a path step → the grant dialog opens; pick +1 Agility → Agility
      rises and the step shows "+1 Agility"; tap it, change to +1 Mana → Mana
      max rises. "Decide later" → the step shows "Choose what it grants".
- [ ] Class resource: set max 3 under Resources, grant +1 → 4; edit the base to
      5 → 6. It must not climb on reload.
- [ ] Chat Initiative button rolls with Agility, not +0.
- [ ] In a room: a table roll with Advantage shows the right kept die on the
      phone, and a phone roll shows its die at the table.
- [ ] Table: a character with class and path set shows the source line on
      Health; Mana max includes the class pool once class data loads (the first
      paint may show Spirit's share for a moment — Mana current must **not**
      drop). The Health cog's Mana base placeholder shows the worked number,
      and Casts on's first option names the source and clears an override. The
      Spells panel's Mana tooltip and the cast tray's "why" name the step.
- [ ] Import a phone character who bought steps: steps land on index 1+ (not on
      the free step 0), and grants and the class resource come across without
      double counting.

**One look (G0.5), 2026-10-15.** In each, look for text that cannot be read, a
panel that has lost its edge, and anything that flashes on load.

- [ ] Table, dark: looks as before — teal, gold, cream; nothing missing a
      border.
- [ ] Table, light: every panel — chat, Journal, Party, Rules, the rail's six
      sections, roll cards, the token card, minion cards, the scene strip, the
      Map window, Settings. Gold headings are a deeper gold, teal labels
      darker. Condition chips, card buttons (Attack / Init / Book / Style) and
      gear-kind labels, hovered.
- [ ] Text sizes Small → Larger in both themes: rail, roll cards, tabs.
- [ ] Tab through the top bar, the sidebar tabs and the rail: a ring on each,
      none on a mouse click. Sidebar tabs light and underline on hover.
- [ ] Import a companion character with colours set: the rail's panel edge,
      top rule, section name and tab markers wear them; a table-made character
      looks as before. Switch between the two.
- [ ] The rail's last tab says Rules (tooltip and panel header). The landing
      page in both themes.
- [ ] Companion, dark: looks as before, except status reds slightly lighter and
      **new** borders on the add-equipment search, step buttons and a few
      modals (`--border` now draws), card backgrounds on the two `--card-bg`
      blocks, and pressed states.
- [ ] Companion Settings → Appearance: Light flips at once and survives a
      reload; text sizes apply at once; the same choice shows on the table in
      another tab.
- [ ] Companion, light: Play, Features, Party, Rules, Progression, Chat, every
      drawer and modal, Home, create-char, narrator. Watch the washes, status
      colours and chips. Larger text at 360–390px: the bottom nav, the check
      grid, the resource pills, and the desktop layout at ≥ 900px.
- [ ] Bottom nav reads Chat · Play · Features · Party · Rules · Progression.
      Character Colours sliders still recolour the sheet in both themes.
- [ ] moderation.html in light and dark: panels, muted text and the warn button
      read as before, in goldenrod rather than the darker table gold.

**Align to grid and undo (G1.2, G1.3), 2026-10-15.** The isometric fix first,
because it changes what every isometric scene looks like.

- [ ] **An isometric scene's lines run between the tokens, not through them.**
      A dropped token sits in the middle of a diamond, not on a crossing; a
      room fills whole diamonds.
- [ ] **Align, square.** Drop a battlemap with a drawn grid. Map window → Align
      to grid: a crosshair. Click two far-apart corners; numbered crosshairs and
      a dashed line appear on them, and the boxes hold a guess. Correct them
      and Align: the map's grid sits on the table's everywhere, not only at the
      two corners. The toast says "Aligned to the grid" for a good fit, and how
      many cells off it is when a count is deliberately wrong on one side.
- [ ] Escape cancels while waiting for clicks, and the crosshair goes; so does
      Cancel. Middle-drag pans and Shift-drag measures while aligning, without
      using up a click. Nudge the map between the clicks and Align: the marks
      follow the art, and the result is still right.
- [ ] **Align on an isometric map**: left and right points of a strip of
      diamonds, "N across, 0 down".
- [ ] **Undo a drag**, a group drag, an arrow nudge — each is one Ctrl+Z. Undo
      a Delete of several things: they come back in the same drawing order.
      Undo the eraser, the property panel's Delete and the group card's Delete.
- [ ] **Undo a new token**: the card that opened for it closes. **Redo** with
      Ctrl+Shift+Z and with Ctrl+Y. Undo a lamp move and the light follows.
- [ ] **Switch scene and press Ctrl+Z**: "Nothing to undo". In a room, undo a
      token move: the players see it go back within a couple of seconds.
- [ ] **As a player**, Ctrl+Z does nothing and the `?` card does not list it.
      Ctrl+Z in the chat box still undoes typing.

**Journal sharing and up next (G2.1, G2.4), 2026-10-15.** Narrator in one
browser and a player (`&guest=1` is fine) in another, same room, Settings →
Room open on both to watch reads.

- [ ] Every existing entry shows *Narrator*, and so does a new one. Player view
      lists only *Party* entries, read-only, with no *+ New entry*. A table
      opened as a player on the narrator's machine lists only *Party* entries.
- [ ] Narrator flips an entry to *Party*: it appears on the player's journal
      within a second or two, read-only, with no pill and no delete. An edit to
      its body reaches the player about 2.5s after typing stops, not per
      keystroke.
- [ ] Player adds a note: the narrator sees it under the entry, signed with the
      player's speaker name. Two players adding one at the same moment: both
      survive on both screens. A player has no × on anyone else's notes; the
      narrator removing a player's note removes it everywhere.
- [ ] While a player types a note, the narrator edits the entry: the half-typed
      note, caret and focus survive. While the narrator types in a shared body,
      a player's note does not move the narrator's caret.
- [ ] Narrator flips the entry back to *Narrator*: it leaves the player, the
      toast says the table's notes were kept, and the narrator's card holds
      them. Deleting a shared entry removes it from the player.
- [ ] Narrator reloads: writes stay flat. Narrator offline flips a shared entry
      back and reconnects: it leaves the room, notes kept. The player's console
      shows no permission errors from the journal listener.
- [ ] **Up next.** Share a map onto a second scene, *Mark as next*: the card
      shows *Next*. The player's console shows `pre-loading map …` about three
      seconds later, reads rising by parts + 1 and stopping. Switch to that
      scene: the player's map is there at once, with no fetch logged.
- [ ] Mark a scene whose map is local: the cog says there is nothing to fetch,
      and the player fetches nothing. Mark a scene and switch to it before the
      pre-load finishes: the map arrives at full speed. Reload the player:
      nothing is fetched again. Close the room (narrator.html) during a
      pre-load: the player's fetch stops.

**The order across scenes, durations, resting and the end of a fight (G2.3,
G4), 2026-10-15.**

- [ ] Start a fight with tokens on scene A, switch to scene B: the turn cards
      keep their wounds pills and colour dots. On B, clicking a card for a token
      on A does nothing and hovering lights nothing; Next onto a combatant on A
      toasts and posts without a jump.
- [ ] With a phone on the Initiative panel, switching scene on the table does
      not change what the phone lists. A token on a narrator-only layer of
      scene A still reads as hidden on the phone while the table is on B.
- [ ] Player mode, with the player's token on a scene that is not open: rename
      the character on the phone, reload the table — the token on the other
      page has the new name.
- [ ] **Durations.** The picker's *For [ ] rounds* line fits the token card at
      the default and a large text size. Type 2, pick Bleeding: the pip reads
      `Bleeding · 2 ×` and its tooltip says what happens after. After two new
      rounds a chat line says it ran its rounds and is still on, and the pip
      stays without a number; with *then take it off* ticked, the pip, the
      condition look and the sheet's chip go by themselves.
- [ ] Remove a counted condition by hand and add it again with the box blank:
      no number. Ending the last turn from a phone counts down the same as
      Next. A character's durations survive a save and reload, and a trip
      through the phone (G0.3 carries `condRounds` / `condClears`).
- [ ] **Rest.** Party tab → Rest lists every finished character with its state.
      Long Rest all: wounds and Mana full on every sheet, one chat card naming
      them, the roster updates. Again without resetting: nobody rests, all named
      under *Already rested today*. Reset the day: *Long rest ready* and Press
      On full. A player sees the rows and no buttons.
- [ ] **End of a fight.** Clear an order with a character at 0 and a token with
      its wound ceiling fully taken: the card names both, with rounds and time.
      An empty order posts no card. The card draws on a phone.

**Selecting across layers and images as items (G1.4, G1.5), 2026-10-16.**
Selection first, since it changes every click.

- [ ] A token on a drawing on a map, Tokens not active: click takes the token;
      switch the active layer to Map and click again — still the token.
- [ ] Click the same spot again, slowly (over half a second): the drawing, and
      the toast says "Underneath: …"; again: the map; again: the token.
      Double-clicking a token on a drawing opens its card and does *not* select
      the drawing.
- [ ] Alt-click the token: the drawing under it is selected at once, and
      Alt-drag moves the drawing. Drag a stepped-down drawing from the spot
      where the token is on top: the drawing moves.
- [ ] Lock the Map layer and click bare map: the toast names the layer. A
      marquee over the locked map: no toast, tokens gathered.
- [ ] As a player, clicking another token, a drawing or the map takes nothing;
      Alt-click takes nothing; your own token still drags.
- [ ] The eraser on bare map does nothing; on a drawing over the map it erases
      the drawing.
- [ ] Load an old table with a battlemap: the map is where it was, the same
      size, under the grid, and the Map window shows it with no selection
      needed.
- [ ] Drop a second map: it lands on top, selected, and the Map window lists
      two; clicking each in the list moves the dashed box on the table. Move it
      to Drawings with the Layer row: it draws over the grid; back to Map:
      under it.
- [ ] Size, fit, nudge, Centre and Align act on the selected map only, and
      Ctrl+Z undoes each. Dragging a map, resizing by a corner and arrow-nudging
      it are one Ctrl+Z each; Ctrl+Z after Align puts it back.
- [ ] Delete a map with the Delete key, then Ctrl+Z: it comes back, under the
      tokens, with its picture. Take one off from the Map window, switch scene,
      come back: still gone, and the window's count of maps in this browser has
      dropped. Duplicate a scene, take its map off, switch scenes: the
      original's map is still there.
- [ ] In a room: drop a map, drop a second; a player sees both. Share an older
      local map from the window; the player gets it. Mark a two-map scene up
      next: `nextMapIds` lists two and the player pre-loads both.
- [ ] A narrator on this build with a player on an older one: the player sees
      tokens and no map. Expected; a reload fixes it.
- [ ] Scene previews still update with a map on, and a map from a host without
      CORS still shows the "preview has stopped" warning.
- [ ] Hide the Map layer: its maps disappear (they did not before), and a
      player's board document has no such items. A narrator-only map layer
      with a map on it: Player view hides it.

**One character, and a player's table changes going home (G0.3, G2.2),
2026-10-16.** Two devices on the same Google account: A, a phone with the
companion; B, a laptop with the table in player mode in a room. A character
saved on A to a slot, signed in.

- [ ] **A, old save.** With a pre-G0.3 save in `arc-active-sheet`, the sheet
      shows as before; the save stays old-shaped only until the class data
      loads, and after any change has `shape: 1` and `savedAt`.
- [ ] **A, Boneclad** (or Bannerlord, Demonologist) with bought steps: after a
      reload the same steps are ticked and the grants show.
- [ ] **A, feature edit.** Edit a path step's text and tick *Hide roll*. Reload:
      still edited, no roll button; the save has `featureOverrides['Entry:i']`
      as `{ effect, hideRoll: true }`.
- [ ] **A → B.** Use Press On once on A, then join the room on B: within a few
      seconds B shows A's character — the same wounds, steps, Press On used,
      the edited step's text and no roll button on it.
- [ ] **B → A.** Take 3 damage on B; about 3s later A (open) shows it without a
      reload, and so does the narrator's party list. Add Bleeding with a
      duration on B and let it run out in the order: A shows it added, then
      removed.
- [ ] **A with an unsent change.** Edit notes on A, then within two minutes take
      damage on B: A keeps its notes and takes B's wounds. Change Mana on A and
      background it: B shows the new Mana.
- [ ] **B reload.** Set a token colour and a Mana override on B and reload: both
      kept.
- [ ] **Offline.** B with the network off: damage still applies, and the next
      change writes once it is back. A in airplane mode: the sheet boots and
      saves. B signed out in a room: the old same-device load still works.
- [ ] **Home** shows names and classes for old and new saves; Download from
      cloud still works.
- [ ] **Quota.** Settings → Room on B: an idle player adds about one summary
      write per five minutes; a damage burst adds two writes.

**The cross-reference review fixes, 2026-10-16 to 2026-10-19.**

- [ ] Put a monster on a narrator-only layer, roll it into the order and press
      Next until it is up: the table log, a phone and a Gaslight player all say
      `???`, and the `Initiative:` line does not name it.
- [ ] On a phone in that fight: monsters show no bar and no Healthy/Wounded,
      only **Down** once killed; your own wounds still show numbers.
- [ ] With the opposition grouped and one foe hidden, a Gaslight player's order
      has the same number of turns as the narrator's, and Next lands on the
      same entry on both.
- [ ] Draw on a narrator-only layer: the player's board document has no such
      items. A player's own token on a hidden layer is still theirs.
- [ ] Hand out a journal entry, then set it back to Narrator: it leaves the
      phone's Handouts list. The same with Delete.
- [ ] Delete a room message on the table: it goes from the phones and from
      narrator.html. Delete one on narrator.html: it goes from the table.
- [ ] Open narrator.html and Gaslight on one room and run a fight in Gaslight:
      narrator.html's tracker no longer overwrites the phones' order. Clear
      Gaslight's order; narrator.html can write again.
- [ ] A minion hurt on scene B, viewed from scene A, shows its real wounds in
      the phone's Cast.
- [ ] Phone: a lone foe's turn does not light up the grouped enemies; ending
      your turn into the NPC group posts "NPC Turn"; Take Damage in a room posts
      one card, not two.
- [ ] Phone: take damage to 0 and Injured appears. Press On heals by the roll +
      Survival and repairs by the roll + Crafting total, and clears Injured. A
      Long Rest leaves Broken and clears Concussion and Injured.
- [ ] narrator.html: a monster attack card shows its d20 the way a player's
      does, and a natural 20 or 1 is marked.

**One card, one tray, and Report (G0.6), 2026-10-19.** The companion with and
without a room, then the narrator page, then the table.

- [ ] The phone boots with no console error; the service worker is
      `arc20-v45` and precaches the `check20/` files, `tokens.css` and
      `appearance.js`; offline after one load it still boots, styled.
- [ ] Tap a check tile: the drawer opens on that check, with Sheet and
      Temporary and Advantage / Normal / Disadvantage. Pick Luck from "Any
      other check": the Sheet number changes. With Broken on, Agility opens on
      Disadvantage with the line naming Broken; switching to Luck keeps your
      choice. The keyboard does not open on its own; the roll buttons stay
      reachable on a small phone.
- [ ] A feature with a check and dice: chips for its checks, damage filled in,
      its text shown; Roll posts one card. **Damage only** posts a damage card.
      A feature naming no check says so and offers the list.
- [ ] Cast a spell you can afford: cost line, Mana spent. One you cannot: red
      line, **Cast anyway**, Mana stops at 0, the tag says how short. Untick
      Spend: "Without Mana", Mana unchanged.
- [ ] Weapon: the modal edits and saves; **Attack…** opens the tray with the
      weapon's checks and its attack bonus in the Sheet number. A weapon with
      no damage type sends to the room (it failed before).
- [ ] Recover Mana (⟳) on the phone: the tray on the casting check; the card
      says how much came back, with no successes line.
- [ ] Cards: crit and fumble colours, the struck-through dropped die, success
      pips animating on the newest card only, damage ×2 on a natural 20,
      Provoke! posting (a line when the narrator locks it), the damage-table
      button rolling. Long messages fold with Show more; emoji-only messages
      are big and their animation still plays on every screen.
- [ ] In a room: a table note (tap a formula button and it rolls), a table
      round, a damage-table card and a system line all draw on the phone.
- [ ] Narrator page: every card type draws; voting, delete and undo, the
      damage-table button and reactions still work; Report writes to
      `reports/`; a monster's roll button posts a card with a number.
- [ ] Table: cards look as before — the duel layout, the d20 shape, the note
      card's named pieces, turn and round markers, polls, the target pill, a
      card lifting on sidebar hover. A phone weapon attack, feature, recovery,
      initiative call and damage-table roll each draw as a card, not a blank
      bubble.
- [ ] Table, as narrator, hover a phone player's message: the 🚩 at the row's
      end; a reason writes a report. Not on your own messages, not in player
      mode, not on offline ones.
- [ ] The table's roll tray behaves as before: a check swap moves the modifier
      and the forced Disadvantage; Cast anyway on a short pool.

### Known to be missing rather than broken

- Monster tokens dropped before 2026-09-22 have no `hpMax`, so no ring. Either
  set a max on the card or run, in the console:
  `gaslight.state.items.forEach(i => { if (i.monster && i.pl && !i.hpMax) { i.hpMax = i.pl * i.pl; i.taken ||= 0; } }); gaslight.requestDraw()`
- The phone's tray has no "Ask before rolling" off switch; the table's does.
- The phone has no rename for custom resources (the table can, and the phone
  keeps the name), and no override for Mana or the casting check (it shows
  detection only; the table's overrides ride along in the shape).
- Conditions with a duration are set only from the token cards' picker. The
  sheet's own chips, the Rules tab and the group card still add open-ended
  ones, and a condition already on cannot be given a count without taking it
  off and adding it again.
- Gaslight does not list class features, so a class-feature edit made on the
  phone (`class:<class>:<feature>`) is carried but not shown here.
- A character made at the table in player mode is not created in the cloud; it
  plays locally and writes the room summary only.

### Recently added

The G0–G4 work, 2026-10-14 to 2026-10-19: one rule set, one character shape,
one card and one tray shared with the companion; one look; the phone's Recover
Mana, custom resources and Rules lists at the table; align to grid; undo;
selecting across layers; maps as items; the journal shared with the party;
up next; a player's table changes going home; the order across scenes;
conditions that count down; resting the party; the end-of-fight card; notes on
tokens; condition looks; height on the ruler; Report at the table; and the
cross-reference review's fixes. Each has its own section above, and
[ROADMAP.md](../ROADMAP.md) has the dates.

Scenes and windows, 2026-09-24:

- **A table has pages.** Each scene keeps its own map, layers, grid, camera,
  lighting and colour wash. The strip across the top of the stage shows each
  one as a preview of how it looked when you left it; the cog on a card opens
  what that scene *is* — name, lighting, dim, wash — rather than what is on
  it. See **Scenes** for the model and the one thing that can go wrong with it.
- **Four panels became one kind of thing.** Initiative, Layers, the monster book
  and the generators are windows: drag them, fold them to a line, lock them
  into the river down the left edge or let them float. The book can be open
  beside the order now, which it never could. See **Windows, and the river**.
- **The tool rail regrouped.** Select and Pan as one oval, the five building
  tools folded behind one button, the window switches under a rule.
- **The slide-out narrator rail is gone**, and 2,145 characters of its CSS with
  it.
- **Folders for scenes**: drag one card onto another and they group, the way the
  website's session board does it. Still a plain string on the scene rather
  than a tree. The strip is ten across and two deep.
- **A text size setting**, four steps, scaling all 352 font sizes in the
  stylesheets from one variable.
- **A ruler** (`M`), with waypoints for measuring round a corner, pinned lines,
  and Check20's own range bands — Melee, Reach, Short, Medium, Long — parsed
  out of the glossary rather than hardcoded.
- **Battlemaps**, from any of three places: kept in this browser (the default,
  free and offline), uploaded to the room, or linked. Drop one on the table.
  See **Maps**.
- **A scene measures in its own units**, so a world map stops claiming things
  are at Short range.
- **The grid belongs to the scene**: colour, strength, size and what a cell
  measures, all in its cog. A battlemap and a world map do not want the same
  lines.
- **`npm run check` has a third pass**, for a name used but never imported.
  That bug class had taken the whole app down twice.
- **The scene cog is a cog**, and its sliders are buttons — a slider inside a
  draggable card dragged the card.

Features and chat, 2026-09-24:

- **A feature says what it does while it is shut.** A closed card carries the
  first sentence and a *Read more*, instead of nothing. Eleven path steps used
  to be eleven names; you had to unfold each one to find out which was which.
- **A family is one card.** The base *is* the disclosure now — its head, tags
  and buttons when shut, its own text and its upgrades nested inside it when
  open. There is no separate grey `Bloodletting 4` bar above it any more:
  Bloodmark and Regen are not four features, they are how Bloodletting behaves.
  An upgrade's own fold stops its click, so opening one does not shut the base
  it sits in.
- **The chat box is a textarea**, three lines and draggable taller. Enter sends,
  Shift+Enter is a new line, and the log keeps the breaks (`.msgtext` is
  `pre-wrap`).
- **The dice are behind a button.** The check row, the d4–d% row and the slash
  hints fold into `#chatTools`, opened by the `d20 Dice` toggle. They took a
  third of the panel to sit there unused, and whatever comes next — a GIF
  keyboard, emotes — has somewhere to live.

Offline and visual work, 2026-09-22:

- **Dark and light.** A toggle in the top bar, remembered per browser and
  applied before first paint. The palette lives entirely in CSS variables;
  the canvas keeps its own two palettes in `theme.js`, since reading CSS
  variables every frame would be wasteful.
- **Chat notifications.** A count on the Chat tab while you are looking
  elsewhere, and a toast for anything that happens to the character in the rail.
- **Rolls jump to Chat**, so an attack shows its result without a click.
- **Roll cards read along one line** — label, the dice that landed, then the
  total. They only stack on a narrow screen. An attack puts its check and its
  damage **side by side** (`duel` on `.rcbody`), wrapping to stacked when the
  sidebar is dragged under about 300px. The class had been in the markup since
  roll cards existed with no rule behind it, so they always stacked.
- **Progression grouped** into Next, Taken and Locked, with a count and bar
  per path and talent.

Narrator and table work, same day:

- **A settings menu** in the top right. The theme moved into it (dark is the
  standard), alongside the table's own options, which the narrator sets for the
  room and which save with the table.
- **Auto-rolled damage tables**, off by default, with the narrator choosing how
  many successes it takes.
- **Monsters tuned on the fly.** Power level, checks, damage and which check an
  attack uses, all editable and saved per monster. Physical and Mental share
  the power level as one budget, as 97 of the 99 written monsters do.
- **Monster tokens** dropped straight from the book, sized by the monster and
  coloured by its origin, and a way back from a token to its stat block.
- **Marks on tokens**: shapes in the token's ink, or an emoji.
- **Send to chat** on monster features, spell effects, attacks, lore, generator
  results and journal entries, as a card that keeps its formulas rollable.
- **Player notes on journal entries**, signed by the chat's speaker, with the
  entry itself read-only in player mode.
