/* The open shop on the room document (S25), written once for the VTT and the
   Companion.

     rooms/{CODE}.shop    the shop that is open, or was last (open: false)
     rooms/{CODE}.gold    the party gp, which a buy may spend

   Any signed-in player may write the room document (firestore.rules guards
   only its owner fields), so no rule changes. The Narrator opens and closes;
   players buy, sell and haggle. A buy or a sale is a transaction: the stock
   and the party gp change together or not at all, so two players cannot buy
   the last one. The buyer's own gp and Pack change on their own sheet, after
   the room said yes.

   Firebase is never imported. Every function takes `arc` (window.__arc: db,
   doc, updateDoc, runTransaction) first, as journalroom.js does, so tests
   hand it a fake and the Companion, a classic script, the real one. */

import { cleanShop, cleanItem, newShopId, hasHaggled } from './shop.js';

const roomRef = (arc, room) => arc.doc(arc.db, 'rooms', room);

/** The shop as the room has it, or null. */
export const shopFromRoom = data => (data && data.shop && typeof data.shop === 'object' ? cleanShop(data.shop) : null);

/** Is a shop open in this room? */
export const shopOpen = data => !!shopFromRoom(data)?.open;

/** Open a saved shop to the room: a new visit, so haggles start over. */
export async function openShop(arc, room, shop) {
  const s = cleanShop({ ...shop, open: true, visit: newShopId(), haggles: {} });
  await arc.updateDoc(roomRef(arc, room), { shop: s });
  return s;
}

/** Close the shop. Returns the room's copy as it closed (its stock, as sold
    down), for the Narrator to save back. */
export async function closeShop(arc, room) {
  let last = null;
  await arc.runTransaction(arc.db, async tx => {
    const snap = await tx.get(roomRef(arc, room));
    last = shopFromRoom(snap.data());
    if (last) tx.update(roomRef(arc, room), { 'shop.open': false });
  });
  return last;
}

/** Replace the open shop's setup (the Narrator edited it) and keep the
    visit and its haggles. */
export async function updateOpenShop(arc, room, shop) {
  await arc.runTransaction(arc.db, async tx => {
    const snap = await tx.get(roomRef(arc, room));
    const live = shopFromRoom(snap.data());
    const s = cleanShop({ ...shop, open: !!live?.open, visit: live?.visit || '', haggles: live?.haggles || {} });
    tx.update(roomRef(arc, room), { shop: s });
  });
}

const same = (live, visit) => !!live && live.open && (!visit || live.visit === visit);

/**
 * Buy one of a stock row. `price` is what the buyer was shown; `party` spends
 * the party gp instead of their own.
 * @returns {{ ok, said, item?, gold? }}
 */
export async function buyFromShop(arc, room, { visit, rowId, price, party = false }) {
  let out = { ok: false, said: 'The shop did not answer.' };
  await arc.runTransaction(arc.db, async tx => {
    const snap = await tx.get(roomRef(arc, room));
    const data = snap.data() || {};
    const live = shopFromRoom(data);
    if (!same(live, visit)) { out = { ok: false, said: 'The shop is closed.' }; return; }
    const row = live.stock.find(r => r.id === rowId);
    if (!row || row.qty < 1) { out = { ok: false, said: 'Someone bought the last one.' }; return; }
    const cost = Math.max(0, Math.round(+price || 0));
    const gold = Math.max(0, Math.round(+data.gold || 0));
    if (party && gold < cost) { out = { ok: false, said: `The party has ${gold} gp, not ${cost}.` }; return; }
    const stock = live.stock
      .map(r => (r.id === rowId ? { ...r, qty: r.qty - 1 } : r))
      .filter(r => r.qty > 0);
    const update = { 'shop.stock': stock };
    if (party) update.gold = gold - cost;
    tx.update(roomRef(arc, room), update);
    out = { ok: true, said: '', item: cleanItem(row.item), gold: party ? gold - cost : gold };
  });
  return out;
}

/** Sell an item to the open shop: it joins the stock (one more of a row of the
    same name). The seller's gp is their own sheet's business. */
export async function sellToShop(arc, room, { visit, item }) {
  let out = { ok: false, said: 'The shop did not answer.' };
  await arc.runTransaction(arc.db, async tx => {
    const snap = await tx.get(roomRef(arc, room));
    const live = shopFromRoom(snap.data());
    if (!same(live, visit)) { out = { ok: false, said: 'The shop is closed.' }; return; }
    if (!live.buysBack) { out = { ok: false, said: 'This shop does not buy.' }; return; }
    const it = cleanItem(item);
    const name = String(it.name || '').trim().toLowerCase();
    let stock = live.stock.map(r => ({ ...r }));
    const row = stock.find(r => String(r.item?.name || '').trim().toLowerCase() === name && r.price === undefined);
    if (row) row.qty += 1;
    else stock = [...stock, { id: 'r' + Date.now().toString(36), item: it, qty: 1 }];
    tx.update(roomRef(arc, room), { 'shop.stock': stock });
    out = { ok: true, said: '' };
  });
  return out;
}

/** Write a player's one haggle for this visit. Refused if they already have. */
export async function saveHaggle(arc, room, { visit, uid, pct, total, name }) {
  let out = { ok: false, said: 'The shop did not answer.' };
  await arc.runTransaction(arc.db, async tx => {
    const snap = await tx.get(roomRef(arc, room));
    const live = shopFromRoom(snap.data());
    if (!same(live, visit)) { out = { ok: false, said: 'The shop is closed.' }; return; }
    if (hasHaggled(live, uid)) { out = { ok: false, said: 'One haggle a visit.' }; return; }
    tx.update(roomRef(arc, room), { [`shop.haggles.${uid}`]: { pct: +pct || 0, total: +total || 0, name: String(name || '') } });
    out = { ok: true, said: '' };
  });
  return out;
}
