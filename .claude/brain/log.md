# Log: lessons learned

One dated line each, newest at the bottom. Move durable ones into `map.md` or `pitfalls.md`, then delete them here.

- 2026-11-12: Roadmap audited and trimmed to one file. Audit found the notes match the code; the drift was all in the plan files.
- 2026-11-12: Website stylesheets came up clean on the unused-name check; the leftovers are in `companion/styles/active-sheet.css` and `gaslight/styles/sidebar.css`.
- 2026-11-15: Rules now live only in CLAUDE.md and pitfalls.md; ROADMAP 1.7 is a pointer. `now.md` added for work in flight after a session's edits were found uncommitted with no note.
- 2026-11-15: Per-writer Firestore lists (thread, maybe notes) lose lines when one uid writes from two screens if the write is read-modify-write. Use arrayUnion (see `threadAdd`).
- 2026-11-15: `data/glossary.json` is kept in display order (the glossary page no longer sorts); a data edit needs a new `version` in `data/manifest.json` and a Companion cache bump. Rules text is duplicated in `reference.html`, `components/sidebar.html`, `scripts/chat-cards.js`.
- 2026-11-15: some files are CRLF on disk but LF in git (`damage.html`); the first edit shows the whole file as changed. Harmless.
- 2026-11-15: Rulings R1, R3, R4, R7 to R12 built in one sitting, one commit each. What made it quick: find the one shared function first (most were a single choke point: `isFreeStep`, `legFeet`, `shareableItems`, `longRest`), change it there, add a test block to `rulings.test.mjs`, tick, commit.
- 2026-11-15: Half the "open" rulings were already mostly built (sight used low-light distance; Advantage was d20+4). Read the code before planning a ruling as new work.
- 2026-11-15: A test that compares a whole object (`is(scaleOf(x), {per, unit})`) breaks when a field is added. Expected: update the test's object, do not drop the field.
