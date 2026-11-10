# One sheet, stage 0: audit and scaffolding (2026-11-09)

Nothing a user can see changed. New files: `scripts/check20/sheet/fields.js` (the field register), `scripts/check20/sheet/host.js` (the host contract), `gaslight/tests/sheet-fields.test.mjs` (structure checks that fail, coverage gaps that print), this note.

The direction: the table's section modules become the one sheet, moved one per stage into shared code and mounted by both apps. The Companion keeps its own navigation and a touch layout, and is the master for content: what it has and the table lacks is ported into the shared section before the swap. Paper (charsheet.html) is being rebuilt elsewhere; it was not read for this note, so the Paper column below is what it should carry, not what it has.

## 1. Gap report

How to read the tables. VTT and Companion say `present` when the register's evidence pattern is found in that surface's source, `**missing**` when the surface should carry the field and no evidence is found, `n/a` when it should not. The evidence is a regex search, so `present` means "something for this is in the code", not "it works the same". The last column records differences I read in the code. The counts and the gap list are produced by the test on every run (`node tests/sheet-fields.test.mjs`) and the tables below were generated from the same register.

Fields in the register: play 31, features 10, inventory 7, spells 3, progression 5, bio 14, rules 3, room 7 (80 in all).

Gaps today, table (8): Press On Description, Long Rest Description, Other Gains, Move Bonus (an item's own move bonus), Custom Gains, Accent Colour 1 and 2 (the other agent is adding these to Bio), Loyalty & NPCs.
Gaps today, Companion (6): Movement, Low Light (the shared functions exist in check20/character.js and the Companion has the Move Mod and Low Light Mod inputs, but never shows the worked-out ft), Heal, Condition Duration (the Companion has no per-condition rounds), Wealth (held in state, no field), Species Lore.

Things the register records that the table's own parity note (sheet-parity.md) did not: the Companion has no Heal button (only Take Damage); the table has no way to add an "Other Gain" at all (progression.otherGains exists in its model and is never read by a section); Press On and Long Rest description text is edited only on the phone.

#### Play

| Field | Path | VTT | Companion | Paper (should carry) | Different behaviour |
|---|---|---|---|---|---|
| Checks | checks | present | present | yes |  |
| Initiative | checks | present | present | rolled, not recorded | table: sheet button; Companion: topbar button |
| Move Mod | moveMod | present | present | yes |  |
| Low Light Mod | lowlightMod | present | present | yes |  |
| Movement | moveMod | present | **missing** | yes |  |
| Low Light | lowlightMod | present | **missing** | yes |  |
| Wounds | res.hp.current | present | present | yes |  |
| Wound Bonus | res.hp.bonus | present | present | yes |  |
| Wounds Maximum | res.hp.max | present | present | yes |  |
| Take Damage | res.hp.current | present | present | done by hand |  |
| Heal | res.hp.current | present | **missing** | done by hand |  |
| Armor | res.armor.current | present | present | yes |  |
| Armor Maximum | res.armor.max | present | present | yes | table: an editable tile; Companion: set by gear |
| Mana | res.mana.current | present | present | yes | Companion keeps Mana and the class resource under Features > Resources; table has them in Health |
| Mana Maximum | res.mana.max | present | present | yes | Companion keeps Mana and the class resource under Features > Resources; table has them in Health |
| Mana Override | res.mana.flat | present | present | yes |  |
| Recover Mana | res.mana.current | present | present | done by hand |  |
| Class Resource | res.classRes.current | present | present | yes | Companion: Features > Resources, table: Health tiles |
| Class Resource Maximum | res.classRes.max | present | present | yes |  |
| Class Resource Name | res.classRes.label | present | present | yes |  |
| Conditions | conditions | present | present | yes | table: picker with durations; Companion: tap list |
| Condition Duration | condRounds | present | **missing** | yes |  |
| Press On | recovery.pressOnUsed | present | present | yes |  |
| Press On Uses | recovery.poUses | present | present | yes |  |
| Press On Class Resource | recovery.poResource | present | present | yes |  |
| Press On Mana | recovery.poMana | present | present | yes |  |
| Press On Armor | recovery.poArmor | present | present | yes |  |
| Press On Healing | recovery.poHeal | present | present | yes |  |
| Press On Description | recovery.poDesc | **missing** | present | yes |  |
| Long Rest | recovery.longRestUsed | present | present | yes | table: Recovery block; Companion: checkbox plus Use button |
| Long Rest Description | recovery.lrDesc | **missing** | present | yes |  |

#### Features

| Field | Path | VTT | Companion | Paper (should carry) | Different behaviour |
|---|---|---|---|---|---|
| Class | classKey | present | present | yes | table: Identity picker drill-down; Companion: three selects under Class & Path |
| Path | pathName | present | present | yes | table: Identity picker; Companion: select |
| Talent | talentName | present | present | yes | table: Identity picker; Companion: select |
| Species Features | speciesFeature | present | present | yes | table reads the species entry; Companion reads the copy stored on the character |
| Class Features | classKey | present | present | yes |  |
| Path Features | pathName | present | present | yes | grouping of upgrade families is separate code in each app |
| Talent Features | talentName | present | present | yes | grouping of upgrade families is separate code in each app |
| Feature Edits | featureOverrides | present | present | printed as written |  |
| Resources | res.custom | present | present | yes |  |
| Other Gains | progression.otherGains | **missing** | present | yes | Companion shows it in Features and in Progression (same list) |

#### Inventory

| Field | Path | VTT | Companion | Paper (should carry) | Different behaviour |
|---|---|---|---|---|---|
| Equipped | equipment | present | present | yes | Companion also has a Hands control |
| Pack | equipment | present | present | yes |  |
| Quantity | equipment | present | present | yes |  |
| Move Bonus | equipment | **missing** | present | yes |  |
| Favourite Items | equipment | present | present | printed as written |  |
| Item Source | equipment | present | present | yes |  |
| Give | equipment | present | present | apps only |  |

#### Spells

| Field | Path | VTT | Companion | Paper (should carry) | Different behaviour |
|---|---|---|---|---|---|
| Spells | classKey | present | present | yes | Companion: a Features sub-tab; table: own section |
| Favourite Spells | favoriteSpells | present | present | yes |  |
| Spellcasting Check | classKey | present | present | yes |  |

#### Progression

| Field | Path | VTT | Companion | Paper (should carry) | Different behaviour |
|---|---|---|---|---|---|
| Experience | progression.xp | present | present | yes |  |
| Path | progression.pathChecked | present | present | yes |  |
| Talent | progression.talentChecked | present | present | yes |  |
| Step Gains | progression.gains | present | present | yes |  |
| Custom Gains | progression.otherGains | **missing** | present | yes | Companion shows it in Features and in Progression (same list) |

#### Bio

| Field | Path | VTT | Companion | Paper (should carry) | Different behaviour |
|---|---|---|---|---|---|
| Name | name | present | present | yes | table edits Name in Play (Character block); Companion in Bio |
| Species | species | present | present | yes | table: Features > Identity picker; Companion: Bio picker and Species view |
| Size | size | present | present | yes |  |
| Age | age | present | present | yes |  |
| Diet | diet | present | present | yes |  |
| Language | language | present | present | yes |  |
| Motivation | motivation | present | present | yes |  |
| Trinket | trinket | present | present | yes |  |
| Wealth | wealth | present | **missing** | yes |  |
| Notes | notes | present | present | yes | table: Bio block; Companion: own heading |
| Species Lore | species | present | **missing** | yes |  |
| Accent Colour 1 | theme.a1 | **missing** | present | yes |  |
| Accent Colour 2 | theme.a2 | **missing** | present | yes |  |
| Token Colour | color | present | table only | no | table only (map token) |

#### Rules

| Field | Path | VTT | Companion | Paper (should carry) | Different behaviour |
|---|---|---|---|---|---|
| Conditions Reference | (data/conditions.json) | present | present | yes |  |
| Damage Tables | (data/damage.json) | present | present | yes |  |
| Actions | (the glossary and rules text) | present | present | yes |  |

#### Room

| Field | Path | VTT | Companion | Paper (should carry) | Different behaviour |
|---|---|---|---|---|---|
| Chat | chat | present | present | apps only |  |
| Journal | (the room's journal documents) | present | present | apps only |  |
| Party | (the room's player list) | present | present | apps only |  |
| Cast | (the room's cast documents) | present | present | apps only |  |
| Handouts | (the room's handout documents) | present | present | apps only |  |
| Party Inventory | (the room's party inventory documents) | present | present | apps only |  |
| Loyalty & NPCs | npcs | **missing** | present | apps only |  |

## 2. The import audit and the host contract

What each table sheet module reaches for outside itself. "Shared" means the import already points at scripts/check20/.

| Module | State / data | Save and changed | Rolling and chat | Toasts, DOM | Room and loot | Map or token |
|---|---|---|---|---|---|---|
| sheet.js (708) | `state.chars`, `state.init`, session/player mode | `changed(ch)`: reconcile, renderRail, renderRoster, refreshTokenCard, requestDraw | rollCheck, addMsg, askRoll, renderSpeakers | toast, `$`, esc, safeColor | none | placeOrBring, publishMyToken, renderInit/addCombatant, setNotifyFocus, requestDraw |
| features.js (640) | `get`/`load` of class-new, species; own picker state | injected `onChanged` (initFeatures) | rollCheck, rollDice, postNote, askRoll | `$`, esc, detemplate, safeColor | none | none |
| gear.js (567) | `state.init` (fight on), `session.room`, `window.__arc` (uid, db) | injected `onChanged` | rollCheck, postNote, addMsg, askRoll | esc, toast, bindDragReorder | giveTo, addToPile (loot.js), inTheRoom (sync.js) | none |
| spells.js (431) | `get`/`load` of spells | injected `onChanged` | rollCheck, postNote, askRoll | esc, toast, detemplate | none | none |
| progression.js (218) | features.js lookups (pathEntry, talentEntry) | injected `onChanged` | askStepGain (stepgain.js, builds a modal on document.body) | esc, toast, detemplate, safeColor | none | none |
| bio.js (122) | features.js `speciesEntry` | injected `onChanged` | none | esc | none | none |
| resources.js (128) | character.js only (manaMax, castingSource); shared rules.js | none (pure: callers save) | none | none | none | none |
| conditions.js (224) | `get('conditions')`, order.js durations; a module-local picker `state` | `onChange` argument to wireConditionPicker | none | none | none | none |
| recovery.js (275, Play) | character.js, conditions.js | `changed` argument | postNote | esc, toast | none | none |
| statlists.js (250) | tokenstats.js | callback `after` | rollCheck, askRoll | esc | none | the token stat block: not a character section |
| rowcard.js (67) | none | none | none | esc | none | none (pure HTML strings) |
| reference.js (158, Rules) | glossary, tables.js (uses `state`, chat hook `addPostHook`) | none | rollDamageTable (tables.js) | esc, detemplate | none | none |

Findings. The sections already take the character as an argument and have the change callback injected, so the hard part of a host is small. Four things leak: rolling (askRoll then rollCheck/postNote/rollDice), chat (addMsg/postNote with `now()`), the fight flag (gear.js reads `state.init.list`), and the room (gear.js reads `session.room`, `window.__arc`, calls loot.js). The map and token calls live only in sheet.js's shell and in `changed`; no section touches them. statlists.js is the token/monster stat block and belongs to the token card, not the character sheet. rowcard.js is pure string helpers and can move as is.

### The host contract (scripts/check20/sheet/host.js)

A plain object. `checkHost(host)` throws naming every missing member; `nullHost(ch, over)` is a recording host for tests.

- `getChar()` the character in the one shape; sections edit it in place then call `changed`.
- `changed(ch, what)` it was edited; `what` is an optional hint. The host reconciles derived numbers, saves, redraws.
- `roll(spec, opts)` ask-before-roll tray if the app has one, then roll and post. Spec is rollCheck's; opts is trayModel's.
- `rollDice({label, formula})` a raw formula roll, posted.
- `say(entry)` post a note or system line to chat; the host stamps the time.
- `toast(text)`.
- `data(name)` and `load(...names)` loaded data files.
- `inFight()` an encounter is running (a swap costs an Off-Action).
- `isNarrator()` the Narrator may edit anything.
- `layout` the string `'pointer'` or `'touch'`; spacing and size only, never hides a field.
- `room()` null, or `{ uid, peers: [{ uid, name }] }`.
- `give(item, count, to)` send an item to the party or a player; resolves true if sent.

Not in the host, because the audit shows no section needs them: the map, token, initiative, roster, rail and open-section state, drawing, undo, the player-mode gate.

Also needed but not host calls, so they must be moved or shared first: the DOM helpers (`$`, esc, safeColor, detemplate), `bindDragReorder`, `originColor`, `damageFormulas`, the stepgain modal, and features.js's pure lookups (findEntry, pathEntry, talentEntry, speciesEntry, stepsOf, classFeaturesOf), which progression.js and bio.js import from features.js.

### The Companion adapter

The adapter exists and is already exact (character-shape.test.mjs round-trips it). In shape.js, `canonicalFromPhone(phoneSave, { stepsOf, classFeatures, base })` takes the phone's `{ char, resources, checks: {physical, mental}, activeConditions, equipment, progression, chat }` and gives the one shape; `phoneFromCanonical(canon, { stepsOf })` goes back and returns `{ save, exact }`. active-sheet.js already wraps both:

- `phoneSave()` (line 2399) reads `state` into the phone save.
- `currentCanonical()` (2411) is `C20().canonicalFromPhone(phoneSave(), { stepsOf, classFeatures, base: _canonBase })`.
- `applyCanonical(canon)` (2416) is `phoneFromCanonical` then `applySave(save)` (3539), then `_canonBase = toCanonical(canon)` and `_stepsExact = exact`.
- `saveState()` (2551) writes `currentCanonical()` with `savedAt` to localStorage and schedules room and cloud sync.

So a Companion host is: `getChar()` returns a canonical character built once per mount or render by `currentCanonical()` and held by the host (it must be held: `canonicalFromPhone` returns a new object each call, and the table's sections mutate in place); `changed(ch)` calls `applyCanonical(ch)` then `saveState()` then the host's re-render. That reuses code that exists today; no new adapter is needed.

What covers: everything in the shape's header comment, the phone's Press On names (poUsesMax to poUses, poHealing to poHeal, and the rest), Mana (`MN` to `mana`), moveMod and lowlightMod, step maps (the phone's own index to 'Entry:i'), the equipment item shape, and anything else on `char` rides along untouched (theme, colour, Mana override, durations).

Three cautions found by reading the code, not covered by the round-trip test:
1. `applySave` merges with `Object.assign`; a key removed from the canonical character (for example a cleared `theme`) is not removed from `state.char`. A shared section that deletes a key would see it come back. Needs `applySave` to replace rather than merge, or sections to blank, not delete.
2. The step conversion needs class data (`_stepsExact`). Until it loads, `getChar()` has step maps that `onClassDataForShape` fixes later; a host must wait for class data before mounting Progression.
3. Derived-number upkeep is duplicated: the table's `changed()` calls `reconcile(ch)` (gaslight/scripts/character.js:97, with recalcEquipment at 240) while the Companion calls its own `recalcArmorBonuses()` (active-sheet.js:242). Whether they compute the same armour maximum and bulk results was not compared; the Inventory stage must do that before the swap.

Nothing on the Companion's `state` has no home in the shape, with these notes: `state.chat` rides at the top level of the save (PHONE_TOP) and is kept by the shape; `state.char.level` is kept and hidden; `state.char.featTab` is a UI choice that lives on `char` (it rides in the shape today, and should be moved to local storage rather than carried in the character); `castingCheck` is read from `char` if set and otherwise derived (also rides along); `state.hands`/`char.hands` is deleted on load and the Hands control now comes from inventory.js (`setHands`, `handsAvailable`). Per-device UI state (open drawers, spell filters, search text, the add-equipment drawer, current panel) is not character data and has no home by design. `rollLog` is in PHONE_TOP but the Companion's `phoneSave` does not write it; not checked further.

## 3. Per-section plan

Recommended order: Inventory, Bio, Play, Features, Spells, Progression, Rules (the brief's order, kept). One prerequisite crosses it: spells.js imports resources.js (Recover Mana) and Play owns that model, so resources.js's pure functions move with the first stage that needs them (Play), and Spells comes after Play and Features for that reason. Stage 1, before Inventory: extract the pure lookups and DOM helpers listed above, and the Companion host plus a mount point (a module script that exposes the shared sections; bridge.js and service-worker PRECACHE need edits then, with a cache bump past arc20-v50).

Companion line numbers are from the current file and will drift.

### Inventory (first)
- Moves: gear.js (567), rowcard.js (67), with `inventory.js` already shared.
- Table-specific: `state.init` for the fight flag (host.inFight), `session.room` and `window.__arc` (host.room), loot.js giveTo/addToPile (host.give), bindDragReorder (shared helper), askRoll/rollCheck/postNote for weapon attacks (host.roll, host.say), toast.
- Companion replaced: renderEquipment (2229), renderInventory (2249), bindAddEquipDrawer (4237) with its drawer HTML (about 740-870), the give picker (give-qty, about 875), the weapon editor modal (wm-*, about 917-962); panel HTML "Equipped" and "Pack" (336-364); JS around 2060 and 2213 (item detail text); 3150/3178 (receiving items).
- Port first: the Hands control (setHands, handsAvailable are shared, the table's gear.js may already use them: check), the item's Move Bonus and Low Light Bonus fields (gear.js has no evidence for them; recalcEquipment reads `moveMod`/`lowlightMod` on items), the weapon editor (crit, bonus, flavour), the add-equipment drawer's search of weapons and armour (the table has its own "Add gear" browser at gear.js:501, compare), item notes.
- Size: medium to large. The Companion's inventory is the larger surface.
- Main risk: armour and bulk upkeep exists twice (reconcile vs recalcArmorBonuses); equip swaps that cost an Off-Action in a fight; a changed() that redraws the whole list on every keystroke in a phone text field.

### Bio
- Moves: bio.js (122, being extended with the colour picker by another agent) and the species lore block.
- Table-specific: `speciesEntry` from features.js (needs the shared lookup first); nothing else.
- Companion replaced: bindBio (4769), the Bio and Notes blocks (393-458), the species picker inside Bio; Loyalty & NPCs (460-490) and renderNpcList (4725) belong to Room, not here.
- Port first: Wealth field (the Companion has the value in `state.char.wealth` and no input), Species Lore (none today), Companion's Species picker and Name edit, and the two accent colours (table side is in progress elsewhere; the Companion's Settings has "Character Colours" at about 987 and applyTheme near 1234, to be unified).
- Size: small. Main risk: Name and Species are edited in different sections today (table: Play and Features Identity); the shared Bio edits them and the table's Identity block must stay in step; the colour picker agent's work lands in the same file.

### Spells
- Moves: spells.js (431).
- Table-specific: askRoll/rollCheck/postNote (host.roll, host.say); resources.js `recoverMana`, `canRecoverMana`, `manaRecovery` (must be shared first; they are pure apart from `character.js` imports that already point at check20); `manaPlan` and `partsLine` already shared; originColor; damageFormulas.
- Companion replaced: renderSpellsPanel (723), renderSpellCard (679), renderSpellFilters (658), bindSpellsPanel (758), loadSpells (640), HTML 366-391 (the Spells block inside Features); the Companion's own cast tray renderTray (846) must route through host.roll.
- Port first: filter and search behaviour (spell-search, filters) if the table lacks it (spells.js has tabs and a browser: compare before porting); nothing else known.
- Size: medium. Main risk: the cast flow (Mana cost, tray, casting check choice, Recover Mana) is the most rule-heavy interaction; the two apps' trays differ (rolltray.js vs renderTray).

### Progression
- Moves: progression.js (218) and stepgain.js (134).
- Table-specific: stepgain.js builds its own modal on document.body (needs a shared DOM helper or a `host.pick` later; works in both apps if it only needs document); `pathEntry`/`talentEntry` (shared lookups first); character.js step helpers (stepKey, grantOpeningSteps, checkPointsTotal), already largely shared.
- Companion replaced: renderProgression (1779), renderProgStep (1879), renderStepCard (1732, shared with Features), renderOtherGains (2012), bindXpControls (4907), updateXpDisplay (194), applyClassResGrants (347); HTML 516-572.
- Port first: Custom Gains and Other Gains lists (the table has none; they are the same list, `progression.otherGains`).
- Size: medium. Main risk: step indexes. The phone counts only the steps it sells, the shape counts all; the adapter converts, but only once class data has loaded and for three entries needs their steps.

### Features
- Moves: features.js (640), resources.js (128, custom resources UI in sheet.js 300-380).
- Table-specific: the picker drill-down state is module-level (`picker`, `speciesCrumb`) and is reset by `resetFeaturePicker`; exports used by other modules (pathEntry, speciesEntry, stepsOf); askRoll/rollCheck/rollDice/postNote (host); detemplate.
- Companion replaced: renderSpeciesView (1583), renderClassView (1607), renderStepCard (1732), renderCustomResEditorList (5215), renderCustomResPills (5234), renderOtherGains (2012); HTML 243-335 (sub-tabs, Resources, Class & Path, Other Gains); the class/path/talent selects.
- Port first: Other Gains, the custom resources editor (the table's is in the Health drawer in sheet.js), per-feature edit UI for the fields the Companion has (check against FEATURE_FIELDS).
- Size: large. Main risk: the table picks species, class, path and talent through a drill-down, the Companion through three selects, and upgrade-family grouping is separate code in each app (sheet-parity.md); unifying both changes how a player creates a character.

### Play
- Moves: the checks, health and conditions blocks of sheet.js (identityBlock excluded), modifierDrawer, recovery.js (275), conditions.js (224), resources.js (shared with Features), spells.js recoverButton.
- Table-specific: sheet.js `changed` (reconcile, rail, roster, token card, redraw: all host), `notes` Map for token notes, the Character block (token colour, Place token, Initiative button): those stay in the table's shell as app extras around the shared Play, they are not sheet data.
- Companion replaced: renderQuickChecks (3996), renderConditions (3964), bindRecovery (3730), bindResources (3913), bindTakeDamage (5308), calcDerived, renderTray (846); HTML 65-241 (Checks, Health, Recovery, Conditions). The Companion keeps Mana and the class resource pills under Features > Resources today; the target map puts them in Play > Health.
- Port first: nothing on the Companion side is missing from the table except the Press On / Long Rest description editors (the table lacks them). The reverse is larger: the table's modifier drawer (Mana override, class resource name) and ft readouts must reach the phone (Movement, Low Light), plus Heal and condition durations.
- Size: large. Main risk: rolling. Every check goes through ask-before-roll, advantage from conditions, armour bonus, the 15 cap; the Companion has its own tray and chat card builder. host.roll must preserve both exactly. Second risk: Play is the screen used mid-combat, so the touch layout needs real testing on a phone.

### Rules
- Moves: reference.js (158), plus tables.js, glossary.js, rulesref.js, rulespane.js as needed.
- Table-specific: tables.js uses `state` and `addPostHook` into chat; rollDamageTable posts to the table.
- Companion replaced: renderRefTables (1107), renderRefConditions (1139), renderRefActions (1153), renderRefPanel (1169); HTML 492-514.
- Port first: none known; the two already show the same three things.
- Size: small, but see 4.
- Main risk: low.

## 4. Where "the VTT module becomes the shared section" is a bad idea

1. Room (Chat, Journal, Party, Cast, Handouts, Party Inventory, Loyalty & NPCs) is not made of table sheet modules: chat.js, journal.js, roster.js, partypanel.js, loot.js are table-wide panels bound to table state and Firestore listeners, and the Companion's versions (renderChat 2323, renderSharedChat 2654, renderPlayerParty 3271, and so on) are separate. Alternative: leave each app's Room alone; share only the data cards (cards.js is already shared) and Loyalty & NPCs, which is a small list with no VTT equivalent.
2. Rules: tables.js is wired to the table's chat and state, and the content is reference data. Alternative: share a pure model (damage tables, condition grouping, glossary entries) and let each app render it; do this last or not at all, since the two already agree.
3. Play's Character block (Place token, token colour, Initiative) and sheet.js's `changed` fan-out are map concerns. Alternative: the shared Play mounts inside a table shell that adds them; they are not fields.
4. Features' picker: the table's drill-down is modal-less and tied to a 340 px rail; on a phone, three selects are closer to what players use. Alternative: share the pure option model (optionGrid's data, applySpecies, the lookups) and keep the picker UI per app, or build one touch-friendly picker and drop the selects. Needs a decision before the Features stage.
5. Whole-panel redraw on every `changed()`: the table's sections rebuild the panel and rely on the rail keeping scroll. On a phone that drops keyboard focus mid-typing. Alternative: the shared sections must update in place for text fields, or the host debounces `changed` for text inputs and does not redraw for them (the `what` hint exists for this).
6. Classic script versus modules: active-sheet.js cannot import. Each stage needs a bridge (bridge.js is the only seam, and the service worker precache list and cache version) so the shared sections arrive as `window.Check20` members or a second `window.Check20Sheet`. Not a reason against, but it makes every stage touch bridge.js and service-worker.js, which this stage was told not to.
7. Inventory is the section where "port from the Companion first" is largest (weapon editor, drawer, hands, item bonuses), so the Companion's is closer to the target than the table's gear.js. It is still the right first stage because the data (inventory.js) is already shared, but the shared section will look more like the Companion's content in the table's code than the reverse.

## What could not be determined

Paper's present state (not read). Whether Companion Spells filters exceed the table's (not compared in detail). Whether reconcile and recalcArmorBonuses agree (not compared). Evidence patterns are regex presence, not behaviour: a `present` can still behave differently.
