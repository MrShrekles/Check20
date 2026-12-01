# Pitfalls: traps on this machine and in this repo

Shell and files
- `sed -i` strips CRLF. Edit with `tools/edit.py` (`sub`, `append`, `tick`): it keeps each file's endings and fails loudly when the text is not found.
- Some files have mixed endings (`components/sidebar.html`). A helper that "restores CRLF" rewrites the whole file. `tools/edit.py` handles it; after any edit run `git diff --stat` and distrust a small change that shows hundreds of lines.
- Bash heredocs mangle quotes and backslashes (a `\\n` arrives as a newline). Write helper scripts to a file, then run them.
- Check line endings with `file <path>` before a scripted edit.
- A file can hold mixed line endings (`gaslight/styles/rollcards.css` had 58 LF lines among 822 CRLF). An edit helper that tests `"\r\n" in raw` then makes the whole file CRLF. Check endings with Python on the bytes of `git show HEAD:<file>`: in Git Bash `grep -c $'\r'` drops the CR and counts every line. An edit to LF `data/monstermod.json` once came out CRLF (691-line diff for 9 changes): after any data edit run `git diff --stat`, and fix with a bytes replace of CRLF to LF.
- Never `open(p,'wb').write(open(p,'rb').read()...)` in one line: the write opens (and empties) the file first. Read into a variable, then write.

Git and Dropbox
- A commit may print "unable to write new index file". The commit landed; Dropbox held the lock. Check with `git log -1`.
- Isolated agent worktrees fail here (drive-letter case). Work in the main checkout.
- `gaslight/node_modules` is Dropbox-ignored (NTFS stream `com.dropbox.ignored`): a fresh clone needs `npm install` in `gaslight`, for the rules tests only.

Sessions
- More than one session may work in this repo at once (seen 2026-11-15). `git add -A` would sweep up the other session's half-done files. Commit your own paths; check `.claude/brain/now.md` to see what else is in flight.

Code
- Old CSS variable names fail `css-tokens.test.mjs`, in the apps and (since 2026-11-21) on the website, where they no longer resolve. A page theme recolours by redefining the token (`--teal`, `--surface`) in its scope (`monster.css`, `gods.css`). Map: dark-1 to bg, dark-2 to surface, dark-3 to edge, theme-1/2/3 to teal-deep/teal/teal-soft, gold-1/2/3 to gold-deep/gold-dark/gold-bright, warm-3 to cream, text-plain to text, text-gold to gold-bright, text-cream to text-soft, border-radius to radius-md, box-shadow to shadow, red-1/2 to danger. Plain --gold is goldenrod.
- Anything new the Companion loads must go in PRECACHE in `companion/service-worker.js`, with a cache version bump, or it breaks offline.
- No global `const ORIGIN_COLORS` in any Forge script: `origin-colors.js` loads first and a duplicate breaks the whole Forge.
- The Companion is a classic script, not a module. Shared code reaches it only through `scripts/check20/bridge.js`.
- One browser profile shares localStorage across tabs, so a two-window test with one profile is one user, not two.
- localStorage and IndexedDB belong to the address: `localhost:5500` and `127.0.0.1:5500` hold different saves. When "my saves are gone", ask which address first.
- A popped-out sheet is the same live element moved into another window's document (`setWinPopped`, dock.js). Anything the sheet opens must take its document from the sheet (`root.ownerDocument`, `homeOf(charId)` in `sheethome.js`), never the global `document`. The popup opens a real page (`sheet-pop.html`) and fills it once loaded: filling `about:blank` is wiped in Firefox.
- A window that lets the pointer through (`map-busy`) cannot also show :hover.
- A map drag mode that changes the map as the pointer moves (not only on release) belongs in `KEEP_ON_CANCEL` (`tools.js`, used by `endDrag(e, cancelled)` for pointerup and pointercancel), or a cancelled drag loses its undo.
- Each scene keeps its own items, so anything that should follow a character between scenes must be carried: `carryLooks()` in `gaslight/scripts/tokenart.js` (art, glyph, colour by charId or playerUid), called by `switchScene` and `dropToken`.
- The table's `* { margin: 0 }` reset (base.css) strips a modal dialog's centring; `dialog:modal { margin: auto }` puts it back.
- Token pictures: a local image key the store lacks is asked for once (`localMissing`, `backdrop.js`), or every frame re-reads IndexedDB.
- A bag is bulk 0 plus `carry`; `carryOf(e)` reads an old save's negative bulk as carry. A saved item copies its fields when added, so a Backpack added before `carry` existed has none: type it in the item editor's Carry field.
- Origin tags: the website uses `originChip()` in `scripts/origin-colors.js` (a classic script: a page must load it before its own script), the sheet uses `originTag()` in `scripts/check20/sheet/origins.js`. Both leave Pure untagged on purpose.
- The website loads `tokens.css` before `main.css`, so a rule that leaned on a fallback (`var(--text-muted, #888)`) now gets the token.
- `words.test.mjs` fails on an em dash inside a quoted string in the scripts, the table and Companion pages, or on GM in `data/*.json`.
- A test that compares a whole object (`is(scaleOf(x), {per, unit})`) breaks when a field is added. Update the test's object; do not drop the field.
- Open: `scripts/search.js` labels `data/medicine.json` entries with page `reference.html`, but medicine lives on `worldbuilding.html`.
- `gaslight/tools/keys.mjs` writes LF; restore CRLF on the file it writes.
- After adding or changing a picture in `assets/species/` (or a big one anywhere in `assets/`), run `python tools/shrink-images.py` (needs Pillow), or `web-images.test.mjs` fails and the site shows no picture.
- After editing a data file the website search reads (spells, weapons, armor, items, species, class-new, enchanted, medicine...), run `node tools/build-search-index.mjs`, or `search-index.test.mjs` fails.
- The `armour` enum value in code (`gearKind`, `.kind-armour`) stays by design. Only user-facing text says Armor.

Audit scripts
- `tools/audit/orphans.py` and `deadcss.py` match by name. A name that appears anywhere counts as used, so they under-report. Grep each hit before deleting.
- `deadcss.py` misses names built as `prefix${n}` when the prefix does not end in `-` (`c20-s${n}`): those report unused but are not.

Rules in code (built 2026-11-15, do not write these a second time)
- Most rulings are one choke point (`isFreeStep`, `legFeet`, `shareableItems`, `longRest`): find the shared function, change it there, add a test block to `gaslight/tests/rulings.test.mjs`. Read the code before planning a ruling as new work: half were already mostly built.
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
- Some files are CRLF on disk but LF in git (`damage.html`, and the conditions, downloads, downtime and glossary pages): the first edit shows the whole file as changed. Harmless; check with `git diff --ignore-cr-at-eol --stat`.
- Before trusting a rules block, grep every `doc(` and `collection(` path and field-path update (the journal thread `thread.<uid>` was once allowed only by the old catch-all).
- `firestore.rules` has no catch-all since batch 16: a new Firestore collection or field a player writes needs a rules block and a check in `gaslight/tests/rules/rules.test.mjs` (`cd gaslight && npm run test:rules`), or it is refused once published. The emulator needs Java 21: `C:\Program Files\Microsoft\jdk-21.0.13.102-hotspot\bin` on PATH (a shell opened before the install does not have it).
