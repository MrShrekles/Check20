/* Printables: loyalty scene cards, from data/loyalty-scenes.json.

   One card per scene (Quick, Involved and Group tiers alike), and one "how it
   works" card per tier with its DC, what a success and a failure do and what
   extra successes give. A scene's own success or failure line replaces the
   tier's. A Group Event's Who You Meet and Consequences are the d6 tables as
   written (the plain `text` of each line, not the generator's `fill`).

   Filter: tier. Pure. */

import { prEsc, cardHtml, cardPages, fillCards, linesOf, sameCi, CARD_LINES } from './cards.js';
import { prArr } from './rules.js';
import { checksText } from '../loyaltyscenes.js';

const p = text => `<p class="pc-text">${text}</p>`;
const lab = (label, text) => p(`<b>${prEsc(label)}</b> ${prEsc(text)}`);
const list = (label, items, ordered) => `<div class="pc-list"><p class="pc-text"><b>${prEsc(label)}</b></p>`
  + `<${ordered ? 'ol' : 'ul'} class="pc-d6">${items.map(t => `<li>${prEsc(t)}</li>`).join('')}</${ordered ? 'ol' : 'ul'}></div>`;
const blockOf = (html, text) => ({ lines: linesOf(text) + 0.5, html });

/** What one more success gives, as lines: "2 successes: In Sync..." */
const degreeLines = t => Object.entries(t.degrees || {}).map(([n, text]) => `${n} successes: ${text}`);

/** The cards of one tier, as { tier, scene, html }: the tier's own card first, then a card per scene. */
export function loyaltyCards(tier, rules = {}) {
  const dc = rules.dc ? `DC ${rules.dc}` : '';
  const cards = [];
  const make = (title, sub, blocks, scene, soft = []) => {
    const groups = fillCards(blocks);
    // the tier's own success and failure ride along when they fit; if they would need a card of their own, the tier card has them
    const used = groups.length ? groups[groups.length - 1].reduce((t, b) => t + b.lines, 0) : 0;
    const need = soft.reduce((t, b) => t + b.lines, 0);
    if (soft.length && used + need <= CARD_LINES) groups[groups.length - 1].push(...soft);
    else if (soft.length) groups[groups.length - 1].push(blockOf(p(`<i>${prEsc(`Success and failure: see the ${tier.name} card.`)}</i>`), 'Success and failure: see the card.'));
    groups.forEach((g, i) => cards.push({
      tier: tier.id, scene, html: cardHtml({
        cls: 'pc-loyalty', title, sub, body: g.map(b => b.html).join(''), foot: groups.length > 1 ? `${i + 1} of ${groups.length}` : '',
      }),
    }));
  };
  const how = [blockOf(lab('What it is', tier.text), tier.text)];
  if (dc) how.push(blockOf(lab('Roll', `One check at ${dc}.`), dc));
  how.push(blockOf(lab('Success', tier.success), tier.success), blockOf(lab('Failure', tier.failure), tier.failure));
  for (const d of degreeLines(tier)) how.push(blockOf(p(prEsc(d)), d));
  make(tier.name, 'Loyalty scene: how it works', how, '');

  for (const s of prArr(tier.scenes)) {
    const blocks = [blockOf(p(prEsc(s.text)), s.text)];
    const checks = checksText(s.checks);
    if (checks) blocks.push(blockOf(lab('Check', `${checks}${dc ? `, ${dc}` : ''}`), `Check ${checks} ${dc}`));
    if (prArr(s.prompts).length) blocks.push({ lines: 1 + s.prompts.reduce((t, x) => t + linesOf(x), 0), html: list('Prompts', s.prompts, false) });
    for (const [label, key] of [['Who you meet', 'meet'], ['Consequences', 'consequences']]) {
      const lines = prArr(s[key]).map(x => x?.text).filter(Boolean);
      if (lines.length) blocks.push({ lines: 1 + lines.reduce((t, x) => t + linesOf(x, 44), 0), html: list(`${label} (d6)`, lines, true) });
    }
    if (s.bonus) blocks.push(blockOf(lab('Bonus', s.bonus), `Bonus ${s.bonus}`));
    if (s.bigWin) blocks.push(blockOf(lab('Big win', s.bigWin), `Big win ${s.bigWin}`));
    if (prArr(s.twists).length) blocks.push({ lines: 1 + s.twists.reduce((t, x) => t + linesOf(x, 44), 0), html: list('Twists', s.twists, true) });
    const soft = [];
    for (const [label, key] of [['Success', 'success'], ['Failure', 'failure']]) {
      const text = s[key] || tier[key];
      (s[key] ? blocks : soft).push(blockOf(lab(label, text), `${label} ${text}`));
    }
    make(s.name, tier.name, blocks, s.name, soft);
  }
  return cards;
}

/** @param {{ loyaltyScenes?: object }} data  @param {object} [q] the filters */
export function renderLoyalty(data = {}, q = {}) {
  const ls = data.loyaltyScenes || {};
  const tiers = prArr(ls.tiers).filter(t => sameCi(t.id, q.tier) || sameCi(t.name, q.tier));
  const cards = tiers.flatMap(t => loyaltyCards(t, ls.rules));
  return {
    html: cardPages(cards.map(c => c.html)), count: cards.length, entries: tiers.length, unit: 'cards', layout: 'cards',
    note: cards.length ? `${cards.length} loyalty card${cards.length === 1 ? '' : 's'}.` : '',
  };
}

export const loyaltySet = {
  id: 'loyalty',
  label: 'Loyalty scene cards',
  blurb: 'A card per loyalty scene, with a how-it-works card for each tier. 63 x 88 mm, nine to a page.',
  layout: 'cards',
  filters: data => [{ key: 'tier', label: 'Tier', options: prArr(data.loyaltyScenes?.tiers).map(t => [t.id, t.name]) }],
  render: renderLoyalty,
};
