/* The Spells panel, in two tabs:

   Favourites  the character's starred spells, laid open and ready to cast
   All         every spell, searchable by name and filterable by origin; star
               one to keep it in Favourites, or open it and cast it here

   A spell is cast at an intent tier — Light Whisper through Cataclysm — and
   each tier has its own range, duration, effect and mana cost. Casting spends
   the mana and rolls the spellcasting check; any [[2d6]] in the effect text is
   a damage formula and gets its own roll button. */

import { esc, toast, detemplate } from './dom.js';
import { damageFormulas } from './formulas.js';
import { get, load } from './data.js';
import { checkTotal, castingCheck, castingSource, checkLabel, manaInfo } from './character.js';
import { partsLine } from '../../scripts/check20/rules.js';
import { askRoll } from './rolltray.js';
import { rollCheck, postNote } from './chat.js';
import { rowAct, rowActs } from './rowcard.js';
import { disadvantageFor } from './conditions.js';
import { originColor } from './origins.js';
import { canRecoverMana, manaRecovery, recoverMana, recoveryNote } from './resources.js';

/* Ascending power. Cost comes from the data, not from this list. */
export const INTENTS = ['Light Whisper', 'Whisper', 'Surge', 'Shout', 'Roar', 'Storm', 'Cataclysm'];

/* Which check a spell rolls against is the character's, not a constant: read
   from the class text ("Intellect is your Spellcasting check"), Spirit when it
   says nothing, and overridable under the cog on Health. */

let search = '';
let originFilter = '';
/* Two lists, two kinds of fold, because they are used differently.

   **All** is browsing ninety-eight spells, so it is an accordion: opening one
   shuts the last. You are looking for something, and two walls of prose open
   at once is further from finding it, not closer.

   **Favourites** is your own handful, and you open one because you are about
   to cast it. So they fold independently and several can be open at once -
   shutting the one you had ready because you glanced at another would be the
   list undoing your preparation. */
/* The spell whose "cast at which tier" picker is open, by name. One at a
   time: it is a question being asked, and two questions on screen at once is
   neither of them being answered. */
let castingFor = null;

let expanded = null;          // the one spell open in the All tab
const openFavs = new Set();   // the ones open in Favourites, however many
let onChanged = () => { };

export function initSpells(changedCallback) { onChanged = changedCallback; }
export const ensureSpellData = () => load('spells');
export function resetSpellBrowser() {
  search = '';
  originFilter = '';
  expanded = null;
  castingFor = null;
  openFavs.clear();
}

const allSpells = () => get('spells') || [];
const spellByName = name => allSpells().find(s => s.name === name) || null;
const isFav = (ch, name) => (ch.favoriteSpells || []).includes(name);

function toggleFav(ch, name) {
  ch.favoriteSpells ||= [];
  if (isFav(ch, name)) ch.favoriteSpells = ch.favoriteSpells.filter(n => n !== name);
  else { ch.favoriteSpells.push(name); toast(`${name} added to favourites`); }
  onChanged(ch);
}

/** Dice formulas embedded in effect text, e.g. "[[2d6 + 3]]". */
export { markedFormulas as effectFormulas } from './formulas.js';

export const spellTabs = ch => [
  ['favorites', `Favourites<b>${(ch.favoriteSpells || []).length}</b>`],
  ['all', `All<b>${allSpells().length || ''}</b>`],
];

export function renderSpellsPanel(ch, tab = 'favorites') {
  const frag = document.createDocumentFragment();
  if (!get('spells')) {
    const el = document.createElement('div');
    el.className = 'sempty';
    el.textContent = 'Loading spells…';
    frag.appendChild(el);
    ensureSpellData().then(() => onChanged(ch)).catch(() => {
      el.textContent = 'Spells could not be loaded.';
    });
    return frag;
  }
  frag.appendChild(manaLine(ch));
  frag.appendChild(tab === 'all' ? allBlock(ch) : favouritesBlock(ch));
  return frag;
}

function manaLine(ch) {
  const el = document.createElement('div');
  el.className = 'manaline';
  /* The maximum's working, and the check spells roll, on hover: read from the
     class text unless set under the cog (D13). */
  const src = castingSource(ch);
  const why = `${partsLine(manaInfo(ch).parts) || 'No Mana'} · casts on ${checkLabel(src.key)}, ${src.from || 'the default'}`;
  el.innerHTML = `<span class="bulkread" title="${esc(why)}">Mana <b>${ch.res.mana.current}</b> / ${ch.res.mana.max}</span>
    ${canRecoverMana(ch) ? recoverButton(ch) : ''}`;
  el.querySelector('[data-recover-mana]')?.addEventListener('click', () => askRecoverMana(ch, onChanged));
  return el;
}

/* ---- Recover Mana ----

   The companion's ⟳ beside its Mana pill: roll the casting check, get that
   much Mana back. It goes through the tray so it takes Advantage and a
   temporary modifier like every other roll, and the check it rolls is the
   one this character casts on, shown and swappable.

   The button stays live when Mana is full. Greyed out, it would read as
   broken; live, the roll card says "already at maximum", which is what the
   phone does too. Exported so the Health tile can offer the same thing. */

export function recoverButton(ch) {
  const cast = castingCheck(ch);
  const full = ch.res.mana.current >= ch.res.mana.max;
  return `<button class="tbbtn recoverbtn" data-recover-mana
    title="Roll ${esc(checkLabel(cast))} and recover that much Mana, up to the maximum${full ? ' (already full)' : ''}">&#10227; Recover</button>`;
}

export function askRecoverMana(ch, changed = onChanged) {
  const cast = castingCheck(ch);
  const dis = disadvantageFor(ch, cast);
  askRoll({
    charName: ch.name || 'Unnamed',
    labelBase: 'Mana Recovery',
    label: `Mana Recovery (${checkLabel(cast)})`,
    mod: checkTotal(ch, cast),
    rollType: dis ? 'dis' : 'flat',
    conditions: ch.conditions,
  }, {
    forcedBy: dis,
    costNote: `Mana ${ch.res.mana.current} / ${ch.res.mana.max}`,
    actionLabel: 'Recover',
    checks: {
      key: cast,
      suggested: [cast],
      whyShort: 'You cast on',
      why: ch.castingCheck
        ? `Recovery rolls the check this character casts on, ${checkLabel(cast)}, set under the cog on Health.`
        : `Recovery rolls the casting check: ${checkLabel(cast)} unless the class says otherwise — set that under the cog on Health.`,
    },
    modFor: k => checkTotal(ch, k),
    disFor: k => disadvantageFor(ch, k),
  }, roll => {
    /* Not a success-or-fail check: the total is the amount. So the card
       drops the success line and carries what it bought instead. */
    const msg = rollCheck({ ...roll, noOutcome: true, noteFor: total => recoveryNote(manaRecovery(ch, total)) });
    recoverMana(ch, msg.total);
    changed(ch);
  });
}

/* ---- favourites ---- */

function favouritesBlock(ch) {
  const el = document.createElement('div');
  const favs = (ch.favoriteSpells || []).map(spellByName).filter(Boolean);
  if (!favs.length) {
    el.className = 'sempty';
    el.textContent = 'No favourites yet. Star a spell in All to keep it here.';
    return el;
  }
  /* Shut by default. Four favourites open at once was a wall of prose with
     the thing you wanted somewhere in it, and the head already says how many
     tiers it has and what they cost - which is enough to pick by. */
  favs.forEach(sp => el.appendChild(spellCard(ch, sp, {
    open: openFavs.has(sp.name),
    collapsible: true,
    toggle: () => {
      if (openFavs.has(sp.name)) openFavs.delete(sp.name); else openFavs.add(sp.name);
    },
  })));
  return el;
}

/* ---- all ---- */

function allBlock(ch) {
  const wrap = document.createElement('div');
  const origins = [...new Set(allSpells().map(s => s.origin))].sort();

  const controls = document.createElement('div');
  controls.className = 'spellfilters';
  controls.innerHTML = `
    <input class="gearsearch" placeholder="Search by name or manner" value="${esc(search)}">
    <select>
      <option value="">All origins</option>
      ${origins.map(o => `<option value="${esc(o)}"${o === originFilter ? ' selected' : ''}>${esc(o)}</option>`).join('')}
    </select>`;
  wrap.appendChild(controls);

  const results = document.createElement('div');
  wrap.appendChild(results);

  const draw = () => {
    const q = search.trim().toLowerCase();
    const hits = allSpells().filter(s =>
      (!originFilter || s.origin === originFilter) &&
      (!q || s.name.toLowerCase().includes(q) || (s.manner || '').toLowerCase().includes(q)));
    results.innerHTML = '';
    if (!hits.length) {
      results.innerHTML = '<div class="sempty" style="padding:14px 0">Nothing matches.</div>';
      return;
    }
    for (const s of hits) results.appendChild(spellCard(ch, s, { open: s.name === expanded, collapsible: true }));
  };

  controls.querySelector('input').addEventListener('input', e => { search = e.target.value; draw(); });
  controls.querySelector('select').addEventListener('change', e => { originFilter = e.target.value; draw(); });
  draw();
  return wrap;
}

/* Which tier to cast at.

   A spell is four spells wearing one name - the same conjuration as a splash,
   a gallon, a wave or a flood - and the one you want is a decision, not a
   default. Casting from the head without asking would always pick one of them
   for you, and three times in four it would be wrong.

   What it costs is on each button, and the ones you cannot afford say so
   without being refused: an overcast is the narrator's call, which the roll
   tray goes on to say in full. */
function tierPicker(ch, tiers) {
  return `
    <div class="castpick">
      ${tiers.map((eff, i) => {
    const cost = +eff.cost || 0;
    const afford = cost <= ch.res.mana.current;
    return `<button class="castopt${afford ? '' : ' short'}" data-cast-at="${i}"
          title="${afford ? `Cast ${eff.intent}` : `Costs ${cost} and you have ${ch.res.mana.current}`}">
          <span>${esc(eff.intent || 'Cast')}</span>
          <small>${cost ? `${cost} MN` : 'free'}</small>
        </button>`;
  }).join('')}
      <button class="castoff" data-cast-off title="Never mind">&#10005;</button>
    </div>`;
}

/* ---- casting ----

   Lifted out of the tier row so the head can reach it. Both doors lead to the
   same place: the roll tray, with the spell's own damage riding along and its
   text going to the table with it. */
/* Why this check, in the tray. Read from the class text by default (D13), so
   the tray names the step that said so; set by hand, it says that instead. */
function castWhy(ch, cast) {
  const src = castingSource(ch);
  if (src.how === 'override') return `This character casts on ${checkLabel(cast)}, set under the cog on Health.`;
  if (src.how === 'class') return `${src.from} says ${checkLabel(cast)} is the spellcasting check. Change it under the cog on Health.`;
  return `Spells cast on ${checkLabel(cast)} unless the class says otherwise, and this one does not. Set another under the cog on Health.`;
}

function castTier(ch, sp, eff) {
  const cost = +eff.cost || 0;
  const formulas = damageFormulas(eff.damage, eff.effect);
  const cast = castingCheck(ch);
  const short = cost > ch.res.mana.current;
  const dis = disadvantageFor(ch, cast);

  askRoll({
    charName: ch.name || 'Unnamed',
    labelBase: `${sp.name} \u00b7 ${eff.intent}`,
    label: `${sp.name} \u00b7 ${eff.intent}`,
    mod: checkTotal(ch, cast),
    rollType: dis ? 'dis' : 'flat',
    conditions: ch.conditions,
    note: detemplate(eff.effect || ''),
    damage: { formula: formulas[0] || '', type: eff.damageType || sp.origin || '' },
  }, {
    desc: detemplate(eff.effect || ''),
    forcedBy: dis,
    costNote: cost ? `${cost} Mana \u00b7 ${ch.res.mana.current} left` : 'Free',
    warn: short
      ? `Not enough Mana: this costs ${cost} and ${ch.name || 'this character'} has ${ch.res.mana.current}. Casting anyway is the narrator's call.`
      : null,
    actionLabel: short ? 'Cast anyway' : 'Cast',
    checks: {
      key: cast,
      suggested: [cast],
      whyShort: 'You cast on',
      why: castWhy(ch, cast),
    },
    modFor: k => checkTotal(ch, k),
    disFor: k => disadvantageFor(ch, k),
  }, roll => {
    /* Mana is spent only once the roll is actually made, and never goes below
       zero: a narrator who allows an overcast is allowing the spell, not
       inventing a negative pool. */
    const spent = Math.min(cost, ch.res.mana.current);
    ch.res.mana.current -= spent;
    if (spent < cost) toast(`Cast with ${cost - spent} Mana short \u2014 narrator's call`);
    rollCheck(roll);
    onChanged(ch);
  });
}

/* ---- one spell ---- */

function spellCard(ch, sp, { open = false, collapsible = false, toggle = null } = {}) {
  const card = document.createElement('div');
  card.className = 'spellcard' + (open ? ' open' : '') + (collapsible ? ' collapsible' : '');
  const fav = isFav(ch, sp.name);
  const tiers = [...(sp.effects || [])].sort((a, b) => INTENTS.indexOf(a.intent) - INTENTS.indexOf(b.intent));
  const costs = tiers.map(t => +t.cost || 0);

  card.innerHTML = `
    <div class="spellhead">
      <span class="opip" style="background:${originColor(sp.origin)}" title="${esc(sp.origin)}"></span>
      <b>${esc(sp.name)}</b>
      <span class="feattag">${esc(sp.manner || '')}</span>
      ${collapsible && !open ? `<span class="spellsum">${tiers.length} tiers · ${Math.min(...costs) || 'free'}–${Math.max(...costs)} MN</span>` : ''}
      <button class="favstar${fav ? ' on' : ''}" data-sp="fav" title="${fav ? 'Remove from favourites' : 'Add to favourites'}"
        aria-pressed="${fav}">${fav ? '★' : '☆'}</button>
      ${rowAct('roll', `Cast ${sp.name}`, { attr: 'data-sp-cast', value: '1', cls: 'atk' })}
      ${collapsible ? `<span class="spellfold" aria-hidden="true">
        <svg viewBox="0 0 24 24"><path d="M7 10l5 5 5-5"/></svg></span>` : ''}
    </div>
    ${castingFor === sp.name ? tierPicker(ch, tiers) : ''}`;

  /* Cast from the head, without opening the card. The question is which tier,
     and it is only a question when there is more than one answer: a spell with
     a single effect casts straight away rather than offering a list of one. */
  card.querySelector('[data-sp-cast]').addEventListener('click', e => {
    e.stopPropagation();
    if (tiers.length === 1) { castingFor = null; return castTier(ch, sp, tiers[0]); }
    castingFor = castingFor === sp.name ? null : sp.name;
    onChanged(ch);
  });

  card.querySelectorAll('[data-cast-at]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    const eff = tiers[+b.dataset.castAt];
    castingFor = null;
    if (eff) castTier(ch, sp, eff);
    onChanged(ch);
  }));

  card.querySelector('[data-cast-off]')?.addEventListener('click', e => {
    e.stopPropagation();
    castingFor = null;
    onChanged(ch);
  });

  card.querySelector('[data-sp=fav]').addEventListener('click', e => {
    e.stopPropagation();
    // Unstarred, it leaves the list; a fold remembered for it would reopen
    // itself the day it is starred again, which nobody asked for.
    if (isFav(ch, sp.name)) openFavs.delete(sp.name);
    toggleFav(ch, sp.name);
  });
  if (collapsible) {
    card.querySelector('.spellhead').addEventListener('click', () => {
      /* Favourites bring their own toggle; All falls back to the accordion,
         which is one name rather than a set on purpose. */
      if (toggle) toggle();
      else expanded = expanded === sp.name ? null : sp.name;
      onChanged(ch);
    });
  }
  if (!open) return card;

  for (const eff of tiers) {
    const cost = +eff.cost || 0;
    const afford = cost <= ch.res.mana.current;
    /* Damage comes from the effect's own field when it has one, and from the
       dice written into its text otherwise. Both exist in the data: 12 effects
       carry a `damage` field, 28 write dice into the prose, and 9 do both. The
       field wins, because it is the authored answer. */
    /* Where a spell's damage can be, in the order it is trusted:
         1. the effect's own `damage` field   12 of 187 effects
         2. dice marked up as [[2d6]]         28 of 187
         3. dice written into the prose       22 more, marked up nowhere
       Without the third, those 22 cast with nothing. */
    const formulas = damageFormulas(eff.damage, eff.effect);
    const row = document.createElement('div');
    row.className = 'spelltier' + (afford ? '' : ' poor');
    row.innerHTML = `
      <div class="tierhead">
        <span class="tiername">${esc(eff.intent || '')}</span>
        <span class="tiercost${afford ? '' : ' short'}">${cost ? `${cost} MN` : 'free'}${afford ? '' : ` · you have ${ch.res.mana.current}`}</span>
        <span class="tiermeta">${esc([eff.range, eff.target, eff.duration].filter(Boolean).join(' · '))}</span>
      </div>
      <div class="actcard">
        <div class="actbody">
          <p>${esc(detemplate(eff.effect))}</p>
        </div>
        ${rowActs(
    /* Cast, then read it out. The same two verbs a weapon has, drawn the
       same way, because casting a spell and swinging a sword are the same
       kind of thing to a list: something you have that does something. */
    rowAct('roll', afford ? `Cast ${sp.name} · ${eff.intent}`
      : `Needs ${cost} Mana and you have ${ch.res.mana.current}`,
    { attr: 'data-cast', value: '1', cls: afford ? 'atk' : 'short' }),
    rowAct('send', `Read ${eff.intent || sp.name} out to the table`,
      { attr: 'data-sp-send', value: '1' }),
  )}
      </div>`;

    /* Everything about this tier, to the table. The formulas travel as roll
       buttons on the card rather than as bare buttons on the sheet - a spell's
       damage follows its cast, the same way a weapon's follows its attack, and
       `askRoll` already carries the first one with the cast itself. Sending
       puts ALL of them in front of the whole table, which is the only place
       the second and third were ever reachable from. */
    row.querySelector('[data-sp-send]').addEventListener('click', () => {
      postNote({
        charName: ch.name || 'Unnamed',
        label: `${sp.name} · ${eff.intent || ''}`.trim(),
        tags: [
          cost ? `${cost} MN` : 'free',
          eff.range, eff.target, eff.duration, sp.origin, eff.damageType,
        ].filter(Boolean),
        text: detemplate(eff.effect || ''),
        rolls: formulas,
      });
      toast(`${sp.name} sent to the table`);
    });

    row.querySelector('[data-cast]').addEventListener('click', () => castTier(ch, sp, eff));
    card.appendChild(row);
  }
  return card;
}
