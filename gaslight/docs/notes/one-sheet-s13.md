# One sheet, stage S13: table mood (2026-11-10)

The Narrator sets a colour scheme for the whole table to fit the scene, and every screen in the room wears it: the table's, every player's table, every Companion. Not run in a browser: see the check list at the end. Tests: `gaslight/tests/s13-mood.test.mjs` (52 checks).

## What it is

- **Seven presets** (Haunted forest, Flame prison, Ice castle, Crypt, Storm at sea, Sunbaked, Blood moon) and **Custom** (two colours: the frame, and the glow and its words).
- **Whole table, or one scene.** The table-wide mood is `state.settings.mood`, saved with the table. A scene may have its own (`scene.mood`, kept through a save and a load by `migrateScene`), which wins while that scene is open; "As the table" clears it. Set in the Map window, under the scene's colour wash.
- **Stored on the room.** The Narrator's table writes the mood it wears to the room document as `mood` with every publish (`sync.js`); a player's table and the Companion wear what the room says. Without a room, the Narrator's table wears it locally.
- **What it tints** (`styles/mood.css`): the frame (the table's top bar and side panel edge; the Companion's top bar and bottom nav) and the backdrop: a veil at the edges of the screen, clear in the middle, never catching a click, off when the system asks for less transparency. A character's own colours on their sheet and the roll cards are not touched.
- **Readable**: words in a mood colour use `--mood-a2-text-dark` / `-text-light`, the same clamp as character colours (`accent.js`), so every preset reads at 4.5:1 in both themes (tested).
- **Players can switch it off** for themselves: the table's Settings ("Wear the table's mood") and the Companion's Settings > Appearance. One switch per device (`arc-mood-off` in localStorage), shared by the table and the Companion on that device.

## Code

- `scripts/check20/mood.js`: `MOODS`, `normaliseMood` (a preset always wears its own colours), `moodName`, `moodOnArrive(scene, current)`, `sameMood`, `moodVars` (accent.js's variables under `--mood-a1`/`--mood-a2`, plus `--mood-veil`), `moodOff`/`setMoodOff`, `applyMoodVars(root, mood)` (variables, `c20-mood` and `data-mood` on `<html>`). On `window.Check20` through the bridge.
- Table: `gaslight/scripts/mood.js` (`tableMood`, `sceneMood`, `currentMood`, `refreshMood`, `takeRoomMood`, `setMood`, `clearSceneMood`, `arriveMood`; moods per scene, ruled 2026-12-16); `mappanel.js` (the Mood block); `scenes.js` (worn on every scene switch); `main.js` (worn after a restore); `sync.js` (published; a player takes the room's); `settings.js` (the switch); `state.js` (`SETTING_DEFAULTS.mood`, `migrateScene`).
- Companion: `wearRoomMood` from the room document listener, the switch in Settings (`#mood-on-toggle`).
- `styles/mood.css`, linked from both pages and precached (cache `arc20-v68`); `css-tokens.test.mjs` now reads it for both apps, with the `--mood-*` variables listed as set at runtime.

## Check by hand

1. Table (Narrator): Map window > Mood: Whole table > Flame prison. The top bar and side panel edge turn ember, the screen's edges glow faintly; the map's middle is clear.
2. Pick "<scene> only" > Ice castle: this scene is icy; switch scene: back to flame; switch back: icy.
3. Custom: drag the two colours: the frame follows as you drag.
4. Join the room on a phone: the Companion's top bar and bottom nav wear the mood, the edges glow; a scene switch at the table changes it within a moment.
5. A player's table in the room wears it too.
6. Settings on the phone > Appearance > untick "Wear the table's mood": it goes; the Gaslight table on the same device follows.
7. Light theme on both: the mood's name in the Map window reads clearly.
8. A character's sheet colours and the roll cards look as before.
9. Reload the table: the table mood and each scene's own are still set.

## Known limits

- The Narrator's own companion page (narrator.html) does not wear the mood.
- The veil sits under windows and the roll tray but over the map's edges; on a small screen its edge can reach a little way in.
