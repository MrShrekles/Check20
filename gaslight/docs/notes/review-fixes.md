# Review fixes: notes for the README

Seventeen findings from a cross-reference review of the table, the phone, the
narrator page and the shared rules. What each fix did, the calls I made where
the brief left room, and what to check by hand.

Everything here is **written, parsed and linked, not observed.** No browser was
opened. `npm run verify` passes: 13 files, review-fixes.test.mjs 54 (new),
logic 4202, parity 79, rules-core 103, tokens 106, character-shape 92,
layers-images 133. The classic scripts (active-sheet.js, narrator.js,
chat-cards.js) pass `node --check` as `.cjs` copies.

## What a player may read

**1. A hidden combatant's turn** (`initiative.js`). Next posted a turn card
naming whoever was up, even when their token was on a hidden or narrator-only
layer. It now posts `???` with a plain grey dot, since the token's colour
would point at it. The narrator's toast still names it: the toast is local.
Rolling a selection into the order leaves hidden tokens off the `Initiative:`
line, and leaves the line out entirely if every one was hidden. The toast's
count is the real count.

**2. No wound numbers for anything but a character** (`encounter.js`,
`active-sheet.js`). `toEncounter()` sends `hp`/`maxHp` for a `player` only;
every other type sends `defeated` and nothing else. maxHp is PL², so the
number alone gave the PL away. On the phone, a non-player card shows no bar
and no Healthy/Wounded word, only **Down** once it is down. The one test in
`logic.test.mjs` that pinned a monster's `hp` now pins its absence.

**3. Hidden layers stay off the board document** (`tokennote.js`, `sync.js`).
`shareableItems(items, layers, inOrder)` leaves out anything on a layer that is
switched off, marked narrator-only, or missing. Maps are image items since
G1.4, so a map on such a layer stays off too. Two exceptions:

- A token a player has claimed always goes. Without it the player's browser
  decides the narrator has never heard of them and republishes it.
- A hidden **token** that is in the turn order goes as a bare marker
  `{ id, kind, layerId, charId?, foe? }`. A player's screen works the order out
  from the tokens: which foes act as one group, and which are `???`. With the
  token gone, the grouping came out different there, the turn index pointed
  at somebody else, and the hidden one showed its name. `isEnemy()` in
  initiative.js reads `foe` for this.

**Not done, needs a ruling:** a VISIBLE token still carries `hpMax`, `taken`
and its stat block in the board document. The hover plate, the order and a
player's own minions read those, so stripping them means deciding which of
those a player's browser is allowed to compute.

**4. A handout comes back with its entry** (`journal.js`, `chatsync.js`).
Setting a journal entry back to Narrator, or deleting it, now sets
`revealed: false` on `handouts/journal-{id}` through a new
`withdrawHandout(id)`. The document stays, as narrator.html's own Hide does.
An entry that was never handed out has no document; that `not-found` is not
logged.

## Room sync

**5. A narrator delete reaches the room** (`chat.js`, `chatsync.js`). Deleting
a line with a `rid` marks `chat/{rid}` `removed: true`, narrator.html's
convention, through `removeRoomMessage()`. If that fails, a toast says the
room still has it. In `apply()`, a message already on screen that becomes
`removed` leaves the log. That is the only change apply() now takes besides
reactions and votes.

**6. Who owns the encounter** (`sync.js`, `narrator.js`). Gaslight writes
`encounterOwner: 'gaslight'` and `encounterAt: Date.now()` with every change to
the order. narrator.html's `syncEncounter()` skips its write while the owner is
Gaslight, the mark is under **15 minutes** old, and the room's order is not
empty. *Decision:* a time window, not a handshake. It is the simplest rule
that stops two tools overwriting each other every change, and it lets go by
itself when the table is closed mid-fight or its order is cleared.
`encounterAt` is a plain number because `clean()` would flatten a server
timestamp, and a few seconds of clock skew does not matter at 15 minutes.
narrator.html also stops sending `pl`: nothing reads it, it gives a monster's
strength away, and it could be `undefined`, which Firestore refuses.

**7. The Cast reads every scene** (`main.js`). `castOf(theParty(),
itemsEverywhere(state))`, the G2.3 helper in order.js. A hurt minion on
another page used to report itself whole.

**8. A lone foe is not lit with the opposition** (`active-sheet.js`). The
phone's `isActiveCard` for an enemy group tests `c.type === 'enemy' || !c.type`,
the test `groupedTurnOrder()` builds the group with. `.enc-turn-bar--foe`
exists in active-sheet.css (line ~6016, beside `--enemy`), so nothing needed
restoring.

**9. Take Damage posts once** (`active-sheet.js`). The room join wraps
`state.chat.unshift` to broadcast, so the explicit `broadcastChatEntry` after
it posted the card twice. Removed.

**10. End My Turn into an NPC group** (`active-sheet.js`) posts `NPC Turn`
rather than `name: undefined`.

## Rules, one implementation (`scripts/check20/rules.js`)

**11. `pressOnGains({ healRoll, survival, repairRoll, crafting })`** returns
`{ heal, repair }`. Heal is the roll + Survival total, at least 0. Repair is
the roll + Crafting total, at least 1. A part with no roll gives 0. Callers
pass check **totals**: Gaslight's `checkTotal`, the phone's `checkTotalOf`,
both with grants and the 15 cap. The phone used to heal with no Survival and
repair with the raw Crafting mod.

**12. `conditionsCleared(names, tier, durationOf)`**, with the table moved from
recovery.js as `CONDITION_CLEARED_BY` and `conditionClearedBy()`. Gaslight's
rule, read off data/conditions.json, is the one both apps use now. The phone's
Long Rest clears only what a rest ends, and lists what is still carried.
*Decisions:*
- The phone's **Press On** also clears the short (`press`) conditions now, as
  Gaslight's always has. Same table, same tiers.
- **Both** apps' Long Rest take Injured off. Wounds are full, and healing ends
  Injured. The phone used to do this by wiping everything. Gaslight never did:
  Injured is `never` in the table, so a fully rested character stayed Injured.

**13. `recoverManaTo(cur, max, roll)`** returns `{ current, gained, full }`. It
floors at 0 and caps at max, and a negative roll recovers nothing. Gaslight's
`manaRecovery()` and the phone's `recoverMN()` both use it. The phone could
drain Mana on a negative roll before. `canRecoverMana(ch)` is now
`castingSource(ch).how !== 'default'`: offered when the class text names a
casting check, or one was set by hand. That covers the "ORed with a manual
castingCheck" case, since a hand-set check is `how: 'override'`. Spirit Mana
alone no longer offers it. The parity test's three `canRecoverMana`
assertions were rewritten for this rule.

**14. Narrator checks** (`narrator.js`). The five hand-rolled d20s go through
`C20check(mod)`, which is `window.Check20.checkRoll(mod, 'flat')`. Those are
NPC gear, cast items, monster attacks, monster spells, and the monster
Physical button. Each card stores `kept` and `crit`. narrator.html loads
`check20/bridge.js` (line 33). Initiative rolls (d20 + d6, and the plain d20
for a player added by hand) are left alone: they are not checks.
*After merging G0.6:* G0.6's `Check20.rollMessage` replaced my change on the
monster Physical button, and I kept theirs there. The four weapon-attack
builders G0.6 did not touch still use `C20check`. G0.6 also moved the phone's
Recover Mana into the roll tray, so `recoverManaTo` now runs inside the
tray's callback.

**15. `groupedOrder(encounter)` and `woundsFromPL(pl)`** live in rules.js.
encounter.js re-exports `groupedOrder`, so its importers did not change.
chat-cards.js's `groupedTurnOrder` hands over to `window.Check20.groupedOrder`
when it is there. Its own body is kept as the fallback, and a test holds the
fallback equal to the shared one, group names included. The shared version
gives groups their `name` ('Enemy Turn', 'NPC Turn') as the companion's
always did. `party.js` `minionWounds` is `woundsFromPL`. narrator.js
`monsterHp` calls it too, which changes one edge: a PL 0 monster now has 1
wound, not 0.

## Style

**16.** `.prog-badge--gain` uses `--gold-mid` for its border and text.
`moderation.html` loads `../styles/tokens.css`. `moderation.css` reads
`--surface-2`, `--surface-3`, `--surface`, `--text-muted` and `--gold-mid`,
per G0.5's map. No file was added to the companion, so the service worker
cache stays at v44.

**17.** CRLF line endings, as their own commit. The files were
`gaslight/scripts/dice.js`, `encounter.js`, `tests/rules-core.test.mjs`,
everything in `scripts/check20/` (including G0.3's `shape.js`), and the mixed
`gaslight/styles/stage.css`.

## Check by hand

- [ ] Put a monster on a narrator-only layer, roll it into the order, press
      Next until it is up. The table log, a phone and a Gaslight player all
      say `???`. The `Initiative:` line does not name it.
- [ ] On a phone in that fight: monsters show no bar and no
      Healthy/Wounded, and show **Down** once killed. Your own wounds still
      show numbers.
- [ ] With the opposition grouped and one foe hidden, a Gaslight player's
      order has the same number of turns as the narrator's, and Next lands
      on the same entry on both.
- [ ] Hide the Map layer, or draw on a narrator layer. A player's board loses
      the map or drawing, and the browser console's board document has no
      such items. A player's own token on a hidden layer is still theirs.
- [ ] Hand out a journal entry, then set it back to Narrator. It leaves the
      phone's Handouts list. Do the same with Delete.
- [ ] Delete a room message on the table. It goes from the phones and from
      narrator.html. Delete one on narrator.html: it goes from the table.
- [ ] Open narrator.html and Gaslight on the same room and run a fight in
      Gaslight. narrator.html's tracker no longer overwrites the phones'
      order. Clear Gaslight's order; narrator.html can write again.
- [ ] A minion hurt on scene B, viewed from scene A, shows its real wounds in
      the phone's Cast.
- [ ] Phone: a lone foe's turn does not light up the grouped enemies. Ending
      your turn into the NPC group posts "NPC Turn".
- [ ] Phone: Take Damage in a room posts one card, not two.
- [ ] Phone: Press On heals by the roll + Survival and repairs by the roll +
      Crafting total. A Long Rest leaves Broken and clears Concussion and
      Injured.
- [ ] Table: Recover Mana appears for a class whose text names a
      Spellcasting check, and for one set by hand under the Health cog. It
      does not appear for a non-caster with Spirit Mana.
- [ ] narrator.html: a monster attack card shows its d20 the way a player's
      does, and a natural 20 or 1 is marked.
- [ ] moderation.html in light and dark: panels, muted text and the warn
      button read as before. Goldenrod, not the darker table gold.
