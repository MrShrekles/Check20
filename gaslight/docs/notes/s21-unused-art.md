# S21 unused art on the website (built 2026-12-01)

Step 1 was already done by S12: `tools/shrink-images.py` had a web copy of every big file. Step 2 put one shared style in `styles/main.css` (`.page-art`, `--pixel` for crisp pixel scenes, `--top` to show the upper part of tall art, `.hero-row` and `.hero-lantern` for the front page) and a banner on each page. Step 3: the gear page's items show `no-image-pixel-sword.png` small and faint when an item has no art (`.codex-art--none` in `styles/codex-ui.css`). Weapons, armor and enchanted items show no item art today, so they got none.

Where each went:
- Combat: `reference.html`, under the Combat heading.
- Hospital: the Medicine Generator on `worldbuilding.html` (medicine lives there, not on the reference page).
- Sewer 1: Door and Trap Generator; Street2: Business Generator; Forest: Hex Generator (all `worldbuilding.html`).
- Sewer 2 `tables.html`, War `unions.html`, Power Line `crafting.html`, jetpakker `vehicles.html`, skyline `lore.html`, girl-mage top of `spellcasting.html`, Magic Origins top of its Spellbook tab, con-mage `class.html`, giving-merchant `downtime.html`.
- Constructs and Check20 Dragons 2: over the Construct and Dragon headers on `monster.html` (`GROUP_ART` in `scripts/monsterbook.js`).
- Lantern and Lanternflip: either side of the `index.html` splash, hidden under 700 px.

Check by hand, each page once, desktop and phone width:
- [ ] The banner crops well (tall art shows its subject, not a strip of sky or floor).
- [ ] Pixel scenes are crisp, not blurred.
- [ ] Sticky toolbars on unions, crafting and vehicles still stick under the banner.
- [ ] The front page lanterns sit beside the splash and vanish on a phone.
- [ ] Gear page: an item with no art shows the faint sword.
