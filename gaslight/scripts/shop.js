/* The Shop window (S25).

   The Narrator's side: saved shops (state.narrator.shops, saved with the
   table, never published), each a merchant, a markup, tastes and stock, set
   by hand or rolled from a filter. Open one to the room and every screen and
   phone in it can shop; close it and the stock that is left is saved back.

   A player's side: the counter, the shared section
   scripts/check20/sheet/sections/shop.js, mounted with the table's host plus
   a `shop()` member. Never forced: the rail shows a Shop button while a shop
   is open, and the window opens, closes and comes back like any other.

   Rules: scripts/check20/shop.js. The room document: shoproom.js. */

import { state } from './state.js';
import { session, isPlayerMode } from './session.js';
import { get, load } from './data.js';
import { esc, toast } from './dom.js';
import { renderIfOpen, closeWin, refreshRail, isOpen, revealWin, setWinTitle } from './dock.js';
import { activeCharacter, sheetChanged } from './sheet.js';
import { tableHost } from './sheethost.js';
import { placeOrBring } from './placement.js';
import { setShopOpener } from './tools.js';
import { mountSection } from '../../scripts/check20/sheet/mount.js';
import '../../scripts/check20/sheet/sections/shop.js';
import { browseHits } from '../../scripts/check20/sheet/sections/inventory.js';
import {
  cleanShop, newShopId, rollStock, rollTastes, tastePools, stockRows, listPrice,
  RARITIES, SOURCE_LABEL, DEFAULT_FEE, merchantName,
} from '../../scripts/check20/shop.js';
import {
  shopFromRoom, openShop, closeShop, updateOpenShop, buyFromShop, sellToShop, saveHaggle,
} from '../../scripts/check20/shoproom.js';

export const SHOP_DATA = ['weapons', 'armor', 'items', 'enchanted', 'enchantedgen', 'species', 'classes', 'damage'];

const arc = () => window.__arc;
const online = () => !!(arc()?.db && session.room);

let live = null;          // the room's shop, as it last said
let gold = 0;             // the party gp
let unsub = null;
let mount = null;

const ui = {
  editing: null,          // a saved shop's id
  search: '',
  src: 'armor',
  filter: { sources: ['weapons', 'armor', 'items'], origin: '', rarityMax: '', priceMin: '', priceMax: '', count: 8, enchanted: 0 },
};

/* ---- saved shops ---- */

const shops = () => {
  if (!state.narrator) state.narrator = { monsterBook: [], tweaks: {} };
  if (!Array.isArray(state.narrator.shops)) state.narrator.shops = [];
  return state.narrator.shops;
};
const saved = id => shops().find(s => s.id === id) || null;
const catalogues = () => ({ weapons: get('weapons') || [], armor: get('armor') || [], items: get('items') || [] });

/** A new shop with a rolled merchant's tastes. */
export function newShop(name = 'New shop') {
  const t = rollTastes(tastePools(get('species'), get('classes')));
  return cleanShop({ id: newShopId(), name, merchant: { name: '', look: '' }, markup: 1, fee: DEFAULT_FEE, ...t, stock: [] });
}

const isLive = s => !!(live?.open && s && live.id === s.id);

/* What the Narrator changed reaches the room too, a beat later. */
let pushTimer = 0;
function edited(s) {
  if (!isLive(s) || !online()) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    updateOpenShop(arc(), session.room, s).catch(err => { console.warn('[gaslight] shop update:', err); toast('The shop could not be updated'); });
  }, 500);
}

/* ---- the room ---- */

export function startShop() {
  stopShop();
  if (!online()) return;
  const a = arc();
  unsub = a.onSnapshot(a.doc(a.db, 'rooms', session.room), snap => {
    const data = snap.data() || {};
    const before = live;
    live = shopFromRoom(data);
    gold = Math.max(0, Math.round(+data.gold || 0));
    const wasOpen = !!before?.open, isOpenNow = !!live?.open;
    if (isPlayerMode()) {
      if (isOpenNow && (!wasOpen || before.visit !== live.visit) && !snap.metadata?.fromCache) {
        toast(`${live.name} is open. The Shop button is on the rail.`);
      }
      if (wasOpen && !isOpenNow) {
        if (isOpen('shop')) toast(`${before.name} closed.`);
        closeWin('shop');
      }
    } else if (live?.open) {
      // The Narrator's saved copy follows the room's stock as it sells down.
      const s = saved(live.id);
      if (s) s.stock = live.stock;
    }
    refreshRail();
    if (isPlayerMode()) setWinTitle('shop', esc(live?.open ? live.name : 'Shop'));
    renderIfOpen('shop');
  }, err => console.warn('[gaslight] shop listener:', err));
}

export function stopShop() {
  if (unsub) { try { unsub(); } catch { /* gone */ } }
  unsub = null;
  live = null;
}

/** The rail shows Shop to a player only while one is open. */
export const shopShown = () => !isPlayerMode() || !!live?.open;

/* ---- the player's counter ---- */

function counterApi() {
  if (!live?.open || !online()) return null;
  const a = arc();
  const visit = live.visit;
  return {
    shop: live, gold, uid: a.uid || '',
    buy: (rowId, price, party) => buyFromShop(a, session.room, { visit, rowId, price, party }),
    sell: item => sellToShop(a, session.room, { visit, item }),
    haggle: (pct, total) => saveHaggle(a, session.room, { visit, uid: a.uid, pct, total, name: activeCharacter()?.name || '' }),
  };
}

function renderCounter(body) {
  if (mount) { mount.unmount(); mount = null; }
  const ch = activeCharacter();
  const el = document.createElement('div');
  body.replaceChildren(el);
  if (!ch) { el.innerHTML = '<div class="sempty">Pick your character to shop.</div>'; return; }
  mount = mountSection('shop', el, { ...tableHost(ch, sheetChanged), shop: counterApi });
}

/* ---- the Narrator's setup ---- */

const opt = (v, label, cur) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(label)}</option>`;
const origins = () => (get('enchantedgen') || []).filter(x => x.type === 'origin').map(x => x.text);
const damageTypes = () => Object.keys(get('damage')?.types || {});

function listHtml() {
  const list = shops();
  return `
  <div class="shopn">
    ${live?.open ? `<div class="shopn-live">Open now: <b>${esc(live.name)}</b>
      <button type="button" class="tbbtn" data-sh="close">Close the shop</button></div>` : ''}
    <div class="shopn-bar"><button type="button" class="tbbtn" data-sh="new">+ New shop</button></div>
    ${list.length ? list.map(s => `
      <div class="gearrow shopn-row" data-id="${esc(s.id)}">
        <div class="gearmain"><b>${esc(s.name)}</b>
          ${s.merchant.name ? `<span class="feattag">${esc(s.merchant.name)}</span>` : ''}
          <span class="feattag">${s.stock.length} for sale</span>
          ${isLive(s) ? '<span class="feattag shopn-open">Open</span>' : ''}</div>
        <div class="shopn-acts">
          ${isLive(s) ? '' : `<button type="button" class="tbbtn" data-sh="open" ${online() ? '' : 'disabled title="Join a room to open a shop"'}>Open to the table</button>`}
          <button type="button" class="tbbtn" data-sh="edit">Edit</button>
        </div>
      </div>`).join('') : '<div class="sempty">No shops yet. A shop is a merchant and what they sell; open one and the table can buy.</div>'}
  </div>`;
}

function tasteRows(s, key, label) {
  const pools = tastePools(get('species'), get('classes'));
  const values = [...pools.lineages.map(v => ['lineage', v]), ...pools.classes.map(v => ['class', v])];
  return `
    <div class="shopn-tastes"><span class="invlbl">${label}</span>
      ${s[key].map((t, i) => `<span class="feattag">${esc(t.value)} <button type="button" class="shopn-x" data-sh="untaste" data-key="${key}" data-i="${i}" title="Remove">×</button></span>`).join('')}
      <select data-sf="addtaste" data-key="${key}"><option value="">+ add</option>
        ${values.map(([k, v]) => `<option value="${esc(k + ':' + v)}">${esc(v)}${k === 'class' ? ' (class)' : ''}</option>`).join('')}</select>
    </div>`;
}

function stockHtml(s) {
  if (!s.stock.length) return '<div class="sempty">Nothing for sale yet. Search below, or roll stock from a filter.</div>';
  return s.stock.map((r, i) => `
    <div class="gearrow shopn-stock" data-i="${i}">
      <div class="gearmain"><b>${esc(r.item.name)}</b>
        <span class="feattag">${esc(SOURCE_LABEL[r.item.src] || r.item.category || 'Item')}</span>
        <span class="shopn-qty">
          <button type="button" data-sh="qtydn" title="One fewer">&minus;</button><b>${r.qty}</b><button type="button" data-sh="qtyup" title="One more">+</button>
        </span>
        <label class="shopn-price" title="Leave empty for the list price (cost times the markup)">
          <input type="number" min="0" data-sf="price" value="${r.price ?? ''}" placeholder="${listPrice({ item: r.item }, s)}"> gp</label>
        <button type="button" class="shopn-x" data-sh="unstock" title="Take it off the shelf">×</button>
      </div>
    </div>`).join('');
}

function editorHtml(s) {
  const f = ui.filter;
  const found = ui.search ? browseHits(get(ui.src) || [], ui.search, 12) : { hits: [], more: 0 };
  return `
  <div class="shopn">
    <div class="shopn-bar">
      <button type="button" class="tbbtn" data-sh="back">&larr; Shops</button>
      ${isLive(s) ? '<span class="feattag shopn-open">Open: changes reach the table</span>' : ''}
    </div>
    <div class="gefields shopn-fields">
      <label>Shop name<input data-sf="name" value="${esc(s.name)}"></label>
      <label>Merchant<input data-sf="merchant" value="${esc(s.merchant.name)}" placeholder="Who keeps it"></label>
      <label class="shopn-wide">Look<textarea data-sf="look" rows="2" placeholder="What they look like, how they talk">${esc(s.merchant.look)}</textarea></label>
      <label>Markup<select data-sf="markup">${[0.5, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 2].map(m => opt(m, `${Math.round(m * 100)}%`, s.markup)).join('')}</select></label>
      <label title="What a made-up enchanted item adds to its base item's cost">Enchanting fee<input type="number" min="0" data-sf="fee" value="${s.fee}"></label>
      <label>Theme: origin<select data-sf="themeOrigin">${opt('', 'None', s.theme.origin)}${origins().map(o => opt(o, o, s.theme.origin)).join('')}</select></label>
      <label>Theme: damage<select data-sf="themeType">${opt('', 'None', s.theme.damageType)}${damageTypes().map(o => opt(o, o, s.theme.damageType)).join('')}</select></label>
      <label class="shopn-check"><input type="checkbox" data-sf="buysBack" ${s.buysBack ? 'checked' : ''}> Buys from players (half price)</label>
    </div>
    <div class="shopn-merch">
      <button type="button" class="tbbtn" data-sh="genmerchant" title="A Shopkeep NPC: a name, a look, and new tastes">Generate merchant</button>
      <button type="button" class="tbbtn" data-sh="retaste">Roll tastes again</button>
      <button type="button" class="tbbtn" data-sh="token" title="A token for the merchant; clicking it opens the shop">Place as token</button>
    </div>
    ${tasteRows(s, 'favors', 'Likes (10% off)')}
    ${tasteRows(s, 'dislikes', 'Dislikes (10% more)')}

    <div class="sblock"><div class="shopn-h">For sale</div>${stockHtml(s)}</div>

    <div class="sblock"><div class="shopn-h">Add by hand</div>
      <div class="shopn-add">
        <select data-sf="src">${['weapons', 'armor', 'items'].map(k => opt(k, SOURCE_LABEL[k], ui.src)).join('')}</select>
        <input data-sf="search" value="${esc(ui.search)}" placeholder="Search by name">
      </div>
      ${found.hits.map((x, i) => `<button type="button" class="pickopt" data-sh="add" data-i="${i}">${esc(x.name)} <span class="feattag">${esc(x.cost ?? '?')} gp</span></button>`).join('')}
    </div>

    <div class="sblock"><div class="shopn-h">Roll stock</div>
      <div class="gefields shopn-fields">
        <span class="shopn-check">${['weapons', 'armor', 'items'].map(k => `<label><input type="checkbox" data-sf="fsrc" value="${k}" ${f.sources.includes(k) ? 'checked' : ''}> ${SOURCE_LABEL[k]}</label>`).join(' ')}</span>
        <label>Origin<select data-sf="forigin">${opt('', 'Any', f.origin)}${origins().map(o => opt(o, o, f.origin)).join('')}</select></label>
        <label>Rarity at most<select data-sf="frarity">${opt('', 'Any', f.rarityMax)}${RARITIES.map(r => opt(r, r, f.rarityMax)).join('')}</select></label>
        <label>Price from<input type="number" min="0" data-sf="fmin" value="${esc(f.priceMin)}"></label>
        <label>to<input type="number" min="0" data-sf="fmax" value="${esc(f.priceMax)}"></label>
        <label>How many<input type="number" min="0" max="40" data-sf="fcount" value="${f.count}"></label>
        <label title="Made-up enchanted items, leaning to the theme">Enchanted<input type="number" min="0" max="12" data-sf="fench" value="${f.enchanted}"></label>
      </div>
      <div class="shopn-bar">
        <button type="button" class="tbbtn" data-sh="roll" title="Throw out what is for sale and roll new stock">Roll new stock</button>
        <button type="button" class="tbbtn" data-sh="rolladd">Roll and add</button>
      </div>
    </div>

    <div class="shopn-bar">
      ${isLive(s) ? '<button type="button" class="tbbtn" data-sh="close">Close the shop</button>'
        : `<button type="button" class="tbbtn" data-sh="open" ${online() ? '' : 'disabled title="Join a room to open a shop"'}>Open to the table</button>`}
      <button type="button" class="tbbtn shopn-del" data-sh="delete">Delete this shop</button>
    </div>
  </div>`;
}

/* A Shopkeep: a name from the generator's tables, a look, and tastes. */
function genMerchant(s) {
  const w = get('worldbuilding') || {};
  const pick = a => (a && a.length ? a[Math.floor(Math.random() * a.length)] : '');
  const n = w.names || {};
  const name = `${pick(n['twenties-first']) || pick(n['victorian-first']) || 'Mara'} ${pick(n['twenties-last']) || pick(n['victorian-last']) || 'Vell'}`.trim();
  const sp = pick(get('species') || []);
  s.merchant.name = name;
  if (!s.name || /^new shop$/i.test(s.name)) s.name = `${name.split(' ')[0]}'s`;
  s.merchant.look = [sp?.name, pick(w.affinities), pick(w.signatureItems) ? `carries ${pick(w.signatureItems)}` : ''].filter(Boolean).join(', ');
  Object.assign(s, rollTastes(tastePools(get('species'), get('classes'))));
}

async function openToTable(s) {
  if (!online()) return toast('Join a room to open a shop');
  try {
    if (live?.open && live.id !== s.id) await closeAndSave();
    const opened = await openShop(arc(), session.room, s);
    live = opened;
    toast(`${s.name} is open to the table`);
  } catch (err) { console.warn('[gaslight] open shop:', err); toast('The shop could not be opened'); }
}

async function closeAndSave() {
  if (!online()) return;
  try {
    const last = await closeShop(arc(), session.room);
    const s = last && saved(last.id);
    if (s) s.stock = last.stock;
    toast(last ? `${last.name} closed. What is left is saved.` : 'No shop was open.');
  } catch (err) { console.warn('[gaslight] close shop:', err); toast('The shop could not be closed'); }
}

function renderSetup(body) {
  const s = ui.editing && saved(ui.editing);
  if (!s) ui.editing = null;
  body.innerHTML = s ? editorHtml(s) : listHtml();
  body.onclick = e => onSetupClick(e, body);
  body.onchange = e => onSetupChange(e, body);
  body.oninput = e => {
    if (e.target.matches('[data-sf="search"]')) {
      ui.search = e.target.value;
      const at = e.target.selectionStart;
      renderSetup(body);
      const box = body.querySelector('[data-sf="search"]');
      if (box) { box.focus(); box.setSelectionRange(at, at); }
    }
  };
}

function onSetupClick(e, body) {
  const b = e.target.closest('[data-sh]');
  if (!b) return;
  const act = b.dataset.sh;
  const row = b.closest('[data-id]');
  const s = ui.editing ? saved(ui.editing) : (row ? saved(row.dataset.id) : null);
  const redraw = () => renderSetup(body);
  switch (act) {
    case 'new': { const n = newShop(); shops().push(n); ui.editing = n.id; return redraw(); }
    case 'edit': ui.editing = row.dataset.id; return redraw();
    case 'back': ui.editing = null; ui.search = ''; return redraw();
    case 'open': return s && openToTable(s).then(redraw);
    case 'close': return closeAndSave().then(redraw);
    case 'delete':
      if (!s || !confirm(`Delete ${s.name}? Its stock goes with it.`)) return;
      if (isLive(s)) return toast('Close the shop first');
      state.narrator.shops = shops().filter(x => x !== s); ui.editing = null; return redraw();
    case 'genmerchant': genMerchant(s); edited(s); return redraw();
    case 'retaste': Object.assign(s, rollTastes(tastePools(get('species'), get('classes')))); edited(s); return redraw();
    case 'untaste': s[b.dataset.key].splice(+b.dataset.i, 1); edited(s); return redraw();
    case 'token': {
      if (!s) return;
      const who = s.merchant.name || s.name;
      placeOrBring(i => i.shopId === s.id, { name: who, shopId: s.id, color: '#b8860b' }, who);
      return;
    }
    case 'add': {
      const hits = browseHits(get(ui.src) || [], ui.search, 12).hits;
      const x = hits[+b.dataset.i];
      if (!x) return;
      s.stock.push(...stockRows([{ src: ui.src, item: x }]));
      edited(s); return redraw();
    }
    case 'roll': case 'rolladd': {
      const f = ui.filter;
      const rows = rollStock(catalogues(), get('enchantedgen') || [], {
        sources: f.sources, origins: f.origin ? [f.origin] : [], rarityMax: f.rarityMax,
        priceMin: f.priceMin, priceMax: f.priceMax, count: f.count, enchanted: f.enchanted,
      }, s);
      s.stock = act === 'roll' ? rows : [...s.stock, ...rows];
      if (!rows.length) toast('Nothing matched that filter');
      edited(s); return redraw();
    }
    case 'qtyup': case 'qtydn': {
      const r = s.stock[+b.closest('[data-i]').dataset.i];
      r.qty = Math.max(0, r.qty + (act === 'qtyup' ? 1 : -1));
      if (!r.qty) s.stock = s.stock.filter(x => x !== r);
      edited(s); return redraw();
    }
    case 'unstock': s.stock.splice(+b.closest('[data-i]').dataset.i, 1); edited(s); return redraw();
    default:
  }
}

function onSetupChange(e, body) {
  const t = e.target;
  const k = t.dataset.sf;
  if (!k) return;
  const s = ui.editing && saved(ui.editing);
  const f = ui.filter;
  const n = v => (v === '' ? '' : Math.max(0, Math.round(+v || 0)));
  switch (k) {
    case 'name': s.name = t.value.trim() || 'Shop'; break;
    case 'merchant': s.merchant.name = t.value.trim(); break;
    case 'look': s.merchant.look = t.value.trim(); break;
    case 'markup': s.markup = +t.value || 1; break;
    case 'fee': s.fee = n(t.value) || 0; break;
    case 'themeOrigin': s.theme.origin = t.value; break;
    case 'themeType': s.theme.damageType = t.value; break;
    case 'buysBack': s.buysBack = t.checked; break;
    case 'addtaste': {
      const [kind, ...rest] = t.value.split(':');
      const value = rest.join(':');
      if (value && !s[t.dataset.key].some(x => x.value === value)) s[t.dataset.key].push({ kind, value });
      break;
    }
    case 'price': {
      const r = s.stock[+t.closest('[data-i]').dataset.i];
      if (t.value === '') delete r.price; else r.price = n(t.value);
      break;
    }
    case 'src': ui.src = t.value; break;
    case 'fsrc': f.sources = [...body.querySelectorAll('[data-sf="fsrc"]:checked')].map(x => x.value); return;
    case 'forigin': f.origin = t.value; return;
    case 'frarity': f.rarityMax = t.value; return;
    case 'fmin': f.priceMin = n(t.value); return;
    case 'fmax': f.priceMax = n(t.value); return;
    case 'fcount': f.count = Math.min(40, n(t.value) || 0); return;
    case 'fench': f.enchanted = Math.min(12, n(t.value) || 0); return;
    default: return;
  }
  if (s) edited(s);
  if (k !== 'name' && k !== 'merchant' && k !== 'look' && k !== 'price') renderSetup(body);
}

/* ---- the window ---- */

export const ensureShop = () => load(...SHOP_DATA, 'worldbuilding');

export function renderShop(body) {
  if (isPlayerMode()) return renderCounter(body);
  if (mount) { mount.unmount(); mount = null; }
  return renderSetup(body);
}

/** The window's title: the open shop's name for a player. */
export const shopTitle = () => (isPlayerMode() && live?.open ? live.name : 'Shop');

/* Clicking a merchant's token: a player opens the shop if it is that one and
   open; the Narrator opens that shop's setup. */
export function initShop() { setShopOpener(openFromToken); }

function openFromToken(it) {
  if (!it?.shopId) return false;
  if (isPlayerMode()) {
    if (!live?.open || live.id !== it.shopId) { toast(`${it.name || merchantName(null)} is not selling right now.`); return true; }
    revealWin('shop');
    return true;
  }
  if (saved(it.shopId)) { ui.editing = it.shopId; revealWin('shop'); renderIfOpen('shop'); return true; }
  return false;
}

/** For tests: what the window thinks the room has. */
export const _shopState = () => ({ live, gold });
