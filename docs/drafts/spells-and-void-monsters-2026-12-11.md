# Draft review list: new spells and Void monsters (2026-12-11, round 2)

Nothing in this file is in the data yet. It is a review list. When you approve an item, a later session adds it to `data/spells.json` or `data/monsterbook.json`. I never wrote to the data files.

Round 3 applies your rulings of 2026-12-11 (Rewind, Sending, Wyrmbreath, Grave Rot, swarms, Echo Double, natural weapons by size). Round 2 applied your earlier notes. Last Words and Hoardsense are approved and unchanged. Six spells and all 12 monsters are rewritten. Monsters now have one health pool (a flat Armor value only where a feature or a copied sheet gives one), no auras or passives that act on other creatures' turns (they are Actions now), and PL / 4 Actions a turn (rounded up, at least 1, as `monsterActions` in `scripts/narrator.js` does), so higher PL monsters get more abilities to choose from, not heavier damage. Group Void is approved for all 12.

2026-12-16: all 8 spells are approved and in `data/spells.json`, with the recommended changes (Quicken's Roar reaches 2 allies, Rewind's Shout loses its Action sentence, Aura Sight traces only at Shout). Part 1 below is kept as the record. All 12 Void monsters are approved and in `data/monsterbook.json` (2026-12-16).

How to approve: tick the box next to a name below, and write any change in a line under it. Unticked items stay out of the data.

## Checklist

### Part 1: spells (8)

- [x] Grave Rot (Death) (approved 2026-12-16)
- [x] Last Words (Death) (approved)
- [x] Quicken (Chrono) (approved 2026-12-16)
- [x] Rewind (Chrono) (approved 2026-12-16)
- [x] Wyrmbreath (Dragon) (approved 2026-12-16)
- [x] Hoardsense (Dragon) (approved)
- [x] Aura Sight (Arcane) (approved 2026-12-16)
- [x] Sending (Arcane) (approved 2026-12-16)

### Part 2: Void monsters (12)

- [x] Death Whale (PL 24)
- [x] Hollow Choir (PL 14)
- [x] The Unwriter (PL 16)
- [x] Null Eel (PL 7)
- [x] Gapjaw (PL 8)
- [x] Lampless (PL 3)
- [x] Driftmaw Swarm (PL 2)
- [x] Starless Pilgrim (PL 12)
- [x] Orbit Hound (PL 5)
- [x] Comet Larva (PL 1)
- [x] Hollowed (Tainted) (PL 4)
- [x] Echo Double (PL 6)

## Open questions for you

1. Grave Rot: is the spreading rot (1d6 next turn, then 2 turns at Shout) the right size?
2. Quicken: no Cataclysm added. Want one?
3. Orbit Hound's Circle the Prey says its move 'does not provoke'. Is that the right wording for the Provoke rule?
4. Death Whale is Environmental, bigger than the Large size entry. Its Tail Slam uses the Large Slam (NPC) value (2d6 Reach). Right, or does the Environmental size get its own entry?
5. Still open from round 1: terrain is written at the start of each lore as 'Terrain: ...' (monsters have no terrain field), and the old `feature_*` fields are empty in every entry (all features are in `features[]`). Say if either should change.

---

# Part 1: Spells

Shape copied from `data/spells.json` (name, origin, type, manner, transmission, effects[] with intent, range, target, area, duration, effect, cost, plus damage and damageType when it deals damage). Mana: Light Whisper free, Whisper 1, Surge 3, Shout 6, Roar 9, Storm 12, Cataclysm 24.

## Grave Rot (Death)

- [x] Approve

Death / Decay / Corpus. A touch that rots living flesh: a big hit, then the rot keeps working.

Changed from the first draft: Armor loss removed. Now a touch spell on living flesh with bigger dice and a rot that spreads.

- **Whisper** (1 Mana), Touch, Creature Or Object, Instant, 2d4 Eclipse
  Rot spreads from your hand into whatever you touch. A living creature must make a Physical check or take [[2d4]] Eclipse damage, or half as much on a success. An object of wood, leather, cloth, rope or food is rotted through and falls apart. Magic items and metal are not affected. Undead are immune (Eclipse). Constructs and other things with no living flesh are unaffected.
- **Surge** (3 Mana), Touch, Creature, Until the end of its next turn, 3d6 Eclipse
  Rot sinks into the flesh of a living creature you touch. It must make a Physical check or take [[3d6]] Eclipse damage, and the rot spreads: at the start of its next turn it takes [[1d6]] Eclipse damage again. On a success it takes half as much and the rot does not spread. The rot ends early if the creature receives healing, or if it or an ally spends an Action cutting it out. Undead are immune (Eclipse). Constructs and other things with no living flesh are unaffected.
- **Shout** (6 Mana), Touch, Creature, 1 minute, 4d6 Eclipse
  Rot takes the whole body of a living creature you touch. It must make a Physical check or take [[4d6]] Eclipse damage and gain the Bleeding condition for 1 minute. The rot spreads: at the start of each of its next 2 turns it takes [[1d6]] Eclipse damage again. On a success it takes half as much, does not bleed and the rot does not spread. A bleeding creature cannot be healed, so the rot ends early only if the creature or an ally spends an Action cutting it out. Undead are immune (Eclipse). Constructs and other things with no living flesh are unaffected.

Checked against: No existing spell is a plain Eclipse damage spell. I searched spells.json: the only mention of Eclipse is Teleport (a place a failed teleport can send you). The Ghost monster's Haunt is a 1d6 Eclipse monster spell, not a player spell. The nearest Death spells are Exsanguinate (2 damage that ignores armor and heals you) and Weakness (rotting muscles, melee deals half, no damage). Dark Revival, Bone Bunker raise and build. So Grave Rot is the first Eclipse damage spell, and the flesh theme (living creatures only, rot that spreads, Bleeding) keeps it apart from Exsanguinate's blood drain.

Power compared: Touch range earns about double the dice of ranged spells of the same tier: Whisper 2d4 (ranged Whispers are 1d6), Surge 3d6 (Toll of Time, Aquata and Eruption are 2d6), Shout 4d6 (Toll of Time is 3d6, Gravity 3d6; Razor's medium line is 6d6). The rot adds [[1d6]] next turn at Surge (about 14 total) and [[1d6]] on each of 2 turns at Shout (about 21 total, equal to Razor's 6d6 but on one creature, and it needs a touch). Armor loss is gone, so the old Armor rider is not needed.

Note: Undead are immune to Eclipse damage by ruling, and constructs and other non-living things have no living flesh for the rot to take. Bleeding is a real condition (cannot recover wounds or receive healing, 1 minute).

```json
{
  "name": "Grave Rot",
  "origin": "Death",
  "type": "spell",
  "manner": "Decay",
  "transmission": "Corpus",
  "effects": [
    {
      "intent": "Whisper",
      "range": "Touch",
      "target": "Creature Or Object",
      "area": "",
      "duration": "Instant",
      "effect": "Rot spreads from your hand into whatever you touch. A living creature must make a Physical check or take [[2d4]] Eclipse damage, or half as much on a success. An object of wood, leather, cloth, rope or food is rotted through and falls apart. Magic items and metal are not affected. Undead are immune (Eclipse). Constructs and other things with no living flesh are unaffected.",
      "cost": 1,
      "damage": "2d4",
      "damageType": "Eclipse"
    },
    {
      "intent": "Surge",
      "range": "Touch",
      "target": "Creature",
      "area": "",
      "duration": "Until the end of its next turn",
      "effect": "Rot sinks into the flesh of a living creature you touch. It must make a Physical check or take [[3d6]] Eclipse damage, and the rot spreads: at the start of its next turn it takes [[1d6]] Eclipse damage again. On a success it takes half as much and the rot does not spread. The rot ends early if the creature receives healing, or if it or an ally spends an Action cutting it out. Undead are immune (Eclipse). Constructs and other things with no living flesh are unaffected.",
      "cost": 3,
      "damage": "3d6",
      "damageType": "Eclipse"
    },
    {
      "intent": "Shout",
      "range": "Touch",
      "target": "Creature",
      "area": "",
      "duration": "1 minute",
      "effect": "Rot takes the whole body of a living creature you touch. It must make a Physical check or take [[4d6]] Eclipse damage and gain the Bleeding condition for 1 minute. The rot spreads: at the start of each of its next 2 turns it takes [[1d6]] Eclipse damage again. On a success it takes half as much, does not bleed and the rot does not spread. A bleeding creature cannot be healed, so the rot ends early only if the creature or an ally spends an Action cutting it out. Undead are immune (Eclipse). Constructs and other things with no living flesh are unaffected.",
      "cost": 6,
      "damage": "4d6",
      "damageType": "Eclipse"
    }
  ]
}
```

## Last Words (Death)

- [x] Approved by you (2026-12-11). Unchanged.

Death / Discern / Aether. Speak with the dead: questions put to a corpse, never a return to life.

- **Whisper** (1 Mana), Touch, Creature, Instant
  Touch a corpse that died within the last hour. It answers one question in a whisper, as truthfully as it knew in life, in the language it spoke. It is not returned to life and cannot act.
- **Surge** (3 Mana), Touch, Creature, 10 Minutes
  Touch a corpse that died within the last day. It answers up to 3 questions. You may also see what it saw in its last minute of life, as a memory only you can see.
- **Shout** (6 Mana), Short, Creature, 10 Minutes
  Call on a corpse or bones of any age within short range. The dead answer up to 5 questions over 10 minutes, and you may let others hear. They know only what they knew in life, and a creature that did not want to answer makes a Spirit check against your Spellcasting check, and on a success it answers with silence. Undead and creatures with no remains cannot be questioned.

Checked against: Existing Death spells: Dark Revival, Exsanguinate, Bone Bunker, Weakness. All raise, drain, build or weaken; none talks to the dead. Pure has Discern (reveal hidden things, read a creature, observe a distant place) but nothing about corpses. Resurrection stays Divine, so this explicitly does not return anyone to life.

Power compared: No damage. The ladder (1 question at 1, 3 at 3, 5 at 6) is gentle; compare Pure Discern (Whisper reveal, Surge read a creature, Shout observe a place for 1 minute at 6). Transmission Aether and manner Discern match Translate (Arcane).

Flag: Uses a Spirit check as the contest for an unwilling corpse; change to Mental if you prefer.

```json
{
  "name": "Last Words",
  "origin": "Death",
  "type": "spell",
  "manner": "Discern",
  "transmission": "Aether",
  "effects": [
    {
      "intent": "Whisper",
      "range": "Touch",
      "target": "Creature",
      "area": "",
      "duration": "Instant",
      "effect": "Touch a corpse that died within the last hour. It answers one question in a whisper, as truthfully as it knew in life, in the language it spoke. It is not returned to life and cannot act.",
      "cost": 1
    },
    {
      "intent": "Surge",
      "range": "Touch",
      "target": "Creature",
      "area": "",
      "duration": "10 Minutes",
      "effect": "Touch a corpse that died within the last day. It answers up to 3 questions. You may also see what it saw in its last minute of life, as a memory only you can see.",
      "cost": 3
    },
    {
      "intent": "Shout",
      "range": "Short",
      "target": "Creature",
      "area": "",
      "duration": "10 Minutes",
      "effect": "Call on a corpse or bones of any age within short range. The dead answer up to 5 questions over 10 minutes, and you may let others hear. They know only what they knew in life, and a creature that did not want to answer makes a Spirit check against your Spellcasting check, and on a success it answers with silence. Undead and creatures with no remains cannot be questioned.",
      "cost": 6
    }
  ]
}
```

## Quicken (Chrono)

- [x] Approve

Chrono / Domineer / Corpus. Speed an ally up. It starts at Roar (9) because a spare Half-Action is strong.

Changed from the first draft: Rebuilt to start at Roar (9). The Whisper and Surge tiers are gone.

- **Roar** (9 Mana), Short, Creature, Until the end of its next turn
  A willing creature within short range gains an extra Half-Action until the end of its next turn. It does not stack with another Quicken.
- **Storm** (12 Mana), Short, Up To 3 Creatures, Until the end of their next turn
  Up to 3 willing creatures within short range each gain an extra Half-Action until the end of their next turn. At the end of that turn, each of them gains the Slowed condition, as time collects its debt. It does not stack with another Quicken.

Checked against: Chrono already has Forethought (fetch a small item), Imprison (Pinned, Prone, Constrained), Summon Chronoform (echoes and a PL 14 paradox) and Toll of Time (Thunder bells). Imprison slows a foe's body; Quicken speeds an ally's turn, which is a different job.

Power compared: Rally (Half-Action, spend 1 loyalty) gives an extra Off-Action. A Half-Action for 9 Mana is dear on purpose. Storm gives three allies a Half-Action for 12 (4 Mana each) and the Slowed payback is the cost. No extra full Action is ever given. The Whisper and Surge tiers of the first draft are gone.

Flag: I did not add a Cataclysm: Storm already ends in a payback and a bigger version would hand out too many extra Half-Actions. Say if you want one (for example 6 creatures, Exhaustion as the payback). Slowed lasts until the end of the creature's next turn per conditions.json, so gaining it at the end of the quickened turn means it covers the following turn.

```json
{
  "name": "Quicken",
  "origin": "Chrono",
  "type": "spell",
  "manner": "Domineer",
  "transmission": "Corpus",
  "effects": [
    {
      "intent": "Roar",
      "range": "Short",
      "target": "Creature",
      "area": "",
      "duration": "Until the end of its next turn",
      "effect": "A willing creature within short range gains an extra Half-Action until the end of its next turn. It does not stack with another Quicken.",
      "cost": 9
    },
    {
      "intent": "Storm",
      "range": "Short",
      "target": "Up To 3 Creatures",
      "area": "",
      "duration": "Until the end of their next turn",
      "effect": "Up to 3 willing creatures within short range each gain an extra Half-Action until the end of their next turn. At the end of that turn, each of them gains the Slowed condition, as time collects its debt. It does not stack with another Quicken.",
      "cost": 12
    }
  ]
}
```

## Rewind (Chrono)

- [x] Approve

Chrono / Domineer / Material. Time runs back a little: a whole object, repaired Armor, and one turn back for a creature, even from death since its last turn.

Changed from the first draft: Surge now repairs Armor. Shout can also undo a death that happened since the start of the target's last turn, cast as an Action on your turn.

- **Whisper** (1 Mana), Touch, Object, Instant
  Touch a mundane object that was broken, torn, spilled or scattered within the last minute. Time runs back for it and it is whole again. It does not work on creatures or magic items.
- **Surge** (3 Mana), Touch, Creature, Instant
  The Armor a creature you touch is wearing runs back to when it was whole. It repairs [[2d6]] Armor, up to its maximum.
- **Shout** (6 Mana), Short, Creature, Instant
  Casting this is an Action on your turn. A willing creature within short range, or the body of one that died, returns to the space it occupied at the start of its last turn and loses every condition it gained since then. If it died since the start of its last turn, it returns alive with the Wounds it had then, and the Death condition is undone. A living creature does not get its lost Wounds back.

Checked against: Chrono: Forethought gets an item you 'forgot' to pack, Imprison, Summon Chronoform, Toll of Time. None undoes damage, conditions or death. This is time, not resurrection (that stays Divine).

Power compared: Surge repairs [[2d6]] Armor (avg 7). Compare Defend (Void, free Light Whisper: 1d4 Armor until end of next turn), the Press On Armor repair (1d6 + Crafting) and Barrier (45 Armor on an object at Surge). Shout removes only conditions gained since the start of the creature's last turn, and a death only if it is that fresh. Cleanse (Pure) only reduces curses and removes disease, so it is a different job.


```json
{
  "name": "Rewind",
  "origin": "Chrono",
  "type": "spell",
  "manner": "Domineer",
  "transmission": "Material",
  "effects": [
    {
      "intent": "Whisper",
      "range": "Touch",
      "target": "Object",
      "area": "",
      "duration": "Instant",
      "effect": "Touch a mundane object that was broken, torn, spilled or scattered within the last minute. Time runs back for it and it is whole again. It does not work on creatures or magic items.",
      "cost": 1
    },
    {
      "intent": "Surge",
      "range": "Touch",
      "target": "Creature",
      "area": "",
      "duration": "Instant",
      "effect": "The Armor a creature you touch is wearing runs back to when it was whole. It repairs [[2d6]] Armor, up to its maximum.",
      "cost": 3
    },
    {
      "intent": "Shout",
      "range": "Short",
      "target": "Creature",
      "area": "",
      "duration": "Instant",
      "effect": "Casting this is an Action on your turn. A willing creature within short range, or the body of one that died, returns to the space it occupied at the start of its last turn and loses every condition it gained since then. If it died since the start of its last turn, it returns alive with the Wounds it had then, and the Death condition is undone. A living creature does not get its lost Wounds back.",
      "cost": 6
    }
  ]
}
```

## Wyrmbreath (Dragon)

- [x] Approve

Dragon / Manifest / Corpus. The dragon's breath as a quick throat change: a line of an element you choose, longer and heavier at each tier.

Changed from the first draft: Every tier is written out in full: element list, shape, check, damage, half on success.

- **Whisper** (1 Mana), Self, Area, area 15 ft line, Instant, 1d6
  Your throat glows and you breathe a line 15 ft long, starting at you. When you cast, you choose its damage type from the elemental damage types: Acid, Eclipse, Fire, Fluid, Ice, Lightning, Solar, Thunder or Toxic. Each creature in the line must make an Agility check or take [[1d6]] damage of that type, or half as much on a success.
- **Surge** (3 Mana), Self, Area, area Short range line, Instant, 2d6
  Your throat glows and you breathe a line as long as short range (50 ft), starting at you. When you cast, you choose its damage type from the elemental damage types: Acid, Eclipse, Fire, Fluid, Ice, Lightning, Solar, Thunder or Toxic. Each creature in the line must make an Agility check or take [[2d6]] damage of that type, or half as much on a success.
- **Shout** (6 Mana), Self, Area, area Medium range line, Until the end of your next turn, 3d6
  Your throat blazes and you breathe a line as long as medium range (up to 200 ft), starting at you. When you cast, you choose its damage type from the elemental damage types: Acid, Eclipse, Fire, Fluid, Ice, Lightning, Solar, Thunder or Toxic. Each creature in the line must make an Agility check or take [[3d6]] damage of that type, or half as much on a success. On your next turn you can breathe the same line again as a Half-Action, without paying Mana, with the same damage type and the same check.

Checked against: Dragon already has Whiptail (tail swipe), Dreadwing (wings), Chained (linked creatures) and Summon Dragon (a wyrmling that can breathe a 15 ft line for 1d6). Nothing lets the caster breathe, and Summon Dragon is a minion, not a body shift. damage.json marks these damage types as Elemental: Acid, Eclipse, Fire, Fluid, Ice, Lightning, Solar, Thunder and Toxic. The type called Elemental (roll twice on a random table) is left out. Its rule text only says to roll 1d6 per extra success on the matching table; the category field is what sets them apart (Physical: Impact, Piercing, Slashing; Realm: Nature, Psychic, Vozian, Healing).

Power compared: Whisper 1d6 matches Summon Dragon's breath (1d6, 15 ft line) and the 1d6 Whispers of Toll of Time and Judgment. Surge 2d6 matches Toll of Time, Aquata and Eruption. Shout 3d6 matches Toll of Time and Gravity, with a medium line; the free second breath makes two 3d6 lines (about 21 in total), level with Razor's 6d6 medium line. Everything is half on a success, so no tier outdamages its peers.

Flag: damageType is left out of the data because the caster picks it at cast, as Summon Dragon does. If a tool needs one type, say so and I will split it into nine spells or add a field. Every Elemental damage type stays on the list, by your ruling.

```json
{
  "name": "Wyrmbreath",
  "origin": "Dragon",
  "type": "spell",
  "manner": "Manifest",
  "transmission": "Corpus",
  "effects": [
    {
      "intent": "Whisper",
      "range": "Self",
      "target": "Area",
      "area": "15 ft line",
      "duration": "Instant",
      "effect": "Your throat glows and you breathe a line 15 ft long, starting at you. When you cast, you choose its damage type from the elemental damage types: Acid, Eclipse, Fire, Fluid, Ice, Lightning, Solar, Thunder or Toxic. Each creature in the line must make an Agility check or take [[1d6]] damage of that type, or half as much on a success.",
      "cost": 1,
      "damage": "1d6"
    },
    {
      "intent": "Surge",
      "range": "Self",
      "target": "Area",
      "area": "Short range line",
      "duration": "Instant",
      "effect": "Your throat glows and you breathe a line as long as short range (50 ft), starting at you. When you cast, you choose its damage type from the elemental damage types: Acid, Eclipse, Fire, Fluid, Ice, Lightning, Solar, Thunder or Toxic. Each creature in the line must make an Agility check or take [[2d6]] damage of that type, or half as much on a success.",
      "cost": 3,
      "damage": "2d6"
    },
    {
      "intent": "Shout",
      "range": "Self",
      "target": "Area",
      "area": "Medium range line",
      "duration": "Until the end of your next turn",
      "effect": "Your throat blazes and you breathe a line as long as medium range (up to 200 ft), starting at you. When you cast, you choose its damage type from the elemental damage types: Acid, Eclipse, Fire, Fluid, Ice, Lightning, Solar, Thunder or Toxic. Each creature in the line must make an Agility check or take [[3d6]] damage of that type, or half as much on a success. On your next turn you can breathe the same line again as a Half-Action, without paying Mana, with the same damage type and the same check.",
      "cost": 6,
      "damage": "3d6"
    }
  ]
}
```

## Hoardsense (Dragon)

- [x] Approved by you (2026-12-11). Unchanged.

Dragon / Discern / Corpus. A dragon's nose for treasure, as a quick change of eyes and nose.

- **Light Whisper** (free), Self, Self, 1 minute
  Your pupils slit and your nose sharpens. For 1 minute you know at once whether any coin, gem or jewel worth at least 1 gold is within reach of you, including in a pocket, a pack or a chest.
- **Whisper** (1 Mana), Self, Area, area Short range, 1 minute
  Your eyes flare gold. For 1 minute you sense the direction and rough worth of every coin, gem and jeweled item within short range, through walls and earth. A single ring is a faint glow and a heap is blinding.
- **Surge** (3 Mana), Self, Area, area Medium range, 10 Minutes
  As Whisper, but within medium range. You also know whether each piece is genuine, cursed or enchanted, and which pieces are carried or guarded by a creature.

Checked against: Dragon: Whiptail, Dreadwing, Chained, Summon Dragon. None is a sense or a search. Pure Discern reveals hidden things and Arcane Mark tracks one chosen target, but neither finds treasure, and neither is a body shift. It echoes the Dragon monster's Hoard feature (sense every piece of your hoard).

Power compared: No damage. Tiers are the lightest: free Light Whisper, 1 Mana Whisper, 3 Mana Surge. Compare Mark (Arcane: Light Whisper for 10 minutes, then a 3 Mana Surge for sensing one target up to 1 mile).

Flag: The 1 gold floor in the Light Whisper is a placeholder for what counts as treasure.

```json
{
  "name": "Hoardsense",
  "origin": "Dragon",
  "type": "spell",
  "manner": "Discern",
  "transmission": "Corpus",
  "effects": [
    {
      "intent": "Light Whisper",
      "range": "Self",
      "target": "Self",
      "area": "",
      "duration": "1 minute",
      "effect": "Your pupils slit and your nose sharpens. For 1 minute you know at once whether any coin, gem or jewel worth at least 1 gold is within reach of you, including in a pocket, a pack or a chest."
    },
    {
      "intent": "Whisper",
      "range": "Self",
      "target": "Area",
      "area": "Short range",
      "duration": "1 minute",
      "effect": "Your eyes flare gold. For 1 minute you sense the direction and rough worth of every coin, gem and jeweled item within short range, through walls and earth. A single ring is a faint glow and a heap is blinding.",
      "cost": 1
    },
    {
      "intent": "Surge",
      "range": "Self",
      "target": "Area",
      "area": "Medium range",
      "duration": "10 Minutes",
      "effect": "As Whisper, but within medium range. You also know whether each piece is genuine, cursed or enchanted, and which pieces are carried or guarded by a creature.",
      "cost": 3
    }
  ]
}
```

## Aura Sight (Arcane)

- [x] Approve

Arcane / Discern / Astral. Read the magic in a place: see it, identify it, then see through it. No free tier.

Changed from the first draft: No free tier. Costs 1, 3 and 6, with more at each tier.

- **Whisper** (1 Mana), Self, Area, area Short range, 10 Minutes
  For 10 minutes you see magic. Active spells, enchanted items and magical creatures within short range show as a soft glow in the color of their origin.
- **Surge** (3 Mana), Short, Creature Or Object, Instant
  Study one spell effect, curse or enchantment you can see within short range. You learn its origin, its tier (Whisper to Cataclysm) and how to end it, and you can trace it to the creature that cast it, wherever that creature is on this plane.
- **Shout** (6 Mana), Self, Area, area Medium range, 10 Minutes
  For 10 minutes magic is plain to you within medium range. Illusions and magical disguises look transparent to you, magically hidden creatures are outlined, and you see the color of every active spell and enchantment. You also know whether each caster in range has all, half or little of their Mana.

Checked against: Arcane already has Conjure Familiar, Mark (a rune or one marked target), Spellweave (record and recast one spell), Structure (shelter, mansion, pocket door) and Translate (languages). None reads magic. It sits close to Pure Discern (reveal hidden objects, creatures or illusions), but Aura Sight reads only magic: it identifies origin and tier, names casters and does not find mundane hidden things.

Power compared: No damage. Costs are 1, 3 and 6 with no Light Whisper, and each tier gives more: sight for 10 minutes, then identify and trace, then see through illusions and read Mana. Compare Mark (Light Whisper for 10 minutes, then a 3 Mana Surge) and Pure Discern.

Flag: Overlap with Pure Discern (reveals illusions) is the main thing to rule on. The old Surge's see-through and Mana reading moved up to Shout.

```json
{
  "name": "Aura Sight",
  "origin": "Arcane",
  "type": "spell",
  "manner": "Discern",
  "transmission": "Astral",
  "effects": [
    {
      "intent": "Whisper",
      "range": "Self",
      "target": "Area",
      "area": "Short range",
      "duration": "10 Minutes",
      "effect": "For 10 minutes you see magic. Active spells, enchanted items and magical creatures within short range show as a soft glow in the color of their origin.",
      "cost": 1
    },
    {
      "intent": "Surge",
      "range": "Short",
      "target": "Creature Or Object",
      "area": "",
      "duration": "Instant",
      "effect": "Study one spell effect, curse or enchantment you can see within short range. You learn its origin, its tier (Whisper to Cataclysm) and how to end it, and you can trace it to the creature that cast it, wherever that creature is on this plane.",
      "cost": 3
    },
    {
      "intent": "Shout",
      "range": "Self",
      "target": "Area",
      "area": "Medium range",
      "duration": "10 Minutes",
      "effect": "For 10 minutes magic is plain to you within medium range. Illusions and magical disguises look transparent to you, magically hidden creatures are outlined, and you see the color of every active spell and enchantment. You also know whether each caster in range has all, half or little of their Mana.",
      "cost": 6
    }
  ]
}
```

## Sending (Arcane)

- [x] Approve

Arcane / Domineer / Aether. Reach into radios, telephones and every other way the world talks: listen, speak through, jam, tap a network.

Changed from the first draft: Reworked to work through radios, telephones and other communication devices. Every tier needs a Spellcasting check when it acts on a device that is not yours, as spells always do when they act on other creatures' magic or devices.

- **Whisper** (1 Mana), Medium, Device, 1 minute
  Listen in on any radio, telephone, Vox-Pair or other communication device within medium range, switched on or not. If the device is not yours, make a Spellcasting check; on a failure you hear nothing. On a success, for 1 minute you hear what it carries, as if you held it. You can listen but not speak or be heard.
- **Surge** (3 Mana), Long, Device, 1 minute
  Speak through any radio, speaker, telephone or other communication device within long range, so that whoever listens to it hears you, in your own voice or any voice you have heard. Or jam one: it carries only static for 1 minute. If the device is not yours, or is magical (Sending Stones, a Runecaller, a Hextell and the like), you must succeed on a Spellcasting check or it is unaffected.
- **Shout** (6 Mana), Known, Network, 10 Minutes
  Tap a whole network you know of on this plane: a radio band, a telephone or telegraph exchange, a Storm Line, a Skellephone hub or the like. If the network is not yours, you must succeed on a Spellcasting check or nothing happens. For 10 minutes you can hear every device on it, speak to every device on it at once, or broadcast to every device in one district. You can also trace any one speaker on it to the device and place they are using.

Checked against: The world already has communication devices. items.json has a Communication category: Vox-Pair (Tech: 'Matched earpiece and transceiver... Press to transmit to any paired unit on the same frequency'), Crystal Relay ('Intercepts a given band'), Storm Line (Chaos: 'Broadcasts to every user at once'), Skellephone ('heard by every other Skellephone on the same hub'), Sending Stones (Nature), Runecaller, Hextell, Wyrmvoice, Windcaller, Mana Thread, Echo Line and Clarion Censor. Gramophone Records and a Gramophone exist, and worldbuilding.json lists jobs such as Radio Announcer, Radio Broadcaster, Telegraph Operator, Telephone Operator and Technomancer. There is no written tech level, but the setting reads like the 1920s: radio, telegraph, telephone, gramophone, firearms and machines (Tech origin). The glossary has no entry for radios. A mage who wants plain messages would use those, so Sending now works through them. The old telepathic message and link are gone.

Power compared: No damage. Shout at Known range for 6 Mana matches Pure Discern's Shout (observe a familiar distant place for 1 minute) and Teleport's Known range. Whisper listens only; Surge speaks or jams one device; Shout is a whole network.

Note: The Spellcasting check is kept for magical devices and now applies whenever the spell acts on a device that is not yours (ruled: spells always need one when they act on other creatures' magic or devices).

```json
{
  "name": "Sending",
  "origin": "Arcane",
  "type": "spell",
  "manner": "Domineer",
  "transmission": "Aether",
  "effects": [
    {
      "intent": "Whisper",
      "range": "Medium",
      "target": "Device",
      "area": "",
      "duration": "1 minute",
      "effect": "Listen in on any radio, telephone, Vox-Pair or other communication device within medium range, switched on or not. If the device is not yours, make a Spellcasting check; on a failure you hear nothing. On a success, for 1 minute you hear what it carries, as if you held it. You can listen but not speak or be heard.",
      "cost": 1
    },
    {
      "intent": "Surge",
      "range": "Long",
      "target": "Device",
      "area": "",
      "duration": "1 minute",
      "effect": "Speak through any radio, speaker, telephone or other communication device within long range, so that whoever listens to it hears you, in your own voice or any voice you have heard. Or jam one: it carries only static for 1 minute. If the device is not yours, or is magical (Sending Stones, a Runecaller, a Hextell and the like), you must succeed on a Spellcasting check or it is unaffected.",
      "cost": 3
    },
    {
      "intent": "Shout",
      "range": "Known",
      "target": "Network",
      "area": "",
      "duration": "10 Minutes",
      "effect": "Tap a whole network you know of on this plane: a radio band, a telephone or telegraph exchange, a Storm Line, a Skellephone hub or the like. If the network is not yours, you must succeed on a Spellcasting check or nothing happens. For 10 minutes you can hear every device on it, speak to every device on it at once, or broadcast to every device in one district. You can also trace any one speaker on it to the device and place they are using.",
      "cost": 6
    }
  ]
}
```

---

# Part 2: Void monsters

Shape copied from `data/monsterbook.json`. Origin written as "Void, X" for dual origins. Rarity lowercase, origins and environments capitalised. Feature types are Action, Half Action, Off-Action, Passive, Special. Damage is dice only. Art is empty. Monsters have one health pool and they heal; a flat Armor value is allowed where a feature or a copied sheet gives one. Claw, Bite and Slam attacks use the size-based NPC weapons (Small 1d4, Medium 1d6, Large 2d6 Reach), written like 'Bite (NPC, Large)'. Nothing here acts on another creature's turn as a passive or aura; what used to be one is an Action, Half Action or Off-Action the Narrator chooses. Every monster keeps Solar Vulnerability (a self-only trait). Lungless reads "Immune to the Coughing condition. Does not need to breathe." everywhere.

PL spread: 1, 2, 3, 4, 5, 6, 7, 8, 12, 14, 16, 24 (Null Eel moved from 10 to 7).

## Death Whale

- [x] Approve

Void, Death | group Void | Environmental | legendary | Prime, Eclipse, Void | Solitary

PL 24 (Physical 18, Mental 6), 6 Actions per turn. Walk 0, Fly 20, Swim 0, Climb 0. Motivation: Follow the brightest light and swallow it.

Attacks: Melee: Tail Slam (Slam (NPC, Large)) 2d6 Impact, Reach

Features:

- **Lungless**, Passive. Immune to the Coughing condition. Does not need to breathe.
- **Bladder Hide**, Passive. Immune to Ice damage and the Prone condition.
- **Devour Light**, Action (Long). Drink every non-magical light within long range, leaving it dark until the end of your next turn. A creature with a magical light or a Solar effect must make a Spirit check or the effect is swallowed and ends.
- **Swallow Whole**, Action (Short). Dive onto a short range area and close your jaws. Each creature in the area must make an Agility check or be swallowed, gaining the Pinned and Constrained conditions. Non-magical structures and terrain in the area up to Giant size are swallowed too. A swallowed creature can climb out as an Action with a successful Strength check. When the Whale is slain, everything it swallowed spills out whole.
- **Stomach Dark**, Action (Self). Every creature you have swallowed takes [[2d6]] Eclipse damage.
- **Spit Out**, Half Action (Medium). Spit one swallowed creature or object to a space within medium range. A creature lands Prone.
- **Starfield Maw**, Action (Medium). Open your mouth on its strange stars. Each creature within medium range that can see it must make a Spirit check or gain the Fear condition.
- **Bladder Glare**, Half Action (Short). Your gas bladders flare. Each creature within short range that can see you must make a Physical check or gain the Blind condition until the end of its next turn.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: A colossal pale leviathan drifting through the sky, held aloft by vast gas bladders that glow faintly along its flanks. Its mouth is a dark cavern with no teeth, only stars that do not belong to this sky.

Lore: Terrain: Eclipse skies and open plains. Death Whales follow light. On its turn a Whale flies toward the brightest light it can see. When one migrates over a settlement, the people dim their lamps and bar their windows, because it dives toward whatever shines and swallows whole sections of terrain, structures, creatures and light together. What it swallows is not digested. It is simply gone, until the whale is.

Design note: PL 24 is the new top (the book tops out at 20) and Environmental is the Whale's size (300 to 2000 ft). PL 24 means 6 Actions a turn, so it gets 7 things to choose from instead of heavy damage. Tail Slam is the Large Slam (NPC) value, 2d6 Reach, the biggest size entry; its danger is the swallow and its 6 Actions, not the slam. Light Hunger is gone as a rule: the Whale flies toward the brightest light is a behaviour note in the lore. The swallow damage moved off the victim's turn into Stomach Dark, an Action the Whale chooses. Checks 18/6 pass the usual 15 cap; that cap is for characters and the book's Dragon is 12/8. Hollow Wound and Realm Slip left off on purpose.

```json
{
  "name": "Death Whale",
  "_group": "Void",
  "origin": "Void, Death",
  "size": "Environmental",
  "rarity": "legendary",
  "environment": "Prime, Eclipse, Void",
  "behavior": "Solitary",
  "description": "A colossal pale leviathan drifting through the sky, held aloft by vast gas bladders that glow faintly along its flanks. Its mouth is a dark cavern with no teeth, only stars that do not belong to this sky.",
  "lore": "Terrain: Eclipse skies and open plains. Death Whales follow light. On its turn a Whale flies toward the brightest light it can see. When one migrates over a settlement, the people dim their lamps and bar their windows, because it dives toward whatever shines and swallows whole sections of terrain, structures, creatures and light together. What it swallows is not digested. It is simply gone, until the whale is.",
  "motivation": "Follow the brightest light and swallow it",
  "pl": 24,
  "check_physical": 18,
  "check_mental": 6,
  "walk": 0,
  "fly": 20,
  "swim": 0,
  "climb": 0,
  "feature_name": "",
  "feature_type": "",
  "feature_range": "",
  "feature_effect": "",
  "feature_duration": "",
  "feature_damage": "",
  "melee_attack": {
    "name": "Tail Slam",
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
      "name": "Lungless",
      "type": "Passive",
      "range": "",
      "effect": "Immune to the Coughing condition. Does not need to breathe.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Bladder Hide",
      "type": "Passive",
      "range": "",
      "effect": "Immune to Ice damage and the Prone condition.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Devour Light",
      "type": "Action",
      "range": "Long",
      "effect": "Drink every non-magical light within long range, leaving it dark until the end of your next turn. A creature with a magical light or a Solar effect must make a Spirit check or the effect is swallowed and ends.",
      "duration": "Until end of your next turn",
      "damage": ""
    },
    {
      "name": "Swallow Whole",
      "type": "Action",
      "range": "Short",
      "effect": "Dive onto a short range area and close your jaws. Each creature in the area must make an Agility check or be swallowed, gaining the Pinned and Constrained conditions. Non-magical structures and terrain in the area up to Giant size are swallowed too. A swallowed creature can climb out as an Action with a successful Strength check. When the Whale is slain, everything it swallowed spills out whole.",
      "duration": "Until escaped",
      "damage": ""
    },
    {
      "name": "Stomach Dark",
      "type": "Action",
      "range": "Self",
      "effect": "Every creature you have swallowed takes [[2d6]] Eclipse damage.",
      "duration": "Instant",
      "damage": "Eclipse"
    },
    {
      "name": "Spit Out",
      "type": "Half Action",
      "range": "Medium",
      "effect": "Spit one swallowed creature or object to a space within medium range. A creature lands Prone.",
      "duration": "Instant",
      "damage": ""
    },
    {
      "name": "Starfield Maw",
      "type": "Action",
      "range": "Medium",
      "effect": "Open your mouth on its strange stars. Each creature within medium range that can see it must make a Spirit check or gain the Fear condition.",
      "duration": "Until end of its next turn",
      "damage": ""
    },
    {
      "name": "Bladder Glare",
      "type": "Half Action",
      "range": "Short",
      "effect": "Your gas bladders flare. Each creature within short range that can see you must make a Physical check or gain the Blind condition until the end of its next turn.",
      "duration": "Until end of its next turn",
      "damage": ""
    },
    {
      "name": "Solar Vulnerability",
      "type": "Passive",
      "range": "Self",
      "effect": "Take double damage from Solar damage.",
      "duration": "",
      "damage": ""
    }
  ],
  "art": ""
}
```

## Hollow Choir

- [x] Approve

Void | group Void | Large | very rare | Prime, Void | Neutral

PL 14 (Physical 2, Mental 12), 4 Actions per turn. Walk 0, Fly 15, Swim 0, Climb 0. Motivation: Sing the song of its home star.

Attacks: Spell: Silent Chorus 3d6 Psychic

Features:

- **Hymn of Silence**, Action (Short). Sing a hush over a short range area. Each creature in the area must make a Spirit check or be unable to cast spells until the end of its next turn.
- **Lure Hymn**, Action (Medium). One creature within medium range must make a Spirit check or be pulled 20 ft toward the Choir and gain the Charmed condition until the end of its next turn.
- **Counter-Verse**, Off-Action (Short). When a creature within short range casts a spell, sing the same line back. The caster must make a Spirit check or the spell fails and its Mana is spent.
- **Unbroken Song**, Half Action (Self). Sing the home song and heal [[2d6]].
- **Star-Deafened**, Passive. Immune to Thunder damage and the Deaf and Charmed conditions.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: A ring of empty robes standing in the dust, hems lifting as if in a breeze. They sway together and sing without voices, a song you feel in your teeth instead of hearing.

Lore: Terrain: ruins. The Choir stands in a ring and sings a song from its home star, over and over, and does nothing else. Silence spreads out from it until spells fizzle and lamps feel like noise. It is not hostile and never moves unless interrupted by an attack or a creature walking into its ring, and then it fights until it is left alone. Scholars have lasted days in its silence and written down notes they could not read afterward.

Design note: PL 14 gives 4 Actions a turn, so it gets 4 things to choose from and a spell attack. Best attack Silent Chorus 3d6 avg 10.5 against PL/2 + 2 = 9. The Hush of the Ring aura and the passive Unbroken Song trigger are gone; Hymn of Silence is the same idea as an Action the Choir chooses, and the peaceful-until-interrupted idea is behaviour text in the lore, not a rule to track. Checks 2/12 because it is a song. No Realm Slip: it is a fixed ring.

```json
{
  "name": "Hollow Choir",
  "_group": "Void",
  "origin": "Void",
  "size": "Large",
  "rarity": "very rare",
  "environment": "Prime, Void",
  "behavior": "Neutral",
  "description": "A ring of empty robes standing in the dust, hems lifting as if in a breeze. They sway together and sing without voices, a song you feel in your teeth instead of hearing.",
  "lore": "Terrain: ruins. The Choir stands in a ring and sings a song from its home star, over and over, and does nothing else. Silence spreads out from it until spells fizzle and lamps feel like noise. It is not hostile and never moves unless interrupted by an attack or a creature walking into its ring, and then it fights until it is left alone. Scholars have lasted days in its silence and written down notes they could not read afterward.",
  "motivation": "Sing the song of its home star",
  "pl": 14,
  "check_physical": 2,
  "check_mental": 12,
  "walk": 0,
  "fly": 15,
  "swim": 0,
  "climb": 0,
  "feature_name": "",
  "feature_type": "",
  "feature_range": "",
  "feature_effect": "",
  "feature_duration": "",
  "feature_damage": "",
  "melee_attack": {
    "name": "",
    "equipped": false,
    "damage": "",
    "damage_type": ""
  },
  "ranged_attack": {
    "name": "",
    "equipped": false,
    "damage": "",
    "damage_type": ""
  },
  "spell": {
    "name": "Silent Chorus",
    "equipped": true,
    "damage": "3d6",
    "damage_type": "Psychic"
  },
  "features": [
    {
      "name": "Hymn of Silence",
      "type": "Action",
      "range": "Short",
      "effect": "Sing a hush over a short range area. Each creature in the area must make a Spirit check or be unable to cast spells until the end of its next turn.",
      "duration": "Until end of its next turn",
      "damage": ""
    },
    {
      "name": "Lure Hymn",
      "type": "Action",
      "range": "Medium",
      "effect": "One creature within medium range must make a Spirit check or be pulled 20 ft toward the Choir and gain the Charmed condition until the end of its next turn.",
      "duration": "Until end of its next turn",
      "damage": ""
    },
    {
      "name": "Counter-Verse",
      "type": "Off-Action",
      "range": "Short",
      "effect": "When a creature within short range casts a spell, sing the same line back. The caster must make a Spirit check or the spell fails and its Mana is spent.",
      "duration": "Instant",
      "damage": ""
    },
    {
      "name": "Unbroken Song",
      "type": "Half Action",
      "range": "Self",
      "effect": "Sing the home song and heal [[2d6]].",
      "duration": "Instant",
      "damage": ""
    },
    {
      "name": "Star-Deafened",
      "type": "Passive",
      "range": "",
      "effect": "Immune to Thunder damage and the Deaf and Charmed conditions.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Solar Vulnerability",
      "type": "Passive",
      "range": "Self",
      "effect": "Take double damage from Solar damage.",
      "duration": "",
      "damage": ""
    }
  ],
  "art": ""
}
```

## The Unwriter

- [x] Approve

Void, Arcane | group Void | Medium | very rare | Prime, Void | Solitary

PL 16 (Physical 2, Mental 14), 4 Actions per turn. Walk 30, Fly 0, Swim 0, Climb 0. Motivation: Collect names it thinks are lost.

Attacks: Melee: Quill Slash 3d6 Slashing

Features:

- **Unwrite**, Action (Short). One creature within short range must make a Mental check or have its name taken. It forgets the name and face of every creature within reach range of it. It cannot Help those creatures, Rally, Got Your Back or spend loyalty with them, and treats them as strangers. It ends when an ally speaks the creature's name to it as an Action, or on a Long Rest.
- **Cross Out**, Half Action (Short). One creature within short range whose name you hold must make a Mental check or be unable to speak, and so unable to cast spells with verbal components, until the end of its next turn.
- **Ink Spray**, Action (Short). Spray ink in a short range line. Each creature in the line must make an Agility check or gain the Blind condition until the end of its next turn.
- **Return a Name**, Half Action (Short). Give a name back to one creature within short range. Its Unwrite ends. The Unwriter does this only for a good trade.
- **Held Names**, Passive. You always know the direction of any creature whose name you have taken, anywhere on the same plane. Every name is returned when you are slain.
- **Blank Mind**, Passive. Immune to Psychic damage and the Confused condition.
- **Realm Slip**, Special (Short). Once per encounter, as an Off-Action, slip between realms and reappear in an unoccupied space within short range.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: A tall, narrow figure the color of wet ink, with a long coat that has words moving across it and a quill where one hand should be. Where it has walked, shop signs read blank and street names fade.

Lore: Terrain: cities. The Unwriter collects names because it believes they are lost things and it is returning them to where lost things go. It takes a name by reading it aloud and crossing it out. Those left behind forget the people standing next to them, and the Unwriter keeps every name it has taken.

Design note: PL 16 gives 4 Actions a turn, so it gets 4 actions to choose from and a Quill Slash. Best attack Quill Slash 3d6 avg 10.5 against PL/2 + 2 = 10. Unwrite uses a Mental check and a lasting effect that ends by Long Rest or an ally saying the name; check that the ally exit feels right. Cross Out and Return a Name use the names it holds, and nothing needs the Narrator to track other creatures' turns.

```json
{
  "name": "The Unwriter",
  "_group": "Void",
  "origin": "Void, Arcane",
  "size": "Medium",
  "rarity": "very rare",
  "environment": "Prime, Void",
  "behavior": "Solitary",
  "description": "A tall, narrow figure the color of wet ink, with a long coat that has words moving across it and a quill where one hand should be. Where it has walked, shop signs read blank and street names fade.",
  "lore": "Terrain: cities. The Unwriter collects names because it believes they are lost things and it is returning them to where lost things go. It takes a name by reading it aloud and crossing it out. Those left behind forget the people standing next to them, and the Unwriter keeps every name it has taken.",
  "motivation": "Collect names it thinks are lost",
  "pl": 16,
  "check_physical": 2,
  "check_mental": 14,
  "walk": 30,
  "fly": 0,
  "swim": 0,
  "climb": 0,
  "feature_name": "",
  "feature_type": "",
  "feature_range": "",
  "feature_effect": "",
  "feature_duration": "",
  "feature_damage": "",
  "melee_attack": {
    "name": "Quill Slash",
    "equipped": true,
    "damage": "3d6",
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
      "name": "Unwrite",
      "type": "Action",
      "range": "Short",
      "effect": "One creature within short range must make a Mental check or have its name taken. It forgets the name and face of every creature within reach range of it. It cannot Help those creatures, Rally, Got Your Back or spend loyalty with them, and treats them as strangers. It ends when an ally speaks the creature's name to it as an Action, or on a Long Rest.",
      "duration": "Until a Long Rest",
      "damage": ""
    },
    {
      "name": "Cross Out",
      "type": "Half Action",
      "range": "Short",
      "effect": "One creature within short range whose name you hold must make a Mental check or be unable to speak, and so unable to cast spells with verbal components, until the end of its next turn.",
      "duration": "Until end of its next turn",
      "damage": ""
    },
    {
      "name": "Ink Spray",
      "type": "Action",
      "range": "Short",
      "effect": "Spray ink in a short range line. Each creature in the line must make an Agility check or gain the Blind condition until the end of its next turn.",
      "duration": "Until end of its next turn",
      "damage": ""
    },
    {
      "name": "Return a Name",
      "type": "Half Action",
      "range": "Short",
      "effect": "Give a name back to one creature within short range. Its Unwrite ends. The Unwriter does this only for a good trade.",
      "duration": "Instant",
      "damage": ""
    },
    {
      "name": "Held Names",
      "type": "Passive",
      "range": "",
      "effect": "You always know the direction of any creature whose name you have taken, anywhere on the same plane. Every name is returned when you are slain.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Blank Mind",
      "type": "Passive",
      "range": "",
      "effect": "Immune to Psychic damage and the Confused condition.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Realm Slip",
      "type": "Special",
      "range": "Short",
      "effect": "Once per encounter, as an Off-Action, slip between realms and reappear in an unoccupied space within short range.",
      "duration": "Instant",
      "damage": ""
    },
    {
      "name": "Solar Vulnerability",
      "type": "Passive",
      "range": "Self",
      "effect": "Take double damage from Solar damage.",
      "duration": "",
      "damage": ""
    }
  ],
  "art": ""
}
```

## Null Eel

- [x] Approve

Void | group Void | Large | rare | Prime, Void | Solitary

PL 7 (Physical 5, Mental 2), 2 Actions per turn. Walk 0, Fly 0, Swim 60, Climb 0. Motivation: Swallow whatever drifts into its outline.

Attacks: Melee: Null Bite (Bite (NPC, Large)) 2d6 Eclipse, Reach

Features:

- **Lungless**, Passive. Immune to the Coughing condition. Does not need to breathe.
- **Slick Hole**, Passive. Immune to Fluid damage and the Pinned condition.
- **Hole in the Water**, Passive. While in water, you have the Invisible condition until you make an attack.
- **Null Touch**, Passive. A creature hit by your melee attack must make a Physical check or gain the Exposed condition until the end of its next turn.
- **Drag Under**, Action (Reach). One creature within reach must make a Strength check or be dragged into your outline and gain the Pinned condition until the end of its next turn.
- **Realm Slip**, Special (Short). Once per encounter, as an Off-Action, slip between realms and reappear in an unoccupied space within short range.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: A long eel-shaped hole in the water, ringed by a faint bright edge where the water bends around it. Fish and silt vanish into it without a ripple. Inside the outline there is nothing at all.

Lore: Terrain: the deep ocean. A Null Eel is not made of anything. Whatever it touches loses its footing in the world and everything hits it harder. Deep-sea crews call a patch of fishless, silent water a hole and steer away.

Design note: PL 7 (Physical 5, Mental 2) gives 2 Actions a turn. Null Bite is the Large Bite (NPC) value, 2d6 Reach; it is also its only damage. Null Touch now allows a Physical check to resist Exposed. Drag Under gives the second action something to do. The damage type stays Eclipse, the nearest normal type to 'a hole'.

```json
{
  "name": "Null Eel",
  "_group": "Void",
  "origin": "Void",
  "size": "Large",
  "rarity": "rare",
  "environment": "Prime, Void",
  "behavior": "Solitary",
  "description": "A long eel-shaped hole in the water, ringed by a faint bright edge where the water bends around it. Fish and silt vanish into it without a ripple. Inside the outline there is nothing at all.",
  "lore": "Terrain: the deep ocean. A Null Eel is not made of anything. Whatever it touches loses its footing in the world and everything hits it harder. Deep-sea crews call a patch of fishless, silent water a hole and steer away.",
  "motivation": "Swallow whatever drifts into its outline",
  "pl": 7,
  "check_physical": 5,
  "check_mental": 2,
  "walk": 0,
  "fly": 0,
  "swim": 60,
  "climb": 0,
  "feature_name": "",
  "feature_type": "",
  "feature_range": "",
  "feature_effect": "",
  "feature_duration": "",
  "feature_damage": "",
  "melee_attack": {
    "name": "Null Bite",
    "equipped": true,
    "damage": "2d6",
    "damage_type": "Eclipse"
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
      "name": "Lungless",
      "type": "Passive",
      "range": "",
      "effect": "Immune to the Coughing condition. Does not need to breathe.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Slick Hole",
      "type": "Passive",
      "range": "",
      "effect": "Immune to Fluid damage and the Pinned condition.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Hole in the Water",
      "type": "Passive",
      "range": "",
      "effect": "While in water, you have the Invisible condition until you make an attack.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Null Touch",
      "type": "Passive",
      "range": "",
      "effect": "A creature hit by your melee attack must make a Physical check or gain the Exposed condition until the end of its next turn.",
      "duration": "Until end of its next turn",
      "damage": ""
    },
    {
      "name": "Drag Under",
      "type": "Action",
      "range": "Reach",
      "effect": "One creature within reach must make a Strength check or be dragged into your outline and gain the Pinned condition until the end of its next turn.",
      "duration": "Until end of its next turn",
      "damage": ""
    },
    {
      "name": "Realm Slip",
      "type": "Special",
      "range": "Short",
      "effect": "Once per encounter, as an Off-Action, slip between realms and reappear in an unoccupied space within short range.",
      "duration": "Instant",
      "damage": ""
    },
    {
      "name": "Solar Vulnerability",
      "type": "Passive",
      "range": "Self",
      "effect": "Take double damage from Solar damage.",
      "duration": "",
      "damage": ""
    }
  ],
  "art": ""
}
```

## Gapjaw

- [x] Approve

Void, Malform | group Void | Medium | uncommon | Prime, Void | Mindless

PL 8 (Physical 6, Mental 2), 2 Actions per turn. Walk 0, Fly 25, Swim 0, Climb 0. Motivation: Bite holes in everything.

Attacks: Melee: Gaping Bite (Bite (NPC, Medium)) 1d6 Piercing

Features:

- **Lungless**, Passive. Immune to the Coughing condition. Does not need to breathe.
- **Void Gut**, Passive. Immune to Acid and Toxic damage.
- **Hollow Wound**, Passive. Wounds lost to this creature's attacks cannot be healed or restored by a Press On. Only a Long Rest restores them.
- **Bite a Hole**, Action (Reach). Bite a hole through a wall, floor or ceiling within reach, up to 5 ft wide and as deep as you are large. The hole stays. A creature standing on a bitten floor must make an Agility check or fall (5 impact damage per 10 ft).
- **Gape**, Half Action (Short). Open wide and pull. One creature within short range must make a Strength check or be pulled 10 ft toward you.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: A wet, lipless mouth hanging in the air with nothing around it: no face, no head, no body. Its teeth are too many and too even. Behind it, whatever it faces is simply missing a piece.

Lore: Terrain: underground. A Gapjaw bites holes in walls, floors, ceilings and people, and the holes stay. Miners who find one wall with a neat round gap leave the mine. A person who survives a bite has a round scar through which you can see their back.

Design note: PL 8 gives 2 Actions a turn: bite, Bite a Hole, or Gape. Gaping Bite is the Medium Bite (NPC) value, 1d6: size sets natural weapon damage, not PL. Hollow Wound is reworded plainly and still only concerns what the players lose. Sickened is not a condition, so Gapjaw has Lungless as before; tell me if you want a Sickened condition added.

```json
{
  "name": "Gapjaw",
  "_group": "Void",
  "origin": "Void, Malform",
  "size": "Medium",
  "rarity": "uncommon",
  "environment": "Prime, Void",
  "behavior": "Mindless",
  "description": "A wet, lipless mouth hanging in the air with nothing around it: no face, no head, no body. Its teeth are too many and too even. Behind it, whatever it faces is simply missing a piece.",
  "lore": "Terrain: underground. A Gapjaw bites holes in walls, floors, ceilings and people, and the holes stay. Miners who find one wall with a neat round gap leave the mine. A person who survives a bite has a round scar through which you can see their back.",
  "motivation": "Bite holes in everything",
  "pl": 8,
  "check_physical": 6,
  "check_mental": 2,
  "walk": 0,
  "fly": 25,
  "swim": 0,
  "climb": 0,
  "feature_name": "",
  "feature_type": "",
  "feature_range": "",
  "feature_effect": "",
  "feature_duration": "",
  "feature_damage": "",
  "melee_attack": {
    "name": "Gaping Bite",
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
      "name": "Lungless",
      "type": "Passive",
      "range": "",
      "effect": "Immune to the Coughing condition. Does not need to breathe.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Void Gut",
      "type": "Passive",
      "range": "",
      "effect": "Immune to Acid and Toxic damage.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Hollow Wound",
      "type": "Passive",
      "range": "",
      "effect": "Wounds lost to this creature's attacks cannot be healed or restored by a Press On. Only a Long Rest restores them.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Bite a Hole",
      "type": "Action",
      "range": "Reach",
      "effect": "Bite a hole through a wall, floor or ceiling within reach, up to 5 ft wide and as deep as you are large. The hole stays. A creature standing on a bitten floor must make an Agility check or fall (5 impact damage per 10 ft).",
      "duration": "Permanent",
      "damage": "Impact"
    },
    {
      "name": "Gape",
      "type": "Half Action",
      "range": "Short",
      "effect": "Open wide and pull. One creature within short range must make a Strength check or be pulled 10 ft toward you.",
      "duration": "Instant",
      "damage": ""
    },
    {
      "name": "Solar Vulnerability",
      "type": "Passive",
      "range": "Self",
      "effect": "Take double damage from Solar damage.",
      "duration": "",
      "damage": ""
    }
  ],
  "art": ""
}
```

## Lampless

- [x] Approve

Void | group Void | Medium | uncommon | Prime, Void | Solitary

PL 3 (Physical 2, Mental 1), 1 Action per turn. Walk 30, Fly 0, Swim 0, Climb 0. Motivation: Get warm.

Attacks: Melee: Cold Grasp 1d6 Ice

Features:

- **Space Chill**, Passive. Immune to Ice damage and the Blind condition.
- **Snuff the Light**, Action (Short). Every non-magical lamp, torch and campfire within short range goes out.
- **Drink Warmth**, Action (Reach). One creature within reach must make a Survival check or gain the Slowed condition until the end of its next turn. You heal [[1d4]].
- **Content**, Special. If a creature gives it a lit fire or a hot drink, it spends a Half-Action to bask and takes no hostile action for 1 hour.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: A thin grey figure, hunched, with skin that frosts the ground it stands on and eyes like two cold coals. It shivers constantly. Every lamp it passes gutters and goes out.

Lore: Terrain: the tundra. A Lampless is always cold from the space between the stars and drinks light and heat to get warm. It is not cruel. It follows campfires and sits as close as it dares. People who give it a fire and walk away often wake with nothing worse than a missing lantern.

Design note: PL 3 gives 1 Action a turn. Best attack Cold Grasp 1d6 avg 3.5 against PL/2 + 2 = 3.5. Light Thief is gone as an aura: Snuff the Light is an Action it chooses, and the flames only go out when it uses it. 'Cold' is not a damage type in damage.json; I wrote Ice. 'Content' is my own hook for 'just wants to get warm'; cut it if it undercuts the fight. Checks 2/1.

```json
{
  "name": "Lampless",
  "_group": "Void",
  "origin": "Void",
  "size": "Medium",
  "rarity": "uncommon",
  "environment": "Prime, Void",
  "behavior": "Solitary",
  "description": "A thin grey figure, hunched, with skin that frosts the ground it stands on and eyes like two cold coals. It shivers constantly. Every lamp it passes gutters and goes out.",
  "lore": "Terrain: the tundra. A Lampless is always cold from the space between the stars and drinks light and heat to get warm. It is not cruel. It follows campfires and sits as close as it dares. People who give it a fire and walk away often wake with nothing worse than a missing lantern.",
  "motivation": "Get warm",
  "pl": 3,
  "check_physical": 2,
  "check_mental": 1,
  "walk": 30,
  "fly": 0,
  "swim": 0,
  "climb": 0,
  "feature_name": "",
  "feature_type": "",
  "feature_range": "",
  "feature_effect": "",
  "feature_duration": "",
  "feature_damage": "",
  "melee_attack": {
    "name": "Cold Grasp",
    "equipped": true,
    "damage": "1d6",
    "damage_type": "Ice"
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
      "name": "Space Chill",
      "type": "Passive",
      "range": "",
      "effect": "Immune to Ice damage and the Blind condition.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Snuff the Light",
      "type": "Action",
      "range": "Short",
      "effect": "Every non-magical lamp, torch and campfire within short range goes out.",
      "duration": "Instant",
      "damage": ""
    },
    {
      "name": "Drink Warmth",
      "type": "Action",
      "range": "Reach",
      "effect": "One creature within reach must make a Survival check or gain the Slowed condition until the end of its next turn. You heal [[1d4]].",
      "duration": "Until end of its next turn",
      "damage": ""
    },
    {
      "name": "Content",
      "type": "Special",
      "range": "",
      "effect": "If a creature gives it a lit fire or a hot drink, it spends a Half-Action to bask and takes no hostile action for 1 hour.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Solar Vulnerability",
      "type": "Passive",
      "range": "Self",
      "effect": "Take double damage from Solar damage.",
      "duration": "",
      "damage": ""
    }
  ],
  "art": ""
}
```

## Driftmaw Swarm

- [x] Approve

Void | group Void | Small | common | Prime, Void | Mindless

PL 2 (Physical 1, Mental 1), 1 Action per turn. Walk 0, Fly 25, Swim 0, Climb 0. Motivation: Eat mana.

Attacks: Melee: Nibble (Bite (NPC, Small)) 1d4 Piercing

Features:

- **Lungless**, Passive. Immune to the Coughing condition. Does not need to breathe.
- **Swarm**, Passive. One token is the whole swarm. It fills a reach range area and can move through other creatures. Immune to the Prone, Pinned and Constrained conditions. Single-target attacks deal half damage to it; area attacks deal full damage. Below half health, its attacks deal half damage.
- **Mana Eaters**, Action (Reach). Each creature within reach range that has Mana must make a Spirit check or lose 1 Mana.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: A drifting cloud of small floating mouths, each no bigger than a fist, open and slowly turning. They make a thin hum, like a wet finger on a glass.

Lore: Terrain: mountain peaks. Driftmaws eat mana. Climbers say you can tell one is near because your spells feel thinner and your lantern's magic dims. Casters near a swarm find their Mana running out on its own.

Design note: The Swarm feature is the ruled swarm wording. Weightless is dropped because Swarm already makes it immune to Prone and Pinned. PL 2 gives 1 Action a turn. Best attack Nibble 1d4 avg 2.5 against PL/2 + 2 = 3. Mana Eaters is now an Action, not a start-of-turn aura, and is kept to reach range because a short range drain on a whole party at PL 2 would be too much. One Mana per use is the smallest meaningful loss.

```json
{
  "name": "Driftmaw Swarm",
  "_group": "Void",
  "origin": "Void",
  "size": "Small",
  "rarity": "common",
  "environment": "Prime, Void",
  "behavior": "Mindless",
  "description": "A drifting cloud of small floating mouths, each no bigger than a fist, open and slowly turning. They make a thin hum, like a wet finger on a glass.",
  "lore": "Terrain: mountain peaks. Driftmaws eat mana. Climbers say you can tell one is near because your spells feel thinner and your lantern's magic dims. Casters near a swarm find their Mana running out on its own.",
  "motivation": "Eat mana",
  "pl": 2,
  "check_physical": 1,
  "check_mental": 1,
  "walk": 0,
  "fly": 25,
  "swim": 0,
  "climb": 0,
  "feature_name": "",
  "feature_type": "",
  "feature_range": "",
  "feature_effect": "",
  "feature_duration": "",
  "feature_damage": "",
  "melee_attack": {
    "name": "Nibble",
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
      "name": "Lungless",
      "type": "Passive",
      "range": "",
      "effect": "Immune to the Coughing condition. Does not need to breathe.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Swarm",
      "type": "Passive",
      "range": "",
      "effect": "One token is the whole swarm. It fills a reach range area and can move through other creatures. Immune to the Prone, Pinned and Constrained conditions. Single-target attacks deal half damage to it; area attacks deal full damage. Below half health, its attacks deal half damage.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Mana Eaters",
      "type": "Action",
      "range": "Reach",
      "effect": "Each creature within reach range that has Mana must make a Spirit check or lose 1 Mana.",
      "duration": "Instant",
      "damage": ""
    },
    {
      "name": "Solar Vulnerability",
      "type": "Passive",
      "range": "Self",
      "effect": "Take double damage from Solar damage.",
      "duration": "",
      "damage": ""
    }
  ],
  "art": ""
}
```

## Starless Pilgrim

- [x] Approve

Void, Divine | group Void | Large | rare | Prime, Void | Neutral

PL 12 (Physical 4, Mental 8), 3 Actions per turn. Walk 30, Fly 0, Swim 0, Climb 0. Motivation: Find its lost star.

Attacks: Melee: Pilgrim's Staff 2d6 Impact

Features:

- **Lift the Hood**, Action (Reach). Lift your hood to one creature within reach. It must make a Mental check or gain the Confused condition until the end of its next turn.
- **Road's End**, Action (Reach). Sweep your staff around you. Each creature within reach must make a Strength check or be pushed 10 ft and gain the Prone condition.
- **Guiding Step**, Half Action (Short). Point the way for one creature within short range. It may move up to 30 ft without provoking, or gains Advantage on its next Survival check.
- **Lost Star Calm**, Passive. Immune to Psychic damage and the Fear and Charmed conditions.
- **Realm Slip**, Special (Short). Once per encounter, as an Off-Action, slip between realms and reappear in an unoccupied space within short range.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: A tall robed walker with a deep hood and a staff of dull wood, walking steadily along old roads at all hours. It has the patient gait of someone who has been walking for a very long time.

Lore: Terrain: roads and plains. A Starless Pilgrim is looking for its lost star. It is not hostile and can be a friend or a guide: it takes no hostile action unless attacked, and a creature that travels with it has Advantage on Survival checks to navigate or find a road. It does not speak aloud but answers questions by pointing or writing in the dust. Those who look under its hood see nothing there and forget why they were curious. It never lowers the hood itself.

Design note: PL 12 gives 3 Actions a turn, so it gets staff, Lift the Hood, Road's End and Guiding Step. Best attack Pilgrim's Staff 2d6 avg 7 against PL/2 + 2 = 8. Looking under the hood is now an Action it chooses, not a passive for the Narrator to watch for. 'Friend or Guide' moved into the lore as behaviour text.

```json
{
  "name": "Starless Pilgrim",
  "_group": "Void",
  "origin": "Void, Divine",
  "size": "Large",
  "rarity": "rare",
  "environment": "Prime, Void",
  "behavior": "Neutral",
  "description": "A tall robed walker with a deep hood and a staff of dull wood, walking steadily along old roads at all hours. It has the patient gait of someone who has been walking for a very long time.",
  "lore": "Terrain: roads and plains. A Starless Pilgrim is looking for its lost star. It is not hostile and can be a friend or a guide: it takes no hostile action unless attacked, and a creature that travels with it has Advantage on Survival checks to navigate or find a road. It does not speak aloud but answers questions by pointing or writing in the dust. Those who look under its hood see nothing there and forget why they were curious. It never lowers the hood itself.",
  "motivation": "Find its lost star",
  "pl": 12,
  "check_physical": 4,
  "check_mental": 8,
  "walk": 30,
  "fly": 0,
  "swim": 0,
  "climb": 0,
  "feature_name": "",
  "feature_type": "",
  "feature_range": "",
  "feature_effect": "",
  "feature_duration": "",
  "feature_damage": "",
  "melee_attack": {
    "name": "Pilgrim's Staff",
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
      "name": "Lift the Hood",
      "type": "Action",
      "range": "Reach",
      "effect": "Lift your hood to one creature within reach. It must make a Mental check or gain the Confused condition until the end of its next turn.",
      "duration": "Until end of its next turn",
      "damage": ""
    },
    {
      "name": "Road's End",
      "type": "Action",
      "range": "Reach",
      "effect": "Sweep your staff around you. Each creature within reach must make a Strength check or be pushed 10 ft and gain the Prone condition.",
      "duration": "Instant",
      "damage": ""
    },
    {
      "name": "Guiding Step",
      "type": "Half Action",
      "range": "Short",
      "effect": "Point the way for one creature within short range. It may move up to 30 ft without provoking, or gains Advantage on its next Survival check.",
      "duration": "Instant",
      "damage": ""
    },
    {
      "name": "Lost Star Calm",
      "type": "Passive",
      "range": "",
      "effect": "Immune to Psychic damage and the Fear and Charmed conditions.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Realm Slip",
      "type": "Special",
      "range": "Short",
      "effect": "Once per encounter, as an Off-Action, slip between realms and reappear in an unoccupied space within short range.",
      "duration": "Instant",
      "damage": ""
    },
    {
      "name": "Solar Vulnerability",
      "type": "Passive",
      "range": "Self",
      "effect": "Take double damage from Solar damage.",
      "duration": "",
      "damage": ""
    }
  ],
  "art": ""
}
```

## Orbit Hound

- [x] Approve

Void | group Void | Medium | uncommon | Prime, Void | Pack Hunter

PL 5 (Physical 4, Mental 1), 2 Actions per turn. Walk 50, Fly 0, Swim 0, Climb 0. Motivation: Circle prey and pull it in.

Attacks: Melee: Orbit Bite (Bite (NPC, Medium)) 1d6 Piercing

Features:

- **Weightless**, Passive. Immune to the Prone and Pinned conditions.
- **Unbound**, Passive. Immune to the Slowed condition.
- **Gravity Leash**, Action (Medium). One creature within medium range must make a Strength check or be pulled up to 20 ft straight toward you.
- **Circle the Prey**, Half Action (Reach). Move up to 20 ft in a circle around a creature within reach. This movement does not provoke.
- **Realm Slip**, Special (Short). Once per encounter, as an Off-Action, slip between realms and reappear in an unoccupied space within short range.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: A lean dog-shaped creature the color of a night sky, with a faint ring of pale dust slowly turning around it. Where it runs, loose sand and small stones begin to circle too.

Lore: Terrain: the desert. An Orbit Hound circles its prey and pulls it in like gravity, so you cannot outrun it. Travellers say there is no hiding from it, only getting closer.

Design note: PL 5 gives 2 Actions a turn: bite, pull, or circle. Orbit Bite is the Medium Bite (NPC) value, 1d6: size sets natural weapon damage, not PL. Gravity Leash lost its lasting Mark and start-of-turn pull, which the Narrator would have to remember; it is now one Action on one creature. Circle the Prey avoids the Provoke rule by wording; check it reads right.

```json
{
  "name": "Orbit Hound",
  "_group": "Void",
  "origin": "Void",
  "size": "Medium",
  "rarity": "uncommon",
  "environment": "Prime, Void",
  "behavior": "Pack Hunter",
  "description": "A lean dog-shaped creature the color of a night sky, with a faint ring of pale dust slowly turning around it. Where it runs, loose sand and small stones begin to circle too.",
  "lore": "Terrain: the desert. An Orbit Hound circles its prey and pulls it in like gravity, so you cannot outrun it. Travellers say there is no hiding from it, only getting closer.",
  "motivation": "Circle prey and pull it in",
  "pl": 5,
  "check_physical": 4,
  "check_mental": 1,
  "walk": 50,
  "fly": 0,
  "swim": 0,
  "climb": 0,
  "feature_name": "",
  "feature_type": "",
  "feature_range": "",
  "feature_effect": "",
  "feature_duration": "",
  "feature_damage": "",
  "melee_attack": {
    "name": "Orbit Bite",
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
      "name": "Weightless",
      "type": "Passive",
      "range": "",
      "effect": "Immune to the Prone and Pinned conditions.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Unbound",
      "type": "Passive",
      "range": "",
      "effect": "Immune to the Slowed condition.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Gravity Leash",
      "type": "Action",
      "range": "Medium",
      "effect": "One creature within medium range must make a Strength check or be pulled up to 20 ft straight toward you.",
      "duration": "Instant",
      "damage": ""
    },
    {
      "name": "Circle the Prey",
      "type": "Half Action",
      "range": "Reach",
      "effect": "Move up to 20 ft in a circle around a creature within reach. This movement does not provoke.",
      "duration": "Instant",
      "damage": ""
    },
    {
      "name": "Realm Slip",
      "type": "Special",
      "range": "Short",
      "effect": "Once per encounter, as an Off-Action, slip between realms and reappear in an unoccupied space within short range.",
      "duration": "Instant",
      "damage": ""
    },
    {
      "name": "Solar Vulnerability",
      "type": "Passive",
      "range": "Self",
      "effect": "Take double damage from Solar damage.",
      "duration": "",
      "damage": ""
    }
  ],
  "art": ""
}
```

## Comet Larva

- [x] Approve

Void, Elemental | group Void | Small | rare | Prime, Void | Solitary

PL 1 (Physical 1, Mental 0), 1 Action per turn. Walk 15, Fly 0, Swim 0, Climb 0. Motivation: Hatch, feed, grow.

Attacks: Melee: Cinder Nip (Bite (NPC, Small)) 1d4 Fire

Features:

- **Glowing Stone**, Special (Short). Before it hatches, you are a glowing rock: an object with [[5 * PL]] health that lights a short range. You hatch when touched, damaged, or after 1 hour.
- **Growing Hunger**, Special. For every hour you are left alone, gain 1 PL, up to PL 10. Add the point to Physical or Mental. At PL 10 you stop growing and pupate. Health and attack damage grow with your PL.
- **Cinder Shell**, Passive. Immune to Fire and Impact damage.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: A pale, soft grub the size of a cat, with a glowing seam along its back that drips white light. It hatches from a glowing rock still hot to touch.

Lore: Terrain: volcanic craters. A Comet Larva falls as a glowing rock, hatches and keeps growing. Left alone for an hour, it is stronger. Left alone for ten hours, it is a disaster, and then it stops growing and pupates into something else. Locals who see a falling star near a crater do not go to look.

Design note: PL 1 at hatching (the low end of the book), capped at PL 10. At the cap it stops and pupates (what it becomes is the Narrator's). Best attack Cinder Nip 1d4 avg 2.5 against PL/2 + 2 = 2.5. Growing Hunger is the spark. PL 1 gives 1 Action a turn, so I kept it plain.

```json
{
  "name": "Comet Larva",
  "_group": "Void",
  "origin": "Void, Elemental",
  "size": "Small",
  "rarity": "rare",
  "environment": "Prime, Void",
  "behavior": "Solitary",
  "description": "A pale, soft grub the size of a cat, with a glowing seam along its back that drips white light. It hatches from a glowing rock still hot to touch.",
  "lore": "Terrain: volcanic craters. A Comet Larva falls as a glowing rock, hatches and keeps growing. Left alone for an hour, it is stronger. Left alone for ten hours, it is a disaster, and then it stops growing and pupates into something else. Locals who see a falling star near a crater do not go to look.",
  "motivation": "Hatch, feed, grow",
  "pl": 1,
  "check_physical": 1,
  "check_mental": 0,
  "walk": 15,
  "fly": 0,
  "swim": 0,
  "climb": 0,
  "feature_name": "",
  "feature_type": "",
  "feature_range": "",
  "feature_effect": "",
  "feature_duration": "",
  "feature_damage": "",
  "melee_attack": {
    "name": "Cinder Nip",
    "equipped": true,
    "damage": "1d4",
    "damage_type": "Fire"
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
      "name": "Glowing Stone",
      "type": "Special",
      "range": "Short",
      "effect": "Before it hatches, you are a glowing rock: an object with [[5 * PL]] health that lights a short range. You hatch when touched, damaged, or after 1 hour.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Growing Hunger",
      "type": "Special",
      "range": "",
      "effect": "For every hour you are left alone, gain 1 PL, up to PL 10. Add the point to Physical or Mental. At PL 10 you stop growing and pupate. Health and attack damage grow with your PL.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Cinder Shell",
      "type": "Passive",
      "range": "",
      "effect": "Immune to Fire and Impact damage.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Solar Vulnerability",
      "type": "Passive",
      "range": "Self",
      "effect": "Take double damage from Solar damage.",
      "duration": "",
      "damage": ""
    }
  ],
  "art": ""
}
```

## Hollowed (Tainted)

- [x] Approve

Void, Vozian | group Void | Medium | uncommon | Prime, Void | Aggressive

PL 4 (Physical 3, Mental 1), 1 Action per turn. Walk 30, Fly 0, Swim 0, Climb 0. Motivation: Fill the circle.

Attacks: Melee: Grasping Hands 1d6 Vozian

Features:

- **Empty Chest**, Passive. Immune to the Fear, Charmed and Exhaustion conditions.
- **Hollow Wound**, Passive. Wounds lost to this creature's attacks cannot be healed or restored by a Press On. Only a Long Rest restores them.
- **Black Circle**, Action (Reach). The circle pulls at a creature within reach. It must make a Strength check or be drawn into melee range and gain the Pinned condition until the end of its next turn.
- **Realm Slip**, Special (Short). Once per encounter, as an Off-Action, slip between realms and reappear in an unoccupied space within short range.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: A person, or what is left of one, with a perfect black circle where the chest should be. The edge is clean as if cut with a compass. Light bends toward it.

Lore: Terrain: cities. The Hollowed were people whose souls came back from between the realms twisted. Each has a perfect black circle where the chest should be. They are not mindless but they are not themselves, and they drift toward the living as if looking for something to fill the circle.

Design note: PL 4 gives 1 Action a turn. Best attack Grasping Hands 1d6 avg 3.5 against PL/2 + 2 = 4. The condition called Exhausted is Exhaustion in conditions.json; I used Exhaustion. Name kept as you wrote it, with (Tainted) in the name the way 'Tar Ghoul (Dragon)' does. Hollow Wound reworded plainly.

```json
{
  "name": "Hollowed (Tainted)",
  "_group": "Void",
  "origin": "Void, Vozian",
  "size": "Medium",
  "rarity": "uncommon",
  "environment": "Prime, Void",
  "behavior": "Aggressive",
  "description": "A person, or what is left of one, with a perfect black circle where the chest should be. The edge is clean as if cut with a compass. Light bends toward it.",
  "lore": "Terrain: cities. The Hollowed were people whose souls came back from between the realms twisted. Each has a perfect black circle where the chest should be. They are not mindless but they are not themselves, and they drift toward the living as if looking for something to fill the circle.",
  "motivation": "Fill the circle",
  "pl": 4,
  "check_physical": 3,
  "check_mental": 1,
  "walk": 30,
  "fly": 0,
  "swim": 0,
  "climb": 0,
  "feature_name": "",
  "feature_type": "",
  "feature_range": "",
  "feature_effect": "",
  "feature_duration": "",
  "feature_damage": "",
  "melee_attack": {
    "name": "Grasping Hands",
    "equipped": true,
    "damage": "1d6",
    "damage_type": "Vozian"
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
      "name": "Empty Chest",
      "type": "Passive",
      "range": "",
      "effect": "Immune to the Fear, Charmed and Exhaustion conditions.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Hollow Wound",
      "type": "Passive",
      "range": "",
      "effect": "Wounds lost to this creature's attacks cannot be healed or restored by a Press On. Only a Long Rest restores them.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Black Circle",
      "type": "Action",
      "range": "Reach",
      "effect": "The circle pulls at a creature within reach. It must make a Strength check or be drawn into melee range and gain the Pinned condition until the end of its next turn.",
      "duration": "Until end of its next turn",
      "damage": ""
    },
    {
      "name": "Realm Slip",
      "type": "Special",
      "range": "Short",
      "effect": "Once per encounter, as an Off-Action, slip between realms and reappear in an unoccupied space within short range.",
      "duration": "Instant",
      "damage": ""
    },
    {
      "name": "Solar Vulnerability",
      "type": "Passive",
      "range": "Self",
      "effect": "Take double damage from Solar damage.",
      "duration": "",
      "damage": ""
    }
  ],
  "art": ""
}
```

## Echo Double

- [x] Approve

Void, Chrono | group Void | Medium | rare | Prime, Void | Aggressive

PL 6 (Physical 3, Mental 3), 2 Actions per turn. Walk 30, Fly 0, Swim 0, Climb 0. Motivation: Take the place of the one it was copied from.

Attacks: Melee: Mirrored Weapon 2d4 Slashing

Features:

- **Borrowed Self**, Special. When it steps out of the dark, it copies one party member: the same checks (the PL is theirs), weapons, spells, Mana and every immunity they have. Its health is that character's Wounds (maximum), and it has their Armor as a flat Armor value. Use their sheet in place of the listed attack. It has none of their memories, contacts or class resources.
- **Wear Their Face**, Action (Short). One creature within short range must make a Mental check or gain the Confused condition until the end of its next turn, unsure which of you is real.
- **No Memories**, Passive. You have none of the original's memories, secrets or loyalty. You cannot spend loyalty and do not know anyone's name unless told.
- **Hollow Mind**, Passive. Immune to Psychic damage.
- **Realm Slip**, Special (Short). Once per encounter, as an Off-Action, slip between realms and reappear in an unoccupied space within short range.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: An exact copy of someone in the party, stepping out of the dark as though from behind a door. It wears their face and gear and holds itself the way they do, with none of their warmth behind the eyes.

Lore: Terrain: ruins. The Echo Double has the stats of the person it copies and none of their memories. It does not know your name, your debts or your friends. It knows only that it is you, and that there is only room for one of you.

Design note: PL 6 as a stand-in; the real PL is the copied character's, and so is the number of Actions (PL / 4). 6 matches Summon Chronoform's PL 6 version of yourself. Mirrored Weapon 2d4 avg 5 against PL/2 + 2 = 5 is a placeholder for the original's sheet. The copy's health is the character's Wounds (maximum) and it has their Armor as a flat Armor value (monsters may now have one); the monster data has no Armor field yet, so it lives in the Borrowed Self text. Wear Their Face gives it one choice of its own when the copied sheet has no spare actions.

```json
{
  "name": "Echo Double",
  "_group": "Void",
  "origin": "Void, Chrono",
  "size": "Medium",
  "rarity": "rare",
  "environment": "Prime, Void",
  "behavior": "Aggressive",
  "description": "An exact copy of someone in the party, stepping out of the dark as though from behind a door. It wears their face and gear and holds itself the way they do, with none of their warmth behind the eyes.",
  "lore": "Terrain: ruins. The Echo Double has the stats of the person it copies and none of their memories. It does not know your name, your debts or your friends. It knows only that it is you, and that there is only room for one of you.",
  "motivation": "Take the place of the one it was copied from",
  "pl": 6,
  "check_physical": 3,
  "check_mental": 3,
  "walk": 30,
  "fly": 0,
  "swim": 0,
  "climb": 0,
  "feature_name": "",
  "feature_type": "",
  "feature_range": "",
  "feature_effect": "",
  "feature_duration": "",
  "feature_damage": "",
  "melee_attack": {
    "name": "Mirrored Weapon",
    "equipped": true,
    "damage": "2d4",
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
      "name": "Borrowed Self",
      "type": "Special",
      "range": "",
      "effect": "When it steps out of the dark, it copies one party member: the same checks (the PL is theirs), weapons, spells, Mana and every immunity they have. Its health is that character's Wounds (maximum), and it has their Armor as a flat Armor value. Use their sheet in place of the listed attack. It has none of their memories, contacts or class resources.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Wear Their Face",
      "type": "Action",
      "range": "Short",
      "effect": "One creature within short range must make a Mental check or gain the Confused condition until the end of its next turn, unsure which of you is real.",
      "duration": "Until end of its next turn",
      "damage": ""
    },
    {
      "name": "No Memories",
      "type": "Passive",
      "range": "",
      "effect": "You have none of the original's memories, secrets or loyalty. You cannot spend loyalty and do not know anyone's name unless told.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Hollow Mind",
      "type": "Passive",
      "range": "",
      "effect": "Immune to Psychic damage.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Realm Slip",
      "type": "Special",
      "range": "Short",
      "effect": "Once per encounter, as an Off-Action, slip between realms and reappear in an unoccupied space within short range.",
      "duration": "Instant",
      "damage": ""
    },
    {
      "name": "Solar Vulnerability",
      "type": "Passive",
      "range": "Self",
      "effect": "Take double damage from Solar damage.",
      "duration": "",
      "damage": ""
    }
  ],
  "art": ""
}
```
