# Log: lessons learned

One dated line each, newest at the bottom. Move durable ones into `map.md` or `pitfalls.md`, then delete them here.

- 2026-11-28: Website glossary tips (`scripts/tooltips.js`) need no re-binding: a MutationObserver decorates any text a page adds later. Site chrome is never tipped (`#sidebar-placeholder`, header, footer, `.codex-toolbar`, headings, buttons, links: the SKIP list).
- 2026-11-28: A sheet post on the Companion stays on that phone unless the entry says `shared: true` (hostSay then broadcasts it); the table posts everything. A `note` card keeps only the fields `postNote()` lists, so a new field goes there too.
- 2026-11-29: A player's browser can only write `rooms/{CODE}/moves/{uid}`, so any player token change needs its own fields there and a reader in `applyMove` (position, note, flip); anything else they change (height did not travel) is overwritten by the next board.
