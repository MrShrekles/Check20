/* The Check20 glossary: the dotted hover terms that appear anywhere text is
   rendered. Terms load from data/glossary.json at boot. The Rules tab that
   listed them is the shared Rules section now (one-sheet S10), which reads
   the same entries through the sheet host (sheethost.js). */

import { $, esc } from './dom.js';
import { glossaryHits as hitsIn } from '../../scripts/check20/rulesref.js';

let GLOSSARY = [];
const byLower = new Map();
let termRegex = null;

export async function loadGlossary(url = '../data/glossary.json') {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`glossary ${res.status}`);
  GLOSSARY = await res.json();

  byLower.clear();
  for (const g of GLOSSARY) byLower.set(g.term.toLowerCase(), g);

  // Longest term first, so "Critical Success" wins over "Success".
  termRegex = GLOSSARY.length ? new RegExp('\\b(' +
    GLOSSARY.map(g => g.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .sort((a, b) => b.length - a.length).join('|') + ')\\b', 'gi') : null;
}

export const lookup = term => byLower.get(String(term).toLowerCase());

/** Every glossary entry, in file order. Empty until loadGlossary() resolves. */
export const glossaryEntries = () => GLOSSARY;

/** Wrap known terms in hover spans. Input must already be HTML-escaped. */
export function linkTerms(escapedText) {
  if (!termRegex) return escapedText;
  return escapedText.replace(termRegex, m => `<span class="gterm" data-term="${m.toLowerCase()}">${m}</span>`);
}

/** Glossary entries matching a search and a type filter. The Rules tab's
    other lists count their own hits; this is the glossary's. */
export const glossaryHits = (q = '', ty = '') => hitsIn(GLOSSARY, q, ty);

/** The hover tip, for one document: the table's, or a popped-out sheet's. */
function wireTips(doc, gtip) {
  const win = () => doc.defaultView || window;
  doc.addEventListener('mouseover', e => {
    const el = e.target.closest('.gterm');
    if (!el) { gtip.style.display = 'none'; return; }
    const g = byLower.get(el.dataset.term);
    if (!g) return;
    gtip.innerHTML = `<b>${esc(g.term)}</b><span class="gcat">${esc(g.type)} &middot; ${esc(g.category)}</span>
      <div>${esc(g.definition)}</div>${g.duration ? `<span class="gdur">${esc(g.duration)}</span>` : ''}`;
    const r = el.getBoundingClientRect();
    gtip.style.display = 'block';
    gtip.style.left = Math.max(6, Math.min(win().innerWidth - gtip.offsetWidth - 6, r.left)) + 'px';
    gtip.style.top = Math.max(6, r.top - gtip.offsetHeight - 6) + 'px';
  });
}

export function initGlossary() {
  wireTips(document, $('gtip'));
}

/** Hover terms in another document (a popped-out sheet). */
export function attachGlossaryTips(doc) {
  const tip = doc.createElement('div');
  tip.className = 'gtip';
  tip.id = 'gtip';
  doc.body.appendChild(tip);
  wireTips(doc, tip);
}
