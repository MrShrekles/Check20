/* Printables: condition cards, from data/conditions.json.

   One card per condition: its name, its kind (Corpus, Cognition, Special,
   Major) as a word, what it does and how long it lasts. A card to hand to the
   player who has the condition.

   Filters: category and a name search. Pure. */

import { prEsc, cardHtml, cardPages, sameCi, hasCi, optionsOf } from './cards.js';
import { prArr } from './rules.js';

/** Conditions that pass the filters (`p`: category, q). */
export const pickConditions = (conditions, p = {}) =>
  prArr(conditions).filter(c => c?.name && sameCi(c.category, p.category) && (hasCi(c.name, p.q) || hasCi(c.effect, p.q)));

/** One condition as a card. */
export function conditionCard(c) {
  return cardHtml({
    cls: 'pc-condition', title: c.name, sub: `${c.category || 'Condition'} condition`,
    body: `<p class="pc-big">${prEsc(c.effect)}</p>` + (c.duration ? `<p class="pc-line"><b>Duration</b> ${prEsc(c.duration)}</p>` : ''),
  });
}

/** @param {{ conditions?: object[] }} data  @param {object} [p] the filters */
export function renderConditions(data = {}, p = {}) {
  const picked = pickConditions(data.conditions, p);
  return {
    html: cardPages(picked.map(conditionCard)), count: picked.length, entries: picked.length, unit: 'cards', layout: 'cards',
    note: picked.length ? `${picked.length} condition card${picked.length === 1 ? '' : 's'}.` : '',
  };
}

export const conditionSet = {
  id: 'conditions',
  label: 'Condition cards',
  blurb: 'One card per condition: what it does and how long it lasts. 63 x 88 mm, nine to a page.',
  layout: 'cards',
  filters: data => [
    { key: 'category', label: 'Kind', options: optionsOf(prArr(data.conditions), c => c.category) },
    { key: 'q', label: 'Search', type: 'text' },
  ],
  render: renderConditions,
};
