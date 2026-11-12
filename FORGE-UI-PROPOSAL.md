# Shek-Forge UI Overhaul: Proposal

A plan for a full Forge UI overhaul, built mainly so it works well on a phone,
with as many dropdowns and suggestion lists as the data allows. Written
2026-10-14, after the FORGE-ROADMAP work shipped (Electron app, phone access by
QR code). It follows the same structure as `FORGE-ROADMAP.md`: **findings →
decisions → reference → tasks**. Tasks are small enough for a cheaper model;
**[STRONG]** marks the ones that need a stronger one.

---

## 0. The short version

Every entry becomes a **sheet**: a page that reads like the rulebook. The name is
a heading, prose is plain text you tap into and type, and every field with a
fixed set of answers is a **chip** you tap to pick from a list. A single
data-driven engine draws every file type from a small schema file, replacing 20
hand-built forms. Generator tables (business, worldbuilding, medicine, quest,
enchantment parts; about 3,000 one-line entries) become **plain text: one entry
per line**. Raw JSON stays as the escape hatch.

```
 PHONE: spells.json, entry 12             PICKER (tap "Short")
┌──────────────────────────────────┐    ┌──────────────────────────────────┐
│ ←  Spells               ‹ 12/90 › │    │ Range                         ✕  │
├──────────────────────────────────┤    │ ┌──────────────────────────────┐ │
│ Firebolt                         │    │ │ search or type…              │ │
│ (Elemental) (Manifest) (Material)│    │ └──────────────────────────────┘ │
│                                  │    │ VOCABULARY                       │
│ WHISPER · 1 MN               ⋯   │    │  Self  Melee  Reach  [Short ✓]   │
│ (Short) (Creature) (Instant)     │    │  Medium  Long                    │
│ Hurl a mote of flame at a target │    │ ALSO USED IN THIS FILE           │
│ within range. It takes [[1d6]]   │    │  Touch ×12   Known ×4            │
│ Fire damage.                     │    │ RECENT                           │
│                                  │    │  Short   Reach                   │
│ SURGE · 3 MN                 ⋯   │    │ ──────────────────────────────── │
│ (Short) (Area) (10ft cone) (+…)  │    │  Clear value                     │
│ The mote bursts…                 │    └──────────────────────────────────┘
│ + Add intent                     │
├──────────────────────────────────┤     LINES: business.json · secrets (130)
│ ● Saved 14:02        ↶    ⋯    ＋ │    ┌──────────────────────────────────┐
└──────────────────────────────────┘    │ Owes money to the Iron Ledger    │
 (chip) = tap to pick   (+…) = add an   │ Fences stolen relics             │
 optional field (damage, type, area)    │ Is secretly a Union informant    │
                                        │ …one entry per line…             │
                                        └──────────────────────────────────┘
```

The look is plain and quiet:
- one readable typeface;
- four text sizes;
- neutral surfaces with a single gold accent;
- real light and dark themes;
- a consistent icon set;
- no boxes around text until you edit it.

§3b has the full design system. Desktop gets the same sheet in a centred
reading column. Two desktop extras
stay: suggestion fields also accept direct typing with native autocomplete, and
Table mode stays for bulk edits.

---

## 1. Findings

### 1.1 Where "closer to raw text" is right, and where it isn't

You suggested raw text might beat the current inputs. The data says you're
half right:

- **Prose is most of the content.** The bulk of the data is free text:
  descriptions, effects, lore, and steps (e.g. `species.description.*`
  averages 300 to 735 characters, `class-new` steps 140). Today each one sits
  in a small 11px monospace box with a label above it. It should look and feel
  like writing.
- **Generator tables are literally lists of lines.** `worldbuilding.json` (2,137
  entries), `business.json` (541), `medicine.json` (166), `enchantedgen.json`
  (128) and `quest.json` (89) are all `{ group, value }` fragments. A textarea
  with one entry per line beats any form for these, on any device.
- **Typing structured values is where the data went wrong.** Every place a value
  was free-typed has drifted. Examples from `spells.json` alone:

  | Field | Variants in the data |
  | --- | --- |
  | `effects[].range` | `Short` ×72, `short` ×40, `medium` ×11, `Medium` ×9, `melee` ×10 |
  | `effects[].duration` | `Instant ` (trailing space) ×37, `Instant` ×35, `1  minute` (double space) ×17, `1 minute` ×12 |
  | `effects[].target` | `Creature` ×45, `area` ×32, `Area` ×20, `One Creature` ×12, `creature` ×11, `one target` ×10 |

  More examples: `weapons.properties` has `1 Hand, light` ×24, `1 Hand, Light`
  ×10 and `1 hand, light` ×7, and `monsterbook.rarity` has one `Common` among
  the lowercase values. A "Key: value" text format would make every field
  free-typed, including on a phone keyboard, so the drift would get worse.

So the proposal is text where the content is text and taps where the content is
a choice. §2 D1 covers the full reasoning.

### 1.2 Almost half the fields could be a dropdown today

I inventoried every field path in every data file (type, distinct values, length):

| Proposed widget | Field paths | Rule used |
| --- | --- | --- |
| **pick / multi** (chip + list) | 176 | ≤30 distinct values, and each value used about twice or more on average |
| **suggest** (type or pick) | 20 | ≤120 distinct values, repeated |
| prose | 47 | average >70 chars, or contains line breaks |
| number / toggle | 46 | |
| plain text (names etc.) | 100 | mostly unique |

Today only 7 editors use `<datalist>`, and many lists are still hardcoded. For
example, `editor-spell.js:8-17` (`SD`) hardcodes manners, transmissions,
intents, durations and damage types, which Phase 1 of the roadmap missed.

### 1.3 Nine fields are comma-separated lists stored as one string

`weapons.check` (`Agility, Strength` ×51), `weapons.properties`,
`enchanted.check`, `monsterbook.environment` (`Prime, Eclipse`), and
`species.region` / `language` / `diet`, `gods.location` / `lineage`. These need
a multi-select chip widget that writes back the same `, `-joined string. The
site's scripts parse these strings, so **the storage format must not change**.

### 1.4 The current editors can't be "restyled" for mobile

- There are 20 editors and 22 `editor-*.js` files, each building its own HTML by
  hand with inline `onclick=`/`onchange=` strings (`editor-monster.js` alone has
  131). There's no shared field component, so any visual change has to be made
  20 times.
- The phone layer (`mobile.js`, F5.3) already handles the basics: one pane at a
  time, 16px inputs, 44px targets. But it can only stack the desktop forms into
  one long column of label-plus-box pairs, with native `<select>`s.
- Some special logic lives inside those forms and has to be carried over:
  - **monster:** movement steppers, PL / physical / mental budget, weapon
    autofill from `weapons.json`, spell autofill, feature autocomplete from other
    monsters, chat copy, Roll20 export.
  - **spell:** intent → mana cost.
  - **class:** action colours, branch sections.
  - **loot:** pool weights.
  - **curses:** numbered / list / table sections.
  - **hexgen / worldbuilding:** per-section sorting.

### 1.5 Legacy fields

`monsterbook.json` still carries the old flat `feature_name`, `feature_type`,
`feature_range`, `feature_effect`, `feature_duration` and `feature_damage`
fields on every entry, alongside the newer `features[]` list. `species.json` has
the same with `fetAction` / `fetCheck` / … next to `feature_name`. A new UI
must show these without making them look like the main way to edit.

### 1.6 What to keep

- The save pipeline doesn't care how edits happen. Saving diffs
  `state.data` against the baseline (`computeOps`, `tryMerge`), and
  undo/autosave hang off `markUnsaved()`. Any UI that mutates `state.data` and
  calls `markUnsaved()` gets autosave, merge saves, undo, backups and conflict
  handling for free.
- `FORGE_VOCAB` (`public/forge-vocab.js`), the QC analyzers
  (`ALERTS_QC_TYPES`), the preview pane, raw mode, the palette, the dashboard
  and the shell around the editor all stay.

---

## 2. Decisions

### D1. Sheet + Lines, not a text format (answering your raw-text idea)

| Option | For | Against |
| --- | --- | --- |
| **A. Text format** (entry as `Range: Short` lines, parsed back to JSON) | fast to type on desktop; diffable | free-typed values, the cause of §1.1's drift; parse errors on a phone keyboard; prose containing `:` or line breaks needs escaping; every edit re-parses the whole entry |
| **B. Restyle the 20 forms** | no new engine | 20× the work for every change; native selects stay; nothing gets suggestions for free |
| **C. Sheet + Lines (chosen)** | prose looks like text; every choice is one tap; the schema gives every file dropdowns, including files with no custom editor; one place to change the look | an engine to build (Phase S1) and one schema per type (Phase S3) |

Option A's real benefit, speed for bulk text, is delivered by the Lines view
(where entries really are lines) and by the existing Raw JSON mode.

### D2. One engine driven by schema files

`shek-forge/config/schemas/<type>.json` describes each type's fields: kind,
option sources, optional/legacy, and list items (format in §3). The engine
(`public/sheet/`) draws any schema. Type-specific behaviour (mana cost, monster
budget) lives in a small hook object per type rather than in its own form. A
type without a schema gets an **inferred** one from field statistics, so even
`gods.json` and `business.json` get dropdowns.

### D3. Options come from three places, merged in the picker

1. **Vocabulary:** glossary, `vocab.json`, `damage.json`, origins and
   `vocab-extra.json`. This is canonical and listed first.
2. **Used in this file:** values that already exist at this field path, with
   counts. This gives an automatic dropdown for every low-variety field.
3. **Recent:** your last picks for this field, stored on this device.

Free typing is allowed only where the schema says `"open": true`.

### D4. Light, automatic cleanup on the field you touch, never in bulk

When you commit a value in a choice field, the Forge trims it, collapses double
spaces, and snaps the case to a matching option (`short` → `Short`). It does this
**only for the field being edited**, so nothing changes behind your back.
Existing drift is fixed through the Normalize tool (task S5.1), where you see
and approve every change. Case snapping respects a per-field `case` rule,
because some files deliberately store lowercase (`class-new` and `species`
origins are `divine`, `nature`; spell origins are `Elemental`).

### D5. Storage format never changes

Comma strings stay comma strings, `yes`/`no` stays `yes`/`no`, and key order is
preserved. The site keeps working without any change to the site.

### D6. Classic editors stay until each type reaches parity

Each type gets a **Sheet / Classic** switch (in the entry's ⋯ menu,
remembered). The sheet becomes the default for a type once its schema task
lists no missing features. A classic editor is deleted only when you say so
(Phase S6).

### D7. One UI for both screens

There is no separate mobile app. The sheet is a single column up to ~760px wide.
On desktop it's centred, with QC and Preview available alongside.
Desktop-specific extras: suggestion fields are real `<input list>` with native
autocomplete, keyboard shortcuts work in the picker, and Table mode stays for
bulk work.

### D8. A plain, neutral visual system replaces the codex look

You asked for "plain, clean, sleek". The current styling is the opposite:
- 13 font sizes, with 64 rules at 8–9px;
- ALL-CAPS letter-spaced labels;
- monospace in 37 UI rules;
- Cinzel headings;
- 57 `body.type-*` overrides that recolour the whole app per file;
- light mode done with `filter: invert(1)`.

The overhaul gets a token-based design system (§3b). It uses one typeface, four
sizes, neutral surfaces, one accent colour, and real light and dark themes. The
per-type colour shrinks to a small dot. The game's flavour stays in the content
and the preview, not in the editing chrome.

### D9. Out of scope

The Monster Forge page (`monster-forge.html`, which edits `monsterbase` and
`monstermod`), migrating legacy fields, and changing site scripts. These are
listed in §7.

---

## 3. Reference: schema format (`forge-sheet/1`)

This section is the contract. Task S0.2 writes it into
`config/schemas/README.md` and enforces it with a validator.

```jsonc
{
  "$format": "forge-sheet/1",
  "type": "spell",                 // the registerEditor type it applies to
  "view": "sheet",                 // "sheet" | "lines"
  "title": "name",                 // field shown as the heading
  "chips": ["origin", "manner", "transmission"],  // fields shown as the chip row under the title
  "row": { "meta": ["origin", "manner"] },        // entry-list row: name = title field, meta = these
  "hooks": "spell",                // optional key into SHEET_HOOKS (public/sheet/hooks/*.js)
  "newEntry": { "name": "", "type": "spell", "effects": [] },
  "fields": [ /* Field */ ]
}
```

**Field**

| Key | Meaning |
| --- | --- |
| `key` | Property name, relative to the containing object. Dots go into nested objects (`description.physical`). Keys may contain spaces or commas (`"Damage, Armor"`). |
| `label` | Display label. Defaults to the key, humanised. |
| `kind` | `text` · `prose` · `number` · `toggle` · `dice` · `pick` · `multi` · `suggest` · `strings` · `list` · `group` · `custom` · `hidden` |
| `options` | Source or array of sources (below). Used by `pick`, `multi` and `suggest`. |
| `open` | `pick`/`multi`: also allow values outside the options. Defaults to false. |
| `store` | `multi` only: `"csv"` (a single string) or `"array"`. |
| `sep` | `multi` with `csv`. Defaults to `", "`. Reading splits on `/\s*,\s*/`; writing joins with `sep`. |
| `case` | `"asis"` (default) · `"lower"` · `"title"`. Controls how options are shown and stored for this field. |
| `optional` | Hidden while empty and offered in the "+…" row instead. A value is "empty" when it's `""`, `null`, missing, or `[]`. |
| `required` | QC flags it when empty. |
| `legacy` | Shown only when non-empty, inside a collapsed "Legacy fields" section. |
| `showIf` | `{ "type": "lock" }` or `{ "type": ["lock", "trap"] }`. Shown only when sibling fields match. |
| `derive` | `{ "cost": "intentCost" }`: after this field changes, set the sibling `cost` to `SHEET_HOOKS[hooks].derive.intentCost(value, item, entry)`. |
| `item` | `list` only: Field array describing each object in the array. |
| `itemTitle` | `list`: template such as `"{intent} · {cost} MN"`; empty placeholders are dropped. |
| `itemChips` | `list`: item fields shown as the chip row under the item title. |
| `addLabel`, `newItem` | `list`: the add button's text and the new item template. |
| `collapsed` | `list`/`group`: start collapsed (remembered per type and path). |
| `fields` | `group` only: Field array for a nested object. |
| `widget` | `custom` only: name of a widget in `SHEET_HOOKS[hooks].widgets`. |
| `placeholder`, `help` | Hint text. `help` shows on long-press or hover. |

**Option sources**

| Source | Values |
| --- | --- |
| `vocab:checks` `vocab:checkCategories` `vocab:actions` `vocab:ranges` `vocab:sizes` `vocab:properties` `vocab:damageTypes` `vocab:rarities` | the matching `FORGE_VOCAB` list |
| `vocab:conditions` | condition names |
| `vocab:origins` | `ORIGINS_ALL` through `originLabel` |
| `extra:<key>` | a list from `config/vocab-extra.json` |
| `glossary:<type>` | glossary terms of that type |
| `file:values` | distinct values already used at this exact field path in the open file, by frequency |
| `file:<name.json>:<path>` | distinct values at a path in another data file (e.g. `file:weapons.json:name`) |
| `["A", "B"]` | literal list. Use only for structural values (`numbered`/`list`/`table`), never game vocabulary. |

**Safety rule:** keys present in an entry but not described by the schema are
**never hidden**. They render at the bottom under "Other fields" with generic
widgets, so a schema gap can't hide or drop data.

**Lines view** (`"view": "lines"`):

```jsonc
{
  "$format": "forge-sheet/1", "type": "business", "view": "lines",
  "groupBy": ["category"],               // 1–2 keys; each combination is one card
  "lineFields": ["value"],               // fields packed into one line, joined by sep
  "lineFieldsByGroup": { "effect": ["prefix", "text"] },   // optional per-group override
  "sep": " | "
}
```

Entries with keys beyond `groupBy` + `lineFields` aren't flattened. They're
listed under the card as **Structured entries**, which open in the sheet.

---

## 3b. Reference: visual design system

**Principles**
- **Content first.** Chrome recedes: no boxes around text until it's focused,
  no decorative borders, and surfaces are separated by spacing and a subtle
  background step rather than lines.
- **One typeface.** Atkinson Hyperlegible (already bundled) for everything.
  Share Tech Mono only for dice, JSON and raw mode. Cinzel is used only for the
  "Forge" wordmark.
- **Four text sizes**, using sentence case. No ALL-CAPS labels and nothing
  below 12px.
- **Colour has meaning.**
  - Accent = selection and the primary action.
  - Amber = warning.
  - Red = destructive or error.
  - Green = saved.
  - Everything else is neutral.
- **One primary action per view.** Secondary actions go in the ⋯ menu.
- **Calm motion.** 150–200 ms ease-out on pickers, sheets and list changes,
  with none under `prefers-reduced-motion`.
- **Same layout and tokens on every screen size.** Only spacing and the
  bottom-sheet/popover choice change.

**Tokens** (`public/tokens.css`, loaded before every other stylesheet). The
values are a starting point that the S-V1 task finalises with contrast checks.

| Token | Dark (default) | Light |
| --- | --- | --- |
| `--surface-0` (page) | `#121212` | `#fafaf8` |
| `--surface-1` (cards, sheet) | `#1a1a1a` | `#ffffff` |
| `--surface-2` (hover, chips) | `#242424` | `#f0efeb` |
| `--line` (only where needed) | `#2e2e2e` | `#e4e2dc` |
| `--text` | `#ececec` | `#1c1c1a` |
| `--text-2` (secondary) | `#a3a3a3` | `#5c5a54` |
| `--text-3` (placeholder) | `#6b6b6b` | `#9a978f` |
| `--accent` | `#d4a24a` (the current gold, kept as the brand thread) | `#a8761c` |
| `--warn` / `--danger` / `--ok` | `#e0a040` / `#e05a4f` / `#5fb37a` | `#b7791f` / `#c0392b` / `#2f8f55` |

| Scale | Values |
| --- | --- |
| Type | `--fs-sm` 13px (meta, chips) · `--fs-md` 15px (body, inputs; 16px on touch) · `--fs-lg` 18px (section titles) · `--fs-xl` 24px (entry title). Line height 1.5 for prose, 1.3 for UI. Weights 400 and 700 only. |
| Space | 4px grid: `--sp-1` 4 · `--sp-2` 8 · `--sp-3` 12 · `--sp-4` 16 · `--sp-6` 24 · `--sp-8` 32 |
| Radius | `--r-sm` 6px (chips, inputs) · `--r-md` 10px (cards) · `--r-lg` 16px (sheets, dialogs) |
| Elevation | `--shadow-1` for popovers, `--shadow-2` for sheets and dialogs. No shadows on cards. |
| Motion | `--dur` 180ms · `--ease` `cubic-bezier(.2,.8,.2,1)` |
| Layout | Content column max 720px. Touch targets at least 44px. Respect safe-area insets. |

**Components (look)**
- **Chip:** `--surface-2` fill, `--r-sm`, `--fs-sm`, 32px tall (44px hit area on
  touch).
  - Empty chip: dashed `--line` with `--text-3` text.
  - Selected / in picker: accent outline.
  - Value not in the vocabulary: dotted outline.
- **Field label:** `--fs-sm`, `--text-2`, sentence case, above the value. In
  chip rows the chip itself is the label (it shows `Range: Short` in the picker
  title, not on the chip).
- **Prose:** no border, `--fs-md`. On focus it gets an accent underline and a
  faint `--surface-2` background.
- **Icons:** one SVG set ([Lucide](https://lucide.dev), via the
  `lucide-static` npm package, bundled locally). 20px, stroke 1.75, inheriting
  `currentColor`. They replace all emoji and Unicode glyph buttons (↶ ↷ ⚙ ✕ ⧉ ⋯
  ＋ ☠ ⚔ …).
- **Type identity:** an 8px dot of the type's colour beside the file name and the
  entry title. That's the only per-type colour left.
- **Status:** saving and saved status shown as small text with a dot in the
  header, never as a modal. Toasts become a single bottom snackbar.
- **Loading / empty:** skeleton rows while a file loads. Empty states have one
  sentence and one button.

---

## 4. Conventions for whoever runs a task

The rules from `FORGE-ROADMAP.md` §4 still apply:

- Forge code lives in `shek-forge/`, which is **its own git repo**. Commit with
  `git -C shek-forge`.
- Never change `data/*.json`.
- No browser tests or screenshots. Verify with `npm test`, plus
  `node_modules\electron\dist\electron.exe desktop\main.js --smoke` (it opens
  every file and reports JS errors).
- Vanilla JS, matching the surrounding style.
- One task per commit. Tick the box below when done.

Additional rules for this proposal:

- **All edits go through the shell.** Set values with
  `setNestedProperty(state.data[idx], path, value)` followed by `markUnsaved()`
  (or `updateField`). Never reassign `state.data` or save directly; the merge
  saves and undo depend on this.
- **New code goes under `public/sheet/`.** Use event delegation, not inline
  handlers. Escape with `escHtml`/`escAttr`.
- **Pure logic must be testable in Node.** Files that hold logic
  (`normalize.js`, `lines.js`, `sources.js` resolvers) end with
  `if (typeof module !== 'undefined') module.exports = { ... };` and get a test
  in `shek-forge/test/`.
- **Visual rules.** New CSS uses only the §3b tokens: no hex colours, px font
  sizes or one-off shadows. No text below `--fs-sm`, no `text-transform:
  uppercase`, and no monospace outside dice, JSON and raw fields. Icons come
  from the `icon(name)` helper (task S-V2), never emoji.
- **Bash tooling pitfall:** backslashes in heredocs and `node -e` get mangled.
  Write files that contain `\` with the Write/Edit tools.

---

## 5. Task index

**Phase S0: Groundwork**
- [ ] S0.1 Field statistics library + endpoint
- [ ] S0.2 [STRONG] Schema format: README, validator, coverage report
- [ ] S0.3 Draft-schema generator
- [ ] S0.4 Move the remaining hardcoded vocab lists into `vocab-extra.json`

**Phase S-V: Visual system** (before S1, so the engine is built on it)
- [ ] S-V1 [STRONG] Design tokens, light/dark themes, theme setting
- [ ] S-V2 Local SVG icon set + `icon()` helper; replace glyph buttons
- [ ] S-V3 Restyle the shell on tokens (titlebar, sidebar, lists, status bar)
- [ ] S-V4 Restyle dialogs, settings, palette, toasts → snackbar
- [ ] S-V5 Shared field classes onto tokens (classic editors look cleaner for free)
- [ ] S-V6 Per-type colour → a dot; delete the `body.type-*` themes
- [ ] S-V7 Skeleton loading + empty states
- [ ] S-V8 Motion pass

**Phase S1: Sheet engine**
- [ ] S1.1 [STRONG] Sheet core: render, bind, lists, hooks, editor adapter, Sheet/Classic switch
- [ ] S1.2 [STRONG] Picker (bottom sheet / popover) + option-source resolver
- [ ] S1.3 Basic widgets: text, prose, number, toggle, dice
- [ ] S1.4 Choice widgets: pick, multi, suggest
- [ ] S1.5 Normalize-on-commit
- [ ] S1.6 Inline QC placement
- [ ] S1.7 Entry header: sticky title, ‹ › navigation, ⋯ menu
- [ ] S1.8 Inferred sheet for types without a schema

**Phase S2: Lines view**
- [ ] S2.1 [STRONG] Lines diff core (pure, tested)
- [ ] S2.2 Lines view UI
- [ ] S2.3 Line schemas: business, worldbuilding, medicine, quest, enchantedgen

**Phase S3: Schemas per type** (each switches that type to the sheet)
- [ ] S3.1 Spells
- [ ] S3.2 Weapons + armor
- [ ] S3.3 Items
- [ ] S3.4 Glossary + conditions
- [ ] S3.5 Enchanted items
- [ ] S3.6 Progression, unions, vehicles
- [ ] S3.7 Gods
- [ ] S3.8 Traps + surges
- [ ] S3.9 Curses
- [ ] S3.10 Species
- [ ] S3.11 [STRONG] Classes (`class-new.json`)
- [ ] S3.12 [STRONG] Bestiary (`monsterbook.json`, `monstertype.json`)
- [ ] S3.13 Loot + hexgen (custom widgets)

**Phase S4: Phone shell**
- [ ] S4.1 Entry list as cards; sticky search; scrolling group chips; floating ＋
- [ ] S4.2 Swipe between entries
- [ ] S4.3 Keyboard-aware chrome + Insert bar above the keyboard
- [ ] S4.4 Edit | Preview tabs on phone
- [ ] S4.5 "Continue editing" on the dashboard

**Phase S5: Cleanup assist**
- [ ] S5.1 Normalize tool finds case/whitespace variants using the schemas
- [ ] S5.2 Legacy-fields report

**Phase S6: Retire classic editors** (only on your say-so, per type)
- [ ] S6.1 Remove a classic editor (template task)

Order: S-V1 and S-V2 come first. The rest of S-V can run alongside S0. Then run S0 and S1. S2 can run in parallel with S3. Within S3, do S3.1
first, because it proves the engine on a mid-sized type with one hook. S4 can
start any time after S1.7.

---

## 6. Task specs

### Phase S0: Groundwork

#### S0.1 Field statistics library + endpoint
- **Files:** new `lib/fieldstats.js`, `server.js`, new `test/fieldstats.test.js`
- **Do:**
  1. `fieldStats(entries)` walks every entry. Array elements use `[]` in the path
     (`effects[].range`), objects use `.`. It returns
     `{ [path]: { count, types: { string, number, boolean, null }, values: [[value, n], ...], distinct, avgLen, maxLen, multiline, csvShare } }`.
     `values` holds at most 200 entries, most frequent first. `csvShare` is
     the share of string values containing `", "`.
  2. `GET /api/fieldstats/:filename` uses `safeName` and the F3.1 file cache if
     there is one, and caches per file version.
  3. The test uses inline fixtures plus one real file (`spells.json`, read-only):
     assert that `effects[].range` exists and that `Short` has a count above 50.
- **Done when:** tests pass.

#### S0.2 [STRONG] Schema format, validator, coverage
- **Files:** new `config/schemas/README.md`, new `lib/schema.js`, new `test/schemas.test.js`
- **Do:**
  1. Copy §3 into the README.
  2. `validateSchema(obj)` returns a list of errors for: unknown keys or kinds;
     `options` on a kind that doesn't take them; a `list` without `item`;
     `custom` without `widget`; unknown source prefixes; `showIf` pointing at a
     key that isn't a sibling.
  3. `schemaCoverage(schema, entries)` returns:
     - `uncovered`: data paths not described (from `fieldStats`);
     - `absent`: schema keys never present in the data.
  4. The test loads every `config/schemas/*.json` (not `_drafts/`), runs the
     validator (it must have no errors), finds the registry files of that type,
     and prints any `uncovered` paths as a warning (not a failure).
- **Done when:** a hand-written minimal spell schema validates in the test.

#### S0.3 Draft-schema generator
- **Depends:** S0.1, S0.2
- **Files:** new `scripts/draft-schema.js`, `package.json` (`"schema:draft"`)
- **Do:** `npm run schema:draft -- spells.json` writes
  `config/schemas/_drafts/<type>.json`. Rules, applied per path in this order:
  - arrays of objects → `list`, with items drafted recursively;
  - arrays of strings → `strings`;
  - number-only → `number`; boolean-only → `toggle`;
  - matches `/^\d+d\d+/` for over 60% of values → `dice`;
  - `multiline` or `avgLen > 70` → `prose`;
  - `csvShare > 0.3` → `multi` with `store: "csv"`, `open: true` and
    `options: ["file:values"]`;
  - `distinct ≤ 30 && count ≥ 2 × distinct` → `pick`, `open: true`, with
    `options` set to `["file:values"]`. Also add the matching `vocab:` source
    when the path's last key is one of: `range`, `rarity`, `size`,
    `damageType` / `damage_type` / `fetDamagetype`, `check` / `fetCheck`,
    `condition` / `fetCondition`, `origin`, `action` / `type` / `fetAction` /
    `feature_type` / `actionType`;
  - `distinct ≤ 120 && count ≥ 1.5 × distinct` → `suggest` with
    `["file:values"]`;
  - otherwise → `text`.

  Fields present in fewer than half the entries get `optional: true`. Set
  `case: "lower"` when over 90% of the string values are lowercase. The output
  must pass `validateSchema`.
- **Done when:** drafts generate for every registry file without errors. Don't
  commit the drafts (gitignore `config/schemas/_drafts/`).

#### S0.4 Remaining hardcoded vocab → `vocab-extra.json`
- **Files:** `config/vocab-extra.json`, `public/editor-spell.js`, `public/editor-gear.js`, `public/editor-curses.js`, `public/editor-unions.js`, `public/editor-glossary.js`
- **Do:**
  - Add `spellManners`, `spellTransmissions`, `spellIntents`, `spellTargets`
    and `spellDurations` to `vocab-extra.json`, copying the values from
    `SD` in `editor-spell.js:8-17`, with spellings unchanged.
  - Add `spellIntentCosts` as an object (copied from `INTENT_COSTS_S`).
  - Add `glossaryCategoryHints` (from `editor-glossary.js:8`) as an object
    keyed by type.
  - Replace `SD.damageTypes` and `SD.ranges` with `FORGE_VOCAB.damageTypes()` /
    `FORGE_VOCAB.ranges()`, and point the others at `FORGE_VOCAB.extra(...)`.
  - Do the same for any game-vocabulary lists in `GD` (`editor-gear.js` ~138)
    and the curse / union domain lists. Structural lists (`numbered`/`list`/`table`)
    can stay.
  - Extend `FORGE_VOCAB` with `extraMap(key)` for object values.
- **Done when:** the spell editor behaves the same, and `grep "'Whisper'"
  public/*.js` finds nothing.

### Phase S-V: Visual system

#### S-V1 [STRONG] Design tokens and themes
- **Files:** new `public/tokens.css`, `public/index.html`, `public/monster-forge.html`, `public/preview.html` (tokens only, not site styles), `public/settings.js`
- **Do:**
  1. Write `tokens.css` with every token in §3b. Dark values go under `:root`.
     Light values go under `@media (prefers-color-scheme: light) { :root:not([data-theme="dark"]) { … } }`
     and again under `:root[data-theme="light"]`.
  2. Check that text and accent pass WCAG AA contrast on their surfaces in
     both themes. Adjust the starting values if not, and note any changes in the
     file's header comment.
  3. Map the old variables onto the tokens at the top of `styles.css`
     (`--bg-panel: var(--surface-1)`, `--text-primary: var(--text)`,
     `--text-label: var(--text-2)`, `--accent: var(--accent)`, …), so existing
     CSS follows the theme immediately.
  4. Settings: replace **Invert** with **Theme: System / Light / Dark**, which
     sets `data-theme` on `<html>` and persists in `forge_settings`. Keep the
     Print/B&W toggle. Remove the `forge-invert` CSS.
  5. Electron: set `nativeTheme.themeSource` to follow the setting (via
     preload IPC), so the title bar matches.
- **Done when:** switching the theme recolours the app with no filter tricks,
  and the smoke test passes.

#### S-V2 Icon set
- **Files:** `package.json` (`lucide-static`), `server.js` (serve `node_modules/lucide-static/icons` at `/icons/lucide`), new `public/icons.js`, `public/index.html`, `public/app.js` (`TYPE_CONFIG`), `public/mobile.js`
- **Do:**
  1. `icon(name, { size = 20, label } = {})` returns an inline SVG string from
     a preloaded sprite. At startup, fetch only the icons the app uses (a list
     in `icons.js`) and inline them into a hidden `<svg><symbol>` sprite, so
     `icon()` stays synchronous.
  2. When `label` is set, add `aria-label`; otherwise add
     `aria-hidden="true"`.
  3. Replace the glyph buttons in the shell, dashboard, palette and mobile
     chrome: undo `undo-2`, redo `redo-2`, settings `settings`, close `x`,
     duplicate `copy`, more `more-horizontal`, new `plus`, back `arrow-left`,
     prev/next `chevron-left`/`chevron-right`, search `search`, alerts
     `triangle-alert`, changes `git-commit-horizontal`, backups `history`,
     preview `eye`, view on site `external-link`, raw `braces`, delete
     `trash-2`.
  4. `TYPE_CONFIG` icons map to Lucide names: monster `skull`, weapon
     `sword`, armor `shield`, item `backpack`, spell `sparkles`, species
     `leaf`, class `flag`, curse `moon`, glossary `book-open`, generators
     `dices`, vehicle `car`, union `hammer`, loot `gem`, world `globe`,
     generic `file-json`.
- **Done when:** the shell has no emoji or Unicode glyph buttons left. Editors
  are covered by Phase S3.

#### S-V3 Shell restyle
- **Depends:** S-V1, S-V2
- **Files:** `public/styles.css` (titlebar, sidebar, file list, entry list, toolbar, status bar sections), `public/dashboard.js` markup classes if needed
- **Do:** Rewrite those sections on tokens following §3b:
  - remove sub-12px text, uppercase labels, monospace UI text, and border
    lines between panes (use the `--surface-0`/`--surface-1` step instead);
  - entry rows: 44px minimum height on touch, 36px on desktop, `--fs-md`
    name, `--fs-sm` meta;
  - selection shown with an accent bar on the left plus `--surface-2`;
  - titlebar: wordmark, file title and save status only. Everything else
    moves into the ⋯ menu or the palette (keep the keyboard shortcuts).
- **Done when:** a grep of the touched sections finds no hex colours or font
  sizes below 13px.

#### S-V4 Dialogs, settings, palette, snackbar
- **Depends:** S-V1
- **Files:** `public/styles.css`, `public/app.js` (`showToast`), `public/a11y.js` if needed
- **Do:**
  - Dialogs and the settings panel use `--surface-1`, `--r-lg` and
    `--shadow-2`, with a title at `--fs-lg`. Buttons: one filled accent
    primary, others plain text.
  - On touch, dialogs become bottom sheets, using the same component as the
    S1.2 picker if it exists by then; otherwise style them now and let S1.2
    reuse it.
  - `showToast` becomes a single bottom snackbar. A new toast replaces the
    current one, and the action button sits on the right.
- **Done when:** every overlay shares one look.

#### S-V5 Shared field classes onto tokens
- **Depends:** S-V1
- **Files:** `public/styles.css` (`.field-*`, `.forge-section`, `.section-header`, `.extra-feature*`, `.btn*`, `.group-tab`), `public/forge-codex.css`
- **Do:** Restyle the shared classes the classic editors use:
  - inputs get no border until hover or focus, a `--surface-2` fill, `--r-sm`
    radius and `--fs-md` text;
  - labels follow §3b;
  - section headers lose capitals and letter spacing;
  - textareas switch to the proportional font (except `.mono`).

  Don't touch editor JS. The classic editors get cleaner without being
  rewritten.
- **Done when:** the smoke test passes and no editor's layout breaks (user check).

#### S-V6 Per-type colour becomes a dot
- **Depends:** S-V3
- **Files:** `public/styles.css`, `public/app.js` (`applyTypeTheme`, `TYPE_CONFIG`)
- **Do:**
  - Replace the 57 `body.type-*` override blocks with one `--type-color` per
    type, set on `<body>` by `applyTypeTheme`.
  - `--type-color` is used only by `.type-dot` (8px, beside the file name, the
    entry title and dashboard cards). The accent stays constant across types.
  - Keep the `.badge-*` / `.dot-*` class names working by pointing them at
    `--type-color`.
- **Done when:** opening different files changes only the dots.

#### S-V7 Skeletons and empty states
- **Files:** `public/app.js`, `public/dashboard.js`, `public/styles.css`
- **Do:**
  - While `openFile` fetches, show 8 shimmer rows in the entry list and a
    title bar plus 3 lines in the editor (shimmer off under reduced motion).
  - Rewrite empty states as one sentence and one button: "No entries yet" with
    **Add entry**, and "No file open" with **Open the dashboard**. Drop the big
    glyphs.
- **Done when:** slow loads show skeletons, not blank panes.

#### S-V8 Motion pass
- **Depends:** S-V4
- **Files:** `public/styles.css`, `public/mobile.js`
- **Do:**
  - Bottom sheets slide up and popovers fade and scale from 98%, both over
    `--dur`.
  - Mobile pane changes slide horizontally.
  - Added list items fade in, and deleted ones collapse their height.
  - All of it sits behind `@media (prefers-reduced-motion: no-preference)`.
- **Done when:** transitions feel smooth and nothing animates with reduced
  motion on.

### Phase S1: Sheet engine

#### S1.1 [STRONG] Sheet core
- **Depends:** S0.2
- **Files:** new `public/sheet/sheet.js`, new `public/sheet/hooks.js`, new `public/sheet/sheet.css`, `public/index.html`, `public/app.js` (only where unavoidable), `config/files.json`
- **Do:**
  1. `loadSchemas()` fetches `/config/schemas/index.json`, which lists the
     schema files. Generate the index in the S0.2 test or with a tiny
     `scripts/schema-index.js` that `npm test` runs first.
  2. `registerSheetEditor(type, schema)` builds a normal `registerEditor`
     implementation: `render` → sheet HTML, `afterRender` → bind, plus
     `entryTitle`, `entryRow` (from `row`), `newEntry` (from `newEntry` plus
     `_group`), and `groupKey` (inherit the classic editor's if it exists). Keep
     the classic implementation as `EDITORS_CLASSIC[type]`.
  3. Rendering:
     - title field as a large, borderless text input;
     - `chips` row under the title;
     - non-optional fields in schema order;
     - an optional-fields `+…` row (tapping one adds it with an empty value
       and focuses it);
     - `list`s as blocks with title template, chip row, body, ⋯ menu (Move
       up, Move down, Duplicate, Delete) and an Add button;
     - `group`s as captioned sections;
     - a collapsed **Legacy fields** section;
     - **Other fields** for keys the schema doesn't cover (rendered with the
       generic widgets from `editor-generic.js`).
  4. Binding: one delegated `input`/`change`/`click` listener on
     `#fieldEditor`. Each widget carries `data-path` (an absolute path from the
     entry root, with numeric list indices, e.g. `effects.2.range`). The
     mutation helper is `sheetSet(idx, path, value)`: `setNestedProperty` →
     `derive` hooks → `markUnsaved()` → re-render only the closest
     `[data-block]`, keeping focus and caret. List operations mutate the array
     and re-render the list block.
  5. `SHEET_HOOKS[type] = { derive: {}, actions: [], widgets: { name: { render(value, ctx), bind(el, ctx) } }, newEntry? }`.
     Each type's hooks go in `public/sheet/hooks/<type>.js`.
  6. Registry: the file entry's `view` (`"sheet"` | `"classic"`) sets the
     default. Settings `sheetMode[type]` overrides it per type. Add a menu item
     "Use classic editor" / "Use sheet" (S1.7 adds the menu, so put a
     temporary header button here).
  7. Widget rendering calls `SHEET_WIDGETS[kind].render(field, value, ctx)`.
     S1.3 and S1.4 fill these in; ship stubs that fall back to a plain text
     input.
- **Done when:** a minimal spell schema (`name`, `origin`, `effects` list with
  `range` + `effect`) renders, edits save, undo works, and switching to Classic
  shows the old editor. Run the smoke test.

#### S1.2 [STRONG] Picker + option sources
- **Depends:** S0.1, S1.1
- **Files:** new `public/sheet/picker.js`, new `public/sheet/sources.js`, `public/sheet/sheet.css`, new `test/sources.test.js`
- **Do:**
  1. `resolveSources(sources, { type, file, statsPath, case })` returns
     `[{ section: 'Vocabulary' | 'Used in this file' | 'Other file', values: [{ value, count? }] }]`.
     Dedupe case-insensitively across sections; the first section wins, so
     vocabulary spelling wins. Apply `case`. Cache fieldstats per file version,
     and refresh on SSE `file-changed`.
  2. `openPicker({ title, sections, value, multi, open, anchorEl }) → Promise<{ value } | null>`:
     - **Layout:** a bottom sheet when `(max-width: 760px), (pointer: coarse)`,
       otherwise a popover anchored to the chip. Use the `a11y.js` overlay
       helper (focus trap, Esc, return focus).
     - **Search:** filters every section as you type (prefix matches first).
     - **Sections:** in order. "Recent" holds the last 5 picks per
       `type + statsPath`, from localStorage `forge_recent_picks`.
     - **Single:** tapping a value resolves immediately.
     - **Multi:** values toggle and a Done button resolves.
     - **Open fields:** a "Use “…” as typed" row appears when the search text
       matches nothing exactly.
     - **Clear:** a Clear row resolves `{ value: '' }`.
     - **Keyboard:** ↑↓ Enter, plus Backspace on an empty search in multi mode
       removes the last chip.
  3. Tests cover `resolveSources` (pure part only; inject FORGE_VOCAB and stats).
- **Done when:** tests pass, and a `pick` stub from S1.1 opens the picker and
  writes the chosen value.

#### S1.3 Basic widgets
- **Depends:** S1.1
- **Files:** new `public/sheet/widgets-basic.js`, `public/sheet/sheet.css`
- **Do:**
  - **text:** borderless input with an underline on focus. Enter moves to the
    next field.
  - **prose:** borderless `<textarea>` that auto-grows (no inner scroll),
    proportional font (Atkinson) at the body size, no visible box until focus.
    Keep class `field-input` so the contextual toolbar (`editor-toolbar.js`)
    still attaches.
  - **number:** value with − / + steppers, `inputmode="decimal"`. Preserve
    integer vs float. Empty input stays empty if the field was empty, and
    stores `null` only if the original was `null`.
  - **toggle:** a switch that writes booleans. If the stored values are
    `"yes"`/`"no"` strings, write strings back.
  - **dice:** monospace text with inline validation. Run `qcCheckDiceSyntax`
    on `[[value]]` and show the issue text under the field.
- **Done when:** a schema using all five works.

#### S1.4 Choice widgets
- **Depends:** S1.2, S1.3
- **Files:** new `public/sheet/widgets-choice.js`, `public/sheet/sheet.css`
- **Do:**
  - **pick:** a chip showing the value, or a dimmed placeholder (`+ range`)
    when empty, that opens the picker. Values not in the options get a dotted
    outline and the tooltip "not in vocabulary". Never alter them.
  - **multi:** a chip per value plus a `+` chip. Read with `/\s*,\s*/` when
    `store: "csv"` and write back joined with `sep`. Tapping a chip offers
    Remove; long-press or drag reorders on desktop (optional).
  - **suggest:**
    - On desktop (`pointer: fine`): `<input list>` with a `<datalist>` built
      from the resolved sources, plus a ▾ button that opens the picker.
    - On touch: rendered like `pick` with `open: true`.
  - Chips sit inline in a wrapping row, so a list item's `itemChips` read like
    `(Short) (Creature) (Instant)`.
- **Done when:** spells' range, target and duration can be set by tap, and the
  datalist works on desktop.

#### S1.5 Normalize on commit
- **Depends:** S1.4
- **Files:** new `public/sheet/normalize.js`, new `test/normalize.test.js`, `public/sheet/sheet.js`
- **Do:**
  1. `normalizeValue(value, { options, case, kind, sep })` handles strings
     only:
     - trim, and collapse runs of whitespace to one space;
     - if an option equals the result case-insensitively, return the option's
       spelling;
     - apply `case` (`lower` / `title` / `asis`);
     - for `multi` csv, normalize each item, drop empties, dedupe
       case-insensitively, and rejoin with `sep`.
  2. **Never** apply it to `prose`, `text` titles or `dice`.
  3. Call it in `sheetSet` for `pick` / `multi` / `suggest` only.
  4. Tests:
     - `"short"` → `"Short"`;
     - `"Instant "` → `"Instant"`;
     - `"1  minute"` → `"1 minute"`;
     - `"1 hand,  light"` with `["1 Hand", "Light"]` → `"1 Hand, Light"`;
     - `case: 'lower'` keeps `"divine"`.
- **Done when:** tests pass.

#### S1.6 Inline QC placement
- **Depends:** S1.1
- **Files:** `public/sheet/sheet.js`, `public/sheet/sheet.css`
- **Do:**
  - After render, and 400 ms after any change, run
    `ALERTS_QC_TYPES[type]?.analyze(entry, state.data)`.
  - Match each issue's `fieldLabel` (case-insensitive) to a rendered field
    label or list-item title, and show it as a small amber line under that
    field, with the existing Ignore / Fix buttons (`qcIgnore`, `qcApplyFix`).
  - Issues that don't match go into a strip under the title: "⚠ 3 issues ▾".
  - Duplicate-name warnings attach to the title field.
  - Remove the big Quality Check panel from the sheet; the classic view keeps
    it.
- **Done when:** a spell with an AI-word effect shows the issue under that
  effect.

#### S1.7 Entry header and menu
- **Depends:** S1.1
- **Files:** `public/sheet/sheet.js`, `public/app.js` (`renderEditor` header), `public/mobile.js`, `public/sheet/sheet.css`
- **Do:**
  - For sheet types, replace the header button row with:
    - a sticky header holding the title text;
    - `‹ n/N ›` buttons that step through `state.filteredData`;
    - a ⋯ menu: Duplicate, Move up, Move down, Raw JSON, Preview, View on
      site, Sheet/Classic, any hook `actions`, and Delete last in red.
  - On phones the header is the mobile top bar: put `‹ ›` and ⋯ there, and
    remove the separate bottom-bar ⋯.
  - Keep every existing action reachable.
- **Done when:** nothing in the old header is lost.

#### S1.8 Inferred sheet for types without a schema
- **Depends:** S0.3, S1.4
- **Files:** `public/sheet/sheet.js`, `server.js`
- **Do:**
  - `GET /api/schema-draft/:filename` runs the S0.3 drafting in memory.
  - For files of type `generic` (gods, business, conditions, classes,
    monstermod) **without** a real schema, the sheet renders from the draft,
    with a subtle "auto layout" note in the ⋯ menu.
  - Never cache the draft to disk.
- **Done when:** `gods.json` opens as a sheet with chips for `origin` and
  `location`.

### Phase S2: Lines view

#### S2.1 [STRONG] Lines diff core
- **Files:** new `public/sheet/lines.js`, new `test/lines.test.js`
- **Do:**
  - `linesFor(entries, match, lineFields, sep)` → the text of one group (the
    entries for which `match(e)` is true, in data order).
  - `applyLines(data, match, makeEntry, lineFields, sep, text)` returns
    `{ data, added, removed, changed }`. `makeEntry` builds a new entry with
    the group keys set.
  - Rules:
    - ignore blank lines;
    - trim each line;
    - split each line on `sep` into `lineFields` (missing trailing fields stay
      as they were on a matched entry, or `""`; numeric fields parse as
      numbers when the original was a number);
    - match unchanged lines to existing entries by exact text first (handling
      duplicates in order), then pair the remaining old and new lines by
      position as **edits**;
    - leftover old lines are removals, leftover new lines are additions;
    - entries outside the group never move;
    - new entries are inserted after the group's last entry, in line order;
    - other fields on edited entries are preserved.
  - Tests: unchanged text is a no-op (same array contents and order); a single
    edit; insert in the middle; delete; reorder (the order follows the text);
    duplicates; `" | "` two-field lines; a numeric `weight`; trailing
    whitespace; and that other groups are untouched.
- **Done when:** tests pass.

#### S2.2 Lines view UI
- **Depends:** S2.1, S1.1
- **Files:** new `public/sheet/lines-view.js`, `public/sheet/sheet.css`
- **Do:**
  - For `view: "lines"` the editor area shows one card per group combination:
    a heading (group › subgroup), a count, and a plain auto-growing textarea
    (monospace off, 16px on touch).
  - Apply with `applyLines` on blur and after 1 s idle, then
    `state.data = result.data` **in place** (mutate the existing array:
    `splice` it to the new contents so references stay valid), then
    `markUnsaved()`.
  - Show duplicate lines within a card as a warning under it.
  - The entry list sidebar becomes a group list (tap to scroll to the card),
    and search filters cards.
  - Cards with more than 150 lines start collapsed, showing their first 5
    lines and "Show all (819)".
  - Entries that don't fit (extra keys) are listed under the card as
    "Structured entries" and open in the sheet.
  - New / Duplicate / Move don't apply; hide them.
- **Done when:** editing `business.json` secrets as text saves correctly.

#### S2.3 Line schemas
- **Depends:** S2.2
- **Files:** `config/schemas/business.json`, `worldbuilding.json`, `medicine.json`, `quest.json`, `enchantedgen.json`, `config/files.json`
- **Do:**

  | File | groupBy | lineFields |
  | --- | --- | --- |
  | business | `category` | `value` |
  | worldbuilding | `_group`, `_subgroup` | `value` |
  | medicine | `category` | `value` (the 6 entries with `name` become structured entries) |
  | quest | `type` | `text` |
  | enchantedgen | `type` | `text`, with `lineFieldsByGroup: { "effect": ["prefix", "text"] }` |

  Check each: open the file, change nothing, and confirm the save produces no
  diff (`git -C .. diff --stat data/` stays empty after an autosave).
- **Done when:** all five open in Lines view with no diff on open.

### Phase S3: Schemas per type

Every S3 task follows the same steps:
1. Run `npm run schema:draft -- <file>` and copy the draft to
   `config/schemas/<type>.json`.
2. Refine it with the notes below. Prefer `vocab:`/`extra:` sources over
   `file:values`, but keep `file:values` as a second source on open fields.
3. Read the classic editor top to bottom and list every behaviour it has
   (autofills, computed values, buttons, special warnings). Port each one as a
   hook in `public/sheet/hooks/<type>.js`, or note in the commit message why
   it's dropped.
4. Set `"view": "sheet"` for the type's files in `config/files.json`.
5. Run `npm test` (validation + coverage must show no uncovered paths) and the
   smoke test.
6. Commit with a **Parity** section listing anything the classic editor has
   that the sheet doesn't.

#### S3.1 Spells
- Title `name`; chips `origin` (`vocab:origins`), `manner`
  (`extra:spellManners`), `transmission` (`extra:spellTransmissions`, open).
  `type` is hidden.
- `effects` is a list with `itemTitle: "{intent} · {cost} MN"` and
  `itemChips: range, target, area, duration`:
  - `intent`: pick, with derive `cost` (hook `intentCost` via
    `FORGE_VOCAB.extraMap('spellIntentCosts')`);
  - `range`: pick, open, `vocab:ranges` + `file:values`;
  - `target`: suggest, `extra:spellTargets` + `file:values`;
  - `area`: optional suggest;
  - `duration`: suggest, `extra:spellDurations` + `file:values`;
  - `damage`: optional dice;
  - `damageType`: optional pick from `vocab:damageTypes`;
  - `effect`: prose;
  - `cost`: hidden (derived).

#### S3.2 Weapons + armor
- **Weapons:**
  - `category`: pick, `case: lower`, `file:values`;
  - `check`: multi csv from `vocab:checks` + `vocab:checkCategories`
    (the data uses `Physical`);
  - `range`: multi csv (`Melee, Short` exists) from `vocab:ranges`;
  - `damage`: dice; `damageType`: pick; `rarity`: pick from `vocab:rarities`;
  - `properties`: multi csv, open, `vocab:properties` + `file:values`;
  - `cost`, `bulk`: number; `description`: prose;
  - `featureName` / `featureEffect`: optional.
- **Armor:**
  - `category`: pick (`armor` / `shield`);
  - `hefty`: toggle that stores `"yes"`/`"no"` (S1.3 handles strings);
  - `movePenalty`: suggest (mixed number/string; keep the stored type);
  - `checkBonus` / `checkPenalty`: suggest from `file:values`;
  - `tags`: strings.
- Port the gear tag field behaviour.

#### S3.3 Items
- `category`: pick, open, `file:values`.
- `checkBonus` / `checkPenalty`: suggest (`"Influence +1"` style) from
  `file:values`. Add a hook-built source listing `<check> +1`, `<check> +2`.
- `rarity`: pick. `cost`, `bulk`: number. `description` / `effect`: prose.

#### S3.4 Glossary + conditions
- **Glossary:**
  - `type`: pick with the literal glossary types (these are structural);
  - `category`: suggest, using a hook source that takes
    `extraMap('glossaryCategoryHints')[entry.type]` + `file:values`;
  - `definition`: prose;
  - `duration`: optional.
  - Keep the near-duplicate-term QC.
- **Conditions** (`conditions.json`, currently `generic`): `name`, `category`
  pick, `effect` prose, `duration` suggest. Set the registry type to
  `"condition"` and give it its own schema.

#### S3.5 Enchanted items
- `type`: pick, open.
- `check`: multi csv.
- `actionType`: pick, `extra:itemActions`.
- `range`, `damageType`, `condition` (`case: lower`; the data is lowercase),
  `damage`: optional.
- `"Damage, Armor"`: optional suggest (the key contains a comma).
- `armor`: optional.
- `tags`: `strings` rendered as multi chips. Add `store: "array"` support for
  `multi` if it isn't there yet.
- `effect`, `upgrade`, `description`: prose. `image`: optional text.

#### S3.6 Progression, unions, vehicles
Draft each schema, then port the classic behaviour:
- **Progression:** step lists and the point budget. Show the remaining points
  in the list title via hook derive or `itemTitle`.
- **Unions:** pair lists. These are paired arrays of names and descriptions, so
  use a `custom` widget `pairList` ported from `editor-unions.js:55-97` if a
  plain `list` can't express it. `names` is `strings`; `color` is text with a
  colour swatch (hook widget).
- **Vehicles:** stats and features.

#### S3.7 Gods
- `origin`: pick, `case: lower`, `vocab:origins` + `file:values`.
- `location`, `lineage`: multi csv, open.
- `rank`: number.
- `desc`: prose (up to 7,000 characters; make sure auto-grow stays smooth).
- `blessName` / `blessFeature` / `curseName` / `cursePassive`: grouped as
  "Blessing" and "Curse".
- `worship`: optional.
- Register type `god` (update the registry from `generic`).

#### S3.8 Traps + surges
- **Traps:** `type` pick (`door` / `lock` / `trap`). Use `showIf` per type:
  - `door`: `text`;
  - `lock`: `name`, `key`, `hint`;
  - `trap`: `name`, `dmg`, `effect`.
- **Surges:** `table` is a pick from `file:values`, `roll` a number, `text`
  prose. Consider `view: "lines"` with `groupBy: ["table"]` and
  `lineFields: ["roll", "text"]`; pick it if the S2.3 no-diff check passes.

#### S3.9 Curses
- `_group` / `type`: pick. `source`: suggest, `case: lower`.
- `desc`, `infection`, `progression`: prose.
- `sections` is a list:
  - `type`: pick from literal `numbered` / `list` / `table`;
  - `label`: suggest;
  - `intro`: prose;
  - `steps` is a list (`name`, `action` pick from `vocab:actions`, `desc`
    prose, `note` optional);
  - `reward` is a group.
- `stages` is a list (`label`, `desc`).
- `advanced` is a group.
- If table sections hold columns a plain list can't show, port the classic
  table as a `custom` widget `curseTable`.
- Keep the curse preview.

#### S3.10 Species
- `lineage`: pick, open. `option`: suggest.
- `description` group (`physical`, `environment`, `culture`, `lore`, all prose),
  collapsed by default except `physical`.
- `size`, `lifespan`: suggest (keep the stored type, number or string).
- `language`, `diet`, `region`: multi csv, open.
- `rarity`, `origin`: pick (`case: lower`).
- A "Feature" group: `feature_name`, `feature_effect` and the `fet*` fields as
  chips (`fetAction` → `extra:speciesFeatureActions`).
- `sub-fet-name` / `sub-fet-effect`: optional.
- `images`: optional.
- Port the copy helper as a hook action.

#### S3.11 [STRONG] Classes (`class-new.json`)
- `_group` and `class` are the same value (`tank`, `support`, …). Edit via
  `_group`, and keep `class` in sync with a derive hook.
- `path` and `talent` are groups, each holding `steps`, a list of about 5.5
  steps per entry:
  - `step`: number, read-only, auto-numbered by a hook;
  - `name`, `description` (prose);
  - chips: `action` (`extra:classStepActions`, coloured using the classic
    action colours), `check`, `checkType` (literal `self` / `enemy` /
    `contested` / `unneeded`), `range`, `duration`, `damage`, `damageType`,
    `armor`, `condition`, all optional.
- `draft`: toggle.
- Port the autocomplete scanner, branch sections and the class QC (it uses its
  own analyzer; map its issue labels for S1.6).
- **Performance:** 140 entries are fine, but render steps collapsed, showing
  only `name` and the chip row, with tap to expand.

#### S3.12 [STRONG] Bestiary (`monsterbook.json`, `monstertype.json`)
- **Top level:**
  - `_group`: suggest;
  - `origin`, `size`, `rarity`, `behavior` (`extra:monsterBehaviors`): pick;
  - `environment`: multi csv, open.
- **Movement:** a hook widget `movement` (four steppers, ported).
- **Budget:** `pl`, `check_physical`, `check_mental` through a hook widget
  `budget` (the ported PL / physical / mental logic).
- **Attacks:** `melee_attack`, `ranged_attack` and `spell` are groups with:
  - `name`: suggest from `file:weapons.json:name` + `file:values`;
  - autofill hook: picking a weapon fills `damage` / `damage_type`;
  - `damage`: dice; `damage_type`: pick; `equipped`: toggle;
  - `spell.name` uses `file:spells.json:name` with the spell autofill.
- **Features:** a list with `itemChips: type, range, duration, damage` and
  `effect` as prose. Port the feature autocomplete (from other monsters) as an
  open source.
- **Spells:** `spells[]` is a list with `name` (suggest from
  `file:spells.json:name`), `manner`, `transmission` and `effects[]`. Reuse the
  S3.1 intent derive.
- **Legacy:** `feature_name`, `feature_type`, `feature_range`,
  `feature_effect`, `feature_duration`, `feature_damage` → `legacy: true`.
- `description`, `lore`, `motivation`: prose / suggest. `art`, `silver`:
  optional.
- **Hook actions:** Chat copy, Roll20 export.
- `monstertype.json` (a grouped file) uses the same schema if its paths match;
  check coverage.

#### S3.13 Loot + hexgen
- **Loot:** tiers rendered as a list. `pools` uses a `custom` widget
  `lootPools` ported from `editor-loot.js`. `rarities` is multi with
  `store: array` from `vocab:rarities`.
- **Hexgen:** try Lines with `groupBy: ["_group", "_subgroup"]` and
  `lineFieldsByGroup`: `["name", "weight"]` for weighted groups, `["value"]`
  for `travelConnectors`, `["name", "tier"]` / `["name", "pl"]` where the
  inventory shows those. Check with the S2.3 no-diff rule. If it fails, give it
  a sheet schema and keep the classic per-section sort as a hook action.

### Phase S4: Phone shell

#### S4.1 Entry list as cards
- **Files:** `public/app.js` (`renderEntryList` markup classes only), `public/styles.css`, `public/mobile.js`
- **Do:** Below 760px:
  - entry rows become cards (name 16px, meta line, badges);
  - search sticks to the top, with group tabs as a horizontally scrolling chip
    row underneath;
  - a floating ＋ button at bottom-right replaces "+ New" in the bottom bar.
- **Done when:** the list is comfortable to scan on a phone (user check).

#### S4.2 Swipe between entries
- **Depends:** S1.7
- **Files:** `public/mobile.js`
- **Do:** A horizontal swipe on the sticky header (**not** the body, which
  would fight text selection) of at least 60px with less than 30px vertical
  movement triggers ‹ or ›. Show a brief slide animation, and respect
  `prefers-reduced-motion`.
- **Done when:** swiping the header moves to the next or previous entry.

#### S4.3 Keyboard-aware chrome + Insert bar
- **Files:** `public/mobile.js`, `public/editor-toolbar.js`, `public/sheet/sheet.css`
- **Do:**
  1. Expose the toolbar's actions from `editor-toolbar.js`:
     `window.forgeInsert = { dice(), check(name), condition(name), monster(name), lists: { checks(), conditions(), monsters() } }`,
     each working on the currently focused field.
  2. On touch, when a `prose` field has focus and `visualViewport.height`
     shrinks by more than 150px, hide the bottom bar and show a slim bar fixed
     above the keyboard (positioned from `visualViewport`) with buttons for
     `[[ ]]`, Check, Condition, Monster and Done. Check, Condition and Monster
     open the S1.2 picker and insert the result.
  3. Disable the floating selection toolbar on touch.
- **Done when:** a check can be inserted into an effect while typing on a phone.

#### S4.4 Edit | Preview tabs on phone
- **Files:** `public/preview-pane.js`, `public/mobile.js`
- **Do:** Below 760px, the preview toggle becomes a segmented control under the
  header that swaps the whole pane instead of splitting it. The preview updates
  when its tab is shown.
- **Done when:** a curse can be previewed on a phone.

#### S4.5 Continue editing
- **Files:** `public/dashboard.js`
- **Do:** Put a "Continue: <entry> in <file>" card at the top of the dashboard
  (from `forge_recent`), opening straight into that entry's sheet.
- **Done when:** the card appears after editing something.

### Phase S5: Cleanup assist

#### S5.1 Normalize tool learns from schemas
- **Depends:** S1.5, S3.x schemas
- **Files:** `server.js` (vocab-scan), `public/normalize.js`
- **Do:** Extend `/api/vocab-scan`: for every schema'd file, take each
  `pick` / `multi` / `suggest` field, resolve its `vocab:` / `extra:` options
  server-side (load the same JSON sources), and report every value where
  `normalizeValue` gives a different string. Group the results by
  `from → to` in the existing Normalize dialog, so you see `short → Short`
  (×40 in spells) and tick what to apply. Reuse `normalize.js` from S1.5 by
  requiring it.
- **Done when:** the scan lists the spells drift from §1.1. Applying is the
  user's choice.

#### S5.2 Legacy-fields report
- **Files:** `public/app.js` (Alerts page)
- **Do:** Add an Alerts section, "Legacy fields in use", listing per file how
  many entries have non-empty `legacy: true` fields, with "Go to entry". It
  only reports; no migration.
- **Done when:** monsterbook shows its `feature_*` counts.

### Phase S6: Retire classic editors

#### S6.1 Remove a classic editor (template)
- **Only when the user names the type.** Delete the classic form code from
  `editor-<type>.js`. Keep what other code still uses (QC analyzers, table
  mode columns, `ALERTS_QC_TYPES` hooks), then remove the Sheet/Classic toggle
  for that type.
- **Done when:** the smoke test and `npm test` pass, and grep finds no
  references to the removed functions.

---

## 7. Decisions left to you

1. **Legacy monster and species fields.** Migrate the old `feature_*` /
   `fet*` values into `features[]`, or leave them? The site may still read
   them, so check `scripts/monsterbook.js` and `species-render.js` first.
   Until then they show as Legacy.
2. **Comma strings → arrays.** These would be cleaner as arrays, but it means
   changing site scripts. Not recommended now (D5).
3. **Monster Forge page** (`monsterbase` / `monstermod`). Fold it into the
   sheet engine after S3.12, or keep it separate?
4. **Table mode.** Keep it on desktop for bulk editing (recommended), or drop
   it once sheets exist?
5. **Running the Normalize tool** on the drift §1.1 found. Your call, after
   S5.1.
