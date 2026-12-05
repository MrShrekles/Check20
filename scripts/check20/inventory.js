/* The inventory, as rules (batch 11b). No DOM, no storage.

   One list, `ch.equipment`. Each item may carry
     equipped    true when it is in hand or worn; false when it is in the Pack
     equippedAt  a counter, so "equipped longest" is a number, not a guess
     fav         starred (the VTT's old `onCard` is the same thing)
     qty         how many, absent meaning 1

   Slots: Hands (ch.hands, default 2; a hefty weapon takes 2, any other weapon
   takes 1), one Armor, one Shield (no hand), one Fashion. Everything else has
   no slot and lives in the Pack.

   An item that is `noSlot` (or says "attached" in its properties, the older
   way) can still be equipped, so it counts as worn and a weapon of it can
   attack, but it takes no hand and no slot: it never sends anything back to the
   Pack and nothing sends it back.

   Equipping never refuses: what has been equipped longest in the slot goes
   back to the Pack to make room, and the result says which. */

import { ALL_CHECKS } from './rules.js';

/* ---- a stat line in the notes (S6b A4) ----

   The class kit in data/classes.json gives each item a written stat line,
   "1d6 Piercing; Agility, Strength; Melee; 1 hand, Light; Bulk: 1" or
   "Armor: 5; Bulk: 1; Stealth +1, Agility +1". Both creators kept that line
   as the item's notes (or description), and the Companion parsed a weapon's
   only when its old weapon editor opened. The shared editor (S5) shows the
   fields, so the line is read into them once, here, for every app: by
   addToPack for new rows and by autoEquip, which every load runs. */

export const STAT_RANGES = ['Melee', 'Reach', 'Short', 'Medium', 'Long', 'Visible'];
const CHECK_WORDS = new Set(ALL_CHECKS.map(c => c.label.toLowerCase()));
const DICE = /^(\d*d\d+!?(?:\s*[+-]\s*\d*d?\d+!?)*)\s*(.*)$/i;
const MOD_PART = /^[A-Za-z]+\s*[+-]\d+$/;

const isCheckList = part => {
  const words = part.split(',').map(w => w.trim().toLowerCase()).filter(Boolean);
  return words.length > 0 && words.every(w => CHECK_WORDS.has(w));
};
const isRange = part => {
  const words = part.replace(/\brange\b/ig, '').split(',').map(w => w.trim()).filter(Boolean);
  return words.length > 0 && words.every(w => STAT_RANGES.some(r => r.toLowerCase() === w.toLowerCase()));
};
const rangeText = part => part.replace(/\brange\b/ig, '').split(',').map(w => w.trim()).filter(Boolean)
  .map(w => STAT_RANGES.find(r => r.toLowerCase() === w.toLowerCase())).join(', ');

/**
 * Read a written stat line into item fields, or null when the text is not one.
 * A line is one when its first part is a damage roll or "Armor: N". The
 * first line only; later lines (a feature's rules) are returned as `rest`.
 * @returns {null | { fields: object, rest: string }}
 */
export function readStatLine(text) {
  const all = String(text || '').trim();
  if (!all) return null;
  const nl = all.indexOf('\n');
  const line = (nl < 0 ? all : all.slice(0, nl)).trim();
  const after = nl < 0 ? '' : all.slice(nl + 1).trim();
  const parts = line.split(';').map(p => p.trim()).filter(Boolean);
  if (!parts.length) return null;
  const first = parts[0];
  const isWeapon = DICE.test(first);
  const isArmour = /^(?:hefty\s*;\s*)?armou?r\s*:?\s*\d+/i.test(first) || /^armou?r\s*:?\s*\d+/i.test(parts[1] || '') && /^hefty$/i.test(first);
  if (!isWeapon && !isArmour) return null;

  const fields = {};
  const props = [];
  const mods = [];
  const left = [];
  parts.forEach((part, i) => {
    let m;
    if (i === 0 && isWeapon) {
      m = part.match(DICE);
      fields.damage = m[1].replace(/\s+/g, '');
      const type = m[2].replace(/\bdamage\b/i, '').trim();
      if (type) fields.damageType = type;
    } else if ((m = part.match(/^armou?r\s*:?\s*(\d+)$/i))) fields.armor = +m[1];
    else if ((m = part.match(/^bulk\s*:?\s*(-?\d+(?:\.\d+)?)$/i))) fields.bulk = +m[1];
    else if ((m = part.match(/^carry\s*:?\s*(\d+(?:\.\d+)?)$/i))) fields.carry = +m[1];
    else if ((m = part.match(/^move\s*penalty\s*:?\s*(-?\d+)$/i))) fields.movePenalty = -Math.abs(+m[1]);   // the catalogue's sign
    else if ((m = part.match(/^checks?\s*:\s*(.+)$/i))) fields.check = m[1].trim();
    else if (isWeapon && !fields.check && isCheckList(part)) fields.check = part;
    else if (isWeapon && !fields.range && isRange(part)) fields.range = rangeText(part);
    else if (part.split(',').every(x => MOD_PART.test(x.trim()))) mods.push(part);
    else if (isWeapon && !props.length) props.push(part);
    else if (/^hefty$/i.test(part)) props.push('Hefty');
    else left.push(part);
  });
  if (props.length) fields.properties = props.join(', ');
  // Check modifiers stay written: recalcGear reads them from an armor row's notes.
  const rest = [left.join('; '), mods.join(', '), after].filter(Boolean).join('\n');
  return { fields, rest };
}

/**
 * An item whose stat line sits in its notes or description, with the line
 * read into its fields (filled only where empty) and taken out of the text.
 * Anything else comes back as it was. Pure: a new object when it changed.
 */
export function fromStatLine(it) {
  if (!it || typeof it !== 'object') return it;
  if (String(it.damage ?? '').trim() || +it.armor > 0 || +it.armorRating > 0) return it;
  for (const field of ['notes', 'description']) {
    const r = readStatLine(it[field]);
    if (!r) continue;
    const out = { ...it };
    for (const [k, v] of Object.entries(r.fields)) {
      const have = out[k];
      if (have === undefined || have === null || String(have).trim() === '' || (k === 'bulk' && !+have)) out[k] = v;
    }
    if (r.rest) out[field] = r.rest; else delete out[field];
    const cat = catOf(out);
    if (r.fields.damage && !WEAPON_CATS.has(cat) && !ARMOUR_CATS.has(cat)) out.category = 'weapon';
    if (r.fields.armor && !ARMOUR_CATS.has(cat)) out.category = /shield/i.test(out.name || '') ? 'shield' : 'armor';
    return out;
  }
  // Gear with no stat line can still say "Bulk: 0; Carry: 5" (a class kit's
  // Backpack given before the catalogue loaded). The text stays; the numbers are read.
  let out = it;
  if (it.bulk === undefined || it.bulk === null || String(it.bulk).trim() === '') {
    for (const field of ['notes', 'description']) {
      const m = String(it[field] || '').match(/\bbulk\s*:\s*(-?\d+(?:\.\d+)?)/i);
      if (m) { out = { ...out, bulk: +m[1] }; break; }
    }
  }
  if (it.carry === undefined || it.carry === null || String(it.carry).trim() === '') {
    for (const field of ['notes', 'description']) {
      const m = String(it[field] || '').match(/\bcarry\s*:\s*(\d+(?:\.\d+)?)/i);
      if (m) { out = { ...out, carry: +m[1] }; break; }
    }
  }
  return out;
}

/** Every row of a character read through fromStatLine, in place. */
export function readStatLines(ch) {
  const items = Array.isArray(ch?.equipment) ? ch.equipment : null;
  if (!items) return ch;
  for (let i = 0; i < items.length; i++) {
    const next = fromStatLine(items[i]);
    if (next !== items[i]) items[i] = next;
  }
  return ch;
}

const WEAPON_CATS = new Set(['weapon', 'melee', 'ranged', 'firearm', 'magic']);
const ARMOUR_CATS = new Set(['armor', 'armour', 'shield']);

const catOf = it => String(it?.category || '').trim().toLowerCase();

/** weapon, armor or kit, from the catalogue category and then from what the
    item does. The one definition; the VTT's gear rows import it. */
export function gearKind(it) {
  const cat = catOf(it);
  if (WEAPON_CATS.has(cat)) return 'weapon';
  if (ARMOUR_CATS.has(cat)) return 'armour';
  if (String(it?.check || '').trim() && String(it?.damage || '').trim()) return 'weapon';
  if (+it?.armor > 0 || +it?.armorRating > 0) return 'armour';
  return 'kit';
}

/** 'weapon' | 'armour' | 'shield' | 'fashion' | null (no slot). */
export function slotOf(it) {
  if (!it) return null;
  const kind = gearKind(it);
  if (kind === 'weapon') return 'weapon';
  if (kind === 'armour') return catOf(it) === 'shield' ? 'shield' : 'armour';
  if (catOf(it) === 'fashion') return 'fashion';
  return null;
}

export const isEquippable = it => slotOf(it) !== null;

/** An item worn or strapped on that takes no slot and no hand: Iron Knuckles,
    a hook. The item's `noSlot` field (the editor's "No slot" box), or the
    glossary's "Attached" property written in its properties (the older way;
    saves that have it keep working). */
export const noSlotOf = it => !!it && (it.noSlot === true || /\battached\b/i.test(String(it.properties || '')));

const HEFTY = /\bhefty\b|\b2[\s-]*hands?\b|\btwo[\s-]*hand(?:ed)?\b/i;

/** Hands a weapon takes: 2 if hefty or "2 Hand", otherwise 1. Not a weapon, 0.
    No slot: 0, whatever its properties say. */
export function handsOf(it) {
  if (slotOf(it) !== 'weapon' || noSlotOf(it)) return 0;
  return it.hefty === true || HEFTY.test(String(it.properties || '')) ? 2 : 1;
}

/* How many hands: `hands` on the character, default 2. The phone keeps the
   character's own fields in `char`, so that is read too. */
const rawHands = ch => ch?.hands ?? ch?.char?.hands;

/** How many hands the character has: 1 to 8, default 2. */
export const handsAvailable = ch => (Number.isFinite(+rawHands(ch)) && +rawHands(ch) > 0
  ? Math.min(8, Math.floor(+rawHands(ch))) : 2);

/** Quantity, defaulting to 1. */
export const qtyOf = it => (Number.isFinite(+it?.qty) && +it.qty >= 1 ? Math.floor(+it.qty) : 1);

const list = ch => (Array.isArray(ch?.equipment) ? ch.equipment : []);
const at = it => (Number.isFinite(+it?.equippedAt) ? +it.equippedAt : 0);
const nextStamp = ch => list(ch).reduce((n, i) => Math.max(n, at(i)), 0) + 1;

/** Oldest first; ties by place in the list. */
const oldestFirst = (ch, items) => items
  .map(it => ({ it, i: list(ch).indexOf(it) }))
  .sort((a, b) => at(a.it) - at(b.it) || a.i - b.i)
  .map(x => x.it);

/** Starred first; otherwise the order given. */
export const sortForDisplay = items => items
  .map((it, i) => ({ it, i }))
  .sort((a, b) => (b.it.fav ? 1 : 0) - (a.it.fav ? 1 : 0) || a.i - b.i)
  .map(x => x.it);

const SLOT_ORDER = ['weapon', 'armour', 'shield', 'fashion'];
const SLOT_LABEL = { weapon: 'Weapons', armour: 'Armor', shield: 'Shield', fashion: 'Fashion' };

const isOn = it => it?.equipped === true && isEquippable(it);

/** In hand and worn, grouped by slot, starred first within a group. */
export function equippedGroups(ch) {
  return SLOT_ORDER
    .map(s => [SLOT_LABEL[s], sortForDisplay(list(ch).filter(it => isOn(it) && slotOf(it) === s))])
    .filter(([, items]) => items.length);
}

/** Everything equipped, flat, in group order. */
export const equippedOf = ch => equippedGroups(ch).flatMap(([, items]) => items);

/** Everything not equipped, starred first. */
export const packOf = ch => sortForDisplay(list(ch).filter(it => !isOn(it)));

/** Weapons in hand. */
export const equippedWeapons = ch => equippedOf(ch).filter(it => slotOf(it) === 'weapon');

/** What counts toward armor, move, low light and check bonuses: everything
    with no slot (kit, as before), plus whatever is equipped. An unequipped
    weapon, armor piece or Fashion item contributes nothing. */
export const activeGear = ch => list(ch).filter(it => !isEquippable(it) || it.equipped === true);

/** Hands in use by what is equipped (a weapon never takes more than all of them). */
export const handsUsed = ch => equippedWeapons(ch).reduce((n, it) => n + Math.min(handsOf(it), handsAvailable(ch)), 0);

const SAME_IGNORE = new Set(['id', 'qty', 'fav', 'equipped', 'equippedAt', 'onCard', 'history']);

/* Where it came from counts, but only who and how: the hop's time and the
   history are not what makes two potions different. */
const fromKey = it => (it?.from && typeof it.from === 'object' ? `${it.from.name}|${it.from.via}` : '');

/** Are these the same thing, so one stack can hold both? Every field matches
    but equipped, qty, fav, id, the timestamp and the history. A received item
    carries `from`: it stacks only with items from the same name and route, never
    with one the player added themselves. */
export const sameStack = (a, b) => !!a && !!b
  && Object.keys(a).every(k => SAME_IGNORE.has(k) || k === 'from' || JSON.stringify(a[k]) === JSON.stringify(b[k]))
  && Object.keys(b).every(k => SAME_IGNORE.has(k) || k in a)
  && fromKey(a) === fromKey(b);

/* ---- the party pile (S6b B4) ---- */

/* A pile entry's own bookkeeping: how many, when it was added, its document. */
const PILE_IGNORE = new Set(['amount', 'addedAt', 'id', 'sentAt']);
const pileView = x => Object.fromEntries(Object.entries(x || {}).filter(([k]) => !PILE_IGNORE.has(k)));

/**
 * The pile entry a payload stacks onto, or null. Identical in every value but
 * the count, the time and the id (sameStack: history apart, `from` by who and
 * how). Two that differ in anything stay apart: one may be cursed.
 */
export function pileMatch(pile, payload) {
  const want = pileView(payload);
  return (Array.isArray(pile) ? pile : []).find(x => x && sameStack(pileView(x), want)) || null;
}

/** Send one equipped item back to the Pack, merging into a matching stack. */
function putBack(ch, it) {
  const list_ = list(ch);
  const stack = list_.find(x => x !== it && x.equipped !== true && sameStack(x, it));
  if (stack) {
    stack.qty = qtyOf(stack) + qtyOf(it);
    list_.splice(list_.indexOf(it), 1);
    return stack;
  }
  it.equipped = false;
  delete it.equippedAt;
  return it;
}

function describe(it, { equipping, displaced, name }) {
  const gone = displaced.map(d => d.name).join(', ');
  const said = [equipping ? `${it.name} equipped` : `${it.name} put back in the Pack`,
    ...(gone ? [`${gone} went back to the Pack`] : [])].join('. ') + '.';
  const goneWeapons = displaced.filter(d => slotOf(d) === 'weapon').map(d => d.name).join(', ');
  const who = name || 'Someone';
  let swap = null;
  if (slotOf(it) === 'weapon') {
    swap = equipping
      ? `${who} swaps to ${it.name}${goneWeapons ? `, putting away ${goneWeapons}` : ''} (Off-Action)`
      : `${who} puts away ${it.name} (Off-Action)`;
  }
  return { said, swap };
}

/**
 * Equip an item, making room by sending the longest-equipped back to the Pack.
 * @returns {{ ok: boolean, displaced: object[], said: string, swap: string|null }}
 *   `said` is a line for the player; `swap` is the Off-Action line for a weapon
 *   change (to post in a fight), or null.
 */
export function equip(ch, it, { name = '', makeId } = {}) {
  const slot = slotOf(it);
  if (!slot) return { ok: false, displaced: [], said: '', swap: null };
  if (it.equipped === true) return { ok: true, item: it, displaced: [], said: '', swap: null };
  /* Never equip a whole stack: one comes off it, the rest stays in the Pack. */
  if (qtyOf(it) > 1) {
    const one = { ...it };
    delete one.qty;
    one.id = it.id === undefined ? undefined : (makeId ? makeId() : `${it.id}.${nextStamp(ch)}`);
    if (one.id === undefined) delete one.id;
    bumpQty(it, -1);
    list(ch).splice(list(ch).indexOf(it) + 1, 0, one);
    return equip(ch, one, { name, makeId });
  }
  const displaced = [];
  const others = noSlotOf(it) ? [] : list(ch).filter(x => x !== it && isOn(x) && slotOf(x) === slot && !noSlotOf(x));
  if (slot === 'weapon') {
    const cap = handsAvailable(ch);
    const need = Math.min(handsOf(it), cap);
    let used = others.reduce((n, x) => n + handsOf(x), 0);
    for (const x of oldestFirst(ch, others)) {
      if (used + need <= cap) break;
      used -= handsOf(x);
      displaced.push(x);
    }
  } else {
    displaced.push(...others);
  }
  for (const x of displaced) putBack(ch, x);
  it.equipped = true;
  it.equippedAt = nextStamp(ch);
  return { ok: true, item: it, displaced, ...describe(it, { equipping: true, displaced, name }) };
}

/** Put an item back in the Pack. */
export function unequip(ch, it, { name = '' } = {}) {
  if (!it || it.equipped !== true) return { ok: false, displaced: [], said: '', swap: null };
  const held = putBack(ch, it);
  return { ok: true, item: held, displaced: [], ...describe(it, { equipping: false, displaced: [], name }) };
}

/**
 * Bring an old save in line, once. An item that already says `equipped` is left
 * alone; any other is equipped in list order if its slot (or the hands) allow,
 * else it goes to the Pack. `onCard` becomes `fav`. Idempotent.
 */
export function autoEquip(ch) {
  readStatLines(ch);   // a kit's written stat line into its fields, once (S6b A4)
  const items = list(ch);
  for (const it of items) {
    if (it && typeof it === 'object' && it.onCard !== undefined) {
      if (it.onCard) it.fav = true;
      delete it.onCard;
    }
  }
  const cap = handsAvailable(ch);
  let stamp = nextStamp(ch);
  for (const it of items) {
    if (!it || typeof it !== 'object' || typeof it.equipped === 'boolean') continue;
    const slot = slotOf(it);
    const others = noSlotOf(it) ? [] : items.filter(x => x !== it && x?.equipped === true && slotOf(x) === slot && !noSlotOf(x));
    const fits = slot === 'weapon'
      ? others.reduce((n, x) => n + handsOf(x), 0) + Math.min(handsOf(it), cap) <= cap
      : slot !== null && !others.length;
    it.equipped = fits;
    if (fits) it.equippedAt = stamp++;
  }
  return ch;
}

/**
 * The one way anything is added to the Pack: catalogue, custom, gift, party
 * pile, loot, starting kit. Stacks onto a matching unequipped row (same fields
 * apart from equipped / qty / fav / timestamps), else adds a new row with
 * `equipped: false`. `qty` is how many; an item's own `qty` is used when none
 * is given. Returns the row that now holds them.
 */
export function addToPack(ch, item, qty = 1, makeId) {
  item = fromStatLine(item);
  const n = Math.max(1, Math.floor(+qty) > 1 ? Math.floor(+qty) : qtyOf(item));
  const same = list(ch).find(x => x.equipped !== true && sameStack(x, item));
  if (same) { same.qty = qtyOf(same) + n; return same; }
  const it = { ...item, equipped: false };
  delete it.equippedAt;
  if (n > 1) it.qty = n; else delete it.qty;
  if (makeId) it.id = makeId();
  if (!Array.isArray(ch.equipment)) ch.equipment = [];
  ch.equipment.push(it);
  return it;
}

/**
 * Set how many hands there are (1 to 8; 2 is the default and is not stored).
 * Fewer hands than the weapons need sends the longest-equipped back to the Pack.
 * @returns {{ displaced: object[], said: string, swap: string|null }}
 */
export function setHands(ch, n, { name = '' } = {}) {
  const r = Math.round(+n);
  const v = Number.isFinite(r) ? Math.min(8, Math.max(1, r)) : 2;
  const holder = ch.char && typeof ch.char === 'object' ? ch.char : ch;
  if (v === 2) { delete holder.hands; delete ch.hands; } else { holder.hands = v; if (holder !== ch) delete ch.hands; }
  const displaced = [];
  while (handsUsed(ch) > v) {
    const weapons = oldestFirst(ch, equippedWeapons(ch));
    displaced.push(weapons[0]);
    putBack(ch, weapons[0]);
  }
  const gone = displaced.map(d => d.name).join(', ');
  return {
    displaced,
    said: gone ? `${gone} went back to the Pack.` : '',
    swap: gone ? `${name || 'Someone'} puts away ${gone} (Off-Action)` : null,
  };
}

/** Change qty by delta, never below 1. */
export function bumpQty(it, delta) {
  const q = Math.max(1, qtyOf(it) + delta);
  if (q === 1) delete it.qty; else it.qty = q;
  return q;
}

/* ---- giving, taking, and where an item came from (B11c) ----

   One payload on the wire, for both apps: the party pile (`rooms/{CODE}/loot`)
   and a gift (`rooms/{CODE}/gifts`) carry the same fields. Counts travel in
   `amount`. An item that arrives by any hop is marked

     from     { name, uid?, via, at }        the most recent hop
     history  [{ from, to, via, at, qty }]   oldest first, the last 10

   via is 'gift' | 'party' | 'loot' | 'narrator'. Nothing a player adds has
   either field; a player cannot edit them (the editors never touch them). */

export const HOP_CAP = 10;
const VIAS = ['gift', 'party', 'loot', 'narrator'];
const short = (v, n = 60) => String(v ?? '').slice(0, n);

/** A `from` as it may be trusted to be shaped, or null. */
export function cleanFrom(f) {
  if (!f || typeof f !== 'object' || !VIAS.includes(f.via)) return null;
  const name = short(f.name);
  if (!name) return null;
  const out = { name, via: f.via, at: Number.isFinite(+f.at) ? +f.at : 0 };
  if (f.uid) out.uid = short(f.uid, 128);
  return out;
}

/** A history as shaped hops, oldest first, the last HOP_CAP. */
export function cleanHistory(h) {
  if (!Array.isArray(h)) return [];
  return h
    .filter(x => x && typeof x === 'object' && VIAS.includes(x.via))
    .map(x => ({
      from: short(x.from), to: short(x.to), via: x.via,
      at: Number.isFinite(+x.at) ? +x.at : 0,
      qty: Math.max(1, Math.floor(+x.qty) || 1),
    }))
    .slice(-HOP_CAP);
}

const text = v => String(v ?? '');

/**
 * What goes on the wire for `count` of an item (a sheet row of either app, or a
 * pile entry). Every field has a concrete fallback, because Firestore refuses
 * undefined. With `meta` ({ via, fromName, fromUid, toName, at }) this is a new
 * hop: `from` is set and a hop is appended to the history. Without it the
 * provenance is passed along as it is.
 */
export function transferPayload(item, count, meta = null) {
  const it = item || {};
  const amount = Math.max(1, Math.floor(+count) || Math.floor(+it.amount) || qtyOf(it));
  const p = {
    name: text(it.name || 'Item'),
    desc: text(it.desc || it.description || it.flavor || it.notes),
    category: text(it.category || 'gear'),
    notes: text(it.notes),
    flavor: text(it.flavor),
    damage: text(it.damage),
    damageType: text(it.damageType || it.damage_type),
    range: text(it.range),
    check: text(it.check),
    properties: text(it.properties),
    origin: text(it.origin),
    attackBonus: +it.attackBonus || 0,
    critRange: +it.critRange || 20,
    armorRating: +(it.armorRating ?? it.armor) || 0,
    moveMod: +it.moveMod || 0,
    lowlightMod: +it.lowlightMod || 0,
    bulk: Number.isFinite(+it.bulk) && it.bulk !== '' && it.bulk !== null ? +it.bulk : 1,
    amount,
  };
  if (+it.carry > 0) p.carry = +it.carry;   // a bag: what it adds to the Bulk limit
  if (!p.origin) delete p.origin;   // most items have none; the wire carries it only when it is there
  if (it.checkBonus) p.checkBonus = text(it.checkBonus);
  if (it.checkPenalty) p.checkPenalty = text(it.checkPenalty);
  // Armor's catalogue movement penalty (-5 / -10 / -20), read by equipMoveBonus.
  if (parseFloat(it.movePenalty)) p.movePenalty = parseFloat(it.movePenalty);
  let from = cleanFrom(it.from);
  let history = cleanHistory(it.history);
  if (meta && typeof meta === 'object') {
    const via = VIAS.includes(meta.via) ? meta.via : 'gift';
    const at = Number.isFinite(+meta.at) ? +meta.at : Date.now();
    const name = short(meta.fromName || 'Someone');
    from = { name, via, at };
    if (meta.fromUid) from.uid = short(meta.fromUid, 128);
    history = [...history, { from: name, to: short(meta.toName), via, at, qty: amount }].slice(-HOP_CAP);
  }
  if (from) p.from = from;
  if (history.length) p.history = history;
  return p;
}

/** A wire payload as a sheet row. 'phone' is the Companion's shape (flavor,
    armorRating, weapon / armor categories); 'table' is Gaslight's (description,
    armor). Provenance is carried over. */
export function entryFromPayload(p = {}, shape = 'phone') {
  let entry;
  if (shape === 'table') {
    entry = { name: p.name || 'Item', category: p.category || 'gear', description: p.desc || p.flavor || p.notes || '' };
    for (const k of ['damage', 'damageType', 'range', 'check', 'properties', 'notes', 'origin']) if (p[k]) entry[k] = p[k];
    if (p.armorRating) entry.armor = p.armorRating;
    if (p.attackBonus) entry.attackBonus = p.attackBonus;
    if (p.moveMod) entry.moveMod = p.moveMod;
    if (p.lowlightMod) entry.lowlightMod = p.lowlightMod;
    if (p.movePenalty) entry.movePenalty = p.movePenalty;
    if (Number.isFinite(+p.bulk)) entry.bulk = +p.bulk;
    if (+p.carry > 0) entry.carry = +p.carry;
    if (p.checkBonus) entry.checkBonus = p.checkBonus;
    if (p.checkPenalty) entry.checkPenalty = p.checkPenalty;
  } else {
    const cat = p.category || 'gear';
    entry = { name: p.name, category: cat, equipped: false, notes: p.notes || '', flavor: p.flavor || p.desc || '' };
    if (cat === 'weapon') {
      Object.assign(entry, {
        damage: p.damage || '', damageType: p.damageType || '', range: p.range || '',
        check: p.check || '', properties: p.properties || '-',
        attackBonus: p.attackBonus || 0, critRange: p.critRange || 20,
      });
      if (!entry.notes) entry.notes = [p.damage, p.damageType, p.range].filter(Boolean).join(' · ');
    } else if (cat === 'armor') {
      entry.armorRating = p.armorRating || 0;
    }
    if (p.origin) entry.origin = p.origin;
    if (p.moveMod) entry.moveMod = p.moveMod;
    if (p.lowlightMod) entry.lowlightMod = p.lowlightMod;
    if (p.movePenalty) entry.movePenalty = p.movePenalty;
    if (Number.isFinite(+p.bulk)) entry.bulk = +p.bulk; // the Companion's bulk line counts it
    if (+p.carry > 0) entry.carry = +p.carry;
    if (p.checkBonus) entry.checkBonus = p.checkBonus;
    if (p.checkPenalty) entry.checkPenalty = p.checkPenalty;
  }
  const from = cleanFrom(p.from);
  const history = cleanHistory(p.history);
  if (from) entry.from = from;
  if (history.length) entry.history = history;
  return entry;
}

/**
 * Land a transfer on a sheet, through the Pack so it stacks. `opts`: shape
 * ('phone' | 'table'), makeId, count (default the payload's amount), and for a
 * take from the party pile `via: 'party'` (plus fromName, toName), which adds a
 * hop. A payload with no `from` (an older client) starts a new history from its
 * `fromName`; the Narrator's name marks it 'narrator'.
 * @returns the row that now holds them
 */
export function receiveTransfer(ch, payload = {}, opts = {}) {
  const n = Math.max(1, Math.floor(+opts.count) || Math.floor(+payload.amount) || 1);
  let p;
  if (opts.via || !cleanFrom(payload.from)) {
    const narrator = /^(the )?narrator$/i.test(String(payload.fromName || '').trim());
    const via = opts.via || (narrator ? 'narrator' : 'gift');
    const fromName = opts.fromName || (via === 'party' ? 'the party' : narrator ? 'the Narrator' : payload.fromName || 'Someone');
    p = transferPayload(payload, n, {
      via, fromName, fromUid: opts.via ? '' : payload.fromUid, toName: opts.toName ?? ch?.name ?? '', at: opts.at,
    });
  } else {
    p = transferPayload(payload, n);
  }
  return addToPack(ch, entryFromPayload(p, opts.shape), p.amount, opts.makeId);
}

/**
 * Take `count` of an item off the sheet to give it away. An equipped one is
 * put away first (so it is in the Pack, merged into a stack if there is one).
 * Call it after the write succeeded.
 * @returns {{ count: number, said: string, swap: string|null }}
 */
export function detach(ch, item, count, { name = '' } = {}) {
  let row = item;
  let said = '', swap = null;
  const asked = Math.floor(+count) || qtyOf(item);
  if (row.equipped === true) {
    const r = unequip(ch, row, { name });
    row = r.item || row;
    said = r.said; swap = r.swap;
  }
  const have = qtyOf(row);
  const n = Math.min(have, Math.max(1, asked));
  if (n < have) bumpQty(row, -n);
  else list(ch).splice(list(ch).indexOf(row), 1);
  return { count: n, said, swap };
}

/** "from Mara", "from the party", "from the Narrator"; '' when the player
    added it themselves. */
export function fromLabel(it) {
  const f = cleanFrom(it?.from);
  if (!f) return '';
  if (f.via === 'narrator') return 'from the Narrator';
  if (f.via === 'party') return 'from the party';
  return `from ${f.name}`;
}

const VIA_WORD = { gift: 'gift', party: 'party', loot: 'loot', narrator: 'Narrator' };

/** One read-only line per hop, oldest first, for the item's History list. */
export function historyLines(it) {
  return cleanHistory(it?.history).map(h => {
    const date = h.at ? new Date(h.at).toISOString().slice(0, 10) : 'unknown date';
    return `${date}: ${h.from || 'Someone'} to ${h.to || 'someone'}${h.qty > 1 ? `, x${h.qty}` : ''} (${VIA_WORD[h.via]})`;
  });
}

/**
 * A starting kit, the same on the phone and at the table: every item goes in
 * through addToPack (so duplicates stack), then the rows that are new are left
 * "unplaced" and autoEquip wears and wields what the slots and hands allow.
 * @returns the rows that now hold the kit
 */
export function addStartingKit(ch, items, makeId) {
  const before = new Set(list(ch));
  const rows = (items || []).map(it => addToPack(ch, it, 1, makeId));
  for (const r of rows) if (!before.has(r)) delete r.equipped;
  autoEquip(ch);
  return rows;
}
