# Performance & Optimization Roadmap

Measured 2026-10-22 from the working tree. The site is static (no bundler) and Netlify publishes the repo root, so **everything tracked in git is shipped**.

Ordered by payoff per hour. Effort: S = under an hour, M = an afternoon, L = a day or more.

---

## Tier 1 — biggest wins

### P1. Resize and re-encode the images · M · huge win
- 184 tracked images weigh **199 MB**. 71 are over 1 MB. Example: `assets/species/Coyote.jpg` is **4800×2700, 4.1 MB**, and it's shown as a card cover a few hundred pixels wide.
- Task: a one-off Node script (`tools/optimize-images.mjs`, using `sharp`). It writes web copies capped at 1200px on the long edge as WebP (quality ~80), with a JPG fallback only if needed. The originals stay in Dropbox and are untracked, like the PSDs.
- Expect roughly **95% less image weight**: 4 MB covers become 100–200 KB.
- Update references: `species-codex-render.js:118` builds `assets/species/${slug}.jpg`, so either keep the `.jpg` names, or switch the extension in one place.
- Check: species, gods and the front page show every image, and none look soft at L size.

### P2. Stop publishing `data/.backups/` · DONE 2026-10-22
- 150 tracked backup files, **22 MB**, served publicly on Netlify (old versions of the rules data, readable by anyone).
- Done: ignored in `.gitignore`, untracked (the local files are kept), and the Netlify build command deletes them. **If you publish by dragging the folder into Netlify, the build command doesn't run**, so delete or move `data/.backups` before dragging.

### P3. Fix the glossary tooltip pass · DONE 2026-10-22
`scripts/tooltips.js` runs on all 28 pages. For **every element** in the body it tests **all 123 glossary terms**, building a new RegExp each time: about 123 × (number of elements) regex builds on each page load. Problems:
- **Slow:** the cost grows with page size, and it's the main suspect for jank on big pages like the rules reference.
- **Misses content:** it runs once at DOMContentLoaded, before the codex pages render their rows, so most rows never get tooltips anyway.
- **Bugs:** the definition is pasted into `data-tooltip="…"` unescaped, so a quote in a definition breaks the markup. Once a node has been replaced, later terms still test the old text.
- Done: rewritten as described below, and also matches **capitalised terms only**, so everyday words (help, light, small) stay plain. It skips headings, buttons, links and toolbars, and skips the Glossary page itself. The tooltip got the deco look plus a dotted underline. Original task: build **one** combined regex (`\b(term1|term2|…)\b`, longest terms first) and walk text nodes with a `TreeWalker`, skipping the header, nav, inputs and buttons. Escape the attribute text, and re-run on newly rendered rows (call it from the codex render functions, or use a MutationObserver with a debounce).

### P4. Header load order · DONE 2026-10-22 (component kept)
Today the site chrome arrives late:
- `header.js` fetches `components/header.html` after DOMContentLoaded, and also injects `styles/header.css` and the Limelight / Josefin fonts. The header's styles and fonts only start loading after the script runs, so the header pops in unstyled, then restyled, then re-fonted.
- `sidebar.js` fetches `components/sidebar.html` (**30 KB**) the same way on every page.
- The fonts load in two separate requests: Playfair from a `<link>` in each page, the deco fonts from `header.js`.

Done: header, sidebar and footer now start downloading as soon as their script runs, instead of after every deferred script on the page. Fonts and a loading screen weren't needed. Original notes: keep the header as **one shared component** (edit it once, every page updates). Don't paste it into 28 pages. Fix the *load order* inside `header.js` instead:
- **Start the fetch immediately:** fetch `components/header.html` as soon as the script runs, and only *insert* it once the placeholder exists. Today the fetch doesn't even start until DOMContentLoaded. Same for `sidebar.js`.
- **Move the font request earlier:** have `header.js` add the deco fonts at the top of the file (it already injects them; the issue is only how late the script runs), or fold them into the one Google Fonts `<link>` the pages already have, as a one-time edit.
- **Reserve space:** keep the `#header-placeholder` min-height (already done), so nothing jumps when the header arrives.

---

## Tier 2 — solid improvements

### P5. Lazy-load images · DONE 2026-10-22
Done. The big one: the species codex put every cover photo (up to 4 MB each) inside the hidden row details without `loading="lazy"`, so the browser downloaded all ~169 of them on page load. Now they load when a row opens. Same fix for gear and spell art, the companion species picker, and the lore, reference and tables images; the front-page splash is marked high priority. Original notes: only 5 places use `loading="lazy"`; **28 `<img>` tags** in the HTML don't. Add `loading="lazy" decoding="async"` to anything below the first screen, plus `width`/`height` attributes so the page doesn't jump while they load.

### P6. Stop scripts from blocking the first paint · S
These load without `defer` and hold up rendering: `codex-ui.js` (7 pages), `origin-colors.js`, `spells.js`, `gear.js`, `monsterbook.js`, `monster-builder.js`, `gods.js`, `hexgen.js`, `arc-vocab.js` and others. Most only act on DOMContentLoaded anyway.
- Task: add `defer`, keeping each page's existing script order. Check pages where inline `onclick=` handlers call these functions (monster.html), which still work with `defer` because a click can't happen before load.

### P7. Cache headers on Netlify · PARKED (needs a sit-down)
Netlify's default is `max-age=0, must-revalidate`, so every page view re-asks the server about every image, script and stylesheet.
- Task: in `netlify.toml`, set long caching for `/assets/*` (`max-age=31536000, immutable`; this requires renaming a file when you change it, which P1's script can handle with a content hash), and a short `max-age=300` for `/styles/*` and `/scripts/*`. Leave `/data/manifest.json` at 0 as it is now.

### P8. A small prebuilt search index · M
The first search in the sidebar downloads **9 full data files (~1.9 MB, including `class-new.json` at 884 KB)** just to search names and short descriptions.
- Task: a script (or a Shek-Forge export step) writes `data/search-index.json` with only `{name, sub, desc (trimmed), label, page}`. That's likely about 100 KB. `buildSbIndex()` then fetches one file.

### P9. `class-new.json` · NO CHANGE NEEDED
Measured: 884 KB on disk, but it's served compressed at **~99 KB** (brotli), and minifying would save only ~4 KB of that. It's fetched only where needed and cached after. Not worth risking the ~10 scripts that read it. Original idea: it's the largest data file and is loaded by about 10 scripts. Check for duplicated text, unused fields, or editor-only metadata that pages never read. Consider splitting it: the codex list needs much less than the full class detail.

---

## Tier 3 — housekeeping and polish

- **P10. Use the companion's offline caching for the rulebook (L).** The companion pages already register a service worker. Give the rulebook a cache-first worker for styles, scripts, fonts and data, so repeat visits and table use with bad wifi load instantly. Do this *after* P7, so the two caching layers don't fight.
- **P11. Retire dead CSS — DONE 2026-10-22.** Removed about 140 rules for classes nothing uses (the old header, old generators, charsheet leftovers, monster form bits), deleted `front.css` and `union.css` (nothing loaded them), stripped the per-page toolbar looks the codex skin overrides, and merged the search/count sizing that curse, vehicles and class-codex each copied. Stylesheets went from 340 KB to 305 KB. **Still open:** `main.css`'s global `nav`, `details`/`summary` and `button` rules are what every page fights against. Changing them affects the whole site, so it needs a screenshot pass first.
- **P12. Global `button` scale on hover (S).** `main.css` scales *every* button by 1.1 on hover. That repaints neighbours and is why so many files carry `transform: none !important`. Scope it to the few buttons that want it.
- **P13. Lighthouse baseline (S).** Run Lighthouse on index, species, monster and spellcasting before and after Tier 1, and record the scores here, so the work has numbers attached.
- **P14. Untracked clutter (S).** `.claude/worktrees/` shows as untracked, so add it to `.gitignore` so it never gets committed and published.

---

## Suggested order
1. **P2 and P14** (minutes; stops shipping junk)
2. **P13** (baseline numbers)
3. **P1** (the giant win)
4. **P6 and P5** (quick)
5. **P4**
6. **P3**
7. **P7**
8. **P8 and P9**
9. **P11 and P12**
10. **P10**
