/* Loyalty, the shared sheet section (S18): Play's third inner tab.

   Party, then Contacts. A party member's row has the number, the once-a-rest
   gain, spending, Rally, Got Your Back and Scene; a contact's has its band,
   gain, spending (Call in a Favor) and a note. The blocks were Bio's, and the
   Scene picker Play's.

   Mounted by both apps through the host (scripts/check20/sheet/host.js): the
   table by gaslight/scripts/sheet.js, the Companion's Loyalty tab by
   mountSheetSection('loyalty', ...) in scripts/active-sheet.js.

   The rules are scripts/check20/loyalty.js, the scenes
   scripts/check20/loyaltyscenes.js, and Rally and Got Your Back
   sheet/loyaltyrow.js, which Play draws too. Notes:
   gaslight/docs/notes/s16-loyalty.md. */

import { registerSection } from '../mount.js';
import { redrawKeepingFocus } from '../redraw.js';
import { esc } from '../html.js';
import { ALL_CHECKS, checkKey, checkLabel } from '../../rules.js';
import {
  LOYALTY_MIN, LOYALTY_MAX, loyaltyVal, loyaltyLabel, loyaltyBand, loyaltySigned,
  stepLoyalty, addNpc, shiftNpc, setNpcNote, removeNpc,
  partyRows, partyMember, shiftParty, removePartyMember, canGain, gainLoyalty, spendLoyalty, loyaltyToSpend,
  favorLine, sceneEntry,
} from '../../loyalty.js';
import { checksText } from '../../loyaltyscenes.js';
import { loyaltyActionsHtml, useLoyaltyAction } from '../loyaltyrow.js';
import { checkRollOf } from './play.js';

/* The two add forms and the open scene picker, kept across redraws (the
   module's, not the character's). */
const adding = { name: '', notes: '', loyalty: 0, kind: 'npc', member: '' };
let scening = null;

/** Clears the forms and shuts the picker. */
export function resetLoyaltyUi() {
  adding.name = ''; adding.notes = ''; adding.loyalty = 0; adding.kind = 'npc'; adding.member = '';
  scening = null;
}

const block = (title, body) => `<div class="sblock"><h4>${title}</h4>${body}</div>`;

const loyHtml = v => `<span class="npcloy ${loyaltyBand(v)}">${esc(loyaltyLabel(v))} <b>${loyaltySigned(v)}</b></span>`;

/* The once-per-rest gain. */
const gainBtn = (ch, e, attr) => {
  const done = !canGain(ch, e);
  return `<button type="button" class="tbbtn" ${attr}${done || loyaltyVal(e.loyalty) >= LOYALTY_MAX ? ' disabled' : ''}
    title="${done ? 'Gained since the last long rest' : 'The one gain this long rest'}">${done ? 'Gained &#10003;' : 'Gain +1'}</button>`;
};

/* ---- scenes ---- */

/** The scene picked in the open picker, with the first listed of anything unset. */
function pickedScene(data, s) {
  const tier = data?.tiers?.find(t => t.id === s?.tier) || data?.tiers?.[0];
  const scene = tier?.scenes?.find(x => x.name === s?.name) || tier?.scenes?.[0];
  const listed = (scene?.checks || []).map(c => checkKey(c?.check || c)).find(Boolean);
  return { tier, scene, check: s?.check || listed || ALL_CHECKS[0].key };
}

/* Tier, scene, then the check, which the other player picks. */
function scenePicker(host) {
  const data = host.data('loyalty-scenes');
  if (!data) return '<div class="hint">Loading the scenes.</div>';
  const { tier, scene, check } = pickedScene(data, scening);
  const opt = (value, label, on) => `<option value="${esc(value)}"${on ? ' selected' : ''}>${esc(label)}</option>`;
  return `<div class="loyrow">
      <select data-scene-f="tier" aria-label="Kind of scene">${data.tiers.map(t => opt(t.id, t.name, t === tier)).join('')}</select>
      <select data-scene-f="name" aria-label="Scene">${tier.scenes.map(x => opt(x.name, x.name, x === scene)).join('')}</select>
      <select data-scene-f="check" aria-label="Check">${ALL_CHECKS.map(c => opt(c.key, checkLabel(c.key), c.key === check)).join('')}</select>
      <button type="button" class="tbbtn" data-scene-roll>Roll</button>
    </div>
    <div class="hint">${esc(scene.text)} Checks: ${esc(checksText(scene.checks))}. The other player picks.</div>`;
}

/* ---- the two blocks ---- */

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
        <button type="button" class="tbbtn" data-pty="${i}" data-pty-spend${r.loyalty < 1 ? ' disabled' : ''} title="Spend 1 on anything else">Spend 1</button>
        ${r.freeRally ? '<span class="hint">In Sync: next Rally free</span>' : ''}
      </div>
      <div class="loyrow">${loyaltyActionsHtml(r, i)}
      <button type="button" class="tbbtn" data-scene="${i}" aria-expanded="${scening?.i === i}"
        title="A loyalty scene, during a long rest">Scene</button>
      </div>${scening?.i === i ? scenePicker(host) : ''}`).join('') : '<div class="hint">Party members show here in a room, or add them by name.</div>';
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

function render(host, el) {
  const ch = host.getChar();
  let live = true;
  el.classList.add('c20-loyalty');
  if (host.layout === 'touch') el.classList.add('c20-loyalty--touch');

  const draw = () => { el.innerHTML = partyHtml(host, ch) + npcsHtml(ch); };
  const redraw = () => { if (live) redrawKeepingFocus(el, draw); };
  const changed = what => host.changed(ch, what);

  /* The scene file, asked for when a picker is open and it is not here yet. */
  const wantScenes = () => {
    if (!scening || host.data('loyalty-scenes') !== null) return;
    Promise.resolve(host.load('loyalty-scenes')).then(redraw, () => host.toast('The scenes did not load'));
  };

  const add = () => {
    const name = el.querySelector('[data-npc-name]')?.value ?? adding.name;
    const notes = el.querySelector('[data-npc-newnote]')?.value ?? adding.notes;
    if (!addNpc(ch, name, adding.loyalty, notes, adding.kind)) { el.querySelector('[data-npc-name]')?.focus(); return; }
    adding.name = ''; adding.notes = ''; adding.loyalty = 0; adding.kind = 'npc';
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
    if (t.hasAttribute('data-pty-del')) {
      if (removePartyMember(ch, row.index)) { scening = null; changed('party'); }
      return;
    }
    const e = partyMember(ch, row);
    if (t.dataset.ptyShift) shiftParty(e, +t.dataset.ptyShift);
    else if (t.hasAttribute('data-pty-gain')) gainLoyalty(ch, e);
    else if (spendLoyalty(e, 1)) host.say({ type: 'sys', shared: true, text: `${ch.name || 'Someone'} spends 1 loyalty with ${e.name} (${e.loyalty} left).` });
    changed('party');
  };

  /* The scene's roll. A group event takes in the whole party; the others, the
     one on this row. */
  const rollScene = () => {
    const rows = partyRows(ch, host.room?.() || null);
    const row = rows[scening?.i];
    const data = host.data('loyalty-scenes');
    if (!row || !data) return;
    const { tier, scene, check } = pickedScene(data, scening);
    const who = ch.name || 'Someone';
    const names = [who, ...(tier.id === 'group' ? rows : [row]).map(r => r.name)];
    const r = checkRollOf(ch, check);
    r.spec.label = `${scene.name}: ${checkLabel(check)}`;
    r.opts.rolled = msg => host.say(sceneEntry({
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      tier: tier.id, scene: scene.name, clearing: scene.name === 'Clearing the Air',
      total: msg?.total || 0, names,
    }));
    scening = null;
    redraw();
    host.roll(r.spec, r.opts);
  };

  const onClick = e => {
    const t = e.target.closest('button');
    if (!t || !el.contains(t) || t.disabled) return;
    if (useLoyaltyAction(host, ch, el, t)) return;
    if (t.dataset.scene) {
      const i = +t.dataset.scene;
      scening = scening?.i === i ? null : { i };
      redraw();
      return wantScenes();
    }
    if (t.hasAttribute('data-scene-roll')) return rollScene();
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
    if (t.matches('[data-npc-note]')) {
      if (setNpcNote(ch, +t.dataset.npcNote, t.value)) changed('text');
      return;
    }
    if (t.matches('[data-npc-name]')) { adding.name = t.value; return; }
    if (t.matches('[data-pty-name]')) { adding.member = t.value; return; }
    if (t.matches('[data-npc-newnote]')) adding.notes = t.value;
  };

  const onChange = e => {
    const t = e.target;
    if (t.dataset.sceneF && scening) {
      const f = t.dataset.sceneF;
      scening[f] = t.value;
      if (f === 'tier') delete scening.name;
      if (f !== 'check') delete scening.check;
      return redraw();
    }
    if (t.matches('[data-npc-note]')) {
      if (setNpcNote(ch, +t.dataset.npcNote, t.value, true)) changed('npcs');
      return;
    }
    if (t.matches('[data-npc-kind]')) adding.kind = t.value;
  };

  const onKey = e => {
    if (e.key === 'Enter' && e.target.matches('[data-npc-name], [data-npc-newnote]')) { e.preventDefault(); add(); }
    if (e.key === 'Enter' && e.target.matches('[data-pty-name]')) { e.preventDefault(); addMember(); }
  };

  draw();
  wantScenes();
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

registerSection('loyalty', { render });
