/* S1: token art and the stored-images gallery.
 *
 *   node tests/s1-token-art.test.mjs
 *
 * tokenart.js is pure: how a picture sits in the disc, how small it is shrunk
 * to, who uses which stored image. The page parts (the panel, the drop, the
 * gallery, the renderer) are wiring, checked by reading the files; the screens
 * are on the list in docs/notes/s1-token-art.md.
 */

import {
  ART_MAX, ZOOM_MIN, ZOOM_MAX, cleanArt, makeArt, fitSize, artRect, imageUsage, unusedKeys, usedByText,
} from '../scripts/tokenart.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const read = p => { try { return readFileSync(join(here, '..', '..', p), 'utf8'); } catch { return ''; } };

let pass = 0, fail = 0;
const fails = [];
const is = (actual, expected, what) => {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
};
const ok = (cond, what) => { if (cond) pass++; else { fail++; fails.push(what); } };

/* ---- the art on a token ---- */
is(cleanArt(null), null, 'no art is no art');
is(cleanArt({ w: 10 }), null, 'art with no key is not a picture');
is(makeArt('m1', 200, 100), { key: 'm1', w: 200, h: 100, zoom: 1, dx: 0, dy: 0 }, 'new art is centred at zoom 1');
is(cleanArt({ key: 'k', w: 5, h: 5, zoom: 99, dx: 9, dy: -9 }), { key: 'k', w: 5, h: 5, zoom: ZOOM_MAX, dx: 2, dy: -2 }, 'zoom and shift are kept in range');
is(cleanArt({ key: 'k', zoom: 0 }).zoom, ZOOM_MIN, 'zoom is never below the minimum');
is(cleanArt({ key: 'k', zoom: 'x', dx: null }).zoom, 1, 'a bad zoom falls back to 1');

/* ---- shrinking ---- */
is(fitSize(1000, 500), { w: 256, h: 128 }, 'a wide picture is shrunk to 256 on its long side');
is(fitSize(100, 400), { w: 64, h: 256 }, 'and a tall one');
is(fitSize(100, 80), { w: 100, h: 80 }, 'a small picture is never enlarged');
ok(ART_MAX === 256, 'the long side is 256');

/* ---- where it sits in the disc ---- */
{
  const sq = artRect({ key: 'k', zoom: 1, dx: 0, dy: 0 }, 50, 200, 200);
  is(sq, { x: -50, y: -50, w: 100, h: 100 }, 'a square picture just fills the disc');
  const wide = artRect({ key: 'k', zoom: 1 }, 50, 400, 200);
  is([wide.w, wide.h, wide.x, wide.y], [200, 100, -100, -50], 'a wide picture covers the disc by its short side and is cropped at the sides');
  const z = artRect({ key: 'k', zoom: 2 }, 50, 200, 200);
  is([z.w, z.h], [200, 200], 'zoom 2 doubles it');
  const m = artRect({ key: 'k', zoom: 1, dx: 1, dy: -1 }, 50, 200, 200);
  is([m.x, m.y], [0, -100], 'dx and dy slide it by that many radii');
  is(artRect(null, 50, 100, 100).w, 100, 'no art still gives a sane rectangle');
}

/* ---- who uses a stored image ---- */
{
  const scenes = [
    { id: 's1', items: [{ kind: 'image', src: 'local', key: 'map1' }, { kind: 'token', art: { key: 'pic1' } }] },
    { id: 's2', items: [{ kind: 'image', src: 'room', mapId: 'room9' }, { kind: 'token', art: { key: 'pic1' } }, { kind: 'token' }] },
  ];
  const live = [{ kind: 'image', src: 'local', key: 'map2' }];   // s1 is open and its live items differ
  const use = imageUsage(scenes, 's1', live);
  is(use.get('map2'), { maps: 1, tokens: 0 }, 'the open scene is read from the live items');
  ok(!use.has('map1'), 'not from its stale copy');
  is(use.get('pic1'), { maps: 0, tokens: 1 }, 'a token wearing a picture uses it');
  is(use.get('room9'), { maps: 1, tokens: 0 }, 'a shared map is used by its mapId');
  const stored = [{ key: 'map2' }, { key: 'pic1' }, { key: 'old' }, { key: 'room9' }, { key: 'map1' }];
  is(unusedKeys(stored, use), ['old', 'map1'], 'what nothing uses can be deleted, and only that');
  is(usedByText(use.get('pic1')), '1 token', 'the used-by text');
  is(usedByText({ maps: 2, tokens: 3 }), '2 maps, 3 tokens', 'plural');
  is(usedByText(undefined), 'not used', 'and unused');
  is([...imageUsage(null, 's', null)], [], 'no scenes is no use');
}

/* ---- the wiring ---- */
const render = read('gaslight/scripts/render.js');
ok(render.includes('artRect(it.art, r,') && render.includes('urlForImage({ src: \'local\', key: it.art.key })'), 'the renderer draws a token\'s picture clipped to the disc');
ok(render.includes("const mark = artImg ? ''"), 'and a picture replaces the mark');
const edit = read('gaslight/scripts/tokenedit.js');
ok(edit.includes('data-te-picture') && edit.includes('showTokenArt(it'), 'token settings has a Picture button that opens the panel');
const panel = read('gaslight/scripts/tokenartpanel.js');
ok(panel.includes('putMap(blob') && panel.includes("kind: 'token'") && !/firebase|upload/i.test(panel.replace(/Nothing is uploaded/g, '')), 'the picture goes in the map store and nowhere else');
ok(panel.includes('e.stopPropagation()'), 'a drop on the panel does not also make a scene');
ok(panel.includes('data-ta="done"') && panel.includes('data-ta="cancel"') && panel.includes('before = it.art'), 'the panel has Done and a Cancel that puts the picture back');
ok(/\.tapreview\s*\{[^}]*position:\s*static[^}]*height:\s*auto/.test(read('gaslight/styles/stage.css')), 'the preview is an ordinary box: the rule that gives every canvas the whole stage must not stretch it');
const scenes = read('gaslight/scripts/scenes.js');
ok(scenes.includes('tokenUnder(e)') && scenes.includes('setTokenArt(tok, files[0])'), 'a picture dropped on a token goes to the token, not a new scene');
const gal = read('gaslight/scripts/gallery.js');
ok(gal.includes('listMaps()') && gal.includes('imageUsage(') && gal.includes('confirm('), 'the gallery lists the store with what uses each, and confirms before deleting');
ok(scenes.includes("window.addEventListener('drop', clearOverlay, true)") && scenes.includes('idle = setTimeout(clearOverlay, 700)'), 'the drop overlay clears on any drop, on Escape, and by itself when the drag stops reporting');
ok(read('gaslight/scripts/settings.js').includes('data-gallery'), 'Settings has the Stored images button');
ok(read('gaslight/scripts/mapstore.js').includes("kind: meta.kind || ''"), 'the store remembers which are token pictures');

console.log(`${pass} passed, ${fail} failed`);
for (const f of fails) console.log('FAIL: ' + f);
process.exit(fail ? 1 : 0);
