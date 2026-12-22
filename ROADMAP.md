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
- [x] Offline writes survive closing the browser: Firestore's cache is on disk, multi-tab, memory fallback in private browsing (`openFirestore` in `scripts/firebase.js`, 2026-12-16). Backlog gates (VTT turns, Companion chat and chat-watch notifications) wait for the first server snapshot.
- [x] Companion Settings shows "Room: ••••" while the code is hidden, live with the eye (`paintSessionLabel` in `scripts/active-sheet.js`, 2026-12-16).

User's notes of 2026-12-05
- [x] Companion on a phone: inputs 36 to 40 px, at least 16px text (no iOS zoom), rows wrap at 360 px (84d9a9f Companion styles, 069bbfc shared sheet touch styles).
- [x] Companion: Loyalty trailed other tabs because stray close tags left the Bio and Loyalty panes outside Play (`companion/active-sheet.html`).
- [x] An attack or roll while editing leaves edit mode first (`scripts/check20/sheet/editmode.js`, both apps).
- [x] The Edit button stays lit while editing (teal, not the gold attack look).
- [x] Stances: the chip drops "Stance" and shows a shield icon.
- [x] Identity shows the origin tag of species, path and talent (4d68b7a).
- [x] An equipped shield offers Block (the only shield action the glossary names; it posts the rule, it does not halve damage itself).
- [x] "No slot" checkbox on items (`noSlot`): equips with no hand or slot; set on Iron Knuckles, Pirate Hook, Knuckle Dusters, Thundeknuckles.
Ruled 2026-12-16 (F1 to F6; rulings.md)
- [x] F1 Text sizes step up (f7b1fae): Small 1, Normal 1.12, Large 1.26, Larger 1.42; a saved size keeps its name. The list lives in `gaslight/scripts/theme.js`, `scripts/appearance.js` and six page heads, held together by `textsize.test.mjs`.
- [x] F2 Moods per scene (6564345): switching scene applies its mood; the Map window's "Table default" clears a scene's own mood. `moodOnArrive` in `scripts/check20/mood.js`.
- [x] F3 Color in UI strings and docs (95a832d, about 310 words); words.py bans Colour. Code comments and keys still say colour; held files (data, active-sheet.js) after that session commits.
- [x] F4 Alt drag removes in the Rooms tool, rooms and walls (1740bb3); no fog painting tool exists. A trial: say if it should go.
- [x] F5 Windows resize (f20bc31): floating from every edge and corner, docked along the free edge (sets the river width); sizes saved per window.
- [x] F6 NPCs group on the Narrator sheet's Party tab (8714216): stat-block tokens and minions on the scene, plus characters marked with a new NPC button on Party rows.

Paper sheet (S22)
- [x] S22.1 Paper measured (a53e016): 52 of 70 fields; the 18 gaps are `KNOWN_PAPER_GAPS` in `sheet-fields.test.mjs`, which S22.2 empties.
- [x] S22.2 (2026-12-16; `KNOWN_PAPER_GAPS` gone, rounds box per condition, Features overflow to page 3, blank Pack 7 rows for Letter) Close the gaps, Filled and Blank: Movement, Low Light, Stance, Bulk and bags, item origins, Contact details, what Press On and Long Rest give.
- [x] S22.3 Blank prints the formula beside each worked-out box, from the rules' constants (`scripts/check20/ruleformulas.js`, 2026-12-16).
- [x] S22.4 Paper section on Downloads with the Blank sheet (f097b09). Print check by hand still to do.

Printables (S23)
- [x] S23.1 Website print basics in `styles/main.css` (f097b09). The `@page` and ink rules stay in `styles/charsheet.css`: `charsheet.html` never loads main.css, so moving them would write them twice (2026-12-16).
- [x] S23.2 `print.html` (Printables): set picker, filters, preview, `?set=&<filter>`; renderers and SETS registry in `scripts/check20/print/`; tests `print.test.mjs` (2026-12-16).
- [x] S23.3 All seven sets: reference, Narrator screen, spells, conditions, monsters (a card per variation), items, loyalty scenes (2026-12-16).
- [x] S23.4 Ways in: Downloads Printables section, Printables in the header nav, Print cards on the codex pages, Print my spell cards on the paper sheet (2026-12-16). `styles/print.css` repeats some of charsheet.css's ink rules; dedupe when convenient.

Roll20 sheet (S24; frozen by the user 2026-12-16, untouched until thawed)
- [P] S24.1 Drift guard: `tools/roll20-build.mjs` fills the rule lists from the data; `roll20.test.mjs`.
- [P] S24.2 Rules sync: Advantage formula, Critical Failure, Movement and Low Light, Mana, Bulk and bags, Stance, Loyalty, origins.
- [P] S24.3 Attribute map to the one shape, and the updated live test list, in `roll20/README.md`.
- [P] S24.4 Ship: the Downloads page offers the new sheet. Waits the user's live test (section 3).
- [P] S24.5 Companion to Roll20 import. Waits R2.

Armor (2026-12-18)
- [x] Features and lines: 21 origin armors in `data/armor.json`, Forge fields, a spend-Armor button on worn armor in both apps' Inventory, the gear page shows a line as one row with a pick per kind, printed cards and VTT loot know them (`scripts/check20/armorfeatures.js`, `armorfeatures.test.mjs`).

Shop (S25, plan in build-specs.md; all choices ruled 2026-12-18)
- [x] S25.1 Pricing rules, pure (2026-12-18): markup, likes and dislikes, haggle, Loyalty, a favor, the half-price floor, selling back, stock filters, themed enchanted items (`scripts/check20/shop.js`, `shop.test.mjs`).
- [x] S25.2 Narrator setup (2026-12-18): the VTT's Shop window (`gaslight/scripts/shop.js`), saved shops in `state.narrator.shops`, Generate merchant, stock by hand or rolled, markup, enchanting fee, theme. Every NPC generator rolls likes and dislikes (VTT, Companion Narrator, worldbuilding page).
- [x] S25.3 Open to the table (2026-12-18): `shop` on the room document (`scripts/check20/shoproom.js`, transactions), the shared counter (`sections/shop.js`) in the VTT window and the Companion's Shop bar and panel; own gp or party gp.
- [x] S25.4 Haggle once a visit, Loyalty and a favor, sell back at half, a chat card per sale, Place as token (a click opens the shop) (2026-12-18). Known gap: a Narrator edit to an open shop within half a second of a sale can put the sold one back.

Small fixes
- [x] Death.png placed on spellcasting.html (f097b09).
- [x] Medicine search entries point at `worldbuilding.html` (already fixed; found 2026-12-16).
- [x] sheetSnapshot's total already used checkTotal; a test pins it (a53e016).

---

## 2. Choices waiting on the user

Reasons and options: `docs/plans/paper-play-design.md`, last section. When the user rules, add the line to `.claude/brain/rulings.md`, remove it here, and unblock the queue item.

- [P] R1 (frozen) Which Roll20 sheet ships. Recommended: the Player Sheet; v8 stays on Downloads as the older sheet with NPC and starship modes until the new one has an NPC mode.
- [P] R2 (frozen) Companion to Roll20 import through the API (needs Pro). Recommended: later, after a live table.

---

## 3. The user's own jobs

- [ ] Hand check the batches built without a browser check: player feedback of 2026-12-05 (N/player-feedback-2026-12-05.md), the user's notes of 2026-12-05 on a phone, the 2026-12-16 batch (text sizes, scene moods, Alt drag on Rooms (F4 trial: keep or drop), window resizing, NPCs on Party, website print preview, the Paper section), and the 2026-12-16 clean slate (offline queue on disk, hidden room code in Companion Settings), and paper and printables (print the Blank sheet on A4 and Letter, a filled sheet with lots of features, each card set on `print.html`, Narrator screen in landscape, card text not spilling), and armor of 2026-12-18 (the Dragonscale and Glass Duster rows on `gear.html`, a feature button on worn Mourner's Suit in both apps spends 4 Armor, the Forge armor editor's new fields), and the shop of 2026-12-18 (make, roll stock and open a shop in the VTT; buy with own and party gp, haggle, call a favor and sell back from a VTT player and a phone; Leave and the Shop bar; closing saves the stock; a merchant token opens it; NPC tastes on all three generators).
- [ ] Before the trip: copy `pocket/` to the Clone and publish, then on the phone open `/pocket/` with signal, sign in, wait for "Works offline", turn on airplane mode and edit an entry; back home open the Forge in Chrome (localhost:3000), Settings, Pocket inbox, apply. Rebuild Pocket (`cd shek-forge && npm run pocket`) after any data publish.
- [ ] Hand checks: the S6 glossary check and quick-bar re-pins; the check-by-hand lists in N/s16-loyalty.md, N/s17-token-menus.md, N/s19-narrator-sheet.md, N/s20-safety.md, N/s21-unused-art.md.
- [ ] Hand check the 2026-12-01 changes with no notes file: the quieter X-card, the raised hand (both apps; the Narrator gets a toast and lowers all), no loyalty block on Play, no tick on the Loyalty tab, headings in the body face (Playfair gone).
- [P] Roll20 live test (frozen): paste the sheet into a throwaway campaign and walk `roll20/README.md`'s test list, after S24.2.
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
