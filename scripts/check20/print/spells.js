/* Printables: spell cards, from data/spells.json.

   One card per spell: the name, the origin printed as a word, the manner and
   transmission, then each intent with its Mana cost and what it does. A spell
   whose intents do not fit one card goes on a second card marked "2 of 2";
   no intent is ever split or left off.

   Filters: origin (one, or several with |), manner, transmission, a search of the name and effect text (as the Spells page does), and `names`, a list of
   spell names separated by | (a character's favorites). Pure. */

import { prEsc, cardHtml, cardPages, fillCards, linesOf, sameCi, hasCi, optionsOf, CARD_CPL } from './cards.js';
import { prArr } from './rules.js';

/** An intent's Mana cost: Light Whisper has none written and costs 0. */
export const manaOf = e => Number(e?.cost) || 0;

/** The small line under an intent: range, target, area and duration, whichever it has. */
export function spellMeta(e) {
  const target = /^area$/i.test(String(e?.target || '')) ? '' : e?.target;
  return [e?.range, target, e?.area, e?.duration].map(x => String(x ?? '').trim()).filter(Boolean).join(' · ');
}

/** Spells that pass the filters (`p`: origin, manner, transmission, q, names). */
export function pickSpells(spells, p = {}) {
  const names = String(p.names || '').split('|').map(s => s.trim().toLowerCase()).filter(Boolean);
  return prArr(spells).filter(s => s?.name
    && sameCi(s.origin, p.origin) && sameCi(s.manner, p.manner) && sameCi(s.transmission, p.transmission)
    && (!p.q || hasCi(s.name, p.q) || prArr(s.effects).some(e => hasCi(e?.effect, p.q))) && (!names.length || names.includes(String(s.name).toLowerCase())));
}

/** One intent as a block: its line, its small line, its effect. */
function intentBlock(e) {
  const meta = spellMeta(e);
  const dmg = [e.damage, e.damageType].filter(Boolean).join(' ');
  const text = String(e.effect || '');
  return {
    intent: e.intent,
    lines: 1 + (meta || dmg ? linesOf([meta, dmg].filter(Boolean).join(' · '), CARD_CPL + 6) : 0) + linesOf(text) + 0.5,
    html: `<div class="pc-intent"><p class="pc-ihead"><b>${prEsc(e.intent)}</b><span>${prEsc(manaOf(e))} Mana</span></p>`
      + (meta || dmg ? `<p class="pc-meta">${prEsc([meta, dmg].filter(Boolean).join(' · '))}</p>` : '')
      + (text ? `<p class="pc-text">${prEsc(text)}</p>` : '') + `</div>`,
  };
}

/**
 * The cards for these spells, as { name, intents, html }: `intents` lists the
 * intent names that card carries, so a test can check that none are lost.
 */
export function spellCards(spells) {
  const out = [];
  for (const s of spells) {
    const effects = prArr(s.effects);
    const kind = [s.manner, s.transmission].filter(Boolean).join(' · ');
    const groups = fillCards(effects.map(intentBlock));
    if (!groups.length) groups.push([]);
    groups.forEach((blocks, i) => {
      out.push({
        name: s.name, intents: blocks.map(b => b.intent),
        html: cardHtml({
          cls: 'pc-spell', title: s.name, sub: `Origin: ${s.origin}`,
          body: `<p class="pc-line">${prEsc(kind)}</p>` + blocks.map(b => b.html).join(''),
          foot: groups.length > 1 ? `${i + 1} of ${groups.length}` : '',
        }),
      });
    });
  }
  return out;
}

/** @param {{ spells?: object[] }} data  @param {object} [p] the filters */
export function renderSpells(data = {}, p = {}) {
  const picked = pickSpells(data.spells, p);
  const cards = spellCards(picked);
  return {
    html: cardPages(cards.map(c => c.html)), count: cards.length, entries: picked.length, unit: 'cards', layout: 'cards',
    note: picked.length === 0 ? '' : `${picked.length} spell${picked.length === 1 ? '' : 's'}, ${cards.length} card${cards.length === 1 ? '' : 's'}.`,
  };
}

export const spellSet = {
  id: 'spells',
  label: 'Spell cards',
  blurb: 'One card per spell: origin, manner, each intent with its Mana cost and effect. 63 x 88 mm, nine to a page.',
  layout: 'cards',
  filters: data => [
    { key: 'origin', label: 'Origin', options: optionsOf(prArr(data.spells), s => s.origin) },
    { key: 'manner', label: 'Manner', options: optionsOf(prArr(data.spells), s => s.manner) },
    { key: 'transmission', label: 'Transmission', options: optionsOf(prArr(data.spells), s => s.transmission) },
    { key: 'q', label: 'Search', type: 'text' },
  ],
  render: renderSpells,
};
