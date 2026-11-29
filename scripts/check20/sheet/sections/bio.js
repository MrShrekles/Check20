/* Bio, the shared sheet section (one-sheet S6).

   The parts of a character that are description rather than mechanics, in
   this order: Name; Species (shown, with a Change button); Details (Age,
   Size, Diet, Language, Motivation, Trinket, Wealth); Colours; Notes;
   Loyalty & NPCs; the species lore; Print sheet.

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
   blocks show) are exported so Node can test them. The loyalty scale and the
   contact edits are scripts/check20/loyalty.js. Notes:
   gaslight/docs/notes/one-sheet-s6.md. */

import { registerSection } from '../mount.js';
import { redrawKeepingFocus } from '../redraw.js';
import { esc } from '../html.js';
import { speciesListIn } from '../lookups.js';
import { speciesLoreParts } from '../../featurelist.js';
import { PRESETS, DEFAULTS, normalisePair } from '../../accent.js';
import {
  LOYALTY_MIN, LOYALTY_MAX, loyaltyVal, loyaltyLabel, loyaltyBand, loyaltySigned,
  stepLoyalty, addNpc, shiftNpc, setNpcNote, removeNpc,
  partyRows, partyMember, shiftParty, removePartyMember, canGain, gainLoyalty, spendLoyalty, loyaltyToSpend, favorLine,
} from '../../loyalty.js';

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
export const BIO_ORDER = ['name', 'species', 'details', 'colours', 'notes', 'npcs', 'lore', 'print'];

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

/* The new-contact form, kept across redraws (the module's, not the
   character's). */
const adding = { name: '', notes: '', loyalty: 0, kind: 'npc', member: '' };
let speciesFailed = false;

/** Clears the new-contact form. */
export function resetBioUi() {
  adding.name = ''; adding.notes = ''; adding.loyalty = 0; adding.kind = 'npc'; adding.member = '';
}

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

const loyHtml = v => `<span class="npcloy ${loyaltyBand(v)}">${esc(loyaltyLabel(v))} <b>${loyaltySigned(v)}</b></span>`;

/* The once-per-rest gain, and spending, under a row. */
const gainBtn = (ch, e, attr) => {
  const done = !canGain(ch, e);
  return `<button type="button" class="tbbtn" ${attr}${done || loyaltyVal(e.loyalty) >= LOYALTY_MAX ? ' disabled' : ''}
    title="${done ? 'Gained since the last long rest' : 'The one gain this long rest'}">${done ? 'Gained &#10003;' : 'Gain +1'}</button>`;
};

function partyHtml(host, ch) {
  const rows = partyRows(ch, host.room?.() || null);
  const body = rows.length ? rows.map((r, i) => `
      <div class="npcrow">
        <span class="npcname">${esc(r.name || 'Someone')}</span>
        <button type="button" class="pstep" data-pty="${i}" data-pty-shift="-1" title="Down one" aria-label="Down one"${r.loyalty <= 0 ? ' disabled' : ''}>&minus;</button>
        <span class="npcloy ${loyaltyBand(r.loyalty)}"><b>${r.loyalty}</b></span>
        <button type="button" class="pstep" data-pty="${i}" data-pty-shift="1" title="Up one" aria-label="Up one"${r.loyalty >= LOYALTY_MAX ? ' disabled' : ''}>+</button>
        ${r.index >= 0 && !r.here ? `<button type="button" class="gaindel" data-pty="${i}" data-pty-del title="Remove" aria-label="Remove ${esc(r.name)}">&times;</button>` : ''}
      </div>
      <div class="npcaddrow">
        ${gainBtn(ch, r, `data-pty="${i}" data-pty-gain`)}
        <button type="button" class="tbbtn" data-pty="${i}" data-pty-spend${r.loyalty < 1 ? ' disabled' : ''} title="Spend 1; Rally and Got Your Back are on Play">Spend 1</button>
        ${r.freeRally ? '<span class="hint">In Sync: next Rally free</span>' : ''}
      </div>`).join('') : '<div class="hint">Party members show here in a room, or add them by name.</div>';
  return block('Party', `
    <p class="hint">Loyalty 0 to +5. One gain with each per long rest.</p>
    <div class="npclist">${body}</div>
    <div class="gainadd">
      <input type="text" data-pty-name maxlength="80" placeholder="Party member" aria-label="New party member" value="${esc(adding.member)}">
      <button type="button" class="tbbtn" data-pty-add>Add</button>
    </div>`);
}

function npcsHtml(ch) {
  const list = Array.isArray(ch.npcs) ? ch.npcs : [];
  const rows = list.length ? list.map((c, i) => {
    const v = loyaltyVal(c.loyalty);
    return `
      <div class="npcrow">
        <span class="npcname">${esc(c.name || 'Someone')}${c.kind === 'faction' ? ' <small>Faction</small>' : ''}</span>
        <button type="button" class="pstep" data-npc-shift="-1" data-i="${i}" title="Down one" aria-label="Down one"${v <= LOYALTY_MIN ? ' disabled' : ''}>&minus;</button>
        ${loyHtml(v)}
        <button type="button" class="pstep" data-npc-shift="1" data-i="${i}" title="Up one" aria-label="Up one"${v >= LOYALTY_MAX ? ' disabled' : ''}>+</button>
        <button type="button" class="gaindel" data-npc-del="${i}" title="Remove" aria-label="Remove ${esc(c.name || 'contact')}">&times;</button>
      </div>
      <div class="npcaddrow">
        ${gainBtn(ch, c, `data-npc-gain="${i}"`)}
        <button type="button" class="tbbtn" data-npc-spend="${i}"${loyaltyToSpend(c) < 1 ? ' disabled' : ''} title="Call in a Favor: spend 1">Spend 1</button>
      </div>
      <input class="npcnote" data-npc-note="${i}" value="${esc(c.notes || '')}"
        placeholder="Role, where to find them, why they feel that way" spellcheck="false" aria-label="Notes on ${esc(c.name || 'contact')}">`;
  }).join('') : '<div class="hint">No contacts added yet.</div>';
  const v = adding.loyalty;
  return block('Contacts', `
    <p class="hint">NPCs and factions. Hostile &minus;5 &middot; Neutral 0 &middot; Devoted +5</p>
    <div class="npclist">${rows}</div>
    <div class="npcadd">
      <div class="gainadd">
        <input type="text" data-npc-name maxlength="80" placeholder="Contact name" aria-label="New contact" value="${esc(adding.name)}">
        <select data-npc-kind aria-label="Kind of contact">
          <option value="npc"${adding.kind === 'npc' ? ' selected' : ''}>NPC</option>
          <option value="faction"${adding.kind === 'faction' ? ' selected' : ''}>Faction</option>
        </select>
        <button type="button" class="tbbtn" data-npc-add>Add</button>
      </div>
      <div class="npcaddrow">
        <button type="button" class="pstep" data-npc-new="-1" title="Down one" aria-label="New contact down one"${v <= LOYALTY_MIN ? ' disabled' : ''}>&minus;</button>
        ${loyHtml(v)}
        <button type="button" class="pstep" data-npc-new="1" title="Up one" aria-label="New contact up one"${v >= LOYALTY_MAX ? ' disabled' : ''}>+</button>
        <input class="npcnote" data-npc-newnote maxlength="240" placeholder="Role, where to find them" aria-label="New contact notes" value="${esc(adding.notes)}">
      </div>
    </div>`);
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
      npcs: () => partyHtml(host, ch) + npcsHtml(ch),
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

  const add = () => {
    const name = el.querySelector('[data-npc-name]')?.value ?? adding.name;
    const notes = el.querySelector('[data-npc-newnote]')?.value ?? adding.notes;
    if (!addNpc(ch, name, adding.loyalty, notes, adding.kind)) { el.querySelector('[data-npc-name]')?.focus(); return; }
    resetBioUi();
    changed('npcs');
  };

  const addMember = () => {
    const name = el.querySelector('[data-pty-name]')?.value ?? adding.member;
    if (!partyMember(ch, { name })) { el.querySelector('[data-pty-name]')?.focus(); return; }
    adding.member = '';
    changed('party');
  };

  const onParty = t => {
    const row = partyRows(ch, host.room?.() || null)[+t.dataset.pty];
    if (!row) return;
    if (t.hasAttribute('data-pty-del')) { if (removePartyMember(ch, row.index)) changed('party'); return; }
    const e = partyMember(ch, row);
    if (t.dataset.ptyShift) shiftParty(e, +t.dataset.ptyShift);
    else if (t.hasAttribute('data-pty-gain')) gainLoyalty(ch, e);
    else if (spendLoyalty(e, 1)) host.say({ type: 'sys', shared: true, text: `${ch.name || 'Someone'} spends 1 loyalty with ${e.name} (${e.loyalty} left).` });
    changed('party');
  };

  const onClick = e => {
    const t = e.target.closest('button');
    if (!t || !el.contains(t) || t.disabled) return;
    if (t.dataset.bioAct === 'species') return host.pickSpecies?.(ch);
    if (t.dataset.bioAct === 'print') return host.printSheet?.(ch);
    if (t.matches('.colpreset')) return saveColours(t.dataset.a1, t.dataset.a2);
    if (t.matches('[data-col-reset]')) return saveColours(DEFAULTS.a1, DEFAULTS.a2);
    if (t.matches('[data-npc-shift]')) {
      if (shiftNpc(ch, +t.dataset.i, +t.dataset.npcShift) !== null) changed('npcs');
      return;
    }
    if (t.matches('[data-npc-del]')) {
      if (removeNpc(ch, +t.dataset.npcDel)) changed('npcs');
      return;
    }
    if (t.matches('[data-npc-new]')) {
      adding.loyalty = stepLoyalty(adding.loyalty, +t.dataset.npcNew);
      return redraw();
    }
    if (t.matches('[data-npc-add]')) return add();
    if (t.matches('[data-pty]')) return onParty(t);
    if (t.matches('[data-pty-add]')) return addMember();
    if (t.dataset.npcGain) { if (gainLoyalty(ch, ch.npcs?.[+t.dataset.npcGain])) changed('npcs'); return; }
    if (t.dataset.npcSpend) {
      const c = ch.npcs?.[+t.dataset.npcSpend];
      if (!spendLoyalty(c, 1)) return;
      host.say({ type: 'sys', shared: true, text: favorLine(ch.name || 'Someone', c.name, 1, c.loyalty) });
      return changed('npcs');
    }
  };

  const onInput = e => {
    const t = e.target;
    if (t.matches('[data-bio]')) {
      if (t.type === 'number') return;          // saved on change
      ch[t.dataset.bio] = bioValue(t.dataset.bio, t.value);
      return changed('text');
    }
    if (t.matches('[data-npc-note]')) {
      if (setNpcNote(ch, +t.dataset.npcNote, t.value)) changed('text');
      return;
    }
    if (t.matches('[data-npc-name]')) { adding.name = t.value; return; }
    if (t.matches('[data-pty-name]')) { adding.member = t.value; return; }
    if (t.matches('[data-npc-newnote]')) { adding.notes = t.value; return; }
    if (t.matches('[data-col]')) host.previewAccent?.(readPair());
  };

  const onChange = e => {
    const t = e.target;
    if (t.matches('[data-bio]')) {
      ch[t.dataset.bio] = bioValue(t.dataset.bio, t.value, true);
      return changed('bio.' + t.dataset.bio);
    }
    if (t.matches('[data-npc-note]')) {
      if (setNpcNote(ch, +t.dataset.npcNote, t.value, true)) changed('npcs');
      return;
    }
    if (t.matches('[data-npc-kind]')) { adding.kind = t.value; return; }
    if (t.matches('[data-col]')) { const c = readPair(); saveColours(c.a1, c.a2); }
  };

  const onKey = e => {
    if (e.key === 'Enter' && e.target.matches('[data-npc-name], [data-npc-newnote]')) { e.preventDefault(); add(); }
    if (e.key === 'Enter' && e.target.matches('[data-pty-name]')) { e.preventDefault(); addMember(); }
  };

  draw();
  el.addEventListener('click', onClick);
  el.addEventListener('input', onInput);
  el.addEventListener('change', onChange);
  el.addEventListener('keydown', onKey);
  return () => {
    live = false;
    el.removeEventListener('click', onClick);
    el.removeEventListener('input', onInput);
    el.removeEventListener('change', onChange);
    el.removeEventListener('keydown', onKey);
  };
}

registerSection('bio', { render });
