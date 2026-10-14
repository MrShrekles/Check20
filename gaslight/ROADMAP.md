# Gaslight Roadmap

Written 2026-10-14, replacing the roadmap that lived in the README (phases
renumbered 2026-09-22, last touched 2026-09-27). That one was written before
the table went live, and most of what it listed as "next" or "waiting on
Firebase" has since been built. This file is now the only roadmap; the README
explains how things work and why, and points here for what is left.

Three parts: **Where it stands**, what is true today, including how far the
table has drifted from the companion. **Decisions owed**, the questions that
are the narrator's to answer before code. **Phases**, ordered work with ids, so
a session can start with "do G1.2".

Revised the same day after comparing Gaslight with the companion app
(`companion/active-sheet.html`, `scripts/active-sheet.js`). The two are meant to
be one experience: the same character, the same rules and the same room, on a
phone or at a desk. They are not that yet, so **G0** comes first.

`npm run verify` passes as of writing: 4136 assertions, every module parses and
links. Gaslight is committed (49 commits, `auth-accounts` branch), so the old
"never been committed to git" flag is retired.

---

## 1. Where it stands

### What the old roadmap had open, and what happened to it

| Old item | Now |
|---|---|
| Phase 5 — combat loop, rests, ending a turn | Done. "The rest of the day-to-day actions" was never scoped — see **G4** |
| Phase 6 — health rings, marks, pips, plain-token card, ruler | Done |
| Phase 6 — condition animations, token settings, targeting, token notes, token art | **Not started** — moved to **G3** |
| Phase 6.5 — scenes, windows, tool rail | Done. "An image per scene" done as battlemaps |
| Phase 6b — several maps / pages | Done (scenes) |
| Phase 6b — layer behaviour: hidden layers still clickable | **Still true** — `hitTest()` checks layer id, never visibility. **G1.1** |
| Phase 6b — map art, hosting a local image to everyone | Done: IndexedDB locally, sliced into Firestore in a room |
| Phase 7 — map syncing, lobby, rooms, joining | Done: board, moves, maps, chat, loot, gifts, presence, invite links |
| Phase 7 — a player's sheet writing back | **Not started** — **G2.2** |
| Shared room plan, steps 1–3 (player cache, scene sync, chunked maps) | Done |
| Shared room plan, step 4 — pre-load the next scene | **Not started** — **G2.4** |
| Shared room plan, step 5 — WebRTC | Deferred, correctly. Only when the 1GiB runs out |
| Backlog — step grants, token hover, wounded glow, turn marker | Done |
| Backlog — progression grouping | Done (Next / Taken / Locked) |
| Backlog — chat reactions | Done, ported from the companion |
| Backlog — drop shadow and flying | Done (drop line, `+`/`−` on the cards) |
| Backlog — layer typing | Done at creation; selection still ignores it — **G1.4** |
| Backlog — undo | **Not started** — **G1.3** |
| Backlog — condition animations | **Not started** — **G3.4** |
| Backlog — room levels and transitions | **Not started** — **G5.3** |
| Backlog — minor dynamic lighting | **Not started**, blocked on rules — **G5** |
| Waiting on Firebase — gifts, party gold, handouts in chat | Done (`loot.js`, `giftcard.js`, `chatsync.js`) |
| Waiting on Firebase — players trading | Partly: Give from the pile works; player-to-player direct is not built |
| Waiting on Firebase — journal shared with the party | **Not started**, needs visibility first — **G2.1** |
| Open question — layers are in the way | Undecided. Option B recommended — **D1** |
| Open question — more than one image | Undecided. Image-as-item recommended — **D2** |
| Open question — map tools on the left | Done: the Map window |
| Open question — grid align | **Not started** — **G1.2** |

### What landed since 2026-09-27 that the old roadmap never listed

Live sync and its fixes; sliced maps; the companion's chat, loot and gifts;
presence; isometric cells with rooms, walls and doors; token flight; hotkeys
from one table; journal folders that nest, and journal search; the plain token's
stat block; placing anyone from the roster; the party tab (loot, purse, loyalty,
XP award, minions, notes); draw tools; reactions; join by link; the quota meter;
the shared row card for gear, features and spells; one name for a table; Press On
counting rather than deciding.

### Weak points still open

From the README's **Known weak points**, rechecked against the code:

- `hitTest()` picks items on hidden layers. Confirmed in `hittest.js`.
- `state.chat` has no in-memory ceiling. The save is capped and the log paints
  150; the policy for the file itself is undecided (**D7**).
- Players in player mode see every journal entry on that device, read-only.
  Only a same-machine leak today, because the journal does not sync — but it
  becomes a real one the day it does, which is why **G2.1** puts visibility
  before sync.
- The turn order is table-wide; switching scene mid-fight blanks the cards'
  wounds and colours until you come back (**D6**).
- The player-token rename loop walks only the open scene.
- Data, shared with the website and fixable in the Forge rather than here:
  Skeleton and Ice Elemental break the PL budget (6/6 at PL 6);
  `class-new.json` still has 5 lines with `Ã` where `×` was meant (Merchant
  Investment steps); Summon Dragon's Whisper effect is empty.
- The companion rolls Advantage as a plain 2d20; Check20 and this app use
  d20±4. A companion roll read here names the wrong die as kept (**G0.2**).

### The companion, compared

Read 2026-10-14. The companion is a 5,300-line classic script
(`scripts/active-sheet.js`, no modules), largely unchanged since 2026-08-26.
Gaslight's sheet started as a port of it and has since moved on: the roll tray,
step grants, per-field feature edits, the shared row card. Some things went the
other way and Gaslight copied them back (reorder, the row shape, reactions,
loyalty bands, the presence fix). What is left falls into four kinds.

**1. The room: things that break when the two meet.** These are bugs at a
mixed table, not differences of taste.

| | What happens |
|---|---|
| **Turn order** | The companion reads `encounter[]`, `encounterRound` and `encounterTurnIndex` off the room document. Gaslight carries the order in the board document only and never writes those fields. **A player on a phone in a Gaslight fight sees no order**, cannot end their turn, and has an empty target list. The README's field table says Gaslight "takes over" `encounter[]`; it never did |
| **Chat moderation** | Every companion send goes through automod, the rate limit and the ban check (`chat-cards.js`). Gaslight's sends go straight to `rooms/{CODE}/chat` with none of them, and its log has no Report button |
| **Polls** | The narrator's polls render as a vote card on the phone and fall back to plain text at the table, with no way to vote |
| **Handouts** | The phone has a Handouts list (`rooms/{CODE}/handouts`) and a popup (`handoutPopup`). Gaslight's Send posts to chat only, so a handout sent from the table never reaches the phone's list |
| **Cast** | The phone's Cast list reads `characters[]` on the room, which narrator.html wrote. Under Gaslight it is empty |
| **Targets** | The phone attaches `target` to a roll message. Gaslight's cards do not show it |
| **Gifts** | Gaslight asks before a gift lands; the phone applies it at once |
| **A table player's summary** | `players/{uid}` is written once, on join, by the lobby. Wounds changed at the table never reach it, so the phone's party list shows them stale |

**2. The rules: the same character gets different numbers.**

| | Companion | Gaslight | Which is right |
|---|---|---|---|
| Advantage | plain 2d20, written out in four places | d20+4 vs d20, keep higher | Gaslight, by the rules |
| Mana max | read from class text: "You have 6 Mana", "+2 Mana", "Mana equal to your…" | Spirit/2, or a flat number and bonus typed in by hand | Both halves: detect it, show where it came from, allow the override |
| Spellcasting check | read from class text: "Intellect is your Spellcasting check" | Spirit unless set by hand under the Health cog | Same: detect, show, override |
| Step grants (+1 check, Mana or class resource per step) | not there | there, and stored per step | **D12** |
| Check cap of 15 | not there | there | **D12** |
| Recover Mana roll | there | not there | Companion; port it |
| Custom resources | there, as pills | imported and never shown | Companion; show them |
| Feature edits | `featureOverrides[name] = { desc, hideRoll }` | `featureOverrides[key] = { name, effect, check, … }` | Gaslight's is the fuller one, but **the two shapes share one field name**, so an edit made on the phone is silently ignored at the table |
| Wounds, movement, low light, damage through armour | same | same (wounds floored at 1) | Agree |

Every one of these is a rule written twice. Gaslight's `character.js` and
`dice.js` are pure and covered by 4,000 assertions; the companion's are inline
in the page with no tests.

**3. The character: two shapes, one direction.** `fromActiveSheet()` reads the
phone's save into the table's shape — checks as an array become a map, `MN`
becomes `mana`, `armorRating` becomes `armor`, path steps keyed by index become
`Path:index`. Nothing goes the other way, it only works when both apps are on
the same device, and it drops what it does not understand (the feature edits
above, the step grants going back). The cloud save at
`users/{uid}/characters/{id}` (`cloud-saves.js`) is the companion's shape.

**4. The look and the words.**

| | Companion | Gaslight |
|---|---|---|
| Palette | the site palette, named `--gold`, `--teal`, `--panel` | the same colours, named `--gold-2`, `--theme-2`, `--panel` (which means something else) |
| Themes | dark only, plus a **per-character pair of accent colours** | dark and light, **text size** in four steps, no character colour beyond the token |
| Type | Candara | Candara, with Playfair Display for headings |
| Corners | 14px | 8px |
| Places | Chat · Play · Features (Class, Equipment, Spells) · Journal · Ref · Progression | rail: Checks · Features & Gear · Spells · Progression · Bio · Reference; sidebar: Chat · Journal · Party · Rules |
| "Journal" | the party, the cast, handouts and loot | the narrator's notes |
| "Ref" | damage tables, conditions, actions | the conditions on this character; the glossary is "Rules" |
| Rolling | three modals: the check drawer, the feature roll, the spell roll | one tray, `askRoll()`, for all of them |
| Chat cards | `chat-cards.js` | `rollcards.js` — the same message drawn by two renderers |

---

## 2. Decisions owed

Each of these blocks a task below. None of them is a coding question.

**D1. Layers: which option.** The four options are written out in the README
under **Open question: layers are in the way**. My recommendation is still
**B** — keep layers for z-order, visibility and narrator-only; let Select reach
every visible unlocked layer, with precedence handles → tokens → drawings →
map art. Two sub-questions come with it: what reaches the thing underneath
(Alt-click, or a second click on the same spot cycling down), and confirming a
player can still grab their own token and nothing else. *Blocks G1.4, G1.5.*

**D2. Is an image an item?** Recommendation: **yes**, `kind: 'image'` on a
layer, which gives several maps per scene and map props (a rug, a cart) the
selection, lock, z-order and visibility everything else has. The scene's
`image` field becomes the bottom image on the map layer and is migrated, not
kept. *Blocks G1.5.*

**D3. Narrator-only: per layer or per item?** B keeps it per layer, which is
what exists. Per item would let one secret door sit on an ordinary layer, at the
cost of another flag every item carries and every sync has to honour. Leaving it
per layer is the cheap answer. *Blocks G1.5.*

**D4. Lighting, two rules questions.** Is Observation a distance in feet, a
band, or a multiplier on a base sight? Is there a dim ring beyond the bright
radius? Until these are answered, nothing in **G5** can be built honestly.

**D5. Where does a player's table change go?** When a player takes damage on
the table, which copy is the truth: the companion sheet on their phone, the
`players/{uid}` summary in the room, or the cloud character under
`users/{uid}/characters/`? The table currently reads the companion's
localStorage on the same device, which is a different device from the phone at
most tables. Recommendation, now that the comparison is done: **the cloud
character**, in the one shape G0.3 settles, with `players/{uid}` as the
summary the room reads. It is the only copy both devices can reach. *Blocks
G0.3 and G2.2.*

**D6. Is the turn order per scene?** Table-wide (today) means one fight at a
time and cards that go blank on another page. Per scene means a fight can be
paused on one page while another plays. Indexing tokens across scenes is the
middle answer: the order stays table-wide but finds its tokens wherever they
are. *Blocks G2.3.*

**D7. The chat log's size.** Archive past N messages to a separate key, cap
and drop, or leave it. The save is already capped; this is about a narrator
whose saved table file grows by a session's worth every week.

**D8. Diagonal cost.** Check20 does not say what a diagonal step costs. 5ft
every time (simple, what the ruler does now), alternating 5/10, or true
distance. *Blocks G3.6's elevation half only if it changes the floor maths.*

**D9. Token art without a bill.** The README reserved `users/{uid}/tokens/` in
Cloud Storage, which needs Blaze, and free is the requirement. The same
slicing maps use would work — art is small, a 256px portrait is one document
— but then where does it live: in the room (per table) or on the account
(follows the character)? Recommendation: on the account, sliced like a map,
cached per player like a map. *Blocks G3.3.*

**D10. What "day-to-day actions" means.** The old Phase 5 ended on *"the rest
of the day-to-day actions a session needs"* and was never scoped. **G4** lists
candidates; pick the ones that are real.

**D11. Two apps sharing a core, or one app with two layouts?** The cheaper
answer is a shared core: the rules, the character shape and the room protocol
written once and imported by both, with each app keeping its own screens. The
bigger one is that the companion *becomes* Gaslight's sheet in a phone layout,
and the 5,300-line page retires. G0.1–G0.3 are needed either way, so
recommendation: **shared core now, decide this after G0.3**, when it is clear
how much of the companion is left that is not already shared. *Blocks G0.6 and
G6.4.*

**D12. Are step grants and the check cap Check20 rules?** Gaslight gives
every step past the first +1 to a check, +1 Mana or +1 class resource, and caps
a check at 15. The companion does neither. If they are rules, the phone has to
offer the same choice and show the same totals; if they are a table option,
they belong in the room's settings and both apps read it there. *Blocks G0.2.*

**D13. Mana and the spellcasting check: read from the class, or typed?**
Recommendation: the companion's detection becomes the default, shown with
where it came from ("6 Mana — Arcanist, step 0"), and Gaslight's flat number
and casting check stay as the override. That is **show the default, say where
it came from, allow the override**, which is this app's own rule. *Blocks
G0.2.*

---

## 3. Phases

Ordered by what to do next, not by size. Each phase can be stopped after any
task. A task marked *(decision)* waits on the decision named.

### G0 — One experience: the table and the companion

See **The companion, compared**. In order of what hurts a mixed table most.
The rule for all of it: **a thing is written once, in the shared folder, and
both apps import it.** A second copy is how the two drifted apart.

**G0.1 The room speaks one protocol.** *Done 2026-10-14, apart from the two
items left below.* Everything in part 1 of the comparison, all in Gaslight
unless marked:

- [x] Write `encounter[]`, `encounterRound` and `encounterTurnIndex` to the room
  document in the companion's shape whenever the order changes, and read a
  player's own turn advance back from them. The phone gets the order, End
  Turn and its target list back.
- [x] Send chat through the same automod, rate limit and ban check. Load the
  shared `automod-wordlist.js` and call the companion's gate rather than
  writing a second one. *(`moderation.js`.)*
- [ ] Add Report to the table's log. Left for G0.6: the companion's Report
  hangs off its own message markup, and one card renderer is where that
  belongs.
- [x] Render polls and let the table vote, and `/poll` to ask one. Handout
  markdown renders in the pop-up, which is the companion's own.
- [x] A handout sent from the table also goes to `rooms/{CODE}/handouts`, and the
  narrator can pop it up on every screen (`handoutPopup`).
- [x] Write the cast summary, `characters[]`, from the party's minions.
- [x] Show `target` on a roll card.
- [x] The companion asks before a gift lands, refused items going to the pile
  (in `active-sheet.js`).
- [x] *(Found on the way.)* The companion skipped the first handout a room
  ever popped up; fixed on both sides.
- [ ] A table player's `players/{uid}` summary stays current. Moved to G2.2,
  which is the same write.
- [x] Rules: nothing new was needed — every path written already allowed it.
  Tests pin the encounter shape against the companion's own grouping, and the
  poll and cast shapes.

**G0.2 One rule set** *(D12, D13)*. Move the pure rules into a shared folder
at the site root — `scripts/check20/`, ES modules — starting from Gaslight's
`character.js` and `dice.js`, which are already pure and tested. The companion
is classic scripts, so it loads them through one `<script type="module">`
that sets `window.Check20` before `active-sheet.js` runs, and the service
worker's precache list gains the new files. Then, one at a time, delete each
duplicate in `active-sheet.js` in favour of the shared call: Advantage (all
four copies), successes, wounds, mana with the companion's class-text
detection folded in, the casting check, movement and low light, damage through
armour, healing, Press On and Long Rest, loyalty bands, and step grants per
D12. `npm test` covers them where they live; the companion gets them for free.

**G0.3 One character shape** *(D5)*. One shape on disk and in the cloud,
with the converters for older saves in the shared folder and tested both ways.
Settle the `featureOverrides` clash first: the companion's `{ desc, hideRoll }`
becomes Gaslight's per-field form, with `desc` mapping to `effect`, keyed the
same way in both. Once both apps read and write the same shape,
`fromActiveSheet()` stops being an import and becomes a load, and G2.2 is a
small job instead of a translation layer.

**G0.4 What the companion has and the table does not.** Recover Mana; custom
resources shown and editable on the Health section; the damage tables and the
actions list from the phone's Ref panel, folded into Rules.

**G0.5 One look and one set of words.** One `tokens.css` at the site root with
one name per colour, imported by both, so the palette cannot drift. Give the
companion the light theme and the text-size setting; give the table the
per-character accent pair, applied to the rail when that character is set.
Corners can stay different — 14px is a thumb's size and 8px a pointer's — but
as two named tokens, not two literals. Words: the phone's **Journal** is the
table's **Party** (party, cast, handouts, loot) and should be called that; both
apps' **Ref** and **Rules** become one **Rules** holding the glossary, the
tables, the conditions and the actions. The narrator's notes keep **Journal**.

**G0.6 One way to roll, one way to draw a card** *(D11)*. The companion's
three roll modals become the tray (`askRoll()`): pick the check with its
reasoning shown, a temporary modifier, Advantage asked every time, damage
editable. One chat-card renderer reads the room's messages on both screens.
These are the largest pieces, and whether they are ported into the companion
or the companion is replaced by Gaslight's sheet is D11's question.

### G1 — The map stops getting in the way

The narrator's standing complaint is that the canvas makes them think about
mechanics instead of the scene. Smallest and most-felt first.

**G1.1 Hidden layers stop answering the pointer.** *Done 2026-10-14; a
locked layer also refuses the eraser now.* `hitTest()` skips items
whose layer is hidden. Also skip a locked layer's items for Select (the map
already does this via the Map layer's lock). One function, add assertions that
a hidden layer's token is not picked. *No decision needed; do this first.*

**G1.2 Align to grid.** Two-point calibration for a dropped battlemap: click
two intersections on the map's own grid, say how many cells apart, solve for
scale and offset. Lives in the Map window. The maths goes in `geometry.js`
with tests, the way the resize-about-centre maths did. Works on isometric
scenes too, since it is solving the image's transform and not the lattice.
Biggest quality-of-life win still unbuilt.

**G1.3 Undo.** `Ctrl+Z` (and `Ctrl+Shift+Z`) for move, delete, erase, draw,
and map resize. A small ring buffer of inverse actions on `ui`, not `state`,
so it is never saved or synced. One drag is one action: record on pointerdown,
commit on pointerup, which is the same seam `publishSoon()` already hangs on.
Per scene; switching scene clears it. Key goes in `keymap.js`. Card edits and
sheet changes are out of scope for the first cut.

**G1.4 Select reaches every layer** *(D1)*. Option B: `pick()` searches every
visible unlocked layer by precedence; the active layer only decides where new
things land, which it already does. The repeat-click or Alt-click cycle from
D1. The "why did my click find nothing" case mostly disappears; where it
remains (a locked layer), say so in a toast.

**G1.5 Images are items** *(D2, D3)*. `kind: 'image'` with the map's existing
sources (`local` / room `mapId` / `url`). Migrate `scene.image` to an item on
the map layer. Resize handles, the Map window and `Share with the room` all
operate on the selected image rather than the scene's one. `migrateScene`
needs every source listed (the bug that deleted shared maps on arrival). Scene
previews keep working via the existing crossOrigin rule.

### G2 — Live, finished

The table works live. These close the gaps where it is still one-way.

**G2.1 Journal visibility, then journal sync.** Per entry: `narrator` (default
for anything that exists today) or `party`. Build the flag and the player-mode
filter first, offline, so the same-device leak closes immediately. Then sync
`party` entries to `rooms/{CODE}/journal/{id}`, narrator-written, player notes
under each entry written by their author. Needs a `firestore.rules` match.

**G2.2 A player's table changes write back** *(D5, after G0.3)*. Wounds,
armour, conditions, mana and class resource changed on the table reach the
cloud character and the `players/{uid}` summary, and come back to the phone.
Debounced, never per keystroke, and the fingerprint-before-write trick the
companion's heartbeat now uses. With one shape this is a save, not a
translation.

**G2.3 The order across scenes** *(D6)*. Whichever D6 picks. If "index across
scenes", `itemFor()` searches the shelf as well as the live scene. Fix the
rename loop in the same pass, since both are "walk every scene".

**G2.4 Pre-load the next scene.** A player's browser fetches the map of any
scene the narrator has marked next (or simply every scene in the room's
folder) into the IndexedDB cache in the background, so switching is instant.
The cache and the slices already exist; this is a background loop and a
"next" marker.

*G2.5 (one Advantage rule) and G2.6 (the companion asks before a gift lands)
moved into G0.2 and G0.1.*

**G2.7 Live checklist.** Walk the README's **Worth checking by hand → Live
sync** list with two browsers and tick what holds. This is the user's; the
point of listing it is that most of those boxes are still unticked on paper
even though the table has been played on.

### G3 — Tokens, finished

The rest of the old Phase 6.

**G3.1 A note on a token**, and a dot when it has one. On `it.note`, so it
syncs and saves for free. Narrator-only by default; a player sees notes on
their own token.

**G3.2 Targeting.** From an attack or a spell, pick a token on the map. The
ruler's distance and band (`ranges.js`) are checked against the weapon's or
spell's written range and shown in the roll tray — shown, never refused, per
**Do not decide for the player**. The chat card names the target, using the
companion's `target` field so a phone and the table mark targets the same way.

**G3.3 Token art** *(D9)*. An image as the token's face, clipped to the
circle, with the mark and the rings drawn over it. Falls back to the mark.

**G3.4 Condition animations.** Bleeding drips, Prone flattens, Invisible and
Intangible get a ghost outline, Burning flickers. Hangs off the pips'
category data and the existing `animate()` loop — one claim per frame, like
the glows. A setting to turn them off.

**G3.5 Token settings** — only once G5 exists, since view distance and vision
type mean nothing until lighting knows what to do with them. Parked here so
it is not forgotten.

**G3.6 The ruler measures height.** A flying token's elevation counts:
20ft across and 30ft up reads 36ft. Small, once flight is used in anger.

**G3.7 Confirm the Style dead end is gone.** "Cannot get back to the normal
popup" after changing a token's look was reported and not reproduced. Style's
way back now calls `openCardFor()`, which probably fixed it. One click to
confirm, then delete the line from the README.

### G4 — Day-to-day actions *(D10)*

Candidates, none decided:

- **Conditions with a duration**, counted down by the order's rounds and
  cleared with a chat line when they run out. Counted, not decided — the
  narrator can always clear early or extend.
- **Rest the party.** Long Rest and Reset Day for every character at once
  from the Party tab, the way XP is awarded.
- **Handout popup.** A handout that opens on every player's screen rather than
  sitting in the chat, the way narrator.html's `handoutPopup` does.
- **Player-to-player trade.** Give from your own sheet to another player, not
  only via the pile.
- **End-of-fight summary.** Rounds, time at ten seconds a round, who went down,
  what the haul was — posted to chat when the order is cleared, which is where
  `markCombatEnded()` already hangs.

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

- **G6.1** Data fixes, in the Forge: Skeleton and Ice Elemental PL, the five
  `Ã` lines in `class-new.json`, Summon Dragon's empty Whisper.
- **G6.2** Chat log policy, once D7 is answered.
- **G6.3** The README is 3,700 lines. Split the "why" essays per subsystem
  (`docs/maps.md`, `docs/sync.md`, `docs/sheet.md`) and keep the README to
  running it, the module table and the rules for working on it.
- **G6.4** Phone layout *(D11)*. The rails and sidebar assume a desktop, and
  the invite link sends phones here too. If D11 goes the one-app way this is
  where the companion is replaced; if not, a phone opening the invite should
  be offered the companion instead.

---

## 4. Suggested order

1. ~~**G1.1**~~ — done.
2. ~~**G0.1**~~ — done, bar Report (with G0.6) and the summary (with G2.2).
3. Answer **D12** and **D13**, then **G0.2** — one rule set.
4. Answer **D5**, then **G0.3** and straight on to **G2.2**.
5. **G0.4** and **G0.5** — the small parity work and the shared look.
6. **G1.2** and **G1.3** — align to grid, undo.
7. Answer **D11**, then **G0.6**.
8. Answer **D1–D3**, then **G1.4** and **G1.5** together.
9. **G2.1** — journal visibility, then sync.
10. **G3.1, G3.2, G3.4** — notes, targeting, animations.
11. Everything else as it comes up; **G5** after D4.
