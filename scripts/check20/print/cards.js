/* Printables: the card frame, cut lines and the small helpers every set shares.

   A card is 63 x 88 mm (poker size), nine to a page (3 across, 3 down) on A4
   or Letter. The cut lines are the cards' own thin borders, so a page is a
   grid with no gaps and you cut along the lines. Black on white: the origin
   is printed as a word, so nothing relies on color.

   Pure: strings in, strings out. No DOM, no storage, no network. Text from the
   data is escaped. The look is styles/print.css (class names here start pc-). */

import { escHtml } from '../cards.js';
import { detemplate } from '../sheet/html.js';

/** Escapes text for a card. Game text marks dice as [[1d6]] for the website's roll buttons; paper shows them plain. */
export const prEsc = s => escHtml(detemplate(s));

/** Card size in mm and how many fit a page. */
export const CARD = { w: 63, h: 88, cols: 3, perPage: 9 };

/* A card's text area, in lines of print. The estimate is deliberately on the
   cautious side (a line is about 48 letters at the card's text size), so a
   card is never over-full: one that would not fit is carried to the next card
   with "continued" on it. */
export const CARD_CPL = 48;
export const CARD_LINES = 25;

/** How many printed lines a text takes on a card. */
export const linesOf = (text, cpl = CARD_CPL) => Math.max(1, Math.ceil(String(text ?? '').length / cpl));

/**
 * Pack blocks ({ lines, html }) onto cards in order. A block is never split:
 * when the next one would not fit, a new card starts. A block bigger than a
 * whole card gets a card to itself.
 * @returns {{ lines: number, html: string }[][]}
 */
export function fillCards(blocks, budget = CARD_LINES) {
  const cards = [];
  let cur = [], used = 0;
  for (const b of blocks) {
    if (cur.length && used + b.lines > budget) { cards.push(cur); cur = []; used = 0; }
    cur.push(b); used += b.lines;
  }
  if (cur.length) cards.push(cur);
  return cards;
}

/**
 * One card. `title` is the card's name, `sub` the line under it (the origin as
 * a word and what kind of thing it is), `body` is markup the set built (already
 * escaped), `foot` the small line at the bottom (a count like "1 of 2").
 */
export function cardHtml({ cls = '', title = '', sub = '', body = '', foot = '' } = {}) {
  return `<article class="pc-card ${prEsc(cls)}"><header class="pc-head"><h3>${prEsc(title)}</h3>${sub ? `<p class="pc-sub">${prEsc(sub)}</p>` : ''}</header>`
    + `<div class="pc-body">${body}</div><footer class="pc-foot">${prEsc(foot)}</footer></article>`;
}

/** Cards cut into pages of nine, each page a 3 x 3 grid. */
export function cardPages(cards, { perPage = CARD.perPage } = {}) {
  if (!cards.length) return `<p class="pc-none">Nothing matches that filter.</p>`;
  const pages = [];
  for (let i = 0; i < cards.length; i += perPage) pages.push(cards.slice(i, i + perPage));
  return pages.map(p => `<section class="pc-page" aria-label="A page of cards"><div class="pc-sheet">${p.join('')}</div></section>`).join('');
}

/** The values a filter asks for: one word, or several joined with | ("Fire|Ice", as the codex pages send them). */
export const wantList = want => String(want ?? '').split('|').map(s => s.trim().toLowerCase()).filter(Boolean);

/** Case-blind "is this one of the values the filter asked for". An empty filter matches all. */
export const sameCi = (value, want) => { const w = wantList(want); return !w.length || w.includes(String(value ?? '').toLowerCase()); };

/** Like sameCi for a field that may hold several values ("Arcane, Void"): any one of them matching is enough. */
export const anyCi = (value, want) => { const w = wantList(want); return !w.length || String(value ?? '').split(/[,/]/).some(v => w.includes(v.trim().toLowerCase())); };

/** Case-blind "contains". An empty filter matches all. */
export const hasCi = (value, want) => !want || String(value ?? '').toLowerCase().includes(String(want).toLowerCase());

/** Distinct, sorted values of a field, as filter options. */
export const optionsOf = (list, pick) => [...new Set(list.map(pick).filter(Boolean))].sort((a, b) => a.localeCompare(b)).map(v => [v, v]);
