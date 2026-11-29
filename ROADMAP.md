# Check20 / ARC20 roadmap

Single plan for the repo. Trimmed 2026-11-12, reviewed 2026-11-28. Terse on purpose: one line per item.
Old wording, batch specs and stage tables: `gaslight/docs/notes/plan-archive-2026-11-12.md`.
Decision history G0 to G4: `gaslight/ROADMAP.md` (history only).

Key: `[ ]` open, `[x]` done, `[B]` blocked on a ruling (see Rulings owed), `[P]` parked.
Notes path prefix: `N/` = `gaslight/docs/notes/`.
Names: VTT = `gaslight/`. Companion = `companion/` + `scripts/active-sheet.js`. Website = root pages + `styles/main.css`. Forge = `shek-forge/` (own repo). Roll20 = `roll20/`.

---

## 1. GASLIGHT VTT + COMPANION

Direction (2026-11-09): solid and usable over clever. Flat maps, simple rooms, square and iso both stable. A table, not a map maker.
Branch `auth-accounts`, not pushed. Verify: `cd gaslight && npm run verify` (179 modules, 60 test files, all pass 2026-11-28).

### 1.1 Open: to do (user's list from the 2026-11-12 hand check, work this first)

Bugs
- [x] Stance pip (2026-11-17): the chip pip worked (user's screenshot); what was missing was a mark on the map token. Tokens now wear a gold stance disc on the left edge (first letter, or a count; orange over the cap) and the hover plate names it. `render.js`.

Features
- [x] Sheet window, phase 1 (built 2026-11-17, notes N/s14-sheet-window.md; the Narrator's read-only View sheet window still has its own frame; designed with the user 2026-11-17): the rail of icon buttons becomes one window with the Companion's tabs (Play, Features & Inventory, Rules, Progression, with their inner tabs), Wounds, Armor, Mana and class resource at the top of every tab, collapse, dock or float, fade while the map is used. One window for a player, as many as needed for the Narrator. Design `docs/plans/sheet-window-design.md`; spec S14.
- [x] Bulk limit is 1 + Strength check, never below 1 (built 2026-11-17, rulings.test.mjs). `bulkStatus()` in `scripts/check20/character.js`, its tests, the reference page line. Spec S15 step 1.
- [x] Bags add to the Bulk limit instead of taking bulk off (built 2026-11-17, with a Carry field in the item editor): the data is done (bags have `carry`, bulk 0, so bags do nothing until this is built); old saves with negative bulk read as carry. Spec S15 step 2.
- [x] (built 2026-11-17) Inventory top shows Bulk (carried / limit, with the Pinned and Exhaustion warning) beside Armor, Wounds and Wealth; the Pack header drops it. Spec S15 step 3.
- [x] (built 2026-11-17) Hands moves under a cog at the right of the Equipped heading. Spec S15 step 4.
- [x] Sheet window, phase 2 (built 2026-11-17, notes N/s14-sheet-window.md): pop the sheet out into its own browser window for a second screen; the roll tray opens centred on the sheet. Spec S14, after phase 1.
- [x] Token editor: drop an image onto a token, with sizing (built 2026-11-17, notes N/s1-token-art.md). Spec S1 (with R14).
- [P] Companion mini map tab. Late-stage idea (ruled 2026-11-17); where it fits is open. Spec S9.
- [B] Loyalty (2026-11-25): party and contact loyalty per character, loyalty scenes, Rally, Got Your Back, Call in a Favor; scene tables in their own JSON on Worldbuilding, with variables and plain d6 copies. Draft `docs/plans/loyalty-draft.md`, spec S16. Waits: the Loyalty questions in 1.3 (S6 is done).

Hand check of 2026-11-27 (user's list)
- [x] PRIORITY Companion chat (fixed 2026-11-27): the phone sent fine but never showed its own posts. The table's chat cleaner rebuilt `serverTimestamp()` into a plain map, so every table message since 2026-09-27 stored a map for `postedAt`; Firestore sorts a map above every timestamp, so they filled the phone's newest 60 in random order. The table now writes the time outside the cleaner, and every reader uses `roomChatQuery()` (scripts/firebase.js), which skips a message with no real time. Old table messages drop off the phone's list. Check: post from the phone; it shows at the top within a second.
- [x] Sheet tabs: the reading face (Atkinson Hyperlegible) and the Companion's nav icons; icons only when the window is narrow. `sheet.js`, `sheettabs.js`.
- [x] Movement and Low light: a cog at the right of their row opens the Health drawer at Move mod (the bonuses were already there, under the Health cog).
- [x] Settings, tool panels and Map panel hints cut to one short line each.
- [x] Iso walls and standing drawings end round (`render.js`, `fixtureart.js`). Check by eye.
- [x] Token card: Kit button gone (Sheet opens the same tabs); the note folds shut with its first words showing; Narrator only (Narrator's screen only, as before) is greyed until ticked.
- [x] Style panel: Picture button beside Edit token.
- [x] Item editor: short fields three or more across when wide (`.gefields` auto-fill grid), labels and hint shortened.
- [x] Iso diagonals: not a bug. On a diamond grid a diagonal is the cell touching at a corner (straight left, right, up or down on screen): two are 15 ft. Two steps along diamond edges are a straight line, 10 ft. Pinned in `rulings.test.mjs`.
- [x] Dotted circle on a token: white dots = pointer over it or pointed at from the order; Narrator-colour dashes hugging the edge = Narrator only; accent dashes = selected. No change.
- [x] Batch map drop: progress strip and "Loading map 2 of 5" toasts (`addMapScenes`).
- [x] A character's token keeps its picture, mark and colour in every scene (`carryLooks`, tokenart.js; on scene switch and when placed). Monster tokens stay per scene.
- [x] Journal Show and handouts open centred: the table's `* { margin: 0 }` reset had removed the dialog's centring (`dialog:modal` in base.css).
- [x] Equipped items on the token card (settled 2026-11-28: weapons only, Check button gone; the quick bar has the rest): trial built 2026-11-27, every equipped item two to a row (slot icon, name, damage or Armor); weapons attack, the rest open Inventory. Replaces the three attack buttons.
- [x] Token card header (2026-11-28): Narrator only is an eye beside the name (struck and gold when on; also on the monster and plain token cards), a burst icon opens the damage box (Enter applies, Escape shuts), Armor and Wounds side by side. Check by eye.
- [B] Monster and plain token cards to match the character card: Armor and Wounds side by side, damage as the header icon. Their Wounds row has a max box, so it may need its own layout. Waits on the user's look at the character card.

Hand check of 2026-11-28 (user's list; 1 to 14 and 17 passed)
- [x] Damage Apply on the token card is red.
- [x] Style panel: Narrator only gone for tokens (the eye on the card has it); drawings, text and fixtures keep it there.
- [x] Item editor: Range is a dropdown (the six ranges the data uses), Checks a dropdown of boxes (several allowed; a value that is not a check, like Physical, is kept).
- [x] Handout pop-up: the table wears the Companion's look (gold kicker, rule under the title, full-width gold Close), both in the heading face.
- [x] Settings: "Snap panels to the sides" (`dockSnapOn`, dock.js); off, a dragged panel floats where dropped.
- [x] Rules tab: the Action Economy glossary entries have no pin.
- [ ] Still the user's: S6 glossary check (item 15), quick-bar re-pins (16), `docs/plans/hand-check-2026-11-15.md` leftovers (19).

Model queue (2026-11-28): everything above is done, blocked or the user's. Work these in order; each needs no ruling.
- [x] Glossary tips on the filled lists (checked 2026-11-28, no change): `tooltips.js` does not bind once; a MutationObserver decorates anything added later, and a fill before it starts is caught by its first whole-page pass, so the How To Play lists get tips. The sidebar never has tips: `#sidebar-placeholder` is skipped as site chrome (since the baseline), for every sidebar list, not just these. Lift that skip only if the user wants tips in the sidebar.
- [ ] Em dashes in developer docs: about 510 in 26 `.md` files under `gaslight/docs/` and `docs/` (S11 left them). Replace with a colon, comma, full stop or parentheses as the sentence needs. Skip `_archive/`, `gaslight/ROADMAP.md` (history) and `docs/plans/plan-archive*`. One commit per folder.
- [ ] Monsterbase attacks refinement (section 2): in `data/monsterbase.json`, give repeated attack names (every Predator's "Rending Bite") names that fit each base, and fix mined damage types that clash with the creature (Hellknight's Oathbrand: Acid to Vozian). Damage types only from `data/damage.json` (`monster-damage.test.mjs`). Bump `data/manifest.json`. List every change in N/monsterbase-attacks.md for the user.
- [ ] Monster token art from the book: the Forge monster schema already has an optional `art` field (none filled yet). When a monster from `data/monsterbook.json` is dropped (`gaslight/scripts/monsters.js`), use its `art` as the token picture if set, the way a picture set in the Style panel is stored. Test in `s1-token-art.test.mjs`. The user then fills `art` in the Forge: one permanent place for every room.
- [ ] Companion Phase 4B (section 3), design only: a one-page proposal in `docs/plans/safety-signals.md` (X-card, Narrator whisper to one player): what exists already in chat and rooms, two layouts, Firestore cost. Do not build; tick when written and say it waits on the user.

### 1.2 Open: carried over

- [x] S6 one copy of the action list (built 2026-11-27): the glossary gained Stealth, Disarm, Pick up an Item, Use an Object, Switch Weapons; Provoke and Demoralize moved into its Off-Actions (Demoralize worded as one). The How To Play page and the sidebar fill their Actions, Half-Actions and Off-Actions from it (`scripts/glossary-lists.js`), and the chat's Rules list rebuilds those three groups from it at load (`refActionsFrom`, chat-cards.js; the hand list is the offline fallback). Check: change one glossary definition; How To Play, the sidebar and the Companion Rules tab all show it after a reload. A quick-bar pin on Pick Up Item or Administer Potion may need re-pinning (renamed to the glossary's names).

- [ ] G3.7: click through the Style panel once, then delete the line under "Known to be missing" in `gaslight/docs/testing.md`.
- [ ] Light theme check of generator colours and chat cards (by hand).
- [x] Batch 9, website half (built 2026-11-21 with S3, notes N/s3-colours.md):
- [x] One radius scale and one status colour set on the website too (built 2026-11-21, notes N/s3-colours.md): 117 corners on the scale, the danger reds folded; the reference outcome ladder and medicine greens kept.
- [x] Sweep old-name CSS aliases (done 2026-11-21): 534 uses on the website moved to the token names, main.css and gaslight base.css drop the aliases; the monster and gods page themes now redefine the tokens in their scope. css-tokens.test.mjs fails on an old name.
- [x] Batch 16, Firestore rules Stage 2 (built 2026-11-21, NOT published; notes N/s7-firestore-rules.md; `npm run test:rules`, 102 checks in the emulator):
- [B] Batch 13, stress test and player cap (plan in the archive). Waits: Firestore emulator and go-ahead. Working guess: fine at 8 players, warn at 12.
- [B] G6.1 Forge data: Skeleton and Ice Elemental PL, Summon Dragon's empty Whisper. Fields in N/B17-housekeeping.md. Waits: numbers.
- [P] Batch 8, `/shared` folder move (optional; tree in the archive). See section 7 if the folder restructure goes ahead.
- [P] Lamp flicker.

### 1.3 Rulings

Still owed (the user decides; nobody else)
- Skeleton and Ice Elemental (PL 6, checks 6 and 6): PL 12, or checks 3 and 3? (R23; a test holds them on a waiting list.)
- Five class paths list their steps out of order in `data/class-new.json` (Titanblood, Tactician, Ashscale, Luminary, Nightshade; `python tools/audit/data.py` shows them; spec S13): is the position in the list the intended order?
- Item origins the user may still change: Somnolent Sconce (Arcane), Hearth-Beacon (Divine), Elixir of Rebirth (Death), Sending Stones (Nature), Storm Line (Chaos).
- Glossary: keep or drop Morale Check (Demoralize stays, as an Off-Action). Is the glossary a quick reference (recommended) or the full rules? Throw as an Off-Action for a non-Hefty item: idea, not ruled.
- Bags (added 2026-11-17 as negative bulk, all of them count, total floors at 0): do two bags stack, or only the biggest? Must a bag be worn? Is the Hefty Pack Hefty? (Bulk limit settled 2026-11-17: 1 + Strength check, and bags add to it; spec S15.)
- Summon Dragon's Whisper effect text (user will write it; a placeholder is fine until then).
- Seven species images that match no species: list them, then ignore for now.
- Loyalty (draft 2026-11-25, spec S16), recommended answer in brackets: (1) Spending lowers the one number, so a 3-point favor drops a Devoted (+5) contact to Friendly (+2)? [yes, as written] (2) Retire the party panel's shared room tracks, each character keeping their own and the Narrator seeing a grid? [yes; nothing saved to move] (3) Clearing the Air gives Advantage to Help or Rally, but neither rolls: what should it give? [your next Help on them gives +2] (4) A one-on-one scene is one roll by whoever picked the scene, both gain on a success; in a group each roller gains on their own success only? [yes] (5) The NPC generator's loyalty word includes Conflicted and Opportunistic: rename it Disposition? [yes] (6) Party glossary says party members always treat each other as loyal friends, but party loyalty starts at 0: reword to never below Neutral? [yes]
- Full text of older D items: `gaslight/ROADMAP.md` section 5.

Settled rulings, with where each lives in code: `.claude/brain/rulings.md`. What was built on 2026-11-15 and how to check it by hand: `docs/plans/hand-check-2026-11-15.md`.

Given 2026-11-15, still to build
- [x] (built 2026-11-17) R14 Token art lives in token settings, with an image gallery (every stored file with its size, and delete unused). Covers "drop an image onto a token" in 1.1. Spec S1 in `docs/plans/build-specs.md`. D9 closed.
- [x] R15 Undo (checked 2026-11-21): every map change was already recorded except a drag the browser cancels (touch scroll, focus lost), which kept the change with no undo and blocked Ctrl+Z; now it ends like a release. What is and is not undoable: `gaslight/docs/interface.md`, "Undo covers". Spec S2.
- [x] (built 2026-11-21, notes N/s3-colours.md) R16, R17, R19, R20 Colours:
- Specs for every open build job: `docs/plans/build-specs.md` (S1 to S16. Built: S1 to S3, S5 to S8, S10 to S12, S14, S15. Wait on rulings: S4, S13, S16. Parked: S9).
- [P] R22 Stress test (batch 13): not now.
- [B] R23 A monster's two checks always sum to its PL: now tested (`gaslight/tests/rulings.test.mjs`), with Skeleton and Ice Elemental (PL 6, checks 6 and 6) on an allow-list until ruled: PL 12, or checks 3 and 3? Then fix `data/monsterbook.json`, empty the allow-list, add the Forge QC check (spec S4).
- [x] Item origins follow-up (built 2026-11-17, notes N/s5-item-origins.md): shown on the gear pages, the enchanted page and the sheet inventory, with filters. Forge schema and QC (own repo) and vehicles not done. Spec S5. Unsure picks for the user: Somnolent Sconce (Arcane), Hearth-Beacon (Divine), Elixir of Rebirth (Death), Sending Stones (Nature), Storm Line (Chaos).

### 1.4 Done

Hand check: user finished 2026-11-12; anything not marked "checked" comes back as a bug report.

| When | What | Notes (N/) | Hand |
|---|---|---|---|
| to 2026-11-09 | G0 one experience, G1 map, G2 live, G3.1/3.4/3.6, G4 durations, rest, end-of-fight, handout; quota meter; 17 review fixes | G0.2 to G3, review-fixes | smoke |
| 2026-11-09 | B1 sheet quick wins (chip, glow, Level removed) | B1 | no |
| 2026-11-09 | B10 join link, `/j/CODE`, guest join, phone offered Companion | B10-join-link | no |
| 2026-11-09 | B11b inventory proper (equipped, fav, qty), Give, Take, item history | B11b | no |
| 2026-11-09 | Narrator views a player's sheet; sheet parity; paper sheet; character colours | narrator-sheet-view, sheet-parity, paper-sheet, character-colours | no |
| 2026-11-10 | One sheet S1 to S13: shared sheet sections in both apps, live two-way sync, one Rules, quick bar (VTT only), table mood | one-sheet-s1 to s13, stage0 | S1 to S8 mostly |
| 2026-11-10 | B3 arrival spot, "Place your tokens", walls hold players | B3-arrival | checked |
| 2026-11-11 | B4 three fixed groups, per-item Narrator only, iso doors | B4-map-stability | checked |
| 2026-11-11 | B6 journal Share and Show | B6-journal-share | checked |
| 2026-11-11 | B7 journal threads, Companion reads room journal, offline | B7-journal-sync | checked |
| 2026-11-11 | B11 stances | B11-stances | checked (pip bug open) |
| 2026-11-11 | B12 targeting, range in the tray | B12-targeting | checked |
| 2026-11-11 | B14a To back / To front, undo gaps | B14a-map-items | skipped |
| 2026-11-11 | B14b durations from group card, Companion settings ("Ask before rolling"), player token notes | B14b-durations-companion | skipped |
| 2026-11-11 | B9 style pass, VTT and Companion only | B9-style | no |
| 2026-11-11 | B17 README split into `gaslight/docs/`, worktrees removed, dead CSS, dmg-table, loyalty bands | B17-housekeeping | no |
| 2026-11-11 | Follow-ups: hover plate notes, live target readout, thread search, CSS sweep | sections in B7, B12, B14b, B17 | no |
| 2026-11-12 | Fixes: movement and sync, table UI, character creation, chat restyle (`styles/chat.css`) | fix-movement-sync, fix-table-ui, fix-creation, chat-style | partly |
| 2026-11-12 | B5 Lamplight: line of sight, Wall tool, seen memory, black dark for players | B5-lamplight | no |
| 2026-11-12 | B18 fixtures: Place palette, lamps visible to players, own images as props | B18-fixtures | no |
| 2026-11-12 | B19 iso standing objects, depth order with tokens | B19-iso-standing | no |
| 2026-11-17 | S11 no em dashes in UI text (45 strings rewritten, 2 GM to Narrator in data); `words.test.mjs` guards it; developer docs still have about 400, left | words.test.mjs | no |

Earlier batch numbers folded elsewhere: 2 = S11, 8b = S4 to S12, 11c = paper sheet, 15 = S2.

### 1.5 Decisions that stand

- A character's colours follow it between VTT and Companion; they never tint roll cards or shared chat.
- Every sheet change happens on both ends; both apps open at once must work.
- Quick bar is VTT only.
- Paper play is first class: no rule that only works digitally (a shield takes a slot, not a hand).
- Small gaps are closed on best judgement, without asking.
- Sight: 30 ft plus 5 ft per 2 Observation. A torch or lamp lights 30 ft, optional. No fuel, no carried light.
- Stance: half action, one at a time (cap on the character, default 1), ends at the start of your next turn.
- Over-cap actions (weapon swap, extra stance) are counted and announced, never refused.
- UI: tight overall, rolls and attack cards get room. Chat is soft, low contrast, dyslexia friendly.

### 1.6 VTT vs Companion

| Feature | VTT | Companion |
|---|---|---|
| Map, tokens, scenes, lighting | Yes | No |
| Turn order | Owns it, writes `encounter[]` | Reads it, can end own turn |
| Condition durations | Counts with the order | Sets and shows rounds; counts only on "Round passed" |
| Journal | Narrator, party or one player; synced; threads | Reads party and own room entries, posts to threads, offline |
| Monster book, generators | In the table | Separate Narrator page |
| Undo, ruler, draw tools | Yes | No |
| Quick bar | Yes | No (ruled out) |
| Shared sheet (Play, Features, Inventory, Spells, Progression, Bio, Rules), colours, Mana and casting override, resource rename | Yes | Yes |
| "Ask before rolling" | Table setting | Per device |
| Installable, offline | No | Yes |
| Push notifications | No | Planned (section 3) |
| Roll tray, roll cards, chat, loot, gifts, polls, handouts | Yes | Yes |

Website style drift: `main.css` has its own `:root` with two generations of names, no light theme, `--border-radius: 10px`, raw status colours, no focus ring. VTT and Companion use `styles/tokens.css`. Values mostly agree; the drift is naming. Fix = batch 9 website half.

### 1.7 Working rules

One copy only: `CLAUDE.md` (rules) and `.claude/brain/pitfalls.md` (traps). Work in flight: `.claude/brain/now.md`.
Per job: tests for new pure functions, run verify, notes in N/<name>.md with a check-by-hand list when the work needs explaining, tick the item here, commit.

### 1.8 Dropped

README phases 5 to 7. WebRTC. Room levels, floors, linked scenes, transitions. Free-form layers. Roll20 overlay (in `_archive/overlay/`). Sheet as dock window or popout. Join by spoken code. Dice Mode on the phone.

---

## 2. WEBSITE RULEBOOK

Done: codex UI on Species, Spells, Gear, Weapons, Armor, Unions, Curses, Enchanted, Crafting, Conditions, Progression Items, Reference; row accents; `makeCodexImage()`; monster and gear accents. Gods page keeps its own card and tree UI on purpose.

Data
- [x] `monstermod.json` damage types (2026-11-17, ruled: the normal types only): Cold to Ice, Radiant to Solar, Chaos to Vozian, Crystal to Piercing, Tech to Impact, Physical to Slashing, Arcane and Chrono to Psychic. `monster-damage.test.mjs` holds both monster files to `damage.json`.
- [ ] Monsterbase attacks, refinement pass in the Forge: names repeat per body plan (every Predator reads "Rending Bite"); a few mined types are off (Hellknight's Oathbrand came out Acid, should be Vozian).
- [ ] Magic Items: placeholder in `enchanted.html` progression tab.
- [ ] 155 species have no image.

Pages
- [x] Downtime (2026-11-21): the merchant content (reputation tiers, hooks, quests, party role, activities, guild table) moved unchanged to the class page, a closed box under the Merchant tab (`<template id="class-extra-merchant">`); Downtime keeps a link. `class.html#merchant` (and the class list links) open that tab. Downtime itself is still static HTML.
- [x] Lore (checked 2026-11-21): two hand-written cards (Eye Knobbler, Demon Orders), too few for the codex treatment. Fixed: the card's shadow (a typo), an empty 40vw column squeezing the card, raw [[2d6]] now a dice badge (the Roll20 copy still writes the roll), two old dashes turned hyphens, game terms capitalised so tooltips fire, Confusion to Confused. Its rules questions (Disoriented, R23) dropped: the user set the Lore page aside.

Performance (from `docs/plans/PERF-ROADMAP.md`, 2026-10-22; P2 to P5, P9, P11, P14 done)
- [x] P1 / S12 (2026-11-17): `tools/shrink-images.py` (Pillow) made 141 WebP copies in `assets/web/` (about 206 MB of originals to 5 MB; pixel art kept sharp, the splash at 2000 px). Species pictures (site, Companion creator, VTT and sheets) and the splash, lore, reference and monster images use them; originals untouched. Check: species, index, lore, reference, monster pages and the creators show every picture.
- [x] P6 (2026-11-15): every head script on crafting, enchanted, gear, gods, monster, reference, spellcasting, unions and worldbuilding is deferred; the ones that blocked moved to the front so they still run first, in the same order. Check: each page loads and filters work; worldbuilding generators roll.
- [P] P7 Netlify cache headers (needs a sit-down; pairs with P1 content hashes).
- [x] P8 (2026-11-15): `data/search-index.json` (779 entries, 378 KB) built by `tools/build-search-index.mjs` from search.js's own SOURCES; the page falls back to the 9 files if it is missing; a test fails while it is stale. Check: index.html search finds a spell, a weapon and a class.
- [ ] P10 Service worker for the rulebook (after P7).
- [x] P12 (2026-11-15): only `.box-button` grows on hover now; every button keeps the hover colour.
- [ ] P13 Lighthouse baseline on index, species, monster, spellcasting.

---

## 3. COMPANION (older phase list)

Done: Phase 1 core sheet; 2 rooms; 2B privacy; 3 initiative; 4 rich chat (crit and Critical Failure cards); 4A moderation; 4D auto-moderation; 4E anti-spam; spells panel; resource editing.

- [ ] Phase 4B: in-session safety signals (X-card, Narrator whisper to a player).
- [ ] Phase 4C: LFG and room invites (low priority).
- [ ] Phase 5: push notifications (FCM, opt-in, privacy-safe content).
- [ ] Phase 6: persistence (multiple rooms, session log export). Session log export done 2026-11-15 on the table (Save log in the dice tray, shared `check20/chatlog.js`); multiple rooms still open.
- [ ] Phase 8: visual polish (themes, animated entry, pull-to-refresh).
- [ ] Per-room spell and ability filtering: part of Campaign Settings Overhaul, not standalone.
- [ ] Publish `firestore.rules` to the Firebase console (project check20-77406): ban enforcement on room chat, bans and automodStrikes self-write. The user's job.

Accepted, not changing: `admins/{uid}` self-create has no server-side passcode check (low risk for this player base). XP reduction does not revoke bought steps (by design; red "over budget" only).

---

## 4. FORGE (`shek-forge/`, own repo)

Done: editors for Species, Class, Enchanted, Spell, Monster, Gear, Curses, Unions, Progression; QC; `checkType`. `docs/plans/FORGE-ROADMAP.md`: 55 of 55 tasks ticked (2026-10-13). `docs/plans/FORGE-UI-PROPOSAL.md`: built 2026-10-15 (the Forge code cites it by name). God tiers: built 2026-11-05 (`scripts/god-tiers.js`).

- [ ] By-eye check of the Forge UI overhaul (never looked at in a browser).
- [ ] Gods linking (God Ranks pickers, tree field, unlinked badge): built 2026-11-10, uncommitted.

---

## 5. ORIGIN OVERHAUL (12 origins to 14)

Done 2026-08-25: one source for origin colours (`styles/origin-tokens.css`, `scripts/origin-colors.js`); celestial to Divine, basic to Pure (old names kept in `ORIGIN_ALIAS`).
Keep: no global `const ORIGIN_COLORS` in any Forge script (breaks the Forge). "Celestial" stays as a realm name. Warswarm III's "basic spellcasting" is not the origin.

Blocked on the Notion rework
- [B] Split `life` into Malform and Death (86 fields, about 17 need a human call).
- [B] Add Void (10 class steps and about 7 spells to write).
- [B] Normalise origin casing across data files.
- [B] Does monster `baseType: celestial` (7 monsters) rename too?
- [B] New class: Crafter.

---

## 6. USER'S OWN JOBS (cannot be done by a model)

1. Publish `firestore.rules` to the Firebase console.
2. Paste the Roll20 sheet into Roll20 and test (statically checked, never run). Parked with section 8.
3. Copy the working folder to `Rulebook Project Clone` for Netlify, with a service worker cache bump.
4. The rulings in 1.3.

---

## 7. REPO CLEAN-UP (proposed 2026-11-12, nothing deleted yet)

See the clean-up plan given in chat on 2026-11-12. Steps, in order of risk:
- [x] A. Removed files nothing loads (2026-11-15): 7 scripts, 3 pages incl. hexgen.html, 1 component, scratch css, 2 worksheets, rules backup. Kept companion analytics + moderation pages (ruled).
- [x] B. Finished plan files moved from the root to `docs/plans/` (2026-11-15). The Forge's `checks/README.md` still points at `../../FORGE-UI-PROPOSAL.md` (own repo, not touched).
- [x] C. Unused art (2026-11-15): 34 images listed with a suggested page each in `docs/plans/unused-art.md`. Nothing placed yet; the user picks.
- [x] D. Unused CSS (2026-11-15): 112 rules trimmed or removed across 10 stylesheets, 680 lines. Left: the Roll20 export (used inside Roll20) and `c20-s1..4` (built as `c20-s${n}`). Check: species, monster, worldbuilding pages and the Companion sheet look the same.
- [ ] E. Folder restructure: each app owns its scripts and styles; shared code, data and assets stay single. Website pages may move into `website/` (Netlify reconfig is fine, ruled 2026-11-12). Target: `gaslight/`, `companion/`, `website/`, `shek-forge/` each with own `scripts/` and `styles/`; `shared/`, `data/`, `assets/`, `admin/` at the root.

Ruled 2026-11-12: nothing is pushed or published until the current campaign ends. Never touch the `Rulebook Project Clone` folder. Planning only this week.

---

## 8. ROLL20 SHEET (`roll20/`)

Moved out of the Forge 2026-11-25. Working files and the old phase plan: `roll20/README.md`. The website's download, `downloads/roll20/`, is a different build. Parked until the VTT, Companion and print sheet are done (user, 2026-11-25): it needs hand checks inside Roll20.

- [P] Overhaul to current rules: Advantage is d20+4 and d20 (the sheet rolls 2d20kh1), Critical Failure wording, Bulk and bags, Off-Actions, Loyalty, item origins. Then the README's Phase 1 live test in a throwaway Roll20 campaign.
- [P] When it passes, replace the download copy in `downloads/roll20/` and its links on `downloads.html`.
