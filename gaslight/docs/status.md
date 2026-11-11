# Known issues and history

Moved out of [the README](../README.md) in batch 17 (G6.3), unchanged. A name in bold
such as **One look** is a section heading; the README's index says which file holds it.

## Roadmap

**Moved to [ROADMAP.md](../ROADMAP.md) on 2026-10-14.** That file is the only
roadmap: what is left, the decisions owed before building it, and the order.

What the old phases became, for anyone reading an old commit message:
Phases 0–4 (foundations, checks, roll cards, the sheet, the narrator's tools),
6.5 (scenes and windows) and most of 5, 6 and 7 are built. What was left of
them is in ROADMAP.md as G1–G5.

### The animation loop — done, and how to use it

`view.js` has one rAF loop that runs only while something wants it:

```js
animate(true)   // something on screen is moving
animate(false)  // it stopped
clock()         // seconds since the loop started, shared by everything
```

`animating()` says whether it is running. The count is balanced by callers, so
**every `animate(true)` needs its `animate(false)`.** The renderer holds
exactly one claim and flips it in `wantAnimation()` at the end of each frame,
which is the pattern to copy: work out whether anything wants to move this
frame, then ask for or release the loop once.

`clock()` matters more than it looks. Two pulses that each kept their own
start time would drift apart within a minute; one clock keeps every glow on the
map breathing together.

## The two open questions, answered

*More than one image* (raised 2026-09-27) and *layers are in the way* (raised
2026-09-26) were decided on 2026-10-16 — D1 = B, D2 = an image is an item, D3 =
narrator-only stays per layer — and built as G1.4 and G1.5. What they became is
**Layers → Selecting across layers** and **Maps → Images on the map**; the
options that were weighed are in git history and in ROADMAP.md. Token art, the
third thing asked about, is still separate (D9, G3.3).

What was here next — "Where today left it", the 2026-09-23 backlog, Phase 6b,
Phase 7 and **Waiting on Firebase** — is in [ROADMAP.md](../ROADMAP.md), with
each item marked done or carried forward.

## Known weak points

The first list was found in an audit on 2026-09-22; the rest came out of the
G0–G4 work and the cross-reference review of 2026-10-16 to 2026-10-19. Each
needs a decision rather than a patch. Fixed since, and so gone from this list:
hidden layers answering the pointer (G1.1, and `pickStack` keeps it so), players
reading the narrator's journal (G2.1), a hidden combatant's name on the turn
card, monsters' wound numbers on the phones, hidden layers in the board
document, and the turn order blanking on another scene (G2.3).

- **A visible token's health is still in the board document. Needs a
  ruling.** `shareableItems()` keeps hidden layers off the board and notes off
  unclaimed tokens, but a token the players can see still carries `hpMax`,
  `taken` and its stat block, so any player can read how hurt the Brute is in
  devtools. The screen refuses it; the data does not. Stripping them means
  deciding which of the readers a player's browser is allowed to compute: the
  hover plate, the order's wounded glow, and a player's own minions all read
  those fields. Listed as an open ruling in ROADMAP.md.
- **What a player may read.** Several places have to stay in step, and **Player
  view counts as one of them**: a preview that shows more than a player sees is
  not previewing anything, so every one of these checks
  `isPlayerMode() || state.playerView`. The hover plate shows a player their
  own character's numbers and **no other token's health at all** — not the
  number and not a word for it, because how hurt the Brute is is the
  narrator's to tell them. The initiative turn cards follow the same rule, and
  so does the room: `toEncounter()` sends `hp`/`maxHp` for a `player` only, and
  every other combatant sends `defeated` and nothing else (maxHp is PL², so the
  number alone gave the PL away); the phone shows a monster no bar and no
  Healthy/Wounded word, only **Down**. A combatant on a hidden or narrator-only
  layer is posted as `???` with a grey dot and left off the `Initiative:` line.
  Conditions stay visible on every token: they are already pips on the token,
  and hiding the words while showing the dots would only be coy.
- **The chat log has no ceiling in memory.** `state.chat` only grows, and
  joining the room made that worse: every message anyone sends lands in it and
  the backlog is re-imported on every load. The **save** is capped — a message
  with `rid` is on the server, so only this browser's own lines and a tail of
  two hundred room lines are written to localStorage. The two costs it caused
  are handled: the log builds only its last 150 messages into the page, with a
  button for the rest (`paintLog()` in `chat.js`), and autosave backs off to
  one check every 16 seconds while nothing changes. What is left is the size of
  the saved file itself, which needs a policy — archive, cap or leave it (D7).
- **`$()` memoises by id.** Anything fetched that way must live in the page's
  own markup, never inside an `innerHTML` a module rebuilds, or the cache hands
  back a node that is no longer in the document. One instance of this was fixed
  (`rbName`); the trap is worth remembering.
- **Two monsters break the power-level invariant.** Skeleton and Ice Elemental
  are written 6/6 at PL 6, where every other monster's checks sum to its PL.
  The book is shown as written until something is adjusted; fixing the data is
  the real answer.
- **The room's Firestore rules are written, not exercised.** The `journal`
  block (see **The journal → In the room**) has not been run in the emulator or
  the Rules Playground, and the catch-all `match /{document=**}` still allows
  any signed-in read and write, so none of the per-path rules hold until Stage
  2 turns that into a deny.
- **A player's table changes are last-writer-wins on device clocks.** `savedAt`
  is compared across devices, so a phone whose clock is well behind could
  ignore a table change until its next load. The window for a true race is the
  three-second debounce. Only vitals go back from the table; a casting-check
  or Mana override, a feature edit or gear changed there in player mode stays
  on that table.
- **The lobby's `charId`.** Joining from Gaslight's lobby on a device with an
  old `arc-active-save-id` writes that id, and the table may load that
  character until the phone's next heartbeat corrects it. A character picker
  would fix it.
- **Who owns the encounter is a time window, not a handshake.** narrator.html
  skips its write while `encounterOwner` is Gaslight, the mark is under 15
  minutes old and the order is not empty. It lets go by itself when the table
  is closed mid-fight; a narrator who leaves Gaslight open with a fight in it
  and switches to narrator.html waits up to fifteen minutes.
- **Journal sharing has three edges.** The narrator's own notes on a party
  entry go to the players with it (notes were always "what anyone at the table
  can read"; a one-line change in `entryPayload()` if that surprises). An entry
  deleted while offline stays in the room, because an unknown id is left alone
  in case it is another table's, and nothing lists or clears such entries. One
  player on two devices shares one uid, so two notes added at the same instant
  from both can still clobber each other; players cannot clobber *each other*.
- **Old players see no map on a new narrator's board.** Boards no longer carry
  `image`. Writing the bottom map there too would keep a mixed session working,
  at the cost of the map travelling twice; every player reloads into the new
  build anyway.
- **Durations are the table's alone.** The room's `encounter` carries condition
  names only, so the phone never sees rounds left; and a token card left open
  while a condition is counted off shows the old pip until it is redrawn
  (`refreshTokenCard()` from the hook would fix it).
- **The second `step: 0` row.** Gaslight's own `isFreeStep(i)` is index-based,
  so Bannerlord, Boneclad and Demonologist's second opening step may cost 20 XP
  on the table. Raised by G0.2 as a data-or-model question and not revisited.

## Known data issues

In the website's shared data, so they show there too. Left untouched here,
since `data/` is read-only to this app:

- Skeleton and Ice Elemental are written 6/6 at PL 6 in `monsterbook.json`
  (see **Known weak points**).
- *Fixed 2026-10-14:* `data/class-new.json` had 7 garbled characters, `Ã-`
  where `×` was meant, in the Merchant "Investment" steps; they read × again.
- Game text marks dice as `[[2d6]]` for the website's roll buttons.
  `detemplate()` in `dom.js` shows them as plain text on the sheet.
- Monster text is written against the creature's power level: "[[5 * PL]]
  armor". `resolvePL()` in `monsters.js` works those out per monster, leaving
  dice rollable — "[[1d6 + PL]]" at PL 3 becomes "1d6 + 3". It evaluates the
  arithmetic itself rather than using `eval`, and leaves anything it cannot
  read ("[[equal to foo]]") as written.
- `spells.json`: **Summon Dragon** has a Whisper effect with an empty `effect`
  string, so it casts with no text. It is the only one.
- Monster environments are inconsistently cased and spaced in the data
  ("Void" and "void", "Fey" and "fey"), so the filter matches case-insensitively
  and shows one entry per environment.
