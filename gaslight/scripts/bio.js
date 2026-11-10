/* The Bio panel: the parts of a character that are description rather than
   mechanics. Species fills several of these in when it is chosen; everything
   stays editable afterwards. */

import { esc } from './dom.js';
import { speciesEntry } from './features.js';
import { applyAccent } from './theme.js';
import { npcsBlock } from './npcs.js';
import { accountBlock } from './charpick.js';
import { isPlayerMode, PLAYER_CHAR_ID } from './session.js';
import { speciesLoreParts } from '../../scripts/check20/featurelist.js';
import { PRESETS, DEFAULTS, normalisePair } from '../../scripts/check20/accent.js';

const FIELDS = [
  ['age', 'Age', 'text'],
  ['size', 'Size', 'text'],
  ['diet', 'Diet', 'text'],
  ['language', 'Language', 'text'],
  ['motivation', 'Motivation', 'text'],
  ['trinket', 'Trinket', 'text'],
  ['wealth', 'Wealth', 'number'],
];

let onChanged = () => { };
export function initBio(changedCallback) { onChanged = changedCallback; }

export function renderBioPanel(ch) {
  const frag = document.createDocumentFragment();
  frag.appendChild(detailsBlock(ch));
  frag.appendChild(coloursBlock(ch));
  frag.appendChild(notesBlock(ch));
  frag.appendChild(npcsBlock(ch, onChanged));
  // Only for the player's own character: the Narrator's party has no account here.
  const acct = isPlayerMode() && ch.id === PLAYER_CHAR_ID ? accountBlock() : null;
  if (acct) frag.appendChild(acct);
  frag.appendChild(printBlock(ch));
  const lore = speciesLore(ch);
  if (lore) frag.appendChild(lore);
  return frag;
}

function block(title) {
  const el = document.createElement('div');
  el.className = 'sblock';
  el.innerHTML = `<h4>${title}</h4>`;
  return el;
}

function detailsBlock(ch) {
  const el = block('Details');
  const grid = document.createElement('div');
  grid.className = 'biogrid';
  grid.innerHTML = FIELDS.map(([key, label, type]) => `
    <label class="biofield">
      <span>${label}</span>
      <input type="${type}" data-bio="${key}" value="${esc(ch[key] ?? '')}">
    </label>`).join('');
  el.appendChild(grid);

  grid.querySelectorAll('[data-bio]').forEach(i => i.addEventListener('change', () => {
    const key = i.dataset.bio;
    ch[key] = i.type === 'number' ? (+i.value || 0) : i.value;
    onChanged(ch);
  }));
  return el;
}

/* The character's two colours, the same choice the companion has: presets, a
   free colour for each, and a reset. They are written to ch.theme { a1, a2 }
   and saved through onChanged like any other field, so they sync to the cloud
   character and reach the phone. What the pair means (fills, readable text in
   both themes) is scripts/check20/accent.js, not decided here. */
function coloursBlock(ch) {
  const el = block('Colours');
  const pair = normalisePair(ch.theme) || DEFAULTS;
  el.insertAdjacentHTML('beforeend', `
    <div class="colpresets">${PRESETS.map(p => `
      <button type="button" class="colpreset" data-a1="${p.a1}" data-a2="${p.a2}" title="${esc(p.name)}" aria-label="${esc(p.name)}"
        style="background:linear-gradient(135deg, ${p.a1} 50%, ${p.a2} 50%)"></button>`).join('')}</div>
    <div class="colrow">
      <label class="biofield"><span>Primary</span><input type="color" data-col="a1" value="${pair.a1}"></label>
      <label class="biofield"><span>Secondary</span><input type="color" data-col="a2" value="${pair.a2}"></label>
      <button type="button" class="tbbtn" data-col-reset>Reset</button>
    </div>`);

  const save = (a1, a2) => { ch.theme = { a1, a2 }; onChanged(ch); };
  const read = () => ({ a1: el.querySelector('[data-col="a1"]').value, a2: el.querySelector('[data-col="a2"]').value });
  el.querySelectorAll('[data-col]').forEach(i => {
    // Preview on the rail while dragging; save when the choice is made.
    i.addEventListener('input', () => applyAccent(document.getElementById('edgeRail'), read()));
    i.addEventListener('change', () => { const c = read(); save(c.a1, c.a2); });
  });
  el.querySelectorAll('.colpreset').forEach(b =>
    b.addEventListener('click', () => save(b.dataset.a1, b.dataset.a2)));
  el.querySelector('[data-col-reset]').addEventListener('click', () => save(DEFAULTS.a1, DEFAULTS.a2));
  return el;
}

/* "Print sheet": hands this character to the paper sheet (charsheet.html) the
   same way the phone does, by leaving a copy under one localStorage key, and
   opens it. A character in the table is not in localStorage otherwise. */
function printBlock(ch) {
  const el = document.createElement('div');
  el.className = 'sblock';
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = 'Print sheet';
  b.addEventListener('click', () => {
    try { localStorage.setItem('arc-print-handoff', JSON.stringify(ch)); } catch { /* private mode: the sheet opens on what it can find */ }
    window.open('../charsheet.html?from=handoff', '_blank', 'noopener');
  });
  el.appendChild(b);
  return el;
}

function notesBlock(ch) {
  const el = block('Notes');
  const ta = document.createElement('textarea');
  ta.className = 'bionotes';
  ta.placeholder = 'Background, ties, secrets, anything the table should remember.';
  ta.value = ch.notes || '';
  ta.addEventListener('input', () => { ch.notes = ta.value; });
  el.appendChild(ta);
  return el;
}

/* Species prose, shown read-only so the sheet carries the flavour without
   making it another thing to maintain by hand. */
function speciesLore(ch) {
  const sp = speciesEntry(ch);
  const parts = speciesLoreParts(sp);
  if (!parts.length) return null;
  const el = block(`${esc(sp.name)}`);

  const wrap = document.createElement('div');
  wrap.innerHTML = parts.map(({ label, text }) => `
    <details class="lorepart">
      <summary>${label}</summary>
      <p>${esc(text)}</p>
    </details>`).join('');
  el.appendChild(wrap);
  return el;
}
