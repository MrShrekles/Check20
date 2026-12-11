# Draft review list: new spells and Void monsters (2026-12-11)

Nothing in this file is in the data yet. It is a review list. When you approve an item, a later session adds it to `data/spells.json` or `data/monsterbook.json`.

How to approve: tick the box next to a name below, and write any change in a line under it. Unticked items stay out of the data. I never wrote to the data files.

## Checklist

### Part 1: spells (8)

- [ ] Grave Rot (Death)
- [ ] Last Words (Death)
- [ ] Quicken (Chrono)
- [ ] Rewind (Chrono)
- [ ] Wyrmbreath (Dragon)
- [ ] Hoardsense (Dragon)
- [ ] Aura Sight (Arcane)
- [ ] Sending (Arcane)

### Part 2: Void monsters (12)

- [ ] Death Whale (PL 24)
- [ ] Hollow Choir (PL 14)
- [ ] The Unwriter (PL 16)
- [ ] Null Eel (PL 10)
- [ ] Gapjaw (PL 8)
- [ ] Lampless (PL 3)
- [ ] Driftmaw Swarm (PL 2)
- [ ] Starless Pilgrim (PL 12)
- [ ] Orbit Hound (PL 5)
- [ ] Comet Larva (PL 1)
- [ ] Hollowed (Tainted) (PL 4)
- [ ] Echo Double (PL 6)

## Open questions for you

1. Group: I propose one new `_group` called "Void" for all 12 monsters (the book has no Void group; Eclipse and Dragon are groups of their own). Alternatives: Spirit for Hollow Choir and Starless Pilgrim, Predator for Orbit Hound and Death Whale.
2. "Cold" is not a damage type; I used Ice (the Lampless and Death Whale immunities).
3. "Sickened" is not a condition. Gapjaw got Lungless (no coughing) as the nearest. Add a Sickened condition if you want it.
4. "Exhausted" in the book is Exhaustion in conditions.json; the glossary has both. The Hollowed use Exhaustion.
5. Lungless in the book only says "Immune to the coughing condition". I copied it exactly. It does not stop suffocation; if "no air needed" should mean that, the wording on every Lungless monster changes.
6. Monsters have no field for terrain (Urban, Ruins, Tundra...). `environment` is the realm list ("Prime, Void"). I put the terrain at the start of each lore text as "Terrain: ...". Say if you want a field or a different place.
7. The old `feature_*` fields are included, empty, in every entry. All features are in `features[]`. If readers still need the first feature in the old fields, say so and I will fill them from the first features entry.
8. Death Whale is PL 24 and Monolithic, a first for both. Comet Larva has no PL cap. Wyrmbreath leaves `damageType` out because the caster picks the element.
9. Void-wide features: every monster has Solar Vulnerability (double damage from Solar damage; phrased like Silver Vulnerability) and at least one immunity. Hollow Wound (Gapjaw, Hollowed) and Realm Slip (Unwriter, Null Eel, Starless Pilgrim, Orbit Hound, Hollowed, Echo Double) are on the monsters where they fit the hook. Say if more or fewer should have them.

---

# Part 1: Spells

Shape copied from `data/spells.json` (name, origin, type, manner, transmission, effects[] with intent, range, target, area, duration, effect, cost, plus damage and damageType when it deals damage). Mana: Light Whisper free, Whisper 1, Surge 3, Shout 6. Existing spells use a mix of capital and lowercase range words; I used the capitalised forms.

## Grave Rot (Death)

- [ ] Approve

Death / Decay / Corpus. Rot as damage: touch rot, an Armor-eating curse, and a rotting burst that stops healing (Bleeding).

- **Whisper** (1 Mana), Touch, Creature Or Object, Instant, 1d6 Eclipse
  Rot spreads from your hand into whatever you touch. A creature takes [[1d6]] Eclipse damage. An object of wood, leather, cloth, rope or food is rotted through and falls apart. Magic items and metal are not affected.
- **Surge** (3 Mana), Short, Creature, Instant, 2d6 Eclipse
  Rot races through a creature within short range. It must make a Physical check or take [[2d6]] Eclipse damage and lose 5 Armor. On a success it takes half damage and keeps its Armor.
- **Shout** (6 Mana), Short, Area, area Reach, Instant, 3d6 Eclipse
  Rot blooms in a reach range area within short range. Creatures in it must make a Physical check or take [[3d6]] Eclipse damage, or half as much on a success. Each creature that takes damage gains the Bleeding condition. Plants in the area wither and food spoils.

Checked against: Death already has Dark Revival (raise parts, undead, a corpse for 1 hour), Exsanguinate (blood drain and control), Bone Bunker (bone structure) and Weakness (melee attacks deal half). None of them is a rot damage spell or an Armor attack, and Weakness is a debuff with no damage.

Power compared: Whisper 1d6 matches Toll of Time (1d6 Thunder) and Judgment (1d6 Solar). Surge 2d6 matches Toll of Time, Aquata and Silence-class Surges (Eruption is 2d6 + 3 with Prone). Shout 3d6 matches Toll of Time and Gravity (3d6 Impact). The Armor loss at Surge and the Bleeding at Shout are the riders that stand in for knockback and Prone on the others. Damage type Eclipse is the Death damage type (damage.json: drains life and light).

Flag: Bleeding is a real condition (cannot recover wounds or receive healing, 1 minute).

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
      "effect": "Rot spreads from your hand into whatever you touch. A creature takes [[1d6]] Eclipse damage. An object of wood, leather, cloth, rope or food is rotted through and falls apart. Magic items and metal are not affected.",
      "cost": 1,
      "damage": "1d6",
      "damageType": "Eclipse"
    },
    {
      "intent": "Surge",
      "range": "Short",
      "target": "Creature",
      "area": "",
      "duration": "Instant",
      "effect": "Rot races through a creature within short range. It must make a Physical check or take [[2d6]] Eclipse damage and lose 5 Armor. On a success it takes half damage and keeps its Armor.",
      "cost": 3,
      "damage": "2d6",
      "damageType": "Eclipse"
    },
    {
      "intent": "Shout",
      "range": "Short",
      "target": "Area",
      "area": "Reach",
      "duration": "Instant",
      "effect": "Rot blooms in a reach range area within short range. Creatures in it must make a Physical check or take [[3d6]] Eclipse damage, or half as much on a success. Each creature that takes damage gains the Bleeding condition. Plants in the area wither and food spoils.",
      "cost": 6,
      "damage": "3d6",
      "damageType": "Eclipse"
    }
  ]
}
```

## Last Words (Death)

- [ ] Approve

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

- [ ] Approve

Chrono / Domineer / Corpus. Speed an ally up: extra Off-Action, then Half-Action, then a Half-Action for three with a Slowed payback.

- **Whisper** (1 Mana), Short, Creature, Until the end of their next turn
  A willing creature within short range gains an extra Off-Action until the end of their next turn.
- **Surge** (3 Mana), Short, Creature, Until the end of their next turn
  A willing creature within short range gains an extra Half-Action until the end of their next turn.
- **Shout** (6 Mana), Short, Up To 3 Creatures, Until the end of their next turn
  Up to 3 willing creatures within short range each gain an extra Half-Action until the end of their next turn. When the spell ends, each of them gains the Slowed condition until the end of their following turn as time collects its debt.

Checked against: Chrono already has Forethought (fetch a small item), Imprison (Pinned, Prone, Constrained), Summon Chronoform (echoes and a PL 14 paradox) and Toll of Time (Thunder bells). Imprison slows a foe's body; Quicken speeds an ally's turn, which is a different job.

Power compared: Compared with Rally (Half-Action, spend 1 loyalty: the creature gains an extra Off-Action this round) and Stealth Approach (an additional Half-Action). The Whisper is the same value as Rally for 1 Mana. The Shout gives three allies a Half-Action for 6 Mana, about 2 Mana each, and the Slowed payback is the cost. No extra full Action is ever given.

Flag: Slowed lasts until the end of the creature's own next turn per conditions.json; the text says following turn to make it start after the spell ends.

```json
{
  "name": "Quicken",
  "origin": "Chrono",
  "type": "spell",
  "manner": "Domineer",
  "transmission": "Corpus",
  "effects": [
    {
      "intent": "Whisper",
      "range": "Short",
      "target": "Creature",
      "area": "",
      "duration": "Until the end of their next turn",
      "effect": "A willing creature within short range gains an extra Off-Action until the end of their next turn.",
      "cost": 1
    },
    {
      "intent": "Surge",
      "range": "Short",
      "target": "Creature",
      "area": "",
      "duration": "Until the end of their next turn",
      "effect": "A willing creature within short range gains an extra Half-Action until the end of their next turn.",
      "cost": 3
    },
    {
      "intent": "Shout",
      "range": "Short",
      "target": "Up To 3 Creatures",
      "area": "",
      "duration": "Until the end of their next turn",
      "effect": "Up to 3 willing creatures within short range each gain an extra Half-Action until the end of their next turn. When the spell ends, each of them gains the Slowed condition until the end of their following turn as time collects its debt.",
      "cost": 6
    }
  ]
}
```

## Rewind (Chrono)

- [ ] Approve

Chrono / Domineer / Material. Undo a recent moment: whole object, Armor restored, and a short step back that sheds new conditions.

- **Whisper** (1 Mana), Touch, Object, Instant
  Touch a mundane object that was broken, torn, spilled or scattered within the last minute. Time runs back for it and it is whole again. It does not work on creatures or magic items.
- **Surge** (3 Mana), Touch, Creature, Instant
  A creature you touch has its worn Armor run back to when it was whole. It regains [[2d6]] Armor, up to its maximum.
- **Shout** (6 Mana), Short, Creature, Instant
  A willing creature within short range returns to the space it occupied at the start of its last turn and loses every condition it gained since then. Lost Wounds are not restored, and the Death condition cannot be undone.

Checked against: Chrono: Forethought gets an item you 'forgot' to pack (the future of an object), Imprison, Summon Chronoform, Toll of Time. None undoes damage or conditions. Divine owns healing and resurrection, so Rewind restores no Wounds and never removes Death.

Power compared: Surge restores [[2d6]] Armor (avg 7). Compare Defend (Void, free Light Whisper: 1d4 Armor until end of next turn), the Press On Armor repair (1d6 + Crafting) and Barrier (45 Armor on an object at Surge). Shout removes only conditions gained since the start of the creature's last turn. Cleanse (Pure) only reduces curses and removes disease, so it is not the same job; the nearest rule is the Restore Condition result on the Healing table.

Flag: Removing conditions at Shout (6 Mana) is the strongest line here; say if it should be a Roar (9).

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
      "effect": "A creature you touch has its worn Armor run back to when it was whole. It regains [[2d6]] Armor, up to its maximum.",
      "cost": 3
    },
    {
      "intent": "Shout",
      "range": "Short",
      "target": "Creature",
      "area": "",
      "duration": "Instant",
      "effect": "A willing creature within short range returns to the space it occupied at the start of its last turn and loses every condition it gained since then. Lost Wounds are not restored, and the Death condition cannot be undone.",
      "cost": 6
    }
  ]
}
```

## Wyrmbreath (Dragon)

- [ ] Approve

Dragon / Manifest / Corpus. The dragon's breath as a quick throat change: a line of Fire, Ice, Lightning or Acid.

- **Whisper** (1 Mana), Self, Area, area 15 ft line, Instant, 1d6
  Your throat glows and you exhale a 15 ft line. Choose Fire, Ice, Lightning or Acid when you cast. Each creature in the line takes [[1d6]] damage of that type.
- **Surge** (3 Mana), Self, Area, area Short range line, Instant, 2d6
  You breathe a short range line of the chosen element. Each creature in the line must make an Agility check or take [[2d6]] damage of that type, or half as much on a success.
- **Shout** (6 Mana), Self, Area, area Short range line, Instant, 4d6
  You breathe a roaring short range line of the chosen element. Each creature in the line must make an Agility check or take [[4d6]] damage of that type, or half as much on a success. A creature that fails also gains a condition by element: Fire gives Blind, Ice gives Slowed, Lightning gives Confused, Acid gives Coughing, until the end of its next turn.

Checked against: Dragon already has Whiptail (tail swipe), Dreadwing (wings), Chained (linked creatures) and Summon Dragon (a wyrmling that can breathe a 15 ft line for 1d6). Nothing lets the caster breathe, and Summon Dragon is a minion, not a body shift.

Power compared: Whisper 1d6 matches Summon Dragon's wyrmling breath (1d6, 15 ft line) and the 1d6 Whispers of Toll of Time and Judgment. Surge 2d6 matches Toll of Time, Aquata and Eruption (2d6 + 3 with Prone). Shout 4d6 matches Aquata's Shout (4d6 with 60 ft knockback and Prone) and stays well under Razor's ruled 6d6 medium line. The element rider at Shout is drawn from the damage tables in damage.json.

Flag: damageType is left out because the caster picks Fire, Ice, Lightning or Acid at cast, as Summon Dragon does. If a tool needs one type, say so and I will split it into four spells or add a field.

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
      "effect": "Your throat glows and you exhale a 15 ft line. Choose Fire, Ice, Lightning or Acid when you cast. Each creature in the line takes [[1d6]] damage of that type.",
      "cost": 1,
      "damage": "1d6"
    },
    {
      "intent": "Surge",
      "range": "Self",
      "target": "Area",
      "area": "Short range line",
      "duration": "Instant",
      "effect": "You breathe a short range line of the chosen element. Each creature in the line must make an Agility check or take [[2d6]] damage of that type, or half as much on a success.",
      "cost": 3,
      "damage": "2d6"
    },
    {
      "intent": "Shout",
      "range": "Self",
      "target": "Area",
      "area": "Short range line",
      "duration": "Instant",
      "effect": "You breathe a roaring short range line of the chosen element. Each creature in the line must make an Agility check or take [[4d6]] damage of that type, or half as much on a success. A creature that fails also gains a condition by element: Fire gives Blind, Ice gives Slowed, Lightning gives Confused, Acid gives Coughing, until the end of its next turn.",
      "cost": 6,
      "damage": "4d6"
    }
  ]
}
```

## Hoardsense (Dragon)

- [ ] Approve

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

- [ ] Approve

Arcane / Discern / Astral. Read the magic in a place: see it, identify it, trace it to its caster.

- **Light Whisper** (free), Self, Area, area Short range, 1 minute
  For 1 minute you see magic. Active spells, enchanted items and magical creatures within short range show as a soft glow in the colour of their origin.
- **Whisper** (1 Mana), Short, Creature Or Object, Instant
  Study one spell effect, curse or enchantment you can see within short range. Learn its origin, its intent (Whisper to Cataclysm) and the usual way to end it.
- **Surge** (3 Mana), Short, Area, area Short range, 1 minute
  For 1 minute magic is plain to you within short range. Illusions and magical disguises look transparent to you, magically hidden creatures are outlined, and you can trace each active spell to the creature that cast it. You also know whether each caster in range has all, half or little of their Mana.

Checked against: Arcane already has Conjure Familiar, Mark (a rune or one marked target), Spellweave (record and recast one spell), Structure (shelter, mansion, pocket door) and Translate (languages). None reads magic. It sits close to Pure Discern (reveal hidden objects, creatures or illusions), but Aura Sight reads only magic: it identifies origin and intent and names casters, and does not find mundane hidden things.

Power compared: No damage. Light Whisper free for 1 minute, Whisper 1 Mana, Surge 3 Mana. Compare Mark, Translate and Discern at the same intents.

Flag: Overlap with Pure Discern is the main thing to rule on.

```json
{
  "name": "Aura Sight",
  "origin": "Arcane",
  "type": "spell",
  "manner": "Discern",
  "transmission": "Astral",
  "effects": [
    {
      "intent": "Light Whisper",
      "range": "Self",
      "target": "Area",
      "area": "Short range",
      "duration": "1 minute",
      "effect": "For 1 minute you see magic. Active spells, enchanted items and magical creatures within short range show as a soft glow in the colour of their origin."
    },
    {
      "intent": "Whisper",
      "range": "Short",
      "target": "Creature Or Object",
      "area": "",
      "duration": "Instant",
      "effect": "Study one spell effect, curse or enchantment you can see within short range. Learn its origin, its intent (Whisper to Cataclysm) and the usual way to end it.",
      "cost": 1
    },
    {
      "intent": "Surge",
      "range": "Short",
      "target": "Area",
      "area": "Short range",
      "duration": "1 minute",
      "effect": "For 1 minute magic is plain to you within short range. Illusions and magical disguises look transparent to you, magically hidden creatures are outlined, and you can trace each active spell to the creature that cast it. You also know whether each caster in range has all, half or little of their Mana.",
      "cost": 3
    }
  ]
}
```

## Sending (Arcane)

- [ ] Approve

Arcane / Domineer / Aether. Speak across distance: a short message, a one minute link, then a plane-wide link.

- **Whisper** (1 Mana), Medium, Creature, Instant
  Send a message of up to 25 words to a creature you can see within medium range. Only that creature hears it, in your voice. They may answer with up to 10 words.
- **Surge** (3 Mana), Long, Creature, 1 minute
  Open a quiet link to a creature within long range that you know or can name. You can talk with each other as if side by side for 1 minute. Others cannot hear it.
- **Shout** (6 Mana), Known, Creature, 10 Minutes
  Open a link to any creature you know by name or have Marked, anywhere on this plane. You can talk with each other for 10 minutes, and you may bring up to 2 other creatures you touch into the link.

Checked against: Arcane: Conjure Familiar (can speak telepathically through it for one action), Mark, Spellweave, Structure, Translate. None carries a message. The Sending Stones item is Nature, so the spell does not duplicate that item, but the two cover the same idea; leave the item as it is.

Power compared: No damage. Shout at Known range for 6 Mana matches Pure Discern's Shout (observe a familiar distant place for 1 minute) and Teleport's Known range. The low end is deliberately cheap.

Flag: Link and Mark interaction (Mark lets you sense the target within 1 mile) is by design: Marked creatures are a good Shout target.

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
      "target": "Creature",
      "area": "",
      "duration": "Instant",
      "effect": "Send a message of up to 25 words to a creature you can see within medium range. Only that creature hears it, in your voice. They may answer with up to 10 words.",
      "cost": 1
    },
    {
      "intent": "Surge",
      "range": "Long",
      "target": "Creature",
      "area": "",
      "duration": "1 minute",
      "effect": "Open a quiet link to a creature within long range that you know or can name. You can talk with each other as if side by side for 1 minute. Others cannot hear it.",
      "cost": 3
    },
    {
      "intent": "Shout",
      "range": "Known",
      "target": "Creature",
      "area": "",
      "duration": "10 Minutes",
      "effect": "Open a link to any creature you know by name or have Marked, anywhere on this plane. You can talk with each other for 10 minutes, and you may bring up to 2 other creatures you touch into the link.",
      "cost": 6
    }
  ]
}
```

---

# Part 2: Void monsters

Shape copied from `data/monsterbook.json`. Origin written as "Void, X" for dual origins. Rarity lowercase, origins and environments capitalised. Feature types are Action, Half Action, Off-Action, Passive, Special. Damage is dice only, and the best attack sits near PL / 2 + 2. Art is empty. Every monster has Solar Vulnerability, Lungless is copied word for word from Skeleton, Ghost and Deadwood, and Swarm is copied word for word from Spiderlings.

PL spread: 1, 2, 3, 4, 5, 6, 8, 10, 12, 14, 16, 24.

## Death Whale

- [ ] Approve

Void, Death | group Void | Monolithic | legendary | Prime, Eclipse, Void | Solitary

PL 24 (Physical 18, Mental 6). Walk 0, Fly 20, Swim 0, Climb 0. Motivation: Follow the brightest light and swallow it.

Attacks: Melee: Tail Slam 4d6 Impact

Features:

- **Lungless**, Passive. Immune to the coughing condition
- **Bladder Hide**, Passive. Immune to Ice damage and the Prone condition.
- **Light Hunger**, Passive (Long). Non-magical lamps and flames within long range burn at half their light distance. At the start of its turn the Whale moves toward the brightest light it can see.
- **Devour Light**, Action (Medium). Drink every non-magical light within medium range, leaving it dark until the end of your next turn. A creature with a magical light or a Solar effect must make a Spirit check or the effect is swallowed and ends.
- **Swallow Whole**, Action (Short). Dive onto a short range area and close your jaws. Each creature in the area must make an Agility check or be swallowed, gaining Pinned and Constrained and taking [[2d6]] Eclipse damage at the start of each of its turns. Non-magical structures and terrain in the area up to Giant size are swallowed too. A swallowed creature can climb out as an Action with a successful Strength check. When the Whale is slain, everything it swallowed spills out whole.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: A colossal pale leviathan drifting through the sky, held aloft by vast gas bladders that glow faintly along its flanks. Its mouth is a dark cavern with no teeth, only stars that do not belong to this sky.

Lore: Terrain: Eclipse skies and open plains. Death Whales follow light. When one migrates over a settlement, the people dim their lamps and bar their windows, because it dives toward whatever shines and swallows whole sections of terrain, structures, creatures and light together. What it swallows is not digested. It is simply gone, until the whale is.

Design note: PL 24 is the new top (the book tops out at 20) and Monolithic is the first use of that size; both are for your call. Best attack Tail Slam 4d6 avg 14 = PL/2 + 2. Swallow Whole is the spark's 'swallows terrain, structures, creatures and light' as one action, with Devour Light as the lamp half. Checks 18/6 pass the usual 15 cap; that cap is for characters and the book's Dragon is 12/8. Hollow Wound and Realm Slip left off on purpose (a PL 24 flyer that never heals what it hits is a lot); say if you want them.

```json
{
  "name": "Death Whale",
  "_group": "Void",
  "origin": "Void, Death",
  "size": "Monolithic",
  "rarity": "legendary",
  "environment": "Prime, Eclipse, Void",
  "behavior": "Solitary",
  "description": "A colossal pale leviathan drifting through the sky, held aloft by vast gas bladders that glow faintly along its flanks. Its mouth is a dark cavern with no teeth, only stars that do not belong to this sky.",
  "lore": "Terrain: Eclipse skies and open plains. Death Whales follow light. When one migrates over a settlement, the people dim their lamps and bar their windows, because it dives toward whatever shines and swallows whole sections of terrain, structures, creatures and light together. What it swallows is not digested. It is simply gone, until the whale is.",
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
    "damage": "4d6",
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
      "effect": "Immune to the coughing condition",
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
      "name": "Light Hunger",
      "type": "Passive",
      "range": "Long",
      "effect": "Non-magical lamps and flames within long range burn at half their light distance. At the start of its turn the Whale moves toward the brightest light it can see.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Devour Light",
      "type": "Action",
      "range": "Medium",
      "effect": "Drink every non-magical light within medium range, leaving it dark until the end of your next turn. A creature with a magical light or a Solar effect must make a Spirit check or the effect is swallowed and ends.",
      "duration": "Until end of your next turn",
      "damage": ""
    },
    {
      "name": "Swallow Whole",
      "type": "Action",
      "range": "Short",
      "effect": "Dive onto a short range area and close your jaws. Each creature in the area must make an Agility check or be swallowed, gaining Pinned and Constrained and taking [[2d6]] Eclipse damage at the start of each of its turns. Non-magical structures and terrain in the area up to Giant size are swallowed too. A swallowed creature can climb out as an Action with a successful Strength check. When the Whale is slain, everything it swallowed spills out whole.",
      "duration": "Until escaped",
      "damage": "Eclipse"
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

- [ ] Approve

Void | group Void | Large | very rare | Prime, Void | Neutral

PL 14 (Physical 2, Mental 12). Walk 0, Fly 15, Swim 0, Climb 0. Motivation: Sing the song of its home star.

Attacks: Spell: Silent Chorus 3d6 Psychic

Features:

- **Hush of the Ring**, Passive (Short). Spellcasting checks made within short range of the Choir have Disadvantage. A spell cast from inside the ring (within reach range of it) fails automatically and its Mana is spent.
- **Unbroken Song**, Passive. The Choir takes no action against anyone while its song is whole. The song is interrupted when the Choir takes damage or a creature enters the ring. It then turns on everyone within short range with Silent Chorus, and resumes singing once no creature has attacked it for 1 minute.
- **Star-Deafened**, Passive. Immune to Thunder damage and the Deaf and Charmed conditions.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: A ring of empty robes standing in the dust, hems lifting as if in a breeze. They sway together and sing without voices, a song you feel in your teeth instead of hearing.

Lore: Terrain: ruins. The Choir stands in a ring and sings a song from its home star, over and over. Silence spreads out from it until spells fizzle and lamps feel like noise. It is not hostile and never moves unless interrupted. Scholars have lasted days in its silence and written down notes they could not read afterward.

Design note: PL 14 is the low end of 'high' on purpose; its danger is Hush of the Ring, not its damage. Best attack Silent Chorus 3d6 avg 10.5 against PL/2 + 2 = 9 (closest die). Peaceful until interrupted, as in the spark. Checks 2/12 because it is a song. No Realm Slip: it is a fixed ring.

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
  "lore": "Terrain: ruins. The Choir stands in a ring and sings a song from its home star, over and over. Silence spreads out from it until spells fizzle and lamps feel like noise. It is not hostile and never moves unless interrupted. Scholars have lasted days in its silence and written down notes they could not read afterward.",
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
      "name": "Hush of the Ring",
      "type": "Passive",
      "range": "Short",
      "effect": "Spellcasting checks made within short range of the Choir have Disadvantage. A spell cast from inside the ring (within reach range of it) fails automatically and its Mana is spent.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Unbroken Song",
      "type": "Passive",
      "range": "",
      "effect": "The Choir takes no action against anyone while its song is whole. The song is interrupted when the Choir takes damage or a creature enters the ring. It then turns on everyone within short range with Silent Chorus, and resumes singing once no creature has attacked it for 1 minute.",
      "duration": "",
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

- [ ] Approve

Void, Arcane | group Void | Medium | very rare | Prime, Void | Solitary

PL 16 (Physical 2, Mental 14). Walk 30, Fly 0, Swim 0, Climb 0. Motivation: Collect names it thinks are lost.

Attacks: Melee: Quill Slash 3d6 Slashing

Features:

- **Unwrite**, Action (Short). One creature within short range must make a Mental check or have its name taken. It forgets the name and face of every creature within reach range of it. It cannot Help those creatures, Rally, Got Your Back or spend loyalty with them, and treats them as strangers. It ends when an ally speaks the creature's name to it as an Action, or on a Long Rest.
- **Held Names**, Passive. You always know the direction of any creature whose name you have taken, anywhere on the same plane. Every name is returned when you are slain.
- **Blank Mind**, Passive. Immune to Psychic damage and the Confused condition.
- **Realm Slip**, Special (Short). Once per encounter, as an Off-Action, slip between realms and reappear in an unoccupied space within short range.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: A tall, narrow figure the colour of wet ink, with a long coat that has words moving across it and a quill where one hand should be. Where it has walked, shop signs read blank and street names fade.

Lore: Terrain: cities. The Unwriter collects names because it believes they are lost things and it is returning them to where lost things go. It takes a name by reading it aloud and crossing it out. Those left behind forget the people standing next to them, and the Unwriter keeps every name it has taken.

Design note: PL 16 gives the high end some company. Best attack Quill Slash 3d6 avg 10.5 against PL/2 + 2 = 10. Unwrite uses a Mental check and a lasting effect that ends by Long Rest or an ally saying the name; check that the ally exit feels right. Held Names plus Realm Slip makes it a creature that hunts the people it has marked.

```json
{
  "name": "The Unwriter",
  "_group": "Void",
  "origin": "Void, Arcane",
  "size": "Medium",
  "rarity": "very rare",
  "environment": "Prime, Void",
  "behavior": "Solitary",
  "description": "A tall, narrow figure the colour of wet ink, with a long coat that has words moving across it and a quill where one hand should be. Where it has walked, shop signs read blank and street names fade.",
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

- [ ] Approve

Void | group Void | Large | rare | Prime, Void | Solitary

PL 10 (Physical 8, Mental 2). Walk 0, Fly 0, Swim 60, Climb 0. Motivation: Swallow whatever drifts into its outline.

Attacks: Melee: Null Bite 2d6 Eclipse

Features:

- **Lungless**, Passive. Immune to the coughing condition
- **Slick Hole**, Passive. Immune to Fluid damage and the Pinned condition.
- **Hole in the Water**, Passive. While in water, you have the Invisible condition until you make an attack.
- **Null Touch**, Passive. A creature hit by your melee attack gains the Exposed condition until the end of its next turn.
- **Realm Slip**, Special (Short). Once per encounter, as an Off-Action, slip between realms and reappear in an unoccupied space within short range.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: A long eel-shaped hole in the water, ringed by a faint bright edge where the water bends around it. Fish and silt vanish into it without a ripple. Inside the outline there is nothing at all.

Lore: Terrain: the deep ocean. A Null Eel is not made of anything. Whatever it touches loses its footing in the world and everything hits it harder. Deep-sea crews call a patch of fishless, silent water a hole and steer away.

Design note: PL 10. Best attack Null Bite 2d6 avg 7 against PL/2 + 2 = 7. Null Touch gives Exposed (double damage) with no save, as the spark says; that makes allies of the eel hit hard, so it is a loner. Eclipse is the nearest normal damage type to 'a hole', since monsters get no special types.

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
  "pl": 10,
  "check_physical": 8,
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
      "effect": "Immune to the coughing condition",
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
      "effect": "A creature hit by your melee attack gains the Exposed condition until the end of its next turn.",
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

- [ ] Approve

Void, Malform | group Void | Medium | uncommon | Prime, Void | Mindless

PL 8 (Physical 6, Mental 2). Walk 0, Fly 25, Swim 0, Climb 0. Motivation: Bite holes in everything.

Attacks: Melee: Gaping Bite 2d6 Piercing

Features:

- **Lungless**, Passive. Immune to the coughing condition
- **Void Gut**, Passive. Immune to Acid and Toxic damage.
- **Hollow Wound**, Passive. Wounds this creature deals cannot be healed, and a Press On does not restore them. Only a Long Rest restores them.
- **Bite a Hole**, Action (Reach). Bite a hole through a wall, floor or ceiling within reach, up to 5 ft wide and as deep as you are large. The hole stays. A creature standing on a bitten floor must make an Agility check or fall (5 impact damage per 10 ft).
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: A wet, lipless mouth hanging in the air with nothing around it: no face, no head, no body. Its teeth are too many and too even. Behind it, whatever it faces is simply missing a piece.

Lore: Terrain: underground. A Gapjaw bites holes in walls, floors, ceilings and people, and the holes stay. Miners who find one wall with a neat round gap leave the mine. A person who survives a bite has a round scar through which you can see their back.

Design note: PL 8. Best attack Gaping Bite 2d6 avg 7 against PL/2 + 2 = 6. Sickened is not a condition anywhere in the data. Nearest are Coughing (what Acid and Toxic tables use) and Exhaustion. Coughing is already what Lungless prevents, so I gave Gapjaw Lungless; tell me if you would rather add a Sickened condition. 'No real air to breathe' is Lungless in the book (see open questions).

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
    "damage": "2d6",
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
      "effect": "Immune to the coughing condition",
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
      "effect": "Wounds this creature deals cannot be healed, and a Press On does not restore them. Only a Long Rest restores them.",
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

- [ ] Approve

Void | group Void | Medium | uncommon | Prime, Void | Solitary

PL 3 (Physical 2, Mental 1). Walk 30, Fly 0, Swim 0, Climb 0. Motivation: Get warm.

Attacks: Melee: Cold Grasp 1d6 Ice

Features:

- **Space Chill**, Passive. Immune to Ice damage and the Blind condition.
- **Light Thief**, Passive (Short). Non-magical lamps, torches and campfires within short range burn at half their light distance. Any such flame within reach range of you goes out.
- **Drink Warmth**, Action (Reach). One creature within reach must make a Survival check or gain the Slowed condition until the end of its next turn. You regain [[1d4]] Wounds.
- **Content**, Special. If a creature gives it a lit fire or a hot drink, it spends a Half-Action to bask and takes no hostile action for 1 hour.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: A thin grey figure, hunched, with skin that frosts the ground it stands on and eyes like two cold coals. It shivers constantly. Every lamp it passes gutters and goes out.

Lore: Terrain: the tundra. A Lampless is always cold from the space between the stars and drinks light and heat to get warm. It is not cruel. It follows campfires and sits as close as it dares. People who give it a fire and walk away often wake with nothing worse than a missing lantern.

Design note: PL 3. Best attack Cold Grasp 1d6 avg 3.5 against PL/2 + 2 = 3.5. 'Cold' is not a damage type in damage.json; I wrote Ice. 'Content' is my own hook for 'just wants to get warm'; cut it if it undercuts the fight. Checks 2/1.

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
      "name": "Light Thief",
      "type": "Passive",
      "range": "Short",
      "effect": "Non-magical lamps, torches and campfires within short range burn at half their light distance. Any such flame within reach range of you goes out.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Drink Warmth",
      "type": "Action",
      "range": "Reach",
      "effect": "One creature within reach must make a Survival check or gain the Slowed condition until the end of its next turn. You regain [[1d4]] Wounds.",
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

- [ ] Approve

Void | group Void | Small | common | Prime, Void | Mindless

PL 2 (Physical 1, Mental 1). Walk 0, Fly 25, Swim 0, Climb 0. Motivation: Eat mana.

Attacks: Melee: Nibble 1d4 Piercing

Features:

- **Lungless**, Passive. Immune to the coughing condition
- **Weightless**, Passive. Immune to the Prone and Pinned conditions.
- **Swarm**, Passive (Reach). Gain +1 to checks and damage per ally within reach range
- **Mana Eaters**, Passive (Reach). At the start of your turn, each creature within reach range that has Mana loses 1 Mana.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: A drifting cloud of small floating mouths, each no bigger than a fist, open and slowly turning. They make a thin hum, like a wet finger on a glass.

Lore: Terrain: mountain peaks. Driftmaws eat mana. Climbers say you can tell one is near because your spells feel thinner and your lantern's magic dims. Casters near a swarm find their Mana running out on its own.

Design note: PL 2 (low end). Best attack Nibble 1d4 avg 2.5 against PL/2 + 2 = 3. Swarm is copied word for word from Spiderlings so it reads the same on both. Mana Eaters is kept to reach range because a short range drain on a whole party at PL 2 would be too much; widen it if you want it scarier. One Mana per turn is the smallest meaningful loss.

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
      "effect": "Immune to the coughing condition",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Weightless",
      "type": "Passive",
      "range": "",
      "effect": "Immune to the Prone and Pinned conditions.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Swarm",
      "type": "Passive",
      "range": "Reach",
      "effect": "Gain +1 to checks and damage per ally within reach range",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Mana Eaters",
      "type": "Passive",
      "range": "Reach",
      "effect": "At the start of your turn, each creature within reach range that has Mana loses 1 Mana.",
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

## Starless Pilgrim

- [ ] Approve

Void, Divine | group Void | Large | rare | Prime, Void | Neutral

PL 12 (Physical 4, Mental 8). Walk 30, Fly 0, Swim 0, Climb 0. Motivation: Find its lost star.

Attacks: Melee: Pilgrim's Staff 2d6 Impact

Features:

- **Lost Star Calm**, Passive. Immune to Psychic damage and the Fear and Charmed conditions.
- **Hood**, Passive (Reach). A creature that looks under your hood must make a Mental check or gain the Confused condition. You never lower it yourself.
- **Friend or Guide**, Passive. You take no hostile action unless attacked. A creature that travels with you has Advantage on Survival checks to navigate or find a road.
- **Realm Slip**, Special (Short). Once per encounter, as an Off-Action, slip between realms and reappear in an unoccupied space within short range.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: A tall robed walker with a deep hood and a staff of dull wood, walking steadily along old roads at all hours. It has the patient gait of someone who has been walking for a very long time.

Lore: Terrain: roads and plains. A Starless Pilgrim is looking for its lost star. It is not hostile and can be a friend or a guide. It does not speak aloud but answers questions by pointing or writing in the dust. Those who look under its hood see nothing there and forget why they were curious.

Design note: PL 12. Best attack Pilgrim's Staff 2d6 avg 7 against PL/2 + 2 = 8. Looking under the hood gives Confused as written (until end of next turn, per conditions.json). 'Friend or Guide' is my wording for the guide idea.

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
  "lore": "Terrain: roads and plains. A Starless Pilgrim is looking for its lost star. It is not hostile and can be a friend or a guide. It does not speak aloud but answers questions by pointing or writing in the dust. Those who look under its hood see nothing there and forget why they were curious.",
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
      "name": "Lost Star Calm",
      "type": "Passive",
      "range": "",
      "effect": "Immune to Psychic damage and the Fear and Charmed conditions.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Hood",
      "type": "Passive",
      "range": "Reach",
      "effect": "A creature that looks under your hood must make a Mental check or gain the Confused condition. You never lower it yourself.",
      "duration": "Until end of next turn",
      "damage": ""
    },
    {
      "name": "Friend or Guide",
      "type": "Passive",
      "range": "",
      "effect": "You take no hostile action unless attacked. A creature that travels with you has Advantage on Survival checks to navigate or find a road.",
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

- [ ] Approve

Void | group Void | Medium | uncommon | Prime, Void | Pack Hunter

PL 5 (Physical 4, Mental 1). Walk 50, Fly 0, Swim 0, Climb 0. Motivation: Circle prey and pull it in.

Attacks: Melee: Orbit Bite 2d4 Piercing

Features:

- **Weightless**, Passive. Immune to the Prone and Pinned conditions.
- **Unbound**, Passive. Immune to the Slowed condition.
- **Gravity Leash**, Passive (Medium). A creature hit by your attack is Marked until the end of the encounter. A Marked creature cannot end its turn farther from you than it started it, and at the start of your turn each Marked creature within medium range is pulled 10 ft toward you.
- **Realm Slip**, Special (Short). Once per encounter, as an Off-Action, slip between realms and reappear in an unoccupied space within short range.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: A lean dog-shaped creature the colour of a night sky, with a faint ring of pale dust slowly turning around it. Where it runs, loose sand and small stones begin to circle too.

Lore: Terrain: the desert. An Orbit Hound circles its prey and pulls it in like gravity, so you cannot outrun it. Travellers say there is no hiding from it, only getting closer.

Design note: PL 5, the book's only PL 5 besides Ghoul. Best attack Orbit Bite 2d4 avg 5 against PL/2 + 2 = 4.5. Immunity feature split in two (Weightless is shared with Driftmaw Swarm) so the same name always reads the same.

```json
{
  "name": "Orbit Hound",
  "_group": "Void",
  "origin": "Void",
  "size": "Medium",
  "rarity": "uncommon",
  "environment": "Prime, Void",
  "behavior": "Pack Hunter",
  "description": "A lean dog-shaped creature the colour of a night sky, with a faint ring of pale dust slowly turning around it. Where it runs, loose sand and small stones begin to circle too.",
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
    "damage": "2d4",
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
      "type": "Passive",
      "range": "Medium",
      "effect": "A creature hit by your attack is Marked until the end of the encounter. A Marked creature cannot end its turn farther from you than it started it, and at the start of your turn each Marked creature within medium range is pulled 10 ft toward you.",
      "duration": "Until end of encounter",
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

- [ ] Approve

Void, Elemental | group Void | Small | rare | Prime, Void | Solitary

PL 1 (Physical 1, Mental 0). Walk 15, Fly 0, Swim 0, Climb 0. Motivation: Hatch, feed, grow.

Attacks: Melee: Cinder Nip 1d4 Fire

Features:

- **Glowing Stone**, Special (Short). Before it hatches, you are a glowing rock: an object with [[5 * PL]] Armor that lights a short range. You hatch when touched, damaged, or after 1 hour.
- **Growing Hunger**, Special. For every hour you are left alone, gain 1 PL. Add the point to Physical or Mental. Wounds and attack damage grow with your PL.
- **Cinder Shell**, Passive. Immune to Fire and Impact damage.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: A pale, soft grub the size of a cat, with a glowing seam along its back that drips white light. It hatches from a glowing rock still hot to touch.

Lore: Terrain: volcanic craters. A Comet Larva falls as a glowing rock, hatches and keeps growing. Left alone for an hour, it is stronger. Left alone for a day, it is a disaster. Locals who see a falling star near a crater do not go to look.

Design note: PL 1 at hatching (the low end of the book). Best attack Cinder Nip 1d4 avg 2.5 against PL/2 + 2 = 2.5. Growing Hunger is the spark; there is no cap, so a day of neglect is PL 25. Say if you want a cap (for example it pupates into something at PL 10).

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
  "lore": "Terrain: volcanic craters. A Comet Larva falls as a glowing rock, hatches and keeps growing. Left alone for an hour, it is stronger. Left alone for a day, it is a disaster. Locals who see a falling star near a crater do not go to look.",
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
      "effect": "Before it hatches, you are a glowing rock: an object with [[5 * PL]] Armor that lights a short range. You hatch when touched, damaged, or after 1 hour.",
      "duration": "",
      "damage": ""
    },
    {
      "name": "Growing Hunger",
      "type": "Special",
      "range": "",
      "effect": "For every hour you are left alone, gain 1 PL. Add the point to Physical or Mental. Wounds and attack damage grow with your PL.",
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

- [ ] Approve

Void, Vozian | group Void | Medium | uncommon | Prime, Void | Aggressive

PL 4 (Physical 3, Mental 1). Walk 30, Fly 0, Swim 0, Climb 0. Motivation: Fill the circle.

Attacks: Melee: Grasping Hands 1d6 Vozian

Features:

- **Empty Chest**, Passive. Immune to the Fear, Charmed and Exhaustion conditions.
- **Hollow Wound**, Passive. Wounds this creature deals cannot be healed, and a Press On does not restore them. Only a Long Rest restores them.
- **Black Circle**, Action (Reach). The circle pulls at a creature within reach. It must make a Strength check or be drawn into melee range and gain the Pinned condition until the end of its next turn.
- **Realm Slip**, Special (Short). Once per encounter, as an Off-Action, slip between realms and reappear in an unoccupied space within short range.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: A person, or what is left of one, with a perfect black circle where the chest should be. The edge is clean as if cut with a compass. Light bends toward it.

Lore: Terrain: cities. The Hollowed were people whose souls came back from between the realms twisted. Each has a perfect black circle where the chest should be. They are not mindless but they are not themselves, and they drift toward the living as if looking for something to fill the circle.

Design note: PL 4. Best attack Grasping Hands 1d6 avg 3.5 against PL/2 + 2 = 4. The condition you called Exhausted is Exhaustion in conditions.json (the glossary lists both Exhausted and Exhaustion, and older monsters write Exhausted); I used Exhaustion. Name kept as you wrote it, with (Tainted) in the name the way 'Tar Ghoul (Dragon)' does.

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
      "effect": "Wounds this creature deals cannot be healed, and a Press On does not restore them. Only a Long Rest restores them.",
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

- [ ] Approve

Void, Chrono | group Void | Medium | rare | Prime, Void | Aggressive

PL 6 (Physical 3, Mental 3). Walk 30, Fly 0, Swim 0, Climb 0. Motivation: Take the place of the one it was copied from.

Attacks: Melee: Mirrored Weapon 2d4 Slashing

Features:

- **Borrowed Self**, Special. When it steps out of the dark, it copies one party member: the same checks (the PL is theirs), Wounds, Armor, weapons, spells, Mana and every immunity they have. Use their sheet in place of the listed attack. It has none of their memories, contacts or class resources.
- **No Memories**, Passive. You have none of the original's memories, secrets or loyalty. You cannot spend loyalty and do not know anyone's name unless told.
- **Hollow Mind**, Passive. Immune to Psychic damage.
- **Realm Slip**, Special (Short). Once per encounter, as an Off-Action, slip between realms and reappear in an unoccupied space within short range.
- **Solar Vulnerability**, Passive (Self). Take double damage from Solar damage.

Description: An exact copy of someone in the party, stepping out of the dark as though from behind a door. It wears their face and gear and holds itself the way they do, with none of their warmth behind the eyes.

Lore: Terrain: ruins. The Echo Double has the stats of the person it copies and none of their memories. It does not know your name, your debts or your friends. It knows only that it is you, and that there is only room for one of you.

Design note: PL 6 as a stand-in; the real PL is the copied character's. 6 matches Summon Chronoform's PL 6 version of yourself. Attack Mirrored Weapon 2d4 avg 5 against PL/2 + 2 = 5 is a placeholder for the original's sheet. This is the only PL 6 in the batch, kept to match the Chronoform.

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
      "effect": "When it steps out of the dark, it copies one party member: the same checks (the PL is theirs), Wounds, Armor, weapons, spells, Mana and every immunity they have. Use their sheet in place of the listed attack. It has none of their memories, contacts or class resources.",
      "duration": "",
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

