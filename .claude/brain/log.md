# Log: lessons learned

One dated line each, newest at the bottom. Move durable ones into `map.md` or `pitfalls.md`, then delete them here.

- 2026-11-28: Website glossary tips (`scripts/tooltips.js`) need no re-binding: a MutationObserver decorates any text a page adds later. Site chrome is never tipped (`#sidebar-placeholder`, header, footer, `.codex-toolbar`, headings, buttons, links: the SKIP list).
- 2026-11-28: A sheet post on the Companion stays on that phone unless the entry says `shared: true` (hostSay then broadcasts it); the table posts everything. A `note` card keeps only the fields `postNote()` lists, so a new field goes there too.
- 2026-11-29: A player's browser can only write `rooms/{CODE}/moves/{uid}`, so any player token change needs its own fields there and a reader in `applyMove` (position, note, flip); anything else they change (height did not travel) is overwritten by the next board.
- 2026-12-05: Seven Sonnet agents fixed the player feedback in parallel in the main checkout, one file set each, no clashes; the manager ticked, bumped the cache and ran verify once. Works well for small fixes.
- 2026-12-05: `git commit -- <paths>` refuses a new untracked file; `git add` it first.
- 2026-12-05: A Firestore write made offline waits and never fails, so the Offline badge cannot rely on write errors (sync.js listens to the browser's online and offline events).
- 2026-12-05: A drag that re-parents its window (dock snap) loses pointer capture: listen on window and re-take capture (dock.js).
- 2026-12-05: Items that hold pixel positions (tokens, lamps, fixtures, drawings) must go through `gaslight/scripts/gridconvert.js` whenever the grid changes; rooms, walls and doors are keyed by cell.
- 2026-12-05: The toast has pointer-events none, so hover is a rect check (dom.js). A card button with no `act` case fails silently.
- 2026-12-05: A stray close tag in a Companion page silently moves a pane out of its panel (Loyalty trailed Inventory and Spells).
- 2026-12-05: font-size must contain var(--fs) (css-tokens test); for the iOS 16px floor write max(16px, calc(14px * var(--fs))).
- 2026-12-05: --focus is gold; a lit-but-not-gold accent uses --teal-text. `.rowact` is styled in gaslight/styles/sheet.css.
- 2026-12-11: Renaming a condition in the data (Exhausted to Exhaustion) must keep the old name as an alias in code (rules.js, tray.js, the MAJOR sets): saved characters still carry the old name.
- 2026-12-15: A page script that reads an element by id fails silently when the sidebar or a tab is rebuilt (Gear read `#sidebar-search-input`, gone since the new sidebar). After removing a shared element, grep its id across `scripts/`. A phone search box belongs outside `.toolbar-collapsible`.
- 2026-12-16: Nine Sonnet agents built F1 to F6, S22.1, S22.4, S23.1 and the Color sweep while another session held 39 uncommitted files; listing that session's files as off limits in every brief kept them apart.
- 2026-12-16: Text sizes are defined in seven places (theme.js, appearance.js, six page heads): `textsize.test.mjs` keeps them in step.
- 2026-12-16: Firestore now keeps a disk cache, so a listener's first snapshot can be this device's stale copy (`snap.metadata.fromCache`). Any "first snapshot is the backlog" gate must wait for a server snapshot (sync.js turns, active-sheet.js chat, chat-watch.js).
- 2026-12-18: Node tests import `gaslight/scripts/sync.js`, so it must not import anything that reaches `dock.js` (top-level `window`); the shop hands its start and stop over with `setShopHooks` from main.js. Two tests pin the order of names in `bridge.js`'s Check20 (`loyalty, safety, ...mood }`): add new names before `loyalty`.
- 2026-12-22: Forge Pocket needs no Firestore rule change: users/{uid}/** is owner-only locally, and the live Stage 1 rules let any signed-in user through the catch-all. The Electron window cannot do Google sign-in (Google blocks embedded browsers), so the inbox says to use Chrome on localhost:3000 or import a downloaded file.
