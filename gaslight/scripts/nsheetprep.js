/* The Narrator sheet's Prep tab (S19): notes, events and the people in the
   journal.

   An event is prepared text with, if wanted, a roll: Send puts the text in the
   chat as the Narrator, Roll makes it. The people are journal entries (the
   generators' Keep files an NPC there), so there is no second store of them. */

import { state } from './state.js';
import { esc, toast } from './dom.js';
import { postNote } from './chat.js';
import { revealWin } from './dock.js';
import { openEntry } from './journal.js';
import { rollEvent } from './nsheetrolls.js';
import { addEntry, editEntry, removeEntry, moveEntry, togglePin, pinAt, eventRoll, entryOf, people } from './nsheetdata.js';

let editing = '';

const option = (value, label, on) => `<option value="${esc(value)}"${on ? ' selected' : ''}>${esc(label)}</option>`;

function editorHTML(sheet, ev) {
  const attack = entryOf(sheet, 'attack', ev.roll);
  return `<div class="nsform">
    <label class="wide">Name<input data-nsf="name" value="${esc(ev.name)}" maxlength="60"></label>
    <label class="wide">Text<textarea data-nsf="text" rows="4" maxlength="2000" placeholder="What Send puts in the chat.">${esc(ev.text)}</textarea></label>
    <label>Rolls<select data-nsf="roll">${option('', 'No quick attack', !attack)}${sheet.attacks.map(a => option(a.id, a.name || 'Unnamed', ev.roll === a.id)).join('')}</select></label>
    <label>or dice<input data-nsf="dice" value="${esc(attack ? '' : ev.roll)}" maxlength="40" placeholder="2d6+1"></label>
  </div>`;
}

function eventsHTML(sheet) {
  const rows = sheet.events.map((ev, i) => `
    <div class="nsrow">
      <b class="nsgrow">${esc(ev.name || 'Unnamed')}</b>
      ${eventRoll(sheet, ev) ? `<button type="button" class="tbbtn tb-atk" data-ns="roll" data-id="${esc(ev.id)}">Roll</button>` : ''}
      <button type="button" class="tbbtn" data-ns="send" data-id="${esc(ev.id)}" title="The text to the chat, as the Narrator">Send</button>
      <button type="button" class="pstep sm${pinAt(sheet, 'event', ev.id) >= 0 ? ' lit' : ''}" data-ns="pin" data-id="${esc(ev.id)}" title="Pin to Rolls">&#9733;</button>
      <button type="button" class="pstep sm${editing === ev.id ? ' lit' : ''}" data-ns="edit" data-id="${esc(ev.id)}" title="Edit">&#9998;</button>
      <button type="button" class="pstep sm" data-ns="up" data-id="${esc(ev.id)}" title="Up"${i ? '' : ' disabled'}>&uarr;</button>
      <button type="button" class="pstep sm" data-ns="down" data-id="${esc(ev.id)}" title="Down"${i < sheet.events.length - 1 ? '' : ' disabled'}>&darr;</button>
      <button type="button" class="pstep sm" data-ns="remove" data-id="${esc(ev.id)}" title="Delete">&times;</button>
    </div>
    ${editing === ev.id ? editorHTML(sheet, ev) : ev.text ? `<p class="nstext">${esc(ev.text)}</p>` : ''}`).join('');
  return rows || '<p class="pnone">No events yet.</p>';
}

function peopleHTML() {
  const list = people(state.journal);
  return list.length
    ? `<div class="nsrow">${list.map(j =>
      `<button type="button" class="tbbtn" data-ns="person" data-id="${esc(j.id)}" title="Open it in the Journal">${esc(j.title || 'Unnamed')}</button>`).join('')}</div>`
    : '<p class="pnone">Keep an NPC from the generators and they are listed here.</p>';
}

function draw(el, ctx) {
  const { sheet } = ctx;
  el.innerHTML = `
    <div class="sblock"><h4>Notes</h4>
      <textarea class="pnotes" data-nsn rows="6" spellcheck="true" aria-label="Notes"
        placeholder="Yours alone. Saved with the table.">${esc(sheet.notes)}</textarea>
    </div>
    <div class="sblock"><h4>Events</h4>${eventsHTML(sheet)}
      <button type="button" class="tbbtn" data-ns="add">Add event</button>
    </div>
    <div class="sblock"><h4>NPCs</h4>${peopleHTML()}
      <div class="nsrow"><button type="button" class="pbtn" data-ns="gens">Generators</button></div>
    </div>`;

  el.addEventListener('input', e => { if (e.target.matches('[data-nsn]')) sheet.notes = e.target.value; });

  el.addEventListener('change', e => {
    const k = e.target.dataset.nsf;
    if (!k || !editing) return;
    // Dice typed in go where the roll is kept; an empty box leaves a chosen attack alone.
    if (k === 'dice') {
      const ev = entryOf(sheet, 'event', editing);
      if (!e.target.value.trim() && entryOf(sheet, 'attack', ev?.roll)) return;
      editEntry(sheet, 'event', editing, { roll: e.target.value });
    } else editEntry(sheet, 'event', editing, { [k]: e.target.value });
    ctx.redraw();
  });

  el.addEventListener('click', e => {
    const b = e.target.closest('[data-ns]');
    if (!b || b.disabled) return;
    const { ns: act, id } = b.dataset;
    if (act === 'gens') return revealWin('gens');
    if (act === 'person') return openEntry(id) || ctx.redraw();
    const ev = entryOf(sheet, 'event', id);
    if (act === 'roll') return ev && rollEvent(sheet, ev);
    if (act === 'send') {
      if (!ev?.text.trim()) return toast('Write what it says first');
      postNote({ charName: 'Narrator', label: ev.name || '', text: ev.text });
      return;
    }
    if (act === 'pin') togglePin(sheet, 'event', id);
    else if (act === 'edit') editing = editing === id ? '' : id;
    else if (act === 'up' || act === 'down') moveEntry(sheet, 'event', id, act === 'up' ? -1 : 1);
    else if (act === 'remove') {
      if (!confirm(`Delete ${ev?.name || 'this event'}?`)) return;
      removeEntry(sheet, 'event', id);
      if (editing === id) editing = '';
    } else if (act === 'add') editing = addEntry(sheet, 'event').id;
    ctx.redraw();
  });
}

/* The journal changes without the map: the names are what show here. */
const signature = () => JSON.stringify(people(state.journal).map(j => [j.id, j.title]));

export const prepPane = { draw, signature };
