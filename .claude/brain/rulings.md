# Rulings on record

What the user has ruled, one line each, with where the rule lives in code. Read this before asking the user a rules question or writing a rule: it may already be settled and built. The user makes rulings; a session only records them here. Open choices are in ROADMAP.md section 2.

## Characters
- A class path's steps come in the order they are listed; that order is chosen on purpose (2026-12-01). The only rule is that a numbered feature never comes before a lower one (no II before its I). The `step` numbers follow the list, so the character creator, which sorts by number, shows the same order. `data/class-new.json`, checked by `tools/audit/data.py`.
- Steps: every step costs 20 XP. The opening step (step 0) is free. Bannerlord, Boneclad and Demonologist have two step-0 features and get both at creation. `isFreeStep`, `isFreeKey`, `noteFreeSteps` in `scripts/check20/rules.js`.
- Each bought step grants one of: +1 to a check (max 15), +1 Mana, +1 Class Resource. `scripts/check20/rules.js`, `steps.js`.
- Mana: every 2 Spirit gives +1 max Mana; class Mana adds to it. `scripts/check20/character.js` (`manaMax`), `detect.js`.
- Merchant: 3 Merchant Tokens as the class resource, not a Mana pool. Regain 1 on a Long Rest. "Restore +3 Mana" is one thing a token buys. `chooseClass` in `scripts/check20/identity.js` sets the Long Rest amount.
- Rest: what a Press On and a Long Rest give each resource is written on the sheet (a number, "full", or nothing), because class options change it. `regained` in `scripts/check20/recovery.js`.
- Long Rest clears Injured. Press On is twice a day.
- Sight: 30 ft plus 5 ft per 2 Observation (low light). Movement: 30 ft plus 5 ft per 2 Agility.
- Stance: a Half-Action, one at a time (cap on the character, default 1), ends at the start of your next turn.
- Over-cap actions (weapon swap, extra stance) are counted and announced, never refused.
- Claimbreaker's Hardlight Platform carries the user and one other creature of Medium size or smaller (2026-12-15).
- Minotaur's Maze Guardian: a creature that walks through an illusory wall is Slowed and Confused until the end of its next turn (2026-12-15).

## Rolls and combat
- Tossing a non-Hefty item to a creature within Short range is an Off-Action; throwing one to hit a creature is an attack (2026-12-01). Glossary "Toss an Item".
- Advantage: roll d20+4 and d20, keep the higher. Disadvantage: d20-4 and d20, keep the lower. Three ways to roll and no more: flat, Advantage, Disadvantage. `scripts/check20/dice.js`.
- Never "Fumble": a 1 is a Critical Failure, tagged Fail+. Code calls it `critfail`.
- Provoke is an Off-Action. Triggers: a creature misses an attack against you, or willingly moves out of your melee range without Disengaging. `scripts/check20/cards.js` (missed attack), `gaslight/scripts/provoke.js` (movement).
- Drinking a potion yourself is a Half-Action. Giving one to another creature is an Action.
- Demoralize is an Off-Action (ruled 2026-11-21; it was an Action) (contested Influence or Intellect; target at half health or less, or PL 6 or lower; Fear on a success). Spec S6 builds the action lists.
- Unarmed Strike is an Action or an Off-Action, never a Half-Action (2026-11-21).
- The glossary lists every action the other lists have: Stealth, Disarm, Pick up an Item, Use an Object, Provoke, Switch Weapons (2026-11-21).
- Reach is a range, not a weapon property. There is no Tech property: Tech is an origin.
- A PL 0 monster has 1 wound. A monster's Physical and Mental checks always sum to its PL.
- Skeleton and Ice Elemental are PL 6 with checks 3 and 3 (2026-12-01: "balance them even"; the user may retune them). `data/monsterbook.json`, tested in `rulings.test.mjs`.
- Trade between players is Give. There is no separate trade.
- Prone: ranged attacks against a prone creature have Disadvantage, melee attacks against it have Advantage; standing costs 15 ft (2026-11-21). `data/conditions.json`, `data/glossary.json`.
- Finisher: only on a creature that is Locked Out, Pinned and Constrained, or has given up (2026-11-21). `data/glossary.json`, Rules panel in `scripts/chat-cards.js`.

## The map
- Moods per scene (2026-12-16): a scene keeps its own mood, applied when the table switches to it; the table mood is the default.
- Alt held while dragging removes, the way a plain drag adds (2026-12-16, a trial).
- Every window resizes from its edge, docked ones along their free edge; the token pop-up stays sized to its content (2026-12-16).
- Non-player tokens that have sheets show in an NPCs group on the Narrator sheet's Party tab (2026-12-16).
- Kept as built (2026-12-01): a Narrator's undo replays their own drag even over a player's later move; Align to grid works on a locked map layer; the website's Narrator page stays off the encounter for 15 minutes after the table's last change.
- Diagonals: 5 ft, then 10 ft, alternating (default). A scene may choose 5 ft each or true distance. `cellsAcross` in `gaslight/scripts/ranges.js`; the scene keeps it in `scale.diag`.
- In the dark a token sees to its low-light distance and no further; the outer half of that is dim. A lamp or torch lights 30 ft. No fuel, no carried light. `gaslight/scripts/sight.js`, `lighting.js`.
- Token health: players see the health of other players' tokens and friendly minions, and conditions on every token. Enemy health stays out of the player's browser unless the Narrator ticks "Show health to players" on that token. `scripts/check20/tokenhealth.js`.
- Token art lives in token settings; an image gallery shows every stored file with its size and can delete unused ones. Not built: spec S1.
- The token art controls get room: a bigger popup, or a panel on the right side of the screen, not squeezed into the small token settings popup (2026-11-17).
- A held stance shows on the token on the map, not only on the character chip: a gold diamond top left (mirroring the Armor shield top right) with the first letter in a plain bold face (2026-11-17). `gaslight/scripts/render.js`.
- Website images get web copies made with Pillow; the originals stay tracked and untouched (2026-11-17). Spec S12.
- The Companion mini map is a late-stage idea; where it fits is not decided (2026-11-17).
- Monster damage types are the normal damage types in `data/damage.json`; no monster-only types (2026-11-17).

## The VTT sheet (2026-11-17; design `docs/plans/sheet-window-design.md`, not built: spec S14)
- The sheet is one window, not a rail of icon buttons. The quick bar stays along the bottom and its Sheet button opens the window.
- The sheet's tabs are the Companion's: same names, order and inner tabs. The two apps stay very similar, if not the same.
- Wounds and Armor, then Mana and the class resource, sit at the top of every tab and stay when the window is collapsed.
- While the map is used the sheet fades; it does not hide.
- A player has one sheet window. The Narrator can open as many windows as they need.
- Rolls go to chat. When a click needs the roll tray, the tray opens centred on the sheet, in whichever window the sheet is in.
- The sheet can be popped out into its own browser window for a second screen.

## Journal and chat
- The Narrator sheet (2026-12-01): Encounter lists monsters and stat-block tokens only (minions stay in the Party panel); an event sends text and rolls only. Spec S19.
- Safety signals (2026-12-01, all five recommendations in `docs/plans/safety-signals.md`, spec S20): the X-card shows on every screen in the room and is anonymous (nothing stored names who pressed it); a player can only reply to a Narrator whisper, not start one; a whisper posts no chat line; layout 1 (the X in both top bars, Whisper on the player's Party row). No Firestore rules change. The X button is quiet (muted until hovered) (2026-12-01). A raised hand sits beside it (2026-12-01): a player raises or lowers their own, it names them, the Narrator gets a toast and lowers all hands with one press. `hands` on the room document; rule in `scripts/check20/safety.js`.
- A shared entry's Narrator notes go to players. Each entry also has a hidden box only the Narrator sees (`j.secret`), never sent to the room. `gaslight/scripts/journal.js`, `journalshare.js`.
- Chat: a screen shows the last 200 to 400 messages (300 built). The full log is kept apart and can be downloaded from Settings. `scripts/check20/chatlog.js`, `gaslight/scripts/chatarchive.js`.

## Items and origins
- What each new origin is for (2026-12-01): Void is spell denial, blocking and defense, space and stars, other planes and pocket dimensions. Death is necromancy (raising, draining, rot). Malform is lasting, costly body change with a drawback; Dragon keeps the quick, temporary shifts (wings for a jump, a tail for a swipe). Resurrection that returns someone as themselves is not Death: it stays Divine.
- The five item origins stand (2026-12-01): Somnolent Sconce Arcane, Hearth-Beacon Divine, Elixir of Rebirth Death, Sending Stones Nature, Storm Line Chaos.
- Monsters with `baseType: celestial` stay celestial (2026-12-01): a kind of creature, like the realm, not the Divine origin.
- Summon Dragon's Whisper stays as written 2026-11-28 (2026-12-01).
- Life is gone (2026-12-01): every Life tag became Malform, Death or another origin; undead and vampires are Death, Gloomspawn are Malform, sirens are Nature, plague is Nature. Two origins are written "a, b" (gods already did): Calcium nature, death; Felsmoke dragon, death; Enou pure, chaos; Beinvinger nature, death. Phoenix Elemental, Beggar Death, Son of Fenris Malform, Surgeon's Last Cut Malform, Plague Sigil Nature. Species: Clothari Malform; Shadow elf, Înviere and the strigoi Death; Hollowhost and Nightvein Malform. The Occultist's Life Mage is Death Mage. Monster add-on types were a best guess (Immortal has no origin). Data files; lists in `scripts/origin-colors.js` and `scripts/check20/sheet/origins.js`.
- Every weapon, armor, item and enchanted item has an origin. The standard is Pure. Firearms and machines are Tech. Alchemy is Elemental. No item is Life: healing and flesh are Malform; spirits, bone and Eclipse are Death. Featherwhip is Chaos. Phoenix Feather Amulet is Elemental (a phoenix is an elemental creature).
- Banishment sends a non-native creature home: Vozian to Ordealis, Divine to Celestia, Death to Eclipse.
- Sizes: Medium 5 to 9 ft, Large 10 to 19, Giant 20 to 99, Monolithic 100 to 299, Environmental 300 to 2000 and beyond.
- Bulk limit is 1 + the Strength check, never below 1; bags (Side Pack, Backpack, Hefty Pack, Demi-bag, Void-bag) add to the limit rather than taking bulk off (2026-11-17). Limit built 2026-11-17 (S15 step 1); bags built the same day (S15 step 2, `carryOf()`); lives in `bulkStatus()` in `scripts/check20/character.js`. Bags, ruled 2026-11-28: each bag names its `bagType` in its own data and text ("You can only have 1 Back bag."), only the biggest of each type counts (Side, Back, Magic today; more types can come), carried is enough. The Hefty Pack is not Hefty: it adds 1 to the Hefty limit (`heftyCarry`). `countedBags()` and `bulkStatus()` in `scripts/check20/character.js`.
- NPC gear (2026-12-15): `npc: true` on an entry in `data/weapons.json`, `armor.json` or `items.json`. The Gear page hides it behind a Show NPC button; site search, the sheet's gear picker (unless the search says npc) and loot rolls leave it out; monsters and the Narrator still use it.
- Guns (2026-12-15): no shared Split rule for automatics. Each gun may have one very small feature of its own. Submachine Gun, Run and Gun: "When you attack, move 10 ft." Tommy Gun, Spray and Pray: an Action, a short range cone, 6 Piercing, half as much per Agility success. Assault Rifle, Machine Gun and Gut Shredder are still open.
- Firearms were lowered by one die because exploding dice ran too high (2026-12-15). The user is balancing guns against Hefty weapons: do not raise gun or Hefty dice, or change their prices, without asking.
- Net, Netcaster and Grapple Gun: the target makes an Agility check or is Pinned (2026-12-15).
- Snacks stay at once per hour with no daily limit (2026-12-15).
- An item may have two origins, written "Arcane, Void" (Void-bag). Each one draws its own tag.
- `gear.html` is the one gear page. `weapons.html` and `armor.html` only redirect to it (2026-12-15); nothing should link to them.

## Spells and monsters (2026-12-11, from the Notion fix pages)
- A Whisper always costs 1. When a spell's duration or range field disagrees with its text, the field wins and the text is rewritten; target and area fields follow the text. `data/spells.json`.
- Razor's wind disc (6d6, medium line) is a Shout (6). Light's javelin is its Shout and the 1d6 + Blind is its Surge. Summon Chronoform's PL 14 paradox is a Cataclysm (24). Wild Hunt's Storm bonus needs all 6 beasts on one creature. Fallout is Malform. Verdancy's roots give Pinned. Whiptail deals Slashing.
- A monster's listed attack damage is its full damage: dice only, no check added. Balance outliers are flagged for the user, not retuned.
- Monster feature types are Action, Half Action, Off-Action, Passive, Special. Once per Long Rest or Press On is Special with the timing in the effect; start or end of turn is Passive with the timing in the effect.
- A feature name used on two monsters reads the same on both. Sticky Form, Unending Hunger, Lungless and Undeath read the same everywhere; no glossary entry.
- Case in monster data: origins and environments capitalized (Death, Void), rarity lowercase (common, very rare).
- Vessle is spelled Vessel (group and names). The old main-feature fields stay for now; the feature is copied into the features list and readers show it once.
- New spells for thin origins and the Void monsters go to a review list first, never straight into the data.
- Exception to field wins: a spell effect that lasts (wings for 1 minute, a bell each turn, 24 hours) but has the duration field Instant gets the field set to the text's duration.
- The condition is Exhaustion, never Exhausted. Condition words not in `data/conditions.json` (Grappled, Restrained, Weakened, Dislocated and the like) are swapped for the nearest real condition.
- Child of Vassago's Charge is the Beetle Guardian wording (knock Prone in a line); the old +5 damage rule is gone.
- Monsters have one health pool; the Narrator does not track Armor or Wounds separately for them. A monster heals (2026-12-11). Exception: a monster with an Armor feature (Ironhide, Impenetrable Armor and the like) keeps it, as a flat number with no PL formula, easy to add (2026-12-11).
- Armor is repaired, never healed or regained (2026-12-11).
- Monster design (2026-12-11): avoid auras and passive negative effects the Narrator must remember on other creatures' turns; give actions instead. High PL monsters act several times a turn, so they get more abilities, not heavier damage.
- Monster attack damage uses the same standard values as gear (a monster's crossbow hits like a player's). Not too high or too low by PL alone; size may matter (open, proposal pending).
- Aura Sight has no free tier. Quicken starts at 9 Mana. Rewind repairs Armor and may undo a death only within a turn. Sending works through radios and other communication systems.
- Lungless reads "Immune to the Coughing condition. Does not need to breathe."
- A monster feature with no type: "On hit", "When", "While", "Immune", "Has" and other always-on text is Passive; "As an Action" is Action; reaction wording is Off-Action.
- Sustenance's Whisper feeds a creature within short range (the field wins).
- Swarm (2026-12-11), one wording on every swarm: one token is the whole swarm; it fills a reach range area and can move through other creatures; immune to Prone, Pinned and Constrained; single-target attacks deal half damage to it, area attacks full; below half health its attacks deal half damage.
- Monster natural weapons come by size (2026-12-11): Claw, Bite and Slam (NPC) each have Small, Medium and Large entries in `data/weapons.json`, so size sets the damage, not PL.
- A monster aura or effect on others' turns becomes an action that lasts until the end of the monster's next turn (2026-12-11).
- Undead are immune to Eclipse damage (2026-12-11).
- Spells always need a Spellcasting check when they act on other creatures' magic or devices (2026-12-11).
- Rewind's Shout undoes a death that happened since the start of the target's last turn; cast on your next turn, it simply works (2026-12-11). Wyrmbreath offers every Elemental damage type.
- The 8 draft spells are in `data/spells.json` (2026-12-16): Grave Rot, Last Words, Quicken, Rewind, Wyrmbreath, Hoardsense, Aura Sight, Sending. Quicken's Roar gives up to 2 allies a Half-Action with no payback; its Storm gives 3, then Slowed. Aura Sight traces a caster only at Shout. Spell text says color, never colour.
- Open, its own pass (Notion Check20 Tasks): no regenerating Armor anywhere (it adds to the Armor total or maximum instead); gear-like body parts (horns) stay Armor; thick hide and the like become extra Wounds. Monster defences beyond Immune (a Check20 vocabulary, not 5e's resist and vulnerable) wait on the user's pick.

- Monster attack names may repeat across monsters (2026-11-28): the same name on the same body plan is familiar and quick for a Narrator. Do not rename for variety. The 2026-11-28 rename (N/monsterbase-attacks.md) stays, but is not a pattern to repeat.
- Body parts (2026-12-19): every demon breaks apart when slain into one Demon Part (Narrator picks the part); Zombie and Ghoul into an Undead Part; Skeleton, Vampire, Ghost and Lich keep their own death mechanics. An Imp is a Demon Hand that survived and grew back. Felled Awakened Trees and Treants drop Saplings. Data: `data/monsterbook.json` (Breaks Apart, Felled).
- The Fey has moved on (2026-12-19): the Fey realm is no longer the fey's home but an excavation site for corporations. Leftover fey (pixies, fairies) remain.
- Monster base speed is 30 ft. A monster only has 0 movement if a feature says why (2026-12-22).
- Rarity is for lore. It does not measure strength (2026-12-22).
- Monsters will be sorted by Origin + Role + Biome, each its own field, never a tags list. Role and biome are not assigned yet; do not add them (2026-12-22).
- PL is a dial. A PL 3 or PL 20 Skeleton is the same stat block with the PL changed, not a new entry (2026-12-22).
- Chainbinder summons belong to a player class. Short lore and repeated features are on purpose (2026-12-22).

## Loyalty (2026-11-28; draft docs/plans/loyalty-draft.md, spec S16)
- The Loyalty tab is laid out as the user drew it (2026-12-01): the rules collapsed on top (scene ideas inside, read, never rolled), Party rows of name, - n +, note (added from the room's players by autocomplete, showing character and player), Contacts rows of name, type (NPC, Monster, Business, Faction, Other), - n +, location, origin, note. No Gain, Spend or Scene buttons: a step up is the rest's one gain, and no tick marks it. Rally, Got Your Back and Call in a Favor have no buttons anywhere (2026-12-01): they are actions in the rules, used like any other. `scripts/check20/sheet/sections/loyalty.js`.
- Spending loyalty lowers the same number: a 3-point favor drops a Devoted (+5) contact to Friendly (+2).
- The actions, as written by the user, in `data/glossary.json`: Rally (Half-Action, spend 1, the creature gains an extra Off-Action this round), Got Your Back (Half-Action, spend any amount, the creature adds it to their next check), Call in a Favor (Downtime, spend with an NPC or faction; the Narrator sets the cost by the risk to them).
- Clearing the Air is a scene: each gains 1 loyalty with the other on a success, or loses 1 on a failure.
- A loyalty scene can be one-on-one or a group. The players set the scene and choose who rolls: one roll for both, or each their own.
- The NPC generator's loyalty word is renamed Disposition.
- Party glossary: party loyalty never drops below Neutral.
- Loyalty is per character only. A faction or union is a contact like an NPC (Call in a Favor reaches it); the party panel's shared room tracks are retired (nothing saved in them). A shared party-to-faction number can be added later on top.

- Morale Check is dropped from the glossary and the reference page (2026-11-28). Demoralize stays, as an Off-Action.

## Look and words
- Iron Knuckles come as two weapons (2026-12-16): one hand 1d4, a pair 1d6 ("Iron Knuckles (Pair)"); both No slot. `data/weapons.json`.
- Color, never Colour, in UI text and docs (2026-12-16). Code names may keep the old spelling.
- Text sizes step up (2026-12-16): Normal becomes what Large was, and each size above it larger again. `--fs` in `styles/tokens.css` and the size settings.
- No Playfair Display (2026-12-01, hard to read): `--font-head` is the body face, and no page loads Playfair. `styles/tokens.css`.
- The user does not use the light theme (2026-12-01): no hand checks for it. It still has to build and pass the token tests.
- God family trees are free to add (2026-12-01): Dragon, Insect, Wolf, Fey, Infernal and the like, in `tree` on `data/gods.json` (comma-separated).
- The glossary is a quick reference, not the full rules (2026-12-01).
- No glossary tips in the website sidebar (2026-12-01): it is for getting around. `tooltips.js` skips `#sidebar-placeholder`.
- Narrator (never GM), Companion, Off-Action, Armor (never Armour), ft. No em dashes in UI text or docs.
- UI is tight overall; rolls and attack cards get room; chat is soft, low contrast and easy to read.
- The HP bar keeps its strong green, orange and red.
- Colours: the website's `--gold` (goldenrod) keeps the name and the apps' darker gold is renamed; reds fold into `--danger`; Advantage green and ally and NPC blues fold into the status colours. Built 2026-11-21: `styles/tokens.css` (`--gold`, `--gold-dark`, `--danger-deep`), website aliases in `styles/main.css`, notes `gaslight/docs/notes/s3-colours.md`.
- A character's colours follow it between the VTT and the Companion; they never tint roll cards or shared chat.
- The glossary is kept in display order in `data/glossary.json`; Bolster and other class resources are not in it.

## How the project runs
- Nothing sits uncommitted (2026-12-01): files untouched for 2 hours are committed automatically in this repo and shek-forge, at session start and after every turn, and the user is told what is still uncommitted. `tools/autocommit.py`, hooks in `.claude/settings.json`. Never pushes.
- Nothing is pushed or published until the user says so. No campaign is saved or in progress (2026-11-21), so publishing the Firestore rules loses no data. Never touch the `Rulebook Project Clone` folder.
- Art is never deleted or moved out; find a use for it.
- Paper play is first class: no rule that only works digitally.
- A character played while signed in is stored on the account without pressing Save (2026-11-17). `ensureSaveSlot` in `scripts/active-sheet.js`.
- Every sheet change happens on both the VTT and the Companion; both open at once must work.
- Small gaps are closed on best judgement, without asking. The stress test (batch 13) is parked.
- Monster variations (2026-12-16): one flat list per monster, sizes and kinds side by side (Puppy, Dire, Ice, Iron, Hell). Each sets name, PL, size, origin, natural weapon damage type, look and art, and may add features; base features always carry over. Code: scripts/check20/monstervariations.js. The website monster book is list and detail; spells and gear keep the codex grid.
- Emoji token art (2026-12-16): until real art exists a monster or variation may carry an emoji; tokens use art first, then emoji, then the plain colored disc. Common creatures (Wolf, Bird, Snake, Boar) get a variation for every origin for quick play.
- Monster defenses (2026-12-16, user approved the recommendation): six words, no half-damage resist. Immune to X (no damage from X, or cannot gain condition X); Exposed to X (hit by X: gains Exposed until the end of its next turn); Absorbs X (X heals it instead); Staggered by X (hit by X: loses its next Half Action); Bane X (hit by X: its healing, death-preventing and realm-moving features stop until the end of its next turn); Hardened against X (X never triggers damage tables against it). Data: monster and variation field "defenses" {immune, exposed, absorbs, staggered, bane, hardened}; a variation's lists add to the base's. The VTT warns when damage meets a defense.
- Natural weapons in every size (2026-12-16): Giant 3d6 Reach and Environmental 4d6 Reach join Small 1d4, Medium 1d6, Large 2d6 Reach. Oddball monster attacks (Zombie, Ghoul, Tar Ghouls, oOzestrOsity) use the standard sized values. Necro-Brute is immune to Eclipse; Ashveil Rot and Glasswraith are not undead. Bearform attacks with Claw (NPC, Large).
- Denizen jobs approved (2026-12-16): Shopkeep, Janitor, Judge, Dockhand, Noble, Street Kid. The Noble's Silver Tongue names no check (no Social check exists).
- Roll20 frozen (2026-12-16): no work on the Roll20 sheet (S24, R1, R2, the live test) until the user thaws it. ROADMAP marks them [P].
- Paper and printables (2026-12-16, user took every recommendation): P1 conditions on paper get a rounds box each; P2 the Blank sheet prints formulas beside worked-out boxes, Blank only; P3 past two sides, Features run onto a third page and text keeps its size; P4 sets in order Player reference, Narrator screen, spell cards, condition cards, monster cards, item cards, loyalty scene cards; P5 cards 63 x 88 mm, 9 a page; P6 Print buttons on the website's codex pages. Spec S22, S23.
- Armor features and lines (2026-12-18): an armor may have one feature (featureName, featureType Passive / Action / Half Action / Off-Action / On your turn, featureEffect, featureCost). featureCost is Armor spent: it comes off current Armor, nobody spends Armor they do not have, and it comes back the usual ways. Passive features have no button. A `line` names variations of one coat (Glass Duster, Dragonscale Longcoat); each is a full row so every app finds it by name, the gear page draws a line as one row, loot counts a line once. Origin armors added: Barkweave Coat (Immune to Prone), Mourner's Suit (4 Armor, attacker gains Fear), Glass Duster x4 (melee attackers take 1 of its type), Gambler's Coat, Stitched-Skin Jacket, Pocketwatch Waistcoat (a Half Action now, then Pinned and Prone at the end of your turn), Diver's Greatcoat (3 Armor, Blind within 10 ft), Hollow Suit (5 Armor, Intangible), Dragonscale Longcoat x9 (once per day Action, Immune to its type; physical kinds 700 gp, the rest 550), Cathedral Plate. No Pure, Tech, Arcane or Crystal origin armors. Edge and catch are dropped. Code: `scripts/check20/armorfeatures.js`.
- Shop, first calls (2026-12-18, S25): K1 a window, not a scene. K2 haggle is an Influence check per player: each success (Check20 successes, 15+ is 1, every 5 more is another) takes 3% off that player's prices, a Fail adds 5%. K3 Loyalty as recommended: 5% off per point above 0 with that merchant, 10% more per point below 0, no sale at -3 or lower, spend 1 Loyalty for 25% off one item. K4 favors and dislikes are rolled at random, and every generated NPC gets them, not only merchants. Every shop is saved and can be reopened later. Stock can include generated enchanted items with a theme. Still open: K5 party gp, K6 selling back, whether a player may haggle more than once a visit, and the leave-and-return flow.
- Shop K7 (2026-12-18): one haggle per player per visit (repeat tries would let a +15 Influence grind prices to nothing). Best case 5 successes, 15% off.
- Shop K5, K6, K8 (2026-12-18, user took the recommendations): anyone may buy with the party gp, the chat card names who; players sell back at half the base price; the shop is never forced: the Narrator opens and closes it, players leave and come back from a Shop chip (VTT) or a Shop bar (Companion, full-screen panel with Leave); a visit is one opening, haggles reset, stock carries over.
