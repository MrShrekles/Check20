# Pitfalls: traps on this machine and in this repo

Shell and files
- `sed -i` strips CRLF. Edit with the editor tools or a Python helper that restores the file's line endings.
- Bash heredocs mangle quotes and backslashes. Write helper scripts to a file, then run them.
- Check line endings with `file <path>` before a scripted edit.
- Never `open(p,'wb').write(open(p,'rb').read()...)` in one line: the write opens (and empties) the file first. Read into a variable, then write.

Git and Dropbox
- A commit may print "unable to write new index file". The commit landed; Dropbox held the lock. Check with `git log -1`.
- Isolated agent worktrees fail here (drive-letter case). Work in the main checkout.
- Two old branches at `ed57d18` are kept on purpose until the user rules (ROADMAP 1.3).

Sessions
- More than one session may work in this repo at once (seen 2026-11-15). `git add -A` would sweep up the other session's half-done files. Commit your own paths; check `.claude/brain/now.md` to see what else is in flight.

Code
- Old CSS variable names fail `css-tokens.test.mjs`. Map: dark-1 to bg, dark-2 to surface, dark-3 to edge, theme-1/2/3 to teal-deep/teal/teal-soft, gold-1/2/3 to gold-deep/gold/gold-bright, text-plain to text, text-cream to text-soft.
- Anything new the Companion loads must go in PRECACHE in `companion/service-worker.js`, with a cache version bump, or it breaks offline.
- No global `const ORIGIN_COLORS` in any Forge script: `origin-colors.js` loads first and a duplicate breaks the whole Forge.
- The Companion is a classic script, not a module. Shared code reaches it only through `scripts/check20/bridge.js`.
- One browser profile shares localStorage across tabs, so a two-window test with one profile is one user, not two.
- `gaslight/tools/keys.mjs` writes LF; restore CRLF on the file it writes.
- After editing a data file the website search reads (spells, weapons, armor, items, species, class-new, enchanted, medicine...), run `node tools/build-search-index.mjs`, or `search-index.test.mjs` fails.
- The `armour` enum value in code (`gearKind`, `.kind-armour`) stays by design. Only user-facing text says Armor.

Audit scripts
- `tools/audit/orphans.py` and `deadcss.py` match by name. A name that appears anywhere counts as used, so they under-report. Grep each hit before deleting.
- `deadcss.py` misses names built as `prefix${n}` when the prefix does not end in `-` (`c20-s${n}`): those report unused but are not.
