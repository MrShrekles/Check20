"""Rules the game data must keep. Reports; changes nothing.

    python tools/audit/data.py

Each check is one of the user's rulings (.claude/brain/rulings.md) or a shape
the apps rely on. A line starting with "!!" is a break; "ok" is clean.
"""
import io, json, os, re, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.stdout.reconfigure(encoding="utf-8")

def load(name):
    return json.load(io.open(os.path.join(ROOT, "data", name), encoding="utf-8"))

def listed(d):
    return d if isinstance(d, list) else next((v for v in d.values() if isinstance(v, list)), [])

bad = 0
def report(title, problems):
    global bad
    if problems:
        bad += len(problems)
        print(f"!! {title}: {len(problems)}")
        for p in problems[:15]:
            print("     ", p)
        if len(problems) > 15:
            print("      ...")
    else:
        print(f"ok {title}")

# A monster's two checks sum to its PL.
for f in ("monsterbook.json", "monsterbase.json"):
    report(f"{f}: physical + mental = PL", [
        f"{m.get('name')}: PL {m['pl']}, checks {m.get('check_physical', 0)} and {m.get('check_mental', 0)}"
        for m in listed(load(f)) if isinstance(m.get("pl"), (int, float))
        and (m.get("check_physical") or 0) + (m.get("check_mental") or 0) != m["pl"]])

# Every item has a known origin, in Title Case; none is Life.
ORIGINS = {"Pure", "Arcane", "Tech", "Crystal", "Nature", "Vozian", "Chrono", "Chaos", "Elemental", "Dragon", "Divine", "Malform", "Death", "Void"}
for f in ("weapons.json", "armor.json", "items.json", "enchanted.json"):
    report(f"{f}: every entry has a known origin", [
        f"{x.get('name')}: {x.get('origin')!r}" for x in listed(load(f))
        if not x.get("origin") or any(o.strip() not in ORIGINS for o in x["origin"].split(","))])

# Class steps: the list order is the intended order (ruled 2026-12-01), so the
# numbers follow it; at most two opening steps; a numbered feature (II, III...)
# never comes before a lower one of the same name.
ROMAN = {"II": 2, "III": 3, "IV": 4, "V": 5, "VI": 6, "VII": 7, "VIII": 8, "IX": 9, "X": 10}
def rank(name):
    m = re.match(r"^(.*\S)\s+(II|III|IV|V|VI|VII|VIII|IX|X)$", (name or "").strip())
    return (m.group(1), ROMAN[m.group(2)]) if m else ((name or "").strip(), 1)
problems = []
for key, entries in load("class-new.json")["classes"].items():
    for e in (entries.values() if isinstance(entries, dict) else entries):
        for kind in ("path", "talent"):
            steps = [s.get("step") for s in (e.get(kind) or {}).get("steps", [])]
            if any(not isinstance(s, int) for s in steps):
                problems.append(f"{key} {kind} {e.get('name')}: a step has no number")
            elif steps != sorted(steps):
                problems.append(f"{key} {kind} {e.get('name')}: numbers do not follow the list {steps}")
            elif steps.count(0) > 2:
                problems.append(f"{key} {kind} {e.get('name')}: {steps.count(0)} opening steps")
            ranks = [rank(st.get("name")) for st in (e.get(kind) or {}).get("steps", [])]
            for i, (base, n) in enumerate(ranks):
                later = [m for b, m in ranks[i + 1:] if b == base and m < n]
                if later:
                    problems.append(f"{key} {kind} {e.get('name')}: {base} {n} comes before {base} {later[0]}")
report("class-new.json: steps in order", problems)

# Glossary: no duplicate terms inside a section, nothing the rulings removed.
gl = load("glossary.json")
seen, dup = set(), []
for e in gl:
    k = (e.get("category"), e.get("term"))
    if k in seen:
        dup.append(f"{k[1]} ({k[0]})")
    seen.add(k)
report("glossary.json: no duplicate terms", dup)
GONE = {"Reaction", "Loud", "Surprise", "Bolster", "Drink Something", "Grab or Hold", "Surprise Turn", "Evil Banishment", "Raise upon Death"}
report("glossary.json: removed terms stay removed", [e["term"] for e in gl if e.get("term") in GONE])

# The manifest has a version, and the Companion's cache has a number.
man = io.open(os.path.join(ROOT, "data", "manifest.json"), encoding="utf-8").read()
report("manifest.json: has a version", [] if re.search(r'"version": "[0-9a-f]+"', man) else ["no version"])
sw = io.open(os.path.join(ROOT, "companion", "service-worker.js"), encoding="utf-8").read()
m = re.search(r"arc20-v(\d+)", sw)
report("service-worker.js: cache version", [] if m else ["no arc20-vNN"])
if m:
    print(f"   Companion cache is arc20-v{m.group(1)}")

print(f"\n{bad} break(s)" if bad else "\nall clean")
