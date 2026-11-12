# Check20 Rulebook Project

Loaded at the start of every session. Keep it short. Detail lives in `.claude/brain/`.

## Orientation

- The plan: `ROADMAP.md` (only one; terse on purpose). Start at section 1.1.
- The brain: `.claude/brain/` (`map.md` where things live, `pitfalls.md` machine and repo traps, `log.md` lessons learned).
- Commands: `/next` does the top open roadmap item. `/audit` runs the checks in `tools/audit/`.
- Tests: `cd gaslight && npm run verify`.

## Hard rules

- Never touch the `Rulebook Project Clone` folder.
- Never push or publish. A live campaign runs on the published site.
- Rulings in ROADMAP 1.3 belong to the user. If a job needs one, skip it and say so.
- Do not edit `firestore.rules` (batch 16 only) or anything under `_archive/`.
- Art is never deleted or moved out. Find a use for it.

## How to work here

- Usage is tight: work inline, no subagents unless asked, short plain reports, no browser checks unless pivotal.
- Committing is fine and wanted; commit everything when a job is done. Plain sentence as the subject.
- Words: Narrator (never GM), Companion, Off-Action, Armor (never Armour), ft. Never "Fumble": say "Critical Failure" or "Fail+". No em dashes in UI text or docs.
- UI: tight overall; rolls and attack cards get room; chat is soft and easy to read.
- Shared logic lives once in `scripts/check20/`. Never write a rule twice.
- CSS colours, spacing and corners come from `styles/tokens.css` variables. Tests enforce it.
- Keep each file's line endings (most are CRLF).

## Keep the brain alive

When a session learns something a later session would otherwise rediscover (a trap, a fix that took three tries, where a thing really lives), add one dated line to `.claude/brain/log.md`. When a log line proves durable, move it into `map.md` or `pitfalls.md` and delete it from the log. Keep ROADMAP.md terse: tick in place, one line per item.
