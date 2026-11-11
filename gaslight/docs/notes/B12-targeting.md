# B12: Targeting (G3.2)

From an attack or a spell, pick a token on the map. The roll tray shows how far it is in the scene's unit, the range band, and whether the weapon's or spell's written range reaches. Out of range is said, never refused. The roll card names the target.

## How a pick starts and ends

1. An attack or spell row (Inventory, Spells, the quick bar, a character token card's attack, or a monster card's attack) opens the roll tray as before. The tray now has a **Target** row: "None" and a **Pick on map** button.
2. Pick on map hides the tray, sets a crosshair cursor and toasts "Click a token to target it. Escape cancels."
3. The next plain left click on the map is the pick's. A token there that this screen may pick becomes the target and the tray comes back with it. A click on anything else toasts "Click a token you can see" and the pick stays open. Right and middle drag still pan; Shift still measures.
4. **Escape** ends the pick with nothing chosen and the tray comes back as it was. A second Escape closes the tray, as before.
5. In the tray: the target's name, a cross to clear it, and a line such as `35 ft · Short · In range (Short, 50 ft)` (green) or `60 ft · Medium · Out of range (Short, 50 ft)` (warning colour). Pick on map again to change it. The Roll button works either way.
6. On rolling, the message carries `target: <token name>` (the card's existing target mark, the one the Companion's player target already uses) and one tag with the distance, e.g. `60 ft · Medium · out of range`.

The distance is worked out when the tray draws, from where both tokens stand then.

## Where it lives

| What | File |
| --- | --- |
| Range maths, pure: `groundPoint`, `groundPath`, `tokenFeet`, `writtenRange`, `targetReadout`, `targetTag` | `gaslight/scripts/ranges.js` |
| Who may be picked (`targetable`), which token a character aims from (`tokenFor`), the pick itself (`startTargetPick`, `targetClick`, `cancelTargetPick`) | `gaslight/scripts/targeting.js` (new) |
| Target row, measuring, adding `target` and the tag on commit | `gaslight/scripts/rolltray.js` |
| `aimed(ch, opts)`: an attack or spell gets `opts.aim = { range, from }` | `gaslight/scripts/sheethost.js` |
| Monster card attacks aim from their own token | `gaslight/scripts/monstercard.js` |
| The map click goes to the pick first | `gaslight/scripts/tools.js` (one line) |
| `opts.range` on `attackRoll` and `castRollOf` | `scripts/check20/sheet/sections/inventory.js`, `spells.js`; documented in `scripts/check20/sheet/host.js` |
| `rollMessage` carries `target` | `scripts/check20/tray.js` |
| Ruler measures isometric scenes on the ground | `gaslight/scripts/ruler.js` |
| Styles for the row | `gaslight/styles/sheet.css` (tokens only) |
| Tests | `gaslight/tests/b12-targeting.test.mjs` (106 checks); `s5-inventory.test.mjs` taught that `range` is new |

The range maths stays in `gaslight/scripts/` rather than `scripts/check20/`: it needs token positions, and the Companion has no map. The Companion ignores `opts.range` and its cards already show `target`, so no Companion file changed and the service worker was not touched.

## The range maths

- **Distance** (`tokenFeet`): centre to centre in a straight line, in the scene's unit (`scale.per` per cell, 5 ft by default), the same way the ruler measures. Height (`elev`) is added as the other side of a right triangle, as the ruler does.
- **Diagonals**: measured, not counted. D8 (diagonal cost) is an open ruling, so this does what the ruler already does. A diagonal neighbour is 7.07 ft, which rounds to 5 ft (one cell) and is Melee; two diagonals is 14.1 ft, which rounds to 15 ft.
- **Rounding**: the distance is rounded to the cell (`snapFeet`), as the ruler shows it, and that rounded number is the one checked against the range. 52 ft reads 50 ft and is in Short.
- **Large tokens**: half of every cell past the first comes off the centre distance, on each token, before height is added; never below 0. A size 2 token squarely beside a size 1 is exactly 5 ft. Diagonally offset neighbours come out a little over 5 ft and round to 5.
- **Isometric**: a diamond cell is `g` wide and `g/2` high, so measuring straight across the screen made one cell along a row read 2.8 ft. `groundPoint` turns a point back into the square grid the diamonds stand for (`x + 2y`, `2y - x`), and the same fight measures the same on both grids (tested).
- **Written range** (`writtenRange`): a band name ("Short", "short", "Short Range") is that band's far end from the glossary (Melee 5, Reach 10, Short 50, Medium 200, Long 1000). "Melee, Short" takes the furthest. "Touch" is Melee. "30 ft", "60feet" as written. "Self" has nothing to measure to. "Visible", "Known", "Global" set no limit a map can check and are never out of range. Anything else is said to be unreadable; the distance is still shown.
- **Band of the distance**: `bandFor`, as the ruler does: the tightest band that reaches. Past Long there is none.
- **Other units**: bands and written ranges are in feet, so on a scene not measured in ft (as `unitIsFeet` decides) the tray gives the distance only and says why there is no verdict.

## Who may pick what

- The Narrator: any token shown on their screen, including Narrator-only ones.
- A player, or the Narrator in Player view: only tokens drawn for them (`itemShown`: Narrator-only tokens and a hidden Tokens group are out), and when the room is dark (lighting on and rooms drawn) only tokens standing in a lit cell, because the player's fog is all but opaque.
- Locked groups do not stop a pick; a target is not moved.

## Choices the spec did not settle

- The pick lives in the table's tray, not the shared sheet: the shared sections only pass `opts.range`, and a host with a map decides to offer a pick. The Companion offers none.
- With "Ask before rolling" off there is no tray, so there is no pick.
- Which token a character aims from: their selected token if it is theirs, else their first on the map. With none on the map the target is still named, and the tray says there is no distance.
- A monster's melee attack slot with no range written is treated as Melee; its ranged and spell slots use their written range or say none is written.
- A target may be the aimer's own token (a spell on yourself); it reads 0 ft.
- The tray shows the result only after the click; there is no live line to the hovered token while picking.
- The ruler on isometric scenes was measuring screen distance; it now measures on the ground too, so the ruler and the tray agree. This changes what the ruler reads on iso scenes (one cell along a row now reads 5 ft, not about 3).

## Check by hand

1. Square scene, 5 ft cells. A character token and an Orc 7 cells away in a row. Open the character's sheet, Inventory, attack with a Short weapon. Pick on map, click the Orc: "Orc", `35 ft · Short · In range (Short, 50 ft)` in green. Roll: the card shows the target mark with Orc and a `35 ft · Short` tag.
2. Move the Orc to 12 cells away and attack again: `60 ft · Medium · Out of range (Short, 50 ft)` in the warning colour; Roll still works and the tag says out of range.
3. Pick on map, then Escape: the tray comes back with no target. Escape again closes it. The sheet window stays open and the map selection is unchanged.
4. Pick on map, click empty floor: a toast asks for a token, the pick stays open; then click a token.
5. Cast a spell with range Self: the line says "The range is Self". A spell with range Visible: "Visible: no set limit".
6. Isometric scene: the same two tokens one cell apart along a row read 5 ft in the tray and on the ruler. A diagonal neighbour reads 5 ft.
7. Set the scene scale to 10 ft a cell: a target 3 cells away reads 30 ft. Set the unit to mi: the tray shows `30 mi` and says the range is written in ft.
8. A flying target 30 ft up and 4 cells away reads 35 ft (the hypotenuse of 20 and 30, rounded to the cell).
9. As a player in a room: a Narrator-only token cannot be picked (the click says to click a token you can see). With lighting on, a token in an unlit room cannot be picked; one in the lit area can. The Narrator can pick both.
10. Monster card (Narrator): a melee attack, pick a player token next to it: `5 ft · Melee · In range (Melee, 5 ft)`.
11. Turn "Ask before rolling" off: attacks roll straight away, with no target, as before.

## Follow-ups 2026-11-11

The live readout while picking is done (the "no live line" choice above no longer holds).

- While a pick is open, the hover plate on the token under the pointer leads with "◎" and the line the tray would show if it were clicked: `35 ft · Short · In range (Short, 50 ft)`. Only on a token this screen may pick (`targetable`, the same rule as the click); nothing on a lamp, a Narrator-only token in Player view, or an unlit one in the dark.
- No new maths: the tray hands the pick a readout (`startTargetPick(done, cancel, readout)`), which measures with the same `tokenFeet` and `targetReadout` the tray uses after the click; `readoutLine` in `ranges.js` joins head and note once for both. `pickReadout(it)` in `targeting.js`; drawn by `hoverLines` in `render.js`.
- Tests: `gaslight/tests/followups-2026-11-11.test.mjs`.

Check by hand:

1. Attack with a Short weapon, Pick on map, then move the pointer over the Orc 7 cells away without clicking: the plate reads "◎ 35 ft · Short · In range (Short, 50 ft)". Over a token 12 cells away: "60 ft · Medium · Out of range ...". Click: the tray says the same.
2. Press Escape: hovering the Orc shows its plain plate again, with no ◎ line.
