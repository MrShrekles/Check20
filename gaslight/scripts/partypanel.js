/* The group half of the Party tab.

   Above it is the roster: a row per character, who is hurt, who is here. Below
   it is everything the party owns *between* them, which before this had
   nowhere to live at all and so lived in a notebook beside the laptop.

   Six sections, each shut until wanted, because a sidebar is narrow and only
   one of these matters at a time:

     - **Loot** — the gold and the pile nobody has claimed yet. A haul banked
       from the generator lands here.
     - **Progression** — awarding XP to everyone at once, and what each of them
       is sitting on. There is no party XP total; see party.js for why.
     - **Rest** — Long Rest and Reset Day for everyone at once.
     - **Loyalty** — for the Narrator, read only: who has what with whom.
     - **Minions** — stat blocks the party owns, each placeable on the map.
     - **Notes** — what the table agreed, where anyone can read it.

   A player sees all of it and edits none of it. That is not a disabled
   control: the controls are simply the narrator's, the section says so once at
   the top, and the numbers themselves are the point of sharing it. */

import { state, id } from './state.js';
import { receiveTransfer, fromLabel } from '../../scripts/check20/inventory.js';
import {
  minionsBody, minionAct, setMinionHook, renderCards, wireMinionSearch,
} from './minions.js';
import { $, esc, toast } from './dom.js';
import { loyaltyGrid, loyaltySigned } from '../../scripts/check20/loyalty.js';
import { isPlayerMode } from './session.js';
import { publishSoon, inTheRoom } from './sync.js';
import { requestDraw } from './view.js';
import { XP_PER_STEP, xpAvailable } from './progression.js';
import { refreshSheet, activeCharacterId, openSheet } from './sheet.js';
import { viewPlayerSheet } from './sheetwin.js';
import { openWhisper } from './whisper.js';
import { partyStatus, npcStatus, npcCharsHere, isNpcChar } from './nsheetdata.js';
import { recoveryOf, pressOnLeft, longRest, resetDay } from './recovery.js';
import { postNote } from './chat.js';
import { renderRoster } from './roster.js';
import {
  sharedLoot, partyGold, lootLive, addToPile, takeFromPile, giveTo,
  setGold, addGold,
} from './loot.js';
import {
  theParty, loyaltyBand, makeLootItem, lootCount, awardXP, bankHaul, restParty,
} from './party.js';

/* Which sections are open. Transient: a panel reopened tomorrow shows the
   sections shut, not whatever was expanded when the laptop was closed. Loot is
   open because it is the one that changes every fight. */
const open = { loot: true, prog: false, rest: false, loyal: false, minions: false, notes: false };

/* The pile row whose Give picker is open. One at a time, and shut again on
   every other change, because a list of names under a row you have stopped
   looking at is just clutter. */
let givingId = null;
/* How many the open Give picker hands over: the row's "how many" box as it
   read when Give was pressed (the picker redraws the row). */
let givingCount = 1;

/* Put in the pile by the Narrator: it reads "from the Narrator" there and on
   whoever takes it. Something that already says where it came from keeps that. */
const NARRATOR_PUT = { via: 'narrator', fromName: 'the Narrator', toName: 'the party' };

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

/* ---- loot ----

   The pile is `rooms/{CODE}/loot`, the collection the companion app already
   reads, and the purse is `gold` on the room document. Not the board: a second
   pile there would look shared and would not be, so a table could put
   something down on the laptop and never see it on their phones.

   Offline there is no room and no shared anything, so the table's own list in
   `state.party` is the only pile there is. The header says which one you are
   looking at, rather than letting an offline list pass for a shared one. */

function lootRow(x, live, ro, i) {
  const amount = Math.max(1, +x.amount || 1);
  const line = [x.desc, x.damage, x.damageType, fromLabel(x)].filter(Boolean).join(' · ');
  return `
    <div class="prow loot">
      <span class="pname">${esc(x.name)}${amount > 1 ? `<small>&times;${amount}</small>` : ''}
        ${line ? `<small class="pdesc">${esc(line)}</small>` : ''}</span>
      ${live
    ? `${amount > 1 ? `<input type="number" class="pby" data-p="takeqty" min="1" max="${amount}" value="${amount}"
          title="How many" aria-label="How many">` : ''}
        <button class="pbtn sm" data-p="take" data-id="${esc(x.id)}"
          title="Take them onto the character set in the rail. Say how many first.">Take</button>
        ${ro ? '' : `<button class="pbtn sm" data-p="award" data-id="${esc(x.id)}"
          title="Hand one to somebody in the room. They are asked before it lands.">Give</button>`}`
    : ro ? '' : `
        <button class="pstep" data-p="loot-" data-i="${i}" title="One fewer">&minus;</button>
        <button class="pstep" data-p="loot+" data-i="${i}" title="One more">+</button>
        <button class="pdel" data-p="lootx" data-i="${i}" title="Out of the pile">&#10005;</button>`}
    </div>`;
}

/* Who is in the room, as buttons. Presence rather than the roster: a gift is
   addressed to a browser (`toUid`), and a character written down in the party
   list may belong to nobody who is here. */
function givePicker(lid) {
  const here = inTheRoom();
  if (!here.length) {
    return `<p class="pnone">Nobody else is in the room to give it to.</p>`;
  }
  return `
    <div class="pgive">
      ${here.map(x => `<button class="pbtn sm" data-p="give-to"
        data-id="${esc(lid)}" data-uid="${esc(x.uid)}"
        title="They are asked before it lands">${esc(x.name)}</button>`).join('')}
      <button class="pstep" data-p="give-off" title="Never mind">&#10005;</button>
    </div>`;
}

function lootSection(p, ro) {
  const live = lootLive();
  const items = live ? sharedLoot() : p.loot;
  const gold = live ? partyGold() : p.gold;
  const n = live
    ? items.reduce((t, x) => t + Math.max(1, +x.amount || 1), 0)
    : lootCount(p);

  const rows = items.length
    ? items.map((x, i) => lootRow(x, live, ro, i)
      + (givingId && givingId === x.id ? givePicker(x.id) : '')).join('')
    : '<p class="pnone">Nothing in the pile.</p>';

  // The purse is the narrator's on both, because gold is not an item anyone
  // can pick one of.
  const purse = ro
    ? `<div class="prow"><span class="plbl">Gold</span><b class="pbig">${gold} GP</b></div>`
    : `
      <div class="prow">
        <span class="plbl">Gold</span>
        <input type="number" min="0" class="pnum" data-p="gold" value="${gold}"
          title="The purse, as a number you can just type over">
        <input type="number" min="0" class="pby" data-p="goldby" placeholder="&plusmn;"
          title="How much changes hands">
        <button class="pstep" data-p="earn" title="Into the purse">+</button>
        <button class="pstep" data-p="spend" title="Out of the purse">&minus;</button>
      </div>`;

  /* A player may ADD to a live pile, because the room's pile is everybody's -
     that is what the companion's Claim button has always meant, and a player
     who finds something has to be able to put it down. */
  const add = (ro && !live) ? '' : `
    <div class="padd">
      <input class="pwide" data-p="it-name" placeholder="Item" spellcheck="false">
      <input class="pwide" data-p="it-desc" placeholder="What it is" spellcheck="false">
      <input type="number" min="1" class="pnum" data-p="it-amt" value="1">
      <button class="pbtn" data-p="it-add">Add</button>
    </div>`;

  const where = live
    ? '<p class="phint">Shared with the room. Phones see this pile too.</p>'
    : '<p class="phint">This table only &mdash; there is no room to share it with.</p>';

  /* A pile left on the board from before, while a room is live. It is not lost
     and it is not shared, so the panel offers to move it rather than quietly
     showing one list and saving another. */
  const stranded = live && p.loot.length && !ro
    ? `<div class="padd">
        <span class="pdesc">${p.loot.length} item${p.loot.length === 1 ? '' : 's'}
          still in this table&rsquo;s own pile.</span>
        <button class="pbtn" data-p="push-local">Send to the room</button>
      </div>`
    : '';

  return section('loot', 'Loot', `${gold} GP${n ? ` · ${n}` : ''}`,
    where + purse + rows + add + stranded);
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

/* ---- resting ----

   Long Rest and Reset Day for everyone at once, the way XP is awarded: the
   same per-character rest the sheet's Recovery block runs, once each, and one
   line in the chat rather than five. Whether ten safe hours really happened
   is the table's call; the button just does what it says when pressed. */
function restSection(chars, ro) {
  const real = chars.filter(ch => ch && !ch.draft);
  const rows = real.length
    ? real.map(ch => {
      const r = recoveryOf(ch);
      return `
        <div class="prow">
          <span class="pname">${esc(ch.name || 'Unnamed')}</span>
          <small class="pdesc">${r.longRestUsed ? 'Rested today' : 'Long rest ready'}
            &middot; Press On ${pressOnLeft(ch)}/${r.poUses}</small>
        </div>`;
    }).join('')
    : '<p class="pnone">No characters yet.</p>';

  const acts = ro ? '' : `
    <div class="padd">
      <button class="pbtn" data-p="rest-all" title="Ten hours somewhere safe, for every finished character">Long Rest all</button>
      <button class="pbtn" data-p="day-all" title="A new day: Press On and the long rest come back for everyone">Reset the day</button>
    </div>`;

  const rested = real.filter(ch => recoveryOf(ch).longRestUsed).length;
  return section('rest', 'Rest', real.length ? `${rested}/${real.length} rested` : '', acts + rows);
}

/* Read only: each character keeps their own loyalty on their sheet (S16). The
   Narrator sees the whole table of it here. */
/** Who has what with whom, as rows. The panel and the Narrator sheet (S19) draw it. */
export function loyaltyGridHTML(chars) {
  const grid = loyaltyGrid(chars);
  const chip = (c, extra = '') => `<span class="ploy ${loyaltyBand(c.loyalty)}">${esc(c.name || 'Someone')}${extra}
      <b>${loyaltySigned(c.loyalty)}</b></span>`;
  return grid.length
    ? grid.map(r => `
      <div class="prow loyal">
        <span class="pname">${esc(r.who)}</span>
        ${r.party.map(c => chip(c)).join('')}
        ${r.contacts.map(c => chip(c, c.faction ? ' (faction)' : '')).join('')}
      </div>`).join('')
    : '<p class="pnone">No loyalty written on any sheet yet.</p>';
}

function loyaltySection(chars) {
  const n = loyaltyGrid(chars).length;
  return section('loyal', 'Loyalty', n ? String(n) : '', loyaltyGridHTML(chars));
}

/* ---- the party at a glance (S19) ----
   Read only: each one's Armor, Wounds and conditions, the room's players from
   what their app last sent. A name opens the sheet: View sheet for a player in
   the room, the table's own window for a character here. */

const narratorSheet = () => state.narrator?.sheet;

/* The figures a roster row shows, party or NPC: Armor, Wounds, conditions. */
const rowStats = r => `
      <span class="pstat">Armor <b>${r.armor ?? '&mdash;'}</b></span>
      <span class="pstat">Wounds <b>${r.wounds || '&mdash;'}</b></span>
      ${r.conditions.length ? `<span class="rconds">${r.conditions.map(c => `<span class="cpip">${esc(c)}</span>`).join('')}</span>` : ''}`;

/* Moves a table character between the party and the NPCs group. */
const npcToggle = (charId, isNpc) => `<button type="button" class="pbtn sm" data-npc-char="${esc(charId)}" data-npc-on="${isNpc ? '' : '1'}"
        title="${isNpc ? 'Back to the party' : 'Keep this character as an NPC, listed under NPCs while its token is on the scene'}">${isNpc ? 'Party' : 'NPC'}</button>`;

export function partyRosterHTML() {
  const sheet = narratorSheet();
  const rows = partyStatus(state.chars, inTheRoom(), npcCharsHere(sheet, state.items));
  if (!rows.length) return '<p class="pnone">Nobody in the party yet.</p>';
  return rows.map(r => `
    <div class="prow party">
      <button type="button" class="pname plink" ${r.uid ? `data-view-uid="${esc(r.uid)}"` : `data-view-char="${esc(r.charId)}"`}
        data-view-name="${esc(r.name)}" title="${r.uid ? 'View their sheet' : 'Open the sheet'}">${esc(r.name)}${r.uid ? ' <small>in the room</small>' : ''}</button>
      ${rowStats(r)}
      ${r.uid ? `<button type="button" class="pbtn sm" data-whisper-uid="${esc(r.uid)}" data-whisper-name="${esc(r.name)}"
        title="Write to this player only. No line in the chat.">Whisper</button>` : npcToggle(r.charId, isNpcChar(sheet, r.charId))}
    </div>`).join('');
}

/* The scene's non-player tokens with a sheet or a stat block (npcStatus). A
   name opens what the token itself opens: a character's sheet, a stat block's
   card (nsheetparty.js wires the click). */
export function npcRosterHTML() {
  const rows = npcStatus(state.items, state.chars, narratorSheet()?.npcs);
  if (!rows.length) return '<p class="pnone">No NPC with a sheet or a stat block on this scene.</p>';
  return rows.map(r => `
    <div class="prow party npc">
      <button type="button" class="pname plink" data-npc-item="${esc(r.itemId)}"
        title="${r.charId ? 'Open the sheet' : 'Open its card'}">${esc(r.name)} <small>${esc(r.tag)}</small></button>
      ${rowStats(r)}
      ${r.charId ? npcToggle(r.charId, true) : ''}
    </div>`).join('');
}

/** A click inside that roster. True when it was on a name. */
export function openPartyRow(target) {
  const w = target.closest('[data-whisper-uid]');
  if (w) { openWhisper(w.dataset.whisperUid, w.dataset.whisperName); return true; }
  const b = target.closest('[data-view-uid], [data-view-char]');
  if (!b) return false;
  if (b.dataset.viewUid) viewPlayerSheet(b.dataset.viewUid, b.dataset.viewName);
  else {
    const ch = state.chars.find(c => c.id === b.dataset.viewChar);
    if (ch) openSheet(ch);
  }
  return true;
}

/* ---- minions ----

   The list lives here, where somebody looks for it. It used to be a sign
   saying "see the minions window", which is worse than the thing it pointed
   at: a door to a room you can already see into.

   What a row costs you is one line and its attacks as buttons. Everything
   else - the budget, the three lists, how it looks on the map - is in the
   block you pull out, which floats and which several can be at once, because
   the Gutterkin at step 5 is running four creatures. See minions.js. */
function minionsSection(p, ro) {
  return section('minions', 'Minions', p.minions.length ? String(p.minions.length) : '',
    minionsBody(p, ro));
}


/* ---- the whole group ---- */

/* The floating blocks and this list show the same minions, so a rename in one
   has to show in the other. Pointed at each other once, here, rather than each
   calling the other and risking a loop. */
setMinionHook(() => renderPartyGroup());

export function renderPartyGroup() {
  const host = $('partyGroup');
  if (!host) return;
  const p = theParty();
  const ro = readOnly();

  host.innerHTML = `
    ${ro ? '<p class="phint top">What the party holds between them. The narrator keeps these.</p>' : ''}
    ${lootSection(p, ro)}
    ${progSection(state.chars, ro)}
    ${restSection(state.chars, ro)}
    ${ro ? '' : loyaltySection(state.chars)}
    ${minionsSection(p, ro)}
    ${section('notes', 'Notes', '', ro
    ? (p.notes ? `<p class="pnote">${esc(p.notes)}</p>` : '<p class="pnone">Nothing written down.</p>')
    : `<textarea class="pnotes" data-p="notes" rows="5" spellcheck="false"
        placeholder="What the table agreed. Everyone can read this &mdash; the journal is for what they cannot."
        >${esc(p.notes)}</textarea>`)}`;

  // The minion search narrows as it is typed into, which the panel's own
  // handlers cannot do for it.
  wireMinionSearch(host, p);

  // A block pulled out stays in step with the list behind it.
  renderCards();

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
    const n = Math.max(0, Math.round(+e.target.value || 0));
    if (lootLive()) return void setGold(n);
    p.gold = n;
    changed();
  });

  host.onclick = e => {
    const btn = e.target.closest('[data-p]');
    if (!btn || btn.tagName !== 'BUTTON') return;
    act(btn.dataset.p, btn, host, p);
  };
}

function act(a, btn, host, p) {
  const i = +btn.dataset.i;
  const lid = btn.dataset.id || '';
  const field = sel => host.querySelector(`[data-p="${sel}"]`);
  const live = lootLive();

  /* ---- loot ----

     With a room, every one of these is a write to `rooms/{CODE}` and the
     snapshot brings it back; without one they are edits to the table's own
     list. The same buttons either way, so there is nothing to learn twice. */
  if (a === 'earn' || a === 'spend') {
    const by = Math.max(0, Math.round(+field('goldby')?.value || 0));
    if (!by) return toast('Say how much first');
    if (live) return void addGold(a === 'earn' ? by : -by);
    p.gold = Math.max(0, p.gold + (a === 'earn' ? by : -by));
    return changed();
  }
  if (a === 'it-add') {
    const name = field('it-name')?.value.trim();
    if (!name) return toast('Give it a name');
    const entry = {
      name,
      desc: field('it-desc')?.value,
      amount: field('it-amt')?.value,
    };
    if (live) return void addToPile(entry, undefined, NARRATOR_PUT);
    p.loot.push(makeLootItem(entry));
    return changed();
  }

  /* Take one onto the character set in the rail. Out of the pile FIRST: if
     that write fails nothing lands on a sheet, so an item can never end up in
     two places. A pile that loses something to a dropped connection is
     recoverable; a party with two of a thing is an argument. */
  if (a === 'take') {
    const ch = state.chars.find(c => c.id === activeCharacterId());
    if (!ch) return toast('Set a character first. They are the one who takes it');
    const have = Math.max(1, +(sharedLoot().find(x => x.id === lid)?.amount) || 1);
    const want = Math.min(have, Math.max(1, Math.floor(+btn.parentElement?.querySelector('[data-p="takeqty"]')?.value) || have));
    return void takeFromPile(lid, want).then(got => {
      if (!got) return;
      ch.equipment ||= [];
      receiveTransfer(ch, got, { shape: 'table', makeId: id, via: 'party', toName: ch.name || '' });
      refreshSheet(ch);
      toast(`${got.name}${got.amount > 1 ? ` x${got.amount}` : ''} is in ${ch.name || 'their'} kit`);
    });
  }

  if (a === 'award') {
    givingId = givingId === lid ? null : lid;
    const have = Math.max(1, +(sharedLoot().find(x => x.id === lid)?.amount) || 1);
    givingCount = Math.min(have, Math.max(1, Math.floor(+btn.parentElement?.querySelector('[data-p="takeqty"]')?.value) || have));
    return changed();
  }
  if (a === 'give-off') { givingId = null; return changed(); }
  if (a === 'give-to') {
    const uid = btn.dataset.uid;
    const who = btn.textContent.trim();
    givingId = null;
    return void takeFromPile(lid, givingCount).then(got => {
      if (!got) return changed();
      /* Out of the pile, then offered. If the gift write fails the item would
         be nowhere, so it goes back in rather than evaporating. */
      giveTo(uid, got, 'The narrator', { via: 'narrator', toName: who }).then(sent => {
        if (sent) toast(`${got.name}${got.amount > 1 ? ` x${got.amount}` : ''} offered to ${who}`);
        else addToPile(got);
      });
      changed();
    });
  }

  if (a === 'push-local') {
    const moving = [...p.loot];
    if (!moving.length) return;
    p.loot = [];
    /* Emptied here first and put back only if a write fails, so a double
       press cannot send the same pile twice. */
    changed();
    Promise.all(moving.map(x => addToPile(x, undefined, x.from ? null : NARRATOR_PUT))).then(oks => {
      const failed = moving.filter((_, n) => !oks[n]);
      if (failed.length) {
        p.loot.push(...failed);
        toast(`${failed.length} could not be sent and stayed here`);
        changed();
      } else {
        toast(`${moving.length} item${moving.length === 1 ? '' : 's'} sent to the room`);
      }
    });
    return;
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

  /* ---- resting ---- */
  if (a === 'rest-all') {
    const { done, skipped } = restParty(state.chars, longRest);
    if (!done.length && !skipped.length) return toast('Nobody finished enough to rest');
    const names = list => list.map(ch => ch.name || 'Unnamed').join(', ');
    /* One line for the party. Each rest's own detail is what the sheet's
       Recovery block says; here it is the same for everyone, so it is said
       once. Who had already rested is named rather than quietly skipped. */
    const parts = [];
    if (done.length) parts.push({ label: 'Rested', text: `${names(done)}. Wounds, Mana and resources full; armor to at least half; anything lasting a day or less cleared.` });
    if (skipped.length) parts.push({ label: 'Already rested today', text: `${names(skipped)}. Reset the day first if it has turned.` });
    postNote({ label: 'Long Rest', parts, text: parts.map(x => `${x.label}: ${x.text}`).join('\n\n') });
    for (const ch of done) refreshSheet(ch);
    toast(done.length ? `${done.length} rested` : 'Everyone has already rested today');
    /* The roster above shows wounds, and redraws this panel as it goes.
       Called, not imported at load: roster.js imports this file. */
    renderRoster();
    requestDraw();
    return void publishSoon();
  }
  if (a === 'day-all') {
    const { done } = restParty(state.chars, resetDay);
    if (!done.length) return toast('Nobody finished enough to have a day');
    postNote({ label: 'A new day', text: `Press On and the long rest are back for ${done.map(ch => ch.name || 'Unnamed').join(', ')}.` });
    for (const ch of done) refreshSheet(ch);
    toast('A new day for the party');
    return changed();
  }

  /* Everything a minion row does, in minions.js - which owns them, and
     which prefixes its own actions `mn.` so they cannot be mistaken for the
     shared list editor's. */
  if (minionAct(a, host, p)) return;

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
