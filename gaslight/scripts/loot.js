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
import { transferPayload, entryFromPayload } from '../../scripts/check20/inventory.js';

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

/* Built once, in scripts/check20/inventory.js, and used by the phone as well.
   `count` and `meta` stamp a new hop (see transferPayload); without them the
   item's own `from` and `history` pass along unchanged. */
export const toPayload = (it = {}, count, meta) => transferPayload(it, count, meta);

/** A payload, as a row this app's gear panel understands (`qty` from `amount`,
    `from` and `history` kept). Land it with receiveTransfer. */
export function toGear(p = {}) {
  const entry = entryFromPayload(p, 'table');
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
export async function addToPile(item, count, meta) {
  if (!ready()) return false;
  const a = arc();
  const p = toPayload(item, count, meta);
  const mark = f => (f ? `${f.name}|${f.via}` : '');
  const same = pile.find(x => String(x.name).toLowerCase() === p.name.toLowerCase()
    && String(x.desc || '') === p.desc && mark(x.from) === mark(p.from));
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
 * Take `count` (default one) out of the pile.
 *
 * Out of the pile first, onto the sheet second. The caller does the second
 * half (receiveTransfer with via 'party'), so a narrator taking something for
 * an NPC and a player claiming it onto their character can share this.
 *
 * @returns the payload that was removed, or null if it could not be.
 */
export async function takeFromPile(id, count = 1) {
  if (!ready()) return null;
  const a = arc();
  const item = pile.find(x => x.id === id);
  if (!item) return null;
  const have = Math.max(1, +item.amount || 1);
  const n = Math.min(have, Math.max(1, Math.floor(+count) || 1));
  try {
    if (n >= have) {
      await a.deleteDoc(a.doc(a.db, 'rooms', session.room, 'loot', id));
    } else {
      await a.updateDoc(a.doc(a.db, 'rooms', session.room, 'loot', id), { amount: have - n });
    }
    return { ...item, amount: n };
  } catch (err) {
    console.warn('[gaslight] could not take from the pile:', err);
    toast('Somebody may have taken that already');
    return null;
  }
}

/** Hand an item to one player (`count` of it, default what the item says).
    They are asked before it lands. `via` is 'gift', or 'narrator' for a grant;
    `toName` is for the history line. */
export async function giveTo(uid, item, fromName = '', { count, via = 'gift', toName = '' } = {}) {
  if (!ready() || !uid) return false;
  const a = arc();
  try {
    await a.setDoc(a.doc(a.db, 'rooms', session.room, 'gifts', crypto.randomUUID()), {
      ...toPayload(item, count, {
        via, toName, fromUid: a.uid || '',
        fromName: via === 'narrator' ? 'the Narrator' : String(fromName || 'A player'),
      }),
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

/** Take a gift. The doc goes, so it cannot be applied twice. Returns the
    payload; land it with receiveTransfer. */
export async function acceptGift(gift) {
  await dropGift(gift.id);
  return gift;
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
