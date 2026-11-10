/* The character rail: vertical tabs down the right edge of the map that
   expand into panels over it.

   The rail deliberately has no scrim and no modal state. Its container passes
   the pointer straight through, so the map stays fully interactive while a
   panel is open — you can aim, drag and target with the sheet on screen.

   One character is "set" at a time, chosen from the roster or from a token. */

import { state } from './state.js';
import { $, esc, toast, safeColor } from './dom.js';
import {
  CHECKS, ALL_CHECKS, checkTotal, checkLabel, woundsMax, manaMax, manaInfo, castingSource,
  movement, lowLight, reconcile, applyDamage, heal,
} from './character.js';
import { partsLine } from '../../scripts/check20/rules.js';
import { grouped, disadvantageFor, hasCondition, toggleCondition, MAJOR } from './conditions.js';
import { rollCheck, addMsg, now, renderSpeakers } from './chat.js';
import { askRoll } from './rolltray.js';
import { d20, fmtMod } from './dice.js';
import { renderInit, addCombatant, clampTurn } from './initiative.js';
import { renderRoster } from './roster.js';
import { setNotifyFocus } from './notify.js';
import { refreshTokenCard } from './tokencard.js';
import { recoveryBlock } from './recovery.js';
import { requestDraw } from './view.js';
import { placeOrBring } from './placement.js';
import { renderFeaturesPanel, initFeatures, ensureFeatureData, resetFeaturePicker, openSpeciesDrill } from './features.js';
import { renderGearPanel, initGear, ensureGearData, resetGearBrowser } from './gear.js';
import {
  renderSpellsPanel, initSpells, ensureSpellData, resetSpellBrowser, spellTabs, recoverButton, askRecoverMana,
} from './spells.js';
import {
  canRecoverMana, customResources, addCustomResource, stepCustomResource, setCustomResource,
  editCustomResource, removeCustomResource,
} from './resources.js';
import { renderRefPanel, initReference, refTabs } from './reference.js';
import { ensureTableData } from './tables.js';
import { renderProgressionPanel, initProgression } from './progression.js';
import { renderBioPanel, initBio } from './bio.js';
import { renderCreator, initCreator, ensureCreatorData, isDraft } from './creator.js';
import { revealWin } from './dock.js';
import { applyAccent } from './theme.js';
import {
  isPlayerMode, PLAYER_CHAR_ID, startPlayerCharacter, ensurePlayerToken,
} from './session.js';
import { publishMyToken } from './sync.js';

let activeId = null;
let openSection = null;

/* Which inner tab each multi-tab section shows. Kept per session, not per
   character, so switching characters leaves you where you were looking. */
const subTab = { kit: 'features', spells: 'favorites', ref: 'tables' };

/* Damage and heal notes, kept per character so they survive a re-render. */
const notes = new Map();

/* Which characters have the Health cog open. Every edit re-renders the panel,
   and the drawer used to snap shut each time — tolerable for one number,
   not for adding three resources in a row. */
const cogOpen = new Set();

export const activeCharacter = () => state.chars.find(c => c.id === activeId) || null;
export const activeCharacterId = () => activeId;
export const openSectionName = () => openSection;

/** Put a character in the rail, optionally opening a section with it. */
export function setActiveCharacter(ch, section = 'checks') {
  if (!ch) return;
  if (ch.id !== activeId) { resetFeaturePicker(); resetGearBrowser(); resetSpellBrowser(); }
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
  prog: 'Progression', bio: 'Bio', ref: 'Rules',
};

/* Sections with inner tabs: the tab list, and what each tab renders. */
const TABBED = {
  kit: {
    tabs: () => [['features', 'Features'], ['gear', 'Inventory']],
    render: (ch, t) => t === 'gear' ? renderGearPanel(ch) : renderFeaturesPanel(ch),
  },
  spells: { tabs: ch => spellTabs(ch), render: (ch, t) => renderSpellsPanel(ch, t) },
  ref: { tabs: () => refTabs(), render: (ch, t) => renderRefPanel(ch, t) },
};

const SECTIONS = {
  checks: renderChecksPanel,
  prog: renderProgressionPanel,
  bio: renderBioPanel,
};

function note(text) {
  const el = document.createElement('div');
  el.className = 'sempty';
  el.textContent = text;
  return el;
}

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
  rail.hidden = !ch;
  /* The right-hand river stops short of the rail's tab column, and only when
     there is one — otherwise a table with no character set leaves a 46px gap
     down the map for a column that is not there. The river comes before the
     rail in the markup, so CSS cannot see it from there. */
  document.body.classList.toggle('rail-on', !!ch);
  if (!ch) return;
  applyAccent(rail, ch.theme);   // the companion's per-character colour pair
  reconcile(ch);
  const creating = isDraft(ch);
  if (creating && !openSection) openSection = 'checks';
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
  frag.appendChild(identityBlock(ch));
  frag.appendChild(checksBlock(ch));
  frag.appendChild(healthBlock(ch));
  frag.appendChild(recoveryBlock(ch, changed, block));
  frag.appendChild(conditionsBlock(ch));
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

/* A block's editor drawer: the numbers that feed the derived values, kept
   behind a cog so the panel stays about play rather than setup. The model has
   carried these fields since the start; nothing on the sheet ever showed them. */
function modifierDrawer(ch, changed) {
  /* What the two overrides would be if left alone, for their placeholder and
     their first option: show the default and where it came from (D13). */
  const worked = manaInfo({ ...ch, res: { ...ch.res, mana: { ...ch.res.mana, flat: null } } });
  const found = castingSource({ ...ch, castingCheck: '' });
  const d = document.createElement('div');
  d.className = 'smods';
  d.hidden = !cogOpen.has(ch.id);
  d.innerHTML = `
    <div class="smodgrid">
      <label>Wound bonus
        <input type="number" data-mod-f="res.hp.bonus" value="${ch.res.hp.bonus || 0}"
          title="Added to Agility + Strength + Survival">
      </label>
      <label>Move mod
        <input type="number" data-mod-f="moveMod" value="${ch.moveMod || 0}" title="Feet, added to the base 30">
      </label>
      <label>Low light mod
        <input type="number" data-mod-f="lowlightMod" value="${ch.lowlightMod || 0}" title="Feet, added to the base 30">
      </label>
      <label>Resource name
        <input type="text" data-mod-f="res.classRes.label" value="${esc(ch.res.classRes.label || '')}"
          maxlength="18" placeholder="Class">
      </label>
      <label>Mana bonus
        <input type="number" data-mod-f="res.mana.bonus" value="${ch.res.mana.bonus || 0}"
          title="Added on top of whatever the base works out to">
      </label>
      <label>Mana base
        <input type="number" min="0" data-mod-f="res.mana.flat"
          value="${Number.isFinite(ch.res.mana.flat) ? ch.res.mana.flat : ''}"
          placeholder="${worked.base}, worked out"
          title="Worked out: ${esc(partsLine(worked.baseParts) || 'nothing')}. A number here replaces that outright. Leave it empty to keep working it out.">
      </label>
      <label>Casts on
        <select data-mod-f="castingCheck">
          <option value=""${ch.castingCheck ? '' : ' selected'}>${esc(checkLabel(found.key))}, ${esc(found.from || 'the default')}</option>
          ${ALL_CHECKS.map(c => `<option value="${c.key}"${ch.castingCheck === c.key ? ' selected' : ''}>${esc(checkLabel(c.key))}, by hand</option>`).join('')}
        </select>
      </label>
    </div>
    <div class="hint">Wounds and Mana are worked out from the checks and the
      class's own words; these are the bonuses on top, and the overrides. A
      Tank's +10 Wounds goes in Wound bonus. Mana base and Casts on are read
      from the class text, and only need setting when that reads wrong.</div>
    ${customResEditor(ch)}`;

  bindCustomResEditor(d, ch, changed);

  d.querySelectorAll('[data-mod-f]').forEach(i => i.addEventListener('change', () => {
    const path = i.dataset.modF;
    /* An empty Mana base is not zero: it means work it out from Spirit. Every
       other number field treats empty as zero. */
    const blankIsNull = path === 'res.mana.flat';
    const val = i.type !== 'number'
      ? i.value
      : (blankIsNull && i.value.trim() === '' ? null : (+i.value || 0));
    const parts = path.split('.');
    let t = ch;
    for (const k of parts.slice(0, -1)) t = t[k];
    t[parts.at(-1)] = val;
    changed(ch);
  }));
  return d;
}

/* ---- custom resources ----

   The companion's custom resource pills, and the list under its Resources
   cog where they are added and removed. Here the list also renames and
   re-maxes in place, which the phone cannot: there a typo meant deleting the
   resource and adding it again. The shape is the phone's, untouched. */

function customResEditor(ch) {
  const list = customResources(ch);
  return `
    <div class="scresedit">
      <h5>Your own resources</h5>
      ${list.map(r => `
        <div class="scresrow" data-cres-row="${esc(r.id)}">
          <input type="text" data-cres-label value="${esc(r.label)}" maxlength="18" title="Name">
          <label>max <input type="number" min="0" data-cres-max value="${r.max}"></label>
          <button class="tcstep" data-cres-del title="Remove ${esc(r.label)}">&#10005;</button>
        </div>`).join('')}
      <div class="scresrow add">
        <input type="text" data-cres-new-label maxlength="18" placeholder="Rage, Ki, charges…">
        <label>max <input type="number" min="0" data-cres-new-max placeholder="0"></label>
        <button class="tbbtn" data-cres-add>+ Add</button>
      </div>
      <div class="hint">Anything that is not Mana or the class resource. A new
        one starts full. Long Rest leaves these alone, as it does on the phone:
        what refills one is the class's rule, so set it back by hand.</div>
    </div>`;
}

function bindCustomResEditor(d, ch, changed) {
  d.querySelectorAll('[data-cres-row]').forEach(row => {
    const id = row.dataset.cresRow;
    row.querySelector('[data-cres-label]').addEventListener('change', e => {
      editCustomResource(ch, id, { label: e.target.value }); changed(ch);
    });
    row.querySelector('[data-cres-max]').addEventListener('change', e => {
      editCustomResource(ch, id, { max: e.target.value }); changed(ch);
    });
    row.querySelector('[data-cres-del]').addEventListener('click', () => {
      removeCustomResource(ch, id); changed(ch);
    });
  });
  const label = d.querySelector('[data-cres-new-label]');
  const max = d.querySelector('[data-cres-new-max]');
  const add = () => {
    /* No name, nothing to add — the same as the phone. Say so rather than
       letting the button look like it did nothing. */
    if (!label.value.trim()) { label.focus(); return toast('Give the resource a name first'); }
    addCustomResource(ch, label.value, max.value);
    changed(ch);
  };
  d.querySelector('[data-cres-add]').addEventListener('click', add);
  label.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
  max.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
}

/* The pills themselves, under the four fixed tiles. The same tile as Mana,
   so a Rage of 3 / 4 reads like everything else on the panel. */
function customResTiles(ch) {
  const list = customResources(ch);
  if (!list.length) return '';
  return `<div class="sresgrid scresgrid">${list.map(r => `
    <div class="srestile" data-cres="${esc(r.id)}">
      <div class="rl">${esc(r.label)}</div>
      <div class="rv">
        <button class="tcstep" data-cres-step="-1" title="−1">−</button>
        <input type="number" data-cres-set value="${r.current}">
        <span class="rmax">/</span>
        <span class="rmax rmaxfix" title="Change the maximum under the cog">${r.max}</span>
        <button class="tcstep" data-cres-step="1" title="+1">+</button>
      </div>
    </div>`).join('')}</div>`;
}

function bindCustomResTiles(wrap, ch) {
  wrap.querySelectorAll('[data-cres]').forEach(tile => {
    const id = tile.dataset.cres;
    tile.querySelectorAll('[data-cres-step]').forEach(b => b.addEventListener('click', () => {
      stepCustomResource(ch, id, +b.dataset.cresStep); changed(ch);
    }));
    tile.querySelector('[data-cres-set]').addEventListener('change', e => {
      setCustomResource(ch, id, e.target.value); changed(ch);
    });
  });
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
export const placeToken = ch => placeOrBring(
  i => i.charId === ch.id,
  { charId: ch.id, color: ch.color, name: ch.name || 'Unnamed' },
  ch.name || 'Token',
);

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

const fmt = n => (n >= 0 ? '+' : '') + n;

function checksBlock(ch) {
  const el = block('Checks');
  const grid = document.createElement('div');
  grid.className = 'scheckcols';

  for (const [group, label] of [['physical', 'Physical'], ['mental', 'Mental']]) {
    const col = document.createElement('div');
    col.innerHTML = `<h5>${label}</h5>`;
    for (const { key } of CHECKS[group]) {
      const c = ch.checks[key];
      const dis = disadvantageFor(ch, key);
      const row = document.createElement('div');
      row.className = 'scheck' + (dis ? ' dis' : '');
      row.innerHTML = `
        <button class="sckroll" data-roll="${key}" title="${dis ? esc(dis) + ' forces Disadvantage. ' : ''}Click to roll">
          ${checkLabel(key)}${dis ? `<span class="disflag" title="${esc(dis)}">DIS</span>` : ''}
        </button>
        <span class="sckparts">
          <input type="number" data-mod="${key}" value="${c.mod}" title="Check value">
          <input type="number" data-bonus="${key}" value="${c.bonus}" title="Manual bonus">
          ${c.armorBonus ? `<span class="ckarmor" title="From armor">${fmt(c.armorBonus)}</span>` : ''}
        </span>
        <b class="scktotal">${fmt(checkTotal(ch, key))}</b>`;
      col.appendChild(row);
    }
    grid.appendChild(col);
  }
  el.appendChild(grid);

  el.querySelectorAll('[data-roll]').forEach(b => b.addEventListener('click', () => {
    const key = b.dataset.roll;
    const dis = disadvantageFor(ch, key);
    askRoll({
      charName: ch.name || 'Unnamed', labelBase: '', label: checkLabel(key),
      mod: checkTotal(ch, key),
      rollType: dis ? 'dis' : 'flat', conditions: ch.conditions,
    }, {
      forcedBy: dis,
      // Clicked a check by name, so there is nothing to explain — but a
      // narrator asking for "the same thing on Luck" can still swap it.
      checks: { key, suggested: [key], whyShort: 'You picked' },
      modFor: k => checkTotal(ch, k),
      disFor: k => disadvantageFor(ch, k),
    }, rollCheck);
  }));
  el.querySelectorAll('[data-mod]').forEach(i => i.addEventListener('change', () => {
    ch.checks[i.dataset.mod].mod = +i.value || 0; changed(ch);
  }));
  el.querySelectorAll('[data-bonus]').forEach(i => i.addEventListener('change', () => {
    ch.checks[i.dataset.bonus].bonus = +i.value || 0; changed(ch);
  }));
  return el;
}

function healthBlock(ch) {
  const el = block('Health', 'Wound bonus, movement, the resource name and your own resources');
  const wm = woundsMax(ch), mm = manaMax(ch);
  const pct = Math.max(0, Math.min(100, ch.res.hp.current / wm * 100));
  const noteText = notes.get(ch.id) || '';

  const drawer = modifierDrawer(ch, changed);
  el.querySelector('[data-cog]').addEventListener('click', () => {
    drawer.hidden = !drawer.hidden;
    if (drawer.hidden) cogOpen.delete(ch.id); else cogOpen.add(ch.id);
  });

  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="sresgrid">
      ${resTile('Wounds', 'res.hp.current', ch.res.hp.current, wm, true)}
      ${resTile('Armor', 'res.armor.current', ch.res.armor.current, ch.res.armor.max, true, null, armorBonusField(ch))}
      ${resTile('Mana', 'res.mana.current', ch.res.mana.current, mm, true, null, canRecoverMana(ch) ? recoverButton(ch) : '')}
      ${resTile(esc(ch.res.classRes.label || 'Class'), 'res.classRes.current', ch.res.classRes.current, ch.res.classRes.max, false, 'res.classRes.baseMax')}
    </div>
    ${customResTiles(ch)}
    <div class="woundbar" style="margin:9px 2px"><i style="width:${pct}%"></i></div>
    <div class="sdamagerow">
      <label>Take damage</label>
      <input type="number" id="sDmg" min="0" placeholder="0">
      <button class="tbbtn" id="sDmgApply">Apply</button>
      <input type="number" id="sHeal" min="0" placeholder="0">
      <button class="tbbtn" id="sHealApply">Heal</button>
    </div>
    <div class="sdamagehint" id="sDmgHint"${noteText ? '' : ' hidden'}>${esc(noteText)}</div>
    <div class="derivedrow" style="margin-top:9px">
      <span title="Base 30 ft, +5 ft per 2 Agility">Movement <b>${movement(ch)} ft</b></span>
      <span title="Base 30 ft, +5 ft per 2 Observation">Low light <b>${lowLight(ch)} ft</b></span>
    </div>
    ${sourceLine(ch)}`;
  el.appendChild(drawer);
  el.appendChild(wrap);

  wrap.querySelector('[data-recover-mana]')?.addEventListener('click', () => askRecoverMana(ch, changed));
  bindCustomResTiles(wrap, ch);
  wrap.querySelectorAll('[data-res]').forEach(i => i.addEventListener('change', () => {
    setPath(ch, i.dataset.res, +i.value || 0); changed(ch);
  }));
  wrap.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => {
    const path = b.dataset.step;
    setPath(ch, path, Math.max(0, (getPath(ch, path) || 0) + +b.dataset.delta));
    changed(ch);
  }));
  wrap.querySelector('#sDmgApply').addEventListener('click', () => {
    const r = applyDamage(ch, wrap.querySelector('#sDmg').value);
    if (!r) return;
    const parts = [];
    if (r.armorHit) parts.push(`${r.armorHit} to armor`);
    if (r.woundsHit) parts.push(`${r.woundsHit} to wounds`);
    notes.set(ch.id, `−${r.dmg}: ${parts.join(', ')}${r.downed ? ' — Injured' : ''}`);
    changed(ch);
  });
  wrap.querySelector('#sHealApply').addEventListener('click', () => {
    const r = heal(ch, wrap.querySelector('#sHeal').value);
    if (!r) return;
    notes.set(ch.id, `+${r.healed} wounds`);
    changed(ch);
  });
  return el;
}

/* Where Mana and the casting check came from, under the Health tiles. Both are
   read from the class text unless set by hand under the cog (D13), and a
   number nobody can trace is a number nobody trusts — so the sheet says which:
   "Mana 9: 3 from Spirit 7 + 6 from Boneclad, step 0 · casts on Spirit,
   Boneclad, step 0". Said only for a character with any Mana or a class that
   names a check, so a Tank's sheet stays quiet. */
function sourceLine(ch) {
  const m = manaInfo(ch);
  const c = castingSource(ch);
  if (!m.max && c.how === 'default') return '';
  const mana = m.max ? `Mana ${m.max}: ${partsLine(m.parts)}` : '';
  const cast = `casts on ${checkLabel(c.key)}${c.from ? `, ${c.from}` : ', the default'}`;
  return `<div class="ssource">${esc([mana, cast].filter(Boolean).join(' · '))}</div>`;
}

/* The armor maximum is worked out from worn armor and shields (recalcGear);
   what a player or Narrator adds by hand on top (natural armor, a spell, an
   NPC with no armor listed) is `res.armor.bonus`, edited here. */
function armorBonusField(ch) {
  const b = Number.isFinite(ch.res.armor.bonus) ? ch.res.armor.bonus : 0;
  return ` <label class="rbonus" title="Extra armor on top of what is worn: natural armor, a spell, an NPC's hide">extra
    <input type="number" data-res="res.armor.bonus" value="${b}" aria-label="Extra armor on top of gear"></label>`;
}

function resTile(label, path, cur, max, derivedMax, maxPath, extra = '') {
  return `<div class="srestile">
    <div class="rl">${label}${extra}</div>
    <div class="rv">
      <button class="tcstep" data-step="${path}" data-delta="-1" title="−1">−</button>
      <input type="number" data-res="${path}" value="${cur}">
      <span class="rmax">/</span>
      ${derivedMax ? `<span class="rmax rmaxfix">${max}</span>`
      : `<input type="number" data-res="${maxPath}" value="${max}">`}
      <button class="tcstep" data-step="${path}" data-delta="1" title="+1">+</button>
    </div>
  </div>`;
}

function conditionsBlock(ch) {
  const el = block('Conditions');
  const groups = grouped();
  if (!groups.size) {
    el.appendChild(note('Conditions data not loaded.'));
    return el;
  }
  const wrap = document.createElement('div');
  for (const [cat, list] of groups) {
    const row = document.createElement('div');
    row.className = 'scondgroup';
    row.innerHTML = `<h5>${esc(cat)}</h5>`;
    const chips = document.createElement('div');
    chips.className = 'scondchips';
    for (const c of list) {
      const b = document.createElement('button');
      b.className = 'scond' + (hasCondition(ch, c.name) ? ' on' : '') + (MAJOR.has(c.name) ? ' major' : '');
      b.textContent = c.name;
      b.title = [c.effect, c.duration].filter(Boolean).join('\n');
      b.addEventListener('click', () => { toggleCondition(ch, c.name); changed(ch); });
      chips.appendChild(b);
    }
    row.appendChild(chips);
    wrap.appendChild(row);
  }
  el.appendChild(wrap);
  return el;
}

/* ---- dotted-path helpers ---- */

function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
}
function setPath(obj, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  keys.reduce((o, k) => o[k], obj)[last] = value;
}

/* ---- wiring ---- */

export function initSheet() {
  initReference(changed);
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
        ensurePlayerToken();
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
  initFeatures(changed);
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
      ref: ensureTableData,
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
