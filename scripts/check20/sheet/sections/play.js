/* Play, the shared sheet section (one-sheet S7).

   What a character does at the table, top to bottom: Checks (tap to roll,
   value and bonus to edit), Health (Wounds, Armor, Mana, the class resource,
   your own resources, damage and healing, Movement and Low Light, and a cog
   with the bonuses and overrides), Recovery (Press On, Long Rest, a new day)
   and Conditions.

   Moved from the table's Checks panel (gaslight/scripts/sheet.js: checksBlock,
   healthBlock, modifierDrawer, the custom resource editor, conditionsBlock),
   recovery.js's recoveryBlock and spells.js's Recover Mana. The Companion's
   own Play (renderQuickChecks, the Health pills, bindRecovery, the condition
   chips) and its Features > Resources are replaced by it.

   Kept by each app, not here: the table's Character block (name, token
   colour, Place token, Initiative) and the phone's topbar Initiative. They are
   map and room concerns, not sheet data.

   Rolling goes through host.roll, so each app keeps its own ask-before-roll
   tray. Recover Mana needs the total back: host.roll's optional
   `opts.rolled(msg)` (sheet/host.js), called once the dice have landed.

   The rules are shared: check totals, wounds and Mana (character.js), damage
   and healing, recovery (recovery.js), Mana recovery and your own resources
   (resources.js), condition Disadvantage (tray.js), durations
   (durations.js), stances (stances.js).

   B11 adds Stance, above Conditions: the stances to take (the action list's
   own, plus any typed in by name), each pinnable, and a cog with the cap.
   Taking one says so in the chat as a Half-Action; over the cap it is taken
   all the same and the line counts it (useStance). The turn a stance is
   taken in comes from the host's optional turnKey(), so the order can drop
   it as the holder's next turn starts. */

import { registerSection } from '../mount.js';
import { qpin } from '../pinbtn.js';
import { makePin } from '../../pins.js';
import { esc } from '../html.js';
import { CHECKS, ALL_CHECKS, checkKey, checkLabel, partsLine } from '../../rules.js';
import {
  checkTotal, woundsMax, manaMax, manaInfo, castingSource, castingCheck,
  movement, lowLight, applyDamage, heal,
} from '../../character.js';
import { disadvantageFrom } from '../../tray.js';
import { roundsLeft, dropDuration, setDuration, tickDurations, expiryLine } from '../../durations.js';
import { actionRows } from '../../rulesref.js';
import {
  stanceOptions, stanceNames, stanceCap, setStanceCap, toggleStance, takeStance, STANCE_CAP_MAX,
} from '../../stances.js';
import {
  manaRecovery, recoverMana, recoveryNote, canRecoverMana, customResources, addCustomResource,
  stepCustomResource, setCustomResource, editCustomResource, removeCustomResource,
} from '../../resources.js';
import {
  recoveryOf, pressOnLeft, pressOn, longRest, resetDay, recoveryEntry, PO_TEXT, LR_TEXT,
} from '../../recovery.js';
import {
  partyRows, partyMember, rallyLoyalty, spendLoyalty, rallyLine, backLine, sceneEntry,
} from '../../loyalty.js';
import { checksText } from '../../loyaltyscenes.js';

/* ---- the model: pure ---- */

/** The data file the section reads. */
export const PLAY_DATA = ['conditions'];

/* Major conditions are drawn darker: they end a turn or a character. */
export const MAJOR = new Set(['Death', 'Injured', 'Unconscious', 'Exhaustion', 'Exhausted', 'Stunned', 'Constrained', 'Exposed']);

const fmt = n => (n >= 0 ? '+' : '') + n;

/** Conditions grouped by category, in the order the data lists them. */
export function conditionGroups(list) {
  const out = new Map();
  for (const c of Array.isArray(list) ? list : []) {
    if (!c?.name) continue;
    const cat = c.category || 'Other';
    if (!out.has(cat)) out.set(cat, []);
    out.get(cat).push(c);
  }
  return out;
}

/** Put a condition on, or take it off with its countdown. True when it is on after. */
export function toggleCondition(ch, name) {
  ch.conditions ||= [];
  const i = ch.conditions.indexOf(name);
  if (i >= 0) { ch.conditions.splice(i, 1); dropDuration(ch, name); return false; }
  ch.conditions.push(name);
  return true;
}

/**
 * Take a stance, or leave one held, through a host: the sheet's chips and a
 * quick bar pin both come here. Taking one is said in the chat as a
 * Half-Action; over the cap it is taken anyway and the line and a toast say
 * how far over. Returns what toggleStance returned, or null.
 */
export function useStance(host, ch, name, { take = false } = {}) {
  const opts = { who: ch?.name || 'Someone', at: host.turnKey?.() || '' };
  const r = take ? { taken: true, ...takeStance(ch, name, opts) } : toggleStance(ch, name, opts);
  if (!r.ok) return null;
  if (r.taken) {
    host.say({ type: 'sys', text: r.line });
    host.toast(r.over ? `Over the stance cap: ${r.count} held, cap ${r.cap}` : `${String(name).trim()} taken`);
  } else {
    host.toast(`${String(name).trim()} left`);
  }
  host.changed(ch, 'stances');
  return r;
}

/** A condition's written duration, from the loaded data. */
export const durationIn = list => name => (Array.isArray(list) ? list : []).find(c => c.name === name)?.duration || '';

/** The roll for a check tile: the check tapped, swappable in the tray. */
export function checkRollOf(ch, key) {
  const dis = disadvantageFrom(ch?.conditions, key);
  return {
    spec: {
      charName: ch.name || 'Unnamed', labelBase: '', label: checkLabel(key),
      mod: checkTotal(ch, key),
      rollType: dis ? 'dis' : 'flat', conditions: ch.conditions,
    },
    opts: {
      forcedBy: dis,
      // Tapped by name, so there is nothing to explain, but a Narrator asking
      // for "the same thing on Luck" can still swap it.
      checks: { key, suggested: [key], whyShort: 'You picked' },
      modFor: k => checkTotal(ch, k),
      disFor: k => disadvantageFrom(ch?.conditions, k),
    },
  };
}

/**
 * The Recover Mana roll: the casting check, and what the total buys on the
 * card. `opts.rolled` applies it once the dice land.
 */
export function recoverRollOf(ch, onDone) {
  const cast = castingCheck(ch);
  const dis = disadvantageFrom(ch?.conditions, cast);
  return {
    spec: {
      charName: ch.name || 'Unnamed',
      labelBase: 'Mana Recovery',
      label: `Mana Recovery (${checkLabel(cast)})`,
      mod: checkTotal(ch, cast),
      rollType: dis ? 'dis' : 'flat',
      conditions: ch.conditions,
      /* Not a success-or-fail check: the total is the amount. */
      noOutcome: true,
      noteFor: total => recoveryNote(manaRecovery(ch, total)),
    },
    opts: {
      forcedBy: dis,
      costNote: `Mana ${ch.res.mana.current} / ${manaMax(ch)}`,
      actionLabel: 'Recover',
      checks: {
        key: cast,
        suggested: [cast],
        whyShort: 'You cast on',
        why: ch.castingCheck
          ? `Recovery rolls the check this character casts on, ${checkLabel(cast)}, set under the cog on Health.`
          : `Recovery rolls the casting check: ${checkLabel(cast)} unless the class says otherwise. Set that under the cog on Health.`,
      },
      modFor: k => checkTotal(ch, k),
      disFor: k => disadvantageFrom(ch?.conditions, k),
      rolled: msg => { recoverMana(ch, msg?.total || 0); onDone?.(); },
    },
  };
}

/** Where Mana and the casting check came from, or '' for a character with
    neither (a Tank's sheet stays quiet). */
export function sourceText(ch) {
  const m = manaInfo(ch);
  const c = castingSource(ch);
  if (!m.max && c.how === 'default') return '';
  const mana = m.max ? `Mana ${m.max}: ${partsLine(m.parts)}` : '';
  const cast = `casts on ${checkLabel(c.key)}${c.from ? `, ${c.from}` : ', the default'}`;
  return [mana, cast].filter(Boolean).join(' · ');
}

/** The line under Damage after a hit or a heal. */
export function damageNote(r) {
  if (!r) return '';
  if ('healed' in r) return `+${r.healed} wounds`;
  const parts = [];
  if (r.armorHit) parts.push(`${r.armorHit} to armor`);
  if (r.woundsHit) parts.push(`${r.woundsHit} to wounds`);
  return `-${r.dmg}: ${parts.join(', ')}${r.downed ? ', Injured' : ''}`;
}

/* A dotted path on the character ('res.hp.current'). Only these may be set
   from the section's fields, so a stray data attribute cannot write anywhere. */
export const PLAY_PATHS = new Set([
  'res.hp.current', 'res.armor.current', 'res.armor.bonus', 'res.mana.current',
  'res.classRes.current', 'res.classRes.baseMax', 'res.classRes.label',
  'res.hp.bonus', 'res.mana.bonus', 'res.mana.flat', 'moveMod', 'lowlightMod', 'castingCheck',
]);
export function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
}
export function setPath(obj, path, value) {
  if (!PLAY_PATHS.has(path)) return false;
  const keys = path.split('.');
  const last = keys.pop();
  let t = obj;
  for (const k of keys) t = (t[k] ||= {});
  t[last] = value;
  return true;
}

/** A field's value as typed: numbers clamp at 0 where a pool is meant, an
    empty Mana base is "work it out" (null), text is trimmed. */
export function fieldValue(path, raw, type = 'number') {
  if (type !== 'number') return String(raw ?? '').trim();
  if (path === 'res.mana.flat' && String(raw ?? '').trim() === '') return null;
  const n = +raw || 0;
  return /current$|baseMax$/.test(path) ? Math.max(0, n) : n;
}

/* ---- what is open: per page, never saved ---- */

const ui = { health: false, rec: false, stance: false, note: new Map(), scene: null };

/** Close the cogs (a new character, a new tab). */
export function resetPlayUi() { ui.health = false; ui.rec = false; ui.stance = false; ui.note.clear(); ui.scene = null; }

/* ---- drawing ---- */

function cog(name, title, open) {
  return `<button type="button" class="cogbtn${open ? ' on' : ''}" data-cog="${name}" title="${esc(title)}" aria-expanded="${open}">⚙</button>`;
}

function checksHtml(ch) {
  const cols = [['physical', 'Physical'], ['mental', 'Mental']].map(([group, label]) => `
    <div><h5>${label}</h5>${CHECKS[group].map(({ key }) => {
    const c = ch.checks?.[key] || {};
    const dis = disadvantageFrom(ch.conditions, key);
    return `
      <div class="scheck${dis ? ' dis' : ''}">
        <button type="button" class="sckroll" data-roll="${key}" title="${dis ? esc(dis) + ' forces Disadvantage. ' : ''}Roll ${checkLabel(key)}">
          ${checkLabel(key)}${dis ? `<span class="disflag" title="${esc(dis)}">DIS</span>` : ''}
        </button>
        ${qpin(ch, makePin('check', key, checkLabel(key)))}
        <span class="sckparts">
          <input type="number" inputmode="numeric" data-mod="${key}" value="${+c.mod || 0}" title="Check value" aria-label="${checkLabel(key)} value">
          <input type="number" inputmode="numeric" data-bonus="${key}" value="${+c.bonus || 0}" title="Manual bonus" aria-label="${checkLabel(key)} bonus">
          ${c.armorBonus ? `<span class="ckarmor" title="From armor">${fmt(c.armorBonus)}</span>` : ''}
        </span>
        <b class="scktotal">${fmt(checkTotal(ch, key))}</b>
      </div>`;
  }).join('')}</div>`).join('');
  return `<div class="sblock c20-play-checks"><h4>Checks</h4><div class="scheckcols">${cols}</div></div>`;
}

function resTile(label, path, cur, max, { maxPath = null, extra = '' } = {}) {
  return `<div class="srestile">
    <div class="rl">${label}${extra}</div>
    <div class="rv">
      <button type="button" class="tcstep" data-step="${path}" data-delta="-1" title="-1" aria-label="${esc(label)} minus one">−</button>
      <input type="number" inputmode="numeric" data-res="${path}" value="${cur}" aria-label="${esc(label)}">
      <span class="rmax">/</span>
      ${maxPath ? `<input type="number" inputmode="numeric" data-res="${maxPath}" value="${max}" aria-label="${esc(label)} maximum">`
      : `<span class="rmax rmaxfix">${max}</span>`}
      <button type="button" class="tcstep" data-step="${path}" data-delta="1" title="+1" aria-label="${esc(label)} plus one">+</button>
    </div>
  </div>`;
}

function customTiles(ch) {
  const list = customResources(ch);
  if (!list.length) return '';
  return `<div class="sresgrid scresgrid">${list.map(r => `
    <div class="srestile" data-cres="${esc(r.id)}">
      <div class="rl">${esc(r.label)}</div>
      <div class="rv">
        <button type="button" class="tcstep" data-cres-step="-1" title="-1">−</button>
        <input type="number" inputmode="numeric" data-cres-set value="${r.current}" aria-label="${esc(r.label)}">
        <span class="rmax">/</span>
        <span class="rmax rmaxfix" title="Change the maximum under the cog">${r.max}</span>
        <button type="button" class="tcstep" data-cres-step="1" title="+1">+</button>
      </div>
    </div>`).join('')}</div>`;
}

function drawerHtml(ch) {
  /* What the two overrides would be if left alone: the default and where it
     came from (D13). */
  const worked = manaInfo({ ...ch, res: { ...ch.res, mana: { ...ch.res.mana, flat: null } } });
  const found = castingSource({ ...ch, castingCheck: '' });
  const list = customResources(ch);
  return `
  <div class="smods">
    <div class="smodgrid">
      <label>Wound bonus <input type="number" inputmode="numeric" data-mod-f="res.hp.bonus" value="${ch.res.hp.bonus || 0}" title="Added to Agility + Strength + Survival"></label>
      <label>Move mod <input type="number" inputmode="numeric" data-mod-f="moveMod" value="${ch.moveMod || 0}" title="Feet, added to the base 30"></label>
      <label>Low light mod <input type="number" inputmode="numeric" data-mod-f="lowlightMod" value="${ch.lowlightMod || 0}" title="Feet, added to the base 30"></label>
      <label>Resource name <input type="text" data-mod-f="res.classRes.label" value="${esc(ch.res.classRes.label || '')}" maxlength="18" placeholder="Class"></label>
      <label>Mana bonus <input type="number" inputmode="numeric" data-mod-f="res.mana.bonus" value="${ch.res.mana.bonus || 0}" title="Added on top of whatever the base works out to"></label>
      <label>Mana base <input type="number" inputmode="numeric" min="0" data-mod-f="res.mana.flat"
        value="${Number.isFinite(ch.res.mana.flat) ? ch.res.mana.flat : ''}" placeholder="${worked.base}, worked out"
        title="Worked out: ${esc(partsLine(worked.baseParts) || 'nothing')}. A number here replaces that outright. Leave it empty to keep working it out."></label>
      <label>Casts on <select data-mod-f="castingCheck">
        <option value=""${ch.castingCheck ? '' : ' selected'}>${esc(checkLabel(found.key))}, ${esc(found.from || 'the default')}</option>
        ${ALL_CHECKS.map(c => `<option value="${c.key}"${ch.castingCheck === c.key ? ' selected' : ''}>${esc(checkLabel(c.key))}, by hand</option>`).join('')}
      </select></label>
    </div>
    <div class="hint">Wounds and Mana are worked out from the checks and the
      class's own words; these are the bonuses on top, and the overrides. A
      Tank's +10 Wounds goes in Wound bonus. Mana base and Casts on are read
      from the class text, and only need setting when that reads wrong.</div>
    <div class="scresedit">
      <h5>Your own resources</h5>
      ${list.map(r => `
        <div class="scresrow" data-cres-row="${esc(r.id)}">
          <input type="text" data-cres-label value="${esc(r.label)}" maxlength="18" title="Name" aria-label="Name">
          <label>max <input type="number" inputmode="numeric" min="0" data-cres-max value="${r.max}"></label>
          <label title="Regained on a Press On: a number, or empty for nothing">Press On <input type="text" class="cresrest" data-cres-po value="${esc(r.po || '')}" maxlength="8" placeholder="0"></label>
          <label title="Regained on a Long Rest: a number, full, or empty for nothing">Long Rest <input type="text" class="cresrest" data-cres-lr value="${esc(r.lr || '')}" maxlength="8" placeholder="none"></label>
          <button type="button" class="tcstep" data-cres-del title="Remove ${esc(r.label)}">&#10005;</button>
        </div>`).join('')}
      <div class="scresrow add">
        <input type="text" data-cres-new-label maxlength="18" placeholder="Rage, Ki, charges…" aria-label="New resource name">
        <label>max <input type="number" inputmode="numeric" min="0" data-cres-new-max placeholder="0"></label>
        <button type="button" class="tbbtn" data-cres-add>+ Add</button>
      </div>
      <div class="hint">Anything that is not Mana or the class resource. A new
        one starts full. What refills one is the class's rule: write a number
        or "full" under Press On and Long Rest, or leave them empty and set it
        back by hand.</div>
    </div>
  </div>`;
}

/* A character with no Mana at all (no pool, none held, not a caster) has no
   Mana tile, as the phone always did: a Tank's 0 / 0 is noise. Setting a
   Mana base or bonus under the cog brings it back. */
export const hasMana = (ch, mm = manaMax(ch)) => mm > 0 || (+ch?.res?.mana?.current || 0) > 0 || canRecoverMana(ch);

function healthHtml(ch) {
  const wm = woundsMax(ch), mm = manaMax(ch);
  const pct = wm > 0 ? Math.max(0, Math.min(100, ch.res.hp.current / wm * 100)) : 0;
  const note = ui.note.get(ch.id || ch.name || '') || '';
  const b = Number.isFinite(ch.res.armor.bonus) ? ch.res.armor.bonus : 0;
  const armorExtra = ` <label class="rbonus" title="Extra armor on top of what is worn: natural armor, a spell, an NPC's hide">extra
    <input type="number" inputmode="numeric" data-res="res.armor.bonus" value="${b}" aria-label="Extra armor on top of gear"></label>`;
  const recover = canRecoverMana(ch)
    ? ` <button type="button" class="tbbtn recoverbtn" data-act="recover"
        title="Roll ${esc(checkLabel(castingCheck(ch)))} and recover that much Mana, up to the maximum${ch.res.mana.current >= mm ? ' (already full)' : ''}">&#10227; Recover</button>`
    : '';
  const src = sourceText(ch);
  return `
  <div class="sblock c20-play-health">
    <div class="sblockhead"><h4>Health</h4>${cog('health', 'Wound bonus, movement, Mana, the resource name and your own resources', ui.health)}</div>
    ${ui.health ? drawerHtml(ch) : ''}
    <div class="sresgrid">
      ${resTile('Wounds', 'res.hp.current', ch.res.hp.current, wm)}
      ${resTile('Armor', 'res.armor.current', ch.res.armor.current, ch.res.armor.max, { extra: armorExtra })}
      ${hasMana(ch, mm) ? resTile('Mana', 'res.mana.current', ch.res.mana.current, mm, { extra: recover }) : ''}
      ${resTile(esc(ch.res.classRes.label || 'Class'), 'res.classRes.current', ch.res.classRes.current, ch.res.classRes.max, { maxPath: 'res.classRes.baseMax' })}
    </div>
    ${customTiles(ch)}
    <div class="woundbar"><i style="width:${pct}%"></i></div>
    <div class="sdamagerow">
      <label for="sDmg">Take damage</label>
      <input type="number" inputmode="numeric" id="sDmg" data-dmg min="0" placeholder="0" aria-label="Damage">
      <button type="button" class="tbbtn" id="sDmgApply" data-act="dmg" title="Armor first, then Wounds">Apply</button>
      <input type="number" inputmode="numeric" id="sHeal" data-heal min="0" placeholder="0" aria-label="Healing">
      <button type="button" class="tbbtn" id="sHealApply" data-act="heal" title="Restore Wounds, up to the maximum">Heal</button>
    </div>
    ${note ? `<div class="sdamagehint">${esc(note)}</div>` : ''}
    <div class="derivedrow">
      <span title="Base 30 ft, +5 ft per 2 Agility${ch.moveMod ? `, ${ch.moveMod > 0 ? '+' : ''}${ch.moveMod} ft bonus` : ''}">Movement <b>${movement(ch)} ft</b></span>
      <span title="Base 30 ft, +5 ft per 2 Observation${ch.lowlightMod ? `, ${ch.lowlightMod > 0 ? '+' : ''}${ch.lowlightMod} ft bonus` : ''}">Low light <b>${lowLight(ch)} ft</b></span>
      <button type="button" class="cogbtn" data-modjump="moveMod" title="Add a bonus to Movement or Low light">&#9881;</button>
    </div>
    ${src ? `<div class="ssource">${esc(src)}</div>` : ''}
  </div>`;
}

function recoveryHtml(ch) {
  const r = recoveryOf(ch);
  const left = pressOnLeft(ch);
  const drawer = ui.rec ? `
    <div class="smods">
      <div class="smodgrid">
        <label>Uses a day <input type="number" inputmode="numeric" min="0" max="9" data-rec="poUses" value="${r.poUses}"></label>
        <label>Resource <input type="number" inputmode="numeric" min="0" data-rec="poResource" value="${r.poResource}"></label>
        <label>Mana <input type="number" inputmode="numeric" min="0" data-rec="poMana" value="${r.poMana}"></label>
        <label>Repair <input type="text" data-rec="poArmor" value="${esc(r.poArmor)}" placeholder="d6"></label>
        <label>Healing <input type="text" data-rec="poHeal" value="${esc(r.poHeal)}" placeholder="d6"></label>
        <label title="Class resource regained on a Long Rest: a number, or empty for all of it">Long Rest resource <input type="text" data-rec="lrResource" value="${esc(r.lrResource || '')}" maxlength="8" placeholder="full"></label>
      </div>
      <div class="hint">Repair adds Crafting, healing adds Survival. Leave a field
        empty to skip that part. Press On also clears every condition lasting a
        minute or less; a long rest clears anything lasting a day or less.</div>
      <label class="recdesclbl">Press On description
        <textarea data-rec="poDesc" rows="3" placeholder="${esc(PO_TEXT)}">${esc(r.poDesc || '')}</textarea></label>
      <label class="recdesclbl">Long Rest description
        <textarea data-rec="lrDesc" rows="3" placeholder="${esc(LR_TEXT)}">${esc(r.lrDesc || '')}</textarea></label>
    </div>` : '';
  return `
  <div class="sblock c20-play-recovery">
    <div class="sblockhead"><h4>Recovery</h4>${cog('rec', 'What Press On gives this character, and the two descriptions', ui.rec)}</div>
    ${drawer}
    <div class="recrow">
      <span class="reclbl">Press On</span>
      <span class="recpips">${Array.from({ length: r.poUses }, (_, i) => `<i class="recpip${i < left ? ' on' : ''}"></i>`).join('')}</span>
      <span class="recleft">${left}/${r.poUses}</span>
      <button type="button" class="tbbtn tb-init" data-rec-act="press" title="${esc(r.poDesc || PO_TEXT)}"${left ? '' : ' disabled'}>Use</button>
    </div>
    ${r.poDesc ? `<div class="hint recdesc">${esc(r.poDesc)}</div>` : ''}
    <div class="recrow">
      <span class="reclbl">Long Rest</span>
      <span class="recnote">${r.longRestUsed ? 'Taken today' : '10 hours, somewhere safe'}</span>
      <button type="button" class="tbbtn tb-style" data-rec-act="rest" title="${esc(r.lrDesc || LR_TEXT)}"${r.longRestUsed ? ' disabled' : ''}>Rest</button>
    </div>
    ${r.lrDesc ? `<div class="hint recdesc">${esc(r.lrDesc)}</div>` : ''}
    <div class="recrow">
      <button type="button" class="tbbtn" data-rec-act="reset">Reset the day</button>
    </div>
  </div>`;
}

/* Stance (B11): a chip per stance, on when held, each with its pin; a box to
   take one by name (a class stance such as Shimmer Stance); the cap in a cog. */
function stanceBlock(host, ch) {
  const opts = stanceOptions(actionRows(host.data('actions'), host.data('glossary') || []).rows, ch);
  const held = new Set(stanceNames(ch));
  const cap = stanceCap(ch);
  const over = held.size > cap;
  const chips = opts.map(o => `
      <span class="sstance"><button type="button" class="scond${held.has(o.name) ? ' on' : ''}" data-stance="${esc(o.name)}"
        aria-pressed="${held.has(o.name)}" title="${esc(o.desc || o.name)}">${esc(o.name)}</button>${qpin(ch, makePin('stance', o.name, o.name))}</span>`).join('');
  const drawer = ui.stance ? `
    <div class="smods">
      <div class="smodgrid">
        <label>Stances at once <input type="number" inputmode="numeric" min="1" max="${STANCE_CAP_MAX}" data-stance-cap value="${cap}"></label>
      </div>
      <div class="hint">One by default. Taking one more than this is allowed and said in the chat.</div>
    </div>` : '';
  return `
  <div class="sblock c20-play-stances">
    <div class="sblockhead"><h4>Stance</h4><span class="stancecount${over ? ' over' : ''}" title="Held, and how many may be held at once">${held.size}/${cap}</span>${cog('stance', 'How many stances this character may hold at once', ui.stance)}</div>
    ${drawer}
    <div class="scondchips">${chips}
    </div>
    <div class="stanceby">
      <input type="text" data-stance-new placeholder="Another stance, by name" aria-label="Another stance, by name">
      <button type="button" class="tbbtn" data-act="stance-take">Take</button>
    </div>
    <div class="hint">A Half-Action. It lasts until the start of your next turn.</div>
  </div>`;
}

/* The chips, and under them what each condition on the character does and
   for how long, which a phone cannot show as a hover. */
/* Loyalty at the table (S16): Rally and Got Your Back on a party member. Both
   are Half-Actions said in the chat; only this sheet's number changes. */
function loyaltyBlock(host, ch) {
  const rows = partyRows(ch, host.room?.() || null);
  if (!rows.length) return '';
  return `<div class="sblock"><h4>Loyalty</h4>${rows.map((r, i) => `
    <div class="loyrow">
      <span class="npcname">${esc(r.name)} <b>${r.loyalty}</b></span>
      <button type="button" class="tbbtn" data-rally="${i}"${r.loyalty < 1 && !r.freeRally ? ' disabled' : ''}
        title="Spend 1: they gain an extra Off-Action this round">Rally${r.freeRally ? ' (free)' : ''}</button>
      <select data-back-n="${i}" aria-label="Loyalty to spend on ${esc(r.name)}"${r.loyalty < 1 ? ' disabled' : ''}>
        ${Array.from({ length: Math.max(1, r.loyalty) }, (_, n) => `<option value="${n + 1}">+${n + 1}</option>`).join('')}
      </select>
      <button type="button" class="tbbtn" data-back="${i}"${r.loyalty < 1 ? ' disabled' : ''}
        title="They add what you spend to their next check">Got Your Back</button>
      <button type="button" class="tbbtn" data-scene="${i}" aria-expanded="${ui.scene?.i === i}"
        title="A loyalty scene, during a long rest">Scene</button>
    </div>${ui.scene?.i === i ? scenePicker(host) : ''}`).join('')}</div>`;
}

/** The scene picked in the open picker, with the first listed of anything unset. */
function pickedScene(data, s) {
  const tier = data?.tiers?.find(t => t.id === s?.tier) || data?.tiers?.[0];
  const scene = tier?.scenes?.find(x => x.name === s?.name) || tier?.scenes?.[0];
  const listed = (scene?.checks || []).map(c => checkKey(c?.check || c)).find(Boolean);
  return { tier, scene, check: s?.check || listed || ALL_CHECKS[0].key };
}

/* Tier, scene, then the check, which the other player picks. */
function scenePicker(host) {
  const data = host.data('loyalty-scenes');
  if (!data) return '<div class="hint">Loading the scenes.</div>';
  const { tier, scene, check } = pickedScene(data, ui.scene);
  const opt = (value, label, on) => `<option value="${esc(value)}"${on ? ' selected' : ''}>${esc(label)}</option>`;
  return `<div class="loyrow">
      <select data-scene-f="tier" aria-label="Kind of scene">${data.tiers.map(t => opt(t.id, t.name, t === tier)).join('')}</select>
      <select data-scene-f="name" aria-label="Scene">${tier.scenes.map(x => opt(x.name, x.name, x === scene)).join('')}</select>
      <select data-scene-f="check" aria-label="Check">${ALL_CHECKS.map(c => opt(c.key, checkLabel(c.key), c.key === check)).join('')}</select>
      <button type="button" class="tbbtn" data-scene-roll>Roll</button>
    </div>
    <div class="hint">${esc(scene.text)} Checks: ${esc(checksText(scene.checks))}. The other player picks.</div>`;
}

function conditionsBlock(host, ch) {
  const list = host.data('conditions');
  if (!Array.isArray(list) || !list.length) {
    return `<div class="sblock c20-play-conds"><h4>Conditions</h4><div class="sempty">${list === null && !conditionsFailed ? 'Loading conditions…' : 'Conditions data could not be loaded.'}</div></div>`;
  }
  const on = new Set(ch.conditions || []);
  const groups = [...conditionGroups(list)].map(([cat, items]) => `
    <div class="scondgroup"><h5>${esc(cat)}</h5><div class="scondchips">${items.map(c => `
      <button type="button" class="scond${on.has(c.name) ? ' on' : ''}${MAJOR.has(c.name) ? ' major' : ''}" data-cond="${esc(c.name)}"
        aria-pressed="${on.has(c.name)}" title="${esc([c.effect, c.duration].filter(Boolean).join('\n'))}">${esc(c.name)}</button>`).join('')}
    </div></div>`).join('');
  /* Each condition held: what it does, and how long (the Companion's rounds,
     S1). "Ends" takes it off when the rounds run out rather than only saying
     so. Round passed is for an app that does not count rounds itself: the
     table's turn order does (host.countsRounds). */
  const held = (ch.conditions || []).map(name => {
    const c = list.find(x => x.name === name) || {};
    const n = roundsLeft(ch, name);
    const ends = !!ch.condClears?.[name];
    return `<li class="condrow">
      <div><b>${esc(name)}</b>${c.effect ? `: ${esc(c.effect)}` : ''}</div>
      <div class="conddur">
        <button type="button" class="tcstep" data-cond-dur="${esc(name)}" data-adj="-1" aria-label="One round fewer"${n ? '' : ' disabled'}>−</button>
        <span class="condleft">${n ? `${n} round${n === 1 ? '' : 's'}` : 'No limit'}</span>
        <button type="button" class="tcstep" data-cond-dur="${esc(name)}" data-adj="1" aria-label="One round more">+</button>
        <label class="condends" title="Take it off when the rounds run out, rather than only saying so">
          <input type="checkbox" data-cond-ends="${esc(name)}"${ends ? ' checked' : ''}${n ? '' : ' disabled'}> Ends</label>
      </div>
    </li>`;
  }).join('');
  const anyRounds = (ch.conditions || []).some(n => roundsLeft(ch, n));
  const tick = anyRounds && !host.countsRounds?.()
    ? '<button type="button" class="tbbtn" data-act="round">Round passed</button>' : '';
  return `
  <div class="sblock c20-play-conds">
    <div class="sblockhead"><h4>Conditions</h4>${tick}${on.size ? '<button type="button" class="tbbtn" data-act="clear-conds">Clear</button>' : ''}</div>
    ${groups}
    ${held ? `<ul class="condheld">${held}</ul>` : ''}
  </div>`;
}

/* The Recover Mana roll through the host's tray. */
export function askRecoverMana(host, ch) {
  const r = recoverRollOf(ch, () => host.changed(ch, 'res.mana'));
  host.roll(r.spec, r.opts);
}

let conditionsFailed = false;

function render(host, el) {
  const ch = host.getChar();
  let live = true;
  if (el.classList) {
    el.classList.add('c20-play');
    if (host.layout === 'touch') el.classList.add('c20-play--touch');
  }

  const draw = () => {
    el.innerHTML = checksHtml(ch) + healthHtml(ch) + recoveryHtml(ch) + stanceBlock(host, ch) + loyaltyBlock(host, ch) + conditionsBlock(host, ch);
  };
  const changed = what => host.changed(ch, what);
  const noteKey = ch.id || ch.name || '';

  if (host.data('conditions') === null && !conditionsFailed) {
    Promise.resolve(host.load('conditions')).then(() => { if (live) draw(); }, () => { conditionsFailed = true; if (live) draw(); });
  }

  const durationOf = () => durationIn(host.data('conditions'));
  const recovered = (title, out) => {
    host.say(recoveryEntry(ch, title, out.gains));
    host.toast(`${title}: ${out.gains.length ? out.gains.join(', ') : 'nothing to recover'}`);
    changed('recovery');
  };

  const onClick = e => {
    const t = e.target.closest('button');
    if (!t || !el.contains(t) || t.disabled) return;
    if (t.dataset.roll) { const r = checkRollOf(ch, t.dataset.roll); return host.roll(r.spec, r.opts); }
    if (t.dataset.cog) { ui[t.dataset.cog] = !ui[t.dataset.cog]; return draw(); }
    if (t.dataset.modjump) {
      ui.health = true;
      draw();
      return el.querySelector(`[data-mod-f="${t.dataset.modjump}"]`)?.focus();
    }
    if (t.dataset.step) {
      const path = t.dataset.step;
      setPath(ch, path, Math.max(0, (+getPath(ch, path) || 0) + +t.dataset.delta));
      return changed(path);
    }
    if (t.dataset.cond) { toggleCondition(ch, t.dataset.cond); return changed('conditions'); }
    if (t.dataset.stance) { useStance(host, ch, t.dataset.stance); return; }
    if (t.dataset.scene) {
      const i = +t.dataset.scene;
      ui.scene = ui.scene?.i === i ? null : { i };
      draw();
      if (ui.scene && host.data('loyalty-scenes') === null) {
        Promise.resolve(host.load('loyalty-scenes')).then(() => { if (live) draw(); }, () => host.toast('The scenes did not load'));
      }
      return;
    }
    if (t.hasAttribute('data-scene-roll')) return rollSceneOf();
    if (t.dataset.rally || t.dataset.back) {
      const i = +(t.dataset.rally ?? t.dataset.back);
      const row = partyRows(ch, host.room?.() || null)[i];
      if (!row) return;
      const who = ch.name || 'Someone';
      const entry = partyMember(ch, row);
      let text = '';
      if (t.dataset.rally) {
        const cost = rallyLoyalty(entry);
        if (cost !== null) text = rallyLine(who, entry.name, cost, entry.loyalty);
      } else {
        const n = +el.querySelector(`[data-back-n="${i}"]`)?.value || 1;
        if (spendLoyalty(entry, n)) text = backLine(who, entry.name, n, entry.loyalty);
      }
      if (!text) return;
      host.say({ type: 'sys', text, shared: true });
      return changed('party');
    }
    if (t.dataset.condDur) {
      const name = t.dataset.condDur;
      setDuration(ch, name, roundsLeft(ch, name) + +t.dataset.adj, !!ch.condClears?.[name]);
      return changed('conditions');
    }
    if (t.hasAttribute('data-cres-step')) {
      stepCustomResource(ch, t.closest('[data-cres]').dataset.cres, +t.dataset.cresStep);
      return changed('res.custom');
    }
    if (t.hasAttribute('data-cres-del')) {
      removeCustomResource(ch, t.closest('[data-cres-row]').dataset.cresRow);
      return changed('res.custom');
    }
    if (t.hasAttribute('data-cres-add')) return addResource();
    switch (t.dataset.act || t.dataset.recAct) {
      case 'recover': return askRecoverMana(host, ch);
      case 'dmg': {
        const r = applyDamage(ch, el.querySelector('[data-dmg]')?.value);
        if (!r) return;
        ui.note.set(noteKey, damageNote(r));
        return changed('res.hp');
      }
      case 'heal': {
        const r = heal(ch, el.querySelector('[data-heal]')?.value);
        if (!r) return;
        ui.note.set(noteKey, damageNote(r));
        return changed('res.hp');
      }
      case 'round': {
        for (const o of tickDurations([ch], 1)) host.say({ type: 'sys', text: expiryLine(o, ch.name || 'you') });
        return changed('conditions');
      }
      case 'stance-take': return takeTyped();
      case 'clear-conds':
        for (const name of [...(ch.conditions || [])]) toggleCondition(ch, name);
        return changed('conditions');
      case 'press': {
        const out = pressOn(ch, { durationOf: durationOf() });
        if (!out) return host.toast('No Press On left today');
        return recovered('Press On', out);
      }
      case 'rest': {
        const out = longRest(ch, { durationOf: durationOf() });
        if (!out) return host.toast('A long rest has already been taken today');
        return recovered('Long Rest', out);
      }
      case 'reset':
        resetDay(ch);
        host.toast('A new day: Press On and the long rest are back');
        return changed('recovery');
      default:
    }
  };

  /* The scene's roll. A group event takes in the whole party; the others, the
     one on this row. */
  const rollSceneOf = () => {
    const rows = partyRows(ch, host.room?.() || null);
    const row = rows[ui.scene?.i];
    const data = host.data('loyalty-scenes');
    if (!row || !data) return;
    const { tier, scene, check } = pickedScene(data, ui.scene);
    const who = ch.name || 'Someone';
    const names = [who, ...(tier.id === 'group' ? rows : [row]).map(r => r.name)];
    const r = checkRollOf(ch, check);
    r.spec.label = `${scene.name}: ${checkLabel(check)}`;
    r.opts.rolled = msg => host.say(sceneEntry({
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      tier: tier.id, scene: scene.name, clearing: scene.name === 'Clearing the Air',
      total: msg?.total || 0, names,
    }));
    ui.scene = null;
    draw();
    host.roll(r.spec, r.opts);
  };

  /* A stance typed in by name: taken, never toggled off by a second Take. */
  const takeTyped = () => {
    const box = el.querySelector('[data-stance-new]');
    if (!String(box?.value || '').trim()) { box?.focus(); return host.toast('Name the stance first'); }
    useStance(host, ch, box.value, { take: true });
  };

  /* No name, nothing to add: said rather than a button that seems to do nothing. */
  const addResource = () => {
    const label = el.querySelector('[data-cres-new-label]');
    const max = el.querySelector('[data-cres-new-max]');
    if (!String(label?.value || '').trim()) { label?.focus(); return host.toast('Give the resource a name first'); }
    addCustomResource(ch, label.value, max?.value);
    changed('res.custom');
  };

  const onChange = e => {
    const t = e.target;
    if (t.dataset.sceneF && ui.scene) {
      const f = t.dataset.sceneF;
      ui.scene[f] = t.value;
      if (f === 'tier') delete ui.scene.name;
      if (f !== 'check') delete ui.scene.check;
      return draw();
    }
    if (t.dataset.mod) { ch.checks[t.dataset.mod].mod = +t.value || 0; return changed('checks'); }
    if (t.dataset.bonus) { ch.checks[t.dataset.bonus].bonus = +t.value || 0; return changed('checks'); }
    const path = t.dataset.res || t.dataset.modF;
    if (path) {
      if (setPath(ch, path, fieldValue(path, t.value, t.type === 'number' ? 'number' : 'text'))) changed(path);
      return;
    }
    if (t.dataset.rec) {
      const r = recoveryOf(ch);
      r[t.dataset.rec] = t.type === 'number' ? Math.max(0, +t.value || 0) : t.value.trim();
      return changed('recovery');
    }
    if (t.hasAttribute('data-stance-cap')) { setStanceCap(ch, t.value); return changed('stances'); }
    if (t.dataset.condEnds) {
      const name = t.dataset.condEnds;
      setDuration(ch, name, roundsLeft(ch, name), t.checked);
      return changed('conditions');
    }
    if (t.hasAttribute('data-cres-set')) { setCustomResource(ch, t.closest('[data-cres]').dataset.cres, t.value); return changed('res.custom'); }
    const row = t.closest('[data-cres-row]');
    if (row && t.hasAttribute('data-cres-label')) { editCustomResource(ch, row.dataset.cresRow, { label: t.value }); return changed('res.custom'); }
    if (row && t.hasAttribute('data-cres-max')) { editCustomResource(ch, row.dataset.cresRow, { max: t.value }); return changed('res.custom'); }
    if (row && t.hasAttribute('data-cres-po')) { editCustomResource(ch, row.dataset.cresRow, { po: t.value }); return changed('res.custom'); }
    if (row && t.hasAttribute('data-cres-lr')) { editCustomResource(ch, row.dataset.cresRow, { lr: t.value }); return changed('res.custom'); }
  };

  const onKey = e => {
    if (e.key !== 'Enter') return;
    if (e.target.matches('[data-cres-new-label], [data-cres-new-max]')) { e.preventDefault(); addResource(); }
    if (e.target.matches('[data-stance-new]')) { e.preventDefault(); takeTyped(); }
    if (e.target.matches('[data-dmg]')) { e.preventDefault(); el.querySelector('[data-act="dmg"]')?.click(); }
    if (e.target.matches('[data-heal]')) { e.preventDefault(); el.querySelector('[data-act="heal"]')?.click(); }
  };

  draw();
  el.addEventListener('click', onClick);
  el.addEventListener('change', onChange);
  el.addEventListener('keydown', onKey);
  return () => {
    live = false;
    el.removeEventListener('click', onClick);
    el.removeEventListener('change', onChange);
    el.removeEventListener('keydown', onKey);
  };
}

registerSection('play', { render });
