# Draft review list: creature families 3 (2026-12-16)

Nothing in this file is in the data yet. This is the third batch after `docs/drafts/creature-families-2026-12-16.md` (Bird, Snake, Boar, Wolf) and follows the same format and rules: each family is a base creature, size variations, Elemental variations, then one variation per other origin. Each variation stores only what differs from the base. Base features are shared, and a variation feature with the same name replaces the base one. Features are typed (Action, Half Action, Off-Action, Passive, Special), have no auras (anything aura-like is an Action lasting until the end of its next turn), and natural weapon damage follows the size (Small 1d4, Medium 1d6, Large and Giant 2d6 Reach). Armor is flat, repaired, never healed. Undead are immune to Eclipse and use the Undeath wording from Grave Hound.

How to approve: tick the box, and write any change in a line under it. Changes by name (rename a variation, move a PL) are fine.

Notes for applying: legacy single-feature fields are left out of the base entries. Each variation carries a `look` line. `emoji` sits on the family and on variations that are a different creature (only the Kraken here). Crab, Crocodile and Octopus swim; the Bee flies. Group names (`Aquatic`, `Reptile`, `Insect`) are suggestions. There is no stinger weapon in `data/weapons.json`, so the Bee attacks with `Bite (NPC, Small)` (Piercing) and the stinger is flavor. The Scorpion and Bee stay apart from the Spider, Termite, Beetle and Centipede: the Scorpion is an armored Slowing poisoner, the Bee is a hive defender with a Swarm size variation and a Queen that summons it.

## Checklist

- [ ] Approve Crab (19 variations)
- [ ] Approve Crocodile (19 variations)
- [ ] Approve Scorpion (19 variations)
- [ ] Approve Bee (19 variations)
- [ ] Approve Octopus (19 variations)

## Crab

Base Nature Crab, an armored Pinning shore guard. Swims.

| Name | PL | Size | Origin | Look | Features |
|---|---|---|---|---|---|
| Fiddler Crab | 1 | Tiny | Nature | A thumb-sized crab that waves one oversized claw at anything that comes near. | Size only |
| Rock Crab | 3 | Small | Nature | A palm-wide crab the color of wet stone, wedged into a crack with only its claws showing. | Size only |
| Great Crab | 9 | Large | Nature | A crab as wide as a cart, with claws that can snap an oar or a leg. | Size only |
| Titan Crab | 15 | Giant | Nature | A crab the size of a hill, its shell crusted with barnacles and the ribs of wrecked ships. | Size only |
| Magma Crab | 6 | Medium | Elemental | A crab of cooled black rock with glowing seams, hissing steam in the surf. | Scalding Spray (Action), Molten Shell (Passive) |
| Rime Crab | 6 | Medium | Elemental | A crab in a shell of frost-white ice, trailing cold mist across the sand. | Frostbite Grip (Half Action), Ice Shell (Passive) |
| Spark Crab | 5 | Small | Elemental | A crab whose claws crackle with blue sparks whenever they click. | Arc Snap (Action), Insulated Shell (Passive) |
| Mana Crab | 5 | Small | Pure | A crab whose shell shimmers with loose mana. | Mana Pinch (Passive) |
| Rivet Crab | 7 | Medium | Tech | A crab of riveted plates with hydraulic pincers venting steam. | Servo Shell (Passive), Vice Claw (Action) |
| Rune Crab | 6 | Small | Arcane | A crab with glowing runes etched across its shell. | Rune Bolt (Action) |
| Geode Crab | 7 | Medium | Crystal | A crab of rough grey stone that cracks open to show glittering crystal. | Shard Shell (Action) |
| Mad Crab | 5 | Small | Chaos | A crab that scuttles in loops, one claw huge and one tiny, snapping at nothing. | Frenzied Scuttle (Half Action), Muddle Snap (Action) |
| Hourglass Crab | 7 | Medium | Chrono | A crab whose shell is an hourglass of sand falling upward, claws snapping a moment too early. | Slow Sand (Action), Backstep (Half Action) |
| Bone Crab | 5 | Small | Death | A crab of bleached bone with a hollow shell and dark, wet eyes. | Undeath (Passive), Clattering Dread (Action) |
| Pilgrim Crab | 6 | Medium | Divine | A hermit crab carrying a shell carved like a tiny shrine, ringed in soft light. | Blessed Shell (Passive), Mending Light (Action) |
| Drake Crab | 9 | Medium | Dragon | A crab with a ridged, scaled shell and a smoking throat behind its mouthparts. | Scaled Hide (Passive), Ember Breath (Action) |
| Many-Claw Crab | 6 | Medium | Malform | A crab with six claws of mismatched sizes, each grasping on its own. | Grasping Claws (Action), Mutant Hardiness (Passive) |
| Hollow Crab | 6 | Medium | Void | A crab-shaped hole in the shallows, its edges drinking the light. | Silent Scuttle (Passive), Drinking Dark (Action) |
| Tally Crab | 7 | Medium | Vozian | A crab with ember eyes that clicks out a count of every debt owed to it. | Tally Claw (Half Action), Sweet Click (Action) |

```json
{
  "name": "Crab",
  "_group": "Aquatic",
  "origin": "Nature",
  "size": "Small",
  "rarity": "common",
  "environment": "Prime",
  "behavior": "Territorial",
  "description": "A broad-shelled scuttler that guards its patch of shore with raised claws.",
  "lore": "Every tide pool has a crab that thinks it owns it. Most are right.",
  "motivation": "Guarding its burrow and its stretch of shore",
  "pl": 3,
  "check_physical": 3,
  "check_mental": 1,
  "walk": 20,
  "fly": 0,
  "swim": 20,
  "climb": 0,
  "melee_attack": {
    "name": "Claw (NPC, Small)",
    "equipped": true,
    "damage": "1d4",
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
      "name": "Hard Shell",
      "type": "Passive",
      "range": "",
      "effect": "Armor [[PL]]. Armor is repaired, never healed.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Pincer Grip",
      "type": "Half Action",
      "range": "",
      "effect": "After a Claw hits, the target makes a Physical check or gains the Pinned condition until the end of its next turn.",
      "duration": "Until end of its next turn",
      "damage": ""
    }
  ],
  "art": "",
  "emoji": "🦀",
  "variations": [
    {
      "name": "Fiddler Crab",
      "pl": 1,
      "size": "Tiny",
      "look": "A thumb-sized crab that waves one oversized claw at anything that comes near."
    },
    {
      "name": "Rock Crab",
      "pl": 3,
      "size": "Small",
      "look": "A palm-wide crab the color of wet stone, wedged into a crack with only its claws showing."
    },
    {
      "name": "Great Crab",
      "pl": 9,
      "size": "Large",
      "look": "A crab as wide as a cart, with claws that can snap an oar or a leg."
    },
    {
      "name": "Titan Crab",
      "pl": 15,
      "size": "Giant",
      "look": "A crab the size of a hill, its shell crusted with barnacles and the ribs of wrecked ships."
    },
    {
      "name": "Magma Crab",
      "pl": 6,
      "size": "Medium",
      "origin": "Elemental",
      "damage_type": "Fire",
      "look": "A crab of cooled black rock with glowing seams, hissing steam in the surf.",
      "features": [
        {
          "name": "Scalding Spray",
          "type": "Action",
          "range": "Short",
          "effect": "Short range cone. Each creature in it makes a Agility check or takes [[1d6]] Fire damage.",
          "duration": "",
          "damage": "Fire"
        },
        {
          "name": "Molten Shell",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Fire damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Rime Crab",
      "pl": 6,
      "size": "Medium",
      "origin": "Elemental",
      "damage_type": "Ice",
      "look": "A crab in a shell of frost-white ice, trailing cold mist across the sand.",
      "features": [
        {
          "name": "Frostbite Grip",
          "type": "Half Action",
          "range": "",
          "effect": "After a Claw hits, the target makes a Physical check or gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Ice Shell",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Ice damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Spark Crab",
      "pl": 5,
      "size": "Small",
      "origin": "Elemental",
      "damage_type": "Lightning",
      "look": "A crab whose claws crackle with blue sparks whenever they click.",
      "features": [
        {
          "name": "Arc Snap",
          "type": "Action",
          "range": "Reach",
          "effect": "One creature within reach makes an Agility check or takes [[1d6]] Lightning damage.",
          "duration": "",
          "damage": "Lightning"
        },
        {
          "name": "Insulated Shell",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Lightning damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Mana Crab",
      "pl": 5,
      "size": "Small",
      "origin": "Pure",
      "look": "A crab whose shell shimmers with loose mana.",
      "features": [
        {
          "name": "Mana Pinch",
          "type": "Passive",
          "range": "",
          "effect": "A creature hit by its Claw loses 1 Mana.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Rivet Crab",
      "pl": 7,
      "size": "Medium",
      "origin": "Tech",
      "look": "A crab of riveted plates with hydraulic pincers venting steam.",
      "features": [
        {
          "name": "Servo Shell",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed. Does not breathe.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Vice Claw",
          "type": "Action",
          "range": "Reach",
          "effect": "One creature within reach makes a Physical check or gains the Constrained condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Rune Crab",
      "pl": 6,
      "size": "Small",
      "origin": "Arcane",
      "look": "A crab with glowing runes etched across its shell.",
      "features": [
        {
          "name": "Rune Bolt",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Spirit check or takes [[1d6]] Psychic damage.",
          "duration": "",
          "damage": "Psychic"
        }
      ]
    },
    {
      "name": "Geode Crab",
      "pl": 7,
      "size": "Medium",
      "origin": "Crystal",
      "look": "A crab of rough grey stone that cracks open to show glittering crystal.",
      "features": [
        {
          "name": "Shard Shell",
          "type": "Action",
          "range": "",
          "effect": "Until the end of its next turn, a creature that hits it in melee takes [[1d4]] Piercing damage.",
          "duration": "Until end of its next turn",
          "damage": "Piercing"
        }
      ]
    },
    {
      "name": "Mad Crab",
      "pl": 5,
      "size": "Small",
      "origin": "Chaos",
      "look": "A crab that scuttles in loops, one claw huge and one tiny, snapping at nothing.",
      "features": [
        {
          "name": "Frenzied Scuttle",
          "type": "Half Action",
          "range": "",
          "effect": "Walk up to 20 ft in a random direction. Its next Claw attack this turn has Advantage.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Muddle Snap",
          "type": "Action",
          "range": "Reach",
          "effect": "One creature within reach makes a Spirit check or gains the Confused condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Hourglass Crab",
      "pl": 7,
      "size": "Medium",
      "origin": "Chrono",
      "look": "A crab whose shell is an hourglass of sand falling upward, claws snapping a moment too early.",
      "features": [
        {
          "name": "Slow Sand",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Spirit check or gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Backstep",
          "type": "Half Action",
          "range": "",
          "effect": "Walk back to where it stood at the start of its turn.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Bone Crab",
      "pl": 5,
      "size": "Small",
      "origin": "Death",
      "damage_type": "Eclipse",
      "look": "A crab of bleached bone with a hollow shell and dark, wet eyes.",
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
          "name": "Clattering Dread",
          "type": "Action",
          "range": "Short",
          "effect": "Each enemy within short range makes a Spirit check or gains the Fear condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Pilgrim Crab",
      "pl": 6,
      "size": "Medium",
      "origin": "Divine",
      "damage_type": "Solar",
      "look": "A hermit crab carrying a shell carved like a tiny shrine, ringed in soft light.",
      "features": [
        {
          "name": "Blessed Shell",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed. Immune to the Fear condition.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Mending Light",
          "type": "Action",
          "range": "Short",
          "effect": "One ally within short range regains [[1d6]] healing.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Drake Crab",
      "pl": 9,
      "size": "Medium",
      "origin": "Dragon",
      "look": "A crab with a ridged, scaled shell and a smoking throat behind its mouthparts.",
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
          "name": "Ember Breath",
          "type": "Action",
          "range": "Short",
          "effect": "Short range cone. Each creature in it makes a Physical check or takes [[1d6]] Fire damage.",
          "duration": "",
          "damage": "Fire"
        }
      ]
    },
    {
      "name": "Many-Claw Crab",
      "pl": 6,
      "size": "Medium",
      "origin": "Malform",
      "look": "A crab with six claws of mismatched sizes, each grasping on its own.",
      "features": [
        {
          "name": "Grasping Claws",
          "type": "Action",
          "range": "Reach",
          "effect": "Each creature within reach makes an Agility check or gains the Pinned condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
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
      "name": "Hollow Crab",
      "pl": 6,
      "size": "Medium",
      "origin": "Void",
      "look": "A crab-shaped hole in the shallows, its edges drinking the light.",
      "features": [
        {
          "name": "Silent Scuttle",
          "type": "Passive",
          "range": "",
          "effect": "Makes no sound and leaves no tracks. Immune to Thunder damage and the Deaf condition.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Drinking Dark",
          "type": "Action",
          "range": "Short",
          "effect": "Each creature within short range makes an Observation check or gains the Blind condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Tally Crab",
      "pl": 7,
      "size": "Medium",
      "origin": "Vozian",
      "damage_type": "Vozian",
      "look": "A crab with ember eyes that clicks out a count of every debt owed to it.",
      "features": [
        {
          "name": "Tally Claw",
          "type": "Half Action",
          "range": "",
          "effect": "After a Claw hits, the target makes a Spirit check or gains the Exposed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Sweet Click",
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

## Crocodile

Base Nature Crocodile, a water ambusher that pins with its jaws. Swims.

| Name | PL | Size | Origin | Look | Features |
|---|---|---|---|---|---|
| Hatchling | 2 | Small | Nature | A forearm-long crocodile with a yellow stripe and a surprisingly serious bite. | Size only |
| Crocodile | 5 | Medium | Nature | A green-grey reptile as long as a rowboat, only its eyes and nostrils above the water. | Size only |
| Great Crocodile | 9 | Large | Nature | A scarred old crocodile as long as a barge, with a jaw that closes on a horse. | Size only |
| Titan Caiman | 15 | Giant | Nature | A drowned-log shape the size of a ship, said to be older than the town on its bank. | Size only |
| Glacier Croc | 8 | Large | Elemental | A crocodile in a hide of pale blue ice, breathing frost over the shallows. | Frozen Hide (Passive), Ice Snap (Half Action) |
| Storm Gator | 7 | Medium | Elemental | A gator with a thunderhead glowing under its scales, the water around it prickling. | Charged Water (Action), Storm Hide (Passive) |
| Vitriol Croc | 6 | Medium | Elemental | A crocodile with green froth on its jaws and pitted, smoking mud where it has been. | Acid Spit (Action), Etched Hide (Passive) |
| Mana Croc | 6 | Medium | Pure | A crocodile whose scales shimmer as if lit from within by loose mana. | Mana Bite (Passive) |
| Dredger Croc | 8 | Large | Tech | A crocodile of riveted steel plate with a propeller tail and a bolted jaw. | Servo Frame (Passive), Hydro Thruster (Half Action) |
| Rune Croc | 7 | Medium | Arcane | A crocodile with glowing runes along its spine that flare as it submerges. | Veiled Depths (Action), Arcane Eye (Passive) |
| Quartz Croc | 8 | Large | Crystal | A crocodile whose back is a ridge of raw quartz spines. | Quartz Plates (Passive), Shard Back (Action) |
| Madjaw | 6 | Medium | Chaos | A crocodile with a crooked second jaw hinged where it should not be, laughing like a drowning man. | Wild Laugh (Action), Thrash (Half Action) |
| Aeon Croc | 7 | Large | Chrono | A crocodile with weathered scales older than the river and eyes that show a moment not yet here. | Slow Water (Action), Ancient Eyes (Passive) |
| Mummy Croc | 6 | Medium | Death | A crocodile of dry bandaged hide and a black tongue, risen from a temple pool. | Undeath (Passive), Dry Wrappings (Passive) |
| Temple Croc | 7 | Large | Divine | A gilded crocodile kept in a temple pool, its scales ringed in soft light. | Sacred Judgment (Action), Pure Scales (Passive) |
| Drake Croc | 10 | Large | Dragon | A crocodile with swept-back horns and scales to the snout, venting smoke from its nostrils. | Scaled Hide (Passive), Ember Breath (Action) |
| Twin-Head Gator | 7 | Medium | Malform | A gator with a second head grown from its shoulder, snapping on its own. | Twin Jaws (Half Action), Mutant Hardiness (Passive) |
| Black-Water Croc | 7 | Large | Void | A crocodile of still black water with no eyes and a mouth that holds only dark. | Swallowing Dark (Action), Silent Wake (Passive) |
| Toll Croc | 8 | Large | Vozian | A crocodile with ember eyes that waits at the ford and names its price. | Toll Mark (Half Action), Fair Offer (Action) |

```json
{
  "name": "Crocodile",
  "_group": "Reptile",
  "origin": "Nature",
  "size": "Medium",
  "rarity": "common",
  "environment": "Prime",
  "behavior": "Territorial",
  "description": "A low, armored river hunter that waits half-sunk for anything that comes to drink.",
  "lore": "The river is calm right up to the moment it is not. The crocodile has been there the whole time.",
  "motivation": "Ambushing prey at the water's edge",
  "pl": 5,
  "check_physical": 5,
  "check_mental": 1,
  "walk": 20,
  "fly": 0,
  "swim": 40,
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
      "name": "Hidden (Water)",
      "type": "Special",
      "range": "",
      "effect": "If you remain motionless in or on water, creatures cannot distinguish you from the environment without succeeding on an Observation check.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Clamp Jaws",
      "type": "Half Action",
      "range": "",
      "effect": "After a Bite hits, the target makes a Physical check or gains the Pinned condition until the end of its next turn.",
      "duration": "Until end of its next turn",
      "damage": ""
    }
  ],
  "art": "",
  "emoji": "🐊",
  "variations": [
    {
      "name": "Hatchling",
      "pl": 2,
      "size": "Small",
      "look": "A forearm-long crocodile with a yellow stripe and a surprisingly serious bite."
    },
    {
      "name": "Crocodile",
      "pl": 5,
      "size": "Medium",
      "look": "A green-grey reptile as long as a rowboat, only its eyes and nostrils above the water."
    },
    {
      "name": "Great Crocodile",
      "pl": 9,
      "size": "Large",
      "look": "A scarred old crocodile as long as a barge, with a jaw that closes on a horse."
    },
    {
      "name": "Titan Caiman",
      "pl": 15,
      "size": "Giant",
      "look": "A drowned-log shape the size of a ship, said to be older than the town on its bank."
    },
    {
      "name": "Glacier Croc",
      "pl": 8,
      "size": "Large",
      "origin": "Elemental",
      "damage_type": "Ice",
      "look": "A crocodile in a hide of pale blue ice, breathing frost over the shallows.",
      "features": [
        {
          "name": "Frozen Hide",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed. Immune to Ice damage.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Ice Snap",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits, the target makes a Physical check or gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Storm Gator",
      "pl": 7,
      "size": "Medium",
      "origin": "Elemental",
      "damage_type": "Lightning",
      "look": "A gator with a thunderhead glowing under its scales, the water around it prickling.",
      "features": [
        {
          "name": "Charged Water",
          "type": "Action",
          "range": "Short",
          "effect": "Each creature in water within short range makes a Physical check or takes [[1d6]] Lightning damage.",
          "duration": "",
          "damage": "Lightning"
        },
        {
          "name": "Storm Hide",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Lightning damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Vitriol Croc",
      "pl": 6,
      "size": "Medium",
      "origin": "Elemental",
      "damage_type": "Acid",
      "look": "A crocodile with green froth on its jaws and pitted, smoking mud where it has been.",
      "features": [
        {
          "name": "Acid Spit",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes an Agility check or takes [[1d6]] Acid damage.",
          "duration": "",
          "damage": "Acid"
        },
        {
          "name": "Etched Hide",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Acid damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Mana Croc",
      "pl": 6,
      "size": "Medium",
      "origin": "Pure",
      "look": "A crocodile whose scales shimmer as if lit from within by loose mana.",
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
      "name": "Dredger Croc",
      "pl": 8,
      "size": "Large",
      "origin": "Tech",
      "look": "A crocodile of riveted steel plate with a propeller tail and a bolted jaw.",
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
          "name": "Hydro Thruster",
          "type": "Half Action",
          "range": "",
          "effect": "Gain 20 ft of swim speed until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Rune Croc",
      "pl": 7,
      "size": "Medium",
      "origin": "Arcane",
      "look": "A crocodile with glowing runes along its spine that flare as it submerges.",
      "features": [
        {
          "name": "Veiled Depths",
          "type": "Action",
          "range": "",
          "effect": "Gain the Invisible condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Arcane Eye",
          "type": "Passive",
          "range": "Short",
          "effect": "Can see creatures with the Invisible condition within short range.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Quartz Croc",
      "pl": 8,
      "size": "Large",
      "origin": "Crystal",
      "look": "A crocodile whose back is a ridge of raw quartz spines.",
      "features": [
        {
          "name": "Quartz Plates",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Shard Back",
          "type": "Action",
          "range": "",
          "effect": "Until the end of its next turn, a creature that hits it in melee takes [[1d4]] Piercing damage.",
          "duration": "Until end of its next turn",
          "damage": "Piercing"
        }
      ]
    },
    {
      "name": "Madjaw",
      "pl": 6,
      "size": "Medium",
      "origin": "Chaos",
      "look": "A crocodile with a crooked second jaw hinged where it should not be, laughing like a drowning man.",
      "features": [
        {
          "name": "Wild Laugh",
          "type": "Action",
          "range": "Short",
          "effect": "Each enemy within short range makes a Spirit check or gains the Confused condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Thrash",
          "type": "Half Action",
          "range": "",
          "effect": "Walk or swim up to 15 ft in a random direction. Its next Bite attack this turn has Advantage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Aeon Croc",
      "pl": 7,
      "size": "Large",
      "origin": "Chrono",
      "look": "A crocodile with weathered scales older than the river and eyes that show a moment not yet here.",
      "features": [
        {
          "name": "Slow Water",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Spirit check or gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Ancient Eyes",
          "type": "Passive",
          "range": "",
          "effect": "Advantage on Observation checks.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Mummy Croc",
      "pl": 6,
      "size": "Medium",
      "origin": "Death",
      "damage_type": "Eclipse",
      "look": "A crocodile of dry bandaged hide and a black tongue, risen from a temple pool.",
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
          "name": "Dry Wrappings",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Temple Croc",
      "pl": 7,
      "size": "Large",
      "origin": "Divine",
      "damage_type": "Solar",
      "look": "A gilded crocodile kept in a temple pool, its scales ringed in soft light.",
      "features": [
        {
          "name": "Sacred Judgment",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Spirit check or gains the Stunned condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Pure Scales",
          "type": "Passive",
          "range": "",
          "effect": "Immune to the Fear and Charmed conditions.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Drake Croc",
      "pl": 10,
      "size": "Large",
      "origin": "Dragon",
      "look": "A crocodile with swept-back horns and scales to the snout, venting smoke from its nostrils.",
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
          "name": "Ember Breath",
          "type": "Action",
          "range": "Short",
          "effect": "Short range cone. Each creature in it makes a Physical check or takes [[1d6]] Fire damage.",
          "duration": "",
          "damage": "Fire"
        }
      ]
    },
    {
      "name": "Twin-Head Gator",
      "pl": 7,
      "size": "Medium",
      "origin": "Malform",
      "look": "A gator with a second head grown from its shoulder, snapping on its own.",
      "features": [
        {
          "name": "Twin Jaws",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits, a second head bites the same target, who makes a Survival check or gains the Bleeding condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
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
      "name": "Black-Water Croc",
      "pl": 7,
      "size": "Large",
      "origin": "Void",
      "look": "A crocodile of still black water with no eyes and a mouth that holds only dark.",
      "features": [
        {
          "name": "Swallowing Dark",
          "type": "Action",
          "range": "Short",
          "effect": "Each creature within short range makes an Observation check or gains the Blind condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Silent Wake",
          "type": "Passive",
          "range": "",
          "effect": "Makes no sound. Immune to Thunder damage and the Deaf condition.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Toll Croc",
      "pl": 8,
      "size": "Large",
      "origin": "Vozian",
      "damage_type": "Vozian",
      "look": "A crocodile with ember eyes that waits at the ford and names its price.",
      "features": [
        {
          "name": "Toll Mark",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits, the target gains the Exposed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Fair Offer",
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

## Scorpion

Base Nature Scorpion, an armored desert poisoner that Slows. Distinct from the existing Insect entries.

| Name | PL | Size | Origin | Look | Features |
|---|---|---|---|---|---|
| Scorplet | 1 | Tiny | Nature | A finger-length scorpion, pale as bone, that clings to the underside of rocks. | Size only |
| Scorpion | 3 | Small | Nature | A palm-sized desert scorpion with a pale shell and a tail held high. | Size only |
| Great Scorpion | 9 | Large | Nature | A scorpion as long as a spear, its tail striking over the heads of a caravan guard. | Size only |
| Titan Scorpion | 15 | Giant | Nature | A black-shelled titan that rises out of a dune with a tail like a siege engine. | Size only |
| Cinder Scorpion | 6 | Medium | Elemental | A scorpion of dark ash-crust with an ember glow under its seams. | Searing Sting (Action), Cinder Shell (Passive) |
| Frost Scorpion | 6 | Medium | Elemental | A scorpion of clear blue ice, its tail dripping cold. | Rime Sting (Half Action), Ice Shell (Passive) |
| Thunder Scorpion | 7 | Medium | Elemental | A scorpion whose tail cracks like a whip, a rumble following each strike. | Thunder Tail (Action), Rumbling Shell (Passive) |
| Mana Scorpion | 5 | Small | Pure | A scorpion with a faintly glowing tail tip. | Mana Sting (Passive) |
| Clockwork Scorpion | 7 | Medium | Tech | A scorpion of brass plates with a pneumatic tail and a ticking engine under its shell. | Servo Frame (Passive), Piston Sting (Action) |
| Rune Scorpion | 6 | Small | Arcane | A scorpion with glowing runes down the length of its tail. | Rune Tail (Action), Sigil Shell (Passive) |
| Glass Scorpion | 7 | Medium | Crystal | A scorpion of clear glass whose faceted tail throws light in every direction. | Glass Carapace (Passive), Refracted Light (Action) |
| Two-Tail Scorpion | 6 | Medium | Chaos | A scorpion with a tail on each end, each as eager as the other. | Wild Venom (Action) |
| Sandglass Scorpion | 7 | Medium | Chrono | A scorpion with a sandglass in its tail where the sand falls upward. | Time Venom (Action), Rewind Scuttle (Half Action) |
| Grave Scorpion | 5 | Small | Death | A scorpion of yellowed bone with a cold glow in its sockets. | Undeath (Passive), Wasting Sting (Half Action) |
| Sun Scorpion | 7 | Medium | Divine | A golden scorpion in a halo of heat shimmer, its tail like a bright needle. | Judging Sting (Action), Pure Chitin (Passive) |
| Wyrm Scorpion | 10 | Large | Dragon | A scorpion with scaled pincers and a smoking tail, its stinger glowing like a coal. | Scaled Hide (Passive), Ember Breath (Action) |
| Seven-Tail Scorpion | 6 | Medium | Malform | A scorpion with seven tails, each tipped with a stinger and each jerking on its own. | Stinger Barrage (Action), Mutant Hardiness (Passive) |
| Hollow Scorpion | 6 | Medium | Void | A scorpion outline in empty air, its tail drawing the light into a point. | Slip Between (Action), Silent Scuttle (Passive) |
| Contract Scorpion | 7 | Medium | Vozian | A scorpion with ember eyes and a stinger that drips as if it signs a name. | Contract Sting (Half Action), Honeyed Warning (Action) |

```json
{
  "name": "Scorpion",
  "_group": "Insect",
  "origin": "Nature",
  "size": "Small",
  "rarity": "common",
  "environment": "Prime",
  "behavior": "Territorial",
  "description": "A pale armored hunter with raised pincers and a curled tail.",
  "lore": "The desert hides things under every stone. The scorpion is the one that hides back.",
  "motivation": "Hunting from a burrow in the sand",
  "pl": 3,
  "check_physical": 3,
  "check_mental": 1,
  "walk": 30,
  "fly": 0,
  "swim": 0,
  "climb": 0,
  "melee_attack": {
    "name": "Claw (NPC, Small)",
    "equipped": true,
    "damage": "1d4",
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
      "name": "Chitin",
      "type": "Passive",
      "range": "",
      "effect": "Armor [[PL]]. Armor is repaired, never healed.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Venom Sting",
      "type": "Half Action",
      "range": "",
      "effect": "After a Claw hits, the target makes a Survival check or takes [[1d4]] Toxic damage and gains the Slowed condition until the end of its next turn.",
      "duration": "Until end of its next turn",
      "damage": "Toxic"
    }
  ],
  "art": "",
  "emoji": "🦂",
  "variations": [
    {
      "name": "Scorplet",
      "pl": 1,
      "size": "Tiny",
      "look": "A finger-length scorpion, pale as bone, that clings to the underside of rocks."
    },
    {
      "name": "Scorpion",
      "pl": 3,
      "size": "Small",
      "look": "A palm-sized desert scorpion with a pale shell and a tail held high."
    },
    {
      "name": "Great Scorpion",
      "pl": 9,
      "size": "Large",
      "look": "A scorpion as long as a spear, its tail striking over the heads of a caravan guard."
    },
    {
      "name": "Titan Scorpion",
      "pl": 15,
      "size": "Giant",
      "look": "A black-shelled titan that rises out of a dune with a tail like a siege engine."
    },
    {
      "name": "Cinder Scorpion",
      "pl": 6,
      "size": "Medium",
      "origin": "Elemental",
      "damage_type": "Fire",
      "look": "A scorpion of dark ash-crust with an ember glow under its seams.",
      "features": [
        {
          "name": "Searing Sting",
          "type": "Action",
          "range": "Reach",
          "effect": "One creature within reach makes an Agility check or takes [[1d6]] Fire damage.",
          "duration": "",
          "damage": "Fire"
        },
        {
          "name": "Cinder Shell",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Fire damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Frost Scorpion",
      "pl": 6,
      "size": "Medium",
      "origin": "Elemental",
      "damage_type": "Ice",
      "look": "A scorpion of clear blue ice, its tail dripping cold.",
      "features": [
        {
          "name": "Rime Sting",
          "type": "Half Action",
          "range": "",
          "effect": "After a Claw hits, the target makes a Physical check or gains the Pinned condition until the end of its next turn, frozen to the ground.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Ice Shell",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Ice damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Thunder Scorpion",
      "pl": 7,
      "size": "Medium",
      "origin": "Elemental",
      "damage_type": "Thunder",
      "look": "A scorpion whose tail cracks like a whip, a rumble following each strike.",
      "features": [
        {
          "name": "Thunder Tail",
          "type": "Action",
          "range": "Reach",
          "effect": "Each creature within reach makes a Physical check or takes [[1d6]] Thunder damage and gains the Deaf condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": "Thunder"
        },
        {
          "name": "Rumbling Shell",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Thunder damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Mana Scorpion",
      "pl": 5,
      "size": "Small",
      "origin": "Pure",
      "look": "A scorpion with a faintly glowing tail tip.",
      "features": [
        {
          "name": "Mana Sting",
          "type": "Passive",
          "range": "",
          "effect": "A creature hit by its Claw loses 1 Mana.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Clockwork Scorpion",
      "pl": 7,
      "size": "Medium",
      "origin": "Tech",
      "look": "A scorpion of brass plates with a pneumatic tail and a ticking engine under its shell.",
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
          "name": "Piston Sting",
          "type": "Action",
          "range": "Reach",
          "effect": "One creature within reach makes a Physical check or gains the Prone condition.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Rune Scorpion",
      "pl": 6,
      "size": "Small",
      "origin": "Arcane",
      "look": "A scorpion with glowing runes down the length of its tail.",
      "features": [
        {
          "name": "Rune Tail",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Spirit check or takes [[1d6]] Psychic damage.",
          "duration": "",
          "damage": "Psychic"
        },
        {
          "name": "Sigil Shell",
          "type": "Passive",
          "range": "",
          "effect": "Immune to the Confused condition.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Glass Scorpion",
      "pl": 7,
      "size": "Medium",
      "origin": "Crystal",
      "look": "A scorpion of clear glass whose faceted tail throws light in every direction.",
      "features": [
        {
          "name": "Glass Carapace",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Refracted Light",
          "type": "Action",
          "range": "Short",
          "effect": "Each creature within short range makes an Observation check or gains the Blind condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Two-Tail Scorpion",
      "pl": 6,
      "size": "Medium",
      "origin": "Chaos",
      "look": "A scorpion with a tail on each end, each as eager as the other.",
      "features": [
        {
          "name": "Wild Venom",
          "type": "Action",
          "range": "Reach",
          "effect": "One creature within reach makes a Survival check. On a failure, roll [[1d4]]: 1 Slowed, 2 Confused, 3 Blind, 4 Fear, until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Sandglass Scorpion",
      "pl": 7,
      "size": "Medium",
      "origin": "Chrono",
      "look": "A scorpion with a sandglass in its tail where the sand falls upward.",
      "features": [
        {
          "name": "Time Venom",
          "type": "Action",
          "range": "Reach",
          "effect": "One creature within reach makes a Spirit check or gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Rewind Scuttle",
          "type": "Half Action",
          "range": "",
          "effect": "Walk back to where it stood at the start of its turn.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Grave Scorpion",
      "pl": 5,
      "size": "Small",
      "origin": "Death",
      "damage_type": "Eclipse",
      "look": "A scorpion of yellowed bone with a cold glow in its sockets.",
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
          "name": "Wasting Sting",
          "type": "Half Action",
          "range": "",
          "effect": "After a Claw hits, the target makes a Survival check or gains the Bleeding condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Sun Scorpion",
      "pl": 7,
      "size": "Medium",
      "origin": "Divine",
      "damage_type": "Solar",
      "look": "A golden scorpion in a halo of heat shimmer, its tail like a bright needle.",
      "features": [
        {
          "name": "Judging Sting",
          "type": "Action",
          "range": "Reach",
          "effect": "One creature within reach makes a Spirit check or takes [[1d6]] Solar damage.",
          "duration": "",
          "damage": "Solar"
        },
        {
          "name": "Pure Chitin",
          "type": "Passive",
          "range": "",
          "effect": "Immune to the Fear and Charmed conditions.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Wyrm Scorpion",
      "pl": 10,
      "size": "Large",
      "origin": "Dragon",
      "look": "A scorpion with scaled pincers and a smoking tail, its stinger glowing like a coal.",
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
          "name": "Ember Breath",
          "type": "Action",
          "range": "Short",
          "effect": "Short range cone. Each creature in it makes a Physical check or takes [[1d6]] Fire damage.",
          "duration": "",
          "damage": "Fire"
        }
      ]
    },
    {
      "name": "Seven-Tail Scorpion",
      "pl": 6,
      "size": "Medium",
      "origin": "Malform",
      "look": "A scorpion with seven tails, each tipped with a stinger and each jerking on its own.",
      "features": [
        {
          "name": "Stinger Barrage",
          "type": "Action",
          "range": "Reach",
          "effect": "Each creature within reach makes an Agility check or takes [[1d4]] Toxic damage.",
          "duration": "",
          "damage": "Toxic"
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
      "name": "Hollow Scorpion",
      "pl": 6,
      "size": "Medium",
      "origin": "Void",
      "look": "A scorpion outline in empty air, its tail drawing the light into a point.",
      "features": [
        {
          "name": "Slip Between",
          "type": "Action",
          "range": "",
          "effect": "Gain the Intangible condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Silent Scuttle",
          "type": "Passive",
          "range": "",
          "effect": "Makes no sound. Immune to Thunder damage and the Deaf condition.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Contract Scorpion",
      "pl": 7,
      "size": "Medium",
      "origin": "Vozian",
      "damage_type": "Vozian",
      "look": "A scorpion with ember eyes and a stinger that drips as if it signs a name.",
      "features": [
        {
          "name": "Contract Sting",
          "type": "Half Action",
          "range": "",
          "effect": "After a Claw hits, the target gains the Exposed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Honeyed Warning",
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

## Bee

Base Nature Bee, a hive defender that flies. The Bee Swarm uses the Swarm wording from the Spiderlings, and the Queen summons it.

| Name | PL | Size | Origin | Look | Features |
|---|---|---|---|---|---|
| Bee Swarm | 3 | Tiny | Nature | A humming cloud of bees that moves as one. | Swarm (Passive), Stinging Cloud (Action) |
| Worker Bee | 3 | Small | Nature | A fur-banded bee the size of a fist, flying low and fast. | Size only |
| Giant Bee | 5 | Medium | Nature | A bee as large as a hound, its stinger as long as a dagger. | Size only |
| Queen Bee | 9 | Large | Nature | A pale, heavy queen attended by a cloud of workers, her stinger dripping gold. | Summon Bee Swarm (PL 9) (Action), Royal Pheromone (Action) |
| Cinder Bee | 5 | Small | Elemental | A bee of glowing amber with sparks falling from its wings. | Scorching Sting (Half Action), Burning Wings (Passive) |
| Frost Bee | 5 | Small | Elemental | A pale bee trailing a cold breath, honey frozen on its legs. | Numbing Sting (Half Action), Winter Hive (Passive) |
| Storm Bee | 6 | Small | Elemental | A bee with a charge crawling over its fur, its buzz crackling like a struck wire. | Arc Buzz (Action), Storm Fur (Passive) |
| Mana Bee | 5 | Small | Pure | A bee dusted with glowing pollen of loose mana. | Mana Sting (Passive), Mana Honey (Action) |
| Drone Bee | 7 | Small | Tech | A bee of brass and glass with a rotor hum and a single needle. | Servo Frame (Passive), Swarm Relay (Action) |
| Rune Bee | 6 | Small | Arcane | A bee with glowing runes on its abdomen, humming a spell. | Humming Hex (Action), Spell Hum (Action) |
| Amber Bee | 6 | Small | Crystal | A bee set in living amber, its wings still beating inside the glass. | Amber Shell (Passive), Sticky Amber (Action) |
| Mad Hive Bee | 5 | Small | Chaos | A bee that buzzes backward and stings its own hive. | Wild Buzz (Action), Erratic Flight (Half Action) |
| Hour Bee | 6 | Small | Chrono | A bee with a sundial pattern on its back, its buzz ticking out of step. | Slow Honey (Action), Quickened Buzz (Half Action) |
| Carrion Bee | 5 | Small | Death | A bee with a skull pattern on its glossy black husk, the hive spilling out of a ribcage. | Undeath (Passive), Death's-Head Drone (Action) |
| Sunhoney Bee | 6 | Small | Divine | A golden bee ringed in soft light, leaving drops of honey that mend. | Healing Honey (Action), Blessed Hive (Passive) |
| Wyrm Bee | 9 | Medium | Dragon | A bee as big as a hound with scaled wings and a throat that smokes between buzzes. | Scaled Hide (Passive), Ember Breath (Action) |
| Wrongbee | 6 | Small | Malform | A bee with a stinger at both ends and wings that grew from the wrong side. | Second Sting (Half Action), Mutant Hardiness (Passive) |
| Hollow Bee | 6 | Small | Void | A bee-shaped gap in the air that hums at a pitch you feel rather than hear. | Hollow Hum (Action), Silent Wings (Passive) |
| Honeyed Pact Bee | 7 | Small | Vozian | A bee dripping dark red nectar that pools into whispered promises. | Sweet Offer (Action), Pact Sting (Half Action) |

```json
{
  "name": "Bee",
  "_group": "Insect",
  "origin": "Nature",
  "size": "Small",
  "rarity": "common",
  "environment": "Prime, Fey",
  "behavior": "Aggressive",
  "description": "A fur-banded flyer the size of a fist that defends its hive without fear.",
  "lore": "A hive is one mind in a thousand bodies. Where there is one bee, the rest are listening.",
  "motivation": "Defending the hive",
  "pl": 3,
  "check_physical": 2,
  "check_mental": 1,
  "walk": 10,
  "fly": 40,
  "swim": 0,
  "climb": 0,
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
      "name": "Venomous Sting",
      "type": "Half Action",
      "range": "",
      "effect": "After a Bite hits, the target makes a Survival check or takes [[1d4]] Toxic damage.",
      "duration": "",
      "damage": "Toxic"
    },
    {
      "name": "Hive Mind",
      "type": "Passive",
      "range": "Reach",
      "effect": "+1 to attacks for each ally within reach of the target.",
      "duration": "",
      "damage": ""
    }
  ],
  "art": "",
  "emoji": "🐝",
  "variations": [
    {
      "name": "Bee Swarm",
      "pl": 3,
      "size": "Tiny",
      "look": "A humming cloud of bees that moves as one.",
      "features": [
        {
          "name": "Swarm",
          "type": "Passive",
          "range": "Reach",
          "effect": "One token is the whole swarm. It fills a reach range area and can move through other creatures. Immune to the Prone, Pinned and Constrained conditions. Single-target attacks deal half damage to it; area attacks deal full damage. Below half health, its attacks deal half damage.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Stinging Cloud",
          "type": "Action",
          "range": "Reach",
          "effect": "Each creature within reach makes an Agility check or takes [[1d4]] Piercing damage.",
          "duration": "",
          "damage": "Piercing"
        }
      ]
    },
    {
      "name": "Worker Bee",
      "pl": 3,
      "size": "Small",
      "look": "A fur-banded bee the size of a fist, flying low and fast."
    },
    {
      "name": "Giant Bee",
      "pl": 5,
      "size": "Medium",
      "look": "A bee as large as a hound, its stinger as long as a dagger."
    },
    {
      "name": "Queen Bee",
      "pl": 9,
      "size": "Large",
      "look": "A pale, heavy queen attended by a cloud of workers, her stinger dripping gold.",
      "features": [
        {
          "name": "Summon Bee Swarm (PL 9)",
          "type": "Action",
          "range": "",
          "effect": "summon [[1d4]] PL3 [Bee Swarm]",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Royal Pheromone",
          "type": "Action",
          "range": "Short",
          "effect": "Each ally within short range gains +1 to attacks until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Cinder Bee",
      "pl": 5,
      "size": "Small",
      "origin": "Elemental",
      "damage_type": "Fire",
      "look": "A bee of glowing amber with sparks falling from its wings.",
      "features": [
        {
          "name": "Scorching Sting",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits, the target takes [[1d4]] Fire damage.",
          "duration": "",
          "damage": "Fire"
        },
        {
          "name": "Burning Wings",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Fire damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Frost Bee",
      "pl": 5,
      "size": "Small",
      "origin": "Elemental",
      "damage_type": "Ice",
      "look": "A pale bee trailing a cold breath, honey frozen on its legs.",
      "features": [
        {
          "name": "Numbing Sting",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits, the target makes a Physical check or gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Winter Hive",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Ice damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Storm Bee",
      "pl": 6,
      "size": "Small",
      "origin": "Elemental",
      "damage_type": "Lightning",
      "look": "A bee with a charge crawling over its fur, its buzz crackling like a struck wire.",
      "features": [
        {
          "name": "Arc Buzz",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes an Agility check or takes [[1d6]] Lightning damage.",
          "duration": "",
          "damage": "Lightning"
        },
        {
          "name": "Storm Fur",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Lightning damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Mana Bee",
      "pl": 5,
      "size": "Small",
      "origin": "Pure",
      "look": "A bee dusted with glowing pollen of loose mana.",
      "features": [
        {
          "name": "Mana Sting",
          "type": "Passive",
          "range": "",
          "effect": "A creature hit by its Bite loses 1 Mana.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Mana Honey",
          "type": "Action",
          "range": "Reach",
          "effect": "One ally within reach regains 1 Mana.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Drone Bee",
      "pl": 7,
      "size": "Small",
      "origin": "Tech",
      "look": "A bee of brass and glass with a rotor hum and a single needle.",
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
          "name": "Swarm Relay",
          "type": "Action",
          "range": "Long",
          "effect": "Mark a creature within long range. Allies gain +1 to attacks against it until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Rune Bee",
      "pl": 6,
      "size": "Small",
      "origin": "Arcane",
      "look": "A bee with glowing runes on its abdomen, humming a spell.",
      "features": [
        {
          "name": "Humming Hex",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Spirit check or gains the Confused condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Spell Hum",
          "type": "Action",
          "range": "Short",
          "effect": "Each ally within short range gains Advantage on its next spell attack check.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Amber Bee",
      "pl": 6,
      "size": "Small",
      "origin": "Crystal",
      "look": "A bee set in living amber, its wings still beating inside the glass.",
      "features": [
        {
          "name": "Amber Shell",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Sticky Amber",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Physical check or gains the Pinned condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Mad Hive Bee",
      "pl": 5,
      "size": "Small",
      "origin": "Chaos",
      "look": "A bee that buzzes backward and stings its own hive.",
      "features": [
        {
          "name": "Wild Buzz",
          "type": "Action",
          "range": "Short",
          "effect": "Each enemy within short range makes a Spirit check or gains the Confused condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Erratic Flight",
          "type": "Half Action",
          "range": "",
          "effect": "Fly up to 20 ft in a random direction. Its next Bite attack this turn has Advantage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Hour Bee",
      "pl": 6,
      "size": "Small",
      "origin": "Chrono",
      "look": "A bee with a sundial pattern on its back, its buzz ticking out of step.",
      "features": [
        {
          "name": "Slow Honey",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Spirit check or gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Quickened Buzz",
          "type": "Half Action",
          "range": "",
          "effect": "Gain 15 ft of fly speed until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Carrion Bee",
      "pl": 5,
      "size": "Small",
      "origin": "Death",
      "damage_type": "Eclipse",
      "look": "A bee with a skull pattern on its glossy black husk, the hive spilling out of a ribcage.",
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
          "name": "Death's-Head Drone",
          "type": "Action",
          "range": "Short",
          "effect": "Each enemy within short range makes a Spirit check or gains the Fear condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Sunhoney Bee",
      "pl": 6,
      "size": "Small",
      "origin": "Divine",
      "damage_type": "Solar",
      "look": "A golden bee ringed in soft light, leaving drops of honey that mend.",
      "features": [
        {
          "name": "Healing Honey",
          "type": "Action",
          "range": "Short",
          "effect": "One ally within short range regains [[1d6]] healing.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Blessed Hive",
          "type": "Passive",
          "range": "",
          "effect": "Immune to the Fear condition.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Wyrm Bee",
      "pl": 9,
      "size": "Medium",
      "origin": "Dragon",
      "look": "A bee as big as a hound with scaled wings and a throat that smokes between buzzes.",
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
          "name": "Ember Breath",
          "type": "Action",
          "range": "Short",
          "effect": "Short range cone. Each creature in it makes a Physical check or takes [[1d6]] Fire damage.",
          "duration": "",
          "damage": "Fire"
        }
      ]
    },
    {
      "name": "Wrongbee",
      "pl": 6,
      "size": "Small",
      "origin": "Malform",
      "look": "A bee with a stinger at both ends and wings that grew from the wrong side.",
      "features": [
        {
          "name": "Second Sting",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits, another sting hits the same target, who makes a Survival check or gains the Bleeding condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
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
      "name": "Hollow Bee",
      "pl": 6,
      "size": "Small",
      "origin": "Void",
      "look": "A bee-shaped gap in the air that hums at a pitch you feel rather than hear.",
      "features": [
        {
          "name": "Hollow Hum",
          "type": "Action",
          "range": "Short",
          "effect": "Each creature within short range makes a Spirit check or gains the Confused condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Silent Wings",
          "type": "Passive",
          "range": "",
          "effect": "Makes no sound. Immune to Thunder damage and the Deaf condition.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Honeyed Pact Bee",
      "pl": 7,
      "size": "Small",
      "origin": "Vozian",
      "damage_type": "Vozian",
      "look": "A bee dripping dark red nectar that pools into whispered promises.",
      "features": [
        {
          "name": "Sweet Offer",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Spirit check or gains the Charmed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Pact Sting",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits, the target gains the Exposed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    }
  ]
}
```

## Octopus

Base Nature Octopus, an ambusher with ink and constricting arms. Swims. The Giant size variation is the Kraken.

| Name | PL | Size | Origin | Look | Features |
|---|---|---|---|---|---|
| Reef Octopus | 3 | Small | Nature | A fist-sized octopus that changes color faster than the eye can follow. | Size only |
| Octopus | 5 | Medium | Nature | A mottled, eight-armed hunter that pours itself through a crack in the rock. | Size only |
| Great Octopus | 9 | Large | Nature | A cart-sized octopus whose arms could wrap a rowboat. | Size only |
| Kraken | 15 | Giant | Nature | A vast, many-armed horror that rises under a ship and takes it down by the mast. | Tentacle Storm (Action) |
| Storm Octopus | 7 | Medium | Elemental | An octopus lit by blue arcs that crawl along its arms. | Arc Arms (Action), Grounded Skin (Passive) |
| Glacial Octopus | 9 | Large | Elemental | An octopus of pale blue ice, drifting cold currents ahead of it. | Frozen Grasp (Half Action), Ice Skin (Passive) |
| Caustic Octopus | 6 | Medium | Elemental | An octopus with sickly green mottling, its ink hissing where it lands. | Caustic Ink (Action), Etched Skin (Passive) |
| Mana Octopus | 6 | Medium | Pure | An octopus whose suckers glow with a pale, steady light. | Mana Grasp (Passive) |
| Clockwork Octopus | 8 | Medium | Tech | An octopus of jointed cables and plate, each arm ending in a different tool. | Servo Frame (Passive), Tool Arms (Action) |
| Sigil Octopus | 7 | Medium | Arcane | An octopus whose suckers glow with rune patterns that shift as it moves. | Illusory Skin (Action), Rune Lash (Action) |
| Glass Octopus | 7 | Medium | Crystal | A see-through octopus of clear crystal, seen mostly by the light it bends. | Crystal Skin (Passive), Dazzling Arms (Action) |
| Many-Minded Octopus | 7 | Medium | Chaos | An octopus with each arm moving by its own will and an eye in every sucker. | Wild Arms (Action) |
| Tide-Clock Octopus | 7 | Medium | Chrono | An octopus whose arms sweep the water like clock hands, each ticking out of step. | Time Tentacle (Action), Rewind Jet (Half Action) |
| Drowned Horror | 6 | Medium | Death | An octopus of grey, waterlogged flesh trailing weed and drowned hair. | Undeath (Passive), Cold Dread (Action) |
| Pearl Octopus | 7 | Medium | Divine | A pearl-white octopus ringed in soft light, shedding drops that mend. | Healing Tide (Action), Pearl Skin (Passive) |
| Sea-Drake Octopus | 10 | Large | Dragon | An octopus with a scaled mantle and a drake's beaked head, steam curling off its arms. | Scaled Hide (Passive), Steam Breath (Action) |
| Mutant Octopus | 6 | Medium | Malform | An octopus with too many arms, some ending in the wrong things. | Writhing Limbs (Action), Mutant Hardiness (Passive) |
| Starless Octopus | 7 | Large | Void | An octopus-shaped hole in the water, its arms trailing off into the dark. | Undertow (Action), Hollow Hide (Passive) |
| Ink-Contract Octopus | 7 | Medium | Vozian | An octopus with ember-red eyes, each arm holding a scroll of black ink. | Ink Contract (Action), Fine Print (Half Action) |

```json
{
  "name": "Octopus",
  "_group": "Aquatic",
  "origin": "Nature",
  "size": "Medium",
  "rarity": "common",
  "environment": "Prime",
  "behavior": "Solitary",
  "description": "A boneless, eight-armed hunter that melts into the reef until it strikes.",
  "lore": "Sailors say the octopus is the cleverest thing in the sea and the only one that is not afraid of them.",
  "motivation": "Hunting from a den among the rocks",
  "pl": 5,
  "check_physical": 3,
  "check_mental": 3,
  "walk": 10,
  "fly": 0,
  "swim": 40,
  "climb": 20,
  "melee_attack": {
    "name": "Slam (NPC, Medium)",
    "equipped": true,
    "damage": "1d6",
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
      "name": "Hidden (Reef)",
      "type": "Special",
      "range": "",
      "effect": "If you remain motionless in or on rock or coral, creatures cannot distinguish you from the environment without succeeding on an Observation check.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Ink Cloud",
      "type": "Action",
      "range": "Short",
      "effect": "Each creature within short range makes an Observation check or gains the Blind condition until the end of its next turn.",
      "duration": "Until end of its next turn",
      "damage": ""
    },
    {
      "name": "Constricting Arms",
      "type": "Half Action",
      "range": "",
      "effect": "After a Slam hits, the target makes a Physical check or gains the Pinned condition until the end of its next turn.",
      "duration": "Until end of its next turn",
      "damage": ""
    }
  ],
  "art": "",
  "emoji": "🐙",
  "variations": [
    {
      "name": "Reef Octopus",
      "pl": 3,
      "size": "Small",
      "look": "A fist-sized octopus that changes color faster than the eye can follow."
    },
    {
      "name": "Octopus",
      "pl": 5,
      "size": "Medium",
      "look": "A mottled, eight-armed hunter that pours itself through a crack in the rock."
    },
    {
      "name": "Great Octopus",
      "pl": 9,
      "size": "Large",
      "look": "A cart-sized octopus whose arms could wrap a rowboat."
    },
    {
      "name": "Kraken",
      "pl": 15,
      "size": "Giant",
      "look": "A vast, many-armed horror that rises under a ship and takes it down by the mast.",
      "features": [
        {
          "name": "Tentacle Storm",
          "type": "Action",
          "range": "Reach",
          "effect": "Each creature within reach makes an Agility check or gains the Prone condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ],
      "emoji": "🦑"
    },
    {
      "name": "Storm Octopus",
      "pl": 7,
      "size": "Medium",
      "origin": "Elemental",
      "damage_type": "Lightning",
      "look": "An octopus lit by blue arcs that crawl along its arms.",
      "features": [
        {
          "name": "Arc Arms",
          "type": "Action",
          "range": "Reach",
          "effect": "One creature within reach makes an Agility check or takes [[1d6]] Lightning damage.",
          "duration": "",
          "damage": "Lightning"
        },
        {
          "name": "Grounded Skin",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Lightning damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Glacial Octopus",
      "pl": 9,
      "size": "Large",
      "origin": "Elemental",
      "damage_type": "Ice",
      "look": "An octopus of pale blue ice, drifting cold currents ahead of it.",
      "features": [
        {
          "name": "Frozen Grasp",
          "type": "Half Action",
          "range": "",
          "effect": "After a Slam hits, the target makes a Physical check or gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Ice Skin",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Ice damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Caustic Octopus",
      "pl": 6,
      "size": "Medium",
      "origin": "Elemental",
      "damage_type": "Acid",
      "look": "An octopus with sickly green mottling, its ink hissing where it lands.",
      "features": [
        {
          "name": "Caustic Ink",
          "type": "Action",
          "range": "Short",
          "effect": "Each creature within short range makes an Agility check or takes [[1d6]] Acid damage.",
          "duration": "",
          "damage": "Acid"
        },
        {
          "name": "Etched Skin",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Acid damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Mana Octopus",
      "pl": 6,
      "size": "Medium",
      "origin": "Pure",
      "look": "An octopus whose suckers glow with a pale, steady light.",
      "features": [
        {
          "name": "Mana Grasp",
          "type": "Passive",
          "range": "",
          "effect": "A creature hit by its Slam loses 1 Mana.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Clockwork Octopus",
      "pl": 8,
      "size": "Medium",
      "origin": "Tech",
      "look": "An octopus of jointed cables and plate, each arm ending in a different tool.",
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
          "name": "Tool Arms",
          "type": "Action",
          "range": "Reach",
          "effect": "Make an Agility check against a creature within reach. On a success, take one small item that is not equipped.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Sigil Octopus",
      "pl": 7,
      "size": "Medium",
      "origin": "Arcane",
      "look": "An octopus whose suckers glow with rune patterns that shift as it moves.",
      "features": [
        {
          "name": "Illusory Skin",
          "type": "Action",
          "range": "",
          "effect": "Gain the Invisible condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Rune Lash",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Spirit check or takes [[1d6]] Psychic damage.",
          "duration": "",
          "damage": "Psychic"
        }
      ]
    },
    {
      "name": "Glass Octopus",
      "pl": 7,
      "size": "Medium",
      "origin": "Crystal",
      "look": "A see-through octopus of clear crystal, seen mostly by the light it bends.",
      "features": [
        {
          "name": "Crystal Skin",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Dazzling Arms",
          "type": "Action",
          "range": "Short",
          "effect": "Each creature within short range makes an Observation check or gains the Blind condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Many-Minded Octopus",
      "pl": 7,
      "size": "Medium",
      "origin": "Chaos",
      "look": "An octopus with each arm moving by its own will and an eye in every sucker.",
      "features": [
        {
          "name": "Wild Arms",
          "type": "Action",
          "range": "Reach",
          "effect": "Each creature within reach makes a Spirit check or gains the Confused condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Tide-Clock Octopus",
      "pl": 7,
      "size": "Medium",
      "origin": "Chrono",
      "look": "An octopus whose arms sweep the water like clock hands, each ticking out of step.",
      "features": [
        {
          "name": "Time Tentacle",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Spirit check or gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Rewind Jet",
          "type": "Half Action",
          "range": "",
          "effect": "Swim back to where it stood at the start of its turn.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Drowned Horror",
      "pl": 6,
      "size": "Medium",
      "origin": "Death",
      "damage_type": "Eclipse",
      "look": "An octopus of grey, waterlogged flesh trailing weed and drowned hair.",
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
          "name": "Cold Dread",
          "type": "Action",
          "range": "Short",
          "effect": "Each enemy within short range makes a Spirit check or gains the Fear condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Pearl Octopus",
      "pl": 7,
      "size": "Medium",
      "origin": "Divine",
      "damage_type": "Solar",
      "look": "A pearl-white octopus ringed in soft light, shedding drops that mend.",
      "features": [
        {
          "name": "Healing Tide",
          "type": "Action",
          "range": "Short",
          "effect": "One ally within short range regains [[1d6]] healing.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Pearl Skin",
          "type": "Passive",
          "range": "",
          "effect": "Immune to the Fear and Charmed conditions.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Sea-Drake Octopus",
      "pl": 10,
      "size": "Large",
      "origin": "Dragon",
      "look": "An octopus with a scaled mantle and a drake's beaked head, steam curling off its arms.",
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
          "name": "Steam Breath",
          "type": "Action",
          "range": "Short",
          "effect": "Short range cone. Each creature in it makes a Physical check or takes [[1d6]] Fire damage.",
          "duration": "",
          "damage": "Fire"
        }
      ]
    },
    {
      "name": "Mutant Octopus",
      "pl": 6,
      "size": "Medium",
      "origin": "Malform",
      "look": "An octopus with too many arms, some ending in the wrong things.",
      "features": [
        {
          "name": "Writhing Limbs",
          "type": "Action",
          "range": "Reach",
          "effect": "Each creature within reach makes a Physical check or gains the Prone condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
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
      "name": "Starless Octopus",
      "pl": 7,
      "size": "Large",
      "origin": "Void",
      "look": "An octopus-shaped hole in the water, its arms trailing off into the dark.",
      "features": [
        {
          "name": "Undertow",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Physical check or is pulled up to 15 ft toward it and gains the Prone condition.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Hollow Hide",
          "type": "Passive",
          "range": "",
          "effect": "Makes no sound. Immune to Thunder damage and the Deaf condition.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Ink-Contract Octopus",
      "pl": 7,
      "size": "Medium",
      "origin": "Vozian",
      "damage_type": "Vozian",
      "look": "An octopus with ember-red eyes, each arm holding a scroll of black ink.",
      "features": [
        {
          "name": "Ink Contract",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Spirit check or gains the Charmed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Fine Print",
          "type": "Half Action",
          "range": "",
          "effect": "After a Slam hits, the target gains the Exposed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    }
  ]
}
```

