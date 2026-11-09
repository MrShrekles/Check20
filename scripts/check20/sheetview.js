/* A read-only copy of a sheet, for the Narrator to look at.

   A player's app writes this to `rooms/{CODE}/sheets/{uid}`; the Narrator's
   two surfaces (the table's Party tab and the phone's Narrator page) read it
   with ONE getDoc when they open it, and draw it with sheetHtml(). Nobody
   listens to it, so a table costs one write per change burst per player and
   one read per look.

   Three things live here so the two apps cannot disagree:

     sheetSnapshot(o)   what goes on the wire. Name, class, the ten checks,
                        vitals, conditions, wealth, XP, the whole equipment
                        list (with who each item came from), and feature and
                        spell NAMES with a line each. No journal, no private
                        notes, no chat, no theme: it is a sheet, not a save.
     sheetPublisher()   when to write it: only when the snapshot differs from
                        the last one written, about ten seconds after the last
                        change, and once when joining.
     sheetHtml(doc)     the page the Narrator reads. Model, then an HTML string,
                        like cards.js. Text from a sheet is escaped: a gifted
                        item can be named anything by whoever sent it.

   Pure apart from the timers the publisher is handed. */

import { toCanonical } from './shape.js';
import { ALL_CHECKS, capCheck } from './rules.js';
import { equippedOf, packOf, qtyOf, cleanFrom, cleanHistory, fromLabel, historyLines } from './inventory.js';
import { escHtml } from './cards.js';

export const SHEET_VERSION = 1;
/** Quiet time after the last change before the copy is written. */
export const SHEET_DEBOUNCE_MS = 10_000;

const NAME_MAX = 80;
const LINE_MAX = 160;
const MAX_ITEMS = 120;
const MAX_HOPS = 6;
const MAX_FEATURES = 60;
const MAX_SPELLS = 100;

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const num = v => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : 0);
const str = (v, n) => String(v ?? '').trim().slice(0, n);
const pair = r => ({ cur: num(r?.current ?? r?.cur), max: num(r?.max) });

function itemOut(it) {
  const o = {
    name: str(it?.name || 'Item', NAME_MAX),
    category: str(it?.category, 24),
    equipped: it?.equipped === true,
    qty: qtyOf(it),
  };
  if (it?.fav) o.fav = true;
  const armor = num(it?.armor ?? it?.armorRating);
  if (armor) o.armor = armor;
  if (it?.damage) o.damage = str(it.damage, 40);
  if (it?.check) o.check = str(it.check, 40);
  if (it?.properties) o.properties = str(it.properties, 80);
  if (it?.hefty === true) o.hefty = true;
  const sum = str(it?.desc || it?.description || it?.effect || it?.flavor || it?.notes, LINE_MAX);
  if (sum) o.summary = sum;
  const from = cleanFrom(it?.from);
  if (from) o.from = from;
  const history = cleanHistory(it?.history).slice(-MAX_HOPS);
  if (history.length) o.history = history;
  return o;
}

/**
 * The read-only copy of a character, either shape. No timestamp: the writer
 * adds `updatedAt`, and the fingerprint is of exactly this.
 */
export function sheetSnapshot(o) {
  const ch = toCanonical(o) || toCanonical({ shape: 1 });
  const r = ch.res;

  const checks = ALL_CHECKS.map(c => {
    const v = ch.checks?.[c.key] || {};
    const mod = num(v.mod), bonus = num(v.bonus), armorBonus = num(v.armorBonus);
    return { key: c.key, label: c.label, total: capCheck(mod + bonus + armorBonus), mod, bonus, armorBonus };
  });

  const features = [];
  const addF = (name, summary) => {
    const n = str(name, NAME_MAX);
    if (n && features.length < MAX_FEATURES && !features.some(f => f.name === n)) features.push({ name: n, summary: str(summary, LINE_MAX) });
  };
  if (isObj(ch.speciesFeature)) addF(ch.speciesFeature.name, ch.speciesFeature.effect || ch.speciesFeature.desc);
  if (isObj(ch.speciesSubFeature)) addF(ch.speciesSubFeature.name, ch.speciesSubFeature.effect || ch.speciesSubFeature.desc);
  addF(ch.pathName, 'Path');
  addF(ch.talentName, 'Talent');
  for (const f of Object.values(isObj(ch.featureOverrides) ? ch.featureOverrides : {})) {
    if (isObj(f) && f.name) addF(f.name, f.effect);
  }

  const spells = (Array.isArray(ch.favoriteSpells) ? ch.favoriteSpells : [])
    .map(s => str(isObj(s) ? s.name : s, NAME_MAX)).filter(Boolean).slice(0, MAX_SPELLS)
    .map(name => ({ name, summary: '' }));

  return {
    v: SHEET_VERSION,
    name: str(ch.name || 'Player', NAME_MAX),
    species: str(ch.species, NAME_MAX),
    classKey: str(ch.classKey, NAME_MAX),
    level: num(ch.level) || 1,
    checks,
    vitals: {
      wounds: pair(r.hp),
      armor: pair(r.armor),
      mana: pair(r.mana),
      classRes: { label: str(r.classRes?.label || 'Resource', 40), ...pair(r.classRes) },
      custom: (Array.isArray(r.custom) ? r.custom : []).slice(0, 20)
        .map(c => ({ name: str(c?.label || c?.name || 'Resource', 40), ...pair(c) })),
    },
    conditions: (Array.isArray(ch.conditions) ? ch.conditions : []).map(c => str(c, 40)).filter(Boolean).slice(0, 40),
    wealth: num(ch.wealth ?? ch.gold),
    xp: num(ch.progression?.xp),
    equipment: (Array.isArray(ch.equipment) ? ch.equipment : []).slice(0, MAX_ITEMS).map(itemOut),
    features,
    spells,
  };
}

/** The fingerprint: the snapshot as a string. Stable, so equal means unchanged. */
export const sheetPrint = snap => JSON.stringify(snap);

/**
 * Decides when the copy is written. `write(snapshot)` does the I/O (and adds
 * the server timestamp); this owns "has it changed" and "wait for quiet".
 *   note(o)   something may have changed: schedule a write if it did
 *   publishNow(o)  write straight away if it differs (joining the room)
 *   reset()   forget what was written (a new room) and drop a waiting write
 * A write that fails is not remembered as written, so the next change retries.
 */
export function sheetPublisher({ write, delay = SHEET_DEBOUNCE_MS, setT = setTimeout, clearT = clearTimeout } = {}) {
  let last = '', timer = null, pending = null;
  const cancel = () => { if (timer) clearT(timer); timer = null; pending = null; };
  async function run(snap, print) {
    cancel();
    try { await write(snap); last = print; return true; } catch { return false; }
  }
  return {
    note(o) {
      const snap = sheetSnapshot(o), print = sheetPrint(snap);
      if (print === last) { cancel(); return false; }
      if (pending === print) return true;
      cancel();
      pending = print;
      timer = setT(() => { run(snap, print); }, delay);
      return true;
    },
    async publishNow(o) {
      const snap = sheetSnapshot(o), print = sheetPrint(snap);
      if (print === last) { cancel(); return false; }
      return run(snap, print);
    },
    reset() { cancel(); last = ''; },
    lastPrint() { return last; },
  };
}

/* ---- the Narrator's view ---- */

/** When the copy was written, in ms, from a Firestore timestamp or a number. */
export function sheetAsOf(doc) {
  const t = doc?.updatedAt;
  if (t && typeof t.toMillis === 'function') return t.toMillis();
  if (t && Number.isFinite(+t.seconds)) return +t.seconds * 1000;
  return Number.isFinite(+t) && +t > 0 ? +t : 0;
}

/** What the view draws, with the inventory already in its three groups. */
export function sheetModel(doc) {
  const d = isObj(doc) ? doc : {};
  const equipment = Array.isArray(d.equipment) ? d.equipment : [];
  const ch = { equipment };
  const received = equipment.filter(it => cleanFrom(it?.from));
  const rest = new Set(received);
  const only = list => list.filter(it => !rest.has(it));
  return {
    name: d.name || 'Player',
    species: d.species || '',
    classKey: d.classKey || '',
    level: d.level || 1,
    asOf: sheetAsOf(d),
    vitals: d.vitals || {},
    conditions: Array.isArray(d.conditions) ? d.conditions : [],
    checks: Array.isArray(d.checks) ? d.checks : [],
    wealth: d.wealth || 0,
    xp: d.xp || 0,
    received,
    equipped: only(equippedOf(ch)),
    pack: only(packOf(ch)),
    features: Array.isArray(d.features) ? d.features : [],
    spells: Array.isArray(d.spells) ? d.spells : [],
  };
}

const e = escHtml;
const cap = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
const meter = (cur, max) => `${num(cur)}/${num(max)}`;

function itemHtml(it, { history = false } = {}) {
  const from = fromLabel(it);
  const qty = it.qty > 1 ? `<span class="c20-sv-qty">x${it.qty}</span>` : '';
  const tag = it.equipped ? '<span class="c20-sv-tag">equipped</span>' : '';
  const badge = from ? `<span class="c20-sv-badge">${e(from)}</span>` : '';
  const detail = [it.damage, it.armor ? `Armor ${it.armor}` : '', it.summary].filter(Boolean).join(' · ');
  const lines = history ? historyLines(it) : [];
  return `<li class="c20-sv-item">`
    + `<span class="c20-sv-iname">${it.fav ? '<span class="c20-sv-fav" title="Favourite">*</span> ' : ''}${e(it.name)}</span>`
    + `${qty}${tag}${badge}`
    + (detail ? `<span class="c20-sv-detail">${e(detail)}</span>` : '')
    + (lines.length ? `<ul class="c20-sv-hist">${lines.map(l => `<li>${e(l)}</li>`).join('')}</ul>` : '')
    + `</li>`;
}

const group = (title, n, body, empty) => `<section class="c20-sv-sec"><h4>${e(title)}${n != null ? ` <small>${n}</small>` : ''}</h4>`
  + (body || `<p class="c20-sv-none">${e(empty)}</p>`) + `</section>`;

/** The page, as an HTML string. Read-only: nothing in it is a control. */
export function sheetHtml(doc) {
  const m = sheetModel(doc);
  const v = m.vitals;
  const when = m.asOf ? new Date(m.asOf).toLocaleString() : 'an unknown time';
  const list = (items, o) => (items.length ? `<ul class="c20-sv-list">${items.map(it => itemHtml(it, o)).join('')}</ul>` : '');

  const vit = [
    ['Wounds', meter(v.wounds?.cur, v.wounds?.max)],
    ['Armor', meter(v.armor?.cur, v.armor?.max)],
    ['Mana', meter(v.mana?.cur, v.mana?.max)],
    [v.classRes?.label || 'Resource', meter(v.classRes?.cur, v.classRes?.max)],
    ...(Array.isArray(v.custom) ? v.custom : []).map(c => [c.name, meter(c.cur, c.max)]),
    ['Wealth', String(num(m.wealth))],
    ['XP', String(num(m.xp))],
  ].map(([k, val]) => `<span class="c20-sv-vk">${e(k)}</span><span class="c20-sv-vv">${e(val)}</span>`).join('');

  const checks = m.checks.map(c => `<span class="c20-sv-check"><b>${e(String(c.total))}</b> ${e(c.label)}</span>`).join('');
  const conds = m.conditions.length
    ? m.conditions.map(c => `<span class="c20-sv-cond">${e(c)}</span>`).join('') : '<span class="c20-sv-none">No conditions</span>';
  const names = items => (items.length
    ? `<ul class="c20-sv-list">${items.map(f => `<li class="c20-sv-item"><span class="c20-sv-iname">${e(f.name)}</span>${f.summary ? `<span class="c20-sv-detail">${e(f.summary)}</span>` : ''}</li>`).join('')}</ul>` : '');

  return `<article class="c20-sv">`
    + `<header class="c20-sv-head"><h3>${e(m.name)}</h3>`
    + `<p>${e([m.species, cap(m.classKey), m.level > 1 ? `Level ${m.level}` : ''].filter(Boolean).join(' · ') || 'No class yet')}</p>`
    + `<p class="c20-sv-asof">As of ${e(when)}. Read-only.</p></header>`
    + `<section class="c20-sv-sec"><h4>Vitals</h4><div class="c20-sv-vitals">${vit}</div><div class="c20-sv-conds">${conds}</div></section>`
    + `<section class="c20-sv-sec"><h4>Checks</h4><div class="c20-sv-checks">${checks}</div></section>`
    + group('Received items', m.received.length, list(m.received, { history: true }), 'Nothing received from anyone.')
    + group('Equipped', m.equipped.length, list(m.equipped), 'Nothing equipped.')
    + group('Pack', m.pack.length, list(m.pack), 'The pack is empty.')
    + group('Features', m.features.length, names(m.features), 'None listed.')
    + group('Spells', m.spells.length, names(m.spells), 'No favourite spells.')
    + `</article>`;
}
