# Gaslight Roadmap

> **2026-11-09: open work now lives in the root [ROADMAP.md](../ROADMAP.md).** This file is kept
> as the dated record of G0 to G4, the decisions taken, and the full text of the open rulings.
> Do not add new tasks here.

Written 2026-10-14, replacing the roadmap that lived in the README (phases
renumbered 2026-09-22, last touched 2026-09-27). That one was written before
the table went live, and most of what it listed as "next" or "waiting on
Firebase" has since been built. This file is now the only roadmap; the README
explains how things work and why, and points here for what is left.

**Updated 2026-10-19**, after the G0–G4 work landed between 2026-10-14 and
2026-10-19. Every task's build notes — what moved where, the calls made, the
hand checks and what was left undone — are in [docs/notes/](docs/notes/), and
their prose is folded into the README. **None of it has been seen in a
browser**: it is written, parsed, linked and tested in Node, and the README's
**Worth checking by hand** lists what still needs eyes, one dated group per
feature.

Five parts: **Where it stands**, what is true today, including how far the
table had drifted from the companion and what closed it. **Decisions**, the
ones taken and the ones still owed. **Phases**, ordered work with ids, so a
session can start with "do G3.2". **What remains**, every task's leftovers in
one place. **Open rulings**, the questions that are the narrator's to answer.
Then the suggested order.

`npm run verify` passes as of 2026-10-19: 104 modules parse and link, and 14
test files run 5,418 assertions (logic 4,202).

---

## 1. Where it stands

### The G tasks at a glance

| Task | Status | Landed |
|---|---|---|
| G0.1 The room speaks one protocol | **Done** (Report with G0.6, the summary with G2.2) | 2026-10-14 |
| G0.2 One rule set | **Done** | 2026-10-15 |
| G0.3 One character shape | **Done** | 2026-10-16 |
| G0.4 What the companion has and the table does not | **Done** | 2026-10-14 |
| G0.5 One look and one set of words | **Done**, bar folding the three Rules into one | 2026-10-15 |
| G0.6 One way to roll, one way to draw a card | **Done** | 2026-10-16, merged 2026-10-19 |
| G1.1 Hidden layers stop answering the pointer | **Done** | 2026-10-14 |
| G1.2 Align to grid | **Done** (and the isometric lines moved onto the cells) | 2026-10-15 |
| G1.3 Undo | **Done** | 2026-10-15 |
| G1.4 Select reaches every layer | **Done** | 2026-10-16 |
| G1.5 Images are items | **Done** | 2026-10-16 |
| G2.1 Journal visibility, then sync | **Done**; the rules block is written, not exercised | 2026-10-14 |
| G2.2 A player's table changes write back | **Done** | 2026-10-16 |
| G2.3 The order across scenes | **Done** | 2026-10-15 |
| G2.4 Pre-load the next scene | **Done** | 2026-10-15 |
| G2.7 Live checklist | Open — the user's | |
| G3.1 A note on a token | **Done** | 2026-10-14 |
| G3.2 Targeting | **Not started** | |
| G3.3 Token art | Blocked on **D9** | |
| G3.4 Condition animations | **Done**, without Burning (not a condition) | 2026-10-14 |
| G3.5 Token settings | Parked until G5 | |
| G3.6 The ruler measures height | **Done** | 2026-10-14 |
| G3.7 Confirm the Style dead end is gone | **Fixed from the code**; one click to confirm | 2026-10-14 |
| G4 Durations, rest the party, end-of-fight summary | **Done** | 2026-10-15 |
| G4 Handout popup | Done as part of G0.1 (Show everyone) | 2026-10-14 |
| G4 Player-to-player trade | Not started (**D10**) | |
| Review fixes (17 findings across the table, phone, narrator page and shared rules) | **Done** but one, which needs a ruling | 2026-10-16 to 2026-10-19 |
| G5 Lighting and vision | Blocked on **D4** | |
| G6 Housekeeping | Open, any time | |

### What the old roadmap had open, and what happened to it

| Old item | Now |
|---|---|
| Phase 5 — combat loop, rests, ending a turn | Done. "The rest of the day-to-day actions" — **G4**: durations, resting the party and the end-of-fight card done 2026-10-15 |
| Phase 6 — health rings, marks, pips, plain-token card, ruler | Done |
| Phase 6 — condition animations, token settings, targeting, token notes, token art | Notes and condition looks done 2026-10-14 (G3.1, G3.4); targeting (G3.2), token settings (G3.5) and token art (G3.3) not started |
| Phase 6.5 — scenes, windows, tool rail | Done. "An image per scene" done as battlemaps, then several per scene (G1.5) |
| Phase 6b — several maps / pages | Done (scenes), and several maps on one page (G1.5, 2026-10-16) |
| Phase 6b — layer behaviour: hidden layers still clickable | Done 2026-10-14 (G1.1); `pickStack` keeps it so |
| Phase 6b — map art, hosting a local image to everyone | Done: IndexedDB locally, sliced into Firestore in a room |
| Phase 7 — map syncing, lobby, rooms, joining | Done: board, moves, maps, chat, loot, gifts, presence, invite links |
| Phase 7 — a player's sheet writing back | Done 2026-10-16 (G2.2) |
| Shared room plan, steps 1–3 (player cache, scene sync, chunked maps) | Done |
| Shared room plan, step 4 — pre-load the next scene | Done 2026-10-15 (G2.4) |
| Shared room plan, step 5 — WebRTC | Deferred, correctly. Only when the 1GiB runs out |
| Backlog — step grants, token hover, wounded glow, turn marker | Done; step grants are shared rules since G0.2 |
| Backlog — progression grouping | Done (Next / Taken / Locked) |
| Backlog — chat reactions | Done, ported from the companion; Report added 2026-10-19 |
| Backlog — drop shadow and flying | Done (drop line, `+`/`−` on the cards); the ruler counts height (G3.6) |
| Backlog — layer typing | Done at creation; selection reaches every layer (G1.4) |
| Backlog — undo | Done 2026-10-15 (G1.3) |
| Backlog — condition animations | Done 2026-10-14 (G3.4) |
| Backlog — room levels and transitions | **Not started** — **G5.3** |
| Backlog — minor dynamic lighting | **Not started**, blocked on rules — **G5** |
| Waiting on Firebase — gifts, party gold, handouts in chat | Done (`loot.js`, `giftcard.js`, `chatsync.js`) |
| Waiting on Firebase — players trading | Partly: Give from the pile works; player-to-player direct is not built (**G4**, **D10**) |
| Waiting on Firebase — journal shared with the party | Done 2026-10-14 (G2.1) |
| Open question — layers are in the way | Decided **D1 = B**; built as G1.4 |
| Open question — more than one image | Decided **D2**, image as item; built as G1.5 |
| Open question — map tools on the left | Done: the Map window |
| Open question — grid align | Done 2026-10-15 (G1.2) |

### What landed since 2026-09-27 that the old roadmap never listed

Live sync and its fixes; sliced maps; the companion's chat, loot and gifts;
presence; isometric cells with rooms, walls and doors; token flight; hotkeys
from one table; journal folders that nest, and journal search; the plain token's
stat block; placing anyone from the roster; the party tab (loot, purse, loyalty,
XP award, minions, notes); draw tools; reactions; join by link; the quota meter;
the shared row card for gear, features and spells; one name for a table; Press On
counting rather than deciding. And from G0–G4: the shared core in
`scripts/check20/` (rules, detection, character shape, card, tray), one palette
in `styles/tokens.css`, the isometric grid's lines moved onto the cells' edges,
and the cross-reference review's fixes.

### Weak points still open

From the README's **Known weak points**, rechecked 2026-10-19. Gone since the
first list: hidden layers answering the pointer (G1.1), players reading the
narrator's journal (G2.1), the order blanking on another scene and the rename
loop seeing one scene (G2.3), the phone's plain 2d20 (G0.2), the `Ã` lines in
`class-new.json` (fixed 2026-10-14).

- **A visible token's `hpMax`, `taken` and stat block are in the board
  document**, so a player can read any visible monster's health in devtools.
  Needs a ruling (see **Open rulings**).
- `state.chat` has no in-memory ceiling. The save is capped and the log paints
  150; the policy for the file itself is undecided (**D7**).
- The room's Firestore rules, including the new `journal` block, are written and
  not exercised; the catch-all still allows any signed-in read and write until
  Stage 2.
- A player's table changes are last-writer-wins on device clocks; only vitals go
  back; the lobby may write a stale `charId`.
- narrator.html holds off the encounter for 15 minutes after Gaslight's last
  change to the order — a time window, not a handshake.
- Data, shared with the website and fixable in the Forge rather than here:
  Skeleton and Ice Elemental break the PL budget (6/6 at PL 6); Summon Dragon's
  Whisper effect is empty.

### The companion, compared

Read 2026-10-14. The companion was a 5,300-line classic script
(`scripts/active-sheet.js`, no modules), largely unchanged since 2026-08-26.
Gaslight's sheet started as a port of it and had since moved on. What was left
fell into four kinds; **all four are now closed** by G0, except where a row says
otherwise.

**1. The room: things that broke when the two met.** All closed by G0.1
(2026-10-14), Report by G0.6 (2026-10-19) and the summary by G2.2 (2026-10-16).

| | What happened | Now |
|---|---|---|
| **Turn order** | A player on a phone in a Gaslight fight saw no order, could not end their turn, and had an empty target list | Gaslight writes `encounter[]`, `encounterRound`, `encounterTurnIndex`, and reads a player's turn advance back; `encounterOwner` keeps narrator.html from overwriting it |
| **Chat moderation** | Gaslight's sends skipped automod, the rate limit and the ban check, and its log had no Report | Both: the companion's gate is called, and the narrator has the companion's Report |
| **Polls** | Plain text at the table | Rendered and votable; `/poll` asks one |
| **Handouts** | A handout sent from the table never reached the phone's list | It goes to `handouts/`, Show everyone pops it up, and taking the entry back withdraws it |
| **Cast** | Empty under Gaslight | `characters[]` from the party's minions, with wounds read across every scene |
| **Targets** | Not shown on a card | Shown |
| **Gifts** | The phone applied them at once | The phone asks, as the table does |
| **A table player's summary** | Written once, on join | Written by every app through `playerSummary()`, and by the table when vitals change |

**2. The rules: the same character got different numbers.** Closed by G0.2
(2026-10-15), G0.4 (2026-10-14) and the review fixes (2026-10-16).

| | Companion | Gaslight | Now |
|---|---|---|---|
| Advantage | plain 2d20 | d20+4 vs d20 | Shared `checkRoll`, Gaslight's rule |
| Mana max | read from class text | Spirit/2, or typed | Shared: detected, shown with its source, override kept (D13). Whether class Mana *replaces* Spirit/2 is an open ruling |
| Spellcasting check | read from class text | Spirit unless typed | Shared: detected, shown, override kept (D13) |
| Step grants, check cap of 15 | not there | there | Rules (D12); the phone asks too |
| Recover Mana roll | there | not there | Both, one rule (`recoverManaTo`) |
| Custom resources | there | imported, never shown | Shown and editable at the table |
| Feature edits | `{ desc, hideRoll }` by name | per field by key | One shape, one key (G0.3) |
| Press On, Long Rest | phone healed without Survival and wiped every condition | table left a rested character Injured | One rule each (`pressOnGains`, `conditionsCleared`) |
| Wounds, movement, low light, damage through armor | same | same | Shared |
| Loyalty bands | the bands | copied from the phone | Still two copies of the same table; not yet moved |

**3. The character: two shapes, one direction.** Closed by G0.3 and G2.2
(2026-10-16): one shape (`scripts/check20/shape.js`), both apps save and load
it, the cloud document holds it, and the table patches a signed-in player's
vitals back onto it.

**4. The look and the words.** Closed by G0.5 (2026-10-15): one palette in
`styles/tokens.css`, the light theme and text size on the phone, the
character's accent pair at the table, two named corners, and the words Party,
Rules and Journal in both apps. Left: the table still has two places called
Rules (rail and sidebar) and the phone a third; the website does not load the
tokens yet; the phone does not load Playfair Display.

---

## 2. Decisions

### Taken

| | Decision | Taken | What it unblocked |
|---|---|---|---|
| **D1** | Layers: **option B** — keep layers for z-order, visibility and narrator-only; Select reaches every visible unlocked layer by precedence (handles → tokens → drawings → map art); a second click on the same spot or Alt-click reaches what is underneath; a player still grabs only their own token | 2026-10-16 | G1.4 |
| **D2** | An image is an item: `kind: 'image'` on a layer; the scene's `image` field is migrated to the bottom image on the first map layer, not kept | 2026-10-16 | G1.5 |
| **D3** | Narrator-only stays **per layer** | 2026-10-16 | G1.5 |
| **D5** | A player's table changes go to **the cloud character**, in the one shape, with `players/{uid}` as the summary the room reads | 2026-10-16 | G0.3, G2.2 |
| **D6** | The order stays table-wide and **finds its tokens on any scene** (the middle answer), rather than one order per scene | 2026-10-15 | G2.3 |
| **D11** | **Shared core**: the rules, the character shape, the card and the tray written once in `scripts/check20/`, each app keeping its own screens and CSS. Whether the companion one day becomes Gaslight's sheet in a phone layout is left to G6.4 | 2026-10-15 | G0.2, G0.6 |
| **D12** | Step grants and the check cap of 15 are **rulebook rules**, not a table option; the phone offers the same choice and shows the same totals | 2026-10-15 | G0.2 |
| **D13** | Mana and the spellcasting check are **detected from the class text, shown with where they came from, with the typed values kept as the override** | 2026-10-15 | G0.2 |

### Still owed

**D4. Lighting, two rules questions.** Is Observation a distance in feet, a
band, or a multiplier on a base sight? Is there a dim ring beyond the bright
radius? Until these are answered, nothing in **G5** can be built honestly.
*Blocks G5 and G3.5.*

**D7. The chat log's size.** Archive past N messages to a separate key, cap
and drop, or leave it. The save is already capped; this is about a narrator
whose saved table file grows by a session's worth every week. *Blocks G6.2.*

**D8. Diagonal cost.** Check20 does not say what a diagonal step costs. 5ft
every time (simple, what the ruler does now), alternating 5/10, or true
distance. It also decides whether the ruler reads 36 ft rather than 35 for 20
across and 30 up: every distance is rounded to the cell today, and the height
maths returns 36.06.

**D9. Token art without a bill.** The README reserved `users/{uid}/tokens/` in
Cloud Storage, which needs Blaze, and free is the requirement. The same
slicing maps use would work — art is small, a 256px portrait is one document
— but then where does it live: in the room (per table) or on the account
(follows the character)? Recommendation: on the account, sliced like a map,
cached per player like a map. *Blocks G3.3.*

**D10. What "day-to-day actions" means.** Of G4's candidates, durations,
resting the party, the end-of-fight card and the handout popup are built.
Player-to-player trade is the one left; say whether it is real.

---

## 3. Phases

Ordered by what to do next, not by size. Each phase can be stopped after any
task. A task marked *(decision)* waits on the decision named. Done tasks keep
their description, so a commit message or a note that names one still finds
it.

### G0 — One experience: the table and the companion — done

The rule for all of it: **a thing is written once, in the shared folder, and
both apps import it.** A second copy is how the two drifted apart.

**G0.1 The room speaks one protocol.** *Done 2026-10-14; Report done with G0.6
on 2026-10-19 and the summary with G2.2 on 2026-10-16.*

- [x] Write `encounter[]`, `encounterRound` and `encounterTurnIndex` to the room
  document in the companion's shape whenever the order changes, and read a
  player's own turn advance back from them.
- [x] Send chat through the same automod, rate limit and ban check
  (`moderation.js`).
- [x] Add Report to the table's log — the narrator's flag on other people's
  room messages, the companion's control and write, wired by `initReports()`
  (G0.6, 2026-10-19).
- [x] Render polls and let the table vote, and `/poll` to ask one.
- [x] A handout sent from the table also goes to `rooms/{CODE}/handouts`, and the
  narrator can pop it up on every screen (`handoutPopup`).
- [x] Write the cast summary, `characters[]`, from the party's minions.
- [x] Show `target` on a roll card.
- [x] The companion asks before a gift lands.
- [x] *(Found on the way.)* The companion skipped the first handout a room
  ever popped up; fixed on both sides.
- [x] A table player's `players/{uid}` summary stays current (G2.2, 2026-10-16).
- [x] Rules: nothing new was needed.

**G0.2 One rule set** *(D12, D13)*. *Done 2026-10-15.* The pure rules moved to
`scripts/check20/` at the site root (`dice.js`, `rules.js`, `detect.js`,
`character.js`, `bridge.js`); the companion reads them as `window.Check20`.
Every duplicate in `active-sheet.js` — Advantage, check totals, the casting
check, Mana and its regexes, wounds, movement, low light, damage through
armor, healing — now calls the shared rule, and the phone asks what a step
grants. Press On, Long Rest and Recover Mana followed with the review fixes
(2026-10-16). Loyalty bands are still two copies.
Notes: [docs/notes/G0.2.md](docs/notes/G0.2.md).

**G0.3 One character shape** *(D5)*. *Done 2026-10-16.* `scripts/check20/shape.js`:
the table's shape with a `shape: 1` marker, converters for every older save,
the phone adapter, one feature key with per-field overrides (`hideRoll`
included), the room summary and the cloud document (schema 2). The companion
saves and loads it; `fromActiveSheet()` is a load.
Notes: [docs/notes/G0.3-G2.2.md](docs/notes/G0.3-G2.2.md).

**G0.4 What the companion has and the table does not.** *Done 2026-10-14.*
Recover Mana; custom resources shown and editable on Health; the damage
tables, conditions and actions from the phone's Ref panel in the sidebar's
Rules tab under one search. Notes: [docs/notes/G0.4.md](docs/notes/G0.4.md).

**G0.5 One look and one set of words.** *Done 2026-10-15, bar one Rules.*
`styles/tokens.css` with one name per colour and a light value for each; the
phone's light theme and text size, on the table's keys; the character's
accent pair on the rail; `--radius-touch` and `--radius-pointer`; contrast
fixed to 4.5:1 in both themes; a keyboard focus ring; Party, Rules and Journal
in both apps. Folding the rail's Rules, the sidebar's Rules and the phone's
Rules into one is left. Notes: [docs/notes/G0.5.md](docs/notes/G0.5.md).

**G0.6 One way to roll, one way to draw a card** *(D11)*. *Done 2026-10-16,
merged 2026-10-19.* `scripts/check20/cards.js` (`cardModel`, `renderCard`) draws
every message on both screens; `scripts/check20/tray.js` (`trayModel`,
`rollMessage`) is what both trays ask and post. The phone's three roll modals
are one tray in its roll drawer. Report at the table. Five reviewer findings
fixed (blank bubbles, dropped table types, face shapes, the narrator page's
monster roll, `undefined` fields). Notes: [docs/notes/G0.6.md](docs/notes/G0.6.md).

### G1 — The map stops getting in the way — done

**G1.1 Hidden layers stop answering the pointer.** *Done 2026-10-14; a
locked layer also refuses the eraser.*

**G1.2 Align to grid.** *Done 2026-10-15.* Two clicks on the map's own grid,
cells across and down, a least-squares scale and the nearest corner; square and
isometric; one undo. Found on the way and fixed: the isometric lines were drawn
half a diamond off the cells. Notes: [docs/notes/G1.2-G1.3.md](docs/notes/G1.2-G1.3.md).

**G1.3 Undo.** *Done 2026-10-15.* `Ctrl+Z`, `Ctrl+Shift+Z` / `Ctrl+Y`, on `ui`,
per scene, fifty actions, narrator only: moving, deleting, creating, and the
map's place.

**G1.4 Select reaches every layer** *(D1)*. *Done 2026-10-16.* `pickStack()`
by precedence across every visible, unlocked layer; the second click and
Alt-click; a toast for a locked layer. Notes:
[docs/notes/G1.4-G1.5.md](docs/notes/G1.4-G1.5.md).

**G1.5 Images are items** *(D2, D3)*. *Done 2026-10-16.* `kind: 'image'` on a
layer, migrated from `scene.image` with every source; the Map window works on
the selected image and lists several; bytes are let go of only when nothing,
history included, can want them; up next pre-loads every map on a scene.

### G2 — Live, finished

**G2.1 Journal visibility, then journal sync.** *Done 2026-10-14.* `narrator`
(the default, including no field) or `party`; a player and Player view list
only party entries; party entries sync to `rooms/{CODE}/journal/{id}` with
notes keyed by uid; a `firestore.rules` block written, not yet exercised.
Notes: [docs/notes/G2.1-G2.4.md](docs/notes/G2.1-G2.4.md).

**G2.2 A player's table changes write back** *(D5, after G0.3)*. *Done
2026-10-16.* `charsync.js`: in player mode and signed in, the table loads and
follows the cloud character and patches wounds, armor, conditions, Mana and
the class resource back three seconds after the last change, then the summary.
The phone follows its own document and pushes only its own changes.

**G2.3 The order across scenes** *(D6)*. *Done 2026-10-15.* `itemFor()`
searches every scene; the rename loop walks every scene; `itemsEverywhere()`
in `order.js`. Notes: [docs/notes/G2.3-G4.md](docs/notes/G2.3-G4.md).

**G2.4 Pre-load the next scene.** *Done 2026-10-15.* *Mark as next* in a scene's
cog; `nextSceneIds` and `nextMapIds` on the room document; `preloadMaps()` one
map and one part at a time, three seconds after the open scene's map.

*G2.5 (one Advantage rule) and G2.6 (the companion asks before a gift lands)
moved into G0.2 and G0.1.*

**G2.7 Live checklist.** Walk the README's **Worth checking by hand** with two
browsers (and, for G2.2, two devices) and tick what holds. This is the user's;
every group from 2026-10-14 on is unticked.

### G3 — Tokens, finished

**G3.1 A note on a token.** *Done 2026-10-14.* `it.note`, a dot for whoever may
read it, three lines on the hover plate, and `shareableItems()` keeps notes on
unclaimed tokens off the board. Notes: [docs/notes/G3.md](docs/notes/G3.md).

**G3.2 Targeting.** *Not started.* From an attack or a spell, pick a token on
the map. The ruler's distance and band (`ranges.js`) are checked against the
weapon's or spell's written range and shown in the roll tray — shown, never
refused, per **Do not decide for the player**. The chat card names the target,
using the companion's `target` field (which the table's cards already show
since G0.1), so a phone and the table mark targets the same way.

**G3.3 Token art** *(D9)*. An image as the token's face, clipped to the
circle, with the mark and the rings drawn over it. Falls back to the mark.

**G3.4 Condition animations.** *Done 2026-10-14.* Bleeding drips, Prone lies
down through `tokenArc()`, Invisible and Intangible get a crawling ghost
outline; one table, `CONDITION_FX`, keyed to `conditions.json`; a setting to
turn them off, and `prefers-reduced-motion` holds them still. Burning is not a
Check20 condition, so it has no look.

**G3.5 Token settings** — only once G5 exists, since view distance and vision
type mean nothing until lighting knows what to do with them. Parked here so
it is not forgotten.

**G3.6 The ruler measures height.** *Done 2026-10-14.* `legFeet()` counts
height; on a token the ruler measures from where it stands and how high it is;
a line says how much was height. It reads 35 ft, not 36, by the cell rounding
(D8).

**G3.7 Confirm the Style dead end is gone.** *Fixed from the code 2026-10-14*:
the token editor has its own **← Card**, closes with the panel, and stops
repainting a panel that has gone. One click to confirm, then delete the line in
the README's **Known to be missing**.

### G4 — Day-to-day actions *(D10)*

- [x] **Conditions with a duration**, counted down by the order's rounds, a
  chat line when they run out, cleared only if the narrator ticked *then take
  it off*. Done 2026-10-15.
- [x] **Rest the party.** Long Rest all and Reset the day from the Party tab.
  Done 2026-10-15.
- [x] **Handout popup.** Done as G0.1's Show everyone, 2026-10-14.
- [ ] **Player-to-player trade.** Give from your own sheet to another player,
  not only via the pile. Not started; D10.
- [x] **End-of-fight summary.** Rounds, time at ten seconds a round, who went
  down — posted when the order is cleared. No haul: nothing ties a loot roll to
  a fight. Done 2026-10-15.

### G5 — Lighting and vision *(D4)*

The largest phase, and nothing here starts before D4 is answered.

- **G5.1** Light falls off with distance instead of filling a region evenly.
  A change to `computeLight()`, which is per-region and binary today.
- **G5.2** Per-token sight from Observation, however D4 defines it; then the
  token settings in G3.5.
- **G5.3** Room levels: a building with floors, and moving between them.
  Probably scenes linked by a door, rather than a new kind of thing.
- **G5.4** Lamp flicker. Cosmetic, last.

### G6 — Housekeeping

Any time, in any order. None blocks anything.

- **G6.1** Data fixes, in the Forge: Skeleton and Ice Elemental PL, Summon
  Dragon's empty Whisper. (The `Ã` lines were fixed 2026-10-14.)
- **G6.2** Chat log policy, once D7 is answered.
- **G6.3** The README is 5,200 lines now that the G0–G4 prose is in it. Split
  the "why" essays per subsystem (`docs/maps.md`, `docs/sync.md`,
  `docs/sheet.md`, `docs/shared-core.md`) and keep the README to running it,
  the module table, the rules for working on it and the hand checks.
- **G6.4** Phone layout. D11 chose the shared core, so the companion stays the
  phone's app: a phone opening the invite link should be offered the companion
  rather than the table's desktop layout. Whether the companion one day
  becomes Gaslight's sheet in a phone layout is a later question.

---

## 4. What remains

Every task's "not done" list, grouped by task. The README's **Known weak
points** and **Known to be missing** carry the ones a user would meet.

**G0.2 One rule set**
- Loyalty bands are still written twice (the companion's and the table's
  copy of it).
- Gaslight's `isFreeStep(i)` is index-based, so Bannerlord, Boneclad and
  Demonologist's second `step: 0` row may cost 20 XP on the table. A data or
  model question.
- The step-grant dialog asks once per checkbox tick; ticking several steps
  quickly asks only for the first (the badge catches the rest).
- The companion has no override for Mana or the casting check; it shows
  detection only. The table's overrides now ride in the shared shape but the
  phone does not show them.

**G0.3 One character shape and G2.2 write-back**
- Only vitals go back. A casting-check or Mana override, a feature edit or gear
  changed at the table in player mode stays on that table; sending them needs a
  per-field merge.
- A character made at the table in player mode is not created in the cloud.
- Conflicts are last-writer-wins on device clocks (`savedAt`).
- The lobby's `charId` can be stale on a device with an old
  `arc-active-save-id`; a character picker would fix it.
- Gaslight does not list class features, so the phone's class-feature edits
  are carried but not shown.
- `home.js`'s own Save and Download push the blob as stored; an old-shape save
  stays schema 1 in the cloud until the sheet saves it.

**G0.4 Parity**
- The rail's Rules → Actions still reads the glossary's action entries, so the
  rail and the sidebar list actions differently (fold with G0.5's one Rules).
- The phone has no rename for custom resources.
- Long Rest refilling custom resources is not offered in either app; if
  wanted, a per-resource "refills on a long rest" flag in both.

**G0.5 One look**
- One Rules: the rail's, the sidebar's and the phone's.
- The website's `styles/main.css` still has its own palette under the old
  names; load `tokens.css` there.
- Playfair Display is named in `tokens.css` but the phone does not load it.
- No colour picker for a character at the table; colours arrive from the phone.
- Delete the old-name aliases in `gaslight/styles/base.css` and
  `companion/styles/active-sheet.css` once the test shows nothing uses them.
- `narrator.js`'s inline generator colours and the companion's chat cards are
  unchecked in light; the map canvas palettes in `theme.js` are unchanged.
- `sheet.css` / `sidebar.css` still use literal spacings rather than
  `--space-*`.

**G0.6 One card, one tray**
- The companion's stylesheet still holds the dead rules of the three old modals
  and a few old card pieces; safe to sweep.
- `rollDamageTable()` on the phone posts a `feature` card and the narrator page
  a `dmg-table` one; converging them on the table's fuller `table` shape is a
  small follow-up.
- The phone's tray has no "Ask before rolling" off switch.
- A weapon with several listed checks: the weapon modal's single Check select
  still saves one check over a catalogue list.
- Tell players about the deliberate phone changes: Provoke only on attacks,
  weapon attacks offering rather than auto-rolling the damage table, Advantage
  as the tray's three-way choice.

**G1.2 Align and G1.3 Undo**
- Undo does not cover rooms and doors, tokens placed from panels
  (`placement.js`, the monster book, minions), or deleting a whole layer. Each
  is one `remember(...)` at the place it happens.
- The isometric line fix is unconfirmed by eye; its revert is small and
  written down in the README.

**G1.4 Selecting and G1.5 Images**
- No raise or lower for images within a layer ("To back / To front" in the Map
  window is the obvious next step).
- Moving an image between layers, and locking, are not undoable.
- Bytes of a map deleted just before closing the tab, or before loading another
  table, stay in IndexedDB (no automatic sweep, by design).
- Migrated maps have no name and list as "Map 1".
- Image hit-testing is the whole rectangle, transparent corners included.
- `imageAction`, `sameMap` and the `image` action type in `undo.js` are dead
  code kept for one test block.
- Alt-click is not on the `?` card.
- A player on an older build sees no map on a new narrator's board.

**G2.1 Journal and G2.4 Up next**
- The `journal` rules block has not been run in the Rules Playground or the
  emulator, and the catch-all makes it moot until Stage 2.
- An entry deleted while offline stays in the room; there is no UI to list or
  clear room entries the table does not know.
- A player's view of room entries is not saved for offline.
- One player on two devices can still clobber their own notes.
- `nextSceneIds` is written and read by nothing yet.
- The narrator's first publish each session writes the next lists once even
  when nothing is marked.

**G2.3 and G4**
- Durations can be set only from the token cards' picker, not the sheet's
  chips, the Rules tab or the group card.
- The phone does not see durations (the room's `encounter` carries names
  only).
- No duration on a condition already on; take it off and add it again.
- A token card left open while a condition is counted off shows the old pip
  until redrawn (`refreshTokenCard()` from the hook).

**G3**
- A player cannot write a note on their own token; it would need a
  player-to-narrator channel like `moves/{uid}`.
- Hit testing ignores Prone's shape (the full circle still picks).
- The note does not appear in the initiative strip or the group card.
- The ruler snaps to a token under the pointer even when not measuring "to"
  it.
- G3.7's fix is unconfirmed.

**Review fixes**
- A visible token's `hpMax`, `taken` and stat block still go to every player
  (needs the ruling below).

**G3.2** targeting, **G3.3** token art (D9), **G3.5** token settings (after
G5), **G4** player-to-player trade (D10).

**G5** — lighting and vision, all four tasks, blocked on **D4**.

**G6** — G6.1 data fixes, G6.2 chat policy (D7), G6.3 the README split, G6.4
phone layout.

---

## 5. Open rulings

All answered: 1 to 12 on 2026-11-15 (R1 to R14, root ROADMAP), and the three calls at the end kept as built on 2026-12-01 (`.claude/brain/rulings.md`). Kept for the record.

The narrator's to answer. None is a coding question; each is small to apply
once answered.

1. **D4 — lighting.** Is Observation a distance in feet, a band, or a
   multiplier on a base sight? Is there a dim ring beyond the bright radius?
   Blocks all of G5.
2. **Does a class's Mana replace Spirit/2, or add to it?** Today detected class
   Mana is *added to* floor(Spirit/2), following the companion and the
   glossary ("Every 2 Spirit grants 1 Max Mana", unconditional). If it should
   replace it, it is one line in `manaFrom()` in `scripts/check20/rules.js`.
3. **May a player's browser receive other tokens' health?** A visible token
   still carries `hpMax`, `taken` and its stat block in the board document. The
   screen hides them, devtools does not. Stripping them means deciding which of
   these a player's browser may compute: the order's wounded glow, the hover
   plate, and a player's own minions.
4. **D8 — what a diagonal costs**: 5 ft every time (what the ruler does now),
   alternating 5/10, or true distance. Decides too whether 20 across and 30 up
   reads 35 ft (rounded to the cell, today) or 36.
5. **The Merchant's Mana drops by 3.** The phone's old regex counted "restore +3
   Mana" as a pool, so every Merchant had 3 Mana too many. Confirm the drop is
   right, and tell the Merchant players.
6. **The phone's roll behaviour, now the table's.** Provoke is offered on
   attacks only, not on every failed check; weapon attacks offer the damage
   table rather than auto-rolling it; Advantage on a spell or feature is the
   tray's three-way choice. Confirm, and tell players.
7. **Rests, as the review settled them.** Both apps' Long Rest take Injured off
   (wounds are full, and healing ends Injured), and the phone's Press On now
   clears the short (`press`) conditions as the table's always did. Confirm.
8. **A PL 0 monster has 1 wound**, not 0, now that `woundsFromPL()` floors it
   for the narrator page too. Confirm.
9. **The narrator's own notes on a party journal entry go to the players with
   it.** Keep, or never sync the narrator's notes (one line in
   `entryPayload()`).
10. **The second opening step** of Bannerlord, Boneclad and Demonologist: free
    like step 0, or 20 XP as the table charges now?
11. **Custom resources on a Long Rest**: leave them alone (today, both apps),
    or a per-resource "refills on a long rest" flag?
12. **D7** the chat log's size, **D9** token art's home, **D10** whether
    player-to-player trade is wanted.

And three calls already made in code that are worth a yes: a narrator's undo
replays their own earlier drag even over a player's later move; Align to grid
works on a locked map layer; narrator.html stays off the encounter for 15
minutes after Gaslight's last change rather than via a handshake.

---

## 6. Suggested order

1. **Walk the hand checks (G2.7)** for the 2026-10-14 to 2026-10-19 groups,
   most-felt first: one card and one tray, selecting across layers and maps as
   items, the two-device check for G2.2, then the rest. Send console errors
   early. Everything since 2026-10-14 is unobserved.
2. **Answer the open rulings 2 to 11** — each is a line or a toggle — and the
   health-in-the-board question (3) before a table with strangers at it.
3. **G3.7** — one click, then delete the README line.
4. **G3.2** — targeting, the last unbuilt token task that needs no decision.
5. **The small leftovers** most likely to be met: one Rules (G0.4/G0.5), raise
   and lower for images, undo for rooms and panel-placed tokens, durations from
   the sheet's chips, durations on the phone.
6. **G6.3** — split the README, now that it is 5,200 lines.
7. **G6.1** data fixes in the Forge, and **G6.4** offering the companion to a
   phone opening an invite.
8. Answer **D9**, then **G3.3**; answer **D10**, then trade if wanted.
9. Answer **D4**, then **G5**, then **G3.5**.
