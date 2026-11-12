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
