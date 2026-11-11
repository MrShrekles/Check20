# Chat and rolls

Moved out of [the README](../README.md) in batch 17 (G6.3), unchanged. A name in bold
such as **One look** is a section heading; the README's index says which file holds it.

## Reactions, and borrowing the companion's flavour

The companion app has had reactions for a while and this app had none, so a
thumbs-up added on somebody's phone was invisible at the table and the laptop
could not answer. The wire format here is the companion's, field for field, for
the same reason the loot pile is: the phones are already using it.

| | |
|---|---|
| `rooms/{CODE}/chat/{id}.reactions` | `{ '👍': [uid, uid], '🔥': [uid] }` |
| `rooms/{CODE}.lastReaction` | `{ chatMsgId, anim, by, at }` |

**Those are two different things and they are kept apart on purpose.** The first
is a *record*: it stays on the message, everyone sees the count, and it is there
tomorrow. The second is a *broadcast*: one emoji, animated once on every screen,
leaving nothing behind. A table wants both — a thumbs-up that persists, and a
skull that spins across six screens and is gone.

### The listener had been throwing half the traffic away

`chatsync.apply()` walked `snap.docs` and added anything whose `rid` was new.
Which meant a document that **changed** was dropped on the floor — and a
reaction is exactly that, a modification of a message that already exists. It
now reads `docChanges()` too and takes `reactions`, and only `reactions`: the
rest of a message is what somebody said, and a log that quietly rewrote that
would be a different and much worse feature.

### Offline still reacts

A table with no room gets reactions; they stay in this browser and save with the
log, because they ride in `state.chat` and need nothing of their own. `LOCAL_UID`
is who you are when nobody else is there. Refusing would have been worse: a solo
narrator marking the roll that killed somebody is using the feature for what it
is for.

### What got borrowed, and what did not

The companion's chat has more character than this one and this one is cleaner,
so the question was which parts travel.

**A message that is nothing but emoji is drawn big.** The cheapest flavour in
either app: somebody answering a roll with 💀 has said something, and saying it
at body-text size buries it.

The hard part is "nothing but". The regex strips pictographs, skin-tone
modifiers, the regional-indicator pairs that make a flag, the variation
selectors and the zero-width joiner — everything a compound emoji is built out
of. It deliberately does **not** use `\p{Emoji_Component}`, which looks like the
one-property answer and includes the ASCII digits, because those are the bases
of the keycap emoji. A log that drew "123" at 34px would be using it.

**The eight in the picker are a local choice.** Settings takes a line of your
own. The *wire* is not a choice - a reaction is stored as `reactions.{emoji}`,
so any emoji at all counts on a phone and here whether or not it is in anybody's
picker, which is exactly what makes the set safe to change. A table that reacts
mostly with a rat should have the rat.

`parsePicker` walks by grapheme so a flag, a skin tone or a joined family stays
one emoji, and asks `isEmojiOnly` whether to keep each piece rather than testing
for a pictograph itself. Testing for one looked right and silently dropped every
flag, a regional indicator not being `Extended_Pictographic` - which is the same
gap `isEmojiOnly` exists to close, so it is asked once rather than answered
twice and differently.


**Six animations**, on emoji-only messages only. That restraint is the
companion's and it is right: an animation is a thing the emoji *does*, so there
has to be an emoji for it to happen to. The keyframes are copied so the same
press looks the same on a phone and on the laptop — a table watching one screen
react differently from another would read it as a bug. Anyone who has asked
their system for less movement gets one quiet pulse instead, because the
reaction still happened and they should still be able to tell.

**A diamond on the narrator**, and their prose in italic. A log where you can
see at a glance which lines are the world talking and which are the people at
the table reads completely differently from a column of names.

**Report, for the narrator** (G0.6, 2026-10-19). The narrator (not player
mode) sees the companion's 🚩 under any message that came from the room
(`rid`) and was posted by somebody else — not on their own lines, and not on
offline ones. It is the companion's control and flow, not a copy:
`buildReportControl(msgId)` in `chat-cards.js` is the flag and reason picker,
now in its own `.chat-report` wrapper so it can sit outside the phone's
reaction bar (on the phone it is still inside that bar, as
`display: contents`); `arcSubmitReport(room, msg, reason, note)` is the one
write to `reports/`, which the phone, the narrator page and the table all
call; and `initReports()` in `moderation.js` finds the message by `rid` and
calls it.

### The restraint is the whole trick

Everything above is invisible until it is wanted. The chips stay once somebody
has pressed one — a record that hides when you look away is not a record — but
the ＋, the animation row and the picker are all on hover.

The companion shows its controls because a phone has no hover. A laptop does, so
the quiet state can be the default and the flavour can be opt-in, and a log
nobody has touched reads exactly as clean as it did before any of this.

Reactions sit on messages people say, not on the log talking to itself: no chips
on a system line, a round marker or a turn card.

### The log answers the pointer

The controls on a message - the narrator's delete, the ＋, the animation row -
all hide until hover, and hovering gave them nothing to appear **on**. A button
fading in over bare text reads as a glitch; the same button fading in on a row
that has lifted reads as the row offering it. So the row lifts first and
everything else is a detail on top of that.

The budget is one background and one left rule. A log is read in long stretches
and a row that did more would be shouting at whatever the pointer happened to
cross. The timestamp sharpens, because "when was this" is a real question and
the answer was effectively unreadable; a card's edge warms, because a roll card
is a thing rather than a line.

**And hovering a line rings that speaker's token on the map.** Same `ui.hover`
and the same ring the initiative order uses, so there is one way of saying "this
one" and it works from both places. It answers the question a log actually
raises: somebody rolled a 19 four lines ago and you have no idea which of the
six circles that was.

Matched by name, because a name is all a message carries - a chat line is
written by a speaker rather than a character id, and a line from a phone has a
name and nothing else. The worst case, two characters called Vex, lights the
wrong Vex: visible, and harmless.

## The chat is the companion's, not this app's

`rooms/{CODE}/chat` has had a synced chat since before Gaslight existed, read
and written by `scripts/active-sheet.js`. Gaslight has been writing one line
into it on join — the arrival notice — and never reading it back, so a player
on their phone and a narrator at the table were talking into two different
logs.

**Nothing had to be designed for this.** Gaslight's message objects were built
with the companion's field names from the start — `type`, `charName`, `text`,
`time` and the roll-card fields — exactly so the two could be bridged.
`chatsync.js` adds `author`, `uid` and `postedAt` on the way out, which is what
`broadcastChatEntry()` already does on the companion side.

**Every synced message carries `rid`, its Firestore document id.** A snapshot
appends anything whose rid is not already in the log, which makes the whole
thing idempotent: the initial backlog, a re-delivered document and a reconnect
all land exactly once. It also removes the echo problem without a flag — your
own send goes up with a rid you generated, so when it comes back down it is
already there.

**The chat does not debounce.** The board waits 450ms because a drag is sixty
changes; a message the table cannot see for half a second is a message somebody
repeats.

**Unknown types fall back to a plain message.** `fromRoom()` keeps every type
in the shared `CARD_TYPES` and the shared card draws them (see **One card, one
tray**); only a type outside that list becomes a plain `msg`. It used to turn
everything it did not know into `msg`, and the phone's `weapon-attack` and
`feature`, and the narrator page's `recovery`, `initiative-call` and
`dmg-table`, carry no `text` — so they arrived at the table as blank bubbles.
A line of text everyone can read beats a message silently dropped.

**A narrator's delete reaches the room** (2026-10-16). Deleting a line with a
`rid` marks `chat/{rid}` `removed: true`, narrator.html's convention, through
`removeRoomMessage()`; if that fails, a toast says the room still has it. In
`apply()`, a message already on screen that becomes `removed` leaves the log —
the only change `apply()` takes besides reactions and votes.

**Nothing `undefined` goes up from the phone either.** `broadcastChatEntry`
on the companion wrote `undefined` fields, which Firestore refuses, so a
custom weapon with no damage type or range failed to send silently. It now
strips them, as `chatsync.js` already did, and `rollMessage()` never produces
one.

**The welcome line is marked `local`** and never leaves. It is written on every
load, so broadcasting it would give the room one copy per person per refresh.

**`setPostHook` is gone.** It held one callback, first come, which the README
flagged as fine until there was a second caller — the damage tables' auto-roll
was the first and the room's chat is the second. `addPostHook` appends, so a
silent replacement can no longer turn off auto-rolling.

## Rolls

`rollCheck({ charName, label, mod, rollType, conditions, attack, damage })` and
`rollDice({ charName, label, formula })` in `chat.js` are the two entry points.
They post `rollMessage()` and `diceMessage()` from `scripts/check20/tray.js`,
the same message the phone posts. A roll also carries `checkKey`, so its card
names the check ("Luck") rather than "Check"/"Attack". The v1 wrappers
`rollC20` and `doRoll` are gone; nothing called them.

**Successes.** A total of 15 is one success and every 5 above it is another;
below 15 is none. `successCount()` in `scripts/check20/dice.js`, the one both
apps use.

**Advantage** is d20+4 against a d20, keep the higher. **Disadvantage** is
d20−4 against a d20, keep the lower. Checks and bonuses are added to the
result, so they never change which die wins. The kept die shows its ±4 on
the card.

The phone rolls the same way since G0.2: `scripts/active-sheet.js` calls the
shared `checkRoll()`, and its messages carry `kept`, `dropped` and `keptAdj`
like the table's. The card reads those fields before falling back to parsing
`rollNote`, so a table roll seen on the phone shows the right kept die (it
parsed `adv(14,17)` as 17 before); older phone messages have no `kept` and are
read as before, which is right for them since they were plain 2d20s. The
narrator page's monster and NPC checks go through `checkRoll(mod, 'flat')` or
`rollMessage()` too; its initiative rolls (d20 + d6) are not checks and are
left alone.

## Rolling

Every roll goes through `askRoll()` in `rolltray.js` before it reaches
`rollCheck()`, and what it asks is `trayModel()` in `scripts/check20/tray.js`,
shared with the phone's tray (see **One card, one tray**). The tray carries the
four things a roll used to have no way to say:

- **Which check it rolls, and why.** A weapon usually lists several — 104 of
  the 116 in `weapons.json` do, typically "Agility, Luck, Observation" — and
  the code used to take the first silently. The tray shows the weapon's own
  list, says where it came from, and lets any of the ten be chosen over it.
  The modifier, the label and anything forcing Disadvantage all follow the
  choice. Same for spells: it says whether you are casting on Spirit by default
  or on something the class set, and points at where that is set.
- **A temporary modifier.** The sheet's number is shown, and you type whatever
  else applies — a buff, a tweaked weapon, a narrator's call.
- **Advantage, asked every time.** It used to be set only by a condition. A
  condition that forces Disadvantage still does, and the tray names it, but the
  narrator can overrule it, because they always could at a real table. The
  table of which conditions force it is `CONDITION_DISADVANTAGE` in
  `scripts/check20/tray.js` (`conditions.js` re-exports it); the phone's own
  copy, which lacked Exhausted, is gone.
- **Damage, editable.** It rides along with the attack instead of waiting for a
  second button, so a buffed weapon rolls what it actually does.
- **The spell or feature's own text**, which now reaches the table with the
  roll rather than staying on the sheet. `note` on the message, rendered by
  `checkCard`.

`Enter` rolls, `Escape` cancels. Settings has **Ask before rolling**; turned
off, a click rolls straight away as it used to.

### Where a spell's damage is

Three places, and `damageFormulas()` in `formulas.js` reads all three, best
first:

| | of 187 effects | |
|---|---|---|
| the effect's own `damage` field | 12 | the authored answer, trusted first |
| dice marked up as `[[2d6]]` | 28 | what the website marks for its roll buttons |
| dice written into the prose | 22 more | *"takes 3d6 acid damage"*, marked up nowhere |

Reading only the first two covered **31 of 187**. Reading all three covers
**52**. The 21 that were missing cast with no damage at all — Corrosive,
Fallout, Frostbind, every tier of Gravity and Ignition.

The prose reader is a regex over English, which is a guess: *"make a 1d6
check"* reads the same as *"takes 1d6 damage"*. It prefers dice followed
closely by a damage or healing word, which is right most of the time. **That is
only acceptable because the roll tray shows the formula in an editable field
before anything is rolled** — a wrong guess is visible and one keystroke from
being fixed, where a silent omission is neither. Do not use this reader
anywhere the result is not shown before it is used.

All three readers strip whitespace so they return the same shape; without
that, `2d6 + 3` and `2d6+3` survive the dedupe as two separate offers.

### Do not offer one of ten and call it a choice

The character token card used to have a single **Agility** button. Agility was
there because something had to be, and a card that offers one of ten checks
tells the player the other nine do not exist — the same mistake as the weapon's
first listed check, in a different costume.

It now offers what the character actually has: their weapons by name, **Check**
for any of the ten through the tray, and jumps into **Spells** and **Kit**
rather than dropping everyone on Checks to go and find it.

**Which weapons is the player's call.** `cardActions()` takes anything starred
in the Gear panel, and falls back to the first few in the carried order when
nothing is starred — so the card is useful before anyone configures it and
exactly theirs once they have. The carried order is draggable and saved, so
dragging a weapon to the top of Gear puts it first on the card too.

`attackWith()` lives in `gear.js` and both the Gear panel and the token card
call it, so a weapon's check list and the reasoning behind it exist once.

### Do not decide for the player

The tray exists partly as an answer to a habit worth naming: the app kept
picking for people and not saying so. A weapon's first listed check became
*the* check. Spirit became *the* casting check. Neither was visible, so nobody
could learn the rule or disagree with it.

The pattern to follow: **show the default, say where it came from, allow the
override.** A player who sees "Lantern Mace can be used with Agility, Luck,
Observation" learns something about their weapon. A player whose roll simply
said "(Agility)" learns nothing, and is wrong about their own character.

The same rule covers anything the app would otherwise refuse. A Cast button
greyed out for want of Mana teaches nobody anything — it reads as a broken
app, because a disabled control is indistinguishable from one that does not
work. So the button stays live, the row says `3 MN · you have 1`, and clicking
opens the tray with the reason in red and the action renamed **Cast anyway**.
The narrator can allow it, because a narrator at a real table always could;
Mana is clamped at zero rather than going negative, since allowing an overcast
is allowing the spell, not inventing a debt.

**Never disable a control without saying why beside it.** If the reason cannot
be shown, the control should not be disabled.
