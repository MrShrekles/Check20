/* The Narrator sheet's Encounter tab (S19): every monster and stat-block token
   on this scene, grouped by kind, in turn order while a fight runs.

   Nothing here is its own: Armor and Wounds are the cards' pair and steppers
   (cardtop.js), damage to a group is the group card's, an attack is the monster
   card's or the stat block's roll, and a new token is the book's Place. */

import { state, ui } from './state.js';
import { esc, toast, safeColor } from './dom.js';
import { view, requestDraw } from './view.js';
import { w2s } from './geometry.js';
import { allMonsters, ensureMonsterData, monsterPL, placeMonsterToken } from './monsters.js';
import { monsterFor, monsterAttacks, refreshMonsterCard } from './monstercard.js';
import { refreshStatCard } from './statcard.js';
import { statAttacks } from './statlists.js';
import { statPL } from './tokenstats.js';
import { askRoll } from './rolltray.js';
import { rollCheck } from './chat.js';
import { vitalsHTML, tokenWounds, stepVital } from './cardtop.js';
import { damageTokens } from './groupcard.js';
import { revealWin } from './dock.js';
import { encounterGroups, isDown, spreadRoll } from './nsheetdata.js';

/* What is typed in each group's damage box, kept while the list redraws. */
const typed = new Map();

const orderIds = () => (state.init?.list || []).map(c => c.itemId).filter(Boolean);
const groups = () => encounterGroups(state.items, orderIds());

/* A token's attacks: [{ name, make() -> { roll, opts } }]. */
function attacksOf(it) {
  if (it.stat) return statAttacks(it.stat, it.name || 'Token');
  const m = monsterFor(it);
  return m ? monsterAttacks(it, m) : [];
}

const plOf = it => {
  if (it.stat) return statPL(it.stat);
  const m = monsterFor(it);
  return m ? monsterPL(m) : (it.pl ?? '?');
};

const eyeMark = `<span class="nsmark" title="Narrator only: the players do not see it">
  <svg viewBox="0 0 24 24" aria-label="Narrator only"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12z"/><path d="M4 4l16 16"/></svg></span>`;

const atkButtons = (attacks, act, label = n => n) => attacks.map(a =>
  `<button type="button" class="tbbtn tb-atk" data-ns="${act}" data-atk="${esc(a.name)}">${esc(label(a.name))}</button>`).join('');

function memberHTML(it) {
  const attacks = attacksOf(it);
  return `<div class="nsmon${isDown(it) ? ' down' : ''}" data-item="${esc(it.id)}">
    <div class="nsrow">
      <span class="rdot" style="background:${safeColor(it.color)}"></span>
      <button type="button" class="nsname" data-ns="find" title="Show it on the map">${esc(it.name || 'Token')}</button>
      <span class="mcpl">PL ${plOf(it)}</span>
      ${it.narrator ? eyeMark : ''}
      ${isDown(it) ? '<span class="nsdown">Down</span>' : ''}
    </div>
    ${vitalsHTML('data-ns', { armor: it.armor || 0, ...tokenWounds(it) })}
    ${attacks.length ? `<div class="nsrow">${atkButtons(attacks, 'atk')}</div>` : ''}
  </div>`;
}

function groupHTML(g) {
  const lead = g.members.find(it => !isDown(it)) || g.members[0];
  return `<div class="sblock" data-group="${esc(g.key)}">
    <h4>${esc(g.label)}${g.members.length > 1 ? ` &times;${g.members.length}` : ''}</h4>
    ${g.members.length > 1 ? `<div class="nsrow">
      <input type="number" min="0" class="tcdmg" data-dmgall placeholder="0" value="${esc(typed.get(g.key) || '')}"
        title="Damage for every one of them: Armor takes it first" aria-label="Damage all">
      <button type="button" class="tcstep tcapply" data-ns="dmgall" title="Damage all">&#10003;</button>
      ${atkButtons(attacksOf(lead), 'all', n => `All: ${n}`)}
    </div>` : ''}
    ${g.members.map(memberHTML).join('')}
  </div>`;
}

function footHTML() {
  const pins = state.narrator?.monsterBook || [];
  return `<div class="sblock"><h4>Add from the book</h4>
    ${pins.length ? `<div class="nsrow">${pins.map(n =>
      `<button type="button" class="tbbtn tb-book" data-ns="add" data-name="${esc(n)}" title="Place one at the centre of the view">${esc(n)}</button>`).join('')}</div>`
    : '<p class="pnone">Pin monsters in the book and they are listed here.</p>'}
    <div class="nsrow">
      <button type="button" class="pbtn" data-ns="book">Monster book</button>
      <button type="button" class="pbtn" data-ns="order">Turn order</button>
    </div>
  </div>`;
}

/* Bring it to the middle of the view and select it. */
function centreOn(it) {
  const p = w2s(it.x, it.y);
  state.cam.x += view.W / 2 - p.x;
  state.cam.y += view.H / 2 - p.y;
  ui.sel.group = [];
  ui.sel.item = it;
  requestDraw();
}

/* Narrator-only tokens, and tokens on a hidden or Narrator layer, sit out the
   group actions: Damage all posts a chat line and roll-for-all a card per
   member, each naming the token, and the room reads both (review 2026-12-01).
   The same test as the turn order's hiddenFromTable (initiative.js). */
function unseen(it) {
  if (it.narrator) return true;
  const L = state.layers.find(l => l.id === it.layerId);
  return !L || !L.visible || !!L.narrator;
}

/* One attack for every living one: the tray is asked once, for the first, and
   each then makes its own roll and card (spreadRoll). */
function rollAll(group, name) {
  const made = group.members.filter(it => !isDown(it) && !unseen(it))
    .map(it => attacksOf(it).find(a => a.name === name)?.make()).filter(Boolean);
  if (!made.length) return toast('None of them can (hidden tokens sit out group actions)');
  const [first, ...rest] = made;
  askRoll(first.roll, { desc: first.opts.desc }, out => {
    rollCheck(out);
    for (const m of rest) rollCheck(spreadRoll(first.roll, out, m.roll));
  });
}

/* A change to a token shows on the map, on its open card and here. */
function changed(ctx) {
  requestDraw();
  refreshMonsterCard();
  refreshStatCard();
  ctx.redraw();
}

function draw(el, ctx) {
  const list = groups();
  el.innerHTML = (list.length ? list.map(groupHTML).join('')
    : '<p class="pnone">No monsters or stat-block tokens on this scene.</p>') + footHTML();

  // Names, checks and attacks of book monsters come with the book.
  if (!allMonsters().length && list.some(g => g.members.some(it => it.monster))) {
    ensureMonsterData().then(ctx.redraw).catch(() => toast('The monster book could not be loaded'));
  }

  el.addEventListener('input', e => {
    if (!e.target.matches('[data-dmgall]')) return;
    typed.set(e.target.closest('[data-group]').dataset.group, e.target.value);
  });

  const damageAll = box => {
    const key = box.dataset.group;
    const g = groups().find(x => x.key === key);
    const shown = g ? g.members.filter(it => !unseen(it)) : [];
    if (!shown.length) return toast('Hidden tokens sit out group actions: damage them one at a time');
    if (!damageTokens(shown, typed.get(key))) return;
    typed.delete(key);
    box.querySelector('[data-dmgall]').value = '';
    changed(ctx);
  };

  el.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches('[data-dmgall]')) { e.preventDefault(); damageAll(e.target.closest('[data-group]')); }
  });

  el.addEventListener('click', e => {
    const b = e.target.closest('[data-ns]');
    if (!b || b.disabled) return;
    const act = b.dataset.ns;
    if (act === 'book') return revealWin('monsters');
    if (act === 'order') return revealWin('init');
    if (act === 'add') {
      const name = b.dataset.name;
      return ensureMonsterData().then(() => {
        const m = allMonsters().find(x => x.name === name);
        if (!m) return toast(`${name} is not in the book any more`);
        return placeMonsterToken(m).then(ctx.redraw);
      }).catch(() => toast('The monster book could not be loaded'));
    }
    const box = b.closest('[data-group]');
    if (act === 'dmgall') return damageAll(box);
    if (act === 'all') {
      const g = groups().find(x => x.key === box.dataset.group);
      return g && rollAll(g, b.dataset.atk);
    }
    const it = state.items.find(i => i.id === b.closest('[data-item]')?.dataset.item);
    if (!it) return ctx.redraw();
    if (act === 'find') return centreOn(it);
    if (act === 'atk') {
      const made = attacksOf(it).find(a => a.name === b.dataset.atk)?.make();
      return made && askRoll(made.roll, made.opts, rollCheck);
    }
    if (stepVital(it, act)) changed(ctx);
  });
}

/* What a redraw would show differently: a token added, damaged, renamed or
   removed, the order, the pins, or the book arriving. */
function signature() {
  return JSON.stringify([
    groups().map(g => g.members.map(it => [it.id, it.name, it.color, it.armor || 0, it.taken || 0, it.hpMax || 0, !!it.narrator, plOf(it), it.stat?.attacks?.map(a => a.name)])),
    state.narrator?.monsterBook,
    allMonsters().length,
  ]);
}

export const encounterPane = { draw, signature };
