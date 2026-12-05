# Check20 / ARC20 roadmap

Started 2026-12-05. The plan before it (all of the VTT and Companion build, done) is `docs/history/ROADMAP-to-2026-12-05.md`. Terse on purpose: one line per item, tick in place.

Key: `[ ]` open, `[x]` done, `[B]` waits on a choice in section 2, `[P]` parked.
Specs: `docs/plans/build-specs.md` (open: S22 to S24; S1 to S21 are built history). Design: `docs/plans/paper-play-design.md`.
Notes: `N/` = `gaslight/docs/notes/`. Names: VTT = `gaslight/`. Companion = `companion/` + `scripts/active-sheet.js`. Website = root pages + `styles/main.css`. Forge = `shek-forge/` (own repo). Roll20 = `roll20/`.
Verify: `cd gaslight && npm run verify`. Forge: `cd shek-forge && npm test`.

Goal: pen-and-paper players have as good a time as the apps' players. Print from the data, never from a hand copy; a test fails when paper falls behind.

---

## 1. Queue (top down; `/next` takes the first `[ ]`)

Player feedback of 2026-12-05 (what each report is and where the code is: N/player-feedback-2026-12-05.md)
- [x] Settings menu scrolls inside the window (built 2026-12-05, 253ab65).
- [x] Toasts last by length, held on hover (`scripts/check20/toasttime.js`).
- [x] Chat lands on the newest message whenever it is switched to.
- [x] Token card: ⋯ toggles the setup menu shut (1ec5703).
- [x] The "gear" was the burst damage button: dead on stat-block cards, now opens the damage box.
- [x] Fill strength slider labelled, with its percent.
- [x] Square and isometric switch, and a cell size change, carry tokens, lamps, fixtures and drawings to the same cells as one undo step (`gaslight/scripts/gridconvert.js`, 7c3ab47).
- [x] Fast window drags no longer stick: re-docking dropped pointer capture (afd6404).
- [x] Offline: the badge reads Offline when the link drops, a reconnect re-sends board, journal and character, the hover text says what is kept and lost (33c42a7, `gaslight/docs/rooms-and-sync.md` Offline).
- [x] The "player sheet window" is the Narrator's read-only sheet; empty, it now lists the room's players (73d4fe5).
- [x] Small features: hide the room code (eye, both apps), brush circle, notes on fixtures (right click, Narrator only), a colour per condition on dots and chips (`scripts/check20/condcolors.js`), Rules pops out (`gaslight/scripts/popwin.js`, which the sheet uses too).
- [ ] Hand check the above (no browser check was run): N/player-feedback-2026-12-05.md has what each was.
- [ ] Closing the browser while offline loses chat lines, token moves and notes on shared entries: Firestore's write queue lives in page memory. `persistentLocalCache` with the multi-tab manager in `scripts/firebase.js` (both apps load it) would keep it on disk; check two tabs and the Companion first.
- [ ] Companion Settings still prints "Room: CODE" when the code is hidden.

User's notes of 2026-12-05
- [x] Companion on a phone: inputs 36 to 40 px, at least 16px text (no iOS zoom), rows wrap at 360 px (84d9a9f Companion styles, 069bbfc shared sheet touch styles).
- [x] Companion: Loyalty trailed other tabs because stray close tags left the Bio and Loyalty panes outside Play (`companion/active-sheet.html`).
- [x] An attack or roll while editing leaves edit mode first (`scripts/check20/sheet/editmode.js`, both apps).
- [x] The Edit button stays lit while editing (teal, not the gold attack look).
- [x] Stances: the chip drops "Stance" and shows a shield icon.
- [x] Identity shows the origin tag of species, path and talent (4d68b7a).
- [x] An equipped shield offers Block (the only shield action the glossary names; it posts the rule, it does not halve damage itself).
- [x] "No slot" checkbox on items (`noSlot`): equips with no hand or slot; set on Iron Knuckles, Pirate Hook, Knuckle Dusters, Thundeknuckles.
- [ ] Hand check the user's notes batch on a phone (no browser check was run).
- [B] The choices F1 to F6 below, once made.

Paper sheet (S22)
- [ ] S22.1 The field register measures paper: a paper evidence column, and the test fails on a paper gap.
- [B] S22.2 Close the gaps, Filled and Blank: Movement, Low Light, Stance, Bulk and bags, item origins, Contact details, what Press On and Long Rest give. Waits P1, P3.
- [B] S22.3 Blank prints the formula beside each worked-out box. Waits P2.
- [ ] S22.4 A Paper section on the Downloads page (Blank sheet, printing from Bio); print check A4 and Letter.

Printables (S23)
- [ ] S23.1 Website print basics: one shared print stylesheet, chrome hidden, black on white.
- [B] S23.2 `print.html` and the first set. Waits P4, P5.
- [B] S23.3 The other sets, in P4's order.
- [B] S23.4 Ways in: Downloads section, codex Print buttons, the sheet's Print my spell cards. Waits P6.

Roll20 sheet (S24; all wait R1)
- [B] S24.1 Drift guard: `tools/roll20-build.mjs` fills the rule lists from the data; `roll20.test.mjs`.
- [B] S24.2 Rules sync: Advantage formula, Critical Failure, Movement and Low Light, Mana, Bulk and bags, Stance, Loyalty, origins.
- [B] S24.3 Attribute map to the one shape, and the updated live test list, in `roll20/README.md`.
- [B] S24.4 Ship: the Downloads page offers the new sheet. Waits the user's live test (section 3).
- [B] S24.5 Companion to Roll20 import. Waits R2.

Small fixes
- [ ] Place `assets/images/Death.png`: S21 left it waiting for the Death origin, which exists since 2026-12-01 (its suggested home: the Death origin on `spellcasting.html`).
- [ ] `scripts/search.js` labels `data/medicine.json` entries with `reference.html`; medicine lives on `worldbuilding.html`.
- [ ] `sheetSnapshot`'s check total may leave out step grants, so the Narrator's view reads lower (N/paper-sheet.md, Findings). Check; fix if still true.

---

## 2. Choices waiting on the user

Reasons and options: `docs/plans/paper-play-design.md`, last section. When the user rules, add the line to `.claude/brain/rulings.md`, remove it here, and unblock the queue item.

- P1 Conditions on paper get a rounds box each. Recommended: yes.
- P2 The Blank sheet prints formulas beside worked-out boxes. Recommended: yes, Blank only.
- P3 If the core passes two sides: Features run onto a third page, text stays its size. Recommended.
- P4 Printable sets and order. Recommended: Player reference, Narrator screen, spell cards, condition cards, monster cards, item cards, loyalty scene cards.
- P5 Card size. Recommended: 63 x 88 mm, 9 a page (or 3 x 5 in, 4 a page).
- P6 Print buttons on the website's codex pages. Recommended: yes.
- R1 Which Roll20 sheet ships. Recommended: the Player Sheet; v8 stays on Downloads as the older sheet with NPC and starship modes until the new one has an NPC mode.
- R2 Companion to Roll20 import through the API (needs Pro). Recommended: later, after a live table.

From the player feedback of 2026-12-05:
- F1 Text size: two players found it small (one zoomed to 125% on a 1440p screen). Recommended: Large becomes the default for anyone who has not picked a size.
- F2 Moods are one for the table. Recommended: a scene can keep its own mood, used when the table switches to it; the table mood stays the default.
- F3 Spelling in UI text: "Colour" or "Color". Recommended: Color, as the game says Armor.
- F4 Drag to remove: which key held while dragging removes, the way a plain drag adds. Recommended: Alt.
- F5 Resizable windows. Recommended: every window resizes from its edge, docked ones along their free edge; the token pop-up stays sized to its content.
- F6 Non-player tokens with sheets, for the Narrator. Recommended: an NPCs group on the Party tab of the Narrator sheet.
- F7 Iron Knuckles is now No slot but its properties still say "2 Hand": 1 Hand, or no hand text?

---

## 3. The user's own jobs

- [ ] Hand checks: the S6 glossary check and quick-bar re-pins; the check-by-hand lists in N/s16-loyalty.md, N/s17-token-menus.md, N/s19-narrator-sheet.md, N/s20-safety.md, N/s21-unused-art.md.
- [ ] Hand check the 2026-12-01 changes with no notes file: the quieter X-card, the raised hand (both apps; the Narrator gets a toast and lowers all), no loyalty block on Play, no tick on the Loyalty tab, headings in the body face (Playfair gone).
- [ ] Roll20 live test: paste the sheet into a throwaway campaign and walk `roll20/README.md`'s test list, after S24.2.
- [ ] Write Void's 10 class steps and the Crafter class (game content; the model can enter them once written).
- [ ] When the campaign ends: publish `firestore.rules` (project check20-77406), then copy the working folder to `Rulebook Project Clone` for Netlify with a Companion cache bump.

---

## 4. Later (carried over, not queued)

- [ ] Normalise origin casing across the data files (mechanical; say go).
- [P] 155 species have no picture; `species_sample.png` as the default needs the user's OK.
- [ ] Website speed: P13 Lighthouse baseline (index, species, monster, spellcasting); [P] P7 Netlify cache headers; P10 a service worker for the rulebook, after P7. `docs/plans/PERF-ROADMAP.md`.
- [ ] Companion: more than one room per player; push notifications (FCM, opt-in); room invites and looking for group (low); visual polish; per-room spell and ability filters, e.g. no Tech (Campaign Settings; asked for again 2026-12-05).
- [ ] Forge: item origins in its schema and QC; origins on vehicles.
- [ ] Folder restructure: each app owns its scripts and styles; shared code, data and assets stay single (target tree: archived roadmap, 7.E; takes in the `/shared` move).
- [P] Stress test and player cap: fine at 8 players, warn at 12 (guess); needs the emulator and a go.
- [P] Companion mini map tab (spec S9).
- [ ] Edit the key bindings (player request 2026-12-05).
- [ ] Scene folders: nest scenes in groups, as in Roll20 (player request 2026-12-05).
- [ ] A spellbook for monsters: when one casts, the card shows the caster and offers a target (user 2026-12-05; which page, the table's monster book or the Companion's Narrator page, is open).
- [ ] Premade modules and encounters, maybe with a purchase page (user 2026-12-05, long term).

---

## 5. Decisions that stand

- Paper play is first class: no rule that only works digitally (a shield takes a slot, not a hand).
- Every sheet change happens on both apps; both open at once must work. A character's colours follow it between them and never tint roll cards or shared chat.
- Quick bar is VTT only.
- Small gaps are closed on best judgement, without asking.
- Over-cap actions (weapon swap, extra stance) are counted and announced, never refused.
- UI: tight overall, rolls and attack cards get room; chat is soft, low contrast, dyslexia friendly.
- Nothing is pushed or published until the current campaign ends (2026-11-12).
- What each app has (VTT vs Companion table): archived roadmap, 1.6.

Dropped: README phases 5 to 7, WebRTC, room levels and linked scenes, free-form layers, the Roll20 overlay (`_archive/overlay/`), join by spoken code, Dice Mode on the phone, lamp flicker.
