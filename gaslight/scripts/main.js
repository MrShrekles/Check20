/* Boot. Wires the modules together and paints the first frame. */

import { toast } from './dom.js';
import { state, ui, computed } from './state.js';
import { theParty, castOf } from './party.js';
import { itemsEverywhere } from './order.js';
import { initView, setRenderer, requestDraw } from './view.js';
import { draw } from './render.js';
import { computeLight } from './lighting.js';
import { initToolbar, setTool, updateZoomLbl, setLayerJumpHook, drawPalette } from './toolbar.js';
import { initTools, setLayerStepHook } from './tools.js';
import { initArrival } from './arrivalspot.js';
import { toggleHotkeys } from './hotkeys.js';
import { initLayers, renderLayers } from './layers.js';
import { initProps } from './props.js';
import { loadGlossary, initGlossary } from './glossary.js';
import { initRulesPane } from './rulespane.js';
import { initChat, addMsg, now, renderSpeakers } from './chat.js';
import { initJournal, renderJournal } from './journal.js';
import { initRoster, renderRoster } from './roster.js';
import { initXCard } from './xcard.js';
import { initSheet, renderRail, activeCharacter, sheetChanged, onRailRender, focusedSheetField } from './sheet.js';
import { initCharChip } from './charchip.js';
import { initQuickBar } from './quickbar.js';
import { refreshMood } from './mood.js';
import { renderRulesPane } from './rulespane.js';
import { initTables } from './tables.js';
import { chatPostHook } from './chatsync.js';
import { addPostHook } from './chat.js';
import { initTheme } from './theme.js';
import { initSettings } from './settings.js';
import { initNotify } from './notify.js';
import {
  initNarrator, renderMonsters, renderGens, ensureMonsters, ensureGens,
} from './narrator.js';
import { initDock, applyDockMode } from './dock.js';
import { renderShop, ensureShop, shopShown, startShop, stopShop } from './shop.js';
import {
  initScenes, initMapDrop, renderSceneBar, setSceneSwitchHook, syncSceneChrome,
  imagesChanged,
} from './scenes.js';
import { renderMapPanel } from './mappanel.js';
import { renderSheetWin } from './sheetwin.js';
import { renderNsheet, nsheetTick } from './nsheet.js';
import { setZoomHook, setPresenceHook, setBoardHook, setEncounterHooks, setShopHooks } from './sync.js';
import { setImageHook, openCardFor } from './tools.js';
import { hideMonsterCard } from './monstercard.js';
import { hideStatCard } from './statcard.js';
import { initLoot } from './loot.js';
import { offerGift } from './giftcard.js';
import { renderPartyGroup } from './partypanel.js';
import { hideTokenCard, refreshTokenCard } from './tokencard.js';
import { setTokenPlacedHook } from './monsters.js';
import { initTokenMenu, hideTokenMenu } from './tokenmenu.js';
import { showPopFor, setCardBackHook, hidePop } from './props.js';
import { initInitiative, renderInit, encounterFields, applyRoomTurn, takeInitClaim, setConditionsHook } from './initiative.js';
import { hideGroupCard } from './groupcard.js';
import { initTabs } from './tabs.js';
import { initSidebarResize } from './sidebar.js';
import { load as loadData } from './data.js';
import { initPersistence } from './persistence.js';
import { initAutosave, restore, clearLocal, recover, storedTables } from './autosave.js';
import {
  applySessionChrome, applySessionState, connectRoom, session, setNewCharacterHook,
} from './session.js';
import { setActiveCharacter } from './sheet.js';
import { setCharLoadedHook, setCharStatusHook } from './charsync.js';

const PLAYER_WELCOME = 'Welcome to the table. Your character is in the rail on the right; click a check to roll it. '
  + 'Double-click the map to ping. Shift-drag to measure.';

const WELCOME = 'Welcome to the table. Build rooms with the Rooms tool, drop tokens, and watch the light follow them. '
  + 'Double-click the map to ping. Shift-drag to measure.';

/* The four narrator windows. dock.js owns how a window behaves; this is the
   only place that knows which panel goes in which, so neither the dock nor the
   panels have to import each other. */
const ICONS = {
  init: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h11M4 18h7"/><circle cx="19.5" cy="12" r="1.6"/></svg>',
  layers: '<svg viewBox="0 0 24 24"><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/></svg>',
  monsters: '<svg viewBox="0 0 24 24"><path d="M5 10a7 7 0 0114 0v4.5c0 1-.8 1.8-1.8 1.8H16l-1 3H9l-1-3H6.8A1.8 1.8 0 015 14.5z"/><circle cx="9.3" cy="11" r="1.3"/><circle cx="14.7" cy="11" r="1.3"/><path d="M11 15h2"/></svg>',
  gens: '<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="10" height="10" rx="2"/><rect x="10.5" y="10.5" width="10" height="10" rx="2"/><circle cx="8.5" cy="8.5" r="1.2"/><circle cx="15.5" cy="15.5" r="1.2"/></svg>',
  sheet: '<svg viewBox="0 0 24 24"><path d="M6 3h9l3 3v15H6z"/><path d="M9 10h6M9 14h6M9 18h4"/></svg>',
  nsheet: '<svg viewBox="0 0 24 24"><path d="M5 4h14v17H5z"/><path d="M9 4V2.5h6V4"/><path d="M12 8.5l1.3 2.7 3 .4-2.2 2.1.5 3-2.6-1.4-2.6 1.4.5-3-2.2-2.1 3-.4z"/></svg>',
  map: '<svg viewBox="0 0 24 24"><path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/></svg>',
  shop: '<svg viewBox="0 0 24 24"><path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5c0 1.4 1.1 2.5 2.7 2.5s2.6-1.1 2.6-2.5c0 1.4 1.1 2.5 2.7 2.5s2.7-1.1 2.7-2.5c0 1.4 1 2.5 2.6 2.5S20 10.9 20 9.5"/><path d="M5.5 12v8h13v-8M10 20v-5h4v5"/></svg>',
};

/* The Shop listens while the room is live (S25); handed over before any boot
   step can join a room. */
setShopHooks({ start: startShop, stop: stopShop });

function wireWindows() {
  initDock([
    {
      key: 'init', title: 'Initiative', icon: ICONS.init,
      elId: 'initbar', render: () => renderInit(),
    },
    {
      key: 'layers', title: 'Layers', icon: ICONS.layers,
      elId: 'layersPanel', narratorOnly: true, render: () => renderLayers(),
    },
    {
      key: 'map', title: 'Map', icon: ICONS.map,
      elId: 'winMap', bodyId: 'winMapBody', narratorOnly: true,
      render: body => renderMapPanel(body),
    },
    {
      key: 'monsters', title: 'Monster book', icon: ICONS.monsters,
      elId: 'winMonsters', bodyId: 'winMonstersBody', narratorOnly: true,
      render: body => renderMonsters(body), ensure: ensureMonsters,
    },
    {
      key: 'nsheet', title: 'Narrator sheet', icon: ICONS.nsheet,
      elId: 'winNsheet', bodyId: 'winNsheetBody', narratorOnly: true,
      render: body => renderNsheet(body),
    },
    {
      key: 'sheet', title: 'Player sheet', icon: ICONS.sheet,
      elId: 'winSheet', bodyId: 'winSheetBody', narratorOnly: true,
      render: body => renderSheetWin(body),
    },
    {
      key: 'gens', title: 'Generators', icon: ICONS.gens,
      elId: 'winGens', bodyId: 'winGensBody', narratorOnly: true,
      render: body => renderGens(body), ensure: ensureGens,
    },
    {
      /* S25: the Narrator sets shops up here; a player sees the counter, and
         the button only while a shop is open. */
      key: 'shop', title: 'Shop', icon: ICONS.shop,
      elId: 'winShop', bodyId: 'winShopBody', shown: shopShown,
      render: body => renderShop(body), ensure: ensureShop,
    },
  ]);
}

async function boot() {
  applySessionChrome();
  // The map has its own palette per theme, and so do the Place palette's pictures (B18).
  initTheme(() => { requestDraw(); drawPalette(); });
  // The Narrator sheet follows the map: a token added, damaged or removed.
  setRenderer(() => { draw(); nsheetTick(); });
  initView();

  initToolbar();
  initTools();
  initArrival();
  initLayers();
  initProps();
  initChat();
  initTables();
  initSettings();
  initJournal();
  /* Player view hides the narrator's own journal entries, and the journal is
     not on the canvas, so it has to hear about the toggle. Here rather than in
     toolbar.js, which sits above the sidebar panes and cannot import them. */
  document.getElementById('pvToggle')?.addEventListener('click', () => renderJournal());
  initRoster();
  initXCard();
  initSheet();
  initCharChip();
  initQuickBar();
  initInitiative();
  initTabs();
  initNotify();
  initNarrator();
  initScenes();
  initMapDrop(document.getElementById('stage'));
  /* Moving a map is tools.js's job; refreshing the scene's preview and the
     Map window is the scene's. Neither imports the other. */
  setImageHook(imagesChanged);
  wireWindows();
  // A monster token opens its panel on landing, so it can be named at once.
  setTokenPlacedHook(showPopFor);
  // A tool that changes the active layer repaints the layers panel.
  setLayerJumpHook(() => renderLayers());
  // Stepping layers with [ and ] has to show in the panel that lists them.
  setLayerStepHook(() => { renderLayers(); requestDraw(); });
  // Arriving on a scene moves the camera, and the zoom label has to follow.
  setZoomHook(() => updateZoomLbl());
  // Someone joining or leaving the room shows up in the Party tab.
  /* A Companion player's token reads their wounds and armor from the room
     (S6b A2), so its ring and card follow too. */
  setPresenceHook(() => { renderRoster(); requestDraw(); refreshTokenCard(); });
  /* A player arriving with no character is put straight into the creator, and
     the rail has to open on it or the wizard is invisible. */
  /* The player's cloud character arrived, or the phone changed it. */
  /* The sheet is rebuilt whole, which would take the field a player is typing
     in out from under them. So while they are in one, it waits until they
     leave it; their edit is saved then, and merged like any other. */
  let railWaiting = false;
  const renderRailWhenFree = () => {
    const f = focusedSheetField();
    if (f) {
      if (!railWaiting) {
        railWaiting = true;
        f.addEventListener('blur', () => { railWaiting = false; setTimeout(renderRail, 0); }, { once: true });
      }
      return;
    }
    renderRail();
  };
  setCharLoadedHook(() => {
    renderRoster();
    renderSpeakers();
    renderRailWhenFree();
    requestDraw();
  });
  /* Bio's "Your account" block: found, created, switched. */
  setCharStatusHook(() => renderRailWhenFree());
  setNewCharacterHook(ch => {
    setActiveCharacter(ch);
    renderRoster();
    renderSpeakers();
    renderRail();
  });
  /* A board that arrived carries the narrator's party with it, so the roster
     and the speaker list both have to hear about it. */
  setBoardHook(() => { renderRoster(); renderSpeakers(); renderInit(); });
  /* What a phone reads off the room document: the order, and the party's
     creatures as its Cast list. */
  /* A condition counted out by the order's rounds and set to come off is a
     change to a sheet the order cannot redraw itself. */
  setConditionsHook(() => { renderRail(); renderRoster(); });
  setEncounterHooks({
    /* Every page's tokens, not only the open one's: the party is table-wide,
       and a minion out on another scene would otherwise report itself whole. */
    build: () => ({ ...encounterFields(), characters: castOf(theParty(), itemsEverywhere(state)) }),
    apply: applyRoomTurn,
    claim: takeInitClaim,
  });
  /* Every panel that reads the map has to be told the map changed underneath
     it. scenes.js cannot reach these itself without importing half the app. */
  setSceneSwitchHook(() => {
    renderLayers();
    renderInit();
    syncSceneChrome();
    updateZoomLbl();
    hidePop(); hideTokenCard(); hideMonsterCard(); hideStatCard(); hideGroupCard(); hideTokenMenu();
  });
  initTokenMenu();
  // Style opens from a card, so it needs a way back to the one it came from.
  setCardBackHook(openCardFor);
  /* The party's pile lives in the room, not on the board, so it arrives on
     its own listener and redraws the one panel that shows it. A gift is asked
     about rather than applied: see giftcard.js. */
  initLoot({ changed: renderPartyGroup, gift: offerGift });
  // Anything posted to the log goes to the room as well.
  addPostHook(chatPostHook);
  document.getElementById('keysBtn').onclick = () => toggleHotkeys();
  initSidebarResize();
  initPersistence();

  // The glossary feeds the Rules tab, the check tooltips on character cards
  // and the hover terms in chat, so it loads before the first render pass.
  try {
    await loadGlossary();
    initGlossary();
  } catch (err) {
    console.error(err);
    toast('The glossary could not be loaded');
  }

  // Shared Check20 data. The sheet needs it, but the table is usable without
  // it, so a failure here is a warning rather than a broken boot.
  try {
    await loadData('conditions');
  } catch (err) {
    console.warn('Check20 data failed to load:', err);
    toast('Some Check20 data could not be loaded');
  }

  /* The Rules tab reads the glossary and the conditions, so it is wired once
     both have had their chance — whether or not either arrived. Each list says
     for itself when its data is missing. */
  initRulesPane({ activeCharacter, changed: sheetChanged });
  // Its pin buttons show the set character's pins (S11).
  onRailRender(renderRulesPane);

  // A table kept in localStorage between reloads. It replays through the same
  // migrations as a loaded file, so it must come after the data is ready.
  // Applying one re-renders every panel itself.
  const restored = restore();
  refreshMood();   // the table's mood, or the open scene's (S13)

  renderSceneBar();
  if (!restored) {
    renderLayers();
    renderJournal();
    renderRoster();
    renderSpeakers();
    renderInit();
  }
  renderRail();
  applySessionState({ setActiveCharacter, renderRoster, renderSpeakers });
  // Player mode is decided after the table is restored, and it hides windows.
  applyDockMode();

  /* A handle for poking at the table from the devtools console.

     `mapInfo()` is there because two rounds of screenshots went by asking why
     a map was not reaching the players, when the answer was one property. A
     question that costs a round trip to answer is a question the tool should
     answer itself. */
  window.gaslight = {
    state, ui, computed, draw, computeLight, requestDraw, clearLocal, session,
    /* After a table has failed to load. `stored()` says what survived;
       `recover()` tries the unreadable copy again and prints the real error,
       which is what says whether the file is salvageable or the reader has a
       bug. Nothing is ever deleted on a failure, so there is always something
       for these to look at. */
    recover,
    stored() { console.table(storedTables()); return storedTables(); },
    // Every image on the open scene, where its bytes are, and whether they come.
    async mapInfo() {
      const list = state.items.filter(i => i.kind === 'image');
      if (!list.length) return console.log('This scene has no map.');
      for (const im of list) {
        const where = {
          local: 'in THIS BROWSER only. Nobody else can see it',
          room: 'shared with the room',
          cloud: 'in cloud storage',
          url: 'a link to someone else\'s host',
        }[im.src] || 'of an unknown kind';
        console.log(`Map ${im.name || im.id}: ${im.w}×${im.h}, ${where}.`, im);
        if (im.src === 'local') {
          console.log('-> Select it, open the Map window and press "Share with the room".');
        }
        if (im.src === 'room') {
          const { fetchRoomMap } = await import('./roommaps.js');
          const blob = await fetchRoomMap(im.mapId);
          console.log(blob
            ? `-> The bytes are reachable here: ${(blob.size / 1024).toFixed(0)}KB.`
            : '-> The bytes are NOT reachable. Check the console above for why.');
        }
      }
      return list;
    },
  };

  // The restored table brings its own chat log; do not greet twice.
  if (restored) toast('Restored your last table');
  /* `local` keeps it out of the room: it is written on every load, so
     broadcasting it would give the table one copy per person per refresh. */
  else addMsg({ type: 'sys', local: true, text: session.room && session.mode === 'player' ? PLAYER_WELCOME : WELCOME, time: now() });
  setTool('select');
  updateZoomLbl();
  computeLight();
  requestDraw();
  initAutosave();
  connectRoom();
}

boot();
