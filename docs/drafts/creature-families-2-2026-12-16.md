# Draft review list: creature families by origin, set 2 (2026-12-16)

Nothing in this file is in the data yet. Same format and rules as `creature-families-2026-12-16.md`: each family is a Nature base entry with variations, and each variation stores only what differs from the base. Base features are shared, and a variation feature with the same name replaces the base one (Horse uses this for Mount). Features are typed (Action, Half Action, Off-Action, Passive, Special), have no auras (anything aura-like is an Action lasting until the end of its next turn), and natural weapon damage follows the size (Small 1d4, Medium 1d6, Large and Giant 2d6 Reach). Armor is flat, repaired, never healed. Undead are immune to Eclipse and use the Undeath wording from Grave Hound.

How to approve: tick the box, and write any change in a line under it. Changes by name (rename a variation, move a PL) are fine.

Each family has four size variations, three Elemental variations (three different elements), and one variation for each of Pure, Tech, Arcane, Crystal, Chaos, Chrono, Death, Divine, Dragon, Malform, Void and Vozian. Legacy single-feature fields are left out; a later session fills them from the first feature. `emoji` sits on the family; variations that are a different creature (Foal, Pony, Unicorn, Dragon variations, Bear Cub) carry their own.

## Checklist

- [ ] Approve Bear (19 variations)
- [ ] Approve Rat (19 variations)
- [ ] Approve Bat (19 variations)
- [ ] Approve Horse (19 variations)
- [ ] Approve Shark (19 variations)

## Bear

New Nature base Bear. Bear Cub, Bear, Grizzly and Titan Bear are the size line.

| Name | PL | Size | Origin | Look | Features |
|---|---|---|---|---|---|
| Bear Cub | 2 | Small | Nature | A round, clumsy cub that growls like a kettle and means every bit of it. | Size only |
| Bear | 5 | Medium | Nature | A broad brown bear with a shambling walk and an enormous patience. | Size only |
| Grizzly | 9 | Large | Nature | A humped, silver-tipped bear that stands taller than a doorway. | Size only |
| Titan Bear | 15 | Giant | Nature | A hill with fur. It leaves tree trunks scored to the height of a roof. | Size only |
| Magma Bear | 7 | Medium | Elemental | A bear with a pelt of black crust and orange glow cracking through it. | Smoldering Fur (Passive), Ash Roar (Action) |
| Glacier Bear | 9 | Large | Elemental | A white bear rimed in frost, with claws like icicles. | Rime Claws (Half Action), Frozen Fur (Passive) |
| Storm Bear | 10 | Large | Elemental | A shaggy bear with static in its fur and thunderheads in its wake. | Static Fur (Passive), Arc Swipe (Action) |
| Mana Bear | 6 | Medium | Pure | A bear with pale, glowing claws that leave faint trails in the air. | Mana Claws (Passive) |
| Clockwork Bear | 9 | Large | Tech | A bear of brass plate and hissing pistons, wound up by a key in its back. | Servo Frame (Passive), Hydraulic Grip (Action) |
| Rune Bear | 7 | Medium | Arcane | A bear with spell script scorched into its flanks, glowing when it growls. | Runic Fur (Passive), Spell Roar (Action) |
| Geode Bear | 9 | Large | Crystal | A bear whose back is a ridge of raw crystal clusters that chime as it walks. | Crystal Hide (Passive), Shard Swipe (Half Action) |
| Maddened Bear | 6 | Medium | Chaos | A bear with a torn ear and a wild stare, swinging at shadows. | Flailing Rage (Action) |
| Dormant Bear | 7 | Medium | Chrono | A bear that sleeps through seasons and wakes in lurches, a heartbeat out of step. | Stored Years (Passive), Languid Roar (Action) |
| Barrow Bear | 6 | Medium | Death | A bear of matted fur and grey bone, its jaw hanging loose. | Undeath (Passive), Rotting Claws (Half Action) |
| Temple Bear | 7 | Medium | Divine | A white-pelted bear that guards a shrine and bows its head to pilgrims. | Blessed Fur (Passive), Guardian Roar (Action) |
| Wyrmbear | 10 | Large | Dragon | A bear with scaled shoulders and a stomach that gurgles before it breathes. | Drake Scales (Passive), Corrosive Breath (Action) |
| Many-Armed Bear | 7 | Medium | Malform | A bear with a second set of forearms folded against its chest. | Extra Arms (Off-Action), Clotted Blood (Passive) |
| Starless Bear | 7 | Medium | Void | A bear-shaped dark with no eyes, where the stars behind it go out. | Absence (Passive), Starving Dark (Action) |
| Pact Bear | 8 | Large | Vozian | A black bear with coals for eyes that walks upright when it thinks it is alone. | Soul Claws (Passive), Dread Hug (Action) |

```json
{
  "name": "Bear",
  "_group": "Predator",
  "origin": "Nature",
  "size": "Medium",
  "rarity": "common",
  "environment": "Prime",
  "behavior": "Solitary",
  "description": "A heavy forager that is gentle until it is not.",
  "lore": "Bears are slow to anger and slower to forgive. Hikers who meet one learn the difference between a bluff and a charge.",
  "motivation": "Foraging and guarding its den",
  "pl": 5,
  "check_physical": 4,
  "check_mental": 0,
  "walk": 40,
  "fly": 0,
  "swim": 10,
  "climb": 15,
  "melee_attack": {
    "name": "Claw (NPC, Medium)",
    "equipped": true,
    "damage": "1d6",
    "damage_type": "Slashing"
  },
  "ranged_attack": {
    "name": "",
    "equipped": false,
    "damage": "",
    "damage_type": ""
  },
  "spell": {
    "name": "",
    "equipped": false,
    "damage": "",
    "damage_type": ""
  },
  "features": [
    {
      "name": "Maul",
      "type": "Half Action",
      "range": "",
      "effect": "After a Claw hits, the target makes a Physical check or gains the Prone condition.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Thick Fur",
      "type": "Passive",
      "range": "",
      "effect": "Armor 2. Armor is repaired, never healed.",
      "duration": "",
      "damage": ""
    }
  ],
  "art": "",
  "emoji": "🐻",
  "variations": [
    {
      "name": "Bear Cub",
      "pl": 2,
      "size": "Small",
      "origin": "Nature",
      "look": "A round, clumsy cub that growls like a kettle and means every bit of it.",
      "emoji": "🧸"
    },
    {
      "name": "Bear",
      "pl": 5,
      "size": "Medium",
      "origin": "Nature",
      "look": "A broad brown bear with a shambling walk and an enormous patience."
    },
    {
      "name": "Grizzly",
      "pl": 9,
      "size": "Large",
      "origin": "Nature",
      "look": "A humped, silver-tipped bear that stands taller than a doorway."
    },
    {
      "name": "Titan Bear",
      "pl": 15,
      "size": "Giant",
      "origin": "Nature",
      "look": "A hill with fur. It leaves tree trunks scored to the height of a roof."
    },
    {
      "name": "Magma Bear",
      "pl": 7,
      "size": "Medium",
      "origin": "Elemental",
      "damage_type": "Fire",
      "look": "A bear with a pelt of black crust and orange glow cracking through it.",
      "features": [
        {
          "name": "Smoldering Fur",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Fire damage.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Ash Roar",
          "type": "Action",
          "range": "Short",
          "effect": "Short range cone. Each creature in it makes a Physical check or gains the Blind condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Glacier Bear",
      "pl": 9,
      "size": "Large",
      "origin": "Elemental",
      "damage_type": "Ice",
      "look": "A white bear rimed in frost, with claws like icicles.",
      "features": [
        {
          "name": "Rime Claws",
          "type": "Half Action",
          "range": "",
          "effect": "After a Claw hits, the target makes a Survival check or gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": "Ice"
        },
        {
          "name": "Frozen Fur",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Ice damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Storm Bear",
      "pl": 10,
      "size": "Large",
      "origin": "Elemental",
      "damage_type": "Lightning",
      "look": "A shaggy bear with static in its fur and thunderheads in its wake.",
      "features": [
        {
          "name": "Static Fur",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Lightning damage.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Arc Swipe",
          "type": "Action",
          "range": "Reach",
          "effect": "Each creature within reach makes an Agility check or takes [[1d6]] Lightning damage.",
          "duration": "",
          "damage": "Lightning"
        }
      ]
    },
    {
      "name": "Mana Bear",
      "pl": 6,
      "size": "Medium",
      "origin": "Pure",
      "look": "A bear with pale, glowing claws that leave faint trails in the air.",
      "features": [
        {
          "name": "Mana Claws",
          "type": "Passive",
          "range": "",
          "effect": "A creature hit by its Claw loses 1 Mana.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Clockwork Bear",
      "pl": 9,
      "size": "Large",
      "origin": "Tech",
      "look": "A bear of brass plate and hissing pistons, wound up by a key in its back.",
      "features": [
        {
          "name": "Servo Frame",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed. Does not breathe.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Hydraulic Grip",
          "type": "Action",
          "range": "Reach",
          "effect": "One creature within reach makes a Physical check or gains the Pinned condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Rune Bear",
      "pl": 7,
      "size": "Medium",
      "origin": "Arcane",
      "look": "A bear with spell script scorched into its flanks, glowing when it growls.",
      "features": [
        {
          "name": "Runic Fur",
          "type": "Passive",
          "range": "",
          "effect": "Advantage on checks against spells.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Spell Roar",
          "type": "Action",
          "range": "Short",
          "effect": "Each enemy within short range makes a Mental check or gains the Confused condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Geode Bear",
      "pl": 9,
      "size": "Large",
      "origin": "Crystal",
      "look": "A bear whose back is a ridge of raw crystal clusters that chime as it walks.",
      "features": [
        {
          "name": "Crystal Hide",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Shard Swipe",
          "type": "Half Action",
          "range": "",
          "effect": "After a Claw hits, the target gains the Bleeding condition.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Maddened Bear",
      "pl": 6,
      "size": "Medium",
      "origin": "Chaos",
      "look": "A bear with a torn ear and a wild stare, swinging at shadows.",
      "features": [
        {
          "name": "Flailing Rage",
          "type": "Action",
          "range": "Reach",
          "effect": "Make a Claw attack against each creature within reach, allies included.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Dormant Bear",
      "pl": 7,
      "size": "Medium",
      "origin": "Chrono",
      "look": "A bear that sleeps through seasons and wakes in lurches, a heartbeat out of step.",
      "features": [
        {
          "name": "Stored Years",
          "type": "Passive",
          "range": "",
          "effect": "Immune to the Slowed condition.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Languid Roar",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Spirit check or gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Barrow Bear",
      "pl": 6,
      "size": "Medium",
      "origin": "Death",
      "damage_type": "Eclipse",
      "look": "A bear of matted fur and grey bone, its jaw hanging loose.",
      "features": [
        {
          "name": "Undeath",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Eclipse damage. Does not breathe, eat or sleep.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Rotting Claws",
          "type": "Half Action",
          "range": "",
          "effect": "After a Claw hits, the target makes a Physical check or gains the Bleeding condition.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Temple Bear",
      "pl": 7,
      "size": "Medium",
      "origin": "Divine",
      "damage_type": "Solar",
      "look": "A white-pelted bear that guards a shrine and bows its head to pilgrims.",
      "features": [
        {
          "name": "Blessed Fur",
          "type": "Passive",
          "range": "",
          "effect": "Immune to the Fear condition and Eclipse damage.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Guardian Roar",
          "type": "Action",
          "range": "Short",
          "effect": "Each ally within short range gains Advantage on its next Physical check.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Wyrmbear",
      "pl": 10,
      "size": "Large",
      "origin": "Dragon",
      "damage_type": "Acid",
      "look": "A bear with scaled shoulders and a stomach that gurgles before it breathes.",
      "features": [
        {
          "name": "Drake Scales",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Corrosive Breath",
          "type": "Action",
          "range": "Short",
          "effect": "Short range cone. Each creature in it makes a Physical check or takes [[1d6]] Acid damage.",
          "duration": "",
          "damage": "Acid"
        }
      ],
      "emoji": "🐉"
    },
    {
      "name": "Many-Armed Bear",
      "pl": 7,
      "size": "Medium",
      "origin": "Malform",
      "look": "A bear with a second set of forearms folded against its chest.",
      "features": [
        {
          "name": "Extra Arms",
          "type": "Off-Action",
          "range": "Reach",
          "effect": "Claw a creature within reach for [[1d4]] Slashing damage.",
          "duration": "",
          "damage": "Slashing"
        },
        {
          "name": "Clotted Blood",
          "type": "Passive",
          "range": "",
          "effect": "Immune to the Bleeding condition.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Starless Bear",
      "pl": 7,
      "size": "Medium",
      "origin": "Void",
      "look": "A bear-shaped dark with no eyes, where the stars behind it go out.",
      "features": [
        {
          "name": "Absence",
          "type": "Passive",
          "range": "",
          "effect": "Immune to the Fear and Coughing conditions. Does not need to breathe.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Starving Dark",
          "type": "Action",
          "range": "Reach",
          "effect": "Each creature within reach makes a Spirit check or gains the Exposed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Pact Bear",
      "pl": 8,
      "size": "Large",
      "origin": "Vozian",
      "damage_type": "Vozian",
      "look": "A black bear with coals for eyes that walks upright when it thinks it is alone.",
      "features": [
        {
          "name": "Soul Claws",
          "type": "Passive",
          "range": "",
          "effect": "Its Claw deals Vozian damage.",
          "duration": "",
          "damage": "Vozian"
        },
        {
          "name": "Dread Hug",
          "type": "Action",
          "range": "Reach",
          "effect": "One creature within reach makes a Spirit check or gains the Fear condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    }
  ]
}
```

## Rat

New Nature base Rat. The base is Tiny and uses the Small bite, since no Tiny natural weapon exists in the gear list. Rat Swarm uses the Swarm wording from Spiderlings.

| Name | PL | Size | Origin | Look | Features |
|---|---|---|---|---|---|
| Rat | 1 | Tiny | Nature | A palm-length rat with sharp yellow teeth and a long, naked tail. | Size only |
| Rat Swarm | 3 | Tiny | Nature | A rolling carpet of rats, a hundred small mouths and not one of them afraid. | Swarm (Passive) |
| Giant Rat | 2 | Small | Nature | A rat the size of a dog, fat from the sewers. | Size only |
| Dire Rat | 5 | Medium | Nature | A rat as big as a boar, with chisel teeth and a gnawing hunger. | Size only |
| Cinder Rat | 4 | Small | Elemental | A rat with singed fur and a tail that drips sparks. | Smoldering Fur (Passive), Ember Scurry (Half Action) |
| Frost Rat | 4 | Small | Elemental | A rat with white fur and breath that smokes in any weather. | Cold Gnaw (Half Action), Frozen Blood (Passive) |
| Spark Rat | 4 | Small | Elemental | A rat whose whiskers stand out stiff, crackling at the tips. | Static Coat (Passive), Zap Gnaw (Half Action) |
| Mana Rat | 4 | Small | Pure | A rat with pale, glowing whiskers that nibbles at charged items. | Mana Nibble (Passive) |
| Scrap Rat | 5 | Small | Tech | A rat of wire and tin, its eyes two small red lamps. | Servo Frame (Passive), Alarm Squeak (Action) |
| Familiar Rat | 5 | Small | Arcane | A rat with a faint glow around its eyes, always sitting on a shoulder. | Familiar Bond (Passive), Hex Squeak (Action) |
| Gem Rat | 5 | Small | Crystal | A rat whose fur has hardened into faceted shards, glittering in torchlight. | Faceted Hide (Passive), Splinter Bite (Half Action) |
| Plague Mad Rat | 5 | Small | Chaos | A rat with foam at its jaws and a twitch it cannot stop. | Chaos Gnaw (Special) |
| Skipping Rat | 5 | Small | Chrono | A rat that jerks forward in stutters, as if the world were skipping a record. | Skip Step (Half Action), Stale Bite (Half Action) |
| Grave Rat | 4 | Small | Death | A rat of bare ribs and clinging fur that nests in coffins. | Undeath (Passive), Plague Bite (Half Action) |
| Temple Mouser | 5 | Small | Divine | A white rat with a gold collar that keeps the shrine granaries clean. | Blessed Whiskers (Passive), Mercy Squeak (Action) |
| Drakeling Rat | 7 | Small | Dragon | A rat with scaled flanks and a long, narrow muzzle that hisses like a kettle. | Scaled Hide (Passive), Toxic Spit (Action) |
| Rat King | 8 | Medium | Malform | A heaving knot of rats joined at the tails, eight heads biting at once. | Knotted Tails (Action), Many Mouths (Off-Action) |
| Gloam Rat | 5 | Small | Void | A rat shaped from shadow, trailing a smear of dark where it runs. | Hush Fur (Passive), Dim Gnaw (Half Action) |
| Pact Rat | 6 | Small | Vozian | A sleek black rat with ember eyes that follows debtors home. | Cursed Bite (Passive), Dread Squeal (Action) |

```json
{
  "name": "Rat",
  "_group": "Beast",
  "origin": "Nature",
  "size": "Tiny",
  "rarity": "common",
  "environment": "Prime",
  "behavior": "Skittish",
  "description": "A quick, filthy scavenger that goes where the food goes.",
  "lore": "Where there are people there are rats, and they are always there first. The wise do not leave grain uncovered.",
  "motivation": "Scavenging and breeding",
  "pl": 1,
  "check_physical": 1,
  "check_mental": 0,
  "walk": 30,
  "fly": 0,
  "swim": 15,
  "climb": 20,
  "melee_attack": {
    "name": "Bite (NPC, Small)",
    "equipped": true,
    "damage": "1d4",
    "damage_type": "Piercing"
  },
  "ranged_attack": {
    "name": "",
    "equipped": false,
    "damage": "",
    "damage_type": ""
  },
  "spell": {
    "name": "",
    "equipped": false,
    "damage": "",
    "damage_type": ""
  },
  "features": [
    {
      "name": "Skitter",
      "type": "Passive",
      "range": "",
      "effect": "Can move through the space of larger creatures. Advantage on Agility checks.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Hit and Run",
      "type": "Half Action",
      "range": "",
      "effect": "After a Bite hits, move up to 10 ft.",
      "duration": "",
      "damage": ""
    }
  ],
  "art": "",
  "emoji": "🐀",
  "variations": [
    {
      "name": "Rat",
      "pl": 1,
      "size": "Tiny",
      "origin": "Nature",
      "look": "A palm-length rat with sharp yellow teeth and a long, naked tail."
    },
    {
      "name": "Rat Swarm",
      "pl": 3,
      "size": "Tiny",
      "origin": "Nature",
      "look": "A rolling carpet of rats, a hundred small mouths and not one of them afraid.",
      "features": [
        {
          "name": "Swarm",
          "type": "Passive",
          "range": "Reach",
          "effect": "One token is the whole swarm. It fills a reach range area and can move through other creatures. Immune to the Prone, Pinned and Constrained conditions. Single-target attacks deal half damage to it; area attacks deal full damage. Below half health, its attacks deal half damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Giant Rat",
      "pl": 2,
      "size": "Small",
      "origin": "Nature",
      "look": "A rat the size of a dog, fat from the sewers."
    },
    {
      "name": "Dire Rat",
      "pl": 5,
      "size": "Medium",
      "origin": "Nature",
      "look": "A rat as big as a boar, with chisel teeth and a gnawing hunger."
    },
    {
      "name": "Cinder Rat",
      "pl": 4,
      "size": "Small",
      "origin": "Elemental",
      "damage_type": "Fire",
      "look": "A rat with singed fur and a tail that drips sparks.",
      "features": [
        {
          "name": "Smoldering Fur",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Fire damage.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Ember Scurry",
          "type": "Half Action",
          "range": "Reach",
          "effect": "After moving at least 10 ft, the first creature it passes within reach takes [[1d4]] Fire damage.",
          "duration": "",
          "damage": "Fire"
        }
      ]
    },
    {
      "name": "Frost Rat",
      "pl": 4,
      "size": "Small",
      "origin": "Elemental",
      "damage_type": "Ice",
      "look": "A rat with white fur and breath that smokes in any weather.",
      "features": [
        {
          "name": "Cold Gnaw",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits, the target makes a Survival check or gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": "Ice"
        },
        {
          "name": "Frozen Blood",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Ice damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Spark Rat",
      "pl": 4,
      "size": "Small",
      "origin": "Elemental",
      "damage_type": "Lightning",
      "look": "A rat whose whiskers stand out stiff, crackling at the tips.",
      "features": [
        {
          "name": "Static Coat",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Lightning damage.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Zap Gnaw",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits, the target makes a Physical check or takes [[1d4]] Lightning damage.",
          "duration": "",
          "damage": "Lightning"
        }
      ]
    },
    {
      "name": "Mana Rat",
      "pl": 4,
      "size": "Small",
      "origin": "Pure",
      "look": "A rat with pale, glowing whiskers that nibbles at charged items.",
      "features": [
        {
          "name": "Mana Nibble",
          "type": "Passive",
          "range": "",
          "effect": "A creature hit by its Bite loses 1 Mana.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Scrap Rat",
      "pl": 5,
      "size": "Small",
      "origin": "Tech",
      "look": "A rat of wire and tin, its eyes two small red lamps.",
      "features": [
        {
          "name": "Servo Frame",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed. Does not breathe.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Alarm Squeak",
          "type": "Action",
          "range": "Long",
          "effect": "Each ally within long range gains Advantage on its next Observation check.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Familiar Rat",
      "pl": 5,
      "size": "Small",
      "origin": "Arcane",
      "look": "A rat with a faint glow around its eyes, always sitting on a shoulder.",
      "features": [
        {
          "name": "Familiar Bond",
          "type": "Passive",
          "range": "",
          "effect": "Advantage on Mental checks. Immune to the Confused condition.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Hex Squeak",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Mental check or gains the Confused condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Gem Rat",
      "pl": 5,
      "size": "Small",
      "origin": "Crystal",
      "look": "A rat whose fur has hardened into faceted shards, glittering in torchlight.",
      "features": [
        {
          "name": "Faceted Hide",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Splinter Bite",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits, the target gains the Bleeding condition.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Plague Mad Rat",
      "pl": 5,
      "size": "Small",
      "origin": "Chaos",
      "look": "A rat with foam at its jaws and a twitch it cannot stop.",
      "features": [
        {
          "name": "Chaos Gnaw",
          "type": "Special",
          "range": "",
          "effect": "When its Bite hits, roll 1d4. On a 1 the target gains Bleeding, 2 Slowed, 3 Confused, 4 Deaf, until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Skipping Rat",
      "pl": 5,
      "size": "Small",
      "origin": "Chrono",
      "look": "A rat that jerks forward in stutters, as if the world were skipping a record.",
      "features": [
        {
          "name": "Skip Step",
          "type": "Half Action",
          "range": "",
          "effect": "Teleport up to 10 ft to an unoccupied space you can see.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Stale Bite",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits, the target makes a Spirit check or gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Grave Rat",
      "pl": 4,
      "size": "Small",
      "origin": "Death",
      "damage_type": "Eclipse",
      "look": "A rat of bare ribs and clinging fur that nests in coffins.",
      "features": [
        {
          "name": "Undeath",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Eclipse damage. Does not breathe, eat or sleep.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Plague Bite",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits, the target makes a Physical check or gains the Coughing condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Temple Mouser",
      "pl": 5,
      "size": "Small",
      "origin": "Divine",
      "damage_type": "Solar",
      "look": "A white rat with a gold collar that keeps the shrine granaries clean.",
      "features": [
        {
          "name": "Blessed Whiskers",
          "type": "Passive",
          "range": "",
          "effect": "Immune to the Coughing condition and Eclipse damage.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Mercy Squeak",
          "type": "Action",
          "range": "Short",
          "effect": "One ally within short range regains [[1d6]] healing.",
          "duration": "",
          "damage": "Healing"
        }
      ]
    },
    {
      "name": "Drakeling Rat",
      "pl": 7,
      "size": "Small",
      "origin": "Dragon",
      "damage_type": "Toxic",
      "look": "A rat with scaled flanks and a long, narrow muzzle that hisses like a kettle.",
      "features": [
        {
          "name": "Scaled Hide",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Toxic Spit",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes an Agility check or takes [[1d6]] Toxic damage.",
          "duration": "",
          "damage": "Toxic"
        }
      ],
      "emoji": "🐉"
    },
    {
      "name": "Rat King",
      "pl": 8,
      "size": "Medium",
      "origin": "Malform",
      "look": "A heaving knot of rats joined at the tails, eight heads biting at once.",
      "features": [
        {
          "name": "Knotted Tails",
          "type": "Action",
          "range": "Reach",
          "effect": "One creature within reach makes a Physical check or gains the Pinned condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Many Mouths",
          "type": "Off-Action",
          "range": "Reach",
          "effect": "Bite a creature within reach for [[1d4]] Piercing damage.",
          "duration": "",
          "damage": "Piercing"
        }
      ]
    },
    {
      "name": "Gloam Rat",
      "pl": 5,
      "size": "Small",
      "origin": "Void",
      "look": "A rat shaped from shadow, trailing a smear of dark where it runs.",
      "features": [
        {
          "name": "Hush Fur",
          "type": "Passive",
          "range": "",
          "effect": "Makes no sound. Immune to the Deaf condition.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Dim Gnaw",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits, the target makes a Survival check or gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Pact Rat",
      "pl": 6,
      "size": "Small",
      "origin": "Vozian",
      "damage_type": "Vozian",
      "look": "A sleek black rat with ember eyes that follows debtors home.",
      "features": [
        {
          "name": "Cursed Bite",
          "type": "Passive",
          "range": "",
          "effect": "Its Bite deals Vozian damage.",
          "duration": "",
          "damage": "Vozian"
        },
        {
          "name": "Dread Squeal",
          "type": "Action",
          "range": "Short",
          "effect": "Each enemy within short range makes a Spirit check or gains the Fear condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    }
  ]
}
```

## Bat

New Nature base Bat. Cave Bat is the base size.

| Name | PL | Size | Origin | Look | Features |
|---|---|---|---|---|---|
| Pipistrelle | 1 | Tiny | Nature | A thumb-sized bat that flickers over the water at dusk. | Size only |
| Cave Bat | 3 | Small | Nature | A brown bat with big ears and a squeak that rings off the walls. | Size only |
| Great Bat | 6 | Medium | Nature | A flying fox with a wingspan wider than a man is tall. | Size only |
| Dire Bat | 9 | Large | Nature | A cave-ceiling horror with a muzzle like a hound and wings like sails. | Size only |
| Ember Bat | 5 | Small | Elemental | A bat with ash-grey wings and a glow in its belly like a banked fire. | Smoldering Wings (Passive), Ember Dive (Action) |
| Rime Bat | 5 | Small | Elemental | A bat with wings of pale frost, leaving a chill where it passes. | Chill Bite (Half Action), Frozen Wings (Passive) |
| Gale Bat | 7 | Medium | Elemental | A bat whose every wingbeat cracks like a whip. | Storm Wings (Passive), Crack Shriek (Action) |
| Mana Bat | 5 | Small | Pure | A bat with faintly glowing wings that drinks from enchanted lamps. | Mana Drinker (Passive) |
| Drone Bat | 7 | Small | Tech | A bat of folded foil and servos with a small speaker for a mouth. | Servo Frame (Passive), Sonar Ping (Action) |
| Rune Bat | 6 | Small | Arcane | A bat with script glowing on the underside of its wings. | Arcane Echo (Passive), Mind Squeal (Action) |
| Geode Bat | 6 | Small | Crystal | A bat with wings of thin crystal that ring like a bell when it flies. | Crystal Wings (Passive), Resonant Shriek (Action) |
| Mad Bat | 5 | Small | Chaos | A bat that flies in loops and cannot decide where it is going. | Maddened Screech (Action) |
| Dusk Bat | 6 | Small | Chrono | A bat that is always arriving a moment before or after it should. | Quickened Wings (Half Action), Stolen Hour (Action) |
| Gravewing | 6 | Small | Death | A bat of torn membrane and bare finger-bones, its eyes burning cold. | Undeath (Passive), Blood Drink (Half Action) |
| Vesper Bat | 6 | Small | Divine | A pale bat with a soft halo that sings at the evening bells. | Halo Wings (Passive), Vesper Chime (Action) |
| Wyvern Bat | 9 | Medium | Dragon | A bat with scaled wings and a throat that glows when it screams. | Scaled Hide (Passive), Acid Breath (Action) |
| Long-Tongue | 6 | Small | Malform | A bat with a tongue longer than its body and too many fingers on each wing. | Barbed Tongue (Off-Action), Mutant Hardiness (Passive) |
| Gloam Bat | 6 | Small | Void | A bat of dark with no outline, its wings an absence of stars. | Lungless (Passive), Starving Bite (Half Action) |
| Pact Bat | 6 | Small | Vozian | A black bat with ember eyes and a smile too wide for its face. | Corrupt Bite (Passive), Tempting Squeal (Action) |

```json
{
  "name": "Bat",
  "_group": "Predator",
  "origin": "Nature",
  "size": "Small",
  "rarity": "common",
  "environment": "Prime, Void",
  "behavior": "Solitary",
  "description": "A leathery night flier that hunts by sound.",
  "lore": "Caves breathe bats at dusk. Most eat insects, but not all of them do.",
  "motivation": "Hunting in the dark",
  "pl": 3,
  "check_physical": 2,
  "check_mental": 2,
  "walk": 5,
  "fly": 40,
  "swim": 0,
  "climb": 10,
  "melee_attack": {
    "name": "Bite (NPC, Small)",
    "equipped": true,
    "damage": "1d4",
    "damage_type": "Piercing"
  },
  "ranged_attack": {
    "name": "",
    "equipped": false,
    "damage": "",
    "damage_type": ""
  },
  "spell": {
    "name": "",
    "equipped": false,
    "damage": "",
    "damage_type": ""
  },
  "features": [
    {
      "name": "Echolocation",
      "type": "Passive",
      "range": "",
      "effect": "Immune to the Blind condition. Senses creatures within short range without sight.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Swoop",
      "type": "Half Action",
      "range": "",
      "effect": "Fly at least 10 ft toward a creature. Its next Bite this turn has Advantage.",
      "duration": "",
      "damage": ""
    }
  ],
  "art": "",
  "emoji": "🦇",
  "variations": [
    {
      "name": "Pipistrelle",
      "pl": 1,
      "size": "Tiny",
      "origin": "Nature",
      "look": "A thumb-sized bat that flickers over the water at dusk."
    },
    {
      "name": "Cave Bat",
      "pl": 3,
      "size": "Small",
      "origin": "Nature",
      "look": "A brown bat with big ears and a squeak that rings off the walls."
    },
    {
      "name": "Great Bat",
      "pl": 6,
      "size": "Medium",
      "origin": "Nature",
      "look": "A flying fox with a wingspan wider than a man is tall."
    },
    {
      "name": "Dire Bat",
      "pl": 9,
      "size": "Large",
      "origin": "Nature",
      "look": "A cave-ceiling horror with a muzzle like a hound and wings like sails."
    },
    {
      "name": "Ember Bat",
      "pl": 5,
      "size": "Small",
      "origin": "Elemental",
      "damage_type": "Fire",
      "look": "A bat with ash-grey wings and a glow in its belly like a banked fire.",
      "features": [
        {
          "name": "Smoldering Wings",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Fire damage.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Ember Dive",
          "type": "Action",
          "range": "",
          "effect": "Fly up to 20 ft in a straight line. Each creature in the line makes an Agility check or takes [[1d4]] Fire damage.",
          "duration": "",
          "damage": "Fire"
        }
      ]
    },
    {
      "name": "Rime Bat",
      "pl": 5,
      "size": "Small",
      "origin": "Elemental",
      "damage_type": "Ice",
      "look": "A bat with wings of pale frost, leaving a chill where it passes.",
      "features": [
        {
          "name": "Chill Bite",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits, the target makes a Survival check or gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": "Ice"
        },
        {
          "name": "Frozen Wings",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Ice damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Gale Bat",
      "pl": 7,
      "size": "Medium",
      "origin": "Elemental",
      "damage_type": "Thunder",
      "look": "A bat whose every wingbeat cracks like a whip.",
      "features": [
        {
          "name": "Storm Wings",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Thunder damage.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Crack Shriek",
          "type": "Action",
          "range": "Short",
          "effect": "Each creature within short range makes a Physical check or takes [[1d6]] Thunder damage and gains the Deaf condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": "Thunder"
        }
      ]
    },
    {
      "name": "Mana Bat",
      "pl": 5,
      "size": "Small",
      "origin": "Pure",
      "look": "A bat with faintly glowing wings that drinks from enchanted lamps.",
      "features": [
        {
          "name": "Mana Drinker",
          "type": "Passive",
          "range": "",
          "effect": "A creature hit by its Bite loses 1 Mana.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Drone Bat",
      "pl": 7,
      "size": "Small",
      "origin": "Tech",
      "look": "A bat of folded foil and servos with a small speaker for a mouth.",
      "features": [
        {
          "name": "Servo Frame",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed. Does not breathe.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Sonar Ping",
          "type": "Action",
          "range": "Long",
          "effect": "Each ally within long range gains Advantage on its next Observation check.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Rune Bat",
      "pl": 6,
      "size": "Small",
      "origin": "Arcane",
      "look": "A bat with script glowing on the underside of its wings.",
      "features": [
        {
          "name": "Arcane Echo",
          "type": "Passive",
          "range": "",
          "effect": "Advantage on checks against spells.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Mind Squeal",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Mental check or gains the Confused condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Geode Bat",
      "pl": 6,
      "size": "Small",
      "origin": "Crystal",
      "look": "A bat with wings of thin crystal that ring like a bell when it flies.",
      "features": [
        {
          "name": "Crystal Wings",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Resonant Shriek",
          "type": "Action",
          "range": "Short",
          "effect": "Each creature within short range makes a Physical check or takes [[1d6]] Thunder damage.",
          "duration": "",
          "damage": "Thunder"
        }
      ]
    },
    {
      "name": "Mad Bat",
      "pl": 5,
      "size": "Small",
      "origin": "Chaos",
      "look": "A bat that flies in loops and cannot decide where it is going.",
      "features": [
        {
          "name": "Maddened Screech",
          "type": "Action",
          "range": "Short",
          "effect": "Each creature within short range, friend or foe, makes a Mental check or gains the Confused condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Dusk Bat",
      "pl": 6,
      "size": "Small",
      "origin": "Chrono",
      "look": "A bat that is always arriving a moment before or after it should.",
      "features": [
        {
          "name": "Quickened Wings",
          "type": "Half Action",
          "range": "",
          "effect": "Fly up to 20 ft.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Stolen Hour",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Spirit check or gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Gravewing",
      "pl": 6,
      "size": "Small",
      "origin": "Death",
      "damage_type": "Eclipse",
      "look": "A bat of torn membrane and bare finger-bones, its eyes burning cold.",
      "features": [
        {
          "name": "Undeath",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Eclipse damage. Does not breathe, eat or sleep.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Blood Drink",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits a creature with the Bleeding condition, it regains [[1d4]] healing.",
          "duration": "",
          "damage": "Healing"
        }
      ]
    },
    {
      "name": "Vesper Bat",
      "pl": 6,
      "size": "Small",
      "origin": "Divine",
      "damage_type": "Solar",
      "look": "A pale bat with a soft halo that sings at the evening bells.",
      "features": [
        {
          "name": "Halo Wings",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Eclipse damage.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Vesper Chime",
          "type": "Action",
          "range": "Short",
          "effect": "Each ally within short range gains Advantage on its next Spirit check.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Wyvern Bat",
      "pl": 9,
      "size": "Medium",
      "origin": "Dragon",
      "damage_type": "Acid",
      "look": "A bat with scaled wings and a throat that glows when it screams.",
      "features": [
        {
          "name": "Scaled Hide",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Acid Breath",
          "type": "Action",
          "range": "Short",
          "effect": "Short range cone. Each creature in it makes a Physical check or takes [[1d6]] Acid damage.",
          "duration": "",
          "damage": "Acid"
        }
      ],
      "emoji": "🐉"
    },
    {
      "name": "Long-Tongue",
      "pl": 6,
      "size": "Small",
      "origin": "Malform",
      "look": "A bat with a tongue longer than its body and too many fingers on each wing.",
      "features": [
        {
          "name": "Barbed Tongue",
          "type": "Off-Action",
          "range": "Reach",
          "effect": "Lash a creature within reach for [[1d4]] Piercing damage.",
          "duration": "",
          "damage": "Piercing"
        },
        {
          "name": "Mutant Hardiness",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Toxic damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Gloam Bat",
      "pl": 6,
      "size": "Small",
      "origin": "Void",
      "look": "A bat of dark with no outline, its wings an absence of stars.",
      "features": [
        {
          "name": "Lungless",
          "type": "Passive",
          "range": "",
          "effect": "Immune to the Coughing condition. Does not need to breathe.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Starving Bite",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits, the target gains the Blind condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Pact Bat",
      "pl": 6,
      "size": "Small",
      "origin": "Vozian",
      "damage_type": "Vozian",
      "look": "A black bat with ember eyes and a smile too wide for its face.",
      "features": [
        {
          "name": "Corrupt Bite",
          "type": "Passive",
          "range": "",
          "effect": "Its Bite deals Vozian damage.",
          "duration": "",
          "damage": "Vozian"
        },
        {
          "name": "Tempting Squeal",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Spirit check or gains the Charmed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    }
  ]
}
```

## Horse

New Nature base Horse. The base carries one Medium rider through a short Mount Passive; Foal, Pony and Great Steed replace it. Natural weapon is a Slam (hooves), damage type Impact.

| Name | PL | Size | Origin | Look | Features |
|---|---|---|---|---|---|
| Foal | 2 | Small | Nature | A wobbly-legged foal with huge eyes and a short, hopeful gallop. | Mount (Passive) |
| Pony | 4 | Medium | Nature | A shaggy, stubborn pony with a thick mane and a mind of its own. | Mount (Passive) |
| Horse | 8 | Large | Nature | A sleek, deep-chested horse that runs from dawn to dusk. | Size only |
| Great Steed | 14 | Giant | Nature | A horse the size of a barn, with hooves like anvils and a stride that shakes the road. | Mount (Passive) |
| Cinder Steed | 10 | Large | Elemental | A black horse with a mane of flame and sparks under every hoof. | Burning Mane (Passive), Flame Gallop (Action) |
| Frost Mare | 9 | Large | Elemental | A pale mare with an icicle mane and breath that fogs the air. | Rime Hooves (Half Action), Frozen Coat (Passive) |
| Storm Stallion | 10 | Large | Elemental | A dappled stallion with lightning running along its mane and a whinny like a thunderclap. | Static Coat (Passive), Thunder Whinny (Action) |
| Mana Colt | 5 | Medium | Pure | A young horse with a faintly glowing coat that nuzzles at charged items. | Mana Hooves (Passive) |
| Clockwork Steed | 10 | Large | Tech | A horse of jointed brass with a boiler in its chest and a saddle bolted to its back. | Servo Frame (Passive), Tireless (Passive) |
| Rune Stallion | 9 | Large | Arcane | A white stallion with glowing script down its legs, leaving glyphs in the dust. | Runic Barding (Passive), Phantom Hoofbeats (Half Action) |
| Crystalmane | 9 | Large | Crystal | A grey horse with a mane of clear crystal that throws rainbows on the ground. | Crystal Hide (Passive), Shattering Hooves (Half Action) |
| Wild Mustang | 6 | Large | Chaos | A rolling-eyed horse that has never been ridden and never will be. | Bucking Fury (Action), Unbroken (Passive) |
| Hourglass Mare | 9 | Large | Chrono | A mare of silver sand and cracked glass, her gait uneven by a heartbeat. | Quickened Stride (Half Action), Lagging Step (Action) |
| Pale Steed | 9 | Large | Death | A horse of bare ribs and ragged hide, its mane a rotting banner. | Undeath (Passive), Dread Whinny (Action) |
| Unicorn | 10 | Large | Divine | A white horse with a single spiral horn that glows with warm, soft light. | Pure Mane (Passive), Healing Horn (Action) |
| Drakehorse | 10 | Large | Dragon | A horse with scaled haunches and a drake's head, smoke trailing from its nostrils. | Drake Scales (Passive), Acid Breath (Action) |
| Eightfoot Mare | 9 | Large | Malform | A horse with eight legs and a gait that never quite matches itself. | Extra Legs (Passive), Second Kick (Off-Action) |
| Starless Mare | 9 | Large | Void | A horse of black with no eyes, her hooves making no sound on the road. | Silent Hooves (Passive), Blackout Gallop (Action) |
| Nightmare Steed | 10 | Large | Vozian | A black horse with a burning mane and eyes like coals in a cold grate. | Corrupt Hooves (Passive), Dread Charge (Action) |

```json
{
  "name": "Horse",
  "_group": "Beast",
  "origin": "Nature",
  "size": "Large",
  "rarity": "common",
  "environment": "Prime",
  "behavior": "Herd",
  "description": "A strong, fast grazer that bolts from danger and kicks when cornered.",
  "lore": "Horses carried every army that ever marched and outlived most of them. The ones raised wild do not forget it.",
  "motivation": "Grazing and running with the herd",
  "pl": 8,
  "check_physical": 4,
  "check_mental": 0,
  "walk": 60,
  "fly": 0,
  "swim": 0,
  "climb": 0,
  "melee_attack": {
    "name": "Slam (NPC, Large)",
    "equipped": true,
    "damage": "2d6",
    "damage_type": "Impact"
  },
  "ranged_attack": {
    "name": "",
    "equipped": false,
    "damage": "",
    "damage_type": ""
  },
  "spell": {
    "name": "",
    "equipped": false,
    "damage": "",
    "damage_type": ""
  },
  "features": [
    {
      "name": "Mount",
      "type": "Passive",
      "range": "",
      "effect": "Carries one Medium rider, who rides on it and moves at its Walk speed.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Gallop",
      "type": "Half Action",
      "range": "",
      "effect": "After moving at least 20 ft in a straight line, its next Slam this turn has Advantage.",
      "duration": "",
      "damage": ""
    }
  ],
  "art": "",
  "emoji": "🐎",
  "variations": [
    {
      "name": "Foal",
      "pl": 2,
      "size": "Small",
      "origin": "Nature",
      "look": "A wobbly-legged foal with huge eyes and a short, hopeful gallop.",
      "features": [
        {
          "name": "Mount",
          "type": "Passive",
          "range": "",
          "effect": "Too small to carry a rider.",
          "duration": "",
          "damage": ""
        }
      ],
      "emoji": "🐴"
    },
    {
      "name": "Pony",
      "pl": 4,
      "size": "Medium",
      "origin": "Nature",
      "look": "A shaggy, stubborn pony with a thick mane and a mind of its own.",
      "features": [
        {
          "name": "Mount",
          "type": "Passive",
          "range": "",
          "effect": "Carries one Small rider, who rides on it and moves at its Walk speed.",
          "duration": "",
          "damage": ""
        }
      ],
      "emoji": "🐴"
    },
    {
      "name": "Horse",
      "pl": 8,
      "size": "Large",
      "origin": "Nature",
      "look": "A sleek, deep-chested horse that runs from dawn to dusk."
    },
    {
      "name": "Great Steed",
      "pl": 14,
      "size": "Giant",
      "origin": "Nature",
      "look": "A horse the size of a barn, with hooves like anvils and a stride that shakes the road.",
      "features": [
        {
          "name": "Mount",
          "type": "Passive",
          "range": "",
          "effect": "Carries up to two Medium riders, who ride on it and move at its Walk speed.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Cinder Steed",
      "pl": 10,
      "size": "Large",
      "origin": "Elemental",
      "damage_type": "Fire",
      "look": "A black horse with a mane of flame and sparks under every hoof.",
      "features": [
        {
          "name": "Burning Mane",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Fire damage.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Flame Gallop",
          "type": "Action",
          "range": "",
          "effect": "Move up to 30 ft in a straight line. Each creature in the path makes an Agility check or takes [[1d6]] Fire damage.",
          "duration": "",
          "damage": "Fire"
        }
      ]
    },
    {
      "name": "Frost Mare",
      "pl": 9,
      "size": "Large",
      "origin": "Elemental",
      "damage_type": "Ice",
      "look": "A pale mare with an icicle mane and breath that fogs the air.",
      "features": [
        {
          "name": "Rime Hooves",
          "type": "Half Action",
          "range": "",
          "effect": "After a Slam hits, the target makes a Survival check or gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": "Ice"
        },
        {
          "name": "Frozen Coat",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Ice damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Storm Stallion",
      "pl": 10,
      "size": "Large",
      "origin": "Elemental",
      "damage_type": "Lightning",
      "look": "A dappled stallion with lightning running along its mane and a whinny like a thunderclap.",
      "features": [
        {
          "name": "Static Coat",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Lightning damage.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Thunder Whinny",
          "type": "Action",
          "range": "Short",
          "effect": "Each creature within short range makes a Physical check or takes [[1d6]] Lightning damage and gains the Deaf condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": "Lightning"
        }
      ]
    },
    {
      "name": "Mana Colt",
      "pl": 5,
      "size": "Medium",
      "origin": "Pure",
      "look": "A young horse with a faintly glowing coat that nuzzles at charged items.",
      "features": [
        {
          "name": "Mana Hooves",
          "type": "Passive",
          "range": "",
          "effect": "A creature hit by its Slam loses 1 Mana.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Clockwork Steed",
      "pl": 10,
      "size": "Large",
      "origin": "Tech",
      "look": "A horse of jointed brass with a boiler in its chest and a saddle bolted to its back.",
      "features": [
        {
          "name": "Servo Frame",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed. Does not breathe.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Tireless",
          "type": "Passive",
          "range": "",
          "effect": "Immune to the Exhaustion condition.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Rune Stallion",
      "pl": 9,
      "size": "Large",
      "origin": "Arcane",
      "look": "A white stallion with glowing script down its legs, leaving glyphs in the dust.",
      "features": [
        {
          "name": "Runic Barding",
          "type": "Passive",
          "range": "",
          "effect": "Advantage on checks against spells.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Phantom Hoofbeats",
          "type": "Half Action",
          "range": "",
          "effect": "Teleport up to 20 ft to an unoccupied space you can see. A rider comes with it.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Crystalmane",
      "pl": 9,
      "size": "Large",
      "origin": "Crystal",
      "look": "A grey horse with a mane of clear crystal that throws rainbows on the ground.",
      "features": [
        {
          "name": "Crystal Hide",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Shattering Hooves",
          "type": "Half Action",
          "range": "",
          "effect": "After a Slam hits, the target gains the Bleeding condition.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Wild Mustang",
      "pl": 6,
      "size": "Large",
      "origin": "Chaos",
      "look": "A rolling-eyed horse that has never been ridden and never will be.",
      "features": [
        {
          "name": "Bucking Fury",
          "type": "Action",
          "range": "",
          "effect": "Move up to 20 ft in a straight line. Each creature in the path makes an Agility check or gains the Prone condition.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Unbroken",
          "type": "Passive",
          "range": "",
          "effect": "Immune to the Charmed condition.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Hourglass Mare",
      "pl": 9,
      "size": "Large",
      "origin": "Chrono",
      "look": "A mare of silver sand and cracked glass, her gait uneven by a heartbeat.",
      "features": [
        {
          "name": "Quickened Stride",
          "type": "Half Action",
          "range": "",
          "effect": "Move up to 20 ft.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Lagging Step",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Spirit check or gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Pale Steed",
      "pl": 9,
      "size": "Large",
      "origin": "Death",
      "damage_type": "Eclipse",
      "look": "A horse of bare ribs and ragged hide, its mane a rotting banner.",
      "features": [
        {
          "name": "Undeath",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Eclipse damage. Does not breathe, eat or sleep. Immune to the Exhaustion condition.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Dread Whinny",
          "type": "Action",
          "range": "Short",
          "effect": "Each enemy within short range makes a Spirit check or gains the Fear condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Unicorn",
      "pl": 10,
      "size": "Large",
      "origin": "Divine",
      "damage_type": "Solar",
      "look": "A white horse with a single spiral horn that glows with warm, soft light.",
      "features": [
        {
          "name": "Pure Mane",
          "type": "Passive",
          "range": "",
          "effect": "Immune to the Fear and Charmed conditions.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Healing Horn",
          "type": "Action",
          "range": "Short",
          "effect": "One ally within short range regains [[1d6]] healing.",
          "duration": "",
          "damage": "Healing"
        }
      ],
      "emoji": "🦄"
    },
    {
      "name": "Drakehorse",
      "pl": 10,
      "size": "Large",
      "origin": "Dragon",
      "damage_type": "Acid",
      "look": "A horse with scaled haunches and a drake's head, smoke trailing from its nostrils.",
      "features": [
        {
          "name": "Drake Scales",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Acid Breath",
          "type": "Action",
          "range": "Short",
          "effect": "Short range cone. Each creature in it makes a Physical check or takes [[1d6]] Acid damage.",
          "duration": "",
          "damage": "Acid"
        }
      ],
      "emoji": "🐉"
    },
    {
      "name": "Eightfoot Mare",
      "pl": 9,
      "size": "Large",
      "origin": "Malform",
      "look": "A horse with eight legs and a gait that never quite matches itself.",
      "features": [
        {
          "name": "Extra Legs",
          "type": "Passive",
          "range": "",
          "effect": "Immune to the Prone condition.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Second Kick",
          "type": "Off-Action",
          "range": "Reach",
          "effect": "Kick a creature within reach for [[1d4]] Impact damage.",
          "duration": "",
          "damage": "Impact"
        }
      ]
    },
    {
      "name": "Starless Mare",
      "pl": 9,
      "size": "Large",
      "origin": "Void",
      "look": "A horse of black with no eyes, her hooves making no sound on the road.",
      "features": [
        {
          "name": "Silent Hooves",
          "type": "Passive",
          "range": "",
          "effect": "Makes no sound. Immune to the Deaf condition.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Blackout Gallop",
          "type": "Action",
          "range": "",
          "effect": "Move up to 30 ft in a straight line. Each creature in the path makes an Observation check or gains the Blind condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Nightmare Steed",
      "pl": 10,
      "size": "Large",
      "origin": "Vozian",
      "damage_type": "Vozian",
      "look": "A black horse with a burning mane and eyes like coals in a cold grate.",
      "features": [
        {
          "name": "Corrupt Hooves",
          "type": "Passive",
          "range": "",
          "effect": "Its Slam deals Vozian damage.",
          "duration": "",
          "damage": "Vozian"
        },
        {
          "name": "Dread Charge",
          "type": "Action",
          "range": "",
          "effect": "Move up to 30 ft in a straight line. Each enemy in the path makes a Spirit check or gains the Fear condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    }
  ]
}
```

## Shark

New Nature base Shark. Swims only (walk 0, swim 60) and has the Water Bound Passive.

| Name | PL | Size | Origin | Look | Features |
|---|---|---|---|---|---|
| Reef Shark | 3 | Small | Nature | A small, quick shark with dark tips on its fins that haunts the shallows. | Size only |
| Shark | 5 | Medium | Nature | A grey, torpedo-shaped hunter with a mouth full of rows. | Size only |
| Great White | 9 | Large | Nature | A white-bellied giant with a mouth like a doorway and an eye that shows nothing. | Size only |
| Megalodon | 15 | Giant | Nature | A shark longer than a ship, with teeth the length of a sword. | Size only |
| Cinder Shark | 7 | Medium | Elemental | A black shark with a hide of cooling lava that boils the water around it. | Boiling Hide (Passive), Steam Burst (Action) |
| Glacier Shark | 7 | Medium | Elemental | A pale shark with a hide of rime that carries slush and ice floes in its wake. | Floe Bite (Half Action), Frozen Hide (Passive) |
| Storm Shark | 8 | Large | Elemental | A bristling shark whose fins flicker with blue arcs, the water around it hissing. | Static Hide (Passive), Arc Surge (Action) |
| Mana Shark | 6 | Medium | Pure | A shark with pale, glowing gill slits that drinks from enchanted wrecks. | Mana Bite (Passive) |
| Hull Shark | 9 | Large | Tech | A shark of riveted plates with a propeller where its tail should be. | Servo Frame (Passive), Torpedo Run (Action) |
| Rune Shark | 7 | Medium | Arcane | A shark with luminous script around its gills and fins. | Runic Hide (Passive), Tide Call (Action) |
| Glassfin Shark | 7 | Medium | Crystal | A shark with fins of clear crystal that cut the water without a ripple. | Crystal Hide (Passive), Razor Fins (Passive) |
| Maelstrom Shark | 6 | Medium | Chaos | A shark that circles in a whirlpool of its own making, never twice in the same direction. | Wild Current (Action) |
| Ebb Shark | 7 | Medium | Chrono | A shark that arrives just after the tide turns and leaves just before it does. | Ebb and Flow (Half Action), Slow Tide (Action) |
| Drowned Shark | 6 | Medium | Death | A shark of bare vertebrae and ragged fins, trailing weed like a shroud. | Undeath (Passive), Drowning Touch (Half Action) |
| Pilgrim Shark | 7 | Medium | Divine | A pale shark with a gold band about its dorsal fin that swims alongside the lost. | Pure Waters (Passive), Blessed Wake (Action) |
| Sea Drake | 10 | Large | Dragon | A shark with scaled flanks and a drake's frill, steam rising where its snout breaks the surface. | Drake Scales (Passive), Boiling Breath (Action) |
| Many-Jaw Shark | 7 | Medium | Malform | A shark with a second set of jaws jutting from behind its gills. | Extra Jaws (Off-Action), Mutant Hardiness (Passive) |
| Abyssal Shark | 9 | Large | Void | A shark from the lightless deep, with no eyes and a mouth like a drain. | Deep Dark (Passive), Pressure Maw (Action) |
| Siren Shark | 7 | Medium | Vozian | A black shark with ember eyes whose hum drifts across the water like a lullaby. | Corrupt Bite (Passive), Honeyed Hum (Action) |

```json
{
  "name": "Shark",
  "_group": "Predator",
  "origin": "Nature",
  "size": "Medium",
  "rarity": "common",
  "environment": "Water",
  "behavior": "Aggressive",
  "description": "A sleek sea hunter that tastes blood from a mile away.",
  "lore": "Sailors say a shark knows when a ship is sinking. The truth is they only follow the smell.",
  "motivation": "Hunting and feeding",
  "pl": 5,
  "check_physical": 4,
  "check_mental": 0,
  "walk": 0,
  "fly": 0,
  "swim": 60,
  "climb": 0,
  "melee_attack": {
    "name": "Bite (NPC, Medium)",
    "equipped": true,
    "damage": "1d6",
    "damage_type": "Piercing"
  },
  "ranged_attack": {
    "name": "",
    "equipped": false,
    "damage": "",
    "damage_type": ""
  },
  "spell": {
    "name": "",
    "equipped": false,
    "damage": "",
    "damage_type": ""
  },
  "features": [
    {
      "name": "Water Bound",
      "type": "Passive",
      "range": "",
      "effect": "Moves only through water.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Blood Scent",
      "type": "Passive",
      "range": "",
      "effect": "Advantage on Observation checks to find creatures with the Bleeding condition.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Thrash",
      "type": "Half Action",
      "range": "",
      "effect": "After a Bite hits, the target makes a Physical check or gains the Bleeding condition.",
      "duration": "",
      "damage": ""
    }
  ],
  "art": "",
  "emoji": "🦈",
  "variations": [
    {
      "name": "Reef Shark",
      "pl": 3,
      "size": "Small",
      "origin": "Nature",
      "look": "A small, quick shark with dark tips on its fins that haunts the shallows."
    },
    {
      "name": "Shark",
      "pl": 5,
      "size": "Medium",
      "origin": "Nature",
      "look": "A grey, torpedo-shaped hunter with a mouth full of rows."
    },
    {
      "name": "Great White",
      "pl": 9,
      "size": "Large",
      "origin": "Nature",
      "look": "A white-bellied giant with a mouth like a doorway and an eye that shows nothing."
    },
    {
      "name": "Megalodon",
      "pl": 15,
      "size": "Giant",
      "origin": "Nature",
      "look": "A shark longer than a ship, with teeth the length of a sword."
    },
    {
      "name": "Cinder Shark",
      "pl": 7,
      "size": "Medium",
      "origin": "Elemental",
      "damage_type": "Fire",
      "look": "A black shark with a hide of cooling lava that boils the water around it.",
      "features": [
        {
          "name": "Boiling Hide",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Fire damage.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Steam Burst",
          "type": "Action",
          "range": "Short",
          "effect": "Each creature within short range makes a Physical check or takes [[1d6]] Fire damage.",
          "duration": "",
          "damage": "Fire"
        }
      ]
    },
    {
      "name": "Glacier Shark",
      "pl": 7,
      "size": "Medium",
      "origin": "Elemental",
      "damage_type": "Ice",
      "look": "A pale shark with a hide of rime that carries slush and ice floes in its wake.",
      "features": [
        {
          "name": "Floe Bite",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits, the target makes a Survival check or gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": "Ice"
        },
        {
          "name": "Frozen Hide",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Ice damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Storm Shark",
      "pl": 8,
      "size": "Large",
      "origin": "Elemental",
      "damage_type": "Lightning",
      "look": "A bristling shark whose fins flicker with blue arcs, the water around it hissing.",
      "features": [
        {
          "name": "Static Hide",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Lightning damage.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Arc Surge",
          "type": "Action",
          "range": "Short",
          "effect": "Each creature within short range makes a Physical check or takes [[1d6]] Lightning damage.",
          "duration": "",
          "damage": "Lightning"
        }
      ]
    },
    {
      "name": "Mana Shark",
      "pl": 6,
      "size": "Medium",
      "origin": "Pure",
      "look": "A shark with pale, glowing gill slits that drinks from enchanted wrecks.",
      "features": [
        {
          "name": "Mana Bite",
          "type": "Passive",
          "range": "",
          "effect": "A creature hit by its Bite loses 1 Mana.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Hull Shark",
      "pl": 9,
      "size": "Large",
      "origin": "Tech",
      "look": "A shark of riveted plates with a propeller where its tail should be.",
      "features": [
        {
          "name": "Servo Frame",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed. Does not breathe.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Torpedo Run",
          "type": "Action",
          "range": "",
          "effect": "Swim up to 30 ft in a straight line. Each creature in the path makes an Agility check or takes [[1d6]] Impact damage.",
          "duration": "",
          "damage": "Impact"
        }
      ]
    },
    {
      "name": "Rune Shark",
      "pl": 7,
      "size": "Medium",
      "origin": "Arcane",
      "look": "A shark with luminous script around its gills and fins.",
      "features": [
        {
          "name": "Runic Hide",
          "type": "Passive",
          "range": "",
          "effect": "Advantage on checks against spells.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Tide Call",
          "type": "Action",
          "range": "Short",
          "effect": "Each creature within short range makes a Strength check or is pushed 10 ft.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Glassfin Shark",
      "pl": 7,
      "size": "Medium",
      "origin": "Crystal",
      "look": "A shark with fins of clear crystal that cut the water without a ripple.",
      "features": [
        {
          "name": "Crystal Hide",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Razor Fins",
          "type": "Passive",
          "range": "Melee",
          "effect": "A creature that hits it with a melee attack takes 1 Piercing damage.",
          "duration": "",
          "damage": "Piercing"
        }
      ]
    },
    {
      "name": "Maelstrom Shark",
      "pl": 6,
      "size": "Medium",
      "origin": "Chaos",
      "look": "A shark that circles in a whirlpool of its own making, never twice in the same direction.",
      "features": [
        {
          "name": "Wild Current",
          "type": "Action",
          "range": "Short",
          "effect": "Each creature within short range makes a Strength check or is pushed 10 ft in a direction the Narrator chooses at random.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Ebb Shark",
      "pl": 7,
      "size": "Medium",
      "origin": "Chrono",
      "look": "A shark that arrives just after the tide turns and leaves just before it does.",
      "features": [
        {
          "name": "Ebb and Flow",
          "type": "Half Action",
          "range": "",
          "effect": "Swim back to where it started its turn.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Slow Tide",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Spirit check or gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Drowned Shark",
      "pl": 6,
      "size": "Medium",
      "origin": "Death",
      "damage_type": "Eclipse",
      "look": "A shark of bare vertebrae and ragged fins, trailing weed like a shroud.",
      "features": [
        {
          "name": "Undeath",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Eclipse damage. Does not breathe, eat or sleep.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Drowning Touch",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits, the target makes a Physical check or gains the Coughing condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Pilgrim Shark",
      "pl": 7,
      "size": "Medium",
      "origin": "Divine",
      "damage_type": "Solar",
      "look": "A pale shark with a gold band about its dorsal fin that swims alongside the lost.",
      "features": [
        {
          "name": "Pure Waters",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Toxic damage and the Coughing condition.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Blessed Wake",
          "type": "Action",
          "range": "Short",
          "effect": "One ally within short range regains [[1d6]] healing.",
          "duration": "",
          "damage": "Healing"
        }
      ]
    },
    {
      "name": "Sea Drake",
      "pl": 10,
      "size": "Large",
      "origin": "Dragon",
      "damage_type": "Fire",
      "look": "A shark with scaled flanks and a drake's frill, steam rising where its snout breaks the surface.",
      "features": [
        {
          "name": "Drake Scales",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Boiling Breath",
          "type": "Action",
          "range": "Short",
          "effect": "Short range cone. Each creature in it makes a Physical check or takes [[1d6]] Fire damage.",
          "duration": "",
          "damage": "Fire"
        }
      ],
      "emoji": "🐉"
    },
    {
      "name": "Many-Jaw Shark",
      "pl": 7,
      "size": "Medium",
      "origin": "Malform",
      "look": "A shark with a second set of jaws jutting from behind its gills.",
      "features": [
        {
          "name": "Extra Jaws",
          "type": "Off-Action",
          "range": "Reach",
          "effect": "Bite a creature within reach for [[1d4]] Piercing damage.",
          "duration": "",
          "damage": "Piercing"
        },
        {
          "name": "Mutant Hardiness",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Toxic damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Abyssal Shark",
      "pl": 9,
      "size": "Large",
      "origin": "Void",
      "look": "A shark from the lightless deep, with no eyes and a mouth like a drain.",
      "features": [
        {
          "name": "Deep Dark",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Ice damage and the Blind condition.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Pressure Maw",
          "type": "Action",
          "range": "Reach",
          "effect": "One creature within reach makes a Physical check or gains the Exposed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Siren Shark",
      "pl": 7,
      "size": "Medium",
      "origin": "Vozian",
      "damage_type": "Vozian",
      "look": "A black shark with ember eyes whose hum drifts across the water like a lullaby.",
      "features": [
        {
          "name": "Corrupt Bite",
          "type": "Passive",
          "range": "",
          "effect": "Its Bite deals Vozian damage.",
          "duration": "",
          "damage": "Vozian"
        },
        {
          "name": "Honeyed Hum",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Spirit check or gains the Charmed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    }
  ]
}
```
