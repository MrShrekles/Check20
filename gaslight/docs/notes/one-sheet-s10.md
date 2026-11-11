# One sheet, stage S10: Rules as one shared model, one Rules in the VTT (2026-11-10)

The table had two Rules: the sidebar's Rules tab (glossary, damage tables, conditions, actions, one search box) and the rail's Rules section (damage tables, conditions with Apply, the glossary's actions, per character). The Companion had a third, its Rules panel (damage tables, conditions, actions, no search, no glossary). Now there is one shared model, `scripts/check20/rulesref.js`, and one shared section, `scripts/check20/sheet/sections/rules.js` (`'rules'`). The table's sidebar and the Companion's Rules panel both mount it. The rail's Rules section is gone. Not run in a browser: see the check list at the end. Tests: `gaslight/tests/s10-rules.test.mjs` (75 checks).

## The model (`scripts/check20/rulesref.js`)

Pure, no DOM:
- `RULES_VIEWS` (Glossary, Damage, Conditions, Actions), `TABLE_GROUPS`, `matches` (word by word, across fields).
- Glossary: `glossaryHits(list, q, type)`, `glossaryTypes`.
- Damage: `tablesOf` (the whole file or its `types`), `filterTables`, `groupTables`, `tableKey`, and `tableRoll(types, name, { times, charName, effectOf, rand })`, which returns the chat message.
- Conditions: `filterConditions`, `conditionEffect`, `rollEffect` (moved from the table's reference.js).
- Actions: `actionRows` (REF_ACTIONS, else the glossary's action entries), `filterActions`, `groupRows`.
- `rulesCounts(data, q, type)`: hits per view for one search.

Moved from `gaslight/scripts/rulesref.js`, which now re-exports these, and `reference.js`, which now only re-exports `rollEffect`. On `window.Check20` through the bridge (no name clashes with what was there).

**One damage table roll.** The table rolled one die the size of the table and posted a `table` card. The Companion rolled a d6 and posted a `feature` card, and rolled an attack's tables one card per roll. Now both use `tableRoll`: one die the size of the table (every table in damage.json has six rows today, so nothing changes in play), one `table` card holding every roll, and a row that names a condition carries its effect. The shared cards already draw `table` on both apps.

## The section

Tabs (with hit counts while a search is typed), the search box (with the glossary's type filter, shown only on the Glossary), and the list:
- **Glossary**: up to 80 cards, with a line saying how many more.
- **Damage**: the rule, the tables by group, each with Roll. A search opens the tables it matched.
- **Conditions**: what each does, what it does to rolls, how long. No Apply: the section edits nothing, and conditions are put on in Play. The rail's Apply went with the rail's Rules section.
- **Actions**: the REF_ACTIONS list by group, each with Send. Without that list the glossary's actions stand in, and the section says so.

Typing redraws the tabs and the list only, so the field keeps the keyboard. Each missing data file is loaded once; one that fails is said in its own view and not asked for again. Page state (view, search, type) is module-level: `resetRulesUi`, `rulesView`, `setRulesView`.

A table roll or a Send goes out as `host.speaker()` when the host has one (new optional host member), else the character's name.

## Hosts

- **Table**: `gaslight/scripts/rulespane.js` mounts the section into `#rulesMount` in the sidebar's Rules pane with `rulesHost()`: the table host with no character and `speaker` set to the chat box's speaker. `sheethost.js` gained `tableData(name)`: `'actions'` is REF_ACTIONS (from chat-cards.js), `'glossary'` is the loader's copy or the one glossary.js loaded at boot. `sheet.js` lost the `ref` section (tab, name, loader); `table.html` lost the rail's Rules button and the old pane markup. `glossary.js` keeps the hover terms only (its list and type filter moved into the section). `tables.js` rolls through `tableRoll`.
- **Companion** (`scripts/active-sheet.js`): `mountRulesPanel()` prepends to `#panel-ref` with the other mounts once the class data is in; the old three tabs are hidden, not removed (S12). Its host gives `'glossary'` (loaded on demand from data/glossary.json, already precached) and `'actions'` (REF_ACTIONS). `rollDamageTable` is `tableRoll` posted through `hostPost`; a chat card's table button passes `times` instead of looping.
- **The phone gains the glossary and search** it did not have.

## CSS

`styles/sheet/rules.css`, linked from both pages and precached. On the table the section keeps the sidebar's class names (`.ruletabs`, `.rulesearch`, `.gcard`, `.reftable`, `.refcond`, `.srefcard`, `.listpane`), so sidebar.css and sheet.css style it; the mount is laid out as the pane's column. The Companion gets touch copies under `.c20-rules--touch` (four tabs in a row, 44 px targets).

## Files

- New: `scripts/check20/rulesref.js`, `scripts/check20/sheet/sections/rules.js`, `styles/sheet/rules.css`, `gaslight/tests/s10-rules.test.mjs`.
- Changed: `scripts/check20/bridge.js`, `sheet/host.js` (`speaker`), `sheet/fields.js` (Rules evidence reads the section and the model); `gaslight/scripts/rulespane.js` (rewritten), `rulesref.js` and `reference.js` (shims), `glossary.js`, `tables.js`, `sheethost.js`, `sheet.js`; `gaslight/table.html`, `companion/active-sheet.html`, `companion/service-worker.js` (cache `arc20-v65`, three files precached), `scripts/active-sheet.js`.

## Verify

`npm run verify`: 144 modules link; 30 test files pass. Coverage: 0 gaps on both apps. `node --check scripts/active-sheet.js` passes.

## Check by hand

1. Table: the rail has five tabs (no Rules). The sidebar's Rules tab shows Glossary, Damage, Conditions, Actions, the search box and the type filter, laid out as before.
2. Table: type "bleed": every tab shows a count; switch tabs and the search stays. The type filter shows only on Glossary.
3. Table: Damage: Roll a table: a table card in chat in the chat box speaker's name. Switch the speaker and roll again.
4. Table: an attack card's table button and auto-roll still post table cards as before.
5. Table: Conditions show what each does to rolls and the line pointing to Play; Actions: Send posts a note card.
6. Table: hover terms in chat and on cards still show the glossary tip.
7. Companion: the Rules panel shows the shared section in one column, with the Glossary (new) and search; the old tabs are gone from view.
8. Companion: roll a table: one table card in chat (not the old feature card). Tap an attack card's table button on a 3-success hit: one card with two rolls.
9. Companion: Send an action from Rules: a note card in chat.
10. Companion offline after one online load (cache `arc20-v65`): Rules still mounts, glossary included.

## Known limits

- Conditions cannot be applied from Rules any more on the table; Play has them.
- The glossary list stops at 80 cards until a search narrows it (as before).
- The phone's old Rules code (renderRefPanel, renderRefTables, renderRefConditions, renderRefActions, bindRefPanel, rollAndShowRefTable) stays for S12, as do the sidebar's `#ruleList` and `.rulesearch select[hidden]` rules in sidebar.css.
- REF_ACTIONS still lives in `scripts/chat-cards.js` (both pages, the Narrator page and the paper sheet read it there); the section reads it through the host rather than owning a copy.
