/* Printables: the Player reference, one or two sides, for the table.

   The rules a player looks up mid-game on one sheet: the roll outcomes, the
   short rules (glossary), then the paper sheet's own reference pages (the
   conditions, the damage tables and the actions) from `referenceGroups`
   in sheet/paper.js, so those are the same words the printed character
   sheet carries. Pure: strings in, strings out. */

import { referenceGroups } from '../sheet/paper.js';
import { prSection, ladderTable, glossTable, prArr, prPara } from './rules.js';

/** The glossary terms on the first block of the sheet. A term the glossary no longer has is skipped (a test names it). */
export const QUICK_PICKS = [
  ['Rolls', ['Advantage', 'Disadvantage', 'Critical Success', 'Critical Failure', 'Locked Out', 'Opposed Check', 'Group Check', 'Stress Push']],
  ['Combat', ['Initiative', 'Provoke', 'Cover', 'Called Shot']],
  ['Resources', ['Wounds', 'Armor', 'Mana', 'Class Resource', 'Bulk']],
  ['Range and movement', ['Melee Range', 'Reach Range', 'Short Range', 'Medium Range', 'Long Range', 'Visible Range', 'Difficult Terrain', 'Falling']],
  ['Loyalty', ['Loyalty', 'Loyalty Scene']],
];

/** @param {{ conditions?: object[], damage?: object, actions?: object[]|null, glossary?: object[] }} data */
export function renderReference(data = {}) {
  const d = { conditions: prArr(data.conditions), damage: data.damage || {}, actions: data.actions || null, glossary: prArr(data.glossary) };
  const quick = prSection('Rolls and short rules',
    prPara('Your total sets how well you did: 15 is one success, and every 5 above it is one more.')
    + ladderTable()
    + QUICK_PICKS.map(([title, terms]) => prSection(title, glossTable(d.glossary, terms), 'pr-subsec')).join(''));
  const refs = referenceGroups(d).map(g => g.html).join('');
  const html = `<div class="pr-doc pr-ref"><h1 class="pr-title">Check20 Player Reference</h1><div class="pr-flow">${quick}${refs}</div></div>`;
  return { html, count: 1, unit: 'sheet', layout: 'portrait' };
}

export const referenceSet = {
  id: 'reference',
  label: 'Player reference',
  blurb: 'One or two sides: roll outcomes, short rules, conditions, damage tables and actions.',
  layout: 'portrait',
  filters: () => [],
  render: renderReference,
};
