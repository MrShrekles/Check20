/* The Gear panel: what the character carries, and what it does to them.

   Armor ratings set the armor maximum and "Stealth +1" strings on anything
   carried move the matching check — both handled by recalcEquipment() in the
   model, so this panel only has to add, remove and roll. What counts is what
   is equipped (scripts/check20/inventory.js): the panel is two blocks,
   Equipped and Pack, and Equip / Unequip moves an item between them.

   Bulk over Strength is Pinned; over twice Strength adds Exhaustion. */

import { esc, toast } from './dom.js';
import { addToPile, giveTo } from './loot.js';
import { inTheRoom } from './sync.js';
import { session } from './session.js';
import { get, load } from './data.js';
import { id, state } from './state.js';
import { bindDragReorder } from './reorder.js';
import { bulkStatus, isArmor, checkTotal, checkKey, checkLabel } from './character.js';
import { rollCheck, postNote, addMsg, now } from './chat.js';
import {
  gearKind, slotOf, isEquippable, qtyOf, equip, unequip, equippedGroups, equippedWeapons, packOf,
  addToPack, bumpQty, setHands, handsAvailable, detach, fromLabel, historyLines,
} from '../../scripts/check20/inventory.js';
import { damageFormulas } from './formulas.js';
import { rowAct, rowActs, rowTags } from './rowcard.js';
import { askRoll } from './rolltray.js';
import { disadvantageFor } from './conditions.js';

let browsing = false;
let source = 'weapons';
let search = '';
let onChanged = () => { };
/* Which item has its editor open. Kept here rather than on the item so it is
   not saved with the table: an open drawer is not part of the character. */
let editing = null;
/* Which item has its Give picker open, and what the last Equip / Unequip put
   away. The phone shows the same line above its Equipped list. Neither is
   saved. */
let giving = null;
let equipSaid = '';

export function initGear(changedCallback) { onChanged = changedCallback; }
export const ensureGearData = () => load('weapons', 'armor', 'items', 'damage');
export function resetGearBrowser() { browsing = false; search = ''; }

const SOURCES = [['weapons', 'Weapons'], ['armor', 'Armor'], ['items', 'Items']];

/* What kind of thing this is (weapon, armor or kit) is gearKind() in
   scripts/check20/inventory.js, shared with the phone and the slot rules.
   Three families, because three is what a glance can tell apart: something
   you hit with, something you hide behind, and everything else. */
export { gearKind };

/* A fight is running when the order has combatants. A weapon swap is an
   Off-Action, so it is worth a line in the log then and never otherwise. */
const fightOn = () => (state.init?.list || []).length > 0;

/** Equip or put away, tell the player what moved, and say so at the table when
    a weapon changed hands in a fight. Nothing is refused or blocked. */
function changeEquipped(ch, it, on) {
  const r = (on ? equip : unequip)(ch, it, { name: ch.name || 'Unnamed' });
  if (!r.ok) return;
  equipSaid = r.said;
  if (r.swap && fightOn()) addMsg({ type: 'sys', text: r.swap, time: now() });
  onChanged(ch);
}

const KIND_ICON = {
  weapon: '<svg viewBox="0 0 24 24"><path d="M20 4v4L10 18"/><path d="M16 4h4"/><path d="M7 12.5 11.5 17"/><path d="M8.6 15.4 5 19"/></svg>',
  armour: '<svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 4.2-3.2 7.6-8 9-4.8-1.4-8-4.8-8-9V6z"/></svg>',
  kit: '<svg viewBox="0 0 24 24"><rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V5a3 3 0 016 0v2"/></svg>',
};


/* ---- reading one out ----

   Everything a character carries can go to the table, not just the things that
   roll. "What is a Shiv" and "show them the pouch I am holding" are ordinary
   questions, and the answer was retyping it into chat.

   The damage formula travels as a BUTTON on the card rather than as a number
   in the sentence, which is where the weapons' bare "Damage" button went. That
   button rolled damage into the log with no attack in front of it, which is
   not a thing Check20 asks for - damage follows a hit. Sending the weapon puts
   the formula in front of the whole table and leaves rolling it to whoever
   needs it, which is the narrator as often as the player.
*/
function sendGear(ch, it) {
  const bits = [
    isArmor(it) && it.armor ? `${it.armor} armor` : null,
    it.damage ? `${it.damage} ${it.damageType || ''}`.trim() : null,
    it.range || null,
    it.check ? checkLabel(checkKey(it.check)) : null,
    it.properties || null,
    it.bulk ? `bulk ${it.bulk}` : null,
    it.checkBonus || null,
    it.checkPenalty || null,
  ].filter(Boolean);

  postNote({
    charName: ch.name || 'Unnamed',
    label: it.name,
    tags: [it.category, ...bits].filter(Boolean),
    text: it.description || '',
    rolls: damageFormulas(it.damage, it.description || ''),
  });
  toast(`${it.name} sent to the table`);
}

export function renderGearPanel(ch) {
  const frag = document.createDocumentFragment();
  if (!get('weapons') || !get('armor') || !get('items') || !get('damage')) {
    const el = document.createElement('div');
    el.className = 'sempty';
    el.textContent = 'Loading gear data…';
    frag.appendChild(el);
    ensureGearData().then(() => onChanged(ch)).catch(() => {
      el.textContent = 'Gear data could not be loaded.';
    });
    return frag;
  }
  if (browsing) { frag.appendChild(browser(ch)); return frag; }
  frag.appendChild(equippedBlock(ch));
  frag.appendChild(packBlock(ch));
  return frag;
}

function block(title) {
  const el = document.createElement('div');
  el.className = 'sblock';
  el.innerHTML = `<h4>${title}</h4>`;
  return el;
}

/* ---- equipped: in hand and worn ---- */

function equippedBlock(ch) {
  const el = block('Equipped');
  /* Hands: two by default; more for something with extra arms. Fewer sends
     the longest-held weapon back to the Pack, by the same rule as Equip. */
  const hands = document.createElement('label');
  hands.className = 'handsctl';
  hands.innerHTML = `Hands <input type="number" min="1" max="8" step="1" value="${handsAvailable(ch)}" data-hands>`;
  hands.querySelector('input').addEventListener('change', e => {
    const r = setHands(ch, e.target.value, { name: ch.name || 'Unnamed' });
    equipSaid = r.said || '';
    if (r.swap && fightOn()) addMsg({ type: 'sys', text: r.swap, time: now() });
    onChanged(ch);
  });
  el.appendChild(hands);
  if (equipSaid) el.insertAdjacentHTML('beforeend', `<p class="equipsaid">${esc(equipSaid)}</p>`);
  const groups = equippedGroups(ch);
  if (!groups.length) {
    el.insertAdjacentHTML('beforeend', '<div class="sempty" style="padding:14px 0">Nothing in hand or worn. Equip something from the Pack.</div>');
    return el;
  }
  for (const [label, items] of groups) {
    const g = document.createElement('div');
    g.className = 'gearlist';
    g.innerHTML = `<div class="gearsub">${label}</div>`;
    items.forEach(it => g.appendChild(gearRow(ch, it, ch.equipment.indexOf(it), 'equipped')));
    el.appendChild(g);
  }
  return el;
}

/* ---- pack: everything not equipped ---- */

function packBlock(ch) {
  const el = block('Pack');
  const bulk = bulkStatus(ch);

  const head = document.createElement('div');
  head.className = 'gearhead';
  head.innerHTML = `
    <span class="bulkread${bulk.exhausted ? ' bad' : bulk.over ? ' warn' : ''}">
      Bulk <b>${bulk.carried}</b> / <span title="Your Strength check">${bulk.limit}</span>
    </span>
    ${bulk.exhausted ? '<span class="bulkwarn">Over twice your Strength check: Pinned and Exhaustion</span>'
      : bulk.over ? '<span class="bulkwarn">Over your Strength check: Pinned</span>' : ''}
    <button class="tbbtn" data-gear="add">+ Add gear</button>
    <button class="tbbtn" data-gear="custom" title="Something the catalogue does not have">+ Custom</button>`;
  el.appendChild(head);
  head.querySelector('[data-gear=add]').addEventListener('click', () => { browsing = true; onChanged(ch); });
  /* Something the catalogue has not got: a blank item, opened for editing
     straight away so there is never an unnamed row to hunt for. */
  head.querySelector('[data-gear=custom]').addEventListener('click', () => {
    /* Always a fresh row: addToPack would stack it onto an untouched "New item". */
    const it = { name: 'New item', category: 'Custom', equipped: false, id: id() };
    (ch.equipment ||= []).push(it);
    editing = it.id;
    onChanged(ch);
  });

  /* The order is the player's, so it is draggable and it is saved: what you
     reach for first should be at the top, and the token card takes its
     actions from this order too. */
  const list = document.createElement('div');
  list.className = 'gearlist';
  const packed = packOf(ch);
  if (!packed.length) {
    list.innerHTML = '<div class="sempty" style="padding:14px 0">The Pack is empty.</div>';
  }
  packed.forEach(it => list.appendChild(gearRow(ch, it, ch.equipment.indexOf(it), 'pack')));
  el.appendChild(list);
  bindDragReorder(list, ch.equipment || [], () => onChanged(ch));
  return el;
}

/* ---- attacking with a piece of gear ----

   Exported because the token card offers the same attacks without wanting a
   second copy of any of this: a weapon's check list, why it is that check,
   and the damage that rides along. One implementation, two ways in. */

/** Weapons in hand with a check to roll: only equipped weapons are offered as
    attacks. Starred first, then the player's own order. */
export const weaponsOf = ch => equippedWeapons(ch).filter(i => String(i.check || '').trim());

/**
 * What the token card offers. Starred items if any have been starred,
 * otherwise the first few in the player's own order — so the card is useful
 * before anyone has configured anything, and exactly theirs once they have.
 */
export function cardActions(ch, max = 3) {
  const all = weaponsOf(ch);
  const pinned = all.filter(i => i.fav);
  return (pinned.length ? pinned : all).slice(0, max);
}

export function attackWith(ch, it) {
  /* A weapon usually lists several checks — 104 of the 116 do, typically
     "Agility, Luck, Observation". Taking the first silently was the wrong
     call: the player never saw the other two, or why it was Agility. The
     tray shows the weapon's own list, says where it came from, and lets any
     check be chosen over it. */
  const listed = String(it.check || '').split(',').map(x => x.trim()).filter(Boolean);
  const keys = listed.map(checkKey).filter(Boolean);
  const key = keys[0];
  if (!key) return toast(`"${it.check || 'nothing'}" is not a check`);
  const dis = disadvantageFor(ch, key);
  askRoll({
    charName: ch.name || 'Unnamed',
    labelBase: it.name,
    label: `${it.name} (${checkLabel(key)})`,
    mod: checkTotal(ch, key),
    rollType: dis ? 'dis' : 'flat', conditions: ch.conditions, attack: true,
    damage: { formula: it.damage ? String(it.damage) : '', type: it.damageType || '' },
    note: it.notes || '',
  }, {
    desc: it.notes || '',
    forcedBy: dis,
    checks: {
      key,
      suggested: keys,
      whyShort: `${it.name} lists`,
      why: keys.length > 1
        ? `${it.name} can be used with ${listed.join(', ')}. Any other check is the narrator's call.`
        : `${it.name} lists ${listed[0]}. Any other check is the narrator's call.`,
    },
    modFor: k => checkTotal(ch, k),
    disFor: k => disadvantageFor(ch, k),
  }, rollCheck);
}

/* An item is spread straight out of the catalogue and then never editable
   again, which is wrong the moment anything happens to it: a weapon is
   enchanted, armor is dented, a narrator hands over something one of a kind.
   Every field the rest of the sheet reads is here, so what you change is what
   the attack rolls and what `recalcEquipment` sums.

   `checkBonus` and `checkPenalty` are strings like "Survival +1" because that
   is how the catalogue writes them and how `recalcEquipment` parses them. */
/* The seventeen written damage types and the categories the catalogue uses.
   Typed free-hand these drift — "fire" and "Fire", "Melee" and "melee" — and
   the damage table lookup on a roll card matches by name, so a typo silently
   costs the player their table roll. A list cannot be mistyped.

   `damageTypes()` reads the data so a new type in damage.json appears here
   without anyone remembering to add it. */
const damageTypes = () => Object.keys(get('damage')?.types || {});

const GEAR_CATEGORIES = [
  ['Weapon', ['melee', 'ranged', 'firearm', 'magic']],
  ['Armor', ['armor', 'shield']],
  ['Kit', ['Tools & Equipment', 'Potions & Salves', 'Food & Drink', 'Fashion',
    'Musical Instruments', 'Communication', 'Miscellaneous', 'Custom']],
];

/** A select that keeps whatever the item already had, even if the data has
    since dropped it — the character's own value is never thrown away. */
function selectFor(key, value, groups) {
  const flat = groups.flatMap(([, list]) => list);
  const cur = String(value ?? '');
  const extra = cur && !flat.some(v => v.toLowerCase() === cur.toLowerCase()) ? cur : null;
  return `
    <select data-gf="${key}">
      <option value=""${cur ? '' : ' selected'}>— none —</option>
      ${extra ? `<option value="${esc(extra)}" selected>${esc(extra)} (kept)</option>` : ''}
      ${groups.map(([label, list]) => `<optgroup label="${esc(label)}">
        ${list.map(v => `<option value="${esc(v)}"${v.toLowerCase() === cur.toLowerCase() ? ' selected' : ''}>${esc(v)}</option>`).join('')}
      </optgroup>`).join('')}
    </select>`;
}

function gearEditor(it) {
  const f = (key, label, hint = '', wide = false) => `
    <label class="${wide ? 'wide' : ''}">${label}
      <input type="text" data-gf="${key}" value="${esc(it[key] ?? '')}" ${hint ? `placeholder="${esc(hint)}"` : ''}>
    </label>`;
  return `
    <div class="geareditor">
      <div class="gefields">
        ${f('name', 'Name', '', true)}
        ${f('damage', 'Damage', '1d6')}
        <label>Type${selectFor('damageType', it.damageType, [['Damage types', damageTypes()]])}</label>
        ${f('check', 'Checks', 'Agility, Luck', true)}
        ${f('armor', 'Armor', '0')}
        ${f('bulk', 'Bulk', '1')}
        ${f('range', 'Range', 'Melee')}
        ${f('moveMod', 'Move bonus (ft)', '0')}
        ${f('lowlightMod', 'Low Light bonus (ft)', '0')}
        <label>Category${selectFor('category', it.category, GEAR_CATEGORIES)}</label>
        ${f('checkBonus', 'Check bonus', 'Survival +1', true)}
        ${f('checkPenalty', 'Check penalty', 'Stealth -1', true)}
        <label class="wide">Description
          <textarea data-gf="description" rows="2">${esc(it.description ?? '')}</textarea>
        </label>
      </div>
      ${historyLines(it).length ? `<div class="gehist"><b>History</b>
        <ul>${historyLines(it).map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>` : ''}
      <div class="gehint">Checks are a comma-separated list; the attack tray offers
        them and lets any other be chosen. Armor, bulk, the check bonus and the
        move and Low Light bonuses feed the sheet's totals: kit while carried, gear
        that can be equipped only while it is.</div>
      <button class="tbbtn gedrop" data-act="drop"
        title="Take it off this character. There is no party inventory to drop it into yet.">Remove this item</button>
    </div>`;
}

/* ---- giving: the same question the phone asks ---- */

/** Who it can go to: the party inventory, or anybody else in the room. Only
    with a live room, because the pile and gifts are the room's. */
function giveBox(it) {
  const a = window.__arc;
  if (!session.room || !a?.db) {
    return `<div class="givebox"><p class="gehint">Join a room to give items to your party.</p></div>`;
  }
  const have = qtyOf(it);
  const others = inTheRoom().filter(p => p.uid !== a.uid);
  return `
    <div class="givebox">
      ${have > 1 ? `<label>How many <input type="number" min="1" max="${have}" value="${have}" data-gq></label>` : ''}
      <button class="tbbtn" data-gt="party" title="Anyone can take it">Party Inventory</button>
      ${others.map(p => `<button class="tbbtn" data-gt="player" data-uid="${esc(p.uid)}"
        data-name="${esc(p.name)}" title="They are asked before it lands">${esc(p.name)}</button>`).join('')}
      <button class="tbbtn" data-gt="off" title="Never mind">Cancel</button>
    </div>
    <div class="gehint">The item leaves your sheet once it is sent.</div>`;
}

function wireGiveBox(row, ch, it) {
  row.querySelectorAll('[data-gt]').forEach(b => b.addEventListener('click', () => {
    const t = b.dataset.gt;
    if (t === 'off') { giving = null; return onChanged(ch); }
    const have = qtyOf(it);
    const n = Math.min(have, Math.max(1, Math.floor(+row.querySelector('[data-gq]')?.value) || have));
    giveAway(ch, it, t === 'party' ? { kind: 'party' } : { kind: 'player', uid: b.dataset.uid, name: b.dataset.name }, n);
  }));
}

async function giveAway(ch, it, target, n) {
  const a = window.__arc;
  const me = ch.name || 'A player';
  const ok = target.kind === 'party'
    ? await addToPile(it, n, { via: 'party', fromName: me, fromUid: a?.uid || '', toName: 'the party' })
    : await giveTo(target.uid, it, me, { count: n, toName: target.name });
  if (!ok) return;                      // loot.js has already said why
  const r = detach(ch, it, n, { name: me });
  equipSaid = r.said;
  if (r.swap && fightOn()) addMsg({ type: 'sys', text: r.swap, time: now() });
  const where = target.kind === 'party' ? 'the party inventory' : target.name;
  addMsg({ type: 'sys', text: `${me} gave ${it.name}${n > 1 ? ` x${n}` : ''} to ${where}.`, time: now() });
  giving = null;
  toast(`${it.name}${n > 1 ? ` x${n}` : ''} given to ${where}`);
  onChanged(ch);
}

/* Read as numbers by everything that sums them (reconcile, movement, lowLight). */
const NUMERIC_GEAR = new Set(['armor', 'bulk', 'moveMod', 'lowlightMod']);
const signed = n => (+n > 0 ? '+' : '') + (+n);

function wireGearEditor(row, ch, it) {
  row.querySelectorAll('[data-gf]').forEach(i => i.addEventListener('change', () => {
    const key = i.dataset.gf;
    const raw = i.value.trim();
    // Armor and bulk are numbers to everything that reads them; the rest are
    // text, and an empty field means the item simply has none.
    if (NUMERIC_GEAR.has(key)) {
      if (raw === '') delete it[key]; else it[key] = +raw || 0;
    } else if (raw === '') {
      delete it[key];
    } else {
      it[key] = raw;
    }
    onChanged(ch);
  }));
}

function gearRow(ch, it, index = 0, section = 'pack') {
  const row = document.createElement('div');
  row.className = 'gearrow';
  const tags = [
    isArmor(it) && it.armor ? `${it.armor} Armor` : null,
    it.damage ? `${it.damage} ${it.damageType || ''}`.trim() : null,
    it.range || null,
    it.bulk ? `bulk ${it.bulk}` : null,
    +it.moveMod ? `move ${signed(it.moveMod)} ft` : null,
    +it.lowlightMod ? `low light ${signed(it.lowlightMod)} ft` : null,
    it.checkBonus || null,
    it.checkPenalty || null,
  ].filter(Boolean);

  /* The numbers and the flavour on ONE line, truncated, with the whole of it
     on hover. They were two paragraphs and the second wrapped, so a crossbow
     was four lines tall while a potion was two and a list of six was six
     different heights. A row should be a band: a name line, a meta line, and
     the same shape as the row above it. */
  const meta = [tags.join('; '), it.description].filter(Boolean).join(' — ');

  row.dataset.dragIdx = index;
  const kind = gearKind(it);
  row.classList.add('kind-' + kind);
  const canEquip = isEquippable(it);
  const wielded = it.equipped === true && slotOf(it) === 'weapon' && !!String(it.check || '').trim();
  const qty = qtyOf(it);
  row.innerHTML = `
    <div class="actcard">
      <div class="actbody">
        <div class="gearmain">
          <span class="draghandle" title="Drag to reorder">
            <svg viewBox="0 0 24 24"><path d="M8 7h.01M8 12h.01M8 17h.01M16 7h.01M16 12h.01M16 17h.01"/></svg>
          </span>
          <span class="gearicon" aria-hidden="true">${KIND_ICON[kind]}</span>
          <b>${esc(it.name)}</b>${qty > 1 ? ` <span class="qtyx" title="Quantity">×${qty}</span>` : ''}
          ${it.category ? `<span class="feattag">${esc(it.category)}</span>` : ''}
          ${fromLabel(it) ? `<span class="feattag fromtag" title="Where this came from. See History in the item's editor.">${esc(fromLabel(it))}</span>` : ''}
          ${section === 'pack' ? `<span class="qtyctl">
            <button data-act="qtydn" title="One fewer" aria-label="One fewer">&minus;</button>
            <button data-act="qtyup" title="One more" aria-label="One more">+</button></span>` : ''}
          <button class="pinbtn${it.fav ? ' on' : ''}" data-act="fav"
            title="${it.fav ? 'Favourite: sorts to the top (a weapon is offered on the token card first)' : 'Make this a favourite'}">${it.fav ? '★' : '☆'}</button>
        </div>
        ${rowTags([meta])}
      </div>
      ${rowActs(
    wielded ? rowAct('attack', `Attack with ${it.name}`, { cls: 'atk' }) : '',
    rowAct('send', `Read ${it.name} out to the table`),
    rowAct('edit', 'Change this item, or remove it'),
  )}
      ${canEquip ? `<button class="tbbtn eqbtn" data-act="equip"
        title="${it.equipped === true ? 'Put it back in the Pack' : 'Take it in hand or put it on. Whatever is in the way goes back to the Pack.'}">${it.equipped === true ? 'Unequip' : 'Equip'}</button>` : ''}
      <button class="tbbtn eqbtn" data-act="give"
        title="Give it to another player or to the party inventory. An equipped item is put away first.">Give</button>
    </div>
    ${giving === it.id ? giveBox(it) : ''}
    ${editing === it.id ? gearEditor(it) : ''}`;

  if (giving === it.id) wireGiveBox(row, ch, it);
  row.querySelector('[data-act=give]').addEventListener('click', () => {
    giving = giving === it.id ? null : it.id;
    onChanged(ch);
  });

  if (editing === it.id) wireGearEditor(row, ch, it);
  row.querySelector('[data-act=edit]').addEventListener('click', () => {
    editing = editing === it.id ? null : it.id;
    onChanged(ch);
  });

  row.querySelector('[data-act=fav]')?.addEventListener('click', () => {
    if (it.fav) delete it.fav; else it.fav = true;
    equipSaid = '';
    onChanged(ch);
  });
  row.querySelector('[data-act=equip]')?.addEventListener('click', () => changeEquipped(ch, it, it.equipped !== true));
  row.querySelector('[data-act=qtyup]')?.addEventListener('click', () => { bumpQty(it, 1); onChanged(ch); });
  row.querySelector('[data-act=qtydn]')?.addEventListener('click', () => { bumpQty(it, -1); onChanged(ch); });
  /* Removing lives inside Edit: it is not something to have one slip away
     from you in a list, and a row of four buttons was one too many. */
  row.querySelector('[data-act=drop]')?.addEventListener('click', () => {
    ch.equipment = ch.equipment.filter(x => x !== it);
    if (editing === it.id) editing = null;
    onChanged(ch);
  });
  row.querySelector('[data-act=attack]')?.addEventListener('click', () => attackWith(ch, it));
  row.querySelector('[data-act=send]')?.addEventListener('click', () => sendGear(ch, it));
  return row;
}

/* ---- browser ---- */

function browser(ch) {
  const el = document.createElement('div');
  el.className = 'sblock pickerblock';

  const head = document.createElement('div');
  head.className = 'pickerhead';
  head.innerHTML = `<h4>Add gear</h4><button class="tbbtn" data-gear="back">Back</button>`;
  el.appendChild(head);
  head.querySelector('[data-gear=back]').addEventListener('click', () => { browsing = false; onChanged(ch); });

  const tabs = document.createElement('div');
  tabs.className = 'gearsrc';
  tabs.innerHTML = SOURCES.map(([k, label]) =>
    `<button class="tool${k === source ? ' on' : ''}" data-src="${k}">${label}</button>`).join('');
  el.appendChild(tabs);
  tabs.addEventListener('click', e => {
    const b = e.target.closest('[data-src]');
    if (b) { source = b.dataset.src; onChanged(ch); }
  });

  const box = document.createElement('input');
  box.className = 'gearsearch';
  box.placeholder = 'Search by name, category or property';
  box.value = search;
  el.appendChild(box);

  const results = document.createElement('div');
  results.className = 'gearresults';
  el.appendChild(results);

  const draw = () => {
    const q = search.trim().toLowerCase();
    const all = get(source) || [];
    const hits = all.filter(x => !q
      || (x.name || '').toLowerCase().includes(q)
      || (x.category || '').toLowerCase().includes(q)
      || (x.properties || '').toLowerCase().includes(q));
    results.innerHTML = '';
    if (!hits.length) {
      results.innerHTML = '<div class="sempty" style="padding:14px 0">Nothing matches.</div>';
      return;
    }
    for (const x of hits.slice(0, 60)) {
      const b = document.createElement('button');
      b.className = 'pickopt';
      const bits = [
        x.category, x.armor ? `${x.armor} armor` : null,
        x.damage ? `${x.damage} ${x.damageType || ''}`.trim() : null,
        x.bulk ? `bulk ${x.bulk}` : null, x.checkBonus || null, x.checkPenalty || null,
      ].filter(Boolean);
      b.innerHTML = `<span class="pickname">${esc(x.name)}</span>
        <span class="picksub">${esc(bits.join(' · '))}</span>`;
      b.title = x.description || '';
      b.addEventListener('click', () => {
        const held = addToPack(ch, x, 1, id);
        toast(qtyOf(held) > 1 ? `${x.name} x${qtyOf(held)} in the Pack` : `${x.name} added to the Pack`);
        onChanged(ch);
      });
      results.appendChild(b);
    }
    if (hits.length > 60) {
      const more = document.createElement('div');
      more.className = 'sempty';
      more.style.padding = '8px 0';
      more.textContent = `${hits.length - 60} more — narrow the search.`;
      results.appendChild(more);
    }
  };

  box.addEventListener('input', () => { search = box.value; draw(); });
  draw();
  return el;
}
