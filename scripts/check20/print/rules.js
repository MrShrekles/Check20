/* Printables: rule text the sheet sets share (the Player reference and the
   Narrator screen), and the little markup pieces they are built from.

   Nothing here is a rule written a second time: the outcome ladder is read
   from successCount (dice.js), wounds from woundsFromPL (rules.js), the
   loyalty bands from loyaltyLabel (loyalty.js), and every sentence from the
   data files (glossary, conditions, damage, loyalty scenes).

   Pure: strings in, strings out. */

import { successCount } from '../dice.js';
import { prEsc } from './cards.js';

export const prArr = v => (Array.isArray(v) ? v : []);

/* ---- markup pieces (pr-* classes, styled in styles/print.css) ---- */

export const prSection = (title, body, cls = '') => `<section class="pr-sec ${cls}"><h2>${prEsc(title)}</h2>${body}</section>`;
export const prSub = title => `<h3>${prEsc(title)}</h3>`;
export const prPara = text => `<p>${prEsc(text)}</p>`;
export const prTable = (cols, rows, cls = '') =>
  `<table class="pr-table ${cls}"><thead><tr>${cols.map(c => `<th>${prEsc(c)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
export const prRow = (cells, cls = '') => `<tr class="${cls}">${cells.map(([t, c = '']) => `<td class="${c}">${prEsc(t)}</td>`).join('')}</tr>`;

/** Group a list by a key, keeping first-seen order. */
export function prGroupBy(list, keyOf) {
  const by = new Map();
  for (const x of list) { const k = keyOf(x) || 'Other'; if (!by.has(k)) by.set(k, []); by.get(k).push(x); }
  return [...by];
}

/** A glossary entry by its term, or undefined. */
export const prGloss = (glossary, term) => prArr(glossary).find(g => g?.term === term);

/* ---- the outcome ladder ---- */

/**
 * The rows of the roll outcome table, from successCount: 15 is one success and
 * every 5 above it is another. The two zero rows (Fail, Minor Fail) mirror
 * reference.html, which is where the Minor Fail band is written down.
 * @returns {{ range: string, label: string, n: string, from: number, to: number|null }[]}
 */
export function outcomeLadder() {
  const totals = Array.from({ length: 80 }, (_, i) => i);
  const first = totals.find(t => successCount(t) >= 1);
  const step = totals.find(t => successCount(t) >= 2) - first;
  const rows = [
    { range: `Under ${first - step}`, label: 'Fail', n: '0', from: -99, to: first - step - 1 },
    { range: `${first - step} to ${first - 1}`, label: 'Minor Fail', n: '0', from: first - step, to: first - 1 },
  ];
  for (let n = 1; n <= 4; n++) {
    const lo = first + (n - 1) * step;
    rows.push({ range: `${lo} to ${lo + step - 1}`, label: `Success${n > 1 ? ` ${'+'.repeat(n - 1)}` : ''}`, n: String(n), from: lo, to: lo + step - 1 });
  }
  const lo = first + 4 * step;
  rows.push({ range: `${lo} and up`, label: 'Keep counting', n: `+1 per ${step}`, from: lo, to: null });
  return rows;
}

/** The ladder as a table. */
export const ladderTable = () => prTable(['Total', 'Result', 'Successes'],
  outcomeLadder().map(r => prRow([[r.range], [r.label, 'pr-strong'], [r.n, 'pr-c']])), 'pr-ladder');

/** Glossary terms as a two-column table (term, what it does), skipping any the glossary lacks. */
export const glossTable = (glossary, terms, cols = ['Term', 'What it does']) =>
  prTable(cols, terms.map(t => prGloss(glossary, t)).filter(Boolean).map(g => prRow([[g.term, 'pr-strong'], [g.definition]])), 'pr-gloss');
