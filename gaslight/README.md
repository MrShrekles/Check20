# Gaslight Table

A Check20 virtual tabletop. Canvas map with room-based lighting, layers, tokens, drawing tools, dice, a party roster and the Check20 glossary.

## Picking this up in a new session

Read this first, then [ROADMAP.md](ROADMAP.md), **Known weak points**
([docs/status.md](docs/status.md)) and **Testing** ([docs/testing.md](docs/testing.md)).
The build notes for each roadmap task — what moved where, the
calls made, every hand check and what was left undone — are in
[docs/notes/](docs/notes/), one file per task or pair of tasks; this README
and the subsystem files under [docs/](docs/) (see **Where the rest went**)
carry their prose, and the notes stay as the detailed record. Three things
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
                    keys.mjs, which prints the hotkey list into docs/interface.md
docs/               the prose per subsystem, see Where the rest went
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
| `tokennote.js` | a note on a token: what leaves the narrator's machine (`shareableItems()`, which also keeps hidden layers off the board), the plate's line-breaking, the card's box, and a player's own note on their token (B14b); who may read a note is `../scripts/check20/tokennotes.js`, re-exported here |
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
| `order.js` | the order's bookkeeping with no screen: a combatant's token on any scene and what a fight came to; conditions counted by the round are `../scripts/check20/durations.js` (S1), re-exported here |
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
| `rolltray.js` | `askRoll()`: the table's panel for the shared tray model in `../scripts/check20/tray.js`; its Target row hands the pick to `targeting.js` (B12) |
| `glossary.js` | the glossary, hover terms, loads `data/glossary.json` |
| `rulespane.js` | the sidebar's Rules tab, the table's one Rules: the shared Rules section (`../scripts/check20/sheet/sections/rules.js`, S10) |
| `rulesref.js` | what the Rules tab's search finds in the damage tables, conditions and actions — no DOM |
| `tables.js` | damage tables from `data/damage.json`, and rolling one into chat |
| `reference.js` | only `rollEffect` now: the rail's Rules section is gone and the table's one Rules is the sidebar's (S10) |
| `chat.js` | chat log, `rollCheck` / `rollDice` (which post the shared `rollMessage` / `diceMessage`), speaker list |
| `character.js` | the character model, `reconcile`, migration through the shared shape, `loadInto`, gear, the import from the phone, feature edits; re-exports the shared rules from `../scripts/check20/` |
| `charsync.js` | a signed-in player's cloud character: finding it, loading and following it, patching vitals back, and writing the room summary |
| `conditions.js` | conditions data, rounds on the picker, and the check-to-Disadvantage table (re-exported from the shared tray) |
| `resources.js` | re-exports `../scripts/check20/resources.js` (S7): Recover Mana's arithmetic and a character's own resources (`res.custom`) |
| `sheet.js` | the character rail and its panels, and the Checks panel |
| `recovery.js` | Press On, Long Rest and the day they sit in, on the shared rules |
| `features.js` | species, class, path and talent, and where the shared rules find the class text (`setClassSources`); the panel is the shared Features section (`../scripts/check20/sheet/sections/features.js`, S8) |
| `gear.js` | the Gear panel's names, kept for importers: Equipped and Pack, Hands, the editor, Give and the catalogue are the shared Inventory section (`../scripts/check20/sheet/sections/inventory.js`, S5), on the rules in `../scripts/check20/inventory.js` (B11b) |
| `reorder.js` | dragging rows into a different order, re-exported from `../scripts/check20/sheet/reorder.js` (S4) |
| `spells.js` | the Spells panel's names: the panel is the shared Spells section (`../scripts/check20/sheet/sections/spells.js`, S9) |
| `progression.js` | the Progression panel's names: XP, the steps, their grants and Custom Gains are the shared Progression section (`../scripts/check20/sheet/sections/progression.js`, S9) |
| `stepgain.js` | what a step grants, re-exported from `../scripts/check20/steps.js` (S9); the modal is gone, the grant is asked under the step |
| `bio.js` | the Bio panel's names: the panel is the shared Bio section (`../scripts/check20/sheet/sections/bio.js`, S6) |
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
| `placement.js` | where a token lands when it is placed from a panel (at the arrival spot when one is set, B3), and the one-body-each rule |
| `party.js` | what the party owns between them: loyalty, minions, awarding XP, and resting everyone (`restParty()`) |
| `loot.js` | the party's pile and purse, on the room's own collection — the one the companion reads |
| `giftcard.js` | somebody sent you something: the popup that asks before it lands |
| `statlists.js` | a stat block's attacks, features and attributes, and the editor both the token card and the minion book use |
| `drawing.js` | the draw tools' maths: how strongly a shape fills, where an arrowhead's corners are, what is inside a polygon |
| `rowcard.js` | one row, wherever a character's things are listed, re-exported from `../scripts/check20/sheet/rowcard.js` (S4) |
| `reactions.js` | chat reactions, the emoji-only rule, and the animation broadcast |
| `quota.js` | what the room is costing, counted rather than guessed |
| `minions.js` | the party's own creatures: the list in the Party tab, and the stat blocks that pull off it |
| `tokenedit.js` | how a thing looks on the map, edited in one place |
| `partypanel.js` | the group half of the Party tab |
| `tokenstats.js` | a custom token's stat block: the PL budget, its lists, and copying one out of the book |
| `data.js` | cached loader for the shared `data/*.json` |
| `journalshare.js` | the journal's room copy, as plain functions: what goes up, what comes down, the narrator's write plan and the player rule's mirror; who may read an entry is `../scripts/check20/journalvis.js` (B6) and the room document's shape `../scripts/check20/journalroom.js` (B7), both re-exported here. No DOM |
| `journalsync.js` | the party's journal entries in the room: the listener, the narrator's publish, players' notes, and the thread under an entry (B7) |
| `journal.js`, `initiative.js`, `tabs.js`, `sidebar.js` | sidebar panes and resize |
| `persistence.js` | save/load JSON, v1 migration |
| `autosave.js` | the working table in localStorage, and the tick that publishes the board, the journal and a player's character |
| `main.js` | boot |
| `landing.js` | the lobby page |
| `rooms.js` | create, list, edit and join rooms over the website's Firebase |
| `session.js` | how the table was opened: offline, narrator or player |

Added since the table was last ordered, so not placed by import order:

| Module | Holds |
|---|---|
| `arrival.js` | where a player may stand: walls between cells, what is reachable, the arrival spot's cells and a player's move (B3). No DOM |
| `arrivalspot.js` | the narrator's arrival spot controls, the "Place your tokens" call, and the player's banner and click (B3) |
| `charchip.js` | the active character chip in the stage's corner: name, condition pips, the stance held and Drop token (B1, B11) |
| `charpick.js` | "Your account" in Bio: which of the player's cloud characters this table plays (S2) |
| `mood.js` | the table mood: the narrator's and a scene's, worn by the table and published to the room (S13) |
| `npcs.js` | Loyalty & NPCs, re-exported from `../scripts/check20/loyalty.js` (S6) |
| `othergains.js` | Other Gains: anything picked up in play that is not a step, an item or a check point (S8) |
| `quickbar.js` | the quick bar along the stage's bottom: the Sheet button and the player's pins (S11) |
| `sheethost.js` | the table as a sheet host for the shared sections (`../scripts/check20/sheet/host.js`, S5) |
| `sheetwin.js` | the narrator's window onto one player's sheet, from View sheet (`rooms/{CODE}/sheets/{uid}`) |
| `targeting.js` | picking a token on the map for an attack or a spell, and how far it is (B12) |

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
| `accent.js` | a character's colour pair |
| `charmerge.js` | live two-way character sync: the per-field merge (S2) |
| `durations.js` | conditions with a duration, counted by the table and shown by the Companion (S1) |
| `featurelist.js` | the features a character's class and species give, as cards |
| `identity.js` | choosing a class, a path, a talent or a species, and grouping their features (S8) |
| `inventory.js` | the inventory as rules: equipped and pack, hands, stacking (B11b) |
| `invite.js` | room codes and the invite link |
| `journalvis.js` | who may read a journal entry (B6) |
| `journalroom.js` | the room's copy of the journal: its shape, the offline copy, the Narrator's kept deletions and the room access (B7) |
| `journalthread.js` | the short discussion under a shared journal entry (B7) |
| `loyalty.js` | the loyalty scale, its bands, and a character's own contacts (S6) |
| `mood.js` | the table mood's colour schemes (S13) |
| `narratorset.js` | the Narrator changing a Companion player's wounds and armor from the map (S6b) |
| `othergains.js` | Other Gains, the pure part (S8) |
| `pins.js` | the quick bar's pins, the pure part (S11) |
| `recovery.js` | Press On and the Long Rest, as rules (S7) |
| `resources.js` | Recover Mana's arithmetic and a character's own resources (S7) |
| `rulesref.js` | the Rules reference as one data model, and `tableRoll`, the damage-table roll both apps post (S10) |
| `sheetview.js` | the read-only copy of a sheet the Narrator looks at |
| `stances.js` | stances: taking, leaving, the cap, dropped as the holder's turn starts (B11) |
| `steps.js` | experience and the steps it buys (S9) |
| `tokennotes.js` | who may read a token's notes, and a player's own note (B14b) |
| `sheet/` | the shared sheet: the host contract (`host.js`), mounting, the sections both apps draw (`sections/`), the paper sheet and the quick bar. These touch the DOM |
| `bridge.js` | `window.Check20 = {…all of the above}`, then `check20-ready` on `document`, for classic scripts |

`window.gaslight` exposes `{ state, ui, computed, draw, computeLight, requestDraw }`
for poking at a live table from the devtools console.

## Where the rest went

The prose that was here is split by subsystem under [docs/](docs/) (batch 17,
G6.3). Each section kept its heading, so a name in bold elsewhere, such as
**One look**, is found here.

| File | Sections |
|---|---|
| [docs/map.md](docs/map.md) | How the lighting works; Moving things on the map; Undo; The draw tools; Maps; A scene's own scale; Sharing a map; Layers; Rendering notes; The ruler |
| [docs/isometric.md](docs/isometric.md) | An isometric token is a circle with a shadow; Isometric cells; Off the ground |
| [docs/scenes.md](docs/scenes.md) | Scenes |
| [docs/tokens.md](docs/tokens.md) | A token that is nobody's; Putting somebody on the map; What a condition looks like on the token |
| [docs/party.md](docs/party.md) | The party, as a group; The party, and who is in the room |
| [docs/rooms-and-sync.md](docs/rooms-and-sync.md) | One name for a table; Joining by link; How many people can be in a room; Losing a table, and not; Saving; Next: a shared room, without a bill; The lobby; Firebase rooms; A player's table changes go home |
| [docs/chat-and-rolls.md](docs/chat-and-rolls.md) | Reactions, and borrowing the companion's flavour; The chat is the companion's, not this app's; Rolls; Rolling |
| [docs/encounter.md](docs/encounter.md) | The order, and who is in it; Conditions that count down |
| [docs/sheet.md](docs/sheet.md) | Counting a rule, versus enforcing one; The sheet; One character; What a step grants; Three things the phone had |
| [docs/companion-bridge.md](docs/companion-bridge.md) | One row, two apps; One rule set; One card, one tray; Check20 rules baked in |
| [docs/interface.md](docs/interface.md) | Text size; One look; Windows, and the two rivers; The tool rail; Hotkeys |
| [docs/journal.md](docs/journal.md) | The journal |
| [docs/testing.md](docs/testing.md) | Testing (What `npm run check` catches, What runs without a browser, Worth checking by hand, Known to be missing rather than broken, Recently added) |
| [docs/status.md](docs/status.md) | Roadmap; The two open questions, answered; Known weak points; Known data issues |
