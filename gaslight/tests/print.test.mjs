/* Printables (print.html): the card frame and the sets, fed the real data
   files. Every entry has to be on a card or a panel, nothing carries a word
   tools/audit/words.py bans, and a set added later costs one file and one line.

     node tests/print.test.mjs                                              */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { SETS, setById, DATA_FILES } from '../../scripts/check20/print/index.js';
import { CARD, CARD_LINES, cardHtml, cardPages, fillCards, linesOf, prEsc, sameCi, anyCi, hasCi, optionsOf } from '../../scripts/check20/print/cards.js';
import { pickConditions, renderConditions } from '../../scripts/check20/print/conditions.js';
import { monText, monsterList, pickMonsters, monsterCards, renderMonsters, statLine, moveLine, attackLines, defenseText } from '../../scripts/check20/print/monsters.js';
import { itemEntries, pickItems, itemCards, renderItems } from '../../scripts/check20/print/items.js';
import { loyaltyCards, renderLoyalty } from '../../scripts/check20/print/loyalty.js';
import { checksText } from '../../scripts/check20/loyaltyscenes.js';
import { resolveVariation } from '../../scripts/check20/monstervariations.js';
import { outcomeLadder, glossTable } from '../../scripts/check20/print/rules.js';
import { QUICK_PICKS, renderReference } from '../../scripts/check20/print/reference.js';
import { renderNarrator, plList, loyaltyBands } from '../../scripts/check20/print/narrator.js';
import { renderSpells, spellCards, pickSpells, manaOf, spellMeta } from '../../scripts/check20/print/spells.js';
import { referenceGroups } from '../../scripts/check20/sheet/paper.js';
import { successCount } from '../../scripts/check20/dice.js';
import { woundsFromPL } from '../../scripts/check20/rules.js';
import { loyaltyLabel } from '../../scripts/check20/loyalty.js';

let pass = 0, fail = 0;
const fails = [];
function is(actual, expected, what) {
  const a = JSON.stringify(actual), x = JSON.stringify(expected);
  if (a === x) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${x}\n    got      ${a}`);
}
const ok = (c, what) => is(!!c, true, what);

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const load = f => JSON.parse(readFileSync(join(root, 'data', f), 'utf8'));
const data = {};
for (const [key, file] of Object.entries(DATA_FILES)) data[key] = load(file);
data.actions = null;

const textOf = html => html.replace(/<[^>]*>/g, ' ');

/* What tools/audit/words.py bans, where a person reads it. */
const BANNED = [['Fumble', /\bfumble/i], ['GM', /\bGMs?\b/], ['Armour', /\bArmour/], ['Colour', /\b[Cc]olour(?:s|ed|ing)?\b/], ['em dash', /—/]];
const bans = html => BANNED.filter(([, rx]) => rx.test(textOf(html))).map(([n]) => n);

/* ---- the registry ---- */
{
  is(SETS.map(s => s.id), ['reference', 'narrator', 'spells', 'conditions', 'monsters', 'items', 'loyalty'], 'sets in the ruled order (P4)');
  ok(SETS.every(s => s.label && s.blurb && typeof s.render === 'function' && typeof s.filters === 'function'), 'every set has a label, blurb, filters and render');
  is(new Set(SETS.map(s => s.id)).size, SETS.length, 'set ids are unique');
  is(setById('spells').id, 'spells', 'a set by id');
  is(setById('nope').id, 'reference', 'an unknown id falls back to the first set');
  ok(Object.values(DATA_FILES).every(f => /\.json$/.test(f)), 'the data files are named');
  for (const s of SETS) {
    const r = s.render(data, {});
    ok(r.html.length > 100 && r.count >= 1 && r.layout, `${s.id}: renders from the real data`);
    is(bans(r.html), [], `${s.id}: no banned word`);
    ok(!/\[\[|\]\]/.test(r.html), `${s.id}: no [[ ]] dice marks printed`);
  }
}

/* ---- the card frame ---- */
{
  is([CARD.w, CARD.h, CARD.perPage, CARD.cols], [63, 88, 9, 3], 'poker size, nine to a page');
  const c = cardHtml({ cls: 'x', title: 'A <b>card</b>', sub: 'Origin: Fire', body: '<p>b</p>', foot: '1 of 2' });
  ok(c.includes('A &lt;b&gt;card&lt;/b&gt;') && !c.includes('<b>card'), 'a card title is escaped');
  ok(c.includes('Origin: Fire') && c.includes('1 of 2') && c.includes('<p>b</p>'), 'sub, body and foot are on the card');
  const cards = Array.from({ length: 20 }, (_, i) => cardHtml({ title: `C${i}` }));
  const pages = cardPages(cards).split('<section class="pc-page"').length - 1;
  is(pages, 3, '20 cards make 3 pages (9, 9, 2)');
  is(cardPages(cards).split('pc-card').length - 1, 20 + 0, 'no card is lost or doubled');
  is((cardPages(cards.slice(0, 9)).match(/<section/g) || []).length, 1, 'nine cards are one page');
  ok(cardPages([]).includes('pc-none'), 'an empty filter says so');
  is(fillCards([{ lines: 10 }, { lines: 10 }, { lines: 10 }], 24).map(g => g.length), [2, 1], 'blocks pack onto cards without splitting');
  is(fillCards([{ lines: 99 }], 24).length, 1, 'a block bigger than a card gets its own card');
  is(linesOf(''), 1, 'an empty text is one line');
  is([sameCi('Fire', 'fire'), sameCi('Fire', ''), sameCi('Fire', 'Ice'), hasCi('Aquata', 'qua'), hasCi('Aquata', 'x')], [true, true, false, true, false], 'same and has');
  is([sameCi('Fire', 'ice|Fire'), sameCi('Fire', 'Ice|Air'), anyCi('Arcane, Void', 'void'), anyCi('Arcane, Void', 'Fire|Pure'), anyCi('Pure', '')], [true, false, true, false, true], 'several values with |, and a field with two origins');
  is(optionsOf([{ o: 'B' }, { o: 'A' }, { o: 'B' }, {}], x => x.o), [['A', 'A'], ['B', 'B']], 'options are distinct and sorted');
  is(prEsc('a<"&'), 'a&lt;&quot;&amp;', 'esc');
}

/* ---- spell cards: every spell, every intent, on a card ---- */
{
  const spells = data.spells;
  const cards = spellCards(spells);
  const html = cards.map(c => c.html).join('');
  const all = renderSpells(data, {});
  ok(spells.length > 90, `the real data has ${spells.length} spells`);
  is(all.entries, spells.length, 'every spell is picked with no filter');
  ok(cards.length >= spells.length, `${cards.length} cards for ${spells.length} spells`);
  is(all.count, cards.length, 'the page count is the card count');

  const missing = [];
  for (const s of spells) {
    const mine = cards.filter(c => c.name === s.name);
    if (!mine.length) { missing.push(`${s.name}: no card`); continue; }
    const mineHtml = mine.map(c => c.html).join('');
    if (!mineHtml.includes(`Origin: ${prEsc(s.origin)}`)) missing.push(`${s.name}: origin word`);
    if (s.manner && !mineHtml.includes(prEsc(s.manner))) missing.push(`${s.name}: manner`);
    const got = mine.flatMap(c => c.intents);
    if (JSON.stringify(got) !== JSON.stringify(s.effects.map(e => e.intent))) missing.push(`${s.name}: intents ${got} vs ${s.effects.map(e => e.intent)}`);
    for (const e of s.effects) {
      if (e.effect && !mineHtml.includes(prEsc(e.effect))) missing.push(`${s.name}/${e.intent}: effect`);
      if (!mineHtml.includes(`${manaOf(e)} Mana`)) missing.push(`${s.name}/${e.intent}: Mana cost`);
    }
  }
  is(missing, [], 'every spell has its origin, manner, each intent with its Mana cost and effect on a card');
  is(bans(html), [], 'no spell card holds a banned word');
  ok(cards.filter(c => c.intents.length === 0).length === 0, 'no card is empty');

  const lw = spells.flatMap(s => s.effects).find(e => e.intent === 'Light Whisper');
  is(manaOf(lw), 0, 'Light Whisper costs 0 Mana');
  is(manaOf({ cost: 3 }), 3, 'a written cost is kept');
  ok(spellMeta({ range: 'Short', target: 'area', area: 'line', duration: 'Instant' }) === 'Short · line · Instant', 'the small line leaves out "area" as a target');

  // filters
  const fire = pickSpells(spells, { origin: 'elemental' });
  ok(fire.length > 0 && fire.every(s => s.origin === 'Elemental'), 'origin filter (case blind)');
  ok(pickSpells(spells, { manner: 'Domineer' }).every(s => s.manner === 'Domineer'), 'manner filter');
  ok(pickSpells(spells, { q: 'aquat' }).map(s => s.name).includes('Aquata'), 'name search');
  ok(pickSpells(spells, { q: 'aquat' }).length <= pickSpells(spells, { q: 'a' }).length, 'search also reads the effect text, as the Spells page does');
  const two = pickSpells(spells, { origin: 'elemental|death' }).map(s => s.origin);
  ok(two.includes('Elemental') && two.includes('Death') && two.every(o => o === 'Elemental' || o === 'Death'), 'origin takes several values with |');
  is(pickSpells(spells, { names: 'Aquata|Cleanse' }).map(s => s.name).sort(), ['Aquata', 'Cleanse'], 'names list (a character\'s favorites)');
  is(pickSpells(spells, { names: 'No Such Spell' }).length, 0, 'an unknown name picks nothing');
  is(renderSpells(data, { origin: 'Nothing' }).count, 0, 'a filter with no spells renders no cards');
  ok(renderSpells(data, { origin: 'Nothing' }).html.includes('pc-none'), 'and says so');
  const f = SETS.find(s => s.id === 'spells').filters(data);
  is(f.map(x => x.key), ['origin', 'manner', 'transmission', 'q'], 'spell filters');
  is(f[0].options.length, new Set(spells.map(s => s.origin)).size, 'one option per origin in the data');

  // a spell too long for one card is carried to the next, whole intents only
  const long = { name: 'Long <i>Spell</i>', origin: 'Arcane', manner: 'Manifest', transmission: 'Astral',
    effects: ['Whisper', 'Surge', 'Shout', 'Roar'].map((intent, i) => ({ intent, cost: i + 1, range: 'Short', duration: 'Instant', effect: `Effect ${i} ${'word '.repeat(150)}` })) };
  const lc = spellCards([long]);
  ok(lc.length >= 2, `a long spell takes ${lc.length} cards`);
  is(lc.flatMap(c => c.intents), ['Whisper', 'Surge', 'Shout', 'Roar'], 'each intent is on exactly one card, in order');
  ok(lc[0].html.includes('1 of') && lc[1].html.includes('2 of'), 'the cards say 1 of n, 2 of n');
  ok(lc[0].html.includes('Long &lt;i&gt;Spell') && !lc[0].html.includes('<i>Spell'), 'a spell name is escaped');
  is(spellCards([{ name: 'Bare', origin: 'Pure', effects: [] }]).length, 1, 'a spell with no intents still has a card');

  // no card is over its line budget unless one intent alone is bigger than a card
  const over = [];
  for (const s of spells) for (const e of s.effects) if (1 + linesOf(e.effect) + 3 > CARD_LINES) over.push(`${s.name}/${e.intent}`);
  is(over, [], 'every intent fits a card by itself');
}

/* ---- condition cards: every condition ---- */
{
  const r = renderConditions(data, {});
  is(r.count, data.conditions.length, 'a card for every condition');
  const t = textOf(r.html);
  const miss = data.conditions.filter(c => !(t.includes(prEsc(c.name)) && t.includes(prEsc(c.effect)) && t.includes(prEsc(c.duration)) && t.includes(prEsc(c.category)))).map(c => c.name);
  is(miss, [], 'each condition has its name, kind, effect and duration on its card');
  is(bans(r.html), [], 'no condition card holds a banned word');
  const cat = data.conditions[0].category;
  ok(pickConditions(data.conditions, { category: cat.toLowerCase() }).every(c => c.category === cat), 'kind filter');
  is(pickConditions(data.conditions, { q: 'bleed' }).map(c => c.name).includes('Bleeding'), true, 'search');
  is(renderConditions(data, { category: 'Nope' }).count, 0, 'a filter with none renders no cards');
  is(renderConditions({}, {}).count, 0, 'no data, no cards');
  is(SETS.find(s => s.id === 'conditions').filters(data).map(f => f.key), ['category', 'q'], 'condition filters');
}

/* ---- monster cards: every monster, every variation, every feature ---- */
{
  const book = data.monsterbook;
  ok(book.length > 80, `the real data has ${book.length} monsters`);
  const cards = monsterCards;
  const list = monsterList(book, 'with');
  const nVar = book.reduce((t, m) => t + (m.variations || []).length, 0);
  const dupes = book.filter(m => (m.variations || []).some(v => v.name === m.name)).length;
  is(list.length, book.length - dupes + nVar, 'a monster per base (unless a variation carries its name) and per variation');
  is(monsterList(book, 'none').length, book.length, 'one monster per book entry with variations=none');
  ok(monsterList(book, 'none').every(m => !('variations' in m)), 'no card monster carries its variations list');
  ok(book.filter(m => m.variations && !m.variations.some(v => v.name === m.name)).every(m => list.some(x => x.name === m.name && !x._base)), 'a base with no variation of its own name has its own card');
  ok(book.filter(m => m.variations && m.variations.some(v => v.name === m.name)).every(m => list.filter(x => x.name === m.name).length === 1), 'a base is not doubled when a variation has its name');

  const lost = [];
  for (const m of list) {
    const cs = cards(m);
    const html = cs.map(c => c.html).join('');
    const t = textOf(html);
    if (!cs.length) { lost.push(`${m.name}: no card`); continue; }
    if (!html.includes(`Origin: ${prEsc(m.origin || 'Pure')}`)) lost.push(`${m.name}: origin word`);
    if (m.pl != null && !t.includes(`PL ${m.pl}`)) lost.push(`${m.name}: PL`);
    if (m.pl != null && !t.includes(`Wounds ${woundsFromPL(m.pl)}`)) lost.push(`${m.name}: Wounds`);
    if (m.check_physical != null && !t.includes(`Physical ${m.check_physical}`)) lost.push(`${m.name}: Physical`);
    for (const a of attackLines(m)) if (!t.includes(prEsc(a))) lost.push(`${m.name}: ${a}`);
    for (const l of defenseText(m)) if (!t.includes(prEsc(l))) lost.push(`${m.name}: ${l}`);
    const ids = cs.flatMap(c => c.ids);
    for (const f of m.features || []) if (!ids.includes(`feature:${f.name}`) || !t.includes(prEsc(monText(f.effect, m.pl)))) lost.push(`${m.name}: feature ${f.name}`);
    for (const s of m.spells || []) {
      if (!ids.includes(`spell:${s.name}`)) lost.push(`${m.name}: spell ${s.name}`);
      for (const e of s.effects || []) if (e.effect && !t.includes(prEsc(monText(e.effect, m.pl)))) lost.push(`${m.name}: ${s.name}/${e.intent}`);
    }
    if (ids.filter(i => i === 'top').length !== 1) lost.push(`${m.name}: the numbers block is not on exactly one card`);
  }
  is(lost, [], 'every monster has its origin, PL, Wounds, checks, attacks, defenses, features and spells on a card');
  is(bans(list.map(m => cards(m).map(c => c.html).join('')).join('')), [], 'no monster card holds a banned word');

  // variations are monsters of their own, resolved the way the Monster Book resolves them
  const brute = book.find(m => m.name === 'Brute');
  const necro = brute.variations.find(v => v.name === 'Necro-Brute');
  const resolved = list.find(m => m.name === 'Necro-Brute');
  is([resolved.pl, resolved.origin, resolved._base], [necro.pl, necro.origin, 'Brute'], 'a variation card is the resolved variation');
  ok(textOf(cards(resolved).map(c => c.html).join('')).includes(`Wounds ${woundsFromPL(necro.pl)}`), 'and carries its own Wounds');
  ok(list.some(m => m.name === 'Brute' && !m._base), 'the plain Brute has a card too');
  is(resolveVariation(brute, 0).name, 'Berserker', 'resolveVariation is what the cards use');

  // defenses, silver, move
  const withDef = list.filter(m => m.defenses);
  ok(withDef.length > 5 && withDef.every(m => defenseText(m).length > 0), 'monsters with defenses show them');
  is(defenseText({ silver: true }), ['Vulnerable to Silver'], 'the old silver flag reads as a line');
  is(defenseText({ silver: true, defenses: { bane: ['Silver'] } }), ['Bane Silver'], 'and is not said twice');
  is(moveLine({ walk: 45, fly: 0, swim: 30 }), 'Walk 45 ft, Swim 30 ft', 'move line leaves out 0');
  is(statLine({ pl: 6, check_physical: 6, check_mental: 0 }), 'PL 6 · Wounds 36 · Physical 6 · Mental 0', 'the numbers line');
  is(attackLines({ melee_attack: { name: 'Fang', damage: '1d6', damage_type: 'Piercing' }, ranged_attack: { name: '' }, spell: { name: 'Bolt', damage: '1d6', damage_type: 'Eclipse' } }), ['Melee: Fang 1d6 Piercing', 'Spell: Bolt 1d6 Eclipse'], 'attacks with a name');
  is([monText('[[1+PL]] and [[PL]]', 6), monText('[[5 * PL]]', 3), monText('[[1d6 + PL]]', 6), monText('[[1d4]] see [Ghoul]', 2), monText('[[2*3+1]]', 1)], ['7 and 6', '15', '1d6 + 6', '1d4 see Ghoul', '7'], 'dice marks and the monster\'s PL read plainly');

  // a long monster carries on, whole features only
  const long = { name: 'Long <i>One</i>', origin: 'Chaos', pl: 5, check_physical: 3, check_mental: 2, walk: 30,
    features: Array.from({ length: 6 }, (_, i) => ({ name: `Feat${i}`, type: 'Action', effect: `Does a thing ${'word '.repeat(60)}` })) };
  const lc = monsterCards(long);
  ok(lc.length >= 2, `a long monster takes ${lc.length} cards`);
  is(lc.flatMap(c => c.ids).filter(i => i.startsWith('feature:')), Array.from({ length: 6 }, (_, i) => `feature:Feat${i}`), 'each feature is on one card, in order');
  ok(lc.every(c => textOf(c.html).includes('PL 5 · Wounds 25')), 'every card of a monster repeats its numbers');
  ok(lc[0].html.includes('1 of') && lc[1].html.includes('2 of') && lc[0].html.includes('Long &lt;i&gt;One') && !lc[0].html.includes('<i>One'), 'marked 1 of n; the name is escaped');

  // filters
  const chaos = pickMonsters(book, { origin: 'chaos' });
  ok(chaos.length > 0 && chaos.every(m => m.origin === 'Chaos'), 'origin filter applies to each card (the variation\'s origin)');
  ok(pickMonsters(book, { size: 'Large' }).every(m => m.size === 'Large'), 'size filter');
  const types = SETS.find(s => s.id === 'monsters').filters(data);
  is(types.map(f => f.key), ['origin', 'size', 'rarity', 'type', 'variations', 'q'], 'monster filters');
  ok(pickMonsters(book, { type: types[3].options[0][0] }).every(m => m._group === types[3].options[0][0]), 'type filter is the monster group');
  ok(pickMonsters(book, { variations: 'none' }).length === book.length, 'variations=none is one card per monster');
  ok(pickMonsters(book, { q: 'dire wolf' }).some(m => m.name === 'Dire Wolf') || pickMonsters(book, { q: 'wolf' }).length > 0, 'search');
  is(renderMonsters(data, { origin: 'Nothing' }).count, 0, 'a filter with none renders no cards');
  const rm = renderMonsters(data, {});
  ok(rm.count >= list.length && rm.entries === list.length, `${rm.count} cards for ${list.length} monsters`);
}

/* ---- item cards: every weapon, armor, gear and enchanted item ---- */
{
  const all = itemEntries(data);
  const n = data.weapons.length + data.armor.length + data.items.length + data.enchanted.length;
  is(all.length, n, `an entry for every weapon, armor, gear and enchanted item (${n})`);
  is(['weapons', 'armor', 'gear', 'enchanted'].map(t => all.filter(e => e.type === t).length), [data.weapons.length, data.armor.length, data.items.length, data.enchanted.length], 'the four kinds');
  const picked = pickItems(data, { npc: '1' });
  is(picked.length, n, 'with npc=1 every entry is picked');
  const lost = [];
  for (const e of picked) {
    const cs = itemCards(e);
    const html = cs.map(c => c.html).join('');
    const t = textOf(html);
    if (!html.includes(`Origin: ${prEsc(e.origin || 'Pure')}`)) lost.push(`${e.name}: origin word`);
    if (!t.includes(prEsc(e.name))) lost.push(`${e.name}: name`);
    for (const [k, v] of e.facts) if (!t.includes(prEsc(v))) lost.push(`${e.name}: ${k}`);
    for (const [, text] of e.texts) if (!t.includes(prEsc(text))) lost.push(`${e.name}: text`);
    if (e.price && !t.includes(prEsc(e.price))) lost.push(`${e.name}: price`);
  }
  is(lost, [], 'every item has its origin, numbers, text and price on a card');
  // the source numbers really arrive
  const rifle = data.weapons.find(w => w.name === 'Assault Rifle');
  const rt = textOf(renderItems(data, { q: 'Assault Rifle', type: 'weapons' }).html);
  ok(rt.includes(rifle.damage) && rt.includes(rifle.damageType) && rt.includes(`${rifle.cost} gp`), 'a weapon card shows its damage, type and price');
  const shield = data.armor.find(a => a.name === 'Heavy Shield');
  ok(new RegExp(`Armor\\s+${shield.armor}\\b`).test(textOf(renderItems(data, { q: 'Heavy Shield', type: 'armor' }).html)), 'an armor card shows its Armor');
  is(bans(renderItems(data, { npc: '1' }).html), [], 'no item card holds a banned word');

  // npc gear is hidden unless asked for
  const plain = pickItems(data, {});
  ok(plain.length < n && plain.every(e => !e.npc), `NPC weapons are left out by default (${n - plain.length})`);
  is(plain.length, n - data.weapons.filter(w => w.npc).length, 'only the npc weapons');
  // filters
  ok(pickItems(data, { type: 'armor' }).length === data.armor.length, 'type filter');
  ok(pickItems(data, { type: 'weapons', category: 'melee' }).every(e => e.category === 'melee'), 'category filter');
  const arc = pickItems(data, { origin: 'arcane' });
  ok(arc.length > 0 && arc.every(e => /arcane/i.test(e.origin)), 'origin filter (a two-origin item matches either)');
  ok(pickItems(data, { origin: 'Void' }).some(e => /,/.test(e.origin)), 'Arcane, Void is found by Void');
  ok(pickItems(data, { rarity: 'rare' }).every(e => e.rarity === 'rare'), 'rarity filter');
  ok(pickItems(data, { type: 'enchanted', category: 'Amulet' }).every(e => e.category === 'Amulet'), 'enchanted type is its category');
  is(renderItems(data, { origin: 'Nothing' }).count, 0, 'a filter with none renders no cards');
  const fs = SETS.find(s => s.id === 'items').filters(data);
  is(fs.map(f => f.key), ['type', 'origin', 'category', 'rarity', 'npc', 'q'], 'item filters');
  ok(fs[1].options.every(([v]) => !v.includes(',')), 'the origin choices are single origins');
  ok(new Set(fs[2].options.map(([v]) => v.toLowerCase())).size === fs[2].options.length, 'no category twice');
  // a long item carries on
  const bigItem = { type: 'gear', name: 'Big', origin: 'Pure', category: 'x', facts: [], texts: [['', 'word '.repeat(150)], ['', 'more '.repeat(150)]], price: '5 gp' };
  ok(itemCards(bigItem).length >= 2, 'a long item takes two cards');
  ok(renderItems({}, {}).count === 0, 'no data, no cards');
}

/* ---- loyalty scene cards: every tier and every scene ---- */
{
  const ls = data.loyaltyScenes;
  const r = renderLoyalty(data, {});
  const scenes = ls.tiers.reduce((t, x) => t + x.scenes.length, 0);
  ok(r.count >= scenes + ls.tiers.length, `${r.count} cards: a card per scene (${scenes}) and a how-it-works card per tier (${ls.tiers.length})`);
  const t = textOf(r.html);
  const miss = [];
  for (const tier of ls.tiers) {
    for (const x of [tier.name, tier.text, tier.success, tier.failure, ...Object.values(tier.degrees || {})]) if (!t.includes(prEsc(x))) miss.push(`${tier.id}: ${x}`);
    for (const s of tier.scenes) {
      for (const x of [s.name, s.text, s.bonus, s.bigWin, s.success, s.failure, ...(s.prompts || []), ...(s.twists || []),
        ...(s.meet || []).map(m => m.text), ...(s.consequences || []).map(m => m.text)].filter(Boolean)) if (!t.includes(prEsc(x))) miss.push(`${s.name}: ${x}`);
      const cs = checksText(s.checks);
      if (cs && !t.includes(prEsc(cs))) miss.push(`${s.name}: checks`);
    }
  }
  is(miss, [], 'every tier, scene, prompt, twist, check, table line and result is on a card');
  ok(t.includes(`DC ${ls.rules.dc}`), 'the DC comes from the data');
  is(bans(r.html), [], 'no loyalty card holds a banned word');
  is(renderLoyalty(data, { tier: 'quick' }).count, 1 + ls.tiers[0].scenes.length, 'tier filter');
  is(renderLoyalty(data, { tier: 'nope' }).count, 0, 'an unknown tier renders none');
  ok(loyaltyCards(ls.tiers[2], ls.rules).some(c => c.scene === 'Carousing'), 'the Group Event cards are there');
  ok(/<ol class="pc-d6">/.test(r.html), 'the d6 tables are numbered');
  is(renderLoyalty({}, {}).count, 0, 'no data, no cards');
  is(SETS.find(s => s.id === 'loyalty').filters(data)[0].options.map(o => o[0]), ls.tiers.map(x => x.id), 'tier filter options');
}

/* ---- the outcome ladder ---- */
{
  const rows = outcomeLadder();
  ok(rows.length >= 6, 'the ladder has rows');
  const bad = [];
  for (const r of rows) {
    const n = /^\d+$/.test(r.n) ? +r.n : null;
    if (n === null) { if (successCount(r.from) < 5) bad.push(`${r.range}: ${r.n}`); continue; }
    for (const t of [Math.max(r.from, 0), r.to]) if (successCount(t) !== n) bad.push(`${r.range}: ${t} gives ${successCount(t)} not ${n}`);
  }
  is(bad, [], 'every ladder row agrees with successCount');
  is(rows.map(r => r.label).slice(0, 4), ['Fail', 'Minor Fail', 'Success', 'Success +'], 'the ladder reads Fail, Minor Fail, Success, Success +');
  ok(glossTable([{ term: 'A', definition: 'b' }], ['A', 'Missing']).includes('<td class="pr-strong">A</td>') && !glossTable([], ['A']).includes('A</td>'), 'glossTable skips a term the glossary lacks');
}

/* ---- the Player reference ---- */
{
  const r = renderReference(data);
  is(r.layout, 'portrait', 'the reference is portrait');
  const groups = referenceGroups({ conditions: data.conditions, damage: data.damage, actions: null, glossary: data.glossary });
  ok(groups.length === 3, 'paper.js gives conditions, damage tables and actions');
  ok(groups.every(g => r.html.includes(g.html)), 'the paper sheet\'s reference pages are used as they are');
  const names = data.conditions.map(c => c.name);
  ok(names.every(n => textOf(r.html).includes(prEsc(n))), 'every condition is on the reference');
  ok(Object.keys(data.damage.types).every(n => textOf(r.html).includes(n)), 'every damage table is on the reference');
  const have = new Set(data.glossary.map(g => g.term));
  const lost = QUICK_PICKS.flatMap(([, terms]) => terms).filter(t => !have.has(t));
  is(lost, [], 'every short rule picked is still in the glossary');
  for (const [, terms] of QUICK_PICKS) for (const t of terms) ok(r.html.includes(`>${prEsc(t)}<`), `short rule ${t} is on the sheet`);
  ok(r.html.includes('Minor Fail') && r.html.includes('Success ++'), 'the outcome ladder is on the reference');
  is(bans(r.html), [], 'the reference holds no banned word');
  is(renderReference({}).count, 1, 'it renders with no data at all');
}

/* ---- the Narrator screen ---- */
{
  const r = renderNarrator(data);
  is(r.layout, 'landscape', 'the Narrator screen is landscape');
  is((r.html.match(/<section class="ns-panel"/g) || []).length, 3, 'three panels');
  const t = textOf(r.html);
  ok(data.conditions.every(c => t.includes(prEsc(c.name)) && t.includes(prEsc(c.effect))), 'every condition and what it does');
  const dmg = Object.entries(data.damage.types);
  ok(dmg.every(([n, d]) => t.includes(n) && d.entries.every(x => t.includes(prEsc(x)))), 'every damage table and every row');
  ok(data.loyaltyScenes.tiers.every(x => t.includes(prEsc(x.name)) && t.includes(prEsc(x.success)) && t.includes(prEsc(x.failure))), 'every loyalty scene tier');
  ok(Object.values(data.loyaltyScenes.tiers.find(x => x.id === 'involved').degrees).every(d => t.includes(prEsc(d))), 'and its degrees');
  const fin = data.glossary.find(g => g.term === 'Finisher');
  ok(t.includes(prEsc(fin.definition)), 'the Finisher');
  const prone = data.conditions.find(c => c.name === 'Prone');
  ok(t.includes(prEsc(prone.effect)), 'Prone');
  for (const g of ['Critical Success', 'Critical Failure']) ok(t.includes(prEsc(data.glossary.find(x => x.term === g).definition)), g);
  ok(t.includes('Minor Fail') && t.includes('Success +++'), 'the outcome ladder');
  const pls = plList(data.monsterbook);
  ok(pls.length > 5 && pls.every(pl => t.includes(`PL ${pl}`)), 'a row for every PL in the monster book');
  ok(pls.every(pl => r.html.includes(`<td class="pr-c">${woundsFromPL(pl)}</td>`)), 'wounds are woundsFromPL');
  is(plList([]), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'PL 1 to 10 without a monster book');
  is(bans(r.html), [], 'no banned word');
  const bands = loyaltyBands();
  is(bands.flatMap(b => Array.from({ length: b.to - b.from + 1 }, (_, i) => loyaltyLabel(b.from + i))).length, 11, 'the loyalty bands cover -5 to +5');
  ok(bands.every(b => t.includes(b.label)) && bands[0].range === '-5 to -4', 'bands are read from loyaltyLabel');
  ok(renderNarrator({}).html.includes('ns-panel'), 'it renders with no data at all');
}

/* ---- the ways in: Downloads, the nav, the Print buttons ---- */
{
  const page = f => readFileSync(join(root, f), 'utf8');
  const dl = page('downloads.html');
  const missing = SETS.filter(s => !dl.includes(`print.html?set=${s.id}"`)).map(s => s.id);
  is(missing, [], 'Downloads has a Printables link for every set');
  ok(page('components/header.html').includes('href="print.html"'), 'the site nav has Printables');
  const js = page('scripts/print-link.js');
  const pages = { 'spellcasting.html': ['spells'], 'monster.html': ['monsters'], 'gear.html': ['weapons', 'armor', 'gear'], 'enchanted.html': ['enchanted'], 'conditions.html': ['conditions'] };
  for (const [file, kinds] of Object.entries(pages)) {
    const html = page(file);
    ok(html.includes('scripts/print-link.js'), `${file} loads the Print button script`);
    for (const k of kinds) {
      ok(html.includes(`data-print="${k}"`), `${file} has the ${k} Print button`);
      ok(new RegExp(`\\b${k}: \\(\\) =>`).test(js), `print-link.js reads the ${k} filters`);
    }
  }
  const sets = [...js.matchAll(/set: '([a-z]+)'/g)].map(m => m[1]);
  ok(sets.length >= 7 && sets.every(id => SETS.some(s => s.id === id)), 'every set the buttons open exists');
  const keys = new Set(['set', 'origin', 'size', 'rarity', 'type', 'category', 'npc', 'q', 'variations', 'manner', 'transmission', 'tier']);
  ok([...js.matchAll(/\b(origin|size|rarity|type|category|npc|q|set):/g)].every(m => keys.has(m[1])), 'the buttons only send filters the sets know');
}

/* ---- the page ---- */
{
  const html = readFileSync(join(root, 'print.html'), 'utf8');
  const css = readFileSync(join(root, 'styles', 'print.css'), 'utf8');
  ok(html.indexOf('styles/tokens.css') < html.indexOf('styles/main.css') && html.includes('styles/print.css'), 'print.html loads tokens, main and print css in order');
  ok(html.includes('scripts/print-page.js') && html.includes('id="pr-out"') && html.includes('id="pr-print"') && html.includes('id="pr-set"'), 'the page has its picker, preview and Print');
  ok(html.includes('header-placeholder') && html.includes('sidebar-placeholder'), 'the page wears the site header and sidebar');
  ok(/@page cards/.test(css) && /@page narrator\s*\{\s*size:\s*landscape/.test(css), 'print.css names the card and landscape pages');
  ok(/width:\s*63mm/.test(css) && /88mm/.test(css), 'print.css sizes a card 63 x 88 mm');
  ok(!/border-radius:\s*\d+px/.test(css), 'no raw corner');
}

console.log(`\n  ${pass} passed, ${fail} failed`);
for (const f of fails) console.log('  FAIL  ' + f);
process.exit(fail ? 1 : 0);
