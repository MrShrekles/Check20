/* The whole table lives here. Everything in `state` is saved; `ui` and
   `computed` are transient and rebuilt from state. */

let uid = 1;
export const id = () => 'i' + (uid++);
export const peekUid = () => uid;
export const setUid = n => { uid = n; };

/* ---- the three groups (B4) ----

   A map has exactly three groups, painted bottom to top:

     Room      type 'map'    map art, the room floor and its walls
     Fixtures  type 'draw'   doors, lamps and torches, props, drawings, labels
     Tokens    type 'token'  tokens

   They still travel as `layers` in saves and on the board, so every reader
   that walks `state.layers` keeps working, but nobody adds, deletes, renames
   or reorders them, and nobody picks one: `groupOf(item)` decides from what
   the item is. The ids are fixed, so the same group is the same id on every
   screen and in every scene. What a free-form layer used to say that the
   group cannot - "players never see this" - is now a flag on the item,
   `narrator: true`. */
export const GROUPS = [
  { id: 'g-room', name: 'Room', type: 'map' },
  { id: 'g-fixtures', name: 'Fixtures', type: 'draw' },
  { id: 'g-tokens', name: 'Tokens', type: 'token' },
];
export const GROUP_ID = { map: 'g-room', draw: 'g-fixtures', token: 'g-tokens' };

export function makeDefaultLayers() {
  return GROUPS.map(G => ({ ...G, visible: true, locked: false, opacity: 1, narrator: false }));
}

/* ---- scenes ----

   A table has pages. One of them is open, and the open one's map lives at the
   top of `state` exactly where it always did — `state.items`, `state.layers`,
   `state.light` and the rest. The others sit on the shelf in `state.scenes`.

   That is deliberate. Fifty-odd modules read `state.items` directly, and
   moving the live map behind `activeScene().items` would have touched every
   one of them to buy nothing: only one map is ever being drawn. So switching
   a scene writes the live fields back to the scene that is leaving and reads
   the arriving one's over the top.

   The arrays are taken by reference, so ordinary work — pushing an item,
   flipping a layer — writes through to the scene entry with no bookkeeping.
   What does not write through is a whole-object replacement (`state.cam = {}`
   in zoom reset, for one), which is why `syncActiveScene()` exists and why it
   runs before a save and before a switch. */

export const SCENE_FIELDS = [
  'items', 'layers', 'activeLayerId', 'grid', 'cam', 'light', 'tint', 'scale',
];

/* `walls` (B5) holds the edges the Narrator drew with the Wall tool, keyed
   like doors (`edgeKey`), each `true`. An old scene has none: `{}`.
   `seen` (B5) is what the party has seen by line of sight, "cx,cy" to 1.

   `mode` is NOT here on purpose. A scene read from a save or a board is this
   default with the file's `light` over it, and a scene saved before B5 has no
   mode, so it must come out with none, which reads as 'rooms' (the old room
   flood) and looks the same as it did. New scenes get 'sight' in makeScene. */
export const DEFAULT_LIGHT = () => ({ enabled: true, dim: .55, cells: {}, doors: {}, walls: {}, seen: {}, nextRegion: 1 });

/** A new scene's lighting: line of sight (B5). */
export const NEW_LIGHT = () => ({ ...DEFAULT_LIGHT(), mode: 'sight' });

/** No wash at all until a narrator asks for one: amount 0 skips the pass. */
export const DEFAULT_TINT = () => ({ color: '#20304a', amount: 0 });

/* How much ground one cell covers, and what to call it.

   Five feet is the Check20 default and what a battlemap means. It is per scene
   because a scene is not always a battlemap: a city map might be 50ft to the
   cell and a world map ten miles, and a ruler that insists on five would be
   lying on both. The unit is free text so it can say whatever the table says
   — ft, m, miles, leagues — and the range bands only apply when it is feet,
   because that is the unit Check20 writes them in. */
export const DEFAULT_SCALE = () => ({ per: 5, unit: 'ft', diag: 'alt' });

export function makeScene(name = 'New scene') {
  const layers = makeDefaultLayers();
  return {
    id: id(), name,
    items: [],
    layers,
    activeLayerId: layers[layers.length - 1].id,
    /* `ink` empty means "whatever the theme says", which is what almost every
       scene wants; a colour here is for a map whose own lines fight the
       default. `weight` is how strongly it is drawn over the battlemap. */
    /* `type` is the shape of a cell: 'square', or 'iso' for the diamond
       lattice an isometric map is drawn on. It changes the grid and what
       things snap to, and nothing else — see the note in geometry.js. */
    grid: { show: true, size: 50, ink: '', weight: 1, type: 'square' },
    cam: { x: 0, y: 0, z: 1 },
    light: NEW_LIGHT(),
    tint: DEFAULT_TINT(),
    scale: DEFAULT_SCALE(),
    /* No `image` field. A battlemap is an item, `kind: 'image'`, on a map
       layer, so a scene can hold several and each one selects, locks, hides
       and stacks like everything else. See IMAGE ITEMS below. */
    thumb: '',                 // a small JPEG of how it looked when you left
    folder: '',                // '' is loose; anything else groups the strip
    /* `next`, marked "up next" so players pre-load its map, is set only when
       true (see nextscenes.js). Absent means not, so a scene's key set stays
       what the SCENE_FIELDS test pins. */
  };
}

/* Table-wide settings, the narrator's to set for the room. They ride along in
   the save, so a table keeps the way its narrator likes to run it. */
export const SETTING_DEFAULTS = {
  autoRollTables: false,   // roll the damage table without waiting for a click
  autoRollAt: 2,           // ...once an attack earns this many successes
  askBeforeRoll: true,     // open the tray before a roll: modifier, Advantage, damage
  groupEnemyTurns: true,   // the opposition acts as one turn, not one each
  mood: null,              // the table's mood (S13): { key, a1, a2 }, or none
};

export const state = {
  layers: makeDefaultLayers(),
  items: [],                    // tokens, drawings, lamps
  activeLayerId: null,
  grid: { show: true, size: 50 },
  cam: { x: 0, y: 0, z: 1 },
  playerView: false,
  tool: 'select',
  drawMode: 'pencil',
  roomMode: 'add',
  placeFixture: 'torch',        // what the Place tool drops (B18)
  snap: true,
  light: {
    enabled: true,
    dim: .55,                   // narrator-side darkness for unlit rooms
    cells: {},                  // "x,y" -> regionId
    doors: {},                  // edgeKey -> {open}
    walls: {},                  // edgeKey -> true, drawn with the Wall tool (B5)
    seen: {},                   // "x,y" -> 1, what the party has seen (B5)
    nextRegion: 1,
    mode: 'sight',              // a brand new table sees by line of sight (B5)
  },
  tint: DEFAULT_TINT(),
  scenes: [],                   // filled at boot from the live fields
  sceneId: null,
  chat: [], journal: [], chars: [],
  narrator: { monsterBook: [], tweaks: {} },   // pinned shortlist, and monsters tuned on the fly
  settings: { ...SETTING_DEFAULTS },
  init: { list: [], turn: 0, round: 1 },
  /* What the party owns between them: loot, loyalty tracks, minions and the
     notes anyone may read. Null rather than a literal, because party.js owns
     the shape and writing it out twice is how `makeScene()` and a hand-listed
     field list drifted apart and started dropping battlemaps. `theParty()`
     makes it on first use, which also covers a table saved before it existed. */
  party: null,
  tableName: 'Untitled Table',
};
state.activeLayerId = state.layers[state.layers.length - 1].id;   // tokens, the one you use most

/* Transient interaction state. Kept in one object so modules can share the
   live values without circular imports. */
export const ui = {
  sel: { item: null, group: [] },
  hover: null,            // a token being pointed at, from the map or the order
  drag: null,
  temp: null,
  measure: null,         // the ruler's open measurement: { pts, live, open }
  pins: [],              // measurements left on the map until cleared
  pings: [],
  /* Undo and redo for this scene. Here and not in `state` because state is
     saved and published, and one person's last few minutes belong to nobody
     else. The same shape `makeHistory()` in undo.js makes, written out because
     this file imports nothing. */
  undo: { done: [], undone: [], scene: null, limit: 50 },
  /* Align to grid, while it is waiting for clicks: `id`, the image item being
     aligned, and the corners clicked so far, in that image's own pixels. Null
     when it is not running. */
  align: null,
};

/* Derived caches, never saved. */
export const computed = {
  litCells: new Set(),   // "x,y" keys visible now: line of sight, or the room flood
  litList: [],           // the same, parsed: [cx, cy]
  clearCells: null,      // the visible cells seen clearly (R9), or null when all of them are
  dimList: [],           // visible but in the outer half of sight, parsed
  clearList: [],         // visible and clear, parsed
  seenOnly: [],          // remembered but not visible now (line of sight), parsed
  rooms: [],             // [cx, cy, regionId] parsed from light.cells
  walls: [],             // [cx, cy, 'e'|'s'] parsed from light.walls (B5)
  roomsDirty: true,
};

/* Layer lookup. Rebuilt at the top of every draw and light pass, which is
   cheap for a handful of layers and never goes stale. */
const layerIndex = new Map();
export function indexLayers() {
  layerIndex.clear();
  for (const l of state.layers) layerIndex.set(l.id, l);
}
export const layerById = lid => layerIndex.get(lid) ?? state.layers.find(l => l.id === lid);
export const activeLayer = () => state.layers.find(l => l.id === state.activeLayerId);

/* ---- which group an item is in ----

   Decided by what the item is, never chosen:

     Room      map art (an image)
     Fixtures  lamps and torches, props, pencil, lines, shapes, labels
     Tokens    tokens

   Doors sit with the fixtures too, but they live in `state.light`, not in the
   items. An image is map art unless it is marked `prop`: a rug or a cart that
   stands over the grid with the fixtures rather than under it. */

export const TOKEN_KINDS = new Set(['token']);

/** The group type ('map', 'draw' or 'token') an item of this kind is in. */
export const layerTypeFor = kind =>
  (kind === 'token' ? 'token' : kind === 'image' ? 'map' : 'draw');

/** The group type of this item: its kind, and for an image whether it is a prop. */
export const groupOf = it => (it?.kind === 'image' && it.prop ? 'draw' : layerTypeFor(it?.kind));

/** Whether this group takes this kind of item. */
export const layerAccepts = (layer, kind) => !!layer && layer.type === layerTypeFor(kind);

/** The group layer of a type, in a scene's layer list. */
export const groupLayer = (type, layers = state.layers) =>
  (layers || []).find(l => l && l.type === type) || null;

/** The group an item is in, found from what the item is rather than from its
    stored `layerId`, so an item can never be lost to a stale id. */
export const groupLayerOf = (it, layers = state.layers) => groupLayer(groupOf(it), layers);

/** The group a new item of this kind lands on. There is only ever one. */
export function layerForKind(kind) {
  return groupLayer(layerTypeFor(kind)) || state.layers[state.layers.length - 1] || null;
}

/** The group type a tool works on, or null for tools that touch none. */
export const TOOL_LAYER = {
  token: 'token', lamp: 'draw', place: 'draw',
  draw: 'draw', rooms: 'map',
};

/* ---- bringing any layer list to the three groups ----

   Old saves, old boards and a Narrator on an older build all carry free-form
   layers: any number, any names, some of them Narrator-only. Every item moves
   to the group its kind says. What its old layer said about who may see it is
   kept on the item:

     - a Narrator-only layer (the flag, the old 'narrator' type, or `gmOnly`)
       makes `narrator: true`, hidden in player view;
     - a hidden layer does too, so nothing a Narrator had out of sight turns up
       on a player's screen because the layer it sat on is gone;
     - an image on a layer that was not a map layer was a prop, painted over
       the grid, and it stays one (`prop: true`).

   A group takes its lock from the first old layer of its type that everyone
   could see (a locked Map stays locked) and starts shown. Opacity is not
   carried: there is no control for it any more.

   Safe to run again on what it returns: three groups in, the same three out,
   and the items only move if one sits in the wrong group. */
const GROUP_IDS = new Set(GROUPS.map(G => G.id));
const oldType = t => (t === 'map' || t === 'token' ? t : 'draw');
const oldHidden = L => !!(L.narrator || L.gmOnly || L.type === 'narrator' || L.visible === false);

export function fixLayers(layers, items) {
  const list = (Array.isArray(layers) ? layers : []).filter(L => L && typeof L === 'object');
  const byId = new Map(list.map(L => [L.id, L]));

  const outLayers = GROUPS.map(G => {
    const own = byId.get(G.id);
    if (own) return { ...G, visible: own.visible !== false, locked: !!own.locked, opacity: 1, narrator: false };
    const src = list.find(L => !GROUP_IDS.has(L.id) && oldType(L.type) === G.type && !oldHidden(L));
    return { ...G, visible: true, locked: !!src?.locked, opacity: 1, narrator: false };
  });

  const outItems = (Array.isArray(items) ? items : []).map(it => {
    if (!it || typeof it !== 'object') return it;
    let x = it;
    const was = byId.get(it.layerId);
    if (was && !GROUP_IDS.has(was.id)) {
      const hide = oldHidden(was) && !x.narrator;
      const prop = x.kind === 'image' && oldType(was.type) !== 'map' && !x.prop;
      if (hide || prop) {
        x = { ...x };
        if (hide) x.narrator = true;
        if (prop) x.prop = true;
      }
    }
    const lid = GROUP_ID[groupOf(x)];
    return x.layerId === lid ? x : { ...x, layerId: lid };
  });

  return { layers: outLayers, items: outItems };
}

/** Whether a layer list is already the three groups, in order. */
export const isGrouped = layers =>
  Array.isArray(layers) && layers.length === GROUPS.length
  && GROUPS.every((G, i) => layers[i]?.id === G.id && layers[i]?.type === G.type);

/* ---- reading a scene back out of a file ----

   This lived in persistence.js and hand-listed the fields it carried. It
   listed nine of them, and by the time scenes had a map, a scale and a folder
   it was listing nine of twelve — so every reload silently dropped the
   battlemap, reset the scale to five feet and lost the folders. Nothing said
   so; the table just came back slightly wrong.

   So it starts from what was saved and only touches what genuinely needs
   fixing. A field added to `makeScene` is carried from now on without anyone
   having to remember this function exists, and `SCENE_FIELDS` is walked rather
   than transcribed.

   `normalise` is passed in rather than imported: geometry.js imports this
   file, so importing it back would be a cycle. */
export function migrateScene(d, fallbackName, normalise = x => x, prepLayers = () => { }) {
  if (!d?.layers || !d?.items) throw new Error('a scene with no map');
  prepLayers(d.layers);

  const sc = makeScene(d.name || fallbackName);

  // Everything the file had, over the defaults a new scene starts with.
  for (const k of SCENE_FIELDS) if (d[k] !== undefined) sc[k] = d[k];
  sc.id = d.id || sc.id;
  sc.thumb = typeof d.thumb === 'string' ? d.thumb : '';
  sc.folder = typeof d.folder === 'string' ? d.folder.trim() : '';
  // Only a real true marks it: a file that never had the field is not "next".
  if (d.next === true) sc.next = true;
  // The scene's own table mood (S13), checked where it is worn (check20/mood.js).
  if (d.mood && typeof d.mood === 'object') sc.mood = { ...d.mood };

  /* The rest is what a file can be wrong about, rather than merely missing.

     Items: every one is given the coordinates the move maths assumes. Strokes
     saved before they carried an anchor get one; anything with a broken
     coordinate is pulled back rather than left to turn into NaN the first time
     it is dragged. `light` items are from v1 and are dropped. */
  sc.items = d.items
    .filter(i => i && i.kind !== 'light')
    // An image item is held to the same rule as the old field: no source, no map.
    .filter(i => i.kind !== 'image' || hasImageSource(i))
    .map(normalise);
  sc.activeLayerId = d.activeLayerId || d.layers[d.layers.length - 1].id;

  // Objects that gained fields: take the defaults, then what the file had.
  sc.grid = { show: true, size: 50, ink: '', weight: 1, type: 'square', ...(d.grid || {}) };
  sc.cam = { x: 0, y: 0, z: 1, ...(d.cam || {}) };
  sc.light = { ...DEFAULT_LIGHT(), ...(d.light || {}) };
  sc.tint = { ...DEFAULT_TINT(), ...(d.tint || {}) };
  sc.scale = { ...DEFAULT_SCALE(), ...(d.scale || {}) };

  /* The scene's old single `image` becomes an item at the bottom of the map
     layer, where it was always drawn, in exactly the place and size it had.
     Every table saved before images were items comes through here, and so
     does every board an older narrator's browser still publishes with the
     field — which is why the item's id comes from the scene's rather than
     the counter: the same board read twice makes the same item, not two.

     A map is a reference, never bytes, and a reference with no source is not
     a map; `hasImageSource` below is the list of sources. */
  const im = d.image;
  if (hasImageSource(im)) {
    const itemId = `map-${sc.id}`;
    if (!sc.items.some(i => i.id === itemId)) {
      let L = sc.layers.find(l => l.type === 'map');
      if (!L) {
        // Nowhere it belongs: give it the layer it always sat on, at the bottom.
        L = { id: `maplayer-${sc.id}`, name: 'Map', type: 'map', visible: true, locked: false, opacity: 1, narrator: false };
        sc.layers = [L, ...sc.layers];
      }
      sc.items.unshift(normalise(imageItemFrom(im, itemId, L.id)));
    }
  }

  /* Last, so the old image above is moved with everything else: whatever
     layers the file had, the scene leaves here with the three groups (B4). */
  const fixed = fixLayers(sc.layers, sc.items);
  sc.layers = fixed.layers;
  sc.items = fixed.items;
  sc.activeLayerId = GROUP_ID.token;

  return sc;
}

/* ---- IMAGE ITEMS ----

   A map, a second map, a rug, a cart: each is an item with `kind: 'image'`,
   on a layer, carrying where its bytes are and where it sits.

     src     'local' | 'room' | 'cloud' | 'url'
     key     IndexedDB key, for 'local'
     mapId   the room's id for it, for 'room' (also its IndexedDB key)
     url     the address, for 'cloud' and 'url'; `path` too, for 'cloud'
     w, h    its own pixels
     x, y    its top-left on the map
     scale   map pixels per image pixel

   Never the bytes and never an object URL — see backdrop.js for why. */

/**
 * Whether this names bytes somewhere. EVERY source has to be listed: this
 * once checked `key || url`, a room map carries neither, and every map a
 * player received was thrown away on arrival.
 */
export const hasImageSource = im =>
  !!im && typeof im === 'object' && !!(im.key || im.url || im.mapId);

/** A scene's old `image` field, as an item. Position and size kept exactly. */
export function imageItemFrom(im, itemId, layerId) {
  const out = { ...im, id: itemId, layerId, kind: 'image' };
  out.x = Number.isFinite(im.x) ? im.x : 0;
  out.y = Number.isFinite(im.y) ? im.y : 0;
  out.scale = Number(im.scale) > 0 ? im.scale : 1;
  return out;
}

/** The image items in a list, in drawing order. */
export const imagesIn = items => (items || []).filter(i => i?.kind === 'image');
