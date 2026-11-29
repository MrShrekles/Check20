# Monsterbase attacks: refinement (2026-11-28)

The repeated attack names in `data/monsterbase.json` were renamed to fit each creature (copies of the same creature still share theirs). Some damage types that clashed with the creature were changed too. Damage dice are untouched.

## Damage type changes (check these first)

| Creature | Attack | Was | Now |
|---|---|---|---|
| Octopus (Aquatic) | Ink Jet | Piercing | Fluid |
| Jellyfish (Aquatic) | Trailing Tendrils | Piercing | Toxic |
| Jellyfish (Aquatic) | Stinger Cast | Piercing | Toxic |
| Eel (Aquatic) | Arcing Jolt | Piercing | Lightning |
| resonance (celestial) | Resounding Decree | Solar | Thunder |
| silent (celestial) | Wordless Ruling | Thunder | Psychic |
| Cloudburst (Dragon) | Thunderhead Roar | Elemental | Thunder |
| Zephyr (Dragon) | Bolt Breath | Solar | Lightning |
| Ashen (Dragon) | Smoke Breath | Nature | Toxic |
| Vozurian (Dragon) | Vozian Wrath | Psychic | Vozian |
| Thunder (Elemental) | Booming Strike | Elemental | Thunder |
| Thunder (Elemental) | Sky Crack | Elemental | Thunder |
| Water (Elemental) | Crashing Wave | Elemental | Fluid |
| Water (Elemental) | Riptide Surge | Elemental | Fluid |
| Hellknight (Knight) | Oath of Dominion | Acid | Vozian |
| Soul Harvester (Leech) | Soul Sip | Toxic | Eclipse |
| Swordting Hat (Mimic) | Boastful Verdict | Impact | Psychic |
| Pyre Sludge (Ooze) | Coal-Hot Surge | Acid | Fire |
| Iron Saber-Tooth (Rust) | Rusted Saber Fangs | Acid | Piercing |
| Slag Hound (Rust) | Slag Bite | Acid | Fire |
| Tristeţe (Arm) (Vampire) | Mournful Gaze | Solar | Psychic |
| Tristeţe (Stench) (Vampire) | Mournful Gaze | Solar | Psychic |
| Tristeţe (Brain Sacs) (Vampire) | Mournful Gaze | Solar | Psychic |
| Tristeţe (Second Heart) (Vampire) | Mournful Gaze | Solar | Psychic |
| Tărie (Vampire) | Commanding Stare | Piercing | Psychic |

## Left as they were

- Elementals other than Thunder and Water keep the generic Elemental type where they had it (Dirt, Metal, Oil, Paper, Sand, Wind and others).
- Dragons: Astraleon (Fire), Reaver (Solar) and Crystal (Nature) have no clear element in their text.
- Zeiţă keeps Solar: its text calls it radiant.

## Check by hand

- [ ] Read the damage type table above and say which to put back.
- [ ] Monster builder on the website: pick a Predator, a Dragon and an Undead base; the new names show.

## Every change

| Creature | Slot | Old name | New name |
|---|---|---|---|
| Switchyard Warden (Animaton) | melee | Servo Strike | Coupler Hook |
| Switchyard Warden (Animaton) | ranged | Sentry Bolt | Signal Flare Bolt |
| Sanctifier Drone (Animaton) | melee | Servo Strike | Censer Maul |
| Sanctifier Drone (Animaton) | ranged | Sentry Bolt | Hallowed Rivet |
| Crab (Aquatic) | melee | Thrashing Bite | Pincer Nip |
| Crab (Aquatic) | ranged | Spine Volley | Pebble Flick |
| Lobster (Aquatic) | melee | Thrashing Bite | Crusher Claw |
| Lobster (Aquatic) | ranged | Spine Volley | Shell Shard Snap |
| Octopus (Aquatic) | melee | Thrashing Bite | Coiling Arms |
| Octopus (Aquatic) | ranged | Spine Volley | Ink Jet |
| Jellyfish (Aquatic) | melee | Thrashing Bite | Trailing Tendrils |
| Jellyfish (Aquatic) | ranged | Spine Volley | Stinger Cast |
| Eel (Aquatic) | melee | Thrashing Bite | Lunging Jaws |
| Eel (Aquatic) | ranged | Spine Volley | Arcing Jolt |
| Flying Weapon (Arcaniform) | melee | Warped Lash | Flying Slash |
| Flying Weapon (Arcaniform) | ranged | Mote Barrage | Hilt Dart |
| Flying Weapon (Arcaniform) | spell | Unraveling Word | Steel Whisper |
| Swordting Hat (Arcaniform) | melee | Warped Lash | Brim Swat |
| Swordting Hat (Arcaniform) | ranged | Mote Barrage | Conjured Blade Toss |
| Swordting Hat (Arcaniform) | spell | Unraveling Word | Battle Counsel |
| Rune Hound (Arcaniform) | melee | Warped Lash | Etched Jaws |
| Rune Hound (Arcaniform) | ranged | Mote Barrage | Rune Spark |
| Rune Hound (Arcaniform) | spell | Unraveling Word | Null Howl |
| shackle (celestial) | melee | Radiant Strike | Shackle Lash |
| shackle (celestial) | spell | Verdict | Sentence of Bondage |
| chronal (celestial) | melee | Radiant Strike | Hourhand Blade |
| chronal (celestial) | spell | Verdict | Appointed Moment |
| resonance (celestial) | melee | Radiant Strike | Humming Edge |
| resonance (celestial) | spell | Verdict | Resounding Decree |
| Empyreans (celestial) | melee | Radiant Strike | Weight of Presence |
| Empyreans (celestial) | spell | Verdict | Balance Rendered |
| silent (celestial) | melee | Radiant Strike | Soundless Palm |
| silent (celestial) | spell | Verdict | Wordless Ruling |
| librarian (celestial) | melee | Radiant Strike | Tome Strike |
| librarian (celestial) | spell | Verdict | Cited Truth |
| emissary (celestial) | melee | Radiant Strike | Pale Touch |
| emissary (celestial) | spell | Verdict | Collection Notice |
| Time Warden (Chrono) | melee | Stuttered Blow | Hourglass Lance |
| Time Warden (Chrono) | spell | Temporal Lash | Turned Hour |
| Repeat (Chrono) | melee | Stuttered Blow | Echoed Swing |
| Repeat (Chrono) | spell | Temporal Lash | Rewound Moment |
| Screamer (Crystaline) | melee | Facet Rake | Prism Talon |
| Screamer (Crystaline) | ranged | Shard Volley | Splinter Screech |
| Screamer (Crystaline) | spell | Refraction Beam | Keening Beam |
| Shatterling (Crystaline) | melee | Facet Rake | Splinter Claws |
| Shatterling (Crystaline) | ranged | Shard Volley | Chip Spray |
| Shatterling (Crystaline) | spell | Refraction Beam | Glint Ray |
| Demon Part (Hand) (Demon (Ordealis)) | melee | Rending Claw | Throttling Fingers |
| Demon Part (Hand) (Demon (Ordealis)) | spell | Ordeal | Clutching Hex |
| Demon Part (Foot) (Demon (Ordealis)) | melee | Rending Claw | Trampling Heel |
| Demon Part (Foot) (Demon (Ordealis)) | spell | Ordeal | Tremor Stomp |
| Demon Part (Jaw) (Demon (Ordealis)) | melee | Rending Claw | Gnashing Teeth |
| Demon Part (Jaw) (Demon (Ordealis)) | spell | Ordeal | Whispered Curse |
| Demon Part (Skull) (Demon (Ordealis)) | melee | Rending Claw | Skull Ram |
| Demon Part (Skull) (Demon (Ordealis)) | spell | Ordeal | Infernal Gaze |
| Demon Part (Arm) (Demon (Ordealis)) | melee | Rending Claw | Sinew Smash |
| Demon Part (Arm) (Demon (Ordealis)) | spell | Ordeal | Dragging Slam |
| Demon Part (Finger) (Demon (Ordealis)) | melee | Rending Claw | Nerve Needle |
| Demon Part (Finger) (Demon (Ordealis)) | spell | Ordeal | Creeping Tremor |
| Demon Part (Leg) (Demon (Ordealis)) | melee | Rending Claw | Spurred Kick |
| Demon Part (Leg) (Demon (Ordealis)) | spell | Ordeal | Running Malice |
| Demon Part (Ribcage) (Demon (Ordealis)) | melee | Rending Claw | Snapping Ribs |
| Demon Part (Ribcage) (Demon (Ordealis)) | spell | Ordeal | Cage of Dread |
| Demon Part (Spine) (Demon (Ordealis)) | melee | Rending Claw | Vertebra Whip |
| Demon Part (Spine) (Demon (Ordealis)) | spell | Ordeal | Pain Injection |
| Grey Shade (Demon (Ordealis)) | melee | Rending Claw | Ashen Talons |
| Grey Shade (Demon (Ordealis)) | spell | Ordeal | Pall of Despair |
| Conflagrations (Demon (Ordealis)) | melee | Rending Claw | Gearfire Claws |
| Conflagrations (Demon (Ordealis)) | spell | Ordeal | Broken Clock Blaze |
| Custodian (Demon (Ordealis)) | melee | Rending Claw | Ink-Stained Nails |
| Custodian (Demon (Ordealis)) | spell | Ordeal | Forbidden Footnote |
| Conductor (Demon (Ordealis)) | melee | Rending Claw | Maestro's Baton |
| Conductor (Demon (Ordealis)) | spell | Ordeal | Silent Orchestra |
| Silent Hunter (Demon (Ordealis)) | melee | Rending Claw | Frostbitten Claws |
| Silent Hunter (Demon (Ordealis)) | spell | Ordeal | Stillness of the Eye |
| Barge Captain (Demon (Ordealis)) | melee | Rending Claw | Barge Hook |
| Barge Captain (Demon (Ordealis)) | spell | Ordeal | Unpaid Toll |
| Greater Demon (Demon (Ordealis)) | melee | Rending Claw | War-Scarred Claws |
| Greater Demon (Demon (Ordealis)) | spell | Ordeal | Molten Torment |
| Judgementor (Demon (Ordealis)) | melee | Rending Claw | Gilded Talons |
| Judgementor (Demon (Ordealis)) | spell | Ordeal | Weighed and Found Wanting |
| Haunt of Despair (Demon (Ordealis)) | melee | Rending Claw | Fog-Veiled Claws |
| Haunt of Despair (Demon (Ordealis)) | spell | Ordeal | Desolate Murmur |
| Viridian (Dragon) | melee | Searing Claw | Slinking Claws |
| Viridian (Dragon) | ranged | Wing Buffet | Olive Wing Slap |
| Viridian (Dragon) | spell | Breath Weapon | Bile Spray |
| Pyre (Dragon) | melee | Searing Claw | Smoldering Claws |
| Pyre (Dragon) | ranged | Wing Buffet | Ember Gust |
| Pyre (Dragon) | spell | Breath Weapon | Furnace Breath |
| Shard (Dragon) | melee | Searing Claw | Icicle Claws |
| Shard (Dragon) | ranged | Wing Buffet | Hail-Flecked Gust |
| Shard (Dragon) | spell | Breath Weapon | Rime Breath |
| Cloudburst (Dragon) | melee | Searing Claw | Storm Talons |
| Cloudburst (Dragon) | ranged | Wing Buffet | Gale Beat |
| Cloudburst (Dragon) | spell | Breath Weapon | Thunderhead Roar |
| Aquarion (Dragon) | melee | Searing Claw | Finned Claws |
| Aquarion (Dragon) | ranged | Wing Buffet | Spray Lash |
| Aquarion (Dragon) | spell | Breath Weapon | Torrent Breath |
| Venom (Dragon) | melee | Searing Claw | Venom-Slick Claws |
| Venom (Dragon) | ranged | Wing Buffet | Spine-Tipped Wingbeat |
| Venom (Dragon) | spell | Breath Weapon | Noxious Breath |
| Zephyr (Dragon) | melee | Searing Claw | Darting Claws |
| Zephyr (Dragon) | ranged | Wing Buffet | Static Wingbeat |
| Zephyr (Dragon) | spell | Breath Weapon | Bolt Breath |
| Solarflare (Dragon) | melee | Searing Claw | Gilded Claws |
| Solarflare (Dragon) | ranged | Wing Buffet | Dawnlight Wingbeat |
| Solarflare (Dragon) | spell | Breath Weapon | Sunbeam Breath |
| Ashen (Dragon) | melee | Searing Claw | Shadowed Claws |
| Ashen (Dragon) | ranged | Wing Buffet | Hushed Wingbeat |
| Ashen (Dragon) | spell | Breath Weapon | Smoke Breath |
| Wraith (Dragon) | melee | Searing Claw | Mourning Talons |
| Wraith (Dragon) | ranged | Wing Buffet | Plume Sweep |
| Wraith (Dragon) | spell | Breath Weapon | Eclipse Dirge |
| Radiance (Dragon) | melee | Searing Claw | Pearlescent Claws |
| Radiance (Dragon) | ranged | Wing Buffet | Gleaming Wingbeat |
| Radiance (Dragon) | spell | Breath Weapon | Haloed Breath |
| Astraleon (Dragon) | melee | Searing Claw | Shimmering Claws |
| Astraleon (Dragon) | ranged | Wing Buffet | Starlit Wingbeat |
| Astraleon (Dragon) | spell | Breath Weapon | Shifting Flame |
| Vozurian (Dragon) | melee | Searing Claw | Horned Rake |
| Vozurian (Dragon) | ranged | Wing Buffet | Kaleidoscope Gust |
| Vozurian (Dragon) | spell | Breath Weapon | Vozian Wrath |
| Thornspike (Dragon) | melee | Searing Claw | Thorned Claws |
| Thornspike (Dragon) | ranged | Wing Buffet | Spike Scatter |
| Thornspike (Dragon) | spell | Breath Weapon | Barb Spray |
| Reaver (Dragon) | melee | Searing Claw | Bladed Tail Cleave |
| Reaver (Dragon) | ranged | Wing Buffet | Steel Wingbeat |
| Reaver (Dragon) | spell | Breath Weapon | Radiant Roar |
| Crystal (Dragon) | melee | Searing Claw | Gemstone Claws |
| Crystal (Dragon) | ranged | Wing Buffet | Prismatic Gust |
| Crystal (Dragon) | spell | Breath Weapon | Verdant Crystal Breath |
| Kobari (Dragon) | melee | Searing Claw | Little Claws |
| Kobari (Dragon) | ranged | Wing Buffet | Flapping Scramble |
| Kobari (Dragon) | spell | Breath Weapon | Startling Shriek |
| Kobari (Winged) (Dragon) | melee | Searing Claw | Scout's Claws |
| Kobari (Winged) (Dragon) | ranged | Wing Buffet | Swooping Buffet |
| Kobari (Winged) (Dragon) | spell | Breath Weapon | Spark Puff |
| Shard Drake (Dragon) | melee | Searing Claw | Razor-Scale Claws |
| Shard Drake (Dragon) | ranged | Wing Buffet | Crystal Wing Slice |
| Shard Drake (Dragon) | spell | Breath Weapon | Shard Breath |
| Rotmaw (Dragon) | melee | Searing Claw | Carrion Claws |
| Rotmaw (Dragon) | ranged | Wing Buffet | Rancid Wingbeat |
| Rotmaw (Dragon) | spell | Breath Weapon | Plague Breath |
| Aurora (Dragon) | melee | Searing Claw | Ribbon Claws |
| Aurora (Dragon) | ranged | Wing Buffet | Aurora Sweep |
| Aurora (Dragon) | spell | Breath Weapon | Polar Light Breath |
| Books (Elemental) | melee | Elemental Slam | Page Slap |
| Books (Elemental) | spell | Elemental Blast | Forgotten Word |
| Breath (Elemental) | melee | Elemental Slam | Gusting Shove |
| Breath (Elemental) | spell | Elemental Blast | Great Exhale |
| Dirt (Elemental) | melee | Elemental Slam | Clod Punch |
| Dirt (Elemental) | spell | Elemental Blast | Pebble Spray |
| Empathy (Elemental) | melee | Elemental Slam | Heartstring Tug |
| Empathy (Elemental) | spell | Elemental Blast | Wave of Feeling |
| Fart (Elemental) | melee | Elemental Slam | Squelching Slap |
| Fart (Elemental) | spell | Elemental Blast | Foul Expulsion |
| Food (Elemental) | melee | Elemental Slam | Leftover Wallop |
| Food (Elemental) | spell | Elemental Blast | Rancid Banquet |
| Magma (Elemental) | melee | Elemental Slam | Molten Fist |
| Magma (Elemental) | spell | Elemental Blast | Lava Gout |
| Metal (Elemental) | melee | Elemental Slam | Iron Fist |
| Metal (Elemental) | spell | Elemental Blast | Shrapnel Storm |
| Oil (Elemental) | melee | Elemental Slam | Slick Smack |
| Oil (Elemental) | spell | Elemental Blast | Crude Splash |
| Paper (Elemental) | melee | Elemental Slam | Folded Cut |
| Paper (Elemental) | spell | Elemental Blast | Paper Flurry |
| Plasma (Elemental) | melee | Elemental Slam | Searing Arc Fist |
| Plasma (Elemental) | spell | Elemental Blast | Plasma Burst |
| Sand (Elemental) | melee | Elemental Slam | Grit Hammer |
| Sand (Elemental) | spell | Elemental Blast | Scouring Blast |
| Sound (Elemental) | melee | Elemental Slam | Humming Blow |
| Sound (Elemental) | spell | Elemental Blast | Piercing Note |
| Thunder (Elemental) | melee | Elemental Slam | Booming Strike |
| Thunder (Elemental) | spell | Elemental Blast | Sky Crack |
| Water (Elemental) | melee | Elemental Slam | Crashing Wave |
| Water (Elemental) | spell | Elemental Blast | Riptide Surge |
| Wind (Elemental) | melee | Elemental Slam | Buffeting Gust |
| Wind (Elemental) | spell | Elemental Blast | Cutting Gale |
| Wire (Elemental) | melee | Elemental Slam | Cable Whip |
| Wire (Elemental) | spell | Elemental Blast | Live Current |
| Centipede (Insect) | melee | Mandible Bite | Pinching Fangs |
| Centipede (Insect) | ranged | Spitting Barb | Dripping Barb |
| Locust (Insect) | melee | Mandible Bite | Grinding Jaws |
| Locust (Insect) | ranged | Spitting Barb | Spat Chaff |
| Beetle (Insect) | melee | Mandible Bite | Horn Pincers |
| Beetle (Insect) | ranged | Spitting Barb | Beetle Spit |
| Wasp (Insect) | melee | Mandible Bite | Biting Jaws |
| Wasp (Insect) | ranged | Spitting Barb | Flying Stinger |
| Ant (Insect) | melee | Mandible Bite | Worker's Mandibles |
| Ant (Insect) | ranged | Spitting Barb | Formic Spray |
| Locust (Insect) | melee | Mandible Bite | Grinding Jaws |
| Locust (Insect) | ranged | Spitting Barb | Spat Chaff |
| Hellknight (Knight) | melee | Greatblade | Chain-Blade |
| Hellknight (Knight) | ranged | Lance Charge | Dread Charge |
| Hellknight (Knight) | spell | Oathbrand | Oath of Dominion |
| Hollow Knight (Knight) | melee | Greatblade | Echoing Greatsword |
| Hollow Knight (Knight) | ranged | Lance Charge | Phantom Charge |
| Hollow Knight (Knight) | spell | Oathbrand | Broken Vow |
| Blood Leech (Leech) | melee | Draining Bite | Latching Maw |
| Soul Harvester (Leech) | melee | Draining Bite | Soul Sip |
| Warlock (Lich) | melee | Withering Touch | Infernal Grip |
| Warlock (Lich) | spell | Deathspeak | Pact of Ruin |
| Deathmancer (Lich) | melee | Withering Touch | Corpse-Cold Touch |
| Deathmancer (Lich) | spell | Deathspeak | Funeral Chant |
| Lichdom (Lich) | melee | Withering Touch | Unmaking Touch |
| Lichdom (Lich) | spell | Deathspeak | Babbling Doom |
| Ash Priest (Lich) | melee | Withering Touch | Cinder Touch |
| Ash Priest (Lich) | spell | Deathspeak | Ember Liturgy |
| Civic Enforcer Unit (Machinal) | melee | Crushing Arm | Riot Arm |
| Civic Enforcer Unit (Machinal) | ranged | Integrated Cannon | Suppression Round |
| Furnace Walker (Machinal) | melee | Crushing Arm | Furnace Ram |
| Furnace Walker (Machinal) | ranged | Integrated Cannon | Rivet Cannon |
| Mirrorshard (Mimic) | melee | Snapping Maw | Mirrored Bite |
| Mirrorshard (Mimic) | spell | False Promise | Backward Vow |
| Hauntshape (Mimic) | melee | Snapping Maw | Hollow Doorway Bite |
| Hauntshape (Mimic) | spell | False Promise | Voice From Home |
| Limbclutch (Mimic) | melee | Snapping Maw | Grasping Gulp |
| Limbclutch (Mimic) | spell | False Promise | Shapeless Offer |
| Swordting Hat (Mimic) | melee | Snapping Maw | Brim Chomp |
| Swordting Hat (Mimic) | spell | False Promise | Boastful Verdict |
| Door (Mimic) | melee | Snapping Maw | Slamming Jamb |
| Door (Mimic) | spell | False Promise | Welcome Inside |
| Chest (Mimic) | melee | Snapping Maw | Lid Snap |
| Chest (Mimic) | spell | False Promise | Glint of Riches |
| Treasure (Mimic) | melee | Snapping Maw | Coin Gnash |
| Treasure (Mimic) | spell | False Promise | Scattered Fortune |
| Map (Mimic) | melee | Snapping Maw | Paper Maw |
| Map (Mimic) | spell | False Promise | Marked Shortcut |
| Rug (Mimic) | melee | Snapping Maw | Fringe Bite |
| Rug (Mimic) | spell | False Promise | Cozy Invitation |
| Radio (Mimic) | melee | Snapping Maw | Speaker Grille Bite |
| Radio (Mimic) | spell | False Promise | False Broadcast |
| Car (Mimic) | melee | Snapping Maw | Grille Chomp |
| Car (Mimic) | spell | False Promise | Free Ride |
| Truck (Mimic) | melee | Snapping Maw | Tailgate Swallow |
| Truck (Mimic) | spell | False Promise | Safe Haul |
| Voltcleaver Interceptor (Motron) | melee | Arc Strike | Severing Arc |
| Voltcleaver Interceptor (Motron) | ranged | Coil Discharge | Suppression Coil |
| Narrowlight Mirror (Motron) | melee | Arc Strike | Mirror-Edge Spark |
| Narrowlight Mirror (Motron) | ranged | Coil Discharge | Recall Discharge |
| Phoenix (Mythic) | melee | Mythic Blow | Burning Talons |
| Phoenix (Mythic) | ranged | Hurled Boulder | Cinder Plume |
| Phoenix (Mythic) | spell | Old Word | Song of Renewal |
| Kirin (Mythic) | melee | Mythic Blow | Antler Sweep |
| Kirin (Mythic) | ranged | Hurled Boulder | Thunderstone Hurl |
| Kirin (Mythic) | spell | Old Word | Omen of Fortune |
| Ammit (Mythic) | melee | Mythic Blow | Crocodile Jaws |
| Ammit (Mythic) | ranged | Hurled Boulder | Flung Claw-Stone |
| Ammit (Mythic) | spell | Old Word | Weighing of Hearts |
| Jackalope (Mythic) | melee | Mythic Blow | Antler Hop |
| Jackalope (Mythic) | ranged | Hurled Boulder | Kicked Rock |
| Griffon (Mythic) | melee | Mythic Blow | Hooked Beak |
| Griffon (Mythic) | ranged | Hurled Boulder | Dropped Stone |
| Behemoth (Mythic) | melee | Mythic Blow | Titan Stomp |
| Behemoth (Mythic) | ranged | Hurled Boulder | Uprooted Boulder |
| Behemoth (Mythic) | spell | Old Word | Earthshaker Bellow |
| Gravitas (Mythic) | melee | Mythic Blow | Crushing Pull |
| Gravitas (Mythic) | ranged | Hurled Boulder | Orbiting Debris |
| Gravitas (Mythic) | spell | Old Word | Law of Descent |
| Gloomspawn (un-hosted) (Ooze) | melee | Engulf | Formless Grasp |
| Gloomspawn (symbiosis) (Ooze) | melee | Engulf | Shared Embrace |
| Gloomspawn (devour) (Ooze) | melee | Engulf | Gorging Maw |
| Gloomspawn (passenger) (Ooze) | melee | Engulf | Creeping Cling |
| Bilez (Ooze) | melee | Engulf | Slime Smother |
| Pyre Sludge (Ooze) | melee | Engulf | Coal-Hot Surge |
| Spell Eater (Ooze) | melee | Engulf | Mana-Sapping Gulp |
| Tiger (Predator) | melee | Rending Bite | Throat Bite |
| Tiger (Predator) | ranged | Pouncing Leap | Silent Leap |
| Bear (Predator) | melee | Rending Bite | Crushing Maw |
| Bear (Predator) | ranged | Pouncing Leap | Rearing Lunge |
| Wolf (Predator) | melee | Rending Bite | Hamstring Snap |
| Wolf (Predator) | ranged | Pouncing Leap | Pack Rush |
| Boar (Predator) | melee | Rending Bite | Tusk Rip |
| Boar (Predator) | ranged | Pouncing Leap | Reckless Rush |
| Bird (Predator) | melee | Rending Bite | Sharp Beak |
| Bird (Predator) | ranged | Pouncing Leap | Swooping Peck |
| Hawk (Predator) | melee | Rending Bite | Hooked Talons |
| Hawk (Predator) | ranged | Pouncing Leap | Stooping Dive |
| Panther (Predator) | melee | Rending Bite | Neck Bite |
| Panther (Predator) | ranged | Pouncing Leap | Branch Ambush |
| Crocodile (Predator) | melee | Rending Bite | Vice Jaws |
| Crocodile (Predator) | ranged | Pouncing Leap | Water's Edge Lunge |
| Shark (Predator) | melee | Rending Bite | Serrated Bite |
| Shark (Predator) | ranged | Pouncing Leap | Breaching Strike |
| Eagle (Predator) | melee | Rending Bite | Tearing Beak |
| Eagle (Predator) | ranged | Pouncing Leap | Plunging Talons |
| Spider (Predator) | melee | Rending Bite | Venom Fangs |
| Spider (Predator) | ranged | Pouncing Leap | Web-Line Pounce |
| Nesting Snail (prey) | melee | Goring Charge | Shell Bump |
| Puffer (prey) | melee | Goring Charge | Spiny Bash |
| Swine (Prey) | melee | Goring Charge | Panicked Shove |
| Fowl (Prey) | melee | Goring Charge | Wing Smack |
| Pigeon (Prey) | melee | Goring Charge | Pecking Bump |
| Deer (Prey) | melee | Goring Charge | Antler Butt |
| Rabbit (Prey) | melee | Goring Charge | Frantic Kick |
| Fish (Prey) | melee | Goring Charge | Tail Slap |
| Goat (Prey) | melee | Goring Charge | Headbutt |
| Duck (Prey) | melee | Goring Charge | Bill Jab |
| Red Mold (Rot) | melee | Rotting Grasp | Creeping Red Touch |
| Red Mold (Rot) | ranged | Spore Burst | Crimson Spores |
| Red Mold (Rot) | spell | Bloom of Rot | Infestation |
| Black Mold (Rot) | melee | Rotting Grasp | Blackened Touch |
| Black Mold (Rot) | ranged | Spore Burst | Deadly Spore Cloud |
| Black Mold (Rot) | spell | Bloom of Rot | Creeping Death |
| White Mold (Rot) | melee | Rotting Grasp | Chalky Touch |
| White Mold (Rot) | ranged | Spore Burst | Powder Puff |
| Yellow Mold (Rot) | melee | Rotting Grasp | Itching Touch |
| Yellow Mold (Rot) | ranged | Spore Burst | Wheezing Spores |
| Green Mold (Rot) | melee | Rotting Grasp | Damp Smear |
| Green Mold (Rot) | ranged | Spore Burst | Mildew Puff |
| Violet Mold (Rot) | melee | Rotting Grasp | Glowing Touch |
| Violet Mold (Rot) | ranged | Spore Burst | Dizzying Spores |
| Bone Mold (Rot) | melee | Rotting Grasp | Marrow Rot |
| Bone Mold (Rot) | ranged | Spore Burst | Bone Dust Burst |
| Spore Carpet (Rot) | melee | Rotting Grasp | Engulfing Mat |
| Spore Carpet (Rot) | ranged | Spore Burst | Spore Billow |
| Iron Saber-Tooth (Rust) | melee | Corroding Touch | Rusted Saber Fangs |
| Rust Crow (Rust) | melee | Corroding Touch | Corroding Peck |
| Iron Gnasher (Rust) | melee | Corroding Touch | Rust-Jaw Snap |
| Slag Hound (Rust) | melee | Corroding Touch | Slag Bite |
| Death Song (Siren) | melee | Raking Talon | Reaping Talon |
| Death Song (Siren) | ranged | Feather Dart | Barbed Plume |
| Death Song (Siren) | spell | Luring Song | Dirge of the Shore |
| Seductress (Siren) | melee | Raking Talon | Manicured Talons |
| Seductress (Siren) | ranged | Feather Dart | Plumed Dart |
| Succubus (Siren) | melee | Raking Talon | Clawed Caress |
| Succubus (Siren) | ranged | Feather Dart | Black Feather Dart |
| Succubus (Siren) | spell | Luring Song | Whisper of Want |
| Soul Shepherd (Siren) | melee | Raking Talon | Shepherd's Talon |
| Soul Shepherd (Siren) | ranged | Feather Dart | Down Feather Dart |
| Soul Shepherd (Siren) | spell | Luring Song | Lullaby of Passing |
| Ghost (Undead) | melee | Grave Claw | Chilling Passage |
| Ghost (Undead) | spell | Grasp of the Dead | Hollow Wail |
| Skeleton (Undead) | melee | Grave Claw | Bony Rake |
| Skeleton (Undead) | spell | Grasp of the Dead | Dark Memory |
| Ghoul (Undead) | melee | Grave Claw | Ravenous Claw |
| Ghoul (Undead) | spell | Grasp of the Dead | Festering Clutch |
| Zombie (Undead) | melee | Grave Claw | Heavy Maul |
| Zombie (Undead) | spell | Grasp of the Dead | Relentless Grip |
| Undead Part (Hand) (Undead) | melee | Grave Claw | Strangling Fingers |
| Undead Part (Hand) (Undead) | spell | Grasp of the Dead | Chokehold from Beyond |
| Undead Part (Foot) (Undead) | melee | Grave Claw | Rotten Heel |
| Undead Part (Foot) (Undead) | spell | Grasp of the Dead | Stamping Dead |
| Undead Part (Jaw) (Undead) | melee | Grave Claw | Chattering Bite |
| Undead Part (Jaw) (Undead) | spell | Grasp of the Dead | Loved One's Whisper |
| Undead Part (Skull) (Undead) | melee | Grave Claw | Skull Butt |
| Undead Part (Skull) (Undead) | spell | Grasp of the Dead | Corpse-Seeking Gaze |
| Undead Part (Arm) (Undead) | melee | Grave Claw | Rusty Weapon Swing |
| Undead Part (Arm) (Undead) | spell | Grasp of the Dead | Raging Clutch |
| Undead Part (Finger) (Undead) | melee | Grave Claw | Wriggling Nail |
| Undead Part (Finger) (Undead) | spell | Grasp of the Dead | Chill in the Wound |
| Undead Part (Leg) (Undead) | melee | Grave Claw | Toe-Claw Kick |
| Undead Part (Leg) (Undead) | spell | Grasp of the Dead | Running Dead |
| Undead Part (Ribcage) (Undead) | melee | Grave Claw | Closing Ribs |
| Undead Part (Ribcage) (Undead) | spell | Grasp of the Dead | Marrow Prison |
| Undead Part (Spine) (Undead) | melee | Grave Claw | Coiling Vertebrae |
| Undead Part (Spine) (Undead) | spell | Grasp of the Dead | Bone Whisper |
| Tristeţe (Arm) (Vampire) | melee | Fangs | Wretched Fangs |
| Tristeţe (Arm) (Vampire) | spell | Mesmerize | Mournful Gaze |
| Tristeţe (Stench) (Vampire) | melee | Fangs | Wretched Fangs |
| Tristeţe (Stench) (Vampire) | spell | Mesmerize | Mournful Gaze |
| Tristeţe (Brain Sacs) (Vampire) | melee | Fangs | Wretched Fangs |
| Tristeţe (Brain Sacs) (Vampire) | spell | Mesmerize | Mournful Gaze |
| Tristeţe (Second Heart) (Vampire) | melee | Fangs | Wretched Fangs |
| Tristeţe (Second Heart) (Vampire) | spell | Mesmerize | Mournful Gaze |
| Tărie (Vampire) | melee | Fangs | Ironjaw Fangs |
| Tărie (Vampire) | spell | Mesmerize | Commanding Stare |
| Avuţie (Vampire) | melee | Fangs | Courtly Fangs |
| Avuţie (Vampire) | spell | Mesmerize | Noble Enthrallment |
| Zeiţă (Vampire) | melee | Fangs | Essence Kiss |
| Zeiţă (Vampire) | spell | Mesmerize | Radiant Adoration |
| Soul Siphon (Vampire) | melee | Fangs | Soul Fangs |
| Soul Siphon (Vampire) | spell | Mesmerize | Hollowing Stare |
| War Engine (Vehicle) | melee | Ramming Prow | Broken Ram |
| War Engine (Vehicle) | ranged | Mounted Gun | Sputtering Turret |
| Tribal Mech (Vehicle) | melee | Ramming Prow | Totem Prow |
| Tribal Mech (Vehicle) | ranged | Mounted Gun | Tribal Cannon |
