"""Words the project never uses, where a person can read them.

    python tools/audit/words.py            a count per file, then a total
    python tools/audit/words.py -v         every hit with its line

Looks for: "Fumble", "GM" as a word, "Armour", "Colour" (any form), and em dashes. In scripts it only
looks inside quoted strings and templates (comments are left alone, and so are
code names such as the `armour` enum, which stays by design). In HTML, Markdown
and JSON data it looks at the whole line.

Reports only. It under-reports strings split across lines and over-reports a
quoted word inside a comment: read a hit before changing it.
"""
import io, os, re, sys

sys.stdout.reconfigure(encoding="utf-8")   # the Windows console is cp1252

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SKIP_DIRS = {".git", "node_modules", "_archive", "shek-forge", "downloads", ".backups", "tests", "notes", "__pycache__", ".claude"}
SKIP_FILES = {"search-index.json", "words.py", "plan-archive-2026-11-12.md"}
CODE = (".js", ".mjs")
TEXT = (".html", ".md", ".json")

class Colour:
    """Colour, colours, coloured, coloring... Color is the word (ruled 2026-12-16). A lower-case
    word alone in quotes ('colour', 'colours') is a stored key and is allowed."""
    rx = re.compile(r"\b[Cc]olour(?:s|ed|ing)?\b")
    def search(self, text):
        for m in self.rx.finditer(text):
            a, b = m.span()
            keyed = m.group(0)[0] == "c" and 0 < a and b < len(text) and text[a - 1] == text[b] and text[a - 1] in "'\"`"
            if not keyed:
                return m
        return None

RULES = [
    ("Fumble", re.compile(r"\bfumble", re.I)),
    ("GM", re.compile(r"\bGMs?\b")),
    ("Armour", re.compile(r"\bArmour")),          # capitalised: user-facing; the lower-case enum is code
    ("Colour", Colour()),                         # the word is Color; saveColours-style code names do not match \b
    ("em dash", re.compile("—")),
]
STRING = re.compile(r"""'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`""")
verbose = "-v" in sys.argv

def strings_of(line):
    s = line.strip()
    if s.startswith(("//", "*", "/*")):
        return ""
    return " ".join(STRING.findall(line.split(" // ")[0]))

total = {}
for dirpath, dirs, files in os.walk(ROOT):
    dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
    for f in files:
        if f in SKIP_FILES or not f.endswith(CODE + TEXT):
            continue
        path = os.path.join(dirpath, f)
        rel = os.path.relpath(path, ROOT).replace("\\", "/")
        if rel in ("CLAUDE.md", "ROADMAP.md", "docs/history/ROADMAP-to-2026-12-05.md"):  # they name the banned words to ban them
            continue
        try:
            lines = io.open(path, encoding="utf-8").read().split("\n")
        except (UnicodeDecodeError, OSError):
            continue
        hits = []
        for n, line in enumerate(lines, 1):
            look = strings_of(line) if f.endswith(CODE) else line
            for name, rx in RULES:
                if rx.search(look):
                    hits.append((n, name, line.strip()[:110]))
        if hits:
            total[rel] = hits

count = 0
for rel in sorted(total, key=lambda r: -len(total[r])):
    hits = total[rel]
    count += len(hits)
    kinds = sorted({h[1] for h in hits})
    print(f"{len(hits):4}  {rel}  ({', '.join(kinds)})")
    if verbose:
        for n, name, text in hits:
            print(f"        {n}: [{name}] {text}")
print(f"\nTOTAL {count} lines in {len(total)} files")
