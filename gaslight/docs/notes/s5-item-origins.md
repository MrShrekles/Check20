# S5: item origins shown (2026-11-17)

Every weapon, armor, item and enchanted entry already had an `origin`. It now shows.

Where things are
- `scripts/origin-colors.js` (site, classic script): `originChip(origin)` (nothing for Pure) and `originsIn(items)` (the origins the data has, in the game's order). The chip's one rule is `.origin-chip` in `styles/origin-tokens.css`.
- Gear page (`gear.html`, `scripts/gear.js`): a chip on weapon, armor and item rows, and an Origin button row on each tab (several can be on; none on is everything).
- Enchanted page: a chip on each row and an Origin dropdown beside the search.
- Older pages the search still opens (`weapons.html`, `armor.html`): a chip; weapons also has an Origin filter group.
- Sheet inventory (both apps): `originTag()` in `scripts/check20/sheet/origins.js`, drawn on the row beside the category; the origin rides on the item when it is added (the catalogue entry is copied whole) and in a gift (`transferPayload`, `entryFromPayload`). Companion cache arc20-v90.

Not done
- Forge schemas and QC for `origin` (step 4): the Forge is its own repo (`shek-forge/`), left alone.
- Vehicles have no origin yet (step 5); there is no vehicles data to tag.
- The items whose origin you may still change: Somnolent Sconce (Arcane), Hearth-Beacon (Divine), Elixir of Rebirth (Death), Sending Stones (Nature), Storm Line (Chaos).

Check by hand
- [ ] Gear page, Weapons tab: a Tech chip on a firearm, none on a longsword. Press Tech in the Origin row: only Tech weapons. Press it again: all back. Same on Armor and Items.
- [ ] Enchanted page: chips show; the Origin dropdown narrows the list; it works together with the type tabs and the search.
- [ ] Light theme: the chips read; Divine (pale) has dark text.
- [ ] Sheet, Inventory (table and Companion): add a Tech weapon from the catalogue and its row wears a Tech tag; a plain sword has none. Give it to another player and the tag survives.
