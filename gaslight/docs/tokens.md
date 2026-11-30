# Tokens

Moved out of [the README](../README.md) in batch 17 (G6.3), unchanged. A name in bold
such as **One look** is a section heading; the README's index says which file holds it.

## A token that is nobody's

A token on the map is one of three things, and for a long time only two of them
worked.

A **character's token** has the sheet behind it: `charId` points at an entry in
`state.chars`, and the card reads wounds, armor, gear and every check off it. A
**book monster's token** has the book behind it: `monster` holds a name in
`data/monsterbook.json`, and the card reads the power level and the attack slots
out of the entry. A token that was **neither** had nothing behind it at all. It
opened the property panel - colour, size, a mark - and that was the whole of
what it could be. It could not be rolled, it could not be hurt, and it could not
take a turn. It was a sticker.

That is now a third card, and the block lives on the token.

### Why on the token

`state.narrator.tweaks` keys a monster's adjustments by its name, which is right
for the book: nudging the Brute's power level mid-fight should move every Brute
on the map, because they are all the same Brute. A custom token is the opposite
case. Two of them with the same name are allowed to be different, and editing
one must not reach into the other - so the block is `it.stat`, on the item,
and it rides in `state.items` with everything else. It syncs to the room for
free, it saves with the table for free, and a scene switch carries it because
`items` is already a `SCENE_FIELD`.

### The budget

**Physical and Mental are two halves of one budget, and the budget is PL.** That
is the monster book's rule - 97 of its 99 entries have
`check_physical + check_mental === pl` - and a custom token is a monster the
narrator wrote, so it follows the same one.

Only Physical is stored. Mental is whatever is left of the budget. That makes
the rule unbreakable rather than merely enforced: there is no second number that
could drift out of step with the first, so no amount of clicking can produce a
PL 6 creature with 6 Physical and 4 Mental.

Raising PL keeps the leaning rather than redistributing it. A PL 6 brute at 6/0
raised to 8 is 8/0, not 6/2, because raising what something is worth should not
quietly make it clever. `tests/logic.test.mjs` pins all of this.

### The three lists

Attacks are rolled, features are read, attributes are looked up. Three lists
rather than one, because they are wanted at three different moments and a card
that mixed them would make the narrator read all of it to find the one they were
after.

**Damage type is a list, not a field.** There are seventeen types in
`damage.json`, and a typed one that misses - "slasing", "Fire " - silently costs
the attack its damage table: `tableKey()` finds nothing, the roll posts, and the
effect nobody got is never reported as missing, because nothing knows it should
have been there. A select cannot be misspelled, which is the whole reason.

It still allows two things. *Nothing* is a real answer, since an attack that
deals no typed damage is ordinary. And a type already stored that is not in the
book keeps its place under "Not in the book" rather than being silently
rewritten - a homebrew type, or one typed before this existed, should not be
quietly changed by a dropdown.


An attack carries a name, which half of the budget it rolls, a damage formula, a
type and a note. The formula is written against the token's own power level the
way the book writes its text, so `2d6 + PL` on a PL 4 token rolls `2d6 + 4`.
Typing the number instead is fine: `PL` is an option, not a requirement.

An **attribute's value is free text, not a number**. "30 ft", "darkvision 60 ft"
and "fire, cold" are all things a narrator writes on a creature, and a field
that only took numbers would be telling them the other two do not count.

Each row is a line you can read and a form you can open, one at a time, because
the card is 246px wide and two sets of fields side by side would be unreadable.

### Borrowing a block out of the book

"From the book" **copies**, it does not link. A linked token is a monster token,
which already exists and already works; the reason to borrow a Brute into a
custom token is to then change it, and changing it must not edit the book or
every other Brute on the map. The card says so when it copies.

The copy takes the budget, both attack slots and the spell slot, the written
features from both `features[]` and the flat `feature_*` set the book also
uses, and the size, origin, environment and any speed above zero as attributes.

### What it does not do on its own

A token with no block says so, says what it can and cannot do without one, and
offers to write one or copy one. **It does not make a block uninvited.** A token
used as a door, a crate or a marker is a perfectly good token, and giving it a
power level because it was clicked on would be deciding for the narrator.

### Anything on the map can take a turn

`selectedCombatants()` used to require `charId || monster`, so a narrator who
had dropped three markers for a mob could not put them in the order at all.
Whether a crate gets a turn is the narrator's ruling, not the app's.

Every token can now be rolled in. A character rolls Agility, a book monster
rolls its Physical check, a custom token rolls the Physical half of its own
block, and one with no block rolls a flat d20 - which is exactly what a hand and
a die would do. The card says which, before you press it.

A custom token with a block also counts as the opposition for the grouped-enemy
setting, alongside the book ones. Grouping only the book monsters would split a
mob down the middle for no reason the narrator could see.

### What was already there

`hpMax`, `taken`, `armor` and `conditions` have always lived on the item, and
the renderer has always drawn them: the health ring, the hover plate and the
condition pips read any token carrying them. So most of this card is not new
machinery, it is a way to reach what the renderer could already show. The
initiative strip now reads the same fields the same way, so it no longer says
"5/8 wounds" for the party and "-3" for the thing fighting them.

### One dispatcher

Four places opened a card on a click, each with its own copy of the same
three-way `if`. When the third kind of token arrived, only two of them learnt
about it. There is now one `openCardFor()` in `tools.js`, and Style's way back
calls it too, so the card you return to cannot disagree with the card you came
from.

**Style's way back** (G3.7, 2026-10-14; read from the code, not reproduced).
The path is card → **Style** → the property panel (which has had **← Card**
since `openCardFor()`) → **Edit token** → the token editor (`tokenedit.js`),
which is where a look is actually changed. `openCardFor()` fixed the panel and
not the editor, and the editor was the dead end: it had a close button and
nothing else; it is clamped inside the stage and opens below the panel, so with
the panel low on the stage it was pushed up over **← Card**; and a click on the
map (or Escape) closed the panel but **not** the editor, whose next edit then
called `showPopFor(null)`: a TypeError, so that edit's repaint never happened
either. Fixed three ways: the editor carries its own **← Card** when it was
opened from a token's panel (it closes itself and the panel and calls
`openCardFor()`); `hidePop()` closes the editor when it is editing the panel's
item (a minion's editor is not the panel's and is left alone); and the
editor's change hook repaints the panel only while the panel still shows the
item it was opened on. One click in a browser confirms it.

### A note on a token

Built 2026-10-14 (G3.1). Written, parsed and tested, not observed.

"This one is the doppelganger", "owes the party 40 gold", "trapped: Obs 12".
The things a narrator wants to remember about one particular token had nowhere
to go but the journal, which is a click and a search away from the map it is
about.

It is `it.note`, free text on the item, and that is the whole storage story.
Items ride in `state.items`, so a note saves with the table, survives a scene
switch (`items` is a `SCENE_FIELD`) and reaches the room with the board.
Nothing new was plumbed: autosave notices the table changed and publishes, the
same as a moved token.

The box is in the token's menu (S17, `tokenmenu.js`), the same for every kind
of token, since a crate can be the one with the key in it. A card shows a note
mark when there is a note to read: hover reads it, a click opens the menu at
it. The box commits on blur rather than per keystroke, and emptying it takes
`note` off the item rather than leaving `""`.

**Who may read it.** The narrator, always. A player, only on their own token:
the note on the Brute is the narrator's business, and a note on a player's
token is usually something they ought to know. It follows the same rule as the
hover plate's wounds, and **Player view counts as a player**, so a narrator can
check what the table sees. A player gets their own note read-only: their
edits would never reach the room, because the narrator's board is the one that
is published. Letting a player write one would need the same kind of
player-to-narrator channel a move uses (`moves/{uid}`).

**Hiding it on screen was not enough.** The board is one Firestore document
and every player downloads all of it, so a note hidden by the renderer would
still be sitting in every player's devtools. `shareableItems()` (in
`tokennote.js`) takes the note off every token no player has claimed before
the board is published. A claimed token (`playerUid`) keeps its note, since
its player may read it. The narrator's own items are never touched: the
function copies only the ones it changes. It also keeps hidden layers off the
board; see **What a player's browser is sent**.

**A dot when it has one**: a small parchment dot on the right-hand edge of the
disc. It is drawn only for someone who may read the note, because a dot a
player can see and never open would be a secret announced. The words are on
the hover plate, under the conditions, broken into lines (the plate is a
canvas and does not wrap) and cut short after three with an ellipsis. The note
does not appear in the initiative strip or the group card.

## Two menus on a token

S17 (2026-11-29). A left click opens the token's card, which is for play. A
right click, a long press on a touch screen, or the card's ⋯ opens its menu:
Flip and Style, Height and Narrator only, and the note. A right drag still
pans. `tokenMenuParts()` (`itemflags.js`) says who gets what: a player has a
menu on their own token only, with Flip, Style and their own note.

## Putting somebody on the map

Only the narrator places tokens. Before this they could do it from exactly one
place: inside an open character sheet: which is three clicks away from the
list that tells you who has no token yet.

**And somebody who joined from the companion app could not be placed at all.**
A player in gaslight's own player view places their own token and the narrator's
board materialises it from the move that follows. The phone does no such thing:
it writes a name and a wound count into the room's `players` collection and
never touches `moves`. So the roster showed a row marked "no token" and there
was nothing to press. Not awkward, impossible.

Every roster row now carries the button, including the ones that are only
presence. `placeTokenForPlayer()` in `sync.js` sets `playerUid`, which is the
whole link between the two sides: if that person ever does open the player view,
the token waiting for them is this one rather than a second body beside it. It
publishes immediately, because the point of placing it is that they can see it.

### One body each, in one place

The button says **Place** when there is nothing on the map and **Bring** when
there is, because a character is in one place at a time and the second press
cannot mean what the first one did. Fetching the token you already have is the
other thing a narrator wants from this list, and it used to be on the sheet
only.

That rule was written once, in `sheet.js`, and every new way to place a token
was a fresh chance to get it wrong. It now lives in `placement.js`
(`centreWorld()`, `dropToken()`, `bringToCentre()`, `placeOrBring()`), which the
sheet, the roster and the party's minions all go through. A token goes on a
token layer whatever the layers panel has selected, and it lands snapped at the
middle of what the narrator is looking at.

### Player view actually previews this

Toggling Player view did not re-render the sidebar, so the roster went on
showing wounds that a player cannot see until something else happened to redraw
it. It does now. Player view is a preview and it has to hide exactly what a
player session hides, or it is not previewing anything.

## What a condition looks like on the token

Built 2026-10-14 (G3.4). Written, parsed and tested, not observed.

The pips say *that* something is wrong and what kind. A few conditions are
worth seeing without the card, because they change how you read the map:

| Condition | Look | Moves? |
|---|---|---|
| Bleeding | three drops falling off the bottom of the body, a third of a cycle apart | yes |
| Prone | the body lies down: squashed to 0.62 and tipped, and the mark with it | no |
| Invisible | see-through body (0.34), dashed outline that crawls round it | yes |
| Intangible | the same, less faint (0.55) and a longer dash | yes |

**One table**, `CONDITION_FX` in `condfx.js`, keyed by the names in
`data/conditions.json`. The tests read the data file and fail if a key is not
a condition there, so a look cannot be given to a condition the rules do not
have.

**Burning is not in it.** The roadmap asked for Burning to flicker, but Check20
has no Burning condition: fire is a damage type in `damage.json`. Inventing
one would put it in the picker, in Press On and on the phone. The day the data
grows one, it is a line in the table and a flicker in the renderer.

**Prone lies down through `tokenArc()`.** Everything that rings a token already
went through that one function, so it now draws an ellipse while a module
variable says the body is lying down. The disc, its edge, the health ring, the
glows, the hover ring and the selection all lie down with it, rather than each
being taught about Prone. The badges, pips and name sit against `ry`, the
body's height, so they close up under a prone token instead of floating where
a standing one would have been. The hit test still uses the circle; a prone
token is easier to click than it looks, which is the right way round.

**The loop.** Drops and the crawling outline are motion, so they set the same
`pulsing` flag the wounded glow and the turn marker set, and the renderer's
one claim in `wantAnimation()` covers all of it. Only a token being painted
gets that far (the layer loop culls off-screen ones first), so a bleeding
goblin out of view never holds the loop; nor does one too small to see a drop
fall (disc radius 6px or under). Lying down does not move and never asks.

**The viewer's say, two ways.**

- *Settings → Appearance → Show conditions on the token*, per browser, like
  the theme (`gaslight.condfx` in localStorage, absent meaning on). Off, a
  token is drawn plain and the pips carry its conditions alone.
- *`prefers-reduced-motion`* keeps every look but holds it still: drops frozen
  part-way down, the outline not crawling. Neither then asks for the loop. The
  drops are the information; the falling is decoration. The settings hint says
  so when the system has asked, and a change to the system setting mid-session
  repaints.

The ghost outline (`rgba(214,232,255,.92)`) and the drops were drawn for the
dark map palette; on the light one they may want different ink.
