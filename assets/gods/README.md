# God pictures

Drop a picture here named after the god, such as `Aether.webp` or `the-weaver.jpg`. Case, spaces and dashes don't matter. Then run:

    python tools/god-images.py

That writes `art.json` in this folder, which the Gods page reads. It also lists any file whose name matches no god.

- Shape: the card shows it 16:9, cropped to fill. Around 1280 x 720 is plenty.
- Kind: webp is smallest. jpg and png work too.
- A god with no picture shows its initial on a tile the same size.
- For a file whose name can't match, set the god's Image field in the Forge (for example `assets/gods/odd-name.webp`). That wins over the list.
