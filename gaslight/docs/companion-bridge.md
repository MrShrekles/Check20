# Shared with the Companion

Moved out of [the README](../README.md) in batch 17 (G6.3), unchanged. A name in bold
such as **One look** is a section heading; the README's index says which file holds it.

## One row, two apps

The companion's equipment list and this app's were doing the same job and
looking nothing alike, and the difference was not colour. It was the
right-hand side.

`.actside` was a **72px column of stacked words** - Attack, Damage, Edit, one
above another. That fixed every row's right-hand side to whatever the longest
label needed and then stacked three of them, so a one-line item became three
lines tall with its name in a narrow strip beside a tower of buttons. Four of
them read as four different shapes.

Gear now wears the companion's row: name and badge on the first line, everything
else on **one truncated second line**, and three round icon buttons at the right
end. Four of them read as a list of four.

### What a gear row can do

Three round buttons: **attack**, **send**, **edit**.

The bare *damage* button is gone. It rolled damage into the log with no attack
in front of it, which is not a thing Check20 asks for - damage follows a hit.
The formula is not lost: sending the item puts it on the chat card as a roll
button, in front of the whole table, which is where the narrator can reach it
too.

**Everything can be sent**, not only the things that roll. "What is a Shiv" and
"show them the pouch I am holding" are ordinary questions and the answer used
to be retyping the item into chat.

### Bulk is the Strength check

Not the Strength modifier. Those are two different numbers: the modifier is what
the sheet was written with, and the check is what you actually roll - mod, plus
any bonus, plus what armor does to it, plus what progression has added.
Carrying is something you do with your Strength, so the number you would roll is
the one that decides it.

The consequence is worth stating rather than hiding: **armor with a Strength
penalty on it lowers what you can carry**, because it lowered the check. That is
the same rule read backwards, and it is pinned by a test so nobody later
"fixes" it. There is no loop - nothing about bulk feeds back into a check.


### One row, both lists

Gear and features were doing the same job in two shapes: round icons in a line
here, a 72px column of words there. Swapping tabs changed what the panel *was*,
which is how an app starts feeling like several sewn together.

**The companion has had one answer the whole time: the same three buttons for
both.** A feature and a sword are both "a thing you have that does something",
so they look like the same kind of thing. `rowcard.js` is that row now, and
both lists build from it.

#### The rule I had was wrong

It said: *a label that names a thing becomes an icon, a label that states a
value stays a word.* That is why a feature's buttons said `Influence` and
`2d6 + PL` while gear's said nothing at all.

It was solving the wrong problem. Those facts were **already in the tags**,
printed a second time on the buttons — so the row paid for them twice and came
out two shapes wide. The companion puts the check and the damage in the tags
and a plain roll icon on the button, and that is right:

> **The tags carry the nouns. The buttons carry the verbs.** A verb everybody
> at a table already knows is an icon.

So a feature now gets roll, damage, send, edit, in icons; gear gets attack,
send, edit. The tooltip and the `aria-label` keep the words for the first time
somebody meets one, and for anybody reading with their ears.

`attack` and `roll` are drawn apart on purpose — one is a sword and the other a
die. A weapon's attack is not the same gesture as rolling a feature's check,
even though both end in a d20.


### Spells wear it too

A spell tier was the last list with a shape of its own: a `Cast` button and then
one button per damage formula.

Those formula buttons rolled damage with **no cast in front of them**, which is
the same thing the weapons' bare `Damage` button was doing and is not what
Check20 asks for — damage follows the thing that earned it. `askRoll` already
carries the first formula with the cast itself, so the button was offering a
worse version of what casting already did.

So a tier has the two verbs a weapon has: **cast**, and **send**. Sending puts
the effect in front of the table with *every* formula as a roll button — which
is the only place the second and third were ever reachable from anyway, since
only the first rode along with the cast.

Not enough Mana still shows the button, dashed and dimmed. Casting anyway is the
narrator's call and the roll tray already says so, so the button says "you
cannot afford this" rather than refusing.

### Two lists, two kinds of fold

Favourites rendered every spell open and gave you nothing to press. Four of
them was a wall of prose with the one you wanted somewhere inside it.

They fold now, and **not the same way the All tab folds**, because the two
lists are used differently:

- **All** is browsing ninety-eight spells, so it stays an accordion: opening
  one shuts the last. You are looking for something, and two walls of prose
  open at once is further from finding it.
- **Favourites** is your own handful, and you open one because you are about to
  cast it. Several can be open at once — shutting the one you had ready because
  you glanced at another would be the list undoing your preparation.

Shut is the default, because the head already says how many tiers a spell has
and what they cost, which is enough to pick by. And the head carries a chevron
now: the only hint that a favourite could be anything other than a wall of
prose used to be that it was not one in the other tab.

Unstarring a spell forgets its fold, so it does not reopen itself the day it is
starred again.


### Casting without opening it

A favourite is a spell you are about to use, so its head carries a cast button.
Pressing it asks **which tier**.

That question is not a formality. A spell is four spells wearing one name - the
same conjuration as a splash, a gallon, a wave or a flood - so casting from the
head without asking would pick one for you, and three times in four it would be
the wrong one. The picker puts the cost on each option, because the cost is what
you are choosing by.

**A spell with one effect does not ask.** A list of one is not a question.

The ones you cannot afford are dashed rather than disabled: an overcast is the
narrator's call, and the roll tray goes on to say so in full. This only says you
cannot afford it.

The cast itself moved out of the tier row into `castTier()`, so the head and the
row are two doors into the same place rather than two implementations that
drift.


### What still has its own shape, and why that is fine

`.gearacts` survives in the generators, the journal, the monster book and the
chat cards. Those are **cards**, not a character's lists: a rolled NPC and a
chat message are not "a thing you have that does something", and the row
vocabulary is about the things you have.


### The vocabulary the two apps now share

- a row is a name and a badge, then one meta line that truncates rather than
  wrapping into chips
- actions sit at the right end, horizontally, and are round when they are
  icons
- the whole left side is the target for opening the thing, not a 10px pencil

The attack rows in `statlists.js` and the minion blocks already follow it. The
spell list has not been touched yet: its buttons say `Cast` and carry formulas,
so by the rule above most of them stay words, but the row around them could be
this shape.

## One rule set

Built 2026-10-15 (G0.2, decisions D11, D12, D13). Written, parsed and tested,
not observed.

The Check20 rules are written once, in `scripts/check20/` at the site root,
and both apps run them. Gaslight imports them (its own `dice.js` and
`character.js` re-export them, so most modules here never name the shared
path, and the tests check the re-exports are the same functions, not copies);
the companion, a classic script, reads them as `window.Check20`, which
`scripts/check20/bridge.js` sets — one `<script type="module">` placed before
the page's classic scripts. The companion's boot is wrapped in `whenCheck20()`:
it runs at once if `window.Check20` exists, else on `check20-ready`, and after
6 seconds with neither it says the rules failed to load rather than booting a
half-working sheet.

`dice.js` is the dice. `rules.js` is the rules on plain numbers — check cap,
wounds, Mana's sum, movement, low light, damage through armor, healing, step
grants, Press On's gains, what a rest clears, Mana recovery, the order's
grouping — so a caller with any character shape can use them. `character.js`
is the same rules read off the table's character shape. `detect.js` reads Mana
and the spellcasting check out of class text.

**Mana and the casting check are read from the class by default** (D13):
"You have 6 Mana", "+3 Mana", "You have an additional 3 Mana", "gain +5 Mana
maximum", "Mana equal to your spellcasting check", "Intellect is your
Spellcasting check". Detection reads path steps, talent steps and class
features; opening steps count when chosen, later ones only when held (so
Careward's bought "Intellect is your Spellcasting check" is found, which the
phone never did). The sheet says where each came from, and the Health cog's
Mana base and Casts on remain as overrides. A sentence about getting Mana back,
giving it away, spending it, or only having it while something is true is not
a pool, and is skipped — the phone's old catch-all counted Merchant's "restore
+3 Mana", **so every Merchant had 3 Mana it should not, and now drops by 3**.
Conditional pools (Mossheart's "while in a natural environment") and
restricted casting checks (Aberrant's "for these spells") are left for the
narrator's override. No regex lookbehind in the shared code: an older iOS
Safari cannot parse one, and one unparseable regex fails the whole module
graph.

**The Mana sum is written once**, in `manaFrom()`: floor(Spirit/2) + the class
pool + (the spellcasting check, if the class says "Mana equal to your
spellcasting check") + bonus + step grants, with `flat` replacing the first
three outright. Detected class Mana is *added to* Spirit's share, following the
companion and the glossary ("Every 2 Spirit grants 1 Max Mana",
unconditional). **That is a ruling still owed**: if the class pool is meant to
replace Spirit's share, it is one line in `manaFrom()`. See ROADMAP.md.

**The one hook** is `setClassSources(fn)` in `check20/character.js`. The class
text is data an app loads at runtime, and threading it through every call that
ends in `manaMax()` would touch about forty places, so `features.js` registers
it once. It returns null while `class-new.json` is still loading, and
`reconcile()` then leaves Mana alone (`manaKnown()`), because clamping a
Boneclad's 9 to Spirit's 3 during a slow load would lose the 6 permanently.

**Where the table shows it.** A quiet line on Health under Movement and Low
light — `Mana 9: 3 from Spirit 7 + 6 from Boneclad, step 0 · casts on Spirit,
Boneclad, step 0` — hidden for a character with no Mana and no named casting
check; the Health cog's Mana base placeholder and tooltip; Casts on's first
option, which clears the override; the Spells panel's Mana tooltip; and the
cast tray's "why".

**Step grants are rules** (D12), so the phone asks too: checking a path or
talent step past step 0 opens the same choice — +1 Mana, +1 Class Resource
(disabled, with the reason, when there is none), or +1 to any check (disabled
at 15). "Decide later" leaves a badge that reopens it. Grants are stored in the
table's key shape (`'Boneclad:3'`), and the class resource splits into
`baseMax` plus grants on the phone as it already did here, so recomputing never
adds grants on top of themselves.

A rule changed here changes on the phone and the table together. A rule
written anywhere else is a second copy, which is how the two apps drifted.
`tests/rules-core.test.mjs` covers the shared folder, including detection
against the real class data.

## One card, one tray

Built 2026-10-19 (G0.6, decision D11). Written, parsed and tested in Node,
not observed.

A chat message is drawn the same on the phone and at the table.
`scripts/check20/cards.js` turns any message either app has posted — a
roll, a weapon attack, a feature, dice, a note, a damage-table result, a
poll, a turn, a round, a recovery, a plain line — into one description
(`cardModel`), and draws that description with one set of `c20-*` class
names (`renderCard`). The table calls it through `rollcards.js`
`drawCard()`; the phone and the narrator page through `chat-cards.js`
`renderChatCard()`. Each passes its own small say in how — glossary links
or markdown, Provoke as a line or a button — and styles the classes in its
own sheet. What the card *says* is decided once.

A model has a `kind` (check, dice, note, table, recovery, call, poll, turn,
round, msg, sys), who and what it is, and whatever that kind needs: the check
(total, kept, dropped, keptAdj, the Advantage rule), damage (`doubled` on a
natural 20), `successes` (null when the total is an amount, as for Initiative
and Recover Mana), provoke, a damage-table offer, tags, named prose parts,
rollable formulas. **One canonical dice face**, `{ face, sides, boom, neg,
max }`: the table's `faces` and the phone's bare-number `rolls` are both read,
and a bare number gets its die back from the formula, so a maximum face lights
on both screens. The natural 20 or 1 is worked out from the kept die, so no
`crit` field is needed.

| | Table (`drawCard`) | Phone and narrator page (`renderChatCard`) |
|---|---|---|
| Inline text | glossary terms linked | `*bold*`, `_italic_`, `~~struck~~`, `` `code` `` |
| Long prose | never folded | folded past 240 characters, Show more |
| Provoke | a line, "Missed — can be Provoked" | a button that posts Provoke!; a line when the narrator has locked provoking |
| Damage table | offered when `damage.json` is loaded and auto-roll has not already rolled it | offered when `window.damageData` has the type |
| Initiative call | says it | a Roll button |

Buttons on a card carry `data-c20="…"` (`dmgtable`, `provoke`, `roll`, `vote`,
`expand`, `initiative`) and each page's own click handler does the work. Show
more is one document-wide handler in `chat-cards.js`, which every page
including the table loads.

Every roll goes through a tray first, and what the tray asks is
`scripts/check20/tray.js`: which check and why, a temporary modifier,
Advantage every time, damage editable, a forcing condition named, and a
short Mana pool said in full with **Cast anyway**. The table draws it as a
panel (`askRoll()` in `rolltray.js`), the phone as its roll drawer
(`openTray()` in `active-sheet.js`). Both roll the result with
`rollMessage()`, so a phone roll and a table roll are the same message.

**The phone's one tray.** The check drawer, the feature roll modal, the spell
roll modal and the weapon modal's own roll are gone; five ways in — a check
tile, a feature's roll button (with **Damage only**), a spell's Cast (with a
**Spend N Mana** box), the weapon modal's **Attack…**, and Recover Mana — open
one tray in the roll drawer, the phone's bottom sheet. The weapon modal is now
an editor. Behaviour that changed on the phone, deliberately, and worth telling
players: Provoke is offered on attacks only (a weapon, or a roll with damage),
the table's rule, not on every failed check; weapon attacks no longer auto-roll
the damage table but offer the button; Advantage on a spell or feature is the
tray's three-way choice.

A message type either app does not recognise is drawn as a plain line,
never dropped. A new type is added to `cardModel()`, and both screens have
it.

## Check20 rules baked in

- A check is d20 + modifier. **Advantage** rolls d20+4 alongside a plain d20 and
  takes the higher; **Disadvantage** rolls d20-4 and takes the lower.
- Wounds max = Agility + Strength + Survival + bonus (floored at 1), matching
  `active-sheet.js`. The glossary entry still says Agility + Strength; treat the
  glossary as stale on this point. A Tank's +10 goes in the bonus.
- Mana max = floor(Spirit / 2) + **the class's pool, read from its text**
  (and the spellcasting check, where the class says "Mana equal to your
  spellcasting check") + bonus + step grants, unless `res.mana.flat` is set,
  which replaces the first three outright. **An empty flat is not zero** — it
  means work it out — so the field stores `null`, and an explicit 0 really is
  0. Whether the class pool should *replace* Spirit's share rather than add to
  it is a ruling still owed (ROADMAP.md); it is one line in `manaFrom()`.
- Spells cast on **the check the class names** ("Intellect is your
  Spellcasting check"), else Spirit, unless `castingCheck` is set on the
  character under the cog on Health. This was once hardcoded to `spi` in
  `spells.js` with a comment saying "unless a path says otherwise", which
  nothing implemented.
- Movement = 30 ft + 5 per 2 Agility. Low light = 30 ft + 5 per 2 Observation.
- One grid cell is 5 ft.
- Chat: `/c +3 adv` for a check, `/r 2d6+3` for raw dice.
- **Press On** heals by the roll + the Survival total (at least 0) and repairs
  by the roll + the Crafting total (at least 1), totals with grants and the cap
  — `pressOnGains()`. It also clears the short (`press`) conditions.
- **A Long Rest** clears what a rest ends, by `CONDITION_CLEARED_BY` read off
  `data/conditions.json` — `conditionsCleared()` — and takes Injured off,
  since wounds are full and healing ends Injured. It leaves Broken. Both apps
  use the same table since the review fixes; the phone used to wipe
  everything, and Gaslight used to leave a fully rested character Injured.
- **Recover Mana** rolls the casting check and gives back that much Mana, up
  to the maximum — `recoverManaTo()`. A roll below zero recovers nothing. It is
  offered to a character whose class names a casting check or who has one set
  by hand (`castingSource(ch).how !== 'default'`), not to one with only
  Spirit's Mana.
- A creature's wounds are PL², `woundsFromPL()`, shared by the minions and the
  narrator page; a PL 0 monster has 1 wound, not 0.
