"""Fill the Gods page's picture list from the files in assets/gods/.

    python tools/god-images.py

Drop a picture into assets/gods/ named after the god (any case, spaces or
dashes: "Aether.webp", "the-weaver.jpg"). This matches each file to a god in
data/gods.json the same way the page makes its slugs, and writes
assets/gods/art.json. A god with an `image` set in the Forge keeps that one.

It says which files matched no god, so a typo in a name is easy to find.
"""
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
ART_DIR = ROOT / "assets" / "gods"
GODS = ROOT / "data" / "gods.json"
OUT = ART_DIR / "art.json"   # beside the pictures; data/ is the Forge's
KINDS = {".webp", ".jpg", ".jpeg", ".png", ".avif"}


def slug(s):
    """The same as slug() in scripts/gods.js."""
    return re.sub(r"(^-|-$)", "", re.sub(r"[^a-z0-9]+", "-", s.lower()))


def main():
    gods = json.loads(GODS.read_text(encoding="utf-8"))
    names = {slug(str(g.get("name", "")).strip()): g.get("name") for g in gods if g.get("name")}
    files = sorted(p for p in ART_DIR.glob("*") if p.suffix.lower() in KINDS) if ART_DIR.is_dir() else []
    art, strays = {}, []
    for p in files:
        key = slug(p.stem)
        if key in names:
            # webp beats jpg beats png when there are two of one god
            if key not in art or KINDS_ORDER(p) < KINDS_ORDER(pathlib.Path(art[key])):
                art[key] = f"assets/gods/{p.name}"
        else:
            strays.append(p.name)
    text = json.dumps(dict(sorted(art.items())), indent=2, ensure_ascii=False) + "\n"
    OUT.write_text(text, encoding="utf-8", newline="\n")
    print(f"{len(art)} of {len(names)} gods have a picture. Wrote {OUT.relative_to(ROOT)}.")
    if strays:
        print("No god by these names (check the spelling):")
        for s in strays:
            print("  " + s)


def KINDS_ORDER(p):
    return [".webp", ".avif", ".jpg", ".jpeg", ".png"].index(p.suffix.lower())


if __name__ == "__main__":
    main()
