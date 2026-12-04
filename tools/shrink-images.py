"""Web copies of the site's images (spec S12). Needs Pillow: pip install Pillow

    python tools/shrink-images.py          make what is missing or out of date
    python tools/shrink-images.py --force  make every copy again

For every image under assets/ over 400 KB, and every image in assets/species
(whatever its size, so the species pages can always use the web copy), this
writes assets/web/<same path>.webp: at most 1200 px on the long side.

Photos and paintings: smooth resize, lossy WebP at quality 82.
Pixel art (256 colours or fewer): nearest-pixel resize and lossless WebP, so
the pixels stay hard.

The originals are never touched, moved or deleted (art stays). A copy is
skipped when it is newer than its original, so a re-run only does new work.
"""
import os, sys

try:
    from PIL import Image, ImageOps
except ImportError:
    sys.exit("Pillow is not installed: python -m pip install --user Pillow")

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ASSETS = os.path.join(ROOT, "assets")
WEB = os.path.join(ASSETS, "web")
EXTS = (".png", ".jpg", ".jpeg", ".gif", ".webp")
BIG = 400_000
LONG = 1200
ALWAYS = {"species"}  # folders whose every image gets a copy
# Shown full width, so a bigger copy: path under assets/ to its long side.
WIDE = {"images/frontsplash.jpg": 2000}

def targets():
    for d, dirs, fs in os.walk(ASSETS):
        if os.path.abspath(d).startswith(WEB):
            dirs[:] = []
            continue
        top = os.path.relpath(d, ASSETS).replace(os.sep, "/").split("/")[0]
        for f in fs:
            if not f.lower().endswith(EXTS):
                continue
            p = os.path.join(d, f)
            if top in ALWAYS or os.path.getsize(p) > BIG:
                yield p

def web_path(src):
    rel = os.path.relpath(src, ASSETS)
    return os.path.join(WEB, os.path.splitext(rel)[0] + ".webp")

def shrink(src, dst):
    im = Image.open(src)
    im = ImageOps.exif_transpose(im)
    pixel = im.mode in ("P", "L", "1") or (im.convert("RGBA").getcolors(256) is not None)
    im = im.convert("RGBA" if ("A" in im.getbands() or im.mode == "P") else "RGB")
    w, h = im.size
    cap = WIDE.get(os.path.relpath(src, ASSETS).replace(os.sep, "/"), LONG)
    k = min(1.0, cap / max(w, h))
    if k < 1:
        im = im.resize((max(1, round(w * k)), max(1, round(h * k))), Image.NEAREST if pixel else Image.LANCZOS)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if pixel:
        im.save(dst, "WEBP", lossless=True, method=6)
    else:
        im.save(dst, "WEBP", quality=82, method=6)
    return pixel

def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    force = "--force" in sys.argv
    before = after = made = 0
    rows = []
    for src in sorted(targets()):
        dst = web_path(src)
        if not force and os.path.exists(dst) and os.path.getmtime(dst) >= os.path.getmtime(src):
            continue
        try:
            pixel = shrink(src, dst)
        except Exception as e:  # a file Pillow cannot read is reported, not fatal
            rows.append((os.path.relpath(src, ROOT), "FAILED", str(e)[:40], ""))
            continue
        a, b = os.path.getsize(src), os.path.getsize(dst)
        before += a; after += b; made += 1
        rows.append((os.path.relpath(src, ROOT).replace(os.sep, "/"), f"{a/1e6:.2f} MB", f"{b/1e3:.0f} KB", "pixel" if pixel else ""))
    for r in rows:
        print(f"{r[0]:60} {r[1]:>10} -> {r[2]:>8} {r[3]}")
    if made:
        print(f"\n{made} copies: {before/1e6:.1f} MB -> {after/1e6:.1f} MB")
    else:
        print("Every web copy is up to date.")

if __name__ == "__main__":
    main()
