# Draft review list: creature families by origin (2026-12-16)

**Applied 2026-12-16: all four families approved and merged into `data/monsterbook.json` (Ice Bird and Suffocating Serpent merged in as variations).** This file is now a record. Each family follows the Wolf entry in `data/monsterbook.json`: a base creature, size variations, then one variation per origin. Each variation stores only what differs from the base. Base features are shared, and a variation feature with the same name replaces the base one. Features are typed (Action, Half Action, Off-Action, Passive, Special), have no auras (anything aura-like is an Action lasting until the end of its next turn), and natural weapon damage follows the size (Small 1d4, Medium 1d6, Large and Giant 2d6 Reach). Armor is flat, repaired, never healed. Undead are immune to Eclipse and use the Undeath wording from Grave Hound.

How to approve: tick the box, and write any change in a line under it. Changes by name (rename a variation, move a PL) are fine.

Notes for applying: legacy single-feature fields (`feature_name` and friends) are left out of the base entries and a later session fills them from the first feature. Existing text with a broken apostrophe (Suffocating Serpent) is fixed in the drafts. Each variation carries a `look` line. `emoji` sits on the family and on variations that are a different creature.

## Checklist

- [x] Approve Bird (19 variations)
- [x] Approve Snake (20 variations)
- [x] Approve Boar (19 variations)
- [x] Approve Wolf (7 variations)

## Bird

Base Nature Bird. Sizes plus origin variations. Ice Bird is the existing monster, merged in as its Elemental Ice variation.

| Name | PL | Size | Origin | Look | Features |
|---|---|---|---|---|---|
| Songbird | 1 | Tiny | Nature | A palm-sized bird that sings at dawn and scatters at any shadow. | Size only |
| Hawk | 3 | Small | Nature | A broad-winged hunter that watches from the thermals. | Size only |
| Great Eagle | 9 | Large | Nature | A wingspan wider than a wagon and talons that lift sheep. | Size only |
| Roc | 15 | Giant | Nature | A storm-dark bird that nests on mountaintops and carries off cattle, and sometimes ships. | Size only |
| Ice Bird | 3 | Small | Elemental | A small bird of pale blue ice, trailing frost from its wings. | Frozen Gust (Action), Cold Snap (Special), Ice Form (Action), Frozen Pack Hunter (Passive) |
| Ember Hawk | 6 | Medium | Elemental | A hawk with a core of embers, shedding sparks as it banks. | Flame Dive (Action), Burning Feathers (Passive) |
| Thunderbird | 10 | Large | Elemental | A vast bird with storm cloud wings, lightning crawling along its feathers. | Thunderclap (Action), Storm Wings (Passive) |
| Mana Kite | 5 | Small | Pure | A kite whose feathers glow faintly with loose mana. | Mana Peck (Passive) |
| Scrap Falcon | 7 | Small | Tech | A falcon of bolted plates and a single red lens for an eye. | Servo Frame (Passive), Target Lock (Action) |
| Arcane Owl | 6 | Small | Arcane | An owl with glowing runes etched into the underside of its wings. | Arcane Eye (Passive), Spell Hoot (Action) |
| Crystal Jay | 6 | Small | Crystal | A jay whose crest and tail are faceted glass that scatters light. | Prism Flash (Action) |
| Mad Magpie | 5 | Small | Chaos | A magpie with mismatched eyes that cackles at nothing and steals anything shiny. | Wild Cackle (Action), Snatch (Action) |
| Cuckoo of Hours | 6 | Small | Chrono | A cuckoo with a clock face for a breast, ticking out of step with the world. | Stolen Moment (Action), Rewind Flight (Half Action) |
| Grave Crow | 5 | Small | Death | A crow of bare bone and wet black feathers, eyes burning cold. | Undeath (Passive), Omen of Death (Action) |
| Dawn Dove | 5 | Small | Divine | A white dove ringed in soft light that calms whatever it passes. | Healing Coo (Action), Pure Feathers (Passive) |
| Drakewing | 9 | Medium | Dragon | A hawk-sized drake with scaled wings and a smoking throat. | Scaled Hide (Passive), Ember Breath (Action) |
| Wrongwing | 6 | Small | Malform | A gull with too many joints in its wings and a beak that will not close. | Acid Retch (Action), Mutant Hardiness (Passive) |
| Hush Owl | 6 | Small | Void | A pale owl with a dark hole where its face should be. It makes no sound. | Silent Wings (Passive), Swallow Sound (Action) |
| Pact Raven | 6 | Small | Vozian | A raven with ember eyes that speaks in a voice the listener loves. | Whispered Bargain (Action), Pact Mark (Half Action) |

```json
{
  "name": "Bird",
  "_group": "Predator",
  "origin": "Nature",
  "size": "Small",
  "rarity": "common",
  "environment": "Prime",
  "behavior": "Solitary",
  "description": "A sharp-eyed hunter of the open sky.",
  "lore": "Every road has birds watching it. Most are only birds.",
  "motivation": "Hunting from above",
  "pl": 3,
  "check_physical": 1,
  "check_mental": 2,
  "walk": 5,
  "fly": 40,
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
      "name": "Keen Eyes",
      "type": "Passive",
      "range": "",
      "effect": "Advantage on Observation checks.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Dive",
      "type": "Half Action",
      "range": "",
      "effect": "Fly at least 20 ft straight toward a creature. Its next Claw attack this turn has Advantage.",
      "duration": "",
      "damage": ""
    }
  ],
  "art": "",
  "emoji": "🐦",
  "variations": [
    {
      "name": "Songbird",
      "pl": 1,
      "size": "Tiny",
      "look": "A palm-sized bird that sings at dawn and scatters at any shadow.",
      "emoji": "🐤"
    },
    {
      "name": "Hawk",
      "pl": 3,
      "size": "Small",
      "look": "A broad-winged hunter that watches from the thermals.",
      "emoji": "🦅"
    },
    {
      "name": "Great Eagle",
      "pl": 9,
      "size": "Large",
      "look": "A wingspan wider than a wagon and talons that lift sheep.",
      "emoji": "🦅"
    },
    {
      "name": "Roc",
      "pl": 15,
      "size": "Giant",
      "look": "A storm-dark bird that nests on mountaintops and carries off cattle, and sometimes ships.",
      "emoji": "🦅"
    },
    {
      "name": "Ice Bird",
      "pl": 3,
      "size": "Small",
      "origin": "Elemental",
      "look": "A small bird of pale blue ice, trailing frost from its wings.",
      "rarity": "uncommon",
      "environment": "Prime, Void",
      "behavior": "Trickster",
      "motivation": "Hunting from the cold sky",
      "check_physical": 0,
      "check_mental": 3,
      "walk": 5,
      "fly": 40,
      "spell": {
        "name": "Ice Shard",
        "equipped": true,
        "damage": "1d6",
        "damage_type": "Ice"
      },
      "features": [
        {
          "name": "Frozen Gust",
          "type": "Action",
          "range": "Short",
          "effect": "As an action, create a frozen gust of wind in a short range cone. Creatures in the area take [[PL]] Ice damage and gain the Slowed condition. Creatures may prevent both the damage and condition with a successful Survival check.",
          "duration": "Until end of its next turn",
          "damage": "Ice"
        },
        {
          "name": "Cold Snap",
          "type": "Special",
          "range": "Melee",
          "effect": "When hit with a melee attack, the attacker takes 1 Ice damage as razor-sharp ice feathers explode outward.",
          "duration": "",
          "damage": "Ice"
        },
        {
          "name": "Ice Form",
          "type": "Action",
          "range": "",
          "effect": "As an action become translucent ice and gain the Invisible condition until the end of your next turn",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Frozen Pack Hunter",
          "type": "Passive",
          "range": "Reach",
          "effect": "Gain +1 to checks and damage per ally within short range of a target",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Ember Hawk",
      "pl": 6,
      "size": "Medium",
      "origin": "Elemental",
      "damage_type": "Fire",
      "look": "A hawk with a core of embers, shedding sparks as it banks.",
      "features": [
        {
          "name": "Flame Dive",
          "type": "Action",
          "range": "",
          "effect": "Fly up to 30 ft in a straight line. Each creature in the line makes an Agility check or takes [[1d6]] Fire damage.",
          "duration": "",
          "damage": "Fire"
        },
        {
          "name": "Burning Feathers",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Fire damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Thunderbird",
      "pl": 10,
      "size": "Large",
      "origin": "Elemental",
      "look": "A vast bird with storm cloud wings, lightning crawling along its feathers.",
      "features": [
        {
          "name": "Thunderclap",
          "type": "Action",
          "range": "Short",
          "effect": "Each creature within short range makes a Physical check or takes [[1d6]] Thunder damage and gains the Deaf condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": "Thunder"
        },
        {
          "name": "Storm Wings",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Lightning and Thunder damage.",
          "duration": "",
          "damage": ""
        }
      ],
      "emoji": "🦅"
    },
    {
      "name": "Mana Kite",
      "pl": 5,
      "size": "Small",
      "origin": "Pure",
      "look": "A kite whose feathers glow faintly with loose mana.",
      "features": [
        {
          "name": "Mana Peck",
          "type": "Passive",
          "range": "",
          "effect": "A creature hit by its Claw loses 1 Mana.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Scrap Falcon",
      "pl": 7,
      "size": "Small",
      "origin": "Tech",
      "look": "A falcon of bolted plates and a single red lens for an eye.",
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
          "name": "Target Lock",
          "type": "Action",
          "range": "Long",
          "effect": "Mark a creature within long range. Allies gain +1 to attacks against it until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Arcane Owl",
      "pl": 6,
      "size": "Small",
      "origin": "Arcane",
      "look": "An owl with glowing runes etched into the underside of its wings.",
      "features": [
        {
          "name": "Arcane Eye",
          "type": "Passive",
          "range": "Short",
          "effect": "Can see creatures with the Invisible condition within short range.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Spell Hoot",
          "type": "Action",
          "range": "Short",
          "effect": "Each ally within short range gains Advantage on its next spell attack check.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ],
      "emoji": "🦉"
    },
    {
      "name": "Crystal Jay",
      "pl": 6,
      "size": "Small",
      "origin": "Crystal",
      "look": "A jay whose crest and tail are faceted glass that scatters light.",
      "features": [
        {
          "name": "Prism Flash",
          "type": "Action",
          "range": "Short",
          "effect": "Each creature within short range makes an Observation check or gains the Blind condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Mad Magpie",
      "pl": 5,
      "size": "Small",
      "origin": "Chaos",
      "look": "A magpie with mismatched eyes that cackles at nothing and steals anything shiny.",
      "features": [
        {
          "name": "Wild Cackle",
          "type": "Action",
          "range": "Short",
          "effect": "Each enemy within short range makes a Spirit check or gains the Confused condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Snatch",
          "type": "Action",
          "range": "Reach",
          "effect": "Make an Agility check against a creature within reach. On a success, take one small item that is not equipped.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Cuckoo of Hours",
      "pl": 6,
      "size": "Small",
      "origin": "Chrono",
      "look": "A cuckoo with a clock face for a breast, ticking out of step with the world.",
      "features": [
        {
          "name": "Stolen Moment",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Spirit check or gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Rewind Flight",
          "type": "Half Action",
          "range": "",
          "effect": "Fly back to where it stood at the start of its turn.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Grave Crow",
      "pl": 5,
      "size": "Small",
      "origin": "Death",
      "damage_type": "Eclipse",
      "look": "A crow of bare bone and wet black feathers, eyes burning cold.",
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
          "name": "Omen of Death",
          "type": "Action",
          "range": "Short",
          "effect": "Each enemy within short range makes a Spirit check or gains the Fear condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ],
      "emoji": "🐦‍⬛"
    },
    {
      "name": "Dawn Dove",
      "pl": 5,
      "size": "Small",
      "origin": "Divine",
      "look": "A white dove ringed in soft light that calms whatever it passes.",
      "features": [
        {
          "name": "Healing Coo",
          "type": "Action",
          "range": "Short",
          "effect": "One ally within short range regains [[1d6]] healing.",
          "duration": "",
          "damage": "Healing"
        },
        {
          "name": "Pure Feathers",
          "type": "Passive",
          "range": "",
          "effect": "Immune to the Fear and Charmed conditions.",
          "duration": "",
          "damage": ""
        }
      ],
      "emoji": "🕊️"
    },
    {
      "name": "Drakewing",
      "pl": 9,
      "size": "Medium",
      "origin": "Dragon",
      "damage_type": "Fire",
      "look": "A hawk-sized drake with scaled wings and a smoking throat.",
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
      ],
      "emoji": "🐉"
    },
    {
      "name": "Wrongwing",
      "pl": 6,
      "size": "Small",
      "origin": "Malform",
      "look": "A gull with too many joints in its wings and a beak that will not close.",
      "features": [
        {
          "name": "Acid Retch",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes an Agility check or takes [[1d6]] Acid damage and gains the Exposed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": "Acid"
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
      "name": "Hush Owl",
      "pl": 6,
      "size": "Small",
      "origin": "Void",
      "look": "A pale owl with a dark hole where its face should be. It makes no sound.",
      "features": [
        {
          "name": "Silent Wings",
          "type": "Passive",
          "range": "",
          "effect": "Makes no sound. Immune to Thunder damage and the Deaf condition.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Swallow Sound",
          "type": "Action",
          "range": "Short",
          "effect": "Each creature within short range makes a Spirit check or gains the Deaf condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ],
      "emoji": "🦉"
    },
    {
      "name": "Pact Raven",
      "pl": 6,
      "size": "Small",
      "origin": "Vozian",
      "damage_type": "Vozian",
      "look": "A raven with ember eyes that speaks in a voice the listener loves.",
      "features": [
        {
          "name": "Whispered Bargain",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Spirit check or gains the Charmed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Pact Mark",
          "type": "Half Action",
          "range": "",
          "effect": "After a Claw hits, the target gains the Exposed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ],
      "emoji": "🐦‍⬛"
    }
  ]
}
```

Applying this merges the existing Ice Bird monster into the Bird entry as the Ice Bird variation (it then also shares Keen Eyes and Dive) and removes the stand-alone entry.

## Snake

Base Nature Snake. The existing Suffocating Serpent merges in as a Nature variation.

| Name | PL | Size | Origin | Look | Features |
|---|---|---|---|---|---|
| Adder | 2 | Small | Nature | A short, thick snake the color of dry leaves. | Venom Bite (Half Action) |
| Snake | 4 | Medium | Nature | A long, quiet snake that flows over stone and root. | Size only |
| Great Constrictor | 9 | Large | Nature | A snake as thick as a barrel that drops from the branches. | Size only |
| Titan Serpent | 15 | Giant | Nature | A river-length snake that swallows boats and thinks of it as a snack. | Size only |
| Suffocating Serpent | 3 | Medium | Nature | A thick coil of muscle that waits motionless among vines and cables. | Constrict (Action), Binding Death (Passive), Breaking Bind (Action), Blinding Coil (Action), Panic Pain (Action), Hidden (Coiled) (Special) |
| Cinder Viper | 6 | Medium | Elemental | A viper of black scale with orange light between the plates. | Flame Spit (Action), Burning Scales (Passive) |
| Frost Asp | 6 | Medium | Elemental | A pale asp that leaves a trail of rime across the stones. | Chill Bite (Half Action), Frozen Blood (Passive) |
| Acid Spitter | 6 | Medium | Elemental | A green snake with a swollen throat and dripping fangs. | Acid Spit (Action) |
| Mana Fang | 5 | Medium | Pure | A viper with a faint glow in its venom glands. | Mana Venom (Passive) |
| Cable Serpent | 7 | Medium | Tech | A snake of braided cable and sparking joints. | Servo Frame (Passive), Shock Coil (Action) |
| Rune Serpent | 7 | Medium | Arcane | A snake whose scales form a glowing line of script from head to tail. | Warding Rune (Passive), Spell Hiss (Action) |
| Glass Adder | 6 | Medium | Crystal | An adder of clear crystal that rings faintly as it slides. | Glass Scales (Passive), Splinter Strike (Half Action) |
| Wild Viper | 6 | Medium | Chaos | A viper whose pattern never looks the same twice. | Random Venom (Special) |
| Ouroboros Coil | 8 | Large | Chrono | A snake swallowing its own tail, endlessly, and still hunting. | Hour Coil (Action), Time Loop (Special) |
| Bone Serpent | 6 | Medium | Death | A snake of loose vertebrae and rattling teeth. | Undeath (Passive), Rotting Bite (Half Action) |
| Serpent of Dawn | 7 | Medium | Divine | A white and gold serpent that coils around shrine pillars. | Sun Scales (Passive), Smite Bite (Half Action) |
| Wyrm | 10 | Large | Dragon | A drake-faced serpent with armored flanks and a venomous throat. | Wyrm Scales (Passive), Venom Breath (Action) |
| Twinhead Snake | 7 | Medium | Malform | A snake with two heads that do not agree. | Second Head (Off-Action), Watchful Heads (Passive) |
| Void Asp | 7 | Medium | Void | A snake of dark with starlight along its spine. | Lungless (Passive), Starless Hunger (Half Action) |
| Tempter Serpent | 7 | Medium | Vozian | A glossy black serpent with the smile of an old friend. | Honeyed Whisper (Action), Corrupting Bite (Passive) |

```json
{
  "name": "Snake",
  "_group": "Predator",
  "origin": "Nature",
  "size": "Medium",
  "rarity": "common",
  "environment": "Prime, Fey",
  "behavior": "Solitary",
  "description": "A quiet, patient hunter that waits and strikes.",
  "lore": "Every field and cellar has one. Most would rather be left alone.",
  "motivation": "Ambushing prey",
  "pl": 4,
  "check_physical": 3,
  "check_mental": 1,
  "walk": 30,
  "fly": 0,
  "swim": 20,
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
      "name": "Hidden (Brush)",
      "type": "Special",
      "range": "",
      "effect": "If you remain motionless in grass, rocks or leaves, creatures cannot distinguish you from the environment without succeeding on an Observation check.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Strike",
      "type": "Half Action",
      "range": "",
      "effect": "After moving at least 10 ft toward a creature, its next Bite this turn has Advantage.",
      "duration": "",
      "damage": ""
    }
  ],
  "art": "",
  "emoji": "🐍",
  "variations": [
    {
      "name": "Adder",
      "pl": 2,
      "size": "Small",
      "look": "A short, thick snake the color of dry leaves.",
      "features": [
        {
          "name": "Venom Bite",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits, the target makes a Physical check or takes [[1d4]] Toxic damage.",
          "duration": "",
          "damage": "Toxic"
        }
      ]
    },
    {
      "name": "Snake",
      "pl": 4,
      "size": "Medium",
      "look": "A long, quiet snake that flows over stone and root."
    },
    {
      "name": "Great Constrictor",
      "pl": 9,
      "size": "Large",
      "look": "A snake as thick as a barrel that drops from the branches."
    },
    {
      "name": "Titan Serpent",
      "pl": 15,
      "size": "Giant",
      "look": "A river-length snake that swallows boats and thinks of it as a snack."
    },
    {
      "name": "Suffocating Serpent",
      "pl": 3,
      "size": "Medium",
      "origin": "Nature",
      "look": "A thick coil of muscle that waits motionless among vines and cables.",
      "rarity": "common",
      "environment": "Prime, Fey",
      "behavior": "Solitary",
      "motivation": "Squeezing prey to death",
      "check_physical": 3,
      "check_mental": 0,
      "walk": 30,
      "swim": 30,
      "features": [
        {
          "name": "Constrict",
          "type": "Action",
          "range": "Reach",
          "effect": "As an Action, target a creature within Reach and make contested Physical checks. On a success, the target becomes constricted. Constricted creatures are Pinned and Constrained. While constricting a creature, you are Pinned, and cannot target another target.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Binding Death",
          "type": "Passive",
          "range": "Self",
          "effect": "While you have a creature Constricted you deal double damage to them",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Breaking Bind",
          "type": "Action",
          "range": "Self",
          "effect": "As an Action, violently tighten your constriction. A creature you are constricting gains the Broken or Dislocation condition.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Blinding Coil",
          "type": "Action",
          "range": "Self",
          "effect": "As an Action, constrict around a creature's head. The target gains Blind until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Panic Pain",
          "type": "Action",
          "range": "Self",
          "effect": "As an Action, tighten your coils until bones creak and split. A creature you have constricted gains Fear.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Hidden (Coiled)",
          "type": "Special",
          "range": "",
          "effect": "If you remain motionless on vines or cables, creatures cannot distinguish you from the environment without succeeding on an Observation check.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Cinder Viper",
      "pl": 6,
      "size": "Medium",
      "origin": "Elemental",
      "damage_type": "Fire",
      "look": "A viper of black scale with orange light between the plates.",
      "features": [
        {
          "name": "Flame Spit",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes an Agility check or takes [[1d6]] Fire damage.",
          "duration": "",
          "damage": "Fire"
        },
        {
          "name": "Burning Scales",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Fire damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Frost Asp",
      "pl": 6,
      "size": "Medium",
      "origin": "Elemental",
      "damage_type": "Ice",
      "look": "A pale asp that leaves a trail of rime across the stones.",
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
      "name": "Acid Spitter",
      "pl": 6,
      "size": "Medium",
      "origin": "Elemental",
      "damage_type": "Acid",
      "look": "A green snake with a swollen throat and dripping fangs.",
      "features": [
        {
          "name": "Acid Spit",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes an Agility check or takes [[1d6]] Acid damage and gains the Exposed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": "Acid"
        }
      ]
    },
    {
      "name": "Mana Fang",
      "pl": 5,
      "size": "Medium",
      "origin": "Pure",
      "look": "A viper with a faint glow in its venom glands.",
      "features": [
        {
          "name": "Mana Venom",
          "type": "Passive",
          "range": "",
          "effect": "A creature hit by its Bite loses 1 Mana.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Cable Serpent",
      "pl": 7,
      "size": "Medium",
      "origin": "Tech",
      "look": "A snake of braided cable and sparking joints.",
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
          "name": "Shock Coil",
          "type": "Action",
          "range": "Reach",
          "effect": "One creature within reach makes a Physical check or takes [[1d6]] Lightning damage and gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": "Lightning"
        }
      ]
    },
    {
      "name": "Rune Serpent",
      "pl": 7,
      "size": "Medium",
      "origin": "Arcane",
      "look": "A snake whose scales form a glowing line of script from head to tail.",
      "features": [
        {
          "name": "Warding Rune",
          "type": "Passive",
          "range": "",
          "effect": "Immune to the Confused and Charmed conditions.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Spell Hiss",
          "type": "Action",
          "range": "Short",
          "effect": "Each creature within short range makes a Mental check or gains the Confused condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Glass Adder",
      "pl": 6,
      "size": "Medium",
      "origin": "Crystal",
      "look": "An adder of clear crystal that rings faintly as it slides.",
      "features": [
        {
          "name": "Glass Scales",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Splinter Strike",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits, the target gains the Bleeding condition.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Wild Viper",
      "pl": 6,
      "size": "Medium",
      "origin": "Chaos",
      "look": "A viper whose pattern never looks the same twice.",
      "features": [
        {
          "name": "Random Venom",
          "type": "Special",
          "range": "",
          "effect": "When its Bite hits, roll 1d4. On a 1 the target gains Bleeding, 2 Slowed, 3 Confused, 4 Blind, until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Ouroboros Coil",
      "pl": 8,
      "size": "Large",
      "origin": "Chrono",
      "look": "A snake swallowing its own tail, endlessly, and still hunting.",
      "features": [
        {
          "name": "Hour Coil",
          "type": "Action",
          "range": "Reach",
          "effect": "One creature within reach makes a Spirit check or gains the Slowed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Time Loop",
          "type": "Special",
          "range": "",
          "effect": "Once per round, when its Bite misses, it repeats the Bite.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Bone Serpent",
      "pl": 6,
      "size": "Medium",
      "origin": "Death",
      "damage_type": "Eclipse",
      "look": "A snake of loose vertebrae and rattling teeth.",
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
          "name": "Rotting Bite",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits, the target makes a Physical check or gains the Coughing condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Serpent of Dawn",
      "pl": 7,
      "size": "Medium",
      "origin": "Divine",
      "damage_type": "Solar",
      "look": "A white and gold serpent that coils around shrine pillars.",
      "features": [
        {
          "name": "Sun Scales",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Solar damage.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Smite Bite",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits a creature of the Death or Vozian origin, it takes an extra [[1d6]] Solar damage.",
          "duration": "",
          "damage": "Solar"
        }
      ]
    },
    {
      "name": "Wyrm",
      "pl": 10,
      "size": "Large",
      "origin": "Dragon",
      "damage_type": "Toxic",
      "look": "A drake-faced serpent with armored flanks and a venomous throat.",
      "features": [
        {
          "name": "Wyrm Scales",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Venom Breath",
          "type": "Action",
          "range": "Short",
          "effect": "Short range cone. Each creature in it makes a Physical check or takes [[1d6]] Toxic damage.",
          "duration": "",
          "damage": "Toxic"
        }
      ],
      "emoji": "🐉"
    },
    {
      "name": "Twinhead Snake",
      "pl": 7,
      "size": "Medium",
      "origin": "Malform",
      "look": "A snake with two heads that do not agree.",
      "features": [
        {
          "name": "Second Head",
          "type": "Off-Action",
          "range": "Reach",
          "effect": "Bite a creature within reach for [[1d6]] Piercing damage.",
          "duration": "",
          "damage": "Piercing"
        },
        {
          "name": "Watchful Heads",
          "type": "Passive",
          "range": "",
          "effect": "Immune to the Blind condition.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Void Asp",
      "pl": 7,
      "size": "Medium",
      "origin": "Void",
      "look": "A snake of dark with starlight along its spine.",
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
          "name": "Starless Hunger",
          "type": "Half Action",
          "range": "",
          "effect": "After a Bite hits, the target gains the Blind condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Tempter Serpent",
      "pl": 7,
      "size": "Medium",
      "origin": "Vozian",
      "damage_type": "Vozian",
      "look": "A glossy black serpent with the smile of an old friend.",
      "features": [
        {
          "name": "Honeyed Whisper",
          "type": "Action",
          "range": "Short",
          "effect": "One creature within short range makes a Spirit check or gains the Charmed condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        },
        {
          "name": "Corrupting Bite",
          "type": "Passive",
          "range": "",
          "effect": "Its Bite deals Vozian damage.",
          "duration": "",
          "damage": "Vozian"
        }
      ]
    }
  ]
}
```

Applying this merges the existing Suffocating Serpent monster into the Snake entry as a Nature variation (it then also shares Hidden (Brush) and Strike) and removes the stand-alone entry.

## Boar

New Nature base Boar.

| Name | PL | Size | Origin | Look | Features |
|---|---|---|---|---|---|
| Piglet | 2 | Small | Nature | A bristly striped piglet that squeals and charges anyway. | Size only |
| Boar | 4 | Medium | Nature | A wiry, tusked forager with a foul temper. | Size only |
| Dire Boar | 9 | Large | Nature | A boar the size of a wagon, with tusks as long as spears. | Size only |
| Giant Boar | 15 | Giant | Nature | A hill that gores. Whole forests have been cleared by one. | Size only |
| Cinder Boar | 6 | Medium | Elemental | A boar with a hide of cooling slag, leaving burning prints. | Hot Hide (Passive), Cinder Snort (Action) |
| Frost Tusk | 6 | Medium | Elemental | A white boar with icicle tusks and breath that fogs the air. | Rime Gore (Half Action), Frozen Hide (Passive) |
| Storm Boar | 8 | Large | Elemental | A bristling boar crackling with static, dark clouds in its wake. | Thunder Charge (Action) |
| Mana Tusk | 5 | Medium | Pure | A boar with pale, humming tusks that drink in magic. | Mana Gore (Passive) |
| Siege Boar | 9 | Large | Tech | A boar of riveted plates with a ram prow for a snout. | Plated Frame (Passive), Ram Charge (Action) |
| Runed Boar | 6 | Medium | Arcane | A boar with glowing glyphs burned into its flanks. | Runic Hide (Passive), Rune Charge (Half Action) |
| Geode Boar | 7 | Medium | Crystal | A boar with a back of raw crystal clusters. | Crystal Hide (Passive), Geode Burst (Action) |
| Frenzied Boar | 6 | Medium | Chaos | A boar with bloodshot eyes that has forgotten which way is forward. | Frenzy (Passive) |
| Echo Boar | 7 | Medium | Chrono | A boar that seems to be in two places half a second apart. | Echo Gore (Special), Afterimage (Passive) |
| Bone Boar | 6 | Medium | Death | A boar skeleton with mud still clinging to the tusks. | Undeath (Passive), Grave Stench (Action) |
| Blessed Boar | 7 | Medium | Divine | A white-bristled boar from a temple grove, its tusks edged in gold. | Radiant Tusks (Passive), Guardian Grunt (Action) |
| Drake Boar | 10 | Large | Dragon | A boar with drake scales and smoke curling from its snout. | Scaled Hide (Passive), Acid Snort (Action) |
| Tuskhorror | 7 | Medium | Malform | A boar with a crown of tusks and a jaw that opens sideways. | Extra Tusks (Off-Action), Toxic Hide (Passive) |
| Hollow Boar | 7 | Medium | Void | A boar-shaped absence, its outline the only thing that moves. | Hollow Hide (Passive), Hollow Stampede (Action) |
| Infernal Boar | 8 | Large | Vozian | A black boar with burning eyes and a squeal that sounds like laughter. | Corrupt Tusks (Passive), Infernal Squeal (Action) |

```json
{
  "name": "Boar",
  "_group": "Beast",
  "origin": "Nature",
  "size": "Medium",
  "rarity": "common",
  "environment": "Prime",
  "behavior": "Aggressive",
  "description": "A short-tempered forager that charges when cornered.",
  "lore": "Farmers fear them more than wolves. A wolf at least knows when to run.",
  "motivation": "Rooting and defending its territory",
  "pl": 4,
  "check_physical": 4,
  "check_mental": 0,
  "walk": 40,
  "fly": 0,
  "swim": 0,
  "climb": 0,
  "melee_attack": {
    "name": "Gore (NPC, Medium)",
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
      "name": "Charge",
      "type": "Half Action",
      "range": "",
      "effect": "After moving at least 20 ft in a straight line toward a creature, its next Gore this turn also forces a Strength check on a hit, or the target gains the Prone condition.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Thick Hide",
      "type": "Passive",
      "range": "",
      "effect": "Armor 2. Armor is repaired, never healed.",
      "duration": "",
      "damage": ""
    }
  ],
  "art": "",
  "emoji": "🐗",
  "variations": [
    {
      "name": "Piglet",
      "pl": 2,
      "size": "Small",
      "look": "A bristly striped piglet that squeals and charges anyway.",
      "emoji": "🐷"
    },
    {
      "name": "Boar",
      "pl": 4,
      "size": "Medium",
      "look": "A wiry, tusked forager with a foul temper."
    },
    {
      "name": "Dire Boar",
      "pl": 9,
      "size": "Large",
      "look": "A boar the size of a wagon, with tusks as long as spears."
    },
    {
      "name": "Giant Boar",
      "pl": 15,
      "size": "Giant",
      "look": "A hill that gores. Whole forests have been cleared by one."
    },
    {
      "name": "Cinder Boar",
      "pl": 6,
      "size": "Medium",
      "origin": "Elemental",
      "damage_type": "Fire",
      "look": "A boar with a hide of cooling slag, leaving burning prints.",
      "features": [
        {
          "name": "Hot Hide",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Fire damage. A creature that ends its turn in reach of it takes 1 Fire damage.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Cinder Snort",
          "type": "Action",
          "range": "Short",
          "effect": "Short range cone. Each creature in it makes a Physical check or takes [[1d6]] Fire damage.",
          "duration": "Until end of its next turn",
          "damage": "Fire"
        }
      ]
    },
    {
      "name": "Frost Tusk",
      "pl": 6,
      "size": "Medium",
      "origin": "Elemental",
      "damage_type": "Ice",
      "look": "A white boar with icicle tusks and breath that fogs the air.",
      "features": [
        {
          "name": "Rime Gore",
          "type": "Half Action",
          "range": "",
          "effect": "After a Gore hits, the target makes a Survival check or gains the Slowed condition until the end of its next turn.",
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
      "name": "Storm Boar",
      "pl": 8,
      "size": "Large",
      "origin": "Elemental",
      "damage_type": "Thunder",
      "look": "A bristling boar crackling with static, dark clouds in its wake.",
      "features": [
        {
          "name": "Thunder Charge",
          "type": "Action",
          "range": "",
          "effect": "Move up to 30 ft in a straight line. Each creature in the path makes a Strength check or takes [[1d6]] Thunder damage and gains the Prone condition.",
          "duration": "",
          "damage": "Thunder"
        }
      ]
    },
    {
      "name": "Mana Tusk",
      "pl": 5,
      "size": "Medium",
      "origin": "Pure",
      "look": "A boar with pale, humming tusks that drink in magic.",
      "features": [
        {
          "name": "Mana Gore",
          "type": "Passive",
          "range": "",
          "effect": "A creature hit by its Gore loses 1 Mana.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Siege Boar",
      "pl": 9,
      "size": "Large",
      "origin": "Tech",
      "look": "A boar of riveted plates with a ram prow for a snout.",
      "features": [
        {
          "name": "Plated Frame",
          "type": "Passive",
          "range": "",
          "effect": "Armor [[PL]]. Armor is repaired, never healed. Does not breathe.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Ram Charge",
          "type": "Action",
          "range": "",
          "effect": "Move up to 30 ft in a straight line. Each creature in the path makes a Strength check or gains the Prone condition.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Runed Boar",
      "pl": 6,
      "size": "Medium",
      "origin": "Arcane",
      "look": "A boar with glowing glyphs burned into its flanks.",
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
          "name": "Rune Charge",
          "type": "Half Action",
          "range": "",
          "effect": "After a Charge hits, the target makes a Mental check or gains the Confused condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Geode Boar",
      "pl": 7,
      "size": "Medium",
      "origin": "Crystal",
      "look": "A boar with a back of raw crystal clusters.",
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
          "name": "Geode Burst",
          "type": "Action",
          "range": "Short",
          "effect": "Each creature within short range makes an Agility check or takes [[1d6]] Piercing damage from flying shards.",
          "duration": "",
          "damage": "Piercing"
        }
      ]
    },
    {
      "name": "Frenzied Boar",
      "pl": 6,
      "size": "Medium",
      "origin": "Chaos",
      "look": "A boar with bloodshot eyes that has forgotten which way is forward.",
      "features": [
        {
          "name": "Frenzy",
          "type": "Passive",
          "range": "",
          "effect": "Its attacks have Advantage. Attacks against it have Advantage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Echo Boar",
      "pl": 7,
      "size": "Medium",
      "origin": "Chrono",
      "look": "A boar that seems to be in two places half a second apart.",
      "features": [
        {
          "name": "Echo Gore",
          "type": "Special",
          "range": "",
          "effect": "At the start of its next turn, a creature hit by its Gore takes [[1d4]] Piercing damage again.",
          "duration": "",
          "damage": "Piercing"
        },
        {
          "name": "Afterimage",
          "type": "Passive",
          "range": "",
          "effect": "The first attack against it each round has Disadvantage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Bone Boar",
      "pl": 6,
      "size": "Medium",
      "origin": "Death",
      "damage_type": "Eclipse",
      "look": "A boar skeleton with mud still clinging to the tusks.",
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
          "name": "Grave Stench",
          "type": "Action",
          "range": "Short",
          "effect": "Each creature within short range makes a Physical check or gains the Coughing condition until the end of its next turn.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Blessed Boar",
      "pl": 7,
      "size": "Medium",
      "origin": "Divine",
      "damage_type": "Solar",
      "look": "A white-bristled boar from a temple grove, its tusks edged in gold.",
      "features": [
        {
          "name": "Radiant Tusks",
          "type": "Passive",
          "range": "",
          "effect": "Its Gore deals Solar damage.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Guardian Grunt",
          "type": "Action",
          "range": "Short",
          "effect": "Each ally within short range gains Advantage on its next Physical check.",
          "duration": "Until end of its next turn",
          "damage": ""
        }
      ]
    },
    {
      "name": "Drake Boar",
      "pl": 10,
      "size": "Large",
      "origin": "Dragon",
      "damage_type": "Acid",
      "look": "A boar with drake scales and smoke curling from its snout.",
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
          "name": "Acid Snort",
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
      "name": "Tuskhorror",
      "pl": 7,
      "size": "Medium",
      "origin": "Malform",
      "look": "A boar with a crown of tusks and a jaw that opens sideways.",
      "features": [
        {
          "name": "Extra Tusks",
          "type": "Off-Action",
          "range": "Reach",
          "effect": "Gore a creature within reach for [[1d4]] Piercing damage.",
          "duration": "",
          "damage": "Piercing"
        },
        {
          "name": "Toxic Hide",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Toxic damage.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Hollow Boar",
      "pl": 7,
      "size": "Medium",
      "origin": "Void",
      "look": "A boar-shaped absence, its outline the only thing that moves.",
      "features": [
        {
          "name": "Hollow Hide",
          "type": "Passive",
          "range": "",
          "effect": "Immune to Ice damage and the Coughing condition.",
          "duration": "",
          "damage": ""
        },
        {
          "name": "Hollow Stampede",
          "type": "Action",
          "range": "",
          "effect": "Move up to 30 ft in a straight line. Each creature in the path makes a Strength check or is pushed 10 ft and gains the Prone condition.",
          "duration": "",
          "damage": ""
        }
      ]
    },
    {
      "name": "Infernal Boar",
      "pl": 8,
      "size": "Large",
      "origin": "Vozian",
      "damage_type": "Vozian",
      "look": "A black boar with burning eyes and a squeal that sounds like laughter.",
      "features": [
        {
          "name": "Corrupt Tusks",
          "type": "Passive",
          "range": "",
          "effect": "Its Gore deals Vozian damage.",
          "duration": "",
          "damage": "Vozian"
        },
        {
          "name": "Infernal Squeal",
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

## Wolf

Existing Wolf: only the seven missing origins are drafted.

| Name | PL | Size | Origin | Look | Features |
|---|---|---|---|---|---|
| Rune Wolf | 7 | Medium | Arcane | A grey wolf with glowing runes in its fur, howling in cadence. | Rune Fur (Passive), Arcane Howl (Action) |
| Blink Wolf | 7 | Medium | Chrono | A wolf that is never quite where the eye lands. | Blink (Half Action), Afterimage (Passive) |
| Dawn Hound | 7 | Medium | Divine | A white wolf with a gold halo of light about its head. | Radiant Howl (Action), Holy Hide (Passive) |
| Wyrm Wolf | 10 | Large | Dragon | A wolf with drake scales and a growl like thunder in a cave. | Drake Scales (Passive), Lightning Breath (Action) |
| Warped Wolf | 6 | Medium | Malform | A wolf with a second jaw jutting from its shoulder. | Extra Jaw (Off-Action), Twisted Frame (Passive) |
| Hollow Wolf | 6 | Medium | Void | A wolf of starless dark, its howl never heard. | Lungless (Passive), Cold Hunger (Half Action) |
| Hexed Wolf | 7 | Medium | Vozian | A wolf with ember eyes that speaks when no one is looking. | Whispering Howl (Action), Cursed Bite (Passive) |

Add these to the end of the Wolf `variations` list:

```json
[
  {
    "name": "Rune Wolf",
    "pl": 7,
    "size": "Medium",
    "origin": "Arcane",
    "look": "A grey wolf with glowing runes in its fur, howling in cadence.",
    "features": [
      {
        "name": "Rune Fur",
        "type": "Passive",
        "range": "",
        "effect": "Advantage on checks against spells.",
        "duration": "",
        "damage": ""
      },
      {
        "name": "Arcane Howl",
        "type": "Action",
        "range": "Short",
        "effect": "Each ally within short range gains Advantage on its next spell attack check.",
        "duration": "Until end of its next turn",
        "damage": ""
      }
    ]
  },
  {
    "name": "Blink Wolf",
    "pl": 7,
    "size": "Medium",
    "origin": "Chrono",
    "look": "A wolf that is never quite where the eye lands.",
    "features": [
      {
        "name": "Blink",
        "type": "Half Action",
        "range": "",
        "effect": "Teleport up to 20 ft to an unoccupied space you can see.",
        "duration": "",
        "damage": ""
      },
      {
        "name": "Afterimage",
        "type": "Passive",
        "range": "",
        "effect": "The first attack against it each round has Disadvantage.",
        "duration": "",
        "damage": ""
      }
    ]
  },
  {
    "name": "Dawn Hound",
    "pl": 7,
    "size": "Medium",
    "origin": "Divine",
    "damage_type": "Solar",
    "look": "A white wolf with a gold halo of light about its head.",
    "features": [
      {
        "name": "Radiant Howl",
        "type": "Action",
        "range": "Short",
        "effect": "One ally within short range regains [[1d6]] healing.",
        "duration": "",
        "damage": "Healing"
      },
      {
        "name": "Holy Hide",
        "type": "Passive",
        "range": "",
        "effect": "Immune to Eclipse damage.",
        "duration": "",
        "damage": ""
      }
    ]
  },
  {
    "name": "Wyrm Wolf",
    "pl": 10,
    "size": "Large",
    "origin": "Dragon",
    "damage_type": "Lightning",
    "look": "A wolf with drake scales and a growl like thunder in a cave.",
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
        "name": "Lightning Breath",
        "type": "Action",
        "range": "Short",
        "effect": "Short range cone. Each creature in it makes a Physical check or takes [[1d6]] Lightning damage.",
        "duration": "",
        "damage": "Lightning"
      }
    ],
    "emoji": "🐉"
  },
  {
    "name": "Warped Wolf",
    "pl": 6,
    "size": "Medium",
    "origin": "Malform",
    "look": "A wolf with a second jaw jutting from its shoulder.",
    "features": [
      {
        "name": "Extra Jaw",
        "type": "Off-Action",
        "range": "Reach",
        "effect": "Bite a creature within reach for [[1d4]] Piercing damage.",
        "duration": "",
        "damage": "Piercing"
      },
      {
        "name": "Twisted Frame",
        "type": "Passive",
        "range": "",
        "effect": "Immune to the Prone condition.",
        "duration": "",
        "damage": ""
      }
    ]
  },
  {
    "name": "Hollow Wolf",
    "pl": 6,
    "size": "Medium",
    "origin": "Void",
    "look": "A wolf of starless dark, its howl never heard.",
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
        "name": "Cold Hunger",
        "type": "Half Action",
        "range": "",
        "effect": "After a Bite hits, the target makes a Survival check or gains the Slowed condition until the end of its next turn.",
        "duration": "Until end of its next turn",
        "damage": ""
      }
    ]
  },
  {
    "name": "Hexed Wolf",
    "pl": 7,
    "size": "Medium",
    "origin": "Vozian",
    "damage_type": "Vozian",
    "look": "A wolf with ember eyes that speaks when no one is looking.",
    "features": [
      {
        "name": "Whispering Howl",
        "type": "Action",
        "range": "Short",
        "effect": "One creature within short range makes a Spirit check or gains the Confused condition until the end of its next turn.",
        "duration": "Until end of its next turn",
        "damage": ""
      },
      {
        "name": "Cursed Bite",
        "type": "Passive",
        "range": "",
        "effect": "Its Bite deals Vozian damage.",
        "duration": "",
        "damage": "Vozian"
      }
    ]
  }
]
```
