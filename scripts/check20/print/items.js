/* Printables: item cards (loot), from data/weapons.json, armor.json, items.json
   and enchanted.json.

   One card per thing: name, origin as a word, what kind it is, its numbers
   (damage, Armor, checks, range), its properties, what it does, and its price,
   rarity and Bulk at the bottom of the card body. A card to hand a player
   who finds it. A long one carries on to a second card marked "2 of 2".

   Kinds: weapons, armor, gear (items.json), enchanted. The NPC gear and the
   natural weapons monsters use (Claw (NPC, Large)) are left out unless the
   filter `npc=1` asks for them, as the Gear page hides them until Show NPC.

   Filters: type (the four kinds), origin (one, several with |, or one of a
   two-origin item's), category, rarity, npc, a search. Pure. */

import { prEsc, cardHtml, cardPages, fillCards, linesOf, sameCi, anyCi, hasCi, optionsOf } from './cards.js';
import { prArr } from './rules.js';
import { armorFeature } from '../armorfeatures.js';

export const ITEM_TYPES = [
  ['weapons', 'Weapons'], ['armor', 'Armor'], ['gear', 'Gear'], ['enchanted', 'Enchanted'],
];
const KIND_WORD = { weapons: 'Weapon', armor: 'Armor', gear: 'Gear', enchanted: 'Enchanted' };

const has = x => x !== undefined && x !== null && x !== '';
const clean = x => String(x ?? '').trim();
/** "label: value" rows, leaving out the ones with no value. */
const rows = list => list.filter(([, v]) => has(v) && clean(v)).map(([k, v]) => [k, clean(v)]);

/** Every entry of the four files, as one shape: { type, name, origin, category, rarity, npc, facts, texts, price }. */
export function itemEntries(data = {}) {
  const out = [];
  for (const w of prArr(data.weapons)) {
    if (!w?.name) continue;
    out.push({
      type: 'weapons', name: w.name, origin: w.origin, category: w.category, rarity: w.rarity, npc: !!w.npc,
      facts: rows([['Check', w.check], ['Range', w.range], ['Damage', [w.damage, w.damageType].filter(has).join(' ')], ['Properties', w.properties]]),
      texts: [w.featureName ? [w.featureName, w.featureEffect] : null, w.description ? ['', w.description] : null].filter(Boolean),
      price: priceLine(w),
    });
  }
  for (const a of prArr(data.armor)) {
    if (!a?.name) continue;
    out.push({
      type: 'armor', name: a.name, origin: a.origin, category: a.category, rarity: a.rarity, npc: false,
      facts: rows([['Armor', a.armor], ['Hefty', a.hefty === 'yes' ? 'yes' : ''], ['Move penalty', a.movePenalty], ['Check bonus', a.checkBonus],
        ['Check penalty', a.checkPenalty], ['Properties', a.properties]]),
      texts: [(f => (f ? [[f.name, f.type, f.cost ? `${f.cost} Armor` : ''].filter(Boolean).join(', '), f.effect] : null))(armorFeature(a)),
        a.description ? ['', a.description] : null].filter(Boolean),
      price: priceLine(a),
    });
  }
  for (const it of prArr(data.items)) {
    if (!it?.name) continue;
    out.push({
      type: 'gear', name: it.name, origin: it.origin, category: it.category, rarity: it.rarity, npc: false,
      facts: rows([['Check bonus', it.checkBonus], ['Check penalty', it.checkPenalty], ['Carry', has(it.carry) ? `+${it.carry} Bulk${it.bagType ? ` (${it.bagType} bag)` : ''}` : '']]),
      texts: [it.effect ? ['', it.effect] : null, it.description ? ['', it.description] : null].filter(Boolean),
      price: priceLine(it),
    });
  }
  for (const e of prArr(data.enchanted)) {
    if (!e?.name) continue;
    const action = [e.actionType, e.range].filter(clean).join(' · ');
    out.push({
      type: 'enchanted', name: e.name, origin: e.origin, category: e.type, rarity: '', npc: false,
      facts: rows([['Check', e.check], ['Damage', [e.damage, e.damageType].filter(clean).join(' ')], ['Armor', e.armor], ['Condition', e.condition]]),
      texts: [e.effect ? [[e.effectName, action ? `(${action})` : ''].filter(Boolean).join(' '), e.effect] : null,
        e.upgrade ? ['Upgrade', e.upgrade] : null, e.description ? ['', e.description] : null].filter(Boolean),
      price: '',
    });
  }
  return out;
}

/** "30 gp · rare · Bulk 2". */
function priceLine(x) {
  return [has(x.cost) ? `${x.cost} gp` : '', x.rarity, has(x.bulk) ? `Bulk ${x.bulk}` : ''].filter(has).join(' · ');
}

/** Entries that pass the filters (`p`: type, origin, category, rarity, npc, q). */
export function pickItems(data, p = {}) {
  return itemEntries(data).filter(e =>
    sameCi(e.type, p.type) && anyCi(e.origin, p.origin) && sameCi(e.category, p.category) && sameCi(e.rarity, p.rarity)
    && (!e.npc || p.npc === '1' || p.npc === 'true')
    && (!p.q || hasCi(e.name, p.q) || e.texts.some(([, t]) => hasCi(t, p.q))));
}

/** One entry as cards (usually one): { name, type, html }. */
export function itemCards(e) {
  const blocks = [];
  if (e.facts.length) blocks.push({ lines: e.facts.length + 0.5, html: `<div class="pc-facts">${e.facts.map(([k, v]) => `<p><b>${prEsc(k)}</b> ${prEsc(v)}</p>`).join('')}</div>` });
  for (const [label, text] of e.texts) {
    blocks.push({
      lines: linesOf(`${label} ${text}`) + 0.5,
      html: `<p class="pc-text">${label ? `<b>${prEsc(label)}</b> ` : ''}${prEsc(text)}</p>`,
    });
  }
  if (e.price) blocks.push({ lines: 1.5, html: `<p class="pc-price">${prEsc(e.price)}</p>` });
  const groups = fillCards(blocks.length ? blocks : [{ lines: 1, html: '' }]);
  const kind = `${KIND_WORD[e.type]}${e.category ? ` · ${e.category}` : ''}`;
  return groups.map((g, i) => ({
    name: e.name, type: e.type,
    html: cardHtml({
      cls: `pc-item pc-${e.type}`, title: e.name, sub: `Origin: ${e.origin || 'Pure'}`,
      body: `<p class="pc-line">${prEsc(kind)}</p>` + g.map(b => b.html).join(''),
      foot: groups.length > 1 ? `${i + 1} of ${groups.length}` : '',
    }),
  }));
}

/** @param {object} data the four item files  @param {object} [p] the filters */
export function renderItems(data = {}, p = {}) {
  const picked = pickItems(data, p);
  const cards = picked.flatMap(itemCards);
  return {
    html: cardPages(cards.map(c => c.html)), count: cards.length, entries: picked.length, unit: 'cards', layout: 'cards',
    note: picked.length ? `${picked.length} item${picked.length === 1 ? '' : 's'}, ${cards.length} card${cards.length === 1 ? '' : 's'}.` : '',
  };
}

export const itemSet = {
  id: 'items',
  label: 'Item cards',
  blurb: 'One card per weapon, armor, gear or enchanted item: origin, numbers, what it does, price. 63 x 88 mm, nine to a page.',
  layout: 'cards',
  filters: data => {
    const all = itemEntries(data);
    return [
      { key: 'type', label: 'Kind', options: ITEM_TYPES },
      { key: 'origin', label: 'Origin', options: optionsOf(all.flatMap(e => clean(e.origin).split(/[,/]/).map(o => ({ o: o.trim() }))), x => x.o) },
      { key: 'category', label: 'Category', options: optionsOf(all.filter((e, i) => all.findIndex(x => clean(x.category).toLowerCase() === clean(e.category).toLowerCase()) === i), e => e.category) },
      { key: 'rarity', label: 'Rarity', options: optionsOf(all, e => e.rarity) },
      { key: 'npc', label: 'NPC gear', all: 'Hidden', options: [['1', 'Show']] },
      { key: 'q', label: 'Search', type: 'text' },
    ];
  },
  render: renderItems,
};
