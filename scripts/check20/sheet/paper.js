/* The printable character sheet, as a model and then as HTML.

   One design, two forms. Filled prints a real character; Blank prints the same
   pages with empty boxes and ruled lines for pen. Both come from the shared
   snapshot (sheetview.js, `{ full: true }`), so the paper uses the apps' own
   totals, features, inventory split and names, and a rule that changes in
   rules.js changes here with it.

   Sections, in the apps' words and order:
     Play        Checks, Health, Conditions, Recovery
     Features    species, class, path and talent features; Resources; Other Gains
     Inventory   Equipped (Weapons, Armor, Shield, Fashion, Hands), Pack
     Bio         the description fields and Notes
     Spells      the favourites, marked
     Progression Experience, Path steps, Talent steps, Custom Gains
     Loyalty & NPCs   optional
     Rules reference  Conditions, damage tables, Actions (from the data files)

   Nothing here knows about chat, a journal, a party or a room: a paper sheet
   is the character alone. Pure: no DOM, no storage, no network. Text from a
   save is escaped, because a gifted item can be named anything. */

import { sheetSnapshot } from '../sheetview.js';
import { loyaltyText, contactKindLabel } from '../loyalty.js';
import { CHECKS } from '../rules.js';
import { fromLabel } from '../inventory.js';
import { escHtml } from '../cards.js';
import { pressOnLine, longRestLine } from '../recovery.js';
import { originText } from './origins.js';
import { detemplate } from './html.js';
import { ruleFormulas } from '../ruleformulas.js';
import { XP_PER_STEP } from '../steps.js';
import { STANCE_CAP_DEFAULT } from '../stances.js';

/* Game text marks dice as [[1d4]] for the website's roll buttons; paper shows them plain. */
const e = s => escHtml(detemplate(s));
const arr = v => (Array.isArray(v) ? v : []);
const cap = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
const HEX = /^#[0-9a-f]{3,8}$/i;

/* Does Features fit under Play on the first side? (P3, ruled 2026-12-16.) If a
   character's Features would pass the room left, they run onto a third page at
   their normal size, after the two sides. The estimate is measured, not exact:
   a card is a head and some lines of text, two cards across; the room is what
   Play leaves on a Letter page (the shorter one) with the Blank's own four
   boxes in it. Extra Other Gains and Resources rows eat into it as well. */
const FEATURE_LINE_CHARS = 55;
const FEATURE_LINE_MM = 3.4;
const FEATURE_HEAD_MM = 7;
const ROW_MM = 5.5;
export const FEATURES_ROOM_MM = 70;
export function featuresMm(cards, gains = 0, resources = 0) {
  const cardMm = arr(cards).reduce((n, c) => n + FEATURE_HEAD_MM + FEATURE_LINE_MM * Math.max(1, Math.ceil(String(c?.effect || '').length / FEATURE_LINE_CHARS)), 0);
  return cardMm / 2 + ROW_MM * (Math.max(0, gains - 4) + Math.max(0, resources - 4));
}

/** Rows to draw: what there is, then empty ones up to `min`, so there is room to write more. */
const pad = (list, min) => [...list, ...Array.from({ length: Math.max(0, min - list.length) }, () => null)];

/* ---- the model ---- */

/**
 * @param {object|null} ch  a character in any shape the apps keep, or null for Blank
 * @param {{ blank?: boolean, data?: object }} [opts]
 *   data: { classes, classOpt, species, spells, conditions } as the page loaded them
 */
export function paperModel(ch, { blank = false, data = {} } = {}) {
  const snap = sheetSnapshot(blank || !ch ? { shape: 1 } : ch, { full: true, data });
  const f = snap.full;
  const show = v => (blank ? '' : v);
  const vs = v => (blank ? '' : String(v ?? ''));
  const slot = label => arr(f.gear.equipped).find(([l]) => l === label)?.[1] || [];

  const checks = f.checks.map(c => ({ key: c.key, label: c.label, total: vs(c.total), bonus: blank || !c.bonus ? '' : String(c.bonus) }));
  const byKey = Object.fromEntries(checks.map(c => [c.key, c]));
  const v = snap.vitals;
  const pair = p => ({ cur: blank ? '' : String(p?.cur ?? ''), max: blank ? '' : String(p?.max ?? '') });

  /* Blank does the maths on paper (P2): each worked-out box carries its formula
     in small print, from the rules' own constants. A filled sheet holds none. */
  const fm = blank ? ruleFormulas() : {};
  const formula = k => fm[k] || '';

  const condNames = arr(data.conditions).map(c => c?.name).filter(Boolean);
  const held = new Set(blank ? [] : snap.conditions);
  const condList = condNames.length ? condNames : [...held];
  // A small box beside each condition for the rounds left (P1).
  const roundsOf = name => (blank || !f.condRounds[name] ? '' : String(f.condRounds[name]));
  const conditions = condList.map(name => ({ name, on: held.has(name), rounds: roundsOf(name) }));
  for (const name of held) if (!condList.includes(name)) conditions.push({ name, on: true, rounds: roundsOf(name) });

  const rec = f.recovery;
  /* What each rest gives, one line (the rule as written on Blank). No class resource, none named. */
  const resName = blank ? 'class resource' : v.classRes.max > 0 ? v.classRes.label : '';
  const bagText = b => `${b.name} +${b.carry}${b.qty > 1 ? ` x${b.qty}` : ''}`;
  const itemRow = it => it && ({
    name: it.name, qty: it.qty > 1 ? String(it.qty) : '', check: it.check || '', damage: [it.damage, it.damageType].filter(Boolean).join(' '),
    range: it.range || '', properties: it.properties || '', armor: it.armor ? String(it.armor) : '',
    notes: it.summary || '', from: fromLabel(it), origin: originText(it.origin), fav: !!it.fav,
  });
  const rows = (label, min) => pad(blank ? [] : slot(label).map(itemRow), min);

  return {
    blank,
    name: show(snap.name),
    accent: { a1: HEX.test(f.theme.a1) ? f.theme.a1 : '', a2: HEX.test(f.theme.a2) ? f.theme.a2 : '' },
    identity: {
      species: show(f.bio.species), class: show(cap(f.identity.class)),
      path: show(f.identity.path), talent: show(f.identity.talent),
    },
    play: {
      physical: CHECKS.physical.map(c => byKey[c.key]),
      mental: CHECKS.mental.map(c => byKey[c.key]),
      health: [
        { label: 'Wounds', ...pair(v.wounds), formula: formula('wounds') },
        { label: 'Armor', ...pair(v.armor) },
        { label: 'Mana', ...pair(v.mana), formula: formula('mana') },
        { label: blank ? 'Class resource' : v.classRes.label, ...pair(v.classRes) },
      ],
      // Movement and Low Light, with the hand-set bonus beside each.
      reach: [
        { label: 'Movement', total: vs(f.reach.movement), mod: blank || !f.reach.moveMod ? '' : String(f.reach.moveMod), formula: formula('movement') },
        { label: 'Low Light', total: vs(f.reach.lowLight), mod: blank || !f.reach.lowlightMod ? '' : String(f.reach.lowlightMod), formula: formula('lowLight') },
      ],
      conditions,
      recovery: {
        pressOn: { uses: rec.poUses, used: blank ? 0 : rec.pressOnUsed },
        longRest: { used: blank ? false : rec.longRestUsed },
        manaBoxes: 6,
        pressLine: pressOnLine(blank ? undefined : rec.settings, resName),
        restLine: longRestLine(blank ? undefined : rec.settings, resName),
      },
      stance: {
        held: blank ? '' : f.stances.held.join(', '), cap: blank ? '' : String(f.stances.cap),
        hint: blank ? `default ${STANCE_CAP_DEFAULT}` : '',
      },
    },
    features: {
      own: !blank && featuresMm(f.features, f.progression.customGains.length, v.custom.length) > FEATURES_ROOM_MM,
      cards: blank ? [] : f.features,
      resources: pad(blank ? [] : v.custom.map(c => ({ name: c.name, cur: String(c.cur), max: String(c.max) })), 4),
      otherGains: pad(blank ? [] : f.progression.customGains, 4),
    },
    inventory: {
      hands: blank ? '' : String(f.gear.hands),
      bulk: {
        carried: vs(f.bulk.carried), limit: vs(f.bulk.limit), bags: blank ? '' : f.bulk.bags.map(bagText).join(', '),
        formula: [formula('bulk'), formula('hefty')].filter(Boolean).join('. '),
      },
      weapons: rows('Weapons', 4), armour: rows('Armor', 2), shield: rows('Shield', 1), fashion: rows('Fashion', 2),
      pack: pad(blank ? [] : f.gear.pack.map(itemRow), 7),
    },
    spells: pad(blank ? [] : f.spellList, 12),
    progression: {
      xp: { total: blank ? '' : String(f.progression.xp), spent: blank ? '' : String(f.progression.spent), available: blank ? '' : String(f.progression.available) },
      path: blank ? { name: '', steps: [] } : f.progression.path,
      talent: blank ? { name: '', steps: [] } : f.progression.talent,
      customGains: pad(blank ? [] : f.progression.customGains, 6),
    },
    bio: {
      Name: show(f.bio.name), Species: show([f.bio.species, f.bio.option].filter(Boolean).join(', ')), Size: show(f.bio.size),
      Age: show(f.bio.age), Diet: show(f.bio.diet), Language: show(f.bio.language),
      Motivation: show(f.bio.motivation), Trinket: show(f.bio.trinket), Wealth: show(f.bio.wealth ? String(f.bio.wealth) : ''),
      notes: show(f.bio.notes),
    },
    npcs: pad(blank ? [] : f.npcs, 10),
    party: pad(blank ? [] : f.party || [], 6),
  };
}

/* ---- small pieces ---- */

const val = (text, cls = '') => `<span class="ps-val ${cls}">${e(text)}</span>`;
const tick = on => `<span class="ps-tick${on ? ' on' : ''}" aria-hidden="true">${on ? 'X' : ''}</span>`;
const ticks = (n, used) => Array.from({ length: n }, (_, i) => tick(i < used)).join('');
const field = (label, text, cls = '') => `<div class="ps-field ${cls}"><span class="ps-label">${e(label)}</span>${val(text)}</div>`;
const sec = (title, body, cls = '') => `<section class="ps-sec ${cls}"><h2>${e(title)}</h2>${body}</section>`;
const head = cols => `<thead><tr>${cols.map(c => `<th>${e(c)}</th>`).join('')}</tr></thead>`;
const cell = (t, cls = '') => `<td class="${cls}">${e(t ?? '')}</td>`;
const table = (cols, rows, cls = '') => `<table class="ps-table ${cls}">${head(cols)}<tbody>${rows.join('')}</tbody></table>`;
const feat = f => {
  const tags = [f.action, f.check, f.range, f.damage ? `${f.damage} ${f.damageType}`.trim() : '', f.duration].filter(Boolean);
  return `<div class="ps-feature"><div class="ps-fhead"><b>${e(f.name)}</b><span class="ps-ftag">${e(f.tag)}</span></div>`
    + (tags.length ? `<div class="ps-fmeta">${tags.map(t => `<span>${e(t)}</span>`).join('')}</div>` : '')
    + (f.effect ? `<p>${e(f.effect)}</p>` : '') + `</div>`;
};
const blankFeature = tag => `<div class="ps-feature ps-blank"><div class="ps-fhead"><b></b><span class="ps-ftag">${e(tag)}</span></div><div class="ps-lines"><i></i><i></i><i></i></div></div>`;
const gainRows = list => list.map(g => `<li>${g ? e(g) : '&nbsp;'}</li>`).join('');

/* ---- the groups of pages ---- */

/** Each group starts a new printed page. `optional` ones the page lets the player leave out. */
export function paperGroups(m) {
  const P = m.play;
  const check = c => `<tr><th scope="row">${e(c.label)}</th><td>${val(c.total, 'ps-num')}</td><td>${val(c.bonus, 'ps-num')}</td></tr>`;
  const checks = `<div class="ps-two"><table class="ps-table ps-checks"><caption>Physical</caption>${head(['Check', 'Total', 'Bonus'])}<tbody>${P.physical.map(check).join('')}</tbody></table>`
    + `<table class="ps-table ps-checks"><caption>Mental</caption>${head(['Check', 'Total', 'Bonus'])}<tbody>${P.mental.map(check).join('')}</tbody></table></div>`;
  const meter = (label, a, mid, b, formula) => `<div class="ps-meter"><span class="ps-label">${e(label)}</span>${val(a, 'ps-num')}<span class="ps-of">${e(mid)}</span>${val(b, 'ps-num')}`
    + `${formula ? `<span class="ps-formula">${e(formula)}</span>` : ''}</div>`;
  const health = `<div class="ps-health">${P.health.map(h => meter(h.label, h.cur, 'of', h.max, h.formula)).join('')}`
    + `${P.reach.map(r => meter(r.label, r.total, 'ft, bonus', r.mod, r.formula)).join('')}</div>`;
  const conds = P.conditions.length
    ? `<p class="ps-hint">The small box beside a condition is for the rounds left.</p>`
      + `<ul class="ps-conds">${P.conditions.map(c => `<li>${tick(c.on)}<span class="ps-cname">${e(c.name)}</span>${val(c.rounds, 'ps-rounds')}</li>`).join('')}</ul>`
    : `<div class="ps-lines"><i></i><i></i></div>`;
  const R = P.recovery;
  const recovery = `<div class="ps-recovery">`
    + `<div><span class="ps-label">Press On</span><span class="ps-ticks">${ticks(R.pressOn.uses, R.pressOn.used)}</span></div>`
    + `<p class="ps-gives">${e(R.pressLine)}</p>`
    + `<div><span class="ps-label">Long Rest</span><span class="ps-ticks">${ticks(1, R.longRest.used ? 1 : 0)}</span></div>`
    + `<p class="ps-gives">${e(R.restLine)}</p>`
    + `<div><span class="ps-label">Recover Mana</span><span class="ps-ticks">${ticks(R.manaBoxes, 0)}</span></div>`
    + `<div class="ps-stance"><span class="ps-label">Stance held</span>${val(P.stance.held, 'ps-stancevals')}<span class="ps-label">Cap</span>${val(P.stance.cap, 'ps-num ps-cap')}<span class="ps-hint">${e(P.stance.hint)}</span></div></div>`;

  const F = m.features;
  const cards = F.cards.length ? F.cards.map(feat).join('') : ['Species', 'Class', 'Path', 'Talent'].map(blankFeature).join('');
  const resources = table(['Resource', 'Current', 'Max'], F.resources.map(r => `<tr>${cell(r?.name)}${cell(r?.cur, 'ps-c')}${cell(r?.max, 'ps-c')}</tr>`), 'ps-resources');
  const other = `<ul class="ps-gains">${gainRows(F.otherGains)}</ul>`;

  const featuresSec = sec('Features', `<div class="ps-features">${cards}</div>${sec('Other Gains', other, 'ps-sub')}`);
  const play = `<header class="ps-head"><h1>${m.name ? e(m.name) : '<span class="ps-blank-name"></span>'}</h1>`
    + `<div class="ps-ident">${field('Species', m.identity.species)}${field('Class', m.identity.class)}${field('Path', m.identity.path)}${field('Talent', m.identity.talent)}</div></header>`
    /* The checks are short and Health with Conditions is long, so Recovery
       and Resources sit under the checks rather than leaving that column
       empty (S6b follow-up). */
    + sec('Play', `<div class="ps-playgrid"><div>${checks}${sec('Recovery', recovery, 'ps-sub')}${sec('Resources', resources, 'ps-sub')}</div><div>${sec('Health', health, 'ps-sub')}${sec('Conditions', conds, 'ps-sub')}</div></div>`)
    + (F.own ? '' : featuresSec);
  const featuresPage = `<header class="ps-head ps-headmini"><h1>${m.name ? e(m.name) : '<span class="ps-blank-name"></span>'}</h1></header>${featuresSec}`;

  const I = m.inventory;
  /* The Origin column: Pure is left blank, as in the apps. */
  const o = it => cell(it?.origin, 'ps-from');
  const w = it => `<tr>${cell(it?.name)}${cell(it?.check)}${cell(it?.damage)}${cell(it?.range)}${cell(it?.properties)}${o(it)}</tr>`;
  const a = it => `<tr>${cell(it?.name)}${cell(it?.armor, 'ps-c')}${cell(it?.properties)}${o(it)}</tr>`;
  const fa = it => `<tr>${cell(it?.name)}${cell(it?.notes)}${o(it)}</tr>`;
  const p = it => `<tr>${cell(it?.name)}${cell(it?.qty, 'ps-c')}${cell(it?.notes)}${o(it)}${cell(it?.from, 'ps-from')}</tr>`;
  const K = I.bulk;
  const inv = sec('Inventory',
    `<div class="ps-hands"><span class="ps-label">Hands</span>${val(I.hands || '', 'ps-num')}<span class="ps-hint">${I.hands ? '' : 'default 2'}</span>`
    + `<span class="ps-label ps-gap">Bulk</span>${val(K.carried, 'ps-num')}<span class="ps-of">of</span>${val(K.limit, 'ps-num')}`
    + `<span class="ps-label ps-gap">Bags</span>${val(K.bags, 'ps-bagsval')}</div>`
    + (K.formula ? `<p class="ps-formula ps-bulkformula">${e(K.formula)}</p>` : '')
    + sec('Equipped',
      `<h3>Weapons</h3>${table(['Name', 'Check', 'Damage', 'Range', 'Properties', 'Origin'], I.weapons.map(w), 'ps-weapons')}`
      + `<h3>Armor</h3>${table(['Name', 'Armor', 'Properties', 'Origin'], I.armour.map(a))}`
      + `<h3>Shield</h3>${table(['Name', 'Armor', 'Properties', 'Origin'], I.shield.map(a))}`
      + `<h3>Fashion</h3>${table(['Name', 'Notes', 'Origin'], I.fashion.map(fa))}`, 'ps-sub')
    + sec('Pack', table(['Name', 'Count', 'Notes', 'Origin', 'From'], I.pack.map(p), 'ps-pack'), 'ps-sub'));

  const B = m.bio;
  const bio = sec('Bio', `<div class="ps-bio">${['Name', 'Species', 'Size', 'Age', 'Diet', 'Language', 'Motivation', 'Trinket', 'Wealth'].map(k => field(k, B[k])).join('')}</div>`
    + `<div class="ps-field ps-notes"><span class="ps-label">Notes</span><div class="ps-box ps-tall">${e(B.notes)}</div></div>`);

  const s = sp => `<tr>${cell(sp ? '★' : '', 'ps-c')}${cell(sp?.name)}${cell(sp?.origin)}${cell(sp?.cost, 'ps-c')}${cell(sp?.cast)}${cell(sp?.effect)}</tr>`;
  const spells = sec('Spells', table(['Fav', 'Name', 'Origin', 'Cost', 'Check', 'Effect'], m.spells.map(s), 'ps-spells'));

  const X = m.progression;
  const stepRows = (side, label) => {
    const steps = side.steps.length ? side.steps : Array.from({ length: 6 }, () => null);
    return `<h3>${e(label)}${side.name ? `: ${e(side.name)}` : ''}</h3>`
      + table(['Taken', 'Step', 'Action', 'Gain'], steps.map(st => st
        ? `<tr><td class="ps-c">${tick(st.held || st.free)}</td>${cell(`${st.i}. ${st.name}${st.free ? ' (free)' : ''}`)}${cell(st.action)}${cell(st.gain)}</tr>`
        : `<tr><td class="ps-c">${tick(false)}</td>${cell('')}${cell('')}${cell('')}</tr>`));
  };
  const progression = sec('Progression',
    `<div class="ps-xp">${field('Experience', X.xp.total)}${field('Spent', X.xp.spent)}${field('Available', X.xp.available)}</div>`
    + `<p class="ps-hint">${XP_PER_STEP} XP buys the next step. Each bought step also grants +1 to a check, Mana or the class resource.</p>`
    + stepRows(X.path, 'Path steps') + stepRows(X.talent, 'Talent steps')
    + sec('Custom Gains', `<ul class="ps-gains">${gainRows(X.customGains)}</ul>`, 'ps-sub'));

  // A contact's own details, as the Loyalty page has them: what kind, where, and what origin (Pure left blank, as on items).
  const n = r => `<tr>${cell(r?.name)}${cell(r ? contactKindLabel(r.kind) : '', 'ps-from')}${cell(r ? loyaltyText(r.loyalty) : '', 'ps-c')}`
    + `${cell(r?.location)}${cell(r ? originText(r.origin) : '', 'ps-from')}${cell(r?.notes)}</tr>`;
  const member = r => `<tr>${cell(r?.name)}<td class="ps-ticks">${ticks(5, r ? r.loyalty : 0)}</td></tr>`;
  const npcs = sec('Loyalty & NPCs',
    sec('Party', table(['Name', 'Loyalty (0 to 5)'], m.party.map(member), 'ps-party'), 'ps-sub')
    + sec('Contacts', table(['Name', 'Kind', 'Loyalty (-5 to +5)', 'Location', 'Origin', 'Notes'], m.npcs.map(n), 'ps-npcs'), 'ps-sub'));

  return [
    { id: 'play', title: 'Play and Features', html: play },
    { id: 'inventory', title: 'Inventory and Bio', html: inv + bio },
    ...(F.own ? [{ id: 'features', title: 'Features', html: featuresPage }] : []),
    /* Off by default (S6b B7): the sheet is the two sides above. Ticking one
       adds it after them, without a forced page break. */
    { id: 'spells', title: 'Spells', html: spells, optional: true, off: true },
    { id: 'progression', title: 'Progression', html: progression, optional: true, off: true },
    { id: 'npcs', title: 'Loyalty & NPCs', html: npcs, optional: true, off: true },
  ];
}

/* ---- rules reference, from the data files ---- */

const groupBy = (list, keyOf) => {
  const by = new Map();
  for (const x of list) { const k = keyOf(x) || 'Other'; if (!by.has(k)) by.set(k, []); by.get(k).push(x); }
  return [...by];
};
const DAMAGE_ORDER = ['Physical', 'Elemental', 'Realm', 'Other'];

/**
 * @param {{ conditions?: object[], damage?: object, actions?: object[], glossary?: object[] }} d
 *   conditions.json, damage.json, the phone's REF_ACTIONS (or null), glossary.json
 * @returns {{ id: string, title: string, html: string, optional: true }[]}
 */
export function referenceGroups(d = {}) {
  const out = [];

  const conds = arr(d.conditions);
  if (conds.length) {
    out.push({ id: 'ref-conditions', ref: true, off: true, title: 'Conditions', optional: true, html: sec('Conditions',
      groupBy(conds, c => c.category).map(([cat, list]) => `<h3>${e(cat)}</h3>`
        + table(['Condition', 'Effect', 'Duration'], list.map(c => `<tr>${cell(c.name, 'ps-strong')}${cell(c.effect)}${cell(c.duration)}</tr>`), 'ps-ref')).join('')) });
  }

  const types = d.damage?.types || {};
  const pairs = Object.entries(types);
  if (pairs.length) {
    const cats = groupBy(pairs, ([, t]) => t.category);
    cats.sort((a, b) => (DAMAGE_ORDER.indexOf(a[0]) + 1 || 99) - (DAMAGE_ORDER.indexOf(b[0]) + 1 || 99));
    out.push({ id: 'ref-damage', ref: true, off: true, title: 'Damage tables', optional: true, html: sec('Damage tables',
      (d.damage?.rule ? `<p class="ps-hint">${e(d.damage.rule)}</p>` : '')
      + cats.map(([cat, list]) => `<h3>${e(cat)}</h3><div class="ps-cards">${list.map(([name, t]) =>
        `<div class="ps-card"><b>${e(name)}</b>${t.desc ? `<p>${e(t.desc)}</p>` : ''}<ol>${arr(t.entries).map(x => `<li>${e(x)}</li>`).join('')}</ol></div>`).join('')}</div>`).join('')) });
  }

  let acts = [];
  if (arr(d.actions).some(a => a?.name)) {
    let group = 'Actions';
    for (const a of d.actions) { if (a?.group) group = a.group; else if (a?.name) acts.push({ group, name: a.name, desc: a.desc || '' }); }
  } else {
    acts = arr(d.glossary).filter(g => g.type === 'action').map(g => ({ group: g.category || 'Other', name: g.term, desc: g.definition || '' }));
  }
  if (acts.length) {
    out.push({ id: 'ref-actions', ref: true, off: true, title: 'Actions', optional: true, html: sec('Actions',
      groupBy(acts, a => a.group).map(([g, list]) => `<h3>${e(g)}</h3>`
        + table(['Action', 'What it does'], list.map(a => `<tr>${cell(a.name, 'ps-strong')}${cell(a.desc)}</tr>`), 'ps-ref')).join('')) });
  }
  return out;
}

/** Wrap groups as printed pages. Groups switched off are left out of the markup.
    The two core sides each start a page; anything ticked on flows after them
    (S6b B7: ten pages had become the default). */
export function pagesHtml(groups, { off = [] } = {}) {
  return groups.filter(g => !off.includes(g.id)).map(g =>
    `<div class="ps-group${g.optional ? ' ps-flow' : ' ps-core'}${g.id.startsWith('ref-') ? ' ps-ref-group' : ''}" data-group="${e(g.id)}">${g.html}</div>`).join('');
}

/** The pages left out until asked for: every group marked `off`. */
export const defaultOff = groups => (groups || []).filter(g => g.off).map(g => g.id);

/** The rules reference pages, which one "Include references" box covers. */
export const refIds = groups => (groups || []).filter(g => g.ref).map(g => g.id);

/** The root element's inline style: the character's accents, if they are real colours. */
export function accentStyle(m) {
  return [m.accent.a1 && `--ps-a1:${m.accent.a1}`, m.accent.a2 && `--ps-a2:${m.accent.a2}`].filter(Boolean).join(';');
}

/** The whole sheet in one call: the model's groups and the reference pages. */
export function paperHtml(ch, { blank = false, data = {}, refs = {}, off = [] } = {}) {
  const m = paperModel(ch, { blank, data });
  const groups = [...paperGroups(m), ...referenceGroups(refs)];
  return { model: m, groups, html: pagesHtml(groups, { off }), style: accentStyle(m) };
}
