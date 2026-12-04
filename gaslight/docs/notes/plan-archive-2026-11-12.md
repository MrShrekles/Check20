# Plan archive, 2026-11-12

History only. The live plan is the root ROADMAP.md. This file keeps, word for word, the Gaslight section of
ROADMAP.md and the whole of batch-plan.md as they stood at commit b30b3d6, before both were trimmed.
Use it for batch specs, the S1 to S13 stage table, the S6b list, the /shared file tree and the stress test approach.

---

# Part 1: ROADMAP.md, Gaslight section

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

---

# Part 2: batch-plan.md

# Remaining batches: tasks and readiness (written 2026-11-10)

Order (from ROADMAP.md, Open work, "Read this first"): 3, 4, 5, 6, 7, 11, 12, 14, 9, 16, 13, 17.
Batch 3 is done (see B3-arrival.md). Batch 4 is done (see B4-map-stability.md). Batch 6 is done (see B6-journal-share.md). Batch 7 is done (see B7-journal-sync.md). Batch 11 is done (see B11-stances.md). Batch 12 is done (see B12-targeting.md). Next is batch 5.

How to run one: one session per batch. Give one agent the batch's spec below plus the working rules in
ROADMAP.md "How to run a stage". Then run `cd gaslight && npm run verify`, tick the batch row and its
Open work items in ROADMAP.md, and commit on `auth-accounts` with a plain sentence as the subject.
Stop if verify fails after one fix attempt, or if a batch needs a ruling this file and the roadmap
do not give.

Readiness key: **Ready** = can start now. **Needs** = waits on an earlier batch. **Blocked** = waits
on a ruling from the Narrator.

---

## Batch 4: Map stability pass [hard], Done 2026-11-11

What the code is today: free-form layers (`state.layers`, types map, draw, token, narrator) with a
panel in `scripts/layers.js` to add, delete, rename, reorder and hide them. `state.js` has
`layerForKind`, `layerAccepts`, `fixLayers`. Rooms and doors live in `state.light` (`lighting.js`):
cells keyed `cx,cy` with a region id, doors keyed by edge. Square and isometric grids share that
abstract cell and edge graph.

Tasks:
1. Keep the layer array inside saves and sync (old saves and the board document must still load),
   but fix it to exactly three groups: **Room** (map art, room floor and walls), **Fixtures**
   (doors, lamps and torches, props, drawings, labels), **Tokens**. `layerTypeFor(kind)` decides the
   group; there is no way to pick a layer.
2. Migration in `fixLayers` / scene load: every item moves to its group by kind. Items that sat on a
   Narrator-only layer keep that as a per-item flag `narrator: true`, hidden in player view, with a
   toggle on the item (context menu or token/item editor). Covered by tests on old save shapes.
3. Replace the layers panel with a three-row groups panel: show/hide and lock per group, for the
   Narrator only. No add, delete, rename or reorder. Remove the new-layer modal from `table.html`.
4. Hit testing (`hittest.js`) never makes an item unclickable for being in the "wrong" group: the
   topmost unlocked item under the pointer wins, Tokens over Fixtures over Room.
5. Audit rooms, walls and doors on both grids: room rect add/cut, `nearestEdge`, door toggle,
   wall and door drawing, `computeLight`, and batch 3's `wallBetween` / `reachable`. Fix any spot
   that only works on square. Tests: the same room-and-door map built on square and on iso gives
   the same cells, edges, lit set and reachability.
6. Notes in `docs/notes/B4-map-stability.md` with a check-by-hand list (old save opens, iso map
   with doors, Narrator-only drawing stays hidden from a player).

Open work items it ticks: "Map stability pass".

## Batch 5: Lamplight [hard], Done 2026-11-12 with the Wall tool and black dark rooms (see B5-lamplight.md)

Rulings already given: a character sees 30 ft plus 5 ft per 2 Observation; a placed torch lights
30 ft and is optional; nobody tracks fuel or carried light. Per-token sight settings stay in
"Later" (D4).

Tasks:
1. Line of sight from each party token: cells within its sight radius whose straight line from
   the token's cell centre crosses no wall edge and no closed door (walls are cell edges, so a
   grid line walk is enough; keep it cheap). Radius from Observation in ft, converted by the
   scene's `scale` (5 ft a cell by default). A token with no character uses 30 ft.
2. Lamps and torches: an item of kind `lamp` lights cells within 30 ft by the same line rule. A
   token sees a cell beyond its own sight radius if that cell is lit and in line of sight.
3. Remembered areas: cells the party has seen are stored per scene (`light.seen`, a set of keys,
   saved and synced). Seen but not currently visible draws dimmed; never seen draws dark for
   players. The Narrator has a "Forget seen" control.
4. Batch 3's "revealed" for player drops becomes visible or seen.
5. Keep the current room flood as the fallback when lighting is set to "rooms only" (a scene
   setting), so old scenes look the same until switched.
6. Tests for the line walk on square and iso, door open/closed, radius from Observation,
   remembered set. Notes `docs/notes/B5-lamplight.md`.

Rulings from the 2026-11-12 hand check (apply to batch 5):
- Walls: a **Wall tool** draws walls along cell edges, inside or between rooms; doors go on any wall (a drawn wall or a room edge). Rooms still merge when drawn over each other. Stored in `state.light` beside the cells and doors (e.g. `walls: { edgeKey: true }`), saved and synced; `wallBetween`, the light flood and the line walk all treat a drawn wall like a room edge, and a door on it opens it. Undoable like rooms (B14a `light` action). Must work on square and iso (`cellCorners`, `DOOR_EDGE`).
- Darkness: unlit and never-seen rooms are **fully black** for players (today they show dim). With task 3, seen-but-not-lit draws dimmed.
- Build after the movement and sync fix (fix-movement-sync.md) lands, since both touch `tools.js`, `lighting.js` and `arrival.js`.

## Batch 18: Fixtures [hard], Done 2026-11-12 (see B18-fixtures.md)

Rulings: lamps and torches are **visible to players** as objects (not only a light source for the Narrator); an **object palette** of placeable fixtures (torch, lamp, chest, table, barrel, pillar, statue, trapdoor, more as art allows) with a Place tool; the Narrator can drop **their own images as props** (image items with `prop: true`, B4) from the palette too. Fixtures go in the Fixtures group; per-item Narrator only applies. Decide where the palette's art comes from (drawn SVG/canvas glyphs first; the user's own images via the existing map image path).

## Batch 19: Standing objects on isometric maps [hard], Done 2026-11-12 (see B19-iso-standing.md)

Ruling: on an iso map, a tall object (pillar, wall piece, statue, a drawn shape marked tall) **stands up from the floor and hides tokens behind it**: draw Fixtures and Tokens together in one depth order by ground y (painter's order), so a token behind a pillar is covered and one in front covers it. Tokens and fixtures keep their groups for show/hide and lock; only the paint order mixes. Square maps unchanged.


## Batch 6: Journal Share and Show [hard], Done 2026-11-11 (see B6-journal-share.md)

Tasks:
1. Entry visibility: `narrator`, `party`, or `player:{uid}` (Narrator plus one player). One Share
   control sets it; one toggle shows or hides the entry. Today's code: `journal.js`,
   `journalshare.js`, `journalsync.js`.
2. **Show**: pops the entry up now for whoever it is shared with (reuse the handout popup) and
   leaves one line in chat. Remove "Send to chat" from journal entries; keep it on monster
   features, spells and generators.
3. Write the rules block for per-player entries into a proposal file
   (`docs/notes/B6-rules-proposal.md`) only. `firestore.rules` is edited in batch 16, not here.
4. Tests for the visibility filter (who sees what). Notes `docs/notes/B6-journal-share.md`.

## Batch 7: Journal threads, Companion sync, offline [routine], Done 2026-11-11 (see B7-journal-sync.md)

Tasks:
1. A small discussion thread under each shared entry (players and the Narrator post short lines;
   keep the existing per-player notes).
2. Companion reads and writes `rooms/{CODE}/journal` through shared code in `scripts/check20/`
   (no second copy of the visibility rule). New shared files go in Companion PRECACHE with a
   cache version bump.
3. Offline: a player's room entries are cached; an entry deleted while offline is cleared from
   the room when back online.
4. Tests, notes `docs/notes/B7-journal-sync.md`.

## Batch 11: Stances [routine], Done 2026-11-11 (see B11-stances.md)

Rule given: taking a stance is a half action; one stance at a time by default; it lasts until the
start of your next turn. The cap is a number on the character (default 1) with an override.

Tasks:
1. Shared logic in `scripts/check20/` (take, drop, cap check, drop at turn start), both apps call it.
2. The turn order drops the stance when that character's turn starts (`order.js` / `encounter.js`).
3. Pip on the active character chip (`charchip.js`), pinnable on the quick bar (`quickbar.js`),
   shown on the Companion's sheet.
4. Taking one over the cap is counted and announced, never refused (same pattern as weapon swap).
5. Tests, notes `docs/notes/B11-stances.md`.

## Batch 12: Targeting (G3.2) [hard], Done 2026-11-11 (see B12-targeting.md)

Tasks: from an attack or spell row, pick a token on the map; the tray shows the range in ft and the
range band (`ranges.js`); out of range is shown, never refused. Escape cancels. Tests on the range
maths, notes `docs/notes/B12-targeting.md`.

## Batch 14: Leftovers [routine], Done 2026-11-11 (see B14a-map-items.md, B14b-durations-companion.md)

Tasks: G3.7 confirm the Style dead end is gone (one click); images To back / To front; undo for
rooms, doors, panel-placed tokens, image move and lock; durations from the sheet's chips, the
Rules tab and the group card; durations visible on the Companion; Companion rename custom
resources, Mana and casting check override, "Ask before rolling" switch (logic shared through
`scripts/check20/`); player note on their own token, shown in the initiative strip and group card.
This batch is wide: split into 14a (VTT map items) and 14b (durations and Companion) if one
session cannot hold it.

## Batch 9: Style pass [routine], VTT and Companion done 2026-11-11; website half and some status colours wait (see B9-style.md)

Tasks: website loads `styles/tokens.css`, `main.css` keeps old names as aliases; Companion loads
Playfair Display; `sheet.css` and `sidebar.css` move to `--space-*`; one radius scale and one set
of status colours across website, VTT and Companion; the shared sheet looks alike on the VTT and
the Companion (side-by-side list in `sheet-parity.md`). Extend `css-tokens.test.mjs`.

## Batch 16: Firestore rules Stage 2 [hard], Blocked on the health ruling

Waits on: "May a player's browser receive other tokens' health". Once ruled: exercise the
`journal` block (batch 6 proposal), add `sheets/{uid}` (owner writes, Narrator reads), verify the
sender on gifts, retire the catch-all, run the emulator. This is the only batch allowed to edit
`firestore.rules`; deploying it is the Narrator's call.

## Batch 13: Stress test [routine], Needs the go-ahead

Plan is in ROADMAP.md "Stress test approach". Needs the Firestore emulator installed and the
Narrator's go-ahead for the live Playwright run.

## Batch 17: Housekeeping [routine], Done 2026-11-11 except rulings (see B17-housekeeping.md)

Tasks: split `gaslight/README.md` into `docs/` per subsystem (G6.3); sweep dead CSS (old Companion
modals, old-name aliases, after batch 9); remove finished worktrees under `.claude/worktrees`;
loyalty bands written once; `isFreeStep` for second opening steps; converge `dmg-table` cards.
G6.1 Forge data fixes (Skeleton and Ice Elemental PL, Summon Dragon's Whisper) need the Forge app
and the Narrator's numbers; list them, do not guess values.

## Handoff, 2026-11-11 (usage ran out)

Done today, each with a check-by-hand list in its notes: batches 4, 6, 7, 11, 12, 14a. Nothing pushed; nothing checked in a browser.

Pick up in this order:
1. Batch 14 is done and ticked. Small leftovers in B14b's "Left to do" (Narrator's note on the Companion, player note on the hover plate). The ROADMAP "VTT vs Companion" rows for renaming resources and Mana/casting overrides say "No" but both exist since S7/S9; fix them.
2. Batches 9 and 17 ran 2026-11-11 (see B9-style.md, B17-housekeeping.md). What is left of them waits on the user: the website's `main.css` (uncommitted user edits) and colour rulings, the Forge numbers (G6.1), the second opening step ruling (`isFreeStep`), and whether to delete two kept branches at `ed57d18`.
4. Batches 3, 4, 6, 7, 11 and 12 were checked by hand 2026-11-12; 14a onward still need it. Batch 5 (Lamplight) is unblocked. Batch 16 waits on the health ruling; batch 13 on the emulator and the go-ahead.

Agents in one checkout: commit with explicit paths only (`git commit -- <files>`); the user has unrelated staged deletions under `data/.backups` and other uncommitted files that must stay out of commits. Isolated worktrees failed on this machine (drive letter case).

## To do from the 2026-11-12 hand check (user's list, not started)

Hand checks are complete as far as the user wants to go; niche ones (14a, 14b, stances) are left to bug reports in play.

**Important**
- Replace "Fumble" with "Critical Failure" (or "Fail+" where space is short) everywhere: roll cards, chat, tags, docs, code labels shown to users. The user has never used the word Fumble.

**Bugs**
- Fixtures and props should draw above the darkness where they are seen (a prop over a dark cell showed a dark box around it). Decide with the B5 rule: objects in never-seen cells stay hidden for players.
- A player's thread is missing some of their own posted entries. Check whether it is the one-profile test (same uid in both windows) or a real bug (B7 thread merge, newest 40 per writer).
- Stance pip on the character chip did not show when a stance was taken (B11).
- The Narrator should be able to delete any thread entry (B7 says it can: confirm the x shows for the Narrator on every line, VTT and Companion).

**Features**
- Marquee select, then filter the selection to tokens only.
- Token editor: drop an image onto a token, with sizing (token art; ties to D9 token art home).
- Companion in a room: show the room code and the live or offline state (and an Invite button), like the table's header.
- Map batch mode: drop many images at once and each becomes its own map (scene).
- Companion mini map tab: the map as far as your token can see, or a whole-map preview; needs the Companion's navigation tightened first.
- Journal sharing as buttons: Share all, a pip per player to toggle each, Share none to clear, like the eye toggle.

**Style preference (batch 9 follow-up)**
- Keep the UI tight overall, but give rolls and attack cards room: they are the important moments, and spacing them breaks up the form-like, list feel. Do not make everything a dense list.

## Not part of finishing

Batch 8 (`/shared` move, optional), G3.3 token art (D9), trade (D10), chat log policy (D7), G2.7
hand checks (the Narrator's two browsers and devices).
