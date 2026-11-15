# God Tiers: plan

**Status (2026-11-05): done.** Decisions: tiers are Celestial Beings (0), Gods (2-50), Ascendants (100-200), Important Creatures (300-500), Deceased (999). Ranks 51-99 and 201-299 are gaps, flagged in Alerts. Data re-ranked keeping the existing order: before The Emperor = Gods, The Emperor (100) through Kistar (200) = Ascendants, after Kistar = Important Creatures. Tier list lives in `scripts/god-tiers.js`.

The god's tier is worked out from its `rank`; no new field in gods.json.

## Tiers (user's definitions, 2026-11-05)

| Rank | Tier | Meaning |
|---|---|---|
| 0 | Celestial Beings | Actual galaxies/planets in the night sky. Cannot take form on this world; they make up the universe. Interested only in the gods, cannot perceive any single creature (or so they say). |
| 2–50 | Gods | True power to change the world on a whim or on their death. Words of power never shifting, ever powerful. |
| 100–200 | Ascendants (name TBD) | Fought their way up, may have been born near-mortal; now in the fight for divine dominance. Immortal, many unkillable unless their words are stripped. |
| 300–500 | Powers of Note (name TBD) | Strong in their own right but killable by mortal means, usually by a group or union. |
| 999 | Deceased | (existing) |

**Open questions for the user:**
- Names for the 100–200 and 300–500 tiers.
- 51–99 and 201–299 are undefined. Either they're deliberate gaps (nothing should sit there; flag in Alerts) or each belongs to the tier above/below. Ask.

## Steps

1. **One tier list, shared.** Add `scripts/god-tiers.js` exporting `GOD_TIERS = [{ id, name, min, max, blurb }]` and `godTier(rank)`. The site and the Forge both load it (the Forge serves `/shared/` from scripts already, as with `/shared/origin-colors.js`).
2. **Re-rank the data.** Existing ladder ranks 2–186 must be re-placed: today's 2–50 mostly stay as Gods; everything else needs the user's call. Best done by the user on the God Ranks page (step 3), not by a script. Possible first pass: keep 2–50, map 52–186 into 100–200 proportionally, nothing auto-placed in 300–500.
3. **Forge God Ranks page** (`shek-forge/public/god-ranks.html`): load god-tiers.js; render a tier header (name + blurb) in the ladder at each band boundary; typing a rank or dragging across a header changes the tier. Show the tier name next to each rank. Add a "Gods in a gap" warning row for ranks outside every band.
4. **Alerts**: in `godQCAnalyze` (`shek-forge/public/editor-qc-shared.js`) add "Rank N is outside every tier" if the gaps are meant to stay empty.
5. **Website gods page** (`scripts/gods.js`): change `MAX_RANK: 200` → 500 (line ~517) or colour by tier instead of the gradient; show "Tier · Rank N" on cards (line ~274) and the tree (~382); add a tier filter next to the existing sort; optional tier section headers when sorted by rank, with the blurb.
6. **Narrator** (`scripts/narrator.js` ~3461, ~3512): show the tier name in place of / beside "Rank N".
7. Also check any other `.rank` reader (`grep -rn "\.rank" scripts/`) for assumptions about the 0–200 scale.
