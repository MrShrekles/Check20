/* Inventory, the shared sheet section (one-sheet S5).

   What the character carries and what it does to them: two blocks, Equipped
   and Pack, with Hands, quantities, favourites, an editor per item, Give, and
   a catalogue to add from. The rules are scripts/check20/inventory.js (slots,
   hands, stacking, gifts) and character.js (armor, bulk, check totals); this
   draws them and turns taps into edits.

   Written once and mounted by both apps through the host
   (scripts/check20/sheet/host.js): the table's rail by gaslight/scripts/gear.js
   with gaslight/scripts/sheethost.js, the Companion's Inventory panel by
   mountSheetSection('inventory', ...) in scripts/active-sheet.js. Every reach
   outside the section goes through the host: rolling, chat, toasts, data,
   the fight flag, the room and giving.

   It started as the table's gear.js, with what the Companion had and the
   table lacked ported in: attack bonus, crit, properties, notes and flavour
   on the editor, notes on the row, the attack bonus on the attack, a roll for
   items that are not weapons. Notes: gaslight/docs/notes/one-sheet-s5.md.

   The pure parts (row tags, which buttons a row has, the attack's roll,
   catalogue search, field edits) are exported so Node can test them. */

import { registerSection } from '../mount.js';
import { qpin } from '../pinbtn.js';
import { itemPin } from '../../pins.js';
import { redrawKeepingFocus } from '../redraw.js';
import { esc } from '../html.js';
import { originTag } from '../origins.js';
import { rowAct, rowActs, rowTags } from '../rowcard.js';
import { bindDragReorder, TABLE_DRAG } from '../reorder.js';
import { damageFormulas } from '../formulas.js';
import {
  gearKind, slotOf, isEquippable, noSlotOf, qtyOf, equip, unequip, equippedGroups, equippedWeapons, packOf,
  addToPack, bumpQty, setHands, handsAvailable, fromLabel, historyLines,
} from '../../inventory.js';
import { bulkStatus, isArmor, checkTotal } from '../../character.js';
import { armorFeature, featureLine, hasFeatureButton, useArmorFeature } from '../../armorfeatures.js';
import { checkKey, checkLabel, ALL_CHECKS } from '../../rules.js';
import { disadvantageFrom } from '../../tray.js';
import { wealthOf } from './bio.js';

/* ---- the model: pure ---- */

/** The readout at the top (S6b B5): armor, wounds and wealth, as numbers. */
export function invVitals(ch) {
  const r = ch?.res || {};
  const n = v => Math.max(0, Math.round(+v || 0));
  return {
    armor: { cur: n(r.armor?.current), max: n(r.armor?.max) },
    wounds: { cur: n(r.hp?.current), max: n(r.hp?.max) },
    wealth: wealthOf(ch?.wealth ?? ch?.gold),
  };
}

const andList = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/**
 * One chat line for a burst of equipment changes (S6b B6). `events` are
 * { name, on, weapon } in the order they happened; something put on and taken
 * off again inside the burst cancels out. A weapon change in a fight is an
 * Off-Action, and the line says so. Null when nothing is left to say.
 */
export function equipLine(who, events, fight = false) {
  const net = new Map();
  for (const ev of events || []) {
    if (!ev?.name) continue;
    const was = net.get(ev.name) || { n: 0, weapon: false };
    net.set(ev.name, { n: was.n + (ev.on ? 1 : -1), weapon: was.weapon || !!ev.weapon });
  }
  const label = (name, n) => (Math.abs(n) > 1 ? `${name} x${Math.abs(n)}` : name);
  const on = [...net].filter(([, v]) => v.n > 0);
  const off = [...net].filter(([, v]) => v.n < 0);
  if (!on.length && !off.length) return null;
  const parts = [];
  if (on.length) parts.push(`equips ${andList(on.map(([k, v]) => label(k, v.n)))}`);
  if (off.length) parts.push(`puts away ${andList(off.map(([k, v]) => label(k, v.n)))}`);
  const weapon = [...on, ...off].some(([, v]) => v.weapon);
  return `${who || 'Someone'} ${parts.join(' and ')}${fight && weapon ? ' (Off-Action)' : ''}`;
}

/** How long a burst of equipment changes waits before its one chat line. */
export const EQUIP_LINE_MS = 3000;

/** The data files the section reads. */
export const INVENTORY_DATA = ['weapons', 'armor', 'items', 'damage'];

export const SOURCES = [['weapons', 'Weapons'], ['armor', 'Armor'], ['items', 'Items']];

/* The categories the catalogue uses, plus the Companion's own three
   ('weapon', 'armor', 'gear'). Typed free-hand these drift, and the damage
   table lookup matches by name, so a list it is. */
export const GEAR_CATEGORIES = [
  ['Weapon', ['melee', 'ranged', 'firearm', 'magic', 'weapon']],
  ['Armor', ['armor', 'shield']],
  ['Kit', ['Tools & Equipment', 'Potions & Salves', 'Food & Drink', 'Fashion',
    'Musical Instruments', 'Communication', 'Miscellaneous', 'Custom', 'gear']],
];

/** Read as numbers by everything that sums or rolls them. */
export const NUMERIC_GEAR = new Set(['armor', 'bulk', 'carry', 'heftyCarry', 'moveMod', 'lowlightMod', 'attackBonus', 'critRange']);

export const signed = n => (+n > 0 ? '+' : '') + (+n);

/** A new item's id. Unique enough within one character. */
export const newItemId = () => 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** Which key an item's description lives under: the table writes
    `description`, the Companion `flavor`. Whichever it already has. */
export const descKey = it => (it && it.description === undefined && it.flavor !== undefined ? 'flavor' : 'description');
export const descOf = it => String(it?.description || it?.flavor || '');

/** The Companion writes a weapon's numbers into `notes` as "1d6 · Slashing ·
    Melee". Those are on the row already; anything else in notes is shown. */
export function notesShown(it) {
  const n = String(it?.notes || '').trim();
  if (!n) return '';
  const summary = [it.damage, it.damageType, it.range].filter(Boolean).join(' · ');
  return n === summary ? '' : n;
}

/** The short facts on a row's meta line. */
export function rowTagList(it) {
  return [
    isArmor(it) && (+it.armor || +it.armorRating) ? `${+it.armor || +it.armorRating} Armor` : null,
    it.damage ? `${it.damage} ${it.damageType || ''}`.trim() : null,
    +it.attackBonus ? `attack ${signed(it.attackBonus)}` : null,
    +it.critRange && +it.critRange !== 20 ? `crit ${+it.critRange}+` : null,
    it.range || null,
    it.bulk ? `bulk ${it.bulk}` : null,
    +it.carry ? `+${+it.carry} Bulk limit` : null,
    +it.moveMod ? `move ${signed(it.moveMod)} ft` : null,
    +it.lowlightMod ? `Low Light ${signed(it.lowlightMod)} ft` : null,
    it.checkBonus || null,
    it.checkPenalty || null,
  ].filter(Boolean);
}

/** The numbers and the words on ONE line: tags, then description, then notes. */
export const rowMeta = it => [rowTagList(it).join('; '), featureLine(armorFeature(it)), descOf(it), notesShown(it)].filter(Boolean).join(' - ');

/** An item in hand that can attack: a weapon, equipped, naming a check. */
export const isWielded = it => it?.equipped === true && slotOf(it) === 'weapon' && !!String(it.check || '').trim();

/** Which buttons a row carries. */
export function rowActions(it, section = 'pack') {
  // Any weapon in hand attacks, a check listed or not: the tray asks for one
  // when it names none (S6b A5).
  const wielded = it?.equipped === true && slotOf(it) === 'weapon';
  return {
    attack: wielded,
    // The Companion's roll for anything that is not a weapon: a lantern, a
    // potion, a rope. Hidden by the item's own hideRoll, as on the phone.
    roll: slotOf(it) !== 'weapon' && !it.hideRoll,
    send: true,
    edit: true,
    equip: isEquippable(it),
    give: true,
    qty: section === 'pack',
  };
}

/** A key that finds a row's item again: its id, or its place and name. */
export const rowKey = (it, i) => (it?.id ? 'id:' + it.id : `n:${i}:${it?.name || ''}`);
export const itemByKey = (ch, key) => (ch?.equipment || []).find((it, i) => rowKey(it, i) === key) || null;

/** Weapons in hand with a check to roll, favourites first. */
export const weaponsOf = ch => equippedWeapons(ch).filter(i => String(i.check || '').trim());

/** The token card's attacks: the starred ones if any, otherwise the first few. */
export function cardActions(ch, max = 3) {
  const all = weaponsOf(ch);
  const pinned = all.filter(i => i.fav);
  return (pinned.length ? pinned : all).slice(0, max);
}

/**
 * The roll a weapon attack makes: { spec, opts } for host.roll, or { error }.
 *
 * The weapon's own check list is offered, with where it came from, and any
 * other check can be chosen over it. The attack bonus (the Companion's) rides
 * on whichever check is rolled. The damage rides along; the roll card offers
 * the damage table for its type, as both apps' cards do.
 */
export function attackRoll(ch, it) {
  const listed = String(it.check || '').split(',').map(x => x.trim()).filter(Boolean);
  const keys = listed.map(checkKey).filter(Boolean);
  /* No readable check (none written, or "Spellcasting" until S9): the tray
     opens on Agility, suggests nothing and says why (S6b A5). */
  const key = keys[0] || 'agi';
  const atk = +it.attackBonus || 0;
  const modFor = k => checkTotal(ch, k) + atk;
  const disFor = k => disadvantageFrom(ch?.conditions, k);
  const dis = disFor(key);
  const note = it.flavor || notesShown(it) || '';
  const tags = [it.range, it.properties && it.properties !== '-' ? it.properties : null].filter(Boolean);
  const spec = {
    charName: ch.name || 'Unnamed',
    labelBase: it.name,
    label: `${it.name} (${checkLabel(key)})`,
    mod: modFor(key),
    rollType: dis ? 'dis' : 'flat', conditions: ch.conditions, attack: true,
    damage: { formula: it.damage ? String(it.damage) : '', type: it.damageType || '' },
    note,
  };
  if (tags.length) spec.tags = tags;
  return {
    spec,
    opts: {
      desc: note,
      forcedBy: dis,
      checks: {
        key,
        suggested: keys,
        whyShort: keys.length ? `${it.name} lists` : 'No check listed',
        why: !keys.length
          ? `${it.name} names no check${listed.length ? ` this sheet can roll (${listed.join(', ')})` : ''}. Pick the one the Narrator calls for.`
          : keys.length > 1
          ? `${it.name} can be used with ${listed.join(', ')}. Any other check is the Narrator's call.`
          : `${it.name} lists ${listed[0]}. Any other check is the Narrator's call.`,
      },
      modFor,
      disFor,
      // B12: the written range, for a host that can pick a target (the table).
      range: it.range ? String(it.range) : '',
    },
  };
}

/** The roll for an item that is not a weapon (the Companion's): no check of
    its own, any check chosen, damage if its text names dice. */
export function itemRoll(ch, it) {
  const desc = descOf(it) || notesShown(it);
  const formula = damageFormulas(it.damage, desc)[0] || '';
  const spec = {
    charName: ch.name || 'Unnamed',
    labelBase: it.name, label: it.name,
    conditions: ch.conditions,
    note: desc,
    tags: [it.category].filter(Boolean),
  };
  if (formula) { spec.attack = true; spec.damage = { formula, type: it.damageType || '' }; }
  return {
    spec,
    opts: {
      desc,
      damageOnly: !!formula,
      checks: { key: null, suggested: [], whyShort: 'Check', why: `${it.name} names no check. Roll the one the Narrator asks for.` },
      modFor: k => checkTotal(ch, k),
      disFor: k => disadvantageFrom(ch?.conditions, k),
    },
  };
}

/** What reading an item out to the table posts. */
export function sendEntry(ch, it) {
  const bits = [
    isArmor(it) && (+it.armor || +it.armorRating) ? `${+it.armor || +it.armorRating} armor` : null,
    it.damage ? `${it.damage} ${it.damageType || ''}`.trim() : null,
    it.range || null,
    it.check ? String(it.check).split(',').map(s => s.trim()).filter(Boolean)
      .map(s => checkLabel(checkKey(s) || s)).join(', ') : null,
    it.properties && it.properties !== '-' ? it.properties : null,
    it.bulk ? `bulk ${it.bulk}` : null,
    +it.carry ? `+${+it.carry} Bulk limit` : null,
    it.checkBonus || null,
    it.checkPenalty || null,
  ].filter(Boolean);
  const text = [featureLine(armorFeature(it)), descOf(it), notesShown(it)].filter(Boolean).join('\n\n');
  return {
    type: 'note',
    charName: ch.name || 'Unnamed',
    label: it.name,
    tags: [it.category, ...bits].filter(Boolean),
    text,
    rolls: damageFormulas(it.damage, text),
  };
}

/** Catalogue search by name, category or property. NPC gear (npc: true in the
    data) stays out unless the search says npc. */
export function browseHits(list, q, max = 60) {
  const s = String(q || '').trim().toLowerCase();
  const all = (Array.isArray(list) ? list : []).filter(x => (!x.npc || s.includes('npc')) && (!s
    || (x.name || '').toLowerCase().includes(s)
    || (x.category || '').toLowerCase().includes(s)
    || (x.properties || '').toLowerCase().includes(s)));
  return { hits: all.slice(0, max), more: Math.max(0, all.length - max) };
}

/** The line under a catalogue entry. */
export const browseSub = x => [
  x.category, x.armor ? `${x.armor} armor` : null,
  x.damage ? `${x.damage} ${x.damageType || ''}`.trim() : null,
  x.bulk ? `bulk ${x.bulk}` : null, x.carry ? `+${x.carry} Bulk limit` : null, x.checkBonus || null, x.checkPenalty || null,
].filter(Boolean).join(' · ');

/**
 * One field from the editor into the item. Numbers stay numbers; an empty
 * field means the item has none; a name is never emptied (the Companion
 * drops a nameless item on load).
 */
export function applyField(it, key, raw) {
  const v = String(raw ?? '').trim();
  if (key === 'name') { if (v) it.name = v; return; }
  if (key === 'description') key = descKey(it);
  if (NUMERIC_GEAR.has(key)) {
    if (v === '') delete it[key]; else it[key] = +v || 0;
  } else if (v === '') {
    delete it[key];
  } else {
    it[key] = v;
  }
}

/** Tick or clear the editor's "No slot" box: the item takes no hand and no
    equip slot. Cleared, the field is removed (not stored as false). */
export function applyFlag(it, key, on) {
  if (on) it[key] = true; else delete it[key];
}

/**
 * The actions an equipped shield gives, read from the glossary: the action
 * entries whose rule names a shield (today Block, an Off-Action). Nothing is
 * written here; no glossary or no such entry means none. A shield counts when
 * it is equipped and gives Armor.
 * @returns {{ term: string, category: string, definition: string }[]}
 */
export function shieldActions(it, glossary) {
  if (!it || it.equipped !== true || slotOf(it) !== 'shield') return [];
  if (!(+it.armor > 0 || +it.armorRating > 0)) return [];
  return (Array.isArray(glossary) ? glossary : [])
    .filter(g => g?.type === 'action' && /\bshield\b/i.test(String(g.definition || '')))
    .map(g => ({ term: g.term, category: g.category || '', definition: g.definition || '' }));
}

/** What using a shield action posts to the table: the rule, as written. */
export function shieldActionEntry(ch, it, act) {
  return {
    type: 'note',
    charName: ch.name || 'Unnamed',
    label: act.term,
    tags: [act.category, it.name].filter(Boolean),
    text: act.definition,
    rolls: [],
  };
}

/** How many to give: 1 to what is held, all of it by default. */
export const giveCount = (have, raw) => Math.min(have, Math.max(1, Math.floor(+raw) || have));

/**
 * A choice in the Give box, sent through the host. `choice` is the button's
 * { gt: 'party' | 'player' | 'off', uid, name } and the box's count. The
 * section asks how many and to whom itself, in both apps, then calls
 * host.give, which sends it and takes it off the sheet once it went.
 * Returns what was asked for, or null for Cancel.
 */
export function giveFromBox(host, it, { gt, uid = '', name = '', count } = {}) {
  if (gt !== 'party' && gt !== 'player') return null;
  const n = giveCount(qtyOf(it), count);
  const to = gt === 'party' ? { kind: 'party' } : { kind: 'player', uid, name };
  host.give(it, n, to);
  return { n, to };
}

/* ---- the screen ---- */

/* What is open: per page, not per character, and never saved. The table
   draws the section again on every change, so it lives here, not in the
   mount. */
const ui = {
  browsing: false, source: 'weapons', search: '', editing: null, giving: null, said: '',
  // S6b: the Custom window's item (not on the character until Add), the row
  // just added (highlighted briefly), and what the catalogue last added.
  custom: null, customFocus: false, flash: null, added: null,
  // The Hands cog under the Equipped heading: closed until pressed.
  hands: false,
  // The editor's Checks list stays open while boxes are ticked.
  checksOpen: false,
};

/* The ranges the weapon data uses, in order of reach (hand check 2026-11-28). */
const RANGES = ['Melee', 'Reach', 'Short', 'Medium', 'Long', 'Melee, Short'];

/** Checks as a dropdown of boxes: a weapon can name several. Values the
    item has that are not a check (Physical) are kept, ticked. */
function checksFor(value) {
  const cur = String(value ?? '').split(',').map(s => s.trim()).filter(Boolean);
  const has = name => cur.some(c => c.toLowerCase() === name.toLowerCase());
  const names = ALL_CHECKS.map(c => c.label);
  const extra = cur.filter(c => !names.some(n => n.toLowerCase() === c.toLowerCase()));
  return `
    <details class="gechecks"${ui.checksOpen ? ' open' : ''}>
      <summary data-gchecks><span>${esc(cur.join(', ') || 'none')}</span></summary>
      <div class="gechecklist">
        ${[...names, ...extra].map(n => `<label><input type="checkbox" data-gcheck value="${esc(n)}"${has(n) ? ' checked' : ''}>${esc(n)}</label>`).join('')}
      </div>
    </details>`;
}

/** A row added a moment ago is drawn highlighted (S6b B2). */
const FLASH_MS = 2500;
const flashing = key => !!ui.flash && ui.flash.key === key && Date.now() < ui.flash.until;

/* The equip line waiting to be posted (S6b B6), per page. */
const pendingLine = { host: null, who: '', events: [], timer: null };

/** Post the waiting equip line now (a timer does it after EQUIP_LINE_MS). */
export function flushEquipLine() {
  const p = pendingLine;
  if (p.timer) { clearTimeout(p.timer); p.timer = null; }
  const events = p.events.splice(0);
  if (!p.host || !events.length) return null;
  const text = equipLine(p.who, events, !!p.host.inFight?.());
  if (text) p.host.say({ type: 'sys', text });
  return text;
}

function queueEquipLine(host, who, events) {
  if (pendingLine.host && pendingLine.host !== host) flushEquipLine();
  pendingLine.host = host;
  pendingLine.who = who;
  pendingLine.events.push(...events);
  if (pendingLine.timer) clearTimeout(pendingLine.timer);
  pendingLine.timer = setTimeout(flushEquipLine, EQUIP_LINE_MS);
}

/** Closes the catalogue and clears its search (a new character, a new tab),
    as the table's resetGearBrowser always has. */
export function resetInventoryUi() {
  ui.browsing = false; ui.search = '';
}

// Exported so the table's token card wears the same slot pictures as the sheet.
export const KIND_ICON = {
  weapon: '<svg viewBox="0 0 24 24"><path d="M20 4v4L10 18"/><path d="M16 4h4"/><path d="M7 12.5 11.5 17"/><path d="M8.6 15.4 5 19"/></svg>',
  armour: '<svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 4.2-3.2 7.6-8 9-4.8-1.4-8-4.8-8-9V6z"/></svg>',
  kit: '<svg viewBox="0 0 24 24"><rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V5a3 3 0 016 0v2"/></svg>',
};

/** A select that keeps whatever the item already had. */
function selectFor(key, value, groups) {
  const flat = groups.flatMap(([, list]) => list);
  const cur = String(value ?? '');
  const extra = cur && !flat.some(v => v.toLowerCase() === cur.toLowerCase()) ? cur : null;
  return `
    <select data-gf="${key}">
      <option value=""${cur ? '' : ' selected'}>none</option>
      ${extra ? `<option value="${esc(extra)}" selected>${esc(extra)} (kept)</option>` : ''}
      ${groups.map(([label, list]) => `<optgroup label="${esc(label)}">
        ${list.map(v => `<option value="${esc(v)}"${v.toLowerCase() === cur.toLowerCase() ? ' selected' : ''}>${esc(v)}</option>`).join('')}
      </optgroup>`).join('')}
    </select>`;
}

function editorHtml(it, damageTypes, { draft = false } = {}) {
  const f = (key, label, hint = '', wide = false, value = it[key]) => `
    <label class="${wide ? 'wide' : ''}">${label}
      <input type="text" data-gf="${key}" value="${esc(value ?? '')}" ${hint ? `placeholder="${esc(hint)}"` : ''}>
    </label>`;
  const hist = draft ? [] : historyLines(it);
  return `
    <div class="geareditor">
      <div class="gefields">
        ${f('name', 'Name', '', true)}
        ${f('damage', 'Damage', '1d6')}
        <label>Type${selectFor('damageType', it.damageType, [['Damage types', damageTypes]])}</label>
        <label class="wide">Checks${checksFor(it.check)}</label>
        ${f('attackBonus', 'Attack bonus', '0')}
        ${f('critRange', 'Crit on', '20')}
        ${f('armor', 'Armor', '0', false, it.armor ?? it.armorRating)}
        ${f('bulk', 'Bulk', '1')}
        ${f('carry', 'Carry', '0')}
        ${f('bagType', 'Bag type', 'Back')}
        ${f('heftyCarry', 'Hefty +', '0')}
        <label>Range${selectFor('range', it.range, [['Range', RANGES]])}</label>
        ${f('properties', 'Properties', 'Light')}
        <label class="wide"><input type="checkbox" data-gflag="noSlot"${noSlotOf(it) ? ' checked' : ''}${it.noSlot !== true && noSlotOf(it) ? ' disabled' : ''}>
          No slot: worn or strapped on, takes no hand and no equip slot${it.noSlot !== true && noSlotOf(it) ? ' (set by "attached" in Properties)' : ''}</label>
        ${f('moveMod', 'Move ft', '0')}
        ${f('lowlightMod', 'Low Light ft', '0')}
        <label>Category${selectFor('category', it.category, GEAR_CATEGORIES)}</label>
        ${f('checkBonus', 'Check bonus', 'Survival +1', true)}
        ${f('checkPenalty', 'Check penalty', 'Stealth -1', true)}
        ${f('notes', 'Notes', '', true)}
        <label class="wide">Description
          <textarea data-gf="description" rows="2">${esc(descOf(it))}</textarea>
        </label>
      </div>
      ${hist.length ? `<div class="gehist"><b>History</b>
        <ul>${hist.map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>` : ''}
      <div class="gehint">Carry: a bag's addition to the Bulk limit. Only one bag of each Bag type counts. Hefty +: more Hefty items before Pinned.
        Bonuses count while carried, or while equipped for gear you equip.</div>
      ${draft ? '' : `<button class="tbbtn gedrop" data-act="drop"
        title="Take it off this character.">Remove this item</button>`}
    </div>`;
}

/* The Custom window (S6b B3): the editor's fields for a new item, added to
   the Pack only when Add is pressed. */
function customHtml(damageTypes) {
  if (!ui.custom) return '';
  return `
  <div class="invdialog-back" data-custom="back">
    <div class="invdialog" role="dialog" aria-modal="true" aria-label="Custom item" data-custom-form>
      <div class="pickerhead"><h4>Custom item</h4>
        <button type="button" class="tbbtn" data-custom="cancel">Cancel</button></div>
      ${editorHtml(ui.custom, damageTypes, { draft: true })}
      <div class="invdialog-acts">
        <button type="button" class="tbbtn invdialog-add" data-custom="add">Add to Pack</button>
      </div>
    </div>
  </div>`;
}

function giveHtml(host, it) {
  const room = host.room();
  if (!room) return `<div class="givebox"><p class="gehint">Join a room to give items to your party.</p></div>`;
  const have = qtyOf(it);
  return `
    <div class="givebox">
      ${have > 1 ? `<label>How many <input type="number" min="1" max="${have}" value="${have}" data-gq></label>` : ''}
      <button class="tbbtn" data-gt="party" title="Anyone can take it">Party Inventory</button>
      ${(room.peers || []).map(p => `<button class="tbbtn" data-gt="player" data-uid="${esc(p.uid)}"
        data-name="${esc(p.name)}" title="They are asked before it lands">${esc(p.name)}</button>`).join('')}
      <button class="tbbtn" data-gt="off" title="Never mind">Cancel</button>
    </div>
    <div class="gehint">The item leaves your sheet once it is sent.</div>`;
}

function rowHtml(host, ch, it, index, section, damageTypes) {
  const key = rowKey(it, index);
  const kind = gearKind(it);
  const qty = qtyOf(it);
  const a = rowActions(it, section);
  const from = fromLabel(it);
  return `
  <div class="gearrow kind-${kind}${flashing(key) ? ' is-new' : ''}" data-drag-idx="${index}" data-key="${esc(key)}">
    <div class="actcard">
      <div class="actbody">
        <div class="gearmain">
          <span class="draghandle" title="Drag to reorder">
            <svg viewBox="0 0 24 24"><path d="M8 7h.01M8 12h.01M8 17h.01M16 7h.01M16 12h.01M16 17h.01"/></svg>
          </span>
          <span class="gearicon" aria-hidden="true">${KIND_ICON[kind]}</span>
          <b>${esc(it.name)}</b>${qty > 1 ? ` <span class="qtyx" title="Quantity">×${qty}</span>` : ''}
          ${it.category ? `<span class="feattag">${esc(it.category)}</span>` : ''}
          ${originTag(it.origin)}
          ${from ? `<span class="feattag fromtag" title="Where this came from. See History in the item's editor.">${esc(from)}</span>` : ''}
          ${a.qty ? `<span class="qtyctl">
            <button type="button" data-act="qtydn" title="One fewer" aria-label="One fewer">&minus;</button>
            <button type="button" data-act="qtyup" title="One more" aria-label="One more">+</button></span>` : ''}
          <button type="button" class="pinbtn${it.fav ? ' on' : ''}" data-act="fav"
            title="${it.fav ? 'Favourite: sorts to the top (a weapon is offered on the token card first)' : 'Make this a favourite'}">${it.fav ? '★' : '☆'}</button>
          ${qpin(ch, itemPin(it))}
        </div>
        ${rowTags([rowMeta(it)])}
      </div>
      ${rowActs(
    a.attack ? rowAct('attack', `Attack with ${it.name}`, { cls: 'atk' }) : '',
    a.roll ? rowAct('roll', `Roll with ${it.name}`) : '',
    rowAct('send', `Read ${it.name} out to the table`),
    rowAct('edit', 'Change this item, or remove it'),
  )}
      ${shieldActions(it, host.data('glossary')).map(g => `<button type="button" class="tbbtn eqbtn" data-act="shieldact"
        data-term="${esc(g.term)}" title="${esc(`${g.category ? g.category + ': ' : ''}${g.definition} Posts the rule to the table.`)}">${esc(g.term)}</button>`).join('')}
      ${hasFeatureButton(it, host.data('armor')) ? (f => `<button type="button" class="tbbtn eqbtn" data-act="armorfeat"
        title="${esc(`${featureLine(f)}${f.cost ? ' Spends the Armor and' : ''} Posts it to the table.`)}">${esc(f.name)}</button>`)(armorFeature(it, host.data('armor'))) : ''}
      ${a.equip ? `<button type="button" class="tbbtn eqbtn" data-act="equip"
        title="${it.equipped === true ? 'Put it back in the Pack' : 'Take it in hand or put it on. Whatever is in the way goes back to the Pack.'}">${it.equipped === true ? 'Unequip' : 'Equip'}</button>` : ''}
      <button type="button" class="tbbtn eqbtn" data-act="give"
        title="Give it to another player or to the party inventory. An equipped item is put away first.">Give</button>
    </div>
    ${ui.giving === key ? giveHtml(host, it) : ''}
    ${ui.editing === key ? editorHtml(it, damageTypes) : ''}
  </div>`;
}

/* Top of Inventory (S6b B1, B5): what a gear change does, at a glance, and
   the two ways to add gear, seen first. */
const COIN = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5"/><path d="M12 9.5v5"/></svg>';

function topHtml(ch) {
  const v = invVitals(ch);
  const bulk = bulkStatus(ch);
  const why = `1 + Strength check (${bulk.base - 1 < 0 ? 0 : bulk.base - 1})${bulk.carry ? ` + bags (${bulk.carry})` : ''}`;
  return `
  <div class="sblock invtop">
    <div class="invleft">
    <div class="invvitals">
      <span class="invstat" title="Armor now and at most"><span class="invlbl">Armor</span><b>${v.armor.cur}</b><span class="invmax">/ ${v.armor.max}</span></span>
      <span class="invstat" title="Wounds now and at most"><span class="invlbl">Wounds</span><b>${v.wounds.cur}</b><span class="invmax">/ ${v.wounds.max}</span></span>
      <span class="invstat invbulk${bulk.exhausted ? ' bad' : bulk.over ? ' warn' : ''}" title="Bulk carried and the limit: ${esc(why)}"><span class="invlbl">Bulk</span><b>${Math.round(bulk.carried * 10) / 10}</b><span class="invmax">/ ${bulk.limit}</span></span>
      <label class="invstat invwealth"><span class="invcoin" aria-hidden="true">${COIN}</span><span class="invlbl">Wealth</span>
        <input type="number" min="0" inputmode="numeric" data-wealth value="${v.wealth}"></label>
    </div>
    ${bulk.exhausted ? '<div class="bulkwarn">Over twice your Bulk limit: Pinned and Exhaustion</div>'
    : bulk.over ? '<div class="bulkwarn">Over your Bulk limit: Pinned</div>' : ''}
    ${bulk.heftyOver ? `<div class="bulkwarn">${bulk.hefty} Hefty items, limit ${bulk.heftyLimit}: Pinned</div>` : ''}
    </div>
    <div class="invadd">
      <button type="button" class="tbbtn" data-gear="add">+ Add gear</button>
      <button type="button" class="tbbtn" data-gear="custom" title="Something the catalogue does not have">+ Custom</button>
    </div>
  </div>`;
}

function equippedHtml(host, ch, damageTypes) {
  const groups = equippedGroups(ch);
  const list = ch.equipment || [];
  return `
  <div class="sblock">
    <div class="sblockhead"><h4>Equipped</h4>
      <button type="button" class="cogbtn${ui.hands ? ' on' : ''}" data-cog="hands" title="How many hands this character has" aria-expanded="${ui.hands}">⚙</button></div>
    ${ui.hands ? `<label class="handsctl">Hands <input type="number" min="1" max="8" step="1" value="${handsAvailable(ch)}" data-hands></label>` : ''}
    ${ui.said ? `<p class="equipsaid">${esc(ui.said)}</p>` : ''}
    ${groups.length ? groups.map(([label, items]) => `
      <div class="gearlist">
        <div class="gearsub">${esc(label)}</div>
        ${items.map(it => rowHtml(host, ch, it, list.indexOf(it), 'equipped', damageTypes)).join('')}
      </div>`).join('')
    : '<div class="sempty gearnone">Nothing in hand or worn. Equip something from the Pack.</div>'}
  </div>`;
}

function packHtml(host, ch, damageTypes) {
  const packed = packOf(ch);
  const list = ch.equipment || [];
  return `
  <div class="sblock">
    <h4>Pack</h4>
    <div class="gearlist" data-pack>
      ${packed.length ? packed.map(it => rowHtml(host, ch, it, list.indexOf(it), 'pack', damageTypes)).join('')
      : '<div class="sempty gearnone">The Pack is empty.</div>'}
    </div>
  </div>`;
}

function browserHtml() {
  return `
  <div class="sblock pickerblock">
    <div class="pickerhead"><h4>Add gear</h4><button type="button" class="tbbtn" data-gear="back">Back</button></div>
    <div class="gearsrc">${SOURCES.map(([k, label]) =>
    `<button type="button" class="tool${k === ui.source ? ' on' : ''}" data-src="${k}">${label}</button>`).join('')}</div>
    <input class="gearsearch" data-gsearch placeholder="Search by name, category or property" value="${esc(ui.search)}">
    <div class="gearresults"></div>
  </div>`;
}

function resultsHtml(found) {
  if (!found.hits.length) return '<div class="sempty gearnone">Nothing matches.</div>';
  return found.hits.map((x, i) => {
    const added = ui.added && ui.added.name === x.name && Date.now() < ui.added.until;
    return `<button type="button" class="pickopt${added ? ' is-new' : ''}" data-pick="${i}" title="${esc(x.description || '')}">
      <span class="pickname">${esc(x.name)}</span>
      <span class="picksub">${added ? esc(`Added: ${ui.added.qty > 1 ? `x${ui.added.qty} ` : ''}in the Pack`) : esc(browseSub(x))}</span></button>`;
  }).join('')
    + (found.more ? `<div class="sempty gearnone">${found.more} more. Narrow the search.</div>` : '');
}

const haveData = host => INVENTORY_DATA.every(n => host.data(n) != null);

/** Attack with a weapon through the host. The token card uses this too. */
export function attackWith(host, ch, it) {
  const r = attackRoll(ch, it);
  if (r.error) return host.toast(r.error);
  host.roll(r.spec, r.opts);
}

function render(host, el) {
  if (el.classList) {
    el.classList.add('c20-inv');
    if (host.layout === 'touch') el.classList.add('c20-inv--touch');
  }

  if (haveData(host)) return mountInto(host, el);

  /* Data first. A file that will not load is said once, not retried in a loop. */
  el.innerHTML = `<div class="sempty">${LOADING}</div>`;
  let live = true;
  let cleanup = null;
  const failed = () => { if (live) el.innerHTML = `<div class="sempty">${FAILED}</div>`; };
  let loading;
  try { loading = Promise.resolve(host.load(...INVENTORY_DATA)); } catch (e) { loading = Promise.reject(e); }
  loading.then(() => {
    if (!live) return;
    if (haveData(host)) cleanup = mountInto(host, el);
    else failed();
  }, failed);
  return () => { live = false; if (cleanup) cleanup(); };
}

export const LOADING = 'Loading gear data…';
export const FAILED = 'Gear data could not be loaded.';

/* Draws the section and wires one set of delegated listeners on `el`.
   Returns the cleanup that takes them off again. */
function mountInto(host, el) {
  let ch = host.getChar();
  let found = { hits: [], more: 0 };
  const commit = () => host.changed(ch, 'equipment');
  const damageTypes = () => Object.keys(host.data('damage')?.types || {});

  const drawResults = () => {
    const box = el.querySelector('.gearresults');
    if (!box) return;
    found = browseHits(host.data(ui.source), ui.search);
    box.innerHTML = resultsHtml(found);
  };

  const draw = () => {
    ch = host.getChar();
    if (ui.browsing) {
      el.innerHTML = browserHtml();
      drawResults();
      return;
    }
    const types = damageTypes();
    el.innerHTML = topHtml(ch) + equippedHtml(host, ch, types) + packHtml(host, ch, types) + customHtml(types);
    if (ui.custom && ui.customFocus) {
      ui.customFocus = false;
      el.querySelector('[data-custom-form] [data-gf="name"]')?.focus();
    }
    const pack = el.querySelector('[data-pack]');
    if (pack) {
      bindDragReorder(pack, ch.equipment || [], commit,
        host.layout === 'touch' ? { ...TABLE_DRAG, vibrate: true } : TABLE_DRAG);
    }
  };
  const repaint = () => redrawKeepingFocus(el, draw);

  /* The glossary gives a shield its actions. Asked for once, never waited on:
     a shield shows them when it has arrived, and nothing breaks without it. */
  if (host.data('glossary') == null) {
    try { Promise.resolve(host.load('glossary')).then(() => { if (host.data('glossary') != null) repaint(); }, () => {}); } catch (e) { /* no glossary */ }
  }

  /* Every equip, unequip and swap says so in chat, a burst as one line
     (S6b B6). It used to be only a weapon swap during a fight. */
  const told = (it, on, displaced = []) => queueEquipLine(host, ch.name || 'Unnamed', [
    { name: it.name, on, weapon: slotOf(it) === 'weapon' },
    ...displaced.map(d => ({ name: d.name, on: false, weapon: slotOf(d) === 'weapon' })),
  ]);
  const changeEquipped = (it, on) => {
    const r = (on ? equip : unequip)(ch, it, { name: ch.name || 'Unnamed' });
    if (!r.ok) return;
    ui.said = r.said;
    told(r.item || it, on, r.displaced || []);
    commit();
  };

  /* A clear sign it worked (S6b B2): a toast, and the row highlighted when
     it is next seen. */
  const added = (held, name) => {
    const list = ch.equipment || [];
    ui.flash = { key: rowKey(held, list.indexOf(held)), until: Date.now() + FLASH_MS };
    host.toast(qtyOf(held) > 1 ? `${name} x${qtyOf(held)} in the Pack` : `${name} added to the Pack`);
  };

  /* The box closes as the gift goes: the host says if it did not. */
  const give = (row, it, b) => {
    ui.giving = null;
    repaint();
    giveFromBox(host, it, {
      gt: b.dataset.gt, uid: b.dataset.uid, name: b.dataset.name,
      count: row.querySelector('[data-gq]')?.value,
    });
  };

  const onClick = e => {
    const t = e.target;
    // The Checks list: remember whether it is open across the redraw a tick makes.
    const chk = t.closest('[data-gchecks]');
    if (chk) { ui.checksOpen = !chk.parentElement.open; return; }
    const cogBtn = t.closest('[data-cog]');
    if (cogBtn) { ui[cogBtn.dataset.cog] = !ui[cogBtn.dataset.cog]; return repaint(); }
    const gear = t.closest('[data-gear]');
    if (gear) {
      const g = gear.dataset.gear;
      if (g === 'add') { ui.browsing = true; return repaint(); }
      if (g === 'back') { ui.browsing = false; return repaint(); }
      if (g === 'custom') {
        // A window to fill in at once (S6b B3); nothing is added until Add.
        ui.custom = { name: '', category: 'Custom' };
        ui.customFocus = true;
        return repaint();
      }
    }
    const cu = t.closest('[data-custom]');
    if (cu && ui.custom) {
      const c = cu.dataset.custom;
      if (c === 'back' && t !== cu) return;   // a click inside the window, not on the dimmed page
      if (c === 'cancel' || c === 'back') { ui.custom = null; return repaint(); }
      if (c === 'add') {
        const name = String(ui.custom.name || '').trim();
        if (!name) {
          host.toast('Give it a name first.');
          el.querySelector('[data-custom-form] [data-gf="name"]')?.focus();
          return;
        }
        const held = addToPack(ch, { ...ui.custom, name }, 1, newItemId);
        ui.custom = null;
        added(held, name);
        return commit();
      }
      return;
    }
    const src = t.closest('[data-src]');
    if (src) { ui.source = src.dataset.src; return repaint(); }
    const pick = t.closest('[data-pick]');
    if (pick) {
      const x = found.hits[+pick.dataset.pick];
      if (!x) return;
      const held = addToPack(ch, x, 1, newItemId);
      ui.added = { name: x.name, qty: qtyOf(held), until: Date.now() + FLASH_MS };
      added(held, x.name);
      return commit();
    }

    const btn = t.closest('[data-act],[data-gt]');
    const row = t.closest('[data-key]');
    if (!btn || !row) return;
    const key = row.dataset.key;
    const it = itemByKey(ch, key);
    if (!it) return;
    if (btn.dataset.gt) return give(row, it, btn);
    switch (btn.dataset.act) {
      case 'give': ui.giving = ui.giving === key ? null : key; return repaint();
      case 'edit': ui.editing = ui.editing === key ? null : key; return repaint();
      case 'fav': if (it.fav) delete it.fav; else it.fav = true; ui.said = ''; return commit();
      case 'equip': return changeEquipped(it, it.equipped !== true);
      case 'qtyup': bumpQty(it, 1); return commit();
      case 'qtydn': bumpQty(it, -1); return commit();
      case 'drop':
        ch.equipment = (ch.equipment || []).filter(x => x !== it);
        if (ui.editing === key) ui.editing = null;
        return commit();
      case 'attack': return attackWith(host, ch, it);
      case 'roll': { const r = itemRoll(ch, it); return host.roll(r.spec, r.opts); }
      case 'send': host.say(sendEntry(ch, it)); return host.toast(`${it.name} sent to the table`);
      case 'shieldact': {
        const act = shieldActions(it, host.data('glossary')).find(g => g.term === btn.dataset.term);
        if (!act) return;
        host.say(shieldActionEntry(ch, it, act));
        return host.toast(`${act.term} sent to the table`);
      }
      case 'armorfeat': {
        const r = useArmorFeature(ch, it, host.data('armor'));
        if (!r.ok) return host.toast(r.said);
        host.say(r.entry);
        host.toast(r.said);
        return host.changed(ch);
      }
      default:
    }
  };

  const onChange = e => {
    const t = e.target;
    if (t.matches('[data-hands]')) {
      const r = setHands(ch, t.value, { name: ch.name || 'Unnamed' });
      ui.said = r.said || '';
      if (r.displaced?.length) {
        queueEquipLine(host, ch.name || 'Unnamed', r.displaced.map(d => ({ name: d.name, on: false, weapon: true })));
      }
      return commit();
    }
    if (t.matches('[data-wealth]')) {
      ch.wealth = wealthOf(t.value);
      t.value = ch.wealth;
      return host.changed(ch, 'bio.wealth');
    }
    if (t.matches('[data-gcheck]')) {
      const box = t.closest('.gechecks');
      const val = [...box.querySelectorAll('[data-gcheck]:checked')].map(b => b.value).join(', ');
      ui.checksOpen = true;
      if (t.closest('[data-custom-form]')) {
        if (ui.custom) applyField(ui.custom, 'check', val);
        box.querySelector('summary span').textContent = val || 'none';
        return;
      }
      const it = itemByKey(ch, t.closest('[data-key]')?.dataset.key);
      if (!it) return;
      applyField(it, 'check', val);
      ui.editing = rowKey(it, (ch.equipment || []).indexOf(it));
      return commit();
    }
    if (t.matches('[data-gflag]')) {
      if (t.closest('[data-custom-form]')) {
        if (ui.custom) applyFlag(ui.custom, t.dataset.gflag, t.checked);
        return;
      }
      const it = itemByKey(ch, t.closest('[data-key]')?.dataset.key);
      if (!it) return;
      applyFlag(it, t.dataset.gflag, t.checked);
      ui.editing = rowKey(it, (ch.equipment || []).indexOf(it));
      return commit();
    }
    if (t.matches('[data-gf]') && t.closest('[data-custom-form]')) {
      if (ui.custom) applyField(ui.custom, t.dataset.gf, t.value);
      return;
    }
    if (t.matches('[data-gf]')) {
      const it = itemByKey(ch, t.closest('[data-key]')?.dataset.key);
      if (!it) return;
      applyField(it, t.dataset.gf, t.value);
      // A new id or name moves the row's key; keep the editor open on it.
      ui.editing = rowKey(it, (ch.equipment || []).indexOf(it));
      return commit();
    }
  };

  const onKey = e => {
    if (e.key === 'Escape' && ui.custom) { ui.custom = null; repaint(); }
  };

  const onInput = e => {
    if (!e.target.matches('[data-gsearch]')) return;
    ui.search = e.target.value;
    drawResults();
  };

  draw();
  el.addEventListener('click', onClick);
  el.addEventListener('change', onChange);
  el.addEventListener('input', onInput);
  el.addEventListener('keydown', onKey);
  return () => {
    el.removeEventListener('click', onClick);
    el.removeEventListener('change', onChange);
    el.removeEventListener('input', onInput);
    el.removeEventListener('keydown', onKey);
  };
}

registerSection('inventory', { render });
