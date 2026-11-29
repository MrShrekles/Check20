# S1: token art and the stored-images gallery (2026-11-17)

A token can wear a picture. Settings has a gallery of everything stored in this browser. Spec S1, rulings R14 and "the art controls need room".

Where things are
- `gaslight/scripts/tokenart.js`: pure numbers (fit, zoom, shift, shrink size, who uses which image). Tested in `tests/s1-token-art.test.mjs`.
- `gaslight/scripts/tokenartpanel.js`: shrink to 256 px (WebP, PNG fallback), keep in the map store (`putMap`, kind `token`), and the Picture panel down the right side of the map.
- `gaslight/scripts/tokenedit.js`: the Picture button in token settings (map tokens, Narrator only).
- `gaslight/scripts/render.js`: the disc is clipped to the picture, under the ring, pips and badges; the picture replaces the mark.
- `gaslight/scripts/scenes.js`: a picture dropped on a token goes to the token (`tokenUnder`), not to a new scene.
- `gaslight/scripts/gallery.js` and Settings, "This table", "Stored images".
- The token carries `it.art = { key, w, h, zoom, dx, dy }`. Bytes stay in IndexedDB. Another screen without the image draws the plain disc (said in the panel).

Not done: undo for setting a picture; pictures on the party's minion cards (the Picture button is for tokens on the map only).

Book pictures (2026-11-28): a monster dropped from the book wears the picture named in its `art` field in `data/monsterbook.json`. Write a path from the site's root, such as `assets/monsters/ghoul.png` (a web address works only if that site lets other pages read the file). `loadBookArt()` in `tokenartpanel.js` shrinks and stores it like a chosen picture, one stored image per path; offline, the stored copy is used. Like any token picture it shows only in this browser: players' screens draw the plain disc.

Check by hand
- [ ] Fill `art` for one monster in the Forge, drop that monster: its token wears the picture; Ctrl+Z and Ctrl+Y keep it. A wrong path places a plain token and says so.
- [ ] Select a token, open its settings, press Picture: a panel opens down the right side with a preview. Choose a picture: it shows in the disc and on the map token, under the ring.
- [ ] Drag inside the preview and the picture slides; the zoom slider and Reset work; the map token follows live.
- [ ] Drop an image file straight onto a token on the map: it takes the picture and no new scene appears. Drop one on empty map: a scene as before.
- [ ] Remove takes it off. Reload the page: the picture is still there.
- [ ] Settings, Stored images: the list shows the picture with its size and "1 token". Delete unused leaves it alone while a token wears it; take it off the token and it is offered. A used image asks before it is deleted.
- [ ] A token with a picture still shows conditions, health ring and the turn glow. A Prone or Invisible token still looks right.
- [ ] Light theme: the panel and gallery read.
