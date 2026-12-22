# Map: where things live

| Thing | Where |
|---|---|
| Website pages | root `*.html`; scripts in `scripts/`; styles in `styles/`; shared chrome in `components/` |
| Gaslight VTT | `gaslight/` (`table.html`, `scripts/`, `styles/`, `tests/`, `tools/`, `docs/`) |
| Companion (phone app) | `companion/` pages and styles; main script `scripts/active-sheet.js`; offline list in `companion/service-worker.js` |
| Shared rules and sheet | `scripts/check20/` (sheet sections in `sheet/sections/`); Companion reaches it as `window.Check20` via `bridge.js` |
| Shared look | `styles/tokens.css`, `styles/sheet/`, `styles/chat.css`, `styles/mood.css` |
| Game data | `data/*.json` (edited through the Forge; `data/.backups/` is local undo history, ignored) |
| Forge (data editor) | `shek-forge/` (its own git repo, ignored here) |
| Forge Pocket (the Forge on a phone, PC off) | built into `pocket/` by `cd shek-forge && npm run pocket` from `shek-forge/pocket/` and `public/`; never edit `pocket/` by hand. Drafts go to `users/{uid}/forgePocket/{file}`; the PC applies them in Settings, Pocket inbox (`public/pocket-inbox.js`) |
| Art | `assets/species/`, `assets/images/`, `assets/icons/` |
| Roll20 sheet export | `downloads/roll20/` (leave alone) |
| Roll20 sheet working files | `roll20/` (out of the Forge 2026-11-25; update is spec S24) |
| Plan | `ROADMAP.md` (from 2026-12-05); design for paper play `docs/plans/paper-play-design.md` |
| Build notes, one per batch | `gaslight/docs/notes/` |
| Subsystem docs | `gaslight/docs/*.md` (index in `gaslight/README.md`) |
| Old plans | `docs/history/ROADMAP-to-2026-12-05.md` (VTT vs Companion table in its 1.6), `gaslight/docs/notes/plan-archive-2026-11-12.md`, `gaslight/ROADMAP.md` |
| Audit scripts | `tools/audit/` |
| Edit helper (keeps line endings) | `tools/edit.py` |
| Specs for the open build jobs | `docs/plans/build-specs.md` |
| Tests for the 2026-11-15 rulings | `gaslight/tests/rulings.test.mjs` (add new rule tests here) |
| Rooms in Firestore | `rooms/{CODE}/...` |

Big files: grep, do not read whole. `scripts/active-sheet.js` (about 3,500 lines), `data/class-new.json`, `gaslight/styles/sheet.css`, `companion/styles/active-sheet.css`.

## Gaslight docs: open only the one you need (`gaslight/docs/`)

| Working on | Open |
|---|---|
| Rooms, walls, doors, light, Lamplight, fixtures, draw tools | `map.md` (776 lines; grep it) |
| Isometric grids, height, standing objects | `isometric.md` |
| Tokens, token cards, notes, conditions on tokens | `tokens.md` |
| Scenes, pre-load, scene switch | `scenes.md` |
| Turn order, rounds, durations | `encounter.md` |
| Party roster, loot, gifts, the Narrator's sheet view | `party.md` |
| Firestore documents, what syncs, autosave, quota | `rooms-and-sync.md` (664 lines; grep it) |
| Roll tray, roll cards, chat, targeting | `chat-and-rolls.md` |
| The shared sheet and its sections | `sheet.md` |
| What the Companion shares and how the bridge works | `companion-bridge.md` |
| Journal, Share, Show, threads | `journal.md` |
| Windows, dock, hotkeys, quick bar | `interface.md` |
| Tests, what to check by hand | `testing.md` (738 lines; grep it) |
| Known issues, history | `status.md` |
- Finished plan files (Forge roadmap and UI proposal, god tiers, perf roadmap): `docs/plans/`.

## Where things live in code

- VTT sheet: a dock window per character (`sheet:<id>` via `registerWin`, `dock.js`; `keyOf` in `sheet.js`), not the rail. Tab names and the old-name mapping: `gaslight/scripts/sheettabs.js`. Pop-out: `sheethome.js`, `sheet-pop.html`.
- A new shared sheet section needs: an import in `scripts/check20/bridge.js`; PRECACHE and a cache bump; `SECTIONS`, `SHARED_SECTIONS` and evidence files in `sheet/fields.js` (and a value for each new path on the `full` character in `sheet-fields.test.mjs`); a place in `sheettabs.js`; a mount in `active-sheet.js`.
- Narrator sheet (`nsheet.js`): reuses the table through shared functions (`monsterAttacks`, `statAttacks`, `stepVital`, `damageTokens`, `placeMonsterToken`, `partyRosterHTML`, `loyaltyGridHTML`); change a card or the Party panel there and the sheet follows. A new tab is a `{ draw, signature }` pane.
- Bulk and bags: `bulkStatus()` returns `{ carried, base, carry, limit }` (`scripts/check20/character.js`).
- Token pictures: `mapstore.js` (kind `token`) and `urlForImage`/`imageFor` in `backdrop.js`; `tokenart.js` is the pure part (fit, rect, `imageUsage`), the one place the gallery and renderer agree.
- Companion saves: a signed-in character gets an account slot on its first push (`ensureSaveSlot`, `scripts/active-sheet.js`).
- Shop (S25): rules `scripts/check20/shop.js`, room writes `shoproom.js` (`shop` on the room document, transactions through `__arc.runTransaction`), the counter `sheet/sections/shop.js` (host member `shop()`), the Narrator's setup `gaslight/scripts/shop.js` (saved in `state.narrator.shops`), the Companion's bar and panel `wearShop` in `scripts/active-sheet.js`, styles `styles/sheet/shop.css`.
