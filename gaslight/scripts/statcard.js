/* The card for a token that is neither a character nor a book monster.

   A character's token has the sheet behind it; a monster's has the book; this
   one has whatever the narrator wrote on it. Before this card existed, such a
   token opened the property panel — colour, size and a mark — and that was the
   whole of what it could be. It could not roll, could not be hurt, and could
   not take a turn.

   The card does two jobs, and which one depends on whether the token has a
   block yet:

     - **No block.** It says so, says what the token can and cannot do without
       one, and offers to write one or to copy one out of the book. It does not
       make a block on its own: a token used as a door, a crate or a marker is
       a perfectly good token and giving it a power level uninvited would be
       deciding for the narrator.

     - **A block.** Everything the monster card shows, plus the editing the
       monster card does not need: attacks, features and attributes are lists
       the narrator fills in here.

   Wounds, armour, conditions and height already lived on the token and were
   already drawn — the health ring and the hover plate read any token that
   carries them. So this card is mostly a way to reach what the renderer could
   always show. */

import { state } from './state.js';
import { $, esc, safeColor, toast } from './dom.js';
import { requestDraw, anchorCardBeside } from './view.js';
import { w2s, drawnY } from './geometry.js';
import { rollCheck } from './chat.js';
import { askRoll } from './rolltray.js';
import { conditionPickerHTML, wireConditionPicker } from './conditions.js';
import { showPopFor } from './props.js';
import { addCombatant, renderInit } from './initiative.js';
import { d20 } from './dice.js';
import { revealWin } from './dock.js';
import { allMonsters, ensureMonsterData } from './monsters.js';
import { isPlayerMode } from './session.js';
import {
  MAX_PL, CHECK_LABEL, statOf, clearStat, statPL, statCheck, setStatPL,
  setStatCheck, makeAttack, makeFeature, makeAttr, removeAt, moveIn,
  attackMod, attackDamage, statFromMonster,
} from './tokenstats.js';

let tokenItem = null;
const condUI = { open: false, query: '' };

/* Which list row is open for editing, and what is typed into the book search.
   Transient: a card reopened later shows the block, not the half-finished edit
   somebody abandoned. */
let openRow = null;        // e.g. 'atk:1' — one row at a time, since the card is narrow
let bookQuery = null;      // null when the book picker is shut

export function hideStatCard() {
  $('statCard').classList.remove('on');
  tokenItem = null;
  openRow = null;
  bookQuery = null;
}

/** Re-render in place if the card is showing. */
export function refreshStatCard() {
  if (tokenItem) showStatCard(tokenItem);
}

/* ---- the three lists ----

   Each row is a line you can read and a form you can open, because the card is
   246px wide and five fields side by side would be unreadable. The open row is
   the one being edited; the rest stay as lines. */

const LISTS = {
  atk: {
    label: 'Attacks',
    get: s => s.attacks,
    make: makeAttack,
    line: (a, s) => {
      const dmg = attackDamage(s, a);
      const mod = attackMod(s, a);
      return `${esc(a.name)}<small>${mod >= 0 ? '+' : ''}${mod}${dmg ? ` · ${esc(dmg)}` : ''}</small>`;
    },
    form: (a, i) => `
      <label>Name<input data-f="atk:${i}:name" value="${esc(a.name)}"></label>
      <label>Rolls<select data-f="atk:${i}:check">
        ${Object.entries(CHECK_LABEL).map(([k, v]) =>
    `<option value="${k}"${a.check === k ? ' selected' : ''}>${esc(v)}</option>`).join('')}
      </select></label>
      <label>Damage<input data-f="atk:${i}:damage" value="${esc(a.damage)}"
        placeholder="2d6 + PL" title="PL is filled in from the power level"></label>
      <label>Type<input data-f="atk:${i}:type" value="${esc(a.type)}" placeholder="Slashing"></label>
      <label>Note<textarea data-f="atk:${i}:note" rows="2"
        placeholder="What it does beyond the damage">${esc(a.note)}</textarea></label>`,
  },
  feat: {
    label: 'Features',
    get: s => s.features,
    make: makeFeature,
    line: f => `${esc(f.name)}${f.text ? `<small>${esc(f.text)}</small>` : ''}`,
    form: (f, i) => `
      <label>Name<input data-f="feat:${i}:name" value="${esc(f.name)}"></label>
      <label>Effect<textarea data-f="feat:${i}:text" rows="3"
        placeholder="What it does">${esc(f.text)}</textarea></label>`,
  },
  attr: {
    label: 'Attributes',
    get: s => s.attrs,
    make: makeAttr,
    line: a => `${esc(a.name)}<small>${esc(a.value)}</small>`,
    form: (a, i) => `
      <label>Name<input data-f="attr:${i}:name" value="${esc(a.name)}" placeholder="Speed"></label>
      <label>Value<input data-f="attr:${i}:value" value="${esc(a.value)}" placeholder="30 ft"></label>`,
  },
};

function sectionHTML(key, stat) {
  const def = LISTS[key];
  const list = def.get(stat);
  const rows = list.map((entry, i) => {
    const open = openRow === `${key}:${i}`;
    return `
      <div class="scrow${open ? ' open' : ''}">
        <div class="scline">
          <button class="scname" data-sc="edit:${key}:${i}"
            title="${open ? 'Done' : 'Edit this one'}">${def.line(entry, stat)}</button>
          ${key === 'atk' ? `<button class="scroll" data-sc="roll:${i}" title="Roll it">&#9654;</button>` : ''}
          <button class="scmove" data-sc="up:${key}:${i}" title="Move up" ${i ? '' : 'disabled'}>&#8593;</button>
          <button class="scdel" data-sc="del:${key}:${i}" title="Remove">&#10005;</button>
        </div>
        ${open ? `<div class="scform">${def.form(entry, i)}</div>` : ''}
      </div>`;
  }).join('');

  return `
    <div class="scsec">
      <div class="schead">
        <span>${def.label}${list.length ? ` <b>${list.length}</b>` : ''}</span>
        <button class="scadd" data-sc="add:${key}" title="Add one">+</button>
      </div>
      ${rows || `<p class="scnone">None yet.</p>`}
    </div>`;
}

/* ---- borrowing a block out of the book ---- */

function bookHTML() {
  if (bookQuery === null) return '';
  const q = bookQuery.trim().toLowerCase();
  const all = allMonsters();
  const hits = (q ? all.filter(m => String(m.name || '').toLowerCase().includes(q)) : all).slice(0, 8);
  return `
    <div class="scbook">
      <input data-sc-book value="${esc(bookQuery)}" placeholder="Search the book"
        title="Copies the block onto this token. The book is not changed.">
      ${hits.length ? hits.map(m =>
    `<button class="scbookhit" data-sc="copy:${esc(m.name)}">${esc(m.name)}
        <small>PL ${m.pl || 0}</small></button>`).join('')
    : `<p class="scnone">${all.length ? 'Nothing by that name.' : 'The book is still loading.'}</p>`}
    </div>`;
}

export function showStatCard(it) {
  if (!it || it.kind !== 'token') return hideStatCard();
  /* A player's own token is a character token and gets the character card.
     A loose token on a player's screen is scenery, so it opens the property
     panel the way it always did rather than a block they cannot edit. */
  if (isPlayerMode()) {
    hideStatCard();
    return showPopFor(it);
  }

  tokenItem = it;
  it.conditions ||= [];
  const card = $('statCard');
  const stat = it.stat || null;
  const pl = statPL(stat);

  const heightRow = `
    <div class="tcrow">
      <span class="tclbl">Height</span>
      <button class="tcstep" data-sc="fly-" title="Down">&minus;</button>
      <span class="tcval${it.elev ? ' aloft' : ''}">${it.elev ? `${it.elev > 0 ? '+' : ''}${it.elev}` : 'ground'}</span>
      <button class="tcstep" data-sc="fly+" title="Up">+</button>
    </div>`;

  card.innerHTML = `
    <div class="tchead">
      <span class="rdot" style="background:${safeColor(it.color)}"></span>
      <b class="tcname" data-sc-name contenteditable="true" spellcheck="false"
        title="Click to rename this token">${esc(it.name || 'Token')}</b>
      ${stat ? `<span class="mcpl">PL ${pl}</span>` : ''}
      <button class="icobtn" data-sc="close" title="Close">
        <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>

    ${stat ? `
    <div class="tcrow">
      <span class="tclbl">Armor</span>
      <button class="tcstep" data-sc="ar-" title="&minus;1">&minus;</button>
      <span class="tcval">${it.armor || 0}</span>
      <button class="tcstep" data-sc="ar+" title="+1">+</button>
    </div>
    <div class="tcrow">
      <span class="tclbl">Wounds</span>
      <button class="tcstep" data-sc="dmg-" title="${it.hpMax ? 'Take 1 wound' : 'Undo 1 taken'}">&minus;</button>
      <span class="tcval${it.hpMax && (it.taken || 0) >= it.hpMax ? ' out' : ''}">${it.hpMax
    ? `${Math.max(0, it.hpMax - (it.taken || 0))}/${it.hpMax}` : (it.taken || 0)}</span>
      <button class="tcstep" data-sc="dmg+" title="${it.hpMax ? 'Heal 1' : 'Take 1 wound'}">+</button>
      <input type="number" min="0" class="tcmax" data-sc-max placeholder="max"
        value="${it.hpMax || ''}" title="Wounds this one has. Leave it empty to keep a tally instead.">
    </div>
    ${heightRow}
    <div class="tcrow">
      <span class="tclbl">Damage</span>
      <input type="number" min="0" class="tcdmg" data-sc-dmg placeholder="0">
      <button class="tcstep" data-sc="dmg" title="Add to what it has taken">&#10003;</button>
    </div>
    <div class="tcrow">
      <span class="tclbl">Power</span>
      <button class="tcstep" data-sc="pl-" title="Drop a power level">&minus;</button>
      <span class="tcval">PL ${pl}</span>
      <button class="tcstep" data-sc="pl+" title="Raise a power level">+</button>
    </div>
    <div class="mcchecks" title="Physical and Mental are two halves of one budget, and the budget is PL">
      <span>Physical
        <button class="tcstep sm" data-sc="ph-" title="&minus;1">&minus;</button>
        <b>${statCheck(stat, 'physical')}</b>
        <button class="tcstep sm" data-sc="ph+" title="+1">+</button>
      </span>
      <span>Mental
        <button class="tcstep sm" data-sc="me-" title="&minus;1">&minus;</button>
        <b>${statCheck(stat, 'mental')}</b>
        <button class="tcstep sm" data-sc="me+" title="+1">+</button>
      </span>
    </div>
    ${conditionPickerHTML(it, condUI.query, condUI.open)}
    ${sectionHTML('atk', stat)}
    ${sectionHTML('feat', stat)}
    ${sectionHTML('attr', stat)}
    <div class="tcbtns util">
      <button class="tbbtn tb-init" data-sc="init" title="Rolls its Physical check">Initiative</button>
      <button class="tbbtn tb-style" data-sc="mark" title="Mark, colour and size">Style</button>
      <button class="tbbtn" data-sc="drop" title="Make it scenery again, keeping the token">No block</button>
    </div>`
    : `
    ${heightRow}
    <p class="scempty">No stat block. It can be moved, marked and put in the
      order on a flat d20 &mdash; nothing else. Give it one and it can be
      rolled, hurt and told apart.</p>
    <div class="tcbtns">
      <button class="tbbtn tb-init" data-sc="new">Write a block</button>
      <button class="tbbtn tb-book" data-sc="book">From the book</button>
    </div>
    ${bookHTML()}
    <div class="tcbtns util">
      <button class="tbbtn tb-init" data-sc="init" title="A flat d20, since it has nothing to add">Initiative</button>
      <button class="tbbtn tb-style" data-sc="mark" title="Mark, colour and size">Style</button>
    </div>`}`;

  anchorCardBeside(card, it, w2s(it.x, drawnY(it)), state.grid.size, state.cam.z);
  card.classList.add('on');

  wireCard(card, it, stat);
}

/* ---- wiring ----

   Everything is rebuilt on every change, so the fields commit on `change` or
   on blur rather than on every keystroke: committing on input would rebuild
   the card under the caret and the narrator would be typing one letter at a
   time into a field that kept closing. */

function wireCard(card, it, stat) {
  const nameEl = card.querySelector('[data-sc-name]');
  nameEl.addEventListener('blur', () => {
    const v = nameEl.textContent.trim();
    it.name = v || 'Token';
    requestDraw();
    refreshStatCard();
  });
  nameEl.addEventListener('keydown', ev => {
    if (ev.key === 'Enter') { ev.preventDefault(); nameEl.blur(); }
    if (ev.key === 'Escape') { nameEl.textContent = it.name || 'Token'; nameEl.blur(); }
  });

  if (stat) {
    // Conditions live on the token itself: two of these take their own.
    wireConditionPicker(card, it, condUI, () => { requestDraw(); refreshStatCard(); });

    card.querySelector('[data-sc-max]')?.addEventListener('change', e => {
      const n = Math.max(0, Math.round(+e.target.value || 0));
      if (n) it.hpMax = n; else delete it.hpMax;
      requestDraw();
      refreshStatCard();
    });

    /* One handler for every field in every open form. The name says which
       list, which row and which key, so adding a field to a form above adds
       nothing here. */
    for (const el of card.querySelectorAll('[data-f]')) {
      el.addEventListener('change', () => {
        const [key, i, field] = el.dataset.f.split(':');
        const entry = LISTS[key]?.get(stat)?.[+i];
        if (!entry) return;
        entry[field] = el.value;
        requestDraw();
        refreshStatCard();
      });
    }
  }

  const bookEl = card.querySelector('[data-sc-book]');
  if (bookEl) {
    /* The search is the one field that redraws as you type, because what it
       redraws is the list below it rather than the field itself. The caret is
       put back where it was. */
    bookEl.addEventListener('input', () => {
      const at = bookEl.selectionStart;
      bookQuery = bookEl.value;
      refreshStatCard();
      const next = $('statCard').querySelector('[data-sc-book]');
      if (next) { next.focus(); next.setSelectionRange(at, at); }
    });
  }

  card.onclick = e => {
    const a = e.target.closest('[data-sc]')?.dataset.sc;
    if (!a) return;
    act(a, it, stat, card);
  };
}

function act(a, it, stat, card) {
  if (a === 'close') return hideStatCard();

  // Six identical crates are the reason marks exist, and the property panel is
  // the only place that sets one. This is the way in from the card.
  if (a === 'mark') {
    hideStatCard();
    return showPopFor(it);
  }

  /* A step is one cell, whatever a cell measures — five feet on a battlemap,
     ten miles on a world map. Height is a position, not a condition, so it
     works with or without a block. */
  if (a === 'fly+' || a === 'fly-') {
    const per = Number(state.scale?.per) > 0 ? Number(state.scale.per) : 5;
    it.elev = Math.round(((+it.elev || 0) + (a === 'fly+' ? per : -per)) * 10) / 10;
    if (!it.elev) delete it.elev;
    requestDraw();
    return refreshStatCard();
  }

  /* Anything on the map can take a turn. A block adds its Physical check; a
     token without one rolls a flat d20, which is what a narrator would do with
     a die and a crate. Refusing would be the app deciding that an unstatted
     thing cannot act, which is not its call. */
  if (a === 'init') {
    const inOrder = state.init.list.some(c => c.itemId === it.id);
    if (inOrder) return toast(`${it.name || 'That token'} is already in the order`);
    const mod = stat ? statCheck(stat, 'physical') : 0;
    const roll = d20() + mod;
    addCombatant(it.name || 'Token', roll, { itemId: it.id });
    renderInit();
    revealWin('init');
    return toast(`${it.name || 'Token'} rolls ${roll}`);
  }

  if (a === 'new') {
    statOf(it);
    return refreshStatCard();
  }

  if (a === 'book') {
    bookQuery = '';
    // The book is loaded lazily by the narrator rail, so after a reload there
    // is nothing to search. Fetch it, then redraw the list that is already up.
    if (!allMonsters().length) {
      ensureMonsterData()
        .then(() => { if (tokenItem === it) refreshStatCard(); })
        .catch(() => toast('The monster book could not be loaded'));
    }
    return refreshStatCard();
  }

  if (a.startsWith('copy:')) {
    const name = a.slice(5);
    const m = allMonsters().find(x => x.name === name);
    if (!m) return toast('That one is not in the book any more');
    it.stat = statFromMonster(m);
    bookQuery = null;
    /* The token keeps its own name if it was given one. "Token 3" is not a
       name somebody chose, so that one is replaced. */
    if (!it.name || /^Token \d+$/.test(it.name)) it.name = m.name;
    toast(`Copied ${m.name}'s block. Editing it will not change the book.`);
    requestDraw();
    return refreshStatCard();
  }

  if (a === 'drop') {
    clearStat(it);
    openRow = null;
    toast('Block removed. The token is still here.');
    requestDraw();
    return refreshStatCard();
  }

  if (!stat) return;

  /* List rows. The name of the action carries which list and which row, so
     the three sections share one set of buttons. */
  if (a.startsWith('add:')) {
    const key = a.slice(4);
    const list = LISTS[key].get(stat);
    list.push(LISTS[key].make());
    openRow = `${key}:${list.length - 1}`;   // a new row opens for filling in
    return refreshStatCard();
  }
  if (a.startsWith('edit:')) {
    const row = a.slice(5);
    openRow = openRow === row ? null : row;
    return refreshStatCard();
  }
  if (a.startsWith('del:')) {
    const [key, i] = a.slice(4).split(':');
    removeAt(LISTS[key].get(stat), +i);
    openRow = null;
    return refreshStatCard();
  }
  if (a.startsWith('up:')) {
    const [key, i] = a.slice(3).split(':');
    moveIn(LISTS[key].get(stat), +i, +i - 1);
    openRow = null;
    return refreshStatCard();
  }

  if (a.startsWith('roll:')) {
    const atk = stat.attacks[+a.slice(5)];
    if (!atk) return;
    return askRoll({
      charName: it.name || 'Token',
      label: `${atk.name} · ${CHECK_LABEL[atk.check]}`,
      mod: attackMod(stat, atk),
      attack: true,
      damage: { formula: attackDamage(stat, atk), type: atk.type || '' },
      note: atk.note || '',
    }, { desc: atk.note || '' }, rollCheck);
  }

  /* The power level and the two halves of it, the same budget rule the book
     follows. Moving PL moves both halves and keeps the leaning; setting one
     half spends from the other. */
  if (a === 'pl-' || a === 'pl+') {
    setStatPL(stat, statPL(stat) + (a === 'pl+' ? 1 : -1));
    if (statPL(stat) >= MAX_PL && a === 'pl+') toast(`PL ${MAX_PL} is as high as it goes`);
    requestDraw();
    return refreshStatCard();
  }
  if (a === 'ph-' || a === 'ph+') {
    setStatCheck(stat, 'physical', statCheck(stat, 'physical') + (a === 'ph+' ? 1 : -1));
    return refreshStatCard();
  }
  if (a === 'me-' || a === 'me+') {
    setStatCheck(stat, 'mental', statCheck(stat, 'mental') + (a === 'me+' ? 1 : -1));
    return refreshStatCard();
  }

  /* The steppers move the number on the card, not the hidden tally behind it.
     With a ceiling the card reads what is LEFT, so − wounds it and + heals it;
     with no ceiling it reads what it has TAKEN, so they swap. The same rule
     the monster card follows, because it is the same number. */
  it.taken ||= 0;
  if (a === 'dmg-') it.taken = it.hpMax ? Math.min(it.hpMax, it.taken + 1) : Math.max(0, it.taken - 1);
  if (a === 'dmg+') it.taken = it.hpMax ? Math.max(0, it.taken - 1) : it.taken + 1;
  if (a === 'ar-') it.armor = Math.max(0, (it.armor || 0) - 1);
  if (a === 'ar+') it.armor = (it.armor || 0) + 1;
  if (a === 'dmg') {
    const input = card.querySelector('[data-sc-dmg]');
    const n = Math.max(0, Math.round(+input.value || 0));
    if (!n) return;
    it.taken += n;
    input.value = '';
  }
  requestDraw();
  refreshStatCard();
}
