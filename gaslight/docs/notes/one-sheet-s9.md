# One sheet, stage S9: Spells and Progression in both apps (2026-11-10)

The table's Spells and Progression panels and the Companion's Features > Spells tab and Progression panel are now two shared sections: `scripts/check20/sheet/sections/spells.js` (`'spells'`) and `scripts/check20/sheet/sections/progression.js` (`'progression'`). "Magic" on gear now means the spellcasting check, on both apps. Not run in a browser: see the check list at the end. Tests: `gaslight/tests/s9-spells-progression.test.mjs` (138 checks).

## Spells

In this order: **Spellcasting check** (which check, its total, where it came from, and a "Casts on" override), Mana with Recover, then the **Favourites** and **All** tabs inside the section. All has search, origin and sort.

- **The Spellcasting check block** is new on both apps. It shows the check this character casts with: Spirit by default; a mage path names its own, read from the class text as D13 already does (`castingSource`). It says where that came from ("From Arcanist", "Set by hand", or "The default"). The override is the same `castingCheck` field the cog under Health in Play edits, so the two always agree. The hint says "Magic" on gear moves it too.
- **Search** reads the name, manner, origin and every tier's effect text (the table read name and manner; the phone read name, origin and effect). **Sort** is Origin (with headings, the phone's default), A to Z, or Cost (the cheapest tier); the table had no sort.
- **Casting**: the head's cast button asks which tier when there is more than one (the table's way). Each open tier has Cast and Read out to the table. Everything goes through `host.roll`.
- **Mana is a choice on both apps.** The phone always let a cast go without Mana (a scroll, a free cast the Narrator allows); the table always took it. Now both trays show "Spend N Mana", ticked by default. The table's tray (`gaslight/scripts/rolltray.js`) gained that box. Mana is taken once the dice land, never below 0. Declining it, or running short, is said in a toast.
- `host.roll`'s `opts.rolled(msg, out)` now also gets the tray's result, so the section can read `out.spend`. The Companion's host stopped stripping `opts.spend` (`host.js` documents both).
- Pure and exported for tests: `spellTiers`, `filterSpells`, `sortSpells`, `originsOf`, `toggleFav`, `isFav`, `castingBlock`, `setCastingCheck`, `castWhy`, `castRollOf`, `spendMana`, `spendLine`, `spellNote`, `INTENTS`, `SORTS`.
- Page state (tab, search, origin, sort, what is open, the tier picker) lives in the module. `resetSpellsUi()` clears everything but the tab, which stays per page as the table always kept it.

## Progression

In this order: **Experience** (the total, typed or moved by -5, -1, +1, +5; spent, available, check points; "n steps without a grant"), the **Path** and the **Talent** (Next step or Available, Taken, Locked), and **Custom Gains**.

- **The rules are now `scripts/check20/steps.js`**: `XP_PER_STEP`, `xpSpent`, `xpAvailable`, `setXp`, `addXp`, `stepRows`, `stepGroups`, `takeStep`, `giveBackStep`, `setStepGain`, `ungranted`, `hasClassResource`, `gainLabel`, `gainChoices`.
- **The grant is asked inline, under the step**, on both apps. The table's body modal (stepgain.js) and the phone's `<dialog>` are both replaced. Choose a check, +1 Mana or +1 Class Resource, or Decide later. "n steps without a grant" walks them one after the next. A chosen grant can be changed from its chip.
- **Gaps closed**: the phone's XP quick buttons are on the table too. The phone's path steps used to be permanent once taken; now both use the table's rule (the last path step taken can be given back; any talent step can). The phone counted XP from its own index keys; both now count from the one shape's keys.
- **Custom Gains** is the same list as Features' Other Gains (`progression.otherGains`), drawn in both places as both apps did before.

## "Magic" means the spellcasting check (ruled 2026-11-10)

`parseCheckMods(text, castKey)` in `scripts/check20/character.js`: given a casting check, "Magic -1" (any case, any spacing) lands on it. Without one it is ignored, as before. `recalcGear(ch, { castKey })` passes `castingCheck(ch)` unless a caller names one. Armor without its penalties (the Tank's Heavy) skips a Magic minus like any other armor minus.

- Table: `reconcile` calls `recalcGear(ch)`, which reads the override or the class text.
- Companion: `recalcArmorBonuses` passes `castKey: getSpellcastingStat() || 'spi'`, because it runs before the class sources are registered on load. `phoneGearView` also carries the override.
- Five armor and shield entries in data/armor.json carry Magic penalties (-1 to -4). A caster wearing one now rolls that much less on their casting check, and Mana worked out from the casting check follows.

## Hosts

- **Table**: `gaslight/scripts/spells.js` and `progression.js` are now shims, like gear.js and bio.js. They keep `renderSpellsPanel`, `initSpells`, `ensureSpellData`, `resetSpellBrowser`, `INTENTS`, `effectFormulas`, `renderProgressionPanel`, `initProgression`, `XP_PER_STEP`, `xpSpent`, `xpAvailable`, `isFree`. `stepgain.js` re-exports `hasClassResource`, `gainLabel` and `gainChoices`. `sheet.js` no longer builds Spells sub-tabs on the rail; Spells is a plain section and the tabs are inside it. `sheethost.js` passes the tray's result to `rolled`.
- **Companion** (`scripts/active-sheet.js`): `mountSpellsPanel()` prepends to Features > Spells and `mountProgressionPanel()` to the Progression panel, both once the class data is in, next to the other mounts. The old markup is hidden, not removed (S12). That includes the MN pill on the Spells tab, the spell list and filters, the XP block, the path and talent lists and Custom Gains. The step-gain dialog is no longer reached.
- **Bridge**: `window.Check20Sheet.spells` and `.progression` are the section modules.

## CSS

`styles/sheet/spells.css` and `styles/sheet/progression.css` are linked from both pages and precached. On the table the roots pass through (`display: contents`) and the rules in `gaslight/styles/sheet.css` apply. New for both: the Spellcasting check block, the sort buttons, the origin headings, the table tray's Spend Mana box, the XP quick buttons and the inline grant chooser. The Companion gets touch copies of everything under `.c20-spells--touch` and `.c20-prog--touch` (40 to 48 px targets, a two-column tier picker and grant grid).

## Files

- New: `scripts/check20/steps.js`, `scripts/check20/sheet/sections/spells.js`, `scripts/check20/sheet/sections/progression.js`, `styles/sheet/spells.css`, `styles/sheet/progression.css`, `gaslight/tests/s9-spells-progression.test.mjs`.
- Changed: `scripts/check20/character.js` (Magic), `bridge.js`, `sheet/host.js` (comment), `sheet/fields.js` (evidence reads the sections); `gaslight/scripts/spells.js`, `progression.js`, `stepgain.js` (shims), `sheet.js`, `sheethost.js`, `rolltray.js`; `gaslight/table.html`, `companion/active-sheet.html`, `companion/service-worker.js` (cache `arc20-v64`, five files precached), `scripts/active-sheet.js`.
- Older tests changed on purpose: `s7-play.test.mjs` (both hosts now pass the tray's result to `rolled`), `s6b.test.mjs` (the Companion's `recalcGear` call now also names the casting check).

## Verify

`npm run verify`: 142 modules link; 29 test files pass. Coverage: 0 gaps on both apps. `node --check scripts/active-sheet.js` passes.

## Check by hand

1. Table, Spells: the Spellcasting check block at the top. A Spirit caster reads "The default"; a mage on a path that names Intellect reads "From <step or path>". Change Casts on; Play's cog shows the same choice.
2. Table, Spells: Favourites and All tabs inside the panel (no sub-tab bar on the rail). In All: search "candle" (effect text), filter by origin, sort by Origin (headings), A to Z, Cost.
3. Table: cast a two-tier spell from its head: the tier picker; pick one; the tray has "Spend N Mana" ticked; roll; Mana drops. Cast again with the box unticked: Mana stays and a toast says "Cast without Mana". Turn off "ask before rolling": a cast still takes its Mana.
4. Table: open a spell, Read out a tier: a note card in chat with its dice as buttons.
5. Table, Progression: -5 -1 +1 +5 and typing the total; take a path step: the grant chooser opens under it; pick +1 Intellect; the check tile rises. Take another and choose Decide later: "1 step without a grant" appears; press it and choose.
6. Table: give the last path step back (its grant goes too); an earlier one says to give back the later ones first. A talent step can be given back in any order.
7. Table: Custom Gains add, remove, drag; Features > Other Gains shows the same list.
8. Gear: put Arcane Robes (Magic -1) on a Spirit caster: Spirit drops by 1. Set Casts on to Intellect: Intellect drops instead, Spirit comes back. A Tank with Heavy: no Magic penalty.
9. Companion, Features > Spells: the shared section in one column (the old MN pill, search and filter chips are gone from view); the same block, tabs, search and sort; casting opens the phone's tray with Spend N Mana; Mana in Play follows.
10. Companion, Progression: the shared section; quick buttons; take a step: the chooser opens inline under it (no dialog); Decide later; give a step back.
11. Both open at once: a favourite starred, a step taken, a grant chosen, XP changed or Casts on changed on one shows on the other (S2).
12. Companion offline after one online load (cache `arc20-v64`): Spells and Progression still mount.

## Known limits

- The table's rail still redraws the whole panel on every edit. Opening a card, the tier picker and the grant chooser redraw just the section.
- The grant chooser scrolls itself into view after the redraw (a timer). If the Taken group was shut, it opens to show the step being asked about.
- A cast's chat card no longer carries a "3 MN spent" tag on the phone. The cost shows as a tag ("3 MN") and declining or running short is a toast.
- If the class data never loads, the Companion keeps its old Spells and Progression.
- The phone's old Spells and Progression code (renderSpellsPanel, renderSpellFilters, bindSpellsPanel, openSpellTray, renderProgression, renderProgStep, askStepGain, chooseStepGain, bindXpControls, bindProgressionPanel, the step-gain dialog) stays for S12. So do the table's unused `.gainmodal` rules in sheet.css.
