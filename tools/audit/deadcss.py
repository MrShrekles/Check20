import os, re, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")).replace("\\", "/")
SKIP = {".git", "node_modules", "shek-forge", "_archive", ".claude", ".backups", "vendor"}

code = []
css_files = []
for d, dirs, fs in os.walk(ROOT):
    dirs[:] = [x for x in dirs if x not in SKIP]
    for f in fs:
        p = os.path.join(d, f)
        ext = os.path.splitext(f)[1].lower()
        if ext in (".html", ".js", ".mjs"):
            if "tests" in p.replace("\\", "/").split("/"):
                continue
            try: code.append(open(p, encoding="utf-8", errors="replace").read())
            except OSError: pass
        elif ext == ".css":
            css_files.append(p)
# data json can carry class names in html strings; include small ones
for f in os.listdir(os.path.join(ROOT, "data")):
    p = os.path.join(ROOT, "data", f)
    if f.endswith(".json") and os.path.getsize(p) < 20_000_000:
        code.append(open(p, encoding="utf-8", errors="replace").read())
big = "\n".join(code)
words = set(re.findall(r"[A-Za-z_][\w-]*", big))
# prefixes used in template building like `c20-${x}` or 'tag-' + x
dyn = set(re.findall(r"([A-Za-z_][\w-]*-)(?:\$\{|['\"`]\s*\+)", big))

def strip(css):
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    return css

tot_rules = tot_dead = 0
rows = []
detail = {}
for p in sorted(css_files):
    rel = os.path.relpath(p, ROOT).replace("\\", "/")
    css = strip(open(p, encoding="utf-8", errors="replace").read())
    lines = css.count("\n") + 1
    # selectors: text before each {
    sels = re.findall(r"([^{}]+)\{", css)
    names = {}
    for s in sels:
        s = s.strip()
        if s.startswith("@") or s.startswith("from") or s.startswith("to") or re.match(r"^\d+%", s):
            continue
        for part in s.split(","):
            for kind, n in re.findall(r"([.#])(-?[A-Za-z_][\w-]*)", part):
                names.setdefault(n, 0)
                names[n] += 1
    dead = []
    for n in names:
        if n in words: continue
        if any(n.startswith(pre) for pre in dyn): continue
        if re.match(r"^[0-9a-fA-F]{3,8}$", n): continue
        dead.append(n)
    rows.append((rel, lines, len(names), len(dead)))
    detail[rel] = sorted(dead)

print(f"{'file':52} {'lines':>6} {'names':>6} {'unused':>6}")
for r in sorted(rows, key=lambda r: -r[3]):
    print(f"{r[0]:52} {r[1]:>6} {r[2]:>6} {r[3]:>6}")
print("TOTAL unused names:", sum(r[3] for r in rows), "of", sum(r[2] for r in rows))
if len(sys.argv) > 1:
    for rel in sys.argv[1:]:
        print("##", rel, ":", ", ".join(detail.get(rel, [])))
