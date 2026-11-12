import os, re, sys, urllib.parse

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")).replace("\\", "/")
SKIP_DIRS = {".git", "node_modules", "shek-forge", "_archive", ".claude", ".vscode"}
TEXT_EXT = {".html", ".js", ".mjs", ".css", ".json", ".toml", ".webmanifest", ".md", ".csv", ".txt", ".rules"}
CODE_EXT = {".html", ".js", ".mjs", ".css", ".json", ".toml", ".webmanifest"}

files = []
for d, dirs, fs in os.walk(ROOT):
    rel = os.path.relpath(d, ROOT).replace("\\", "/")
    dirs[:] = [x for x in dirs if x not in SKIP_DIRS and not (rel == "data" and x == ".backups")]
    for f in fs:
        p = (rel + "/" + f) if rel != "." else f
        files.append(p)

# corpus: code files only (docs do not count as a reference)
corpus = {}
for p in files:
    ext = os.path.splitext(p)[1].lower()
    if ext in CODE_EXT:
        full = os.path.join(ROOT, p)
        if os.path.getsize(full) > 30_000_000:
            continue
        try:
            corpus[p] = open(full, encoding="utf-8", errors="replace").read()
        except OSError:
            pass

lower = {p: t.lower() for p, t in corpus.items()}

def referenced(p):
    base = os.path.basename(p)
    stem = os.path.splitext(base)[0]
    needles = {base.lower(), urllib.parse.quote(base).lower()}
    ext = os.path.splitext(base)[1].lower()
    # images are often built from a name + extension in code: also accept bare stem for data-driven lookups
    hits = [q for q, t in lower.items() if q != p and any(n in t for n in needles)]
    return hits, stem

groups = {"html": [], "js": [], "css": [], "data": [], "asset": [], "other": []}
sizes = {}
for p in files:
    ext = os.path.splitext(p)[1].lower()
    full = os.path.join(ROOT, p)
    sizes[p] = os.path.getsize(full)
    hits, stem = referenced(p)
    if hits:
        continue
    if p.startswith("gaslight/tests/") or p.startswith("gaslight/docs/") or ext == ".md":
        continue
    if ext == ".html": groups["html"].append(p)
    elif ext in (".js", ".mjs"): groups["js"].append(p)
    elif ext == ".css": groups["css"].append(p)
    elif p.startswith("data/"): groups["data"].append(p)
    elif p.startswith("assets/") or p.startswith("downloads/"): groups["asset"].append(p)
    else: groups["other"].append(p)

mode = sys.argv[1] if len(sys.argv) > 1 else "summary"
for g, lst in groups.items():
    tot = sum(sizes[p] for p in lst)
    print(f"== {g}: {len(lst)} unreferenced by filename, {tot/1e6:.1f} MB")
    if g == "asset" and mode == "summary":
        by = {}
        for p in lst:
            k = "/".join(p.split("/")[:2])
            a = by.setdefault(k, [0, 0]); a[0] += 1; a[1] += sizes[p]
        for k, (n, s) in sorted(by.items(), key=lambda x: -x[1][1]):
            print(f"   {k}: {n} files, {s/1e6:.1f} MB")
    else:
        for p in sorted(lst):
            print(f"   {p}  ({sizes[p]/1000:.0f} KB)")
