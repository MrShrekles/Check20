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
| Plan | `ROADMAP.md` |
| Build notes, one per batch | `gaslight/docs/notes/` |
| Subsystem docs | `gaslight/docs/*.md` (index in `gaslight/README.md`) |
| Old plan wording and specs | `gaslight/docs/notes/plan-archive-2026-11-12.md`, `gaslight/ROADMAP.md` |
| Audit scripts | `tools/audit/` |
| Rooms in Firestore | `rooms/{CODE}/...` |

Big files: grep, do not read whole. `scripts/active-sheet.js` (about 3,500 lines), `data/class-new.json`, `gaslight/styles/sheet.css`, `companion/styles/active-sheet.css`.
