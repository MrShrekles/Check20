---
description: Run the repo health checks and report what drifted
---

Check the repo's health and report. Change nothing unless asked. $ARGUMENTS

1. `cd gaslight && npm run verify`: note module and test file counts, and any failure.
2. `python tools/audit/orphans.py`: files nothing loads. Art under `assets/` is never junk; list it as "unused art" only.
3. `python tools/audit/deadcss.py`: unused CSS names per file. Ignore `downloads/roll20/`.
4. ROADMAP.md: look for items ticked without the work, work done without a tick (compare with `git log --oneline -30`), and counts or version numbers that have gone stale (test file count, Companion cache version).
5. `python tools/audit/words.py`: banned words and em dashes where a person reads them (add `-v` for the lines). Compare the total with the last one in `log.md`; it should only go down.
6. `python tools/audit/data.py`: the data rules (monster checks sum to PL, item origins, step order, glossary). Any `!!` line that is not already in ROADMAP.md (sections 2 or 4) is new drift.

Both scripts match by name and under-report, so grep a hit before calling it dead. Report as a short list: what is fine, what drifted, what you recommend. Add one line to `.claude/brain/log.md` with the date and the headline numbers.
