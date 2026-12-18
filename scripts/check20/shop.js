/* The shop (S25, ruled 2026-12-18): prices, stock and the merchant's tastes.

   A shop is the Narrator's: a merchant, a markup, what they favor and
   dislike, and stock. Saved shops live in the Narrator's table; the one that
   is open is `shop` on the room document (shoproom.js), where every phone and
   screen in the room reads it.

     shop: { id, open, visit, name, merchant: { name, look },
             markup (1 = list price), fee (gp an enchantment adds),
             favors: [{ kind: 'lineage'|'species'|'class', value }],
             dislikes: [{ kind, value }],
             buysBack (true: players may sell to it),
             stock: [{ id, item, qty, price? }],
             haggles: { [uid]: { pct, total, name } } }

   One player's price for one row (rulings 2026-12-18):
     list price  the row's own price, else the item's cost, times the markup
     favor       10% off when the merchant favors the buyer's lineage,
                 species or class; 10% more when they dislike it
     haggle      once per player per visit, an Influence check: 3% off per
                 success, 5% more on a Fail
     Loyalty     with a contact of the merchant's name: 5% off per point above
                 0, 10% more per point below 0, no sale at -3 or lower
     a favor     spend 1 Loyalty for 25% off one item
   The changes add up, and the price never drops below half the list price.
   Selling back pays half the item's cost.

   Pure: no DOM, no storage, no network. */

import { successCount } from './dice.js';

export const FAVOR_PCT = 10;
export const HAGGLE_PER_SUCCESS = 3;
export const HAGGLE_FAIL_PCT = 5;
export const LOYALTY_OFF_PER_POINT = 5;
export const LOYALTY_UP_PER_POINT = 10;
export const LOYALTY_REFUSES_AT = -3;
export const FAVOR_CALL_PCT = 25;
export const PRICE_FLOOR = 0.5;
export const SELL_BACK = 0.5;
export const DEFAULT_FEE = 100;
export const SOURCES = ['weapons', 'armor', 'items', 'enchanted'];
export const SOURCE_LABEL = { weapons: 'Weapons', armor: 'Armor', items: 'Items', enchanted: 'Enchanted' };
export const RARITIES = ['common', 'uncommon', 'rare', 'very rare', 'legendary'];

const lc = s => String(s ?? '').trim().toLowerCase();
const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
export const newShopId = (rnd = Math.random) => 's' + Date.now().toString(36) + Math.floor(rnd() * 1e6).toString(36);

/* ---- the shop itself ---- */

/** A shop with every field present, from whatever was saved or sent. */
export function cleanShop(s = {}) {
  const tastes = l => (Array.isArray(l) ? l : [])
    .map(t => ({ kind: ['lineage', 'species', 'class'].includes(t?.kind) ? t.kind : 'lineage', value: String(t?.value || '').trim() }))
    .filter(t => t.value);
  const haggles = {};
  for (const [uid, h] of Object.entries(s.haggles && typeof s.haggles === 'object' ? s.haggles : {})) {
    if (h && Number.isFinite(+h.pct)) haggles[uid] = { pct: +h.pct, total: num(h.total), name: String(h.name || '') };
  }
  return {
    id: String(s.id || ''),
    open: !!s.open,
    visit: String(s.visit || ''),
    name: String(s.name || s.merchant?.name || 'Shop').trim() || 'Shop',
    merchant: { name: String(s.merchant?.name || '').trim(), look: String(s.merchant?.look || '').trim() },
    markup: Math.min(3, Math.max(0.25, num(s.markup, 1) || 1)),
    fee: Math.max(0, Math.round(num(s.fee, DEFAULT_FEE))),
    favors: tastes(s.favors),
    dislikes: tastes(s.dislikes),
    buysBack: s.buysBack !== false,
    theme: { origin: String(s.theme?.origin || ''), damageType: String(s.theme?.damageType || '') },
    stock: (Array.isArray(s.stock) ? s.stock : [])
      .filter(r => r?.item?.name)
      .map(r => {
        const row = { id: String(r.id || ''), item: cleanItem(r.item), qty: Math.max(0, Math.floor(num(r.qty, 1))) };
        if (r.price !== undefined && r.price !== null && r.price !== '' && Number.isFinite(+r.price)) row.price = Math.max(0, Math.round(+r.price));
        return row;
      }),
    haggles,
  };
}

/** An item as it is kept in a shop: no `undefined` anywhere (Firestore refuses it). */
export function cleanItem(it = {}) {
  const out = {};
  for (const [k, v] of Object.entries(it)) {
    if (v === undefined || typeof v === 'function') continue;
    if (k === 'id' || k === 'equipped' || k === 'qty' || k === 'fav' || k === 'from' || k === 'history') continue;
    out[k] = v;
  }
  return out;
}

/** The merchant's name for a line or a Loyalty contact. */
export const merchantName = shop => shop?.merchant?.name || shop?.name || 'the merchant';

/* ---- the merchant's tastes ---- */

/**
 * Favors and dislikes for an NPC, at random: up to two favors and maybe one
 * dislike, each a lineage (a species' group) or a class, never the same twice.
 * `pools` = { lineages: [...], classes: [...] }.
 */
export function rollTastes(pools = {}, rnd = Math.random) {
  const all = [
    ...(pools.lineages || []).map(v => ({ kind: 'lineage', value: String(v) })),
    ...(pools.classes || []).map(v => ({ kind: 'class', value: String(v) })),
  ].filter(t => t.value);
  const bag = [...new Map(all.map(t => [t.kind + ':' + lc(t.value), t])).values()];
  const take = () => (bag.length ? bag.splice(Math.floor(rnd() * bag.length), 1)[0] : null);
  const favors = [];
  const nFav = rnd() < 0.5 ? 1 : 2;
  for (let i = 0; i < nFav; i++) { const t = take(); if (t) favors.push(t); }
  const dislikes = [];
  if (rnd() < 0.6) { const t = take(); if (t) dislikes.push(t); }
  return { favors, dislikes };
}

/** The lineages and classes in the data, for rollTastes. */
export function tastePools(species, classes) {
  const sp = Array.isArray(species) ? species : (species?.species || []);
  const cl = Array.isArray(classes) ? classes : (classes?.classes || []);
  return {
    lineages: [...new Set(sp.map(s => String(s?.lineage || '').trim()).filter(Boolean))],
    classes: [...new Set(cl.map(c => String(c?.name || '').trim()).filter(Boolean))],
  };
}

/** "Likes Grazer, Mage. Dislikes Goblijjin." or ''. */
export function tastesLine(t = {}) {
  const names = l => (l || []).map(x => x.value).join(', ');
  return [t.favors?.length ? `Likes ${names(t.favors)}.` : '', t.dislikes?.length ? `Dislikes ${names(t.dislikes)}.` : '']
    .filter(Boolean).join(' ');
}

const tasteMatches = (t, buyer) => {
  const v = lc(t.value);
  if (t.kind === 'class') return !!v && lc(buyer.classKey) === v;
  if (t.kind === 'species') return !!v && lc(buyer.species) === v;
  return !!v && (lc(buyer.lineage) === v || lc(buyer.species) === v);
};

/* ---- the buyer ---- */

/** What a price cares about in a character (the one shape, shape.js). */
export function buyerOf(ch, uid = '') {
  return {
    uid: String(uid || ''),
    name: String(ch?.name || ''),
    species: String(ch?.species || ''),
    lineage: String(ch?.speciesLineage || ''),
    classKey: String(ch?.classKey || ''),
    wealth: Math.max(0, Math.floor(num(ch?.wealth ?? ch?.gold))),
    loyalty: null,
  };
}

/** This character's Loyalty with the merchant (a contact of that name), or null. */
export function loyaltyWith(ch, shop) {
  const want = lc(merchantName(shop));
  const c = (Array.isArray(ch?.npcs) ? ch.npcs : []).find(n => lc(n?.name) === want);
  return c ? Math.max(-5, Math.min(5, Math.round(num(c.loyalty)))) : null;
}

/* ---- prices ---- */

/** The row's list price: its own, else the item's cost times the markup. */
export function listPrice(row, shop) {
  if (row && row.price !== undefined && row.price !== null && Number.isFinite(+row.price)) return Math.max(0, Math.round(+row.price));
  const cost = Math.max(0, num(row?.item?.cost));
  return Math.max(0, Math.round(cost * (shop?.markup || 1)));
}

/**
 * One buyer's price for one stock row.
 * @param {object} buyer  buyerOf(ch, uid) with `loyalty` set (loyaltyWith)
 * @param {{ favor?: boolean }} opts  favor: spend 1 Loyalty for 25% off
 * @returns {{ price, list, pct, lines: string[], refused: string }}
 */
export function priceFor(row, shop, buyer = {}, opts = {}) {
  const list = listPrice(row, shop);
  const lines = [];
  let pct = 0;
  const add = (p, why) => { if (!p) return; pct += p; lines.push(`${why}: ${p < 0 ? '' : '+'}${p}%`); };
  for (const t of shop?.favors || []) if (tasteMatches(t, buyer)) { add(-FAVOR_PCT, `Likes ${t.value}`); break; }
  for (const t of shop?.dislikes || []) if (tasteMatches(t, buyer)) { add(FAVOR_PCT, `Dislikes ${t.value}`); break; }
  const h = buyer.uid ? shop?.haggles?.[buyer.uid] : null;
  if (h) add(h.pct, 'Haggled');
  let refused = '';
  const loy = buyer.loyalty;
  if (Number.isFinite(loy) && loy !== null) {
    if (loy <= LOYALTY_REFUSES_AT) refused = `${merchantName(shop)} will not sell to you (Loyalty ${loy}).`;
    else if (loy > 0) add(-LOYALTY_OFF_PER_POINT * loy, `Loyalty +${loy}`);
    else if (loy < 0) add(LOYALTY_UP_PER_POINT * -loy, `Loyalty ${loy}`);
  }
  if (opts.favor) add(-FAVOR_CALL_PCT, 'A favor called in');
  const floor = Math.ceil(list * PRICE_FLOOR);
  let price = Math.round(list * (1 + pct / 100));
  if (price < floor) { price = floor; lines.push('Half price is the floor'); }
  return { price: Math.max(0, price), list, pct, lines, refused };
}

/** Can they call in a favor? A contact with the merchant at 1 or more. */
export const canCallFavor = buyer => Number.isFinite(buyer?.loyalty) && buyer.loyalty >= 1;

/** What the merchant pays for an item: half its cost, or its catalogue twin's. */
export function sellPrice(it, catalogues = {}) {
  let cost = num(it?.cost, NaN);
  if (!Number.isFinite(cost)) {
    for (const src of SOURCES) {
      const hit = (catalogues[src] || []).find(x => lc(x?.name) === lc(it?.name));
      if (hit && Number.isFinite(+hit.cost)) { cost = +hit.cost; break; }
    }
  }
  return Number.isFinite(cost) && cost > 0 ? Math.floor(cost * SELL_BACK) : 0;
}

/* ---- haggling ---- */

/** The haggle a check total buys: 3% off per success, 5% more on a Fail. */
export function hagglePct(total) {
  const s = successCount(num(total));
  return s > 0 ? -HAGGLE_PER_SUCCESS * s : HAGGLE_FAIL_PCT;
}

export const hasHaggled = (shop, uid) => !!(uid && shop?.haggles?.[uid]);

/** The chat line for a haggle. */
export function haggleLine(name, shop, pct) {
  return pct < 0
    ? `${name} haggles with ${merchantName(shop)}: ${-pct}% off for this visit.`
    : `${name} haggles with ${merchantName(shop)} and annoys them: prices up ${pct}% for this visit.`;
}

/* ---- stock ---- */

const rarityRank = r => { const i = RARITIES.indexOf(lc(r) || 'common'); return i < 0 ? 0 : i; };

/** Catalogue entries that pass a filter: sources, origins, rarity at most, price range. */
export function filterPool(catalogues = {}, f = {}) {
  const sources = (f.sources?.length ? f.sources : ['weapons', 'armor', 'items']).filter(s => s !== 'enchanted');
  const origins = (f.origins || []).map(lc).filter(Boolean);
  const maxRank = f.rarityMax ? rarityRank(f.rarityMax) : RARITIES.length;
  const lo = num(f.priceMin, 0), hi = f.priceMax === '' || f.priceMax == null ? Infinity : num(f.priceMax, Infinity);
  const out = [];
  for (const src of sources) {
    for (const it of catalogues[src] || []) {
      if (!it?.name || it.npc) continue;
      if (origins.length && !origins.includes(lc(it.origin))) continue;
      if (rarityRank(it.rarity) > maxRank) continue;
      const c = num(it.cost, 0);
      if (c < lo || c > hi) continue;
      out.push({ src, item: it });
    }
  }
  return out;
}

/** `n` different entries from a pool, a line (armor variations) counting once. */
export function pickStock(pool, n, rnd = Math.random) {
  const groups = [];
  const byLine = new Map();
  for (const p of pool) {
    const key = p.item?.line ? p.src + ':' + lc(p.item.line) : '';
    if (key && byLine.has(key)) { byLine.get(key).push(p); continue; }
    const g = [p];
    if (key) byLine.set(key, g);
    groups.push(g);
  }
  const out = [];
  while (out.length < n && groups.length) {
    const g = groups.splice(Math.floor(rnd() * groups.length), 1)[0];
    out.push(g[Math.floor(rnd() * g.length)]);
  }
  return out;
}

/**
 * A made-up enchanted item from data/enchantedgen.json, leaning to a theme
 * ({ origin, damageType }): a base item (of that origin when there are any),
 * an effect, and a price of the base's cost plus the shop's fee.
 */
export function rollEnchanted(catalogues = {}, gen = [], theme = {}, fee = DEFAULT_FEE, rnd = Math.random) {
  const pick = a => (a && a.length ? a[Math.floor(rnd() * a.length)] : null);
  const of = type => (Array.isArray(gen) ? gen : []).filter(x => x?.type === type);
  const texts = type => of(type).map(x => x.text);
  const bases = [...(catalogues.weapons || []), ...(catalogues.armor || []), ...(catalogues.items || [])].filter(x => x?.name && !x.npc);
  const themed = theme.origin ? bases.filter(b => lc(b.origin) === lc(theme.origin)) : [];
  const base = pick(themed.length ? themed : bases);
  if (!base) return null;
  let effects = of('effect');
  if (theme.damageType) { const t = effects.filter(e => /\{type\}/.test(e.text)); if (t.length) effects = t; }
  else if (theme.origin) { const t = effects.filter(e => /\{origin\}/.test(e.text)); if (t.length && rnd() < 0.5) effects = t; }
  const eff = pick(effects);
  const fill = s => String(s || '')
    .replace(/\{type\}/g, theme.damageType || pick(texts('damageType')) || '')
    .replace(/\{origin\}/g, theme.origin || pick(texts('origin')) || '')
    .replace(/\{check\}/g, pick(texts('check')) || '')
    .replace(/\{language\}/g, pick(texts('language')) || '')
    .replace(/\{condition\}/g, pick(texts('condition')) || '')
    .replace(/\{manner\}/g, pick(texts('manner')) || '')
    .replace(/\{transmission\}/g, pick(texts('transmission')) || '');
  const prefix = eff?.prefix || pick(texts('prefix')) || 'Enchanted';
  const effect = fill(eff?.text);
  const item = { ...cleanItem(base), name: `${prefix} ${base.name}`, enchanted: true, cost: Math.max(0, num(base.cost)) + Math.max(0, num(fee)) };
  if (theme.origin) item.origin = theme.origin;
  item.description = [effect, base.description].filter(Boolean).join(' ');
  if (effect) item.notes = effect;
  return { src: 'enchanted', item };
}

/** Rows for a shop from picks, one each, with new ids. */
export function stockRows(picks, qty = 1, rnd = Math.random) {
  return picks.filter(Boolean).map((p, i) => ({
    id: 'r' + Date.now().toString(36) + i + Math.floor(rnd() * 1e5).toString(36),
    item: { ...cleanItem(p.item), src: p.src },
    qty: Math.max(1, Math.floor(num(qty, 1))),
  }));
}

/** Roll stock from a filter: `count` catalogue items plus `enchanted` made-up ones. */
export function rollStock(catalogues, gen, f = {}, shop = {}, rnd = Math.random) {
  const picks = pickStock(filterPool(catalogues, f), Math.max(0, Math.floor(num(f.count, 8))), rnd);
  const ench = [];
  for (let i = 0; i < Math.max(0, Math.floor(num(f.enchanted, 0))); i++) {
    ench.push(rollEnchanted(catalogues, gen, shop.theme || {}, shop.fee ?? DEFAULT_FEE, rnd));
  }
  return stockRows([...picks, ...ench], f.qty || 1, rnd);
}

/* ---- the chat ---- */

/** The chat entry for a sale or a sale back. */
export function saleEntry({ who, shop, item, price, party = false, favor = false, sold = false }) {
  const m = merchantName(shop);
  const text = sold
    ? `${who} sells ${item.name} to ${m} for ${price} gp.`
    : `${who} buys ${item.name} from ${m} for ${price} gp${party ? ', paid from the party gp' : ''}${favor ? ', calling in a favor' : ''}.`;
  return { type: 'note', charName: who, label: sold ? 'Sold' : 'Bought', tags: [shop?.name || 'Shop', `${price} gp`, party ? 'Party gp' : ''].filter(Boolean), text, rolls: [] };
}
