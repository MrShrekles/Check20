/* The party's minions, as a window rather than a fold in a sidebar.

   They started life inside the Party tab, which was wrong for the thing they
   actually are. A minion is not a line of party record-keeping like the gold or
   the loyalty tracks — it is a creature that acts, every round, on somebody's
   turn. The Gutterkin's support path makes that obvious: a bonded rat at PL 3
   from step 0, a skittering swarm at step 2, and by step 5 either a PL 6 or two
   more PL 3s, any of which can be expended to soak a hit. That player is
   running four creatures and taking an off-action with them every round.

   In the sidebar that meant scrolling past the loot and the loyalty, opening a
   fold, opening a minion, pressing a pencil, and only then finding the attack.
   Five gestures into a 250px column, on somebody else's turn.

   So it is a window, beside the monster book and the initiative order it is
   used with. Same dock, same river, same behaviour. The narrator's book reads
   99 written creatures; this writes the ones the party owns.

   ── What a row costs you ─────────────────────────────────────────────────

   Shut, a minion is one line: name, power level, wounds, and its attacks as
   buttons you can press. **The attacks are on the shut row.** That is the
   whole point of the rewrite — rolling a minion's attack is the thing you do
   most and it should never have been behind an edit mode.

   Open, it is the stat block: the PL budget, the three lists, and the note. */

import { state } from './state.js';
import { $, esc, toast } from './dom.js';
import { isPlayerMode } from './session.js';
import { publishSoon } from './sync.js';
import { dropToken } from './placement.js';
import { requestDraw } from './view.js';
import { revealWin, renderIfOpen } from './dock.js';
import { allListsHTML, wireListFields, listAct, rollAttack } from './statlists.js';
import { attackMod, attackDamage } from './tokenstats.js';
import {
  theParty, makeMinion, minionWounds, minionPL, minionCheck,
  setMinionPL, setMinionCheck, minionToken,
} from './party.js';

/* Which minion is open, and which row of its lists. One of each: the window is
   a list of creatures and opening a second while the first is still open turns
   it back into the thing being replaced. */
let openId = null;
let listRow = null;

const readOnly = () => isPlayerMode() || state.playerView;

/** Bring the window up on whatever just needed it. */
export const showMinions = () => revealWin('minions');

function changed(redraw = false) {
  renderIfOpen('minions');
  if (redraw) requestDraw();
  publishSoon();
}

/* ---- a row ---- */

/* An attack, as a button that rolls it. On the shut row, because this is the
   thing a player does every round and the old panel had it five gestures deep.
   The modifier and the damage are on the face of it, so choosing between two
   attacks does not mean opening either. */
function attackButtons(m) {
  const list = m.stat.attacks || [];
  if (!list.length) return '';
  return `
    <div class="mnatks">
      ${list.map((a, i) => {
    const mod = attackMod(m.stat, a);
    const dmg = attackDamage(m.stat, a);
    return `<button class="mnatk" data-mn="mn.roll:${m.id}:${i}"
          title="Roll ${esc(a.name)}${a.type ? ` · ${esc(a.type)}` : ''}">
          <b>${esc(a.name)}</b>
          <small>${mod >= 0 ? '+' : ''}${mod}${dmg ? ` · ${esc(dmg)}` : ''}</small>
        </button>`;
  }).join('')}
    </div>`;
}

function row(m) {
  const pl = minionPL(m);
  const open = openId === m.id;
  const out = state.items.filter(it => it.kind === 'token' && it.minionOf === m.id).length;

  return `
    <div class="mncard${open ? ' open' : ''}">
      <div class="mnhead">
        <button class="mnname" data-mn="mn.open:${m.id}"
          title="${open ? 'Close the block' : 'Open the block'}">
          <b>${esc(m.name)}</b>
          <small>PL ${pl} &middot; ${minionWounds(pl)} wounds${m.origin
    ? ` &middot; ${esc(m.origin)}` : ''}${out ? ` &middot; ${out} on the map` : ''}</small>
        </button>
        ${readOnly() ? '' : `
          <button class="mnbtn" data-mn="mn.place:${m.id}"
            title="Put one on the map. Its block is copied, so two of them are two creatures.">Place</button>
          <button class="mnx" data-mn="mn.del:${m.id}" title="Forget it">&#10005;</button>`}
      </div>
      ${attackButtons(m)}
      ${m.note && !open ? `<p class="mnnote">${esc(m.note)}</p>` : ''}
      ${open ? block(m) : ''}
    </div>`;
}

/* The stat block, which is the token card's and the monster book's: a power
   level, two checks that always add up to it, and the three lists. Wounds are
   not a field — they are PL squared, so a minion raised to PL 4 cannot keep
   the 9 it had at PL 3 because somebody forgot to retype it. */
function block(m) {
  const pl = minionPL(m);
  if (readOnly()) {
    return `
      <div class="mnblock">
        <div class="mnbudget">
          <span>PL <b>${pl}</b></span>
          <span>Physical <b>${minionCheck(m, 'physical')}</b></span>
          <span>Mental <b>${minionCheck(m, 'mental')}</b></span>
        </div>
        ${m.note ? `<p class="mnnote">${esc(m.note)}</p>` : ''}
        ${allListsHTML(m.stat, { attr: 'mn', openRow: null, readOnly: true })}
      </div>`;
  }

  return `
    <div class="mnblock">
      <div class="mnfields">
        <label>Name<input data-mnf="name" data-id="${m.id}" value="${esc(m.name)}"></label>
        <label>Origin<input data-mnf="origin" data-id="${m.id}" value="${esc(m.origin)}"
          placeholder="Nature, Arcane, a patron&rsquo;s name"></label>
      </div>
      <div class="mnbudget" title="Physical and Mental are two halves of one budget, and the budget is PL">
        <span class="mnstep">
          <button data-mn="mn.pl-:${m.id}" title="&minus;1">&minus;</button>
          PL <b>${pl}</b>
          <button data-mn="mn.pl+:${m.id}" title="+1">+</button>
        </span>
        <span class="mnstep">
          <button data-mn="mn.ph-:${m.id}">&minus;</button>
          Physical <b>${minionCheck(m, 'physical')}</b>
          <button data-mn="mn.ph+:${m.id}">+</button>
        </span>
        <span class="mnstep">
          <button data-mn="mn.me-:${m.id}">&minus;</button>
          Mental <b>${minionCheck(m, 'mental')}</b>
          <button data-mn="mn.me+:${m.id}">+</button>
        </span>
        <small>${minionWounds(pl)} wounds (PL&sup2;)</small>
      </div>
      <label class="mnnotefield">Note<textarea rows="2" data-mnf="note" data-id="${m.id}"
        placeholder="What it does">${esc(m.note)}</textarea></label>
      ${allListsHTML(m.stat, { attr: 'mn', openRow: listRow })}
    </div>`;
}

/* ---- the window ---- */

export function renderMinions(body) {
  const p = theParty();
  const ro = readOnly();

  body.innerHTML = `
    ${ro ? '<p class="mnhint">The party&rsquo;s minions. The narrator keeps these.</p>' : `
      <div class="mnadd">
        <input class="mnwide" data-mn-name placeholder="Name" spellcheck="false">
        <input type="number" min="0" class="mnnum" data-mn-pl value="3" title="Power level">
        <button class="mnbtn" data-mn="mn.add">Add</button>
      </div>`}
    ${p.minions.length
    ? p.minions.map(row).join('')
    : `<p class="mnhint">Nothing follows the party yet. A minion is a stat block
        they own &mdash; a bonded rat, a summoned swarm, a hired blade &mdash;
        and it can be put on the map and rolled from here.</p>`}`;

  if (ro) return;

  for (const el of body.querySelectorAll('[data-mnf]')) {
    el.addEventListener('change', () => {
      const m = p.minions.find(x => x.id === el.dataset.id);
      if (!m) return;
      m[el.dataset.mnf] = el.value.trim();
      changed();
    });
  }

  const open = p.minions.find(m => m.id === openId);
  if (open) wireListFields(body, open.stat, changed);

  body.onclick = e => {
    const btn = e.target.closest('[data-mn]');
    if (!btn) return;
    act(btn.dataset.mn, body, p);
  };
}

function act(a, body, p) {
  /* **Everything this module emits is prefixed `mn.`**, and anything without
     that prefix belongs to the shared list editor.

     Not decoration. `statlists.js` emits `add:`, `edit:`, `del:`, `up:` and
     `roll:`, and the obvious names for half the buttons here are the same five
     words — so `del:atk:0`, meaning "drop this attack", would have been read as
     "forget the minion called atk", found nothing, and silently done nothing.
     One namespace is cheaper than six near misses.

     The minion's id travels in the action, so a row cannot act on the wrong
     creature after the list is reordered. The list editor's own actions carry
     no id, because only one block is open and there is only one answer. */
  if (!a.startsWith('mn.')) return listActions(a, p);

  const [verb, id, extra] = a.slice(3).split(':');
  const m = id ? p.minions.find(x => x.id === id) : null;

  if (verb === 'add') {
    const name = body.querySelector('[data-mn-name]')?.value.trim();
    if (!name) return toast('Give it a name');
    const made = makeMinion({ name, pl: body.querySelector('[data-mn-pl]')?.value });
    p.minions.push(made);
    openId = made.id;        // a new one opens, so its numbers can be set
    listRow = null;
    return changed();
  }

  if (verb === 'roll') {
    if (!m) return;
    return rollAttack(m.stat, m.stat.attacks[+extra], m.name);
  }

  if (verb === 'open') {
    if (!m) return;
    openId = openId === m.id ? null : m.id;
    listRow = null;
    return changed();
  }

  if (verb === 'place') {
    if (!m) return;
    /* Always a new token, never "bring the one you have": two of the same
       minion on the map are two creatures. `minionOf` is only the tally on the
       row — the block itself is copied, so wounding one does not edit the
       recipe the party keeps. */
    const it = dropToken({ ...minionToken(m), minionOf: m.id });
    toast(`${it.name} placed at centre of view`);
    return changed(true);
  }

  if (verb === 'del') {
    if (!m) return;
    if (openId === m.id) { openId = null; listRow = null; }
    p.minions.splice(p.minions.indexOf(m), 1);
    return changed();
  }

  if (verb === 'pl-' || verb === 'pl+') {
    if (!m) return;
    setMinionPL(m, minionPL(m) + (verb === 'pl+' ? 1 : -1));
    return changed();
  }
  if (verb === 'ph-' || verb === 'ph+') {
    if (!m) return;
    setMinionCheck(m, 'physical', minionCheck(m, 'physical') + (verb === 'ph+' ? 1 : -1));
    return changed();
  }
  if (verb === 'me-' || verb === 'me+') {
    if (!m) return;
    setMinionCheck(m, 'mental', minionCheck(m, 'mental') + (verb === 'me+' ? 1 : -1));
    return changed();
  }

}

/* The three lists, shared with the token card. They act on whichever block is
   open, because only one is. */
function listActions(a, p) {
  const held = p.minions.find(x => x.id === openId);
  if (!held) return;
  if (a.startsWith('roll:')) {
    return rollAttack(held.stat, held.stat.attacks[+a.slice(5)], held.name);
  }
  if (listAct(a, held.stat, { openRow: listRow, setOpen: r => { listRow = r; } })) {
    changed();
  }
}
