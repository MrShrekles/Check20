# Shek-Forge Roadmap

Planning document for turning Shek-Forge (the JSON editor in `shek-forge/`) into a
desktop app that is safe to use, easy to use, and automates most of the busywork
around editing ARC20 data. Written 2026-10-13 after reading the whole Forge and
checking it against every file in `data/`.

The roadmap has three parts. **Findings** covers what is true today. **Decisions**
covers what we're doing about it and why. **Tasks** is an ordered list that a
cheaper model can work through one item at a time.

---

## 1. Findings

### 1.1 Saving can destroy or rewrite data (most urgent)

I ran the server's own `analyzeStructure` → `reconstructStructure` pipeline over
every data file. That is exactly what a Save does.

| Result | Files |
| --- | --- |
| **Lossy: a save destroys data** | `damage.json` (the whole `types` object and the `rule` string are dropped; Save would write `{}`), `vocab.json` (drops `$comment`, `rarity.colors`, `rarity.retired`), `manifest.json` (generated file, should never be edited) |
| **Lossless but reformatted on save** | `traps.json` (one-line objects), `unions.json` (inline arrays), `business.json` (4-space indent, no final newline), `loot.json` (several keys per line) |
| Byte-identical after save (ignoring CRLF) | the other 24 files |

The server also always writes LF line endings, while every data file in the
working tree uses CRLF. So the first save of any file rewrites every line of it
as far as git is concerned.

### 1.2 Anyone on the internet can write to your data folder

- `server.js` calls `app.use(cors())` with no options, so any website you visit
  can make requests to `localhost:3000`. That includes `POST /api/file/...`,
  which overwrites a data file.
- `app.listen(PORT)` binds every network interface, so anyone on the same Wi-Fi
  can reach it too.
- Filenames from the URL are only checked for a `.json` suffix. On Windows,
  `..%5C..%5Cx.json` escapes the data folder, and `/api/backups/restore` takes an
  unchecked `backupName`.

### 1.3 The Forge guesses what each file is, and sometimes guesses wrong

`detectFileType()` sniffs field names on the first entry. Results today:

- `loot.json` is detected as `generic`, so the dedicated loot editor never
  loads. Even if it did, it filters on `_group === 'tiers'`, and the current
  file's shape (`{ "tiers": [...] }`) produces no `_group`.
- `damage.json`, `vocab.json`, `gods.json`, `conditions.json`, `business.json`,
  `classes.json` and `monstermod.json` all fall back to `generic`.
- Adding a field to one entry can silently change which editor a file gets.

### 1.4 Game vocabulary is hardcoded in ~10 places and the Forge is spreading the drift

The repo already has a rule for this, written in `data/vocab.json`'s own
`$comment`: rulebook terms live in `glossary.json`, and machine vocabulary
(rarity ladder, colours, check keys) lives in `vocab.json`. The site follows it
through `scripts/arc-vocab.js`. The Forge ignores it:

| Where | Hardcoded | Disagrees with |
| --- | --- | --- |
| `editor-monster.js:47` | `'Half Action'`, `'Off Action'` | glossary: `Half-Action`, `Off-Action` |
| `monster-forge.js:6-15` | rarity `Epic`; damage types `Arcane, Chaos, Cold, Crystal, Chrono, Radiant, Tech`; no `Ice` | `vocab.json` retired `epic`; `damage.json` has none of those types but does have `Ice` |
| `editor-class.js:7`, `editor-enchanted-item.js:22` | `'Half Action'` + `'Off-Action'` (mixed) | glossary |
| `editor-species.js:4`, `editor-progression.js:23` | `'Half-Action'`, `'Off-Action'` | (correct) |
| `editor-loot.js:15` | rarity includes `mythic` | `vocab.json` retired `mythic` → `legendary` |
| `editor-toolbar.js:202`, `editor-enchanted-item.js:10` | checks list includes `Mental`, `Physical` | those are check *categories* in `vocab.json`, not checks |
| `editor-toolbar.js:227` | condition list | `conditions.json` / glossary (they match today, but nothing keeps them in sync) |
| `editor-qc-shared.js`, `editor-class.js:278`, `editor-species.js:409` | three separate AI-word lists | each other |

The data already shows the result: `"Half Action"` ×7 vs `"Half-Action"` ×42,
`"Off Action"` ×6 (all in `monsterbook.json`, the only editor offering that
spelling) vs `"Off-Action"` ×159, and retired `"Mythic"` ×14 in
`monsterbase.json` / `monstertype.json`. Whatever the dropdown offers ends up in
the data.

### 1.5 Nothing downstream of a save is automated

- `data/manifest.json` (what the Check20 overlay uses to decide whether to
  refetch) is only rebuilt when someone remembers to run
  `node overlay/scripts/build-data-manifest.mjs`.
- Backups go to `data/.backups/`. Git tracks that folder, so every save adds git
  noise. Netlify publishes `.` from the repo, so the backups may also be publicly
  served. Check `https://<your-site>/data/.backups/` to confirm.
- In the main repo, the only commit that touches `data/` is the baseline
  (`e60aa9a`). Data edits pile up uncommitted alongside code work.
- The Forge polls `/api/files` every 10 s, and each poll re-parses all ~2.6 MB of
  JSON.

### 1.6 Project hygiene

- `shek-forge/` is its **own git repo**, and the main repo deliberately ignores
  it. Its last commit is 2026-07-08. About 2,800 changed lines across 28 files
  are uncommitted, so one bad edit could wipe out months of work.
- The data folder defaults to a hardcoded absolute path
  (`C:\Users\Shrek\Dropbox\...`). It breaks on any machine with a different
  username or Dropbox location. "Change folder" isn't persisted across restarts.
- `shek-forge/Roll20/` (the Roll20 sheet) has nothing to do with the Forge.
  `files.zip`, the empty `monster-forge/` directory and `PROPOSAL.md` (whose
  ideas are mostly built now) are leftovers.
- There are no tests.

### 1.7 What's good and worth keeping

- The plugin shape works: `registerEditor(type, { render, entryRow, newEntry, qcCount, ... })`.
  There are 20 editors, each self-contained, and a cheap model can safely edit one.
- Undo/redo is routed through the single `markUnsaved()` choke point. Drafts
  survive crashes via localStorage.
- The quality checks are specific to ARC20 and good: summon rules, dice syntax,
  broken `[Monster]` links, AI-sounding words, and duplicates. The Alerts page
  already scans every file.
- The Forge already borrows the site's canonical modules (`/shared/origin-colors.js`).
  That is the right pattern, and the vocab fix extends it.
- Several site renderers are already split out (`curses-render.js`,
  `unions-render.js`, `vehicles-render.js`, `enchanted-render.js`,
  `class-codex-render.js`, `species-codex-render.js`), which makes live previews
  cheap for those types.

---

## 2. Decisions

Your answers (2026-10-13): **desktop app**, **multi-device but only you**, and
**show changes + one-click commit, no auto-push**.

### D1. Make it safe first, and make it an app second (pushing back on the framing)

You asked to "upgrade it to an app". The window itself is about a day of work.
The real gaps are in §1.1–1.4: saves that can wipe a file, an open write API,
editors chosen by guesswork, and dropdowns that write non-canonical spellings
into the data. Wrapping that in Electron only gives the same risks a nicer
window. Phase 0 and Phase 1 come first.

### D2. Keep vanilla JS and the plugin architecture; no framework rewrite

"Improve it in every way" could suggest moving to React or Svelte. Don't. That
would mean rewriting about 12k lines and 20 editors that work, and the result
would be harder for cheaper models to change safely. Improvements go into the
shell (`app.js`) and into shared helpers that editors adopt one at a time.

### D3. An explicit file registry beats detection

New file: `shek-forge/config/files.json`. It records each file's editor type,
friendly label, sidebar group, site page, and flags (`hidden`, `raw`,
`openWith`). `detectFileType()` stays only as a fallback for files the registry
doesn't list. See §3.1 for the initial contents.

### D4. Vocabulary follows the repo's existing rule

Option lists come from `glossary.json` (terms) and `vocab.json` (rarity, check
keys), loaded through the site's own `scripts/arc-vocab.js` plus a small
Forge-side loader. Damage types come from `damage.json`'s keys and origins from
`origin-colors.js`. Context-specific subsets the glossary can't express (for
example "which action types a monster feature may use") live in
`shek-forge/config/vocab-extra.json` and must use glossary spellings. The
canonical spellings are the glossary's: **`Half-Action`, `Off-Action`**.

The Forge never silently changes existing values. A value outside the list
stays selected and is labelled "(not in vocabulary)", and a QC rule flags it with
a one-click fix. A bulk "Normalize spellings" tool lets you fix the 27 existing
outliers yourself.

### D5. Desktop app = Electron run from source, launched by a shortcut

- Electron, because you already run Electron 33 for the overlay and the Forge
  needs Node for file access anyway. `main.js` starts the existing Express
  server in-process and opens a window on it. `npm start` keeps working without
  Electron, which remote mode needs.
- **No installer for now.** The Forge's code lives in Dropbox, so every PC gets
  code updates for free. An installer would need a reinstall per update, or
  auto-update through GitHub releases, which the overlay is already blocked on.
  Each PC runs `npm install` once and gets a Desktop/Start-menu shortcut.
- `node_modules` gets marked Dropbox-ignored so Electron's ~200 MB of binaries
  aren't synced.

### D6. Multi-device: your PC stays the only source of truth

- **Other PCs:** Dropbox already syncs `data/` and the Forge code. Each PC runs
  its own Forge. Version checks on save (task F0.8) and live file watching
  (F3.1) catch Dropbox bringing in edits from the other machine.
- **Phone/tablet:** a "Remote access" mode serves the Forge from your running
  PC to other devices, with a secret pairing token and a QR code. It works on
  home Wi-Fi as-is, or anywhere with [Tailscale](https://tailscale.com) (free;
  not installed on this PC yet). The phone gets a single-pane responsive layout
  and can install the Forge as a home-screen app.
- **Rejected for now: a hosted/cloud editor.** It would need either a second
  copy of the data (Firebase), which then has to sync with Dropbox and git, or
  GitHub-API commits that clash with local edits. The trade-off of the chosen
  design is that the phone only works while the PC is on. That's revisited in
  Phase 6 if it becomes a real limitation.

### D7. Automation: do what's mechanical, never decide what's editorial

| Automated | Not automated |
| --- | --- |
| Autosave 2 s after you stop typing (with backups, undo, and version checks behind it) | Pushing to GitHub/Netlify |
| Rebuilding `manifest.json` after every save | Rewriting prose that QC flags (it suggests; you apply) |
| Live reload when a file changes on disk | Normalizing vocabulary in existing data (one click, but you click it) |
| Writing the commit message | Choosing which branch data commits go to (the Forge shows the current branch and notes when it isn't `main`) |
| Offering to update `[Monster]` links after a rename | |
| Background QC scan at startup | |

Autosave is the default because, with three devices and Dropbox, unsaved state
held in a browser tab is a bigger risk than an extra save. It can be turned off
in Settings.

### D8. Backups move to `shek-forge/.backups/`

That folder is gitignored and never deployed. Retention becomes: the newest 20
per file, plus the newest per day for 14 days, and a new backup only if the last
one is more than 10 minutes old (so autosave doesn't flood it). Restore also
reads the old `data/.backups/` folder. Leave the old folder in place until you
decide to delete it, which is your call because it is tracked in the main repo.

### D9. The Forge commits only `data/*.json`, and only when you click

The Changes panel lists changed data files with entry-level summaries (`+2
spells, ~5 edited: Firebolt, Ward...`). It commits with a pathspec so nothing
else that's staged gets swept in. The current branch is shown prominently. You
are currently on `auth-accounts`, and data commits will land on whatever branch
is checked out.

---

## 3. Reference

### 3.1 Initial file registry (`shek-forge/config/files.json`)

`type` is the `registerEditor` key. `raw` means whole-file raw JSON editing only
(F4.8). `sitePage` is relative to the repo root.

| File | type | label | group | sitePage | notes |
| --- | --- | --- | --- | --- | --- |
| armor.json | armor | Armor | Gear | armor.html | |
| business.json | generic | Businesses | Generators | worldbuilding.html | |
| class-new.json | class | Classes | Characters | class.html | |
| classes.json | generic | Classes (legacy) | Characters | class.html | still read by `char_class.js`, `character.js`, `class-codex-data.js`. **Ask the user** whether it's retired |
| conditions.json | generic | Conditions | Rules | conditions.html | |
| curses.json | curse | Curses & Diseases | Rules | curse.html | |
| damage.json | raw | Damage Types | Rules | damage.html | lossy in form mode |
| enchanted.json | enchantedItem | Enchanted Items | Gear | enchanted.html | |
| enchantedgen.json | enchanted | Enchantment Parts | Generators | worldbuilding.html | |
| glossary.json | glossary | Glossary | Rules | glossary.html | |
| gods.json | generic | Gods | World | gods.html | |
| hexgen.json | hexgen | Hex Tables | Generators | hexgen.html | |
| items.json | item | Items | Gear | gear.html | |
| loot.json | loot | Loot Tiers | Generators | worldbuilding.html | needs F1.2 |
| manifest.json | — | — | — | — | `hidden: true`, generated by `overlay/scripts/build-data-manifest.mjs` |
| medicine.json | medicine | Medicine | Gear | worldbuilding.html | |
| monsterbase.json | monster | Monster Bases | Bestiary | monster.html | `openWith: "/monster-forge.html"` |
| monsterbook.json | monster | Bestiary | Bestiary | monster.html | |
| monstermod.json | generic | Monster Mods | Bestiary | monster.html | `openWith: "/monster-forge.html"` |
| monstertype.json | monster | Monster Types | Bestiary | — | read by `monsterGenerator.js` |
| progression.json | progression | Progression Items | Gear | enchanted.html | |
| quest.json | quest | Quest Hooks | Generators | worldbuilding.html | |
| species.json | species | Species | Characters | species.html | |
| spells.json | spell | Spells | Rules | spellcasting.html | |
| surges.json | surge | Surges | Rules | tables.html | |
| traps.json | traps | Traps | Generators | worldbuilding.html | |
| unions.json | union | Unions | Characters | unions.html | |
| vehicles.json | vehicle | Vehicles | Gear | vehicles.html | |
| vocab.json | raw | Vocabulary | Rules | — | lossy in form mode |
| weapons.json | weapon | Weapons | Gear | weapons.html | |
| worldbuilding.json | worldbuilding | Worldbuilding | Generators | worldbuilding.html | |

Icons come from the existing `TYPE_CONFIG` in `app.js`. The registry only
overrides an icon when it sets one.

### 3.2 Target layout of `shek-forge/`

```
shek-forge/
  server.js            createApp()/start() (F0.2); `node server.js` still works
  lib/structure.js     analyze/reconstruct/detect/isRoundTripSafe (F0.2, F0.4)
  lib/format.js        format-preserving JSON writer (F0.7)
  lib/config.js        per-machine settings in %APPDATA%/shek-forge (F0.6)
  config/files.json    file registry (F1.1)
  config/vocab-extra.json  context subsets of glossary vocab (F1.4)
  desktop/main.js      Electron entry (F2.1)
  desktop/preload.js   native bridges (F2.3)
  public/...           unchanged structure; new shell modules as tasks add them
  test/*.test.js       node --test
  .backups/            gitignored (F0.9)
```

---

## 4. Conventions for whoever executes a task

Read this section and then **exactly one task**. Do only that task.

- **Paths** are relative to the repo root (`Rulebook Project/`). The Forge lives
  in `shek-forge/`, which is a **separate git repo**. Commit Forge work with
  `git -C shek-forge ...`, never in the main repo (it ignores `shek-forge/`).
  Tasks that touch the main repo say so.
- **Never change the contents of `data/*.json`** unless the task explicitly says
  to. Tests read real data files read-only. Anything that writes goes to a temp
  copy (`fs.mkdtempSync(path.join(os.tmpdir(), 'forge-'))`).
- **No browser tests and no screenshots.** Verify with `npm test` (in
  `shek-forge/`) where the task defines tests, plus a quick
  `node -e "require('./server')"`-style smoke check where relevant. List the
  manual check for the user in your final message.
- **Style:** vanilla JS, no build step, no new frameworks. Match the surrounding
  code: 4-space indent, `// ── SECTION ───` headers, short comments that say
  *why*. Existing editors use inline `onclick=` strings, so keep that inside
  those editors. New shell code uses `addEventListener`. Escape everything with
  `escHtml` / `escAttr`.
- **Dependencies:** add one only when the task names it.
- **Model tags:** untagged tasks are sized for a cheaper model. **[STRONG]** tasks
  involve cross-cutting design or subtle correctness and should go to a stronger
  model.
- **Done:** tick the box in the index below, commit with a one-line summary
  (`git -C shek-forge commit`), and stop.

---

## 5. Task index

**Phase 0: Make saving safe**
- [x] F0.1 Snapshot the Forge repo
- [x] F0.2 Split pure structure code out of `server.js`; add test runner
- [x] F0.3 Round-trip test over every data file
- [x] F0.4 Refuse to save files whose shape the form editor can't round-trip
- [x] F0.5 Lock down the server (localhost only, no CORS, safe filenames)
- [x] F0.6 Relative default data folder + persisted per-machine settings
- [x] F0.7 Format-preserving writes (indent, EOL, inline arrays/objects)
- [x] F0.8 Version check on save (409 on conflicting edits)
- [x] F0.9 Move backups to `shek-forge/.backups/` with smarter retention

**Phase 1: Tell the Forge what things are**
- [x] F1.1 File registry drives type, labels, hidden files
- [x] F1.2 Make the loot editor work with the current `loot.json`
- [x] F1.3 Sidebar shows friendly names grouped by section
- [x] F1.4 Shared vocabulary loader (`FORGE_VOCAB`)
- [x] F1.5 Vocab: contextual toolbar (checks, conditions)
- [x] F1.6 Vocab: monster editor
- [x] F1.7 Vocab: Monster Forge page
- [x] F1.8 Vocab: class, species, enchanted-item, progression editors
- [x] F1.9 Vocab: loot rarity
- [x] F1.10 QC rule: non-canonical vocabulary, with one-click fix
- [x] F1.11 Bulk "Normalize spellings" tool in Alerts
- [x] F1.12 One shared AI-word / grammar list

**Phase 2: Desktop app**
- [x] F2.1 [STRONG] Electron shell around the existing server
- [x] F2.2 Launcher, shortcuts, Dropbox-ignore `node_modules`
- [x] F2.3 Native folder picker and "Open in Explorer"
- [x] F2.4 Bundle fonts locally (works offline / over LAN)
- [x] F2.5 App menu with shortcuts

**Phase 3: Automation**
- [x] F3.1 Watch the data folder and push changes (replace 10 s polling)
- [x] F3.2 Rebuild `manifest.json` after saves
- [x] F3.3 Autosave
- [x] F3.4 Git status + commit endpoints
- [x] F3.5 [STRONG] Entry-level diff summary vs `HEAD`
- [x] F3.6 Changes panel UI with one-click commit
- [x] F3.7 Background alerts scan at startup
- [x] F3.8 [STRONG] Rename propagation for `[Monster]` links
- [x] F3.9 Cross-file find & replace

**Phase 4: Make it pleasant**
- [x] F4.1 Replace `prompt()` with an in-app input dialog
- [x] F4.2 Dialog and button accessibility
- [x] F4.3 Toasts with an action button; delete → undo toast
- [x] F4.4 Home dashboard
- [x] F4.5 Command palette (Ctrl+K)
- [x] F4.6 Universal Duplicate entry
- [x] F4.7 Reorder and sort entries
- [x] F4.8 Raw JSON mode (per entry, and whole file for `raw` types)
- [x] F4.9 "View on site" (local site server)
- [x] F4.10 [STRONG] Live preview harness
- [x] F4.11 (enchanted, class skipped - see commit)Preview adapters for the remaining split-out renderers
- [x] F4.12 Keyboard shortcut help overlay
- [x] F4.13 Entry-list performance pass
- [x] F4.14 Monster files open in Monster Forge from the dashboard
- [x] F4.15 Housekeeping: retire leftovers, write `shek-forge/README.md`

**Phase 5: Other devices**
- [x] F5.1 Detect and surface Dropbox conflicted copies
- [x] F5.2 [STRONG] Remote access mode (token, QR code)
- [x] F5.3 [STRONG] Responsive single-pane layout for phones
- [x] F5.4 Installable on the phone (web app manifest)
- [x] F5.5 [STRONG] Entry-level saves (fewer conflicts between devices)

**Phase 6: Deferred, needs a decision from you**: see §7.

---

## 6. Task specs

### Phase 0: Make saving safe

#### F0.1 Snapshot the Forge repo
- **Files:** `shek-forge/.gitignore`
- **Do:** Add `*.tmp.*` and `.backups/` to `shek-forge/.gitignore`. Run
  `git -C shek-forge status`, then commit everything else as-is with the message
  `Snapshot before roadmap work`. Don't review or change the code.
- **Done when:** `git -C shek-forge status --short` is empty apart from ignored files.

#### F0.2 Split pure structure code out of `server.js`; add a test runner
- **Files:** `shek-forge/server.js`, new `shek-forge/lib/structure.js`, `shek-forge/package.json`, new `shek-forge/test/structure.test.js`
- **Do:**
  1. Move `detectFileType`, `analyzeStructure` and `reconstructStructure`
     unchanged into `lib/structure.js` with `module.exports = { ... }`.
     `server.js` requires them.
  2. Wrap app construction in `function createApp({ dataFolder })`, which
     returns the Express app. Add `function start({ port = 3000, host = '127.0.0.1', dataFolder } = {})`,
     which returns a Promise resolving to `{ server, port }`. Export both. Keep
     `if (require.main === module) start();` so `node server.js` and `START.bat`
     still work.
  3. Add `"test": "node --test test/"` to `package.json` scripts.
  4. `test/structure.test.js`: one small test per structure type (`array`,
     `wrapped`, `nested`, `grouped`, `mixed`) using inline fixtures, asserting
     `reconstructStructure(analyzeStructure(x), clone(data))` deep-equals `x`.
- **Done when:** `npm test` passes, and `node server.js` still serves the Forge.
  (Note: F0.5 changes the default host. Leave the host as it is today in this
  task.)

#### F0.3 Round-trip test over every data file
- **Depends:** F0.2
- **Files:** new `shek-forge/test/data-roundtrip.test.js`
- **Do:** For each `*.json` in `../data` (read-only), parse it, run
  analyze → reconstruct on a deep clone of `structure.data`, and compare with
  `assert.deepStrictEqual`. Collect failures instead of throwing on the first.
  The test passes when the failing set is exactly
  `['damage.json', 'manifest.json', 'vocab.json']`. Put a comment in the file
  explaining that F0.4 makes these read-only, so the set must not grow.
- **Done when:** `npm test` passes. Temporarily breaking `reconstructStructure`
  makes it fail.

#### F0.4 Refuse to save files the form editor can't round-trip
- **Depends:** F0.3
- **Files:** `shek-forge/lib/structure.js`, `shek-forge/server.js`, `shek-forge/public/app.js`, `shek-forge/public/styles.css`, tests
- **Do:**
  1. Add `isRoundTripSafe(parsed)` to `lib/structure.js` (the same check F0.3
     does) and export it. Change F0.3's test to use it.
  2. `GET /api/file/:filename` adds `readOnly: true` and
     `readOnlyReason: 'This file has a shape the form editor cannot save without losing data.'`
     when the check fails.
  3. `POST /api/file/:filename` re-checks the file on disk and returns
     `409 { error: readOnlyReason }` when it isn't safe.
  4. Client: when `json.readOnly`, store `state.readOnly = true`, show a banner
     at the top of `#fieldEditor` with the reason, make `saveFile()` show a toast
     instead of posting, and hide the New and Delete buttons. Reset it on the
     next `openFile`.
  5. Test: start the app on a temp copy of `data/`, then POST to `damage.json`
     and expect 409 with the file unchanged.
- **Done when:** tests pass. Manual check for the user: open `damage.json` and
  see the banner; Save does nothing.

#### F0.5 Lock down the server
- **Depends:** F0.2
- **Files:** `shek-forge/server.js`, `shek-forge/package.json`, tests
- **Do:**
  1. Remove `cors` (the `require`, the `app.use`, and the dependency in
     `package.json`). The Forge's pages are same-origin, so nothing needs it.
  2. Default host `127.0.0.1`.
  3. Add `safeName(name)`: it must match `/^[A-Za-z0-9 ._()-]+\.json$/`, must
     not contain `..`, and `path.resolve(folder, name)` must start with
     `path.resolve(folder) + path.sep`. Use it on every route that takes
     `:filename`, `:backup` or `backupName`. Respond 400 on failure.
  4. `POST /api/folder` requires an absolute path to an existing directory.
  5. Tests: requests for `..%5Cx.json`, `..%2Fx.json` and `a/b.json`, and a
     restore with `backupName: '..\\..\\x.json'`, all return 400.
- **Done when:** tests pass, and the Forge still loads and saves normally.

#### F0.6 Relative default data folder + persisted per-machine settings
- **Depends:** F0.2
- **Files:** new `shek-forge/lib/config.js`, `shek-forge/server.js`
- **Do:**
  1. `lib/config.js`: the config dir is
     `path.join(process.env.APPDATA || path.join(os.homedir(), '.config'), 'shek-forge')`
     (per machine, outside Dropbox). It exports `load()` and `save(patch)` over
     `config.json` in that dir. Missing file → `{}`.
  2. Data folder resolution order: `opts.dataFolder` → `process.env.DATA_FOLDER`
     → `config.dataFolder` → `path.resolve(__dirname, '..', 'data')`. Remove the
     hardcoded `C:\Users\Shrek\...` path.
  3. `POST /api/folder` persists through `save({ dataFolder })` instead of
     mutating `process.env`.
- **Done when:** with no config, the Forge opens `../data`. After changing
  folders and restarting, the choice persists.

#### F0.7 Format-preserving writes
- **Depends:** F0.2
- **Files:** new `shek-forge/lib/format.js`, `shek-forge/server.js`, new `shek-forge/test/format.test.js`
- **Do:**
  1. `detectFormat(rawText)` returns
     `{ indent, eol, finalNewline, inlineArrays, inlineObjects }`:
     - `indent`: the leading whitespace of the first indented line (`'  '`, `'    '` or `'\t'`).
     - `eol`: `'\r\n'` if the text contains `\r\n`, else `'\n'`.
     - `finalNewline`: the text ends with a newline.
     - `inlineArrays`: some line contains `[` followed by a `"` or digit and then a `]`, all on that same line.
     - `inlineObjects`: some line matches `/^\s*\{ "/` and ends with `}` or `},`.
  2. `formatJson(value, fmt)`: a recursive pretty-printer equivalent to
     `JSON.stringify(value, null, fmt.indent)`, with two exceptions:
     - when `inlineArrays` is set, an array of primitives whose one-line form
       (`["a", "b"]`, `", "`-separated) fits in 100 columns at its indentation
       prints on one line;
     - when `inlineObjects` is set, a flat object with only primitive values
       whose one-line form (`{ "k": v, "k2": v }`) fits in 100 columns prints
       on one line.

     Empty arrays print `[]` and empty objects `{}`. Join lines with `fmt.eol`
     and append it if `finalNewline` is set.
  3. Save and restore paths: read the raw text, `detectFormat`, write with
     `formatJson`.
  4. Test: for every data file, compare `formatJson(JSON.parse(raw), detectFormat(raw))`
     with `raw`. Files other than `loot.json`, `damage.json`, `vocab.json` and
     `manifest.json` must be byte-identical. Print the list of files that
     differ.
- **Done when:** the test passes. If `traps.json` or `unions.json` can't be made
  identical without special-casing, stop and report rather than special-casing
  filenames.

> **Done differently (2026-10-13):** detect-style-and-reformat could not reproduce hand-aligned files (traps, unions, enchanted), so `lib/format.js` also has `formatPreserving(value, raw)`, which reuses the original text of every unchanged subtree and styles only new/edited values. The server saves with it. Unchanged saves are byte-identical for all data files.

#### F0.8 Version check on save
- **Depends:** F0.2
- **Files:** `shek-forge/server.js`, `shek-forge/public/app.js`, `shek-forge/public/monster-forge.js` (its POST is near line 1008)
- **Do:**
  1. `GET /api/file` returns
     `version = sha256(rawText).slice(0, 16)` (via `crypto.createHash`).
  2. `POST` accepts `{ data, baseVersion, force }`. If `baseVersion` is present,
     doesn't match the current file, and `force` isn't set, respond
     `409 { error: 'changed', currentVersion }`. A successful save returns the
     new `version`.
  3. `app.js`: store `state.version` on open and after a save. Send
     `baseVersion`. On a `changed` 409, show a 3-button dialog (build it next to
     `confirm2`, same styling): *"{file} changed since you opened it (another
     device, Dropbox, or Monster Forge)."* with **Reload theirs** (discards
     yours, reopens), **Keep mine** (re-POST with `force: true`) and **Cancel**.
  4. `monster-forge.js`: track a version per file and send `baseVersion`; on
     409, show a toast telling the user to reload.
  5. Tests for 409 / force / success.
- **Done when:** tests pass.

#### F0.9 Backups to `shek-forge/.backups/` with retention
- **Depends:** F0.2, F0.5
- **Files:** `shek-forge/server.js`
- **Do:**
  1. New backup root: `path.join(__dirname, '.backups', filename)`.
  2. Backups are skipped when the newest one for the file is less than 10
     minutes old, unless called with `{ force: true }`. Restore always forces.
  3. Pruning keeps the newest 20, plus the newest backup of each calendar day
     for the last 14 days.
  4. `GET /api/backups/:filename` lists the new dir and the legacy
     `data/.backups/<file>`. Each item gets a `legacy: true|false` flag. Restore
     and download accept `legacy`. Don't touch or delete the legacy folder.
- **Done when:** saving twice within a minute creates one backup. Old backups
  still appear in the Backups dialog.

### Phase 1: Tell the Forge what things are

#### F1.1 File registry
- **Depends:** F0.4
- **Files:** new `shek-forge/config/files.json`, `shek-forge/server.js`, `shek-forge/public/app.js`
- **Do:**
  1. Create the registry from §3.1, keyed by filename:
     `{ "type", "label", "group", "sitePage"?, "hidden"?, "openWith"?, "icon"? }`.
     For `raw` types, set `"type": "raw"`.
  2. Server: `fileTypeFor(name, data) = registry[name]?.type || detectFileType(data)`.
     `/api/files` and `/api/file` include `label`, `group`, `sitePage`,
     `hidden` and `openWith` from the registry. `/api/files` leaves out hidden
     files unless `?all=1` is passed.
  3. `raw` type: until F4.8 lands, the client treats it like `readOnly` (F0.4
     banner).
  4. Re-read the registry on each request (it's tiny), so edits apply without
     a restart.
- **Done when:** `loot.json` reports `fileType: 'loot'`, `manifest.json` is gone
  from the list, and `damage.json` shows the read-only banner.

#### F1.2 Loot editor works with the current `loot.json`
- **Depends:** F1.1
- **Files:** `shek-forge/public/editor-loot.js`
- **Do:** `loot.json` is `{ "tiers": [...] }` (a "wrapped" structure), so
  entries have no `_group`. In `lootTiers`, `lootTierIndices` and
  `lootFindIssues`, treat an entry as a tier when `!e._group || e._group === 'tiers'`.
  Make sure `newEntry` and any "add tier" path **don't** add a `_group` key,
  since wrapped files save entries verbatim. Check the editor's `groupKey`:
  return `null` when no entry has `_group`.
- **Done when:** opening `loot.json` shows the loot editor with 5 tiers. Saving
  without edits leaves the file byte-identical (after F0.7) or deep-equal (before).

#### F1.3 Friendly, grouped sidebar
- **Depends:** F1.1
- **Files:** `shek-forge/public/app.js` (`renderFileList`), `shek-forge/public/styles.css`
- **Do:** Group files under headings in this order: Rules, Characters, Gear,
  Bestiary, Generators, World, Other (for unregistered files). Each row shows
  the label (bold) and the filename (small, muted), plus the existing count, QC
  and duplicate badges. Clicking a file with `openWith` navigates to that URL.
  Add a Settings toggle "Show hidden files" (stored in `forge_settings`) that
  fetches `?all=1`.
- **Done when:** the user sees "Spells / spells.json" under Rules, and so on.

#### F1.4 Shared vocabulary loader
- **Depends:** F1.1
- **Files:** `shek-forge/server.js`, new `shek-forge/public/forge-vocab.js`, new `shek-forge/config/vocab-extra.json`, `shek-forge/public/index.html`, `shek-forge/public/monster-forge.html`, `shek-forge/public/app.js` (`init`)
- **Do:**
  1. Server: `app.get('/data/:filename', ...)`, read-only, serves JSON files
     from the data folder (use `safeName`).
  2. Load `/shared/arc-vocab.js` with `window.ARC_DATA_BASE = '/data/'` set
     beforehand, the same pattern as `/shared/origin-colors.js`.
  3. `forge-vocab.js` defines `FORGE_VOCAB` with an async `load()` that fetches
     `glossary.json`, `conditions.json`, `damage.json` and
     `/config/vocab-extra.json` (serve `shek-forge/config` read-only at
     `/config`), and awaits `ARC_VOCAB.load()`. Exposed lists:
     - `checks()`: glossary type `check` terms
     - `checkCategories()`: unique `category` values from `vocab.json` checks
     - `conditions()`: `[{ name, category }]` from `conditions.json`
     - `actions()`: glossary type `action`
     - `ranges()`: glossary type `range`, with the trailing `" Range"` stripped
     - `sizes()`: glossary type `size`
     - `properties()`: glossary type `property`
     - `damageTypes()`: `Object.keys(damage.types)`
     - `rarities()`: `ARC_VOCAB` ladder
     - `retiredRarities()`: `vocab.rarity.retired`
     - `extra(key)`: from `vocab-extra.json`
  4. `vocab-extra.json` holds the context subsets, with glossary spellings:
     ```json
     {
       "monsterFeatureTypes": ["Action","Half-Action","Off-Action","Non-Action","Passive","Reaction","Free-Action","Special","Press On","Long Rest","Start of turn","End of turn"],
       "classStepActions":    ["Resource","Action","Half-Action","Off-Action","Passive","Special","Upgrade"],
       "speciesFeatureActions": ["Passive","Action","Half-Action","Off-Action","Special","Reaction","Free-Action"],
       "itemActions":          ["Passive","Action","Half-Action","Off-Action","Resource","Special"],
       "aliases": { "Half Action": "Half-Action", "Off Action": "Off-Action", "Offaction": "Off-Action" }
     }
     ```
  5. Helper `vocabSelectOptions(list, current, { blank = true } = {})` returns
     `<option>` HTML. If `current` is non-empty and not in the list, it appends
     `<option selected>` with the text `current + ' (not in vocabulary)'` and
     the value `current`, so nothing is silently changed.
  6. `init()` awaits `FORGE_VOCAB.load()` before loading the file list.
     `monster-forge.js`'s `init()` does the same.
- **Done when:** in devtools, `FORGE_VOCAB.damageTypes()` returns the 17
  `damage.json` keys. No editor changes yet.

#### F1.5 Vocab: contextual toolbar
- **Depends:** F1.4
- **Files:** `shek-forge/public/editor-toolbar.js`
- **Do:** Replace `CHECKS` (line ~202) with `FORGE_VOCAB.checks()`. That drops
  `Mental` and `Physical`, which are categories rather than checks. Replace
  `CONDITION_CATS` (line ~227) with a grouping of `FORGE_VOCAB.conditions()` by
  `category`, keeping category order as first seen. The panels are built at
  IIFE time, so build them lazily on first open instead (vocab may not have
  loaded yet).
- **Done when:** the toolbar lists the 10 checks and the 4 condition categories
  from data.

#### F1.6 Vocab: monster editor
- **Depends:** F1.4
- **Files:** `shek-forge/public/editor-monster.js`
- **Do:** Line ~47 `featureType` → `FORGE_VOCAB.extra('monsterFeatureTypes')`
  with a blank first option. Line ~506 `valid` list → the same source. Line
  ~1194 `CANONICAL` origins → `ORIGINS_ALL` from `/shared/origin-colors.js`.
  Any damage-type, size or range lists in this file use the matching
  `FORGE_VOCAB` lists. Use `vocabSelectOptions` everywhere so unknown values
  survive.
- **Done when:** a monster feature currently set to `Off Action` shows
  `Off Action (not in vocabulary)` selected, and new features offer `Off-Action`.

#### F1.7 Vocab: Monster Forge page
- **Depends:** F1.4
- **Files:** `shek-forge/public/monster-forge.js`, `shek-forge/public/monster-forge.html`
- **Do:** Build `D.rarity`, `D.dmgType`, `D.featType`, `D.size` and
  `D.featRange` from `FORGE_VOCAB` after `load()`. Rarity should display
  title-cased (`ARC_VOCAB.rarityLabel`) while keeping the stored value
  unchanged. Keep `D.behavior` and `D.featDur` hardcoded (no data source) but
  move them into `vocab-extra.json` as `monsterBehaviors` and
  `featureDurations`. Wherever the page renders a `<select>` from `D`, use
  `vocabSelectOptions`.
- **Done when:** the damage type dropdown matches `damage.json`, and `Epic` is
  only offered when an entry already has it (flagged).

#### F1.8 Vocab: class, species, enchanted-item, progression editors
- **Depends:** F1.4
- **Files:** `editor-class.js` (`CD.actions` line ~7, `CD.ranges`), `editor-species.js` (`SPD.fetAction` line ~4, `SPD.fetRange`), `editor-enchanted-item.js` (lines ~10–25), `editor-progression.js` (`PG_ACTIONS` line ~23)
- **Do:** Swap each list for the matching `FORGE_VOCAB` call or
  `extra(...)` key from F1.4. `editor-class.js` has an action→colour map
  (around line 74) keyed by spelling, so add the hyphenated keys and keep the
  old ones as aliases so existing data keeps its colour. Use
  `vocabSelectOptions`.
- **Done when:** none of these files contains a literal `'Half Action'` or
  `'Off Action'` option list.

#### F1.9 Vocab: loot rarity
- **Depends:** F1.4, F1.2
- **Files:** `editor-loot.js`
- **Do:** `RARITY_OPTIONS` → `FORGE_VOCAB.rarities()`. A tier that currently
  lists `mythic` shows it as a chip labelled `mythic (retired → legendary)`, with
  a click-to-replace action.
- **Done when:** `mythic` can't be newly added.

#### F1.10 QC rule: non-canonical vocabulary
- **Depends:** F1.4
- **Files:** `editor-qc-shared.js`, the editors that call `qcAnalyzeProse` and have action/rarity fields
- **Do:** Add `qcCheckVocabValue(fieldLabel, value, kind)`. `kind` is
  `'action' | 'rarity'`. It returns an issue `{ code: 'vocab_alias', label: 'Non-standard spelling', detail: '"Half Action" should be "Half-Action".', fix: canonical }`
  when the value is a key in `aliases` or in `retiredRarities()`. In
  `qcRenderPanel`, issues carrying `fix` get a **Fix** button that calls a new
  `qcApplyFix(path, value)` → `updateField(state.currentIndex, path, value)`
  and re-renders. Wire it into the monster, class, species, enchanted-item,
  progression and spell editors' QC analyzers for their action/rarity fields.
  `ALERTS_QC_TYPES` picks them up automatically.
- **Done when:** a monsterbook entry with `Off Action` shows the issue, and Fix
  changes it.

#### F1.11 Bulk "Normalize spellings" tool
- **Depends:** F1.10, F0.8
- **Files:** `app.js` (Alerts page), `server.js`
- **Do:**
  1. Server `GET /api/vocab-scan`: walks every non-hidden, non-raw file and
     finds string values exactly equal to an alias key or a retired rarity
     (case-sensitive for aliases; for rarity, case-insensitive with the original
     case preserved, e.g. `Mythic` → `Legendary`). It returns
     `[{ file, entryIndex, entryName, path, from, to }]`.
  2. Alerts page gets a "Normalize spellings (N)" button that opens a list
     grouped by `from → to`, each with a checkbox. **Apply** posts to
     `POST /api/vocab-fix` with the selected items. The server applies them per
     file through the normal save path (backup, version, format-preserving).
- **Done when:** the scan reports the outliers listed in §1.4. Applying is the
  user's action, so don't run it.

#### F1.12 One shared AI-word / grammar list
- **Files:** `editor-qc-shared.js`, `editor-class.js` (~278–300), `editor-species.js` (~402–419)
- **Do:** Merge `CLASS_QC_AI_WORDS` and `SP_QC_AI_WORDS` into `QC_AI_WORDS`
  (union, deduped). Delete the local copies and point their uses at the shared
  constant. Do the same for `GRAMMAR_CHECKS` vs `QC_GRAMMAR_CHECKS` if they're
  equivalent. Keep `CLASS_QC_TERMS` / `SP_QC_TERMS` (editor-specific). Don't
  change the ignore-list storage keys.
- **Done when:** a single `QC_AI_WORDS` definition exists.

### Phase 2: Desktop app

#### F2.1 [STRONG] Electron shell
- **Depends:** F0.2, F0.5, F0.6
- **Files:** new `shek-forge/desktop/main.js`, new `shek-forge/desktop/preload.js`, `shek-forge/package.json`, `shek-forge/server.js`
- **Do:**
  1. devDependency `electron@^33` (same as `overlay/`). Scripts:
     `"app": "electron desktop/main.js"`; keep `"start": "node server.js"`.
  2. Add `GET /api/health` → `{ app: 'shek-forge', version }`.
  3. `main.js`:
     - Take the single-instance lock. A second launch focuses the existing
       window.
     - Pick a port: `config.port || 3000`. If it's in use and `/api/health` on
       it says `shek-forge` (an old `START.bat` server), reuse it. Otherwise call
       `start({ port: 0 })`.
     - Open a `BrowserWindow` (`contextIsolation: true`,
       `nodeIntegration: false`, preload) and save its bounds, maximized state
       and zoom level in config.
     - `target=_blank` links and `window.open` go to `shell.openExternal`.
     - The window title tracks `document.title`. Set the page title to
       `"• spells.json - Forge"` when there are unsaved changes.
     - On close, if the page reports unsaved changes (via
       `ipcMain.handle('forge:hasUnsaved')`), ask with a native dialog.
  4. `preload.js` exposes `window.forgeDesktop = { isDesktop: true }` (filled
     in by F2.3).
- **Done when:** `npm run app` opens the Forge in its own window with no
  terminal and no browser, and a second launch focuses the first.

#### F2.2 Launcher, shortcuts, Dropbox-ignore
- **Depends:** F2.1
- **Files:** new `shek-forge/Forge.vbs`, new `shek-forge/install.ps1`, `shek-forge/START.bat`
- **Do:**
  1. `Forge.vbs` runs `node_modules\electron\dist\electron.exe desktop\main.js`
     from its own folder with a hidden window (`WshShell.Run ..., 0, False`).
  2. `install.ps1`:
     - Marks `node_modules` as Dropbox-ignored
       (`Set-Content -Path .\node_modules -Stream com.dropbox.ignored -Value 1`;
       create the folder first if it's missing). A comment explains why: each
       PC gets its own Electron binaries.
     - Runs `npm install`.
     - Creates Desktop and Start Menu shortcuts named **Forge** pointing at
       `wscript.exe "<path>\Forge.vbs"`, with the icon taken from `electron.exe`
       for now.
  3. `START.bat` calls `Forge.vbs`, with the old server+browser behaviour as
     the fallback when Electron isn't installed.
- **Done when:** after running `install.ps1`, double-clicking the Forge
  shortcut opens the app.

#### F2.3 Native folder picker and "Open in Explorer"
- **Depends:** F2.1, F4.1
- **Files:** `desktop/main.js`, `desktop/preload.js`, `public/app.js`
- **Do:** `ipcMain.handle('forge:pickFolder')` → `dialog.showOpenDialog({ properties: ['openDirectory'] })`.
  `ipcMain.handle('forge:reveal', path)` → `shell.showItemInFolder`. Preload
  exposes `pickFolder()` and `reveal(path)`. `changeFolder()` uses
  `forgeDesktop.pickFolder()` when available, otherwise the F4.1 input dialog.
  Add a "Show in Explorer" item to the file row's context menu (right-click)
  when on desktop.
- **Done when:** Change folder opens the Windows folder picker in the app.

#### F2.4 Bundle fonts locally
- **Files:** `package.json`, `server.js`, `public/index.html`, `public/monster-forge.html`, `public/styles.css`
- **Do:** Add dependencies `@fontsource/cinzel`, `@fontsource/share-tech-mono`
  and `@fontsource/atkinson-hyperlegible`. Serve `node_modules/@fontsource` at
  `/fonts`. Replace the Google Fonts `<link>` with links to each package's
  `400.css` / `700.css` (plus `400-italic.css` for Atkinson) under `/fonts/...`.
- **Done when:** no request goes to `fonts.googleapis.com`.

#### F2.5 App menu
- **Depends:** F2.1, F2.3
- **Files:** `desktop/main.js`
- **Do:** Build a native menu:
  - **File:** Save (Ctrl+S, sends `forge:save` to the page, which calls
    `saveFile()`), Reload file, Change data folder, Show data folder in
    Explorer, Quit.
  - **View:** Zoom in/out/reset, Toggle DevTools, Reload app.
  - **Help:** Keyboard shortcuts (opens F4.12 once it exists), Open data on
    GitHub (if `git remote get-url origin` works).

  The page listens with `window.forgeDesktop.on(channel, fn)`, exposed from
  preload.
- **Done when:** the menu items work. Ctrl+S isn't handled twice (the page
  shortcut and the menu accelerator), so drop the accelerator and label it in
  the menu only.

### Phase 3: Automation

#### F3.1 Watch the data folder; push changes
- **Depends:** F0.8
- **Files:** `server.js`, `public/app.js`
- **Do:**
  1. Server: `fs.watch(dataFolder)` (non-recursive) with per-file debounce
     (300 ms). Ignore non-JSON files, hidden files and `manifest.json`. Keep a
     `Map(name → { mtimeMs, size, version, entryCount, fileType })` cache and
     only re-parse a file when its mtime or size changed. Use the cache in
     `/api/files`.
  2. Record the version the server itself just wrote on save, and don't emit
     change events for it.
  3. `GET /api/events`: Server-Sent Events emitting
     `{ type: 'file-changed', name, version }` and
     `{ type: 'files-changed' }` (when files are added or removed). Send a
     heartbeat comment every 25 s.
  4. Client: replace `setInterval(autoUpdateTick, 10000)` with an
     `EventSource('/api/events')`. When the current file changes on disk, apply
     the existing logic (reload if clean, warn if dirty), using `version`
     instead of mtime. Fall back to the old polling if EventSource errors three
     times in a row. Remove the Auto ON/OFF button (watching is always on).
- **Done when:** editing a data file in VS Code reloads it in the Forge within
  about a second, and saving in the Forge doesn't trigger a self-reload.

#### F3.2 Rebuild `manifest.json` after saves
- **Depends:** F3.1
- **Files:** `server.js`
- **Do:** After any successful write to a data file (save, restore, raw save,
  vocab-fix), debounce 2 s, then run
  `execFile(process.execPath, [path.join(repoRoot, 'overlay/scripts/build-data-manifest.mjs')], { cwd: repoRoot, env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } })`,
  where `repoRoot = path.resolve(dataFolder, '..')`. Skip it silently if the
  script doesn't exist. On failure, emit an SSE `{ type: 'error', message }`,
  which the client shows as a toast. Don't reimplement the script, so it stays
  the single source.
- **Done when:** after a save, `data/manifest.json`'s `generatedAt` updates.

#### F3.3 Autosave
- **Depends:** F0.8, F0.9, F3.1
- **Files:** `public/app.js`, `public/settings.js`, `public/index.html`
- **Do:**
  1. Add a setting **Autosave** (default ON) to the Settings panel's Editor
     section.
  2. When it's on and the file isn't read-only, `markUnsaved()` (re)starts a
     2000 ms timer that calls `saveFile({ quiet: true })`. Quiet saves don't
     toast on success and don't call `loadFileList()` (SSE covers that).
  3. Suspend the timer while the conflict dialog is open or a save is in
     flight. Queue at most one follow-up save.
  4. Status text shows `SAVING…` → `SAVED 14:02` (local time) → `UNSAVED` /
     `CONFLICT`.
  5. `openFile` while dirty: if autosave is on, save first instead of asking to
     discard.
- **Done when:** editing a field and waiting 2 s writes the file. Undo still
  works afterwards (it then autosaves the undone state).

#### F3.4 Git status + commit endpoints
- **Files:** `server.js` (or new `lib/git.js`)
- **Do:** All commands run with `execFile('git', [...], { cwd: repoRoot })`.
  Never use a shell string.
  - `GET /api/git/status` → `{ available, branch, files: [{ name, status }] }`.
    Use `git status --porcelain=v1 -- data/*.json`, excluding `data/.backups`.
    `available: false` if git is missing or the folder isn't a repo.
  - `POST /api/git/commit { files, message }`:
    - Refuse (409) if `.git/MERGE_HEAD`, `.git/rebase-merge` or
      `.git/rebase-apply` exists.
    - Validate every name with `safeName`, then run
      `git add -- data/<f>...` and `git commit -m <message> -- data/<f>...`.
      The pathspec form commits only those files even if other things are
      staged.
    - Return `{ commit: <short sha> }`.
  - Never push.
- **Done when:** tested against a temp git repo created in the test
  (`git init`, commit a data file, modify it, call the endpoints).

#### F3.5 [STRONG] Entry-level diff summary
- **Depends:** F3.4
- **Files:** new `lib/diff.js`, `server.js`, tests
- **Do:** `GET /api/git/diff/:filename` loads `git show HEAD:data/<f>` (an
  empty result means the file is new) and the working file, runs
  `analyzeStructure` on both, and matches entries by identity key: the first of
  `name`, `id`, `term`, `label` or `title` present, plus `_group`, falling back
  to index. It returns
  `{ added: [names], removed: [names], changed: [{ name, fields: [topLevelKeys] }], moved: n }`.
  Raw-type files return `{ raw: true, linesChanged }` from `git diff --numstat`.
  Tests use fixtures for renames (a rename shows as removed + added, which is
  acceptable), reorders and nested-field edits.
- **Done when:** tests pass.

#### F3.6 Changes panel with one-click commit
- **Depends:** F3.4, F3.5
- **Files:** `public/app.js` (new section), `public/index.html`, `public/styles.css`
- **Do:**
  1. A titlebar button **Changes (N)** fed by `/api/git/status` (refresh on
     SSE events) opens a panel.
  2. The panel shows the branch name at the top. If the branch isn't `main`,
     add a muted note: "Data commits will land on <branch>."
  3. List each changed file with a checkbox (checked by default) and its diff
     summary from F3.5.
  4. The message box is pre-filled:
     `Forge: spells (+2 ~5), monsterbook (~1)` on the first line, then one
     line per file listing up to 8 entry names. It stays editable.
  5. **Commit** calls the endpoint and shows a toast with the sha. No push
     button.
- **Done when:** the user can commit data changes without leaving the Forge.

#### F3.7 Background alerts scan at startup
- **Depends:** F3.1
- **Files:** `public/app.js`
- **Do:** After `init()`, use `requestIdleCallback` (falling back to
  `setTimeout` at 1500 ms) to run `scanAllFilesForAlerts`, store per-file counts
  on `state.files` records, and set `state.alertsBadgeCount`. On an SSE
  `file-changed`, re-scan only that file. Keep it in sync after the user's own
  saves.
- **Done when:** the Alerts badge shows a number without opening the page.

#### F3.8 [STRONG] Rename propagation for `[Monster]` links
- **Depends:** F0.8, F3.1
- **Files:** `server.js`, `public/app.js`, `public/editor-monster.js`
- **Do:**
  1. Server `POST /api/references { find }` returns occurrences of the literal
     `[find]` (single brackets, not `[[...]]`, using the same lookbehind and
     lookahead as `qcAnalyzeProse`) across all non-hidden files as
     `[{ file, entryIndex, entryName, path }]`.
  2. Server `POST /api/references/replace { find, replace, items }` applies the
     selected replacements file by file through the normal save path.
  3. Client: when a monster's `name` changes (on `change`, not `input`) and the
     old name was non-empty, query references. If there are any, show a toast
     with an action: "14 links point to [Old] in 4 files — Update" (F4.3). Update
     opens a checklist dialog, then applies the selection.
  4. Afterwards, call `qcInvalidateMonsterNames()`.
  5. Handle the file being edited being one of the targets: apply
     those occurrences to `state.data` in memory instead, then save.
- **Done when:** renaming a monster offers the update, and the links resolve
  afterwards.

#### F3.9 Cross-file find & replace
- **Depends:** F3.8
- **Files:** `server.js`, `public/app.js`
- **Do:** Generalise F3.8's endpoints to accept `{ find, matchCase, wholeWord }`
  for plain text (string leaf values only, never keys). Add a dialog
  (Ctrl+Shift+H): a find field, a replace field, a list of matches with
  before/after previews and checkboxes, and Apply.
- **Done when:** the user can replace across files with a preview.

### Phase 4: Make it pleasant

#### F4.1 In-app input dialog
- **Files:** `public/app.js`, `public/editor-generic.js`
- **Do:** Add `prompt2(text, defaultValue = '') → Promise<string|null>`,
  modelled on `confirm2` (same overlay styling, with a text input; Enter
  confirms, Esc cancels, autofocus). Replace `prompt(...)` in `changeFolder`
  (`app.js:427`) and `genericAddField` (`editor-generic.js:28`).
- **Done when:** `grep -n "[^2a-zA-Z.]prompt(" public/*.js` finds nothing.

#### F4.2 Dialog and button accessibility
- **Files:** `public/app.js`, `public/index.html`, `public/styles.css`
- **Do:**
  - All dialog overlays (confirm2, prompt2, Backups, Global search, Alerts,
    Changes) get `role="dialog"`, `aria-modal="true"` and `aria-labelledby`
    (pointing at their title).
  - Tab is trapped inside the open dialog, Esc closes it, and focus returns to
    the element that opened it. Write one shared `openOverlay(el)` /
    `closeOverlay(el)` helper and use it everywhere.
  - Glyph-only buttons (↶ ↷ ⚙ ✕ ⧉ ⊞) get `aria-label`.
  - `:focus-visible` gets an outline that uses `--accent`.
- **Done when:** every dialog can be operated with the keyboard alone.

#### F4.3 Toasts with an action; delete → undo toast
- **Files:** `public/app.js`, `public/styles.css`
- **Do:** Extend `showToast(msg, type, { action: { label, fn }, duration })`.
  The default duration stays 2800 ms, and toasts with an action last 8000 ms.
  Toasts with an action stay until clicked or timed out, and pause on hover.
  `deleteEntry` no longer asks for confirmation. It deletes, then toasts
  `Deleted "<name>"` with **Undo**, which calls `performUndo()` after first
  flushing the pending undo snapshot (call `noteUndoChange`'s inner logic
  synchronously). Keep the confirm for deleting more than one entry, if any
  bulk delete exists.
- **Done when:** delete + Undo restores the entry at its original position.

#### F4.4 Home dashboard
- **Depends:** F1.3, F3.7
- **Files:** `public/app.js` (`renderEmptyEditor` when no file is open), `public/styles.css`, `public/index.html` (a Home button in the titlebar)
- **Do:**
  - When no file is open, show cards grouped like the sidebar. Each card shows
    the icon, label, entry count, QC/duplicate counts (from F3.7), and "edited
    2h ago" (relative time from `modified`). Clicking a card opens the file, or
    its `openWith` URL.
  - Above the cards, show **Recently edited**: the last 10
    `{ file, index, name, at }` saved to localStorage `forge_recent` by
    `selectEntry`. Clicking one opens it.
  - A **Home** button closes the file (with the usual unsaved handling) and
    shows the dashboard.
- **Done when:** the Forge opens on the dashboard.

#### F4.5 Command palette (Ctrl+K)
- **Depends:** F1.1
- **Files:** `server.js`, new `public/palette.js`, `public/index.html`
- **Do:**
  1. Server `GET /api/index` →
     `[{ file, label, fileType, entryIndex, name }]` for every non-hidden
     file, using the same name fallback as `/api/search`. Use the F3.1 cache if
     it exists.
  2. The palette searches three sources:
     - files by label and filename;
     - entries by name;
     - commands, as a static list: Save, New entry, Duplicate entry, Delete
       entry, Undo, Redo, Alerts, Changes, Backups, Settings, Toggle table
       view, Home, Search file contents (opens the existing global search).
  3. Ranking: prefix match beats word-start match, which beats substring
     match. Up/Down/Enter/Esc work. Show at most 50 rows.
  4. Ctrl+K opens it. Ctrl+Shift+F keeps opening content search.
- **Done when:** Ctrl+K, typing `fireb`, then Enter jumps to that spell.

#### F4.6 Universal Duplicate entry
- **Files:** `public/app.js` (`renderEditor` header), `editor-curses.js`, `editor-enchanted-item.js`, `editor-gear.js`, `editor-glossary.js`
- **Do:** Add `duplicateEntry(index)`: it deep-clones the entry, appends
  `" (copy)"` to `name`, `term` or `title` (whichever exists), inserts it right
  after the original, selects it, and calls `markUnsaved`. Add a **⧉ Duplicate**
  button to the shell header for every editor. Remove the per-editor duplicate
  buttons and functions (`duplicateCurse`, `duplicateEnchantedItem`,
  `duplicateWeapon`, `duplicateGlossEntry`) from their `headerActions`, after
  checking whether any of them do something type-specific. If one does, keep
  it as an optional `editor.onDuplicate(clone)` hook that the shell calls.
  Shortcut: Ctrl+D when not in a text field.
- **Done when:** every type has exactly one Duplicate button.

#### F4.7 Reorder and sort
- **Files:** `public/app.js`
- **Do:** `moveEntry(index, delta)` swaps the entry with its neighbour within
  the same group (skipping entries of other groups), keeps it selected, and
  calls `markUnsaved`. The header gets ↑ and ↓ buttons, and Alt+↑/↓ do the same
  outside text fields. The palette gets a command "Sort entries by name (this
  group)" with a confirm, since it's a big diff.
- **Done when:** moving an entry and saving changes the order in the file.

#### F4.8 Raw JSON mode
- **Depends:** F0.7, F0.8, F1.1
- **Files:** `server.js`, `public/app.js`, `public/styles.css`
- **Do:**
  1. **Per entry:** a header toggle `{ }` swaps the form for a monospace
     `<textarea>` holding `JSON.stringify(entry, null, 2)`. **Apply** parses it
     and shows the error message plus a line/column (from the error position)
     if parsing fails. On success it replaces `state.data[i]` and calls
     `markUnsaved`. **Cancel** returns to the form.
  2. **Whole file** for `type: 'raw'` files:
     - `GET /api/raw/:filename` → `{ text, version }`.
     - `POST /api/raw/:filename { text, baseVersion }` validates with
       `JSON.parse`, takes a backup, and writes the text **verbatim**.
     - The client shows the full-file textarea instead of the entry list and
       editor, with Save (Ctrl+S) and validation as you type (debounced
       500 ms, error shown under the box).
     - This replaces the read-only banner for `raw` types.
- **Done when:** `damage.json` can be edited and saved safely.

#### F4.9 "View on site"
- **Depends:** F1.1
- **Files:** `server.js`, `public/app.js`
- **Do:** `start()` also starts a second static server
  (`express.static(repoRoot)`) on `port + 1`, using the same host as the main
  server. It has to be a separate server because the site uses absolute
  `/assets/...` paths, so it must be served at `/`. The header gets
  **↗ View on site**, enabled when the registry has a `sitePage`, which opens
  `http://<location.hostname>:<port+1>/<sitePage>` in a new window (external
  browser on desktop). Expose the site port in `/api/health`.
- **Done when:** clicking it on spells opens the local `spellcasting.html`
  showing the saved data.

#### F4.10 [STRONG] Live preview harness
- **Depends:** F1.1
- **Files:** new `public/preview.html`, new `public/preview.js`, `config/files.json` (`preview` key), `public/app.js`, `public/styles.css`
- **Do:**
  1. Registry entries can declare
     `"preview": { "scripts": ["/shared/curses-render.js"], "styles": ["/shared-styles/main.css", ...], "render": "renderCurseRow" }`.
  2. `preview.html` is a blank page that takes the config from the query
     string, loads those styles and scripts in order, then listens for
     `message` events `{ entry }` from its parent (check `event.origin`) and
     sets `#root.innerHTML = window[render](entry)`. It catches errors and
     shows them in the pane.
  3. The shell gets a **Preview** toggle that splits the editor area: form
     left, iframe right. Its state is stored in settings. The entry is posted
     to the iframe on select and 300 ms after any `markUnsaved`.
  4. Start with `curses.json` (`renderCurseRow`). Work out what globals the
     render script needs (`esc` helpers, origin colours, CSS variables) and
     load those too. Document what you found in a comment at the top of
     `preview.js`, so F4.11 can be done by a cheaper model.
- **Done when:** editing a curse updates the preview live, styled like the site.

#### F4.11 Preview adapters for the other split-out renderers
- **Depends:** F4.10
- **Files:** `config/files.json`
- **Do:** Following the notes F4.10 left in `preview.js`, add `preview`
  configs for these, one at a time, checking each in the Forge:
  - `unions.json` → `renderUnionRow`
  - `vehicles.json` → `renderVehicleRow`
  - `enchanted.json` → `renderEnchantedRow`
  - `progression.json` → `renderProgRow`
  - `class-new.json` → `renderClassRow` (`class-codex-render.js`)
  - `species.json` → `renderSpeciesRow` (`species-codex-render.js`)

  If a renderer needs more than extra script tags (for example a global data
  map built at page load), skip it and note why in the commit message.
  Don't modify site scripts.
- **Done when:** each type either previews, or is listed as skipped with a reason.

#### F4.12 Keyboard shortcut help
- **Files:** `public/app.js`
- **Do:** `?` (outside text fields) opens a dialog listing every shortcut,
  grouped by area. Build it from a single `SHORTCUTS` array that the keydown
  handler also documents. Shortcuts to cover: Ctrl+S, Ctrl+Z/Y, Ctrl+K,
  Ctrl+Shift+F, Ctrl+Shift+H, Ctrl+D, ↑/↓, Alt+↑/↓, Esc, `?`.
- **Done when:** `?` shows the list.

#### F4.13 Entry-list performance
- **Files:** `public/app.js`
- **Do:**
  - In `renderEntryList`, build `const indexOf = new Map(state.data.map((e, i) => [e, i]))`
    once and use it instead of `state.data.indexOf(entry)` inside `makeRow`.
  - Debounce `filterEntries` by 120 ms.
  - Cache each entry's lower-cased JSON string in a `WeakMap`, invalidated in
    `updateField` and `markUnsaved`, so search doesn't re-stringify 2,137
    worldbuilding entries per keystroke.
- **Done when:** typing in search on `worldbuilding.json` feels instant (user check).

#### F4.14 Monster files open in Monster Forge
- **Depends:** F1.3, F4.4
- **Files:** `public/monster-forge.html`, `public/monster-forge.js`
- **Do:** Give Monster Forge a "← Forge" link back to `/`, so `openWith` files
  round-trip. Monster Forge also needs the F0.4 read-only and F3.1 live-reload
  handling. Port the minimal versions (EventSource listener that reloads its
  three files when they change and nothing is unsaved).
- **Done when:** navigating between the two pages is seamless.

#### F4.15 Housekeeping + README
- **Files:** `shek-forge/README.md` (new), `shek-forge/PROPOSAL.md`, `shek-forge/files.zip`, `shek-forge/monster-forge/`
- **Do:** Delete the empty `monster-forge/` dir. Move `files.zip` and
  `PROPOSAL.md` into `shek-forge/_archive/`. Write `README.md`:
  - what the Forge is;
  - first-time setup per PC (Node 20+, `install.ps1`);
  - how to run it (shortcut / `npm run app` / `npm start`);
  - where settings and backups live;
  - how the registry and vocab work;
  - how to add an editor (`registerEditor` contract: `render`, `entryRow`,
    `entryTitle`, `newEntry`, `groupKey`, `headerActions`, `afterRender`,
    `onLoad`, `qcCount`);
  - remote access (after Phase 5).

  Leave `Roll20/` in place (see §7).
- **Done when:** a fresh reader can set up the Forge on a new PC from the README.

### Phase 5: Other devices

#### F5.1 Dropbox conflicted copies
- **Depends:** F1.3
- **Files:** `server.js`, `public/app.js`
- **Do:** Files matching `/ \(.*conflicted copy.*\)\.json$/i` are excluded from
  normal listing and reported in `/api/files` as `conflicts: [{ name, original }]`.
  Show a red banner on the dashboard and in the sidebar: "Dropbox made a
  conflicted copy of spells.json". It offers **Compare** (opens both in raw
  mode, side by side, read-only for the copy) and **Delete copy** (with
  confirm, which moves it into `.backups/` rather than deleting it).
- **Done when:** a manually created conflicted-copy file shows the banner.

#### F5.2 [STRONG] Remote access mode
- **Depends:** F0.5, F0.6, F2.1, F3.1, F4.9
- **Files:** `server.js` (or `lib/remote.js`), `public/settings.js`, `public/index.html`, `package.json` (add `qrcode`)
- **Do:**
  1. Settings → **Other devices** gets a toggle *Allow my other devices to
     connect*. When it's on, the server also listens on `0.0.0.0` (both main
     and site ports).
  2. A 32-byte random token is stored in config. Requests from non-loopback
     addresses must carry a valid `forge_token` cookie. `GET /pair?token=...`
     validates the token (constant-time compare), sets an HttpOnly,
     SameSite=Strict cookie lasting a year, and redirects to `/`. Everything
     else from remote without the cookie gets 401 and a minimal "Scan the QR
     code on your PC" page.
  3. After 10 failed token attempts per IP within 10 minutes, respond 429.
  4. The settings pane lists the connect URLs (every IPv4 from
     `os.networkInterfaces()`; mark `100.x` addresses as Tailscale) with a QR
     code for each (`qrcode.toDataURL`). Add a **Revoke all devices** button
     that rotates the token.
  5. Explain the Windows Firewall prompt in the pane.
  6. The site server (F4.9) applies the same check. Write the check as one
     middleware.
  7. SSE works through the cookie.
- **Done when:** with the toggle on, a phone on the same Wi-Fi scanning the QR
  can use the Forge, and without the cookie it gets 401. Tests cover the
  middleware: loopback allowed, remote without cookie 401, bad token 401,
  good token sets cookie.

#### F5.3 [STRONG] Responsive single-pane layout
- **Depends:** F4.4
- **Files:** `public/styles.css`, `public/forge-codex.css`, `public/app.js`, `public/index.html`
- **Do:** Below 760 px wide:
  - Show one pane at a time: dashboard/files → entry list → editor. Use a top
    bar with a ← back button and the current title.
  - Add a bottom action bar with the save status, New, Undo and the ⋯ overflow
    (other header actions).
  - Field grids collapse to one column, and touch targets are at least 44 px.
  - The contextual toolbar is disabled on `(hover: none)` (already partly
    handled; confirm). Table mode is hidden.

  Navigation state lives in `state.mobilePane`, and the browser Back button
  works (`history.pushState`). Go through each editor's markup for fixed widths
  and make them fluid. Don't restructure editor logic.
- **Done when:** the user can edit a spell and a monster comfortably on a phone
  (user check).

#### F5.4 Installable on the phone
- **Depends:** F5.2
- **Files:** new `public/manifest.webmanifest`, new `public/sw.js`, `public/index.html`, `package.json`, new `scripts/make-icons.mjs`
- **Do:**
  1. Add devDependency `sharp`. `npm run icons` rasterises
     `public/forge-icon.svg` to `public/icons/192.png` and `512.png` (plus a
     maskable variant with padding).
  2. Manifest: `name` "Forge", `display` `standalone`, dark theme colours from
     `:root`.
  3. `sw.js` caches only the app shell (HTML, CSS, JS, fonts), uses
     network-first for everything, and **never** caches `/api/*` or `/data/*`.
     When offline it serves a small "Can't reach your PC — is the Forge
     running?" page.
- **Done when:** Chrome on Android offers "Install app".

#### F5.5 [STRONG] Entry-level saves
- **Depends:** F0.8, F3.5
- **Files:** `server.js`, `lib/structure.js`, `public/app.js`
- **Do:** Replace whole-file POSTs with
  `POST /api/file/:name/ops { baseVersion, ops }`. The ops are `set` (entry key
  + field path + value), `insert`, `delete` and `move`, with entries addressed
  by the identity key from F3.5 plus `_group`. The client records ops at
  `updateField`, `newEntry`, `deleteEntry`, `moveEntry`, `duplicateEntry` and
  undo (undo = recompute ops from the snapshot diff). The server applies the
  ops to the **current** file even when the version differs, as long as none of
  the touched entries changed since `baseVersion`. Otherwise it returns 409
  with the conflicting entry names. Keep the whole-file path for raw mode and
  as a fallback. This needs careful tests (concurrent edits to different
  entries both survive).
- **Done when:** the phone and the PC editing different spells at the same
  time never conflict.

---

## 7. Deferred: needs a decision from you

1. **`classes.json`**: is it legacy? Three site scripts still read it. If it's
   retired, hide it in the registry. If it's live, it deserves a real editor
   rather than generic.
2. **Editing with the PC off.** The phone needs the PC on (D6). If that becomes
   a real problem, the next step is a GitHub-backed hosted Forge (it commits
   through the GitHub API, and the PC Forge then picks the changes up with
   `git pull`). That is a project on the scale of Phase 5, not a task.
3. **`admin/` (Decap CMS)** only describes `gods.json` and points at
   `MrShrekles/Check20`. Keep it, finish it, or delete it? The Forge makes it
   redundant.
4. **`shek-forge/Roll20/`** belongs with the Roll20 sheet work, not the Forge.
   It could move to the main repo (for example `roll20/`), but the main repo
   ignores `shek-forge/`, so moving it changes which repo tracks it. Your call.
5. **`data/.backups/`** is tracked in the main repo and possibly deployed. Once
   F0.9 lands, you can `git rm -r --cached data/.backups`, add it to
   `.gitignore`, and delete it or keep it locally.
6. **Running the vocabulary normalizer** (F1.11) on the existing data: 7×
   `Half Action`, 6× `Off Action`, 14× `Mythic`. The tool is built in Phase 1.
   Pressing Apply is your decision.
7. **Installer + auto-update** (electron-builder, like the overlay) only matters
   if you want the Forge on a machine that doesn't sync the code through
   Dropbox.
8. **Per-type JSON Schemas** (`config/schemas/*.json`) to formalise required
   fields and types. That would generalise the QC rules and give the generic
   editor typed inputs. Worth doing once Phase 1 has settled what each file is.
