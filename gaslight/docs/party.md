# The party

Moved out of [the README](../README.md) in batch 17 (G6.3), unchanged. A name in bold
such as **One look** is a section heading; the README's index says which file holds it.

## The party, as a group

The Party tab was a roster and nothing else: a row per character, who is hurt,
who is conditioned, whose token is where. Everything a party holds *jointly*
had nowhere to live, so it lived in somebody's head or in a notebook beside the
laptop — the loot they have not split, the gold, who owes them a favour, the
thing following them around, and what the table agreed last week.

The roster is still at the top. Under it are six collapsible sections, shut by
default because a sidebar is narrow and only one of them matters at a time.

`state.party` is table-wide, not per scene, and `party.js` owns its shape.
`state.js` starts it as `null` rather than repeating the literal: the last time
a shape was written out in two places — `makeScene()` and a hand-listed field
list — the two drifted apart and every reload dropped the battlemap.
`theParty()` makes it on first use, which also covers a table saved before any
of this existed and one saved halfway through.

### Loot, and the pile that already existed

The first cut of this was a list on the board — `state.party.loot`, written by
the narrator, read by everyone. It worked, and it was **the wrong pile.**

The companion app already had one, and it is not a list. It is a collection,
`rooms/{CODE}/loot`, that anyone may add to and anyone may claim from, with the
purse on the room document as `gold`. A phone that joins the room is already
reading it. So a second pile on the board meant a table could put something
down in gaslight and never see it on their phones — which is worse than having
no pile at all, because the loot would *look* shared and would not be.

`loot.js` is that collection on this side. The wire format is the companion's,
copied field for field, because it is already in use and the phones decide what
it means. The one difference in the data is a name: the companion writes
`armorRating` and this app's catalogue calls the same number `armor`, so
`toPayload` and `toGear` translate at the boundary.

| | |
|---|---|
| `rooms/{CODE}/loot/{id}` | an item in the pile, with an `amount` |
| `rooms/{CODE}/gifts/{id}` | one item for one player, by `toUid` |
| `rooms/{CODE}.gold` | the purse |

**Claiming takes it out of the pile first.** If that write fails nothing lands
on a sheet, so an item can never end up in two places. A pile that loses
something to a dropped connection is recoverable; a party with two of a thing
nobody can account for is an argument. The companion does it in that order for
the same reason.

**Take** puts one on the character set in the rail. **Give** hands one to
somebody in the room — presence, not the roster, because a gift is addressed to
a browser and a character written down in the party list may belong to nobody
who is here. It leaves the pile first and goes back in if the gift write fails,
so it is never nowhere.

A player may add to a live pile and take from it. That is what the companion's
Claim button has always meant, and a player who finds something has to be able
to put it down. The purse stays the narrator's: gold is not an item you can
pick one of.

**Offline there is no room**, so there is no shared anything and the table's own
list in `state.party` is the only pile there is. The section says which one you
are looking at rather than letting an offline list pass for a shared one, and
if a stranded local pile is sitting there while a room is live it offers to send
it up rather than quietly showing one list and saving another.

The generator's loot cards grew a **To loot** button. Before it, the only things
a rolled haul could become were a chat message and a journal entry — both a
*record* of loot rather than the loot, so the gold got retyped by hand.
`rollLoot()` now returns `gold` and `loot` as values beside the sentence it
already wrote, so banking is an addition rather than a parse of prose. Items
stack by name and description, because a haul is rolled every fight and three
Canned Foods out of three hauls are one line reading 3.

### Being handed something

The companion applies a gift the moment the document arrives: onto the sheet, a
toast, and the gift doc deleted. That is fine most of the time and wrong exactly
when it matters — an item appearing on your sheet unannounced is a nice surprise
when somebody hands you a sword and a bad one when it is cursed, or when the
narrator misread the room and sent it to the wrong person.

**This side asks.** `giftcard.js` queues incoming gifts and puts one question on
screen at a time, saying who sent it, what it is, and where it will go — the
character set in the rail, or the party's loot if there is nobody set, so the
question is never "accept into what".

**Turning it down is not a bin.** A refused item goes into the shared pile,
because somebody still owns it and the pile is where a thing with no owner
lives. The dialog says so before either button is pressed.

The companion still auto-accepts. Changing that is a change to `active-sheet.js`
and is not done here.

### What there is no crafting system to mirror

Crafting in Check20 is a **check** — *"Transform raw materials into tools,
weapons, or art. Covers repair and tinkering"* — and it appears in the rules as
the roll that repairs armor on Press On. There are no recipes, no components
and no crafting times anywhere in `data/`, and the companion has no crafting
screen. Building one here would be inventing rules rather than implementing
them, so it is not built.

### Loyalty

Check20's glossary: *"A scale from −5 (Hostile) to +5 (Devoted) tracking trust
with NPCs and factions. Starts at 0 (Neutral). Shifts through meaningful
actions, gifts, and betrayals."*

The glossary names three points. The four between them are **the companion
app's bands, copied exactly** rather than reinvented:

| | | |
|---|---|---|
| −5, −4 | Hostile | glossary |
| −3, −2 | Suspicious | companion |
| −1 | Wary | companion |
| 0 | Neutral | glossary |
| +1, +2 | Friendly | companion |
| +3, +4 | Loyal | companion |
| +5 | Devoted | glossary |

A second opinion about where Wary ends would make a phone and a laptop disagree
about the same creature, which is worse than either naming being wrong.
`loyaltyVal()` also still reads the old stored *names* the companion used before
it stored numbers, including `Ally`, which the current bands no longer print.

A faction's opinion of the party is the party's. The companion also keeps a
private list per character under `ch.npcs`; both can exist, and because the
labels are identical a value moved between them means the same thing.

### Progression

**There is no party XP pool, on purpose.** XP is per character —
`ch.progression.xp`, 20 to a step, and `progression.js` owns both of those
numbers. A total on the party would be a second truth about the same thing, and
the first question anyone asked of it — "has Vex spent hers?" — could only be
answered by the sheets.

So the section does the group *action* and then reports. One award goes to every
finished character at once, and each row shows unspent XP and either how many
steps that buys or how far off the next one is. A draft is skipped and says so:
a character still being built has no sheet to put XP on, and handing it over
quietly means it turns up as a surprise later.

### Resting, together

Built 2026-10-15 (G4). Written, parsed and tested, not observed.

The Party tab has a **Rest** section under Progression, with **Long Rest
all** and **Reset the day**. Like Award XP, it runs the same per-character
function the sheet's Recovery block runs — `longRest()` and `resetDay()` in
`recovery.js`, handed to `restParty()` in `party.js` rather than imported
there, so `party.js` stays loadable by the tests — once for each finished
character. Drafts are skipped.

One line goes to the chat, not one per character. Someone who has already had
their long rest today is not rested twice; they are named on that line, so the
narrator can press Reset the day if the day really has turned. Each row shows
whether that character has rested today and how much Press On they have left.
A player sees the rows and no buttons.

Whether ten safe hours actually happened is the table's call, the same as
Press On's "another fight first". The button does what it says.

### Minions

A minion is a stat block the party owns, so it **is** a stat block: the same
`tokenstats` block a custom token carries. Physical and Mental are two halves of
PL here for the same reason they are there, and placing one on the map is a copy
rather than a conversion.

**Wounds are PL squared** — the companion's rule, shown live as it builds one
("HP: 9 (PL² = 3×3)"). It is derived, never stored, so a minion raised to PL 4
cannot keep the 9 wounds it had at PL 3 because somebody forgot to retype it.

Placing one is always a new token, never "bring the one you have": two of the
same minion on the map are two creatures. The block is copied, so wounding one
does not edit the recipe the party keeps, and the row counts how many are out
there by `minionOf`.

#### Three homes, and why the first two were wrong

**A fold in this panel** was wrong because a minion is not a line of party
record-keeping like the gold or the loyalty tracks - it is a creature that
**acts**, every round, on somebody's turn.

The Gutterkin's support path makes it obvious. Step 0 bonds a PL 3 rat that
takes an off-action every round. Step 2 calls a swarm. Step 5 turns the minion
into either a PL 6 or *two* more PL 3s, and steps 3 and 4 let you expend one to
soak a hit. That player is running four creatures at once. Reaching an attack
took five gestures in a 250px column.

**A window of its own** was wrong for a different reason: it moved the whole
list somewhere else and left a sign saying "see the minions window" where the
list used to be. A sign pointing at a thing is worse than the thing - it is a
door to a room you can already see into. It also opened on the narrator's side
of the table, which is nobody's idea of where a player's own creatures live.

**So: the list is here, and a block pulls off it.** One line per creature with
its attacks beside it as buttons, because rolling one is the thing a player does
every round and it should never be behind an edit mode. Everything else - the
budget, the three lists, the note, how it looks on the map - is in a floating
stat block you pull out, the way a monster's token gives you a card.

Several at once, dragged by the head, because four creatures in a fight means
four blocks on screen.

#### Reading is the default; editing is a button

The companion's stat block is clean, and what makes it clean is not its
colours. **It is a block you read, with an Edit button at the bottom.** Name,
origin, three numbers, the attacks as one line each, the features in their own
words.

This card showed every field as an input, all the time, which is why it read as
a settings panel with a creature's name on it. It now opens as something to
read and flips to the form when asked. A brand new minion opens already in edit,
because a blank creature has nothing to read and the next thing anybody does is
type into it.

An attack is one line everywhere it appears - in the card, in the Party tab list
and in the shared list editor. A narrow label for the half of the budget it
rolls, the attack, the modifier, a button. That label column is the companion's
MELEE / RANGED, and it is why four attacks there read as a list while four of
anything else read as four boxes. A block carries no melee/ranged slot, so the
label is the half it rolls - which is the thing you are choosing between.

#### What a minion does not have

**Attributes.** Size, speed and senses are a *book monster's*, written down
because the book has to say them in prose. A creature the party made has a
power level, which is what all of those numbers would have been derived from,
and an empty Attributes heading on every minion was a question with no answer.
`allListsHTML` takes the keys it should render, so the token card still has all
three.

#### A minion has a face, and one editor edits it

`color`, `glyph` and `size` live on the **minion**, not only on the token it
becomes: a party running four creatures has to tell them apart in the list as
well as on the map, and setting the colour again after every summon is the sort
of thing nobody does twice.

But three panels wanted those same three controls - the property panel has had
them since tokens existed, a minion needs them, and the stat card used to send
you to the property panel for them. Three copies of a colour input, a mark
picker and a size list drift on the first change: a mark added to one list and
not the others is exactly the kind of difference nobody notices until two tokens
that should match do not.

So `tokenedit.js` is one popup, taking anything with `color`, `glyph` and `size`
on it. It does not know whether that is a token on the map or a minion on a
list, and it tells the caller something changed rather than deciding what to
repaint. The property panel now shows one line and a button into it; a shape or
a line keeps its colour inline, because it has no mark and no size and sending
it to a token editor would be sending it somewhere to be told two of the three
things do not apply.

An empty mark is left *off* the thing rather than stored as an empty string, so
a token falls back to its initials the way every other token does.

#### Origin is a list

The twelve Check20 origins, from `origins.js`, which is the same list that
colours paths, talents and species. Anything already stored that is not one of
them keeps its place under "Not an origin" rather than being silently rewritten.


#### Taking one out of the book

A minion is a creature with a stat block and `monsterbook.json` already holds
99 of them, so writing a bonded rat from nothing is work nobody needs to do.
**From the book** searches by name and copies.

A copy, for the same reason borrowing a block onto a token is one: the point of
taking a Brute is to then change it, and changing it must not edit the book or
every other Brute anybody has made.

Eight hits, deliberately. This is a shortcut; the book's own window is where you
browse it. A list of minion-sized creatures to filter by is a change to the
book rather than to this.

#### The id bug that made Open open the wrong creature

Worth writing down, because the symptom pointed nowhere near the cause.

Ids come from `state.js`'s counter, and the counter is rebuilt on load from the
ids already in use. That scan looked at layers, items and scenes. **It did not
look at the party.** So a table reloaded with three minions restarted the
counter *below* their ids, and the next minion added was handed an id one of
them already had.

Everything finds a minion with `find(x => x.id === id)`, which returns the first
match. Pressing Open on the third opened the second. Nothing about "the wrong
creature opened" suggests an id, which is why the fix is in two halves:

- `partyIds()` puts the party's minions, loot and loyalty tracks into the scan,
  in both `applyTable` and the board's apply, so it cannot happen again.
- `freshenIds()` runs from `theParty()` on every load, so a table saved while
  the counter did not know about the party **mends itself by being opened** —
  rather than the narrator having to delete everything and start again, which is
  what it took.


#### Rebuilt whole, so an incidental repaint waits

The blocks are repainted by the party list, which is repainted by the roster,
which runs on anything that moves a token or brings a board in. So a repaint
that merely *happened* to you waits while a field is being typed into -
otherwise naming a minion while somebody else drags something across the map
eats the half-word you had typed.

A repaint you **asked for** never waits. That distinction cost a bug worth
remembering: the first version of the guard asked whether the focus was
anywhere inside the cards at all, and pressing **Edit** makes the Edit button
the focused element - so the repaint that was meant to show the form refused to
run, and the button did nothing at all. A new minion still opened in edit,
because that render is triggered from the sidebar, where the focus is
somewhere else entirely.

Two halves to the fix. The guard asks for a *field* now, not merely the focus:
a button holding it is not somebody typing. And deliberate repaints pass
`force` - pressing Edit, opening a block, closing one - because a control that
declines to answer because of where the focus is reads as broken.


#### One editor, two homes

`statlists.js` holds the three lists and their form; the token card and the
minion window both call it, and the only thing either supplies is which
attribute carries its clicks. Copying it would have meant two editors drifting
apart on the first change - the same reason `openCardFor()` exists. Its CSS is
deliberately **not** scoped to `#statCard`: a rule naming one card would leave
the other unstyled, which is how a shared component stops being shared.

**Every action the minion window emits is prefixed `mn.`**, and anything without
that prefix belongs to the list editor. Not decoration: `statlists.js` emits
`add:`, `edit:`, `del:`, `up:` and `roll:`, and the obvious names for half the
buttons in the window are the same five words - so `del:atk:0`, meaning "drop
this attack", would have been read as "forget the minion called atk", found
nothing, and silently done nothing. One namespace is cheaper than six near
misses.


### Notes

What the table agreed, where anyone can read it.

### None of it is private

Party data rides to the room on the board, so a player sees the loot, the
loyalty tracks, the minions and the notes. That is the point of calling it
Party. **The journal is where a narrator keeps what the table may not read** —
writing a secret into a panel named after everyone would be putting it on
everyone's screen.

A player sees all of it and edits none of it. That is not a disabled control:
the controls are simply the narrator's, the section says so once at the top, and
the numbers themselves are the reason to share it.

## The party, and who is in the room

Two different things that both belong in the Party tab.

**The narrator's party travels with the board.** `chars` rides in the board
document — table-wide data in a per-scene document, which is strictly the
wrong shape, but it changes when the board changes, it is small beside the
items, and one document means one listener and no chance of a player seeing
tokens with no characters behind them. A player's own character is never
overwritten: theirs is read from their own sheet and is the one they may edit.

**Who is connected comes from `rooms/{CODE}/players/{uid}`** — the companion
app's collection, written when somebody joins from their phone. Gaslight had
never read it, which is why a narrator could not see who had arrived. It is
presence and a summary, not a character; the character itself lives on their
device. A name there with no matching row above it is somebody who has joined
and whose token has not been placed yet, and it says so.

**A player does not see another character's numbers.** The hover plate already
refuses another token's wounds, on the grounds that how hurt the Brute is is
the narrator's to tell them — and a roster printing the same numbers in a list
would have made that refusal decorative. So a player sees who is at the table,
their colour and their conditions, and their own numbers only. The narrator
sees everything, and `state.playerView` counts as a player so the preview stays
honest.

If a table wants numbers shared, it is one predicate: `numbersVisible()` in
`roster.js`.
