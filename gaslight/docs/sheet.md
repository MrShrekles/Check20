# The sheet

Moved out of [the README](../README.md) in batch 17 (G6.3), unchanged. A name in bold
such as **One look** is a section heading; the README's index says which file holds it.

## Counting a rule, versus enforcing one

Press On is written *"usable twice per day, not consecutively"*, and this app
used to enforce both halves. Using it set a flag, the Use button went dead, and
a bar appeared asking the narrator to confirm a fight had happened before it
would come back.

That was the app deciding, which is the one thing it is not supposed to do.
**"Another fight first" is a judgement about what happened at the table**, and
the table is the only thing that knows — a scuffle in an alley counts if the
narrator says it does. Blocking the button until somebody filled in a form about
it made the rule the app's business instead of theirs, and put a bar on the
sheet that read like an error.

The split worth keeping:

> **A number can be counted. A judgement cannot.**

So the twice-a-day count stays — it is a number, the pips show it, and running
out is a fact rather than an opinion. The other half of the rule lives on the
button as a note. Nothing is stopped.

`markCombatEnded()` is still a no-op, and still where it was. Clearing the
order now also posts **the end of the fight** (G4, 2026-10-15): a card with the
rounds, the time at ten seconds a round, and who was on no wounds when it
stopped — a character at 0, or a token with a wound ceiling that has taken all
of it. Nothing on it is guessed. A token without a ceiling has no "down" to be
at, so it is not listed either way; there is no "who won", because the app
cannot know; and there is no haul, because loot is rolled separately and
nothing ties a roll to a fight. An order cleared with nobody in it was not a
fight, and gets no card. It goes out as a `note`, the shape the companion
already draws.

The time is the rounds times ten seconds. The clock on the strip shows the time
*before* the current round, so a fight cleared during round 4 reads 30s on the
strip and 40s on the card: the card counts the round that was being played.

## The sheet

The sheet is a **window** (S14, 2026-11-17), one per character, drawn by
`scripts/sheet.js` into the window system (`dock.js`). It replaced the rail of
icon buttons. It docks in the right river or floats, resizes by its corner,
folds to its head and resource strip, and fades while the map is pressed or
zoomed (`sheetfade.js`; Settings, Appearance turns that off). A player has one
window; the Narrator opens one per character. The quick bar's Sheet button, the
roster and the token card open it; `openSheet(ch, section)` still takes the old
rail names (`checks`, `kit`, `spells`, `prog`, `bio`), mapped to tabs by
`scripts/sheettabs.js`.

Under the head, **Wounds, Armor, Mana and the class resource** show on every tab
(read with the shared `woundsMax`, `manaMax`, `hasMana`), then the Companion's
own tabs, all reading live from `state.chars`:

| Tab | Inner tabs | Holds |
|---|---|---|
| **Play** | Play, Bio | the ten checks, health (with Recover Mana and your own resources), take-damage, conditions; age, size, diet, language, motivation, notes, species prose |
| **Features & Inventory** | Class, Inventory, Spells | species, class, path, talent, every granted feature and rolling them; carried equipment, bulk, attack and damage rolls; known spells by intent tier, casting and mana |
| **Rules** | | the shared Rules section, for this character: damage tables, conditions and actions |
| **Progression** | | XP and path/talent steps |

**A feature is not only text.** 298 of the 1544 written path and talent steps
carry a check and 242 carry damage, so a large part of what a character can do
is rollable — and none of it was. A feature with a check rolls through the same
tray an attack does, damage and all; one with damage but no check rolls that on
its own; and any of them can be **Sent** to the table, formulas still rollable
from the log.

**One card shape, two columns.** `.actcard` is what the thing is on the left
and what you can do with it on the right, and gear and features both use it —
so a weapon that attacks and a feature that attacks look and behave the same
instead of each having invented its own row. The actions column is a fixed
72px so every button in a list lines up; a column of ragged buttons is harder
to hit than a column of aligned ones.

**A feature carries its upgrades.** Bloodmark, Regen, Infernal Force and
Bloodlink are not four things a character announces — they are how Bloodletting
behaves once they are bought. So within a family the first step is the base and
the rest are what it carries:

- The **base** rolls and Sends for the whole family. One post: its own text,
  then each upgrade labelled by its short name, with every die from all of
  them offered once.
- An **upgrade** keeps only what is genuinely its own — an extra die to roll,
  and its own wording to edit. It has no Send, because read out alone it says
  "deal an additional 1d6" with no sign of what it is additional to.
- The base lists what it carries as chips, so it is visible without unfolding.

`featFamily()` decides the family, and it handles both spellings the data uses:
`"Bloodletting: Bloodmark"` and `"Storm Stance II"`.

**A note is not one paragraph.** `noteCard` rendered everything into a single
`<p>`, and HTML eats newlines — so a feature sent with four upgrades arrived as
a wall. A note now takes `parts`, each with its own heading, and plain `text`
is split on blank lines into paragraphs. Everything that sends prose — monster
features, generator results, handouts — reads better for it, not just features.

**Features fold away.** Eleven path steps is a wall of prose. Collapsed, the
head still carries the name, the action, the check and the range — and the
buttons stay out, because they are the reason to go looking for the feature at
all. Clicking the body opens it; what is open is not saved, since what a player
had unfolded is not part of the character.

**A feature can be rewritten, for one character only.** The pencil on a card
opens every field — name, action, check, range, duration, damage and the text
itself. The data is shared and read-only, so nothing is edited in place: the
change is stored on the character in `featureOverrides` and merged over the
written version when it is read. The field had been on the model since the
start with nothing reading it; this is what it was for.

Two rules make that safe, and both are tested:

- **Only what differs is stored.** Set a field back to what the rulebook says
  and the override for it disappears; empty the last one and the whole entry
  goes, so nothing is left marked "edited" over an edit that was undone.
- **A later fix to the data still lands.** A character who only rewrote the
  flavour text picks up a corrected damage formula, because only the text was
  ever overridden. `withOverride()` merges field by field, not wholesale.

The written wording shows through the editor as placeholder text, so an empty
field reads as *unchanged* rather than *blank*, and **Put the written version
back** restores it exactly.

**A feature edit made on either app shows on the other** (G0.3, 2026-10-16):
both store `featureOverrides[key]` per field, keyed `species:<name>:feature`,
`species:<name>:sub`, the step key, or `class:<class>:<feature>`. *Hide the
roll button* (`hideRoll`) is part of it, honoured here (no roll button) and
settable in the feature editor. The phone's old `{ desc, hideRoll }` by name
is moved over as `{ effect, hideRoll }` once the name can be matched.

Gear is told apart by kind rather than read: `gearKind()` sorts everything into
**weapon** (red), **armor** (blue) or **kit** (gold) from its category, with
what it does as a fallback so a custom item still lands somewhere sensible. All
216 catalogue entries classify correctly. The hue is a left edge and a tinted
icon, not a coloured card — a list of saturated blocks is harder to read than
the wall of text it replaced.

Gear is the player's own list: draggable into whatever order they like, saved
with the character, and the order the token card reads. A star on a weapon puts
it on that card. Dragging is `bindDragReorder()` in `reorder.js`, ported from
the companion — pointer events rather than HTML5 drag-and-drop, which cannot be
styled, fires inconsistently, and does not work with touch at all.

Gear is editable after the fact. An item is spread out of the catalogue when it
is added and was then frozen, which is wrong the moment anything happens to it:
a weapon is enchanted, armor is dented, a narrator hands over something one of
a kind. The pencil on a row opens every field the rest of the sheet reads —
name, damage and type, the comma-separated check list the attack tray offers,
armor, bulk, range, and the `checkBonus`/`checkPenalty` strings. **+ Custom**
makes a blank item and opens it, for anything the catalogue has not got.

Edits run through `changed()`, which calls `reconcile()`, so armor ratings and
check bonuses are resummed as they are typed.

Gear and species feed back into the rest of the sheet rather than sitting
inertly: `recalcEquipment()` sets the armor maximum from armor ratings and
adds `checkBonus`/`checkPenalty` strings to the matching check, and choosing a
species fills size, diet and language if they are still blank.

Two parsing details worth knowing, because both are easy to get subtly wrong:

- Check modifiers are matched with `String.raw` so the `\s`/`\d` in the pattern
  survive. A template literal eats them and the regex silently never matches.
- Spell damage lives inside the effect text as `[[2d6]]`, and a `!` suffix on a
  die means it explodes: rolling the top face rolls again and adds, capped so a
  run of maximums cannot spin forever.

## One character

Built 2026-10-16 (G0.3, decision D5). Written, parsed and tested, not observed.

A character is written down one way, in `scripts/check20/shape.js`, and both
apps save and load it. It is the table's shape with a marker, `shape: 1`:
checks as a map, `res.mana`, steps keyed `'Entry:index'` counting every step,
feature edits per field under one key, Press On in `recovery`. Anything a
reader does not understand is carried, not dropped, so the phone keeps the
table's colour and overrides and the table keeps the phone's counters. That,
and every function returning a new object, is what makes "lossless" cheap
rather than a list of special cases.

```
shape: 1
name, level, species, speciesLineage, speciesOption, speciesFeature, speciesSubFeature,
classKey ('tank', lower case), pathName, talentName, age, size, diet, language,
motivation, trinket, wealth, notes, npcs, favoriteSpells, theme { a1, a2 }
checks       { agi: { mod, bonus, armorBonus }, …all ten }
res          { hp { current, max, bonus }, armor { current, max },
               mana { current, max, flat?, bonus? },
               classRes { current, max, baseMax?, label }, custom [] }
moveMod, lowlightMod
conditions   [names], condRounds? { name: n }, condClears? { name: true }
equipment    [items], an armor item's rating in `armor`
featureOverrides { [featureKey]: { name?, effect?, action?, check?, range?,
                   damage?, damageType?, duration?, hideRoll? } }
progression  { pathChecked { 'Entry:i': true }, talentChecked, gains, otherGains, xp }
recovery     { poUses, poResource, poMana, poArmor, poHeal, pressOnUsed, longRestUsed, poDesc?, lrDesc? }
savedAt      (local save only)
chat         (local save only; stripped for the cloud)
```

`toCanonical()` reads every shape this project has saved: the phone's old
save, the table's character, the oldest VTT shell (label-keyed checks, flat
`wounds`/`mana`/`cres`). Every conversion is on read, and nothing is deleted.
A table character from before the marker gains `shape: 1` and is otherwise
untouched. The phone still works in its own shape in memory and converts at
the edge (`phoneFromCanonical`, `canonicalFromPhone`): checks as two arrays,
`resources.MN`, `armorRating`, `'Tank'` with a capital, a `Set` of
conditions, `char.poUsesMax` and its siblings. The full migration table is in
[docs/notes/G0.3-G2.2.md](notes/G0.3-G2.2.md).

**Step keys** are the one conversion that needs data. The phone's `j` counts
only bought steps; the table's `i` counts every step. For most entries it is
j + 1 one way and i − 1 the other, which undo each other; Bannerlord, Boneclad
and Demonologist have two `step: 0` rows and need the entry's steps. The phone
loads before its class data, so a save in the new shape converts approximately
for the first paint and **writes back the keys it loaded, unchanged**, until the
data arrives; a save in the old shape **stays old** until then, rather than
writing guessed keys. A save that will not parse is copied to
`arc-active-sheet.broken` before anything can overwrite it. The table always
fetches the class data before loading a cloud character, so its conversion is
exact.

The cloud document (`users/{uid}/characters/{id}`, schema 2) holds this shape
as a JSON string, built by `cloudRecord()`, with `device` naming which page
wrote it. Home reads either shape. `home.js`'s own Save and Download still
push the blob as stored, so a save in the old shape stays schema 1 in the cloud
until the sheet next saves it.

Fixed on the way: the import dropped Press On and Long Rest; step keys for
the two-opening-step classes were off by one; a player-mode reload replaced
the table's character wholesale (it now merges, `loadInto()`); conditions that
expired at the table never reached the phone; `res.custom` was copied
shallowly.

## What a step grants

Every path or talent step past the first buys **+1 to a check (cap 15), +1 Mana,
or +1 Class Resource**. The choice is kept against the step that bought it:

```
progression.gains['Steadfast:3'] = { type: 'check', key: 'agi' }
```

**Kept, not applied.** `checkTotal`, `manaMax` and `reconcile` derive the
totals from the grants that are currently held, so giving a step back removes
its grant with no record of what to undo. A grant written against a step that
is not held counts for nothing, and step 0 never grants at all.

`unassignedSteps()` finds steps bought without a choice, and the Progression
panel offers to walk them one modal at a time.

**The class resource is the awkward one.** There is no structured resource in
`class-new.json` — it is prose across most entries, and `res.classRes.label` is
free text the narrator fills in. So the option is offered only when the
character actually has one, and points at the Health cog otherwise, rather than
granting a point to a resource that does not exist.

`classRes.max` is `baseMax + grants`, with `baseMax` captured once. Without
that split, every `reconcile()` would add the grants to the previous total and
the resource would climb on its own — which it briefly did. There is a test.

Since G0.2 these are shared rules (D12): the counters live in
`scripts/check20/rules.js`, and the phone offers the same choice. The phone
counts only bought steps, so its keys are translated with `indexFromPhone()`
before a grant is stored — grants are always in the table's `'Entry:i'` shape.

## Three things the phone had

Built 2026-10-14 (G0.4). Written, parsed and tested, not observed.

The comparison in ROADMAP.md found three things the companion did that the
table did not. They are ported, matching the phone's behaviour, with two
deliberate differences.

**Recover Mana.** The phone's ⟳ beside its Mana pill: roll the spellcasting
check, recover that much Mana, never past the maximum, and say how much on the
roll card. At the table it is a **Recover** button in the Mana tile's label on
Health and on the Mana line in Spells, and it rolls through the tray, so it
takes Advantage and a temporary modifier like every other roll. The check
offered is the one the character casts on, shown and swappable, with the
reason beside it. The card drops the success line — the total is an amount,
not a pass or fail — and carries `Recovered 3 Mana — now 5/8` in its place. It
stays live when Mana is full, and the card says "Mana already at maximum";
greyed out it would read as broken. Where it differs from the phone, on
purpose: a roll below zero recovers nothing (the phone's `min(max, current +
roll)` would have drained Mana, and since the review fixes the phone agrees),
and the cap is the derived maximum, not a stored `res.mana.max` an old save may
have left stale. `rollCheck()` gained one option for this, `noteFor(total)`: a
note that depends on the dice, which only exist once they have landed.

**Custom resources.** `res.custom = [{ id, label, current, max }]` is the
phone's shape. `fromActiveSheet()` had imported it from the start, and nothing
showed it. Now each one is a tile under the four fixed ones on Health, the same
tile as Mana, with − and + that step by one and stay between zero and the
maximum, and a typed value held to the same bounds. The Health cog gains
**Your own resources**: add one (it starts full, as on the phone; no name adds
nothing, and says so), and rename it or change its maximum in place — which the
phone cannot do. A lower maximum pulls the current value down; a higher one is
not a refill. **Long Rest leaves them alone**, because the phone's does: what
refills Rage or a wand's charges is the class's rule, not the rest's, and the
app does not know it. If it should, it wants a per-resource "refills on a long
rest" flag in both apps, not a guess. The Health cog now stays open across
edits (`cogOpen` in `sheet.js`).

**The phone's Ref lists, in Rules.** The sidebar's Rules tab was the glossary
alone. It now has four sub-tabs — **Glossary**, **Damage**, **Conditions**,
**Actions** — under the one search box, read from the same places the phone
reads them: `data/damage.json`, `data/conditions.json`, and `REF_ACTIONS` in
the companion's `scripts/chat-cards.js`, which the table already loads, so the
list is the phone's own constant, not a copy. If it did not load, the
glossary's action entries stand in, and the tab says so.

- A damage table's **Roll** posts through the same `rollDamageTable()` an
  attack card uses; an action's **Send** posts it as a note. Both go out as
  whoever the chat box is speaking as.
- Conditions here are reference only; putting one on a character is still the
  character's Checks or Rules panel.
- **One search for all four.** Each list filters on its own fields, word by
  word, so "fire burn" finds the Fire table's Burning row. While there is a
  search, each tab shows how many it matched, and a search opens every table
  it matched. The glossary's type filter goes away on the other three tabs.

The sheet window's **Rules** tab mounts the same shared Rules section as the
sidebar's pane, for this character: tables rolled in that character's name and
pins going on their quick bar (`rulesHost(ch)` in `rulespane.js`).
