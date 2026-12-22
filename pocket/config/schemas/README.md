# Sheet schemas (`forge-sheet/1`)

One JSON file per data type describes how the sheet editor lays it out. The
validator and coverage check live in `lib/schema.js`; run `npm test` to check
every schema here. After adding or removing a schema file, `npm test` (or
`node scripts/schema-index.js`) rewrites `index.json`, the list the browser loads.

Rough drafts for any data file: `npm run schema:draft -- spells.json` writes to
`_drafts/` (gitignored). Copy a draft up a level and tidy it to make a real schema.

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
