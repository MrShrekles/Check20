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
| Art | `assets/species/`, `assets/images/`, `assets/icons/` |
| Roll20 sheet export | `downloads/roll20/` (leave alone) |
| Roll20 sheet working files | `roll20/` (out of the Forge 2026-11-25; overhaul parked, ROADMAP 8) |
| Plan | `ROADMAP.md` |
| Build notes, one per batch | `gaslight/docs/notes/` |
| Subsystem docs | `gaslight/docs/*.md` (index in `gaslight/README.md`) |
| Old plan wording and specs | `gaslight/docs/notes/plan-archive-2026-11-12.md`, `gaslight/ROADMAP.md` |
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
