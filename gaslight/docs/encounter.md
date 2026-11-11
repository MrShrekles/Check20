# The order

Moved out of [the README](../README.md) in batch 17 (G6.3), unchanged. A name in bold
such as **One look** is a section heading; the README's index says which file holds it.

## The order, and who is in it

`state.init.list` is one entry per combatant, sorted by roll. **What gets played
can be shorter.** With **The opposition takes one turn** on — the default, and
how the companion runs it — every monster acts together at the best roll any of
them made, because eight Brutes is one decision rather than eight turns to
click through.

`playOrder()` in `initiative.js` builds that, and **`state.init.turn` indexes
it, not the raw list.** Anything that moves or clamps the turn has to go
through `clampTurn()`, or turning the setting on leaves the index past the end
of a shorter order. `sheet.js` had its own clamp against `list.length` and now
calls `clampTurn()` instead.

A single monster is never grouped: one of anything takes its own turn. The
grouped entry sits at the **highest** roll among its members, so the
opposition can lead the order or bring up the rear.

The renderer asks `currentTurnRefs()` once a frame for everyone acting, which
is why the whole opposition glows together on their turn. The grouped card
offers only **End turn** — there is no single "them" to go prone or take cover,
and no one token to bring the view to.

The grouping itself is `groupedOrder()` in `scripts/check20/rules.js`, shared
with the phone (`encounter.js` re-exports it); it names the groups 'Enemy
Turn' and 'NPC Turn' as the companion always did. A custom token with a block
counts as the opposition, and so does a hidden token sent as a bare marker
with `foe` (see **What a player's browser is sent**), so a player's screen
groups the same way the narrator's does.

The order finds its tokens on any scene (D6) — see **Scenes → Known
consequences** — and clearing it posts the end-of-fight card (see **Counting a
rule, versus enforcing one**).

## Conditions that count down

Built 2026-10-15 (G4). Written, parsed and tested, not observed.

A condition added from a token card can be given a number of rounds. The
picker has one more line under its search: *For [ ] rounds*, and a tick box,
*then take it off*. Blank is what it always did: the condition stays until
somebody takes it off.

A number is counted down by the order. Every new round — Next wrapping to the
top, or a phone ending the last turn so that the room's round goes up — takes
one off every condition with a duration, on every character and every token on
every page. A phone that wraps two rounds at once counts two. When one runs
out, the chat says so.

**Running out is a reminder by default.** Three rounds is a number, and a
number can be counted; whether the poison has really worn off, or the fire
caught, is a judgement, and the narrator is the one making it. So unless *then
take it off* was ticked when it was set, the pip stays where it is and the
chat line says it is still on. Ticked, the count decides, because the narrator
said so in advance. Either way the narrator can clear early or set it again.

The shape is backwards compatible. `conditions` stays an array of names on a
character and on a token, because the phone, the pips, the condition looks,
Press On and the disadvantage table all read it and none of them needs to
know about rounds. Beside it are two maps keyed by name:

```
condRounds  { Bleeding: 3 }      rounds left
condClears  { Bleeding: true }   take it off when it runs out
```

A holder with neither is one saved before this existed. A name in the maps but
not in `conditions` was taken off by hand, and is dropped the next time
anything looks; `toggleCondition()` drops it straight away. The pip shows the
rounds left after the name, and its tooltip says what happens when they run
out. Both maps ride in the shared character shape, so a trip through the phone
keeps them.

The picker remembers its rounds and its tick across cards for the session, so
handing three rounds of Slowed to a mob is the same two clicks each time. It
is not saved.

Only the narrator's table counts. A player's board is the narrator's,
published, so a player counting as well would take two off every round. The
token cards' picker (character, monster and stat cards) is the only place a
duration can be set so far.
