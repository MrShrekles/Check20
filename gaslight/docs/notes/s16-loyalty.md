# S16: Loyalty (2026-11-28)

Party and contact loyalty per character, loyalty scenes, Rally, Got Your Back and Call in a Favor. Rulings: `.claude/brain/rulings.md` (Loyalty).

## Where things are

- `scripts/check20/loyalty.js`: all the rules. `ch.party` (0 to 5), `ch.npcs` (-5 to +5, `kind: 'faction'`), `ch.rests` (long rests, counted by `longRest()`), `ch.scenesTaken`.
- `data/loyalty-scenes.json`: the scenes and their d6 tables. `text` is the printed line, `fill` the generator's line with `{person}`, `{location}`, `{object}`, `{conflict}`, `{faction}`, `{gold}`, `{npc}`. Edit by hand; no Forge editor yet.
- `scripts/check20/fill.js` fills those variables for the question generators too; `loyaltyscenes.js` reads the scene file.
- Worldbuilding: the Loyalty pane in the generator hub, and "Loyalty scene tables" under it.
- Sheet: Play's Loyalty tab (`sections/loyalty.js`, rebuilt 2026-12-01 to the user's layout): the rules and scene ideas folded on top, Party (- n +, note; add from the room's players), Contacts (type, - n +, location, origin, note). A step up marks the rest's gain (`stepEntry`). Rally and Got Your Back are on Play only (`sheet/loyaltyrow.js`). The room summary carries `player`, the account's display name, for the autocomplete. Scene take-it cards still work in chat but nothing on the sheet rolls a scene now.
- A scene's chat card has one "take it" button per named player. Each presses their own; it works once per scene, and the once-per-rest gain still applies.
- Party panel (Narrator only): a read-only grid. The shared party tracks are gone.

## Choices made while building

- A Group Event takes in everyone on the sheet's party list, present or not.
- A shared roll and "each their own" use the same card: with one roll, everyone presses on that card; with their own rolls, each presses only on their own card.
- Meeting an NPC on a Group Event's 2nd degree is added to Contacts by hand.
- On the table, a player takes a scene for the sheet they have open; the Narrator can take for any character on the table.
- The number can still be stepped up or down by hand (Narrator calls, corrections). Only the Gain button and scenes count as the rest's gain.

## Check by hand

- [ ] Worldbuilding, Loyalty: roll each kind; a Group Event shows who you meet and a consequence. Open the tables below: plain lines, no `{...}`.
- [ ] Play, Bio and Loyalty tabs on both apps; Bio shows no Party or Contacts. An edit on one app shows on the other.
- [ ] Loyalty tab: add a party member and a faction. Gain +1 greys to "Gained"; a Long Rest brings it back.
- [ ] Play or the Loyalty tab: Got Your Back for 2 posts a line and takes 2 off that row only. Rally takes 1.
- [ ] Two screens in a room: roll a Scene from the Loyalty tab on one, press "take it" for each name on its own screen. A second press is refused.
- [ ] Phone: the Rally line and the scene card reach the table.
- [ ] Party panel as Narrator: the grid shows the characters' numbers. A player does not see it.
- [ ] Paper sheet, optional Loyalty page: party boxes and contacts with bands.
