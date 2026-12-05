# Check20 Rulebook Project

Loaded at the start of every session. Keep it short. Detail lives in `.claude/brain/`.

## Orientation

- The plan: `ROADMAP.md` (only one; terse on purpose). Start at section 1. The plan before 2026-12-05 is history: `docs/history/`.
- The brain: `.claude/brain/`. Read `now.md` first (work in flight). `map.md` where things live, `pitfalls.md` machine and repo traps, `rulings.md` what the user has ruled and where each rule lives in code, `log.md` lessons learned.
- Commands: `/next` does the top open roadmap item. `/audit` runs the checks in `tools/audit/`.
- Open build jobs have specs: `docs/plans/build-specs.md`. Follow the spec; if the code no longer matches it, stop and say so.
- Tests: `cd gaslight && npm run verify`.

## Hard rules

- Never touch the `Rulebook Project Clone` folder.
- Never push or publish. A live campaign runs on the published site.
- Rulings belong to the user. Settled ones are in `.claude/brain/rulings.md`; open ones in ROADMAP section 2. If a job needs one that is not settled, skip it and say so. When the user rules, add the line to `rulings.md`.
- Do not edit `firestore.rules` (batch 16 only) or anything under `_archive/`.
- Art is never deleted or moved out. Find a use for it.

## How to work here

- Usage is tight: work inline, no subagents unless asked, short plain reports, no browser checks unless pivotal.
- Auto-commit (user, 2026-12-01): hooks in `.claude/settings.json` run `tools/autocommit.py` at session start and after every turn. It commits anything untouched for 2 hours in this repo and `shek-forge/`, never pushes, and reports the rest. When the session-start report lists uncommitted or left-alone files, tell the user in a line.
- Committing is fine and wanted; commit when a job is done, plain sentence as the subject. Run `git status` first: files you did not change may belong to another session running at the same time, so commit your own paths and leave those.
- Words: Narrator (never GM), Companion, Off-Action, Armor (never Armour), ft. Never "Fumble": say "Critical Failure" or "Fail+". No em dashes in UI text or docs.
- UI: tight overall; rolls and attack cards get room; chat is soft and easy to read.
- Shared logic lives once in `scripts/check20/`. Never write a rule twice.
- CSS colours, spacing and corners come from `styles/tokens.css` variables. Tests enforce it.
- Keep each file's line endings (most are CRLF). Use `tools/edit.py` for scripted edits.

## Keep the brain alive

Before you start a job, write one line in `.claude/brain/now.md` saying what you are doing. When you finish, remove it. If you must stop early, leave the line and say what state the work is in and what comes next. These are the rules' only copy; do not repeat them in ROADMAP.md or notes.

When a session learns something a later session would otherwise rediscover (a trap, a fix that took three tries, where a thing really lives), add one dated line to `.claude/brain/log.md`. When a log line proves durable, move it into `map.md` or `pitfalls.md` and delete it from the log. Keep ROADMAP.md terse: tick in place, one line per item.
