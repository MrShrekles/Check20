/* The party's minions: the list where they belong, and a stat block you can
   pull off it.

   This has now been in three places and the first two were both wrong, in ways
   worth writing down.

   **A fold in the Party tab** was wrong because a minion is not a line of party
   record-keeping like the gold or the loyalty tracks — it is a creature that
   acts, every round, on somebody's turn. Reaching an attack took five gestures
   in a 250px column.

   **A window of its own** was wrong because it put the whole list somewhere
   else, left a "see the minions window" sign where the list used to be, and
   made the party section a door to a room you could already see into. A sign
   pointing at a thing is worse than the thing.

   So: the list is in the Party tab, where somebody looks for it, and each
   minion can be **pulled out as a floating stat block** — the way a monster's
   token gives you a card. Several at once, because the Gutterkin at step 5 is
   running four creatures and wants them all on screen during the fight.

   ── What a row costs you ─────────────────────────────────────────────────

   In the list, a minion is one line with its attacks beside it as buttons.
   Rolling one is the thing a player does every round and it is never behind an
   edit mode. Everything else — the budget, the three lists, how it looks on the
   map — is in the block you pull out. */

import { state } from './state.js';
import { $, esc, toast, safeColor } from './dom.js';
import { isPlayerMode } from './session.js';
import { publishSoon } from './sync.js';
import { dropToken } from './placement.js';
import { requestDraw } from './view.js';
import { showTokenEdit } from './tokenedit.js';
import { ORIGINS } from './origins.js';
import { allMonsters, ensureMonsterData, monsterPL } from './monsters.js';
import { statFromMonster } from './tokenstats.js';
import { allListsHTML, wireListFields, listAct, rollAttack } from './statlists.js';
import { attackMod, attackDamage, CHECK_LABEL } from './tokenstats.js';
import {
  theParty, makeMinion, minionWounds, minionPL, minionCheck,
  setMinionPL, setMinionCheck, minionToken,
} from './party.js';

/* Which blocks are pulled out, and where each one sits. Transient: a block is
   something you pull out for a fight, not a thing you arrange once and keep.
   `listRow` is which row of a block's three lists is open — one per block, so
   it is keyed by minion. */
const cards = new Map();        // id -> { x, y, listRow }
let onChange = () => { };

/* What is typed into "from the book", or null while it is shut. Transient: the
   search is where you are, not what the party has. */
let bookQuery = null;

/** partypanel.js points this at its own render, so the list and the blocks
    cannot disagree about what a minion is called. */
export const setMinionHook = fn => { onChange = fn; };

const readOnly = () => isPlayerMode() || state.playerView;

function changed(redraw = false) {
  // The list repaints the blocks on its way past, so this must not do it too:
  // two rebuilds of the same cards per edit is one too many.
  onChange();
  if (redraw) requestDraw();
  publishSoon();
}

/* ---- the list, in the Party tab ---- */

/* An attack, as one line you can press.

   The same shape the card and the companion use: a narrow label for the half
   it rolls, the attack, the modifier, and the whole row is the button. The
   first cut made each one a bordered box with two lines in it, which turned
   four attacks into four cards in a 250px column. */
function attackButtons(m) {
  const list = m.stat.attacks || [];
  if (!list.length) return '';
  return `<div class="mnatks">${list.map((a, i) => {
    const mod = attackMod(m.stat, a);
    const meta = [attackDamage(m.stat, a), a.type].filter(Boolean).join(' ');
    return `<button class="mnatk" data-p="mn.roll:${m.id}:${i}"
      title="Roll ${esc(a.name)}">
      <em>${esc((CHECK_LABEL[a.check] || '').slice(0, 4))}</em>
      <span>${esc(a.name)}${meta ? ` — ${esc(meta)}` : ''}</span>
      <b>${mod >= 0 ? '+' : ''}${mod}</b>
    </button>`;
  }).join('')}</div>`;
}


/** The Minions section's body. The party panel wraps it in a fold. */
export function minionsBody(p, ro = readOnly()) {
  const rows = p.minions.map(m => {
    const pl = minionPL(m);
    const out = state.items.filter(it => it.kind === 'token' && it.minionOf === m.id).length;
    return `
      <div class="mnrow">
        <span class="mndot" style="background:${safeColor(m.color)}"
          title="How it looks on the map">${esc(m.glyph || '')}</span>
        <span class="mnwho">
          <b>${esc(m.name)}</b>
          <small>PL ${pl} &middot; ${minionWounds(pl)} wounds${m.origin
      ? ` &middot; ${esc(m.origin)}` : ''}${out ? ` &middot; ${out} out` : ''}</small>
        </span>
        <button class="pbtn sm" data-p="mn.card:${m.id}"
          title="Open its stat block, beside this list">Open</button>
        ${ro ? '' : `<button class="pbtn sm" data-p="mn.place:${m.id}"
            title="Put one on the map. Its block is copied, so two of them are two creatures.">Place</button>
          <button class="pdel" data-p="mn.del:${m.id}" title="Forget it">&#10005;</button>`}
      </div>
      ${attackButtons(m)}`;
  }).join('');

  const add = ro ? '' : `
    <div class="padd">
      <input class="pwide" data-p-mn-name placeholder="Name" spellcheck="false">
      <input type="number" min="0" class="pnum" data-p-mn-pl value="3" title="Power level">
      <button class="pbtn" data-p="mn.add">Add</button>
    </div>
    <div class="padd">
      <button class="pbtn" data-p="mn.book"
        title="Copy a creature out of the monster book">From the book</button>
    </div>
    ${bookHTML()}`;

  return (rows || `<p class="pnone">Creatures the party owns: a bonded rat, a
    summoned swarm, a hired blade. Each gets a stat block you can pull out and
    a token you can put on the map.</p>`) + add;
}

/* ---- borrowing one out of the book ----

   A minion is a creature with a stat block, and the book already holds 99 of
   them. Writing a bonded rat from nothing when `monsterbook.json` has rats in
   it is work nobody needs to do.

   It is a **copy**, for the same reason borrowing a block onto a token is: the
   point of taking a Brute is to then change it, and changing it must not edit
   the book or every other Brute anybody has made.

   The search is deliberately narrow — eight hits, by name. This is a shortcut,
   and the book's own window is where you browse it. */
function bookHTML() {
  if (bookQuery === null) return '';
  const q = bookQuery.trim().toLowerCase();
  const all = allMonsters();
  const hits = (q ? all.filter(m => String(m.name || '').toLowerCase().includes(q)) : all).slice(0, 8);
  return `
    <div class="mnbook">
      <input class="pwide" data-p-mn-q value="${esc(bookQuery)}"
        placeholder="Search the book" spellcheck="false"
        title="Copies the creature onto a new minion. The book is not changed.">
      ${hits.length
    ? hits.map(m => `<button class="mnbookhit" data-p="mn.take:${esc(m.name)}">
          <span>${esc(m.name)}</span><small>PL ${monsterPL(m)}</small></button>`).join('')
    : `<p class="pnone">${all.length ? 'Nothing by that name.' : 'The book is still loading.'}</p>`}
    </div>`;
}

/* ---- the floating block ---- */

/* Where a block lands when it is pulled out.

   Against the RIGHT edge, because that is where it came from: the button is in
   the Party tab down the right-hand side, and a block that appeared ninety
   pixels from the left meant looking away from what you just pressed and then
   dragging it back. Something that opens next to the thing that opened it
   needs no explanation.

   Stacked down and to the LEFT of the last one, so pulling out four in a row
   gives four readable blocks rather than one block four times.

   The gutter clears the character rail's tab column when there is a rail
   showing, and does not leave a gap for it when there is not - the same `body`
   class the right-hand river reads, for the same reason. */
const CARD_W = 268;

function spawnAt(n) {
  const stage = $('stage');
  const w = stage?.clientWidth || 900;
  const gutter = document.body.classList.contains('rail-on') ? 54 : 16;
  const step = (n % 4) * 26;
  return {
    x: Math.max(6, w - CARD_W - gutter - step),
    y: 80 + (n % 4) * 30,
  };
}

/** Pull one out, or bring it forward if it is already out. */
export function openMinionCard(id) {
  if (!cards.has(id)) {
    cards.set(id, { ...spawnAt(cards.size), listRow: null, editing: false });
  }
  renderCards({ force: true });
}

export function closeMinionCard(id) {
  cards.delete(id);
  renderCards({ force: true });
}

/* ---- reading one ----

   The companion's stat block is the thing to copy here, and what makes it
   clean is not its colours: **it is a block you read, with an Edit button at
   the bottom.** Name, origin, the three numbers, the attacks as one line each,
   the features as their own words. Nothing is an input until you ask.

   This card used to show every field as a form, all the time, which is why it
   read as a settings panel with a creature's name on it. */

function readView(m, pl) {
  const atks = m.stat.attacks || [];
  const feats = (m.stat.features || []).filter(f => f.name || f.text);

  return `
    <div class="mcnums">
      <span>PL <b>${pl}</b></span>
      <span>Ph <b>${minionCheck(m, 'physical')}</b></span>
      <span>Mt <b>${minionCheck(m, 'mental')}</b></span>
      <span><b>${minionWounds(pl)}</b> wounds</span>
    </div>

    ${atks.length ? `<div class="mcatks">
      ${atks.map((a, i) => `
        <div class="mcatk">
          <em>${esc((CHECK_LABEL[a.check] || '').slice(0, 4))}</em>
          <span>${esc(a.name)}${[attackDamage(m.stat, a), a.type].filter(Boolean).length
    ? ` — ${esc([attackDamage(m.stat, a), a.type].filter(Boolean).join(' '))}` : ''}</span>
          <b>${attackMod(m.stat, a) >= 0 ? '+' : ''}${attackMod(m.stat, a)}</b>
          <button class="mcroll" data-mc="roll:${i}" title="Roll it">&#9654;</button>
        </div>`).join('')}
    </div>` : ''}

    ${feats.map(f => `
      <div class="mcfeat">
        <b>${esc(f.name)}</b>
        ${f.text ? `<p>${esc(f.text)}</p>` : ''}
      </div>`).join('')}

    ${m.note ? `<p class="mcnote">${esc(m.note)}</p>` : ''}`;
}

/* ---- changing one ----

   The same block with its fields showing. Token appearance is one line and a
   button rather than a colour, a mark, a size and eighteen swatches inline:
   that editor is its own popup now and three panels share it. */

function editView(m, pos) {
  const pl = minionPL(m);
  const originSet = new Set(ORIGINS);
  const cur = String(m.origin || '').trim();

  return `
    <div class="mcrow">
      <span class="mclbl">Name</span>
      <input class="mcwide" data-mc-f="name" value="${esc(m.name)}">
    </div>
    <div class="mcrow">
      <span class="mclbl">Origin</span>
      <select class="mcwide" data-mc-origin>
        <option value=""${cur ? '' : ' selected'}>&mdash; none &mdash;</option>
        ${ORIGINS.map(o => `<option value="${esc(o)}"${o === cur.toLowerCase()
    ? ' selected' : ''}>${esc(o[0].toUpperCase() + o.slice(1))}</option>`).join('')}
        ${cur && !originSet.has(cur.toLowerCase()) ? `<optgroup label="Not an origin">
          <option value="${esc(cur)}" selected>${esc(cur)}</option>
        </optgroup>` : ''}
      </select>
    </div>
    <div class="mcbudget" title="Physical and Mental are two halves of one budget, and the budget is PL">
      <span class="mcstep">
        <button data-mc="pl-">&minus;</button>PL <b>${pl}</b><button data-mc="pl+">+</button>
      </span>
      <span class="mcstep">
        <button data-mc="ph-">&minus;</button>Ph <b>${minionCheck(m, 'physical')}</b><button data-mc="ph+">+</button>
      </span>
      <span class="mcstep">
        <button data-mc="me-">&minus;</button>Mt <b>${minionCheck(m, 'mental')}</b><button data-mc="me+">+</button>
      </span>
      <small>${minionWounds(pl)} wounds (PL&sup2;)</small>
    </div>
    <div class="mcrow">
      <span class="mclbl">Token</span>
      <span class="mcface" style="background:${safeColor(m.color)}">${esc(m.glyph || '')}</span>
      <button class="tbbtn" data-mc="face">Edit token</button>
    </div>
    ${allListsHTML(m.stat, { attr: 'mc', openRow: pos.listRow }, ['atk', 'feat'])}
    <div class="mcrow top">
      <span class="mclbl">Note</span>
      <textarea class="mcwide" rows="2" data-mc-f="note"
        placeholder="What it does">${esc(m.note)}</textarea>
    </div>`;
}

function cardHTML(m, pos, ro) {
  const pl = minionPL(m);
  const editing = pos.editing && !ro;
  return `
    <div class="mchead" data-mc-drag>
      <span class="mcdot" style="background:${safeColor(m.color)}">${esc(m.glyph || '')}</span>
      <span class="mctitle">
        <b>${esc(m.name)}</b>
        ${m.origin ? `<small>${esc(m.origin)}</small>` : ''}
      </span>
      <button class="icobtn" data-mc-close title="Close">
        <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>
    <div class="mcbody">
      ${editing ? editView(m, pos) : readView(m, pl)}
      ${ro ? '' : `<div class="mcacts">
        <button class="tbbtn tb-style" data-mc="edit">${editing ? 'Done' : '✎ Edit'}</button>
        <button class="tbbtn tb-init" data-mc="place">Place</button>
      </div>`}
    </div>`;
}


/* Is somebody part-way through typing into one of these?

   A FIELD, not merely the focus. The first version of this asked whether the
   focus was anywhere inside the cards at all, which was too broad in the worst
   way: pressing Edit makes the Edit button the focused element, so the repaint
   that was meant to show the form refused to run and the button did nothing.
   A button holding the focus is not somebody typing. */
function typingIn(host) {
  const el = document.activeElement;
  return !!el && el !== document.body && host.contains(el)
    && el.matches('input, textarea, [contenteditable]');
}

/**
 * Repaint every pulled-out block.
 *
 * `force` is the difference between a repaint somebody ASKED for and one that
 * happened to them. These are rebuilt whole, and they are repainted by the
 * party list, which is repainted by the roster, which runs on anything that
 * moves a token or brings a board in — so an incidental repaint waits while a
 * field is being typed into, or a player naming a minion would lose the
 * half-word they had typed when somebody else dragged something.
 *
 * A deliberate one never waits. Pressing Edit, opening a block or closing one
 * is a thing you did, and a control that declines to answer because of where
 * the focus is reads as broken.
 */
export function renderCards({ force = false } = {}) {
  const host = $('minionCards');
  if (!host) return;
  if (!force && typingIn(host)) return;
  const p = theParty();
  const ro = readOnly();

  // A minion that has been forgotten takes its block with it.
  for (const id of [...cards.keys()]) {
    if (!p.minions.some(m => m.id === id)) cards.delete(id);
  }

  host.innerHTML = '';
  for (const [id, pos] of cards) {
    const m = p.minions.find(x => x.id === id);
    if (!m) continue;
    const el = document.createElement('div');
    el.className = 'minioncard';
    el.style.left = pos.x + 'px';
    el.style.top = pos.y + 'px';
    el.innerHTML = cardHTML(m, pos, ro);
    host.appendChild(el);
    wireCard(el, m, pos, ro);
  }
}

function wireCard(el, m, pos, ro) {
  el.querySelector('[data-mc-close]').addEventListener('click', () => closeMinionCard(m.id));
  dragBy(el.querySelector('[data-mc-drag]'), el, pos);
  if (ro) return;

  for (const f of el.querySelectorAll('[data-mc-f]')) {
    f.addEventListener('change', () => { m[f.dataset.mcF] = f.value.trim(); changed(); });
  }
  el.querySelector('[data-mc-origin]')?.addEventListener('change', e => {
    m.origin = e.target.value;
    changed();
  });

  wireListFields(el, m.stat, () => changed());

  el.addEventListener('click', e => {
    const a = e.target.closest('[data-mc]')?.dataset.mc;
    if (!a) return;
    cardAct(a, m, pos, el);
  });
}

function cardAct(a, m, pos, el) {
  if (a === 'edit') { pos.editing = !pos.editing; return renderCards({ force: true }); }
  if (a === 'face') {
    /* The shared editor, beside the card rather than over it, so you can see
       what you are changing while you change it. */
    const r = el.getBoundingClientRect();
    const stage = $('stage').getBoundingClientRect();
    return showTokenEdit(m, {
      title: m.name || 'Minion',
      changed: () => changed(true),
      at: { x: r.right - stage.left + 8, y: r.top - stage.top },
    });
  }
  if (a === 'pl-' || a === 'pl+') { setMinionPL(m, minionPL(m) + (a === 'pl+' ? 1 : -1)); return changed(); }
  if (a === 'ph-' || a === 'ph+') {
    setMinionCheck(m, 'physical', minionCheck(m, 'physical') + (a === 'ph+' ? 1 : -1));
    return changed();
  }
  if (a === 'me-' || a === 'me+') {
    setMinionCheck(m, 'mental', minionCheck(m, 'mental') + (a === 'me+' ? 1 : -1));
    return changed();
  }
  if (a === 'place') return void placeMinion(m);
  if (a.startsWith('roll:')) return rollAttack(m.stat, m.stat.attacks[+a.slice(5)], m.name);
  if (listAct(a, m.stat, { openRow: pos.listRow, setOpen: r => { pos.listRow = r; } })) changed();
}

/* One pointer, captured on the head. The block is positioned against the
   stage, so a drag is the pointer's offset inside it and nothing else. */
function dragBy(head, el, pos) {
  if (!head) return;
  head.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 || ev.target.closest('button')) return;
    const r = el.getBoundingClientRect();
    const stage = $('stage').getBoundingClientRect();
    const dx = ev.clientX - r.left, dy = ev.clientY - r.top;
    head.setPointerCapture?.(ev.pointerId);

    const move = e => {
      pos.x = Math.max(0, Math.min(stage.width - 90, e.clientX - stage.left - dx));
      pos.y = Math.max(0, Math.min(stage.height - 24, e.clientY - stage.top - dy));
      el.style.left = pos.x + 'px';
      el.style.top = pos.y + 'px';
    };
    const up = () => {
      head.removeEventListener('pointermove', move);
      head.removeEventListener('pointerup', up);
      head.removeEventListener('pointercancel', up);
    };
    head.addEventListener('pointermove', move);
    head.addEventListener('pointerup', up);
    head.addEventListener('pointercancel', up);
  });
}

/* ---- what the list's buttons do ---- */

function placeMinion(m) {
  /* Always a new token, never "bring the one you have": two of the same minion
     on the map are two creatures. The block is copied, so wounding one does not
     edit the recipe the party keeps; `minionOf` is only the tally on the row. */
  const it = dropToken({ ...minionToken(m), minionOf: m.id });
  if (!it) return;   // a player with nowhere to stand yet; dropToken said so
  toast(`${it.name} placed ${isPlayerMode() ? 'on the map' : 'at centre of view'}`);
  changed(true);
}

/**
 * Wire the search field, which the party panel cannot know about.
 *
 * Typed into rather than submitted, so the list under it narrows as you go.
 * The caret is put back where it was, because the panel is rebuilt whole.
 */
export function wireMinionSearch(host, p) {
  const box = host.querySelector('[data-p-mn-q]');
  if (!box) return;
  box.addEventListener('input', () => {
    const at = box.selectionStart;
    bookQuery = box.value;
    onChange();
    const next = host.querySelector('[data-p-mn-q]');
    if (next) { next.focus(); next.setSelectionRange(at, at); }
  });
  void p;
}

/**
 * Handle a `mn.*` action from the Party tab.
 *
 * **Everything here is prefixed `mn.`** and anything without it belongs to the
 * party panel. `statlists.js` emits `add:`, `del:` and `roll:` as well, and
 * `del:atk:0` would otherwise read as "forget the minion called atk", find
 * nothing, and silently do nothing.
 *
 * @returns true if it was a minion action.
 */
export function minionAct(a, host, p) {
  if (!a.startsWith('mn.')) return false;
  const [verb, id, extra] = a.slice(3).split(':');
  const m = id ? p.minions.find(x => x.id === id) : null;

  if (verb === 'book') {
    bookQuery = bookQuery === null ? '' : null;
    /* The book is loaded lazily by the narrator's rail, so after a reload
       there is nothing to search. Fetch it, then redraw the list already up. */
    if (bookQuery !== null && !allMonsters().length) {
      ensureMonsterData().then(() => onChange()).catch(() => toast('The monster book could not be loaded'));
    }
    onChange();
    return true;
  }

  if (verb === 'take') {
    const name = a.slice('mn.take:'.length);
    const src = allMonsters().find(x => x.name === name);
    if (!src) { toast('That one is not in the book any more'); return true; }
    const made = makeMinion({ name: src.name, origin: src.origin, stat: statFromMonster(src) });
    p.minions.push(made);
    bookQuery = null;
    openMinionCard(made.id);
    toast(`${src.name} copied. Editing it will not change the book.`);
    changed();
    return true;
  }

  if (verb === 'add') {
    const name = host.querySelector('[data-p-mn-name]')?.value.trim();
    if (!name) { toast('Give it a name'); return true; }
    const made = makeMinion({ name, pl: host.querySelector('[data-p-mn-pl]')?.value });
    p.minions.push(made);
    /* A new one opens its block ALREADY in edit, because a blank creature has
       nothing to read and the next thing anybody does is type into it. */
    openMinionCard(made.id);
    const pos = cards.get(made.id);
    if (pos) pos.editing = true;
    changed();
    return true;
  }
  if (!m) return true;

  if (verb === 'roll') rollAttack(m.stat, m.stat.attacks[+extra], m.name);
  else if (verb === 'card') openMinionCard(m.id);
  else if (verb === 'place') placeMinion(m);
  else if (verb === 'del') {
    closeMinionCard(m.id);
    p.minions.splice(p.minions.indexOf(m), 1);
    changed();
  }
  return true;
}
