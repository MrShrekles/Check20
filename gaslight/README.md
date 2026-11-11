# Gaslight Table

A Check20 virtual tabletop. Canvas map with room-based lighting, layers, tokens, drawing tools, dice, a party roster and the Check20 glossary.

## Picking this up in a new session

Read this first, then [ROADMAP.md](ROADMAP.md), **Known weak points** and
**Testing**. The build notes for each roadmap task — what moved where, the
calls made, every hand check and what was left undone — are in
[docs/notes/](docs/notes/), one file per task or pair of tasks; this README
carries their prose, and the notes stay as the detailed record. Three things
about how this project is worked on:

- **Run what can be run; do not drive the browser.** `npm run verify` checks
  every module parses and links, then runs the rules tests. Do that before
  handing anything over. No browser runs, no screenshots, no Playwright —
  clicking is the user's, and they are often away from the machine.
- **Never claim a browser behaviour you have not seen.** Anything only reasoned
  about is written, parsed and linked, not observed. Say which it is. When
  something does not work, the console error is worth more than an hour of
  reading the code — ask for it early.
- **`node --check` is not a parse check here.** It exits 0 on a broken ES
  module. Use `npm run check`, which copies to `.mjs` first and also resolves
  every named import. This cost a whole session once already.
- **This folder now lives inside the Check20 project and shares its data.**
  It was a clone with its own copies of `data/`, `scripts/`, `assets/` and the
  companion app; those were duplicates and are gone. Everything shared is read
  from the parent with `../`, so a data edit lands in one place.

### Where it sits

Done 2026-09-23. The VTT lives in the Check20 project and reads its data.

```
Rulebook Project/          the site root, published by Netlify
  data/                    shared game data
  assets/                  shared art and icons
  scripts/                 shared: firebase.js, auth-gate.js + the website's own
    check20/               the Check20 rules both apps run: dice, rules, detect,
                           character, shape, cards, tray, and bridge.js for
                           classic scripts
    chat-cards.js          the companion's chat card and moderation, also loaded
                           by table.html
    appearance.js          the companion's Dark/Light and text-size controls
  styles/tokens.css        the one palette, read by both apps
  companion/               the phone app, was active-sheet/
  gaslight/                this VTT
  index.html, species.html, ...   the rulebook website
```

**What reaches outside this folder, and how.** The rule that catches people:
`fetch()` and `location.href` resolve against the *document* (`Gaslight/table.html`),
so they go up one level; `import()` resolves against the *module*
(`Gaslight/scripts/session.js`), so it goes up two.

| Where | Path | Resolves against |
|---|---|---|
| `scripts/data.js` | `'../data/'` | the page |
| `scripts/glossary.js` | `'../data/glossary.json'` | the page |
| `scripts/rooms.js` | `'../companion/active-sheet.html'` | the page |
| `scripts/session.js` | `'../../scripts/firebase.js'` | the module |
| `scripts/character.js`, `charsync.js`, `chat.js`, `chatsync.js`, `conditions.js`, `dice.js`, `encounter.js`, `features.js`, `party.js`, `polls.js`, `reactions.js`, `recovery.js`, `resources.js`, `rollcards.js`, `rolltray.js`, `rooms.js`, `sheet.js`, `spells.js`, `tables.js` | `'../../scripts/check20/…'` | the module |
| `index.html` | `'../styles/tokens.css'`, `'../scripts/auth-gate.js'`, `'../scripts/firebase.js'` | the page |
| `table.html` | `'../styles/tokens.css'`, `'../scripts/check20/bridge.js'`, `'../scripts/automod-wordlist.js'`, `'../scripts/chat-cards.js'` | the page |
| `tests/logic.test.mjs` | `'../../scripts/chat-cards.js'`, read as text | the test file |
| `tests/rules-core.test.mjs`, `cards.test.mjs`, `character-shape.test.mjs`, `parity.test.mjs`, `review-fixes.test.mjs` | `'../../scripts/check20/…'`, `'../../data/class-new.json'`, and the companion's scripts read as text | the test file |

**`scripts/check20/` is the shared core** (decision D11). The rules, the
character's shape, what a chat card says and what the roll tray asks are
written there once, as ES modules with no DOM. Gaslight imports them — its
own `dice.js` and `character.js` re-export the moved names, so most modules
here never name the shared path. The companion is classic scripts, so it
reads them as `window.Check20`, which `bridge.js` sets: one `<script
type="module">` placed before the page's classic scripts, on the phone's
sheet, Home, the narrator page and `table.html`. See **One rule set**,
**One character** and **One card, one tray**.

`chat-cards.js` is the companion's, loaded as a classic script so the table
runs the companion's own chat moderation, handout pop-up, Report control,
*Show more* handler and `REF_ACTIONS` list rather than copies of them. Its
per-type renderers are gone: `renderChatCard()` draws through the shared
card. The turn-order grouping it plays (`groupedTurnOrder()`) hands over to
`Check20.groupedOrder` once the bridge has loaded, and keeps its own body as
the fallback; a test holds the two equal, group names included, so the turn
order the phone plays can never drift from the one the table sends.

`styles/tokens.css` is the one palette, loaded before either app's own CSS
(see **One look**). `scripts/appearance.js` draws the companion's Dark/Light
and text-size controls; the table has its own in Settings, and both read the
same two localStorage keys.

`styles/*.css` and `scripts/*.js` inside this folder are plain relative links
and need nothing. The VTT references `assets/` zero times.

Netlify publishes from the repo root, so this folder deploys as it stands; no
config change was needed. The companion app's service worker precaches only its
own files with `./` and `../`, so it never sees the VTT.

Still not done, and a much bigger job: the full `check20/` layout in which the
website itself becomes `rulebook/` and the shared scripts move to `shared/`.
That touches 25 HTML pages, the service worker and Netlify. Nothing here
depends on it.

## Running it

ES modules and `fetch` need a server — the page will not work from `file://`.

- VS Code: right-click `index.html` → **Open with Live Server**

`index.html` is the lobby: choose Narrator or Player, sign in, pick a room.
`table.html` is the table itself, and still opens directly with no room and no
account for solo prep.

**Sign-in and 127.0.0.1.** Live Server serves on `127.0.0.1:5500`. Firebase
Auth only allows sign-in from its authorised domains, which include
`localhost` by default but not necessarily `127.0.0.1`. If Google sign-in
fails with `auth/unauthorized-domain`, open `http://localhost:5500/` instead,
or add `127.0.0.1` in the Firebase console under Authentication → Settings →
Authorised domains.
- or: `npx http-server -c-1 .` and open http://127.0.0.1:8080

**On a phone.** `.vscode/settings.json` sets Live Server's host to `0.0.0.0`,
so the table is reachable from the same Wi-Fi at `http://<this machine's
IP>:5500/index.html` (`ipconfig` gives the address). Restart Live Server after
changing that setting, and allow it through Windows Firewall on private
networks. Sign-in will not work from a raw IP — see above — but the table
itself opens without an account. The layout is built for a desktop; the rails
and sidebar are tight on a phone.

## Layout

Everything in this folder is the VTT's own, and nothing here is a copy of
anything. What it shares with the companion — the rules, the character shape,
the chat card, the roll tray and the palette — it imports from the site root
(`../scripts/check20/`, `../styles/tokens.css`) rather than keeping here.

```
index.html          the lobby: narrator or player, rooms, joining
table.html          the table
package.json        npm run verify / check / test / keys — no dependencies
scripts/            the VTT's 96 ES modules, see below
styles/             base, topbar, subbar, stage, dock, scenes, sidebar, sheet,
                    rollcards, narrator, landing
tests/              one *.test.mjs per area, run with npm test
tools/              check-modules.mjs, the real parse and link check;
                    keys.mjs, which prints the hotkey list into this file
docs/notes/         the build notes for each roadmap task
```

Shared things are read from the parent: `../data/`, `../scripts/firebase.js`,
`../scripts/auth-gate.js`, `../scripts/check20/`, `../scripts/chat-cards.js`,
`../styles/tokens.css` and `../companion/`. See **Where it sits** for the
exact paths and which ones resolve against the page rather than the module.

### Modules

Dependencies run one way, top to bottom. Nothing imports a module below it.

| Module | Holds |
|---|---|
| `dom.js` | `$` (memoised `getElementById`), `esc`, `toast` |
| `state.js` | `state` (everything that is saved), `ui` (selection, drag, pings), `computed` (caches), layer index |
| `geometry.js` | world↔screen, grid snapping, item bounds, luminance, and `moveItem`/`normaliseItem` — the only place an item's coordinates change — and the map's placement: resizing about its centre, and solving it onto the grid from two of its own corners |
| `view.js` | canvas surfaces, viewport metrics, `requestDraw()` frame scheduler |
| `lighting.js` | room regions, doors, `computeLight()` flood fill |
| `render.js` | `draw()` and everything it paints |
| `hittest.js` | picking: what a click reaches — every visible, unlocked layer by precedence, the step down to what is underneath, and the locked layer in the way; doors under a point |
| `undo.js` | undo and redo: the per-scene history on `ui`, the actions it holds (including `place` for an image's size and position), and which actions it let go of — no DOM, so the tests check it |
| `condfx.js` | what a condition looks like on the token: one table keyed by condition name, the drops' maths, and the viewer's switch and reduced-motion — no DOM |
| `tokennote.js` | a note on a token: who may read it, what leaves the narrator's machine (`shareableItems()`, which also keeps hidden layers off the board), the plate's line-breaking and the card's box — no DOM |
| `props.js` | the floating item property panel |
| `layers.js` | the three groups panel (Room, Fixtures, Tokens): show/hide and lock (B4) |
| `folders.js` | folder paths: cleaning, nesting, renaming — no DOM, so the tests check it |
| `keymap.js` | every key, in one table — no DOM, so the tests check it |
| `hotkeys.js` | the `?` card, built from that table |
| `scenes.js` | the table's pages: the model, the switch, and the bar across the top; putting images on a scene, sharing one, and letting their bytes go when nothing wants them |
| `nextscenes.js` | scenes marked up next, and which of their maps a player should fetch — no DOM |
| `ranges.js` | Check20's range bands, parsed out of the glossary, and path distance — counting height — no DOM |
| `mapstore.js` | battlemaps in this browser's IndexedDB — the default, and the free one |
| `mappanel.js` | the Map window: the selected image (or the scene's only one), the list when there are several, grid, scale, lighting and wash |
| `sync.js` | live sync: the narrator publishes the board, players follow it; `encounterOwner` |
| `chatsync.js` | the chat, shared with the room — and so with the companion app; handouts, the pop-up, taking a handout back, and deleting a message for the room |
| `encounter.js` | the turn order in the companion's shape, for the room document; `groupedOrder` re-exported from the shared rules — no DOM |
| `order.js` | the order's bookkeeping with no screen: a combatant's token on any scene, conditions counted by the round, what a fight came to — no imports, so the tests check it |
| `moderation.js` | the companion's ban gate, word filter and rate limit, called rather than copied; `initReports()`, the narrator's Report flag |
| `polls.js` | `parsePoll`, `/poll`, and casting a vote; `pollTally` re-exported from the shared cards |
| `roommaps.js` | a battlemap sliced across Firestore documents, cached by every player, and pre-loaded for a scene marked next |
| `storage.js` | Cloud Storage: uploading a map, the limits, and why a failure is never fatal |
| `backdrop.js` | image items: loading and caching their bytes, painting them (map layers under the grid), the selected one's handles, and the align-to-grid mode: its clicks and its marks |
| `ruler.js` | the ruler tool: measuring, waypoints, pins and what the label says |
| `dock.js` | floating windows and the river they lock into — knows nothing about what is inside them |
| `toolbar.js` | top bar, sub bars, zoom |
| `tools.js` | pointer and keyboard interaction, map text entry |
| `dice.js` | re-exports `../scripts/check20/dice.js`: `checkRoll`, `rollFormula`, `successCount` — shared with the companion |
| `formulas.js` | finding the dice in game text — no DOM |
| `rollcards.js` | `drawCard()`: the table's options for the shared card in `../scripts/check20/cards.js` |
| `rolltray.js` | `askRoll()`: the table's panel for the shared tray model in `../scripts/check20/tray.js` |
| `glossary.js` | the glossary, hover terms, loads `data/glossary.json` |
| `rulespane.js` | the sidebar's Rules tab: the glossary and the phone's three Ref lists under one search |
| `rulesref.js` | what the Rules tab's search finds in the damage tables, conditions and actions — no DOM |
| `tables.js` | damage tables from `data/damage.json`, and rolling one into chat |
| `reference.js` | the rail's Rules section: tables, conditions and actions for this character, with Apply |
| `chat.js` | chat log, `rollCheck` / `rollDice` (which post the shared `rollMessage` / `diceMessage`), speaker list |
| `character.js` | the character model, `reconcile`, migration through the shared shape, `loadInto`, gear, the import from the phone, feature edits; re-exports the shared rules from `../scripts/check20/` |
| `charsync.js` | a signed-in player's cloud character: finding it, loading and following it, patching vitals back, and writing the room summary |
| `conditions.js` | conditions data, rounds on the picker, and the check-to-Disadvantage table (re-exported from the shared tray) |
| `resources.js` | Recover Mana's arithmetic and a character's own resources (`res.custom`) — no DOM |
| `sheet.js` | the character rail, and the Checks and Rules panels |
| `recovery.js` | Press On, Long Rest and the day they sit in, on the shared rules |
| `features.js` | species, class, path and talent, the features they grant, and where the shared rules find the class text (`setClassSources`) |
| `gear.js` | carried equipment, bulk, weapon attacks, and what the token card offers |
| `reorder.js` | dragging rows into a different order — ported from the companion |
| `spells.js` | known spells, intent tiers, casting |
| `progression.js` | XP and the path and talent steps it buys |
| `stepgain.js` | the modal that asks what a step grants |
| `bio.js` | description fields, notes, species prose |
| `creator.js` | the six-step character creation wizard |
| `creation-lists.js` | trinket and equipment suggestions, lifted from `create-char.js` |
| `origins.js` | origin names and their colours, ported from the website |
| `narrator.js` | the monster book and generator windows: which sub tab each is showing |
| `monsters.js` | the monster book, the power-level maths its text needs, and the tweaks a narrator makes mid-fight |
| `generators.js` | loot, people, scenes, doors, curses and gods, ported from the website's rules |
| `settings.js` | the settings menu: theme, and the table's own options |
| `theme.js` | dark and light, including the map's two palettes |
| `notify.js` | the unread count and the toast for the rail's character |
| `roster.js` | the compact party list in the sidebar |
| `tokencard.js` | quick actions on a character's token: their weapons, any check, and the way into their sheet |
| `groupcard.js` | quick actions on a handful of tokens at once |
| `monstercard.js` | the same for a monster's token, reading from the book |
| `statcard.js` | the same for a token that is neither, editing the block it carries itself |
| `placement.js` | where a token lands when it is placed from a panel, and the one-body-each rule |
| `party.js` | what the party owns between them: loyalty, minions, awarding XP, and resting everyone (`restParty()`) |
| `loot.js` | the party's pile and purse, on the room's own collection — the one the companion reads |
| `giftcard.js` | somebody sent you something: the popup that asks before it lands |
| `statlists.js` | a stat block's attacks, features and attributes, and the editor both the token card and the minion book use |
| `drawing.js` | the draw tools' maths: how strongly a shape fills, where an arrowhead's corners are, what is inside a polygon |
| `rowcard.js` | one row, wherever a character's things are listed: the buttons, the tags, the shape |
| `reactions.js` | chat reactions, the emoji-only rule, and the animation broadcast |
| `quota.js` | what the room is costing, counted rather than guessed |
| `minions.js` | the party's own creatures: the list in the Party tab, and the stat blocks that pull off it |
| `tokenedit.js` | how a thing looks on the map, edited in one place |
| `partypanel.js` | the group half of the Party tab |
| `tokenstats.js` | a custom token's stat block: the PL budget, its lists, and copying one out of the book |
| `data.js` | cached loader for the shared `data/*.json` |
| `journalshare.js` | who may read a journal entry, and the room copy's shape: payloads, notes by uid, the narrator's write plan, and the player rule's mirror — no DOM |
| `journalsync.js` | the party's journal entries in the room: the listener, the narrator's publish, and players' notes |
| `journal.js`, `initiative.js`, `tabs.js`, `sidebar.js` | sidebar panes and resize |
| `persistence.js` | save/load JSON, v1 migration |
| `autosave.js` | the working table in localStorage, and the tick that publishes the board, the journal and a player's character |
| `main.js` | boot |
| `landing.js` | the lobby page |
| `rooms.js` | create, list, edit and join rooms over the website's Firebase |
| `session.js` | how the table was opened: offline, narrator or player |

All paths above are under `scripts/`.

And the shared core, in `../scripts/check20/` at the site root — ES modules,
no DOM, run by both apps:

| Module | Holds |
|---|---|
| `dice.js` | `d20`, `fmtMod`, `ADV_SHIFT`, `successCount`, `checkRoll`, `rollFormula` |
| `rules.js` | the rules on plain numbers: check cap, wounds, Mana's sum (`manaFrom`) and its parts, movement, low light, damage through armor, healing, step grants, the phone's step keys, `pressOnGains`, `conditionsCleared`, `recoverManaTo`, `groupedOrder`, `woundsFromPL` |
| `detect.js` | Mana and the spellcasting check read out of class text (D13) |
| `character.js` | the same rules read off the table's character shape, and `setClassSources`, the one hook for the class text |
| `shape.js` | the one character shape, every older save's converter, the phone adapter, feature keys and overrides, the room summary (`playerSummary`), the vitals and the cloud document |
| `cards.js` | `cardModel` / `renderCard`: any chat message either app posts, as one description and one set of `c20-*` classes |
| `tray.js` | `trayModel`: what the roll tray asks; `rollMessage` / `diceMessage`, the message both apps post; `CONDITION_DISADVANTAGE`, `manaPlan` |
| `bridge.js` | `window.Check20 = {…all of the above}`, then `check20-ready` on `document`, for classic scripts |

`window.gaslight` exposes `{ state, ui, computed, draw, computeLight, requestDraw }`
for poking at a live table from the devtools console.

## How the lighting works

A room is a set of grid cells sharing a region id; overlapping rooms merge.
`computeLight()` flood-fills from every token on a visible non-narrator token
layer plus every lamp. Light spreads freely inside a region and crosses into a
neighbouring region only through an **open** door. Unlit cells get a darkness
overlay — `light.dim` for the narrator, a hard 0.97 in Player view.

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

## A token that is nobody's

A token on the map is one of three things, and for a long time only two of them
worked.

A **character's token** has the sheet behind it: `charId` points at an entry in
`state.chars`, and the card reads wounds, armor, gear and every check off it. A
**book monster's token** has the book behind it: `monster` holds a name in
`data/monsterbook.json`, and the card reads the power level and the attack slots
out of the entry. A token that was **neither** had nothing behind it at all. It
opened the property panel - colour, size, a mark - and that was the whole of
what it could be. It could not be rolled, it could not be hurt, and it could not
take a turn. It was a sticker.

That is now a third card, and the block lives on the token.

### Why on the token

`state.narrator.tweaks` keys a monster's adjustments by its name, which is right
for the book: nudging the Brute's power level mid-fight should move every Brute
on the map, because they are all the same Brute. A custom token is the opposite
case. Two of them with the same name are allowed to be different, and editing
one must not reach into the other - so the block is `it.stat`, on the item,
and it rides in `state.items` with everything else. It syncs to the room for
free, it saves with the table for free, and a scene switch carries it because
`items` is already a `SCENE_FIELD`.

### The budget

**Physical and Mental are two halves of one budget, and the budget is PL.** That
is the monster book's rule - 97 of its 99 entries have
`check_physical + check_mental === pl` - and a custom token is a monster the
narrator wrote, so it follows the same one.

Only Physical is stored. Mental is whatever is left of the budget. That makes
the rule unbreakable rather than merely enforced: there is no second number that
could drift out of step with the first, so no amount of clicking can produce a
PL 6 creature with 6 Physical and 4 Mental.

Raising PL keeps the leaning rather than redistributing it. A PL 6 brute at 6/0
raised to 8 is 8/0, not 6/2, because raising what something is worth should not
quietly make it clever. `tests/logic.test.mjs` pins all of this.

### The three lists

Attacks are rolled, features are read, attributes are looked up. Three lists
rather than one, because they are wanted at three different moments and a card
that mixed them would make the narrator read all of it to find the one they were
after.

**Damage type is a list, not a field.** There are seventeen types in
`damage.json`, and a typed one that misses - "slasing", "Fire " - silently costs
the attack its damage table: `tableKey()` finds nothing, the roll posts, and the
effect nobody got is never reported as missing, because nothing knows it should
have been there. A select cannot be misspelled, which is the whole reason.

It still allows two things. *Nothing* is a real answer, since an attack that
deals no typed damage is ordinary. And a type already stored that is not in the
book keeps its place under "Not in the book" rather than being silently
rewritten - a homebrew type, or one typed before this existed, should not be
quietly changed by a dropdown.


An attack carries a name, which half of the budget it rolls, a damage formula, a
type and a note. The formula is written against the token's own power level the
way the book writes its text, so `2d6 + PL` on a PL 4 token rolls `2d6 + 4`.
Typing the number instead is fine: `PL` is an option, not a requirement.

An **attribute's value is free text, not a number**. "30 ft", "darkvision 60 ft"
and "fire, cold" are all things a narrator writes on a creature, and a field
that only took numbers would be telling them the other two do not count.

Each row is a line you can read and a form you can open, one at a time, because
the card is 246px wide and two sets of fields side by side would be unreadable.

### Borrowing a block out of the book

"From the book" **copies**, it does not link. A linked token is a monster token,
which already exists and already works; the reason to borrow a Brute into a
custom token is to then change it, and changing it must not edit the book or
every other Brute on the map. The card says so when it copies.

The copy takes the budget, both attack slots and the spell slot, the written
features from both `features[]` and the flat `feature_*` set the book also
uses, and the size, origin, environment and any speed above zero as attributes.

### What it does not do on its own

A token with no block says so, says what it can and cannot do without one, and
offers to write one or copy one. **It does not make a block uninvited.** A token
used as a door, a crate or a marker is a perfectly good token, and giving it a
power level because it was clicked on would be deciding for the narrator.

### Anything on the map can take a turn

`selectedCombatants()` used to require `charId || monster`, so a narrator who
had dropped three markers for a mob could not put them in the order at all.
Whether a crate gets a turn is the narrator's ruling, not the app's.

Every token can now be rolled in. A character rolls Agility, a book monster
rolls its Physical check, a custom token rolls the Physical half of its own
block, and one with no block rolls a flat d20 - which is exactly what a hand and
a die would do. The card says which, before you press it.

A custom token with a block also counts as the opposition for the grouped-enemy
setting, alongside the book ones. Grouping only the book monsters would split a
mob down the middle for no reason the narrator could see.

### What was already there

`hpMax`, `taken`, `armor` and `conditions` have always lived on the item, and
the renderer has always drawn them: the health ring, the hover plate and the
condition pips read any token carrying them. So most of this card is not new
machinery, it is a way to reach what the renderer could already show. The
initiative strip now reads the same fields the same way, so it no longer says
"5/8 wounds" for the party and "-3" for the thing fighting them.

### One dispatcher

Four places opened a card on a click, each with its own copy of the same
three-way `if`. When the third kind of token arrived, only two of them learnt
about it. There is now one `openCardFor()` in `tools.js`, and Style's way back
calls it too, so the card you return to cannot disagree with the card you came
from.

**Style's way back** (G3.7, 2026-10-14; read from the code, not reproduced).
The path is card → **Style** → the property panel (which has had **← Card**
since `openCardFor()`) → **Edit token** → the token editor (`tokenedit.js`),
which is where a look is actually changed. `openCardFor()` fixed the panel and
not the editor, and the editor was the dead end: it had a close button and
nothing else; it is clamped inside the stage and opens below the panel, so with
the panel low on the stage it was pushed up over **← Card**; and a click on the
map (or Escape) closed the panel but **not** the editor, whose next edit then
called `showPopFor(null)` — a TypeError, so that edit's repaint never happened
either. Fixed three ways: the editor carries its own **← Card** when it was
opened from a token's panel (it closes itself and the panel and calls
`openCardFor()`); `hidePop()` closes the editor when it is editing the panel's
item (a minion's editor is not the panel's and is left alone); and the
editor's change hook repaints the panel only while the panel still shows the
item it was opened on. One click in a browser confirms it.

### A note on a token

Built 2026-10-14 (G3.1). Written, parsed and tested, not observed.

"This one is the doppelganger", "owes the party 40 gold", "trapped: Obs 12".
The things a narrator wants to remember about one particular token had nowhere
to go but the journal, which is a click and a search away from the map it is
about.

It is `it.note`, free text on the item, and that is the whole storage story.
Items ride in `state.items`, so a note saves with the table, survives a scene
switch (`items` is a `SCENE_FIELD`) and reaches the room with the board.
Nothing new was plumbed: autosave notices the table changed and publishes, the
same as a moved token.

All three cards have the box — the character card, the monster card and the
stat card, with or without a block, since a crate can be the one with the key
in it. It commits on blur rather than per keystroke, and it does not rebuild
the card when it does, so the click on a button below that caused the blur
still lands. Emptying it takes `note` off the item rather than leaving `""`.

**Who may read it.** The narrator, always. A player, only on their own token:
the note on the Brute is the narrator's business, and a note on a player's
token is usually something they ought to know. It follows the same rule as the
hover plate's wounds, and **Player view counts as a player**, so a narrator can
check what the table sees. A player gets their own note read-only — their
edits would never reach the room, because the narrator's board is the one that
is published. Letting a player write one would need the same kind of
player-to-narrator channel a move uses (`moves/{uid}`).

**Hiding it on screen was not enough.** The board is one Firestore document
and every player downloads all of it, so a note hidden by the renderer would
still be sitting in every player's devtools. `shareableItems()` (in
`tokennote.js`) takes the note off every token no player has claimed before
the board is published. A claimed token (`playerUid`) keeps its note, since
its player may read it. The narrator's own items are never touched — the
function copies only the ones it changes. It also keeps hidden layers off the
board; see **What a player's browser is sent**.

**A dot when it has one**: a small parchment dot on the right-hand edge of the
disc. It is drawn only for someone who may read the note, because a dot a
player can see and never open would be a secret announced. The words are on
the hover plate, under the conditions, broken into lines (the plate is a
canvas and does not wrap) and cut short after three with an ellipsis. The note
does not appear in the initiative strip or the group card.

## The party, as a group

The Party tab was a roster and nothing else: a row per character, who is hurt,
who is conditioned, whose token is where. Everything a party holds *jointly*
had nowhere to live, so it lived in somebody's head or in a notebook beside the
laptop — the loot they have not split, the gold, who owes them a favour, the
thing following them around, and what the table agreed last week.

The roster is still at the top. Under it are six collapsible sections, shut by
default because a sidebar is narrow and only one of them matters at a time.

`state.party` is table-wide, not per scene, and `party.js` owns its shape.
`state.js` starts it as `null` rather than repeating the literal: the last time
a shape was written out in two places — `makeScene()` and a hand-listed field
list — the two drifted apart and every reload dropped the battlemap.
`theParty()` makes it on first use, which also covers a table saved before any
of this existed and one saved halfway through.

### Loot, and the pile that already existed

The first cut of this was a list on the board — `state.party.loot`, written by
the narrator, read by everyone. It worked, and it was **the wrong pile.**

The companion app already had one, and it is not a list. It is a collection,
`rooms/{CODE}/loot`, that anyone may add to and anyone may claim from, with the
purse on the room document as `gold`. A phone that joins the room is already
reading it. So a second pile on the board meant a table could put something
down in gaslight and never see it on their phones — which is worse than having
no pile at all, because the loot would *look* shared and would not be.

`loot.js` is that collection on this side. The wire format is the companion's,
copied field for field, because it is already in use and the phones decide what
it means. The one difference in the data is a name: the companion writes
`armorRating` and this app's catalogue calls the same number `armor`, so
`toPayload` and `toGear` translate at the boundary.

| | |
|---|---|
| `rooms/{CODE}/loot/{id}` | an item in the pile, with an `amount` |
| `rooms/{CODE}/gifts/{id}` | one item for one player, by `toUid` |
| `rooms/{CODE}.gold` | the purse |

**Claiming takes it out of the pile first.** If that write fails nothing lands
on a sheet, so an item can never end up in two places. A pile that loses
something to a dropped connection is recoverable; a party with two of a thing
nobody can account for is an argument. The companion does it in that order for
the same reason.

**Take** puts one on the character set in the rail. **Give** hands one to
somebody in the room — presence, not the roster, because a gift is addressed to
a browser and a character written down in the party list may belong to nobody
who is here. It leaves the pile first and goes back in if the gift write fails,
so it is never nowhere.

A player may add to a live pile and take from it. That is what the companion's
Claim button has always meant, and a player who finds something has to be able
to put it down. The purse stays the narrator's: gold is not an item you can
pick one of.

**Offline there is no room**, so there is no shared anything and the table's own
list in `state.party` is the only pile there is. The section says which one you
are looking at rather than letting an offline list pass for a shared one, and
if a stranded local pile is sitting there while a room is live it offers to send
it up rather than quietly showing one list and saving another.

The generator's loot cards grew a **To loot** button. Before it, the only things
a rolled haul could become were a chat message and a journal entry — both a
*record* of loot rather than the loot, so the gold got retyped by hand.
`rollLoot()` now returns `gold` and `loot` as values beside the sentence it
already wrote, so banking is an addition rather than a parse of prose. Items
stack by name and description, because a haul is rolled every fight and three
Canned Foods out of three hauls are one line reading 3.

### Being handed something

The companion applies a gift the moment the document arrives: onto the sheet, a
toast, and the gift doc deleted. That is fine most of the time and wrong exactly
when it matters — an item appearing on your sheet unannounced is a nice surprise
when somebody hands you a sword and a bad one when it is cursed, or when the
narrator misread the room and sent it to the wrong person.

**This side asks.** `giftcard.js` queues incoming gifts and puts one question on
screen at a time, saying who sent it, what it is, and where it will go — the
character set in the rail, or the party's loot if there is nobody set, so the
question is never "accept into what".

**Turning it down is not a bin.** A refused item goes into the shared pile,
because somebody still owns it and the pile is where a thing with no owner
lives. The dialog says so before either button is pressed.

The companion still auto-accepts. Changing that is a change to `active-sheet.js`
and is not done here.

### What there is no crafting system to mirror

Crafting in Check20 is a **check** — *"Transform raw materials into tools,
weapons, or art. Covers repair and tinkering"* — and it appears in the rules as
the roll that repairs armor on Press On. There are no recipes, no components
and no crafting times anywhere in `data/`, and the companion has no crafting
screen. Building one here would be inventing rules rather than implementing
them, so it is not built.

### Loyalty

Check20's glossary: *"A scale from −5 (Hostile) to +5 (Devoted) tracking trust
with NPCs and factions. Starts at 0 (Neutral). Shifts through meaningful
actions, gifts, and betrayals."*

The glossary names three points. The four between them are **the companion
app's bands, copied exactly** rather than reinvented:

| | | |
|---|---|---|
| −5, −4 | Hostile | glossary |
| −3, −2 | Suspicious | companion |
| −1 | Wary | companion |
| 0 | Neutral | glossary |
| +1, +2 | Friendly | companion |
| +3, +4 | Loyal | companion |
| +5 | Devoted | glossary |

A second opinion about where Wary ends would make a phone and a laptop disagree
about the same creature, which is worse than either naming being wrong.
`loyaltyVal()` also still reads the old stored *names* the companion used before
it stored numbers, including `Ally`, which the current bands no longer print.

A faction's opinion of the party is the party's. The companion also keeps a
private list per character under `ch.npcs`; both can exist, and because the
labels are identical a value moved between them means the same thing.

### Progression

**There is no party XP pool, on purpose.** XP is per character —
`ch.progression.xp`, 20 to a step, and `progression.js` owns both of those
numbers. A total on the party would be a second truth about the same thing, and
the first question anyone asked of it — "has Vex spent hers?" — could only be
answered by the sheets.

So the section does the group *action* and then reports. One award goes to every
finished character at once, and each row shows unspent XP and either how many
steps that buys or how far off the next one is. A draft is skipped and says so:
a character still being built has no sheet to put XP on, and handing it over
quietly means it turns up as a surprise later.

### Resting, together

Built 2026-10-15 (G4). Written, parsed and tested, not observed.

The Party tab has a **Rest** section under Progression, with **Long Rest
all** and **Reset the day**. Like Award XP, it runs the same per-character
function the sheet's Recovery block runs — `longRest()` and `resetDay()` in
`recovery.js`, handed to `restParty()` in `party.js` rather than imported
there, so `party.js` stays loadable by the tests — once for each finished
character. Drafts are skipped.

One line goes to the chat, not one per character. Someone who has already had
their long rest today is not rested twice; they are named on that line, so the
narrator can press Reset the day if the day really has turned. Each row shows
whether that character has rested today and how much Press On they have left.
A player sees the rows and no buttons.

Whether ten safe hours actually happened is the table's call, the same as
Press On's "another fight first". The button does what it says.

### Minions

A minion is a stat block the party owns, so it **is** a stat block: the same
`tokenstats` block a custom token carries. Physical and Mental are two halves of
PL here for the same reason they are there, and placing one on the map is a copy
rather than a conversion.

**Wounds are PL squared** — the companion's rule, shown live as it builds one
("HP: 9 (PL² = 3×3)"). It is derived, never stored, so a minion raised to PL 4
cannot keep the 9 wounds it had at PL 3 because somebody forgot to retype it.

Placing one is always a new token, never "bring the one you have": two of the
same minion on the map are two creatures. The block is copied, so wounding one
does not edit the recipe the party keeps, and the row counts how many are out
there by `minionOf`.

#### Three homes, and why the first two were wrong

**A fold in this panel** was wrong because a minion is not a line of party
record-keeping like the gold or the loyalty tracks - it is a creature that
**acts**, every round, on somebody's turn.

The Gutterkin's support path makes it obvious. Step 0 bonds a PL 3 rat that
takes an off-action every round. Step 2 calls a swarm. Step 5 turns the minion
into either a PL 6 or *two* more PL 3s, and steps 3 and 4 let you expend one to
soak a hit. That player is running four creatures at once. Reaching an attack
took five gestures in a 250px column.

**A window of its own** was wrong for a different reason: it moved the whole
list somewhere else and left a sign saying "see the minions window" where the
list used to be. A sign pointing at a thing is worse than the thing - it is a
door to a room you can already see into. It also opened on the narrator's side
of the table, which is nobody's idea of where a player's own creatures live.

**So: the list is here, and a block pulls off it.** One line per creature with
its attacks beside it as buttons, because rolling one is the thing a player does
every round and it should never be behind an edit mode. Everything else - the
budget, the three lists, the note, how it looks on the map - is in a floating
stat block you pull out, the way a monster's token gives you a card.

Several at once, dragged by the head, because four creatures in a fight means
four blocks on screen.

#### Reading is the default; editing is a button

The companion's stat block is clean, and what makes it clean is not its
colours. **It is a block you read, with an Edit button at the bottom.** Name,
origin, three numbers, the attacks as one line each, the features in their own
words.

This card showed every field as an input, all the time, which is why it read as
a settings panel with a creature's name on it. It now opens as something to
read and flips to the form when asked. A brand new minion opens already in edit,
because a blank creature has nothing to read and the next thing anybody does is
type into it.

An attack is one line everywhere it appears - in the card, in the Party tab list
and in the shared list editor. A narrow label for the half of the budget it
rolls, the attack, the modifier, a button. That label column is the companion's
MELEE / RANGED, and it is why four attacks there read as a list while four of
anything else read as four boxes. A block carries no melee/ranged slot, so the
label is the half it rolls - which is the thing you are choosing between.

#### What a minion does not have

**Attributes.** Size, speed and senses are a *book monster's*, written down
because the book has to say them in prose. A creature the party made has a
power level, which is what all of those numbers would have been derived from,
and an empty Attributes heading on every minion was a question with no answer.
`allListsHTML` takes the keys it should render, so the token card still has all
three.

#### A minion has a face, and one editor edits it

`color`, `glyph` and `size` live on the **minion**, not only on the token it
becomes: a party running four creatures has to tell them apart in the list as
well as on the map, and setting the colour again after every summon is the sort
of thing nobody does twice.

But three panels wanted those same three controls - the property panel has had
them since tokens existed, a minion needs them, and the stat card used to send
you to the property panel for them. Three copies of a colour input, a mark
picker and a size list drift on the first change: a mark added to one list and
not the others is exactly the kind of difference nobody notices until two tokens
that should match do not.

So `tokenedit.js` is one popup, taking anything with `color`, `glyph` and `size`
on it. It does not know whether that is a token on the map or a minion on a
list, and it tells the caller something changed rather than deciding what to
repaint. The property panel now shows one line and a button into it; a shape or
a line keeps its colour inline, because it has no mark and no size and sending
it to a token editor would be sending it somewhere to be told two of the three
things do not apply.

An empty mark is left *off* the thing rather than stored as an empty string, so
a token falls back to its initials the way every other token does.

#### Origin is a list

The twelve Check20 origins, from `origins.js`, which is the same list that
colours paths, talents and species. Anything already stored that is not one of
them keeps its place under "Not an origin" rather than being silently rewritten.


#### Taking one out of the book

A minion is a creature with a stat block and `monsterbook.json` already holds
99 of them, so writing a bonded rat from nothing is work nobody needs to do.
**From the book** searches by name and copies.

A copy, for the same reason borrowing a block onto a token is one: the point of
taking a Brute is to then change it, and changing it must not edit the book or
every other Brute anybody has made.

Eight hits, deliberately. This is a shortcut; the book's own window is where you
browse it. A list of minion-sized creatures to filter by is a change to the
book rather than to this.

#### The id bug that made Open open the wrong creature

Worth writing down, because the symptom pointed nowhere near the cause.

Ids come from `state.js`'s counter, and the counter is rebuilt on load from the
ids already in use. That scan looked at layers, items and scenes. **It did not
look at the party.** So a table reloaded with three minions restarted the
counter *below* their ids, and the next minion added was handed an id one of
them already had.

Everything finds a minion with `find(x => x.id === id)`, which returns the first
match. Pressing Open on the third opened the second. Nothing about "the wrong
creature opened" suggests an id, which is why the fix is in two halves:

- `partyIds()` puts the party's minions, loot and loyalty tracks into the scan,
  in both `applyTable` and the board's apply, so it cannot happen again.
- `freshenIds()` runs from `theParty()` on every load, so a table saved while
  the counter did not know about the party **mends itself by being opened** —
  rather than the narrator having to delete everything and start again, which is
  what it took.


#### Rebuilt whole, so an incidental repaint waits

The blocks are repainted by the party list, which is repainted by the roster,
which runs on anything that moves a token or brings a board in. So a repaint
that merely *happened* to you waits while a field is being typed into -
otherwise naming a minion while somebody else drags something across the map
eats the half-word you had typed.

A repaint you **asked for** never waits. That distinction cost a bug worth
remembering: the first version of the guard asked whether the focus was
anywhere inside the cards at all, and pressing **Edit** makes the Edit button
the focused element - so the repaint that was meant to show the form refused to
run, and the button did nothing at all. A new minion still opened in edit,
because that render is triggered from the sidebar, where the focus is
somewhere else entirely.

Two halves to the fix. The guard asks for a *field* now, not merely the focus:
a button holding it is not somebody typing. And deliberate repaints pass
`force` - pressing Edit, opening a block, closing one - because a control that
declines to answer because of where the focus is reads as broken.


#### One editor, two homes

`statlists.js` holds the three lists and their form; the token card and the
minion window both call it, and the only thing either supplies is which
attribute carries its clicks. Copying it would have meant two editors drifting
apart on the first change - the same reason `openCardFor()` exists. Its CSS is
deliberately **not** scoped to `#statCard`: a rule naming one card would leave
the other unstyled, which is how a shared component stops being shared.

**Every action the minion window emits is prefixed `mn.`**, and anything without
that prefix belongs to the list editor. Not decoration: `statlists.js` emits
`add:`, `edit:`, `del:`, `up:` and `roll:`, and the obvious names for half the
buttons in the window are the same five words - so `del:atk:0`, meaning "drop
this attack", would have been read as "forget the minion called atk", found
nothing, and silently done nothing. One namespace is cheaper than six near
misses.


### Notes

What the table agreed, where anyone can read it.

### None of it is private

Party data rides to the room on the board, so a player sees the loot, the
loyalty tracks, the minions and the notes. That is the point of calling it
Party. **The journal is where a narrator keeps what the table may not read** —
writing a secret into a panel named after everyone would be putting it on
everyone's screen.

A player sees all of it and edits none of it. That is not a disabled control:
the controls are simply the narrator's, the section says so once at the top, and
the numbers themselves are the reason to share it.


## Putting somebody on the map

Only the narrator places tokens. Before this they could do it from exactly one
place — inside an open character sheet — which is three clicks away from the
list that tells you who has no token yet.

**And somebody who joined from the companion app could not be placed at all.**
A player in gaslight's own player view places their own token and the narrator's
board materialises it from the move that follows. The phone does no such thing:
it writes a name and a wound count into the room's `players` collection and
never touches `moves`. So the roster showed a row marked "no token" and there
was nothing to press. Not awkward — impossible.

Every roster row now carries the button, including the ones that are only
presence. `placeTokenForPlayer()` in `sync.js` sets `playerUid`, which is the
whole link between the two sides: if that person ever does open the player view,
the token waiting for them is this one rather than a second body beside it. It
publishes immediately, because the point of placing it is that they can see it.

### One body each, in one place

The button says **Place** when there is nothing on the map and **Bring** when
there is, because a character is in one place at a time and the second press
cannot mean what the first one did. Fetching the token you already have is the
other thing a narrator wants from this list, and it used to be on the sheet
only.

That rule was written once, in `sheet.js`, and every new way to place a token
was a fresh chance to get it wrong. It now lives in `placement.js` —
`centreWorld()`, `dropToken()`, `bringToCentre()`, `placeOrBring()` — which the
sheet, the roster and the party's minions all go through. A token goes on a
token layer whatever the layers panel has selected, and it lands snapped at the
middle of what the narrator is looking at.

### Player view actually previews this

Toggling Player view did not re-render the sidebar, so the roster went on
showing wounds that a player cannot see until something else happened to redraw
it. It does now. Player view is a preview and it has to hide exactly what a
player session hides, or it is not previewing anything.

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
is why two tokens on neighbouring tiles still read as two — their marks are a
cell apart even where the discs overlap.

**The disc is smaller than its footprint**, by `ISO_DISC`. On a square grid a
token is its cell, which is right: the circle and the square say the same thing
about how much floor it takes up. Lifted off a mark, the full size is too much —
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
`ctx.arc` — the health ring, the hover, the turn glow, the cover arc, the
selection. The badges and condition pips used to multiply their offsets by the
squash factor and no longer need to. The flight tether runs to the disc rather
than to the point it is lifted off, or it stopped short of the token it was
tethering.

A flying token gets no *second* mark: `drawTether` already puts one on the real
floor, and another in the air beside it would be saying two different things
about where the creature is.

**Picking accepts either shape.** The disc, because clicking the picture is what
anyone does — and the mark, because it is drawn, it is the size of a cell, and
it is the part that says where the creature is, so somebody aiming at it is
aiming at that token. On a square grid there is no lift, the two shapes are the
same circle, and the second test never fires.

### Walls went over the top of everything

`drawWallsAndDoors()` ran after the layer loop, so a room's outline painted over
every token inside it: a creature standing against the far wall was drawn
*behind* it, and one in a doorway was cut in half by the door. Layer order said
the opposite — Tokens sits above Map and Drawings — so the picture was
disagreeing with the panel that claims to control it.

It now runs with `drawRoomsBase()`, before the items. A wall is scenery.
Something standing in front of it is in front of it.

## What a condition looks like on the token

Built 2026-10-14 (G3.4). Written, parsed and tested, not observed.

The pips say *that* something is wrong and what kind. A few conditions are
worth seeing without the card, because they change how you read the map:

| Condition | Look | Moves? |
|---|---|---|
| Bleeding | three drops falling off the bottom of the body, a third of a cycle apart | yes |
| Prone | the body lies down: squashed to 0.62 and tipped, and the mark with it | no |
| Invisible | see-through body (0.34), dashed outline that crawls round it | yes |
| Intangible | the same, less faint (0.55) and a longer dash | yes |

**One table**, `CONDITION_FX` in `condfx.js`, keyed by the names in
`data/conditions.json`. The tests read the data file and fail if a key is not
a condition there, so a look cannot be given to a condition the rules do not
have.

**Burning is not in it.** The roadmap asked for Burning to flicker, but Check20
has no Burning condition — fire is a damage type in `damage.json`. Inventing
one would put it in the picker, in Press On and on the phone. The day the data
grows one, it is a line in the table and a flicker in the renderer.

**Prone lies down through `tokenArc()`.** Everything that rings a token already
went through that one function, so it now draws an ellipse while a module
variable says the body is lying down. The disc, its edge, the health ring, the
glows, the hover ring and the selection all lie down with it, rather than each
being taught about Prone. The badges, pips and name sit against `ry`, the
body's height, so they close up under a prone token instead of floating where
a standing one would have been. The hit test still uses the circle; a prone
token is easier to click than it looks, which is the right way round.

**The loop.** Drops and the crawling outline are motion, so they set the same
`pulsing` flag the wounded glow and the turn marker set, and the renderer's
one claim in `wantAnimation()` covers all of it. Only a token being painted
gets that far (the layer loop culls off-screen ones first), so a bleeding
goblin out of view never holds the loop; nor does one too small to see a drop
fall (disc radius 6px or under). Lying down does not move and never asks.

**The viewer's say, two ways.**

- *Settings → Appearance → Show conditions on the token*, per browser, like
  the theme (`gaslight.condfx` in localStorage, absent meaning on). Off, a
  token is drawn plain and the pips carry its conditions alone.
- *`prefers-reduced-motion`* keeps every look but holds it still: drops frozen
  part-way down, the outline not crawling. Neither then asks for the loop. The
  drops are the information; the falling is decoration. The settings hint says
  so when the system has asked, and a change to the system setting mid-session
  repaints.

The ghost outline (`rgba(214,232,255,.92)`) and the drops were drawn for the
dark map palette; on the light one they may want different ink.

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

## Reactions, and borrowing the companion's flavour

The companion app has had reactions for a while and this app had none, so a
thumbs-up added on somebody's phone was invisible at the table and the laptop
could not answer. The wire format here is the companion's, field for field, for
the same reason the loot pile is: the phones are already using it.

| | |
|---|---|
| `rooms/{CODE}/chat/{id}.reactions` | `{ '👍': [uid, uid], '🔥': [uid] }` |
| `rooms/{CODE}.lastReaction` | `{ chatMsgId, anim, by, at }` |

**Those are two different things and they are kept apart on purpose.** The first
is a *record*: it stays on the message, everyone sees the count, and it is there
tomorrow. The second is a *broadcast*: one emoji, animated once on every screen,
leaving nothing behind. A table wants both — a thumbs-up that persists, and a
skull that spins across six screens and is gone.

### The listener had been throwing half the traffic away

`chatsync.apply()` walked `snap.docs` and added anything whose `rid` was new.
Which meant a document that **changed** was dropped on the floor — and a
reaction is exactly that, a modification of a message that already exists. It
now reads `docChanges()` too and takes `reactions`, and only `reactions`: the
rest of a message is what somebody said, and a log that quietly rewrote that
would be a different and much worse feature.

### Offline still reacts

A table with no room gets reactions; they stay in this browser and save with the
log, because they ride in `state.chat` and need nothing of their own. `LOCAL_UID`
is who you are when nobody else is there. Refusing would have been worse: a solo
narrator marking the roll that killed somebody is using the feature for what it
is for.

### What got borrowed, and what did not

The companion's chat has more character than this one and this one is cleaner,
so the question was which parts travel.

**A message that is nothing but emoji is drawn big.** The cheapest flavour in
either app: somebody answering a roll with 💀 has said something, and saying it
at body-text size buries it.

The hard part is "nothing but". The regex strips pictographs, skin-tone
modifiers, the regional-indicator pairs that make a flag, the variation
selectors and the zero-width joiner — everything a compound emoji is built out
of. It deliberately does **not** use `\p{Emoji_Component}`, which looks like the
one-property answer and includes the ASCII digits, because those are the bases
of the keycap emoji. A log that drew "123" at 34px would be using it.

**The eight in the picker are a local choice.** Settings takes a line of your
own. The *wire* is not a choice - a reaction is stored as `reactions.{emoji}`,
so any emoji at all counts on a phone and here whether or not it is in anybody's
picker, which is exactly what makes the set safe to change. A table that reacts
mostly with a rat should have the rat.

`parsePicker` walks by grapheme so a flag, a skin tone or a joined family stays
one emoji, and asks `isEmojiOnly` whether to keep each piece rather than testing
for a pictograph itself. Testing for one looked right and silently dropped every
flag, a regional indicator not being `Extended_Pictographic` - which is the same
gap `isEmojiOnly` exists to close, so it is asked once rather than answered
twice and differently.


**Six animations**, on emoji-only messages only. That restraint is the
companion's and it is right: an animation is a thing the emoji *does*, so there
has to be an emoji for it to happen to. The keyframes are copied so the same
press looks the same on a phone and on the laptop — a table watching one screen
react differently from another would read it as a bug. Anyone who has asked
their system for less movement gets one quiet pulse instead, because the
reaction still happened and they should still be able to tell.

**A diamond on the narrator**, and their prose in italic. A log where you can
see at a glance which lines are the world talking and which are the people at
the table reads completely differently from a column of names.

**Report, for the narrator** (G0.6, 2026-10-19). The narrator (not player
mode) sees the companion's 🚩 under any message that came from the room
(`rid`) and was posted by somebody else — not on their own lines, and not on
offline ones. It is the companion's control and flow, not a copy:
`buildReportControl(msgId)` in `chat-cards.js` is the flag and reason picker,
now in its own `.chat-report` wrapper so it can sit outside the phone's
reaction bar (on the phone it is still inside that bar, as
`display: contents`); `arcSubmitReport(room, msg, reason, note)` is the one
write to `reports/`, which the phone, the narrator page and the table all
call; and `initReports()` in `moderation.js` finds the message by `rid` and
calls it.

### The restraint is the whole trick

Everything above is invisible until it is wanted. The chips stay once somebody
has pressed one — a record that hides when you look away is not a record — but
the ＋, the animation row and the picker are all on hover.

The companion shows its controls because a phone has no hover. A laptop does, so
the quiet state can be the default and the flavour can be opt-in, and a log
nobody has touched reads exactly as clean as it did before any of this.

Reactions sit on messages people say, not on the log talking to itself: no chips
on a system line, a round marker or a turn card.

### The log answers the pointer

The controls on a message - the narrator's delete, the ＋, the animation row -
all hide until hover, and hovering gave them nothing to appear **on**. A button
fading in over bare text reads as a glitch; the same button fading in on a row
that has lifted reads as the row offering it. So the row lifts first and
everything else is a detail on top of that.

The budget is one background and one left rule. A log is read in long stretches
and a row that did more would be shouting at whatever the pointer happened to
cross. The timestamp sharpens, because "when was this" is a real question and
the answer was effectively unreadable; a card's edge warms, because a roll card
is a thing rather than a line.

**And hovering a line rings that speaker's token on the map.** Same `ui.hover`
and the same ring the initiative order uses, so there is one way of saying "this
one" and it works from both places. It answers the question a log actually
raises: somebody rolled a 19 four lines ago and you have no idea which of the
six circles that was.

Matched by name, because a name is all a message carries - a chat line is
written by a speaker rather than a character id, and a line from a phone has a
name and nothing else. The worst case, two characters called Vex, lights the
wrong Vex: visible, and harmless.


## Counting a rule, versus enforcing one

Press On is written *"usable twice per day, not consecutively"*, and this app
used to enforce both halves. Using it set a flag, the Use button went dead, and
a bar appeared asking the narrator to confirm a fight had happened before it
would come back.

That was the app deciding, which is the one thing it is not supposed to do.
**"Another fight first" is a judgement about what happened at the table**, and
the table is the only thing that knows — a scuffle in an alley counts if the
narrator says it does. Blocking the button until somebody filled in a form about
it made the rule the app's business instead of theirs, and put a bar on the
sheet that read like an error.

The split worth keeping:

> **A number can be counted. A judgement cannot.**

So the twice-a-day count stays — it is a number, the pips show it, and running
out is a fact rather than an opinion. The other half of the rule lives on the
button as a note. Nothing is stopped.

`markCombatEnded()` is still a no-op, and still where it was. Clearing the
order now also posts **the end of the fight** (G4, 2026-10-15): a card with the
rounds, the time at ten seconds a round, and who was on no wounds when it
stopped — a character at 0, or a token with a wound ceiling that has taken all
of it. Nothing on it is guessed. A token without a ceiling has no "down" to be
at, so it is not listed either way; there is no "who won", because the app
cannot know; and there is no haul, because loot is rolled separately and
nothing ties a roll to a fight. An order cleared with nobody in it was not a
fight, and gets no card. It goes out as a `note`, the shape the companion
already draws.

The time is the rounds times ten seconds. The clock on the strip shows the time
*before* the current round, so a fight cleared during round 4 reads 30s on the
strip and 40s on the card: the card counts the round that was being played.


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
type them into a lobby. Every step of that is a chance to mishear a letter —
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

The clipboard can fail — it needs a secure context and permission — so a refusal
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

There is no cap in the app, and Firestore's own limit — a million concurrent
listeners on a database — is not a number this will ever meet. So the question
is really "what does it cost", and that has no answer from the architecture
diagram: it depends on how much the narrator moves things, how much the party
talks, and how many screens are reading it.

So the app **measures it**. Settings → Room shows reads and writes since the tab
opened, the rate, how much of today's free allowance is left at that rate, and
the share per screen. `quota.js` wraps `window.__arc` once at boot rather than
calling a counter at each of the dozen places that read or write, because a
counter sprinkled through call sites undercounts the moment somebody adds a
thirteenth — and a meter that undercounts is worse than no meter.

Newer costs are written beside the features that spend them: a signed-in
player's character and the journal under **Firebase rooms → What a signed-in
player costs**, and pre-loading under **Scenes → Up next**.

### What a change costs

| | writes | reads |
|---|---|---|
| The narrator changes the board | 1 | 1 per player |
| Somebody sends a chat message | 1 | 1 per screen |
| A player moves their own token | 1 | 1 (the narrator) — then a board publish |
| Somebody adds a reaction | 1 | 1 per screen |
| Somebody joins | — | ~100 (the chat backlog, the board, the pile) |

**Reads scale with people. Writes do not.** Every listener gets its own copy of
every change, so one more screen is one more read per change, while the writes
are the narrator's alone. That asymmetry is the whole answer, and the per-screen
figure in the panel is what you multiply.

### The arithmetic, for a sense of scale

A four-hour session with five players, guessing generously at a busy fight:
roughly 1,800 writes and 9,000–10,000 reads. Against the free tier's day —
50,000 reads, 20,000 writes — that is about **five such sessions a day**, and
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
writes the whole player document — name, wounds, mana, gold, XP, class — with a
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
1. **Daily reads**, as above — and note the quota is one budget for the whole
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

## One row, two apps

The companion's equipment list and this app's were doing the same job and
looking nothing alike, and the difference was not colour. It was the
right-hand side.

`.actside` was a **72px column of stacked words** - Attack, Damage, Edit, one
above another. That fixed every row's right-hand side to whatever the longest
label needed and then stacked three of them, so a one-line item became three
lines tall with its name in a narrow strip beside a tower of buttons. Four of
them read as four different shapes.

Gear now wears the companion's row: name and badge on the first line, everything
else on **one truncated second line**, and three round icon buttons at the right
end. Four of them read as a list of four.

### What a gear row can do

Three round buttons: **attack**, **send**, **edit**.

The bare *damage* button is gone. It rolled damage into the log with no attack
in front of it, which is not a thing Check20 asks for - damage follows a hit.
The formula is not lost: sending the item puts it on the chat card as a roll
button, in front of the whole table, which is where the narrator can reach it
too.

**Everything can be sent**, not only the things that roll. "What is a Shiv" and
"show them the pouch I am holding" are ordinary questions and the answer used
to be retyping the item into chat.

### Bulk is the Strength check

Not the Strength modifier. Those are two different numbers: the modifier is what
the sheet was written with, and the check is what you actually roll - mod, plus
any bonus, plus what armor does to it, plus what progression has added.
Carrying is something you do with your Strength, so the number you would roll is
the one that decides it.

The consequence is worth stating rather than hiding: **armor with a Strength
penalty on it lowers what you can carry**, because it lowered the check. That is
the same rule read backwards, and it is pinned by a test so nobody later
"fixes" it. There is no loop - nothing about bulk feeds back into a check.


### One row, both lists

Gear and features were doing the same job in two shapes: round icons in a line
here, a 72px column of words there. Swapping tabs changed what the panel *was*,
which is how an app starts feeling like several sewn together.

**The companion has had one answer the whole time: the same three buttons for
both.** A feature and a sword are both "a thing you have that does something",
so they look like the same kind of thing. `rowcard.js` is that row now, and
both lists build from it.

#### The rule I had was wrong

It said: *a label that names a thing becomes an icon, a label that states a
value stays a word.* That is why a feature's buttons said `Influence` and
`2d6 + PL` while gear's said nothing at all.

It was solving the wrong problem. Those facts were **already in the tags**,
printed a second time on the buttons — so the row paid for them twice and came
out two shapes wide. The companion puts the check and the damage in the tags
and a plain roll icon on the button, and that is right:

> **The tags carry the nouns. The buttons carry the verbs.** A verb everybody
> at a table already knows is an icon.

So a feature now gets roll, damage, send, edit, in icons; gear gets attack,
send, edit. The tooltip and the `aria-label` keep the words for the first time
somebody meets one, and for anybody reading with their ears.

`attack` and `roll` are drawn apart on purpose — one is a sword and the other a
die. A weapon's attack is not the same gesture as rolling a feature's check,
even though both end in a d20.


### Spells wear it too

A spell tier was the last list with a shape of its own: a `Cast` button and then
one button per damage formula.

Those formula buttons rolled damage with **no cast in front of them**, which is
the same thing the weapons' bare `Damage` button was doing and is not what
Check20 asks for — damage follows the thing that earned it. `askRoll` already
carries the first formula with the cast itself, so the button was offering a
worse version of what casting already did.

So a tier has the two verbs a weapon has: **cast**, and **send**. Sending puts
the effect in front of the table with *every* formula as a roll button — which
is the only place the second and third were ever reachable from anyway, since
only the first rode along with the cast.

Not enough Mana still shows the button, dashed and dimmed. Casting anyway is the
narrator's call and the roll tray already says so, so the button says "you
cannot afford this" rather than refusing.

### Two lists, two kinds of fold

Favourites rendered every spell open and gave you nothing to press. Four of
them was a wall of prose with the one you wanted somewhere inside it.

They fold now, and **not the same way the All tab folds**, because the two
lists are used differently:

- **All** is browsing ninety-eight spells, so it stays an accordion: opening
  one shuts the last. You are looking for something, and two walls of prose
  open at once is further from finding it.
- **Favourites** is your own handful, and you open one because you are about to
  cast it. Several can be open at once — shutting the one you had ready because
  you glanced at another would be the list undoing your preparation.

Shut is the default, because the head already says how many tiers a spell has
and what they cost, which is enough to pick by. And the head carries a chevron
now: the only hint that a favourite could be anything other than a wall of
prose used to be that it was not one in the other tab.

Unstarring a spell forgets its fold, so it does not reopen itself the day it is
starred again.


### Casting without opening it

A favourite is a spell you are about to use, so its head carries a cast button.
Pressing it asks **which tier**.

That question is not a formality. A spell is four spells wearing one name - the
same conjuration as a splash, a gallon, a wave or a flood - so casting from the
head without asking would pick one for you, and three times in four it would be
the wrong one. The picker puts the cost on each option, because the cost is what
you are choosing by.

**A spell with one effect does not ask.** A list of one is not a question.

The ones you cannot afford are dashed rather than disabled: an overcast is the
narrator's call, and the roll tray goes on to say so in full. This only says you
cannot afford it.

The cast itself moved out of the tier row into `castTier()`, so the head and the
row are two doors into the same place rather than two implementations that
drift.


### What still has its own shape, and why that is fine

`.gearacts` survives in the generators, the journal, the monster book and the
chat cards. Those are **cards**, not a character's lists: a rolled NPC and a
chat message are not "a thing you have that does something", and the row
vocabulary is about the things you have.


### The vocabulary the two apps now share

- a row is a name and a badge, then one meta line that truncates rather than
  wrapping into chips
- actions sit at the right end, horizontally, and are round when they are
  icons
- the whole left side is the target for opening the thing, not a 10px pencil

The attack rows in `statlists.js` and the minion blocks already follow it. The
spell list has not been touched yet: its buttons say `Cast` and carry formulas,
so by the rule above most of them stay words, but the row around them could be
this shape.


## Scenes

A table has pages. The road, the inn, the cellar under it — each is a scene,
with its own map, its own layers, its own lighting and its own camera. The bar
across the top of the stage is how you move between them.

### How the model works

The open scene's map is live at the top of `state`, exactly where it has always
been: `state.items`, `state.layers`, `state.light`, `state.grid`, `state.cam`,
`state.tint`. The other scenes sit on the shelf in `state.scenes`, and
`state.sceneId` says which one is open.

That is deliberate, and it is worth knowing why before changing it. Fifty-odd
modules read `state.items` directly. Moving the live map behind
`activeScene().items` would have touched every one of them to buy nothing —
only one map is ever being drawn. So switching writes the live fields back to
the scene that is leaving and reads the arriving one's over the top.

The arrays are taken by reference, so ordinary work — pushing an item, flipping
a layer's visibility, dragging a token — writes through to the scene entry with
no bookkeeping at all. What does **not** write through is replacing a whole
object, and there is one of those in the app: `zoomReset` does
`state.cam = { x: 0, y: 0, z: 1 }`. That is what `syncActiveScene()` is for,
and why it runs before a save and before every switch.

**`SCENE_FIELDS` in `state.js` is the whole risk.** A field added to a scene and
left out of that list looks fine — the reference sharing hides it — and then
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
| `name`, `thumb` | what it is called and what it looked like |

### Folders

A campaign that runs long ends up with thirty pages, and thirty cards in a row
is not a strip, it is a filing problem.

**Drag one scene onto another and they become a folder** — the same interaction
as the website's session board in `scripts/worldgen.js`, and the same one
Roll20 uses. Drop a scene on an existing folder tile and it joins. Drop it on
the strip itself and it comes back out. A folder is a tile the same size and
shape as a card, because in the strip it is the same kind of thing: something
you drop a scene on, and something you open. Its name is edited in place on the
tile; the arrow on it tips the folder out, leaving every scene loose.

Underneath it is still **a plain string on the scene** — `''` is loose, anything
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
open the strip stops clipping — you are editing a page, not scrolling for one.

### The preview

The card in the bar shows the map as it looked when you last left it: the live
canvas, drawn down to 160px and kept as a JPEG at quality 0.55, which lands at
three or four kilobytes. Small enough to sit in the 2-second autosave, and
honest — it is where you were, not a render of somewhere you have never been.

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
on a marked scene is only in the narrator's browser — that one has nothing to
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
| A player pre-loads one map of *n* parts | — | 1 + *n* (head, then parts), **once ever** per browser |
| The same map when the scene opens | — | **0**, it is cached |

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
  another page still shows everything, but clicking it does not move the view —
  there is nothing on this page to move it to — and it does not light the
  token on hover.
- **The player-token rename walks every scene.** It used to walk only
  `state.items`, so a player's token on another page kept its old name until
  that page was opened. Anything else that walks `state.items` still only sees
  the open scene; `itemsEverywhere()` in `order.js` is what to reach for when
  that matters — the phones' Cast list already does (`castOf(theParty(),
  itemsEverywhere(state))`), so a minion hurt on another page reports its real
  wounds.

## Text size

Every `font-size` in `styles/` is written as `calc(Npx * var(--fs))` — 352 of
them — so one number in `:root` scales all of them and nothing else. Widths,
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
[docs/notes/G0.5.md](docs/notes/G0.5.md), with the full map from old names to
new. Not checked: a player's own accent colours used as backgrounds, and the
map canvas, whose two palettes are still in `theme.js`.

**The old names are aliases, for now.** `gaslight/styles/base.css` still
defines all eighteen old gaslight names and `companion/styles/active-sheet.css`
seven of the companion's, pointing at the new ones, because other branches were
editing those stylesheets at the time. The test fails if a gaslight rule outside
`base.css` uses an old name; once nothing does, delete the aliases. Two
companion names cannot be aliased — `--bg` and `--gold` mean other colours in
tokens.css — so a companion rule written with either draws in the table's
colour: rename it to `--surface` / `--gold-mid`.

Dark or light, and the text size, are the viewer's: one pair of
localStorage keys (`gaslight.theme`, `gaslight.textsize`) read by both apps,
so a choice made at the table holds on the phone, and a change in another open
tab arrives through the `storage` event. Each page applies them from an inline
script in its `<head>` before first paint; the companion's controls are drawn
by `scripts/appearance.js` into any `[data-appearance-controls]`.

A character's own two colours (`theme: { a1, a2 }`, set on the phone) come
over with the character and tint the sheet rail: the first on the chrome,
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

## The party, and who is in the room

Two different things that both belong in the Party tab.

**The narrator's party travels with the board.** `chars` rides in the board
document — table-wide data in a per-scene document, which is strictly the
wrong shape, but it changes when the board changes, it is small beside the
items, and one document means one listener and no chance of a player seeing
tokens with no characters behind them. A player's own character is never
overwritten: theirs is read from their own sheet and is the one they may edit.

**Who is connected comes from `rooms/{CODE}/players/{uid}`** — the companion
app's collection, written when somebody joins from their phone. Gaslight had
never read it, which is why a narrator could not see who had arrived. It is
presence and a summary, not a character; the character itself lives on their
device. A name there with no matching row above it is somebody who has joined
and whose token has not been placed yet, and it says so.

**A player does not see another character's numbers.** The hover plate already
refuses another token's wounds, on the grounds that how hurt the Brute is is
the narrator's to tell them — and a roster printing the same numbers in a list
would have made that refusal decorative. So a player sees who is at the table,
their colour and their conditions, and their own numbers only. The narrator
sees everything, and `state.playerView` counts as a player so the preview stays
honest.

If a table wants numbers shared, it is one predicate: `numbersVisible()` in
`roster.js`.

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

## The chat is the companion's, not this app's

`rooms/{CODE}/chat` has had a synced chat since before Gaslight existed, read
and written by `scripts/active-sheet.js`. Gaslight has been writing one line
into it on join — the arrival notice — and never reading it back, so a player
on their phone and a narrator at the table were talking into two different
logs.

**Nothing had to be designed for this.** Gaslight's message objects were built
with the companion's field names from the start — `type`, `charName`, `text`,
`time` and the roll-card fields — exactly so the two could be bridged.
`chatsync.js` adds `author`, `uid` and `postedAt` on the way out, which is what
`broadcastChatEntry()` already does on the companion side.

**Every synced message carries `rid`, its Firestore document id.** A snapshot
appends anything whose rid is not already in the log, which makes the whole
thing idempotent: the initial backlog, a re-delivered document and a reconnect
all land exactly once. It also removes the echo problem without a flag — your
own send goes up with a rid you generated, so when it comes back down it is
already there.

**The chat does not debounce.** The board waits 450ms because a drag is sixty
changes; a message the table cannot see for half a second is a message somebody
repeats.

**Unknown types fall back to a plain message.** `fromRoom()` keeps every type
in the shared `CARD_TYPES` and the shared card draws them (see **One card, one
tray**); only a type outside that list becomes a plain `msg`. It used to turn
everything it did not know into `msg`, and the phone's `weapon-attack` and
`feature`, and the narrator page's `recovery`, `initiative-call` and
`dmg-table`, carry no `text` — so they arrived at the table as blank bubbles.
A line of text everyone can read beats a message silently dropped.

**A narrator's delete reaches the room** (2026-10-16). Deleting a line with a
`rid` marks `chat/{rid}` `removed: true`, narrator.html's convention, through
`removeRoomMessage()`; if that fails, a toast says the room still has it. In
`apply()`, a message already on screen that becomes `removed` leaves the log —
the only change `apply()` takes besides reactions and votes.

**Nothing `undefined` goes up from the phone either.** `broadcastChatEntry`
on the companion wrote `undefined` fields, which Firestore refuses, so a
custom weapon with no damage type or range failed to send silently. It now
strips them, as `chatsync.js` already did, and `rollMessage()` never produces
one.

**The welcome line is marked `local`** and never leaves. It is written on every
load, so broadcasting it would give the room one copy per person per refresh.

**`setPostHook` is gone.** It held one callback, first come, which the README
flagged as fine until there was a second caller — the damage tables' auto-roll
was the first and the room's chat is the second. `addPostHook` appends, so a
silent replacement can no longer turn off auto-rolling.

## Windows, and the two rivers

Initiative and Layers were two panels nailed to two corners. The monster book
and the generators were a slide-out rail that covered half the map and could
only ever show one of them. Four narrator tools, three ways of behaving, and no
way to have the book open beside the order.

They are all one thing now. A window has a head that **drags** it, **folds** it
to a single line, and **closes** it. The **river** is the column down the left
edge of the map: drop a window on it and it locks into the stack, drag it off
and it floats where you left it. The river shows itself only while it is
holding something or while a window is being dragged at it — an empty gutter
down the side of a map is just lost map.

`dock.js` does not know what is inside a window. It takes a list of
`{ key, title, icon, elId, bodyId, render, ensure, narratorOnly }` and
`main.js` is the only place that says which panel is which — so the monster book
keeps living in `monsters.js` and the dock never grows an import of it.

- **`render`** fills the body when the window opens, and whenever something
  inside it changes. **`ensure`** is for a panel whose data loads lazily: it
  returns a promise and the window renders again when it settles.
- **`narratorOnly`** hides a window from a player outright. Initiative is *not*
  narrator-only — whose turn it is belongs to the table.
- **Layout is per browser** (`gaslight.windows` in localStorage), not part of
  the table. Which corner you like your initiative in is about your screen, not
  about the campaign.
- **Drag is measured from where the pointer went down**, not per-event
  movement: a slow drag reports a run of sub-pixel moves and would never start.
  A window only leaves the river once it has actually moved 3px, so a click on
  the head folds it rather than undocking it.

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

The right-hand one stops short of the character rail's tab column, and only when
there is a rail showing. The river comes before the rail in the markup so CSS
cannot look back at it; `renderRail` puts a class on the body instead. Without
the "only when showing" half, a table with no character set left a 46px gap down
the map for a column that was not there.


## The tool rail

- **Select and Pan are one control**, two halves of an oval. They answer the
  same question — what does a drag do — so they read as one switch rather than
  two buttons that happen to be adjacent. The lit half has its
  `box-shadow: inset 0 0 0 1px` cleared: `.tool.on` in the top bar draws that
  ring on the element's own radius, which is square here, so it put a
  rounded-square outline inside a stadium and `overflow: hidden` clipped its
  corners off. The pill is the frame; the lit half only fills it.
- **The building tools are behind a hammer**, not a plus. A plus says “add one
  more of whatever is here”; these are the tools that build the map.
- **The building tools fold away.** Token, Draw, Rooms, Lamp and Erase live
  behind one button, because a narrator running a fight is not reaching for the
  room builder and five live buttons made it look like they were. The fold
  opens itself when a build tool is chosen by its keyboard shortcut, and its
  button lights while one of them is live — so a shut rail never claims you are
  in Select when the map is in Erase. Remembered per browser.
- **Below the rule, the four window switches.** A lit button is an open window;
  clicking a lit one whose window is folded away unfolds it rather than closing
  something you cannot see.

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

## Losing a table, and not

**Nothing deletes a stored table on a failure to read it.** That sentence is
here because the opposite used to be true: `restore()` responded to an
unreadable table by dropping it, reasoning that a stored table you cannot read
is worse than none. It is not. A parse error, a half-written value, a schema
the reader has not caught up with — all recoverable, and none of them survive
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
narrator is told — including that nothing has been deleted. From the console:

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
scene — or a new item on page one could be handed an id page three is already
using. D&D-style characters still become Check20 shells.

## Roadmap

**Moved to [ROADMAP.md](ROADMAP.md) on 2026-10-14.** That file is the only
roadmap: what is left, the decisions owed before building it, and the order.

What the old phases became, for anyone reading an old commit message:
Phases 0–4 (foundations, checks, roll cards, the sheet, the narrator's tools),
6.5 (scenes and windows) and most of 5, 6 and 7 are built. What was left of
them is in ROADMAP.md as G1–G5.

### The animation loop — done, and how to use it

`view.js` has one rAF loop that runs only while something wants it:

```js
animate(true)   // something on screen is moving
animate(false)  // it stopped
clock()         // seconds since the loop started, shared by everything
```

`animating()` says whether it is running. The count is balanced by callers, so
**every `animate(true)` needs its `animate(false)`.** The renderer holds
exactly one claim and flips it in `wantAnimation()` at the end of each frame,
which is the pattern to copy: work out whether anything wants to move this
frame, then ask for or release the loop once.

`clock()` matters more than it looks. Two pulses that each kept their own
start time would drift apart within a minute; one clock keeps every glow on the
map breathing together.

## Next: a shared room, without a bill

**Status, 2026-10-19:** steps 1–3 are built (see **Sharing a map**), and step
4 was built 2026-10-15 as G2.4 (see **Scenes → Up next**). Step 5 stays
deferred. Kept for the reasoning.

**Decided 2026-09-27: free is the requirement, not the preference.** *"Not
paying is always better, especially in the long run."* So Blaze billing is off
the table as a dependency. `storage.js` and `storage.rules` stay written and
idle — an option for someone else's deployment, never a thing this one needs.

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
needs its own subcollection"* and that is still the gap. Everything else —
chat, encounter, players — already syncs; scenes are the missing row.

*Nothing about maps is testable at a table until this exists, so it comes
before either transport.*

**3. Chunked Firestore, full quality.** A document caps at 1MB and base64
inflates by a third, so a 3MB map is five or six documents under
`rooms/{code}/maps/{sceneId}/`. **No downscaling** — chunking carries full
quality, in pieces. Spark allows 1GiB stored, 10GiB/month egress and 50K reads
a day; six chunks read by five players is thirty reads. `firestore.rules`
already governs that path, so there is no new rules file and no new product.

*Cost: nothing. Limit: about 340 maps at 3MB before the 1GiB runs out, and a
few seconds to load one the first time — which step 1 makes a once-ever cost.*

**4. Pre-load the next scene.** With 1 and 3, a scene's map is already in the
player's browser before the narrator switches to it, and the switch is
instant. This is what makes chunked transfer feel like no transfer at all, and
it is why step 3 does not need to be fast.

**5. WebRTC, if and when 3 runs out.** The narrator as host, a data channel per
player, signalled through Firestore. Free at any scale and any quality, and the
right end state for a system that never wants a bill. Two honest catches:
**TURN** — about one connection in six fails NAT traversal and needs relaying,
which is the one part that costs money or a server — and the narrator must be
online, though step 1 means a drop is survivable.

*Do not start here.* It is the hardest part, and 1 through 4 make it optional
rather than urgent.

### What this buys, and what it does not

At one table: free, full quality, works offline for the narrator, survives a
dropped connection. At ten tables: still free. Past about forty tables the
1GiB of Firestore storage is the wall, and that is when step 5 stops being
optional — or when a map gets a "shared by link" path that keeps big art out
of the database entirely.

## The two open questions, answered

*More than one image* (raised 2026-09-27) and *layers are in the way* (raised
2026-09-26) were decided on 2026-10-16 — D1 = B, D2 = an image is an item, D3 =
narrator-only stays per layer — and built as G1.4 and G1.5. What they became is
**Layers → Selecting across layers** and **Maps → Images on the map**; the
options that were weighed are in git history and in ROADMAP.md. Token art, the
third thing asked about, is still separate (D9, G3.3).

What was here next — "Where today left it", the 2026-09-23 backlog, Phase 6b,
Phase 7 and **Waiting on Firebase** — is in [ROADMAP.md](ROADMAP.md), with
each item marked done or carried forward.

## Known weak points

The first list was found in an audit on 2026-09-22; the rest came out of the
G0–G4 work and the cross-reference review of 2026-10-16 to 2026-10-19. Each
needs a decision rather than a patch. Fixed since, and so gone from this list:
hidden layers answering the pointer (G1.1, and `pickStack` keeps it so), players
reading the narrator's journal (G2.1), a hidden combatant's name on the turn
card, monsters' wound numbers on the phones, hidden layers in the board
document, and the turn order blanking on another scene (G2.3).

- **A visible token's health is still in the board document. Needs a
  ruling.** `shareableItems()` keeps hidden layers off the board and notes off
  unclaimed tokens, but a token the players can see still carries `hpMax`,
  `taken` and its stat block, so any player can read how hurt the Brute is in
  devtools. The screen refuses it; the data does not. Stripping them means
  deciding which of the readers a player's browser is allowed to compute: the
  hover plate, the order's wounded glow, and a player's own minions all read
  those fields. Listed as an open ruling in ROADMAP.md.
- **What a player may read.** Several places have to stay in step, and **Player
  view counts as one of them**: a preview that shows more than a player sees is
  not previewing anything, so every one of these checks
  `isPlayerMode() || state.playerView`. The hover plate shows a player their
  own character's numbers and **no other token's health at all** — not the
  number and not a word for it, because how hurt the Brute is is the
  narrator's to tell them. The initiative turn cards follow the same rule, and
  so does the room: `toEncounter()` sends `hp`/`maxHp` for a `player` only, and
  every other combatant sends `defeated` and nothing else (maxHp is PL², so the
  number alone gave the PL away); the phone shows a monster no bar and no
  Healthy/Wounded word, only **Down**. A combatant on a hidden or narrator-only
  layer is posted as `???` with a grey dot and left off the `Initiative:` line.
  Conditions stay visible on every token: they are already pips on the token,
  and hiding the words while showing the dots would only be coy.
- **The chat log has no ceiling in memory.** `state.chat` only grows, and
  joining the room made that worse: every message anyone sends lands in it and
  the backlog is re-imported on every load. The **save** is capped — a message
  with `rid` is on the server, so only this browser's own lines and a tail of
  two hundred room lines are written to localStorage. The two costs it caused
  are handled: the log builds only its last 150 messages into the page, with a
  button for the rest (`paintLog()` in `chat.js`), and autosave backs off to
  one check every 16 seconds while nothing changes. What is left is the size of
  the saved file itself, which needs a policy — archive, cap or leave it (D7).
- **`$()` memoises by id.** Anything fetched that way must live in the page's
  own markup, never inside an `innerHTML` a module rebuilds, or the cache hands
  back a node that is no longer in the document. One instance of this was fixed
  (`rbName`); the trap is worth remembering.
- **Two monsters break the power-level invariant.** Skeleton and Ice Elemental
  are written 6/6 at PL 6, where every other monster's checks sum to its PL.
  The book is shown as written until something is adjusted; fixing the data is
  the real answer.
- **The room's Firestore rules are written, not exercised.** The `journal`
  block (see **The journal → In the room**) has not been run in the emulator or
  the Rules Playground, and the catch-all `match /{document=**}` still allows
  any signed-in read and write, so none of the per-path rules hold until Stage
  2 turns that into a deny.
- **A player's table changes are last-writer-wins on device clocks.** `savedAt`
  is compared across devices, so a phone whose clock is well behind could
  ignore a table change until its next load. The window for a true race is the
  three-second debounce. Only vitals go back from the table; a casting-check
  or Mana override, a feature edit or gear changed there in player mode stays
  on that table.
- **The lobby's `charId`.** Joining from Gaslight's lobby on a device with an
  old `arc-active-save-id` writes that id, and the table may load that
  character until the phone's next heartbeat corrects it. A character picker
  would fix it.
- **Who owns the encounter is a time window, not a handshake.** narrator.html
  skips its write while `encounterOwner` is Gaslight, the mark is under 15
  minutes old and the order is not empty. It lets go by itself when the table
  is closed mid-fight; a narrator who leaves Gaslight open with a fight in it
  and switches to narrator.html waits up to fifteen minutes.
- **Journal sharing has three edges.** The narrator's own notes on a party
  entry go to the players with it (notes were always "what anyone at the table
  can read"; a one-line change in `entryPayload()` if that surprises). An entry
  deleted while offline stays in the room, because an unknown id is left alone
  in case it is another table's, and nothing lists or clears such entries. One
  player on two devices shares one uid, so two notes added at the same instant
  from both can still clobber each other; players cannot clobber *each other*.
- **Old players see no map on a new narrator's board.** Boards no longer carry
  `image`. Writing the bottom map there too would keep a mixed session working,
  at the cost of the map travelling twice; every player reloads into the new
  build anyway.
- **Durations are the table's alone.** The room's `encounter` carries condition
  names only, so the phone never sees rounds left; and a token card left open
  while a condition is counted off shows the old pip until it is redrawn
  (`refreshTokenCard()` from the hook would fix it).
- **The second `step: 0` row.** Gaslight's own `isFreeStep(i)` is index-based,
  so Bannerlord, Boneclad and Demonologist's second opening step may cost 20 XP
  on the table. Raised by G0.2 as a data-or-model question and not revisited.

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
lists, with the reasoning behind each, are in [docs/notes/](docs/notes/);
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
- Style's dead end ("cannot get back to the normal popup") was fixed from the
  code on 2026-10-14 (see **One dispatcher**) and not yet confirmed. Delete
  this line once the G3 check above passes.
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
[ROADMAP.md](ROADMAP.md) has the dates.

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

## The lobby

`index.html`. Two doors:

- **Narrator** — create a room (name, welcome message, a six-character code
  to hand out), edit a room's name and welcome, or resume one. Entering opens
  `table.html?room=CODE&mode=narrator` with a room badge in the top bar.
- **Player** — enter a code, see the room's name and welcome message, then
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
to end in a toast saying to go and use a different app — a dead end at the
exact moment somebody is trying to join a game. Gaslight has had the whole
six-step creator all along; it was simply never offered to a player.

It takes `PLAYER_CHAR_ID` from the start, because that id is what binds a
character to its token, keeps an incoming board from replacing it, and tells
`publishMyToken()` which one is theirs. A player may make exactly one, and the
button goes away once they have it rather than refusing when pressed.

**Finishing it gives them a token.** A player has Select, Pan and Ruler and no
Token tool, so they cannot place one — and waiting for the narrator to notice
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
an update. Heavy drawing is what would eventually push past it — 200 strokes is
343KB — so the narrator is warned at 700KB rather than having a write fail
somewhere nobody is looking.

**The narrator owns the board; a player writes one thing.** Where their own
token is. That asymmetry is the entire conflict-resolution story, and it is
deliberate: two writers on one document needs merge rules, and a table does not
need them — the narrator is the authority, which is what a narrator is.

**`playerUid` on a token is the whole link.** The narrator matches a move to a
token by it; a player recognises their own token in an incoming board by it.
The handshake: a player says where their token is, the narrator materialises it
on the board, and it comes back to everyone on the next publish. From then on
there is one object and one truth, and the player only moves it. A player the
narrator has never seen gets a token rather than having their move dropped —
someone who joins should appear.

**The turn order travels.** A fight is the main event of a table, and `init`
was the narrator's private note — a player could see every token and had no
idea when to act. `groupEnemyTurns` rides along with it, because `init.turn`
indexes the *played* order, which is shorter than the list when the opposition
acts as one: sending the index without the setting that decides its meaning
would point at a different creature on each screen.

**A player gets a real scene to follow into.** The narrator's scene ids mean
nothing in a player's own table, and the first version set `state.sceneId` to
one of them directly — so `activeScene()` fell through to `state.scenes[0]` and
the autosave then wrote the narrator's board into the player's own first scene
and quietly overwrote it. `followScene()` makes an entry with that id, filed
under a folder called *The narrator*, and the player's own pages are left
alone.

**The badge says whether any of it is connected**: Live, Sending, Following or
Offline, beside the room code. Without it a failed sync looks exactly like a
quiet table — which is the worst way for this to fail, because you find out
when a player says "I can't see anything" twenty minutes in.

**Signed out is not offline.** The table used to say `offline` to both, which
told a player nothing and offered them nothing — and a player following a room
link has no reason to guess that signing in is the answer. Firebase failing to
load is offline; being signed out gets a **Sign in to join** button in the room
badge that signs in where you stand and reconnects on `arc:auth-changed`,
without a reload that would lose what is already on the map.

**Arriving frames what is on the board** — by its contents, never by copying
the narrator's camera.

This took two goes and the second reason is the interesting one. First the
board carried no camera at all, so a player reset to world origin on an
infinite canvas while the map sat thousands of pixels away: a board that had
arrived and applied perfectly looked exactly like sync being broken. Then the
board carried the narrator's camera — and that was still wrong, because **a
camera is a screen offset**. The same one shows a different part of the world
in a different-sized window, and a player's window is rarely the narrator's.
Copied into a window a third as wide it showed the leftmost third of the
narrator's view, which was the empty canvas beside the map.

Framing the content is viewport-independent: whatever the board holds ends up
on screen, at whatever size it takes. Once per scene, then the view is the
player's — one that snapped back every time the narrator panned would be
unusable.

**Two guards worth knowing about:**

- `applying` — writing a snapshot into `state` is itself a change, and a
  change is what triggers a publish. Without the flag a narrator's write would
  echo off a player and come back.
- A player's own position survives an incoming board. Taking the narrator's
  copy would drag the token back under their hand every time a snapshot landed
  mid-move.

**How fast the table sees a change, and how that went wrong.**

Publishing originally hung off the autosave alone, on the reasoning that it is
the one place already knowing "something is different" — so no handler has to
remember to announce itself. That reasoning was right and the result was
unusable: the autosave **doubles its interval while nothing changes**, up to
sixteen seconds. That is exactly right for saving to localStorage and exactly
wrong for telling five people where a token went. Moving a token just after a
quiet stretch took **16.45 seconds** to reach the table.

Two things fix it, and the split matters:

- **A `pointerup` listener on the canvas calls `publishSoon()`.** Letting go of
  the pointer is the moment a change is finished, whatever the change was — a
  token dragged, a line drawn, a room cut, a door opened. One listener
  registered after the main handler catches every branch without any of them
  having to say so, and a pointer-up that changed nothing costs one fingerprint
  comparison and no write. **~450ms.**
- **The autosave stops backing off while a room is live.** It stays at two
  seconds, which caps how stale anything the pointer misses — a keyboard
  delete, a card edit — can get. **≤2.45s.**

| | before | after |
|---|---|---|
| drag a token | up to 16.5s | ~0.45s |
| delete with the keyboard | up to 16.5s | ≤2.45s |
| edit a card | up to 16.5s | ≤2.45s |
| switch scene | immediate | immediate |

**A map reaches the players by being sliced into Firestore.** See **Sharing a
map** below. A map left `local` still reaches nobody — that is what `local`
means — but there is now a button that changes it.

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
  screen works the order out from the tokens — which foes act as one group,
  and which are `???` — and with the token gone the grouping came out
  different there, the turn index pointed at somebody else, and the hidden one
  showed its name. `isEnemy()` in `initiative.js` reads `foe` for this.

The turn card for a hidden combatant is posted as `???` with a plain grey dot,
since the token's colour would point at it; the narrator's own toast still
names it. A visible token's `hpMax`, `taken` and stat block are still in the
board — see **Known weak points**; that one needs a ruling.

**Not built yet** — tracked in [ROADMAP.md](ROADMAP.md):

- A player switching scenes follows the narrator; they cannot wander.

The roster gate (`numbersVisible()`), presence (`players/{uid}`), the journal's
sync (G2.1) and a player's table changes writing back (G2.2) that used to be
listed here are built.

## Firebase rooms

`Gaslight/` and `companion/` are both subfolders of the same site, so they
share an origin. That means loading `../scripts/firebase.js` gives this app the
*same* signed-in session and the same Firestore project with no extra login. `window.__arc` exposes `db` and the Firestore helpers, and fires
`arc:firebase-ready` / `arc:auth-changed`.

Rooms require a real account — `__arc.isSignedIn()` excludes anonymous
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
| `encounter[]` | **Gaslight**, from `encounter.js`, whenever the order changes; narrator.html's `syncEncounter()` only while Gaslight does not own it (below). `hp`/`maxHp` for a `player` only; every other combatant carries `defeated` and nothing else. narrator.html no longer sends `pl` |
| `encounterOwner`, `encounterAt` | **Gaslight**, with every change to the order: `'gaslight'` and `Date.now()`. narrator.html skips its own encounter write while the owner is Gaslight, the mark is under **15 minutes** old and the order is not empty. A plain number because `clean()` would flatten a server timestamp, and seconds of clock skew do not matter at 15 minutes |
| `encounterRound`, `encounterTurnIndex` | **Gaslight**, narrator.html *and* active-sheet — players advance their own turn, and Gaslight reads it back |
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
`notes`, and inside it only their own key, which must be a list — exactly the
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
needs to build NPCs and monsters — players build their own in `create-char`.
Scope 3b once this phase is settled.

## The sheet

Seven rail sections, each its own module, all reading live from `state.chars`:

| Section | Holds |
|---|---|
| **Checks** | the ten checks, health (with Recover Mana and your own resources), take-damage, conditions |
| **Features** | species, class, path, talent, every granted feature — and rolling them |
| **Gear** | carried equipment, bulk, attack and damage rolls |
| **Spells** | known spells by intent tier, casting and mana |
| **Progression** | XP and path/talent steps |
| **Bio** | age, size, diet, language, motivation, notes, species prose |
| **Rules** | damage tables, conditions (with Apply) and actions, for this character — called Ref until 2026-10-15 |

**A feature is not only text.** 298 of the 1544 written path and talent steps
carry a check and 242 carry damage, so a large part of what a character can do
is rollable — and none of it was. A feature with a check rolls through the same
tray an attack does, damage and all; one with damage but no check rolls that on
its own; and any of them can be **Sent** to the table, formulas still rollable
from the log.

**One card shape, two columns.** `.actcard` is what the thing is on the left
and what you can do with it on the right, and gear and features both use it —
so a weapon that attacks and a feature that attacks look and behave the same
instead of each having invented its own row. The actions column is a fixed
72px so every button in a list lines up; a column of ragged buttons is harder
to hit than a column of aligned ones.

**A feature carries its upgrades.** Bloodmark, Regen, Infernal Force and
Bloodlink are not four things a character announces — they are how Bloodletting
behaves once they are bought. So within a family the first step is the base and
the rest are what it carries:

- The **base** rolls and Sends for the whole family. One post: its own text,
  then each upgrade labelled by its short name, with every die from all of
  them offered once.
- An **upgrade** keeps only what is genuinely its own — an extra die to roll,
  and its own wording to edit. It has no Send, because read out alone it says
  "deal an additional 1d6" with no sign of what it is additional to.
- The base lists what it carries as chips, so it is visible without unfolding.

`featFamily()` decides the family, and it handles both spellings the data uses:
`"Bloodletting: Bloodmark"` and `"Storm Stance II"`.

**A note is not one paragraph.** `noteCard` rendered everything into a single
`<p>`, and HTML eats newlines — so a feature sent with four upgrades arrived as
a wall. A note now takes `parts`, each with its own heading, and plain `text`
is split on blank lines into paragraphs. Everything that sends prose — monster
features, generator results, handouts — reads better for it, not just features.

**Features fold away.** Eleven path steps is a wall of prose. Collapsed, the
head still carries the name, the action, the check and the range — and the
buttons stay out, because they are the reason to go looking for the feature at
all. Clicking the body opens it; what is open is not saved, since what a player
had unfolded is not part of the character.

**A feature can be rewritten, for one character only.** The pencil on a card
opens every field — name, action, check, range, duration, damage and the text
itself. The data is shared and read-only, so nothing is edited in place: the
change is stored on the character in `featureOverrides` and merged over the
written version when it is read. The field had been on the model since the
start with nothing reading it; this is what it was for.

Two rules make that safe, and both are tested:

- **Only what differs is stored.** Set a field back to what the rulebook says
  and the override for it disappears; empty the last one and the whole entry
  goes, so nothing is left marked "edited" over an edit that was undone.
- **A later fix to the data still lands.** A character who only rewrote the
  flavour text picks up a corrected damage formula, because only the text was
  ever overridden. `withOverride()` merges field by field, not wholesale.

The written wording shows through the editor as placeholder text, so an empty
field reads as *unchanged* rather than *blank*, and **Put the written version
back** restores it exactly.

**A feature edit made on either app shows on the other** (G0.3, 2026-10-16):
both store `featureOverrides[key]` per field, keyed `species:<name>:feature`,
`species:<name>:sub`, the step key, or `class:<class>:<feature>`. *Hide the
roll button* (`hideRoll`) is part of it, honoured here (no roll button) and
settable in the feature editor. The phone's old `{ desc, hideRoll }` by name
is moved over as `{ effect, hideRoll }` once the name can be matched.

Gear is told apart by kind rather than read: `gearKind()` sorts everything into
**weapon** (red), **armor** (blue) or **kit** (gold) from its category, with
what it does as a fallback so a custom item still lands somewhere sensible. All
216 catalogue entries classify correctly. The hue is a left edge and a tinted
icon, not a coloured card — a list of saturated blocks is harder to read than
the wall of text it replaced.

Gear is the player's own list: draggable into whatever order they like, saved
with the character, and the order the token card reads. A star on a weapon puts
it on that card. Dragging is `bindDragReorder()` in `reorder.js`, ported from
the companion — pointer events rather than HTML5 drag-and-drop, which cannot be
styled, fires inconsistently, and does not work with touch at all.

Gear is editable after the fact. An item is spread out of the catalogue when it
is added and was then frozen, which is wrong the moment anything happens to it:
a weapon is enchanted, armor is dented, a narrator hands over something one of
a kind. The pencil on a row opens every field the rest of the sheet reads —
name, damage and type, the comma-separated check list the attack tray offers,
armor, bulk, range, and the `checkBonus`/`checkPenalty` strings. **+ Custom**
makes a blank item and opens it, for anything the catalogue has not got.

Edits run through `changed()`, which calls `reconcile()`, so armor ratings and
check bonuses are resummed as they are typed.

Gear and species feed back into the rest of the sheet rather than sitting
inertly: `recalcEquipment()` sets the armor maximum from armor ratings and
adds `checkBonus`/`checkPenalty` strings to the matching check, and choosing a
species fills size, diet and language if they are still blank.

Two parsing details worth knowing, because both are easy to get subtly wrong:

- Check modifiers are matched with `String.raw` so the `\s`/`\d` in the pattern
  survive. A template literal eats them and the regex silently never matches.
- Spell damage lives inside the effect text as `[[2d6]]`, and a `!` suffix on a
  die means it explodes: rolling the top face rolls again and adds, capped so a
  run of maximums cannot spin forever.

## One character

Built 2026-10-16 (G0.3, decision D5). Written, parsed and tested, not observed.

A character is written down one way, in `scripts/check20/shape.js`, and both
apps save and load it. It is the table's shape with a marker, `shape: 1`:
checks as a map, `res.mana`, steps keyed `'Entry:index'` counting every step,
feature edits per field under one key, Press On in `recovery`. Anything a
reader does not understand is carried, not dropped, so the phone keeps the
table's colour and overrides and the table keeps the phone's counters. That,
and every function returning a new object, is what makes "lossless" cheap
rather than a list of special cases.

```
shape: 1
name, level, species, speciesLineage, speciesOption, speciesFeature, speciesSubFeature,
classKey ('tank', lower case), pathName, talentName, age, size, diet, language,
motivation, trinket, wealth, notes, npcs, favoriteSpells, theme { a1, a2 }
checks       { agi: { mod, bonus, armorBonus }, …all ten }
res          { hp { current, max, bonus }, armor { current, max },
               mana { current, max, flat?, bonus? },
               classRes { current, max, baseMax?, label }, custom [] }
moveMod, lowlightMod
conditions   [names], condRounds? { name: n }, condClears? { name: true }
equipment    [items], an armor item's rating in `armor`
featureOverrides { [featureKey]: { name?, effect?, action?, check?, range?,
                   damage?, damageType?, duration?, hideRoll? } }
progression  { pathChecked { 'Entry:i': true }, talentChecked, gains, otherGains, xp }
recovery     { poUses, poResource, poMana, poArmor, poHeal, pressOnUsed, longRestUsed, poDesc?, lrDesc? }
savedAt      (local save only)
chat         (local save only; stripped for the cloud)
```

`toCanonical()` reads every shape this project has saved: the phone's old
save, the table's character, the oldest VTT shell (label-keyed checks, flat
`wounds`/`mana`/`cres`). Every conversion is on read, and nothing is deleted.
A table character from before the marker gains `shape: 1` and is otherwise
untouched. The phone still works in its own shape in memory and converts at
the edge (`phoneFromCanonical`, `canonicalFromPhone`): checks as two arrays,
`resources.MN`, `armorRating`, `'Tank'` with a capital, a `Set` of
conditions, `char.poUsesMax` and its siblings. The full migration table is in
[docs/notes/G0.3-G2.2.md](docs/notes/G0.3-G2.2.md).

**Step keys** are the one conversion that needs data. The phone's `j` counts
only bought steps; the table's `i` counts every step. For most entries it is
j + 1 one way and i − 1 the other, which undo each other; Bannerlord, Boneclad
and Demonologist have two `step: 0` rows and need the entry's steps. The phone
loads before its class data, so a save in the new shape converts approximately
for the first paint and **writes back the keys it loaded, unchanged**, until the
data arrives; a save in the old shape **stays old** until then, rather than
writing guessed keys. A save that will not parse is copied to
`arc-active-sheet.broken` before anything can overwrite it. The table always
fetches the class data before loading a cloud character, so its conversion is
exact.

The cloud document (`users/{uid}/characters/{id}`, schema 2) holds this shape
as a JSON string, built by `cloudRecord()`, with `device` naming which page
wrote it. Home reads either shape. `home.js`'s own Save and Download still
push the blob as stored, so a save in the old shape stays schema 1 in the cloud
until the sheet next saves it.

Fixed on the way: the import dropped Press On and Long Rest; step keys for
the two-opening-step classes were off by one; a player-mode reload replaced
the table's character wholesale (it now merges, `loadInto()`); conditions that
expired at the table never reached the phone; `res.custom` was copied
shallowly.

## A player's table changes go home

Built 2026-10-16 (G2.2). Written, parsed and tested, not observed — and it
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
table's character with `loadInto()`, so the table's colour, overrides and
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

First letter of the thing, wherever the letter is free — **S**elect, **P**an,
**R**uler, **T**oken, **D**raw, **L**amp, **E**rase, **M**ap. Two collisions
and how they went:

- **Ruler against Rooms**, both `R`. The ruler won it: measuring happens every
  few minutes of a fight and rooms are built once. The room builder took `B`,
  which is what the rail already calls that group — the building tools.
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
| `R` | Ruler — measure |
| `V, H` | Select, Pan — the old keys, still good |

**Building**

| Key | Does |
|---|---|
| `T` | Token |
| `D` | Draw |
| `B` | Build rooms and doors |
| `L` | Lamp |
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
| `[  ]` | Previous or next layer |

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
| `Wheel` | Zoom |
| `Double-click empty map` | Ping |
| `Shift + drag` | Measure, from any tool |
| `Alt + double-click a token` | Straight to the full sheet |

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
The step is the grid's size **whatever the grid is doing** — shown or hidden,
Snap on or off — so a token sitting half a cell off keeps its offset and moves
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
it*. It reads titles, bodies, folder names and the notes underneath. While a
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

## Isometric cells

Roll20 has an isometric grid, and it is **a grid type, not a camera
projection** — which is the whole reason this was cheap. The map stays flat,
tokens stay circles, nothing is skewed and nothing is depth-sorted. Only the
lattice changes.

That distinction is worth holding on to: **the isometric part of an isometric
map is the art.** A projection would have meant rewriting `w2s`/`s2w`, turning
every circle into an ellipse, keeping text screen-aligned and depth-sorting the
scene. A lattice is arithmetic.

A diamond is twice as wide as it is tall — the 2:1 every isometric tileset has
used since Civilization — so with the grid size `g` as the width, the centre of
cell `(col, row)` is:

    x = (col - row) * g/2
    y = (col + row) * g/4

which inverts cleanly, so *which diamond is this point in* is arithmetic rather
than a search. The grid draws as two families of parallel lines, `y - x/2 = k`
and `y + x/2 = k`, rather than a mesh that has to be walked.

**A token is an ellipse on an isometric scene.** It is drawn as a circle of
diameter `size × g`, which on a square grid is exactly the cell it stands in —
and on a diamond, which is `g` wide and `g/2` tall, is twice as tall as its own
tile and sits over the two behind it. So its footprint becomes the diamond's
bounding box, which reads as a base lying on the ground plane rather than a
ball floating over it.

Everything that rings a token — the health arc, the hover, the turn glow, the
selection — goes through one `tokenArc()`, so none of them can drift out of
step with the token. Badges and condition pips stay circles, because a pip
squashed is a smudge and they are markers *on* the token rather than part of
its shape — but where they sit follows the footprint, or they float off it.

**Changing the grid size looks like zooming, and that is correct.** A token is
`size × g` across, so it grows with the grid; what the grid size actually
decides is how much a cell covers *relative to a dropped map or a drawing*,
which is why it lives beside the map controls and not beside the zoom.

**`snapCenter()` dispatches on the scene's grid type**, so tokens, lamps and the
arrow keys all follow whichever grid the scene is drawn with and not one call
site had to change.

**The room preview draws the cells themselves**, not a rectangle where they
would be on a square grid. It used to multiply the cell by the grid size to get
a world position, which is true only for squares — on a diamond lattice cell
(2,3) really sits at (-50, 125) and the preview drew it at (200, 300), three
hundred pixels away, while changing exactly the right cells. The preview is now
the same thing the release does, on either grid.

Set it per scene in the Map window, beside the grid colour and size. 64
assertions cover it, including a round trip of all 49 cells around the origin
and the 2:1 ratio — a lattice that drifts off 2:1 stops matching the art it is
drawn over, which is the entire point of the mode.

### Rooms, walls, doors and darkness follow the cell

They were `fillRect` and four axis-aligned edges, which is a square talking —
so an isometric scene got square rooms over a diamond lattice.

The fix rests on one invariant: **a cell's identity does not change with its
shape.** `(cx, cy)` is still the cell, the flood fill still walks the same
neighbours, a door is still on the same edge, and every table saved before any
of this still means what it meant. Only the corners move.

So there is one `cellCorners()` and one edge order, and both shapes answer it:
**edge `i` is always the edge shared with `CELL_NEIGHBOURS[i]`.** That is what
lets the wall loop stay four tests rather than growing a branch per grid type,
and it is what the tests pin — the midpoint of my edge `i` must be the midpoint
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
because a diamond has no side that is "left" or "top" — and the distance to a
midpoint answers the same question for both shapes without knowing which it is
looking at.

**Still missing:** a **diagonal measurement** rule for what a diagonal step
costs, as Roll20's Page Settings has. It is a rules question before it is a
code one: Check20 does not say (D8). The other half of what was listed here, an
*Align to Grid* button, is built — see **Maps → Aligning a map to the grid**.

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
identity, saved rooms and doors are untouched — only where the lines are
painted moved. If it looks wrong, the revert is the `offset` in
`isoLineRange()` and the two `+ r.offset` in `drawIsoGrid()`; the align maths
does not depend on how lines are painted.

## Off the ground

A top-down map has no room for height: a flying creature and the ground it is
over are the same pixel. The answer is the one Homeworld used — a drop line to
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

`+` and `−` on the token and monster cards move it a cell at a time, whatever
a cell measures. Flying is a position rather than a condition, so it lives on
the token and not on the sheet — it is not in `conditions.json`, it is not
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
pointer — in the empty air above the wrong cell, since the token is drawn up
the screen from its square. Only what is drawn can be picked, so a player
measuring to something on a hidden layer gets the floor. Empty floor still
snaps to cell centres as before. The ruler snaps to a token under the pointer
even when the measurement is not meant to be "to the token" — a corner placed
on a big token snaps to its centre — which is probably right.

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

## One rule set

Built 2026-10-15 (G0.2, decisions D11, D12, D13). Written, parsed and tested,
not observed.

The Check20 rules are written once, in `scripts/check20/` at the site root,
and both apps run them. Gaslight imports them (its own `dice.js` and
`character.js` re-export them, so most modules here never name the shared
path, and the tests check the re-exports are the same functions, not copies);
the companion, a classic script, reads them as `window.Check20`, which
`scripts/check20/bridge.js` sets — one `<script type="module">` placed before
the page's classic scripts. The companion's boot is wrapped in `whenCheck20()`:
it runs at once if `window.Check20` exists, else on `check20-ready`, and after
6 seconds with neither it says the rules failed to load rather than booting a
half-working sheet.

`dice.js` is the dice. `rules.js` is the rules on plain numbers — check cap,
wounds, Mana's sum, movement, low light, damage through armor, healing, step
grants, Press On's gains, what a rest clears, Mana recovery, the order's
grouping — so a caller with any character shape can use them. `character.js`
is the same rules read off the table's character shape. `detect.js` reads Mana
and the spellcasting check out of class text.

**Mana and the casting check are read from the class by default** (D13):
"You have 6 Mana", "+3 Mana", "You have an additional 3 Mana", "gain +5 Mana
maximum", "Mana equal to your spellcasting check", "Intellect is your
Spellcasting check". Detection reads path steps, talent steps and class
features; opening steps count when chosen, later ones only when held (so
Careward's bought "Intellect is your Spellcasting check" is found, which the
phone never did). The sheet says where each came from, and the Health cog's
Mana base and Casts on remain as overrides. A sentence about getting Mana back,
giving it away, spending it, or only having it while something is true is not
a pool, and is skipped — the phone's old catch-all counted Merchant's "restore
+3 Mana", **so every Merchant had 3 Mana it should not, and now drops by 3**.
Conditional pools (Mossheart's "while in a natural environment") and
restricted casting checks (Aberrant's "for these spells") are left for the
narrator's override. No regex lookbehind in the shared code: an older iOS
Safari cannot parse one, and one unparseable regex fails the whole module
graph.

**The Mana sum is written once**, in `manaFrom()`: floor(Spirit/2) + the class
pool + (the spellcasting check, if the class says "Mana equal to your
spellcasting check") + bonus + step grants, with `flat` replacing the first
three outright. Detected class Mana is *added to* Spirit's share, following the
companion and the glossary ("Every 2 Spirit grants 1 Max Mana",
unconditional). **That is a ruling still owed**: if the class pool is meant to
replace Spirit's share, it is one line in `manaFrom()`. See ROADMAP.md.

**The one hook** is `setClassSources(fn)` in `check20/character.js`. The class
text is data an app loads at runtime, and threading it through every call that
ends in `manaMax()` would touch about forty places, so `features.js` registers
it once. It returns null while `class-new.json` is still loading, and
`reconcile()` then leaves Mana alone (`manaKnown()`), because clamping a
Boneclad's 9 to Spirit's 3 during a slow load would lose the 6 permanently.

**Where the table shows it.** A quiet line on Health under Movement and Low
light — `Mana 9: 3 from Spirit 7 + 6 from Boneclad, step 0 · casts on Spirit,
Boneclad, step 0` — hidden for a character with no Mana and no named casting
check; the Health cog's Mana base placeholder and tooltip; Casts on's first
option, which clears the override; the Spells panel's Mana tooltip; and the
cast tray's "why".

**Step grants are rules** (D12), so the phone asks too: checking a path or
talent step past step 0 opens the same choice — +1 Mana, +1 Class Resource
(disabled, with the reason, when there is none), or +1 to any check (disabled
at 15). "Decide later" leaves a badge that reopens it. Grants are stored in the
table's key shape (`'Boneclad:3'`), and the class resource splits into
`baseMax` plus grants on the phone as it already did here, so recomputing never
adds grants on top of themselves.

A rule changed here changes on the phone and the table together. A rule
written anywhere else is a second copy, which is how the two apps drifted.
`tests/rules-core.test.mjs` covers the shared folder, including detection
against the real class data.

## One card, one tray

Built 2026-10-19 (G0.6, decision D11). Written, parsed and tested in Node,
not observed.

A chat message is drawn the same on the phone and at the table.
`scripts/check20/cards.js` turns any message either app has posted — a
roll, a weapon attack, a feature, dice, a note, a damage-table result, a
poll, a turn, a round, a recovery, a plain line — into one description
(`cardModel`), and draws that description with one set of `c20-*` class
names (`renderCard`). The table calls it through `rollcards.js`
`drawCard()`; the phone and the narrator page through `chat-cards.js`
`renderChatCard()`. Each passes its own small say in how — glossary links
or markdown, Provoke as a line or a button — and styles the classes in its
own sheet. What the card *says* is decided once.

A model has a `kind` (check, dice, note, table, recovery, call, poll, turn,
round, msg, sys), who and what it is, and whatever that kind needs: the check
(total, kept, dropped, keptAdj, the Advantage rule), damage (`doubled` on a
natural 20), `successes` (null when the total is an amount, as for Initiative
and Recover Mana), provoke, a damage-table offer, tags, named prose parts,
rollable formulas. **One canonical dice face**, `{ face, sides, boom, neg,
max }`: the table's `faces` and the phone's bare-number `rolls` are both read,
and a bare number gets its die back from the formula, so a maximum face lights
on both screens. The natural 20 or 1 is worked out from the kept die, so no
`crit` field is needed.

| | Table (`drawCard`) | Phone and narrator page (`renderChatCard`) |
|---|---|---|
| Inline text | glossary terms linked | `*bold*`, `_italic_`, `~~struck~~`, `` `code` `` |
| Long prose | never folded | folded past 240 characters, Show more |
| Provoke | a line, "Missed — can be Provoked" | a button that posts Provoke!; a line when the narrator has locked provoking |
| Damage table | offered when `damage.json` is loaded and auto-roll has not already rolled it | offered when `window.damageData` has the type |
| Initiative call | says it | a Roll button |

Buttons on a card carry `data-c20="…"` (`dmgtable`, `provoke`, `roll`, `vote`,
`expand`, `initiative`) and each page's own click handler does the work. Show
more is one document-wide handler in `chat-cards.js`, which every page
including the table loads.

Every roll goes through a tray first, and what the tray asks is
`scripts/check20/tray.js`: which check and why, a temporary modifier,
Advantage every time, damage editable, a forcing condition named, and a
short Mana pool said in full with **Cast anyway**. The table draws it as a
panel (`askRoll()` in `rolltray.js`), the phone as its roll drawer
(`openTray()` in `active-sheet.js`). Both roll the result with
`rollMessage()`, so a phone roll and a table roll are the same message.

**The phone's one tray.** The check drawer, the feature roll modal, the spell
roll modal and the weapon modal's own roll are gone; five ways in — a check
tile, a feature's roll button (with **Damage only**), a spell's Cast (with a
**Spend N Mana** box), the weapon modal's **Attack…**, and Recover Mana — open
one tray in the roll drawer, the phone's bottom sheet. The weapon modal is now
an editor. Behaviour that changed on the phone, deliberately, and worth telling
players: Provoke is offered on attacks only (a weapon, or a roll with damage),
the table's rule, not on every failed check; weapon attacks no longer auto-roll
the damage table but offer the button; Advantage on a spell or feature is the
tray's three-way choice.

A message type either app does not recognise is drawn as a plain line,
never dropped. A new type is added to `cardModel()`, and both screens have
it.

## Rolls

`rollCheck({ charName, label, mod, rollType, conditions, attack, damage })` and
`rollDice({ charName, label, formula })` in `chat.js` are the two entry points.
They post `rollMessage()` and `diceMessage()` from `scripts/check20/tray.js`,
the same message the phone posts. A roll also carries `checkKey`, so its card
names the check ("Luck") rather than "Check"/"Attack". The v1 wrappers
`rollC20` and `doRoll` are gone; nothing called them.

**Successes.** A total of 15 is one success and every 5 above it is another;
below 15 is none. `successCount()` in `scripts/check20/dice.js`, the one both
apps use.

**Advantage** is d20+4 against a d20, keep the higher. **Disadvantage** is
d20−4 against a d20, keep the lower. Checks and bonuses are added to the
result, so they never change which die wins. The kept die shows its ±4 on
the card.

The phone rolls the same way since G0.2: `scripts/active-sheet.js` calls the
shared `checkRoll()`, and its messages carry `kept`, `dropped` and `keptAdj`
like the table's. The card reads those fields before falling back to parsing
`rollNote`, so a table roll seen on the phone shows the right kept die (it
parsed `adv(14,17)` as 17 before); older phone messages have no `kept` and are
read as before, which is right for them since they were plain 2d20s. The
narrator page's monster and NPC checks go through `checkRoll(mod, 'flat')` or
`rollMessage()` too; its initiative rolls (d20 + d6) are not checks and are
left alone.

## The order, and who is in it

`state.init.list` is one entry per combatant, sorted by roll. **What gets played
can be shorter.** With **The opposition takes one turn** on — the default, and
how the companion runs it — every monster acts together at the best roll any of
them made, because eight Brutes is one decision rather than eight turns to
click through.

`playOrder()` in `initiative.js` builds that, and **`state.init.turn` indexes
it, not the raw list.** Anything that moves or clamps the turn has to go
through `clampTurn()`, or turning the setting on leaves the index past the end
of a shorter order. `sheet.js` had its own clamp against `list.length` and now
calls `clampTurn()` instead.

A single monster is never grouped: one of anything takes its own turn. The
grouped entry sits at the **highest** roll among its members, so the
opposition can lead the order or bring up the rear.

The renderer asks `currentTurnRefs()` once a frame for everyone acting, which
is why the whole opposition glows together on their turn. The grouped card
offers only **End turn** — there is no single "them" to go prone or take cover,
and no one token to bring the view to.

The grouping itself is `groupedOrder()` in `scripts/check20/rules.js`, shared
with the phone (`encounter.js` re-exports it); it names the groups 'Enemy
Turn' and 'NPC Turn' as the companion always did. A custom token with a block
counts as the opposition, and so does a hidden token sent as a bare marker
with `foe` (see **What a player's browser is sent**), so a player's screen
groups the same way the narrator's does.

The order finds its tokens on any scene (D6) — see **Scenes → Known
consequences** — and clearing it posts the end-of-fight card (see **Counting a
rule, versus enforcing one**).

## Conditions that count down

Built 2026-10-15 (G4). Written, parsed and tested, not observed.

A condition added from a token card can be given a number of rounds. The
picker has one more line under its search: *For [ ] rounds*, and a tick box,
*then take it off*. Blank is what it always did: the condition stays until
somebody takes it off.

A number is counted down by the order. Every new round — Next wrapping to the
top, or a phone ending the last turn so that the room's round goes up — takes
one off every condition with a duration, on every character and every token on
every page. A phone that wraps two rounds at once counts two. When one runs
out, the chat says so.

**Running out is a reminder by default.** Three rounds is a number, and a
number can be counted; whether the poison has really worn off, or the fire
caught, is a judgement, and the narrator is the one making it. So unless *then
take it off* was ticked when it was set, the pip stays where it is and the
chat line says it is still on. Ticked, the count decides, because the narrator
said so in advance. Either way the narrator can clear early or set it again.

The shape is backwards compatible. `conditions` stays an array of names on a
character and on a token, because the phone, the pips, the condition looks,
Press On and the disadvantage table all read it and none of them needs to
know about rounds. Beside it are two maps keyed by name:

```
condRounds  { Bleeding: 3 }      rounds left
condClears  { Bleeding: true }   take it off when it runs out
```

A holder with neither is one saved before this existed. A name in the maps but
not in `conditions` was taken off by hand, and is dropped the next time
anything looks; `toggleCondition()` drops it straight away. The pip shows the
rounds left after the name, and its tooltip says what happens when they run
out. Both maps ride in the shared character shape, so a trip through the phone
keeps them.

The picker remembers its rounds and its tick across cards for the session, so
handing three rounds of Slowed to a mob is the same two clicks each time. It
is not saved.

Only the narrator's table counts. A player's board is the narrator's,
published, so a player counting as well would take two off every round. The
token cards' picker (character, monster and stat cards) is the only place a
duration can be set so far.

## Rolling

Every roll goes through `askRoll()` in `rolltray.js` before it reaches
`rollCheck()`, and what it asks is `trayModel()` in `scripts/check20/tray.js`,
shared with the phone's tray (see **One card, one tray**). The tray carries the
four things a roll used to have no way to say:

- **Which check it rolls, and why.** A weapon usually lists several — 104 of
  the 116 in `weapons.json` do, typically "Agility, Luck, Observation" — and
  the code used to take the first silently. The tray shows the weapon's own
  list, says where it came from, and lets any of the ten be chosen over it.
  The modifier, the label and anything forcing Disadvantage all follow the
  choice. Same for spells: it says whether you are casting on Spirit by default
  or on something the class set, and points at where that is set.
- **A temporary modifier.** The sheet's number is shown, and you type whatever
  else applies — a buff, a tweaked weapon, a narrator's call.
- **Advantage, asked every time.** It used to be set only by a condition. A
  condition that forces Disadvantage still does, and the tray names it, but the
  narrator can overrule it, because they always could at a real table. The
  table of which conditions force it is `CONDITION_DISADVANTAGE` in
  `scripts/check20/tray.js` (`conditions.js` re-exports it); the phone's own
  copy, which lacked Exhausted, is gone.
- **Damage, editable.** It rides along with the attack instead of waiting for a
  second button, so a buffed weapon rolls what it actually does.
- **The spell or feature's own text**, which now reaches the table with the
  roll rather than staying on the sheet. `note` on the message, rendered by
  `checkCard`.

`Enter` rolls, `Escape` cancels. Settings has **Ask before rolling**; turned
off, a click rolls straight away as it used to.

### Where a spell's damage is

Three places, and `damageFormulas()` in `formulas.js` reads all three, best
first:

| | of 187 effects | |
|---|---|---|
| the effect's own `damage` field | 12 | the authored answer, trusted first |
| dice marked up as `[[2d6]]` | 28 | what the website marks for its roll buttons |
| dice written into the prose | 22 more | *"takes 3d6 acid damage"*, marked up nowhere |

Reading only the first two covered **31 of 187**. Reading all three covers
**52**. The 21 that were missing cast with no damage at all — Corrosive,
Fallout, Frostbind, every tier of Gravity and Ignition.

The prose reader is a regex over English, which is a guess: *"make a 1d6
check"* reads the same as *"takes 1d6 damage"*. It prefers dice followed
closely by a damage or healing word, which is right most of the time. **That is
only acceptable because the roll tray shows the formula in an editable field
before anything is rolled** — a wrong guess is visible and one keystroke from
being fixed, where a silent omission is neither. Do not use this reader
anywhere the result is not shown before it is used.

All three readers strip whitespace so they return the same shape; without
that, `2d6 + 3` and `2d6+3` survive the dedupe as two separate offers.

### Do not offer one of ten and call it a choice

The character token card used to have a single **Agility** button. Agility was
there because something had to be, and a card that offers one of ten checks
tells the player the other nine do not exist — the same mistake as the weapon's
first listed check, in a different costume.

It now offers what the character actually has: their weapons by name, **Check**
for any of the ten through the tray, and jumps into **Spells** and **Kit**
rather than dropping everyone on Checks to go and find it.

**Which weapons is the player's call.** `cardActions()` takes anything starred
in the Gear panel, and falls back to the first few in the carried order when
nothing is starred — so the card is useful before anyone configures it and
exactly theirs once they have. The carried order is draggable and saved, so
dragging a weapon to the top of Gear puts it first on the card too.

`attackWith()` lives in `gear.js` and both the Gear panel and the token card
call it, so a weapon's check list and the reasoning behind it exist once.

### Do not decide for the player

The tray exists partly as an answer to a habit worth naming: the app kept
picking for people and not saying so. A weapon's first listed check became
*the* check. Spirit became *the* casting check. Neither was visible, so nobody
could learn the rule or disagree with it.

The pattern to follow: **show the default, say where it came from, allow the
override.** A player who sees "Lantern Mace can be used with Agility, Luck,
Observation" learns something about their weapon. A player whose roll simply
said "(Agility)" learns nothing, and is wrong about their own character.

The same rule covers anything the app would otherwise refuse. A Cast button
greyed out for want of Mana teaches nobody anything — it reads as a broken
app, because a disabled control is indistinguishable from one that does not
work. So the button stays live, the row says `3 MN · you have 1`, and clicking
opens the tray with the reason in red and the action renamed **Cast anyway**.
The narrator can allow it, because a narrator at a real table always could;
Mana is clamped at zero rather than going negative, since allowing an overcast
is allowing the spell, not inventing a debt.

**Never disable a control without saying why beside it.** If the reason cannot
be shown, the control should not be disabled.

## Known data issues

In the website's shared data, so they show there too. Left untouched here,
since `data/` is read-only to this app:

- Skeleton and Ice Elemental are written 6/6 at PL 6 in `monsterbook.json`
  (see **Known weak points**).
- *Fixed 2026-10-14:* `data/class-new.json` had 7 garbled characters, `Ã-`
  where `×` was meant, in the Merchant "Investment" steps; they read × again.
- Game text marks dice as `[[2d6]]` for the website's roll buttons.
  `detemplate()` in `dom.js` shows them as plain text on the sheet.
- Monster text is written against the creature's power level: "[[5 * PL]]
  armor". `resolvePL()` in `monsters.js` works those out per monster, leaving
  dice rollable — "[[1d6 + PL]]" at PL 3 becomes "1d6 + 3". It evaluates the
  arithmetic itself rather than using `eval`, and leaves anything it cannot
  read ("[[equal to foo]]") as written.
- `spells.json`: **Summon Dragon** has a Whisper effect with an empty `effect`
  string, so it casts with no text. It is the only one.
- Monster environments are inconsistently cased and spaced in the data
  ("Void" and "void", "Fey" and "fey"), so the filter matches case-insensitively
  and shows one entry per environment.

## What a step grants

Every path or talent step past the first buys **+1 to a check (cap 15), +1 Mana,
or +1 Class Resource**. The choice is kept against the step that bought it:

```
progression.gains['Steadfast:3'] = { type: 'check', key: 'agi' }
```

**Kept, not applied.** `checkTotal`, `manaMax` and `reconcile` derive the
totals from the grants that are currently held, so giving a step back removes
its grant with no record of what to undo. A grant written against a step that
is not held counts for nothing, and step 0 never grants at all.

`unassignedSteps()` finds steps bought without a choice, and the Progression
panel offers to walk them one modal at a time.

**The class resource is the awkward one.** There is no structured resource in
`class-new.json` — it is prose across most entries, and `res.classRes.label` is
free text the narrator fills in. So the option is offered only when the
character actually has one, and points at the Health cog otherwise, rather than
granting a point to a resource that does not exist.

`classRes.max` is `baseMax + grants`, with `baseMax` captured once. Without
that split, every `reconcile()` would add the grants to the previous total and
the resource would climb on its own — which it briefly did. There is a test.

Since G0.2 these are shared rules (D12): the counters live in
`scripts/check20/rules.js`, and the phone offers the same choice. The phone
counts only bought steps, so its keys are translated with `indexFromPhone()`
before a grant is stored — grants are always in the table's `'Entry:i'` shape.

## Check20 rules baked in

- A check is d20 + modifier. **Advantage** rolls d20+4 alongside a plain d20 and
  takes the higher; **Disadvantage** rolls d20-4 and takes the lower.
- Wounds max = Agility + Strength + Survival + bonus (floored at 1), matching
  `active-sheet.js`. The glossary entry still says Agility + Strength; treat the
  glossary as stale on this point. A Tank's +10 goes in the bonus.
- Mana max = floor(Spirit / 2) + **the class's pool, read from its text**
  (and the spellcasting check, where the class says "Mana equal to your
  spellcasting check") + bonus + step grants, unless `res.mana.flat` is set,
  which replaces the first three outright. **An empty flat is not zero** — it
  means work it out — so the field stores `null`, and an explicit 0 really is
  0. Whether the class pool should *replace* Spirit's share rather than add to
  it is a ruling still owed (ROADMAP.md); it is one line in `manaFrom()`.
- Spells cast on **the check the class names** ("Intellect is your
  Spellcasting check"), else Spirit, unless `castingCheck` is set on the
  character under the cog on Health. This was once hardcoded to `spi` in
  `spells.js` with a comment saying "unless a path says otherwise", which
  nothing implemented.
- Movement = 30 ft + 5 per 2 Agility. Low light = 30 ft + 5 per 2 Observation.
- One grid cell is 5 ft.
- Chat: `/c +3 adv` for a check, `/r 2d6+3` for raw dice.
- **Press On** heals by the roll + the Survival total (at least 0) and repairs
  by the roll + the Crafting total (at least 1), totals with grants and the cap
  — `pressOnGains()`. It also clears the short (`press`) conditions.
- **A Long Rest** clears what a rest ends, by `CONDITION_CLEARED_BY` read off
  `data/conditions.json` — `conditionsCleared()` — and takes Injured off,
  since wounds are full and healing ends Injured. It leaves Broken. Both apps
  use the same table since the review fixes; the phone used to wipe
  everything, and Gaslight used to leave a fully rested character Injured.
- **Recover Mana** rolls the casting check and gives back that much Mana, up
  to the maximum — `recoverManaTo()`. A roll below zero recovers nothing. It is
  offered to a character whose class names a casting check or who has one set
  by hand (`castingSource(ch).how !== 'default'`), not to one with only
  Spirit's Mana.
- A creature's wounds are PL², `woundsFromPL()`, shared by the minions and the
  narrator page; a PL 0 monster has 1 wound, not 0.

## Three things the phone had

Built 2026-10-14 (G0.4). Written, parsed and tested, not observed.

The comparison in ROADMAP.md found three things the companion did that the
table did not. They are ported, matching the phone's behaviour, with two
deliberate differences.

**Recover Mana.** The phone's ⟳ beside its Mana pill: roll the spellcasting
check, recover that much Mana, never past the maximum, and say how much on the
roll card. At the table it is a **Recover** button in the Mana tile's label on
Health and on the Mana line in Spells, and it rolls through the tray, so it
takes Advantage and a temporary modifier like every other roll. The check
offered is the one the character casts on, shown and swappable, with the
reason beside it. The card drops the success line — the total is an amount,
not a pass or fail — and carries `Recovered 3 Mana — now 5/8` in its place. It
stays live when Mana is full, and the card says "Mana already at maximum";
greyed out it would read as broken. Where it differs from the phone, on
purpose: a roll below zero recovers nothing (the phone's `min(max, current +
roll)` would have drained Mana, and since the review fixes the phone agrees),
and the cap is the derived maximum, not a stored `res.mana.max` an old save may
have left stale. `rollCheck()` gained one option for this, `noteFor(total)`: a
note that depends on the dice, which only exist once they have landed.

**Custom resources.** `res.custom = [{ id, label, current, max }]` is the
phone's shape. `fromActiveSheet()` had imported it from the start, and nothing
showed it. Now each one is a tile under the four fixed ones on Health, the same
tile as Mana, with − and + that step by one and stay between zero and the
maximum, and a typed value held to the same bounds. The Health cog gains
**Your own resources**: add one (it starts full, as on the phone; no name adds
nothing, and says so), and rename it or change its maximum in place — which the
phone cannot do. A lower maximum pulls the current value down; a higher one is
not a refill. **Long Rest leaves them alone**, because the phone's does: what
refills Rage or a wand's charges is the class's rule, not the rest's, and the
app does not know it. If it should, it wants a per-resource "refills on a long
rest" flag in both apps, not a guess. The Health cog now stays open across
edits (`cogOpen` in `sheet.js`).

**The phone's Ref lists, in Rules.** The sidebar's Rules tab was the glossary
alone. It now has four sub-tabs — **Glossary**, **Damage**, **Conditions**,
**Actions** — under the one search box, read from the same places the phone
reads them: `data/damage.json`, `data/conditions.json`, and `REF_ACTIONS` in
the companion's `scripts/chat-cards.js`, which the table already loads, so the
list is the phone's own constant, not a copy. If it did not load, the
glossary's action entries stand in, and the tab says so.

- A damage table's **Roll** posts through the same `rollDamageTable()` an
  attack card uses; an action's **Send** posts it as a note. Both go out as
  whoever the chat box is speaking as.
- Conditions here are reference only; putting one on a character is still the
  character's Checks or Rules panel.
- **One search for all four.** Each list filters on its own fields, word by
  word, so "fire burn" finds the Fire table's Burning row. While there is a
  search, each tab shows how many it matched, and a search opens every table
  it matched. The glossary's type filter goes away on the other three tabs.

The character rail's **Rules** section (it was Reference) is unchanged: the
per-character version, with Apply on a condition and tables rolled in that
character's name. Its Actions tab still lists the glossary's action entries
rather than the phone's, so the rail and the sidebar list actions differently;
folding the two into one is left.
