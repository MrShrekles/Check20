/* Loyalty & NPCs: the character's own contacts and how far each trusts them.

   `ch.npcs`, an array of { name, loyalty, notes }, the Companion's shape
   (active-sheet.js renderNpcList), which the one shape carries both ways.
   This is the player's list; the party's shared loyalty tracks are a
   different list on the room (party.js, the Party panel). The scale and its
   bands are party.js's, which copied the Companion's, so a number means the
   same on every screen. */

import { esc } from './dom.js';
import { LOYALTY_MIN, LOYALTY_MAX, loyaltyVal, loyaltyLabel, loyaltyBand } from './party.js';

const clamp = n => Math.max(LOYALTY_MIN, Math.min(LOYALTY_MAX, n));

/** Add a contact; false when the name is empty. Pure. */
export function addNpc(ch, name, loyalty = 0, notes = '') {
  const n = String(name ?? '').trim().slice(0, 80);
  if (!n) return false;
  (ch.npcs = Array.isArray(ch.npcs) ? ch.npcs : []).push({
    name: n, loyalty: clamp(loyaltyVal(loyalty)), notes: String(notes ?? '').trim().slice(0, 240),
  });
  return true;
}

/** Shift one contact's loyalty by `by`, clamped to -5..+5. Returns the new value or null. Pure. */
export function shiftNpc(ch, i, by) {
  const npc = ch.npcs?.[i];
  if (!npc) return null;
  npc.loyalty = clamp(loyaltyVal(npc.loyalty) + Math.round(+by || 0));
  return npc.loyalty;
}

/** The block, as an `.sblock`. */
export function npcsBlock(ch, onChanged) {
  const list = Array.isArray(ch.npcs) ? ch.npcs : [];
  const el = document.createElement('div');
  el.className = 'sblock';
  el.innerHTML = `
    <h4>Loyalty &amp; NPCs</h4>
    <p class="hint">Hostile &minus;5 &middot; Neutral 0 &middot; Devoted +5</p>
    <div class="npclist">
      ${list.length ? list.map((c, i) => {
    const v = loyaltyVal(c.loyalty);
    return `
        <div class="npcrow">
          <span class="npcname">${esc(c.name || 'Someone')}</span>
          <button class="pstep" data-npc-shift="-1" data-i="${i}" title="Down one"${v <= LOYALTY_MIN ? ' disabled' : ''}>&minus;</button>
          <span class="npcloy ${loyaltyBand(v)}">${esc(loyaltyLabel(v))} <b>${v > 0 ? '+' : ''}${v}</b></span>
          <button class="pstep" data-npc-shift="1" data-i="${i}" title="Up one"${v >= LOYALTY_MAX ? ' disabled' : ''}>+</button>
          <button class="gaindel" data-npc-del="${i}" title="Remove" aria-label="Remove ${esc(c.name || 'contact')}">&times;</button>
        </div>
        <input class="npcnote" data-npc-note="${i}" value="${esc(c.notes || '')}"
          placeholder="Role, where to find them, why they feel that way" spellcheck="false">`;
  }).join('') : '<div class="hint">No contacts added yet.</div>'}
    </div>
    <div class="gainadd">
      <input type="text" data-npc-name maxlength="80" placeholder="Contact name" aria-label="New contact">
      <button class="tbbtn" data-npc-add>Add</button>
    </div>`;

  const nameIn = el.querySelector('[data-npc-name]');
  const add = () => { if (addNpc(ch, nameIn.value)) onChanged(ch); };
  el.querySelector('[data-npc-add]').addEventListener('click', add);
  nameIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
  el.querySelectorAll('[data-npc-shift]').forEach(b => b.addEventListener('click', () => {
    if (shiftNpc(ch, +b.dataset.i, +b.dataset.npcShift) !== null) onChanged(ch);
  }));
  el.querySelectorAll('[data-npc-del]').forEach(b => b.addEventListener('click', () => {
    ch.npcs.splice(+b.dataset.npcDel, 1);
    onChanged(ch);
  }));
  el.querySelectorAll('[data-npc-note]').forEach(i => i.addEventListener('change', () => {
    const npc = ch.npcs[+i.dataset.npcNote];
    if (!npc) return;
    npc.notes = i.value.trim().slice(0, 240);
    onChanged(ch);
  }));
  return el;
}
