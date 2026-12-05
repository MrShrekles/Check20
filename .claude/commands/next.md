---
description: Do the top open item in ROADMAP.md, verify, tick it, commit
---

Do the next piece of work from ROADMAP.md. $ARGUMENTS

1. Read `.claude/brain/now.md`. If it lists unfinished work with no session on it, finish that first. Otherwise read ROADMAP.md and pick the first open `[ ]` item in section 1, or the item named above if one was given. Skip anything marked `[B]` or `[P]`, and anything that needs a choice from section 2; say what you skipped and why.
2. Write one line in `now.md`: the date, the item, "in progress". Read `.claude/brain/pitfalls.md`. If the item names a spec (S22.1 is spec S22, step 1), open `docs/plans/build-specs.md` and follow that spec's steps; `docs/plans/paper-play-design.md` has the why. Otherwise open only the notes file the item points to, not the archive.
3. Find the cause before changing code. Put shared logic in `scripts/check20/`. Add tests for new pure functions (rule tests go in `gaslight/tests/rulings.test.mjs`). Edit with `tools/edit.py`, then check `git diff --stat`.
4. Run `cd gaslight && npm run verify`. If it fails after one fix attempt, stop and report.
5. Tick the item in ROADMAP.md in place. If the work needs more than a line of explanation, write a notes file under `gaslight/docs/notes/` with a short check-by-hand list.
6. Add a line to `.claude/brain/log.md` if you learned something a later session would have to rediscover.
7. Remove your line from `now.md`. Commit your own files with a plain sentence as the subject (files you did not touch may be another session's). Do not push.
8. Report in a few plain lines: what changed, what to check by hand, what is next.
