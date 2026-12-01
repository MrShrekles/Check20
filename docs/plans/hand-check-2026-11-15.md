# Built 2026-11-15: check by hand

Retired 2026-12-01: the user played on all of it for two weeks and will flag anything broken. Kept for the record; nothing here is open.

Everything below passed the tests when it was built. None of it was looked at in a browser. Each line ends with what to try. Anything that fails comes back as a bug on the roadmap.

## 1.1 Open: to do

- [ ] Replace "Fumble" (2026-11-15): internal value and classes now `critfail`, tag reads "Fail+", toast says "critical failure", goblin name "Fumble" is "Bungle". Forge Roll20 ROADMAP (own repo) untouched.
- [ ] Fixtures and props draw above the darkness where seen (2026-11-15, `render.js`: for a player in the dark, Fixtures and Tokens paint after the black). Check: prop in a remembered cell shows clear; prop in a never-seen cell stays hidden; iso pillars still in front of tokens.
- [ ] A player's thread misses own posts (2026-11-15): real race. Each post wrote back the list the screen last read, so one uid on two screens (one-profile test, or VTT plus phone) dropped lines. Now `postThread` adds by arrayUnion (`threadAdd`, journalthread.js). Check: post fast from two windows of one profile; every line stays.
- [ ] Narrator can delete any thread line (2026-11-15): VTT shows the x on every room line for the Narrator (not on kept lines of an unshared entry, not in Player view); Companion is player-only, own lines. Removal now by arrayRemove (`threadDrop`) so it cannot drop a fresh post.
- [ ] Marquee select, then filter to tokens only (2026-11-15): marquee existed; group card now has "Tokens only (n)" when the selection is mixed (`groupcard.js`). Check: box a token, a lamp and a drawing; press it; one token left opens its card.
- [ ] Companion in a room (2026-11-15): top bar strip with a live/connecting/offline pip (`roomLink`, check20/invite.js), the code (tap copies) and Invite (share sheet, else copy). Check: phone in a room, airplane mode turns the pip red; Invite shares a /j/ link; long names still fit.
- [ ] Map batch mode (2026-11-15): drop (or pick) several images on the table and each becomes its own scene, named from its file (`mapbatch.js`, `addMapScenes` in scenes.js). One image still goes on the open scene. Check: drop 3 maps alone and in a room; 3 scenes, each with its map centred, first one open.
- [ ] Journal sharing as buttons (2026-11-15): Share all, a pip per player (initials, name on hover), Share none; one at a time, lit = who reads it. Several chosen players at once would need a new visibility model and rules (batch 16). Check: in a room, each button moves the entry and the toast says so.

## 1.2 Open: carried over

- [ ] Inventory and sheet view follow-ups (2026-11-15): pile Give hands over the count; Narrator pile entries read "from the Narrator"; sheet view lists every feature and each spell's cost and effect (`sheetDataFrom`); End session and Close room clear sheet copies (narrator.js); VTT Leave deletes the player's copy. Check: give 3 of a stack; open a sheet copy and see class features; end a session and the copies go.

## 1.3 Rulings

- [ ] R1 Steps (built 2026-11-15): every step costs 20 XP; Bannerlord, Boneclad and Demonologist get both step-0 features at creation, free. `noteFreeSteps` in `scripts/check20/rules.js` reads the data's own `step: 0`; both loaders call it. Check: pick Bannerlord, both banners listed, 0 XP spent. Data note: six entries list steps out of order (tank path 4 before 3; support, professional and merchant paths): fix in the Forge.
- [ ] R2 Mana: every 2 Spirit gives +1 max Mana; class Mana adds to it (as built).
- [ ] R3 Merchant (2026-11-15): tokens are the class resource, not Mana (detector tested). Choosing Merchant sets the sheet's Long Rest resource to 1 (`chooseClass`), so a rest gives 1 token, not all three; a Merchant made before today sets it by hand (Play, Recovery cog).
- [ ] R4 Diagonals (built 2026-11-15): 5 ft then 10 ft by default; the ruler, its movement note and range to a target all count that way (`cellsAcross`, `gaslight/scripts/ranges.js`). Map panel, Distance, Diagonals: 5 then 10, 5 each, or true distance, kept per scene (`scale.diag`). Light and sight radii stay round. Check: ruler two cells diagonally reads 15 ft; switch the scene to true distance and it reads 14.
- [ ] R5 PL 0 monster has 1 wound (as built).
- [ ] R6 Long Rest clears Injured (as built).
- [ ] R7 Resources (built 2026-11-15): Play, Recovery cog has "Long Rest resource" for the class resource (empty = full, or a number). Each resource of the player's own has Press On and Long Rest boxes under the resources cog (a number, "full", or empty for nothing). Rule in `scripts/check20/recovery.js` (`regained`). Check: Rage with Press On 1, Long Rest full; use both.
- [ ] R8 Provoke (built 2026-11-15): Advantage is d20+4 and d20 and the tray offers flat, Advantage, Disadvantage only (as built, now tested). New: in a fight, a token that moves out of an enemy's melee range posts "X left Y's melee range. Y may Provoke (Off-Action) unless X Disengaged." (`gaslight/scripts/provoke.js`; party = player tokens and minions; hidden tokens never named). Check: start a fight, drag a player token away from a monster; one line in chat.
- [ ] R9 Sight (built 2026-11-15): in line-of-sight scenes a token already saw only to its low-light distance; now the outer half of that draws dim (`clearCells` in `gaslight/scripts/sight.js`, cut at `fogAlphaDim` .35 in `render.js`). A lamp makes what it lights clear. Check by eye: Player view, a walled dark room, token in the middle; a clear disc with a dimmer ring. Tune .35 in the theme if it reads wrong.
- [ ] R10 Token health (built 2026-11-15): one rule, `scripts/check20/tokenhealth.js`. Players see health (ring, wounds line, armor badge) for player tokens, minions and any token with "Show health to players" ticked in its token settings; conditions show on every token. For the rest, wounds, damage and armor are left out of the board players download (`shareableItems`). Check: Player view hides a monster's ring; tick the box and it shows. Batch 16 can go ahead.
- [ ] R11 Journal (built 2026-11-15): each entry has a dashed "Narrator only" box (`j.secret`), shown to the Narrator and hidden in Player view. It is never sent to the room: `entryPayload` copies field by field (tested). Check: write in it on a shared entry, read the entry as a player.
- [ ] R12 Chat log (built 2026-11-15, VTT): the screen and memory hold the last 300 messages (`CHAT_SHOW`, `scripts/check20/chatlog.js`); past 400 the oldest move to this browser's IndexedDB (`gaslight/scripts/chatarchive.js`, per room). Settings, This table: "Download full chat log" saves all of it as text. Not done: the Companion still shows the room's last 60 (raising it costs Firestore reads). Check by eye: the button downloads a file.
- [ ] R13 Trade: Give covers it. No separate trade. D10 closed.
- [ ] R18 HP bar keeps its strong green, orange and red.
- [ ] Ruled 2026-11-15: Bolster out of the glossary; Reach is a range, not a property; Tech property removed; drinking a potion is a Half-Action, giving one is an Action.
- [ ] Item origins (2026-11-15): every entry in `data/weapons.json`, `armor.json`, `items.json`, `enchanted.json` has an `origin` (Title Case). Standard is Pure; firearms and machines Tech; alchemy Elemental; no item is Life: healing and flesh are Malform, spirits, bone and Eclipse are Death (2026-11-15; both are still staged origins in `scripts/origin-colors.js`).
- [ ] Glossary follow-up (2026-11-15): `reference.html`, `components/sidebar.html` and `scripts/chat-cards.js` now use the glossary's wording (Seize, Stealth Approach, Demoralize as an Action, Drink a Potion as a Half-Action, Reaction gone, Provoke, Disrupt, Block). Still three hand copies: drawing them from `data/glossary.json` is spec S6 in `docs/plans/build-specs.md`.
