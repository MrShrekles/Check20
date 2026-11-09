# B10: join by link

## Short link
`https://<host>/j/ABC123` redirects (302, netlify.toml) to `/gaslight/table.html?room=ABC123&mode=player`.
`inviteUrl(code, href)` returns the short form on a real host, and the old long form on localhost, 127.0.0.1, [::1] and file:. It always means player mode and never copies the page's query string.

## Click path, before and after

Signed in, with a character on this device
- Before: link, table, room connects. Already direct.
- After: the same. No card appears.

Signed in, no character
- Before: link, table, creator opens in the rail (cancel only restarted it).
- After: link, table, creator opens in the rail with "Skip for now" on step 1. Skipping drops to the plain table; the Party tab's New character button is the way back. A signed-in player's newest cloud character is already picked automatically by charsync, so no separate "Pick a character" list was added.

Not signed in
- Before: link, table, tiny "Sign in to join" button in the badge, Google popup only.
- After: link, table, one card: name, "Sign in with Google", "Join as guest" (same anonymous path as `&guest=1`). Either one connects the room with no reload. The name is remembered and pre-fills the creator.

Phone (max-width 700px and coarse pointer)
- Before: table opened regardless.
- After: first a card "Playing on a phone? Open the Companion" or "Continue to the table". Asked once per session (sessionStorage). The Companion link is `companion/home.html?room=ABC123`, which joins through the existing join button once the account is ready.

Bad or closed room (new)
- A malformed code in a player link, a room that does not exist, or a closed room shows a plain card with "Go to the lobby".

## Files changed
- netlify.toml: `/j/:code` redirect.
- scripts/check20/invite.js (new): normaliseCode, isValidCode, tableUrl, codeFromSearch, inviteUrl.
- scripts/check20/bridge.js: exposes invite.js as `Check20.inviteUrl` etc.
- gaslight/scripts/rooms.js: re-exports those from invite.js.
- gaslight/scripts/session.js: join card, phone card, problem card, closed-room check, name prefill.
- gaslight/scripts/creator.js, sheet.js: "Skip for now" and its `skipped` hook.
- gaslight/styles/topbar.css: `.joincard` styles (tokens only).
- gaslight/table.html: og title and description reworded, no em dash.
- scripts/home.js: `?room=` on companion/home.html auto-joins when signed in and not already in a room.
- companion/narrator.html, scripts/narrator.js: "Copy invite" button.
- companion/service-worker.js: cache v51, invite.js precached.
- gaslight/tests/logic.test.mjs: inviteUrl short and long forms, codeFromSearch.

## Check by hand
1. (Deployed only) Open `/j/ABC123` with a real room: lands on the table in player mode.
2. (Local) Open `table.html?room=<real>&mode=player` signed out: join card; Join as guest gets into the room; the name shows in the creator.
3. Same, Sign in with Google: card closes, room connects with no reload.
4. Signed in, no character: creator opens, click Skip for now, the table remains; Party tab New character reopens it.
5. Open the link with a made-up code `ZZZZZZ`: "There is no room" card, link goes to the lobby.
6. Phone or devtools phone emulation with touch: phone card appears once; Open the Companion lands in home.html and joins; reload the table link in the same tab and the card does not return.
7. Companion Narrator page with a room open: Copy invite puts `https://host/j/CODE` on the clipboard (on localhost it is the long form).
8. (Deployed only) Paste the short link in Discord: title "Join the table", the new description.

## Uncertain
- Auto-join on the Companion relies on arc:firebase-ready or arc:auth-changed firing after the uid exists; if the account is signed out, the existing requireAccount prompt applies.
- The room's welcome screen on the Companion still shows when a room has a name or welcome message (one tap).
- The creator's name prefill when the card name is typed after the draft exists is not re-rendered until the next step.
