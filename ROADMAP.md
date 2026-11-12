# ARC20 / Check20 Project Roadmap

---

## GASLIGHT TABLE (VTT) + COMPANION

Merged 2026-11-09 from `gaslight/ROADMAP.md`, `gaslight/README.md` (Known weak points, Known to be
missing), `gaslight/docs/notes/*.md`, `overlay/README.md` and the Narrator's notes of 2026-11-09.
This section is the live list of open work. `gaslight/ROADMAP.md` stays as the dated record of
what was built (G0 to G4) and the full text of each decision.

Names used here: **VTT** = `gaslight/`. **Companion** = the phone app in `companion/`.
**Website** = the Netlify rulebook site, `styles/main.css`. The Roll20 overlay in `overlay/` was
shelved on 2026-11-09 and is not part of this plan.

Direction set 2026-11-09: solid and usable over clever. Flat maps only, simple rooms, square and
isometric both stable. Gaslight is a table, not a map-making tool.

### Done (detail in gaslight/ROADMAP.md)

- [x] G0 One experience: one room protocol, one rule set, one character shape, one palette, one card and tray (`scripts/check20/`, `styles/tokens.css`)
- [x] G1 Map: hidden layers ignore the pointer, align to grid, undo, select across layers, images as items
- [x] G2 Live: journal visibility (Narrator or party) and room sync, player changes write back, order across scenes, pre-load next scene
- [x] G3.1 token notes, G3.4 condition looks, G3.6 ruler height
- [x] G4 durations, rest the party, end-of-fight card, handout popup
- [x] Join by link, first version: Invite copies `table.html?room=CODE&mode=player`, `og:` tags, `&guest=1`
- [x] Quota meter (Settings, Room) and the presence heartbeat fix
- [x] 17 review fixes, all but the token health ruling

None of the G0 to G4 work has been checked in a browser yet (G2.7).

### Open work

**Read this first.** The "One sheet" stages S1 to S13 are all finished (2026-11-10). They were one part of this plan, not all of it. What is left is every unticked item below. Work it by batch number from the Batches table, in this order: 3, 4, 5 (map), 6, 7 (journal), 11 (stances), 12 (targeting), 14 (leftovers), 9 (style, and it must make the shared sheet look alike on the VTT and the Companion), 16 (Firestore rules), 13 (stress test), 17 (housekeeping). Batch 8 (moving files into `/shared`) is optional tidying and can be skipped. Items marked blocked wait on a ruling from the Narrator and are not part of finishing. Batches 3, 4, 6, 7, 9 (table and Companion), 11, 12, 14 and 17 are done (2026-11-10, 2026-11-11); see the Handoff section of the batch plan. Tasks and readiness for every batch after them are in `gaslight/docs/notes/batch-plan.md`; start there with batch 5.

Design picks below were settled with the Narrator on 2026-11-09.

**Character and UI**
- [x] **Quick bar** (built in S11, VTT only): a bar along the bottom, like a macro bar, that the player fills
  themselves. Anything can be pinned: checks, attacks, special attacks, spells, features, stances,
  gear, and reference entries (a rule, a condition, a damage table). Pin from any row card, drag to
  reorder, saved per character, rolls go through the shared tray. The full sheet opens from one
  button on the bar instead of living in the rail.
- [x] Active character chip in a corner: name, condition pips, quick token drop button
- [x] Bio: remove Level (`gaslight/scripts/bio.js:16`)
- [x] Inventory gets its own home on the sheet (gear.js has no party inventory to drop into yet) (tab renamed only, 2026-11-09)
- [x] **Inventory, proper** (proposed 2026-11-09, built same day, not yet checked by hand; notes in gaslight/docs/notes/B11b.md, both apps, one design): still one `equipment` list in the
  shared shape, with three new fields per item: `equipped`, `fav`, `qty`. Two sections: **Equipped**
  (weapons in hand, armor worn) and **Pack** (everything else: spare weapons, random items,
  collectables with a count). Swapping a weapon is an Off-Action: counted and announced, never
  refused. Only equipped weapons show as attack buttons; only worn armor counts. Favourites float to
  the top and are offered first for the quick bar. Today: the Companion splits the list into
  Equipment (weapons, armor) and Inventory (category `gear`), the VTT shows one Carried list, and
  neither has equipped, favourites or counts.
- [x] **Stances** (rule given; built in batch 11, checked by hand 2026-11-12; notes in gaslight/docs/notes/B11-stances.md): taking a stance is a half action, one stance at a time, and it
  lasts until the start of your next turn. Some class options allow more than one stance or change
  how they behave, so the cap is a number on the character (default 1) with an override. The order
  drops a stance when that character's turn starts. Shown as a pip on the chip; pinnable.
- [x] **Success glow** (confirmed): each degree of success makes the roll card a little more
  visible, a soft glow that grows per degree. In the light theme, stronger ink and border instead
  of glow. CSS only, on the shared `c20-` cards, held still under `prefers-reduced-motion`.
- [x] Give from the VTT sheet, Take from the party pile with a count, and item history (`from`, ten-hop
  `history`, badge on the row) in both apps. Built 2026-11-09, not yet checked by hand; notes in gaslight/docs/notes/B11b.md
- [x] The Narrator can view a player's sheet (read-only copy at `rooms/{CODE}/sheets/{uid}`, opened on demand,
  received items first). Built 2026-11-09, not yet checked by hand; notes in gaslight/docs/notes/narrator-sheet-view.md
- [ ] Inventory and sheet view follow-ups: Narrator's pile Give hands over a count; Narrator pile entries read
  "from the Narrator"; full class feature and spell lists in the sheet view; sheet copies cleared when a
  session ends; the VTT has no Leave path
- [x] Sheet parity pass: "Inventory" and "Bio" in both apps, Level off the Companion's Bio, class features
  listed at the table from one shared list (`scripts/check20/featurelist.js`). Built 2026-11-09, not yet
  checked by hand; the side-by-side table of what still differs is in gaslight/docs/notes/sheet-parity.md
- [x] **One sheet, drawn once** (built in S4 to S12): each sheet section (checks, health, inventory, features, spells, bio) built
  by shared code and shown in both apps, only the layout differing between phone and desktop. Starts from
  `sheetview.js`. Still separate today: path and talent grouping, species features, where Spells, Notes,
  Wealth, Name and Species sit, and the Companion's Resources, Other Gains and Loyalty sections.
- [x] **Paper sheet printout** (built 2026-11-09, cut to two sides in S6b): print the active character from the VTT as a clean
  paper sheet (print stylesheet, light ink, no app chrome). Look at reusing the website's `charsheet.html`.
  Paper play is a first-class way to play, so rules that only work digitally are avoided: a shield
  takes a slot, not a hand.
- [x] One Rules (built in S10): fold the rail's, the sidebar's and the Companion's into one (G0.4, G0.5)
- [x] Durations from the sheet's chips, the Rules tab and the group card; durations visible on the Companion (batch 14b, 2026-11-11; notes in gaslight/docs/notes/B14b-durations-companion.md)
- [ ] Companion: rename custom resources, Mana and casting check override, "Ask before rolling" switch

**Map and tokens**
- [x] **Arrival** (decided; built in batch 3, checked by hand 2026-11-12; notes in gaslight/docs/notes/B3-arrival.md): the Narrator marks an arrival spot per scene. Players' token drops go
  there. The Narrator can call "Place your tokens" when a scene opens, and each player sets their
  own token down inside the arrival area, so the map opens up around them. With no marker set, a
  drop snaps to the nearest revealed cell. A player's drop never lands in a hidden or unrevealed
  area; the Narrator drops anywhere.
- [x] Walls block token movement for players; the Narrator can always override (batch 3, 2026-11-10)
- [x] **Map stability pass** (decided; built in batch 4, checked by hand 2026-11-12; notes in gaslight/docs/notes/B4-map-stability.md): rooms, walls and
  doors behave the same on square and isometric grids, covered by tests. A small fixed set of
  groups in place of free-form layers: Room (floor, walls), Fixtures (doors, torches, objects),
  Tokens. Things sort into their group by kind, so nobody picks a layer and nothing is unclickable
  for being on the wrong one. No floors, no linked scenes, no room transitions.
- [x] **Lamplight** (built in batch 5, 2026-11-12, with the Wall tool and black dark rooms; not yet checked by hand; notes in gaslight/docs/notes/B5-lamplight.md) (decided, working name for line of sight): a party token sees what its lines
  of sight reach, stopped by room walls and closed doors. Torches and lamps are light sources.
  What the party has seen stays revealed, dimmed. Simple flat rooms keep this cheap: walls are
  cell edges. Sight (ruled 2026-11-09): a character sees 30 ft, plus 5 ft per 2 Observation. Torches are optional: default token sight is the norm, and a placed torch lights 30 ft. Nobody tracks torch fuel or carried light.
- [x] G3.2 Targeting: pick a token from an attack or spell, range shown in the tray, never refused (batch 12, checked by hand 2026-11-12; notes in gaslight/docs/notes/B12-targeting.md)
- [ ] G3.3 Token art (blocked on D9)
- [x] G3.7 Confirm the Style dead end is gone (one click) (batch 14a: confirmed in code; delete the README "Known to be missing" line once clicked through)
- [x] Images: To back / To front; undo for rooms, doors, panel-placed tokens, image move and lock (batch 14a, 2026-11-11; lock left out of undo on purpose; notes in gaslight/docs/notes/B14a-map-items.md)
- [ ] Player note on their own token; note shown in the initiative strip and group card

**Multiplayer**
- [x] **Join via link** (decided), built 2026-11-09, not yet checked by hand; notes in gaslight/docs/notes/B10-join-link.md: the Narrator posts one link in Discord and players land in the
  room. Skip the lobby, guest join with a name prompt, pick or make a character after. Short
  `/j/CODE` redirect in `netlify.toml`.
- [ ] Max players per room: stress test plan below; not built
- [x] Per-field merge for player write-back; cloud create for a character made at the table (S2, 2026-11-10)
- [x] Character picker (stale `charId`): in the table's Bio, "Your account" (S2, 2026-11-10)
- [ ] Firestore rules Stage 2: exercise the `journal` block, retire the catch-all
  - Add `sheets/{uid}` (owner writes, Narrator reads) and verify the sender on gifts so an item's `from` cannot be forged. Until then both are honour-system.
- [ ] G4 Player-to-player trade (blocked on D10)
- [x] G6.4 A phone opening an invite is offered the Companion (built 2026-11-09)

**Journal** (decided: cleaner than Roll20)
- [x] **Share** (batch 6, checked by hand 2026-11-12; notes in gaslight/docs/notes/B6-journal-share.md) sets who can read a note: Narrator only, everyone, or Narrator + one player. One
  toggle shows or hides it.
- [x] **Show** (batch 6, 2026-11-11) pops the note up now for whoever it is shared with, and leaves a line in chat.
  "Send to chat" comes off journal entries; it stays on monster features, spells and generators.
- [x] (batch 7, checked by hand 2026-11-12; notes in gaslight/docs/notes/B7-journal-sync.md) Players add to a shared note: their own notes on it (exists today) plus a small discussion
  thread under each entry.
- [x] (batch 7) Sync: the Companion reads and writes `rooms/{CODE}/journal` (today it reads none of it)
- [x] (batch 7) Offline: a player's room entries are cached; an entry deleted offline is cleared from the room

**Style and shared code**
- [ ] `/shared` module (tree below)
- [ ] Website loads `tokens.css`; `main.css` keeps its old names as aliases, then drops them (batch 9 left this: `main.css` and 17 site pages have the user's uncommitted edits, and `--gold` needs a ruling; alias block ready in gaslight/docs/notes/B9-style.md)
- [x] Companion loads Playfair Display; `sheet.css` and `sidebar.css` move to `--space-*` (batch 9, 2026-11-11)
- [ ] One radius scale and one set of status colours across the website, VTT and Companion (batch 9: radius done on VTT and Companion; status colours partly, rest wait on rulings in B9-style.md; website waits on main.css)
- [ ] Sweep dead CSS (old Companion modals, old-name aliases); light theme check of the generator colours and chat cards (batch 17: about 960 dead lines swept; old-name aliases wait for the website to load tokens.css; light theme check is by hand)

**Housekeeping**
- [ ] G2.7 Hand checks, two browsers and two devices (the Narrator's)
- [ ] G6.1 Data fixes in the Forge: Skeleton and Ice Elemental PL, Summon Dragon's empty Whisper (needs the Narrator's numbers; exact fields listed in gaslight/docs/notes/B17-housekeeping.md)
- [ ] G6.2 Chat log policy (blocked on D7)
- [x] G6.3 Split the 5,200-line README into `docs/` per subsystem (batch 17, 2026-11-11)
- [ ] Loyalty bands written once; `isFreeStep` for second opening steps; converge `dmg-table` cards (batch 17: loyalty and dmg-table done; `isFreeStep` waits on the second opening step ruling)
- [x] Remove the 11 finished agent worktrees under `.claude/worktrees` (batch 17: all 13 removed; two branches at `ed57d18` kept, deleting them needs `git branch -D`)

### One sheet across the VTT, the Companion and paper (plan of 2026-11-09)

Goal: the character sheet carries the same information and behaves the same on all three. Function
first; the look may differ between pointer and touch, but blends toward one style. The player's
custom colours stay and work in both apps.

Direction: the VTT's sheet modules become the one sheet, moved into `scripts/check20/sheet/` one
section at a time and mounted by both apps. The Companion keeps its own navigation and touch
layout and is the master for content. Paper is drawn from the same shared code.

Section map for all three: **Play** (Checks, Health, Conditions, Recovery), **Features** (species,
class, path, talent, Resources, Other Gains), **Inventory** (Equipped, Pack), **Spells**,
**Progression** (Experience, Path, Talent, Custom Gains), **Bio** (Name, Species, details, Wealth,
Notes, species lore, colours), **Rules**. The room side (Chat, Journal, Party) stays each app's own;
only the cards and Loyalty & NPCs are shared. Level and Specialization are gone everywhere.

Done 2026-11-09, not yet checked by hand:
- [x] Stage 0: the field register (80 fields, `scripts/check20/sheet/fields.js`), the coverage test,
  the host contract (`host.js`) and the audit. Notes: gaslight/docs/notes/one-sheet-stage0.md
- [x] Paper sheet rebuilt on the shared code: filled and blank, reference pages from the data files,
  Print sheet in both apps' Bio, one-time import of old paper saves. Notes: gaslight/docs/notes/paper-sheet.md
- [x] Character colours: picker in the VTT's Bio, eight presets in both apps, one shared rule with a
  readability clamp (`scripts/check20/accent.js`). Notes: gaslight/docs/notes/character-colours.md

Next, in order:

| # | Stage | Tag |
|---|---|---|
| S1 | [x] Close the gap list. VTT gains: Other Gains, Custom Gains, Loyalty & NPCs, Press On and Long Rest descriptions, an item's move bonus. Companion gains: Movement and Low Light readouts, Heal, condition durations, a Wealth field, species lore. Fix the Narrator view's check totals (they leave out step grants). Spell it **Armor** everywhere, never Armour: UI text, labels, paper, docs (code identifiers may stay). **Done 2026-11-10**, mostly checked by hand by the user 2026-11-10; notes: gaslight/docs/notes/one-sheet-s1.md | [routine] |
| S2 | [x] **Live two-way character sync.** Any change to a character, made in the VTT or the Companion, shows in the other within a couple of seconds, including with both open at once: inventory, colours, features, bio, notes, not only vitals. Per-field merge with a per-field timestamp so two edits to different fields both survive; one listener on the player's own cloud character per app; writes debounced. Covers the character picker and cloud create for a character made at the table (was batch 15). **Done 2026-11-10**, mostly checked by hand by the user 2026-11-10; notes: gaslight/docs/notes/one-sheet-s2.md | [hard] |
| S3 | [x] Compare the two armor and bulk recalculations (`reconcile` and `recalcArmorBonuses`) and make them one **Done 2026-11-10**, mostly checked by hand by the user 2026-11-10; notes: gaslight/docs/notes/one-sheet-s3.md | [hard] |
| S4 | [x] Preparation: pull the shared lookups out of the VTT's features code, the Companion mount seam through the bridge, and a redraw that does not drop keyboard focus on a phone **Done 2026-11-10**, mostly checked by hand by the user 2026-11-10; notes: gaslight/docs/notes/one-sheet-s4.md | [hard] |
| S5 | [x] Inventory mounted in the Companion (pilot) **Done 2026-11-10**, mostly checked by hand by the user 2026-11-10; notes: gaslight/docs/notes/one-sheet-s5.md | [hard] |
| S6 | [x] Bio **Done 2026-11-10**, mostly checked by hand by the user 2026-11-10; notes: gaslight/docs/notes/one-sheet-s6.md | [routine] |
| S6b | [x] Fix what the hand check of 2026-11-10 found (list below, parts A then B). Do this before S7. **Done 2026-11-10**, mostly checked by hand by the user 2026-11-10; notes: gaslight/docs/notes/one-sheet-s6b.md | [hard] |
| S7 | [x] Play (the two roll trays are the risk) **Done 2026-11-10**, mostly checked by hand by the user 2026-11-10; notes: gaslight/docs/notes/one-sheet-s7.md | [hard] |
| S8 | [x] Features (the picker is the risk) **Done 2026-11-10**, mostly checked by hand by the user 2026-11-10; notes: gaslight/docs/notes/one-sheet-s8.md | [hard] |
| S9 | [x] Spells, then Progression. Also: a **Spellcasting check** block in Spells on both apps, showing which check this character casts with (default Spirit; each mage path names its own, detected from the class text as D13 already does), where that came from, and the override; and **"Magic" means the spellcasting check** (ruled 2026-11-10): "Magic -1" or "Magic +1" on gear adjusts whichever check the character casts with, in the shared recalcGear/parseCheckMods (scripts/check20/character.js), on both apps, with a test. **Done 2026-11-10**, not yet checked by hand; notes: gaslight/docs/notes/one-sheet-s9.md | [routine] |
| S10 | [x] Rules as one shared data model; one Rules in the VTT **Done 2026-11-10**, not yet checked by hand; notes: gaslight/docs/notes/one-sheet-s10.md | [routine] |
| S11 | [x] Quick bar, VTT only (was batch 2). Not on the Companion: the Narrator ruled it out for the phone on 2026-11-09. Pins still save with the character. **Done 2026-11-10**, not yet checked by hand; notes: gaslight/docs/notes/one-sheet-s11.md | [hard] |
| S12 | [x] Retire the Companion's old sheet code and CSS; turn the coverage gaps into failing tests **Done 2026-11-10**, not yet checked by hand; notes: gaslight/docs/notes/one-sheet-s12.md | [routine] |
| S13 | [x] **Table mood.** The Narrator sets a colour scheme for the whole table to fit the scene (a spooky forest, a flame prison, an ice castle): a few presets plus custom, stored on the room so the VTT and every Companion pick it up, optionally per scene alongside the scene's existing colour wash. It tints the app's frame and backdrop; a player's own character colours stay theirs on their sheet. Readable in light and dark through the same clamp as `accent.js`. Players can switch it off for themselves. **Done 2026-11-10**, not yet checked by hand; notes: gaslight/docs/notes/one-sheet-s13.md | [routine] |

This replaces batches 2, 8, 8b, 11c and 15 in the table below.

Decisions of 2026-11-09 that later sessions must keep:
- A character's colours are that character's theme and follow it between the VTT and the Companion (needs S2).
- Colours do not tint roll cards or anything in chat that other players see.
- Every sheet change happens on both ends. However someone wants to play, including both apps open at once, it works.
- The quick bar is for the VTT only.
- Small gaps are closed on best judgement, without asking.
- Smoke test by the Narrator on 2026-11-09: everything built that day loads and runs. Not yet tried: making a new
  character, and each system end to end. The click lists in gaslight/docs/notes/ are still open.

#### S6b: found by hand on 2026-11-10 (after S1 to S6)

The user tested with one character (Gormak Tellvine) open on the Companion and the table in the same room. Find the cause of each before changing code; several may share one cause. Tick each off here when fixed.

**Part A: faults. Fix before S7, because Play builds on all of them.**

- [x] A1. Chat reaches the table but not the Companion. Rolls, features and items sent to chat show on the VTT and never appear in the Companion's Session Chat.
- [x] A2. A player token placed on the map comes out blank: no health shown, and its values cannot be adjusted.
- [x] A3. On the Companion, Armor and Wounds do not refresh when gear is equipped or unequipped. They only caught up after a second swap.
- [x] A4. Weapons in the Companion inventory have lost their details. The edit form shows Damage, Type, Checks, Range and Properties empty, with the whole stat line sitting in Notes ("1d4 Piercing; Agility, Strength; Melee; 1 hand, Light; Bulk: 1"). Armor is mostly intact. Parse the stat line into the fields, once, in shared code, for old and new items.
- [x] A5. Equipped weapons have no clear attack roll button on the Companion. Likely follows from A4.
- [x] A6. The Narrator's view of a player sheet does not show Bio.
- [x] A7. Check: the Tank feature "Heavy" says no penalties from wearing armor, yet the sheet shows -2 on Stealth and Survival from Arcane Robes. Fix if the sheet is wrong; ask the user if the rule is unclear.

**Part B: changes the user asked for. Same on the VTT and the Companion.**

- [x] B1. "Add gear" and "Custom" move to the top of Inventory, where they are seen first.
- [x] B2. Adding gear gives a clear sign it worked (a toast and a brief highlight on the new row).
- [x] B3. "Custom" opens a window to fill in straight away, instead of adding a blank row to scroll to and open.
- [x] B4. The party pile stacks identical items. Items that differ in any value stay apart (one may be cursed). Use `sameStack`.
- [x] B5. A small Armor and Wounds readout at the top of Inventory, so a gear change shows its effect without leaving the page. Wealth moves from Bio to sit beside it.
- [x] B6. Equipping, unequipping and swapping always post a chat line, not only during a fight. Group several quick changes into one line.
- [x] B7. The paper sheet prints far fewer pages (it is 10 now; aim for 2). Reference material prints only when a "Include references" box is ticked, off by default.

**Not in S6b, noted so it is not lost:** the user finds the Companion and the VTT still look and are laid out very differently. S7 to S10 make the content and behaviour the same; they do not by themselves make the two look alike. After S12, the style pass batch must cover the shared sheet in both apps, and the user should be shown it.

#### How to run a stage (for any model or agent picking this up)

Start a fresh session with "do stage S<n> from ROADMAP.md". Then:
1. Read this section, the stage's row, and gaslight/docs/notes/one-sheet-stage0.md (gap table, host contract,
   per-section plan). Grep, do not read whole: gaslight/README.md (5,200 lines) and scripts/active-sheet.js (5,300).
2. Logic is written once in `scripts/check20/` and both apps call it. The Companion is a classic script and reaches
   shared code as `window.Check20` through `scripts/check20/bridge.js`. Never write the same rule twice.
3. Keep each file's line endings (most are CRLF; check with `file`). Bash heredocs with quotes fail on this machine:
   write helper scripts as .py files and run them.
4. CSS colours only through the variables in `styles/tokens.css`; raw hex and the old names fail a test.
5. Words: Narrator (never GM), Companion, Off-Action, Armor, ft. No em dashes in UI text or docs.
6. Anything the Companion loads: add new shared files to PRECACHE in `companion/service-worker.js` and bump its cache version.
7. Verify with `cd gaslight && npm run verify` (19 test files on 2026-11-09) and `node --check` on each classic script
   touched. Add tests for every new pure function. No browser runs are expected; write a short check-by-hand list instead.
8. Write build notes to gaslight/docs/notes/<stage>.md, tick the stage here with the date, and commit on `auth-accounts`
   with a plain sentence as the subject. Do not push, do not edit `firestore.rules` or the Firebase console, do not touch `_archive/`.
9. Tags: [routine] stages suit a cheaper model. [hard] stages want a top model, or a cheaper one working from a spec a
   top model wrote. One stage per session; parallel agents only on stages that touch different files.

### Rulings given 2026-11-12 (hand check)

Walls: a Wall tool along cell edges, doors on any wall (batch 5). Dark rooms: fully black for players until lit or seen (batch 5). Fixtures: lamps visible to players, an object palette with a Place tool, own images as props (batch 18, done 2026-11-12, not yet checked by hand; B18-fixtures.md). Iso: tall objects stand up and hide tokens behind them (batch 19, done 2026-11-12, not yet checked by hand; B19-iso-standing.md). Details in gaslight/docs/notes/batch-plan.md.

### Rulings still owed (full text in gaslight/ROADMAP.md, section 5)

D4 lighting and Observation. D7 chat log size. D8 diagonal cost. D9 token art home. D10 trade.
Class Mana replaces or adds to Spirit/2. May a player's browser receive other tokens' health.
Merchant Mana drops by 3. Phone roll behaviour. Rests. PL 0 monster has 1 wound. Narrator notes on
party entries. Second opening step cost. Custom resources on a Long Rest.
New on 2026-11-09: sight is answered (30 ft plus 5 ft per 2 Observation); a torch lights 30 ft and is optional (for Lamplight;
this is the small half of D4).

### VTT vs Companion

| Feature | VTT | Companion |
|---|---|---|
| Map, tokens, scenes, lighting | Yes | No |
| Turn order | Owns it, writes `encounter[]` | Reads it, can end own turn |
| Conditions with durations and token looks | Yes, counts them with the order | Sets and shows rounds, and rounds left in the order (batch 14b); counts only on "Round passed" |
| Journal | Yes, Narrator, party or one player, synced to the room, with a thread | Reads the party's and its own room entries, posts to threads, kept offline (batch 7) |
| Monster book, generators | In the table | Separate Narrator page |
| Undo, ruler, draw tools | Yes | No |
| Mana and casting check override | Yes | Yes (Health cog, S7; Spellcasting check block, S9) |
| Rename custom resources | Yes | Yes (S7) |
| "Ask before rolling" switch | Yes, table setting | Yes, per device in Settings (batch 14b) |
| Class feature list and edits | Carried, not shown | Yes |
| Character colour picker | No, colours arrive from the Companion | Yes |
| Cloud create for a new character | Yes, on its first save (S2) | Yes |
| Installable, works offline (service worker) | No | Yes |
| Push notifications | No | Planned (Phase 5) |
| Shared rules, roll tray, roll cards, chat, loot, gifts, polls, handouts | Yes | Yes |

**Style drift from main.css**

| | Website `main.css` | VTT + Companion (`tokens.css`) |
|---|---|---|
| Palette source | Its own `:root`, two generations: `--theme`, `--gold` (rgb, named colours) and `--dark-1`, `--theme-1`, `--gold-1` | One set: `--bg`, `--surface`, `--teal`, `--gold` |
| Values | Numbered set matches the tokens; the older set differs (`goldenrod`, `rgb(70,100,100)`) | Canonical |
| Light theme | None | Yes |
| Fonts | Candara body, Playfair Display heads | Same stack; the Companion does not load Playfair |
| Radius | `--border-radius: 10px` | 8px pointer, 14px touch, 5px inputs |
| Spacing | `--padding: .5vw`, literals | `--space-half`, `--space-1` to `--space-6` (2 to 32px); `sheet.css` and `sidebar.css` on the scale since batch 9 |
| Status colours | `red`, `pink`, `rgb(255,100,100)` | `--danger`, `--warn`, `--ok`, `--info` at AA contrast |
| Components | Deco header and rail, codex rows | Glass panels, dock windows, shared `c20-` cards |
| Focus ring | None defined | `--focus` gold ring |

The palettes already agree in value. The drift is naming, no light theme on the website, two
radius scales, and the website not sharing the card and chip components.

### Proposed /shared (file tree only)

```
shared/
  README.md
  theme/
    tokens.css            (from styles/tokens.css)
    origin-tokens.css     (from styles/origin-tokens.css)
    fonts.css             (Candara stack, Playfair Display load)
    components.css        (c20- cards, chips, pips, buttons, focus ring)
    appearance.js         (theme and text size switch)
  dice/
    dice.js               (parser, checkRoll, successCount: DC 15, one more degree per 5 over)
    tray.js
    cards.js
  rules/
    rules.js
    detect.js
    character.js
    shape.js
    conditions.js
    ranges.js
  glossary/
    loader.js             (manifest version check, cache, seed fallback)
    terms.js              (Narrator, ferns/ft, Off-Action; one word list for every app)
  firebase/
    config.js
    paths.js              (rooms/{CODE}/..., users/{uid}/...)
    schemas/
      room.js
      player.js
      board.js
      chat.js
      encounter.js
      handout.js
      journal.js
      character.js
    moderation.js
  journal/
    model.js              (entry shape, visibility: narrator | party | player:{uid})
    sync.js               (room read and write, offline cache)
    share.js              (Share and Show)
  bridge.js               (window.Check20 for classic scripts)
  tests/
```

### Batches (one session each)

| # | Batch | Tag | Waits on |
|---|---|---|---|
| 1 | Sheet quick wins: remove Level, Inventory tab, active character chip with pips and drop button, success glow | [routine] | built 2026-11-09, not yet checked by hand (notes: gaslight/docs/notes/B1.md) |
| 2 | Quick bar: pin from any row card, reorder, per character, rolls through the tray, sheet opens from the bar | [hard] | done in S11 |
| 3 | Arrival: arrival marker, "Place your tokens", nearest revealed cell fallback; walls block player movement | [hard] | done, checked by hand 2026-11-12 (notes: gaslight/docs/notes/B3-arrival.md) |
| 4 | Map stability pass: rooms, walls and doors on square and isometric, the three fixed groups, tests | [hard] | done, checked by hand 2026-11-12 (notes: gaslight/docs/notes/B4-map-stability.md) |
| 5 | Lamplight: line of sight against walls and doors, torches, remembered areas | [hard] | done 2026-11-12 with the Wall tool, not yet checked by hand (notes: gaslight/docs/notes/B5-lamplight.md) |
| 6 | Journal: Share (three audiences) and Show, rules block for per-player entries | [hard] | done, checked by hand 2026-11-12 (notes: gaslight/docs/notes/B6-journal-share.md; rules proposal for batch 16: B6-rules-proposal.md) |
| 7 | Journal: discussion thread on entries, Companion reads and writes room entries, offline cache | [routine] | done, checked by hand 2026-11-12 (notes: gaslight/docs/notes/B7-journal-sync.md) |
| 8 | Extract `/shared`: move `scripts/check20/` and tokens, bridge, tests green | [hard] | |
| 8b | One sheet, drawn once: shared section renderers for both apps | [hard] | done in S4 to S12 |
| 9 | Style pass: website loads tokens, one radius scale, Playfair on the Companion, spacing tokens | [routine] | VTT and Companion done 2026-11-11; website half waits on the user's main.css edits and colour rulings (notes: gaslight/docs/notes/B9-style.md) |
| 10 | Join link: `/j/CODE` redirect, straight-in guest join, phone offered the Companion (G6.4) | [routine] | built 2026-11-09, not yet checked by hand |
| 11 | Stances: one at a time, dropped at turn start, per-character cap, pip and pin | [routine] | done, checked by hand 2026-11-12 (notes: gaslight/docs/notes/B11-stances.md) |
| 11b | Inventory, proper: `equipped`, `fav`, `qty` in the shared shape, Equipped and Pack sections in both apps, weapon swap as an Off-Action | [hard] | built 2026-11-09, not yet checked by hand |
| 11c | Paper sheet printout from the VTT | [routine] | done 2026-11-09 and S6b |
| 12 | G3.2 Targeting | [hard] | done, checked by hand 2026-11-12 (notes: gaslight/docs/notes/B12-targeting.md) |
| 13 | Stress test tooling and a measured player cap | [routine] | go-ahead |
| 14 | Leftovers: G3.7, image To back / To front, undo gaps, durations from chips and on the Companion | [routine] | done 2026-11-11, not yet checked by hand (notes: B14a-map-items.md, B14b-durations-companion.md) |
| 15 | Player write-back per-field merge, character picker, cloud create | [hard] | done in S2, 2026-11-10 |
| 16 | Firestore rules Stage 2 (emulator run, retire the catch-all) | [hard] | health ruling |
| 17 | G6.3 README split, dead CSS sweep, worktree cleanup, Forge data fixes | [routine] | done 2026-11-11 except the Forge numbers and `isFreeStep` (rulings); notes: gaslight/docs/notes/B17-housekeeping.md |
| Later | G3.3 token art (D9), trade (D10), per-token sight from Observation and token settings (D4), chat log policy (D7), lamp flicker | | rulings |

### Stress test approach (proposal, not built)

1. `gaslight/tools/stress.mjs`: N anonymous clients (the `&guest=1` path) against the Firestore
   emulator, each listening to board, chat and players, while a scripted Narrator replays a fight:
   token drags, chat, rolls, a scene change.
2. Record per N (4, 8, 12, 20): reads and writes per minute per screen, board publish latency,
   board document size against the 1 MiB cap.
3. One live confirmation run with real browsers (Playwright, same script) to compare with the
   quota meter in Settings, Room.
4. Output: a recommended cap and a warning threshold in the lobby. Working guess until measured:
   comfortable at 8 players plus the Narrator, warn at 12. Daily reads run out before anything else.

### Dropped as stale

- The README's old phase roadmap (phases 5 to 7): replaced by `gaslight/ROADMAP.md` on 2026-10-14.
- G2.5 and G2.6: moved into G0.2 and G0.1, done.
- Shared room plan step 5, WebRTC: deferred until the free tier runs out.
- Room levels, floors, linked scenes and room transitions (old backlog line, G5.3): dropped
  2026-11-09. Flat maps only.
- Free-form Photoshop-style layers as the thing a user manages: replaced by three fixed groups.
- The Roll20 overlay: shelved 2026-11-09 and moved to `_archive/overlay/`. Its OAuth client, auto-update repo name,
  ability reminders and character quick-view tasks go with it.
- Sheet as a dock window or browser popout: passed over for the quick bar.
- Join by reading out a six-character code: superseded by the invite link.
- Dice Mode on the phone: built and rolled back, not coming back.
- "2 unmerged agent branches" (session memory, 2026-10-16): all merged 2026-10-19.

---

## RULEBOOK SITE

### Codex UI — Complete
- ✅ Species, Spells, Gear/Weapons/Armor, Unions, Curses & Diseases, Enchanted Items, Crafting, Conditions
- ✅ Progression Items page (tab on enchanted.html)
- ✅ Reference page (How To Play) rebuilt as codex sections
- ✅ Row accent color system across all codex pages (by origin/lineage/type)
- ✅ `makeCodexImage()` shared infrastructure in codex-ui.js

### Codex UI — Pending
- ❌ Gods page — keep current card/tree UI (intentionally unique)
- ✅ Monster page — accents by `_group` (verified, `monsterbook.js:201`)
- ✅ Gear page — armor / items / enchanted accents added (`gear.js`, 2026-08-25)

### Data
- ✅ unions.json (12 unions, factions array ready for subcategories)
- ✅ curses.json (6 curses, 5 diseases, full progression steps)
- ✅ progression.json (24 items — 12 origin-based, 12 class-path-inspired)
- ✅ class-new.json — `checkType` tagging complete: 135 self / 71 enemy / 15 unneeded / 8 contested. The 14 remaining blanks all have an empty `check` field (no roll), so blank is correct and QC does not flag them.
- ✅ Monsterbase attacks — scripted first pass written 2026-08-25: melee on all 185, ranged on 78, spell on 121.
  Damage scales off size + rarity on one ladder; damage type mined from each entry's own feature text, falling
  back to origin. All 384 attack types are canonical per damage.json. Backup at `data/monsterbase.pre-attacks.bak.json`.
- ❌ Monsterbase attacks — refinement pass in Shek-Forge (names are per-body-plan, so e.g. every Predator reads
  "Rending Bite"; a few mined types are off, e.g. Hellknight's Oathbrand came out Acid instead of Vozian)
- ❌ monstermod.json uses 8 damage types that are not in damage.json's canonical 17 (Arcane, Cold, Tech, Crystal,
  Chrono, Chaos, Radiant, Physical). Mods override base attacks, so these break the damage-table lookup on the card.
- ❌ Magic Items — placeholder exists in enchanted.html progression tab
- ❌ 155 species missing images

### Pages
- ❌ Downtime page — currently static HTML; merchant content should eventually move to class page
- ❌ Lore page — unknown state, may need codex overhaul

---

## SHEK-FORGE

### Complete
- ✅ Species, Class, Enchanted, Spell, Monster, Gear editors
- ✅ QC system on Species and Class (structural + AI language + terminology)
- ✅ `checkType: ally|enemy` field on class steps with auto-detect QC

### Pending
- ✅ Curses editor (`editor-curses.js`, registered as `curse`)
- ✅ checkType tagging pass complete (see Data above)
- ✅ Unions editor (`editor-unions.js`, type `union`) — pair-list widget for leaders/goods/infoAccess/factions, structural + prose QC, table mode
- ✅ Progression Items editor (`editor-progression.js`, type `progression`) — item feature + 10-step track, points/step-count QC, table mode

---

## ACTIVE SHEET APP

### Phases Complete
- ✅ Phase 1 — Core character sheet (stats, wounds, armor, class resources)
- ✅ Phase 2 — Campaign space / room identity (named rooms, cinematic entry, unread badges)
- ✅ Phase 2B — Privacy / streamer mode
- ✅ Phase 3 — Initiative as chat sub-tab (narrator tracker + player sync)
- ✅ Phase 4 — Rich chat (markdown, typing indicator, Speaking As, targeting, crit/fumble cards)
- ✅ Phase 4A — Safety & moderation (reports, bans, admins/The Seven, moderation.html)
- ✅ Phase 4D — Auto-moderation (wordlist, strike ladder, temp mutes, expiry-aware)
- ✅ Phase 4E — Chat quality / anti-spam (rate limiting, message clamping, strikethrough markdown)

### Phases Pending
- ✅ Spells panel in active-sheet — favorites, sort by origin/name/cost, Cast modal with check chips + adv/dis + Roll & Spend MN, low-mana warning
- ✅ Resource editing — MN / classRes / custom current values are tap-to-type; pills hide at max 0 (2026-08-25, SW v30)
- ❌ Phase 4B — In-session safety signals (X-card, narrator whisper to player)
- ❌ Phase 4C — LFG / room invites (lower priority)
- ❌ Phase 5 — Push notifications (FCM, service-worker, opt-in, privacy-safe content)
- ❌ Phase 6 — Persistence (multiple rooms, session log export, player sheet sync for narrator)
- ❌ Phase 7 — CSS cleanup (after features stabilize)
- ❌ Phase 8 — Visual polish (themes, animated entry screen, pull-to-refresh)
- ❌ Narrator spell/ability filtering per room — merge into the existing "Campaign Settings Overhaul" project (per-room filters), not a standalone build.

### Fixed (2026-08-01)
- ✅ Species display bug: feature page / bio header / char-creation review showed "{variation} {lineage}" (e.g. "Jungle Human") instead of "{variation} {category}" (e.g. "Jungle Orc"). Now stores `speciesOption` and displays `name + option`; old saves auto-backfill on load. (`scripts/active-sheet.js`, `scripts/create-char.js`)
- ✅ Talent/path upgrade grouping: steps named "Base: Variant" (e.g. Steadfast's "Storm Stance: Resolve") weren't nesting under their base feature card — `featFamily()` now strips the ": Variant" suffix, not just roman numerals. This pattern is used across most of class-new.json, so it fixes grouping broadly, not just Steadfast. (`scripts/active-sheet.js`)
- ✅ Mobile swipe: the panel-cycle `ORDER` array was stale (referenced a nonexistent `'spells'` panel, was missing `'journal'` entirely — swiping into "Journal" or past "Actions" toward "Journal" was broken). Fixed the list, and added swipe-to-cycle for the Features panel's Class/Equipment/Spells sub-tabs specifically (main panel swipe still governs everywhere else). (`scripts/active-sheet.js`)
- ✅ XP: confirmed reducing total XP intentionally does NOT retroactively revoke purchased path/talent steps (by design, per your call) — added a red "over budget" style when available XP goes negative, as a visual nudge only. (`scripts/active-sheet.js`, `active-sheet.css`)

### Acknowledged, not changed
- ⚠️ Devtools admin bypass: `admins/{uid}` self-create in `firestore.rules` has no server-side passcode check — the passcode in `moderation.js` is plaintext client-side "obscurity" only. Accepted as low-risk for this campaign's player base per your call; real fix would be a Cloud Function or removing self-serve entirely if it ever matters.
- ⚠️ Equipment/resources panel reorder — dropped, you vetoed it yourself (equipment page doesn't work below resources).
- ⚠️ Dice Mode — built and then rolled back same day. All the info a player needs at the table is already visible on the existing check buttons; a dedicated mode didn't add enough to be worth the extra toggle/UI surface.

### Char Creation
- ✅ Build guide: ally/enemy check split (checkType field + heuristic fallback)
- ✅ checkType tags in class-new.json filled

### Outstanding (firebase.rules)
- ❌ Paste updated firestore.rules into Firebase Console (project check20-77406) and Publish
  - ban enforcement on rooms/{code}/chat
  - bans/automodStrikes self-write rules
  - See Phase 4D in full roadmap for details

---

---

## ORIGIN OVERHAUL (in progress)

Full audit: the Origin Overhaul Pre-Flight artifact. 12 origins -> 14.

### Done 2026-08-25
- ✅ **Single source for the origin standard.** `styles/origin-tokens.css` holds every colour as a
  `--origin-*` token; `scripts/origin-colors.js` reads them back at runtime and owns the canonical
  `ORIGINS` list. Was 7 divergent copies (origin-colors, editor-class, editor-curses,
  editor-progression, editor-spell, codex-ui.css, forge-codex.css). Shek-Forge serves the real files
  at `/shared` and `/shared-styles` rather than keeping its own.
  ⚠ Do NOT declare a global `const ORIGIN_COLORS` in any Forge script — origin-colors.js loads first
  and a duplicate top-level const breaks the entire Forge.
- ✅ Spellcasting origin tabs generated by `buildOriginTabs()` instead of 13 hand-written buttons.
- ✅ **celestial -> Divine, basic -> Pure.** 113 origin/source fields (55 + 58) across 9 data files,
  plus 19 curated prose/feature-name edits. Old names kept as aliases in `ORIGIN_ALIAS` so legacy
  data still resolves. Backups in `data/.backups/_manual/pre-rename/`.
  - Celestial is ALSO a realm/plane name — "the Celestial realm", the plane of Celestia, gods'
    `location` field, `REALM_MAP` in gods.js. Those deliberately kept the old name.
  - Warswarm III's "basic spellcasting" means rudimentary, not the origin. Deliberately unchanged.
  - `monstertype.json` (legacy) still holds the old values; the aliases cover it.

### Pending — blocked on the Notion rework
- ❌ Split `life` into Malform + Death (86 fields; ~17 need a human call; Malform lands thin)
- ❌ Add Void (additive; needs 10 class steps + ~7 spells authored)
- ❌ Normalize origin casing — species/monsterbase/class-new are lowercase, spells/progression are
  Title Case, gods is mixed. Deliberately deferred so it doesn't collide with the Notion re-import.
- ❌ Decide whether monster `baseType: celestial` (a body plan, 7 monsters) renames too
- ❌ New class: Crafter

---

## NEXT PRIORITY ORDER (reviewed 2026-08-25)

**Blocked on you — I can't do these**
1. Publish `firestore.rules` to the Firebase console (project check20-77406). Auto-moderation is live against rules that were never pushed.
2. Paste the Roll20 sheet into Roll20 and test. Statically validated, never run.
3. Copy working dir → `Rulebook Project Clone` → Netlify (bump the service worker cache).

**Next up for me**
4. Normalize monstermod.json's 8 non-canonical damage types against damage.json (small, and it silently breaks card lookups today)
5. Monster attack refinement pass in the Forge — the scripted first pass is in; names and a handful of mined types need a human eye

**After that**
6. Phase 4B safety signals (X-card / narrator whisper)
7. Campaign Settings Overhaul (per-room filters)
8. Downtime / Lore codex overhaul
9. 155 species images
10. Phase 5 push notifications, Phase 6 persistence
