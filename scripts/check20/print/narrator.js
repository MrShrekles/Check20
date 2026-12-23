/* Printables: the Narrator screen, landscape, three panels that fold into a stand.

     Panel 1  Rolls and monsters   outcome ladder, criticals, PL and wounds, Finisher, Prone
     Panel 2  Damage tables, loyalty  every table in damage.json, then the loyalty bands and the scene tiers
     Panel 3  Conditions              conditions.json (the longest list, so it gets a panel to itself)

   Everything is read from the data and the shared rules: the ladder from
   successCount, wounds from woundsFromPL, the bands from loyaltyLabel.
   Pure: strings in, strings out. */

import { woundsFromPL } from '../rules.js';
import { LOYALTY_MIN, LOYALTY_MAX, loyaltyLabel, loyaltySigned } from '../loyalty.js';
import { prEsc } from './cards.js';
import { prSection, prSub, prTable, prRow, prGroupBy, prGloss, prArr, ladderTable } from './rules.js';

const DAMAGE_ORDER = ['Physical', 'Elemental', 'Realm', 'Other'];

/** The PLs to list: every PL the monster book uses, or 1 to 10 without a book. */
export function plList(monsterbook) {
  const found = [...new Set(prArr(monsterbook).map(m => Math.round(Number(m?.pl))).filter(n => n >= 1))].sort((a, b) => a - b);
  return found.length ? found : Array.from({ length: 10 }, (_, i) => i + 1);
}

/** The loyalty scale as bands, "Hostile -5 to -4". Read from loyaltyLabel, so a changed band follows. */
export function loyaltyBands() {
  const bands = [];
  for (let n = LOYALTY_MIN; n <= LOYALTY_MAX; n++) {
    const label = loyaltyLabel(n), last = bands[bands.length - 1];
    if (last && last.label === label) last.to = n; else bands.push({ label, from: n, to: n });
  }
  return bands.map(b => ({ ...b, range: b.from === b.to ? loyaltySigned(b.from) : `${loyaltySigned(b.from)} to ${loyaltySigned(b.to)}` }));
}

/** One term as a short boxed rule: its name and its sentence. */
const rule = (name, text) => `<div class="ns-rule"><b>${prEsc(name)}</b> ${prEsc(text)}</div>`;

function panelRolls(d) {
  const crit = ['Critical Success', 'Critical Failure'].map(t => prGloss(d.glossary, t)).filter(Boolean);
  const pls = plList(d.monsterbook);
  const finisher = prGloss(d.glossary, 'Finisher');
  const prone = prArr(d.conditions).find(c => c?.name === 'Prone');
  return `<section class="ns-panel" aria-label="Rolls and monsters"><h2 class="ns-title">Rolls and monsters</h2>`
    + prSection('Roll outcomes', ladderTable() + crit.map(g => rule(g.term, g.definition)).join(''))
    + prSection('Power level', prTable(['PL', 'Wounds'], pls.map(pl => prRow([[`PL ${pl}`, 'pr-strong'], [String(woundsFromPL(pl)), 'pr-c']])), 'pr-pl')
      + `<p class="pr-hint">Wounds are PL squared. Physical and Mental checks split the PL between them.</p>`)
    + prSection('Finisher and Prone',
      (finisher ? rule(finisher.term, finisher.definition) : '')
      + (prone ? rule(prone.name, `${prone.effect} ${prone.duration || ''}`.trim()) : ''))
    + `</section>`;
}

function panelDamage(d) {
  const pairs = Object.entries(d.damage?.types || {});
  const cats = prGroupBy(pairs, ([, t]) => t.category).sort((a, b) => (DAMAGE_ORDER.indexOf(a[0]) + 1 || 99) - (DAMAGE_ORDER.indexOf(b[0]) + 1 || 99));
  return `<section class="ns-panel" aria-label="Damage tables and loyalty"><h2 class="ns-title">Damage tables and loyalty</h2>`
    + (d.damage?.rule ? `<p class="pr-hint">${prEsc(d.damage.rule)}</p>` : '')
    + cats.map(([cat, list]) => `<h3>${prEsc(cat)}</h3>` + list.map(([name, t]) =>
      `<p class="ns-dmg"><b>${prEsc(name)}</b>${prArr(t.entries).map((x, i) => ` <span><i>${i + 1}</i> ${prEsc(x)}</span>`).join('')}</p>`).join('')).join('')
    + loyaltySection(d)
    + `</section>`;
}

/** The loyalty bands and the scene tiers, one boxed section. */
function loyaltySection(d) {
  const L = d.loyaltyScenes || {};
  const tiers = prArr(L.tiers).map(t => `<div class="ns-tier"><b>${prEsc(t.name)}</b> ${prEsc(t.text)}`
    + `<br>Success: ${prEsc(t.success)} Failure: ${prEsc(t.failure)}`
    + Object.entries(t.degrees || {}).map(([n, text]) => `<br>${prEsc(n)} successes: ${prEsc(text)}`).join('') + `</div>`).join('');
  const bands = loyaltyBands().map(b => `<span><b>${prEsc(b.label)}</b> ${prEsc(b.range)}</span>`).join('');
  return prSection('Loyalty', `<p class="ns-bands">${bands}</p>`
    + (L.rules?.dc ? `<p class="pr-hint">A loyalty scene is a check against DC ${prEsc(L.rules.dc)}.</p>` : '') + tiers);
}

function panelWorld(d) {
  const conds = prGroupBy(prArr(d.conditions), c => c.category).map(([cat, list]) => prSub(cat)
    + `<dl class="ns-conds">${list.map(c => `<dt>${prEsc(c.name)}</dt><dd>${prEsc(c.effect)}${c.duration ? ` <em>${prEsc(c.duration)}</em>` : ''}</dd>`).join('')}</dl>`).join('');
  return `<section class="ns-panel" aria-label="Conditions"><h2 class="ns-title">Conditions</h2>`
    + conds
    + `</section>`;
}

/** @param {{ glossary?: object[], conditions?: object[], damage?: object, loyaltyScenes?: object, monsterbook?: object[] }} data */
export function renderNarrator(data = {}) {
  const d = { glossary: prArr(data.glossary), conditions: prArr(data.conditions), damage: data.damage || {}, loyaltyScenes: data.loyaltyScenes || {}, monsterbook: prArr(data.monsterbook) };
  const html = `<div class="pr-doc ns-doc"><div class="ns-screen">${panelRolls(d)}${panelDamage(d)}${panelWorld(d)}</div>`
    + `<p class="pr-hint ns-fold">Print landscape. Fold along the two panel lines so the screen stands up.</p></div>`;
  return { html, count: 1, unit: 'screen', layout: 'landscape' };
}

export const narratorSet = {
  id: 'narrator',
  label: 'Narrator screen',
  blurb: 'Landscape, three panels: roll outcomes, power levels, damage tables, conditions, loyalty scenes, Finisher, Prone.',
  layout: 'landscape',
  filters: () => [],
  render: renderNarrator,
};
