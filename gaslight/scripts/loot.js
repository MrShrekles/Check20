/* The party's pile, as the room really keeps it.

   The first cut of party loot was a list on the board: `state.party.loot`,
   written by the narrator and read by everyone. It worked, and it was the
   wrong pile.

   The companion app already had one, and it is not a list — it is a
   collection, `rooms/{CODE}/loot`, that anyone may add to and anyone may claim
   from, with the gold on the room document itself. A phone that joins the room
   is already reading it. So a second pile on the board meant a table could put
   something down in gaslight and never see it on their phones, which is worse
   than having no pile at all: the loot would look shared and would not be.

   This module is that collection, on this side. The wire format is the
   companion's, copied field for field, because it is already in use and the
   phones are the ones that decide what it means.

     rooms/{CODE}/loot/{id}    an item in the pile, with an `amount`
     rooms/{CODE}/gifts/{id}   one item sent to one player, by `toUid`
     rooms/{CODE}.gold         the purse, on the room document

   **Claiming takes it out of the pile FIRST.** If that write fails nothing
   lands on the sheet, so an item can never be duplicated — and a pile that
   loses something to a crashed browser is recoverable, while a party with two
   of a thing nobody can account for is an argument. The companion does it in
   that order for the same reason. */

import { state } from './state.js';
import { toast } from './dom.js';
import { session, isPlayerMode } from './session.js';

const arc = () => window.__arc;
const ready = () => !!(arc()?.db && session.room);

let pile = [];
let gold = 0;
let unsubs = [];
let onChange = () => { };
let onGift = () => { };

/** main.js points these at the panel and the accept dialog. */
export function initLoot({ changed, gift } = {}) {
  if (changed) onChange = changed;
  if (gift) onGift = gift;
}

/** The pile as the room has it. Empty when there is no room. */
export const sharedLoot = () => pile;
export const partyGold = () => gold;

/** Is the pile the room's, or this table's own copy? The panel says which. */
export const lootLive = () => unsubs.length > 0;

/* ---- the wire format ----

   Every field gets a concrete fallback because Firestore refuses `undefined`,
   and one stray key fails the whole write. */

export function toPayload(it = {}) {
  return {
    name: String(it.name || 'Item'),
    desc: String(it.desc || it.description || it.flavor || it.notes || ''),
    category: String(it.category || 'gear'),
    notes: String(it.notes || ''),
    flavor: String(it.flavor || ''),
    damage: String(it.damage || ''),
    damageType: String(it.damageType || it.damage_type || ''),
    range: String(it.range || ''),
    check: String(it.check || ''),
    properties: String(it.properties || ''),
    attackBonus: +it.attackBonus || 0,
    critRange: +it.critRange || 20,
    /* The companion writes `armorRating`; this app's catalogue calls the same
       number `armor`, and `gearKind()` reads it to tell armour from kit. */
    armorRating: +(it.armorRating ?? it.armor) || 0,
    moveMod: +it.moveMod || 0,
    lowlightMod: +it.lowlightMod || 0,
    bulk: Number.isFinite(+it.bulk) ? +it.bulk : 1,
    // The pile's `amount` is the sheet's `qty`: one field on the wire, read as 1 when missing.
    amount: Math.max(1, Math.round(+it.amount || +it.qty || 1)),
  };
}

/** A payload, as a row this app's gear panel understands. */
export function toGear(p = {}) {
  const entry = {
    name: p.name || 'Item',
    category: p.category || 'gear',
    description: p.desc || p.flavor || p.notes || '',
  };
  for (const k of ['damage', 'damageType', 'range', 'check', 'properties', 'notes']) {
    if (p[k]) entry[k] = p[k];
  }
  if (p.armorRating) entry.armor = p.armorRating;
  if (p.attackBonus) entry.attackBonus = p.attackBonus;
  if (p.moveMod) entry.moveMod = p.moveMod;
  if (p.lowlightMod) entry.lowlightMod = p.lowlightMod;
  if (Number.isFinite(+p.bulk)) entry.bulk = +p.bulk;
  if (+p.amount > 1) entry.qty = Math.round(+p.amount);
  return entry;
}

/* ---- listening ---- */

export function stopLoot() {
  for (const u of unsubs) { try { u(); } catch { /* already gone */ } }
  unsubs = [];
  pile = [];
  gold = 0;
}

/**
 * Watch the pile, the purse and anything sent to this browser.
 *
 * Both sides run this: a narrator needs to see what the table has picked up
 * from their phones as much as a player needs to see what the narrator put
 * down.
 */
export function startLoot() {
  stopLoot();
  if (!ready()) return false;
  const a = arc();

  unsubs.push(a.onSnapshot(
    a.collection(a.db, 'rooms', session.room, 'loot'),
    snap => {
      pile = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      onChange();
    },
    err => console.warn('[gaslight] loot listener:', err),
  ));

  unsubs.push(a.onSnapshot(
    a.doc(a.db, 'rooms', session.room),
    snap => {
      const next = +snap.data()?.gold || 0;
      if (next === gold) return;
      gold = next;
      onChange();
    },
    err => console.warn('[gaslight] gold listener:', err),
  ));

  /* Gifts are per browser, so the query is by uid. Unlike the companion,
     which applies one the moment it arrives, this side asks first — see
     `acceptGift`. An item appearing on your sheet with no warning is a fine
     surprise when somebody hands you a sword and a bad one when it is a
     cursed thing you would have refused. */
  if (a.uid) {
    unsubs.push(a.onSnapshot(
      a.query(a.collection(a.db, 'rooms', session.room, 'gifts'), a.where('toUid', '==', a.uid)),
      snap => {
        for (const ch of snap.docChanges()) {
          if (ch.type !== 'added') continue;
          onGift({ id: ch.doc.id, ...ch.doc.data() });
        }
      },
      err => console.warn('[gaslight] gifts listener:', err),
    ));
  }
  return true;
}

/* ---- writing ---- */

/** Put something in the pile. Stacks onto a matching row rather than adding
    a second one, the way the party panel's own list does. */
export async function addToPile(item) {
  if (!ready()) return false;
  const a = arc();
  const p = toPayload(item);
  const same = pile.find(x => String(x.name).toLowerCase() === p.name.toLowerCase()
    && String(x.desc || '') === p.desc);
  try {
    if (same) {
      await a.updateDoc(a.doc(a.db, 'rooms', session.room, 'loot', same.id),
        { amount: (+same.amount || 1) + p.amount });
    } else {
      await a.setDoc(a.doc(a.db, 'rooms', session.room, 'loot', crypto.randomUUID()),
        { ...p, addedAt: a.serverTimestamp() });
    }
    return true;
  } catch (err) {
    console.warn('[gaslight] could not add to the pile:', err);
    toast('That could not be put in the pile');
    return false;
  }
}

/**
 * Take one out of the pile.
 *
 * Out of the pile first, onto the sheet second. The caller does the second
 * half, so a narrator taking something for an NPC and a player claiming it
 * onto their character can share this.
 *
 * @returns the payload that was removed, or null if it could not be.
 */
export async function takeFromPile(id) {
  if (!ready()) return null;
  const a = arc();
  const item = pile.find(x => x.id === id);
  if (!item) return null;
  try {
    if ((+item.amount || 1) <= 1) {
      await a.deleteDoc(a.doc(a.db, 'rooms', session.room, 'loot', id));
    } else {
      await a.updateDoc(a.doc(a.db, 'rooms', session.room, 'loot', id),
        { amount: (+item.amount || 1) - 1 });
    }
    return { ...item, amount: 1 };
  } catch (err) {
    console.warn('[gaslight] could not take from the pile:', err);
    toast('Somebody may have taken that already');
    return null;
  }
}

/** Hand one item to one player. They are asked before it lands. */
export async function giveTo(uid, item, fromName = '') {
  if (!ready() || !uid) return false;
  const a = arc();
  try {
    await a.setDoc(a.doc(a.db, 'rooms', session.room, 'gifts', crypto.randomUUID()), {
      ...toPayload(item),
      toUid: uid,
      fromUid: a.uid || '',
      fromName: String(fromName || (isPlayerMode() ? 'A player' : 'The narrator')),
      sentAt: a.serverTimestamp(),
    });
    return true;
  } catch (err) {
    console.warn('[gaslight] could not send that:', err);
    toast('That could not be sent');
    return false;
  }
}

/** Done with a gift, whichever way it went. */
async function dropGift(id) {
  if (!ready()) return;
  const a = arc();
  try {
    await a.deleteDoc(a.doc(a.db, 'rooms', session.room, 'gifts', id));
  } catch (err) {
    console.warn('[gaslight] gift cleanup failed:', err);
  }
}

/** Take a gift. The doc goes, so it cannot be applied twice. */
export async function acceptGift(gift) {
  await dropGift(gift.id);
  return toGear(gift);
}

/**
 * Turn a gift down.
 *
 * It goes into the shared pile rather than nowhere. Refusing a sword should
 * not destroy it — somebody still owns it, and the pile is where a thing with
 * no owner lives. The sender is told in the log by whoever called this.
 */
export async function declineGift(gift) {
  await addToPile(gift);
  await dropGift(gift.id);
}

/* ---- the purse ----

   On the room document, not in the pile and not on the board, because that is
   where the companion reads it from. */

export async function setGold(n) {
  if (!ready()) return false;
  const a = arc();
  const next = Math.max(0, Math.round(+n || 0));
  try {
    await a.updateDoc(a.doc(a.db, 'rooms', session.room), { gold: next });
    gold = next;
    onChange();
    return true;
  } catch (err) {
    console.warn('[gaslight] could not set the gold:', err);
    toast('The purse could not be changed');
    return false;
  }
}

export const addGold = by => setGold(gold + Math.round(+by || 0));

/* ---- the table's own copy ----

   Offline there is no room, so there is no shared pile and the table's own
   list in `state.party` is the only one there is. The panel reads whichever is
   real and says which it is showing, rather than pretending an offline list is
   shared with anybody. */

export const localPile = () => state.party?.loot || [];
