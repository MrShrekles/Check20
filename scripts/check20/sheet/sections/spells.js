/* Spells, the shared sheet section (one-sheet S9).

   Top to bottom: the **Spellcasting check** (which check this character casts
   with, its total, where that came from, the override), Mana with Recover,
   then two tabs:

     Favourites  the character's starred spells, folded, ready to cast
     All         every spell: search (name, manner, origin, effect text),
                 origin, and sort (Origin, A to Z, Cost)

   A spell is cast at an intent tier (Light Whisper through Cataclysm), each
   with its own range, duration, effect and Mana cost. The head's cast button
   asks which tier when there is more than one; each open tier has its own
   Cast and Read out. Casting goes through host.roll: the tray offers the
   swap of check, the damage the tier names, and the Mana, which the player
   may decline (a scroll, a free cast the Narrator allows: the phone always
   let a cast go without Mana, so both apps do now). Mana is taken once the
   dice land, never below 0.

   Written once, mounted by both apps: the table's rail through
   gaslight/scripts/spells.js, the Companion's Features > Spells by
   mountSheetSection('spells', ...) in scripts/active-sheet.js. Moved from
   the table's spells.js; the Companion's renderSpellsPanel, renderSpellCard,
   renderSpellFilters, bindSpellsPanel and openSpellTray are replaced by it.

   "Magic -1" on gear is the spellcasting check's: scripts/check20/character.js
   (parseCheckMods, recalcGear). Notes: gaslight/docs/notes/one-sheet-s9.md. */

import { registerSection } from '../mount.js';
import { qpin } from '../pinbtn.js';
import { spellPin } from '../../pins.js';
import { redrawKeepingFocus } from '../redraw.js';
import { esc, safeColor, detemplate } from '../html.js';
import { rowAct, rowActs } from '../rowcard.js';
import { originColor } from '../origins.js';
import { damageFormulas } from '../formulas.js';
import { ALL_CHECKS, checkLabel, partsLine } from '../../rules.js';
import { checkTotal, castingSource, castingCheck, manaInfo, manaMax } from '../../character.js';
import { disadvantageFrom, manaPlan } from '../../tray.js';
import { canRecoverMana } from '../../resources.js';
import { recoverRollOf } from './play.js';

/** The data files the section reads. */
export const SPELLS_DATA = ['spells'];

/** Ascending power. Cost comes from the data, not from this list. */
export const INTENTS = ['Light Whisper', 'Whisper', 'Surge', 'Shout', 'Roar', 'Storm', 'Cataclysm'];

export const SORTS = [['origin', 'Origin'], ['name', 'A to Z'], ['cost', 'Cost']];

/* ---- what is open: per page, never saved ----

   Two lists, two kinds of fold. All is browsing, so it is an accordion:
   opening one shuts the last. Favourites is your own handful, opened because
   you are about to cast, so several stay open at once. */
const ui = {
  tab: 'favorites',
  search: '',
  origin: '',
  sort: 'origin',
  expanded: null,           // the one spell open in All
  openFavs: new Set(),      // those open in Favourites
  castingFor: null,         // the spell whose tier picker is open
};

/** Everything back to the start, for a different character. The tab stays
    where it was, per page (the table always kept it per session). */
export function resetSpellsUi() {
  ui.search = '';
  ui.origin = '';
  ui.sort = 'origin';
  ui.expanded = null;
  ui.openFavs.clear();
  ui.castingFor = null;
}

/** The open tab ('favorites' or 'all'); set it from outside (the table's rail). */
export const spellsTab = () => ui.tab;
export function setSpellsTab(t) { if (t === 'favorites' || t === 'all') ui.tab = t; }

/* ---- the model: pure ---- */

export const spellList = data => (Array.isArray(data) ? data : Object.values(data || {}));

export const isFav = (ch, name) => (ch?.favoriteSpells || []).includes(name);

/** Star or unstar. Returns true when the spell is now a favourite. */
export function toggleFav(ch, name) {
  if (!name) return false;
  const list = Array.isArray(ch.favoriteSpells) ? ch.favoriteSpells : [];
  if (list.includes(name)) { ch.favoriteSpells = list.filter(n => n !== name); return false; }
  ch.favoriteSpells = [...list, name];
  return true;
}

/** A spell's tiers in ascending power. */
export const spellTiers = sp =>
  [...(sp?.effects || [])].sort((a, b) => INTENTS.indexOf(a.intent) - INTENTS.indexOf(b.intent));

const minCost = sp => Math.min(...(sp?.effects?.length ? sp.effects : [{ cost: 0 }]).map(e => +e.cost || 0));

/** Spells matching a search and an origin. The search reads the name, the
    manner, the origin and every tier's effect text (the phone's reach). */
export function filterSpells(list, { q = '', origin = '' } = {}) {
  const s = String(q || '').trim().toLowerCase();
  return spellList(list).filter(sp =>
    (!origin || sp.origin === origin) &&
    (!s || [sp.name, sp.manner, sp.origin, ...(sp.effects || []).map(e => e.effect)]
      .some(t => String(t || '').toLowerCase().includes(s))));
}

/** Sorted copy: 'origin' (then name), 'name', or 'cost' (cheapest tier, then name). */
export function sortSpells(list, sort = 'origin') {
  const by = (a, b) => String(a.name).localeCompare(String(b.name));
  const out = [...(list || [])];
  if (sort === 'name') return out.sort(by);
  if (sort === 'cost') return out.sort((a, b) => minCost(a) - minCost(b) || by(a, b));
  return out.sort((a, b) => String(a.origin || '').localeCompare(String(b.origin || '')) || by(a, b));
}

/** Every origin in the list, sorted. */
export const originsOf = list => [...new Set(spellList(list).map(s => s.origin).filter(Boolean))].sort();

/**
 * The Spellcasting check block: which check, its total, where that came
 * from (D13: the class text, else Spirit; an override set by hand wins).
 */
export function castingBlock(ch) {
  const src = castingSource(ch);
  const found = castingSource({ ...ch, castingCheck: '' });
  const from = src.how === 'override' ? 'Set by hand'
    : src.how === 'class' ? `From ${src.from}`
      : 'The default: no class, path or talent text names another';
  return {
    key: src.key,
    label: checkLabel(src.key),
    total: checkTotal(ch, src.key),
    how: src.how,
    from,
    found: { key: found.key, label: checkLabel(found.key), from: found.from || 'the default' },
    override: ch?.castingCheck || '',
  };
}

/** Set the override; '' (or anything that is not a check) clears it. */
export function setCastingCheck(ch, key) {
  const next = ALL_CHECKS.some(c => c.key === key) ? key : '';
  if ((ch.castingCheck || '') === next) return false;
  ch.castingCheck = next;
  return true;
}

/** Why this check, in the tray. */
export function castWhy(ch) {
  const src = castingSource(ch);
  const label = checkLabel(src.key);
  if (src.how === 'override') return `This character casts on ${label}, set by hand under Spellcasting check.`;
  if (src.how === 'class') return `${src.from} says ${label} is the spellcasting check.`;
  return `Spells cast on ${label} unless the class says otherwise, and this one does not.`;
}

/**
 * The cast, as host.roll takes it: { spec, opts, cost }. `opts.rolled`
 * is added by the caller (it needs the host).
 */
export function castRollOf(ch, sp, eff) {
  const cost = +eff?.cost || 0;
  const formulas = damageFormulas(eff?.damage, eff?.effect);
  const cast = castingCheck(ch);
  const have = +ch?.res?.mana?.current || 0;
  const plan = manaPlan(cost, have, ch?.name || 'this character');
  const dis = disadvantageFrom(ch?.conditions, cast);
  const name = `${sp.name} · ${eff?.intent || 'Cast'}`;
  const text = detemplate(eff?.effect || '');
  return {
    cost,
    spec: {
      charName: ch?.name || 'Unnamed',
      labelBase: name,
      label: name,
      mod: checkTotal(ch, cast),
      rollType: dis ? 'dis' : 'flat',
      conditions: ch?.conditions,
      note: text,
      tags: [cost ? `${cost} MN` : 'Free', eff?.range, eff?.duration && String(eff.duration).trim()].filter(Boolean),
      damage: { formula: formulas[0] || '', type: eff?.damageType || sp.origin || '' },
    },
    opts: {
      desc: text,
      forcedBy: dis,
      ...plan,
      spend: cost ? { cost, optional: true } : undefined,
      checks: { key: cast, suggested: [cast], whyShort: 'You cast on', why: castWhy(ch) },
      modFor: k => checkTotal(ch, k),
      disFor: k => disadvantageFrom(ch?.conditions, k),
      // B12: the written range, for a host that can pick a target (the table).
      range: eff?.range ? String(eff.range) : '',
    },
  };
}

/**
 * Take a cast's Mana once the dice land. `out` is the tray's result: its
 * `spend` is false when the player cast without Mana. Never below 0.
 * @returns {{ cost, spent, short, declined }}
 */
export function spendMana(ch, cost, out) {
  const c = Math.max(0, +cost || 0);
  if (!c) return { cost: 0, spent: 0, short: 0, declined: false };
  if (out && out.spend === false) return { cost: c, spent: 0, short: 0, declined: true };
  const mana = ch.res.mana;
  const spent = Math.min(c, Math.max(0, +mana.current || 0));
  mana.current = (+mana.current || 0) - spent;
  return { cost: c, spent, short: c - spent, declined: false };
}

/** What casting said, as a toast, or '' when there is nothing to say. */
export function spendLine(r) {
  if (!r?.cost) return '';
  if (r.declined) return 'Cast without Mana';
  if (r.short) return `Cast with ${r.short} Mana short: the Narrator's call`;
  return '';
}

/** A tier read out to the table: everything about it, its dice as buttons. */
export function spellNote(ch, sp, eff) {
  const cost = +eff?.cost || 0;
  return {
    type: 'note',
    charName: ch?.name || 'Unnamed',
    label: `${sp.name} · ${eff?.intent || ''}`.replace(/ · $/, ''),
    tags: [cost ? `${cost} MN` : 'free', eff?.range, eff?.target, eff?.duration, sp.origin, eff?.damageType].filter(Boolean),
    text: detemplate(eff?.effect || ''),
    rolls: damageFormulas(eff?.damage, eff?.effect),
  };
}

/**
 * Cast `sp` at tier `eff` through the host: the tray, then the Mana once the
 * dice land (unless the player cast without it). The quick bar casts a pinned
 * tier through this too (S11).
 */
export function castSpell(host, sp, eff) {
  const ch = host.getChar();
  const r = castRollOf(ch, sp, eff);
  host.roll(r.spec, {
    ...r.opts,
    rolled: (_msg, out) => {
      const c = host.getChar();
      const spent = spendMana(c, r.cost, out);
      const line = spendLine(spent);
      if (line) host.toast(line);
      if (spent.spent) host.changed(c, 'res.mana');
    },
  });
}

/* ---- drawing ---- */

const block = (title, body, cls = '') => `<div class="sblock${cls ? ' ' + cls : ''}"><h4>${title}</h4>${body}</div>`;

function castingHtml(ch) {
  const b = castingBlock(ch);
  const mm = manaMax(ch);
  const mana = ch.res?.mana || { current: 0 };
  const why = `${partsLine(manaInfo(ch).parts) || 'No Mana'}`;
  const recover = canRecoverMana(ch)
    ? `<button type="button" class="tbbtn recoverbtn" data-sp-act="recover"
        title="Roll ${esc(b.label)} and recover that much Mana, up to the maximum${mana.current >= mm ? ' (already full)' : ''}">&#10227; Recover</button>`
    : '';
  return block('Spellcasting check', `
    <div class="spcast">
      <div class="spcastmain">
        <span class="spcastname">${esc(b.label)}</span>
        <span class="spcastval">${b.total >= 0 ? '+' : ''}${b.total}</span>
        <span class="spcastfrom${b.how === 'override' ? ' byhand' : ''}">${esc(b.from)}</span>
      </div>
      <label class="spcastpick">Casts on
        <select data-sp-castcheck aria-label="The check this character casts with">
          <option value=""${b.override ? '' : ' selected'}>${esc(b.found.label)}, ${esc(b.found.from)}</option>
          ${ALL_CHECKS.map(c => `<option value="${c.key}"${b.override === c.key ? ' selected' : ''}>${esc(checkLabel(c.key))}, by hand</option>`).join('')}
        </select>
      </label>
    </div>
    <div class="manaline">
      <span class="bulkread" title="${esc(why)}">Mana <b>${mana.current}</b> / ${mm}</span>
      ${recover}
    </div>
    <div class="hint">Spells roll this check. "Magic" on gear (Magic -1) moves it too.</div>`, 'spcastblock');
}

function tabsHtml(ch, list) {
  const favs = (ch.favoriteSpells || []).length;
  const tab = (k, label, n) => `<button type="button" data-sp-tab="${k}" class="${ui.tab === k ? 'on' : ''}"
    aria-pressed="${ui.tab === k}">${label}<b>${n}</b></button>`;
  return `<div class="subtabs sptabs">${tab('favorites', 'Favourites', favs)}${tab('all', 'All', spellList(list).length || '')}</div>`;
}

function controlsHtml(list) {
  const origins = originsOf(list);
  return `<div class="spellfilters">
      <input type="search" class="gearsearch" data-sp-search placeholder="Search by name, manner or effect"
        value="${esc(ui.search)}" aria-label="Search spells" autocomplete="off">
      <select data-sp-origin aria-label="Origin">
        <option value="">All origins</option>
        ${origins.map(o => `<option value="${esc(o)}"${o === ui.origin ? ' selected' : ''}>${esc(o)}</option>`).join('')}
      </select>
    </div>
    <div class="spellsort" role="group" aria-label="Sort">
      <span>Sort</span>
      ${SORTS.map(([k, label]) => `<button type="button" data-sp-sort="${k}" class="${ui.sort === k ? 'on' : ''}"
        aria-pressed="${ui.sort === k}">${label}</button>`).join('')}
    </div>`;
}

function tierPickerHtml(ch, tiers) {
  const have = +ch.res?.mana?.current || 0;
  return `<div class="castpick">
    ${tiers.map((eff, i) => {
    const cost = +eff.cost || 0;
    const afford = cost <= have;
    return `<button type="button" class="castopt${afford ? '' : ' short'}" data-sp-at="${i}"
        title="${esc(afford ? `Cast ${eff.intent}` : `Costs ${cost} and you have ${have}`)}">
        <span>${esc(eff.intent || 'Cast')}</span><small>${cost ? `${cost} MN` : 'free'}</small></button>`;
  }).join('')}
    <button type="button" class="castoff" data-sp-act="castoff" title="Never mind" aria-label="Never mind">&#10005;</button>
  </div>`;
}

function tierHtml(ch, sp, eff, i) {
  const cost = +eff.cost || 0;
  const have = +ch.res?.mana?.current || 0;
  const afford = cost <= have;
  return `<div class="spelltier${afford ? '' : ' poor'}" data-sp-tier="${i}">
    <div class="tierhead">
      <span class="tiername">${esc(eff.intent || '')}</span>
      <span class="tiercost${afford ? '' : ' short'}">${cost ? `${cost} MN` : 'free'}${afford ? '' : ` · you have ${have}`}</span>
      <span class="tiermeta">${esc([eff.range, eff.target, eff.duration].filter(Boolean).join(' · '))}</span>
      ${qpin(ch, spellPin(sp.name, eff.intent || 'Cast'))}
    </div>
    <div class="actcard">
      <div class="actbody"><p>${esc(detemplate(eff.effect))}</p></div>
      ${rowActs(
    rowAct('roll', afford ? `Cast ${sp.name} · ${eff.intent}` : `Needs ${cost} Mana and you have ${have}`,
      { attr: 'data-sp-act', value: 'cast', cls: afford ? 'atk' : 'short' }),
    rowAct('send', `Read ${eff.intent || sp.name} out to the table`, { attr: 'data-sp-act', value: 'send' }),
  )}
    </div>
  </div>`;
}

function cardHtml(ch, sp, open) {
  const fav = isFav(ch, sp.name);
  const tiers = spellTiers(sp);
  const costs = tiers.map(t => +t.cost || 0);
  const lo = costs.length ? Math.min(...costs) : 0;
  const hi = costs.length ? Math.max(...costs) : 0;
  return `<div class="spellcard collapsible${open ? ' open' : ''}" data-sp-name="${esc(sp.name)}">
    <div class="spellhead" data-sp-act="fold">
      <span class="opip" style="background:${safeColor(originColor(sp.origin))}" title="${esc(sp.origin || '')}"></span>
      <b>${esc(sp.name)}</b>
      ${sp.manner ? `<span class="feattag">${esc(sp.manner)}</span>` : ''}
      ${open ? '' : `<span class="spellsum">${tiers.length} tier${tiers.length === 1 ? '' : 's'} · ${lo || 'free'}${hi !== lo ? `–${hi}` : ''} MN</span>`}
      <button type="button" class="favstar${fav ? ' on' : ''}" data-sp-act="fav"
        title="${fav ? 'Remove from favourites' : 'Add to favourites'}" aria-pressed="${fav}">${fav ? '★' : '☆'}</button>
      ${rowAct('roll', `Cast ${sp.name}`, { attr: 'data-sp-act', value: 'castpick', cls: 'atk' })}
      <span class="spellfold" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 10l5 5 5-5"/></svg></span>
    </div>
    ${ui.castingFor === sp.name ? tierPickerHtml(ch, tiers) : ''}
    ${open ? tiers.map((eff, i) => tierHtml(ch, sp, eff, i)).join('') : ''}
  </div>`;
}

function favouritesHtml(ch, list) {
  const byName = new Map(spellList(list).map(s => [s.name, s]));
  const favs = (ch.favoriteSpells || []).map(n => byName.get(n)).filter(Boolean);
  if (!favs.length) return '<div class="sempty">No favourites yet. Star a spell in All to keep it here.</div>';
  return favs.map(sp => cardHtml(ch, sp, ui.openFavs.has(sp.name))).join('');
}

function resultsHtml(ch, list) {
  const hits = sortSpells(filterSpells(list, { q: ui.search, origin: ui.origin }), ui.sort);
  if (!hits.length) return '<div class="sempty">Nothing matches.</div>';
  let out = '';
  let last = null;
  for (const sp of hits) {
    if (ui.sort === 'origin' && (sp.origin || 'Other') !== last) {
      last = sp.origin || 'Other';
      out += `<div class="spellorigin"><span class="opip" style="background:${safeColor(originColor(last))}"></span>${esc(last)}</div>`;
    }
    out += cardHtml(ch, sp, sp.name === ui.expanded);
  }
  return out;
}

/* ---- mounting ---- */

export const LOADING = 'Loading spells…';
export const FAILED = 'Spells could not be loaded.';

const haveData = host => SPELLS_DATA.every(n => host.data(n) != null);

function render(host, el) {
  if (el.classList) {
    el.classList.add('c20-spells');
    if (host.layout === 'touch') el.classList.add('c20-spells--touch');
  }
  if (haveData(host)) return mountInto(host, el);

  el.innerHTML = `<div class="sempty">${LOADING}</div>`;
  let live = true;
  let cleanup = null;
  const failed = () => { if (live) el.innerHTML = `<div class="sempty">${FAILED}</div>`; };
  let loading;
  try { loading = Promise.resolve(host.load(...SPELLS_DATA)); } catch (e) { loading = Promise.reject(e); }
  loading.then(() => {
    if (!live) return;
    if (haveData(host)) cleanup = mountInto(host, el);
    else failed();
  }, failed);
  return () => { live = false; if (cleanup) cleanup(); };
}

function mountInto(host, el) {
  const list = () => spellList(host.data('spells'));
  const byName = name => list().find(s => s.name === name) || null;

  const draw = () => {
    const ch = host.getChar();
    el.innerHTML = castingHtml(ch) + tabsHtml(ch, list())
      + (ui.tab === 'all'
        ? `<div class="spellall">${controlsHtml(list())}<div data-sp-results>${resultsHtml(ch, list())}</div></div>`
        : `<div class="spellfavs">${favouritesHtml(ch, list())}</div>`);
  };
  const repaint = () => redrawKeepingFocus(el, draw);
  /* Typing in the search redraws the results only, so the field keeps the
     keyboard and the caret. */
  const drawResults = () => {
    const box = el.querySelector('[data-sp-results]');
    if (box) box.innerHTML = resultsHtml(host.getChar(), list());
  };

  const cast = (sp, eff) => castSpell(host, sp, eff);

  const onClick = e => {
    const t = e.target;
    let b;
    if ((b = t.closest('[data-sp-tab]'))) {
      ui.tab = b.dataset.spTab === 'all' ? 'all' : 'favorites';
      ui.castingFor = null;
      return repaint();
    }
    if ((b = t.closest('[data-sp-sort]'))) { ui.sort = b.dataset.spSort; return repaint(); }

    const act = t.closest('[data-sp-act]')?.dataset.spAct;
    if (act === 'recover') {
      const r = recoverRollOf(host.getChar(), () => host.changed(host.getChar(), 'res.mana'));
      host.roll(r.spec, r.opts);
      return;
    }
    const card = t.closest('[data-sp-name]');
    const sp = card && byName(card.dataset.spName);
    if (!sp) return;
    const tiers = spellTiers(sp);
    const ch = host.getChar();

    if ((b = t.closest('[data-sp-at]'))) {
      const eff = tiers[+b.dataset.spAt];
      ui.castingFor = null;
      repaint();
      if (eff) cast(sp, eff);
      return;
    }
    if (act === 'castoff') { ui.castingFor = null; return repaint(); }
    if (act === 'castpick') {
      /* A spell with one tier casts at once; a list of one is not a question. */
      if (tiers.length === 1) { ui.castingFor = null; return cast(sp, tiers[0]); }
      ui.castingFor = ui.castingFor === sp.name ? null : sp.name;
      return repaint();
    }
    if (act === 'fav') {
      // Unstarred, it leaves the list; its fold is forgotten with it.
      if (isFav(ch, sp.name)) ui.openFavs.delete(sp.name);
      if (toggleFav(ch, sp.name)) host.toast(`${sp.name} added to favourites`);
      return host.changed(ch, 'favoriteSpells');
    }
    const tier = t.closest('[data-sp-tier]');
    const eff = tier && tiers[+tier.dataset.spTier];
    if (act === 'cast' && eff) return cast(sp, eff);
    if (act === 'send' && eff) {
      host.say(spellNote(ch, sp, eff));
      host.toast(`${sp.name} sent to the table`);
      return;
    }
    if (act === 'fold') {
      if (ui.tab === 'favorites') {
        if (ui.openFavs.has(sp.name)) ui.openFavs.delete(sp.name); else ui.openFavs.add(sp.name);
      } else ui.expanded = ui.expanded === sp.name ? null : sp.name;
      return repaint();
    }
  };

  const onInput = e => {
    if (!e.target.matches?.('[data-sp-search]')) return;
    ui.search = e.target.value;
    drawResults();
  };

  const onChange = e => {
    const t = e.target;
    if (t.matches?.('[data-sp-origin]')) { ui.origin = t.value; return drawResults(); }
    if (t.matches?.('[data-sp-castcheck]')) {
      const ch = host.getChar();
      if (setCastingCheck(ch, t.value)) host.changed(ch, 'castingCheck');
    }
  };

  draw();
  el.addEventListener('click', onClick);
  el.addEventListener('input', onInput);
  el.addEventListener('change', onChange);
  return () => {
    el.removeEventListener('click', onClick);
    el.removeEventListener('input', onInput);
    el.removeEventListener('change', onChange);
  };
}

registerSection('spells', { render });
