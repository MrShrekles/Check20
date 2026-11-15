# Batch 9: Style pass (2026-11-11)

One spacing scale, one radius scale and one set of status colours for the table (VTT) and the Companion, Playfair on the Companion, and a side-by-side look at the shared sheet. The website half is not done: `styles/main.css` had the user's uncommitted edits (see "Skipped").

## What changed and where

### `styles/tokens.css`
- Radius scale, smallest first: `--radius-xs` 3px (new), `--radius-sm` 5px, `--radius-pointer` 8px, `--radius-md` 10px (new), `--radius-lg` 12px (new), `--radius-touch` 14px, `--radius-pill` 999px, `--radius-round` 50% (new).
- Spacing: `--space-half` 2px (new) below `--space-1` to `--space-6` (4 to 32px).
- Status channels for washes, dark and light: `--danger-rgb`, `--warn-rgb`, `--ok-rgb`, `--info-rgb`, each the same colour as `--danger`, `--warn`, `--ok`, `--info` in that theme. Use: `rgb(var(--danger-rgb) / .12)`.

### Spacing in `gaslight/styles/sheet.css` and `gaslight/styles/sidebar.css`
Every px in `padding`, `margin`, `gap` (and their sides) is now a `--space-*` step. Negative margins are `calc(var(--space-n) * -1)`.

Rounding rule: to the nearest step of 2, 4, 8, 12, 16, 24, 32px; a tie goes to the smaller step, so no panel grows and nothing new overflows the fixed-width sidebar; a non-zero value never becomes 0 (1px goes to 2px).

| Was | Now | Count |
|---|---|---|
| 1, 2, 3px | 2px | 23, 56, 71 |
| 4, 5, 6px | 4px | 86, 73, 118 |
| 7, 8, 9, 10px | 8px | 70, 67, 34, 21 |
| 11, 12, 14px | 12px | 5, 3, 4 |
| 16, 17px | 16px | 2, 1 |
| 22, 25px | 24px | 2, 1 |

No value moved by more than 2px. Left raw on purpose (above the scale, they line a row up with a fixed-width column): `sheet.css` the two `68px` left margins (around lines 2893 and 2976) and one `52px` (around line 3860).

The most visible shift: 6px gaps (118 of them) became 4px and 3px became 2px, so the sheet and sidebar are a touch tighter.

### Radius, all three app stylesheets
Every `border-radius` in `gaslight/styles/*.css`, `companion/styles/{active-sheet,home,create-char,narrator,chat-toast,moderation}.css`, `styles/sheet/*.css` and `styles/mood.css` now names a step. Rounding (ties down): 1 to 4px to `xs` (3px), 5 to 6px to `sm`, 7 to 9px to `pointer`, 10 to 11px to `md`, 12 to 13px to `lg`, 14 to 16px to `touch`, 50% to `round`. 229 corners changed; none moved by more than 2px (1px corners went to 3px). Left raw: corners above 16px, which are shapes, not steps (`stage.css` 17, 18 and 20px bars, `rollcards.css` 20px, `active-sheet.css` 18 and 20px, `narrator.css` 20px).

`companion/styles/analytics.css` is not touched: `analytics.html` does not load `tokens.css`.

### Status colours
- `gaslight/styles/sidebar.css`: the live-player dot was `#7fd17f` written by hand (the same value as `--ok`); now `var(--ok)` and `rgb(var(--ok-rgb) / .18)`.
- Companion `active-sheet.css`: `#ff9060` (the same value as `--warn`) is now `var(--warn)` on the disadvantage card edge.
- Light red washes, the `rgba(255, 68|80|107, ...)` family with alpha .4 or less, are now `rgb(var(--danger-rgb) / alpha)`: 12 in `active-sheet.css`, 2 in `home.css`, 2 in `gaslight/styles/sidebar.css`. On dark the hue moves slightly toward `--danger` (pinker by a few points); on the parchment theme these washes now turn dark red instead of staying pink, which is the point of a token.
- The rest of the Companion's hand-written reds, greens and blues are under "Needs a ruling".

### Companion
- Playfair Display: `active-sheet.html`, `narrator.html`, `home.html`, `create-char.html` and `moderation.html` load it from Google Fonts with a preconnect, the same URL and weights (500, 700) as `gaslight/table.html`. It is a remote file, so it is not in PRECACHE; offline it falls back to Georgia, as before. The service worker skips cross-origin requests.
- `.section-title` uses `--font-head` (sheet-parity.md).
- Cache version `arc20-v72` (CSS changed). `tests/b14b-durations-companion.test.mjs` pinned `arc20-v71` exactly; it now accepts v71 or later, like the other stage tests.

### Tests
`gaslight/tests/css-tokens.test.mjs` now also checks: no raw px spacing (32px or under) in `sheet.css` and `sidebar.css`; the spacing scale's values; the radius scale's names and values; no small raw corner or 50% in any app stylesheet; each status colour has a dark value, a light value and a matching `-rgb` channel; no app stylesheet repeats a status colour's value by hand; the five Companion pages load Playfair. The website check (main.css imports tokens.css, old names are aliases) prints PENDING until main.css imports tokens.css, then becomes a hard check.

## Skipped because of the user's uncommitted changes

- `styles/main.css` (491 lines changed, not by this batch). Task 1 (website loads tokens.css, old names as aliases) and the website side of tasks 4 (radius, status colours) live there.
- The website's `.html` pages: 17 of the 27 that load main.css have uncommitted changes, and so does `components/header.html`. Loading tokens.css from only the clean ten would split the site in two, so none were touched.

## Needs a ruling

1. **The website's `--gold`.** In `main.css` `--gold` is `goldenrod` (#daa520), which tokens.css calls `--gold-mid`; tokens.css's `--gold` is #af8000 (main.css's `--gold-2`). Once the site loads tokens.css, one of them must win the name. Proposal: main.css stops defining `--gold`, and its rules that mean goldenrod switch to `--gold-mid`. Until then the site cannot load tokens.css without its gold changing, or without the shared components on the site getting goldenrod.
2. **The Companion's reds.** Besides `--danger` (#ff7a7a) the Companion writes at least five reds by hand: `rgba(180,30,30,...)` and `rgba(220,70,70,...)` (deep red fills and borders on critical failures, the down state, targeted cards; about 20 places), `#e05555` / `rgba(224,85,85,...)` (party HP bar, minion and enemy badges), solid `#ff4444` (critical failure card edge), `rgba(255,80,80,.5)`. These are visibly darker or more saturated than `--danger`. Which is the danger red: `--danger` as is, or add a deeper `--danger-strong` for fills?
3. **HP bar colours.** `scripts/active-sheet.js` draws the HP bar from `--hp-ok`, `--hp-warn`, `--hp-crit` with Material fallbacks (#4caf50, #ff9800, #f44336), and nothing defines those three names, so the fallbacks always show. Pointing them at `--ok`, `--warn`, `--danger` would make the bar paler. Yes or no?
4. **Advantage green and the blues.** `.c20-card.is-adv` edge `#60e090` versus `--ok` (#7fd17f); the Companion's ally and NPC blues `rgba(80,160,220,...)` and `rgba(127,176,216,...)` versus `--info` (#8fbde0); `narrator.css` `rgba(108,200,122,.15)` and `rgba(100,180,220,.15)`. Close but not the same; fold into the tokens or keep?
5. **The website's radius.** main.css `--border-radius: 10px` matches `--radius-md` exactly, so the alias is `--border-radius: var(--radius-md)` with no change. Its few literals (6px, 4px) would go to `--radius-sm` and `--radius-xs`. Only needs doing, not deciding, once main.css is free.
6. **The website's status colours.** main.css `--red-1: red`, `--red-2: rgb(255,100,100)`, `--red-3: pink`. Proposed aliases: `--red-2: var(--danger)` (close), `--red-1` and `--red-3` need a choice (pure red and pink have no token).

Proposed alias block for main.css's `:root`, once tokens.css is imported first (values that match today, so nothing changes colour): `--dark-1: var(--bg)`, `--dark-2: var(--surface)`, `--dark-3: var(--edge)`, `--theme-1: var(--teal-deep)`, `--theme-2: var(--teal)`, `--theme-3: var(--teal-soft)`, `--gold-1: var(--gold-deep)`, `--gold-2: var(--gold)`, `--gold-3: var(--gold-bright)`, `--warm-3: var(--cream)`, `--text-plain: var(--text)`, `--text-cream: var(--text-soft)`, `--text-gold: var(--gold-bright)`, `--box-shadow: var(--shadow)`, `--border-radius: var(--radius-md)`; `--cream` and `--rust` are already the same value in both files. `--gold` waits on ruling 1. Note that tokens.css sets `color-scheme: dark` on `:root`, which also darkens the site's native scrollbars and form controls.

## Check by hand

Table (VTT), `gaslight/table.html`:
1. Open a character's sheet. Panels, blocks and rows look the same as before but a little tighter: gaps that were 6px are 4px, 3px are 2px. Nothing should overflow, wrap where it did not, or clip.
2. The party roster and journal in the sidebar: same, slightly tighter. Journal indentation per depth level is unchanged (16px).
3. Small corners (chips, badges, tick marks) are 3 or 5px; 1px corners on thin bars are now 3px, barely visible.
4. A connected player's green dot in the roster is the same green.
5. Light theme: nothing turned pink or kept a dark-theme tint.

Companion, `companion/active-sheet.html` (reload twice so `arc20-v72` takes over):
6. Section titles (Play, Features, Bio and the rest) are in Playfair, not Candara. Headings in the sheet view header were already Playfair-styled and now get the real face.
7. Cards and rows: corners look the same (10 and 12px kept; 6px became 5px, 4px became 3px, 7px became 8px).
8. Critical failure, targeted and warning tints are about the same on dark; on the parchment theme they are now a dark red wash instead of pink.
9. The disadvantage edge on a roll card is the same orange.
10. Offline: the Companion still opens; headings fall back to Georgia.

Website: unchanged by this batch (nothing there was edited).
