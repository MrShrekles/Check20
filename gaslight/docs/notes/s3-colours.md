# S3: Colours (R16, R17, R19, R20; batch 9 website half), built 2026-11-21

## What changed

- `styles/tokens.css`: the apps' dark gold `#af8000` is now `--gold-dark`; goldenrod `#daa520` (was `--gold-mid`) is now `--gold`, the same name and colour the website always used. `--gold-mid` is gone. New `--danger-deep` and `--danger-deep-rgb` (dark `#b41e1e`, light `#7a1414`) for the deep red fills. Both themes have every name.
- Every app stylesheet (`gaslight/styles/`, `companion/styles/`, `styles/sheet/`, `styles/chat.css`, `styles/charsheet.css`) and `gaslight/scripts/journal.js`: `var(--gold)` became `var(--gold-dark)`, then `var(--gold-mid)` became `var(--gold)`. Same colours as before.
- Website: all 24 pages that load `main.css` now load `styles/tokens.css` just before it. `main.css` no longer defines `--gold`; its old names are aliases of tokens (same values): `--dark-1..3`, `--theme-1..3`, `--gold-1..3`, `--warm-3`, `--text-plain`, `--text-gold`, `--text-cream`, `--border-radius`, `--box-shadow`. `--red-1` and `--red-2` are `var(--danger)`; `--red-3` (pink) is a danger wash at .35.
- Companion reds: the deep fills `rgba(180,30,30,..)` are `--danger-deep-rgb` washes; the other hand-written reds (220,70,70; 224,85,85; 255,80,80; 180,80,80; 200,80,80; 220,80,80; 224,96,96; 217,112,112; `#e06060`) are `--danger` or its wash. The critical failure card edge `#ff4444` is `var(--danger-deep)`. Advantage edge `#60e090` is `var(--ok)`. Ally, player and NPC blues are `--info-rgb` washes; the loyal green is an `--ok-rgb` wash.
- Left alone on purpose: the HP bar fills `#e05555` (R18), the orange-reds `#e06040` / `224,96,64` / `220,100,60` (warning tints, not reds), `companion/styles/analytics.css` (its page does not load tokens), `downloads/roll20/`.
- Companion cache `arc20-v92`.
- `gaslight/tests/css-tokens.test.mjs`: the website check is now hard: each page loads tokens.css before main.css, main.css keeps the old names as aliases (red ones too), does not define `--gold`, and `--gold-mid` is retired.

## Side effects to know

- The website's muted text used `var(--text-muted, #888)` (fallbacks #666 to #999). tokens.css defines `--text-muted`, so that text is now the apps' warm grey `rgba(220,205,185,.72)`: a little lighter and easier to read.
- tokens.css sets `color-scheme: dark`, so the website's native scrollbars and form controls draw dark.
- Website reds: pure `red` and `rgb(255,100,100)` are now `#ff7a7a`; pink is a soft red wash.

## Check by hand

1. Website, any page (index, spells, gear): gold headings and links are the same goldenrod as before; teal panels, borders and corners unchanged.
2. Website: muted grey text (spell notes, codex hints) is a touch lighter and warmer. Anything that was pure red now reads as the softer danger red.
3. Table (`gaslight/table.html`), dark and light: accents (topbar, sidebar, sheet headings, roll cards) unchanged.
4. Companion (reload twice for `arc20-v92`): condition pills, pressed chips and the condition drawer have the same deep red fill; the critical failure card edge is a deeper red than before; the Advantage edge is the standard green; player and ally badges in the encounter tracker are the standard blue. On the light theme the reds are dark red washes, not pink.

## Website radius and status colours (2026-11-21, after S3)

- Every `border-radius` in the website's own stylesheets (`styles/*.css` except tokens, chat, mood, charsheet) names a step of the radius scale, with the batch 9 rounding (ties down): 2 to 4px to `xs` (3px), 6px to `sm` (5px), 8 and 9px to `pointer`, 10px to `md`, 12px to `lg`, 14px to `touch`, 50% to `round`, 999px to `pill`. 117 corners in 25 files; none moved more than 1px except 6px to 5px and 9px to 8px. Left raw: 18, 20 and 40px (shapes).
- Danger reds: spells' tier-24 colour and counter border, the worldbuilding Clear board hover, the gear price-up tag and the firearm card tint now use `--danger` (and `--danger-deep` for the Clear board border).
- Kept on purpose: the reference page's outcome ladder (seven graded reds to greens, like the HP bar) and the medicine page's greens (a page theme, not a status).
- `css-tokens.test.mjs` checks both for every website stylesheet.

Check by hand: on the website, chips, tags and cards keep their shape (2px corners are now 3px, 6px are 5px: barely visible). Spells at tier 24, the gear price tag and firearm cards on the weapons page are the softer danger red.
