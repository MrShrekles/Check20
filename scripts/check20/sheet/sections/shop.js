/* The shop counter, the shared section (S25): what a player sees when the
   Narrator opens a shop. Mounted by both apps: the VTT's Shop window
   (gaslight/scripts/shop.js) and the Companion's Shop panel
   (scripts/active-sheet.js).

   It needs one optional host member, `shop()`, which returns null when no
   shop is open, else
     { shop,                 the open shop (shop.js cleanShop)
       gold,                 the party gp
       uid,                  this player's uid (haggles are per player)
       buy(rowId, price, party) -> Promise<{ ok, said, item }>
       sell(item)            -> Promise<{ ok, said }>
       haggle(pct, total)    -> Promise<{ ok, said }> }
   The room writes are scripts/check20/shoproom.js; the prices shop.js. This
   draws them, and changes the player's own sheet (gp, Pack, Loyalty) once
   the room said yes. */

import { registerSection } from '../mount.js';
import { esc } from '../html.js';
import { originTag } from '../origins.js';
import { rowMeta, newItemId } from './inventory.js';
import { addToPack, detach, packOf, qtyOf } from '../../inventory.js';
import { checkTotal } from '../../character.js';
import { checkLabel } from '../../rules.js';
import { disadvantageFrom } from '../../tray.js';
import { wealthOf } from './bio.js';
import {
  buyerOf, loyaltyWith, priceFor, canCallFavor, sellPrice, hagglePct, hasHaggled, haggleLine,
  merchantName, tastesLine, saleEntry, SOURCE_LABEL, FAVOR_CALL_PCT,
} from '../../shop.js';

const ui = { favor: false, selling: false, busy: false, visit: '' };

/** Clears the counter's own state (a new shop, a new character). */
export function resetShopUi() { ui.favor = false; ui.selling = false; ui.busy = false; ui.visit = ''; }

/** The buyer as the prices need them: traits, and Loyalty with this merchant. */
export function buyerFor(ch, shop, uid) {
  const b = buyerOf(ch, uid);
  b.loyalty = loyaltyWith(ch, shop);
  return b;
}

/** The Influence check a haggle rolls. */
export function haggleRoll(ch, shop, done) {
  const dis = disadvantageFrom(ch?.conditions, 'inf');
  return {
    spec: {
      charName: ch.name || 'Unnamed',
      labelBase: 'Haggle',
      label: `Haggle with ${merchantName(shop)} (${checkLabel('inf')})`,
      mod: checkTotal(ch, 'inf'),
      rollType: dis ? 'dis' : 'flat',
      conditions: ch.conditions,
      noteFor: total => { const p = hagglePct(total); return p < 0 ? `${-p}% off this visit` : `prices up ${p}% this visit`; },
    },
    opts: {
      forcedBy: dis,
      actionLabel: 'Haggle',
      checks: { key: 'inf', suggested: ['inf'], whyShort: 'Haggling is', why: 'One haggle a visit. Each success takes 3% off your prices here; a Fail puts them up 5%.' },
      modFor: k => checkTotal(ch, k),
      disFor: k => disadvantageFrom(ch?.conditions, k),
      rolled: msg => done(+msg?.total || 0),
    },
  };
}

/* What the merchant would pay for each thing in the Pack. */
const sellables = (ch, cats) => packOf(ch)
  .map(it => ({ it, price: sellPrice(it, cats) }))
  .filter(x => x.price > 0);

function stockHtml(shop, buyer, ch, gold) {
  if (!shop.stock.length) return '<div class="sempty">Sold out.</div>';
  return shop.stock.map(row => {
    const it = row.item;
    const p = priceFor(row, shop, buyer, { favor: ui.favor });
    const mine = buyer.wealth >= p.price;
    const theirs = gold >= p.price;
    return `
    <div class="gearrow shoprow" data-row="${esc(row.id)}">
      <div class="gearmain">
        <b>${esc(it.name)}</b>
        ${row.qty > 1 ? `<span class="qtyx" title="In stock">×${row.qty}</span>` : ''}
        <span class="feattag">${esc(SOURCE_LABEL[it.src] || it.category || 'Item')}</span>
        ${originTag(it.origin)}
        <span class="shopprice">${p.price !== p.list ? `<s>${p.list}</s> ` : ''}<b>${p.price}</b> gp</span>
      </div>
      <div class="shopmeta">${esc(rowMeta(it))}</div>
      ${p.lines.length ? `<div class="shopwhy">${esc(p.lines.join(' · '))}</div>` : ''}
      ${p.refused
        ? `<div class="shopwhy shoprefused">${esc(p.refused)}</div>`
        : `<div class="shopbuy">
        <button type="button" class="tbbtn" data-buy="own" ${mine && !ui.busy ? '' : 'disabled'}
          title="${mine ? `Pay ${p.price} gp of your own` : `You have ${buyer.wealth} gp`}">Buy</button>
        <button type="button" class="tbbtn" data-buy="party" ${theirs && !ui.busy ? '' : 'disabled'}
          title="${theirs ? `Pay ${p.price} gp from the party gp` : `The party has ${gold} gp`}">Party gp</button>
      </div>`}
    </div>`;
  }).join('');
}

function sellHtml(ch, cats, shop) {
  const list = sellables(ch, cats);
  return `
    <div class="shopsell">
      <div class="shopsub">${esc(merchantName(shop))} pays half what a thing costs.</div>
      ${list.length ? list.map(({ it, price }) => `
        <div class="gearrow shoprow" data-sell="${esc(it.id || it.name)}">
          <div class="gearmain"><b>${esc(it.name)}</b>${qtyOf(it) > 1 ? ` <span class="qtyx">×${qtyOf(it)}</span>` : ''}
            <button type="button" class="tbbtn shopsellbtn" data-sellbtn ${ui.busy ? 'disabled' : ''}>Sell for ${price} gp</button></div>
        </div>`).join('') : '<div class="sempty">Nothing in your Pack they would buy. Put a thing away to sell it.</div>'}
    </div>`;
}

function html(host, ch, api) {
  const { shop, gold, uid } = api;
  if (ui.visit !== shop.visit) { resetShopUi(); ui.visit = shop.visit; }
  const buyer = buyerFor(ch, shop, uid);
  const m = merchantName(shop);
  const haggled = hasHaggled(shop, uid) ? shop.haggles[uid] : null;
  const tastes = tastesLine(shop);
  const cats = { weapons: host.data('weapons'), armor: host.data('armor'), items: host.data('items') };
  const loy = buyer.loyalty;
  return `
  <div class="shophead">
    <div class="shoptitle"><b>${esc(shop.name)}</b>${shop.merchant.name && shop.merchant.name !== shop.name ? ` <span class="shopwho">${esc(shop.merchant.name)}</span>` : ''}</div>
    ${shop.merchant.look ? `<p class="shoplook">${esc(shop.merchant.look)}</p>` : ''}
    ${tastes ? `<p class="shoptastes">${esc(tastes)}</p>` : ''}
  </div>
  <div class="shopstats">
    <span class="invstat"><span class="invlbl">Your gp</span><b>${buyer.wealth}</b></span>
    <span class="invstat"><span class="invlbl">Party gp</span><b>${gold}</b></span>
    <span class="invstat" title="Your Loyalty with ${esc(m)}: a contact of that name in Bio"><span class="invlbl">Loyalty</span><b>${loy === null ? 'none' : (loy > 0 ? '+' : '') + loy}</b></span>
  </div>
  <div class="shopacts">
    ${haggled
      ? `<span class="shopnote">${haggled.pct < 0 ? `Haggled: ${-haggled.pct}% off this visit` : `Haggled badly: ${haggled.pct}% more this visit`}</span>`
      : `<button type="button" class="tbbtn" data-shop="haggle" ${ui.busy ? 'disabled' : ''}
          title="One Influence check a visit: 3% off your prices per success, 5% more on a Fail">Haggle</button>`}
    ${canCallFavor(buyer) ? `<label class="shopfavor" title="Spend 1 Loyalty with ${esc(m)} for ${FAVOR_CALL_PCT}% off your next buy">
      <input type="checkbox" data-shop="favor" ${ui.favor ? 'checked' : ''}> Call in a favor (1 Loyalty)</label>` : ''}
    ${shop.buysBack ? `<button type="button" class="tbbtn${ui.selling ? ' on' : ''}" data-shop="sell">${ui.selling ? 'Buy' : 'Sell'}</button>` : ''}
  </div>
  ${ui.selling ? sellHtml(ch, cats, shop) : stockHtml(shop, buyer, ch, gold)}`;
}

function render(host, el) {
  el.classList?.add('c20-shop');
  // On a phone the Companion's button and row styles live under Inventory's touch root.
  if (host.layout === 'touch') el.classList?.add('c20-shop--touch', 'c20-inv', 'c20-inv--touch');
  let ch = host.getChar();
  const api = () => (typeof host.shop === 'function' ? host.shop() : null);

  const draw = () => {
    ch = host.getChar();
    const a = api();
    if (!a?.shop?.open) { el.innerHTML = '<div class="sempty">No shop is open. The Narrator opens one.</div>'; return; }
    if (!ch) { el.innerHTML = '<div class="sempty">Pick your character to shop.</div>'; return; }
    el.innerHTML = html(host, ch, a);
  };

  const busy = async fn => {
    if (ui.busy) return;
    ui.busy = true; draw();
    try { await fn(); } catch (e) { host.toast('The shop could not be reached. Try again when you are online.'); }
    ui.busy = false; draw();
  };

  const buy = (rowId, party) => busy(async () => {
    const a = api();
    const row = a?.shop?.stock.find(r => r.id === rowId);
    if (!row) return;
    const buyer = buyerFor(ch, a.shop, a.uid);
    const favor = ui.favor && canCallFavor(buyer);
    const p = priceFor(row, a.shop, buyer, { favor });
    if (p.refused) return host.toast(p.refused);
    if (!party && buyer.wealth < p.price) return host.toast(`You have ${buyer.wealth} gp.`);
    const r = await a.buy(row.id, p.price, party);
    if (!r.ok) return host.toast(r.said);
    if (!party) ch.wealth = wealthOf(buyer.wealth - p.price);
    const { src, ...item } = r.item;
    addToPack(ch, item, 1, newItemId);
    if (favor) {
      const c = (ch.npcs || []).find(n => String(n?.name || '').trim().toLowerCase() === merchantName(a.shop).trim().toLowerCase());
      if (c) c.loyalty = Math.max(-5, (Math.round(+c.loyalty) || 0) - 1);
      ui.favor = false;
    }
    host.say(saleEntry({ who: ch.name || 'Someone', shop: a.shop, item, price: p.price, party, favor }));
    host.toast(`${item.name} is in your Pack`);
    host.changed(ch, 'equipment');
  });

  const sell = key => busy(async () => {
    const a = api();
    const it = packOf(ch).find(x => (x.id || x.name) === key);
    if (!it) return;
    const cats = { weapons: host.data('weapons'), armor: host.data('armor'), items: host.data('items') };
    const price = sellPrice(it, cats);
    if (!price) return;
    const r = await a.sell(it);
    if (!r.ok) return host.toast(r.said);
    detach(ch, it, 1, { name: ch.name || '' });
    ch.wealth = wealthOf((+ch.wealth || 0) + price);
    host.say(saleEntry({ who: ch.name || 'Someone', shop: a.shop, item: it, price, sold: true }));
    host.toast(`Sold for ${price} gp`);
    host.changed(ch, 'equipment');
  });

  const haggle = () => {
    const a = api();
    if (!a || hasHaggled(a.shop, a.uid)) return host.toast('One haggle a visit.');
    const shop = a.shop;
    const r = haggleRoll(ch, shop, total => busy(async () => {
      const pct = hagglePct(total);
      const w = await api()?.haggle(pct, total);
      if (!w?.ok) return host.toast(w?.said || 'The shop is closed.');
      host.say({ type: 'note', charName: ch.name || 'Someone', label: 'Haggle', tags: [shop.name], text: haggleLine(ch.name || 'Someone', shop, pct), rolls: [] });
    }));
    host.roll(r.spec, r.opts);
  };

  const onClick = e => {
    const t = e.target;
    const b = t.closest?.('[data-buy]');
    if (b) return buy(b.closest('[data-row]')?.dataset.row, b.dataset.buy === 'party');
    if (t.closest?.('[data-sellbtn]')) return sell(t.closest('[data-sell]')?.dataset.sell);
    const s = t.closest?.('[data-shop]');
    if (!s) return;
    if (s.dataset.shop === 'haggle') return haggle();
    if (s.dataset.shop === 'sell') { ui.selling = !ui.selling; return draw(); }
  };
  const onChange = e => {
    if (e.target.matches?.('[data-shop="favor"]')) { ui.favor = !!e.target.checked; draw(); }
  };

  draw();
  el.addEventListener('click', onClick);
  el.addEventListener('change', onChange);
  return () => {
    el.removeEventListener('click', onClick);
    el.removeEventListener('change', onChange);
  };
}

registerSection('shop', { render });
