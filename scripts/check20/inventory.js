/* The inventory, as rules (batch 11b). No DOM, no storage.

   One list, `ch.equipment`. Each item may carry
     equipped    true when it is in hand or worn; false when it is in the Pack
     equippedAt  a counter, so "equipped longest" is a number, not a guess
     fav         starred (the VTT's old `onCard` is the same thing)
     qty         how many, absent meaning 1

   Slots: Hands (ch.hands, default 2; a hefty weapon takes 2, any other weapon
   takes 1), one Armour, one Shield (no hand), one Fashion. Everything else has
   no slot and lives in the Pack.

   Equipping never refuses: what has been equipped longest in the slot goes
   back to the Pack to make room, and the result says which. */

const WEAPON_CATS = new Set(['weapon', 'melee', 'ranged', 'firearm', 'magic']);
const ARMOUR_CATS = new Set(['armor', 'armour', 'shield']);

const catOf = it => String(it?.category || '').trim().toLowerCase();

/** weapon, armour or kit, from the catalogue category and then from what the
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

const HEFTY = /\bhefty\b|\b2[\s-]*hands?\b|\btwo[\s-]*hand(?:ed)?\b/i;

/** Hands a weapon takes: 2 if hefty or "2 Hand", otherwise 1. Not a weapon, 0. */
export function handsOf(it) {
  if (slotOf(it) !== 'weapon') return 0;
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
const SLOT_LABEL = { weapon: 'Weapons', armour: 'Armour', shield: 'Shield', fashion: 'Fashion' };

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

/** What counts toward armour, move, low light and check bonuses: everything
    with no slot (kit, as before), plus whatever is equipped. An unequipped
    weapon, armour piece or Fashion item contributes nothing. */
export const activeGear = ch => list(ch).filter(it => !isEquippable(it) || it.equipped === true);

/** Hands in use by what is equipped (a weapon never takes more than all of them). */
export const handsUsed = ch => equippedWeapons(ch).reduce((n, it) => n + Math.min(handsOf(it), handsAvailable(ch)), 0);

const SAME_IGNORE = new Set(['id', 'qty', 'fav', 'equipped', 'equippedAt', 'onCard']);

/** Are these the same thing, so one stack can hold both? Every field matches
    but equipped, qty, fav, id and the timestamp. */
export const sameStack = (a, b) => !!a && !!b
  && Object.keys(a).every(k => SAME_IGNORE.has(k) || JSON.stringify(a[k]) === JSON.stringify(b[k]))
  && Object.keys(b).every(k => SAME_IGNORE.has(k) || k in a);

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
  const others = list(ch).filter(x => x !== it && isOn(x) && slotOf(x) === slot);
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
    const others = items.filter(x => x !== it && x?.equipped === true && slotOf(x) === slot);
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
