/* The three lists a stat block carries, and the editor for them.

   Attacks are rolled, features are read, attributes are looked up. They were
   written for the token card, and then minions turned out to need exactly the
   same thing — a minion IS a stat block, so "the party's minions should work
   like the narrator's monster book" is mostly this editor in a second place.

   Copying it would have meant two editors drifting apart on the first change,
   so it lives here and both call it. The only thing either side supplies is
   which attribute name carries the actions (`data-sc` on the token card,
   `data-p` in the party panel) and where the open row is remembered.

   Each row is a line you can read and a form you can open, one at a time,
   because the narrowest place this appears is 246px and five fields side by
   side would be unreadable. */

import { esc } from './dom.js';
import { damageTables, ensureTableData, TABLE_GROUPS } from './tables.js';
import { rollCheck } from './chat.js';
import { askRoll } from './rolltray.js';
import {
  CHECK_LABEL, makeAttack, makeFeature, makeAttr, removeAt, moveIn,
  attackMod, attackDamage,
} from './tokenstats.js';

/* ---- damage type ----

   A list, not a field. There are seventeen damage types in `damage.json` and
   there will be seventeen for the foreseeable future, and a typed one that
   misses - "slasing", "Fire " - silently costs the attack its damage table:
   `tableKey()` finds nothing, the roll posts, and the effect nobody got is not
   reported as missing because nothing knows it should have been there.

   A select cannot be misspelled, which is the whole reason.

   Two things it still allows. **Nothing** is a real answer — an attack that
   deals no typed damage is ordinary, and "pick one" would be a lie. And a type
   already stored that is NOT in the book keeps its place in the list rather
   than being silently rewritten: a table that wrote something before this
   existed, or a narrator with a homebrew type, should not have their data
   quietly changed by a dropdown. It sits under "Not in the book", which is
   both honest and a prompt to fix it. */
function damageTypeField(a, i) {
  const types = damageTables();
  const names = Object.keys(types);
  const cur = String(a.type || '');

  /* The book loads lazily and the card can open before it has. Rather than
     showing an empty list, this kicks the load off; whatever opened the form
     redraws when its own data changes, and in the meantime the current value
     is still shown and still kept. */
  if (!names.length) ensureTableData().catch(() => { });

  const grouped = TABLE_GROUPS
    .map(g => [g, names.filter(n => (types[n].category || 'Other') === g)])
    .filter(([, list]) => list.length);

  const known = names.some(n => n.toLowerCase() === cur.toLowerCase());
  return `
    <select data-f="atk:${i}:type">
      <option value=""${cur ? '' : ' selected'}>&mdash; none &mdash;</option>
      ${grouped.map(([g, list]) => `<optgroup label="${esc(g)}">
        ${list.map(n => `<option value="${esc(n)}"${n.toLowerCase() === cur.toLowerCase()
      ? ' selected' : ''}>${esc(n)}</option>`).join('')}
      </optgroup>`).join('')}
      ${cur && !known ? `<optgroup label="Not in the book">
        <option value="${esc(cur)}" selected>${esc(cur)}</option>
      </optgroup>` : ''}
    </select>`;
}

export const LISTS = {
  atk: {
    label: 'Attacks',
    get: s => s.attacks,
    make: makeAttack,
    /* One line, with the half it rolls as a label down the left.

       The companion's stat block does this - MELEE and RANGED in a narrow
       column, then the attack, then a button - and it is why four attacks
       there read as a list while four of anything else read as four boxes. A
       block carries no melee/ranged slot, so the label is the half of the
       budget it rolls, which is the thing you are choosing between. */
    line: (a, s) => {
      const mod = attackMod(s, a);
      const meta = [attackDamage(s, a), a.type].filter(Boolean).join(' ');
      return `<em class="slslot">${esc((CHECK_LABEL[a.check] || '').slice(0, 4))}</em>`
        + `<span class="slname">${esc(a.name)}</span>`
        + `<small>${mod >= 0 ? '+' : ''}${mod}${meta ? ` · ${esc(meta)}` : ''}</small>`;
    },
    form: (a, i) => `
      <label>Name<input data-f="atk:${i}:name" value="${esc(a.name)}"></label>
      <label>Rolls<select data-f="atk:${i}:check">
        ${Object.entries(CHECK_LABEL).map(([k, v]) =>
    `<option value="${k}"${a.check === k ? ' selected' : ''}>${esc(v)}</option>`).join('')}
      </select></label>
      <label>Damage<input data-f="atk:${i}:damage" value="${esc(a.damage)}"
        placeholder="2d6 + PL" title="PL is filled in from the power level"></label>
      <label>Type${damageTypeField(a, i)}</label>
      <label>Note<textarea data-f="atk:${i}:note" rows="2"
        placeholder="What it does beyond the damage">${esc(a.note)}</textarea></label>`,
  },
  feat: {
    label: 'Features',
    get: s => s.features,
    make: makeFeature,
    /* Name and its full effect, because a feature IS its text - a row that
       cut it to one line would be a label for something you then had to open,
       which is how the companion's own feature cards avoid behaving. */
    line: f => `<span class="slname">${esc(f.name)}</span>${f.text
      ? `<p class="sltext">${esc(f.text)}</p>` : ''}`,
    form: (f, i) => `
      <label>Name<input data-f="feat:${i}:name" value="${esc(f.name)}"></label>
      <label>Effect<textarea data-f="feat:${i}:text" rows="3"
        placeholder="What it does">${esc(f.text)}</textarea></label>`,
  },
  attr: {
    label: 'Attributes',
    get: s => s.attrs,
    make: makeAttr,
    line: a => `<span class="slname">${esc(a.name)}</span><small>${esc(a.value)}</small>`,
    form: (a, i) => `
      <label>Name<input data-f="attr:${i}:name" value="${esc(a.name)}" placeholder="Speed"></label>
      <label>Value<input data-f="attr:${i}:value" value="${esc(a.value)}" placeholder="30 ft"></label>`,
  },
};

/**
 * One section, as HTML.
 *
 * @param {string} key    'atk' | 'feat' | 'attr'
 * @param {object} stat   the block
 * @param {{attr: string, openRow: string|null, readOnly?: boolean}} opts
 */
export function listSectionHTML(key, stat, { attr, openRow, readOnly = false }) {
  const def = LISTS[key];
  const list = def.get(stat) || [];

  const rows = list.map((entry, i) => {
    const isOpen = openRow === `${key}:${i}`;
    return `
      <div class="scrow${isOpen ? ' open' : ''}">
        <div class="scline">
          ${readOnly
    ? `<span class="scname flat">${def.line(entry, stat)}</span>`
    : `<button class="scname" data-${attr}="edit:${key}:${i}"
            title="${isOpen ? 'Done' : 'Edit this one'}">${def.line(entry, stat)}</button>`}
          <span class="scacts">
            ${key === 'atk'
    ? `<button class="scroll" data-${attr}="roll:${i}" title="Roll it">&#9654;</button>` : ''}
            ${readOnly ? '' : `
              <button class="scmove" data-${attr}="up:${key}:${i}" title="Move up" ${i ? '' : 'disabled'}>&#8593;</button>
              <button class="scdel" data-${attr}="del:${key}:${i}" title="Remove">&#10005;</button>`}
          </span>
        </div>
        ${isOpen && !readOnly ? `<div class="scform">${def.form(entry, i)}</div>` : ''}
      </div>`;
  }).join('');

  // Nothing to say and no way to add anything is a heading over a blank.
  if (readOnly && !list.length) return '';

  return `
    <div class="scsec">
      <div class="schead">
        <span>${def.label}${list.length ? ` <b>${list.length}</b>` : ''}</span>
        ${readOnly ? '' : `<button class="scadd" data-${attr}="add:${key}" title="Add one">+</button>`}
      </div>
      ${rows || (readOnly ? '' : '<p class="scnone">None yet.</p>')}
    </div>`;
}

/* All three, in the order they are wanted at the table - or the ones a caller
   asks for.

   A minion takes attacks and features and not attributes. Size, speed and
   senses are a BOOK monster's, written down because the book has to say them
   in prose; a creature the party made has a power level, which is what all of
   those numbers would have been derived from. An empty Attributes heading on
   every minion was a question with no answer. */
export const allListsHTML = (stat, opts, keys = ['atk', 'feat', 'attr']) =>
  keys.map(k => listSectionHTML(k, stat, opts)).join('');

/**
 * Wire every field in every open form under `root`.
 *
 * Committed on `change` rather than on input: both callers rebuild their whole
 * panel when something changes, and committing per keystroke would pull the
 * caret out of the field being typed in.
 */
export function wireListFields(root, stat, after) {
  for (const el of root.querySelectorAll('[data-f]')) {
    el.addEventListener('change', () => {
      const [key, i, field] = el.dataset.f.split(':');
      const entry = LISTS[key]?.get(stat)?.[+i];
      if (!entry) return;
      entry[field] = el.value;
      after();
    });
  }
}

/**
 * Handle a list action.
 *
 * @param {string} a        the action, e.g. 'add:atk' or 'up:feat:2'
 * @param {object} stat     the block
 * @param {{setOpen: (row: string|null) => void, openRow: string|null}} ctx
 * @returns true if this was a list action and has been dealt with.
 */
export function listAct(a, stat, ctx) {
  if (a.startsWith('add:')) {
    const key = a.slice(4);
    const list = LISTS[key].get(stat);
    list.push(LISTS[key].make());
    ctx.setOpen(`${key}:${list.length - 1}`);   // a new row opens for filling in
    return true;
  }
  if (a.startsWith('edit:')) {
    const row = a.slice(5);
    ctx.setOpen(ctx.openRow === row ? null : row);
    return true;
  }
  if (a.startsWith('del:')) {
    const [key, i] = a.slice(4).split(':');
    removeAt(LISTS[key].get(stat), +i);
    ctx.setOpen(null);
    return true;
  }
  if (a.startsWith('up:')) {
    const [key, i] = a.slice(3).split(':');
    moveIn(LISTS[key].get(stat), +i, +i - 1);
    ctx.setOpen(null);
    return true;
  }
  return false;
}

/** Roll one of a block's attacks, through the tray like everything else. */
export function rollAttack(stat, atk, who = 'Token') {
  if (!atk) return;
  const { roll, opts } = attackOf(stat, atk, who);
  askRoll(roll, opts, rollCheck);
}

/* An attack as the roll tray takes it. */
const attackOf = (stat, atk, who) => ({
  roll: {
    charName: who,
    label: `${atk.name} · ${CHECK_LABEL[atk.check]}`,
    mod: attackMod(stat, atk),
    attack: true,
    damage: { formula: attackDamage(stat, atk), type: atk.type || '' },
    note: atk.note || '',
  },
  opts: { desc: atk.note || '' },
});

/** A block's attacks, named, each ready to make: [{ name, make() }]. The Narrator sheet rolls these. */
export const statAttacks = (stat, who = 'Token') => (stat?.attacks || [])
  .map(atk => ({ name: atk.name || 'Attack', make: () => attackOf(stat, atk, who) }));
