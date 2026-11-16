# Check20 / ARC20 roadmap

Single plan for the repo. Trimmed 2026-11-12. Terse on purpose: one line per item.
Old wording, batch specs and stage tables: `gaslight/docs/notes/plan-archive-2026-11-12.md`.
Decision history G0 to G4: `gaslight/ROADMAP.md` (history only).

Key: `[ ]` open, `[x]` done, `[B]` blocked on a ruling (see Rulings owed), `[P]` parked.
Notes path prefix: `N/` = `gaslight/docs/notes/`.
Names: VTT = `gaslight/`. Companion = `companion/` + `scripts/active-sheet.js`. Website = root pages + `styles/main.css`. Forge = `shek-forge/` (own repo).

---

## 1. GASLIGHT VTT + COMPANION

Direction (2026-11-09): solid and usable over clever. Flat maps, simple rooms, square and iso both stable. A table, not a map maker.
Branch `auth-accounts`, not pushed. Verify: `cd gaslight && npm run verify` (166 modules, 49 test files, all pass 2026-11-12).

### 1.1 Open: to do (user's list from the 2026-11-12 hand check, work this first)

Important
- [x] Replace "Fumble" (2026-11-15): internal value and classes now `critfail`, tag reads "Fail+", toast says "critical failure", goblin name "Fumble" is "Bungle". Forge Roll20 ROADMAP (own repo) untouched.

Bugs
- [x] Fixtures and props draw above the darkness where seen (2026-11-15, `render.js`: for a player in the dark, Fixtures and Tokens paint after the black). Check: prop in a remembered cell shows clear; prop in a never-seen cell stays hidden; iso pillars still in front of tokens.
- [x] A player's thread misses own posts (2026-11-15): real race. Each post wrote back the list the screen last read, so one uid on two screens (one-profile test, or VTT plus phone) dropped lines. Now `postThread` adds by arrayUnion (`threadAdd`, journalthread.js). Check: post fast from two windows of one profile; every line stays.
- [ ] Stance pip on the character chip did not show (B11). Code read 2026-11-15 finds no cause: useStance -> host.changed -> renderRail -> charchip draw, stancePip reads ch.stances, CSS fine. Needs one browser look (console: `Check20` stancePip on the active char after taking Guard).
- [x] Narrator can delete any thread line (2026-11-15): VTT shows the x on every room line for the Narrator (not on kept lines of an unshared entry, not in Player view); Companion is player-only, own lines. Removal now by arrayRemove (`threadDrop`) so it cannot drop a fresh post.

Features
- [x] Marquee select, then filter to tokens only (2026-11-15): marquee existed; group card now has "Tokens only (n)" when the selection is mixed (`groupcard.js`). Check: box a token, a lamp and a drawing; press it; one token left opens its card.
- [ ] Token editor: drop an image onto a token, with sizing (ties to D9).
- [x] Companion in a room (2026-11-15): top bar strip with a live/connecting/offline pip (`roomLink`, check20/invite.js), the code (tap copies) and Invite (share sheet, else copy). Check: phone in a room, airplane mode turns the pip red; Invite shares a /j/ link; long names still fit.
- [x] Map batch mode (2026-11-15): drop (or pick) several images on the table and each becomes its own scene, named from its file (`mapbatch.js`, `addMapScenes` in scenes.js). One image still goes on the open scene. Check: drop 3 maps alone and in a room; 3 scenes, each with its map centred, first one open.
- [ ] Companion mini map tab (what your token sees, or whole-map preview). Needs Companion navigation tightened first.
- [x] Journal sharing as buttons (2026-11-15): Share all, a pip per player (initials, name on hover), Share none; one at a time, lit = who reads it. Several chosen players at once would need a new visibility model and rules (batch 16). Check: in a room, each button moves the entry and the toast says so.

### 1.2 Open: carried over

- [x] Inventory and sheet view follow-ups (2026-11-15): pile Give hands over the count; Narrator pile entries read "from the Narrator"; sheet view lists every feature and each spell's cost and effect (`sheetDataFrom`); End session and Close room clear sheet copies (narrator.js); VTT Leave deletes the player's copy. Check: give 3 of a stack; open a sheet copy and see class features; end a session and the copies go.
- [ ] G3.7: click through the Style panel once, then delete the line under "Known to be missing" in `gaslight/docs/testing.md`.
- [ ] Light theme check of generator colours and chat cards (by hand).
- [ ] Batch 9, website half: website loads `styles/tokens.css`, `main.css` keeps old names as aliases then drops them. Waits on the user's uncommitted `main.css` edits and [B] colours. Alias block ready in N/B9-style.md.
- [ ] One radius scale and one status colour set on the website too (VTT and Companion done). [B] colours.
- [ ] Sweep old-name CSS aliases (after the website loads tokens).
- [ ] Batch 16, Firestore rules Stage 2: exercise the `journal` block (N/B6-rules-proposal.md), add `sheets/{uid}` (owner writes, Narrator reads), verify gift sender, retire the catch-all, emulator run. Only batch allowed to edit `firestore.rules`. Health ruling given (R10); build R10 first.
- [B] Batch 13, stress test and player cap (plan in the archive). Waits: Firestore emulator and go-ahead. Working guess: fine at 8 players, warn at 12.
- [B] G6.1 Forge data: Skeleton and Ice Elemental PL, Summon Dragon's empty Whisper. Fields in N/B17-housekeeping.md. Waits: numbers.
- Token art, trade, chat log and sight are ruled: see R14, R13, R12, R9 in 1.3.
- [P] Batch 8, `/shared` folder move (optional; tree in the archive). See section 7 if the folder restructure goes ahead.
- [P] Lamp flicker.

### 1.3 Rulings

Still owed (the user decides; nobody else)
- Summon Dragon's Whisper effect text (user will write it; a placeholder is fine until then).
- Seven species images that match no species: list them, then ignore for now.
- Glossary: keep or drop Demoralize and Morale Check. Is the glossary a quick reference (recommended) or the full rules? Throw as an Off-Action for a non-Hefty item (weapons, grenades, alchemist fire): idea, not ruled.
- Full text of older D items: `gaslight/ROADMAP.md` section 5.

Given 2026-11-15 (each is now open work unless marked done)
- [x] R1 Steps (built 2026-11-15): every step costs 20 XP; Bannerlord, Boneclad and Demonologist get both step-0 features at creation, free. `noteFreeSteps` in `scripts/check20/rules.js` reads the data's own `step: 0`; both loaders call it. Check: pick Bannerlord, both banners listed, 0 XP spent. Data note: six entries list steps out of order (tank path 4 before 3; support, professional and merchant paths): fix in the Forge.
- [x] R2 Mana: every 2 Spirit gives +1 max Mana; class Mana adds to it (as built).
- [x] R3 Merchant (2026-11-15): tokens are the class resource, not Mana (detector tested). Set the sheet's Long Rest resource to 1 (Play, Recovery cog) so a rest gives 1 token, not all three; nothing sets that by itself for a Merchant yet (would need the class text read, like Mana is).
- [x] R4 Diagonals (built 2026-11-15): 5 ft then 10 ft by default; the ruler, its movement note and range to a target all count that way (`cellsAcross`, `gaslight/scripts/ranges.js`). Map panel, Distance, Diagonals: 5 then 10, 5 each, or true distance, kept per scene (`scale.diag`). Light and sight radii stay round. Check: ruler two cells diagonally reads 15 ft; switch the scene to true distance and it reads 14.
- [x] R5 PL 0 monster has 1 wound (as built).
- [x] R6 Long Rest clears Injured (as built).
- [x] R7 Resources (built 2026-11-15): Play, Recovery cog has "Long Rest resource" for the class resource (empty = full, or a number). Each resource of the player's own has Press On and Long Rest boxes under the resources cog (a number, "full", or empty for nothing). Rule in `scripts/check20/recovery.js` (`regained`). Check: Rage with Press On 1, Long Rest full; use both.
- [x] R8 Provoke (built 2026-11-15): Advantage is d20+4 and d20 and the tray offers flat, Advantage, Disadvantage only (as built, now tested). New: in a fight, a token that moves out of an enemy's melee range posts "X left Y's melee range. Y may Provoke (Off-Action) unless X Disengaged." (`gaslight/scripts/provoke.js`; party = player tokens and minions; hidden tokens never named). Check: start a fight, drag a player token away from a monster; one line in chat.
- [x] R9 Sight (built 2026-11-15): in line-of-sight scenes a token already saw only to its low-light distance; now the outer half of that draws dim (`clearCells` in `gaslight/scripts/sight.js`, cut at `fogAlphaDim` .35 in `render.js`). A lamp makes what it lights clear. Check by eye: Player view, a walled dark room, token in the middle; a clear disc with a dimmer ring. Tune .35 in the theme if it reads wrong.
- [x] R10 Token health (built 2026-11-15): one rule, `scripts/check20/tokenhealth.js`. Players see health (ring, wounds line, armor badge) for player tokens, minions and any token with "Show health to players" ticked in its token settings; conditions show on every token. For the rest, wounds, damage and armor are left out of the board players download (`shareableItems`). Check: Player view hides a monster's ring; tick the box and it shows. Batch 16 can go ahead.
- [x] R11 Journal (built 2026-11-15): each entry has a dashed "Narrator only" box (`j.secret`), shown to the Narrator and hidden in Player view. It is never sent to the room: `entryPayload` copies field by field (tested). Check: write in it on a shared entry, read the entry as a player.
- [x] R12 Chat log (built 2026-11-15, VTT): the screen and memory hold the last 300 messages (`CHAT_SHOW`, `scripts/check20/chatlog.js`); past 400 the oldest move to this browser's IndexedDB (`gaslight/scripts/chatarchive.js`, per room). Settings, This table: "Download full chat log" saves all of it as text. Not done: the Companion still shows the room's last 60 (raising it costs Firestore reads). Check by eye: the button downloads a file.
- [x] R13 Trade: Give covers it. No separate trade. D10 closed.
- [ ] R14 Token art lives in token settings. Add an image gallery (like Roll20's): every uploaded file with its size, and a purge option to free space. D9 closed.
- [ ] R15 Undo has minor issues: fix on best judgement, adjust later.
- [ ] R16 Colours: the website's `--gold` (goldenrod #daa520) keeps the name; the apps' darker gold takes another name. Then the website can load `styles/tokens.css` (batch 9 website half).
- [ ] R17 Companion reds fold into `--danger` (one deeper red allowed for critical failure and down). R19 Advantage green and the ally and NPC blues fold into the status colours. R20 website pure red and pink become `--danger` and a tint of it.
- [x] R18 HP bar keeps its strong green, orange and red.
- [ ] R21 Delete branches `worktree-agent-a6a2861fae89aedb7` and `worktree-agent-a97284f934e1c2442` (`git branch -D`; approved).
- [P] R22 Stress test (batch 13): not now.
- [ ] R23 A monster's two checks always sum to its PL. Skeleton and Ice Elemental (PL 6, checks 6 and 6) are errors: fix in `data/monsterbook.json`, and add a Forge QC check for the sum. Which side to change (PL 12, or checks 3 and 3) is not ruled: ask, or flag in the Forge.
- [x] Ruled 2026-11-15: Bolster out of the glossary; Reach is a range, not a property; Tech property removed; drinking a potion is a Half-Action, giving one is an Action.
- [x] Item origins (2026-11-15): every entry in `data/weapons.json`, `armor.json`, `items.json`, `enchanted.json` has an `origin` (Title Case). Standard is Pure; firearms and machines Tech; alchemy Elemental; no item is Life: healing and flesh are Malform, spirits, bone and Eclipse are Death (2026-11-15; both are still staged origins in `scripts/origin-colors.js`).
- [ ] Item origins follow-up: show the origin on the gear and enchanted pages (row accent, filter) and on sheet inventory rows; add `origin` to the Forge's weapon, armor, item and enchanted schemas with a QC check for a missing one; vehicles have none yet. User to review the picks marked unsure: Somnolent Sconce (Arcane), Hearth-Beacon (Divine), Elixir of Rebirth (Death), Sending Stones (Nature), Storm Line (Chaos).
- [ ] Glossary follow-up (2026-11-15 edits are in `data/glossary.json`): the same rules text also lives in `reference.html`, `components/sidebar.html` and `scripts/chat-cards.js` (Grab or Hold is now Seize, Surprise Turn is now Stealth Approach, Demoralize is an Action, Reaction removed, sizes changed, Loud and Surprise properties removed). Bring those in line, or better, draw them from the glossary.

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
- [ ] `monstermod.json`: 8 damage types not in `damage.json`'s 17 (Arcane, Cold, Tech, Crystal, Chrono, Chaos, Radiant, Physical). Breaks the damage-table lookup on mod cards.
- [ ] Monsterbase attacks, refinement pass in the Forge: names repeat per body plan (every Predator reads "Rending Bite"); a few mined types are off (Hellknight's Oathbrand came out Acid, should be Vozian).
- [ ] Magic Items: placeholder in `enchanted.html` progression tab.
- [ ] 155 species have no image.

Pages
- [ ] Downtime: static HTML; merchant content to move to the class page.
- [ ] Lore: state unknown, may need the codex treatment.

Performance (from `docs/plans/PERF-ROADMAP.md`, 2026-10-22; P2 to P5, P9, P11, P14 done)
- [ ] P1 Resize and re-encode images: tracked images about 199 MB, 71 over 1 MB. One-off script, web copies capped at 1200 px. Biggest win.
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
2. Paste the Roll20 sheet into Roll20 and test (statically checked, never run).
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
