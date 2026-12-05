/* Features, the shared sheet section (one-sheet S8).

   Who the character is and what that gives them, top to bottom: Identity
   (species, class, path, talent, each a button), Features (the species'
   features, the class's own, then each of the path and talent with what has
   been taken, upgrades folded under the feature they upgrade, and the steps
   not yet taken shut away), and Other Gains. Each feature card rolls its
   check, rolls its damage, reads itself out to the table, and opens an editor
   for this character only.

   Choosing is one card chooser on both apps: a drill-down that replaces the
   list, species (lineage, then option, then species), class, path, talent,
   every option showing its text before it is picked. On the phone it is the
   same markup, sized for a thumb by styles/sheet/features.css, never hiding a
   field. The rules for what choosing does are scripts/check20/identity.js:
   the section only calls them, and the host redraws and saves.

   Moved from the table's gaslight/scripts/features.js (the panel, the
   pickers, the cards) and gaslight/scripts/othergains.js; the Companion's
   Class & Path, species view, step cards and Other Gains (renderSpeciesView,
   renderClassView, renderStepCard, renderOtherGains, the class, path and
   talent selects and the species modal) are replaced by it. Features >
   Resources went to Play in S7.

   Three host members matter here: roll (a feature's check), rollDice (its
   damage) and say (read out to the table). Data comes through host.data and
   host.load ('species', 'class-new', 'classes'). Picker state lives in this
   module, not in the mount, because the table draws the panel again on every
   change; resetFeaturePicker clears it, openSpeciesDrill opens the species
   drill from its start (Bio's Change button, on both apps).
   Notes: gaslight/docs/notes/one-sheet-s8.md. */

import { registerSection } from '../mount.js';
import { qpin } from '../pinbtn.js';
import { makePin } from '../../pins.js';
import { redrawKeepingFocus } from '../redraw.js';
import { esc, safeColor, detemplate } from '../html.js';
import { rowAct, rowActs, rowTags } from '../rowcard.js';
import { originColor, originTag } from '../origins.js';
import { damageFormulas } from '../formulas.js';
import { bindDragReorder, TABLE_DRAG } from '../reorder.js';
import {
  pathsIn, talentsIn, pathEntryIn, talentEntryIn, classFeaturesIn, speciesEntryIn, speciesListIn,
} from '../lookups.js';
import { checkKey, checkLabel } from '../../rules.js';
import { checkTotal } from '../../character.js';
import { disadvantageFrom } from '../../tray.js';
import { withOverride, setOverride, clearOverride, isOverridden, setHideRoll } from '../../shape.js';
import { classFeatureList, speciesFeatureList } from '../../featurelist.js';
import { addOtherGain, removeOtherGain, MAX_GAIN_LEN } from '../../othergains.js';
import {
  CLASS_KEYS, titleCase, grantOpeningSteps, chooseClass, choosePath, chooseTalent, applySpecies,
  giveStartingKit, groupFamilies, shortName, firstLine,
} from '../../identity.js';
import { speciesWebArt } from '../../speciesart.js';

/** The data files the section reads. */
export const FEATURES_DATA = ['species', 'class-new', 'classes'];

/* ---- what is open: per page, never saved ---- */

/* Which picker is open (null | 'species' | 'class' | 'path' | 'talent'), the
   species drill's place, which feature has its editor open and which are
   unfolded. Here, not in the mount: the table draws the section again on every
   change. */
const ui = {
  picker: null,
  crumb: { lineage: null, option: null },
  editing: null,
  open: new Set(),
};

/** Leaving the panel closes any open picker. */
export function resetFeaturePicker() {
  ui.picker = null;
  ui.crumb = { lineage: null, option: null };
}

/** Everything open, for a different character. */
export function resetFeaturesUi() {
  resetFeaturePicker();
  ui.editing = null;
  ui.open.clear();
}

/** Opens the species drill from its start. */
export function openSpeciesDrill() {
  ui.picker = 'species';
  ui.crumb = { lineage: null, option: null };
}

/** Which picker is open, or null. */
export const pickerOpen = () => ui.picker;

/* ---- the model: pure ---- */

const dataOf = host => ({
  species: host.data('species'), classNew: host.data('class-new'), classes: host.data('classes'),
});

/** The species entry for a character: the data's, else the copy the character holds. */
export function speciesFor(species, ch) {
  const sp = speciesEntryIn(species, ch);
  if (sp || !ch?.species || !ch.speciesFeature) return sp;
  const f = ch.speciesFeature, s = ch.speciesSubFeature;
  return {
    name: ch.species, lineage: ch.speciesLineage, option: ch.speciesOption,
    feature_name: f.name, feature_effect: f.effect, fetAction: f.action, fetCheck: f.check,
    'sub-fet-name': s?.name, 'sub-fet-effect': s?.effect,
  };
}

/** The four Identity rows: [kind, label, value, sub, origin, enabled]. */
export function identityRows(data, ch) {
  const sp = speciesFor(data.species, ch);
  const has = !!ch.classKey;
  return [
    ['species', 'Species', ch.species, sp?.lineage ? `${sp.lineage} · ${sp.option}` : '', sp?.origin, true],
    ['class', 'Class', titleCase(ch.classKey), '', '', true],
    ['path', 'Path', ch.pathName, '', pathEntryIn(data.classNew, ch)?.origin, has],
    ['talent', 'Talent', ch.talentName, '', talentEntryIn(data.classNew, ch)?.origin, has],
  ];
}

/**
 * One level of the species drill: lineages, then options, then species. An
 * option that is the only one in its lineage is entered at once. Mutates
 * `crumb` only to do that.
 * @returns {{ level: string, items: object[] }} items carry `pick: { kind, value }`
 */
export function speciesLevel(allSpecies, crumb, selected) {
  const all = Array.isArray(allSpecies) ? allSpecies : speciesListIn(allSpecies);
  if (!crumb.lineage) {
    const lineages = [...new Set(all.map(s => s.lineage))].sort();
    return {
      level: 'lineage',
      items: lineages.map(l => ({
        name: l, sub: `${all.filter(s => s.lineage === l).length} species`, pick: { kind: 'lineage', value: l },
      })),
    };
  }
  const inLineage = all.filter(s => s.lineage === crumb.lineage);
  if (!crumb.option) {
    const options = [...new Set(inLineage.map(s => s.option))].sort();
    if (options.length === 1) crumb.option = options[0];
    else {
      return {
        level: 'option',
        items: options.map(o => ({
          name: o, sub: `${inLineage.filter(s => s.option === o).length} species`, pick: { kind: 'option', value: o },
        })),
      };
    }
  }
  const list = inLineage.filter(s => s.option === crumb.option);
  return {
    level: 'species',
    items: list.map(s => ({
      name: s.name, sub: s.feature_name || '', origin: s.origin,
      selected: s.name === selected,
      text: detemplate(s.feature_effect || ''),
      art: speciesWebArt(s.name),
      pick: { kind: 'species', value: s.name },
    })),
  };
}

const PICKER_TITLES = { species: 'Choose a species', class: 'Choose a class', path: 'Choose a path', talent: 'Choose a talent' };

/**
 * What the open picker shows: { title, trail, items }. Each item has a name,
 * a sub line, the text to read before choosing, and `pick` (what choosing it
 * does).
 */
export function pickerView(data, ch, picker, crumb) {
  const title = PICKER_TITLES[picker] || '';
  if (picker === 'species') {
    const { items } = speciesLevel(data.species, crumb, ch.species);
    return { title, trail: [crumb.lineage, crumb.option].filter(Boolean).join(' / '), items };
  }
  if (picker === 'class') {
    const light = Array.isArray(data.classes) ? data.classes : Object.values(data.classes || {});
    return {
      title, trail: '',
      items: CLASS_KEYS.map(k => ({
        name: titleCase(k), sub: `${pathsIn(data.classNew, k).length} paths · ${talentsIn(data.classNew, k).length} talents`,
        selected: k === ch.classKey,
        text: light.find(c => String(c?.name || '').toLowerCase() === k)?.description || '',
        pick: { kind: 'class', value: k },
      })),
    };
  }
  const kind = picker === 'path' ? 'path' : 'talent';
  const list = kind === 'path' ? pathsIn(data.classNew, ch.classKey) : talentsIn(data.classNew, ch.classKey);
  return {
    title, trail: titleCase(ch.classKey),
    items: list.map(e => ({
      name: e.name, sub: `${e.origin} · ${e[kind].steps.length} steps`, origin: e.origin,
      selected: e.name === (kind === 'path' ? ch.pathName : ch.talentName),
      text: detemplate(e.desc || ''),
      pick: { kind, value: e.name },
    })),
  };
}

/** The Back button: out of an option, out of a lineage, then out of the picker. */
export function pickerBack() {
  if (ui.picker === 'species' && ui.crumb.option) ui.crumb.option = null;
  else if (ui.picker === 'species' && ui.crumb.lineage) ui.crumb.lineage = null;
  else resetFeaturePicker();
}

/**
 * Pick one item of the open picker. Returns what to do next: 'changed' (the
 * character was edited: save and redraw), 'repaint' (only the picker moved) or
 * null. The rules are identity.js's.
 */
export function pickItem(host, ch, item) {
  const p = item?.pick;
  if (!p) return null;
  const data = dataOf(host);
  switch (p.kind) {
    case 'lineage': ui.crumb.lineage = p.value; ui.crumb.option = null; return 'repaint';
    case 'option': ui.crumb.option = p.value; return 'repaint';
    case 'species': {
      const s = speciesListIn(data.species).find(x => x.name === p.value);
      if (!s) return null;
      applySpecies(ch, s, speciesEntryIn(data.species, ch));
      resetFeaturePicker();
      return 'changed';
    }
    case 'class': {
      const changed = chooseClass(ch, p.value);
      if (changed) giveKit(host, ch, data);
      resetFeaturePicker();
      return changed ? 'changed' : 'repaint';   // the same class again edits nothing
    }
    case 'path': choosePath(ch, p.value); resetFeaturePicker(); return 'changed';
    case 'talent': chooseTalent(ch, p.value); resetFeaturePicker(); return 'changed';
    default: return null;
  }
}

const makeId = () => 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* A class's starting kit goes in the Pack. An item the catalogue has arrives
   with its stats (only what is loaded already: the picker does not wait). */
function giveKit(host, ch, data) {
  const cats = ['armor', 'weapons', 'items'].map(n => host.data(n)).filter(Array.isArray);
  const resolve = name => {
    const want = String(name).trim().toLowerCase();
    for (const list of cats) {
      const hit = list.find(x => String(x?.name || '').toLowerCase() === want);
      if (hit) return hit;
    }
    return null;
  };
  const rows = giveStartingKit(ch, data.classes, ch.classKey, { resolve, makeId });
  if (rows.length) host.toast(`${titleCase(ch.classKey)} kit added to your Pack`);
  return rows;
}

/**
 * Everything the Features block lists, as cards: the species' and the class's
 * features, then for the path and the talent what is taken (grouped under the
 * feature each upgrade belongs to) and what is not. Null when there is nothing.
 */
export function featureModel(data, ch) {
  const sp = speciesFor(data.species, ch);
  const path = pathEntryIn(data.classNew, ch);
  const talent = talentEntryIn(data.classNew, ch);
  const classCards = classFeatureList(ch.classKey, classFeaturesIn(data.classes, ch.classKey));
  if (!sp && !path && !talent && !classCards.length) return null;

  // The opening step comes with the path, whether or not Progression was opened.
  grantOpeningSteps(ch);

  const groups = [];
  for (const [entry, kind, key] of [[path, 'Path', 'path'], [talent, 'Talent', 'talent']]) {
    if (!entry) continue;
    const steps = entry[key].steps;
    const taken = ch.progression?.[key === 'path' ? 'pathChecked' : 'talentChecked'] || {};
    const have = [], missing = [];
    steps.forEach((st, i) => {
      const card = {
        // The same key the step is bought under, so an override follows it.
        key: `${entry.name}:${i}`,
        name: st.name, effect: st.description,
        action: st.action, check: st.check, range: st.range,
        damage: st.damage, damageType: st.damageType, duration: st.duration,
        step: kind === 'Path' ? st.step ?? i : null,
        taken: !!taken[`${entry.name}:${i}`],
        origin: entry.origin,
      };
      (card.taken ? have : missing).push(card);
    });
    groups.push({ kind, entry, total: steps.length, have: groupFamilies(have), haveCount: have.length, missing });
  }
  return {
    species: sp ? speciesFeatureList(sp).map(f => ({ ...f, origin: sp.origin })) : [],
    classCards,
    groups,
  };
}

/**
 * The roll for a feature that names a check: the check's total, Disadvantage
 * from a condition, the damage its text or Dmg tag names, swappable in the
 * tray. Null when it names no check this sheet can roll.
 */
export function featureRoll(ch, f) {
  const listed = String(f.check || '').split(',').map(x => x.trim()).filter(Boolean);
  const keys = listed.map(checkKey).filter(Boolean);
  const key = keys[0];
  if (!key) return null;
  const formulas = damageFormulas(f.damage, f.effect);
  const dis = disadvantageFrom(ch?.conditions, key);
  const name = f.name || 'Feature';
  return {
    spec: {
      charName: ch.name || 'Unnamed',
      labelBase: name,
      label: `${name} (${checkLabel(key)})`,
      mod: checkTotal(ch, key),
      rollType: dis ? 'dis' : 'flat',
      conditions: ch.conditions,
      attack: !!formulas.length,
      damage: { formula: formulas[0] || '', type: f.damageType || '' },
      note: detemplate(f.effect || ''),
    },
    opts: {
      desc: detemplate(f.effect || ''),
      forcedBy: dis,
      checks: {
        key,
        suggested: keys,
        whyShort: `${f.name || 'This'} uses`,
        why: `${f.name || 'This feature'} is written against ${listed.join(', ')}.`,
      },
      modFor: k => checkTotal(ch, k),
      disFor: k => disadvantageFrom(ch?.conditions, k),
    },
  };
}

/** The damage roll of a feature with no check of its own, or null. */
export function featureDamage(ch, f) {
  if (f.check && checkKey(String(f.check).split(',')[0].trim())) return null;
  const formulas = damageFormulas(f.damage, f.effect);
  return formulas.length ? { charName: ch.name || 'Unnamed', label: f.name || 'Feature', formula: formulas[0] } : null;
}

/**
 * Reading a feature out to the table: one post for the whole feature, with
 * what it carries. An upgrade read out alone says "deal an additional 1d6"
 * with no sign of what it is additional to.
 */
export function featureNote(ch, f, carried = []) {
  const parts = [detemplate(f.effect || '')];
  const rolls = [...damageFormulas(f.damage, f.effect)];
  for (const u of carried) {
    parts.push(`${shortName(u.name)}: ${detemplate(u.effect || '')}`);
    for (const r of damageFormulas(u.damage, u.effect)) if (!rolls.includes(r)) rolls.push(r);
  }
  return {
    type: 'note',
    charName: ch.name || 'Unnamed',
    label: f.name || 'Feature',
    tags: [f.action, f.check, f.range, f.duration].filter(Boolean),
    text: parts.join('\n\n'),
    rolls,
  };
}

/* ---- the screen ---- */

/** An Identity row's origin as the sheet's origin tag (Pure and none draw
    nothing). An entry written "nature, death" gets one tag for each. */
export const originTagsOf = origin => String(origin || '').split(',').map(o => originTag(o.trim())).join('');

const idRowsHtml = (data, ch) => identityRows(data, ch).map(([kind, label, value, sub, origin, enabled]) => `
    <button class="idrow" data-pick="${kind}"${enabled ? '' : ' disabled'}>
      <span class="idlbl">${label}</span>
      ${originTagsOf(origin)}
      <span class="idval${value ? '' : ' none'}">${esc(value || (enabled ? 'Choose…' : 'Pick a class first'))}</span>
      ${sub ? `<span class="idsub">${esc(sub)}</span>` : ''}
    </button>`).join('');

const identityHtml = (data, ch) => `
  <div class="sblock"><h4>Identity</h4><div class="idlist two">${idRowsHtml(data, ch)}</div></div>`;

/** A picture that fails to load (no file for this species yet) takes itself away. */
export const artImgHtml = (src, cls) => src
  ? `<img class="${cls}" src="${esc(src)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">`
  : '';

/** The option cards of a picker, as one markup for both apps (and the table's creator).
    An item with `art` (a species) shows its picture at the card's side. */
export function optionGridHtml(items) {
  return `<div class="pickgrid">${items.map((it, i) => {
    const text = detemplate(it.text ?? it.title ?? '');
    const words = `
      <span class="pickname">${esc(it.name)}</span>
      ${it.sub ? `<span class="picksub">${esc(it.sub)}</span>` : ''}
      ${text ? `<span class="picktext">${esc(firstLine(text, 140))}</span>` : ''}`;
    return `<button class="pickopt${it.selected ? ' on' : ''}${it.art ? ' hasart' : ''}" data-opt="${i}"
      ${it.origin ? `style="--opt-accent:${safeColor(originColor(it.origin))}"` : ''}
      ${text ? `title="${esc(text)}"` : ''}>
      ${it.art ? `${artImgHtml(it.art, 'pickart')}<span class="pickwords">${words}</span>` : words}
    </button>`;
  }).join('')}</div>`;
}

const pickerHtml = (view) => `
  <div class="sblock pickerblock">
    <div class="pickerhead"><h4>${esc(view.title)}</h4><button class="tbbtn" data-picker="back">Back</button></div>
    ${view.trail ? `<div class="pickcrumb">${esc(view.trail)}</div>` : ''}
    ${view.items.length ? optionGridHtml(view.items) : '<div class="hint">Nothing written here yet.</div>'}
  </div>`;

function editorHtml(base, f, ch) {
  const field = (key, label, wide = false) => `
    <label class="${wide ? 'wide' : ''}">${label}
      <input type="text" data-ff="${key}" value="${esc(f[key] ?? '')}" placeholder="${esc(base[key] ?? '')}">
    </label>`;
  return `
    <div class="feateditor">
      <div class="gefields">
        ${field('name', 'Name', true)}
        ${field('action', 'Action')}
        ${field('check', 'Check')}
        ${field('range', 'Range')}
        ${field('duration', 'Duration')}
        ${field('damage', 'Damage')}
        ${field('damageType', 'Damage type')}
        <label class="wide">Text
          <textarea data-ff="effect" rows="4" placeholder="${esc(detemplate(base.effect || ''))}">${esc(f.effect ?? '')}</textarea>
        </label>
        <label class="wide"><input type="checkbox" data-ff-hide ${f.hideRoll ? 'checked' : ''}>
          Hide the roll button</label>
      </div>
      <div class="fehint">
        Changed here for <b>${esc(ch.name || 'this character')}</b> only: the
        rulebook and everyone else's copy are untouched. A field left matching
        the written version is not stored, so later changes to the data still
        reach it.
      </div>
      ${isOverridden(ch, base) ? '<button class="tbbtn" data-feat="reset">Put the written version back</button>' : ''}
    </div>`;
}

/* One feature card. `byKey` collects each card's written feature so a click
   finds it again. A base carries its upgrades and shows them when open. */
function cardHtml(ch, base, byKey, family = null, isUpgrade = false) {
  byKey.set(base.key, { base, family: family || [] });
  const f = withOverride(ch, base);
  const checkKeyName = f.check ? checkKey(String(f.check).split(',')[0].trim()) : null;
  const formulas = damageFormulas(f.damage, f.effect);
  const canRoll = !!checkKeyName && !f.hideRoll;
  const canDamage = !checkKeyName && formulas.length > 0;
  const tags = [
    f.action && f.action !== 'Passive' ? f.action : null,
    f.check || null,
    f.range || null,
    f.damage ? `${f.damage} ${f.damageType || ''}`.trim() : null,
    f.duration || null,
  ].filter(Boolean);
  const open = ui.open.has(base.key);
  const carried = (family || []).map(u => withOverride(ch, u));
  const cls = ['featcard', f.taken ? 'taken' : '', f.edited ? 'edited' : '', open ? 'open' : '', isUpgrade ? 'upgrade' : '']
    .filter(Boolean).join(' ');

  return `<div class="${cls}" data-fk="${esc(base.key)}">
    <div class="actcard">
      <div class="actbody">
        <div class="feathead">
          ${f.step != null ? `<span class="featstep">${esc(f.step)}</span>` : ''}
          <b>${esc(f.name || 'Unnamed')}</b>
          ${f.action === 'Passive' ? '<span class="feattag passive">Passive</span>' : ''}
          ${f.tag ? `<span class="feattag">${esc(f.tag)}</span>` : ''}
          ${f.edited ? '<span class="feattag edited" title="Changed for this character">Edited</span>' : ''}
          ${base.key ? qpin(ch, makePin('feature', base.key, f.name || 'Feature')) : ''}
        </div>
        ${rowTags(tags)}
        ${open
          ? `<p>${esc(detemplate(f.effect))}</p>`
          : `<p class="featsnip"><span class="snip">${esc(firstLine(detemplate(f.effect)))}</span><button class="readmore" data-feat="more">Read more</button></p>`}
        ${!isUpgrade && carried.length ? `<div class="carries" title="Rolled and sent with this">
          ${carried.map(u => `<span>${esc(shortName(u.name))}</span>`).join('')}
        </div>` : ''}
      </div>
      ${rowActs(
        canRoll ? rowAct('roll', `Roll ${f.check}`, { attr: 'data-feat', value: 'roll', cls: 'atk' }) : '',
        canDamage ? rowAct('attack', `Roll ${formulas[0]} damage`, { attr: 'data-feat', value: 'dmg' }) : '',
        isUpgrade ? '' : rowAct('send', carried.length
          ? `Read this out with its ${carried.length} upgrade${carried.length === 1 ? '' : 's'}`
          : 'Read this out to the table', { attr: 'data-feat', value: 'send' }),
        base.key ? rowAct('edit', 'Change how this works for this character', { attr: 'data-feat', value: 'edit' }) : '',
      )}
    </div>
    ${ui.editing === base.key ? editorHtml(base, f, ch) : ''}
    ${open && !isUpgrade && family?.length
      ? `<div class="featkids">${family.map(u => cardHtml(ch, u, byKey, null, true)).join('')}</div>` : ''}
  </div>`;
}

function featuresHtml(data, ch, byKey) {
  const m = featureModel(data, ch);
  if (!m) return '';
  let out = '';
  for (const c of m.species) out += cardHtml(ch, c, byKey);
  for (const c of m.classCards) out += cardHtml(ch, c, byKey);
  for (const g of m.groups) {
    out += `<div class="featgrouphead"><span class="opip" style="background:${safeColor(originColor(g.entry.origin))}"></span>
      ${esc(g.entry.name)} <small>${esc(g.kind)} · ${g.haveCount} of ${g.total}</small></div>`;
    if (g.have.length) {
      for (const { base, upgrades } of g.have) out += cardHtml(ch, base, byKey, upgrades.length ? upgrades : null);
    } else {
      out += `<div class="hint">No ${g.kind.toLowerCase()} steps taken yet. Buy them in Progression.</div>`;
    }
    if (g.missing.length) {
      out += `<details class="featlocked"><summary>Not taken <b>${g.missing.length}</b></summary>
        ${g.missing.map(c => cardHtml(ch, c, byKey)).join('')}</details>`;
    }
  }
  return `<div class="sblock"><h4>Features</h4><div>${out}</div></div>`;
}

const gainsHtml = ch => {
  const gains = Array.isArray(ch.progression?.otherGains) ? ch.progression.otherGains : [];
  return `<div class="sblock">
    <h4>Other Gains</h4>
    <div class="gainlist" data-gains>
      ${gains.length ? gains.map((g, i) => `
        <div class="gainrow" data-drag-idx="${i}">
          <span class="draghandle" title="Drag to reorder">
            <svg viewBox="0 0 24 24"><path d="M8 7h.01M8 12h.01M8 17h.01M16 7h.01M16 12h.01M16 17h.01"/></svg>
          </span>
          <span class="gaintext">${esc(g)}</span>
          <button class="gaindel" data-gain-del="${i}" title="Remove" aria-label="Remove ${esc(g)}">&times;</button>
        </div>`).join('')
        : '<div class="hint">Anything gained during play that is not a step or an item.</div>'}
    </div>
    <div class="gainadd">
      <input type="text" maxlength="${MAX_GAIN_LEN}" placeholder="Ability, boon, title or note" aria-label="New gain" data-gain-new>
      <button class="tbbtn" data-gain-add>Add</button>
    </div>
  </div>`;
};

/* ---- mounting ---- */

export const LOADING = 'Loading species and class data…';
export const FAILED = 'Species and class data could not be loaded.';

const haveData = host => FEATURES_DATA.every(n => host.data(n) != null);

function render(host, el) {
  if (el.classList) {
    el.classList.add('c20-feat');
    if (host.layout === 'touch') el.classList.add('c20-feat--touch');
  }
  if (haveData(host)) return mountInto(host, el);

  /* Data first. A file that will not load is said once, not retried in a loop. */
  el.innerHTML = `<div class="sempty">${LOADING}</div>`;
  let live = true;
  let cleanup = null;
  const failed = () => { if (live) el.innerHTML = `<div class="sempty">${FAILED}</div>`; };
  let loading;
  try { loading = Promise.resolve(host.load(...FEATURES_DATA)); } catch (e) { loading = Promise.reject(e); }
  loading.then(() => {
    if (!live) return;
    if (haveData(host)) cleanup = mountInto(host, el);
    else failed();
  }, failed);
  return () => { live = false; if (cleanup) cleanup(); };
}

function mountInto(host, el) {
  let byKey = new Map();
  let view = null;   // the open picker's items, for the click that picks one

  const draw = () => {
    const ch = host.getChar();
    const data = dataOf(host);
    byKey = new Map();
    if (ui.picker) {
      view = pickerView(data, ch, ui.picker, ui.crumb);
      el.innerHTML = pickerHtml(view);
      return;
    }
    view = null;
    el.innerHTML = identityHtml(data, ch) + featuresHtml(data, ch, byKey) + gainsHtml(ch);
    const list = el.querySelector?.('[data-gains]');
    if (list) {
      bindDragReorder(list, ch.progression?.otherGains || [], () => host.changed(host.getChar(), 'progression.otherGains'),
        host.layout === 'touch' ? { ...TABLE_DRAG, vibrate: true } : TABLE_DRAG);
    }
  };
  const repaint = () => redrawKeepingFocus(el, draw);
  const commit = what => host.changed(host.getChar(), what);

  const onClick = e => {
    const t = e.target;
    const ch = host.getChar();
    let b;
    if ((b = t.closest('[data-pick]'))) {
      if (b.disabled) return;
      ui.picker = b.dataset.pick;
      if (ui.picker === 'species') ui.crumb = { lineage: null, option: null };
      return repaint();
    }
    if (t.closest('[data-picker]')) { pickerBack(); return repaint(); }
    if ((b = t.closest('[data-opt]'))) {
      const item = view?.items?.[+b.dataset.opt];
      const next = pickItem(host, ch, item);
      if (next === 'changed') return commit(item.pick.kind === 'species' ? 'species' : 'class');
      if (next === 'repaint') return repaint();
      return;
    }
    if ((b = t.closest('[data-gain-add]'))) {
      const input = el.querySelector('[data-gain-new]');
      if (addOtherGain(ch, input?.value)) commit('progression.otherGains');
      return;
    }
    if ((b = t.closest('[data-gain-del]'))) {
      if (removeOtherGain(ch, +b.dataset.gainDel)) commit('progression.otherGains');
      return;
    }
    const card = t.closest('[data-fk]');
    if (!card) return;
    const hit = byKey.get(card.dataset.fk);
    if (!hit) return;
    const { base, family } = hit;
    const act = t.closest('[data-feat]');
    const what = act?.dataset.feat;
    if (what === 'edit') { ui.editing = ui.editing === base.key ? null : base.key; return repaint(); }
    if (what === 'reset') { clearOverride(ch, base); return commit('features'); }
    if (what === 'roll') {
      const r = featureRoll(ch, withOverride(ch, base));
      if (r) host.roll(r.spec, r.opts);
      return;
    }
    if (what === 'dmg') {
      const d = featureDamage(ch, withOverride(ch, base));
      if (d) host.rollDice({ label: d.label, formula: d.formula });
      return;
    }
    if (what === 'send') {
      host.say(featureNote(ch, withOverride(ch, base), family.map(u => withOverride(ch, u))));
      return;
    }
    /* The whole head opens it, not a caret: the card is the target. An upgrade
       lives inside its base's card, so the innermost card is the one found. */
    if (what === 'more' || t.closest('.actbody')) {
      if (ui.open.has(base.key)) ui.open.delete(base.key); else ui.open.add(base.key);
      return repaint();
    }
  };

  const onChange = e => {
    const t = e.target;
    const ch = host.getChar();
    const card = t.closest?.('[data-fk]');
    const hit = card && byKey.get(card.dataset.fk);
    if (!hit) return;
    if (t.hasAttribute('data-ff-hide')) { setHideRoll(ch, hit.base, t.checked); return commit('features'); }
    if (t.dataset.ff) { setOverride(ch, hit.base, t.dataset.ff, t.value); return commit('features'); }
  };

  const onKey = e => {
    if (e.key !== 'Enter' || !e.target.matches?.('[data-gain-new]')) return;
    e.preventDefault();
    el.querySelector('[data-gain-add]')?.click();
  };

  draw();
  el.addEventListener('click', onClick);
  el.addEventListener('change', onChange);
  el.addEventListener('keydown', onKey);
  return () => {
    el.removeEventListener('click', onClick);
    el.removeEventListener('change', onChange);
    el.removeEventListener('keydown', onKey);
  };
}

registerSection('features', { render });
