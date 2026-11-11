/* The character rail: vertical tabs down the right edge of the map that
   expand into panels over it.

   The rail deliberately has no scrim and no modal state. Its container passes
   the pointer straight through, so the map stays fully interactive while a
   panel is open — you can aim, drag and target with the sheet on screen.

   One character is "set" at a time, chosen from the roster or from a token. */

import { state } from './state.js';
import { $, esc, toast, safeColor } from './dom.js';
import { checkTotal, reconcile } from './character.js';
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
import { revealWin } from './dock.js';
import { applyAccent } from './theme.js';
import {
  isPlayerMode, PLAYER_CHAR_ID, startPlayerCharacter, ensurePlayerToken,
} from './session.js';
import { publishMyToken } from './sync.js';
import { tableHost } from './sheethost.js';
import { mountSection } from '../../scripts/check20/sheet/mount.js';
import { resetPlayUi } from '../../scripts/check20/sheet/sections/play.js';

let activeId = null;
let openSection = null;

/* Which inner tab each multi-tab section shows. Kept per session, not per
   character, so switching characters leaves you where you were looking. */
const subTab = { kit: 'features' };

export const activeCharacter = () => state.chars.find(c => c.id === activeId) || null;

/* The section the Sheet button on the quick bar opens again (S11). */
let lastSection = 'checks';
export const activeCharacterId = () => activeId;
export const openSectionName = () => openSection;

/** Put a character in the rail, optionally opening a section with it. */
export function setActiveCharacter(ch, section = 'checks') {
  if (!ch) return;
  if (ch.id !== activeId) { resetFeaturePicker(); resetGearBrowser(); resetSpellBrowser(); resetPlayUi(); }
  activeId = ch.id;
  setNotifyFocus(ch.name);
  if (section) openSection = section;
  if (isDraft(ch)) ensureCreatorData().then(renderRail).catch(() => { });
  renderRail();
  renderRoster();   // the roster marks which character is set
}

export function clearActiveCharacter() {
  activeId = null;
  setNotifyFocus('');
  openSection = null;
  renderRail();
  renderRoster();
}

/* Names the roster and token card already use. */
/** Open a character's rail, on a named section. The token card uses this to
    jump straight to their kit or their spells rather than dropping everyone on
    Checks and making them find it. */
export const openSheet = (ch, section = 'checks') => setActiveCharacter(ch, section);
export const closeSheet = () => clearActiveCharacter();

/** The quick bar's Sheet button: open the sheet on the section it was last
    on, or shut it (S11). */
export function toggleSheet() {
  if (!activeCharacter()) return;
  openSection = openSection ? null : (lastSection || 'checks');
  renderRail();
}

export const sheetIsOpen = () => !!openSection && !!activeCharacter();

/** The rail's funnel, for the quick bar and the Rules pane (S11). */
export const sheetChanged = ch => changed(ch);

export function refreshSheet(ch) {
  if (activeId && (!ch || ch.id === activeId)) renderRail();
}

/* Every edit funnels through here so rail, roster, token card and map agree. */
function changed(ch) {
  reconcile(ch);
  renderRail();
  renderRoster();
  refreshTokenCard();
  requestDraw();
}

/* ---- rail ---- */

const SECTION_NAMES = {
  checks: 'Checks', kit: 'Features & Inventory', spells: 'Spells',
  prog: 'Progression', bio: 'Bio',
};

/* Sections with inner tabs: the tab list, and what each tab renders. */
const TABBED = {
  kit: {
    tabs: () => [['features', 'Features'], ['gear', 'Inventory']],
    render: (ch, t) => t === 'gear' ? renderGearPanel(ch) : renderFeaturesPanel(ch),
  },
};

const SECTIONS = {
  checks: renderChecksPanel,
  prog: renderProgressionPanel,
  // S9: Favourites and All are tabs inside the shared Spells section.
  spells: renderSpellsPanel,
  bio: renderBioPanel,
};

function subTabBar(sec, ch) {
  const bar = document.createElement('div');
  bar.className = 'subtabs';
  bar.innerHTML = TABBED[sec].tabs(ch).map(([k, label]) =>
    `<button type="button" data-sub="${k}" class="${k === subTab[sec] ? 'on' : ''}">${label}</button>`).join('');
  bar.addEventListener('click', e => {
    const b = e.target.closest('[data-sub]');
    if (!b || b.dataset.sub === subTab[sec]) return;
    subTab[sec] = b.dataset.sub;
    resetFeaturePicker(); resetGearBrowser();
    renderRail();
  });
  return bar;
}

const railListeners = [];
/** Run `fn` after every redraw of the rail (active character, name, conditions). */
export const onRailRender = fn => { railListeners.push(fn); };

export function renderRail() {
  drawRail();
  for (const fn of railListeners) fn();
}

function drawRail() {
  const rail = $('edgeRail');
  const panel = $('edgePanel');
  const ch = activeCharacter();
  if (ch && isDraft(ch) && !openSection) openSection = 'checks';
  if (openSection) lastSection = openSection;
  /* S11: the sheet opens from the quick bar's Sheet button, so the rail (its
     tab column too) is there only while a section is open. */
  const shown = !!ch && !!openSection;
  rail.hidden = !shown;
  /* The right-hand river stops short of the rail's tab column, and only when
     there is one — otherwise a table with no character set leaves a 46px gap
     down the map for a column that is not there. The river comes before the
     rail in the markup, so CSS cannot see it from there. */
  document.body.classList.toggle('rail-on', shown);
  if (!ch) return;
  applyAccent(rail, ch.theme);   // the companion's per-character colour pair
  reconcile(ch);
  const creating = isDraft(ch);
  rail.classList.toggle('creating', creating);

  for (const tab of rail.querySelectorAll('.edgetab')) tab.classList.toggle('on', tab.dataset.sec === openSection);

  // Keep the scroll position across re-renders of the same section.
  const keepScroll = panel.dataset.sec === openSection ? panel.scrollTop : 0;
  panel.hidden = !openSection;
  panel.innerHTML = '';
  panel.dataset.sec = openSection || '';
  if (!openSection) return;

  const sec = openSection;
  const head = document.createElement('div');
  head.className = 'edgepanelhead';
  head.innerHTML = `
    <span class="sheetdot" style="background:${safeColor(ch.color)}"></span>
    <span class="sectionname">${esc(creating ? 'Create' : SECTION_NAMES[sec] || sec)}</span>
    <span class="sep">/</span>
    <h3>${esc(ch.name || (creating ? 'New character' : 'Unnamed'))}</h3>
    <span class="sheetsub">${esc([ch.species, ch.classKey, ch.pathName].filter(Boolean).join(' · '))}</span>
    <button class="icobtn" data-rail="close" title="Close (Esc)">
      <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
    </button>`;
  panel.appendChild(head);

  if (creating) panel.appendChild(renderCreator(ch));
  else if (TABBED[sec]) {
    panel.appendChild(subTabBar(sec, ch));
    panel.appendChild(TABBED[sec].render(ch, subTab[sec]));
  } else panel.appendChild(SECTIONS[sec](ch));

  panel.scrollTop = keepScroll;
}

/* ---- Checks panel ---- */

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
    const head = i.closest('.edgepanel').querySelector('.edgepanelhead');
    head.querySelector('h3').textContent = ch.name || 'Unnamed';
    head.querySelector('.sheetdot').style.background = ch.color;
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
      openSection = 'checks';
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
      openSection = 'kit';
      subTab.kit = 'features';
      openSpeciesDrill();
      ensureFeatureData().then(renderRail).catch(() => { });
      if (ch) refreshSheet(ch); else renderRail();
    },
  });

  $('edgeRail').addEventListener('click', e => {
    if (e.target.closest('[data-rail=close]')) { openSection = null; return renderRail(); }
    const tab = e.target.closest('.edgetab');
    if (!tab) return;
    const sec = tab.dataset.sec;
    openSection = openSection === sec ? null : sec;
    resetFeaturePicker(); resetGearBrowser(); resetSpellBrowser();
    // Load what a section reads before it is first drawn. Progression and Bio
    // read species and class data too.
    const needs = {
      kit: () => Promise.all([ensureFeatureData(), ensureGearData()]),
      spells: ensureSpellData,
      prog: ensureFeatureData,
      bio: ensureFeatureData,
    }[openSection];
    if (needs) needs().then(renderRail).catch(() => { });
    renderRail();
  });

  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !openSection) return;
    if (e.target.closest('.edgepanel')) return;   // fields handle their own Esc
    openSection = null;
    renderRail();
  });
}
