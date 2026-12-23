/* Two browsers, one table.

   Until now `onSnapshot` appeared nowhere in this app. The room code was a
   badge and a lobby handshake: a player joined, a line went in the chat, and
   then nothing ever streamed back. Gaslight looked multiplayer and was not.

   This is the narrator broadcasting the board and players following it.

   ── The shape ────────────────────────────────────────────────────────────

     rooms/{CODE}                      sceneId       which page is open
     rooms/{CODE}/board/{sceneId}      the board     items, layers, grid, light
     rooms/{CODE}/moves/{uid}          a player's own token, written by them,
                                       and their note on it (B14b)

   One document per scene rather than one per item. A board is 7KB for sixty
   tokens and 34KB for twenty pencil strokes — nowhere near Firestore's 1MB
   cap for real use — and one document means one listener, one write, and no
   chance of a player seeing half an update. Heavy drawing is the thing that
   would eventually push past it; `boardTooBig()` says so out loud rather than
   letting the write fail somewhere nobody is looking.

   ── The direction ────────────────────────────────────────────────────────

   The narrator owns the board. Players read it and write exactly one thing:
   where their own token is. That asymmetry is the entire conflict-resolution
   story, and it is deliberate — two writers on one document needs merge rules,
   and a table does not need them: the narrator is the authority, which is what
   a narrator is.

   ── Why the guards are there ─────────────────────────────────────────────

   Applying a snapshot changes `state`, and changing `state` is what triggers a
   publish. Without `applying`, a narrator's write would echo off a player and
   come back. Every apply sets it, and every publish checks it. */

import {
  state, ui, id, setUid, peekUid, migrateScene, makeScene, layerForKind, SCENE_FIELDS,
} from './state.js';
import { currentMood, takeRoomMood } from './mood.js';
import { takeSafety, setXCardLive } from './xcard.js';
import { $, toast } from './dom.js';
import { view, requestDraw } from './view.js';
import { normaliseItem, itemBounds } from './geometry.js';
import { computeLight, invalidateRooms } from './lighting.js';
import { session, isPlayerMode, PLAYER_CHAR_ID } from './session.js';
import { dropToken, bringToCentre } from './placement.js';
import { theParty, partyIds } from './party.js';
import { startLoot, stopLoot } from './loot.js';
import { startJournalSync, stopJournalSync, resumeJournal } from './journalsync.js';
import { resumeChat } from './chatsync.js';
import { resumeMyCharacter } from './charsync.js';
import { nextFields } from './nextscenes.js';
import { preloadMaps, stopPreload } from './roommaps.js';
import { roomTurn } from './encounter.js';
import { shareableItems } from './tokennote.js';
import { itemsEverywhere } from './order.js';
import { applyMoveNote, noteMove } from '../../scripts/check20/tokennotes.js';
import { initMove } from '../../scripts/check20/initclaim.js';
import { applyMoveFlip, flipMove } from './tokenart.js';
import { placeCallFor, takePlaceCall } from './arrivalspot.js';
import {
  moveStamp, ownToken, bindOwn, takesMove, stampNarratorMoves, rememberAt, settleOwn,
} from './movesync.js';
import { stepPlayer, damagePlayer, withSet } from '../../scripts/check20/narratorset.js';

const arc = () => window.__arc;

/* Firestore refuses a field whose value is `undefined`, and the throw lands in
   the catch that marks the table offline \u2014 so one stray key stops the board
   publishing and the failure reads as a network problem. Spreading an object
   to remove a key (`{ ...im, key: undefined }`) is how one gets in, and that
   is a normal enough thing to write that guarding here beats remembering not
   to. Arrays keep their length: a hole would shift every index after it. */
function clean(v) {
  if (Array.isArray(v)) return v.map(clean);
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, x] of Object.entries(v)) if (x !== undefined) out[k] = clean(x);
    return out;
  }
  return v;
}

/* Firestore's hard limit is 1MB per document. This is the point at which the
   narrator is told, with room left for the fields around the board. */
const BOARD_WARN_KB = 700;

/* A board is published after things stop moving rather than while they move.
   A drag fires a state change per frame; this turns sixty writes into one.

   450ms is the whole delay a table should ever feel. It was 16 seconds, not
   because of this number but because publishing hung off the autosave, which
   doubles its interval while nothing changes — exactly the right thing for
   writing to localStorage and exactly the wrong thing for telling five people
   where a token went. */
const PUBLISH_MS = 450;

let applying = false;          // a snapshot is being written into state
let publishTimer = null;
let lastSent = '';             // what was last published, to skip no-op writes
let unsubs = [];
let warned = false;
/* Scenes already nagged about an unshared map. Once each: a narrator who has
   decided to keep a map to themselves should not be told off every 450ms. */
const nagged = new Set();

export const syncing = () => unsubs.length > 0;

/* The turn order and the party's minions also go up to the room document, in
   the companion's shape, because that is where a phone reads them. `encounter.js` holds the shape;
   initiative.js knows the order. Hooks rather than an import, the same as the
   board hook, so this module does not reach up into the panels.

   `lastTurn` is the room's index and round as last written or read here. A
   snapshot that still says that is nobody's change, however different the
   table's own order has become in the 450ms before the next publish. */
let encounterOf = null;
let onRoomTurn = null;
let onInitClaim = null;   // a player set their own initiative (2026-12-23)
let lastEncounter = '';
let lastTurn = null;
export const setEncounterHooks = ({ build, apply, claim }) => { encounterOf = build; onRoomTurn = apply; onInitClaim = claim || null; };

/* ---- what travels ----

   The board is the scene's map, not the table. Chat, the journal, the roster
   and the monster book are the narrator's own or are already synced elsewhere;
   sending them here would make every token drag rewrite the campaign. */
/** Ids of the open scene's items the turn order names, by token or by character. */
function inTheOrder() {
  const list = state.init?.list || [];
  const itemIds = new Set(list.map(c => c.itemId).filter(Boolean));
  const charIds = new Set(list.map(c => c.charId).filter(Boolean));
  return new Set(state.items.filter(it => itemIds.has(it.id) || (it.charId && charIds.has(it.charId))).map(it => it.id));
}

function boardOf() {
  return {
    /* A note on a token nobody plays is the narrator's alone, and hiding it
       on screen is not enough when every player downloads this document.
       The same goes for anything on a hidden or narrator-only layer, which
       does not go at all. */
    items: shareableItems(state.items, state.layers, inTheOrder()),
    layers: state.layers,
    grid: state.grid,
    light: state.light,
    tint: state.tint,
    /* No `image`: the maps are image items and travel in `items`. A player
       on an older build sees tokens and no map until they reload; one on
       this build reading an older narrator's board migrates its `image`. */
    scale: state.scale,
    /* The party. Table-wide rather than per-scene, so strictly it does not
       belong in a board document — but it changes when the board changes, it
       is small beside the items, and one document means one listener and no
       chance of a player seeing tokens without the characters behind them. */
    chars: state.chars,
    /* What the party owns between them: loot, loyalty, minions and the notes
       anyone may read. Shared on purpose — a player should be able to see the
       pile they have not split yet, and what the faction thinks of them. The
       journal is where a narrator keeps what the table may not read. */
    party: theParty(),
    /* Whose turn it is. A fight is the main event of a table and the order was
       the narrator's private note — a player could see the tokens and had no
       idea when to act.

       `groupEnemyTurns` rides along because `init.turn` indexes the PLAYED
       order, which is shorter than the list when the opposition acts as one.
       Sending the index without the setting that decides its meaning would
       point at a different creature on each screen. */
    init: state.init,
    groupEnemyTurns: state.settings?.groupEnemyTurns !== false,
    /* "Place your tokens" (B3): when the Narrator last asked, or 0. The
       arrival area itself rides in `light`. */
    placeCall: placeCallFor(state.sceneId),
    name: activeSceneName(),
    at: Date.now(),
  };
}

const activeSceneName = () =>
  state.scenes.find(s => s.id === state.sceneId)?.name || 'Scene';

/* ---- narrator: publishing ---- */

/**
 * Something on the table probably changed; find out in 450ms.
 *
 * Cheap to call and safe to call often: the fingerprint check drops a board
 * that has not actually moved, so a pointer-up that did nothing costs one
 * comparison and no write.
 */
export const publishSoon = () => publishBoard();

export function publishBoard({ now = false } = {}) {
  if (applying || isPlayerMode() || !ready()) return;
  clearTimeout(publishTimer);
  if (now) return void write();
  publishTimer = setTimeout(write, PUBLISH_MS);
}

async function write() {
  if (applying || isPlayerMode() || !ready()) return;
  const a = arc();

  /* Before the board's own check, because marking a scene "up next" changes
     nothing on the board — so a board that has not moved would return below
     and the mark would never reach the players. */
  publishNext(a);

  /* A player's token the Narrator moved since the last look gets a new stamp,
     so the player's browser takes the move and a stale moves document cannot
     undo it (movesync.js). */
  stampNarratorMoves(state.items, knownAt, Date.now());

  const board = boardOf();
  const json = JSON.stringify(board);

  /* A board that has not changed is not worth a write, a read for every player
     or a repaint. The `at` stamp is stripped for the comparison, or nothing
     would ever look unchanged. */
  const fingerprint = JSON.stringify({ ...board, at: 0 });
  if (fingerprint === lastSent) return;
  lastSent = fingerprint;

  mark('sending');

  /* A map kept in this browser reaches nobody, and the only sign of that was
     the table looking broken to everyone else. Two rounds of "why can't they
     see it" went by before anyone thought to check which kind of map it was,
     which is a failure of the tool rather than of the narrator. */
  if (state.items.some(i => i.kind === 'image' && i.src === 'local') && !nagged.has(state.sceneId)) {
    nagged.add(state.sceneId);
    toast('This map is in your browser only, so the table cannot see it. Share it in the Map window.');
  }

  if (json.length > BOARD_WARN_KB * 1024 && !warned) {
    warned = true;
    toast(`This scene is ${Math.round(json.length / 1024)}KB and nears the limit for sharing. Erase some drawing, or split it across scenes.`);
  }

  /* Only when it changed: every field on the room document is a read for
     every phone listening to it, and a token drag changes nothing here. */
  const roomFields = { sceneId: state.sceneId, sceneName: activeSceneName() };
  // The table mood (S13): every Companion and player's table in the room wears it.
  roomFields.mood = currentMood() || null;
  const enc = encounterOf?.();
  const encJson = enc ? JSON.stringify(enc) : '';
  if (enc && encJson !== lastEncounter) {
    Object.assign(roomFields, enc);
    /* narrator.html writes these same three fields from its own list, and a
       narrator with both open would have the two overwrite each other on
       every change. This says whose they are and since when; narrator.html
       holds off while it is ours and fresh. A plain number rather than a
       server timestamp, because clean() would flatten the sentinel — a few
       seconds of clock skew does not matter at the scale it is read at. */
    roomFields.encounterOwner = 'gaslight';
    roomFields.encounterAt = Date.now();
    lastEncounter = encJson;
    lastTurn = roomTurn(enc);   // before the write, so its own echo matches
  }

  try {
    await a.setDoc(a.doc(a.db, 'rooms', session.room, 'board', state.sceneId), clean(board));
    await a.updateDoc(a.doc(a.db, 'rooms', session.room), clean(roomFields));
    mark('live');
  } catch (err) {
    console.warn('[gaslight] could not publish the board:', err);
    lastEncounter = '';   // try the order again with the next publish
    mark('offline');
  }
}

/* Scenes marked "up next", and their shared maps, on the room document — what
   a player's browser pre-loads. Written only when the lists change: every
   write to the room document is a read on every screen listening to it. */
let lastNext = '';

function publishNext(a) {
  const fields = nextFields(state.scenes, state.sceneId, state.items);
  const json = JSON.stringify(fields);
  if (json === lastNext) return;
  lastNext = json;
  a.updateDoc(a.doc(a.db, 'rooms', session.room), clean(fields)).catch(err => {
    console.warn('[gaslight] could not mark the next scenes:', err);
    lastNext = '';   // try again with the next publish
  });
}

/* ---- player: following ---- */

/* ---- whose token is whose ----

   A token on the narrator's map carries `playerUid` once a player has claimed
   it. That one field is the whole link: the narrator matches a move to a
   token by it, and a player recognises their own token in an incoming board by
   it. Nothing else has to be agreed between the two sides.

   The handshake is: a player announces where their token is, the narrator
   materialises it on the board, and it comes back to everyone on the next
   publish. From then on it is the narrator's token — one object, one truth —
   and the player only ever moves it.

   Both may move it. Whichever move is more recent wins on both screens, by the
   stamp each move carries (movesync.js): `movedAt` on the token, `at` on the
   moves document. */

const myUid = () => arc()?.uid || '';

/* Scenes this browser has already been framed on, so arriving puts you where
   the action is and every board after that leaves your view alone. */
const framed = new Set();

/**
 * Put the view where the board is.
 *
 * By framing what is ON the board, never by copying the narrator's camera.
 *
 * A camera is a SCREEN offset, so the same one shows a different part of the
 * world in a different-sized window — and a player's window is rarely the
 * narrator's. Copied verbatim into a window a third as wide, it showed the
 * leftmost third of the narrator's view, which was the empty canvas beside
 * the map. That looked exactly like nothing having arrived.
 *
 * Framing the content is viewport-independent: whatever the board holds ends
 * up on screen at whatever size it takes.
 */
function frameBoard() {
  if (framed.has(state.sceneId)) return;

  // Everything on the map, the maps included: they are items too.
  const boxes = state.items.map(itemBounds).filter(b => b && Number.isFinite(b.x));
  if (!boxes.length || !view.W) return;   // nothing to frame, or no canvas yet

  framed.add(state.sceneId);

  const x0 = Math.min(...boxes.map(b => b.x));
  const y0 = Math.min(...boxes.map(b => b.y));
  const x1 = Math.max(...boxes.map(b => b.x + b.w));
  const y1 = Math.max(...boxes.map(b => b.y + b.h));
  const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);

  /* A lone token would otherwise be framed at 2x and fill the screen, so the
     zoom is capped at 1 as well as floored. */
  const pad = 70;
  const z = Math.min(1, Math.max(.05, Math.min(
    (view.W - pad * 2) / w,
    (view.H - pad * 2) / h)));

  state.cam = {
    z,
    x: view.W / 2 - (x0 + w / 2) * z,
    y: view.H / 2 - (y0 + h / 2) * z,
  };
  updateZoom?.();
}

/* Set by main.js: the zoom label lives in the toolbar, which sits downstream
   of this module. */
let updateZoom = null;
export const setZoomHook = fn => { updateZoom = fn; };

/**
 * Follow the narrator onto one of their scenes.
 *
 * The narrator's scene ids mean nothing in a player's own table, and setting
 * `state.sceneId` to one of them left `activeScene()` falling through to
 * `state.scenes[0]` — so the autosave then wrote the narrator's board into
 * the player's own first scene and quietly overwrote it. A followed scene gets
 * a real entry of its own, and the player's own pages are left alone.
 */
function followScene(sceneId, name = 'Scene') {
  let sc = state.scenes.find(x => x.id === sceneId);
  if (!sc) {
    sc = makeScene(name);
    sc.id = sceneId;
    sc.folder = 'The narrator';
    state.scenes.push(sc);
  }
  state.sceneId = sceneId;
  for (const k of SCENE_FIELDS) state[k] = sc[k];
}

/* The Narrator's record of where each player's token last stood in a board or
   a move, so a token that stands anywhere else was moved on this screen. */
const knownAt = new Map();

/**
 * Write the narrator's board over this browser's open scene.
 *
 * A player's own token takes the board's place unless this browser holds a
 * newer move of it (movesync.js settleOwn). It used to keep its own place
 * always, so a Narrator's move of it never reached this screen. A drag in
 * progress keeps the pointer's place and carries on.
 */
function applyBoard(board) {
  /* A board with no layers or no items is not one the reader can make sense
     of, and it throws rather than guessing. Better to keep showing the last
     good board than to blank the table over a half-written document. */
  if (!board?.layers?.length || !Array.isArray(board.items)) {
    console.warn('[gaslight] ignoring a board that is not one:', board);
    return;
  }
  applying = true;
  try {
    const uid = myUid();
    const before = state.items.find(i => i.charId === PLAYER_CHAR_ID) || null;
    /* A board landing while the player drags their own token used to end the
       drag on the spot: the release never ran, so the wall check never ran,
       and the token stayed wherever the pointer had got to. The drag is
       carried over onto the board's copy of the token instead. */
    const drag = ui.drag;
    const dragging = isPlayerMode() && drag?.mode === 'move' && !!before && drag.it === before;
    const sc = migrateScene({ ...board, id: state.sceneId, name: board.name },
      board.name || 'Scene', normaliseItem);

    state.items = sc.items;
    state.layers = sc.layers;
    state.activeLayerId = sc.activeLayerId;
    state.grid = sc.grid;
    state.light = sc.light;
    state.tint = sc.tint;
    state.scale = sc.scale;

    /* The party as the narrator has it, minus this player's own character —
       theirs is read from their own sheet and is the one they may edit. */
    if (board.init && Array.isArray(board.init.list)) {
      state.init = board.init;
      state.settings = { ...state.settings, groupEnemyTurns: board.groupEnemyTurns !== false };
    }

    if (board.party) state.party = board.party;

    if (Array.isArray(board.chars)) {
      const mine = state.chars.find(c => c.id === PLAYER_CHAR_ID);
      state.chars = board.chars.filter(c => c.id !== PLAYER_CHAR_ID);
      if (mine) state.chars.unshift(mine);
    }

    if (isPlayerMode() && uid) {
      /* The narrator's copy of my token is my token. Binding it to the local
         character is what makes the sheet, the hover plate and "you may only
         move your own" work — all of which key off charId. Exactly one is
         bound (movesync.js bindOwn). */
      const mine = bindOwn(state.items, uid, before?.id, PLAYER_CHAR_ID);
      if (mine) {
        /* Where it stands: the board's place, which is how a Narrator's move
           reaches this screen, unless this browser has a newer move the board
           has not caught up with. Mid-drag, the pointer's place. */
        const at = dragging
          ? { x: before.x, y: before.y, movedAt: before.movedAt || 0 }
          : settleOwn(before, mine);
        mine.x = at.x; mine.y = at.y;
        if (at.movedAt) mine.movedAt = at.movedAt;
        if (dragging) {
          drag.it = mine;
          drag.before = drag.before.map(b => (b.id === before.id ? { ...b, id: mine.id } : b));
        }
      } else if (before) {
        /* The narrator has never heard of me. Keep the token I had and say
           where it is; the next board will carry it for everyone. */
        state.items.push(before);
        queueMicrotask(publishMyToken);
      }
    }

    // Anything pointing at an item is pointing at an item that is gone.
    ui.sel.item = null; ui.sel.group = []; ui.hover = null; ui.drag = null;
    if (dragging) { ui.drag = drag; ui.sel.item = drag.it; }

    const used = state.items.concat(state.layers).map(x => +String(x.id).slice(1) || 0);
    // The party arrives on the board too, and its ids come from this counter.
    for (const x of partyIds(state.party)) used.push(+String(x).slice(1) || 0);
    setUid(Math.max(peekUid(), ...used, 0) + 1);

    /* Arriving on a scene puts you where the narrator is looking. After that
       the view is yours. */
    if (isPlayerMode()) frameBoard();

    // A new "Place your tokens" puts the banner up (B3).
    if (isPlayerMode()) takePlaceCall(board.placeCall);

    invalidateRooms();
    computeLight();
    requestDraw();
    onBoard?.();
    mark('following');
  } finally {
    applying = false;
  }
}

/**
 * The narrator puts a token on the map for somebody who has joined.
 *
 * A player in gaslight's own player view places their own token and the board
 * materialises it from the move that follows. Somebody on the companion app
 * does no such thing: they write their name and their wounds into the room's
 * `players` collection and never touch `moves`, so the narrator saw a name in
 * the roster marked "no token" and had no way at all to give them one.
 *
 * `playerUid` is the whole link. Setting it here means that if they ever do
 * open the player view, the token they find waiting is this one rather than a
 * second body beside it.
 *
 * @returns {{ it: object, placed: boolean }|null}
 */
export function placeTokenForPlayer(uid, { name = 'Player', color = '' } = {}) {
  if (!uid || isPlayerMode()) return null;
  const existing = state.items.find(i => i.kind === 'token' && i.playerUid === uid);
  if (existing) {
    bringToCentre(existing);
    toast(`${existing.name || name} brought to centre of view`);
    publishBoard();
    return { it: existing, placed: false };
  }
  /* Stamped, so a moves document they left on this scene in an earlier
     session does not pull the new token over to where they stood then. */
  const it = dropToken({ name, color: color || '#4c6e6e', playerUid: uid,
    movedAt: moveStamp(Date.now(), lastMoves.get(uid)?.at) });
  // A note they wrote before they had a token (B14b) goes on it now.
  applyMoveNote([it], uid, lastMoves.get(uid));
  toast(`${name} placed at centre of view`);
  // The point of placing it is that they can see it.
  publishBoard();
  return { it, placed: true };
}

/** A player tells the room where their token is, and nothing else. */
export function publishMyToken() {
  if (!isPlayerMode() || !ready()) return;
  const it = state.items.find(i => i.charId === PLAYER_CHAR_ID);
  if (!it) return;
  const a = arc();
  /* This move's stamp: later than any move of this token seen here, the
     Narrator's included, so the Narrator's table takes it (movesync.js). */
  it.movedAt = moveStamp(Date.now(), it.movedAt);
  /* Merged, so the player's note (B14b), written by publishMyNote or from the
     Companion, stays beside the position. `itemId` says which token, for an
     account with more than one on the map. */
  a.setDoc(a.doc(a.db, 'rooms', session.room, 'moves', a.uid), clean({
    sceneId: state.sceneId,
    x: it.x, y: it.y,
    name: it.name || '',
    color: it.color || '',
    size: it.size || 1,
    itemId: String(it.id || ''),
    at: it.movedAt,
  }), { merge: true }).catch(err => console.warn('[gaslight] could not send your token:', err));
}

/** A player sets their own initiative (2026-12-23). The Narrator's table puts
    it in the order and publishes it back. */
export function publishMyInit(val, name = '') {
  if (!isPlayerMode() || !ready()) return false;
  const a = arc();
  a.setDoc(a.doc(a.db, 'rooms', session.room, 'moves', a.uid), initMove(val, name), { merge: true })
    .catch(err => { console.warn('[gaslight] could not send your initiative:', err); toast('Your initiative did not reach the table'); });
  return true;
}

/** A player tells the room their note on their own token (B14b). The note
    goes in the same document as the position, merged beside it; the Narrator's
    table puts it on the token and publishes the board. */
export function publishMyNote(text) {
  if (!isPlayerMode() || !ready()) return;
  const a = arc();
  a.setDoc(a.doc(a.db, 'rooms', session.room, 'moves', a.uid), noteMove(text), { merge: true })
    .catch(err => console.warn('[gaslight] could not send your note:', err));
}

/** A player tells the room they flipped their token (S17), in the same
    document as their position. */
export function publishMyFlip(it) {
  if (!isPlayerMode() || !ready()) return;
  const a = arc();
  a.setDoc(a.doc(a.db, 'rooms', session.room, 'moves', a.uid), flipMove(it), { merge: true })
    .catch(err => console.warn('[gaslight] could not send your flip:', err));
}

/**
 * The narrator applying a player's move.
 *
 * On a scene the narrator is not looking at, it is ignored rather than
 * queued — the player's own document holds the latest position, so switching
 * to that scene picks it up from the next snapshot anyway.
 */
const lastMoves = new Map();   // uid -> their moves document, as last read

function applyMove(uid, move) {
  if (!move) return;
  lastMoves.set(uid, move);
  /* The player's note first (B14b): it belongs to their token on every page,
     and a Companion player's document carries the note and no position. */
  const noted = applyMoveNote(itemsEverywhere(state), uid, move);
  const flipped = applyMoveFlip(itemsEverywhere(state), uid, move);
  if (noted || flipped) {
    requestDraw();
    onBoard?.();
    publishBoard();
  }
  /* Their initiative, from either app (scripts/check20/initclaim.js). */
  if (move.initAt && onInitClaim?.(uid, move, ownToken(itemsEverywhere(state), uid, move.itemId))) publishBoard();
  if (move.sceneId !== state.sceneId) return;
  /* A move the Narrator made here and has not published yet is stamped now,
     so it is weighed against this one rather than lost to it. */
  stampNarratorMoves(state.items, knownAt, Date.now());
  let it = ownToken(state.items, uid, move.itemId);
  /* Only a move newer than the token's last one. This document is read again
     on every change to it (a note), on a reload and whenever the listener
     starts over, and each of those used to put the token back where the
     player last had it, over the Narrator's move. */
  if (!takesMove(it, move)) return;

  applying = true;
  try {
    if (!it) {
      /* First time this player has been seen here: give them a token rather
         than dropping the move. A player who joins should appear. */
      const layer = layerForKind('token');
      it = {
        id: id(), kind: 'token', layerId: layer?.id || state.activeLayerId,
        x: move.x, y: move.y,
        name: move.name || 'Player',
        color: move.color || '#4c6e6e',
        size: move.size || 1,
        playerUid: uid,
        movedAt: Number(move.at) || 0,
      };
      state.items.push(it);
      applyMoveFlip([it], uid, move);
      toast(`${it.name} joined the map`);
    } else {
      it.x = move.x; it.y = move.y;
      it.movedAt = Number(move.at) || 0;
    }
    rememberAt(knownAt, it);
    computeLight();
    requestDraw();
    onBoard?.();
  } finally {
    applying = false;
  }
  // The rest of the table has to see it move too.
  publishBoard();
}

/* ---- who is in the room ----

   `rooms/{CODE}/players/{uid}` is the companion app's, written when someone
   joins from their phone and updated as they play. Gaslight has never read it,
   which is why a narrator could not see who had arrived and a player could not
   see anyone else.

   It is presence and a summary, not a character: a name, wounds, mana and how
   recently they were seen. The full character lives on their own device. */

const present = new Map();   // uid -> { name, woundsCur, woundsMax, ... }

/** Everyone the room has heard from, most recently seen first. */
export const inTheRoom = () => [...present.entries()]
  .map(([uid, p]) => ({ uid, ...p }))
  .sort((a, b) => (b.seen || 0) - (a.seen || 0));

function watchPlayers(a) {
  return a.onSnapshot(a.collection(a.db, 'rooms', session.room, 'players'), snap => {
    for (const ch of snap.docChanges()) {
      if (ch.type === 'removed') { present.delete(ch.doc.id); continue; }
      const d = ch.doc.data() || {};
      present.set(ch.doc.id, {
        name: d.name || 'Player',
        player: d.player || '',
        woundsCur: d.woundsCur, woundsMax: d.woundsMax,
        mnCur: d.mnCur, mnMax: d.mnMax,
        /* A token placed for a Companion player reads these (S6b A2). */
        armor: d.armor,
        conditions: Array.isArray(d.conditions) ? d.conditions : [],
        /* serverTimestamp() is null in the local echo of a write, so fall
           back rather than sorting everyone to the bottom. */
        seen: d.updatedAt?.toMillis?.() || Date.now(),
      });
    }
    onPresence?.();
  }, err => console.warn('[gaslight] players listener:', err));
}

let onPresence = null;
export const setPresenceHook = fn => { onPresence = fn; };

/** What the room last heard from this player, or null. */
export const presenceOf = uid => (uid && present.get(uid)) || null;

/**
 * The Narrator steps a Companion player's wounds or armor from the map
 * (S6b A2). Written onto their players document, which the phone listens
 * to and applies (scripts/check20/narratorset.js); shown here at once, so a
 * second click steps from the first.
 */
export const stepPlayerVitals = (uid, which, delta) => sendPlayerSet(uid, p => stepPlayer(p, which, delta));
/** Damage from the map card: armor absorbs first, as for a table character. */
export const damagePlayerVitals = (uid, amount) => sendPlayerSet(uid, p => damagePlayer(p, amount));

function sendPlayerSet(uid, make) {
  if (!ready() || isPlayerMode()) return false;
  const p = present.get(uid);
  const patch = make(p);
  if (!patch) return false;
  present.set(uid, withSet(p, patch));
  const a = arc();
  a.setDoc(a.doc(a.db, 'rooms', session.room, 'players', uid), patch, { merge: true })
    .catch(err => { console.warn('[gaslight] could not change a player:', err); toast('That change did not reach the player.'); });
  onPresence?.();
  return true;
}

/* ---- the badge ---- */

/* The room badge already carries the code and the room's name. This is the
   one thing it was missing: whether any of it is actually connected.

   Without it a failed sync looks exactly like a quiet table, which is the
   worst way for this to fail — you find out when a player says "I can't see
   anything", twenty minutes in. */
const SYNC_WORDS = {
  live: ['Live', 'Connected to the room'],
  sending: ['Sending…', 'Publishing the board'],
  following: ['Following', "Showing the narrator's table"],
  offline: ['Offline', 'Not connected. Your changes are kept in this browser and sent when the connection is back. They also survive closing the page and opening it again here (private browsing keeps them only while the page stays open).'],
};

function mark(stateName) {
  const el = $('rbName');
  if (!el) return;
  /* The browser says the network is gone. A write waiting for it never fails,
     it just waits, so without this the badge would read "Sending" or "Live"
     for as long as the link stayed down. */
  if (globalThis.navigator?.onLine === false) stateName = 'offline';
  el.classList.toggle('off', stateName === 'offline');

  let dot = document.getElementById('rbSync');
  if (!dot) {
    dot = document.createElement('span');
    dot.id = 'rbSync';
    dot.className = 'rbsync';
    el.after(dot);
  }
  const [word, why] = SYNC_WORDS[stateName] || SYNC_WORDS.offline;
  dot.textContent = word;
  dot.title = why;
  dot.dataset.state = stateName;
}

/* Set by main.js: the panels that read the board have to hear about a change
   they did not cause — the roster, the sheet rail and the map window. */
let onBoard = null;
export const setBoardHook = fn => { onBoard = fn; };

const ready = () => !!(arc()?.db && arc()?.uid && session.room);

/* ---- when the link drops and comes back ----

   What each kind of change does while the link is down is in
   docs/rooms-and-sync.md ("Offline"). The short of it: Firestore here keeps
   its own queue of writes in the page's memory only. A write waiting for the
   network does not fail, it waits, and goes out when the link is back if the
   page is still open. A listener that is given an error is gone for good.

   So when the browser says it is back online, send what could be waiting
   once, the same way a change would, and bring back any listener that died. */
let listenerDown = false;    // a listener was given an error and will not recover itself
let linkWired = false;

function resume() {
  if (!syncing() || !ready()) return;
  lastSent = '';           // a board that failed to go is not "already sent"
  lastNext = '';
  lastEncounter = '';
  if (listenerDown) {
    startSync();           // listeners again; the Narrator's also publishes now
  } else {
    mark('live');
    if (!isPlayerMode()) publishBoard({ now: true });
  }
  resumeJournal();
  resumeChat();
  resumeMyCharacter();
}

function wireLink() {
  if (linkWired || typeof addEventListener !== 'function') return;
  linkWired = true;
  addEventListener('online', resume);
  addEventListener('offline', () => { if (syncing()) mark('offline'); });
}

/* ---- starting and stopping ---- */

/* The chat is its own collection with its own listener, and it is shared with
   the companion app rather than owned by this one — so it starts and stops
   here but lives in its own module. */
/* The Shop (S25) listens to the room document while the table is live. main.js
   hands its start and stop over, so this file never imports the shop (which
   brings the windows, and Node's tests cannot load those). */
let shopHooks = { start() { }, stop() { } };
export const setShopHooks = h => { shopHooks = { ...shopHooks, ...h }; };

export function stopSync() {
  for (const u of unsubs) { try { u(); } catch { /* already gone */ } }
  unsubs = [];
  clearTimeout(publishTimer);
  stopLoot();
  shopHooks.stop();
  stopJournalSync();
  stopPreload();
  setXCardLive(false);
  lastNext = '';
  lastEncounter = '';
  lastTurn = null;
}

/**
 * Attach the listeners for this session.
 *
 * Called after the table is restored and Firebase has resolved, because both
 * decide what is listened to: the narrator publishes the scene they have open,
 * and a player follows whichever the narrator says.
 */
export function startSync() {
  if (!ready()) return false;
  stopSync();
  listenerDown = false;
  wireLink();
  const a = arc();
  const roomRef = a.doc(a.db, 'rooms', session.room);

  if (isPlayerMode()) {
    /* A player follows the narrator's open scene, then the board on it. The
       room document says which; the board document is the map itself. */
    let boardUnsub = null;
    let following = null;

    unsubs.push(a.onSnapshot(roomRef, snap => {
      /* A closed room, or one that is gone, has no next scene worth a read.
         Otherwise fetch what the narrator has marked, quietly, one map at a
         time; anything already in this browser costs nothing. */
      if (!snap.exists() || snap.data()?.status === 'closed') stopPreload();
      else preloadMaps(snap.data()?.nextMapIds);
      takeRoomMood(snap.data()?.mood);   // the Narrator's table mood (S13)
      takeSafety(snap.data()?.safety, snap.data()?.hands);   // the X-card (S20) and raised hands

      const id = snap.data()?.sceneId;
      if (!id || id === following) return;
      following = id;
      followScene(id, snap.data()?.sceneName);
      framed.delete(id);   // a scene you are arriving at is one to be framed on
      boardUnsub?.();
      boardUnsub = a.onSnapshot(a.doc(a.db, 'rooms', session.room, 'board', id), s => {
        if (s.exists()) applyBoard(s.data());
      }, err => { console.warn('[gaslight] board listener:', err); listenerDown = true; });
      unsubs.push(() => boardUnsub?.());
    }, err => {
      console.warn('[gaslight] room listener:', err);
      listenerDown = true;
      mark('offline');
    }));

    // A player sees who else is here too.
    unsubs.push(watchPlayers(a));
    /* The pile is a collection of its own, not part of the board — it is the
       one the companion app already reads, so a phone and a laptop are
       looking at the same loot. */
    startLoot();
    shopHooks.start();
    // The narrator's party entries, and everybody's notes on them.
    startJournalSync();
    mark('live');
    setXCardLive(true);
    return true;
  }

  /* The narrator publishes what they have, then listens for players moving
     their own tokens. */
  unsubs.push(a.onSnapshot(a.collection(a.db, 'rooms', session.room, 'moves'), snap => {
    for (const change of snap.docChanges()) {
      if (change.type === 'removed') continue;
      applyMove(change.doc.id, change.doc.data());
    }
  }, err => { console.warn('[gaslight] moves listener:', err); listenerDown = true; }));

  /* A player on a phone ends their own turn by writing the index and the
     round to the room. The first snapshot is whatever an earlier session left
     there, so it is noted and not applied; this table's order replaces it on
     the publish below. */
  let seen = false;
  unsubs.push(a.onSnapshot(roomRef, snap => {
    const data = snap.data() || {};
    takeSafety(data.safety, data.hands);   // the X-card (S20) and raised hands
    const t = roomTurn(data);
    if (!t) return;
    /* With the disk cache the first answer can be an old copy from this browser;
       it is not the room, so the first server answer is the one noted. */
    if (!seen) { if (snap.metadata?.fromCache) return; seen = true; lastTurn ||= t; return; }
    const before = lastTurn;
    lastTurn = t;
    if (onRoomTurn?.(data, before)) publishBoard();
  }, err => { console.warn('[gaslight] room listener:', err); listenerDown = true; }));

  unsubs.push(watchPlayers(a));
  startLoot();
  shopHooks.start();
  /* The journal publishes its party entries once the room has said what it
     already holds, so it starts listening and does the rest itself. */
  startJournalSync();
  publishBoard({ now: true });
  mark('live');
  setXCardLive(true);
  return true;
}
