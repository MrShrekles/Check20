# Fix: character creation (2026-11-12)

From the user's hand test: "Character creation, next button on top always. The cards are a bit bulky. There is no images for species, I put a lot of work into those."

The user was on the table's creator (`gaslight/scripts/creator.js`): the Companion's own wizard (`companion/create-char.html` with `scripts/create-char.js`) already has a fixed footer and species pictures. The card chooser is shared (`optionGridHtml` in `scripts/check20/sheet/sections/features.js`), so the slimmer cards and the pictures also reach the Features species drill in both apps. Not run in a browser: see the list below. Tests: `gaslight/tests/fix-creation.test.mjs` (54 checks).

## What changed

- **Next always in reach.** The creator draws a head first: the step strip, then Cancel / Back / Next, then the message that stops Next. It is `position: sticky` at the top of the rail panel on a solid background, so however long a step scrolls, Next is on screen, and a refused Next says why where the button is. The bottom bar is gone (it is the same bar, moved).
- **Slimmer cards.** Card padding 4 px top and bottom instead of 8; the text under a card is two lines at 10 px (was four lines at 10.5 px, and on the table's creator it was not clamped at all, since the clamp only applied inside the Features section); the sentence is cut at 140 characters (was 200). On the Companion: 44 px minimum card height (was 52; still over 40), three lines of text (was six), and two columns from 560 px wide.
- **Species pictures.** Each species card shows its picture at its side (52 px on the table, 64 px on the phone), lineage and option cards do not. The chosen species' details in the creator open with the picture (up to 220 px tall). A picture that fails to load removes itself, so a species without art is a plain card.

## The filename rule

`scripts/check20/speciesart.js`. A species name and each file name are reduced to one key: accents dropped (NFKD), lower case, a bracketed part dropped, apostrophes dropped, any other run of non-letters a hyphen. The listed file whose key matches is used with its exact spelling (`Shadowraith.jpg`, `ashen.jpg`, `Rotjäger.jpg`, `Silent Guardians.jpg` for "Silent Guardians (Jesha)", `coinerr.jpg` for "Coin'err", `Avutie.jpg` for "Avuţie"). With no listed file the guess is `<key>.jpg`, so a new picture saved under that name shows without a code change.

`SPECIES_ART` is the list of image files in `assets/species/`, spelled as git has them (a case-sensitive host serves those spellings; Windows does not care). The five untracked files (`Acid.jpg`, `Equinor.jpg`, `Infernalstone.jpg`, `Shujaa-Ash-Mane.jpg`, `haunted.jpg`) are listed as they are on disk. Add a name there when a picture is named differently from its species' key. The URL is built from the module's own location, so it is right from `gaslight/table.html` and `companion/*.html` alike.

The website codex (`scripts/species-codex-render.js`, not touched) guesses `assets/species/<slug>.jpg` with a slug that keeps case-sensitivity and turns accents into hyphens (`rotj-ger`), so on a case-sensitive host it misses the capitalised and accented files. The Companion's own wizard (`scripts/create-char.js`, which has the user's uncommitted edits, so not touched) uses the same guess. Both could switch to this module later.

## Species with no picture (47)

Howler, Mandrill, Direback, Kivuli, Mwendokasi, Paka Long Hair, Armadaran, Curlbane, Damreth, Leporidae, Molefolk, Oposhka, Ornithian, Quillkin, Rakkari, Sciurian, Camelon, Elephantine, Roxodon, Kangarans, Wombarn, Savra, Tsukara, Aquatic, Blue, Gold, Neutral, Wild, Elemental, Uncanny, Flamebeard, Highstone, Chronal Wardens (Chronus), Emissary (Zuinmuir), Librarians (Signessen), Resonance (Dumda), Mindstone, Hollowhost, Eternal Worm, Vespkin, Mantkin, Lepkin, Blattkin, Odokin, Phaskin, Orthokin, Myriakin.

Pictures that match no species (perhaps an old name; rename the file or add the species): `alpha.jpg`, `mono-grito.jpg` (Howler?), `mountain-orc.jpg`, `papio.jpg` (Mandrill?), `Sash.png`, `sov.jpg`, `Svarthel.jpg`. `shackleborn.jpg` and `Empyreans.jpg` are used by "Shackleborn (Brakkus)" and "Empyreans (Exembar)".

## Companion

`speciesart.js` is new and imported by the shared Features section, so it is in PRECACHE; the pictures are not (they are large) and load on demand when a card shows them. Cache `arc20-v74` (was v73), for that and the changed `features.js` and `features.css`.

## Files

New: `scripts/check20/speciesart.js`, `gaslight/tests/fix-creation.test.mjs`, this note. Changed: `scripts/check20/sheet/sections/features.js` (`art` on species items, `artImgHtml`, the card markup), `gaslight/scripts/creator.js`, `gaslight/styles/sheet.css`, `styles/sheet/features.css`, `companion/service-worker.js`.

## Check by hand

1. Table, new character: the step strip, Cancel, Back and Next sit at the top of the panel; scroll a long step (Path & Talent with a path open, Details): they stay put, nothing shows through behind them.
2. Press Next with nothing chosen: the message shows under the buttons, at the top.
3. Class, Path and Talent cards: shorter than before, two lines of text, full text on hover; more fit on screen.
4. Species: lineages (no pictures), then species cards two to a row with a picture at the side; Shadowraith, Ashen, Devourer, Rotjäger, Tărie, Silent Guardians (Jesha), Coin'err all show theirs; a species with no picture (Howler) is a plain card with no broken-image mark.
5. Choose a species: its details open with the picture on top; one with no picture opens without a gap.
6. Light theme: the pinned head is opaque and readable.
7. Table, Features tab, Species chooser: the same species cards with pictures.
8. Companion, Features > Class > Species: one column, a 64 px picture beside each species, cards at least 44 px tall; turned sideways or on a tablet (560 px and up) two columns.
9. Companion offline after one online load (cache `arc20-v74`): Features still opens; pictures seen before may show from the browser cache, unseen ones are simply absent.
10. On the live site (case-sensitive host): Shadowraith.jpg and ashen.jpg both load.

## Not done

- The Companion's own creation wizard (`scripts/create-char.js`) was not changed: it has the user's uncommitted edits. Its Next is already in a fixed footer and its species cards already have pictures (by the codex's guess, see above).
- The five untracked pictures and the three modified ones in `assets/species/` are the user's; not touched. Until the untracked ones are committed they will not be on the live site.
