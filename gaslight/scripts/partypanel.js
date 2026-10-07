/* The group half of the Party tab.

   Above it is the roster: a row per character, who is hurt, who is here. Below
   it is everything the party owns *between* them, which before this had
   nowhere to live at all and so lived in a notebook beside the laptop.

   Five sections, each shut until wanted, because a sidebar is narrow and only
   one of these matters at a time:

     - **Loot** — the gold and the pile nobody has claimed yet. A haul banked
       from the generator lands here.
     - **Progression** — awarding XP to everyone at once, and what each of them
       is sitting on. There is no party XP total; see party.js for why.
     - **Loyalty** — Check20's -5 Hostile to +5 Devoted, per faction or NPC.
     - **Minions** — stat blocks the party owns, each placeable on the map.
     - **Notes** — what the table agreed, where anyone can read it.

   A player sees all of it and edits none of it. That is not a disabled
   control: the controls are simply the narrator's, the section says so once at
   the top, and the numbers themselves are the point of sharing it. */

import { state } from './state.js';
import { $, esc, toast } from './dom.js';
import { isPlayerMode } from './session.js';
import { publishSoon } from './sync.js';
import { dropToken } from './placement.js';
import { requestDraw } from './view.js';
import { XP_PER_STEP, xpAvailable } from './progression.js';
import { refreshSheet } from './sheet.js';
import {
  theParty, LOYALTY_MIN, LOYALTY_MAX, loyaltyVal, loyaltyLabel, loyaltyBand,
  makeContact, shiftLoyalty, makeLootItem, lootCount, makeMinion, minionWounds,
  minionPL, minionCheck, setMinionPL, setMinionCheck, minionToken, awardXP,
  bankHaul,
} from './party.js';

/* Which sections are open, and which minion is being edited. Transient: a
   panel reopened tomorrow shows the sections shut, not whatever was expanded
   when the laptop was closed. Loot is open because it is the one that changes
   every fight. */
const open = { loot: true, prog: false, loyal: false, minions: false, notes: false };
let editMinion = null;

/* How much the Award button offers. Remembered within a session, because a
   table that gives 20 a fight gives 20 the next fight too. Null until asked
   rather than seeded from XP_PER_STEP up here: reading an imported binding at
   module-evaluation time is the one thing a circular import can turn into a
   ReferenceError at boot, and the default is wanted inside a function anyway. */
let awardAmount = null;
const awardOffer = () => awardAmount ?? XP_PER_STEP;

const readOnly = () => isPlayerMode() || state.playerView;

/** Something changed: redraw the group and tell the room. */
function changed(redraw = false) {
  renderPartyGroup();
  if (redraw) requestDraw();
  publishSoon();
}

/* ---- sections ---- */

function section(key, label, summary, body) {
  return `
    <details class="psec" data-sec="${key}"${open[key] ? ' open' : ''}>
      <summary><span>${esc(label)}</span>${summary ? `<b>${esc(summary)}</b>` : ''}</summary>
      <div class="psbody">${body}</div>
    </details>`;
}

function lootSection(p, ro) {
  const n = lootCount(p);
  const rows = p.loot.length
    ? p.loot.map((x, i) => `
      <div class="prow loot">
        <span class="pname">${esc(x.name)}${x.amount > 1 ? `<small>&times;${x.amount}</small>` : ''}
          ${x.desc ? `<small class="pdesc">${esc(x.desc)}</small>` : ''}</span>
        ${ro ? '' : `
          <button class="pstep" data-p="loot-" data-i="${i}" title="One fewer">&minus;</button>
          <button class="pstep" data-p="loot+" data-i="${i}" title="One more">+</button>
          <button class="pdel" data-p="lootx" data-i="${i}" title="Out of the pile">&#10005;</button>`}
      </div>`).join('')
    : '<p class="pnone">Nothing in the pile.</p>';

  const purse = ro
    ? `<div class="prow"><span class="plbl">Gold</span><b class="pbig">${p.gold} GP</b></div>`
    : `
      <div class="prow">
        <span class="plbl">Gold</span>
        <input type="number" min="0" class="pnum" data-p="gold" value="${p.gold}"
          title="The purse, as a number you can just type over">
        <input type="number" min="0" class="pby" data-p="goldby" placeholder="&plusmn;"
          title="How much changes hands">
        <button class="pstep" data-p="earn" title="Into the purse">+</button>
        <button class="pstep" data-p="spend" title="Out of the purse">&minus;</button>
      </div>`;

  const add = ro ? '' : `
    <div class="padd">
      <input class="pwide" data-p="it-name" placeholder="Item" spellcheck="false">
      <input class="pwide" data-p="it-desc" placeholder="What it is" spellcheck="false">
      <input type="number" min="1" class="pnum" data-p="it-amt" value="1">
      <button class="pbtn" data-p="it-add">Add</button>
    </div>`;

  return section('loot', 'Loot', `${p.gold} GP${n ? ` · ${n}` : ''}`, purse + rows + add);
}

function progSection(chars, ro) {
  /* A step costs 20 XP, so "ready" is the only number a narrator looks for
     here. Showing the total alone would make them do the subtraction. */
  const rows = chars.length
    ? chars.map(ch => {
      if (ch.draft) {
        return `<div class="prow"><span class="pname">${esc(ch.name || 'New character')}</span>
          <small class="pdesc">still being built</small></div>`;
      }
      const avail = xpAvailable(ch);
      const steps = Math.floor(avail / XP_PER_STEP);
      const toGo = XP_PER_STEP - (avail % XP_PER_STEP);
      return `
        <div class="prow">
          <span class="pname">${esc(ch.name || 'Unnamed')}</span>
          <span class="pxp${steps > 0 ? ' ready' : ''}" title="Unspent XP">${avail}</span>
          <small class="pdesc">${steps > 0
        ? `${steps} step${steps > 1 ? 's' : ''} ready`
        : `${toGo} to a step`}</small>
        </div>`;
    }).join('')
    : '<p class="pnone">No characters yet.</p>';

  const award = ro ? '' : `
    <div class="padd">
      <span class="plbl">Award</span>
      <input type="number" min="0" class="pnum" data-p="xp-amt" value="${awardOffer()}">
      <button class="pbtn" data-p="xp-give" title="Give it to every finished character">XP to all</button>
    </div>`;

  return section('prog', 'Progression', `${XP_PER_STEP} XP a step`, award + rows);
}

function loyaltySection(p, ro) {
  const rows = p.loyalty.length
    ? p.loyalty.map((c, i) => {
      const v = loyaltyVal(c.value);
      return `
        <div class="prow loyal">
          <span class="pname">${esc(c.name)}</span>
          ${ro ? '' : `<button class="pstep" data-p="loy-" data-i="${i}"
            title="Down one"${v <= LOYALTY_MIN ? ' disabled' : ''}>&minus;</button>`}
          <span class="ploy ${loyaltyBand(v)}">${esc(loyaltyLabel(v))}
            <b>${v > 0 ? '+' : ''}${v}</b></span>
          ${ro ? '' : `<button class="pstep" data-p="loy+" data-i="${i}"
            title="Up one"${v >= LOYALTY_MAX ? ' disabled' : ''}>+</button>
          <button class="pdel" data-p="loyx" data-i="${i}" title="Stop tracking them">&#10005;</button>`}
        </div>
        ${ro
        ? (c.note ? `<p class="pnote">${esc(c.note)}</p>` : '')
        : `<input class="pnote" data-p="loy-note" data-i="${i}" value="${esc(c.note)}"
            placeholder="Why they feel that way" spellcheck="false">`}`;
    }).join('')
    : '<p class="pnone">Nobody tracked yet.</p>';

  const add = ro ? '' : `
    <div class="padd">
      <input class="pwide" data-p="loy-name" placeholder="Faction or NPC" spellcheck="false">
      <button class="pbtn" data-p="loy-add">Add</button>
    </div>`;

  /* The scale, named once, because -5 to +5 means nothing without its ends and
     a narrator should not have to remember which way round it runs. */
  const scale = '<p class="phint">Hostile &minus;5 &middot; Neutral 0 &middot; Devoted +5</p>';
  return section('loyal', 'Loyalty', p.loyalty.length ? String(p.loyalty.length) : '', scale + add + rows);
}

function minionsSection(p, ro) {
  const rows = p.minions.length
    ? p.minions.map((m, i) => {
      const pl = minionPL(m);
      const editing = editMinion === m.id;
      const live = state.items.filter(it => it.kind === 'token' && it.minionOf === m.id).length;
      return `
        <div class="prow minion${editing ? ' open' : ''}">
          <span class="pname">${esc(m.name)}
            <small class="pdesc">PL ${pl} &middot; ${minionWounds(pl)} wounds${m.origin
        ? ` &middot; ${esc(m.origin)}` : ''}${live ? ` &middot; ${live} on the map` : ''}</small></span>
          ${ro ? '' : `
            <button class="pbtn sm" data-p="mn-place" data-i="${i}"
              title="Put one on the map. Its block is copied, so two of them are two creatures.">Place</button>
            <button class="pstep" data-p="mn-edit" data-i="${i}"
              title="${editing ? 'Done' : 'Change its numbers'}">&#9998;</button>
            <button class="pdel" data-p="mn-del" data-i="${i}" title="Forget it">&#10005;</button>`}
        </div>
        ${editing && !ro ? minionForm(m, i, pl) : ''}`;
    }).join('')
    : '<p class="pnone">No minions.</p>';

  const add = ro ? '' : `
    <div class="padd">
      <input class="pwide" data-p="mn-name" placeholder="Name" spellcheck="false">
      <input type="number" min="0" class="pnum" data-p="mn-pl" value="3" title="Power level">
      <button class="pbtn" data-p="mn-add">Add</button>
    </div>`;

  return section('minions', 'Minions', p.minions.length ? String(p.minions.length) : '', add + rows);
}

/* A minion is a stat block, so this is the stat card's budget in a narrower
   space: PL, and the two halves that always add up to it. Wounds are not a
   field - they are PL squared, the companion's rule, so a minion raised to PL
   4 cannot keep the 9 it had at PL 3 because somebody forgot to retype it. */
function minionForm(m, i, pl) {
  return `
    <div class="pform">
      <label>Name<input data-p="mn-f" data-f="name" data-i="${i}" value="${esc(m.name)}"></label>
      <label>Origin<input data-p="mn-f" data-f="origin" data-i="${i}" value="${esc(m.origin)}"
        placeholder="Nature, Arcane, a patron&rsquo;s name"></label>
      <div class="prow">
        <span class="plbl">Power</span>
        <button class="pstep" data-p="mn-pl-" data-i="${i}" title="&minus;1">&minus;</button>
        <b class="pbig">PL ${pl}</b>
        <button class="pstep" data-p="mn-pl+" data-i="${i}" title="+1">+</button>
        <small class="pdesc">${minionWounds(pl)} wounds (PL&sup2;)</small>
      </div>
      <div class="mcchecks" title="Physical and Mental are two halves of one budget, and the budget is PL">
        <span>Physical
          <button class="pstep sm" data-p="mn-ph-" data-i="${i}">&minus;</button>
          <b>${minionCheck(m, 'physical')}</b>
          <button class="pstep sm" data-p="mn-ph+" data-i="${i}">+</button>
        </span>
        <span>Mental
          <button class="pstep sm" data-p="mn-me-" data-i="${i}">&minus;</button>
          <b>${minionCheck(m, 'mental')}</b>
          <button class="pstep sm" data-p="mn-me+" data-i="${i}">+</button>
        </span>
      </div>
      <label>Note<textarea rows="2" data-p="mn-f" data-f="note" data-i="${i}"
        placeholder="What it does">${esc(m.note)}</textarea></label>
      <p class="phint">Attacks and features go on its token once it is placed.</p>
    </div>`;
}

/* ---- the whole group ---- */

export function renderPartyGroup() {
  const host = $('partyGroup');
  if (!host) return;
  const p = theParty();
  const ro = readOnly();

  host.innerHTML = `
    ${ro ? '<p class="phint top">What the party holds between them. The narrator keeps these.</p>' : ''}
    ${lootSection(p, ro)}
    ${progSection(state.chars, ro)}
    ${loyaltySection(p, ro)}
    ${minionsSection(p, ro)}
    ${section('notes', 'Notes', '', ro
    ? (p.notes ? `<p class="pnote">${esc(p.notes)}</p>` : '<p class="pnone">Nothing written down.</p>')
    : `<textarea class="pnotes" data-p="notes" rows="5" spellcheck="false"
        placeholder="What the table agreed. Everyone can read this &mdash; the journal is for what they cannot."
        >${esc(p.notes)}</textarea>`)}`;

  for (const d of host.querySelectorAll('.psec')) {
    d.addEventListener('toggle', () => { open[d.dataset.sec] = d.open; });
  }
  if (ro) return;

  wire(host, p);
}

/* Fields commit on `change`, not on every keystroke, because the panel is
   rebuilt whole and committing on input would pull the caret out of whatever
   was being typed. The notes box is the exception: nothing else on screen
   shows the notes, so it saves as you type and never redraws. */
function wire(host, p) {
  const notes = host.querySelector('[data-p="notes"]');
  if (notes) {
    notes.addEventListener('input', () => { p.notes = notes.value; });
    notes.addEventListener('change', () => publishSoon());
  }

  host.querySelector('[data-p="gold"]')?.addEventListener('change', e => {
    p.gold = Math.max(0, Math.round(+e.target.value || 0));
    changed();
  });

  for (const el of host.querySelectorAll('[data-p="loy-note"]')) {
    el.addEventListener('change', () => {
      const c = p.loyalty[+el.dataset.i];
      if (c) { c.note = el.value.trim(); changed(); }
    });
  }

  for (const el of host.querySelectorAll('[data-p="mn-f"]')) {
    el.addEventListener('change', () => {
      const m = p.minions[+el.dataset.i];
      if (!m) return;
      m[el.dataset.f] = el.value.trim();
      changed();
    });
  }

  host.onclick = e => {
    const btn = e.target.closest('[data-p]');
    if (!btn || btn.tagName !== 'BUTTON') return;
    act(btn.dataset.p, +btn.dataset.i, host, p);
  };
}

function act(a, i, host, p) {
  const field = sel => host.querySelector(`[data-p="${sel}"]`);

  /* ---- loot ---- */
  if (a === 'earn' || a === 'spend') {
    const by = Math.max(0, Math.round(+field('goldby')?.value || 0));
    if (!by) return toast('Say how much first');
    p.gold = Math.max(0, p.gold + (a === 'earn' ? by : -by));
    return changed();
  }
  if (a === 'it-add') {
    const name = field('it-name')?.value.trim();
    if (!name) return toast('Give it a name');
    p.loot.push(makeLootItem({
      name,
      desc: field('it-desc')?.value,
      amount: field('it-amt')?.value,
    }));
    return changed();
  }
  if (a === 'loot+' || a === 'loot-') {
    const x = p.loot[i];
    if (!x) return;
    x.amount = Math.max(0, x.amount + (a === 'loot+' ? 1 : -1));
    // Down to none means out of the pile, which is what none means.
    if (!x.amount) p.loot.splice(i, 1);
    return changed();
  }
  if (a === 'lootx') { p.loot.splice(i, 1); return changed(); }

  /* ---- progression ---- */
  if (a === 'xp-give') {
    const n = Math.max(0, Math.round(+field('xp-amt')?.value || 0));
    if (!n) return toast('Say how much first');
    awardAmount = n;
    const { given } = awardXP(state.chars, n);
    if (!given.length) return toast('Nobody finished enough to take it');
    for (const ch of given) refreshSheet(ch);
    toast(`${n} XP to ${given.length === 1 ? given[0].name || 'one character' : `${given.length} characters`}`);
    return changed();
  }

  /* ---- loyalty ---- */
  if (a === 'loy-add') {
    const name = field('loy-name')?.value.trim();
    if (!name) return toast('Who is it?');
    p.loyalty.push(makeContact({ name }));
    return changed();
  }
  if (a === 'loy+' || a === 'loy-') {
    const c = p.loyalty[i];
    if (!c) return;
    shiftLoyalty(c, a === 'loy+' ? 1 : -1);
    return changed();
  }
  if (a === 'loyx') { p.loyalty.splice(i, 1); return changed(); }

  /* ---- minions ---- */
  if (a === 'mn-add') {
    const name = field('mn-name')?.value.trim();
    if (!name) return toast('Give it a name');
    const m = makeMinion({ name, pl: field('mn-pl')?.value });
    p.minions.push(m);
    editMinion = m.id;         // a new one opens, so its numbers can be set
    return changed();
  }
  if (a === 'mn-edit') {
    const m = p.minions[i];
    if (!m) return;
    editMinion = editMinion === m.id ? null : m.id;
    return changed();
  }
  if (a === 'mn-del') {
    const m = p.minions[i];
    if (!m) return;
    if (editMinion === m.id) editMinion = null;
    p.minions.splice(i, 1);
    return changed();
  }
  if (a === 'mn-place') {
    const m = p.minions[i];
    if (!m) return;
    /* Always a new token, never "bring the one you have": two of the same
       minion on the map are two creatures. `minionOf` is only a tally for the
       row — the block itself is copied, so wounding one does not edit the
       recipe the party keeps. */
    const it = dropToken({ ...minionToken(m), minionOf: m.id });
    toast(`${it.name} placed at centre of view`);
    return changed(true);
  }

  const m = p.minions[i];
  if (!m) return;
  if (a === 'mn-pl+' || a === 'mn-pl-') {
    setMinionPL(m, minionPL(m) + (a === 'mn-pl+' ? 1 : -1));
    return changed();
  }
  if (a === 'mn-ph+' || a === 'mn-ph-') {
    setMinionCheck(m, 'physical', minionCheck(m, 'physical') + (a === 'mn-ph+' ? 1 : -1));
    return changed();
  }
  if (a === 'mn-me+' || a === 'mn-me-') {
    setMinionCheck(m, 'mental', minionCheck(m, 'mental') + (a === 'mn-me+' ? 1 : -1));
    return changed();
  }
}

/**
 * Bank a rolled haul into the party's loot.
 *
 * The generator rolls a heap and the heap has to be able to sit somewhere
 * while the table argues about splitting it. Before this, the only things a
 * haul could become were a chat message and a journal entry — both of them a
 * record of loot rather than the loot itself, so the gold was retyped by hand
 * into whatever the narrator was keeping it in.
 *
 * Items stack by name, because a haul is rolled every fight and three Canned
 * Foods from three hauls are one line reading 3.
 */
export function bankToParty(haul) {
  const p = theParty();
  bankHaul(p, haul);
  renderPartyGroup();
  publishSoon();
  return p;
}
