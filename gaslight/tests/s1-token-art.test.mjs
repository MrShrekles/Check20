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
  carryLooks, bookArtSrc, bookArtKey, setFlip, flipMove, applyMoveFlip,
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

/* ---- a picture from the monster book ---- */
is(bookArtSrc(''), '', 'no art written is no picture');
is(bookArtSrc(undefined), '', 'nor a missing field');
is(bookArtSrc('assets/monsters/ghoul.png'), '../assets/monsters/ghoul.png', 'a site path is reached from the table folder');
is(bookArtSrc(' /assets\\monsters\\ghoul.png '), '../assets/monsters/ghoul.png', 'a leading slash and backslashes are tidied');
is(bookArtSrc('./assets/a.png'), '../assets/a.png', 'and a leading ./');
is(bookArtSrc('../assets/a.png'), '../assets/a.png', 'a path already written from the table is kept');
is(bookArtSrc('https://example.com/a.png'), 'https://example.com/a.png', 'a web address is kept');
is(bookArtKey('assets/a.png'), bookArtKey('/assets/a.png'), 'one stored image per picture');
is(bookArtKey(''), '', 'no picture, no key');
{
  const mons = read('gaslight/scripts/monsters.js');
  ok(/loadBookArt\(m\.art, m\.name\)/.test(mons) && /\.\.\.\(art \? \{ art \} : \{\}\)/.test(mons),
    'a monster dropped from the book wears its picture');
}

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

/* One look per character in every scene (hand check 2026-11-27). */
{
  const art = { key: 'k1', zoom: 1.5 };
  const left = [{ kind: 'token', charId: 'c1', art, glyph: '🐺', color: '#aa0000' },
    { kind: 'token', playerUid: 'u1', glyph: 'P' }, { kind: 'token', name: 'Goblin', glyph: 'G' }];
  const here = [{ kind: 'token', charId: 'c1', glyph: 'X', color: '#000000' },
    { kind: 'token', playerUid: 'u1' }, { kind: 'token', name: 'Goblin' }];
  const n = carryLooks(here, [left]);
  is([here[0].glyph, here[0].color, here[0].art], ['🐺', '#aa0000', art], "a character's token takes the picture, mark and colour from the scene left");
  ok(here[0].art !== art, 'as its own copy of the picture settings');
  is(here[1].glyph, 'P', "a player's token (by uid) too");
  is(here[2].glyph, undefined, "a monster's token is its own creature in each scene");
  is(n, 4, 'and the count says what changed');
  const bare = [{ kind: 'token', charId: 'c1', art: { key: 'old' } }];
  carryLooks(bare, [[{ kind: 'token', charId: 'c1' }]]);
  ok(!('art' in bare[0]), 'a picture taken off in one scene comes off in the next');
  const first = [{ kind: 'token', charId: 'c2' }];
  carryLooks(first, [[], [{ kind: 'token', charId: 'c2', glyph: 'A' }], [{ kind: 'token', charId: 'c2', glyph: 'B' }]]);
  is(first[0].glyph, 'A', 'the first source that has the token wins');
}
ok(read('gaslight/scripts/scenes.js').includes('carryLooks(state.items, [leaving'), 'switching scene carries the looks');
ok(read('gaslight/scripts/placement.js').includes('carryLooks([it]'), 'a newly placed character token takes its look');


/* ---- flip (S17) ---- */
{
  const it = { id: 't1', kind: 'token', charId: 'c9' };
  setFlip(it, true, 100);
  is([it.flip, it.flipAt], [true, 100], 'flipped, and stamped');
  is(flipMove(it), { flip: true, flipAt: 100 }, 'what a player sends');
  setFlip(it, false);
  is(['flip' in it, it.flipAt], [false, 100], 'off leaves no field, and keeps the stamp');
  const other = [{ kind: 'token', charId: 'c9' }];
  carryLooks(other, [[{ kind: 'token', charId: 'c9', flip: true, flipAt: 5 }]]);
  is(other[0].flip, true, "a character's token keeps its flip in every scene");
  const mine = [{ kind: 'token', playerUid: 'u1', flipAt: 50 }, { kind: 'token', playerUid: 'u2' }];
  is(applyMoveFlip(mine, 'u1', { flip: true, flipAt: 40 }), 0, 'an old document never undoes a newer flip');
  is([applyMoveFlip(mine, 'u1', { flip: true, flipAt: 60 }), mine[0].flip, mine[1].flip], [1, true, undefined], 'a newer one goes on their token only');
  is(applyMoveFlip(mine, 'u1', { x: 1 }), 0, 'a document with no flip says nothing');

  const { flipAction, applyAction } = await import('../scripts/undo.js');
  const items = [{ id: 't2', kind: 'token' }];
  setFlip(items[0], true);
  const act = flipAction(items[0]);
  applyAction(act, items, true);
  const undone = items[0].flip;
  applyAction(act, items, false);
  is([undone, items[0].flip], [undefined, true], 'one undo takes it back, redo puts it again');
}
ok(read('gaslight/scripts/render.js').includes('if (it.flip) { ctx.translate(2 * p.x, 0); ctx.scale(-1, 1); }'), 'the map mirrors the picture');

console.log(`${pass} passed, ${fail} failed`);
for (const f of fails) console.log('FAIL: ' + f);
process.exit(fail ? 1 : 0);
