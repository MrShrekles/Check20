/* The character sheet window (S14).

   It used to be a rail of icon buttons down the right edge of the map. It is
   now one window of the window system (dock.js) that wears the Companion's own
   tabs: Play (with Bio), Features & Inventory (Class, Inventory, Spells),
   Rules and Progression. Wounds, Armor, Mana and the class resource sit in a
   strip under the head on every tab, and stay when the window is folded.

   It never takes the map's pointer away: it floats or docks, and it fades while
   the map is being used (sheetfade.js). One character is "set" at a time,
   chosen from the roster or from a token; a player has one window, the
   Narrator one per character. */

import { state } from './state.js';
import { $, esc, toast, safeColor, toastDocs } from './dom.js';
import { checkTotal, reconcile, woundsMax, manaMax } from './character.js';
import { addMsg, now, renderSpeakers } from './chat.js';
import { d20, fmtMod } from './dice.js';
import { renderInit, addCombatant, clampTurn } from './initiative.js';
import { renderRoster } from './roster.js';
import { setNotifyFocus } from './notify.js';
import { refreshTokenCard } from './tokencard.js';
import { requestDraw } from './view.js';
import { placeOrBring } from './placement.js';
import { renderFeaturesPanel, initFeatures, ensureFeatureData, resetFeaturePicker, openSpeciesDrill } from './features.js';
import { renderGearPanel, initGear, ensureGearData, resetGearBrowser } from './gear.js';
import { renderSpellsPanel, initSpells, ensureSpellData, resetSpellBrowser } from './spells.js';
import { renderProgressionPanel, initProgression } from './progression.js';
import { renderBioPanel, initBio } from './bio.js';
import { renderCreator, initCreator, ensureCreatorData, isDraft } from './creator.js';
import {
  revealWin, registerWin, unregisterWin, setWinTitle, closeWin, toggleWin, isOpen, onWinState, setWinPopped,
} from './dock.js';
import { setHome, dropHome } from './sheethome.js';
import { attachGlossaryTips } from './glossary.js';
import { applyAccent } from './theme.js';
import {
  isPlayerMode, PLAYER_CHAR_ID, startPlayerCharacter, ensurePlayerToken,
} from './session.js';
import { publishMyToken } from './sync.js';
import { tableHost } from './sheethost.js';
import { load } from './data.js';
import { rulesHost } from './rulespane.js';
import { TABS, defaultView, cloneView, tabOf, showSection, subOf } from './sheettabs.js';

// The Companion's nav pictures, found from this file so the table and the popped-out sheet page both reach them.
const TAB_ICONS = new URL('../../assets/icons/', import.meta.url).href;
import { mountSection } from '../../scripts/check20/sheet/mount.js';
import { resetPlayUi, hasMana } from '../../scripts/check20/sheet/sections/play.js';
import { resetLoyaltyUi } from '../../scripts/check20/sheet/sections/loyalty.js';

let activeId = null;

/* Where each window is looking (tab and inner tab), by character. A window
   that has not been looked at yet starts where the last one was, so a sheet
   opens on the tab you were last using (the quick bar's Sheet button). */
const views = new Map();
let lastView = defaultView();
const viewOf = id => {
  if (!views.has(id)) views.set(id, cloneView(lastView));
  return views.get(id);
};

/* One window per character: id -> { key, el, strip, tabs, subs, scroll }. */
const sheetWins = new Map();
const keyOf = id => 'sheet:' + id;

export const activeCharacter = () => state.chars.find(c => c.id === activeId) || null;
export const activeCharacterId = () => activeId;
export const openSectionName = () => (sheetIsOpen() ? viewOf(activeId).tab : null);

/** Put a character in a window, optionally on a named section (the old rail
    names `checks`, `kit`, `spells`, `prog`, `bio` still work). With no section
    the window stays on the tab it was last on. */
export function setActiveCharacter(ch, section = null) {
  if (!ch) return;
  if (ch.id !== activeId) { resetFeaturePicker(); resetGearBrowser(); resetSpellBrowser(); resetPlayUi(); resetLoyaltyUi(); }
  activeId = ch.id;
  setNotifyFocus(ch.name);
  const w = windowFor(ch);
  /* A player has the one window; the Narrator keeps as many as they open. */
  if (isPlayerMode()) for (const [id, o] of sheetWins) if (id !== ch.id) closeWin(o.key);
  const view = viewOf(ch.id);
  if (section) showSection(view, section);
  lastView = cloneView(view);
  if (isDraft(ch)) ensureCreatorData().then(renderRail).catch(() => { });
  loadFor(view);
  revealWin(w.key);   // opens it, unfolds it, brings it forward, draws it
  runListeners();
  renderRoster();   // the roster marks which character is set
}

/** Close every sheet and set nobody. */
export function clearActiveCharacter() {
  activeId = null;
  setNotifyFocus('');
  for (const w of sheetWins.values()) closeWin(w.key);
  runListeners();
  renderRoster();
}

/* Names the roster and token card already use. */
/** Open a character's sheet, on a named section. The token card uses this to
    jump straight to their kit or their spells rather than dropping everyone on
    Play and making them find it. */
export const openSheet = (ch, section = null) => setActiveCharacter(ch, section);
export const closeSheet = () => clearActiveCharacter();

/** The quick bar's Sheet button: open the set character's window on the tab it
    was last on, or shut it (S11). A folded window is unfolded first. */
export function toggleSheet() {
  const ch = activeCharacter();
  if (!ch) return;
  const w = sheetWins.get(ch.id);
  if (!w || !isOpen(w.key)) return setActiveCharacter(ch);
  toggleWin(w.key);
}

export const sheetIsOpen = () => {
  const w = sheetWins.get(activeId);
  return !!w && isOpen(w.key) && !!activeCharacter();
};

/** The sheet's funnel, for the quick bar and the Rules pane (S11). */
export const sheetChanged = ch => changed(ch);

export function refreshSheet(ch) {
  if (!ch || ch.id === activeId || sheetWins.has(ch.id)) renderRail();
}

/* Every edit funnels through here so sheet, roster, token card and map agree. */
function changed(ch) {
  reconcile(ch);
  renderRail();
  renderRoster();
  refreshTokenCard();
  requestDraw();
}

/* ---- the window ---- */

const railListeners = [];
/** Run `fn` after every redraw of the sheet (active character, name, conditions). */
export const onRailRender = fn => { railListeners.push(fn); };
const runListeners = () => { for (const fn of railListeners) fn(); };

export function renderRail() {
  for (const id of [...sheetWins.keys()]) drawWindow(id);
  runListeners();
}

/* What a tab needs loaded before it can be drawn. */
function needsFor(view) {
  const sub = subOf(view);
  if (view.tab === 'kit') {
    return sub === 'spells' ? ensureSpellData() : Promise.all([ensureFeatureData(), ensureGearData()]);
  }
  if (view.tab === 'prog' || (view.tab === 'play' && sub === 'bio')) return ensureFeatureData();
  if (view.tab === 'play' && sub === 'loyalty') return load('loyalty-scenes');
  return null;
}
function loadFor(view) {
  const p = needsFor(view);
  if (p) p.then(renderRail).catch(() => { });
}

/** The window for a character, made the first time it is asked for. */
function windowFor(ch) {
  const old = sheetWins.get(ch.id);
  if (old) return old;
  const el = document.createElement('div');
  el.className = 'sheetwin';
  el.dataset.char = ch.id;
  el.hidden = true;
  el.innerHTML = `
    <div class="sheetstrip" aria-label="Wounds, Armor and resources"></div>
    <div class="gwinbody sheetbody">
      <div class="sheettabs" role="tablist"></div>
      <div class="subtabs sheetsubs"></div>
      <div class="sheetscroll"></div>
    </div>`;
  const w = {
    key: keyOf(ch.id), el, id: ch.id,
    strip: el.querySelector('.sheetstrip'),
    tabs: el.querySelector('.sheettabs'),
    subs: el.querySelector('.sheetsubs'),
    scroll: el.querySelector('.sheetscroll'),
  };
  /* A second window opens floating and a little off the first, so two sheets do
     not land on the same spot; the first docks where the rail used to be. */
  const n = sheetWins.size;
  const first = n === 0
    ? { docked: true, side: 'right' }
    : { docked: false, side: 'right', x: 120 + 36 * (n % 6), y: 70 + 30 * (n % 6) };
  sheetWins.set(ch.id, w);
  registerWin({
    key: w.key, title: '', el, body: el.querySelector('.sheetbody'),
    render: () => drawWindow(ch.id), wide: true, resizable: true, first,
    onPop: () => togglePop(ch.id),
  });
  setHome(ch.id, () => el);
  $('stage').appendChild(el);

  w.tabs.addEventListener('click', e => {
    const b = e.target.closest('[data-tab]');
    if (!b) return;
    const view = viewOf(ch.id);
    if (b.dataset.tab === view.tab) return;
    view.tab = b.dataset.tab;
    leaveTab(view);
  });
  w.subs.addEventListener('click', e => {
    const b = e.target.closest('[data-sub]');
    const view = viewOf(ch.id);
    if (!b || b.dataset.sub === subOf(view)) return;
    view.sub[view.tab] = b.dataset.sub;
    leaveTab(view);
  });
  return w;
}

/* ---- pop out (S14 phase 2) ----

   The sheet can move into its own browser window for a second screen. It is
   the same live element, moved into that window's document: the table keeps
   all the state and does all the drawing, rolls still post to the table's
   chat, and nothing about saving or syncing changes. The tray, tips and toasts
   the sheet opens follow it (sheethome.js, dom.js toastDocs, glossary.js).
   Closing that window, or its cross, brings the sheet home. A reload of the
   table closes it, since a window cannot outlive the page that drew it. */

const POP_URL = new URL('../sheet-pop.html', import.meta.url).href;
const POP_FEATURES = 'popup=yes,width=560,height=860';
const ROOT_ATTRS = ['class', 'data-theme', 'style', 'lang'];

const togglePop = id => (sheetWins.get(id)?.pop ? popIn(id) : popOut(id));

/* The theme, the text size and the rest ride on the page's root element. */
function copyRoot(doc) {
  const from = document.documentElement, to = doc.documentElement;
  for (const a of ROOT_ATTRS) {
    const v = from.getAttribute(a);
    if (v === null) to.removeAttribute(a); else to.setAttribute(a, v);
  }
}

/* The table's stylesheets and fonts, copied in. */
function prepareDoc(doc, ch) {
  doc.title = `${ch.name || 'Sheet'} - Check20`;
  const meta = doc.createElement('meta');
  meta.name = 'viewport';
  meta.content = 'width=device-width, initial-scale=1';
  doc.head.appendChild(meta);
  for (const n of document.head.querySelectorAll('link[rel="stylesheet"], style')) {
    if (n.tagName === 'LINK') {
      const l = doc.createElement('link');
      l.rel = 'stylesheet';
      l.href = n.href;   // the resolved address: the new window has the same origin
      doc.head.appendChild(l);
    } else doc.head.appendChild(doc.importNode(n, true));
  }
  copyRoot(doc);
  doc.body.className = ('sheetpop ' + document.body.className.replace(/\b(map-busy|target-picking)\b/g, '')).trim();
}

function popOut(id) {
  const w = sheetWins.get(id);
  if (!w || w.pop) return;
  /* The window opens inside the click that asked for it, which is what lets a
     popup blocker through. It is filled once its page has loaded. */
  const win = window.open(POP_URL, `gaslight-sheet-${id}`, POP_FEATURES);
  if (!win) return toast('The browser blocked the new window. Allow pop-ups for this page, then try again.');
  const pop = { win, doc: null, ready: false, timer: 0, obs: null };
  w.pop = pop;
  const t0 = Date.now();
  pop.timer = setInterval(() => {
    if (win.closed) return popIn(id);
    if (pop.ready) return;
    let loaded = false;
    try { loaded = win.document.readyState === 'complete' && win.location.href !== 'about:blank'; } catch { /* still opening */ }
    if (!loaded) {
      if (Date.now() - t0 < 4000) return;
      toast('The sheet window did not open.');
      return popIn(id);
    }
    fillPop(id, pop);
  }, 60);
}

function fillPop(id, pop) {
  const w = sheetWins.get(id);
  const ch = state.chars.find(c => c.id === id);
  if (!w || !ch || w.pop !== pop) return popIn(id);
  const doc = pop.win.document;
  pop.doc = doc;
  pop.ready = true;
  prepareDoc(doc, ch);
  pop.obs = new MutationObserver(() => copyRoot(doc));
  pop.obs.observe(document.documentElement, { attributes: true, attributeFilter: ROOT_ATTRS });
  toastDocs.add(doc);
  attachGlossaryTips(doc);
  pop.win.addEventListener('pagehide', () => popIn(id));
  setWinPopped(w.key, { win: pop.win, doc });
  drawWindow(id);
  try { pop.win.focus(); } catch { /* the browser decides */ }
}

/** Bring the sheet home and close the second window. */
function popIn(id) {
  const w = sheetWins.get(id);
  const pop = w?.pop;
  if (!pop) return;
  w.pop = null;
  clearInterval(pop.timer);
  pop.obs?.disconnect();
  if (pop.ready) {
    toastDocs.delete(pop.doc);
    setWinPopped(w.key, null);   // back where the layout says it lives
  }
  try { if (!pop.win.closed) pop.win.close(); } catch { /* already gone */ }
}

/** The field being typed in on any sheet, in the table or a popped-out window. */
export function focusedSheetField() {
  const docs = [document];
  for (const w of sheetWins.values()) if (w.pop?.doc) docs.push(w.pop.doc);
  for (const d of docs) {
    const f = d.activeElement;
    if (f?.closest?.('.sheetwin') && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName)) return f;
  }
  return null;
}

/* A tab or inner tab was chosen: drop the pickers the old place left open,
   load what the new place reads, draw. */
function leaveTab(view) {
  lastView = cloneView(view);
  resetFeaturePicker(); resetGearBrowser(); resetSpellBrowser();
  loadFor(view);
  renderRail();
}

const subLine = ch => [ch.species, ch.classKey, ch.pathName].filter(Boolean).join(' · ');

function headHtml(ch, creating) {
  const name = ch.name || (creating ? 'New character' : 'Unnamed');
  return `<span class="sheetdot" style="background:${safeColor(ch.color)}"></span>
    <span class="sheetname">${esc(name)}</span>
    <span class="sheetsub">${esc(creating ? 'Create' : subLine(ch))}</span>`;
}

/* Wounds, Armor, Mana and the class resource, read with the shared maths the
   Play section uses (woundsMax, manaMax, hasMana). Numbers only: they are
   changed in Play. */
function stripHtml(ch) {
  const wm = woundsMax(ch), mm = manaMax(ch);
  const cur = +ch.res.hp.current || 0;
  const pct = wm > 0 ? Math.max(0, Math.min(100, cur / wm * 100)) : 0;
  const stat = (label, val, max, cls = '') => `
    <span class="sstat ${cls}" title="${esc(label)}"><small>${esc(label)}</small><b>${val}</b><i>/ ${max}</i></span>`;
  const rc = ch.res.classRes;
  return `
    <div class="sstats">
      ${stat('Wounds', cur, wm, 'wounds')}
      ${stat('Armor', +ch.res.armor.current || 0, ch.res.armor.max)}
      ${hasMana(ch, mm) ? stat('Mana', +ch.res.mana.current || 0, mm) : ''}
      ${stat(rc.label || 'Class', +rc.current || 0, rc.max)}
    </div>
    <div class="woundbar" aria-hidden="true"><i style="width:${pct}%"></i></div>`;
}

function drawWindow(id) {
  const w = sheetWins.get(id);
  if (!w) return;
  const ch = state.chars.find(c => c.id === id);
  if (!ch) {
    popIn(id);
    sheetWins.delete(id); views.delete(id); dropHome(id);
    unregisterWin(w.key);
    return;
  }
  if (!isOpen(w.key)) return;
  const view = viewOf(id);
  applyAccent(w.el, ch.theme);   // the companion's per-character colour pair
  reconcile(ch);
  const creating = isDraft(ch);
  w.el.classList.toggle('creating', creating);
  setWinTitle(w.key, headHtml(ch, creating));
  w.strip.hidden = creating;
  w.tabs.hidden = creating;
  if (!creating) w.strip.innerHTML = stripHtml(ch);

  const tab = tabOf(view.tab);
  const sub = subOf(view);
  w.tabs.innerHTML = TABS.map(t => `
    <button type="button" role="tab" data-tab="${t.key}" class="${t.key === view.tab ? 'on' : ''}"
      aria-selected="${t.key === view.tab}" title="${esc(t.label)}">${t.icon
        ? `<img class="stabico" src="${TAB_ICONS}${t.icon}" alt="" aria-hidden="true">` : ''}<span>${esc(t.label)}</span></button>`).join('');
  w.subs.hidden = creating || !tab.subs;
  w.subs.innerHTML = !creating && tab.subs
    ? tab.subs.map(([k, label]) => `<button type="button" data-sub="${k}" class="${k === sub ? 'on' : ''}">${esc(label)}</button>`).join('')
    : '';

  // Keep the scroll position across re-renders of the same place.
  const at = creating ? 'create' : `${view.tab}:${sub}`;
  const keepScroll = w.scroll.dataset.at === at ? w.scroll.scrollTop : 0;
  w.scroll.innerHTML = '';
  w.scroll.dataset.at = at;
  w.scroll.appendChild(creating ? renderCreator(ch) : tabContent(ch, view, sub));
  w.scroll.scrollTop = keepScroll;
}

function tabContent(ch, view, sub) {
  switch (view.tab) {
    case 'kit':
      return sub === 'gear' ? renderGearPanel(ch) : sub === 'spells' ? renderSpellsPanel(ch) : renderFeaturesPanel(ch);
    case 'rules': {
      const el = document.createElement('div');
      mountSection('rules', el, rulesHost(ch));
      return el;
    }
    case 'prog':
      return renderProgressionPanel(ch);
    default:
      return sub === 'bio' ? renderBioPanel(ch) : sub === 'loyalty' ? renderLoyaltyPanel(ch) : renderChecksPanel(ch);
  }
}

/* ---- Play tab ---- */

// Loyalty (S18): the shared section, the same one the Companion draws.
function renderLoyaltyPanel(ch) {
  const el = document.createElement('div');
  mountSection('loyalty', el, tableHost(ch, changed));
  return el;
}

function renderChecksPanel(ch) {
  const frag = document.createDocumentFragment();
  // The Character block is the table's own (token, Initiative); the rest is
  // the shared Play section (one-sheet S7), the same one the Companion draws.
  frag.appendChild(identityBlock(ch));
  const play = document.createElement('div');
  mountSection('play', play, tableHost(ch, changed));
  frag.appendChild(play);
  return frag;
}

function block(title, cog) {
  const el = document.createElement('div');
  el.className = 'sblock';
  el.innerHTML = cog
    ? `<div class="sblockhead"><h4>${title}</h4>
         <button class="cogbtn" data-cog title="${cog}">⚙</button></div>`
    : `<h4>${title}</h4>`;
  return el;
}

function identityBlock(ch) {
  const el = block('Character');
  const wrap = document.createElement('div');
  wrap.className = 'sidrow';
  wrap.innerHTML = `
    <input class="full" data-idf="name" value="${esc(ch.name)}" placeholder="Name">
    <input type="color" data-idf="color" value="${ch.color}" title="Token colour">
    <button class="tbbtn" data-act="place">Place token</button>
    <button class="tbbtn" data-act="init" title="d20 + Agility">Initiative</button>`;
  el.appendChild(wrap);

  wrap.querySelectorAll('[data-idf]').forEach(i => i.addEventListener('input', () => {
    ch[i.dataset.idf] = i.value;
    if (i.dataset.idf === 'name') setNotifyFocus(ch.name);
    if (i.dataset.idf === 'color') recolourTokens(ch);
    setWinTitle(keyOf(ch.id), headHtml(ch, false));
    renderRoster(); renderSpeakers(); requestDraw();
  }));
  wrap.querySelector('[data-act=place]').addEventListener('click', () => placeToken(ch));
  wrap.querySelector('[data-act=init]').addEventListener('click', () => rollInitiative(ch));
  return el;
}

function recolourTokens(ch) {
  for (const it of state.items) if (it.charId === ch.id) it.color = ch.color;
}

/* Drop a token bound to this character at the centre of the view.

   One body each: placing again brings the token you already have rather than
   leaving a twin on the map. That rule now lives in placement.js, where the
   roster and the party's minions can follow it too. Anything that really does
   copy a character is its own feature. */
export const placeToken = ch => {
  const r = placeOrBring(
    i => i.charId === ch.id,
    { charId: ch.id, color: ch.color, name: ch.name || 'Unnamed' },
    ch.name || 'Token',
  );
  // A player's own token is theirs to report; the Narrator's map grows it from the move.
  if (r.it && isPlayerMode() && ch.id === PLAYER_CHAR_ID) publishMyToken();
  return r;
};

function rollInitiative(ch) {
  const agi = checkTotal(ch, 'agi');
  const r = d20() + agi;
  addCombatant(ch.name || 'Unnamed', r, { charId: ch.id });
  // `turn` indexes the played order, which is shorter than the list when the
  // opposition acts as one, so only initiative.js can clamp it safely.
  clampTurn();
  revealWin('init');
  renderInit();
  addMsg({ kind: 'sys', text: `${ch.name || 'Unnamed'} rolls Initiative: ${r} (d20 ${fmtMod(agi)})`, time: now() });
}

/* ---- wiring ---- */

export function initSheet() {
  initCreator({
    changed: ch => { renderRail(); renderRoster(); },
    finished: (ch, { blank }) => {
      showSection(viewOf(ch.id), 'play');
      reconcile(ch);
      renderRail(); renderRoster(); renderSpeakers();
      /* A player has no Token tool, so finishing a character is the moment
         they get one — waiting for the narrator to notice and place it by
         hand is not a welcome. */
      if (isPlayerMode() && ch.id === PLAYER_CHAR_ID) {
        // No token means nowhere to stand yet, and ensurePlayerToken has said so.
        if (!ensurePlayerToken()) return;
        publishMyToken();
        toast(`${ch.name || 'You'} are at the table.`);
        return;
      }
      toast(blank ? 'Blank character added' : `${ch.name} is ready`);
    },
    /* A player who is not ready to build yet: the table, not the wizard. The
       Party tab's New character button is the way back. */
    skipped: ch => {
      state.chars = state.chars.filter(c => c !== ch);
      clearActiveCharacter();
      renderRail(); renderRoster(); renderSpeakers();
      toast('Make a character from the Party tab when you are ready.');
    },
    cancelled: ch => {
      state.chars = state.chars.filter(c => c !== ch);
      clearActiveCharacter();
      renderSpeakers();
      /* A player who abandons the wizard has no character at all, which is
         where they came in. Offer it again rather than leaving them with an
         empty rail and no way back. */
      if (isPlayerMode() && ch.id === PLAYER_CHAR_ID) {
        const fresh = startPlayerCharacter();
        if (fresh) { setActiveCharacter(fresh); renderRail(); renderRoster(); }
      }
    },
  });

  // The features panel re-renders through the same funnel as every other edit.
  initFeatures(changed, c => tableHost(c, changed));
  initGear(changed);
  initSpells(changed);
  initProgression(changed);
  /* Bio's Change button opens the one species picker the table has: the
     Features Identity drill (choosing a species is shared in S8). */
  initBio(changed, {
    pickSpecies: ch => {
      resetGearBrowser(); resetSpellBrowser();
      const who = ch || activeCharacter();
      if (who) { showSection(viewOf(who.id), 'features'); lastView = cloneView(viewOf(who.id)); }
      openSpeciesDrill();
      ensureFeatureData().then(renderRail).catch(() => { });
      if (ch) refreshSheet(ch); else renderRail();
    },
  });

  // A popped-out sheet cannot outlive the page that drew it.
  window.addEventListener('pagehide', () => {
    for (const w of sheetWins.values()) {
      try { w.pop?.win.close(); } catch { /* already gone */ }
    }
  });

  /* A window shut, opened or folded from its own head or Esc: the quick bar's
     Sheet button follows. */
  onWinState(key => { if (key.startsWith('sheet:')) runListeners(); });
}
