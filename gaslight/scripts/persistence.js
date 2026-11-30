/* Save and load the table as JSON, including migration of v1 files. */

import {
  state, ui, computed, peekUid, setUid, SETTING_DEFAULTS,
  SCENE_FIELDS, migrateScene,
} from './state.js';
import { $, toast } from './dom.js';
import { requestDraw } from './view.js';
import { normaliseItem } from './geometry.js';
import { computeLight, invalidateRooms } from './lighting.js';
import { paintLog, renderSpeakers } from './chat.js';
import { renderLayers } from './layers.js';
import { renderJournal } from './journal.js';
import { renderRoster } from './roster.js';
import { migrateCharacter } from './character.js';
import { renderInit } from './initiative.js';
import { hidePop } from './props.js';
import { hideTokenCard } from './tokencard.js';
import { hideMonsterCard } from './monstercard.js';
import { hideStatCard } from './statcard.js';
import { hideTokenMenu } from './tokenmenu.js';
import { hideGroupCard } from './groupcard.js';
import { clearActiveCharacter } from './sheet.js';
import { updateZoomLbl } from './toolbar.js';
import { ensureScenes, syncActiveScene, renderSceneBar, syncSceneChrome } from './scenes.js';
import { cleanPath } from './folders.js';
import { partyIds } from './party.js';
import { session, isPlayerMode } from './session.js';
import { updateRoom } from './rooms.js';
import { clearHistory } from './undo.js';
import { cancelAlign } from './backdrop.js';

function fileName() {
  return (state.tableName || 'table')
    .replace(/[^\w\- ]/g, '').trim().replace(/\s+/g, '-').toLowerCase() + '.json';
}

/** The saved shape of a table. Tool selections are session state, not part
    of it, so they are stripped here and nowhere else.

    The open scene's map is live at the top of `state`, so it is written back
    into its scene entry first — otherwise a save would carry a stale copy of
    the page you are looking at. */
export function snapshot() {
  syncActiveScene();
  return {
    ...state,
    tool: undefined, drawMode: undefined, roomMode: undefined, placeFixture: undefined,
    chat: savedChat(),
  };
}

/* The chat log has no ceiling and never did \u2014 `state.chat` only grows. Joining
   it to the room made that worse rather than better: every message anyone
   sends now lands in it, and the eighty-message backlog is re-imported on
   every load.

   A message that came from the room carries `rid` and is on the server. There
   is no reason to keep a second copy in a five-megabyte store that the whole
   table shares with its battlemaps \u2014 it comes back on the next connection
   anyway. So the save keeps what is this browser's own, and a tail of the rest
   for a table opened offline. */
const KEEP_ROOM_LINES = 200;

function savedChat() {
  const own = [];
  const room = [];
  for (const m of state.chat) (m.rid ? room : own).push(m);
  /* Order is not preserved between the two, and does not need to be: a room
     log is re-read from the server in `postedAt` order the moment it
     reconnects, and this copy only matters when it cannot. */
  return [...own, ...room.slice(-KEEP_ROOM_LINES)];
}

function save() {
  const data = JSON.stringify(snapshot(), null, 1);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  a.download = fileName();
  a.click();
  URL.revokeObjectURL(a.href);
  toast('Table saved');
}

function migrateLayers(layers) {
  for (const l of layers) {
    if (l.type === undefined) {
      l.type = l.special === 'light' ? 'custom'
        : l.name.toLowerCase().includes('token') ? 'token' : 'custom';
    }
    if (l.narrator === undefined) l.narrator = !!l.gmOnly;
  }
}

/* Brings v1 D&D-style characters and the older Check20 shell up to the
   current model. Returns a new array; the old objects are left alone. */
function migrateChars(chars) {
  return chars.map(migrateCharacter);
}

/**
 * Put the right name in the header.
 *
 * In a room the room's name wins, whatever a loaded file called itself. Load a
 * table named "Act Two" into the room "Bogun Nogus" and it is still Bogun
 * Nogus to everybody else, so showing "Act Two" here would be this screen
 * disagreeing with the five others.
 */
export function syncTableName() {
  if (session.room && session.roomName) state.tableName = session.roomName;
  const el = $('tableName');
  if (el) el.textContent = state.tableName;
}

export function applyTable(d) {
  /* Two shapes. A table saved since scenes carries `scenes[]`; anything older
     is one map at the top level, and becomes a one-page table. Neither is a
     special case downstream — by the time this returns there is always a
     scene list with an open scene in it. */
  const readScene = (raw, fallback) => migrateScene(raw, fallback, normaliseItem, migrateLayers);
  const scenes = Array.isArray(d.scenes) && d.scenes.length
    ? d.scenes.map((s, i) => readScene(s, `Scene ${i + 1}`))
    : [readScene(d, d.tableName || 'Scene 1')];
  const open = scenes.find(s => s.id === d.sceneId) || scenes[0];

  Object.assign(state, {
    scenes,
    sceneId: open.id,
    chat: d.chat || [],
    /* Folder paths are cleaned on the way in, so a table saved while `/` could
       make a blank level heals itself on the next load rather than keeping a
       row nobody can name and everybody can collapse. */
    journal: (d.journal || []).map(j => {
      const f = cleanPath(j?.folder);
      if (f) return { ...j, folder: f };
      const { folder, ...rest } = j || {};
      return rest;
    }),
    chars: d.chars || [],
    init: { round: 1, ...(d.init || { list: [], turn: 0 }) },
    narrator: { monsterBook: [], tweaks: {}, ...(d.narrator || {}) },
    /* Set even when the file has none, or `Object.assign` would leave the
       party from the table you just closed sitting in the one you opened. */
    party: d.party || null,
    settings: { ...SETTING_DEFAULTS, ...(d.settings || {}) },
    tableName: d.tableName || 'Loaded table',
    playerView: false,
  });
  // The open scene's map becomes the live map.
  for (const k of SCENE_FIELDS) state[k] = open[k];
  state.chars = migrateChars(state.chars);

  /* Keep generating ids above anything the file already used — every scene's,
     not just the open one's, or a new item on page one could be handed an id
     that page three is already using. */
  const used = [];
  for (const sc of scenes) for (const x of sc.layers.concat(sc.items)) used.push(+String(x.id).slice(1) || 0);
  for (const sc of scenes) used.push(+String(sc.id).slice(1) || 0);
  /* The party too. Its minions, its loot and its loyalty tracks all take ids
     from the same counter, and leaving them out of this restarted it below
     them — so the next minion added after a reload was handed an id one of
     them already had, and every lookup found the older one. */
  for (const x of partyIds(state.party)) used.push(+String(x).slice(1) || 0);
  setUid(Math.max(peekUid(), ...used) + 1);

  syncTableName();
  $('pvToggle').classList.remove('on');
  syncSceneChrome();

  paintLog();

  ui.sel.item = null; ui.sel.group = []; ui.hover = null;
  ui.temp = null; ui.drag = null; ui.measure = null; ui.pins = [];
  /* A loaded table can reuse the very scene id it replaced — reloading the
     same file does — so the history's own scene check cannot tell. Its items
     are new objects with old ids, and an undo would land on them. */
  /* Quietly: the maps the old history could have put back belong to the
     table that was closed, which may be loaded from its file again, so their
     bytes are not this table's to delete. */
  clearHistory(ui.undo, { quiet: true });
  cancelAlign();
  computed.litCells = new Set();
  hidePop(); hideTokenCard(); hideMonsterCard(); hideStatCard(); hideGroupCard(); hideTokenMenu();
  clearActiveCharacter(); invalidateRooms();
  ensureScenes();
  renderLayers(); renderJournal(); renderRoster(); renderSpeakers(); renderInit();
  renderSceneBar(); updateZoomLbl();
  computeLight(); requestDraw();
}

/* Save and Load used to sit in the top bar. They are a file operation on a
   table you almost never do mid-session — the 2-second autosave is what
   actually keeps your work — so they moved into the settings menu, which is
   where the other things you do once live. */
export const saveTable = () => save();
export const loadTable = () => $('loadFile').click();

export function initPersistence() {
  /* One name, so renaming it renames the thing it names.

     Offline that is just this table. In a room it is the ROOM - the name in
     everybody else's badge and in the lobby - so the rename goes up as well.
     On blur rather than per keystroke: a Firestore write per letter is a write
     per letter.

     A player cannot. The room is the narrator's, and a player typing in their
     own header should not rename the table for five other people; the field is
     read-only for them rather than silently ignoring what they typed. */
  const nameEl = $('tableName');
  nameEl.contentEditable = String(!(session.room && isPlayerMode()));
  nameEl.title = session.room
    ? (isPlayerMode() ? 'The narrator names the room' : 'Renames the room for everybody')
    : 'What this table is called, and what it saves as';

  nameEl.addEventListener('input', function () { state.tableName = this.textContent.trim(); });
  nameEl.addEventListener('blur', function () {
    const next = this.textContent.trim();
    if (!session.room || isPlayerMode() || !next || next === session.roomName) return;
    session.roomName = next;
    updateRoom(session.room, { name: next })
      .then(() => toast('Room renamed'))
      .catch(err => {
        console.warn('[gaslight] rename:', err);
        toast('That name could not be saved to the room');
      });
  });
  $('loadFile').addEventListener('change', function () {
    const f = this.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try { applyTable(JSON.parse(r.result)); toast('Table loaded'); }
      catch { toast('That file could not be read'); }
    };
    r.readAsText(f);
    this.value = '';
  });
}
