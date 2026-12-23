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

import { toCanonical, withOverride, speciesFeatureKey, speciesSubKey } from './shape.js';
import { ALL_CHECKS, stepKey, isFreeStep, isFreeKey, gainText } from './rules.js';
import { equippedOf, packOf, qtyOf, cleanFrom, cleanHistory, fromLabel, historyLines, equippedGroups, handsAvailable } from './inventory.js';
import { checkTotal, checkGain, movement, lowLight, bulkStatus, countedBags, carryOf } from './character.js';
import { stanceNames, stanceCap } from './stances.js';
import { roundsLeft } from './durations.js';
import { recoveryOf } from './recovery.js';
import { classFeatureList, speciesFeatureList } from './featurelist.js';
import { spellcastingSources, detectCastingCheck, detectNoArmorPenalty } from './detect.js';
import { escHtml } from './cards.js';
import { loyaltyVal, loyaltyText, CONTACT_KINDS } from './loyalty.js';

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
/** Like str, but a cut ends at a whole word with an ellipsis, not mid-word. */
const clip = (v, n) => {
  const s = String(v ?? '').trim();
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1).replace(/\[\[[^\]]*$/, '');   // never leave half a [[1d4]] mark
  const sp = cut.lastIndexOf(' ');
  return `${(sp > n / 2 ? cut.slice(0, sp) : cut).replace(/[\s,;:.]+$/, '')}\u2026`;
};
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
 *
 * `{ full: true, data }` adds one more key, `full`, for the paper sheet: whole
 * feature text, the favourite spells with their detail, progression steps, bio,
 * recovery, contacts. It is for the owner's own print and is never written to a
 * room, so it carries the private notes the wire copy leaves out. Without the
 * option the result is exactly what it always was. `data` is what the page has
 * loaded: { classes, classOpt, species, spells } (classes.json's `classes`,
 * class-new.json's `classes`, species.json's `species`, spells.json).
 */
export function sheetSnapshot(o, opts = {}) {
  const ch = toCanonical(o) || toCanonical({ shape: 1 });
  const r = ch.res;

  const checks = ALL_CHECKS.map(c => {
    const v = ch.checks?.[c.key] || {};
    const mod = num(v.mod), bonus = num(v.bonus), armorBonus = num(v.armorBonus);
    // The shared total, so step grants count here as on both sheets (S1).
    return { key: c.key, label: c.label, total: checkTotal(ch, c.key), mod, bonus, armorBonus, gain: checkGain(ch, c.key) };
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

  const snap = {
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
  /* Bio for the Narrator (S6b A6): the details and the contacts. The
     player's own Notes stay off the wire, as before. Only what is filled in,
     so a sheet with no Bio fingerprints exactly as it did. */
  const bio = {};
  for (const [k, max] of [['age', 40], ['size', 40], ['diet', 60], ['language', 80], ['motivation', 200], ['trinket', 200]]) {
    const v = str(ch[k], max);
    if (v) bio[k] = v;
  }
  if (Object.keys(bio).length) snap.bio = bio;
  const npcs = (Array.isArray(ch.npcs) ? ch.npcs : []).filter(n => isObj(n) && str(n.name, NAME_MAX)).slice(0, 40)
    .map(n => {
      const o = { name: str(n.name, NAME_MAX), loyalty: loyaltyVal(n.loyalty) };
      const note = str(n.notes, LINE_MAX);
      if (note) o.notes = note;
      return o;
    });
  if (npcs.length) snap.npcs = npcs;
  if (opts.full) return { ...snap, full: fullOf(ch, opts.data || {}) };
  /* With the game data loaded, the Narrator's copy lists every feature the
     character has (species, class, the path's and talent's steps held), not
     only the ones the character itself names, and each favourite spell with
     its cost and what it does. Without it, the names as before. */
  if (opts.data && (arr(opts.data.classes).length || isObj(opts.data.classOpt))) {
    const f = fullOf(ch, opts.data);
    if (f.features.length) {
      snap.features = f.features.filter(c => c.name).slice(0, MAX_FEATURES)
        .map(c => ({ name: c.name, summary: str(c.effect, LINE_MAX), tag: str(c.tag, 20) }));
    }
    snap.spells = f.spellList.map(s => ({
      name: s.name,
      summary: str([s.cost ? `${s.cost} Mana` : '', s.effect].filter(Boolean).join(' · '), LINE_MAX),
    }));
  }
  return snap;
}

/**
 * The game data a sheet snapshot reads, from an app's own data lookup
 * (`get(name)`: the table's tableData, the Companion's hostData). Each file
 * may come as the list itself or wrapped the way its JSON file is.
 */
export function sheetDataFrom(get) {
  const g = name => { try { return typeof get === 'function' ? get(name) : null; } catch { return null; } };
  const listOf = (v, key) => (Array.isArray(v) ? v : Array.isArray(v?.[key]) ? v[key] : isObj(v) && key === 'spells' ? Object.values(v) : []);
  const opt = g('class-new');
  return {
    classes: listOf(g('classes'), 'classes'),
    classOpt: isObj(opt?.classes) ? opt.classes : isObj(opt) ? opt : {},
    species: listOf(g('species'), 'species'),
    spells: listOf(g('spells'), 'spells'),
  };
}

/* ---- the paper sheet's extras ---- */

/** XP a bought step costs (the VTT's progression.js has the same number). */
const STEP_COST = 20;
const FULL_TEXT = 1200;
const textOf = d => (Array.isArray(d) ? d.join(' ') : String(d ?? ''));
const arr = v => (Array.isArray(v) ? v : []);
const entryIn = (data, classKey, name) =>
  (name && arr(data.classOpt?.[classKey]).find(e => e?.name === name)) || null;

function fullOf(ch, data) {
  const key = ch.classKey;
  const prog = ch.progression || {};
  const pathE = entryIn(data, key, ch.pathName);
  const talentE = entryIn(data, key, ch.talentName);
  const spEntry = ch.species ? arr(data.species).find(s => s?.name === ch.species) || null : null;
  const classRaw = arr(data.classes).find(c => String(c?.name).toLowerCase() === key)?.features || null;
  const heldAt = (n, i) => !!(prog.pathChecked?.[stepKey(n, i)] || prog.talentChecked?.[stepKey(n, i)]);

  /* Features: species, then class, then the path's and talent's steps held. */
  const cards = [];
  const addCard = c => {
    const f = withOverride(ch, c);
    cards.push({
      tag: c.tag, name: str(f.name, NAME_MAX), effect: str(f.effect, FULL_TEXT), action: str(f.action, 40),
      check: str(f.check, 40), range: str(f.range, 40), damage: str(f.damage, 40),
      damageType: str(f.damageType, 40), duration: str(f.duration, 60),
    });
  };
  let speciesCards = speciesFeatureList(spEntry);
  if (!speciesCards.length) {
    if (isObj(ch.speciesFeature) && ch.speciesFeature.name) speciesCards.push({
      key: speciesFeatureKey(ch.species), name: ch.speciesFeature.name, effect: ch.speciesFeature.effect || ch.speciesFeature.desc || '', tag: 'Species' });
    if (isObj(ch.speciesSubFeature) && ch.speciesSubFeature.name) speciesCards.push({
      key: speciesSubKey(ch.species), name: ch.speciesSubFeature.name, effect: ch.speciesSubFeature.effect || ch.speciesSubFeature.desc || '', tag: 'Species' });
  }
  speciesCards.forEach(addCard);
  classFeatureList(key, classRaw).forEach(addCard);
  for (const [entry, kind, tag, name] of [[pathE, 'path', 'Path', ch.pathName], [talentE, 'talent', 'Talent', ch.talentName]]) {
    if (!name) continue;
    const steps = arr(entry?.[kind]?.steps);
    let any = false;
    steps.forEach((s, i) => {
      if (!(isFreeStep(i, entry.name) || heldAt(entry.name, i))) return;
      any = true;
      addCard({ key: stepKey(entry.name, i), name: s.name, effect: textOf(s.description), action: s.action, check: s.check,
        range: s.range, damage: s.damage, damageType: s.damageType, duration: s.duration, tag });
    });
    if (!any) addCard({ name, effect: textOf(entry?.desc), tag });
  }

  /* Progression: every step of the path and the talent, held or not. */
  const stepsOfEntry = (entry, kind, name, store) => ({
    name: str(name, NAME_MAX),
    steps: arr(entry?.[kind]?.steps).map((s, i) => {
      const k = stepKey(entry.name, i);
      const gain = prog.gains?.[k];
      return {
        i, name: str(s.name, NAME_MAX), action: str(s.action, 40), summary: str(textOf(s.description), LINE_MAX),
        held: !!store?.[k], free: isFreeStep(i, entry.name), gain: gain ? gainText(gain, ch.res?.classRes?.label) : '',
      };
    }),
  });
  const paid = store => Object.entries(store || {}).filter(([k, on]) => on && !isFreeKey(k)).length;
  const xp = num(prog.xp);
  const spent = (paid(prog.pathChecked) + paid(prog.talentChecked)) * STEP_COST;

  /* Spells: the favourites, with what the spell list says about each. */
  const sources = spellcastingSources({
    className: key, classFeatures: classRaw || [], path: pathE, talent: talentE, held: heldAt,
  });
  const cast = detectCastingCheck(sources)?.label || 'Spirit';
  const spellList = (Array.isArray(ch.favoriteSpells) ? ch.favoriteSpells : [])
    .map(s => str(isObj(s) ? s.name : s, NAME_MAX)).filter(Boolean).slice(0, MAX_SPELLS)
    .map(name => {
      const sp = arr(data.spells).find(x => x?.name === name);
      const costs = arr(sp?.effects).map(e => num(e.cost));
      const lo = costs.length ? Math.min(...costs) : 0, hi = costs.length ? Math.max(...costs) : 0;
      const first = arr(sp?.effects)[0];
      return {
        name, origin: str(sp?.origin, 40), cast,
        cost: !sp ? '' : lo === hi ? String(lo) : `${lo} to ${hi}`,
        effect: first ? clip(`${first.intent}: ${first.effect}`, 150) : '', fav: true,
      };
    });

  const gear = it => ({ ...itemOut(it), range: str(it?.range, 40), damageType: str(it?.damageType, 40), origin: str(it?.origin, 80) });
  const r = recoveryOf({ recovery: { ...ch.recovery } });   // a copy: reading never writes to the character
  const bulk = bulkStatus(ch);
  const held = new Set(Array.isArray(ch.conditions) ? ch.conditions : []);
  return {
    checks: ALL_CHECKS.map(c => {
      const mod = num(ch.checks?.[c.key]?.mod), total = checkTotal(ch, c.key);
      return { key: c.key, label: c.label, total, bonus: total - mod };
    }),
    theme: { a1: str(ch.theme?.a1, 20), a2: str(ch.theme?.a2, 20) },
    bio: {
      name: str(ch.name, NAME_MAX), species: str(ch.species, NAME_MAX),
      option: str([ch.speciesLineage, ch.speciesOption].filter(Boolean).join(' / '), NAME_MAX),
      size: str(ch.size, 40), age: str(ch.age, 40), diet: str(ch.diet, 60), language: str(ch.language, 80),
      motivation: str(ch.motivation, 200), trinket: str(ch.trinket, 200), wealth: num(ch.wealth ?? ch.gold),
      notes: str(ch.notes, 4000),
    },
    identity: { class: str(key, 40), path: str(ch.pathName, NAME_MAX), talent: str(ch.talentName, NAME_MAX) },
    features: cards,
    gear: {
      hands: handsAvailable(ch),
      equipped: equippedGroups(ch).map(([label, items]) => [label, items.slice(0, MAX_ITEMS).map(gear)]),
      pack: packOf(ch).slice(0, MAX_ITEMS).map(gear),
    },
    spellList,
    progression: {
      xp, spent, available: xp - spent,
      path: stepsOfEntry(pathE, 'path', ch.pathName, prog.pathChecked),
      talent: stepsOfEntry(talentE, 'talent', ch.talentName, prog.talentChecked),
      customGains: arr(prog.otherGains).map(g => str(g, 160)).filter(Boolean).slice(0, 60),
    },
    recovery: {
      poUses: num(r.poUses ?? r.poUsesMax) || 2, pressOnUsed: num(r.pressOnUsed), longRestUsed: r.longRestUsed === true,
      // what each gives, for the one line on paper (recovery.js words it)
      settings: { poResource: r.poResource, poMana: r.poMana, poArmor: str(r.poArmor, 20), poHeal: str(r.poHeal, 20), poDesc: str(r.poDesc, LINE_MAX), lrResource: str(r.lrResource, 20), lrDesc: str(r.lrDesc, LINE_MAX) },
    },
    // Movement and Low Light as the apps work them out (the class text may free armor's penalty), with the hand-set mods.
    reach: {
      movement: movement(ch, { noArmorPenalty: !!detectNoArmorPenalty(sources) }), lowLight: lowLight(ch),
      moveMod: num(ch.moveMod), lowlightMod: num(ch.lowlightMod),
    },
    stances: { held: stanceNames(ch), cap: stanceCap(ch) },
    condRounds: Object.fromEntries([...held].map(n => [n, roundsLeft(ch, n)]).filter(([, n]) => n > 0)),
    bulk: {
      carried: Math.round(bulk.carried * 10) / 10, limit: bulk.limit,
      bags: countedBags(ch.equipment).map(([e, q]) => ({ name: str(e?.name, NAME_MAX), carry: carryOf(e), qty: q })),
    },
    npcs: arr(ch.npcs).slice(0, 40).map(n => ({
      name: str(n?.name, NAME_MAX), loyalty: num(n?.loyalty), notes: str(n?.notes, LINE_MAX),
      // kind, where they are and what they are: the Loyalty page's own details (S18)
      ...(CONTACT_KINDS.some(k => k[0] === n?.kind) && n.kind !== 'npc' ? { kind: n.kind } : {}),
      location: str(n?.location, 80), origin: str(n?.origin, 80),
    })),
    party: arr(ch.party).slice(0, 12).map(n => ({ name: str(n?.name, NAME_MAX), loyalty: Math.max(0, loyaltyVal(n?.loyalty)) })),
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
export function sheetPublisher({ write, data = null, delay = SHEET_DEBOUNCE_MS, setT = setTimeout, clearT = clearTimeout } = {}) {
  // `data()` gives the game data (sheetDataFrom), so the copy has the full lists.
  const snapOf = o => sheetSnapshot(o, typeof data === 'function' ? { data: data() } : {});
  let last = '', timer = null, pending = null;
  const cancel = () => { if (timer) clearT(timer); timer = null; pending = null; };
  async function run(snap, print) {
    cancel();
    try { await write(snap); last = print; return true; } catch { return false; }
  }
  return {
    note(o) {
      const snap = snapOf(o), print = sheetPrint(snap);
      if (print === last) { cancel(); return false; }
      if (pending === print) return true;
      cancel();
      pending = print;
      timer = setT(() => { run(snap, print); }, delay);
      return true;
    },
    async publishNow(o) {
      const snap = snapOf(o), print = sheetPrint(snap);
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
    bio: isObj(d.bio) ? d.bio : {},
    npcs: Array.isArray(d.npcs) ? d.npcs : [],
  };
}

/** Bio's details in the order the sheet shows them (S6b A6). */
export const SHEET_BIO = [['age', 'Age'], ['size', 'Size'], ['diet', 'Diet'], ['language', 'Language'],
  ['motivation', 'Motivation'], ['trinket', 'Trinket']];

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

function bioHtml(m) {
  const rows = SHEET_BIO.filter(([k]) => m.bio[k]).map(([k, label]) =>
    `<span class="c20-sv-vk">${e(label)}</span><span class="c20-sv-vv">${e(m.bio[k])}</span>`);
  return rows.length ? `<div class="c20-sv-vitals">${rows.join('')}</div>` : '';
}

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
    + group('Bio', null, bioHtml(m), 'Nothing written yet.')
    + group('Loyalty & NPCs', m.npcs.length, names(m.npcs.map(n => ({
      name: n.name,
      summary: [loyaltyText(n.loyalty), n.notes].filter(Boolean).join(' · '),
    }))), 'No contacts.')
    + `</article>`;
}
