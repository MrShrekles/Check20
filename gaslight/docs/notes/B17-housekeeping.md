# B17: Housekeeping

Done 2026-11-11, alongside batch 9 (style pass) in the same checkout; the CSS sweep waited for batch 9's commit and was done after it. Written, parsed and tested; nothing checked in a browser.

## Done

| What | Where |
|---|---|
| G6.3: the README split per subsystem. Text moved unchanged; each section kept its heading. The README keeps "Picking this up", "Running it", "Layout" (the module tables) and a new "Where the rest went" index naming every section's file | `gaslight/README.md` (5,190 lines to 337), `gaslight/docs/*.md` (14 new files) |
| Links inside the moved text fixed for their new folder (`../ROADMAP.md`, `notes/...`). No file in the repo links to a README anchor (`README.md#` finds nothing), so nothing else broke | `gaslight/docs/*.md` |
| The "Known to be missing" line about Style's dead end deleted (G3.7, confirmed fixed in batch 14a) | `gaslight/docs/testing.md` |
| File map rows corrected where the README was wrong after S1 to S13 and batches 4 to 14: `order.js`, `tokennote.js`, `journalshare.js`, `journalsync.js`, `rolltray.js`, `placement.js`, `resources.js`, `sheet.js`, `features.js`, `gear.js`, `reorder.js`, `spells.js`, `progression.js`, `stepgain.js`, `bio.js`, `rowcard.js`, `reference.js`, `rulespane.js`. Rows added for modules the table never listed: `arrival.js`, `arrivalspot.js`, `charchip.js`, `charpick.js`, `mood.js`, `npcs.js`, `othergains.js`, `quickbar.js`, `sheethost.js`, `sheetwin.js`, `targeting.js` (in a second table, since their place in the import order was not worked out), and 23 rows for the shared core in `scripts/check20/` | `gaslight/README.md` |
| `npm run keys` writes the hotkey list into `docs/interface.md`, where Hotkeys and its markers now live | `gaslight/tools/keys.mjs` |
| Loyalty bands: already written once since S6 (`scripts/check20/loyalty.js`; `party.js`, `npcs.js`, `bio.js` and `sheetview.js` import it). The one leftover, the paper sheet spelling out "Friendly (+2)" itself, now calls the new `loyaltyText(raw)`. The Narrator page's `LOYALTY_TABLE` in `scripts/narrator.js` is the NPC generator's attitude list (it has "Conflicted" and "Opportunistic"), not the bands, and was left | `scripts/check20/loyalty.js`, `scripts/check20/sheetview.js` |
| `dmg-table` cards converged (JS only): the Narrator page's damage-table roll posts the shared `table` card through `Check20.tableRoll`, one card with every roll and each condition's effect, as the table and the Companion already did (the Companion since S10). It used to post one `dmg-table` card per roll and always rolled a d6. `cards.js` still draws `dmg-table`, for messages already in a room's chat | `scripts/narrator.js` |
| Worktrees: 13 removed (below) | `.claude/worktrees/` |
| Tests | `gaslight/tests/b17-housekeeping.test.mjs`, 112 checks |

### The docs/ layout

| File | Sections |
|---|---|
| `docs/map.md` | How the lighting works; Moving things on the map; Undo; The draw tools; Maps; A scene's own scale; Sharing a map; Layers; Rendering notes; The ruler |
| `docs/isometric.md` | An isometric token is a circle with a shadow; Isometric cells; Off the ground |
| `docs/scenes.md` | Scenes |
| `docs/tokens.md` | A token that is nobody's; Putting somebody on the map; What a condition looks like on the token |
| `docs/party.md` | The party, as a group; The party, and who is in the room |
| `docs/rooms-and-sync.md` | One name for a table; Joining by link; How many people can be in a room; Losing a table, and not; Saving; Next: a shared room, without a bill; The lobby; Firebase rooms; A player's table changes go home |
| `docs/chat-and-rolls.md` | Reactions; The chat is the companion's; Rolls; Rolling |
| `docs/encounter.md` | The order, and who is in it; Conditions that count down |
| `docs/sheet.md` | Counting a rule, versus enforcing one; The sheet; One character; What a step grants; Three things the phone had |
| `docs/companion-bridge.md` | One row, two apps; One rule set; One card, one tray; Check20 rules baked in |
| `docs/interface.md` | Text size; One look; Windows, and the two rivers; The tool rail; Hotkeys |
| `docs/journal.md` | The journal |
| `docs/testing.md` | Testing, with the hand checks and Known to be missing |
| `docs/status.md` | Roadmap (the pointer to ROADMAP.md); The two open questions, answered; Known weak points; Known data issues |

## Worktrees

`git worktree list` had 13 under `.claude/worktrees`. Each was checked: `git status --short` empty, and `git log auth-accounts..<branch>` empty.

Removed, and their branches deleted with `git branch -d` (all fully merged into `auth-accounts`): `agent-a2361cd4800febbc9`, `agent-a319013c733eb4b0c`, `agent-a4f0f27163e712f0e`, `agent-a5f4fa0281c66fff6`, `agent-a6ba0e94a8094891e`, `agent-aae846048c5c730ea`, `agent-ad32db3779bc6ea1f`, `agent-ad5dc74dcda286d3c`, `agent-ae050fc51fb45b317`, `agent-ae07827b122cb59bf`, `agent-ae1250c5f5b10e935`.

Removed after `git worktree unlock`, with `--force`: the two locked empty ones from 2026-11-11, `agent-a6a2861fae89aedb7` and `agent-a97284f934e1c2442`. Both sat on `ed57d18` ("Minorish changes", 2026-08-15), which has no common history with `auth-accounts` or the local `main` but is contained in `origin/main`. **Their branches were kept**: `git branch -d` refuses them as not fully merged, and `-D` is not used. They hold nothing that `origin/main` does not; delete them with `git branch -D worktree-agent-a6a2861fae89aedb7 worktree-agent-a97284f934e1c2442` if you agree.

No worktree is left under `.claude/worktrees`.

## Dead CSS (done after batch 9 finished, be3b45a)

Batch 9 ran at the same time; once it was committed the sweep was done here. Method: every class selector in `companion/styles/*.css`, `gaslight/styles/*.css` and `styles/sheet/*.css` was looked up as a plain substring in every `.js`, `.html` and test file (outside `_archive/`). A name with no hit was then checked for being built from a prefix (`equip-cat-${...}`, `loy-${...}`, `c20-card--${kind}`, `tool-${...}`, `kind-${...}`, `anim-*`, `cat-${...}`, `enc-init-badge--${...}`, `char-role-badge--${...}`); those were kept. A rule went when all its selectors were dead; a dead selector in a live list was taken out of the list. Comments left with nothing under them went too. Brace counts checked; `npm run verify` passes.

| File | Removed |
|---|---|
| `companion/styles/active-sheet.css` (5,467 to about 4,850 lines) | The old modals' leftovers: `.feat-roll-modal`, `.weapon-modal`, `.sp-overlay` (from the right-column drawer list). The old card pieces: `.dice-card-total` (out of the top-card `:is(...)`), `.chat-dmg-table-row .chat-time`. The phone's panels that the shared sections replaced (S5 to S9): `.checks-group*`, `.check-row*`, `.check-adj*`, `.check-mods-grid`, `.item-detail-*`, `.spell-mn-*`, `.spell-search-*`, `.spell-filter*`, `.spell-sort-*`, `.spell-card-row`, `.spell-card-head`, `.spell-fav-btn`, `.spell-list`, `.spell-meta-tags`, `.spell-intents`, `.spell-intent-btns/-name/-tags/-effect`, `.spell-cast-btn*`, `.spell-free-btn`, `.spell-cost--free/--low`, `.step-card*`, `.step-group-*`, `.step-edit-trigger/-form/-title/-desc/-check/-btn--save`, `.cond-dur*`, `.npc-entry`, `.npc-loyalty-row`, `.npc-notes`, `.npc-add-form`, `.feature-badge`, `.roll-label-field input` |
| `companion/styles/narrator.css` | `.scard*` (the old shared-chat roll card), `.jrow-*`, `.gen-search-name/-meta`, `.gen-mon-section-*`, `.enc-type--player/--enemy`, `.field-select`, `.enc-name-col`, `.enc-notes`, `.enc-hp-row`, `.enc-peek-*`, `.enc-stat-peek`, `.nar-roll-*`, `.nar-chat-input-row`, `.nar-settings-panel`, `.gen-drawer` |
| `gaslight/styles/sheet.css` | `.gainmodal`, `.unlocktitle` (the step-grant modal, gone in S9) |
| `gaslight/styles/sidebar.css` | `.modalback`, `.msgtext`, `.pform*`, `.pstatlists*`, `.msg .rcbtn` |
| `gaslight/styles/stage.css` | `#backdropCard .bdsize`, `.bdhint` |
| `gaslight/styles/scenes.css` | `.scmapname`, `.scmapwhere` |
| `gaslight/styles/topbar.css` | `.rbsignin` |

Kept although the scan named them, because they are built at run time or may be: the `c20-*` modifiers, `loy-*`, `anim-*`/`is-anim-*`, `tool-*`, `kind-*`, `cat-*`, `equip-cat-*`, `enc-turn-bar--*`, `cast-role-badge--*`, `presence-dot--*`, `home-join-status--*`, and the state classes (`is-adv`, `is-dis`, `is-locked`, `is-expanded`, `is-collapsed`, `is-confirming`). `.quick-btn`, `.pill-btn`, `.resource-pill` were also kept (only in a hover list; harmless). `companion/styles/create-char.css`, `home.css` and `analytics.css` have a few more candidates (`.guide-prog-*`, `.extra-equip-*`, `.review-sub`, `.home-soon`, `.home-char-label`) that were not swept: the creator and Home were not part of this batch's list.

**Old-name aliases**: not swept, on the coordinator's word: the website has not moved to `tokens.css`, so the aliases still have readers to wait for.

**`dmg-table` cards**: the JS half is above; the CSS half was the dead `.chat-dmg-table-row` rule, now gone. The `dmg-table` case in `scripts/check20/cards.js` stays while old rooms' chat holds such messages.

**Service worker**: `companion/styles/active-sheet.css` and `narrator.css` changed, but only dead rules left them, so `companion/service-worker.js`'s cache version was not bumped; a phone on the old cached copy draws the same.

## G6.1, the Forge data fixes (values not guessed)

Fix these in the Forge; the numbers are the Narrator's.

| Entry | File | Field | Now | Needs |
|---|---|---|---|---|
| Skeleton (`monsterbook.json` index 5) | `data/monsterbook.json` | `pl`, `check_physical`, `check_mental` | `pl: 6`, `check_physical: 6`, `check_mental: 6` | Every other monster's two checks sum to its PL. Either a PL of 12, or two checks that sum to 6 (for example the Zombie is PL 1 with 1/0) |
| Ice Elemental (index 7) | `data/monsterbook.json` | `pl`, `check_physical`, `check_mental` | `pl: 6`, `check_physical: 6`, `check_mental: 6` | the same choice |
| Summon Dragon (`spells.json` index 83) | `data/spells.json` | `effects[0].effect` (the Whisper effect; `range: "Short"`, `target: "Point"`, `duration: "1 minute"`) | `""` | the Whisper tier's rules text. It is the only spell effect with empty text |

Not the same entries, for reference: `monsterbase.json` and `monstertype.json` have a Skeleton base (no PL field; PL comes from mods), and the Necromancer at `monsterbook.json` index 42 has "Summon [[1d4]] PL3 [Skeleton]" in a feature. `data/monsterbook.json` has the user's own uncommitted edits (`[PL]` to `[[PL]]` in feature text), untouched here.

## Rulings needed

- **`isFreeStep` for second opening steps** waits on ruling 10 in `gaslight/ROADMAP.md` section 5, "Second opening step cost": Bannerlord, Boneclad and Demonologist have a second `step: 0` row; `isFreeStep(i)` in `scripts/check20/rules.js` is `i === 0`, so the table charges that row 20 XP. Free like step 0, or 20 XP as now? Once answered, the change is in `isFreeStep` (and `stepIndexOf` callers in `rules.js`, `steps.js`, `sheetview.js`), likely by reading the row's own `step` value rather than its index. Not changed.
- **The two kept branches** above: `git branch -D` them, or keep.

## Noticed, not changed

`docs/testing.md`, "Known to be missing rather than broken", has lines that later work may have answered: "The phone's tray has no Ask before rolling off switch" (batch 14b added a per-device switch), "The phone has no rename for custom resources ... no override for Mana or the casting check" (S7 and S9 added both), and "Conditions with a duration are set only from the token cards' picker" (the group card sets them since 9f4f9d5). Left as written, since this batch moves text rather than rewriting it; worth a look on the next pass.

## Check by hand

- Open `gaslight/README.md` on GitHub or in a Markdown preview: the index links open each `docs/*.md`, and links inside them (to `../ROADMAP.md`, `notes/...`) open.
- `cd gaslight && npm run keys`: it reports keys written to `docs/interface.md`. (It writes LF line endings, as it always did.)
- Narrator page, in a room: roll a damage table twice from the reference grid (2 rolls). One card shows both rolls, with the effect of a condition result, in the Narrator page, at the table and on a phone.
- A paper sheet with contacts still reads "Friendly (+2)" style lines under Loyalty & NPCs.

## Follow-ups 2026-11-11

The creator's and Home's candidates are swept. Each was looked up as a plain substring in every `.html`, `.js`, `.mjs` and `.json` outside `_archive/`, and for a run-time prefix (`guide-${`, `prog-${`, `equip-${`, `extra-${`, `review-${`, `home-${`): no hits but the CSS itself. `extra-equip` appears only inside the ids `roll-extra-equip` and `detail-extra-equip`, which no removed rule selects.

| File | Removed |
|---|---|
| `companion/styles/create-char.css` | `.guide-progression`, `.guide-prog-*` (the old progression list in the class guide), `.extra-equip-*`, `.review-sub` |
| `companion/styles/home.css` | `.home-char-label`, `.home-soon` and its empty "LEGACY" heading |

Kept: their live neighbours (`.guide-sub`, `.detail-equip-add`, `.review-stats`, `.home-char-name`). `analytics.css` was not in this list and was left. Brace counts checked in the tests (`gaslight/tests/followups-2026-11-11.test.mjs`). The Companion's cache went to `arc20-v73` in the same run (for the token note), so phones pick these up too.

Check by hand:

1. Companion, Create Character: walk every step to Review. The class guide, the extra equipment box and the review card look as before.
2. Companion Home: the current character block and the account block look as before.
