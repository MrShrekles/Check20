/* The Narrator sheet's Rolls tab (S19): pins, any check, dice, and the
   Narrator's own quick attacks, the blank sheet that stands in for any
   monster or event.

   Every roll goes the table's usual way: a check or an attack through the roll
   tray (askRoll), dice through rollDice. The data is nsheetdata.js. */

import { ui } from './state.js';
import { esc } from './dom.js';
import { askRoll } from './rolltray.js';
import { rollCheck, rollDice } from './chat.js';
import { damageTables, ensureTableData } from './tables.js';
import { addEntry, editEntry, removeEntry, moveEntry, togglePin, movePin, pinAt, pinned, attackRoll, eventRoll } from './nsheetdata.js';
import { ALL_CHECKS } from '../../scripts/check20/rules.js';
import { STAT_RANGES } from '../../scripts/check20/inventory.js';

/* What is typed in the two roll boxes, and the attack open for editing. */
const form = { check: '', mod: 0, adv: 'flat', dice: '' };
let editing = '';

/* A quick attack is aimed from whatever token is selected, if one is. */
const fromSelected = () => (ui.sel.item?.kind === 'token' ? ui.sel.item : null);

/** Roll a quick attack: the same tray and card as a monster's attack. */
export function rollQuick(a) {
  askRoll(attackRoll(a), { desc: a.text || '', aim: { range: a.range || '', from: fromSelected } }, rollCheck);
}

/** Roll what an event rolls: a quick attack, or its dice. */
export function rollEvent(sheet, ev) {
  const r = eventRoll(sheet, ev);
  if (r?.attack) rollQuick(r.attack);
  else if (r?.dice) rollDice({ charName: 'Narrator', label: ev.name || '', formula: r.dice });
}

const signed = n => `${n >= 0 ? '+' : ''}${n}`;
const summary = a => [signed(+a.mod || 0), [a.damage, a.type].filter(Boolean).join(' '), a.range].filter(Boolean).join(' · ');

const option = (value, label, on) => `<option value="${esc(value)}"${on ? ' selected' : ''}>${esc(label)}</option>`;
/* A stored value that is not in the list keeps its place rather than being rewritten. */
const choices = (list, value, none) => option('', none, !value)
  + (value && !list.includes(value) ? [value, ...list] : list).map(v => option(v, v, v === value)).join('');

function pinsHTML(sheet) {
  const list = pinned(sheet);
  if (!list.length) return '<p class="phint">Pin an attack or an event and it sits here.</p>';
  return `<div class="nspins">${list.map((p, i) => `
    <span class="nspin">
      <button type="button" class="tbbtn tb-atk" data-ns="pinroll" data-kind="${p.kind}" data-id="${esc(p.id)}"
        title="${p.kind === 'event' ? 'Roll this event' : esc(summary(p.entry))}">${esc(p.entry.name || 'Unnamed')}</button>
      <button type="button" class="pstep sm" data-ns="pinleft" data-kind="${p.kind}" data-id="${esc(p.id)}" title="Earlier"${i ? '' : ' disabled'}>&lsaquo;</button>
      <button type="button" class="pstep sm" data-ns="pinright" data-kind="${p.kind}" data-id="${esc(p.id)}" title="Later"${i < list.length - 1 ? '' : ' disabled'}>&rsaquo;</button>
      <button type="button" class="pstep sm" data-ns="unpin" data-kind="${p.kind}" data-id="${esc(p.id)}" title="Unpin">&times;</button>
    </span>`).join('')}</div>`;
}

function editorHTML(a) {
  return `<div class="nsform">
    <label>Name<input data-nsf="name" value="${esc(a.name)}" maxlength="60"></label>
    <label>Bonus<input data-nsf="mod" type="number" value="${+a.mod || 0}"></label>
    <label>Damage<input data-nsf="damage" value="${esc(a.damage)}" maxlength="40" placeholder="1d6+2"></label>
    <label>Type<select data-nsf="type">${choices(Object.keys(damageTables()), a.type, 'No type')}</select></label>
    <label>Range<select data-nsf="range">${choices(STAT_RANGES, a.range, 'No range')}</select></label>
    <label class="wide">Text<textarea data-nsf="text" rows="2" maxlength="600" placeholder="Goes on the card.">${esc(a.text)}</textarea></label>
  </div>`;
}

function attacksHTML(sheet) {
  const rows = sheet.attacks.map((a, i) => `
    <div class="nsrow">
      <button type="button" class="tbbtn tb-atk" data-ns="roll" data-id="${esc(a.id)}" title="Roll it">${esc(a.name || 'Unnamed')}</button>
      <span class="nssum">${esc(summary(a))}</span>
      <button type="button" class="pstep sm${pinAt(sheet, 'attack', a.id) >= 0 ? ' lit' : ''}" data-ns="pin" data-id="${esc(a.id)}" title="Pin to the top">&#9733;</button>
      <button type="button" class="pstep sm${editing === a.id ? ' lit' : ''}" data-ns="edit" data-id="${esc(a.id)}" title="Edit">&#9998;</button>
      <button type="button" class="pstep sm" data-ns="up" data-id="${esc(a.id)}" title="Up"${i ? '' : ' disabled'}>&uarr;</button>
      <button type="button" class="pstep sm" data-ns="down" data-id="${esc(a.id)}" title="Down"${i < sheet.attacks.length - 1 ? '' : ' disabled'}>&darr;</button>
      <button type="button" class="pstep sm" data-ns="remove" data-id="${esc(a.id)}" title="Delete">&times;</button>
    </div>${editing === a.id ? editorHTML(a) : ''}`).join('');
  return rows || '<p class="pnone">No quick attacks.</p>';
}

function draw(el, ctx) {
  const { sheet } = ctx;
  el.innerHTML = `
    <div class="sblock"><h4>Pinned</h4>${pinsHTML(sheet)}</div>
    <div class="sblock"><h4>Roll</h4>
      <div class="nsrow">
        <select data-nsr="check" aria-label="Check">${option('', 'Check', !form.check)}${ALL_CHECKS.map(c => option(c.label, c.label, form.check === c.label)).join('')}</select>
        <input type="number" class="nsnum" data-nsr="mod" value="${form.mod}" title="Bonus" aria-label="Bonus">
        <select data-nsr="adv" aria-label="Advantage or Disadvantage">${option('flat', 'Normal', form.adv === 'flat')}${option('adv', 'Advantage', form.adv === 'adv')}${option('dis', 'Disadvantage', form.adv === 'dis')}</select>
        <button type="button" class="tbbtn" data-ns="check">Roll</button>
        <button type="button" class="tbbtn" data-ns="d20" title="A plain d20, nothing added">d20</button>
      </div>
      <div class="nsrow">
        <input class="nsgrow" data-nsr="dice" value="${esc(form.dice)}" placeholder="2d6+1" aria-label="Dice">
        <button type="button" class="tbbtn" data-ns="dice">Roll dice</button>
      </div>
    </div>
    <div class="sblock"><h4>Quick attacks</h4>${attacksHTML(sheet)}
      <button type="button" class="tbbtn" data-ns="add">Add attack</button>
    </div>`;

  // The damage types come with the tables; draw again once they are here.
  if (editing && !Object.keys(damageTables()).length) ensureTableData().then(ctx.redraw).catch(() => { });

  const throwDice = () => {
    if (form.dice.trim()) rollDice({ charName: 'Narrator', formula: form.dice.trim() });
  };

  el.addEventListener('click', e => {
    const b = e.target.closest('[data-ns]');
    if (!b || b.disabled) return;
    const { ns: act, id, kind } = b.dataset;
    const entry = sheet.attacks.find(a => a.id === id);
    if (act === 'check') return askRoll({ charName: 'Narrator', label: form.check || 'Check', mod: +form.mod || 0, rollType: form.adv }, {}, rollCheck);
    if (act === 'd20') return askRoll({ charName: 'Narrator', label: 'd20', mod: 0, noOutcome: true }, {}, rollCheck);
    if (act === 'dice') return throwDice();
    if (act === 'roll') return entry && rollQuick(entry);
    if (act === 'pinroll') {
      const p = pinned(sheet).find(x => x.kind === kind && x.id === id);
      if (!p) return;
      return kind === 'event' ? rollEvent(sheet, p.entry) : rollQuick(p.entry);
    }
    if (act === 'pinleft' || act === 'pinright') movePin(sheet, kind, id, act === 'pinleft' ? -1 : 1);
    else if (act === 'unpin') togglePin(sheet, kind, id);
    else if (act === 'pin') togglePin(sheet, 'attack', id);
    else if (act === 'edit') editing = editing === id ? '' : id;
    else if (act === 'up' || act === 'down') moveEntry(sheet, 'attack', id, act === 'up' ? -1 : 1);
    else if (act === 'remove') {
      if (!confirm(`Delete ${entry?.name || 'this attack'}?`)) return;
      removeEntry(sheet, 'attack', id);
      if (editing === id) editing = '';
    } else if (act === 'add') editing = addEntry(sheet, 'attack').id;
    ctx.redraw();
  });

  el.addEventListener('input', e => {
    const k = e.target.dataset.nsr;
    if (k) form[k] = e.target.value;
  });
  el.addEventListener('change', e => {
    const k = e.target.dataset.nsf;
    if (!k || !editing) return;
    editEntry(sheet, 'attack', editing, { [k]: e.target.value });
    ctx.redraw();
  });
  el.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.dataset.nsr === 'dice') { e.preventDefault(); throwDice(); }
  });
}

export const rollsPane = { draw };
