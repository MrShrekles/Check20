# Chat style: one soft, readable chat for the table and the Companion

2026-11-12. The user: the Companion's chat is softer and easier to read; the table's is too high contrast; keep the table's compact look; make it dyslexia friendly.

## Before

The messages and roll cards were already one markup (`scripts/check20/cards.js`, the `c20-*` classes). Each app dressed it its own way.

| | Gaslight table (`sidebar.css`, `rollcards.css`) | Companion (`active-sheet.css`) |
|---|---|---|
| Behind the log | `--glass`, near black (#0a0a0a at .93) | `--surface` #1e1e1e |
| Plain message | No background; teal wash only on hover, 2px left rule on hover | Soft bubble: teal at 6% over the page, no border, `--radius-md` |
| Roll card | `--bg` #0a0a0a, 1px `--teal` border, 3px left edge, `--radius-sm` | `--surface-3` #323232, 1px `--line` hairline, 3px left in the character colour, `--radius-lg` |
| Body text | `--text` #fffaf0 on #0a0a0a: 19:1 | `--text` #fffaf0 on a #1f2121 bubble: about 16:1 |
| Font | `--font-body` (Candara stack), 13px, letter-press text shadow | `--font-body`, 14px, no shadow |
| Line height | Browser normal (about 1.2); card prose 1.5 | 1.4 on text, 1.55 on card prose |
| Speaker | 11px CAPITALS, letter spaced 1px, `--gold-bright` #ffd700 | 10px CAPITALS badge above the bubble, accent teal |
| Time | 9px mono in `--edge` #3a3a3a (about 1.6:1, effectively unreadable) | 10px in `--text-muted` |
| Card title | 12px `--text-soft` | 11px CAPITALS, muted |
| Spacing | Log gap 8px; row padding 2 to 8px; card padding 6 by 9px | Log gap 8px; bubble padding 8 by 12px; card padding 12 by 14px |
| System lines | Italic, cream | Italic, muted, centred |
| Narrator | Text in italics | Accent wash and left rule (`.nar-msg--*`) |

So the table was the starker one: white on near black at 19:1, a gold-bright capitals name, bright teal card borders. The Companion was softer: grey grounds, hairlines, bubbles, but looser spacing.

## What changed

- **`styles/chat.css`**, new, the one chat stylesheet. Loaded last by `gaslight/table.html`, `companion/active-sheet.html` and `companion/narrator.html`, so it sits over each app's older chat rules. It is scoped to the three logs (`.chatlog`, `.chat-log`, `.nar-chat-log`), so a `c20-card` shown anywhere else is untouched.
- **`styles/tokens.css`**: `--chat-bubble`, `--chat-bubble-hover`, `--chat-card`, `--chat-note`, `--chat-rule`, `--chat-rule-strong`, `--chat-text`, `--chat-text-soft`, `--chat-who`, `--chat-nar`, `--chat-time`, each in both themes, and `--font-read`.
- **Look**: plain messages are soft bubbles in both apps (the Companion's idea); cards share one soft frame (`--chat-card`, a teal hairline, an 8px corner) with the coloured left edge kept for the kind (crit, critical failure, advantage, disadvantage, note, table, recovery). Density is the table's: log gap 4px, bubble padding 4 by 8px, card padding 4 by 8px.
- **Readable**: Atkinson Hyperlegible, falling back to Verdana, Tahoma, sans-serif; line height 1.5; letter spacing .015em; word spacing .06em; left aligned; no italics (system lines, Narrator lines, removed lines); no capitals for names or card titles (only the short stat labels inside a card stay small capitals); no text shadow; off-white on a soft dark, never white on black.
- **Sizes** never went down: messages 14px in both (the table was 13), names 12.5px (10 to 11), times 11px (9 to 10), card titles 13px (11 to 12), card prose 13px (11.5 to 13).
- The Narrator's own plain lines in the table get a warm left edge instead of italics.
- **No switch.** Neither app has a per-device chat or font setting to hang a "Readable font" switch on (only theme and text size), so the readable style is simply the default, and the only one.
- **Companion cache** `arc20-v74` to `arc20-v75`; `../styles/chat.css` is in PRECACHE. The font is remote and is not precached; offline the chat falls back to Verdana.
- **Tests**: `gaslight/tests/chat-style.test.mjs` (new) checks that the three pages load the font and load `chat.css` last, the service worker precaches it, the log rule sets the font, 1.5 line height and spacing, nothing in `chat.css` is italic, capitals, justified or a raw colour, and every chat word colour passes AA on every chat ground in both themes. `css-tokens.test.mjs` now counts `styles/chat.css` as shared by both apps.

Behaviour and markup are unchanged: no script was edited.

## Contrast (WCAG ratio, from `node tests/chat-style.test.mjs --ratios`)

| Theme | Words | bubble | bubble hover | card | card prose | surface | surface-2 | bg |
|---|---|---|---|---|---|---|---|---|
| dark | `--chat-text` #e4dccd | 11.96 | 10.74 | 11.40 | 12.24 | 12.24 | 10.82 | 14.54 |
| dark | `--chat-text-soft` #b5ab98 | 7.17 | 6.44 | 6.83 | 7.34 | 7.34 | 6.49 | 8.71 |
| dark | `--chat-who` #dcc07a | 9.20 | 8.26 | 8.77 | 9.42 | 9.42 | 8.33 | 11.19 |
| dark | `--chat-nar` #d9b382 | 8.32 | 7.47 | 7.93 | 8.51 | 8.51 | 7.53 | 10.11 |
| dark | `--chat-time` #9c9384 | 5.37 | 4.82 | 5.12 | 5.49 | 5.49 | 4.86 | 6.52 |
| light | `--chat-text` #2e271b | 11.45 | 10.52 | 13.00 | 12.12 | 11.13 | 12.87 | 12.55 |
| light | `--chat-text-soft` #54493a | 6.81 | 6.26 | 7.73 | 7.21 | 6.62 | 7.66 | 7.46 |
| light | `--chat-who` #6b4f08 | 5.93 | 5.45 | 6.73 | 6.27 | 5.76 | 6.67 | 6.50 |
| light | `--chat-nar` #6b5a3c | 5.17 | 4.74 | 5.86 | 5.47 | 5.02 | 5.81 | 5.66 |
| light | `--chat-time` #62584a | 5.40 | 4.96 | 6.13 | 5.72 | 5.25 | 6.07 | 5.92 |

All pass AA for body text (4.5:1). The table's old body text was 19:1 on near black; it is now about 12:1 on the bubble, which is the softening asked for.

## Not done

- The inside of a roll card (the dice tray, the big totals, stat labels, chips, polls, turn and round markers) keeps each app's own skin. The Companion's 54px single total is still big; it is the phone's thumb-sized read. Unifying those is a bigger pass on `rollcards.css` and the Companion's card block.
- The Companion's chat toast (`chat-toast.css`) and the chat input boxes keep their fonts.
- The Companion's Narrator washes (`.nar-msg--text`, `.nar-msg--roll`, written with `!important`) are left as they were.

## Check by hand

Put the table (`gaslight/table.html`, Chat tab) and the Companion (`companion/active-sheet.html`, Chat) side by side in the same room, then:

1. Dark theme: plain messages in both are soft grey-teal bubbles with off-white words, a 4px gap between them, no borders. Hovering a table message lifts the bubble slightly.
2. The font in both logs is Atkinson Hyperlegible (round, open letters, wide apart; compare with the Candara of the rest of the page). With the network off, the Companion falls back to Verdana and still lays out.
3. Names read in normal case, soft gold; times are readable now in the table (they were nearly invisible).
4. Roll a check, an attack with damage, a spell with words, a damage table and a recovery in each app: every card has the same soft frame and an 8px corner; the left edge is gold on a crit, red on a critical failure, green for advantage, orange for disadvantage.
5. A Narrator line in the table has a warm left edge, not italics. A system line (arrival) in both is plain, left aligned, softer colour.
6. Switch both to the light theme and repeat 1 to 5: parchment bubbles, dark brown words, nothing pale on pale.
7. Text size at the largest step: the bubbles grow with it and nothing overlaps; the table's delete (x) still appears top right on hover for the Narrator.
8. Reactions in the table (the + and the chips) and in the Companion still sit under their message and work.
9. The Companion's Narrator page (`companion/narrator.html`) chat shows the same look.
