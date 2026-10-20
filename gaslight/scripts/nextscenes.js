/* Scenes the narrator has marked "up next", and the maps behind them. No DOM,
   no imports, so the tests check it.

   A player already keeps every map they receive, so the second visit to a
   scene is instant. The first is not: the map is fetched the moment the
   narrator switches, a few seconds of empty board for everybody. Marking a
   scene as next lets each player's browser fetch its map in the background
   beforehand, so the first visit is the instant one too.

   The room document carries two lists, written by the narrator:

     nextSceneIds   which scenes are marked, for anyone reading the room
     nextMapIds     the shared maps on them — what a player actually fetches

   The map ids travel because a player cannot work them out: a scene's map is
   on its board document, and reading a board to find out what to pre-load
   would spend a read per scene before a single byte of map arrived. */

/** The map on a scene, if it is one the room can hand out. */
function roomMapOf(image) {
  return image && image.src === 'room' && typeof image.mapId === 'string' && image.mapId
    ? image.mapId : '';
}

/* Every image on a scene. A scene holds image items now, any number of them;
   a scene from before that, or a test's hand-made one, may still carry one
   `image` field, and that counts as well.

   `live` is the open scene's own: its items array, or (the old way) its one
   image. The open scene is read from the live fields because that is where a
   map dropped a moment ago is; the scene entry catches up on the next switch. */
function imagesOf(sc, liveId, live) {
  const isLive = sc.id === liveId && live !== null && live !== undefined;
  const items = isLive && Array.isArray(live) ? live : (isLive ? [] : sc.items || []);
  const out = items.filter(i => i?.kind === 'image');
  const one = isLive ? (Array.isArray(live) ? null : live) : sc.image;
  if (one) out.push(one);
  return out;
}

/**
 * What the room document should say, from the narrator's scenes.
 *
 * A map kept in the narrator's browser has no id the room knows, so a scene
 * whose map is local is listed but has nothing to fetch. A scene with two
 * shared maps lists both.
 */
export function nextFields(scenes, liveId = '', live = null) {
  const nextSceneIds = [];
  const nextMapIds = [];
  for (const sc of scenes || []) {
    if (!sc?.next) continue;
    nextSceneIds.push(String(sc.id));
    for (const im of imagesOf(sc, liveId, live)) {
      const mapId = roomMapOf(im);
      if (mapId && !nextMapIds.includes(mapId)) nextMapIds.push(mapId);
    }
  }
  return { nextSceneIds, nextMapIds };
}

/** Is this scene marked, with a map on it that no player can pre-load? */
export const nextButLocal = (sc, liveId = '', live = null) =>
  !!sc?.next && imagesOf(sc, liveId, live).some(im => !roomMapOf(im));

/**
 * Which maps a player should fetch, in order: the ones the room lists, minus
 * any already in this browser and any already on their way. Duplicates and
 * junk are dropped, since the list arrives from somebody else's write.
 */
export function toFetch(mapIds, cached = new Set(), busy = new Set()) {
  const out = [];
  for (const id of Array.isArray(mapIds) ? mapIds : []) {
    if (typeof id !== 'string' || !id || out.includes(id)) continue;
    if (cached.has(id) || busy.has(id)) continue;
    out.push(id);
  }
  return out;
}

/** Firestore reads to pre-load one map: its head, then each part. */
export const readsFor = parts => 1 + Math.max(0, Math.floor(+parts || 0));
