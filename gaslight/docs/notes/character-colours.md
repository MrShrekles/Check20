# Character colours at the table

A character's two colours (`theme { a1, a2 }`) can now be chosen on the phone and at the table, and both apps interpret the pair with one function.

## What changed, per file

- `scripts/check20/accent.js` (new, pure): `DEFAULTS`, `PRESETS` (8 named pairs), `normalisePair`, `normaliseHex`, `contrast`, `readableOn` (moves only lightness until 4.5:1 on a surface), `accentVars` (the CSS variables for a pair, including `-text-dark` and `-text-light`), `applyAccentVars`. `THEME_SURFACE` holds the worst surface per theme (`--surface-3` dark, `--surface` light); a test checks it against `styles/tokens.css`.
- `scripts/check20/bridge.js`: exports accent.js on `window.Check20`.
- `scripts/active-sheet.js`: `applyTheme()` now calls `Check20.applyAccentVars` instead of computing rgba inline. The picker gets a Presets row (the Companion had none; the presets are new for both apps). The HSL sliders and reset are unchanged.
- `companion/styles/active-sheet.css`: `--accent-text` and `--accent2-text` use the clamped `-text-dark` / `-text-light` values, chosen by `[data-theme]`; the old 62% mix remains as the fallback. Preset swatch styles. `.ghost-btn` and `.primary-btn` radius use `--radius-touch`.
- `companion/service-worker.js`: accent.js added to PRECACHE, cache `arc20-v51` to `arc20-v52`.
- `gaslight/scripts/theme.js`: `accentPair` is now `normalisePair`; `applyAccent` calls the shared `applyAccentVars` and keeps the `.accented` class.
- `gaslight/scripts/bio.js`: new Colours block in Bio (preset swatches, two colour inputs, Reset). Writes `ch.theme = { a1, a2 }` and calls the normal `onChanged`, so it saves and syncs like any other field. The rail previews while a colour input is dragged and saves when the choice is made.
- `gaslight/scripts/charchip.js`: the chip also gets the pair via `applyAccent`.
- `gaslight/styles/sheet.css`: `.accented` picks `--char-aN-text` per theme; section name and block titles use it (previously a 62% mix); Colours block styles; four `5px` radii to `--radius-sm`, two `11px` pill radii to `--radius-pill`.
- `gaslight/styles/stage.css`: `.charchip.accented` border in the first colour, name in the second (clamped).
- `gaslight/tests/accent.test.mjs`: tests for normalising, presets, contrast clamp (extremes and all presets, both themes), hue kept, variable names, and the surface constants against tokens.css. `css-tokens.test.mjs`: the new runtime variable names are listed.

## Where the accent is used

| Companion | Table (Gaslight) |
| --- | --- |
| Section cards: top rule in a1, border in a2 (mid) | Rail panel: border and 3px top rule in a1 |
| Section and group titles, pill numbers, ref tabs: a2 text (clamped) | Section name in the rail header and block titles: a2 text (clamped) |
| Primary buttons: a1 fill, border and text (clamped) | Open tab ring in a1, tab marker in a2; open subtab ring in a1 |
| Chat roll cards: 3px left border in a1; notes in a2 | Roll cards: not tinted (see uncertain) |
| Dice buttons, focus rings, toggles in a1 or a2 | Active character chip: border a1, name a2 (new) |
| Header and bottom nav accents | Block borders (`.sblock`) mixed from a1 |

Not tied to the pair at the table: the token on the map uses `ch.color`, a separate token colour, and was left alone.

## Style differences left alone

- Companion `.c20-card` radius is a literal 12px; the table's is `--radius-sm`. Which token the shared roll card should use is a decision.
- About 70 more literal 10 to 16px radii in the Companion CSS (cards, popups, inputs) that should be `--radius-touch`.
- Table `.sblock` is padding 9px with `--radius-pointer`; Companion `.section` is padding 10px with `--radius-touch` (the radius is intended).
- Table `0 5px 5px 0` radii (tray rows), `3px` radii and `50%` are not tokens.
- Font: both use `--font-body`; sizes are literal per rule and differ by a pixel or two (11 vs 12, 14 vs 15).
- Companion `.chip` pill is 10px 12px padding at 14px; table chips (`.scond`) are 3px 9px at 11px (touch vs pointer).
- Companion `.chip[aria-pressed]` uses literal red rgba, not tokens.
- Companion picker uses HSL sliders; the table's uses native colour inputs (same pair, same presets, same reset).

## Check by hand

1. Companion, Settings, Character Colours: tap a preset; the whole sheet recolours and the sliders move. Open the same character at the table: the rail wears it.
2. Table, Bio, Colours: tap a preset; the rail, chip and phone (after sync) change. Reload: it persists.
3. Table dark theme: pick a near-black (#0a0a0a) for the second colour. The section name and block titles must stay legible (lifted lighter); the border may stay dark.
4. Table dark theme: pick a near-white for the first colour; the rail border is bright, titles readable.
5. Switch to the light theme (appearance menu): pick near-white as the second colour; titles must turn dark and readable on parchment. Pick near-black; titles stay dark.
6. Press Reset in Bio: the pair returns to teal and gold. Repeat step 3 in the Companion in both themes: pill numbers and section titles stay readable.

## Uncertain

- Only the first of the Companion's accent uses covered by shared CSS variables at the table; roll cards in the table's chat come from every player and are not tinted, since a card does not carry its sender's pair.
- Not verified in a browser (per instructions).
