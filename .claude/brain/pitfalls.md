# Pitfalls: traps on this machine and in this repo

Shell and files
- `sed -i` strips CRLF. Edit with `tools/edit.py` (`sub`, `append`, `tick`): it keeps each file's endings and fails loudly when the text is not found.
- Some files have mixed endings (`components/sidebar.html`). A helper that "restores CRLF" rewrites the whole file. `tools/edit.py` handles it; after any edit run `git diff --stat` and distrust a small change that shows hundreds of lines.
- Bash heredocs mangle quotes and backslashes (a `\\n` arrives as a newline). Write helper scripts to a file, then run them.
- Check line endings with `file <path>` before a scripted edit.
- Never `open(p,'wb').write(open(p,'rb').read()...)` in one line: the write opens (and empties) the file first. Read into a variable, then write.

Git and Dropbox
- A commit may print "unable to write new index file". The commit landed; Dropbox held the lock. Check with `git log -1`.
- Isolated agent worktrees fail here (drive-letter case). Work in the main checkout.

Sessions
- More than one session may work in this repo at once (seen 2026-11-15). `git add -A` would sweep up the other session's half-done files. Commit your own paths; check `.claude/brain/now.md` to see what else is in flight.

Code
- Old CSS variable names fail `css-tokens.test.mjs`, in the apps and (since 2026-11-21) on the website, where they no longer resolve. A page theme recolours by redefining the token (`--teal`, `--surface`) in its scope (`monster.css`, `gods.css`). Map: dark-1 to bg, dark-2 to surface, dark-3 to edge, theme-1/2/3 to teal-deep/teal/teal-soft, gold-1/2/3 to gold-deep/gold-dark/gold-bright, warm-3 to cream, text-plain to text, text-gold to gold-bright, text-cream to text-soft, border-radius to radius-md, box-shadow to shadow, red-1/2 to danger. Plain --gold is goldenrod.
- Anything new the Companion loads must go in PRECACHE in `companion/service-worker.js`, with a cache version bump, or it breaks offline.
- No global `const ORIGIN_COLORS` in any Forge script: `origin-colors.js` loads first and a duplicate breaks the whole Forge.
- The Companion is a classic script, not a module. Shared code reaches it only through `scripts/check20/bridge.js`.
- One browser profile shares localStorage across tabs, so a two-window test with one profile is one user, not two.
- `gaslight/tools/keys.mjs` writes LF; restore CRLF on the file it writes.
- After adding or changing a picture in `assets/species/` (or a big one anywhere in `assets/`), run `python tools/shrink-images.py` (needs Pillow), or `web-images.test.mjs` fails and the site shows no picture.
- After editing a data file the website search reads (spells, weapons, armor, items, species, class-new, enchanted, medicine...), run `node tools/build-search-index.mjs`, or `search-index.test.mjs` fails.
- The `armour` enum value in code (`gearKind`, `.kind-armour`) stays by design. Only user-facing text says Armor.

Audit scripts
- `tools/audit/orphans.py` and `deadcss.py` match by name. A name that appears anywhere counts as used, so they under-report. Grep each hit before deleting.
- `deadcss.py` misses names built as `prefix${n}` when the prefix does not end in `-` (`c20-s${n}`): those report unused but are not.

Rules in code (built 2026-11-15, do not write these a second time)
- Free opening steps: `isFreeStep(i, entryName)` and `isFreeKey(key)` in `scripts/check20/rules.js`. Never test `i === 0` yourself: three entries open with two steps.
- Distance: always pass the scene's way with diagonals, `scaleOf(state).diag`, to `legFeet`, `pathFeet`, `tokenFeet` (`gaslight/scripts/ranges.js`). Left out, they measure the straight line.
- Who sees a token's health: `scripts/check20/tokenhealth.js`. Ask it; do not test `charId` yourself.
- What a rest gives a resource: `regained(spec, current, max)` in `scripts/check20/recovery.js`.
- A journal entry goes to the room field by field (`entryPayload`). Never spread an entry into a room write: `secret` is the Narrator's.
- `state.chat` is trimmed to its last 300 (`trimLog` in `gaslight/scripts/chat.js`); older lines are in IndexedDB (`chatarchive.js`). Do not keep an index into `state.chat` across a message arriving.

Sync and data
- Never pass a Firestore marker (`serverTimestamp()`, `arrayUnion()`) through a helper that rebuilds objects (a strip-undefined cleaner): it becomes a plain map and is stored as one. Add markers after cleaning. Room chat is read only through `roomChatQuery()` in `scripts/firebase.js`.
- A Firestore list that one user can write from two screens loses lines if the write is read-modify-write. Use arrayUnion and arrayRemove (`threadAdd`, `threadDrop` in journalthread.js).
- `data/glossary.json` is kept in display order; the glossary page does not sort. Add an entry where it should appear.
- A data edit needs a new `version` in `data/manifest.json` and a Companion cache bump.
- Some files are CRLF on disk but LF in git (`damage.html`): the first edit shows the whole file as changed. Harmless; check with `git diff --ignore-cr-at-eol --stat`.
- `firestore.rules` has no catch-all since batch 16: a new Firestore collection or field a player writes needs a rules block and a check in `gaslight/tests/rules/rules.test.mjs` (`cd gaslight && npm run test:rules`), or it is refused once published. The emulator needs Java 21: `C:\Program Files\Microsoft\jdk-21.0.13.102-hotspot\bin` on PATH (a shell opened before the install does not have it).
