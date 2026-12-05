# Paper play: the paper sheet, printables and the Roll20 sheet

Design, 2026-12-05. Build steps: specs S22, S23 and S24 in `docs/plans/build-specs.md`. Choices waiting on the user: ROADMAP.md section 2 (P1 to P6, R1, R2).

The decision that stands: paper play is first class. Today a pen-and-paper player has the character sheet and nothing else. The sheet has fallen behind the apps, and no test notices. The website prints badly. The Roll20 sheet dates from August and plays older rules.

One rule for all three parts: **print from the data and the shared code, never from a hand copy.** Every list that goes on paper or into Roll20 (conditions, actions, damage tables, origins, spells, monsters, items, formulas) is read from `data/*.json` or `scripts/check20/` when it is printed or built. A test fails when a printed surface falls behind.

---

## 1. The paper sheet (S22)

`charsheet.html`, drawn by `scripts/check20/sheet/paper.js` from the apps' shared snapshot. Filled prints a character from either app; Blank prints the same pages empty for pen. The core is two sides (Play and Features; Inventory and Bio), with optional pages for Spells, Progression, Loyalty and three rules references. Notes: `gaslight/docs/notes/paper-sheet.md`.

### What it lacks (checked 2026-12-05)

| Missing | The apps have it since | Where it should go |
|---|---|---|
| Movement and Low Light, with their mods | always | Play side, under Health |
| Stance held, and the cap | 2026-11-11 | Play side, a line under Recovery |
| Bulk carried and limit; bags (Side, Back, Magic, Hefty +) | 2026-11-17 | Inventory side, beside Hands |
| Item origins | 2026-11-17 | an Origin column on Equipped and Pack (Pure left blank, as in the apps) |
| Contact type, location and origin | 2026-12-01 | Loyalty page, Contacts table |
| What Press On and Long Rest give back | always | one line each beside their boxes |
| Rounds left on a condition | by 2026-11-09 (G4) | a small box beside each condition (choice P1) |

Nothing measures paper today: the field register (`scripts/check20/sheet/fields.js`) lists what paper should carry but only checks the two apps. The first step gives paper the same evidence check, so a missing field fails the tests like it would in the apps.

### Blank does the maths on paper

The apps work numbers out; a pen player has to do it by hand. On Blank only, each worked-out box gets its formula in small print, taken from the shared rules so the text cannot drift (choice P2):

- Wounds: Agility + Strength + Survival (at least 1)
- Movement: 30 ft + 5 ft per 2 Agility. Low Light: 30 ft + 5 ft per 2 Observation
- Mana: 1 per 2 Spirit, plus the class's
- Bulk limit: 1 + Strength (at least 1); the biggest bag of each type adds its carry
- XP: 20 buys the next step (already printed)

If the additions push the core past two sides, something has to move (choice P3).

### Ways in

The Downloads page gets a Paper section: Blank character sheet (opens `charsheet.html?from=blank`), and one line on printing your own character from either app's Bio tab.

---

## 2. Printables (S23)

Pen-and-paper tables want things to hold: cards to hand over and sheets to keep open. All of it already exists as data.

### The sets (order is choice P4)

| Set | For | From |
|---|---|---|
| Player reference, 1 to 2 sides | players | glossary actions, outcome ladder, Advantage, conditions, damage tables, Movement and sight, Bulk, rests |
| Narrator screen, landscape, 3 panels | Narrator | outcome ladder, PL table, damage tables, conditions, loyalty scene tiers, Finisher, Prone |
| Spell cards | players | `spells.json`: origin, manner, each intent with its Mana cost, effect |
| Condition cards | Narrator hands one over | `conditions.json` |
| Monster cards | Narrator | `monsterbook.json`: PL, checks, wounds, moves, attacks, feature |
| Item cards (loot) | Narrator | `weapons.json`, `armor.json`, `items.json`, `enchanted.json` |
| Loyalty scene cards | table | `loyalty-scenes.json` |

The Player reference partly exists already as the paper sheet's reference pages (`referenceGroups` in `paper.js`); it is reused, not rewritten.

### Layout

- Cards 63 x 88 mm (poker size), 9 to an A4 or Letter page, thin cut lines (choice P5).
- Black on white. The origin is printed as a word, so nothing relies on colour.
- Reference sheets are full pages. The Narrator screen is landscape, three panels, folds into a stand.
- One print stylesheet, shared with the paper sheet (split out of `styles/charsheet.css`).

### One page

`print.html` (Printables): pick a set, filter it (origin, class, PL, a character's favourite spells), preview, Print. The renderers are pure functions in `scripts/check20/print/`, using the same small pieces as `paper.js`. Tests feed them the real data files and check every entry is on a card.

### Ways in

- The Downloads page: a Printables section, one link per set.
- The website's codex pages (Spells, Monsters, Gear, Weapons, Armor, Enchanted, Conditions) get a Print button that opens the printables page with the current filter (choice P6).
- The paper sheet's Spells page: Print my spell cards.
- Any website page printed with the browser's Print: header, sidebar and toolbars hidden, black on white. This is one shared stylesheet and needs no choice.

---

## 3. The Roll20 sheet (S24)

### Two builds today

- `roll20/ARC20 Player Sheet.html` and `.css`: rebuilt 2026-08-02, statically checked, **never opened in Roll20**. Tabs Core, Combat, Magic, Gear, Reference; roll bar; one roll template.
- `ARC20 Charsheet v8.html` with `ARC20 Style v8.css`: the older sheet, kept as reference. This is what the Downloads page offers today (`downloads/roll20/`). It has NPC, minion and starship modes.
- `ARC20 API v8.js`: the API script (damage tables, `!motivation`, `!trinket`, imports). Needs a Pro account.

### Drift in the Player Sheet (checked 2026-12-05)

| Rule today | Player Sheet |
|---|---|
| Advantage: d20+4 and d20, keep the higher; Disadvantage: d20-4 and d20, keep the lower | rolls 2d20kh1 and 2d20kl1 |
| A natural 1 is a Critical Failure, tagged Fail+ | no Critical Failure wording |
| 14 origins (no Life; Malform, Death, Void added) | no origins at all |
| Bulk limit 1 + Strength; bags add carry | missing |
| Loyalty: Party 0 to 5, Contacts -5 to +5 with type, location, origin | a plain NPC list |
| Low Light: 30 ft + 5 ft per 2 Observation | missing |
| Movement, Stance, Off-Actions, conditions | present; check each against the rules and data |

### Design

1. **Built, not hand-copied.** A small script (`tools/roll20-build.mjs`) writes the sheet's rule lists from the data and shared code into marked blocks in the sheet: conditions, damage tables, the action lists, origins, the outcome ladder. A test (`gaslight/tests/roll20.test.mjs`) fails when the built sheet is stale, uses a word `tools/audit/words.py` bans, carries Life, or rolls 2d20kh1 for Advantage. After this, a rule change in the data reaches Roll20 by running one command.
2. **Rules sync by hand** for what is not a list: the roll formula, `{1d20+4, 1d20}kh1` and `{1d20-4, 1d20}kl1`; Critical Failure; Movement and Low Light; Mana from Spirit; Bulk and bags; Stance; Loyalty as two repeating sections; an origin field on weapons, armor, items and spells.
3. **The riskiest unknown**: the rules read a critical from the kept die (`scripts/check20/dice.js`). With a grouped roll, Roll20 may mark a 20 on the die that was not kept. This is test 1 in the live test; the fallback is to show both dice and name the kept one in the card.
4. **An attribute map** from the apps' one character shape (`scripts/check20/shape.js`) to the Roll20 attribute names, written in `roll20/README.md`. Cheap now. It is what makes an import possible later (choice R2).
5. **Live test, the user's job.** Paste into a throwaway campaign and walk the README's test list (updated for the new rolls). Nothing ships before it passes.
6. **Ship.** The Downloads page offers the Player Sheet. What happens to v8 is choice R1.

Later, after a live table: the README's phases 2 to 6 (outcome band in the card, Provoke link, resource buttons, token bars). Not designed here.

---

## Choices for the user

Also in ROADMAP.md section 2. Each has a recommendation; nothing is built against a choice until it is made.

- **P1** Conditions on paper get a small rounds box beside each. Recommended: yes. The apps count durations; a pen player needs somewhere to count.
- **P2** The Blank sheet prints the formula beside each worked-out box. Recommended: yes, on Blank only. Filled already has the numbers.
- **P3** If the core no longer fits two sides: Features run onto a third page, and the text stays its size. Recommended. The other option is smaller print.
- **P4** Which printable sets, and in what order. Recommended: Player reference, Narrator screen, spell cards, condition cards, monster cards, item cards, loyalty scene cards.
- **P5** Card size. Recommended: 63 x 88 mm, 9 a page. The other option is index-card size (3 x 5 in), 4 a page.
- **P6** Print buttons on the website's codex pages. Recommended: yes.
- **R1** Which Roll20 sheet ships. Recommended: the Player Sheet. v8 stays on the Downloads page, labelled as the older sheet with NPC and starship modes, until the Player Sheet has an NPC mode.
- **R2** A Companion to Roll20 import: the API script reads a character saved from the Companion (pasted into a handout) and fills the sheet. Needs a Pro account. Recommended: later, after a live table. The attribute map (S24 step 4) keeps the door open.
