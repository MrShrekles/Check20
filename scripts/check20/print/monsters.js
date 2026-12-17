/* Printables: monster cards, from data/monsterbook.json.

   One card per monster for the Narrator's table: name, origin as a word, size,
   PL, Wounds (woundsFromPL), the two checks, movement, attacks, defenses,
   then every feature and spell. A monster that does not fit one card goes on
   a second card marked "2 of 2"; no feature or spell is cut or left off.
   Lore, description and environment are left off: they are for reading, not for
   the table.

   Variations. A monster with variations (a Wolf, a Dire Wolf, a Frost Wolf) has
   its own PL, checks, attacks and features per variation, so each one is a
   monster at the table and gets a card of its own, named for the variation and
   marked with its type ("Wolf" under "Dire Wolf"), resolved by
   resolveVariation (monstervariations.js), so the numbers are the ones the
   Monster Book shows. The plain monster gets its own card too, unless one of
   its variations already carries its name (then that card is it). Filter
   `variations=none` prints one card per monster instead (that default one).

   Filters: origin, size, rarity, type (the monster's group), variations, a
   search (of the whole entry, as the Monster Book does). They apply to each
   card, so origin=Chaos prints the Chaos variations of every monster. Pure. */

import { woundsFromPL } from '../rules.js';
import { resolveVariation } from '../monstervariations.js';
import { defenseLines } from '../monsterdefenses.js';
import { prEsc, cardHtml, cardPages, fillCards, linesOf, sameCi, optionsOf } from './cards.js';
import { prArr } from './rules.js';

const has = x => x !== undefined && x !== null && x !== '';

/**
 * Dice marks and the monster's own PL in a line of data text: "[[1+PL]]" on a
 * PL 6 monster reads "7", "[[1d6 + PL]]" reads "1d6 + 6", "[[PL]]" reads "6";
 * a [Name] link reads Name.
 */
export function monText(text, pl) {
  const n = Number(pl);
  return String(text ?? '')
    .replace(/\[\[([^\]]*)\]\]/g, (_, expr) => {
      const s = Number.isFinite(n) ? expr.replace(/\bPL\b/g, String(n)) : expr;
      if (/^[\d\s+*-]+$/.test(s)) {
        // plain sums and products of numbers: work them out (products first)
        const terms = s.replace(/\s+/g, '').match(/[+-]?[^+-]+/g) || [];
        const sum = terms.reduce((t, term) => t + term.split('*').reduce((p, f, i) => (i ? p * Number(f) : Number(f)), 1), 0);
        return String(sum);
      }
      return s.trim();
    })
    .replace(/(?<!\[)\[([^\[\]]+)\](?!\])/g, '$1');
}

/** The cards' monsters: bases and variations as the module note says. `mode` is 'with' or 'none'. */
export function monsterList(book, mode = 'with') {
  const out = [];
  for (const m of prArr(book)) {
    if (!m?.name) continue;
    const vs = prArr(m.variations);
    const own = vs.findIndex(v => v?.name === m.name);
    const strip = x => { const r = { ...x }; delete r.variations; return r; };
    if (mode === 'none') { out.push(strip(own >= 0 ? resolveVariation(m, own) : m)); continue; }
    if (own < 0) out.push(strip(m));
    vs.forEach((v, i) => { if (v) out.push({ ...strip(resolveVariation(m, i)), _base: m.name, _variationIndex: i }); });
  }
  return out;
}

/** Monsters that pass the filters (`p`: origin, size, rarity, type, variations, q). */
export function pickMonsters(book, p = {}) {
  const q = String(p.q || '').toLowerCase().trim();
  return monsterList(book, p.variations === 'none' ? 'none' : 'with').filter(m =>
    sameCi(m.origin, p.origin) && sameCi(m.size, p.size) && sameCi(m.rarity, p.rarity) && sameCi(m._group, p.type)
    && (!q || JSON.stringify(m).toLowerCase().includes(q)));
}

/** "Walk 45 ft, Fly 30 ft": the speeds that are more than 0. */
export const moveLine = m => [['Walk', m.walk], ['Fly', m.fly], ['Swim', m.swim], ['Climb', m.climb]]
  .filter(([, v]) => Number(v) > 0).map(([k, v]) => `${k} ${v} ft`).join(', ');

/** The attacks with a name: ["Melee: Broadsword 1d6 Slashing", ...]. */
export function attackLines(m) {
  const one = (label, a) => {
    if (!a || typeof a !== 'object' || !a.name) return '';
    const dmg = [a.damage, a.damage_type || a.type].filter(Boolean).join(' ');
    return `${label}: ${a.name}${dmg ? ` ${dmg}` : ''}`;
  };
  return [one('Melee', m.melee || m.melee_attack), one('Ranged', m.ranged || m.ranged_attack), one('Spell', m.spell)].filter(Boolean);
}

/** Defense lines, with the old "silver" flag as a line when no defense already names Silver. */
export function defenseText(m) {
  const lines = defenseLines(m);
  if (m.silver && !lines.some(l => /silver/i.test(l))) lines.push('Vulnerable to Silver');
  return lines;
}

const featureMeta = f => [f.type, f.range, f.duration, f.damage].map(x => String(x ?? '').trim()).filter(Boolean).join(' · ');

/** One feature as a block. */
function featureBlock(f, pl) {
  const meta = featureMeta(f), text = monText(f.effect, pl);
  return {
    id: `feature:${f.name}`,
    lines: linesOf(`${f.name || 'Feature'} ${meta ? `(${meta})` : ''} ${text}`) + 0.5,
    html: `<div class="pc-feat"><p class="pc-text"><b>${prEsc(f.name || 'Feature')}</b>${meta ? ` <span class="pc-meta">${prEsc(meta)}</span>` : ''}</p>`
      + (text ? `<p class="pc-text">${prEsc(text)}</p>` : '') + `</div>`,
  };
}

/** One spell (a monster's spell list) as a block: its name and each intent with Mana, range and effect. */
function spellBlock(s, pl) {
  const kind = [s.manner, s.transmission].filter(Boolean).join(' · ');
  const rows = prArr(s.effects).map(e => {
    const head = [`${e.intent || 'Intent'} ${Number(e.cost) || 0} Mana`, e.range, [e.damage, e.type].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
    const text = monText(e.effect, pl);
    return { head, text };
  });
  return {
    id: `spell:${s.name}`,
    lines: 1 + rows.reduce((t, r) => t + linesOf(`${r.head} ${r.text}`), 0) + 0.5,
    html: `<div class="pc-feat"><p class="pc-text"><b>${prEsc(s.name || 'Spell')}</b>${kind ? ` <span class="pc-meta">${prEsc(kind)}</span>` : ''}</p>`
      + rows.map(r => `<p class="pc-text"><b>${prEsc(r.head)}</b>${r.text ? ` ${prEsc(r.text)}` : ''}</p>`).join('') + `</div>`,
  };
}

/** The numbers line: "PL 6 · Wounds 36 · Physical 6 · Mental 0". */
export function statLine(m) {
  const pl = Number(m.pl);
  return [Number.isFinite(pl) && has(m.pl) ? `PL ${pl}` : '', Number.isFinite(pl) && has(m.pl) ? `Wounds ${woundsFromPL(pl)}` : '',
    has(m.check_physical) ? `Physical ${m.check_physical}` : '', has(m.check_mental) ? `Mental ${m.check_mental}` : ''].filter(Boolean).join(' · ');
}

/**
 * The cards for one monster, as { name, ids, html }: `ids` lists what the card
 * carries ('top', 'feature:Name', 'spell:Name') so a test can check none is lost.
 */
export function monsterCards(m) {
  const pl = m.pl;
  const kind = [m.size, m._group && m._group !== m.name ? m._group : '', m.rarity].filter(Boolean).join(' · ');
  const stats = statLine(m), move = moveLine(m), atk = attackLines(m), def = defenseText(m);
  const acts = [has(m.behavior) ? `Behavior ${m.behavior}` : '', has(m.motivation) ? `Motivation ${m.motivation}` : ''].filter(Boolean).join(' · ');
  const top = {
    id: 'top',
    lines: 2 + linesOf(move) + atk.length + def.reduce((t, l) => t + linesOf(l), 0) + (acts ? linesOf(acts) : 0) + 0.5,
    html: (move ? `<p class="pc-line">Move ${prEsc(move)}</p>` : '')
      + (atk.length ? `<div class="pc-atk">${atk.map(a => `<p>${prEsc(a)}</p>`).join('')}</div>` : '')
      + (def.length ? `<div class="pc-def">${def.map(l => `<p>${prEsc(l)}</p>`).join('')}</div>` : '')
      + (acts ? `<p class="pc-meta">${prEsc(acts)}</p>` : ''),
  };
  const blocks = [top, ...prArr(m.features).map(f => featureBlock(f, pl)), ...prArr(m.spells).map(s => spellBlock(s, pl))];
  const groups = fillCards(blocks);
  return groups.map((g, i) => ({
    name: m.name, ids: g.map(b => b.id),
    html: cardHtml({
      cls: 'pc-monster', title: m.name, sub: `Origin: ${m.origin || 'Pure'}`,
      body: `<p class="pc-line"><b>${prEsc(stats)}</b></p>` + (kind ? `<p class="pc-meta">${prEsc(kind)}</p>` : '') + g.map(b => b.html).join(''),
      foot: groups.length > 1 ? `${i + 1} of ${groups.length}` : '',
    }),
  }));
}

/** @param {{ monsterbook?: object[] }} data  @param {object} [p] the filters */
export function renderMonsters(data = {}, p = {}) {
  const picked = pickMonsters(data.monsterbook, p);
  const cards = picked.flatMap(monsterCards);
  return {
    html: cardPages(cards.map(c => c.html)), count: cards.length, entries: picked.length, unit: 'cards', layout: 'cards',
    note: picked.length ? `${picked.length} monster${picked.length === 1 ? '' : 's'}, ${cards.length} card${cards.length === 1 ? '' : 's'}.` : '',
  };
}

export const monsterSet = {
  id: 'monsters',
  label: 'Monster cards',
  blurb: 'One card per monster, each variation on its own card: PL, Wounds, checks, attacks, defenses, features. 63 x 88 mm, nine to a page.',
  layout: 'cards',
  filters: data => [
    { key: 'origin', label: 'Origin', options: optionsOf(prArr(data.monsterbook), m => m.origin) },
    { key: 'size', label: 'Size', options: optionsOf(prArr(data.monsterbook), m => m.size) },
    { key: 'rarity', label: 'Rarity', options: optionsOf(prArr(data.monsterbook), m => m.rarity) },
    { key: 'type', label: 'Type', options: optionsOf(prArr(data.monsterbook), m => m._group) },
    { key: 'variations', label: 'Cards', all: 'Each variation', options: [['none', 'One per monster']] },
    { key: 'q', label: 'Search', type: 'text' },
  ],
  render: renderMonsters,
};
