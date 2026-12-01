# S20: safety signals, the X-card and the Narrator whisper

Built 2026-12-01 from `docs/plans/safety-signals.md`, with the user's five calls (all as recommended): everyone sees the X, it is anonymous, a player can only reply to a whisper, a whisper leaves no chat line, the X sits in the top bars.

## What it is

- **The rule:** `scripts/check20/safety.js`, no DOM. The X is `safety: { at }` on the room document, a time and nothing else. It stops showing on its own after 3 hours, so an X nobody cleared does not greet next week's table. A whisper is a journal entry in the Whispers folder, shared with one player.
- **Table:** `gaslight/scripts/xcard.js` (the X button beside the room badge, the banner), `whisper.js` (the Narrator's box), `journal.js` `sendWhisper`, `journalsync.js` (Reply on the pop-up, the Narrator's toast). Whisper sits on a room player's row in the Party tab (`roster.js`) and in the Narrator sheet's Party tab (`partypanel.js`).
- **Companion:** `scripts/active-sheet.js` (`wireXCard`, `wearXCard`, `paintXCard`; a whisper's Reply), the X after Init in the top bar.
- **Both:** the handout pop-up (`scripts/chat-cards.js`) takes `opts.kicker` and `opts.reply`.
- No Firestore rules change: players may already write any room field except who owns it.

## Check by hand

Two screens in one room (the table as Narrator, a phone or a second browser as a player):

- [ ] The X shows in both top bars only once in a room. Signed out or solo, no X.
- [ ] Press X on the phone: the red line shows on the phone at once and on the table within a second or two.
- [ ] The phone's OK hides it on the phone only; the table still shows it.
- [ ] The Narrator's Clear takes it down on every screen.
- [ ] Nothing in the room document says who pressed it (Firebase console: `rooms/{CODE}.safety` holds `at` only).
- [ ] Party tab, Whisper on a player's row: type, Send. It pops up on that player only, titled "From the Narrator" under a "Whisper" kicker. No line in the chat. The Narrator's journal has it under Whispers.
- [ ] The player types a reply and presses Send: "Sent to the Narrator." The Narrator gets a toast "Bryn answered your whisper", and the reply is on the entry's thread.
- [ ] The Narrator sheet's Party tab has Whisper on a room player too.
- [ ] An ordinary Show still says "Handout" and has no Reply line.
