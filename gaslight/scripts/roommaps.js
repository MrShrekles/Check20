/* A battlemap that reaches the players, at full quality, for nothing.

   Cloud Storage would be the obvious home for this and it needs a billing
   plan. Firestore does not, and a Firestore document holds 1MB — which is
   less than a battlemap and more than a slice of one. So a map goes up in
   slices:

     rooms/{CODE}/maps/{mapId}            what it is: size, type, part count
     rooms/{CODE}/maps/{mapId}/parts/{i}  500KB of the file, base64

   500KB of bytes becomes 667KB of base64, comfortably inside the 1MB cap with
   room for the fields around it. A 3MB map is seven documents.

   **No downscaling.** Slicing carries the picture as it was dropped; the
   alternative was re-encoding it smaller to fit a cheaper transport, which is
   not what a battlemap is for.

   ── Read once, ever ──────────────────────────────────────────────────────

   A player keeps every map they receive in their own IndexedDB under the
   narrator's `mapId`. The second time that scene opens, and every session
   after, there is nothing to fetch: no reads, no wait, and the map is there
   with the narrator offline. That is what makes seven documents per map a
   one-off cost rather than a per-session one.

   ── What this costs ──────────────────────────────────────────────────────

   Seven writes to publish. Seven reads per player, once. Spark allows 20K
   writes and 50K reads a day and 1GiB stored, which is about three hundred
   maps at 3MB. Past that the answer is the same as it always was: Cloud
   Storage, or a link. */

import { session } from './session.js';
import { getMap, putMapAt } from './mapstore.js';
import { toFetch } from './nextscenes.js';

const arc = () => window.__arc;
const ready = () => !!(arc()?.db && arc()?.uid && session.room);

/* Bytes per part, before encoding. Base64 turns 3 bytes into 4, so this is
   667KB on the wire against a 1MB document limit. */
const PART_BYTES = 500 * 1024;

/* Big enough for any real battlemap and small enough that a mistake is not a
   hundred documents. */
export const MAX_ROOM_MAP_MB = 12;

/* ---- encoding ----

   FileReader rather than a loop over the bytes: turning 3MB into base64 by
   hand in JavaScript is slow enough to freeze the tab, and the browser has a
   native path. */

function toBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = () => reject(new Error('That image could not be read.'));
    r.readAsDataURL(blob);
  });
}

const fromBase64 = (b64, type) => fetch(`data:${type};base64,${b64}`).then(r => r.blob());

/* ---- narrator: sending ---- */

/**
 * Put a map in the room, in slices.
 *
 * @param {Blob} blob
 * @param {{w: number, h: number, name?: string}} meta
 * @param {(pct: number) => void} [onProgress]
 * @returns {Promise<{mapId: string, parts: number, bytes: number}>}
 */
export async function shareMap(blob, meta, onProgress) {
  if (!ready()) throw new Error('Not in a room.');
  if (blob.size > MAX_ROOM_MAP_MB * 1024 * 1024) {
    throw new Error(`That map is ${(blob.size / 1024 / 1024).toFixed(1)}MB; the limit for sharing is ${MAX_ROOM_MAP_MB}MB.`);
  }

  const a = arc();
  const mapId = `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const b64 = await toBase64(blob);

  /* Sliced on the encoded string rather than the blob, so a part is exactly
     one document's worth and reassembly is a plain concatenation. */
  const step = Math.ceil(PART_BYTES / 3) * 4;
  const parts = [];
  for (let i = 0; i < b64.length; i += step) parts.push(b64.slice(i, i + step));

  const base = ['rooms', session.room, 'maps', mapId];

  /* Parts first, metadata last. A player who sees the metadata can rely on
     every part being there — the reverse order would let them start fetching
     a map that is still going up. */
  for (let i = 0; i < parts.length; i++) {
    await a.setDoc(a.doc(a.db, ...base, 'parts', String(i)), { b64: parts[i] });
    onProgress?.(Math.round((i + 1) / (parts.length + 1) * 100));
  }
  await a.setDoc(a.doc(a.db, ...base), {
    parts: parts.length,
    type: blob.type || 'image/png',
    bytes: blob.size,
    w: meta.w || 0,
    h: meta.h || 0,
    name: meta.name || '',
    by: a.uid,
    at: Date.now(),
  });
  onProgress?.(100);

  // The narrator keeps their own copy under the same id, so both sides agree.
  await putMapAt(mapId, blob, meta).catch(() => { });
  return { mapId, parts: parts.length, bytes: blob.size };
}

/** Take a shared map out of the room. Best effort: an orphan costs storage,
    not correctness. */
export async function unshareMap(mapId) {
  if (!ready() || !mapId) return false;
  const a = arc();
  const base = ['rooms', session.room, 'maps', mapId];
  try {
    const head = await a.getDoc(a.doc(a.db, ...base));
    const n = head.data()?.parts || 0;
    for (let i = 0; i < n; i++) {
      await a.deleteDoc(a.doc(a.db, ...base, 'parts', String(i))).catch(() => { });
    }
    await a.deleteDoc(a.doc(a.db, ...base));
    return true;
  } catch (err) {
    console.warn('[gaslight] could not unshare the map:', err);
    return false;
  }
}

/* ---- player: fetching ---- */

/* One fetch per map per page load, however many frames ask for it. */
const inFlight = new Map();

/* Background fetches, by map id. `hurry` is set when the scene is opened while
   its map is still trickling in: the parts left go all at once, as an ordinary
   fetch would, because now somebody is waiting for it. */
const gentle = new Map();

/**
 * The blob for a shared map, from this browser's cache or from the room.
 *
 * Returns null rather than throwing when it cannot be had — a missing map is
 * a scene without a picture, not a broken table.
 *
 * `quiet` is the pre-load: parts one after another rather than all at once,
 * so a background fetch never competes with the map somebody is looking at,
 * and `still()` is asked between parts so a room that has ended stops paying.
 */
export function fetchRoomMap(mapId, { quiet = false, still = () => true } = {}) {
  if (!mapId) return Promise.resolve(null);
  if (inFlight.has(mapId)) {
    if (!quiet && gentle.has(mapId)) gentle.get(mapId).hurry = true;
    return inFlight.get(mapId);
  }
  const ctl = { hurry: !quiet };
  if (quiet) gentle.set(mapId, ctl);

  const job = (async () => {
    // Seen before? Then there is nothing to fetch, ever again.
    const cached = await getMap(mapId);
    if (cached?.blob) return cached.blob;
    if (!ready()) return null;

    const a = arc();
    const base = ['rooms', session.room, 'maps', mapId];
    const head = await a.getDoc(a.doc(a.db, ...base));
    if (!head.exists()) {
      console.warn(`[gaslight] the room has no map ${mapId}. The narrator may not have shared it.`);
      return null;
    }
    const { parts = 0, type = 'image/png', w = 0, h = 0, name = '' } = head.data();
    if (!parts) {
      console.warn(`[gaslight] map ${mapId} is in the room with no parts.`);
      return null;
    }
    console.info(`[gaslight] fetching map ${mapId}: ${parts} part(s). This happens once; it is cached after.`);

    /* All at once rather than one after another: they are independent reads
       and a map should arrive in one round trip's worth of waiting. Unless
       nobody is waiting — then one at a time, until somebody is. */
    const part = i => a.getDoc(a.doc(a.db, ...base, 'parts', String(i)));
    const docs = [];
    for (let i = 0; i < parts; i++) {
      if (ctl.hurry) {
        docs.push(...await Promise.all(Array.from({ length: parts - i }, (_, k) => part(i + k))));
        break;
      }
      if (!still()) return null;   // the room ended; what was read is dropped
      docs.push(await part(i));
    }

    let b64 = '';
    for (const d of docs) {
      const part = d.data()?.b64;
      if (typeof part !== 'string') return null;   // a hole is not a map
      b64 += part;
    }

    const blob = await fromBase64(b64, type);
    // Kept, so this is the only time this browser ever pays for it.
    await putMapAt(mapId, blob, { w, h, name }).catch(() => { });
    return blob;
  })().catch(err => {
    console.warn('[gaslight] could not fetch the room map:', err);
    return null;
  }).finally(() => { inFlight.delete(mapId); gentle.delete(mapId); });

  inFlight.set(mapId, job);
  return job;
}

/* ---- player: pre-loading the next scene ----

   The narrator marks scenes "up next" and the room document lists their maps
   (nextscenes.js). This fetches those maps into the same cache a visit would,
   so the first visit is as instant as the second.

   Low priority on purpose: it waits a moment so the open scene's own map goes
   first, takes one map at a time, and fetches each one's parts one after
   another. Anything cached costs nothing — the check is IndexedDB, not
   Firestore. A new list replaces the queue but never cuts off the map already
   in progress, since the narrator may be about to open it. Only the room
   ending stops it mid-map. */

let queue = [];
let running = false;
let gen = 0;                    // bumped when the room ends

const PRELOAD_DELAY_MS = 3000;
const pause = ms => new Promise(r => setTimeout(r, ms));

/** The room says these maps are up next. */
export function preloadMaps(mapIds) {
  queue = Array.isArray(mapIds) ? mapIds.slice() : [];
  if (queue.length && !running) run(gen);
}

/** The room has ended, or this table has left it. */
export function stopPreload() {
  gen++;
  queue = [];
}

async function run(mine) {
  running = true;
  const still = () => mine === gen && ready();
  try {
    await pause(PRELOAD_DELAY_MS);
    while (still() && queue.length) {
      // The map on screen, and anything else somebody is waiting for, first.
      const waiting = [...inFlight.keys()].filter(id => !gentle.has(id)).map(id => inFlight.get(id));
      if (waiting.length) { await Promise.all(waiting); continue; }

      const cached = new Set();
      for (const id of queue) if ((await getMap(id))?.blob) cached.add(id);
      const [next] = toFetch(queue, cached, new Set(inFlight.keys()));
      if (!next) break;
      queue = queue.filter(id => id !== next);
      console.info(`[gaslight] pre-loading map ${next} for a scene marked up next.`);
      await fetchRoomMap(next, { quiet: true, still });
    }
  } finally {
    running = false;
    /* The room ended and another began while this loop was still winding
       down, so the new room's list arrived to a loop that was not taking any. */
    if (queue.length && mine !== gen) run(gen);
  }
}
