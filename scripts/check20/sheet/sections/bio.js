/* Bio, the shared sheet section (one-sheet S6).

   The parts of a character that are description rather than mechanics, in
   this order: Name; Species (shown, with a Change button); Details (Age,
   Size, Diet, Language, Motivation, Trinket, Wealth); Colours; Notes; the
   species lore; Print sheet. Loyalty has its own tab (S18,
   sections/loyalty.js).

   Written once and mounted by both apps through the host
   (scripts/check20/sheet/host.js): the table's rail by gaslight/scripts/bio.js
   with gaslight/scripts/sheethost.js, the Companion's Bio tab by
   mountSheetSection('bio', ...) in scripts/active-sheet.js. The table's
   "Your account" block is the table's own and is added after the section by
   bio.js; it is not part of this.

   Four optional host members, each app keeping its own way of doing them:
     pickSpecies(ch)    open the app's own species picker (S8 decides one).
                        Without it there is no Change button.
     previewAccent(pair)  show a colour pair while the picker is dragged,
                        before it is saved.
     printSheet(ch)     hand the character to charsheet.html. Without it
                        there is no Print sheet button.
   Text fields save as the player types with changed(ch, 'text') (no
   redraw), then once more as an ordinary change when they leave the field.

   The pure parts (field list and order, wealth, the species line, which
   blocks show) are exported so Node can test them. Notes:
   gaslight/docs/notes/one-sheet-s6.md. */

import { registerSection } from '../mount.js';
import { redrawKeepingFocus } from '../redraw.js';
import { esc } from '../html.js';
import { speciesListIn } from '../lookups.js';
import { speciesLoreParts } from '../../featurelist.js';
import { PRESETS, DEFAULTS, normalisePair } from '../../accent.js';

/* ---- the model: pure ---- */

/** The Details grid: [key on the character, label, input type]. */
export const BIO_FIELDS = [
  ['age', 'Age', 'text'],
  ['size', 'Size', 'text'],
  ['diet', 'Diet', 'text'],
  ['language', 'Language', 'text'],
  ['motivation', 'Motivation', 'text'],
  ['trinket', 'Trinket', 'text'],
  // Wealth moved to the top of Inventory, beside Armor and Wounds (S6b B5).
];

/** The blocks, top to bottom. */
export const BIO_ORDER = ['name', 'species', 'details', 'colours', 'notes', 'lore', 'print'];

/** Wealth as stored: a number, never below 0 (the Companion's rule). */
export const wealthOf = raw => Math.max(0, +raw || 0);

/** What a field holds after an edit. Single-line text is trimmed once the
    player leaves it (`final`), never while typing; Notes keep their spacing. */
export function bioValue(key, raw, final = false) {
  if (key === 'wealth') return wealthOf(raw);
  const s = String(raw ?? '');
  return final && key !== 'notes' ? s.trim() : s;
}

/** The character's species entry: by name and lineage, else by name. */
export function speciesOf(species, ch) {
  if (!ch?.species) return null;
  const list = speciesListIn(species);
  return list.find(s => s.name === ch.species && (s.lineage || '') === (ch.speciesLineage || ''))
    || list.find(s => s.name === ch.species) || null;
}

/** The Species line: the name, and lineage and option underneath. */
export function speciesLine(ch, sp) {
  const name = String(ch?.species || '').trim();
  const sub = [ch?.speciesLineage || sp?.lineage, ch?.speciesOption || sp?.option]
    .map(s => String(s || '').trim()).filter(Boolean);
  return { name, sub: [...new Set(sub)].join(' · ') };
}

/** Which blocks show: lore only when the species has some, the Print button
    only when the host can print. Always in BIO_ORDER. */
export function bioBlocks(host, sp) {
  return BIO_ORDER.filter(b =>
    b === 'lore' ? speciesLoreParts(sp).length > 0
      : b === 'print' ? typeof host?.printSheet === 'function'
        : true);
}

/** The colours the pickers start on. */
export const pairOf = ch => normalisePair(ch?.theme) || DEFAULTS;

/* ---- drawing ---- */

let speciesFailed = false;

const block = (title, body, cls = '') => `<div class="sblock${cls ? ' ' + cls : ''}"><h4>${title}</h4>${body}</div>`;

function nameHtml(ch) {
  return block('Name', `
    <input type="text" class="bioname" data-bio="name" value="${esc(ch.name || '')}" placeholder="Name" aria-label="Name" maxlength="80">`);
}

function speciesHtml(host, ch, sp) {
  const { name, sub } = speciesLine(ch, sp);
  const change = typeof host.pickSpecies === 'function'
    ? `<button type="button" class="tbbtn" data-bio-act="species">${name ? 'Change' : 'Choose'}</button>` : '';
  return block('Species', `
    <div class="biospecies">
      <span class="biosp${name ? '' : ' none'}">${esc(name || 'None chosen')}${sub ? `<small>${esc(sub)}</small>` : ''}</span>
      ${change}
    </div>`);
}

function detailsHtml(ch) {
  return block('Details', `
    <div class="biogrid">${BIO_FIELDS.map(([key, label, type]) => `
      <label class="biofield${key === 'motivation' || key === 'trinket' ? ' wide' : ''}">
        <span>${label}</span>
        <input type="${type}" data-bio="${key}" value="${esc(type === 'number' ? wealthOf(ch[key]) : ch[key] ?? '')}"${type === 'number' ? ' min="0" inputmode="numeric"' : ''}>
      </label>`).join('')}
    </div>`);
}

function coloursHtml(ch) {
  const pair = pairOf(ch);
  return block('Colours', `
    <div class="colpresets">${PRESETS.map(p => `
      <button type="button" class="colpreset" data-a1="${p.a1}" data-a2="${p.a2}" title="${esc(p.name)}" aria-label="${esc(p.name)}"
        style="background:linear-gradient(135deg, ${p.a1} 50%, ${p.a2} 50%)"></button>`).join('')}</div>
    <div class="colrow">
      <label class="biofield"><span>Primary</span><input type="color" data-col="a1" value="${pair.a1}"></label>
      <label class="biofield"><span>Secondary</span><input type="color" data-col="a2" value="${pair.a2}"></label>
      <button type="button" class="tbbtn" data-col-reset>Reset</button>
    </div>`);
}

function notesHtml(ch) {
  return block('Notes', `
    <textarea class="bionotes" data-bio="notes" placeholder="Background, ties, secrets, anything the table should remember.">${esc(ch.notes || '')}</textarea>`);
}

function loreHtml(sp) {
  return block(esc(sp.name), speciesLoreParts(sp).map(({ label, text }) => `
    <details class="lorepart">
      <summary>${esc(label)}</summary>
      <p>${esc(text)}</p>
    </details>`).join(''));
}

const printHtml = () => '<div class="sblock bioprint"><button type="button" class="tbbtn" data-bio-act="print">Print sheet</button></div>';

function render(host, el) {
  const ch = host.getChar();
  let live = true;
  el.classList.add('c20-bio');
  if (host.layout === 'touch') el.classList.add('c20-bio--touch');

  const draw = () => {
    const sp = speciesOf(host.data('species'), ch);
    const parts = {
      name: () => nameHtml(ch),
      species: () => speciesHtml(host, ch, sp),
      details: () => detailsHtml(ch),
      colours: () => coloursHtml(ch),
      notes: () => notesHtml(ch),
      lore: () => loreHtml(sp),
      print: printHtml,
    };
    el.innerHTML = bioBlocks(host, sp).map(b => parts[b]()).join('');
  };
  const redraw = () => { if (live) redrawKeepingFocus(el, draw); };
  const changed = what => host.changed(ch, what);

  /* The lore needs species.json. Asked for once; a file that does not load
     leaves the lore off rather than asking again on every draw. */
  if (ch.species && host.data('species') === null && !speciesFailed) {
    Promise.resolve(host.load('species')).then(redraw, () => { speciesFailed = true; });
  }

  const readPair = () => ({
    a1: el.querySelector('[data-col="a1"]')?.value || DEFAULTS.a1,
    a2: el.querySelector('[data-col="a2"]')?.value || DEFAULTS.a2,
  });
  const saveColours = (a1, a2) => { ch.theme = { a1, a2 }; changed('bio.theme'); };

  const onClick = e => {
    const t = e.target.closest('button');
    if (!t || !el.contains(t) || t.disabled) return;
    if (t.dataset.bioAct === 'species') return host.pickSpecies?.(ch);
    if (t.dataset.bioAct === 'print') return host.printSheet?.(ch);
    if (t.matches('.colpreset')) return saveColours(t.dataset.a1, t.dataset.a2);
    if (t.matches('[data-col-reset]')) return saveColours(DEFAULTS.a1, DEFAULTS.a2);
  };

  const onInput = e => {
    const t = e.target;
    if (t.matches('[data-bio]')) {
      if (t.type === 'number') return;          // saved on change
      ch[t.dataset.bio] = bioValue(t.dataset.bio, t.value);
      return changed('text');
    }
    if (t.matches('[data-col]')) host.previewAccent?.(readPair());
  };

  const onChange = e => {
    const t = e.target;
    if (t.matches('[data-bio]')) {
      ch[t.dataset.bio] = bioValue(t.dataset.bio, t.value, true);
      return changed('bio.' + t.dataset.bio);
    }
    if (t.matches('[data-col]')) { const c = readPair(); saveColours(c.a1, c.a2); }
  };

  draw();
  el.addEventListener('click', onClick);
  el.addEventListener('input', onInput);
  el.addEventListener('change', onChange);
  return () => {
    live = false;
    el.removeEventListener('click', onClick);
    el.removeEventListener('input', onInput);
    el.removeEventListener('change', onChange);
  };
}

registerSection('bio', { render });
