# Draft review list: six new Denizen jobs (2026-12-16)

Applied 2026-12-16: all six jobs are now variations of the Denizen entry in `data/monsterbook.json`. The Noble's Silver Tongue names no check, since no Social check exists. Originally: nothing in this file was in the data yet. Each job is a variation of the Denizen entry in `data/monsterbook.json`. When you approve one, a later session adds it to the Denizen `variations` list. Checks follow the Denizen lean (2:2) at the job's PL. Features are typed, have no auras (anything aura-like is an Action lasting until the end of its next turn), and use damage dice from standard gear.

How to approve: tick the box under a job, and write any change in a line under it.

## Checklist

- [x] Shopkeep (PL 3)
- [x] Janitor (PL 2)
- [x] Judge (PL 6)
- [x] Dockhand (PL 3)
- [x] Noble (PL 4)
- [x] Street Kid (PL 2)

## Shopkeep

PL 3, Medium.
Look: Apron, ledger, and a hand never far from the club under the counter.

- **Under the Counter** (Action, Reach): As an Action, draw a club from under the counter and strike a creature within reach for [[1d6]] Impact damage.
- **Ring the Bell** (Action, Long): As an Action, ring the shop bell. Allies within long range gain Advantage on their next attack check.

```json
{
  "name": "Shopkeep",
  "pl": 3,
  "size": "Medium",
  "look": "Apron, ledger, and a hand never far from the club under the counter.",
  "features": [
    {
      "name": "Under the Counter",
      "type": "Action",
      "range": "Reach",
      "effect": "As an Action, draw a club from under the counter and strike a creature within reach for [[1d6]] Impact damage.",
      "duration": "Instant",
      "damage": "Impact"
    },
    {
      "name": "Ring the Bell",
      "type": "Action",
      "range": "Long",
      "effect": "As an Action, ring the shop bell. Allies within long range gain Advantage on their next attack check.",
      "duration": "Until end of its next turn",
      "damage": ""
    }
  ]
}
```

- [x] Approve

## Janitor

PL 2, Medium.
Look: Mop, bucket, and the keys to every door in the building.

- **Slick Floor** (Action, Short): As an Action, spill a bucket over a reach-range area within short range. Each creature in the area makes an Agility check or is knocked Prone.
- **Master Keys** (Passive): Opens any ordinary lock in a building it works in without a check.

```json
{
  "name": "Janitor",
  "pl": 2,
  "size": "Medium",
  "look": "Mop, bucket, and the keys to every door in the building.",
  "features": [
    {
      "name": "Slick Floor",
      "type": "Action",
      "range": "Short",
      "effect": "As an Action, spill a bucket over a reach-range area within short range. Each creature in the area makes an Agility check or is knocked Prone.",
      "duration": "Instant",
      "damage": ""
    },
    {
      "name": "Master Keys",
      "type": "Passive",
      "range": "",
      "effect": "Opens any ordinary lock in a building it works in without a check.",
      "duration": "",
      "damage": ""
    }
  ]
}
```

- [x] Approve

## Judge

PL 6, Medium.
Look: Black robes, a heavy gavel, and a stare that ends arguments.

- **Order in the Court** (Action, Short): As an Action, each creature within short range makes a Spirit check or cannot take Off-Actions until the end of its next turn.
- **Gavel Strike** (Half Action, Reach): Strike a creature within reach with the gavel for [[1d6]] Impact damage.

```json
{
  "name": "Judge",
  "pl": 6,
  "size": "Medium",
  "look": "Black robes, a heavy gavel, and a stare that ends arguments.",
  "features": [
    {
      "name": "Order in the Court",
      "type": "Action",
      "range": "Short",
      "effect": "As an Action, each creature within short range makes a Spirit check or cannot take Off-Actions until the end of its next turn.",
      "duration": "Until end of its next turn",
      "damage": ""
    },
    {
      "name": "Gavel Strike",
      "type": "Half Action",
      "range": "Reach",
      "effect": "Strike a creature within reach with the gavel for [[1d6]] Impact damage.",
      "duration": "Instant",
      "damage": "Impact"
    }
  ]
}
```

- [x] Approve

## Dockhand

PL 3, Medium.
Look: Rope over one shoulder and a cargo hook in the other hand.

- **Cargo Hook** (Action, Reach): As an Action, hook a creature within reach with a Physical check. On a success it takes [[1d6]] Piercing damage and is pulled 10 ft toward you.
- **Heavy Lifter** (Passive): Advantage on Physical checks to lift, push, drag or haul.

```json
{
  "name": "Dockhand",
  "pl": 3,
  "size": "Medium",
  "look": "Rope over one shoulder and a cargo hook in the other hand.",
  "features": [
    {
      "name": "Cargo Hook",
      "type": "Action",
      "range": "Reach",
      "effect": "As an Action, hook a creature within reach with a Physical check. On a success it takes [[1d6]] Piercing damage and is pulled 10 ft toward you.",
      "duration": "Instant",
      "damage": "Piercing"
    },
    {
      "name": "Heavy Lifter",
      "type": "Passive",
      "range": "",
      "effect": "Advantage on Physical checks to lift, push, drag or haul.",
      "duration": "",
      "damage": ""
    }
  ]
}
```

- [x] Approve

## Noble

PL 4, Medium.
Look: Silk, rings, and an escort never more than three steps away.

- **Do You Know Who I Am?** (Action, Short): As an Action, one creature within short range makes a Spirit check or cannot attack you until the end of its next turn.
- **Silver Tongue** (Passive): Advantage on checks to persuade, bribe or talk down other civilians.

```json
{
  "name": "Noble",
  "pl": 4,
  "size": "Medium",
  "look": "Silk, rings, and an escort never more than three steps away.",
  "features": [
    {
      "name": "Do You Know Who I Am?",
      "type": "Action",
      "range": "Short",
      "effect": "As an Action, one creature within short range makes a Spirit check or cannot attack you until the end of its next turn.",
      "duration": "Until end of its next turn",
      "damage": ""
    },
    {
      "name": "Silver Tongue",
      "type": "Passive",
      "range": "",
      "effect": "Advantage on checks to persuade, bribe or talk down other civilians.",
      "duration": "",
      "damage": ""
    }
  ]
}
```

- [x] Approve

## Street Kid

PL 2, Medium.
Look: Bare feet, quick hands, and eyes on every pocket.

- **Pickpocket** (Action, Melee): As an Action, target a creature within melee with a Physical check. On a success, steal [[1d6]] currency.
- **Slip Through** (Half Action, Self): Move up to 15 ft, passing through spaces occupied by creatures.

```json
{
  "name": "Street Kid",
  "pl": 2,
  "size": "Medium",
  "look": "Bare feet, quick hands, and eyes on every pocket.",
  "features": [
    {
      "name": "Pickpocket",
      "type": "Action",
      "range": "Melee",
      "effect": "As an Action, target a creature within melee with a Physical check. On a success, steal [[1d6]] currency.",
      "duration": "Instant",
      "damage": ""
    },
    {
      "name": "Slip Through",
      "type": "Half Action",
      "range": "Self",
      "effect": "Move up to 15 ft, passing through spaces occupied by creatures.",
      "duration": "Instant",
      "damage": ""
    }
  ]
}
```

- [x] Approve
