/* Loyalty, the shared sheet section (S18): Play's third inner tab.

   Laid out as the user drew it (2026-12-01):
     the rules, collapsed, with the scene ideas inside
     Party     each member: name, - n +, a note. Added from the room's
               players (autocomplete) or by name.
     Contacts  each: name, type, - band +, and under it location, origin, note.

   The number is stepped by hand; a step up is the rest's one gain and the row
   says so. Spending is just a step down. Rally and Got Your Back are on Play
   (sheet/loyaltyrow.js); scenes are played at the table and their ideas read
   here, never rolled.

   Mounted by both apps through the host (scripts/check20/sheet/host.js): the
   table by gaslight/scripts/sheet.js, the Companion's Loyalty tab by
   mountSheetSection('loyalty', ...) in scripts/active-sheet.js.

   The rules are scripts/check20/loyalty.js. Notes:
   gaslight/docs/notes/s16-loyalty.md. */

import { registerSection } from '../mount.js';
import { redrawKeepingFocus } from '../redraw.js';
import { esc } from '../html.js';
import {
  LOYALTY_MIN, LOYALTY_MAX, loyaltyVal, loyaltyLabel, loyaltyBand, loyaltySigned,
  addNpc, removeNpc, setContactField, setContactKind, CONTACT_KINDS, contactKindLabel,
  partyMember, removePartyMember, setPartyNote, stepEntry, canGain, roomChoices,
} from '../../loyalty.js';
import { checksText } from '../../loyaltyscenes.js';

/* Kept across redraws (the module's, not the character's): the two add
   forms, and which rows and folds are open. */
const adding = { name: '', kind: 'npc', member: '' };
const open = new Set();

/** Clears the forms and shuts everything. */
export function resetLoyaltyUi() {
  adding.name = ''; adding.kind = 'npc'; adding.member = '';
  open.clear();
}

/* The glossary entries the rules fold shows, in this order. */
export const LOYALTY_TERMS = ['Loyalty', 'The Party', 'Rally', 'Got Your Back', 'Loyalty Scene', 'Call in a Favor'];

const block = (title, body) => `<div class="sblock"><h4>${title}</h4>${body}</div>`;
const fold = (key, title, body) =>
  `<details class="loyfold" data-fold="${key}"${open.has(key) ? ' open' : ''}><summary>${title}</summary>${body}</details>`;

const loyHtml = v => `<span class="npcloy ${loyaltyBand(v)}">${esc(loyaltyLabel(v))} <b>${loyaltySigned(v)}</b></span>`;

/* - n + for one row, and a tick once it has gained this rest. `at` is the
   row's data attributes, `badge` the number between the buttons. */
function stepper(ch, e, v, lo, at, label, badge) {
  const gained = !canGain(ch, e);
  return `<button type="button" class="pstep" ${at} data-step="-1" title="Down one (spend or lose)" aria-label="${esc(label)} down one"${v <= lo ? ' disabled' : ''}>&minus;</button>
        ${badge}
        <button type="button" class="pstep" ${at} data-step="1" title="${gained ? 'Up one (already gained this long rest)' : 'Up one'}" aria-label="${esc(label)} up one"${v >= LOYALTY_MAX ? ' disabled' : ''}>+</button>
        <span class="loygained" title="Gained since the last long rest">${gained ? '&#10003;' : ''}</span>`;
}

const toggle = (key, label) =>
  `<button type="button" class="loymore" data-open="${key}" aria-expanded="${open.has(key)}" title="${open.has(key) ? 'Hide' : 'Show'} details" aria-label="Details for ${esc(label)}">${open.has(key) ? '&#9662;' : '&#9656;'}</button>`;

/* ---- the rules ---- */

function sceneIdeas(data) {
  if (!data?.tiers) return '<div class="hint">Loading the scenes.</div>';
  return data.tiers.map(t => `
      <div class="loytier">
        <b>${esc(t.name)}</b> <span class="hint">${esc(t.text || '')}</span>
        <div class="hint">Success: ${esc(t.success || '')} Failure: ${esc(t.failure || '')}</div>
        <ul>${t.scenes.map(s => `<li><b>${esc(s.name)}</b>: ${esc(s.text || '')} <i>${esc(checksText(s.checks))}</i>${
          s.prompts?.length ? `<div class="hint">${s.prompts.map(esc).join(' ')}</div>` : ''}</li>`).join('')}</ul>
      </div>`).join('');
}

function rulesHtml(host) {
  const g = host.data('glossary') || [];
  const terms = LOYALTY_TERMS.map(t => g.find(e => e.term === t)).filter(Boolean);
  const body = terms.length
    ? `<dl class="loyrules">${terms.map(e => `<dt>${esc(e.term === 'The Party' ? 'Party' : e.term)}</dt><dd>${esc(e.definition)}</dd>`).join('')}</dl>`
    : '<div class="hint">Loading the rules.</div>';
  return fold('rules', 'Loyalty rules', body + fold('ideas', 'Scene ideas', sceneIdeas(host.data('loyalty-scenes'))));
}

/* ---- Party ---- */

function partyHtml(host, ch) {
  const list = Array.isArray(ch.party) ? ch.party : [];
  const rows = list.length ? list.map((e, i) => {
    const v = Math.max(0, loyaltyVal(e.loyalty));
    const key = 'p' + i;
    const name = e.name || 'Someone';
    const at = `data-pty="${i}"`;
    return `
      <div class="npcrow">
        <span class="npcname">${esc(name)}</span>
        ${stepper(ch, e, v, 0, at, name, `<span class="npcloy npcloy--n ${loyaltyBand(v)}"><b>${v}</b></span>`)}
        ${toggle(key, name)}
      </div>${open.has(key) ? `
      <div class="npcaddrow">
        <input class="npcnote" data-pty-note="${i}" maxlength="240" value="${esc(e.notes || '')}" placeholder="Note" spellcheck="false" aria-label="Note on ${esc(name)}">
        <button type="button" class="gaindel" data-pty-del="${i}" title="Remove" aria-label="Remove ${esc(name)}">&times;</button>
      </div>` : ''}`;
  }).join('') : '<div class="hint">No party members added yet.</div>';

  const choices = roomChoices(ch, host.room?.() || null);
  const datalist = choices.length
    ? `<datalist id="c20-loy-room">${choices.map(p => `<option value="${esc(p.name)}">${esc(p.player ? `${p.name} (${p.player})` : p.name)}</option>`).join('')}</datalist>`
    : '';
  return block('Party', `
    <p class="hint">You can only gain with a party member once per long rest.</p>
    <div class="npclist">${rows}</div>
    <div class="gainadd">
      <input type="text" data-pty-name maxlength="80" placeholder="${choices.length ? 'Pick a player in the room' : 'Party member'}" aria-label="New party member"${choices.length ? ' list="c20-loy-room"' : ''} value="${esc(adding.member)}">
      <button type="button" class="tbbtn" data-pty-add>Add</button>
    </div>${datalist}`);
}

/* ---- Contacts ---- */

const kindSelect = (attr, on) => `<select ${attr} aria-label="Type">${CONTACT_KINDS.map(([k, l]) => `<option value="${k}"${k === on ? ' selected' : ''}>${l}</option>`).join('')}</select>`;

function npcsHtml(ch) {
  const list = Array.isArray(ch.npcs) ? ch.npcs : [];
  const rows = list.length ? list.map((c, i) => {
    const v = loyaltyVal(c.loyalty);
    const key = 'c' + i;
    const name = c.name || 'Someone';
    const kind = c.kind || 'npc';
    const field = (f, ph) => `<input class="npcnote" data-npc-f="${f}" data-i="${i}" maxlength="${f === 'notes' ? 240 : 80}" value="${esc(c[f] || '')}" placeholder="${ph}" spellcheck="false" aria-label="${ph} of ${esc(name)}">`;
    const where = [c.location, c.origin].filter(Boolean).map(esc).join(' &middot; ');
    return `
      <div class="npcrow">
        <span class="npcname">${esc(name)} <small>${esc(contactKindLabel(kind))}</small></span>
        ${stepper(ch, c, v, LOYALTY_MIN, `data-npc="${i}"`, name, loyHtml(v))}
        ${toggle(key, name)}
      </div>${open.has(key) ? `
      <div class="loydetail">
        <div class="npcaddrow">${kindSelect(`data-npc-kind="${i}"`, kind)}${field('location', 'Location')}${field('origin', 'Origin')}</div>
        <div class="npcaddrow">${field('notes', 'Note')}
          <button type="button" class="gaindel" data-npc-del="${i}" title="Remove" aria-label="Remove ${esc(name)}">&times;</button></div>
      </div>` : (where || c.notes ? `<div class="loysub hint">${where}${where && c.notes ? ' &middot; ' : ''}${esc(c.notes || '')}</div>` : '')}`;
  }).join('') : '<div class="hint">No contacts added yet.</div>';
  return block('Contacts', `
    <p class="hint">Anyone outside the party: NPCs, monsters, businesses, factions. Hostile &minus;5 &middot; Neutral 0 &middot; Devoted +5. Spend with Call in a Favor.</p>
    <div class="npclist">${rows}</div>
    <div class="gainadd">
      <input type="text" data-npc-name maxlength="80" placeholder="Contact name" aria-label="New contact" value="${esc(adding.name)}">
      ${kindSelect('data-npc-newkind', adding.kind)}
      <button type="button" class="tbbtn" data-npc-add>Add</button>
    </div>`);
}

function render(host, el) {
  const ch = host.getChar();
  let live = true;
  el.classList.add('c20-loyalty');
  if (host.layout === 'touch') el.classList.add('c20-loyalty--touch');

  const draw = () => { el.innerHTML = rulesHtml(host) + partyHtml(host, ch) + npcsHtml(ch); };
  const redraw = () => { if (live) redrawKeepingFocus(el, draw); };
  const changed = what => host.changed(ch, what);

  /* The rules and the scene ideas, asked for once the fold is open. */
  const want = () => {
    if (!open.has('rules')) return;
    const missing = ['glossary', 'loyalty-scenes'].filter(n => host.data(n) === null);
    if (missing.length) Promise.resolve(host.load(...missing)).then(redraw, () => host.toast('The loyalty rules did not load'));
  };

  const addContact = () => {
    const name = el.querySelector('[data-npc-name]')?.value ?? adding.name;
    if (!addNpc(ch, name, 0, '', adding.kind)) { el.querySelector('[data-npc-name]')?.focus(); return; }
    adding.name = '';
    changed('npcs');
  };

  /* A pick from the room's list keeps that player's id, so the row follows
     them if the character is renamed. */
  const addMember = () => {
    const name = String(el.querySelector('[data-pty-name]')?.value ?? adding.member).trim();
    const peer = roomChoices(ch, host.room?.() || null).find(p => p.name.toLowerCase() === name.toLowerCase());
    if (!partyMember(ch, { id: peer?.uid || '', name: peer?.name || name })) { el.querySelector('[data-pty-name]')?.focus(); return; }
    adding.member = '';
    changed('party');
  };

  const onClick = e => {
    const t = e.target.closest('button');
    if (!t || !el.contains(t) || t.disabled) return;
    const d = t.dataset;
    if (d.open) {
      if (open.has(d.open)) open.delete(d.open); else open.add(d.open);
      return redraw();
    }
    if (d.step && d.pty !== undefined) {
      if (stepEntry(ch, ch.party?.[+d.pty], +d.step, 'party') !== null) changed('party');
      return;
    }
    if (d.step && d.npc !== undefined) {
      if (stepEntry(ch, ch.npcs?.[+d.npc], +d.step, 'npcs') !== null) changed('npcs');
      return;
    }
    if (d.ptyDel !== undefined) {
      if (removePartyMember(ch, +d.ptyDel)) { open.clear(); changed('party'); }
      return;
    }
    if (d.npcDel !== undefined) {
      if (removeNpc(ch, +d.npcDel)) { open.clear(); changed('npcs'); }
      return;
    }
    if (t.hasAttribute('data-pty-add')) return addMember();
    if (t.hasAttribute('data-npc-add')) return addContact();
  };

  /* The folds open and shut themselves; remember which, for the next draw. */
  const onToggle = e => {
    const key = e.target?.dataset?.fold;
    if (!key) return;
    if (e.target.open) open.add(key); else open.delete(key);
    want();
  };

  const onInput = e => {
    const t = e.target;
    if (t.dataset.ptyNote !== undefined) { if (setPartyNote(ch, +t.dataset.ptyNote, t.value)) changed('text'); return; }
    if (t.dataset.npcF) { if (setContactField(ch, +t.dataset.i, t.dataset.npcF, t.value)) changed('text'); return; }
    if (t.matches('[data-npc-name]')) { adding.name = t.value; return; }
    if (t.matches('[data-pty-name]')) adding.member = t.value;
  };

  const onChange = e => {
    const t = e.target;
    if (t.dataset.ptyNote !== undefined) { if (setPartyNote(ch, +t.dataset.ptyNote, t.value, true)) changed('party'); return; }
    if (t.dataset.npcF) { if (setContactField(ch, +t.dataset.i, t.dataset.npcF, t.value, true)) changed('npcs'); return; }
    if (t.dataset.npcKind !== undefined) { if (setContactKind(ch, +t.dataset.npcKind, t.value)) changed('npcs'); return; }
    if (t.matches('[data-npc-newkind]')) adding.kind = t.value;
  };

  const onKey = e => {
    if (e.key !== 'Enter') return;
    if (e.target.matches('[data-npc-name]')) { e.preventDefault(); addContact(); }
    if (e.target.matches('[data-pty-name]')) { e.preventDefault(); addMember(); }
  };

  draw();
  want();
  el.addEventListener('click', onClick);
  el.addEventListener('toggle', onToggle, true);
  el.addEventListener('input', onInput);
  el.addEventListener('change', onChange);
  el.addEventListener('keydown', onKey);
  return () => {
    live = false;
    el.removeEventListener('click', onClick);
    el.removeEventListener('toggle', onToggle, true);
    el.removeEventListener('input', onInput);
    el.removeEventListener('change', onChange);
    el.removeEventListener('keydown', onKey);
  };
}

registerSection('loyalty', { render });
