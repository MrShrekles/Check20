/* A token's picture (S1, R14): the numbers, with no page in them.

   A token wears `it.art = { key, w, h, zoom, dx, dy }`. `key` names an image
   kept in this browser by mapstore.js (the same store the maps use), `w` and
   `h` are its size, `zoom` scales it inside the disc, and `dx`, `dy` slide it,
   in token radii. The bytes never go on the token.

   This file is what the renderer, the Picture panel and the gallery agree on:
   how a picture sits in the disc, how small it is shrunk to on the way in, and
   which stored images anything still wears. */

export const ART_MAX = 256;      // longest side, in pixels, a stored token picture can have
export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 3;
export const SHIFT_MAX = 2;      // furthest a picture slides, in token radii

const num = (v, d) => (Number.isFinite(+v) && v !== '' && v !== null ? +v : d);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** A token's art with every number in range, or null when there is no picture to draw. */
export function cleanArt(a) {
  if (!a || typeof a !== 'object' || !a.key || typeof a.key !== 'string') return null;
  return {
    key: a.key,
    w: Math.max(1, Math.round(num(a.w, 1))),
    h: Math.max(1, Math.round(num(a.h, 1))),
    zoom: clamp(num(a.zoom, 1), ZOOM_MIN, ZOOM_MAX),
    dx: clamp(num(a.dx, 0), -SHIFT_MAX, SHIFT_MAX),
    dy: clamp(num(a.dy, 0), -SHIFT_MAX, SHIFT_MAX),
  };
}

/** A new picture, centred and fitted. */
export const makeArt = (key, w, h) => cleanArt({ key, w, h, zoom: 1, dx: 0, dy: 0 });

/** The size a picture is shrunk to: its long side at most `max`, never enlarged. */
export function fitSize(w, h, max = ART_MAX) {
  const iw = Math.max(1, Math.round(+w || 1)), ih = Math.max(1, Math.round(+h || 1));
  const s = Math.min(1, max / Math.max(iw, ih));
  return { w: Math.max(1, Math.round(iw * s)), h: Math.max(1, Math.round(ih * s)) };
}

/* ---- a picture written in the monster book ---- */

/**
 * The address the table fetches a book monster's `art` from, or '' for none.
 * A path is written from the site's root ("assets/..."), and the table's page
 * is one folder down. A web address is kept as it is.
 */
export function bookArtSrc(art) {
  const s = String(art ?? '').trim().replace(/\\/g, '/');
  if (!s) return '';
  if (/^(https?:|data:image\/)/i.test(s) || s.startsWith('../')) return s;
  return '../' + s.replace(/^(\.?\/)+/, '');
}

/** One stored image per book picture, however many of the monster are placed. */
export const bookArtKey = art => (bookArtSrc(art) ? 'book:' + bookArtSrc(art) : '');

/**
 * Where a picture is drawn, relative to the token's centre, for a disc of
 * radius `r`. At zoom 1 the picture's SHORT side just covers the disc (so a
 * square picture fills it and a wide one is cropped at the sides); zoom scales
 * that, and dx and dy slide it by that many radii.
 * @returns {{x: number, y: number, w: number, h: number}}
 */
export function artRect(art, r, iw, ih) {
  const a = cleanArt(art) || { zoom: 1, dx: 0, dy: 0 };
  const w0 = Math.max(1, +iw || 1), h0 = Math.max(1, +ih || 1);
  const s = (2 * r * a.zoom) / Math.min(w0, h0);
  const w = w0 * s, h = h0 * s;
  return { x: -w / 2 + a.dx * r, y: -h / 2 + a.dy * r, w, h };
}

/**
 * What every stored image is used by: `{ maps, tokens }` per key. A map is an
 * image item on a scene (kept here or shared with the room, whose key is the
 * `mapId`); a token wears one through `art.key`. `liveId` and `liveItems` are
 * the open scene, whose items are the live ones.
 * @param {{id: string, items?: object[]}[]} scenes
 */
export function imageUsage(scenes, liveId, liveItems) {
  const use = new Map();
  const bump = (key, what) => {
    if (!key) return;
    const u = use.get(key) || { maps: 0, tokens: 0 };
    u[what]++;
    use.set(key, u);
  };
  for (const sc of scenes || []) {
    const items = (sc.id === liveId && Array.isArray(liveItems) ? liveItems : sc.items) || [];
    for (const it of items) {
      if (!it) continue;
      if (it.kind === 'image') bump(it.src === 'room' ? it.mapId : it.src === 'local' ? it.key : '', 'maps');
      else if (it.art?.key) bump(it.art.key, 'tokens');
    }
  }
  return use;
}

/** The keys in `stored` that nothing uses. */
export function unusedKeys(stored, use) {
  return (stored || []).map(r => r.key).filter(k => {
    const u = use.get(k);
    return !u || (u.maps + u.tokens) === 0;
  });
}

/** "2 scenes", "1 token" ... for the gallery's "used by" column. */
export function usedByText(u) {
  if (!u || (!u.maps && !u.tokens)) return 'not used';
  const parts = [];
  if (u.maps) parts.push(`${u.maps} map${u.maps === 1 ? '' : 's'}`);
  if (u.tokens) parts.push(`${u.tokens} token${u.tokens === 1 ? '' : 's'}`);
  return parts.join(', ');
}

/* ---- flipped left to right (S17) ----

   `it.flip` mirrors the token's picture. The Narrator flips any token; a
   player flips their own, which travels in their moves document beside the
   position, stamped (`flipAt`) so an old document read again never undoes a
   newer flip. */

/** Flip on or off. `at` stamps it; left out, the stamp is left as it was. */
export function setFlip(it, on, at) {
  if (!it) return it;
  if (on) it.flip = true; else delete it.flip;
  if (at) it.flipAt = at;
  return it;
}

/** The fields a player merges into their own moves document to say they flipped. */
export const flipMove = it => ({ flip: it?.flip === true, flipAt: Number(it?.flipAt) || 0 });

/**
 * The Narrator reading a player's moves document: a newer flip goes on every
 * token that player has claimed.
 * @returns {number} how many tokens changed
 */
export function applyMoveFlip(items, uid, move) {
  if (!uid || typeof move?.flip !== 'boolean') return 0;
  const at = Number(move.flipAt) || 0;
  let n = 0;
  for (const it of items || []) {
    if (it?.kind !== 'token' || it.playerUid !== uid || at <= (Number(it.flipAt) || 0)) continue;
    setFlip(it, move.flip, at);
    n++;
  }
  return n;
}

/* ---- one look per character, in every scene (hand check 2026-11-27) ----

   Each scene keeps its own tokens, so a picture or a mark put on a player's
   token stayed in the scene it was put on. A token that stands for a
   character (`charId`) or a player (`playerUid`) now wears the same look
   everywhere: the scene being left wins, then any other scene that has one.
   A monster's token is its own creature in each scene and is left alone. */
export const LOOK_FIELDS = ['art', 'glyph', 'color', 'flip', 'flipAt'];

const whose = it => (it?.kind !== 'token' ? ''
  : it.charId ? 'c:' + it.charId : it.playerUid ? 'u:' + it.playerUid : '');

/**
 * Give each character's token in `items` the look it has in `sources`.
 * @param {object[]} items      the tokens to update, changed in place
 * @param {object[][]} sources  item lists, the first that has the token wins
 * @returns {number} how many fields changed
 */
export function carryLooks(items, sources = []) {
  const look = new Map();
  for (const list of sources) {
    for (const s of list || []) { const k = whose(s); if (k && !look.has(k)) look.set(k, s); }
  }
  let n = 0;
  for (const it of items || []) {
    const s = look.get(whose(it));
    if (!s || s === it) continue;
    for (const f of LOOK_FIELDS) {
      if (JSON.stringify(s[f]) === JSON.stringify(it[f])) continue;
      if (s[f] === undefined) delete it[f];
      else it[f] = s[f] && typeof s[f] === 'object' ? { ...s[f] } : s[f];
      n++;
    }
  }
  return n;
}
