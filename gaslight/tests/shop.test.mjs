/* The shop (S25, rulings 2026-12-18): prices, haggle, Loyalty, tastes, stock, the room, the counter. */
import { readFileSync } from 'node:fs';
import {
  cleanShop, priceFor, listPrice, buyerOf, loyaltyWith, hagglePct, sellPrice, rollTastes, tastePools, tastesLine,
  filterPool, pickStock, rollEnchanted, rollStock, saleEntry, canCallFavor, PRICE_FLOOR,
} from '../../scripts/check20/shop.js';
import { shopFromRoom, openShop, closeShop, buyFromShop, sellToShop, saveHaggle } from '../../scripts/check20/shoproom.js';
import { mountSection } from '../../scripts/check20/sheet/mount.js';
import { nullHost } from '../../scripts/check20/sheet/host.js';
import '../../scripts/check20/sheet/sections/shop.js';

let pass = 0, fail = 0;
const fails = [];
function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
}
function ok(cond, what) { if (cond) pass++; else { fail++; fails.push(what); } }
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const json = p => JSON.parse(read(p));
const seq = (...xs) => { let i = 0; return () => xs[i++ % xs.length]; };

const armor = json('data/armor.json'), weapons = json('data/weapons.json'), items = json('data/items.json');
const gen = json('data/enchantedgen.json');
const cats = { weapons, armor, items };

/* ---- prices ---- */
const shop = cleanShop({ id: 's1', name: "Mara's", merchant: { name: 'Mara Vell' }, markup: 1,
  favors: [{ kind: 'lineage', value: 'Grazer' }], dislikes: [{ kind: 'class', value: 'Mage' }],
  stock: [{ id: 'r1', item: { name: 'Duster', cost: 100 }, qty: 2 }, { id: 'r2', item: { name: 'Odd', cost: 40 }, qty: 1, price: 70 }] });
const row = shop.stock[0];
is(listPrice(row, shop), 100, 'list price is cost times markup');
is(listPrice(shop.stock[1], shop), 70, 'a row price overrides');
is(listPrice(row, { ...shop, markup: 1.5 }), 150, 'markup scales it');

const plain = { uid: 'u1', loyalty: null };
is(priceFor(row, shop, plain).price, 100, 'nobody special pays list');
is(priceFor(row, shop, { ...plain, lineage: 'Grazer' }).price, 90, 'a liked lineage: 10% off');
is(priceFor(row, shop, { ...plain, classKey: 'mage' }).price, 110, 'a disliked class: 10% more');
is(priceFor(row, shop, { ...plain, loyalty: 2 }).price, 90, 'Loyalty +2: 10% off');
is(priceFor(row, shop, { ...plain, loyalty: -1 }).price, 110, 'Loyalty -1: 10% more');
ok(/will not sell/.test(priceFor(row, shop, { ...plain, loyalty: -3 }).refused), 'Loyalty -3: no sale');
is(priceFor(row, shop, { ...plain, loyalty: 1 }, { favor: true }).price, 70, 'a favor called in: 25% off on top');
is(priceFor(row, shop, { ...plain, loyalty: 5, lineage: 'Grazer' }, { favor: true }).price, 100 * PRICE_FLOOR, 'never below half the list price');
ok(canCallFavor({ loyalty: 1 }) && !canCallFavor({ loyalty: 0 }) && !canCallFavor({ loyalty: null }), 'a favor needs Loyalty 1 or more');

/* ---- haggle ---- */
is(hagglePct(14), 5, 'a Fail: prices up 5%');
is(hagglePct(15), -3, 'one success: 3% off');
is(hagglePct(20), -6, 'two successes: 6% off');
is(hagglePct(35), -15, 'a 35 is five successes: 15% off, the most one haggle gets');
const haggled = cleanShop({ ...shop, haggles: { u1: { pct: -6 } } });
is(priceFor(row, haggled, plain).price, 94, 'the haggle is that player\'s');
is(priceFor(row, haggled, { uid: 'u2', loyalty: null }).price, 100, 'and only theirs');

/* ---- the buyer ---- */
const mara = { name: 'Tess', species: 'Bison', speciesLineage: 'Grazer', classKey: 'tank', wealth: 120, npcs: [{ name: 'mara vell', loyalty: 3 }] };
const b = buyerOf(mara, 'u1');
is([b.lineage, b.classKey, b.wealth], ['Grazer', 'tank', 120], 'the buyer\'s traits and gp');
is(loyaltyWith(mara, shop), 3, 'Loyalty with a contact of the merchant\'s name');
is(loyaltyWith({ npcs: [] }, shop), null, 'no contact, no Loyalty');

/* ---- selling back ---- */
is(sellPrice({ name: 'x', cost: 41 }), 20, 'half the cost, rounded down');
const duster = armor.find(a => a.name === 'Duster');
is(sellPrice({ name: 'Duster' }, cats), Math.floor(duster.cost / 2), 'a row with no cost uses the catalogue');
is(sellPrice({ name: 'Nothing known' }, cats), 0, 'nothing known, nothing paid');

/* ---- tastes ---- */
const pools = tastePools(json('data/species.json'), json('data/classes.json'));
ok(pools.lineages.includes('Grazer') && pools.classes.includes('Mage'), 'the pools are lineages and classes');
for (let i = 0; i < 30; i++) {
  const t = rollTastes(pools);
  const all = [...t.favors, ...t.dislikes].map(x => x.kind + x.value);
  if (t.favors.length < 1 || t.favors.length > 2 || t.dislikes.length > 1 || new Set(all).size !== all.length) { ok(false, 'tastes: 1 or 2 likes, at most 1 dislike, no repeats'); break; }
  if (i === 29) ok(true, 'tastes: 1 or 2 likes, at most 1 dislike, no repeats');
}
is(tastesLine({ favors: [{ value: 'Grazer' }], dislikes: [{ value: 'Mage' }] }), 'Likes Grazer. Dislikes Mage.', 'the tastes line');

/* ---- stock ---- */
const pool = filterPool(cats, { sources: ['armor'], origins: ['Dragon'] });
ok(pool.length === 9 && pool.every(p => p.src === 'armor'), 'a filter: Dragon armor is the nine scale coats');
is(pickStock(pool, 5).length, 1, 'a line counts once when stock is picked');
ok(filterPool(cats, { rarityMax: 'common' }).every(p => !p.item.rarity || p.item.rarity === 'common'), 'rarity at most');
ok(filterPool(cats, { priceMin: 100, priceMax: 200 }).every(p => p.item.cost >= 100 && p.item.cost <= 200), 'a price range');
const e = rollEnchanted(cats, gen, { damageType: 'Fire' }, 100, seq(0.1, 0.4, 0.7, 0.2, 0.9));
ok(e && e.item.enchanted && e.item.cost >= 100, 'a made-up enchanted item costs its base plus the fee');
ok(!/\{[a-z]+\}/.test(e.item.description), 'no fill-in is left unfilled');
const fireish = Array.from({ length: 10 }, () => rollEnchanted(cats, gen, { damageType: 'Fire' }, 100));
ok(fireish.filter(x => /Fire/.test(x.item.description)).length >= 8, 'a Fire theme leans to Fire');
const rows = rollStock(cats, gen, { sources: ['weapons', 'armor', 'items'], count: 6, enchanted: 2 }, { fee: 50 });
is(rows.length, 8, 'rolled stock: six from the catalogues and two enchanted');
ok(rows.every(r => r.id && r.qty === 1 && r.item.name), 'each a row with an id');

/* ---- the room, with a fake Firestore ---- */
function fakeArc(data) {
  const doc = { data };
  const set = (path, v) => {
    const keys = path.split('.');
    let o = doc.data;
    for (const k of keys.slice(0, -1)) o = o[k] ||= {};
    o[keys[keys.length - 1]] = v;
  };
  const apply = upd => { for (const [k, v] of Object.entries(upd)) set(k, JSON.parse(JSON.stringify(v))); };
  return {
    doc, db: {},
    doc_: null,
    doc: (_db, ...p) => p.join('/'),
    updateDoc: async (_ref, upd) => apply(upd),
    runTransaction: async (_db, fn) => fn({ get: async () => ({ data: () => JSON.parse(JSON.stringify(doc.data)) }), update: (_r, upd) => apply(upd) }),
    room: doc,
  };
}
const arc = fakeArc({ gold: 50 });
const opened = await openShop(arc, 'ROOM', shop);
ok(arc.room.data.shop.open && opened.visit, 'opening puts the shop on the room with a visit');
const visit = opened.visit;
let r = await buyFromShop(arc, 'ROOM', { visit, rowId: 'r1', price: 100, party: true });
ok(!r.ok && /party has 50/.test(r.said), 'party gp short: no sale');
r = await buyFromShop(arc, 'ROOM', { visit, rowId: 'r1', price: 40, party: true });
ok(r.ok && arc.room.data.gold === 10 && shopFromRoom(arc.room.data).stock.find(x => x.id === 'r1').qty === 1, 'a party buy takes the gp and one off the stock');
r = await buyFromShop(arc, 'ROOM', { visit, rowId: 'r1', price: 40 });
ok(r.ok && !shopFromRoom(arc.room.data).stock.some(x => x.id === 'r1'), 'the last one leaves the shelf');
r = await buyFromShop(arc, 'ROOM', { visit, rowId: 'r1', price: 40 });
ok(!r.ok && /last one/.test(r.said), 'and nobody else can buy it');
r = await buyFromShop(arc, 'ROOM', { visit: 'old', rowId: 'r2', price: 70 });
ok(!r.ok, 'a stale visit is refused');
r = await saveHaggle(arc, 'ROOM', { visit, uid: 'u1', pct: -6, total: 20, name: 'Tess' });
ok(r.ok && shopFromRoom(arc.room.data).haggles.u1.pct === -6, 'a haggle is saved for that player');
r = await saveHaggle(arc, 'ROOM', { visit, uid: 'u1', pct: -15, total: 35, name: 'Tess' });
ok(!r.ok && /One haggle/.test(r.said), 'one haggle a visit');
r = await sellToShop(arc, 'ROOM', { visit, item: { name: 'Rope', cost: 2, id: 'i9', equipped: true } });
const rope = shopFromRoom(arc.room.data).stock.find(x => x.item.name === 'Rope');
ok(r.ok && rope && rope.item.id === undefined && rope.item.equipped === undefined, 'a sale puts it on the shelf, without the sheet\'s fields');
const last = await closeShop(arc, 'ROOM');
ok(!arc.room.data.shop.open && last.stock.length === 2, 'closing keeps the stock as it sold down');
r = await buyFromShop(arc, 'ROOM', { visit, rowId: 'r2', price: 70 });
ok(!r.ok && /closed/.test(r.said), 'a closed shop sells nothing');

/* ---- the counter, mounted in Node ---- */
const el = { innerHTML: '', classList: { add() { } }, addEventListener() { }, removeEventListener() { } };
const open = cleanShop({ ...shop, open: true, visit: 'v1' });
const ch = { name: 'Tess', speciesLineage: 'Grazer', wealth: 120, npcs: [{ name: 'Mara Vell', loyalty: 1 }], equipment: [], conditions: [] };
mountSection('shop', el, nullHost(ch, { shop: () => ({ shop: open, gold: 30, uid: 'u1' }) }));
ok(el.innerHTML.includes('Duster') && el.innerHTML.includes('<b>85</b> gp'), 'the counter shows each player\'s own price (liked and Loyalty +1)');
ok(el.innerHTML.includes('Haggle') && el.innerHTML.includes('Call in a favor'), 'haggle, and a favor with Loyalty 1');
const el2 = { ...el, innerHTML: '' };
mountSection('shop', el2, nullHost(ch, { shop: () => null }));
ok(/No shop is open/.test(el2.innerHTML), 'no shop open says so');

is(saleEntry({ who: 'Tess', shop, item: { name: 'Duster' }, price: 90, party: true }).text, "Tess buys Duster from Mara Vell for 90 gp, paid from the party gp.", 'the chat card');

/* ---- wired in ---- */
ok(read('gaslight/scripts/main.js').includes("key: 'shop'") && read('gaslight/table.html').includes('id="winShop"'), 'the VTT has a Shop window');
ok(read('gaslight/scripts/dock.js').includes('w.shown'), 'a player sees the Shop button only while a shop is open');
ok(!read('gaslight/scripts/tools.js').includes('shopOpener') && !read('gaslight/scripts/shop.js').includes('data-sh="token"'), 'no merchant token: the shop opens from its window (2026-12-23)');
ok(read('scripts/active-sheet.js').includes('wearShop(data);') && read('companion/active-sheet.html').includes('id="shop-leave"'), 'the Companion has the Shop bar and a Leave button');
ok(read('scripts/firebase.js').includes('runTransaction,'), 'transactions reach the apps');
ok(['scripts/check20/shop.js', 'scripts/check20/shoproom.js', 'scripts/check20/sheet/sections/shop.js', 'styles/sheet/shop.css'].every(f => read('companion/service-worker.js').includes(f)), 'the Companion precaches the shop');
ok(read('gaslight/scripts/generators.js').includes('rollTastes') && read('scripts/narrator.js').includes('genTastes()') && read('scripts/npcGenerator.js').includes('rollNpcTastes()'), 'every NPC generator rolls tastes');
ok(!read('firestore.rules').includes('shop'), 'the Firestore rules are untouched');

console.log(`\n  ${pass} passed, ${fail} failed`);
for (const f of fails) console.log('  FAIL  ' + f);
process.exit(fail ? 1 : 0);
